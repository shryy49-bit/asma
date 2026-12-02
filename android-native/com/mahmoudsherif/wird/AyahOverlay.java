package com.mahmoudsherif.wird;
import android.content.*;
import android.graphics.Canvas;
import android.graphics.Outline;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PixelFormat;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.*;
import android.util.DisplayMetrics;
import android.util.TypedValue;
import android.view.*;
import android.widget.*;
import org.json.*;
import java.io.*;
import java.net.*;
import java.util.*;

/**
 * كارت آية فوق أي شاشة عند كل فتح للهاتف — بتصميم «ورد» الجديد (V57).
 * الكارت مركّب من شرائح الصورة الأصلية (native-res/drawable-nodpi/ov2_*.webp) والنصوص بتتكتب فوقها،
 * وكل زرار في الصورة شغّال:
 *   ✓ تم · ⏰ لاحقًا · ؟ التفسير · ▶ تشغيل متتابع
 *   ⏮ الآية اللي قبلها · مشاركة سريعة · (السورة - الآية / العدد) ج · 🔊 استماع · ⏭ الآية اللي بعدها
 *   🌐 ترجمة التفسير · مشاركة الآية (بالتفسير والترجمة) · 📅 التقويم (أيام القراءة)
 * التفسير وترجمته بيتحفظوا على الجهاز فبيشتغلوا أوفلاين بعد أول مرة.
 */
public class AyahOverlay {
  static final Handler H = new Handler(Looper.getMainLooper());
  static View cur; static Runnable curDismiss;
  static final int SHOW_MS = 60000;

  static JSONArray ALL; static int[] SURAH_COUNT; static int curIdx = 0;
  static MediaPlayer mp;
  static boolean playing = false, repeat = false, autoPlay = false, autoPending = false;
  /** اللي ظاهر في اللوحة الخضرا: 0 تفسير · 1 ترجمة التفسير · 2 تقويم · 3 مخفي */
  static int panelMode = 0;
  static HashMap<String, String> TAFSIR;
  static final HashMap<String, JSONObject> TRANS_CACHE = new HashMap<String, JSONObject>();
  static JSONObject curQ;
  static Card CARD;
  /** V64: تصميمان للكارت بيتبدّلوا مع كل فتح للهاتف: 0 = الأول (ov2) · 1 = تصميم النجوم والورد (ov3) */
  static int curDesign = 0;

  static final int[][] JUZ = {{1,1},{2,142},{2,253},{3,93},{4,24},{4,148},{5,82},{6,111},{7,88},{8,41},{9,93},{11,6},{12,53},{15,1},
    {17,1},{18,75},{21,1},{23,1},{25,21},{27,56},{29,46},{33,31},{36,28},{39,32},{41,47},{46,1},{51,31},{58,1},{67,1},{78,1}};

  /** لغات ترجمة التفسير: [كود اللغة (Google), الاسم, الاتجاه] */
  static final String[][] LANGS = {
    {"en","English","ltr"},{"fr","Français","ltr"},{"es","Español","ltr"},
    {"de","Deutsch","ltr"},{"it","Italiano","ltr"},{"pt","Português","ltr"},
    {"nl","Nederlands","ltr"},{"ru","Русский","ltr"},{"tr","Türkçe","ltr"},
    {"ur","اردو","rtl"},{"fa","فارسی","rtl"},{"ckb","کوردی سۆرانی","rtl"},
    {"ku","Kurdî","ltr"},{"ug","ئۇيغۇرچە","rtl"},{"ps","پښتو","rtl"},
    {"sd","سنڌي","rtl"},{"he","עברית","rtl"},{"yi","ייִדיש","rtl"},
    {"dv","ދިވެހި","rtl"},{"hi","हिन्दी","ltr"},{"bn","বাংলা","ltr"},
    {"ta","தமிழ்","ltr"},{"te","తెలుగు","ltr"},{"ml","മലയാളം","ltr"},
    {"kn","ಕನ್ನಡ","ltr"},{"mr","मराठी","ltr"},{"gu","ગુજરાતી","ltr"},
    {"pa","ਪੰਜਾਬੀ","ltr"},{"or","ଓଡ଼ିଆ","ltr"},{"ne","नेपाली","ltr"},
    {"si","සිංහල","ltr"},{"as","অসমীয়া","ltr"},{"id","Bahasa Indonesia","ltr"},
    {"ms","Bahasa Melayu","ltr"},{"jv","Basa Jawa","ltr"},{"su","Basa Sunda","ltr"},
    {"tl","Filipino","ltr"},{"ceb","Cebuano","ltr"},{"zh-CN","中文 (简体)","ltr"},
    {"zh-TW","中文 (繁體)","ltr"},{"ja","日本語","ltr"},{"ko","한국어","ltr"},
    {"th","ไทย","ltr"},{"vi","Tiếng Việt","ltr"},{"km","ខ្មែរ","ltr"},
    {"lo","ລາວ","ltr"},{"my","မြန်မာ","ltr"},{"mn","Монгол","ltr"},
    {"sw","Kiswahili","ltr"},{"ha","Hausa","ltr"},{"so","Soomaali","ltr"},
    {"am","አማርኛ","ltr"},{"ti","ትግርኛ","ltr"},{"om","Afaan Oromoo","ltr"},
    {"yo","Yorùbá","ltr"},{"ig","Igbo","ltr"},{"zu","isiZulu","ltr"},
    {"xh","isiXhosa","ltr"},{"af","Afrikaans","ltr"},{"sn","Shona","ltr"},
    {"st","Sesotho","ltr"},{"ny","Chichewa","ltr"},{"rw","Kinyarwanda","ltr"},
    {"lg","Luganda","ltr"},{"mg","Malagasy","ltr"},{"bm","Bamanankan","ltr"},
    {"ak","Twi","ltr"},{"ln","Lingála","ltr"},{"ee","Eʋegbe","ltr"},
    {"ts","Xitsonga","ltr"},{"tn","Setswana","ltr"},{"ss","SiSwati","ltr"},
    {"sq","Shqip","ltr"},{"bs","Bosanski","ltr"},{"hr","Hrvatski","ltr"},
    {"sr","Српски","ltr"},{"sl","Slovenščina","ltr"},{"mk","Македонски","ltr"},
    {"bg","Български","ltr"},{"ro","Română","ltr"},{"pl","Polski","ltr"},
    {"cs","Čeština","ltr"},{"sk","Slovenčina","ltr"},{"hu","Magyar","ltr"},
    {"uk","Українська","ltr"},{"be","Беларуская","ltr"},{"el","Ελληνικά","ltr"},
    {"sv","Svenska","ltr"},{"no","Norsk","ltr"},{"da","Dansk","ltr"},
    {"fi","Suomi","ltr"},{"is","Íslenska","ltr"},{"et","Eesti","ltr"},
    {"lv","Latviešu","ltr"},{"lt","Lietuvių","ltr"},{"ga","Gaeilge","ltr"},
    {"cy","Cymraeg","ltr"},{"gd","Gàidhlig","ltr"},{"ca","Català","ltr"},
    {"eu","Euskara","ltr"},{"gl","Galego","ltr"},{"mt","Malti","ltr"},
    {"lb","Lëtzebuergesch","ltr"},{"fy","Frysk","ltr"},{"co","Corsu","ltr"},
    {"la","Latina","ltr"},{"eo","Esperanto","ltr"},{"az","Azərbaycanca","ltr"},
    {"uz","Oʻzbekcha","ltr"},{"kk","Қазақша","ltr"},{"ky","Кыргызча","ltr"},
    {"tg","Тоҷикӣ","ltr"},{"tk","Türkmençe","ltr"},{"tt","Татарча","ltr"},
    {"hy","Հայերեն","ltr"},{"ka","ქართული","ltr"},{"mi","Māori","ltr"},
    {"sm","Gagana Samoa","ltr"},{"haw","ʻŌlelo Hawaiʻi","ltr"},{"hmn","Hmoob","ltr"},
    {"ht","Kreyòl ayisyen","ltr"} };

