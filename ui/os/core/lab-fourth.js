// THE FOURTH HAND (docs/FOURTH-HAND.md): a clockwork that plays. Here is what stands on its plate, what can be done to that, and
// what the engine is given (src/stellate88/FourthHand.h). It is kept in the song as song.labs.fourth, or as a track's instrument.
// ui/os/core/fourth-plate.js finds what turns what; ui/os/app/lab-fourth.js makes the commands, ui/fourth-hand.js draws it.
//   parts [{ id, kind, teeth, ... and where: { by: ID, at: DEGREES } set against ID's gear | { on: ID } on its arbor | { x, y } by itself }]
//     gear
//     pins   { pins: [{ id, turn, high, tongue }], next, start, low }  a disc over a comb of 25. turn: where on the disc, 0 to 1
//     cam    { falls: [{ id, turn, high }], next, start, what: drum | bell | block, hz, pad, spring, to }  to: where its hammer lies, degrees
//     cross  { slots, out, when, to }  a step for each turn of its driver, WHEN in that turn; out: the teeth of the gear on its star
//     snail  { stairs: [tongues], start }  the combs lean on it
//     adder  { chain: ID, teeth2, out }  half of its gear's turn and half of what the chain brings
//   A pin or a step speaks when (turn - start) of its wheel's turn has gone, and again each turn after
//   comb { gap mm, stiff (in tongues), held }, drive { fly 0-100, error degrees, weight }, scale, felt, board, level 0-100
// Defines window.S88Fourth, and the lab 'fourth' (lab-store.js).
(function (/** @type {any} */ root) {
'use strict';
const Store = root.S88LabStore, Plate = root.S88FourthPlate, msg = root.S88L10n.t; if (!Store || !Plate) return;
const TONGUES = 25, PINS = 48, FALLS = 8, STAIRS = 8, TEETH = [8, 64], HIGH = [0.04, 0.4], ID = 'fourth', KINDS = ['gear', 'pins', 'cam', 'cross', 'snail', 'adder'], SOUNDS = ['drum', 'bell', 'block'];
const clamp = (/** @type {any} */ v, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {number} */ def) =>
  (typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def);
const round = (/** @type {number} */ v, k = 1e7) => Math.round(v * k) / k, turned = (/** @type {number} */ v) => ((v % 1) + 1) % 1;
const M = () => root.S88, scales = () => ['CHROMATIC', ...Object.keys((M() && M().SCALES) || {}).filter(k => k !== 'CHROMATIC')];

// ---------------------------------------------------------------- what stands ready
// <spl fourth> made by tools/content.mjs from ui/spl/rooms/fourth.spl: change it there
/** @type {{ id: string, name: string, make: () => any }[]} */
const START = [
  { id: 'lullaby', get name() { return msg('fourth-start-lullaby'); }, make: () => ({ parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 63 }, { id: 3, kind: 'gear', teeth: 40, by: 2, at: 0 }, { id: 4, kind: 'pins', teeth: 32, low: 48, pins: [{ id: 1, turn: 0, high: 0.34, tongue: 7 }, { id: 2, turn: 0.1875, high: 0.2, tongue: 11 }, { id: 3, turn: 0.25, high: 0.26, tongue: 9 }, { id: 4, turn: 0.375, high: 0.16, tongue: 11 }, { id: 5, turn: 0.5, high: 0.32, tongue: 7 }, { id: 6, turn: 0.625, high: 0.2, tongue: 12 }, { id: 7, turn: 0.6875, high: 0.16, tongue: 11 }, { id: 8, turn: 0.75, high: 0.24, tongue: 9 }, { id: 9, turn: 0.875, high: 0.15, tongue: 8 }], by: 3, at: 318 }, { id: 5, kind: 'pins', teeth: 24, low: 60, pins: [{ id: 1, turn: 0, high: 0.16, tongue: 7 }, { id: 2, turn: 0.0833333, high: 0.11, tongue: 9 }, { id: 3, turn: 0.1666667, high: 0.14, tongue: 11 }, { id: 4, turn: 0.25, high: 0.12, tongue: 14 }, { id: 5, turn: 0.3333333, high: 0.11, tongue: 11 }, { id: 6, turn: 0.4166667, high: 0.12, tongue: 9 }, { id: 7, turn: 0.5, high: 0.15, tongue: 16 }, { id: 8, turn: 0.5833333, high: 0.11, tongue: 14 }, { id: 9, turn: 0.6666667, high: 0.13, tongue: 11 }, { id: 10, turn: 0.75, high: 0.11, tongue: 9 }, { id: 11, turn: 0.8333333, high: 0.13, tongue: 14 }, { id: 12, turn: 0.9166667, high: 0.11, tongue: 11 }], by: 2, at: 75 }, { id: 6, kind: 'cross', teeth: 16, slots: 4, out: 16, when: 0.9375, to: 105, by: 3, at: 81 }, { id: 7, kind: 'snail', teeth: 8, stairs: [0, -2, -4, -3], on: 6 }, { id: 8, kind: 'cam', teeth: 32, what: 'bell', hz: 784, pad: 30, to: 60, falls: [{ id: 1, turn: 0.125, high: 0.1 }, { id: 2, turn: 0.8125, high: 0.16 }], by: 3, at: 33 }], scale: 'MAJOR', comb: { stiff: 4 }, drive: { fly: 55 }, felt: 6, level: 62 }) },
  { id: 'tune', get name() { return msg('fourth-start-tune'); }, make: () => ({ parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 42 }, { id: 3, kind: 'pins', teeth: 32, low: 60, pins: [{ id: 1, turn: 0, high: 0.34, tongue: 16 }, { id: 2, turn: 0, high: 0.13, tongue: 12 }, { id: 3, turn: 0.125, high: 0.26, tongue: 21 }, { id: 4, turn: 0.25, high: 0.3, tongue: 19 }, { id: 5, turn: 0.25, high: 0.12, tongue: 12 }, { id: 6, turn: 0.4375, high: 0.14, tongue: 16 }, { id: 7, turn: 0.5, high: 0.32, tongue: 14 }, { id: 8, turn: 0.5, high: 0.13, tongue: 9 }, { id: 9, turn: 0.625, high: 0.22, tongue: 16 }, { id: 10, turn: 0.75, high: 0.3, tongue: 12 }, { id: 11, turn: 0.875, high: 0.2, tongue: 9 }], by: 2, at: 90 }, { id: 4, kind: 'gear', teeth: 36, by: 2, at: 12 }, { id: 5, kind: 'pins', teeth: 16, low: 60, pins: [{ id: 1, turn: 0, high: 0.3, tongue: 4 }, { id: 2, turn: 0.125, high: 0.12, tongue: 7 }, { id: 3, turn: 0.25, high: 0.2, tongue: 9 }, { id: 4, turn: 0.375, high: 0.12, tongue: 7 }, { id: 5, turn: 0.5, high: 0.28, tongue: 5 }, { id: 6, turn: 0.625, high: 0.12, tongue: 9 }, { id: 7, turn: 0.75, high: 0.2, tongue: 12 }, { id: 8, turn: 0.875, high: 0.12, tongue: 9 }], by: 4, at: 60 }], drive: { fly: 60 }, level: 47 }) },
  { id: 'three', get name() { return msg('fourth-start-three'); }, make: () => ({ parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 42 }, { id: 3, kind: 'pins', teeth: 16, low: 60, pins: [{ id: 1, turn: 0, high: 0.36, tongue: 0 }, { id: 2, turn: 0.25, high: 0.3, tongue: 7 }, { id: 3, turn: 0.5, high: 0.33, tongue: 12 }, { id: 4, turn: 0.75, high: 0.3, tongue: 7 }], by: 2, at: 90 }, { id: 4, kind: 'gear', teeth: 32, by: 2, at: 18 }, { id: 5, kind: 'pins', teeth: 12, low: 60, pins: [{ id: 1, turn: 0, high: 0.2, tongue: 19 }, { id: 2, turn: 0.0833333, high: 0.11, tongue: 14 }, { id: 3, turn: 0.1666667, high: 0.11, tongue: 16 }, { id: 4, turn: 0.25, high: 0.1, tongue: 12 }, { id: 5, turn: 0.3333333, high: 0.24, tongue: 21 }, { id: 6, turn: 0.4166667, high: 0.11, tongue: 16 }, { id: 7, turn: 0.5, high: 0.11, tongue: 14 }, { id: 8, turn: 0.5833333, high: 0.1, tongue: 12 }, { id: 9, turn: 0.6666667, high: 0.24, tongue: 24 }, { id: 10, turn: 0.75, high: 0.11, tongue: 16 }, { id: 11, turn: 0.8333333, high: 0.11, tongue: 19 }, { id: 12, turn: 0.9166667, high: 0.1, tongue: 12 }], by: 4, at: 345 }, { id: 6, kind: 'cam', teeth: 16, what: 'drum', hz: 62, pad: 20, to: 60, falls: [{ id: 1, turn: 0, high: 0.3 }, { id: 2, turn: 0.5, high: 0.14 }], by: 4, at: 69 }], comb: { stiff: 1.4 }, drive: { fly: 45 }, felt: 12, level: 80 }) },
  { id: 'beat', get name() { return msg('fourth-start-beat'); }, make: () => ({ parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 42 }, { id: 3, kind: 'cam', teeth: 16, what: 'drum', hz: 58, pad: 25, to: 75, falls: [{ id: 1, turn: 0, high: 0.31 }, { id: 2, turn: 0.1875, high: 0.13 }, { id: 3, turn: 0.25, high: 0.21 }, { id: 4, turn: 0.5, high: 0.3 }, { id: 5, turn: 0.625, high: 0.15 }, { id: 6, turn: 0.75, high: 0.21 }, { id: 7, turn: 0.9375, high: 0.12 }], by: 2, at: 93 }, { id: 4, kind: 'gear', teeth: 32, by: 2, at: 27 }, { id: 5, kind: 'pins', teeth: 16, low: 48, pins: [{ id: 1, turn: 0, high: 0.36, tongue: 0 }, { id: 2, turn: 0, high: 0.13, tongue: 12 }, { id: 3, turn: 0.1875, high: 0.2, tongue: 3 }, { id: 4, turn: 0.375, high: 0.24, tongue: 0 }, { id: 5, turn: 0.4375, high: 0.13, tongue: 10 }, { id: 6, turn: 0.625, high: 0.28, tongue: 7 }, { id: 7, turn: 0.6875, high: 0.13, tongue: 12 }, { id: 8, turn: 0.8125, high: 0.2, tongue: 3 }, { id: 9, turn: 0.875, high: 0.24, tongue: 5 }], by: 4, at: 321 }, { id: 6, kind: 'pins', teeth: 16, low: 48, pins: [{ id: 1, turn: 0.125, high: 0.26, tongue: 24 }, { id: 2, turn: 0.375, high: 0.34, tongue: 24 }, { id: 3, turn: 0.625, high: 0.26, tongue: 24 }, { id: 4, turn: 0.875, high: 0.36, tongue: 24 }], by: 4, at: 63 }], drive: { fly: 20, error: 90 }, felt: 52, level: 90 }) },
  { id: 'apart', get name() { return msg('fourth-start-apart'); }, make: () => ({ parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 42 }, { id: 3, kind: 'pins', teeth: 16, low: 45, pins: [{ id: 1, turn: 0, high: 0.26, tongue: 0 }, { id: 2, turn: 0.25, high: 0.19, tongue: 5 }, { id: 3, turn: 0.5, high: 0.23, tongue: 3 }, { id: 4, turn: 0.75, high: 0.17, tongue: 7 }, { id: 5, turn: 0.875, high: 0.13, tongue: 8 }], by: 2, at: 87 }, { id: 4, kind: 'gear', teeth: 20, by: 2, at: 15 }, { id: 5, kind: 'adder', teeth: 16, teeth2: 16, out: 16, chain: 6, by: 4, at: 6 }, { id: 6, kind: 'gear', teeth: 15, by: 4, at: 297 }, { id: 7, kind: 'pins', teeth: 16, low: 57, pins: [{ id: 1, turn: 0.125, high: 0.15, tongue: 5 }, { id: 2, turn: 0.375, high: 0.12, tongue: 8 }, { id: 3, turn: 0.625, high: 0.14, tongue: 7 }, { id: 4, turn: 0.8125, high: 0.12, tongue: 10 }], by: 5, at: 321 }, { id: 8, kind: 'cam', teeth: 32, what: 'drum', hz: 73, pad: 35, to: 15, falls: [{ id: 1, turn: 0, high: 0.17 }, { id: 2, turn: 0.625, high: 0.1 }], by: 4, at: 78 }], scale: 'PENTA MINOR', comb: { stiff: 6 }, drive: { fly: 60 }, felt: 4, level: 62 }) },
  { id: 'five', get name() { return msg('fourth-start-five'); }, make: () => ({ parts: [{ id: 2, kind: 'gear', teeth: 20, by: 1, at: 42 }, { id: 3, kind: 'pins', teeth: 10, low: 60, pins: [{ id: 1, turn: 0, high: 0.16, tongue: 7 }, { id: 2, turn: 0.2, high: 0.12, tongue: 9 }, { id: 3, turn: 0.4, high: 0.14, tongue: 8 }, { id: 4, turn: 0.6, high: 0.13, tongue: 11 }, { id: 5, turn: 0.8, high: 0.12, tongue: 9 }], by: 2, at: 84 }, { id: 4, kind: 'gear', teeth: 28, by: 2, at: 21 }, { id: 5, kind: 'pins', teeth: 16, low: 48, pins: [{ id: 1, turn: 0, high: 0.17, tongue: 0 }, { id: 2, turn: 0.375, high: 0.15, tongue: 4 }, { id: 3, turn: 0.5, high: 0.18, tongue: 7 }, { id: 4, turn: 0.875, high: 0.13, tongue: 9 }], by: 4, at: 318 }, { id: 6, kind: 'cam', teeth: 16, what: 'drum', hz: 60, pad: 30, to: 30, falls: [{ id: 1, turn: 0, high: 0.13 }, { id: 2, turn: 0.625, high: 0.1 }], by: 4, at: 42 }, { id: 7, kind: 'cam', teeth: 40, what: 'bell', hz: 880, pad: 50, to: 45, falls: [{ id: 1, turn: 0.1, high: 0.1 }, { id: 2, turn: 0.5, high: 0.08 }, { id: 3, turn: 0.75, high: 0.1 }], by: 4, at: 108 }], scale: 'DORIAN', comb: { stiff: 5 }, drive: { fly: 60, error: 20 }, felt: 7, level: 79 }) },
  { id: 'empty', get name() { return msg('fourth-start-empty'); }, make: () => ({ parts: [], scale: 'MAJOR', comb: { stiff: 4 }, felt: 8, level: 66 }) },
];
// </spl>

