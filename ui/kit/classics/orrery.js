// ORRERY's panel (ui/kit/classic-panel.js): twelve voices in which anything moves anything, so the panel is about what moves what.
// In the glass the movers are planets: how far out one is, is how long it takes; how far along its arc, how deep it is; and a
// bead on the thread from it to what it moves is by how much. Each is taken hold of there, and the knobs go with it. Under it is a stone for each mover. Press one and it is in the hand: its own settings are shown, and the bead beside every
// knob is how far that mover moves that knob. All twenty routes are listed as well, and can be set there. (docs/CLASSICS.md)
(function (/** @type {typeof globalThis} */ root) {
'use strict';
/** @param {string} id @param {Record<string, string | number>} [a] */
const msg = (id, a) => root.S88L10n.t(id, a);
const W = 1290, H = 886, NIGHT = '#141c36', BLACK = '#0b0f1e', BRASS = '#c79c4e', IVORY = '#ece3cc', INK = 'rgba(236, 226, 198, 0.95)', C = { x: 645, y: 281, r: 172 }, DOMES = 520, LEAF = 650, TENS = [[0, '0'], [0.5, '5'], [1, '10']];
const AMBER = '#ffae3d', BLUE = '#4fa9ff', GREEN = '#5fd68a', VIOLET = '#a98bff', ROSE = '#ff7fa0', PALE = '#e9dfc4';
// the movers, in the engine's own order (src/stellate88/UnitOrrery.cpp)
/** @typedef {{ k: string; name: string; cap: string; says?: string }} OrreryMover */
/** @param {string} n @param {string} w @param {string} c @param {number} [k] @returns {OrreryMover[]} */
const five = (n, w, c, k = 5) => Array.from({ length: k }, (_, i) => ({ k: n + (i + 1), name: w + ' ' + (i + 1), cap: c }));
/** @type {Array<OrreryMover | null>} */
const FROM = [null, ...five('env', 'ENV', AMBER), ...five('lfo', 'LFO', BLUE), { k: 'vib', name: 'VIB', cap: ROSE }, ...five('ramp', 'RAMP', GREEN, 4), ...five('track', 'TRACK', VIOLET, 3), { k: 'lag', name: 'LAG', cap: ROSE },
  ...(/** @type {Array<[string, string]>} */ ([['key', 'How high the key is'], ['velocity', 'How hard it was struck'], ['press', 'How hard it is held'], ['wheel', 'The second wheel'], ['bend', 'The pitch wheel'], ['dice', 'A new number for every key'], ['voice', 'Which of the twelve it is']])).map(([k, says]) => ({ k, name: k.toUpperCase().replace('VELOCITY', 'TOUCH'), cap: PALE, says }))];
/** @param {string} t @param {number} [k] */
const each = (t, k = 5) => Array.from({ length: k }, (_, i) => t.replace('#', String(i + 1)));
const TO = ['', 'PITCH', 'PITCH 1', 'PITCH 2', 'WIDTH 1', 'WIDTH 2', 'LEVEL 1', 'LEVEL 2', 'NOISE', 'FM', 'CUTOFF', 'RESONANCE', 'DRIVE', 'LOUDNESS', 'PAN', 'DETUNE', 'GLIDE', 'VIBRATO', ...each('LFO # SPEED'), ...each('LFO # DEPTH'), ...each('ENV # TIME'), ...each('ENV # DEPTH'), 'LAG'];
const ROUTES = 20;
/** @typedef {{ k: string; x: number; y: number; r?: number; [key: string]: unknown }} OrreryControl */
/** @param {string} k @param {number} x @param {number} y @param {string} label @param {Record<string, unknown>} [more] @returns {OrreryControl} */
const knob = (k, x, y, label, more) => ({ k, x, y, r: 16, model: 'knurl', cap: IVORY, point: '#1a1a22', label, w: 60, nums: TENS, ...more });
/** @param {string} k @param {number} x @param {number} y @param {string} label @param {Record<string, unknown>} [more] @returns {OrreryControl} */
const sw = (k, x, y, label, more) => ({ k, x, y, as: 'press', cap: IVORY, lit: AMBER, label, ...more });
const SAW = 'M-6,4L5,-4V4', TRI = 'M-7,4L0,-4L7,4', PULSE = 'M-7,4V-4H0V4H7V-4', R1 = 158, R2 = 286, R3 = 414;
/** @param {number} n @param {number} y @returns {OrreryControl[]} */
const osc = (n, y) => [knob('freq' + n, 62, y, 'PITCH', { r: 20, w: 76, nums: [[0, '-2'], [0.4, '0'], [1, '3']] }), knob('fine' + n, 124, y, 'FINE', { nums: [[0, '-'], [0.5, '0'], [1, '+']] }), sw('tri' + n, 178, y, 'TRI', { glyph: TRI }), sw('saw' + n, 220, y, 'SAW', { glyph: SAW }), sw('pulse' + n, 262, y, 'PULSE', { glyph: PULSE }), knob('width' + n, 322, y, 'WIDTH'), knob('vol' + n, 392, y, 'LEVEL', { r: 18 })];
/** @type {OrreryControl[]} */
const leaves = [];
/** @param {string} id @param {OrreryControl[]} list */
const leaf = (id, list) => leaves.push(...list.map(c => ({ ...c, leaf: id }))), slow = { nums: undefined };
for (let i = 1; i <= 5; ++i) {
  leaf('env' + i, [knob(`env${i}_delay`, 66, LEAF, 'DELAY', slow), ...['attack', 'decay', 'sustain', 'release'].map((k, j) => ({ k: `env${i}_${k}`, x: 134 + 44 * j, y: LEAF - 4, as: 'fader', w: 30, h: 96, cap: AMBER, label: '', word: ['ATTACK', 'DECAY', 'SUSTAIN', 'RELEASE'][j] })), knob(`env${i}_depth`, 332, LEAF, 'DEPTH'), sw(`env${i}_loop`, 398, LEAF, 'LOOP')]);
  leaf('lfo' + i, [knob(`lfo${i}_rate`, 78, LEAF, 'SPEED', { r: 24, w: 80, ...slow }), { k: `lfo${i}_wave`, x: 184, y: LEAF, r: 18, model: 'selector', label: 'WAVE', w: 100, nums: [[0, 'TRI'], [0.2, 'UP'], [0.4, 'DOWN'], [0.6, 'SQUARE'], [0.8, 'STEPS'], [1, 'DRIFT']] }, { k: `lfo${i}_start`, x: 292, y: LEAF, r: 16, model: 'selector', label: 'EACH KEY', w: 90, nums: [[0, 'FREE'], [0.5, 'AGAIN'], [1, 'ONCE']] }, knob(`lfo${i}_depth`, 386, LEAF, 'DEPTH')]);
  if (i < 5) leaf('ramp' + i, [knob('ramp' + i, 90, LEAF, 'TIME', { r: 26, w: 90, ...slow })]);
  if (i < 4) leaf('track' + i, [1, 2, 3, 4, 5].map(j => ({ k: `track${i}_${j}`, x: 180 + 48 * (j - 1), y: LEAF - 4, as: 'fader', w: 30, h: 96, cap: VIOLET, label: '', word: ['LOW', '', 'MIDDLE', '', 'HIGH'][j - 1] })));
}
leaf('vib', [knob('vib_rate', 78, LEAF, 'SPEED', { r: 22, w: 80, ...slow }), knob('vib', 170, LEAF, 'DEPTH')]); leaf('lag', [knob('lag_time', 210, LEAF, 'TIME', { r: 22, w: 80, ...slow })]);
/** @type {OrreryControl[]} */
const controls = [...osc(1, R1), ...osc(2, R2),
  knob('noise', 62, R3, 'NOISE'), sw('sync_1', 124, R3, 'SYNC'), knob('fm', 184, R3, 'FM'), sw('fm_to', 238, R3, 'TO FILTER'), { k: 'stack', x: 296, y: R3, r: 15, model: 'selector', label: 'STACK', w: 62, nums: [1, 2, 3, 4, 5, 6].map((n, i) => [i / 5, String(n)]) }, knob('detune', 350, R3, 'DETUNE'), knob('glide', 408, R3, 'GLIDE'),
  { k: 'chip', x: 990, y: 136, as: 'chips', cap: '#14161c', by: 96, chips: ['OWN', 'CLEAN', 'ROUND'], tips: ['Its own: the bottom stays whatever the resonance', 'Clean until it clips', 'One volt and no further: round, and it loses its bottom as it rings'] },
  { k: 'cutoff', x: 1200, y: 186, r: 42, model: 'ribs', cap: IVORY, point: '#1a1a22', label: 'CUTOFF', w: 150, nums: [[0, '0'], [0.25, '2'], [0.5, '5'], [0.75, '7'], [1, '10']] },
  knob('resonance', 880, R2 + 8, 'RESONANCE'), knob('drive', 946, R2 + 8, 'DRIVE'), knob('env_cut', 1012, R2 + 8, 'ENV 1', { nums: [[0, '-'], [0.5, '0'], [1, '+']] }), knob('follow', 1078, R2 + 8, 'KEYS', { nums: [[0, '0'], [0.5, '1'], [1, '2']] }),
  knob('touch', 880, R3, 'LOUDER'), knob('touch_cut', 946, R3, 'BRIGHTER'), knob('spread', 1012, R3, 'UNLIKE'), knob('wide', 1078, R3, 'APART'), knob('tune', 1140, R3, 'TUNE', { nums: [[0, '-2'], [0.5, '0'], [1, '2']] }), knob('volume', 1212, R3 - 4, 'VOLUME', { r: 23, w: 80 }), ...leaves];
// what a bead sets: the route's end, by the knob it stands beside
/** @type {Record<string, number>} */
const BEADS = { tune: 1, freq1: 2, freq2: 3, width1: 4, width2: 5, vol1: 6, vol2: 7, noise: 8, fm: 9, cutoff: 10, resonance: 11, drive: 12, volume: 13, wide: 14, detune: 15, glide: 16 };
/** @param {number} i */
const domeX = i => 57 + 47 * (i - 1);
// the nineteen shapes, drawn from their own equations: p is one stage, 1 / (1 + jw)
/** @param {[number, number]} a @param {[number, number]} b @returns {[number, number]} */
const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
/** @param {number[]} cs @param {[number, number]} p @returns {[number, number]} */
const poly = (cs, p) => cs.reduceRight((s, c) => { const q = mul(s, p); return /** @type {[number, number]} */ ([q[0] + c, q[1]]); }, /** @type {[number, number]} */ ([0, 0]));
/** @type {Array<[string, number[] | number]>} */
const SHAPES = [['Low, 24 dB an octave', [0, 0, 0, 0, 1]], ['Low, 18', [0, 0, 0, 1]], ['Low, 12', [0, 0, 1]], ['Low, 6', [0, 1]], ['High, 18', [1, -3, 3, -1]], ['High, 12', [1, -2, 1]], ['High, 6', [1, -1]], ['Band, 12 a side', [0, 0, 4, -8, 4]], ['Band, 6 a side', [0, 2, -2]], ['Notch', [1, -2, 2]], ['Phase', [1, -3, 6, -4]],
  ['High 12 and low 6', [0, 2, -4, 2]], ['High 18 and low 6', [0, 2, -6, 6, -2]], ['Notch and low 6', [0, 1, -2, 2]], ['Phase and low 6', [0, 1, -3, 6, -4]], ['Two poles: low', 0], ['Two poles: notch', 1], ['Two poles: high', 2], ['Two poles: band', 3]];
/** @param {number[] | number} q */
function curve(q) {
  const out = []; for (let i = 0; i <= 38; ++i) {
    const w = 2 ** ((i / 38 - 0.5) * 9), i2 = 1 / (1 + w * w); let m;
    if (Array.isArray(q)) m = Math.hypot(...poly(q, [i2, -w * i2])); else { const re = 1 - w * w, im = 0.55 * w, d = Math.hypot(re, im); m = ([1, Math.abs(re), w * w, 0.7 * w][q] ?? 0) / d; }
    out.push((i / 2).toFixed(1) + ',' + (3 - Math.max(-28, Math.min(9, 20 * Math.log10(m + 1e-6))) * 9 / 28).toFixed(1));
  } return 'M' + out.join('L');
}
const PT = () => root.S88Parts;
/** @param {ClassicPartsKit} P @param {string} t @param {number} x0 @param {number} x1 @param {number} y */
const title = (P, t, x0, x1, y) => P.word(t, (x0 + x1) / 2, y, { size: 6.4, track: 0.34 });
// six banks: the best, sky and weather, bows and voices, struck things, clocks and hands, horns and basses and reeds
const PROGRAMS = 'orrery aurora carillon clockwork herald silk mantra solstice perihelion tides cathedral eclipse nebula monsoon glacier thunderhead gossamer rosin chorister vespers tundra lantern driftwood oracle temple icicle parlor locket porcelain pebble anvil chapel raindrop spindle fireflies abacus wicker quicksilver copper beacon comet bronze undertow kestrel antler zephyr marsh granite'.split(' ').map(n => (n === 'orrery' ? n : 'orrery-' + n));
/** @param {string} k @param {OrreryControl | undefined} c */
const beadHtml = (k, c) => { if (!c) return ''; const r = c.r || 16, x = c.x + r * 0.78 + 9, y = c.y - r * 0.78 - 9, toId = BEADS[k] ?? 0; return `<div class="or-bead" data-or-bead="${toId}" role="slider" tabindex="0" aria-orientation="vertical" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0" aria-label="How far it moves ${(TO[toId] ?? '').toLowerCase()}" style="left:${(x - 11).toFixed(1)}px;top:${(y - 11).toFixed(1)}px"><svg viewBox="-11 -11 22 22" aria-hidden="true"><circle class="bd-ring" r="8.4"/><path class="bd-arc"/><circle class="bd-ball" r="4.6"/></svg></div>`; };
/** @param {Array<OrreryMover | string | null>} list @param {string} [blank] */
const option = (list, blank) => list.map((t, i) => (i || blank ? `<option value="${i}">${i ? (typeof t === 'string' ? t : t ? t.name : '') : blank}</option>` : '')).join('');
// the glass's measures: a body from NEAR the sun to FAR takes QUICK to SLOW seconds, and its depth takes it along ARC (radians)
const NEAR = 28, FAR = 124, QUICK = 0.01, SLOW = 100, ARC = 2, RIM = 141, STILL = 134, REACH = 23;
/** @param {number} v @param {number} a @param {number} b */
const within = (v, a, b) => Math.max(a, Math.min(b, v));
/** @param {number} v */
const three = v => Number(v.toPrecision(3));
/** @param {number} s */
const outAt = s => NEAR + (FAR - NEAR) * within(Math.log(Math.max(s, 1e-6) / QUICK) / Math.log(SLOW / QUICK), 0, 1);
/** @param {number} r */
const takes = r => QUICK * (SLOW / QUICK) ** ((r - NEAR) / (FAR - NEAR));
/** @typedef {{ rate?: string; times?: string[]; along?: string }} OrreryStand */
/** the settings a mover's body stands for: RATE (a speed) or TIMES (lengths, all of them together), and what takes it along its arc
 * @param {number} i @returns {OrreryStand | null} */
function stands(i) {
  const m = FROM[i]; if (!m) return null;
  const k = m.k;
  if (/^env/.test(k)) return { times: ['attack', 'decay', 'release'].map(q => k + '_' + q), along: k + '_depth' };
  if (/^lfo/.test(k)) return { rate: k + '_rate', along: k + '_depth' };
  if (k === 'vib') return { rate: 'vib_rate', along: 'vib' };
  if (/^ramp/.test(k)) return { times: [k] };
  if (k === 'lag') return { times: ['lag_time'] };
  return k === 'wheel' ? { along: 'wheel' } : null; // (what the hand and the dice do is set by nothing here)
}
/** @param {ClassicFace} face */
function glass(face) {
  const sun = 'or-sun-' + face.name.replace(/\W/g, '-'); // (a page may have two of them)
  let stars = '', rnd = 7; const next = () => (rnd = rnd * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 110; ++i) { const a = next() * 6.283, d = Math.sqrt(next()) * 168; stars += `<circle class="or-star" cx="${(d * Math.cos(a)).toFixed(1)}" cy="${(d * Math.sin(a)).toFixed(1)}" r="${(0.25 + 0.65 * next() ** 3).toFixed(2)}"/>`; }
  const rings = [0.01, 0.1, 1, 10, 100].map(t => `<circle class="or-orbit" r="${outAt(t).toFixed(1)}"/>`).join('');
  const times = [0.1, 1, 10].map(t => `<text x="0" y="${(2 - outAt(t)).toFixed(1)}" text-anchor="middle">${msg('orrery-seconds', { n: t })}</text>`).join('');
  return `<div class="or-glass" style="left:${C.x - C.r}px;top:${C.y - C.r}px;width:${2 * C.r}px;height:${2 * C.r}px" role="group" aria-label="${msg('orrery-glass')}"><svg viewBox="-172 -172 344 344"><defs><radialGradient id="${sun}"><stop offset="0" stop-color="#fffbe8"/><stop offset=".35" stop-color="#ffd27a"/><stop offset="1" stop-color="#ff9a2a" stop-opacity="0"/></radialGradient></defs><g aria-hidden="true">${stars}${rings}<g class="or-times">${times}</g><circle data-or="sun" r="0" fill="url(#${sun})"/><g data-or="orbits"></g><g data-or="rays"></g><rect x="-30" y="9" width="60" height="10" rx="3" fill="#0b1736"/><text data-or="caption" x="0" y="16" text-anchor="middle" font-size="6" fill="#fff">Settings · Live —</text><g data-or="words" class="or-word"></g></g><g data-or="planets"></g><g data-or="grips"></g></svg></div><output class="or-tag" data-or="tag" aria-hidden="true" hidden></output>`;
}
root.S88Classics.define('orrery', { face: 'low', w: W, h: H, ink: INK, controls,
  body: P => P.plate(0, 0, W, H, BLACK, 'satin', 1, 'cl-body') + P.plate(12, 12, W - 24, 62, '#101730', 'satin', 4, 'cl-inset') + P.plate(12, 82, W - 24, 396, NIGHT, 'satin', 5, 'cl-raised') + P.plate(12, 486, W - 24, 72, BRASS, 'brushed', 6, 'cl-raised') + P.plate(12, 566, 492, 178, NIGHT, 'satin', 2, 'cl-raised') + P.plate(512, 566, W - 524, 178, '#080c1a', 'satin', 7, 'cl-inset') + P.plate(12, 752, W - 24, 128, BLACK, 'satin', 9, 'cl-inset'),
  print: P => P.word('ORRERY', 38, 51, { size: 17, track: 0.55, wide: 1.15, pen: 2, anchor: 'start' }) + title(P, 'ONE', 34, 420, 102) + title(P, 'TWO', 34, 420, 230) + title(P, 'BETWEEN THEM', 34, 420, 358) + title(P, 'FILTER', 850, 1130, 102) + title(P, 'TOUCH', 850, 976, 358) + title(P, 'TWELVE VOICES', 982, 1108, 358) + title(P, 'OUT', 1114, 1250, 358)
    + (/** @type {Array<[number, number, number]>} */ ([[34, 426, 210], [34, 426, 338], [864, 1256, 338]])).map(q => P.line(q[0], q[2], q[1], q[2])).join('') + `<g style="--pt-ink:#1d1608">${FROM.map((q, i) => (q ? P.word(q.name, domeX(i), 550, { size: 4.9, track: 0.12 }) : '')).join('')}</g>`
    + PROGRAMS.slice(0, 8).map((_, i) => P.word(String(i + 1), 1000 + 32 * i, 67, { size: 4.6 })).join('') + P.word('PITCH', 58, 874, { size: 4.6 }) + P.word('WHEEL', 118, 874, { size: 4.6 }) + P.word('BANK', 972, 67, { size: 4.6 }),
  over: (_P, face) => glass(face) + SHAPES.map(([t, q], i) => `<button type="button" class="or-shape" data-cl-pick="" data-or-shape data-to="${i}" aria-pressed="false" aria-label="Filter shape: ${t}" title="${t}" style="left:${860 + 28.6 * (i % 10) - (i > 9 ? -14 : 0)}px;top:${i > 9 ? 214 : 190}px;--cap:#2a3350;--pt-at:${PT().ink('cl-tile', '#2a3350')}"><svg viewBox="0 0 19 12" aria-hidden="true"><path d="${curve(q)}"/></svg></button>`).join('')
    + FROM.map((q, i) => (q ? `<button type="button" class="or-mover" data-or-mover="${i}" aria-pressed="false" aria-label="${q.name} in the hand" title="${q.name}${q.says ? ': ' + q.says.toLowerCase() : ''}. Press, and the beads say how far it moves each thing" style="left:${domeX(i) - 19}px;top:${DOMES - 19}px;--cap:${q.cap};--pt-at:${PT().ink('cl-dome', q.cap)}"></button>` : '')).join('')
    + Object.keys(BEADS).map(k => beadHtml(k, controls.find(c => c.k === k))).join('')
    + [1, 2, 3].map(i => `<label class="cl-leaf or-from" data-cl-leaf="track${i}" hidden style="left:34px;top:${LEAF - 12}px;width:100px"><select data-or-set="track${i}_from" aria-label="Track ${i} bends">${option(FROM)}</select></label>`).join('') + `<label class="cl-leaf or-from" data-cl-leaf="lag" hidden style="left:34px;top:${LEAF - 12}px;width:100px"><select data-or-set="lag_from" aria-label="Lag slows">${option(FROM)}</select></label>`
    + `<svg class="pt-ink" aria-hidden="true" data-or="hand"></svg>`
    + `<div class="or-routes" style="left:524px;top:575px;width:742px" role="group" aria-label="The twenty routes">${Array.from({ length: ROUTES }, (_, i) => `<div class="or-route is-free" data-or-route="${i + 1}"><select data-or-set="m${i + 1}_from" aria-label="Route ${i + 1}: what moves">${option(FROM, '-')}</select><select data-or-set="m${i + 1}_to" aria-label="Route ${i + 1}: what it moves">${option(TO, '-')}</select><div class="or-amount" role="slider" tabindex="0" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0" aria-label="Route ${i + 1}: how far"><i></i></div><button type="button" class="or-off" aria-label="Route ${i + 1} off" title="Off">×</button></div>`).join('')}</div>`,
  tick: (box, track, face) => alive(box, track, face),
  programs: { x: 900, first: 1000, by: 32, y: 50, cap: IVORY, list: PROGRAMS },
  wheels: [{ k: 'bend', x: 58, y: 811, back: true, name: 'pitch wheel', cap: IVORY }, { k: 'wheel', x: 118, y: 811, name: 'modulation wheel', cap: BLUE }],
  keys: { x: 164, y: 758, low: 24, high: 108, white: '#f0e8d2', black: '#151b30' },
});


// ======================================================================= what is set, and its hands
/** @typedef {{ i: number | string; from: number; to: number; amount: number }} OrreryRoute */
/** @typedef {{ d: number; a: number; x: number; y: number }} OrreryGoal */
/** @typedef {{ i: number; q: OrreryStand | null; x: number; y: number; g: SVGGElement; way: SVGPathElement | null; gone: SVGPathElement | null; ring: SVGCircleElement | null; near: SVGCircleElement | null }} OrreryBody */
/** @typedef {{ key: string; q: OrreryRoute; nth: number; x: number; y: number; b?: OrreryBody; e?: OrreryGoal; el: SVGPathElement; g: SVGGElement; near: SVGCircleElement }} OrreryThread */
/** @typedef {OrreryBody | OrreryThread} OrreryGripObj */
/** @typedef {{ node: string; key: string; scale?: number; value: number; min: number; max: number; def: number }} OrreryParam */

/** @type {Map<string, number>} */
const hands = new Map(); // (by panel, the mover in the hand: it stays there from patch to patch)
/** @param {HTMLElement} box @param {number} track @param {ClassicFace} face @returns {ClassicTickReturn} */
function alive(box, track, face) {
  const mine = new Set(face.module.knobs.map(k => k.node)), which = track + ' ' + face.name; let hand = hands.get(which) ?? 6; // (a rack may have two: each has its own numbers and its own hand)
  const HS = root.S88Hosts;
  /** @param {Record<string, number>} set @param {string} label @param {string} [merge] */
  const put = (set, label, merge) => { // (several at once are one step back)
    const was = root.S88.song; root.S88C.exec('track.knobs', { t: track, set: Object.fromEntries(Object.keys(set).map(k => [keys[k] ?? k, (set[k] ?? 0) * (scale[k] ?? 1)])) }, { label, ...(merge ? { merge } : {}) });
    if (root.S88.song !== was) { const RS = root.S88RackStudio, at = HS.at(root.S88.song, track); if (RS && at) RS.state.seen = root.S88.song.micro?.[at.design]; look(); } }; // (this panel shows it already: the page is not drawn again under the hand)
  /** @type {Record<string, string>} */ const keys = {};
  /** @type {Record<string, number>} */ const val = {};
  /** @type {Record<string, number>} */ const scale = {};
  /** @type {Record<string, { min: number; max: number; start: number }>} */ const has = {}; // (HAS.start: where it was when the panel was opened, as its knob has it)
  // (a panel's numbers are what is read on it; these are the engine's)
  /** @type {unknown} */ let seen = null;
  /** @type {unknown} */ let lookRack;
  /** @type {OrreryRoute[]} */ let routes = [];
  /** @param {number} i */ const mover = i => FROM[i] ?? { k: '', name: '', cap: PALE };
  /** the numbers as the song has them, and everything that shows one */
  function look() {
    const tr = root.S88.song.tracks[track]; if (!tr) return;
    const a = HS.at ? HS.at(root.S88.song, track) : null, g = a && root.S88.song.micro?.[a.design]; if (g === seen && tr.patch.rack === lookRack) return; seen = g; lookRack = tr.patch.rack;
    for (const p of /** @type {OrreryParam[]} */ (HS.params(root.S88.song, track))) { if (!mine.has(p.node)) continue; const m = /\.i_(\w+)$/.exec(p.node); if (m || /i_/.test(p.node)) { const k = (m && m[1]) ? m[1] : p.node.slice(p.node.indexOf('i_') + 2); const sc = p.scale || 1; keys[k] = p.key; scale[k] = sc; val[k] = p.value / sc; has[k] ||= { min: p.min / sc, max: p.max / sc, start: p.def / sc }; } }
    routes = Array.from({ length: ROUTES }, (_, i) => ({ i: i + 1, from: Math.round(val[`m${i + 1}_from`] ?? 0), to: Math.round(val[`m${i + 1}_to`] ?? 0), amount: val[`m${i + 1}_amount`] ?? 0 })); shown();
  }
  /** @param {OrreryRoute} q */ const used = q => q.from > 0 && q.to > 0;
  /** @param {number} to */ const of = to => routes.find(q => q.from === hand && q.to === to);
  function shown() {
    const qHand = mover(hand), colour = qHand.cap; box.style.setProperty('--hand', colour);
    box.querySelectorAll('[data-or-shape]').forEach(el => { const b = /** @type {HTMLElement} */ (el), on = Number(b.dataset.to) === Math.round(val.shape ?? 0); b.classList.toggle('is-in', on); b.setAttribute('aria-pressed', String(on)); });
    box.querySelectorAll('[data-or-mover]').forEach(el => { const b = /** @type {HTMLElement} */ (el), i = Number(b.dataset.orMover), on = i === hand; b.classList.toggle('is-in', on); b.classList.toggle('is-used', routes.some(q => used(q) && q.from === i) || i === 2 || i === 1 && (val.env_cut ?? 0) !== 0); b.setAttribute('aria-pressed', String(on)); });
    box.querySelectorAll('[data-cl-leaf]').forEach(el => { const e = /** @type {HTMLElement} */ (el); e.hidden = e.dataset.clLeaf !== qHand.k; });
    box.querySelectorAll('[data-or-bead]').forEach(el => { const b = /** @type {HTMLElement} */ (el), to = Number(b.dataset.orBead), q = of(to), v = q ? q.amount : 0, a = v * 2.6, x = 8.4 * Math.sin(a), y = -8.4 * Math.cos(a), toName = TO[to] ?? ''; b.classList.toggle('is-on', !!q && v !== 0); b.classList.toggle('is-moved', routes.some(r => used(r) && r.to === to)); b.setAttribute('aria-valuenow', String(Math.round(v * 100))); b.setAttribute('aria-valuetext', `${qHand.name} moves ${toName.toLowerCase()} by ${Math.round(v * 100)}`); b.title = `${qHand.name} to ${toName}: ${Math.round(v * 100)}`; b.querySelector('.bd-arc')?.setAttribute('d', v ? `M0,-8.4A8.4,8.4 0 ${Math.abs(a) > Math.PI ? 1 : 0} ${a > 0 ? 1 : 0} ${x.toFixed(2)},${y.toFixed(2)}` : ''); });
    box.querySelectorAll('[data-or-set]').forEach(el => { const s = /** @type {HTMLSelectElement} */ (el), key = s.dataset.orSet ?? '', v = String(Math.round(val[key] ?? 0)); if (s.value !== v) s.value = v; });
    box.querySelectorAll('[data-or-route]').forEach(el => { const e = /** @type {HTMLElement} */ (el), q = routes[Number(e.dataset.orRoute) - 1], a = /** @type {HTMLElement | null} */ (e.querySelector('.or-amount')); if (!q || !a) return; e.classList.toggle('is-free', !used(q)); e.style.setProperty('--hand', used(q) ? mover(q.from).cap : '#51607f'); a.setAttribute('aria-valuenow', String(Math.round(q.amount * 100))); a.style.setProperty('--l', (q.amount < 0 ? 50 + 50 * q.amount : 50) + '%'); a.style.setProperty('--n', 50 * Math.abs(q.amount) + '%'); a.title = String(Math.round(q.amount * 100)); });
    const h = /** @type {HTMLElement | null} */ (box.querySelector('[data-or="hand"]')), q = qHand, drives = hand === 1 ? 'IT OPENS THE FILTER' : hand === 2 ? 'IT IS THE LOUDNESS' : q.says ? q.says.toUpperCase() : /^track/.test(q.k) ? 'BENDS' : q.k === 'lag' ? 'SLOWS' : '';
    if (h && h.dataset.hand !== String(hand)) root.S88Type.at(box, () => { const P = root.S88Classics.kit; h.dataset.hand = String(hand); h.innerHTML = `<g style="--pt-ink:${q.cap}">${P.word(q.name, 34, 588, { size: 9, track: 0.34, pen: 1.4, anchor: 'start' })}</g>` + (drives ? P.word(drives, q.says ? 34 : /^BENDS|^SLOWS/.test(drives) ? 34 : 488, q.says ? LEAF : /^BENDS|^SLOWS/.test(drives) ? LEAF - 20 : 588, { size: 5.2, anchor: q.says || /^BENDS|^SLOWS/.test(drives) ? 'start' : 'end' }) : ''); });
    layout();
  }
  /** the mover in the hand moves TO by V: its route, or the first free one @param {number} to @param {number} v @param {string} [merge] */
  function route(to, v, merge) {
    const q = of(to) || routes.find(r => !used(r)); if (!q) { box.querySelector('.or-routes')?.animate([{ opacity: 0.3 }, { opacity: 1 }], 350); return; }
    put(v === 0 && !merge ? { [`m${q.i}_from`]: 0, [`m${q.i}_to`]: 0, [`m${q.i}_amount`]: 0 } : { [`m${q.i}_from`]: hand, [`m${q.i}_to`]: to, [`m${q.i}_amount`]: v }, `${mover(hand).name} TO ${TO[to] ?? ''}`, merge);
  }
  /** @param {number} v */
  const round = v => Math.round(Math.max(-1, Math.min(1, v)) * 100) / 100; let grips = 0;
  /** @param {HTMLElement | null} el @param {() => number} get @param {(v: number, merge?: string) => void} set @param {boolean} [across] */
  function pulled(el, get, set, across) {
    if (!el) return;
    root.S88Hold.over(el, ev => { if (ev.button) return; ev.preventDefault(); ev.stopPropagation(); el.focus({ preventScroll: true }); el.setPointerCapture(ev.pointerId); const was = get(), at = across ? ev.clientX : ev.clientY, k = box.getBoundingClientRect().width / W, merge = 'orrery ' + track + ' ' + ++grips; el.classList.add('is-dragging');
      const move = (/** @type {PointerEvent} */ e) => { let v = was + (across ? e.clientX - at : at - e.clientY) / k / 70; if (Math.abs(v) < 0.025) v = 0; if (round(v) !== get()) set(round(v), merge); }, up = () => { el.classList.remove('is-dragging'); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); if (get() === 0) set(0); };
      el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); });
    el.addEventListener('dblclick', () => set(0));
    el.addEventListener('keydown', ev => { const by = /** @type {Record<string, number>} */ ({ ArrowUp: 0.01, ArrowRight: 0.01, ArrowDown: -0.01, ArrowLeft: -0.01, PageUp: 0.1, PageDown: -0.1 })[ev.key]; if (by) set(round(get() + by), 'orrery key ' + track); else if (ev.key === 'Delete' || ev.key === 'Backspace' || ev.key === 'Home') set(0); else return; ev.preventDefault(); ev.stopPropagation(); });
  }
  box.querySelectorAll('[data-or-bead]').forEach(el => { const b = /** @type {HTMLElement} */ (el), to = Number(b.dataset.orBead); pulled(b, () => { const q = of(to); return q ? q.amount : 0; }, (v, merge) => { if (v || of(to)) route(to, v, merge); }); });
  box.querySelectorAll('[data-or-route]').forEach(el => { const e = /** @type {HTMLElement} */ (el), i = Number(e.dataset.orRoute); pulled(/** @type {HTMLElement | null} */ (e.querySelector('.or-amount')), () => routes[i - 1]?.amount ?? 0, (v, merge) => put({ [`m${i}_amount`]: v }, 'ROUTE ' + i, merge), true); e.querySelector('.or-off')?.addEventListener('click', () => put({ [`m${i}_from`]: 0, [`m${i}_to`]: 0, [`m${i}_amount`]: 0 }, 'ROUTE ' + i + ' OFF')); });
  box.addEventListener('change', ev => { const s = ev.target instanceof Element ? /** @type {HTMLSelectElement | null} */ (ev.target.closest('[data-or-set]')) : null; if (!s) return; ev.stopPropagation(); const k = s.dataset.orSet ?? '', m = /^m(\d+)_/.exec(k), more = m && routes[Number(m[1]) - 1]?.amount === 0 ? { [`m${m[1]}_amount`]: 0.3 } : {}; put({ [k]: +s.value, ...more }, 'ROUTE'); });
  box.addEventListener('click', ev => {
    const s = ev.target instanceof Element ? /** @type {HTMLElement | null} */ (ev.target.closest('[data-or-shape]')) : null; if (s) { ev.stopImmediatePropagation(); put({ shape: Number(s.dataset.to) }, 'FILTER SHAPE'); return; }
    const b = ev.target instanceof Element ? /** @type {HTMLElement | null} */ (ev.target.closest('[data-or-mover]')) : null; if (b) { hands.set(which, hand = Number(b.dataset.orMover)); shown(); }
  }, true);
  box.addEventListener('keydown', ev => { const b = ev.target instanceof Element ? /** @type {HTMLElement | null} */ (ev.target.closest('[data-or-mover]')) : null, by = b && /** @type {Record<string, number>} */ ({ ArrowRight: 1, ArrowLeft: -1 })[ev.key]; if (!b || !by) return; const q = /** @type {HTMLElement | null} */ (box.querySelector(`[data-or-mover="${Number(b.dataset.orMover) + by}"]`)); if (q) q.focus({ preventScroll: true }); ev.preventDefault(); ev.stopPropagation(); });

  // ===================================================================== the glass
  // A map of what is set, and the place to set it. Every body and bead stands where its setting puts it, playing or not, so it
  // is drawn from the song alone and moved in place; what has an ivory ring can be moved. Only the sun is a live reading: the
  // last strike that was measured.
  /** @param {string} k */
  const part = k => box.querySelector(`[data-or="${k}"]`);
  const sun = part('sun'), caption = part('caption');
  /** @type {(() => void) | null} */ let stopHits = null;
  const radii = Array.from({ length: 128 }, (_, i) => String(9 * i / 127));
  /** @param {{ live?: boolean; hits: Array<{ level: number }> }} d */
  function strike(d) {
    const hit = d.live && d.hits[d.hits.length - 1];
    sun?.setAttribute('r', hit ? (radii[Math.round(127 * hit.level)] ?? '0') : '0');
    if (caption) caption.textContent = hit ? 'Settings · Live hit' : 'Settings · Live —';
  }
  function pause() {
    if (!stopHits) return;
    stopHits();
    stopHits = null;
    sun?.setAttribute('r', '0');
    if (caption) caption.textContent = 'Settings · Live —';
  }
  const glassBox = /** @type {(HTMLElement & { feedbackAt?: (x: number, y: number) => string }) | null} */ (box.querySelector('.or-glass')), tag = /** @type {HTMLElement | null} */ (part('tag'));
  /** @type {Map<number, OrreryBody>} */ const bodies = new Map();
  /** @type {Map<string, OrreryThread>} */ const threads = new Map();
  /** @type {Map<number, number>} */ const homes = new Map();
  /** @type {Map<number, OrreryGoal>} */ let goalsAt = new Map();
  let goalsAre = '';
  /** @type {OrreryGripObj | null} */ let held = null;
  let reach = REACH;
  /** @template {keyof SVGElementTagNameMap} K @param {K} name @param {Record<string, string | number>} a @param {Element | null} [into] @returns {SVGElementTagNameMap[K]} */
  const node = (name, a, into) => { const e = root.document.createElementNS('http://www.w3.org/2000/svg', name); for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v)); if (into) into.append(e); return e; };
  /** @param {Element} e @param {Record<string, string | number>} a */
  const say = (e, a) => { for (const [k, v] of Object.entries(a)) if (e.getAttribute(k) !== String(v)) e.setAttribute(k, String(v)); };
  /** @param {number} v */ const percent = v => Math.round(100 * v);
  /** @param {number} s */ const long = s => (s < 0.9995 ? msg('orrery-milliseconds', { n: three(1000 * s) }) : msg('orrery-seconds', { n: three(s) }));
  // ---- what a body stands for, read and set
  /** how long a mover takes, in seconds: once round, or an envelope's attack, decay and release together @param {OrreryStand} q */
  const seconds = q => (q.rate ? 1 / (val[q.rate] ?? 1) : (q.times ?? []).reduce((n, k) => n + (val[k] ?? 0), 0));
  /** the settings that make it take S seconds: an envelope keeps its shape @param {OrreryStand} q @param {number} s @param {Record<string, number>} [was] @returns {Record<string, number>} */
  function lasting(q, s, was = val) {
    if (q.rate) { const lim = has[q.rate] ?? { min: 0.01, max: 100 }; return { [q.rate]: three(within(1 / s, lim.min, lim.max)) }; }
    const times = q.times ?? [], all = times.reduce((n, k) => n + (was[k] ?? 0), 0), one = times.length === 1;
    return Object.fromEntries(times.map(k => { const lim = has[k] ?? { min: 0, max: 100 }; return [k, one && s <= QUICK * 1.03 ? lim.min : three(within(one ? s : (was[k] ?? 0) * s / all, lim.min, lim.max))]; }));
  }
  /** @param {OrreryStand} q */
  const reads = q => [q.rate ? msg('orrery-hertz', { n: three(val[q.rate] ?? 0) }) : q.times ? long(seconds(q)) : '', q.along ? msg(q.along === 'wheel' ? 'orrery-up' : 'orrery-depth', { n: percent(val[q.along] ?? 0) }) : ''].filter(Boolean).join(' · ');
  /** @param {number} i @param {OrreryStand} q */
  const named = (i, q) => msg(!q.rate && !q.times ? 'orrery-wheel' : q.rate ? 'orrery-speed-and-depth' : q.along ? 'orrery-length-and-depth' : 'orrery-length', { name: mover(i).name });
  /** @param {string} k */
  const word = k => 'rack ' + track + ' ' + (keys[k] ?? ''); // (one step of undo, by the word its own knob uses)

  // ---- where things are
  /** @param {number} r @param {number} a */
  const spot = (r, a) => ({ x: r * Math.cos(a), y: r * Math.sin(a) });
  /** @param {OrreryStand | null} q */
  const out = q => (q && (q.rate || q.times) ? outAt(seconds(q)) : STILL);
  /** @param {OrreryStand} q */
  const width = q => (q.along === 'wheel' ? 0.5 : ARC);
  /** @param {{ i: number; q: OrreryStand | null }} b */
  const angle = b => (homes.get(b.i) ?? 0) + (b.q && b.q.along ? (within(val[b.q.along] ?? 0, 0, 1) - 0.5) * width(b.q) : 0);
  /** a body new to the glass is given a part of the sky of its own, clear of those that are there and of what it moves
   * @param {number} i @param {OrreryStand | null} q @param {OrreryGoal[]} ends */
  function home(i, q, ends) {
    if (homes.has(i)) return;
    let best = 0, room = -1;
    for (let k = 0; k < 18 && room < 36; ++k) {
      const a0 = i * 2.399963 + k * 0.349; homes.set(i, a0); const me = spot(out(q), angle({ i, q }));
      const near = Math.min(99, ...[...bodies.values()].filter(b => b.i !== i).map(b => Math.hypot(b.x - me.x, b.y - me.y)), ...ends.map(e => 0.55 * Math.hypot(e.x - me.x, e.y - me.y)));
      if (near > room) { room = near; best = a0; }
    }
    homes.set(i, best);
  }
  /** @param {number} r @param {number} a @param {number} b */
  const arc = (r, a, b) => { const p = spot(r, a), q = spot(r, b); return `M${p.x.toFixed(2)},${p.y.toFixed(2)}A${r.toFixed(2)},${r.toFixed(2)} 0 0 1 ${q.x.toFixed(2)},${q.y.toFixed(2)}`; };
  /** a thread bows toward the sun; two between the same two things are apart @param {OrreryThread} t */
  const bend = t => { const b = t.b ?? { x: 0, y: 0 }, e = t.e ?? { x: 0, y: 0 }, side = t.nth * 26, l = Math.hypot(e.x - b.x, e.y - b.y) || 1; return { x: 0.6 * (b.x + e.x) - side * (e.y - b.y) / l, y: 0.6 * (b.y + e.y) + side * (e.x - b.x) / l }; };
  /** @param {OrreryThread} t @param {number} u */
  const on = (t, u) => { const b = t.b ?? { x: 0, y: 0 }, e = t.e ?? { x: 0, y: 0 }, c = bend(t), v = 1 - u; return { x: v * v * b.x + 2 * v * u * c.x + u * u * e.x, y: v * v * b.y + 2 * v * u * c.y + u * u * e.y }; };
  const MID = 0.54, SPAN = 0.34; // (a bead: nothing in the middle of its thread, all of it by the thing moved, all the other way by the mover)

  /** @param {Element} e @param {string} name */
  function grip(e, name) { say(e, { role: 'slider', tabindex: 0, 'aria-label': name }); e.classList.add('or-grip'); }
  /** @param {number} i @param {OrreryGoal[]} ends @returns {OrreryBody} */
  function newBody(i, ends) {
    const q = stands(i), cap = mover(i).cap; home(i, q, ends);
    const way = q && q.along ? node('path', { class: 'or-way', stroke: cap }, part('orbits')) : null;
    const gone = way ? node('path', { class: 'or-gone', stroke: cap }, part('orbits')) : null;
    const ring = q && (q.rate || q.times) ? node('circle', { class: 'or-orbit is-used' }, part('orbits')) : null;
    const g = node('g', { class: 'or-body', 'data-i': i }, part('planets'));
    const near = q ? node('circle', { class: 'or-reach', r: reach }, g) : null;
    node('circle', { class: 'or-halo', r: 11, fill: cap, opacity: 0.2 }, g); if (q) node('circle', { class: 'or-ring', r: 7.6 }, g);
    node('circle', { r: q ? 5 : 3, fill: cap }, g); node('circle', { cx: -1.4, cy: -1.6, r: 1.2, fill: '#fff', opacity: 0.75 }, g);
    if (q) grip(g, named(i, q));
    const b = { i, q, x: 0, y: 0, g, way, gone, ring, near };
    bodies.set(i, b); return b;
  }
  /** @param {string} key @param {OrreryRoute} q @returns {OrreryThread} */
  function newThread(key, q) {
    const cap = mover(q.from).cap, el = node('path', { class: 'or-ray', stroke: cap }, part('rays'));
    const g = node('g', { class: 'or-weight', 'data-or-thread': key }, part('grips')), near = node('circle', { class: 'or-reach', r: reach }, g); node('circle', { r: 3, fill: cap }, g); node('circle', { class: 'or-ring', r: 4.6 }, g);
    grip(g, msg('orrery-moves', { from: mover(q.from).name, to: (TO[q.to] ?? '').toLowerCase() }));
    const t = { key, q, nth: 0, x: 0, y: 0, el, g, near };
    threads.set(key, t); return t;
  }
  /** @template K @param {Map<K, { g?: Element; el?: Element; way?: Element | null; gone?: Element | null; ring?: Element | null }>} map @param {Set<K>} keep */
  const drop = (map, keep) => { for (const [k, o] of map) if (!keep.has(k)) { for (const e of [o.g, o.el, o.way, o.gone, o.ring]) if (e) e.remove(); map.delete(k); } };
  /** everything in the glass brought to where the song has it: made only when it was not there, moved in place when it was */
  function layout() {
    /** @type {OrreryRoute[]} */
    const live = [{ i: 'env_cut', from: 1, to: 10, amount: val.env_cut ?? 0 }, ...routes.filter(used)], there = new Set([1, 2, hand, ...live.map(q => q.from), ...(val.vib ? [11] : [])]);
    const goals = [...new Set(live.map(q => q.to))].sort((a, b) => a - b); if (goals.join() !== goalsAre) {
      goalsAre = goals.join(); goalsAt = new Map(goals.map((d, i) => { const a = (i + 0.5) / goals.length * 6.2832 - 1.5708; return /** @type {[number, OrreryGoal]} */ ([d, { d, a, ...spot(RIM, a) }]); })); const ends = [...goalsAt.values()];
      // Tangential names in the annulus beyond the ray endpoints.
      // Even all 21 simultaneous destinations have a sector apiece.
      root.S88Type.at(box, () => {
        const words = part('words'); if (words) words.innerHTML = ends.map(e => {
          const rear = Math.sin(e.a)>0, turn = e.a*180/Math.PI + (rear ? -90 : 90);
          const p = spot(153,e.a), width = Math.min(58, 900 / ends.length - 6);
          const word = root.S88Classics.kit.word(TO[e.d] ?? '',0,2,{size:5.4,track:.1,width});
          // Keep a clear margin even where a curved ray or star passes behind the name.
          const backing = `<rect x="${-width/2-2}" y="-6.5" width="${width+4}" height="13" rx="2" fill="#040819"/>`;
          return `<circle cx="${e.x.toFixed(1)}" cy="${e.y.toFixed(1)}" r="2.6" fill="#f3dca4"/>` +
            `<g class="or-label" transform="translate(${p.x} ${p.y}) rotate(${turn})">${backing}${word}</g>`;
        }).join('');
      });
    }
    drop(bodies, there); for (const i of [...there].sort((a, b) => a - b)) {
      const ends = live.filter(q => q.from === i).flatMap(q => { const g = goalsAt.get(q.to); return g ? [g] : []; });
      const b = bodies.get(i) || newBody(i, ends), r = out(b.q), a = angle(b), h = homes.get(i) ?? 0; Object.assign(b, spot(r, a));
      say(b.g, { transform: `translate(${b.x.toFixed(2)},${b.y.toFixed(2)})` }); for (const e of [b.g, b.gone]) if (e) e.classList.toggle('is-hand', i === hand);
      if (b.ring) say(b.ring, { r: r.toFixed(2) });
      if (b.way && b.q) { const w = width(b.q) / 2; say(b.way, { d: arc(r, h - w, h + w) }); if (b.gone) say(b.gone, { d: a - h + w > 0.004 ? arc(r, h - w, a) : '' }); }
      if (b.q) say(b.g, { 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': b.q.rate || b.q.times ? Math.round(100 * (b.q.rate ? FAR - r : r - NEAR) / (FAR - NEAR)) : percent(val[b.q.along ?? ''] ?? 0), 'aria-valuetext': reads(b.q) });
    }
    /** @type {Record<string, number>} */
    const pairs = {};
    /** @param {OrreryRoute} q */
    const ofKey = q => [q.i, q.from, q.to].join('-');
    drop(threads, new Set(live.map(ofKey)));
    for (const q of live) {
      const t = threads.get(ofKey(q)) || newThread(ofKey(q), q), pair = q.from + '-' + q.to, b = bodies.get(q.from), e = goalsAt.get(q.to);
      Object.assign(t, { q, b, e, nth: pairs[pair] = (pairs[pair] ?? -1) + 1 });
      const c = bend(t), n = percent(q.amount); Object.assign(t, on(t, MID + SPAN * q.amount));
      if (b && e) say(t.el, { d: `M${b.x.toFixed(2)},${b.y.toFixed(2)}Q${c.x.toFixed(2)},${c.y.toFixed(2)} ${e.x.toFixed(2)},${e.y.toFixed(2)}`, 'stroke-width': (0.6 + 2.6 * Math.abs(q.amount)).toFixed(2), 'stroke-dasharray': q.amount < 0 ? '3 2' : 'none' });
      say(t.g, { transform: `translate(${t.x.toFixed(2)},${t.y.toFixed(2)})`, 'aria-valuemin': -100, 'aria-valuemax': 100, 'aria-valuenow': n, 'aria-valuetext': n + '%' });
    }
    if (held) tell(held);
  }
  // ---- the value, over the finger
  /** @param {OrreryGripObj} o */
  const says = o => ('key' in o ? `${mover(o.q.from).name} → ${(TO[o.q.to] ?? '').toLowerCase()} · ${percent(o.q.amount)}%` : `${mover(o.i).name} · ${o.q ? reads(o.q) : ''}`);
  let later = 0;
  /** @param {OrreryGripObj} o @param {number} [ms] */
  function tell(o, ms) {
    if (!tag) return;
    const x = within(C.x + o.x, C.x - 90, C.x + 90), y = C.y + o.y - reach - 4, text = says(o); root.clearTimeout(later);
    if (tag.textContent !== text) tag.textContent = text; tag.style.left = x.toFixed(1) + 'px'; tag.style.top = y.toFixed(1) + 'px'; tag.hidden = false;
    if (ms) later = root.setTimeout(hush, ms);
  }
  const hush = () => { if (!held && tag) tag.hidden = true; };
  // ---- taken hold of
  /** @param {EventTarget | null} e @returns {OrreryGripObj | null} */
  const find = e => { const g = e instanceof Element ? /** @type {SVGElement | null} */ (e.closest('.or-grip')) : null; return g ? (threads.get(g.dataset.orThread ?? '') || bodies.get(Number(g.dataset.i)) || null) : null; };
  /** @param {OrreryThread} t @param {number} v @param {string} [merge] */
  const move = (t, v, merge) => put({ [t.q.i === 'env_cut' ? 'env_cut' : `m${t.q.i}_amount`]: v }, `${mover(t.q.from).name} TO ${TO[t.q.to] ?? ''}`, merge);
  /** @param {OrreryGripObj} o */
  const grabbed = o => word('key' in o ? (o.q.i === 'env_cut' ? 'env_cut' : `m${o.q.i}_amount`) : (o.q?.rate || o.q?.times?.[0] || o.q?.along || ''));
  /** @param {number} i */
  const taken = i => { if (hand !== i) { hand = i; shown(); } };
  /** back to where the program had it @param {OrreryGripObj} o */
  function reset(o) {
    if (!('key' in o)) { if (!o.q) return; const all = [...(o.q.times || []), o.q.rate, o.q.along].filter(/** @type {(x: string | undefined) => x is string} */ (x => !!x)); put(Object.fromEntries(all.map(k => [k, has[k]?.start ?? 0])), mover(o.i).name); return; }
    const n = o.q.i, its = n === 'env_cut' || Math.round(has[`m${n}_from`]?.start ?? 0) === o.q.from && Math.round(has[`m${n}_to`]?.start ?? 0) === o.q.to; move(o, its ? (has[n === 'env_cut' ? n : `m${n}_amount`]?.start ?? 0) : 0.3);
  }
  /** where the glass is on the screen, for the length of a gesture */
  const where = () => { const r = glassBox ? glassBox.getBoundingClientRect() : { left: 0, top: 0, width: 2 * C.r }, k = r.width / (2 * C.r); return (/** @type {{ clientX: number; clientY: number }} */ e) => ({ x: (e.clientX - r.left) / k - C.r, y: (e.clientY - r.top) / k - C.r }); };
  /** of the grips under one finger, the nearest; the mover in the hand a little before the others @param {{ x: number; y: number }} p @returns {OrreryGripObj | undefined} */
  function nearest(p) {
    /** @param {OrreryGripObj} o */
    const far = o => Math.hypot(o.x - p.x, o.y - p.y) * (('key' in o ? o.q.from : o.i) === hand ? 0.8 : 1);
    /** @type {OrreryGripObj[]} */
    const all = [...threads.values(), ...[...bodies.values()].filter(b => b.q)];
    return all.filter(q => far(q) <= reach).sort((a, b) => far(a) - far(b))[0];
  }
  if (glassBox) {
    glassBox.addEventListener('pointerdown', ev => {
      if (ev.button || held) return;
      const at = where(), p = at(ev); const found = nearest(p); if (!found) return;
      ev.preventDefault(); ev.stopPropagation(); taken('key' in found ? found.q.from : found.i);
      const o = 'key' in found ? threads.get(found.key) : bodies.get(found.i);
      if (!o) return;
      held = o; o.g.focus({ preventScroll: true }); o.g.classList.add('is-held'); glassBox.classList.add('is-held'); glassBox.setPointerCapture(ev.pointerId); tell(o); const mark = root.S88Doc?.mark?.(); // (all of it one step of undo)
      // (the finger's way is added up, a tenth of it with Shift; a body goes in or out, or round, once it has been moved that way)
      const merge = grabbed(o), to = { x: o.x, y: o.y }, r0 = Math.hypot(o.x, o.y), was = { ...val }; let last = p, turned = 0, a = Math.atan2(o.y, o.x), outward = 0, around = 0;
      /** @param {number} d @param {number} free */
      const slack = (d, free) => (Math.abs(d) <= free ? 0 : d - Math.sign(d) * free);
      /** @param {PointerEvent} e */
      const go = e => {
        const q = at(e), gear = e.shiftKey ? 0.1 : 1; to.x += (q.x - last.x) * gear; to.y += (q.y - last.y) * gear; last = q;
        if ('key' in o) { let best = 0, near = 1e9; for (let n = -100; n <= 100; ++n) { const s = on(o, MID + SPAN * n / 100), d = Math.hypot(s.x - to.x, s.y - to.y); if (d < near) { near = d; best = n / 100; } } if (best !== o.q.amount) move(o, best, merge); return; }
        if (!o.q) return;
        const d = Math.hypot(to.x, to.y), b = Math.atan2(to.y, to.x);
        /** @type {Record<string, number>} */ const set = {};
        if (d > 12) { turned += Math.atan2(Math.sin(b - a), Math.cos(b - a)); a = b; }
        const inOut = slack(d - r0, 2.5), about = slack(turned * r0, 2.5) / r0;
        if ((o.q.rate || o.q.times) && (inOut || outward)) { outward = 1; Object.assign(set, lasting(o.q, takes(within(r0 + inOut, NEAR, FAR)), was)); }
        if (o.q.along && (about || around)) { around = 1; set[o.q.along] = Math.round(1000 * within((was[o.q.along] ?? 0) + about / width(o.q), 0, 1)) / 1000; }
        if (Object.keys(set).some(n => set[n] !== val[n])) put(set, mover(o.i).name, merge);
      };
      const up = () => { held = null; root.S88Doc?.gather?.(mark ?? null); o.g.classList.remove('is-held'); glassBox.classList.remove('is-held'); glassBox.removeEventListener('pointermove', go); glassBox.removeEventListener('pointerup', up); glassBox.removeEventListener('pointercancel', up); later = root.setTimeout(hush, 700); };
      glassBox.addEventListener('pointermove', go); glassBox.addEventListener('pointerup', up); glassBox.addEventListener('pointercancel', up);
    });
    glassBox.addEventListener('dblclick', ev => { const o = find(root.document.activeElement); if (o && glassBox.contains(o.g)) { ev.stopPropagation(); reset(o); tell(o, 1200); } });
    // (a mouse over the glass is told what it would take hold of)
    glassBox.feedbackAt = (x, y) => { // (what a comment is about: ui/feedback-names.js)
      const r = glassBox.getBoundingClientRect(), o = nearest(where()({ clientX: r.left + x, clientY: r.top + y }));
      return o ? says(o) : '';
    };
    /** @type {OrreryGripObj | null} */ let over = null;
    /** @param {OrreryGripObj | null | undefined} o */
    const point = o => { const next = o ?? null; if (over === next) return; if (over) over.g.classList.remove('is-near'); over = next; if (next) { next.g.classList.add('is-near'); tell(next); } else hush(); };
    glassBox.addEventListener('pointermove', ev => { if (!held && ev.pointerType === 'mouse' && !ev.buttons) point(nearest(where()(ev))); });
    glassBox.addEventListener('pointerleave', () => { if (!held) point(null); });
    glassBox.addEventListener('focusin', ev => { const o = find(ev.target); if (o && !held && o.g.matches(':focus-visible')) { taken('key' in o ? o.q.from : o.i); tell(o, 2500); } });
    glassBox.addEventListener('keydown', ev => {
      const o = find(ev.target); if (!o) return; const by = /** @type {Record<string, number>} */ ({ ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 })[ev.key];
      if (by) {
        const n = by * (ev.shiftKey ? 0.1 : 1) / 100, merge = grabbed(o), side = /Left|Right/.test(ev.key);
        if ('key' in o) move(o, Math.round(1000 * within(o.q.amount + n, -1, 1)) / 1000, merge);
        else if (o.q) {
          const q = o.q;
          if (q.along && (side || !q.rate && !q.times)) put({ [q.along]: Math.round(1000 * within((val[q.along] ?? 0) + n, 0, 1)) / 1000 }, mover(o.i).name, merge);
          else put(lasting(q, within(seconds(q) * (SLOW / QUICK) ** (q.rate ? -n : n), QUICK, SLOW)), mover(o.i).name, merge); // (up is faster, or longer: up on its knob)
        }
      } else if (['Home', 'Delete', 'Backspace'].includes(ev.key)) reset(o); else return;
      ev.preventDefault(); ev.stopPropagation(); tell(o, 1500);
    });
    glassBox.addEventListener('pointerenter', measure);
  }
  /** a finger's reach is 46 px on the screen, however large the panel is drawn there */
  function measure() { const w = glassBox ? glassBox.getBoundingClientRect().width : 0; if (!w) return; const r = Math.round(REACH * 2 * C.r / w); if (r === reach) return; reach = r; for (const o of [...bodies.values(), ...threads.values()]) if (o.near) say(o.near, { r }); }
  look();
  let frames = 0;
  const tick = () => {
    if (!root.S88.song.tracks[track]) return pause();
    look(); if (frames++ % 30 === 0) measure();
    if (!stopHits && root.S88.watch) {
      try { stopHits = root.S88.watch({ t: track }, 'hits', strike); }
      catch { /* No free watcher. Leave the live reading blank. */ }
    }
  };
  tick.pause = pause;
  return tick;
}
})(typeof window !== 'undefined' ? window : globalThis);
