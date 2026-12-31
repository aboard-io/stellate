// MACHINE BUILDER: a simple tool for making clockwork machines that stand in the Room and play.
// All built-in mechanisms and all Room clockwork machines are lists of joined parts one can open, change, save, and place in the Room.
// Kept in the song as song.labs.builder, or on a track as track.host { id: 'builder', state }.
// Defines window.S88MachineBuilder, and registers lab 'builder' (lab-store.js).
(function (/** @type {any} */ root) {
'use strict';
const Store = root.S88LabStore, Plate = root.S88MachinePlate, msg = root.S88L10n.t;
if (!Store || !Plate) return;
const ID = 'builder', TONGUES = 49, PINS = 128, STEPS = 16, LONGEST = 64, SHEET = 256, TEETH = [8, 64], CRANK = 0;
const KINDS = ['gear', 'box', 'hammer', 'cross', 'adder', 'chain', 'oval', 'clutch', 'rod', 'bellows'];
/** Room clockwork machine ids ported into Machine Builder */
const CLOCKWORK = ['pegwheel', 'comb', 'geneva', 'marbles', 'mallets', 'cam', 'singwheel', 'pendulum', 'quills', 'mainspring', 'cog', 'flywheel', 'stepgears', 'needleplate', 'tuner', 'anvil', 'axe', 'boot'];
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
const writes = (/** @type {any} */ p) => p.kind === 'box' || p.kind === 'hammer' || p.kind === 'bellows';
const long = (/** @type {string} */ kind) => (kind === 'box' ? SHEET : LONGEST);
const turnOf = (/** @type {any} */ list, /** @type {number} */ len, /** @type {string} */ kind, /** @type {((from: any, is: any) => void) | undefined} */ saw = undefined) => {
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
function part(/** @type {any} */ p, /** @type {number} */ id) {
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
function cleanCore(/** @type {any} */ o) {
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
  const P = { parts };
  for (const q of parts) {
    const seen = new Set([q.id]); let k = q.on ?? q.by, ok = q.on !== 1;
    while (k != null && k !== 1) { const d = parts.find(x => x.id === k); if (!d || seen.has(k)) { ok = false; break; } seen.add(k); k = d.on ?? d.by; }
    if (!ok) { delete q.on; delete q.by; delete q.at; q.x = Plate.W / 2; q.y = Plate.H / 2; }
    if (q.chain != null && (q.chain !== 1 && !parts.some(x => x.id === q.chain) || Plate.under(P, q.id).includes(q.chain))) delete q.chain;
  }
  return {
    next: Math.max(2, ...parts.map(p => p.id + 1), whole(s.next, 1, 1e6, 1)), parts,
    lock: LOCKS.includes(s.lock) ? s.lock : 'OFF',
    comb: { gap: clamp(comb.gap, 0, 0.3, 0.04), stiff: clamp(comb.stiff, 0.5, 20, 4), held: comb.held ? 1 : 0 },
    drive: { fly: clamp(drive.fly, 0, 100, 55), error: clamp(drive.error, 0, 190, 0), weight: clamp(drive.weight, 0.2, 8, 2) },
    felt: clamp(s.felt, 0, 100, 5), board: clamp(s.board, 0, 100, 50), level: clamp(s.level, 0, 100, 66),
  };
}
function read(/** @type {any} */ o) {
  const s = at(o), core = cleanCore(s);
  /** @type {Record<string, any>} */ const saved = {};
  if (s.saved && typeof s.saved === 'object' && !Array.isArray(s.saved)) {
    for (const [k, v] of Object.entries(s.saved)) {
      if (!k || !v || typeof v !== 'object') continue;
      const id = String(k).slice(0, 32);
      saved[id] = { name: String(v.name || id).slice(0, 24), ...cleanCore(v) };
    }
  }
  const preset = START.some(p => p.id === s.preset) || Object.hasOwn(saved, s.preset) ? s.preset : 'lullaby';
  /** @type {any} */ const out = { preset, ...core };
  if (typeof s.name === 'string' && s.name.trim()) out.name = s.name.trim().slice(0, 24);
  if (Number.isInteger(s.roomSlot) && s.roomSlot >= 0) out.roomSlot = s.roomSlot;
  if (typeof s.roomKind === 'string' && CLOCKWORK.includes(s.roomKind)) out.roomKind = s.roomKind;
  if (s.transform && typeof s.transform === 'object' && root.S88Transforms) out.transform = root.S88Transforms.normalize(s.transform);
  if (Object.keys(saved).length) out.saved = saved;
  return out;
}

// ---------------------------------------------------------------- built-in mechanisms + all Room clockwork machines
const roomLabel = (/** @type {string} */ id, /** @type {string} */ fallback) => {
  const k = root.S88Tabletop?.kind?.(id);
  return (k && k.title) || fallback;
};
/** @type {{ id: string, group: 'mechanism' | 'room', name: string, make: () => any }[]} */
const START = [
  // ---- Mechanisms (11)
  { id: 'lullaby', group: 'mechanism', get name() { return msg('builder-start-lullaby'); }, make: () => ({ parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 41 }, { id: 3, kind: 'gear', teeth: 40, by: 2, at: 0 }, { id: 4, kind: 'box', teeth: 32, by: 3, at: 20, len: 32, notes: [{ s: 0, n: 48, l: 6, v: 95 }, { s: 0, n: 72, l: 2, v: 55 }, { s: 2, n: 76, l: 2, v: 38 }, { s: 4, n: 79, l: 2, v: 46 }, { s: 6, n: 84, l: 2, v: 40 }, { s: 8, n: 60, l: 4, v: 70 }, { s: 8, n: 79, l: 2, v: 36 }, { s: 10, n: 76, l: 2, v: 38 }, { s: 12, n: 86, l: 2, v: 50 }, { s: 14, n: 84, l: 2, v: 36 }, { s: 16, n: 55, l: 6, v: 90 }, { s: 16, n: 79, l: 2, v: 46 }, { s: 18, n: 76, l: 2, v: 36 }, { s: 20, n: 84, l: 2, v: 44 }, { s: 22, n: 79, l: 2, v: 36 }, { s: 24, n: 60, l: 4, v: 68 }, { s: 26, n: 76, l: 2, v: 40 }, { s: 28, n: 74, l: 2, v: 38 }, { s: 30, n: 72, l: 2, v: 34 }] }, { id: 5, kind: 'hammer', teeth: 24, by: 3, at: 87, what: 'bell', hz: 784, pad: 30, to: 75, len: 24, notes: [{ s: 4, v: 34 }, { s: 18, v: 50 }] }, { id: 6, kind: 'gear', teeth: 32, by: 4, at: 8 }, { id: 7, kind: 'bellows', teeth: 64, by: 6, at: 359, low: 48, voices: 3, to: 345, len: 64, notes: [{ s: 0, l: 26, v: 80 }, { s: 32, l: 26, v: 64 }] }], lock: 'CHORD', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 55, error: 0, weight: 2.6 }, felt: 5, board: 50, level: 62 }) },
  { id: 'tune', group: 'mechanism', get name() { return msg('builder-start-tune'); }, make: () => ({ parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 43 }, { id: 3, kind: 'box', teeth: 32, by: 2, at: 32, len: 32, notes: [{ s: 0, n: 48, l: 6, v: 60 }, { s: 0, n: 76, l: 2, v: 108 }, { s: 2, n: 64, l: 2, v: 40 }, { s: 4, n: 84, l: 2, v: 82 }, { s: 6, n: 67, l: 2, v: 40 }, { s: 8, n: 53, l: 6, v: 56 }, { s: 8, n: 81, l: 2, v: 95 }, { s: 10, n: 69, l: 2, v: 40 }, { s: 12, n: 72, l: 2, v: 60 }, { s: 14, n: 76, l: 2, v: 46 }, { s: 16, n: 55, l: 6, v: 60 }, { s: 16, n: 74, l: 2, v: 100 }, { s: 18, n: 65, l: 2, v: 40 }, { s: 20, n: 76, l: 2, v: 70 }, { s: 22, n: 71, l: 2, v: 40 }, { s: 24, n: 48, l: 6, v: 56 }, { s: 24, n: 72, l: 2, v: 95 }, { s: 26, n: 64, l: 2, v: 42 }, { s: 28, n: 69, l: 2, v: 64 }, { s: 30, n: 67, l: 2, v: 46 }] }, { id: 4, kind: 'gear', teeth: 40, by: 3, at: 15 }, { id: 5, kind: 'hammer', teeth: 16, by: 4, at: 34, what: 'tambourine', hz: 2600, pad: 40, to: 60, len: 16, notes: [{ s: 4, v: 44 }, { s: 8, v: 30 }, { s: 12, v: 52 }] }, { id: 6, kind: 'hammer', teeth: 12, by: 4, at: 322, what: 'block', hz: 700, pad: 40, to: 330, len: 12, notes: [{ s: 0, v: 34 }, { s: 6, v: 26 }] }], lock: 'SCALE', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 55, error: 0, weight: 2.2 }, felt: 5, board: 50, level: 54 }) },
  { id: 'three', group: 'mechanism', get name() { return msg('builder-start-three'); }, make: () => ({ parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 45 }, { id: 3, kind: 'box', teeth: 16, by: 2, at: 35, len: 16, notes: [{ s: 0, n: 48, l: 4, v: 112 }, { s: 4, n: 67, l: 2, v: 60 }, { s: 6, n: 72, l: 2, v: 40 }, { s: 8, n: 60, l: 4, v: 100 }, { s: 10, n: 67, l: 2, v: 44 }, { s: 12, n: 74, l: 2, v: 64 }, { s: 14, n: 72, l: 2, v: 40 }] }, { id: 4, kind: 'gear', teeth: 48, by: 3, at: 14 }, { id: 5, kind: 'hammer', teeth: 16, by: 4, at: 45, what: 'skin', hz: 62, pad: 20, to: 30, len: 16, notes: [{ s: 0, v: 95 }, { s: 8, v: 50 }] }, { id: 6, kind: 'hammer', teeth: 12, by: 4, at: 344, what: 'cowbell', hz: 640, pad: 30, to: 330, len: 12, notes: [{ s: 0, v: 60 }, { s: 4, v: 34 }, { s: 8, v: 42 }] }, { id: 7, kind: 'hammer', teeth: 24, by: 4, at: 299, what: 'ride', hz: 400, pad: 5, to: 330, len: 24, notes: [{ s: 0, v: 54 }, { s: 4, v: 34 }, { s: 8, v: 40 }, { s: 12, v: 54 }, { s: 16, v: 34 }, { s: 20, v: 40 }] }], lock: 'SCALE', comb: { gap: 0.04, stiff: 1.6, held: 0 }, drive: { fly: 55, error: 0, weight: 2.6 }, felt: 12, board: 50, level: 66 }) },
  { id: 'beat', group: 'mechanism', get name() { return msg('builder-start-beat'); }, make: () => ({ parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 42 }, { id: 3, kind: 'hammer', teeth: 16, by: 2, at: 76, what: 'skin', hz: 56, pad: 25, to: 60, len: 16, notes: [{ s: 0, v: 100 }, { s: 7, v: 46 }, { s: 10, v: 84 }] }, { id: 4, kind: 'gear', teeth: 48, by: 2, at: 6 }, { id: 5, kind: 'hammer', teeth: 16, by: 4, at: 62, what: 'snare', hz: 190, pad: 30, to: 15, len: 16, notes: [{ s: 4, v: 92 }, { s: 12, v: 96 }, { s: 15, v: 34 }] }, { id: 6, kind: 'gear', teeth: 32, by: 4, at: 345 }, { id: 7, kind: 'hammer', teeth: 16, by: 6, at: 65, what: 'hat', hz: 420, pad: 20, to: 60, len: 16, notes: [{ s: 0, v: 60 }, { s: 2, v: 34 }, { s: 4, v: 54 }, { s: 6, v: 34 }, { s: 8, v: 60 }, { s: 10, v: 34 }, { s: 12, v: 54 }] }, { id: 8, kind: 'hammer', teeth: 16, by: 6, at: 343, what: 'openhat', hz: 420, pad: 5, to: 345, len: 16, notes: [{ s: 14, v: 60 }] }, { id: 9, kind: 'gear', teeth: 40, by: 7, at: 29 }, { id: 10, kind: 'box', teeth: 16, by: 9, at: 350, len: 16, notes: [{ s: 0, n: 48, l: 3, v: 114 }, { s: 3, n: 51, l: 2, v: 62 }, { s: 6, n: 48, l: 2, v: 74 }, { s: 7, n: 58, l: 2, v: 40 }, { s: 10, n: 55, l: 3, v: 88 }, { s: 11, n: 60, l: 2, v: 40 }, { s: 13, n: 51, l: 2, v: 62 }, { s: 14, n: 53, l: 2, v: 74 }] }], lock: 'SCALE', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 20, error: 90, weight: 4 }, felt: 45, board: 50, level: 67 }) },
  { id: 'apart', group: 'mechanism', get name() { return msg('builder-start-apart'); }, make: () => ({ parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 40 }, { id: 3, kind: 'gear', teeth: 20, by: 2, at: 359 }, { id: 4, kind: 'gear', teeth: 15, by: 3, at: 45 }, { id: 5, kind: 'adder', teeth: 16, by: 3, at: 344, teeth2: 16, out: 16, chain: 4 }, { id: 6, kind: 'box', teeth: 16, by: 5, at: 48, len: 16, notes: [{ s: 0, n: 45, l: 4, v: 80 }, { s: 2, n: 62, l: 2, v: 48 }, { s: 4, n: 53, l: 2, v: 62 }, { s: 6, n: 65, l: 2, v: 40 }, { s: 8, n: 50, l: 4, v: 72 }, { s: 10, n: 64, l: 2, v: 46 }, { s: 12, n: 57, l: 2, v: 56 }, { s: 13, n: 67, l: 2, v: 40 }, { s: 14, n: 58, l: 2, v: 44 }] }, { id: 7, kind: 'gear', teeth: 48, by: 2, at: 78 }, { id: 8, kind: 'hammer', teeth: 32, by: 7, at: 1, what: 'tom', hz: 92, pad: 30, to: 30, len: 32, notes: [{ s: 0, v: 58 }, { s: 20, v: 36 }] }, { id: 9, kind: 'hammer', teeth: 16, by: 8, at: 319, what: 'block', hz: 620, pad: 20, to: 315, len: 16, notes: [{ s: 4, v: 34 }, { s: 12, v: 44 }] }], lock: 'SCALE', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 55, error: 0, weight: 2.4 }, felt: 4, board: 50, level: 40 }) },
  { id: 'five', group: 'mechanism', get name() { return msg('builder-start-five'); }, make: () => ({ parts: [{ id: 2, kind: 'gear', teeth: 20, by: 1, at: 39 }, { id: 3, kind: 'gear', teeth: 40, by: 2, at: 27 }, { id: 4, kind: 'box', teeth: 16, by: 3, at: 33, len: 16, notes: [{ s: 0, n: 48, l: 4, v: 60 }, { s: 2, n: 67, l: 2, v: 44 }, { s: 4, n: 69, l: 2, v: 38 }, { s: 6, n: 55, l: 3, v: 54 }, { s: 8, n: 68, l: 2, v: 42 }, { s: 10, n: 60, l: 3, v: 62 }, { s: 12, n: 71, l: 2, v: 40 }, { s: 14, n: 63, l: 2, v: 48 }] }, { id: 5, kind: 'hammer', teeth: 16, by: 3, at: 119, what: 'skin', hz: 60, pad: 30, to: 120, len: 16, notes: [{ s: 0, v: 60 }, { s: 10, v: 44 }] }, { id: 6, kind: 'gear', teeth: 28, by: 4, at: 15 }, { id: 7, kind: 'hammer', teeth: 10, by: 6, at: 12, what: 'cowbell', hz: 720, pad: 50, to: 0, len: 10, notes: [{ s: 0, v: 40 }, { s: 4, v: 24 }, { s: 6, v: 30 }] }, { id: 8, kind: 'hammer', teeth: 40, by: 6, at: 286, what: 'bell', hz: 880, pad: 40, to: 300, len: 40, notes: [{ s: 4, v: 34 }, { s: 20, v: 28 }, { s: 30, v: 34 }] }], lock: 'SCALE', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 55, error: 20, weight: 2.6 }, felt: 5, board: 50, level: 68 }) },
  { id: 'swing', group: 'mechanism', get name() { return msg('builder-start-swing'); }, make: () => ({ parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 45 }, { id: 3, kind: 'hammer', teeth: 16, by: 2, at: 61, what: 'skin', hz: 58, pad: 30, to: 60, len: 16, notes: [{ s: 0, v: 70 }, { s: 8, v: 60 }, { s: 14, v: 30 }] }, { id: 4, kind: 'gear', teeth: 32, by: 2, at: 357 }, { id: 5, kind: 'oval', teeth: 8, by: 4, at: 17, lean: 22, out: 8, when: 0.25, to: 30 }, { id: 6, kind: 'gear', teeth: 32, by: 5, at: 339 }, { id: 7, kind: 'hammer', teeth: 16, by: 6, at: 51, what: 'ride', hz: 430, pad: 5, to: 60, len: 16, notes: [{ s: 0, v: 70 }, { s: 4, v: 76 }, { s: 6, v: 44 }, { s: 8, v: 64 }, { s: 12, v: 78 }, { s: 14, v: 46 }] }, { id: 8, kind: 'hammer', teeth: 16, by: 6, at: 291, what: 'hat', hz: 420, pad: 20, to: 330, len: 16, notes: [{ s: 4, v: 74 }, { s: 12, v: 78 }] }, { id: 9, kind: 'gear', teeth: 32, by: 7, at: 17 }, { id: 10, kind: 'box', teeth: 32, by: 9, at: 355, len: 32, notes: [{ s: 0, n: 48, l: 4, v: 96 }, { s: 4, n: 52, l: 4, v: 82 }, { s: 8, n: 55, l: 4, v: 90 }, { s: 12, n: 57, l: 4, v: 82 }, { s: 16, n: 58, l: 4, v: 94 }, { s: 20, n: 57, l: 4, v: 80 }, { s: 24, n: 55, l: 4, v: 88 }, { s: 28, n: 52, l: 3, v: 78 }, { s: 30, n: 50, l: 2, v: 44 }] }], lock: 'SCALE', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 65, error: 0, weight: 4 }, felt: 35, board: 50, level: 58 }) },
  { id: 'fourth-bar', group: 'mechanism', get name() { return msg('builder-start-fourth-bar'); }, make: () => ({ parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 42 }, { id: 3, kind: 'hammer', teeth: 16, by: 2, at: 77, what: 'skin', hz: 58, pad: 20, to: 90, len: 16, notes: [{ s: 0, v: 104 }, { s: 6, v: 54 }, { s: 8, v: 96 }, { s: 11, v: 50 }] }, { id: 4, kind: 'gear', teeth: 48, by: 2, at: 7 }, { id: 5, kind: 'hammer', teeth: 16, by: 4, at: 66, what: 'snare', hz: 190, pad: 30, to: 75, len: 16, notes: [{ s: 4, v: 96 }, { s: 12, v: 100 }] }, { id: 6, kind: 'hammer', teeth: 16, by: 4, at: 330, what: 'hat', hz: 420, pad: 20, to: 345, len: 16, notes: [{ s: 0, v: 66 }, { s: 2, v: 42 }, { s: 4, v: 60 }, { s: 6, v: 42 }, { s: 8, v: 66 }, { s: 10, v: 42 }, { s: 12, v: 60 }, { s: 14, v: 42 }] }, { id: 7, kind: 'chain', teeth: 16, by: 4, at: 30, far: 50, out: 16, to: 0 }, { id: 8, kind: 'clutch', teeth: 16, by: 7, at: 346, of: 4, hold: 1, from: 3, out: 16 }, { id: 9, kind: 'gear', teeth: 32, by: 8, at: 342 }, { id: 10, kind: 'hammer', teeth: 16, by: 9, at: 71, what: 'tom', hz: 140, pad: 20, to: 90, len: 16, notes: [{ s: 8, v: 84 }, { s: 9, v: 60 }, { s: 10, v: 80 }, { s: 11, v: 60 }] }, { id: 11, kind: 'hammer', teeth: 16, by: 9, at: 323, what: 'tom', hz: 96, pad: 20, to: 330, len: 16, notes: [{ s: 12, v: 96 }, { s: 13, v: 64 }, { s: 14, v: 98 }, { s: 15, v: 80 }] }], lock: 'SCALE', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 55, error: 0, weight: 5 }, felt: 30, board: 50, level: 71 }) },
  { id: 'breath', group: 'mechanism', get name() { return msg('builder-start-breath'); }, make: () => ({ parts: [{ id: 2, kind: 'gear', teeth: 32, by: 1, at: 65 }, { id: 3, kind: 'gear', teeth: 64, by: 2, at: 0 }, { id: 4, kind: 'bellows', teeth: 64, by: 3, at: 351, low: 48, voices: 4, to: 285, len: 64, notes: [{ s: 0, l: 34, v: 112 }] }, { id: 5, kind: 'bellows', teeth: 64, by: 4, at: 11, low: 55, voices: 3, to: 330, len: 64, notes: [{ s: 32, l: 34, v: 76 }] }, { id: 6, kind: 'rod', teeth: 48, by: 4, at: 70, when: 0, to: 105 }, { id: 7, kind: 'gear', teeth: 16, by: 5, at: 64 }, { id: 8, kind: 'hammer', teeth: 40, by: 2, at: 81, what: 'bell', hz: 1046, pad: 20, to: 60, len: 40, notes: [{ s: 6, v: 26 }, { s: 22, v: 20 }, { s: 31, v: 30 }] }], lock: 'CHORD', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 70, error: 0, weight: 3 }, felt: 0, board: 50, level: 90 }) },
  { id: 'harp', group: 'mechanism', get name() { return msg('builder-start-harp'); }, make: () => ({ parts: [{ id: 2, kind: 'gear', teeth: 40, by: 1, at: 55 }, { id: 3, kind: 'cross', teeth: 8, by: 2, at: 48, slots: 4, out: 40, when: 0.04, to: 0 }, { id: 4, kind: 'box', teeth: 40, by: 3, at: 40, len: 32, notes: [{ s: 0, n: 48, l: 8, v: 45 }, { s: 1, n: 55, l: 8, v: 33 }, { s: 2, n: 60, l: 8, v: 36 }, { s: 3, n: 64, l: 8, v: 38 }, { s: 4, n: 67, l: 8, v: 40 }, { s: 5, n: 72, l: 8, v: 43 }, { s: 6, n: 76, l: 8, v: 47 }, { s: 8, n: 79, l: 8, v: 41 }, { s: 9, n: 76, l: 8, v: 35 }, { s: 10, n: 72, l: 8, v: 33 }, { s: 11, n: 67, l: 8, v: 32 }, { s: 12, n: 64, l: 8, v: 30 }, { s: 13, n: 60, l: 8, v: 32 }, { s: 16, n: 43, l: 8, v: 45 }, { s: 17, n: 50, l: 8, v: 32 }, { s: 18, n: 55, l: 8, v: 35 }, { s: 19, n: 62, l: 8, v: 37 }, { s: 20, n: 67, l: 8, v: 39 }, { s: 21, n: 71, l: 8, v: 42 }, { s: 22, n: 79, l: 8, v: 48 }, { s: 25, n: 84, l: 8, v: 43 }, { s: 27, n: 79, l: 8, v: 36 }, { s: 30, n: 76, l: 8, v: 40 }] }, { id: 5, kind: 'hammer', teeth: 16, by: 2, at: 95, what: 'skin', hz: 56, pad: 25, to: 75, len: 16, notes: [{ s: 0, v: 86 }, { s: 7, v: 40 }, { s: 8, v: 70 }] }, { id: 6, kind: 'gear', teeth: 32, by: 2, at: 346 }, { id: 7, kind: 'bellows', teeth: 32, by: 6, at: 354, low: 48, voices: 3, to: 75, len: 32, notes: [{ s: 0, l: 30, v: 34 }] }, { id: 8, kind: 'hammer', teeth: 16, by: 7, at: 317, what: 'block', hz: 880, pad: 30, to: 30, len: 16, notes: [{ s: 4, v: 52 }, { s: 11, v: 36 }, { s: 12, v: 58 }] }, { id: 9, kind: 'hammer', teeth: 16, by: 6, at: 268, what: 'hat', hz: 420, pad: 20, to: 345, len: 16, notes: [{ s: 2, v: 44 }, { s: 6, v: 54 }, { s: 10, v: 44 }, { s: 14, v: 58 }] }], lock: 'CHORD', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 65, error: 0, weight: 4 }, felt: 0, board: 50, level: 51 }) },
  { id: 'empty', group: 'mechanism', get name() { return msg('builder-start-empty'); }, make: () => ({ parts: [], lock: 'OFF', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 55, error: 0, weight: 2 }, felt: 5, board: 50, level: 66 }) },

  // ---- Room clockwork machines (18): every clockwork machine of the Room as an editable list of joined parts
  { id: 'pegwheel', group: 'room', get name() { return roomLabel('pegwheel', 'Peg wheel'); }, make: () => ({ roomKind: 'pegwheel', parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 45 }, { id: 3, kind: 'hammer', teeth: 16, by: 2, at: 40, what: 'skin', hz: 62, pad: 20, to: 45, len: 16, notes: [{ s: 0, v: 104 }, { s: 4, v: 76 }, { s: 8, v: 96 }, { s: 12, v: 82 }] }], lock: 'OFF', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 55, error: 0, weight: 2.2 }, felt: 10, board: 55, level: 74 }) },
  { id: 'comb', group: 'room', get name() { return roomLabel('comb', 'Music box'); }, make: () => ({ roomKind: 'comb', parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 45 }, { id: 3, kind: 'box', teeth: 16, by: 2, at: 30, len: 16, low: 60, notes: [{ s: 0, n: 60, l: 2, v: 84 }, { s: 2, n: 64, l: 2, v: 76 }, { s: 4, n: 67, l: 2, v: 88 }, { s: 6, n: 64, l: 2, v: 74 }, { s: 8, n: 72, l: 2, v: 96 }, { s: 10, n: 67, l: 2, v: 80 }, { s: 12, n: 62, l: 2, v: 72 }, { s: 14, n: 64, l: 2, v: 78 }] }], lock: 'SCALE', comb: { gap: 0.03, stiff: 5, held: 0 }, drive: { fly: 60, error: 0, weight: 2.2 }, felt: 8, board: 60, level: 72 }) },
  { id: 'geneva', group: 'room', get name() { return roomLabel('geneva', 'Geneva wheel'); }, make: () => ({ roomKind: 'geneva', parts: [{ id: 2, kind: 'gear', teeth: 40, by: 1, at: 55 }, { id: 3, kind: 'cross', teeth: 8, by: 2, at: 48, slots: 6, out: 40, when: 0.04, to: 0 }, { id: 4, kind: 'box', teeth: 40, by: 3, at: 40, len: 24, low: 48, notes: [{ s: 0, n: 48, l: 4, v: 96 }, { s: 4, n: 55, l: 4, v: 86 }, { s: 8, n: 57, l: 4, v: 92 }, { s: 12, n: 53, l: 4, v: 84 }, { s: 16, n: 48, l: 4, v: 96 }, { s: 20, n: 55, l: 4, v: 88 }] }, { id: 5, kind: 'hammer', teeth: 16, by: 2, at: 105, what: 'block', hz: 520, pad: 25, to: 90, len: 16, notes: [{ s: 0, v: 86 }, { s: 6, v: 64 }, { s: 10, v: 74 }] }], lock: 'SCALE', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 55, error: 0, weight: 2.8 }, felt: 15, board: 55, level: 76 }) },
  { id: 'marbles', group: 'room', get name() { return roomLabel('marbles', 'Marble run'); }, make: () => ({ roomKind: 'marbles', parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 45 }, { id: 3, kind: 'box', teeth: 16, by: 2, at: 30, len: 16, low: 60, notes: [{ s: 0, n: 79, l: 1, v: 98 }, { s: 1, n: 76, l: 1, v: 88 }, { s: 2, n: 72, l: 1, v: 80 }, { s: 3, n: 67, l: 1, v: 74 }, { s: 6, n: 74, l: 1, v: 88 }, { s: 7, n: 71, l: 1, v: 78 }, { s: 8, n: 67, l: 1, v: 72 }, { s: 10, n: 76, l: 1, v: 92 }, { s: 11, n: 72, l: 1, v: 82 }, { s: 12, n: 69, l: 1, v: 74 }] }, { id: 4, kind: 'gear', teeth: 32, by: 3, at: 15 }, { id: 5, kind: 'hammer', teeth: 16, by: 4, at: 30, what: 'bell', hz: 880, pad: 20, to: 30, len: 16, notes: [{ s: 0, v: 64 }, { s: 6, v: 56 }, { s: 10, v: 60 }] }], lock: 'SCALE', comb: { gap: 0.03, stiff: 6, held: 0 }, drive: { fly: 55, error: 0, weight: 2.6 }, felt: 10, board: 60, level: 74 }) },
  { id: 'mallets', group: 'room', get name() { return roomLabel('mallets', 'Mallet wheel'); }, make: () => ({ roomKind: 'mallets', parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 45 }, { id: 3, kind: 'box', teeth: 16, by: 2, at: 30, len: 16, low: 48, notes: [{ s: 0, n: 55, l: 2, v: 98 }, { s: 3, n: 60, l: 2, v: 82 }, { s: 6, n: 64, l: 2, v: 88 }, { s: 8, n: 67, l: 2, v: 94 }, { s: 11, n: 64, l: 2, v: 80 }, { s: 14, n: 60, l: 2, v: 84 }] }, { id: 4, kind: 'gear', teeth: 40, by: 3, at: 14 }, { id: 5, kind: 'hammer', teeth: 16, by: 4, at: 35, what: 'block', hz: 440, pad: 35, to: 45, len: 16, notes: [{ s: 0, v: 78 }, { s: 8, v: 70 }] }], lock: 'SCALE', comb: { gap: 0.04, stiff: 5, held: 0 }, drive: { fly: 55, error: 0, weight: 2.4 }, felt: 35, board: 65, level: 74 }) },
  { id: 'cam', group: 'room', get name() { return roomLabel('cam', 'Cam'); }, make: () => ({ roomKind: 'cam', parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 45 }, { id: 3, kind: 'gear', teeth: 32, by: 2, at: 357 }, { id: 4, kind: 'oval', teeth: 8, by: 3, at: 17, lean: 28, out: 8, when: 0, to: 30 }, { id: 5, kind: 'gear', teeth: 32, by: 4, at: 339 }, { id: 6, kind: 'rod', teeth: 16, by: 5, at: 291, when: 0, to: 330 }, { id: 7, kind: 'hammer', teeth: 16, by: 5, at: 51, what: 'block', hz: 540, pad: 30, to: 60, len: 16, notes: [{ s: 0, v: 84 }, { s: 8, v: 64 }] }], lock: 'OFF', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 50, error: 0, weight: 2.4 }, felt: 10, board: 50, level: 72 }) },
  { id: 'singwheel', group: 'room', get name() { return roomLabel('singwheel', 'Singing wheel'); }, make: () => ({ roomKind: 'singwheel', parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 50 }, { id: 3, kind: 'gear', teeth: 48, by: 2, at: 15 }, { id: 4, kind: 'bellows', teeth: 32, by: 3, at: 355, low: 52, voices: 3, to: 330, len: 32, notes: [{ s: 0, l: 28, v: 92 }] }, { id: 5, kind: 'hammer', teeth: 24, by: 3, at: 75, what: 'bell', hz: 659, pad: 15, to: 60, len: 24, notes: [{ s: 0, v: 46 }, { s: 12, v: 38 }] }], lock: 'CHORD', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 75, error: 0, weight: 2.8 }, felt: 5, board: 60, level: 80 }) },
  { id: 'pendulum', group: 'room', get name() { return roomLabel('pendulum', 'Pendulum'); }, make: () => ({ roomKind: 'pendulum', parts: [{ id: 2, kind: 'gear', teeth: 32, by: 1, at: 55 }, { id: 3, kind: 'hammer', teeth: 16, by: 2, at: 10, what: 'bell', hz: 523, pad: 15, to: 0, len: 16, notes: [{ s: 0, v: 88 }] }, { id: 4, kind: 'hammer', teeth: 16, by: 2, at: 95, what: 'bell', hz: 659, pad: 15, to: 75, len: 16, notes: [{ s: 8, v: 80 }] }], lock: 'OFF', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 85, error: 25, weight: 2.4 }, felt: 5, board: 50, level: 74 }) },
  { id: 'quills', group: 'room', get name() { return roomLabel('quills', 'Quills'); }, make: () => ({ roomKind: 'quills', parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 45 }, { id: 3, kind: 'box', teeth: 24, by: 2, at: 30, len: 24, low: 55, notes: [{ s: 0, n: 60, l: 4, v: 90 }, { s: 4, n: 64, l: 4, v: 84 }, { s: 8, n: 67, l: 4, v: 88 }, { s: 12, n: 72, l: 4, v: 92 }, { s: 16, n: 67, l: 4, v: 82 }, { s: 20, n: 64, l: 4, v: 78 }] }], lock: 'CHORD', comb: { gap: 0.03, stiff: 8, held: 1 }, drive: { fly: 60, error: 0, weight: 2.4 }, felt: 2, board: 65, level: 74 }) },
  { id: 'mainspring', group: 'room', get name() { return roomLabel('mainspring', 'Mainspring'); }, make: () => ({ roomKind: 'mainspring', parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 45 }, { id: 3, kind: 'gear', teeth: 32, by: 2, at: 15 }, { id: 4, kind: 'hammer', teeth: 16, by: 3, at: 30, what: 'block', hz: 920, pad: 45, to: 15, len: 16, notes: [{ s: 0, v: 74 }, { s: 4, v: 58 }, { s: 8, v: 68 }, { s: 12, v: 56 }] }, { id: 5, kind: 'rod', teeth: 32, by: 3, at: 105, when: 0, to: 90 }], lock: 'OFF', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 65, error: 0, weight: 3.6 }, felt: 10, board: 50, level: 68 }) },
  { id: 'cog', group: 'room', get name() { return roomLabel('cog', 'Cog'); }, make: () => ({ roomKind: 'cog', parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 45 }, { id: 3, kind: 'gear', teeth: 16, by: 2, at: 20 }], lock: 'OFF', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 55, error: 0, weight: 2 }, felt: 5, board: 50, level: 66 }) },
  { id: 'flywheel', group: 'room', get name() { return roomLabel('flywheel', 'Flywheel'); }, make: () => ({ roomKind: 'flywheel', parts: [{ id: 2, kind: 'gear', teeth: 32, by: 1, at: 55 }, { id: 3, kind: 'gear', teeth: 48, by: 2, at: 10 }, { id: 4, kind: 'hammer', teeth: 16, by: 3, at: 25, what: 'skin', hz: 70, pad: 25, to: 15, len: 16, notes: [{ s: 0, v: 86 }, { s: 8, v: 72 }] }], lock: 'OFF', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 95, error: 0, weight: 3.2 }, felt: 10, board: 50, level: 70 }) },
  { id: 'stepgears', group: 'room', get name() { return roomLabel('stepgears', 'Step gears'); }, make: () => ({ roomKind: 'stepgears', parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 40 }, { id: 3, kind: 'gear', teeth: 20, by: 2, at: 359 }, { id: 4, kind: 'gear', teeth: 15, by: 3, at: 45 }, { id: 5, kind: 'adder', teeth: 16, by: 3, at: 344, teeth2: 16, out: 16, chain: 4 }, { id: 6, kind: 'hammer', teeth: 16, by: 5, at: 48, what: 'cowbell', hz: 680, pad: 25, to: 45, len: 16, notes: [{ s: 0, v: 82 }, { s: 6, v: 64 }, { s: 12, v: 72 }] }], lock: 'OFF', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 55, error: 0, weight: 2.8 }, felt: 10, board: 50, level: 72 }) },
  { id: 'needleplate', group: 'room', get name() { return roomLabel('needleplate', 'Needle plate'); }, make: () => ({ roomKind: 'needleplate', parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 43 }, { id: 3, kind: 'box', teeth: 16, by: 2, at: 32, len: 16, low: 60, notes: [{ s: 0, n: 72, l: 1, v: 72 }, { s: 3, n: 74, l: 1, v: 66 }, { s: 5, n: 79, l: 1, v: 78 }, { s: 8, n: 76, l: 1, v: 70 }, { s: 11, n: 81, l: 1, v: 74 }, { s: 14, n: 79, l: 1, v: 68 }] }, { id: 4, kind: 'gear', teeth: 40, by: 3, at: 15 }, { id: 5, kind: 'hammer', teeth: 12, by: 4, at: 322, what: 'hat', hz: 520, pad: 25, to: 330, len: 12, notes: [{ s: 0, v: 58 }, { s: 4, v: 44 }, { s: 8, v: 52 }] }], lock: 'SCALE', comb: { gap: 0.02, stiff: 7, held: 1 }, drive: { fly: 55, error: 0, weight: 2.5 }, felt: 20, board: 50, level: 72 }) },
  { id: 'tuner', group: 'room', get name() { return roomLabel('tuner', 'Tuner'); }, make: () => ({ roomKind: 'tuner', parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 50 }, { id: 3, kind: 'clutch', teeth: 16, by: 2, at: 15, of: 2, hold: 1, from: 0, out: 16 }, { id: 4, kind: 'rod', teeth: 32, by: 3, at: 20, when: 0, to: 30 }], lock: 'OFF', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 60, error: 0, weight: 2.4 }, felt: 5, board: 50, level: 66 }) },
  { id: 'anvil', group: 'room', get name() { return roomLabel('anvil', 'Anvil'); }, make: () => ({ roomKind: 'anvil', parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 45 }, { id: 3, kind: 'clutch', teeth: 16, by: 2, at: 15, of: 4, hold: 1, from: 0, out: 16 }, { id: 4, kind: 'hammer', teeth: 16, by: 3, at: 20, what: 'bell', hz: 220, pad: 10, spring: 140, to: 15, len: 16, notes: [{ s: 0, v: 120 }] }], lock: 'OFF', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 65, error: 0, weight: 4.2 }, felt: 5, board: 55, level: 78 }) },
  { id: 'axe', group: 'room', get name() { return roomLabel('axe', 'Axe'); }, make: () => ({ roomKind: 'axe', parts: [{ id: 2, kind: 'gear', teeth: 40, by: 1, at: 55 }, { id: 3, kind: 'cross', teeth: 8, by: 2, at: 48, slots: 4, out: 40, when: 0.04, to: 0 }, { id: 4, kind: 'hammer', teeth: 16, by: 3, at: 35, what: 'block', hz: 320, pad: 20, spring: 135, to: 30, len: 16, notes: [{ s: 0, v: 112 }, { s: 8, v: 92 }] }], lock: 'OFF', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 50, error: 0, weight: 3.4 }, felt: 10, board: 50, level: 76 }) },
  { id: 'boot', group: 'room', get name() { return roomLabel('boot', 'Boot'); }, make: () => ({ roomKind: 'boot', parts: [{ id: 2, kind: 'gear', teeth: 24, by: 1, at: 45 }, { id: 3, kind: 'hammer', teeth: 16, by: 2, at: 25, what: 'skin', hz: 54, pad: 20, spring: 135, to: 15, len: 16, notes: [{ s: 0, v: 116 }, { s: 8, v: 104 }] }, { id: 4, kind: 'hammer', teeth: 16, by: 2, at: 100, what: 'snare', hz: 185, pad: 28, to: 75, len: 16, notes: [{ s: 4, v: 96 }, { s: 12, v: 100 }] }], lock: 'OFF', comb: { gap: 0.04, stiff: 4, held: 0 }, drive: { fly: 45, error: 0, weight: 3.4 }, felt: 15, board: 55, level: 78 }) },
];
// </spl>

