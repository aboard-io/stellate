// BRIGADE's face (ui/kit/classics/pictured.js): sheets of clear acrylic in two rows, lit from the foot (ui/kit/display.js, docs/DISPLAYS.md). A bucket brigade
// passes a wave from stage to stage at each tick of a clock, and in each sheet a line is cut as high as the charge in that stage. The front row is one period of the
// note long, so what stands in it is the note's own last period, handed along so slowly that it can be seen. The row behind is the second line, as many periods later as the
// lights between the two say. Under the front one, how long a stroke is, and how strong the bow and the breath are that keep it going.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const { wound, clamp, TAU, define } = root.S88Pictured;
/** @param {string} id @param {Record<string, string | number>} [o] */
const msg = (id, o) => root.S88L10n.t(id, o);
const INK = '#26302e', PALE = '#f2ede2', FIRST = [0.36, 1, 0.76], OTHER = [1, 0.34, 0.17], BOW = [1, 0.80, 0.50];
/** on the glass: X0 where the rows begin and RUN how long they are; FAR and NEAR the feet of the two; W and H a sheet; then where the lights between them, a stroke's and the two that keep it going are @param {{ small: boolean }} s */
const lay = s => (s.small ? { X0: 18, RUN: 294, FAR: 84, NEAR: 172, W: 26, H: 42, HN: 44, WAY: 98, STROKE: 183, KEEP: 228, chip: /** @type {const} */ ([2.4, 6]), bars: /** @type {const} */ ([[66, 90], [236, 90]]) } : { X0: 38, RUN: 516, FAR: 232, NEAR: 446, W: 62, H: 112, HN: 134, WAY: 268, STROKE: 470, KEEP: 542, chip: /** @type {const} */ ([4.6, 11]), bars: /** @type {const} */ ([[112, 186], [404, 186]]) });
/** @type {PicturedGlassSpec} */
const GLASS = { kind: 'plates', wide: [26, 22, 648, 592], small: [13, 14, 354, 264] };
const LEAN = 0.32;
/** how much of a period a stroke lasts @param {Record<string, number>} v */
const lasts = v => 1 - .86 * (v.hard ?? 0);
/** the stroke's own shape, as wide as it is hard, where nothing has been played yet @param {Record<string, number>} v @param {number} u */
const stroke = (v, u) => { const w = 1 - .86 * (v.hard ?? 0), grit = v.grit ?? 0; return u < w ? (1 - grit) * Math.sin(TAU * u / w) + grit * Math.sin(Math.PI * u / w) * Math.sin(TAU * u / w * 5.3 + 1) : 0; };
/** @param {DisplayPen} pen @param {PicturedState} s */
function draw(pen, s) {
  const L = lay(s), v = s.v, k = /** @type {{ top?: number }} */ (s.keep), N = Math.max(10, Math.min(s.small ? 22 : 32, Math.round(2 ** (5 + 5 * (v.pails ?? 0)) / 4))), n = 128, live = s.wave && s.seen.note ? wound(s.wave, 2 ** s.seen.note, n) : null, step = L.RUN / N, C = L.chip;
  let top = .02; if (live) { for (const y of live) top = Math.max(top, Math.abs(y)); k.top = Math.max(top, (k.top || top) * .8); } const peak = live ? (k.top ?? 1) : 1, passed = s.still ? 0 : s.t * .16;
  /** @param {number} u */
  const level = u => { u -= Math.floor(u); if (live) { const p = u * n, i = Math.floor(p) % n, f = p - Math.floor(p), a = live[i] ?? 0, b = live[(i + 1) % n] ?? 0; return (a + (b - a) * f) / peak; } return stroke(v, u); };
  const size = live ? clamp(1 + Math.log10(Math.max(1e-6, s.loud) / .03) / 2.6, .25, 1) : .8;
  // the light at the foot is what the compander lets out; a stage that spills has less of it the further along it is
  const breath = v.breath ?? 0, lets = s.seen.lets_out == null ? .5 : clamp(Math.log2(Math.max(.05, s.seen.lets_out)) / 6 + .7), foot = (s.on ? .5 + .6 * (breath * lets + (1 - breath) * clamp(s.loud * 6)) : .42);
  /** @param {number} x @param {number} y @param {number} run @param {number} count @param {number} lit @param {readonly number[]} ink @param {number} [whole] */
  const chips = (x, y, run, count, lit, ink, whole = 0) => { for (let i = 0; i < count; ++i) { const tall = C[1] * (whole && i % whole === 0 ? 1.7 : 1); pen.plate(x + run * i / count, y + tall / 2, C[0], tall, 1, (i + .5) / count <= lit ? (s.on ? .95 : .6) : .07, ink); } };
  const place = v.place ?? 0, sway = s.seen.sway == null || s.still ? 0 : .5 * (v.sway ?? 0) * Math.sin(TAU * s.seen.sway) * Math.min(1, 1.1 / (1 + .5 * place)), late = place * (1 + sway);
  /** @param {number} y @param {number} h @param {readonly number[]} ink @param {number} light @param {number} by */
  const row = (y, h, ink, light, by) => { for (let i = 0; i < N; ++i) pen.part(L.X0 + step * i - C[0] * 1.2, y - C[0] * 1.1, C[0] * 2.4, C[0] * 2.7); for (let i = 0; i < N; ++i) { const u = i / N; pen.plate(L.X0 + step * i, y, L.W, h, clamp(.5 + .45 * size * level(u - passed - by), .03, .97), light * (1 - .55 * (v.droop ?? 0) * u), ink); } };
  row(L.FAR, L.H, OTHER, foot * (.12 + 1.35 * (v.second ?? 0)), late); chips(L.X0, L.WAY, L.RUN, 32, late / 4, OTHER, 8);
  row(L.NEAR, L.HN, FIRST, foot, 0); chips(L.X0, L.STROKE, L.RUN, 32, lasts(v), FIRST);
  chips(L.bars[0][0], L.KEEP, L.bars[0][1], 16, v.bow ?? 0, BOW); chips(L.bars[1][0], L.KEEP, L.bars[1][1], 16, v.air ?? 0, BOW);
}
/** @param {PicturedState} s @returns {PicturedGrip[]} */
const grips = s => {
  const L = lay(s), v = s.v, under = s.small ? 14 : 24;
  /** @param {0 | 1} i @param {string} k @param {string} glyph @returns {PicturedGrip} */
  const bar = (i, k, glyph) => ({ id: k, x: L.bars[i][0] + L.bars[i][1] * (v[k] ?? 0), y: L.KEEP + under, keys: [k], glyph, drag: (p, from, was) => ({ [k]: (was[k] ?? 0) + (p.x - from.x) / L.bars[i][1] }) });
  return [
    { id: 'stroke', loose: true, x: L.X0 + L.RUN * lasts(v), y: L.STROKE + (s.small ? 13 : 24), keys: ['hard', 'grit'], glyph: 'M-6,5C-3,5 -3,-5 0,-5S3,5 6,5', drag: (p, from, was) => ({ hard: (was.hard ?? 0) - (p.x - from.x) / (L.RUN * .86), grit: (was.grit ?? 0) + (from.y - p.y) / (s.small ? 50 : 90) }) },
    bar(0, 'bow', 'M-3,-7V7M3,-7V7'), bar(1, 'air', 'M-6,-3C-3,-7 0,1 6,-3M-6,4C-3,0 0,8 6,4'),
    { id: 'second', loose: true, x: L.X0 + L.RUN * (v.place ?? 0) / 4, y: L.WAY + (s.small ? 16 : 24), keys: ['place', 'second'], glyph: 'M-7,0H7M0,-7V7M-5,-2L-7,0L-5,2M5,-2L7,0L5,2M-2,-5L0,-7L2,-5M-2,5L0,7L2,5', drag: (p, from, was) => ({ place: (was.place ?? 0) + 4 * (p.x - from.x) / L.RUN, second: (was.second ?? 0) + (from.y - p.y) / (s.small ? 60 : 110) }) },
  ];
};
/** its clock and how many stages there are, as they are now; and what the two at the foot are @param {PicturedState} s */
const write = s => { const kHz = s.seen.clock == null ? null : 2 ** s.seen.clock, count = Math.round(2 ** (s.seen.pails == null ? 5 + 5 * (s.v.pails ?? 0) : s.seen.pails)); return { count: msg('rack-pails-count', { count: String(count) }), clock: kHz == null ? '' : msg('rack-pails-clock', { rate: kHz < 10 ? kHz.toFixed(1) : String(Math.round(kHz)) }) }; };
/** @param {ClassicLayoutG} G */
const words = G => { const [x, y] = G.phone ? GLASS.small : GLASS.wide, L = lay({ small: G.phone }), say = root.S88ClassicLay.esc; return `<p class="bg-says" style="left:${x + L.X0}px;top:${y + (G.phone ? 9 : 26)}px"><b data-w="count"></b><b data-w="clock"></b></p>` + [msg('rack-pails-bow'), msg('rack-pails-breath')].map((t, i) => `<b class="bw-end" style="top:${y + L.KEEP - 9}px;right:${G.box[2] - x - (L.bars[i]?.[0] ?? 0) + (G.phone ? 18 : 12)}px">${say(t)}</b>`).join(''); };
const PAIL = { cap: '#5fd3b0', point: INK }, LINE = { cap: '#c8512c' };
define('brigade', { back: 'none', plate: '#cfd2c8', ink: PALE, word: INK, cap: '#54635f', point: PALE, tall: 292, glass: { ...GLASS, o: { lean: LEAN } }, words, write,
  eyes: ['level', 'note', 'clock', 'pails', 'lets_out', 'sway'], live: s => !!(s.wave && s.seen.note), draw, grips, say: { place: 'PERIODS', second: 'LEVEL 2' },
  groups: { stroke: ['STROKE', [['hard', 'HARD'], ['grit', 'GRIT'], ['bow', 'BOW'], ['air', 'BREATH'], ['touch', 'TOUCH']]], pails: ['DELAY LINE', [['pails', 'STAGES', PAIL], ['leak', 'ALIASING', PAIL], ['droop', 'DROOP', PAIL], ['hiss', 'NOISE', PAIL], ['over', 'ODD ONLY', { as: 'key' }]]],
    second: ['SECOND LINE', [['second', 'LEVEL', LINE], ['place', 'PERIODS', LINE], ['apart', 'MS', LINE], ['sway', 'VIBRATO', LINE], ['sway_hz', 'RATE', LINE]]], out: ['OUT', [['tone', 'TONE'], ['ring', 'RING'], ['breath', 'COMPAND'], ['tune', 'TUNE'], ['volume', 'VOLUME']]], time: ['TIME', [['attack', 'ATTACK'], ['release', 'RELEASE']]] },
  desk: ['stroke', 'pails', 'second', 'out', 'time'], order: ['stroke pails second out time'] });
})(typeof window !== 'undefined' ? window : globalThis);
