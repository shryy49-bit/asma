# إصلاحات v118 — روابط الدعوة (Deep Links)
**المشكلة:** لما تبعت دعوة (ختمة جماعية / ختمة وقف / غرفة تلاوة / شريك ورد) كان بيوصل للشخص لينك Google Play بس، حتى لو عنده التطبيق، ولازم يكتب الكود بإيده.

**دلوقتي:** الدعوة فيها رابط واحد ذكي: `https://asmaa-c80fe.web.app/j/<نوع>/<الكود>`
(`k` = ختمة جماعية أو وقف، `r` = غرفة تلاوة، `p` = شريك ورد)
- عنده التطبيق → أندرويد بيفتحه على طول وبيدخله الختمة/الغرفة (من غير ما يكتب كود).
- مسجّل دخول → بينضم تلقائي. مش مسجّل → بتظهرله شاشة الدخول وبعد الدخول بيكمّل لوحده.
- معندوش التطبيق → بتفتحله صفحة فيها الكود + تحميل Google Play / GitHub + نسخة الويب.
- لو شاشة «آية عند الفتح» ظاهرة، الانضمام بيستنى لحد ما تقفلها.
- الرسالة لسه فيها الكود وروابط التحميل تحت «لو معندكش التطبيق».

## الملفات
- جديد: `js/deeplink.js` (استقبال الرابط + الدعوة المعلّقة) • `join.html` (صفحة الرابط) • `.well-known/assetlinks.json` (ربط الدومين بالتطبيق)
- معدّل: `js/wird-features.js` (نص الدعوات + الانضمام من رابط) • `android-native/patch_android_project.py` (فلاتر الروابط في المانيفست) • `firebase.json` (rewrite لـ `/j/**` + السماح بـ `.well-known`) • `scripts/build-web.sh` • `index.html` • `sw.js` (v118) • `package.json` • `js/i18n-en-wird93.js`

## خطوات التفعيل (بالترتيب)
1. ارفع المشروع على GitHub. الـ workflow بتاع Firebase Hosting هينشر `join.html` و `assetlinks.json`.
   تأكد إن الرابط ده بيفتح JSON: `https://asmaa-c80fe.web.app/.well-known/assetlinks.json`
2. نزّل الـ APK الجديد من GitHub واتثبّت فوق القديم (نفس المفتاح).
3. **نسخة Google Play:** لازم تضيف بصمة توقيع Google في `assetlinks.json` (جوه `sha256_cert_fingerprints`):
   Play Console ← التطبيق ← Setup ← App signing ← **App signing key certificate** ← SHA-256.
   من غيرها: مستخدمي Play بيفتحهم الرابط على الصفحة، وزر «فتح في التطبيق» (أو الفتح التلقائي) بيدخّلهم برضه.
   بصمة نسخة GitHub (debug) مضافة بالفعل.
4. دعوات اتبعتت قبل التحديث ما فيهاش الرابط — الدعوات الجديدة بس.

## للتجربة
- من الكمبيوتر: `adb shell am start -a android.intent.action.VIEW -d "https://asmaa-c80fe.web.app/j/k/KMPCHG"`
- حالة التحقق: `adb shell pm get-app-links com.mahmoudsherif.wird` (لازم `asmaa-c80fe.web.app: verified`)
- لو اتثبّت قبل نشر الموقع: `adb shell pm verify-app-links --re-verify com.mahmoudsherif.wird`

## إضافة
- شاشة «ختمة وقف»: أضفنا خانة «انضمام بكود» (زي الختمة الجماعية) + زر «كل الختمات».
- شاشة «شريك ورد»: لو لسه مستني شريكك، بتظهر خانة «عندك كود من شريكك؟» تقدر تدخل بيها كود شريكك بدل ما تفضل مستني.
- سورة النور اتضافت في وضع النوم وفي وضع القيادة.
- الفلق والناس اتضافوا في وضع النوم والقيادة.