const start = (/** @type {string} */ id, /** @type {Record<string, any> | undefined} */ saved = undefined) => {
  if (saved && Object.hasOwn(saved, id)) return read({ ...Store.clone(saved[id]), preset: id, saved });
  const k = START.find(p => p.id === id) || START[0];
  return read({ ...k.make(), preset: k.id, name: k.name, ...(saved ? { saved } : {}) });
};
const find = (/** @type {any} */ s, /** @type {number} */ id) => s.parts.find((/** @type {any} */ p) => p.id === id);
const boxOf = (/** @type {any} */ s) => s.parts.find((/** @type {any} */ p) => p.kind === 'box');
const LIKE = /** @type {Record<string, RegExp>} */ ({ skin: /KICK|^BD|BASS DR|BOOM/, snare: /SNARE|^SD|CLAP/, tom: /TOM|CONGA|BONGO|FRAME/, hat: /(?<!OPEN )(HAT|HH)(?! OPEN)/, openhat: /OPEN|^OH/,
  crash: /CRASH|CYM|GONG/, ride: /RIDE|CYM/, cowbell: /COW|AGOGO/, block: /BLOCK|CLAVE|RIM/, bell: /BELL|AGOGO/, tambourine: /TAMB|SHAK/ });
const padFor = (/** @type {any[]} */ kit, /** @type {string} */ what) => Math.max(0, (kit || []).findIndex(q => LIKE[what]?.test(String(q?.name || '').toUpperCase())));
const changed = (/** @type {any} */ p) => p.kind === 'box' && (p.len !== p.cameLen || !Store.same(p.notes, p.came));
const plates = new WeakMap(), plate = (/** @type {any} */ s) => { if (!plates.has(s.parts)) plates.set(s.parts, Plate.plate(s)); return plates.get(s.parts); };

