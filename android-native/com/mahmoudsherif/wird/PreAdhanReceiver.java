package com.mahmoudsherif.wird;
import android.content.*;

/** تنبيه قبل الأذان بـ ٥ / ١٠ / ١٥ دقيقة (حسب اختيار المستخدم) — الإشعار بيظهر دايمًا، والصوت بس بيتكتم لو في مكالمة. */
public class PreAdhanReceiver extends BroadcastReceiver {
  public void onReceive(Context c, Intent i) {
    try { TasneemPlugin.showPreAdhan(c, i.getStringExtra("name"), i.getIntExtra("pre", 10)); } catch (Exception ignored) {}
  }
}
