package com.mahmoudsherif.wird;
import android.content.Context;

/** لغة الإشعارات والنوافذ الأصلية (أندرويد): بتتحدّث من الواجهة (syncNative → setConfig "lang"). */
final class Lang {
  static boolean en(Context c) {
    try { return "en".equals(TasneemPlugin.prefs(c).getString("lang", "ar")); } catch (Exception e) { return false; }
  }
  static String t(Context c, String ar, String en) { return en(c) ? en : ar; }
  /** اسم الصلاة (بيجي من الواجهة بالعربي) */
  static String prayer(Context c, String ar) {
    if (ar == null || !en(c)) return ar;
    switch (ar) {
      case "الفجر": return "Fajr";
      case "الشروق": return "Sunrise";
      case "الظهر": return "Dhuhr";
      case "الجمعة": return "Jumuah";
      case "العصر": return "Asr";
      case "المغرب": return "Maghrib";
      case "العشاء": return "Isha";
      case "الصلاة": return "prayer";
      default: return ar;
    }
  }
}
