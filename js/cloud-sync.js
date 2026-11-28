/* مزامنة سحابية بالإيميل (Firebase Auth + Firestore). الإعدادات في js/firebase-config.js */
(function (global) {
  'use strict';
  var app = null, auth = null, db = null, user = null, status = 'idle';
  var lastPushed = null, timer = null, started = false;

  function cfg() { return global.TASNEEM_FIREBASE || {}; }
  function ready() {
    var c = cfg();
    return !!(c.apiKey && c.projectId && global.firebase && global.firebase.auth && global.firebase.firestore);
  }
  function init() {
    if (app) return true;
    if (!ready()) return false;
    try {
      app = global.firebase.apps && global.firebase.apps.length ? global.firebase.app() : global.firebase.initializeApp(cfg());
      auth = global.firebase.auth();
      db = global.firebase.firestore();
      user = auth.currentUser;
      auth.onAuthStateChanged(function (u) { user = u; if (u) startAuto(); fire(); });
      return true;
    } catch (e) { app = null; return false; }
  }
  function need() { if (!init()) return Promise.reject(new Error('المزامنة غير مفعّلة — أضف إعدادات Firebase')); return Promise.resolve(); }
  function ref() { return db.collection('users').doc(user.uid); }
  function local() { return global.Store.exportAll(); }

  /* ---------- حماية البيانات: نسخة أمان محلية + دمج بدل الاستبدال + لقطات يومية على السيرفر ---------- */
  var BK_KEY = 'wird.pre-sync-backup.v1', lastRemoteTs = 0, lastPushedData = null, forceNext = false, lastPruneDay = '';
  var MAX_LEN = 950000;   // حد مستند Firestore ١ ميجا
  function safetyBackup(why) { try { localStorage.setItem(BK_KEY, JSON.stringify({ ts: Date.now(), why: why, data: local() })); } catch (e) {} }
  function isObj(x) { return x && typeof x === 'object' && !Array.isArray(x); }
  function prim(a) { return a.every(function (x) { return x === null || typeof x !== 'object'; }); }
  /* بيدمج بدون ما يمسح حاجة: أرقام = الأكبر، منطقي = أو، قوائم = اتحاد، كائنات = دمج متداخل، والباقي حسب pref */
  function mergeVal(r, l, pref) {
    if (r === undefined) return l;
    if (l === undefined) return r;
    if (isObj(r) && isObj(l)) { var o = {}, k; for (k in r) o[k] = mergeVal(r[k], l[k], pref); for (k in l) if (!(k in o)) o[k] = l[k]; return o; }
    if (Array.isArray(r) && Array.isArray(l)) {
      if (r.length === l.length && prim(r) && prim(l)) return r.map(function (x, i) { return mergeVal(x, l[i], pref); });
      var seen = {}, out = []; r.concat(l).forEach(function (x) { var s = JSON.stringify(x); if (!seen[s]) { seen[s] = 1; out.push(x); } }); return out;
    }
    if (typeof r === 'number' && typeof l === 'number') return Math.max(r, l);
    if (typeof r === 'boolean' && typeof l === 'boolean') return r || l;
    return pref === 'remote' ? r : l;
  }
  function mergeState(r, l, pref) {
    var out = {}, k;
    for (k in r) if (k !== 'settings') out[k] = mergeVal(r[k], l[k], pref);
    for (k in l) if (k !== 'settings' && !(k in out)) out[k] = l[k];
    /* الإعدادات مش بتتدمج بالأكبر/أو (عشان تغيير إعداد لقيمة أقل ميتراجعش)، الجانب المفضّل بيكسب */
    var rs = isObj(r.settings) ? r.settings : {}, ls = isObj(l.settings) ? l.settings : {};
    out.settings = pref === 'remote' ? Object.assign({}, ls, rs) : Object.assign({}, rs, ls);
    return out;
  }
  function mergeJSON(remoteStr, localStr, pref) {
    try {
      var r = JSON.parse(remoteStr), l = JSON.parse(localStr);
      if (!isObj(r) || !isObj(l)) return pref === 'remote' ? remoteStr : localStr;
      return JSON.stringify(mergeState(r, l, pref));
    } catch (e) { return pref === 'remote' ? remoteStr : localStr; }
  }
  function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function pruneHistory() {
    var today = dayKey(); if (lastPruneDay === today || !user) return; lastPruneDay = today;
    var old = new Date(); old.setDate(old.getDate() - 14);
    ref().collection('history').doc(dayKey(old)).delete().catch(function () {});
  }
  var AV_KEY = 'wird.avatar.v1', listeners = [];
  function getAvatar() { try { return localStorage.getItem(AV_KEY) || ''; } catch (e) { return ''; } }
  function setAvatarLocal(v) { try { if (v) localStorage.setItem(AV_KEY, v); else localStorage.removeItem(AV_KEY); } catch (e) {} }
  function fire() { listeners.forEach(function (f) { try { f(); } catch (e) {} }); }
  function msg(e) {
    var m = { 'auth/invalid-email': 'الإيميل غير صحيح', 'auth/user-not-found': 'الحساب غير موجود',
      'auth/wrong-password': 'كلمة السر غير صحيحة', 'auth/invalid-credential': 'الإيميل أو كلمة السر غير صحيحة',
      'auth/email-already-in-use': 'الإيميل مستخدم بالفعل', 'auth/weak-password': 'كلمة السر ضعيفة',
      'auth/network-request-failed': 'مفيش اتصال بالإنترنت', 'auth/too-many-requests': 'محاولات كتير، جرّب بعد شوية',
      'auth/requires-recent-login': 'اعمل تسجيل خروج وادخل تاني وبعدين جرّب',
      'auth/operation-not-allowed': 'تسجيل الدخول بالإيميل مش مفعّل في Firebase',
      'auth/missing-password': 'اكتب كلمة السر', 'auth/missing-email': 'اكتب الإيميل' };
    return new Error(m[e && e.code] || (e && e.message) || 'حصل خطأ');
  }

  function push() {
    if (!user) return Promise.resolve();
    var data = local(), av = getAvatar(), sig = data + '|' + av;
    if (sig === lastPushed) { status = 'synced'; return Promise.resolve(); }
    if (data.length > MAX_LEN) { status = 'error'; return Promise.reject(new Error('بياناتك كبيرة على المزامنة — اعمل نسخة احتياطية (ملف) وراجع الدعم')); }
    status = 'syncing';
    var r = ref(), hist = r.collection('history').doc(dayKey()), force = forceNext, mergedOut = null, prevTs = 0;
    return db.runTransaction(function (tx) {
      return Promise.all([tx.get(r), tx.get(hist)]).then(function (res) {
        var snap = res[0], hs = res[1], rd = snap.exists ? snap.data() : null, out = data, ts = Date.now();
        if (rd && rd.data) {
          prevTs = rd.updatedAt || 0;
          /* لقطة أول رفعة في اليوم = حالة السيرفر قبل أي تعديل النهارده (للاسترجاع) */
          if (!hs.exists && rd.data.length <= MAX_LEN) tx.set(hist, { data: rd.data, ts: ts, day: dayKey() });
          /* لو جهاز تاني كتب بعد آخر مرة شفناها: ندمج بدل ما نكتب فوقه */
          if (!force && (rd.updatedAt || 0) > lastRemoteTs && rd.data !== lastPushedData) { out = mergeJSON(rd.data, data, 'local'); mergedOut = out; }
        }
        if (out.length > MAX_LEN) throw new Error('بياناتك كبيرة على المزامنة');
        tx.set(r, { data: out, avatar: av, updatedAt: ts });
        return { out: out, ts: ts };
      });
    }).then(function (res) {
      forceNext = false; status = 'synced';
      if (mergedOut && mergedOut !== data) {
        if (local() === data) {                 // مفيش تعديل حصل أثناء العملية: نطبّق الدمج على الجهاز
          safetyBackup('before-conflict-merge');
          if (global.Store.importAll(mergedOut)) { lastRemoteTs = res.ts; lastPushedData = res.out; lastPushed = local() + '|' + av; fire(); pruneHistory(); return; }
        }
        lastRemoteTs = 0; lastPushedData = null; lastPushed = null;   // هنعيد الدمج في الدورة الجاية
        return;
      }
      lastRemoteTs = res.ts; lastPushedData = res.out; lastPushed = sig; pruneHistory();
    }).catch(function (e) { status = 'error'; throw e instanceof Error && !e.code ? e : msg(e); });
  }
  /* عند الدخول: لو فيه نسخة سحابية نستوردها، وإلا نرفع المحلي */
  function pullOrPush() {
    status = 'syncing';
    return ref().get().then(function (snap) {
      if (snap.exists && snap.data() && snap.data().data) {
        var remote = snap.data().data, rav = snap.data().avatar || '';
        lastRemoteTs = snap.data().updatedAt || 0; lastPushedData = remote;
        if (rav) setAvatarLocal(rav);
        var mine = local();
        if (remote !== mine) {
          /* دمج: بيانات السيرفر + أي حاجة على الجهاز (من غير ما نمسح أي حاجة من الطرفين) */
          var merged = mergeJSON(remote, mine, 'remote');
          safetyBackup('before-signin-merge');
          if (merged !== mine && global.Store.importAll(merged)) {
            lastPushed = null; lastRemoteTs = 0; lastPushedData = null;
            return push().then(function () { status = 'synced'; setTimeout(function () { location.reload(); }, 600); });
          }
        }
        lastPushed = remote + '|' + getAvatar(); status = 'synced'; fire();
        if (!rav && getAvatar()) { lastPushed = null; return push(); }
        return;
      }
      return push();
    }).catch(function (e) { status = 'error'; throw msg(e); });
  }
  function startAuto() {
    if (started) return; started = true;
    timer = setInterval(function () { push().catch(function () {}); }, 20000);
    document.addEventListener('visibilitychange', function () { if (document.hidden) push().catch(function () {}); });
  }

  global.CloudSync = {
    enabled: function () { return init(); },
    currentUser: function () { init(); return user || (auth && auth.currentUser) || null; },
    status: function () { return status; },
    signIn: function (email, pass) {
      return need().then(function () { return auth.signInWithEmailAndPassword(email, pass); })
        .then(function (r) { user = r.user; startAuto(); return pullOrPush(); })
        .catch(function (e) { throw e instanceof Error && !e.code ? e : msg(e); });
    },
    signUp: function (email, pass) {
      return need().then(function () { return auth.createUserWithEmailAndPassword(email, pass); })
        .then(function (r) { user = r.user; startAuto(); lastPushed = null; return push(); })
        .catch(function (e) { throw e instanceof Error && !e.code ? e : msg(e); });
    },
    resetPassword: function (email) {
      return need().then(function () { return auth.sendPasswordResetEmail(email); }).catch(function (e) { throw e instanceof Error && !e.code ? e : msg(e); });
    },
    signOut: function () {
      return need().then(function () { return auth.signOut(); }).then(function () { user = null; status = 'idle'; lastPushed = null; });
    },
    pushNow: function () { return need().then(function () { lastPushed = null; return push(); }); },
    /* لقطات السيرفر اليومية (آخر ١٤ يوم): حالة السيرفر قبل أول رفعة في اليوم */
    listHistory: function () {
      return need().then(function () { if (!user) throw new Error('سجّل الدخول الأول'); return ref().collection('history').get(); })
        .then(function (qs) { var l = []; qs.forEach(function (d) { var x = d.data(); l.push({ day: d.id, ts: x.ts || 0, size: (x.data || '').length }); }); l.sort(function (a, b) { return a.day < b.day ? 1 : -1; }); return l; })
        .catch(function (e) { throw e instanceof Error && !e.code ? e : msg(e); });
    },
    restoreHistory: function (day) {
      return need().then(function () { if (!user) throw new Error('سجّل الدخول الأول'); return ref().collection('history').doc(day).get(); })
        .then(function (d) {
          if (!d.exists || !d.data().data) throw new Error('النسخة دي مش موجودة');
          safetyBackup('before-history-restore');
          if (!global.Store.importAll(d.data().data)) throw new Error('النسخة تالفة');
          forceNext = true; lastPushed = null; return push();
        }).then(function () { setTimeout(function () { location.reload(); }, 700); })
        .catch(function (e) { throw e instanceof Error && !e.code ? e : msg(e); });
    },
    /* نسخة الأمان المحلية (قبل أي دمج/استبدال) */
    localBackupInfo: function () { try { var b = JSON.parse(localStorage.getItem(BK_KEY) || 'null'); return b ? { ts: b.ts, why: b.why, size: (b.data || '').length } : null; } catch (e) { return null; } },
    restoreLocalBackup: function () {
      var b = null; try { b = JSON.parse(localStorage.getItem(BK_KEY) || 'null'); } catch (e) {}
      if (!b || !b.data) return Promise.reject(new Error('مفيش نسخة أمان على الجهاز'));
      if (!global.Store.importAll(b.data)) return Promise.reject(new Error('نسخة الأمان تالفة'));
      forceNext = true; lastPushed = null;
      return (user ? push() : Promise.resolve()).then(function () { setTimeout(function () { location.reload(); }, 700); });
    },
    _merge: mergeJSON,
    /* تحميل البيانات من السيرفر واستبدال بيانات الجهاز بها */
    pullNow: function () {
      return need().then(function () {
        if (!user) throw new Error('سجّل الدخول الأول');
        return ref().get();
      }).then(function (snap) {
        if (!snap.exists || !snap.data() || !snap.data().data) throw new Error('مفيش بيانات محفوظة على السيرفر لسه');
        var d = snap.data();
        if (d.avatar) setAvatarLocal(d.avatar);
        safetyBackup('before-manual-pull');
        if (!global.Store.importAll(d.data)) throw new Error('بيانات السيرفر تالفة');
        lastRemoteTs = d.updatedAt || 0; lastPushedData = d.data;
        lastPushed = d.data + '|' + getAvatar(); status = 'synced';
        setTimeout(function () { location.reload(); }, 700);
      }).catch(function (e) { throw e instanceof Error && !e.code ? e : msg(e); });
    },
    /* تغيير الإيميل: بنطلب كلمة السر الحالية وبنبعت رابط تأكيد للإيميل الجديد */
    changeEmail: function (newEmail, pass) {
      return need().then(function () {
        if (!user) throw new Error('سجّل الدخول الأول');
        var cred = global.firebase.auth.EmailAuthProvider.credential(user.email, pass);
        return user.reauthenticateWithCredential(cred);
      }).then(function () { return user.verifyBeforeUpdateEmail(newEmail); })
        .catch(function (e) { throw e instanceof Error && !e.code ? e : msg(e); });
    },
    avatar: getAvatar,
    setAvatar: function (v) { setAvatarLocal(v); return user ? this.pushNow().catch(function () {}) : Promise.resolve(); },
    onChange: function (fn) { listeners.push(fn); init(); }
  };
})(window);
