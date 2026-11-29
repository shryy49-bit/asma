/* نور القرآن — اختبار الحفظ (Hifz Test)
   شاشة رئيسية (جلسة سريعة + إحصائيات + خريطة إتقان للسور) ← اختيار النطاق (الكل/سورة/جزء/صفحة/تركيزي)
   ← اختيار أنواع الأسئلة (١٠ أنواع) ← جلسة أسئلة ← نتيجة.
   بيتفتح من «نور القرآن PLUS ← اختبار الحفظ» عن طريق window.HifzTest.open(setPanel, toast). */
(function () {
  'use strict';
  var KEY = 'hifz', SESSION_LEN = 10;
  var MADANI = [2, 3, 4, 5, 8, 9, 13, 22, 24, 33, 47, 48, 49, 55, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 76, 98, 99, 110];
  /* ---------- أيقونات SVG (بتاخد لون النص/اللون المختار من إعدادات الألوان) ---------- */
  var IC = {
    next: '<path d="M18 6l-6 6 6 6"/><path d="M6 5v14"/>',
    prev: '<path d="M6 6l6 6-6 6"/><path d="M18 5v14"/>',
    complete: '<path d="M4 6h16"/><path d="M4 12h5"/><path d="M15 12h5"/><path d="M4 18h11"/><path d="M10.5 10.5v3" stroke-dasharray="1.5 2"/>',
    arrange: '<path d="M8 20V4"/><path d="M5 7l3-3 3 3"/><path d="M16 4v16"/><path d="M13 17l3 3 3-3"/>',
    hard: '<path d="M13 2L4.5 13.5H11L10 22l9-12h-6.5z"/>',
    surah: '<path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3z"/><path d="M9 9h6"/><path d="M9 13h4"/>',
    juz: '<circle cx="12" cy="12" r="9"/><path d="M12 3v9l6.4 6.4"/>',
    firstlast: '<path d="M6 3v18"/><path d="M6 4h11l-2.5 4L17 12H6"/>',
    count: '<path d="M5 9h14"/><path d="M5 15h14"/><path d="M10 4L8 20"/><path d="M16 4l-2 16"/>',
    makki: '<path d="M20 14.5A8.5 8.5 0 119.5 4a7 7 0 0010.5 10.5z"/>',
    play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>',
    library: '<path d="M4 5h4v14H4z"/><path d="M10 5h4v14h-4z"/><path d="M16.5 6l3.6-1 2 13.2-3.6 1z" transform="translate(-2 0)"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c3 3 3 15 0 18"/><path d="M12 3c-3 3-3 15 0 18"/>',
    bolt: '<path d="M13 2L4.5 13.5H11L10 22l9-12h-6.5z"/>',
    back: '<path d="M9 6l6 6-6 6"/>',
    close: '<path d="M6 6l12 12"/><path d="M18 6L6 18"/>',
    again: '<path d="M20 11a8 8 0 10-2.3 5.7"/><path d="M20 4v7h-7"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    hifz: '<path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3z"/><path d="M9 11.5l2.2 2.2L15.5 9"/>',
    cross: '<path d="M6 6l12 12"/><path d="M18 6L6 18"/>'
  };
  function ico(k, size) {
    var z = size || 20;
    return '<svg class="hz-svg" width="' + z + '" height="' + z + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[k] || '') + '</svg>';
  }
  var TYPES = [
    { k: 'next', ic: '<span class="hz-emo">⏭️</span>', n: 'الآية التالية', d: 'اختر الآية اللي بعدها', tier: 'أ' },
    { k: 'prev', ic: '<span class="hz-emo">⏮️</span>', n: 'الآية السابقة', d: 'اختر الآية اللي قبلها', tier: 'أ' },
    { k: 'complete', ic: '<span class="hz-emo">✍️</span>', n: 'أكمل الآية', d: 'اختر الكلمات الناقصة', tier: 'أ' },
    { k: 'arrange', ic: '<span class="hz-emo">🔀</span>', n: 'رتّب الآيات', d: 'رتّب الآيات بالترتيب الصح', tier: 'أ' },
    { k: 'hard', ic: '<span class="hz-emo">🎯</span>', n: 'اختبار صعب', d: 'حدّد السورة ورقم الآية', tier: 'أ' },
    { k: 'surah', ic: '<span class="hz-emo">📖</span>', n: 'عرّف السورة', d: 'الآية دي من أنهي سورة؟', tier: 'ب' },
    { k: 'juz', ic: '<span class="hz-emo">📚</span>', n: 'عرّف الجزء', d: 'الآية دي في أنهي جزء؟', tier: 'ب' },
    { k: 'firstlast', ic: '<span class="hz-emo">🏁</span>', n: 'أول / آخر آية', d: 'حدّد أول أو آخر آية في السورة', tier: 'ب' },
    { k: 'count', ic: '<span class="hz-emo">🔢</span>', n: 'عدد الآيات', d: 'كم آية في السورة؟', tier: 'ج' },
    { k: 'makki', ic: '<span class="hz-emo">🕋</span>', n: 'مكية / مدنية', d: 'السورة مكية ولا مدنية؟', tier: 'ج' }
  ];

  var LEVEL_AR = { new: 'جديدة', tested: 'اتختبرت', learning: 'قيد التعلّم', reviewed: 'تمت مراجعتها', mastered: 'متقنة' };

  /* ---------- أدوات صغيرة ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function pick(a) { return a[rnd(a.length)]; }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function sn(s) { return Quran.surahName(s).replace(/^سُورَةُ\s*/, ''); }
  function label(s, a) { return sn(s) + ' — آية ' + a; }
  function juzOf(a) { return a.j || Quran.juzOfPage(a.p); }
  function isMadani(s) { return MADANI.indexOf(s) > -1; }
  function nextOf(a) { var l = Quran.surah(a.s); var n = l[a.a]; return n && n.a === a.a + 1 ? n : null; }
  function prevOf(a) { var l = Quran.surah(a.s); var p = l[a.a - 2]; return a.a > 1 && p && p.a === a.a - 1 ? p : null; }
  function allAyahs() { var out = []; for (var i = 0; i < Quran.TOTAL_AYAHS; i++) out.push(Quran.ayahAt(i)); return out; }
  function words(a) { return a.t.split(/\s+/).filter(Boolean); }
  function sameText(x, y) { return x === y; }

  /* ---------- حالة الإتقان (محفوظة مع بيانات التطبيق) ---------- */
  function data() { var h = Store.raw()[KEY]; if (!h || typeof h !== 'object') h = { s: {}, q: 0, c: 0, sessions: 0 }; if (!h.s) h.s = {}; return h; }
  function saveData(h) { Store.setField(KEY, h); }
  function level(r) {
    if (!r || !r.n) return 'new';
    var acc = r.c / r.n;
    if (r.n < 3) return acc >= 0.6 ? 'tested' : 'learning';
    if (acc < 0.6) return 'learning';
    if (r.n >= 10 && acc >= 0.9) return 'mastered';
    if (r.n >= 5) return 'reviewed';
    return 'tested';
  }
  function record(s, ok) {
    var h = data(), r = h.s[s] || (h.s[s] = { n: 0, c: 0, last: 0 });
    r.n++; if (ok) r.c++; r.last = Date.now(); h.q = (h.q || 0) + 1; if (ok) h.c = (h.c || 0) + 1;
    saveData(h);
    try { window.dispatchEvent(new Event('hifz-updated')); } catch (e) {}   // شريك ورد يحدّث تقدمك
  }

  /* ---------- نطاق الأسئلة ---------- */
  function scopePool(sc) {
    if (sc.kind === 'surah') return Quran.surah(sc.surah);
    if (sc.kind === 'juz') return allAyahs().filter(function (a) { return juzOf(a) === sc.juz; });
    if (sc.kind === 'page') return Quran.ayahRange(sc.from, sc.to);
    if (sc.kind === 'focus') {
      var out = []; focusSurahs().forEach(function (s) { out = out.concat(Quran.surah(s)); }); return out;
    }
    return allAyahs();
  }
  function focusSurahs() {
    var h = data(), list = [];
    Object.keys(h.s).forEach(function (k) {
      var r = h.s[k], lv = level(r);
      if (lv === 'learning' || (lv === 'tested' && r.c / r.n < 0.8)) list.push({ s: +k, acc: r.c / r.n });
    });
    list.sort(function (a, b) { return a.acc - b.acc; });
    return list.slice(0, 10).map(function (x) { return x.s; });
  }

  /* ---------- توليد الأسئلة ---------- */
  function ayahOptions(ans, pool, n, avoid) {
    var src = Quran.surah(ans.s).filter(function (a) { return a !== ans; });
    if (src.length < n + 3) src = src.concat(shuffle(allAyahs()).slice(0, 30));
    var seen = {}; seen[ans.t] = 1; if (avoid) seen[avoid.t] = 1;
    var out = [];
    shuffle(src).forEach(function (a) { if (out.length < n && !seen[a.t]) { seen[a.t] = 1; out.push(a); } });
    return out;
  }
  /* آية نصها مش متكرر في سورتها (عشان السؤال ما يبقاش ملتبس: الرحمن/المرسلات…) */
  function uniqueInSurah(a) { return Quran.surah(a.s).filter(function (x) { return x.t === a.t; }).length === 1; }
  function mc(type, prompt, body, answerHtml, wrongHtml, surah) {
    var opts = [{ html: answerHtml, ok: true }].concat(wrongHtml.map(function (h) { return { html: h, ok: false }; }));
    return { kind: 'mc', type: type, prompt: prompt, body: body, options: shuffle(opts), surah: surah };
  }
  function uniqueLabels(correct, cands, n) {
    var seen = {}; seen[correct] = 1; var out = [];
    shuffle(cands).forEach(function (c) { if (out.length < n && !seen[c]) { seen[c] = 1; out.push(c); } });
    return out;
  }
  var GEN = {
    next: function (pool) {
      var a = pick(pool), nx = nextOf(a); if (!nx || !uniqueInSurah(a)) return null;
      var w = ayahOptions(nx, pool, 3, a); if (w.length < 3) return null;
      return mc('next', 'إيه الآية اللي بعد دي؟', esc(a.t), esc(nx.t), w.map(function (x) { return esc(x.t); }), a.s);
    },
    prev: function (pool) {
      var a = pick(pool), pv = prevOf(a); if (!pv || !uniqueInSurah(a)) return null;
      var w = ayahOptions(pv, pool, 3, a); if (w.length < 3) return null;
      return mc('prev', 'إيه الآية اللي قبل دي؟', esc(a.t), esc(pv.t), w.map(function (x) { return esc(x.t); }), a.s);
    },
    complete: function (pool) {
      var a = pick(pool), w = words(a); if (w.length < 6) return null;
      var g = w.length >= 12 ? 2 : 1, p = 1 + rnd(w.length - g - 1);
      var hidden = w.slice(p, p + g).join(' ');
      var shown = w.slice(0, p).concat(['<span class="hz-gap">…</span>'], w.slice(p + g)).map(function (x, i) { return x.indexOf('<span') === 0 ? x : esc(x); }).join(' ');
      var cands = [], all = shuffle(allAyahs()).slice(0, 80);
      all.forEach(function (o) { var ow = words(o); if (ow.length >= g + 2) { var q = rnd(ow.length - g + 1); cands.push(ow.slice(q, q + g).join(' ')); } });
      var wrong = uniqueLabels(hidden, cands, 3); if (wrong.length < 3) return null;
      return mc('complete', 'اختر الكلمات الناقصة:', shown, esc(hidden), wrong.map(esc), a.s);
    },
    arrange: function (pool) {
      var a = pick(pool), l = Quran.surah(a.s), k = 3, i0 = a.a - 1; if (i0 + k > l.length) return null;
      var seq = l.slice(i0, i0 + k), tx = {}; if (!seq.every(function (x) { if (tx[x.t]) return false; tx[x.t] = 1; return true; })) return null;
      var total = 0; seq.forEach(function (x) { total += x.t.length; }); if (total > 600) return null;
      var items = shuffle(seq), tries = 0; while (items.every(function (x, i) { return x === seq[i]; }) && tries++ < 10) items = shuffle(seq);
      return { kind: 'arrange', type: 'arrange', prompt: 'رتّب الآيات دي بالترتيب الصح:', items: items, answer: seq, surah: a.s };
    },
    hard: function (pool) {
      var a = pick(pool), cnt = global_meta(a.s);
      var correct = label(a.s, a.a), c = [];
      c.push(label(a.s, a.a % cnt + 1)); c.push(label(a.s, Math.max(1, a.a - 1 || 2)));
      var s2 = 1 + rnd(114); c.push(label(s2, Math.min(a.a, global_meta(s2)))); c.push(label(1 + rnd(114), 1 + rnd(5)));
      var wrong = uniqueLabels(correct, c, 3); if (wrong.length < 3) return null;
      return mc('hard', 'السورة ورقم الآية؟', esc(a.t), esc(correct), wrong.map(esc), a.s);
    },
    surah: function (pool) {
      var a = pick(pool), correct = sn(a.s), c = [];
      for (var i = 0; i < 12; i++) c.push(sn(1 + rnd(114)));
      var wrong = uniqueLabels(correct, c, 3); if (wrong.length < 3) return null;
      return mc('surah', 'الآية دي من أنهي سورة؟', esc(a.t), esc(correct), wrong.map(esc), a.s);
    },
    juz: function (pool) {
      var a = pick(pool), j = juzOf(a), c = [];
      for (var i = 1; i <= 30; i++) c.push(i);
      var wrong = shuffle(c.filter(function (x) { return x !== j; })).slice(0, 3);
      var opts = [{ html: 'الجزء ' + j, ok: true, v: j }].concat(wrong.map(function (x) { return { html: 'الجزء ' + x, ok: false, v: x }; }));
      opts.sort(function (x, y) { return x.v - y.v; });
      return { kind: 'mc', type: 'juz', prompt: 'الآية دي في أنهي جزء؟', body: esc(a.t), options: opts, surah: a.s };
    },
    firstlast: function (pool) {
      var a = pick(pool), l = Quran.surah(a.s); if (l.length < 6) return null;
      var first = Math.random() < 0.5, ans = first ? l[0] : l[l.length - 1];
      var w = ayahOptions(ans, pool, 3); if (w.length < 3) return null;
      return mc('firstlast', 'إيه ' + (first ? 'أول' : 'آخر') + ' آية في سورة ' + esc(sn(a.s)) + '؟', '', esc(ans.t), w.map(function (x) { return esc(x.t); }), a.s);
    },
    count: function (pool) {
      var a = pick(pool), n = global_meta(a.s), c = [];
      for (var d = -6; d <= 6; d++) if (d !== 0 && n + d >= 3) c.push(String(n + d));
      var near = c.filter(function (x) { return Math.abs(+x - n) <= 3; });
      var wrong = uniqueLabels(String(n), near.length >= 3 ? near : c, 3); if (wrong.length < 3) return null;
      var opts = [{ html: String(n), ok: true, v: n }].concat(wrong.map(function (x) { return { html: x, ok: false, v: +x }; }));
      opts.sort(function (x, y) { return x.v - y.v; });
      return { kind: 'mc', type: 'count', prompt: 'كم عدد آيات سورة ' + esc(sn(a.s)) + '؟', body: '', options: opts, surah: a.s };
    },
    makki: function (pool) {
      var a = pick(pool), mad = isMadani(a.s);
      return { kind: 'mc', type: 'makki', prompt: 'سورة ' + esc(sn(a.s)) + ' دي مكية ولا مدنية؟', body: '', surah: a.s,
        options: [{ html: 'مكية', ok: !mad }, { html: 'مدنية', ok: mad }] };
    }
  };
  function global_meta(s) { return window.SURAH_META[s - 1][2]; }
  function makeQuestion(types, pool) {
    for (var i = 0; i < 40; i++) {
      var q = GEN[pick(types)](pool); if (q) return q;
    }
    for (var j = 0; j < 40; j++) { var q2 = GEN.surah(pool); if (q2) return q2; }
    return null;
  }

  /* ---------- الواجهة ---------- */
  var setPanel, toastFn, root, UI = null;
  var S = { tab: 'library', sub: 'all', surah: 1, juz: 1, from: 1, to: 20, types: { next: 1, complete: 1, surah: 1 } };
  var SES = null;

  function setBody(html) { setPanel(ico('hifz', 22) + ' اختبار الحفظ', '<div id="hz-root">' + html + '</div>'); root = document.getElementById('plus-body'); root.onclick = onClick; var inputs = root.querySelectorAll('input[data-hz]'); for (var i = 0; i < inputs.length; i++) inputs[i].onchange = onInput; }

  function open(panelFn, toast) {
    setPanel = panelFn; toastFn = toast || function () {};
    if (!Quran.ready()) { setPanel(ico('hifz', 22) + ' اختبار الحفظ', '<div class="plus-muted">نزّل المصحف أولًا من المزيد</div>'); return; }
    SES = null; home();
  }

  function levelsCount() {
    var h = data(), c = { new: 0, tested: 0, learning: 0, reviewed: 0, mastered: 0 };
    for (var s = 1; s <= 114; s++) c[level(h.s[s])]++;
    return c;
  }
  function home() {
    var h = data(), c = levelsCount(), cells = '';
    for (var s = 1; s <= 114; s++) cells += '<div class="hz-cell hz-l-' + level(h.s[s]) + '" data-hz="cell" data-s="' + s + '" title="' + esc(sn(s)) + '">' + s + '</div>';
    var acc = h.q ? Math.round(h.c / h.q * 100) : 0;
    setBody(
      '<div class="hz-banner"><div class="hz-orn">' + ico('surah', 120) + '</div><div class="hz-eyebrow">' + ico('bolt', 14) + ' اختبار سريع</div><div class="hz-big">جاهز تختبر حفظك؟</div>' +
      '<div class="hz-sub">هنعرض عليك آية وإنت تختار اللي بعدها. أو جرّب «خمّن السورة».</div>' +
      '<div class="hz-row"><div class="hz-btn light" data-hz="quick">' + ico('play', 16) + ' ابدأ جلسة جديدة</div><div class="hz-btn ghost" data-hz="guess">' + ico('surah', 16) + ' خمّن السورة</div></div></div>' +
      '<div class="hz-stats">' +
        '<div class="hz-stat hz-s-new"><b>' + c.new + '</b><small>جديدة</small></div>' +
        '<div class="hz-stat hz-s-learning"><b>' + c.learning + '</b><small>قيد التعلّم</small></div>' +
        '<div class="hz-stat hz-s-reviewed"><b>' + c.reviewed + '</b><small>تمت مراجعتها</small></div>' +
        '<div class="hz-stat hz-s-mastered"><b>' + c.mastered + '</b><small>متقنة</small></div></div>' +
      '<div class="hz-row hz-between"><div class="hz-btn solid wide" data-hz="setup">' + ico('library', 18) + ' اختبار مخصّص (سورة / جزء / صفحة)</div></div>' +
      '<h4 class="hz-h">' + ico('target', 16) + ' خريطة إتقان السور</h4>' +
      '<div class="hz-legend"><span class="hz-dot hz-l-mastered"></span>متقنة <span class="hz-dot hz-l-reviewed"></span>تمت مراجعتها <span class="hz-dot hz-l-learning"></span>قيد التعلّم <span class="hz-dot hz-l-tested"></span>اتختبرت</div>' +
      '<div class="hz-heat">' + cells + '</div>' +
      '<div class="plus-muted" style="margin-top:10px">' + (h.q ? 'إجمالي ' + h.q + ' سؤال — الدقة ' + acc + '٪ — اضغط على رقم أي سورة عشان تختبر نفسك فيها.' : 'لسه ما جاوبتش على أي سؤال. اضغط على رقم أي سورة عشان تبدأ فيها.') + '</div>' +
      (h.q ? '<div class="hz-link" data-hz="reset">تصفير الإحصائيات</div>' : '')
    );
  }

  function scopeLabel() {
    if (S.tab === 'focus') return 'تركيزي (سور محتاجة مراجعة)';
    if (S.sub === 'surah') return 'سورة ' + sn(S.surah);
    if (S.sub === 'juz') return 'الجزء ' + S.juz;
    if (S.sub === 'page') return 'صفحات ' + S.from + ' – ' + S.to;
    return 'المصحف كامل';
  }
  function setup() {
    var tabs = '<div class="hz-tabs"><div class="hz-tab' + (S.tab === 'library' ? ' on' : '') + '" data-hz="tab" data-v="library">' + ico('library', 16) + ' المكتبة</div><div class="hz-tab' + (S.tab === 'focus' ? ' on' : '') + '" data-hz="tab" data-v="focus">' + ico('target', 16) + ' تركيزي</div></div>';
    var sub = '', area = '';
    if (S.tab === 'library') {
      sub = '<div class="hz-tabs small">' + [['all', 'الكل'], ['surah', 'سورة'], ['juz', 'جزء'], ['page', 'صفحة']].map(function (x) {
        return '<div class="hz-tab' + (S.sub === x[0] ? ' on' : '') + '" data-hz="sub" data-v="' + x[0] + '">' + x[1] + '</div>'; }).join('') + '</div>';
      if (S.sub === 'all') area = '<div class="hz-info">' + ico('globe', 28) + '<b>اختبار المصحف كامل</b><small>الأسئلة بتتختار عشوائيًا من القرآن كله</small></div>';
      else if (S.sub === 'surah') { area = '<div class="hz-grid">'; for (var s = 1; s <= 114; s++) area += '<div class="hz-pick' + (S.surah === s ? ' on' : '') + '" data-hz="pickS" data-v="' + s + '"><small>' + s + '</small>' + esc(sn(s)) + '</div>'; area += '</div>'; }
      else if (S.sub === 'juz') { area = '<div class="hz-grid">'; for (var j = 1; j <= 30; j++) area += '<div class="hz-pick' + (S.juz === j ? ' on' : '') + '" data-hz="pickJ" data-v="' + j + '"><small>' + j + '</small>الجزء ' + j + '</div>'; area += '</div>'; }
      else area = '<div class="hz-row"><label class="hz-lbl">من صفحة<input type="number" min="1" max="604" value="' + S.from + '" data-hz="from"></label><label class="hz-lbl">إلى صفحة<input type="number" min="1" max="604" value="' + S.to + '" data-hz="to"></label></div>';
    } else {
      var fs = focusSurahs();
      area = fs.length ? '<div class="hz-info"><b>السور اللي محتاجة مراجعة</b><small>' + fs.map(function (s) { return esc(sn(s)); }).join(' • ') + '</small></div>'
        : '<div class="hz-info">' + ico('target', 28) + '<b>لسه مفيش سور محتاجة تركيز</b><small>جاوب على أسئلة الأول، والسور اللي بتغلط فيها هتظهر هنا.</small></div>';
    }
    var tl = TYPES.map(function (t) {
      return '<div class="hz-type' + (S.types[t.k] ? ' on' : '') + '" data-hz="type" data-k="' + t.k + '"><span class="hz-ti">' + t.ic + '</span><span class="hz-tt"><b>' + t.n + '</b><small>' + t.d + '</small></span><span class="hz-tier">' + (window.I18N && window.I18N.isEn() ? ({ 'أ': 'A', 'ب': 'B', 'ج': 'C' }[t.tier] || t.tier) : t.tier) + '</span></div>';
    }).join('');
    setBody('<div class="hz-link hz-back" data-hz="home">' + ico('back', 16) + ' رجوع</div>' + tabs + sub + area +
      '<h4 class="hz-h">أنواع الأسئلة</h4><div class="hz-types">' + tl + '</div>' +
      '<div class="plus-muted" style="margin:8px 0">النطاق: <b>' + esc(scopeLabel()) + '</b> — ' + SESSION_LEN + ' أسئلة في الجلسة</div>' +
      '<div class="hz-btn solid block" data-hz="start">' + ico('play', 16) + ' ابدأ الاختبار</div>');
  }

  function begin(scope, types) {
    var pool = scopePool(scope);
    if (!pool.length) { toastFn(scope.kind === 'focus' ? 'مفيش سور محتاجة تركيز لسه' : 'مفيش آيات في النطاق ده'); return; }
    SES = { scope: scope, types: types, pool: pool, i: 0, score: 0, answered: 0, q: null, done: false, by: {}, res: [] };
    nextQuestion();
  }
  function nextQuestion() {
    if (SES.i >= SESSION_LEN) { finish(); return; }
    var q = makeQuestion(SES.types, SES.pool);
    if (!q) { toastFn('تعذّر تجهيز سؤال من النطاق ده'); finish(); return; }
    SES.q = q; SES.i++; SES.locked = false; SES.order = [];
    drawQuestion();
  }
  function head() {
    var segs = '';
    for (var k = 0; k < SESSION_LEN; k++) {
      var r = SES.res[k], c = r === 1 ? 'ok' : r === 0 ? 'bad' : (k === SES.i - 1 ? 'cur' : '');
      segs += '<i class="' + c + '"></i>';
    }
    return '<div class="hz-head"><span class="hz-qn">' + T('سؤال', 'Question') + ' <b>' + SES.i + '</b> / ' + SESSION_LEN + '</span><span class="hz-score">' + ico('check', 14) + ' ' + SES.score + '</span><span class="hz-link" data-hz="quit">' + ico('close', 13) + ' ' + T('إنهاء', 'End') + '</span></div>' +
      '<div class="hz-seg">' + segs + '</div>';
  }
  function drawQuestion() {
    var q = SES.q, h = head() + '<div class="hz-q">';
    if (q.kind === 'mc') {
      if (q.body) h += '<div class="hz-ayah-card"><div class="hz-ayah">' + q.body + '</div></div>';
      h += '<div class="hz-prompt">' + q.prompt + '</div><div class="hz-opts">';
      q.options.forEach(function (o, i) { h += '<div class="hz-opt' + (q.type === 'count' || q.type === 'juz' || q.type === 'makki' ? ' short' : '') + '" data-hz="opt" data-i="' + i + '" data-l="' + T('أبجد'.charAt(i), 'ABCD'.charAt(i)) + '"><span class="hz-ot">' + o.html + '</span></div>'; });
      h += '</div>';
    } else {
      h += '<div class="hz-prompt big">' + q.prompt + '</div><div class="hz-row"><div class="hz-link" data-hz="clear">' + ico('again', 14) + ' مسح الترتيب</div></div><div class="hz-opts">';
      q.items.forEach(function (a, i) { h += '<div class="hz-opt" data-hz="arr" data-i="' + i + '"><span class="hz-badge"></span>' + esc(a.t) + '</div>'; });
      h += '</div>';
    }
    h += '</div><div id="hz-next"></div>';
    setBody(h);
  }
  function nextBtn() {
    var last = SES.i >= SESSION_LEN;
    document.getElementById('hz-next').innerHTML = '<div class="hz-btn solid block" data-hz="next">' + (last ? 'عرض النتيجة' : 'السؤال التالي') + ' ' + ico('back', 16) + '</div>';
    var b = document.getElementById('hz-next'); if (b && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function answered(ok) {
    SES.locked = true; SES.answered++; if (ok) SES.score++; SES.res[SES.i - 1] = ok ? 1 : 0;
    var t = SES.q.type; SES.by[t] = SES.by[t] || { n: 0, c: 0 }; SES.by[t].n++; if (ok) SES.by[t].c++;
    try { record(SES.q.surah, ok); } catch (e) {}
    var sc = root.querySelector('.hz-score'); if (sc) sc.textContent = '✓ ' + SES.score;
    nextBtn();
  }
  function chooseOpt(i) {
    if (SES.locked) return;
    var q = SES.q, els = root.querySelectorAll('[data-hz=opt]'), ok = !!q.options[i].ok;
    for (var k = 0; k < els.length; k++) { if (q.options[k].ok) els[k].classList.add('ok'); else if (k === i) els[k].classList.add('bad'); }
    answered(ok);
  }
  function chooseArr(i) {
    if (SES.locked) return;
    var q = SES.q, els = root.querySelectorAll('[data-hz=arr]');
    if (SES.order.indexOf(i) > -1) return;
    SES.order.push(i);
    var badge = els[i].querySelector('.hz-badge'); badge.textContent = SES.order.length; els[i].classList.add('sel');
    if (SES.order.length === q.items.length) {
      var ok = true;
      SES.order.forEach(function (idx, pos) {
        var good = q.items[idx] === q.answer[pos]; if (!good) ok = false;
        els[idx].classList.remove('sel'); els[idx].classList.add(good ? 'ok' : 'bad');
      });
      if (!ok) {
        var fix = '<div class="plus-muted" style="margin-top:10px">الترتيب الصح:</div>';
        q.answer.forEach(function (a, n) { fix += '<div class="hz-opt ok"><span class="hz-badge" style="display:inline-flex">' + (n + 1) + '</span>' + esc(a.t) + '</div>'; });
        document.getElementById('hz-next').insertAdjacentHTML('beforebegin', fix);
      }
      answered(ok);
    }
  }
  function clearArr() {
    if (SES.locked || !SES.q || SES.q.kind !== 'arrange') return;
    SES.order = [];
    var els = root.querySelectorAll('[data-hz=arr]');
    for (var k = 0; k < els.length; k++) { els[k].classList.remove('sel'); els[k].querySelector('.hz-badge').textContent = ''; }
  }
  function finish() {
    var n = SES.answered, c = SES.score, pct = n ? Math.round(c / n * 100) : 0;
    if (n) { var h = data(); h.sessions = (h.sessions || 0) + 1; saveData(h); }
    var msg = pct >= 90 ? 'ما شاء الله! حفظ متقن 🌟' : pct >= 70 ? 'جيد جدًا — كمّل مراجعة' : pct >= 50 ? 'محتاج مراجعة أكتر' : 'ارجع راجع الجزء ده وجرّب تاني';
    var rows = '';
    Object.keys(SES.by).forEach(function (k) {
      var t = TYPES.filter(function (x) { return x.k === k; })[0], r = SES.by[k];
      rows += '<div class="hz-bytype"><span>' + t.ic + ' ' + t.n + '</span><b>' + r.c + ' / ' + r.n + '</b></div>';
    });
    var again = SES.scope && SES.types;
    setBody('<div class="hz-result"><div class="hz-ring" style="--p:' + pct + '"><div class="hz-ring-in"><b>' + pct + '٪</b><small>' + c + ' / ' + n + '</small></div></div><div class="hz-msg">' + msg + '</div></div>' +
      '<div class="hz-bytypes">' + rows + '</div>' +
      '<div class="hz-btn solid block" data-hz="again">' + ico('again', 16) + ' جلسة جديدة بنفس الإعدادات</div><div class="hz-btn ghost2 block" data-hz="home">الرئيسية</div>');
    SES.done = true;
  }

  function currentTypes() { var t = TYPES.filter(function (x) { return S.types[x.k]; }).map(function (x) { return x.k; }); return t; }
  function currentScope() {
    if (S.tab === 'focus') return { kind: 'focus' };
    if (S.sub === 'surah') return { kind: 'surah', surah: S.surah };
    if (S.sub === 'juz') return { kind: 'juz', juz: S.juz };
    if (S.sub === 'page') { var f = Math.max(1, Math.min(604, +S.from || 1)), t = Math.max(f, Math.min(604, +S.to || f)); return { kind: 'page', from: f, to: t }; }
    return { kind: 'all' };
  }

  function onInput(e) {
    var t = e.target, k = t.getAttribute('data-hz');
    if (k === 'from') S.from = Math.max(1, Math.min(604, +t.value || 1));
    if (k === 'to') S.to = Math.max(1, Math.min(604, +t.value || 1));
    if (S.to < S.from) S.to = S.from;
  }
  function onClick(e) {
    var el = e.target.closest ? e.target.closest('[data-hz]') : null; if (!el || el.tagName === 'INPUT') return;
    var a = el.getAttribute('data-hz'), v = el.getAttribute('data-v');
    switch (a) {
      case 'home': SES = null; home(); break;
      case 'setup': setup(); break;
      case 'tab': S.tab = v; setup(); break;
      case 'sub': S.sub = v; setup(); break;
      case 'pickS': S.surah = +v; setup(); break;
      case 'pickJ': S.juz = +v; setup(); break;
      case 'type': S.types[el.getAttribute('data-k')] = S.types[el.getAttribute('data-k')] ? 0 : 1; el.classList.toggle('on'); break;
      case 'cell': S.tab = 'library'; S.sub = 'surah'; S.surah = +el.getAttribute('data-s'); setup(); break;
      case 'quick': begin({ kind: 'all' }, ['next', 'prev', 'complete', 'surah']); break;
      case 'guess': begin({ kind: 'all' }, ['surah']); break;
      case 'start': { var ty = currentTypes(); if (!ty.length) { toastFn('اختار نوع سؤال واحد على الأقل'); break; } begin(currentScope(), ty); break; }
      case 'opt': chooseOpt(+el.getAttribute('data-i')); break;
      case 'arr': chooseArr(+el.getAttribute('data-i')); break;
      case 'clear': clearArr(); break;
      case 'next': nextQuestion(); break;
      case 'again': if (SES) begin(SES.scope, SES.types); break;
      case 'quit': if (SES && SES.answered) finish(); else { SES = null; home(); } break;
      case 'reset': if (window.confirm('تصفير إحصائيات اختبار الحفظ؟')) { saveData({ s: {}, q: 0, c: 0, sessions: 0 }); home(); } break;
    }
  }

  /* ملخص تقدمك (للمشاركة مع شريك ورد): عدد السور بكل مستوى + دقة الإجابات. null لو لسه ما بدأتش */
  function summary() {
    var h = data(); if (!h.q) return null;
    var c = levelsCount();
    return { m: c.mastered, r: c.reviewed, l: c.learning, t: c.tested, q: h.q, a: Math.round(h.c / h.q * 100) };
  }
  window.HifzTest = { summary: summary, open: open, _gen: GEN, _make: makeQuestion, _level: level };
})();
