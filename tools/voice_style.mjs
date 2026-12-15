// VOICE STYLE: what a sung phrase does as a STYLE, for docs/VOICE-POP.md. tools/voice_measure.mjs reads one steady note
// closely (the classical exercise); this reads a whole phrase or song, every note, for the habits that tell a pop
// singer from a classical one:
//   vibrato, note by note: how many held notes carry it, when it arrives (seconds and share of the note: "straight then
//     vibrato"), its extent and rate where it is on (a sinusoid fitted in sliding 0.4 s windows);
//   onsets: each phrase's first pitch against its note (scoops from below, falls from above) and the time to settle;
//     creak before the tone (a second pitch track for 25..140 Hz under the note);
//   offsets: the pitch's fall at each phrase's end (fall-offs);
//   runs: fast note sequences (melisma) and their rate in notes a second;
//   tuning: how close held notes sit to an equal-tempered grid (at the singer's own offset), how flat they are inside
//     (the pitch's SD about a line through the note's middle, vibrato included: the signature of hard pitch correction
//     is a few cents), and how fast notes change;
//   spectrum: the long-term average spectrum of the voiced frames (band levels, the alpha ratio, the 2..4 kHz peak
//     against the strongest below 2 kHz, its frequency) and per-frame harmonic measures (H1-H2, singer's formant, SPR);
//   subharmonics: period-two alternation (growl, period doubling): the power of the part of the voice that repeats every
//     two periods inverted, against the periodic part, from the correlations at one and two periods (noise drops out);
//   dynamics: crest factor, a loudness range (400 ms levels, 10th to 95th percentile), the notes' level spread;
//   phrasing: the voiced share of the sounding time, note lengths, gaps.
//   node tools/voice_style.mjs --wav file.(wav|flac|mp3) [--fmin 70 --fmax 1100] [--json]   (non-WAV through ffmpeg)
//   node tools/voice_style.mjs --batch items.json --out results.json [--jobs 6]   (items [{ id, wav or sing, opt }])
// The proof is tests/voice-style.test.mjs (synthetic voices with known answers).
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { track, plateaus, transitions, voicedRuns, median, resampleTo, harmonicMeasures, readWav } from './voice_measure.mjs';
import { fft } from './wind_measure.mjs';

const pow2 = n => { let p = 1; while (p < n) p <<= 1; return p; };
const db = x => 20 * Math.log10(Math.max(x, 1e-12));
const pdb = x => 10 * Math.log10(Math.max(x, 1e-24));
const mean = a => { const b = a.filter(Number.isFinite); return b.length ? b.reduce((s, x) => s + x, 0) / b.length : NaN; };
const sd = a => { const b = a.filter(Number.isFinite), m = mean(b); return b.length > 1 ? Math.sqrt(b.reduce((s, x) => s + (x - m) ** 2, 0) / (b.length - 1)) : NaN; };
const pct = (a, p) => { const b = a.filter(Number.isFinite).sort((x, y) => x - y); if (!b.length) return NaN; const i = p * (b.length - 1), k = Math.floor(i); return b[k] + (b[Math.min(k + 1, b.length - 1)] - b[k]) * (i - k); };
const share = (a, f) => { const b = a.filter(Number.isFinite); return b.length ? b.filter(f).length / b.length : NaN; };
const r1 = x => Number.isFinite(x) ? Math.round(x * 10) / 10 : null, r2 = x => Number.isFinite(x) ? Math.round(x * 100) / 100 : null;
const hann = n => Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / n));
const subMultiple = (f, g) => { const k = f / g; return Math.abs(k - Math.round(k)) < 0.08 * Math.round(k); };
const runMed = (a, w) => { const h = w >> 1; return Float64Array.from(a, (_, i) => median(Array.from(a.slice(Math.max(0, i - h), i + h + 1)))); };

