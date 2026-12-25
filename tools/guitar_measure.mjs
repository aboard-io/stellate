// GUITAR MEASURE: what a plucked string does, measured from recordings of real guitars (docs/GUITAR.md 3), and the
// same reading of a note rendered by the engine, so a model and a recording are read alike. Per note:
//   the partials' frequencies and the string's inharmonicity B (f_n = n f1 sqrt(1 + B n^2), least squares on
//   (f_n / n)^2 against n^2), its pitch against A440;
//   each partial's level at the pluck (dB re full scale, the early decay's line back to the onset) and its decay in two
//   stages: the fast one (s1, 1/s of amplitude: dB/s = 8.69 s) and the slow one (s2), with the slow one's level at the
//   onset against the fast one's (r, dB). A two-stage decay is the string's two polarisations (the one across the top
//   gives its energy to the body fast, the one along it slowly: Weinreich 1977; Woodhouse 2004);
//   the note's level (the 10 ms RMS peak, and over its first half second), and its pluck's spectrum between the
//   partials in the first 150 ms (the body's own ring, the knock: third-octave bands 50 Hz to 2 kHz).
//
//   node tools/guitar_measure.mjs --set nylon [--ref DIR] [--out FILE.json] [--only sulE] [--jobs N]
//   node tools/guitar_measure.mjs --wav note.wav --key 52 [--t0 0]      one note, printed
//
// The sets (--set) and their folders are in SETS below: the recordings are outside the repository
// (~/dev/stellate-ref/guitars, its README.txt says which is trustworthy for what), never copied in. Per-note
// results go to --out (default the fit cache, ~/dev/stellate-ref/fit-cache/guitar-<set>.json); the targets
// the model is fitted to are made from them by tools/guitar_fit.mjs. FLAC is read through ffmpeg into the cache.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { dirname, join, basename } from 'node:path';
import { readAudio, fft } from './wind_measure.mjs';

const REF = join(homedir(), 'dev/stellate-ref/guitars'), CACHE = join(homedir(), 'dev/stellate-ref/fit-cache');
const NAMES = { c: 0, 'c#': 1, db: 1, d: 2, 'd#': 3, eb: 3, e: 4, f: 5, 'f#': 6, gb: 6, g: 7, 'g#': 8, ab: 8, a: 9, 'a#': 10, bb: 10, b: 11 };
/** A note name (C4, Db3, c#2, Bb5) as a MIDI key, C4 = 60. */
export function keyOf(name) {
  const m = /^([a-gA-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) return null;
  return 12 * (+m[3] + 1) + NAMES[(m[1] + m[2]).toLowerCase()];
}
// the six-string guitar's open strings (E2 A2 D3 G3 B3 E4), and the bass's (E1 A1 D2 G2)
export const OPEN = { guitar: [40, 45, 50, 55, 59, 64], bass: [28, 33, 38, 43], upright: [24, 31, 38, 45] }; // (the upright in fifths, C G D A, as recorded)

// ---- signal

/** A fourth-order Butterworth high-pass at hz, in place (the anechoic chamber's rumble, 3 to 20 Hz, is under every note). */
export function highpass(x, sr, hz) {
  for (const q of [0.5412, 1.3066]) {
    const w = 2 * Math.PI * hz / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
    const b0 = (1 + c) / 2 / a0, b1 = -(1 + c) / a0, b2 = b0, a1 = -2 * c / a0, a2 = (1 - al) / a0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; ++i) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; }
  }
  return x;
}
const bhCache = new Map();
/** The four-term Blackman-Harris window (sidelobes 92 dB down), its sum. */
function bh(n) {
  if (bhCache.has(n)) return bhCache.get(n);
  const w = new Float64Array(n); let s = 0;
  for (let i = 0; i < n; ++i) { const a = 2 * Math.PI * i / (n - 1); w[i] = 0.35875 - 0.48829 * Math.cos(a) + 0.14128 * Math.cos(2 * a) - 0.01168 * Math.cos(3 * a); s += w[i]; }
  const r = { w, s }; bhCache.set(n, r); return r;
}
/** The magnitude spectrum (dB re a full-scale sine) of W samples from at, zero-padded to N. */
function spectrum(x, at, W, N) {
  const { w, s } = bh(W), re = new Float64Array(N), im = new Float64Array(N);
  for (let j = 0; j < W; ++j) { const i = at + j; re[j] = (i >= 0 && i < x.length ? x[i] : 0) * w[j]; }
  fft(re, im);
  const db = new Float64Array(N / 2), g = 2 / s;
  for (let b = 0; b < N / 2; ++b) db[b] = 10 * Math.log10((re[b] * re[b] + im[b] * im[b]) * g * g + 1e-20);
  return db;
}
/** The peak in db near bin b0 (within +-r bins): its bin (fractional, parabolic) and level. */
function peakNear(db, b0, r) {
  let best = -1, bv = -1e9;
  const lo = Math.max(1, Math.floor(b0 - r)), hi = Math.min(db.length - 2, Math.ceil(b0 + r));
  for (let b = lo; b <= hi; ++b) if (db[b] > bv && db[b] >= db[b - 1] && db[b] >= db[b + 1]) { bv = db[b]; best = b; }
  if (best < 0) return null;
  const a = db[best - 1], c = db[best + 1], d = (a - c) / (2 * (a - 2 * bv + c) || 1);
  return { bin: best + Math.max(-0.5, Math.min(0.5, d)), db: bv - 0.25 * (a - c) * d };
}

