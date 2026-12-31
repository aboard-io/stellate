// WHAT EACH FILTER LETS THROUGH, as the engine makes it (src/stellate88/Filter.h and FilterLib.cpp), for a quiet sound: the same
// poles, feedback and mixes, worked out as a formula and not heard. A loud sound bends them further. tests/filter-types.test.mjs
// plays noise through every type and holds these to what comes out.
//   S88D.filterGain(type, cut, res, shape)   a function of hertz: how much comes through, 1 all of it. The three are 0 to 127
//   S88D.filterCurve(type, cut, res, shape)  the same to draw: 0..1 is 20 Hz to 20 kHz, and the answer 0..1 is -36 to +18 dB
//   S88D.FILTER_FAMILIES                     the types by what they do to a sound: [family, [name, ...]], all of them but OFF
//   S88D.filterStart(type)                   where the cutoff and SHAPE of a type stand so that it is heard: { cut, shape, res }.
//                                            res: the least RESONANCE with which it does anything
(function () {
'use strict';
const D = window.S88D;
const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));

D.FILTER_FAMILIES = [
  ['low', ['LOW 6', 'LOW 12', 'LOW 24', 'ACID 24', 'LADDER 24', 'DIODE 24', 'OTA 24', 'CLIP 12', 'SCREAM 12', 'BUTTER', 'RIPPLE', 'ELLIPTIC', 'SLOPE', 'LPG', 'LED 12']],
  ['high', ['HIGH', 'HIGH 24']],
  ['band', ['BAND', 'BAND 24', 'DUAL 12']],
  ['notch', ['NOTCH', 'PEAK', 'TILT']],
  ['many', ['SVF MORPH', 'SVF 24', 'MULTI 12', 'POLE MIX', 'CHIP 12']],
  ['comb', ['COMB +', 'COMB -', 'FLANGE', 'PHASER', 'RESONATOR']],
  ['voice', ['VOWEL', 'THROAT']],
  ['wild', ['FOLD 24', 'RING 24', 'CHAOS', 'FM CUT', 'CRUSH 24']],
];

/** @type {Record<string, string>} */
const KIN = Object.fromEntries(D.FILTER_FAMILIES.flatMap(([family, names]) => names.map(n => [n, family])));
/** @param {number} type */
const filterName = type => D.FILTERS[type | 0] || '';
/** the family a type is of, or null for OFF */
D.filterFamily = type => KIN[filterName(type)] || null;
/** @type {Record<string, number>} */
const STARTS = { low: 84, high: 46 };
/** @type {Record<string, number>} */
const RES_START = { 'COMB +': 90, 'COMB -': 90, FLANGE: 75 };
// (M.shapeStart is out of 100)
D.filterStart = type => {
  const name = filterName(type), kin = KIN[name] || '';
  return { cut: STARTS[kin] || 68, shape: Math.round((window.S88.shapeStart?.((type | 0) - 1) ?? 50.4) * 1.27), res: RES_START[name] || 0 };
};

// ---- complex numbers, as [real, imaginary]
/** @typedef {[number, number]} Cx */
/** @param {Cx} a @param {Cx} b @returns {Cx} */
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
/** @param {Cx} a @param {Cx} b @returns {Cx} */
const times = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
/** @param {Cx} a @param {number} k @returns {Cx} */
const by = (a, k) => [a[0] * k, a[1] * k];
/** @param {Cx} a @param {Cx} b @returns {Cx} */
const over = (a, b) => {
  const d = b[0] * b[0] + b[1] * b[1] || 1e-30;
  return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
};
/** @type {Cx} */
const ONE = [1, 0];
/** @type {Cx} */
const ZERO = [0, 0];
/** @param {Cx} a @param {Cx} b @returns {Cx} */
const minus = (a, b) => add(a, by(b, -1));
/** @param {number} angle @returns {Cx} */
const turn = angle => [Math.cos(angle), -Math.sin(angle)];

