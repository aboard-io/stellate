// SPINDRIFT's face (ui/kit/classics/pictured.js): two rows of lasers in a box of smoke, facing each other (ui/kit/display.js, docs/DISPLAYS.md). A row is a comb
// filter: low is at the foot and high at the top, a barrel stands at every partial that rings, and its beam is seen as far as that partial is loud now, in decibels.
// The red ones are the second comb: slid up and down to its own pitch, and pushed towards the first to move it, as the first is pushed to move the second; where the two
// meet at one pitch their light is yellow. What is blown into them is the smoke that comes up between, as high as it is bright, and GRAIN is the dust in it.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const { clamp, TAU, define } = root.S88Pictured;
const PALE = '#eaf0ee', ONE = '#7fd35c', TWO = '#e0523d', GREEN = [0.26, 1, 0.16], RED = [1, 0.13, 0.08], RATE = 96000, MOST = 18;
/** where tooth K of a comb tuned to HZ is, over the note: its bars hold the high ones back less (src/stellate88/UnitSpindrift.cpp, Comb.set)
 * @param {number} hz @param {number} stiff @param {boolean} odd */
const teeth = (hz, stiff, odd) => {
  const w = TAU * hz / RATE, T = RATE / hz, half = odd ? .5 : 1, q = stiff * .42 * T * half / 6, a = -Math.min(.82, Math.max(0, (q - 1) / (q + 1)));
  /** @param {number} x */
  const lag = x => x - 2 * Math.atan2(a * Math.sin(x), 1 + a * Math.cos(x)), len = Math.max(2.5, T * half - 6 * lag(w) / w);
  /** @type {number[]} */ const out = [];
  for (let k = 1; k <= MOST; ++k) { const want = odd ? Math.PI * (2 * k - 1) : TAU * k; let lo = 0, hi = Math.PI * .98; if (len * hi + 6 * lag(hi) < want) break; for (let i = 0; i < 30; ++i) { const m = (lo + hi) / 2; if (len * m + 6 * lag(m) < want) lo = m; else hi = m; } out.push(lo / w); } return out;
};
/** how strong HZ is in X, RATE samples a second */
/** @type {Float32Array | null} */
let window_ = null;
/** @param {Float32Array} x @param {number} hz @param {number} rate */
const strong = (x, hz, rate) => {
  if (hz >= rate / 2) return null;
  const c = 2 * Math.cos(TAU * hz / rate), N = x.length; if (!window_ || window_.length !== N) window_ = Float32Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(TAU * i / N)); let a = 0, b = 0; for (let i = 0; i < N; ++i) { const t = (x[i] ?? 0) * (window_[i] ?? 0) + c * a - b; b = a; a = t; } return Math.sqrt(Math.max(0, a * a + b * b - c * a * b)) * 4 / N; };
/** @type {PicturedGlassSpec} */
const GLASS = { kind: 'haze', wide: [26, 22, 648, 592], small: [13, 14, 354, 264] };
/** @param {{ small: boolean }} s */
const lay = s => (s.small ? { w: 354, foot: 246, step: 33.5, l: 26, r: 300, long: 236, barrel: 9, run: 40 } : { w: 648, foot: 556, step: 75, l: 38, r: 576, long: 470, barrel: 14, run: 110 });
/** @param {{ small: boolean }} s @param {number} o */
const octave = (s, o) => { const L = lay(s); return L.foot - (o + .5) * L.step; };
/** @param {PicturedState} s @returns {[number, number]} */
const spines = s => { const L = lay(s), run = L.run; return [L.l + (s.v.answer ?? 0) * run, L.r - (s.v.meet ?? 0) * run]; };
/** @typedef {{ key?: string; a?: number[]; b?: number[]; [way: number]: number[] | undefined }} SpindriftKeep */
/** @param {DisplayPen} pen @param {PicturedState} s */
function draw(pen, s) {
  const L = lay(s), v = s.v, k = /** @type {SpindriftKeep} */ (s.keep), [xa, xb] = spines(s), note = 2 ** (s.seen.note1 || 8.0314), other = s.seen.note2 ? 2 ** s.seen.note2 : note * 2 ** ((v.second ?? 0) / 12), key = [note, other, v.stiff ?? 0, v.odd ?? 0].map(q => q.toFixed(3)).join(); if (k.key !== key) { k.key = key; k.a = teeth(note, v.stiff ?? 0, (v.odd ?? 0) >= .5); k.b = teeth(other, v.stiff ?? 0, false); }
  // what is blown in: how strong is how thick, and how bright is how high
  const wind = s.seen.wind == null ? .45 : clamp(s.seen.wind), t = s.still ? 0 : s.t, breath = v.breath ?? 0, grain = v.grain ?? 0; pen.air = [breath * wind * (1 - .5 * grain), .18 + .85 * (v.colour ?? 0), t]; pen.mote = [grain * clamp(breath * 1.5) * (.3 + .7 * wind), t];
  const topA = 2 ** (1.2 + 6 * (v.top ?? 0));
  /** @param {number[]} list @param {number} hz @param {number} x @param {number} way @param {readonly number[]} ink @param {number} share @param {number | null | undefined} loud */
  const one = (list, hz, x, way, ink, share, loud) => {
    const heights = list.map(r => { if (s.wave) { const q = strong(s.wave, r * hz, s.rate ?? 12000); if (q != null) return clamp(1 + Math.log10(Math.max(1e-6, q) * 5) / 2.4) * ((loud ?? 0) > .0004 ? 1 : .2); } return s.on ? .04 : .62 / Math.sqrt(1 + (r / topA * 3) ** 2) * (.25 + .75 * share); }), at = list.map(r => octave(s, Math.log2(r * hz / note)));
    const prev = k[way] || (k[way] = []); list.forEach((_r, i) => { const y = at[i] ?? 0; if (y < 8 || y > L.foot + 14) return; const hi = heights[i] ?? 0, was = prev[i] == null ? hi : prev[i], h = prev[i] = s.still || !s.on ? hi : was + (hi - was) * (hi > was ? .7 : .22), size = clamp(Math.min(i ? (at[i - 1] ?? 0) - y : 99, i + 1 < at.length ? y - (at[i + 1] ?? 0) : 99) * .96, 3.2, L.barrel), w = size * 26 / 14, wag = s.on && !s.still ? 3 * (way > 0 ? (v.answer ?? 0) : (v.meet ?? 0)) * Math.sin(s.t * 21 + i) : 0;
      pen.part(x - way * w, y - size / 2, way * w, size); pen.beam(x, y, x + way * L.long, y + wag, h, ink); }); };
  one(k.a ?? [], note, xa, 1, GREEN, 1 - (v.mix ?? 0), s.seen.loud1); one(k.b ?? [], other, xb, -1, RED, v.mix ?? 0, s.seen.loud2);
}
/** the two combs' handles are in the gap over their lowest, just out of the barrels' mouths; TOP, in a strip of its own beyond the red barrels, is as high as the partials go before they grow weak; the breath's is in the smoke
 * @param {PicturedState} s @returns {PicturedGrip[]} */