// ---- the attack: what is not the partials

export const BURST_HZ = [125, 250, 500, 1000, 2000, 4000, 8000]; // octave bands
export const BURST_WIN = [[0, 0.015], [0.015, 0.04], [0.04, 0.08]]; // s after the onset
/**
 * The attack's residual: the note from 10 ms before its onset to 100 ms after, less its partials, each taken out by
 * complex demodulation (the signal turned down by the partial's frequency, smoothed over 1.5 of its periods of f1 by
 * two running means, and the partial so found taken away; twice over, the loudest first). What is left is the pluck's
 * noise (flesh, nail, pick leaving the string), the body's knock, and whatever of the partials the smoothing could not
 * follow (the same measure on a render leaves the same, so a fit against it is fair). Returns the residual's power in
 * octave bands (BURST_HZ) in each window of BURST_WIN, dB re a full-scale sine; null for a band too low to see.
 */
export function burstOf(x, sr, on, freqs, f1, demod = false) {
  const pre = Math.round(0.01 * sr), len = Math.round(0.1 * sr) + pre, a0 = on - pre;
  const r = new Float64Array(len); for (let i = 0; i < len; ++i) { const k = a0 + i; r[i] = k >= 0 && k < x.length ? x[k] : 0; }
  const L = Math.max(8, Math.min(Math.round(0.03 * sr), Math.round(1.5 * sr / f1))), h = Math.max(1, L >> 1);
  const box = (v, n) => { const o = new Float64Array(v.length); let s = 0; for (let i = 0; i < v.length; ++i) { s += v[i]; if (i >= n) s -= v[i - n]; o[i] = s / n; }
    const sh = n >> 1, out = new Float64Array(v.length); for (let i = 0; i < v.length; ++i) out[i] = o[Math.min(v.length - 1, i + sh)]; return out; };
  const fs = freqs.filter(f => f < 0.45 * sr).slice(0, 600);
  // (the partials start at the onset: each envelope is smoothed over the samples from the onset on only, the running
  // means divided by the share of their span that is after it, so a partial that steps in at the onset is followed
  // and not smeared before it)
  const u = new Float64Array(len); for (let i = pre; i < len; ++i) u[i] = 1;
  const us = box(box(u, h), h);
  // (2026-12-16: the partials' removal leaves more of the render's sharp onset than of a recording's, and a fit against it
  // chased that: the attack is measured whole, partials and all (demod false). What the partials hold in a band the burst
  // cannot change; where they are weak, the first 40 ms are the pluck's noise and the knock)
  for (let pass = 0; pass < (demod ? 2 : 0); ++pass)
    for (const f of fs) {
      const w = 2 * Math.PI * f / sr, cr = new Float64Array(len), ci = new Float64Array(len);
      for (let i = pre; i < len; ++i) { cr[i] = r[i] * Math.cos(w * i); ci[i] = -r[i] * Math.sin(w * i); }
      const er = box(box(cr, h), h), ei = box(box(ci, h), h);
      for (let i = pre; i < len; ++i) { const g = us[i] > 0.05 ? 1 / us[i] : 0; r[i] -= 2 * g * (er[i] * Math.cos(w * i) - ei[i] * Math.sin(w * i)); }
    }
  return BURST_WIN.map(([t0, t1]) => {
    const s0 = pre + Math.round(t0 * sr), n = Math.round((t1 - t0) * sr), N = 1 << Math.ceil(Math.log2(Math.max(n, 2048)));
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let j = 0; j < n; ++j) re[j] = r[s0 + j] || 0;
    fft(re, im);
    return BURST_HZ.map(fc => {
      const lo = Math.ceil(fc / Math.SQRT2 * N / sr), hi = Math.floor(fc * Math.SQRT2 * N / sr);
      if (fc * Math.SQRT2 > 0.45 * sr || hi <= lo) return null;
      let e = 0; for (let b = lo; b <= hi; ++b) e += re[b] * re[b] + im[b] * im[b];
      return +(10 * Math.log10(2 * e / (N * n) + 1e-20) + 3).toFixed(1); // (the mean power a sample, dB re a full-scale sine)
    });
  });
}