/** one pole, at x of its corner @param {number} x @returns {Cx} */
const pole = x => over(ONE, [1, x]);
/** two poles with damping k, at x of their corner: what is low, in the middle and high @param {number} x @param {number} k */
const pair = (x, k) => {
  /** @type {Cx} */
  const under = [1 - x * x, k * x];
  return { low: over(ONE, under), band: over([0, x], under), high: over([-x * x, 0], under) };
};
/** what a ladder's taps are mixed by: the input, its four stages, and how much of the lost bass comes back */
/** @type {readonly [number, number, number, number, number, number][]} */
const MIX = [[0, 0, 0, 0, 1, 1], [0, 0, 0, 1, 0, 1], [0, 0, 1, 0, 0, 1], [0, 1, 0, 0, 0, 1], [0, 2, -2, 0, 0, 0.5], [0, 0, 4, -8, 4, 0.5],
  [1, -2, 2, 0, 0, 0.5], [1, -1, 0, 0, 0, 0], [1, -2, 1, 0, 0, 0], [1, -3, 3, -1, 0, 0], [1, -4, 6, -4, 1, 0]];
/** @type {readonly number[]} */
const MIX_LP = [0, 0, 0, 0, 1, 1], MIX_BP = [0, 0, 4, -8, 4, 0.5], MIX_HP = [1, -4, 6, -4, 1, 0];
/** four poles in a row with the last fed back k times @param {number} x @param {number} k @param {readonly number[]} mix @returns {Cx} */
function ladder(x, k, mix) {
  const p = pole(x);
  /** @type {Cx[]} */
  const stages = [ONE];
  for (let i = 0; i < 4; ++i) stages.push(times(stages[i] || ONE, p));
  const sum = stages.reduce((a, s, i) => add(a, by(s, mix[i] ?? 0)), ZERO);
  return by(over(sum, add(ONE, by(stages[4] || ONE, k))), 1 + 0.3 * k * (mix[5] ?? 0));
}
/** a place between the rows of a table @param {readonly (readonly number[])[]} rows @param {number} share @returns {number[]} */
const between = (rows, share) => {
  const at = share * (rows.length - 1), i = Math.max(0, Math.min(rows.length - 2, Math.floor(at)));
  const a = rows[i] || [], b = rows[i + 1] || a;
  return a.map((v, k) => v + ((b[k] ?? v) - v) * (at - i));
};

/** @type {readonly [number, number, number][]} */
const VOWELS = [[650, 1080, 2650], [400, 1700, 2600], [290, 1870, 2800], [400, 800, 2600], [350, 600, 2700]];
/** @type {readonly [number, number, number]} */
const VOWEL0 = [650, 1080, 2650];
const THROAT_VOWELS = [4, 3, 2, 1, 0].map(i => [...(VOWELS[i] || VOWEL0), 3300]);
const RATIOS = [[1, 2, 3, 4], [1, 3, 5, 7], [1, 2.756, 5.404, 8.933], [1, 1.19, 1.56, 2.51], [1, 1.594, 2.136, 2.296]];
const FLAT = [[0.7071], [1.3066, 0.5412], [1.9319, 0.7071, 0.5176], [2.5629, 0.9, 0.6013, 0.5098]];
const RIPPLES = [[1.0627, 4.6329, 0.8345, 1.3316, 0.5132, 0.5995, 0.9886], [1.0114, 6.5128, 0.7681, 1.8104, 0.3962, 0.6836, 0.9441],
  [0.9954, 8.0037, 0.7468, 2.198, 0.3531, 0.7609, 0.8913], [0.9828, 10.4616, 0.73, 2.8443, 0.3161, 0.9016, 0.7943], [0.9772, 12.7801, 0.7224, 3.4581, 0.298, 1.0443, 0.7079]];