  static final String[] MONTHS_G = {"يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"};
  static final String[] MONTHS_H = {"محرم","صفر","ربيع الأول","ربيع الآخر","جمادى الأولى","جمادى الآخرة","رجب","شعبان","رمضان","شوال","ذو القعدة","ذو الحجة"};
  static final String[] WD_FULL = {"الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"};   // Calendar.DAY_OF_WEEK - 1
  static final String[] MONTHS_G_EN = {"January","February","March","April","May","June","July","August","September","October","November","December"};
  static final String[] MONTHS_H_EN = {"Muharram","Safar","Rabi al-Awwal","Rabi al-Thani","Jumada al-Awwal","Jumada al-Thani","Rajab","Shaaban","Ramadan","Shawwal","Dhul Qadah","Dhul Hijjah"};
  static final String[] WD_FULL_EN = {"Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"};
  static final String[] WD_SAT_EN = {"Sat","Sun","Mon","Tue","Wed","Thu","Fri"};
  static String[] mg(Context c) { return Lang.en(c) ? MONTHS_G_EN : MONTHS_G; }
  static String[] mh(Context c) { return Lang.en(c) ? MONTHS_H_EN : MONTHS_H; }
  static String[] wf(Context c) { return Lang.en(c) ? WD_FULL_EN : WD_FULL; }
  static String[] ws(Context c) { return Lang.en(c) ? WD_SAT_EN : WD_SAT; }
  static final String[] WD_SAT = {"سبت","أحد","اثنين","ثلاثاء","أربعاء","خميس","جمعة"};                     // الأسبوع بيبدأ بالسبت

  // مقاسات التصميم (وحدات = بكسلات الصورة الأصلية 1086 عرض)
  static final float W0 = 1086f, HEAD_H = 580f, NAV_H = 185f, FOOT_H = 473f, VMAX = 900f, TMAX = 380f;

  // =============== مدخل من UnlockReceiver / الاختبار ===============
  static void onUnlock(final Context c0) {
    final Context c = c0.getApplicationContext();
    SharedPreferences p = TasneemPlugin.prefs(c);
    if (!p.getBoolean("lockAyahEnabled", true)) return;
    if (CallState.active(c)) return;
    if (cur != null) return;     // V115: الكارت لسه ظاهر (ماتقفلش بتم/لاحقا) — سيبه زي ما هو ومتقدّمش الآية
    final JSONObject q = next(c);
    if (q == null) return;
    panelMode = (p.getInt("ovPanelMode", 0) == 1) ? 1 : 0; autoPlay = false;   // V59: لو آخر مرة كنت على الترجمة، يفتح عليها
    if (!FloatDhikr.canOverlay(c)) { try { TasneemPlugin.showAyah(c); } catch (Exception ignored) {} return; }
    H.post(new Runnable() { public void run() { try { show(c, q); } catch (Exception e) { try { TasneemPlugin.showAyah(c); } catch (Exception ignored) {} } } });
  }

  static synchronized boolean load(Context c) {
    if (ALL != null) return true;
    try {
      JSONArray a = new JSONArray(TasneemPlugin.readAsset(c, "public/data/quran.json"));
      int[] cnt = new int[116];
      for (int i = 0; i < a.length(); i++) { int s = a.getJSONObject(i).optInt("surah"); if (s >= 1 && s <= 114) cnt[s]++; }
      SURAH_COUNT = cnt; ALL = a; return true;
    } catch (Exception e) { return false; }
  }

  /** الآية التالية بالترتيب (مؤشر مستقل عن إشعار آية اليوم). */
  static JSONObject next(Context c) {
    try {
      if (!load(c)) return null;
      SharedPreferences p = TasneemPlugin.prefs(c);
      curDesign = Math.abs(p.getInt("lockDesign", 0)) % 3;          // V64: مرة التصميم ده ومرة التاني
      p.edit().putInt("lockDesign", (curDesign + 1) % 3).apply();
      int later = p.getInt("lock_later_idx", -1);
      if (later >= 0 && later < ALL.length()) {     // آية ضغطت عليها «لاحقا» — بترجع أول مرة تفتح الفون
        p.edit().remove("lock_later_idx").apply();
        curIdx = later;
        return ALL.getJSONObject(later);
      }
      int idx = p.getInt("lock_ayah_index", 0) % ALL.length();   // V115: المؤشر بيتقدّم بـ «تم»/«لاحقا» بس
      curIdx = idx;
      return ALL.getJSONObject(idx);
    } catch (Exception e) { return null; }
  }

  static void advanceIndex(Context c) {
    try { if (!load(c)) return; TasneemPlugin.prefs(c).edit().putInt("lock_ayah_index", (curIdx + 1) % ALL.length()).apply(); } catch (Exception ignored) {}
  }

  /** الآية اللي قبل/بعد الحالية. */
  static void go(Context c, int delta) {
    try {
      if (!load(c)) return;
      int n = ALL.length();
      int idx = ((curIdx + delta) % n + n) % n;
      TasneemPlugin.prefs(c).edit().putInt("lock_ayah_index", (idx + 1) % n).apply();
      curIdx = idx;
      show(c, ALL.getJSONObject(idx));
    } catch (Exception ignored) {}
  }

  static String stripBasmala(String t, int ayah, int surah) {
    if (ayah == 1 && surah != 1 && surah != 9) {
      int sp = 0, i = 0;
      while (i < t.length() && sp < 4) { if (t.charAt(i) == ' ') sp++; i++; }
      if (sp == 4 && t.startsWith("بِسْمِ")) return t.substring(i).trim();
    }
    return t;
  }

  static int juzOf(int s, int a) {
    int j = 1;
    for (int i = 0; i < JUZ.length; i++) { if (s > JUZ[i][0] || (s == JUZ[i][0] && a >= JUZ[i][1])) j = i + 1; else break; }
    return j;
  }

  static void toast(Context c, String m) { try { Toast.makeText(c, m, Toast.LENGTH_SHORT).show(); } catch (Exception ignored) {} }
  static int pp(float u, float v) { return Math.round(v * u); }

  static ImageView art(Context c, String name) {
    ImageView v = new ImageView(c);
    int id = c.getResources().getIdentifier(name, "drawable", c.getPackageName());
    if (id != 0) v.setImageResource(id);
    v.setScaleType(ImageView.ScaleType.FIT_XY);
    return v;
  }

  // =============== التاريخ الهجري ===============
  /** بترجّع {سنة, شهر 0-11, يوم}. أم القرى عبر ICU لو متاح، وإلا الحساب الجدولي. */
  static int[] hijri(int gy, int gm, int gd) {
    try {
      if (Build.VERSION.SDK_INT >= 24) {
        java.util.Calendar jc = java.util.Calendar.getInstance();
        jc.clear(); jc.set(gy, gm - 1, gd, 12, 0, 0);
        Class<?> ic = Class.forName("android.icu.util.IslamicCalendar");
        Class<?> ct = Class.forName("android.icu.util.IslamicCalendar$CalculationType");
        Class<?> cal = Class.forName("android.icu.util.Calendar");
        Object o = ic.getDeclaredConstructor().newInstance();
        ic.getMethod("setCalculationType", ct).invoke(o, ct.getField("ISLAMIC_UMALQURA").get(null));
        cal.getMethod("setTimeInMillis", long.class).invoke(o, Long.valueOf(jc.getTimeInMillis()));
        java.lang.reflect.Method g = cal.getMethod("get", int.class);
        int y = ((Integer) g.invoke(o, Integer.valueOf(1))).intValue();   // YEAR
        int m = ((Integer) g.invoke(o, Integer.valueOf(2))).intValue();   // MONTH (0-11)
        int d = ((Integer) g.invoke(o, Integer.valueOf(5))).intValue();   // DAY_OF_MONTH
        if (y > 1300 && m >= 0 && m <= 11 && d >= 1 && d <= 30) return new int[]{y, m, d};
      }
    } catch (Throwable ignored) {}
    return hijriArith(gy, gm, gd);
  }

  static int[] hijriArith(int gy, int gm, int gd) {
    long a = (14 - gm) / 12; long yy = gy + 4800 - a; long mm = gm + 12 * a - 3;
    long jd = gd + (153L * mm + 2) / 5 + 365L * yy + yy / 4 - yy / 100 + yy / 400 - 32045;
    long l = jd - 1948440 + 10632;
    long n = (l - 1) / 10631;
    l = l - 10631 * n + 354;
    long j = ((10985 - l) / 5316) * ((50 * l) / 17719) + (l / 5670) * ((43 * l) / 15238);
    l = l - ((30 - j) / 15) * ((17719 * j) / 50) - (j / 16) * ((15238 * j) / 43) + 29;
    long m = (24 * l) / 709;
    long d = l - (709 * m) / 24;
    long y = 30 * n + j - 30;
    return new int[]{(int) y, (int) m - 1, (int) d};
  }