/** map Room pegwheel STRIKES dial (0..100) to Machine Builder hammer sound */
const PEGWHEEL_SOUNDS = ['skin', 'snare', 'block', 'hat', 'openhat', 'tom', 'block', 'cowbell', 'bell', 'bell', 'tambourine', 'tambourine', 'skin'];
/** build a live Machine Builder state from a Room clockwork thing (preserving its current dials & pins)
 * @param {any} thing @param {any} [song] */
function fromRoom(thing, song = M().song) {
  if (!thing || !CLOCKWORK.includes(thing.kind)) return null;
  const T = root.S88Tabletop, k = T && T.kind(thing.kind);
  const s = start(thing.kind);
  s.roomSlot = thing.slot;
  s.roomKind = thing.kind;
  s.name = (k && k.title) || thing.kind;
  const dialVal = (/** @type {string} */ id) => {
    if (!T || !k) return null;
    const d = T.dial(k, id);
    return d ? T.meant(d, T.value(thing, id)) : null;
  };
  const cnt = dialVal('COUNT');
  const steps = cnt != null ? whole(cnt, 8, 64, 16) : null;
  const pins = Array.isArray(thing.pins) ? thing.pins : null;
  if (thing.kind === 'pegwheel') {
    const h = s.parts.find((/** @type {any} */ p) => p.kind === 'hammer');
    if (h) {
      if (steps) { h.teeth = whole(steps, 8, 48, 16); h.len = h.teeth; }
      const stIdx = dialVal('STRIKES');
      if (stIdx != null) {
        const what = PEGWHEEL_SOUNDS[Math.max(0, Math.min(PEGWHEEL_SOUNDS.length - 1, Math.round(stIdx)))] || 'skin';
        h.what = what; h.hz = SOUNDS[what][0]; h.pad = SOUNDS[what][1];
      }
      if (pins) h.notes = turnOf(pins.map(([at_, hi]) => ({ s: Math.round(at_), v: Math.max(12, Math.min(127, Math.round(hi * 1.27))) })), h.len, 'hammer');
    }
    const lv = dialVal('LEVEL'); if (lv != null) s.level = clamp(lv, 0, 100, s.level);
  } else if (thing.kind === 'comb' || thing.kind === 'mallets' || thing.kind === 'marbles') {
    const bx = boxOf(s);
    if (bx) {
      if (steps) { bx.teeth = whole(steps, 8, 48, 16); bx.len = bx.teeth; }
      const oct = dialVal('OCTAVE');
      const low = oct != null ? whole(12 * (Math.round(oct) + 1), 24, 72, bx.low) : bx.low;
      bx.low = low;
      const scale = M().scaleSteps?.(song?.scale) || [0, 2, 4, 5, 7, 9, 11];
      const rootKey = (song?.key || 0) % 12;
      if (pins) {
        bx.notes = turnOf(pins.map(([at_, hi]) => {
          const deg = Math.floor(clamp(hi, 0, 100, 50) / 100 * 14);
          const n = low + rootKey + Math.floor(deg / scale.length) * 12 + scale[deg % scale.length];
          return { s: Math.round(at_), n: whole(n, 24, 108, 60), l: 2, v: 90 };
        }), bx.len, 'box');
        bx.came = Store.clone(bx.notes); bx.cameLen = bx.len;
      }
    }
    const lv = dialVal('LEVEL'); if (lv != null) s.level = clamp(lv, 0, 100, s.level);
  } else if (thing.kind === 'geneva') {
    const box = boxOf(s);
    if (box) box.notes = box.came = [];
    const h = s.parts.find((/** @type {any} */ p) => p.kind === 'hammer');
    if (h && pins) {
      if (steps) { h.teeth = whole(steps, 8, 48, 16); h.len = h.teeth; }
      h.notes = turnOf(pins.map(([at_, hi]) => ({ s: Math.round(at_), v: Math.max(20, Math.min(127, Math.round(hi * 1.27))) })), h.len, 'hammer');
    }
  }
  return read(s);
}

