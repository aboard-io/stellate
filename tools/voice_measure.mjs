// VOICE MEASURE: what a sung note or phrase does, measured the same way for a recording of a real singer (a WAV) and for
// the engine's singers rendered through the shipped wasm (ui/s88engine.wasm). The diagnosis it serves is
// docs/VOICE-MEASURED.md; the references are outside the repo (VocalSet and the rest, ~/dev/stellate-ref/voice). It
// reports:
//   pitch: the track (YIN), its mean and drift, the cycle-to-cycle jitter (zero crossings of the fundamental), the onset's
//     scoop and the time it takes to settle, the note-to-note transitions (time, shape, overshoot, preparation, the
//     level's dip);
//   vibrato: rate, extent (cents, half peak to peak), its regularity (how much each cycle's rate and extent vary), its
//     onset delay and growth, the rate's rise to the note's end; and whether the level, the brightness and each harmonic
//     move with it (the harmonics sweeping through the formants), how much and in what phase;
//   spectrum: harmonic levels, the tilt (dB an octave through the harmonics, and the alpha ratio), H1-H2, the singer's
//     formant (the strongest harmonic 2.5..3.5 kHz against the strongest of all; Omori's singing power ratio), the
//     formants F1..F4 and their bandwidths (LPC on the steady part, read only where f0 is under 350 Hz), the strongest
//     harmonic's number (formant tuning when f0 is over F1);
//   noise: the harmonics-to-noise ratio (period averaging: each cycle warped to a fixed length against its neighbours'
//     mean), the aspiration's pulsing (the high band's residual, how much of it falls in the loudest quarter of the
//     cycle: 1 a steady hiss, up to 4 all in a quarter), the excitation's sharpness (the same for the periodic part),
//     shimmer;
//   dynamics: tilt, H1-H2 and the singer's formant against the level (a messa di voce, or soft and loud notes pooled);
//   onsets and offsets: attack 10..90 %, the breath before the tone, the decay, the pitch's fall at the end;
//   words: the gaps (consonants and breaths) and their lengths, the share voiced, F2's transition into each vowel.
//
//   node tools/voice_measure.mjs --wav file.wav [--f0 220] [--words] [--json]
//   node tools/voice_measure.mjs --batch items.json [--out results.json] [--jobs 8]   (see batch below)
//   node tools/voice_measure.mjs --sing "Lead singer, sung" --notes "57:3" [--vel 100] [--set engine=1 --set voiceType=3]
//        [--lyric "ah"] [--vib 30] [--wav-out note.wav] [--json]          (notes "key:seconds[:vel]" one after another,
//                                                                         "r:seconds" a rest; legato when no rest)
// The analysis (measure and its parts) and the renderer (sing) are exported for tests/voice-measure.test.mjs and for
// the survey scripts.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { fft, yin, readWav, writeWav, fit, curve } from './wind_measure.mjs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import presetLibrary from '../ui/library.js';
const { named } = presetLibrary; // (a preset by the name it has or one it had)

export { readWav, writeWav };
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pow2 = n => { let p = 1; while (p < n) p <<= 1; return p; };
const db = x => 20 * Math.log10(Math.max(x, 1e-12));
const pdb = x => 10 * Math.log10(Math.max(x, 1e-24));
export const median = a => { const b = a.filter(Number.isFinite); if (!b.length) return NaN; const s = [...b].sort((x, y) => x - y), h = s.length >> 1; return s.length & 1 ? s[h] : (s[h - 1] + s[h]) / 2; };
const mean = a => { const b = a.filter(Number.isFinite); return b.length ? b.reduce((s, x) => s + x, 0) / b.length : NaN; };
const sd = a => { const b = a.filter(Number.isFinite), m = mean(b); return b.length > 1 ? Math.sqrt(b.reduce((s, x) => s + (x - m) ** 2, 0) / (b.length - 1)) : NaN; };
const r1 = x => Number.isFinite(x) ? Math.round(x * 10) / 10 : null, r2 = x => Number.isFinite(x) ? Math.round(x * 100) / 100 : null, r3 = x => Number.isFinite(x) ? Math.round(x * 1000) / 1000 : null;
const hann = n => Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / n));

// ---- filters

/** A biquad (RBJ) run over x: type 'lp' | 'hp' | 'bp', f (Hz), q. */
export function biquad(x, sr, type, f, q = Math.SQRT1_2) {
  const w = 2 * Math.PI * Math.min(f, sr * 0.45) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q);
  let b0, b1, b2;
  if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; } else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; } else { b0 = al; b1 = 0; b2 = -al; }
  const a0 = 1 + al, a1 = -2 * c, a2 = 1 - al, y = new Float64Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; ++i) { const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
  return y;
}
/** Zero phase: forward and backward. */
export function filtfilt(x, sr, type, f, q) { const a = biquad(x, sr, type, f, q).reverse(); return biquad(a, sr, type, f, q).reverse(); }

/** x resampled to rate to (after a low-pass at 0.45 of the lower rate, twice, zero phase). */
export function resampleTo(x, sr, to) {
  if (to >= sr) return Float64Array.from(x);
  let y = filtfilt(filtfilt(x, sr, 'lp', to * 0.45), sr, 'lp', to * 0.45);
  const n = Math.floor(x.length * to / sr), out = new Float64Array(n);
  for (let i = 0; i < n; ++i) { const p = i * sr / to, k = Math.floor(p), u = p - k; out[i] = (y[k] || 0) * (1 - u) + (y[k + 1] || 0) * u; }
  return out;
}

// ---- the pitch track

/**
 * f0 every hop (5 ms) by YIN, octave jumps against the running median mended, each frame's level (RMS over the YIN
 * window) and whether it is voiced. Returns frames { t, f0, ap, rms, level, voiced, cents (re A4) }.
 */
export function track(x, sr, { fmin = 60, fmax = 1500, hop = 0.005, thresh = 0.15 } = {}) {
  const W = Math.min(4096, pow2(Math.ceil(sr / fmin * 1.1))), h = Math.round(sr * hop), frames = [];
  let peak = 0;
  for (let i = 0; i < x.length; ++i) peak = Math.max(peak, Math.abs(x[i]));
  const pad = new Float64Array(x.length + 2 * W);
  pad.set(x, W);
  for (let at = 0; at + 2 * W <= pad.length; at += h) {
    let s = 0;
    for (let j = W / 2; j < W * 1.5; ++j) s += pad[at + j] ** 2;
    const rms = Math.sqrt(s / W), t = (at + W) / sr - W / sr; // (the frame's centre, in the unpadded time)
    const y = rms > peak * 1e-3 ? yin(pad, at, W, sr, fmin, fmax, thresh) : { f0: 0, ap: 1 };
    frames.push({ t, rms, level: db(rms), f0: y.f0, ap: y.ap, voiced: y.f0 > 0 && y.ap < 0.3 });
  }
  // hysteresis: a frame of middling aperiodicity (a wide vibrato's fast swing raises it) is voiced beside a voiced frame
  // whose pitch it continues (within 80 cents), both ways
  const cont = (f, g) => g.voiced && f.f0 > 0 && f.ap < 0.5 && Math.abs(1200 * Math.log2(f.f0 / g.f0)) < 80;
  for (let i = 1; i < frames.length; ++i) if (!frames[i].voiced && cont(frames[i], frames[i - 1])) frames[i].voiced = true;
  for (let i = frames.length - 2; i >= 0; --i) if (!frames[i].voiced && cont(frames[i], frames[i + 1])) frames[i].voiced = true;
  // octave errors: a frame an octave (or a fifth's double) off its neighbours' median is folded back
  const v = frames.map(f => f.voiced ? f.f0 : NaN);
  for (let i = 0; i < frames.length; ++i) {
    if (!frames[i].voiced) continue;
    const m = median(v.slice(Math.max(0, i - 20), i + 21));
    for (const k of [2, 0.5, 3, 1 / 3]) if (Math.abs(1200 * Math.log2(frames[i].f0 * k / m)) < 150 && Math.abs(1200 * Math.log2(frames[i].f0 / m)) > 500) { frames[i].f0 *= k; break; }
  }
  // a voiced frame must have voiced neighbours (single frames are YIN's noise) and be within 40 dB of the loudest
  const top = Math.max(...frames.map(f => f.level));
  for (let i = 0; i < frames.length; ++i) {
    const f = frames[i];
    if (f.voiced && (f.level < top - 40 || !((frames[i - 1]?.voiced) || (frames[i + 1]?.voiced)))) f.voiced = false;
    f.cents = f.voiced ? 1200 * Math.log2(f.f0 / 440) : NaN;
  }
  return frames;
}

