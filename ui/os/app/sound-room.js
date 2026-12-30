// STELLATE 88 app: THE SOUND LESSONS' SURFACE (docs/THEORY-PLAN.md; the words are ui/spl/libraries/hear.spl, the lessons
// ui/spl/studios/theory-sound). A few exact sounds, and the settings of them you may move: the partials of one tone, two tones close
// together, a tone behind noise, a phrase near or far, fast notes that part into two lines, a sound that reaches one ear first, a glide
// with no end. Each is a SCENE: named values, and the tracks they make. All that is heard is the song's own (patches, notes and inserts),
// so what you end with goes in your song as it is. Every check is of a value you set, a thing you compared, or a tap you made.
//   a step   set {scene, v {name: value}}, move [names], parts (the partials are buttons), pick [{label, v}], and `to`: the values that do it
//   checks   within {k, lo, hi}   on [partials]   flips {part, n}   tried N   swept {k, by}   pulsed {n, on}   yours N   carried   (names of this surface's own: every surface is asked in turn)
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, U = window.S88State.U, O = window.S88Ops, E = window.S88Edits, Doc = window.S88Doc, L = window.S88L, W = window.S88World, D = window.S88D;
/** @typedef {Record<string, any>} Vals */
const wait = (/** @type {number} */ ms) => A.roomWait(ms);
const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));
const copy = (/** @type {any} */ x) => JSON.parse(JSON.stringify(x));
const step = () => /** @type {any} */ (A.roomStep()), mine = () => { const r = A.room(); return !!r && r.surface === 'sound' && !!U.room.id; };
const ln2 = Math.log2, midi = (/** @type {number} */ hz) => 69 + 12 * ln2(hz / 440), hzOf = (/** @type {number} */ n) => 440 * 2 ** ((n - 69) / 12);
/** the settings: how far each goes, by what steps, and its unit. log: equal turns are equal ratios */
const K = /** @type {Record<string, { lo: number, hi: number, by?: number, log?: number, unit: string }>} */ ({
  tilt: { lo: -18, hi: 0, by: 0.5, unit: 'dB' }, stretch: { lo: 0, hi: 100, by: 1, unit: '%' }, cut: { lo: 20, hi: 500, log: 1, unit: 'Hz' }, probe: { lo: 60, hi: 700, log: 1, unit: 'Hz' },
  a: { lo: 100, hi: 2000, by: 1, unit: 'Hz' }, b: { lo: 100, hi: 2500, by: 0.1, unit: 'Hz' }, drive: { lo: 0, hi: 100, by: 1, unit: '%' },
  noise: { lo: -60, hi: -18, by: 0.5, unit: 'dB' }, tone: { lo: -60, hi: -20, by: 0.5, unit: 'dB' }, toneHz: { lo: 300, hi: 4000, log: 1, unit: 'Hz' }, wide: { lo: 20, hi: 1200, log: 1, unit: 'Hz' }, dip: { lo: -14, hi: 0, by: 0.5, unit: 'dB' },
  level: { lo: -18, hi: 18, by: 0.5, unit: 'dB' }, low: { lo: 0, hi: 30, by: 0.5, unit: 'dB' }, room: { lo: 0, hi: 100, by: 1, unit: '%' }, air: { lo: 1500, hi: 16000, log: 1, unit: 'Hz' },
  gap: { lo: 0, hi: 18, by: 1, unit: 'st' }, ms: { lo: 80, hi: 320, by: 5, unit: 'ms' }, side: { lo: 0, hi: 100, by: 1, unit: '%' },
  time: { lo: -800, hi: 800, by: 10, unit: 'us' }, echo: { lo: 0, hi: 80, by: 1, unit: 'ms' }, ear: { lo: -15, hi: 15, by: 0.5, unit: 'dB' },
  speed: { lo: -12, hi: 12, by: 1, unit: 'oct' }, bell: { lo: 0, hi: 100, by: 1, unit: '%' },
});
const range = (/** @type {string} */ k) => { const s = step(), own = s && s.range && s.range[k]; return own ? Object.assign({}, K[k], { lo: own[0], hi: own[1] }) : K[k]; };

