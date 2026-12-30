// THE NOTES IN A RECORDING: where each begins and ends, what pitch it has, and whether a model can be made from it. No
// screen, no files: the room that makes a model from a recording (ui/room-model.js), its tests, and the tools that measure
// recorded instruments (tools/wind_measure.mjs) read it alike.
//   S88FitNotes.find(x, sr)          [{ start, end, key, cents, level, sustained, why }] in seconds; why '' when usable
//   S88FitNotes.judge(x, sr, note)   the same note read again, after its ends were moved
//   S88FitNotes.held(notes)          which of the usable ones to keep back, to judge by
(function (root) {
'use strict';
/** @param {number} n */
const pow2 = n => { let p = 1; while (p < n) p <<= 1; return p; };
const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
const maxOf = (a, base = -Infinity) => { let m = base; for (let i = 0; i < a.length; ++i) if (a[i] > m) m = a[i]; return m; };

/** In-place radix-2 FFT of re, im (length a power of two). */
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; ++i) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; ++k) {
        const p = i + k, q = p + len / 2;
        const tr = re[q] * cr - im[q] * ci, ti = re[q] * ci + im[q] * cr;
        re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
}

/**
 * The notes of a recording (one note, or a run of them with silence between): [{ start, end }] in seconds, where the
 * 10 ms RMS stands within `range` dB of the loudest stretch's (a note's own level, its median over its loudest half,
 * less 40 dB ends it), at least minS long, gaps shorter than 60 ms joined. The room's floor (the quietest 10 %) sets
 * a lower bound: nothing within 12 dB of it is a note.
 */
/** @param {Float32Array} x @param {number} sr */
function segmentNotes(x, sr, { range = 45, minS = 0.25 } = {}) {
  const hop = Math.max(1, Math.round(sr * 0.01)), dt = hop / sr, lv = [];
  for (let i = 0; i + hop <= x.length; i += hop) { let s = 0; for (let j = 0; j < hop; ++j) s += x[i + j] * x[i + j]; lv.push(10 * Math.log10(s / hop + 1e-20)); }
  if (!lv.length) return [];
  const sorted = [...lv].sort((a, b) => a - b), floor = sorted[Math.floor(sorted.length * 0.1)], top = sorted[sorted.length - 1];
  const thr = Math.max(top - range, floor + 12);
  const runs = [];
  for (let i = 0; i < lv.length;) {
    if (lv[i] < thr) { ++i; continue; }
    let j = i;
    while (j < lv.length && (lv[j] >= thr || lv.slice(j, j + 6).some(l => l >= thr))) ++j;
    runs.push([i, j]);
    i = j;
  }
  const notes = [];
  for (const [i, j] of runs) {
    const own = lv.slice(i, j).sort((a, b) => b - a), m = own[Math.floor(own.length / 4)];
    let a = i, b = j; // (the note's own ends: 40 dB under its level, within the run)
    while (a > 0 && lv[a - 1] > Math.max(m - 40, floor + 6)) --a;
    while (b < lv.length && lv[b] > Math.max(m - 40, floor + 6)) ++b;
    const last = notes[notes.length - 1];
    if (last && a * dt < last.end) { last.end = Math.max(last.end, b * dt); last.level = Math.max(last.level, +m.toFixed(1)); continue; } // (one note's ends reached into the next run: one note)
    if ((b - a) * dt >= minS) notes.push({ start: a * dt, end: b * dt, level: +m.toFixed(1) });
  }
  return notes;
}