// ---------------------------------------------------------------- on a track, the box's notes are the track's first pattern
const sheet = (/** @type {any} */ tr) => tr && tr.patterns && tr.patterns[0] || null;
const from = (/** @type {any} */ s, /** @type {any} */ tr) => {
  const p = sheet(tr), box = p && boxOf(s);
  if (box) { box.len = whole(p.len, 1, SHEET, 16); box.notes = turnOf(p.notes, box.len, 'box'); }
  return s;
};
const mounts = (/** @type {any} */ o, /** @type {any} */ tr, /** @type {number} */ t) => {
  const O = root.S88Ops, s = read(Store.clone(o)), p = sheet(tr), box = p && boxOf(s), ops = /** @type {any[]} */ ([]);
  for (const q of s.parts) if (q.voice === t) delete q.voice;
  if (!box) return { state: s, ops };
  if (tr.host?.id === ID) return {state:s, ops:into(s,tr,t,'put')};
  if (p.notes.length && (tr.host || {}).id !== ID) { from(s, tr); box.came = Store.clone(box.notes); box.cameLen = box.len; }
  else ops.push(O.set(['tracks', t, 'patterns', 0, 'notes'], box.notes.map((/** @type {any} */ n) => M().note(n))), O.set(['tracks', t, 'patterns', 0, 'len'], box.len));
  return { state: s, ops };
};
const WHOLE = ['use', 'put', 'bare', 'back'];
const into = (/** @type {any} */ s, /** @type {any} */ tr, /** @type {number} */ t, act = '') => {
  const O = root.S88Ops, p = sheet(tr), box = p && boxOf(s);
  if (!box) return [];
  const had = /** @type {[any, any][]} */ ([]), len = whole(p.len, 1, SHEET, 16), ops = [];
  const was = turnOf(p.notes, len, 'box', (x, n) => had.push([x, n]));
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
  if (len !== box.len) {
    ops.push(...root.S88Edits.resizePattern(tr,t,0,box.len));
  }
  return ops;
};