  // =============== أيام القراءة (للتقويم) ===============
  static String dayKey(int y, int m, int d) { return y + (m < 10 ? "0" : "") + m + (d < 10 ? "0" : "") + d; }

  static void recordReadDay(Context c) {
    try {
      SharedPreferences p = TasneemPlugin.prefs(c);
      JSONObject o = new JSONObject(p.getString("lockReadDays", "{}"));
      java.util.Calendar t = java.util.Calendar.getInstance();
      String k = dayKey(t.get(java.util.Calendar.YEAR), t.get(java.util.Calendar.MONTH) + 1, t.get(java.util.Calendar.DAY_OF_MONTH));
      o.put(k, o.optInt(k, 0) + 1);
      p.edit().putString("lockReadDays", o.toString()).apply();
    } catch (Exception ignored) {}
  }

  static JSONObject readDays(Context c) {
    try { return new JSONObject(TasneemPlugin.prefs(c).getString("lockReadDays", "{}")); } catch (Exception e) { return new JSONObject(); }
  }

  // =============== زرار شفاف فوق الصورة (ضغط + إبراز الحالة) ===============
  static class Hot extends View {
    boolean active = false;
    final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    Hot(Context c, String desc) { super(c); setClickable(true); setContentDescription(desc); }
    void setActive(boolean v) { if (active != v) { active = v; invalidate(); } }
    @Override public void setPressed(boolean pr) { super.setPressed(pr); invalidate(); }
    @Override protected void onDraw(Canvas cv) {
      int w = getWidth(), h = getHeight();
      float rad = Math.min(w, h) * 0.32f;
      RectF rf = new RectF(3, 3, w - 3, h - 3);
      if (isPressed()) { p.setStyle(Paint.Style.FILL); p.setColor(0x40FFFFFF); cv.drawRoundRect(rf, rad, rad, p); }
      if (active) { p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(Math.max(2f, w * 0.03f)); p.setColor(0xFFFFC107); cv.drawRoundRect(rf, rad, rad, p); }
    }
  }

  static class Zone { Hot v; int anchor; float x, y, w, h; }

  // =============== عرض التقويم (شهر ميلادي + هجري + أيام القراءة) ===============
  static class CalView extends View {
    int vy, vm; final int ty, tm, td; final JSONObject days; Runnable onUser;
    final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    CalView(Context c, JSONObject days) {
      super(c); this.days = days;
      java.util.Calendar t = java.util.Calendar.getInstance();
      ty = t.get(java.util.Calendar.YEAR); tm = t.get(java.util.Calendar.MONTH); td = t.get(java.util.Calendar.DAY_OF_MONTH);
      vy = ty; vm = tm;
      p.setTypeface(Typeface.DEFAULT_BOLD); p.setTextAlign(Paint.Align.CENTER);
    }
    void shift(int d) { vm += d; if (vm < 0) { vm = 11; vy--; } else if (vm > 11) { vm = 0; vy++; } invalidate(); }
    String hijriLine() {
      if (vy == ty && vm == tm) {
        int[] h = hijri(ty, tm + 1, td);
        java.util.Calendar t = java.util.Calendar.getInstance();
        return wf(getContext())[t.get(java.util.Calendar.DAY_OF_WEEK) - 1] + " " + h[2] + " " + mh(getContext())[h[1]] + " " + h[0] + Lang.t(getContext(), " هـ", " AH");
      }
      java.util.Calendar f = java.util.Calendar.getInstance(); f.clear(); f.set(vy, vm, 1);
      int last = f.getActualMaximum(java.util.Calendar.DAY_OF_MONTH);
      int[] a = hijri(vy, vm + 1, 1), b = hijri(vy, vm + 1, last);
      if (a[1] == b[1]) return mh(getContext())[a[1]] + " " + a[0] + Lang.t(getContext(), " هـ", " AH");
      return mh(getContext())[a[1]] + " – " + mh(getContext())[b[1]] + " " + b[0] + Lang.t(getContext(), " هـ", " AH");
    }
    @Override protected void onDraw(Canvas cv) {
      float k = getWidth() / 866f;
      cv.save(); cv.scale(k, k);
      p.setStyle(Paint.Style.FILL); p.setTextAlign(Paint.Align.CENTER);
      p.setColor(0xFF0D3E0B); p.setTextSize(38f); cv.drawText(hijriLine(), 433f, 38f, p);
      p.setColor(0xFF2E6B2A); p.setTextSize(31f); cv.drawText(mg(getContext())[vm] + " " + vy + Lang.t(getContext(), " م", ""), 433f, 80f, p);
      p.setColor(0xFF2E7D32);
      Path r = new Path(); r.moveTo(796f, 32f); r.lineTo(826f, 54f); r.lineTo(796f, 76f); r.close(); cv.drawPath(r, p);   // الشهر اللي قبله
      Path l = new Path(); l.moveTo(70f, 32f); l.lineTo(40f, 54f); l.lineTo(70f, 76f); l.close(); cv.drawPath(l, p);       // الشهر اللي بعده
      p.setTextSize(25f); p.setColor(0xFF2E6B2A);
      for (int i = 0; i < 7; i++) cv.drawText(ws(getContext())[i], 846f - (i + 0.5f) * 118f, 124f, p);
      java.util.Calendar f = java.util.Calendar.getInstance(); f.clear(); f.set(vy, vm, 1);
      int off = f.get(java.util.Calendar.DAY_OF_WEEK) % 7;            // السبت = 0
      int n = f.getActualMaximum(java.util.Calendar.DAY_OF_MONTH);
      p.setTextSize(28f);
      for (int d = 1; d <= n; d++) {
        int idx = off + d - 1, row = idx / 7, col = idx % 7;
        float cx = 846f - (col + 0.5f) * 118f, cy = 172f + row * 46f;
        boolean future = vy > ty || (vy == ty && (vm > tm || (vm == tm && d > td)));
        int cnt = days == null ? 0 : days.optInt(dayKey(vy, vm + 1, d), 0);
        if (cnt > 0) { p.setStyle(Paint.Style.FILL); p.setColor(0xFF2E7D32); cv.drawCircle(cx, cy, 20f, p); p.setColor(0xFFFFFFFF); }
        else p.setColor(future ? 0xFF6E9468 : 0xFF0D3E0B);
        p.setStyle(Paint.Style.FILL);
        cv.drawText(String.valueOf(d), cx, cy + 10f, p);
        if (vy == ty && vm == tm && d == td) { p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(4f); p.setColor(0xFFE6A700); cv.drawCircle(cx, cy, 24f, p); p.setStyle(Paint.Style.FILL); }
      }
      cv.restore();
    }
    @Override public boolean onTouchEvent(MotionEvent e) {
      if (e.getAction() == MotionEvent.ACTION_UP) {
        float k = getWidth() / 866f; float x = e.getX() / k, y = e.getY() / k;
        if (y < 95f) {
          if (x > 700f) shift(-1); else if (x < 166f) shift(1); else { vy = ty; vm = tm; invalidate(); }
          if (onUser != null) onUser.run();
        }
      }
      return true;
    }
  }

  // =============== الكارت ===============
  static class Card {
    final Context c; final JSONObject q; final WindowManager wm;
    final int s, a, total; final String text, surah;
    final FrameLayout root;
    WindowManager.LayoutParams wp; boolean attached = false;
    final int dz = curDesign;
    final ImageView ivHead, ivSv, ivNav, ivSg, ivFoot;
    ImageView ivLt, ivRt;
    final ScrollView scVerse, scPanel, scLang;
    final LinearLayout langBox;
    final ArrayList<TextView> langTv = new ArrayList<TextView>();
    final TextView tvVerse, tvPanel, tvRef, tvLater, tvDay;
    final CalView cal;
    final ArrayList<Zone> zones = new ArrayList<Zone>();
    Hot hDone, hLater, hHelp, hPlay, hPrev, hShare, hSpk, hNext, hTrans, hShareA, hCal;
    String tafsirText = null; boolean tafsirTried = false;
    String transText = null; boolean transTried = false; int transLangLoaded = -1;
    float u = 1f, vh = 185f, tg = 200f, hg = 95f; int rootW = 0;

