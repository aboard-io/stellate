// THE FOURTH HAND (docs/FOURTH-HAND.md): a clockwork that plays. Here is what stands on its plate, what can be done to that, and
// what the engine is given (src/stellate88/FourthHand.h). It is kept in the song as song.labs.fourth, or as a track's instrument.
// ui/os/core/fourth-plate.js finds what turns what; ui/os/app/lab-fourth.js makes the commands, ui/fourth-hand.js draws it. The
// machines that come with it are written in ui/spl/rooms/fourth.spl.
//   parts [{ id, kind, teeth, ... and where: { by: ID, at: DEGREES } set against ID's gear | { on: ID } on its arbor | { x, y } by itself }]
//     gear
//     box      { len, notes, came, low }  a disc of pins under a comb of 49, from the key LOW. came: the notes it had at first
//     hammer   { len, notes, what, hz, pad, spring, note, to }  a cam, and a hammer on what stands TO degrees from it
//     bellows  { len, notes, low, voices, to }  a cam that lifts a board; the air holds the chord of the moment
//     rod      { when, to }  goes to and fro with its wheel, and moves what is joined to it (the source ROD)
//     cross    { slots, out, when, to }  a step for each turn of its driver, WHEN in that turn; out: the teeth of its second gear
//     oval     { lean, out, when, to }  a turn for a turn, pushed on and held back within it
//     clutch   { of, hold, from, out }  of OF turns it lets HOLD through, from the turn FROM on
//     chain    { far, out, to }  its turn, FAR mm away
//     adder    { chain: ID, teeth2, out }  half of its gear's turn and half of what the chain brings
//   NOTES are a pattern's: { s, n, l, v, o }, and one turn is LEN steps of it (a box's 256 at most, the others' 64). Where the machine is a track's instrument the box's are
//   the track's first pattern, so the workstation's note editor writes them. A hammer's and a bellows' are its steps: they have no n
//   voice: a box, a hammer or a bellows may play another track of the song: its place, or none
//   lock OFF | SCALE | CHORD: what the notes are drawn to, by the song's key, scale and chords, as each sounds
//   comb { gap mm, stiff (in tongues), held }, drive { fly 0-100, error degrees, weight }, felt, board, level 0-100
// Defines window.S88Fourth, and the lab 'fourth' (lab-store.js).
(function (/** @type {any} */ root) {
'use strict';
const Store = root.S88LabStore, Plate = root.S88FourthPlate, msg = root.S88L10n.t;
if (!Store || !Plate) return;
const ID = 'fourth', TONGUES = 49, PINS = 128, STEPS = 16, LONGEST = 64, SHEET = 256, TEETH = [8, 64], CRANK = 0; // (CRANK: held, the wheels turn. Any note under 12)
const KINDS = ['gear', 'box', 'hammer', 'cross', 'adder', 'chain', 'oval', 'clutch', 'rod', 'bellows'];
/** what a hammer can fall on, and how each is tuned and damped when it is new */
const SOUNDS = /** @type {Record<string, [number, number]>} */ ({
  skin: [62, 20], snare: [190, 30], tom: [130, 25], hat: [420, 20], openhat: [420, 5], crash: [300, 5], ride: [400, 5],
  cowbell: [560, 20], block: [620, 20], bell: [523, 20], tambourine: [2600, 20],
});
const LOCKS = ['OFF', 'SCALE', 'CHORD'];
const M = () => root.S88;
const clamp = (/** @type {any} */ v, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {number} */ def) =>
  (typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def);
const whole = (/** @type {any} */ v, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {number} */ def) => Math.round(clamp(v, lo, hi, def));
const round = (/** @type {number} */ v, k = 1e7) => Math.round(v * k) / k;

// ---------------------------------------------------------------- the state
const at = (/** @type {any} */ x) => (x && typeof x === 'object' ? x : {});
/** has it a pattern of its own: notes, or steps */
const writes = (/** @type {any} */ p) => p.kind === 'box' || p.kind === 'hammer' || p.kind === 'bellows';
/** how many steps a turn may have: a box as many as a pattern of the song */
const long = (/** @type {string} */ kind) => (kind === 'box' ? SHEET : LONGEST);
/** a turn's notes, whole and in range. A step has no key. What stands past the turn's end is left out, and so is what there is no
 * room for. SAW(note, what was read of it) is told of each that is taken
 * @param {any} list @param {number} len @param {string} kind @param {(from: any, is: any) => void} [saw] */
const turnOf = (list, len, kind, saw) => {
  const most = kind === 'box' ? PINS : STEPS, out = [];
  for (const x of Array.isArray(list) ? list : []) {
    if (!x || typeof x !== 'object' || out.length === most || x.s >= len) continue;
    const n = /** @type {any} */ ({ s: whole(x.s, 0, long(kind) - 1, 0) });
    if (n.s >= len) continue;
    if (kind === 'box') n.n = whole(x.n, 12, 127, 60);
    n.l = round(clamp(x.l, 0.125, long(kind), kind === 'bellows' ? 4 : 1), 1000);
    n.v = whole(x.v, 1, 127, 90);
    if (x.o) n.o = whole(x.o, -50, 50, 0);
    if (kind === 'box' || !out.some(y => y.s === n.s)) { out.push(n); saw?.(x, n); }
  }
  return out.sort((a, b) => a.s - b.s || (a.n || 0) - (b.n || 0));
};
const degrees = (/** @type {any} */ v) => round(Plate.mod(clamp(v, -1e6, 1e6, 0), 360), 100);
/** @type {Record<string, (p: any) => any>} */
const MAKE = {
  gear: () => ({}),
  box: p => ({ low: whole(p.low, 24, 72, 48) }),
  hammer: p => {
    const what = Object.hasOwn(SOUNDS, p.what) ? p.what : 'skin', [hz, pad] = SOUNDS[what];
    return { what, hz: clamp(p.hz, 42, 4000, hz), pad: clamp(p.pad, 0, 100, pad), spring: clamp(p.spring, 0, 150, 100), note: whole(p.note, 12, 127, 48), to: degrees(p.to) };
  },
  bellows: p => ({ low: whole(p.low, 24, 84, 48), voices: whole(p.voices, 1, 4, 3), to: degrees(p.to) }),
  rod: p => ({ when: round(clamp(p.when, 0, 1, 0)), to: degrees(p.to) }),
  cross: p => ({ slots: whole(p.slots, 3, 8, 4), out: whole(p.out, 8, 40, 16), when: round(clamp(p.when, 0, 1, 0.9375)), to: degrees(p.to) }),
  oval: p => ({ lean: clamp(p.lean, 0, 50, 20), out: whole(p.out, 8, 40, 16), when: round(clamp(p.when, 0, 1, 0)), to: degrees(p.to) }),
  clutch: p => { const of = whole(p.of, 2, 16, 4); return { of, hold: whole(p.hold, 1, of - 1, 1), from: whole(p.from, 0, of - 1, of - 1), grip: clamp(p.grip, 5, 100, 50), out: whole(p.out, 8, 40, 16) }; },
  chain: p => ({ far: round(clamp(p.far, 14, 240, 40), 100), out: whole(p.out, 8, 40, 16), to: degrees(p.to) }),
  adder: p => ({ teeth2: whole(p.teeth2, 8, 40, 16), out: whole(p.out, 8, 40, 16), ...(Number.isInteger(p.chain) ? { chain: p.chain } : {}) }),
};
/** a part whole and in range, from any part of one @param {any} p @param {number} id */
function part(p, id) {
  const kind = KINDS.includes(p.kind) ? p.kind : 'gear', q = /** @type {any} */ ({ id, kind, teeth: whole(p.teeth, TEETH[0], TEETH[1], 16) });
  if (Number.isInteger(p.on)) q.on = p.on;
  else if (Number.isInteger(p.by)) { q.by = p.by; q.at = degrees(p.at); }
  else { q.x = round(clamp(p.x, 0, Plate.W, Plate.W / 2), 100); q.y = round(clamp(p.y, 0, Plate.H, Plate.H / 2), 100); }
  Object.assign(q, MAKE[kind](p));
  if (writes(q)) {
    q.len = whole(p.len, 1, long(kind), 16);
    q.notes = turnOf(p.notes, q.len, kind);
    if (kind === 'box') q.came = p.came ? turnOf(p.came, SHEET, kind) : Store.clone(q.notes);
    if (kind === 'box') q.cameLen = whole(p.cameLen, 1, SHEET, q.len);
    if (Number.isInteger(p.voice) && p.voice >= 0) q.voice = p.voice;
  }
  return q;
}
/** a state whole and in range, from any part of one @param {any} o */
function read(o) {
  const s = at(o), comb = at(s.comb), drive = at(s.drive);
  const given = Array.isArray(s.parts) ? s.parts.filter((/** @type {any} */ p) => p && typeof p === 'object') : [];
  /** @type {any[]} */ const parts = [], used = new Set([1]), of = /** @type {Record<string, number>} */ ({});
  for (const p of given) {
    if (parts.length === Plate.LIMIT.parts) break;
    let id = whole(p.id, 2, 1e6, 0);
    if (!id || used.has(id)) { id = 2; while (used.has(id)) ++id; }
    const q = part(p, id);
    of[q.kind] = (of[q.kind] || 0) + 1;
    if (of[q.kind] > (Plate.LIMIT[q.kind] || 99)) continue;
    used.add(id); parts.push(q);
  }
  // (what hangs on a part that is not there, or on itself, stands by itself)
  const P = { parts };
  for (const q of parts) {
    const seen = new Set([q.id]); let k = q.on ?? q.by, ok = q.on !== 1;
    while (k != null && k !== 1) { const d = parts.find(x => x.id === k); if (!d || seen.has(k)) { ok = false; break; } seen.add(k); k = d.on ?? d.by; }
    if (!ok) { delete q.on; delete q.by; delete q.at; q.x = Plate.W / 2; q.y = Plate.H / 2; }
    if (q.chain != null && (q.chain !== 1 && !parts.some(x => x.id === q.chain) || Plate.under(P, q.id).includes(q.chain))) delete q.chain;
  }
  return {
    preset: START.some(p => p.id === s.preset) ? s.preset : 'lullaby', next: Math.max(2, ...parts.map(p => p.id + 1), whole(s.next, 1, 1e6, 1)), parts,
    lock: LOCKS.includes(s.lock) ? s.lock : 'OFF',
    comb: { gap: clamp(comb.gap, 0, 0.3, 0.04), stiff: clamp(comb.stiff, 0.5, 20, 4), held: comb.held ? 1 : 0 },
    drive: { fly: clamp(drive.fly, 0, 100, 55), error: clamp(drive.error, 0, 190, 0), weight: clamp(drive.weight, 0.2, 8, 2) },
    felt: clamp(s.felt, 0, 100, 5), board: clamp(s.board, 0, 100, 50), level: clamp(s.level, 0, 100, 66),
  };
}
// <spl fourth> made by tools/content.mjs from ui/spl/rooms/fourth.spl: change it there
/** @type {{ id: string, name: string, make: () => any }[]} */
const START = [
  { id: 'lullaby', get name() { return msg('fourth-start-lullaby'); }, make: () => ({ parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 41 }, { id: 3, kind: 'gear', teeth: 40, by: 2, at: 0 }, { id: 4, kind: 'box', teeth: 32, by: 3, at: 20, len: 32, notes: [{ s: 0, n: 48, l: 6, v: 95 }, { s: 0, n: 72, l: 2, v: 55 }, { s: 2, n: 76, l: 2, v: 38 }, { s: 4, n: 79, l: 2, v: 46 }, { s: 6, n: 84, l: 2, v: 40 }, { s: 8, n: 60, l: 4, v: 70 }, { s: 8, n: 79, l: 2, v: 36 }, { s: 10, n: 76, l: 2, v: 38 }, { s: 12, n: 86, l: 2, v: 50 }, { s: 14, n: 84, l: 2, v: 36 }, { s: 16, n: 55, l: 6, v: 90 }, { s: 16, n: 79, l: 2, v: 46 }, { s: 18, n: 76, l: 2, v: 36 }, { s: 20, n: 84, l: 2, v: 44 }, { s: 22, n: 79, l: 2, v: 36 }, { s: 24, n: 60, l: 4, v: 68 }, { s: 26, n: 76, l: 2, v: 40 }, { s: 28, n: 74, l: 2, v: 38 }, { s: 30, n: 72, l: 2, v: 34 }] }, { id: 5, kind: 'hammer', teeth: 24, by: 3, at: 87, what: 'bell', hz: 784, pad: 30, to: 75, len: 24, notes: [{ s: 4, v: 34 }, { s: 18, v: 50 }] }, { id: 6, kind: 'gear', teeth: 32, by: 4, at: 8 }, { id: 7, kind: 'bellows', teeth: 64, by: 6, at: 359, low: 48, voices: 3, to: 345, len: 64, notes: [{ s: 0, l: 26, v: 80 }, { s: 32, l: 26, v: 64 }] }], lock: 'CHORD', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 55, error: 0, weight: 2.6 }, felt: 5, board: 50, level: 62 }) },
  { id: 'tune', get name() { return msg('fourth-start-tune'); }, make: () => ({ parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 43 }, { id: 3, kind: 'box', teeth: 32, by: 2, at: 32, len: 32, notes: [{ s: 0, n: 48, l: 6, v: 60 }, { s: 0, n: 76, l: 2, v: 108 }, { s: 2, n: 64, l: 2, v: 40 }, { s: 4, n: 84, l: 2, v: 82 }, { s: 6, n: 67, l: 2, v: 40 }, { s: 8, n: 53, l: 6, v: 56 }, { s: 8, n: 81, l: 2, v: 95 }, { s: 10, n: 69, l: 2, v: 40 }, { s: 12, n: 72, l: 2, v: 60 }, { s: 14, n: 76, l: 2, v: 46 }, { s: 16, n: 55, l: 6, v: 60 }, { s: 16, n: 74, l: 2, v: 100 }, { s: 18, n: 65, l: 2, v: 40 }, { s: 20, n: 76, l: 2, v: 70 }, { s: 22, n: 71, l: 2, v: 40 }, { s: 24, n: 48, l: 6, v: 56 }, { s: 24, n: 72, l: 2, v: 95 }, { s: 26, n: 64, l: 2, v: 42 }, { s: 28, n: 69, l: 2, v: 64 }, { s: 30, n: 67, l: 2, v: 46 }] }, { id: 4, kind: 'gear', teeth: 40, by: 3, at: 15 }, { id: 5, kind: 'hammer', teeth: 16, by: 4, at: 34, what: 'tambourine', hz: 2600, pad: 40, to: 60, len: 16, notes: [{ s: 4, v: 44 }, { s: 8, v: 30 }, { s: 12, v: 52 }] }, { id: 6, kind: 'hammer', teeth: 12, by: 4, at: 322, what: 'block', hz: 700, pad: 40, to: 330, len: 12, notes: [{ s: 0, v: 34 }, { s: 6, v: 26 }] }], lock: 'SCALE', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 55, error: 0, weight: 2.2 }, felt: 5, board: 50, level: 54 }) },
  { id: 'three', get name() { return msg('fourth-start-three'); }, make: () => ({ parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 45 }, { id: 3, kind: 'box', teeth: 16, by: 2, at: 35, len: 16, notes: [{ s: 0, n: 48, l: 4, v: 112 }, { s: 4, n: 67, l: 2, v: 60 }, { s: 6, n: 72, l: 2, v: 40 }, { s: 8, n: 60, l: 4, v: 100 }, { s: 10, n: 67, l: 2, v: 44 }, { s: 12, n: 74, l: 2, v: 64 }, { s: 14, n: 72, l: 2, v: 40 }] }, { id: 4, kind: 'gear', teeth: 48, by: 3, at: 14 }, { id: 5, kind: 'hammer', teeth: 16, by: 4, at: 45, what: 'skin', hz: 62, pad: 20, to: 30, len: 16, notes: [{ s: 0, v: 95 }, { s: 8, v: 50 }] }, { id: 6, kind: 'hammer', teeth: 12, by: 4, at: 344, what: 'cowbell', hz: 640, pad: 30, to: 330, len: 12, notes: [{ s: 0, v: 60 }, { s: 4, v: 34 }, { s: 8, v: 42 }] }, { id: 7, kind: 'hammer', teeth: 24, by: 4, at: 299, what: 'ride', hz: 400, pad: 5, to: 330, len: 24, notes: [{ s: 0, v: 54 }, { s: 4, v: 34 }, { s: 8, v: 40 }, { s: 12, v: 54 }, { s: 16, v: 34 }, { s: 20, v: 40 }] }], lock: 'SCALE', comb: { gap: 0.04, stiff: 1.6, held: 0 }, drive: { fly: 55, error: 0, weight: 2.6 }, felt: 12, board: 50, level: 66 }) },
  { id: 'beat', get name() { return msg('fourth-start-beat'); }, make: () => ({ parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 42 }, { id: 3, kind: 'hammer', teeth: 16, by: 2, at: 76, what: 'skin', hz: 56, pad: 25, to: 60, len: 16, notes: [{ s: 0, v: 100 }, { s: 7, v: 46 }, { s: 10, v: 84 }] }, { id: 4, kind: 'gear', teeth: 48, by: 2, at: 6 }, { id: 5, kind: 'hammer', teeth: 16, by: 4, at: 62, what: 'snare', hz: 190, pad: 30, to: 15, len: 16, notes: [{ s: 4, v: 92 }, { s: 12, v: 96 }, { s: 15, v: 34 }] }, { id: 6, kind: 'gear', teeth: 32, by: 4, at: 345 }, { id: 7, kind: 'hammer', teeth: 16, by: 6, at: 65, what: 'hat', hz: 420, pad: 20, to: 60, len: 16, notes: [{ s: 0, v: 60 }, { s: 2, v: 34 }, { s: 4, v: 54 }, { s: 6, v: 34 }, { s: 8, v: 60 }, { s: 10, v: 34 }, { s: 12, v: 54 }] }, { id: 8, kind: 'hammer', teeth: 16, by: 6, at: 343, what: 'openhat', hz: 420, pad: 5, to: 345, len: 16, notes: [{ s: 14, v: 60 }] }, { id: 9, kind: 'gear', teeth: 40, by: 7, at: 29 }, { id: 10, kind: 'box', teeth: 16, by: 9, at: 350, len: 16, notes: [{ s: 0, n: 48, l: 3, v: 114 }, { s: 3, n: 51, l: 2, v: 62 }, { s: 6, n: 48, l: 2, v: 74 }, { s: 7, n: 58, l: 2, v: 40 }, { s: 10, n: 55, l: 3, v: 88 }, { s: 11, n: 60, l: 2, v: 40 }, { s: 13, n: 51, l: 2, v: 62 }, { s: 14, n: 53, l: 2, v: 74 }] }], lock: 'SCALE', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 20, error: 90, weight: 4 }, felt: 45, board: 50, level: 67 }) },
  { id: 'apart', get name() { return msg('fourth-start-apart'); }, make: () => ({ parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 40 }, { id: 3, kind: 'gear', teeth: 20, by: 2, at: 359 }, { id: 4, kind: 'gear', teeth: 15, by: 3, at: 45 }, { id: 5, kind: 'adder', teeth: 16, by: 3, at: 344, teeth2: 16, out: 16, chain: 4 }, { id: 6, kind: 'box', teeth: 16, by: 5, at: 48, len: 16, notes: [{ s: 0, n: 45, l: 4, v: 80 }, { s: 2, n: 62, l: 2, v: 48 }, { s: 4, n: 53, l: 2, v: 62 }, { s: 6, n: 65, l: 2, v: 40 }, { s: 8, n: 50, l: 4, v: 72 }, { s: 10, n: 64, l: 2, v: 46 }, { s: 12, n: 57, l: 2, v: 56 }, { s: 13, n: 67, l: 2, v: 40 }, { s: 14, n: 58, l: 2, v: 44 }] }, { id: 7, kind: 'gear', teeth: 48, by: 2, at: 78 }, { id: 8, kind: 'hammer', teeth: 32, by: 7, at: 1, what: 'tom', hz: 92, pad: 30, to: 30, len: 32, notes: [{ s: 0, v: 58 }, { s: 20, v: 36 }] }, { id: 9, kind: 'hammer', teeth: 16, by: 8, at: 319, what: 'block', hz: 620, pad: 20, to: 315, len: 16, notes: [{ s: 4, v: 34 }, { s: 12, v: 44 }] }], lock: 'SCALE', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 55, error: 0, weight: 2.4 }, felt: 4, board: 50, level: 40 }) },
  { id: 'five', get name() { return msg('fourth-start-five'); }, make: () => ({ parts: [{ id: 2, kind: 'gear', teeth: 20, by: 1, at: 39 }, { id: 3, kind: 'gear', teeth: 40, by: 2, at: 27 }, { id: 4, kind: 'box', teeth: 16, by: 3, at: 33, len: 16, notes: [{ s: 0, n: 48, l: 4, v: 60 }, { s: 2, n: 67, l: 2, v: 44 }, { s: 4, n: 69, l: 2, v: 38 }, { s: 6, n: 55, l: 3, v: 54 }, { s: 8, n: 68, l: 2, v: 42 }, { s: 10, n: 60, l: 3, v: 62 }, { s: 12, n: 71, l: 2, v: 40 }, { s: 14, n: 63, l: 2, v: 48 }] }, { id: 5, kind: 'hammer', teeth: 16, by: 3, at: 119, what: 'skin', hz: 60, pad: 30, to: 120, len: 16, notes: [{ s: 0, v: 60 }, { s: 10, v: 44 }] }, { id: 6, kind: 'gear', teeth: 28, by: 4, at: 15 }, { id: 7, kind: 'hammer', teeth: 10, by: 6, at: 12, what: 'cowbell', hz: 720, pad: 50, to: 0, len: 10, notes: [{ s: 0, v: 40 }, { s: 4, v: 24 }, { s: 6, v: 30 }] }, { id: 8, kind: 'hammer', teeth: 40, by: 6, at: 286, what: 'bell', hz: 880, pad: 40, to: 300, len: 40, notes: [{ s: 4, v: 34 }, { s: 20, v: 28 }, { s: 30, v: 34 }] }], lock: 'SCALE', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 55, error: 20, weight: 2.6 }, felt: 5, board: 50, level: 68 }) },
  { id: 'swing', get name() { return msg('fourth-start-swing'); }, make: () => ({ parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 45 }, { id: 3, kind: 'hammer', teeth: 16, by: 2, at: 61, what: 'skin', hz: 58, pad: 30, to: 60, len: 16, notes: [{ s: 0, v: 70 }, { s: 8, v: 60 }, { s: 14, v: 30 }] }, { id: 4, kind: 'gear', teeth: 32, by: 2, at: 357 }, { id: 5, kind: 'oval', teeth: 8, by: 4, at: 17, lean: 22, out: 8, when: 0.25, to: 30 }, { id: 6, kind: 'gear', teeth: 32, by: 5, at: 339 }, { id: 7, kind: 'hammer', teeth: 16, by: 6, at: 51, what: 'ride', hz: 430, pad: 5, to: 60, len: 16, notes: [{ s: 0, v: 70 }, { s: 4, v: 76 }, { s: 6, v: 44 }, { s: 8, v: 64 }, { s: 12, v: 78 }, { s: 14, v: 46 }] }, { id: 8, kind: 'hammer', teeth: 16, by: 6, at: 291, what: 'hat', hz: 420, pad: 20, to: 330, len: 16, notes: [{ s: 4, v: 74 }, { s: 12, v: 78 }] }, { id: 9, kind: 'gear', teeth: 32, by: 7, at: 17 }, { id: 10, kind: 'box', teeth: 32, by: 9, at: 355, len: 32, notes: [{ s: 0, n: 48, l: 4, v: 96 }, { s: 4, n: 52, l: 4, v: 82 }, { s: 8, n: 55, l: 4, v: 90 }, { s: 12, n: 57, l: 4, v: 82 }, { s: 16, n: 58, l: 4, v: 94 }, { s: 20, n: 57, l: 4, v: 80 }, { s: 24, n: 55, l: 4, v: 88 }, { s: 28, n: 52, l: 3, v: 78 }, { s: 30, n: 50, l: 2, v: 44 }] }], lock: 'SCALE', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 65, error: 0, weight: 4 }, felt: 35, board: 50, level: 58 }) },
  { id: 'fourth', get name() { return msg('fourth-start-fourth'); }, make: () => ({ parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 42 }, { id: 3, kind: 'hammer', teeth: 16, by: 2, at: 77, what: 'skin', hz: 58, pad: 20, to: 90, len: 16, notes: [{ s: 0, v: 104 }, { s: 6, v: 54 }, { s: 8, v: 96 }, { s: 11, v: 50 }] }, { id: 4, kind: 'gear', teeth: 48, by: 2, at: 7 }, { id: 5, kind: 'hammer', teeth: 16, by: 4, at: 66, what: 'snare', hz: 190, pad: 30, to: 75, len: 16, notes: [{ s: 4, v: 96 }, { s: 12, v: 100 }] }, { id: 6, kind: 'hammer', teeth: 16, by: 4, at: 330, what: 'hat', hz: 420, pad: 20, to: 345, len: 16, notes: [{ s: 0, v: 66 }, { s: 2, v: 42 }, { s: 4, v: 60 }, { s: 6, v: 42 }, { s: 8, v: 66 }, { s: 10, v: 42 }, { s: 12, v: 60 }, { s: 14, v: 42 }] }, { id: 7, kind: 'chain', teeth: 16, by: 4, at: 30, far: 50, out: 16, to: 0 }, { id: 8, kind: 'clutch', teeth: 16, by: 7, at: 346, of: 4, hold: 1, from: 3, out: 16 }, { id: 9, kind: 'gear', teeth: 32, by: 8, at: 342 }, { id: 10, kind: 'hammer', teeth: 16, by: 9, at: 71, what: 'tom', hz: 140, pad: 20, to: 90, len: 16, notes: [{ s: 8, v: 84 }, { s: 9, v: 60 }, { s: 10, v: 80 }, { s: 11, v: 60 }] }, { id: 11, kind: 'hammer', teeth: 16, by: 9, at: 323, what: 'tom', hz: 96, pad: 20, to: 330, len: 16, notes: [{ s: 12, v: 96 }, { s: 13, v: 64 }, { s: 14, v: 98 }, { s: 15, v: 80 }] }], lock: 'SCALE', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 55, error: 0, weight: 5 }, felt: 30, board: 50, level: 71 }) },
  { id: 'breath', get name() { return msg('fourth-start-breath'); }, make: () => ({ parts: [{ id: 2, kind: 'gear', teeth: 32, by: 1, at: 65 }, { id: 3, kind: 'gear', teeth: 64, by: 2, at: 0 }, { id: 4, kind: 'bellows', teeth: 64, by: 3, at: 351, low: 48, voices: 4, to: 285, len: 64, notes: [{ s: 0, l: 34, v: 112 }] }, { id: 5, kind: 'bellows', teeth: 64, by: 4, at: 11, low: 55, voices: 3, to: 330, len: 64, notes: [{ s: 32, l: 34, v: 76 }] }, { id: 6, kind: 'rod', teeth: 48, by: 4, at: 70, when: 0, to: 105 }, { id: 7, kind: 'gear', teeth: 16, by: 5, at: 64 }, { id: 8, kind: 'hammer', teeth: 40, by: 2, at: 81, what: 'bell', hz: 1046, pad: 20, to: 60, len: 40, notes: [{ s: 6, v: 26 }, { s: 22, v: 20 }, { s: 31, v: 30 }] }], lock: 'CHORD', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 70, error: 0, weight: 3 }, felt: 0, board: 50, level: 90 }) },
  { id: 'harp', get name() { return msg('fourth-start-harp'); }, make: () => ({ parts: [{ id: 2, kind: 'gear', teeth: 40, by: 1, at: 55 }, { id: 3, kind: 'cross', teeth: 8, by: 2, at: 48, slots: 4, out: 40, when: 0.04, to: 0 }, { id: 4, kind: 'box', teeth: 40, by: 3, at: 40, len: 32, notes: [{ s: 0, n: 48, l: 8, v: 45 }, { s: 1, n: 55, l: 8, v: 33 }, { s: 2, n: 60, l: 8, v: 36 }, { s: 3, n: 64, l: 8, v: 38 }, { s: 4, n: 67, l: 8, v: 40 }, { s: 5, n: 72, l: 8, v: 43 }, { s: 6, n: 76, l: 8, v: 47 }, { s: 8, n: 79, l: 8, v: 41 }, { s: 9, n: 76, l: 8, v: 35 }, { s: 10, n: 72, l: 8, v: 33 }, { s: 11, n: 67, l: 8, v: 32 }, { s: 12, n: 64, l: 8, v: 30 }, { s: 13, n: 60, l: 8, v: 32 }, { s: 16, n: 43, l: 8, v: 45 }, { s: 17, n: 50, l: 8, v: 32 }, { s: 18, n: 55, l: 8, v: 35 }, { s: 19, n: 62, l: 8, v: 37 }, { s: 20, n: 67, l: 8, v: 39 }, { s: 21, n: 71, l: 8, v: 42 }, { s: 22, n: 79, l: 8, v: 48 }, { s: 25, n: 84, l: 8, v: 43 }, { s: 27, n: 79, l: 8, v: 36 }, { s: 30, n: 76, l: 8, v: 40 }] }, { id: 5, kind: 'hammer', teeth: 16, by: 2, at: 95, what: 'skin', hz: 56, pad: 25, to: 75, len: 16, notes: [{ s: 0, v: 86 }, { s: 7, v: 40 }, { s: 8, v: 70 }] }, { id: 6, kind: 'gear', teeth: 32, by: 2, at: 346 }, { id: 7, kind: 'bellows', teeth: 32, by: 6, at: 354, low: 48, voices: 3, to: 75, len: 32, notes: [{ s: 0, l: 30, v: 34 }] }, { id: 8, kind: 'hammer', teeth: 16, by: 7, at: 317, what: 'block', hz: 880, pad: 30, to: 30, len: 16, notes: [{ s: 4, v: 52 }, { s: 11, v: 36 }, { s: 12, v: 58 }] }, { id: 9, kind: 'hammer', teeth: 16, by: 6, at: 268, what: 'hat', hz: 420, pad: 20, to: 345, len: 16, notes: [{ s: 2, v: 44 }, { s: 6, v: 54 }, { s: 10, v: 44 }, { s: 14, v: 58 }] }], lock: 'CHORD', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 65, error: 0, weight: 4 }, felt: 0, board: 50, level: 51 }) },
  { id: 'empty', get name() { return msg('fourth-start-empty'); }, make: () => ({ parts: [], lock: 'OFF', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 55, error: 0, weight: 2 }, felt: 5, board: 50, level: 66 }) },
];
// </spl>
const start = (/** @type {string} */ id) => { const k = START.find(p => p.id === id) || START[0]; return read({ ...k.make(), preset: k.id }); };
const find = (/** @type {any} */ s, /** @type {number} */ id) => s.parts.find((/** @type {any} */ p) => p.id === id);
const boxOf = (/** @type {any} */ s) => s.parts.find((/** @type {any} */ p) => p.kind === 'box');
/** the pad of a kit that is most like what a hammer strikes, by the pads' names: the first of them where none is */
const LIKE = /** @type {Record<string, RegExp>} */ ({ skin: /KICK|^BD|BASS DR|BOOM/, snare: /SNARE|^SD|CLAP/, tom: /TOM|CONGA|BONGO|FRAME/, hat: /(?<!OPEN )(HAT|HH)(?! OPEN)/, openhat: /OPEN|^OH/,
  crash: /CRASH|CYM|GONG/, ride: /RIDE|CYM/, cowbell: /COW|AGOGO/, block: /BLOCK|CLAVE|RIM/, bell: /BELL|AGOGO/, tambourine: /TAMB|SHAK/ });
