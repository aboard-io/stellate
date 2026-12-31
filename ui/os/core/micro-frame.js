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
  /** @type {number[]} */ const P2 = []; { let v = 1; for (let i = 0; i < 60; ++i) v *= 0.5; for (let i = 0; i <= 120; ++i) { P2.push(v); v *= 2; } }
  const exp2D = (/** @type {number} */ x) => {
    if (!(x >= -60)) x = -60;
    if (x > 60) x = 60;
    const n = Math.floor(x), y = (x - n - 0.5) * 0.6931471805599453;
    const e = 1 + y * (1 + y * (0.5 + y * (1.0 / 6 + y * (1.0 / 24 + y * (1.0 / 120 + y * (1.0 / 720 + y * (1.0 / 5040)))))));
    return e * 1.4142135623730951 * Number(P2[n + 60]);
  };
  const onePole = (/** @type {number} */ hz, /** @type {number} */ sr) => 1 - exp2D(-TWO_PI * hz / sr * LOG2E);
  const rng = (/** @type {number} */ seed) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s >>> 8) / (1 << 23) - 1; }; };
  /** @param {Float32Array} y */
  const normalise = y => { let e = 0; for (let i = 0; i < y.length; ++i) { const v = Number(y[i]); e += v * v; } if (!(e > 0)) return y; const k = 1 / Math.sqrt(e); for (let i = 0; i < y.length; ++i) y[i] = f32(Number(y[i]) * k); return y; };

  /** a complex FFT of a power of two (no 1/n) @param {number} n @returns {MicroFft} */
  function makeFft(n) {
    let lg = 0; while ((1 << lg) < n) ++lg;
    const rev = new Int32Array(n), c = new Float64Array(n / 2), s = new Float64Array(n / 2);
    for (let i = 0; i < n; ++i) { let r = 0; for (let b = 0; b < lg; ++b) if (i & (1 << b)) r |= 1 << (lg - 1 - b); rev[i] = r; }
    for (let k = 0; k < n / 2; ++k) { const [sv, cv] = sincos2pi(k, n); s[k] = sv; c[k] = cv; }
    /** @param {Float64Array} re @param {Float64Array} im @param {boolean} inverse */
    const run = (re, im, inverse) => {
      for (let i = 0; i < n; ++i) { const j = Number(rev[i]); if (i < j) { let t = Number(re[i]); re[i] = Number(re[j]); re[j] = t; t = Number(im[i]); im[i] = Number(im[j]); im[j] = t; } }
      for (let i = 0; i + 1 < n; i += 2) { const tr = Number(re[i + 1]), ti = Number(im[i + 1]), r0 = Number(re[i]), i0 = Number(im[i]); re[i + 1] = r0 - tr; im[i + 1] = i0 - ti; re[i] = r0 + tr; im[i] = i0 + ti; }
      const sg = inverse ? 1 : -1;
      for (let len = 4; len <= n; len <<= 1) {
        const half = len >> 1, step = n / len;
        for (let i = 0; i < n; i += len)
          for (let k = 0; k < half; ++k) {
            const wr = Number(c[k * step]), wi = sg * Number(s[k * step]), a = i + k, b = a + half;
            const rb = Number(re[b]), ib = Number(im[b]), ra = Number(re[a]), ia = Number(im[a]);
            const tr = rb * wr - ib * wi, ti = rb * wi + ib * wr;
            re[b] = ra - tr; im[b] = ia - ti; re[a] = ra + tr; im[a] = ia + ti;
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
    const secs = Math.min(Number(IMPULSE_SECS[which]), maxSecs), n = Math.floor(Math.max(1, Math.floor(secs * sr)));
    const y = new Float64Array(n), r = rng(0x1234 + which * 977 + channel * 7919), decayOf = (/** @type {number} */ rt60) => exp2D(-3 * LOG2_10 / (rt60 * sr));
    if (which === 0) {
      for (let i = 0; i < 14; ++i) { const at = (0.004 + 0.05 * (r() + 1) / 2) * sr, gn = 0.8 * (1 - i / 14) * (r() < 0 ? -1 : 1), k = Math.floor(at); if (k < n) y[k] = Number(y[k]) + gn; }
      const dec = decayOf(0.65), start = 0.012 * sr, rise = 0.015 * sr; let env = 1, lp = 0;
      for (let i = 0; i < n; ++i) { env *= dec; if (i < start) continue; const up = i - start < rise ? (i - start) / rise : 1, a = 0.15 + 0.5 * i / n; lp += (r() - lp) * (1 - a); y[i] = Number(y[i]) + lp * env * up * 0.35; }
    } else if (which === 1) {
      const dec = decayOf(2.2), rise = 0.002 * sr; let env = 1, lp = 0;
      for (let i = 0; i < n; ++i) { const a = 0.05 + 0.3 * i / n; env *= dec; lp += (r() - lp) * (1 - a); y[i] = lp * env * (i < rise ? i / rise : 1); }
    } else if (which === 2) {
      const per = (channel ? 0.041 : 0.036) * sr, dec = decayOf(1.8); let env = 1, sgn = 1;
      for (let i = 0; i < n; ++i) { env *= dec; if (Math.floor(i / per) !== Math.floor((i + 1) / per) || i === 0) { y[i] = Number(y[i]) + sgn * env; sgn = -sgn; } y[i] = Number(y[i]) + r() * env * 0.02; }
      const z = new Float64Array(30), x1 = new Float64Array(30);
      for (let i = 0; i < n; ++i) { let v = Number(y[i]); for (let st = 0; st < 30; ++st) { const o = -0.55 * v + Number(x1[st]) + 0.55 * Number(z[st]); x1[st] = v; z[st] = o; v = o; } y[i] = v; }
      const hc = onePole(150, sr), lc = onePole(4500, sr); let hl = 0, l = 0;
      for (let i = 0; i < n; ++i) { const yi = Number(y[i]); hl += (yi - hl) * hc; l += ((yi - hl) - l) * lc; y[i] = l; }
    } else {
      /** @type {[number, number, number][]} */
      const rs = which === 3 ? [[95, 0.004, 0.6], [1800, 0.0008, 0.5], [2900, 0.0006, 0.45], [4200, 0.0003, 0.25]] : [[80, 0.006, 0.7], [650, 0.0015, 0.3], [2200, 0.0007, 0.4], [3300, 0.0005, 0.3]];
      y[0] = Number(y[0]) + 0.3;
      for (const [hz, tau, amp] of rs) {
        const [s, c] = sincosT(hz / sr), d = exp2D(-LOG2E / (tau * sr)), tw = 1 + 0.03 * r() * channel;
        let zr = 0, zi = amp * tw;
        for (let i = 0; i < n; ++i) { y[i] = Number(y[i]) + zi; const nr = (zr * c - zi * s) * d, ni = (zr * s + zi * c) * d; zr = nr; zi = ni; }
      }
      const lc = onePole(which === 3 ? 5000 : 3800, sr), hc = onePole(70, sr); let a = 0, b = 0, c = 0, h = 0;
      for (let i = 0; i < n; ++i) { const yi = Number(y[i]); h += (yi - h) * hc; a += ((yi - h) - a) * lc; b += (a - b) * lc; c += (b - c) * lc; y[i] = c; }
      if (which === 4) { const dl = Math.floor(0.00035 * sr); for (let i = n - 1; i >= dl; --i) y[i] = Number(y[i]) + 0.6 * Number(y[i - dl]); }
    }
    return normalise(Float32Array.from(y));
  }
  /** a sample (at its rate) as an impulse at sr: resampled, cut to maxSecs, its energy 1 @param {ArrayLike<number>} x */
  function sampleImpulse(x, /** @type {number} */ rate, /** @type {number} */ sr, /** @type {number} */ maxSecs) {
    const n = x ? x.length : 0; if (!n || !(rate > 0) || !(sr > 0)) return new Float32Array(1);
    const len = Math.max(1, Math.min(Math.floor(n * sr / rate), Math.floor(maxSecs * sr))), out = new Float32Array(len), step = rate / sr;
    for (let i = 0; i < len; ++i) { const p = i * step, f = Math.floor(p), a = f < n ? f32(Number(x[f])) : 0, b = f + 1 < n ? f32(Number(x[f + 1])) : 0; out[i] = f32(a + (b - a) * (p - f)); }
    return normalise(out);
  }

  // ---------------------------------------------------------------- the convolver (MicroFrame.cpp Convolver)
  /** @typedef {{ P: number, O: number, K: number, fft: MicroFft, H: Float64Array, X: Float64Array, in: Float64Array, wr: Float64Array, wi: Float64Array, ar: Float64Array, ai: Float64Array, br: Float64Array, bi: Float64Array, gain: Float64Array, at: number, fill: number }} ConvLevel */
  /** @param {Float32Array[]} ir @param {number} channels @param {number[]} sizes @param {number[]} until @returns {MicroConvolver} */
  function makeConvolver(ir, channels, sizes, until) {
    const ch = Math.max(1, channels), irCh = Math.max(1, ir.length), ir0 = ir[0], len = ir0 ? ir0.length : 0;
    const head = new Float64Array(irCh * CONV_HEAD), hist = new Float64Array(ch * 2 * CONV_HEAD);
    for (let c = 0; c < irCh; ++c) { const irc = ir[c]; if (irc) for (let j = 0; j < CONV_HEAD && j < irc.length; ++j) head[c * CONV_HEAD + j] = Number(irc[j]); }
    /** @type {ConvLevel[]} */ const lv = []; let start = CONV_HEAD, need = 0;
    for (let i = 0; i < sizes.length && start < len; ++i) {
      const P = sizes[i] ?? 0, end = i + 1 < sizes.length ? Math.min(until[i] ?? len, len) : len; if (P <= 0 || end <= start) continue;
      const K = Math.floor((end - start + P - 1) / P), nb = P + 1, fft = makeFft(2 * P);
      /** @type {ConvLevel} */
      const L = { P, O: start, K, fft, H: new Float64Array(irCh * K * nb * 2), X: new Float64Array(ch * K * nb * 2), in: new Float64Array(ch * 2 * P),
        wr: new Float64Array(2 * P), wi: new Float64Array(2 * P), ar: new Float64Array(nb), ai: new Float64Array(nb), br: new Float64Array(nb), bi: new Float64Array(nb), gain: new Float64Array(K).fill(1), at: 0, fill: 0 };
      for (let c = 0; c < irCh; ++c) {
        const irc = ir[c];
        for (let k = 0; k < K; ++k) {
          L.wr.fill(0); L.wi.fill(0);
          if (irc) for (let j = 0; j < P; ++j) { const at = start + k * P + j; if (at < end) L.wr[j] = Number(irc[at]); }
          fft.run(L.wr, L.wi, false);
          const o = ((c * K + k) * nb) * 2; for (let b = 0; b < nb; ++b) { L.H[o + 2 * b] = Number(L.wr[b]); L.H[o + 2 * b + 1] = Number(L.wi[b]); }
        }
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
        const hs = c * 2 * CONV_HEAD, xc = Number(x[c]); hist[hs + hp] = xc; hist[hs + hp + CONV_HEAD] = xc;
        const h = (irCh === 1 ? 0 : c) * CONV_HEAD, w = hs + hp;
        let a0 = 0, a1 = 0, a2 = 0, a3 = 0;
        for (let j = 0; j < CONV_HEAD; j += 4) {
          a0 += Number(head[h + j]) * Number(hist[w + j]); a1 += Number(head[h + j + 1]) * Number(hist[w + j + 1]);
          a2 += Number(head[h + j + 2]) * Number(hist[w + j + 2]); a3 += Number(head[h + j + 3]) * Number(hist[w + j + 3]);
        }
        y[c] = (a0 + a1) + (a2 + a3) + Number(ring[c * R + rt]); ring[c * R + rt] = 0;
      }
      for (const L of lv) {
        const P = L.P, nb = P + 1, M = 2 * P;
        for (let c = 0; c < ch; ++c) L.in[c * M + P + L.fill] = Number(x[c]);
        if (++L.fill < P) continue;
        L.fill = 0;
        const blockStart = t + 1 - P;
        for (let j = 0; j < M; ++j) { L.wr[j] = Number(L.in[j]); L.wi[j] = ch > 1 ? Number(L.in[M + j]) : 0; }
        L.fft.run(L.wr, L.wi, false);
        for (let c = 0; c < ch; ++c) {
          const xs = ((c * L.K + L.at) * nb) * 2;
          for (let k = 0; k < nb; ++k) {
            const mk = k === 0 ? 0 : M - k, zr = Number(L.wr[k]), zi = Number(L.wi[k]), mr = Number(L.wr[mk]), mi = Number(L.wi[mk]);
            if (ch === 1) { L.X[xs + 2 * k] = zr; L.X[xs + 2 * k + 1] = zi; }
            else if (c === 0) { L.X[xs + 2 * k] = (zr + mr) * 0.5; L.X[xs + 2 * k + 1] = (zi - mi) * 0.5; }
            else { L.X[xs + 2 * k] = (zi + mi) * 0.5; L.X[xs + 2 * k + 1] = (mr - zr) * 0.5; }
          }
        }
        for (let c = 0; c < ch; ++c) for (let j = 0; j < P; ++j) L.in[c * M + j] = Number(L.in[c * M + j + P]);
        for (let c = 0; c < ch; ++c) {
          const ar = c === 0 ? L.ar : L.br, ai = c === 0 ? L.ai : L.bi, hc = irCh === 1 ? 0 : c;
          ar.fill(0); ai.fill(0);
          for (let k = 0; k < L.K; ++k) {
            let slot = L.at - k; if (slot < 0) slot += L.K;
            const xk = ((c * L.K + slot) * nb) * 2, hk = ((hc * L.K + k) * nb) * 2, X = L.X, H = L.H, gn = Number(L.gain[k]);
            for (let b = 0; b < nb; ++b) {
              const xr = Number(X[xk + 2 * b]), xi = Number(X[xk + 2 * b + 1]), hr = Number(H[hk + 2 * b]), hi = Number(H[hk + 2 * b + 1]);
              ar[b] = Number(ar[b]) + (xr * hr - xi * hi) * gn; ai[b] = Number(ai[b]) + (xr * hi + xi * hr) * gn;
            }
          }
        }
        const lr = L.ar, li = L.ai, rr = L.br, ri = L.bi;
        for (let k = 0; k < nb; ++k) { L.wr[k] = ch > 1 ? Number(lr[k]) - Number(ri[k]) : Number(lr[k]); L.wi[k] = ch > 1 ? Number(li[k]) + Number(rr[k]) : Number(li[k]); }
        for (let k = 1; k < P; ++k) { L.wr[M - k] = ch > 1 ? Number(lr[k]) + Number(ri[k]) : Number(lr[k]); L.wi[M - k] = ch > 1 ? Number(rr[k]) - Number(li[k]) : -Number(li[k]); }
        L.fft.run(L.wr, L.wi, true);
        const sc = 1.0 / M;
        for (let c = 0; c < ch; ++c) { const v = c === 0 ? L.wr : L.wi; for (let j = 0; j < P; ++j) { const idx = c * R + ((blockStart + L.O + j) & (R - 1)); ring[idx] = Number(ring[idx]) + Number(v[P + j]) * sc; } }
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
  /** @param {Partial<MicroProg>} p @returns {string} "" if its declarations are fine */
  function verifyFrames(p) {
    const fr = p.frames || [], irs = p.irs || [];
    if (fr.length > NF) return 'TOO MANY SPECTRA';
    for (const n of fr) if (sizeIndex(n) < 0) return 'A SPECTRUM OF 256, 512, 1024 OR 2048';
    if (irs.length > NIR) return 'TOO MANY IMPULSES';
    for (const m of irs) {
      const nm = String((m || [])[0] || ''), secs = (m || [])[1] == null ? IR_SECS : +m[1];
      if (!nm || nm.length > 40) return "AN IMPULSE'S NAME";
      if (!Number.isFinite(secs) || secs <= 0 || secs > IR_SECS + 1e-9) return 'AN IMPULSE OF 50 MS AT MOST';
    }
    return '';
  }
  // the prices (MicroFrame.cpp FRAME_PRICE, convPrice): cycles a sample at 256, 512, 1024, 2048
  /** @type {Record<string, number[]>} */
  const PRICE = { FFT: [80, 86, 96, 108], IFFT: [104, 110, 118, 132], FBAND: [4, 4, 4, 4], FCURVE: [26, 26, 26, 26], FFREEZE: [16, 16, 16, 16], FBLUR: [12, 12, 12, 12],
    FSHIFT: [8, 8, 8, 8], FMORPH: [56, 56, 56, 56], FKEEP: [62, 62, 62, 62], FROBOT: [24, 24, 24, 24], FVOCODE: [20, 20, 20, 20] };
  const convPrice = (/** @type {number} */ secs) => { const len = Math.floor(secs * 48000), K = len > CONV_HEAD ? Math.floor((len - CONV_HEAD + CONV_HEAD - 1) / CONV_HEAD) : 0; return 40 + (K > 0 ? 70 + 3 * K : 0); };
  const writesFrame = (/** @type {string} */ op) => op === 'FFT' || (op !== 'IFFT' && op !== 'CONV' && isFrameOp(op));
  /** an instruction's checks and price: { cost } or { error } @param {Partial<MicroProg>} p @param {(string | number)[][]} code its code, each [name, d, a, b, imm, f] @param {number} at */
  function frameCost(p, code, at) {
    const row = code[at];
    if (!row) throw new TypeError('Missing instruction');
    const op = String(row[0] ?? ''), d = Number(row[1] ?? 0), a = Number(row[2] ?? 0), imm = Number(row[4] ?? 0), f = Number(row[5] ?? 0), fr = p.frames || [];
    if (f) return { error: 'A FLAG' };
    if (op === 'CONV') { const ir = (p.irs || [])[imm]; return ir ? { cost: convPrice(ir[1] == null ? IR_SECS : +ir[1]) } : { error: 'NO SUCH IMPULSE' }; }
    const madeBefore = (/** @type {number} */ x) => code.slice(0, at).some(c => writesFrame(String(c[0] ?? '')) && c[1] === x);
    const reads = op === 'FFT' ? [] : [a];
    if (op === 'FMORPH' || op === 'FVOCODE') { if (!(imm < fr.length)) return { error: 'NO SUCH SPECTRUM' }; reads.push(imm); }
    for (const x of reads) if (!madeBefore(x)) return { error: 'A SPECTRUM READ BEFORE IT IS MADE' };
    if (writesFrame(op) && code.some((c, i) => i !== at && writesFrame(String(c[0] ?? '')) && c[1] === d)) return { error: 'A SPECTRUM MADE TWICE' };
    if (op === 'IFFT' && code.some((c, i) => i !== at && c[0] === 'IFFT' && c[2] === a)) return { error: 'A SPECTRUM HEARD TWICE' };
    const size = fr[op === 'FFT' ? d : a];
    if (size == null) return { error: 'NO SUCH SPECTRUM' };
    if (op !== 'FFT' && op !== 'IFFT' && fr[d] !== size) return { error: 'SPECTRA OF TWO SIZES' };
    for (const x of reads) if (fr[x] !== size) return { error: 'SPECTRA OF TWO SIZES' };
    const cost = PRICE[op]?.[sizeIndex(size)];
    return cost == null ? { error: 'NO SUCH SPECTRUM' } : { cost };
  }
  /** the samples a program delays the track: its IFFTs' frames @param {Partial<MicroProg>} p @param {(string | number)[][]} code */
  const frameLatency = (p, code) => code.reduce((n, c) => c[0] === 'IFFT' ? Math.max(n, (p.frames || [])[Number(c[2] ?? -1)] || 0) : n, 0);

  // ---------------------------------------------------------------- the machine's (S88Micro.machine calls these)
  /**
   * a program's frames and convolutions at a rate; impulse(name): a sample's { data, rate } for a name not the factory's
   * (none: silence) @param {Partial<MicroProg>} p @param {(string | number)[][]} code @param {number} sr
   * @param {(name: string) => ({ data: ArrayLike<number>, rate: number } | null | undefined)} [impulse]
   * @returns {MicroFrames | null}
   */
  function makeFrames(p, code, sr, impulse) {
    const fr = p.frames || [];
    if (!fr.length && !code.some(c => c[0] === 'CONV')) return null;
    /** @type {MicroFrameBuf[]} */
    const F = fr.map(n => ({ N: n, bins: n / 2 + 1, re: new Float64Array(n / 2 + 1), im: new Float64Array(n / 2 + 1), st: [0, 1, 2, 3, 4].map(() => new Float64Array(n / 2 + 1)),
      ring: new Float64Array(n), ola: new Float64Array(2 * n), cnt: 0, T: 0, oPos: 0, rp: 0, fresh: false, sv: [0, 0x2545F491] }));
    const most = fr.reduce((m, n) => Math.max(m, n), 0);
    /** @type {(MicroFft | undefined)[]} */
    const ffts = [];
    /** @type {(Float64Array | undefined)[]} */
    const win = [];
    SIZES.forEach((n, i) => { if (!fr.includes(n)) return; ffts[i] = makeFft(n); const w = new Float64Array(n); for (let j = 0; j < n; ++j) w[j] = 0.5 - 0.5 * sincos2pi(j, n)[1]; win[i] = w; });
    const imp = (p.irs || []).map(m => {
      const name = String(m[0]), secs = m[1] == null ? IR_SECS : +m[1], k = impulseIndex(name);
      if (k >= 0 && name[0] === '@') return factoryImpulse(k, 0, sr, secs);
      const s = impulse ? impulse(name) : null;
      return s && s.data && s.data.length ? sampleImpulse(s.data, s.rate, sr, secs) : new Float32Array(1);
    });
    const conv = code.map(c => {
      if (c[0] !== 'CONV') return null;
      const ir = imp[Number(c[4] ?? -1)];
      return ir ? makeConvolver([ir], 1, [CONV_HEAD], [1 << 30]) : null;
    });
    /** @type {MicroFrames} */
    const fm = { F, ffts, win, conv, imp, wr: new Float64Array(most), wi: new Float64Array(most), s1: new Float64Array(most / 2 + 2), s2: new Float64Array(most / 2 + 2) };
    reset(fm);
    return fm;
  }
  /** @param {MicroFrames} fm */
  function reset(fm) {
    for (const F of fm.F) { F.re.fill(0); F.im.fill(0); for (const s of F.st) s.fill(0); F.st[1]?.fill(1); F.st[3]?.fill(1); F.ring.fill(0); F.ola.fill(0);
      F.cnt = 0; F.T = 0; F.oPos = 0; F.rp = 0; F.fresh = false; F.sv[0] = 0; F.sv[1] = 0x2545F491; }
    for (const c of fm.conv) if (c) c.reset();
  }
  /** a chunk begins @param {MicroFrames} fm */
  const chunk = fm => { for (const F of fm.F) F.fresh = false; };
  const mag = (/** @type {number} */ r, /** @type {number} */ i) => Math.sqrt(r * r + i * i);
  /**
   * one frame instruction over a chunk of m (B its block registers, K its scalars)
   * @param {MicroFrames} fm @param {number} at @param {string} op @param {number} di @param {number} ai @param {number} bi @param {number} imm @param {Float64Array[]} B @param {Float64Array} K @param {number} m
   */
  function run(fm, at, op, di, ai, bi, imm, B, K, m) {
    if (op === 'CONV') {
      const c = fm.conv[at], d = B[di], a = B[ai]; if (!d) return; if (!c || !a) { for (let i = 0; i < m; ++i) d[i] = 0; return; }
      const x = [0], y = [0]; for (let i = 0; i < m; ++i) { x[0] = Number(a[i]); c.tick(x, y); d[i] = Number(y[0]); } return;
    }
    if (op === 'FFT') {
      const F = fm.F[di], a = B[ai]; if (!F || !a) return;
      const N = F.N, H = N / 4, si = sizeIndex(N), w = fm.win[si], fft = fm.ffts[si], wr = fm.wr, wi = fm.wi; if (!w || !fft) return;
      F.fresh = false;
      for (let i = 0; i < m; ++i) {
        F.ring[F.rp] = Number(a[i]); F.rp = (F.rp + 1) & (N - 1);
        if (++F.cnt % H !== 0) continue;
        for (let j = 0; j < N; ++j) { wr[j] = Number(F.ring[(F.rp + j) & (N - 1)]) * Number(w[j]); wi[j] = 0; }
        fft.run(wr, wi, false);
        for (let k = 0; k < F.bins; ++k) { F.re[k] = Number(wr[k]); F.im[k] = Number(wi[k]); }
        F.fresh = true; F.T = F.cnt;
      }
      return;
    }
    if (op === 'IFFT') {
      const F = fm.F[ai], d = B[di]; if (!F || !d) return;
      const N = F.N, si = sizeIndex(N), M = 2 * N, wr = fm.wr, wi = fm.wi, fft = fm.ffts[si], w = fm.win[si];
      if (F.fresh && fft && w) {
        for (let k = 0; k < F.bins; ++k) { wr[k] = Number(F.re[k]); wi[k] = Number(F.im[k]); }
        for (let k = 1; k < N / 2; ++k) { wr[N - k] = Number(F.re[k]); wi[N - k] = -Number(F.im[k]); }
        fft.run(wr, wi, true);
        const gn = 1.0 / (1.5 * N);
        for (let j = 0; j < N; ++j) { const idx = (F.T + N + j) % M; F.ola[idx] = Number(F.ola[idx]) + Number(wr[j]) * Number(w[j]) * gn; }
      }
      for (let i = 0; i < m; ++i) { const x = (F.oPos + N) % M; d[i] = Number(F.ola[x]); F.ola[x] = 0; ++F.oPos; }
      return;
    }
    const A = fm.F[ai], D = fm.F[di]; if (!A || !D) return;
    D.fresh = A.fresh; D.T = A.T;
    if (!A.fresh) return;
    const nb = A.bins, ar = A.re, aim = A.im, dr = D.re, dim = D.im;
    switch (op) {
      case 'FBAND': { const lo = Number(K[bi]), hi = Number(K[bi + 1]), gin = Number(K[bi + 2]), gout = Number(K[bi + 3]), hzBin = Number(K[4]) / A.N;
        for (let k = 0; k < nb; ++k) { const hz = k * hzBin, gn = hz >= lo && hz <= hi ? gin : gout; dr[k] = Number(ar[k]) * gn; dim[k] = Number(aim[k]) * gn; } break; }
      case 'FCURVE': { const c = B[bi], top = m - 1; if (!c) break;
        for (let k = 0; k < nb; ++k) { const pos = Math.sqrt(Math.sqrt(k / (nb - 1))) * top, fl = Math.floor(pos), j = fl, v0 = Number(c[j]), v1 = j + 1 < m ? Number(c[j + 1]) : v0;
          let gn = v0 + (v1 - v0) * (pos - fl); gn = !(gn >= 0) ? 0 : gn > 16 ? 16 : gn; dr[k] = Number(ar[k]) * gn; dim[k] = Number(aim[k]) * gn; } break; }
      case 'FFREEZE': { const hold = Number(K[bi]) > 0.5, [sm, ur, ui, rr, ri] = D.st; if (!sm || !ur || !ui || !rr || !ri) break;
        for (let k = 0; k < nb; ++k) {
          if (!hold) { const xr = Number(ar[k]), xi = Number(aim[k]), mg = mag(xr, xi), nr = mg > 1e-12 ? xr / mg : 1, ni = mg > 1e-12 ? xi / mg : 0;
            const urk = Number(ur[k]), uik = Number(ui[k]);
            rr[k] = nr * urk + ni * uik; ri[k] = ni * urk - nr * uik; sm[k] = mg; ur[k] = nr; ui[k] = ni; dr[k] = xr; dim[k] = xi; }
          else { const urk = Number(ur[k]), uik = Number(ui[k]), rrk = Number(rr[k]), rik = Number(ri[k]);
            let nr = urk * rrk - uik * rik, ni = urk * rik + uik * rrk; const n = mag(nr, ni);
            if (n > 1e-12) { nr /= n; ni /= n; } else { nr = 1; ni = 0; } ur[k] = nr; ui[k] = ni; dr[k] = Number(sm[k]) * nr; dim[k] = Number(sm[k]) * ni; }
        } break; }
      case 'FBLUR': { let c = Number(K[bi]); c = !(c >= 0) ? 0 : c > 0.999 ? 0.999 : c; const sm = D.st[0]; if (!sm) break;
        for (let k = 0; k < nb; ++k) { const xr = Number(ar[k]), xi = Number(aim[k]), mg = mag(xr, xi), nv = Number(sm[k]) * c + mg * (1 - c); sm[k] = nv;
          if (mg > 1e-12) { const gn = nv / mg; dr[k] = xr * gn; dim[k] = xi * gn; } else { dr[k] = nv; dim[k] = 0; } } break; }
      case 'FSHIFT': { let sv = Math.floor(Number(K[bi]) + 0.5); sv = !(sv >= -(nb - 1)) ? -(nb - 1) : sv > nb - 1 ? nb - 1 : sv;
        const s = sv, sv0 = Number(D.sv[0]), q = (((s * sv0) % 4) + 4) % 4, s1 = fm.s1, s2 = fm.s2;
        for (let k = 0; k < nb; ++k) { s1[k] = Number(ar[k]); s2[k] = Number(aim[k]); }
        for (let k = 0; k < nb; ++k) { const j = k - s; let r = 0, i = 0; if (j >= 0 && j < nb) { r = Number(s1[j]); i = Number(s2[j]); }
          if (q === 0) { dr[k] = r; dim[k] = i; } else if (q === 1) { dr[k] = -i; dim[k] = r; } else if (q === 2) { dr[k] = -r; dim[k] = -i; } else { dr[k] = i; dim[k] = -r; } }
        D.sv[0] = (sv0 + 1) % 4; break; }
      case 'FMORPH': { const Bf = fm.F[imm]; if (!Bf) break; let mx = Number(K[bi]), px = Number(K[bi + 1]); mx = !(mx >= 0) ? 0 : mx > 1 ? 1 : mx; px = !(px >= 0) ? 0 : px > 1 ? 1 : px;
        for (let k = 0; k < nb; ++k) {
          const xr = Number(ar[k]), xi = Number(aim[k]), yr = Number(Bf.re[k]), yi = Number(Bf.im[k]), ma = mag(xr, xi), mb = mag(yr, yi), mg = ma + (mb - ma) * mx;
          const uar = ma > 1e-12 ? xr / ma : 1, uai = ma > 1e-12 ? xi / ma : 0, ubr = mb > 1e-12 ? yr / mb : 1, ubi = mb > 1e-12 ? yi / mb : 0;
          let ur = uar + (ubr - uar) * px, ui = uai + (ubi - uai) * px; const n = mag(ur, ui);
          if (n > 1e-12) { ur /= n; ui /= n; } else if (px < 0.5) { ur = uar; ui = uai; } else { ur = ubr; ui = ubi; }
          dr[k] = mg * ur; dim[k] = mg * ui;
        } break; }
      case 'FKEEP': { let nv = Math.floor(Number(K[bi]) + 0.5); nv = !(nv >= 0) ? 0 : nv > nb ? nb : nv; const n = nv, m2 = fm.s1;
        for (let k = 0; k < nb; ++k) { const rk = Number(ar[k]), ik = Number(aim[k]); m2[k] = rk * rk + ik * ik; }
        if (n >= nb) { for (let k = 0; k < nb; ++k) { dr[k] = Number(ar[k]); dim[k] = Number(aim[k]); } break; }
        if (n <= 0) { dr.fill(0); dim.fill(0); break; }
        const thr = Array.from(m2.subarray(0, nb)).sort((x, y) => y - x)[n - 1] ?? 0;
        let kept = 0; for (let k = 0; k < nb; ++k) if (Number(m2[k]) > thr) ++kept;
        let ties = n - kept;
        for (let k = 0; k < nb; ++k) { const mk = Number(m2[k]), keep = mk > thr || (mk === thr && ties-- > 0); dr[k] = keep ? Number(ar[k]) : 0; dim[k] = keep ? Number(aim[k]) : 0; }
        break; }
      case 'FROBOT': {
        if (imm === 0) { for (let k = 0; k < nb; ++k) { dr[k] = mag(Number(ar[k]), Number(aim[k])); dim[k] = 0; } break; }
        let s = Number(D.sv[1]) >>> 0;
        for (let k = 0; k < nb; ++k) { const mg = mag(Number(ar[k]), Number(aim[k]));
          s = (Math.imul(s, 1664525) + 1013904223) >>> 0; const x = (s >>> 8) / (1 << 23) - 1;
          s = (Math.imul(s, 1664525) + 1013904223) >>> 0; const y = (s >>> 8) / (1 << 23) - 1;
          const r = mag(x, y); if (r > 1e-9) { dr[k] = mg * x / r; dim[k] = mg * y / r; } else { dr[k] = mg; dim[k] = 0; } }
        D.sv[1] = s; break; }
      case 'FVOCODE': { const Mf = fm.F[imm]; if (!Mf) break; let wv = Math.floor(Number(K[bi]) + 0.5); wv = !(wv >= 1) ? 1 : wv > 64 ? 64 : wv; const w = wv, pa = fm.s1, pb = fm.s2;
        pa[0] = 0; pb[0] = 0;
        for (let k = 0; k < nb; ++k) { pa[k + 1] = Number(pa[k]) + mag(Number(ar[k]), Number(aim[k])); pb[k + 1] = Number(pb[k]) + mag(Number(Mf.re[k]), Number(Mf.im[k])); }
        for (let k = 0; k < nb; ++k) { const lo = Math.max(0, k - w), hi = Math.min(nb, k + w + 1), sa = Number(pa[hi]) - Number(pa[lo]), sb = Number(pb[hi]) - Number(pb[lo]); let gn = sb / (sa + 1e-6); if (gn > 1000) gn = 1000; dr[k] = Number(ar[k]) * gn; dim[k] = Number(aim[k]) * gn; }
        break; }
      default: break;
    }
  }

  window.S88MicroFrame = { NF, NIR, IR_SECS, CONV_HEAD, SIZES, OPS, IMPULSE_NAMES, IMPULSE_SECS, isFrameOp, impulseIndex, factoryImpulse, sampleImpulse, sincos2pi, makeFft, makeConvolver,
    verifyFrames, frameCost, frameLatency, convPrice, makeFrames, reset, chunk, run };
})();