// ---- small fits

/** Least squares line y = a + b x (weights w): { a, b }. */
function line(xs, ys, ws = null) {
  let S = 0, Sx = 0, Sy = 0, Sxx = 0, Sxy = 0;
  for (let i = 0; i < xs.length; ++i) { const w = ws ? ws[i] : 1; S += w; Sx += w * xs[i]; Sy += w * ys[i]; Sxx += w * xs[i] * xs[i]; Sxy += w * xs[i] * ys[i]; }
  const d = S * Sxx - Sx * Sx;
  if (!(Math.abs(d) > 1e-30)) return { a: S ? Sy / S : 0, b: 0 };
  return { a: (Sxx * Sy - Sx * Sxy) / d, b: (S * Sxy - Sx * Sy) / d };
}
/** Nelder and Mead's simplex on f over p (steps st), n iterations: the best point. */
export function simplex(f, p, st, n = 200) {
  const d = p.length; let P = [p.slice()]; for (let i = 0; i < d; ++i) { const q = p.slice(); q[i] += st[i]; P.push(q); }
  let F = P.map(f);
  for (let it = 0; it < n; ++it) {
    const o = F.map((v, i) => i).sort((a, b) => F[a] - F[b]); P = o.map(i => P[i]); F = o.map(i => F[i]);
    const c = new Array(d).fill(0); for (let i = 0; i < d; ++i) for (let j = 0; j < d; ++j) c[j] += P[i][j] / d;
    const at = t => c.map((v, j) => v + t * (P[d][j] - v));
    const r = at(-1), fr = f(r);
    if (fr < F[0]) { const e = at(-2), fe = f(e); if (fe < fr) { P[d] = e; F[d] = fe; } else { P[d] = r; F[d] = fr; } }
    else if (fr < F[d - 1]) { P[d] = r; F[d] = fr; }
    else { const k = at(0.5), fk = f(k); if (fk < F[d]) { P[d] = k; F[d] = fk; } else { for (let i = 1; i <= d; ++i) { P[i] = P[i].map((v, j) => P[0][j] + 0.5 * (v - P[0][j])); F[i] = f(P[i]); } } }
  }
  const b = F.indexOf(Math.min(...F)); return { p: P[b], f: F[b] };
}

/**
 * A partial's envelope (times t, levels dB) as two decays: 20 log10(A1 e^(-s1 t) + A2 e^(-s2 t)), the powers summed
 * (the beat between them averaged out). Returns { L0, s1, s2, r } (L0 the sum's level at t = 0, dB; r the slow one's
 * level at 0 against the fast one's, dB; s1 >= s2) and the single line's { s, a } for comparison.
 */
export function twoDecays(t, L) {
  const one = line(t, L), s = -one.b / 8.686;
  if (t.length < 6 || t[t.length - 1] - t[0] < 0.25) return { L0: one.a, s1: s, s2: s, r: -40, one: s, rms: 0 };
  const model = (p, ti) => { const a1 = Math.pow(10, p[0] / 10) * Math.exp(-2 * p[2] * ti), a2 = Math.pow(10, p[1] / 10) * Math.exp(-2 * p[3] * ti); return 10 * Math.log10(a1 + a2 + 1e-30); };
  const err = p => { if (p[2] < 0 || p[3] < -0.02 || p[3] > p[2] || p[1] - p[0] > 20 || p[1] - p[0] < -45) return 1e9; let e = 0; for (let i = 0; i < t.length; ++i) { const d = model(p, t[i]) - L[i]; e += Math.abs(d) < 3 ? d * d : 6 * Math.abs(d) - 9; } return e / t.length; };
  // start from the early line and the late line
  const k = Math.max(3, Math.floor(t.length * 0.3)), early = line(t.slice(0, k), L.slice(0, k)), late = line(t.slice(-k), L.slice(-k));
  const s1 = Math.max(0.01, -early.b / 8.686), s2 = Math.max(0, Math.min(s1, -late.b / 8.686));
  let best = simplex(err, [early.a, late.a, s1, s2], [3, 3, s1 * 0.3 + 0.05, s2 * 0.3 + 0.02], 400);
  const b2 = simplex(err, [one.a, one.a - 10, s * 1.5 + 0.05, s * 0.5], [3, 3, s * 0.3 + 0.05, s * 0.2 + 0.02], 400);
  if (b2.f < best.f) best = b2;
  const [l1, l2, a, b] = best.p;
  return { L0: 10 * Math.log10(Math.pow(10, l1 / 10) + Math.pow(10, l2 / 10)), s1: a, s2: b, r: l2 - l1, one: s, rms: Math.sqrt(best.f) };
}