// ---- three small programs, for what no patch can do: noise of a known width, one sound at two times, a glide that never ends
const PROG = /** @type {Record<string, { knobs: string[], src: string }>} */ ({
  band: { knobs: ['HZ', 'WIDTH', 'LEVEL'], src: `effect "NOISE BAND"
  about "Noise around one pitch, as wide as you say, while a note is held."
  knob HZ = 50
  knob WIDTH = 50
  knob LEVEL = 40
  control HZ "Centre" exp 100 8000 "Hz" "The middle of the noise."
  control WIDTH "Width" exp 20 2000 "Hz" "How many Hz it covers."
  control LEVEL "Level" linear -60 0 "dB" "How loud all of it is."
  let q = clamp(0.785 * scaled(HZ) / scaled(WIDTH), 0.1, 128)
  let hiss = noise(88)
  let once = bandpass(hiss, scaled(HZ), q)
  let n = bandpass(once, scaled(HZ), q)
  let open = lag(trackGate, 0.004)
  let y = n * open * fromDb(scaled(LEVEL)) * 1.732 * sqrt(sr / 2 / scaled(WIDTH))
  left = left + y
  right = right + y
end` },
  ears: { knobs: ['TIME', 'LEVEL'], src: `effect "TWO EARS"
  about "The same sound in both ears, one of them later or louder. For headphones."
  knob TIME = 50
  knob LEVEL = 50
  control TIME "Time" linear -80 80 "ms" "Above 0 the left ear hears it later, below 0 the right."
  control LEVEL "Level" linear -15 15 "dB" "Above 0 the right ear hears it louder."
  line past = 0.1
  let x = (left + right) / 2
  let late = glide(max(0, scaled(TIME)) * sr / 1000, 0.002)
  let later = glide(max(0, 0 - scaled(TIME)) * sr / 1000, 0.002)
  let l = cubicTap(past, 4 + late)
  let r = cubicTap(past, 4 + later)
  write(past, x)
  left = l * fromDb(scaled(LEVEL) * -0.5)
  right = r * fromDb(scaled(LEVEL) * 0.5)
end` },
  endless: { knobs: ['SPEED', 'BELL', 'VOICES', 'KEYS', 'LEVEL'], src: `effect "ENDLESS GLIDE"
  about "Nine tones an octave apart glide together. Each is silent at both ends, so the glide has no end."
  knob SPEED = 62
  knob BELL = 100
  knob VOICES = 100
  knob KEYS = 0
  knob LEVEL = 60
  control SPEED "Speed" linear -24 24 "" "Octaves a minute, up or down."
  control BELL "Bell" linear 0 100 "%" "How softly the ends are hidden."
  control LEVEL "Level" linear -60 0 "dB" "How loud all of it is."
  switch VOICES "All nine" "Off, one tone is heard alone."
  switch KEYS "From the keys" "On, the keys choose the pitch and nothing glides."
  state at = 0
  let gate = trackGate
  let open = lag(gate, 0.0015)
  at = at + scaled(SPEED) / 60 / sr * gate
  at = at - 9 * floor(at / 9)
  let key = max(0, trackNote) / 12
  let place = at
  if KEYS > 0.5
    place = key - floor(key)
  end
  let curve = 0.06 + 1.94 * BELL
  let sum = 0
  for i in 0..9
    state turn = 0
    let x = i + place
    x = x - 9 * floor(x / 9)
    turn = turn + 20 * exp2(x) / sr
    turn = turn - floor(turn)
    let bell = pow(0.5 - 0.5 * cosTurns(x / 9), curve)
    let on = VOICES
    if i == 3
      on = 1
    end
    sum = sum + sinTurns(turn) * bell * on
  end
  let y = sum * open * fromDb(scaled(LEVEL)) * (0.2 + 0.2 * BELL)
  left = left + y
  right = right + y
end` } });
const made = /** @type {Record<string, any>} */ ({}), program = (/** @type {string} */ k) => made[k] || (made[k] = /** @type {any} */ (window.S88Effect).from(PROG[k].src).prog);
const expo = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => clamp(ln2(v / lo) / ln2(hi / lo) * 100, 0, 100), lin = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => clamp((v - lo) / (hi - lo) * 100, 0, 100);

// ---- what a scene is made of: parts, each a track with a patch of its own, or one of the library's
/** @typedef {{ name: string, patch?: any, sound?: string, db: number, notes: any[], pan?: number, sends?: number[], eq?: any, prog?: string, p?: number[], keep?: boolean }} SoundPart */
const note = (/** @type {number} */ s, /** @type {number} */ n, /** @type {number} */ l, v = 100) => M.note({ s, n, l, v });
const op = (/** @type {any} */ o) => Object.assign({ type: 'OSC', wave: 0, level: 100, vel: 0, env: { a: 15, d: 0, s: 100, r: 60 } }, o), plain = (/** @type {any[]} */ ops, /** @type {any} */ o = {}) => Object.assign({ filter: 0, cut: 127, width: 0, slop: 0, drive: 0, ops: ops.map(op) }, o);
const off = (/** @type {number} */ hz, /** @type {number} */ n) => clamp(1200 * ln2(hz / hzOf(n)), -2400, 2400);
const FULL = -12.4; // (one sine at full level, its peak in dBFS: measured in the engine)
/** the partials' levels, of 100 together. All eight have one loudness however they lean, and one taken out leaves the rest as they were @param {Vals} v */
const amps = v => { const all = Array.from({ length: 8 }, (_, i) => (i + 1) ** (v.tilt / 6.0206)), k = 35 / Math.sqrt(all.reduce((a, x) => a + x * x, 0)); return all.map((x, i) => v.p[i] ? x * k : 0); };
const stretchY = (/** @type {number} */ s) => s / 100 * 127, partialHz = (/** @type {number} */ hz, /** @type {number} */ n, /** @type {number} */ s) => n * hz * Math.sqrt(1 + 0.004 * (s / 100) ** 2 * n * n); // (src/stellate88/Additive.cpp)
const rich = (/** @type {number} */ level = 100) => ({ type: 'ADD', level, partials: [1, 2, 3, 4, 5, 6].map(k => 36 / k).concat(Array(10).fill(0)), pos: 64 }); // (six partials, each softer by its number)
const TUNE = [[0, 45, 3], [4, 52, 3], [8, 57, 3], [12, 55, 3], [16, 52, 3], [20, 50, 3], [24, 45, 7]]; // (a phrase to hear a sound you made on: our own)
const phrase = (by = 0) => TUNE.map(([s, n, l]) => note(s, n + by, l));
const eqAt = (/** @type {any} */ o) => Object.assign(M.EQ_DEFAULTS(), { on: 1 }, o), eqFind = (/** @type {(v: number) => number} */ f, /** @type {number} */ hz) => { let best = 1; for (let v = 1; v <= 127; v += 0.5) if (Math.abs(ln2(f(v) / hz)) < Math.abs(ln2(f(best) / hz))) best = v; return best; };
const TWINKLE = [[0, 60], [1, 60], [2, 67], [3, 67], [4, 69], [5, 69], [6, 67, 2], [8, 65], [9, 65], [10, 64], [11, 64], [12, 62], [13, 62], [14, 60, 2]], JACQUES = [[0, 60], [1, 62], [2, 64], [3, 60], [4, 60], [5, 62], [6, 64], [7, 60], [8, 64], [9, 65], [10, 67, 2], [12, 64], [13, 65], [14, 67, 2]];

