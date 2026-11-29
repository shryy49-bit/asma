/* =========================================================
   المصحف — يُنزَّل مرة واحدة ثم يعمل بدون إنترنت للأبد
   المصدر: api.alquran.cloud (نص عثماني + رقم الصفحة والجزء)
   ========================================================= */
(function (global) {
  'use strict';

  var DB_NAME = 'tasneem-quran', STORE = 'kv', VERSION = 1;
  var SOURCES = [
    'data/quran.json',                              // نسخة مرفقة داخل التطبيق (أوفلاين من أول تشغيل)
    'https://api.alquran.cloud/v1/quran/quran-uthmani',
    'https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/ara-quranuthmanihaf.json'
  ];
  var AUDIO_BASE = 'https://cdn.islamic.network/quran/audio/128/';

  /* قراء التلاوة — تُبَث من everyayah.com وقت التشغيل (بدون تحميل أو تخزين من التطبيق) */
  var RECITERS = {
    yasser:  { name: 'ياسر الدوسري',      folder: 'Yasser_Ad-Dussary_128kbps' },
    minshawi:{ name: 'محمد المنشاوي',      folder: 'Minshawy_Murattal_128kbps' },
    alafasy: { name: 'مشاري العفاسي',      folder: 'Alafasy_128kbps' },
    husary:  { name: 'محمود خليل الحصري',  folder: 'Husary_128kbps' },
    ajamy:   { name: 'أحمد العجمي',        folder: 'Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net' },
    ghamdi:  { name: 'سعد الغامدي',        folder: 'Ghamadi_40kbps' },
    sudais:  { name: 'عبد الرحمن السديس',  folder: 'Abdurrahmaan_As-Sudais_192kbps' },
    muaiqly: { name: 'ماهر المعيقلي',      folder: 'Maher_AlMuaiqly_128kbps' },
    shuraim: { name: 'سعود الشريم',        folder: 'Saood_ash-Shuraym_128kbps' },
    basfar:  { name: 'عبد الله بصفر',      folder: 'Abdullah_Basfar_192kbps' },
    hudhaify:{ name: 'علي الحذيفي',        folder: 'Hudhaify_128kbps' },
    tablawi: { name: 'محمد الطبلاوي',      folder: 'Mohammad_al_Tablaway_128kbps' },
    basit:   { name: 'عبد الباسط عبد الصمد (مرتل)', folder: 'Abdul_Basit_Murattal_192kbps' },
    basitm:  { name: 'عبد الباسط عبد الصمد (مجوّد)', folder: 'Abdul_Basit_Mujawwad_128kbps' },
    mustafa: { name: 'مصطفى إسماعيل',      folder: 'Mustafa_Ismail_48kbps' }
  };
  var AYAH_AUDIO_BASE = 'https://everyayah.com/data/';
  var TAFSIR_EDITIONS = ['ar.muyassar', 'ar.jalalayn'];   // نحاول الميسّر أولاً ثم الجلالين
  var tafsirCache = {};

  var cache = null; // { ayahs: [...], pages: {n:[idx]}, surahs: {n:[idx]} }
  var pageMap = null;
  var PAGE_MAP_LOCAL = 'data/page-map.json';
  var PAGE_MAP_URL = 'https://raw.githubusercontent.com/Mushaf-Learning/quran-text/main/metadata/pages.json';

  function idb() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open(DB_NAME, VERSION);
      r.onupgradeneeded = function () { r.result.createObjectStore(STORE); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
  }
  function idbGet(key) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        var t = db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
        t.onsuccess = function () { res(t.result); };
        t.onerror = function () { rej(t.error); };
      });
    });
  }
  function idbSet(key, val) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        var t = db.transaction(STORE, 'readwrite').objectStore(STORE).put(val, key);
        t.onsuccess = function () { res(true); };
        t.onerror = function () { rej(t.error); };
      });
    });
  }

  function index(ayahs) {
    var pages = {}, surahs = {};
    ayahs.forEach(function (a, i) {
      (pages[a.p] || (pages[a.p] = [])).push(i);
      (surahs[a.s] || (surahs[a.s] = [])).push(i);
    });
    cache = { ayahs: ayahs, pages: pages, surahs: surahs };
    return cache;
  }

  function applyPageMap(map) {
    if (!cache || !map) return;
    var starts = map.slice().sort(function(a,b){return a.page-b.page;});
    var byKey = {};
    starts.forEach(function(x){byKey[x.sura+':'+x.aya]=x.page;});
    cache.ayahs.forEach(function(a){
      var p=0;
      // Walk backwards through page starts only when an exact start is not present.
      // Since the list is ordered, binary search is used for all 6,236 ayahs.
      var lo=0,hi=starts.length-1;
      while(lo<=hi){var mid=(lo+hi)>>1,b=starts[mid];if(b.sura<a.s || (b.sura===a.s && b.aya<=a.a)){p=b.page;lo=mid+1;}else hi=mid-1;}
      if(p) a.p=p;
    });
    index(cache.ayahs);
  }
  function loadPageMap() {
    if (pageMap) return Promise.resolve(pageMap);
    return idbGet('page-map-v3').then(function(saved){
      if(saved && saved.length===604){pageMap=saved; if(cache) applyPageMap(pageMap); return pageMap;}
      function accept(m){
        if(!Array.isArray(m)||m.length!==604) throw new Error('invalid page map');
        pageMap=m; idbSet('page-map-v3',m).catch(function(){}); if(cache) applyPageMap(m); return m;
      }
      // The build pipeline ships this file inside the APK, so a fresh install can
      // establish the exact 604-page mapping without needing the network.
      return fetch(PAGE_MAP_LOCAL).then(function(r){if(!r.ok)throw new Error('local page map '+r.status);return r.json();}).then(accept)
        .catch(function(){return fetch(PAGE_MAP_URL).then(function(r){if(!r.ok)throw new Error('page map '+r.status);return r.json();}).then(accept);})
        .catch(function(){return null;});
    }).catch(function(){return null;});
  }

  /* هل المصحف محمّل على الجهاز؟ */
  function isDownloaded() {
    if (cache) return Promise.resolve(true);
    return idbGet('ayahs').then(function (v) { return !!(v && v.length); }).catch(function () { return false; });
  }

  /* تحميل من التخزين المحلي */
  function load() {
    if (cache) return Promise.resolve(cache);
    return idbGet('ayahs').then(function (v) {
      if (v && v.length) {
        index(v);
        return loadPageMap().then(function(){ return cache; });
      }
      // أول تشغيل: النسخة المرفقة داخل التطبيق (بدون إنترنت) ثم نحفظها في IndexedDB.
      // لا نعتبر المصحف جاهزًا قبل تثبيت خريطة الصفحات الدقيقة.
      return fetch(SOURCES[0]).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(normalize).then(function (ayahs) {
        idbSet('ayahs', ayahs).catch(function () {});
        index(ayahs);
        return loadPageMap().then(function(){ return cache; });
      });
    }).catch(function () { return null; });
  }

  /* التنزيل من الإنترنت — مرة واحدة فقط */
  function download(onProgress) {
    onProgress = onProgress || function () {};
    onProgress(3, 'جارٍ تجهيز خريطة صفحات المصحف…');
    return loadPageMap().then(function (m) {
      if (!m || m.length !== 604) throw new Error('تعذّر تجهيز خريطة صفحات المصحف');
      onProgress(8, 'جارٍ تحميل نص المصحف…');
      return fetchFirst(0);
    }).then(function (ayahs) {
      onProgress(85, 'جارٍ الحفظ على الجهاز…');
      return idbSet('ayahs', ayahs).then(function () {
        index(ayahs);
        applyPageMap(pageMap);
        onProgress(100, 'تم');
        return cache;
      });
    });
  }

  function fetchFirst(i) {
    if (i >= SOURCES.length) return Promise.reject(new Error('تعذّر الاتصال بأي مصدر'));
    return fetch(SOURCES[i]).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(normalize).catch(function () { return fetchFirst(i + 1); });
  }

  function stripLeadingBasmala(text) {
    if (!text) return text;
    return text.replace(/^\uFEFF?بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ\s+/, '').replace(/^\uFEFF?بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ\u00a0+/, '');
  }

  /* توحيد شكل البيانات من أي مصدر */
  function normalize(json) {
    var out = [];
    if (Array.isArray(json)) {
      json.forEach(function (a) {
        var s = Number(a.surah || a.chapter || a.s), n = Number(a.ayah || a.verse || a.a);
        if (!s || !n || !a.text_uthmani && !a.text) return;
        var text = a.text_uthmani || a.text;
        if (s !== 1 && s !== 9) text = stripLeadingBasmala(text);
        out.push({ s:s, a:n, p:Number(a.page)||pageOf(s,n), j:Number(a.juz)||0, t:text, sj:!!a.sajda });
      });
    } else     if (json && json.data && json.data.surahs) {           // alquran.cloud
      json.data.surahs.forEach(function (s) {
        s.ayahs.forEach(function (a) {
          out.push({ s: s.number, a: a.numberInSurah, p: a.page, j: a.juz, t: a.text, sj: !!a.sajda });
        });
      });
    } else if (json && json.quran) {                        // fawazahmed0
      json.quran.forEach(function (a) {
        out.push({ s: a.chapter, a: a.verse, p: pageOf(a.chapter, a.verse), j: 0, t: a.text, sj: false });
      });
    }
    if (!out.length) throw new Error('شكل بيانات غير معروف');
    estimatePages(out);
    return out;
  }

  /* تقدير أدق للصفحة: نوزّع آيات كل سورة على صفحاتها بحسب عدد الحروف (احتياطي لو خريطة الصفحات مش متاحة) */
  function estimatePages(out) {
    var meta = global.SURAH_META, bySurah = {};
    out.forEach(function (a) { (bySurah[a.s] || (bySurah[a.s] = [])).push(a); });
    Object.keys(bySurah).forEach(function (k) {
      var s = +k, list = bySurah[s], start = meta[s - 1][3];
      var end = s < 114 ? meta[s][3] : 604;
      if (end < start) end = start;
      var total = 0; list.forEach(function (a) { total += (a.t || '').length + 3; });
      var acc = 0, span = end - start + 1;
      list.forEach(function (a) {
        a.p = Math.min(604, start + Math.floor(acc / total * span));
        acc += (a.t || '').length + 3;
      });
    });
  }

  /* تقدير الصفحة من بيانات السور (يُستخدم فقط مع المصدر الاحتياطي) */
  function pageOf(surah, ayah) {
    var meta = global.SURAH_META;
    var start = meta[surah - 1][3], count = meta[surah - 1][2];
    var end = surah < 114 ? meta[surah][3] : 604;
    var span = Math.max(1, end - start + 1);
    return Math.min(604, start + Math.floor((ayah - 1) / count * span));
  }

  /* ---------- قراءة ---------- */
  function page(n) {
    if (!cache) return [];
    return (cache.pages[n] || []).map(function (i) { return cache.ayahs[i]; });
  }
  function surah(n) {
    if (!cache) return [];
    return (cache.surahs[n] || []).map(function (i) { return cache.ayahs[i]; });
  }
  function ayahRange(fromPage, toPage) {
    var out = [];
    for (var p = fromPage; p <= toPage; p++) out = out.concat(page(p));
    return out;
  }
  function firstAyahOfPage(n) {
    var l = page(n);
    return l.length ? l[0] : null;
  }
  function lastAyahOfPage(n) {
    var l = page(n);
    return l.length ? l[l.length - 1] : null;
  }
  function surahName(n) { return global.SURAH_META[n - 1][1]; }
  function surahStartPage(n) {
    if (cache && cache.surahs[n]) return cache.ayahs[cache.surahs[n][0]].p;
    return global.SURAH_META[n - 1][3];
  }
  function juzOfPage(n) {
    var a = firstAyahOfPage(n);
    if (a && a.j) return a.j;
    var jp = global.JUZ_PAGES, j = 1;
    for (var i = 0; i < jp.length; i++) if (n >= jp[i]) j = i + 1;
    return j;
  }
  function audioUrl(surahNo, ayahNo, reciter) {
    // رقم الآية المطلق مطلوب لهذا المصدر
    var abs = 0, meta = global.SURAH_META;
    for (var s = 1; s < surahNo; s++) abs += meta[s - 1][2];
    abs += ayahNo;
    return AUDIO_BASE + (reciter || 'ar.alafasy') + '/' + abs + '.mp3';
  }

  /* رابط مصدر التلاوة؛ getPlayableAudioUrl يحمّلها للكاش تلقائيًا لتعمل أوفلاين لاحقًا. */
  function ayahAudioUrl(surahNo, ayahNo, reciterKey) {
    var r = RECITERS[reciterKey] || RECITERS.yasser;
    var s = String(surahNo).padStart(3, '0');
    var a = String(ayahNo).padStart(3, '0');
    return AYAH_AUDIO_BASE + r.folder + '/' + s + a + '.mp3';
  }
  function reciters() { return RECITERS; }
  function reciterName(key) { return (RECITERS[key] || RECITERS.yasser).name; }

  /* تفسير آية — يُجلب مرة واحدة ثم يُخزَّن محليًا لباقي الاستخدام أوفلاين */
  function tafsirKey(surahNo, ayahNo) { return surahNo + ':' + ayahNo; }

  var tafsirPack = null;   // حزمة التفسير الميسّر كاملة (تتنزّل مرة واحدة) — بعدها التفسير يشتغل بدون نت

  function isOffline() {
    return isOfflineMode() || (typeof navigator !== 'undefined' && navigator.onLine === false);
  }
  /* fetch بمهلة — عشان الشبكة الضعيفة/واي فاي من غير إنترنت ما تسيبش «جارٍ التحميل…» معلّق */
  function fetchT(url, ms) {
    return new Promise(function (res, rej) {
      var done = false, ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
      var tm = setTimeout(function () { if (done) return; done = true; try { ctl && ctl.abort(); } catch (e) {} rej(new Error('timeout')); }, ms);
      fetch(url, ctl ? { signal: ctl.signal } : undefined).then(function (r) {
        if (done) return; done = true; clearTimeout(tm); res(r);
      }, function (e) { if (done) return; done = true; clearTimeout(tm); rej(e); });
    });
  }

  var tafsirPackKick = false;
  function fetchTafsir(surahNo, ayahNo) {
    var key = tafsirKey(surahNo, ayahNo);
    if (tafsirCache[key]) return Promise.resolve(tafsirCache[key]);
    if (tafsirPack && tafsirPack[key]) return Promise.resolve(tafsirPack[key]);
    return (tafsirPack ? Promise.resolve(tafsirPack) : idbGet('tafsir-pack-v1')).then(function (pk) {
      if (pk) { tafsirPack = pk; if (pk[key]) return pk[key]; }
      return idbGet('tafsir:' + key).then(function (saved) {
        if (saved) { tafsirCache[key] = saved; return saved; }
        if (isOffline()) return null;                      // من غير نت: مفيش حاجة تتحمّل — نرجع فورًا
        // الحزمة كاملة لسه مش على الجهاز: نزّلها في الخلفية مرة (بعدها كل التفسير أوفلاين)
        if (!pk && !tafsirPackKick) { tafsirPackKick = true; ensureTafsirPack().then(function (ok) { if (!ok) tafsirPackKick = false; }); }
        return tryTafsirEdition(0, surahNo, ayahNo).then(function (text) {
          if (text) { tafsirCache[key] = text; idbSet('tafsir:' + key, text).catch(function () {}); }
          return text;
        });
      });
    }).catch(function () { return null; });
  }
  /* هل حزمة التفسير الكاملة محمّلة على الجهاز؟ (عشان رسالة الخطأ تبقى واضحة) */
  function tafsirReady() { return tafsirPack ? Promise.resolve(true) : idbGet('tafsir-pack-v1').then(function (p) { if (p) tafsirPack = p; return !!p; }).catch(function () { return false; }); }

  function tryTafsirEdition(i, surahNo, ayahNo) {
    if (i >= TAFSIR_EDITIONS.length) return Promise.resolve(null);
    var url = 'https://api.alquran.cloud/v1/ayah/' + surahNo + ':' + ayahNo + '/' + TAFSIR_EDITIONS[i];
    return fetchT(url, 8000).then(function (r) {
      if (!r.ok) throw new Error('no tafsir');
      return r.json();
    }).then(function (j) {
      var t = j && j.data && j.data.text;
      if (!t) throw new Error('empty');
      return t;
    }).catch(function () { return tryTafsirEdition(i + 1, surahNo, ayahNo); });
  }

  /* ---------- كاش الصوت (تشغيل أوفلاين) ---------- */
  var AUDIO_CACHE = 'tasneem-audio-v1';
  var objUrls = [];
  function trackUrl(u) {
    objUrls.push(u);
    if (objUrls.length > 8) { try { URL.revokeObjectURL(objUrls.shift()); } catch (e) {} }
    return u;
  }
  function hasCaches() { return typeof caches !== 'undefined' && !!caches.open; }
  function isOfflineMode() {
    try { return !!(global.Store && global.Store.settings().offlineMode); } catch (e) { return false; }
  }
  function reciterFolder(key) { return (RECITERS[key] || RECITERS.yasser).folder; }

  /* ---- تخزين الصوت ----
     أندرويد: ملفات حقيقية في مجلد التطبيق (مش بتتمسح ومش بتخضع لحصة كاش المتصفح) — ملف لكل آية داخل مجلد كل قارئ،
     فتقدر تنزّل أي عدد من القرّاء وكلهم يفضلوا شغّالين. المتصفح/PWA: كاش الويب (tasneem-audio-v1). */
  function natFull() {
    var N = nat();
    return N && N.readAyahAudio && N.listAyahAudio ? N : null;
  }
  function b64ToBlob(b64) {
    var bin = atob(b64), n = bin.length, u8 = new Uint8Array(n);
    for (var i = 0; i < n; i++) u8[i] = bin.charCodeAt(i);
    return new Blob([u8], { type: 'audio/mpeg' });
  }
  function fileName(url) { return url.split('/').pop(); }
  function nativeNames(N, folder) {
    return N.listAyahAudio({ folder: folder }).then(function (r) {
      var have = {}; ((r && r.files) || []).forEach(function (f) { have[f] = 1; }); return have;
    }).catch(function () { return {}; });
  }

  /* رابط صالح للتشغيل: من ملفات الجهاز، ثم الكاش، وإلا من الشبكة (إلا في وضع الأوفلاين) */
  function getPlayableAudioUrl(surahNo, ayahNo, reciterKey) {
    var url = ayahAudioUrl(surahNo, ayahNo, reciterKey);
    function fromNative() {
      var N = natFull(); if (!N) return Promise.resolve(null);
      return N.readAyahAudio({ folder: reciterFolder(reciterKey), name: fileName(url) }).then(function (r) {
        return r && r.data ? trackUrl(URL.createObjectURL(b64ToBlob(r.data))) : null;
      }).catch(function () { return null; });
    }
    function fromNet() {
      if (isOfflineMode()) return Promise.reject(new Error('offline_audio_not_cached'));
      return fetch(url, {mode:'cors'}).then(function(r){
        if(!r.ok) throw new Error('HTTP '+r.status);
        if(hasCaches()) return caches.open(AUDIO_CACHE).then(function(c){ return c.put(url,r.clone()).catch(function(){}).then(function(){ return r.blob(); }); });
        return r.blob();
      }).then(function(b){ return trackUrl(URL.createObjectURL(b)); });
    }
    function fromCache() {
      if (!hasCaches()) return fromNet();
      return caches.open(AUDIO_CACHE).then(function (c) { return c.match(url, { ignoreVary: true }); }).then(function (hit) {
        if (hit) return hit.blob().then(function (b) { return trackUrl(URL.createObjectURL(b)); });
        return fromNet();
      });
    }
    return fromNative().then(function (u) { return u || fromCache(); });
  }

  function prefetchAyahs(list, reciterKey) {
    if (!hasCaches() || isOfflineMode() || !list || !list.length) return Promise.resolve();
    return caches.open(AUDIO_CACHE).then(function(c){
      var jobs=list.map(function(it){var u=ayahAudioUrl(it.s,it.a,reciterKey);return c.match(u,{ignoreVary:true}).then(function(hit){if(hit)return;return fetch(u,{mode:'cors'}).then(function(r){if(r.ok)return c.put(u,r);});}).catch(function(){});});
      return Promise.all(jobs);
    });
  }

  /* كام آية محفوظة للقارئ ده (ملفات الجهاز + الكاش، من غير تكرار) */
  function audioCacheInfo(reciterKey) {
    var folder = reciterFolder(reciterKey), N = natFull(), names = {};
    var nP = N ? nativeNames(N, folder).then(function (h) { Object.keys(h).forEach(function (k) { names[k] = 1; }); }) : Promise.resolve();
    var cP = !hasCaches() ? Promise.resolve() : caches.open(AUDIO_CACHE).then(function (c) { return c.keys(); }).then(function (ks) {
      ks.forEach(function (r) { if (r.url.indexOf('/' + folder + '/') > -1) names[fileName(r.url)] = 1; });
    }).catch(function () {});
    return Promise.all([nP, cP]).then(function () { return { count: Object.keys(names).length }; });
  }

  function ensurePersistentStorage() {
    try {
      if (navigator.storage && navigator.storage.persist) {
        /* على بعض أجهزة أندرويد الوعد ده بيعلّق من غير ما يرجع — ما نستناهوش أكتر من ثانيتين */
        return Promise.race([
          navigator.storage.persist().catch(function(){return false;}),
          new Promise(function (r) { setTimeout(function () { r(false); }, 2000); })
        ]);
      }
    } catch (e) {}
    return Promise.resolve(false);
  }

  /* تنزيل قائمة آيات — 4 طلبات متوازية، يتخطى الموجود، وبيعيد المحاولة للفاشل مرة.
     تنزيلات نفس القارئ بتتسلسل (مش بتتداخل)، وقرّاء مختلفين مستقلين عن بعض. */
  var dlChain = {};
  function downloadAyahs(list, reciterKey, onProgress) {
    var folder = reciterFolder(reciterKey);
    var p = (dlChain[folder] || Promise.resolve()).catch(function () {}).then(function () {
      return runDownload(list, reciterKey, onProgress || function () {});
    });
    dlChain[folder] = p;
    return p;
  }
  function runDownload(list, reciterKey, onProgress) {
    var N = natFull();
    if (!N && !hasCaches()) return Promise.reject(new Error('التخزين المحلي غير متاح'));
    var folder = reciterFolder(reciterKey);
    return Promise.all([
      N ? nativeNames(N, folder) : Promise.resolve({}),
      hasCaches() ? caches.open(AUDIO_CACHE) : Promise.resolve(null)
    ]).then(function (x) {
      var have = x[0], cache = x[1], total = list.length, done = 0, fatal = null, lastErr = '';

      function saveOne(it) {
        var url = ayahAudioUrl(it.s, it.a, reciterKey), name = fileName(url);
        if (N) {
          if (have[name]) return Promise.resolve();
          var cached = false;
          var fromCache = cache ? cache.match(url, { ignoreVary: true }) : Promise.resolve(null);
          return fromCache.then(function (hit) {
            if (hit) { cached = true; return hit.blob(); }
            return fetch(url, { mode: 'cors' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); });
          }).then(function (b) {
            if (!b || b.size < 1000) throw new Error('bad file');
            return blobToB64(b);
          }).then(function (d) {
            return N.saveAyahAudio({ folder: folder, name: name, data: d });
          }).then(function () {
            have[name] = 1;
            if (cached && cache) return cache.delete(url).catch(function () {});   // نقلناها لملفات الجهاز — نفضّي الكاش
          });
        }
        return cache.match(url, { ignoreVary: true }).then(function (hit) {
          if (hit) return;
          return fetch(url, { mode: 'cors' }).then(function (r) {
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return cache.put(url, r);
          });
        });
      }
      function isFatal(e) {
        var m = String(e && (e.message || e.name || e)).toLowerCase();
        return !!(e && e.name === 'QuotaExceededError') || /enospc|no space|quota/.test(m);
      }
      function pass(items, par, step) {
        var idx = 0, failed = [];
        function worker() {
          if (fatal || idx >= items.length) return Promise.resolve();
          var it = items[idx++];
          return saveOne(it).catch(function (e) {
            if (isFatal(e)) fatal = new Error('المساحة ممتلئة على الجهاز'); else { lastErr = String((e && (e.message || e.name)) || e); failed.push(it); }
          }).then(function () { step(); return worker(); });
        }
        var ws = []; for (var i = 0; i < par; i++) ws.push(worker());
        return Promise.all(ws).then(function () { return failed; });
      }

      return pass(list, 4, function () { done++; onProgress(Math.round(done / total * 100), 'تم ' + done + ' / ' + total); })
        .then(function (failed) {
          if (fatal || !failed.length) return failed;
          onProgress(100, 'إعادة محاولة ' + failed.length + ' آية…');
          return new Promise(function (r) { setTimeout(r, 1500); }).then(function () { return pass(failed, 2, function () {}); });
        }).then(function (failed) {
          if (fatal) { fatal.fatal = true; throw fatal; }
          if (total && failed.length === total) throw new Error('تعذّر التنزيل — تأكد من الإنترنت' + (lastErr ? ' (' + lastErr + ')' : ''));
          return { failed: failed.length, total: total };
        });
    });
  }
  function downloadReciter(reciterKey, onProgress) {
    if (!cache) return Promise.reject(new Error('نزّل المصحف أولًا'));
    try { (onProgress || function () {})(0, 'جاري التجهيز…'); } catch (e) {}
    return ensurePersistentStorage().then(function(){
      return downloadAyahs(cache.ayahs.map(function (a) { return { s: a.s, a: a.a }; }), reciterKey, onProgress);
    });
  }
  function downloadSurah(n, reciterKey, onProgress) {
    return downloadAyahs(surah(n).map(function (a) { return { s: a.s, a: a.a }; }), reciterKey, onProgress);
  }
  function clearAudio(reciterKey) {
    var folder = reciterFolder(reciterKey), N = nat();
    var nP = N && N.deleteAyahAudio ? N.deleteAyahAudio({ folder: folder }).catch(function () {}) : Promise.resolve();
    var cP = !hasCaches() ? Promise.resolve() : caches.open(AUDIO_CACHE).then(function (c) {
      return c.keys().then(function (ks) {
        return Promise.all(ks.filter(function (r) { return r.url.indexOf('/' + folder + '/') > -1; })
          .map(function (r) { return c.delete(r); }));
      });
    });
    return Promise.all([nP, cP]);
  }

  /* ---------- نسخة محلية للأندرويد: الصوت والتفسير ملفات على الجهاز عشان كارت الآية فوق الشاشة يشتغل أوفلاين ---------- */
  function nat() {
    try { var C = global.Capacitor; var T = C && C.Plugins && C.Plugins.Tasneem; return T && T.saveAyahAudio ? T : null; } catch (e) { return null; }
  }
  function blobToB64(b) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () { var s = String(fr.result); res(s.slice(s.indexOf(',') + 1)); };
      fr.onerror = function () { rej(fr.error); };
      fr.readAsDataURL(b);
    });
  }
  var syncingAudio = {};
  /* بينسخ آيات القارئ المحمّلة (من كاش التطبيق) لملفات يقدر الكارت يشغّلها بدون نت — بينسخ الناقص بس */
  function syncNativeAudio(reciterKey, onProgress) {
    var N = nat(); if (!N || !hasCaches()) return Promise.resolve({ copied: 0 });
    var folder = reciterFolder(reciterKey);
    if (syncingAudio[folder]) return syncingAudio[folder];
    var p = N.listAyahAudio({ folder: folder }).then(function (r) {
      var have = {}; ((r && r.files) || []).forEach(function (f) { have[f] = 1; });
      return caches.open(AUDIO_CACHE).then(function (c) {
        return c.keys().then(function (ks) {
          var todo = ks.filter(function (rq) { return rq.url.indexOf('/' + folder + '/') > -1; })
            .map(function (rq) { return { rq: rq, name: rq.url.split('/').pop() }; })
            .filter(function (x) { return /^\d{6}\.mp3$/.test(x.name) && !have[x.name]; });
          var i = 0, done = 0;
          function worker() {
            if (i >= todo.length) return Promise.resolve();
            var it = todo[i++];
            return c.match(it.rq).then(function (hit) { return hit ? hit.blob() : null; })
              .then(function (b) { return b && b.size > 1000 ? blobToB64(b) : null; })
              .then(function (d) { return d ? N.saveAyahAudio({ folder: folder, name: it.name, data: d }) : null; })
              .catch(function () {})
              .then(function () { done++; if (onProgress && done % 25 === 0) onProgress(done, todo.length); return worker(); });
          }
          return Promise.all([worker(), worker()]).then(function () { return { copied: todo.length }; });
        });
      });
    }).catch(function () { return { copied: 0 }; }).then(function (r) { delete syncingAudio[folder]; return r; });
    syncingAudio[folder] = p; return p;
  }

  function packFromApi(j) {
    var ss = j && j.data && j.data.surahs; if (!ss) return null;
    var m = {};
    ss.forEach(function (s) { (s.ayahs || []).forEach(function (a) { if (a && a.text) m[s.number + ':' + a.numberInSurah] = a.text; }); });
    return Object.keys(m).length > 6000 ? m : null;
  }
  function pushPackToNative(m) {
    var N = nat(); if (!N || !N.saveTafsirPart) return Promise.resolve();
    var keys = Object.keys(m), per = 1100, parts = Math.ceil(keys.length / per), p = Promise.resolve();
    function send(i) {
      var o = {}; keys.slice(i * per, (i + 1) * per).forEach(function (k) { o[k] = m[k]; });
      return N.saveTafsirPart({ idx: i, json: JSON.stringify(o) });
    }
    for (var i = 0; i < parts; i++) (function (i) { p = p.then(function () { return send(i); }); })(i);
    return p;
  }
  /* بينزّل التفسير الميسّر كله مرة واحدة (حوالي ٢ ميجا) ويخزّنه في التطبيق وعلى الجهاز — بعدها بدون نت */
  function ensureTafsirPack() {
    return idbGet('tafsir-pack-v1').then(function (saved) {
      var N = nat();
      var needNative = (N && N.tafsirStatus) ? N.tafsirStatus().then(function (r) { return !r || r.parts < 1; }).catch(function () { return false; }) : Promise.resolve(false);
      if (saved) {
        tafsirPack = saved;
        return needNative.then(function (need) { return need ? pushPackToNative(saved) : null; }).then(function () { return true; });
      }
      if (isOffline()) return false;
      return fetchT('https://api.alquran.cloud/v1/quran/ar.muyassar', 90000).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(function (j) {
        var m = packFromApi(j); if (!m) throw new Error('bad tafsir pack');
        tafsirPack = m;
        return idbSet('tafsir-pack-v1', m).catch(function () {}).then(function () { return pushPackToNative(m); }).then(function () { return true; });
      });
    }).catch(function () { return false; });
  }

  function clear() {
    cache = null; pageMap = null;
    return idbSet('ayahs', null).then(function(){ return idbSet('page-map', null); });
  }

  function ayahAt(i) {
    if (!cache || !cache.ayahs.length) return null;
    var n = ((i % cache.ayahs.length) + cache.ayahs.length) % cache.ayahs.length;
    return cache.ayahs[n];
  }

  global.Quran = {
    isDownloaded: isDownloaded, load: load, download: download,
    page: page, surah: surah, ayahRange: ayahRange,
    firstAyahOfPage: firstAyahOfPage, lastAyahOfPage: lastAyahOfPage,
    surahName: surahName, surahStartPage: surahStartPage, juzOfPage: juzOfPage,
    audioUrl: audioUrl, clear: clear,
    ayahAudioUrl: ayahAudioUrl, reciters: reciters, reciterName: reciterName,
    fetchTafsir: fetchTafsir, ayahAt: ayahAt,
    getPlayableAudioUrl: getPlayableAudioUrl, prefetchAyahs: prefetchAyahs, audioCacheInfo: audioCacheInfo, loadPageMap: loadPageMap,
    downloadAyahs: downloadAyahs, downloadReciter: downloadReciter, downloadSurah: downloadSurah,
    clearAudio: clearAudio, syncNativeAudio: syncNativeAudio, ensureTafsirPack: ensureTafsirPack, tafsirReady: tafsirReady, isOffline: isOffline,
    get TOTAL_AYAHS() { return cache ? cache.ayahs.length : 6236; },
    ready: function () { return !!cache; }
  };
})(window);
