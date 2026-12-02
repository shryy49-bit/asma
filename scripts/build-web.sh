#!/usr/bin/env bash
# يجهّز مجلد public/ للنشر على Firebase Hosting (نفس محتوى www بتاع الأندرويد، من غير ملفات الأندرويد والمفاتيح)
set -euo pipefail
cd "$(dirname "$0")/.."
for f in index.html manifest.webmanifest sw.js join.html .well-known/assetlinks.json; do
  [ -f "$f" ] || { echo "::error::الملف $f مش موجود في المستودع"; exit 1; }
done
for d in css js data icons mushaf assets; do
  [ -d "$d" ] || { echo "::error::المجلد $d مش موجود في المستودع. المصحف فيه أكتر من ١٢٠٠ صورة وبيتخطى حد الرفع من المتصفح؛ ارفع المشروع كامل بـ git أو GitHub Desktop."; exit 1; }
done
P1=$(ls mushaf/shuba/page-*.webp 2>/dev/null | wc -l)
echo "صفحات المصحف: المصحف=$P1"
[ "$P1" -ge 604 ] || { echo "::error::صفحات المصحف ناقصة ($P1 من ٦٠٤) — الرفع ما اكتملش"; exit 1; }
rm -rf public && mkdir -p public
cp index.html manifest.webmanifest sw.js join.html privacy.html public/
mkdir -p public/.well-known && cp .well-known/assetlinks.json public/.well-known/   # روابط الدعوة (App Links)
cp -r css js data icons mushaf assets public/
rm -rf public/mushaf/pages
BUILD="${BUILD:-$(( $(date +%s) / 60 ))}"
printf "window.WIRD_BUILD = %s;\nwindow.WIRD_REPO = '';\n" "$BUILD" > public/js/update-config.js
test -f public/js/firebase-config.js || { echo "::error::firebase-config.js مفقود"; exit 1; }
echo "جاهز: public/ ($(du -sh public | cut -f1)) — build $BUILD"
