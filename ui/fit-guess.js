// Compare measured attacks, partials and decay with measured profiles.
//   S88FitGuess.hear(x, sr, note)       one note as numbers, or null when it is too short
//   S88FitGuess.guess(heard, allowed)   [{ name, p }], the closest first. p is a confidence floor, zero if unverified. heard: what hear gave for each note
(function (root) {
'use strict';
const SIZE = 8192, SHORT = 1024, QUICK = 2048;
const dB = p => 10 * Math.log10(p + 1e-14), clip = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v), mean = l => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
const N = () => root.S88FitNotes;
const windows = {};
const hann = n => (windows[n] ||= Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / n)));
/** the power spectrum of n samples from `at`; past the end it is quiet */
function power(x, at, n) {
  const re = new Float64Array(n), im = new Float64Array(n), w = hann(n);
  for (let i = 0; i < n; ++i) re[i] = (x[at + i] || 0) * w[i];
  N().fft(re, im);
  const p = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; ++i) p[i] = re[i] * re[i] + im[i] * im[i];
  return p;
}
const between = (p, bin, lo, hi) => { let s = 0; for (let i = Math.max(1, Math.round(lo / bin)), e = Math.min(p.length - 1, Math.max(i, Math.round(hi / bin))); i <= e; ++i) s += p[i]; return s; };
/** the strongest place near f, in hertz, and how strong */
function peak(p, bin, f, wide) {
  let at = 0, top = 0;
  for (let i = Math.max(2, Math.floor(f * (1 - wide) / bin)), e = Math.min(p.length - 2, Math.ceil(f * (1 + wide) / bin)); i <= e; ++i) if (p[i] > top) { top = p[i]; at = i; }
  if (!at) return { f, p: 0 };
  const a = dB(p[at - 1]), b = dB(p[at]), c = dB(p[at + 1]), den = a - 2 * b + c;
  return { f: (at + (den < 0 ? clip(0.5 * (a - c) / den, -0.5, 0.5) : 0)) * bin, p: top };
}
/** least squares: how much y rises for each x */
function slope(xs, ys) {
  const mx = mean(xs), my = mean(ys);
  let a = 0, b = 0;
  xs.forEach((x, i) => { a += (x - mx) * (ys[i] - my); b += (x - mx) ** 2; });
  return b > 0 ? a / b : 0;
}
const BANDS = 24, HARM = 12, TIMES = [0.01, 0.03, 0.06, 0.1, 0.2, 0.35, 0.55, 0.8, 1.1, 1.5];