/** each scene: what it starts from, and what it makes. bpm and len are the song's; every part is keyed to its place
 * @type {Record<string, { v: Vals, make: (v: Vals) => { bpm: number, len: number, parts: SoundPart[] } }>} */
const SCENES = {
  // one tone of eight partials, held or on a phrase, with a plain tone after it to compare (probe)
  tone: { v: { p: [1, 1, 1, 1, 1, 1, 1, 1], tilt: -6, stretch: 0, cut: 20, probe: 0, play: 'held' }, make: v => {
    const p = amps(v), held = v.play === 'held', with2 = held && v.probe > 0, parts = /** @type {SoundPart[]} */ ([{ name: 'TONE', keep: true, db: -5, patch: plain([{ type: 'ADD', partials: p.concat(Array(8).fill(0)), pos: 64, posY: stretchY(v.stretch), env: { a: 25, d: 0, s: 100, r: 120 } }]), notes: held ? [note(0, 45, with2 ? 9 : 14)] : phrase(), eq: v.cut > 21 ? eqAt({ cut: eqFind(M.eqCutHz, v.cut) }) : null }]);
    if (with2) parts.push({ name: 'PLAIN TONE', db: -10, patch: plain([{ fine: off(v.probe, 56) }]), notes: [note(10, 56, 5)] });
    return { bpm: held ? 60 : 96, len: held ? 16 : 32, parts }; } },
  // two tones held together. split: one for each ear. drive: an amplifier pushed hard. probe: a plain tone after them
  pair: { v: { a: 220, b: 222, rich: 0, split: 0, drive: 0, probe: 0, play: 'held', db: -14 }, make: v => {
    const n = Math.round(midi(v.a)), one = (/** @type {number} */ hz, /** @type {number} */ pan) => Object.assign(v.rich ? rich() : {}, { fine: off(hz, n), pan: v.split ? pan : 0 }), held = v.play === 'held', with2 = held && v.probe > 0;
    const parts = /** @type {SoundPart[]} */ ([{ name: 'TWO TONES', keep: true, db: v.db + Math.min(6, v.drive * 0.15) - (v.split ? 5.6 : 0), patch: plain([one(v.a, -100), one(v.b, 100)], { drive: v.drive * 1.27 }), notes: held ? [note(0, n, with2 ? 9 : 256)] : phrase(n - 45 - (n > 69 ? 12 : 0)) }]);
    if (with2) parts.push({ name: 'PLAIN TONE', db: v.db - 8, patch: plain([{ fine: off(v.probe, 57) }]), notes: [note(10, 57, 5)] });
    return { bpm: held ? 60 : 96, len: held ? (with2 ? 16 : 256) : 32, parts }; } },
  // a plain tone that comes and goes, and noise: over all of it, or only where the tone has stopped (gaps). Levels are RMS, dB under full
  mask: { v: { tone: -42, toneHz: 1000, noise: -28, noiseHz: 1000, wide: 160, even: 0, gaps: 0 }, make: v => {
    const n = Math.round(midi(v.toneHz) / 12) * 12, db = v.noise + (v.even ? 10 * Math.log10(v.wide / 160) : 0); // (even: as strong in every Hz, so wider is more)
    return { bpm: v.gaps ? 150 : 90, len: 16, parts: [
      { name: 'TONE', keep: true, db: v.tone + 3.01 - FULL, patch: plain([{ fine: off(v.toneHz, n), env: { a: 12, d: 0, s: 100, r: 12 } }]), notes: v.gaps ? [note(0, n, 6), note(8, n, 6)] : [0, 4, 8, 12].map(s => note(s, n, 2)) },
      { name: 'NOISE', keep: true, db: 0, patch: plain([{ level: 0, env: { a: 0, d: 0, s: 100, r: 5 } }]), notes: v.gaps ? [note(6, 60, 2), note(14, 60, 2)] : [note(0, 60, 16)], prog: 'band', p: [expo(v.noiseHz, 100, 8000), expo(v.wide, 20, 2000), lin(db, -60, 0)] }] }; } },
  // a tune with chords over it: make a hole in the chords, or lift the tune out
  mix: { v: { dip: 0, up: 0, tune: 1 }, make: v => ({ bpm: 92, len: 32, parts: [
    { name: 'CHORDS', keep: true, db: -19, patch: plain([{ wave: 2 }, { wave: 2, fine: 7 }], { filter: 1, cut: 92, keytrack: 0 }), notes: [[0, 60, 64, 67, 71], [16, 57, 60, 64, 67]].flatMap(([s, ...l]) => l.map(n => note(s, n, 15))), eq: eqAt({ mid: 64 + v.dip / 15 * 64, midF: eqFind(M.eqMidHz, 620), midQ: 45 }) },
    ...(v.tune ? [{ name: 'TUNE', keep: true, db: -29, patch: plain([{ type: 'ADD', partials: [70, 14, 5].concat(Array(13).fill(0)), pos: 64, env: { a: 30, d: 0, s: 100, r: 120 } }]), notes: [[0, 76, 3], [4, 74, 3], [8, 71, 3], [12, 74, 3], [16, 72, 3], [20, 71, 3], [24, 69, 7]].map(([s, n, l]) => note(s, n + v.up, l)) }] : [])] }) },
  // a phrase and the same again, louder or softer (level); or once, in a room (room), with its high part worn off (air)
  near: { v: { level: 0, again: 1, room: 0, air: 16000 }, make: v => { const line = (/** @type {number} */ at) => [[0, 64, 2], [2, 67, 2], [4, 72, 6]].map(([s, n, l]) => note(at + s, n, l)), eq = v.air < 15500 ? eqAt({ top: eqFind(M.eqTopHz, v.air) }) : null, sends = [0, 0, v.room * 0.7];
    return { bpm: 100, len: 32, parts: v.again ? [{ name: 'FIRST', sound: 'Harp, model', db: -13, notes: line(0) }, { name: 'SECOND', keep: true, sound: 'Harp, model', db: -13 + v.level, notes: line(16) }] : [{ name: 'PHRASE', keep: true, sound: 'Harp, model', db: -13 + v.level, notes: line(0).concat(line(16)), eq, sends }] }; } },
  // a tone at 1000 Hz, then one at 100 Hz that is so many dB stronger
  equal: { v: { low: 0 }, make: v => ({ bpm: 90, len: 16, parts: [{ name: 'HIGH', db: -44 - FULL, patch: plain([{ fine: off(1000, 83), env: { a: 30, d: 0, s: 100, r: 60 } }]), notes: [note(0, 83, 6)] }, { name: 'LOW', keep: true, db: -44 + v.low - FULL, patch: plain([{ fine: off(100, 43), env: { a: 30, d: 0, s: 100, r: 60 } }]), notes: [note(8, 43, 6)] }] }) },
  // low high low, rest: one line or two. tunes: two songs whose notes take turns, the second lifted by GAP
  stream: { v: { gap: 2, ms: 110, other: 0, side: 0, tunes: 0, base: 64 }, make: v => {
    const short = (/** @type {boolean} */ bright) => plain([{ type: 'ADD', partials: (bright ? [12, 0, 16, 0, 18, 0, 16, 0, 12, 0, 8] : [44, 8, 4]).concat(Array(16).fill(0)).slice(0, 16), pos: 64, env: { a: 6, d: 0, s: 100, r: 25 } }]), line = (/** @type {number[][]} */ l, /** @type {number} */ at, /** @type {number} */ up) => l.flatMap(([s, n, k = 1]) => Array.from({ length: k }, (_, i) => note((s + i) * 2 + at, n + up, 0.85)));
    return { bpm: M.bpmIn(15000 / v.ms), len: v.tunes ? 32 : 16, parts: [
      { name: v.tunes ? 'FIRST TUNE' : 'LOW', keep: true, db: -6, pan: -v.side, patch: short(false), notes: v.tunes ? line(TWINKLE, 0, 0) : [0, 2, 4, 6, 8, 10, 12, 14].map(s => note(s, v.base, 0.85)) },
      { name: v.tunes ? 'SECOND TUNE' : 'HIGH', keep: true, db: -6, pan: v.side, patch: short(!!v.other), notes: v.tunes ? line(JACQUES, 1, v.gap) : [1, 5, 9, 13].map(s => note(s, v.base + v.gap, 0.85)) }] }; } },
  // an example of the shelf, with its own sounds. half: 0 all its notes, 1 those under SPLIT, 2 those from there up
  shelf: { v: { id: '', half: 0, split: 57, db: -8 }, make: v => { const x = /** @type {any} */ (W.get(v.id)), q = W.score(x); return { bpm: x.bpm, len: q.len, parts: q.parts.map((/** @type {any} */ p) => ({ name: p.name, sound: p.sound, keep: true, db: v.db, notes: p.notes.filter((/** @type {any} */ n) => !v.half || (v.half === 1 ? n.n < v.split : n.n >= v.split)).map((/** @type {any} */ n) => note(n.s, n.n, n.l, n.v)) })) }; } },
  // one sound in two ears: how much sooner, how much louder. src: 0 a plucked phrase, 1 a low tone, 2 a high one
  // Leave one sixteenth (150 ms) for the insert to fade from dry before either ear hears the attack.
  ears: { v: { time: 0, echo: 0, ear: 0, src: 0 }, make: v => ({ bpm: 100, len: 16, parts: [{ name: 'TWO EARS', keep: true, db: v.src ? -12 : -3,
    patch: v.src ? plain([{ env: { a: 90, d: 0, s: 100, r: 90 } }]) : plain([{ type: 'ADD', partials: [30, 20, 14, 11, 9, 7, 6, 5, 4, 3, 3, 2, 2, 2, 1, 1], pos: 80, env: { a: 0, d: 700, s: 0, r: 120 } }]),
    notes: v.src ? [1, 9].map(s => note(s, v.src === 1 ? 62 : 98, 6)) : [[1, 57], [4, 64], [7, 69], [9, 57], [12, 67], [15, 64]].map(([s, n]) => note(s, n, 2)), prog: 'ears', p: [lin(v.time / 1000 - v.echo, -80, 80), lin(v.ear, -15, 15)] }] }) },
  // tones an octave apart that glide together. mode: 0 a glide, 1 the twelve keys as stairs, 2 two notes half an octave apart, from the key PC
  endless: { v: { speed: 6, bell: 100, all: 1, mode: 0, pc: 0 }, make: v => ({ bpm: v.mode ? 60 : 64, len: v.mode === 1 ? 32 : v.mode === 2 ? 16 : 256, parts: [{ name: 'ENDLESS', keep: true, db: 0, patch: plain([{ level: 0, env: { a: 0, d: 0, s: 100, r: 5 } }]),
    notes: v.mode === 1 ? Array.from({ length: 12 }, (_, i) => note(i * 2, 60 + i, 1.7)).concat([note(24, 60, 6)]) : v.mode === 2 ? [note(0, 60 + v.pc, 2.5), note(3, 60 + (v.pc + 6) % 12, 2.5), note(8, 60 + v.pc, 2.5), note(11, 60 + (v.pc + 6) % 12, 2.5)] : [note(0, 60, 256)], prog: 'endless', p: [lin(v.speed, -24, 24), v.bell, v.all ? 100 : 0, v.mode ? 100 : 0, lin(-20, -60, 0)] }] }) },
};