/** Any audio file as mono samples: a WAV read directly, anything else decoded by ffmpeg (the path an argument). */
export function decode(file) {
  if (/\.wav$/i.test(file)) {
    const w = readWav(readFileSync(file));
    return { sr: w.sr, data: w.data };
  }
  const r = spawnSync('ffmpeg', ['-v', 'error', '-nostdin', '-i', file, '-ac', '1', '-f', 'f32le', '-acodec', 'pcm_f32le', '-'], { maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error('ffmpeg: ' + String(r.stderr));
  const sr = +(spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=sample_rate', '-of', 'csv=p=0', file]).stdout.toString().trim());
  const b = r.stdout;
  return { sr, data: new Float32Array(b.buffer, b.byteOffset, b.length >> 2) };
}

/** Least squares: the coefficients p of rows X (each a list of regressors) against y (normal equations, Gauss). */
function lsq(X, y) {
  const m = X[0].length, A = Array.from({ length: m }, () => new Float64Array(m + 1));
  for (let i = 0; i < X.length; ++i) for (let j = 0; j < m; ++j) { for (let k = 0; k < m; ++k) A[j][k] += X[i][j] * X[i][k]; A[j][m] += X[i][j] * y[i]; }
  for (let j = 0; j < m; ++j) {
    let piv = j; for (let k = j + 1; k < m; ++k) if (Math.abs(A[k][j]) > Math.abs(A[piv][j])) piv = k;
    [A[j], A[piv]] = [A[piv], A[j]];
    for (let k = j + 1; k < m; ++k) { const f = A[k][j] / A[j][j]; for (let l = j; l <= m; ++l) A[k][l] -= f * A[j][l]; }
  }
  const p = new Float64Array(m);
  for (let j = m - 1; j >= 0; --j) { let s = A[j][m]; for (let k = j + 1; k < m; ++k) s -= A[j][k] * p[k]; p[j] = s / A[j][j]; }
  return p;
}
/** c less its least-squares parabola in t. */
function detrend2(t, c) {
  const n = t.length, mt = mean(t), u = t.map(v => v - mt);
  let S2 = 0, S3 = 0, S4 = 0, Sy = 0, S1y = 0, S2y = 0;
  for (let i = 0; i < n; ++i) { const a = u[i], a2 = a * a; S2 += a2; S3 += a2 * a; S4 += a2 * a2; Sy += c[i]; S1y += a * c[i]; S2y += a2 * c[i]; }
  // normal equations for c = p0 + p1 u + p2 u^2 (sum u = 0)
  const A = [[n, 0, S2], [0, S2, S3], [S2, S3, S4]], B = [Sy, S1y, S2y];
  const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const D = det(A), p = [0, 1, 2].map(k => det(A.map((row, i) => row.map((v, j) => (j === k ? B[i] : v)))) / D);
  return c.map((v, i) => v - p[0] - p[1] * u[i] - p[2] * u[i] * u[i]);
}

/** Normalised correlation of x[c - L/2 ..) with itself lag samples on (lag fractional, linear). */
function corr(x, c, L, lag) {
  let xy = 0, xx = 0, yy = 0;
  const a = Math.round(c - L / 2 - lag / 2), k = Math.floor(lag), u = lag - k;
  for (let i = a; i < a + L; ++i) { const v = x[i] || 0, w = (x[i + k] || 0) * (1 - u) + (x[i + k + 1] || 0) * u; xy += v * w; xx += v * v; yy += w * w; }
  return xy / Math.sqrt(Math.max(xx * yy, 1e-30));
}
/**
 * Period-two alternation at sample c, the track's period T (samples): the voice as p (period T) plus q (period 2T, every
 * other period inverted). With noise, r(T) = (P - Q) / (P + Q + N) and r(2T) = (P + Q) / (P + Q + N), so Q / P =
 * (r(2T) - r(T)) / (r(2T) + r(T)): the noise drops out. When the track took the lower pitch (a strong doubling is
 * periodic at 2T: r(T/2) over 0.4; a plain voice is near 0 or under), the voice's period is T / 2. Returns Q / P in dB (-40 at least), or NaN.
 */
export function alternation(x, c, T) {
  if (corr(x, c, Math.round(2 * T), T / 2) > 0.4) T /= 2;
  const L = Math.round(2 * T), r1 = corr(x, c, L, T), r2 = corr(x, c, L, 2 * T);
  if (!(r2 > 0.3)) return NaN;
  return Math.max(-40, 10 * Math.log10(Math.max(1e-4, (r2 - r1) / (r2 + r1))));
}

/** A power spectrum of x[at .. at + n) under a Hann window, zero padded to N. */
function spec(x, at, n, N) {
  const re = new Float64Array(N), im = new Float64Array(N), w = hann(n);
  for (let j = 0; j < n; ++j) re[j] = (x[at + j] || 0) * w[j];
  fft(re, im);
  const P = new Float64Array(N / 2 + 1);
  for (let k = 0; k <= N / 2; ++k) P[k] = re[k] * re[k] + im[k] * im[k];
  return P;
}
/** The peak power within +-0.15 f0 of frequency f. */
const peakAt = (P, bin, f, f0) => { let m = 0; for (let k = Math.max(1, Math.floor((f - 0.15 * f0) / bin)); k <= Math.ceil((f + 0.15 * f0) / bin) && k < P.length; ++k) m = Math.max(m, P[k]); return m; };

// ---- vibrato, held note by held note

/**
 * The vibrato through a held note: in windows of win s every hop s, the track (cents) fitted by a parabola (a glide's
 * curve) and a sinusoid of 4..8.5 Hz together (least squares): the sinusoid's half extent (cents) and the share of the
 * variance about the parabola it explains.
 * A window is "on" at 15 cents and 60 %. The onset: the start of the first of three windows on in a row at rates within
 * 0.8 Hz: its centre (a window turns on when about half of it swings), less the note's start; 0 if the first is on.
 */
export function vibratoCourse(fr, { win = 0.5, hop = 0.05 } = {}) {
  const f = fr.filter(q => Number.isFinite(q.cents));
  if (f.length < 2) return null;
  const T0 = fr[0].t, T1 = fr[fr.length - 1].t, out = [];
  for (let a = T0; a + win <= T1 + 1e-9; a += hop) {
    const w = f.filter(q => q.t >= a && q.t < a + win);
    if (w.length < 0.8 * win / 0.005) { out.push({ t: a + win / 2, on: false, ext: NaN, rate: NaN }); continue; }
    const t = w.map(q => q.t - a - win / 2), c = w.map(q => q.cents), y = detrend2(t, c), v = mean(y.map(q => q * q));
    let best = 0, rate = NaN;
    for (let r = 4; r <= 8.5001; r += 0.1) {
      const p = lsq(t.map(u => [1, u, u * u, Math.sin(2 * Math.PI * r * u), Math.cos(2 * Math.PI * r * u)]), c);
      const A = Math.hypot(p[3], p[4]);
      if (A > best) { best = A; rate = r; }
    }
    const expl = Math.min(1, best * best / 2 / Math.max(v, 1e-9));
    out.push({ t: a + win / 2, on: best >= 15 && expl >= 0.6, ext: best, rate });
  }
  // (three windows on in a row, at rates within 0.8 Hz: a scoop's curve is not a vibrato)
  const three = i => out[i].on && out[i + 1].on && out[i + 2].on && Math.max(out[i].rate, out[i + 1].rate, out[i + 2].rate) - Math.min(out[i].rate, out[i + 1].rate, out[i + 2].rate) <= 0.8;
  let onset = NaN;
  for (let i = 0; i + 2 < out.length; ++i) if (three(i)) { onset = i ? out[i].t - T0 : 0; break; }
  const on = out.filter(q => q.on);
  return { dur: T1 - T0, windows: out.length, onShare: out.length ? on.length / out.length : NaN, onsetS: onset, onsetFrac: onset / (T1 - T0),
    extent: median(on.map(q => q.ext)), rate: median(on.map(q => q.rate)) };
}

// ---- runs (melisma)

/**
 * Fast note sequences: the track (lightly smoothed) held as a semitone with hysteresis (a new note once it is 75 cents
 * off the held one for 40 ms); a run is four or more note changes each under 0.3 s after the last, within one voiced
 * stretch, whose notes move on (half the time or more not back to the note two before: a wide vibrato or a trill does).
 * Returns [{ t0, t1, notes, rate (notes a second) }].
 */
export function melisma(frames) {
  const dt = frames[1].t - frames[0].t, out = [];
  for (const R of voicedRuns(frames, 0.3)) {
    const c = runMed(frames.slice(R.i0, R.i1 + 1).map(f => f.cents), 5);
    let held = c[0], cand = NaN, since = -1;
    const changes = [0];
    for (let i = 1; i < c.length; ++i) {
      if (!Number.isFinite(c[i])) continue;
      if (Math.abs(c[i] - held) >= 75) {
        if (since < 0 || Math.abs(c[i] - cand) >= 75) { cand = c[i]; since = i; }
        else if ((i - since) * dt >= 0.04) { held = median(Array.from(c.slice(since, i + 1))); changes.push(since); since = -1; }
      } else since = -1;
    }
    let s = 0;
    for (let k = 1; k <= changes.length; ++k) {
      if (k < changes.length && (changes[k] - changes[k - 1]) * dt < 0.3) continue;
      const n = k - s; // note changes s .. k-1 joined by short steps
      if (n >= 5) {
        // (a run moves on: a wide vibrato or a trill returns to the note two back every time)
        const p = changes.slice(s, k).map((ci, j) => median(Array.from(c.slice(ci, j + s + 1 < changes.length ? changes[j + s + 1] : c.length)))), moves = [];
        for (let j = 2; j < p.length; ++j) moves.push(Math.abs(p[j] - p[j - 2]) > 50);
        const a = changes[s], b = changes[k - 1];
        if (moves.filter(Boolean).length >= 0.5 * moves.length) out.push({ t0: frames[R.i0 + a].t, t1: frames[R.i0 + b].t, notes: n, rate: (n - 1) / ((b - a) * dt) });
      }
      s = k;
    }
  }
  return out;
}

// ---- the whole style

/**
 * Measure a phrase or a song. opt: fmin, fmax (the pitch's range; default 60..1100). Returns { summary } (and the frames
 * when opt.frames).
 */
export function style(x0, sr, opt = {}) {
  const x = Float64Array.from(x0);
  const fmin = opt.fmin ?? 60, fmax = opt.fmax ?? 1100;
  const frames = track(x, sr, { fmin, fmax });
  const dt = frames[1].t - frames[0].t;
  const voiced = frames.filter(f => f.voiced);
  const S = { duration: r1(x.length / sr) };
  if (voiced.length < 40) return { summary: { ...S, error: 'no pitch found' } };
  S.f0 = r1(median(voiced.map(f => f.f0)));
  const top = Math.max(...frames.map(f => f.level));
  const sounding = frames.filter(f => f.level > top - 40);
  S.voicedShare = r2(voiced.length / Math.max(1, sounding.length));

  // notes: held (vibrato-proof plateaus) and all
  const notes = plateaus(frames, { minS: 0.1 });
  const durs = notes.map(n => n.t1 - n.t0);
  S.notes = { n: notes.length, perS: r2(notes.length / Math.max(1e-9, sounding.length * dt)), durMs: Math.round(1000 * median(durs)),
    over1s: r2(share(durs, d => d >= 1)), levelSdDb: r1(sd(notes.map(n => n.level))) };

  // vibrato through each note of 0.8 s and more
  const held = notes.filter(n => n.t1 - n.t0 >= 0.8).map(n => vibratoCourse(frames.slice(n.i0, n.i1 + 1))).filter(Boolean);
  const withV = held.filter(h => h.onShare >= 0.25 && Number.isFinite(h.onsetS));
  S.vibrato = { held: held.length, withVibrato: r2(held.length ? withV.length / held.length : NaN),
    onShare: r2(median(held.map(h => h.onShare))), onsetS: r2(median(withV.map(h => h.onsetS))), onsetFrac: r2(median(withV.map(h => h.onsetFrac))),
    lateShare: r2(withV.length ? withV.filter(h => h.onsetFrac >= 0.4).length / withV.length : NaN),
    extent: r1(median(withV.map(h => h.extent))), rate: r2(median(withV.map(h => h.rate))) };

  // phrase onsets and offsets (voiced runs of 0.3 s and more)
  const runs = voicedRuns(frames, 0.3), ons = [], offs = [];
  const lowX = resampleTo(x, sr, 11025), low = track(lowX, 11025, { fmin: 25, fmax: 140, thresh: 0.3 });
  const lowAt = t => low[Math.min(low.length - 1, Math.max(0, Math.round(t / dt)))];
  for (const R of runs) {
    const fr = frames.slice(R.i0, R.i1 + 1), cs = t0 => fr.filter(f => f.t >= t0[0] && f.t <= t0[1]).map(f => f.cents);
    const target = median(cs([R.t0 + 0.1, R.t0 + 0.25])), first = median(fr.slice(0, 3).map(f => f.cents));
    const sm = runMed(fr.map(f => f.cents), 5);
    let settle = NaN;
    for (let i = 0; i + 10 < sm.length && (i * dt) < 0.4; ++i) if (Array.from(sm.slice(i, i + 10)).every(v => Math.abs(v - target) < 20)) { settle = i * dt; break; }
    // creak before the tone: 20 ms or more in the 150 ms before it where the main track finds no voice and the low one
    // a pitch under 0.6 of the note's and not a sub-multiple of it (the low track finds f0 / k in any voice; a creak's
    // irregular periods bear no ratio to the note: one an octave or two under it is missed)
    const nf = 2 ** (target / 1200) * 440, lv = median(fr.slice(0, 20).map(f => f.level));
    let creak = 0;
    for (let t = R.t0 - 0.15; t < R.t0 - dt / 2; t += dt) { const q = lowAt(t), m = frames[Math.round(t / dt)]; if (q && q.voiced && q.f0 < 0.6 * nf && !subMultiple(nf, q.f0) && m && !m.voiced && m.level > lv - 30) ++creak; }
    const scoop = first - target;
    if (Number.isFinite(scoop) && Math.abs(scoop) < 700) ons.push({ scoop, settle, creak: creak * dt >= 0.02 });
    const end = median(fr.slice(-4).map(f => f.cents)), before = median(cs([R.t1 - 0.35, R.t1 - 0.15]));
    if (R.t1 - R.t0 >= 0.5 && Number.isFinite(end - before) && Math.abs(end - before) < 1500) offs.push(end - before);
  }
  S.onsets = { n: ons.length, scoopCents: r1(median(ons.map(o => o.scoop))), scoopAbsCents: r1(median(ons.map(o => Math.abs(o.scoop)))),
    fromBelow50: r2(share(ons.map(o => o.scoop), s => s <= -50)), fromAbove50: r2(share(ons.map(o => o.scoop), s => s >= 50)),
    settleMs: Math.round(1000 * median(ons.map(o => o.settle))), creakShare: r2(ons.length ? ons.filter(o => o.creak).length / ons.length : NaN) };
  S.offsets = { n: offs.length, endCents: r1(median(offs)), fallOff100: r2(share(offs, e => e <= -100)), rise100: r2(share(offs, e => e >= 100)) };

  // runs
  const mel = melisma(frames);
  S.runs = { n: mel.length, perMin: r2(mel.length / Math.max(1e-9, sounding.length * dt / 60)), rate: r2(median(mel.map(m => m.rate))), rateMax: r2(Math.max(0, ...mel.map(m => m.rate))), notes: median(mel.map(m => m.notes)) };

  // tuning: the held notes' middles (0.3 s and more) against an equal-tempered grid at the singer's own offset
  const mids = notes.filter(n => n.t1 - n.t0 >= 0.3).map(n => { const L = n.i1 - n.i0, a = n.i0 + Math.round(0.2 * L), b = n.i1 - Math.round(0.2 * L); return frames.slice(a, b + 1).filter(f => Number.isFinite(f.cents)); }).filter(m => m.length >= 10);
  const allC = mids.flat().map(f => f.cents);
  let sx = 0, sy = 0; for (const c of allC) { sx += Math.cos(2 * Math.PI * c / 100); sy += Math.sin(2 * Math.PI * c / 100); }
  const off = 100 * Math.atan2(sy, sx) / (2 * Math.PI), dev = c => ((c - off) % 100 + 150) % 100 - 50;
  const flat = mids.map(m => { const t = m.map(f => f.t), c = m.map(f => f.cents), mt = mean(t), mc = mean(c); let a = 0, b = 0; for (let i = 0; i < t.length; ++i) { a += (t[i] - mt) * (c[i] - mc); b += (t[i] - mt) ** 2; } const s = a / b; return sd(c.map((v, i) => v - mc - s * (t[i] - mt))); });
  const noteDev = mids.map(m => dev(median(m.map(f => f.cents))));
  const tr = transitions(frames).transitions;
  S.tuning = { notes: mids.length, offsetCents: r1(off), noteDevCents: r1(median(noteDev.map(Math.abs))), gridShare10: r2(share(allC.map(dev), d => Math.abs(d) <= 10)),
    inNoteSdCents: r1(median(flat)), flatUnder3: r2(share(flat, s => s < 3)), transitionMs: r1(median(tr.map(q => q.ms))), transitions: tr.length };

  // spectrum: the LTAS of the voiced frames (every other one) and harmonic measures (every fourth)
  const N = pow2(Math.round(0.04 * sr)), n = Math.round(0.04 * sr), bin = sr / N, LT = new Float64Array(N / 2 + 1);
  const hm = [], shr = [];
  let used = 0;
  voiced.forEach((f, k) => {
    if (k % 2) return;
    const at = Math.round(f.t * sr - n / 2), P = spec(x, at, n, N);
    for (let i = 0; i < P.length; ++i) LT[i] += P[i];
    ++used;
    if (k % 4) return;
    // harmonics over six periods; the subharmonics over eight (period two needs four of its own)
    const n6 = Math.round(8 * sr / f.f0), N6 = pow2(4 * n6), Q = spec(x, at + (n >> 1) - (n6 >> 1), n6, N6), b6 = sr / N6, L = [];
    for (let h = 1; h * f.f0 < Math.min(6000, sr / 2 - 200); ++h) L.push(pdb(peakAt(Q, b6, h * f.f0, f.f0)));
    if (L.length >= 4) {
      const m = harmonicMeasures(L, f.f0);
      let lo = 0, hi = 0, s = 0, sf = 0;
      for (let k2 = 1; k2 < Q.length; ++k2) { const hz = k2 * b6; if (hz > 6000) break; if (hz >= 50 && hz < 1000) lo += Q[k2]; else if (hz >= 1000 && hz < 5000) hi += Q[k2]; s += Q[k2]; sf += Q[k2] * hz; }
      hm.push({ ...m, alpha: pdb(hi / Math.max(lo, 1e-30)), centroid: sf / Math.max(s, 1e-30) });
    }
    const a2 = alternation(x, Math.round(f.t * sr), sr / f.f0);
    if (Number.isFinite(a2)) shr.push(a2);
  });
  const band = (a, b) => { let s = 0; for (let i = Math.ceil(a / bin); i * bin < b && i < LT.length; ++i) s += LT[i]; return s; };
  const tot = band(50, Math.min(10000, sr / 2));
  // the LTAS smoothed over 200 Hz: the strongest 2..4 kHz against the strongest under 2 kHz, and where it peaks 2..5 kHz
  const sm = Float64Array.from(LT, (_, i) => { const w = Math.round(100 / bin); let s = 0, c = 0; for (let j = Math.max(0, i - w); j <= Math.min(LT.length - 1, i + w); ++j) { s += LT[j]; ++c; } return s / c; });
  const pk = (a, b) => { let m = 0, at = NaN; for (let i = Math.ceil(a / bin); i * bin < b && i < sm.length; ++i) if (sm[i] > m) { m = sm[i]; at = i * bin; } return { m, at }; };
  const P2 = pk(2000, 4000), P0 = pk(80, 2000), P5 = pk(2000, 5000);
  S.spectrum = { frames: used,
    band0_1: r1(pdb(band(50, 1000) / tot)), band1_2: r1(pdb(band(1000, 2000) / tot)), band2_4: r1(pdb(band(2000, 4000) / tot)), band4_8: r1(pdb(band(4000, 8000) / tot)),
    alphaLtas: r1(pdb(band(1000, 5000) / band(50, 1000))), ringLtasDb: r1(pdb(P2.m / P0.m)), peak2to5Hz: Math.round(P5.at),
    h1h2: r1(median(hm.map(q => q.h1h2))), alpha: r1(median(hm.map(q => q.alpha))), singersFormantDb: r1(median(hm.map(q => q.singersFormantDb))),
    sprDb: r1(median(hm.map(q => q.sprDb))), centroidHz: Math.round(median(hm.map(q => q.centroid))), tiltDbOct: r1(median(hm.map(q => q.tiltDbOct))) };
  S.subharmonics = { alternationDb: r1(median(shr)), over12Db: r2(share(shr, s => s > -12)) };

  // dynamics: 50 ms RMS frames within 40 dB of the loudest (digital silence out); 400 ms levels for the range
  const w50 = Math.round(0.05 * sr), lv50 = [];
  let peak = 0; for (let i = 0; i < x.length; ++i) peak = Math.max(peak, Math.abs(x[i]));
  for (let i = 0; i + w50 <= x.length; i += w50) { let s = 0; for (let j = 0; j < w50; ++j) s += x[i + j] ** 2; lv50.push(s / w50); }
  const tp = Math.max(...lv50), act = lv50.filter(p => p > tp * 1e-4 && p > 1e-12);
  const lv400 = []; for (let i = 0; i + 8 <= lv50.length; i += 2) { const p = mean(lv50.slice(i, i + 8)); if (p > tp * 1e-4) lv400.push(pdb(p)); }
  S.dynamics = { crestDb: r1(db(peak) - pdb(mean(act))), rangeDb: r1(pct(lv400, 0.95) - pct(lv400, 0.1)), activeShare: r2(act.length / lv50.length) };

  // phrasing: the gaps inside the sounding stretches (unvoiced 20..400 ms between voiced runs)
  const vr = voicedRuns(frames, 0.05), gaps = [];
  for (let k = 1; k < vr.length; ++k) { const g = vr[k].t0 - vr[k - 1].t1; if (g >= 0.02 && g <= 0.4) gaps.push(g); }
  S.phrasing = { gapMs: Math.round(1000 * median(gaps)), gapsPerS: r2(gaps.length / Math.max(1e-9, sounding.length * dt)) };
  return opt.frames ? { frames, summary: S } : { summary: S };
}

/** A batch over workers: items [{ id, wav | sing (voice_measure's sing options), opt, ... }]; returns [{ ...item, summary }]. */
export async function batch(items, { jobs = Math.max(1, availableParallelism() - 2), progress = true } = {}) {
  const out = new Array(items.length);
  let next = 0, done = 0;
  await Promise.all(Array.from({ length: Math.min(jobs, items.length) }, () => new Promise((res, rej) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { styleWorker: true } });
    const feed = () => { if (next >= items.length) { w.terminate().then(res); return; } const k = next++; w.postMessage({ k, item: items[k] }); };
    w.on('message', ({ k, summary, error }) => { out[k] = { ...items[k], summary: summary ?? { error } }; if (progress && ++done % 10 === 0) process.stderr.write(`  ${done} / ${items.length}\n`); feed(); });
    w.on('error', rej);
    feed();
  })));
  return out;
}
if (!isMainThread && workerData?.styleWorker) { // (its own key: voice_measure.mjs, imported here, answers workers marked "worker")
  parentPort.on('message', async ({ k, item }) => {
    try {
      const { sr, data } = item.sing ? await (await import('./voice_measure.mjs')).sing(item.sing) : decode(item.wav);
      parentPort.postMessage({ k, summary: style(data, sr, item.opt ?? {}).summary });
    } catch (e) { parentPort.postMessage({ k, error: String(e && e.stack || e) }); }
  });
}

async function main(argv) {
  const arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
  if (arg('batch')) {
    const res = await batch(JSON.parse(readFileSync(arg('batch'), 'utf8')), { jobs: +arg('jobs', 0) || undefined });
    writeFileSync(arg('out', arg('batch').replace(/\.json$/, '') + '.style.json'), JSON.stringify(res));
    return;
  }
  if (!arg('wav')) { console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).join('\n')); return; }
  const { sr, data } = decode(arg('wav'));
  const { summary } = style(data, sr, { fmin: +arg('fmin', 60), fmax: +arg('fmax', 1100) });
  console.log(argv.includes('--json') ? JSON.stringify(summary, null, 1) : Object.entries(summary).map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join('\n'));
}
if (isMainThread && process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main(process.argv.slice(2));
