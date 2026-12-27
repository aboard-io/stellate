// THE SEXTANT'S VOICE AS ITS PAGE SEES IT (docs/SEXTANT.md): the same sums as src/stellate88/Fm6.cpp with a smooth sine, to draw by
// and to level by. The engine makes the sound; tests/sextant.test.mjs holds the two together. FM is the voice's 155 numbers
// (fm.js), ALG { mods: [a bit for each operator that bends it], out, fb: [from, to] }. Operators are 0 to 5 here, 1 to 6 in words.
//   V.alg(s)                   the algorithm S has: its own, or the classic one its numbers name
//   V.ratio(fm, i, hz)         operator I's pitch as a multiple of the key's     V.nearest(r) the [coarse, fine] closest to a ratio
//   V.curves(s, o)             each operator's envelope: { step seconds, n, g: [six lists of gain] } O: { key, vel, secs, hold }
//   V.times(s, i, o)           when its stages are over, in seconds: [first, second, third, how long the last takes]
//   V.waves(s, gains, o)       CYCLES of the sound with those gains standing still: { out, ops: [six], n, cycles }
//   V.spectrum(wave, cycles)   its partials: [{ at: harmonics, amp }], the strongest first
//   V.bright(s, o)             how bright and how loud it is as it goes: { step, n, loud, bright } (bright: the middle of its partials, in harmonics)
//   V.play(s, o)               the sound itself: { key, vel, secs, hold, sr }
// Defines window.S88SextantVoice.
(function (/** @type {any} */ root) {
'use strict';
const OPS = 6, LEN = 21, TAU = Math.PI * 2, clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const AT = (/** @type {number} */ i) => (OPS - 1 - i) * LEN, [R1, L1, BP, LD, RD, LC, RC, RS, , KVS, OL, MODE, FC, FF, DET] = [0, 4, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20], ALG = 134, FB = 135, OKS = 136, TRN = 144;
const LOW = [0, 5, 9, 13, 17, 20, 23, 25, 27, 29, 31, 33, 35, 37, 39, 41, 42, 43, 45, 46], EXP = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 14, 16, 19, 23, 27, 33, 39, 47, 56, 66, 80, 94, 112, 133, 158, 187, 222, 250];
const VD = [0, 70, 86, 97, 106, 114, 121, 126, 132, 138, 142, 148, 152, 156, 160, 163, 166, 170, 173, 174, 178, 181, 184, 186, 189, 190, 194, 196, 198, 200, 202, 205, 206, 209, 211, 214, 216, 218, 220, 222, 224, 225, 227, 229, 230, 232, 233, 235, 237, 238, 240, 241, 242, 243, 244, 246, 246, 248, 249, 250, 251, 252, 253, 254];
const scaleOut = (/** @type {number} */ l) => { l = clamp(l, 0, 99); return l >= 20 ? 28 + l : LOW[l]; };
const curve = (/** @type {number} */ g, /** @type {number} */ d, /** @type {number} */ c) => { const s = c === 0 || c === 3 ? (g * d * 329) >> 12 : (EXP[Math.min(g, EXP.length - 1)] * d * 329) >> 15; return c < 2 ? -s : s; };
const scaleLevel = (/** @type {number} */ note, /** @type {ArrayLike<number>} */ f, /** @type {number} */ o) => { const off = note - f[o + BP] - 17; return off >= 0 ? curve(Math.trunc((off + 1) / 3), f[o + RD], f[o + RC]) : curve(Math.trunc(-(off - 1) / 3), f[o + LD], f[o + LC]); };
const scaleVel = (/** @type {number} */ v, /** @type {number} */ k) => ((k * (VD[clamp(v, 0, 127) >> 1] - 239) + 7) >> 3) * 16;
const rateScale = (/** @type {number} */ note, /** @type {number} */ rs) => (rs * clamp(Math.trunc(note / 3) - 7, 0, 31)) >> 3;
const inc = (/** @type {number} */ rate, /** @type {number} */ rs) => { const q = clamp(((clamp(rate, 0, 99) * 41) >> 6) + rs, 0, 63); return (4 + (q & 3)) * 2 ** (2 + (q >> 2)); };
const target = (/** @type {number} */ l, /** @type {number} */ ol) => Math.max(16, ((scaleOut(l) >> 1) << 6) + ol - 4256) * 65536;
const algs = () => root.S88Fm.ALGS.FM6, bits = (/** @type {number[]} */ l) => l.reduce((m, j) => m | 1 << (j - 1), 0);
/** @type {{ mods: number[], out: number, fb: number[] }[]} */ let classic = [];
const CLASSIC = () => (classic.length ? classic : (classic = algs().map((/** @type {any} */ a) => ({ mods: a.mods.map(bits), out: bits(a.out), fb: a.fb }))));
const alg = (/** @type {any} */ s) => s.alg || CLASSIC()[clamp(s.fm[ALG], 0, 31)];
const ratioOf = (/** @type {number} */ c, /** @type {number} */ f) => (c || .5) * (1 + f / 100);
/** its pitch in keys' pitches; one that is fixed needs to know the key's HZ */
const ratio = (/** @type {ArrayLike<number>} */ f, /** @type {number} */ i, hz = 261.6256) => { const o = AT(i); return f[o + MODE] ? 10 ** ((f[o + FC] & 3) + f[o + FF] / 100) / hz : ratioOf(f[o + FC], f[o + FF]); };
const nearest = (/** @type {number} */ r) => { let best = [1, 0], off = Infinity; for (let c = 0; c < 32; ++c) { const f = clamp(Math.round((r / (c || .5) - 1) * 100), 0, 99), d = Math.abs(Math.log(ratioOf(c, f) / r)); if (d < off - 1e-9) { off = d; best = [c, f]; } } return best; };
const detune = (/** @type {number} */ d, /** @type {number} */ hz) => { const l = Math.log2(Math.max(1, hz)); return .0209 * Math.exp(-.396 * l) / 7 * l * (d - 7); };
const hzOf = (/** @type {number} */ key) => 440 * 2 ** ((key - 69) / 12), keyOf = (/** @type {any} */ s, /** @type {number} */ key) => clamp(key + s.fm[TRN] - 24, 0, 127);
/** the level an operator's envelope is hung from */
const hung = (/** @type {any} */ s, /** @type {number} */ i, /** @type {number} */ note, /** @type {number} */ vel) => { const o = AT(i), f = s.fm; return Math.max(0, Math.min(127, scaleOut(f[o + OL]) + scaleLevel(note, f, o)) * 32 + scaleVel(vel, f[o + KVS])); };
const FULL = 17 * 2 ** 24, JUMP = 1716 * 65536, K = 44100, gain = (/** @type {number} */ l) => (l <= 16 * 65536 ? 0 : 2 ** (l / 2 ** 24 - 14));
/** an envelope that is stepped: run(samples at 44.1 kHz), up() the key let go */
const envelope = (/** @type {ArrayLike<number>} */ f, /** @type {number} */ o, /** @type {number} */ ol, /** @type {number} */ rs) => {
  let level = 0, ix = 0, to = 0, by = 0, rise = false, down = true;
  const stage = (/** @type {number} */ k) => { ix = k; if (k > 3) return; to = target(f[o + L1 + k], ol); rise = to > level; by = Math.max(1, inc(f[o + R1 + k], rs)); }; stage(0);
  return { up() { down = false; stage(3); }, get level() { return level; }, get stage() { return ix; }, get on() { return down || ix < 4; },
    run(/** @type {number} */ n) { while (n > 0 && (ix < 3 || ix < 4 && !down)) { const m = rise ? Math.min(8, n) : Math.min(n, Math.max(8, Math.ceil((level - to) / by / 8) * 8)); n -= m; if (rise) { if (level < JUMP) level = JUMP; level += Math.floor((FULL - level) / 2 ** 24) * by * m; if (level >= to) { level = to; stage(ix + 1); } } else { level -= by * m; if (level <= to) { level = to; stage(ix + 1); } } } } };
};
const curves = (/** @type {any} */ s, { key = 60, vel = 100, secs = 4, hold = 2, n = 200, early = false } = {}) => { // (early: the points are closest together at the attack, k / n squared)
  const step = secs / n, note = keyOf(s, key), g = [], stages = [];
  for (let i = 0; i < OPS; ++i) { const o = AT(i), e = envelope(s.fm, o, hung(s, i, note, vel), rateScale(note, s.fm[o + RS])), l = new Float32Array(n + 1), q = new Uint8Array(n + 1); let up = false, ran = 0; const to = (/** @type {number} */ t) => { const x = Math.round(t * K); e.run(x - ran); ran = x; }; for (let k = 0; k <= n; ++k) { const t = early ? (k / n) ** 2 * secs : k * step; if (!up && t >= hold) { to(hold); e.up(); up = true; } to(t); l[k] = gain(e.level); q[k] = e.stage; } g.push(l); stages.push(q); }
  return { step, n, g, stages };
};
/** when each of operator I's stages is over: the first three in seconds from the key, and how long the last takes once the key is up */
const times = (/** @type {any} */ s, /** @type {number} */ i, { key = 60, vel = 100 } = {}) => {
  const f = s.fm, o = AT(i), note = keyOf(s, key), ol = hung(s, i, note, vel), rs = rateScale(note, f[o + RS]), out = []; let level = 0, t = 0;
  for (let k = 0; k < 4; ++k) {
    const to = target(f[o + L1 + k], ol), by = Math.max(1, inc(f[o + R1 + k], rs)); let n = 0;
    if (to > level) { let l = Math.max(level, JUMP); while (l < to) { const q = Math.floor((FULL - l) / 2 ** 24), end = Math.min(to, FULL - q * 2 ** 24 + 1); if (q < 1) break; n += (end - l) / (q * by); l = end; } } else n = (level - to) / by;
    level = to; t += n / K; out.push(k < 3 ? t : n / K);
  }
  return out;
};
const feed = (/** @type {number} */ v) => (v ? 2 ** (v - 9) : 0);
/** CYCLES of the key's pitch in N samples, the gains standing still; what comes before is run once, for what is a sample late */
const waves = (/** @type {any} */ s, /** @type {ArrayLike<number>} */ g, { key = 60, cycles = 16, n = 4096, late = false } = {}) => {
  const A = alg(s), f = s.fm, hz = hzOf(keyOf(s, key)), w = Array.from({ length: OPS }, (_, i) => ratio(f, i, hz) * cycles / n), y = new Float64Array(OPS), ops = Array.from({ length: OPS }, () => new Float32Array(n)), out = new Float32Array(n), fb = feed(f[FB]), from = A.fb[0] - 1, to = A.fb[1] - 1; let a = 0, b = 0;
  const lead = fb || late || s.alg ? Math.round(n / cycles) : 0;
  for (let k = -lead; k < n; ++k) { let sum = 0; const back = (a + b) * fb; for (let i = OPS - 1; i >= 0; --i) { let m = i === to ? back : 0; const bend = A.mods[i]; for (let j = 0; j < OPS; ++j) if (bend >> j & 1) m += y[j]; y[i] = g[i] ? Math.sin(TAU * (k * w[i] + m)) * g[i] : 0; if (A.out >> i & 1) sum += y[i]; if (k >= 0) ops[i][k] = y[i]; } a = b; b = y[from]; if (k >= 0) out[k] = sum * .25; }
  return { out, ops, n, cycles };
};
// (a transform of 2^k reals as as many complex: short, and quick enough for a picture)
/** @type {Map<number, { cos: Float64Array, sin: Float64Array, win: Float64Array }>} */ const tables = new Map();
const table = (/** @type {number} */ n) => { let t = tables.get(n); if (!t) { t = { cos: new Float64Array(n / 2), sin: new Float64Array(n / 2), win: new Float64Array(n) }; for (let i = 0; i < n / 2; ++i) { t.cos[i] = Math.cos(TAU * i / n); t.sin[i] = Math.sin(TAU * i / n); } for (let i = 0; i < n; ++i) t.win[i] = .5 - .5 * Math.cos(TAU * i / n); tables.set(n, t); } return t; };
const heights = (/** @type {ArrayLike<number>} */ x) => {
  const n = x.length, T = table(n), re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0, j = 0; i < n; ++i) { re[j] = x[i] * T.win[i]; let m = n >> 1; while (m && j & m) { j ^= m; m >>= 1; } j |= m; }
  for (let size = 2; size <= n; size *= 2) { const half = size / 2, by = n / size; for (let at = 0; at < n; at += size) for (let k = 0; k < half; ++k) { const p = at + k, q = p + half, c = T.cos[k * by], s = T.sin[k * by], r = re[q] * c + im[q] * s, i = im[q] * c - re[q] * s; re[q] = re[p] - r; im[q] = im[p] - i; re[p] += r; im[p] += i; } }
  const h = new Float32Array(n / 2); for (let i = 0; i < n / 2; ++i) h[i] = Math.hypot(re[i], im[i]) * 4 / n; return h;
};
const spectrum = (/** @type {ArrayLike<number>} */ x, /** @type {number} */ cycles, floor = 1e-3) => {
  const h = heights(x), out = []; for (let i = 2; i < h.length - 2; ++i) if (h[i] > floor * .25 && h[i] >= h[i - 1] && h[i] > h[i + 1] && h[i] >= h[i - 2] && h[i] > h[i + 2]) { const a = h[i - 1], b = h[i + 1], d = (b - a) / (2 * (2 * h[i] - a - b) || 1); out.push({ at: (i + clamp(d, -.5, .5)) / cycles, amp: h[i] }); }
  return out.sort((a, b) => b.amp - a.amp).slice(0, 80);
};
const middle = (/** @type {ArrayLike<number>} */ x, /** @type {number} */ cycles) => { const h = heights(x); let a = 0, b = 0, e = 0; for (let i = 1; i < h.length; ++i) if (h[i] > 1e-4) { a += h[i] * i; b += h[i]; } for (let i = 0; i < x.length; ++i) e += x[i] * x[i]; return { bright: b > 1e-4 ? a / b / cycles : 0, loud: Math.sqrt(e / x.length) }; };
const bright = (/** @type {any} */ s, o = /** @type {any} */ ({})) => { const c = curves(s, { ...o, n: o.n || 48 }), n = c.n, loud = new Float32Array(n + 1), high = new Float32Array(n + 1), g = new Float32Array(OPS); for (let k = 0; k <= n; ++k) { for (let i = 0; i < OPS; ++i) g[i] = c.g[i][k]; const m = middle(waves(s, g, { key: o.key || 60, cycles: 8, n: 1024 }).out, 8); loud[k] = m.loud; high[k] = m.bright; } return { step: c.step, n, loud, bright: high }; };
const play = (/** @type {any} */ s, { key = 60, vel = 100, secs = 1, hold = .5, sr = 48000 } = {}) => {
  const A = alg(s), f = s.fm, note = keyOf(s, key), hz = hzOf(key) * 2 ** ((f[TRN] - 24) / 12), E = [], w = [], ph = new Float64Array(OPS), g = new Float64Array(OPS), up = new Float64Array(OPS), y = new Float64Array(OPS), out = new Float32Array(Math.round(secs * sr)), fb = feed(f[FB]), from = A.fb[0] - 1, to = A.fb[1] - 1, B = 32; let a = 0, b = 0, down = true, owed = 0;
  for (let i = 0; i < OPS; ++i) { const o = AT(i); E.push(envelope(f, o, hung(s, i, note, vel), rateScale(note, f[o + RS]))); w.push(ratio(f, i, hz) * hz * 2 ** (f[o + MODE] ? (f[o + DET] > 7 ? (f[o + DET] - 7) * 13457 / 2 ** 24 : 0) : detune(f[o + DET], hz)) / sr); if (!f[OKS]) ph[i] = (i * .381966) % 1; }
  for (let at = 0; at < out.length; at += B) {
    if (down && at >= hold * sr) { down = false; E.forEach(e => e.up()); } owed += B * K / sr; const m = Math.floor(owed); owed -= m;
    for (let i = 0; i < OPS; ++i) { E[i].run(m); up[i] = (gain(E[i].level) - g[i]) / B; }
    for (let k = at; k < Math.min(out.length, at + B); ++k) { let sum = 0; const back = (a + b) * fb; for (let i = OPS - 1; i >= 0; --i) { let q = i === to ? back : 0; for (let j = 0; j < OPS; ++j) if (A.mods[i] >> j & 1) q += y[j]; y[i] = Math.sin(TAU * (ph[i] + q)) * g[i]; g[i] += up[i]; ph[i] = (ph[i] + w[i]) % 1; if (A.out >> i & 1) sum += y[i]; } a = b; b = y[from]; out[k] = sum * .25; }
  }
  return out;
};
root.S88SextantVoice = { OPS, AT, alg, classic: CLASSIC, ratio, nearest, hzOf, curves, times, waves, spectrum, bright, play };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88SextantVoice;
})(typeof window !== 'undefined' ? window : globalThis);
