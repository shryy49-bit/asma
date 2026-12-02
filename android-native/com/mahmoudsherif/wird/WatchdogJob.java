package com.mahmoudsherif.wird;
import android.app.job.*;
import android.content.*;
import org.json.JSONArray;

/**
 * V119: حارس دوري (كل ~١٥ دقيقة، بيفضل مسجّل بعد الإقلاع). لو النظام/الشركة المصنّعة قتلت الخدمة
 * أو مسحت المنبّهات، الحارس بيرجّع الكل من غير ما المستخدم يفتح التطبيق.
 */
public class WatchdogJob extends JobService {
  static final int JOB_ID = 2900;

  @Override public boolean onStartJob(JobParameters params) {
    try {
      Context c = getApplicationContext();
      TasneemPlugin.prefs(c).edit().putLong("dbg_watchdog_ts", System.currentTimeMillis()).apply();
      TasneemPlugin.syncUnlockService(c);
      TasneemPlugin.scheduleDhikr(c, false);
      TasneemPlugin.scheduleSalawat(c, false);
      FloatDhikr.scheduleAll(c, false);
      try { TasneemPlugin.scheduleAdhanAlarms(c, new JSONArray(TasneemPlugin.prefs(c).getString("adhan_times", "[]"))); } catch (Exception ignored) {}
    } catch (Exception ignored) {}
    return false; // الشغل خلص
  }

  @Override public boolean onStopJob(JobParameters params) { return true; }

  /** يسجّل الحارس لو مش مسجّل (آمن للتكرار). */
  static void schedule(Context c) {
    try {
      JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
      if (js == null) return;
      for (JobInfo j : js.getAllPendingJobs()) if (j.getId() == JOB_ID) return;
      JobInfo info = new JobInfo.Builder(JOB_ID, new ComponentName(c, WatchdogJob.class))
        .setPeriodic(15 * 60 * 1000L).setPersisted(true).build();
      js.schedule(info);
    } catch (Exception ignored) {}
  }
}
