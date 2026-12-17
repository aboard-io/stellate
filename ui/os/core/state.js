// STELLATE 88 system software: the screen's state, in one store, declared here with its shape. Not the song (that is
// the kernel's, ui/os/doc) and not the engine's (M.transport, the meters): what the screen shows and where, what is
// selected, the tools, the scroll positions, the open menu and dialog, the keys held. Everything else on the screen
// is drawn from these and the song each frame. V.U is this store (pages read U.track, U.roll ...). Defines
// window.S88State; check() lists any field that has drifted from its declared kind.
(function () {
'use strict';
const St = window.S88State = /** @type {S88StateApi} */ ({});
// the shape: a default value for every field; [kind, default] where the kind is not the default's own
/** @type {UiState} */
const SHAPE = {
  page: 'notes', track: 0, pad: 0, op: 0, oct: 0,
  // NOTES: the piano roll, the drum grid, the STEPS. tool 0 DRAW, 1 SELECT, 2 SUB; sel: indexes into the pattern's notes;
  // sub: the SUB whose strip shows (section 19); sband: a SUB being drawn; sedit: a SUB's box being moved or resized
  roll: { scroll: 48, fscroll: 0, fold: 0, chord: 0, view: 0, tool: 0, sel: [], selKey: '', clip: null, band: null, lane: -1, ltool: 0, lline: null, mangle: -1, zx: 0, zy: 0, xs: 0, lz: 0, sub: 0, sband: null, sedit: null, tap: null },
  words: { pick: -1 }, // the note whose word is shown (NOTES' WORDS lane and LYRIC: spec 21.x)
  // ARRANGE: tool 0 DRAW, 1 SELECT; zoom 0..2; scroll in bars (fractions while a trackpad glides); follow the playhead
  arrange: { zoom: 1, scroll: 0, follow: 1, manualAt: -1e9, at: 0, view: 0 }, // view 0 ARRANGE, 1 PERFORM (14.3)
  table: { set: 0, frame: 0, tool: 0, harm: Array(16).fill(0), view: 1, aim: false, page: 0, fresh: false, layer: 0, zNow: 0 }, // (layer: GRID's layer of Z looked at when the operator does not play the set)
  voiceThroat: 0, fmSlot: 0,
  sample: { loops: [], loopsOf: -1, loopAt: 0, cat: null, sel: null, q: '', audition: null, last: 60, chopBy: 0 },
  audio: { clip: 0, sel: null, fx: 0, gain: -6, in: 2, out: 0, count: 1 }, // AUDIO (section 44): the clip chosen, the frames selected, the effect APPLY renders, GAIN's dB, the recorder's bars
  mix: { insertTrack: -1, slot: 0, scroll: 0, busy: 0, smart: null, pads: {}, sel: null, ab: null, view: 0 }, // view: the strips (0) or THE STAGE (1); smart: SMART MIX's report, open; busy: it is rendering; pads, sel, ab: the desk's (v-desk.js)
  perform: { held: {}, targets: {}, remix: { mode: null, len: 2, hold: 0, target: -1, mix: 100, seed: 1, t0: 0, seen: 0, bars: 1, slice: 0, amount: 50, edit: 0 }, record: 0, play: 0, hold: 0, motion: null, set: 0, slide: 0, open: -1 }, // set: which bars a PERFORM row shows; open: the row opened to all
  band: { genre: null, seed: 1, amount: 50, said: '', sort: 'FAMILY', desc: 0, q: '', reveal: null, members: [1, 1, 1, 1], length: 'FULL', lyric: '' }, // amount: MIX IN's; said: what the last change did; members, length, lyric: NEW SONG's (28)
  files: { tab: 0, kind: 'patches', cat: 'ALL', q: '', feel: 'ALL', sel: -1, songs: null, loading: false },
  // DESIGN (section 49): the tool on the left, the program (song.micro) being designed, the node selected, a cable being drawn
  design: { tool: 2, prog: 0, sel: '', wire: null, view: 1, text: null, terr: '', tline: 0, g: null, gdirty: 0, gq: '', gsel: '', gview: 0, gt: 0, gv: 0, gz: 2, gseed: 1, gsec: 0, grow: 2, hear: 0, hearNote: 48 }, // g: GENRE DESIGN's genre being designed
  cubeView: /** @type {Record<string, { v?: string, yaw?: number, pitch?: number }>} */ ({}), cubeSel: /** @type {Record<string, number>} */ ({}), cubeFocus: /** @type {string | null} */ (null), cubeGallery: 0, cubeRec: /** @type {Record<string, number>} */ ({}), pathSel: -1, pathPlace: 0, pathAxis: -1, pathEdit: 0, // (cubeRec: a cube whose point drag is recorded as a path; pathSel: the PATHS library's path chosen) // (K.cube: each cube's view and turn, kept between visits; its path's selected place; SOUND's wide cube)
  more: /** @type {Record<string, number>} */ ({}), // the folds that are open (K.more, docs/HIG.md 6), by id; kept between visits
  spl: { src: '', out: [], err: '', line: 0, ran: 0, name: '', find: '', seek: 0 }, // SPL (53): the script being written, its last run's output, the line that failed and why, the commands it ran, the shipped script opened (spl.open)
  console: { open: 0, log: /** @type {{ k: 'in' | 'out' | 'err' | 'say', s: string }[]} */ ([]), hist: /** @type {string[]} */ ([]), at: /** @type {any[]} */ ([]), more: /** @type {string[]} */ ([]), draft: '', hi: -1, focus: 0, scroll: 0, n: 0, cur: /** @type {any} */ (null), links: /** @type {{ label: string, line: string }[] | null} */ (null), clip: /** @type {any} */ (null), prefill: '', tab: null }, // THE CONSOLE (54): open, what it showed, the lines typed, the part worked in, a block being gathered
  room: { id: '', title: '', genre: '', tab: 'ALL', ab: 0, ran: /** @type {string[]} */ ([]), step: 0, phase: 'goal', lesson: 1, t0: 0, touches: 0, undos: 0, keys: 0, tries: 0, done: /** @type {boolean[]} */ ([]), stats: /** @type {{ touches: number, secs: number }[]} */ ([]), busy: 0, said: '', focus: /** @type {string[]} */ ([]), prev: /** @type {string | null} */ (null), track: 0, prog: -1, finished: 0, take: 0, moves: 0, hDo: 0, found: 0, counts: 0, sel: -1, rolls: 0, progs: /** @type {Record<number, number>} */ ({}), praise: '', praised: 0, won: 0, pre: 0, paused: 0, coach: 'guide' }, // STUDIOS: the room open, its lesson's step and phase (goal, show, do, recap), what this try took (os/app/rooms.js)
  course: { open: 0, shown: '', mark: -1, target: null, marks: /** @type {any[]} */ ([]), mends: /** @type {any[]} */ ([]), lines: /** @type {string[]} */ ([]), ok: 0, checked: 0, hearing: '' }, // COURSES (54.1): the card open or tucked, the voices shown on NOTES, the last check's marks and its lines
  // the toolkit's: the open menu, the dialog, the field being typed in, the drag, what the pointer is over
  ui: { menu: null, dialog: null, edit: null, drag: null, hover: null, tipHide: false },
  // MIDI out and the clock (section 60): the page's tab (0 ZONES, 1 OUT, 2 CLOCK); each port's device (a browser's) and
  // offset (ms), the ports the clock goes to; the clock's source (0 the machine's, 1 MIDI in or the host) and its input
  midi: { tab: 0, out: ['', '', '', ''], offset: [0, 0, 0, 0], clock: [0, 0, 0, 0], src: -1, clockIn: '' },
  looper: { bar: 1 }, // THE LOOPER (61): the bar KEEP puts a loop on (the loops themselves are the engine's: M.looper)
  zones: { learn: /** @type {{ z: number, end: 'lo' | 'hi', seen: number } | null} */ (null), midi: 0 }, // KEY ZONES (59): the zone end a key sets (LEARN), and the key the engine last said; Web MIDI on
  keys: { held: {}, typed: {} }, // notes held: on the screen's keyboard (by key id) and from the computer's keys
  scrolls: {}, // lists' scroll positions, by list id
  tapeSel: null,
  pop: null, // the pop-over open (SOUND's algorithms and kinds, TABLE's)
  chords: { p: 0, sel: -1, view: 0 }, // CHORDS: the sequence, the chord chosen, the view (0 SEQUENCE, 1 VOICES)
  drv: { tab: 0, row: [0, 0, 0, 0], scroll: [0, 0, 0, 0], lo: 0, held: null },
  chip: { mac: 0, wave: 0, lo: 0 }, // CHIP (section 63): the macro in focus, the wave RAM's wave, LO-RES's view of it // DRIVER (sections 24, 38): the table in focus, each table's selected row and scroll; LO-RES's table; the note AUDITION holds
  opFrom: /** @type {Record<string, string>} */ ({}), // SOUND (57.9): the operator sound each operator was last loaded from, by sound and operator: its radar's dotted outline
  tableFace: [0, 0, 0, 0], // SOUND: a TABLE operator's card shows its TONE (0) or its MORPH (1): X, Y, Z and MORPH's envelope (14.8)
  modFocus: -1, // MOD: the route a MODULATE made (lit)
  modScroll: 0, // MOD: the matrix scrolled down, pixels // CHORDS and the chord lane: the sequence, the chord being edited
  transport: null, // the transport's statechart state (ui/os/core/transport.js), set at start
  // LO-RES (spec 13.6, 13.7, ui/os/lores/): on, the tab (play notes arrange mix more), the card MORE shows ('' its
  // list), the view each page shows (page key -> view key), PLAY's set of bars, NOTES' zoom, scroll (sy in rows,
  // fractions while it glides; vy its speed) and steps page, the info mode, the tip shown (a long press), the sheet
  // open (a full-screen list), the lists' scroll (scr: id -> {y, v}), the number pad open, the keyboard's capitals,
  // NOTES' select mode, ARRANGE's 'this section alone'
  lo: { on: 0, tab: 'notes', card: '', view: {}, set: 0, master: 0, zoom: 1, fit: 0, sx: 0, sy: -1, vy: 0, fold: 1, page: 0, scene: 0, len: 0, explain: 0, tip: null, sheet: null, pad: 0, oct: 0, last: '',
    scr: {}, numpad: null, shift: 0, sel: 0, alone: 0, lane: 0, fx: 0 },
  // HELP (the manual): the chapter shown, the command looked up (its row lit), the page it was opened from; the tutorial
  // under way (its key, '' none) and the step it is on
  help: { ch: 'machine', cmd: '', from: '', tut: '', step: 0 },
};
/** @param {unknown} v */
const kindOf = v => v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v;
St.SHAPE = SHAPE;
/** @returns {UiState} */
const fresh = () => JSON.parse(JSON.stringify(SHAPE));
const U = window.S88State.U = fresh();
// back to the shape's values, in place (a page may hold one of the store's objects: it stays the store's)
/** @param {Record<string, any>} dst @param {Record<string, any>} src (any tree of the store's) */
const into = (dst, src) => { for (const k of Object.keys(dst)) if (!(k in src)) delete dst[k]; for (const [k, v] of Object.entries(src)) { if (v && typeof v === 'object' && !Array.isArray(v) && dst[k] && typeof dst[k] === 'object' && !Array.isArray(dst[k])) into(dst[k], v); else dst[k] = v; } };
St.reset = () => into(U, fresh());
// where everything that scrolls is scrolled to, and nothing else (the scroll lint, tests/ui/scroll.js, sees what a
// wheel moved): the lists', NOTES' rows and steps, ARRANGE's bars, MIX's strips, TABLE's frames, PERFORM's bars,
// LO-RES's lists, its roll, its steps' page, a sheet's and an open menu's
St.scrollState = () => {
  /** @param {Record<string, FingerScroll | ScrollPos> | null | undefined} o @returns {Record<string, number | undefined>} */
  const ys = o => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, v && typeof v === 'object' ? (v.y != null ? Math.round(v.y) : v.v) : v]));
  const m = U.ui.menu, sh = U.lo.sheet;
  return { lists: ys(U.scrolls), roll: [U.roll.scroll, U.roll.fscroll, U.roll.xs], arrange: U.arrange.scroll, mix: U.mix.scroll, table: U.table.page, perform: U.perform.slide,
    lo: [ys(U.lo.scr), U.lo.sy, U.lo.sx, U.lo.page, sh && sh.sc ? Math.round(sh.sc.y) : null], menu: m && m.sc ? Math.round(m.sc.y) : null };
};
// what has drifted from the shape: a field of another kind (null stands for 'not chosen' anywhere)
St.check = () => {
  /** @type {string[]} */
  const out = [];
  /** @param {Record<string, any>} shape @param {Record<string, any>} v @param {string} path (any tree of the store's) */
  const walk = (shape, v, path) => {
    for (const [k, d] of Object.entries(shape)) {
      if (!(k in v)) { out.push(path + k + ': missing'); continue; }
      const kd = kindOf(d), kv = kindOf(v[k]);
      if (d && kd === 'object' && kv === 'object' && !['ui', 'held', 'targets', 'typed', 'scrolls'].includes(k)) walk(d, v[k], path + k + '.');
      else if (kd !== kv && kd !== 'null' && kv !== 'null') out.push(path + k + ': ' + kv + ', declared ' + kd);
    }
  };
  walk(SHAPE, U, '');
  return out;
};
})();