const STEEPEST = [[1.0068, 16.5916, 1.1272, 0.8994, 3.0352, 1.3314, 0.5764, 0.7362, 3.0496], [1.0085, 11.3347, 1.2759, 0.8561, 2.4505, 1.5811, 0.5043, 0.7129, 3.8719],
  [1.0095, 9.3114, 1.4643, 0.8286, 2.1981, 1.8704, 0.4663, 0.702, 4.7529], [1.0102, 8.2263, 1.7136, 0.8092, 2.054, 2.2361, 0.4421, 0.6954, 5.8221], [1.0106, 7.5596, 2.0611, 0.795, 1.9618, 2.7321, 0.4255, 0.6911, 7.2358]];
/** @type {readonly [number, number, number]} */
const CHIP0 = [1, 0, 0];
/** @type {readonly (readonly [number, number, number])[]} */
const CHIP = [CHIP0, [1, 1, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1], [1, 0, 1], [1, 1, 1]];

/** each type: (x, the frequency over the cutoff; r and s, RESONANCE and SHAPE from 0 to 1; f and fc in hertz) => what comes through
 * @type {Record<string, (x: number, r: number, s: number, f: number, fc: number) => Cx>} */
const THROUGH = {
  'LOW 12': (x, r) => pair(x, 2 - 1.92 * r).low,
  'LOW 24': (x, r) => ladder(x, 4.3 * r, MIX_LP),
  BAND: (x, r) => pair(x, 2 - 1.92 * r).band,
  HIGH: (x, r) => pair(x, 2 - 1.92 * r).high,
  NOTCH: (x, r) => { const q = pair(x, 2 - 1.92 * r); return add(q.low, q.high); },
  'ACID 24': (x, r) => ladder(x, 4.3 * r, MIX_LP),
  'LOW 6': x => pole(x),
  'HIGH 24': (x, r) => ladder(x, 4.3 * r, MIX_HP),
  'BAND 24': (x, r) => ladder(x, 4.3 * r, MIX_BP),
  PEAK: (x, r, s) => { const A = 2 ** ((s - 0.5) * 2.99), k = 1 / ((0.5 + 12 * r * r) * A); return add(ONE, by(pair(x, k).band, k * (A * A - 1))); },
  TILT: (x, _r, s) => { const g = 2 ** ((s - 0.5) * 2), p = pole(x); return add(by(p, 1 / g), by(minus(ONE, p), g)); },
  'LADDER 24': (x, r, s) => { const tap = 4 - 3 * s, i = Math.min(3, Math.floor(tap)), mix = [0, 0, 0, 0, 0, 1]; mix[i] = 1 - (tap - i); mix[i + 1] = tap - i; return ladder(x, 4.3 * r, mix); },
  'DIODE 24': (x, r, s) => {
    const y = x * 1.195, y2 = y * y, k = 18.4 * 1.04 * r;
    const four = over(ONE, [y2 * y2 - 15 * y2 + 1, 10 * y - 7 * y2 * y]), thin = s > 0 ? over([0, x], [0.6 * s, x]) : ONE;
    return by(over(four, add(ONE, by(times(four, thin), k))), 1 + 0.35 * k);
  },
  'OTA 24': (x, r, s) => { const k = 4.3 * r; return by(ladder(x, k, [0, 0, 0, 0, 1, 1 - s]), 1 + k * s); },
  'POLE MIX': (x, r, s) => ladder(x, 4.3 * r, between(MIX, s)),
  'SVF MORPH': (x, r, s) => { const q = pair(x, 2 - 1.9 * r); return by(add(by(q.low, 1 - s), by(q.high, s)), 1 / Math.max(1 - s, s)); },
  'SVF 24': (x, r, s) => {
    const m0 = Math.max(0, 1 - 2 * s), m1 = 1 - Math.abs(2 * s - 1), m2 = Math.max(0, 2 * s - 1);
    const a = pair(x, 1.848), b = pair(x, 0.765 - 0.745 * r);
    const one = add(add(by(a.low, m0), by(a.band, 1.848 * m1)), by(a.high, m2));
    return times(one, add(add(by(b.low, m0), by(b.band, 0.765 * m1)), by(b.high, m2)));
  },
  'MULTI 12': (x, r, s) => { const q = pair(x, Math.max(0.04, 2 - 2.05 * r)); return add(add(by(q.low, Math.max(0, 1 - 2 * s)), by(q.band, 2 * (1 - Math.abs(2 * s - 1)))), by(q.high, Math.max(0, 2 * s - 1))); },
  'CLIP 12': (x, r) => clipped(x, 2.02 * r),
  'DUAL 12': (x, r, s, f) => times(pair(f / (20 * 2 ** (s * 9)), 2 - 1.3 * r).high, clipped(x, 2.02 * r)),
  LPG: (_x, r, s, f, fc) => {
    const light = clamp(Math.log2(fc / 20) / 9.8, 0, 1), open = light + (1 - light) * Math.max(0, 2 * s - 1);
    return by(pair(f / (20 * 2 ** (open * 9.8)), 2 - 1.4 * r).low, 1 + (light ** 1.5 - 1) * Math.min(1, 2 * s));
  },
  PHASER: (x, r, s) => {
    const one = over([1, -x], [1, x]), n = 2 + 2 * Math.floor(s * 5 + 0.5);
    let all = ONE;
    for (let i = 0; i < n; ++i) all = times(all, one);
    return by(add(ONE, over(all, minus(ONE, by(all, 0.9 * r)))), 0.5);
  },
  SLOPE: (x, _r, s) => {
    const whole = Math.min(4, Math.floor(s * 4)), part = 2 ** -(s * 4 - whole);
    let v = ONE;
    for (let i = 0; i < whole; ++i) v = times(v, pole(x));
    if (whole < 4) for (let i = 0; i < 10; ++i) { const p = pole(x / 2 ** i); v = times(v, add(p, by(minus(ONE, p), part))); }
    return v;
  },
  VOWEL: (_x, r, s, f, fc) => {
    const k = 1 / (4 + 16 * r), loud = [1, 0.6, 0.4];
    return between(VOWELS, s).reduce((a, hz, i) => add(a, by(pair(f / (hz * moved(fc)), k).band, (loud[i] ?? 0) * k * (2 + 6 * r))), ZERO);
  },
  THROAT: (_x, r, s, f, fc) => {
    const A = 10 ** ((6 + 18 * r) / 40), k = 1 / ((3 + 9 * r) * A);
    /** @type {Cx} */
    const half = [0.5, 0];
    return between(THROAT_VOWELS, s).reduce((v, hz) => times(v, add(ONE, by(pair(f / (hz * moved(fc)), k).band, k * (A * A - 1)))), half);
  },
  'COMB +': (x, r, s, f) => comb(turn(2 * Math.PI * x), 0.985 * r, s, f),
  'COMB -': (x, r, s, f) => comb(turn(Math.PI * x), -0.985 * r, s, f),
  FLANGE: (x, r, s) => { const m = 2 * s - 1, late = turn(2 * Math.PI * x); return by(add(ONE, by(over(late, minus(ONE, by(late, (m < 0 ? -0.9 : 0.9) * r))), m)), 1 / (1 + Math.abs(m))); },
  RESONATOR: (x, r, s) => { const k = 1 / (5 + 400 * r * r), loud = [1, 0.7, 0.5, 0.4]; return between(RATIOS, s).reduce((a, n, i) => add(a, by(pair(x / n, k).band, (loud[i] ?? 0) * 3 * Math.sqrt(k))), ZERO); },
  'FOLD 24': (x, r, s) => ladder(x, Math.min(3.9, 4.3 * r * (1 + 6 * s)), [0, 0, 0, 0, 1, 0]),
  'RING 24': (x, r) => by(ladder(x, 0, MIX_LP), 1 + 0.3 * 4.3 * r),
  CHAOS: (x, r, s) => { const k = Math.max(0.3, 2 - 2.05 * r), a = pair(x, k).low; return add(by(a, 0.7), by(times(a, pair(x / 2 ** ((s - 0.5) * 4), k).band), 0.5)); },
  'FM CUT': (x, r) => pair(x, 2 - 1.95 * r).low,
  'CRUSH 24': (x, r) => ladder(x, 4.3 * r, MIX_LP),
  'CHIP 12': (_x, r, s, f, fc) => {
    const q = pair(f / clamp(fc, 30, 12026), 1 / (0.7071 * 2 ** (r * 1.875))), m = CHIP[Math.min(6, Math.floor(s * 7))] || CHIP0;
    return by(add(add(by(q.low, m[0]), by(q.band, m[1])), by(q.high, m[2])), 1 / (1 + 0.6 * r));
  },
  'LED 12': (_x, _r, s, f) => (s >= 0.5 ? times(pole(f / 4400), pair(f / 3300, Math.SQRT2).low) : pole(f / 4400)),
  BUTTER: (x, r, s) => (FLAT[Math.min(3, Math.floor(s * 4))] || FLAT[0] || []).reduce((v, q, i) => times(v, pair(x, 1 / (q * (i ? 1 : 1 + 15 * r * r))).low), ONE),
  RIPPLE: (x, r, s) => {
    const t = between(RIPPLES, s);
    /** @type {Cx} */
    const start = [t[6] ?? 1, 0];
    return [0, 1, 2].reduce((v, i) => times(v, pair(x / (t[2 * i] ?? 1), 1 / ((t[2 * i + 1] ?? 1) * (i ? 1 : 1 + 4 * r * r))).low), start);
  },
  ELLIPTIC: (x, r, s) => {
    const t = between(STEEPEST, s);
    /** @type {Cx} */
    const start = [0.9441, 0];
    return [0, 1, 2].reduce((v, i) => {
      const [p = 1, q = 1, z = 1] = t.slice(3 * i, 3 * i + 3);
      const at = pair(x / p, 1 / (q * (i ? 1 : 1 + 2 * r * r)));
      return times(v, add(at.low, by(at.high, (p / z) ** 2)));
    }, start);
  },
  'SCREAM 12': (x, r) => clipped(x, 0.05 + 2.05 * r),
};
/** two poles whose peak is made by a clipped feedback, k times */
function clipped(/** @type {number} */ x, /** @type {number} */ k) { const p = pole(x); return over(times(p, p), minus(ONE, by(times(p, minus(ONE, p)), k))); }
/** how far the cutoff moves the vowels' peaks */
const moved = (/** @type {number} */ fc) => 2 ** ((clamp(Math.log2(fc / 20) / 9.8, 0, 1) - 0.7) * 2);
/** a delay fed back, duller each time round. late: its turn at this frequency */
function comb(/** @type {Cx} */ late, /** @type {number} */ back, /** @type {number} */ damp, /** @type {number} */ f) {
  const a = 1 - 0.92 * damp, dull = over([a, 0], minus(ONE, by(turn(2 * Math.PI * f / 48000), 1 - a)));
  return by(over(ONE, minus(ONE, by(times(late, dull), back))), Math.sqrt(1 - back * back * 0.9));
}

