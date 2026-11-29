/* =========================================================
   فحص التلاوة بالذكاء الاصطناعي — يعمل محليًا على الجهاز
   النموذج: FastConformer CTC (مشروع Tilawa v0.2.0) — fastconformer_full_mixed.onnx
   المدخل: صوت خام 16kHz mono Float32 (استخراج الخصائص جوه رسم ONNX) + length
   المخرج: logprobs [1, T, 1025] — greedy CTC (الفراغ = آخر رقم)
   الملفات بتتحط جوه الـ APK وقت البناء: models/ و vendor/ort/ (انظر .github/workflows/android.yml)
   هذا فحص «تطابق تلاوة مع الآية» وليس حكم تجويد.
   ========================================================= */
(function (global) {
  'use strict';

  var SR = 16000;
  var MODEL_URL = 'models/fastconformer_full_mixed.onnx';
  var VOCAB_URL = 'models/vocab.json';
  var ORT_DIR = 'vendor/ort/';
  var ORT_JS = ORT_DIR + 'ort.wasm.min.js';
  var ORT_MJS = ORT_DIR + 'ort-wasm-simd-threaded.mjs';
  var ORT_WASM = ORT_DIR + 'ort-wasm-simd-threaded.wasm';

  var session = null, vocab = null, loading = null;

  function abs(u) { return new URL(u, global.location.href).href; }
  function say(cb, m) { try { if (cb) cb(m); } catch (e) {} }
  function errText(e) { return String((e && (e.message || e.name)) || e); }

  /* ---------- هل الفحص متاح في هذه النسخة؟ (الملفات موجودة؟) ---------- */
  function available() {
    if (!global.navigator.mediaDevices || !global.navigator.mediaDevices.getUserMedia) return Promise.resolve({ ok: false, why: 'mic' });
    return Promise.all([MODEL_URL, VOCAB_URL, ORT_JS].map(function (u) {
      return fetch(abs(u), { method: 'GET', headers: { Range: 'bytes=0-0' } }).then(function (r) { return r.ok || r.status === 206; }).catch(function () { return false; });
    })).then(function (r) { return r[0] && r[1] && r[2] ? { ok: true } : { ok: false, why: 'files' }; });
  }

  /* ---------- تحميل ONNX Runtime Web ---------- */
  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = abs(src); s.onload = res; s.onerror = function () { rej(new Error('تعذّر تحميل ' + src)); };
      document.head.appendChild(s);
    });
  }
  function blobUrl(url, type) {
    return fetch(abs(url)).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url); return r.arrayBuffer(); })
      .then(function (b) { return URL.createObjectURL(new Blob([b], { type: type })); });
  }

  function normVocab(j) {
    if (Array.isArray(j)) return j.map(function (x) { return typeof x === 'string' ? x : ((x && (x.token || x.piece)) || ''); });
    if (j && j.vocab) return normVocab(j.vocab);
    var out = [];
    Object.keys(j || {}).forEach(function (k) {
      var v = j[k];
      if (typeof v === 'number') out[v] = k; else if (/^\d+$/.test(k)) out[+k] = v;
    });
    return out;
  }

  function ensureEngine(onStatus) {
    if (session && vocab) return Promise.resolve();
    if (loading) return loading;
    loading = (function () {
      say(onStatus, 'تحميل محرك ONNX…');
      var pOrt = global.ort ? Promise.resolve() : loadScript(ORT_JS);
      return pOrt.then(function () {
        if (!global.ort) throw new Error('ONNX Runtime لم يُحمَّل');
        say(onStatus, 'قراءة قاموس الرموز…');
        return fetch(abs(VOCAB_URL)).then(function (r) { if (!r.ok) throw new Error('vocab.json غير موجود (HTTP ' + r.status + ')'); return r.json(); });
      }).then(function (j) {
        vocab = normVocab(j);
        if (vocab.length < 100) throw new Error('قاموس الرموز غير صالح');
        say(onStatus, 'تحميل نموذج التلاوة (٨٨ ميجا)…');
        return fetch(abs(MODEL_URL)).then(function (r) { if (!r.ok) throw new Error('النموذج غير موجود داخل النسخة (HTTP ' + r.status + ')'); return r.arrayBuffer(); });
      }).then(function (buf) {
        var ort = global.ort;
        ort.env.logLevel = 'error';
        ort.env.wasm.numThreads = 1;
        ort.env.wasm.proxy = false;
        say(onStatus, 'تجهيز النموذج…');
        var bytes = new Uint8Array(buf);
        var opts = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
        // المحاولة 1: نمرّر ملفات ORT كـ blob بنوع MIME صريح (ما نعتمدش على نوع الملف من سيرفر التطبيق)
        return Promise.all([blobUrl(ORT_MJS, 'text/javascript'), blobUrl(ORT_WASM, 'application/wasm')]).then(function (u) {
          ort.env.wasm.wasmPaths = { mjs: u[0], wasm: u[1] };
          return ort.InferenceSession.create(bytes, opts);
        }).catch(function (e1) {
          // المحاولة 2: مسار المجلد المعتاد
          ort.env.wasm.wasmPaths = abs(ORT_DIR);
          return ort.InferenceSession.create(bytes, opts).catch(function (e2) {
            throw new Error(errText(e2) + ' | ' + errText(e1));
          });
        });
      }).then(function (s) { session = s; });
    })();
    loading.catch(function () { loading = null; });
    return loading;
  }

  /* ---------- التسجيل (16kHz mono) ---------- */
  function resample(x, from, to) {
    if (from === to) return x;
    var ratio = from / to, n = Math.floor(x.length / ratio), y = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var p = i * ratio, i0 = Math.floor(p), i1 = Math.min(i0 + 1, x.length - 1), f = p - i0;
      y[i] = x[i0] * (1 - f) + x[i1] * f;
    }
    return y;
  }
  /* ctl.stop = true ينهي التسجيل بدري. onTick(seconds) كل دفعة صوت. */
  function record(seconds, ctl, onTick) {
    return global.navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true } }).then(function (stream) {
      return new Promise(function (resolve, reject) {
        var AC = global.AudioContext || global.webkitAudioContext, ctx;
        try { ctx = new AC({ sampleRate: SR }); } catch (e) { ctx = new AC(); }
        var src = ctx.createMediaStreamSource(stream), proc = ctx.createScriptProcessor(4096, 1, 1), mute = ctx.createGain();
        var chunks = [], total = 0, max = Math.floor(seconds * ctx.sampleRate), done = false;
        mute.gain.value = 0;
        function finish() {
          if (done) return; done = true;
          try { proc.disconnect(); src.disconnect(); mute.disconnect(); } catch (e) {}
          stream.getTracks().forEach(function (t) { t.stop(); });
          var rate = ctx.sampleRate;
          try { ctx.close(); } catch (e) {}
          var all = new Float32Array(total), off = 0;
          chunks.forEach(function (c) { all.set(c, off); off += c.length; });
          resolve(resample(all, rate, SR));
        }
        proc.onaudioprocess = function (ev) {
          if (done) return;
          var d = ev.inputBuffer.getChannelData(0);
          chunks.push(new Float32Array(d)); total += d.length;
          try { if (onTick) onTick(total / ctx.sampleRate); } catch (e) {}
          if (total >= max || (ctl && ctl.stop)) finish();
        };
        try { src.connect(proc); proc.connect(mute); mute.connect(ctx.destination); }
        catch (e) { stream.getTracks().forEach(function (t) { t.stop(); }); reject(e); }
      });
    });
  }

  /* ---------- الاستدلال + فك CTC ---------- */
  function pickName(names, re, fallbackIdx) {
    for (var i = 0; i < names.length; i++) if (re.test(names[i])) return names[i];
    return names[fallbackIdx] || names[0];
  }
  function blankId(V) {
    for (var i = vocab.length - 1; i >= 0; i--) if (/^<(blk|blank|pad)>$/i.test(vocab[i] || '')) return i;
    return V - 1;
  }
  function transcribe(samples) {
    var ort = global.ort, n = samples.length;
    var inNames = session.inputNames, outNames = session.outputNames;
    var audioName = pickName(inNames, /audio|signal|wave|input/i, 0);
    var lenName = inNames.filter(function (x) { return /len/i.test(x); })[0];
    var feeds = {}; feeds[audioName] = new ort.Tensor('float32', samples, [1, n]);
    function run(lenTensor) {
      var f = Object.assign({}, feeds);
      if (lenName) f[lenName] = lenTensor;
      return session.run(f);
    }
    var lenP;
    try { lenP = run(new ort.Tensor('int64', BigInt64Array.from([BigInt(n)]), [1])); }
    catch (e) { lenP = run(new ort.Tensor('int32', Int32Array.from([n]), [1])); }
    return lenP.catch(function () { return run(new ort.Tensor('int32', Int32Array.from([n]), [1])); }).then(function (out) {
      var o = out[pickName(outNames, /logprob|logit|output/i, 0)];
      var dims = o.dims, data = o.data, T, V, transposed = false;
      if (dims.length === 3) {
        if (dims[1] === vocab.length || (dims[1] > dims[2] && dims[1] >= 500)) { V = dims[1]; T = dims[2]; transposed = true; }
        else { T = dims[1]; V = dims[2]; }
      } else if (dims.length === 2) { T = dims[0]; V = dims[1]; }
      else throw new Error('شكل المخرجات غير متوقع: [' + dims.join(',') + ']');
      var blank = blankId(V), prev = -1, ids = [];
      for (var t = 0; t < T; t++) {
        var best = 0, bv = -Infinity;
        for (var v = 0; v < V; v++) {
          var x = transposed ? data[v * T + t] : data[t * V + v];
          if (x > bv) { bv = x; best = v; }
        }
        if (best !== prev && best !== blank) ids.push(best);
        prev = best;
      }
      var text = ids.map(function (i) { return vocab[i] || ''; }).join('').replace(/\u2581/g, ' ').replace(/\s+/g, ' ').trim();
      return { text: text, frames: T };
    });
  }

  /* ---------- المقارنة مع الآية ---------- */
  function norm(s) {
    return String(s || '')
      .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200c\u200d]/g, '')
      .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
      .replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647')
      .replace(/\u0624/g, '\u0648').replace(/\u0626/g, '\u064A')
      .replace(/[^\u0621-\u064A\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function lev(a, b) {
    var m = a.length, n = b.length, p = [], i, j;
    if (!m) return n; if (!n) return m;
    for (j = 0; j <= n; j++) p[j] = j;
    for (i = 1; i <= m; i++) {
      var cur = [i];
      for (j = 1; j <= n; j++) cur[j] = Math.min(p[j] + 1, cur[j - 1] + 1, p[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
      p = cur;
    }
    return p[n];
  }
  function sim(a, b) { var L = Math.max(a.length, b.length); return L ? 1 - lev(a, b) / L : 1; }

  /* بيرجّع نسبة التطابق + حالة كل كلمة من الآية (ok / close / miss) */
  function compare(ayahText, heardText) {
    var orig = String(ayahText || '').split(/\s+/).filter(Boolean), exp = [], shown = [];
    orig.forEach(function (w) { var n = norm(w); if (n) { exp.push(n); shown.push(w); } });
    var heard = norm(heardText).split(' ').filter(Boolean);
    var pct = Math.round(sim(exp.join(' '), heard.join(' ')) * 100);
    // محاذاة على مستوى الكلمات
    var m = exp.length, n = heard.length, D = [], i, j;
    for (i = 0; i <= m; i++) { D[i] = []; for (j = 0; j <= n; j++) D[i][j] = (i === 0 ? j : (j === 0 ? i : 0)); }
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++)
      D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (1 - sim(exp[i - 1], heard[j - 1])));
    var status = new Array(m), heardIdx = new Array(m);
    i = m; j = n;
    while (i > 0) {
      if (j > 0 && Math.abs(D[i][j] - (D[i - 1][j - 1] + (1 - sim(exp[i - 1], heard[j - 1])))) < 1e-9) {
        var s = sim(exp[i - 1], heard[j - 1]);
        status[i - 1] = s >= 0.85 ? 'ok' : (s >= 0.6 ? 'close' : 'miss'); heardIdx[i - 1] = j - 1; i--; j--;
      } else if (Math.abs(D[i][j] - (D[i - 1][j] + 1)) < 1e-9) { status[i - 1] = 'miss'; i--; }
      else if (j > 0) { j--; }
      else { status[i - 1] = 'miss'; i--; }
    }
    return { percent: pct, words: shown.map(function (w, k) { return { w: w, s: status[k] || 'miss' }; }), heard: heard.join(' ') };
  }

  /* ---------- الواجهة البرمجية ---------- */
  function check(ayahText, opts) {
    opts = opts || {};
    var ctl = opts.ctl || {}, status = opts.onStatus;
    return ensureEngine(status).then(function () {
      say(status, 'سجّل الآن… اقرأ الآية بصوت واضح');
      return record(opts.seconds || 12, ctl, opts.onTick);
    }).then(function (samples) {
      var peak = 0, sum = 0;
      for (var i = 0; i < samples.length; i++) { var a = Math.abs(samples[i]); if (a > peak) peak = a; sum += samples[i] * samples[i]; }
      var rms = Math.sqrt(sum / Math.max(1, samples.length));
      if (samples.length < SR * 1.0) throw new Error('التسجيل قصير جدًا');
      if (rms < 0.002) throw new Error('الصوت ضعيف جدًا — قرّب الموبايل وكرر');
      say(status, 'جارٍ التحليل… (ممكن ياخد لحظات)');
      return new Promise(function (r) { setTimeout(r, 60); }).then(function () { return transcribe(samples); });
    }).then(function (t) {
      var c = compare(ayahText, t.text);
      c.rawHeard = t.text;
      return c;
    });
  }

  global.RecitationCheck = { available: available, check: check, compare: compare, norm: norm, _ensure: ensureEngine, _transcribe: transcribe };
})(window);