const padFor = (/** @type {any[]} */ kit, /** @type {string} */ what) => Math.max(0, (kit || []).findIndex(q => LIKE[what]?.test(String(q?.name || '').toUpperCase())));
/** its notes are not the ones it came with */
const changed = (/** @type {any} */ p) => p.kind === 'box' && (p.len !== p.cameLen || !Store.same(p.notes, p.came));
/** the plate of a state: kept between looks */
const plates = new WeakMap(), plate = (/** @type {any} */ s) => { if (!plates.has(s.parts)) plates.set(s.parts, Plate.plate(s)); return plates.get(s.parts); };

// ---------------------------------------------------------------- on a track, the box's notes are the track's first pattern
const sheet = (/** @type {any} */ tr) => tr && tr.patterns && tr.patterns[0] || null;
/** the state of a track's machine, with its box as the pattern has it @param {any} s @param {any} tr */
const from = (s, tr) => {
  const p = sheet(tr), box = p && boxOf(s);
  if (box) { box.len = whole(p.len, 1, SHEET, 16); box.notes = turnOf(p.notes, box.len, 'box'); }
  return s;
};
/** put on a track: { state, ops }, the state as it is there. A part that played this very track has its own sound again, since a machine
 * cannot play itself. The box has the tune that the track has, as if it had come with it; a track with none, or with what another
 * Fourth Hand played, is given the box's @param {any} o @param {any} tr @param {number} t */