const grips = s => {
  const L = lay(s), v = s.v, [xa, xb] = spines(s), out = s.small ? 24 : 34, high = s.small ? 100 : 230, wide = s.small ? 56 : 156; /* (the smoke's keeps to the middle: neither comb's comes there) */
  return [
    { id: 'first', loose: true, x: xa + out, y: octave(s, .5), keys: ['ring', 'answer'], glyph: 'M-7,0H7M0,-7V7M-5,-2L-7,0L-5,2M5,-2L7,0L5,2M-2,-5L0,-7L2,-5M-2,5L0,7L2,5', drag: (p, from, was) => ({ answer: (was.answer ?? 0) + (p.x - from.x) / L.run, ring: (was.ring ?? 0) * 2 ** ((from.y - p.y) / (s.small ? 14 : 25)) }) },
    { id: 'second', x: xb - out, y: octave(s, (v.second ?? 0) / 12 + .5), keys: ['second', 'meet'], glyph: 'M-7,0H7M0,-7V7M-5,-2L-7,0L-5,2M5,-2L7,0L5,2M-2,-5L0,-7L2,-5M-2,5L0,7L2,5', drag: (p, from, was) => { const sec = was.second ?? 0; return { second: Math.abs(p.y - from.y) < 3 ? sec : Math.round((sec + (from.y - p.y) / L.step * 12) * (Math.abs(sec % 1) > .01 ? 10 : 1)) / (Math.abs(sec % 1) > .01 ? 10 : 1), meet: (was.meet ?? 0) + (from.x - p.x) / L.run }; } },
    { id: 'top', x: L.w - 23, y: octave(s, .75 + 4.6 * (v.top ?? 0)), keys: ['top'], glyph: 'M0,6V-6M-3,-3L0,-6L3,-3M-3,3L0,6L3,3', drag: (p, from, was) => ({ top: (was.top ?? 0) + (from.y - p.y) / (L.step * 4.6) }) },
    { id: 'wind', x: (L.l + L.r) / 2 + ((v.colour ?? 0) - .5) * wide, y: L.foot - 4 - (v.breath ?? 0) * high, keys: ['breath', 'colour'], glyph: 'M-6,-3C-3,-7 0,1 6,-3M-6,4C-3,0 0,8 6,4', drag: (p, from, was) => ({ breath: (was.breath ?? 0) + (from.y - p.y) / high, colour: (was.colour ?? 0) + (p.x - from.x) / wide }) },
  ];
};
const FIRST = { cap: ONE, point: '#1f2f33' }, OTHER = { cap: TWO, point: '#1f2f33' };
define('spindrift', { back: 'none', plate: '#c3cbc7', ink: PALE, word: '#1f2f33', cap: '#3f5558', point: PALE, tall: 292, glass: GLASS,
  eyes: ['wind', 'note1', 'note2', 'loud1', 'loud2'], live: s => !!s.wave, draw, grips,
  say: { ring: 'RING 1', answer: 'FM 2 TO 1', second: 'TUNE 2', meet: 'FM 1 TO 2' },
  groups: { first: ['FIRST COMB', [['ring', 'RING', FIRST], ['answer', 'FM 2 TO 1', FIRST], ['odd', 'ODD ONLY', { as: 'key' }]]], other: ['SECOND COMB', [['ring2', 'RING', OTHER], ['second', 'TUNE', OTHER], ['meet', 'FM 1 TO 2', OTHER]]],
    both: ['BOTH', [['mix', 'MIX'], ['top', 'TOP'], ['stiff', 'STIFF'], ['pass', 'IN SERIES'], ['tune', 'TUNE']]], wind: ['WIND', [['breath', 'BREATH'], ['colour', 'COLOUR'], ['grain', 'GRAIN']]], touch: ['STROKE', [['strike', 'STRIKE'], ['pulse', 'REED'], ['grip', 'BOW']]],
    time: ['TIME', [['attack', 'ATTACK'], ['decay', 'DECAY'], ['sustain', 'SUSTAIN'], ['release', 'RELEASE']]], out: ['OUT', [['wide', 'WIDE'], ['touch', 'TOUCH'], ['volume', 'VOLUME']]] },
  desk: ['first other', 'both', 'wind touch', 'time', 'out'], order: ['first other both wind touch time out'] });
})(typeof window !== 'undefined' ? window : globalThis);