/** Runs of voiced frames at least minS long: [{ i0, i1, t0, t1 }] (frame indices inclusive). */
export function voicedRuns(frames, minS = 0.08) {
  const runs = [];
  let s = -1;
  for (let i = 0; i <= frames.length; ++i) {
    const on = i < frames.length && frames[i].voiced;
    if (on && s < 0) s = i;
    if (!on && s >= 0) { if (frames[i - 1].t - frames[s].t >= minS) runs.push({ i0: s, i1: i - 1, t0: frames[s].t, t1: frames[i - 1].t }); s = -1; }
  }
  return runs;
}

/** A track's values smoothed by a running mean over w frames (NaN skipped). */
function smooth(a, w) {
  const out = new Float64Array(a.length), h = w >> 1;
  for (let i = 0; i < a.length; ++i) { let s = 0, n = 0; for (let j = Math.max(0, i - h); j <= Math.min(a.length - 1, i + h); ++j) if (Number.isFinite(a[j])) { s += a[j]; ++n; } out[i] = n ? s / n : NaN; }
  return out;
}
function runMedian(a, w) { const h = w >> 1; return Float64Array.from(a, (_, i) => median(Array.from(a.slice(Math.max(0, i - h), i + h + 1)))); }

// ---- the cycles: zero crossings of the fundamental

/**
 * The glottal cycles of x[s0 .. s1) (a steady note near f0): positive-going zero crossings of the signal band-passed
 * around f0 (zero phase), interpolated. Returns marks (fractional sample indices), each period checked against f0.
 */
export function cycles(x, sr, s0, s1, f0) {
  const seg = Float64Array.from(x.subarray ? x.subarray(s0, s1) : x.slice(s0, s1));
  let y = filtfilt(seg, sr, 'hp', f0 * 0.5);
  y = filtfilt(filtfilt(y, sr, 'lp', f0 * 1.35), sr, 'lp', f0 * 1.35);
  const marks = [];
  for (let i = 1; i < y.length; ++i) if (y[i - 1] < 0 && y[i] >= 0) marks.push(s0 + i - 1 + y[i - 1] / (y[i - 1] - y[i]));
  // drop crossings that do not make a period near the expected one
  const T = sr / f0, out = [marks[0]];
  for (let i = 1; i < marks.length; ++i) {
    const d = marks[i] - out[out.length - 1];
    if (d < 0.6 * T) continue;
    out.push(marks[i]);
  }
  return out.filter(Number.isFinite);
}

/** Jitter from the marks: local (Praat's, %), and against the 5-period running mean (the vibrato and drift left out). */
export function jitter(marks, sr) {
  const T = []; for (let i = 1; i < marks.length; ++i) T.push((marks[i] - marks[i - 1]) / sr);
  const m = median(T), good = T.map(t => t > 0.7 * m && t < 1.4 * m);
  let a = 0, n = 0, b = 0, nb = 0;
  for (let i = 1; i < T.length; ++i) if (good[i] && good[i - 1]) { a += Math.abs(T[i] - T[i - 1]); ++n; }
  for (let i = 2; i + 2 < T.length; ++i) if (good.slice(i - 2, i + 3).every(Boolean)) { const av = (T[i - 2] + T[i - 1] + T[i] + T[i + 1] + T[i + 2]) / 5; b += Math.abs(T[i] - av); ++nb; }
  const mt = mean(T.filter((_, i) => good[i]));
  return { localPct: n ? 100 * a / n / mt : NaN, ppq5Pct: nb ? 100 * b / nb / mt : NaN, periods: T.length };
}

/** One cycle of x from mark a to mark b (fractional), resampled to M points (linear). */
function cycleAt(x, a, b, M) {
  const out = new Float64Array(M), L = b - a;
  for (let j = 0; j < M; ++j) { const p = a + L * j / M, k = Math.floor(p), u = p - k; out[j] = (x[k] || 0) * (1 - u) + (x[k + 1] || 0) * u; }
  return out;
}

/**
 * Period averaging over the marks (Yumoto's HNR, leave-one-out): each cycle warped to M points, its template the mean of
 * its four neighbours (two each side), fine-aligned by up to +-3 % of the cycle. From the full band: HNR (dB); from the
 * band over hpHz: the residual's (noise's) power through the cycle (bins), its pulse ratio (the loudest quarter of the
 * cycle against the mean: 1 steady, 4 all in a quarter), the periodic part's own (the excitation's sharpness), the
 * phase of the noise's peak against the excitation's (cycles), and shimmer (local, dB, and against a 5-cycle mean).
 */
export function periodAverage(x, sr, marks, { M = 512, hpHz = 2000, bins = 16 } = {}) {
  const xf = Float64Array.from(x);
  const hi = filtfilt(xf, sr, 'hp', hpHz, 0.7);
  const nC = marks.length - 1;
  if (nC < 7) return null;
  const full = [], high = [];
  for (let i = 0; i < nC; ++i) { full.push(cycleAt(xf, marks[i], marks[i + 1], M)); high.push(cycleAt(hi, marks[i], marks[i + 1], M)); }
  const amp = full.map(c => Math.sqrt(c.reduce((s, v) => s + v * v, 0) / M));
  let Eh = 0, En = 0;
  const noiseBins = new Float64Array(bins), harmBins = new Float64Array(bins);
  let used = 0, phase = [];
  for (let i = 2; i + 2 < nC; ++i) {
    const nb = [i - 2, i - 1, i + 1, i + 2];
    // fine alignment: the shift (in points) of this cycle that best matches its neighbours' mean (full band)
    const tmp = new Float64Array(M);
    for (const k of nb) for (let j = 0; j < M; ++j) tmp[j] += full[k][j] / 4;
    let best = 0, bc = -Infinity;
    const S = Math.round(M * 0.03);
    for (let s = -S; s <= S; ++s) { let c = 0; for (let j = 0; j < M; ++j) c += full[i][(j + s + M) % M] * tmp[j]; if (c > bc) { bc = c; best = s; } }
    const L = marks[i + 1] - marks[i], sh = best / M * L;
    const cf = cycleAt(xf, marks[i] + sh, marks[i + 1] + sh, M), ch = cycleAt(hi, marks[i] + sh, marks[i + 1] + sh, M);
    const th = new Float64Array(M);
    for (const k of nb) for (let j = 0; j < M; ++j) th[j] += high[k][j] / 4;
    let ef = 0, rf = 0;
    for (let j = 0; j < M; ++j) { ef += tmp[j] * tmp[j]; rf += (cf[j] - tmp[j]) ** 2; }
    // the residual is the noise plus a quarter of the neighbours' noise: noise power = residual / 1.25; the template
    // holds a quarter of the noise too
    const n = rf / 1.25, h = Math.max(ef - n / 4, 1e-30);
    Eh += h; En += n;
    for (let j = 0; j < M; ++j) { const b = Math.floor(j * bins / M); noiseBins[b] += (ch[j] - th[j]) ** 2; harmBins[b] += th[j] * th[j]; }
    ++used;
  }
  const quarter = b => { const s = [...b].sort((p, q) => q - p), k = Math.max(1, Math.round(b.length / 4)); return mean(s.slice(0, k)) / Math.max(mean([...b]), 1e-30); };
  const argmax = b => b.indexOf(Math.max(...b));
  const shimLocal = [], shim5 = [];
  for (let i = 1; i < nC; ++i) shimLocal.push(Math.abs(db(amp[i] / amp[i - 1])));
  for (let i = 2; i + 2 < nC; ++i) { const av = (amp[i - 2] + amp[i - 1] + amp[i] + amp[i + 1] + amp[i + 2]) / 5; shim5.push(Math.abs(db(amp[i] / av))); }
  const lag = ((argmax(noiseBins) - argmax(harmBins)) / bins + 1.5) % 1 - 0.5;
  // the high band's noise against its periodic part
  const hb = noiseBins.reduce((s, v) => s + v, 0) / 1.25, hh = harmBins.reduce((s, v) => s + v, 0);
  return {
    hnrDb: pdb(Eh / Math.max(En, 1e-30)), hnrHighDb: pdb(hh / Math.max(hb, 1e-30)),
    noisePulse: quarter(noiseBins), excitation: quarter(harmBins), noiseLag: lag,
    shimmerDb: mean(shimLocal), shimmerApq5Db: mean(shim5), cycles: used,
    noiseProfile: Array.from(noiseBins, v => r2(v / Math.max(mean([...noiseBins]), 1e-30))),
  };
}