const mounts = (o, tr, t) => {
  const O = root.S88Ops, s = read(Store.clone(o)), p = sheet(tr), box = p && boxOf(s), ops = /** @type {any[]} */ ([]);
  for (const q of s.parts) if (q.voice === t) delete q.voice;
  if (!box) return { state: s, ops };
  if (p.notes.length && (tr.host || {}).id !== ID) { from(s, tr); box.came = Store.clone(box.notes); box.cameLen = box.len; }
  else ops.push(O.set(['tracks', t, 'patterns', 0, 'notes'], box.notes.map((/** @type {any} */ n) => M().note(n))), O.set(['tracks', t, 'patterns', 0, 'len'], box.len));
  return { state: s, ops };
};
/** the acts that give a turn whole: what the box had no room for goes too, or it would come in where there is room again */
const WHOLE = ['use', 'put', 'bare', 'back'];
/** the ops that write its box in the pattern: only what is another than the box had there. A note that the box could not take, or
 * that stands past its turn's end, stays in the pattern; and one that has not changed keeps all that the editor gave it
 * @param {any} s @param {any} tr @param {number} t @param {string} [act] what was done */
const into = (s, tr, t, act = '') => {
  const O = root.S88Ops, p = sheet(tr), box = p && boxOf(s);
  if (!box) return [];
  const had = /** @type {[any, any][]} */ ([]), len = whole(p.len, 1, SHEET, 16), ops = [];
  const was = turnOf(p.notes, len, 'box', (x, n) => had.push([x, n]));
  // (a list of notes with none of those that were there is another turn; with some of them it is an edit)
  const other = act === 'notes' && !box.notes.some((/** @type {any} */ n) => was.some(y => Store.same(y, n)));
  const all = (other || WHOLE.includes(act)) && (!Store.same(was, box.notes) || len !== box.len);
  if (all || (!Store.same(was, box.notes) && !Store.same(was.filter(n => n.s < box.len), box.notes))) {
    const taken = new Set(had.map(([x]) => x)), rest = all ? [] : p.notes.filter((/** @type {any} */ x) => !taken.has(x) || x.s >= box.len);
    const notes = box.notes.map((/** @type {any} */ n) => {
      const k = had.findIndex(([, y]) => Store.same(y, n));
      return k < 0 ? M().note(n) : had.splice(k, 1)[0][0];
    });
    ops.push(O.set(['tracks', t, 'patterns', 0, 'notes'], notes.concat(rest)));
  }
  if (len !== box.len) ops.push(O.set(['tracks', t, 'patterns', 0, 'len'], box.len));
  return ops;
};