D.filterGain = (type, cut = 64, res = 0, shape = 64) => {
  const fc = 20 * 2 ** (clamp(cut, 0, 127) / 127 * 9.8), r = clamp(res, 0, 127) / 127, s = clamp(shape, 0, 127) / 127;
  const go = THROUGH[filterName(type)];
  return hz => { if (!go) return 1; const [a, b] = go(hz / fc, r, s, hz, fc); return Math.hypot(a, b); };
};
D.filterCurve = (type, cut, res, shape) => {
  const gain = D.filterGain(type, cut, res, shape);
  return x => clamp((20 * Math.log10(Math.max(1e-4, gain(20 * 1000 ** clamp(x, 0, 1)))) + 36) / 54, 0, 1);
};

// Filter Lab's 58 kinds mapped to M.FILTERS (0..40) and LabFilters.h circuits (41..57) (src/stellate88/LabPaths.inc).
D.FILTER_LAB_SOLVER = [0, 1, 4, 3, 5, 23, 17, 16, 12, 6, 13, 15, 14, 40, 19, 35, 30, 24, 25, 21, 26, 27, 7, 2, 8, 9, 20, 18, 36, 31, 32, 33, 34, 10, 11, 22, 28, 29, 37, 38, 39, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57];

// Characteristic [cut, res, shape] for each filter type so its icon shows what it truly does and reads apart from its neighbors.
/** @type {Record<string, [number, number, number]>} */
const ICON_POSE = {
  'LOW 6': [70, 0, 64], 'LOW 12': [76, 42, 64], 'LOW 24': [78, 56, 64], 'ACID 24': [70, 114, 64],
  'LADDER 24': [84, 92, 34], 'DIODE 24': [74, 102, 96], 'OTA 24': [80, 96, 112],
  'CLIP 12': [57, 114, 64], 'SCREAM 12': [72, 118, 104], 'BUTTER': [82, 0, 120], 'RIPPLE': [84, 48, 127],
  'ELLIPTIC': [64, 0, 127], 'SLOPE': [56, 0, 32], 'LPG': [64, 30, 98], 'LED 12': [66, 0, 100],
  'HIGH': [52, 42, 64], 'HIGH 24': [60, 80, 64], 'BAND': [66, 58, 64], 'BAND 24': [66, 88, 64], 'DUAL 12': [84, 72, 48],
  'NOTCH': [66, 76, 64], 'PEAK': [66, 74, 114], 'TILT': [66, 0, 116],
  'SVF MORPH': [66, 72, 42], 'SVF 24': [66, 80, 74], 'MULTI 12': [66, 68, 32], 'POLE MIX': [66, 74, 64], 'CHIP 12': [66, 80, 90],
  'COMB +': [60, 84, 38], 'COMB -': [60, 84, 38], 'FLANGE': [60, 74, 118], 'PHASER': [66, 78, 76], 'RESONATOR': [58, 64, 64],
  'VOWEL': [88, 74, 0], 'THROAT': [88, 70, 120],
  'FOLD 24': [74, 76, 84], 'RING 24': [74, 86, 64], 'CHAOS': [68, 94, 88], 'FM CUT': [74, 74, 96], 'CRUSH 24': [76, 68, 88],
};