function hear(x, sr, note) {
  const from = Math.max(0, Math.round((note.start - 0.02) * sr)), length = Math.min(1.8, note.end - note.start + 0.02), y = x.slice(from, from + Math.round(length * sr));
  if (note.key == null || length < 0.2 || y.length < 0.2 * sr) return null;
  const f0 = 440 * 2 ** ((note.key + (note.cents || 0) / 100 - 69) / 12), bin = sr / SIZE, out = [];
  const say = (v, per = 1, lo = -60, hi = 60) => out.push(clip(Number.isFinite(v) ? v : lo, lo, hi) / per);
  // How it begins and dies away: every 10 ms, whole and in four parts of the spectrum
  const hop = Math.round(sr * 0.01), frames = Math.max(8, Math.floor(y.length / hop)), sb = sr / SHORT, rows = [];
  for (let i = 0; i < frames; ++i) {
    const p = power(y, i * hop - SHORT / 2, SHORT);
    rows.push([between(p, sb, 30, 16000), between(p, sb, 30, 1.5 * f0), between(p, sb, 1.6 * f0, 4.5 * f0), between(p, sb, 4.6 * f0, 12 * f0), between(p, sb, Math.max(4000, 3 * f0), 16000)].map(dB));
  }
  const lines = rows[0].map((_, k) => rows.map(r => r[k])), tops = lines.map(l => Math.max(...l)), all = lines[0], top = tops[0];
  const begins = Math.max(0, all.findIndex(v => v > top - 25));
  const reaches = (l, t, under) => Math.max(0, l.findIndex((v, i) => i >= begins && v > t - under) - begins);
  const at = (l, s) => l[Math.min(l.length - 1, begins + Math.round(s * 100))];
  for (const under of [12, 6, 2]) say(Math.log2(1 + reaches(all, top, under)), 2);
  lines.slice(1).forEach((l, k) => { say(Math.log2(1 + reaches(l, tops[k + 1], 6)), 2); say(tops[k + 1] - top, 15); });
  for (const t of TIMES) say(at(all, t) - top, 12, -48, 0);
  lines.slice(1).forEach((l, k) => { say(at(l, 0.3) - tops[k + 1], 12, -48, 0); say(at(l, 0.8) - tops[k + 1], 12, -48, 0); });
  // The spectrum soon after it began, and later
  const start = begins * hop, places = [0.02, 0.12, 0.3, 0.55].map(t => start + Math.round(t * sr)).filter((p, i) => !i || p + SIZE * 0.6 < y.length), looks = places.map(p => power(y, p, SIZE));
  const early = looks[0], late = looks[looks.length - 1], body = early.map((_, i) => looks.reduce((s, p) => s + p[i], 0) / looks.length);
  const total = p => between(p, bin, 30, 18000) + 1e-14, sum = total(body);
  for (let b = 0; b < BANDS; ++b) { const f = 63 * 2 ** (b / 3); say(dB(between(body, bin, f * 0.891, f * 1.122) / sum), 15, -60, 0); }
  // Its partials: how strong, how far from whole multiples, how each dies away, and what is between them
  const wide = Math.max(2.5 * bin, f0 * 0.06), spots = Array.from({ length: HARM }, (_, h) => peak(body, bin, f0 * (h + 1), Math.min(0.045, 0.35 / (h + 1) + 0.01)));
  const near = (p, h) => (f0 * h > sr * 0.45 ? 0 : between(p, bin, spots[h - 1].f - 3 * bin, spots[h - 1].f + 3 * bin));
  const strong = spots.map((_, h) => dB(near(body, h + 1))), best = Math.max(...strong);
  for (const v of strong) say(v - best, 15, -60, 0);
  const gone = (places[places.length - 1] - places[0]) / sr;
  for (const [a, b] of [[1, 1], [2, 2], [3, 4], [5, 8], [9, 12]]) {
    let e = 0, l = 0;
    for (let h = a; h <= b; ++h) { e += near(early, h); l += near(late, h); }
    say(gone > 0.05 && e > sum * 1e-6 ? dB(l / (e + 1e-14)) / gone : 0, 30, -90, 30);
  }
  const true1 = spots[0].p > spots[1].p * 1e-3 ? spots[0].f : spots[1].f / 2, stretch = [], weight = [];
  for (let h = 2; h <= HARM; ++h) if (strong[h - 1] > best - 38 && f0 * h < sr * 0.45) { stretch.push(1200 * Math.log2(spots[h - 1].f / (h * true1))); weight.push(h * h); }
  say(stretch.length > 1 ? slope(weight, stretch) : 0, 0.3, -1.5, 1.5);
  say(stretch.length ? mean(stretch.map(Math.abs)) : 0, 20, 0, 80);
  for (const p of [early, late]) { let s = 0; for (let h = 1; h * f0 < sr * 0.45 && h < 60; ++h) s += between(p, bin, f0 * h - wide, f0 * h + wide); say(dB(Math.max(1e-6, 1 - s / total(p))), 10, -50, 0); }
  // (between the lines, low and high: breath, bow and hammer)
  for (const [lo, hi] of [[1.5, 4.5], [5.5, 10.5]]) { let s = 0, q = 0; for (let h = Math.ceil(lo); h <= hi; ++h) { s += between(body, bin, f0 * (h - 0.5) - wide / 2, f0 * (h - 0.5) + wide / 2); q += near(body, h); } say(dB(s / (q + sum * 1e-7)), 12, -60, 20); }
  say(dB(between(body, bin, 25, f0 * 0.8) / sum), 12, -50, 0);
  // (a bar's, a tine's and a bell's own partials)
  for (const [lo, hi] of [[1.12, 1.45], [2.55, 2.9], [3.85, 4.15], [5.1, 5.75], [6.1, 6.8], [8.5, 11.5]]) say(dB(between(early, bin, f0 * lo, f0 * hi) / total(early)), 12, -50, 0);
  // A player's hand: how the pitch and the loudness waver
  const loud = strong.slice(0, 6).indexOf(Math.max(...strong.slice(0, 6))) + 1, fp = f0 * loud, qb = sr / QUICK, cents = [], sways = [];
  for (let i = begins + 12; i * hop + QUICK < y.length; i += 2) { const q = peak(power(y, i * hop, QUICK), qb, fp, Math.max(0.03, 1.5 * qb / fp)); cents.push(1200 * Math.log2(q.f / fp)); sways.push(all[Math.min(i + 2, frames - 1)]); }
  const waver = l => { const half = 6, still = l.map((v, i) => v - mean(l.slice(Math.max(0, i - half), i + half + 1))); return Math.sqrt(mean(still.map(v => v * v))); };
  say(cents.length > 8 ? Math.log2(0.5 + clip(waver(cents), 0, 100)) : 0, 2);
  say(sways.length > 8 ? Math.log2(0.1 + clip(waver(sways), 0, 12)) : 0, 2);
  say(cents.length > 8 ? cents[0] - mean(cents.slice(-6)) : 0, 20, -60, 60);
  const k = (note.key - 60) / 18;
  out.push(k, k * k - 1);
  return Float32Array.from(out);
}

