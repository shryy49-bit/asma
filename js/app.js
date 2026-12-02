/* =========================================================
   ورد — منطق التطبيق
   ========================================================= */
(function () {
  'use strict';

  /* ---------------- صوت واحد في الوقت: أي تشغيل جديد يوقف أي صوت تاني شغّال ---------------- */
  (function () {
    var proto = window.HTMLMediaElement && HTMLMediaElement.prototype;
    if (!proto || proto.__wirdExclusive) return;
    proto.__wirdExclusive = true;
    var origPlay = proto.play, live = [];
    proto.play = function () {
      var me = this;
      live = live.filter(function (el) { return el && el !== me; });
      document.querySelectorAll('audio,video').forEach(function (el) { if (live.indexOf(el) < 0 && el !== me) live.push(el); });
      live.forEach(function (el) {
        try {
          if (!el.paused && !el.ended) { el.pause(); if (typeof el.__onForcedPause === 'function') el.__onForcedPause(); }
        } catch (e) {}
      });
      if (live.indexOf(me) < 0) live.push(me);
      return origPlay.apply(me, arguments);
    };
  })();

  /* ---------------- أدوات ---------------- */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  var toastT;

  /* ---------- روابط التطبيق للمشاركة ---------- */
  var PLAY_PKG = 'com.mahmoudsherif.wird';
  function shareLinkText() {
    var lines = [];
    lines.push('Google Play: https://play.google.com/store/apps/details?id=' + PLAY_PKG);
    if (window.WIRD_REPO) lines.push('GitHub: https://github.com/' + window.WIRD_REPO + '/releases/latest');
    return lines.join('\n');
  }
  function shareAppText(text) {
    var CAPSh = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Share;
    if (CAPSh && CAPSh.share) {
      CAPSh.share({ title: T('نور القرآن', 'Noor Al-Quran'), text: text, dialogTitle: T('مشاركة نور القرآن', 'Share Noor Al-Quran') }).catch(function () {});
    } else if (navigator.share) {
      navigator.share({ title: T('نور القرآن', 'Noor Al-Quran'), text: text }).catch(function () {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(function () { toast('تم نسخ رسالة المشاركة'); }).catch(function () {});
    }
  }

  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }
  function sheet(html) {
    $('#sheet-in').innerHTML = html;
    $('#sheet').classList.add('open');
  }
  function closeSheet() { $('#sheet').classList.remove('open'); }

  /* إعدادات التحكم بالصوت (سرعة / تكرار / فاصل) — من شاشة PLUS */
  function audioPro() {
    var p = (Store.raw().audioPro) || {};
    return { speed: +p.speed || 1, repeats: Math.max(1, +p.repeats || 1), gap: Math.max(0, +p.gap || 0) };
  }
  function audioFail(e) {
    toast(e && e.message === 'offline'
      ? 'وضع الأوفلاين مفعّل — نزّل صوت القارئ أولًا من ✨ PLUS'
      : 'تعذّر تشغيل الصوت — تأكد من الإنترنت');
  }
  function applyAyahFont() {
    document.documentElement.style.setProperty('--ayah-fs', (Store.settings().quranFontSize || 24) + 'px');
  }
  /* وقت تذكير الورد (من PLUS) — الافتراضي 9:00 */
  function wirdHM() {
    var m = /^(\d{1,2}):(\d{2})$/.exec(Store.settings().smartReminder || '');
    return m ? [Math.min(23, +m[1]), Math.min(59, +m[2])] : [9, 0];
  }

  /* تذكيرات العبادات: وقت قابل للتعديل (HH:MM) */
  function remTime(key, def) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(Store.settings()[key] || '');
    return m ? [Math.min(23, +m[1]), Math.min(59, +m[2])] : def.split(':').map(Number);
  }
  function remRow(ic, label, enKey, tmKey, def) {
    var st = Store.settings();
    return '<div class="item"><span class="ic">' + ic + '</span><span class="lb">' + label + '</span>' +
      '<input type="time" data-action="set-rem-time" data-key="' + tmKey + '" value="' + (st[tmKey] || def) + '">' +
      '<button class="switch' + (st[enKey] ? ' on' : '') + '" data-action="toggle-setting" data-key="' + enKey + '"><i></i></button></div>';
  }
  function remindersSection(st) {
    return '<div class="section-title">تذكيرات العبادات</div><div class="list">' +
      remRow('📗', 'سورة الكهف (كل جمعة)', 'remKahf', 'remKahfTime', '08:00') +
      remRow('📘', 'سورة الملك (كل يوم)', 'remMulk', 'remMulkTime', '21:00') +
      remRow('🌙', 'قيام الليل (كل يوم)', 'remQiyam', 'remQiyamTime', '22:00') +
      remRow('📖', 'ورد اليوم من القرآن', 'wirdReminder', 'smartReminder', '09:00') +
      remRow('🌅', 'أذكار الصباح', 'remMorning', 'remMorningTime', '06:00') +
      remRow('🌇', 'أذكار المساء', 'remEvening', 'remEveningTime', '16:30') +
      '<div class="item"><span class="ic">🧠</span><span class="lb">إشعار اختبار الحفظ بعد كل صلاة</span>' +
      '<button class="switch' + (st.hifzPrayerNotif !== false ? ' on' : '') + '" data-action="toggle-setting" data-key="hifzPrayerNotif"><i></i></button></div>' +
      '</div>';
  }

  var khatmaSetupMode = 'days';
  function openKhatmaSetup(keepMode) {
    if (!keepMode) khatmaSetupMode = 'days';
    var k = Store.khatma();
    var days = Math.ceil(604 / (k.pagesPerDay || 20));
    var juzPerDay = Math.round((k.pagesPerDay || 20) / (604 / 30) * 2) / 2;   // أقرب نصف جزء
    var startOptions = '<option value="start">بداية المصحف</option>' +
      Array.from({ length: 30 }, function (_, i) {
        return '<option value="' + (i + 1) + '">الجزء ' + (i + 1) + '</option>';
      }).join('');
    var juzOptions = [0.5, 1, 1.5, 2, 3, 4, 5, 6, 7.5, 10, 15, 20, 30];

    sheet(
      '<h3 style="margin:0 0 6px">ختمة جديدة</h3>' +
      '<div class="muted" style="margin-bottom:16px">حدّد إما مدة الختمة أو مقدار الورد اليومي بالأجزاء</div>' +
      '<div class="chips" style="margin-bottom:14px">' +
        '<button class="chip' + (khatmaSetupMode === 'days' ? ' on' : '') + '" data-action="khatma-mode" data-m="days">حسب المدة</button>' +
        '<button class="chip' + (khatmaSetupMode === 'juz' ? ' on' : '') + '" data-action="khatma-mode" data-m="juz">حسب الورد اليومي</button>' +
      '</div>' +
      (khatmaSetupMode === 'days'
        ? '<div class="item" style="padding:12px 4px"><span class="lb">مدة الختمة</span>' +
          '<input id="khatma-days" type="number" min="1" max="365" value="' + days + '" style="width:90px;text-align:center;background:rgba(11,33,27,.05);border:1px solid rgba(11,33,27,.12);border-radius:10px;padding:8px">' +
          '<span class="muted">يوم</span></div>'
        : '<div class="item" style="padding:12px 4px"><span class="lb">كمية الورد</span>' +
          '<select id="khatma-perday">' + juzOptions.map(function (n) {
            return '<option value="' + n + '"' + (juzPerDay === n ? ' selected' : '') + '>' +
              (n < 1 ? 'نصف جزء' : n + ' ' + (n === 1 ? 'جزء' : 'أجزاء')) + '</option>';
          }).join('') + '</select></div>') +
      '<div class="item" style="padding:12px 4px"><span class="lb">البدء من</span>' +
        '<select id="khatma-start">' + startOptions + '</select></div>' +
      '<button class="btn btn-gold" style="width:100%;margin-top:16px" data-action="confirm-khatma">الاستمرار</button>'
    );
  }

  function vibrate(ms) { if (navigator.vibrate) try { navigator.vibrate(ms || 12); } catch (e) {} }

  var CAP = window.Capacitor && window.Capacitor.Plugins ? window.Capacitor.Plugins : null;

  /* ---------------- التاريخ الهجري ---------------- */
  var HIJRI_MONTHS = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة',
    'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
  var AR_DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس',
    'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  function gregToJD(y, m, d) {
    if (m < 3) { y -= 1; m += 12; }
    var a = Math.floor(y / 100), b = 2 - a + Math.floor(a / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + b - 1524;
  }
  function toHijri(date, offset) {
    if (offset === undefined) offset = (Store.settings().hijriOffset || 0);
    // الأدق: تقويم أم القرى عبر Intl (مدعوم في أندرويد الحديث)
    try {
      var dd = new Date(date.getTime());
      dd.setDate(dd.getDate() + offset);
      var f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura',
        { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });
      var parts = {}, utc = new Date(Date.UTC(dd.getFullYear(), dd.getMonth(), dd.getDate(), 12));
      f.formatToParts(utc).forEach(function (x) { parts[x.type] = x.value; });
      if (parts.day && parts.month && parts.year) {
        var mn = parseInt(parts.month, 10);
        return { y: +parts.year, m: mn, d: +parts.day,
                 text: parseInt(parts.day, 10) + ' ' + HIJRI_MONTHS[mn - 1] + ' ' + parseInt(parts.year, 10) + 'هـ' };
      }
    } catch (e) { /* نكمّل بالحساب الجدولي */ }
    var jd = gregToJD(date.getFullYear(), date.getMonth() + 1, date.getDate()) + (offset || 0);
    var l = jd - 1948440 + 10632;
    var n = Math.floor((l - 1) / 10631);
    l = l - 10631 * n + 354;
    var j = (Math.floor((10985 - l) / 5316)) * (Math.floor((50 * l) / 17719)) +
            (Math.floor(l / 5670)) * (Math.floor((43 * l) / 15238));
    l = l - (Math.floor((30 - j) / 15)) * (Math.floor((17719 * j) / 50)) -
            (Math.floor(j / 16)) * (Math.floor((15238 * j) / 43)) + 29;
    var mm = Math.floor((24 * l) / 709);
    var dd = l - Math.floor((709 * mm) / 24);
    var yy = 30 * n + j - 30;
    return { y: yy, m: mm, d: dd, text: dd + ' ' + HIJRI_MONTHS[mm - 1] + ' ' + yy + 'هـ' };
  }
  function gregText(d) {
    return AR_DAYS[d.getDay()] + '، ' + d.getDate() + ' ' + AR_MONTHS[d.getMonth()];
  }

  /* ---------------- مدن جاهزة (للعمل بدون تحديد موقع) ---------------- */
  var CITIES = [
    ['القاهرة', 30.0444, 31.2357, 'egypt'], ['الجيزة', 30.0131, 31.2089, 'egypt'],
    ['الإسكندرية', 31.2001, 29.9187, 'egypt'], ['المنصورة', 31.0409, 31.3785, 'egypt'],
    ['طنطا', 30.7865, 31.0004, 'egypt'], ['أسيوط', 27.1783, 31.1859, 'egypt'],
    ['سوهاج', 26.5591, 31.6957, 'egypt'], ['أسوان', 24.0889, 32.8998, 'egypt'],
    ['بورسعيد', 31.2653, 32.3019, 'egypt'], ['الزقازيق', 30.5877, 31.5020, 'egypt'],
    ['مكة المكرمة', 21.4225, 39.8262, 'makkah'], ['المدينة المنورة', 24.4686, 39.6142, 'makkah'],
    ['الرياض', 24.7136, 46.6753, 'makkah'], ['جدة', 21.4858, 39.1925, 'makkah'],
    ['دبي', 25.2048, 55.2708, 'dubai'], ['الدوحة', 25.2854, 51.5310, 'qatar'],
    ['الكويت', 29.3759, 47.9774, 'kuwait'], ['المنامة', 26.2285, 50.5860, 'kuwait'],
    ['عمّان', 31.9454, 35.9284, 'muslimWorld'], ['بيروت', 33.8938, 35.5018, 'muslimWorld'],
    ['دمشق', 33.5138, 36.2765, 'muslimWorld'], ['بغداد', 33.3152, 44.3661, 'karachi'],
    ['الخرطوم', 15.5007, 32.5599, 'egypt'], ['تونس', 36.8065, 10.1815, 'muslimWorld'],
    ['الجزائر', 36.7538, 3.0588, 'muslimWorld'], ['الرباط', 34.0209, -6.8416, 'muslimWorld'],
    ['طرابلس', 32.8872, 13.1913, 'muslimWorld'], ['إسطنبول', 41.0082, 28.9784, 'turkey'],
    ['لندن', 51.5074, -0.1278, 'isna'], ['باريس', 48.8566, 2.3522, 'muslimWorld'],
    ['برلين', 52.5200, 13.4050, 'muslimWorld'], ['نيويورك', 40.7128, -74.0060, 'isna']
  ];

  /* ---------------- الحالة ---------------- */
  var S = Store.load();
  var todayTimes = null, tickTimer = null, activeTab = 'wird';
  var PRAYERS = [
    { k: 'fajr', n: 'الفجر' }, { k: 'sunrise', n: 'الشروق', noAdhan: true },
    { k: 'dhuhr', n: 'الظهر' }, { k: 'asr', n: 'العصر' },
    { k: 'maghrib', n: 'المغرب' }, { k: 'isha', n: 'العشاء' }
  ];

  function fmt(d) {
    if (!d) return '--:--';
    var h = d.getHours(), m = d.getMinutes();
    var ap = h < 12 ? 'ص' : 'م';
    var hh = h % 12; if (hh === 0) hh = 12;
    return pad(hh) + ':' + pad(m) + ' ' + ap;
  }

  function computeTimes(date) {
    var st = Store.settings();
    if (st.lat === null) return null;
    return PrayerTimes.calculate({
      lat: st.lat, lng: st.lng, date: date || new Date(),
      method: st.method, asr: st.asr, adjust: st.adjust
    });
  }

  function nextPrayer() {
    if (!todayTimes) return null;
    var now = new Date();
    for (var i = 0; i < PRAYERS.length; i++) {
      var p = PRAYERS[i], t = todayTimes[p.k];
      if (t && t > now) return { key: p.k, name: p.n, at: t };
    }
    var tm = computeTimes(new Date(Date.now() + 86400000));
    return tm ? { key: 'fajr', name: 'الفجر', at: tm.fajr } : null;
  }

  function currentPrayer() {
    if (!todayTimes) return null;
    var now = new Date(), cur = null;
    PRAYERS.forEach(function (p) { if (todayTimes[p.k] && todayTimes[p.k] <= now) cur = p.k; });
    return cur;
  }

  /* =========================================================
     شاشة: ورد اليوم
     ========================================================= */
  /* حالة الاستماع والتفسير (مؤشر الآية نفسه محفوظ في Store عشان يفضل موجود بعد إغلاق التطبيق) */
  var wirdTafsirOpen = false;
  var ayahAudioEl = null;
  var ayahAudioPlaying = null; // 'wird-<s>-<a>' لتمييز الزر الشغّال

  function wirdPageAyahs(page) {
    return Quran.ready() ? Quran.page(page) : [];
  }

  function renderWird() {
    var k = Store.khatma(), ks = Store.khatmaStats();
    var st = Store.settings();
    var from = k.currentPage, to = Store.wirdEnd(k);
    var now = new Date();

    var cardPage = Store.wirdCardPage(k);
    var pageAyahs = wirdPageAyahs(cardPage);
    var wirdAyahIdx = Store.wirdAyahIdx(cardPage);
    if (wirdAyahIdx >= pageAyahs.length) wirdAyahIdx = 0;
    var cur = pageAyahs[wirdAyahIdx] || null;

    var bars = '';
    for (var j = 1; j <= 30; j++) {
      var startPage = JUZ_PAGES[j - 1], endPage = j < 30 ? JUZ_PAGES[j] - 1 : 604;
      var cls = from > endPage ? 'done' : (from > startPage ? 'partial' : '');
      bars += '<i class="' + cls + '"></i>';
    }

    var cs = Store.quranCharStats();
    var reciterKey = st.reciter || 'yasser';
    var reciters = Quran.reciters ? Quran.reciters() : {};

    $('#s-wird').innerHTML =
      '<div class="topbar"><div><h1>ورد اليوم</h1>' +
        '<div class="sub">' + gregText(now) + ' • ' + toHijri(now).text + '</div></div>' +
        '<div class="acts"><button class="iconbtn" data-action="open-settings">⚙</button>' +
          (window.WirdAccount ? window.WirdAccount.headerButton() : '') + '</div></div>' +
      '<div class="wrap">' +
        (cur ? renderAyahCard(cur, reciterKey, reciters) :
          '<div class="empty">📥 المصحف لسه مش متحمّل على الجهاز.<br>' +
          '<button class="btn btn-primary" style="margin-top:14px" data-action="download-quran">نزّل المصحف الآن</button></div>') +
        '<div class="btnrow" style="margin-top:14px">' +
          '<button class="btn btn-primary" data-action="read-wird">اقرأ الورد</button>' +
          '<button class="btn btn-gold" data-action="finish-wird">أتممت القراءة</button>' +
        '</div>' +
        resumeButton() +
        (window.WirdExtras ? window.WirdExtras.homeTiles() : '') +
        (ks.behindBy > 0 ? '<div class="late">⚠ أنت متأخر عن ختمتك بـ ' + ks.behindBy + ' ' +
          (ks.behindBy === 1 ? 'ورد' : 'أوراد') + '</div>' : '') +
        '<div class="foredge">' +
          '<div class="foredge-head"><span class="lbl">الختمة الحالية</span>' +
            '<span class="val">' + ks.progress + '٪ • بقي ' + ks.remainingWirds + ' ورد</span></div>' +
          '<div class="foredge-bars">' + bars + '</div>' +
          '<div class="foredge-cap"><span>الجزء ٣٠</span><span>ختمات مكتملة: ' + ks.completed + '</span><span>الجزء ١</span></div>' +
        '</div>' +
        '<div class="lbl-onbg" style="font-size:12px;color:var(--muted);margin-top:18px">عدد الأحرف التي قرأتها</div>' +
        '<div class="stats">' +
          statCard('اليوم', cs.today.toLocaleString('en-US')) +
          statCard('هذا الأسبوع', cs.week.toLocaleString('en-US')) +
          statCard('هذا الشهر', cs.month.toLocaleString('en-US')) +
          statCard('منذ استخدام البرنامج', cs.total.toLocaleString('en-US')) +
        '</div>' +
      '</div>' + duaStrip();

    if (cur && wirdTafsirOpen) loadTafsirInto('#ayah-tafsir-box', cur.s, cur.a);
  }

  function resumeButton() {
    var lp = Store.lastPage();
    if (!lp || !Quran.ready()) return '';
    var a = Quran.firstAyahOfPage(lp);
    return '<button class="btn btn-ghost resume-btn" data-action="resume-read">📖 كمّل من حيث وقفت — صفحة ' + lp +
      (a ? ' — ' + esc(Quran.surahName(a.s)) + ' • آية ' + a.a : '') + '</button>';
  }

  /* زرار «اختبر حفظك» في أعلى الفهرس — بيفتح نفس شاشة اختبار الحفظ اللي في المزايا */
  function hifzButton() {
    return '<button class="btn btn-ghost resume-btn" data-action="open-hifz">📝 اختبر حفظك</button>';
  }

  function renderAyahCard(a, reciterKey, reciters) {
    var playKey = 'wird-' + a.s + '-' + a.a;
    var isPlaying = ayahAudioPlaying === playKey;
    var chips = Object.keys(reciters).map(function (k) {
      return '<button class="reciter-chip' + (k === reciterKey ? ' on' : '') +
        '" data-action="set-reciter" data-r="' + k + '">' + esc(reciters[k].name) + '</button>';
    }).join('');

    return '<div class="ayah-card">' +
      '<div class="ayah-top"><span class="badge">الجزء ' + (a.j || Quran.juzOfPage(a.p)) + '</span>' +
        '<span>' + esc(Quran.surahName(a.s)) + ' — آية ' + a.a + '</span></div>' +
      '<div class="ayah-txt">' + esc(stripBasmala(a.t)) + '</div>' +
      '<div class="ayah-loc">صفحة ' + a.p + ' من 604</div>' +
      '<div class="ayah-acts">' +
        '<button class="playbtn' + (isPlaying ? ' playing' : '') + '" data-action="play-ayah" data-s="' + a.s + '" data-a="' + a.a + '">' +
          (isPlaying ? '⏹' : '▶') + '</button>' +
        '<div class="ayah-nav">' +
          '<button data-action="ayah-prev">الآية السابقة</button>' +
          '<button data-action="ayah-next">الآية التالية</button>' +
        '</div>' +
        '<button class="iconbtn" data-x="j-add" data-s="' + a.s + '" data-a="' + a.a + '" title="سجّلها في مذكراتي" style="background:rgba(11,33,27,.06)">📔</button>' +
        '<button class="iconbtn" data-x="share-ayah" data-s="' + a.s + '" data-a="' + a.a + '" title="بطاقة للمشاركة" style="background:rgba(11,33,27,.06)">🖼</button>' +
        '<button class="iconbtn" data-action="toggle-tafsir" style="background:rgba(11,33,27,.06)">📖</button>' +
      '</div>' +
      '<div class="reciter-row">' + chips + '</div>' +
      (wirdTafsirOpen ?
        '<div class="ayah-tafsir" id="ayah-tafsir-box"><span class="lbl">التفسير الميسّر</span>جارٍ التحميل…</div>'
        : '') +
    '</div>';
  }

  function tafsirMissingMsg() {
    return 'التفسير لسه مش متحمّل على الجهاز — افتح التطبيق مرة واحدة وأنت متصل بالإنترنت وهينزل لوحده، وبعدها يشتغل بدون نت.';
  }
  function loadTafsirInto(sel, s, a) {
    if (!Quran.fetchTafsir) return;
    var guard = new Promise(function (res) { setTimeout(function () { res(null); }, 12000); });
    Promise.race([Quran.fetchTafsir(s, a), guard]).then(function (text) {
      var box = $(sel);
      if (!box) return; // المستخدم غيّر الشاشة
      box.innerHTML = '<span class="lbl">التفسير الميسّر</span>' + (text ? esc(text) : tafsirMissingMsg());
    });
  }

  function stopAyahAudio() {
    if (ayahAudioEl) { try { ayahAudioEl.pause(); } catch (e) {} }
    ayahAudioPlaying = null;
  }
  window.WirdStopAudio = function () { try { stopAyahAudio(); } catch (e) {} try { stopPageAudio(); } catch (e) {} };   // V119: يوقف أي تلاوة شغّالة (وضع النوم)

  function playAyahAudio(s, a) {
    var key = 'wird-' + s + '-' + a;
    if (ayahAudioPlaying === key) { stopAyahAudio(); renderWird(); return; }
    stopAyahAudio();
    var st = Store.settings();
    if (!ayahAudioEl) ayahAudioEl = new Audio();
    var el = ayahAudioEl;
    Quran.getPlayableAudioUrl(s, a, st.reciter || 'yasser').then(function (url) {
      el.src = url;
      var sp = audioPro().speed;
      el.defaultPlaybackRate = sp; el.playbackRate = sp;
      el.onended = function () { ayahAudioPlaying = null; renderWird(); };
      el.onerror = function () { ayahAudioPlaying = null; toast('تعذّر تشغيل الصوت — تأكد من الإنترنت'); renderWird(); };
      return el.play();
    }).then(function () {
      ayahAudioPlaying = key; renderWird();
    }).catch(audioFail);
  }

  var IN_APP_DUA = 'اللَّهُمَّ ارْزُقْ مَحْمُودَ شَرِيفٍ وَوَالِدَيْهِ الْفِرْدَوْسَ الْأَعْلَى';
  var EXIT_DUA = 'اللَّهُمَّ ارْزُقْ مَحْمُودَ شَرِيفٍ وَوَالِدَيْهِ الْفِرْدَوْسَ الْأَعْلَى';
  function duaStrip() {
    return '<div class="dua-strip">🤲 ' + IN_APP_DUA + '</div>';
  }

  function statCard(k, v) {
    return '<div class="stat"><div class="k">' + k + '</div><div class="v">' + v + '</div></div>';
  }

  /* ---------------- الحساب السحابي (مزامنة البيانات بالإيميل) ---------------- */
  function accountBlock() {
    var cs = window.CloudSync;
    if (!cs || !cs.enabled()) {
      return '<button class="item" data-action="open-account"><span class="ic">☁</span>' +
        '<span class="lb">تسجيل الدخول بالإيميل</span><span class="rt">غير مفعّلة بعد</span></button>';
    }
    var user = cs.currentUser();
    if (!user) {
      return '<button class="item" data-action="open-account"><span class="ic">☁</span>' +
        '<span class="lb">تسجيل الدخول / إنشاء حساب</span></button>' +
        '<div class="item" style="opacity:.65"><span class="ic">ℹ</span><span class="lb" style="font-size:12.5px">' +
        'سجّل بإيميلك عشان تحفظ ورد وختمة وإحصائياتك، ولو مسحت التطبيق ورجّعته هيرجعلك كل حاجة</span></div>';
    }
    var st = cs.status();
    var stLabel = { syncing: 'بيتزامن الآن…', synced: 'متزامن ✓', error: 'حصل خطأ في المزامنة' }[st] || 'متصل';
    return '<div class="item"><span class="ic">📧</span><span class="lb">' + esc(user.email) + '</span>' +
        '<span class="rt" id="acc-status">' + stLabel + '</span></div>' +
      '<button class="item" data-action="sync-now"><span class="ic">🔄</span><span class="lb">مزامنة الآن</span></button>' +
      '<button class="item" data-action="do-signout"><span class="ic">🚪</span><span class="lb">تسجيل الخروج</span></button>';
  }

  function openAccountSheet() {
    sheet(
      '<h3 style="margin:0 0 4px">تسجيل الدخول</h3>' +
      '<p style="font-size:12.5px;color:#6B7F76;margin:0 0 14px">سجّل بإيميلك عشان بياناتك (ورد، ختمة، أذكار، إحصائيات) تتحفظ وترجعلك لو غيّرت الجهاز.</p>' +
      '<input id="acc-email" type="email" placeholder="الإيميل" style="width:100%;margin-bottom:10px" autocapitalize="off">' +
      '<input id="acc-pass" type="password" placeholder="كلمة السر (6 حروف على الأقل)" style="width:100%">' +
      '<div id="acc-msg" style="font-size:12.5px;color:#A8462F;margin-top:8px;min-height:16px"></div>' +
      '<button class="btn btn-primary" style="width:100%;margin-top:10px" data-action="do-signin">دخول</button>' +
      '<button class="btn btn-ghost" style="width:100%;margin-top:8px" data-action="do-signup">إنشاء حساب جديد</button>' +
      '<button class="btn btn-ghost" style="width:100%;margin-top:8px;font-size:12.5px" data-action="do-forgot">نسيت كلمة السر</button>'
    );
  }

  function accCreds() {
    var e = $('#acc-email'), p = $('#acc-pass');
    return { email: e ? e.value.trim() : '', pass: p ? p.value : '' };
  }
  function accMsg(text, ok) {
    var m = $('#acc-msg');
    if (m) { m.textContent = text; m.style.color = ok ? '#2E7D46' : '#A8462F'; }
  }
  function safeAccountBlock() {
    try { return accountBlock(); }
    catch (e) {
      console.warn('accountBlock failed', e);
      return '<button class="item" data-action="open-account"><span class="ic">☁</span>' +
        '<span class="lb">تسجيل الدخول بالإيميل</span><span class="rt">غير مفعّلة بعد</span></button>';
    }
  }

  /* ---------------- آية تظهر عند فتح التطبيق — تُقرأ، تُعلَّم بصح، تختفي ---------------- */
  function gateAyahAt(i) {
    if (!Quran.ready() || !Quran.ayahAt) return null;
    return Quran.ayahAt(i % Quran.TOTAL_AYAHS);
  }

  /* الآية المعروضة حاليًا (بعد ما بتظهر بيكون index اتقدّم للي بعدها) */
  function gateCurrentIndex(g) { return g.shownIndex != null ? g.shownIndex : g.index; }

  function showAyahGate() {
    if (!Quran.ready()) return;               // المصحف لسه بيتحمّل — منعرضش حاجة فاضية
    if (nativeAvailable()) return;            // على أندرويد الآية بتظهر عند فتح الهاتف (كارت فوق التطبيقات) مش عند فتح التطبيق
    if (!Store.shouldShowGate()) return;
    var g = Store.gateState();
    var a = gateAyahAt(g.index);
    if (!a) return;
    Store.markGateShown();
    gateTafsirOpen = false;
    renderAyahGate(a);
    $('#ayah-gate').classList.add('open');
  }

  function renderAyahGate(a) {
    $('#ayah-gate').innerHTML =
      '<div class="gate-eyebrow">آيتك الآن</div>' +
      '<div class="gate-card">' +
        '<div class="gate-top"><span class="gate-badge">الجزء ' + a.j + '</span>' +
          '<span>' + esc(Quran.surahName(a.s)) + ' — آية ' + a.a + '</span></div>' +
        '<div class="gate-text" style="font-size:' + (stripBasmala(a.t).length > 260 ? 17 : stripBasmala(a.t).length > 160 ? 20 : 25) + 'px">' + esc(stripBasmala(a.t)) + '</div>' +
        '<div class="gate-loc">صفحة ' + a.p + ' من 604</div>' +
        '<div class="gate-row">' +
          '<button class="gate-play" data-action="gate-play">▶</button>' +
          '<button class="gate-tafsir-btn" data-action="gate-toggle-tafsir">📖 التفسير</button>' +
        '</div>' +
        (gateTafsirOpen ?
          '<div class="ayah-tafsir" id="gate-tafsir-box"><span class="lbl">التفسير الميسّر</span>جارٍ التحميل…</div>'
          : '') +
      '</div>' +
      '<div class="gate-actions">' +
        '<button class="gate-check" data-action="gate-done">✓ قرأتها</button>' +
        '<button class="gate-skip" data-action="gate-close">لاحقًا</button>' +
      '</div>' +
      '<div class="gate-progress">قرأت ' + Store.gateState().readTotal.toLocaleString('en-US') + ' آية بهذه الطريقة</div>';

    if (gateTafsirOpen) loadTafsirInto('#gate-tafsir-box', a.s, a.a);
    setGateBtn();
  }

  function closeAyahGate() {
    $('#ayah-gate').classList.remove('open');
    $('#ayah-gate').innerHTML = '';
    stopGateAudio();
  }

  function markGateDone() {
    var g = Store.gateState();
    var a = gateAyahAt(gateCurrentIndex(g));
    var len = a ? a.t.replace(/\s+/g, '').length : 0;
    Store.markGateRead(len);
    closeAyahGate();
    if (activeTab === 'wird') renderWird();
    if (activeTab === 'stats' || activeTab === 'more') renderMore();
  }

  var gateAudioEl = null;
  var gateTafsirOpen = false;
  var gatePlaying = false;
  function setGateBtn() {
    var b = document.querySelector('#ayah-gate .gate-play');
    if (b) { b.textContent = gatePlaying ? '⏹' : '▶'; b.classList.toggle('playing', gatePlaying); }
  }
  function stopGateAudio() {
    if (gateAudioEl) { try { gateAudioEl.pause(); } catch (e) {} }
    gatePlaying = false; setGateBtn();
  }
  function playGateAudio() {
    if (gatePlaying) { stopGateAudio(); return; }          // نفس الزر: تشغيل ⇄ إيقاف
    var g = Store.gateState();
    var a = gateAyahAt(gateCurrentIndex(g));
    if (!a) return;
    var st = Store.settings();
    if (!gateAudioEl) gateAudioEl = new Audio();
    var el = gateAudioEl;
    gatePlaying = true; setGateBtn();
    Quran.getPlayableAudioUrl(a.s, a.a, st.reciter || 'yasser').then(function (url) {
      if (!gatePlaying) return;
      el.src = url;
      el.onended = function () { gatePlaying = false; setGateBtn(); };
      el.onerror = function () { if (!gatePlaying) return; gatePlaying = false; setGateBtn(); toast('الصوت مش متحمّل على الجهاز — نزّل التلاوة مرة وأنت متصل بالإنترنت'); };
      return el.play();
    }).catch(function () { gatePlaying = false; setGateBtn(); toast('الصوت مش متحمّل على الجهاز — نزّل التلاوة مرة وأنت متصل بالإنترنت'); });
  }

  /* =========================================================
     شاشة: الأذكار
     ========================================================= */
  function renderAdhkar() {
    $('#s-adhkar').classList.remove('reader');
    var cards = ADHKAR_CATEGORIES.map(function (c, i) {
      var s = Store.adhkarStats(c.id);
      var wide = (i < 2) ? ' wide' : '';
      var pr = Store.adhkarProgress(c.id, c.items.length);
      var cont = (pr && pr.index > 0) ? ' • متابعة ' + (pr.index + 1) + '/' + c.items.length : '';
      return '<button class="cat tone-' + c.tone + wide + '" data-action="open-cat" data-cat="' + c.id + '">' +
        '<span class="n">اليوم ' + s.today + ' • الكل ' + s.total + cont + '</span>' +
        '<span class="t">' + c.title + '</span><span class="s">' + c.subtitle + '</span></button>';
    }).join('');

    $('#s-adhkar').innerHTML =
      '<div class="topbar"><div><h1>الأذكار</h1><div class="sub">اضغط على الذكر لتنقيص العدّاد</div></div>' +
      '<div class="acts"><button class="iconbtn" data-action="open-stats">📊</button></div></div>' +
      '<div class="wrap"><div class="cats">' + cards +
      '<button class="cat tone-green wide" data-action="open-salawat">' +
        '<span class="n">اليوم ' + Store.counterStats('salawat').today + '</span>' +
        '<span class="t">الصلاة على النبي ﷺ</span><span class="s">عدّاد بصيغ متعددة</span></button>' +
      '<button class="cat tone-olive wide" data-action="open-tasbih">' +
        '<span class="n">اليوم ' + Store.counterStats('tasbih').today + '</span>' +
        '<span class="t">المسبحة الإلكترونية</span><span class="s">سبّح واحفظ العدد</span></button>' +
      '</div></div>' + duaStrip();
  }

  /* قارئ ذكر واحد في كل مرة — بطراز أخضر (زي حصن المسلم) */
  var catState = null;
  function openCategory(id) {
    var cat = ADHKAR_CATEGORIES.filter(function (c) { return c.id === id; })[0];
    if (!cat) return;
    catState = {
      cat: cat, index: 0,
      done: cat.items.map(function () { return false; }), // الذكر ذو المرة الواحدة لا يُحتسب إلا بعد ضغط المستخدم على «قراءة»
      count: cat.items.map(function () { return 0; })
    };
    var sp = Store.adhkarProgress(id, cat.items.length), resumed = false;
    if (sp) {
      catState.index = sp.index; catState.done = sp.done; catState.count = sp.count;
      resumed = sp.index > 0 || sp.done.some(Boolean) || sp.count.some(function (n) { return n > 0; });
    }
    drawCategory();
    activeTab = 'adhkar-detail';
    showScreen('s-adhkar');
    if (resumed) toast('كمّلنا من الذكر رقم ' + (catState.index + 1));
  }

  function targetLabel(n) {
    if (n === 1) return 'مرة واحدة';
    if (n === 2) return 'مرتان';
    if (n === 3) return 'ثلاث مرات';
    if (n === 4) return 'أربع مرات';
    if (n === 7) return 'سبع مرات';
    if (n === 10) return 'عشر مرات';
    if (n === 33) return 'ثلاث وثلاثون مرة';
    if (n === 40) return 'أربعون مرة';
    if (n === 100) return 'مائة مرة';
    return n + ' مرة';
  }

  function drawCategory() {
    var cat = catState.cat, i = catState.index;
    var total = cat.items.length;
    var it = cat.items[i];
    var target = it.count || 1;
    var count = catState.count[i];
    var singleShot = target <= 1;
    var finished = singleShot ? catState.done[i] : count >= target;
    var frac = singleShot ? 0 : Math.min(1, count / target);
    var C = 289; // محيط الدائرة (2πr، r=46)

    $('#s-adhkar').classList.add('reader');
    $('#s-adhkar').innerHTML =
      '<div class="dbar"><div class="ttl">' + esc(cat.title) + '</div><div class="sp"></div>' +
        '<button class="ic" data-action="reset-dhikr">↻</button>' +
        '<button class="ic" data-action="back-adhkar">←</button></div>' +
      '<div class="dprog"><div class="bar"><i style="width:' + Math.round(((i + (finished ? 1 : 0)) / total) * 100) + '%"></i></div>' +
        '<span class="n" dir="ltr">' + (i + 1) + '/' + total + '</span></div>' +
      '<div class="dbody">' +
        '<div class="dtext">' + esc(it.text) + '</div>' +
        (it.virtue ? '<div class="dvirtue">' + esc(it.virtue) + (it.source ? ' (' + esc(it.source) + ')' : '') + '</div>' : '') +
      '</div>' +
      '<div class="dfoot">' +
        '<div class="dtarget">' + targetLabel(target) + '</div>' +
        (singleShot ? '<div style="flex:1"></div>' :
          '<button class="dcircle" data-action="tap-dhikr"><svg viewBox="0 0 100 100"><circle class="trk" cx="50" cy="50" r="46"/>' +
            '<circle class="arc" cx="50" cy="50" r="46" stroke-dasharray="' + (C * frac).toFixed(1) + ' ' + C + '" transform="rotate(-90 50 50)"/></svg>' +
            '<b>' + count + '</b></button><div style="flex:1"></div>') +
        '<button class="dshare" data-action="share-dhikr"><svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z"/></svg></button>' +
      '</div>' +
      '<button class="dgo" data-action="dhikr-go">' + (singleShot || finished ? 'التالي' : 'قراءة') + '</button>';
    bindSwipe();
    Store.setAdhkarProgress(cat.id, catState);
  }

  /* ينقل للذكر التالي (أو يُنهي القسم) — بيتأكد إننا لسه على نفس الذكر */
  function advanceFrom(i) {
    if (!catState || catState.index !== i || activeTab !== 'adhkar-detail') return;
    var cat = catState.cat;
    if (i + 1 < cat.items.length) { catState.index++; drawCategory(); }
    else { Store.markAdhkarDone(cat.id); showDoneCategory(); }
  }

  /* سحب اليد يمينًا/يسارًا للتنقل بين الأذكار بدون لمس الأزرار */
  var swipeBound = false, swipeX = 0, swipeY = 0;
  function bindSwipe() {
    if (swipeBound) return;
    swipeBound = true;
    var body = $('#s-adhkar');
    body.addEventListener('touchstart', function (e) {
      if (!catState) return;
      swipeX = e.touches[0].clientX; swipeY = e.touches[0].clientY;
    }, { passive: true });
    body.addEventListener('touchend', function (e) {
      if (!catState) return;
      var dx = e.changedTouches[0].clientX - swipeX;
      var dy = e.changedTouches[0].clientY - swipeY;
      if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.4) return;   // سحب أفقي واضح فقط
      if (e.target.closest('.dcircle,.dgo,.ic,.dshare,.dbar')) return;           // ميعملش تعارض مع لمس الأزرار
      if (dx > 0) swipeAdvance(1); else swipeAdvance(-1);                   // سحب لليمين = التالي
    }, { passive: true });
  }
  function swipeAdvance(dir) {
    if (!catState) return;
    var cat = catState.cat;
    if (dir > 0) {
      if (catState.index + 1 < cat.items.length) { catState.index++; drawCategory(); }
      else { Store.markAdhkarDone(cat.id); showDoneCategory(); }
    } else if (catState.index > 0) { catState.index--; drawCategory(); }
    vibrate(6);
  }

  function tapDhikr() {
    var cat = catState.cat, i = catState.index;
    var it = cat.items[i], target = it.count || 1;
    if (target <= 1) return;
    if (catState.count[i] < target) {
      catState.count[i]++;
      vibrate(10);
      bumpFromText(it.text);
      drawCategory();
      if (catState.count[i] >= target) {
        // آخر مرة: بنوري الدايرة مكتملة لحظة ثم نروح تلقائيًا للذكر اللي بعده
        vibrate([16, 30, 16]);
        setTimeout(function () { advanceFrom(i); }, 380);
      }
      return;
    }
    drawCategory();
  }

  function bumpFromText(txt) {
    if (txt.indexOf('صَلِّ') > -1 || txt.indexOf('صلَّى') > -1) Store.bump('salawat', 1);
    else if (txt.indexOf('سُبْحَانَ') > -1) Store.bump('tasbih', 1);
    else if (txt.indexOf('أَسْتَغْفِرُ') > -1) Store.bump('istighfar', 1);
  }

  function dhikrGo() {
    var cat = catState.cat, i = catState.index;
    var it = cat.items[i], target = it.count || 1;
    var singleShot = target <= 1;
    var finished = singleShot ? catState.done[i] : catState.count[i] >= target;

    if (!finished) {
      if (singleShot) {   // مرة واحدة: «التالي» بتحتسبها وتنقل على طول
        catState.done[i] = true; bumpFromText(it.text); vibrate(10);
        advanceFrom(i); return;
      }
      tapDhikr();         // «قراءة»: بتزوّد العدّاد، وعند آخر مرة بينقل تلقائي
      return;
    }
    advanceFrom(i);
  }

  function showDoneCategory() {
    var cat = catState.cat;
    $('#s-adhkar').classList.add('reader');
    var s = Store.adhkarStats(cat.id);
    $('#s-adhkar').innerHTML =
      '<div class="dbar"><button class="ic" data-action="back-adhkar">▶</button>' +
        '<div class="ttl">' + esc(cat.title) + '</div><div style="width:34px"></div></div>' +
      '<div class="done-panel">' +
        '<div class="em">✨</div><h2>تقبّل الله منك</h2>' +
        '<div style="color:var(--muted);font-size:13.5px">أتممت ' + esc(cat.title) + ' — المرة رقم ' + s.total + '</div>' +
        '<button class="btn btn-gold" style="width:100%;margin-top:22px" data-action="reopen-cat">إعادة القراءة</button>' +
        '<button class="btn btn-ghost" style="width:100%;margin-top:10px" data-action="back-adhkar">رجوع للأذكار</button>' +
      '</div>';
  }

  /* =========================================================
     شاشة: الصلاة
     ========================================================= */
  function renderPrayer() {
    var st = Store.settings();
    if (st.lat === null) {
      $('#s-prayer').innerHTML =
        '<div class="topbar"><h1>مواقيت الصلاة</h1></div>' +
        '<div class="empty">📍 حدّد موقعك الأول عشان نحسب المواقيت بدقة.<br>' +
        '<button class="btn btn-primary" style="margin-top:16px" data-action="locate">تحديد موقعي تلقائيًا</button>' +
        '<button class="btn btn-ghost" style="margin-top:10px" data-action="pick-city">اختر مدينتك من القائمة</button></div>';
      return;
    }
    todayTimes = computeTimes();
    var np = nextPrayer(), cur = currentPrayer();
    var now = new Date();

    var rows = PRAYERS.map(function (p) {
      var done = Store.prayerStats().day[p.k];
      return '<div class="prow' + (cur === p.k ? ' now' : '') + '">' +
        (p.noAdhan ? '<span class="check" style="opacity:.25">·</span>' :
          '<button class="check' + (done ? ' on' : '') + '" data-action="toggle-prayer" data-p="' + p.k + '">✓</button>') +
        '<span class="pn">' + p.n + '</span>' +
        '<span class="pt">' + fmt(todayTimes[p.k]) + '</span></div>';
    }).join('');

    $('#s-prayer').innerHTML =
      '<div class="topbar"><div><h1>مواقيت الصلاة</h1><div class="sub">' + esc(st.city || 'موقعك الحالي') + '</div></div>' +
      '<div class="acts"><button class="iconbtn" data-action="prayer-settings">⚙</button></div></div>' +
      '<div class="next-prayer"><div class="lbl">باقي على أذان ' + (np ? np.name : '—') + '</div>' +
        '<div class="cd" id="countdown">--:--:--</div>' +
        '<div class="nm">' + (np ? fmt(np.at) : '') + '</div></div>' +
      '<div class="hijri">' + gregText(now) + ' — ' + toHijri(now).text + '</div>' +
      '<div class="ptimes">' + rows + '</div>' +
      '<div class="wrap" style="padding-top:0">' +
        '<div class="section-title">التنبيهات</div>' +
        '<div class="list">' +
          switchItem('📍', 'تحديد الموقع تلقائيًا (GPS)', 'autoLocation', st.autoLocation !== false) +
          switchItem('🔔', 'أذان عند دخول الوقت', 'adhanEnabled', st.adhanEnabled) +
          muadhinBlock(st, 'fajr') +
          '<div class="muadhin-day-wrap">' + muadhinDayWrap(st) + '</div>' +
          '<div class="item"><span class="ic">⏰</span><span class="lb">تنبيه قبل الأذان</span>' +
            '<select data-action="set-preadhan">' + [0, 5, 10, 15].map(function (n) {
              return '<option value="' + n + '"' + (preAdhanMin() === n ? ' selected' : '') + '>' + (n === 0 ? 'بدون' : n + ' دقيقة قبل') + '</option>';
            }).join('') + '</select></div>' +
          preAdhanSoundRow(st) +
          switchItem('🤍', 'الصلاة على النبي عند فتح الهاتف', 'unlockDhikrEnabled', st.unlockDhikrEnabled) +
          switchItem('✳', 'إشعار ذكر كل فترة', 'periodicDhikr', st.periodicDhikr) +
        '</div>' +
        '<div class="section-title">طريقة الحساب</div>' +
        '<div class="list"><div class="item"><span class="ic">🧭</span><span class="lb">الطريقة</span>' +
          '<select data-action="set-method">' + Object.keys(PrayerTimes.METHODS).map(function (m) {
            return '<option value="' + m + '"' + (st.method === m ? ' selected' : '') + '>' +
              PrayerTimes.METHODS[m].name + '</option>'; }).join('') + '</select></div>' +
        '<div class="item"><span class="ic">🕐</span><span class="lb">مذهب العصر</span>' +
          '<select data-action="set-asr">' +
          '<option value="standard"' + (st.asr === 'standard' ? ' selected' : '') + '>الجمهور</option>' +
          '<option value="hanafi"' + (st.asr === 'hanafi' ? ' selected' : '') + '>الحنفي</option></select></div>' +
        '<div class="item"><span class="ic">📍</span><span class="lb">تغيير الموقع</span>' +
          '<button class="rt" data-action="pick-city">تغيير</button></div></div>' +
      '</div>';
    startCountdown();
  }

  /* ---- اختيار المؤذّن + سماع: مجموعتين (الفجر) و(الظهر/العصر/المغرب/العشاء) ---- */
  var MUADHIN_GROUPS = {
    fajr: { setting: 'fajrMuadhin', def: 'afasy', title: '🌅 مؤذّن الفجر', note: 'الأذان ده للفجر بس', pre: 'prev_',
      list: [ { k: 'afasy', n: 'الشيخ مشاري راشد العفاسي' }, { k: 'tobar', n: 'الشيخ نصر الدين طوبار' }, { k: 'sobhi', n: 'إسلام صبحي' } ] },
    dhuhr: { setting: 'dhuhrMuadhin', fallback: 'dayMuadhin', def: 'default', title: '☀️ مؤذّن الظهر', note: 'للصلاة دي بس', pre: 'prev_d_',
      list: [ { k: 'default', n: 'الأذان الأساسي (الموجود في التطبيق)' }, { k: 'afasy', n: 'الشيخ مشاري راشد العفاسي' },
              { k: 'tobar', n: 'الشيخ نصر الدين طوبار' }, { k: 'zaylai', n: 'الشيخ عبدالله الزيلعي' } ] },
    asr: { setting: 'asrMuadhin', fallback: 'dayMuadhin', def: 'default', title: '🌤️ مؤذّن العصر', note: 'للصلاة دي بس', pre: 'prev_d_',
      list: [ { k: 'default', n: 'الأذان الأساسي (الموجود في التطبيق)' }, { k: 'afasy', n: 'الشيخ مشاري راشد العفاسي' },
              { k: 'tobar', n: 'الشيخ نصر الدين طوبار' }, { k: 'zaylai', n: 'الشيخ عبدالله الزيلعي' } ] },
    maghrib: { setting: 'maghribMuadhin', fallback: 'dayMuadhin', def: 'default', title: '🌇 مؤذّن المغرب', note: 'للصلاة دي بس', pre: 'prev_d_',
      list: [ { k: 'default', n: 'الأذان الأساسي (الموجود في التطبيق)' }, { k: 'afasy', n: 'الشيخ مشاري راشد العفاسي' },
              { k: 'tobar', n: 'الشيخ نصر الدين طوبار' }, { k: 'zaylai', n: 'الشيخ عبدالله الزيلعي' } ] },
    isha: { setting: 'ishaMuadhin', fallback: 'dayMuadhin', def: 'default', title: '🌙 مؤذّن العشاء', note: 'للصلاة دي بس', pre: 'prev_d_',
      list: [ { k: 'default', n: 'الأذان الأساسي (الموجود في التطبيق)' }, { k: 'afasy', n: 'الشيخ مشاري راشد العفاسي' },
              { k: 'tobar', n: 'الشيخ نصر الدين طوبار' }, { k: 'zaylai', n: 'الشيخ عبدالله الزيلعي' } ] },
    day: { setting: 'dayMuadhin', def: 'default', title: '🕌 مؤذّن الظهر والعصر والمغرب والعشاء', note: 'من غير الفجر', pre: 'prev_d_',
      list: [ { k: 'default', n: 'الأذان الأساسي (الموجود في التطبيق)' }, { k: 'afasy', n: 'الشيخ مشاري راشد العفاسي' },
              { k: 'tobar', n: 'الشيخ نصر الدين طوبار' }, { k: 'zaylai', n: 'الشيخ عبدالله الزيلعي' } ] }
  };
  var muadhinAudio = null, muadhinPlaying = null;
  var PER_PRAYER = ['dhuhr', 'asr', 'maghrib', 'isha'];
  /* خريطة المؤذّن لكل صلاة (للجزء الأصلي): لو «لكل صلاة» مفعّلة بنبعت الاختيارات، وإلا فاضية */
  function muadhinMapJson(st) {
    var m = {}, nm = { dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };
    if (st.perPrayerMuadhin) PER_PRAYER.forEach(function (g) { var v = st[MUADHIN_GROUPS[g].setting]; if (v) m[nm[g]] = v; });
    return JSON.stringify(m);
  }
  function muadhinDayWrap(st) {
    return '<div class="item"><span class="ic">🎚️</span><span class="lb">مؤذّن مختلف لكل صلاة (الظهر/العصر/المغرب/العشاء)</span>' +
      '<button class="switch' + (st.perPrayerMuadhin ? ' on' : '') + '" data-action="muadhin-perprayer"><i></i></button></div>' +
      (st.perPrayerMuadhin ? PER_PRAYER.map(function (g) { return muadhinBlock(st, g); }).join('') : muadhinBlock(st, 'day'));
  }
  function muadhinBlock(st, g) {
    var G = MUADHIN_GROUPS[g], cur = st[G.setting] || (G.fallback && st[G.fallback]) || G.def;
    return '<div class="muadhin-box" data-g="' + g + '"><div class="muadhin-h">' + G.title + ' <small>(' + G.note + ')</small></div>' +
      G.list.map(function (m) {
        return '<div class="item muadhin-row" data-g="' + g + '" data-m="' + m.k + '">' +
          '<span class="ic">' + (m.k === cur ? '🔘' : '⚪') + '</span><span class="lb">' + m.n + '</span>' +
          '<button class="mu-btn" data-action="muadhin-preview" data-g="' + g + '" data-m="' + m.k + '">▶ سماع</button>' +
          '<button class="mu-btn pick' + (m.k === cur ? ' on' : '') + '" data-action="muadhin-pick" data-g="' + g + '" data-m="' + m.k + '">' + (m.k === cur ? 'مختار ✓' : 'اختيار') + '</button></div>';
      }).join('') + '</div>';
  }
  function muadhinStopPreview() {
    if (muadhinAudio) { try { muadhinAudio.pause(); } catch (e) {} }
    muadhinPlaying = null;
    document.querySelectorAll('[data-action="muadhin-preview"]').forEach(function (b) { b.textContent = '▶ سماع'; });
  }
  function muadhinPreview(g, k) {
    var id = g + ':' + k;
    if (muadhinPlaying === id) { muadhinStopPreview(); return; }   // نفس الزر: سماع ⇄ إيقاف
    muadhinStopPreview();
    if (!muadhinAudio) muadhinAudio = new Audio();
    muadhinAudio.__onForcedPause = muadhinStopPreview;
    muadhinPlaying = id;
    muadhinAudio.src = 'assets/adhan/' + MUADHIN_GROUPS[g].pre + k + '.mp3';
    muadhinAudio.onended = muadhinStopPreview;
    muadhinAudio.onerror = function () { muadhinStopPreview(); toast('تعذّر تشغيل المعاينة'); };
    document.querySelectorAll('[data-action="muadhin-preview"]').forEach(function (b) { b.textContent = (b.dataset.g + ':' + b.dataset.m) === id ? '⏹ إيقاف' : '▶ سماع'; });
    muadhinAudio.play().catch(function () { muadhinStopPreview(); });
  }
  function muadhinPick(g, k) {
    var G = MUADHIN_GROUPS[g];
    Store.setSetting(G.setting, k); syncNative();
    document.querySelectorAll('.muadhin-row[data-g="' + g + '"]').forEach(function (r) {
      var on = r.dataset.m === k;
      r.querySelector('.ic').textContent = on ? '🔘' : '⚪';
      var pk = r.querySelector('.pick'); pk.textContent = on ? 'مختار ✓' : 'اختيار'; pk.classList.toggle('on', on);
    });
    var m = G.list.filter(function (x) { return x.k === k; })[0];
    toast((g === 'fajr' ? 'أذان الفجر' : g === 'day' ? 'أذان الظهر والعصر والمغرب والعشاء' : 'أذان ' + G.title.replace(/^\S+ مؤذّن /, '')) + ' هيكون: ' + (m ? m.n : ''));
  }

  /* صوت «تنبيه قبل الأذان»: صوت مخصص أو إشعار هادي + زرار سماع */
  var preSndAudio = null;
  function preAdhanSoundRow(st) {
    var on = st.preAdhanSound !== false;
    return '<div class="item"><span class="ic">🔊</span><span class="lb">صوت «يا عباد الله» مع التنبيه قبل الأذان</span>' +
      '<button class="mu-btn" data-action="preadhan-listen">▶ سماع</button>' +
      '<button class="switch' + (on ? ' on' : '') + '" data-action="toggle-setting" data-key="preAdhanSound"><i></i></button></div>';
  }
  function preAdhanListen() {
    var all = function (t) { document.querySelectorAll('[data-action="preadhan-listen"]').forEach(function (b) { b.textContent = t; }); };
    if (preSndAudio && !preSndAudio.paused) { preSndAudio.pause(); all('▶ سماع'); return; }
    if (!preSndAudio) preSndAudio = new Audio('assets/adhan/preadhan_alert.mp3');
    preSndAudio.__onForcedPause = function () { all('▶ سماع'); };
    preSndAudio.currentTime = 0;
    preSndAudio.onended = function () { all('▶ سماع'); };
    all('⏹ إيقاف');
    preSndAudio.play().catch(function () { all('▶ سماع'); toast('تعذّر تشغيل الصوت'); });
  }

  function switchItem(ic, label, key, on) {
    return '<div class="item"><span class="ic">' + ic + '</span><span class="lb">' + label + '</span>' +
      '<button class="switch' + (on ? ' on' : '') + '" data-action="toggle-setting" data-key="' + key + '"><i></i></button></div>';
  }

  function startCountdown() {
    clearInterval(tickTimer);
    tickTimer = setInterval(function () {
      var el = $('#countdown');
      if (!el) { clearInterval(tickTimer); return; }
      var np = nextPrayer();
      if (!np) return;
      var diff = Math.max(0, np.at - new Date());
      var h = Math.floor(diff / 3600000), m = Math.floor(diff % 3600000 / 60000), s = Math.floor(diff % 60000 / 1000);
      el.textContent = pad(h) + ':' + pad(m) + ':' + pad(s);
      if (diff < 1000) { setTimeout(renderPrayer, 1500); }
    }, 1000);
  }

  /* =========================================================
     شاشة: الفهرس
     ========================================================= */
  var indexTab = 'surah';
  function renderIndex() {
    var body;
    if (indexTab === 'surah') {
      body = SURAH_META.map(function (m) {
        return '<button class="srow" data-action="open-page" data-page="' + Quran.surahStartPage(m[0]) + '">' +
          '<span class="snum">' + m[0] + '</span>' +
          '<span class="sname">' + m[1] + '</span>' +
          '<span class="smeta">صفحة ' + Quran.surahStartPage(m[0]) + '<br>' + m[2] + ' آية</span></button>';
      }).join('');
    } else {
      body = JUZ_PAGES.map(function (p, i) {
        var a = Quran.ready() ? Quran.firstAyahOfPage(p) : null;
        return '<button class="srow" data-action="open-page" data-page="' + p + '">' +
          '<span class="snum">' + (i + 1) + '</span>' +
          '<span class="sname">الجزء ' + (i + 1) + '</span>' +
          '<span class="smeta">صفحة ' + p + (a ? '<br>' + Quran.surahName(a.s) + ' ' + a.a : '') + '</span></button>';
      }).join('');
    }
    $('#s-index').innerHTML =
      '<div class="topbar"><h1>الفهرس</h1>' +
      '<div class="acts"><button class="iconbtn" data-action="goto-page">🔎</button></div></div>' +
      '<div class="tabs">' +
        '<button data-action="index-tab" data-t="surah" class="' + (indexTab === 'surah' ? 'on' : '') + '">السور</button>' +
        '<button data-action="index-tab" data-t="juz" class="' + (indexTab === 'juz' ? 'on' : '') + '">الأجزاء</button>' +
      '</div>' + hifzButton() + body;
  }

  /* =========================================================
     شاشة: المزيد
     ========================================================= */
  /* ---------------- الأذكار العائمة على جنب الشاشة ---------------- */
  var FLOAT_DHIKR = ['الله أكبر', 'الحمد لله', 'لا إله إلا الله', 'سبحان الله', 'سبحان الله وبحمده سبحان الله العظيم', 'أستغفر الله', 'لا حول ولا قوة إلا بالله'];
  var FLOAT_MINS = [1, 2, 3, 5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240, 360];
  function floatEvery() { var n = +Store.settings().floatEveryMin; return n > 0 ? n : 5; }
  function floatLabel(n) { return n === 1 ? 'كل دقيقة' : n === 2 ? 'كل دقيقتين' : n < 60 ? 'كل ' + n + ' دقيقة' : n === 60 ? 'كل ساعة' : n === 120 ? 'كل ساعتين' : 'كل ' + (n / 60) + ' ساعات'; }
  function floatSection(st) {
    var cur = floatEvery();
    var opts = FLOAT_MINS.map(function (n) { return '<option value="' + n + '"' + (cur === n ? ' selected' : '') + '>' + floatLabel(n) + '</option>'; }).join('');
    var order = FLOAT_DHIKR.map(function (t, i) { return (i + 1) + '- ' + esc(t); }).join(' ، ');
    return '<div class="section-title">أذكار على جنب الشاشة</div>' +
      '<div class="float-prev"><img src="assets/img/float-banner.webp" alt=""></div>' +
      '<div class="list">' +
        switchItem('📲', 'إظهار الأذكار على جنب الشاشة', 'floatEnabled', !!st.floatEnabled) +
        (nativeAvailable() ? '<div class="item"><span class="ic">🪟</span><span class="lb">السماح بالظهور فوق التطبيقات</span><button class="rt" data-action="float-overlay">تفعيل</button></div>' : '') +
        '<div class="item"><span class="ic">⏱</span><span class="lb">الفاصل بين كل ذكر وذكر</span>' +
          '<select data-action="set-float-every">' + opts + '</select></div>' +
        '<div class="item"><span class="ic">👁</span><span class="lb">تجربة الظهور الآن</span><button class="rt" data-action="float-test">تجربة</button></div>' +
      '</div>' +
      '<div class="dua-note" style="margin:8px 0 0;font-size:12.5px">بيظهر ذكر واحد بس في كل مرة بالترتيب، وبعد الفاصل اللي تحدده بيظهر اللي بعده، وبعد آخر ذكر بيرجع للأول. الترتيب: ' + order + '.</div>';
  }
  function floatTestOrFire(i) {
    if (nativeAvailable() && CAP.Tasneem.testFloat) {
      CAP.Tasneem.testFloat({ idx: i }).then(function (r) { if (r && r.granted === false) { toast('فعّل «السماح بالظهور فوق التطبيقات» الأول'); CAP.Tasneem.requestOverlay && CAP.Tasneem.requestOverlay(); } }).catch(function () {});
    } else webFloat(i);
  }
  /* نسخة الويب/PWA: بتظهر والتطبيق مفتوح بس */
  var webFloatEl = null, webFloatTimer = null, webFloatPos = 0;
  function webFloat(i) {
    if (webFloatEl && webFloatEl.parentNode) webFloatEl.parentNode.removeChild(webFloatEl);
    var el = document.createElement('div'); el.className = 'float-pill';
    el.innerHTML = '<div class="fp-arcs">)))</div><div class="fp-big"><span class="fp-mosque">🕌</span><span class="fp-txt">' + esc(FLOAT_DHIKR[i]) + '</span><span class="fp-cap"></span></div>';
    el.addEventListener('click', function () { el.classList.remove('in'); });
    document.body.appendChild(el); webFloatEl = el;
    setTimeout(function () { el.classList.add('in'); }, 30);
    setTimeout(function () { el.classList.remove('in'); }, 8000);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 8600);
  }
  function webFloatSchedule() {
    clearInterval(webFloatTimer); webFloatTimer = null;
    if (nativeAvailable() || !Store.settings().floatEnabled) return;
    webFloatTimer = setInterval(function () {
      if (document.hidden) return;
      webFloat(webFloatPos % FLOAT_DHIKR.length); webFloatPos++;
    }, floatEvery() * 60000);
  }

  /* ---------- V87: خلفية من صورة المستخدم (متخزنة في IndexedDB على الجهاز) ---------- */
  var customBgUrl = null;
  function bgDb() {
    return new Promise(function (res, rej) {
      try {
        var rq = indexedDB.open('wird-bg', 1);
        rq.onupgradeneeded = function () { rq.result.createObjectStore('kv'); };
        rq.onsuccess = function () { res(rq.result); };
        rq.onerror = function () { rej(rq.error); };
      } catch (e) { rej(e); }
    });
  }
  function bgGet() {
    return bgDb().then(function (db) {
      return new Promise(function (res) {
        var r = db.transaction('kv').objectStore('kv').get('img');
        r.onsuccess = function () { res(r.result || null); }; r.onerror = function () { res(null); };
      });
    }).catch(function () { return null; });
  }
  function bgPut(blob) {
    return bgDb().then(function (db) {
      return new Promise(function (res, rej) {
        var tx = db.transaction('kv', 'readwrite');
        if (blob) tx.objectStore('kv').put(blob, 'img'); else tx.objectStore('kv').delete('img');
        tx.oncomplete = function () { res(); }; tx.onerror = function () { rej(tx.error); };
      });
    });
  }
  function setCustomBgUrl(blob) {
    if (customBgUrl) { try { URL.revokeObjectURL(customBgUrl); } catch (e) {} customBgUrl = null; }
    if (blob) customBgUrl = URL.createObjectURL(blob);
    var root = document.documentElement;
    if (customBgUrl) root.style.setProperty('--custom-bg', 'url("' + customBgUrl + '")'); else root.style.removeProperty('--custom-bg');
    applyCustomDim();
  }
  function applyCustomDim() {
    var d = Store.settings().customBgDim; d = (typeof d === 'number') ? d : 25;
    document.documentElement.style.setProperty('--custom-dim', String(Math.max(0, Math.min(70, d)) / 100));
  }
  function loadCustomBg() {
    return bgGet().then(function (b) { setCustomBgUrl(b); applySkin(); });
  }
  /* تصغير الصورة (أطول ضلع 1920) وتحويلها JPEG عشان متتقلش على الجهاز */
  function shrinkImage(file) {
    return new Promise(function (res, rej) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        try {
          var W = im.naturalWidth, H = im.naturalHeight, m = 1920, k = Math.min(1, m / Math.max(W, H));
          var c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k);
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
          URL.revokeObjectURL(u);
          c.toBlob(function (b) { b ? res(b) : rej(new Error('blob')); }, 'image/jpeg', 0.85);
        } catch (e) { rej(e); }
      };
      im.onerror = function () { URL.revokeObjectURL(u); rej(new Error('img')); };
      im.src = u;
    });
  }
  function pickCustomBg(file) {
    if (!file) return;
    if (file.type && file.type.indexOf('image/') !== 0) { toast('اختار صورة بس'); return; }
    shrinkImage(file).then(function (b) {
      return bgPut(b).then(function () { setCustomBgUrl(b); Store.setSetting('bgSkin', 'custom'); applySkin(); renderMore(); toast('تم تطبيق صورتك كخلفية'); });
    }).catch(function () { toast('معرفتش أفتح الصورة دي، جرّب صورة تانية'); });
  }
  function removeCustomBg() {
    bgPut(null).catch(function () {}).then(function () {
      setCustomBgUrl(null);
      if (Store.settings().bgSkin === 'custom') Store.setSetting('bgSkin', 'quran');
      applySkin(); renderMore(); toast('تم حذف صورتك');
    });
  }
  function customBgSection(st) {
    var has = !!customBgUrl, dim = (typeof st.customBgDim === 'number') ? st.customBgDim : 25;
    return '<div class="item"><span class="ic">🖼</span><span class="lb">خلفية من صورتك</span>' +
        '<label class="rt cbg-btn">' + (has ? 'غيّر الصورة' : 'اختر صورة') + '<input type="file" accept="image/*" data-action="custom-bg-pick" hidden></label></div>' +
      (has ? '<div class="item cbg-prev-row"><div class="cbg-prev" style="background-image:url(\'' + customBgUrl + '\')"></div>' +
        '<button class="rt" data-action="custom-bg-use">' + (st.bgSkin === 'custom' ? '✓ مستخدمة' : 'استخدمها') + '</button>' +
        '<button class="rt cbg-del" data-action="custom-bg-remove">حذف</button></div>' +
        '<div class="item"><span class="ic">🌗</span><span class="lb">تعتيم الصورة (عشان الكلام يبان)</span>' +
        '<input type="range" min="0" max="70" step="5" value="' + dim + '" data-action="custom-bg-dim" class="cbg-range"></div>' : '');
  }
  var EXTRA_SKINS = [['beach', 'البحر'], ['kaaba', 'الكعبة ليلاً'], ['kaaba-quran', 'الكعبة والمصحف'], ['madina-salawat', 'المدينة — الصلاة على النبي'], ['madina-quran', 'المدينة والمصحف'], ['mosque-arch', 'القوس والمسجد'], ['quran-sunset', 'القرآن الكريم — غروب']];
  /* ---------- خلفية تتغير مع كل صلاة: كل صلاة جديدة = الخلفية اللي بعدها في الدورة ---------- */
  var ROT_SKINS = ['quran', 'kaaba', 'mosque-arch', 'beach', 'madina-quran', 'kaaba-quran', 'quran-sunset', 'madina-salawat', 'sunset'];
  function rotSkin() {
    var list = ROT_SKINS.slice(); if (customBgUrl) list.push('custom');
    var now = new Date(), cur = null;
    try { cur = currentPrayer(); } catch (e) {}
    var slots = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'], idx, dayShift = 0;
    if (todayTimes) {
      if (cur === 'sunrise') cur = 'fajr';
      idx = cur ? slots.indexOf(cur) : 4;
      if (!cur) dayShift = -1;   // قبل الفجر لسه في فترة عشاء إمبارح
    } else {
      idx = Math.min(4, Math.floor(now.getHours() / 5));   // من غير موقع: 5 فترات تقريبية في اليوم
    }
    var dayNum = Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / 86400000) + dayShift;
    return list[((dayNum * 5 + idx) % list.length + list.length) % list.length];
  }
  var lastRotKey = null;
  function bgRotateCheck() {
    if (!Store.settings().bgRotate) { lastRotKey = null; return; }
    if (rotSkin() !== lastRotKey) applySkin();
  }

  function applySkin() {
    var k = Store.settings().bgSkin || 'quran';
    if (Store.settings().bgRotate && k !== 'classic') { k = rotSkin(); lastRotKey = k; }
    if (k === 'quran-karim') k = 'mosque-arch';   // V63: نفس الصورة
    var cl = document.body.classList;
    Array.prototype.slice.call(cl).forEach(function (c) { if (c.indexOf('skin-') === 0 || c.indexOf('bgi-') === 0) cl.remove(c); });
    if (k === 'custom' && !customBgUrl) k = 'quran';   // V87: الصورة مش موجودة على الجهاز ده
    if (k === 'custom' || EXTRA_SKINS.some(function (o) { return o[0] === k; })) { cl.add('skin-quran'); cl.add('bgi-' + k); }
    else if (k !== 'classic') cl.add('skin-' + k);
    applyUiColors();
    if (window.WirdExtras) window.WirdExtras.refreshBg();
  }

  setInterval(bgRotateCheck, 30000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) bgRotateCheck(); });

  /* ---------- ألوان المربعات والشريط (الكلام بيتغير أوتوماتيك عشان يفضل واضح) ---------- */
  var UI_PALETTE = [['#1b3068', 'كحلي'], ['#0a1430', 'ليلي'], ['#5a3a22', 'بني'], ['#1e5a3c', 'أخضر'], ['#4b2a6b', 'بنفسجي'], ['#7a1f2b', 'عنابي'], ['#3a3f4a', 'رمادي'], ['#f2d544', 'أصفر'], ['#e4c86b', 'ذهبي'], ['#8fd3e8', 'سماوي'], ['#f5f1e6', 'أبيض'], ['#f3ecd9', 'كريمي'], ['#f6e4cc', 'بيج'], ['#d4c0a7', 'رملي'], ['#c1aa8b', 'قهوة بالحليب'], ['#9f6b44', 'كراميل']];
  function hexRgb(h) {
    h = String(h || '').replace('#', '');
    if (h.length === 3) h = h.replace(/(.)/g, '$1$1');
    if (!/^[0-9a-f]{6}$/i.test(h)) return null;
    return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)];
  }
  function isLightRgb(c) { return (c[0] * 299 + c[1] * 587 + c[2] * 114) / 1000 >= 150; }
  function applyUiColors() {
    var st = Store.settings(), root = document.documentElement, cl = document.body.classList;
    var card = hexRgb(st.uiCard), bar = hexRgb(st.uiBar), btn = hexRgb(st.uiBtn);
    cl.toggle('ui-card', !!card); cl.toggle('ui-bar', !!bar); cl.toggle('ui-btn', !!btn);
    ['--uic-bg', '--uic-solid', '--uic-tx', '--uic-mut', '--uic-bd', '--uib-bg', '--uib-tx', '--uib-acc', '--uibtn-bg', '--uibtn-tx'].forEach(function (p) { root.style.removeProperty(p); });
    if (card) {
      var lt = isLightRgb(card), tx = lt ? '26,26,26' : '255,255,255';
      root.style.setProperty('--uic-bg', 'rgba(' + card.join(',') + ',.9)');
      root.style.setProperty('--uic-solid', 'rgb(' + card.join(',') + ')');
      root.style.setProperty('--uic-tx', 'rgb(' + tx + ')');
      root.style.setProperty('--uic-mut', 'rgba(' + tx + ',.78)');
      root.style.setProperty('--uic-bd', 'rgba(' + tx + ',.28)');
    }
    if (btn) {
      root.style.setProperty('--uibtn-bg', 'rgb(' + btn.join(',') + ')');
      root.style.setProperty('--uibtn-tx', isLightRgb(btn) ? '#1a1a1a' : '#ffffff');
    }
    if (bar) {
      var lb = isLightRgb(bar);
      root.style.setProperty('--uib-bg', 'rgba(' + bar.join(',') + ',.96)');
      root.style.setProperty('--uib-tx', lb ? '#1a1a1a' : '#ffffff');
      root.style.setProperty('--uib-acc', lb ? '#6b4300' : '#F2D98A');
    }
  }
  function uiRow(k, label, cur) {
    var sw = UI_PALETTE.map(function (p) {
      return '<button class="uisw' + (cur && cur.toLowerCase() === p[0] ? ' on' : '') + '" data-action="ui-color" data-k="' + k + '" data-v="' + p[0] + '" title="' + p[1] + '" style="background:' + p[0] + '"></button>';
    }).join('');
    return '<div class="item uirow"><span class="lb">' + label + '</span></div>' +
      '<div class="uisws" data-k="' + k + '">' + sw +
      '<label class="uisw custom" title="لون آخر">🎨<input type="color" data-action="ui-color-pick" data-k="' + k + '" value="' + (cur || '#1b3068') + '"></label></div>';
  }
  function uiColorsSection(st) {
    return '<div class="section-title">ألوان التطبيق</div>' +
      '<div class="list">' + uiRow('uiCard', '🟦 لون المربعات والكروت', st.uiCard) + uiRow('uiBar', '▬ لون الشريط (الأعلى والأسفل)', st.uiBar) + uiRow('uiBtn', '🔘 لون الأزرار', st.uiBtn) +
      '<button class="item" data-action="ui-reset"><span class="ic">↺</span><span class="lb">رجوع للألوان الأصلية</span></button></div>';
  }

  /* ---------- لون كارت الآية اللي بتظهر فوق أي تطبيق عند فتح الهاتف (مستقل عن ألوان التطبيق) ---------- */
  function lockPal(hex) {
    var c = hexRgb(hex);
    if (!c) return { bg: '#F2F0EA', tx: '#111111', ref: '#9C3B3B', taf: '#2E7D32', bd: '#E2B53C' };
    if (isLightRgb(c)) return { bg: hex, tx: '#111111', ref: '#7A1F1F', taf: '#1B5E20', bd: '#B8860B' };
    return { bg: hex, tx: '#FFFFFF', ref: '#F2D98A', taf: '#BFE8C4', bd: '#F2D98A' };
  }
  function lockPrevStyle(hex) { var p = lockPal(hex); return 'background:' + p.bg + ';color:' + p.tx + ' !important;border:2px solid ' + p.bd; }
  function lockAyahSection(st) {
    var p = lockPal(st.lockAyahColor);
    return uiRow('lockAyahColor', '🎨 لون كارت الآية فوق التطبيقات (مستقل)', st.lockAyahColor) +
      '<div class="item"><span class="lb">معاينة</span></div>' +
      '<div id="lock-prev" class="lockprev" style="' + lockPrevStyle(st.lockAyahColor) + '">' +
        '<div style="font-family:Amiri,serif;font-size:20px;line-height:1.7;color:' + p.tx + ' !important">إِنَّ مَعَ الْعُسْرِ يُسْرًا</div>' +
        '<div style="color:' + p.ref + ' !important;font-weight:700">( الشرح - 6 )</div></div>' +
      '<button class="item" data-action="lock-ayah-reset"><span class="ic">↺</span><span class="lb">رجوع للون الأصلي لكارت الآية</span></button>';
  }
  function refreshLockPrev() {
    var st = Store.settings(), el = document.getElementById('lock-prev');
    if (!el) return;
    var p = lockPal(st.lockAyahColor);
    el.setAttribute('style', lockPrevStyle(st.lockAyahColor));
    var a = el.children[0], r = el.children[1]; if (a) a.style.setProperty('color', p.tx, 'important'); if (r) r.style.setProperty('color', p.ref, 'important');
  }

  function markUiSwatches() {
    var st = Store.settings();
    document.querySelectorAll('.uisws').forEach(function (row) {
      var cur = String(st[row.dataset.k] || '').toLowerCase();
      row.querySelectorAll('button.uisw').forEach(function (b) { b.classList.toggle('on', b.dataset.v === cur); });
    });
  }

  function renderMore() {
    var st = Store.settings();
    var ks = Store.khatmaStats();
    var sal = Store.counterStats('salawat'), tas = Store.counterStats('tasbih'), ist = Store.counterStats('istighfar'), lk = Store.counterStats('lockAyah');
    var pr = Store.prayerStats();

    $('#s-more').innerHTML =
      '<div class="topbar"><h1>المزيد</h1></div>' +
      '<div class="wrap">' +
        '<div class="section-title">إحصائياتي</div>' +
        '<div class="stats">' +
          statCard('ختمات القرآن', ks.completed) +
          statCard('آيات كارت الهاتف (اليوم ' + lk.today + ')', lk.total) +
          statCard('الصلاة على النبي ﷺ', sal.total) +
          statCard('التسبيح', tas.total) +
          statCard('الاستغفار', ist.total) +
          (window.WirdExtras ? statCard('دقائق الخشوع (اليوم ' + window.WirdExtras.khushuStat().today + ')', window.WirdExtras.khushuStat().total) : '') +
          statCard('الصلوات المسجّلة', pr.total) +
          statCard('صفحة الختمة الحالية', ks.page) +
        '</div>' +
        '<div class="section-title">الختمة</div>' +
        '<div class="list">' +
          '<div class="item"><span class="ic">📖</span><span class="lb">صفحات الورد اليومي</span>' +
            '<select data-action="set-wird">' + [1, 2, 4, 5, 10, 15, 20, 21, 30, 40, 60].map(function (n) {
              return '<option value="' + n + '"' + (Store.khatma().pagesPerDay === n ? ' selected' : '') + '>' + n + ' صفحة</option>';
            }).join('') + '</select></div>' +
          '<button class="item" data-action="new-khatma"><span class="ic">＋</span><span class="lb">بدء ختمة جديدة</span></button>' +
          '<button class="item" data-action="open-bookmarks"><span class="ic">🔖</span><span class="lb">العلامات المرجعية</span>' +
            '<span class="rt">' + Store.bookmarks().length + '</span></button>' +
        '</div>' +
        '<div class="section-title">سنن قرآنية</div>' +
        '<div class="list">' +
          '<button class="item" data-action="open-page" data-page="' + Quran.surahStartPage(18) + '"><span class="ic">📗</span><span class="lb">سورة الكهف</span></button>' +
          '<button class="item" data-action="open-page" data-page="' + Quran.surahStartPage(67) + '"><span class="ic">📘</span><span class="lb">سورة الملك</span></button>' +
          '<button class="item" data-action="open-page" data-page="' + Quran.surahStartPage(36) + '"><span class="ic">📙</span><span class="lb">سورة يس</span></button>' +
          '<button class="item" data-action="open-page" data-page="' + Quran.surahStartPage(2) + '"><span class="ic">📕</span><span class="lb">سورة البقرة</span></button>' +
        '</div>' +
        remindersSection(st) +
        '<div class="section-title">التنبيهات</div>' +
        '<div class="list">' +
          (nativeAvailable() ? '' : switchItem('📖', 'آية تظهر عند فتح التطبيق', 'ayahGateEnabled', st.ayahGateEnabled)) +
          /* إعدادات الأذان والمؤذّن موجودة في شاشة «الصلاة» فقط */
          switchItem('🤍', 'صلاة على النبي عند فتح الهاتف', 'unlockDhikrEnabled', st.unlockDhikrEnabled) +
          switchItem('🌙', 'آية فوق أي تطبيق عند فتح قفل الهاتف', 'lockAyahEnabled', st.lockAyahEnabled !== false) +
          /* V57: كارت الآية بقى بتصميم ثابت (صورة) فمبقاش فيه لون مخصص */
          (nativeAvailable() ? '<div class="item"><span class="ic">🪟</span><span class="lb">تجربة الآية فوق الشاشة (وتفعيل الظهور فوق التطبيقات)</span><button class="rt" data-action="ayah-overlay-test">تجربة</button></div>' : '') +
          switchItem('🔊', 'صوت مع تنبيه فتح الهاتف', 'unlockSalawatSound', st.unlockSalawatSound) +
          switchItem('✳', 'إشعار ذكر كل فترة', 'periodicDhikr', st.periodicDhikr) +
          '<div class="item"><span class="ic">⏱</span><span class="lb">كل كام دقيقة</span>' +
            '<select data-action="set-periodic">' + [15, 30, 60, 120, 180, 360].map(function (n) {
              return '<option value="' + n + '"' + (st.periodicEveryMin === n ? ' selected' : '') + '>' + n + ' دقيقة</option>';
            }).join('') + '</select></div>' +
          '<div class="item"><span class="ic">📞</span><span class="lb">كشف مكالمات واتساب/تليجرام/ماسنجر</span>' +
            '<button class="rt" data-action="open-notif-access">تفعيل</button></div>' +
          switchItem('🤍', 'صلاة على النبي كل فترة (بصوت)', 'periodicSalawat', st.periodicSalawat) +
          '<div class="item"><span class="ic">⏱</span><span class="lb">الصلاة على النبي كل</span>' +
            '<select data-action="set-salawat-every">' + [5, 10, 15, 30, 45, 60, 120].map(function (n) {
              var cur = st.periodicSalawatMin || 15;
              return '<option value="' + n + '"' + (cur === n ? ' selected' : '') + '>' + n + ' دقيقة</option>';
            }).join('') + '</select></div>' +
          '<div class="item"><span class="ic">🕒</span><span class="lb">أقل فاصل لتنبيه فتح الهاتف</span>' +
            '<select data-action="set-cooldown">' + [0, 5, 15, 30, 60, 120].map(function (n) {
              return '<option value="' + n + '"' + (st.unlockCooldownMin === n ? ' selected' : '') + '>' +
                (n === 0 ? 'كل مرة' : n + ' دقيقة') + '</option>';
            }).join('') + '</select></div>' +
        '</div>' +
        floatSection(st) +
        (window.WIRD_STORE ? '' : '<div class="section-title">تحديث التطبيق</div>' +
        '<div class="list"><div class="item"><span class="ic">⬇️</span><span class="lb">البحث عن تحديث جديد' + (window.WIRD_BUILD ? ' (إصدار ' + window.WIRD_BUILD + ')' : '') + '</span><button class="rt" data-action="check-update">فحص</button></div></div>') +
        '<div class="section-title" data-i18n-skip>اللغة · Language</div>' +
        '<div class="list"><div class="item"><span class="ic">🌐</span><span class="lb" data-i18n-skip>لغة التطبيق · App language</span>' +
          '<select data-action="set-lang" data-i18n-skip>' +
            '<option value="ar"' + (window.I18N && window.I18N.lang() === 'ar' ? ' selected' : '') + '>العربية</option>' +
            '<option value="en"' + (window.I18N && window.I18N.lang() === 'en' ? ' selected' : '') + '>English</option>' +
          '</select></div></div>' +
        '<div class="section-title">شكل التطبيق</div>' +
        '<div class="list"><div class="item"><span class="ic">🎨</span><span class="lb">الخلفية والتصميم</span>' +
          '<select data-action="set-skin">' + [['quran', 'القرآن الكريم'], ['sunset', 'غروب المسجد']].concat(EXTRA_SKINS, customBgUrl ? [['custom', 'صورتي']] : [], [['classic', 'الكلاسيكي']]).map(function (o) {
            return '<option value="' + o[0] + '"' + ((st.bgSkin || 'quran') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>' +
          '<div class="item"><span class="ic">🖼</span><span class="lb">خلفية جديدة مع كل صلاة (الكعبة · المسجد · البحر · المصحف…)</span>' +
          '<button class="switch' + (st.bgRotate ? ' on' : '') + '" data-action="toggle-setting" data-key="bgRotate"><i></i></button></div>' + (window.WirdExtras ? window.WirdExtras.moreItems(st) : '') + customBgSection(st) + '</div>' +
        '<div class="section-title">التاريخ الهجري</div>' +
        '<div class="list"><div class="item"><span class="ic">🌙</span><span class="lb">تعديل التاريخ الهجري</span>' +
          '<select data-action="set-hijri">' + [-2, -1, 0, 1, 2].map(function (n) {
            return '<option value="' + n + '"' + ((st.hijriOffset || 0) === n ? ' selected' : '') + '>' +
              (n > 0 ? '+' + n : n) + ' يوم</option>'; }).join('') + '</select></div>' +
          '<div class="item"><span class="ic">📅</span><span class="lb">اليوم</span>' +
            '<span class="rt">' + toHijri(new Date()).text + '</span></div></div>' +
        uiColorsSection(st) +
        '<div class="section-title">القارئ</div>' +
        '<div class="list"><div class="item"><span class="ic">🎙</span><span class="lb">صوت التلاوة</span>' +
          '<select data-action="set-reciter-select">' + Object.keys(Quran.reciters()).map(function (k) {
            return '<option value="' + k + '"' + ((st.reciter || 'yasser') === k ? ' selected' : '') + '>' +
              esc(Quran.reciterName(k)) + '</option>'; }).join('') + '</select></div>' +
          '<button class="item" data-action="download-reciter"><span class="ic">🎧</span><span class="lb">تحميل تلاوة القارئ كاملًا للعمل بدون إنترنت</span><span class="rt">تنزيل</span></button></div>' +
        '<div class="section-title">المصحف</div>' +
        '<div class="list">' +
          '<button class="item" data-action="download-quran"><span class="ic">📥</span>' +
            '<span class="lb">' + (Quran.ready() ? 'إعادة تنزيل المصحف' : 'تنزيل المصحف للاستخدام بدون إنترنت') + '</span>' +
            '<span class="rt">' + (Quran.ready() ? 'محمّل ✓' : 'مطلوب') + '</span></button>' +
          '<div class="item"><span class="ic">🔤</span><span class="lb">حجم خط الآيات (ورد اليوم وآيات الصفحة)</span>' +
            '<select data-action="set-font">' + [20, 22, 24, 26, 28, 32, 36, 40].map(function (n) {
              return '<option value="' + n + '"' + (st.quranFontSize === n ? ' selected' : '') + '>' + n + '</option>';
            }).join('') + '</select></div>' +
        '</div>' +
        '<div class="section-title">الحساب والمزامنة السحابية</div>' +
        '<div class="list">' + safeAccountBlock() + '</div>' +
        '<div class="section-title">البيانات</div>' +
        '<div class="list">' +
          '<button class="item" data-x="backup"><span class="ic">📦</span><span class="lb">نسخة احتياطية كاملة (ملف واحد)</span></button>' +
          '<button class="item" data-action="backup"><span class="ic">💾</span><span class="lb">نسخة احتياطية من إحصائياتي</span></button>' +
          '<button class="item" data-action="restore"><span class="ic">♻</span><span class="lb">استرجاع نسخة</span></button>' +
        '</div>' +
        '<div class="section-title">مشاركة</div>' +
        '<div class="list">' +
          '<button class="item" data-action="test-salawat"><span class="ic">🔈</span><span class="lb">تجربة صوت الصلاة على النبي</span></button>' +
          '<button class="item" data-action="allow-background"><span class="ic">🔋</span><span class="lb">السماح للتطبيق بالعمل في الخلفية (لتنبيه فتح الفون)</span></button>' +
          '<button class="item" data-action="bg-guide"><span class="ic">🛠</span><span class="lb">التذكير بيقف؟ فعّل التشغيل التلقائي</span></button>' +
          '<button class="item" data-action="share-app"><span class="ic">📤</span><span class="lb">شارك ورد مع حد تحبه</span></button>' +
        '</div>' +
        '<div style="height:20px"></div>' +
      '</div>';
  }

  /* =========================================================
     المسبحة / الصلاة على النبي
     ========================================================= */
  var tapScreen = null;
  function openTap(kind) {
    tapScreen = kind;
    drawTap();
    showScreen('s-adhkar');
  }
  function drawTap() {
    var isSalawat = tapScreen === 'salawat';
    var name = isSalawat ? 'الصلاة على النبي ﷺ' : 'المسبحة';
    var s = Store.counterStats(isSalawat ? 'salawat' : 'tasbih');
    var phrase = isSalawat ? SALAWAT_FORMS[0] : Store.raw().tasbihPhrase;
    var opts = isSalawat ? SALAWAT_FORMS : ['سُبْحَانَ اللهِ وَبِحَمْدِهِ', 'سُبْحَانَ اللهِ الْعَظِيمِ',
      'الْحَمْدُ لِلَّهِ', 'اللهُ أَكْبَرُ', 'لَا إِلَٰهَ إِلَّا اللهُ', 'أَسْتَغْفِرُ اللهَ',
      'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللهِ'];

    $('#s-adhkar').classList.remove('reader');
    $('#s-adhkar').innerHTML =
      '<div class="topbar"><button class="iconbtn" data-action="back-adhkar">▶</button>' +
      '<div style="flex:1;text-align:center"><h1>' + name + '</h1>' +
      '<div class="sub">اليوم ' + s.today + ' • الإجمالي ' + s.total.toLocaleString('en-US') + '</div></div>' +
      '<button class="iconbtn" data-action="reset-tap">↻</button></div>' +
      '<div class="wrap">' +
        '<div class="tapcard">' +
          '<select data-action="set-phrase" class="phrase-select">' +
            opts.map(function (o) { return '<option' + (o === phrase ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>' +
          '<div class="phrase" id="tap-phrase">' + esc(phrase) + '</div>' +
          '<button class="tap-circle" data-action="tap-count">' +
            '<span><span class="num" id="tap-num">' + s.today + '</span>' +
            '<div class="cap">اضغط للعدّ</div></span></button>' +
        '</div>' +
        '<div class="section-title">إحصائيات ' + name + '</div>' +
        '<div class="stats">' +
          statCard('اليوم', s.today) + statCard('هذا الأسبوع', s.week) +
          statCard('هذا الشهر', s.month) + statCard('منذ استخدام البرنامج', s.total.toLocaleString('en-US')) +
        '</div>' +
      '</div>';
  }

  /* =========================================================
     قارئ المصحف
     ========================================================= */
  var readerPage = 1;
  var readerWirdMode = false;
  var pageAudioEl = null;
  var pageAudioPlaying = false;
  var pageAudioQueue = [];
  var pageAudioIdx = 0;

  var pageRepeatLeft = 0, pageGapTimer = null, pageErrCount = 0;
  var pageAudioPaused = false;

  /* ---- إشعار الوسائط: نبعت له العنوان والقارئ والتقدّم، ونستقبل أوامره (تشغيل/إيقاف/تالي/سابق/تقدّم) ---- */
  function mediaPush() {
    try {
      if (!nativeAvailable() || !CAP.Tasneem.updatePlayback || !pageAudioPlaying) return;
      var a = pageAudioQueue[pageAudioIdx], el = pageAudioEl;
      var dur = el && isFinite(el.duration) ? el.duration * 1000 : 0;
      CAP.Tasneem.updatePlayback({
        title: a ? Quran.surahName(a.s) + ' — آية ' + a.a : 'نور القرآن',
        artist: Quran.reciterName(Store.settings().reciter || 'yasser'),
        playing: !pageAudioPaused,
        position: el ? (el.currentTime || 0) * 1000 : 0,
        duration: dur
      }).catch(function () {});
    } catch (e) {}
  }

  function pausePageAudio() {
    if (!pageAudioPlaying || pageAudioPaused) return;
    clearTimeout(pageGapTimer);
    pageAudioPaused = true;
    if (pageAudioEl) { try { pageAudioEl.pause(); } catch (e) {} }
    var btn = $('#page-play-btn'); if (btn) btn.textContent = '▶';
    mediaPush();
  }
  function resumePageAudio() {
    if (!pageAudioPlaying) { togglePageAudio(); return; }
    if (!pageAudioPaused) return;
    pageAudioPaused = false;
    var btn = $('#page-play-btn'); if (btn) btn.textContent = '⏸';
    if (pageAudioEl && pageAudioEl.src && !pageAudioEl.ended) { pageAudioEl.play().then(mediaPush).catch(function () { playPageQueueAt(pageAudioIdx, true); }); }
    else playPageQueueAt(pageAudioIdx, true);
    mediaPush();
  }
  function skipPageAyah(dir) {
    if (!pageAudioPlaying) return;
    clearTimeout(pageGapTimer);
    pageAudioPaused = false;
    var j = pageAudioIdx + dir;
    if (j >= 0 && j < pageAudioQueue.length) { playPageQueueAt(j); return; }
    if (dir > 0) { advancePageAudio(); return; }
    if (readerPage > 1) {                       // سابق من أول آية في الصفحة → آخر آية في اللي قبلها
      readerPage--; drawReader();
      pageAudioQueue = Quran.page(readerPage) || [];
      if (pageAudioQueue.length) playPageQueueAt(pageAudioQueue.length - 1);
    } else playPageQueueAt(0);
  }
  function handleMediaAction(e) {
    if (!e) return;
    switch (e.action) {
      case 'play': resumePageAudio(); break;
      case 'pause': pausePageAudio(); break;
      case 'next': skipPageAyah(1); break;
      case 'prev': skipPageAyah(-1); break;
      case 'stop': stopPageAudio(); break;
      case 'seek': if (pageAudioEl && isFinite(pageAudioEl.duration)) { pageAudioEl.currentTime = Math.max(0, e.position / 1000); mediaPush(); } break;
    }
  }
  try {
    if (nativeAvailable() && CAP.Tasneem.addListener) CAP.Tasneem.addListener('mediaAction', handleMediaAction);
  } catch (e) {}

  function stopPageAudio() {
    clearTimeout(pageGapTimer);
    pageAudioPaused = false;
    if (pageAudioEl) { try { pageAudioEl.pause(); } catch (e) {} }
    pageAudioPlaying = false;
    try { if (nativeAvailable() && CAP.Tasneem.stopPlayback) CAP.Tasneem.stopPlayback().catch(function () {}); } catch (e) {}
    updatePageAudioBtns();
    clearAyahHighlight();
    clearImageHighlight();
  }

  /* المصحف عبارة عن صور ثابتة؛ أثناء التلاوة نعرض الآية الحالية بوضوح أسفل الصفحة، ونحدّثها آيةً بآية مع انتقال الصفحة تلقائيًا. */
  function clearAyahHighlight() {
    var n = $('#r-now');
    if (n) { n.classList.remove('show'); n.innerHTML = ''; }
    var cur = document.querySelector('.pa-item.playing');
    if (cur) cur.classList.remove('playing');
    syncPaButtons();
  }

  function highlightAyah(a) {
    var n = $('#r-now');
    if (n) {
      n.innerHTML = '<small>' + esc(Quran.surahName(a.s)) + ' — آية ' + a.a + '</small>' + esc(stripBasmala(a.t));
      n.classList.add('show');
    }
    var prev = document.querySelector('.pa-item.playing');
    if (prev) prev.classList.remove('playing');
    var el = document.querySelector('.pa-item[data-s="' + a.s + '"][data-a="' + a.a + '"]');
    if (el) el.classList.add('playing');
    syncPaButtons();
  }

  /* تظليل أسطر الآية الحالية فوق صورة المصحف (تقريبي: بحسب نسبة الحروف داخل الصفحة، الأسطر الـ15) */
  function clearImageHighlight() {
    var o = document.getElementById('ayah-hl'); if (o && o.parentNode) o.parentNode.removeChild(o);
  }
  function drawImageHighlight(a) {
    clearImageHighlight();
    return; /* تم إلغاء التظليل فوق صورة المصحف — الآية الحالية بتظهر أسفل الصفحة فقط */
    if (readerPage <= 2) return;
    var img = $('#r-page .mushaf-image'); if (!img) return;
    if (!img.complete || !img.naturalWidth) { img.addEventListener('load', function () { if (pageAudioPlaying) drawImageHighlight(a); }, { once: true }); return; }
    var list = Quran.page(readerPage) || [], tot = 0, before = 0, len = 0, found = false;
    list.forEach(function (x) {
      var l = stripBasmala(x.t).length + 3;
      if (x.s === a.s && x.a === a.a) { before = tot; len = l; found = true; }
      tot += l;
    });
    if (!found || !tot) return;
    var l0 = Math.floor(before / tot * 15), l1 = Math.min(14, Math.max(l0, Math.ceil((before + len) / tot * 15) - 1));
    var W = img.clientWidth, H = img.clientHeight, ir = img.naturalWidth / img.naturalHeight;
    var dw = W, dh = W / ir; if (dh > H) { dh = H; dw = H * ir; }
    var ox = (W - dw) / 2, oy = (H - dh) / 2;
    var y0 = .098, y1 = .912, x0 = .09, x1 = .91, lh = (y1 - y0) / 15;
    var o = document.createElement('div'); o.id = 'ayah-hl';
    o.style.cssText = 'position:absolute;left:' + (img.offsetLeft + ox) + 'px;top:' + (img.offsetTop + oy) + 'px;width:' + dw + 'px;height:' + dh + 'px;pointer-events:none;z-index:3';
    for (var L = l0; L <= l1; L++) {
      var r = document.createElement('div');
      r.style.cssText = 'position:absolute;left:' + (x0 * 100) + '%;width:' + ((x1 - x0) * 100) + '%;top:' + ((y0 + L * lh) * 100) + '%;height:' + (lh * 100) + '%;background:rgba(255,193,7,.28);border-radius:6px';
      o.appendChild(r);
    }
    img.parentElement.style.position = 'relative';
    img.parentElement.appendChild(o);
    // نمرّر لو الصفحة مكبّرة عشان السطر يبان
    try { var rp = $('#r-page'); if (readerZoom > 1) rp.scrollTop = Math.max(0, (oy + (y0 + l0 * lh) * dh) - rp.clientHeight / 3); } catch (e) {}
  }

  function startPageAudioAt(idx) {
    pageAudioPlaying = true;
    pageAudioPaused = false;
    pageErrCount = 0;
    try { if (nativeAvailable() && CAP.Tasneem.startPlayback) CAP.Tasneem.startPlayback().catch(function () {}); } catch (e) {}
    updatePageAudioBtns();
    playPageQueueAt(idx);
  }

  /* ▶/⏸: يوقّف مؤقتًا ويكمّل من نفس المكان. أول تشغيل بيفتح نافذة اختيار البداية. ⏹ منفصل بيوقف تمامًا. */
  function togglePageAudio() {
    if (pageAudioPlaying && pageAudioPaused) { resumePageAudio(); return; }
    if (pageAudioPlaying) { pausePageAudio(); return; }
    if (!Quran.ready()) return;
    openAudioStartPicker();
  }
  function stopPageAudioByUser() {
    if (!pageAudioPlaying) return;
    var a = pageAudioQueue[pageAudioIdx];
    if (a) lastAudioPos = { page: readerPage, s: a.s, a: a.a };
    stopPageAudio();
  }
  function syncPaButtons() {
    document.querySelectorAll('.pa-item').forEach(function (it) {
      var btn = it.querySelector('[data-action="pa-play"]'); if (!btn) return;
      var on = pageAudioPlaying && it.classList.contains('playing');
      btn.textContent = on ? '⏹ إيقاف' : '▶ استماع';
      btn.classList.toggle('stop', on);
    });
  }
  function updatePageAudioBtns() {
    syncPaButtons();
    var b = $('#page-play-btn'), st = $('#page-stop-btn');
    if (b) b.textContent = (pageAudioPlaying && !pageAudioPaused) ? '⏸' : '▶';
    if (st) st.classList.toggle('dim', !pageAudioPlaying);
  }

  /* ---- نافذة «ابدأ التلاوة من»: السورة (لو في الصفحة أكتر من سورة) + رقم الآية ---- */
  var lastAudioPos = null, apSel = { s: 0, a: 0 };
  function pageSurahs(ayahs) {
    var out = [];
    ayahs.forEach(function (x) { if (out.indexOf(x.s) < 0) out.push(x.s); });
    return out;
  }
  function openAudioStartPicker() {
    var ayahs = Quran.page(readerPage) || [];
    if (!ayahs.length) { toast('لا توجد آيات لهذه الصفحة'); return; }
    var surahs = pageSurahs(ayahs);
    var s0 = surahs[0], a0 = ayahs[0].a;
    if (lastAudioPos && lastAudioPos.page === readerPage) {
      for (var i = 0; i < ayahs.length; i++) if (ayahs[i].s === lastAudioPos.s && ayahs[i].a === lastAudioPos.a) { s0 = ayahs[i].s; a0 = ayahs[i].a; break; }
    }
    apSel = { s: s0, a: a0 };
    renderAudioStartPicker();
  }
  function renderAudioStartPicker() {
    var ayahs = Quran.page(readerPage) || [];
    var surahs = pageSurahs(ayahs);
    var inS = ayahs.filter(function (x) { return x.s === apSel.s; });
    var cur = null;
    inS.forEach(function (x) { if (x.a === apSel.a) cur = x; });
    if (!cur && inS.length) { cur = inS[0]; apSel.a = cur.a; }
    var h = '<div class="pa-head"><h3>ابدأ التلاوة من</h3>' +
      '<button class="iconbtn" style="color:var(--ink)" data-action="close-sheet">✕</button></div>';
    if (surahs.length > 1) {
      h += '<div class="ap-label">في الصفحة دي أكتر من سورة — اختار السورة</div><div class="ap-chips">' +
        surahs.map(function (sn) {
          return '<button class="ap-chip' + (sn === apSel.s ? ' on' : '') + '" data-action="ap-surah" data-s="' + sn + '">' + esc(Quran.surahName(sn)) + '</button>';
        }).join('') + '</div>';
    }
    h += '<div class="ap-label">' + (surahs.length > 1 ? 'اختار رقم الآية من سورة ' + esc(Quran.surahName(apSel.s)) : 'اختار رقم الآية') + '</div>' +
      '<div class="ap-chips">' + inS.map(function (x) {
        return '<button class="ap-chip num' + (x.a === apSel.a ? ' on' : '') + '" data-action="ap-ayah" data-a="' + x.a + '">' + x.a + '</button>';
      }).join('') + '</div>' +
      (cur ? '<div class="ap-prev">' + esc(cur.t) + '</div>' : '') +
      '<button class="btn btn-primary" style="width:100%;margin-top:14px" data-action="ap-start">▶ ابدأ التلاوة من الآية ' + apSel.a + '</button>';
    sheet(h);
  }
  function startFromPicker() {
    var q = Quran.page(readerPage) || [], idx = 0;
    for (var i = 0; i < q.length; i++) if (q[i].s === apSel.s && q[i].a === apSel.a) { idx = i; break; }
    closeSheet();
    pageAudioQueue = q;
    startPageAudioAt(idx);
  }

  function playPageQueueAt(i, isRepeat) {
    if (!pageAudioPlaying) return;
    if (i >= pageAudioQueue.length) { advancePageAudio(); return; }
    var ap = audioPro();
    if (!isRepeat) pageRepeatLeft = ap.repeats - 1;
    pageAudioIdx = i;
    var a = pageAudioQueue[i];
    var st = Store.settings();
    highlightAyah(a);
    mediaPush();
    // نزّل صوت الصفحة الحالية والصفحة التالية في الخلفية؛ بعد أول تشغيل تصبح التلاوة قابلة للعمل بدون نت.
    try {
      var ahead = pageAudioQueue.slice(i + 1).concat(Quran.page(readerPage + 1) || []);
      Quran.prefetchAyahs(ahead.slice(0, 14), st.reciter || 'yasser');
    } catch (e) {}
    if (!pageAudioEl) pageAudioEl = new Audio();
    var el = pageAudioEl;
    Quran.getPlayableAudioUrl(a.s, a.a, st.reciter || 'yasser').then(function (url) {
      if (!pageAudioPlaying || pageAudioIdx !== i) return;
      el.src = url;
      el.defaultPlaybackRate = ap.speed; el.playbackRate = ap.speed;
      el.onended = function () { pageErrCount = 0; onPageAyahEnded(i); };
      el.onloadedmetadata = mediaPush;
      el.onplaying = mediaPush;
      el.onseeked = mediaPush;
      el.onerror = function () {
        if (!pageAudioPlaying) return;
        if (++pageErrCount >= 3) { stopPageAudio(); toast('تعذّر تشغيل الصوت — تأكد من الإنترنت'); return; }
        onPageAyahEnded(i);
      };
      return el.play();
    }).catch(function (e) { stopPageAudio(); audioFail(e); });
  }

  function onPageAyahEnded(i) {
    if (!pageAudioPlaying) return;
    var gap = audioPro().gap;
    function next() {
      if (!pageAudioPlaying) return;
      if (pageRepeatLeft > 0) { pageRepeatLeft--; playPageQueueAt(i, true); }
      else playPageQueueAt(i + 1);
    }
    if (gap > 0) pageGapTimer = setTimeout(next, gap * 1000); else next();
  }

  /* لما تخلص آيات الصفحة الحالية — ننتقل تلقائيًا للصفحة اللي بعدها ونكمّل
     القراءة، لحد ما يوقفها المستخدم أو نوصل آخر الورد (في وضع الورد) أو آخر المصحف. */
  function advancePageAudio() {
    if (!pageAudioPlaying) return;
    if (readerWirdMode) {
      var b = wirdBounds();
      if (readerPage >= b.end) { stopPageAudio(); toast('خلصت ورد اليوم — دوس "أتممت القراءة" لتسجيله'); return; }
    }
    if (readerPage >= 604) { stopPageAudio(); toast('ختمت قراءة المصحف كاملًا، تقبّل الله منك 🌙'); return; }
    readerPage++;
    drawReader();
    pageAudioQueue = Quran.page(readerPage) || [];
    try { Quran.prefetchAyahs(pageAudioQueue.concat(Quran.page(readerPage + 1) || []).slice(0, 20), Store.settings().reciter || 'yasser'); } catch (e) {}
    if (!pageAudioQueue.length) { stopPageAudio(); return; }
    playPageQueueAt(0);
  }

  /* ---------- نافذة آيات الصفحة: مفضلة + ملاحظة + تفسير + تشغيل لكل آية ---------- */
  function paItem(a) {
    var fav = Store.isFavorite(a.s, a.a), hasNote = !!Store.note(a.s, a.a);
    var d = ' data-s="' + a.s + '" data-a="' + a.a + '"';
    return '<div class="pa-item"' + d + '>' +
      '<div class="pa-ref">' + esc(Quran.surahName(a.s)) + ' — آية ' + a.a + '</div>' +
      '<div class="pa-txt">' + esc(a.t) + '</div>' +
      '<div class="pa-acts">' +
        '<button data-action="pa-play"' + d + '>▶ استماع</button>' +
        '<button class="' + (fav ? 'on' : '') + '" data-action="pa-fav"' + d + '>' + (fav ? '❤️' : '🤍') + '</button>' +
        '<button class="' + (hasNote ? 'on' : '') + '" data-action="pa-note"' + d + '>📝</button>' +
        '<button data-action="pa-tafsir"' + d + '>📖 تفسير</button>' +
      '</div>' +
      '<div class="pa-box" id="pa-box-' + a.s + '-' + a.a + '"></div>' +
    '</div>';
  }
  function openPageAyahs() {
    if (!Quran.ready()) { toast('نزّل المصحف الأول من المزيد'); return; }
    var ayahs = Quran.page(readerPage);
    if (!ayahs.length) { toast('لا توجد آيات لهذه الصفحة'); return; }
    sheet('<div class="pa-head"><h3>آيات صفحة ' + readerPage + '</h3>' +
      '<button class="iconbtn" style="color:var(--ink)" data-action="close-sheet">✕</button></div>' +
      ayahs.map(paItem).join(''));
  }
  function paBox(t) { return document.getElementById('pa-box-' + t.dataset.s + '-' + t.dataset.a); }
  function paNoteSheet(t) {
    var box = paBox(t); if (!box) return;
    if (box.querySelector('textarea')) { box.innerHTML = ''; return; }
    box.innerHTML = '<textarea placeholder="اكتب ملاحظتك على الآية">' + esc(Store.note(+t.dataset.s, +t.dataset.a)) + '</textarea>' +
      '<button class="save" data-action="pa-note-save" data-s="' + t.dataset.s + '" data-a="' + t.dataset.a + '">حفظ الملاحظة</button>';
  }
  function paTafsir(t) {
    var box = paBox(t); if (!box) return;
    if (box.dataset.kind === 'tafsir') { box.innerHTML = ''; box.dataset.kind = ''; return; }
    box.dataset.kind = 'tafsir';
    box.textContent = 'جارٍ التحميل…';
    var pg = new Promise(function (res) { setTimeout(function () { res(null); }, 12000); });
    Promise.race([Quran.fetchTafsir(+t.dataset.s, +t.dataset.a), pg]).then(function (text) {
      if (box.dataset.kind !== 'tafsir') return;
      box.innerHTML = text ? '<b>التفسير الميسّر:</b> ' + esc(text) : tafsirMissingMsg();
    });
  }

  function openReader(p, wirdMode) {
    if (!Quran.ready()) { toast('نزّل المصحف الأول من المزيد'); return; }
    readerPage = Math.min(604, Math.max(1, p));
    readerWirdMode = !!wirdMode;
    readerZoom = Store.settings().readerZoom || 1;
    $('#reader').classList.add('open');
    document.body.classList.add('reader-open');
    $('#reader').classList.toggle('immersive', Store.settings().readerFullscreen !== false);
    if (!Store.settings().readerHint) { Store.setSetting('readerHint', true); toast('اضغط على الصفحة لإظهار الأزرار، واسحب لتغيير الصفحة'); }
    drawReader();
  }
  function closeReader() { $('#reader').classList.remove('open'); document.body.classList.remove('reader-open'); readerWirdMode = false; stopPageAudio(); }

  function deHarakat(t) {
    return t.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/\u0671/g, '\u0627');
  }
  function stripBasmala(text) {
    var toks = text.trim().split(/\s+/);
    if (toks.length < 5) return text;
    var bare = toks.slice(0, 4).map(deHarakat).join(' ');
    if (bare === '\u0628\u0633\u0645 \u0627\u0644\u0644\u0647 \u0627\u0644\u0631\u062d\u0645\u0646 \u0627\u0644\u0631\u062d\u064a\u0645') {
      return toks.slice(4).join(' ');
    }
    return text;
  }

  /* صور المصحف: mushaf/shuba/page-NNN.webp — رقم الملف = رقم صفحة المصحف (1..604) */
  var MUSHAF_STYLES = {
    shuba: { name: 'المصحف', dir: 'mushaf/shuba/', ext: '.webp' }
  };
  function mushafStyleKey() {
    var k = (Store.settings().mushafStyle) || 'shuba';
    return MUSHAF_STYLES[k] ? k : 'shuba';
  }
  function mushafImageUrl(page) {
    var m = MUSHAF_STYLES[mushafStyleKey()];
    return m.dir + 'page-' + String(page).padStart(3, '0') + m.ext;
  }
  /* تبديل شكل المصحف (حفص ⇄ شعبة) — الصفحات واحدة (١–٦٠٤) فالتلاوة تفضل مظبوطة على نفس الصفحة */
  function setMushafStyle(k) {
    if (!MUSHAF_STYLES[k]) return;
    Store.setSetting('mushafStyle', k);
    if (typeof drawReader === 'function' && document.getElementById('reader') && document.getElementById('reader').classList.contains('open')) drawReader();
    toast('المصحف: ' + MUSHAF_STYLES[k].name);
  }
  function toggleMushafStyle() { /* مصحف واحد (حفص) */ }
  window.TasneemMushaf = { styles: MUSHAF_STYLES, get: mushafStyleKey, set: setMushafStyle, toggle: toggleMushafStyle };

  function drawReader() {
    var ayahs = Quran.page(readerPage);
    var first = ayahs[0];
    var src = mushafImageUrl(readerPage);
    $('#r-page').innerHTML =
      '<div class="mushaf-image-wrap">' +
        '<img class="mushaf-image" src="' + src + '" alt="صفحة ' + readerPage + ' من المصحف" draggable="false">' +
      '</div>';
    var imgEl = $('#r-page .mushaf-image');
    if (imgEl) imgEl.onerror = function () {
      var w = this.parentElement;
      if (w) w.innerHTML = '<div class="empty">تعذّر تحميل صفحة المصحف. أعد تثبيت التطبيق أو جرّب مرة أخرى.</div>';
    };
    clearImageHighlight();
    applyReaderZoom(true);
    var chg = Store.raw().challenge;
    if (chg && chg.pages && chg.pages.indexOf(readerPage) < 0) { chg.pages.push(readerPage); Store.save(); }
    $('#r-title').textContent = first ? Quran.surahName(first.s) : 'المصحف الشريف';
    $('#r-sub').textContent = 'صفحة ' + readerPage + '، جزء ' + Quran.juzOfPage(readerPage);
    if (readerWirdMode) {
      var bw = wirdBounds();
      $('#r-num').textContent = 'ورد اليوم: صفحة ' + (readerPage - bw.start + 1) + ' من ' + (bw.end - bw.start + 1);
    } else {
      $('#r-num').textContent = 'صفحة ' + readerPage + ' من 604';
    }
    if (readerWirdMode) {
      var k = Store.khatma();
      var wEnd = Store.wirdEnd(k);
      if (readerPage >= k.currentPage && readerPage <= wEnd) Store.setWirdLastReadPage(readerPage);
    }
    Store.setLastPage(readerPage);
    /* آخر موضع لكل سورة: نسجّل الصفحة الفعلية لكل سورة ظاهرة في الصفحة */
    (function () { var seen = {}; ayahs.forEach(function (x) { if (!seen[x.s]) { seen[x.s] = 1; Store.setSurahPosition(x.s, readerPage); } }); })();
    $('#r-page').scrollTop = 0;
    var bm = Store.bookmarks().some(function (b) { return b.page === readerPage; });
    var bmBtn = $('[data-action="reader-bookmark"]');
    if (bmBtn) bmBtn.style.opacity = bm ? 1 : .45;
  }

  /* يطبّق حجم الخط اللي اختاره المستخدم مباشرة على صفحة المصحف — الصفحة بتتمرّر
     عاديًا لو النص أطول من الشاشة، بدل ما نصغّر الخط قسريًا. */
  function applyReaderFont() {
    // المصحف صور جاهزة، لذلك لا نغيّر الخط.
  }


  var readerZoom = 1;
  function cycleReaderZoom() {
    var levels = [1, 1.15, 1.3, 1.5, 1.75];
    var i = levels.indexOf(readerZoom);
    readerZoom = levels[(i + 1) % levels.length];
    applyReaderZoom(true);
    toast('تكبير المصحف: ' + Math.round(readerZoom * 100) + '%');
  }

  /* الغلاف والصورة بيكبروا مع بعض (عرض وارتفاع)، والصفحة تتحرك بالسحب لما التكبير > 100% */
  function applyReaderZoom(recenter) {
    var zw = $('#r-page .mushaf-image-wrap');
    if (!zw) return;
    var z = (readerZoom * 100) + '%';
    zw.style.width = z; zw.style.height = z;
    if (recenter) {
      var rp = $('#r-page'), half = (rp.scrollWidth - rp.clientWidth) / 2;
      rp.scrollLeft = getComputedStyle(rp).direction === 'rtl' ? -half : half;
      rp.scrollTop = 0;
    }
  }
  /* السحب لتغيير الصفحة — على صورة المصحف فقط، ويتجاهل التكبير والقرص والسحب الرأسي */
  function bindReaderSwipe() {
    var rp = $('#r-page'), sx = 0, sy = 0, t0 = 0;
    rp.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; t0 = Date.now();
    }, { passive: true });
    rp.addEventListener('touchend', function (e) {
      if (readerZoom !== 1 || !e.changedTouches.length) return;
      if (window.visualViewport && window.visualViewport.scale > 1.02) return;
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      // مصحف عربي: السحب لليمين = الصفحة التالية، ولليسار = السابقة
      if (Date.now() - t0 < 700 && Math.abs(dx) > 70 && Math.abs(dy) < 60) { if (dx > 0) nextPage(); else prevPage(); }
    }, { passive: true });
  }
  function toggleReaderBars() { $('#reader').classList.toggle('immersive'); }

  function wirdBounds() {
    var k = Store.khatma();
    return { start: k.currentPage, end: Store.wirdEnd(k) };
  }
  function nextPage() {
    stopPageAudio();
    if (readerWirdMode) {
      var b = wirdBounds();
      if (readerPage >= b.end) { toast('خلصت ورد اليوم — دوس "أتممت القراءة" لتسجيله'); return; }
      readerPage++; drawReader(); return;
    }
    if (readerPage < 604) { readerPage++; drawReader(); }
  }
  function prevPage() {
    stopPageAudio();
    if (readerWirdMode) {
      var b2 = wirdBounds();
      if (readerPage <= b2.start) { toast('دي أول صفحة في ورد اليوم'); return; }
      readerPage--; drawReader(); return;
    }
    if (readerPage > 1) { readerPage--; drawReader(); }
  }

  /* =========================================================
     الموقع
     ========================================================= */
  /* طريقة الحساب حسب الدولة */
  var CC_METHOD = {
    EG: 'egyptian', SD: 'egyptian', LY: 'egyptian',
    SA: 'ummAlQura', YE: 'ummAlQura',
    AE: 'dubai', QA: 'qatar', KW: 'kuwait', BH: 'kuwait', OM: 'kuwait',
    PK: 'karachi', IN: 'karachi', BD: 'karachi', AF: 'karachi',
    US: 'isna', CA: 'isna'
  };
  function methodFor(cc, fallback) {
    cc = String(cc || '').toUpperCase();
    return CC_METHOD[cc] || (cc ? 'muslimWorld' : (fallback || 'egyptian'));
  }
  function normMethod(m) {
    var map = { egypt: 'egyptian', makkah: 'ummAlQura', turkey: 'muslimWorld' };
    m = map[m] || m;
    return PrayerTimes.METHODS[m] ? m : 'egyptian';
  }

  function fetchJSON(url, ms) {
    var ctl = window.AbortController ? new AbortController() : null;
    var t = ctl ? setTimeout(function () { ctl.abort(); }, ms || 9000) : null;
    return fetch(url, ctl ? { signal: ctl.signal, headers: { 'Accept': 'application/json' } } : { headers: { 'Accept': 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (j) { if (t) clearTimeout(t); return j; },
            function (e) { if (t) clearTimeout(t); throw e; });
  }

  /* اسم المكان من عنوان OpenStreetMap: الحي/المنطقة ثم المدينة/المحافظة */
  function placeName(a, withCountry) {
    a = a || {};
    var small = a.neighbourhood || a.suburb || a.quarter || a.city_district || a.village || a.hamlet || a.town || a.municipality;
    var big = a.city || a.town || a.state_district || a.county || a.state;
    var parts = [];
    if (small) parts.push(small);
    if (big && big !== small) parts.push(big);
    if (!parts.length && a.state) parts.push(a.state);
    if (withCountry && a.country && parts.indexOf(a.country) < 0) parts.push(a.country);
    return parts.join('، ');
  }

  /* اسم الموقع من الإحداثيات (أونلاين) — بدون أي تخمين من قائمة المدن */
  function reverseGeocode(lat, lng) {
    var u1 = 'https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=16&addressdetails=1&accept-language=ar' +
      '&lat=' + lat + '&lon=' + lng;
    return fetchJSON(u1).then(function (j) {
      var nm = placeName(j && j.address);
      if (!nm) throw new Error('no name');
      return { name: nm, cc: j.address && j.address.country_code };
    }).catch(function () {
      var u2 = 'https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=ar&latitude=' + lat + '&longitude=' + lng;
      return fetchJSON(u2).then(function (j) {
        var parts = [];
        if (j.locality) parts.push(j.locality);
        if (j.city && j.city !== j.locality) parts.push(j.city);
        else if (j.principalSubdivision && j.principalSubdivision !== j.locality) parts.push(j.principalSubdivision);
        return { name: parts.join('، '), cc: j.countryCode };
      });
    });
  }

  function applyLocation(lat, lng, name, cc, keepMethod) {
    Store.setSetting('lat', lat); Store.setSetting('lng', lng);
    Store.setSetting('city', name || 'موقعي');
    Store.setSetting('cc', cc ? String(cc).toUpperCase() : '');
    if (!keepMethod) Store.setSetting('method', methodFor(cc, Store.settings().method));
    renderPrayer(); scheduleAll();
  }

  function getPosition() {
    var opts = function (hi) { return { enableHighAccuracy: hi, timeout: hi ? 20000 : 12000, maximumAge: 0 }; };
    var get = function (hi) {
      if (CAP && CAP.Geolocation) return CAP.Geolocation.getCurrentPosition(opts(hi));
      return new Promise(function (res, rej) {
        if (!navigator.geolocation) return rej(new Error('unsupported'));
        navigator.geolocation.getCurrentPosition(res, rej, opts(hi));
      });
    };
    var pre = (CAP && CAP.Geolocation && CAP.Geolocation.requestPermissions)
      ? CAP.Geolocation.requestPermissions().catch(function () {}) : Promise.resolve();
    return pre.then(function () { return get(true); }).catch(function () { return get(false); });
  }

  function locate() {
    Store.setSetting('autoLocation', true);
    toast('جارٍ تحديد موقعك بدقة…');
    getPosition().then(function (p) {
      var lat = +p.coords.latitude.toFixed(5), lng = +p.coords.longitude.toFixed(5);
      toast('جارٍ التعرّف على المنطقة…');
      return reverseGeocode(lat, lng).then(function (r) { return { r: r, lat: lat, lng: lng }; },
        function () { return { r: { name: '', cc: '' }, lat: lat, lng: lng }; });
    }).then(function (o) {
      if (!o) return;
      applyLocation(o.lat, o.lng, o.r.name, o.r.cc);
      closeSheet();
      toast(o.r.name ? 'تم تحديد موقعك: ' + o.r.name : 'تم تحديد الإحداثيات (تعذّر معرفة اسم المنطقة)');
    }).catch(function () {
      toast('تعذّر تحديد الموقع — فعّل GPS وصلاحية الموقع، أو ابحث عن منطقتك');
      pickCity();
    });
  }

  /* ---------- تحديد الموقع تلقائيًا (من غير ما تدوس «تغيير الموقع») ---------- */
  function distKm(a, b, c, d) {
    var R = Math.PI / 180, dLa = (c - a) * R, dLo = (d - b) * R;
    var x = Math.sin(dLa / 2) * Math.sin(dLa / 2) + Math.cos(a * R) * Math.cos(c * R) * Math.sin(dLo / 2) * Math.sin(dLo / 2);
    return 6371 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
  }
  var autoLocBusy = false;
  function autoLocate(force) {
    var st = Store.settings();
    if (autoLocBusy || st.autoLocation === false) return;
    if (!force && st.lat !== null && Date.now() - (st.lastAutoLoc || 0) < 10 * 60 * 1000) return;   // مرة كل ١٠ دقايق بحد أقصى
    autoLocBusy = true;
    var get = function (hi) {
      var o = { enableHighAccuracy: hi, timeout: hi ? 20000 : 12000, maximumAge: hi ? 0 : 5 * 60 * 1000 };
      if (CAP && CAP.Geolocation) return CAP.Geolocation.getCurrentPosition(o);
      return new Promise(function (res, rej) {
        if (!navigator.geolocation) return rej(new Error('unsupported'));
        navigator.geolocation.getCurrentPosition(res, rej, o);
      });
    };
    var pre = (CAP && CAP.Geolocation && CAP.Geolocation.requestPermissions)
      ? CAP.Geolocation.requestPermissions().catch(function () {}) : Promise.resolve();
    pre.then(function () { return get(false).catch(function () { return get(true); }); }).then(function (p) {
      var lat = +p.coords.latitude.toFixed(5), lng = +p.coords.longitude.toFixed(5);
      Store.setSetting('lastAutoLoc', Date.now());
      var cur = Store.settings(), first = cur.lat === null;
      if (!first && distKm(cur.lat, cur.lng, lat, lng) < 3) return;      // لسه في نفس المكان — مفيش داعي نغيّر حاجة
      return reverseGeocode(lat, lng).then(function (r) { return r; }, function () { return { name: '', cc: '' }; }).then(function (r) {
        var sameCountry = r.cc && cur.cc && String(r.cc).toUpperCase() === String(cur.cc).toUpperCase();
        applyLocation(lat, lng, r.name || cur.city || 'موقعي', r.cc || cur.cc, !first && (sameCountry || !r.cc));
        toast('📍 تم تحديث موقعك تلقائيًا' + (r.name ? ': ' + r.name : ''));
      });
    }).catch(function () { /* من غير GPS/صلاحية: نكمّل بآخر موقع محفوظ */ })
      .then(function () { autoLocBusy = false; });
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) autoLocate(false); });

  var placeResults = [], searchTimer = null, searchSeq = 0;

  function pickCity() {
    sheet('<h3 style="margin:0 0 12px">حدّد موقعك</h3>' +
      '<button class="btn btn-primary" style="width:100%;margin-bottom:12px" data-action="locate">📍 استخدم موقعي الحالي (GPS)</button>' +
      '<input type="text" id="place-q" data-action="place-search" placeholder="ابحث عن منطقتك (مثال: دار السلام، المعادي، حي النرجس)" ' +
        'style="width:100%;margin-bottom:10px" autocomplete="off">' +
      '<div class="list" id="place-results" style="max-height:34vh;overflow:auto"></div>' +
      '<div class="section-title" style="margin:14px 0 6px">مدن سريعة</div>' +
      '<div class="list" style="max-height:30vh;overflow:auto">' +
      CITIES.map(function (c, i) {
        return '<button class="item" data-action="set-city" data-i="' + i + '"><span class="lb">' + c[0] + '</span></button>';
      }).join('') + '</div>');
  }

  function searchPlaces(q) {
    var box = $('#place-results'); if (!box) return;
    q = (q || '').trim();
    if (q.length < 2) { box.innerHTML = ''; placeResults = []; return; }
    var seq = ++searchSeq;
    box.innerHTML = '<div class="item"><span class="lb" style="opacity:.6">جارٍ البحث…</span></div>';
    var st = Store.settings();
    var u = 'https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=10&accept-language=ar&q=' + encodeURIComponent(q);
    if (st.cc) u += '&countrycodes=' + String(st.cc).toLowerCase();
    var show = function (list) {
      if (seq !== searchSeq) return;
      placeResults = list;
      box = $('#place-results'); if (!box) return;
      box.innerHTML = list.length ? list.map(function (r, i) {
        return '<button class="item" data-action="set-place" data-i="' + i + '"><span class="lb">' + esc(r.label) + '</span></button>';
      }).join('') : '<div class="item"><span class="lb" style="opacity:.6">مفيش نتائج — جرّب كلمة تانية أو اكتب اسم المدينة</span></div>';
    };
    var parse = function (arr) {
      return (arr || []).map(function (r) {
        var nm = placeName(r.address, true) || r.display_name;
        return { label: nm, name: placeName(r.address) || nm, lat: +r.lat, lng: +r.lon, cc: r.address && r.address.country_code };
      }).filter(function (r) { return isFinite(r.lat) && isFinite(r.lng); });
    };
    fetchJSON(u).then(function (arr) {
      var l = parse(arr);
      if (l.length || !st.cc) return l;
      /* مفيش نتيجة جوه الدولة الحالية — ابحث عالميًا */
      return fetchJSON(u.replace(/&countrycodes=[a-z]+/, '')).then(parse);
    }).then(show).catch(function () {
      /* بديل: Open-Meteo */
      fetchJSON('https://geocoding-api.open-meteo.com/v1/search?count=10&language=ar&name=' + encodeURIComponent(q)).then(function (j) {
        show((j.results || []).map(function (r) {
          var nm = [r.name, r.admin1].filter(Boolean).join('، ');
          return { label: nm + (r.country ? '، ' + r.country : ''), name: nm, lat: r.latitude, lng: r.longitude, cc: r.country_code };
        }));
      }).catch(function () {
        if (seq === searchSeq && $('#place-results'))
          $('#place-results').innerHTML = '<div class="item"><span class="lb" style="opacity:.6">البحث محتاج إنترنت — اختار من «مدن سريعة»</span></div>';
      });
    });
  }

  /* =========================================================
     الإشعارات: الأذان + الذكر الدوري
     ========================================================= */
  function ensurePermission() {
    if (CAP && CAP.LocalNotifications) {
      return CAP.LocalNotifications.requestPermissions().then(function (r) { return r.display === 'granted'; });
    }
    if (window.Notification) {
      if (Notification.permission === 'granted') return Promise.resolve(true);
      return Notification.requestPermission().then(function (p) { return p === 'granted'; });
    }
    return Promise.resolve(false);
  }

  var HIFZ_AFTER_PRAYER_MIN = 10;
  function scheduleAll() {
    var st = Store.settings();
    syncNative();
    scheduleAdhanNative();
    if (window.WirdExtras6) window.WirdExtras6.onSchedule();   // V93: مواقيت الصلاة للودجت
    if (!CAP || !CAP.LocalNotifications) return;   // على الويب بنستخدم مؤقتات داخلية
    ensurePermission().then(function (ok) {
      if (!ok) return;
      CAP.LocalNotifications.cancel({ notifications: idsRange(1000, 1320) }).catch(function () {});
      CAP.LocalNotifications.cancel({ notifications: idsRange(90000, 90039) }).catch(function () {});
      var list = [], id = 1000;
      /* الأذان على أندرويد يُدار بالكامل من Tasneem native حتى يكون زر الإيقاف
         مرتبطًا بخدمة الصوت نفسها. على الويب فقط نستخدم LocalNotifications. */
      if (!nativeAvailable() && st.adhanEnabled && st.lat !== null) {
        for (var d = 0; d < 7; d++) {
          var date = new Date(); date.setDate(date.getDate() + d);
          var t = computeTimes(date);
          if (!t) continue;
          PRAYERS.forEach(function (p) {
            if (p.noAdhan || !t[p.k] || t[p.k] <= new Date()) return;
            list.push({ id: id++, title: (isEnUi() ? 'It is now time for the ' + I18N.tr(p.n) + ' Adhan' : 'حان الآن موعد أذان ' + p.n),
              body: 'الله أكبر الله أكبر — ' + p.n + ' • ' + fmt(t[p.k]),
              schedule: { at: t[p.k], allowWhileIdle: true }, sound: 'adhan.mp3',
              smallIcon: 'ic_stat_mosque', channelId: 'adhan', actionTypeId: 'ADHAN_ACTIONS',
              autoCancel: true, extra: { kind: 'adhan' } });
          });
        }
      }
      if (!nativeAvailable() && preAdhanMin() > 0 && st.adhanEnabled && st.lat !== null) {
        for (var d2 = 0; d2 < 3; d2++) {
          var date2 = new Date(); date2.setDate(date2.getDate() + d2);
          var t2 = computeTimes(date2);
          if (!t2) continue;
          PRAYERS.forEach(function (p) {
            if (p.noAdhan || !t2[p.k]) return;
            var at2 = new Date(t2[p.k].getTime() - preAdhanMin() * 60000);
            if (at2 <= new Date()) return;
            list.push({ id: id++, title: (isEnUi() ? preAdhanMin() + ' minutes until the ' + I18N.tr(p.n) + ' Adhan' : 'باقي ' + preAdhanMin() + ' دقيقة على أذان ' + p.n), body: 'استعدّ للصلاة',
              schedule: { at: at2, allowWhileIdle: true }, smallIcon: 'ic_stat_mosque', channelId: 'dhikr_v2', extra: { kind: 'preadhan' } });
          });
        }
      }
      /* إشعار اختبار الحفظ: بعد كل صلاة بـ HIFZ_AFTER_PRAYER_MIN دقيقة (بعد الأذان مش معاه عشان ما يتداخلش) — الضغط عليه يفتح الاختبار */
      if (st.hifzPrayerNotif !== false && st.lat !== null) {
        var hid = 90000, nowH = new Date();
        for (var dh = 0; dh < 5; dh++) {
          var dateH = new Date(); dateH.setDate(dateH.getDate() + dh);
          var tH = computeTimes(dateH);
          if (!tH) continue;
          PRAYERS.forEach(function (p) {
            if (p.noAdhan || !tH[p.k] || hid >= 90040) return;
            var atH = new Date(tH[p.k].getTime() + HIFZ_AFTER_PRAYER_MIN * 60000);
            if (atH <= nowH) return;
            list.push({ id: hid++, title: 'اختبار الحفظ',
              body: (isEnUi() ? 'After the ' + I18N.tr(p.n) + ' prayer — test your memorization now 🤍' : 'بعد صلاة ' + p.n + ' — اختبر حفظك دلوقتي 🤍'),
              schedule: { at: atH, allowWhileIdle: true }, smallIcon: 'ic_stat_mosque', channelId: 'dhikr_v2',
              autoCancel: true, extra: { kind: 'hifz' } });
          });
        }
      }
      if (st.periodicDhikr && !nativeAvailable()) {   // على أندرويد الذكر الدوري بيتجدول من Tasneem native (منبّه دقيق)
        list.push({
          id: 1200, title: 'ذكر',
          body: QUICK_DHIKR[Math.floor(Math.random() * QUICK_DHIKR.length)],
          schedule: { every: minutesToEvery(st.periodicEveryMin), count: 999, allowWhileIdle: true },
          channelId: 'dhikr_v2', actionTypeId: 'DHIKR_ACTIONS', extra: { kind: 'periodic' }
        });
      }
      /* تذكيرات العبادات: بأوقات ثابتة يختارها المستخدم (من غير ما تعتمد على الموقع) */
      var addRem = function (nid, title, body, enKey, tmKey, def, extra, withAction, weekday) {
        if (!st[enKey]) return;
        var hm = remTime(tmKey, def), on = { hour: hm[0], minute: hm[1] };
        if (weekday) on.weekday = weekday;
        var n = { id: nid, title: title, body: body, schedule: { on: on, allowWhileIdle: true }, channelId: 'dhikr_v2', extra: extra };
        if (withAction) n.actionTypeId = 'DHIKR_ACTIONS';
        list.push(n);
      };
      addRem(1300, 'أذكار الصباح', 'ابدأ يومك بذكر الله — اضغط تمّت القراءة بعد ما تخلّص', 'remMorning', 'remMorningTime', '06:00', { kind: 'morning' }, true);
      addRem(1301, 'أذكار المساء', 'حصّن نفسك بأذكار المساء — اضغط تمّت القراءة بعد ما تخلّص', 'remEvening', 'remEveningTime', '16:30', { kind: 'evening' }, true);
      addRem(1302, 'سورة الملك', 'قبل النوم — اقرأ سورة الملك، فإنها تشفع لصاحبها', 'remMulk', 'remMulkTime', '21:00', { kind: 'surah', surah: 67 }, false);
      addRem(1303, 'ورد اليوم', 'ورد اليوم من القرآن لسه ما اتقراش — اضغط تمّت القراءة لما تخلّص', 'wirdReminder', 'smartReminder', '09:00', { kind: 'wird' }, true);
      if (window.WirdExtras6) window.WirdExtras6.smartNotifs(list);   // V93: تذكير ذكي (يستبدل 1303 ويضيف 1307)
      addRem(1304, 'سورة الكهف', 'يوم الجمعة — لا تنسَ قراءة سورة الكهف', 'remKahf', 'remKahfTime', '08:00', { kind: 'surah', surah: 18 }, false, 6);
      addRem(1306, 'قيام الليل', 'وقت قيام الليل — ولو بركعتين قبل النوم', 'remQiyam', 'remQiyamTime', '22:00', { kind: 'qiyam' }, false);
      var ks = Store.khatmaStats();
      if (st.wirdReminder && ks.behindBy > 0) {
        list.push({
          id: 1305, title: 'تأخرت عن ختمتك',
          body: (isEnUi() ? 'You are behind by ' + ks.behindBy + (ks.behindBy === 1 ? ' Wird' : ' Wirds') + ' — make it up as soon as you can' : 'أنت متأخر بـ ' + ks.behindBy + ' ' + (ks.behindBy === 1 ? 'ورد' : 'أوراد') + ' — عوّض بأسرع وقت'),
          schedule: { at: new Date(Date.now() + 5 * 60000), allowWhileIdle: true },
          channelId: 'dhikr_v2', extra: { kind: 'behind' }
        });
      }
      if (window.I18N && window.I18N.isEn()) list.forEach(function (n) { if (n.title) n.title = window.I18N.tr(n.title); if (n.body) n.body = window.I18N.tr(n.body); });
      if (list.length) CAP.LocalNotifications.schedule({ notifications: list }).catch(function (e) { console.warn(e); });
    });
  }

  /* المستخدم دوس "تمّت القراءة ✓" من الإشعار نفسه — بدون ما يفتح التطبيق */
  /* إيقاف الأذان: حذف الإشعار بيوقف صوته، وكمان بنوقف أي صوت شغّال داخل التطبيق */
  function stopAdhanNow(notifId) {
    try {
      if (CAP && CAP.LocalNotifications) {
        var ids = notifId != null ? [{ id: notifId }] : [];
        if (ids.length) {
          CAP.LocalNotifications.cancel({ notifications: ids }).catch(function () {});
          if (CAP.LocalNotifications.removeDeliveredNotifications) {
            CAP.LocalNotifications.removeDeliveredNotifications({ notifications: ids }).catch(function () {});
          }
        } else if (CAP.LocalNotifications.removeAllDeliveredNotifications) {
          CAP.LocalNotifications.removeAllDeliveredNotifications().catch(function () {});
        }
      }
    } catch (e) {}
    if (nativeAvailable() && CAP.Tasneem.stopAdhan) CAP.Tasneem.stopAdhan().catch(function () {});
  }

  function onNotificationAction(ev) {
    var ex = ev.notification && ev.notification.extra;
    if (ex && ex.kind === 'hifz' && (ev.actionId === 'tap' || !ev.actionId)) {
      setTimeout(function () { try { if (window.TasneemPlus && window.TasneemPlus.openPanel) window.TasneemPlus.openPanel('quiz', true); } catch (e) {} }, 400);
      return;
    }
    if (ex && ex.kind === 'surah' && ex.surah && (ev.actionId === 'tap' || !ev.actionId)) { try { openReader(Quran.surahStartPage(+ex.surah)); } catch (e) {} return; }
    if (ev.actionId === 'stopAdhan') { stopAdhanNow(ev.notification && ev.notification.id); toast('تم إيقاف الأذان'); return; }
    if (ev.actionId !== 'markRead') return;
    var kind = ev.notification && ev.notification.extra && ev.notification.extra.kind;
    if (kind === 'morning' || kind === 'evening') {
      Store.markAdhkarDone(kind);
      toast('تقبّل الله — تم تسجيل ' + (kind === 'morning' ? 'أذكار الصباح' : 'أذكار المساء'));
    } else if (kind === 'periodic') {
      Store.bump('tasbih', 1);
      toast('تقبّل الله ✓');
    } else if (kind === 'salawat') {
      Store.bump('salawat', 1);
      toast('اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَىٰ نَبِيِّنَا مُحَمَّدٍ');
    } else if (kind === 'wird') {
      var r = Store.completeWird();
      toast(r.finished ? 'تقبّل الله — ختمت القرآن! ختمة رقم ' + r.completed : 'تقبّل الله — تم تسجيل ورد اليوم');
      if (r.finished && window.WirdExtras3) window.WirdExtras3.khatmaDone(r.completed);
    }
    if (activeTab === 'wird') renderWird();
    if (activeTab === 'more') renderMore();
  }
  function minutesToEvery(m) {
    if (m >= 60 && m % 60 === 0) return 'hour';
    return 'minute';
  }
  function idsRange(a, b) { var r = []; for (var i = a; i <= b; i++) r.push({ id: i }); return r; }

  /* ---------------- الجسر مع خدمات أندرويد ---------------- */
  function nativeAvailable() { return !!(CAP && CAP.Tasneem); }

  /* V88: جسر للميزات الإضافية (js/wird-extras.js) */
  window.WirdBridge = {
    toast: function (m) { toast(m); },
    nat: function () { return nativeAvailable() ? CAP.Tasneem : null; },
    openReader: function (p, w) { openReader(p, w); },
    accountSheet: function () { openAccountSheet(); },
    customBgUrl: function () { return customBgUrl; },
    stripBasmala: function (t) { return stripBasmala(t); },
    todayTimes: function () { return todayTimes; },
    computeTimes: function (d) { return computeTimes(d); },
    shareText: function (t) { shareAppText(t); },
    linksText: function () { return shareLinkText(); },
    rerender: function () { if (activeTab === 'wird') renderWird(); else if (activeTab === 'more') renderMore(); },
    scheduleAll: function () { scheduleAll(); }
  };

  /* V119: دليل «خلّي التذكير يشتغل من غير ما تفتح التطبيق» — شاومي/أوبو/فيفو/سامسونج… بتقتل التطبيق في الخلفية */
  function showBgGuide() {
    function step(n, title, desc, action, btn) {
      return '<div style="padding:10px 0;border-bottom:1px solid rgba(128,128,128,.2)">' +
        '<div style="font-weight:700">' + n + '. ' + title + '</div>' +
        '<div style="font-size:13px;opacity:.85;margin:2px 0 6px">' + desc + '</div>' +
        (action ? '<button class="btn btn-primary" data-action="' + action + '">' + btn + '</button>' : '') + '</div>';
    }
    sheet('<div style="padding:14px 16px;direction:rtl;line-height:1.7;font-size:14px">' +
      '<div style="font-weight:700;font-size:15px;margin-bottom:4px">خلّي الذكر والصلاة على النبي يشتغلوا لوحدهم</div>' +
      '<div style="font-size:13px;opacity:.85">بعض الهواتف بتقفل التطبيق في الخلفية لتوفير البطارية، فالتذكير بيقف لحد ما تفتح التطبيق. اعمل الخطوات دي مرة واحدة:</div>' +
      step(1, 'السماح بالعمل في الخلفية', 'اختار «السماح» / «بدون قيود».', 'allow-background', 'السماح الآن') +
      step(2, 'التشغيل التلقائي (Autostart)', 'فعّل ورد في القائمة. على شاومي/أوبو/فيفو/هواوي/سامسونج الخطوة دي أهم واحدة.', 'open-autostart', 'فتح التشغيل التلقائي') +
      step(3, 'تثبيت التطبيق في الأخيرة', 'افتح شاشة التطبيقات الأخيرة، اضغط على أيقونة ورد (أو اسحب لتحت) واختار «قفل/تثبيت». وماتسحبوش لفوق لإغلاقه.', null) +
      '</div>');
  }

  /* تشخيص «صوت الصلاة على النبي»: يوضّح ليه الصوت مش بيطلع عند فتح الهاتف */
  function showSalawatDiag(r) {
    r = r || {};
    function row(ok, label, hint) {
      return '<div style="padding:6px 0;border-bottom:1px solid rgba(128,128,128,.2)">' + (ok ? '✅ ' : '⚠️ ') + label +
        (!ok && hint ? '<div style="font-size:12.5px;opacity:.8;margin-top:2px">' + hint + '</div>' : '') + '</div>';
    }
    var ago = r.lastEventAgoSec;
    var html = '<div style="padding:14px 16px;direction:rtl;line-height:1.7;font-size:14px">' +
      '<div style="font-weight:700;margin-bottom:6px">تشخيص صوت الصلاة على النبي</div>' +
      row(r.unlockEnabled !== false, 'ميزة «صلاة على النبي عند فتح الهاتف» مفعّلة', 'فعّلها من الإعدادات') +
      row(r.soundEnabled !== false, 'خيار «صوت مع تنبيه فتح الهاتف» مفعّل', 'فعّله من الإعدادات') +
      row(r.serviceRunning, 'الخدمة اللي بتسمع فتح الهاتف شغّالة', 'الخدمة واقفة — اقفل التطبيق وافتحه تاني، وفعّل «السماح بالعمل في الخلفية»') +
      row(r.batteryUnrestricted, 'التطبيق مستثنى من توفير البطارية', 'اضغط «السماح للتطبيق بالعمل في الخلفية». وعلى سامسونج: الإعدادات ← البطارية ← حدود استخدام الخلفية ← «تطبيقات لا تنام أبدًا» ← أضف ورد، وأوقف «وضع التطبيقات غير المستخدمة في السكون»') +
      row(r.mediaVol > 0, 'صوت الوسائط: ' + r.mediaVol + (r.notifVol != null ? ' — صوت الإشعارات: ' + r.notifVol : ''), 'ارفع صوت الوسائط من أزرار الصوت') +
      row(r.notificationsAllowed, 'الإشعارات مسموحة للتطبيق', 'فعّلها من إعدادات الهاتف ← التطبيقات ← ورد ← الإشعارات') +
      '<div style="padding:8px 0"><button class="btn btn-primary" data-action="bg-guide">🛠 التذكير بيقف؟ افتح دليل التشغيل التلقائي</button></div>' +
      '<div style="padding:6px 0;font-size:12.5px;opacity:.85">آخر حدث من النظام: ' + (ago >= 0 ? (r.lastEvent + ' (من ' + ago + ' ثانية)') : 'لسه ما وصلش أي حدث فتح/تشغيل شاشة — اقفل الشاشة وافتحها وجرّب تاني') +
      '<br>آخر نتيجة للصوت: ' + (r.lastSound || '-') + '</div></div>';
    sheet(html);
  }

  function isEnUi() { return !!(window.I18N && window.I18N.isEn()); }
  function syncNative() {
    if (!nativeAvailable()) return;
    var st = Store.settings();
    CAP.Tasneem.setConfig({
      unlockEnabled: st.unlockDhikrEnabled,
      lockAyahEnabled: st.lockAyahEnabled !== false,
      lockAyahColor: st.lockAyahColor || '',
      soundEnabled: st.unlockSalawatSound,
      periodicEnabled: st.periodicDhikr,
      periodicMin: st.periodicEveryMin,
      adhanEnabled: st.adhanEnabled,
      fajrMuadhin: st.fajrMuadhin || 'afasy',
      dayMuadhin: st.dayMuadhin || 'default',
      dayMuadhinMap: muadhinMapJson(st),
      cooldownMin: st.unlockCooldownMin,
      preAdhanMin: preAdhanMin(),
      preAdhanSound: st.preAdhanSound !== false,
      salawatPeriodicEnabled: !!st.periodicSalawat,
      salawatPeriodicMin: st.periodicSalawatMin || 15,
      reciter: st.reciter || 'yasser',
      reciterFolder: (Quran.reciters()[st.reciter || 'yasser'] || Quran.reciters().yasser).folder,
      floatEnabled: !!st.floatEnabled,
      floatEveryMin: floatEvery(),
      lang: (window.I18N && window.I18N.isEn()) ? 'en' : 'ar'
    }).catch(function () {});
  }

  /* يحدّث ودجت "آية اليوم" فورًا (مثلاً بعد أول تحميل للمصحف) */
  function refreshWidgetNative() {
    if (!nativeAvailable() || !CAP.Tasneem.refreshWidget) return;
    CAP.Tasneem.refreshWidget().catch(function () {});
  }

  function preAdhanMin() { var v = Store.settings().preAdhanMin; return v === undefined ? 10 : v; }

  function scheduleAdhanNative() {
    if (!nativeAvailable()) return;
    var st = Store.settings();
    if (!st.adhanEnabled || st.lat === null) { CAP.Tasneem.scheduleAdhan({ times: [], preMin: preAdhanMin() }).catch(function(){}); return; }
    var list = [];
    for (var d = 0; d < 7 && list.length < 35; d++) {
      var date = new Date(); date.setDate(date.getDate() + d);
      var t = computeTimes(date);
      if (!t) continue;
      PRAYERS.forEach(function (p) {
        if (p.noAdhan || !t[p.k] || t[p.k] <= new Date()) return;
        list.push({ name: p.n, at: t[p.k].getTime() });
      });
    }
    CAP.Tasneem.scheduleAdhan({ times: list, preMin: preAdhanMin() }).catch(function () {});
  }

  /* يسحب عدد مرات الصلاة على النبي اللي اتسجّلت في الخلفية ويضيفها للإحصائيات */
  function pullNativeCounts() {
    if (!nativeAvailable()) return;
    CAP.Tasneem.pullCounts().then(function (r) {
      if (r && r.salawat > 0) {
        Store.bump('salawat', r.salawat);
        if (activeTab === 'wird') renderWird();
      }
      if (r && r.lockRead > 0) {
        Store.bump('lockAyah', r.lockRead);
        if (activeTab === 'more') renderMore();
      }
      if (r && r.gateRead > 0) {
        for (var i = 0; i < r.gateRead; i++) Store.markGateRead(0);
        if (r.gateChars > 0) Store.bump('quranChars', r.gateChars);
        if (activeTab === 'wird') renderWird();
      }
    }).catch(function () {});
  }

  /* الصلاة على النبي عند العودة للتطبيق (بديل الويب لفتح الهاتف) */
  var lastUnlock = 0;
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') return;
    pullNativeCounts();
    showAyahGate();
    var st = Store.settings();
    if (nativeAvailable()) return;   // على أندرويد الخدمة الأصلية هي اللي بتتولى دي
    if (!st.unlockDhikrEnabled) return;
    var now = Date.now();
    if (now - lastUnlock < st.unlockCooldownMin * 60000) return;
    lastUnlock = now;
    Store.bump('salawat', 1);
    if (st.unlockSalawatSound) playSalawat();
    toast('اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَىٰ نَبِيِّنَا مُحَمَّدٍ');
    if (activeTab === 'wird') renderWird();
  });

  var salawatAudio = null;
  function playSalawat() {
    try {
      if (!salawatAudio) { salawatAudio = new Audio('assets/audio/salawat.mp3'); salawatAudio.preload = 'auto'; }
      salawatAudio.currentTime = 0;
      salawatAudio.play().catch(function () {});
    } catch (e) {}
  }

  /* =========================================================
     التنقّل والأحداث
     ========================================================= */
  function showScreen(id) {
    $$('.screen').forEach(function (s) { s.classList.toggle('active', s.id === id); });
    window.scrollTo(0, 0);
  }

  function go(tab) {
    activeTab = tab;
    catState = null; tapScreen = null;
    $$('.tabbar button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === tab); });
    if (window.WirdExtras) window.WirdExtras.refreshBg();
    if (tab === 'wird') { renderWird(); showScreen('s-wird'); }
    if (tab === 'adhkar') { renderAdhkar(); showScreen('s-adhkar'); }
    if (tab === 'prayer') { renderPrayer(); showScreen('s-prayer'); autoLocate(false); }
    if (tab === 'index') { renderIndex(); showScreen('s-index'); }
    if (tab === 'more') { renderMore(); showScreen('s-more'); }
  }

  document.addEventListener('click', function (e) {
    if (e.target.closest('#r-page') && !e.target.closest('[data-action]')) { toggleReaderBars(); return; }
    var tabBtn = e.target.closest('[data-tab]');
    if (tabBtn) { go(tabBtn.dataset.tab); return; }

    var t = e.target.closest('[data-action]');
    if (!t) { if (e.target.id === 'sheet') closeSheet(); return; }
    var a = t.dataset.action;

    switch (a) {
      case 'ui-color': Store.setSetting(t.dataset.k, t.dataset.v); applyUiColors(); markUiSwatches(); if (t.dataset.k === 'lockAyahColor') { refreshLockPrev(); syncNative(); } break;
      case 'lock-ayah-reset': Store.setSetting('lockAyahColor', ''); syncNative(); renderMore(); toast('رجع لون كارت الآية الأصلي'); break;
      case 'custom-bg-remove': removeCustomBg(); break;
      case 'custom-bg-use': Store.setSetting('bgSkin', 'custom'); applySkin(); renderMore(); break;
      case 'ui-reset': Store.setSetting('uiCard', ''); Store.setSetting('uiBar', ''); Store.setSetting('uiBtn', ''); applyUiColors(); renderMore(); toast('رجعت الألوان الأصلية'); break;
      case 'read-wird': {
        var kw = Store.khatma();
        var wEnd2 = Store.wirdEnd(kw);
        /* اقرأ الورد: يفتح على آخر مكان وقفت فيه داخل ورد اليوم */
        var resume = Store.wirdCardPage(kw);
        if (!(resume >= kw.currentPage && resume <= wEnd2)) resume = kw.currentPage;
        openReader(resume, true);
        break;
      }
      case 'finish-wird': {
        var r = Store.completeWird();
        toast(r.finished ? '🎉 تمّت الختمة! تقبّل الله. ختماتك: ' + r.completed : 'تم تسجيل الورد — بارك الله فيك');
        if (r.finished && window.WirdExtras3) window.WirdExtras3.khatmaDone(r.completed);
        renderWird(); break;
      }
      case 'download-quran': doDownload(); break;
      case 'download-reciter': doDownloadReciter(); break;
      case 'open-cat': openCategory(t.dataset.cat); break;
      case 'back-adhkar': stopAyahAudio(); go('adhkar'); break;
      case 'tap-dhikr': tapDhikr(); break;
      case 'dhikr-go': dhikrGo(); break;
      case 'reset-dhikr':
        catState.count[catState.index] = 0;
        catState.done[catState.index] = (catState.cat.items[catState.index].count || 1) <= 1 ? false : catState.done[catState.index];
        drawCategory(); break;
      case 'reopen-cat': openCategory(catState.cat.id); break;
      case 'restart-cat':
        Store.clearAdhkarProgress(catState.cat.id);
        catState.index = 0;
        catState.done = catState.cat.items.map(function () { return false; });
        catState.count = catState.cat.items.map(function () { return 0; });
        drawCategory(); break;
      case 'open-hifz':
        if (window.TasneemPlus && window.TasneemPlus.openPanel) window.TasneemPlus.openPanel('quiz', true);
        break;
      case 'resume-read': {
        /* كمّل من حيث وقفت: مستقل عن الورد — يفتح آخر صفحة اتفتحت (سورة/آية/صفحة صح) في المصحف كامل */
        var lp = Store.lastPage(); if (!lp) break;
        openReader(lp, false);
        break;
      }
      case 'share-dhikr': {
        var it2 = catState.cat.items[catState.index];
        var text = it2.text + (it2.source ? '\n(' + it2.source + ')' : '') + '\n\n— من تطبيق نور القرآن';
        if (navigator.share) navigator.share({ text: text }).catch(function () {});
        else if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast('تم نسخ الذكر'); }).catch(function () {});
        break;
      }
      case 'play-ayah': playAyahAudio(+t.dataset.s, +t.dataset.a); break;
      case 'ayah-next': {
        var cp1 = Store.wirdCardPage(), pa = wirdPageAyahs(cp1);
        if (pa.length) {
          Store.setWirdAyahIdx((Store.wirdAyahIdx(cp1) + 1) % pa.length, cp1);
          wirdTafsirOpen = false; stopAyahAudio(); renderWird();
        }
        break;
      }
      case 'ayah-prev': {
        var cp2 = Store.wirdCardPage(), pa2 = wirdPageAyahs(cp2);
        if (pa2.length) {
          Store.setWirdAyahIdx((Store.wirdAyahIdx(cp2) - 1 + pa2.length) % pa2.length, cp2);
          wirdTafsirOpen = false; stopAyahAudio(); renderWird();
        }
        break;
      }
      case 'toggle-tafsir': wirdTafsirOpen = !wirdTafsirOpen; renderWird(); break;
      case 'set-reciter': Store.setSetting('reciter', t.dataset.r); stopAyahAudio(); syncNative(); setTimeout(syncOverlayData, 500); refreshWidgetNative(); renderWird(); break;
      case 'open-salawat': openTap('salawat'); break;
      case 'pin-widget': {
        if (!nativeAvailable() || !CAP.Tasneem.requestPinWidget) { toast('الميزة دي متاحة بس في نسخة الأندرويد'); break; }
        CAP.Tasneem.requestPinWidget().then(function (r) {
          if (r && r.supported === false) toast('الودجت غير متاح في هذه النسخة');
        }).catch(function () {});
        break;
      }
      case 'test-salawat': {
        if (nativeAvailable() && CAP.Tasneem.testSalawat) {
          CAP.Tasneem.testSalawat().then(function (r) {
            // بعد ثانية نجيب التشخيص تاني عشان نتيجة تشغيل الملف (async) تكون اتسجّلت
            setTimeout(function () {
              (CAP.Tasneem.getDiagnostics ? CAP.Tasneem.getDiagnostics() : Promise.resolve(r)).then(showSalawatDiag).catch(function () { showSalawatDiag(r); });
            }, 900);
          }).catch(function () { toast('تعذّر تشغيل الصوت'); });
        }
        else playSalawat();
        break;
      }
      case 'bg-guide': { showBgGuide(); break; }
      case 'open-autostart': {
        if (!nativeAvailable() || !CAP.Tasneem.openAutostart) { toast('الميزة دي متاحة بس في نسخة الأندرويد'); break; }
        CAP.Tasneem.openAutostart().then(function (r) {
          if (r && r.fallback) toast('افتح «البطارية» أو «التشغيل التلقائي» من إعدادات التطبيق');
        }).catch(function () {});
        break;
      }
      case 'allow-background': {
        if (!nativeAvailable() || !CAP.Tasneem.requestIgnoreBattery) { toast('الميزة دي متاحة بس في نسخة الأندرويد'); break; }
        CAP.Tasneem.requestIgnoreBattery().then(function (r) {
          if (r && r.ignoring) toast('التطبيق مسموح له بالعمل في الخلفية ✓');
        }).catch(function () {});
        break;
      }
      case 'share-app': {
        var shareMsg = T('نور القرآن — تطبيق المصحف والأذكار ومواقيت الصلاة، مجاني وبيشتغل بدون إنترنت. جرّبه 🌙',
                         'Wird — Quran, adhkar and prayer times app. Free and works offline. Try it 🌙');
        var shareLinks = shareLinkText();
        // أندرويد: بنبعت ملف الـ APK نفسه (يتفتح في واتساب/بلوتوث/أي تطبيق) + رابط التحميل في الرسالة
        if (nativeAvailable() && CAP.Tasneem.shareApk) {
          CAP.Tasneem.shareApk({ text: shareMsg + '\n\n' + shareLinks,
                                 title: T('مشاركة نور القرآن', 'Share Noor Al-Quran') })
            .catch(function (err) {
              // لو تعذّر إرسال الملف (مثلًا نسخة Google Play) نبعت رسالة فيها الروابط
              var m = String(err && (err.message || err.code) || '');
              if (m.indexOf('share_cancelled') >= 0) return;
              shareAppText(shareMsg + '\n\n' + shareLinks);
            });
          break;
        }
        shareAppText(shareMsg + '\n\n' + shareLinks);
        break;
      }
      case 'gate-play': playGateAudio(); break;
      case 'gate-toggle-tafsir': gateTafsirOpen = !gateTafsirOpen; {
        var g = Store.gateState(); var a = gateAyahAt(gateCurrentIndex(g));
        if (a) renderAyahGate(a);
        break;
      }
      case 'gate-done': markGateDone(); break;
      case 'gate-close': closeAyahGate(); break;
      case 'open-tasbih': openTap('tasbih'); break;
      case 'tap-count': {
        var key = tapScreen === 'salawat' ? 'salawat' : 'tasbih';
        Store.bump(key, 1); vibrate(8);
        var s = Store.counterStats(key);
        $('#tap-num').textContent = s.today;
        if (s.today % 33 === 0) vibrate([20, 40, 20]);
        break;
      }
      case 'reset-tap': drawTap(); break;
      case 'toggle-prayer': Store.togglePrayer(t.dataset.p); renderPrayer(); break;
      case 'locate': locate(); break;
      case 'pick-city': pickCity(); break;
      case 'set-city': {
        var c = CITIES[+t.dataset.i];
        Store.setSetting('autoLocation', false);
        applyLocation(c[1], c[2], c[0], '', true);
        Store.setSetting('method', normMethod(c[3]));
        closeSheet(); renderPrayer(); scheduleAll(); break;
      }
      case 'set-place': {
        var pr = placeResults[+t.dataset.i];
        if (!pr) break;
        Store.setSetting('autoLocation', false);
        applyLocation(+pr.lat.toFixed(5), +pr.lng.toFixed(5), pr.name, pr.cc);
        closeSheet(); toast('تم تحديد الموقع: ' + pr.name); break;
      }
      case 'muadhin-preview': muadhinPreview(t.dataset.g, t.dataset.m); break;
      case 'preadhan-listen': preAdhanListen(); break;
      case 'muadhin-perprayer': {
        var on2 = !Store.settings().perPrayerMuadhin;
        Store.setSetting('perPrayerMuadhin', on2);
        if (on2) {   // أول مرة: كل صلاة تبدأ بنفس الاختيار الحالي (تقدر تغيّر كل واحدة)
          var cur0 = Store.settings().dayMuadhin || 'default';
          PER_PRAYER.forEach(function (g) { if (!Store.settings()[MUADHIN_GROUPS[g].setting]) Store.setSetting(MUADHIN_GROUPS[g].setting, cur0); });
        }
        muadhinStopPreview(); syncNative();
        document.querySelectorAll('.muadhin-day-wrap').forEach(function (w) { w.innerHTML = muadhinDayWrap(Store.settings()); });
        break;
      }
      case 'muadhin-pick': muadhinPick(t.dataset.g, t.dataset.m); break;
      case 'toggle-setting': {
        var k = t.dataset.key;
        var val = !Store.settings()[k];
        Store.setSetting(k, val);
        t.classList.toggle('on', val);
        scheduleAll();
        if (k === 'todBg' && window.WirdExtras) window.WirdExtras.refreshBg();
        if (k === 'bgRotate') { applySkin(); toast(val ? 'الخلفية هتتغير مع كل صلاة' : 'رجعت للخلفية المختارة'); }
        if (k === 'preAdhanSound') syncNative();
        if (k === 'adhanEnabled' && val) ensurePermission();
        if (k === 'autoLocation' && val) autoLocate(true);
        if (k === 'lockAyahEnabled' && val && nativeAvailable() && CAP.Tasneem.overlayStatus) CAP.Tasneem.overlayStatus().then(function (r) {
          if (r && !r.granted) { toast('فعّل «السماح بالظهور فوق التطبيقات» عشان الآية تظهر فوق الشاشة'); CAP.Tasneem.requestOverlay().catch(function () {}); }
        }).catch(function () {});
        if (k === 'floatEnabled') {
          webFloatSchedule();
          if (val && nativeAvailable() && CAP.Tasneem.overlayStatus) CAP.Tasneem.overlayStatus().then(function (r) {
            if (r && !r.granted) { toast('فعّل «السماح بالظهور فوق التطبيقات» عشان الأذكار تظهر على جنب الشاشة'); CAP.Tasneem.requestOverlay().catch(function () {}); }
          }).catch(function () {});
        }
        break;
      }
      case 'float-overlay':
        if (nativeAvailable() && CAP.Tasneem.requestOverlay) { toast('فعّل «نور القرآن» من القائمة ثم ارجع للتطبيق'); CAP.Tasneem.requestOverlay().catch(function () {}); }
        break;
      case 'float-test': floatTestOrFire(0); break;
      case 'ayah-overlay-test':
        if (nativeAvailable() && CAP.Tasneem.testAyahOverlay) CAP.Tasneem.testAyahOverlay().then(function (r) {
          if (r && r.granted === false) { toast('فعّل «السماح بالظهور فوق التطبيقات» ثم ارجع للتطبيق'); CAP.Tasneem.requestOverlay && CAP.Tasneem.requestOverlay(); }
        }).catch(function () {});
        break;
      case 'check-update': if (window.WirdUpdater) window.WirdUpdater.check(true); break;
      case 'index-tab': indexTab = t.dataset.t; renderIndex(); break;
      case 'open-page': openReader(+t.dataset.page); break;
      case 'goto-page': gotoPageSheet(); break;
      case 'do-goto': {
        var v = +$('#gp').value;
        if (v > 0 && v < 605) { closeSheet(); openReader(v); } else toast('اكتب رقم من 1 لـ 604');
        break;
      }
      case 'reader-close': closeReader(); if (activeTab === 'wird') renderWird(); break;
      case 'reader-font': cycleReaderZoom(); break;
      case 'reader-mushaf': toggleMushafStyle(); break;
      case 'page-ayahs': openPageAyahs(); break;
      case 'close-sheet': closeSheet(); break;
      case 'pa-play': {
        if (pageAudioPlaying && t.closest('.pa-item') && t.closest('.pa-item').classList.contains('playing')) {
          stopPageAudio(); break;                               // نفس الزر بيوقف لو الآية شغالة
        }
        var pq = Quran.page(readerPage) || [], pi = 0;
        for (var qi = 0; qi < pq.length; qi++) if (pq[qi].s === +t.dataset.s && pq[qi].a === +t.dataset.a) { pi = qi; break; }
        stopPageAudio();
        pageAudioQueue = pq;
        startPageAudioAt(pi);
        break;
      }
      case 'pa-stop': {
        stopPageAudio();
        document.querySelectorAll('.pa-item.playing').forEach(function (e) { e.classList.remove('playing'); });
        break;
      }
      case 'pa-fav': {
        var fs_ = +t.dataset.s, fa_ = +t.dataset.a;
        var on_ = Store.toggleFavorite(fs_, fa_, Quran.surahName(fs_) + ' — آية ' + fa_);
        t.textContent = on_ ? '❤️' : '🤍'; t.classList.toggle('on', on_);
        toast(on_ ? 'أُضيفت للمفضلة' : 'حُذفت من المفضلة');
        break;
      }
      case 'pa-note': paNoteSheet(t); break;
      case 'pa-note-save': {
        var nbox = paBox(t), ta = nbox && nbox.querySelector('textarea');
        if (!ta) break;
        Store.setNote(+t.dataset.s, +t.dataset.a, ta.value);
        nbox.innerHTML = '';
        var nb = document.querySelector('[data-action="pa-note"][data-s="' + t.dataset.s + '"][data-a="' + t.dataset.a + '"]');
        if (nb) nb.classList.toggle('on', !!ta.value.trim());
        toast('تم حفظ الملاحظة');
        break;
      }
      case 'pa-tafsir': paTafsir(t); break;
      case 'toggle-page-audio': togglePageAudio(); break;
      case 'stop-page-audio': stopPageAudioByUser(); break;
      case 'ap-surah': apSel = { s: +t.dataset.s, a: 0 }; renderAudioStartPicker(); break;
      case 'ap-ayah': apSel.a = +t.dataset.a; renderAudioStartPicker(); break;
      case 'ap-start': startFromPicker(); break;
      case 'page-next': nextPage(); break;
      case 'page-prev': prevPage(); break;
      case 'reader-bookmark': {
        var added = Store.toggleBookmark(readerPage, 'صفحة ' + readerPage);
        toast(added ? 'تمت إضافة العلامة' : 'تم حذف العلامة');
        drawReader(); break;
      }
      case 'new-khatma': openKhatmaSetup(); break;
      case 'khatma-mode': {
        khatmaSetupMode = t.dataset.m;
        openKhatmaSetup(true);
        break;
      }
      case 'confirm-khatma': {
        var startSel = $('#khatma-start').value;
        var startPage = startSel === 'start' ? 1 : JUZ_PAGES[+startSel - 1];
        var totalPages = 604 - startPage + 1;
        var perDay, juzWhole = 0;
        var startJuz = startSel === 'start' ? 1 : +startSel;
        if (khatmaSetupMode === 'days') {
          var daysEl = $('#khatma-days');
          var days = Math.max(1, +(daysEl ? daysEl.value : 30) || 30);
          perDay = Math.max(1, Math.ceil(totalPages / days));
          // لو الأجزاء المتبقية بتتقسم على الأيام بالتساوي → ورد بالجزء الكامل
          var leftJuz = 30 - startJuz + 1;
          if (days <= leftJuz && leftJuz % days === 0) juzWhole = leftJuz / days;
        } else {
          var perdayEl = $('#khatma-perday');
          var juzVal = +(perdayEl ? perdayEl.value : 1) || 1;
          perDay = Math.max(1, Math.round(juzVal * (604 / 30)));
          if (juzVal >= 1 && Math.floor(juzVal) === juzVal) juzWhole = juzVal;
        }
        Store.setSetting('wirdPagesPerDay', perDay);
        Store.startKhatma(perDay, startPage, juzWhole);
        closeSheet();
        toast('بدأت ختمة جديدة — تقبّل الله منك');
        go('wird');
        break;
      }
      case 'open-bookmarks': {
        var bs = Store.bookmarks();
        sheet('<h3 style="margin:0 0 14px">العلامات المرجعية</h3>' + (bs.length ?
          '<div class="list">' + bs.map(function (b) {
            return '<button class="item" data-action="open-page" data-page="' + b.page + '">' +
              '<span class="ic">🔖</span><span class="lb">' + b.label + '</span></button>'; }).join('') + '</div>'
          : '<div class="empty">لا توجد علامات بعد</div>'));
        break;
      }
      case 'open-settings': go('more'); break;
      case 'prayer-settings': go('more'); break;
      case 'open-stats': go('more'); break;
      case 'open-account': if (window.WirdAccount) window.WirdAccount.open(); else openAccountSheet(); break;
      case 'do-signin': {
        var ci = accCreds();
        if (!ci.email || !ci.pass) { accMsg('اكتب الإيميل وكلمة السر'); break; }
        accMsg('جارٍ الدخول…', true);
        CloudSync.signIn(ci.email, ci.pass).then(function () {
          toast('تم تسجيل الدخول'); closeSheet(); renderMore();
        }).catch(function (err) { accMsg(err.message || 'حصل خطأ'); });
        break;
      }
      case 'do-signup': {
        var cu = accCreds();
        if (!cu.email || !cu.pass) { accMsg('اكتب الإيميل وكلمة السر'); break; }
        if (cu.pass.length < 6) { accMsg('كلمة السر لازم تكون 6 حروف على الأقل'); break; }
        accMsg('جارٍ إنشاء الحساب…', true);
        CloudSync.signUp(cu.email, cu.pass).then(function () {
          toast('تم إنشاء الحساب وحفظ بياناتك'); closeSheet(); renderMore();
        }).catch(function (err) { accMsg(err.message || 'حصل خطأ'); });
        break;
      }
      case 'do-forgot': {
        var cf = accCreds();
        if (!cf.email) { accMsg('اكتب الإيميل الأول'); break; }
        CloudSync.resetPassword(cf.email).then(function () {
          accMsg('اتبعتلك رسالة على إيميلك لتغيير كلمة السر', true);
        }).catch(function (err) { accMsg(err.message || 'حصل خطأ'); });
        break;
      }
      case 'do-signout':
        CloudSync.signOut().then(function () { toast('تم تسجيل الخروج'); renderMore(); });
        break;
      case 'sync-now':
        toast('بيتزامن…');
        CloudSync.pushNow().then(function () { toast('تم التزامن ✓'); renderMore(); });
        break;
      case 'backup': {
        var data = Store.exportAll();
        sheet('<h3>نسخة احتياطية</h3><p style="font-size:13px;color:#6B7F76">انسخ النص ده واحتفظ بيه:</p>' +
          '<textarea style="width:100%;height:150px;font-size:11px" readonly>' + esc(data) + '</textarea>');
        break;
      }
      case 'restore':
        sheet('<h3>استرجاع نسخة</h3><textarea id="restore-box" style="width:100%;height:150px;font-size:11px"></textarea>' +
          '<button class="btn btn-primary" style="width:100%;margin-top:12px" data-action="do-restore">استرجاع</button>');
        break;
      case 'do-restore':
        if (Store.importAll($('#restore-box').value)) { toast('تم الاسترجاع'); closeSheet(); go('wird'); }
        else toast('النص غير صالح');
        break;
    }
  });

  document.addEventListener('input', function (e) {
    var dm = e.target.closest && e.target.closest('[data-action="custom-bg-dim"]');
    if (dm) { document.documentElement.style.setProperty('--custom-dim', String(+dm.value / 100)); return; }
    var t = e.target.closest && e.target.closest('[data-action="place-search"]');
    if (!t) return;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () { searchPlaces(t.value); }, 450);
  });

  document.addEventListener('change', function (e) {
    var t = e.target.closest('[data-action]');
    if (!t) return;
    switch (t.dataset.action) {
      case 'custom-bg-pick': pickCustomBg(t.files && t.files[0]); t.value = ''; break;
      case 'custom-bg-dim': Store.setSetting('customBgDim', +t.value); applyCustomDim(); break;
      case 'ui-color-pick': Store.setSetting(t.dataset.k, t.value); applyUiColors(); markUiSwatches(); if (t.dataset.k === 'lockAyahColor') { refreshLockPrev(); syncNative(); } break;
      case 'set-method': Store.setSetting('method', t.value); renderPrayer(); scheduleAll(); break;
      case 'set-asr': Store.setSetting('asr', t.value); renderPrayer(); scheduleAll(); break;
      case 'set-wird': {
        var k = Store.khatma(); k.pagesPerDay = +t.value;
        Store.setSetting('wirdPagesPerDay', +t.value); Store.save(); renderMore(); break;
      }
      case 'set-font': Store.setSetting('quranFontSize', +t.value); applyAyahFont(); toast('تم تغيير حجم الخط'); break;
      case 'set-rem-time': {
        var rv = /^\d{1,2}:\d{2}$/.test(t.value) ? t.value : '';
        if (!rv) break;
        Store.setSetting(t.dataset.key, rv);
        if (t.dataset.key === 'smartReminder') Store.setSetting('wirdReminder', true);
        scheduleAll(); toast('تم حفظ وقت التذكير ' + rv);
        break;
      }
      case 'set-preadhan': Store.setSetting('preAdhanMin', +t.value); scheduleAll(); toast(+t.value ? 'هينبّهك قبل الأذان بـ ' + t.value + ' دقيقة' : 'تم إيقاف التنبيه قبل الأذان'); break;
      case 'set-salawat-every': Store.setSetting('periodicSalawatMin', +t.value); scheduleAll(); toast('الصلاة على النبي كل ' + t.value + ' دقيقة'); break;
      case 'open-notif-access':
        toast('فعّل «نور القرآن» من القائمة ثم ارجع للتطبيق');
        if (nativeAvailable() && CAP.Tasneem.openNotificationAccess) CAP.Tasneem.openNotificationAccess().catch(function () {});
        break;
      case 'set-float-every': {
        Store.setSetting('floatEveryMin', +t.value);
        if (!Store.settings().floatEnabled) { Store.setSetting('floatEnabled', true); renderMore(); }
        syncNative(); webFloatSchedule();
        toast('الأذكار هتظهر واحد ورا التاني، ' + floatLabel(+t.value));
        break;
      }
      case 'set-skin': Store.setSetting('bgSkin', t.value); applySkin(); toast('تم تغيير التصميم'); break;
      case 'set-periodic': Store.setSetting('periodicEveryMin', +t.value); scheduleAll(); break;
      case 'set-cooldown': Store.setSetting('unlockCooldownMin', +t.value); break;
      case 'set-hijri': Store.setSetting('hijriOffset', +t.value); renderMore(); break;
      case 'set-lang': if (window.I18N) window.I18N.set(t.value); break;
      case 'set-reciter-select': Store.setSetting('reciter', t.value); stopAyahAudio(); syncNative(); setTimeout(syncOverlayData, 500); refreshWidgetNative(); toast('تم اختيار ' + Quran.reciterName(t.value)); break;
      case 'set-phrase': {
        if (tapScreen === 'tasbih') { Store.raw().tasbihPhrase = t.value; Store.save(); }
        $('#tap-phrase').textContent = t.value; break;
      }
    }
  });

  function gotoPageSheet() {
    sheet('<h3 style="margin:0 0 12px">اذهب إلى صفحة</h3>' +
      '<input type="number" id="gp" min="1" max="604" placeholder="1 - 604" style="width:100%;max-width:100%">' +
      '<button class="btn btn-primary" style="width:100%;margin-top:12px" data-action="do-goto">اذهب</button>');
  }

  function doDownloadReciter() {
    if (!Quran.ready()) { toast('نزّل المصحف أولًا'); return; }
    var key = Store.settings().reciter || 'yasser';
    var name = Quran.reciterName(key);
    sheet('<h3 style="margin:0 0 8px">تنزيل تلاوة ' + esc(name) + '</h3>' +
      '<p style="font-size:13.5px;line-height:1.9;color:#6B7F76">هيتم تنزيل آيات القارئ على الجهاز مرة واحدة، وبعد اكتمال التنزيل تقدر تسمع المصحف بدون إنترنت. حجم التلاوة كبير، فلا تقفل التطبيق أثناء التنزيل.</p>' +
      '<div class="bar"><i id="rec-dl-bar"></i></div><div id="rec-dl-msg" style="font-size:13px">جارٍ البدء…</div>');
    Quran.downloadReciter(key, function (p, msg) {
      var b=$('#rec-dl-bar'), m=$('#rec-dl-msg');
      if(b) b.style.width=p+'%'; if(m) m.textContent=msg;
    }).then(function(r){
      toast(r && r.failed ? ('تم تنزيل تلاوة ' + name + ' ما عدا ' + r.failed + ' آية — اضغط تنزيل تاني لإكمالها') : ('تم تنزيل تلاوة ' + name + ' ✓'));
      syncOverlayData();
      closeSheet();
    }).catch(function(err){
      var m=$('#rec-dl-msg');
      if(m) m.innerHTML='<span style="color:#A8462F">تعذّر إكمال تنزيل التلاوة.<br>'+esc(err && err.message ? err.message : 'خطأ غير معروف')+'</span>';
    });
  }

  function doDownload() {
    sheet('<h3 style="margin:0 0 8px">تنزيل المصحف</h3>' +
      '<p style="font-size:13.5px;line-height:1.9;color:#6B7F76">هيتحمّل مرة واحدة بس (حوالي ٢ ميجا)، وبعدها التطبيق هيشتغل من غير إنترنت خالص.</p>' +
      '<div class="bar"><i id="dl-bar"></i></div><div id="dl-msg" style="font-size:13px">جارٍ البدء…</div>');
    Quran.download(function (p, msg) {
      var b = $('#dl-bar'), m = $('#dl-msg');
      if (b) b.style.width = p + '%';
      if (m) m.textContent = msg;
    }).then(function () {
      toast('تم تنزيل المصحف ✓');
      closeSheet(); go(activeTab === 'more' ? 'more' : 'wird');
    }).catch(function (err) {
      var m = $('#dl-msg');
      if (m) m.innerHTML = '<span style="color:#A8462F">فشل التنزيل — تأكد من الإنترنت وجرّب تاني.<br>' + esc(err.message) + '</span>';
    });
  }

  /* =========================================================
     الإقلاع
     ========================================================= */
  var backPressedOnce = false, backTimer = null;
  function handleBackButton() {
    // أولوية إغلاق أي نافذة/شاشة مفتوحة فوق الشاشة الرئيسية
    if (window.WirdAccount && window.WirdAccount.onboardOpen()) { window.WirdAccount.closeOnboard(); return; }
    if (window.WirdAccount && window.WirdAccount.isOpen()) { window.WirdAccount.close(); return; }
    if ($('#reader').classList.contains('open')) { closeReader(); return; }
    if (window.WirdExtras && window.WirdExtras.back()) return;
    if ($('#ayah-gate').classList.contains('open')) { closeAyahGate(); return; }
    if ($('#sheet').classList.contains('open')) { closeSheet(); return; }
    if (catState) { catState = null; go('adhkar'); return; }
    if (tapScreen) { tapScreen = null; go('adhkar'); return; }
    if (activeTab !== 'wird') { go('wird'); return; }

    // من الشاشة الرئيسية: أول ضغطة تعرض الدعاء، والضغطة التانية خلال ٣ ثواني تخرج فعليًا
    if (backPressedOnce) {
      CAP.App.exitApp();
      return;
    }
    backPressedOnce = true;
    $('#exit-dua').innerHTML =
      '<div class="t">🤲 ' + EXIT_DUA + '</div>' +
      '<div class="h">اضغط رجوع مرة أخرى للخروج</div>';
    $('#exit-dua').classList.add('open');
    clearTimeout(backTimer);
    backTimer = setTimeout(function () {
      backPressedOnce = false;
      $('#exit-dua').classList.remove('open');
    }, 3000);
  }

  /* نقاط دخول يستخدمها ✨ PLUS */
  window.TasneemApp = {
    openPage: function (p) { openReader(+p); },
    openWird: function () { var kw = Store.khatma(); openReader(kw.currentPage, true); },
    rescheduleReminders: function () { scheduleAll(); }
  };

  /* تنزيل تلاوة القارئ تلقائيًا أول مرة (يُكمل من حيث وقف) عشان التلاوة تشتغل بدون نت */
  /* يجهّز بيانات كارت الآية فوق الشاشة للعمل بدون نت: التفسير + ملفات صوت القارئ المحمّل */
  function syncOverlayData() {
    if (!Quran.ready()) return;
    Quran.ensureTafsirPack().then(function () { return nativeAvailable() ? Quran.syncNativeAudio(Store.settings().reciter || 'yasser') : null; }).catch(function () {});
  }

  function autoDownloadReciter() {
    var st = Store.settings();
    if (st.offlineMode || window.__autoDl || !Quran.ready()) return;
    var key = st.reciter || 'yasser';
    Quran.audioCacheInfo(key).then(function (info) {
      if (info.count >= Quran.TOTAL_AYAHS - 20) return;
      window.__autoDl = true;
      var bar = document.createElement('div');
      bar.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:9999;background:#0B211B;color:#fff;border-radius:12px;padding:8px 12px;font-size:12.5px;text-align:center;opacity:.92;pointer-events:none';
      bar.textContent = 'جارٍ تنزيل التلاوة للأوفلاين…';
      document.body.appendChild(bar);
      Quran.downloadReciter(key, function (p) { bar.textContent = 'تنزيل التلاوة للأوفلاين ' + p + '%'; })
        .then(function (r) {
          if (r && r.failed) { window.__autoDl = false; return; }   // ناقص: يكمّل في المرة الجاية
          toast('اكتمل تنزيل التلاوة — تشتغل بدون إنترنت ✓'); syncOverlayData();
        })
        .catch(function () { window.__autoDl = false; })
        .then(function () { if (bar.parentNode) bar.parentNode.removeChild(bar); });
    }).catch(function () {});
  }
  window.addEventListener('online', function () { setTimeout(autoDownloadReciter, 1500); setTimeout(syncOverlayData, 3000); });

  function boot() {
    applySkin(); loadCustomBg(); webFloatSchedule();
    if (window.WirdExtras) window.WirdExtras.init();
    applyAyahFont();
    bindReaderSwipe();
    Quran.load().then(function () {
      go('wird');
      if (window.WirdAccount) window.WirdAccount.init();
      setTimeout(autoDownloadReciter, 4000);
      setTimeout(syncOverlayData, 2500);
      if (Store.settings().lat !== null) { todayTimes = computeTimes(); scheduleAll(); }
      setTimeout(function () { autoLocate(true); }, 1500);
      if (nativeAvailable()) {
        CAP.Tasneem.start().then(syncNative).catch(function () {});
        pullNativeCounts();
        // مرة واحدة: صلاحية الإشعارات (أندرويد 13+) ثم استثناء البطارية — من غيرهم سامسونج بتقتل خدمة فتح الهاتف
        if (!Store.settings().notifAsked) {
          Store.setSetting('notifAsked', true);
          if (CAP.LocalNotifications && CAP.LocalNotifications.requestPermissions) CAP.LocalNotifications.requestPermissions().catch(function () {});
        }
        if (!Store.settings().batteryAsked) {
          Store.setSetting('batteryAsked', true);
          setTimeout(function () { CAP.Tasneem.requestIgnoreBattery && CAP.Tasneem.requestIgnoreBattery().catch(function () {}); }, 6000);
        }
        if (!Store.settings().bgGuide119) {   // V119: مرة واحدة لكل المستخدمين (حتى اللي رفضوا طلب البطارية قبل كده)
          Store.setSetting('bgGuide119', true);
          setTimeout(function () { showBgGuide(); }, 9000);
        }
        if (!Store.settings().phoneAsked) {   // عشان نعرف إن في مكالمة/رنين حتى لو الفون صامت
          Store.setSetting('phoneAsked', true);
          setTimeout(function () { CAP.Tasneem.requestPhonePermission && CAP.Tasneem.requestPhonePermission().catch(function () {}); }, 3000);
        }
        if (!Store.settings().callAccessAsked && CAP.Tasneem.callDetectionStatus) {   // مرة واحدة: كشف مكالمات التطبيقات (واتساب…)
          Store.setSetting('callAccessAsked', true);
          setTimeout(function () {
            CAP.Tasneem.callDetectionStatus().then(function (r) {
              if (r && r.enabled) return;
              if (window.confirm('عشان ورد ميصلّيش على النبي ولا يأذّن وقت مكالمات واتساب أو تليجرام أو ماسنجر، فعّل «الوصول إلى الإشعارات» لورد. تفتح الإعدادات دلوقتي؟'))
                CAP.Tasneem.openNotificationAccess().catch(function () {});
            }).catch(function () {});
          }, 9000);
        }
        if (!Store.settings().widgetPinAsked) {
          Store.setSetting('widgetPinAsked', true);
          CAP.Tasneem.requestPinWidget && CAP.Tasneem.requestPinWidget().catch(function () {});
        }
      }
      if (CAP && CAP.LocalNotifications) {
        CAP.LocalNotifications.createChannel &&
        CAP.LocalNotifications.createChannel({ id: 'adhan', name: 'الأذان', importance: 5,
          sound: 'adhan.mp3', visibility: 1, vibration: true }).catch(function () {});
        CAP.LocalNotifications.createChannel &&
        /* V120: القناة القديمة 'dhikr' أهميتها 3 (بتنزل في الشريط بس من غير ما تظهر فوق الشاشة) وأندرويد مابيسمحش نغيّر أهمية قناة موجودة، فعملنا قناة جديدة أهميتها 4 (تظهر فوق زي واتساب) */
        CAP.LocalNotifications.deleteChannel &&
        CAP.LocalNotifications.deleteChannel({ id: 'dhikr' }).catch(function () {});
        CAP.LocalNotifications.createChannel &&
        CAP.LocalNotifications.createChannel({ id: 'dhikr_v2', name: window.I18N ? window.I18N.tr('الأذكار') : 'الأذكار', importance: 4,
          visibility: 1, vibration: true }).catch(function () {});
        CAP.LocalNotifications.registerActionTypes &&
        CAP.LocalNotifications.registerActionTypes({
          types: [
            { id: 'DHIKR_ACTIONS', actions: [{ id: 'markRead', title: window.I18N ? window.I18N.tr('تمّت القراءة ✓') : 'تمّت القراءة ✓' }] },
            { id: 'ADHAN_ACTIONS', actions: [{ id: 'stopAdhan', title: window.I18N ? window.I18N.tr('⏹ إيقاف الأذان') : '⏹ إيقاف الأذان', destructive: true }] }
          ]
        }).catch(function () {});
        CAP.LocalNotifications.addListener && CAP.LocalNotifications.addListener(
          'localNotificationActionPerformed', onNotificationAction);
      }
      if (CAP && CAP.App) {
        CAP.App.addListener('backButton', handleBackButton);
      }
      // تحديث المواقيت عند تغيّر اليوم
      setInterval(function () {
        var d = Store.today();
        if (window.__lastDay && window.__lastDay !== d) { todayTimes = computeTimes(); scheduleAll(); go(activeTab); }
        window.__lastDay = d;
      }, 60000);
      window.__lastDay = Store.today();
    });
  }

  var booted = false;
  function bootOnce() { if (booted) return; booted = true; boot(); }
  document.addEventListener('DOMContentLoaded', bootOnce);
  if (document.readyState !== 'loading') bootOnce();
})();
