/* ورد — الميزات الإضافية (V88 → V92) في ملف واحد.
   الترتيب مهم: الأساس (extras) أولًا ثم باقي الوحدات. */
/* ===== wird-extras.js ===== */
/* ورد V88 — خمس ميزات جديدة:
   1) بطاقة آية للمشاركة   2) خلفية بتتغير مع اليوم   3) ورد على حسب إحساسك
   4) ختمة جماعية (Firestore)   5) وضع الخشوع
   بيعتمد على Store / Quran / CloudSync وعلى window.WirdBridge اللي بيعرّفه app.js */
(function (global) {
  'use strict';

  function B() { return global.WirdBridge || {}; }
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function toast(m) { if (B().toast) B().toast(m); }
  function nat() { return B().nat ? B().nat() : null; }
  function surahNm(n) { return global.Quran && Quran.ready() ? Quran.surahName(n) : (global.SURAH_META ? global.SURAH_META[n - 1][1] : ''); }
  function stripB(t) { return B().stripBasmala ? B().stripBasmala(t) : t; }
  function ayahOf(s, a) {
    var l = Quran.surah(s);
    for (var i = 0; i < l.length; i++) if (l[i].a === a) return l[i];
    return null;
  }
  function copyText(t) {
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); toast('تم النسخ'); } catch (e) { toast('تعذّر النسخ'); }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { toast('تم النسخ'); }).catch(fallback);
    else fallback();
  }
  function currentWirdAyah() {
    if (!global.Quran || !Quran.ready()) return null;
    var k = Store.khatma(), p = Store.wirdCardPage(k), l = Quran.page(p), i = Store.wirdAyahIdx(p);
    if (i >= l.length) i = 0;
    return l[i] || null;
  }

  /* =========================================================
     نافذة عامة (#wx)
     ========================================================= */
  var wxOpenKind = null, wxOnClose = null;
  function ensureWx() {
    if ($('#wx')) return;
    var d = document.createElement('div');
    d.id = 'wx';
    d.innerHTML = '<div class="wx-bar"><button class="wx-x" data-x="wx-close" aria-label="إغلاق">✕</button><div class="wx-t" id="wx-t"></div><span class="wx-sp"></span></div><div class="wx-body" id="wx-b"></div>';
    document.body.appendChild(d);
  }
  function wxShow(kind, title, html, onClose) {
    ensureWx();
    if (wxOnClose && wxOpenKind !== kind) { var f = wxOnClose; wxOnClose = null; try { f(); } catch (e) {} }
    wxOpenKind = kind; wxOnClose = onClose || null;
    $('#wx-t').textContent = title;
    $('#wx-b').innerHTML = html;
    $('#wx').classList.add('open'); document.body.classList.add('wx-open');
  }
  function wxBody(html) { var b = $('#wx-b'); if (b) b.innerHTML = html; }
  function wxClose() {
    var f = wxOnClose; wxOnClose = null; wxOpenKind = null;
    document.body.classList.remove('wx-open');
    if ($('#wx')) { $('#wx').classList.remove('open'); $('#wx-b').innerHTML = ''; }
    if (f) { try { f(); } catch (e) {} }
  }

  /* =========================================================
     1) بطاقة آية للمشاركة
     ========================================================= */
  var SC = { s: 1, a: 1, n: 1, bg: 'app', fmt: 'p', img: null, imgUrl: null, busy: false };
  var SC_BGS = [['app', 'خلفية التطبيق'], ['pick', '📷 صورة من جهازك'], ['night', 'ليلي'], ['green', 'أخضر'], ['gold', 'ذهبي'], ['dusk', 'غروب']];
  var SC_FMT = [['p', 'عادي ٤:٥'], ['s', 'ستوري'], ['q', 'مربع']];
  var SC_DIM = { p: [1080, 1350], s: [1080, 1920], q: [1080, 1080] };
  var GRADS = {
    night: ['#050b22', '#10204a', '#1b3068'],
    green: ['#06201a', '#0f4a3a', '#1e6b52'],
    gold: ['#2a1d05', '#6b4a10', '#c9a227'],
    dusk: ['#1a1038', '#6b2a5e', '#e8803a']
  };
  var SKIN_IMG = { quran: 'bg-quran', sunset: 'bg-sunset', beach: 'bg-beach', kaaba: 'bg-kaaba', 'kaaba-quran': 'bg-kaaba-quran', 'madina-salawat': 'bg-madina-salawat', 'madina-quran': 'bg-madina-quran', 'mosque-arch': 'bg-mosque-arch', 'quran-sunset': 'bg-quran-sunset', 'quran-karim': 'bg-mosque-arch' };

  function loadImg(src) {
    return new Promise(function (res, rej) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = rej; im.src = src; });
  }
  function appBgUrl() {
    var k = Store.settings().bgSkin || 'quran';
    if (k === 'custom') return B().customBgUrl ? B().customBgUrl() : null;
    if (SKIN_IMG[k]) return 'assets/img/' + SKIN_IMG[k] + '.webp';
    return null;
  }
  function scAyahs() {
    var out = [];
    for (var i = 0; i < SC.n; i++) { var x = ayahOf(SC.s, SC.a + i); if (x) out.push(x); }
    return out;
  }
  function wrapLines(ctx, text, maxW) {
    var words = text.split(/\s+/), lines = [], cur = '';
    words.forEach(function (w) {
      var t = cur ? cur + ' ' + w : w;
      if (cur && ctx.measureText(t).width > maxW) { lines.push(cur); cur = w; } else cur = t;
    });
    if (cur) lines.push(cur);
    return lines;
  }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function coverDraw(ctx, im, W, H) {
    var r = Math.max(W / im.width, H / im.height), w = im.width * r, h = im.height * r;
    ctx.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
  }
  var FONT = "'Amiri Quran','Amiri','Traditional Arabic','Scheherazade New',serif";
  function drawCard(canvas) {
    var d = SC_DIM[SC.fmt], W = d[0], H = d[1];
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');
    var ayahs = scAyahs();
    var fontsReady = (document.fonts && document.fonts.load) ? Promise.all([document.fonts.load('700 60px Amiri'), document.fonts.load('400 60px Amiri')]).catch(function () {}) : Promise.resolve();
    var bgP;
    if (SC.bg === 'pick' && SC.imgUrl) bgP = loadImg(SC.imgUrl).catch(function () { return null; });
    else if (SC.bg === 'app') { var u = appBgUrl(); bgP = u ? loadImg(u).catch(function () { return null; }) : Promise.resolve(null); }
    else bgP = Promise.resolve(null);
    return Promise.all([bgP, fontsReady]).then(function (r) {
      var im = r[0];
      /* الخلفية */
      var g = GRADS[SC.bg] || GRADS.night;
      var lg = ctx.createLinearGradient(0, 0, 0, H); lg.addColorStop(0, g[0]); lg.addColorStop(.55, g[1]); lg.addColorStop(1, g[2]);
      ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H);
      if (im) coverDraw(ctx, im, W, H);
      var sc = ctx.createLinearGradient(0, 0, 0, H);
      sc.addColorStop(0, 'rgba(4,9,26,.45)'); sc.addColorStop(.5, 'rgba(4,9,26,.38)'); sc.addColorStop(1, 'rgba(4,9,26,.62)');
      ctx.fillStyle = sc; ctx.fillRect(0, 0, W, H);
      /* إطار ذهبي */
      ctx.strokeStyle = 'rgba(228,200,107,.9)'; ctx.lineWidth = 4; rr(ctx, 34, 34, W - 68, H - 68, 36); ctx.stroke();
      ctx.strokeStyle = 'rgba(228,200,107,.4)'; ctx.lineWidth = 2; rr(ctx, 52, 52, W - 104, H - 104, 28); ctx.stroke();
      /* نص الآية */
      var text = '﴿' + ayahs.map(function (x) { return stripB(x.t); }).join(' ') + '﴾';
      ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      var boxW = W - 270, boxH = H - 520, fs = 74, lines, lh;
      for (; fs >= 30; fs -= 2) {
        ctx.font = '700 ' + fs + 'px ' + FONT;
        lines = wrapLines(ctx, text, boxW); lh = fs * 1.85;
        if (lines.length * lh <= boxH) break;
      }
      var th = lines.length * lh, top = (H - th) / 2 - 20;
      /* لوحة خلف النص عشان يبان على أي صورة */
      ctx.fillStyle = 'rgba(6,12,34,.42)'; rr(ctx, 100, top - 70, W - 200, th + 140, 40); ctx.fill();
      ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = 10; ctx.fillStyle = '#FFF6DC';
      lines.forEach(function (ln, i) { ctx.fillText(ln, W / 2, top + lh * (i + 0.78)); });
      ctx.shadowBlur = 0;
      /* المرجع */
      var a0 = ayahs[0] || { s: SC.s, a: SC.a };
      var ref = surahNm(a0.s) + ' • ' + (SC.n > 1 && ayahs.length > 1 ? 'الآيات ' + ayahs[0].a + '–' + ayahs[ayahs.length - 1].a : 'الآية ' + a0.a);
      ctx.font = '700 40px ' + FONT; ctx.fillStyle = '#E4C86B';
      ctx.fillText(ref, W / 2, top + th + 40 + 12);
      /* توقيع */
      ctx.font = '700 38px ' + FONT; ctx.fillStyle = 'rgba(255,246,220,.85)';
      ctx.fillText('نور القرآن', W / 2, H - 92);
      return canvas;
    });
  }
  var drawTimer = null;
  function scRedraw() {
    var c = $('#sc-canvas'); if (!c) return;
    clearTimeout(drawTimer);
    drawTimer = setTimeout(function () { drawCard(c).catch(function () {}); }, 40);
  }
  function scChips(list, cur, act) {
    return list.map(function (o) { return '<button class="wx-chip' + (o[0] === cur ? ' on' : '') + '" data-x="' + act + '" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('');
  }
  function scMaxAyah() { return global.SURAH_META ? global.SURAH_META[SC.s - 1][2] : 286; }
  function scRender() {
    var opts = '';
    for (var i = 1; i <= 114; i++) opts += '<option value="' + i + '"' + (i === SC.s ? ' selected' : '') + '>' + i + ' — ' + esc(surahNm(i)) + '</option>';
    var isNative = !!(nat() && nat().shareImage);
    wxShow('share', 'بطاقة آية', 
      '<div class="sc-prev"><canvas id="sc-canvas"></canvas></div>' +
      '<div class="wx-card">' +
        '<div class="wx-row"><label>السورة</label><select id="sc-s" data-x-change="sc-s">' + opts + '</select></div>' +
        '<div class="wx-row"><label>الآية</label><div class="sc-step"><button class="wx-chip" data-x="sc-a-" aria-label="السابقة">‹</button>' +
          '<input id="sc-a" type="number" min="1" max="' + scMaxAyah() + '" value="' + SC.a + '" data-x-change="sc-a"><button class="wx-chip" data-x="sc-a+" aria-label="التالية">›</button></div></div>' +
        '<div class="wx-row"><label>عدد الآيات</label><div class="wx-chips">' + scChips([[1, '١'], [2, '٢'], [3, '٣']], SC.n, 'sc-n') + '</div></div>' +
        '<button class="wx-link" data-x="sc-cur">استخدم آية ورد اليوم الحالية</button>' +
      '</div>' +
      '<div class="wx-card">' +
        '<div class="wx-lbl">الخلفية</div><div class="wx-chips">' + scChips(SC_BGS, SC.bg, 'sc-bg') + '</div>' +
        '<input id="sc-file" type="file" accept="image/*" hidden data-x-change="sc-file">' +
        '<div class="wx-lbl" style="margin-top:12px">المقاس</div><div class="wx-chips">' + scChips(SC_FMT, SC.fmt, 'sc-fmt') + '</div>' +
      '</div>' +
      '<div class="wx-btns"><button class="wx-btn gold" data-x="sc-share">📤 ' + (isNative ? 'مشاركة (واتساب وغيره)' : 'مشاركة') + '</button>' +
      (isNative ? '' : '<button class="wx-btn" data-x="sc-save">💾 تنزيل الصورة</button>') + '</div>',
      function () { if (SC.imgUrl) { try { URL.revokeObjectURL(SC.imgUrl); } catch (e) {} SC.imgUrl = null; } });
    scRedraw();
  }
  function openShare(s, a) {
    if (!global.Quran || !Quran.ready()) { toast('نزّل المصحف الأول'); return; }
    if (!s) { var c = currentWirdAyah(); if (c) { s = c.s; a = c.a; } else { s = 1; a = 1; } }
    SC.s = +s; SC.a = +a; SC.n = 1;
    if (SC.bg === 'pick' && !SC.imgUrl) SC.bg = 'app';
    scRender();
  }
  function cardBlob() {
    var c = $('#sc-canvas');
    return drawCard(c).then(function () {
      return new Promise(function (res, rej) { c.toBlob(function (b) { b ? res(b) : rej(new Error('blob')); }, 'image/jpeg', 0.94); });
    });
  }
  function blobB64(b) {
    return new Promise(function (res, rej) {
      var fr = new FileReader(); fr.onload = function () { var s = String(fr.result); res(s.slice(s.indexOf(',') + 1)); }; fr.onerror = rej; fr.readAsDataURL(b);
    });
  }
  function scCaption() {
    var a = scAyahs(); if (!a.length) return '';
    return surahNm(a[0].s) + ' — آية ' + a[0].a + (a.length > 1 ? ' إلى ' + a[a.length - 1].a : '') + '\nمن تطبيق نور القرآن';
  }
  function scDownload(blob) {
    var u = URL.createObjectURL(blob), l = document.createElement('a');
    l.href = u; l.download = 'wird-ayah-' + SC.s + '-' + SC.a + '.jpg'; document.body.appendChild(l); l.click();
    setTimeout(function () { document.body.removeChild(l); URL.revokeObjectURL(u); }, 1500);
    toast('تم تنزيل الصورة');
  }
  function shareBlob(blob, caption, name) {
    var n = nat();
    if (n && n.shareImage) return blobB64(blob).then(function (b64) { return n.shareImage({ data: b64, title: 'نور القرآن', text: caption || '' }); });
    var file = null; try { file = new File([blob], (name || 'wird') + '.jpg', { type: 'image/jpeg' }); } catch (e) {}
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file], text: caption || '' });
    var u = URL.createObjectURL(blob), l = document.createElement('a');
    l.href = u; l.download = (name || 'wird') + '.jpg'; document.body.appendChild(l); l.click();
    setTimeout(function () { document.body.removeChild(l); URL.revokeObjectURL(u); }, 1500);
    toast('تم تنزيل الصورة');
    return Promise.resolve();
  }
  function scShare() {
    if (SC.busy) return; SC.busy = true;
    cardBlob().then(function (blob) { return shareBlob(blob, scCaption(), 'wird-ayah'); })
      .catch(function (e) { if (e && e.name === 'AbortError') return; toast('تعذّرت المشاركة'); })
      .then(function () { SC.busy = false; });
  }
  function scSave() {
    cardBlob().then(scDownload).catch(function () { toast('تعذّر حفظ الصورة'); });
  }
  function scSetS(v) { SC.s = Math.max(1, Math.min(114, +v || 1)); SC.a = 1; var i = $('#sc-a'); if (i) { i.max = scMaxAyah(); i.value = 1; } scRedraw(); }
  function scSetA(v) { SC.a = Math.max(1, Math.min(scMaxAyah(), +v || 1)); var i = $('#sc-a'); if (i) i.value = SC.a; scRedraw(); }
  function scPickFile(f) {
    if (!f) return;
    if (SC.imgUrl) { try { URL.revokeObjectURL(SC.imgUrl); } catch (e) {} }
    SC.imgUrl = URL.createObjectURL(f); SC.bg = 'pick'; scRefreshChips(); scRedraw();
  }
  function scRefreshChips() {
    document.querySelectorAll('#wx [data-x="sc-bg"]').forEach(function (b) { b.classList.toggle('on', b.dataset.v === SC.bg); });
    document.querySelectorAll('#wx [data-x="sc-fmt"]').forEach(function (b) { b.classList.toggle('on', b.dataset.v === SC.fmt); });
    document.querySelectorAll('#wx [data-x="sc-n"]').forEach(function (b) { b.classList.toggle('on', +b.dataset.v === SC.n); });
  }

  /* =========================================================
     2) خلفية بتتغير مع اليوم
     ========================================================= */
  var DEF_T = { fajr: 285, sunrise: 370, dhuhr: 720, asr: 930, maghrib: 1080, isha: 1170 };
  var tod = { timer: null, preview: null };
  function mins(d) { return d ? d.getHours() * 60 + d.getMinutes() : null; }
  function dayTimes() {
    var t = {}, tt = B().todayTimes ? B().todayTimes() : null;
    Object.keys(DEF_T).forEach(function (k) { var m = tt ? mins(tt[k]) : null; t[k] = (m == null || isNaN(m)) ? DEF_T[k] : m; });
    return t;
  }
  /* [دقيقة، لون أعلى، لون أسفل، وهج الأفق] — rgba كأرقام */
  function keys(t) {
    var N = [4, 8, 28, .62], N2 = [8, 16, 48, .5], Z = [0, 0, 0, 0];
    return [
      [t.fajr - 50, N, N2, Z],
      [t.fajr, [18, 22, 70, .5], [120, 70, 130, .4], [200, 110, 150, .25]],
      [t.sunrise, [60, 80, 140, .28], [255, 170, 90, .34], [255, 190, 90, .45]],
      [t.sunrise + 70, [120, 190, 255, .10], [255, 255, 255, 0], Z],
      [t.dhuhr, [120, 190, 255, .12], [255, 240, 200, .06], Z],
      [t.asr, [255, 200, 120, .10], [255, 190, 100, .18], [255, 190, 100, .12]],
      [t.maghrib - 25, [150, 70, 110, .30], [255, 140, 60, .36], [255, 140, 60, .35]],
      [t.maghrib, [120, 50, 110, .36], [255, 105, 50, .44], [255, 120, 50, .55]],
      [t.maghrib + 45, [25, 25, 80, .5], [120, 60, 110, .36], [180, 80, 100, .22]],
      [t.isha + 20, N, N2, Z]
    ];
  }
  function lerpArr(a, b, f) { return a.map(function (v, i) { return v + (b[i] - v) * f; }); }
  function rgba(c) { return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + Math.max(0, c[3]).toFixed(3) + ')'; }
  function todAt(minute) {
    var t = dayTimes(), ks = keys(t), m = minute;
    /* نكرّر القائمة قبل وبعد اليوم عشان نلفّ على منتصف الليل */
    var all = ks.map(function (k) { return [k[0] - 1440, k[1], k[2], k[3]]; }).concat(ks, ks.map(function (k) { return [k[0] + 1440, k[1], k[2], k[3]]; }));
    var i = 0; for (; i < all.length - 1; i++) if (all[i + 1][0] > m) break;
    var A = all[i], Bk = all[Math.min(i + 1, all.length - 1)], f = Bk[0] === A[0] ? 0 : (m - A[0]) / (Bk[0] - A[0]);
    f = Math.max(0, Math.min(1, f));
    return { top: lerpArr(A[1], Bk[1], f), bot: lerpArr(A[2], Bk[2], f), glow: lerpArr(A[3], Bk[3], f) };
  }
  function phaseName(minute) {
    var t = dayTimes();
    if (minute >= t.fajr - 50 && minute < t.sunrise + 20) return 'الفجر';
    if (minute >= t.sunrise + 20 && minute < t.asr + 30) return 'النهار';
    if (minute >= t.asr + 30 && minute < t.maghrib + 45) return 'الغروب';
    return 'الليل';
  }
  function todApply() {
    var on = false;   /* الخلفية بقت بتتغير بصور مع كل صلاة — ألوان فجر/نهار/غروب/ليل اتشالت */
    document.body.classList.toggle('tod-on', on);
    if (!on) { document.body.style.removeProperty('--tod-bg'); return; }
    var now = new Date(), m = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
    if (tod.preview != null) m = tod.preview;
    var c = todAt(m);
    document.body.style.setProperty('--tod-bg',
      'radial-gradient(ellipse 130% 50% at 50% 100%,' + rgba(c.glow) + ',rgba(0,0,0,0) 72%),linear-gradient(180deg,' + rgba(c.top) + ',' + rgba(c.bot) + ')');
  }
  function todStart() {
    if (tod.timer) return;
    tod.timer = setInterval(todApply, 30000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) todApply(); });
  }
  function todPreview(kind) {
    var t = dayTimes(), mm = { fajr: t.fajr + 10, day: t.dhuhr, sunset: t.maghrib, night: t.isha + 90 }[kind];
    if (mm == null) return;
    if (!Store.settings().todBg) { Store.setSetting('todBg', true); if (B().rerender) B().rerender(); }
    tod.preview = mm; todApply();
    clearTimeout(tod.pt); tod.pt = setTimeout(function () { tod.preview = null; todApply(); }, 6000);
  }

  /* =========================================================
     3) ورد على حسب إحساسك
     ========================================================= */
  var MOODS = [
    { id: 'anxious', ic: '😟', label: 'قلقان', intro: 'القلب بيطمّن بذكر الله. خد نفس، واقرأ واسمع:',
      ayahs: [[13, 28], [94, 5, 2], [2, 286], [65, 3], [9, 129], [3, 173]],
      duas: [
        { t: 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَالْعَجْزِ وَالْكَسَلِ، وَالْبُخْلِ وَالْجُبْنِ، وَضَلَعِ الدَّيْنِ وَغَلَبَةِ الرِّجَالِ', src: 'رواه البخاري' },
        { t: 'اللَّهُمَّ رَحْمَتَكَ أَرْجُو فَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ، وَأَصْلِحْ لِي شَأْنِي كُلَّهُ، لَا إِلَهَ إِلَّا أَنْتَ', src: 'رواه أبو داود' },
        { t: 'لَا إِلَهَ إِلَّا اللَّهُ الْعَظِيمُ الْحَلِيمُ، لَا إِلَهَ إِلَّا اللَّهُ رَبُّ الْعَرْشِ الْعَظِيمِ، لَا إِلَهَ إِلَّا اللَّهُ رَبُّ السَّمَاوَاتِ وَرَبُّ الْأَرْضِ وَرَبُّ الْعَرْشِ الْكَرِيمِ', src: 'متفق عليه (دعاء الكرب)' }
      ] },
    { id: 'sad', ic: '😔', label: 'حزين', intro: 'الله قريب منك، وكل وجع بيعدّي. اسمع كلامه:',
      ayahs: [[12, 86], [3, 139], [93, 3], [94, 5, 2], [2, 156]],
      duas: [
        { t: 'اللَّهُمَّ إِنِّي عَبْدُكَ، ابْنُ عَبْدِكَ، ابْنُ أَمَتِكَ، نَاصِيَتِي بِيَدِكَ، مَاضٍ فِيَّ حُكْمُكَ، عَدْلٌ فِيَّ قَضَاؤُكَ، أَسْأَلُكَ بِكُلِّ اسْمٍ هُوَ لَكَ سَمَّيْتَ بِهِ نَفْسَكَ، أَوْ أَنْزَلْتَهُ فِي كِتَابِكَ، أَوْ عَلَّمْتَهُ أَحَدًا مِنْ خَلْقِكَ، أَوِ اسْتَأْثَرْتَ بِهِ فِي عِلْمِ الْغَيْبِ عِنْدَكَ، أَنْ تَجْعَلَ الْقُرْآنَ رَبِيعَ قَلْبِي، وَنُورَ صَدْرِي، وَجَلَاءَ حُزْنِي، وَذَهَابَ هَمِّي', src: 'رواه أحمد' },
        { t: 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ', src: 'رواه البخاري' },
        { t: 'إِنَّا لِلَّهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ، اللَّهُمَّ أْجُرْنِي فِي مُصِيبَتِي وَأَخْلِفْ لِي خَيْرًا مِنْهَا', src: 'رواه مسلم' }
      ] },
    { id: 'grateful', ic: '🤍', label: 'شاكر', intro: 'الحمد لله على كل حال. دي كلمات الشكر:',
      ayahs: [[14, 7], [2, 152], [16, 18], [27, 19], [55, 13]],
      duas: [
        { t: 'اللَّهُمَّ مَا أَصْبَحَ بِي مِنْ نِعْمَةٍ أَوْ بِأَحَدٍ مِنْ خَلْقِكَ فَمِنْكَ وَحْدَكَ لَا شَرِيكَ لَكَ، فَلَكَ الْحَمْدُ وَلَكَ الشُّكْرُ', src: 'رواه أبو داود' },
        { t: 'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ', src: 'رواه أبو داود والنسائي' },
        { t: 'الْحَمْدُ لِلَّهِ حَمْدًا كَثِيرًا طَيِّبًا مُبَارَكًا فِيهِ', src: 'رواه البخاري' }
      ] },
    { id: 'rizq', ic: '🌿', label: 'محتاج رزق', intro: 'الرزق بيد الله، والاستغفار والتوكّل مفتاحه:',
      ayahs: [[65, 3], [11, 6], [51, 22], [28, 24], [71, 10, 3]],
      duas: [
        { t: 'اللَّهُمَّ اكْفِنِي بِحَلَالِكَ عَنْ حَرَامِكَ، وَأَغْنِنِي بِفَضْلِكَ عَمَّنْ سِوَاكَ', src: 'رواه الترمذي' },
        { t: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا طَيِّبًا، وَعَمَلًا مُتَقَبَّلًا', src: 'رواه ابن ماجه' },
        { t: 'رَبِّ إِنِّي لِمَا أَنزَلْتَ إِلَيَّ مِنْ خَيْرٍ فَقِيرٌ', src: 'دعاء موسى — سورة القصص ٢٤' }
      ] },
    { id: 'afraid', ic: '😰', label: 'خايف', intro: 'اللي معاه الله مفيش حاجة تخوّفه:',
      ayahs: [[3, 173], [10, 62], [41, 30], [9, 129], [12, 64]],
      duas: [
        { t: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ', src: 'رواه مسلم' },
        { t: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ', src: 'رواه أبو داود والترمذي (٣ مرات)' }
      ] },
    { id: 'repent', ic: '🤲', label: 'عايز أتوب', intro: 'باب التوبة مفتوح ورحمة الله أوسع من ذنبك:',
      ayahs: [[39, 53], [3, 135], [20, 82], [66, 8]],
      duas: [
        { t: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ لَكَ بِذَنْبِي، فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ', src: 'سيد الاستغفار — رواه البخاري' },
        { t: 'رَبِّ اغْفِرْ لِي وَتُبْ عَلَيَّ إِنَّكَ أَنْتَ التَّوَّابُ الرَّحِيمُ', src: 'رواه أبو داود والترمذي' },
        { t: 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي', src: 'رواه الترمذي' }
      ] }
  ];
  function moodById(id) { return MOODS.filter(function (m) { return m.id === id; })[0]; }
  function moodMenu() {
    wxShow('mood', 'ورد على حسب إحساسك',
      '<p class="wx-p">إحساسك إيه دلوقتي؟ اختار وهنجيبلك آيات وأدعية تناسبه.</p><div class="mood-grid">' +
      MOODS.map(function (m) { return '<button class="mood-btn" data-x="mood" data-m="' + m.id + '"><span>' + m.ic + '</span>' + m.label + '</button>'; }).join('') + '</div>');
  }
  function openMood(id) {
    var m = moodById(id); if (!m) return;
    if (!global.Quran || !Quran.ready()) { toast('نزّل المصحف الأول'); return; }
    var ay = m.ayahs.map(function (r) {
      var txt = [], first = null;
      for (var i = 0; i < (r[2] || 1); i++) { var x = ayahOf(r[0], r[1] + i); if (x) { if (!first) first = x; txt.push(stripB(x.t)); } }
      if (!first) return '';
      var last = r[1] + (r[2] || 1) - 1;
      return '<div class="mood-ayah"><div class="mood-ayah-t">﴿' + esc(txt.join(' ')) + '﴾</div>' +
        '<div class="mood-ref">' + esc(surahNm(r[0])) + ' — ' + (last > r[1] ? 'الآيات ' + r[1] + '–' + last : 'آية ' + r[1]) + '</div>' +
        '<div class="mood-acts"><button class="wx-chip" data-x="share-ayah" data-s="' + r[0] + '" data-a="' + r[1] + '" data-n="' + (r[2] || 1) + '">🖼 بطاقة</button>' +
        '<button class="wx-chip" data-x="copy" data-t="' + esc(txt.join(' ') + ' [' + surahNm(r[0]) + ': ' + r[1] + ']') + '">📋 نسخ</button></div></div>';
    }).join('');
    var du = m.duas.map(function (d) {
      return '<div class="mood-dua"><div class="mood-dua-t">' + esc(d.t) + '</div><div class="mood-ref">' + esc(d.src) + '</div>' +
        '<div class="mood-acts"><button class="wx-chip" data-x="copy" data-t="' + esc(d.t) + '">📋 نسخ</button></div></div>';
    }).join('');
    wxShow('mood', m.ic + ' ' + m.label,
      '<p class="wx-p">' + esc(m.intro) + '</p>' +
      '<div class="wx-sec">من القرآن</div>' + ay +
      '<div class="wx-sec">أدعية من الكتاب والسنة</div>' + du +
      '<button class="wx-btn" data-x="mood-menu" style="margin-top:14px">⬅ إحساس تاني</button>');
    var b = $('#wx-b'); if (b) b.scrollTop = 0;
  }

  /* =========================================================
     5) وضع الخشوع
     ========================================================= */
  var KH = { gi: 0, secs: 0, flushed: 0, timer: null, hide: null, lock: null, open: false, tx: 0 };
  function khEl() { return $('#khushu'); }
  function khIndexOf(a) {
    /* الرقم المطلق للآية داخل المصحف (نمشي على السور) */
    var meta = global.SURAH_META, abs = 0; for (var s = 1; s < a.s; s++) abs += meta[s - 1][2];
    return abs + a.a - 1;
  }
  function khFs() { var v = +Store.settings().khushuFs; return v >= 20 && v <= 72 ? v : 40; }
  function khDraw() {
    var a = Quran.ayahAt(KH.gi), el = khEl(); if (!a || !el) return;
    var t = stripB(a.t), len = t.length, fs = khFs();
    if (len > 300) fs = Math.round(fs * .6); else if (len > 180) fs = Math.round(fs * .75); else if (len > 100) fs = Math.round(fs * .9);
    var tx = $('#kh-text'); tx.textContent = t; tx.style.fontSize = fs + 'px';
    $('#kh-ref').textContent = surahNm(a.s) + ' — آية ' + a.a;
    $('#kh-body').scrollTop = 0;
  }
  function khFmt(s) { var m = Math.floor(s / 60), r = s % 60; return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r; }
  function khFlush() {
    var d = KH.secs - KH.flushed;
    if (d >= 1) { Store.bump('khushuSecs', d); KH.flushed = KH.secs; }
  }
  function khAwake(on) {
    var n = nat();
    try { if (n && n.keepAwake) n.keepAwake({ on: !!on }).catch(function () {}); } catch (e) {}
    try {
      if (on) {
        if (navigator.wakeLock && navigator.wakeLock.request) navigator.wakeLock.request('screen').then(function (l) { KH.lock = l; }).catch(function () {});
      } else if (KH.lock) { KH.lock.release().catch(function () {}); KH.lock = null; }
    } catch (e) {}
  }
  function khShowBars() {
    var el = khEl(); if (!el) return;
    el.classList.add('bars'); clearTimeout(KH.hide);
    KH.hide = setTimeout(function () { el.classList.remove('bars'); }, 3500);
  }
  function khMove(d) {
    KH.gi = ((KH.gi + d) % Quran.TOTAL_AYAHS + Quran.TOTAL_AYAHS) % Quran.TOTAL_AYAHS;
    khDraw(); khSyncWird();
  }
  function khSyncWird() {
    try {
      var a = Quran.ayahAt(KH.gi), p = Store.wirdCardPage(Store.khatma());
      if (a && a.p === p) { var i = Quran.page(p).indexOf(a); if (i >= 0) Store.setWirdAyahIdx(i, p); }
    } catch (e) {}
  }
  function openKhushu() {
    if (!global.Quran || !Quran.ready()) { toast('نزّل المصحف الأول'); return; }
    var c = currentWirdAyah(); KH.gi = c ? khIndexOf(c) : 0;
    KH.secs = 0; KH.flushed = 0;
    var el = khEl();
    if (!el) {
      el = document.createElement('div'); el.id = 'khushu';
      el.innerHTML = '<div class="kh-top"><button data-x="kh-close" class="kh-b" aria-label="إغلاق">✕</button><span class="kh-sp"></span>' +
        '<button data-x="kh-fs-" class="kh-b">أ−</button><button data-x="kh-fs+" class="kh-b">أ+</button></div>' +
        '<div class="kh-body" id="kh-body" data-x="kh-tap"><div class="kh-text" id="kh-text"></div><div class="kh-ref" id="kh-ref"></div></div>' +
        '<div class="kh-bot"><button data-x="kh-next" class="kh-b" aria-label="الآية التالية">‹</button>' +
        '<span class="kh-sp"></span><button data-x="kh-prev" class="kh-b" aria-label="الآية السابقة">›</button></div>' +
        '<div class="kh-timer" id="kh-timer">00:00</div>';
      document.body.appendChild(el);
      el.addEventListener('touchstart', function (e) { KH.tx = e.touches[0].clientX; KH.ty = e.touches[0].clientY; }, { passive: true });
      el.addEventListener('touchend', function (e) {
        var dx = e.changedTouches[0].clientX - KH.tx, dy = e.changedTouches[0].clientY - KH.ty;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) { khMove(dx < 0 ? 1 : -1); KH.swiped = true; setTimeout(function () { KH.swiped = false; }, 300); }
      }, { passive: true });
    }
    document.body.classList.add('khushu-on'); el.classList.add('open'); KH.open = true;
    khDraw(); khAwake(true); khShowBars();
    clearInterval(KH.timer);
    KH.timer = setInterval(function () {
      if (document.hidden) return;
      KH.secs++; var t = $('#kh-timer'); if (t) t.textContent = khFmt(KH.secs);
      if (KH.secs - KH.flushed >= 30) khFlush();
    }, 1000);
    document.addEventListener('visibilitychange', khVis);
  }
  function khVis() { if (KH.open && !document.hidden) khAwake(true); }
  function closeKhushu() {
    if (!KH.open) return;
    KH.open = false; clearInterval(KH.timer); clearTimeout(KH.hide); khFlush(); khAwake(false);
    document.removeEventListener('visibilitychange', khVis);
    var el = khEl(); if (el) el.classList.remove('open', 'bars');
    document.body.classList.remove('khushu-on');
    if (KH.secs >= 30) toast('قرأت ' + Math.max(1, Math.round(KH.secs / 60)) + ' دقيقة — تقبّل الله منك 🤍');
    if (B().rerender) B().rerender();
  }

  /* =========================================================
     4) ختمة جماعية
     ========================================================= */
  var GK = { unsub: null, code: null, data: null, sel: null, err: '' };
  var CODE_CH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  function newCode() { var s = ''; for (var i = 0; i < 6; i++) s += CODE_CH[Math.floor(Math.random() * CODE_CH.length)]; return s; }
  function fsOk() { return !!(global.CloudSync && global.CloudSync.enabled() && global.firebase && global.firebase.firestore); }
  function fdb() { return global.firebase.firestore(); }
  function gkUser() { return global.CloudSync && global.CloudSync.currentUser ? global.CloudSync.currentUser() : null; }
  function gkName() {
    var n = (Store.raw().gkName || '').trim(); if (n) return n;
    var u = gkUser(); return (u && (u.displayName || (u.email || '').split('@')[0])) || 'أنا';
  }
  function gkList() { var l = Store.raw().gkList; return Array.isArray(l) ? l : []; }
  function gkSaveList(l) { Store.setField('gkList', l); }
  function gkAdd(code, name) {
    var l = gkList().filter(function (x) { return x.code !== code; }); l.unshift({ code: code, name: name || code }); gkSaveList(l);
  }
  function gkRemove(code) { gkSaveList(gkList().filter(function (x) { return x.code !== code; })); }
  function gkErr(e) {
    var c = e && e.code;
    if (c === 'permission-denied') return 'قواعد Firestore مش بتسمح بالختمات الجماعية لسه — شوف ملف FIXES-V88-AR.md (قسم القواعد).';
    if (c === 'unavailable' || c === 'failed-precondition') return 'مفيش اتصال بالإنترنت';
    return (e && e.message) || 'حصل خطأ';
  }
  function gkUnsub() { if (GK.unsub) { try { GK.unsub(); } catch (e) {} GK.unsub = null; } GK.code = null; GK.data = null; GK.sel = null; }

  function gkHome() {
    gkUnsub();
    if (!fsOk()) { wxShow('gk', 'ختمة جماعية', '<p class="wx-p">المزامنة السحابية مش متاحة دلوقتي. اتأكد من الإنترنت وجرّب تاني.</p>', gkUnsub); return; }
    if (!gkUser()) {
      wxShow('gk', 'ختمة جماعية',
        '<p class="wx-p">عشان تعمل ختمة مع أهلك وأصحابك لازم تسجّل دخول بإيميلك الأول، وبعدها كل واحد يشوف تقدّم الباقي.</p>' +
        '<button class="wx-btn gold" data-x="gk-login">تسجيل الدخول / إنشاء حساب</button>', gkUnsub);
      return;
    }
    var l = gkList();
    wxShow('gk', 'ختمة جماعية',
      '<div class="wx-card"><div class="wx-lbl">اسمك في الختمة</div><input id="gk-name" class="wx-in" maxlength="20" value="' + esc(gkName()) + '" data-x-change="gk-name"></div>' +
      (l.length ? '<div class="wx-sec">ختماتي</div>' + l.map(function (x) {
        return '<button class="gk-item" data-x="gk-open" data-c="' + esc(x.code) + '"><b>' + esc(x.name) + '</b><span>' + esc(x.code) + '</span></button>';
      }).join('') : '') +
      '<div class="wx-card"><div class="wx-lbl">ختمة جديدة</div>' +
        '<input id="gk-new" class="wx-in" maxlength="30" placeholder="اسم الختمة (مثلاً: ختمة العيلة)">' +
        '<button class="wx-btn gold" data-x="gk-create" style="margin-top:10px">إنشاء</button></div>' +
      '<div class="wx-card"><div class="wx-lbl">انضمام بكود</div>' +
        '<input id="gk-join" class="wx-in" dir="ltr" maxlength="6" placeholder="الكود (٦ حروف)" autocapitalize="characters">' +
        '<button class="wx-btn" data-x="gk-joinbtn" style="margin-top:10px">انضم</button></div>' +
      '<div class="wx-err" id="gk-err">' + esc(GK.err) + '</div>', gkUnsub);
    GK.err = '';
  }
  function gkCreate(name) {
    name = (name || '').trim(); if (!name) { toast('اكتب اسم الختمة'); return; }
    var u = gkUser(); if (!u) return;
    var tries = 0;
    function attempt() {
      var code = newCode(), ref = fdb().collection('khatmas').doc(code);
      return ref.get().then(function (s) {
        if (s.exists && ++tries < 6) return attempt();
        var members = {}; members[u.uid] = gkName();
        return ref.set({ name: name, owner: u.uid, createdAt: Date.now(), members: members, juz: {} }).then(function () { return code; });
      });
    }
    attempt().then(function (code) { gkAdd(code, name); gkOpen(code); })
      .catch(function (e) { gkShowErr(gkErr(e)); });
  }
  function gkJoin(code) {
    code = (code || '').trim().toUpperCase(); if (code.length < 4) { toast('اكتب الكود'); return; }
    var u = gkUser(); if (!u) return;
    var ref = fdb().collection('khatmas').doc(code);
    ref.get().then(function (s) {
      if (!s.exists) throw { message: 'الكود ده مش موجود' };
      var upd = {}; upd['members.' + u.uid] = gkName();
      return ref.update(upd).then(function () { gkAdd(code, s.data().name); gkOpen(code); });
    }).catch(function (e) { gkShowErr(gkErr(e)); });
  }
  function gkShowErr(m) { var e = $('#gk-err'); if (e) e.textContent = m; else toast(m); }

  function gkOpen(code) {
    gkUnsub(); GK.code = code; GK.sel = null;
    wxShow('gk', 'ختمة جماعية', '<p class="wx-p">جارٍ التحميل…</p>', gkUnsub);
    var ref = fdb().collection('khatmas').doc(code);
    GK.unsub = ref.onSnapshot(function (s) {
      if (!s.exists) { gkRemove(code); toast('الختمة دي اتحذفت'); gkHome(); return; }
      GK.data = s.data(); gkDraw();
    }, function (e) { wxBody('<p class="wx-p">' + esc(gkErr(e)) + '</p><button class="wx-btn" data-x="gk-home">رجوع</button>'); });
  }
  function gkStats(d) {
    var me = gkUser(), uid = me ? me.uid : '', taken = 0, done = 0, mine = 0, mineDone = 0, by = {};
    for (var j = 1; j <= 30; j++) {
      var x = (d.juz || {})[j]; if (!x) continue;
      taken++; if (x.d) done++;
      if (x.u === uid) { mine++; if (x.d) mineDone++; }
      var b = by[x.u] || (by[x.u] = { n: x.n || '؟', t: 0, d: 0 }); b.t++; if (x.d) b.d++;
    }
    return { taken: taken, done: done, mine: mine, mineDone: mineDone, by: by, uid: uid };
  }
  function gkDraw() {
    var d = GK.data; if (!d) return;
    var s = gkStats(d), pct = Math.round(s.done / 30 * 100), cells = '';
    for (var j = 1; j <= 30; j++) {
      var x = (d.juz || {})[j], cls = 'gk-cell', sub = '';
      if (x) { cls += x.d ? ' done' : ' taken'; if (x.u === s.uid) cls += ' mine'; sub = esc((x.n || '').slice(0, 7)); }
      if (GK.sel === j) cls += ' sel';
      cells += '<button class="' + cls + '" data-x="gk-cell" data-j="' + j + '"><b>' + j + '</b><i>' + sub + '</i></button>';
    }
    var panel = '';
    if (GK.sel) {
      var j2 = GK.sel, x2 = (d.juz || {})[j2];
      if (!x2) panel = '<div class="gk-panel"><b>الجزء ' + j2 + '</b> متاح <button class="wx-btn gold" data-x="gk-take" data-j="' + j2 + '">أخدّه</button></div>';
      else if (x2.u === s.uid && !x2.d) panel = '<div class="gk-panel"><b>جزؤك ' + j2 + '</b><div class="wx-btns"><button class="wx-btn" data-x="gk-read" data-j="' + j2 + '">📖 اقرأ</button>' +
        '<button class="wx-btn gold" data-x="gk-done" data-j="' + j2 + '">✓ خلّصته</button><button class="wx-btn" data-x="gk-drop" data-j="' + j2 + '">ترك الجزء</button></div></div>';
      else if (x2.u === s.uid) panel = '<div class="gk-panel"><b>الجزء ' + j2 + '</b> خلّصته 🤍<div class="wx-btns"><button class="wx-btn" data-x="gk-undone" data-j="' + j2 + '">↩ ألغِ الإتمام</button></div></div>';
      else panel = '<div class="gk-panel"><b>الجزء ' + j2 + '</b> عند ' + esc(x2.n || '؟') + (x2.d ? ' (خلّصه ✓)' : '') + '</div>';
    }
    var people = Object.keys(s.by).map(function (u) { var b = s.by[u]; return '<div class="gk-p"><span>' + esc(b.n) + '</span><span>' + b.d + ' / ' + b.t + ' جزء</span></div>'; }).join('');
    var finished = s.done === 30;
    if (finished && d.waqf) gkRollover();
    var waqfBar = d.waqf ? '<div class="dua-status on" style="margin-bottom:12px">♾️ ختمة وقف' + (d.to ? ' عن <b>' + esc(d.to) + '</b>' : '') + ' — الدورة رقم <b>' + (d.round || 1) + '</b>' +
      ((d.round || 1) > 1 ? '<br><small>ختمنا ' + ((d.round || 1) - 1) + ' مرة قبل كده</small>' : '') + '</div>' : '';
    wxShow('gk', d.name || 'ختمة جماعية',
      waqfBar +
      '<div class="gk-head"><span class="gk-code" data-x="copy" data-t="' + esc(GK.code) + '">الكود: <b dir="ltr">' + esc(GK.code) + '</b> 📋</span>' +
      '<button class="wx-chip" data-x="gk-invite">📤 ادعُ حد</button></div>' +
      '<div class="gk-prog"><div class="gk-prog-l"><span>التقدّم</span><b>' + s.done + ' / 30 جزء (' + pct + '٪)</b></div>' +
      '<div class="gk-bar"><i style="width:' + pct + '%"></i></div>' +
      '<div class="gk-sub">اتاخد ' + s.taken + ' جزء • فاضل ' + (30 - s.taken) + ' متاح' + (s.mine ? ' • أنت واخد ' + s.mine + ' (خلّصت ' + s.mineDone + ')' : '') + '</div></div>' +
      (finished ? '<div class="gk-fin">🎉 تمّت الختمة — تقبّل الله منكم' + (d.waqf ? '<br><small>هتبدأ دورة جديدة تلقائي</small>' : '') + '<br><small>اللَّهُمَّ ارْحَمْنِي بِالْقُرْآنِ وَاجْعَلْهُ لِي إِمَامًا وَنُورًا وَهُدًى وَرَحْمَةً</small></div>' : '') +
      '<div class="gk-legend"><span class="l free">متاح</span><span class="l taken">واخده حد</span><span class="l mine">جزؤك</span><span class="l done">اتقرأ</span></div>' +
      '<div class="gk-grid">' + cells + '</div>' + panel +
      '<div class="wx-btns"><button class="wx-btn gold" data-x="gk-any">🎲 خدلي جزء متاح</button></div>' +
      (people ? '<div class="wx-sec">المشاركين</div><div class="gk-people">' + people + '</div>' : '') +
      '<div class="wx-btns" style="margin-top:16px"><button class="wx-btn" data-x="gk-home">كل الختمات</button><button class="wx-btn" data-x="gk-leave">خروج من الختمة</button></div>',
      gkUnsub);
    GK.err = '';
  }
  function gkRollover() {
    var ref = fdb().collection('khatmas').doc(GK.code);
    fdb().runTransaction(function (tx) {
      return tx.get(ref).then(function (sn) {
        var d = sn.data() || {}, n = 0; if (!d.waqf) return;
        for (var j = 1; j <= 30; j++) if (d.juz && d.juz[j] && d.juz[j].d) n++;
        if (n < 30) return;
        var upd = { juz: {}, round: (d.round || 1) + 1 }; upd['history.' + (d.round || 1)] = Date.now();
        tx.update(ref, upd);
      });
    }).catch(function () {});
  }
  function waqfHome() {
    gkUnsub();
    if (!fsOk()) { wxShow('gk', 'ختمة وقف', '<p class="wx-p">المزامنة السحابية مش متاحة دلوقتي.</p>', gkUnsub); return; }
    if (!gkUser()) { wxShow('gk', 'ختمة وقف', '<p class="wx-p">لازم تسجّل دخول الأول.</p><button class="wx-btn gold" data-x="gk-login">تسجيل الدخول / إنشاء حساب</button>', gkUnsub); return; }
    wxShow('gk', 'ختمة وقف',
      '<p class="wx-p">ختمة جماعية مستمرة عن شخص متوفى (أو بنية الصدقة الجارية). أول ما الأجزاء كلها تتقرأ بتبدأ دورة جديدة لوحدها، والأهل يشاركوا بالكود على طول السنة.</p>' +
      '<div class="wx-card"><div class="wx-lbl">عن مين؟</div><input id="wq-to" class="wx-in" maxlength="40" placeholder="مثلاً: جدي رحمه الله">' +
      '<button class="wx-btn gold" data-x="waqf-create" style="margin-top:10px">إنشاء ختمة الوقف</button></div>' +
      '<div class="wx-card"><div class="wx-lbl">انضمام بكود</div><input id="gk-join" class="wx-in" dir="ltr" maxlength="6" placeholder="الكود (٦ حروف)" autocapitalize="characters">' +
      '<button class="wx-btn" data-x="gk-joinbtn" style="margin-top:10px">انضم</button></div>' +
      '<button class="wx-btn" data-x="gk-home" style="margin-top:6px">كل الختمات</button><div class="wx-err" id="gk-err"></div>', gkUnsub);
  }
  function waqfCreate(to) {
    to = (to || '').trim(); if (!to) { toast('اكتب الاسم'); return; }
    var u = gkUser(); if (!u) return;
    var code = newCode(), ref = fdb().collection('khatmas').doc(code), members = {}; members[u.uid] = gkName();
    ref.set({ name: 'ختمة وقف عن ' + to, to: to, waqf: true, round: 1, owner: u.uid, createdAt: Date.now(), members: members, juz: {}, history: {} })
      .then(function () { gkAdd(code, 'ختمة وقف عن ' + to); gkOpen(code); })
      .catch(function (e) { gkShowErr(gkErr(e)); });
  }
  function gkWrite(fn) {
    var ref = fdb().collection('khatmas').doc(GK.code), u = gkUser();
    if (!u) { toast('سجّل دخول الأول'); return Promise.resolve(); }
    return fn(ref, u).catch(function (e) { toast(gkErr(e)); });
  }
  function gkTake(j) {
    gkWrite(function (ref, u) {
      return fdb().runTransaction(function (tx) {
        return tx.get(ref).then(function (s) {
          var x = ((s.data() || {}).juz || {})[j];
          if (x && x.u !== u.uid) throw { message: 'الجزء ده اتاخد قبل كده' };
          var upd = {}; upd['juz.' + j] = { u: u.uid, n: gkName(), d: false, t: Date.now() }; upd['members.' + u.uid] = gkName();
          tx.update(ref, upd);
        });
      }).then(function () { toast('الجزء ' + j + ' بقى عندك 🤍'); });
    });
  }
  function gkSet(j, patch) {
    gkWrite(function (ref) { var upd = {}; Object.keys(patch).forEach(function (k) { upd['juz.' + j + '.' + k] = patch[k]; }); return ref.update(upd); });
  }
  function gkDrop(j) {
    gkWrite(function (ref) { var upd = {}; upd['juz.' + j] = global.firebase.firestore.FieldValue.delete(); return ref.update(upd).then(function () { GK.sel = null; }); });
  }
  function gkAny() {
    var d = GK.data || {}, free = []; for (var j = 1; j <= 30; j++) if (!(d.juz || {})[j]) free.push(j);
    if (!free.length) { toast('كل الأجزاء اتاخدت'); return; }
    var j2 = free[Math.floor(Math.random() * free.length)]; GK.sel = j2; gkTake(j2);
  }
  function gkInvite() {
    var d = GK.data || {};
    var lk = global.WirdLink ? global.WirdLink.make('k', GK.code) : '';
    var txt = 'انضم لختمتنا "' + (d.name || '') + '" في تطبيق نور القرآن 🤍' +
      (lk ? '\nافتح الرابط ده وهتدخل الختمة على طول:\n' + lk : '') +
      '\nالكود: ' + GK.code + '\n(من التطبيق: ورد اليوم ← ختمة جماعية ← انضمام بكود)';
    var links = B().linksText ? B().linksText() : '';
    if (B().shareText) B().shareText(txt + (links ? '\n\nلو معندكش التطبيق:\n' + links : '')); else copyText(txt);
  }
  /* V118: دخول الختمة من رابط الدعوة (جماعية أو وقف — نفس المجموعة في Firestore) */
  function joinKhatmaLink(code) {
    wxShow('gk', 'ختمة جماعية', '<p class="wx-p">جارٍ الانضمام للختمة…</p><div class="wx-err" id="gk-err"></div>' +
      '<button class="wx-btn" data-x="gk-home" style="margin-top:12px">كل الختمات</button>', gkUnsub);
    if (!fsOk()) { gkShowErr('المزامنة السحابية مش متاحة دلوقتي. اتأكد من الإنترنت وجرّب تاني.'); return; }
    gkJoin(code);
  }

  /* =========================================================
     واجهة الرئيسية + المزيد
     ========================================================= */
  function homeTiles() {
    return '<div class="wx-home">' +
      '<div class="wx-sec">ورد على حسب إحساسك</div>' +
      '<div class="wx-moods">' + MOODS.slice(0, 4).map(function (m) { return '<button class="wx-mchip" data-x="mood" data-m="' + m.id + '">' + m.ic + ' ' + m.label + '</button>'; }).join('') +
      '<button class="wx-mchip" data-x="mood-menu">المزيد…</button></div>' +
      '</div>';
  }
  function allTiles() {
    return (global.WirdExtras2 ? global.WirdExtras2.tiles() : '') + (global.WirdExtras3 ? global.WirdExtras3.tiles() : '') + (global.WirdExtras4 ? global.WirdExtras4.tiles() : '') + (global.WirdExtras5 ? global.WirdExtras5.tiles() : '') + (global.WirdExtras6 ? global.WirdExtras6.tiles() : '');
  }
  function hubButton() {
    var n = (allTiles().match(/class="bdg"/g) || []).length;
    return '<button class="wx-hub" data-x="hub">✨ كل ميزات ورد' + (n ? '<i class="bdg" style="position:static;margin-right:8px">' + n + ' جديد</i>' : '') + '</button>';
  }
  function hubScreen() {
    var secs = [['الدعاء والتدبّر', ['dua', 'tad', 'journal', 'word']], ['الحفظ والقراءة', ['srs', 'ramadan', 'khushu', 'share-card']], ['مع الناس', ['gk', 'waqf', 'room', 'partner', 'ded-list']], ['حياتك اليومية', ['sleep', 'drive', 'kids']], ['رحلتك', ['garden', 'journey', 'backup']], ['بحث ومتابعة', ['qsearch', 'fastcal', 'smartrem', 'simple', 'blind']]];
    var tmp = document.createElement('div'); tmp.innerHTML = allTiles() + '<div class="wx-tiles">' +
      '<button data-x="share-card"><span class="ic">🖼</span>بطاقة آية</button><button data-x="gk"><span class="ic">👥</span>ختمة جماعية</button><button data-x="khushu"><span class="ic">🌙</span>وضع الخشوع</button></div>';
    var by = {}; tmp.querySelectorAll('button[data-x]').forEach(function (b) { by[b.dataset.x] = b.outerHTML; });
    var plus = '';
    try {
      if (global.TasneemPlus && global.TasneemPlus.cards) {
        plus = '<div class="wx-sec">ورد PLUS — أدوات القراءة والحفظ</div><div class="wx-tiles wx-tiles2">' +
          global.TasneemPlus.cards().map(function (c) { return '<button data-x="plus-open" data-p="' + c[0] + '"><span class="ic">' + c[1] + '</span>' + c[2] + '</button>'; }).join('') + '</div>';
      }
    } catch (e) {}
    wxShow('hub', 'المزايا', '<div class="wx-sec">ميزات ورد</div>' + secs.map(function (sc) {
      return '<div class="wx-sec">' + sc[0] + '</div><div class="wx-tiles wx-tiles2">' + sc[1].map(function (k) { return by[k] || ''; }).join('') + '</div>';
    }).join('') + plus);
  }
  function moreItems(st) {
    var m = new Date(); m = m.getHours() * 60 + m.getMinutes();
    var noLoc = st.lat === null || st.lat === undefined;
    return (global.WirdExtras6 ? global.WirdExtras6.moreItems(st) : '');
  }
  function khushuStat() {
    var c = Store.counterStats('khushuSecs');
    return { today: Math.round(c.today / 60), total: Math.round(c.total / 60) };
  }

  /* =========================================================
     الأحداث
     ========================================================= */
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-x]'); if (!t) return;
    var x = t.dataset.x;
    switch (x) {
      case 'wx-close': wxClose(); break;
      case 'share-card': openShare(); break;
      case 'share-ayah': {
        var n = +t.dataset.n || 1; openShare(+t.dataset.s, +t.dataset.a); SC.n = n; scRefreshChips(); scRedraw(); break;
      }
      case 'sc-bg': if (t.dataset.v === 'pick') { var f = $('#sc-file'); if (f) f.click(); } else { SC.bg = t.dataset.v; scRefreshChips(); scRedraw(); } break;
      case 'sc-fmt': SC.fmt = t.dataset.v; scRefreshChips(); scRedraw(); break;
      case 'sc-n': SC.n = +t.dataset.v; scRefreshChips(); scRedraw(); break;
      case 'sc-a+': scSetA(SC.a + 1); break;
      case 'sc-a-': scSetA(SC.a - 1); break;
      case 'sc-cur': { var c = currentWirdAyah(); if (c) { SC.s = c.s; SC.a = c.a; SC.n = 1; scRender(); } break; }
      case 'sc-share': scShare(); break;
      case 'sc-save': scSave(); break;
      case 'mood': openMood(t.dataset.m); break;
      case 'mood-menu': moodMenu(); break;
      case 'copy': copyText(t.dataset.t || t.textContent); break;
      case 'khushu': openKhushu(); break;
      case 'kh-close': closeKhushu(); break;
      case 'kh-next': khMove(1); khShowBars(); break;
      case 'kh-prev': khMove(-1); khShowBars(); break;
      case 'kh-fs+': Store.setSetting('khushuFs', Math.min(72, khFs() + 4)); khDraw(); khShowBars(); break;
      case 'kh-fs-': Store.setSetting('khushuFs', Math.max(20, khFs() - 4)); khDraw(); khShowBars(); break;
      case 'kh-tap': if (!KH.swiped) { var el = khEl(); if (el.classList.contains('bars')) { el.classList.remove('bars'); clearTimeout(KH.hide); } else khShowBars(); } break;
      case 'tod-prev': todPreview(t.dataset.v); break;
      case 'gk': gkHome(); break;
      case 'waqf': waqfHome(); break;
      case 'waqf-create': waqfCreate(($('#wq-to') || {}).value); break;
      case 'hub': hubScreen(); break;
      case 'plus-open': wxClose(); if (global.TasneemPlus) global.TasneemPlus.openPanel(t.dataset.p); break;
      case 'gk-home': gkHome(); break;
      case 'gk-login': wxClose(); if (B().accountSheet) B().accountSheet(); break;
      case 'gk-create': gkCreate(($('#gk-new') || {}).value); break;
      case 'gk-joinbtn': gkJoin(($('#gk-join') || {}).value); break;
      case 'gk-open': gkOpen(t.dataset.c); break;
      case 'gk-cell': GK.sel = (GK.sel === +t.dataset.j) ? null : +t.dataset.j; gkDraw(); break;
      case 'gk-take': gkTake(+t.dataset.j); break;
      case 'gk-done': gkSet(+t.dataset.j, { d: true }); toast('تقبّل الله 🤍'); break;
      case 'gk-undone': gkSet(+t.dataset.j, { d: false }); break;
      case 'gk-drop': gkDrop(+t.dataset.j); break;
      case 'gk-any': gkAny(); break;
      case 'gk-read': if (B().openReader && global.JUZ_PAGES) B().openReader(global.JUZ_PAGES[+t.dataset.j - 1], false); break;
      case 'gk-invite': gkInvite(); break;
      case 'gk-leave': if (global.confirm('تخرج من الختمة دي؟ (أجزاؤك هتفضل مسجّلة باسمك)')) { gkRemove(GK.code); gkHome(); } break;
    }
  });
  document.addEventListener('change', function (e) {
    var t = e.target.closest && e.target.closest('[data-x-change]'); if (!t) return;
    switch (t.dataset.xChange) {
      case 'sc-s': scSetS(t.value); break;
      case 'sc-a': scSetA(t.value); break;
      case 'sc-file': scPickFile(t.files && t.files[0]); t.value = ''; break;
      case 'gk-name': { var v = (t.value || '').trim().slice(0, 20); if (v) Store.setField('gkName', v); break; }
    }
  });

  global.WirdExtras = {
    init: function () { todApply(); todStart(); if (global.WirdExtras2) global.WirdExtras2.init(); if (global.WirdExtras6) global.WirdExtras6.init(); },
    refreshBg: todApply,
    openHub: hubScreen,
    homeTiles: homeTiles,
    moreItems: moreItems,
    khushuStat: khushuStat,
    openShare: openShare,
    joinKhatma: joinKhatmaLink,
    ui: { wxShow: wxShow, wxBody: wxBody, wxClose: wxClose, toast: toast, esc: esc, copyText: copyText, ayahOf: ayahOf, stripB: stripB,
      surahNm: surahNm, shareBlob: shareBlob, moods: MOODS, currentWirdAyah: currentWirdAyah, todAt: todAt, fsOk: fsOk, fdb: fdb,
      user: gkUser, myName: gkName, gkOpen: gkOpen, gkAdd: gkAdd, B: B, rr: rr, wrapLines: wrapLines, FONT: FONT },
    /* بيرجع true لو قفل نافذة (لزر الرجوع) */
    back: function () {
      if (global.TasneemPlus && global.TasneemPlus.isOpen && global.TasneemPlus.isOpen()) { global.TasneemPlus.closePanel(); hubScreen(); return true; }
      if (global.WirdExtras6 && global.WirdExtras6.back()) return true;
      if (global.WirdExtras4 && global.WirdExtras4.back()) return true;
      if (global.WirdExtras3 && global.WirdExtras3.back()) return true;
      if (KH.open) { closeKhushu(); return true; }
      if ($('#wx') && $('#wx').classList.contains('open')) { wxClose(); return true; }
      return false;
    },
    _test: { todAt: todAt, phaseName: phaseName, drawCard: drawCard, SC: SC }
  };
})(window);

/* ===== wird-extras2.js ===== */
/* ورد V89 — خمس ميزات إضافية:
   1) دفتر الدعاء + أوقات الإجابة   2) غرفة تلاوة مشتركة   3) مذكرات قرآنية + كتاب السنة
   4) بستان ورد   5) شريك ورد
   بيعتمد على window.WirdExtras.ui (من wird-extras.js) */
(function (global) {
  'use strict';

  function U() { return global.WirdExtras.ui; }
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return U().esc(s); }
  function toast(m) { U().toast(m); }
  function uid6() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function fmtT(d) { return d ? d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) : '--'; }
  function fmtD(ts) { return new Date(ts).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }); }
  function list(k) { var l = Store.raw()[k]; return Array.isArray(l) ? l : []; }
  function nat() { return U().B().nat ? U().B().nat() : null; }

  /* دخول Firebase مشترك بين غرفة التلاوة وشريك ورد */
  function needAuth(kind, title, cb) {
    if (!U().fsOk()) { U().wxShow(kind, title, '<p class="wx-p">المزامنة السحابية مش متاحة دلوقتي. اتأكد من الإنترنت وجرّب تاني.</p>'); return; }
    if (!U().user()) {
      U().wxShow(kind, title, '<p class="wx-p">الميزة دي محتاجة تسجيل دخول بإيميلك الأول.</p><button class="wx-btn gold" data-x="gk-login">تسجيل الدخول / إنشاء حساب</button>');
      return;
    }
    cb();
  }
  function fsErr(e) {
    var c = e && e.code;
    if (c === 'permission-denied') return 'قواعد Firestore مش بتسمح بالميزة دي لسه — شوف FIXES-V89-AR.md (قسم القواعد).';
    if (c === 'unavailable') return 'مفيش اتصال بالإنترنت';
    return (e && e.message) || 'حصل خطأ';
  }
  var CODE_CH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  function newCode() { var s = ''; for (var i = 0; i < 6; i++) s += CODE_CH[Math.floor(Math.random() * CODE_CH.length)]; return s; }

  /* =========================================================
     1) دفتر الدعاء + أوقات الإجابة
     ========================================================= */
  var PR = [['fajr', 'الفجر'], ['dhuhr', 'الظهر'], ['asr', 'العصر'], ['maghrib', 'المغرب'], ['isha', 'العشاء']];
  function windowsFor(d) {
    var cT = U().B().computeTimes; if (!cT) return [];
    var t = cT(d), n = cT(new Date(d.getTime() + 86400000)); if (!t) return [];
    var out = [];
    if (t.maghrib && n && n.fajr) out.push({ k: 'third', label: 'الثلث الأخير من الليل', from: new Date(t.maghrib.getTime() + (n.fajr - t.maghrib) * 2 / 3), to: n.fajr });
    PR.forEach(function (p) { if (t[p[0]]) out.push({ k: 'iq-' + p[0], label: 'بين الأذان والإقامة (' + p[1] + ')', from: t[p[0]], to: new Date(t[p[0]].getTime() + 10 * 60000) }); });
    if (d.getDay() === 5 && t.maghrib) out.push({ k: 'jumua', label: 'آخر ساعة قبل المغرب يوم الجمعة', from: new Date(t.maghrib.getTime() - 3600000), to: t.maghrib });
    return out.sort(function (a, b) { return a.from - b.from; });
  }
  function allWindows() {
    var now = new Date(), res = [];
    for (var i = -1; i <= 2; i++) res = res.concat(windowsFor(new Date(now.getTime() + i * 86400000)));
    return res.sort(function (a, b) { return a.from - b.from; });
  }
  function activeWindow() {
    var now = new Date(), w = allWindows().filter(function (x) { return x.from <= now && now < x.to; });
    return w[0] || null;
  }
  function nextWindow() {
    var now = new Date(), w = allWindows().filter(function (x) { return x.from > now; });
    return w[0] || null;
  }
  function duaBook() { return list('duaBook'); }
  function duaSave(l) { Store.setField('duaBook', l); duaSchedule(); }
  function pendingDuas() { return duaBook().filter(function (x) { return !x.ans; }); }

  function duaSchedule() {
    try {
      var LN = global.Capacitor && global.Capacitor.Plugins && global.Capacitor.Plugins.LocalNotifications;
      if (!LN) return;
      var ids = []; for (var i = 88000; i < 88030; i++) ids.push({ id: i });
      LN.cancel({ notifications: ids }).catch(function () {});
      if (Store.settings().duaRemind === false) return;
      var pend = pendingDuas(); if (!pend.length) return;
      var body = pend.slice(0, 2).map(function (x) { return x.text.slice(0, 60); }).join(' • ');
      var now = new Date(), notes = [], id = 88000;
      for (var d = 0; d < 3; d++) {
        windowsFor(new Date(now.getTime() + d * 86400000)).forEach(function (w) {
          if ((w.k === 'third' || w.k === 'jumua') && w.from > now && id < 88030)
            notes.push({ id: id++, title: 'وقت إجابة — ' + w.label, body: 'ادعُ بـ: ' + body, schedule: { at: w.from, allowWhileIdle: true },
              smallIcon: 'ic_stat_mosque', channelId: 'dhikr_v2', autoCancel: true, extra: { kind: 'dua' } });
        });
      }
      if (notes.length) LN.schedule({ notifications: notes }).catch(function () {});
    } catch (e) {}
  }
  function duaStatusHtml() {
    var cT = U().B().computeTimes, hasLoc = cT && cT(new Date());
    if (!hasLoc) return '<div class="dua-status">حدّد موقعك من شاشة الصلاة عشان أعرّفك أوقات الإجابة بدقة.</div>';
    var a = activeWindow();
    if (a) return '<div class="dua-status on">🌟 دلوقتي وقت إجابة: <b>' + esc(a.label) + '</b><br><small>لحد ' + fmtT(a.to) + ' — ادعُ بحاجتك</small></div>';
    var n = nextWindow();
    return n ? '<div class="dua-status">الجاي: <b>' + esc(n.label) + '</b><br><small>الساعة ' + fmtT(n.from) + '</small></div>' : '';
  }
  function openDua() {
    var pend = pendingDuas(), ans = duaBook().filter(function (x) { return x.ans; }).sort(function (a, b) { return b.ans - a.ans; });
    U().wxShow('dua', 'دفتر الدعاء',
      duaStatusHtml() +
      '<div class="wx-card"><div class="wx-lbl">اكتب حاجة محتاج تدعي بيها</div>' +
        '<textarea id="dua-in" class="wx-in" rows="2" maxlength="200" placeholder="مثلاً: شفاء أمي، شغل كويس، الذرية الصالحة…"></textarea>' +
        '<button class="wx-btn gold" data-x="dua-add" style="margin-top:10px">أضف للدفتر</button></div>' +
      '<div class="wx-sec">محتاج أدعي بيه (' + pend.length + ')</div>' +
      (pend.length ? pend.map(function (x) {
        return '<div class="dua-item"><div class="dua-t">' + esc(x.text) + '</div><div class="dua-d">منذ ' + fmtD(x.ts) + '</div>' +
          '<div class="mood-acts"><button class="wx-chip" data-x="dua-ans" data-id="' + x.id + '">✓ استجاب الله</button><button class="wx-chip" data-x="dua-del" data-id="' + x.id + '">🗑</button></div></div>';
      }).join('') : '<p class="wx-p" style="color:#9fb0d8">مفيش حاجة في الدفتر لسه.</p>') +
      '<div class="wx-sec">سجل الشكر — استجاب الله (' + ans.length + ')</div>' +
      (ans.length ? ans.map(function (x) {
        return '<div class="dua-item ans"><div class="dua-t">🤍 ' + esc(x.text) + '</div><div class="dua-d">استجاب الله بتاريخ ' + fmtD(x.ans) + '</div>' +
          '<div class="mood-acts"><button class="wx-chip" data-x="dua-un" data-id="' + x.id + '">↩ رجّعها</button><button class="wx-chip" data-x="dua-del" data-id="' + x.id + '">🗑</button></div></div>';
      }).join('') : '<p class="wx-p" style="color:#9fb0d8">لما ربنا يستجيب لحاجة علّمها هنا وهتتجمع عندك نعمه.</p>') +
      '<div class="item dua-rem"><span class="lb">نبّهني في وقت الثلث الأخير وساعة الجمعة</span>' +
        '<button class="switch' + (Store.settings().duaRemind === false ? '' : ' on') + '" data-x="dua-rem"><i></i></button></div>');
  }

  /* =========================================================
     2) غرفة تلاوة مشتركة
     ========================================================= */
  var RM = { code: null, unsub: null, data: null, audio: null, key: '', muted: false, loading: false };
  function rmStop() {
    if (RM.audio) { try { RM.audio.pause(); } catch (e) {} }
    RM.key = '';
  }
  function rmLeave() { if (RM.unsub) { try { RM.unsub(); } catch (e) {} RM.unsub = null; } rmStop(); RM.code = null; RM.data = null; }
  function rmIsHost() { return !!(RM.data && U().user() && RM.data.owner === U().user().uid); }
  function rmRef() { return U().fdb().collection('rooms').doc(RM.code); }
  function rmHome() {
    rmLeave();
    needAuth('room', 'غرفة تلاوة', function () {
      var opts = ''; for (var i = 1; i <= 114; i++) opts += '<option value="' + i + '">' + i + ' — ' + esc(U().surahNm(i)) + '</option>';
      var last = Store.raw().roomLast;
      U().wxShow('room', 'غرفة تلاوة',
        '<p class="wx-p">اسمعوا نفس القارئ ونفس الآية في نفس اللحظة. صاحب الغرفة بيشغّل، والباقي بيسمع معاه.</p>' +
        (last ? '<button class="gk-item" data-x="rm-open" data-c="' + esc(last) + '"><b>آخر غرفة</b><span>' + esc(last) + '</span></button>' : '') +
        '<div class="wx-card"><div class="wx-lbl">غرفة جديدة</div><input id="rm-name" class="wx-in" maxlength="30" placeholder="اسم الغرفة (مثلاً: سهرة القرآن)">' +
          '<div class="wx-row" style="margin-top:10px"><label>تبدأ من</label><select id="rm-s">' + opts + '</select></div>' +
          '<button class="wx-btn gold" data-x="rm-create">إنشاء</button></div>' +
        '<div class="wx-card"><div class="wx-lbl">انضمام بكود</div><input id="rm-join" class="wx-in" dir="ltr" maxlength="6" placeholder="الكود" autocapitalize="characters">' +
          '<button class="wx-btn" data-x="rm-joinbtn" style="margin-top:10px">انضم</button></div>' +
        '<div class="wx-err" id="rm-err"></div>', rmLeave);
    });
  }
  function rmErr(e) { var x = $('#rm-err'); if (x) x.textContent = fsErr(e); else toast(fsErr(e)); }
  function rmCreate() {
    var name = (($('#rm-name') || {}).value || '').trim() || 'غرفة تلاوة', s = +($('#rm-s') || {}).value || 1, u = U().user();
    var code = newCode(), mem = {}; mem[u.uid] = U().myName();
    var reciter = Store.settings().reciter || 'yasser';
    U().fdb().collection('rooms').doc(code).set({ name: name, owner: u.uid, reciter: reciter, s: s, a: 1, playing: false, seq: 0, members: mem, createdAt: Date.now() })
      .then(function () { Store.setField('roomLast', code); rmOpen(code); }).catch(rmErr);
  }
  function rmJoin(code) {
    code = (code || '').trim().toUpperCase(); if (code.length < 4) { toast('اكتب الكود'); return; }
    var u = U().user(), ref = U().fdb().collection('rooms').doc(code);
    ref.get().then(function (s) {
      if (!s.exists) throw { message: 'الكود ده مش موجود' };
      var upd = {}; upd['members.' + u.uid] = U().myName();
      return ref.update(upd).then(function () { Store.setField('roomLast', code); rmOpen(code); });
    }).catch(rmErr);
  }
  function rmOpen(code) {
    rmLeave(); RM.code = code;
    U().wxShow('room', 'غرفة تلاوة', '<p class="wx-p">جارٍ التحميل…</p>', rmLeave);
    RM.unsub = rmRef().onSnapshot(function (s) {
      if (!s.exists) { toast('الغرفة دي اتحذفت'); rmHome(); return; }
      RM.data = s.data(); rmDraw(); rmSync();
    }, function (e) { U().wxBody('<p class="wx-p">' + esc(fsErr(e)) + '</p><button class="wx-btn" data-x="rm-leave">رجوع</button>'); });
  }
  function rmDraw() {
    var d = RM.data, host = rmIsHost(); if (!d) return;
    var a = U().ayahOf(d.s, d.a), names = Object.keys(d.members || {}).map(function (k) { return d.members[k]; });
    var top = '<div class="gk-head"><span class="gk-code" data-x="copy" data-t="' + esc(RM.code) + '">الكود: <b dir="ltr">' + esc(RM.code) + '</b> 📋</span>' +
      '<button class="wx-chip" data-x="rm-invite">📤 ادعُ حد</button></div>';
    var body = '<div class="rm-ayah"><div class="rm-ref">' + esc(U().surahNm(d.s)) + ' — آية ' + d.a + '</div>' +
      '<div class="rm-text" id="rm-text">' + (a ? esc(U().stripB(a.t)) : '') + '</div></div>';
    var ctr = host
      ? '<div class="rm-ctl"><button class="kh-b2" data-x="rm-next">⏭</button><button class="kh-b2 big" data-x="rm-play">' + (d.playing ? '⏸' : '▶') + '</button><button class="kh-b2" data-x="rm-prev">⏮</button></div>' +
        '<div class="wx-row"><label>انتقل لـ</label><select id="rm-goto" data-x-change="rm-goto">' + (function () { var o = ''; for (var i = 1; i <= 114; i++) o += '<option value="' + i + '"' + (i === d.s ? ' selected' : '') + '>' + i + ' — ' + esc(U().surahNm(i)) + '</option>'; return o; })() + '</select></div>'
      : '<div class="rm-ctl"><div class="rm-st">' + (d.playing ? '🎧 المضيف بيشغّل — بتسمع معاه' : '⏸ المضيف واقف دلوقتي') + '</div>' +
        '<button class="wx-chip" data-x="rm-mute">' + (RM.muted ? '🔇 الصوت مقفول' : '🔊 الصوت شغّال') + '</button></div>' +
        '<button class="wx-btn" id="rm-tap" data-x="rm-tap" style="display:none">▶ اضغط للاستماع</button>';
    U().wxShow('room', d.name || 'غرفة تلاوة',
      top + body + ctr +
      '<div class="wx-sec">في الغرفة (' + names.length + ')</div><div class="gk-people">' + names.map(function (n) { return '<div class="gk-p"><span>' + esc(n) + '</span></div>'; }).join('') + '</div>' +
      '<div class="wx-lbl" style="margin-top:12px">القارئ: ' + esc(Quran.reciterName ? Quran.reciterName(d.reciter) : d.reciter) + '</div>' +
      '<div class="wx-btns"><button class="wx-btn" data-x="rm-leave">خروج</button></div>', rmLeave);
  }
  function rmSync() {
    var d = RM.data; if (!d) return;
    if (!d.playing) { rmStop(); return; }
    var key = d.s + ':' + d.a + ':' + d.seq;
    if (key === RM.key && RM.audio && !RM.audio.paused) return;
    if (RM.loading && key === RM.key) return;
    RM.key = key; rmPlay(d);
  }
  function rmPlay(d) {
    if (!RM.audio) RM.audio = new Audio();
    var el = RM.audio, key = RM.key; RM.loading = true;
    Quran.getPlayableAudioUrl(d.s, d.a, d.reciter || 'yasser').then(function (url) {
      if (key !== RM.key) return;
      el.src = url; el.muted = RM.muted;
      el.onended = function () { if (rmIsHost()) rmAdvance(); };
      el.onerror = function () { toast('تعذّر تشغيل الآية'); };
      return el.play();
    }).then(function () { RM.loading = false; var b = $('#rm-tap'); if (b) b.style.display = 'none'; })
      .catch(function () { RM.loading = false; var b = $('#rm-tap'); if (b) b.style.display = ''; });
  }
  function rmAdvance() {
    var d = RM.data, n = U().ayahOf(d.s, d.a + 1);
    if (n) rmRef().update({ a: d.a + 1, seq: (d.seq || 0) + 1 }).catch(function (e) { toast(fsErr(e)); });
    else rmRef().update({ playing: false }).catch(function () {});
  }
  function rmStep(dir) {
    var d = RM.data, a = d.a + dir, s = d.s;
    if (a < 1) { if (s > 1) { s--; a = global.SURAH_META[s - 1][2]; } else a = 1; }
    else if (!U().ayahOf(s, a)) { if (s < 114) { s++; a = 1; } else a = d.a; }
    rmRef().update({ s: s, a: a, seq: (d.seq || 0) + 1 }).catch(function (e) { toast(fsErr(e)); });
  }
  function rmInvite() {
    var d = RM.data || {};
    var lk = global.WirdLink ? global.WirdLink.make('r', RM.code) : '';
    var txt = 'تعالى نسمع القرآن مع بعض في غرفة "' + (d.name || '') + '" على تطبيق نور القرآن 🎧' +
      (lk ? '\nافتح الرابط ده وهتدخل الغرفة على طول:\n' + lk : '') +
      '\nالكود: ' + RM.code + '\n(ورد اليوم ← غرفة تلاوة ← انضمام بكود)';
    var links = U().B().linksText ? U().B().linksText() : '';
    if (U().B().shareText) U().B().shareText(txt + (links ? '\n\nلو معندكش التطبيق:\n' + links : '')); else U().copyText(txt);
  }

  /* =========================================================
     3) مذكرات قرآنية + كتاب السنة
     ========================================================= */
  var J_EXTRA = [{ id: 'joy', ic: '😊', label: 'فرحان' }, { id: 'calm', ic: '😌', label: 'مطمئن' }, { id: 'hope', ic: '🌱', label: 'متفائل' }];
  function jMoods() { return U().moods.concat(J_EXTRA); }
  function jMood(id) { return jMoods().filter(function (m) { return m.id === id; })[0]; }
  function jList() { return list('journal').slice().sort(function (a, b) { return b.ts - a.ts; }); }
  var JF = { s: 1, a: 1, m: '', note: '' };
  function openJournal() {
    var l = jList(), groups = {}, order = [];
    l.forEach(function (e) {
      var k = new Date(e.ts).toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' });
      if (!groups[k]) { groups[k] = []; order.push(k); } groups[k].push(e);
    });
    U().wxShow('journal', 'مذكراتي القرآنية',
      '<p class="wx-p">سجّل الآية اللي لمست قلبك مع إحساسك. وفي آخر السنة هتلاقي «كتاب سنتك».</p>' +
      '<div class="wx-btns" style="margin-top:0"><button class="wx-btn gold" data-x="j-add">+ سجّل آية</button><button class="wx-btn" data-x="j-year">📅 كتاب السنة</button></div>' +
      (l.length ? order.map(function (k) {
        return '<div class="wx-sec">' + esc(k) + '</div>' + groups[k].map(jCard).join('');
      }).join('') : '<p class="wx-p" style="color:#9fb0d8;margin-top:16px">مفيش مذكرات لسه. ابدأ بأول آية.</p>'));
  }
  function jCard(e) {
    var a = U().ayahOf(e.s, e.a), m = jMood(e.m), t = a ? U().stripB(a.t) : '';
    if (t.length > 180) t = t.slice(0, 180) + '…';
    return '<div class="mood-ayah"><div class="jr-top"><span>' + (m ? m.ic + ' ' + esc(m.label) : '📔') + '</span><span>' + fmtD(e.ts) + '</span></div>' +
      '<div class="mood-ayah-t" style="font-size:20px">﴿' + esc(t) + '﴾</div>' +
      '<div class="mood-ref">' + esc(U().surahNm(e.s)) + ' — آية ' + e.a + '</div>' +
      (e.note ? '<div class="jr-note">' + esc(e.note) + '</div>' : '') +
      '<div class="mood-acts"><button class="wx-chip" data-x="share-ayah" data-s="' + e.s + '" data-a="' + e.a + '" data-n="1">🖼 بطاقة</button><button class="wx-chip" data-x="j-del" data-id="' + e.id + '">🗑</button></div></div>';
  }
  function jForm() {
    var opts = ''; for (var i = 1; i <= 114; i++) opts += '<option value="' + i + '"' + (i === JF.s ? ' selected' : '') + '>' + i + ' — ' + esc(U().surahNm(i)) + '</option>';
    var a = U().ayahOf(JF.s, JF.a);
    U().wxShow('journal', 'سجّل آية',
      '<div class="wx-card"><div class="wx-row"><label>السورة</label><select id="jf-s" data-x-change="jf-s">' + opts + '</select></div>' +
      '<div class="wx-row"><label>الآية</label><input id="jf-a" type="number" min="1" max="' + global.SURAH_META[JF.s - 1][2] + '" value="' + JF.a + '" data-x-change="jf-a" class="wx-in"></div>' +
      '<div class="mood-ayah-t" id="jf-prev" style="font-size:19px">' + (a ? '﴿' + esc(U().stripB(a.t)) + '﴾' : '') + '</div></div>' +
      '<div class="wx-card"><div class="wx-lbl">إحساسك مع الآية دي</div><div class="wx-chips">' + jMoods().map(function (m) {
        return '<button class="wx-chip' + (JF.m === m.id ? ' on' : '') + '" data-x="jf-m" data-v="' + m.id + '">' + m.ic + ' ' + esc(m.label) + '</button>'; }).join('') + '</div>' +
      '<div class="wx-lbl" style="margin-top:12px">ملاحظتك (اختياري)</div><textarea id="jf-note" class="wx-in" rows="3" maxlength="400" data-x-change="jf-note">' + esc(JF.note) + '</textarea></div>' +
      '<div class="wx-btns"><button class="wx-btn gold" data-x="j-save">حفظ في مذكراتي</button><button class="wx-btn" data-x="journal">إلغاء</button></div>');
  }
  function jPrev() { var a = U().ayahOf(JF.s, JF.a), p = $('#jf-prev'); if (p) p.textContent = a ? '﴿' + U().stripB(a.t) + '﴾' : ''; }
  function jAdd(s, a) {
    if (!global.Quran || !Quran.ready()) { toast('نزّل المصحف الأول'); return; }
    if (s) { JF.s = +s; JF.a = +a; } else { var c = U().currentWirdAyah(); if (c) { JF.s = c.s; JF.a = c.a; } }
    JF.m = ''; JF.note = ''; jForm();
  }
  function jSave() {
    if (!U().ayahOf(JF.s, JF.a)) { toast('الآية دي مش موجودة'); return; }
    var note = ($('#jf-note') || {}).value || JF.note;
    var l = list('journal').slice(); l.push({ id: uid6(), s: JF.s, a: JF.a, m: JF.m, note: (note || '').trim(), ts: Date.now() });
    Store.setField('journal', l); toast('اتسجّلت في مذكراتك 📔'); openJournal();
  }
  function yearStats(y) {
    var l = list('journal').filter(function (e) { return new Date(e.ts).getFullYear() === y; });
    var moods = {}, surahs = {};
    l.forEach(function (e) { if (e.m) moods[e.m] = (moods[e.m] || 0) + 1; surahs[e.s] = (surahs[e.s] || 0) + 1; });
    return { list: l, moods: moods, surahs: Object.keys(surahs).length };
  }
  function jYear(y) {
    y = y || new Date().getFullYear();
    var st = yearStats(y), years = {}; list('journal').forEach(function (e) { years[new Date(e.ts).getFullYear()] = 1; });
    years[new Date().getFullYear()] = 1;
    U().wxShow('journal', 'كتاب سنتي ' + y,
      '<div class="wx-chips" style="margin-bottom:10px">' + Object.keys(years).sort().reverse().map(function (yy) { return '<button class="wx-chip' + (+yy === y ? ' on' : '') + '" data-x="j-year" data-y="' + yy + '">' + yy + '</button>'; }).join('') + '</div>' +
      (st.list.length ? '<div class="sc-prev"><canvas id="jy-canvas"></canvas></div>' +
        '<div class="wx-btns"><button class="wx-btn gold" data-x="j-share-year" data-y="' + y + '">📤 شارك البطاقة</button><button class="wx-btn" data-x="j-copy-year" data-y="' + y + '">📋 انسخ كنص</button></div>'
        : '<p class="wx-p">مفيش مذكرات في ' + y + '.</p>') +
      '<div class="wx-btns"><button class="wx-btn" data-x="journal">⬅ مذكراتي</button></div>');
    if (st.list.length) drawYear($('#jy-canvas'), y);
  }
  function drawYear(c, y) {
    var st = yearStats(y), W = 1080, H = 1350; c.width = W; c.height = H;
    var ctx = c.getContext('2d'), FONT = U().FONT;
    var g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#050b22'); g.addColorStop(.6, '#10204a'); g.addColorStop(1, '#1b3068');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(228,200,107,.9)'; ctx.lineWidth = 4; U().rr(ctx, 34, 34, W - 68, H - 68, 36); ctx.stroke();
    ctx.direction = 'rtl'; ctx.textAlign = 'center';
    ctx.fillStyle = '#E4C86B'; ctx.font = '700 64px ' + FONT; ctx.fillText('كتاب سنتي مع القرآن', W / 2, 150);
    ctx.fillStyle = '#FFF6DC'; ctx.font = '700 120px ' + FONT; ctx.fillText(String(y), W / 2, 285);
    ctx.font = '700 46px ' + FONT; ctx.fillStyle = '#FFF6DC';
    ctx.fillText(st.list.length + ' آية سجّلتها • ' + st.surahs + ' سورة', W / 2, 375);
    /* توزيع المشاعر */
    var arr = Object.keys(st.moods).map(function (k) { return [k, st.moods[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 5), max = arr.length ? arr[0][1] : 1;
    ctx.fillStyle = '#E4C86B'; ctx.font = '700 40px ' + FONT; ctx.fillText('إحساسك مع الآيات', W / 2, 470);
    arr.forEach(function (r, i) {
      var m = jMood(r[0]), yy = 520 + i * 74, tx = 140, tw = 580, w = Math.max(70, tw * r[1] / max);
      ctx.fillStyle = 'rgba(255,255,255,.12)'; U().rr(ctx, tx, yy, tw, 46, 23); ctx.fill();
      ctx.fillStyle = '#E4C86B'; U().rr(ctx, tx + tw - w, yy, w, 46, 23); ctx.fill();
      ctx.font = '700 36px ' + FONT; ctx.fillStyle = '#0a1430'; ctx.textAlign = 'center';
      ctx.fillText(String(r[1]), tx + tw - w / 2, yy + 36);
      ctx.fillStyle = '#FFF6DC'; ctx.textAlign = 'right'; ctx.fillText((m ? m.ic + ' ' + m.label : ''), W - 110, yy + 36);
      ctx.textAlign = 'center';
    });
    /* آيتان مختارتان */
    var pick = st.list.filter(function (e) { var a = U().ayahOf(e.s, e.a); return a && U().stripB(a.t).length <= 150; });
    pick.sort(function (a, b) { return (b.note ? 1 : 0) - (a.note ? 1 : 0) || a.ts - b.ts; });
    pick = pick.slice(0, 2);
    var yy2 = 520 + Math.max(arr.length, 1) * 74 + 50;
    if (pick.length) { ctx.fillStyle = '#E4C86B'; ctx.font = '700 40px ' + FONT; ctx.fillText('من آياتي', W / 2, yy2); yy2 += 30; }
    pick.forEach(function (e) {
      var a = U().ayahOf(e.s, e.a), txt = '﴿' + U().stripB(a.t) + '﴾', fs = 40, lines;
      for (; fs >= 28; fs -= 2) { ctx.font = '700 ' + fs + 'px ' + FONT; lines = U().wrapLines(ctx, txt, W - 260); if (lines.length <= 3) break; }
      var hh = 52 + lines.length * fs * 1.8 + 60;
      if (yy2 + hh > H - 150) return;
      ctx.fillStyle = '#FFF6DC'; ctx.font = '700 ' + fs + 'px ' + FONT; lines.forEach(function (ln, i) { ctx.fillText(ln, W / 2, yy2 + 52 + i * fs * 1.8); });
      ctx.fillStyle = '#E4C86B'; ctx.font = '700 30px ' + FONT; ctx.fillText(U().surahNm(e.s) + ' • ' + e.a, W / 2, yy2 + 52 + lines.length * fs * 1.8 + 6);
      yy2 += hh;
    });
    ctx.font = '700 38px ' + FONT; ctx.fillStyle = 'rgba(255,246,220,.85)'; ctx.fillText('نور القرآن', W / 2, H - 80);
  }
  function jYearText(y) {
    return 'كتاب سنتي مع القرآن ' + y + ' — ورد\n\n' + yearStats(y).list.sort(function (a, b) { return a.ts - b.ts; }).map(function (e) {
      var a = U().ayahOf(e.s, e.a), m = jMood(e.m);
      return fmtD(e.ts) + (m ? ' ' + m.ic + ' ' + m.label : '') + '\n﴿' + (a ? U().stripB(a.t) : '') + '﴾ [' + U().surahNm(e.s) + ': ' + e.a + ']' + (e.note ? '\n' + e.note : '');
    }).join('\n\n');
  }

  /* =========================================================
     4) بستان ورد
     ========================================================= */
  var avgPage = 0;
  function charsPerPage() {
    if (avgPage) return avgPage;
    var n = 0; for (var i = 0; i < Quran.TOTAL_AYAHS; i++) n += Quran.ayahAt(i).t.replace(/\s+/g, '').length;
    return (avgPage = n / 604);
  }
  function gardenStats() {
    var c = Store.counterStats('quranChars'), pages = Math.floor(c.total / charsPerPage()), ks = Store.khatmaStats();
    var days = {}, hist = c.history || {}; Object.keys(hist).forEach(function (k) { if (hist[k] > 0) days[k] = 1; });
    var streak = 0, d = new Date();
    function key(x) { return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2); }
    if (!days[key(d)]) d.setDate(d.getDate() - 1);
    while (days[key(d)]) { streak++; d.setDate(d.getDate() - 1); }
    var month = 0, t = new Date(); for (var i = 0; i < 30; i++) { if (days[key(t)]) month++; t.setDate(t.getDate() - 1); }
    return { pages: pages, completed: ks.completed || 0, streak: streak, month: month };
  }
  function rnd(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function drawTree(ctx, x, y, sc, kind, r) {
    ctx.fillStyle = '#5a3a22'; ctx.fillRect(x - 5 * sc, y - 34 * sc, 10 * sc, 36 * sc);
    var greens = kind === 'big' ? ['#2e8b57', '#3aa566', '#1f7a48'] : ['#2f9e5e', '#47b878', '#237a4b'];
    [[0, -58, 26], [-18, -44, 21], [18, -44, 21]].forEach(function (c, i) {
      ctx.fillStyle = greens[i]; ctx.beginPath(); ctx.arc(x + c[0] * sc, y + c[1] * sc, c[2] * sc, 0, 7); ctx.fill();
    });
    if (kind === 'big') { ctx.fillStyle = '#F2D544'; for (var i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(x + (r() - .5) * 60 * sc, y - (30 + r() * 40) * sc, 4 * sc, 0, 7); ctx.fill(); } }
  }
  function drawSapling(ctx, x, y, sc, fr) {
    ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = 4 * sc; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - (18 + fr * 22) * sc); ctx.stroke();
    ctx.fillStyle = '#58c985'; ctx.beginPath(); ctx.ellipse(x - 9 * sc, y - (20 + fr * 22) * sc, 9 * sc, 5 * sc, -.5, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 9 * sc, y - (24 + fr * 22) * sc, 9 * sc, 5 * sc, .5, 0, 7); ctx.fill();
  }
  function drawGarden(c) {
    var W = 1080, H = 1350, st = gardenStats(), FONT = U().FONT;
    c.width = W; c.height = H; var ctx = c.getContext('2d');
    var now = new Date(), tt = U().todAt(now.getHours() * 60 + now.getMinutes()), night = tt.top[3] > .45;
    var g = ctx.createLinearGradient(0, 0, 0, H * .7);
    if (night) { g.addColorStop(0, '#050b22'); g.addColorStop(1, '#1b3068'); } else { g.addColorStop(0, '#6ec3ff'); g.addColorStop(1, '#d9f1ff'); }
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    var gl = ctx.createLinearGradient(0, 0, 0, H); gl.addColorStop(0, 'rgba(' + tt.top.slice(0, 3).map(Math.round) + ',' + Math.min(.5, tt.top[3]) + ')'); gl.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = night ? '#F5F0D0' : '#FFE27A'; ctx.beginPath(); ctx.arc(W - 200, 220, night ? 56 : 70, 0, 7); ctx.fill();
    if (night) { var rs = rnd(3); ctx.fillStyle = 'rgba(255,255,255,.8)'; for (var i = 0; i < 40; i++) { ctx.beginPath(); ctx.arc(rs() * W, rs() * 500, 1.5 + rs() * 2, 0, 7); ctx.fill(); } }
    /* تلال */
    [['#2e8b57', 690], ['#237a4b', 800], ['#1b6a40', 940]].forEach(function (h, i) {
      ctx.fillStyle = night ? '#0f3a28' : h[0]; ctx.beginPath(); ctx.ellipse(W / 2 + (i - 1) * 140, h[1] + 500, 900, 560, 0, 0, 7); ctx.fill();
    });
    var r = rnd(7), treeN = Math.min(48, Math.floor(st.pages / 10)), frac = (st.pages % 10) / 10, items = [];
    for (var k = 0; k < treeN; k++) items.push({ y: 760 + r() * 360, x: 90 + r() * (W - 180), t: 'tree' });
    for (var b = 0; b < Math.min(st.completed, 6); b++) items.push({ y: 770 + r() * 340, x: 130 + r() * (W - 260), t: 'big' });
    items.push({ y: 1000 + r() * 100, x: 120 + r() * (W - 240), t: 'sap' });
    items.sort(function (a, b2) { return a.y - b2.y; });
    items.forEach(function (it) {
      var sc = .7 + (it.y - 760) / 360 * .9;
      if (it.t === 'sap') drawSapling(ctx, it.x, it.y, sc * 1.2, frac);
      else drawTree(ctx, it.x, it.y, it.t === 'big' ? sc * 1.5 : sc, it.t, r);
    });
    /* زهور الأيام */
    var fr = rnd(11), cols = ['#ff7aa8', '#ffd34d', '#ff9a5a', '#b48cff', '#ffffff'];
    for (var f = 0; f < st.month; f++) {
      var fx = 70 + (W - 140) * (f + .5) / 30 + (fr() - .5) * 14, fy = 1215 + fr() * 40;
      ctx.strokeStyle = '#1f7a48'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(fx, fy + 24); ctx.lineTo(fx, fy); ctx.stroke();
      ctx.fillStyle = cols[f % cols.length]; ctx.beginPath(); ctx.arc(fx, fy - 4, 9, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.arc(fx, fy - 4, 3.5, 0, 7); ctx.fill();
    }
    /* النصوص */
    ctx.direction = 'rtl'; ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 8;
    ctx.fillStyle = night ? '#FFF6DC' : '#0a2a4a'; ctx.font = '700 82px ' + FONT; ctx.fillText('بستان ورد', W / 2, 150);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(8,20,40,.55)'; U().rr(ctx, 90, 1265, W - 180, 110, 30); ctx.fill();
    ctx.fillStyle = '#FFF6DC'; ctx.font = '700 36px ' + FONT;
    ctx.fillText(st.pages + ' صفحة • ' + st.completed + ' ختمة • ' + st.streak + ' يوم متتالي', W / 2, 1332);
    return st;
  }
  function openGarden() {
    if (!global.Quran || !Quran.ready()) { toast('نزّل المصحف الأول'); return; }
    U().wxShow('garden', 'بستان ورد',
      '<div class="sc-prev"><canvas id="g-canvas"></canvas></div>' +
      '<p class="wx-p" id="g-hint" style="margin-top:12px"></p>' +
      '<div class="wx-btns"><button class="wx-btn gold" data-x="g-share">📤 شارك بستانك</button></div>');
    var st = drawGarden($('#g-canvas'));
    $('#g-hint').textContent = st.pages === 0
      ? 'لسه مفيش شجر. اقرأ ورد اليوم واضغط «أتممت القراءة» وأول شجرة هتنبت 🌱'
      : 'كل ١٠ صفحات بتقراها = شجرة، وكل ختمة = شجرة ذهبية كبيرة، وكل يوم قراءة في آخر ٣٠ يوم = زهرة. الشتلة بتكبر مع الصفحات الجاية.';
  }

  /* =========================================================
     5) شريك ورد
     ========================================================= */
  var PT = { unsub: null, data: null, code: null };
  function ptCode() { return Store.raw().partnerCode || ''; }
  function readToday() { return Store.quranCharStats().today > 0; }
  function lastReadDay() {
    var h = Store.counterStats('quranChars').history || {}, best = '';
    Object.keys(h).forEach(function (k) { if (h[k] > 0 && k > best) best = k; });
    return best;
  }
  /* تقدم اختبار الحفظ اللي بيتشاف عند الشريك (ممكن تخفيه من شاشة الشراكة) */
  function ptHz() {
    if (Store.raw().ptHideHz) return null;
    try { return global.HifzTest && global.HifzTest.summary ? global.HifzTest.summary() : null; } catch (e) { return null; }
  }
  function myPtRecord() { return { name: U().myName(), day: lastReadDay(), streak: gardenStats().streak, today: readToday(), hz: ptHz(), at: Date.now() }; }
  function ptRef(code) { return U().fdb().collection('partners').doc(code || ptCode()); }
  function ptPush() {
    var code = ptCode(), u = U().user(); if (!code || !u || !U().fsOk()) return Promise.resolve();
    var rec = myPtRecord(), sig = JSON.stringify([rec.name, rec.day, rec.streak, rec.today, rec.hz]);
    if (PT.lastSig === sig && Date.now() - (PT.lastAt || 0) < 3600000) return Promise.resolve();
    var upd = {}; upd['members.' + u.uid] = rec;
    return ptRef(code).update(upd).then(function () { PT.lastSig = sig; PT.lastAt = Date.now(); }).catch(function () {});
  }
  var hzTimer = null;
  global.addEventListener('hifz-updated', function () { clearTimeout(hzTimer); hzTimer = setTimeout(function () { ptPush(); }, 5000); });
  function ptCheck() {
    var code = ptCode(), u = U().user(); if (!code || !u || !U().fsOk()) return;
    ptPush();
    ptRef(code).get().then(function (s) {
      if (!s.exists) return;
      var d = s.data(), n = (d.nudges || {})[u.uid];
      if (n && n.at > (+Store.raw().nudgeSeen || 0)) {
        Store.setField('nudgeSeen', n.at);
        toast((n.name || 'شريكك') + ' بيفكّرك بوردك النهاردة 🤍');
        PT.badge = true; if (U().B().rerender) U().B().rerender();
      }
    }).catch(function () {});
  }
  function ptHome() {
    ptLeave();
    needAuth('partner', 'شريك ورد', function () {
      if (ptCode()) { ptOpen(ptCode()); return; }
      U().wxShow('partner', 'شريك ورد',
        '<p class="wx-p">اختار صاحب أو حد من أهلك يبقى شريكك في الورد. كل واحد يشوف إذا الثاني قرأ النهاردة وتقدمه في اختبار الحفظ، وتقدروا تفكّروا بعض بلطف. من غير نقاط ولا منافسة.</p>' +
        '<button class="wx-btn gold" data-x="pt-create">إنشاء شراكة جديدة</button>' +
        '<div class="wx-card"><div class="wx-lbl">عندك كود من شريكك؟</div><input id="pt-join" class="wx-in" dir="ltr" maxlength="6" placeholder="الكود" autocapitalize="characters">' +
        '<button class="wx-btn" data-x="pt-joinbtn" style="margin-top:10px">انضم</button></div><div class="wx-err" id="pt-err"></div>');
    });
  }
  function ptErr(e) { var x = $('#pt-err'); if (x) x.textContent = fsErr(e); else toast(fsErr(e)); }
  function ptCreate() {
    var u = U().user(), code = newCode(), mem = {}; mem[u.uid] = myPtRecord();
    U().fdb().collection('partners').doc(code).set({ owner: u.uid, createdAt: Date.now(), members: mem, nudges: {} })
      .then(function () { Store.setField('partnerCode', code); ptOpen(code); }).catch(ptErr);
  }
  function ptJoin(code) {
    code = (code || '').trim().toUpperCase(); if (code.length < 4) { toast('اكتب الكود'); return; }
    var u = U().user(), ref = ptRef(code);
    ref.get().then(function (s) {
      if (!s.exists) throw { message: 'الكود ده مش موجود' };
      var m = s.data().members || {};
      if (!m[u.uid] && Object.keys(m).length >= 2) throw { message: 'الشراكة دي مكتملة (اتنين بس)' };
      var upd = {}; upd['members.' + u.uid] = myPtRecord();
      return ref.update(upd).then(function () { Store.setField('partnerCode', code); ptOpen(code); });
    }).catch(ptErr);
  }
  function ptLeave() { if (PT.unsub) { try { PT.unsub(); } catch (e) {} PT.unsub = null; } PT.data = null; }
  function ptOpen(code) {
    ptLeave(); PT.code = code;
    U().wxShow('partner', 'شريك ورد', '<p class="wx-p">جارٍ التحميل…</p>', ptLeave);
    ptPush();
    PT.unsub = ptRef(code).onSnapshot(function (s) {
      if (!s.exists) { Store.setField('partnerCode', ''); toast('الشراكة دي اتحذفت'); ptHome(); return; }
      PT.data = s.data(); PT.badge = false; ptDraw();
    }, function (e) { U().wxBody('<p class="wx-p">' + esc(fsErr(e)) + '</p>'); });
  }
  function ptDraw() {
    var d = PT.data, u = U().user(); if (!d || !u) return;
    var ids = Object.keys(d.members || {}), meId = u.uid, other = ids.filter(function (k) { return k !== meId; })[0];
    var me = d.members[meId] || myPtRecord(), o = other ? d.members[other] : null, today = Store.today();
    function hzLine(r) {
      var h = r && r.hz;
      if (!h) return '<div class="pt-m" style="margin-top:8px;opacity:.75">📖 اختبار الحفظ: لسه ما بدأ</div>';
      return '<div class="pt-m" style="margin-top:8px">📖 اختبار الحفظ</div>' +
        '<div class="pt-m">⭐ ' + (h.m || 0) + ' متقنة · 🔁 ' + (h.r || 0) + ' متراجعة · 🌱 ' + (h.l || 0) + ' قيد التعلّم</div>' +
        '<div class="pt-m">🎯 ' + (h.a || 0) + '% صح من ' + (h.q || 0) + ' سؤال</div>';
    }
    function card(name, r, isMe) {
      var done = r && (r.day === today);
      return '<div class="pt-card ' + (done ? 'done' : '') + '"><div class="pt-n">' + esc(name) + (isMe ? ' (أنت)' : '') + '</div>' +
        '<div class="pt-s">' + (done ? '✓ قرأ النهاردة' : 'لسه ما قراش النهاردة') + '</div>' +
        '<div class="pt-m">' + (r && r.streak ? '🔥 ' + r.streak + ' يوم متتالي' : '—') + '</div>' + hzLine(r) + '</div>';
    }
    var keepJoin = ($('#pt-join') || {}).value || '';
    var canNudge = o && o.day !== today;
    var last = o && d.nudges && d.nudges[other] ? d.nudges[other].at : 0;
    U().wxShow('partner', 'شريك ورد',
      '<div class="gk-head"><span class="gk-code" data-x="copy" data-t="' + esc(PT.code) + '">الكود: <b dir="ltr">' + esc(PT.code) + '</b> 📋</span>' +
      '<button class="wx-chip" data-x="pt-invite">📤 ادعُ شريكك</button></div>' +
      '<div class="pt-row">' + card(me.name || U().myName(), me, true) + (o ? card(o.name || 'شريكك', o, false) :
        '<div class="pt-card"><div class="pt-n">في انتظار شريكك</div><div class="pt-s">ابعتله الكود وهيظهر هنا</div></div>') + '</div>' +
      (!o ? '<div class="wx-card"><div class="wx-lbl">عندك كود من شريكك؟</div><input id="pt-join" class="wx-in" dir="ltr" maxlength="6" placeholder="الكود" autocapitalize="characters">' +
        '<button class="wx-btn" data-x="pt-joinbtn" style="margin-top:10px">انضم</button></div><div class="wx-err" id="pt-err"></div>' : '') +
      (o ? '<button class="wx-btn gold" data-x="pt-nudge"' + (canNudge ? '' : ' disabled style="opacity:.5"') + '>🤍 ذكّره بوردك' + (canNudge ? '' : ' (قرأ النهاردة)') + '</button>' : '') +
      '<p class="wx-p" style="font-size:12.5px;color:#9fb0d8;margin-top:12px">التذكير بيوصل لشريكك أول ما يفتح ورد، مش إشعار فوري. حالتك بتتحدّث لما تفتح التطبيق وتقرأ.</p>' +
      '<div class="wx-btns"><button class="wx-btn" data-x="pt-hz-toggle">' + (Store.raw().ptHideHz ? '👁 إظهار تقدم اختبار الحفظ لشريكي' : '🙈 إخفاء تقدم اختبار الحفظ عن شريكي') + '</button>' +
      '<button class="wx-btn" data-x="pt-leave">إنهاء الشراكة من عندي</button></div>', ptLeave);
    void last;
    if (keepJoin && $('#pt-join')) $('#pt-join').value = keepJoin;
  }
  function ptNudge() {
    var d = PT.data, u = U().user(); if (!d) return;
    var other = Object.keys(d.members || {}).filter(function (k) { return k !== u.uid; })[0]; if (!other) return;
    var prev = (d.nudges || {})[other];
    if (prev && Date.now() - prev.at < 3 * 3600000) { toast('ذكّرته من شوية، استنى شوية 🤍'); return; }
    var upd = {}; upd['nudges.' + other] = { from: u.uid, name: U().myName(), at: Date.now() };
    ptRef(PT.code).update(upd).then(function () { toast('اتبعت التذكير 🤍'); }).catch(function (e) { toast(fsErr(e)); });
  }
  function ptInvite() {
    var lk = global.WirdLink ? global.WirdLink.make('p', PT.code) : '';
    var txt = 'تعالى نبقى شركاء ورد على تطبيق نور القرآن 🤍' +
      (lk ? '\nافتح الرابط ده وهتنضم على طول:\n' + lk : '') +
      '\nالكود: ' + PT.code + '\n(ورد اليوم ← شريك ورد ← انضم بكود)';
    var links = U().B().linksText ? U().B().linksText() : '';
    if (U().B().shareText) U().B().shareText(txt + (links ? '\n\nلو معندكش التطبيق:\n' + links : '')); else U().copyText(txt);
  }

  /* =========================================================
     الواجهة الرئيسية + الأحداث
     ========================================================= */
  function tiles() {
    var a = 0; try { a = activeWindow() ? 1 : 0; } catch (e) {}
    return '<div class="wx-tiles wx-tiles2">' +
      '<button data-x="dua"><span class="ic">🤲</span>دفتر الدعاء' + (a ? '<i class="bdg">وقت إجابة</i>' : '') + '</button>' +
      '<button data-x="journal"><span class="ic">📔</span>مذكراتي</button>' +
      '<button data-x="garden"><span class="ic">🌳</span>بستاني</button>' +
      '<button data-x="room"><span class="ic">🎧</span>غرفة تلاوة</button>' +
      '<button data-x="partner"><span class="ic">🤝</span>شريك ورد' + (PT.badge ? '<i class="bdg">تذكير</i>' : '') + '</button>' +
      '</div>';
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-x]'); if (!t) return;
    var id = t.dataset.id;
    switch (t.dataset.x) {
      case 'dua': openDua(); break;
      case 'dua-add': {
        var v = (($('#dua-in') || {}).value || '').trim(); if (!v) { toast('اكتب الدعاء الأول'); break; }
        var l = duaBook().slice(); l.push({ id: uid6(), text: v, ts: Date.now() }); duaSave(l); openDua(); break;
      }
      case 'dua-ans': duaSave(duaBook().map(function (x) { if (x.id === id) x.ans = Date.now(); return x; })); toast('الحمد لله، تقبّل الله 🤍'); openDua(); break;
      case 'dua-un': duaSave(duaBook().map(function (x) { if (x.id === id) delete x.ans; return x; })); openDua(); break;
      case 'dua-del': if (global.confirm('تحذف الدعاء ده من الدفتر؟')) { duaSave(duaBook().filter(function (x) { return x.id !== id; })); openDua(); } break;
      case 'dua-rem': Store.setSetting('duaRemind', Store.settings().duaRemind === false); duaSchedule(); openDua(); break;
      case 'room': rmHome(); break;
      case 'rm-create': rmCreate(); break;
      case 'rm-joinbtn': rmJoin(($('#rm-join') || {}).value); break;
      case 'rm-open': rmOpen(t.dataset.c); break;
      case 'rm-play': rmRef().update({ playing: !RM.data.playing, seq: (RM.data.seq || 0) + 1 }).catch(function (er) { toast(fsErr(er)); }); break;
      case 'rm-next': rmStep(1); break;
      case 'rm-prev': rmStep(-1); break;
      case 'rm-mute': RM.muted = !RM.muted; if (RM.audio) RM.audio.muted = RM.muted; rmDraw(); break;
      case 'rm-tap': if (RM.audio) RM.audio.play().then(function () { var b = $('#rm-tap'); if (b) b.style.display = 'none'; }).catch(function () {}); break;
      case 'rm-invite': rmInvite(); break;
      case 'rm-leave': rmHome(); break;
      case 'journal': openJournal(); break;
      case 'j-add': jAdd(t.dataset.s, t.dataset.a); break;
      case 'jf-m': JF.m = (JF.m === t.dataset.v ? '' : t.dataset.v); JF.note = ($('#jf-note') || {}).value || JF.note; jForm(); break;
      case 'j-save': jSave(); break;
      case 'j-del': if (global.confirm('تحذف المذكرة دي؟')) { Store.setField('journal', list('journal').filter(function (x) { return x.id !== id; })); openJournal(); } break;
      case 'j-year': jYear(+t.dataset.y || 0); break;
      case 'j-share-year': { var c = $('#jy-canvas'); c.toBlob(function (b) { U().shareBlob(b, 'كتاب سنتي مع القرآن — نور القرآن', 'wird-year').catch(function () {}); }, 'image/jpeg', .94); break; }
      case 'j-copy-year': U().copyText(jYearText(+t.dataset.y)); break;
      case 'garden': openGarden(); break;
      case 'g-share': $('#g-canvas').toBlob(function (b) { U().shareBlob(b, 'بستاني في ورد 🌳', 'wird-garden').catch(function () {}); }, 'image/jpeg', .94); break;
      case 'partner': ptHome(); break;
      case 'pt-create': ptCreate(); break;
      case 'pt-joinbtn': ptJoin(($('#pt-join') || {}).value); break;
      case 'pt-nudge': ptNudge(); break;
      case 'pt-hz-toggle': Store.setField('ptHideHz', !Store.raw().ptHideHz); PT.lastSig = null; ptPush().then(function () { ptDraw(); }); toast(Store.raw().ptHideHz ? 'تقدم الاختبار مخفي عن شريكك' : 'شريكك هيشوف تقدمك في الاختبار'); break;
      case 'pt-invite': ptInvite(); break;
      case 'pt-leave': if (global.confirm('تنهي الشراكة من عندك؟')) { Store.setField('partnerCode', ''); ptLeave(); ptHome(); } break;
    }
  });
  document.addEventListener('change', function (e) {
    var t = e.target.closest && e.target.closest('[data-x-change]'); if (!t) return;
    switch (t.dataset.xChange) {
      case 'rm-goto': rmRef().update({ s: +t.value, a: 1, seq: (RM.data.seq || 0) + 1 }).catch(function (er) { toast(fsErr(er)); }); break;
      case 'jf-s': JF.s = +t.value; JF.a = 1; JF.note = ($('#jf-note') || {}).value || ''; jForm(); break;
      case 'jf-a': JF.a = Math.max(1, Math.min(global.SURAH_META[JF.s - 1][2], +t.value || 1)); jPrev(); break;
      case 'jf-note': JF.note = t.value; break;
    }
  });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(ptCheck, 1500); });

  /* V118: دخول من رابط الدعوة */
  function joinRoomLink(code) {
    needAuth('room', 'غرفة تلاوة', function () {
      U().wxShow('room', 'غرفة تلاوة', '<p class="wx-p">جارٍ الانضمام للغرفة…</p><div class="wx-err" id="rm-err"></div>' +
        '<button class="wx-btn" data-x="rm-leave" style="margin-top:12px">رجوع</button>', rmLeave);
      rmJoin(code);
    });
  }
  function joinPartnerLink(code) {
    needAuth('partner', 'شريك ورد', function () {
      var cur = ptCode();
      if (cur && cur !== code && !global.confirm('عندك شريك ورد حالي. تستبدله بالشريك الجديد؟')) { ptOpen(cur); return; }
      U().wxShow('partner', 'شريك ورد', '<p class="wx-p">جارٍ الانضمام…</p><div class="wx-err" id="pt-err"></div>', ptLeave);
      ptJoin(code);
    });
  }

  global.WirdExtras2 = {
    joinRoom: joinRoomLink,
    joinPartner: joinPartnerLink,
    tiles: tiles,
    init: function () { setTimeout(duaSchedule, 4000); setTimeout(ptCheck, 6000); setInterval(function () { ptCheck(); }, 600000); },
    _test: { windowsFor: windowsFor, activeWindow: activeWindow, gardenStats: gardenStats }
  };
})(window);