// ---- pitch: YIN (de Cheveigne and Kawahara 2002), its difference function by FFT
/** f0 of x[at .. at + 2W) by YIN: { f0, ap } (ap the aperiodicity, 0 a pure tone, near 1 noise), f0 0 when none. */
/** @param {Float32Array | Float64Array} x @param {number} at @param {number} W @param {number} sr */
function yin(x, at, W, sr, fmin = 40, fmax = 2000, thresh = 0.15, struck = false) {
  const N = 2 * W, M = pow2(2 * N);
  const ar = new Float64Array(M), ai = new Float64Array(M), br = new Float64Array(M), bi = new Float64Array(M);
  for (let j = 0; j < N; ++j) { const s = x[at + j] || 0; br[j] = s; if (j < W) ar[j] = s; }
  fft(ar, ai); fft(br, bi);
  for (let k = 0; k < M; ++k) { const r = ar[k] * br[k] + ai[k] * bi[k], i = ar[k] * bi[k] - ai[k] * br[k]; ar[k] = r; ai[k] = -i; }
  fft(ar, ai); // (the inverse, by conjugation: r(tau) = ar[tau] / M)
  const cum = new Float64Array(N + 1);
  for (let j = 0; j < N; ++j) cum[j + 1] = cum[j] + (x[at + j] || 0) ** 2;
  const e0 = cum[W];
  if (e0 < 1e-10) return { f0: 0, ap: 1 };
  const lo = Math.max(2, Math.floor(sr / fmax)), hi = Math.min(W - 1, Math.ceil(sr / fmin));
  const d = new Float64Array(hi + 2), c = new Float64Array(hi + 2);
  let run = 0;
  c[0] = 1;
  for (let t = 1; t <= hi + 1; ++t) {
    d[t] = Math.max(0, e0 + (cum[t + W] - cum[t]) - 2 * ar[t] / M);
    run += d[t];
    c[t] = run > 0 ? d[t] * t / run : 1;
  }
  let best = -1;
  for (let t = lo; t <= hi; ++t) if (c[t] < thresh) { while (t + 1 <= hi && c[t + 1] < c[t]) ++t; best = t; break; }
  if (best < 0) { best = lo; for (let t = lo; t <= hi; ++t) if (c[t] < c[best]) best = t; }
  // Beating modes on a struck skin can lift c[T] slightly past thresh so the search locks onto 2T or 3T.
  if (struck) for (const div of [3, 2]) {
    const t0 = Math.round(best / div);
    if (t0 < lo + 2) continue;
    let m = t0;
    const r = Math.max(2, Math.round(t0 * 0.05));
    for (let t = Math.max(lo, t0 - r); t <= Math.min(hi, t0 + r); ++t) if ((c[t] ?? Infinity) < (c[m] ?? Infinity)) m = t;
    const value = c[m] ?? Infinity;
    if (value < Math.max(0.24, (c[best] ?? 0) + 0.1) && value <= (c[m - 1] ?? 0) && value <= (c[m + 1] ?? 0)) { best = m; break; }
  }
  const a = c[best - 1], b = c[best], g = c[best + 1], den = a - 2 * b + g;
  const off = den > 0 ? Math.max(-1, Math.min(1, 0.5 * (a - g) / den)) : 0;
  return { f0: sr / (best + off), ap: Math.max(0, b) };
}

// ---- the notes a model is made from
/** @param {number} p */
const dB = p => 10 * Math.log10(p + 1e-20);
/** the loudness every 10 ms, dB */
/** @param {Float32Array} x @param {number} sr @param {number} from @param {number} to */
function levels(x, sr, from, to) {
  const hop = Math.max(1, Math.round(sr * 0.01)), out = [];
  for (let i = Math.max(0, Math.round(from * sr)), e = Math.min(x.length, Math.round(to * sr)); i + hop <= e; i += hop) {
    let s = 0;
    for (let j = 0; j < hop; ++j) s += x[i + j] * x[i + j];
    out.push(dB(s / hop));
  }
  return out;
}
/** a run of sound cut where a new note strikes while the one before still rings: 9 dB up on all of the last 80 ms, and
 * near the run's own loudest (a finger lifting is neither) */
/** @param {Float32Array} x @param {number} sr @param {{start:number,end:number}} run */
function strikes(x, sr, run) {
  const dt = Math.max(1, Math.round(sr * 0.01)) / sr, lv = levels(x, sr, run.start, run.end), top = maxOf(lv, -200), cuts = [run.start];
  for (let i = 25; i < lv.length - 12; ++i) {
    const after = maxOf(lv.slice(i, i + 5), -200);
    if (after < top - 24 || after < maxOf(lv.slice(i - 8, i), -200) + 9 || run.start + i * dt - (cuts.at(-1) ?? run.start) < 0.3) continue;
    cuts.push(run.start + i * dt - dt);
  }
  return cuts.map((start, i) => ({ start, end: cuts[i + 1] ?? run.end }));
}
/** the runs of sound. One note cut close has no quiet of its own to be told from, so it is given some. */
/** @param {Float32Array} x @param {number} sr */
function runs(x, sr) {
  const dt = Math.max(1, Math.round(sr * 0.01)) / sr, found = segmentNotes(x, sr, { minS: 0.12 }), lv = levels(x, sr, 0, x.length / sr), top = maxOf(lv, -200);
  if (!lv.length || top < -65) return found;
  const loud = lv.filter(v => v > top - 25).length * dt, had = found.reduce((s, n) => s + n.end - n.start, 0);
  if (had > loud * 0.5) return found;
  const pad = Math.round(sr * Math.max(0.5, x.length / sr / 4)), y = new Float32Array(x.length + pad);
  y.set(x, pad);
  return segmentNotes(y, sr, { minS: 0.12 }).map(n => ({ ...n, start: Math.max(0, n.start - pad / sr), end: n.end - pad / sr }));
}
/** How often a wave stands against the top as if cut off there. A low note made as loud as it can be is near the top for many
 * samples too, but it comes round: just outside them it has fallen no further than a round top would. */