// ---- spectra

/** Power spectrum of x[at .. at+N) under window w. */
function powerSpec(x, at, N, w) {
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let j = 0; j < N; ++j) re[j] = (x[at + j] || 0) * w[j];
  fft(re, im);
  const P = new Float64Array(N / 2 + 1);
  for (let k = 0; k <= N / 2; ++k) P[k] = re[k] * re[k] + im[k] * im[k];
  return P;
}
/** Harmonic amplitudes (dB, re the frame's own scale) of f0 in P: the peak within +-0.3 f0 of each, parabolic on the log. */
function harmonicLevels(P, N, sr, f0, fmax = 8000) {
  const bin = sr / N, out = [];
  for (let h = 1; h * f0 < Math.min(fmax, sr / 2 - 2 * bin); ++h) {
    const c = h * f0 / bin, r = Math.max(1, Math.floor(0.3 * f0 / bin));
    let pk = Math.round(c);
    for (let k = Math.max(1, Math.round(c) - r); k <= Math.round(c) + r; ++k) if (P[k] > P[pk]) pk = k;
    const l = Math.log(P[pk - 1] + 1e-30), m = Math.log(P[pk] + 1e-30), rr = Math.log(P[pk + 1] + 1e-30), den = l - 2 * m + rr;
    const off = den < 0 ? 0.5 * (l - rr) / den : 0;
    out.push(10 * (m - 0.25 * (l - rr) * off) / Math.LN10);
  }
  return out;
}

/** Spectral measures from harmonic levels (dB) at f0: H1-H2, tilt (dB/oct through the harmonics to 5 kHz), singer's formant. */
export function harmonicMeasures(L, f0) {
  const out = { h1h2: L.length > 1 ? L[0] - L[1] : NaN };
  const pts = L.map((d, i) => [Math.log2((i + 1) * f0), d]).filter(p => 2 ** p[0] <= 5000);
  out.tiltDbOct = pts.length >= 3 ? fit(pts.map(p => p[0]), pts.map(p => p[1])).b : NaN;
  const top = Math.max(...L), band = L.filter((d, i) => (i + 1) * f0 >= 2500 && (i + 1) * f0 <= 3500);
  out.singersFormantDb = band.length ? Math.max(...band) - top : NaN; // (the strongest harmonic 2.5..3.5 kHz against the strongest)
  const lo = L.filter((d, i) => (i + 1) * f0 < 2000), hi = L.filter((d, i) => (i + 1) * f0 >= 2000 && (i + 1) * f0 <= 4000);
  out.sprDb = lo.length && hi.length ? Math.max(...hi) - Math.max(...lo) : NaN; // (Omori 1996)
  out.strongest = L.indexOf(top) + 1;
  return out;
}

/** Alpha ratio (dB): power 1..5 kHz against 50 Hz..1 kHz of a power spectrum. */
function alpha(P, N, sr) {
  const bin = sr / N; let lo = 0, hi = 0;
  for (let k = 1; k < P.length; ++k) { const f = k * bin; if (f >= 50 && f < 1000) lo += P[k]; else if (f >= 1000 && f < 5000) hi += P[k]; }
  return pdb(hi / Math.max(lo, 1e-30));
}

// ---- formants by LPC

/** LPC coefficients (autocorrelation, Levinson) of order p of frame x: a[0..p], a[0] = 1. */
export function lpc(x, p) {
  const r = new Float64Array(p + 1);
  for (let k = 0; k <= p; ++k) { let s = 0; for (let i = k; i < x.length; ++i) s += x[i] * x[i - k]; r[k] = s; }
  r[0] *= 1 + 1e-9; // (a little white noise: well conditioned)
  const a = new Float64Array(p + 1); a[0] = 1;
  let e = r[0];
  for (let i = 1; i <= p; ++i) {
    let acc = r[i]; for (let j = 1; j < i; ++j) acc += a[j] * r[i - j];
    const k = -acc / e, prev = Float64Array.from(a);
    for (let j = 1; j < i; ++j) a[j] = prev[j] + k * prev[i - j];
    a[i] = k; e *= 1 - k * k;
    if (e <= 0) break;
  }
  return a;
}
/** Roots of the polynomial a[0] z^p + a[1] z^(p-1) + ... + a[p] (Durand-Kerner): [[re, im]]. */
export function roots(a) {
  const p = a.length - 1, c = Array.from(a, v => v / a[0]);
  let z = Array.from({ length: p }, (_, i) => { const r = 0.9, t = 2 * Math.PI * i / p + 0.4; return [r * Math.cos(t), r * Math.sin(t)]; });
  const mul = (u, v) => [u[0] * v[0] - u[1] * v[1], u[0] * v[1] + u[1] * v[0]];
  const div = (u, v) => { const d = v[0] * v[0] + v[1] * v[1] || 1e-300; return [(u[0] * v[0] + u[1] * v[1]) / d, (u[1] * v[0] - u[0] * v[1]) / d]; };
  for (let it = 0; it < 500; ++it) {
    let moved = 0;
    z = z.map((zi, i) => {
      let num = [1, 0]; // Horner
      num = [c[0], 0];
      for (let k = 1; k <= p; ++k) { num = mul(num, zi); num[0] += c[k]; }
      let den = [1, 0];
      for (let j = 0; j < p; ++j) if (j !== i) den = mul(den, [zi[0] - z[j][0], zi[1] - z[j][1]]);
      const d = div(num, den);
      moved = Math.max(moved, Math.hypot(d[0], d[1]));
      return [zi[0] - d[0], zi[1] - d[1]];
    });
    if (moved < 1e-12) break;
  }
  return z;
}
/**
 * Formants of a frame: x resampled to 11 kHz (or the given rate), pre-emphasised, Hamming windowed, LPC of the order,
 * the poles over 90 Hz with bandwidths under 500 Hz, lowest first: [{ f, bw }].
 */
export function formantsOf(x, sr, { order = 10, rate = 11000 } = {}) {
  const y = resampleTo(x, sr, rate);
  const w = Float64Array.from(y, (v, i) => (i ? v - 0.97 * y[i - 1] : v) * (0.54 - 0.46 * Math.cos(2 * Math.PI * i / (y.length - 1))));
  const a = lpc(w, order);
  return roots(a).filter(z => z[1] > 0).map(z => ({ f: Math.atan2(z[1], z[0]) * rate / (2 * Math.PI), bw: -Math.log(Math.hypot(z[0], z[1])) * rate / Math.PI }))
    .filter(q => q.f > 90 && q.f < rate / 2 - 100 && q.bw < 500).sort((p, q) => p.f - q.f);
}

// ---- vibrato

/**
 * The vibrato of a steady stretch of frames (5 ms apart, cents): the strongest periodicity 3.5..9 Hz of the track less its
 * slow contour; then cycle by cycle (the residual's maxima and minima): each cycle's rate and extent (half its peak to
 * peak), their coefficients of variation (regularity), the extent's growth from the note's onset, the rate early
 * against late. Then the level, the centroid and each harmonic demodulated at the vibrato's rate: their depth and phase
 * against the pitch (0 degrees: up with the pitch).
 */
