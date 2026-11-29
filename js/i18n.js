/* =========================================================
   نور القرآن — طبقة اللغات (عربي / English)
   - اللغة المحفوظة في localStorage['wird.lang'] ('ar' الافتراضي)
   - لما تكون اللغة English بيتم ترجمة كل نص عربي بيظهر في الواجهة
     عن طريق قاموس (js/i18n-en-*.js) — القرآن والأذكار والأدعية بتفضل عربي.
   - تغيير اللغة بيعمل إعادة تحميل للصفحة عشان كل حاجة تتبني من الأول.
   ========================================================= */
(function () {
  'use strict';
  var KEY = 'wird.lang';
  var lang = 'ar';
  try { var s = localStorage.getItem(KEY); if (s === 'en' || s === 'ar') lang = s; } catch (e) {}

  var root = document.documentElement;
  root.setAttribute('lang', lang);
  root.setAttribute('dir', lang === 'en' ? 'ltr' : 'rtl');
  if (lang === 'en') root.classList.add('lang-en');

  var AR_LETTER = /[\u0621-\u064A\u0671-\u06D3]/;
  var HAS_AR = /[\u0600-\u06FF]/;
  var TASHKEEL = /[\u064B-\u065F\u0670]/g;
  var AR_DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/g;

  function digits(s) {
    return s.replace(AR_DIGITS, function (d) {
      var c = d.charCodeAt(0);
      return String(c >= 0x06F0 ? c - 0x06F0 : c - 0x0660);
    });
  }

  var dict = null, rx = null, exact = null, cache = {};

  function esc(k) { return k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  function build() {
    dict = window.I18N_EN || {};
    exact = {};
    var longKeys = [];
    Object.keys(dict).forEach(function (k) {
      var key = k.trim();
      exact[key] = dict[k];
      // المفاتيح القصيرة (حرف/حرفين) بتتطابق كاملة بس عشان منبوّظش كلمات تانية
      if (key.length > 2) longKeys.push(key);
    });
    longKeys.sort(function (a, b) { return b.length - a.length; });
    try {
      rx = new RegExp('(?<![\\u0621-\\u064A\\u0671-\\u06D3])(?:' + longKeys.map(esc).join('|') + ')(?![\\u0621-\\u064A\\u0671-\\u06D3])', 'g');
    } catch (e) {
      // متصفح قديم من غير lookbehind — نرجع لمطابقة بسيطة
      rx = new RegExp(longKeys.map(esc).join('|'), 'g');
    }
  }

  // هل النص قرآني / ذكر مُشكَّل؟ (نسبة التشكيل عالية) — منترجمهوش إلا لو مطابق تمامًا لمفتاح
  function looksVowelled(s) {
    var t = (s.match(TASHKEEL) || []).length;
    if (t < 3) return false;
    var letters = 0;
    for (var i = 0; i < s.length; i++) if (AR_LETTER.test(s[i])) letters++;
    return letters > 0 && t / letters > 0.3;
  }

  function tr(str) {
    if (lang !== 'en' || typeof str !== 'string' || !str) return str;
    if (!HAS_AR.test(str) && !AR_DIGITS.test(str)) return str;
    AR_DIGITS.lastIndex = 0;
    if (!dict) { if (!window.I18N_EN) return str; build(); }   // القاموس لسه ما اتحمّلش
    if (cache.hasOwnProperty(str)) return cache[str];
    var out;
    var trimmed = str.trim();
    if (exact.hasOwnProperty(trimmed)) {
      out = str.replace(trimmed, exact[trimmed]);
    } else if (looksVowelled(str)) {
      out = str;                                 // نص قرآني/ذكر: يفضل عربي
    } else {
      out = str.replace(rx, function (m) { return exact[m] !== undefined ? exact[m] : m; });
    }
    out = digits(out)
      .replace(/(^|[\s(])كل (?=\d)/g, '$1Every ')
      .replace(/(\d)\s*هـ?(?![\u0621-\u064A])/g, '$1 AH')
      .replace(/،/g, ',').replace(/؟/g, '?').replace(/٪/g, '%')
      .replace(/ـ(?=\s|$)/g, '')
      .replace(/(\d+(?:\.\d+)?) (page|minute|day|hour|time|verse|letter|week|second|Khatma|portion|surah)(?![a-z])/g,
        function (m, n, w) { return n + ' ' + w + (parseFloat(n) === 1 ? '' : (w === 'Khatma' ? 's' : 's')); });
    if (Object.keys(cache).length > 4000) cache = {};
    cache[str] = out;
    return out;
  }

  /* ---------- ترجمة الـ DOM ---------- */
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt', 'value'];
  var SKIP_TAG = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, CODE: 1 };

  function skipEl(el) {
    if (!el || el.nodeType !== 1) return false;
    if (SKIP_TAG[el.tagName]) return true;
    return !!(el.closest && el.closest('[data-i18n-skip],.ayah-text,.quran-text,.mushaf-text'));
  }

  function doText(node) {
    var v = node.nodeValue;
    if (!v || !HAS_AR.test(v) && !/[\u0660-\u0669]/.test(v)) return;
    if (skipEl(node.parentNode)) return;
    var n = tr(v);
    if (n !== v) node.nodeValue = n;
    markRtl(node);
  }

  // نص عربي باقي (آيات/أذكار/أسماء) جوّه صفحة LTR: نخلّي الحاوية RTL عشان يتعرض صح
  var INLINE = { SPAN: 1, B: 1, I: 1, A: 1, EM: 1, STRONG: 1, SMALL: 1, U: 1, MARK: 1, LABEL: 1, OPTION: 1 };
  function markRtl(node) {
    var t = node.nodeValue, ar = 0, lat = 0;
    for (var i = 0; i < t.length; i++) {
      var c = t.charCodeAt(i);
      if (c >= 0x0621 && c <= 0x06D3) ar++;
      else if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) lat++;
    }
    if (ar < 4 || lat > ar / 3) return;
    var el = node.parentNode;
    while (el && el.nodeType === 1 && INLINE[el.tagName] && el.parentNode && el.parentNode.nodeType === 1) {
      if (el.tagName === 'OPTION') return;
      el = el.parentNode;
    }
    if (el && el.nodeType === 1 && !el.hasAttribute('dir') && el.id !== 'app' && el.tagName !== 'BODY') {
      var kids = el.children.length;
      if (kids <= 3) el.setAttribute('dir', 'rtl');
    }
  }

  function doEl(el) {
    if (el.nodeType !== 1 || skipEl(el)) return;
    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i];
      if (a === 'value' && !(el.tagName === 'INPUT' && /^(button|submit)$/.test(el.type))) continue;
      var v = el.getAttribute(a);
      if (v && HAS_AR.test(v)) { var n = tr(v); if (n !== v) el.setAttribute(a, n); }
    }
  }

  function walk(n) {
    if (n.nodeType === 3) { doText(n); return; }
    if (n.nodeType !== 1 || skipEl(n)) return;
    doEl(n);
    var c = n.firstChild;
    while (c) { walk(c); c = c.nextSibling; }
  }

  var pending = false, queue = [];
  function flush() {
    pending = false;
    var q = queue; queue = [];
    obs && obs.disconnect();
    for (var i = 0; i < q.length; i++) { try { walk(q[i]); } catch (e) {} }
    attach();
  }
  var obs = null;
  function attach() {
    if (!obs) return;
    obs.observe(document.documentElement, {
      childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label', 'alt']
    });
  }
  function startObserver() {
    if (lang !== 'en' || obs) return;
    obs = new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        var m = list[i];
        if (m.type === 'childList') { for (var j = 0; j < m.addedNodes.length; j++) queue.push(m.addedNodes[j]); }
        else queue.push(m.target);
      }
      if (!pending) { pending = true; (window.requestAnimationFrame || setTimeout)(flush, 0); }
    });
    try { document.title = tr(document.title); } catch (e) {}
    walk(document.documentElement);
    attach();
  }

  /* ---------- نوافذ المتصفح ---------- */
  if (lang === 'en') {
    ['alert', 'confirm', 'prompt'].forEach(function (fn) {
      var orig = window[fn];
      if (typeof orig !== 'function') return;
      window[fn] = function (msg, def) { return orig.call(window, tr(String(msg == null ? '' : msg)), def); };
    });
    // نصوص المشاركة والنسخ
    try {
      if (navigator.share) {
        var os = navigator.share.bind(navigator);
        navigator.share = function (d) {
          d = d || {}; var c = {}; for (var k in d) c[k] = d[k];
          if (c.text) c.text = tr(c.text); if (c.title) c.title = tr(c.title);
          return os(c);
        };
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        var ow = navigator.clipboard.writeText.bind(navigator.clipboard);
        navigator.clipboard.writeText = function (t) { return ow(tr(String(t))); };
      }
    } catch (e) {}
  }

  /* ---------- API ---------- */
  function setLang(l) {
    if (l !== 'ar' && l !== 'en') return;
    try { localStorage.setItem(KEY, l); } catch (e) {}
    try { window.dispatchEvent(new CustomEvent('wird-lang', { detail: l })); } catch (e) {}
    location.reload();
  }

  window.I18N = {
    lang: function () { return lang; },
    isEn: function () { return lang === 'en'; },
    tr: tr,
    set: setLang,
    // نص حسب اللغة: T('عربي','English')
    pick: function (ar, en) { return lang === 'en' ? en : ar; }
  };
  window.T = window.I18N.pick;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startObserver);
  else startObserver();
})();