// ---------------------------------------------------------------- its settings
const percent = (/** @type {number} */ v) => Math.round(v) + '%';
/** a beat error's second sixteenth, as swing: 50 is even */
const swing = (/** @type {number} */ d) => 50 + 100 * Math.asin(Math.min(1, d / 270)) / Math.PI;
/** @type {Record<string, any>} */
const SET = {};
/** @type {(id: string, path: (string | number)[], name: string, lo: number, hi: number, step: number, def: number, show: (v: number) => string, more?: any) => any} */
const dial = (id, path, name, lo, hi, step, def, show, more = {}) => ({ id, path, lo, hi, step, def, show, get name() { return msg(name); }, get about() { return msg(name + '-about'); }, ...more });
const onoff = (/** @type {number} */ v) => msg(v ? 'fourth-on' : 'fourth-off'), count = (/** @type {number} */ v) => String(Math.round(v));
for (const x of [
  dial('drive.weight', ['drive', 'weight'], 'fourth-weight', 0.2, 8, 0.05, 2, v => msg('fourth-kg', { value: v.toFixed(2) })),
  dial('drive.fly', ['drive', 'fly'], 'fourth-fly', 0, 100, 1, 55, percent),
  dial('drive.error', ['drive', 'error'], 'fourth-error', 0, 190, 1, 0, v => msg('fourth-error-is', { degrees: Math.round(v), swing: swing(v).toFixed(0) })),
  dial('comb.gap', ['comb', 'gap'], 'fourth-gap', 0, 0.3, 0.005, 0.04, v => msg('fourth-mm', { value: v.toFixed(2) })),
  dial('comb.stiff', ['comb', 'stiff'], 'fourth-stiff', 0.5, 20, 0.1, 4, v => (v < 10 ? v.toFixed(1) : String(Math.round(v)))),
  dial('comb.held', ['comb', 'held'], 'fourth-held', 0, 1, 1, 0, onoff, { int: true }),
  dial('felt', ['felt'], 'fourth-felt', 0, 100, 1, 5, percent), dial('board', ['board'], 'fourth-board', 0, 100, 1, 50, percent), dial('level', ['level'], 'fourth-level', 0, 100, 1, 66, percent),
]) SET[x.id] = x;
SET.lock = { id: 'lock', path: ['lock'], names: LOCKS, def: 'OFF', show: (/** @type {any} */ v) => lockName(v), get name() { return msg('fourth-lock'); }, get about() { return msg('fourth-lock-about'); } };
/** as the workstation's own lock says them (ui/os/app/lock.js) */
const lockName = (/** @type {string} */ v) => msg({ OFF: 'lock-semi', SCALE: 'fourth-lock-scale', CHORD: 'lock-chord' }[/** @type {'OFF'} */ (v)]);
/** each kind's own, by the number of its part: g7.teeth */
const angle = (/** @type {number} */ v) => Math.round(v * 360) + '°', hertz = (/** @type {number} */ v) => msg('fourth-hz', { value: Math.round(v) });
const INT = { int: true }, OUT = ['out', 'fourth-out', 8, 40, 1, 16, count, INT],
  LEN = ['len', 'fourth-len', 1, LONGEST, 1, 16, count, INT], key = (/** @type {number} */ v) => noteName(v);