/* ===== wird-extras3.js ===== */
/* ورد V90 — خمس ميزات إضافية:
   1) مراجعة الحفظ الذكية (تكرار متباعد)   2) وضع النوم   3) ختمة مهداة
   4) تدبّر اليوم   5) ركن الأطفال
   بيعتمد على window.WirdExtras.ui (من wird-extras.js) */
(function (global) {
  'use strict';

  function U() { return global.WirdExtras.ui; }
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return U().esc(s); }
  function toast(m) { U().toast(m); }
  function uid6() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function list(k) { var l = Store.raw()[k]; return Array.isArray(l) ? l : []; }
  function nat() { return U().B().nat ? U().B().nat() : null; }
  function fmtD(ts) { return new Date(ts).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }); }
  var DAY = 86400000;
  function plainSurah(s) { return U().surahNm(s).replace(/^سُورَةُ\s*/, ''); }
  function awake(on) {
    var n = nat(); try { if (n && n.keepAwake) n.keepAwake({ on: !!on }).catch(function () {}); } catch (e) {}
  }
  function playUrl(el, s, a, then) {
    return Quran.getPlayableAudioUrl(s, a, Store.settings().reciter || 'yasser').then(function (url) { el.src = url; return el.play(); }).then(then || function () {});
  }

  /* =========================================================
     1) مراجعة الحفظ الذكية — تكرار متباعد (SM-2 مبسّط)
     ========================================================= */
  var SRS_KEY = 'srs';
  function srsData() { var d = Store.raw()[SRS_KEY]; return d && typeof d === 'object' && !Array.isArray(d) ? d : {}; }
  function srsSave(d) { Store.setField(SRS_KEY, d); }
  function srsImport() {
    var d = srsData(), h = Store.raw().hifz, added = 0;
    if (h && h.s) Object.keys(h.s).forEach(function (k) {
      var r = h.s[k];
      if (!d[k] && r.n >= 3 && r.c / r.n >= .6) { d[k] = { ease: 2.5, interval: r.c / r.n >= .9 ? 6 : 2, reps: r.c / r.n >= .9 ? 2 : 1, due: (r.last || Date.now()) + (r.c / r.n >= .9 ? 6 : 2) * DAY }; added++; }
    });
    if (added) srsSave(d);
    return added;
  }
  function srsDue() {
    var d = srsData(), now = Date.now();
    return Object.keys(d).filter(function (k) { return d[k].due <= now; })
      .sort(function (a, b) { return d[a].due - d[b].due; }).map(Number);
  }
  function srsGrade(s, q) {
    var d = srsData(), r = d[s] || { ease: 2.5, interval: 0, reps: 0, due: 0 };
    if (q < 3) { r.reps = 0; r.interval = 1; r.ease = Math.max(1.3, r.ease - .2); }
    else {
      r.reps++;
      r.interval = r.reps === 1 ? 1 : r.reps === 2 ? 3 : Math.round(r.interval * r.ease);
      r.ease = Math.max(1.3, r.ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
    }
    r.due = Date.now() + r.interval * DAY; r.last = Date.now();
    d[s] = r; srsSave(d);
    return r;
  }
  var RV = { queue: [], i: 0, cards: [], ci: 0, worst: 5, shown: false };
  function openReview() {
    if (!global.Quran || !Quran.ready()) { toast('نزّل المصحف الأول'); return; }
    var imp = srsImport(), d = srsData(), due = srsDue(), keys = Object.keys(d).map(Number).sort(function (a, b) { return a - b; });
    var opts = ''; for (var i = 1; i <= 114; i++) if (!d[i]) opts += '<option value="' + i + '">' + i + ' — ' + esc(U().surahNm(i)) + '</option>';
    U().wxShow('srs', 'مراجعة الحفظ',
      '<p class="wx-p">ضيف السور اللي حافظها، والتطبيق يجيبلك كل سورة في وقتها قبل ما تنساها: السور اللي بتفتكرها بسهولة بتتباعد، واللي بتنساها بترجع بسرعة.' +
      (imp ? ' (استوردت ' + imp + ' سورة من اختبار الحفظ)' : '') + '</p>' +
      '<div class="dua-status' + (due.length ? ' on' : '') + '">' + (due.length ? '🧠 عندك <b>' + due.length + '</b> سورة مستحقة للمراجعة النهاردة' : '✓ مفيش مراجعات مستحقة دلوقتي') + '</div>' +
      (due.length ? '<button class="wx-btn gold" data-x="rv-start" style="margin-top:12px">ابدأ المراجعة</button>' : '') +
      '<div class="wx-card"><div class="wx-lbl">ضيف سورة حافظها</div><div class="wx-row"><select id="rv-add" class="wx-in">' + opts + '</select>' +
      '<button class="wx-chip" data-x="rv-addbtn">إضافة</button></div></div>' +
      (keys.length ? '<div class="wx-sec">سُوري (' + keys.length + ')</div>' + keys.map(function (k) {
        var r = d[k], days = Math.ceil((r.due - Date.now()) / DAY);
        return '<div class="gk-p"><span>' + esc(plainSurah(k)) + '</span><span style="font-size:12.5px;color:' + (days <= 0 ? '#E4C86B' : '#9fb0d8') + '">' +
          (days <= 0 ? 'مستحقة الآن' : 'بعد ' + days + ' يوم') + ' <button class="wx-chip" data-x="rv-del" data-s="' + k + '" style="padding:3px 9px">✕</button></span></div>';
      }).join('') : ''));
  }
  function rvStart() {
    RV.queue = srsDue(); RV.i = 0; if (!RV.queue.length) { openReview(); return; }
    rvSurah();
  }
  function rvSurah() {
    if (RV.i >= RV.queue.length) { toast('تقبّل الله — خلّصت مراجعة النهاردة 🤍'); openReview(); return; }
    var s = RV.queue[RV.i], all = Quran.surah(s), n = Math.min(3, Math.max(1, all.length - 1)), idx = [];
    while (idx.length < n) { var r = 1 + Math.floor(Math.random() * (all.length - 1)); if (idx.indexOf(r) < 0) idx.push(r); }
    idx.sort(function (a, b) { return a - b; });
    RV.cards = idx.map(function (i) { return { prev: all[i - 1], cur: all[i] }; });
    RV.ci = 0; RV.worst = 5; rvCard();
  }
  function rvCard() {
    var s = RV.queue[RV.i], c = RV.cards[RV.ci];
    U().wxShow('srs', 'مراجعة ' + plainSurah(s) + ' (' + (RV.ci + 1) + '/' + RV.cards.length + ')',
      '<p class="wx-p">دي الآية اللي قبل. كمّل من حفظك الآية اللي بعدها:</p>' +
      '<div class="mood-ayah"><div class="mood-ayah-t">﴿' + esc(U().stripB(c.prev.t)) + '﴾</div><div class="mood-ref">آية ' + c.prev.a + '</div></div>' +
      '<div id="rv-ans" class="mood-ayah" style="display:none"><div class="mood-ayah-t">﴿' + esc(c.cur.t) + '﴾</div><div class="mood-ref">آية ' + c.cur.a + '</div></div>' +
      '<button class="wx-btn gold" id="rv-show" data-x="rv-show">أظهر الإجابة</button>' +
      '<div id="rv-grade" style="display:none"><div class="wx-lbl" style="text-align:center">كان إيه مستواك؟</div>' +
      '<div class="wx-btns"><button class="wx-btn" data-x="rv-g" data-q="0">😕 نسيت</button><button class="wx-btn" data-x="rv-g" data-q="3">😐 بصعوبة</button><button class="wx-btn gold" data-x="rv-g" data-q="5">😊 سهل</button></div></div>');
  }

  /* =========================================================
     2) وضع النوم
     ========================================================= */
  var SL = { mins: 30, surah: 67, step: 0, ai: 0, audio: null, timer: null, endAt: 0, items: [], ci: 0, cnt: 0, open: false, fadeFrom: 120 };
  var SL_SURAHS = [[67, 'الملك'], [32, 'السجدة'], [2, 'البقرة (آخر آيتين)'], [112, 'الإخلاص'], [18, 'الكهف'], [24, 'النور'], [113, 'الفلق'], [114, 'الناس']];
  function sleepCat() { return (global.ADHKAR_CATEGORIES || []).filter(function (c) { return c.id === 'sleep'; })[0]; }
  function openSleepSetup() {
    var h = '<p class="wx-p">اضغط ابدأ: أذكار النوم، وبعدها تلاوة هادية بتخفت وتقف لوحدها، والشاشة بتبقى سودا.</p>' +
      '<div class="wx-card"><div class="wx-lbl">التلاوة</div><div class="wx-chips">' +
      SL_SURAHS.map(function (r) { return '<button class="wx-chip' + (SL.surah === r[0] ? ' on' : '') + '" data-x="sl-s" data-v="' + r[0] + '">' + r[1] + '</button>'; }).join('') +
      '<button class="wx-chip' + (SL.surah === 0 ? ' on' : '') + '" data-x="sl-s" data-v="0">بدون تلاوة</button></div>' +
      '<div class="wx-lbl" style="margin-top:12px">المؤقت</div><div class="wx-chips">' +
      [15, 30, 45, 60].map(function (m) { return '<button class="wx-chip' + (SL.mins === m ? ' on' : '') + '" data-x="sl-m" data-v="' + m + '">' + m + ' ' + T('د', 'min') + '</button>'; }).join('') + '</div></div>' +
      '<div class="item dua-rem"><span class="lb">أبدأ بأذكار النوم</span><button class="switch' + (SL.adhkar === false ? '' : ' on') + '" data-x="sl-adh"><i></i></button></div>' +
      '<div class="wx-btns"><button class="wx-btn gold" data-x="sl-go">🌙 ابدأ</button></div>';
    U().wxShow('sleep', 'وضع النوم', h);
  }
  function slEl() { return $('#sleepmode'); }
  function slStart() {
    SL.items = (sleepCat() || { items: [] }).items; SL.ci = 0; SL.cnt = 0;
    try { if (global.WirdStopAudio) global.WirdStopAudio(); } catch (e) {}
    SL.endAt = 0; clearInterval(SL.timer); clearTimeout(SL.dimT); if (SL.audio) { try { SL.audio.pause(); } catch (e) {} SL.audio.volume = 1; } // V119: مفيش تلاوة بتشتغل لوحدها قبل ما تدوس «تشغيل القرآن»
    var el = slEl();
    if (!el) {
      el = document.createElement('div'); el.id = 'sleepmode';
      el.innerHTML = '<div class="sl-in" id="sl-in"></div>'; document.body.appendChild(el);
    }
    U().wxClose();
    el.classList.add('open'); SL.open = true; document.body.classList.add('khushu-on');
    awake(true);
    if (SL.adhkar !== false && SL.items.length) { SL.step = 0; slAdhkar(); } else slRecite();
  }
  function slAdhkar() {
    var it = SL.items[SL.ci], need = it.count || 1;
    $('#sl-in').innerHTML = '<div class="sl-top"><button class="kh-b" data-x="sl-close">✕</button><span>' + (SL.ci + 1) + ' / ' + SL.items.length + '</span><button class="kh-b" style="width:auto;padding:0 14px;font-size:14px" data-x="sl-skip">' + (SL.surah ? 'تشغيل القرآن ▶' : 'تخطّي ⏭') + '</button></div>' +
      '<div class="sl-tap" data-x="sl-tap"><div class="sl-text">' + esc(it.text) + '</div>' + (it.source ? '<div class="sl-src">' + esc(it.source) + '</div>' : '') +
      '<div class="sl-cnt">' + (need > 1 ? SL.cnt + ' / ' + need : 'اضغط للتالي') + '</div></div>';
  }
  function slTap() {
    var it = SL.items[SL.ci], need = it.count || 1;
    SL.cnt++; if (SL.cnt < need) { slAdhkar(); return; }
    SL.cnt = 0; SL.ci++;
    if (SL.ci >= SL.items.length) { try { Store.markAdhkarDone('sleep'); } catch (e) {} slRecite(); } else slAdhkar();
  }
  function slRecite() {
    if (!SL.surah) { slEndScreen(); slSchedule(); return; }
    SL.endAt = Date.now() + SL.mins * 60000; SL.ai = SL.surah === 2 ? 285 : 1;
    $('#sl-in').innerHTML = '<div class="sl-top"><button class="kh-b" data-x="sl-close">✕</button><span id="sl-left"></span><span></span></div>' +
      '<div class="sl-night"><div class="sl-moon">🌙</div><div class="sl-ref" id="sl-ref"></div><div class="sl-bye">تصبح على خير</div></div>';
    SL.audio = SL.audio || new Audio();
    var el = SL.audio; el.volume = 1;
    el.onended = function () { slNext(); };
    el.onerror = function () { slNext(); };
    slPlay(); slSchedule();
    SL.dimT = setTimeout(function () { var e = slEl(); if (e) e.classList.add('dim'); }, 20000);
  }
  function slPlay() {
    var r = $('#sl-ref'); if (r) r.textContent = plainSurah(SL.surah) + ' — آية ' + SL.ai;
    playUrl(SL.audio, SL.surah, SL.ai).catch(function () { toast('اضغط في أي مكان لتشغيل التلاوة'); });
  }
  function slNext() {
    if (!SL.open || Date.now() >= SL.endAt) return;
    var n = U().ayahOf(SL.surah, SL.ai + 1);
    if (n) { SL.ai++; slPlay(); } else { slEndScreen(); }
  }
  function slSchedule() {
    clearInterval(SL.timer);
    SL.timer = setInterval(function () {
      var left = SL.endAt - Date.now(), l = $('#sl-left');
      if (l && left > 0) l.textContent = Math.ceil(left / 60000) + ' د';
      if (SL.audio && left < SL.fadeFrom * 1000 && left > 0) SL.audio.volume = Math.max(0, left / (SL.fadeFrom * 1000));
      if (left <= 0) slEndScreen();
    }, 1000);
  }
  function slEndScreen() {
    clearInterval(SL.timer); clearTimeout(SL.dimT);
    if (SL.audio) { try { SL.audio.pause(); } catch (e) {} }
    var el = slEl(); if (el) el.classList.add('dim');
    $('#sl-in').innerHTML = '<div class="sl-top"><button class="kh-b" data-x="sl-close">✕</button><span></span><span></span></div><div class="sl-night"><div class="sl-moon">🌙</div><div class="sl-bye">تصبح على خير</div></div>';
    setTimeout(function () { if (SL.open) awake(false); }, 15000);
  }
  function slClose() {
    if (!SL.open) return;
    SL.open = false; clearInterval(SL.timer); clearTimeout(SL.dimT); awake(false); SL.endAt = 0;
    if (SL.audio) { try { SL.audio.pause(); } catch (e) {} SL.audio.volume = 1; }
    var el = slEl(); if (el) el.classList.remove('open', 'dim');
    document.body.classList.remove('khushu-on');
  }

  /* =========================================================
     3) ختمة مهداة
     ========================================================= */
  var DED_TYPES = [['parents', 'والديّ', '👨‍👩‍👦'], ['deceased', 'متوفى', '🕊️'], ['sick', 'مريض', '🤍'], ['other', 'غيرهم', '🤲']];
  function dedList() { return list('dedications').slice().sort(function (a, b) { return b.ts - a.ts; }); }
  var DD = { type: 'parents', name: '', n: 0 };
  function dedDua(d) {
    var who = d.name || ({ parents: 'والديّ', deceased: 'المتوفى', sick: 'المريض', other: 'من أهديتُ له' }[d.type]);
    if (d.type === 'sick') return 'اللَّهُمَّ اشْفِ ' + who + ' شِفَاءً لَا يُغَادِرُ سَقَمًا، وَاجْعَلْ مَا قَرَأْنَاهُ مِنْ كِتَابِكَ نُورًا وَشِفَاءً لَهُ';
    if (d.type === 'parents') return 'اللَّهُمَّ ارْحَمْ ' + who + ' كَمَا رَبَّيَانِي صَغِيرًا، وَاجْعَلْ مَا قَرَأْتُ مِنْ كِتَابِكَ نُورًا لَهُمَا وَرَفْعَةً';
    if (d.type === 'deceased') return 'اللَّهُمَّ اغْفِرْ لِـ' + who + ' وَارْحَمْهُ وَعَافِهِ وَاعْفُ عَنْهُ، وَاجْعَلْ مَا قَرَأْنَا مِنْ كِتَابِكَ نُورًا لَهُ فِي قَبْرِهِ';
    return 'اللَّهُمَّ بَارِكْ فِي ' + who + ' وَاجْعَلْ مَا قَرَأْنَا مِنْ كِتَابِكَ خَيْرًا وَنُورًا لَهُ';
  }
  function dedForm(n) {
    DD.n = n || DD.n;
    var last = global.Store.khatmaStats().completed;
    U().wxShow('ded', 'ختمة مهداة',
      '<p class="wx-p">' + (n ? '🎉 تقبّل الله ختمتك! ' : '') + 'تحب تهدي الختمة دعاءً لحد؟ (تقدر تسجّل إهداء لأي ختمة سابقة كمان)</p>' +
      '<div class="wx-card"><div class="wx-lbl">إلى</div><div class="wx-chips">' + DED_TYPES.map(function (t) {
        return '<button class="wx-chip' + (DD.type === t[0] ? ' on' : '') + '" data-x="dd-t" data-v="' + t[0] + '">' + t[2] + ' ' + t[1] + '</button>'; }).join('') + '</div>' +
      '<div class="wx-lbl" style="margin-top:12px">الاسم (اختياري)</div><input id="dd-name" class="wx-in" maxlength="40" value="' + esc(DD.name) + '" data-x-change="dd-name" placeholder="مثلاً: أبي رحمه الله">' +
      '<div class="wx-lbl" style="margin-top:12px">رقم الختمة</div><input id="dd-n" class="wx-in" type="number" min="1" value="' + (DD.n || last || 1) + '" data-x-change="dd-n"></div>' +
      '<div class="wx-btns"><button class="wx-btn gold" data-x="dd-save">🕊️ أهدي الختمة</button><button class="wx-btn" data-x="ded-list">ختماتي المهداة</button></div>');
  }
  function dedSave() {
    var name = (($('#dd-name') || {}).value || '').trim(), n = +($('#dd-n') || {}).value || 1;
    var l = list('dedications').slice(); l.push({ id: uid6(), type: DD.type, name: name, n: n, ts: Date.now() }); Store.setField('dedications', l);
    DD.name = ''; toast('تقبّل الله، أهديت الختمة 🕊️'); dedListScreen();
  }
  function dedListScreen() {
    var l = dedList();
    U().wxShow('ded', 'ختمات أهديتها',
      '<div class="wx-btns" style="margin-top:0"><button class="wx-btn gold" data-x="dd-new">+ إهداء جديد</button></div>' +
      (l.length ? l.map(function (d) {
        var t = DED_TYPES.filter(function (x) { return x[0] === d.type; })[0];
        return '<div class="dua-item"><div class="dua-t">' + t[2] + ' ختمة رقم ' + d.n + ' — إلى ' + esc(d.name || t[1]) + '</div><div class="dua-d">' + fmtD(d.ts) + '</div>' +
          '<div class="mood-acts"><button class="wx-chip" data-x="dd-card" data-id="' + d.id + '">🖼 بطاقة</button><button class="wx-chip" data-x="dd-del" data-id="' + d.id + '">🗑</button></div></div>';
      }).join('') : '<p class="wx-p" style="margin-top:16px;color:#9fb0d8">لسه ما أهديتش ختمة. لما تخلّص ختمة هيطلعلك السؤال ده تلقائي.</p>') +
      '<div class="wx-sec" id="dd-sec" style="display:none">بطاقة الإهداء</div><div class="sc-prev"><canvas id="dd-canvas" style="display:none"></canvas></div><div class="wx-btns" id="dd-share" style="display:none"><button class="wx-btn gold" data-x="dd-send">📤 شارك البطاقة</button></div>');
  }
  function ddCard(d) {
    var c = $('#dd-canvas'), W = 1080, H = 1350, FONT = U().FONT; c.width = W; c.height = H;
    var ctx = c.getContext('2d'), g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#050b22'); g.addColorStop(.6, '#10204a'); g.addColorStop(1, '#1b3068');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(228,200,107,.9)'; ctx.lineWidth = 4; U().rr(ctx, 34, 34, W - 68, H - 68, 36); ctx.stroke();
    ctx.strokeStyle = 'rgba(228,200,107,.4)'; ctx.lineWidth = 2; U().rr(ctx, 52, 52, W - 104, H - 104, 28); ctx.stroke();
    ctx.direction = 'rtl'; ctx.textAlign = 'center';
    var t = DED_TYPES.filter(function (x) { return x[0] === d.type; })[0];
    ctx.font = '120px ' + FONT; ctx.fillText(t[2], W / 2, 250);
    ctx.fillStyle = '#E4C86B'; ctx.font = '700 74px ' + FONT; ctx.fillText('ختمة مهداة', W / 2, 390);
    ctx.fillStyle = '#C9D3EA'; ctx.font = '700 44px ' + FONT; ctx.fillText('إلى', W / 2, 490);
    var name = d.name || t[1], fs = 88; ctx.font = '700 ' + fs + 'px ' + FONT;
    while (ctx.measureText(name).width > W - 240 && fs > 40) { fs -= 4; ctx.font = '700 ' + fs + 'px ' + FONT; }
    ctx.fillStyle = '#FFF6DC'; ctx.fillText(name, W / 2, 600);
    ctx.fillStyle = '#E4C86B'; ctx.font = '700 46px ' + FONT; ctx.fillText('ختمة رقم ' + d.n, W / 2, 690);
    ctx.fillStyle = '#C9D3EA'; ctx.font = '700 36px ' + FONT; ctx.fillText(fmtD(d.ts), W / 2, 750);
    var dua = dedDua(d), lines, f2 = 46;
    for (; f2 >= 30; f2 -= 2) { ctx.font = '700 ' + f2 + 'px ' + FONT; lines = U().wrapLines(ctx, dua, W - 260); if (lines.length <= 6) break; }
    ctx.fillStyle = '#FFF6DC'; lines.forEach(function (ln, i) { ctx.fillText(ln, W / 2, 880 + i * f2 * 1.9); });
    ctx.font = '700 38px ' + FONT; ctx.fillStyle = 'rgba(255,246,220,.85)'; ctx.fillText('نور القرآن', W / 2, H - 90);
    c.style.display = ''; $('#dd-share').style.display = ''; $('#dd-sec').style.display = '';
    c.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  /* =========================================================
     4) تدبّر اليوم
     ========================================================= */
  var TADABBUR = [
    [2, 152, 'إمتى آخر مرة حسّيت إنك ذكرت ربنا من قلبك؟ إيه اللي تقدر تعمله النهاردة عشان تقرّب منه؟'],
    [13, 28, 'إيه اللي شاغل بالك ومحتاج يطمّن؟ جرّب تذكر الله بيه دلوقتي.'],
    [94, 6, 'فكّر في صعوبة بتمرّ بيها: فين اليسر اللي ممكن يكون مستخبي جواها؟'],
    [65, 3, 'إيه الحاجة اللي شايلها لوحدك وتقدر تسلّمها لله النهاردة؟'],
    [14, 7, 'اكتب تلات نعم عندك النهاردة كنت بتعدّيها كأنها عادية.'],
    [2, 286, 'افتكر وقت قدرت تتحمّل حاجة كنت فاكر إنك مش هتقدر. إيه اللي ده بيقوله عن رحمة ربنا بيك؟'],
    [93, 5, 'إيه الحاجة اللي مستني ربنا يعطيهالك؟ وإزاي تصبر عليها بجمال؟'],
    [39, 53, 'إيه اللي مبعّدك عن التوبة؟ إيه أصغر خطوة تقدر تبدأ بيها النهاردة؟'],
    [3, 139, 'أنهي حزن محتاج تسيبه النهاردة؟'],
    [26, 62, 'إمتى حسّيت إن ربنا هيهديك لطريق وإنت مش شايفه؟ إيه اللي حصل بعدها؟'],
    [50, 16, 'لو ربنا أقرب ليك من حبل الوريد، إيه اللي هتقوله له دلوقتي بصراحة؟'],
    [2, 186, 'إيه دعاء نفسك تدعيه من زمان وما دعيتوش؟ ادعيه دلوقتي.'],
    [2, 45, 'إيه الحاجة اللي تقدر تستعين فيها بالصلاة والصبر النهاردة؟'],
    [20, 46, 'إمتى حسّيت إن حد معاك وسامعك؟ وإزاي تطمّن غيرك بنفس الطريقة؟'],
    [48, 4, 'إيه اللي بيجيبلك السكينة؟ وإيه اللي بيسرقها منك؟'],
    [49, 13, 'مين حكمت عليه بسرعة قبل كده؟ إيه اللي تقدر تعمله بدل الحكم؟'],
    [16, 128, 'إيه إحسان صغير تقدر تعمله النهاردة؟'],
    [76, 9, 'مين تقدر تساعده النهاردة بحاجة بسيطة من غير ما يعرف؟'],
    [3, 159, 'إزاي تقدر تلين في موقف قريب كنت بتتعامل فيه بشدة؟'],
    [49, 10, 'فيه حد زعلان منك أو إنت زعلان منه؟ إيه أول كلمة تصلّح بيها؟'],
    [67, 2, 'لو النهاردة آخر يوم، إيه اللي هتغيّره في يومك؟'],
    [103, 3, 'مين محتاج منك نصيحة طيبة أو كلمة تشجيع النهاردة؟'],
    [29, 69, 'إيه الحاجة اللي بتحاول فيها وعايز ربنا يهديك ليها؟'],
    [8, 53, 'إيه حاجة واحدة صغيرة في نفسك ناوي تبدأ تغيّرها؟'],
    [33, 41, 'حدّد وقت ثابت للذكر في يومك. إمتى؟'],
    [64, 11, 'إيه اللي حصل وما فهمتش حكمته؟ هل تقدر تسلّم فيه لربنا النهاردة؟'],
    [16, 18, 'إيه النعمة اللي مش بتشكر عليها كفاية؟'],
    [20, 14, 'إيه اللي بيشغلك في الصلاة؟ إزاي تحضّر قلبك قبلها؟'],
    [57, 16, 'إمتى آخر مرة قلبك خشع؟ إيه اللي ساعدك؟'],
    [51, 56, 'عبادتك النهاردة هتكون في الصلاة بس ولا هتشمل شغلك وكلامك كمان؟']
  ];
  function dayIndex() { var d = new Date(), s = new Date(d.getFullYear(), 0, 0); return Math.floor((d - s) / DAY); }
  function todayTad() { return TADABBUR[dayIndex() % TADABBUR.length]; }
  function tdList() { return list('tadabbur'); }
  function tdDoneToday() { var t = Store.today(); return tdList().some(function (x) { return x.day === t; }); }
  function tdStreak() {
    var days = {}; tdList().forEach(function (x) { days[x.day] = 1; });
    var d = new Date(), n = 0;
    function key(x) { return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2); }
    if (!days[key(d)]) d.setDate(d.getDate() - 1);
    while (days[key(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function openTadabbur() {
    if (!global.Quran || !Quran.ready()) { toast('نزّل المصحف الأول'); return; }
    var t = todayTad(), a = U().ayahOf(t[0], t[1]), done = tdList().filter(function (x) { return x.day === Store.today(); })[0], st = tdStreak();
    U().wxShow('tad', 'تدبّر اليوم',
      '<div class="mood-ayah"><div class="mood-ayah-t">﴿' + esc(U().stripB(a.t)) + '﴾</div><div class="mood-ref">' + esc(U().surahNm(t[0])) + ' — آية ' + t[1] + '</div></div>' +
      '<div class="td-q">💭 ' + esc(t[2]) + '</div>' +
      (done ? '<div class="dua-status on">✓ سجّلت تدبّر النهاردة' + (st > 1 ? ' — ' + st + ' يوم متتالي' : '') + '</div><div class="jr-note">' + esc(done.answer || '(بدون كتابة)') + '</div>' :
        '<textarea id="td-in" class="wx-in" rows="4" maxlength="500" placeholder="اكتب اللي جه في بالك (خاص بيك، بيتحفظ في مذكراتك)…"></textarea>' +
        '<div class="wx-btns"><button class="wx-btn gold" data-x="td-save">حفظ التدبّر</button><button class="wx-btn" data-x="td-skip">قرأتها بس ✓</button></div>') +
      '<div class="wx-btns"><button class="wx-btn" data-x="journal">📔 مذكراتي</button></div>');
  }
  function tdSave(txt) {
    var t = todayTad(), l = tdList().slice();
    l.push({ id: uid6(), day: Store.today(), s: t[0], a: t[1], q: t[2], answer: (txt || '').trim(), ts: Date.now() });
    Store.setField('tadabbur', l);
    if (txt && txt.trim()) {
      var j = list('journal').slice(); j.push({ id: uid6(), s: t[0], a: t[1], m: '', note: 'تدبّر: ' + t[2] + '\n' + txt.trim(), ts: Date.now() });
      Store.setField('journal', j);
    }
    toast('تقبّل الله 💭'); openTadabbur(); if (U().B().rerender) U().B().rerender();
  }

  /* =========================================================
     5) ركن الأطفال
     ========================================================= */
  var KID_ORDER = [112, 114, 113, 108, 103, 110, 109, 105, 106, 107, 111, 102, 101, 100, 99, 97, 95, 94, 93, 1];
  var KID_EMO = ['🦁', '🐰', '🐼', '🦊', '🐯', '🐨', '🐥', '🦋'];
  function kids() { return list('kids'); }
  function kidSave(l) { Store.setField('kids', l); }
  function kidById(id) { return kids().filter(function (k) { return k.id === id; })[0]; }
  var KD = { id: null, audio: null };
  function kidStats(k) {
    var days = 0, m = Date.now(); Object.keys(k.log || {}).forEach(function (d) { if (k.log[d] > 0) days++; });
    return { days: days, ayahs: k.ayahs || 0, surahs: (k.done || []).length };
  }
  function openKids() {
    var l = kids();
    U().wxShow('kids', 'ركن الأطفال',
      '<p class="wx-p">ملف لكل طفل: قراءة قصيرة كل يوم (٣ آيات مع التلاوة) وبستان صغير بيكبر معاه. من غير نقاط ولا منافسة. التقدّم محفوظ في حسابك.</p>' +
      (l.length ? '<div class="kd-grid">' + l.map(function (k) {
        var st = kidStats(k);
        return '<button class="kd-card" data-x="kd-open" data-id="' + k.id + '"><span class="kd-av">' + k.emo + '</span><b>' + esc(k.name) + '</b><small>' + st.ayahs + ' آية • ' + st.surahs + ' سورة</small></button>';
      }).join('') + '</div>' : '') +
      '<div class="wx-card"><div class="wx-lbl">إضافة طفل</div><input id="kd-name" class="wx-in" maxlength="20" placeholder="اسم الطفل">' +
      '<button class="wx-btn gold" data-x="kd-add" style="margin-top:10px">إضافة</button></div>');
  }
  function kidAdd(name) {
    name = (name || '').trim(); if (!name) { toast('اكتب الاسم'); return; }
    var l = kids().slice(); l.push({ id: uid6(), name: name, emo: KID_EMO[l.length % KID_EMO.length], pos: { si: 0, a: 1 }, ayahs: 0, done: [], log: {} });
    kidSave(l); openKids();
  }
  function kidOpen(id) {
    var k = kidById(id); if (!k) return; KD.id = id;
    var st = kidStats(k), s = KID_ORDER[Math.min(k.pos.si, KID_ORDER.length - 1)], doneToday = (k.log || {})[Store.today()] > 0;
    U().wxShow('kids', k.emo + ' ' + k.name,
      '<div class="sc-prev"><canvas id="kd-canvas" width="540" height="400"></canvas></div>' +
      '<div class="pt-row" style="margin-top:12px"><div class="pt-card"><div class="pt-n">' + st.days + '</div><div class="pt-s">يوم قراءة</div></div><div class="pt-card"><div class="pt-n">' + st.ayahs + '</div><div class="pt-s">آية</div></div></div>' +
      '<div class="dua-status' + (doneToday ? '' : ' on') + '">' + (doneToday ? '✓ ' + esc(k.name) + ' قرأ النهاردة' : 'جاهزين لقراءة النهاردة؟') + '<br><small>السورة الحالية: ' + esc(plainSurah(s)) + '</small></div>' +
      '<div class="wx-btns"><button class="wx-btn gold" data-x="kd-read">📖 قراءة اليوم</button></div>' +
      '<div class="wx-btns"><button class="wx-btn" data-x="kids">كل الأطفال</button><button class="wx-btn" data-x="kd-del">🗑 حذف الملف</button></div>');
    drawKidGarden($('#kd-canvas'), k);
  }
  function drawKidGarden(c, k) {
    var ctx = c.getContext('2d'), W = c.width, H = c.height, st = kidStats(k), FONT = U().FONT;
    var g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#8fd3ff'); g.addColorStop(1, '#e7f7ff'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#FFE27A'; ctx.beginPath(); ctx.arc(W - 70, 60, 34, 0, 7); ctx.fill();
    ctx.fillStyle = '#3aa566'; ctx.beginPath(); ctx.ellipse(W / 2, H + 120, 420, 230, 0, 0, 7); ctx.fill();
    var trees = Math.min(14, Math.floor(st.ayahs / 6)), r = 12345;
    function rn() { r = (r * 16807) % 2147483647; return r / 2147483647; }
    for (var i = 0; i < trees; i++) {
      var x = 40 + rn() * (W - 80), y = 250 + rn() * 100, sc = .5 + (y - 250) / 100 * .5;
      ctx.fillStyle = '#5a3a22'; ctx.fillRect(x - 4 * sc, y - 26 * sc, 8 * sc, 28 * sc);
      ctx.fillStyle = '#2f9e5e'; ctx.beginPath(); ctx.arc(x, y - 40 * sc, 22 * sc, 0, 7); ctx.fill();
    }
    (k.done || []).slice(0, 8).forEach(function (s, j) {
      var x = 60 + j * 62, y = 350; ctx.fillStyle = '#5a3a22'; ctx.fillRect(x - 5, y - 34, 10, 36); ctx.fillStyle = '#F2D544'; ctx.beginPath(); ctx.arc(x, y - 48, 20, 0, 7); ctx.fill();
    });
    var ss = 1 + (st.ayahs % 6) / 6; ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(W / 2, 380); ctx.lineTo(W / 2, 380 - 14 * ss); ctx.stroke();
    ctx.fillStyle = '#58c985'; ctx.beginPath(); ctx.ellipse(W / 2 - 8, 380 - 16 * ss, 8, 4, -.5, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(W / 2 + 8, 380 - 18 * ss, 8, 4, .5, 0, 7); ctx.fill();
    ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.fillStyle = '#0a2a4a'; ctx.font = '700 34px ' + FONT; ctx.fillText('بستان ' + k.name, W / 2, 56);
  }
  var KR = { k: null, s: 0, from: 0, list: [], i: 0 };
  function kidRead() {
    var k = kidById(KD.id); if (!k) return;
    var s = KID_ORDER[Math.min(k.pos.si, KID_ORDER.length - 1)], all = Quran.surah(s);
    var from = Math.min(k.pos.a, all.length), to = Math.min(all.length, from + 2);
    KR.list = all.slice(from - 1, to); KR.s = s; KR.i = 0;
    kidAyah();
  }
  function kidAyah() {
    var a = KR.list[KR.i], k = kidById(KD.id);
    U().wxShow('kids', k.emo + ' ' + plainSurah(KR.s) + ' (' + (KR.i + 1) + '/' + KR.list.length + ')',
      '<div class="kd-ayah"><div class="kd-text">' + esc(U().stripB(a.t)) + '</div><div class="mood-ref">آية ' + a.a + '</div></div>' +
      '<div class="wx-btns" style="justify-content:center"><button class="kh-b2 big" data-x="kd-play">▶</button></div>' +
      '<p class="wx-p" style="text-align:center;color:#9fb0d8">اسمعها وكرّرها وراها بصوت عالي</p>' +
      '<button class="wx-btn gold" data-x="kd-ok">قرأتها ✓</button>', function () { if (KD.audio) { try { KD.audio.pause(); } catch (e) {} } });
    KD.audio = KD.audio || new Audio();
  }
  function kidOk() {
    var l = kids().slice(), k = l.filter(function (x) { return x.id === KD.id; })[0], a = KR.list[KR.i];
    k.ayahs = (k.ayahs || 0) + 1; k.log = k.log || {}; k.log[Store.today()] = (k.log[Store.today()] || 0) + 1;
    var all = Quran.surah(KR.s), finished = false;
    if (a.a >= all.length) { k.done = (k.done || []).concat([KR.s]); k.pos = { si: Math.min(k.pos.si + 1, KID_ORDER.length - 1), a: 1 }; finished = true; }
    else k.pos = { si: k.pos.si, a: a.a + 1 };
    kidSave(l);
    if (finished) { toast('ما شاء الله! ' + k.name + ' خلّص سورة ' + plainSurah(KR.s) + ' 🌟'); kidOpen(KD.id); return; }
    KR.i++;
    if (KR.i >= KR.list.length) { toast('أحسنت يا ' + k.name + '! 🌟'); kidOpen(KD.id); } else kidAyah();
  }

  /* =========================================================
     الواجهة + الأحداث
     ========================================================= */
  function tiles() {
    var due = 0; try { due = srsDue().length; } catch (e) {}
    var td = 0; try { td = tdDoneToday() ? 0 : 1; } catch (e) {}
    return '<div class="wx-tiles wx-tiles2">' +
      '<button data-x="srs"><span class="ic">🧠</span>مراجعتي' + (due ? '<i class="bdg">' + due + '</i>' : '') + '</button>' +
      '<button data-x="sleep"><span class="ic">🛌</span>وضع النوم</button>' +
      '<button data-x="ded-list"><span class="ic">🕊️</span>ختمات مهداة</button>' +
      '<button data-x="tad"><span class="ic">💭</span>تدبّر اليوم' + (td ? '<i class="bdg">جديد</i>' : '') + '</button>' +
      '<button data-x="kids"><span class="ic">🧒</span>الأطفال</button></div>';
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-x]'); if (!t) return;
    var id = t.dataset.id;
    switch (t.dataset.x) {
      case 'srs': openReview(); break;
      case 'rv-addbtn': { var v = +($('#rv-add') || {}).value; if (v) { var d = srsData(); d[v] = { ease: 2.5, interval: 0, reps: 0, due: 0 }; srsSave(d); toast('اتضافت ' + plainSurah(v)); openReview(); } break; }
      case 'rv-del': { var d2 = srsData(); delete d2[t.dataset.s]; srsSave(d2); openReview(); break; }
      case 'rv-start': rvStart(); break;
      case 'rv-show': $('#rv-ans').style.display = ''; $('#rv-show').style.display = 'none'; $('#rv-grade').style.display = ''; break;
      case 'rv-g': {
        RV.worst = Math.min(RV.worst, +t.dataset.q); RV.ci++;
        if (RV.ci >= RV.cards.length) { srsGrade(RV.queue[RV.i], RV.worst); RV.i++; rvSurah(); } else rvCard();
        break;
      }
      case 'sleep': openSleepSetup(); break;
      case 'sl-s': SL.surah = +t.dataset.v; openSleepSetup(); break;
      case 'sl-m': SL.mins = +t.dataset.v; openSleepSetup(); break;
      case 'sl-adh': SL.adhkar = (SL.adhkar === false); openSleepSetup(); break;
      case 'sl-go': slStart(); break;
      case 'sl-tap': slTap(); if (SL.audio && SL.audio.paused && SL.surah && SL.endAt > Date.now()) SL.audio.play().catch(function () {}); break;
      case 'sl-skip': SL.ci = SL.items.length; slRecite(); break;
      case 'sl-close': slClose(); break;
      case 'ded-list': dedListScreen(); break;
      case 'dd-new': dedForm(0); break;
      case 'dd-t': DD.type = t.dataset.v; DD.name = ($('#dd-name') || {}).value || ''; DD.n = +($('#dd-n') || {}).value || DD.n; dedForm(DD.n); break;
      case 'dd-save': dedSave(); break;
      case 'dd-card': { var dd = dedList().filter(function (x) { return x.id === id; })[0]; if (dd) { DD.cur = dd; ddCard(dd); } break; }
      case 'dd-send': $('#dd-canvas').toBlob(function (b) { U().shareBlob(b, 'ختمة مهداة — نور القرآن', 'wird-ded').catch(function () {}); }, 'image/jpeg', .94); break;
      case 'dd-del': if (global.confirm('تحذف الإهداء ده؟')) { Store.setField('dedications', list('dedications').filter(function (x) { return x.id !== id; })); dedListScreen(); } break;
      case 'tad': openTadabbur(); break;
      case 'td-save': tdSave(($('#td-in') || {}).value); break;
      case 'td-skip': tdSave(''); break;
      case 'kids': openKids(); break;
      case 'kd-add': kidAdd(($('#kd-name') || {}).value); break;
      case 'kd-open': kidOpen(id); break;
      case 'kd-read': kidRead(); break;
      case 'kd-play': if (KD.audio) { var a = KR.list[KR.i]; playUrl(KD.audio, KR.s, a.a).catch(function () {}); } break;
      case 'kd-ok': kidOk(); break;
      case 'kd-del': if (global.confirm('تحذف ملف الطفل ده وكل تقدّمه؟')) { kidSave(kids().filter(function (x) { return x.id !== KD.id; })); openKids(); } break;
    }
  });
  document.addEventListener('change', function (e) {
    var t = e.target.closest && e.target.closest('[data-x-change]'); if (!t) return;
    if (t.dataset.xChange === 'dd-name') DD.name = t.value;
    if (t.dataset.xChange === 'dd-n') DD.n = +t.value || DD.n;
  });

  global.WirdExtras3 = {
    tiles: tiles,
    back: function () { if (SL.open) { slClose(); return true; } return false; },
    khatmaDone: function (n) { setTimeout(function () { DD.n = n; DD.name = ''; dedForm(n); }, 600); },
    _test: { srsGrade: srsGrade, srsDue: srsDue, todayTad: todayTad, TADABBUR: TADABBUR, srsImport: srsImport }
  };
})(window);

/* ===== wird-extras4.js ===== */
/* ورد V91 — خمس ميزات إضافية:
   1) كلمة اليوم   2) وضع القيادة   3) خطة رمضان المرنة   4) ختمة وقف (في extras.js)   5) خط رحلتي
   بيعتمد على window.WirdExtras.ui (من wird-extras.js) */
(function (global) {
  'use strict';

  function U() { return global.WirdExtras.ui; }
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return U().esc(s); }
  function toast(m) { U().toast(m); }
  function list(k) { var l = Store.raw()[k]; return Array.isArray(l) ? l : []; }
  function nat() { return U().B().nat ? U().B().nat() : null; }
  var DAY = 86400000;
  function fmtD(ts) { return new Date(ts).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }); }
  function plainSurah(s) { return U().surahNm(s).replace(/^سُورَةُ\s*/, ''); }
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function parseYmd(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function awake(on) { var n = nat(); try { if (n && n.keepAwake) n.keepAwake({ on: !!on }).catch(function () {}); } catch (e) {} }
  function dayIndex() { var d = new Date(), s = new Date(d.getFullYear(), 0, 0); return Math.floor((d - s) / DAY); }

  /* =========================================================
     1) كلمة اليوم
     ========================================================= */
  var WORDS = [
    ['أَسْرَفُوا', 'تجاوزوا الحدّ في المعاصي', 39, 53],
    ['يَسْتَنكِفْ', 'يترفّع ويمتنع تكبّرًا', 4, 172],
    ['هَلُوعًا', 'شديد الجزع والحرص', 70, 19],
    ['الْقَارِعَةُ', 'القيامة، لأنها تقرع القلوب بأهوالها', 101, 1],
    ['سُبَاتًا', 'راحةً وسكونًا للأبدان', 78, 9],
    ['لِبَاسًا', 'ساترًا بظلمته كأنه لباس', 78, 10],
    ['وَسَقَ', 'جمع وضمّ', 84, 17],
    ['غَسَقِ', 'شدّة ظلمة الليل', 17, 78],
    ['سَجَىٰ', 'سكن وأظلم', 93, 2],
    ['قَلَىٰ', 'أبغض', 93, 3],
    ['أَوَّاهٌ', 'كثير التضرّع والدعاء لله', 9, 114],
    ['تَتَجَافَىٰ', 'ترتفع وتبتعد عن الفراش', 32, 16],
    ['أَخْبَتُوا', 'اطمأنّوا وخشعوا لربّهم', 11, 23],
    ['زُلْفَىٰ', 'قُربى ومنزلة', 39, 3],
    ['الْمُزَّمِّلُ', 'المتلفّف بثيابه', 73, 1],
    ['الْمُدَّثِّرُ', 'المتغطّي بثيابه', 74, 1],
    ['هُمَزَةٍ', 'الذي يعيب الناس ويطعن فيهم', 104, 1],
    ['الْمَاعُونَ', 'ما يُعين الناس من الأدوات والمنافع', 107, 7],
    ['الْأَبْتَرُ', 'المقطوع الأثر', 108, 3],
    ['الصَّمَدُ', 'الذي يُقصد في الحوائج، تحتاجه الخلائق ولا يحتاج لأحد', 112, 2],
    ['الْفَلَقِ', 'الصبح', 113, 1],
    ['غَاسِقٍ', 'الليل إذا اشتدّ ظلامه', 113, 3],
    ['الْخَنَّاسِ', 'الذي يختفي ويتأخّر عند ذكر الله', 114, 4],
    ['إِيلَافِ', 'ألفتهم وانتظام رحلتهم', 106, 1],
    ['الْعَادِيَاتِ', 'الخيل التي تجري بسرعة', 100, 1],
    ['التَّكَاثُرُ', 'التفاخر بكثرة المال والأولاد', 102, 1],
    ['رَيْبَ', 'شكّ', 2, 2],
    ['يُؤْفَكُونَ', 'يُصرفون عن الحق', 5, 75],
    ['قَوَّامِينَ', 'مبالغين في القيام بالعدل', 4, 135],
    ['مُقْرِنِينَ', 'مُطيقين ومُمكَّنين', 43, 13]
  ];
  function wData() { var d = Store.raw().words; return d && typeof d === 'object' && !Array.isArray(d) ? d : { known: {}, days: {} }; }
  var WQ = { i: 0, opts: [], answered: false };
  function wOpen(i) {
    if (!global.Quran || !Quran.ready()) { toast('نزّل المصحف الأول'); return; }
    var idx = (i == null ? dayIndex() % WORDS.length : i), w = WORDS[idx], a = U().ayahOf(w[2], w[3]), d = wData();
    WQ.i = idx; WQ.answered = false;
    var others = []; WORDS.forEach(function (x, j) { if (j !== idx) others.push(x[1]); });
    others.sort(function () { return Math.random() - .5; });
    WQ.opts = [w[1], others[0], others[1]].sort(function () { return Math.random() - .5; });
    var known = Object.keys(d.known || {}).length, today = ymd(new Date()), days = Object.keys(d.days || {}).length;
    U().wxShow('word', 'كلمة اليوم',
      '<div class="wd-word">' + esc(w[0]) + '</div>' +
      '<div class="mood-ayah"><div class="mood-ayah-t">﴿' + esc(U().stripB(a.t)) + '﴾</div><div class="mood-ref">' + esc(U().surahNm(w[2])) + ' — آية ' + w[3] + '</div></div>' +
      '<div class="wx-lbl" style="text-align:center">إيه معنى الكلمة دي؟</div>' +
      WQ.opts.map(function (o, k) { return '<button class="gk-item wd-opt" data-x="wd-ans" data-k="' + k + '"><b>' + esc(o) + '</b></button>'; }).join('') +
      '<div id="wd-res"></div>' +
      '<div class="wx-sec">تقدّمك</div><div class="gk-p"><span>كلمات عرفتها</span><span>' + known + ' / ' + WORDS.length + '</span></div>' +
      '<div class="gk-p"><span>أيام شاركت فيها</span><span>' + days + '</span></div>' +
      '<div class="wx-btns"><button class="wx-btn" data-x="wd-rand">🎲 كلمة تانية</button></div>' +
      '<p class="wx-p" style="font-size:12px;color:#9fb0d8;margin-top:8px">المعاني مبسّطة؛ ارجع لكتب التفسير للتفصيل.</p>');
    void today;
  }
  function wAns(k) {
    if (WQ.answered) return; WQ.answered = true;
    var w = WORDS[WQ.i], ok = WQ.opts[k] === w[1], d = wData();
    d.known = d.known || {}; d.days = d.days || {};
    d.days[ymd(new Date())] = 1;
    if (ok) d.known[WQ.i] = (d.known[WQ.i] || 0) + 1;
    Store.setField('words', d);
    document.querySelectorAll('.wd-opt').forEach(function (b, j) { if (WQ.opts[j] === w[1]) b.classList.add('ok'); else if (j === k) b.classList.add('bad'); });
    $('#wd-res').innerHTML = '<div class="dua-status ' + (ok ? 'on' : '') + '" style="margin-top:10px">' + (ok ? '✓ أحسنت!' : 'المعنى الصحيح:') + ' <b>' + esc(w[1]) + '</b></div>';
  }

  /* =========================================================
     2) وضع القيادة
     ========================================================= */
  var DR = { src: 'wird', s: 1, a: 1, playing: false, audio: null, open: false };
  var DR_SRC = [['wird', 'ورد اليوم'], [67, 'الملك'], [18, 'الكهف'], [2, 'البقرة'], [36, 'يس'], [24, 'النور'], [113, 'الفلق'], [114, 'الناس']];
  var RIDE_DUA = 'سُبْحَانَ الَّذِي سَخَّرَ لَنَا هَذَا وَمَا كُنَّا لَهُ مُقْرِنِينَ، وَإِنَّا إِلَىٰ رَبِّنَا لَمُنقَلِبُونَ';
  function drEl() { return $('#drivemode'); }
  function drSetup() {
    U().wxShow('drive', 'وضع القيادة',
      '<p class="wx-p">واجهة صوت بس بأزرار كبيرة، من غير ما تبصّ في الشاشة. <b>ابدأ التشغيل وإنت واقف</b>، وبلاش تلمس الموبايل وإنت سايق.</p>' +
      '<div class="dua-status on" style="text-align:center"><div class="mood-ayah-t" style="font-size:22px">﴿' + esc(RIDE_DUA) + '﴾</div><small>دعاء الركوب — الزخرف ١٣ و١٤</small></div>' +
      '<div class="wx-card"><div class="wx-lbl">اسمع</div><div class="wx-chips">' + DR_SRC.map(function (r) {
        return '<button class="wx-chip' + (DR.src === r[0] ? ' on' : '') + '" data-x="dr-src" data-v="' + r[0] + '">' + r[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="wx-btns"><button class="wx-btn gold" data-x="dr-go">🚗 ابدأ</button></div>');
  }
  function drStart() {
    if (DR.src === 'wird') { var c = U().currentWirdAyah(); DR.s = c ? c.s : 1; DR.a = c ? c.a : 1; } else { DR.s = +DR.src; DR.a = 1; }
    var el = drEl();
    if (!el) {
      el = document.createElement('div'); el.id = 'drivemode';
      el.innerHTML = '<div class="dr-ref" id="dr-ref"></div><div class="dr-row"><button class="dr-b" data-x="dr-prev">⏮</button><button class="dr-b big" id="dr-play" data-x="dr-play">▶</button><button class="dr-b" data-x="dr-next">⏭</button></div><button class="dr-exit" data-x="dr-close">إنهاء</button>';
      document.body.appendChild(el);
    }
    U().wxClose(); el.classList.add('open'); DR.open = true; document.body.classList.add('khushu-on'); awake(true);
    DR.audio = DR.audio || new Audio();
    DR.audio.onended = function () { drNext(true); };
    DR.audio.onerror = function () { drNext(true); };
    drPlay();
  }
  function drPlay() {
    $('#dr-ref').textContent = plainSurah(DR.s) + ' — ' + DR.a;
    Quran.getPlayableAudioUrl(DR.s, DR.a, Store.settings().reciter || 'yasser').then(function (url) { DR.audio.src = url; return DR.audio.play(); })
      .then(function () { DR.playing = true; $('#dr-play').textContent = '⏸'; }).catch(function () { DR.playing = false; $('#dr-play').textContent = '▶'; });
  }
  function drNext(auto) {
    if (!DR.open) return;
    var n = U().ayahOf(DR.s, DR.a + 1);
    if (n) DR.a++; else if (DR.s < 114) { DR.s++; DR.a = 1; } else { DR.playing = false; $('#dr-play').textContent = '▶'; return; }
    drPlay();
  }
  function drPrev() {
    if (DR.a > 1) DR.a--; else if (DR.s > 1) { DR.s--; DR.a = global.SURAH_META[DR.s - 1][2]; }
    drPlay();
  }
  function drToggle() {
    if (!DR.audio) return;
    if (DR.audio.paused) DR.audio.play().then(function () { DR.playing = true; $('#dr-play').textContent = '⏸'; }).catch(function () {});
    else { DR.audio.pause(); DR.playing = false; $('#dr-play').textContent = '▶'; }
  }
  function drClose() {
    if (!DR.open) return; DR.open = false; awake(false);
    if (DR.audio) { try { DR.audio.pause(); } catch (e) {} }
    var el = drEl(); if (el) el.classList.remove('open'); document.body.classList.remove('khushu-on');
  }

  /* =========================================================
     3) خطة رمضان المرنة
     ========================================================= */
  function hijriParts(d) {
    try {
      var p = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(d), o = {};
      p.forEach(function (x) { if (x.type !== 'literal') o[x.type] = +x.value; });
      return o;
    } catch (e) { return null; }
  }
  function nextRamadan() {
    var d = new Date(); d.setHours(12, 0, 0, 0);
    for (var i = 0; i < 420; i++) {
      var h = hijriParts(d); if (!h) return null;
      if (h.month === 9 && h.day === 1) {
        var len = 29; for (var j = 29; j <= 31; j++) { var e = new Date(d.getTime() + j * DAY), he = hijriParts(e); if (he && he.month === 9) len = j + 1; }
        return { start: ymd(d), days: Math.min(30, Math.max(29, len)) };
      }
      d = new Date(d.getTime() + DAY);
    }
    return null;
  }
  function rPlan() { var p = Store.raw().ramadanPlan; return p && p.start ? p : null; }
  function pagesByDate() { var k = Store.khatma(), log = k && k.log ? k.log : {}; return log; }
  function rState(p) {
    var total = 604 * p.n, start = parseYmd(p.start), log = pagesByDate(), now = new Date(); now.setHours(12, 0, 0, 0);
    var idx = Math.floor((now - start) / DAY) + 1;   // يوم رقم كام (≤0 قبل رمضان)
    var cum = [], c = 0, daily = [];
    for (var i = 1; i <= p.days; i++) { var key = ymd(new Date(start.getTime() + (i - 1) * DAY)), pg = log[key] || 0; daily.push(pg); c += pg; cum.push(c); }
    var done = c, cur = Math.min(Math.max(idx, 0), p.days);
    var target = idx <= 0 ? 0 : Math.round(total * cur / p.days);
    var remDays = idx <= 0 ? p.days : Math.max(1, p.days - idx + 1);
    var base = idx > 0 ? (cur >= 2 ? cum[cur - 2] : 0) : 0;
    var needToday = idx <= 0 ? Math.ceil(total / p.days) : Math.max(0, Math.ceil((total - base) / remDays));
    return { total: total, idx: idx, done: done, target: target, behind: Math.max(0, target - done), ahead: Math.max(0, done - target), needToday: needToday, daily: daily, cum: cum, start: start };
  }
  function rOpen() {
    var p = rPlan();
    if (!p) { rSetup(); return; }
    var s = rState(p), pct = Math.min(100, Math.round(s.done / s.total * 100)), cells = '';
    for (var i = 1; i <= p.days; i++) {
      var pg = s.daily[i - 1], cls = 'gk-cell';
      if (i < s.idx) cls += pg > 0 ? ' done' : ' taken'; else if (i === s.idx) cls += ' sel';
      cells += '<div class="' + cls + '"><b>' + i + '</b><i>' + (i <= s.idx && pg ? pg + ' ص' : '') + '</i></div>';
    }
    var st = s.idx <= 0 ? '🌙 باقي ' + Math.max(0, -s.idx + 1) + ' يوم على بداية الخطة' : s.idx > p.days ? '🎉 انتهت الخطة' :
      (s.behind > 0 ? '⏳ متأخر ' + s.behind + ' صفحة — اتوزّعت على الأيام الباقية' : s.ahead > 0 ? '✨ سابق الخطة بـ ' + s.ahead + ' صفحة' : '✓ ماشي على الخطة');
    U().wxShow('ramadan', 'خطة رمضان',
      '<div class="gk-prog"><div class="gk-prog-l"><span>' + p.n + ' ختمة في ' + p.days + ' يوم</span><b>' + s.done + ' / ' + s.total + ' صفحة (' + pct + '٪)</b></div>' +
      '<div class="gk-bar"><i style="width:' + pct + '%"></i></div></div>' +
      '<div class="dua-status on" style="margin-top:12px">' + st + '<br><small>المطلوب النهاردة: <b>' + s.needToday + '</b> صفحة</small></div>' +
      '<div class="wx-btns"><button class="wx-btn gold" data-x="rm4-set" data-n="' + s.needToday + '">اضبط ورد اليوم على ' + s.needToday + ' صفحة</button></div>' +
      '<div class="gk-legend"><span class="l done">قرأت</span><span class="l taken">فات</span></div><div class="gk-grid">' + cells + '</div>' +
      '<p class="wx-p" style="font-size:12px;color:#9fb0d8;margin-top:10px">الحساب من صفحات ورد اليوم المسجّلة بزرار «أتممت القراءة». لو فاتك يوم، الصفحات بتتوزّع تلقائي على الأيام الباقية.</p>' +
      '<div class="wx-btns"><button class="wx-btn" data-x="rm4-edit">تعديل الخطة</button><button class="wx-btn" data-x="rm4-del">حذف الخطة</button></div>');
  }
  var RP = { start: '', days: 30, n: 1 };
  function rSetup() {
    var nr = nextRamadan();
    if (!RP.start) { RP.start = nr ? nr.start : ymd(new Date()); RP.days = nr ? nr.days : 30; }
    U().wxShow('ramadan', 'خطة رمضان',
      '<p class="wx-p">قولّي عايز تختم كام مرة، والتطبيق يوزّع الصفحات على الأيام ويعيد الحساب لو فاتك يوم.</p>' +
      '<div class="wx-card"><div class="wx-lbl">بداية الخطة (أول يوم رمضان)</div><input id="rp-start" type="date" class="wx-in" value="' + esc(RP.start) + '" data-x-change="rp-start">' +
      '<div class="wx-lbl" style="margin-top:12px">عدد الأيام</div><div class="wx-chips">' + [29, 30].map(function (d) { return '<button class="wx-chip' + (RP.days === d ? ' on' : '') + '" data-x="rp-days" data-v="' + d + '">' + d + '</button>'; }).join('') + '</div>' +
      '<div class="wx-lbl" style="margin-top:12px">عدد الختمات</div><div class="wx-chips">' + [1, 2, 3, 4].map(function (n) { return '<button class="wx-chip' + (RP.n === n ? ' on' : '') + '" data-x="rp-n" data-v="' + n + '">' + n + '</button>'; }).join('') + '</div></div>' +
      '<div class="dua-status">يعني تقريبًا <b>' + Math.ceil(604 * RP.n / RP.days) + '</b> صفحة في اليوم</div>' +
      '<p class="wx-p" style="font-size:12px;color:#9fb0d8">التاريخ متحسب تقريبيًا (التقويم الهجري)، عدّله لو رمضان عندكم بدأ بيوم مختلف.</p>' +
      '<div class="wx-btns"><button class="wx-btn gold" data-x="rp-save">ابدأ الخطة</button></div>');
  }

  /* =========================================================
     5) خط رحلتي
     ========================================================= */
  function journeyData() {
    var k = Store.khatma() || {}, log = k.log || {}, evs = [], pages = 0, days = 0, first = null, cum = 0;
    var keys = Object.keys(log).filter(function (d) { return log[d] > 0; }).sort();
    var marks = [100, 300, 604, 1000, 2000, 3000, 6000], mi = 0;
    keys.forEach(function (d) {
      days++; pages += log[d]; cum += log[d]; if (!first) first = d;
      while (mi < marks.length && cum >= marks[mi]) { evs.push({ ts: parseYmd(d).getTime(), ic: '🏁', t: 'وصلت ' + marks[mi] + ' صفحة مقروءة' }); mi++; }
    });
    if (first) evs.push({ ts: parseYmd(first).getTime(), ic: '🌱', t: 'بداية رحلتك مع الورد' });
    list('journal').forEach(function (e) { evs.push({ ts: e.ts, ic: '📔', t: 'سجّلت ' + plainSurah(e.s) + ' ' + e.a + ' في مذكراتك' }); });
    list('dedications').forEach(function (d) { evs.push({ ts: d.ts, ic: '🕊️', t: 'أهديت ختمة رقم ' + d.n + (d.name ? ' إلى ' + d.name : '') }); });
    list('duaBook').forEach(function (x) { if (x.ans) evs.push({ ts: x.ans, ic: '🤍', t: 'استجاب الله: ' + x.text.slice(0, 40) }); });
    list('tadabbur').forEach(function (x) { evs.push({ ts: x.ts, ic: '💭', t: 'تدبّرت ' + plainSurah(x.s) + ' ' + x.a }); });
    var kidsN = list('kids').length; var srsN = Object.keys(Store.raw().srs || {}).length;
    evs.sort(function (a, b) { return b.ts - a.ts; });
    return { evs: evs, pages: pages, days: days, first: first, khatmas: k.completed || 0, journal: list('journal').length, srs: srsN, kids: kidsN };
  }
  function jOpen() {
    var d = journeyData();
    var groups = {}, order = [];
    d.evs.slice(0, 60).forEach(function (e) {
      var k = new Date(e.ts).toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' });
      if (!groups[k]) { groups[k] = []; order.push(k); } groups[k].push(e);
    });
    U().wxShow('journey', 'خط رحلتي',
      '<div class="pt-row" style="grid-template-columns:1fr 1fr 1fr"><div class="pt-card"><div class="pt-n">' + d.days + '</div><div class="pt-s">يوم قراءة</div></div>' +
      '<div class="pt-card"><div class="pt-n">' + d.pages + '</div><div class="pt-s">صفحة</div></div><div class="pt-card"><div class="pt-n">' + d.khatmas + '</div><div class="pt-s">ختمة</div></div></div>' +
      (d.evs.length ? '<div class="wx-btns" style="margin-top:0"><button class="wx-btn gold" data-x="jn-share">📤 شارك رحلتي</button></div>' : '') +
      (d.evs.length ? order.map(function (m) {
        return '<div class="wx-sec">' + esc(m) + '</div><div class="jn-line">' + groups[m].map(function (e) {
          return '<div class="jn-ev"><span class="jn-ic">' + e.ic + '</span><div><div>' + esc(e.t) + '</div><small>' + fmtD(e.ts) + '</small></div></div>'; }).join('') + '</div>';
      }).join('') : '<p class="wx-p" style="margin-top:14px;color:#9fb0d8">رحلتك لسه بتبدأ. اقرأ ورد اليوم وسجّل مذكراتك وهتظهر هنا.</p>') +
      '<canvas id="jn-canvas" style="display:none"></canvas>');
  }
  function jShare() {
    var d = journeyData(), c = $('#jn-canvas'), W = 1080, H = 1350, FONT = U().FONT; c.width = W; c.height = H;
    var ctx = c.getContext('2d'), g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#050b22'); g.addColorStop(.6, '#10204a'); g.addColorStop(1, '#1b3068');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(228,200,107,.9)'; ctx.lineWidth = 4; U().rr(ctx, 34, 34, W - 68, H - 68, 36); ctx.stroke();
    ctx.direction = 'rtl'; ctx.textAlign = 'center';
    ctx.fillStyle = '#E4C86B'; ctx.font = '700 72px ' + FONT; ctx.fillText('رحلتي مع القرآن', W / 2, 160);
    if (d.first) { ctx.fillStyle = '#C9D3EA'; ctx.font = '700 38px ' + FONT; ctx.fillText('بدأت في ' + fmtD(parseYmd(d.first).getTime()), W / 2, 225); }
    var stats = [[d.days, 'يوم قراءة'], [d.pages, 'صفحة'], [d.khatmas, 'ختمة'], [d.journal, 'مذكرة']];
    stats.forEach(function (s, i) {
      var x = 150 + i * 260; ctx.fillStyle = 'rgba(255,255,255,.1)'; U().rr(ctx, x - 105, 290, 210, 190, 28); ctx.fill();
      ctx.fillStyle = '#FFF6DC'; ctx.font = '700 76px ' + FONT; ctx.fillText(String(s[0]), x, 395);
      ctx.fillStyle = '#E4C86B'; ctx.font = '700 34px ' + FONT; ctx.fillText(s[1], x, 450);
    });
    ctx.fillStyle = '#E4C86B'; ctx.font = '700 44px ' + FONT; ctx.fillText('آخر المحطات', W / 2, 590);
    d.evs.slice(0, 6).forEach(function (e, i) {
      var y = 665 + i * 90; ctx.fillStyle = 'rgba(255,255,255,.08)'; U().rr(ctx, 100, y - 50, W - 200, 74, 22); ctx.fill();
      ctx.textAlign = 'right'; ctx.fillStyle = '#FFF6DC'; ctx.font = '700 34px ' + FONT;
      var t = e.ic + '  ' + e.t; if (t.length > 40) t = t.slice(0, 40) + '…'; ctx.fillText(t, W - 130, y); ctx.textAlign = 'center';
    });
    ctx.font = '700 38px ' + FONT; ctx.fillStyle = 'rgba(255,246,220,.85)'; ctx.fillText('نور القرآن', W / 2, H - 90);
    c.toBlob(function (b) { U().shareBlob(b, 'رحلتي مع القرآن — نور القرآن', 'wird-journey').catch(function () {}); }, 'image/jpeg', .94);
  }

  /* =========================================================
     الواجهة + الأحداث
     ========================================================= */
  function tiles() {
    return '<div class="wx-tiles wx-tiles2">' +
      '<button data-x="word"><span class="ic">📚</span>كلمة اليوم</button>' +
      '<button data-x="drive"><span class="ic">🚗</span>وضع القيادة</button>' +
      '<button data-x="ramadan"><span class="ic">🌙</span>خطة رمضان</button>' +
      '<button data-x="waqf"><span class="ic">♾️</span>ختمة وقف</button>' +
      '<button data-x="journey"><span class="ic">🧭</span>خط رحلتي</button></div>';
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-x]'); if (!t) return;
    switch (t.dataset.x) {
      case 'word': wOpen(); break;
      case 'wd-ans': wAns(+t.dataset.k); break;
      case 'wd-rand': wOpen(Math.floor(Math.random() * WORDS.length)); break;
      case 'drive': drSetup(); break;
      case 'dr-src': DR.src = isNaN(+t.dataset.v) ? t.dataset.v : +t.dataset.v; drSetup(); break;
      case 'dr-go': drStart(); break;
      case 'dr-play': drToggle(); break;
      case 'dr-next': drNext(false); break;
      case 'dr-prev': drPrev(); break;
      case 'dr-close': drClose(); break;
      case 'ramadan': rOpen(); break;
      case 'rp-days': RP.days = +t.dataset.v; RP.start = ($('#rp-start') || {}).value || RP.start; rSetup(); break;
      case 'rp-n': RP.n = +t.dataset.v; RP.start = ($('#rp-start') || {}).value || RP.start; rSetup(); break;
      case 'rp-save': RP.start = ($('#rp-start') || {}).value || RP.start; Store.setField('ramadanPlan', { start: RP.start, days: RP.days, n: RP.n }); toast('اتحفظت خطة رمضان 🌙'); rOpen(); break;
      case 'rm4-set': Store.setSetting('wirdPagesPerDay', Math.max(1, Math.min(60, +t.dataset.n || 20))); toast('ورد اليوم بقى ' + t.dataset.n + ' صفحة'); if (U().B().rerender) U().B().rerender(); break;
      case 'rm4-edit': { var p = rPlan(); if (p) { RP.start = p.start; RP.days = p.days; RP.n = p.n; } rSetup(); break; }
      case 'rm4-del': if (global.confirm('تحذف خطة رمضان؟')) { Store.setField('ramadanPlan', null); rSetup(); } break;
      case 'journey': jOpen(); break;
      case 'jn-share': jShare(); break;
    }
  });
  document.addEventListener('change', function (e) {
    var t = e.target.closest && e.target.closest('[data-x-change]'); if (!t) return;
    if (t.dataset.xChange === 'rp-start' && t.value) RP.start = t.value;
  });

  global.WirdExtras4 = {
    tiles: tiles,
    back: function () { if (DR.open) { drClose(); return true; } return false; },
    _test: { WORDS: WORDS, nextRamadan: nextRamadan, rState: rState, journeyData: journeyData }
  };
})(window);

/* ===== wird-extras5.js ===== */
/* ورد V92 — نسخة احتياطية كاملة بملف واحد (تصدير / استيراد / تراجع) */
(function (global) {
  'use strict';

  function U() { return global.WirdExtras.ui; }
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return U().esc(s); }
  function toast(m) { U().toast(m); }
  function nat() { return U().B().nat ? U().B().nat() : null; }
  var PRE_KEY = 'wird.preRestore';

  function summarize(st) {
    function n(k) { return Array.isArray(st[k]) ? st[k].length : 0; }
    var kh = st.khatma || {}, pages = 0;
    Object.keys(kh.log || {}).forEach(function (d) { pages += kh.log[d] || 0; });
    return [
      ['📖', 'صفحات مقروءة', pages], ['🏁', 'ختمات', kh.completed || 0],
      ['📔', 'مذكرات', n('journal')], ['🤲', 'أدعية في الدفتر', n('duaBook')],
      ['🕊️', 'ختمات مهداة', n('dedications')], ['💭', 'تدبّر', n('tadabbur')],
      ['🧒', 'أطفال', n('kids')], ['🧠', 'سور في المراجعة', Object.keys(st.srs || {}).length]
    ];
  }
  function envelope() {
    var st = JSON.parse(Store.exportAll());
    var lang = 'ar'; try { lang = localStorage.getItem('wird.lang') || 'ar'; } catch (e) {}
    return { kind: 'wird-backup', v: 1, at: new Date().toISOString(), lang: lang, state: st };
  }
  function fname() { var d = new Date(); return 'wird-backup-' + d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) + '.json'; }
  function b64(str) {
    var bytes = new TextEncoder().encode(str), bin = '', CH = 0x8000;
    for (var i = 0; i < bytes.length; i += CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return btoa(bin);
  }
  function openBackup() {
    var st = JSON.parse(Store.exportAll()), items = summarize(st), hasPre = false;
    try { hasPre = !!localStorage.getItem(PRE_KEY); } catch (e) {}
    U().wxShow('backup', 'نسخة احتياطية',
      '<p class="wx-p">ملف واحد فيه كل بياناتك: القراءة والختمات والمذكرات ودفتر الدعاء والأطفال والخطط والإعدادات. احفظه على جوجل درايف أو ابعته لنفسك، وارجع منه على أي موبايل جديد من غير حساب.</p>' +
      '<div class="bk-grid">' + items.map(function (x) { return '<div class="bk-it"><span>' + x[0] + '</span><b>' + x[2] + '</b><small>' + x[1] + '</small></div>'; }).join('') + '</div>' +
      '<div class="wx-btns"><button class="wx-btn gold" data-x="bk-export">📤 احفظ ملف النسخة</button></div>' +
      '<div class="wx-btns"><button class="wx-btn" data-x="bk-pick">📥 استرجع من ملف</button></div>' +
      '<input type="file" id="bk-file" accept=".json,application/json,text/plain" hidden data-x-change="bk-file">' +
      (hasPre ? '<div class="wx-btns"><button class="wx-btn" data-x="bk-undo">↩ تراجع عن آخر استرجاع</button></div>' : '') +
      '<p class="wx-p" style="font-size:12px;color:#9fb0d8;margin-top:12px">الاسترجاع بيستبدل بياناتك الحالية، وبيحتفظ بنسخة منها تقدر ترجع لها بزرار التراجع. الصورة المخصّصة للخلفية مش بتدخل في الملف.</p>');
  }
  function doExport() {
    var json = JSON.stringify(envelope()), name = fname(), n = nat();
    if (n && n.shareFile) {
      n.shareFile({ data: b64(json), name: name, mime: 'application/json', title: 'نسخة ورد الاحتياطية', text: 'نسخة ورد الاحتياطية' })
        .catch(function () { toast('تعذّر الحفظ'); });
      return;
    }
    var blob = new Blob([json], { type: 'application/json' }), file = null;
    try { file = new File([blob], name, { type: 'application/json' }); } catch (e) {}
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], title: name }).catch(function () {}); return; }
    var u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(u); }, 1500);
    toast('تم تنزيل ملف النسخة');
  }
  var PENDING = null;
  function onFile(f) {
    if (!f) return;
    var fr = new FileReader();
    fr.onload = function () {
      var obj; try { obj = JSON.parse(String(fr.result)); } catch (e) { toast('الملف مش صالح'); return; }
      var st = obj && obj.kind === 'wird-backup' ? obj.state : obj;       // يقبل النسخة النصية القديمة كمان
      if (!st || typeof st !== 'object' || !(st.khatma || st.settings)) { toast('الملف ده مش نسخة ورد'); return; }
      PENDING = { st: st, at: obj.at || '' };
      var items = summarize(st);
      U().wxShow('backup', 'استرجاع نسخة',
        '<p class="wx-p">الملف جاهز' + (obj.at ? ' (بتاريخ ' + esc(new Date(obj.at).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' })) + ')' : '') + '. ده اللي جواه:</p>' +
        '<div class="bk-grid">' + items.map(function (x) { return '<div class="bk-it"><span>' + x[0] + '</span><b>' + x[2] + '</b><small>' + x[1] + '</small></div>'; }).join('') + '</div>' +
        '<div class="dua-status on">⚠️ الاسترجاع هيستبدل بياناتك الحالية. هنحتفظ بنسخة منها وتقدر تتراجع.</div>' +
        '<div class="wx-btns"><button class="wx-btn gold" data-x="bk-apply">استرجع دلوقتي</button><button class="wx-btn" data-x="bk-cancel">إلغاء</button></div>');
    };
    fr.onerror = function () { toast('تعذّرت قراءة الملف'); };
    fr.readAsText(f);
  }
  function apply() {
    if (!PENDING) return;
    try { localStorage.setItem(PRE_KEY, JSON.stringify({ at: Date.now(), json: Store.exportAll() })); } catch (e) {}
    if (Store.importAll(JSON.stringify(PENDING.st))) { toast('تم الاسترجاع ✓'); setTimeout(function () { location.reload(); }, 700); }
    else toast('تعذّر الاسترجاع');
    PENDING = null;
  }
  function undo() {
    var raw; try { raw = JSON.parse(localStorage.getItem(PRE_KEY) || 'null'); } catch (e) { raw = null; }
    if (!raw || !raw.json) { toast('مفيش نسخة للتراجع'); return; }
    if (!global.confirm('ترجع لبياناتك قبل آخر استرجاع؟')) return;
    if (Store.importAll(raw.json)) { try { localStorage.removeItem(PRE_KEY); } catch (e) {} toast('تم التراجع ✓'); setTimeout(function () { location.reload(); }, 700); }
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-x]'); if (!t) return;
    switch (t.dataset.x) {
      case 'backup': openBackup(); break;
      case 'bk-export': doExport(); break;
      case 'bk-pick': { var f = $('#bk-file'); if (f) f.click(); break; }
      case 'bk-apply': apply(); break;
      case 'bk-cancel': PENDING = null; openBackup(); break;
      case 'bk-undo': undo(); break;
    }
  });
  document.addEventListener('change', function (e) {
    var t = e.target.closest && e.target.closest('[data-x-change="bk-file"]'); if (!t) return;
    onFile(t.files && t.files[0]); t.value = '';
  });

  global.WirdExtras5 = {
    tiles: function () { return '<div class="wx-tiles wx-tiles2"><button data-x="backup"><span class="ic">💾</span>نسخة احتياطية</button></div>'; },
    _test: { envelope: envelope, summarize: summarize }
  };
})(window);