    Card(final Context c, final JSONObject q, WindowManager wm) {
      this.c = c; this.q = q; this.wm = wm;
      s = q.optInt("surah"); a = q.optInt("ayah");
      text = stripBasmala(q.optString("text_uthmani", q.optString("text_clean", "")), a, s);
      surah = Lang.en(c) ? q.optString("surah_name_en", "") : q.optString("surah_name", "سورة").replace("سُورَةُ ", "").replace("سورة ", "");
      total = (SURAH_COUNT != null && s >= 1 && s <= 114) ? SURAH_COUNT[s] : 0;

      root = new FrameLayout(c);
      root.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
      root.setOutlineProvider(new ViewOutlineProvider() {
        @Override public void getOutline(View v, Outline o) { o.setRoundRect(0, 0, v.getWidth(), v.getHeight(), Math.max(8f, u * (dz == 2 ? 14f : 38f))); }
      });
      root.setClipToOutline(dz != 1);   // V67: التصميم التاني (ov3) من غير خلفية فضاء، فمفيش قص بزوايا مدورة

      String pre = dz == 2 ? "ov4_" : dz == 1 ? "ov3_" : "ov2_";
      ivHead = art(c, pre + "head"); ivSv = art(c, pre + "sv"); ivNav = art(c, pre + "nav"); ivSg = art(c, pre + "sg"); ivFoot = art(c, pre + "foot");
      root.addView(ivHead); root.addView(ivSv); root.addView(ivNav); root.addView(ivSg); root.addView(ivFoot);
      if (dz == 1) { ivLt = art(c, "ov3_lt"); ivRt = art(c, "ov3_rt"); root.addView(ivLt); root.addView(ivRt); }   // الفوانيس فوق كل الشرايح

      tvVerse = new TextView(c);
      tvVerse.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
      tvVerse.setGravity(Gravity.CENTER); tvVerse.setTextColor(0xFF0B0A08);
      tvVerse.setTypeface(Typeface.SERIF); tvVerse.setLineSpacing(0f, 1.2f);
      tvVerse.setText(text);
      scVerse = new ScrollView(c); scVerse.setFillViewport(true); scVerse.setVerticalScrollBarEnabled(false);
      scVerse.addView(tvVerse, new FrameLayout.LayoutParams(-1, -2));
      root.addView(scVerse);

      tvLater = new TextView(c);
      tvLater.setText(Lang.t(c, "لاحقا", "Later")); tvLater.setGravity(Gravity.CENTER); tvLater.setTextColor(0xFFECEEED);
      tvLater.setTypeface(Typeface.DEFAULT_BOLD); tvLater.setSingleLine(true); tvLater.setIncludeFontPadding(false);
      tvLater.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
      root.addView(tvLater);

      tvRef = new TextView(c);
      tvRef.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
      tvRef.setText("( " + surah + " - " + a + (total > 0 ? " / " + total : "") + " )  " + Lang.t(c, "ج", "Juz") + " " + juzOf(s, a));
      tvRef.setGravity(Gravity.CENTER); tvRef.setTextColor(0xFF9F0C08); tvRef.setTypeface(Typeface.DEFAULT_BOLD);
      tvRef.setSingleLine(true); tvRef.setIncludeFontPadding(false);
      root.addView(tvRef);

      tvPanel = new TextView(c);
      tvPanel.setGravity(Gravity.CENTER); tvPanel.setTextColor(0xFF0D3E0B); tvPanel.setLineSpacing(0f, 1.15f);
      scPanel = new ScrollView(c); scPanel.setFillViewport(true); scPanel.setVerticalScrollBarEnabled(false);
      scPanel.addView(tvPanel, new FrameLayout.LayoutParams(-1, -2));
      root.addView(scPanel);
      if (dz == 2) { tvVerse.setTextColor(0xFF6B3A1A); tvPanel.setTextColor(0xFF4B5814); tvRef.setTextColor(0xFFC41A1A); }   // V68

      langBox = new LinearLayout(c); langBox.setOrientation(LinearLayout.VERTICAL);
      scLang = new ScrollView(c); scLang.setVerticalScrollBarEnabled(false); scLang.addView(langBox, new FrameLayout.LayoutParams(-1, -2));
      for (int i = 0; i < LANGS.length; i += 2) {
        LinearLayout row = new LinearLayout(c); row.setOrientation(LinearLayout.HORIZONTAL);
        for (int k = i; k < i + 2; k++) {
          TextView t = new TextView(c);
          t.setGravity(Gravity.CENTER); t.setTypeface(Typeface.DEFAULT_BOLD); t.setSingleLine(true); t.setIncludeFontPadding(false);
          if (k < LANGS.length) { t.setText(LANGS[k][1]); final int pick = k; t.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { chooseLang(pick); } }); }
          langTv.add(t);
          row.addView(t, new LinearLayout.LayoutParams(0, -1, 1f));
        }
        langBox.addView(row, new LinearLayout.LayoutParams(-1, 60));
      }
      root.addView(scLang);

      cal = new CalView(c, readDays(c));
      cal.onUser = new Runnable() { public void run() { resetTimer(c); } };
      root.addView(cal);

      tvDay = new TextView(c);
      tvDay.setText(String.valueOf(java.util.Calendar.getInstance().get(java.util.Calendar.DAY_OF_MONTH)));
      tvDay.setGravity(Gravity.CENTER); tvDay.setTextColor(0xFF10150C); tvDay.setTypeface(Typeface.DEFAULT_BOLD);
      tvDay.setSingleLine(true); tvDay.setIncludeFontPadding(false);
      root.addView(tvDay);

