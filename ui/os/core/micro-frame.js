// S88MicroFrame: the DSP-88's frame instructions in the core (docs/STELLATE88.md 49.6), the engine's MicroFrame.cpp
// line for line: spectra on a hop (FFT, IFFT and the bin instructions), convolution (CONV) and the factory's impulses.
// The same + - x / sqrt and floor in doubles in the same order (the sines and cosines a polynomial), so the same bits.
// S88Micro's verifier and machine call it for the instructions of version 3 (FFT .. CONV).
'use strict';
(function () {
  const NF = 8, NIR = 2, IR_SECS = 0.05, CONV_HEAD = 64, SIZES = [256, 512, 1024, 2048];
  const IMPULSE_NAMES = ['HOLLOW ROOM', 'SHEET', 'COIL', 'BOX 1X12', 'BOX 4X12'], IMPULSE_SECS = [0.9, 2.4, 2.0, 0.02, 0.03];
  const OPS = ['FFT', 'IFFT', 'FBAND', 'FCURVE', 'FFREEZE', 'FBLUR', 'FSHIFT', 'FMORPH', 'FKEEP', 'FROBOT', 'FVOCODE', 'CONV'];
  const isFrameOp = (/** @type {string} */ name) => OPS.includes(name);
  const f32 = Math.fround;
  const PI_2 = 1.5707963267948966, LOG2E = 1.4426950408889634, LOG2_10 = 3.321928094887362, TWO_PI = 6.283185307179586;
  /** @param {number} x @returns {[number, number]} */
  const sincosQ = x => {
    const x2 = x * x; let ts = x, tc = 1, ss = x, cc = 1;
    for (let k = 1; k <= 11; ++k) { ts = -ts * x2 / ((2 * k) * (2 * k + 1)); tc = -tc * x2 / ((2 * k - 1) * (2 * k)); ss += ts; cc += tc; }
    return [ss, cc];
  };
  /** sin and cos of a fraction of a turn @param {number} turns @returns {[number, number]} */
  const sincosT = turns => {
    turns -= Math.floor(turns);
    const q4 = turns * 4, qf = Math.floor(q4), q = qf & 3, [a, b] = sincosQ((q4 - qf) * PI_2);
    return q === 0 ? [a, b] : q === 1 ? [b, -a] : q === 2 ? [-a, -b] : [-b, a];
  };
  const sincos2pi = (/** @type {number} */ k, /** @type {number} */ n) => { let r = n > 0 ? k % n : 0; if (r < 0) r += n; return sincosT(n > 0 ? r / n : 0); };
  const P2 = /** @type {number[]} */ ([]); { let v = 1; for (let i = 0; i < 60; ++i) v *= 0.5; for (let i = 0; i <= 120; ++i) { P2.push(v); v *= 2; } }
  const exp2D = (/** @type {number} */ x) => {
    if (!(x >= -60)) x = -60;
    if (x > 60) x = 60;
    const n = Math.floor(x), y = (x - n - 0.5) * 0.6931471805599453;
    const e = 1 + y * (1 + y * (0.5 + y * (1.0 / 6 + y * (1.0 / 24 + y * (1.0 / 120 + y * (1.0 / 720 + y * (1.0 / 5040)))))));
    return e * 1.4142135623730951 * P2[n + 60];
  };
  const onePole = (/** @type {number} */ hz, /** @type {number} */ sr) => 1 - exp2D(-TWO_PI * hz / sr * LOG2E);
  const rng = (/** @type {number} */ seed) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s >>> 8) / (1 << 23) - 1; }; };
  /** @param {Float32Array} y */
  const normalise = y => { let e = 0; for (let i = 0; i < y.length; ++i) e += y[i] * y[i]; if (!(e > 0)) return y; const g = 1 / Math.sqrt(e); for (let i = 0; i < y.length; ++i) y[i] = f32(y[i] * g); return y; };

  /** a complex FFT of a power of two (no 1/n) @param {number} n */
  function makeFft(n) {
    let lg = 0; while ((1 << lg) < n) ++lg;
    const rev = new Int32Array(n), c = new Float64Array(n / 2), s = new Float64Array(n / 2);
    for (let i = 0; i < n; ++i) { let r = 0; for (let b = 0; b < lg; ++b) if (i & (1 << b)) r |= 1 << (lg - 1 - b); rev[i] = r; }
    for (let k = 0; k < n / 2; ++k) { const [sv, cv] = sincos2pi(k, n); s[k] = sv; c[k] = cv; }
    /** @param {Float64Array} re @param {Float64Array} im @param {boolean} inverse */
    const run = (re, im, inverse) => {
      for (let i = 0; i < n; ++i) { const j = rev[i]; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
      for (let i = 0; i + 1 < n; i += 2) { const tr = re[i + 1], ti = im[i + 1]; re[i + 1] = re[i] - tr; im[i + 1] = im[i] - ti; re[i] = re[i] + tr; im[i] = im[i] + ti; }
      const sg = inverse ? 1 : -1;
      for (let len = 4; len <= n; len <<= 1) {
        const half = len >> 1, step = n / len;
        for (let i = 0; i < n; i += len)
          for (let k = 0; k < half; ++k) {
            const wr = c[k * step], wi = sg * s[k * step], a = i + k, b = a + half;
            const tr = re[b] * wr - im[b] * wi, ti = re[b] * wi + im[b] * wr;
            re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] = re[a] + tr; im[a] = im[a] + ti;
          }
      }
    };
    return { n, run };
  }

  // ---------------------------------------------------------------- the factory's impulses, by technique
  const impulseIndex = (/** @type {string} */ name) => IMPULSE_NAMES.indexOf(String(name || '').replace(/^@/, ''));
  /** an impulse made: channel 0 left, 1 right, at sr, cut to maxSecs, its energy 1 @returns {Float32Array} */
  function factoryImpulse(/** @type {number} */ which, /** @type {number} */ channel, /** @type {number} */ sr, /** @type {number} */ maxSecs) {
    which = Math.max(0, Math.min(IMPULSE_NAMES.length - 1, which | 0));
    const secs = Math.min(IMPULSE_SECS[which], maxSecs), n = Math.floor(Math.max(1, Math.floor(secs * sr)));
    const y = new Float64Array(n), r = rng(0x1234 + which * 977 + channel * 7919), decayOf = (/** @type {number} */ rt60) => exp2D(-3 * LOG2_10 / (rt60 * sr));
    if (which === 0) {
      for (let i = 0; i < 14; ++i) { const at = (0.004 + 0.05 * (r() + 1) / 2) * sr, g = 0.8 * (1 - i / 14) * (r() < 0 ? -1 : 1), k = Math.floor(at); if (k < n) y[k] += g; }
      const dec = decayOf(0.65), start = 0.012 * sr, rise = 0.015 * sr; let env = 1, lp = 0;
      for (let i = 0; i < n; ++i) { env *= dec; if (i < start) continue; const up = i - start < rise ? (i - start) / rise : 1, a = 0.15 + 0.5 * i / n; lp += (r() - lp) * (1 - a); y[i] += lp * env * up * 0.35; }
    } else if (which === 1) {
      const dec = decayOf(2.2), rise = 0.002 * sr; let env = 1, lp = 0;
      for (let i = 0; i < n; ++i) { const a = 0.05 + 0.3 * i / n; env *= dec; lp += (r() - lp) * (1 - a); y[i] = lp * env * (i < rise ? i / rise : 1); }
    } else if (which === 2) {
      const per = (channel ? 0.041 : 0.036) * sr, dec = decayOf(1.8); let env = 1, sgn = 1;
      for (let i = 0; i < n; ++i) { env *= dec; if (Math.floor(i / per) !== Math.floor((i + 1) / per) || i === 0) { y[i] += sgn * env; sgn = -sgn; } y[i] += r() * env * 0.02; }
      const z = new Float64Array(30), x1 = new Float64Array(30);
      for (let i = 0; i < n; ++i) { let v = y[i]; for (let st = 0; st < 30; ++st) { const o = -0.55 * v + x1[st] + 0.55 * z[st]; x1[st] = v; z[st] = o; v = o; } y[i] = v; }
      const hc = onePole(150, sr), lc = onePole(4500, sr); let hl = 0, l = 0;
      for (let i = 0; i < n; ++i) { hl += (y[i] - hl) * hc; l += ((y[i] - hl) - l) * lc; y[i] = l; }
    } else {
      const rs = which === 3 ? [[95, 0.004, 0.6], [1800, 0.0008, 0.5], [2900, 0.0006, 0.45], [4200, 0.0003, 0.25]] : [[80, 0.006, 0.7], [650, 0.0015, 0.3], [2200, 0.0007, 0.4], [3300, 0.0005, 0.3]];
      y[0] += 0.3;
      for (const [hz, tau, amp] of rs) {
        const [s, c] = sincosT(hz / sr), d = exp2D(-LOG2E / (tau * sr)), tw = 1 + 0.03 * r() * channel;
        let zr = 0, zi = amp * tw;
        for (let i = 0; i < n; ++i) { y[i] += zi; const nr = (zr * c - zi * s) * d, ni = (zr * s + zi * c) * d; zr = nr; zi = ni; }
      }
      const lc = onePole(which === 3 ? 5000 : 3800, sr), hc = onePole(70, sr); let a = 0, b = 0, c = 0, h = 0;
      for (let i = 0; i < n; ++i) { h += (y[i] - h) * hc; a += ((y[i] - h) - a) * lc; b += (a - b) * lc; c += (b - c) * lc; y[i] = c; }
      if (which === 4) { const dl = Math.floor(0.00035 * sr); for (let i = n - 1; i >= dl; --i) y[i] += 0.6 * y[i - dl]; }
    }
    return normalise(Float32Array.from(y));
  }
  /** a sample (at its rate) as an impulse at sr: resampled, cut to maxSecs, its energy 1 @param {ArrayLike<number>} x */
  function sampleImpulse(x, /** @type {number} */ rate, /** @type {number} */ sr, /** @type {number} */ maxSecs) {
    const n = x ? x.length : 0; if (!n || !(rate > 0) || !(sr > 0)) return new Float32Array(1);
    const len = Math.max(1, Math.min(Math.floor(n * sr / rate), Math.floor(maxSecs * sr))), out = new Float32Array(len), step = rate / sr;
    for (let i = 0; i < len; ++i) { const p = i * step, f = Math.floor(p), a = f < n ? f32(x[f]) : 0, b = f + 1 < n ? f32(x[f + 1]) : 0; out[i] = f32(a + (b - a) * (p - f)); }
    return normalise(out);
  }

  // ---------------------------------------------------------------- the convolver (MicroFrame.cpp Convolver)
  /** @param {Float32Array[]} ir @param {number} channels @param {number[]} sizes @param {number[]} until */
  function makeConvolver(ir, channels, sizes, until) {
    const ch = Math.max(1, channels), irCh = Math.max(1, ir.length), len = ir.length ? ir[0].length : 0;
    const head = new Float64Array(irCh * CONV_HEAD), hist = new Float64Array(ch * 2 * CONV_HEAD);
    for (let c = 0; c < irCh; ++c) for (let j = 0; j < CONV_HEAD && j < ir[c].length; ++j) head[c * CONV_HEAD + j] = ir[c][j];
    /** @type {any[]} */ const lv = []; let start = CONV_HEAD, need = 0;
    for (let i = 0; i < sizes.length && start < len; ++i) {
      const P = sizes[i], end = i + 1 < sizes.length ? Math.min(until[i], len) : len; if (end <= start) continue;
      const K = Math.floor((end - start + P - 1) / P), nb = P + 1, fft = makeFft(2 * P);
      const L = { P, O: start, K, fft, H: new Float64Array(irCh * K * nb * 2), X: new Float64Array(ch * K * nb * 2), in: new Float64Array(ch * 2 * P),
        wr: new Float64Array(2 * P), wi: new Float64Array(2 * P), ar: new Float64Array(nb), ai: new Float64Array(nb), br: new Float64Array(nb), bi: new Float64Array(nb), gain: new Float64Array(K).fill(1), at: 0, fill: 0 };
      for (let c = 0; c < irCh; ++c) for (let k = 0; k < K; ++k) {
        L.wr.fill(0); L.wi.fill(0);
        for (let j = 0; j < P; ++j) { const at = start + k * P + j; if (at < end) L.wr[j] = ir[c][at]; }
        fft.run(L.wr, L.wi, false);
        const o = ((c * K + k) * nb) * 2; for (let b = 0; b < nb; ++b) { L.H[o + 2 * b] = L.wr[b]; L.H[o + 2 * b + 1] = L.wi[b]; }
      }
      need = Math.max(need, start + 2 * P); lv.push(L); start = end;
    }
    let R = 1; while (R < Math.max(need, 64)) R <<= 1;
    const ring = new Float64Array(ch * R);
    let hp = 0, t = 0;
    const reset = () => { hist.fill(0); ring.fill(0); for (const L of lv) { L.X.fill(0); L.in.fill(0); L.at = 0; L.fill = 0; } hp = 0; t = 0; };
    /** one sample of each channel in, one out @param {number[]} x @param {number[]} y */
    const tick = (x, y) => {
      hp = (hp + CONV_HEAD - 1) & (CONV_HEAD - 1);
      const rt = t & (R - 1);
      for (let c = 0; c < ch; ++c) {
        const hs = c * 2 * CONV_HEAD; hist[hs + hp] = x[c]; hist[hs + hp + CONV_HEAD] = x[c];
        const h = (irCh === 1 ? 0 : c) * CONV_HEAD, w = hs + hp;
        let a0 = 0, a1 = 0, a2 = 0, a3 = 0;
        for (let j = 0; j < CONV_HEAD; j += 4) { a0 += head[h + j] * hist[w + j]; a1 += head[h + j + 1] * hist[w + j + 1]; a2 += head[h + j + 2] * hist[w + j + 2]; a3 += head[h + j + 3] * hist[w + j + 3]; }
        y[c] = (a0 + a1) + (a2 + a3) + ring[c * R + rt]; ring[c * R + rt] = 0;
      }
      for (const L of lv) {
        const P = L.P, nb = P + 1, M = 2 * P;
        for (let c = 0; c < ch; ++c) L.in[c * M + P + L.fill] = x[c];
        if (++L.fill < P) continue;
        L.fill = 0;
        const blockStart = t + 1 - P;
        for (let j = 0; j < M; ++j) { L.wr[j] = L.in[j]; L.wi[j] = ch > 1 ? L.in[M + j] : 0; }
        L.fft.run(L.wr, L.wi, false);
        for (let c = 0; c < ch; ++c) {
          const xs = ((c * L.K + L.at) * nb) * 2;
          for (let k = 0; k < nb; ++k) {
            const mk = k === 0 ? 0 : M - k, zr = L.wr[k], zi = L.wi[k], mr = L.wr[mk], mi = L.wi[mk];
            if (ch === 1) { L.X[xs + 2 * k] = zr; L.X[xs + 2 * k + 1] = zi; }
            else if (c === 0) { L.X[xs + 2 * k] = (zr + mr) * 0.5; L.X[xs + 2 * k + 1] = (zi - mi) * 0.5; }
            else { L.X[xs + 2 * k] = (zi + mi) * 0.5; L.X[xs + 2 * k + 1] = (mr - zr) * 0.5; }
          }
        }
        for (let c = 0; c < ch; ++c) for (let j = 0; j < P; ++j) L.in[c * M + j] = L.in[c * M + j + P];
        for (let c = 0; c < ch; ++c) {
          const ar = c === 0 ? L.ar : L.br, ai = c === 0 ? L.ai : L.bi, hc = irCh === 1 ? 0 : c;
          ar.fill(0); ai.fill(0);
          for (let k = 0; k < L.K; ++k) {
            let slot = L.at - k; if (slot < 0) slot += L.K;
            const xk = ((c * L.K + slot) * nb) * 2, hk = ((hc * L.K + k) * nb) * 2, X = L.X, H = L.H, g = L.gain[k];
            for (let b = 0; b < nb; ++b) {
              const pr = X[xk + 2 * b] * H[hk + 2 * b] - X[xk + 2 * b + 1] * H[hk + 2 * b + 1], pi = X[xk + 2 * b] * H[hk + 2 * b + 1] + X[xk + 2 * b + 1] * H[hk + 2 * b];
              ar[b] += pr * g; ai[b] += pi * g;
            }
          }
        }
        const lr = L.ar, li = L.ai, rr = L.br, ri = L.bi;
        for (let k = 0; k < nb; ++k) { L.wr[k] = ch > 1 ? lr[k] - ri[k] : lr[k]; L.wi[k] = ch > 1 ? li[k] + rr[k] : li[k]; }
        for (let k = 1; k < P; ++k) { L.wr[M - k] = ch > 1 ? lr[k] + ri[k] : lr[k]; L.wi[M - k] = ch > 1 ? rr[k] - li[k] : -li[k]; }
        L.fft.run(L.wr, L.wi, true);
        const sc = 1.0 / M;
        for (let c = 0; c < ch; ++c) { const v = c === 0 ? L.wr : L.wi; for (let j = 0; j < P; ++j) ring[c * R + ((blockStart + L.O + j) & (R - 1))] += v[P + j] * sc; }
        L.at = L.at + 1 === L.K ? 0 : L.at + 1;
      }
      ++t;
    };
    /** each partition's gain: e^(-perSample x its start) @param {number} perSample */
    const setDecay = perSample => { for (const L of lv) for (let k = 0; k < L.K; ++k) L.gain[k] = perSample > 0 ? exp2D(-perSample * (L.O + k * L.P) * LOG2E) : 1; };
    return { tick, reset, setDecay, length: len };
  }

  // ---------------------------------------------------------------- the verifier's (S88Micro.verify calls these)
  const sizeIndex = (/** @type {number} */ n) => SIZES.indexOf(n);
  /** @param {any} p @returns {string} "" if its declarations are fine */
  function verifyFrames(p) {
    const fr = p.frames || [], irs = p.irs || [];
    if (fr.length > NF) return S88L10n.t('ui-micro-frame-too-many-spectra-reason');
    for (const n of fr) if (sizeIndex(n) < 0) return S88L10n.t('ui-micro-frame-a-spectrum-of-256-512-1024-reason');
    if (irs.length > NIR) return S88L10n.t('ui-micro-frame-too-many-impulses-reason');
    for (const m of irs) {
      const nm = String((m || [])[0] || ''), secs = (m || [])[1] == null ? IR_SECS : +m[1];
      if (!nm || nm.length > 40) return S88L10n.t('ui-micro-frame-an-impulse-s-name-reason');
      if (!Number.isFinite(secs) || secs <= 0 || secs > IR_SECS + 1e-9) return S88L10n.t('ui-micro-frame-an-impulse-of-50-ms-at-reason');
    }
    return '';
  }
  // the prices (MicroFrame.cpp FRAME_PRICE, convPrice): cycles a sample at 256, 512, 1024, 2048
  const PRICE = /** @type {Record<string, number[]>} */ ({ FFT: [80, 86, 96, 108], IFFT: [104, 110, 118, 132], FBAND: [4, 4, 4, 4], FCURVE: [26, 26, 26, 26], FFREEZE: [16, 16, 16, 16], FBLUR: [12, 12, 12, 12],
    FSHIFT: [8, 8, 8, 8], FMORPH: [56, 56, 56, 56], FKEEP: [62, 62, 62, 62], FROBOT: [24, 24, 24, 24], FVOCODE: [20, 20, 20, 20] });
  const convPrice = (/** @type {number} */ secs) => { const len = Math.floor(secs * 48000), K = len > CONV_HEAD ? Math.floor((len - CONV_HEAD + CONV_HEAD - 1) / CONV_HEAD) : 0; return 40 + (K > 0 ? 70 + 3 * K : 0); };
  const writesFrame = (/** @type {string} */ op) => op === 'FFT' || (op !== 'IFFT' && op !== 'CONV' && isFrameOp(op));
  /** an instruction's checks and price: { cost } or { error } @param {any} p @param {[string, number, number, number, number, number][]} code its code, each [name, d, a, b, imm, f] @param {number} at */
  function frameCost(p, code, at) {
    const [op, d, a, , imm, f] = code[at], fr = p.frames || [];
    if (f) return { error: S88L10n.t('ui-micro-frame-a-flag-error') };
    if (op === 'CONV') { const ir = (p.irs || [])[imm]; return ir ? { cost: convPrice(ir[1] == null ? IR_SECS : +ir[1]) } : { error: S88L10n.t('ui-micro-frame-no-such-impulse-error') }; }
    const madeBefore = (/** @type {number} */ x) => code.slice(0, at).some(c => writesFrame(c[0]) && c[1] === x);
    const reads = op === 'FFT' ? [] : [a];
    if (op === 'FMORPH' || op === 'FVOCODE') { if (!(imm < fr.length)) return { error: S88L10n.t('ui-micro-frame-no-such-spectrum-error') }; reads.push(imm); }
    for (const x of reads) if (!madeBefore(x)) return { error: S88L10n.t('ui-micro-frame-a-spectrum-read-before-it-is-error') };
    if (writesFrame(op) && code.some((c, i) => i !== at && writesFrame(c[0]) && c[1] === d)) return { error: S88L10n.t('ui-micro-frame-a-spectrum-made-twice-error') };
    if (op === 'IFFT' && code.some((c, i) => i !== at && c[0] === 'IFFT' && c[2] === a)) return { error: S88L10n.t('ui-micro-frame-a-spectrum-heard-twice-error') };
    const size = fr[op === 'FFT' ? d : a];
    if (op !== 'FFT' && op !== 'IFFT' && fr[d] !== size) return { error: S88L10n.t('ui-micro-frame-spectra-of-two-sizes-error') };
    for (const x of reads) if (fr[x] !== size) return { error: S88L10n.t('ui-micro-frame-spectra-of-two-sizes-error') };
    return { cost: PRICE[op][sizeIndex(size)] };
  }
  /** the samples a program delays the track: its IFFTs' frames @param {any} p @param {[string, number, number][]} code */
  const frameLatency = (p, code) => code.reduce((n, c) => c[0] === 'IFFT' ? Math.max(n, (p.frames || [])[c[2]] || 0) : n, 0);

  // ---------------------------------------------------------------- the machine's (S88Micro.machine calls these)
  /**
   * a program's frames and convolutions at a rate; impulse(name): a sample's { data, rate } for a name not the factory's
   * (none: silence) @param {any} p @param {[string, number, number, number, number, number][]} code @param {number} sr
   * @param {(name: string) => ({ data: ArrayLike<number>, rate: number } | null | undefined)} [impulse]
   */
  function makeFrames(p, code, sr, impulse) {
    const fr = p.frames || [];
    if (!fr.length && !code.some(c => c[0] === 'CONV')) return null;
    const F = fr.map((/** @type {number} */ n) => ({ N: n, bins: n / 2 + 1, re: new Float64Array(n / 2 + 1), im: new Float64Array(n / 2 + 1), st: [0, 1, 2, 3, 4].map(() => new Float64Array(n / 2 + 1)),
      ring: new Float64Array(n), ola: new Float64Array(2 * n), cnt: 0, T: 0, oPos: 0, rp: 0, fresh: false, sv: [0, 0x2545F491] }));
    const most = fr.reduce((/** @type {number} */ m, /** @type {number} */ n) => Math.max(m, n), 0);
    /** @type {any[]} */ const ffts = [], win = /** @type {Float64Array[]} */ ([]);
    SIZES.forEach((n, i) => { if (!fr.includes(n)) return; ffts[i] = makeFft(n); const w = new Float64Array(n); for (let j = 0; j < n; ++j) w[j] = 0.5 - 0.5 * sincos2pi(j, n)[1]; win[i] = w; });
    const imp = (p.irs || []).map((/** @type {[string, number]} */ m) => {
      const name = String(m[0]), secs = m[1] == null ? IR_SECS : +m[1], k = impulseIndex(name);
      if (k >= 0 && name[0] === '@') return factoryImpulse(k, 0, sr, secs);
      const s = impulse ? impulse(name) : null;
      return s && s.data && s.data.length ? sampleImpulse(s.data, s.rate, sr, secs) : new Float32Array(1);
    });
    const conv = code.map(c => c[0] === 'CONV' ? makeConvolver([imp[c[4]]], 1, [CONV_HEAD], [1 << 30]) : null);
    const fm = { F, ffts, win, conv, imp, wr: new Float64Array(most), wi: new Float64Array(most), s1: new Float64Array(most / 2 + 2), s2: new Float64Array(most / 2 + 2) };
    reset(fm);
    return fm;
  }
  /** @param {any} fm */
  function reset(fm) {
    for (const F of fm.F) { F.re.fill(0); F.im.fill(0); for (const s of F.st) s.fill(0); F.st[1].fill(1); F.st[3].fill(1); F.ring.fill(0); F.ola.fill(0);
      F.cnt = 0; F.T = 0; F.oPos = 0; F.rp = 0; F.fresh = false; F.sv[0] = 0; F.sv[1] = 0x2545F491; }
    for (const c of fm.conv) if (c) c.reset();
  }
  /** a chunk begins @param {any} fm */
  const chunk = fm => { for (const F of fm.F) F.fresh = false; };
  const mag = (/** @type {number} */ r, /** @type {number} */ i) => Math.sqrt(r * r + i * i);
  /**
   * one frame instruction over a chunk of m (B its block registers, K its scalars)
   * @param {any} fm @param {number} at @param {string} op @param {number} di @param {number} ai @param {number} bi @param {number} imm @param {Float64Array[]} B @param {Float64Array} K @param {number} m
   */
  function run(fm, at, op, di, ai, bi, imm, B, K, m) {
    if (op === 'CONV') {
      const c = fm.conv[at], d = B[di], a = B[ai]; if (!c) { for (let i = 0; i < m; ++i) d[i] = 0; return; }
      const x = [0], y = [0]; for (let i = 0; i < m; ++i) { x[0] = a[i]; c.tick(x, y); d[i] = y[0]; } return;
    }
    if (op === 'FFT') {
      const F = fm.F[di], N = F.N, H = N / 4, si = sizeIndex(N), a = B[ai], w = fm.win[si], wr = fm.wr, wi = fm.wi;
      F.fresh = false;
      for (let i = 0; i < m; ++i) {
        F.ring[F.rp] = a[i]; F.rp = (F.rp + 1) & (N - 1);
        if (++F.cnt % H !== 0) continue;
        for (let j = 0; j < N; ++j) { wr[j] = F.ring[(F.rp + j) & (N - 1)] * w[j]; wi[j] = 0; }
        fm.ffts[si].run(wr, wi, false);
        for (let k = 0; k < F.bins; ++k) { F.re[k] = wr[k]; F.im[k] = wi[k]; }
        F.fresh = true; F.T = F.cnt;
      }
      return;
    }
    if (op === 'IFFT') {
      const F = fm.F[ai], N = F.N, si = sizeIndex(N), M = 2 * N, wr = fm.wr, wi = fm.wi;
      if (F.fresh) {
        for (let k = 0; k < F.bins; ++k) { wr[k] = F.re[k]; wi[k] = F.im[k]; }
        for (let k = 1; k < N / 2; ++k) { wr[N - k] = F.re[k]; wi[N - k] = -F.im[k]; }
        fm.ffts[si].run(wr, wi, true);
        const g = 1.0 / (1.5 * N), w = fm.win[si];
        for (let j = 0; j < N; ++j) F.ola[(F.T + N + j) % M] += wr[j] * w[j] * g;
      }
      const d = B[di];
      for (let i = 0; i < m; ++i) { const x = (F.oPos + N) % M; d[i] = F.ola[x]; F.ola[x] = 0; ++F.oPos; }
      return;
    }
    const A = fm.F[ai], D = fm.F[di];
    D.fresh = A.fresh; D.T = A.T;
    if (!A.fresh) return;
    const nb = A.bins, ar = A.re, aim = A.im, dr = D.re, dim = D.im;
    switch (op) {
      case 'FBAND': { const lo = K[bi], hi = K[bi + 1], gin = K[bi + 2], gout = K[bi + 3], hzBin = K[4] / A.N;
        for (let k = 0; k < nb; ++k) { const hz = k * hzBin, g = hz >= lo && hz <= hi ? gin : gout; dr[k] = ar[k] * g; dim[k] = aim[k] * g; } break; }
      case 'FCURVE': { const c = B[bi], top = m - 1;
        for (let k = 0; k < nb; ++k) { const pos = Math.sqrt(Math.sqrt(k / (nb - 1))) * top, fl = Math.floor(pos), j = fl, v0 = c[j], v1 = j + 1 < m ? c[j + 1] : c[j];
          let g = v0 + (v1 - v0) * (pos - fl); g = !(g >= 0) ? 0 : g > 16 ? 16 : g; dr[k] = ar[k] * g; dim[k] = aim[k] * g; } break; }
      case 'FFREEZE': { const hold = K[bi] > 0.5, [sm, ur, ui, rr, ri] = D.st;
        for (let k = 0; k < nb; ++k) {
          if (!hold) { const xr = ar[k], xi = aim[k], mg = mag(xr, xi), nr = mg > 1e-12 ? xr / mg : 1, ni = mg > 1e-12 ? xi / mg : 0;
            rr[k] = nr * ur[k] + ni * ui[k]; ri[k] = ni * ur[k] - nr * ui[k]; sm[k] = mg; ur[k] = nr; ui[k] = ni; dr[k] = xr; dim[k] = xi; }
          else { let nr = ur[k] * rr[k] - ui[k] * ri[k], ni = ur[k] * ri[k] + ui[k] * rr[k]; const n = mag(nr, ni);
            if (n > 1e-12) { nr /= n; ni /= n; } else { nr = 1; ni = 0; } ur[k] = nr; ui[k] = ni; dr[k] = sm[k] * nr; dim[k] = sm[k] * ni; }
        } break; }
      case 'FBLUR': { let c = K[bi]; c = !(c >= 0) ? 0 : c > 0.999 ? 0.999 : c; const sm = D.st[0];
        for (let k = 0; k < nb; ++k) { const xr = ar[k], xi = aim[k], mg = mag(xr, xi); sm[k] = sm[k] * c + mg * (1 - c);
          if (mg > 1e-12) { const g = sm[k] / mg; dr[k] = xr * g; dim[k] = xi * g; } else { dr[k] = sm[k]; dim[k] = 0; } } break; }
      case 'FSHIFT': { let sv = Math.floor(K[bi] + 0.5); sv = !(sv >= -(nb - 1)) ? -(nb - 1) : sv > nb - 1 ? nb - 1 : sv;
        const s = sv, q = (((s * D.sv[0]) % 4) + 4) % 4, s1 = fm.s1, s2 = fm.s2;
        for (let k = 0; k < nb; ++k) { s1[k] = ar[k]; s2[k] = aim[k]; }
        for (let k = 0; k < nb; ++k) { const j = k - s; let r = 0, i = 0; if (j >= 0 && j < nb) { r = s1[j]; i = s2[j]; }
          if (q === 0) { dr[k] = r; dim[k] = i; } else if (q === 1) { dr[k] = -i; dim[k] = r; } else if (q === 2) { dr[k] = -r; dim[k] = -i; } else { dr[k] = i; dim[k] = -r; } }
        D.sv[0] = (D.sv[0] + 1) % 4; break; }
      case 'FMORPH': { const Bf = fm.F[imm]; let mx = K[bi], px = K[bi + 1]; mx = !(mx >= 0) ? 0 : mx > 1 ? 1 : mx; px = !(px >= 0) ? 0 : px > 1 ? 1 : px;
        for (let k = 0; k < nb; ++k) {
          const xr = ar[k], xi = aim[k], yr = Bf.re[k], yi = Bf.im[k], ma = mag(xr, xi), mb = mag(yr, yi), mg = ma + (mb - ma) * mx;
          const uar = ma > 1e-12 ? xr / ma : 1, uai = ma > 1e-12 ? xi / ma : 0, ubr = mb > 1e-12 ? yr / mb : 1, ubi = mb > 1e-12 ? yi / mb : 0;
          let ur = uar + (ubr - uar) * px, ui = uai + (ubi - uai) * px; const n = mag(ur, ui);
          if (n > 1e-12) { ur /= n; ui /= n; } else if (px < 0.5) { ur = uar; ui = uai; } else { ur = ubr; ui = ubi; }
          dr[k] = mg * ur; dim[k] = mg * ui;
        } break; }
      case 'FKEEP': { let nv = Math.floor(K[bi] + 0.5); nv = !(nv >= 0) ? 0 : nv > nb ? nb : nv; const n = nv, m2 = fm.s1;
        for (let k = 0; k < nb; ++k) m2[k] = ar[k] * ar[k] + aim[k] * aim[k];
        if (n >= nb) { for (let k = 0; k < nb; ++k) { dr[k] = ar[k]; dim[k] = aim[k]; } break; }
        if (n <= 0) { dr.fill(0); dim.fill(0); break; }
        const thr = Array.from(m2.subarray(0, nb)).sort((x, y) => y - x)[n - 1];
        let kept = 0; for (let k = 0; k < nb; ++k) if (m2[k] > thr) ++kept;
        let ties = n - kept;
        for (let k = 0; k < nb; ++k) { const keep = m2[k] > thr || (m2[k] === thr && ties-- > 0); dr[k] = keep ? ar[k] : 0; dim[k] = keep ? aim[k] : 0; }
        break; }
      case 'FROBOT': {
        if (imm === 0) { for (let k = 0; k < nb; ++k) { dr[k] = mag(ar[k], aim[k]); dim[k] = 0; } break; }
        let s = D.sv[1] >>> 0;
        for (let k = 0; k < nb; ++k) { const mg = mag(ar[k], aim[k]);
          s = (Math.imul(s, 1664525) + 1013904223) >>> 0; const x = (s >>> 8) / (1 << 23) - 1;
          s = (Math.imul(s, 1664525) + 1013904223) >>> 0; const y = (s >>> 8) / (1 << 23) - 1;
          const r = mag(x, y); if (r > 1e-9) { dr[k] = mg * x / r; dim[k] = mg * y / r; } else { dr[k] = mg; dim[k] = 0; } }
        D.sv[1] = s; break; }
      case 'FVOCODE': { const Mf = fm.F[imm]; let wv = Math.floor(K[bi] + 0.5); wv = !(wv >= 1) ? 1 : wv > 64 ? 64 : wv; const w = wv, pa = fm.s1, pb = fm.s2;
        pa[0] = 0; pb[0] = 0;
        for (let k = 0; k < nb; ++k) { pa[k + 1] = pa[k] + mag(ar[k], aim[k]); pb[k + 1] = pb[k] + mag(Mf.re[k], Mf.im[k]); }
        for (let k = 0; k < nb; ++k) { const lo = Math.max(0, k - w), hi = Math.min(nb, k + w + 1), sa = pa[hi] - pa[lo], sb = pb[hi] - pb[lo]; let g = sb / (sa + 1e-6); if (g > 1000) g = 1000; dr[k] = ar[k] * g; dim[k] = aim[k] * g; }
        break; }
      default: break;
    }
  }

  window.S88MicroFrame = { NF, NIR, IR_SECS, CONV_HEAD, SIZES, OPS, IMPULSE_NAMES, IMPULSE_SECS, isFrameOp, impulseIndex, factoryImpulse, sampleImpulse, sincos2pi, makeFft, makeConvolver,
    verifyFrames, frameCost, frameLatency, convPrice, makeFrames, reset, chunk, run };
})();
