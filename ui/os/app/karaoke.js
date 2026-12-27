// STELLATE 88 core: karaoke's live line and score (docs/STELLATE88.md 43.21; roadmap 4.1): the pitch of a voice from
// a window of its samples, held against the singer's notes. Pure: no microphone here (the host's, os/host), no chip, no
// drawing. A.kara: detect (the tracker), midi, fold, off, target, a score (begin, take, pct) and the live line's points
// in the picture's own co-ordinates (the chip's pitch bars' band: src/vse88/Type.cpp titleDraw).
(function () {
'use strict';
const A = window.S88App = window.S88App || /** @type {any} */ ({});
const KA = A.kara = /** @type {any} */ ({});
KA.LO_HZ = 70;      // a low bass voice
KA.HI_HZ = 1000;    // past a soprano's top
KA.FLOOR = 0.01;    // quieter than this (RMS): no voice
KA.CLEAR = 0.8;     // a pitch less sure than this: none (breath, a consonant, the room)
KA.TOL = 0.75;      // semitones either side of the note that count as on it
// The pitch of a window of samples: {hz, clarity 0..1} or null (silence, noise). McLeod's normalised square
// difference: for each lag the correlation over what the two copies share, 1 when they are the same; the first peak
// nearly as high as the highest is the period (not the highest: a voice's octave below is as good a match), placed
// between samples by a parabola through its neighbours. A window of 2048 at 48 kHz holds three periods of 70 Hz.
KA.detect = (/** @type {Float32Array | number[]} */ buf, /** @type {number} */ rate) => {
  const n = buf.length; if (n < 256 || !(rate > 0)) return null;
  let e = 0, mean = 0; for (let i = 0; i < n; ++i) mean += buf[i]; mean /= n;
  for (let i = 0; i < n; ++i) { const v = buf[i] - mean; e += v * v; }
  if (Math.sqrt(e / n) < KA.FLOOR) return null;
  const lo = Math.max(2, Math.floor(rate / KA.HI_HZ)), hi = Math.min(Math.floor(n / 2), Math.ceil(rate / KA.LO_HZ) + 1);
  const d = new Float32Array(hi + 2);
  for (let tau = 1; tau <= hi + 1; ++tau) {
    let ac = 0, m = 0;
    for (let i = 0, k = n - tau; i < k; ++i) { const a = buf[i] - mean, b = buf[i + tau] - mean; ac += a * b; m += a * a + b * b; }
    d[tau] = m > 0 ? 2 * ac / m : 0;
  }
  // the peaks: the highest point of each stretch above zero, after the first dip below it
  let top = 0; /** @type {number[]} */ const peaks = [];
  let tau = 1; while (tau <= hi && d[tau] > 0) ++tau; // (lag 0's own hill)
  while (tau <= hi) {
    while (tau <= hi && d[tau] <= 0) ++tau;
    let best = -1;
    while (tau <= hi && d[tau] > 0) { if (best < 0 || d[tau] > d[best]) best = tau; ++tau; }
    if (best >= lo && best < hi && d[best] >= d[best - 1] && d[best] >= d[best + 1]) { peaks.push(best); if (d[best] > top) top = d[best]; }
  }
  if (!peaks.length || top < KA.CLEAR) return null;
  const p = /** @type {number} */ (peaks.find(q => d[q] >= 0.9 * top)), a = d[p - 1], b = d[p], c = d[p + 1], den = a - 2 * b + c, off = den ? 0.5 * (a - c) / den : 0;
  const hz = rate / (p + Math.max(-1, Math.min(1, off)));
  return hz >= KA.LO_HZ * 0.9 && hz <= KA.HI_HZ * 1.1 ? { hz, clarity: Math.min(1, b) } : null;
};
// a frequency as a note, with its fraction (A4 is 69, at whatever pitch the song's A is)
KA.midi = (/** @type {number} */ hz) => 69 + 12 * Math.log2(hz / 440) - window.S88TuningLine.shift(window.S88.song, null);
// a sung note moved by octaves to the one nearest the note it is held against: anyone sings in their own octave
KA.fold = (/** @type {number} */ m, /** @type {number} */ to) => m - 12 * Math.round((m - to) / 12);
// how far off, in semitones, octaves apart counting as the same
KA.off = (/** @type {number} */ m, /** @type {number} */ to) => KA.fold(m, to) - to;
// the note to sing now, of the pitch bars (vid.pitchBars: {start, len, note}, in 1/16 steps from now), or null in a rest
KA.target = (/** @type {{ start: number, len: number, note: number }[]} */ bars) => { const b = (bars || []).find(q => q.start <= 0 && q.start + q.len > 0); return b ? b.note : null; };
// ---- the score: of the moments a note was there to sing, the share sung on it
KA.begin = () => { KA.st = { hit: 0, total: 0, trail: [], last: null }; return KA.st; };
KA.st = null;
// one moment: at clock ms, the note to sing (null: a rest) and the note sung (a fraction; null: nothing heard)
KA.take = (/** @type {number} */ ms, /** @type {number | null} */ target, /** @type {number | null} */ sung) => {
  const st = KA.st || KA.begin(), hit = target != null && sung != null && Math.abs(KA.off(sung, target)) <= KA.TOL;
  if (target != null) { st.total++; if (hit) st.hit++; }
  st.last = sung == null ? null : { m: sung, target, hit };
  st.trail.push({ ms, m: sung, hit });
  while (st.trail.length && (ms - st.trail[0].ms > 8000 || st.trail.length > 400)) st.trail.shift();
  return hit;
};
KA.pct = () => { const st = KA.st; return st && st.total ? Math.round(100 * st.hit / st.total) : 0; };
// ---- the live line: the trail as points on the picture, in the pitch bars' band and to their scale (the chip's own
// arithmetic: a window of two bars, now a quarter of the way in; the bars' lowest and highest notes, an octave at
// least). Each {x, y, hit}; a moment with nothing heard breaks the line (gap).
KA.line = (/** @type {{ start: number, len: number, note: number }[]} */ bars, /** @type {{ ms: number, m: number | null, hit: boolean }[]} */ trail, /** @type {number} */ ms, /** @type {number} */ bpm, /** @type {number} */ W, /** @type {number} */ H) => {
  if (!bars || !bars.length) return [];
  const y0 = 98 + (H - 200), y1 = 134 + (H - 200), x0 = 8, xw = W - 16, span = 32 * 16, back = 8 * 16;
  let lo = 127, hi = 0; for (const b of bars) { lo = Math.min(lo, b.note); hi = Math.max(hi, b.note); }
  if (hi - lo < 12) { const m = Math.floor((hi + lo) / 2); lo = m - 6; hi = m + 6; }
  const nowX = x0 + Math.floor(back * xw / span), per = (bpm || 120) * 4 * 16 / 60000, out = [];
  for (const p of trail || []) {
    const x = nowX - (ms - p.ms) * per * xw / span; if (x < x0 || x > nowX) continue;
    if (p.m == null) { out.push({ x, y: 0, hit: false, gap: true }); continue; }
    const m = KA.fold(p.m, (lo + hi) / 2), y = y1 - 5 - (m - lo) * (y1 - y0 - 10) / (hi - lo);
    out.push({ x, y: Math.max(y0 + 1, Math.min(y1 - 2, y)), hit: !!p.hit, gap: false });
  }
  return out;
};
})();
