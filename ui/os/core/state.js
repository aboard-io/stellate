// STELLATE 88 system software: the screen's state, in one store, declared here with its shape. Not the song (that is
// the kernel's, ui/os/doc) and not the engine's (M.transport, the meters): what the screen shows and where, what is
// selected, the tools, the open menu and dialog, the keys held. Everything else on the screen
// is drawn from these and the song each frame. V.U is this store (pages read U.track, U.roll ...). Defines
// window.S88State; check() lists any field that has drifted from its declared kind.
(function () {
'use strict';
// the shape: a default value for every field; [kind, default] where the kind is not the default's own
/** @type {UiState} */
const SHAPE = {
  page: 'notes', track: 0, pad: 0, op: 0, oct: 0,
  // NOTES: the piano roll, the drum grid, the STEPS. tool 0 DRAW, 1 SELECT, 2 SUB; sel: indexes into the pattern's notes;
  // sub: the SUB whose strip shows (section 19); sband: a SUB being drawn; sedit: a SUB's box being moved or resized
  roll: { fold: 0, chord: 0, view: 0, tool: 0, snap: 1, sel: [], selKey: '', pat: null, clip: null, band: null, lane: -1, under: 'v', ltool: 0, lline: null, zoom: { notes: { x: 0, y: 0 }, drum: { x: 0, y: 0 }, sung: { x: 0, y: 0 } }, xs: 0, lz: 0, sub: 0, sband: null, sedit: null, tap: null },
  arrange: { at: 0 },
  table: { set: 0, frame: 0, tool: 0, harm: Array(16).fill(0), view: 1, aim: false, page: 0, fresh: false, layer: 0, zNow: 0 }, // (layer: GRID's layer of Z looked at when the operator does not play the set)
  voiceThroat: 0,
  sample: { loops: [], loopsOf: -1, loopAt: 0, cat: null, sel: null, q: '', last: 60, chopBy: 0 },
  audio: { clip: 0, sel: null, fx: 0, gain: -6, in: 2, out: 0, count: 1 }, // AUDIO (section 44): the clip chosen, the frames selected, the effect APPLY renders, GAIN's dB, the recorder's bars
  mix: { insertTrack: -1, slot: 0, busy: 0, smart: null, sel: null, ab: null, view: 0 }, // view: the strips (0) or THE STAGE (1); smart: SMART MIX's report, open; busy: it is rendering; sel, ab: the desk's (desk.js)
  remix: { mode: null, len: 2, hold: 0, target: -1, mix: 100, seed: 1, t0: 0, seen: 0, bars: 1, slice: 0, amount: 50, edit: 0 },
  band: { genre: null, seed: 1, amount: 50, sort: 'FAMILY', desc: 0, q: '', members: [1, 1, 1, 1], length: 'FULL', lyric: '' }, // amount: MIX IN's; members, length, lyric: NEW SONG's (28)
  slider: { crossings: {}, comparing: false,
    genre: 'JAZZ', blendGenre: '', blendAmount: 0, position: 0, seed: 1,
    held: {}, account: [], summary: '' },
  files: { tab: 0, kind: 'patches', cat: 'ALL', q: '', feel: 'ALL', sel: -1, songs: null, loading: false },
  // DESIGN (section 49): the tool on the left, the program (song.micro) being designed, the node selected, a cable being drawn
  design: { tool: 2, prog: 0, sel: '', wire: null, view: 1, text: null, g: null, gdirty: 0, gq: '', gsel: '', gview: 0, gt: 0, gv: 0, gz: 2, gseed: 1, gsec: 0, grow: 2, hear: 0, hearNote: 48 }, // g: GENRE DESIGN's genre being designed
  cubeView: {}, cubeSel: {}, cubeFocus: null, cubeGallery: 0, cubeRec: {}, pathAxis: -1, pathEdit: 0, // (cubeRec: a cube whose point drag is recorded as a path) // (K.cube: each cube's view and turn, kept between visits; its path's selected place; SOUND's wide cube)
  more: {}, // the folds that are open (docs/HIG.md 6), by id; kept between visits
  spl: { src: '', out: [], err: '', ran: 0, name: '' }, // SPL (53): the script being written, its last run's output, any error, the commands it ran, the shipped script opened (spl.open)
  console: { open: 0, log: [], hist: [], at: [], more: [], draft: '', hi: -1, focus: 0, n: 0, cur: null, links: null, clip: null, tab: null }, // THE CONSOLE (54): open, what it showed, the lines typed, the part worked in, a block being gathered
  // THE CONSOLE'S WORDS (ui/os/app/repl-desk.js): the part they work on, as a path over what is in front (a track, a section, a
  // pattern, measures); how notes are written and shown, the steps one takes (0: a bar is shared) and how much of them it sounds, in
  // percent; the notes copied; the last cloud; the lines typed; the last answer
  words: { path: [], style: 'notes', unit: 0, gate: 100, clip: null, cloud: null, typed: [], answer: null },
  // a control surface (ui/os/core/control-surface.js): what it has, the place and page in front, the menu's row; held: the knobs
  // touched; down: the pads held, each with the note it plays; grip: counts the touches, so each is one step of undo
  controls: { knobs: 8, pads: 32, steps: 16, path: 'Track > Sound', page: 0, shows: 'knobs', row: 0, bar: 0, mode: 'play',
    held: [], down: [], grip: 0, said: '', spoke: 0 },
  room: { id: '', title: '', genre: '', tab: 'ALL', ab: 0, ran: [], step: 0, phase: 'goal', lesson: 1, t0: 0, touches: 0, keys: 0, tries: 0, done: [], busy: 0, said: '', focus: [], prev: null, track: 0, prog: -1, finished: 0, take: 0, moves: 0, sel: -1, rolls: 0, progs: {}, praise: '', won: 0, goes: 0, part: 0, cheer: 0, hand: 0, pre: 0, paused: 0, coach: 'guide' }, // STUDIOS: the room open, its lesson's step and phase (goal, show, do, recap), what this try took (os/app/rooms.js)
  course: { open: 0, shown: '', mark: -1, target: null, marks: [], mends: [], lines: [], ok: 0, checked: 0 }, // COURSES (54.1): the card open or tucked, the voices shown on NOTES, the last check's marks and its lines
  // MIDI out and the clock (section 60): the page's tab (0 ZONES, 1 OUT, 2 CLOCK); each port's device (a browser's) and
  // offset (ms), the ports the clock goes to; the clock's source (0 the machine's, 1 MIDI in or the host) and its input
  midi: { tab: 0, out: ['', '', '', ''], offset: [0, 0, 0, 0], clock: [0, 0, 0, 0], src: -1, clockIn: '', web: 0, byChannel: 0 },
  looper: { bar: 1 }, // THE LOOPER (61): the bar KEEP puts a loop on (the loops themselves are the engine's: M.looper)
  zones: { learn: null, midi: 0 }, // KEY ZONES (59): the zone end a key sets (LEARN), and the key the engine last said; Web MIDI on
  keys: { held: {}, typed: {} }, // notes held: on the screen's keyboard (by key id) and from the computer's keys
  tapeSel: null,
  chords: { p: 0, sel: -1, view: 0 }, // CHORDS: the sequence, the chord chosen, the view (0 SEQUENCE, 1 VOICES)
  drv: { tab: 0, row: [0, 0, 0, 0], held: null }, // DRIVER (sections 24, 38): the table in focus, each table's selected row; the note AUDITION holds,
  chip: { mac: 0, wave: 0 }, // CHIP (section 63): the macro in focus, the wave RAM's wave
  opFrom: {}, // SOUND (57.9): the operator sound each operator was last loaded from, by sound and operator: its radar's dotted outline
  tableFace: [0, 0, 0, 0], // SOUND: a TABLE operator's card shows its TONE (0) or its MORPH (1): X, Y, Z and MORPH's envelope (14.8)
  // the animation's scene (0..3), its shape picked, the timeline's cursor in sixteenths (os/app/motion.js)
  paint: { slot: 0, frame: 0, tool: 'DRAW', fg: 1, bg: 0, brush: 1, mode: 0, opt: {} },
  motion: { scene: 0, sel: 0, at: 0 },
  transport: null, // the transport's statechart state (ui/os/core/transport.js), set at start
  // HELP (the manual): the chapter shown, the command looked up (its row lit), the page it was opened from
};
/** @param {unknown} v */
const kindOf = v => v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v;
/** @param {unknown} v @returns {v is object} */
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
/** @returns {UiState} */
const fresh = () => JSON.parse(JSON.stringify(SHAPE));
const U = fresh();
// back to the shape's values, in place (a page may hold one of the store's objects: it stays the store's)
/** @param {object} dst @param {object} src */
const into = (dst, src) => {
  for (const k of Object.keys(dst)) if (!(k in src)) Reflect.deleteProperty(dst, k);
  for (const [k, v] of Object.entries(src)) {
    /** @type {unknown} */ const cur = Reflect.get(dst, k);
    if (isObj(v) && isObj(cur)) into(cur, v);
    else Reflect.set(dst, k, v);
  }
};
// all of it as it is now, and a way to put it back (SPL's tests run on a state of their own: ui/os/app/spl-test.js)
/** @param {object} o @returns {object} */
const heldObj = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, held(x)]));
/** @param {unknown} v @returns {unknown} */
const held = v => Array.isArray(v) ? v.map(held)
  : v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype ? heldObj(v) : v;
// what has drifted from the shape: a field of another kind (null stands for 'not chosen' anywhere)
const check = () => {
  /** @type {string[]} */
  const out = [];
  /** @param {object} shape @param {object} v @param {string} path */
  const walk = (shape, v, path) => {
    for (const [k, d] of Object.entries(shape)) {
      if (!(k in v)) { out.push(path + k + ': missing'); continue; }
      /** @type {unknown} */ const cur = Reflect.get(v, k);
      const kd = kindOf(d), kv = kindOf(cur);
      if (isObj(d) && isObj(cur) && !['held', 'targets', 'typed'].includes(k)) walk(d, cur, path + k + '.');
      else if (kd !== kv && kd !== 'null' && kv !== 'null') out.push(path + k + ': ' + kv + ', declared ' + kd);
    }
  };
  walk(SHAPE, U, '');
  return out;
};
window.S88State = {
  SHAPE, U,
  reset: () => into(U, fresh()),
  keep: () => { const was = heldObj(U); return () => into(U, was); },
  check,
  /** all of it as JSON, for who looks on (the engine's checks, a rule): what is no JSON (a picture held, a map) is left out */
  plain: () => JSON.parse(JSON.stringify(U)),
  put: o => into(U, o),
};
})();
