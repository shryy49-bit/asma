package com.mahmoudsherif.wird;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

/** ودجت الشاشة الرئيسية: آية اليوم + موعد الصلاة الجاية (من غير ما تفتح التطبيق). */
public class WirdWidget extends AppWidgetProvider {
  static final String ACT_REFRESH = "com.tasneem.WIDGET_REFRESH";

  @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
    RemoteViews rv = build(c);
    for (int id : ids) m.updateAppWidget(id, rv);
    scheduleNext(c);
  }

  @Override public void onReceive(Context c, Intent in) {
    super.onReceive(c, in);
    String a = in == null ? null : in.getAction();
    if (ACT_REFRESH.equals(a) || Intent.ACTION_DATE_CHANGED.equals(a) || Intent.ACTION_TIME_CHANGED.equals(a)
        || Intent.ACTION_TIMEZONE_CHANGED.equals(a)) updateAll(c);
  }

  @Override public void onEnabled(Context c) { scheduleNext(c); }

  @Override public void onDisabled(Context c) {
    try { ((AlarmManager) c.getSystemService(Context.ALARM_SERVICE)).cancel(refreshIntent(c)); } catch (Exception ignored) {}
  }

  static PendingIntent refreshIntent(Context c) {
    Intent in = new Intent(c, WirdWidget.class).setAction(ACT_REFRESH);
    return PendingIntent.getBroadcast(c, 4100, in, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
  }

  static void updateAll(Context c) {
    try {
      AppWidgetManager m = AppWidgetManager.getInstance(c);
      int[] ids = m.getAppWidgetIds(new ComponentName(c, WirdWidget.class));
      if (ids == null || ids.length == 0) return;
      RemoteViews rv = build(c);
      for (int id : ids) m.updateAppWidget(id, rv);
      scheduleNext(c);
    } catch (Exception ignored) {}
  }

  /** أقرب صلاة جاية من الجدول اللي بعتته الواجهة (widget_times)، أو null. */
  static JSONObject nextPrayer(Context c) {
    try {
      JSONArray a = new JSONArray(TasneemPlugin.prefs(c).getString("widget_times", "[]"));
      long now = System.currentTimeMillis(), best = Long.MAX_VALUE; JSONObject pick = null;
      for (int i = 0; i < a.length(); i++) {
        JSONObject o = a.getJSONObject(i); long at = o.getLong("at");
        if (at > now && at < best) { best = at; pick = o; }
      }
      return pick;
    } catch (Exception e) { return null; }
  }

  /** آية اليوم: ثابتة طول اليوم، وبتتغيّر كل يوم (بنتجنّب الآيات القصيرة جدًا والطويلة جدًا). */
  static String[] ayahOfDay(Context c) {
    SharedPreferences p = TasneemPlugin.prefs(c);
    Calendar cal = Calendar.getInstance();
    String day = cal.get(Calendar.YEAR) + "-" + cal.get(Calendar.DAY_OF_YEAR);
    if (day.equals(p.getString("widget_ayah_day", "")) && p.getString("widget_ayah_text", "").length() > 0)
      return new String[]{p.getString("widget_ayah_text", ""), p.getString("widget_ayah_ref", "")};
    try {
      JSONArray a = new JSONArray(TasneemPlugin.readAsset(c, "public/data/quran.json"));
      int n = a.length();
      long seed = cal.get(Calendar.YEAR) * 400L + cal.get(Calendar.DAY_OF_YEAR);
      int idx = (int) ((seed * 7919L) % n);
      for (int k = 0; k < 300; k++) {
        JSONObject q = a.getJSONObject((idx + k) % n);
        String t = q.optString("text_uthmani", "");
        if (t.length() >= 25 && t.length() <= 190) {
          String ref = q.optString("surah_name", "") + " • " + q.optInt("ayah");
          p.edit().putString("widget_ayah_day", day).putString("widget_ayah_text", t).putString("widget_ayah_ref", ref).apply();
          return new String[]{t, ref};
        }
      }
    } catch (Exception ignored) {}
    return new String[]{"أَلَا بِذِكْرِ ٱللَّهِ تَطْمَئِنُّ ٱلْقُلُوبُ", "الرعد • 28"};
  }

  static RemoteViews build(Context c) {
    RemoteViews rv = new RemoteViews(c.getPackageName(), R_LAYOUT(c));
    String[] ay = ayahOfDay(c);
    rv.setTextViewText(id(c, "w_ayah"), "﴿ " + ay[0] + " ﴾");
    rv.setTextViewText(id(c, "w_ref"), ay[1]);
    JSONObject np = nextPrayer(c);
    String line;
    if (np == null) line = Lang.t(c, "حدّد موقعك من التطبيق لعرض موعد الصلاة", "Set your location in the app to see prayer time");
    else {
      String tm = new SimpleDateFormat("h:mm a", new Locale(Lang.t(c, "ar", "en"))).format(new Date(np.optLong("at")));
      line = Lang.t(c, "الصلاة الجاية: ", "Next prayer: ") + Lang.prayer(c, np.optString("name", "")) + "  " + tm;
    }
    rv.setTextViewText(id(c, "w_prayer"), line);
    Intent launch = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
    if (launch != null) {
      PendingIntent pi = PendingIntent.getActivity(c, 4101, launch, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
      rv.setOnClickPendingIntent(id(c, "w_root"), pi);
    }
    return rv;
  }

  static int id(Context c, String name) { return c.getResources().getIdentifier(name, "id", c.getPackageName()); }
  static int R_LAYOUT(Context c) { return c.getResources().getIdentifier("wird_widget", "layout", c.getPackageName()); }

  /** يحدّث الودجت عند أقرب صلاة، أو منتصف الليل (آية جديدة) — أيهما أقرب. */
  static void scheduleNext(Context c) {
    try {
      AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
      Calendar mid = Calendar.getInstance(); mid.add(Calendar.DAY_OF_YEAR, 1);
      mid.set(Calendar.HOUR_OF_DAY, 0); mid.set(Calendar.MINUTE, 1); mid.set(Calendar.SECOND, 0); mid.set(Calendar.MILLISECOND, 0);
      long at = mid.getTimeInMillis();
      JSONObject np = nextPrayer(c);
      if (np != null) at = Math.min(at, np.optLong("at") + 2000);
      am.set(AlarmManager.RTC, at, refreshIntent(c));
    } catch (Exception ignored) {}
  }
}