// ---------------------------------------------------------------- the state
const flag = (/** @type {any} */ v) => (v ? 1 : 0), at = (/** @type {any} */ x) => (x && typeof x === 'object' ? x : {});
const listed = (/** @type {any} */ list, /** @type {number} */ most, /** @type {(p: any) => any} */ make) => {
  const used = new Set(); let next = 1;
  const out = (Array.isArray(list) ? list : []).filter((/** @type {any} */ p) => p && typeof p === 'object').slice(0, most).map((/** @type {any} */ p) => { let id = Math.round(clamp(p.id, 1, 1e6, 0)); if (!id || used.has(id)) { id = next; while (used.has(id)) ++id; } used.add(id); next = Math.max(next, id + 1); return { id, ...make(p) }; });
  return { out, next };
};
const high = (/** @type {any} */ v, d = 0.2) => round(clamp(v, HIGH[0], HIGH[1], d), 1000);
/** a part whole and in range, from any part of one @param {any} p @param {number} id */
function part(p, id) {
  const kind = KINDS.includes(p.kind) ? p.kind : 'gear', q = /** @type {any} */ ({ id, kind, teeth: Math.round(clamp(p.teeth, TEETH[0], TEETH[1], 16)) }), degrees = (/** @type {any} */ v) => round(Plate.mod(clamp(v, -1e6, 1e6, 0), 360), 100);
  if (Number.isInteger(p.on)) q.on = p.on; else if (Number.isInteger(p.by)) { q.by = p.by; q.at = degrees(p.at); } else { q.x = round(clamp(p.x, 0, Plate.SIZE, 56), 100); q.y = round(clamp(p.y, 0, Plate.SIZE, 56), 100); }
  if (kind === 'pins') { const l = listed(p.pins, PINS, x => ({ turn: round(turned(clamp(x.turn, -1e6, 1e6, 0))), high: high(x.high), tongue: Math.round(clamp(x.tongue, 0, TONGUES - 1, 12)) })); Object.assign(q, { low: Math.round(clamp(p.low, 24, 84, 60)), start: round(clamp(p.start, 0, 1, 0)), next: Math.max(l.next, Math.round(clamp(p.next, 1, 1e6, 1))), pins: l.out }); }
  else if (kind === 'cam') { const what = SOUNDS.includes(p.what) ? p.what : 'drum', l = listed(p.falls, FALLS, x => ({ turn: round(turned(clamp(x.turn, -1e6, 1e6, 0))), high: high(x.high, 0.3) })); Object.assign(q, { what, hz: clamp(p.hz, 42, 2000, { drum: 62, bell: 523, block: 620 }[/** @type {'drum'} */ (what)]), pad: clamp(p.pad, 0, 100, 20), spring: clamp(p.spring, 0, 150, 100), to: degrees(p.to), start: round(clamp(p.start, 0, 1, 0)), next: Math.max(l.next, Math.round(clamp(p.next, 1, 1e6, 1))), falls: l.out }); }
  else if (kind === 'cross') Object.assign(q, { slots: Math.round(clamp(p.slots, 3, 8, 4)), out: Math.round(clamp(p.out, 8, 32, 16)), when: round(clamp(p.when, 0, 1, 0.9375)), to: degrees(p.to) });
  else if (kind === 'snail') Object.assign(q, { start: round(clamp(p.start, 0, 1, 0)), stairs: (Array.isArray(p.stairs) && p.stairs.length > 1 ? p.stairs : [0, 3, 4, 2]).slice(0, STAIRS).map((/** @type {any} */ v) => Math.round(clamp(v, -12, 12, 0))) });
  else if (kind === 'adder') { Object.assign(q, { teeth2: Math.round(clamp(p.teeth2, 8, 40, 16)), out: Math.round(clamp(p.out, 8, 32, 16)) }); if (Number.isInteger(p.chain)) q.chain = p.chain; }
  return q;
}
/** a state whole and in range, from any part of one @param {any} o */
function read(o) {
  const s = at(o), comb = at(s.comb), drive = at(s.drive), given = Array.isArray(s.parts) ? s.parts.filter((/** @type {any} */ p) => p && typeof p === 'object') : START[0].make().parts;
  /** @type {any[]} */ const parts = [], used = new Set([1]), of = /** @type {Record<string, number>} */ ({});
  for (const p of given) { if (parts.length === Plate.LIMIT.parts) break; let id = Math.round(clamp(p.id, 2, 1e6, 0)); if (!id || used.has(id)) { id = 2; while (used.has(id)) ++id; } const q = part(p, id); of[q.kind] = (of[q.kind] || 0) + 1; if (of[q.kind] > (Plate.LIMIT[q.kind] || 99)) continue; used.add(id); parts.push(q); }
  // (what hangs on a part that is not there, or on itself, stands by itself)
  const P = { parts }; for (const q of parts) { const up = q.on ?? q.by, seen = new Set([q.id]); let k = up, ok = true; while (k != null && k !== 1) { const d = parts.find(x => x.id === k); if (!d || seen.has(k)) { ok = false; break; } seen.add(k); k = d.on ?? d.by; } if (q.on === 1) ok = false; if (!ok) { delete q.on; delete q.by; delete q.at; q.x = q.y = Plate.SIZE / 2; } if (q.chain != null && (q.chain !== 1 && !parts.some(x => x.id === q.chain) || Plate.under(P, q.id).includes(q.chain))) delete q.chain; }
  return {
    preset: START.some(p => p.id === s.preset) ? s.preset : 'lullaby', next: Math.max(2, ...parts.map(p => p.id + 1), Math.round(clamp(s.next, 1, 1e6, 1))), parts,
    comb: { gap: clamp(comb.gap, 0, 0.3, 0.04), stiff: clamp(comb.stiff, 0.5, 20, 2), held: flag(comb.held) },
    drive: { fly: clamp(drive.fly, 0, 100, 50), error: clamp(drive.error, 0, 190, 0), weight: clamp(drive.weight, 0.2, 4, 1.6) },
    scale: scales().includes(s.scale) ? s.scale : 'CHROMATIC', felt: clamp(s.felt, 0, 100, 0), board: clamp(s.board, 0, 100, 50), level: clamp(s.level, 0, 100, 80),
  };
}
const start = (/** @type {string} */ id) => read({ ...(START.find(p => p.id === id) || START[0]).make(), preset: id });
const find = (/** @type {any} */ s, /** @type {number} */ id) => s.parts.find((/** @type {any} */ p) => p.id === id);
/** the keys of a comb's tongues: its scale from the lowest up @param {any} s @param {any} p */
const notes = (s, p) => { const l = (M().SCALES || {})[s.scale] || Array.from({ length: 12 }, (_, i) => i); return Array.from({ length: TONGUES }, (_, i) => p.low + 12 * Math.floor(i / l.length) + l[i % l.length]); };
/** the plate of a state: kept between looks */
const plates = new WeakMap(), plate = (/** @type {any} */ s) => { if (!plates.has(s.parts)) plates.set(s.parts, Plate.plate(s)); return plates.get(s.parts); };