/** @type {Record<string, any[]>} */
const OWN = {
  gear: [['teeth', 'fourth-teeth', 8, 64, 1, 16, count, INT]],
  box: [['len', 'fourth-len', 1, SHEET, 1, 16, count, INT], ['low', 'fourth-low', 24, 72, 1, 48, key, INT]],
  hammer: [LEN, ['hz', 'fourth-skin', 42, 4000, 1, 62, hertz, { log: true }], ['pad', 'fourth-pad', 0, 100, 1, 20, percent], ['spring', 'fourth-spring', 0, 150, 1, 100, percent], ['note', 'fourth-note', 12, 127, 1, 48, key, INT]],
  bellows: [LEN, ['low', 'fourth-bottom', 24, 84, 1, 48, key, INT], ['voices', 'fourth-voices', 1, 4, 1, 3, count, INT]],
  rod: [['when', 'fourth-rod-when', 0, 1, 0.0625, 0, angle]],
  cross: [['slots', 'fourth-slots', 3, 8, 1, 4, count, INT], OUT, ['when', 'fourth-when', 0, 1, 0.0625, 0.9375, angle]],
  oval: [['lean', 'fourth-lean', 0, 50, 1, 20, percent], ['when', 'fourth-oval-when', 0, 1, 0.0625, 0, angle], OUT],
  clutch: [['of', 'fourth-of', 2, 16, 1, 4, count, INT], ['hold', 'fourth-hold', 1, 15, 1, 1, count, INT], ['from', 'fourth-from', 0, 15, 1, 3, (/** @type {number} */ v) => String(Math.round(v) + 1), INT], ['grip', 'fourth-grip', 5, 100, 1, 50, percent], OUT],
  chain: [['far', 'fourth-far', 14, 240, 1, 40, (/** @type {number} */ v) => msg('fourth-mm', { value: v.toFixed(0) })], OUT],
  adder: [['teeth2', 'fourth-teeth2', 8, 40, 1, 16, count, INT], OUT],
};
/** what changes where a part reaches: there has to be room for it */
const SHAPE = /^g(\d+)\.(teeth2?|out|slots|lean|far)$/;
/** the settings of part P that do something as it is: one that plays a track has no skin of its own */
const own = (/** @type {any} */ p) => [...OWN.gear, ...(p.kind === 'gear' ? [] : OWN[p.kind])].filter(([k]) => (p.voice != null ? !['hz', 'pad'].includes(k) : p.kind !== 'hammer' || k !== 'note'));
const settings = (/** @type {any} */ s) => [...Object.keys(SET), ...s.parts.flatMap((/** @type {any} */ p) => [...OWN.gear, ...(p.kind === 'gear' ? [] : OWN[p.kind])].map(k => 'g' + p.id + '.' + k[0]))];
const setting = (/** @type {any} */ s, /** @type {string} */ name) => {
  if (Object.hasOwn(SET, name)) return SET[name];
  const m = /^g(\d+)\.(\w+)$/.exec(name), i = m ? s.parts.findIndex((/** @type {any} */ p) => p.id === +m[1]) : -1;
  if (i < 0 || !m) return null;
  const k = [...OWN.gear, ...(OWN[s.parts[i].kind] || [])].find(x => x[0] === m[2]);
  return k ? dial(name, ['parts', i, k[0]], k[1], k[2], k[3], k[4], k[5], k[6], k[7]) : null;
};
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const noteName = (/** @type {number} */ n) => NAMES[((Math.round(n) % 12) + 12) % 12] + (Math.floor(Math.round(n) / 12) - 1);