// ---- one note

/**
 * One note from t0 (its pluck, seconds) to t1 in x (high-passed already), its key `key` (the nominal, the pitch is
 * found near it). maxN partials at most, up to fmax. Returns the measurements, or null when no tone is found.
 */
export function analyseNote(x, sr, t0, t1, key, { maxN = 40, fmax = 10000, minDur = 0.5 } = {}) {
  if (t1 - t0 < minDur) return null;
  const a0 = Math.round(t0 * sr), a1 = Math.min(x.length, Math.round(t1 * sr));
  // the pluck: the first 1 ms frame within 30 dB of the note's peak (the onset searched 60 ms either side of t0)
  let pk = 0; for (let i = Math.max(0, a0 - Math.round(0.06 * sr)); i < Math.min(a1, a0 + Math.round(0.3 * sr)); ++i) pk = Math.max(pk, Math.abs(x[i]));
  let on = a0; for (let i = Math.max(0, a0 - Math.round(0.06 * sr)); i < a1; ++i) if (Math.abs(x[i]) > pk * 0.03) { on = i; break; }
  // its level: the 10 ms RMS's peak, and the mean power over the first half second
  const hop = Math.round(sr * 0.01); let peakDb = -200, e05 = 0;
  for (let i = on; i + hop < Math.min(a1, on + Math.round(sr * 0.5)); i += hop) { let s = 0; for (let j = 0; j < hop; ++j) s += x[i + j] * x[i + j]; peakDb = Math.max(peakDb, 10 * Math.log10(s / hop + 1e-20)); e05 += s; }
  const rms05Db = 10 * Math.log10(e05 / (0.5 * sr) + 1e-20);
  // the pitch: a 1 s look from 100 ms in, the harmonic sum over cents about the nominal
  const nominal = 440 * 2 ** ((key - 69) / 12);
  const Wl = Math.min(Math.round(sr * 1.0), a1 - on - Math.round(0.1 * sr));
  if (Wl < sr * 0.2) return null;
  const NL = 1 << Math.ceil(Math.log2(Wl * 4)), S = spectrum(x, on + Math.round(0.1 * sr), Wl, NL), bin = sr / NL;
  // (the spectrum read at each candidate's partials exactly, between bins straight: a 1 s window's main lobe is a few
  // hertz wide, so a candidate off the partials reads low)
  const at = f => { const b = f / bin, i = Math.floor(b); return i + 1 < S.length ? S[i] + (S[i + 1] - S[i]) * (b - i) : -200; };
  let f1 = nominal, best = -1e9;
  for (let c = -90; c <= 90; c += 1) {
    const f = nominal * 2 ** (c / 1200); let s = 0;
    for (let n = 1; n <= 6; ++n) s += Math.max(at(n * f * Math.sqrt(1 + 3e-5 * n * n)), -110);
    if (s > best) { best = s; f1 = f; }
  }
  { const p = peakNear(S, f1 / bin, 3); if (p && p.db > best / 6 - 30) f1 = p.bin * bin; } // (the fundamental's own peak, where it stands)
  // the partials in that look: each found near n f1 sqrt(1 + B n^2), B refined as they are found
  let B = 0; const found = [];
  for (let n = 1; n <= maxN; ++n) {
    const fe = n * f1 * Math.sqrt(1 + B * n * n);
    if (fe > Math.min(fmax, sr * 0.45)) break;
    const p = peakNear(S, fe / bin, Math.max(2, 0.04 * f1 / bin));
    if (!p) continue;
    found.push({ n, f: p.bin * bin, db: p.db });
    const ok = found.filter(q => q.db > found[0].db - 60 || q.n < 4);
    if (ok.length >= 4) { const r = line(ok.map(q => q.n * q.n), ok.map(q => (q.f / q.n) ** 2)); if (r.a > 0) { f1 = Math.sqrt(r.a); B = Math.max(0, Math.min(1e-3, r.b / r.a)); } }
  }
  if (found.length < 2) return null;
  // the floor between the partials in the same look: a partial counts when it stands 12 dB over the floor about it
  const floorAt = f => { const xs = []; for (const d of [-0.5, 0.5]) { const b = Math.round((f + d * f1) / bin); if (b > 0 && b < S.length) xs.push(S[b]); } return xs.length ? Math.max(...xs) : -200; };
  // each partial's envelope: frames of W (at least 5 periods, 46 ms), every 10 ms to 0.6 s, every 40 ms after
  const W = Math.round(sr * Math.max(0.046, 5 / f1)), N = 1 << Math.ceil(Math.log2(W * 2)), bw = sr / N;
  const frames = [];
  for (let t = 0.012; on + Math.round(t * sr) + W < a1 && t < 12; t += t < 0.6 ? 0.01 : 0.04) frames.push(t);
  const env = found.map(() => ({ t: [], L: [], fl: [] }));
  for (const t of frames) {
    const D = spectrum(x, on + Math.round(t * sr) - (W >> 1), W, N); // (centred on t)
    found.forEach((q, i) => {
      const p = peakNear(D, q.f / bw, 1.5);
      const lv = p ? p.db : D[Math.round(q.f / bw)];
      let fl = -200; for (const d of [-0.5, 0.5]) { const b = Math.round((q.f + d * f1) / bw); if (b > 0 && b < D.length) fl = Math.max(fl, D[b]); }
      env[i].t.push(t); env[i].L.push(lv); env[i].fl.push(fl);
    });
  }
  const parts = [];
  found.forEach((q, i) => {
    const e = env[i]; if (!e.t.length) return;
    // the floor: the noise between the partials late in the note (its lowest tenth), and the recording's own
    const fls = [...e.fl].sort((a, b) => a - b), floor = fls[Math.floor(fls.length * 0.1)] ?? -200;
    // the envelope from its peak in the first 80 ms on, while it stands 10 dB over the floor (the first time it falls under ends it)
    let i0 = 0; for (let j = 0; j < e.t.length && e.t[j] < 0.08; ++j) if (e.L[j] > e.L[i0]) i0 = j;
    const ts = [], Ls = [];
    for (let j = i0; j < e.t.length; ++j) { if (e.L[j] < floor + 10) break; ts.push(e.t[j]); Ls.push(e.L[j]); }
    if (ts.length < 4 || Ls[0] < floor + 20) return;
    const d = twoDecays(ts, Ls);
    parts.push([q.n, +q.f.toFixed(2), +d.L0.toFixed(1), +d.s1.toFixed(3), +d.s2.toFixed(3), +d.r.toFixed(1), +(ts[ts.length - 1]).toFixed(2), +e.L[i0].toFixed(1), +d.rms.toFixed(2)]);
  });
  // the knock: the first 150 ms between the partials (bins further than 15 % of f1 from any), third-octave bands
  const BANDS = []; for (let f = 50; f <= 2100; f *= 2 ** (1 / 3)) BANDS.push(f);
  const Wk = Math.round(sr * 0.15), Nk = 1 << Math.ceil(Math.log2(Wk)), K = spectrum(x, on - Math.round(0.002 * sr), Wk, Nk), bk = sr / Nk;
  const knock = BANDS.map(fc => {
    let s = 0, c = 0;
    for (let b = Math.ceil(fc * 2 ** (-1 / 6) / bk); b * bk < fc * 2 ** (1 / 6); ++b) {
      const f = b * bk, nn = Math.max(1, Math.round(f / f1)), fp = nn * f1 * Math.sqrt(1 + B * nn * nn);
      if (Math.abs(f - fp) < 0.15 * f1) continue;
      s += 10 ** (K[b] / 10); c++;
    }
    return c ? +(10 * Math.log10(s / c)).toFixed(1) : null;
  });
  // the body's low modes, finer: the first 250 ms between the partials, every 24th of an octave from 60 to 700 Hz (each
  // point the power mean of the bins within it that are further than 12 % of f1 from a partial; null where none is)
  const Wf = Math.round(sr * 0.25), Nf = 1 << Math.ceil(Math.log2(Wf * 2)), Kf = spectrum(x, on - Math.round(0.002 * sr), Wf, Nf), bf = sr / Nf;
  const fine = [];
  for (let f0 = 60; f0 <= 700; f0 *= 2 ** (1 / 24)) {
    let s = 0, c = 0;
    for (let b = Math.ceil(f0 * 2 ** (-1 / 48) / bf); b * bf < f0 * 2 ** (1 / 48); ++b) {
      const f = b * bf, nn = Math.max(1, Math.round(f / f1)), fp = nn * f1 * Math.sqrt(1 + B * nn * nn);
      if (Math.abs(f - fp) < 0.12 * f1) continue;
      s += 10 ** (Kf[b] / 10); c++;
    }
    fine.push(c ? +(10 * Math.log10(s / c)).toFixed(1) : null);
  }
  // the attack's residual (burstOf): the found partials, then the rest of the series as the found ones' stiffness has it
  const freqs = found.map(q => q.f); for (let n = found.length ? found[found.length - 1].n + 1 : 1; n <= 600; ++n) { const f = n * f1 * Math.sqrt(1 + B * n * n); if (f > 0.45 * sr) break; freqs.push(f); }
  // (its onset found finer: from the first sample over 3 % of the peak back while the signal stands over the noise
  // before it, 5 ms at most: the partials step in there, and the residual is taken from there)
  let on2 = on; { let nz = 0, c = 0; for (let i = Math.max(0, on - Math.round(0.03 * sr)); i < on - Math.round(0.006 * sr); ++i) { nz += x[i] * x[i]; ++c; }
    const thr = Math.max(4 * Math.sqrt(c ? nz / c : 0), pk * 1e-4);
    for (let i = on; i > on - Math.round(0.005 * sr) && i > 0; --i) { if (Math.abs(x[i - 1]) < thr && Math.abs(x[i - 2] ?? 0) < thr) { on2 = i; break; } on2 = i - 1; } }
  const burst = burstOf(x, sr, on2, freqs, f1);
  return {
    fine, burst,
    t0: +(on / sr).toFixed(3), dur: +((a1 - on) / sr).toFixed(2), f1: +f1.toFixed(3), cents: +(1200 * Math.log2(f1 / nominal)).toFixed(1), B: +B.toExponential(3),
    peakDb: +peakDb.toFixed(1), rms05Db: +rms05Db.toFixed(1), floorDb: +(Math.min(...found.map(q => floorAt(q.f)))).toFixed(1),
    parts, // [n, f Hz, L0 dB, s1, s2, r dB, last s, peak dB, fit rms dB]
    knock, knockHz: BANDS.map(f => +f.toFixed(0)),
  };
}