/** what is going on: the scene, its values, what they were when the step began, what you have compared, your taps */
const st = { scene: '', v: /** @type {Vals} */ ({}), from: /** @type {Vals} */ ({}), keep: /** @type {Vals | null} */ (null), was: -1, kept: false, tried: new Set(), flips: 0, lo: 0, hi: 0, raw: /** @type {number[]} */ ([]), good: 0, near: /** @type {number | null} */ (null), flash: 0, text: '' };
const SLOTS = 3; // (no scene has more parts)
let empty = /** @type {any} */ (null);
const pattern = (/** @type {number} */ len, /** @type {any[]} */ notes) => Object.assign(copy(empty.patterns[0]), { name: 'A', len, notes });
/** a part as a track of a song, its program at K of the song's @param {SoundPart} q @param {number} len @param {number} prog @param {number} i */
function track(q, len, prog, i) {
  const lib = q.sound ? L.presetNamed('patches', q.sound) : null, patch = M.patch(lib && L.patchFrom ? L.patchFrom(lib) : q.patch), own = lib ? patch.gain || 0 : 0, db = own + q.db;
  patch.gain = clamp(db, -24, 24); const tr = copy(empty); // (under the trim's reach the fader does the rest: its law is the square of its place)
  const chain = q.prog ? M.gridOf(null, [M.insert({ type: 'USER', prog, mix: 100, on: 1, p: (q.p || []).concat(Array(Math.max(0, 4 - (q.p || []).length)).fill(50)) })]) : { inserts: [] };
  Object.assign(tr, { name: q.name, patch, pan: q.pan || 0, level: db < -24 ? 80 * 10 ** ((db + 24) / 40) : 80, sends: tr.sends.map((/** @type {number} */ x, /** @type {number} */ k) => (q.sends || [])[k] || 0), ...chain, cur: 0, div: 1, color: M.COLORS[i % 8] });
  if (q.eq) tr.eq = q.eq; else delete tr.eq;
  tr.patterns = [pattern(len, q.notes)]; return tr;
}
/** the scene as it stands now, in the lesson's song: only what is different is written, so a held note goes on */
function lay() {
  const sc = SCENES[st.scene]; if (!sc) return; const x = sc.make(st.v), ops = /** @type {Op[]} */ ([]), s = M.song, names = [...new Set(x.parts.map(q => q.prog).filter(Boolean))];
  const micro = names.map(k => program(/** @type {string} */ (k))), same = (/** @type {any} */ a, /** @type {any} */ b) => JSON.stringify(a) === JSON.stringify(b);
  if (!same((s.micro || []).map((/** @type {any} */ m) => m.name), micro.map(m => m.name))) ops.push(O.set(['micro'], copy(micro)));
  for (let i = 0; i < SLOTS; ++i) { const q = x.parts[i], tr = q ? track(q, x.len, names.indexOf(q.prog), i) : copy(empty), now = s.tracks[i]; if (same(now, tr)) continue; const deep = now && same(now.patterns, tr.patterns) && Object.keys(tr).every(k => k in now) && Object.keys(now).every(k => k in tr);
    if (deep) { for (const k of Object.keys(tr)) if (!same(now[k], tr[k])) ops.push((k === 'patch' || k === 'kit' ? O.replaceSound : O.set)(['tracks', i, k], tr[k])); } else ops.push(O.replaceSound(['tracks', i], tr)); }
  if (s.bpm !== x.bpm) ops.push(O.set(['bpm'], x.bpm)); s.sections.forEach((q, k) => { if (q.bars !== Math.max(1, x.len / 16)) ops.push(O.set(['sections', k, 'bars'], Math.ceil(x.len / 16))); });
  if (ops.length) A.roomDispatch(ops, { label: 'THE SOUND', history: false });
}
/** @param {any} x a step's set */
function set(x) { if (!x || !x.scene && !x.v) return; const going1 = going(), next = x.scene && x.scene !== st.scene; if (x.scene) { st.scene = x.scene; st.v = copy(SCENES[x.scene].v); } Object.assign(st.v, copy(x.v || {})); if (next && going1) A.roomExec('transport.stop'); lay(); if (next && going1) go(); }
const put = (/** @type {Vals} */ v) => { Object.assign(st.v, v); lay(); };
const going = () => A.playing() || (!!A.chart && A.chart().state === 'PLAYING');
let soon = 0;
function cancelStart() {
  clearTimeout(soon);
  soon = 0;
}
/** the music on, a tenth of a second from now: a song that comes with its own PLAY is heard before its gain has come down, and thumps */
const go = () => {
  if (going() || soon) return;
  soon = setTimeout(() => {
    soon = 0;
    if (!mine() || going() || (U.room.paused && U.room.phase !== 'show')) return;
    if (!C.describe('transport.loop').on) C.exec('transport.loop', {});
    C.exec('transport.play');
  }, 100);
};

