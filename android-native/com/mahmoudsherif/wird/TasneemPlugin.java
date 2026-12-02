package com.mahmoudsherif.wird;

import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.os.*;
import androidx.core.app.NotificationCompat;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.*;
import java.io.*;
import java.util.*;
import java.net.*;
import android.hardware.GeomagneticField;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;

@CapacitorPlugin(name = "Tasneem")
public class TasneemPlugin extends Plugin {
  static java.lang.ref.WeakReference<TasneemPlugin> INST;
  @Override public void load() { INST = new java.lang.ref.WeakReference<>(this); }

  /** أوامر إشعار الوسائط (play/pause/next/prev/stop/seek) → الواجهة */
  static void emitMedia(String action, long posMs) {
    try {
      TasneemPlugin p = INST == null ? null : INST.get(); if (p == null) return;
      JSObject o = new JSObject(); o.put("action", action); o.put("position", posMs);
      p.notifyListeners("mediaAction", o);
    } catch (Exception ignored) {}
  }

  @PluginMethod public void updatePlayback(PluginCall call) {
    try {
      PlaybackService.update(call.getString("title", ""), call.getString("artist", ""), call.getBoolean("playing", true),
        (long) (double) call.getDouble("position", 0.0), (long) (double) call.getDouble("duration", 0.0));
    } catch (Exception ignored) {}
    call.resolve();
  }
  static final String PREF = "tasneem_native";
  static final int AYAH_ID = 2200;
  static final String AYAH_CHANNEL = "tasneem_ayah_v2";   // v2: أهمية عالية عشان الإشعار ينزل فوق الشاشة زي واتساب
  static final String SALAWAT_CHANNEL = "tasneem_salawat_v5"; // v4: قناة صامتة — الصوت من SalawatSound (MediaPlayer ثم TTS)
  static final String SALAWAT_SILENT_CHANNEL = SALAWAT_CHANNEL;
  static final String ADHAN_CHANNEL = "tasneem_adhan";
  static final String DHIKR_CHANNEL = "tasneem_dhikr_v2";
  static final String PREADHAN_CHANNEL = "tasneem_preadhan";
  static final String PREADHAN_SND_CHANNEL = "tasneem_preadhan_snd2", PREADHAN_QUIET_CHANNEL = "tasneem_preadhan_quiet";
  static final int DHIKR_ID = 2600, PRE_ID = 2700;
  static final String[] DHIKR = {
    "سُبْحَانَ اللهِ", "الْحَمْدُ لِلَّهِ", "اللهُ أَكْبَرُ", "لَا إِلَٰهَ إِلَّا اللهُ", "أَسْتَغْفِرُ اللهَ",
    "سُبْحَانَ اللهِ وَبِحَمْدِهِ، سُبْحَانَ اللهِ الْعَظِيمِ", "لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللهِ",
    "اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَىٰ نَبِيِّنَا مُحَمَّدٍ", "أَسْتَغْفِرُ اللهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ",
    "لَا إِلَٰهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ"
  };
  static final String ADHAN_URL = "https://upload.wikimedia.org/wikipedia/commons/e/e7/Adhan.ogg";