// ---------------------------------------------------------------- its settings
const percent = (/** @type {number} */ v) => Math.round(v) + '%';
const swing = (/** @type {number} */ d) => 50 + 100 * Math.asin(Math.min(1, d / 270)) / Math.PI;
/** @type {Record<string, any>} */
const SET = {};
const dial = (/** @type {string} */ id, /** @type {(string | number)[]} */ path, /** @type {string} */ name, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {number} */ step, /** @type {number} */ def, /** @type {(v: number) => string} */ show, more = {}) => ({ id, path, lo, hi, step, def, show, get name() { return msg(name); }, get about() { return msg(name + '-about'); }, ...more });
const onoff = (/** @type {number} */ v) => msg(v ? 'builder-on' : 'builder-off'), count = (/** @type {number} */ v) => String(Math.round(v));
for (const x of [
  dial('drive.weight', ['drive', 'weight'], 'builder-weight', 0.2, 8, 0.05, 2, v => msg('builder-kg', { value: v.toFixed(2) })),
  dial('drive.fly', ['drive', 'fly'], 'builder-fly', 0, 100, 1, 55, percent),
  dial('drive.error', ['drive', 'error'], 'builder-error', 0, 190, 1, 0, v => msg('builder-error-is', { degrees: Math.round(v), swing: swing(v).toFixed(0) })),
  dial('comb.gap', ['comb', 'gap'], 'builder-gap', 0, 0.3, 0.005, 0.04, v => msg('builder-mm', { value: v.toFixed(2) })),
  dial('comb.stiff', ['comb', 'stiff'], 'builder-stiff', 0.5, 20, 0.1, 4, v => (v < 10 ? v.toFixed(1) : String(Math.round(v)))),
  dial('comb.held', ['comb', 'held'], 'builder-held', 0, 1, 1, 0, onoff, { int: true }),
  dial('felt', ['felt'], 'builder-felt', 0, 100, 1, 5, percent), dial('board', ['board'], 'builder-board', 0, 100, 1, 50, percent), dial('level', ['level'], 'builder-level', 0, 100, 1, 66, percent),
]) SET[x.id] = x;
SET.lock = { id: 'lock', path: ['lock'], names: LOCKS, def: 'OFF', show: (/** @type {any} */ v) => lockName(v), get name() { return msg('builder-lock'); }, get about() { return msg('builder-lock-about'); } };
const lockName = (/** @type {string} */ v) => msg({ OFF: 'lock-semi', SCALE: 'builder-lock-scale', CHORD: 'lock-chord' }[/** @type {'OFF'} */ (v)]);
const angle = (/** @type {number} */ v) => Math.round(v * 360) + '\u00b0', hertz = (/** @type {number} */ v) => msg('builder-hz', { value: Math.round(v) });
const INT = { int: true }, OUT = ['out', 'builder-out', 8, 40, 1, 16, count, INT],
  LEN = ['len', 'builder-len', 1, LONGEST, 1, 16, count, INT], key = (/** @type {number} */ v) => noteName(v);