// ---------------------------------------------------------------- its settings
const percent = (/** @type {number} */ v) => Math.round(v) + '%';
/** a beat error's second sixteenth, as swing: 50 is even */
const swing = (/** @type {number} */ d) => 50 + 100 * Math.asin(Math.min(1, d / 270)) / Math.PI;
/** @type {Record<string, any>} */
const SET = {};
/** @type {(id: string, path: (string | number)[], name: string, lo: number, hi: number, step: number, def: number, show: (v: number) => string, more?: any) => any} */
const dial = (id, path, name, lo, hi, step, def, show, more = {}) => ({ id, path, lo, hi, step, def, show, get name() { return msg(name); }, get about() { return msg(name + '-about'); }, ...more });
const onoff = (/** @type {number} */ v) => msg(v ? 'fourth-on' : 'fourth-off'), whole = (/** @type {number} */ v) => String(Math.round(v));
for (const x of [
  dial('drive.weight', ['drive', 'weight'], 'fourth-weight', 0.2, 4, 0.05, 1.6, v => msg('fourth-kg', { value: v.toFixed(2) })),
  dial('drive.fly', ['drive', 'fly'], 'fourth-fly', 0, 100, 1, 50, percent),
  dial('drive.error', ['drive', 'error'], 'fourth-error', 0, 190, 1, 0, v => msg('fourth-error-is', { degrees: Math.round(v), swing: swing(v).toFixed(0) })),
  dial('comb.gap', ['comb', 'gap'], 'fourth-gap', 0, 0.3, 0.005, 0.04, v => msg('fourth-mm', { value: v.toFixed(2) })),
  dial('comb.stiff', ['comb', 'stiff'], 'fourth-stiff', 0.5, 20, 0.1, 2, v => msg('fourth-tongues', { value: v < 10 ? v.toFixed(1) : String(Math.round(v)) })),
  dial('comb.held', ['comb', 'held'], 'fourth-held', 0, 1, 1, 0, onoff, { int: true }),
  dial('felt', ['felt'], 'fourth-felt', 0, 100, 1, 0, percent), dial('board', ['board'], 'fourth-board', 0, 100, 1, 50, percent), dial('level', ['level'], 'fourth-level', 0, 100, 1, 80, percent),
]) SET[x.id] = x;
SET.scale = { id: 'scale', path: ['scale'], get names() { return scales(); }, def: 'CHROMATIC', show: (/** @type {any} */ v) => String(v), get name() { return msg('fourth-scale'); }, get about() { return msg('fourth-scale-about'); } };
/** each kind's own, by the number of its part: g7.teeth */
const degrees = (/** @type {number} */ v) => Math.round(v * 360) + '°', hertz = (/** @type {number} */ v) => msg('fourth-hz', { value: Math.round(v) });
/** @type {Record<string, any[]>} */
const OWN = {
  gear: [['teeth', 'fourth-teeth', 8, 64, 1, 16, whole, { int: true }]],
  pins: [['low', 'fourth-low', 24, 84, 1, 60, (/** @type {number} */ v) => noteName(v), { int: true }], ['start', 'fourth-set', 0, 1, 0.005, 0, degrees]],
  cam: [['hz', 'fourth-skin', 42, 2000, 1, 62, hertz, { log: true }], ['pad', 'fourth-pad', 0, 100, 1, 20, percent], ['spring', 'fourth-spring', 0, 150, 1, 100, percent], ['start', 'fourth-set', 0, 1, 0.005, 0, degrees]],
  cross: [['slots', 'fourth-slots', 3, 8, 1, 4, whole, { int: true }], ['out', 'fourth-out', 8, 32, 1, 16, whole, { int: true }], ['when', 'fourth-when', 0, 1, 0.0625, 0.9375, degrees]],
  snail: [['start', 'fourth-set', 0, 1, 0.005, 0, degrees]],
  adder: [['teeth2', 'fourth-teeth2', 8, 40, 1, 16, whole, { int: true }], ['out', 'fourth-out', 8, 32, 1, 16, whole, { int: true }]],
};
const settings = (/** @type {any} */ s) => [...Object.keys(SET), ...s.parts.flatMap((/** @type {any} */ p) => [...OWN.gear, ...(p.kind === 'gear' ? [] : OWN[p.kind])].map(k => 'g' + p.id + '.' + k[0]))];
const setting = (/** @type {any} */ s, /** @type {string} */ key) => {
  if (Object.hasOwn(SET, key)) return SET[key]; const m = /^g(\d+)\.(\w+)$/.exec(key), i = m ? s.parts.findIndex((/** @type {any} */ p) => p.id === +m[1]) : -1; if (i < 0 || !m) return null;
  const k = [...OWN.gear, ...(OWN[s.parts[i].kind] || [])].find(x => x[0] === m[2]); return k ? dial(key, ['parts', i, k[0]], k[1], k[2], k[3], k[4], k[5], k[6], k[7]) : null;
};
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const noteName = (/** @type {number} */ n) => NAMES[((Math.round(n) % 12) + 12) % 12] + (Math.floor(Math.round(n) / 12) - 1);