  static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREF, Context.MODE_PRIVATE); }

  @PluginMethod public void start(PluginCall call) {
    ensureChannels();
    downloadAdhanIfNeeded(getContext());
    scheduleAyahOfDay(this.getContext());
    syncUnlockService(this.getContext());
    scheduleDhikr(this.getContext(), false);
    scheduleSalawat(this.getContext(), false);
    FloatDhikr.scheduleAll(this.getContext(), false);
    call.resolve();
  }

  // ---------- الأذكار العائمة على جنب الشاشة ----------
  @PluginMethod public void overlayStatus(PluginCall call) { JSObject r = new JSObject(); r.put("granted", FloatDhikr.canOverlay(getContext())); call.resolve(r); }
  @PluginMethod public void requestOverlay(PluginCall call) {
    try {
      Context c = getContext();
      if (!FloatDhikr.canOverlay(c)) c.startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
        android.net.Uri.parse("package:" + c.getPackageName())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    } catch (Exception ignored) {}
    call.resolve();
  }
  @PluginMethod public void testAyahOverlay(PluginCall call) {
    Context c = getContext(); boolean ok = FloatDhikr.canOverlay(c);
    if (ok) { final JSONObject q = AyahOverlay.next(c); if (q != null) AyahOverlay.H.post(new Runnable() { public void run() { try { AyahOverlay.show(getContext().getApplicationContext(), q); } catch (Exception ignored) {} } }); }
    JSObject r = new JSObject(); r.put("granted", ok); call.resolve(r);
  }

  // ---------- ملفات الصوت والتفسير المحلية (عشان كارت الآية يشتغل من غير نت) ----------
  static boolean safeName(String s, String re) { return s != null && s.matches(re); }
  @PluginMethod public void saveAyahAudio(PluginCall call) {
    try {
      String folder = call.getString("folder"), name = call.getString("name"), data = call.getString("data");
      if (!safeName(folder, "[A-Za-z0-9_.\\-]+") || !safeName(name, "\\d{6}\\.mp3") || data == null) { call.reject("bad args"); return; }
      File dir = new File(new File(getContext().getFilesDir(), "ayah-audio"), folder); dir.mkdirs();
      byte[] b = android.util.Base64.decode(data, android.util.Base64.DEFAULT);
      File tmp = new File(dir, name + ".tmp"); FileOutputStream o = new FileOutputStream(tmp); o.write(b); o.close();
      File f = new File(dir, name); if (f.exists()) f.delete();
      if (!tmp.renameTo(f)) { call.reject("rename"); return; }
      call.resolve();
    } catch (Exception e) { call.reject(String.valueOf(e.getMessage())); }
  }
  @PluginMethod public void listAyahAudio(PluginCall call) {
    JSArray arr = new JSArray();
    try {
      String folder = call.getString("folder");
      if (safeName(folder, "[A-Za-z0-9_.\\-]+")) {
        String[] fs = new File(new File(getContext().getFilesDir(), "ayah-audio"), folder).list();
        if (fs != null) for (String f : fs) if (f.endsWith(".mp3")) arr.put(f);
      }
    } catch (Exception ignored) {}
    JSObject r = new JSObject(); r.put("files", arr); call.resolve(r);
  }
  // قراءة ملف آية محفوظ (بيرجع base64) — التشغيل جوه التطبيق بيستخدمه بدل كاش المتصفح
  @PluginMethod public void readAyahAudio(PluginCall call) {
    try {
      String folder = call.getString("folder"), name = call.getString("name");
      if (!safeName(folder, "[A-Za-z0-9_.\\-]+") || !safeName(name, "\\d{6}\\.mp3")) { call.reject("bad args"); return; }
      File f = new File(new File(new File(getContext().getFilesDir(), "ayah-audio"), folder), name);
      if (!f.exists() || f.length() < 1000) { call.reject("missing"); return; }
      byte[] b = new byte[(int) f.length()];
      FileInputStream in = new FileInputStream(f);
      int off = 0;
      try { while (off < b.length) { int n = in.read(b, off, b.length - off); if (n < 0) break; off += n; } } finally { in.close(); }
      if (off != b.length) { call.reject("short read"); return; }
      JSObject r = new JSObject(); r.put("data", android.util.Base64.encodeToString(b, android.util.Base64.NO_WRAP)); call.resolve(r);
    } catch (Exception e) { call.reject(String.valueOf(e.getMessage())); }
  }
  // حذف صوت قارئ واحد فقط (باقي القرّاء ما بيتأثروش)
  @PluginMethod public void deleteAyahAudio(PluginCall call) {
    try {
      String folder = call.getString("folder");
      if (!safeName(folder, "[A-Za-z0-9_.\\-]+")) { call.reject("bad args"); return; }
      File d = new File(new File(getContext().getFilesDir(), "ayah-audio"), folder);
      File[] fs = d.listFiles();
      if (fs != null) for (File f : fs) f.delete();
      d.delete();
      call.resolve();
    } catch (Exception e) { call.reject(String.valueOf(e.getMessage())); }
  }
  @PluginMethod public void saveTafsirPart(PluginCall call) {
    try {
      Integer idx = call.getInt("idx"); String json = call.getString("json");
      if (idx == null || json == null) { call.reject("bad args"); return; }
      new JSONObject(json);   // تحقّق إنه JSON سليم قبل الحفظ
      File dir = new File(getContext().getFilesDir(), "tafsir"); dir.mkdirs();
      File tmp = new File(dir, "part-" + idx + ".tmp"); FileOutputStream o = new FileOutputStream(tmp); o.write(json.getBytes("UTF-8")); o.close();
      File f = new File(dir, "part-" + idx + ".json"); if (f.exists()) f.delete();
      if (!tmp.renameTo(f)) { call.reject("rename"); return; }
      AyahOverlay.resetTafsir(); call.resolve();
    } catch (Exception e) { call.reject(String.valueOf(e.getMessage())); }
  }
  @PluginMethod public void tafsirStatus(PluginCall call) {
    String[] fs = new File(getContext().getFilesDir(), "tafsir").list(); int n = 0;
    if (fs != null) for (String f : fs) if (f.endsWith(".json")) n++;
    JSObject r = new JSObject(); r.put("parts", n); call.resolve(r);
  }
  @PluginMethod public void testFloat(PluginCall call) {
    FloatDhikr.show(getContext(), call.getInt("idx", 0));
    JSObject r = new JSObject(); r.put("granted", FloatDhikr.canOverlay(getContext())); call.resolve(r);
  }


  // الأذان مضمّن داخل APK. لا نعتمد على الإنترنت لتشغيله.
  static void downloadAdhanIfNeeded(final Context c) {
    // متروك كدالة توافقية مع الإصدارات السابقة؛ لا يوجد تنزيل شبكي.
  }

  @PluginMethod public void setConfig(PluginCall call) {
    JSObject o = call.getData();
    SharedPreferences.Editor e = prefs(getContext()).edit();
    if (o.has("unlockEnabled")) e.putBoolean("unlockEnabled", o.optBoolean("unlockEnabled"));
    if (o.has("lockAyahEnabled")) e.putBoolean("lockAyahEnabled", o.optBoolean("lockAyahEnabled"));
    if (o.has("lang")) e.putString("lang", "en".equals(o.optString("lang", "ar")) ? "en" : "ar");
    if (o.has("dayMuadhinMap")) e.putString("dayMuadhinMap", o.optString("dayMuadhinMap", "{}"));
    if (o.has("dayMuadhin")) e.putString("dayMuadhin", o.optString("dayMuadhin", "default"));
    if (o.has("fajrMuadhin")) e.putString("fajrMuadhin", o.optString("fajrMuadhin", "afasy"));
    if (o.has("lockAyahColor")) e.putString("lockAyahColor", o.optString("lockAyahColor", ""));
    if (o.has("soundEnabled")) e.putBoolean("soundEnabled", o.optBoolean("soundEnabled"));
    if (o.has("periodicEnabled")) e.putBoolean("periodicEnabled", o.optBoolean("periodicEnabled"));
    if (o.has("periodicMin")) e.putInt("periodicMin", o.optInt("periodicMin"));
    if (o.has("adhanEnabled")) e.putBoolean("adhanEnabled", o.optBoolean("adhanEnabled"));
    if (o.has("cooldownMin")) e.putInt("cooldownMin", o.optInt("cooldownMin"));
    if (o.has("preAdhanSound")) e.putBoolean("preAdhanSound", o.optBoolean("preAdhanSound", true));
    if (o.has("preAdhanMin")) e.putInt("preAdhanMin", o.optInt("preAdhanMin"));
    if (o.has("salawatPeriodicEnabled")) e.putBoolean("salawatPeriodicEnabled", o.optBoolean("salawatPeriodicEnabled"));
    if (o.has("salawatPeriodicMin")) e.putInt("salawatPeriodicMin", o.optInt("salawatPeriodicMin"));
    if (o.has("reciterFolder")) e.putString("reciterFolder", o.optString("reciterFolder", ""));
    if (o.has("floatEnabled")) e.putBoolean("floatEnabled", o.optBoolean("floatEnabled"));
    if (o.has("floatEveryMin")) e.putInt("floatEveryMin", o.optInt("floatEveryMin", 5));
    e.apply();
    FloatDhikr.scheduleAll(getContext(), false);
    syncUnlockService(getContext());
    scheduleDhikr(getContext(), false);
    scheduleSalawat(getContext(), false);
    call.resolve();
  }

  static void syncUnlockService(Context c) {
    WatchdogJob.schedule(c); // V119: حارس دوري يرجّع الخدمة والمنبّهات لو اتقتلوا
    try {
      Intent in = new Intent(c, UnlockService.class);
      if (prefs(c).getBoolean("unlockEnabled", true) || prefs(c).getBoolean("lockAyahEnabled", true)) {
        if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(in); else c.startService(in);
      } else c.stopService(in);
    } catch (Exception ignored) {}
  }

  // زر «تجربة الصوت» في الإعدادات: يشغّل نفس مسار الصوت اللي بيشتغل عند فتح الهاتف
  @PluginMethod public void testSalawat(PluginCall call) {
    syncUnlockService(getContext()); // لو الخدمة كانت واقعة نرجّعها
    SalawatSound.play(getContext());
    call.resolve(diagnostics(getContext()));
  }

  @PluginMethod public void getDiagnostics(PluginCall call) { call.resolve(diagnostics(getContext())); }

  // تشخيص يظهر للمستخدم بعد «تجربة الصوت»: هل الخدمة شغالة؟ هل النظام بعت حدث فتح الشاشة؟ مستوى الصوت؟ البطارية؟
  static JSObject diagnostics(Context c) {
    JSObject r = new JSObject();
    try {
      SharedPreferences p = prefs(c);
      long now = System.currentTimeMillis();
      boolean running = false;
      try {
        ActivityManager am = (ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
        for (ActivityManager.RunningServiceInfo s : am.getRunningServices(200))
          if (UnlockService.class.getName().equals(s.service.getClassName())) { running = true; break; }
      } catch (Exception ignored) {}
      r.put("serviceRunning", running);
      r.put("serviceState", p.getString("dbg_service", "-"));
      r.put("lastEvent", p.getString("dbg_event", "-"));
      long ev = p.getLong("dbg_event_ts", 0);
      r.put("lastEventAgoSec", ev == 0 ? -1 : (now - ev) / 1000);
      r.put("lastSound", p.getString("dbg_sound", "-"));
      android.media.AudioManager a = (android.media.AudioManager) c.getSystemService(Context.AUDIO_SERVICE);
      r.put("mediaVol", a.getStreamVolume(android.media.AudioManager.STREAM_MUSIC));
      r.put("notifVol", a.getStreamVolume(android.media.AudioManager.STREAM_NOTIFICATION));
      PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
      r.put("batteryUnrestricted", Build.VERSION.SDK_INT < 23 || pm.isIgnoringBatteryOptimizations(c.getPackageName()));
      r.put("notificationsAllowed", androidx.core.app.NotificationManagerCompat.from(c).areNotificationsEnabled());
      r.put("unlockEnabled", p.getBoolean("unlockEnabled", true));
      r.put("soundEnabled", p.getBoolean("soundEnabled", true));
      r.put("cooldownMin", p.getInt("cooldownMin", 0));
    } catch (Exception e) { r.put("error", String.valueOf(e)); }
    return r;
  }

  // يطلب استثناء التطبيق من توفير البطارية عشان أندرويد مايقتلش الخدمة
  @PluginMethod public void requestIgnoreBattery(PluginCall call) {
    JSObject r = new JSObject();
    try {
      Context c = getContext();
      PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
      boolean ok = Build.VERSION.SDK_INT < 23 || pm.isIgnoringBatteryOptimizations(c.getPackageName());
      r.put("ignoring", ok);
      if (!ok) {
        Intent in = new Intent(android.provider.Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS)
          .setData(android.net.Uri.parse("package:" + c.getPackageName())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        c.startActivity(in);
      }
    } catch (Exception e) { r.put("error", String.valueOf(e)); }
    call.resolve(r);
  }

  // V119: فتح شاشة «التشغيل التلقائي» عند الشركات اللي بتقتل التطبيقات في الخلفية (شاومي/أوبو/فيفو/هواوي/سامسونج…)
  @PluginMethod public void openAutostart(PluginCall call) {
    JSObject r = new JSObject();
    Context c = getContext();
    String m = (Build.MANUFACTURER == null ? "" : Build.MANUFACTURER).toLowerCase();
    r.put("manufacturer", m);
    String[][] t = {
      {"xiaomi", "com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"},
      {"redmi", "com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"},
      {"poco", "com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"},
      {"oppo", "com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity"},
      {"oppo", "com.oppo.safe", "com.oppo.safe.permission.startup.StartupAppListActivity"},
      {"realme", "com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity"},
      {"oneplus", "com.oneplus.security", "com.oneplus.security.chainlaunch.view.ChainLaunchAppListActivity"},
      {"vivo", "com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"},
      {"vivo", "com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.AddWhiteListActivity"},
      {"huawei", "com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"},
      {"honor", "com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"},
      {"asus", "com.asus.mobilemanager", "com.asus.mobilemanager.autostart.AutoStartActivity"},
      {"tecno", "com.transsion.phonemaster", "com.cyin.himgr.autostart.AutoStartActivity"},
      {"infinix", "com.transsion.phonemaster", "com.cyin.himgr.autostart.AutoStartActivity"},
      {"itel", "com.transsion.phonemaster", "com.cyin.himgr.autostart.AutoStartActivity"},
      {"samsung", "com.samsung.android.lool", "com.samsung.android.sm.ui.battery.BatteryActivity"},
      {"samsung", "com.samsung.android.lool", "com.samsung.android.sm.battery.ui.BatteryActivity"},
    };
    boolean opened = false;
    for (String[] x : t) {
      if (!m.contains(x[0])) continue;
      try {
        Intent in = new Intent().setComponent(new ComponentName(x[1], x[2])).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        c.startActivity(in); opened = true; break;
      } catch (Exception ignored) {}
    }
    if (!opened) {
      try {
        c.startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
          .setData(android.net.Uri.parse("package:" + c.getPackageName())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        r.put("fallback", true);
      } catch (Exception e) { r.put("error", String.valueOf(e)); }
    }
    r.put("opened", opened);
    call.resolve(r);
  }

  // صلاحية «الهاتف» (READ_PHONE_STATE): عشان نعرف إن في مكالمة/رنين حتى لو الفون صامت
  @PluginMethod public void requestPhonePermission(PluginCall call) {
    JSObject r = new JSObject();
    try {
      Context c = getContext();
      boolean ok = Build.VERSION.SDK_INT < 23 || c.checkSelfPermission(android.Manifest.permission.READ_PHONE_STATE) == PackageManager.PERMISSION_GRANTED;
      r.put("granted", ok);
      if (!ok && getActivity() != null) getActivity().requestPermissions(new String[]{android.Manifest.permission.READ_PHONE_STATE}, 9101);
    } catch (Exception e) { r.put("error", String.valueOf(e)); }
    call.resolve(r);
  }

  // «الوصول إلى الإشعارات»: بيخلّي التطبيق يشوف مكالمات واتساب/تليجرام/ماسنجر وهي بترن
  @PluginMethod public void callDetectionStatus(PluginCall call) {
    JSObject r = new JSObject();
    try { r.put("enabled", androidx.core.app.NotificationManagerCompat.getEnabledListenerPackages(getContext()).contains(getContext().getPackageName())); }
    catch (Exception e) { r.put("enabled", false); }
    call.resolve(r);
  }
  @PluginMethod public void openNotificationAccess(PluginCall call) {
    try { getContext().startActivity(new Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }
    catch (Exception ignored) {}
    call.resolve();
  }

  /** وضع الكفيف: نطق عربي من التطبيق نفسه + هل TalkBack شغال */
  @PluginMethod public void speak(PluginCall call) { try { BlindSpeech.speak(getContext(), call.getString("text", "")); } catch (Exception ignored) {} call.resolve(); }
  @PluginMethod public void stopSpeak(PluginCall call) { BlindSpeech.stop(); call.resolve(); }
  @PluginMethod public void screenReaderOn(PluginCall call) { JSObject r = new JSObject(); r.put("on", BlindSpeech.screenReaderOn(getContext())); call.resolve(r); }
  @PluginMethod public void refreshWidget(PluginCall call) { scheduleAyahOfDay(getContext()); WirdWidget.updateAll(getContext()); call.resolve(); }

  /** V93: الواجهة بتبعت مواقيت الصلاة (اليوم + اللي بعده) للودجت — بغض النظر عن تفعيل الأذان. */
  @PluginMethod public void setWidgetData(PluginCall call) {
    JSONArray times = call.getData().optJSONArray("times"); if (times == null) times = new JSONArray();
    prefs(getContext()).edit().putString("widget_times", times.toString()).apply();
    WirdWidget.updateAll(getContext());
    call.resolve();
  }

  @PluginMethod public void scheduleAdhan(PluginCall call) {
    cancelAdhanAlarms(getContext());
    JSONArray times = call.getData().optJSONArray("times"); if (times == null) times = new JSONArray();
    SharedPreferences.Editor e = prefs(getContext()).edit().putString("adhan_times", times.toString());
    if (call.getData().has("preMin")) e.putInt("preAdhanMin", call.getData().optInt("preMin"));
    e.apply();
    scheduleAdhanAlarms(getContext(), times);
    call.resolve();
  }

  /** يجدول الأذان + تنبيه «قبل الأذان» (٥/١٠/١٥ دقيقة) — مستخدمة من الواجهة ومن إعادة التشغيل. */
  static void scheduleAdhanAlarms(Context c, JSONArray times) {
    AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
    int pre = prefs(c).getInt("preAdhanMin", 10);
    for (int i = 0; i < times.length(); i++) {
      try {
        JSONObject t = times.getJSONObject(i);
        long at = t.getLong("at"); String name = t.optString("name", "الصلاة");
        if (at <= System.currentTimeMillis()) continue;
        Intent in = new Intent(c, AdhanAlarmReceiver.class).setAction("com.tasneem.ADHAN");
        in.putExtra("name", name); in.putExtra("request", 3000 + i);
        PendingIntent pi = PendingIntent.getBroadcast(c, 3000 + i, in, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        setAlarm(c, am, at, pi);
        long preAt = at - pre * 60000L;
        if (pre > 0 && preAt > System.currentTimeMillis()) {
          Intent pin = new Intent(c, PreAdhanReceiver.class).setAction("com.tasneem.PREADHAN");
          pin.putExtra("name", name); pin.putExtra("pre", pre);
          PendingIntent ppi = PendingIntent.getBroadcast(c, 3500 + i, pin, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
          setAlarm(c, am, preAt, ppi);
        }
      } catch (Exception ignored) {}
    }
  }

  static void setAlarm(Context c, AlarmManager am, long at, PendingIntent pi) {
    if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
    else am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
  }

  // ---------- ذكر كل فترة (سبحان الله / الحمد لله / الله أكبر / لا إله إلا الله / أستغفر الله) ----------
  static void scheduleDhikr(Context c, boolean advance) {
    try {
      SharedPreferences p = prefs(c);
      AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
      Intent in = new Intent(c, DhikrAlarmReceiver.class).setAction("com.tasneem.DHIKR");
      PendingIntent pi = PendingIntent.getBroadcast(c, DHIKR_ID, in, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
      if (!p.getBoolean("periodicEnabled", true)) { am.cancel(pi); p.edit().remove("dhikr_next").remove("dhikr_every").apply(); return; }
      int min = Math.max(5, p.getInt("periodicMin", 60));
      long now = System.currentTimeMillis(), next = p.getLong("dhikr_next", 0);
      // الفاصل اتغيّر أو الموعد فات أو ده تنبيه وصل → موعد جديد؛ غير كده نثبّت نفس الموعد (فتح التطبيق مايأخّرش التنبيه)
      if (advance || next <= now || p.getInt("dhikr_every", 0) != min) next = now + min * 60000L;
      p.edit().putLong("dhikr_next", next).putInt("dhikr_every", min).apply();
      setAlarm(c, am, next, pi);
    } catch (Exception ignored) {}
  }

  // ---------- صلاة على النبي كل فترة (غير فتح الهاتف) ----------
  static void scheduleSalawat(Context c, boolean advance) {
    try {
      SharedPreferences p = prefs(c);
      AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
      Intent in = new Intent(c, SalawatAlarmReceiver.class).setAction("com.tasneem.SALAWAT");
      PendingIntent pi = PendingIntent.getBroadcast(c, 2810, in, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
      if (!p.getBoolean("salawatPeriodicEnabled", false)) { am.cancel(pi); p.edit().remove("salawat_next").remove("salawat_every").apply(); return; }
      int min = Math.max(1, p.getInt("salawatPeriodicMin", 15));
      long now = System.currentTimeMillis(), next = p.getLong("salawat_next", 0);
      if (advance || next <= now || p.getInt("salawat_every", 0) != min) next = now + min * 60000L;
      p.edit().putLong("salawat_next", next).putInt("salawat_every", min).apply();
      setAlarm(c, am, next, pi);
    } catch (Exception ignored) {}
  }

  static void showDhikr(Context c) {
    ensureChannels(c);
    String z = DHIKR[new Random().nextInt(DHIKR.length)];
    Intent open = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
    PendingIntent op = open == null ? null : PendingIntent.getActivity(c, 2601, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    NotificationCompat.Builder b = new NotificationCompat.Builder(c, DHIKR_CHANNEL).setSmallIcon(R.drawable.ic_stat_mosque)
      .setContentTitle(Lang.t(c, "ذكر", "Dhikr")).setContentText(z).setStyle(new NotificationCompat.BigTextStyle().bigText(z))
      .setAutoCancel(true).setPriority(NotificationCompat.PRIORITY_HIGH).setCategory(NotificationCompat.CATEGORY_MESSAGE).setVisibility(NotificationCompat.VISIBILITY_PUBLIC).setContentIntent(op);
    ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).notify(DHIKR_ID, b.build());
  }

  static void showPreAdhan(Context c, String name, int pre) {
    ensureChannels(c);
    if (name == null) name = "الصلاة";
    // الإشعار بيظهر دايمًا؛ لو في مكالمة بنستخدم القناة الصامتة عشان صوت «يا عباد الله» مايطلعش
    String m = Lang.en(c) ? pre + " minutes" : (pre <= 10 ? pre + " دقائق" : pre + " دقيقة");
    Intent open = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
    PendingIntent op = open == null ? null : PendingIntent.getActivity(c, 2701, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    boolean withSnd = prefs(c).getBoolean("preAdhanSound", true) && !CallState.active(c);
    if (withSnd) { try { PreAdhanSound.play(c); } catch (Exception ignored) {} }
    NotificationCompat.Builder b = new NotificationCompat.Builder(c, withSnd ? PREADHAN_SND_CHANNEL : PREADHAN_QUIET_CHANNEL).setSmallIcon(R.drawable.ic_stat_mosque)
      .setContentTitle(Lang.en(c) ? (m + " until the " + Lang.prayer(c, name) + " Adhan") : ("باقي " + m + " على أذان " + name)).setContentText(Lang.t(c, "استعدّ للصلاة", "Get ready for prayer"))
      .setAutoCancel(true).setPriority(NotificationCompat.PRIORITY_HIGH).setCategory(NotificationCompat.CATEGORY_REMINDER).setContentIntent(op);
    ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).notify(PRE_ID, b.build());
  }

  // ---------- بوصلة القبلة (حساس الجهاز مباشرة + تعويض الميل + الانحراف المغناطيسي) ----------
  private SensorManager compassMgr;
  private SensorEventListener compassL;
  private final float[] rotM = new float[9], remapM = new float[9], oriV = new float[3];
  private float[] gravV, geoV;
  private double sinS, cosS; private boolean smoothInit; private long lastEmit; private float declination; private int compAcc = 3;

  @PluginMethod public void startCompass(PluginCall call) {
    stopCompassInternal();
    try {
      Context c = getContext();
      double lat = call.getDouble("lat", 0.0), lng = call.getDouble("lng", 0.0);
      declination = new GeomagneticField((float) lat, (float) lng, 0f, System.currentTimeMillis()).getDeclination();
      compassMgr = (SensorManager) c.getSystemService(Context.SENSOR_SERVICE);
      final Sensor rv = compassMgr.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
      smoothInit = false; gravV = null; geoV = null;
      compassL = new SensorEventListener() {
        @Override public void onSensorChanged(SensorEvent e) {
          int t = e.sensor.getType();
          if (t == Sensor.TYPE_ROTATION_VECTOR) { SensorManager.getRotationMatrixFromVector(rotM, e.values); emitHeading(); }
          else if (t == Sensor.TYPE_ACCELEROMETER) { gravV = lowPass(e.values, gravV); tryLegacy(); }
          else if (t == Sensor.TYPE_MAGNETIC_FIELD) { geoV = lowPass(e.values, geoV); tryLegacy(); }
        }
        @Override public void onAccuracyChanged(Sensor s, int a) { compAcc = a; }
      };
      boolean ok;
      ok = rv != null && compassMgr.registerListener(compassL, rv, SensorManager.SENSOR_DELAY_UI);
      if (!ok) {
        Sensor ac = compassMgr.getDefaultSensor(Sensor.TYPE_ACCELEROMETER), mg = compassMgr.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD);
        ok = ac != null && mg != null
          && compassMgr.registerListener(compassL, ac, SensorManager.SENSOR_DELAY_GAME)
          && compassMgr.registerListener(compassL, mg, SensorManager.SENSOR_DELAY_GAME);
      }
      JSObject r = new JSObject(); r.put("ok", ok); r.put("rotationVector", rv != null); r.put("declination", declination);
      call.resolve(r);
    } catch (Exception e) { JSObject r = new JSObject(); r.put("ok", false); r.put("error", String.valueOf(e)); call.resolve(r); }
  }

  private float[] lowPass(float[] in, float[] out) {
    if (out == null) return in.clone();
    for (int i = 0; i < 3; i++) out[i] += 0.2f * (in[i] - out[i]);
    return out;
  }
  private void tryLegacy() {
    if (gravV != null && geoV != null && SensorManager.getRotationMatrix(rotM, null, gravV, geoV)) emitHeading();
  }
  private void emitHeading() {
    float[] m = rotM;
    if (Math.abs(m[8]) > 0.5f) SensorManager.getOrientation(m, oriV);              // الفون أفقي: اتجاه أعلى الفون
    else { SensorManager.remapCoordinateSystem(m, SensorManager.AXIS_X, SensorManager.AXIS_Z, remapM); SensorManager.getOrientation(remapM, oriV); } // الفون واقف: اتجاه الكاميرا الخلفية
    double h = Math.toRadians((Math.toDegrees(oriV[0]) + declination + 360.0) % 360.0);
    if (!smoothInit) { sinS = Math.sin(h); cosS = Math.cos(h); smoothInit = true; }
    else { sinS += 0.12 * (Math.sin(h) - sinS); cosS += 0.12 * (Math.cos(h) - cosS); }   // تنعيم دائري: مفيش قفزة عند 0°/360°
    long now = System.currentTimeMillis();
    if (now - lastEmit < 80) return; lastEmit = now;
    JSObject o = new JSObject();
    o.put("heading", (Math.toDegrees(Math.atan2(sinS, cosS)) + 360.0) % 360.0);
    o.put("accuracy", compAcc);
    notifyListeners("compass", o);
  }
  private void stopCompassInternal() {
    try { if (compassMgr != null && compassL != null) compassMgr.unregisterListener(compassL); } catch (Exception ignored) {}
    compassL = null;
  }
  @PluginMethod public void stopCompass(PluginCall call) { stopCompassInternal(); call.resolve(); }
  @Override protected void handleOnPause() { stopCompassInternal(); super.handleOnPause(); }
  @Override protected void handleOnDestroy() { stopCompassInternal(); super.handleOnDestroy(); }

  @PluginMethod public void startPlayback(PluginCall call) {
    try { Intent i=new Intent(getContext(), PlaybackService.class); if(Build.VERSION.SDK_INT>=26) getContext().startForegroundService(i); else getContext().startService(i); call.resolve(); }
    catch(Exception e){ call.resolve(); }
  }
  @PluginMethod public void stopPlayback(PluginCall call) {
    try { getContext().stopService(new Intent(getContext(), PlaybackService.class)); } catch(Exception ignored){}
    call.resolve();
  }

  @PluginMethod public void stopAdhan(PluginCall call) {
    try { getContext().stopService(new Intent(getContext(), AdhanService.class)); } catch(Exception ignored) {}
    ((NotificationManager)getContext().getSystemService(Context.NOTIFICATION_SERVICE)).cancel(AdhanService.ID);
    call.resolve();
  }

  @PluginMethod public void pullCounts(PluginCall call) {
    SharedPreferences p=prefs(getContext());
    JSObject r=new JSObject();
    r.put("salawat",p.getInt("pending_salawat",0)); r.put("gateRead",p.getInt("pending_gate",0)); r.put("gateChars",p.getInt("pending_chars",0)); r.put("lockRead",p.getInt("pending_lock",0));
    p.edit().putInt("pending_salawat",0).putInt("pending_gate",0).putInt("pending_chars",0).putInt("pending_lock",0).apply();
    call.resolve(r);
  }

  @PluginMethod public void requestPinWidget(PluginCall call) {
    JSObject r=new JSObject(); boolean ok=false;
    try {
      android.appwidget.AppWidgetManager m=android.appwidget.AppWidgetManager.getInstance(getContext());
      if (Build.VERSION.SDK_INT>=26 && m.isRequestPinAppWidgetSupported()) ok=m.requestPinAppWidget(new ComponentName(getContext(),WirdWidget.class),null,null);
    } catch(Exception ignored){}
    r.put("supported",ok); call.resolve(r);
  }
  /* ---------- تحديث التطبيق من GitHub Releases: تنزيل APK (بيكمّل لو النت قطع) + فحص التوقيع + فتح مثبّت أندرويد ---------- */
  private static HttpURLConnection openFollow(String url, long from) throws IOException {
    String cur = url;
    for (int i = 0; i < 8; i++) {
      HttpURLConnection h = (HttpURLConnection) new URL(cur).openConnection();
      h.setInstanceFollowRedirects(false);
      h.setConnectTimeout(20000); h.setReadTimeout(45000);
      h.setRequestProperty("User-Agent", "Wird-Updater");
      h.setRequestProperty("Accept-Encoding", "identity");
      if (from > 0) h.setRequestProperty("Range", "bytes=" + from + "-");
      int code = h.getResponseCode();
      if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
        String loc = h.getHeaderField("Location"); h.disconnect();
        if (loc == null) throw new IOException("http_" + code);
        cur = new URL(new URL(cur), loc).toString();
        if (!cur.startsWith("https://")) throw new IOException("bad_redirect");
        continue;
      }
      return h;
    }
    throw new IOException("too_many_redirects");
  }

  private void downloadApk(String url, File f) throws IOException {
    long got = 0, total = -1; int fails = 0, lastPct = -2;
    while (true) {
      HttpURLConnection h = null;
      try {
        h = openFollow(url, got);
        int code = h.getResponseCode();
        if (code == 416) { if (total > 0 && got >= total) return; throw new IOException("http_416"); }
        if (code != 200 && code != 206) throw new IOException("http_" + code);
        boolean append = (code == 206 && got > 0);
        if (!append) got = 0;
        long len = h.getContentLengthLong();
        total = len > 0 ? got + len : -1;
        InputStream in = h.getInputStream();
        FileOutputStream out = new FileOutputStream(f, append);
        try {
          byte[] buf = new byte[65536]; int n;
          while ((n = in.read(buf)) > 0) {
            out.write(buf, 0, n); got += n;
            int pct = total > 0 ? (int) (got * 100 / total) : -1;
            if (pct != lastPct) { lastPct = pct; JSObject o = new JSObject(); o.put("percent", pct); o.put("bytes", got); notifyListeners("updateProgress", o); }
          }
          out.flush();
        } finally {
          try { out.close(); } catch (Exception ignored) {}
          try { in.close(); } catch (Exception ignored) {}
        }
        if (total > 0 && got < total) throw new IOException("short_read");
        return;
      } catch (IOException e) {
        String m = String.valueOf(e.getMessage());
        if (m.contains("ENOSPC") || m.contains("No space")) throw new IOException("no_space");
        if (m.startsWith("http_4") || m.equals("bad_redirect") || ++fails > 8) throw e;
        try { Thread.sleep(1500L * fails); } catch (InterruptedException ie) { throw new IOException("interrupted"); }
        got = f.exists() ? f.length() : 0;
      } finally { if (h != null) h.disconnect(); }
    }
  }

  private static java.util.Set<String> certSet(android.content.pm.PackageInfo p) {
    java.util.HashSet<String> out = new java.util.HashSet<String>();
    try {
      java.util.List<android.content.pm.Signature> all = new java.util.ArrayList<android.content.pm.Signature>();
      if (Build.VERSION.SDK_INT >= 28) {
        android.content.pm.SigningInfo si = p.signingInfo;
        if (si != null) {
          android.content.pm.Signature[] a1 = si.getApkContentsSigners(), a2 = si.getSigningCertificateHistory();
          if (a1 != null) all.addAll(java.util.Arrays.asList(a1));
          if (a2 != null) all.addAll(java.util.Arrays.asList(a2));
        }
      }
      if (p.signatures != null) all.addAll(java.util.Arrays.asList(p.signatures));
      for (android.content.pm.Signature g : all) {
        byte[] d = java.security.MessageDigest.getInstance("SHA-256").digest(g.toByteArray());
        out.add(android.util.Base64.encodeToString(d, android.util.Base64.NO_WRAP));
      }
    } catch (Throwable ignored) {}
    return out;
  }

  /** بيفحص الـ APK المنزّل قبل ما نفتح المثبّت: null = تمام، وإلا كود المشكلة */
  private static String checkApk(Context c, File f) {
    try {
      PackageManager pm = c.getPackageManager();
      int flags = Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
      android.content.pm.PackageInfo ni = pm.getPackageArchiveInfo(f.getAbsolutePath(), flags);
      if (ni == null) return "apk_corrupt";
      if (!c.getPackageName().equals(ni.packageName)) return "apk_other_package";
      android.content.pm.PackageInfo oi = pm.getPackageInfo(c.getPackageName(), flags);
      long nv = Build.VERSION.SDK_INT >= 28 ? ni.getLongVersionCode() : ni.versionCode;
      long ov = Build.VERSION.SDK_INT >= 28 ? oi.getLongVersionCode() : oi.versionCode;
      if (nv < ov) return "apk_older";
      java.util.Set<String> a = certSet(ni), b = certSet(oi);
      if (!a.isEmpty() && !b.isEmpty() && java.util.Collections.disjoint(a, b)) return "apk_signature";
      return null;
    } catch (Throwable t) { return null; }   // لو الفحص نفسه فشل ما نمنعش التثبيت
  }

  @PluginMethod public void installApk(final PluginCall call) {
    final String url = call.getString("url");
    if (url == null || !url.startsWith("https://")) { call.reject("bad_url"); return; }
    final Context c = getContext();
    if (Build.VERSION.SDK_INT >= 26 && !c.getPackageManager().canRequestPackageInstalls()) {
      try {
        Intent st = new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, android.net.Uri.parse("package:" + c.getPackageName()));
        st.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        c.startActivity(st);
      } catch (Exception ignored) {}
      JSObject r = new JSObject(); r.put("needPermission", true); call.resolve(r); return;
    }
    new Thread(new Runnable() { @Override public void run() {
      try {
        File dir = new File(c.getCacheDir(), "updates"); dir.mkdirs();
        File[] old = dir.listFiles(); if (old != null) for (File o : old) { try { o.delete(); } catch (Exception ignored) {} }
        File f = new File(dir, "wird-update.apk");
        downloadApk(url, f);
        String problem = checkApk(c, f);
        if (problem != null) { call.reject(problem); return; }
        android.net.Uri u = androidx.core.content.FileProvider.getUriForFile(c, c.getPackageName() + ".fileprovider", f);
        Intent i = new Intent(Intent.ACTION_VIEW);
        i.setDataAndType(u, "application/vnd.android.package-archive");
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        c.startActivity(i);
        JSObject r = new JSObject(); r.put("done", true); call.resolve(r);
      } catch (IOException e) {
        call.reject(String.valueOf(e.getMessage()));
      } catch (Throwable e) {
        call.reject("install_failed: " + e.getClass().getSimpleName() + " " + e.getMessage());
      }
    } }).start();
  }

  /** فتح رابط في المتصفح (تنزيل التحديث يدويًا لو التنزيل جوه التطبيق فشل) */
  @PluginMethod public void openExternal(PluginCall call) {
    try {
      String u = call.getString("url", "");
      if (u == null || !u.startsWith("https://")) { call.reject("bad_url"); return; }
      Intent i = new Intent(Intent.ACTION_VIEW, android.net.Uri.parse(u)); i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
      getContext().startActivity(i); call.resolve();
    } catch (Exception e) { call.reject("open_failed"); }
  }

  /* مشاركة التطبيق نفسه: بننسخ الـ APK المثبّت عندنا لكاش التطبيق وبنبعته عن طريق FileProvider
     (واتساب / بلوتوث / Nearby Share / أي تطبيق). لو التطبيق متثبّت من Google Play كـ split APK
     مفيش APK واحد كامل نبعته، فبنرجّع خطأ "split_apk" والـ JS بيبعت رابط Google Play بدله. */
  @PluginMethod public void shareApk(final PluginCall call) {
    final Context c = getContext();
    final String text = call.getString("text", "");
    final String title = call.getString("title", "Wird");
    try {
      android.content.pm.ApplicationInfo ai = c.getApplicationInfo();
      if (ai.splitSourceDirs != null && ai.splitSourceDirs.length > 0) { call.reject("split_apk"); return; }
    } catch (Exception ignored) {}
    new Thread(new Runnable() { @Override public void run() {
      try {
        File src = new File(c.getApplicationInfo().sourceDir);
        File dir = new File(c.getCacheDir(), "share"); dir.mkdirs();
        File out = new File(dir, "Wird.apk");
        if (!out.exists() || out.length() != src.length() || out.lastModified() < src.lastModified()) {
          InputStream in = new java.io.FileInputStream(src); FileOutputStream os = new FileOutputStream(out);
          byte[] buf = new byte[262144]; int n;
          while ((n = in.read(buf)) > 0) os.write(buf, 0, n);
          os.flush(); os.close(); in.close();
        }
        final android.net.Uri u = androidx.core.content.FileProvider.getUriForFile(c, c.getPackageName() + ".fileprovider", out);
        final Intent i = new Intent(Intent.ACTION_SEND);
        i.setType("application/vnd.android.package-archive");
        i.putExtra(Intent.EXTRA_STREAM, u);
        i.putExtra(Intent.EXTRA_TEXT, text);
        i.putExtra(Intent.EXTRA_SUBJECT, title);
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        final Intent chooser = Intent.createChooser(i, title);
        chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        getActivity().runOnUiThread(new Runnable() { @Override public void run() {
          try { getActivity().startActivity(chooser); call.resolve(); }
          catch (Exception e) { call.reject("share_failed", e); }
        } });
      } catch (Exception e) { call.reject("share_failed", e); }
    } }).start();
  }

  /* V88: مشاركة صورة (بطاقة آية) عن طريق FileProvider — واتساب / أي تطبيق */
  @PluginMethod public void shareImage(final PluginCall call) {
    final Context c = getContext();
    final String data = call.getString("data");
    final String text = call.getString("text", "");
    final String title = call.getString("title", "Wird");
    if (data == null) { call.reject("no_data"); return; }
    new Thread(new Runnable() { @Override public void run() {
      try {
        byte[] b = android.util.Base64.decode(data, android.util.Base64.DEFAULT);
        File dir = new File(c.getCacheDir(), "share"); dir.mkdirs();
        File out = new File(dir, "wird-ayah-" + System.currentTimeMillis() + ".jpg");
        FileOutputStream os = new FileOutputStream(out); os.write(b); os.flush(); os.close();
        final android.net.Uri u = androidx.core.content.FileProvider.getUriForFile(c, c.getPackageName() + ".fileprovider", out);
        final Intent i = new Intent(Intent.ACTION_SEND);
        i.setType("image/jpeg");
        i.putExtra(Intent.EXTRA_STREAM, u);
        if (text != null && text.length() > 0) i.putExtra(Intent.EXTRA_TEXT, text);
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        final Intent chooser = Intent.createChooser(i, title);
        chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        getActivity().runOnUiThread(new Runnable() { @Override public void run() {
          try { getActivity().startActivity(chooser); call.resolve(); }
          catch (Exception e) { call.reject("share_failed", e); }
        } });
      } catch (Exception e) { call.reject("share_failed", e); }
    } }).start();
  }

  /* V92: مشاركة ملف (نسخة احتياطية JSON) عن طريق FileProvider */
  @PluginMethod public void shareFile(final PluginCall call) {
    final Context c = getContext();
    final String data = call.getString("data");
    final String text = call.getString("text", "");
    final String title = call.getString("title", "Wird");
    final String mime = call.getString("mime", "application/octet-stream");
    String nm = call.getString("name", "wird-file");
    final String name = nm.replaceAll("[^A-Za-z0-9._-]", "_");
    if (data == null) { call.reject("no_data"); return; }
    new Thread(new Runnable() { @Override public void run() {
      try {
        byte[] b = android.util.Base64.decode(data, android.util.Base64.DEFAULT);
        File dir = new File(c.getCacheDir(), "share"); dir.mkdirs();
        File out = new File(dir, name);
        FileOutputStream os = new FileOutputStream(out); os.write(b); os.flush(); os.close();
        final android.net.Uri u = androidx.core.content.FileProvider.getUriForFile(c, c.getPackageName() + ".fileprovider", out);
        final Intent i = new Intent(Intent.ACTION_SEND);
        i.setType(mime);
        i.putExtra(Intent.EXTRA_STREAM, u);
        if (text != null && text.length() > 0) i.putExtra(Intent.EXTRA_TEXT, text);
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        final Intent chooser = Intent.createChooser(i, title);
        chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        getActivity().runOnUiThread(new Runnable() { @Override public void run() {
          try { getActivity().startActivity(chooser); call.resolve(); }
          catch (Exception e) { call.reject("share_failed", e); }
        } });
      } catch (Exception e) { call.reject("share_failed", e); }
    } }).start();
  }

  /* V88: إبقاء الشاشة صاحية (وضع الخشوع) */
  @PluginMethod public void keepAwake(final PluginCall call) {
    final boolean on = call.getBoolean("on", true);
    try {
      getActivity().runOnUiThread(new Runnable() { @Override public void run() {
        try {
          if (on) getActivity().getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
          else getActivity().getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        } catch (Exception ignored) {}
      } });
    } catch (Exception ignored) {}
    call.resolve();
  }

  static void ensureChannels(Context c) {
    if (Build.VERSION.SDK_INT<26) return;
    NotificationManager nm=(NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE);
    NotificationChannel ay=new NotificationChannel(AYAH_CHANNEL,Lang.t(c,"آية اليوم","Ayah of the day"),NotificationManager.IMPORTANCE_HIGH);
    NotificationChannel sal=new NotificationChannel(SALAWAT_CHANNEL,Lang.t(c,"الصلاة على النبي","Salawat on the Prophet"),NotificationManager.IMPORTANCE_HIGH);
    sal.setDescription(Lang.t(c,"تنبيه الصلاة على النبي ﷺ عند فتح الهاتف","Salawat on the Prophet ﷺ alert when you unlock the phone")); sal.setSound(null,null); sal.enableVibration(false);
    NotificationChannel dh=new NotificationChannel(DHIKR_CHANNEL,Lang.t(c,"ذكر كل فترة","Periodic dhikr"),NotificationManager.IMPORTANCE_HIGH);
    NotificationChannel pa=new NotificationChannel(PREADHAN_SND_CHANNEL,Lang.t(c,"تنبيه قبل الأذان (بصوت)","Pre-Adhan alert (with sound)"),NotificationManager.IMPORTANCE_HIGH);
    // V110: الصوت بيتشغّل من PreAdhanSound (MediaPlayer) مش من القناة — قناة أندرويد القديمة كانت بتفضل صامتة ومابتتغيّرش
    pa.setSound(null,null); pa.enableVibration(true);
    try{ nm.deleteNotificationChannel("tasneem_preadhan_snd"); }catch(Exception ignored){}
    NotificationChannel paq=new NotificationChannel(PREADHAN_QUIET_CHANNEL,Lang.t(c,"تنبيه قبل الأذان (بدون صوت)","Pre-Adhan alert (silent)"),NotificationManager.IMPORTANCE_LOW);
    paq.setSound(null,null); paq.enableVibration(false);
    try{ nm.deleteNotificationChannel(PREADHAN_CHANNEL); }catch(Exception ignored){}
    NotificationChannel ad=new NotificationChannel(ADHAN_CHANNEL,Lang.t(c,"الأذان","Adhan"),NotificationManager.IMPORTANCE_HIGH);
    ad.setDescription(Lang.t(c,"تنبيه الأذان مع صوت الأذان وزر الإيقاف","Adhan alert with the Adhan sound and a stop button")); ad.enableVibration(true); ad.setSound(null,null);
    // القنوات القديمة كانت بصوت النظام الافتراضي (وأندرويد مابيغيّرش صوت قناة موجودة) — نمسحها مرة واحدة
    SharedPreferences pr=prefs(c);
    try{ nm.deleteNotificationChannel("tasneem_ayah"); nm.deleteNotificationChannel("tasneem_salawat_v4"); nm.deleteNotificationChannel("tasneem_dhikr_v1"); }catch(Exception ignored){}   // قنوات قديمة كانت أهميتها عادية (من غير إشعار منبثق)
    if(!pr.getBoolean("salawat_channels_v4",false)){
      try{ nm.deleteNotificationChannel("tasneem_salawat"); nm.deleteNotificationChannel("tasneem_salawat_silent"); nm.deleteNotificationChannel("tasneem_salawat_v2"); nm.deleteNotificationChannel("tasneem_salawat_v3"); nm.deleteNotificationChannel("tasneem_salawat_v3_silent"); }catch(Exception ignored){}
      pr.edit().putBoolean("salawat_channels_v4",true).apply();
    }
    nm.createNotificationChannel(ay); nm.createNotificationChannel(sal); nm.createNotificationChannel(ad); nm.createNotificationChannel(dh); nm.createNotificationChannel(pa); nm.createNotificationChannel(paq);
  }
  void ensureChannels(){ensureChannels(getContext());}

  static void scheduleAyahOfDay(Context c) {
    ensureChannels(c);
    Calendar cal=Calendar.getInstance(); cal.set(Calendar.HOUR_OF_DAY,8); cal.set(Calendar.MINUTE,0); cal.set(Calendar.SECOND,0); cal.set(Calendar.MILLISECOND,0);
    if(cal.getTimeInMillis()<=System.currentTimeMillis()) cal.add(Calendar.DAY_OF_YEAR,1);
    Intent in=new Intent(c,AyahAlarmReceiver.class).setAction("com.tasneem.AYAH");
    PendingIntent pi=PendingIntent.getBroadcast(c,AYAH_ID,in,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    AlarmManager am=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);
    am.cancel(pi);
    // آية جديدة كل 4 ساعات تقريبًا (بدل مرة في اليوم) — أول موعد على أقرب مضاعف من الساعة 8 صباحًا
    scheduleDhikr(c, false);
    scheduleSalawat(c, false);
    long every = 4L*60*60*1000, first = cal.getTimeInMillis();
    while (first - every > System.currentTimeMillis()) first -= every;
    if(Build.VERSION.SDK_INT>=31 && !am.canScheduleExactAlarms()) am.setInexactRepeating(AlarmManager.RTC_WAKEUP,first,every,pi);
    else am.setRepeating(AlarmManager.RTC_WAKEUP,first,every,pi);
  }

  static void cancelAdhanAlarms(Context c){
    AlarmManager am=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);
    String raw=prefs(c).getString("adhan_times","[]");
    try { JSONArray a=new JSONArray(raw); for(int i=0;i<a.length();i++){ Intent in=new Intent(c,AdhanAlarmReceiver.class).setAction("com.tasneem.ADHAN"); PendingIntent pi=PendingIntent.getBroadcast(c,3000+i,in,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE); am.cancel(pi); Intent pin=new Intent(c,PreAdhanReceiver.class).setAction("com.tasneem.PREADHAN"); am.cancel(PendingIntent.getBroadcast(c,3500+i,pin,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE)); } } catch(Exception ignored){}
  }

  static JSONObject nextAyah(Context c){
    try {
      String raw=readAsset(c,"public/data/quran.json");
      JSONArray a=new JSONArray(raw);
      int idx=prefs(c).getInt("ayah_index",0)%a.length();
      JSONObject q=a.getJSONObject(idx);
      prefs(c).edit().putInt("ayah_index",(idx+1)%a.length()).apply();
      return q;
    } catch(Exception e){ return null; }
  }
  static String readAsset(Context c,String name)throws Exception{ InputStream in=c.getAssets().open(name); ByteArrayOutputStream out=new ByteArrayOutputStream(); byte[] b=new byte[8192]; int n; while((n=in.read(b))!=-1)out.write(b,0,n); in.close(); return out.toString("UTF-8"); }
  static void showAyah(Context c){
    ensureChannels(c); JSONObject q=nextAyah(c); if(q==null)return;
    String text=q.optString("text_uthmani",q.optString("text_clean","")); String surah=Lang.en(c)?("Surah "+q.optString("surah_name_en","")):q.optString("surah_name","سورة"); int ayah=q.optInt("ayah",0);
    Intent read=new Intent(c,NotificationActionReceiver.class).setAction("com.tasneem.READ_AYAH").putExtra("id",AYAH_ID);
    PendingIntent rp=PendingIntent.getBroadcast(c,AYAH_ID,read,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    NotificationCompat.Builder b=new NotificationCompat.Builder(c,AYAH_CHANNEL).setSmallIcon(R.drawable.ic_stat_mosque).setContentTitle(Lang.t(c,"آية اليوم","Ayah of the day")).setContentText(surah+Lang.t(c," — آية "," — ayah ")+ayah).setStyle(new NotificationCompat.BigTextStyle().bigText(text)).setAutoCancel(true).setPriority(NotificationCompat.PRIORITY_HIGH).setCategory(NotificationCompat.CATEGORY_MESSAGE).setVisibility(NotificationCompat.VISIBILITY_PUBLIC).addAction(new NotificationCompat.Action(0,Lang.t(c,"✓ قرأت الآية","✓ I read the ayah"),rp));
    ((NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE)).notify(AYAH_ID,b.build());
  }
}
