#!/usr/bin/env python3
"""
يربط طبقة Android Native بمشروع Capacitor بعد `npx cap add android` (آمن للتكرار).
الاستخدام من جذر المشروع:   python3 android-native/patch_android_project.py [android]

بيعمل:
  1) ينسخ ملفات Java إلى app/src/main/java/com/mahmoudsherif/wird
  2) ينسخ native-res (الأذان + صوت الصلاة على النبي + الأيقونة) إلى app/src/main/res
  3) يضيف الصلاحيات والخدمات والمستقبِلات في AndroidManifest.xml لو ناقصة
  4) يسجّل TasneemPlugin في MainActivity (من غيره الواجهة مش بتشوف CAP.Tasneem)
  5) يضيف فلاتر روابط الدعوة (App Links https://<مشروع>.web.app/j/… + wird://j/…) على MainActivity
"""
import json, os, re, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AND = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "android")
MAIN = os.path.join(AND, "app", "src", "main")
PKG_DIR = os.path.join(MAIN, "java", "com", "mahmoudsherif", "wird")

PERMS = [
    "android.permission.POST_NOTIFICATIONS", "android.permission.VIBRATE", "android.permission.WAKE_LOCK",
    "android.permission.RECEIVE_BOOT_COMPLETED", "android.permission.SCHEDULE_EXACT_ALARM",
    "android.permission.USE_EXACT_ALARM", "android.permission.FOREGROUND_SERVICE",
    "android.permission.FOREGROUND_SERVICE_SPECIAL_USE", "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK",
    "android.permission.RECORD_AUDIO", "android.permission.MODIFY_AUDIO_SETTINGS",
    "android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS", "android.permission.READ_PHONE_STATE",
    "android.permission.ACCESS_COARSE_LOCATION", "android.permission.ACCESS_FINE_LOCATION",
    "android.permission.SYSTEM_ALERT_WINDOW", "android.permission.REQUEST_INSTALL_PACKAGES",
]
COMPONENTS = {
    ".UnlockService": '''<service android:name=".UnlockService" android:exported="false" android:foregroundServiceType="specialUse">
            <property android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE" android:value="salawat_on_unlock_reminder"/>
        </service>''',
    ".WatchdogJob": '<service android:name=".WatchdogJob" android:exported="false" android:permission="android.permission.BIND_JOB_SERVICE"/>',
    ".AdhanService": '<service android:name=".AdhanService" android:exported="false" android:foregroundServiceType="mediaPlayback"/>',
    ".PlaybackService": '<service android:name=".PlaybackService" android:exported="false" android:foregroundServiceType="mediaPlayback"/>',
    ".AdhanAlarmReceiver": '<receiver android:name=".AdhanAlarmReceiver" android:exported="false"/>',
    ".AyahAlarmReceiver": '<receiver android:name=".AyahAlarmReceiver" android:exported="false"/>',
    ".DhikrAlarmReceiver": '<receiver android:name=".DhikrAlarmReceiver" android:exported="false"/>',
    ".CallNotificationListener": '''<service android:name=".CallNotificationListener" android:exported="true" android:label="نور القرآن" android:permission="android.permission.BIND_NOTIFICATION_LISTENER_SERVICE">
            <intent-filter><action android:name="android.service.notification.NotificationListenerService"/></intent-filter>
        </service>''',
    ".SalawatAlarmReceiver": '<receiver android:name=".SalawatAlarmReceiver" android:exported="false"/>',
    ".FloatDhikrReceiver": '<receiver android:name=".FloatDhikrReceiver" android:exported="false"/>',
    ".PreAdhanReceiver": '<receiver android:name=".PreAdhanReceiver" android:exported="false"/>',
    ".WirdWidget": '''<receiver android:name=".WirdWidget" android:exported="true" android:label="نور القرآن — آية اليوم">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE"/>
                <action android:name="android.intent.action.DATE_CHANGED"/>
                <action android:name="android.intent.action.TIME_SET"/>
                <action android:name="android.intent.action.TIMEZONE_CHANGED"/>
            </intent-filter>
            <meta-data android:name="android.appwidget.provider" android:resource="@xml/wird_widget_info"/>
        </receiver>''',
    ".NotificationActionReceiver": '<receiver android:name=".NotificationActionReceiver" android:exported="false"/>',
    ".BootReceiver": '''<receiver android:name=".BootReceiver" android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED"/>
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED"/>
            </intent-filter>
        </receiver>''',
}

def copy_tree(src, dst):
    for base, _, files in os.walk(src):
        for f in files:
            if f.endswith((".py", ".md")): continue
            rel = os.path.relpath(os.path.join(base, f), src)
            out = os.path.join(dst, rel); os.makedirs(os.path.dirname(out), exist_ok=True)
            shutil.copy2(os.path.join(base, f), out)