/** @param {Float32Array} x @param {number} from @param {number} to */
function flats(x, from, to) {
  let n = 0;
  for (let i = from, run = 0, top = 0; i <= to; ++i) {
    const v = Math.abs(x[i] || 0);
    if (i < to && v > 0.997) { ++run; top = Math.max(top, v); continue; }
    if (run >= 4) {
      const side = Math.min(Math.abs(x[i + 1] || 0), Math.abs(x[i - run - 2] || 0)), round = (top - 0.997) * ((run / 2 + 2) / (run / 2)) ** 2;
      if (top - side > 3 * round + 0.003) ++n;
    }
    run = top = 0;
  }
  return n;
}
/** What a note is: its pitch, how loud, whether it is held or dies away, and why it cannot be used if it cannot. */
function judge(x, sr, note) {
  const { start, end } = note, len = end - start, dt = Math.max(1, Math.round(sr * 0.01)) / sr, lv = levels(x, sr, start, end);
  const top = maxOf(lv, -200), peak = lv.indexOf(top), said = { ...note, key: note.key ?? null, cents: 0, level: top, sustained: false, why: '' };
  // Held, or dying away: what is struck or plucked is loudest at once and has fallen half a second on; what is blown or
  // bowed takes its time to begin, or stays.
  const riseIdx = lv.findIndex(v => v > top - 3), rise = riseIdx < 0 ? 0 : riseIdx * dt;
  const from = Math.min(0.6, len * 0.4), tail = lv.slice(Math.floor(from / dt), Math.floor(Math.min(1.1, len * 0.7) / dt));
  const late = tail.length ? median(tail) - top : -100;
  said.rise = rise;
  said.drop = Math.max(0, -late);
  said.sustained = len > 0.3 && (late > -3 || rise > 0.25);
  // The pitch: six looks through the body of the note, the surest first.
  const W = Math.round(0.05 * sr), looks = [];
  for (let i = 0; i < 6; ++i) {
    const at = Math.round((start + 0.06 + Math.min(1.2, len * 0.7) * i / 6) * sr);
    if (at + 2 * W > x.length || at + 2 * W > (end + 0.05) * sr) break;
    const r = yin(x, at, W, sr, 26, 4400, 0.15, !said.sustained && rise < 0.08);
    if (r.f0 > 25) looks.push(r);
  }
  const sure = looks.filter(r => r.ap < 0.25), midis = (sure.length ? sure : looks).map(r => 69 + 12 * Math.log2(r.f0 / 440));
  // (a struck bar's upper partial rings first and loudest, and a drumhead falls in pitch: what is left when it settles is the note)
  const last = midis.slice(-3), settled = last.length === 3 && Math.max(...last) - Math.min(...last) < 0.45;
  const m = median(settled ? last : midis);
  const diffs = sure.map(r => 12 * Math.log2(r.f0 / 440) + 69 - m);
  const strays = diffs.filter(d => Math.abs(d) > 0.9 && Math.abs(d) < 11).length;
  said.sure = sure.length / Math.max(1, looks.length);
  if (midis.length && note.key == null) said.key = Math.round(m);
  if (said.key != null && midis.length) said.cents = Math.round(100 * (m - said.key));
  // A struck drumhead drops monotonically from sharp to its resting pitch: one hit, not two notes.
  const falling = !said.sustained && rise < 0.08 && settled && diffs.length >= 3
    && diffs.every(d => d > -0.9 && d < 5.5) && (diffs[0] ?? 0) > 0.5 && (diffs[0] ?? 0) >= (diffs.at(-1) ?? 0) + 0.4;
  const minLen = !said.sustained && rise < 0.06 && said.key != null && said.sure >= 0.5 ? 0.2 : 0.4;
  const clipped = flats(x, Math.round(start * sr), Math.min(x.length, Math.round(end * sr)));
  said.why = len < minLen ? 'short' : top < -52 ? 'quiet' : clipped > 3 ? 'clipped'
    : note.byHand ? '' : said.key == null || said.sure < 0.5 ? 'unpitched' : strays > 1 && !falling ? 'moves' : '';
  said.attack = Math.max(0, peak) * dt;
  return said;
}
/** Every note of a recording, the usable and the others, in order. At most 24 are kept. */
/** @param {Float32Array} x @param {number} sr */
function find(x, sr) {
  const notes = runs(x, sr).flatMap(run => strikes(x, sr, run)).slice(0, 200).map(n => judge(x, sr, n));
  const top = maxOf(notes.map(n => n.level), -200);
  // (a string let go, or a hand laid on it, is no second note: far softer, at once after the first, at its pitch)
  const after = (n, i) => i && n.start - notes[i - 1].end < 0.02 && n.key === notes[i - 1].key && n.level < notes[i - 1].level - 8;
  // (a breath, a chair, a finger on a string between the notes that were meant: not worth a line on the page)
  const meant = notes.filter((n, i) => !after(n, i) && n.level > top - 30 && (n.why !== 'short' && n.why !== 'unpitched' || n.level > top - 9));
  return meant.slice(0, 24);
}
/** About every fifth usable note, from inside the range, kept back from the search: null under three notes. */
function held(notes) {
  const at = notes.map((n, i) => [n.key, n.level, i]).filter(([, , i]) => !notes[i].why && !notes[i].dropped)
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(p => p[2]);
  if (at.length < 3) return [];
  const n = Math.max(1, Math.round(at.length / 5));
  return Array.from({ length: n }, (_, k) => at[Math.floor((k + 0.5) * at.length / n)]);
}
const api = { fft, segmentNotes, yin, judge, find, held };
root.S88FitNotes = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