// ---- what is counted
/** values worked out from the others, so that a check can speak of what is heard: two tones' beats, how far apart they are */
const DERIVED = /** @type {Record<string, { get: (v: Vals) => number, lo: number, hi: number, unit: string }>} */ ({
  beats: { get: v => Math.abs(v.b - v.a), lo: 0, hi: 12, unit: 'BEATS A SECOND' }, apart: { get: v => v.b - v.a, lo: 0, hi: 200, unit: 'Hz APART' },
  fifth: { get: v => Math.abs(3 * v.a - 2 * v.b), lo: 0, hi: 12, unit: 'BEATS A SECOND' }, over: { get: v => v.tone - v.noise, lo: -30, hi: 30, unit: 'dB OVER THE NOISE' }, under: { get: v => v.noise - v.tone, lo: -30, hi: 30, unit: 'dB OVER THE TONE' },
  third: { get: v => 2 * v.a - v.b, lo: 0, hi: 300, unit: 'Hz, THE LOW TONE' },
});
const UNIT = /** @type {Record<string, string>} */ ({ st: 'SEMITONES', oct: 'OCTAVES A MINUTE' });
const read = (/** @type {string} */ k) => DERIVED[k] ? DERIVED[k].get(st.v) : +st.v[k], round = (/** @type {number} */ v) => Math.abs(v) < 20 ? Math.round(v * 10) / 10 : Math.round(v);
/** where a value stands along its travel, 0 to 1 @param {string} k @param {number} v */
const along = (k, v) => { const r = DERIVED[k] || range(k), w = clamp(v, r.lo, r.hi); return /** @type {any} */ (r).log ? ln2(w / r.lo) / ln2(r.hi / r.lo) : (w - r.lo) / (r.hi - r.lo); };
/** how far a plain tone is from what it is to match: the nearest of them, in semitones @param {number[]} to */
const miss = to => to.map(hz => 12 * ln2(st.v.probe / hz)).sort((a, b) => Math.abs(a) - Math.abs(b))[0];
const parts = () => (st.v.p || []).map((/** @type {number} */ x, /** @type {number} */ i) => x ? i + 1 : 0).filter(Boolean);
const changes = () => Object.keys(st.v).reduce((n, k) => n + (k === 'p' ? st.v.p.filter((/** @type {number} */ x, /** @type {number} */ i) => x !== (st.from.p || [])[i]).length : st.v[k] === st.from[k] ? 0 : K[k] ? +(Math.abs(along(k, st.v[k]) - along(k, st.from[k])) > 0.04) : 1), 0);
/** the seconds between two beats of what is to be tapped */
const every = (/** @type {any} */ on) => on === 'high' ? st.v.ms * 4 / 1000 : 1 / Math.max(0.05, read('beats'));
/** a tap: is it as far from the last one as the beats are from each other? @param {number} [now] in ms */
function tap(now = performance.now()) {
  st.flash = Date.now(); const s = step(), c = s && s.check && s.check.pulsed; if (!c) return; const last = st.raw[st.raw.length - 1]; st.raw.push(now); if (st.raw.length > 9) st.raw.shift(); if (last == null) return;
  const T = every(c.on), gap = (now - last) / 1000; if (gap > 3.4 * T) { st.raw = [now]; st.near = null; return; }
  const ok = Math.abs(gap / T - 1) < 0.24; st.good = ok ? st.good + 1 : Math.max(0, st.good - 1); const l = st.raw.slice(-5); st.near = (l.length - 1) * 1000 / (l[l.length - 1] - l[0]);
}
/** @param {any} c @returns {RoomScore | null | undefined} */
function scoreOf(c) {
  const n = A.roomCount;
  if (c.within) { const { k, lo, hi } = c.within, v = read(k), r = DERIVED[k], by = !r && range(k).unit === 'us' ? 1000 : 1, u = r ? r.unit : by > 1 ? 'ms' : UNIT[range(k).unit] || range(k).unit, a = lo / by, b = hi / by, words = lo === hi ? a : lo <= (r || range(k)).lo ? b + ' OR LESS' : hi >= (r || range(k)).hi ? a + ' OR MORE' : a + ' TO ' + b; return A.roomMeter((by > 1 ? Math.round(v / 10) / 100 : round(v)) + (u === '%' ? '' : ' ') + u + ', WANT ' + words, along(k, v), along(k, lo), along(k, hi), v >= lo && v <= hi); }
  if (c.match) { const d = miss(c.match), near = Math.abs(d) <= 0.5, t = near ? 'THE SAME PITCH' : round(Math.abs(d)) + ' SEMITONES TOO ' + (d > 0 ? 'HIGH' : 'LOW'); return A.roomMeter(t, 0.5 + d / 48, 0.5 - 0.5 / 48, 0.5 + 0.5 / 48, near); }
  if (c.on) { const l = parts(), over = l.filter((/** @type {number} */ x) => !c.on.includes(x)).length, right = c.on.filter((/** @type {number} */ x) => l.includes(x)).length, all = 8, ok = 8 - over - (c.on.length - right), q = n(ok, all, 'TONES AS ASKED'); return q; }
  if (c.flips) return n(st.flips, c.flips.n, 'TIMES'); if (c.tried) return n(st.tried.size, c.tried, 'HEARD');
  if (c.swept) return n(Math.round(Math.min(c.swept.by, st.hi - st.lo)), c.swept.by, (range(c.swept.k).unit) + ' MOVED'); if (c.pulsed) return n(st.good, c.pulsed.n, 'IN TIME'); if (c.yours != null) return n(changes(), c.yours, c.yours === 1 ? 'CHANGE' : 'CHANGES');
  return undefined;
}
const live = () => mine() && U.room.phase !== 'show', may = (/** @type {string} */ k) => { const s = step(); return live() && !!s && (s.move || []).includes(k); };
/** a value moved by hand */
const moved = (/** @type {string} */ k, /** @type {number} */ v) => { const r = range(k); put({ [k]: clamp(v, r.lo, r.hi) }); const s = step(), w = s && s.check && s.check.swept; if (w && w.k === k) { st.lo = Math.min(st.lo, st.v[k]); st.hi = Math.max(st.hi, st.v[k]); } go(); };