/** @type {Record<string, any[]>} */
const OWN = {
  gear: [['teeth', 'builder-teeth', 8, 64, 1, 16, count, INT]],
  box: [['len', 'builder-len', 1, SHEET, 1, 16, count, INT], ['low', 'builder-low', 24, 72, 1, 48, key, INT]],
  hammer: [LEN, ['hz', 'builder-skin', 42, 4000, 1, 62, hertz, { log: true }], ['pad', 'builder-pad', 0, 100, 1, 20, percent], ['spring', 'builder-spring', 0, 150, 1, 100, percent], ['note', 'builder-note', 12, 127, 1, 48, key, INT]],
  bellows: [LEN, ['low', 'builder-bottom', 24, 84, 1, 48, key, INT], ['voices', 'builder-voices', 1, 4, 1, 3, count, INT]],
  rod: [['when', 'builder-rod-when', 0, 1, 0.0625, 0, angle]],
  cross: [['slots', 'builder-slots', 3, 8, 1, 4, count, INT], OUT, ['when', 'builder-when', 0, 1, 0.0625, 0.9375, angle]],
  oval: [['lean', 'builder-lean', 0, 50, 1, 20, percent], ['when', 'builder-oval-when', 0, 1, 0.0625, 0, angle], OUT],
  clutch: [['of', 'builder-of', 2, 16, 1, 4, count, INT], ['hold', 'builder-hold', 1, 15, 1, 1, count, INT], ['from', 'builder-from', 0, 15, 1, 3, (/** @type {number} */ v) => String(Math.round(v) + 1), INT], ['grip', 'builder-grip', 5, 100, 1, 50, percent], OUT],
  chain: [['far', 'builder-far', 14, 240, 1, 40, (/** @type {number} */ v) => msg('builder-mm', { value: v.toFixed(0) })], OUT],
  adder: [['teeth2', 'builder-teeth2', 8, 40, 1, 16, count, INT], OUT],
};
const SHAPE = /^g(\d+)\.(teeth2?|out|slots|lean|far)$/;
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
const inWay = (/** @type {any} */ s, /** @type {number} */ id) => { const c = Plate.room(s, id); return !c ? '' : msg(c.by === -3 ? 'builder-why-fast' : c.by === -2 ? 'builder-why-arbors' : c.by === -1 ? 'builder-why-edge' : 'builder-why-room'); };
const kindOf = (/** @type {any} */ s, /** @type {any} */ a, /** @type {(p: any) => boolean} */ is) => { const p = find(s, a.part); return p && is(p) ? p : null; };
const odd = (/** @type {any} */ a) => [a.at, a.x, a.y, a.to, a.far, a.step, a.v, a.l].some(v => v != null && !Number.isFinite(v));
const where = (/** @type {any} */ a) => (a.on != null ? { on: a.on } : a.by != null ? { by: a.by, at: a.at || 0 } : { x: a.x ?? Plate.W / 2, y: a.y ?? Plate.H / 2 });
const CHORD = [[0, 60, 95], [4, 67, 57], [8, 72, 76], [12, 76, 54]].map(([s, n, v]) => ({ s, n, l: 2, v }));
/** @type {Record<string, any>} */
const NEW = {
  gear: { teeth: 24 }, box: { notes: CHORD }, hammer: { notes: [{ s: 0, v: 95 }, { s: 8, v: 70 }] }, bellows: { notes: [{ s: 0, l: 12, v: 90 }] },
  adder: { chain: 1 }, chain: { teeth: 16, far: 40 },
};
const fresh = (/** @type {string} */ kind, /** @type {number} */ id, /** @type {any} */ more = {}) => {
  const given = Object.fromEntries(Object.entries(more).filter(([, v]) => v != null));
  return part({ kind, teeth: 16, ...NEW[kind], ...given }, id);
};
const slug = (/** @type {string} */ name) => String(name || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 28) || 'machine';
/** @type {Record<string, (s: any, a: any, env?: any, l?: any) => any>} */
const acts = {
  use: (s, a) => {
    const hasSaved = s.saved && Object.hasOwn(s.saved, a.value);
    if (!hasSaved && !START.some(x => x.id === a.value)) return msg('builder-why-no-start', { name: String(a.value) });
    const saved = s.saved ? Store.clone(s.saved) : undefined;
    const to = start(a.value, saved), was = start(s.preset, saved).level || 66;
    delete s.roomSlot; delete s.roomKind; delete s.name;
    Object.assign(s, to, { level: whole(to.level * s.level / was, 0, 100, to.level) });
  },
  save: (s, a) => {
    const name = String(a.name || s.name || '').trim().slice(0, 24);
    if (!name) return msg('builder-why-name');
    const id = String(a.id || slug(name)).slice(0, 32);
    if (!s.saved) s.saved = {};
    s.saved[id] = { name, ...cleanCore(Store.clone(s)) };
    s.preset = id;
    s.name = name;
  },
  add: (s, a) => {
    if (!KINDS.includes(a.kind)) return msg('builder-why-kind');
    if (odd(a)) return msg('builder-why-number');
    if (s.parts.length >= Plate.LIMIT.parts) return msg('builder-why-parts', { most: Plate.LIMIT.parts });
    const most = Plate.LIMIT[a.kind];
    if (most && s.parts.filter((/** @type {any} */ p) => p.kind === a.kind).length >= most) return msg('builder-why-most', { most });
    if (a.by != null && a.by !== 1 && !find(s, a.by) || a.on != null && !find(s, a.on)) return msg('builder-why-no-part');
    s.parts.push(fresh(a.kind, s.next, { teeth: a.teeth, to: a.to, far: a.far, what: a.what, ...where(a) }));
    if (a.mesh) s.parts = Plate.joined(s).parts;
    return inWay(s, s.next++) || undefined;
  },
  place: (s, a) => {
    const p = find(s, a.part), up = a.on ?? a.by;
    if (!p) return msg('builder-why-no-part');
    if (odd(a)) return msg('builder-why-number');
    if (up != null && (up !== 1 && !find(s, up) || a.on === 1)) return msg('builder-why-no-part');
    if (a.mesh) s.parts = Plate.lifted(s, p.id).parts;
    if (up != null && Plate.under(s, p.id).includes(up)) return msg('builder-why-round');
    const side = { ...(a.to != null ? { to: a.to } : {}), ...(a.far != null ? { far: a.far } : {}) };
    const stays = up == null && a.x == null && a.y == null;
    if (!stays) for (const k of ['by', 'on', 'at', 'x', 'y']) delete p[k];
    Object.assign(p, part({ ...p, ...(stays ? {} : where(a)), ...side }, p.id));
    if (a.mesh) s.parts = Plate.joined(s).parts;
    return inWay(s, p.id) || undefined;
  },
  take: (s, a) => {
    const p = find(s, a.part), P = plate(s);
    if (!p) return msg('builder-why-no-part');
    for (const q of s.parts) {
      if (q.by === p.id || q.on === p.id) { const v = P.parts.get(q.id); delete q.by; delete q.on; delete q.at; q.x = round(v.x, 100); q.y = round(v.y, 100); }
      if (q.chain === p.id) delete q.chain;
    }
    s.parts.splice(s.parts.indexOf(p), 1);
  },
  chain: (s, a) => {
    const p = kindOf(s, a, q => q.kind === 'adder');
    if (!p) return msg('builder-why-no-part');
    if (a.from == null) { delete p.chain; return; }
    if (a.from !== 1 && !find(s, a.from)) return msg('builder-why-no-part');
    if (Plate.under(s, p.id).includes(a.from)) return msg('builder-why-round');
    p.chain = a.from;
  },
  sound: (s, a) => {
    const p = kindOf(s, a, q => q.kind === 'hammer');
    if (!p) return msg('builder-why-no-part');
    if (!Object.hasOwn(SOUNDS, a.value)) return msg('builder-why-kind');
    if (p.what === a.value) return;
    const [hz, pad] = SOUNDS[a.value], was = p.to;
    Object.assign(p, { what: a.value, hz, pad });
    for (let k = 0; k < 24; ++k) { p.to = degrees(was + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 15); if (!Plate.room(s, p.id)) return; }
    return msg('builder-why-room');
  },
  plays: (s, a) => {
    const p = kindOf(s, a, writes), tr = a.track == null ? null : ((M().song || {}).tracks || [])[a.track];
    if (!p) return msg('builder-why-no-part');
    if (a.track == null || a.track < 0) { delete p.voice; return; }
    if (!tr) return msg('builder-why-no-track');
    if (a.track === a.t) return msg('builder-why-itself');
    p.voice = a.track;
    if (p.kind === 'hammer' && a.note != null) p.note = whole(a.note, 12, 127, p.note);
    else if (p.kind === 'hammer' && (tr.mode === 3) !== (p.note < 48)) p.note = tr.mode === 3 ? 36 + padFor(tr.kit, p.what) : 48;
  },
  notes: (s, a) => {
    const p = kindOf(s, a, writes);
    if (!p) return msg('builder-why-no-part');
    if (!Array.isArray(a.value)) return msg('builder-why-notes');
    const most = p.kind === 'box' ? PINS : STEPS;
    if (a.value.length > most) return msg('builder-why-full', { most });
    if (a.value.some((/** @type {any} */ n) => !n || typeof n !== 'object' || !Number.isFinite(n.s) || p.kind === 'box' && !Number.isFinite(n.n))) return msg('builder-why-notes');
    if (a.len != null) p.len = whole(a.len, 1, long(p.kind), p.len);
    p.notes = turnOf(a.value, p.len, p.kind);
  },
  step: (s, a) => {
    const p = kindOf(s, a, q => q.kind === 'hammer' || q.kind === 'bellows');
    if (!p) return msg('builder-why-no-part');
    if (odd(a) || !(a.step >= 0 && a.step < p.len)) return msg('builder-why-step', { most: p.len });
    const k = Math.round(a.step), was = p.notes.find((/** @type {any} */ n) => n.s === k), rest = p.notes.filter((/** @type {any} */ n) => n.s !== k);
    if (a.v === 0) { p.notes = rest; return; }
    if (rest.length >= STEPS) return msg('builder-why-full', { most: STEPS });
    p.notes = turnOf([...rest, { ...was, s: k, v: a.v ?? was?.v, l: a.l ?? was?.l }], p.len, p.kind);
  },
  bare: (s, a) => {
    const l = s.parts.filter((/** @type {any} */ p) => p.notes && p.notes.length && (a.part == null ? p.kind === 'box' : p.id === a.part));
    if (!l.length) return msg('builder-why-bare');
    for (const p of l) p.notes = [];
  },
  back: s => {
    const p = boxOf(s);
    if (!p || !changed(p)) return msg('builder-why-same');
    p.notes = Store.clone(p.came); p.len = p.cameLen;
  },
  set: (s, a) => {
    const x = setting(s, a.control);
    if (!x || x.names) return msg('builder-why-no-setting', { name: String(a.control) });
    const v = Store.kept(x, a.value), m = SHAPE.exec(a.control);
    if (v === undefined) return msg('builder-why-number');
    Store.at(s, x.path.slice(0, -1))[x.path[x.path.length - 1]] = v;
    const p = /^g\d/.test(a.control) ? s.parts[x.path[1]] : null;
    if (p && p.kind === 'clutch') { p.hold = Math.min(p.hold, p.of - 1); p.from = Math.min(p.from, p.of - 1); }
    if (p && p.notes) p.notes = turnOf(p.notes, p.len, p.kind);
    if (m) return inWay(s, +m[1]) || undefined;
  },
};
const rest = (/** @type {any} */ was, /** @type {any} */ is) => {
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
Store.define({ id: ID, get title() { return msg('builder-title'); }, fresh: () => start('lullaby'), read, keys: settings, setting, acts, rest, no, sheet, from, into });

// ---------------------------------------------------------------- the engine's side, and the song that plays it
const spec = (/** @type {any} */ s, g = M().song) => {
  const plays = (/** @type {any} */ p) => { const tr = p.voice != null && g && g.tracks[p.voice]; return tr ? { to: p.voice, ...(tr.mode === 3 ? { drum: 1 } : {}) } : {}; };
  return JSON.stringify({ ...Plate.spec(s, plays), lock: s.lock, comb: s.comb, drive: s.drive, felt: s.felt, board: s.board, level: s.level });
};
const track = (/** @type {any} */ s, i = 0, g = undefined) => {
  const m = M(), env = { a: 0, d: 100, s: 100, r: 1400 }, name = (s.name || msg('builder-track')).slice(0, 24), patch = m.patch({ name, filter: 0, cut: 127, res: 0, level: 0, glide: 0, ops: [m.op({ type: 'OSC', level: 0, vel: 0, env })] });
  const box = Object.assign(m.insert({ type: 'USER' }), { p: Array(16).fill(50), mix: 100, on: 1, prog: -1, fourth: spec(s, g) });
  const tr = m.newTrack(i, { name, mode: 0, patch, out: 0, follow: 'OFF', inserts: [box, m.insert({ type: 'OFF' }), m.insert({ type: 'OFF' })] });
  tr.level = 80; tr.pan = 0; tr.sends = [0, 0, 0];
  return tr;
};
const held = (/** @type {number} */ len) => Array.from({ length: Math.ceil(len / 4) }, (_, k) => M().note({ s: k * 4, n: CRANK, l: Math.min(4, len - k * 4), v: 100 }));
const voices = (/** @type {any} */ s, /** @type {any} */ g) => [...new Set(s.parts.map((/** @type {any} */ p) => p.voice))].filter(t => t != null && g && g.tracks[t]);
const seat = (/** @type {any} */ s, g = M().song) => { const l = voices(s, g); let t = 0; while (l.includes(t)) ++t; return t; };
const LASTS = 1000, SECTIONS = 512;
const round_ = (/** @type {any[]} */ l) => {
  const once = l.reduce((n, x) => n + x.bars * (x.repeat || 1), 0), times = Math.max(1, Math.min(Math.ceil(LASTS / Math.max(1, once)), Math.floor(SECTIONS / Math.max(1, l.length))));
  return Array.from({ length: times }, () => l).flat().map((/** @type {any} */ { pc, transition, entrance, picture, ...x }) => Store.clone(x));
};
const song = (/** @type {any} */ s, g = M().song) => {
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
  const all = Object.assign(to, { name: 'MACHINE BUILDER', id: 'machine-builder', buses: [], tracks, mix }, music);
  return root.S88Hosts && l.some(t => tracks[t].host) ? root.S88Hosts.expand(all, false) : all;
};
const told = (/** @type {any} */ s, t = seat(s)) => [[['tracks', t, 'inserts', 0, 'fourth'], spec(s)]];
const keep = (/** @type {any} */ s, /** @type {any} */ g, /** @type {any} */ O, /** @type {any} */ E) => {
  const m = M(), n = g.tracks.length, box = boxOf(s);
  if (n >= (m.MAX_TRACKS || 8)) return { error: msg('builder-why-tracks') };
  const tr = track(s, n, g), p = m.newPattern('A', box ? box.len : 16);
  p.notes = box ? box.notes.map((/** @type {any} */ x) => m.note(x)) : [];
  const cleanState = Store.clone(s); delete cleanState.saved;
  tr.inserts = []; tr.patterns = [E.fillPattern(p)]; tr.midiCh = Math.min(16, n + 1); tr.color = m.COLORS[n % 8];
  tr.host = { id: ID, v: 1, name: tr.name.slice(0, 24), notes: 'OWN', state: cleanState };
  const ops = [O.insert(['tracks'], n, tr)];
  g.scenes.forEach((/** @type {any} */ sc, /** @type {number} */ k) => ops.push(O.set(['scenes', k, 'pats'], Array.from({ length: n }, (_, t) => sc.pats[t] ?? -1).concat([0]))));
  return { ops, track: n };
};
const bars = (/** @type {any} */ s) => {
  const P = plate(s);
  let n = 16, d = 1;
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
root.S88MachineBuilder = {
  ID, TONGUES, PINS, STEPS, LONGEST, SHEET, TEETH, KINDS, CLOCKWORK, SOUNDS, LOCKS, START, SET, OWN, crank: CRANK, mounts,
  start, read, find, part: fresh, plate, boxOf, changed, writes, own, settings, setting, lockName, noteName, swing, inWay, voices, seat, spec, track, song, told, keep, held, bars, from, fromRoom,
};
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88MachineBuilder;
})(typeof window !== 'undefined' ? window : globalThis);