// Transfer approximations for Filter Lab's 17 analog circuit topologies (LabFilters.h ids 41..57).
/** @type {Record<number, (x: number) => number>} */
const LAB_CIRCUITS = {
  41: x => { const g = D.filterCurve(2, 82, 20, 64)(x); return g; }, // Clean 4-pole
  42: x => D.filterCurve(2, 74, 52, 64)(x), // Round 4-pole
  43: x => D.filterCurve(15, 70, 72, 48)(x), // Poles IC tap mix
  44: x => D.filterCurve(2, 56, 36, 64)(x), // Basement deep LP
  45: x => D.filterCurve(17, 74, 48, 24)(x), // Tandem cascaded LP
  46: x => D.filterCurve(14, 76, 78, 96)(x), // Field resonant LP
  47: x => D.filterCurve(12, 78, 90, 20)(x), // Transistor ladder
  48: x => D.filterCurve(18, 66, 74, 64)(x), // State SVF
  49: x => D.filterCurve(1, 74, 82, 64)(x), // Pair low
  50: x => D.filterCurve(4, 56, 82, 64)(x), // Pair hi
  51: x => D.filterCurve(5, 66, 92, 64)(x), // Logic ring notch
  52: x => D.filterCurve(13, 74, 94, 88)(x), // Silver diode ladder
  53: x => D.filterCurve(13, 72, 118, 108)(x), // Wild high-fb diode
  54: x => D.filterCurve(16, 66, 80, 64)(x), // Inverter morph notch
  55: x => D.filterCurve(2, 76, 96, 64)(x), // Ladder B driven
  56: x => D.filterCurve(3, 66, 78, 64)(x), // State B band-pass
  57: x => { // 4-band fixed resonant bank at 250, 500, 1000, 2000 Hz
    const hz = 20 * 1000 ** clamp(x, 0, 1);
    let re = 0, im = 0;
    for (const f0 of [250, 500, 1000, 2000]) { const [a, b] = pair(hz / f0, 0.22).band; re += a; im += b; }
    return clamp((20 * Math.log10(Math.max(1e-4, Math.hypot(re, im) * 0.55)) + 36) / 54, 0, 1);
  },
};

