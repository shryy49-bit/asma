/* ورد V93/V94 — بحث وفهرس · تقويم الصيام + تذكير ليلة الصيام · وضع التبسيط · وضع الكفيف · تذكير ذكي · ودجت
   (النسخة الأولى كانت خمس ميزات:
   1) بحث في القرآن + فهرس مواضيع   2) تقويم الصيام والأيام البيض   3) وضع التبسيط
   4) تذكير ذكي بالورد   5) نشر بيانات ودجت الشاشة الرئيسية (أندرويد))
   بيعتمد على window.WirdExtras.ui (من wird-features.js) */
(function (global) {
  'use strict';

  function U() { return global.WirdExtras.ui; }
  function B() { return U().B(); }
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return U().esc(s); }
  function toast(m) { U().toast(m); }
  function nat() { return B().nat ? B().nat() : null; }
  function arr(k) { var l = Store.raw()[k]; return Array.isArray(l) ? l : []; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function hm(m) { return pad(Math.floor(m / 60)) + ':' + pad(m % 60); }

  /* =========================================================
     1) بحث في القرآن + فهرس المواضيع
     الفهرس: كل آية اتراجعت أرقامها وعبارتها على نص المصحف المرفق.
     ========================================================= */
  var TOPICS = [["الصبر", [[2, 153], [2, 155], [3, 200], [8, 46], [39, 10], [11, 115], [16, 127], [42, 43], [103, 3], [2, 156]]], ["الرزق", [[11, 6], [65, 2], [65, 3], [51, 22], [51, 58], [29, 60], [71, 10], [71, 11], [7, 96], [67, 15]]], ["الأمل والفرج", [[39, 53], [12, 87], [94, 5], [94, 6], [65, 7], [2, 286], [3, 139], [9, 40], [93, 3], [2, 214]]], ["التوكل", [[3, 159], [3, 173], [65, 3], [9, 129], [14, 12], [25, 58], [39, 38], [3, 160], [11, 123]]], ["الشكر", [[14, 7], [2, 152], [31, 12], [27, 40], [16, 18], [55, 13], [2, 172], [34, 13]]], ["التوبة والاستغفار", [[66, 8], [4, 110], [3, 135], [25, 70], [11, 3], [24, 31], [42, 25], [2, 222], [4, 17]]], ["الدعاء", [[2, 186], [40, 60], [7, 55], [7, 180], [27, 62], [21, 87], [21, 83], [2, 201], [3, 8], [14, 40], [25, 74]]], ["الطمأنينة وذكر الله", [[13, 28], [48, 4], [33, 41], [29, 45], [89, 27], [20, 124], [18, 28], [3, 191]]], ["بر الوالدين", [[17, 23], [17, 24], [31, 14], [46, 15], [31, 15], [4, 36], [29, 8], [14, 41]]], ["الرحمة والمغفرة", [[7, 156], [15, 49], [6, 54], [40, 7], [3, 133], [21, 107], [57, 21], [4, 110]]], ["الخوف والقلق", [[2, 38], [10, 62], [41, 30], [20, 46], [20, 68], [28, 7], [2, 262], [6, 82], [106, 4], [8, 2]]], ["الصلاة", [[2, 45], [2, 238], [20, 14], [29, 45], [23, 1], [23, 2], [4, 103], [11, 114], [17, 78], [62, 9], [70, 23]]], ["الصدقة والإنفاق", [[2, 261], [2, 274], [3, 92], [57, 7], [34, 39], [2, 271], [64, 16], [9, 103], [76, 8], [2, 267]]], ["العلم والتفكّر", [[20, 114], [58, 11], [39, 9], [35, 28], [96, 1], [3, 190], [16, 43], [47, 24], [38, 29], [12, 76]]], ["التقوى", [[2, 197], [49, 13], [3, 102], [65, 4], [64, 16], [7, 26], [33, 70], [8, 29], [2, 183]]], ["حسن الخلق", [[3, 134], [41, 34], [7, 199], [25, 63], [17, 53], [49, 11], [49, 12], [31, 18], [16, 90], [68, 4]]]];

  var QS = { idx: null, loading: false, q: '', res: [], shown: 0, timer: 0 };

  function nz(s) {
    return String(s || '').replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\ufeff]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();
  }
  /* هيكل الحروف: بيتجاهل ألف المد والواو والياء والهمزة عشان اختلاف الرسم (الصلاة/الصلوة) */
  function loose(s) { return nz(s).replace(/[اويءئؤ]/g, ''); }

  function loadIdx() {
    if (QS.idx) return Promise.resolve(QS.idx);
    if (QS.loading) return QS.loading;
    QS.loading = fetch('data/quran.json').then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (j) {
      var out = [];
      j.forEach(function (x) {
        var s = +x.surah, a = +x.ayah, n = nz(x.text_clean);
        if (s !== 1 && a === 1) n = n.replace(/^بسم الله الرحمن الرحيم\s*/, '');
        out.push({ s: s, a: a, n: n, l: loose(n) });
      });
      QS.idx = out; QS.loading = false; return out;
    }).catch(function (e) { QS.loading = false; throw e; });
    return QS.loading;
  }

  function runSearch(q) {
    var words = nz(q).split(' ').filter(function (w) { return w.length; });
    QS.q = q;
    if (!words.length || nz(q).length < 2) { QS.res = []; QS.shown = 0; drawResults(); return; }
    var lw = words.map(function (w) { return loose(w.replace(/^ال(?=.{3,})/, '')); }).filter(function (w) { return w.length; });
    if (!lw.length) { QS.res = []; drawResults(); return; }
    var exact = [], rest = [], nq = nz(q);
    QS.idx.forEach(function (x) {
      for (var i = 0; i < lw.length; i++) if (x.l.indexOf(lw[i]) < 0) return;
      (x.n.indexOf(nq) >= 0 ? exact : rest).push(x);
    });
    QS.res = exact.concat(rest); QS.shown = 30; QS.words = lw;
    drawResults();
  }

  function hiText(item, ay) {
    var t = ay.t, ut = t.split(' '), ct = item.n.split(' ');
    if (ut.length !== ct.length || !QS.words) return esc(t);
    return ut.map(function (w, i) {
      var hit = QS.words.some(function (q) { return loose(ct[i]).indexOf(q) >= 0; });
      return hit ? '<mark class="qs-mk">' + esc(w) + '</mark>' : esc(w);
    }).join(' ');
  }

  function ayahCard(s, a, item) {
    var ay = U().ayahOf(s, a); if (!ay) return '';
    var shown = item ? hiText(item, ay) : esc(ay.t);
    var ref = U().surahNm(s) + ' • آية ' + a + ' • ص ' + ay.p;
    var copy = '﴿' + ay.t + '﴾ [' + U().surahNm(s) + ': ' + a + ']';
    return '<div class="qs-it"><div class="qs-ref">' + esc(ref) + '</div><div class="qs-t">' + shown + '</div>' +
      '<div class="qs-bt"><button data-x="qs-open" data-p="' + ay.p + '">📖 افتح</button>' +
      '<button data-x="share-ayah" data-s="' + s + '" data-a="' + a + '" data-n="1">🖼 بطاقة</button>' +
      '<button data-x="copy" data-t="' + esc(copy) + '">📋 نسخ</button></div></div>';
  }

  function drawResults() {
    var box = $('#qs-res'); if (!box) return;
    if (!QS.q || nz(QS.q).length < 2) { box.innerHTML = topicChips(); return; }
    if (!QS.res.length) { box.innerHTML = '<div class="qs-empty">مفيش نتيجة للكلمة دي. جرّب كلمة تانية أو كلمة أقصر.</div>'; return; }
    var html = '<div class="qs-cnt">' + QS.res.length + ' آية</div>';
    for (var i = 0; i < Math.min(QS.shown, QS.res.length); i++) html += ayahCard(QS.res[i].s, QS.res[i].a, QS.res[i]);
    if (QS.shown < QS.res.length) html += '<button class="wx-chip qs-more" data-x="qs-more">عرض المزيد</button>';
    box.innerHTML = html;
  }

  function topicChips() {
    return '<div class="wx-sec">فهرس المواضيع</div><div class="qs-chips">' + TOPICS.map(function (t, i) {
      return '<button class="wx-chip" data-x="qs-topic" data-i="' + i + '">' + esc(t[0]) + ' <small>(' + t[1].length + ')</small></button>';
    }).join('') + '</div><p class="wx-p qs-note">الفهرس مكتوب يدويًا من آيات اتراجعت أرقامها ونصها على المصحف المرفق. التصنيف للتذكير والتدبّر وليس تفسيرًا.</p>';
  }

  function openTopic(i) {
    var t = TOPICS[i]; if (!t) return;
    var box = $('#qs-res'); if (!box) return;
    box.innerHTML = '<button class="wx-chip" data-x="qs-back">◀ كل المواضيع</button><div class="wx-sec">' + esc(t[0]) + '</div>' +
      t[1].map(function (p) { return ayahCard(p[0], p[1], null); }).join('');
    box.scrollTop = 0;
  }

  function openSearch() {
    U().wxShow('qsearch', 'بحث في القرآن',
      '<div class="qs-bar"><input type="search" id="qs-q" placeholder="اكتب كلمة (مثلاً: الصبر، رحمة، نور)" autocomplete="off" enterkeyhint="search"></div>' +
      '<div id="qs-res" class="qs-res"></div>');
    QS.q = ''; QS.res = [];
    drawResults();
    var inp = $('#qs-q'); if (inp) setTimeout(function () { try { inp.focus(); } catch (e) {} }, 250);
    loadIdx().catch(function () {
      var b = $('#qs-res'); if (b) b.innerHTML = '<div class="qs-empty">تعذّر تحميل نص البحث. الفهرس الموضوعي لسه شغّال.</div>' + topicChips();
    });
  }

  document.addEventListener('input', function (e) {
    var t = e.target; if (!t || t.id !== 'qs-q') return;
    var v = t.value;
    clearTimeout(QS.timer);
    QS.timer = setTimeout(function () {
      if (nz(v).length < 2) { QS.q = v; QS.res = []; drawResults(); return; }
      loadIdx().then(function () { runSearch(v); }).catch(function () {
        var b = $('#qs-res'); if (b) b.innerHTML = '<div class="qs-empty">تعذّر تحميل نص البحث.</div>';
      });
    }, 250);
  });

  /* =========================================================
     2) تقويم الصيام والأيام البيض
     ========================================================= */
  var FC = { off: 0 };
  var DOW = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];

  function hij(date) {
    var off = (Store.settings().hijriOffset || 0);
    var d = new Date(date.getFullYear(), date.getMonth(), date.getDate() + off, 12);
    var o = {};
    new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric' })
      .formatToParts(d).forEach(function (p) { if (p.type !== 'literal') o[p.type] = parseInt(p.value, 10); });
    return { d: o.day, m: o.month, y: o.year };
  }
  function hijText(date) {
    var off = (Store.settings().hijriOffset || 0);
    var d = new Date(date.getFullYear(), date.getMonth(), date.getDate() + off, 12);
    try { return new Intl.DateTimeFormat('ar-u-ca-islamic-umalqura', { day: 'numeric', month: 'long' }).format(d); } catch (e) { return ''; }
  }

  /* نوع اليوم: no = الصيام حرام، ram = رمضان (فرض)، white = أيام بيض، mt = اثنين/خميس */
  function dayInfo(date) {
    var h = hij(date), wd = date.getDay(), tags = [], label = '';
    if (h.m === 10 && h.d === 1) return { no: true, label: 'عيد الفطر', h: h };
    if (h.m === 12 && h.d === 10) return { no: true, label: 'عيد الأضحى', h: h };
    if (h.m === 12 && h.d >= 11 && h.d <= 13) return { no: true, label: 'أيام التشريق', h: h };
    if (h.m === 9) return { ram: true, label: 'رمضان', h: h, tags: [] };
    if (h.d >= 13 && h.d <= 15) tags.push('white');
    if (wd === 1 || wd === 4) tags.push('mt');
    return { tags: tags, h: h, sunnah: tags.length > 0 };
  }
  function tagLabel(info) {
    if (info.no) return info.label + ' — الصيام حرام';
    if (info.ram) return 'رمضان — صيام فرض';
    var l = [];
    if (info.tags.indexOf('white') >= 0) l.push('من الأيام البيض');
    if (info.tags.indexOf('mt') >= 0) l.push('اثنين/خميس');
    return l.join(' + ');
  }
  function fastLog() { var l = Store.raw().fastLog; return l && typeof l === 'object' && !Array.isArray(l) ? l : {}; }
  function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }

  function streaks() {
    var log = fastLog(), now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    /* متتالي (أيام تقويمية) */
    var cur = 0, d = log[ymd(today)] ? today : addDays(today, -1);
    while (log[ymd(d)]) { cur++; d = addDays(d, -1); }
    var best = 0, run = 0, keys = Object.keys(log).sort();
    for (var i = 0; i < keys.length; i++) {
      if (i > 0) {
        var a = new Date(keys[i - 1] + 'T12:00:00'), b = new Date(keys[i] + 'T12:00:00');
        run = Math.round((b - a) / 86400000) === 1 ? run + 1 : 1;
      } else run = 1;
      if (run > best) best = run;
    }
    /* تتابع الأيام المستحبة (بنعدّي الأيام اللي مش مستحبة) */
    var sun = 0, k = 0;
    for (var back = 0; back < 400; back++) {
      var dd = addDays(today, -back), info = dayInfo(dd);
      if (!info.sunnah) continue;
      if (log[ymd(dd)]) sun++;
      else if (back === 0) continue;   // النهارده لسه ممكن يتصام
      else break;
      k++;
    }
    return { cur: cur, best: best, sun: sun, total: keys.length };
  }

  function nextFasts() {
    var out = [], now = new Date(), start = new Date(now.getFullYear(), now.getMonth(), now.getDate()), log = fastLog();
    for (var i = 0; i < 70 && out.length < 3; i++) {
      var d = addDays(start, i), info = dayInfo(d);
      if (!info.sunnah) continue;
      if (i === 0 && log[ymd(d)]) continue;
      out.push({ d: d, info: info });
    }
    return out;
  }

  function maghribPassed() {
    try { var t = B().todayTimes && B().todayTimes(); return !!(t && t.maghrib && new Date() >= t.maghrib); } catch (e) { return false; }
  }

  function fcDraw() {
    var now = new Date(), base = new Date(now.getFullYear(), now.getMonth() + FC.off, 1);
    var first = base.getDay(), lead = (first + 1) % 7, days = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
    var log = fastLog(), todayK = ymd(now), tomorrow = dayInfo(addDays(now, 1)), cells = '';
    for (var i = 0; i < lead; i++) cells += '<span class="fc-c fc-e"></span>';
    var monthCount = 0;
    for (var d = 1; d <= days; d++) {
      var dt = new Date(base.getFullYear(), base.getMonth(), d), k = ymd(dt), info = dayInfo(dt), cls = 'fc-c';
      if (info.no) cls += ' fc-no'; else if (info.ram) cls += ' fc-ram';
      if (info.tags && info.tags.indexOf('white') >= 0) cls += ' fc-w';
      if (info.tags && info.tags.indexOf('mt') >= 0) cls += ' fc-m';
      if (log[k]) { cls += ' fc-on'; monthCount++; }
      if (k === todayK) cls += ' fc-today';
      cells += '<button class="' + cls + '" data-x="fc-day" data-k="' + k + '"><b>' + d + '</b><i>' + info.h.d + '</i>' +
        (log[k] ? '<u>✓</u>' : (info.no ? '<u>✕</u>' : '')) + '</button>';
    }
    var hi = hij(base), hj = hij(new Date(base.getFullYear(), base.getMonth() + 1, 0));
    var title = base.toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' }) + ' — ' + hijText(base).replace(/^\S+\s*/, '') + (hi.m !== hj.m ? ' ← ' + hijText(new Date(base.getFullYear(), base.getMonth() + 1, 0)).replace(/^\S+\s*/, '') : '');
    var st = streaks(), nf = nextFasts();
    var hnow = hij(maghribPassed() ? addDays(now, 1) : now);
    var banner = '';
    if (tomorrow.sunnah) banner = '<div class="fc-ban">بكرة ' + DOW[(addDays(now, 1).getDay() + 1) % 7] + ' — ' + tagLabel(tomorrow) + '. انوِ الصيام من الليلة 🤍</div>';
    var loc = Store.settings().lat !== null && Store.settings().lat !== undefined;
    var html = banner +
      '<div class="fc-head"><button class="wx-chip" data-x="fc-prev">▶</button><div class="fc-t">' + esc(title) + '</div><button class="wx-chip" data-x="fc-next">◀</button></div>' +
      '<div class="fc-dow">' + DOW.map(function (n) { return '<span>' + n.slice(0, 3) + '</span>'; }).join('') + '</div>' +
      '<div class="fc-grid">' + cells + '</div>' +
      '<div class="fc-leg"><span><i class="lg lg-w"></i> أيام بيض (١٣–١٥)</span><span><i class="lg lg-m"></i> اثنين/خميس</span><span><i class="lg lg-r"></i> رمضان</span><span><i class="lg lg-n"></i> ممنوع</span></div>' +
      '<div class="fc-stats"><div><b>' + st.cur + '</b>أيام متتالية دلوقتي</div><div><b>' + st.best + '</b>أطول تتابع</div><div><b>' + st.sun + '</b>أيام مستحبة متتالية</div><div><b>' + monthCount + '</b>صمت الشهر ده</div></div>' +
      '<div class="item sm-row"><span class="lb">🔔 تذكير بليلة الصيام</span><button class="switch' + (Store.settings().fastReminder ? ' on' : '') + '" data-x="fast-toggle" role="switch" aria-checked="' + (!!Store.settings().fastReminder) + '" aria-label="تذكير بليلة الصيام"><i></i></button></div>' +
      (Store.settings().fastReminder ? '<div class="sm-row"><label for="fc-time">وقت التذكير</label><input type="time" id="fc-time" value="' + esc(Store.settings().fastRemTime || '21:00') + '"></div>' : '') +
      '<div class="wx-sec">الصيام المستحب الجاي</div>' + nf.map(function (x) {
        return '<div class="fc-nx">' + DOW[(x.d.getDay() + 1) % 7] + ' ' + x.d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' }) + ' — ' + hijText(x.d) + '<small>' + esc(tagLabel(x.info)) + '</small></div>';
      }).join('') +
      '<p class="wx-p qs-note">دلوقتي: ' + hijText(maghribPassed() ? addDays(now, 1) : now) + ' ' + hnow.y + 'هـ' +
      (loc ? (maghribPassed() ? ' (بعد المغرب دخل اليوم الهجري الجديد)' : '') : ' — حدّد موقعك من الصلاة عشان اليوم الهجري يتغيّر مع المغرب') +
      '. التقويم أم القرى وممكن يختلف يوم عن الرؤية؛ عدّله من «المزيد ← فرق التاريخ الهجري». اضغط على اليوم عشان تعلّم إنك صمته.</p>';
    U().wxBody(html);
  }
  /* تذكير ليلة الصيام: إشعار قبل كل يوم صيام مستحب بليلة (٢١ يوم قدّام، بحد أقصى ٩ إشعارات — ids 1310..1318) */
  function fastNotifs(list) {
    var st = Store.settings(); if (!st.fastReminder) return;
    var tm = String(st.fastRemTime || '21:00').split(':'), H = parseInt(tm[0], 10), M = parseInt(tm[1], 10);
    if (isNaN(H)) H = 21; if (isNaN(M)) M = 0;
    var now = new Date(), n = 0;
    for (var i = 1; i <= 21 && n < 9; i++) {
      var d = addDays(now, i), info = dayInfo(d);
      if (!info.sunnah) continue;
      var at = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, H, M, 0, 0);
      if (at <= now) continue;
      list.push({ id: 1310 + n, title: 'بكرة صيام مستحب', body: 'بكرة ' + DOW[(d.getDay() + 1) % 7] + ' — ' + tagLabel(info) + '. انوِ الصيام الليلة 🤍',
        schedule: { at: at, allowWhileIdle: true }, channelId: 'dhikr_v2', actionTypeId: 'DHIKR_ACTIONS', extra: { kind: 'fast' } });
      n++;
    }
  }
  function openFast() { FC.off = 0; U().wxShow('fastcal', 'تقويم الصيام', ''); fcDraw(); }
  function fcToggle(k) {
    var dt = new Date(k + 'T12:00:00'), now = new Date(), info = dayInfo(dt);
    if (info.no) { toast('الصيام حرام في اليوم ده'); return; }
    if (dt > new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59)) { toast('اليوم ده لسه ما جاش'); return; }
    var log = JSON.parse(JSON.stringify(fastLog()));
    if (log[k]) delete log[k]; else { log[k] = 1; toast('تقبّل الله صيامك 🤍'); }
    Store.setField('fastLog', log);
    fcDraw();
  }

  /* =========================================================
     3) وضع التبسيط
     ========================================================= */
  function simpleOn() { return !!Store.settings().simpleMode; }
  function blindOn() { return !!Store.settings().blindMode; }
  function homeOn() { return simpleOn() || blindOn(); }
  /* inert بيخفي الشاشات اللي ورا الشاشة الرئيسية عن قارئ الشاشة (TalkBack) */
  function setInert(on) {
    var l = document.querySelectorAll('#app section, .tabbar');
    for (var i = 0; i < l.length; i++) { if (on) l[i].setAttribute('inert', ''); else l[i].removeAttribute('inert'); }
  }
  /* إعلان صوتي: لو TalkBack شغال بنعلن عن طريق aria-live؛ لو لأ بننطق بنفسنا (TTS) ونعرض النص كمان */
  var srOn = null;   /* null = لسه مش معروف، true = قارئ الشاشة شغال */
  function natP() { try { var C = global.Capacitor, T = C && C.Plugins && C.Plugins.Tasneem; return T || null; } catch (e) { return null; } }
  function checkSR() {
    var n = natP();
    if (n && n.screenReaderOn) { try { n.screenReaderOn().then(function (r) { srOn = !!(r && r.on); }).catch(function () {}); } catch (e) {} }
  }
  function speak(msg) {
    var n = natP();
    if (n && n.speak) { try { n.speak({ text: msg }).catch(function () {}); return; } catch (e) {} }
    try {
      if (global.speechSynthesis && global.SpeechSynthesisUtterance) {
        global.speechSynthesis.cancel();
        var u = new global.SpeechSynthesisUtterance(msg); u.lang = 'ar'; global.speechSynthesis.speak(u);
      }
    } catch (e) {}
  }
  function announce(msg) {
    var l = $('#sr-live');
    if (!l) { l = document.createElement('div'); l.id = 'sr-live'; l.className = 'sr-only'; l.setAttribute('aria-live', 'assertive'); l.setAttribute('role', 'status'); document.body.appendChild(l); }
    l.textContent = '';
    setTimeout(function () { l.textContent = msg; }, 60);
    if (blindOn() && srOn !== true) { speak(msg); try { toast(msg); } catch (e) {} }
  }
  function buzz() { try { if (navigator.vibrate) navigator.vibrate(15); } catch (e) {} }
  function ensureSimple() {
    if ($('#simple')) return;
    var d = document.createElement('div'); d.id = 'simple';
    document.body.appendChild(d);
    var h = document.createElement('button'); h.id = 'sm-home'; h.dataset.x = 'simple-home'; h.textContent = '⬅ الرئيسية'; h.setAttribute('aria-label', 'الرجوع إلى القائمة الرئيسية');
    document.body.appendChild(h);
  }
  function simpleNext() {
    try {
      var t = B().todayTimes && B().todayTimes(); if (!t) return '';
      var n = new Date(), L = [['fajr', 'الفجر'], ['dhuhr', 'الظهر'], ['asr', 'العصر'], ['maghrib', 'المغرب'], ['isha', 'العشاء']];
      for (var i = 0; i < L.length; i++) if (t[L[i][0]] && t[L[i][0]] > n) return L[i][1] + ' ' + t[L[i][0]].toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' });
    } catch (e) {}
    return '';
  }
  function blindDraw() {
    ensureSimple();
    var B1 = [['bl-wird', '📖', 'ورد اليوم وتشغيل التلاوة'], ['bl-prayer', '🕌', 'الصلاة الجاية'], ['bl-time', '🕒', 'الوقت والتاريخ'],
      ['bl-audio', '🎧', 'تشغيل أو إيقاف التلاوة'], ['bl-adhkar', '✳', 'الأذكار'], ['bl-settings', '⚙️', 'الإعدادات']];
    $('#simple').innerHTML = '<h1 id="bl-h" tabindex="-1" class="sm-d">نور القرآن — وضع الكفيف. القائمة الرئيسية</h1><div class="sm-g" role="list">' +
      B1.map(function (b) { return '<button class="sm-b" role="listitem" data-x="' + b[0] + '" aria-label="' + b[2] + '"><span aria-hidden="true">' + b[1] + '</span>' + b[2] + '</button>'; }).join('') +
      '</div><button class="sm-off" data-x="bl-off" aria-label="إيقاف وضع الكفيف">إيقاف وضع الكفيف</button>';
    setTimeout(function () { var h = $('#bl-h'); if (h) try { h.focus(); } catch (e) {} }, 300);
    if (srOn !== true) setTimeout(function () { speak('القائمة الرئيسية. ' + B1.map(function (b) { return b[2]; }).join('، ')); }, 500);
  }
  function nextPrayerInfo() {
    var b = B(); if (!b.todayTimes) return null;
    var t = b.todayTimes(); if (!t) return null;
    var now = new Date(), L = [['fajr', 'الفجر'], ['dhuhr', 'الظهر'], ['asr', 'العصر'], ['maghrib', 'المغرب'], ['isha', 'العشاء']];
    for (var i = 0; i < L.length; i++) if (t[L[i][0]] && t[L[i][0]] > now) return { name: L[i][1], at: t[L[i][0]] };
    try { var t2 = b.computeTimes && b.computeTimes(addDays(now, 1)); if (t2 && t2.fajr) return { name: 'الفجر', at: t2.fajr }; } catch (e) {}
    return null;
  }
  function spanText(ms) {
    var m = Math.max(0, Math.round(ms / 60000)), h = Math.floor(m / 60), r = m % 60;
    return (h ? h + ' ساعة' : '') + (h && r ? ' و' : '') + (r || !h ? r + ' دقيقة' : '');
  }
  function blindPrayer() {
    var n = nextPrayerInfo();
    if (!n) { announce('حدّد موقعك من الإعدادات عشان أقول لك موعد الصلاة'); return; }
    announce('الصلاة الجاية ' + n.name + ' الساعة ' + n.at.toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' }) + '، بعد ' + spanText(n.at - new Date()));
  }
  function blindTime() {
    var now = new Date();
    announce('الساعة ' + now.toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' }) + '، ' + now.toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' }) +
      '، الموافق ' + hijText(now) + ' ' + hij(now).y + ' هجري');
  }
  function blindAudio() {
    var pb = $('#page-play-btn'), sb = $('[data-action="stop-page-audio"]');
    var r = $('#reader');
    if (!r || !r.classList.contains('open')) { announce('افتح ورد اليوم الأول من زرار ورد اليوم'); return; }
    if (pb) pb.click(); announce('تم تبديل حالة التلاوة');
  }
  function simpleDraw() {
    if (blindOn()) { blindDraw(); return; }
    ensureSimple();
    var now = new Date(), nx = simpleNext();
    $('#simple').innerHTML = '<div class="sm-top"><div class="sm-d">' + now.toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' }) + '</div>' +
      '<div class="sm-h">' + hijText(now) + '</div></div>' +
      '<div class="sm-g">' +
      '<button class="sm-b" data-x="sm-wird"><span>📖</span>ورد اليوم</button>' +
      '<button class="sm-b" data-x="sm-prayer"><span>🕌</span>الصلاة' + (nx ? '<small>' + esc(nx) + '</small>' : '') + '</button>' +
      '<button class="sm-b" data-x="sm-adhkar"><span>✳</span>الأذكار</button>' +
      '<button class="sm-b" data-x="sm-listen"><span>🎧</span>الاستماع</button>' +
      '<button class="sm-b" data-x="sm-settings"><span>⚙️</span>الإعدادات</button>' +
      '</div><button class="sm-off" data-x="simple-off">إيقاف وضع التبسيط</button>';
  }
  function simpleApply() {
    ensureSimple();
    var on = homeOn();
    document.body.classList.toggle('simple-mode', on);
    document.body.classList.toggle('blind-mode', blindOn());
    if (on) { simpleShowHome(); } else { $('#simple').classList.remove('open'); document.body.classList.remove('simple-in'); setInert(false); }
    if (blindOn()) startA11y(); else stopA11y();
  }
  function simpleShowHome() {
    simpleDraw();
    $('#simple').classList.add('open'); document.body.classList.remove('simple-in'); setInert(true);
    var r = $('#reader'); if (r && r.classList.contains('open')) { var c = $('[data-action="reader-close"]'); if (c) c.click(); }
  }
  function simpleGo(tab) {
    $('#simple').classList.remove('open'); document.body.classList.add('simple-in'); setInert(false);
    var b = document.querySelector('.tabbar button[data-tab="' + tab + '"]'); if (b) b.click();
  }
  function simpleReader(listen) {
    if (!global.Quran || !Quran.ready()) { if (blindOn()) announce('المصحف لسه بيتحمّل، استنى ثواني وجرّب تاني'); else toast('المصحف لسه بيتحمّل — استنى ثواني'); return; }
    var p = Store.wirdCardPage(Store.khatma());
    B().openReader(p, false);
    if (blindOn()) announce('تم فتح ورد اليوم، صفحة ' + p + (listen ? '، جاري تشغيل التلاوة' : ''));
    if (listen) setTimeout(function () { var pb = $('#page-play-btn'); if (pb) pb.click(); }, 700);
  }
  function simpleSet(v) {
    Store.setSetting('simpleMode', v);
    if (v) Store.setSetting('blindMode', false);
    simpleApply();
    if (B().rerender) B().rerender();
  }

  function blindSet(v) {
    checkSR();
    Store.setSetting('blindMode', v);
    if (v) Store.setSetting('simpleMode', false);
    simpleApply();
    if (B().rerender) B().rerender();
    announce(v ? 'تم تفعيل وضع الكفيف. القائمة الرئيسية' : 'تم إيقاف وضع الكفيف');
  }

  /* ---- إتاحة (Accessibility): تسميات صوتية للأزرار اللي بدون نص + أدوار المفاتيح ---- */
  var A11Y = { 'reader-close': 'إغلاق', 'back-adhkar': 'رجوع', 'close-sheet': 'إغلاق', 'sl-close': 'إغلاق', 'dd-del': 'حذف', 'dua-del': 'حذف', 'j-del': 'حذف', 'rv-del': 'حذف',
    'dr-next': 'التالي', 'dr-prev': 'السابق', 'rm-next': 'التالي', 'rm-prev': 'السابق', 'dr-play': 'تشغيل', 'gate-play': 'تشغيل', 'kd-play': 'تشغيل',
    'toggle-page-audio': 'تشغيل أو إيقاف التلاوة', 'stop-page-audio': 'إيقاف التلاوة', 'goto-page': 'اذهب إلى صفحة', 'j-add': 'إضافة إلى اليوميات',
    'open-settings': 'الإعدادات', 'prayer-settings': 'إعدادات الصلاة', 'open-stats': 'الإحصائيات', 'pa-note': 'ملاحظة', 'page-ayahs': 'آيات الصفحة',
    'reader-bookmark': 'علامة مرجعية', 'reader-font': 'حجم الخط', 'reader-mushaf': 'تبديل عرض المصحف', 'reset-dhikr': 'تصفير العداد', 'reset-tap': 'تصفير العداد',
    'share-ayah': 'مشاركة الآية', 'toggle-tafsir': 'التفسير', 'toggle-prayer': 'تعليم الصلاة كمؤداة', 'fc-next': 'الشهر التالي', 'fc-prev': 'الشهر السابق',
    'kh-fs+': 'تكبير الخط', 'kh-fs-': 'تصغير الخط' };
  var a11yTimer = 0, a11yObs = null;
  function a11yPass() {
    var els = document.querySelectorAll('[data-action],[data-x],.switch,.tabbar button,.ic');
    for (var i = 0; i < els.length; i++) {
      var e = els[i];
      if (e.classList.contains('ic')) { e.setAttribute('aria-hidden', 'true'); continue; }
      var key = e.getAttribute('data-action') || e.getAttribute('data-x');
      if (e.tagName !== 'BUTTON' && e.tagName !== 'A' && e.tagName !== 'INPUT' && !e.getAttribute('role')) { e.setAttribute('role', 'button'); if (!e.hasAttribute('tabindex')) e.setAttribute('tabindex', '0'); }
      if (e.classList.contains('switch')) {
        e.setAttribute('role', 'switch'); e.setAttribute('aria-checked', e.classList.contains('on') ? 'true' : 'false');
        if (!e.getAttribute('aria-label')) { var it = e.closest('.item,.sm-row'), lb = it && it.querySelector('.lb'); if (lb) e.setAttribute('aria-label', lb.textContent.trim()); }
      }
      if (!e.getAttribute('aria-label')) {
        var txt = (e.textContent || '').replace(/\s+/g, '').trim();
        if ((txt.length <= 2 || !/[\u0600-\u06FFA-Za-z]/.test(txt)) && A11Y[key]) e.setAttribute('aria-label', A11Y[key]);
      }
      if (e.classList.contains('fc-c') && !e.getAttribute('aria-label')) {
        var k = e.getAttribute('data-k'); if (k) { var dt = new Date(k + 'T12:00:00'), inf = dayInfo(dt);
          e.setAttribute('aria-label', dt.toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' }) + '، ' + hijText(dt) + (tagLabelSafe(inf) ? '، ' + tagLabelSafe(inf) : '') + (fastLog()[k] ? '، صايم' : '')); }
      }
    }
  }
  function tagLabelSafe(i) { try { return tagLabel(i); } catch (e) { return ''; } }
  function startA11y() {
    a11yPass();
    if (a11yObs || !global.MutationObserver) return;
    a11yObs = new MutationObserver(function () { clearTimeout(a11yTimer); a11yTimer = setTimeout(a11yPass, 250); });
    a11yObs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  }
  function stopA11y() { if (a11yObs) { a11yObs.disconnect(); a11yObs = null; } }

  /* =========================================================
     4) تذكير ذكي بالورد
     ========================================================= */
  var RK = 'readTimes';
  function recordRead() {
    var n = new Date(), d = ymd(n), l = arr(RK).slice();
    if (l.some(function (x) { return x.d === d; })) return;
    l.push({ d: d, m: n.getHours() * 60 + n.getMinutes() });
    Store.setField(RK, l.slice(-30));
    if (Store.settings().smartLearn && B().scheduleAll) { clearTimeout(recordRead.t); recordRead.t = setTimeout(function () { B().scheduleAll(); }, 1500); }
  }
  /* الوقت المعتاد = وسيط آخر ١٤ يوم قراءة (بعد ٣ أيام على الأقل)، مقرّب لـ ٥ دقايق */
  function learnedMin() {
    var l = arr(RK).slice(-14);
    if (l.length < 3) return null;
    var v = l.map(function (x) { return (x.m - 240 + 1440) % 1440; }).sort(function (a, b) { return a - b; });
    var mid = v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
    return (Math.round(mid / 5) * 5 + 240) % 1440;
  }
  function doneToday() { var k = Store.khatma(); return !!(k && k.log && k.log[ymd(new Date())] > 0); }
  function atDay(offsetDays, minute) { var n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate() + offsetDays, Math.floor(minute / 60), minute % 60, 0, 0); }

  /* بيتنادى من app.js جوه scheduleAll بعد تذكير ورد اليوم العادي */
  function smartNotifs(list) {
    fastNotifs(list);
    if (!Store.settings().smartLearn) return;
    var t = learnedMin(); if (t === null) return;
    var f = (t + 90) % 1440, done = doneToday();
    Store.setSetting('smartReminder', hm(t));
    for (var i = list.length - 1; i >= 0; i--) if (list[i].id === 1303) list.splice(i, 1);
    function sched(minute) {
      if (done) return { at: atDay(1, minute), allowWhileIdle: true };
      return { on: { hour: Math.floor(minute / 60), minute: minute % 60 }, allowWhileIdle: true };
    }
    list.push({ id: 1303, title: 'ورد اليوم', body: 'ده وقتك المعتاد مع القرآن 🤍 — اضغط تمّت القراءة لما تخلّص', schedule: sched(t), channelId: 'dhikr_v2', actionTypeId: 'DHIKR_ACTIONS', extra: { kind: 'wird' } });
    /* التذكير التاني: مرة واحدة بس في اليوم، ويتلغي لو ورد اليوم اتقرأ */
    list.push({ id: 1307, title: 'ورد اليوم', body: 'لسه ما قرأتش ورد النهارده — دقايق قليلة بتفرق 🤍', schedule: sched(f), channelId: 'dhikr_v2', actionTypeId: 'DHIKR_ACTIONS', extra: { kind: 'wird' } });
  }

  function smartScreen() {
    var st = Store.settings(), l = arr(RK), t = learnedMin();
    var info = t === null
      ? 'محتاج ٣ أيام قراءة على الأقل عشان أعرف وقتك المعتاد (عندك ' + new Set(l.map(function (x) { return x.d; })).size + '). بيتسجّل وقت «تمّت القراءة» كل يوم.'
      : 'وقتك المعتاد للقراءة: <b>' + hm(t) + '</b> — هيجيلك إشعار فيه، ولو لسه ما قرأتش بعد ساعة ونص يجيلك إشعار تاني <b>مرة واحدة بس في اليوم</b> (وبيتلغي لو قرأت قبله).';
    U().wxShow('smartrem', 'تذكير ذكي بالورد',
      '<p class="wx-p">' + info + '</p>' +
      '<div class="item sm-row"><span class="lb">فعّل التذكير الذكي</span><button class="switch' + (st.smartLearn ? ' on' : '') + '" data-x="smart-toggle"><i></i></button></div>' +
      (st.smartLearn && t === null ? '<p class="wx-p qs-note">لحد ما يتعلّم، بيفضل تذكير ورد اليوم على الوقت اللي اخترته يدويًا.</p>' : '') +
      '<p class="wx-p qs-note">الإشعارات لازم تكون مسموحة للتطبيق، وبيتجدّد الجدول كل ما تفتح التطبيق.</p>');
  }
  function smartSet(v) {
    Store.setSetting('smartLearn', v);
    if (v && learnedMin() !== null) Store.setSetting('wirdReminder', true);
    if (B().scheduleAll) B().scheduleAll();
    smartScreen();
    if (B().rerender) B().rerender();
  }

  /* =========================================================
     5) ودجت الشاشة الرئيسية — نشر مواقيت الصلاة للجزء الأندرويد
     ========================================================= */
  function publishWidget() {
    var n = nat(); if (!n || !n.setWidgetData || !B().computeTimes) return;
    var L = [['fajr', 'الفجر'], ['dhuhr', 'الظهر'], ['asr', 'العصر'], ['maghrib', 'المغرب'], ['isha', 'العشاء']], times = [];
    for (var d = 0; d < 3; d++) {
      var t = null; try { t = B().computeTimes(addDays(new Date(), d)); } catch (e) {}
      if (!t) continue;
      L.forEach(function (p) { if (t[p[0]]) times.push({ name: p[1], at: t[p[0]].getTime() }); });
    }
    n.setWidgetData({ times: times }).catch(function () {});
  }

  /* =========================================================
     واجهة: بلاطات + عناصر «المزيد» + الأحداث
     ========================================================= */
  function tiles() {
    return '<div class="wx-tiles wx-tiles2">' +
      '<button data-x="qsearch"><span class="ic">🔎</span>بحث في القرآن</button>' +
      '<button data-x="fastcal"><span class="ic">📅</span>تقويم الصيام</button>' +
      '<button data-x="smartrem"><span class="ic">⏰</span>تذكير ذكي</button>' +
      '<button data-x="simple"><span class="ic">👴</span>وضع التبسيط</button>' +
      '<button data-x="blind"><span class="ic">🦯</span>وضع الكفيف</button></div>';
  }
  function moreItems(st) {
    return '<div class="item"><span class="ic">👴</span><span class="lb">وضع التبسيط (خط وأزرار كبيرة — مناسب للوالدين)</span>' +
      '<button class="switch' + (st.simpleMode ? ' on' : '') + '" data-x="simple-toggle"><i></i></button></div>' +
      '<div class="item"><span class="ic">🦯</span><span class="lb">وضع الكفيف (مع TalkBack: أزرار كبيرة وتباين عالي وإعلان صوتي)</span>' +
      '<button class="switch' + (st.blindMode ? ' on' : '') + '" data-x="blind-toggle"><i></i></button></div>' +
      '<div class="item"><span class="ic">⏰</span><span class="lb">تذكير ذكي بالورد (بيتعلّم وقت قراءتك)</span>' +
      '<button class="switch' + (st.smartLearn ? ' on' : '') + '" data-x="smart-toggle-more"><i></i></button></div>';
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-x]'); if (!t) return;
    switch (t.dataset.x) {
      case 'qsearch': openSearch(); break;
      case 'qs-topic': openTopic(+t.dataset.i); break;
      case 'qs-back': QS.q = ''; var i0 = $('#qs-q'); if (i0) i0.value = ''; drawResults(); break;
      case 'qs-more': QS.shown += 30; drawResults(); break;
      case 'qs-open': if (B().openReader) B().openReader(+t.dataset.p, false); break;
      case 'fastcal': openFast(); break;
      case 'fc-prev': FC.off--; fcDraw(); break;
      case 'fc-next': FC.off++; fcDraw(); break;
      case 'fc-day': fcToggle(t.dataset.k); break;
      case 'fast-toggle': Store.setSetting('fastReminder', !Store.settings().fastReminder); if (B().scheduleAll) B().scheduleAll(); fcDraw(); break;
      case 'simple': U().wxClose(); simpleSet(true); break;
      case 'blind': U().wxClose(); blindSet(true); break;
      case 'blind-toggle': blindSet(!blindOn()); break;
      case 'bl-off': if (global.confirm('تقفل وضع الكفيف؟')) blindSet(false); break;
      case 'bl-wird': buzz(); simpleReader(true); break;
      case 'bl-prayer': buzz(); blindPrayer(); break;
      case 'bl-time': buzz(); blindTime(); break;
      case 'bl-audio': buzz(); blindAudio(); break;
      case 'bl-adhkar': buzz(); simpleGo('adhkar'); announce('الأذكار'); break;
      case 'bl-settings': buzz(); simpleGo('more'); announce('الإعدادات'); break;
      case 'simple-toggle': simpleSet(!simpleOn()); break;
      case 'simple-off': if (global.confirm('تقفل وضع التبسيط؟')) simpleSet(false); break;
      case 'simple-home': simpleShowHome(); break;
      case 'sm-wird': simpleReader(false); break;
      case 'sm-listen': simpleReader(true); break;
      case 'sm-prayer': simpleGo('prayer'); break;
      case 'sm-adhkar': simpleGo('adhkar'); break;
      case 'sm-settings': simpleGo('more'); break;
      case 'smartrem': smartScreen(); break;
      case 'smart-toggle': smartSet(!Store.settings().smartLearn); break;
      case 'smart-toggle-more': smartSet(!Store.settings().smartLearn); U().wxClose(); break;
    }
  });

  document.addEventListener('change', function (e) {
    var t = e.target; if (!t || t.id !== 'fc-time') return;
    Store.setSetting('fastRemTime', t.value || '21:00');
    if (B().scheduleAll) B().scheduleAll();
    toast('اتحفظ وقت التذكير');
  });

  function init() {
    var tt = $('#toast'); if (tt) { tt.setAttribute('role', 'status'); tt.setAttribute('aria-live', 'polite'); }
    /* تسجيل وقت القراءة عند «تمّت القراءة» من أي مكان */
    if (global.Store && !Store.__v93 && typeof Store.completeWird === 'function') {
      var orig = Store.completeWird;
      Store.completeWird = function () { var r = orig.apply(this, arguments); try { recordRead(); } catch (e) {} return r; };
      Store.__v93 = true;
    }
    checkSR();
    simpleApply();
    setTimeout(publishWidget, 3000);
  }

  global.WirdExtras6 = {
    init: init,
    tiles: tiles,
    moreItems: moreItems,
    smartNotifs: smartNotifs,
    onSchedule: publishWidget,
    back: function () {
      if (homeOn() && document.body.classList.contains('simple-in') && !($('#wx') && $('#wx').classList.contains('open'))) {
        var r = $('#reader'); if (r && r.classList.contains('open')) return false;
        simpleShowHome(); return true;
      }
      return false;
    },
    _test: { nz: nz, loose: loose, dayInfo: dayInfo, learnedMin: learnedMin, hij: hij, TOPICS: TOPICS, streaks: streaks }
  };
})(window);