// ---------------------------------------------------------------- what can be done to it
/** what is in a part's way, in words, or '' */
const inWay = (/** @type {any} */ s, /** @type {number} */ id) => { const c = Plate.room(s, id); return !c ? '' : msg(c.by === -3 ? 'fourth-why-fast' : c.by === -2 ? 'fourth-why-arbors' : c.by === -1 ? 'fourth-why-edge' : 'fourth-why-room'); };
const kindOf = (/** @type {any} */ s, /** @type {any} */ a, /** @type {(p: any) => boolean} */ is) => { const p = find(s, a.part); return p && is(p) ? p : null; };
const odd = (/** @type {any} */ a) => [a.at, a.x, a.y, a.to, a.far, a.step, a.v, a.l].some(v => v != null && !Number.isFinite(v));
const where = (/** @type {any} */ a) => (a.on != null ? { on: a.on } : a.by != null ? { by: a.by, at: a.at || 0 } : { x: a.x ?? Plate.W / 2, y: a.y ?? Plate.H / 2 });
/** the four pins that a new box has */
const CHORD = [[0, 60, 95], [4, 67, 57], [8, 72, 76], [12, 76, 54]].map(([s, n, v]) => ({ s, n, l: 2, v }));
/** @type {Record<string, any>} */
const NEW = {
  gear: { teeth: 24 }, box: { notes: CHORD }, hammer: { notes: [{ s: 0, v: 95 }, { s: 8, v: 70 }] }, bellows: { notes: [{ s: 0, l: 12, v: 90 }] },
  adder: { chain: 1 }, chain: { teeth: 16, far: 40 },
};
/** a new part of a KIND, as it comes off the tray */
const fresh = (/** @type {string} */ kind, /** @type {number} */ id, /** @type {any} */ more = {}) => {
  const given = Object.fromEntries(Object.entries(more).filter(([, v]) => v != null));
  return part({ kind, teeth: 16, ...NEW[kind], ...given }, id);
};
/** @type {Record<string, (s: any, a: any, env?: any, l?: any) => any>} */
const acts = {
  // (turned down by half, the next is down by half)
  use: (s, a) => {
    if (!START.some(x => x.id === a.value)) return msg('fourth-why-no-start', { name: String(a.value) });
    const to = start(a.value), was = start(s.preset).level;
    Object.assign(s, to, { level: whole(to.level * s.level / was, 0, 100, to.level) });
  },
  add: (s, a) => {
    if (!KINDS.includes(a.kind)) return msg('fourth-why-kind');
    if (odd(a)) return msg('fourth-why-number');
    if (s.parts.length >= Plate.LIMIT.parts) return msg('fourth-why-parts', { most: Plate.LIMIT.parts });
    const most = Plate.LIMIT[a.kind];
    if (most && s.parts.filter((/** @type {any} */ p) => p.kind === a.kind).length >= most) return msg('fourth-why-most', { most });
    if (a.by != null && a.by !== 1 && !find(s, a.by) || a.on != null && !find(s, a.on)) return msg('fourth-why-no-part');
    s.parts.push(fresh(a.kind, s.next, { teeth: a.teeth, to: a.to, far: a.far, what: a.what, ...where(a) }));
    if (a.mesh) s.parts = Plate.joined(s).parts;
    return inWay(s, s.next++) || undefined;
  },
  // (as a hand does it, `mesh`: what it drove stays where it is, and what its teeth meet where it is set down is driven again)
  place: (s, a) => {
    const p = find(s, a.part), up = a.on ?? a.by;
    if (!p) return msg('fourth-why-no-part');
    if (odd(a)) return msg('fourth-why-number');
    if (up != null && (up !== 1 && !find(s, up) || a.on === 1)) return msg('fourth-why-no-part');
    if (a.mesh) s.parts = Plate.lifted(s, p.id).parts;
    if (up != null && Plate.under(s, p.id).includes(up)) return msg('fourth-why-round');
    const side = { ...(a.to != null ? { to: a.to } : {}), ...(a.far != null ? { far: a.far } : {}) };
    const stays = up == null && a.x == null && a.y == null; // (only what it has beside it is turned)
    if (!stays) for (const k of ['by', 'on', 'at', 'x', 'y']) delete p[k];
    Object.assign(p, part({ ...p, ...(stays ? {} : where(a)), ...side }, p.id));
    if (a.mesh) s.parts = Plate.joined(s).parts;
    return inWay(s, p.id) || undefined;
  },
  // (what hung on it stands where it stood, and nothing turns it)
  take: (s, a) => {
    const p = find(s, a.part), P = plate(s);
    if (!p) return msg('fourth-why-no-part');
    for (const q of s.parts) {
      if (q.by === p.id || q.on === p.id) { const v = P.parts.get(q.id); delete q.by; delete q.on; delete q.at; q.x = round(v.x, 100); q.y = round(v.y, 100); }
      if (q.chain === p.id) delete q.chain;
    }
    s.parts.splice(s.parts.indexOf(p), 1);
  },
  chain: (s, a) => {
    const p = kindOf(s, a, q => q.kind === 'adder');
    if (!p) return msg('fourth-why-no-part');
    if (a.from == null) { delete p.chain; return; }
    if (a.from !== 1 && !find(s, a.from)) return msg('fourth-why-no-part');
    if (Plate.under(s, p.id).includes(a.from)) return msg('fourth-why-round');
    p.chain = a.from;
  },
  // (a kick is wider than a bell: it is swung to where there is room)
  sound: (s, a) => {
    const p = kindOf(s, a, q => q.kind === 'hammer');
    if (!p) return msg('fourth-why-no-part');
    if (!Object.hasOwn(SOUNDS, a.value)) return msg('fourth-why-kind');
    if (p.what === a.value) return;
    const [hz, pad] = SOUNDS[a.value], was = p.to;
    Object.assign(p, { what: a.value, hz, pad });
    for (let k = 0; k < 24; ++k) { p.to = degrees(was + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 15); if (!Plate.room(s, p.id)) return; }
    return msg('fourth-why-room');
  },
  plays: (s, a) => {
    const p = kindOf(s, a, writes), tr = a.track == null ? null : ((M().song || {}).tracks || [])[a.track];
    if (!p) return msg('fourth-why-no-part');
    if (a.track == null || a.track < 0) { delete p.voice; return; }
    if (!tr) return msg('fourth-why-no-track');
    if (a.track === a.t) return msg('fourth-why-itself');
    p.voice = a.track;
    if (p.kind === 'hammer' && a.note != null) p.note = whole(a.note, 12, 127, p.note);
    else if (p.kind === 'hammer' && (tr.mode === 3) !== (p.note < 48)) p.note = tr.mode === 3 ? 36 + padFor(tr.kit, p.what) : 48;
  },
  // (one whole turn: what the note editor or the step row has)
  notes: (s, a) => {
    const p = kindOf(s, a, writes);
    if (!p) return msg('fourth-why-no-part');
    if (!Array.isArray(a.value)) return msg('fourth-why-notes');
    const most = p.kind === 'box' ? PINS : STEPS;
    if (a.value.length > most) return msg('fourth-why-full', { most });
    if (a.value.some((/** @type {any} */ n) => !n || typeof n !== 'object' || !Number.isFinite(n.s) || p.kind === 'box' && !Number.isFinite(n.n))) return msg('fourth-why-notes');
    if (a.len != null) p.len = whole(a.len, 1, long(p.kind), p.len);
    p.notes = turnOf(a.value, p.len, p.kind);
  },
  step: (s, a) => {
    const p = kindOf(s, a, q => q.kind === 'hammer' || q.kind === 'bellows');
    if (!p) return msg('fourth-why-no-part');
    if (odd(a) || !(a.step >= 0 && a.step < p.len)) return msg('fourth-why-step', { most: p.len });
    const k = Math.round(a.step), was = p.notes.find((/** @type {any} */ n) => n.s === k), rest = p.notes.filter((/** @type {any} */ n) => n.s !== k);
    if (a.v === 0) { p.notes = rest; return; }
    if (rest.length >= STEPS) return msg('fourth-why-full', { most: STEPS });
    p.notes = turnOf([...rest, { ...was, s: k, v: a.v ?? was?.v, l: a.l ?? was?.l }], p.len, p.kind);
  },
  bare: (s, a) => {
    const l = s.parts.filter((/** @type {any} */ p) => p.notes && p.notes.length && (a.part == null ? p.kind === 'box' : p.id === a.part));
    if (!l.length) return msg('fourth-why-bare');
    for (const p of l) p.notes = [];
  },
  back: s => {
    const p = boxOf(s);
    if (!p || !changed(p)) return msg('fourth-why-same');
    p.notes = Store.clone(p.came); p.len = p.cameLen;
  },
  // (teeth are cut only where the gear still has room, and what hangs on it)
  set: (s, a) => {
    const x = setting(s, a.control);
    if (!x || x.names) return msg('fourth-why-no-setting', { name: String(a.control) });
    const v = Store.kept(x, a.value), m = SHAPE.exec(a.control);
    if (v === undefined) return msg('fourth-why-number');
    Store.at(s, x.path.slice(0, -1))[x.path[x.path.length - 1]] = v;
    const p = /^g\d/.test(a.control) ? s.parts[x.path[1]] : null;
    if (p && p.kind === 'clutch') { p.hold = Math.min(p.hold, p.of - 1); p.from = Math.min(p.from, p.of - 1); }
    if (p && p.notes) p.notes = turnOf(p.notes, p.len, p.kind);
    if (m) return inWay(s, +m[1]) || undefined;
  },
};
/** what a change did to the parts, as the acts that do it @param {any} was @param {any} is */
const rest = (was, is) => {
  /** @type {[string, any][]} */ const out = [], old = new Map(was.parts.map((/** @type {any} */ p) => [p.id, p]));
  for (const p of was.parts) if (!find(is, p.id)) out.push(['take', { part: p.id }]);
  for (const p of is.parts) {
    const o = old.get(p.id), lay = ['by', 'on', 'at', 'x', 'y', 'to', 'far'];
    if (!o || o.kind !== p.kind) continue;
    if (lay.some(k => o[k] !== p[k])) out.push(['place', { part: p.id, ...Object.fromEntries(lay.filter(k => p[k] != null).map(k => [k, p[k]])) }]);
    if (p.what !== o.what) out.push(['sound', { part: p.id, value: p.what }]);
    if (p.voice !== o.voice) out.push(['plays', { part: p.id, ...(p.voice != null ? { track: p.voice, note: p.note } : {}) }]);
    if (p.notes && (!Store.same(o.notes, p.notes) || o.len !== p.len)) out.push(['notes', { part: p.id, value: Store.clone(p.notes), len: p.len }]);
    if (p.kind === 'adder' && o.chain !== p.chain) out.push(['chain', { part: p.id, ...(p.chain != null ? { from: p.chain } : {}) }]);
  }
  return out;
};
const no = (/** @type {any} */ s, /** @type {any} */ a) => (SHAPE.test(a.control) ? Store.change(ID, s, 'set', a).no : '');
Store.define({ id: ID, get title() { return msg('fourth-title'); }, fresh: () => start('lullaby'), read, keys: settings, setting, acts, rest, no, sheet, from, into });

