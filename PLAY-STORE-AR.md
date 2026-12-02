# رفع «نور القرآن» على Google Play

## ١) إضافة مفاتيح التوقيع في GitHub (مرة واحدة)
GitHub ← المستودع ← Settings ← Secrets and variables ← Actions ← New repository secret. أضف ٤ secrets بالأسماء دي بالظبط:

| الاسم | القيمة |
|---|---|
| `PLAY_KEYSTORE_BASE64` | النص الطويل من ملف play-github-secrets.txt |
| `PLAY_KEYSTORE_PASSWORD` | من نفس الملف |
| `PLAY_KEY_ALIAS` | `upload` |
| `PLAY_KEY_PASSWORD` | من نفس الملف |

ماتحطش ملف الـ keystore ولا الباسوردات جوه المستودع نفسه.

## ٢) بناء ملف AAB
GitHub ← Actions ← Build Android APK ← Run workflow. بعد ما يخلص نزّل الـ artifact اسمه **wird-play-aab** (جواه app-release.aab).
لو الـ secrets مش مضافة، الـ workflow بيبني الـ APK العادي بس ويتخطى خطوات المتجر.

## ٣) نسخة المتجر بتختلف عن نسخة الـ APK
- التحديث التلقائي من GitHub متشال تمامًا (Google Play بيمنع التطبيق يحدّث نفسه من برّه المتجر)، وصلاحية `REQUEST_INSTALL_PACKAGES` متشالة.
- التطبيق بيستهدف Android 16 (API 36) لأنه شرط للتطبيقات الجديدة على Google Play من ٣١ أغسطس ٢٠٢٦.
- نسخة الـ APK العادية على GitHub Releases فاضلة زي ما هي.

## ٤) اللي لازم تعمله في Play Console
- اسم الحزمة `com.mahmoudsherif.wird` بيتثبّت للأبد بعد أول رفع.
- سياسة الخصوصية (رابط) ونموذج «سلامة البيانات»: التطبيق بيستخدم الموقع والإشعارات والميكروفون (فحص التلاوة).
- تصاريح محتاجة إقرار أو تبرير في Play Console، ولو الإجابات مش مقنعة ممكن الرفض:
  - `SCHEDULE_EXACT_ALARM` و`USE_EXACT_ALARM`: للأذان والتذكيرات.
  - `SYSTEM_ALERT_WINDOW`: الآية والأذكار فوق التطبيقات.
  - `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`: عشان الأذان ما يتأخرش.
  - `READ_PHONE_STATE` وخدمة قراءة الإشعارات (`CallNotificationListener`): لو مش ضرورية للتطبيق شيلها قبل الرفع.
  - خدمة foreground من نوع `specialUse`: محتاجة وصف الاستخدام.
- لو حسابك شخصي جديد، ممكن Google تطلب فترة اختبار مغلق بعدد معين من المختبرين قبل الإنتاج. راجع الشرط الحالي في Play Console.

## ٥) احتفظ بنسخة من مفتاح الرفع
ملف `play-upload.keystore` والباسورد: احفظهم في مكان تاني غير GitHub. لو ضاعوا تقدر تطلب إعادة ضبط مفتاح الرفع من Google، بس ده بياخد وقت.