/** @typedef {{ key: number; values: Float32Array }} FitRefRow */
/** @type {{ models: { name: string; curves: FitRefRow[][] }[]; weights: Float32Array; scale: Float32Array } | undefined} */
let library;
function references() {
  // The key and 83 four-bit measurements, low to high register.
  /** @param {string} encoded @returns {FitRefRow[]} */
  function unpack(encoded) {
    const bytes = atob(encoded);
    /** @type {FitRefRow[]} */
    const rows = [];
    for (let at = 0; at < bytes.length; at += 43) {
      const values = Float32Array.from({ length: 83 }, (_, i) => {
        const byte = bytes.charCodeAt(at + 1 + (i >> 1));
        return ((i & 1 ? byte & 15 : byte >> 4) - 12) / 3;
      });
      rows.push({ key: bytes.charCodeAt(at), values });
    }
    return rows;
  }
  const models = Object.entries(root.S88FitReferences || {}).map(([name, profiles]) => ({ name, curves: profiles.map(unpack) }));
  const all = models.flatMap(m => m.curves.flat());
  // A whole third-octave spectrum should not outweigh attack and decay.
  const weights = new Float32Array(83);
  let start = 0;
  /** @type {readonly (readonly [number, number])[]} */
  const bands = [[3,8],[11,8],[21,14],[29,14],[53,8],[65,14],[70,8],[72,4],[76,4],[77,4],[83,4]];
  for (const [end, weight] of bands) {
    weights.fill(weight / (end - start), start, end);
    start = end;
  }
  const scale = weights.map((_, i) => {
    const center = mean(all.map(r => r.values[i] ?? 0));
    return 1 / Math.max(.25, Math.sqrt(mean(all.map(r => ((r.values[i] ?? 0) - center) ** 2))));
  });
  return { models, weights, scale };
}

/** @param {ArrayLike<number>} a @param {ArrayLike<number>} b @param {number} from @param {number} end */
function shape(a, b, from, end) {
  let x = 0, y = 0, xx = 0, yy = 0, xy = 0;
  for (let i = from; i < end; i++) {
    const ai = a[i] ?? 0, bi = b[i] ?? 0;
    x += ai; y += bi; xx += ai ** 2; yy += bi ** 2; xy += ai * bi;
  }
  const n = end - from, power = (xx - x*x/n) * (yy - y*y/n);
  return power > 1e-10 ? 1 - (xy - x*y/n) / Math.sqrt(power) : 1;
}

/** @param {ArrayLike<number>} note @param {FitRefRow[]} rows @param {Float32Array} row @param {Float32Array} weights @param {Float32Array} scale */
function distance(note, rows, row, weights, scale) {
  const key = (note[86] ?? 0) * 18 + 60;
  let i = 0;
  while (i < rows.length - 2 && (rows[i+1]?.key ?? Infinity) < key) i++;
  const a = rows[i], b = rows[i+1];
  if (!a || !b) return Infinity;
  const k = clip(key, a.key, b.key);
  const mix = (k - a.key) / Math.max(1, b.key - a.key);
  let sum = 10 * Math.abs(key - k) / 18;
  for (let j = 0; j < row.length; j++) {
    const av = a.values[j] ?? 0, bv = b.values[j] ?? 0;
    row[j] = av + mix * (bv - av);
    sum += (weights[j] ?? 0) * Math.min(2.2, Math.abs((note[j] ?? 0) - (row[j] ?? 0)) * (scale[j] ?? 1));
  }
  return sum + 10 * shape(note, row, 11, 21) + 12 * shape(note, row, 29, 53) + 14 * shape(note, row, 53, 65);
}

/** @param {readonly (ArrayLike<number> | null | undefined)[]} heard @param {readonly string[] | null} [allowed] */
function guess(heard, allowed = null) {
  const notes = heard.filter(/** @returns {n is ArrayLike<number>} */ n => Boolean(n));
  if (!notes.length) return [];
  const { models, weights, scale } = library ||= references(), row = new Float32Array(83);
  // Match the whole performance to one source, factory or recorded.
  const votes = notes.map(() => ({ name: '', error: Infinity }));
  const scores = models.map(({ name, curves }) => {
    const error = Math.min(...curves.map(rows => mean(notes.map((note, i) => {
      const d = distance(note, rows, row, weights, scale);
      const vi = votes[i];
      if (vi && d < vi.error) votes[i] = { name, error: d };
      return d;
    }))));
    return { name, error, p: 0 };
  }).sort((a,b) => a.error - b.error);
  const [first, next] = scores;
  // Repeated pitches aren't independent evidence. Require agreement
  // across registers even if one easy note was played many times.
  const keys = new Map();
  if (first) {
    notes.forEach((note, i) => {
      const k = Math.round((note[86] ?? 0) * 18);
      keys.set(k, (keys.get(k) || 0) + (votes[i]?.name === first.name ? 1 : -1));
    });
    if (keys.size >= 3 && (next?.error ?? 0) > 0 && first.error <= 72 && first.error <= 0.85 * (next?.error ?? 0) &&
        [...keys.values()].filter(n => n > 0).length >= .75 * keys.size) first.p = 0.8;
  }
  return allowed ? scores.filter(q => allowed.includes(q.name)) : scores;
}
const api = { hear, guess };
root.S88FitGuess = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