// ---------------------------------------------------------------- what can be done to it
/** what is in a part's way, in words, or '' */
const inWay = (/** @type {any} */ s, /** @type {number} */ id) => { const c = Plate.room(s, id); return !c ? '' : msg(c.by === -2 ? 'fourth-why-arbors' : c.by === -1 ? 'fourth-why-edge' : 'fourth-why-room'); };
const wheelOf = (/** @type {any} */ s, /** @type {any} */ a, /** @type {string} */ kind) => { const p = find(s, a.part); return p && p.kind === kind ? p : null; };
/** where a pin or a step speaks, as a share of its wheel's turn @param {any} w @param {any} p */
const speaks = (w, p) => turned(p.turn - w.start);
const odd = (/** @type {any} */ a) => [a.turn, a.tongue, a.high, a.at, a.x, a.y].some(v => v != null && !Number.isFinite(v));
const pin = (/** @type {any} */ w, /** @type {any} */ p, /** @type {any} */ a) => { if (a.turn != null) p.turn = round(turned(a.turn + w.start)); if (a.high != null) p.high = high(a.high); if (a.tongue != null) p.tongue = Math.round(clamp(a.tongue, 0, TONGUES - 1, 0)); };
const where = (/** @type {any} */ a) => (a.on != null ? { on: a.on } : a.by != null ? { by: a.by, at: a.at || 0 } : { x: a.x ?? Plate.SIZE / 2, y: a.y ?? Plate.SIZE / 2 });
/** the four pins that a new disc has: the chord on its lowest tongue, whatever the scale */
const CHORD = [[0, .3], [7, .18], [12, .24], [16, .17]], chord = (/** @type {any} */ s, /** @type {number} */ low) => { const l = notes(s, { low }); return CHORD.map(([n, high], i) => ({ id: i + 1, turn: i / 4, high, tongue: l.reduce((b, k, j) => (Math.abs(k - low - n) < Math.abs(l[b] - low - n) ? j : b), 0) })); };
/** a new part of a KIND, as it comes off the tray */
const fresh = (/** @type {string} */ kind, /** @type {number} */ id, /** @type {any} */ more = {}) => part({ kind, teeth: kind === 'gear' ? 24 : 16, ...(kind === 'cam' ? { falls: [{ id: 1, turn: 0, high: 0.3 }] } : {}), ...(kind === 'adder' ? { chain: 1 } : {}), ...more }, id);
/** @type {Record<string, (s: any, a: any, env?: any, l?: any) => any>} */
const acts = {
  use: (s, a) => { const p = START.find(x => x.id === a.value); if (!p) return msg('fourth-why-no-start', { name: String(a.value) }); const to = start(p.id), was = start(s.preset).level; Object.assign(s, to, { level: Math.round(clamp(to.level * s.level / was, 0, 100, to.level)) }); } /* (turned down by half, the next is down by half) */,
  add: (s, a) => {
    if (!KINDS.includes(a.kind)) return msg('fourth-why-kind'); if (odd(a)) return msg('fourth-why-number'); if (s.parts.length >= Plate.LIMIT.parts) return msg('fourth-why-parts', { most: Plate.LIMIT.parts });
    const most = Plate.LIMIT[a.kind]; if (most && s.parts.filter((/** @type {any} */ p) => p.kind === a.kind).length >= most) return msg('fourth-why-most', { most });
    if (a.by != null && a.by !== 1 && !find(s, a.by) || a.on != null && !find(s, a.on)) return msg('fourth-why-no-part');
    s.parts.push(fresh(a.kind, s.next, { ...(a.kind === 'pins' ? { pins: chord(s, 60) } : {}), teeth: a.teeth, to: a.to, ...where(a) })); if (a.mesh) s.parts = Plate.joined(s).parts; const no = inWay(s, s.next++); if (no) return no;
  },
  // (as a hand does it, `mesh`: what it drove stays where it is, and what its teeth meet where it is set down is driven again)
  place: (s, a) => {
    const p = find(s, a.part); if (!p) return msg('fourth-why-no-part'); if (odd(a)) return msg('fourth-why-number'); const up = a.on ?? a.by; if (up != null && (up !== 1 && !find(s, up) || a.on === 1)) return msg('fourth-why-no-part'); if (a.mesh) s.parts = Plate.lifted(s, p.id).parts; if (up != null && Plate.under(s, p.id).includes(up)) return msg('fourth-why-round');
    for (const k of ['by', 'on', 'at', 'x', 'y']) delete p[k]; Object.assign(p, part({ ...p, ...where(a), ...(a.to != null ? { to: a.to } : {}) }, p.id)); if (a.mesh) s.parts = Plate.joined(s).parts; const no = inWay(s, p.id); if (no) return no;
  },
  // (what hung on it stands where it stood, and nothing turns it)
  take: (s, a) => { const p = find(s, a.part), P = plate(s); if (!p) return msg('fourth-why-no-part'); for (const q of s.parts) { if (q.by === p.id || q.on === p.id) { const v = P.parts.get(q.id); delete q.by; delete q.on; delete q.at; q.x = round(v.x, 100); q.y = round(v.y, 100); } if (q.chain === p.id) delete q.chain; } s.parts.splice(s.parts.indexOf(p), 1); },
  chain: (s, a) => { const p = wheelOf(s, a, 'adder'); if (!p) return msg('fourth-why-no-part'); if (a.from == null) { delete p.chain; return; } if (a.from !== 1 && !find(s, a.from)) return msg('fourth-why-no-part'); if (Plate.under(s, p.id).includes(a.from)) return msg('fourth-why-round'); p.chain = a.from; },
  sound: (s, a) => { const p = wheelOf(s, a, 'cam'); if (!p) return msg('fourth-why-no-part'); if (!SOUNDS.includes(a.value)) return msg('fourth-why-kind'); if (p.what !== a.value) { p.what = a.value; p.hz = { drum: 62, bell: 523, block: 620 }[/** @type {'drum'} */ (a.value)]; } },
  stairs: (s, a) => { const p = wheelOf(s, a, 'snail'), l = String(a.value).trim().split(/[\s,]+/).map(Number); if (!p) return msg('fourth-why-no-part'); if (l.length < 2 || l.length > STAIRS || l.some(v => !Number.isFinite(v))) return msg('fourth-why-stairs', { most: STAIRS }); p.stairs = l.map(v => Math.round(clamp(v, -12, 12, 0))); },
  pin: (s, a) => { const w = wheelOf(s, a, 'pins'); if (!w) return msg('fourth-why-wheel'); if (odd(a)) return msg('fourth-why-number'); if (w.pins.length >= PINS) return msg('fourth-why-full', { most: PINS }); const p = { id: w.next++, turn: 0, high: 0.2, tongue: 0 }; pin(w, p, a); w.pins.push(p); },
  move: (s, a) => { const w = wheelOf(s, a, 'pins'), p = w && w.pins.find((/** @type {any} */ q) => q.id === a.pin); if (!p) return msg('fourth-why-no-pin'); if (odd(a)) return msg('fourth-why-number'); pin(w, p, a); },
  unpin: (s, a) => { const w = wheelOf(s, a, 'pins'), i = w ? w.pins.findIndex((/** @type {any} */ q) => q.id === a.pin) : -1; if (i < 0) return msg('fourth-why-no-pin'); w.pins.splice(i, 1); },
  bare: (s, a) => { const l = s.parts.filter((/** @type {any} */ p) => p.kind === 'pins' && (a.part == null || p.id === a.part)); if (!l.some((/** @type {any} */ w) => w.pins.length)) return msg('fourth-why-bare'); for (const w of l) w.pins = []; },
  step: (s, a) => { const w = wheelOf(s, a, 'cam'); if (!w) return msg('fourth-why-no-part'); if (odd(a)) return msg('fourth-why-number'); if (w.falls.length >= FALLS) return msg('fourth-why-steps', { most: FALLS }); const f = { id: w.next++, turn: 0, high: 0.3 }; pin(w, f, { turn: a.turn, high: a.high }); w.falls.push(f); },
  restep: (s, a) => { const w = wheelOf(s, a, 'cam'), f = w && w.falls.find((/** @type {any} */ q) => q.id === a.step); if (!f) return msg('fourth-why-no-step'); if (odd(a)) return msg('fourth-why-number'); pin(w, f, { turn: a.turn, high: a.high }); },
  unstep: (s, a) => { const w = wheelOf(s, a, 'cam'), i = w ? w.falls.findIndex((/** @type {any} */ q) => q.id === a.step) : -1; if (i < 0) return msg('fourth-why-no-step'); w.falls.splice(i, 1); },
  // (teeth are cut only where the gear still has room, and what hangs on it)
  set: (s, a) => { const x = setting(s, a.control); if (!x || x.names) return msg('fourth-why-no-setting', { name: String(a.control) }); const v = Store.kept(x, a.value), m = /^g(\d+)\.(teeth2?|out|slots)$/.exec(a.control); if (v === undefined) return msg('fourth-why-number'); Store.at(s, x.path.slice(0, -1))[x.path[x.path.length - 1]] = v; if (m) { const no = inWay(s, +m[1]); if (no) return no; } },
};
/** what a change did to the parts, as the acts that do it @param {any} was @param {any} is */
const rest = (was, is) => {
  /** @type {[string, any][]} */ const out = [], old = new Map(was.parts.map((/** @type {any} */ p) => [p.id, p]));
  for (const p of was.parts) if (!find(is, p.id)) out.push(['take', { part: p.id }]);
  for (const p of is.parts) {
    const o = old.get(p.id); if (!o || o.kind !== p.kind) continue; const lay = ['by', 'on', 'at', 'x', 'y', 'to'];
    if (lay.some(k => o[k] !== p[k])) out.push(['place', { part: p.id, ...Object.fromEntries(lay.filter(k => p[k] != null).map(k => [k, p[k]])) }]);
    const two = (/** @type {string} */ list, /** @type {string} */ id, /** @type {string} */ gone, /** @type {string} */ moved) => { for (const q of o[list]) if (!p[list].some((/** @type {any} */ x) => x.id === q.id)) out.push([gone, { part: p.id, [id]: q.id }]); for (const q of p[list]) { const b = o[list].find((/** @type {any} */ x) => x.id === q.id); if (b && !Store.same(b, q)) out.push([moved, { part: p.id, [id]: q.id, turn: round(speaks(o, q)), high: q.high, ...(q.tongue != null ? { tongue: q.tongue } : {}) }]); } };
    if (p.pins) two('pins', 'pin', 'unpin', 'move'); if (p.falls) two('falls', 'step', 'unstep', 'restep'); if (p.stairs && !Store.same(o.stairs, p.stairs)) out.push(['stairs', { part: p.id, value: p.stairs.join(' ') }]); if (p.kind === 'adder' && o.chain !== p.chain) out.push(['chain', { part: p.id, ...(p.chain != null ? { from: p.chain } : {}) }]); if (p.what !== o.what) out.push(['sound', { part: p.id, value: p.what }]);
  }
  return out;
};
Store.define({ id: ID, get title() { return msg('fourth-title'); }, fresh: () => start('lullaby'), read, keys: settings, setting, acts, rest, no: (/** @type {any} */ s, /** @type {any} */ a) => (/^g\d+\.(teeth2?|out|slots)$/.test(a.control) ? Store.change(ID, s, 'set', a).no : '') });

