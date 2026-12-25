// THE FOURTH HAND (docs/FOURTH-HAND.md): a sequencer that is a movement. Here is what it is set to, what can be done to
// that, and what the engine is given (src/stellate88/FourthHand.h). It is kept in the song as song.labs.fourth, or as a
// track's instrument. ui/os/app/lab-fourth.js makes the commands, ui/fourth-hand.js draws it.
//   wheels [{ teeth, start, next, pins: [{ id, turn, high, tongue | drum: 1 }] }] two of them. turn: where on the rim, 0 to 1.
//     A wheel goes one tooth a sixteenth, so a pin speaks at (turn - start) * teeth sixteenths, and again a turn later
//   comb { gap mm, stiff (in tongues), held }, drive { fly 0-100, error degrees, direct }, hammer { spring %, skin Hz, pad }
//   low: the lowest tongue's note; felt, board, level 0-100
// Defines window.S88Fourth, and the lab 'fourth' (lab-store.js).
(function (/** @type {any} */ root) {
'use strict';
const Store = root.S88LabStore, msg = root.S88L10n.t; if (!Store) return;
const WHEELS = 2, TONGUES = 25, PINS = 48, TEETH = [5, 32], HIGH = [0.04, 0.4], ID = 'fourth';
const clamp = (/** @type {any} */ v, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {number} */ def) =>
  (typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def);
const round = (/** @type {number} */ v, k = 1e7) => Math.round(v * k) / k, turned = (/** @type {number} */ v) => ((v % 1) + 1) % 1;

// ---------------------------------------------------------------- three starts
// (their volumes are set so that one is as loud as another: tests/fourth-hand.test.mjs)
// a pin: [the sixteenth it speaks on, a tongue from the lowest or 'd' for the hammer, how high in mm]
const pins = (/** @type {number} */ teeth, /** @type {any[][]} */ list) =>
  list.map(([at, lane, high], i) => ({ id: i + 1, turn: round(at / teeth), high, ...(lane === 'd' ? { drum: 1 } : { tongue: lane }) }));
const START = [
  { id: 'tune', get name() { return msg('fourth-start-tune'); }, make: () => ({
    wheels: [
      { teeth: 32, pins: pins(32, [[0, 16, .34], [0, 12, .13], [3, 19, .2], [4, 21, .26], [6, 19, .18], [8, 16, .32], [8, 11, .12], [10, 14, .18], [12, 12, .26], [14, 14, .18],
        [16, 17, .34], [16, 14, .13], [19, 21, .2], [20, 24, .28], [22, 21, .18], [24, 19, .32], [24, 16, .12], [26, 17, .18], [28, 16, .24], [30, 14, .18]]) },
      { teeth: 16, pins: pins(16, [[0, 0, .3], [4, 7, .15], [6, 4, .12], [8, 9, .22], [8, 5, .13], [12, 7, .15], [14, 4, .12]]) }],
    drive: { fly: 60 }, low: 60, level: 51 }) },
  { id: 'beat', get name() { return msg('fourth-start-beat'); }, make: () => ({
    wheels: [
      { teeth: 16, pins: pins(16, [[0, 'd', .31], [3, 'd', .13], [4, 'd', .21], [8, 'd', .3], [10, 'd', .15], [12, 'd', .21], [15, 'd', .12], [2, 24, .26], [6, 24, .34], [10, 24, .26], [14, 24, .36]]) },
      { teeth: 16, pins: pins(16, [[0, 0, .36], [0, 12, .13], [3, 3, .2], [6, 0, .24], [7, 10, .13], [10, 7, .28], [11, 12, .13], [13, 3, .2], [14, 5, .24]]) }],
    drive: { fly: 20, error: 90 }, hammer: { skin: 58, pad: 25 }, felt: 52, low: 48, level: 90 }) },
  { id: 'three', get name() { return msg('fourth-start-three'); }, make: () => ({
    wheels: [
      { teeth: 16, pins: pins(16, [[0, 0, .36], [0, 'd', .3], [4, 7, .3], [8, 12, .33], [8, 'd', .14], [12, 7, .3]]) },
      { teeth: 16, pins: pins(12, [[0, 19, .2], [1, 14, .11], [2, 16, .11], [3, 12, .1], [4, 21, .24], [5, 16, .11], [6, 14, .11], [7, 12, .1], [8, 24, .24], [9, 16, .11], [10, 19, .11], [11, 12, .1]]) }],
    comb: { stiff: 1.4 }, drive: { fly: 45 }, felt: 12, low: 60 }) },
];

// ---------------------------------------------------------------- the state
const flag = (/** @type {any} */ v) => (v ? 1 : 0);
/** a state whole and in range, from any part of one @param {any} o */
function read(o) {
  const s = o && typeof o === 'object' ? o : {}, at = (/** @type {any} */ x) => (x && typeof x === 'object' ? x : {}), comb = at(s.comb), drive = at(s.drive), hammer = at(s.hammer);
  const wheels = Array.from({ length: WHEELS }, (_, q) => {
    const w = at(Array.isArray(s.wheels) && s.wheels[q]), used = new Set(); let next = 1;
    const kept = (Array.isArray(w.pins) ? w.pins : []).filter((/** @type {any} */ p) => p && typeof p === 'object').slice(0, PINS).map((/** @type {any} */ p) => {
      let id = Math.round(clamp(p.id, 1, 1e6, 0)); if (!id || used.has(id)) { id = next; while (used.has(id)) ++id; } used.add(id); next = Math.max(next, id + 1);
      return { id, turn: round(turned(clamp(p.turn, -1e6, 1e6, 0))), high: round(clamp(p.high, HIGH[0], HIGH[1], 0.2), 1000), ...(p.drum ? { drum: 1 } : { tongue: Math.round(clamp(p.tongue, 0, TONGUES - 1, 12)) }) };
    });
    return { teeth: Math.round(clamp(w.teeth, TEETH[0], TEETH[1], 16)), start: round(clamp(w.start, 0, 1, 0)), next: Math.max(next, Math.round(clamp(w.next, 1, 1e6, 1))), pins: kept };
  });
  return {
    preset: START.some(p => p.id === s.preset) ? s.preset : 'tune', wheels,
    comb: { gap: clamp(comb.gap, 0, 0.3, 0.04), stiff: clamp(comb.stiff, 0.5, 20, 2), held: flag(comb.held) },
    drive: { fly: clamp(drive.fly, 0, 100, 50), error: clamp(drive.error, 0, 190, 0), direct: flag(drive.direct) },
    hammer: { spring: clamp(hammer.spring, 0, 150, 100), skin: clamp(hammer.skin, 42, 220, 62), pad: clamp(hammer.pad, 0, 100, 20) },
    low: Math.round(clamp(s.low, 24, 84, 60)), felt: clamp(s.felt, 0, 100, 0), board: clamp(s.board, 0, 100, 50), level: clamp(s.level, 0, 100, 80),
  };
}
const start = (/** @type {string} */ id) => read({ ...(START.find(p => p.id === id) || START[0]).make(), preset: id });

// ---------------------------------------------------------------- its settings
const percent = (/** @type {number} */ v) => Math.round(v) + '%';
/** a beat error's second sixteenth, as swing: 50 is even */
const swing = (/** @type {number} */ d) => 50 + 100 * Math.asin(Math.min(1, d / 270)) / Math.PI;
/** @type {Record<string, any>} */
const SET = {};
/** @type {(id: string, path: (string | number)[], name: string, lo: number, hi: number, step: number, def: number, show: (v: number) => string, more?: any) => void} */
const dial = (id, path, name, lo, hi, step, def, show, more = {}) => { SET[id] = { path, lo, hi, step, def, show, get name() { return msg(name); }, ...more }; };
const onoff = (/** @type {number} */ v) => msg(v ? 'fourth-on' : 'fourth-off');
for (const q of [0, 1]) {
  dial('wheel' + (q + 1) + '.teeth', ['wheels', q, 'teeth'], q ? 'fourth-teeth-right' : 'fourth-teeth-left', TEETH[0], TEETH[1], 1, 16, v => String(Math.round(v)), { int: true });
  dial('wheel' + (q + 1) + '.start', ['wheels', q, 'start'], q ? 'fourth-start-right' : 'fourth-start-left', 0, 1, 0.005, 0, v => Math.round(v * 360) + '°');
}
dial('comb.gap', ['comb', 'gap'], 'fourth-gap', 0, 0.3, 0.005, 0.04, v => msg('fourth-mm', { value: v.toFixed(2) }));
dial('comb.stiff', ['comb', 'stiff'], 'fourth-stiff', 0.5, 20, 0.1, 2, v => msg('fourth-tongues', { value: v < 10 ? v.toFixed(1) : String(Math.round(v)) }));
dial('comb.held', ['comb', 'held'], 'fourth-held', 0, 1, 1, 0, onoff, { int: true });
dial('drive.fly', ['drive', 'fly'], 'fourth-fly', 0, 100, 1, 50, percent);
dial('drive.error', ['drive', 'error'], 'fourth-error', 0, 190, 1, 0, v => msg('fourth-error-is', { degrees: Math.round(v), swing: swing(v).toFixed(0) }));
dial('drive.direct', ['drive', 'direct'], 'fourth-direct', 0, 1, 1, 0, onoff, { int: true });
dial('hammer.spring', ['hammer', 'spring'], 'fourth-spring', 0, 150, 1, 100, percent);
dial('hammer.skin', ['hammer', 'skin'], 'fourth-skin', 42, 220, 1, 62, v => msg('fourth-hz', { value: Math.round(v) }));
dial('hammer.pad', ['hammer', 'pad'], 'fourth-pad', 0, 100, 1, 20, percent);
dial('low', ['low'], 'fourth-low', 24, 84, 1, 60, v => noteName(v), { int: true });
dial('felt', ['felt'], 'fourth-felt', 0, 100, 1, 0, percent);
dial('board', ['board'], 'fourth-board', 0, 100, 1, 50, percent);
dial('level', ['level'], 'fourth-level', 0, 100, 1, 80, percent);
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const noteName = (/** @type {number} */ n) => NAMES[((Math.round(n) % 12) + 12) % 12] + (Math.floor(Math.round(n) / 12) - 1);

// ---------------------------------------------------------------- what can be done to it
const wheel = (/** @type {any} */ s, /** @type {any} */ a) => s.wheels[a.wheel - 1], pinOf = (/** @type {any} */ s, /** @type {any} */ a) => { const w = wheel(s, a); return w && w.pins.find((/** @type {any} */ p) => p.id === a.pin); };
/** where a pin speaks, in sixteenths from the start of its wheel @param {any} w @param {any} p */
const speaks = (w, p) => turned(p.turn - w.start) * w.teeth;
const lane = (/** @type {any} */ p, /** @type {any} */ a) => { if (a.drum) { delete p.tongue; p.drum = 1; } else if (a.tongue != null) { delete p.drum; p.tongue = Math.round(clamp(a.tongue, 0, TONGUES - 1, 0)); } };
const put = (/** @type {any} */ w, /** @type {any} */ p, /** @type {any} */ a) => {
  if (a.at != null) p.turn = round(turned(a.at / w.teeth + w.start)); if (a.high != null) p.high = round(clamp(a.high, HIGH[0], HIGH[1], 0.2), 1000); lane(p, a);
};
/** a place, a tongue or a height that is no number. (One out of range is brought into it, as a setting is) */
const odd = (/** @type {any} */ a) => [a.at, a.tongue, a.high].some(v => v != null && !Number.isFinite(v));
/** @type {Record<string, (s: any, a: any) => any>} */
const acts = {
  use: (s, a) => { const p = START.find(x => x.id === a.value); if (!p) return msg('fourth-why-no-start', { name: String(a.value) }); const to = start(p.id), was = start(s.preset).level; Object.assign(s, to, { level: Math.round(clamp(to.level * s.level / was, 0, 100, to.level)) }); } /* (turned down by half, the next is down by half) */,
  pin: (s, a) => {
    const w = wheel(s, a); if (!w) return msg('fourth-why-wheel'); if (odd(a)) return msg('fourth-why-number'); if (w.pins.length >= PINS) return msg('fourth-why-full', { most: PINS });
    const p = { id: w.next++, turn: 0, high: 0.2, tongue: 0 }; put(w, p, a); w.pins.push(p);
  },
  move: (s, a) => { const p = pinOf(s, a); if (!p) return msg('fourth-why-no-pin'); if (odd(a)) return msg('fourth-why-number'); put(wheel(s, a), p, a); },
  unpin: (s, a) => { const w = wheel(s, a), p = pinOf(s, a); if (!p) return msg('fourth-why-no-pin'); w.pins.splice(w.pins.indexOf(p), 1); },
  bare: (s, a) => { const l = a.wheel == null ? s.wheels : [wheel(s, a)]; if (!l[0]) return msg('fourth-why-wheel'); if (!l.some((/** @type {any} */ w) => w.pins.length)) return msg('fourth-why-bare'); for (const w of l) w.pins = []; },
};
/** the pins a change moved, added or took out @param {any} was @param {any} is */
const rest = (was, is) => {
  /** @type {[string, any][]} */ const out = [];
  is.wheels.forEach((/** @type {any} */ w, /** @type {number} */ q) => {
    const old = was.wheels[q], n = q + 1, by = (/** @type {any} */ l, /** @type {any} */ p) => l.pins.find((/** @type {any} */ x) => x.id === p.id);
    for (const p of old.pins) if (!by(w, p)) out.push(['unpin', { wheel: n, pin: p.id }]);
    for (const p of w.pins) { const b = by(old, p); if (!b || Store.same(b, p)) continue; out.push(['move', { wheel: n, pin: p.id, at: round(speaks(old, p)), high: p.high, ...(p.drum ? { drum: true } : { tongue: p.tongue }) }]); }
  });
  return out;
};
Store.define({ id: ID, get title() { return msg('fourth-title'); }, fresh: () => start('tune'), read, keys: () => Object.keys(SET), setting: (/** @type {any} */ _s, /** @type {string} */ k) => (Object.hasOwn(SET, k) ? SET[k] : null), acts, rest });

// ---------------------------------------------------------------- the engine's side, and the song that plays it
const M = () => root.S88;
/** the machine as the engine reads it @param {any} s */
const spec = s => JSON.stringify({ ...s, preset: undefined, wheels: s.wheels.map((/** @type {any} */ w) => ({ teeth: w.teeth, start: w.start, pins: w.pins.map(({ turn, high, tongue, drum }) => (drum ? { turn, high, drum } : { turn, high, tongue })) })) });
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
  return Object.assign(g, { name: 'FOURTH', id: 'fourth-hand', scale: 'CHROMATIC', fx: g.fx.map((/** @type {any} */ f) => Object.assign(f, { type: 'OFF', ret: 0 })), tracks: [tr], mix: Object.assign(m.MIX_DEFAULTS(), { comp: 0, glue: 0, tape: 0, monoBass: 1, limiter: 1, ceiling: -1 }) });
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
/** how many bars the two wheels take to meet again */
const bars = (/** @type {any} */ s) => {
  const gcd = (/** @type {number} */ a, /** @type {number} */ b) => { while (b) [a, b] = [b, a % b]; return a; }, lcm = (/** @type {number} */ a, /** @type {number} */ b) => a * b / gcd(a, b);
  return lcm(s.wheels.reduce((/** @type {number} */ n, /** @type {any} */ w) => (w.pins.length ? lcm(n, w.teeth) : n), s.drive.error ? 2 : 1), 16) / 16;
};
root.S88Fourth = { ID, WHEELS, TONGUES, PINS, TEETH, HIGH, START, SET, start, read, spec, track, song, told, keep, held, bars, speaks, turned, swing, noteName, crank: CRANK };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88Fourth;
})(typeof window !== 'undefined' ? window : globalThis);