export function vibrato(fr, { onset = null } = {}) {
  const f = fr.filter(q => Number.isFinite(q.cents));
  if (f.length < 80) return { note: 'under 0.4 s voiced: too short' };
  const dt = f[1].t - f[0].t;
  const t = f.map(q => q.t), c = f.map(q => q.cents);
  // the slow contour: a running mean over 0.4 s (two vibrato cycles and more) twice
  const slow = smooth(smooth(c, Math.round(0.36 / dt)), Math.round(0.36 / dt));
  const y = c.map((v, i) => v - slow[i]);
  // rate by the spectrum of the residual (the middle 80 %, Hann, padded to 0.01 Hz)
  const a0 = Math.floor(y.length * 0.1), a1 = Math.ceil(y.length * 0.9), yy = y.slice(a0, a1);
  const Mz = pow2(Math.max(yy.length, Math.ceil(1 / dt / 0.01))), re = new Float64Array(Mz), im = new Float64Array(Mz), w = hann(yy.length);
  let ws = 0, v = 0;
  yy.forEach((q, i) => { re[i] = q * w[i]; ws += w[i]; v += q * q; });
  fft(re, im);
  let best = -1, bm = 0;
  for (let k = Math.ceil(3.5 * Mz * dt); k <= Math.floor(9 * Mz * dt); ++k) { const m = Math.hypot(re[k], im[k]); if (m > bm) { bm = m; best = k; } }
  const rate = best / (Mz * dt), amp = 2 * bm / ws, share = Math.min(1, (amp * amp / 2) / (v / yy.length));
  const out = { rate, extentFft: amp, share };
  // (no vibrato: under 10 cents, under 30 % of the variance, or at the search's floor; and below, cycles too uneven to be one)
  if (share < 0.3 || amp < 10 || rate < 3.6) { out.present = false; return out; }
  out.present = true;
  // cycle by cycle: extrema of the residual smoothed over a fifth of a cycle
  const ys = smooth(y, Math.max(3, Math.round(0.2 / rate / dt)));
  const ext = [];
  for (let i = 1; i + 1 < ys.length; ++i) {
    if (ys[i] > ys[i - 1] && ys[i] >= ys[i + 1]) ext.push({ i, t: t[i], v: ys[i], max: true });
    else if (ys[i] < ys[i - 1] && ys[i] <= ys[i + 1]) ext.push({ i, t: t[i], v: ys[i], max: false });
  }
  // keep alternating extrema at least a third of a cycle apart
  const ex = [];
  for (const e of ext) {
    const last = ex[ex.length - 1];
    if (!last) { ex.push(e); continue; }
    if (last.max === e.max) { if ((e.max && e.v > last.v) || (!e.max && e.v < last.v)) ex[ex.length - 1] = e; continue; }
    if (e.t - last.t < 0.3 / rate) continue;
    ex.push(e);
  }
  const rates = [], extents = [], at = [];
  for (let k = 2; k < ex.length; ++k) {
    rates.push(1 / (ex[k].t - ex[k - 2].t));
    extents.push(Math.abs(ex[k - 1].v - (ex[k].v + ex[k - 2].v) / 2) / 2);
    at.push(ex[k - 1].t);
  }
  const mid = (a, b) => at.map((x, i) => [x, i]).filter(([x]) => x >= b[0] && x <= b[1]).map(([, i]) => a[i]);
  const T0 = t[0], T1 = t[t.length - 1], core = [T0 + 0.2 * (T1 - T0), T1 - 0.1 * (T1 - T0)];
  const cr = mid(rates, core), ce = mid(extents, core);
  out.cycles = cr.length;
  out.rateCycles = median(cr);
  out.extent = median(ce);
  out.rateCvPct = 100 * sd(cr) / mean(cr);
  if (!(cr.length >= 3) || out.rateCvPct > 30) { out.present = false; return out; }
  out.extentCvPct = 100 * sd(ce) / mean(ce);
  // the rate early against late (the last third against the middle third)
  const third = (T1 - T0) / 3;
  out.rateEnd = median(mid(rates, [T1 - third, T1])) - median(mid(rates, [T0 + third, T1 - third]));
  // onset: from the note's onset (or the first voiced frame), when the extent first reaches half and 90 % of its median
  const o = onset ?? T0, full = out.extent;
  const firstAt = k => { for (let i = 0; i < extents.length; ++i) if (extents[i] >= k * full) return at[i] - o; return NaN; };
  out.onsetHalfS = firstAt(0.5);
  out.onset90S = firstAt(0.9);
  // what moves with it: demodulated at the rate over the core
  const coreIdx = f.map((q, i) => i).filter(i => t[i] >= core[0] && t[i] <= core[1]);
  const demod = get => {
    const vals = coreIdx.map(i => get(f[i])), ok = coreIdx.filter((_, k) => Number.isFinite(vals[k]));
    if (ok.length < 40) return null;
    const vv = ok.map(i => get(f[i])), tt = ok.map(i => t[i]);
    const l = fit(tt, vv), r = vv.map((q, k) => q - (l.a + l.b * tt[k]));
    let s = 0, cc = 0, var_ = 0;
    r.forEach((q, k) => { s += q * Math.sin(2 * Math.PI * rate * tt[k]); cc += q * Math.cos(2 * Math.PI * rate * tt[k]); var_ += q * q; });
    const A = 2 * Math.hypot(s, cc) / r.length;
    return { depth: 2 * A, phase: Math.atan2(cc, s), share: Math.min(1, (A * A / 2) / (var_ / r.length)) };
  };
  const p = demod(q => q.cents);
  const rel = d => d && p ? { depth: d.depth, phaseDeg: ((((d.phase - p.phase) * 180 / Math.PI) % 360) + 540) % 360 - 180, share: d.share } : null;
  out.level = rel(demod(q => q.level));          // dB peak to peak
  out.centroid = rel(demod(q => q.centroidHz));   // Hz peak to peak
  const H = [];
  for (let h = 0; h < 12; ++h) { const d = rel(demod(q => q.harm?.[h])); if (d) H.push({ h: h + 1, ...d }); }
  out.harmonics = H;
  if (H.length) {
    out.harmAmDb = median(H.map(q => q.depth));
    // the phases' spread: 0 all together (the whole spectrum moving as one), 1 every way
    const cx = mean(H.map(q => Math.cos(q.phaseDeg * Math.PI / 180))), cy = mean(H.map(q => Math.sin(q.phaseDeg * Math.PI / 180)));
    out.harmPhaseSpread = 1 - Math.hypot(cx, cy);
  }
  return out;
}

// ---- notes and transitions

/**
 * The notes of a voiced run: plateaus of the pitch (vibrato smoothed out over 0.2 s) within +-60 cents of their median for
 * 0.12 s at least; the transitions between neighbours: the interval, the time from 20 % to 80 % of it (on the track
 * smoothed over a vibrato cycle when there is one), its shape: the 5..95 % time over the 20..80 % (1.5 a straight line,
 * 2.1 a logistic S, more for long tails), the overshoot past the new note and the preparation against the move (cents, on the track smoothed lightly), the
 * level's dip (dB) under the louder of the two notes' means.
 */