// ---------------------------------------------------------------- the engine's side, and the song that plays it
/** the machine as the engine reads it @param {any} s */
const spec = s => JSON.stringify({ ...Plate.spec(s, (/** @type {any} */ p) => notes(s, p)), comb: s.comb, drive: s.drive, felt: s.felt, board: s.board, level: s.level });
const CRANK = 0; // (held, the wheels turn: any note under 12)
/** one track, silent itself, whose first insert is the machine @param {any} s @param {number} [i] */
const track = (s, i = 0) => {
  const m = M(), env = { a: 0, d: 100, s: 100, r: 1400 }, name = msg('fourth-track');
  const tr = m.newTrack(i, { name, mode: 0, patch: m.patch({ name, filter: 0, cut: 127, res: 0, level: 0, glide: 0, ops: [m.op({ type: 'OSC', level: 0, vel: 0, env })] }), out: 0, follow: 'OFF',
    inserts: [Object.assign(m.insert({ type: 'USER' }), { p: Array(16).fill(50), mix: 100, on: 1, prog: -1, fourth: spec(s) }), m.insert({ type: 'OFF' }), m.insert({ type: 'OFF' })] });
  tr.level = 80; tr.pan = 0; tr.sends = [0, 0, 0]; return tr;
};
const held = (/** @type {number} */ len) => [M().note({ s: 0, n: CRANK, l: len, v: 100 })];
/** the song the lab's own engine plays @param {any} s */
const song = s => {
  const m = M(), g = m.initSong(1), tr = track(s), p = m.newPattern('A', 16); p.notes = held(16); tr.patterns = [p]; tr.cur = 0;
  return Object.assign(g, { name: 'FOURTH', id: 'fourth-hand', scale: 'CHROMATIC', buses: [], tracks: [tr], mix: Object.assign(m.MIX_DEFAULTS(), { comp: 0, glue: 0, tape: 0, monoBass: 1, limiter: 1, ceiling: -1 }) });
};
/** a new state for one that is playing, as setValues takes it */
const told = (/** @type {any} */ s, t = 0) => [[['tracks', t, 'inserts', 0, 'fourth'], spec(s)]];
/** ops that add it to the user's song as a track's instrument, or { error } @param {any} s @param {any} g @param {any} O @param {any} E */
const keep = (s, g, O, E) => {
  const m = M(), n = g.tracks.length; if (n >= (m.MAX_TRACKS || 8)) return { error: msg('fourth-why-tracks') };
  const tr = track(s, n), p = m.newPattern('A', 16); p.notes = held(16);
  tr.inserts = []; tr.patterns = [E.pattern3(p)]; tr.midiCh = Math.min(16, n + 1); tr.color = m.COLORS[n % 8]; tr.host = { id: ID, v: 1, name: tr.name.slice(0, 24), notes: 'OWN', state: Store.clone(s) };
  const ops = [O.insert(['tracks'], n, tr)];
  g.scenes.forEach((/** @type {any} */ sc, /** @type {number} */ k) => ops.push(O.set(['scenes', k, 'pats'], Array.from({ length: n }, (_, t) => sc.pats[t] ?? -1).concat([0])))); // (it turns in every scene, as any new track plays)
  return { ops };
};
/** how many bars it takes for all of it to come round again */
const bars = (/** @type {any} */ s) => {
  const P = plate(s); let n = 16, d = 1; // (the least that is a whole number of each: of n/d and a/b it is lcm(n b, a d) / d b)
  for (const v of P.order) { const r = P.arbors[v.out].rate; if (!r || !['pins', 'cam', 'snail'].includes(v.kind)) continue; const a = n * r.n, b = r.d * d, x = a / gcd(a, b) * b, y = d * r.n, g = gcd(x, y); n = x / g; d = y / g; if (n / d > 1e6) return Infinity; }
  return n / d / 16;
};
const gcd = (/** @type {number} */ a, /** @type {number} */ b) => { while (b) [a, b] = [b, a % b]; return a || 1; };
root.S88Fourth = { ID, settings, TONGUES, PINS, FALLS, STAIRS, TEETH, HIGH, KINDS, SOUNDS, START, SET, OWN, start, read, find, part: fresh, plate, notes, scales, setting, spec, track, song, told, keep, held, bars, speaks, turned, swing, noteName, inWay, crank: CRANK };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88Fourth;
})(typeof window !== 'undefined' ? window : globalThis);