/** @type {Record<string, number>} */
const FAM_CUT = { comb: 60, voice: 88, low: 78 };

/** @type {Map<string, number[][]>} */
const iconPtsCache = new Map();
/** @type {Map<string, string>} */
const iconSvgCache = new Map();

/** Computed once per filter type (0..40 M.FILTERS, 41..57 Filter Lab circuits). Returns [[x, y], ...] in 0..1. */
D.filterIconPoints = (type, n = 64) => {
  const id = type | 0, key = id + ':' + n;
  const hit = iconPtsCache.get(key);
  if (hit) return hit;
  /** @type {(x: number) => number} */
  let fn;
  const circuit = id > 40 ? LAB_CIRCUITS[id] : undefined;
  if (id <= 0) {
    fn = () => 36 / 54;
  } else if (circuit) {
    fn = circuit;
  } else {
    const name = filterName(id);
    const [cut, res, shape] = ICON_POSE[name] || [FAM_CUT[D.filterFamily(id) || ''] || 66, 74, 64];
    const base = D.filterCurve(id, cut, res, shape);
    // Nonlinear filters whose linear small-signal curve matches a plain ladder/LP: add their true harmonic/stepped character.
    if (name === 'CRUSH 24') fn = x => Math.round(base(Math.floor(x * 7) / 7) * 6) / 6;
    else if (name === 'FOLD 24') fn = x => clamp(base(x) + (x > 0.45 && x < 0.78 ? 0.16 * Math.sin((x - 0.45) / 0.33 * Math.PI * 3) : 0), 0.04, 0.98);
    else if (name === 'RING 24') fn = x => clamp(base(x) * (0.88 + 0.14 * Math.cos(x * Math.PI * 10)), 0.04, 0.98);
    else if (name === 'FM CUT') fn = x => clamp(base(clamp(x + 0.055 * Math.sin(x * Math.PI * 9), 0, 1)), 0.04, 0.98);
    else fn = base;
  }
  const pts = Array.from({ length: n + 1 }, (_, i) => [i / n, fn(i / n)]);
  iconPtsCache.set(key, pts);
  return pts;
};