/** A track's gaps (NaN) of at most n frames bridged straight across. */
function bridge(c, n) {
  for (let i = 1; i < c.length; ++i) if (!Number.isFinite(c[i]) && Number.isFinite(c[i - 1])) {
    let j = i; while (j < c.length && !Number.isFinite(c[j])) ++j;
    if (j < c.length && j - i <= n) for (let k = i; k < j; ++k) c[k] = c[i - 1] + (c[j] - c[i - 1]) * (k - i + 1) / (j - i + 1);
    i = j;
  }
  return c;
}
export function plateaus(frames, { minS = 0.12 } = {}) {
  const dt = frames[1].t - frames[0].t, c = bridge(frames.map(f => f.cents), 4); // (short gaps in the voicing bridged)
  const sm = smooth(runMedian(c, 5), Math.round(0.2 / dt)), notes = [];
  for (let i = 0; i < c.length; ++i) if (!Number.isFinite(c[i])) sm[i] = NaN; // (a gap in the voicing ends a note)
  let i = 0;
  while (i < sm.length) {
    if (!Number.isFinite(sm[i])) { ++i; continue; }
    let j = i;
    const win = [sm[i]];
    while (j + 1 < sm.length && Number.isFinite(sm[j + 1]) && Math.abs(sm[j + 1] - median(win.length > 200 ? win.slice(-200) : win)) < 60) win.push(sm[++j]);
    if ((j - i) * dt >= minS) notes.push({ i0: i, i1: j, t0: frames[i].t, t1: frames[j].t, cents: median(win), level: median(frames.slice(i, j + 1).map(f => f.level)) });
    i = j + 1;
  }
  // a short plateau inside a move between two notes (the smoothing's halfway) is not a note
  return notes.filter((n, k) => {
    const A = notes[k - 1], B = notes[k + 1];
    return !(A && B && n.t1 - n.t0 < 0.25 && n.t0 - A.t1 < 0.1 && B.t0 - n.t1 < 0.1 && (n.cents - A.cents) * (B.cents - n.cents) > 0);
  });
}
export function transitions(frames, { vib = 0 } = {}) {
  const dt = frames[1].t - frames[0].t, c = bridge(frames.map(f => f.cents), 16); // (a move's fast swing often reads unvoiced)
  const sm = smooth(runMedian(c, 5), Math.max(1, Math.round((vib > 0 ? 1 / vib : 0.05) / dt)));
  const notes = plateaus(frames);
  const light = smooth(c, 3), out = [];
  for (let k = 1; k < notes.length; ++k) {
    const A = notes[k - 1], B = notes[k], iv = B.cents - A.cents;
    if (Math.abs(iv) < 80 || B.i0 - A.i1 > Math.round(0.4 / dt)) continue;
    const a = Math.max(A.i0, A.i1 - Math.round(0.25 / dt)), b = Math.min(B.i1, B.i0 + Math.round(0.25 / dt));
    const u = x => (x - A.cents) / iv;
    // the crossings of 5, 20, 80 and 95 % (the last frame under each before the first over, interpolated)
    const cross = p => { for (let q = a + 1; q <= b; ++q) if (Number.isFinite(sm[q]) && Number.isFinite(sm[q - 1]) && u(sm[q]) >= p && u(sm[q - 1]) < p) return frames[q - 1].t + dt * (p - u(sm[q - 1])) / (u(sm[q]) - u(sm[q - 1])); return NaN; };
    const t05 = cross(0.05), t20 = cross(0.2), t80 = cross(0.8), t95 = cross(0.95);
    const after = Array.from(light.slice(B.i0, Math.min(B.i1, B.i0 + Math.round(0.2 / dt)) + 1)).filter(Number.isFinite);
    const before = Array.from(light.slice(Math.max(A.i0, A.i1 - Math.round(0.2 / dt)), A.i1 + 1)).filter(Number.isFinite);
    const over = after.length ? (iv > 0 ? Math.max(...after) - B.cents : B.cents - Math.min(...after)) : NaN;
    const prep = before.length ? (iv > 0 ? A.cents - Math.min(...before) : Math.max(...before) - A.cents) : NaN;
    const lv = frames.slice(A.i1 - 5, B.i0 + 6).map(f => f.level);
    out.push({ interval: iv, ms: (t80 - t20) * 1000, shape: (t95 - t05) / (t80 - t20), overshoot: vib > 0 ? NaN : over, preparation: vib > 0 ? NaN : prep, dipDb: Math.max(A.level, B.level) - Math.min(...lv), t: t20 });
  }
  return { notes: notes.length, transitions: out };
}

// ---- onsets and offsets

/** The first note's onset and the last's end: attack 10..90 % of the RMS, the sound before the tone, scoop, decay. */
export function edges(x, sr, frames) {
  const runs = plateaus(frames, { minS: 0.25 }); // (the first note and the last)
  if (!runs.length) return null;
  const R0 = runs[0], RL = runs[runs.length - 1];
  const eh = Math.round(sr * 0.002), ew = Math.round(sr * 0.01), env = [];
  for (let i = 0; i + ew <= x.length; i += eh) { let s = 0; for (let j = 0; j < ew; ++j) s += x[i + j] ** 2; env.push(Math.sqrt(s / ew)); }
  const tOf = k => k * eh / sr + ew / 2 / sr;
  const steady = median(frames.filter(f => f.t >= R0.t0 + 0.1 && f.t <= Math.min(R0.t1, R0.t0 + 0.5)).map(f => f.rms));
  const first = (v, from = 0) => { for (let k = from; k < env.length; ++k) if (env[k] >= v) return k; return -1; };
  // (the sound begins 40 dB under the steady, or 12 dB over the recording's floor, whichever is higher)
  let floor = Infinity; // (the quietest 100 ms)
  for (let k = 0; k + 50 <= env.length; k += 10) { let s = 0; for (let j = 0; j < 50; ++j) s += env[k + j] ** 2; floor = Math.min(floor, Math.sqrt(s / 50)); }
  const on = Math.max(steady * 0.01, floor * 4);
  const k01 = first(on), k10 = first(steady * 0.1), k90 = first(steady * 0.9);
  const out = { attackMs: (tOf(k90) - tOf(k10)) * 1000, soundOnset: tOf(k01), toneOnset: R0.t0, leadMs: (R0.t0 - tOf(k01)) * 1000 };
  // the scoop: the first 15 ms voiced against the first note's pitch (0.15 to 0.4 s in); when it settles within 15 cents
  const inRun = (R, a, b) => frames.filter((f, i) => i >= R.i0 && i <= R.i1 && f.t >= a && f.t <= b).map(f => f.cents);
  const st = median(inRun(R0, R0.t0 + 0.15, R0.t0 + 0.4));
  const firstC = median(frames.slice(R0.i0, R0.i0 + 3).map(f => f.cents));
  out.scoopCents = firstC - st;
  const sm = smooth(frames.map(f => f.cents), 9);
  let settle = NaN;
  for (let i = R0.i0; i < R0.i1 - 10; ++i) if (Array.from(sm.slice(i, i + 10)).every(v => Math.abs(v - st) < 15)) { settle = frames[i].t - R0.t0; break; }
  out.settleMs = settle * 1000;
  // the end: the level from 90 % to 10 % of the last run's steady RMS after its last frame over 90 %; the pitch in its last
  // 100 ms against its steady
  const stL = median(frames.filter(f => f.t >= Math.max(RL.t0, RL.t1 - 0.5) && f.t <= RL.t1 - 0.1).map(f => f.rms));
  let k = Math.round(RL.t1 * sr / eh);
  for (let q = Math.min(env.length - 1, k); q > 0; --q) if (env[q] >= 0.9 * stL) { k = q; break; }
  let k10b = -1; for (let q = k; q < env.length; ++q) if (env[q] < 0.1 * stL) { k10b = q; break; }
  out.decayMs = k10b > 0 ? (tOf(k10b) - tOf(k)) * 1000 : NaN;
  const stc = median(inRun(RL, RL.t1 - 0.4, RL.t1 - 0.15));
  out.endCents = median(frames.slice(Math.max(RL.i0, RL.i1 - 20), RL.i1 + 1).map(f => f.cents)) - stc;
  let kEnd = -1; for (let q = env.length - 1; q > 0; --q) if (env[q] > on) { kEnd = q; break; }
  out.unvoicedTailMs = (tOf(kEnd) - RL.t1) * 1000;
  return out;
}

// ---- the whole measure

/**
 * Measure a sung recording or render. opt: f0 (a hint), fmin, fmax, words (the phrase has consonants: read the gaps).
 * Every frame gets its spectrum: harmonic levels (Hann, six periods), centroid (Hz), alpha ratio. Returns
 * { frames, summary }; summary.notes is the steadiest stretch's measures, summary.runs one a voiced run.
 */