// ---------------------------------------------------------------- the engine's side, and the song that plays it
/** the machine as the engine reads it. G: the song whose tracks its parts may play @param {any} s @param {any} [g] */
const spec = (s, g = M().song) => {
  const plays = (/** @type {any} */ p) => { const tr = p.voice != null && g && g.tracks[p.voice]; return tr ? { to: p.voice, ...(tr.mode === 3 ? { drum: 1 } : {}) } : {}; };
  return JSON.stringify({ ...Plate.spec(s, plays), lock: s.lock, comb: s.comb, drive: s.drive, felt: s.felt, board: s.board, level: s.level });
};
/** one track, silent itself, whose first insert is the machine @param {any} s @param {number} [i] @param {any} [g] */
const track = (s, i = 0, g = undefined) => {
  const m = M(), env = { a: 0, d: 100, s: 100, r: 1400 }, name = msg('fourth-track'), patch = m.patch({ name, filter: 0, cut: 127, res: 0, level: 0, glide: 0, ops: [m.op({ type: 'OSC', level: 0, vel: 0, env })] });
  const box = Object.assign(m.insert({ type: 'USER' }), { p: Array(16).fill(50), mix: 100, on: 1, prog: -1, fourth: spec(s, g) });
  const tr = m.newTrack(i, { name, mode: 0, patch, out: 0, follow: 'OFF', inserts: [box, m.insert({ type: 'OFF' }), m.insert({ type: 'OFF' })] });
  tr.level = 80; tr.pan = 0; tr.sends = [0, 0, 0];
  return tr;
};
/** (a beat at a time, so that a song which starts in the middle of it finds a hand there) */
const held = (/** @type {number} */ len) => Array.from({ length: Math.ceil(len / 4) }, (_, k) => M().note({ s: k * 4, n: CRANK, l: Math.min(4, len - k * 4), v: 100 }));
/** the tracks its parts play, by place */
const voices = (/** @type {any} */ s, /** @type {any} */ g) => [...new Set(s.parts.map((/** @type {any} */ p) => p.voice))].filter(t => t != null && g && g.tracks[t]);
/** the place that the machine has in the song of its own */
const seat = (/** @type {any} */ s, g = M().song) => { const l = voices(s, g); let t = 0; while (l.includes(t)) ++t; return t; };
/** the song's sections, over and over, so that the lab hears its chords in their order and the wheels are not set back where the
 * song ends: as long as the weight lasts at a quick tempo, or as many as the song may have */