/** Compact miniature SVG of a filter's true curve, readable at 20 px, cached once per type and size. */
D.filterIconSvg = (type, w = 22, h = 16) => {
  const id = type | 0, key = `${id}:${w}:${h}`;
  const hit = iconSvgCache.get(key);
  if (hit) return hit;
  if (id <= 0) {
    const y = (h * 0.5).toFixed(1), x0 = 1.5, x1 = (w - 1.5).toFixed(1);
    const svg = `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">` +
      `<path d="M${x0} ${y}H${x1}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="2.4 2.4" opacity=".68"/></svg>`;
    iconSvgCache.set(key, svg);
    return svg;
  }
  const pts = D.filterIconPoints(id, 28);
  const padX = 1.4, padY = 1.8, iw = w - padX * 2, ih = h - padY * 2;
  const d = pts.map(([x = 0, y = 0], i) => `${i ? 'L' : 'M'}${(padX + x * iw).toFixed(1)} ${(padY + (1 - y) * ih).toFixed(1)}`).join('');
  const area = `${d}L${(padX + iw).toFixed(1)} ${(h - 1).toFixed(1)}L${padX.toFixed(1)} ${(h - 1).toFixed(1)}Z`;
  const svg = `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">` +
    `<path d="${area}" fill="currentColor" opacity=".17"/>` +
    `<path d="${d}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  iconSvgCache.set(key, svg);
  return svg;
};
})();
