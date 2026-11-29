#!/usr/bin/env bash
# يجهّز مجلد public/ للنشر على Firebase Hosting (نفس محتوى www بتاع الأندرويد، من غير ملفات الأندرويد والمفاتيح)
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf public && mkdir -p public
cp index.html manifest.webmanifest sw.js public/
cp -r css js data icons mushaf assets public/
BUILD="${BUILD:-$(( $(date +%s) / 60 ))}"
printf "window.WIRD_BUILD = %s;\nwindow.WIRD_REPO = '';\n" "$BUILD" > public/js/update-config.js
test -f public/js/firebase-config.js || { echo "firebase-config.js مفقود"; exit 1; }
echo "جاهز: public/ ($(du -sh public | cut -f1)) — build $BUILD"