A.soundRoom = {
  now: () => ({ scene: st.scene, v: st.v, from: st.from, kept: st.kept, tried: [...st.tried], near: st.near, flash: st.flash }), range, along, read,
  defaults: scene => copy(SCENES[scene].v),
  /** the tones that sound, for the picture and for whoever counts: Hz, and a level from 0 to 1 */
  tones: () => { const v = st.v; if (st.scene === 'tone') { const a = amps(v); return a.map((x, i) => ({ hz: partialHz(110, i + 1, v.stretch), level: x / 35 })); } if (st.scene === 'pair') return [v.a, v.b].map(hz => ({ hz, level: 1 })); return []; },
  every: () => { const c = (step() || {}).check; return c && c.pulsed ? every(c.pulsed.on) : 0; },
  /** how rough two tones are together, 0 to 1 at the worst: Plomp and Levelt's curve as Sethares wrote it, over each pair of partials */
  rough: (a, b, full) => { const l = full ? [1, 2, 3, 4, 5, 6] : [1], d = (/** @type {number} */ x, /** @type {number} */ y) => { const lo = Math.min(x, y), g = Math.abs(x - y) * 0.24 / (0.021 * lo + 19); return (Math.exp(-3.5 * g) - Math.exp(-5.75 * g)) / 0.181; }; let sum = 0; for (const i of l) for (const k of l) sum += d(a * i, b * k) / Math.max(i, k); return sum; },
  /** what you ended with, for the song it goes to: its tracks and its programs */
  made: () => { const x = SCENES[st.scene].make(st.v), l = x.parts.map((q, i) => ({ q, i })).filter(y => y.q.keep); return { name: U.room.title, bpm: x.bpm, len: x.len, tracks: l.map(y => copy(M.song.tracks[y.i])), micro: copy(M.song.micro || []) }; },
};

