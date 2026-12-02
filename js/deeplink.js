/* ورد V118 — روابط الدعوة (Deep Links)
   الرابط: https://<مشروع-firebase>.web.app/j/<نوع>/<الكود>
     k = ختمة جماعية / ختمة وقف   r = غرفة تلاوة   p = شريك ورد
   - لو التطبيق منزّل: أندرويد بيفتحه مباشرة (App Links) → appUrlOpen → بندخل المكان على طول.
   - لو مش منزّل: الرابط بيفتح صفحة join.html (تحميل التطبيق + نسخ الكود).
   - لو مسجّل دخول: بنضمّه تلقائي. لو لأ: بنفتحله شاشة الدخول وبعد الدخول بيكمّل لوحده.
   - نفس الصيغة شغّالة في نسخة الويب: ?join=k-CODE */
(function (global) {
  'use strict';

  var FALLBACK_HOST = 'asmaa-c80fe.web.app';
  var KEY = 'wird.pendingJoin.v1';
  var TTL = 24 * 3600 * 1000;
  var LABEL = { k: 'ختمة جماعية', r: 'غرفة تلاوة', p: 'شريك ورد' };
  var TITLE = { k: 'ختمة جماعية', r: 'غرفة تلاوة', p: 'شريك ورد' };

  function host() {
    var c = global.TASNEEM_FIREBASE || {};
    return c.projectId ? c.projectId + '.web.app' : FALLBACK_HOST;
  }
  function make(t, code) { return 'https://' + host() + '/j/' + t + '/' + encodeURIComponent(String(code || '').toUpperCase()); }

  /* بيفهم: https://…/j/k/CODE  |  wird://j/k/CODE  |  ?join=k-CODE */
  function parse(url) {
    if (!url) return null; url = String(url);
    var m = url.match(/\/j\/([krp])\/([A-Za-z0-9]{4,8})(?:[\/?#]|$)/i);
    if (!m) m = url.match(/[?&]join=([krp])[-_:]([A-Za-z0-9]{4,8})(?:[&#]|$)/i);
    return m ? { t: m[1].toLowerCase(), c: m[2].toUpperCase() } : null;
  }

  /* ---------- الدعوة المعلّقة (بتفضل لحد ما تتنفّذ) ---------- */
  function setPending(j) { try { localStorage.setItem(KEY, JSON.stringify({ t: j.t, c: j.c, ts: Date.now() })); } catch (e) {} }
  function clearPending() { try { localStorage.removeItem(KEY); } catch (e) {} }
  function getPending() {
    try {
      var j = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!j || !j.t || !j.c) return null;
      if (Date.now() - (j.ts || 0) > TTL) { clearPending(); return null; }
      return j;
    } catch (e) { return null; }
  }

  var last = { k: '', t: 0 }, prompted = '', hooked = false, authSeen = false, poll = null, hookedAt = 0;

  function handleUrl(url) {
    var j = parse(url); if (!j) return false;
    var k = j.t + j.c;
    if (last.k === k && Date.now() - last.t < 8000) return true;   // نفس الرابط وصل مرتين (getLaunchUrl + appUrlOpen)
    last = { k: k, t: Date.now() };
    prompted = '';
    setPending(j);
    start();
    return true;
  }

  function gateOpen() { var g = document.getElementById('ayah-gate'); return !!(g && g.classList.contains('open')); }

  function hookAuth() {
    if (hooked) return true;
    var CS = global.CloudSync;
    if (!CS || !CS.enabled || !CS.enabled()) return false;
    hooked = true; hookedAt = Date.now();
    try { if (CS.currentUser()) authSeen = true; } catch (e) {}
    CS.onChange(function () { authSeen = true; tryRun(); });
    return true;
  }

  function showLogin(j) {
    var X = global.WirdExtras; if (!X || !X.ui) return;
    prompted = j.t + j.c;
    X.ui.wxShow('gk', TITLE[j.t],
      '<p class="wx-p">اتدعيت لـ ' + LABEL[j.t] + ' 🤍 سجّل دخول بإيميلك الأول وهتدخل على طول.</p>' +
      '<div class="wx-card"><div class="wx-lbl">الكود</div><div dir="ltr" style="font-size:26px;letter-spacing:4px;text-align:center">' + j.c + '</div></div>' +
      '<button class="wx-btn gold" data-x="gk-login">تسجيل الدخول / إنشاء حساب</button>');
  }

  function go(j) {
    var X = global.WirdExtras, X2 = global.WirdExtras2;
    if (j.t === 'k' && X && X.joinKhatma) X.joinKhatma(j.c);
    else if (j.t === 'r' && X2 && X2.joinRoom) X2.joinRoom(j.c);
    else if (j.t === 'p' && X2 && X2.joinPartner) X2.joinPartner(j.c);
  }

  function tryRun() {
    var j = getPending();
    if (!j) { stop(); return; }
    if (!global.WirdExtras || !global.WirdExtras.ui || !global.WirdExtras2) return;   // لسه بيحمّل
    if (gateOpen()) return;                                                            // شاشة الآية — نستنى لحد ما تتقفل
    if (!hookAuth()) return;                                                           // Firebase لسه ما حمّلش
    var CS = global.CloudSync, u = null;
    try { u = CS.currentUser(); } catch (e) {}
    if (u) { clearPending(); stop(); go(j); return; }
    /* مفيش مستخدم: نتأكد إن Firebase خلّص استرجاع الجلسة (أو عدّى ٦ ثواني) قبل ما نطلب الدخول */
    if (!authSeen && Date.now() - hookedAt < 6000) return;
    if (prompted !== j.t + j.c) showLogin(j);
  }

  function start() { if (poll) return; poll = setInterval(tryRun, 700); tryRun(); }
  function stop() { if (poll) { clearInterval(poll); poll = null; } }

  /* ---------- نقاط الدخول ---------- */
  function hookNative() {
    var A = global.Capacitor && global.Capacitor.Plugins && global.Capacitor.Plugins.App;
    if (!A || !A.addListener) return;
    try { A.addListener('appUrlOpen', function (e) { handleUrl(e && e.url); }); } catch (e) {}
    try { if (A.getLaunchUrl) A.getLaunchUrl().then(function (r) { if (r && r.url) handleUrl(r.url); }).catch(function () {}); } catch (e) {}
  }
  function hookWeb() {
    if (!/[?&]join=/.test(location.search)) return;
    if (handleUrl(location.href)) {
      try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
    }
  }

  global.WirdLink = { make: make, parse: parse, host: host, handle: handleUrl, pending: getPending };

  hookNative();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hookWeb); else hookWeb();
  if (getPending()) start();   // الدعوة اتحفظت قبل كده (مثلاً قفل التطبيق وقت تسجيل الدخول)
})(window);