      // مناطق اللمس (إحداثيات الصورة الأصلية: x, y, عرض, ارتفاع — y نسبة لبداية الشريحة)
      if (dz == 2) {   // V68: تصميم القوس الجديد (صورة بني/بيج) — مناطق اللمس بإحداثيات 1086
        hDone   = zone("تم", 0, 76, 268, 145, 145);
        hLater  = zone("لاحقا", 0, 238, 268, 145, 145);
        hHelp   = zone("التفسير", 0, 707, 268, 145, 145);
        hPlay   = zone("تشغيل متتابع", 0, 870, 268, 145, 145);
        hPrev   = zone("الآية السابقة", 1, 63, 32, 131, 95);
        hShare  = zone("مشاركة", 1, 207, 32, 104, 95);
        hSpk    = zone("استماع", 1, 775, 32, 117, 95);
        hNext   = zone("الآية التالية", 1, 901, 32, 122, 95);
        hTrans  = zone("ترجمة", 2, 0, 0, 1, 1);      // مفيش صف أزرار تحت في التصميم الجديد — مخفية
        hShareA = zone("مشاركة الآية", 2, 0, 0, 1, 1);
        hCal    = zone("التقويم", 2, 0, 0, 1, 1);
      } else if (dz == 1) {
        hDone   = zone("تم", 0, 50, 213, 140, 140);
        hLater  = zone("لاحقا", 0, 195, 213, 130, 140);
        hHelp   = zone("التفسير", 0, 768, 213, 130, 140);
        hPlay   = zone("تشغيل متتابع", 0, 900, 213, 135, 140);
        hPrev   = zone("الآية السابقة", 1, 85, 14, 105, 88);
        hShare  = zone("مشاركة", 1, 205, 20, 100, 80);
        hSpk    = zone("استماع", 1, 788, 14, 104, 88);
        hNext   = zone("الآية التالية", 1, 905, 14, 110, 88);
        hTrans  = zone("ترجمة", 2, 120, 120, 260, 175);
        hShareA = zone("مشاركة الآية", 2, 400, 120, 290, 175);
        hCal    = zone("التقويم", 2, 712, 120, 270, 175);
      } else {
        hDone   = zone("تم", 0, 55, 310, 135, 138);
        hLater  = zone("لاحقا", 0, 190, 310, 145, 138);
        hHelp   = zone("التفسير", 0, 750, 310, 148, 138);
        hPlay   = zone("تشغيل متتابع", 0, 898, 310, 132, 138);
        hPrev   = zone("الآية السابقة", 1, 45, 8, 123, 103);
        hShare  = zone("مشاركة", 1, 190, 17, 100, 88);
        hSpk    = zone("استماع", 1, 795, 8, 110, 103);
        hNext   = zone("الآية التالية", 1, 918, 8, 124, 103);
        hTrans  = zone("ترجمة", 2, 120, 70, 260, 175);
        hShareA = zone("مشاركة الآية", 2, 400, 70, 290, 175);
        hCal    = zone("التقويم", 2, 712, 70, 278, 175);
      }
      wire();
      updateActive();
    }

    Hot zone(String desc, int anchor, float x, float y, float w, float h) {
      Hot v = new Hot(c, desc);
      Zone z = new Zone(); z.v = v; z.anchor = anchor; z.x = x; z.y = y; z.w = w; z.h = h;
      zones.add(z); root.addView(v);
      return v;
    }

    void wire() {
      final Card self = this;
      hDone.setOnClickListener(new View.OnClickListener() { public void onClick(View v) {
        SharedPreferences p = TasneemPlugin.prefs(c);
        p.edit().putInt("lock_ayah_read", p.getInt("lock_ayah_read", 0) + 1).putInt("pending_lock", p.getInt("pending_lock", 0) + 1).apply();
        recordReadDay(c);
        advanceIndex(c);
        toast(c, Lang.t(c, "تقبّل الله منك ✓", "May Allah accept from you ✓"));
        dismiss(c);
      } });
      hLater.setOnClickListener(new View.OnClickListener() { public void onClick(View v) {
        TasneemPlugin.prefs(c).edit().remove("lock_later_idx").putInt("lock_ayah_index", curIdx).apply();   // V115: «لاحقا» = نفس الآية ترجع تاني (مابتتقدمش)
        dismiss(c);
        toast(c, Lang.t(c, "الآية هترجعلك أول ما تفتح الفون", "The ayah will come back when you next unlock the phone"));
      } });
      hHelp.setOnClickListener(new View.OnClickListener() { public void onClick(View v) {
        resetTimer(c);
        panelMode = (panelMode == 0) ? 3 : 0;
        scPanel.scrollTo(0, 0); layout();
      } });
      hPlay.setOnClickListener(new View.OnClickListener() { public void onClick(View v) {
        resetTimer(c);
        if (autoPlay) { autoPlay = false; stopAudio(); toast(c, Lang.t(c, "التشغيل المتتابع: واقف", "Continuous play: off")); }
        else { autoPlay = true; if (!playing) togglePlay(c, q); updateActive(); toast(c, Lang.t(c, "تشغيل متتابع: الآيات اللي بعدها كمان", "Continuous play: the following ayahs too")); }
      } });
      hSpk.setOnClickListener(new View.OnClickListener() { public void onClick(View v) {
        resetTimer(c); autoPlay = false; togglePlay(c, q); updateActive();
      } });
      hSpk.setOnLongClickListener(new View.OnLongClickListener() { public boolean onLongClick(View v) {
        repeat = !repeat; resetTimer(c);
        toast(c, repeat ? Lang.t(c, "تكرار الآية: شغّال", "Repeat ayah: on") : Lang.t(c, "تكرار الآية: واقف", "Repeat ayah: off"));
        return true;
      } });
      hPrev.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { go(c, -1); } });
      hNext.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { go(c, 1); } });
      hShare.setOnClickListener(new View.OnClickListener() { public void onClick(View v) {
        sendText("﴿" + text + "﴾\n( " + surah + " - " + a + " )" + Lang.t(c, "\nمن تطبيق نور القرآن", "\nFrom the Noor Al-Quran app"));
      } });
      hShareA.setOnClickListener(new View.OnClickListener() { public void onClick(View v) {
        StringBuilder sb = new StringBuilder();
        sb.append("﴿").append(text).append("﴾\n( ").append(surah).append(" - ").append(a).append(Lang.t(c, " ) ج ", " ) Juz ")).append(juzOf(s, a));
        if (tafsirText != null && tafsirText.length() > 0) sb.append(Lang.t(c, "\n\nالتفسير الميسّر:\n", "\n\nAl-Muyassar Tafsir:\n")).append(tafsirText);
        if (transText != null && transText.length() > 0) sb.append(Lang.t(c, "\n\nترجمة التفسير (", "\n\nTafsir translation (")).append(LANGS[transLang(c)][1]).append("):\n").append(transText);
        sb.append(Lang.t(c, "\n\nمن تطبيق نور القرآن", "\n\nFrom the Noor Al-Quran app"));
        sendText(sb.toString());
      } });
      hTrans.setOnClickListener(new View.OnClickListener() { public void onClick(View v) {
        resetTimer(c);
        panelMode = (panelMode == 4) ? 0 : 4;     // قايمة كل اللغات
        scLang.scrollTo(0, 0); layout();
      } });
      hCal.setOnClickListener(new View.OnClickListener() { public void onClick(View v) {
        resetTimer(c);
        panelMode = (panelMode == 2) ? 0 : 2;
        layout();
      } });
      root.setOnTouchListener(new View.OnTouchListener() { public boolean onTouch(View v, MotionEvent ev) {
        // V115: لمس برّه الكارت مايقفلوش — بيتقفل بـ «تم» أو «لاحقا» بس
        return false;
      } });
    }

    void chooseLang(int k) {
      TasneemPlugin.prefs(c).edit().putString("ovTransCode", LANGS[k][0]).apply();
      resetTimer(c);
      panelMode = 1; scPanel.scrollTo(0, 0);
      loadTranslation(); layout();
    }

    void sendText(String body) {
      try {
        Intent in = new Intent(Intent.ACTION_SEND); in.setType("text/plain");
        in.putExtra(Intent.EXTRA_TEXT, body);
        Intent ch = Intent.createChooser(in, Lang.t(c, "مشاركة الآية", "Share the ayah")); ch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        c.startActivity(ch);   // V115: المشاركة مابتقفلش الكارت
      } catch (Exception ignored) {}
    }

    void updateActive() {
      try {
        hSpk.setActive(playing && !autoPlay); hPlay.setActive(autoPlay);
        hHelp.setActive(panelMode == 0); hTrans.setActive(panelMode == 1 || panelMode == 4); hCal.setActive(panelMode == 2);
      } catch (Exception ignored) {}
    }

    // ---------- محتوى اللوحة الخضرا ----------
    void loadTranslation() {
      final Card self = this;
      final int li = transLang(c);
      transLangLoaded = li; transText = null; transTried = false;
      new Thread(new Runnable() { public void run() {
        String ar = self.tafsirText;
        if (ar == null || ar.length() == 0) ar = tafsirMap(c).get(s + ":" + a);
        if (ar == null || ar.length() == 0) ar = fetchTafsirOnline(s, a);
        final String t = translation(c, li, s, a, ar);
        H.post(new Runnable() { public void run() {
          if (CARD != self || self.transLangLoaded != li) return;
          self.transText = t; self.transTried = true;
          if (panelMode == 1) self.layout();
        } });
      } }).start();
    }

    void applySizes(float uu) {
      float n = text.length();
      float vs = n <= 45 ? 110 : n <= 90 ? 92 : n <= 150 ? 80 : n <= 240 ? 69 : n <= 380 ? 60 : 52;   // V114: خط الآية أكبر في التصاميم التلاتة
      if (dz == 1) vs *= 0.94f; else if (dz == 2) vs *= 0.92f;
      tvVerse.setTextSize(TypedValue.COMPLEX_UNIT_PX, vs * uu);
      tvVerse.setPadding(pp(uu, 14), pp(uu, 8), pp(uu, 14), pp(uu, 8));

      tvLater.setTextSize(TypedValue.COMPLEX_UNIT_PX, 34f * uu);
      tvLater.setShadowLayer(2f * uu, 0f, 1f * uu, 0xAA000000);
      tvDay.setTextSize(TypedValue.COMPLEX_UNIT_PX, 44f * uu);

      float rs = 44f;
      float rw = tvRef.getPaint().measureText(tvRef.getText().toString());
      tvRef.setTextSize(TypedValue.COMPLEX_UNIT_PX, rs * uu);
      rw = tvRef.getPaint().measureText(tvRef.getText().toString());
      float refMax = dz == 2 ? 400f : 470f;
      if (rw > refMax * uu) { rs = rs * (refMax * uu) / rw; tvRef.setTextSize(TypedValue.COMPLEX_UNIT_PX, rs * uu); }

      String content; float ps; boolean rtl = true; Typeface tf = Typeface.DEFAULT_BOLD;
      if (panelMode == 0) {
        content = tafsirText != null ? tafsirText : (tafsirTried ? Lang.t(c, "التفسير مش متاح دلوقتي — هيتحمّل أول ما يبقى في نت", "Tafsir is not available now — it will load when you are online") : Lang.t(c, "…جارٍ تحميل التفسير", "Loading tafsir…"));
        int m = content.length(); ps = m <= 90 ? 48 : m <= 150 ? 44 : m <= 240 ? 40 : 36;
      } else if (panelMode == 1) {
        int li = transLang(c); rtl = "rtl".equals(LANGS[li][2]); tf = Typeface.DEFAULT;
        content = transText != null ? transText : (transTried ? Lang.t(c, "ترجمة التفسير محتاجة نت أول مرة، وبعدها بتتحفظ على الجهاز", "The tafsir translation needs internet the first time, then it is saved on the device") : "…Loading");
        int m = content.length(); ps = m <= 160 ? 42 : m <= 300 ? 38 : 34;
      } else {
        content = Lang.t(c, "التفسير مخفي — اضغط ؟ لإظهاره", "Tafsir hidden — tap ? to show it"); ps = 36;
      }
      tvPanel.setText(content);
      tvPanel.setLayoutDirection(rtl ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
      tvPanel.setTypeface(tf);
      tvPanel.setTextSize(TypedValue.COMPLEX_UNIT_PX, ps * uu);
      tvPanel.setPadding(pp(uu, 40), pp(uu, 12), pp(uu, 40), pp(uu, 12));
      scPanel.setVisibility(panelMode == 2 || panelMode == 4 ? View.GONE : View.VISIBLE);
      cal.setVisibility(panelMode == 2 ? View.VISIBLE : View.GONE);
      scLang.setVisibility(panelMode == 4 ? View.VISIBLE : View.GONE);
      int cur = transLang(c);
      for (int i = 0; i < langTv.size(); i++) {
        TextView t = langTv.get(i);
        t.setTextSize(TypedValue.COMPLEX_UNIT_PX, 34f * uu);
        t.setTextColor(i == cur ? 0xFFFFFFFF : 0xFF0D3E0B);
        GradientDrawable g = new GradientDrawable(); g.setCornerRadius(18f * uu);
        g.setColor(i == cur ? 0xFF2E7D32 : 0x22FFFFFF);
        t.setBackground(g);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, -1, 1f); lp.setMargins(pp(uu, 6), pp(uu, 4), pp(uu, 6), pp(uu, 4));
        t.setLayoutParams(lp);
      }
      for (int i = 0; i < langBox.getChildCount(); i++) langBox.getChildAt(i).setLayoutParams(new LinearLayout.LayoutParams(-1, pp(uu, 66)));
    }

    void measureContent(float uu) {
      tvVerse.measure(View.MeasureSpec.makeMeasureSpec(pp(uu, dz == 1 ? 786 : 870), View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED));
      float hv = tvVerse.getMeasuredHeight() / uu;
      vh = Math.min(VMAX, Math.max(dz == 2 ? 200f : dz == 1 ? 212f : 185f, hv + 8f));
      if (panelMode == 2) tg = 470f;
      else if (panelMode == 4) tg = TMAX;
      else {
        tvPanel.measure(View.MeasureSpec.makeMeasureSpec(pp(uu, 866), View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED));
        float hp = tvPanel.getMeasuredHeight() / uu;
        float minT = dz == 2 ? (panelMode == 3 ? 100f : 190f) : dz == 1 ? (panelMode == 3 ? 136f : 190f) : (panelMode == 3 ? 105f : 200f);
        tg = Math.min(TMAX, Math.max(minT, hp + 36f));
      }
      hg = dz == 2 ? Math.max(0f, tg - 56f) : dz == 1 ? Math.max(0f, tg - 136f) : tg - 105f;
    }

    float totalUnits() { return dz == 2 ? (858f + vh + hg) : dz == 1 ? (383f + vh + 150f + hg + 392f) : (HEAD_H + (vh - 70f) + NAV_H + hg + FOOT_H); }

    void put(View v, float x, float y, float w, float h) {
      int l = pp(u, x), t = pp(u, y);
      FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(Math.max(0, pp(u, x + w) - l), Math.max(0, pp(u, y + h) - t), Gravity.TOP | Gravity.LEFT);
      lp.leftMargin = l; lp.topMargin = t;
      v.setLayoutParams(lp);
    }

    /** توزيع عناصر التصميم التاني (النجوم والورد) — V64. */
    void layout2() {
      float yNav = 383f + vh, ySg = yNav + 150f, yFoot = ySg + hg;
      put(ivHead, 0, 0, W0, 383f);
      put(ivSv, 0, 383f, W0, vh);
      put(ivNav, 0, yNav, W0, 150f);
      put(ivSg, 0, ySg, W0, hg); ivSg.setVisibility(hg > 0.5f ? View.VISIBLE : View.GONE);
      put(ivFoot, 0, yFoot, W0, 392f);
      put(ivLt, 0, 383f, 150f, 238f);
      put(ivRt, 936f, 383f, 150f, 238f);
      put(scVerse, 150, 383, 786, vh);
      tvLater.setVisibility(View.GONE);                 // كلمة «لاحقا» مرسومة في الصورة
      put(tvRef, 300, yNav + 17, 485, 75);
      put(scPanel, 110, yNav + 118, 866, tg);
      put(cal, 110, yNav + 125, 866, 440);
      put(scLang, 110, yNav + 118, 866, tg);
      put(tvDay, 808, yFoot + 156, 80, 54);
      for (int i = 0; i < zones.size(); i++) {
        Zone z = zones.get(i);
        float base = z.anchor == 0 ? 0f : z.anchor == 1 ? yNav : yFoot;
        put(z.v, z.x, base + z.y, z.w, z.h);
      }
      rootW = pp(u, W0);
      updateActive();
      root.requestLayout(); root.invalidateOutline();
      if (attached && wp != null) { wp.width = rootW; try { wm.updateViewLayout(root, wp); } catch (Exception ignored) {} }
    }

    /** توزيع عناصر التصميم التالت (القوس والمسجد) — V65. */
    void layout3() {
      // V68: الصورة الجديدة — head 464 / sv مط / nav 171 / sg مط / foot 258
      float yNav = 429f + vh, ySg = yNav + 171f, yFoot = ySg + hg;
      put(ivHead, 0, 0, W0, 464f);
      put(ivSv, 0, 464f, W0, Math.max(0f, vh - 35f));
      put(ivNav, 0, yNav, W0, 171f);
      put(ivSg, 0, ySg, W0, hg); ivSg.setVisibility(hg > 0.5f ? View.VISIBLE : View.GONE);
      put(ivFoot, 0, yFoot, W0, 258f);
      put(scVerse, 108, 452, 870, vh);
      tvLater.setVisibility(View.GONE);
      put(tvRef, 350, yNav + 46, 400, 70);
      put(scPanel, 100, yNav + 153, 884, tg);
      put(cal, 100, yNav + 153, 884, 440);
      put(scLang, 100, yNav + 153, 884, tg);
      tvDay.setVisibility(View.GONE);
      hTrans.setVisibility(View.GONE); hShareA.setVisibility(View.GONE); hCal.setVisibility(View.GONE);
      for (int i = 0; i < zones.size(); i++) {
        Zone z = zones.get(i);
        float base = z.anchor == 0 ? 0f : z.anchor == 1 ? yNav : yFoot;
        put(z.v, z.x, base + z.y, z.w, z.h);
      }
      rootW = pp(u, W0);
      updateActive();
      root.requestLayout(); root.invalidateOutline();
      if (attached && wp != null) { wp.width = rootW; try { wm.updateViewLayout(root, wp); } catch (Exception ignored) {} }
    }

    /** بتحسب المقاس المناسب للشاشة وتوزّع كل العناصر. بتتنادى أول مرة وعند كل تغيير في اللوحة. */
    void layout() {
      if (panelMode == 0 || panelMode == 1) { try { TasneemPlugin.prefs(c).edit().putInt("ovPanelMode", panelMode).apply(); } catch (Exception ignored) {} }
      DisplayMetrics dm = c.getResources().getDisplayMetrics();
      // V110: الإطار الظاهر = 87% من عرض الشاشة (زي كارت المرجع). تصميم ov3 فيه هامش حوالين الإطار (الإطار 93.8% من عرض الصورة) فبنعوّض عليه
      float uu = dm.widthPixels * (dz == 1 ? 0.927f : 0.87f) / W0;
      for (int i = 0; i < 3; i++) {
        applySizes(uu); measureContent(uu);
        float fit = dm.heightPixels * 0.90f / totalUnits();
        if (fit >= uu * 0.999f) break;
        uu = fit;
      }
      u = uu;
      if (dz == 2) { layout3(); return; }
      if (dz == 1) { layout2(); return; }
      float ySv = HEAD_H, hs = vh - 70f, yNav = ySv + hs, ySg = yNav + NAV_H, yFoot = ySg + hg;
      put(ivHead, 0, 0, W0, HEAD_H);
      put(ivSv, 0, ySv, W0, hs);
      put(ivNav, 0, yNav, W0, NAV_H);
      put(ivSg, 0, ySg, W0, hg); ivSg.setVisibility(hg > 0.5f ? View.VISIBLE : View.GONE);
      put(ivFoot, 0, yFoot, W0, FOOT_H);
      put(scVerse, 108, 505, 870, vh);
      put(tvLater, 200, 408, 104, 44);
      put(tvRef, 300, yNav + 25, 485, 75);
      put(scPanel, 110, yNav + 135, 866, tg);
      put(cal, 110, yNav + 150, 866, 440);
      put(scLang, 110, yNav + 135, 866, tg);
      put(tvDay, 803, yFoot + 112, 90, 56);
      for (int i = 0; i < zones.size(); i++) {
        Zone z = zones.get(i);
        float base = z.anchor == 0 ? 0f : z.anchor == 1 ? yNav : yFoot;
        put(z.v, z.x, base + z.y, z.w, z.h);
      }
      rootW = pp(u, W0);
      updateActive();
      root.requestLayout(); root.invalidateOutline();
      if (attached && wp != null) { wp.width = rootW; try { wm.updateViewLayout(root, wp); } catch (Exception ignored) {} }
    }
  }

  // =============== عرض الكارت ===============
  static void show(final Context c, final JSONObject q) {
    final WindowManager wm = (WindowManager) c.getSystemService(Context.WINDOW_SERVICE);
    stopAudio(); removeNow(wm);
    load(c);
    curQ = q;
    final Card card = new Card(c, q, wm);
    CARD = card;
    card.layout();

    int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
    WindowManager.LayoutParams wp = new WindowManager.LayoutParams(card.rootW, -2, type,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL | WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH, PixelFormat.TRANSLUCENT);
    wp.gravity = Gravity.CENTER;
    card.wp = wp;
    card.root.setAlpha(0f);
    wm.addView(card.root, wp);
    card.attached = true;
    cur = card.root;
    card.root.animate().alpha(1f).setDuration(300).start();
    curDismiss = new Runnable() { public void run() { /* V115: مفيش إخفاء تلقائي */ } };
    H.postDelayed(curDismiss, SHOW_MS);

    loadTafsir(c, s(q), a(q), card);
    if (panelMode == 1) card.loadTranslation();
    if (autoPending) { autoPending = false; if (autoPlay) togglePlay(c, q); }
  }

  static int s(JSONObject q) { return q.optInt("surah"); }
  static int a(JSONObject q) { return q.optInt("ayah"); }

  static void resetTimer(Context c) {
    if (curDismiss == null) return;
    H.removeCallbacks(curDismiss); H.postDelayed(curDismiss, SHOW_MS);
  }

  // =============== التفسير (أوفلاين أولًا) ===============
  static void resetTafsir() { TAFSIR = null; }

  static synchronized HashMap<String, String> tafsirMap(Context c) {
    if (TAFSIR != null) return TAFSIR;
    HashMap<String, String> m = new HashMap<String, String>();
    try {
      File[] fs = new File(c.getFilesDir(), "tafsir").listFiles();
      if (fs != null) for (File f : fs) {
        if (!f.getName().startsWith("part-") || !f.getName().endsWith(".json")) continue;
        JSONObject j = new JSONObject(readFile(f));
        Iterator<String> it = j.keys(); while (it.hasNext()) { String key = it.next(); m.put(key, j.optString(key)); }
      }
    } catch (Exception ignored) {}
    if (!m.isEmpty()) TAFSIR = m;
    return m;
  }

  static String readFile(File f) throws IOException {
    FileInputStream in = new FileInputStream(f); ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[16384]; int k;
    while ((k = in.read(b)) != -1) o.write(b, 0, k);
    in.close();
    return o.toString("UTF-8");
  }

  static void loadTafsir(final Context c, final int s, final int a, final Card card) {
    new Thread(new Runnable() { public void run() {
      String text = tafsirMap(c).get(s + ":" + a);
      if (text == null || text.length() == 0) text = fetchTafsirOnline(s, a);   // احتياطي لو الحزمة لسه متنزلتش
      final String tx = text;
      H.post(new Runnable() { public void run() {
        if (CARD != card) return;
        card.tafsirTried = true;
        if (tx != null && tx.length() > 0) card.tafsirText = tx;
        if (panelMode == 0) card.layout();
      } });
    } }).start();
  }

  static String fetchTafsirOnline(int s, int a) {
    for (String ed : new String[]{"ar.muyassar", "ar.jalalayn"}) {
      try {
        HttpURLConnection cn = (HttpURLConnection) new URL("https://api.alquran.cloud/v1/ayah/" + s + ":" + a + "/" + ed).openConnection();
        cn.setConnectTimeout(3000); cn.setReadTimeout(3000);
        if (cn.getResponseCode() != 200) continue;
        BufferedReader r = new BufferedReader(new InputStreamReader(cn.getInputStream(), "UTF-8"));
        StringBuilder sb = new StringBuilder(); String ln; while ((ln = r.readLine()) != null) sb.append(ln); r.close();
        String t = new JSONObject(sb.toString()).getJSONObject("data").optString("text", null);
        if (t != null && t.length() > 0) return t;
      } catch (Exception ignored) {}
    }
    return null;
  }

  // =============== ترجمة التفسير (لكل آية، وبتتحفظ على الجهاز) ===============
  // بنترجم نص التفسير الميسّر (العربي) اللي ظاهر في الكارت — مش نص الآية نفسها.
  static int transLang(Context c) {
    String code = TasneemPlugin.prefs(c).getString("ovTransCode", "en");
    for (int i = 0; i < LANGS.length; i++) if (LANGS[i][0].equals(code)) return i;
    return 0;
  }

  static String translation(Context c, int li, int s, int a, String arabicTafsir) {
    if (arabicTafsir == null || arabicTafsir.trim().length() == 0) return null;
    String code = LANGS[li][0];
    String key = code + ":" + s;
    File f = new File(new File(new File(c.getFilesDir(), "tafsir-trans"), code), s + ".json");
    JSONObject m;
    synchronized (TRANS_CACHE) { m = TRANS_CACHE.get(key); }
    if (m == null) {
      try { if (f.exists() && f.length() > 2) m = new JSONObject(readFile(f)); } catch (Exception ignored) {}
      if (m == null) m = new JSONObject();
      synchronized (TRANS_CACHE) { if (TRANS_CACHE.size() > 8) TRANS_CACHE.clear(); TRANS_CACHE.put(key, m); }
    }
    String k = String.valueOf(a);
    String cached; synchronized (m) { cached = m.optString(k, ""); }
    if (cached.length() > 0) return cached;
    String t = machineTranslate(arabicTafsir, code);
    if (t == null || t.length() == 0) return null;
    synchronized (m) {
      try { m.put(k, t); } catch (Exception ignored) {}
      try {
        f.getParentFile().mkdirs();
        FileOutputStream fo = new FileOutputStream(f); fo.write(m.toString().getBytes("UTF-8")); fo.close();
      } catch (Exception ignored) {}
    }
    return t;
  }

  static String machineTranslate(String ar, String code) {
    ArrayList<String> parts = chunkText(ar.trim(), 1200);
    StringBuilder out = new StringBuilder();
    for (String p : parts) {
      String t = googleTr(p, code);
      if (t == null) t = myMemoryTr(p, code);
      if (t == null) return null;
      if (out.length() > 0) out.append(' ');
      out.append(t.trim());
    }
    return out.toString();
  }

  /** بيقسّم النص على نهاية جملة/مسافة عشان كل طلب يبقى صغير. */
  static ArrayList<String> chunkText(String t, int max) {
    ArrayList<String> r = new ArrayList<String>();
    while (t.length() > max) {
      int cut = -1;
      for (int i = max; i > max / 2; i--) { char ch = t.charAt(i - 1); if (ch == '.' || ch == '۔' || ch == '؟' || ch == '!' || ch == '؛') { cut = i; break; } }
      if (cut < 0) for (int i = max; i > max / 2; i--) { char ch = t.charAt(i - 1); if (ch == '،' || ch == ',' || ch == ' ') { cut = i; break; } }
      if (cut < 0) cut = max;
      r.add(t.substring(0, cut).trim()); t = t.substring(cut).trim();
    }
    if (t.length() > 0) r.add(t);
    return r;
  }

  static String googleTr(String q, String code) {
    try {
      HttpURLConnection cn = (HttpURLConnection) new URL("https://translate.googleapis.com/translate_a/single?client=gtx&sl=ar&tl=" + URLEncoder.encode(code, "UTF-8") + "&dt=t").openConnection();
      cn.setRequestMethod("POST"); cn.setDoOutput(true);
      cn.setConnectTimeout(6000); cn.setReadTimeout(10000);
      cn.setRequestProperty("Content-Type", "application/x-www-form-urlencoded; charset=UTF-8");
      cn.setRequestProperty("User-Agent", "Mozilla/5.0");
      OutputStream os = cn.getOutputStream(); os.write(("q=" + URLEncoder.encode(q, "UTF-8")).getBytes("UTF-8")); os.close();
      if (cn.getResponseCode() != 200) return null;
      BufferedReader r = new BufferedReader(new InputStreamReader(cn.getInputStream(), "UTF-8"));
      StringBuilder sb = new StringBuilder(); String ln; while ((ln = r.readLine()) != null) sb.append(ln); r.close();
      JSONArray segs = new JSONArray(sb.toString()).getJSONArray(0);
      StringBuilder o = new StringBuilder();
      for (int i = 0; i < segs.length(); i++) { JSONArray sg = segs.optJSONArray(i); if (sg != null) o.append(sg.optString(0, "")); }
      return o.length() > 0 ? o.toString() : null;
    } catch (Exception e) { return null; }
  }

  /** احتياطي لو خدمة جوجل مردّتش (حد الطلب ٥٠٠ حرف). */
  static String myMemoryTr(String q, String code) {
    try {
      StringBuilder o = new StringBuilder();
      for (String p : chunkText(q, 450)) {
        HttpURLConnection cn = (HttpURLConnection) new URL("https://api.mymemory.translated.net/get?q=" + URLEncoder.encode(p, "UTF-8") + "&langpair=ar%7C" + URLEncoder.encode(code, "UTF-8")).openConnection();
        cn.setConnectTimeout(6000); cn.setReadTimeout(10000);
        if (cn.getResponseCode() != 200) return null;
        BufferedReader r = new BufferedReader(new InputStreamReader(cn.getInputStream(), "UTF-8"));
        StringBuilder sb = new StringBuilder(); String ln; while ((ln = r.readLine()) != null) sb.append(ln); r.close();
        JSONObject mj = new JSONObject(sb.toString());
        if (mj.optInt("responseStatus", 200) != 200) return null;   // V59: رد خطأ/حد يومي مش ترجمة
        String t = mj.getJSONObject("responseData").optString("translatedText", "");
        if (t.length() == 0) return null;
        String tu = t.toUpperCase(Locale.US);
        if (tu.contains("MYMEMORY WARNING") || tu.contains("INVALID TARGET LANGUAGE") || tu.contains("PLEASE SELECT TWO DISTINCT LANGUAGES") || tu.contains("QUERY LENGTH LIMIT")) return null;
        if (o.length() > 0) o.append(' ');
        o.append(t);
      }
      return o.length() > 0 ? o.toString() : null;
    } catch (Exception e) { return null; }
  }

  // =============== الصوت (من الملفات المحمّلة أولًا) ===============
  static String pad3(int n) { return n < 10 ? "00" + n : n < 100 ? "0" + n : "" + n; }

  static void refreshButtons() { try { if (CARD != null) CARD.updateActive(); } catch (Exception ignored) {} }

  static void togglePlay(final Context c, final JSONObject q) {
    if (playing) { stopAudio(); return; }
    final int s = q.optInt("surah"), a = q.optInt("ayah");
    String folder = TasneemPlugin.prefs(c).getString("reciterFolder", "Yasser_Ad-Dussary_128kbps");
    String name = pad3(s) + pad3(a) + ".mp3";
    File f = new File(new File(new File(c.getFilesDir(), "ayah-audio"), folder), name);
    boolean local = f.exists() && f.length() > 1000;
    String src = local ? f.getAbsolutePath() : "https://everyayah.com/data/" + folder + "/" + name;
    final boolean streamed = !local;
    try {
      stopAudio();
      AudioManager am = (AudioManager) c.getSystemService(Context.AUDIO_SERVICE);
      try { am.requestAudioFocus(null, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT); } catch (Exception ignored) {}
      mp = new MediaPlayer();
      if (Build.VERSION.SDK_INT >= 21) mp.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build());
      else mp.setAudioStreamType(AudioManager.STREAM_MUSIC);
      mp.setDataSource(src);
      mp.setOnPreparedListener(new MediaPlayer.OnPreparedListener() { public void onPrepared(MediaPlayer m) { try { m.start(); playing = true; refreshButtons(); } catch (Exception ignored) {} } });
      mp.setOnCompletionListener(new MediaPlayer.OnCompletionListener() { public void onCompletion(MediaPlayer m) {
        if (repeat) { try { m.seekTo(0); m.start(); return; } catch (Exception ignored) {} }
        if (autoPlay) {
          autoPending = true;
          H.post(new Runnable() { public void run() { go(c, 1); } });   // الآية اللي بعدها وتتشغّل لوحدها
          return;
        }
        stopAudio();
      } });
      mp.setOnErrorListener(new MediaPlayer.OnErrorListener() { public boolean onError(MediaPlayer m, int w, int e) {
        autoPlay = false; autoPending = false; stopAudio();
        toast(c, streamed ? Lang.t(c, "الصوت مش محمّل ومفيش نت — نزّل تلاوة القارئ من «المزيد»", "Audio is not downloaded and there is no internet — download the reciter from “More”") : Lang.t(c, "تعذّر تشغيل الصوت", "Could not play the audio"));
        return true;
      } });
      mp.prepareAsync();
      playing = true; refreshButtons();
    } catch (Exception e) { autoPlay = false; stopAudio(); }
  }

  static void stopAudio() {
    playing = false;
    try { if (mp != null) { try { mp.stop(); } catch (Exception ignored) {} mp.release(); } } catch (Exception ignored) {}
    mp = null;
    refreshButtons();
  }

  static void dismiss(final Context c) {
    final View v = cur; if (v == null) return;
    autoPlay = false; autoPending = false;
    stopAudio();
    if (curDismiss != null) H.removeCallbacks(curDismiss);
    v.animate().alpha(0f).setDuration(220).withEndAction(new Runnable() {
      public void run() { if (cur == v) removeNow((WindowManager) c.getSystemService(Context.WINDOW_SERVICE)); }
    }).start();
  }

  static void removeNow(WindowManager wm) {
    if (curDismiss != null) H.removeCallbacks(curDismiss);
    try { if (cur != null) wm.removeView(cur); } catch (Exception ignored) {}
    cur = null; CARD = null;
  }
}