C.defs('studios', [
  { id: 'hear.set', args: { k: 'str', value: 'num' }, label: 'A SETTING OF THE SOUND', noIcon: 'a slider', tip: 'Move a setting of the sound this step is about', when: (c, a) => may(a.k), whyNot: () => 'This step does not move that', gen: () => { const s = step(), k = s && (s.move || [])[0]; return k ? { k, value: range(k).lo } : null; }, run: (c, a) => { moved(a.k, a.value); } },
  { id: 'hear.part', args: { n: 'int', on: 'bool?' }, label: (c, a) => 'TONE ' + (a.n || 1), noIcon: 'its number', tip: 'Hear this one of the tones inside the tone, or leave it out', on: (c, a) => parts().includes(a.n), when: (c, a) => live() && !!(step() || {}).parts && a.n >= 1 && a.n <= 8, whyNot: () => 'There are no tones to choose here', gen: () => ({ n: 1 }),
    run: (c, a) => { const p = st.v.p.slice(), was = p[a.n - 1]; p[a.n - 1] = a.on == null ? (was ? 0 : 1) : a.on ? 1 : 0; const f = step() && step().check && step().check.flips; if (f && f.part === a.n && was !== p[a.n - 1]) st.flips++; put({ p }); go(); } },
  { id: 'hear.pick', args: { i: 'int' }, label: (c, a) => { const s = step(), q = s && (s.pick || [])[a.i]; return q ? String(q.label).toUpperCase() : 'THIS ONE'; }, noIcon: 'its name', tip: 'Hear it this way', when: (c, a) => live() && !!((step() || {}).pick || [])[a.i], whyNot: () => 'There is nothing to choose here', gen: () => ({ i: 0 }), run: (c, a) => { const q = step().pick[a.i]; st.tried.add(a.i); set({ v: q.v }); go(); } },
  { id: 'hear.tap', args: { at: 'num?' }, label: 'TAP', icon: 'hand', tip: 'Tap with what you hear. How often you tap is measured', when: live, whyNot: () => 'Open a sound lesson first', gen: () => ({}), run: (c, a) => { tap(a.at == null ? undefined : a.at); } },
  { id: 'hear.keep', args: {}, label: 'ADD TO MY SONG', icon: 'check', tip: 'Put the sound, as you have made it, in the song you came from', when: () => mine() && !!st.scene, whyNot: () => 'Open a sound lesson first', gen: () => ({}), run: () => { st.kept = true; } },
]);
C.defs('global', [
  { id: 'hear.add', args: { made: 'obj' }, writes: ['tracks', 'micro', 'scenes', 'sections', 'bpm'], label: 'ADD A SOUND YOU MADE', icon: 'plus', tip: 'Add the tracks of a sound lesson to the song', when: (c, a) => !!a.made && Array.isArray(a.made.tracks) && c.s.tracks.length + a.made.tracks.length <= A.maxTracks() && (c.s.micro || []).length + (a.made.micro || []).length <= 64, whyNot: (c, a) => !a.made || !Array.isArray(a.made.tracks) ? 'It takes what a sound lesson made' : 'The song has no room for more tracks', gen: () => null,
    run: (c, a) => { const m = a.made, micro = (c.s.micro || []).slice(), at = (m.micro || []).map((/** @type {any} */ p) => { const k = micro.findIndex((/** @type {any} */ q) => q.name === p.name && JSON.stringify(q.code) === JSON.stringify(p.code)); return k >= 0 ? k : micro.push(p) - 1; }), ops = /** @type {Op[]} */ ([]); let d = c.s; const run = (/** @type {Op[]} */ l) => { ops.push(...l); d = O.applyAll(d, l); };
      const alone = c.s.tracks.every(tr => tr.patterns.every(p => !p.notes.length) && !(/** @type {any} */ (tr).clips || []).length); if (at.length) run([O.set(['micro'], micro)]);
      for (const tr of m.tracks) { const i = d.tracks.length, q = copy(tr); for (const x of q.inserts || []) if (x.type === 'USER') x.prog = at[x.prog]; run(E.addTrack(d, { name: q.name, mode: 0 })); for (const k of ['patch', 'patterns', 'inserts', 'level', 'pan', 'sends', 'eq']) if (q[k] !== undefined) run([(k === 'patch' ? O.replaceSound : O.set)(['tracks', i, k], q[k])]); }
      if (alone) run([O.set(['bpm'], Math.round(m.bpm)), ...d.sections.map((_, k) => O.set(['sections', k, 'bars'], Math.max(1, Math.ceil(m.len / 16))))]); return ops; } },
]);