// ---- the recordings

/** The notes of a recording of several, one after another: onsets where the 5 ms level jumps 15 dB in 30 ms. */
export function onsets(x, sr, { jump = 15, gap = 0.35, within = 22 } = {}) {
  const hop = Math.round(sr * 0.005), lv = [];
  for (let i = 0; i + hop <= x.length; i += hop) { let s = 0; for (let j = 0; j < hop; ++j) s += x[i + j] * x[i + j]; lv.push(10 * Math.log10(s / hop + 1e-20)); }
  const sorted = [...lv].sort((a, b) => a - b), floor = sorted[Math.floor(sorted.length * 0.05)], top = sorted[sorted.length - 1];
  const cand = []; let last = -1e9;
  for (let i = 6; i < lv.length; ++i) {
    const before = Math.min(...lv.slice(i - 6, i)), now = Math.max(...lv.slice(i, i + 2));
    if (now - before > jump && now > Math.max(floor + 25, top - 50) && (i - last) * 0.005 > gap) { cand.push(i); last = i; }
  }
  // a pluck reaches near the loudest of its file's: the chamber's knocks and the player's noises (40 dB and more under
  // the notes, between and under them) do not
  const peakOf = i => Math.max(...lv.slice(i, i + 40));
  const out = cand.filter(i => peakOf(i) > top - within).map(i => i * 0.005 - 0.01);
  return { at: out, floor, top };
}

