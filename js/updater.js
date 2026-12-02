/* ورد — تحديث التطبيق من GitHub Releases (زي سناب تيوب: يظهر "تحديث" فتدوس ويتثبّت فوق القديم) */
(function () {
  'use strict';
  var CAP = window.Capacitor && window.Capacitor.Plugins ? window.Capacitor.Plugins : null;
  function native() { return !!(CAP && CAP.Tasneem && CAP.Tasneem.installApk); }
  var busy = false, KEY = 'wird_upd_last';

  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstChild; }
  function close() { var o = document.getElementById('upd-box'); if (o) o.remove(); }
  function toast(t) { var x = document.getElementById('toast'); if (!x) return; x.textContent = t; x.classList.add('show'); setTimeout(function () { x.classList.remove('show'); }, 3200); }

  function latest() {
    var repo = window.WIRD_REPO;
    if (!repo) return Promise.reject(new Error('no_repo'));
    return fetch('https://api.github.com/repos/' + repo + '/releases/latest', { headers: { Accept: 'application/vnd.github+json' } })
      .then(function (r) { if (!r.ok) throw new Error('http_' + r.status); return r.json(); })
      .then(function (j) {
        var m = /(\d+)\s*$/.exec(j.tag_name || ''), build = m ? +m[1] : 0;
        var asset = (j.assets || []).filter(function (a) { return /\.apk$/i.test(a.name); })[0];
        return { build: build, url: asset && asset.browser_download_url, size: asset && asset.size, name: j.name || j.tag_name };
      });
  }

  function show(info) {
    close();
    var mb = info.size ? ' (' + (info.size / 1048576).toFixed(0) + ' ميجا)' : '';
    var box = el('<div id="upd-box"><div class="upd-card"><div class="upd-ic">⬇️</div>' +
      '<h3>تحديث جديد متاح</h3><p>في نسخة أحدث من ورد' + mb + '. دوس «تحديث» وهيتنزل ويتثبّت فوق النسخة الحالية من غير ما تمسح حاجة.</p>' +
      '<div class="upd-bar" style="display:none"><i></i></div><div class="upd-pct"></div>' +
      '<div class="upd-acts"><button class="upd-go">تحديث</button><button class="upd-later">لاحقًا</button></div></div></div>');
    document.body.appendChild(box);
    box.querySelector('.upd-later').onclick = close;
    box.querySelector('.upd-go').onclick = function () { install(info, box); };
  }

  /* رسالة مفهومة لكل سبب فشل (الكود جاي من الجافا) */
  function explain(e) {
    var m = String((e && (e.message || e.errorMessage)) || e || '');
    if (m === 'apk_signature') return { t: 'النسخة الجديدة متوقّعة بمفتاح غير اللي متثبّتة عندك، فأندرويد بيرفض التحديث فوقها. الحل مرة واحدة بس: سجّل دخولك من «حسابي» الأول عشان بياناتك تتحفظ، وبعدين امسح ورد وثبّت النسخة الجديدة. بعدها كل التحديثات هتشتغل عادي.', final: true };
    if (m === 'apk_older') return { t: 'النسخة اللي على GitHub أقدم من المتثبّتة عندك، فمفيش تحديث.', final: true };
    if (m === 'apk_other_package') return { t: 'ملف التحديث لتطبيق تاني مش نور القرآن — راجع الـ Release على GitHub.', final: true };
    if (m === 'apk_corrupt' || m === 'short_read') return { t: 'ملف التحديث اتنزل ناقص أو تالف. جرّب تاني على نت أقوى.' };
    if (m === 'no_space') return { t: 'مساحة التخزين مش كفاية. فضّي مساحة (محتاج على الأقل ١ جيجا فاضية) وجرّب تاني.' };
    if (m === 'http_404') return { t: 'ملف التحديث مش موجود على GitHub. اتأكد إن الـ Release ظاهر وإن المستودع Public.' };
    if (/^http_(401|403)/.test(m)) return { t: 'GitHub رفض التنزيل (' + m + '). لو المستودع Private لازم يبقى Public عشان التحديث يشتغل.' };
    if (/^http_/.test(m)) return { t: 'السيرفر رد بخطأ (' + m + '). جرّب بعد شوية.' };
    return { t: 'تعذّر التنزيل — تأكد من الإنترنت وجرّب تاني.' + (m ? ' (' + m.slice(0, 60) + ')' : '') };
  }

  function install(info, box) {
    if (busy) return; busy = true;
    var bar = box.querySelector('.upd-bar'), fill = bar.firstChild, pct = box.querySelector('.upd-pct'), go = box.querySelector('.upd-go');
    var web = box.querySelector('.upd-web'); if (web) web.remove();
    bar.style.display = 'block'; fill.style.width = '0'; go.disabled = true; go.textContent = 'جارٍ التنزيل…'; pct.textContent = '';
    try { CAP.Tasneem.addListener('updateProgress', function (e) { if (e.percent >= 0) { fill.style.width = e.percent + '%'; pct.textContent = e.percent + '٪' + (e.percent >= 100 ? ' — جارٍ الفحص…' : ''); } }); } catch (x) {}
    CAP.Tasneem.installApk({ url: info.url }).then(function (r) {
      busy = false;
      if (r && r.needPermission) {
        go.disabled = false; go.textContent = 'تحديث'; bar.style.display = 'none';
        pct.textContent = 'اسمح لورد بتثبيت التطبيقات من الشاشة اللي فتحت، ارجع وادوس «تحديث» تاني.';
      } else { pct.textContent = 'اكتمل التنزيل — أكمل التثبيت من نافذة أندرويد.'; go.textContent = 'تثبيت'; go.disabled = false; go.onclick = function () { install(info, box); }; }
    }).catch(function (e) {
      busy = false; bar.style.display = 'none';
      var x = explain(e); pct.textContent = x.t;
      go.disabled = false;
      if (x.final) { go.textContent = 'إغلاق'; go.onclick = close; }
      else { go.textContent = 'إعادة المحاولة'; go.onclick = function () { install(info, box); }; }
      /* بديل: نزّل الـ APK من المتصفح وثبّته بإيدك */
      if (info.url && CAP.Tasneem.openExternal && !x.final) {
        var w = document.createElement('button'); w.className = 'upd-web'; w.textContent = 'تنزيل من المتصفح';
        w.onclick = function () { try { CAP.Tasneem.openExternal({ url: info.url }); } catch (z) {} };
        box.querySelector('.upd-acts').appendChild(w);
      }
    });
  }

  function check(manual) {
    if (window.WIRD_STORE) { if (manual) toast('التحديثات بتوصلك من متجر Google Play'); return; }   // نسخة المتجر: ممنوع التحديث خارج Google Play
    if (!window.WIRD_REPO) { if (manual) toast('رابط التحديث غير مضبوط في هذه النسخة'); return; }
    if (!native()) { if (manual) toast('التحديث التلقائي بيشتغل في تطبيق الأندرويد'); return; }
    latest().then(function (info) {
      try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {}
      if (info.build > (window.WIRD_BUILD || 0) && info.url) show(info);
      else if (manual) toast('أنت على آخر إصدار ✓');
    }).catch(function () { if (manual) toast('تعذّر فحص التحديثات — تأكد من الإنترنت'); });
  }

  function auto() {
    var last = 0; try { last = +localStorage.getItem(KEY) || 0; } catch (e) {}
    if (Date.now() - last > 20 * 60 * 1000) check(false);
  }
  window.WirdUpdater = { check: check };
  window.addEventListener('load', function () { setTimeout(auto, 4000); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(auto, 1500); });
})();
