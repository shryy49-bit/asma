package com.mahmoudsherif.wird;
import android.app.*;
import android.content.*;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.util.TypedValue;
import android.view.*;
import android.widget.*;
import androidx.core.app.NotificationCompat;
import org.json.*;

/**
 * أذكار عائمة على جنب الشاشة (فوق أي تطبيق) — ذكر واحد في كل مرة بالترتيب، بفاصل واحد يحدده المستخدم.
 * منفصلة تمامًا عن الإشعارات العادية (الذكر الدوري/الأذان/آية اليوم… كلها زي ما هي).
 * لو صلاحية «العرض فوق التطبيقات» مش مفعّلة: بنعرض إشعار عالي الأهمية في قناة مستقلة كبديل.
 */
public class FloatDhikr {
  static final String[] TXT = {
    "الله أكبر", "الحمد لله", "لا إله إلا الله", "سبحان الله",
    "سبحان الله وبحمده سبحان الله العظيم", "أستغفر الله", "لا حول ولا قوة إلا بالله"
  };
  static final int REQ = 2900, NOTIF_ID = 2950;
  static final String CHANNEL = "tasneem_float_v1";
  static final Handler H = new Handler(Looper.getMainLooper());
  static View cur; static Runnable curDismiss;

  static boolean canOverlay(Context c) { return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(c); }

  /** الفاصل الواحد بين كل ذكر وذكر (بالدقايق). */
  static int minutes(Context c) {
    int m = TasneemPlugin.prefs(c).getInt("floatEveryMin", 5);
    return m > 0 ? m : 5;
  }

  static void scheduleAll(Context c, boolean advance) { schedule(c, advance); }

  static PendingIntent pi(Context c, int idx) {
    Intent in = new Intent(c, FloatDhikrReceiver.class).setAction("com.tasneem.FLOAT").setData(Uri.parse("tasneem://float/" + idx));
    return PendingIntent.getBroadcast(c, REQ + idx, in, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
  }

  /** منبّه واحد بس لكل الأذكار (بيستخدم pi(0)). المنبّهات القديمة (لكل ذكر) بتتلغي. */
  static void schedule(Context c, boolean advance) {
    try {
      SharedPreferences p = TasneemPlugin.prefs(c);
      AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
      for (int i = 1; i < TXT.length; i++) { am.cancel(pi(c, i)); p.edit().remove("fd_next_" + i).remove("fd_every_" + i).apply(); }
      PendingIntent pi = pi(c, 0);
      int min = minutes(c);
      if (!p.getBoolean("floatEnabled", false)) {
        am.cancel(pi); p.edit().remove("fd_next_0").remove("fd_every_0").apply(); return;
      }
      long now = System.currentTimeMillis(), next = p.getLong("fd_next_0", 0);
      if (advance || next <= now || p.getInt("fd_every_0", 0) != min) next = now + min * 60000L;
      p.edit().putLong("fd_next_0", next).putInt("fd_every_0", min).apply();
      TasneemPlugin.setAlarm(c, am, next, pi);
    } catch (Exception ignored) {}
  }

  /** بيتنادى من المنبّه: بيظهر الذكر اللي دوره بالترتيب (واحد بس). مش بيظهر أثناء مكالمة أو والشاشة مقفولة، وساعتها الدور مبيتحركش. */
  static void fire(Context c) {
    SharedPreferences p = TasneemPlugin.prefs(c);
    if (!p.getBoolean("floatEnabled", false)) return;
    if (CallState.active(c)) return;
    PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
    if (pm != null && !pm.isInteractive()) return;
    KeyguardManager km = (KeyguardManager) c.getSystemService(Context.KEYGUARD_SERVICE);
    if (km != null && km.isKeyguardLocked()) return;
    int pos = p.getInt("fd_pos", 0); if (pos < 0 || pos >= TXT.length) pos = 0;
    p.edit().putInt("fd_pos", (pos + 1) % TXT.length).apply();
    show(c, pos);
  }

  static void show(final Context c0, final int idx) {
    final Context c = c0.getApplicationContext();
    if (idx < 0 || idx >= TXT.length) return;
    if (!canOverlay(c)) { notifyFallback(c, idx); return; }
    H.post(new Runnable() { public void run() { try { showOverlay(c, idx); } catch (Exception e) { notifyFallback(c, idx); } } });
  }

  static int dp(Context c, float v) { return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, c.getResources().getDisplayMetrics()); }