A.roomKinds.sound = /** @type {any} */ ({
  replay: true, // (every step can be set up by itself)
  async open(/** @type {any} */ room) {
    if (A.playing()) A.roomExec('transport.stop'); await Promise.all([A.worldReady(), L.presetsReady('patches')]);
    const s = copy(A.INIT.song()); empty = copy(s.tracks.find((/** @type {any} */ t) => t.mode === 0)); Object.assign(empty, { name: 'EMPTY', patterns: [pattern(16, [])], cur: 0, inserts: [] });
    s.tracks = Array.from({ length: SLOTS }, () => copy(empty)); s.scenes.forEach((/** @type {any} */ q) => { q.pats = s.tracks.map(() => 0); if (q.padMute) q.padMute = q.padMute.slice(0, SLOTS); }); A.setSong(JSON.stringify(s), null, { label: room.title }); empty = copy(M.song.tracks[0]);
    Object.assign(st, { scene: '', v: {}, was: -1, kept: false }); set(room.lesson[0].set); U.room.track = 0;
  },
  close: cancelStart,
  step() {
    cancelStart();
    const k = U.room.step, l = A.room().lesson; U.room.busy++;
    try { if (!l[k].set || !l[k].set.scene) { if (k !== st.was + 1 && k !== st.was) { let from = k; while (from > 0 && !(l[from].set && l[from].set.scene)) --from; for (let i = from; i < k; ++i) { set(l[i].set); if (l[i].to) put(l[i].to); } } }
      if (!(l[k].keep && k === st.was + 1 && changes() && l[k].set && l[k].set.scene === st.scene)) set(l[k].set); // (what you made goes on into the step that keeps it)
    } finally { U.room.busy--; }
    st.was = k; st.from = copy(st.v); U.room.track = 0;
  },
  begin() { Object.assign(st, { from: copy(st.v), kept: false, tried: new Set(), flips: 0, raw: [], good: 0, near: null }); const w = ((step() || {}).check || {}).swept; st.lo = st.hi = w ? st.v[w.k] : 0; },
  keep() {
    const back = A.roomKeep(st);
    return () => { cancelStart(); back(); };
  },
  loop() { go(); },
  met(/** @type {any} */ c) { if (c.carried) return st.kept; const s = scoreOf(c); return s ? s.ok : undefined; },
  score(/** @type {any} */ c) { return c.carried ? null : scoreOf(c); },
  async act(/** @type {any} */ x) {
    if (!mine() || !['answer', 'picks', 'taps', 'flips'].includes(x.do)) return false; go(); const s = step();
    if (x.do === 'picks') { for (const q of s.pick || []) { U.room.said = q.label; set({ v: q.v }); await wait(x.ms || 3200); if (!mine()) return true; } return true; }
    if (x.do === 'flips') { const i = s.check.flips.part - 1; for (let k = 0; k < 4; ++k) { const p = st.v.p.slice(); p[i] = p[i] ? 0 : 1; put({ p }); await wait(900); } return true; }
    if (x.do === 'taps') { const T = every(s.check.pulsed.on) * 1000, n = Math.max(4, Math.min(10, Math.round(5000 / T))); for (let k = 0; k < n && mine(); ++k) { st.flash = Date.now(); await wait(T); } return true; }
    const to = s.to || {}, from = copy(st.v), nums = Object.keys(to).filter(k => K[k] && typeof to[k] === 'number'); // (the settings go there slowly, the rest at once, one by one)
    if (to.p) for (let i = 7; i >= 0; --i) if (to.p[i] !== st.v.p[i]) { const p = st.v.p.slice(); p[i] = to.p[i]; put({ p }); await wait(450); }
    if (nums.length) for (let q = 1; q <= 40 && mine(); ++q) { put(Object.fromEntries(nums.map(k => { const r = range(k), f = q / 40, u = r.log ? from[k] * (to[k] / from[k]) ** f : from[k] + (to[k] - from[k]) * f; return [k, r.by ? Math.round(u / r.by) * r.by : u]; }))); await wait(70); }
    put(copy(to)); await wait(x.ms || 2800); return true;
  },
});
})();