def patch_manifest():
    p = os.path.join(MAIN, "AndroidManifest.xml")
    s = open(p, encoding="utf8").read(); added = []
    perm_xml = "".join(f'\n    <uses-permission android:name="{x}" />' for x in PERMS if x not in s)
    if perm_xml:
        s = s.replace("</manifest>", perm_xml + "\n</manifest>"); added.append("permissions")
    comp_xml = "".join(f"\n        {v}" for k, v in COMPONENTS.items() if f'android:name="{k}"' not in s)
    if comp_xml:
        s = s.replace("</application>", comp_xml + "\n    </application>"); added.append("components")
    if "androidx.core.content.FileProvider" not in s:
        prov = ('\n        <provider android:name="androidx.core.content.FileProvider" android:authorities="${applicationId}.fileprovider"'
                ' android:exported="false" android:grantUriPermissions="true"><meta-data android:name="android.support.FILE_PROVIDER_PATHS"'
                ' android:resource="@xml/file_paths"/></provider>')
        s = s.replace("</application>", prov + "\n    </application>"); added.append("fileprovider")
        xdir = os.path.join(MAIN, "res", "xml"); os.makedirs(xdir, exist_ok=True)
        fp = os.path.join(xdir, "file_paths.xml")
        if not os.path.exists(fp):
            open(fp, "w", encoding="utf8").write('<?xml version="1.0" encoding="utf-8"?>\n<paths xmlns:android="http://schemas.android.com/apk/res/android">\n    <cache-path name="cache" path="." />\n    <external-path name="ext" path="." />\n</paths>\n')
    if "android.intent.action.TTS_SERVICE" not in s:
        # أندرويد 11+: من غير <queries> التطبيق مش بيشوف محرّك النطق فـ TextToSpeech بيفشل (وضع الكفيف + صوت الصلاة على النبي)
        q = '\n    <queries><intent><action android:name="android.intent.action.TTS_SERVICE" /></intent></queries>'
        s = s.replace("</manifest>", q + "\n</manifest>"); added.append("tts-queries")
    open(p, "w", encoding="utf8").write(s)
    print("manifest:", ", ".join(added) if added else "already complete")

def link_host():
    """دومين روابط الدعوة = Firebase Hosting للمشروع (من .firebaserc)"""
    try:
        rc = json.load(open(os.path.join(ROOT, ".firebaserc"), encoding="utf8"))
        return rc["projects"]["default"] + ".web.app"
    except Exception:
        return "asmaa-c80fe.web.app"

def patch_deeplinks():
    p = os.path.join(MAIN, "AndroidManifest.xml")
    s = open(p, encoding="utf8").read()
    host = link_host()
    if f'android:host="{host}"' in s:
        print("deep links: already present"); return
    filt = f'''
            <intent-filter android:autoVerify="true">
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="https" android:host="{host}" android:pathPrefix="/j/" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="wird" android:host="j" />
            </intent-filter>
        '''
    m = re.search(r'<activity\b(?=[^>]*android:name="[^"]*MainActivity")[^>]*>.*?</activity>', s, re.S)
    if not m:
        print("deep links: MainActivity not found in manifest — skipped"); return
    end = m.end() - len("</activity>")
    s = s[:end].rstrip() + "\n" + filt + s[end:]
    if 'launchMode="singleTask"' not in m.group(0):
        print("WARNING: MainActivity is not singleTask — links may not reach a running app")
    open(p, "w", encoding="utf8").write(s)
    print("deep links: added for", host)

def patch_main_activity():
    p = os.path.join(PKG_DIR, "MainActivity.java")
    if not os.path.exists(p):
        print("MainActivity.java not found — skipped"); return
    s = open(p, encoding="utf8").read()
    if "registerPlugin(TasneemPlugin.class)" in s:
        print("MainActivity: already registers TasneemPlugin"); return
    body = ("{\n    @Override\n    public void onCreate(android.os.Bundle savedInstanceState) {\n"
            "        registerPlugin(TasneemPlugin.class);\n        super.onCreate(savedInstanceState);\n    }\n}")
    s2 = re.sub(r"(public\s+class\s+MainActivity\s+extends\s+BridgeActivity\s*)\{\s*\}", lambda m: m.group(1) + body, s)
    if s2 == s:
        print("MainActivity: custom body — add registerPlugin(TasneemPlugin.class) before super.onCreate by hand"); return
    open(p, "w", encoding="utf8").write(s2); print("MainActivity: TasneemPlugin registered")

if __name__ == "__main__":
    if not os.path.isdir(MAIN):
        sys.exit(f"لم أجد {MAIN} — شغّل `npx cap add android` الأول")
    copy_tree(os.path.join(ROOT, "android-native", "com", "mahmoudsherif", "wird"), PKG_DIR); print("java: copied")
    copy_tree(os.path.join(ROOT, "native-res"), os.path.join(MAIN, "res")); print("res: copied")
    patch_manifest(); patch_deeplinks(); patch_main_activity()
