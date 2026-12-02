package com.mahmoudsherif.wird;
import android.app.*;import android.content.*;import androidx.core.app.NotificationCompat;
public class UnlockReceiver extends BroadcastReceiver{
 public void onReceive(Context c,Intent i){
  String act=i.getAction();
  android.content.SharedPreferences p=TasneemPlugin.prefs(c);
  // تشخيص: آخر حدث وصل من النظام (يظهر في زر «تجربة الصوت»)
  p.edit().putString("dbg_event",String.valueOf(act)).putLong("dbg_event_ts",System.currentTimeMillis()).apply();
  boolean unlocked=Intent.ACTION_USER_PRESENT.equals(act);
  if(Intent.ACTION_SCREEN_ON.equals(act)){
    // لو الفون من غير قفل شاشة، أندرويد ساعات مابيبعتش USER_PRESENT — نعتبر تشغيل الشاشة فتح
    android.app.KeyguardManager km=(android.app.KeyguardManager)c.getSystemService(Context.KEYGUARD_SERVICE);
    if(km!=null && km.isKeyguardLocked()) return;
    unlocked=true;
  }
  if(!unlocked)return;
  boolean sal=p.getBoolean("unlockEnabled",true), ayh=p.getBoolean("lockAyahEnabled",true);
  if(!sal&&!ayh)return;
  // لو في مكالمة أو حد بيرن: لا صوت ولا إشعار ولا عدّاد (باقي الخاصية شغّال عادي)
  if(CallState.active(c)){ p.edit().putString("dbg_sound","skipped:in-call").putLong("dbg_sound_ts",System.currentTimeMillis()).apply(); return; }
  long now=System.currentTimeMillis();
  if(now-p.getLong("last_fire",0)<2500) return; // V115: منع تكرار الحدثين (SCREEN_ON + USER_PRESENT) بس — كان 15 ثانية وبيضيّع الفتح السريع
  p.edit().putLong("last_fire",now).apply();
  long last=p.getLong("last_unlock",0); int cd=p.getInt("cooldownMin",0);
  if(cd>0 && now-last<cd*60000L)return;
  p.edit().putLong("last_unlock",now).apply();
  if(ayh){ try{ AyahOverlay.onUnlock(c); }catch(Exception ignored){} }
  if(!sal)return;
  p.edit().putInt("pending_salawat",p.getInt("pending_salawat",0)+1).apply();
  boolean snd=p.getBoolean("soundEnabled",true);
  // الصوت أولًا (أهم حاجة) — قبل أي شغل إشعارات عشان أي خطأ في الإشعار مايمنعوش
  if(snd) SalawatSound.play(c);
  try{ SalawatPill.show(c); }catch(Exception ignored){}   // V71: الفقاعة مع الصوت في نفس اللحظة
  try{
    TasneemPlugin.ensureChannels(c);
    NotificationManager nm=(NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE);
    Intent done=new Intent(c,NotificationActionReceiver.class).setAction("com.tasneem.MARK_SALAWAT");
    PendingIntent dp=PendingIntent.getBroadcast(c,2400,done,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    Intent open=c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
    PendingIntent op=open==null?null:PendingIntent.getActivity(c,2401,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    // الإشعار صامت؛ الصوت بيتشغّل من SalawatSound (ملف salawat.mp3، وبديله نطق عربي TTS)
    Notification n=new NotificationCompat.Builder(c,TasneemPlugin.SALAWAT_CHANNEL).setSmallIcon(com.mahmoudsherif.wird.R.drawable.ic_stat_mosque)
      .setContentTitle(Lang.t(c,"الصلاة على النبي ﷺ","Salawat on the Prophet ﷺ")).setContentText("اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَىٰ نَبِيِّنَا مُحَمَّدٍ")
      .setAutoCancel(true).setPriority(NotificationCompat.PRIORITY_HIGH).setCategory(NotificationCompat.CATEGORY_MESSAGE).setVisibility(NotificationCompat.VISIBILITY_PUBLIC).setContentIntent(op)
      .addAction(new NotificationCompat.Action(0,Lang.t(c,"✓ تمّت","✓ Done"),dp)).build();
    nm.notify(2400,n);
  }catch(Exception ignored){}
 }
}
