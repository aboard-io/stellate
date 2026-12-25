// ADVANCE NOTICE's sums (docs/ADVANCE-NOTICE.md): a recording in, the shadow that goes ahead of its hits out.
// Not SPL: an SPL frame is 43 ms at most and this one is as long as a beat. The live insert is the same sums in C++
// (src/stellate88/AdvanceNotice.cpp); tests/advance-notice.test.mjs and tests/s88notice.cpp hold both to one table.
//   shadow(sheet, how)          the shadow alone, as long as the sheet. how: PLAIN's settings
//   roundTrip(x, half, damage)  a whole signal through the overlapped transform and back
//   hits(sheet)                 [{ at, loud }]: where each hit begins, before any of its sound, and how loud (0..1)
(function (root) {
'use strict';
const TAU = 2 * Math.PI;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const Fft = n => (root.window || root).S88MicroFrame.makeFft(n);
const PLAIN = { early: .25, damage: 55, water: 35, tone: 50, soft: 40, level: 50 };

// ------------------------------------------------------ the transform
/** a Fourier transform of any length, by way of one of a power of two */
const chirps = new Map();
function chirp(n) {
  if (chirps.has(n)) return chirps.get(n);
  let m = 2;
  while (m < 2 * n) m *= 2;
  const fft = Fft(m), c = new Float64Array(n), s = new Float64Array(n);
  const br = new Float64Array(m), bi = new Float64Array(m);
  for (let i = 0; i < n; ++i) {
    const a = Math.PI * ((i * i) % (2 * n)) / n;
    c[i] = Math.cos(a);
    s[i] = Math.sin(a);
    br[i] = c[i];
    bi[i] = s[i];
    if (i) { br[m - i] = c[i]; bi[m - i] = s[i]; }
  }
  fft.run(br, bi, false);
  if (chirps.size > 12) chirps.clear();
  const plan = { run(re, im) {
    const x = new Float64Array(m), y = new Float64Array(m);
    for (let i = 0; i < n; ++i) {
      x[i] = re[i] * c[i] + im[i] * s[i];
      y[i] = im[i] * c[i] - re[i] * s[i];
    }
    fft.run(x, y, false);
    for (let i = 0; i < m; ++i) {
      const a = x[i] * br[i] - y[i] * bi[i];
      y[i] = x[i] * bi[i] + y[i] * br[i];
      x[i] = a;
    }
    fft.run(x, y, true);
    for (let i = 0; i < n; ++i) {
      re[i] = (x[i] * c[i] + y[i] * s[i]) / m;
      im[i] = (y[i] * c[i] - x[i] * s[i]) / m;
    }
  } };
  chirps.set(n, plan);
  return plan;
}
/** A cosine transform (the fourth kind) of an even length. Done twice it is half the length times what went in */
const turns = new Map();
function cosines(u) {
  const n = u.length, half = n / 2;
  if (!turns.has(n)) {
    if (turns.size > 12) turns.clear();
    const angle = Float64Array.from({ length: half }, (_, k) => Math.PI * (8 * k + 1) / (8 * n));
    turns.set(n, [angle.map(Math.cos), angle.map(Math.sin)]);
  }
  const [c, s] = turns.get(n), re = new Float64Array(half), im = new Float64Array(half);
  for (let k = 0; k < half; ++k) {
    const a = u[2 * k], b = u[n - 1 - 2 * k];
    re[k] = a * c[k] + b * s[k];
    im[k] = b * c[k] - a * s[k];
  }
  chirp(half).run(re, im);
  const out = new Float64Array(n);
  for (let k = 0; k < half; ++k) {
    out[2 * k] = re[k] * c[k] + im[k] * s[k];
    out[n - 1 - 2 * k] = re[k] * s[k] - im[k] * c[k];
  }
  return out;
}
/** 2 * half samples to half numbers, as every lossy coder does it: each half
 * of the frame is folded on itself, and never on the other */
function forward(x) {
  const half = x.length / 2, q = half / 2, u = new Float64Array(half);
  for (let i = 0; i < q; ++i) {
    u[i] = -x[3 * q - 1 - i] - x[3 * q + i];
    u[q + i] = x[i] - x[half - 1 - i];
  }
  return cosines(u);
}
function backward(X) {
  const half = X.length, q = half / 2, y = cosines(X), out = new Float64Array(2 * half), g = 2 / half;
  for (let i = 0; i < q; ++i) {
    out[i] = y[q + i] * g;
    out[half - 1 - i] = -y[q + i] * g;
    out[3 * q - 1 - i] = -y[i] * g;
    out[3 * q + i] = -y[i] * g;
  }
  return out;
}

// --------------------------------------------------------- coarse steps
/** the bands a coder counts in, 24 Hz wide and never fewer than eight numbers.
 * Wider ones would keep the outline of the hit, and that is heard as a second
 * hit just before the first. In narrow ones what is wrong is only noise. */
function bandsOf(half, rate) {
  const wide = Math.max(8, Math.round(24 * 2 * half / rate)), out = [];
  for (let k = 0; k < half; k += wide) out.push(k);
  return [...out, half];
}
/** each band is counted in steps of its own size; from 0 (no steps at all) to three times what is usual in the band */
const coarse = damage => 3.2 * (damage / 100) ** 1.5;
/** what the steps get wrong: the number written down less the number that was */
function error(X, rate, damage) {
  const out = new Float64Array(X.length), size = coarse(damage), bands = bandsOf(X.length, rate);
  if (!size) return out;
  for (let b = 0; b + 1 < bands.length; ++b) {
    let e = 0;
    for (let k = bands[b]; k < bands[b + 1]; ++k) e += X[k] * X[k];
    const step = size * Math.sqrt(e / (bands[b + 1] - bands[b]));
    if (step < 1e-9) continue;
    for (let k = bands[b]; k < bands[b + 1]; ++k)
      out[k] = Math.sign(X[k]) * Math.floor(Math.abs(X[k]) / step + .5) * step - X[k];
  }
  return out;
}
const SHORTEST = 256;
const rise = half => Float64Array.from({ length: 2 * half }, (_, i) => Math.sin(Math.PI * (i + .5) / (2 * half)));
function roundTrip(x, half, damage, rate = 48000) {
  const n = x.length, y = new Float64Array(n), window = rise(half);
  for (let from = -half; from < n; from += half) {
    const X = forward(window.map((w, i) => w * (x[from + i] || 0))), wrong = error(X, rate, damage);
    const back = backward(X.map((v, k) => v + wrong[k]));
    for (let i = 0; i < 2 * half; ++i) if (from + i >= 0 && from + i < n) y[from + i] += back[i] * window[i];
  }
  return y;
}

// ------------------------------------------------------------- the hits
/** the first sample of each hit, and how loud it is beside the loudest (0..1) */
function hits(sheet) {
  const Clip = root.S88ClipAnalysis || (root.window || root).S88ClipAnalysis;
  const all = Clip.hits(sheet.left.map((v, i) => (v + sheet.right[i]) / 2), sheet.rate);
  const top = Math.max(0, ...all.map(h => h.loud));
  return all.map(h => ({ at: h.at, loud: h.loud / top }));
}
/** soft: 0 lets only the loudest hit through, 100 everything down to 48 dB under it */
const known = (hit, soft) => hit.loud >= 10 ** (-soft / 100 * 48 / 20 - .001);

// ----------------------------------------------------------- the shadow
/** the samples a shadow begins before its hit */
const lead = (early, bpm, rate) => Math.max(64, 4 * Math.round(clamp(early, 1 / 16, 4) * 60 / bpm * rate / 4));
/** how much of the hit is read: half as long again as the shadow, and the slope */
const ahead = half => { const slope = Math.min(1024, half / 2 & ~1); return half / 2 + slope / 2; };
/** One frame, begun EARLY before the hit and laid so that the hit is at its
 * very middle. The first half unfolds on itself and never on the second. So
 * with no damage it is what was there already, and with some it is that and
 * the error, spread evenly over the frame as far back as it begins. */
function frameWindow(half) {
  const slope = Math.min(1024, half / 2 & ~1), from = half + half / 2 - slope / 2;
  return Float64Array.from({ length: 2 * half }, (_, i) => {
    if (i < half) return Math.sin(Math.PI * (i + .5) / (2 * half));
    if (i < from) return 1;
    return i < from + slope ? Math.cos(Math.PI / 2 * (i - from + .5) / slope) : 0;
  });
}
/** what one hit throws ahead of itself: HALF samples that end where it begins */
function cast(x, at, half, damage, rate, window) {
  const frame = window.map((w, i) => w ? w * (x[at - half + i] || 0) : 0);
  return backward(error(forward(frame), rate, damage)).subarray(0, half).map((v, i) => v * window[i]);
}
/** A copy of a copy: the shadow alone through a second coder with short frames.
 * Bands come and go from one frame to the next, and that is the water. */
function wet(x, water, rate) {
  if (!water) return x;
  const half = 4 * Math.round(rate * .012 / 4), y = roundTrip(x, half, 40 + water * .6, rate), u = water / 100;
  return x.map((v, i) => v * (1 - u) + y[i] * u);
}
/** dark, even or bright, about 900 Hz */
function colour(x, tone, rate) {
  const g = (tone - 50) / 50 * 12;
  if (!g) return x;
  const k = 1 - Math.exp(-TAU * 900 / rate), low = 10 ** (-g / 20), high = 10 ** (g / 20);
  let a = 0;
  return x.map(v => { a += k * (v - a); return a * low + (v - a) * high; });
}
const loudness = level => level ? 10 ** ((level - 50) / 50 * 18 / 20 + .3) : 0;

/** the settings at a sample. moves: { every, early: [...], ... }: a setting's values, one each EVERY samples */
function settingsAt(how, at) {
  const h = { ...PLAIN, ...how }, moves = how.moves;
  if (moves) for (const key of Object.keys(PLAIN)) if (moves[key]?.length)
    h[key] = moves[key][Math.min(moves[key].length - 1, Math.floor(at / moves.every))];
  return h;
}
/** @param {any} sheet { left, right, rate, bpm } @param {any} [how] PLAIN's settings, those that differ */
function shadow(sheet, how = {}) {
  const n = sheet.left.length, rate = sheet.rate, bpm = sheet.bpm || 120;
  const out = { ...sheet, left: new Float32Array(n), right: new Float32Array(n), hits: [] };
  let last = -Infinity;
  for (const hit of hits(sheet)) {
    const { at } = hit, h = settingsAt(how, at);
    if (!known(hit, h.soft)) continue;
    // A shadow falls no farther back than the hit before it.
    const long = 4 * Math.floor(Math.min(lead(h.early, bpm, rate), at - last) / 4);
    const gain = loudness(h.level), damage = clamp(h.damage, 0, 100);
    last = at;
    out.hits.push({ at, loud: hit.loud, long });
    if (long < SHORTEST || !damage || !gain) continue;
    const window = frameWindow(long), shut = Math.min(long >> 2, Math.round(.003 * rate));
    for (const side of ['left', 'right']) {
      let y = cast(sheet[side], at, long, damage, rate, window);
      y = colour(wet(y, clamp(h.water, 0, 100), rate), h.tone, rate);
      // It is over before the hit begins. Nothing is let through after that.
      for (let i = Math.max(0, long - at); i < long; ++i)
        out[side][at - long + i] += y[i] * gain * Math.min(1, (long - 1 - i) / shut);
    }
  }
  return out;
}

root.S88AdvanceNoticeDsp = { PLAIN, shadow, roundTrip, forward, backward, error, hits, lead, ahead, frameWindow, cast };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88AdvanceNoticeDsp;
})(typeof window !== 'undefined' ? window : typeof self !== 'undefined' ? self : globalThis);