export function decode(file) {
  if (!/\.flac$/i.test(file)) return readAudio(readFileSync(file));
  const dir = join(CACHE, 'guitar-wav'); mkdirSync(dir, { recursive: true });
  const out = join(dir, basename(file).replace(/[^A-Za-z0-9#_.-]/g, '_').replace(/\.flac$/i, '.wav'));
  if (!existsSync(out)) execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', file, '-c:a', 'pcm_s24le', out]);
  return readAudio(readFileSync(out));
}
// a set's folder: under the references, in the first folder named from `prefix`, the first folder (it or one under it,
// four deep at most) that `test` takes (the sets are found by their kind and their layout, not named here)
function findRef(ref, prefix, test) {
  const look = (d, depth) => { if (test(d)) return d; if (depth >= 4) return null; for (const f of readdirSync(d).sort()) { const p = join(d, f); if (statSync(p).isDirectory()) { const got = look(p, depth + 1); if (got) return got; } } return null; };
  for (const top of readdirSync(ref).sort()) if (top.startsWith(prefix) && statSync(join(ref, top)).isDirectory()) { const got = look(join(ref, top), 0); if (got) return got; }
  throw new Error('no ' + prefix + '* set under ' + ref);
}
function walk(dir) { const out = []; for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) out.push(...walk(p)); else out.push(p); } return out; }

// each set: its files, and for each file its notes [{ key, string, fret, dyn, take, t0, t1 }] (t0 null: find the onsets)
const DYN = { pp: 'pp', mf: 'mf', ff: 'ff', p: 'pp', mp: 'mp', f: 'ff', vl1: 'pp', vl2: 'mp', vl3: 'mf', vl4: 'ff' };
const SUL = { sulE: 0, sulA: 1, sulD: 2, sulG: 3, sulB: 4, sul_E: 5 };
/** The open string a first-position player takes a key on: the highest whose open note is at or under it. */
export function firstPosition(key, open = OPEN.guitar) { let s = 0; for (let i = 0; i < open.length; ++i) if (open[i] <= key) s = i; return s; }
export const SETS = {
  // the reference: anechoic, every fret of every string, pp mf ff, level kept (runs to be cut)
  nylon: { dir: ref => findRef(ref, 'classical-', d => basename(d) === 'dynamics'), hp: 40, files(dir) {
    return walk(dir).filter(f => /\.aif$/.test(f)).map(f => {
      const m = /Guitar\.(pp|mf|ff)\.(sul_?[EADGB])\.([A-G]b?\d)([A-G]b?\d)?\.aif$/.exec(basename(f)); if (!m) return null;
      const s = SUL[m[2]], k0 = keyOf(m[3]), k1 = m[4] ? keyOf(m[4]) : k0;
      const notes = []; for (let k = k0; k <= k1; ++k) notes.push({ key: k, string: s, fret: k - OPEN.guitar[s], dyn: m[1] });
      return { file: f, notes, run: true };
    }).filter(Boolean);
  } },
  // the only flat-top steel-string: one level, cut short (attack and early decay only); the string is a guess
  steel: { dir: ref => findRef(ref, 'steel-', () => true), hp: 40, files(dir) {
    return walk(dir).filter(f => /GM2_(\d+)_.*\.wav$/.test(f)).map(f => {
      const k = +/GM2_(\d+)_/.exec(basename(f))[1], s = firstPosition(k);
      return { file: f, notes: [{ key: k, string: s, fret: k - OPEN.guitar[s], dyn: 'mf' }] };
    });
  } },
  // a solid-body electric through its bridge pickup, direct: long decays, the string named, normalised (no level)
  electric: { dir: ref => findRef(ref, 'electric-', d => basename(d) === 'bridge' && readdirSync(d).some(f => /_s\d(_soft)?_\d+\.flac$/.test(f))), hp: 30, files(dir) {
    return walk(dir).filter(f => /\/bridge\/.*\.flac$/.test(f)).map(f => {
      const m = /^([A-G]#?\d)_s(\d)(_soft)?_(\d+)\.flac$/.exec(basename(f)); if (!m) return null;
      const k = keyOf(m[1]), s = +m[2] - 1; // (s1 the lowest)
      return { file: f, notes: [{ key: k, string: s, fret: k - OPEN.guitar[s], dyn: m[3] ? 'pp' : 'mf', take: +m[4] }] };
    }).filter(Boolean);
  } },
  // a finger-played electric bass, four dynamics, level kept; names an octave above the sound
  bass: { dir: ref => findRef(ref, 'bass-', d => basename(d) === 'reg'), hp: 20, open: OPEN.bass, files(dir) {
    return walk(dir).filter(f => /\.wav$/.test(f)).map(f => {
      const m = /_([a-g]b?\d)_(p|mp|mf|f)_rr(\d)\.wav$/.exec(basename(f)); if (!m) return null;
      const k = keyOf(m[1]) - 12, s = firstPosition(k, OPEN.bass);
      return { file: f, notes: [{ key: k, string: s, fret: k - OPEN.bass[s], dyn: DYN[m[2]], take: +m[3] }] };
    }).filter(Boolean);
  } },
  // the other bass, played with a pick, direct: one note a semitone E1 to E2, files named by pitch class (the
  // instrument's own map: E the lowest), normalised (no level)
  picked: { dir: ref => findRef(ref, 'bass-', d => basename(d) === 'pick'), hp: 20, open: OPEN.bass, files(dir) {
    const PC = ['E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B', 'C', 'C#', 'D', 'D#'];
    return walk(dir).filter(f => /\.flac$/.test(f)).map(f => {
      const n = basename(f).replace(/\.flac$/, ''), k = n === 'E2' ? 40 : 28 + PC.indexOf(n); if (k < 28) return null;
      const s = firstPosition(k, OPEN.bass);
      return { file: f, notes: [{ key: k, string: s, fret: k - OPEN.bass[s], dyn: 'mf' }] };
    }).filter(Boolean);
  } },
  // a double bass plucked, in fifths (C1 G1 D2 A2), p m f with up to four takes, long notes, levels kept
  upright: { dir: ref => findRef(ref, 'upright-', d => basename(d) === 'pizz' && readdirSync(d).some(f => /^pizz_[a-g]b?\d_[pmf][a-d]\.wav$/.test(f))), hp: 20, open: OPEN.upright, files(dir) {
    return readdirSync(dir).map(f => {
      const m = /^pizz_([a-g]b?\d)_([pmf])([a-d])\.wav$/.exec(f); if (!m) return null;
      const k = keyOf(m[1]), s = firstPosition(k, OPEN.upright);
      return { file: join(dir, f), notes: [{ key: k, string: s, fret: k - OPEN.upright[s], dyn: { p: 'pp', m: 'mf', f: 'ff' }[m[2]], take: 'abcd'.indexOf(m[3]) }] };
    }).filter(Boolean);
  } },
  // an archtop through its microphone, four dynamics, short
  archtop: { dir: ref => findRef(ref, 'archtop-', d => basename(d) === 'acoustic'), hp: 40, files(dir) {
    return walk(dir).filter(f => /\.wav$/.test(f)).map(f => {
      const m = /^([a-g]b?\d)_(vl\d)_rr(\d)_1\.wav$/.exec(basename(f)); if (!m) return null;
      const k = keyOf(m[1]), s = firstPosition(k);
      return { file: f, notes: [{ key: k, string: s, fret: k - OPEN.guitar[s], dyn: DYN[m[2]], take: +m[3] }] };
    }).filter(Boolean);
  } },
};

/** A file's notes, measured. A run's notes are cut at its onsets and matched to its names in order (by pitch). */
export function measureFile(entry, set) {
  const { sr, data } = decode(entry.file);
  const x = highpass(Float64Array.from(data), sr, set.hp ?? 40);
  const out = [];
  if (!entry.run) {
    const { at } = onsets(x, sr);
    const t0 = at.length ? at[0] : 0, n = entry.notes[0];
    const r = analyseNote(x, sr, t0, x.length / sr, n.key, { minDur: 0.4 });
    if (r) out.push({ ...n, file: basename(entry.file), ...r });
    return out;
  }
  // a run: each onset its own note to the next; the key from the order, kept only when the pitch agrees (within 60 c
  // of the recording's tuning, which the first notes set)
  const { at } = onsets(x, sr);
  const keys = entry.notes.map(n => n.key);
  let j = 0;
  for (let i = 0; i < at.length && j < keys.length; ++i) {
    const t1 = i + 1 < at.length ? at[i + 1] - 0.02 : x.length / sr;
    // which of the names still to come this is: try the next three
    let got = null;
    for (let k = j; k < Math.min(keys.length, j + 3) && !got; ++k) {
      const r = analyseNote(x, sr, at[i], t1, keys[k]);
      if (r && Math.abs(r.cents + 45) < 50) { got = { r, k }; } // (this guitar sits about 45 c under A440: section 3.1)
    }
    if (!got) continue;
    out.push({ ...entry.notes[got.k], file: basename(entry.file), ...got.r });
    j = got.k + 1;
  }
  return out;
}

async function main(argv) {
  const arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
  if (arg('wav')) {
    const { sr, data } = readAudio(readFileSync(arg('wav')));
    const x = highpass(Float64Array.from(data), sr, +arg('hp', 30));
    const r = analyseNote(x, sr, +arg('t0', 0), x.length / sr, +arg('key', 60));
    console.log(JSON.stringify(r, null, 1));
    return;
  }
  const name = arg('set', 'nylon'), set = SETS[name];
  if (!set) throw new Error('--set is one of ' + Object.keys(SETS).join(', '));
  const dir = set.dir(arg('ref', REF)), only = arg('only');
  let files = set.files(dir); if (only) files = files.filter(f => f.file.includes(only));
  const all = [];
  for (const f of files) {
    const t = Date.now(), got = measureFile(f, set);
    all.push(...got);
    const want = f.notes.length;
    process.stderr.write(`${basename(f.file)}: ${got.length}/${want} notes (${((Date.now() - t) / 1000).toFixed(1)} s)\n`);
  }
  mkdirSync(CACHE, { recursive: true });
  const out = arg('out', join(CACHE, 'guitar-' + name + '.json'));
  writeFileSync(out, JSON.stringify({ set: name, made: new Date().toISOString(), notes: all }));
  console.log(`${all.length} notes measured: ${out}`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2)).catch(e => { console.error(e); process.exit(1); });
