/* ورد — عامل الخدمة: يخلّي التطبيق يفتح ويشتغل بدون إنترنت
   - الكود (HTML/JS/CSS): الشبكة أولًا ثم الكاش، فالتحديثات توصل فورًا
   - الصور والنموذج والخطوط: الكاش أولًا
   - كاش الصوت (tasneem-audio-*) محفوظ ولا يُحذف عند التحديث */
var CACHE = 'tasneem-v120';
var ASSETS = [
  './', './index.html', './manifest.webmanifest',
  './css/app.css',
  './assets/fonts/amiri-400.woff2',
  './assets/fonts/amiri-700.woff2',
  './data/quran.json', './data/page-map.json',
  './js/i18n.js', './js/i18n-en.js', './js/i18n-en-wird91.js', './js/quran-meta.js', './js/adhkar-data.js', './js/prayer-times.js',
  './js/store.js', './js/quran.js', './js/tasneem-plus.js', './js/hifz-test.js', './js/recitation.js', './js/wird-features.js', './js/wird-v93.js', './js/i18n-en-wird93.js', './js/deeplink.js',
  './js/update-config.js', './js/updater.js', './js/firebase-config.js', './js/cloud-sync.js', './js/account.js', './js/app.js',
  './assets/img/bg-quran.webp', './assets/img/hero-quran.webp', './assets/img/bg-sunset.webp', './assets/img/float-banner.webp',
  './assets/img/bg-beach.webp', './assets/img/bg-kaaba.webp', './assets/img/bg-kaaba-quran.webp', './assets/img/bg-madina-salawat.webp', './assets/img/bg-madina-quran.webp',
  './icons/icon-192.png', './icons/icon-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(ASSETS.map(function (u) {
        return c.add(u).catch(function () {});   // لا نفشل لو ملف ناقص
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k === CACHE || k.indexOf('tasneem-audio') === 0) return null;   // نحتفظ بالصوت المنزّل
        return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

function isCode(url, req) {
  return req.mode === 'navigate' || /\.(?:js|css|html|webmanifest)$/.test(url.pathname) || url.pathname.slice(-1) === '/';
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);

  // المصادر الخارجية الخاصة بالتفسير/القرآن لا تُفرض على التطبيق؛ البيانات المحلية تُخزّن وتعمل أوفلاين.
  if (url.hostname.indexOf('alquran') > -1 && url.origin !== self.location.origin) return;

  var sameOrigin = url.origin === self.location.origin;
  var isFont = url.hostname.indexOf('fonts.g') > -1;
  if (!sameOrigin && !isFont) return;
  if (req.headers.get('range')) return;   // طلبات الصوت/الفيديو الجزئية تعدّي للشبكة
  if (sameOrigin && /\/(?:models|vendor\/ort)\//.test(url.pathname)) return;   // نموذج التلاوة (٨٨ ميجا) ومحرك ONNX: جوه الـ APK، ما نكرّرهمش في الكاش

  if (sameOrigin && isCode(url, req)) {
    // الشبكة أولًا ثم الكاش
    e.respondWith(
      fetch(req).then(function (res) {
        if (res && res.status === 200) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () {
        return caches.match(req).then(function (hit) { return hit || caches.match('./index.html'); });
      })
    );
    return;
  }

  // الكاش أولًا (صور المصحف، النموذج، wasm، الخطوط)
  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.status === 200) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return caches.match('./index.html'); });
    })
  );
});