export function measure(x0, sr, opt = {}) {
  const x = Float64Array.from(x0);
  const fmin = opt.fmin ?? (opt.f0 ? opt.f0 / 2.5 : 60), fmax = opt.fmax ?? (opt.f0 ? opt.f0 * 2.5 : 1500);
  const frames = track(x, sr, { fmin, fmax });
  const voiced = frames.filter(f => f.voiced);
  const S = { duration: r2(x.length / sr), voicedShare: r2(voiced.length / Math.max(1, frames.filter(f => f.level > Math.max(...frames.map(q => q.level)) - 40).length)) };
  if (voiced.length < 20) return { frames, summary: { ...S, error: 'no pitch found' } };
  // the spectra, every frame
  const f0m = median(voiced.map(f => f.f0));
  for (const f of frames) {
    if (!f.voiced) continue;
    const N = pow2(Math.ceil(6 * sr / f.f0)), Nw = Math.round(6 * sr / f.f0), w = hann(Nw), at = Math.round(f.t * sr - Nw / 2);
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let j = 0; j < Nw; ++j) re[j] = (x[at + j] || 0) * w[j];
    fft(re, im);
    const P = new Float64Array(N / 2 + 1);
    for (let k = 0; k <= N / 2; ++k) P[k] = re[k] * re[k] + im[k] * im[k];
    f.harm = harmonicLevels(P, N, sr, f.f0, 6000);
    let s = 0, sf = 0; for (let k = 1; k < P.length; ++k) { const hz = k * sr / N; if (hz > 6000) break; s += P[k]; sf += P[k] * hz; }
    f.centroidHz = sf / Math.max(s, 1e-30);
    f.alpha = alpha(P, N, sr);
    const hm = harmonicMeasures(f.harm, f.f0);
    f.h1h2 = hm.h1h2; f.sf = hm.singersFormantDb; f.spr = hm.sprDb;
  }
  const runs = voicedRuns(frames, 0.25);
  S.f0 = r2(f0m);
  S.runs = runs.length;
  // the held notes: the pitch's plateaus (a long-tone recording holds several, legato); the steadiest is the longest,
  // read in its middle (from 0.15 s or a fifth in, to 0.1 s or a tenth before its end)
  const notes = plateaus(frames);
  const longest = notes.reduce((a, b) => (b.t1 - b.t0 > (a?.t1 - a?.t0 || 0) ? b : a), null);
  const heldNote = longest => {
    const len = longest.t1 - longest.t0, a = longest.t0 + Math.max(0.15, 0.2 * len), b = longest.t1 - Math.max(0.1, 0.1 * len);
    const st = frames.filter(f => f.voiced && f.t >= a && f.t <= b);
    const N = { from: r2(a), to: r2(b), f0: r2(median(st.map(f => f.f0))) };
    if (st.length < 20 || !st.every(f => f.harm)) return { ...N, note: 'too few voiced frames' };
    // pitch: mean and drift (cents a second of the slow contour), its wander (SD of the slow contour less the line)
    const cs = st.map(f => f.cents), ts = st.map(f => f.t), l = fit(ts, cs);
    N.meanCents = r1(mean(cs));
    N.driftCentsPerS = r1(l.b);
    const slow = smooth(cs, Math.round(0.4 / 0.005));
    N.wanderCents = r1(sd(Array.from(slow).map((v, i) => v - (l.a + l.b * ts[i]))));
    // vibrato
    const vb = vibrato(frames.filter(f => f.t >= longest.t0 && f.t <= longest.t1), { onset: longest.t0 });
    N.vibrato = vb;
    // spectrum: harmonic levels, medians over the stretch, and the measures on them
    const H = Math.min(...st.map(f => f.harm.length));
    const L = Array.from({ length: H }, (_, h) => median(st.map(f => f.harm[h])));
    const top = Math.max(...L);
    N.harmonicsDb = L.slice(0, 24).map(d => r1(d - top));
    const hm = harmonicMeasures(L, N.f0);
    Object.assign(N, { h1h2: r1(hm.h1h2), tiltDbOct: r1(hm.tiltDbOct), singersFormantDb: r1(hm.singersFormantDb), sprDb: r1(hm.sprDb), strongestHarmonic: hm.strongest });
    N.alphaDb = r1(median(st.map(f => f.alpha)));
    N.centroidHz = Math.round(median(st.map(f => f.centroidHz)));
    N.level = r1(median(st.map(f => f.level)));
    // formants: LPC over 40 ms frames every 20 ms of the stretch (order 10 at 11 kHz; read where f0 < 350 Hz)
    if (N.f0 < 350 || opt.formantsAlways) {
      const fl = Math.round(0.04 * sr), per = [[], [], [], []], bws = [[], [], [], []];
      for (let t = a; t + 0.04 <= b; t += 0.02) {
        const s0 = Math.round(t * sr), fr = formantsOf(x.subarray(s0, s0 + fl), sr, { order: opt.lpcOrder ?? 10 });
        fr.slice(0, 4).forEach((q, i) => { per[i].push(q.f); bws[i].push(q.bw); });
      }
      N.formants = per.map((p, i) => ({ f: Math.round(median(p)), bw: Math.round(median(bws[i])), sdHz: Math.round(sd(p)) }));
    } else N.formants = null;
    // the cycles: jitter, HNR, the noise's pulsing, shimmer
    const s0 = Math.round(a * sr), s1 = Math.round(b * sr);
    const marks = cycles(x, sr, s0, s1, N.f0);
    const jt = jitter(marks, sr);
    N.jitterLocalPct = r2(jt.localPct); N.jitterPpq5Pct = r2(jt.ppq5Pct);
    const pa = periodAverage(x, sr, marks, { hpHz: Math.max(2000, 4 * N.f0) });
    if (pa) Object.assign(N, { hnrDb: r1(pa.hnrDb), hnrHighDb: r1(pa.hnrHighDb), noisePulse: r2(pa.noisePulse), excitation: r2(pa.excitation), noiseLag: r2(pa.noiseLag), shimmerDb: r2(pa.shimmerDb), shimmerApq5Db: r2(pa.shimmerApq5Db) });
    return N;
  };
  if (longest) S.steady = heldNote(longest);
  // every held note (a run of 1 s or more; a long-tone recording holds several), each measured as the steadiest
  S.held = notes.filter(r => r.t1 - r.t0 >= 1).map(r => r === longest ? S.steady : heldNote(r));
  // transitions over all runs (scales, arpeggios, phrases)
  const vibRate = S.steady?.vibrato?.present ? S.steady.vibrato.rate : 0;
  const trs = [];
  let nNotes = 0;
  { const tr = transitions(frames, { vib: vibRate }); nNotes = tr.notes; trs.push(...tr.transitions); }
  S.notes = nNotes;
  if (trs.length) {
    const up = trs.filter(q => q.interval > 0), dn = trs.filter(q => q.interval < 0);
    S.transitions = {
      n: trs.length, ms: r1(median(trs.map(q => q.ms))), msUp: r1(median(up.map(q => q.ms))), msDown: r1(median(dn.map(q => q.ms))),
      shape: r2(median(trs.map(q => q.shape))), overshootCents: r1(median(trs.map(q => q.overshoot))), preparationCents: r1(median(trs.map(q => q.preparation))),
      dipDb: r1(median(trs.map(q => q.dipDb))),
      // repeats: how alike the notes' transitions are (SD of their times, ms)
      msSd: r1(sd(trs.map(q => q.ms))),
    };
  }
  // the notes' own variety: each run's (or note's) mean level and centroid, their SD
  if (runs.length > 2) {
    S.runVariety = {
      levelSdDb: r2(sd(runs.map(r => median(frames.slice(r.i0, r.i1 + 1).map(f => f.level))))),
      durSdMs: r1(1000 * sd(runs.map(r => r.t1 - r.t0))),
    };
  }
  // dynamics: over every voiced frame within 30 dB of the loudest, the tilt measures against the level (a 10 dB)
  // (each run's first 0.15 s and last 0.15 s left out: an attack's and a release's brightening is not the law)
  const inner = f => runs.some(r => f.t >= r.t0 + 0.15 && f.t <= r.t1 - 0.15);
  const dyn = voiced.filter(f => f.harm && inner(f) && f.level > Math.max(...voiced.map(q => q.level)) - 30);
  const lv = dyn.map(f => f.level), range = lv.length ? Math.max(...lv) - Math.min(...lv) : 0;
  S.dynamics = { levelRangeDb: r1(range) };
  if (range >= 8) {
    const per10 = get => { const pts = dyn.filter(f => Number.isFinite(get(f))); const q = fit(pts.map(f => f.level), pts.map(get)); return { per10dB: r2(10 * q.b), r: r2(q.r) }; };
    Object.assign(S.dynamics, { alpha: per10(f => f.alpha), h1h2: per10(f => f.h1h2), spr: per10(f => f.spr), centroidHz: per10(f => f.centroidHz) });
  }
  S.edges = edges(x, sr, frames);
  if (opt.words) S.words = words(x, sr, frames);
  return { frames, summary: S };
}

/**
 * A phrase's gaps: stretches between voiced runs, or where the level falls 15 dB under the 0.3 s around it, with their
 * lengths; how much of the phrase is voiced; F2 (LPC every 10 ms) at each vowel's start against its value 120 ms in:
 * the time it takes to come within 5 % of it.
 */