const LASTS = 1000, SECTIONS = 512;
const round_ = (/** @type {any[]} */ l) => {
  const once = l.reduce((n, x) => n + x.bars * (x.repeat || 1), 0), times = Math.max(1, Math.min(Math.ceil(LASTS / Math.max(1, once)), Math.floor(SECTIONS / Math.max(1, l.length))));
  return Array.from({ length: times }, () => l).flat().map((/** @type {any} */ { pc, transition, entrance, picture, ...x }) => Store.clone(x));
};
/** the song the lab's own engine plays: the machine, and the tracks it plays at the places they have, with nothing written on them.
 * The key, the scale, the chords as they come, and all that those tracks' sounds are made of are the song's @param {any} s @param {any} [g] */
const song = (s, g = M().song) => {
  const m = M(), to = m.initSong(1), l = voices(s, g), mine = seat(s, g), tr = track(s, mine, g), p = m.newPattern('A', 16);
  p.notes = held(16); tr.patterns = [p]; tr.cur = 0;
  const tracks = Array.from({ length: Math.max(mine, ...l) + 1 }, (_, t) => {
    if (t === mine) return tr;
    if (!l.includes(t)) return Object.assign(m.newTrack(t, { name: '-' }), { patterns: [m.newPattern('A', 16)] });
    const x = Store.clone(g.tracks[t]);
    for (const k of ['playsInto', 'wordsFrom', 'voiceOf', 'band', 'midiPort', 'out', 'clips']) delete x[k];
    return Object.assign(x, { mute: 0, solo: 0, patterns: [m.newPattern('A', 16)], cur: 0, sends: [0, 0, 0] });
  });
  const pats = tracks.map((_, t) => (t === mine ? 0 : -1)), scenes = ((g || to).scenes).map((/** @type {any} */ sc) => ({ ...Store.clone(sc), pats }));
  const parts = g && g.sections.length ? g.sections : [{ scene: (scenes[g ? g.curScene || 0 : 0] || scenes[0]).id, bars: 4 }];
  /** @type {Record<string, any>} */ const music = { scenes, sections: round_(parts) };
  for (const k of ['key', 'scale', 'progs', 'tuning', 'ref', 'tables', 'micro', 'machine', 'waves']) if (g && g[k] !== undefined) music[k] = Store.clone(g[k]);
  const mix = Object.assign(m.MIX_DEFAULTS(), { comp: 0, glue: 0, tape: 0, monoBass: 1, limiter: 1, ceiling: -1 });
  const all = Object.assign(to, { name: 'FOURTH', id: 'fourth-hand', buses: [], tracks, mix }, music);
  return root.S88Hosts && l.some(t => tracks[t].host) ? root.S88Hosts.expand(all, false) : all;
};
/** a new state for one that is playing, as setValues takes it */
const told = (/** @type {any} */ s, t = seat(s)) => [[['tracks', t, 'inserts', 0, 'fourth'], spec(s)]];
/** ops that add it to the user's song as a track's instrument, or { error } @param {any} s @param {any} g @param {any} O @param {any} E */
const keep = (s, g, O, E) => {
  const m = M(), n = g.tracks.length, box = boxOf(s);
  if (n >= (m.MAX_TRACKS || 8)) return { error: msg('fourth-why-tracks') };
  const tr = track(s, n, g), p = m.newPattern('A', box ? box.len : 16);
  p.notes = box ? box.notes.map((/** @type {any} */ x) => m.note(x)) : [];
  tr.inserts = []; tr.patterns = [E.pattern3(p)]; tr.midiCh = Math.min(16, n + 1); tr.color = m.COLORS[n % 8];
  tr.host = { id: ID, v: 1, name: tr.name.slice(0, 24), notes: 'OWN', state: Store.clone(s) };
  // (it turns in every scene, as any new track plays)
  const ops = [O.insert(['tracks'], n, tr)];
  g.scenes.forEach((/** @type {any} */ sc, /** @type {number} */ k) => ops.push(O.set(['scenes', k, 'pats'], Array.from({ length: n }, (_, t) => sc.pats[t] ?? -1).concat([0]))));
  return { ops };
};
/** how many bars it takes for all of it to come round again */
const bars = (/** @type {any} */ s) => {
  const P = plate(s);
  let n = 16, d = 1; // (the least that is a whole number of each: of n/d and a/b it is lcm(n b, a d) / d b)
  // (a clutch, a step wheel, oval gears: they come round with what drives them, a clutch in as many of its turns as it counts)
  const ways = ['clutch', 'cross', 'oval'];
  for (const v of P.order) {
    const way = ways.includes(v.kind), r = P.arbors[way ? v.arbor : v.out].rate, of = v.kind === 'clutch' ? v.p.of : 1;
    if (!r || !(way || (v.p.notes && v.p.notes.length))) continue;
    const a = n * r.n, b = r.d * d * of, x = a / gcd(a, b) * b, y = d * r.n, g = gcd(x, y);
    n = x / g; d = y / g;
    if (n / d > 1e6) return Infinity;
  }
  return n / d / 16;
};
const gcd = (/** @type {number} */ a, /** @type {number} */ b) => { while (b) [a, b] = [b, a % b]; return a || 1; };
root.S88Fourth = {
  ID, TONGUES, PINS, STEPS, LONGEST, SHEET, TEETH, KINDS, SOUNDS, LOCKS, START, SET, OWN, crank: CRANK, mounts,
  start, read, find, part: fresh, plate, boxOf, changed, writes, own, settings, setting, lockName, noteName, swing, inWay, voices, seat, spec, track, song, told, keep, held, bars, from,
};
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88Fourth;
})(typeof window !== 'undefined' ? window : globalThis);
