// STELLATE 88 core: THE TAPE TABLE's commands (docs/TAPE-TABLE.md). A loop of tape strung round posts and logs, four heads
// on it, and what wears it. The song keeps it as song.tapeTable; the engine turns and wears the tape (src/stellate88/
// TapeTable.h) and says how it is in M.tapeTable. The path is ui/os/core/tape-path.js: every command that moves a post or a
// log finds the tape's way round them again. No drawing: the page is the room's (ui/table/tape.js).
(function () {
'use strict';
const M = window.S88, A = /** @type {any} */ (window.S88App), C = window.S88C, O = window.S88Ops, Host = window.S88Host;
const Path = /** @type {any} */ (window).S88TapePath, Schema = window.S88Schema, Time = /** @type {any} */ (window).S88TapeTime;
const HEADS = 4, THINGS = 48, FAR = 40000, HOUR = 3600, KINDS = ['OFF', 'PLAY', 'RECORD', 'ERASE', 'LOSS'], LOGS = /** @type {string[]} */ (Path.LOGS);
// what stands on the table, by what it does to the tape: holds it up, wears it, moves it
const DOES = [['HOLDS', ['POST', 'HOOK', 'PULLEY', 'WEIGHT']], ['WEARS', [...LOGS, 'MAGNET']], ['MOVES', ['MARBLE', 'CAM', 'HAMMER', 'ARM', 'ROLLER', 'PINCH']], ['MARKS', ['MARK']]], STANDS = /** @type {string[]} */ (DOES.flatMap(d => d[1])), PLACED = ['MAGNET', 'HAMMER', 'PINCH', 'MARK'], TAPS = ['HAMMER', 'PINCH'], TIMED = [...TAPS, 'CAM', 'MAGNET', ...LOGS];
/** what each starts as, beside where it is */
const FRESH = /** @type {Record<string, any>} */ ({
  POST: {}, MARK: {}, HOOK: { z: 90 }, PULLEY: { z: 110 }, WEIGHT: { press: 45, z: 60 }, MAGNET: { strength: 70, dist: 1.2, period: 5, swing: 5 }, STONE: { press: 50, rough: 60, turn: 0, spin: 2.5 }, GLASS: { press: 60, rough: 50, turn: 0, spin: 0.5 }, HONEY: { press: 45, rough: 50, turn: 0, spin: 1 }, TIN: { press: 55, rough: 60, turn: 0, spin: 0.7 },
  MARBLE: { press: 45, vx: 55, vy: 30 }, CAM: { press: 45, spin: 22 }, HAMMER: { press: 55, every: 8, period: 1 }, ARM: { press: 45 }, ROLLER: { press: 45 }, PINCH: { press: 40, every: 64, period: 8 } });
/** how high each may hold the tape: a post from the floor, the rest from the ceiling */
const HIGH = /** @type {Record<string, number[]>} */ ({ POST: [5.3, 120], HOOK: [20, 225], PULLEY: [20, 225], WEIGHT: [26, 215] });
const fresh = (/** @type {string} */ kind) => FRESH[kind] || { press: 50, rough: 55, turn: 0, spin: 1.5 };
/** choices a script gives by name @param {string[]} l */
const named = l => l.map(x => ({ label: x, value: x }));
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const clone = O.clone, r1 = (/** @type {number} */ v) => Math.round(v * 10) / 10;

// ======================================================================= the tables to start from
// In centimetres, as Path has them; a table is drawn out (stretch, zigzag) until its path is as long as its loop.
const post = (/** @type {number} */ x, /** @type {number} */ y, more = {}) => ({ kind: 'POST', x, y, ...more });
const TABLES = [
  { id: 'BARK', name: 'Bark', about: 'A chord over a slow pine log. The top goes first, then pieces of it.',
    set: { bars: 4, cut: 1.5, sends: [38, 0, 0], hiss: 20 },
    heads: [{ kind: 'PLAY', at: 0.06, level: 75, pan: 0 }, { kind: 'PLAY', at: 0.23, level: 48, pan: -70 }, { kind: 'PLAY', at: 0.45, level: 48, pan: 70 }, { kind: 'OFF', at: 0.9, level: 60, pan: 0 }],
    things: [post(-37, -17), post(37, -17), post(35, 17), { kind: 'PINE', x: 2, y: 13, side: -1, press: 60, rough: 70, spin: 1.3 }, post(-35, 17)] },
  { id: 'PENDULUM', name: 'Pendulum', about: 'A magnet swings over the tape and wears waves into the chord.',
    set: { bars: 4, cut: 1.5, sends: [45, 0, 0], hiss: 15 },
    heads: [{ kind: 'PLAY', at: 0.06, level: 65, pan: -45 }, { kind: 'PLAY', at: 0.4, level: 60, pan: 45 }, { kind: 'OFF', at: 0.5, level: 60, pan: 0 }, { kind: 'OFF', at: 0.9, level: 60, pan: 0 }],
    things: [post(-36, 0, { r: 11 }), post(20, -19), post(38, 0), post(20, 19), { kind: 'MAGNET', at: 0.78, strength: 90, dist: 1, period: 10.75, swing: 7 }] },
  { id: 'LOST', name: 'What is lost', about: 'The loss head plays only what the birch took. Under it, faint, is what is left.',
    set: { bars: 4, cut: 1.5, sends: [55, 0, 0], hiss: 10 },
    heads: [{ kind: 'PLAY', at: 0.05, level: 22, pan: 0 }, { kind: 'LOSS', at: 0.5, level: 100, pan: 0 }, { kind: 'OFF', at: 0.7, level: 60, pan: 0 }, { kind: 'OFF', at: 0.9, level: 60, pan: 0 }],
    things: [post(-34, -17), { kind: 'BIRCH', x: 0, y: -11, side: 1, press: 55, rough: 70, spin: 2.2 }, post(34, -17), post(30, 18), post(-30, 18)] },
  { id: 'AGAIN', name: 'Never the same', about: 'What two heads hear is recorded again, past two logs. The loop thickens and wears.',
    set: { bars: 3, cut: 1, sends: [30, 0, 0], hiss: 15, feed: 37, keep: 88 },
    heads: [{ kind: 'PLAY', at: 0.05, level: 60, pan: -30 }, { kind: 'PLAY', at: 0.29, level: 50, pan: 60 }, { kind: 'RECORD', at: 0.93, level: 70, pan: 0 }, { kind: 'OFF', at: 0.6, level: 60, pan: 0 }],
    things: [post(-38, -10), { kind: 'OAK', x: -4, y: -13, side: -1, press: 16, rough: 45, spin: -0.7 }, post(34, -18), post(38, 12), { kind: 'PINE', x: 6, y: 14, side: -1, press: 18, rough: 55, spin: 1.7 }, post(-32, 19)] },
  { id: 'MINUTE', name: 'A minute apart', about: 'Seventy metres of tape, six minutes round. Four heads a minute apart hear one slow walk of chords.', sound: 'WALK',
    set: { lock: 'FREE', secs: 360, cut: 2, sends: [42, 0, 0], hiss: 15 }, folds: 3,
    heads: [{ kind: 'PLAY', secs: 0.9, level: 72, pan: 0 }, { kind: 'PLAY', secs: 60.9, level: 50, pan: -65 }, { kind: 'PLAY', secs: 120.9, level: 46, pan: 65 }, { kind: 'PLAY', secs: 180.9, level: 34, pan: -20 }],
    things: [post(-37, -17), post(37, -17), post(35, 17), { kind: 'PINE', x: 2, y: 13, side: -1, press: 60, rough: 65, spin: 1.3 }, post(-35, 17)] },
  { id: 'HALFHOUR', name: 'Half an hour', about: 'Three hundred and forty metres. The tape comes back worn half an hour after it left.', sound: 'WALK',
    set: { lock: 'FREE', secs: 1800, cut: 2, sends: [45, 0, 0], hiss: 15 }, folds: 5,
    heads: [{ kind: 'PLAY', secs: 0.9, level: 70, pan: 0 }, { kind: 'PLAY', secs: 90.9, level: 48, pan: -60 }, { kind: 'PLAY', secs: 420.9, level: 46, pan: 60 }, { kind: 'LOSS', secs: 1799, level: 60, pan: 0 }],
    things: [post(-37, -17), post(37, -17), { kind: 'OAK', x: 40, y: 2, side: -1, press: 50, rough: 60, spin: 0.8 }, post(35, 17), { kind: 'PINE', x: 2, y: 13, side: -1, press: 60, rough: 65, spin: 1.3 }, post(-35, 17)] },
  { id: 'MARBLES', name: 'Two marbles', about: 'Two marbles roll inside the loop on a table that slowly rocks. Each knock thumps, and the chord trips over it.',
    set: { bars: 4, cut: 1.5, sends: [40, 0, 0], hiss: 12, tilt: 2, rock: 9, dish: 12 },
    heads: [{ kind: 'PLAY', at: 0.06, level: 70, pan: -40 }, { kind: 'PLAY', at: 0.42, level: 62, pan: 40 }, { kind: 'OFF', at: 0.55, level: 60, pan: 0 }, { kind: 'OFF', at: 0.9, level: 60, pan: 0 }],
    things: [post(-38, -20), post(38, -20), post(38, 20), post(-38, 20), { kind: 'MARBLE', x: -14, y: -4, press: 60, vx: 74, vy: 41 }, { kind: 'MARBLE', x: 16, y: 6, press: 35, vx: -52, vy: 38 }] },
  { id: 'CEILING', name: 'From the ceiling', about: 'The tape goes up over pulleys, hangs in a weight, sways, and comes down to a birch.',
    set: { bars: 6, cut: 1.5, sends: [48, 0, 0], hiss: 12 },
    heads: [{ kind: 'PLAY', at: 0.05, level: 72, pan: -30 }, { kind: 'PLAY', at: 0.3, level: 58, pan: 55 }, { kind: 'PLAY', at: 0.62, level: 46, pan: -65 }, { kind: 'OFF', at: 0.9, level: 60, pan: 0 }],
    things: [post(-52, 22), post(52, 22), { kind: 'PULLEY', x: 66, y: -24, z: 118, side: 1 }, { kind: 'WEIGHT', x: 14, y: -34, z: 52, side: 1, press: 45 }, { kind: 'PULLEY', x: -36, y: -38, z: 132, side: 1 }, { kind: 'BIRCH', x: -70, y: -8, side: 1, press: 45, rough: 60, spin: 1.6 }] },
  { id: 'STUMBLE', name: 'Stumble', about: 'A lumpy wheel, a sticky roller and a marble pull at one loop, and a sprung arm takes up what they let go.',
    set: { bars: 4, cut: 1.5, sends: [34, 0, 0], hiss: 12, dish: 30 },
    heads: [{ kind: 'PLAY', at: 0.07, level: 70, pan: -35 }, { kind: 'PLAY', at: 0.47, level: 60, pan: 45 }, { kind: 'OFF', at: 0.6, level: 60, pan: 0 }, { kind: 'OFF', at: 0.9, level: 60, pan: 0 }],
    things: [post(-38, -19), { kind: 'CAM', x: 36, y: -19, press: 40, spin: 15 }, post(38, 18), { kind: 'ROLLER', x: 6, y: 21, press: 30 }, { kind: 'ARM', x: -36, y: 18, press: 45 }, { kind: 'MARBLE', x: -8, y: 0, press: 55, vx: 66, vy: 47 }] },
];

const table = (/** @type {any} */ s) => s && s.tapeTable;
/** what a table sends to a hall goes to the song's own: the first bus with a reverb, or an echo where there is none (half as much) @param {number[]} sends */
const toHall = sends => {
  const hall = A.busHolding(M.song, 'space'), at = hall < 0 ? A.busHolding(M.song, 'echo') : hall, out = (M.song?.buses || []).map(() => 0);
  if (at >= 0) out[at] = hall < 0 ? Math.round(sends[0] / 2) : sends[0]; return out;
};
/** how much tape a bar takes, in centimetres: the recording's own, when there is one @param {any} t @param {number} [bpm] */
const pace = (t, bpm = M.song?.bpm || 120) => (t.tape && t.tape.steps > 0 && t.tape.cm > 0 ? t.tape.cm * 16 / t.tape.steps : t.speed * 240 / bpm);
const lengthOf = (/** @type {any} */ t) => t.cm || (t.things ? Path.solve(t).length : 1);
/** the longest path there is tape for @param {any} t */
const most = t => (t.lock === 'FREE' ? t.speed * HOUR : pace(t) * Math.max(1, Math.floor(HOUR * (M.song?.bpm || 120) / 240)));
/** what a loop's length is rounded to by the song's clock, in sixteenths: what lengths snap to, when that is so many sixteenths @param {any} t */
const roundTo = t => { const g = t.grid ?? 4; return g <= 0 ? 1 : Number.isInteger(g) ? g : 4; };
/** the path sets the loop: its length, and the time or the bars that is @param {any} t @param {number} cm */
const lasting = (t, cm) => { const g = roundTo(t); return { cm: Math.round(cm * 100) / 100, ...(t.lock === 'FREE' ? { secs: Math.round(cm / t.speed * 1000) / 1000 } : { bars: Math.max(4, g, Math.round(cm / pace(t) * 16 / g) * g) / 16 }) }; };
/** how long a table's loop is by the song's clock, in sixteenths @param {any} t @param {number} [bpm] */
const stepsOf = (t, bpm = M.song?.bpm || 120) => { let n = (t.bars || 4) * 16; while (n * 15 / bpm > HOUR && n > 16) n = Math.max(16, Math.floor(n / 32) * 16); return n; };
/** a table's things set out over a length of path: near ones drawn apart, and far more tape than that run out over the floor. The
 *  tape is strung round them in the order they are given @param {any} t @param {number} cm */
const layout = (t, cm) => {
  const to = Path.thread({ things: t.things.map((/** @type {any} */ x, /** @type {number} */ i) => ({ ...(Path.wraps(x) || x.kind === 'MAGNET' ? { press: 50, rough: 50, turn: 0, spin: 0 } : {}), ...x, at: x.at != null ? x.at : i / t.things.length })) });
  return (cm > 1200 && Path.zigzag(to, cm, t.folds)) || Path.stretch(to, cm);
};
/** @param {any} t one of TABLES @param {any} [was] the table there is: its tape, that tape's length and what it records stay */
const build = (t, was) => {
  // (some 16 seconds of tape or more, whatever the tempo: the bars are for a slow song, and doubled for a faster one)
  const slow = Math.pow(2, clamp(Math.round(Math.log2((M.song?.bpm || 60) / 60)), 0, 3)), keeps = was && was.tape, { secs, ...set } = t.set;
  const out = { on: 1, run: 1, always: 1, hold: 0, back: 0, lock: 'BARS', secs: secs || 16, speed: 19.05, cut: 0.03, level: 85, keep: 100, feed: 0, hiss: 20, from: -1, arm: -1, seed: 88, ...set, bars: (set.bars || 4) * slow, sends: toHall(set.sends || [0]),
    ...(was ? { from: was.from, arm: was.arm, ...(keeps ? { tape: was.tape, lock: was.lock, bars: was.bars, secs: was.secs, speed: was.speed } : {}) } : {}), name: t.id, grid: was ? was.grid ?? 4 : 4 };
  const want = keeps ? lengthOf(was) : out.lock === 'FREE' ? out.secs * out.speed : out.bars * out.speed * 240 / (M.song?.bpm || 120), strung = layout(t, want), { things, way, start } = strung, cm = Path.solve(strung).length;
  const heads = t.heads.map((/** @type {any} */ h) => ({ kind: h.kind, at: h.secs != null ? h.secs / secs : h.at, level: h.level, pan: h.pan, set: { ...HeadsAre.GOOD, ...(h.is && HeadsAre.PRESETS[h.kind][h.is]) } }));
  if (out.lock !== 'FREE') { const n = stepsOf(out); let last = -1; heads.forEach((/** @type {any} */ h, /** @type {number} */ k) => { if (h.kind === 'OFF') return; if (last >= 0) { h.after = 'h' + last; const g = Time.gap(heads[last].at, h.at, n); h.gap = Math.max(2, Time.near(g, g < 8 ? 2 : 4)); } last = k; }); } // (what they play comes in time: so many beats after the head before, or eighths)
  return { ...out, cm: Math.round(cm * 100) / 100, ...(out.lock === 'FREE' ? { secs: Math.round(cm / out.speed * 1000) / 1000 } : {}), things, way, start, heads };
};
// ======================================================================= nothing stands in anything else
// The one place it is seen to, whatever changed the table: a hand, a value typed, a script, a song or a table brought in
// (S88Doc.rules). A command only says where a thing should go. It is taken there from where it was, and the tape with it, through
// nothing, itself least of all (Path.change): as far as it can go. The heads and what stands beside the tape go with the tape
/** a table just set out, as it lies: strung afresh, whatever stood there before */ let setOut = '';
const lies = (/** @type {any} */ t) => JSON.stringify([t.way, t.start || 0, t.things.map((/** @type {any} */ x) => [x.kind, x.x, x.y, x.z, x.r, x.at, x.side, x.swing, x.off]), t.heads.map((/** @type {any} */ h) => [h.kind === 'OFF', h.at])]);
/** @param {any} t @param {any} [was] @returns {any} */
const solid = (t, was) => {
  let to = Path.clear(t, was, was && Math.max(most(t), lengthOf(was))); if (to || was) return to;
  const long = Path.solve(t).length; for (let f = 1.15; !to && f < 9; f *= 1.15) to = Path.clear(Path.stretch(t, long * f)); // (a table with no room on it: drawn out until there is)
  return to;
};
/** what stands at a place along the tape, by name: [its place, what keeps it] @param {any} t */
const stands = t => Time.ids(t).filter((/** @type {string} */ id) => Time.placed(Time.item(t, id)));
const timed = (/** @type {any} */ t) => JSON.stringify([t.lock, t.bars, stands(t).map((/** @type {string} */ id) => { const x = Time.item(t, id); return x.after ? [id, x.after, x.gap] : 0; })]);
/** what is kept a length from something, and was itself moved along the tape: that is its length now @param {any} t @param {any} old */
const regap = (t, old) => {
  if (!old || old.cm !== t.cm || old.bars !== t.bars || old.things.length !== t.things.length) return t; const went = stands(t).filter((/** @type {string} */ id) => Time.item(old, id) && Time.item(old, id).at !== Time.item(t, id).at); if (went.length !== 1) return t;
  const x = Time.item(t, went[0]), o = Time.item(old, went[0]), by = x.after && Time.item(t, x.after); if (!by || o.after !== x.after || o.gap !== x.gap) return t; const n = stepsOf(t), g = Time.gap(by.at, x.at, n), list = went[0][0] === 'h' ? 'heads' : 'things', whole = (/** @type {number} */ v) => { const q = Time.near(v, t.grid ?? 4); return Math.abs(q - v) < 1e-3 ? q : Math.round(v * 1e6) / 1e6; };
  return { ...t, [list]: t[list].map((/** @type {any} */ q) => (q === x ? { ...x, gap: whole(x.gap < 0 ? g - n : g) } : q)) };
};
A.tapeRule = (/** @type {any} */ was, /** @type {any} */ is, placed = false) => { // (asked by os/app/wakes.js)
  const t = table(is), old = table(was); if (!t || !Array.isArray(t.things) || !Array.isArray(t.heads)) return null; const bars = t.lock !== 'FREE', /** @type {any[]} */ out = [];
  // (another tempo: the loop keeps its bars and its path, and the motor gives way. A tape already recorded has its own speed, and goes by the song's)
  if (old && bars && !t.tape && was.bpm !== is.bpm && t.cm && old.speed === t.speed) out.push(O.set(['tapeTable', 'speed'], Math.round(clamp(t.speed * is.bpm / was.bpm, 2, 80) * 1e4) / 1e4));
  const laid = !old || (t !== old && lies(t) !== lies(old)); if (!laid && (t === old || timed(t) === timed(old))) return out.length ? out : null;
  const settled = lies(t) === setOut || placed && !Path.clashes(t).length;
  let to = settled ? t : regap(t, old), lasts = {}; const mine = to;
  if (laid) {
    const other = !old || settled || old.name !== t.name || Math.abs(old.things.length - t.things.length) > 1; to = solid(mine, other ? undefined : old); if (!to) { if (!other) return { no: lengthOf(t) < lengthOf(old) - 0.01 ? 'A loop that short does not reach round what stands there' : 'There is no room for it there' }; to = mine; }
    else if (lies(to) !== lies(t)) { const cm = Path.solve(to).length; if (!other && cm > most(t) - 2 && cm > lengthOf(old) + 0.01) tooLong(); if (Math.abs(cm - lengthOf(t)) > 0.01) lasts = lasting(t, cm); }
  }
  if (bars) to = Time.keep(to, stepsOf({ ...to, ...lasts }, is.bpm)).table; // (in time: every length that is kept)
  for (const k of ['things', 'heads', 'way', 'start']) if (to[k] !== t[k] && JSON.stringify(to[k] ?? 0) !== JSON.stringify(t[k] ?? 0)) out.push(O.set(['tapeTable', k], to[k] ?? 0));
  out.push(...Object.entries(lasts).map(([k, v]) => O.set(['tapeTable', k], v))); return out.length ? out : null;
};

A.tapeTables = TABLES; A.tapeBuild = build;
A.tapeKinds = { heads: KINDS, things: STANDS, logs: LOGS, does: DOES };
/** the table as the engine says it is now @returns {any} */
A.tapeNow = () => /** @type {any} */ (M).tapeTable;
/** how long the loop is, in seconds */
A.tapeSecs = (s = M.song) => { const t = table(s); if (!t) return 0; let secs = t.lock === 'FREE' ? lengthOf(t) / t.speed : (t.bars || 4) * 240 / (s.bpm || 120); if (t.lock !== 'FREE') secs = stepsOf(t, s.bpm || 120) * 15 / (s.bpm || 120); return clamp(secs, 0.1, HOUR); };
/** how long it is by the song's clock, in sixteenths (0: it goes by its own) */
A.tapeSteps = (s = M.song) => { const t = table(s); return t && t.lock !== 'FREE' ? stepsOf(t, s.bpm || 120) : 0; };
/** how fast the tape runs, in centimetres a second */
A.tapeSpeed = (s = M.song) => { const t = table(s); return !t ? 0 : t.lock === 'FREE' ? t.speed : lengthOf(t) / A.tapeSecs(s); };
/** how much tape, in centimetres */
A.tapeLength = (s = M.song) => (table(s) ? lengthOf(table(s)) : 0);
A.tapeMegabytes = (s = M.song) => Math.round(A.tapeSecs(s) * (M.sampleRate() || 48000) * 4.7 / 1e6);

// ======================================================================= the engine's tape in the song
// A take kept (or its layers) has a media id: song.tapeTable.tape says which, as the engine does, outside undo's steps
let off = false; // (the tape was taken off here, and the engine has yet to say so)
let next = /** @type {{ beat: number, media: number } | null} */ (null); // (a recording that was asked for: where it will begin, should it be over before it is seen)
const bar_ = (/** @type {number} */ beat) => (M.transport?.playing ? Math.ceil(beat / 4 - 1e-6) * 4 : beat);
let took = -1; // (the beat at which the tape in the machine began to be recorded: seen as it is recorded, and kept with it)
A.tapeHeard = () => { // (each status: os/app/wakes.js)
  const t = table(M.song), now = A.tapeNow(); if (now && now.state !== 'PLAY') off = false; if (off) return; if (!t || !M.onEngineOps || !now) return;
  const beat = (M.transport?.posSteps || 0) / 4; if (now.state === 'REC') { if (took < 0) { const since = (now.done || 0) * A.tapeSecs() * (M.song.bpm || 120) / 60; took = M.transport?.playing ? Math.max(0, t.lock === 'FREE' ? beat - since : Math.round((beat - since) / 4) * 4) : beat; } }
  else if (now.state !== 'PLAY') { took = -1; if (now.state === 'ARMED' && next) next.beat = bar_(beat); }
  if (now.state === 'PLAY' && next && (took >= 0 || (now.tape?.media > 0 && now.tape.media !== next.media))) { if (took < 0) took = next.beat; next = null; }
  if (now.state === 'PLAY' && took >= 0) { const v = Math.round(took * 1000) / 1000; took = -1; if ((t.took || 0) !== v) M.onEngineOps([{ op: 'set', path: ['tapeTable', 'took'], value: v }]); }
  const has = t.tape || null, is = now.state === 'PLAY' && now.tape && now.tape.media > 0 && !(t.arm >= 0) ? now.tape : null;
  if (!is || (has && has.media === is.media)) return;
  M.onEngineOps([{ op: 'set', path: ['tapeTable', 'tape'], value: clone(is) }]);
};

// ======================================================================= the commands
const open = (/** @type {CommandCtx} */ c) => !!table(c.s), NONE = 'Put a table in the song first';
/** a new recording is a new beginning: what a hand did to the marbles on the last is not done again @param {CommandCtx} c */
const forget = c => (table(c.s)?.flicks?.length ? [O.set(['tapeTable', 'flicks'], [])] : null);
const act = (/** @type {string} */ what, x = 0) => { M.flush(); return Promise.resolve(M.start ? M.start() : null).then(() => M.call('tableAct', what, x)).then(got => { if (got === 'FULL') Host.say('This device has no memory for a loop that long: it needs ' + A.tapeMegabytes() + ' MB. Make the path shorter, or the tape slower'); return null; }); };
const taped = () => { const n = A.tapeNow(); return !!n && n.state === 'PLAY'; };
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const at = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => table(c.s)?.things[a.k];
// ---- each part has a number that stays its own when others come and go, and is not given again: `no`, or on a table where none was
// given yet, its place in the list. The commands are told parts by it; the lists, the engine and the path go by their places
/** @param {any} t @returns {number[]} */
const numbers = t => { const l = t?.things || []; if (l.every((/** @type {any} */ x) => x.no == null)) return l.map((/** @type {any} */ _x, /** @type {number} */ i) => i); let next = Math.max(t.made || 0, ...l.map((/** @type {any} */ x) => (x.no ?? -1) + 1)); return l.map((/** @type {any} */ x) => x.no ?? next++); };
/** the table with every number written on it, and the next one to give @param {any} t */
const numbered = t => { const n = numbers(t); return { ...t, things: t.things.map((/** @type {any} */ x, /** @type {number} */ i) => (x.no === n[i] ? x : { ...x, no: n[i] })), made: Math.max(t.made || 0, ...n.map(v => v + 1)) }; };
/** a part's name with its number (t7), as one with its place (t3), and back. A head's is both @param {any} t @param {string} id */
const placeOf = (t, id) => (id?.[0] === 't' ? 't' + numbers(t).indexOf(+id.slice(1)) : id), nameOf = (/** @type {any} */ t, /** @type {string} */ id) => (id?.[0] === 't' ? 't' + numbers(t)[+id.slice(1)] : id);
/** a value set to what it is already changes nothing, and leaves no Undo @param {any} run */
const idle = run => (/** @type {any} */ x, /** @type {any[]} */ ...more) => { const l = run(x, ...more); return Array.isArray(l) && l.length && l.every(q => q?.op === 'set' && O.equal(O.get(x.s, q.path), q.value)) ? null : l; };
/** a command that is told a part by its number (k), as one that has its place @param {any} c */
const byNumber = c => {
  if (!c.args || !('k' in c.args) || /\.(head|clean)/.test(c.id)) return c;
  const as = (/** @type {CommandCtx} */ q, /** @type {any} */ a) => (a?.k == null ? a : { ...a, k: numbers(table(q.s)).indexOf(+a.k) }), of = { ...c };
  for (const f of ['when', 'whyNot', 'get', 'run', 'opts', 'on', 'label', 'tip']) if (typeof c[f] === 'function') of[f] = (/** @type {any} */ q, /** @type {any} */ a, /** @type {any[]} */ ...more) => c[f](q, as(q, a), ...more);
  if (c.gen) of.gen = (/** @type {any} */ q, /** @type {any} */ r) => { const a = c.gen(q, r); return a?.k == null ? a : { ...a, k: numbers(table(q.s))[a.k] ?? a.k }; };
  if (c.value) of.value = { ...c.value, path: (/** @type {any} */ q, /** @type {any} */ a) => c.value.path(q, as(q, a)) };
  return of;
};
/** a table strung another way (Path.stretch, Path.zigzag): what stands by the tape stays by the posts it was by @param {any} t @param {any} to */
const restring = (t, to) => {
  const was = Path.solve(t), is = Path.solve(to, to.ids), same = JSON.stringify(t.way) === JSON.stringify(to.way), move = (/** @type {any} */ x) => (same ? x : { ...x, at: Path.carry(was, is, x.at) }); // (threaded as it was, S88TapePath.clear carries them)
  return [O.set(['tapeTable', 'things'], to.things.map((/** @type {any} */ x) => (PLACED.includes(x.kind) ? move(x) : x))), O.set(['tapeTable', 'heads'], t.heads.map(move)), O.set(['tapeTable', 'way'], to.way), O.set(['tapeTable', 'start'], to.start),
    ...Object.entries(lasting(t, is.length)).map(([k, v]) => O.set(['tapeTable', k], v))];
};
/** one thing fewer: what is kept a length from another goes by its new name, or is let go @param {any[]} list @param {number} k */
const renamed = (list, k) => list.map((/** @type {any} */ x) => { const id = x.after; if (!id || id[0] !== 't' || +id.slice(1) < k) return x; const { after: _a, gap: _g, ...rest } = x; return +id.slice(1) === k ? rest : { ...x, after: 't' + (+id.slice(1) - 1) }; });
/** the thing k of a table where the loop comes out at a length that is on the grid, near where it is; null: moving it so changes nothing @param {any} T @param {number} k @param {string[]} ways */
const evened = (T, k, ways) => {
  const g = roundTo(T), cm = pace(T) / 16, long = (/** @type {any} */ x) => Path.solve({ ...T, things: swap(T, k, x) }).length; let x = T.things[k], l = long(x); const want = Math.max(4, g, Math.round(l / cm / g) * g) * cm;
  for (let i = 0; i < 9 && Math.abs(l - want) > 0.004; ++i) {
    const by = ways.map(w => (long({ ...x, [w]: x[w] + 0.05 }) - l) / 0.05), all = by.reduce((n, v) => n + v * v, 0); if (all < 0.03) return null; const f = clamp((want - l) / all, -30, 30);
    x = { ...x }; ways.forEach((w, n) => { x[w] = Math.round((x[w] + by[n] * f) * 1000) / 1000; }); l = long(x);
  }
  return Math.abs(l - want) < 0.05 ? x : null;
};
/** a thing put somewhere, and by the song's clock, if it is asked, to where the loop is an even length @param {any} T @param {number} k @param {any} x @param {string[]} ways @param {boolean} snap */
const brought = (T, k, x, ways, snap) => {
  if (snap && T.lock !== 'FREE' && (T.grid ?? 4) > 0) { const to = solid({ ...T, things: swap(T, k, x) }, T), at_ = to && evened(to, k, ways); if (at_) x = { ...x, ...Object.fromEntries(ways.map(w => [w, at_[w]])) }; }
  return [O.set(['tapeTable', 'things', k], x)];
};
/** what is to stand there: the rule above sees that it can @param {any[]} things */
const stood = things => [O.set(['tapeTable', 'things'], things)], swap = (/** @type {any} */ t, /** @type {number} */ k, /** @type {any} */ x) => t.things.map((/** @type {any} */ o, /** @type {number} */ i) => (i === k ? x : o));
A.tapeKit = { numbers, placeOf, nameOf, stepsOf, roundTo, solid: (/** @type {any} */ t, /** @type {any} */ was) => solid(t, was), swap, PLACED, table, open, NONE, pace, most, lasting, lengthOf, toHall };
const tooLong = () => { Host.say('That is all the tape there is: an hour of it'); };
/** the table drawn out or in until its path is so long @param {any} t @param {number} cm */
const fit = (t, cm) => restring(t, Path.stretch(t, clamp(cm, 1, most(t))));

// ---- what is wrong with a head (docs/TAPE-HEADS.md)
const HeadsAre = /** @type {any} */ (window).S88TapeHeads;
/** @type {Record<string, string>} */ const FAULTS = { worn: 'A groove worn in its face, and a wider gap: dull, and deaf to some highs', dirt: 'Oxide caked on it holds the tape off: muffled', cakes: 'How readily what the tape sheds sticks to it', tilt: 'Degrees out of line. The highs go, and the two sides come apart. A tape recorded on a tilted head is right on one tilted the same', magnet: 'The head is a magnet: hiss, and a little of the top gone from the tape at each pass', loose: 'It chatters and is thrown off the tape', crack: 'The contact opens and closes',
  left: 'The strength of the left side', right: 'The strength of the right side', hum: 'A bad earth', mains: 'The hum\u2019s mains, 50 or 60', cross: 'Each side is heard in the other', bias: 'The high tone that lets the tape take the sound. 1 is right: with less it is thin and broken up, with more it is dull', dc: 'How much of the bias is a constant field: noisy and bent. On an erase head, a permanent magnet', unsteady: 'Its oscillator comes and goes', drive: 'More into the tape, in dB' };
const states = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => HeadsAre.PRESETS[table(c.s)?.heads[a.k]?.kind || ''] || {};
/** the condition a head is in, by name, or '' when it has been set by hand @param {any} h */
A.tapeHeadState = h => { const is = { ...HeadsAre.GOOD, ...(h && h.set) }; return Object.entries(HeadsAre.PRESETS[h?.kind] || {}).find(([, p]) => Object.keys(HeadsAre.GOOD).every(q => Math.abs(is[q] - (/** @type {any} */ (p)[q] ?? HeadsAre.GOOD[q])) < 1e-6))?.[0] || ''; };

/** how often: the lengths there are names for, and their own seconds @param {string} own */
const rates = own => [{ label: own, value: 0 }, ...Time.LENGTHS.map((/** @type {any[]} */ [label, value]) => ({ label: label.toUpperCase(), value }))];
const pct = C.fmt.pct;
/** [name, key, label, tip, more] */
const value = (/** @type {string} */ key, /** @type {string} */ label, /** @type {string} */ tip, /** @type {any} */ v = {}, /** @type {any} */ o = {}) => ({
  id: 'room.tape.' + key, args: { value: 'num' }, label, noIcon: 'a value', tip, when: open, whyNot: NONE,
  gen: (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const n = /** @type {any} */ (Schema.at(['tapeTable', key])); return { value: r1(n.min + r() * (Math.min(n.max, 60) - n.min)) }; },
  value: { path: () => ['tapeTable', key], ...(/** @type {any} */ (Schema.at(['tapeTable', key])).t === 'int' && { map: (/** @type {any} */ n) => Math.round(+n || 0) }), ...v }, ...o });
const headValue = (/** @type {string} */ id, /** @type {string} */ key, /** @type {string} */ label, /** @type {string} */ tip, /** @type {any} */ v = {}) => ({
  id: 'room.tape.' + id, args: { k: 'int', value: 'num' }, label, noIcon: 'a value', tip, when: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !!table(c.s)?.heads[a.k], whyNot: 'There are four heads: 0 to 3',
  gen: (/** @type {CommandCtx} */ _c, /** @type {() => number} */ r) => ({ k: rnd(r, HEADS), value: key === 'at' ? r() : rnd(r, 100) }),
  value: { path: (/** @type {CommandCtx} */ _c, /** @type {CommandArgs} */ a) => ['tapeTable', 'heads', a.k, key], ...v } });
const thingValue = (/** @type {string} */ key, /** @type {string} */ label, /** @type {string} */ tip, /** @type {string[]} */ kinds, /** @type {any} */ v = {}) => ({
  id: 'room.tape.' + key, args: { k: 'int', value: 'num' }, label, noIcon: 'a value', tip,
  when: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => kinds.includes(at(c, a)?.kind), whyNot: 'Choose ' + (kinds[0] === 'MAGNET' ? 'a magnet' : kinds.length > 2 ? 'a log' : 'a hammer or a pinch'),
  gen: (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const l = (table(c.s)?.things || []).map((/** @type {any} */ t, /** @type {number} */ k) => (kinds.includes(t.kind) ? k : -1)).filter((/** @type {number} */ k) => k >= 0); return l.length ? { k: l[rnd(r, l.length)], value: rnd(r, 50) } : null; },
  value: { path: (/** @type {CommandCtx} */ _c, /** @type {CommandArgs} */ a) => ['tapeTable', 'things', a.k, key], ...v } });

C.defs('tapeTable', [
  { id: 'room.tape.use', args: { value: 'str?' }, label: 'TABLE', noIcon: 'a list', tip: 'Set out one of the starting tables. The tape on it stays', writes: ['tapeTable'],
    opts: () => TABLES.map(t => ({ label: t.name.toUpperCase(), value: t.id })), get: c => table(c.s)?.name || '',
    when: (_c, a) => a.value === undefined || TABLES.some(t => t.id === a.value), whyNot: 'No table of that name', gen: (_c, r) => ({ value: TABLES[rnd(r, TABLES.length)].id }),
    run: (c, a) => { const t = build(TABLES.find(t => t.id === a.value) || TABLES[0], table(c.s)); setOut = lies(t); return [O.set(['tapeTable'], t)]; } },
  { id: 'room.tape.remove', args: {}, label: 'PUT AWAY', icon: 'trash', tip: 'Take the table and its tape out of the song', writes: ['tapeTable'], when: open, whyNot: NONE, gen: () => ({}), run: () => [O.set(['tapeTable'], undefined)] },

  // ---- the tape
  { id: 'room.tape.record', args: {}, label: 'RECORD', icon: 'rec', tip: 'Record a new loop from the next bar, or now when nothing plays', when: open, whyNot: NONE, on: () => ['ARMED', 'REC'].includes(A.tapeNow()?.state), writes: ['tapeTable'], gen: () => ({}), run: c => { next = { beat: bar_((M.transport?.posSteps || 0) / 4), media: A.tapeNow()?.tape?.media || 0 }; act('RECORD'); return forget(c); } },
  { id: 'room.tape.dub', args: {}, label: 'OVERDUB', icon: 'plus', tip: 'Record on top of what is there, until pressed again', when: () => taped(), whyNot: 'Record a loop first', on: () => !!A.tapeNow()?.dub, run: () => act('DUB') },
  { id: 'room.tape.again', args: {}, label: 'START AGAIN', icon: 'undo', tip: 'Put back the tape as it was recorded, unworn', when: () => taped(), whyNot: 'Record a loop first', run: () => act('RESTART') },
  { id: 'room.tape.erase', args: {}, label: 'ERASE', icon: 'eraser', tip: 'Erase the tape and leave it as worn as it is. Start Again brings the recording back', when: () => taped(), whyNot: 'Record a loop first', run: () => act('ERASE') },
  { id: 'room.tape.clear', args: {}, label: 'TAKE THE TAPE OFF', icon: 'trash', tip: 'The table without its tape, ready for a new loop', writes: ['tapeTable'], when: c => open(c) && (!!table(c.s).tape || taped()), whyNot: 'There is no tape on it', gen: () => ({}),
    run: c => { off = taped(); next = null; took = -1; act('CLEAR'); return table(c.s).tape ? [O.set(['tapeTable', 'tape'], undefined), ...(table(c.s).took ? [O.set(['tapeTable', 'took'], 0)] : [])] : null; } },
  ...[['on', 'ON', 'studioTape', 'The table sounds, or is silent and at rest'], ['run', 'TURN', 'play', 'The tape turns, or stops as a tape does'], ['back', 'BACKWARDS', 'undo', 'Run the tape the other way. It slows, stops and comes up to speed again, and in bars it comes up on a beat. The heads come in the other order, a record head lays its sound the other way, and bark scrapes against the grain. A new take is always recorded forwards'], ['hold', 'HOLD', 'lock', 'The tape plays on, and nothing wears it: the logs and magnets rest'], ['always', 'ALWAYS TURN', 'loop', 'Turn when the song is stopped too, or only with the song']].map(([key, label, icon, tip]) => ({
    id: 'room.tape.' + key, args: { value: 'int?' }, label, icon, tip, writes: ['tapeTable'], when: open, whyNot: NONE, on: (/** @type {CommandCtx} */ c) => !!table(c.s)?.[key], gen: () => ({}),
    run: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => [O.set(['tapeTable', key], a.value == null ? (table(c.s)[key] ? 0 : 1) : a.value ? 1 : 0)] })),
  { id: 'room.tape.lock', args: { value: 'str' }, label: 'CLOCK', noIcon: 'a choice', tip: 'BARS: the song\u2019s. The motor follows its tempo, the loop is so many beats, and it stays in its place in the song however long it runs. FREE: its own. The loop is just as long as its tape', writes: ['tapeTable'], when: open, whyNot: NONE,
    opts: () => named(['BARS', 'FREE']), get: c => table(c.s)?.lock || 'BARS', gen: (_c, r) => ({ value: ['BARS', 'FREE'][rnd(r, 2)] }), run: (c, a) => { const t = { ...table(c.s), lock: a.value === 'FREE' ? 'FREE' : 'BARS' }; return [O.set(['tapeTable', 'lock'], t.lock), ...Object.entries(lasting(t, lengthOf(t))).map(([k, v]) => O.set(['tapeTable', k], v))]; } },
  { id: 'room.tape.bars', args: { value: 'num' }, label: 'BARS', noIcon: 'a value', tip: 'How many bars the loop is. A quarter is a beat, so 3.25 is thirteen beats. The table is drawn out or in until its path takes that much tape', writes: ['tapeTable'], when: open, whyNot: NONE, range: { min: 0.25, max: 1024, step: 0.25, def: 4 },
    get: c => table(c.s)?.bars ?? 4, gen: (_c, r) => ({ value: 1 + rnd(r, 16) }), run: (c, a) => { const t = table(c.s), n = Math.max(0.25, Math.min(Math.round(a.value * 16) / 16, Math.floor(most(t) / pace(t)))); return [...fit(t, n * pace(t)), O.set(['tapeTable', 'bars'], n)]; } },
  { id: 'room.tape.secs', args: { value: 'num' }, label: 'SECONDS', noIcon: 'a value', tip: 'How long a lap is. The table is drawn out or in until its path takes that much tape', writes: ['tapeTable'], when: open, whyNot: NONE, range: { min: 1, max: HOUR, step: 0.1, def: 16 },
    get: c => A.tapeSecs(c.s), gen: (_c, r) => ({ value: 5 + rnd(r, 600) }), run: (c, a) => { const t = table(c.s); return fit(t, a.value * (t.lock === 'FREE' ? t.speed : pace(t) * (c.s.bpm || 120) / 240)); } },
  { id: 'room.tape.more', args: { value: 'num', folds: 'int?' }, label: 'MORE TAPE', icon: 'plus', tip: 'Use up so many more metres of tape: posts it runs out to and back between. One fold is a single long run', writes: ['tapeTable'], when: c => open(c) && table(c.s).things.length + 3 <= THINGS, whyNot: 'A table has room for forty-eight things',
    gen: (_c, r) => ({ value: 5 + rnd(r, 100), folds: 1 + rnd(r, 4) }), run: (c, a) => {
      const t = table(c.s), was = lengthOf(t), cm = Math.min(most(t), was + Math.max(0.3, a.value) * 100); if (cm < was + 21) { tooLong(); return null; }
      const folds = clamp(Math.round(a.folds || Math.min(6, 2 + Math.floor(Math.log2(1 + (cm - was) / 800)))), 1, Math.floor((THINGS - t.things.length - 1) / 2)), to = Path.zigzag(t, cm, folds); return to ? restring(t, to) : null;
    } },
  { id: 'room.tape.speed', args: { value: 'num' }, label: 'SPEED', noIcon: 'a value', tip: 'How fast the tape runs. A slower tape loses more of its top. By BARS the table is drawn in or out to keep them; FREE, the loop turns slower and lower', writes: ['tapeTable'], when: c => open(c) && !(table(c.s).tape && table(c.s).lock !== 'FREE'), whyNot: 'By BARS a recorded loop keeps to the song. Choose FREE to change its speed', range: { min: 2, max: 80, step: 0.01, def: 19.05 },
    get: c => table(c.s)?.speed ?? 19.05, gen: (_c, r) => ({ value: 5 + rnd(r, 40) }), run: (c, a) => {
      const t = { ...table(c.s), speed: Math.round(clamp(a.value, 2, 80) * 100) / 100 }, set = O.set(['tapeTable', 'speed'], t.speed);
      if (t.lock !== 'FREE' && !t.tape) return [set, ...fit(t, t.bars * pace(t)), O.set(['tapeTable', 'bars'], t.bars)];
      return [set, ...(t.lock === 'FREE' ? Object.entries(lasting(t, Math.min(lengthOf(t), most(t)))).map(([k, v]) => O.set(['tapeTable', k], v)) : [])];
    } },
  { id: 'room.tape.later', args: { value: 'num?' }, label: 'RUN ON', icon: 'clipForward', tip: 'Let laps go by unheard, in seconds: the logs, magnets and heads do to the tape just what they would have done. Again, and it stops there', when: () => taped(), whyNot: 'Record a loop first', on: () => (A.tapeNow()?.later || 0) > 0, run: (_c, a) => act('LATER', clamp(a.value || 1, 0.01, 10000)) },
  value('cut', 'SPLICE', 'How long a cut joins the ends. A long one carries a held chord over, a short one keeps a beat sharp', { step: 0.005, fmt: (/** @type {number} */ v) => C.fmt.ms(v * 1000) }),
  value('level', 'LEVEL', 'How loud the tape is in the song', { fmt: pct }),
  value('hiss', 'HISS', 'The noise of the tape itself', { fmt: pct }),
  value('feed', 'FEED', 'How much of what the heads play goes back to a record head', { fmt: pct }),
  value('keep', 'KEEP', 'How much of what is there a record head leaves under what it writes', { fmt: pct }),
  value('seed', 'COATING', 'Which tape this is: where it is weak', { step: 1 }),
  value('tilt', 'TILT', 'How far the table leans, in degrees. A marble rolls down it', { step: 0.1, fmt: (/** @type {number} */ v) => r1(v) + '\u00b0' }),
  value('lean', 'LEANS TO', 'Which way it leans', { step: 1, fmt: (/** @type {number} */ v) => Math.round(v) + '\u00b0' }),
  value('rock', 'ROCKS', 'How long the lean takes to go once round the table. It keeps a marble rolling. 0: it stands still', { step: 0.1, fmt: (/** @type {number} */ v) => (v > 0 ? r1(v) + ' s' : 'Still') }),
  value('light', 'ROOM LIGHT', 'How bright the studio is', { fmt: pct }),
  { id: 'room.tape.rocks', args: { value: 'num' }, label: 'ROCKS IN TIME', noIcon: 'a choice', tip: 'The lean goes once round the table in so much of the song, and a marble with it. Or by its own seconds', writes: ['tapeTable'], when: open, whyNot: NONE,
    opts: () => rates('BY SECONDS'), get: c => table(c.s)?.rocks || 0, gen: (_c, r) => ({ value: [0, 4, 8, 16][rnd(r, 4)] }), run: (_c, a) => [O.set(['tapeTable', 'rocks'], clamp(+a.value || 0, 0, 1024))] },
  value('dish', 'DISH', 'How deep the table is hollowed. A marble circles in it', { fmt: pct }),
  { id: 'room.tape.arm', args: { value: 'num' }, label: 'TAKES BAR', noIcon: 'a value', tip: 'The song records the loop itself, each time it passes this bar. OFF: by hand', writes: ['tapeTable'], when: open, whyNot: NONE, get: c => table(c.s)?.arm ?? -1, range: { min: -1, max: 9999, step: 1, def: -1 },
    gen: (_c, r) => ({ value: rnd(r, 9) - 1 }), run: (_c, a) => [O.set(['tapeTable', 'arm'], clamp(Math.round(a.value), -1, 9999)), ...(a.value >= 0 && table(M.song)?.tape ? [O.set(['tapeTable', 'tape'], undefined)] : [])] },
  { id: 'room.tape.from', args: { value: 'int' }, label: 'RECORDS', noIcon: 'a list', tip: 'What the tape records: the whole song, one track, or nothing', writes: ['tapeTable'], when: open, whyNot: NONE,
    opts: c => [{ label: 'THE SONG', value: -1 }, ...c.s.tracks.map((/** @type {any} */ t, /** @type {number} */ i) => ({ label: t.name || 'TRACK ' + (i + 1), value: i })), { label: 'NOTHING', value: -2 }], get: c => table(c.s)?.from ?? -1,
    gen: (c, r) => ({ value: rnd(r, c.s.tracks.length + 2) - 2 }), run: (c, a) => [O.set(['tapeTable', 'from'], clamp(a.value | 0, -2, c.s.tracks.length - 1))] },
  { id: 'room.tape.send', args: { slot: 'int', value: 'num' }, label: (c, a) => 'TO ' + A.busName(c.s, a.slot), noIcon: 'a value', tip: 'How much of the tape goes to a bus of the song', when: (c, a) => open(c) && !!(c.s.buses || [])[a.slot], whyNot: c => (open(c) ? 'No such bus' : NONE),
    gen: (c, r) => (c.s.buses || []).length ? { slot: rnd(r, (c.s.buses || []).length), value: rnd(r, 100) } : null, value: { path: (_c, a) => ['tapeTable', 'sends', a.slot], fmt: pct } },

  // ---- the heads
  { id: 'room.tape.headKind', args: { k: 'int', value: 'str' }, label: 'HEAD', noIcon: 'a choice', tip: 'PLAY hears the tape. RECORD writes on it, ERASE wipes it. LOSS plays only what was lost since the play head before it', writes: ['tapeTable'], when: (c, a) => !!table(c.s)?.heads[a.k], whyNot: 'There are four heads: 0 to 3',
    opts: () => named(KINDS), get: (c, a) => table(c.s)?.heads[a.k]?.kind || 'OFF', gen: (_c, r) => ({ k: rnd(r, HEADS), value: KINDS[rnd(r, 5)] }), run: (_c, a) => (KINDS.includes(a.value) ? [O.set(['tapeTable', 'heads', a.k, 'kind'], a.value)] : null) },
  headValue('headAt', 'at', 'PLACE', 'How far round the loop the head stands: its delay. Moving it bends the pitch', { step: 0.001, map: (/** @type {number} */ v) => Math.round((v - Math.floor(v)) * 1e8) / 1e8 }),
  headValue('headLevel', 'level', 'HEAD LEVEL', 'How loud this head is, or how hard it writes or wipes', { fmt: pct }),
  headValue('headPan', 'pan', 'PAN', 'Where the head is heard, left to right', { fmt: C.fmt.pan }),
  { id: 'room.tape.headState', args: { k: 'int', value: 'str' }, label: 'CONDITION', noIcon: 'a list', tip: 'What is wrong with the head, or how its bias is set: a starting point for the settings', writes: ['tapeTable'], when: (c, a) => !!table(c.s)?.heads[a.k] && (a.value === undefined || !!states(c, a)[a.value]), whyNot: 'This kind of head has no such condition',
    opts: (c, a) => named(Object.keys(states(c, a))), get: (c, a) => A.tapeHeadState(table(c.s)?.heads[a.k]), gen: (c, r) => { const k = rnd(r, HEADS), l = Object.keys(states(c, { k })); return l.length ? { k, value: l[rnd(r, l.length)] } : null; },
    run: (c, a) => [O.set(['tapeTable', 'heads', a.k, 'set'], { ...HeadsAre.GOOD, ...states(c, a)[a.value] })] },
  { id: 'room.tape.headSet', args: { k: 'int', what: 'str', value: 'num' }, label: (_c, a) => ({ worn: 'WORN', dirt: 'DIRT', cakes: 'CAKES UP', tilt: 'OUT OF LINE', magnet: 'MAGNETISED', loose: 'LOOSE', crack: 'CRACKED', left: 'LEFT SIDE', right: 'RIGHT SIDE', hum: 'HUM', mains: 'MAINS', cross: 'LEAKS ACROSS', bias: 'BIAS', dc: 'CONSTANT BIAS', unsteady: 'UNSTEADY BIAS', drive: 'DRIVE' })[a.what || ''] || 'HEAD SETTING', noIcon: 'a value',
    tip: (_c, a) => FAULTS[a.what || ''] || 'One thing wrong with a head, or its bias', when: (c, a) => !!table(c.s)?.heads[a.k] && (a.what === undefined || a.what in HeadsAre.RANGES), whyNot: 'No such setting of a head',
    gen: (_c, r) => { const l = Object.entries(HeadsAre.RANGES), [what, [lo, hi]] = l[rnd(r, l.length)]; return { k: rnd(r, HEADS), what, value: Math.round((lo + r() * (hi - lo)) * 100) / 100 }; },
    value: { path: (_c, a) => ['tapeTable', 'heads', a.k, 'set', a.what || 'worn'], step: 0.01 } },
  { id: 'room.tape.clean', args: { k: 'int?' }, label: 'CLEAN', icon: 'eraser', tip: 'A cotton bud: take the oxide off a head, or off them all', writes: ['tapeTable'], when: open, whyNot: NONE, gen: (_c, r) => ({ k: rnd(r, HEADS) }),
    run: (c, a) => { act('CLEAN', a.k ?? -1); return table(c.s).heads.map((/** @type {any} */ h, /** @type {number} */ k) => ((a.k == null || a.k === k) && h.set?.dirt > 0 ? O.set(['tapeTable', 'heads', k, 'set', 'dirt'], 0) : null)).filter(Boolean); } },

  // ---- what stands on the table
  { id: 'room.tape.add', args: { kind: 'str', x: 'num?', y: 'num?', at: 'num?', z: 'num?' }, label: (_c, a) => 'ADD ' + (a.kind || 'POST'), icon: 'plus', tip: 'Put something on the table. A post holds the tape. A hook or a pulley holds it up from the ceiling, and a weight hangs in it. Logs of bark, sandpaper, stone, glass, felt, iron, tin, ice or honey, and a magnet, wear it. A marble, a lumpy wheel, a hammer, a sprung arm, a sticky roller and a pinch move it', writes: ['tapeTable'],
    when: (c, a) => open(c) && STANDS.includes(a.kind) && table(c.s).things.length < THINGS && (a.kind !== 'WEIGHT' || table(c.s).things.some(Path.hangs)), whyNot: (c, a) => (a.kind === 'WEIGHT' && open(c) ? 'Hang the tape from a hook or a pulley first' : 'A table has room for forty-eight things'), gen: (_c, r) => ({ kind: STANDS[rnd(r, STANDS.length)], x: r() * 80 - 40, y: r() * 40 - 20 }),
    run: (c, a) => {
      const t = table(c.s).made ? numbered(table(c.s)) : table(c.s), stood = (/** @type {any[]} */ things) => (t.made ? [O.set(['tapeTable', 'things'], [...things.slice(0, -1), { ...things.at(-1), no: t.made }]), O.set(['tapeTable', 'made'], t.made + 1)] : [O.set(['tapeTable', 'things'], things)]), path = Path.solve(t), given = a.x != null && a.y != null;
      const s = a.at != null ? a.at : given ? Path.nearest(path, a.x, a.y).s : 0.5, p = Path.point(path, s);
      if (a.kind === 'MARK' && a.at == null && t.lock !== 'FREE' && t.grid !== 0 && t.heads.some((/** @type {any} */ h) => h.kind !== 'OFF')) { const n = stepsOf(t, c.s.bpm), from = t.heads.find((/** @type {any} */ h) => h.kind !== 'OFF').at; return stood([...t.things, { kind: 'MARK', at: Time.one(from + Time.near(Time.gap(from, s, n), t.grid ?? 4) / n), ...fresh('MARK') }]); } // (on a beat)
      if (PLACED.includes(a.kind)) return stood([...t.things, { kind: a.kind, at: Math.round(s * 1e8) / 1e8, ...fresh(a.kind) }]);
      if (a.kind === 'MARBLE') { const on = t.things.filter(Path.wraps), n = t.things.filter((/** @type {any} */ x) => x.kind === 'MARBLE').length, q = fresh('MARBLE'), w = 2.4 * n, mid = (/** @type {'x' | 'y'} */ k) => on.reduce((/** @type {number} */ m, /** @type {any} */ x) => m + x[k], 0) / on.length; // (each sent its own way)
        return stood([...t.things, { kind: 'MARBLE', at: 0, ...q, x: r1(given ? a.x : mid('x') + 5 * n), y: r1(given ? a.y : mid('y')), vx: r1(q.vx * Math.cos(w) - q.vy * Math.sin(w)), vy: r1(q.vx * Math.sin(w) + q.vy * Math.cos(w)) }]); }
      if (Path.hangs({ kind: a.kind })) { // (over the tape's longest free length, or where it is asked for)
        const runs = path.parts.filter((/** @type {any} */ q) => !q.arc && (a.kind !== 'WEIGHT' || q.hung)), long = runs.reduce((/** @type {any} */ m, /** @type {any} */ q) => (!m || q.len > m.len ? q : m), null), s1 = a.at != null || given ? s : long ? (long.from + long.len / 2) / path.length : 0.5, p1 = Path.point(path, s1), [lo, hi] = HIGH[a.kind], z = a.z ?? (a.kind === 'WEIGHT' ? p1.z - 25 : fresh(a.kind).z);
        return stood([...t.things, { kind: a.kind, side: 1, at: s1 || 1e-5, ...fresh(a.kind), x: r1(clamp(given ? a.x : p1.x, -FAR, FAR)), y: r1(clamp(given ? a.y : p1.y, -FAR, FAR)), z: r1(clamp(z, lo, hi)) }]);
      }
      const side = LOGS.includes(a.kind) ? -1 : 1, r = Path.SIZE[a.kind]; // (a log leans in on the tape from outside, a post holds it out)
      const x = given ? a.x : p.x + p.uy * r * 0.4, y = given ? a.y : p.y - p.ux * r * 0.4;
      return stood([...t.things, { kind: a.kind, x: r1(clamp(x, -FAR, FAR)), y: r1(clamp(y, -FAR, FAR)), side, at: s || 1e-5, ...fresh(a.kind), ...(a.z != null && HIGH[a.kind] ? { z: r1(clamp(a.z, HIGH[a.kind][0], HIGH[a.kind][1])) } : {}) }]);
    } },
  { id: 'room.tape.take', args: { k: 'int' }, label: 'TAKE AWAY', icon: 'trash', tip: 'Take this off the table', writes: ['tapeTable'],
    when: (c, a) => { const t = at(c, a); return !!t && (!Path.wraps(t) || table(c.s).things.filter(Path.wraps).length > 2); }, whyNot: 'Two things at least hold the tape', gen: (c, r) => (open(c) && table(c.s).things.length > 3 ? { k: rnd(r, table(c.s).things.length) } : null),
    run: (c, a) => { const t = numbered(table(c.s)), things = t.things.filter((/** @type {any} */ _x, /** @type {number} */ i) => i !== a.k); return [...stood(renamed(things, a.k)), O.set(['tapeTable', 'made'], t.made), ...(t.flicks?.length ? [O.set(['tapeTable', 'flicks'], t.flicks.filter((/** @type {any} */ q) => q.k !== a.k).map((/** @type {any} */ q) => (q.k > a.k ? { ...q, k: q.k - 1 } : q)))] : []), ...(t.heads.some((/** @type {any} */ h) => h.after?.[0] === 't') ? [O.set(['tapeTable', 'heads'], renamed(t.heads, a.k))] : [])]; } },
  { id: 'room.tape.move', args: { k: 'int', x: 'num', y: 'num', snap: 'bool?' }, label: 'MOVE', noIcon: 'a drag', tip: 'Move what holds the tape, and the tape with it. The loop is as long as its path. It goes round what stands in its way, and tape it meets is pushed along. With snap, by the song\u2019s clock, it stops where the loop is an even length', writes: ['tapeTable'], when: (c, a) => Path.wraps(at(c, a)) || Path.free(at(c, a)), whyNot: 'Choose something that holds the tape',
    gen: (c, r) => { const k = (table(c.s)?.things || []).findIndex(Path.wraps); return k >= 0 ? { k, x: r() * 80 - 40, y: r() * 40 - 20 } : null; },
    run: (c, a) => {
      const T = table(c.s), t = T.things[a.k], x = r1(clamp(a.x, -FAR, FAR)), y = r1(clamp(a.y, -FAR, FAR));
      if (Path.free(t)) { const p = Path.clear({ ...T, things: T.things.map((/** @type {any} */ o) => (o === t ? { ...t, x, y, vx: 0, vy: 0 } : o)) }, T); return p ? [O.set(['tapeTable', 'things', a.k], p.things[a.k])] : null; } // (put down, it lies still: flick it)
      return brought(T, a.k, { ...t, x, y }, ['x', 'y'], !!a.snap);
    } },
  { id: 'room.tape.height', args: { k: 'int', value: 'num', snap: 'bool?' }, label: 'HEIGHT', noIcon: 'a value', tip: 'How high it holds the tape, over the floor. A weight hangs no higher than the tape would run without it. The loop is as long as its path, up and down too', writes: ['tapeTable'], when: (c, a) => !!HIGH[at(c, a)?.kind || ''], whyNot: 'Choose a post, a hook, a pulley or a weight', range: { min: 5.3, max: 225, step: 0.1, def: 60 },
    get: (c, a) => Path.height(at(c, a) || {}), gen: (c, r) => { const k = (table(c.s)?.things || []).findIndex((/** @type {any} */ t) => HIGH[t.kind]); return k >= 0 ? { k, value: 6 + rnd(r, 120) } : null; },
    run: (c, a) => { const t = at(c, a), [lo, hi] = HIGH[t.kind]; return brought(table(c.s), a.k, { ...t, z: r1(clamp(a.value, lo, hi)) }, ['z'], !!a.snap); } },
  { id: 'room.tape.pull', args: { cm: 'num', hold: 'bool?' }, label: 'PULL', noIcon: 'a hand', tip: 'Pull the tape by hand, so many centimetres on along its path, or back if less than nothing. It is let go then, unless the hand stays on it: hold. It is heard and worn as it goes, and in bars comes up to speed on a beat', when: () => taped(), whyNot: 'Record a loop first', gen: (_c, r) => ({ cm: rnd(r, 40) - 20 }),
    run: (_c, a) => { if (a.cm) act('ROCK', clamp(a.cm, -300, 300)); else if (a.hold) act('ROCK', 0); if (!a.hold) act('LETGO'); } },
  { id: 'room.tape.flick', args: { k: 'int', vx: 'num', vy: 'num' }, label: 'FLICK', noIcon: 'a hand', tip: 'Send a marble off, so many centimetres a second across and up. The song keeps when it was, and plays it again', writes: ['tapeTable'], when: (c, a) => at(c, a)?.kind === 'MARBLE', whyNot: 'Choose a marble',
    gen: (c, r) => { const k = (table(c.s)?.things || []).findIndex(Path.free); return k >= 0 ? { k, vx: r() * 160 - 80, vy: r() * 160 - 80 } : null; },
    run: (c, a) => {
      const t = table(c.s), n = A.tapeNow(), v = Math.min(1, 150 / (Math.hypot(a.vx, a.vy) || 1)), vx = r1(a.vx * v), vy = r1(a.vy * v); if (!taped()) return [O.set(['tapeTable', 'things', a.k], { ...t.things[a.k], vx, vy })]; // (no tape yet: it starts so)
      return [O.set(['tapeTable', 'flicks'], [...(t.flicks || []).slice(-63), { k: a.k, lap: Math.round((n.laps + 0.06 / A.tapeSecs()) * 1e6) / 1e6, vx, vy }])];
    } },
  { id: 'room.tape.size', args: { k: 'int', value: 'num' }, label: 'SIZE', noIcon: 'a value', tip: 'How thick it is. A thicker log brings the same bark round later', writes: ['tapeTable'], when: (c, a) => Path.wraps(at(c, a)), whyNot: 'Choose a post or a log', range: { min: 1.5, max: 12, step: 0.1, def: 4 },
    get: (c, a) => Path.radius(at(c, a) || {}), gen: (c, r) => { const k = (table(c.s)?.things || []).findIndex(Path.wraps); return k >= 0 ? { k, value: 2 + rnd(r, 8) } : null; },
    run: (c, a) => { const t = table(c.s); return stood(swap(t, a.k, { ...t.things[a.k], r: r1(clamp(a.value, 1.5, 12)) })); } },
  { id: 'room.tape.material', args: { k: 'int', value: 'str' }, label: 'MADE OF', noIcon: 'a choice', tip: 'Pine is broad plates and deep cracks, birch a few sharp lines, oak close ridges. Sandpaper cuts evenly and fast. A river stone wobbles. Glass squeals. Felt leaves dust. Rusty iron scrapes and prints noise. Tin hums. Ice melts and wets the tape. Honey holds it and lets go', writes: ['tapeTable'], when: (c, a) => LOGS.includes(at(c, a)?.kind), whyNot: 'Choose a log', opts: () => named(LOGS),
    get: (c, a) => at(c, a)?.kind || '', gen: (c, r) => { const k = (table(c.s)?.things || []).findIndex((/** @type {any} */ t) => LOGS.includes(t.kind)); return k >= 0 ? { k, value: LOGS[rnd(r, LOGS.length)] } : null; },
    run: (c, a) => { if (!LOGS.includes(a.value)) return null; const t = table(c.s); return stood(swap(t, a.k, { ...t.things[a.k], kind: a.value })); } },
  thingValue('press', 'PRESS', 'How hard it leans on the tape, or how strongly it moves it. A weight: how heavy. It pulls the whole loop tighter', [...LOGS, 'WEIGHT', 'MARBLE', 'CAM', 'HAMMER', 'ARM', 'ROLLER', 'PINCH'], { fmt: pct }),
  thingValue('rough', 'ROUGH', 'How sharp it is. A river stone: how far from round', LOGS, { fmt: pct }),
  thingValue('turn', 'FACE', 'Which side of the log the tape runs over. Turn it and the wear falls in another rhythm', LOGS, { fmt: (/** @type {number} */ v) => Math.round(v) + '\u00b0' }),
  thingValue('spin', 'TURNING', 'How fast it turns, in turns a minute', [...LOGS, 'CAM'], { step: 0.1, fmt: (/** @type {number} */ v) => r1(v) + ' rpm' }),
  thingValue('strength', 'STRENGTH', 'How strong the magnet is', ['MAGNET'], { fmt: pct }),
  thingValue('dist', 'HEIGHT', 'How near the tape it swings', ['MAGNET'], { step: 0.1, fmt: (/** @type {number} */ v) => r1(v) + ' cm' }),
  thingValue('period', 'SWING TIME', 'How long one swing of a magnet takes, or from tap to tap. Near a part of the loop\u2019s length, its marks fall in nearly the same places', PLACED, { step: 0.05, fmt: (/** @type {number} */ v) => Math.round(v * 100) / 100 + ' s' }),
  thingValue('swing', 'SWING', 'How far it swings to each side', ['MAGNET'], { step: 0.1, fmt: (/** @type {number} */ v) => r1(v) + ' cm' }),
  { ...thingValue('place', 'PLACE', 'Where along the tape a magnet hangs, or a hammer or a pinch stands', PLACED), value: { path: (/** @type {CommandCtx} */ _c, /** @type {CommandArgs} */ a) => ['tapeTable', 'things', a.k, 'at'], step: 0.001, map: (/** @type {number} */ v) => Math.round((v - Math.floor(v)) * 1e8) / 1e8 } },
  { id: 'room.tape.every', args: { k: 'int', value: 'num' }, label: 'IN TIME', noIcon: 'a choice', tip: 'How often it taps, turns or swings: once in so many sixteenths of the song, and always in its place in it, or by its own seconds', writes: ['tapeTable'], when: (c, a) => TIMED.includes(at(c, a)?.kind), whyNot: 'Choose what taps, turns or swings',
    opts: () => rates('BY SECONDS'), get: (c, a) => at(c, a)?.every || 0,
    gen: (c, r) => { const k = (table(c.s)?.things || []).findIndex((/** @type {any} */ t) => TAPS.includes(t.kind)); return k >= 0 ? { k, value: [0, 2, 4, 8, 16][rnd(r, 5)] } : null; }, run: (_c, a) => [O.set(['tapeTable', 'things', a.k, 'every'], clamp(+a.value || 0, 0, 1024))] },

  // ---- something to put on it
  { id: 'room.tape.chord', args: { value: 'str?' }, label: 'RECORD A CHORD', icon: 'chord', tip: 'Hold a chord in the song\u2019s key and record it on the loop', writes: ['tapeTable'], when: c => open(c) && canMake(), whyNot: 'Here, record what you play', opts: () => CHORDS.map(x => ({ label: x.name, value: x.id })), get: () => '', noGen: 1,
    run: (c, a) => makeChord(c, CHORDS.find(x => x.id === a.value) || CHORDS[0]) },
  { id: 'room.tape.drone', args: { value: 'str?' }, label: 'RECORD A DRONE', icon: 'T_OSC', tip: 'Record one of the Drone Lab\u2019s drones on the loop', writes: ['tapeTable'], when: c => open(c) && canMake() && !!drones(), whyNot: 'Here, record what you play', opts: () => (drones() ? drones().PRESETS.map((/** @type {any} */ p) => ({ label: p.name, value: p.id })) : []), get: () => '', noGen: 1,
    run: (c, a) => { const D = drones(), s = D.preset(a.value || 'cab55'); s.root = c.s.key || 0; return made(c, D.song(s), [[0, D.root(s), 100]], 6, (D.PRESETS.find((/** @type {any} */ p) => p.id === a.value) || { name: 'DRONE' }).name); } },
].map(byNumber).map((/** @type {any} */ c) => (c.gen ? c : { ...c, gen: () => (c.noGen || !c.writes ? null : {}) }))
  // (in a song with no table each says that, and what brings one, and not that a table is full or a head is wrong)
  .map((/** @type {any} */ c) => (c.id === 'room.tape.use' ? c : { ...c, ...(c.run ? { run: idle(c.run) } : {}), needs: (/** @type {any} */ x, /** @type {any} */ a) => (!open(x) ? ['room.tape.use', {}] : c.needs?.(x, a) || null), whyNot: (/** @type {any} */ x, /** @type {any} */ a) => (!open(x) ? NONE : typeof c.whyNot === 'function' ? c.whyNot(x, a) : c.whyNot) })));

// ======================================================================= a held sound, made off line and put on the tape
const canMake = () => !!(/** @type {any} */ (window).S88Web && /** @type {any} */ (window).S88Web.offline);
const drones = () => /** @type {any} */ (window).S88DroneVoices;
/** what a chord is played on: a sound low and one over it */
const CHORDS = [
  { id: 'PAD', name: 'SAWS AND GLASS', under: 'Drifting saw pad', over: 'Glass pad' },
  { id: 'CHOIR', name: 'VOICES', under: 'Ooh choir, cube', over: 'Aah choir, cube' },
  { id: 'REEDS', name: 'REEDS', under: 'Harmonium, model', over: 'Swelling partials' },
  { id: 'ANALOG', name: 'ANALOG', under: 'Huge analog pad', over: 'Halo pad, sampled' },
  { id: 'WALK', name: 'A SLOW WALK', under: 'Drifting saw pad', over: 'Ooh choir, cube', walks: 1 }, // (chord after chord, for a loop of minutes)
];
A.tapeChords = CHORDS;
/** a wide chord on the key, with its ninth: a minor eleventh, or a major ninth @param {any} s */
A.tapeChord = s => { const minor = /MINOR|DORIAN|PHRYGIAN|LOCRIAN|BLUES/.test(String(s.scale || 'MINOR')), root = 36 + (((s.key || 0) + 3) % 12) - 3; return (minor ? [0, 12, 19, 22, 26, 29, 36] : [0, 12, 19, 23, 26, 31, 40]).map(n => root + n); };
const patchOf = async (/** @type {string} */ name) => { const p = (await window.S88Drawers.ready('patches')).find((/** @type {any} */ x) => x.name === name); if (!p) throw new Error('no sound called ' + name); return clone(p.patch); };
const makeChord = async (/** @type {CommandCtx} */ c, /** @type {any} */ kind) => {
  const s = M.initSong(2), notes = A.tapeChord(c.s);
  s.tracks[0].patch = M.patch(await patchOf(kind.under)); s.tracks[1].patch = M.patch(await patchOf(kind.over));
  s.tracks.forEach((/** @type {any} */ t, /** @type {number} */ i) => { t.mode = 0; t.level = i ? 58 : 66; t.pan = 0; });
  if (kind.walks) { // (a chord every twenty seconds or so, each holding two notes of the one before)
    const minor = /MINOR|DORIAN|PHRYGIAN|LOCRIAN|BLUES/.test(String(c.s.scale || 'MINOR')), root = notes[0] + 12, secs = A.tapeSecs(), n = Math.max(2, Math.round(secs / 20)), at = (/** @type {number[]} */ l) => l.map(v => root + v);
    const CH = (minor ? [[-12, 0, 7, 14, 15, 22], [-16, -4, 3, 10, 15, 19], [-9, 3, 7, 14, 15, 22], [-14, -2, 5, 12, 14, 21], [-7, 0, 5, 12, 15, 20], [-16, 0, 3, 10, 14, 19], [-5, 2, 7, 12, 17, 22]] : [[-12, 0, 7, 14, 16, 23], [-15, -3, 4, 12, 16, 19], [-7, 0, 5, 12, 16, 21], [-10, 2, 5, 12, 14, 21], [-5, 2, 7, 12, 14, 23], [-15, 0, 4, 11, 16, 19], [-8, 4, 7, 14, 19, 23]]).map(at);
    let i = 0, seed = (table(c.s).seed || 88) * 7 + 1; const steps = Array.from({ length: n }, (_, k) => { if (k) { seed = (seed * 1103515245 + 12345) % 2147483648; i = (i + 1 + Math.floor(seed / 2147483648 * (CH.length - 1))) % CH.length; } return CH[k === n - 1 && i === 0 ? 1 : i]; });
    return made(c, s, steps.flatMap((l, k) => { const from = k * secs / n, to = (k + 1) * secs / n; return l.flatMap((v, j) => [[0, v, 74, from, to + 1.5], ...(j > 1 ? [[1, v + 12 * (j & 1), 50, from + 2 + j * 1.1, to]] : [])]); }), 6, 'WALK');
  }
  return made(c, s, [...notes.map((/** @type {number} */ n) => [0, n, 72]), ...notes.slice(1).map((/** @type {number} */ n) => [1, n + 12, 58])], 6, 'CHORD');
};
let making = 0;
/** song played on an engine of its own: a loop's length of it, and what came before for the splice. notes: [track, note, velocity, from, to] in
 *  seconds of the loop, or without them held all through. The sound goes over a part at a time, so a long loop is never here whole */
const made = async (/** @type {CommandCtx} */ c, /** @type {any} */ song, /** @type {number[][]} */ notes, /** @type {number} */ lead, /** @type {string} */ name) => {
  const id = ++making, W = /** @type {any} */ (window).S88Web, t = table(c.s), was = M.song.id;
  Host.say('Recording ' + name.toLowerCase());
  if (M.start) await M.start(); M.flush();
  const rate = M.sampleRate() || 48000, secs = A.tapeSecs(), before = Math.round(clamp(t.cut || 0.03, 0.005, Math.min(2, secs / 4)) * rate), n = Math.round(secs * rate), e = await W.offline(rate,song);
  song.bpm = M.song.bpm;
  if (e.call('setSong', JSON.stringify(song), 1) !== true) throw new Error('The sound did not start');
  e.call('transport', { mode: 'PATTERN' }); e.call('play');
  /** @type {[number, any[]][]} */ const todo = []; const last = Math.max(...notes.map(x => x[4] || 0));
  for (const [t0, v, vel, a, b] of notes) { if (a == null) todo.push([-lead, ['noteOn', t0, v, vel]]); else { todo.push([a, ['noteOn', t0, v, vel]], [b, ['noteOff', t0, v]]); if (b > secs - lead - 1 && last > 0) todo.push([Math.max(-lead, a - secs), ['noteOn', t0, v, vel]], [b - secs, ['noteOff', t0, v]]); } } // (the end of it comes round to its beginning)
  todo.sort((a, b) => a[0] - b[0]);
  // (how loud it is, heard first: the lead of what is held)
  const PART = 65536 * 2, gain = { peak: 0, g: 0 }, all = (before + n) * 2; let till = performance.now() + 24, media = 0, sent = 0, told = 0, next = 0, hold = new Float32Array(Math.min(all, PART * Math.min(23, Math.ceil(all / PART)))), fill = 0;
  const send = async () => { // (what is held, as whole parts)
    if (!gain.g) { gain.peak = hold.subarray(0, fill).reduce((m, v) => Math.max(m, Math.abs(v)), 0); gain.g = gain.peak > 0 ? Math.min(4, (sent + fill < all ? 0.45 : 0.6) / gain.peak) : 1; } // (half a minute of it, or all: room left for what is to come)
    for (let at = 0; at < fill; at += PART) { const x = hold.slice(at, Math.min(fill, at + PART)); for (let i = 0; i < x.length; ++i) { const v = x[i] * gain.g, a = Math.abs(v); x[i] = a > 0.8 ? Math.sign(v) * (0.8 + 0.19 * Math.tanh((a - 0.8) / 0.19)) : v; }
      const first = sent === 0; sent += x.length; media = await W.takePut(media, { name: 'TAPE: ' + name, rate, bpm: M.song.bpm, ...(all > PART * 40 ? { pack: 1 } : {}), ...(first ? {} : { more: 1 }), ...(sent < all ? { open: 1 } : {}) }, x); if (!(media > 0)) return false; }
    fill = 0; return true;
  };
  for (let at = -Math.ceil(lead * rate / 128) * 128; at < before + n; at += 128) {
    while (next < todo.length && todo[next][0] * rate <= at - before) e.call(...todo[next++][1]);
    const m = Math.min(128, before + n - at), [l, r] = e.process(at < 0 ? 128 : m);
    if (at >= 0) { for (let i = 0; i < m; ++i) { if (fill === hold.length) { if (!await send()) break; if (hold.length > PART) hold = new Float32Array(PART); } hold[fill++] = l[i]; hold[fill++] = r[i]; } if (sent && !(media > 0)) break; }
    if (performance.now() > till) {
      await new Promise(ok => setTimeout(ok, 0)); till = performance.now() + 24; if (id !== making || M.song.id !== was || !table(M.song)) { e.free(); return null; }
      if (secs > 45 && performance.now() - told > 1500) { told = performance.now(); Host.say('Recording ' + name.toLowerCase() + ': ' + Math.max(0, Math.floor(at / (before + n) * 100)) + '%'); }
    }
  }
  e.free(); if (!(sent && !(media > 0)) && fill) await send();
  if (!(media > 0)) { Host.say('There is no room for the recording: it needs ' + A.tapeMegabytes() + ' MB'); return null; }
  next = null; took = 0; /* (it is filmed from the song's first beat) */ M.flush(); await M.call('tablePut', media, before, t.lock === 'FREE' ? 0 : secs / (15 / M.song.bpm)); if (secs > 45) Host.say('Recorded');
  setTimeout(() => { if (A.audioGc) A.audioGc(); }, 2000); // (the engine keeps the loop as a take of its own: this one goes)
  return null;
};
})();