  /** كبسولة بتصميم «الله أكبر»: إطار ذهبي، جامع أخضر يمين، زخرفة خضرا شمال، وموجات صوت ذهبية. */
  static View pill(Context c, String text) {
    LinearLayout outer = new LinearLayout(c);
    outer.setOrientation(LinearLayout.HORIZONTAL); outer.setGravity(Gravity.CENTER_VERTICAL);
    outer.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
    ImageView arcs = new ImageView(c);
    arcs.setImageResource(R.drawable.ic_sound_arcs);
    outer.addView(arcs, new LinearLayout.LayoutParams(dp(c, 22), dp(c, 34)));

    LinearLayout row = new LinearLayout(c);
    row.setOrientation(LinearLayout.HORIZONTAL); row.setGravity(Gravity.CENTER_VERTICAL);
    row.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
    GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, new int[]{0xFFFFF8E1, 0xFFFBEBBE});
    bg.setCornerRadius(dp(c, 40)); bg.setStroke(dp(c, 3), 0xFFE2B53C);
    row.setBackground(bg); row.setElevation(dp(c, 12));
    row.setPadding(dp(c, 3), dp(c, 3), dp(c, 3), dp(c, 3));

    ImageView ic = new ImageView(c);
    ic.setImageResource(R.drawable.ic_mosque_pill); ic.setColorFilter(0xFF0E5A2A);
    LinearLayout.LayoutParams il = new LinearLayout.LayoutParams(dp(c, 58), dp(c, 46));
    il.rightMargin = dp(c, 12); row.addView(ic, il);

    TextView t = new TextView(c);
    t.setText(text); t.setTypeface(Typeface.DEFAULT_BOLD); t.setGravity(Gravity.CENTER);
    t.setTextSize(TypedValue.COMPLEX_UNIT_SP, text.length() > 14 ? 19 : 28);
    t.setTextColor(0xFF0E5A2A); t.setMaxLines(2);
    t.setMaxWidth(dp(c, 210)); t.setPadding(dp(c, 14), dp(c, 8), dp(c, 14), dp(c, 8));
    row.addView(t, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));

    View cap = new View(c);
    GradientDrawable cg = new GradientDrawable(); cg.setColor(0xFF0E5A2A);
    float r = dp(c, 36);
    cg.setCornerRadii(new float[]{r, r, 0, 0, 0, 0, r, r});
    cg.setStroke(dp(c, 2), 0xFFE2B53C);
    cap.setBackground(cg);
    row.addView(cap, new LinearLayout.LayoutParams(dp(c, 20), ViewGroup.LayoutParams.MATCH_PARENT));

    outer.addView(row, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
    return outer;
  }

  static void showOverlay(final Context c, int idx) {
    final WindowManager wm = (WindowManager) c.getSystemService(Context.WINDOW_SERVICE);
    removeNow(wm);
    View stack = pill(c, TXT[idx]);   // كل ذكر بيظهر لوحده
    int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
    WindowManager.LayoutParams wp = new WindowManager.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, type,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
      PixelFormat.TRANSLUCENT);
    wp.gravity = Gravity.TOP | Gravity.RIGHT;
    int sb = 0; int rid = c.getResources().getIdentifier("status_bar_height", "dimen", "android");
    if (rid > 0) sb = c.getResources().getDimensionPixelSize(rid);
    wp.y = sb + dp(c, 6);   // تحت الساعة مباشرة، وبينزل من فوق
    stack.setTranslationY(-dp(c, 200));
    stack.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { dismiss(c); } });
    wm.addView(stack, wp);
    cur = stack;
    stack.animate().translationY(0).setDuration(380).start();
    curDismiss = new Runnable() { public void run() { dismiss(c); } };
    H.postDelayed(curDismiss, 7000);
  }

  static void dismiss(final Context c) {
    final View v = cur; if (v == null) return;
    if (curDismiss != null) H.removeCallbacks(curDismiss);
    v.animate().translationY(-dp(c, 200)).setDuration(300).withEndAction(new Runnable() {
      public void run() { if (cur == v) removeNow((WindowManager) c.getSystemService(Context.WINDOW_SERVICE)); }
    }).start();
  }

  static void removeNow(WindowManager wm) {
    if (curDismiss != null) H.removeCallbacks(curDismiss);
    try { if (cur != null) wm.removeView(cur); } catch (Exception ignored) {}
    cur = null;
  }

  static void notifyFallback(Context c, int idx) {
    try {
      NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
      if (Build.VERSION.SDK_INT >= 26) {
        NotificationChannel ch = new NotificationChannel(CHANNEL, Lang.t(c, "أذكار جانبية", "Side adhkar"), NotificationManager.IMPORTANCE_HIGH);
        ch.setSound(null, null); ch.enableVibration(false); nm.createNotificationChannel(ch);
      }
      Intent open = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
      PendingIntent op = open == null ? null : PendingIntent.getActivity(c, 2951, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
      Notification n = new NotificationCompat.Builder(c, CHANNEL).setSmallIcon(R.drawable.ic_stat_mosque)
        .setContentTitle(TXT[idx]).setContentText(Lang.t(c, "فعّل «العرض فوق التطبيقات» ليظهر الذكر على جنب الشاشة", "Enable “Display over other apps” so the dhikr appears on the screen edge"))
        .setAutoCancel(true).setTimeoutAfter(8000).setPriority(NotificationCompat.PRIORITY_HIGH).setContentIntent(op).build();
      nm.notify(NOTIF_ID, n);
    } catch (Exception ignored) {}
  }
}