export function words(x, sr, frames) {
  const dt = frames[1].t - frames[0].t, lv = frames.map(f => f.level), loc = smooth(lv, Math.round(0.3 / dt));
  const top = Math.max(...lv), sounding = frames.map(f => f.level > top - 45);
  const gap = frames.map((f, i) => sounding[i] && (!f.voiced || lv[i] < loc[i] - 15));
  const gaps = [];
  let s = -1;
  for (let i = 0; i <= frames.length; ++i) {
    const g = i < frames.length && gap[i];
    if (g && s < 0) s = i;
    if (!g && s >= 0) { const d = (i - s) * dt; if (d >= 0.02) gaps.push({ t: frames[s].t, ms: d * 1000, voiced: frames.slice(s, i).filter(f => f.voiced).length / (i - s) }); s = -1; }
  }
  const first = sounding.indexOf(true), last = sounding.lastIndexOf(true);
  const span = (last - first) * dt;
  const out = { gaps: gaps.length, gapMs: r1(median(gaps.map(g => g.ms))), gapMsMax: r1(Math.max(...gaps.map(g => g.ms))), voicedShare: r2(frames.filter((f, i) => f.voiced && sounding[i]).length * dt / span), gapShare: r2(gaps.reduce((a, g) => a + g.ms, 0) / 1000 / span) };
  // F2 into each vowel: a vowel starts where a voiced run (of 0.15 s) begins after a gap
  const runs = voicedRuns(frames, 0.15), times = [];
  for (const r of runs) {
    const f2 = [];
    for (let t = r.t0; t <= Math.min(r.t1, r.t0 + 0.2); t += 0.01) {
      const s0 = Math.round(t * sr), fr = formantsOf(x.subarray(s0, s0 + Math.round(0.025 * sr)), sr);
      f2.push(fr[1]?.f ?? NaN);
    }
    const target = median(f2.slice(10, 20));
    if (!Number.isFinite(target)) continue;
    let k = f2.length - 1;
    for (let i = f2.length - 1; i >= 0; --i) { if (Math.abs(f2[i] - target) > 0.05 * target) { k = i + 1; break; } if (i === 0) k = 0; }
    times.push({ ms: k * 10, moved: Math.abs(f2[0] - target) });
  }
  const moving = times.filter(q => q.moved > 150);
  out.f2TransitionMs = r1(median(moving.map(q => q.ms)));
  out.f2Transitions = moving.length;
  return out;
}

// ---- the engine's singers, through the shipped wasm

// a fresh engine for every render (one left from the last render carries its state: a MONO voice, a word's place), the
// files read once
let files = null;
async function boot(sr) {
  const require = createRequire(import.meta.url);
  const S88Engine = require(join(root, 'ui/s88engine.js'));
  files ??= { wasm: readFileSync(join(root, 'ui/s88engine.wasm')), libJson: readFileSync(join(root, 'ui/samples.json'), 'utf8'), libBytes: readFileSync(join(root, 'ui/samples.wav')),
    tw: readFileSync(join(root, 'ui/tables.wav')), tjs: readFileSync(join(root, 'ui/tables.json'), 'utf8') };
  const m = await S88Engine({ wasmBinary: files.wasm, print() {}, printErr() {} });
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(sr, 128);
  const { libJson, libBytes, tw, tjs } = files;
  { const pj = str(libJson), pb = m._malloc(libBytes.length); m.HEAPU8.set(libBytes, pb); m._s88_load_library(pj, pb, libBytes.length); m._free(pj); m._free(pb); }
  { const pj = str(tjs), pb = m._malloc(tw.length); m.HEAPU8.set(tw, pb); m._s88_load_tables(pj, pb, tw.length); m._free(pj); m._free(pb); }
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); const r = m.UTF8ToString(m._s88_call(a, b)); m._free(a); m._free(b); return r; };
  return { m, call, sr };
}

/**
 * Sing through the shipped wasm: a VOICE preset (its first VOICE operator's fields overridden by set, e.g.
 * { engine: 1, voiceType: 3, choir: 1 }), the track's lyric (a word a note, in turn), notes [{ key, dur, vel }] one after
 * another (key null: a rest; a note straight after a note is held over it by overlapMs, so it is sung legato), the
 * vibrato's depth (patch.speech.vib). The track MONO (mode 1, as the songs' singers are: a sung word waits 60 ms for the
 * next note and joins it legato; mode 0 is POLY, a fresh onset each note). seq: the notes as a pattern the sequencer
 * plays (each its word, n.w or the lyric's next) instead of live MIDI. Left channel, 48 kHz.
 */
export async function sing({ preset = 'Lead singer, sung', set = {}, lyric = 'ah', notes = [{ key: 57, dur: 3 }], vel = 100, vib = null, tail = 0.6, overlapMs = 20, sr = 48000, routes = [], pressure = null, seq = false, bpm = 150, mode = 1 }) {
  const { m, call } = await boot(sr);
  const patches = JSON.parse(readFileSync(join(root, 'ui/presets/patches.json'), 'utf8'));
  const found = named(patches, preset);
  if (!found) throw new Error('no preset named ' + preset);
  const patch = JSON.parse(JSON.stringify(found.patch));
  const op = patch.ops.find(o => o && o.type === 'VOICE');
  if (!op) throw new Error(preset + ' has no VOICE operator');
  Object.assign(op, set);
  if (vib != null) patch.speech = { ...(patch.speech ?? {}), vib };
  delete patch.lyric;
  // routes { src, dst, amt } (src a name of the mod matrix's sources: PRESSURE is channel pressure, sent from pressure(t))
  const srcs = ['OFF', 'MOD ENV', 'LFO 1', 'LFO 2', 'GLOBAL LFO', 'VELOCITY', 'KEY', 'MOD WHEEL', 'RANDOM', 'AMP ENV', 'LANE', 'SINGER', 'LFO 3', 'LFO 4', 'RELEASE VEL', 'PRESSURE'];
  for (const r of routes) (patch.mod ??= []).push({ src: srcs.indexOf(r.src), dst: r.dst, amt: r.amt });
  const pc = typeof pressure === 'string' ? curve(pressure) : pressure;
  const block = 128, evs = [];
  if (seq) { // the sequencer's way (a song's notes, each with its word; notes that touch are sung legato): steps of a 16th
    const step = 60 / bpm / 4, words = lyric.split(/\s+/).filter(Boolean), pn = [];
    let s = 0, wi = 0;
    for (const n of notes) {
      const l = Math.max(1, Math.round(n.dur / step));
      if (n.key != null) pn.push({ s, n: n.key, l, v: n.vel ?? vel, p: 100, c: 0, r: 1, o: 0, w: n.w ?? words[wi++ % Math.max(1, words.length)] ?? '', ...(n.ph ? { ph: n.ph } : {}) }); // (ph: the note's own sounds, ARPAbet)
      s += l;
    }
    const len = Math.ceil((s + Math.ceil((tail + 0.5) / step)) / 16) * 16;
    call('setSong', JSON.stringify({ bpm, tracks: [{ patch, mode, midiCh: 1, sends: [0, 0, 0], patterns: [{ name: 'A', len, notes: pn }], cur: 0 }] }));
    call('transport', { mode: 'PATTERN' }); call('play');
    const total = Math.ceil(s * step * sr / block) * block + Math.ceil(tail * sr / block) * block, out = new Float32Array(total);
    for (let n = 0; n < total; n += block) { m._s88_process(block); const p = m._s88_out_left() >> 2; out.set(m.HEAPF32.subarray(p, p + block), n); }
    return { sr, data: out };
  }
  call('setSong', JSON.stringify({ tracks: [{ patch, mode, midiCh: 1, sends: [0, 0, 0], lyric }] }));
  let t = 0.05;
  notes.forEach((n, i) => {
    if (n.key != null) {
      const next = notes[i + 1], legato = next && next.key != null;
      evs.push({ t, on: true, key: n.key, vel: n.vel ?? vel });
      evs.push({ t: t + n.dur + (legato ? overlapMs / 1000 : 0), on: false, key: n.key });
    }
    t += n.dur;
  });
  evs.sort((a, b) => a.t - b.t || (a.on ? 1 : -1) * 0);
  const total = Math.ceil((t + tail) * sr / block) * block, out = new Float32Array(total);
  let e = 0, lastP = -1;
  for (let n = 0; n < total; n += block) {
    if (pc) { const v = Math.max(0, Math.min(127, Math.round(pc(n / sr) * 127))); if (v !== lastP) { m._s88_midi(0, 0xD0, v, 0); lastP = v; } }
    while (e < evs.length && evs[e].t * sr < n + block) { const v = evs[e++]; m._s88_midi(0, v.on ? 0x90 : 0x80, v.key, v.on ? v.vel : 0); }
    m._s88_process(block);
    const p = m._s88_out_left() >> 2;
    out.set(m.HEAPF32.subarray(p, p + block), n);
  }
  return { sr, data: out };
}

/** "57:3,59:0.5:80,r:0.3" as notes. */
export function parseNotes(spec) {
  return spec.split(',').map(s => { const [k, d, v] = s.split(':'); return { key: k === 'r' ? null : +k, dur: +d, vel: v ? +v : undefined }; });
}

// ---- the report

export function report(label, S) {
  const N = S.steady ?? {}, v = N.vibrato ?? {}, e = S.edges ?? {}, tr = S.transitions, d = S.dynamics ?? {};
  const f = x => x == null || (typeof x === 'number' && !Number.isFinite(x)) ? '-' : typeof x === 'number' ? (Math.abs(x) >= 100 ? Math.round(x) : Math.round(x * 100) / 100) : x;
  const L = [`${label}: ${S.duration} s, f0 ${S.f0} Hz, ${S.runs} voiced runs, ${S.notes ?? '-'} notes`];
  if (S.steady) {
    L.push(`  steady ${N.from}..${N.to} s: f0 ${N.f0} Hz, drift ${f(N.driftCentsPerS)} c/s, wander ${f(N.wanderCents)} c, jitter ${f(N.jitterLocalPct)} % (ppq5 ${f(N.jitterPpq5Pct)} %), shimmer ${f(N.shimmerDb)} dB (apq5 ${f(N.shimmerApq5Db)})`);
    L.push(`  vibrato: ${v.present ? `${f(v.rate)} Hz, extent ${f(v.extent)} c, rate CV ${f(v.rateCvPct)} %, extent CV ${f(v.extentCvPct)} %, onset half ${f(v.onsetHalfS)} s / 90% ${f(v.onset90S)} s, end rate ${f(v.rateEnd)} Hz` : `none (${f(v.extentFft)} c at ${f(v.rate)} Hz, ${f(v.share)} of the variance)`}`);
    if (v.present) L.push(`    with it: level ${f(v.level?.depth)} dB at ${f(v.level?.phaseDeg)} deg, centroid ${f(v.centroid?.depth)} Hz at ${f(v.centroid?.phaseDeg)} deg, harmonics' AM ${f(v.harmAmDb)} dB (phase spread ${f(v.harmPhaseSpread)})`);
    L.push(`  spectrum: H1-H2 ${f(N.h1h2)} dB, tilt ${f(N.tiltDbOct)} dB/oct, alpha ${f(N.alphaDb)} dB, singer's formant ${f(N.singersFormantDb)} dB, SPR ${f(N.sprDb)} dB, centroid ${f(N.centroidHz)} Hz, strongest H${N.strongestHarmonic}`);
    L.push(`    harmonics (dB): ${(N.harmonicsDb ?? []).slice(0, 16).join(' ')}`);
    if (N.formants) L.push(`    formants: ${N.formants.map(q => `${q.f} (${q.bw})`).join(', ')}`);
    L.push(`  noise: HNR ${f(N.hnrDb)} dB (over ${Math.round(Math.max(2000, 4 * N.f0))} Hz ${f(N.hnrHighDb)} dB), noise pulse ${f(N.noisePulse)} (lag ${f(N.noiseLag)}), excitation ${f(N.excitation)}`);
  }
  if (tr) L.push(`  transitions (${tr.n}): ${f(tr.ms)} ms (up ${f(tr.msUp)}, down ${f(tr.msDown)}, SD ${f(tr.msSd)}), tails ${f(tr.shape)}, overshoot ${f(tr.overshootCents)} c, preparation ${f(tr.preparationCents)} c, dip ${f(tr.dipDb)} dB`);
  if (d.alpha) L.push(`  dynamics over ${d.levelRangeDb} dB: alpha ${d.alpha.per10dB} dB/10 dB (r ${d.alpha.r}), H1-H2 ${d.h1h2.per10dB} (r ${d.h1h2.r}), SPR ${d.spr.per10dB} (r ${d.spr.r})`);
  if (e) L.push(`  edges: attack ${f(e.attackMs)} ms, sound leads tone ${f(e.leadMs)} ms, scoop ${f(e.scoopCents)} c settling in ${f(e.settleMs)} ms; decay ${f(e.decayMs)} ms, end ${f(e.endCents)} c, unvoiced tail ${f(e.unvoicedTailMs)} ms`);
  if (S.words) L.push(`  words: ${S.words.gaps} gaps, median ${S.words.gapMs} ms (longest ${S.words.gapMsMax}), voiced ${S.words.voicedShare}, F2 into the vowels ${S.words.f2TransitionMs} ms (${S.words.f2Transitions})`);
  return L.join('\n');
}

/**
 * A batch: items [{ id, wav } | { id, sing: { ...sing's options } }, plus opt (measure's) and any fields to keep], each
 * measured on one of jobs workers. Returns [{ ...item, summary }] (no frames) in the items' order.
 */
export async function batch(items, { jobs = Math.max(1, availableParallelism() - 2), progress = true } = {}) {
  const out = new Array(items.length);
  let next = 0, done = 0;
  await Promise.all(Array.from({ length: Math.min(jobs, items.length) }, () => new Promise((res, rej) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { worker: true } });
    const feed = () => { if (next >= items.length) { w.terminate().then(res); return; } const k = next++; w.postMessage({ k, item: items[k] }); };
    w.on('message', ({ k, summary, error }) => {
      out[k] = { ...items[k], summary: summary ?? { error } };
      if (progress && ++done % 25 === 0) process.stderr.write(`  ${done} / ${items.length}\n`);
      feed();
    });
    w.on('error', rej);
    feed();
  })));
  return out;
}
async function measureItem(item) {
  let x, sr;
  if (item.wav) ({ sr, data: x } = readWav(readFileSync(item.wav)));
  else ({ sr, data: x } = await sing(item.sing));
  const { summary } = measure(x, sr, item.opt ?? {});
  return summary;
}
if (!isMainThread && workerData?.worker) {
  parentPort.on('message', async ({ k, item }) => {
    try { parentPort.postMessage({ k, summary: await measureItem(item) }); } catch (e) { parentPort.postMessage({ k, error: String(e && e.stack || e) }); }
  });
}

async function main(argv) {
  const arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
  const has = k => argv.includes('--' + k);
  let label, x, sr;
  if (arg('batch')) { // a JSON list of items (see batch), the results to --out
    const res = await batch(JSON.parse(readFileSync(arg('batch'), 'utf8')), { jobs: +arg('jobs', 0) || undefined });
    writeFileSync(arg('out', arg('batch').replace(/\.json$/, '') + '.measured.json'), JSON.stringify(res));
    return;
  }
  if (arg('wav')) { ({ sr, data: x } = readWav(readFileSync(arg('wav')))); label = arg('wav'); }
  else if (arg('sing')) {
    const set = {};
    argv.forEach((a, i) => { if (a === '--set') { const [k, v] = argv[i + 1].split('='); set[k] = Number.isFinite(+v) ? +v : v; } });
    const r = await sing({ preset: arg('sing'), set, lyric: arg('lyric', 'ah'), notes: parseNotes(arg('notes', '57:3')), vel: +arg('vel', 100), vib: arg('vib') != null ? +arg('vib') : null });
    ({ sr, data: x } = r);
    if (arg('wav-out')) writeFileSync(arg('wav-out'), writeWav(sr, x));
    label = `${arg('sing')} ${JSON.stringify(set)} ${arg('notes', '57:3')}`;
  } else {
    console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).slice(0, 26).join('\n'));
    return;
  }
  const { summary } = measure(x, sr, { f0: +arg('f0', 0) || undefined, words: has('words') });
  console.log(has('json') ? JSON.stringify(summary, null, 1) : report(label, summary));
}
if (isMainThread && process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main(process.argv.slice(2));
