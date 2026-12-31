// Life Lab, as the labs' store has it (lab-store.js): cells that live by a rule, on a grid of keys by steps, played round and round. It
// is a LIFE SUB without a pattern (ui/os/doc/sub-life.js): the same rules, settings, pictures and notes, so what is heard here is what
// a kept SUB plays. life: the SUB's own settings, all of them there; rows, len: the grid; gen: the picture that is on, 0 the first;
// auto: a new picture each time round. While it plays, the picture that is on is the player's, and where it stops is where it is left.
// The commands are ui/os/app/lab-life.js, the page ui/life-lab.js.
// Defines window.S88LifePlay { on, step, gen(), changed, start(t), stop(), box(state), grid(state), notes(state, gen) }.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const Store = root.S88LabStore, A = root.S88Automata, L = root.S88SubLife; if (!Store || !A || !L) return;
/** @type {Record<number, number>} */
const KEYS = { 8: 57, 12: 48, 16: 45 }; // (how many rows: the lowest key)
/** @returns {SongData} */
const song = () => (root.S88 && root.S88.song) || { key: 0, scale: 'MAJOR', bpm: 120, tracks: [], scenes: [], progs: [], sections: [] };
/** the settings, all of them, or a SUB's: those that are not as usual @param {unknown} l @returns {LifeSettings & { cells?: number[] | null }} */
const full = l => {
  const src = typeof l === 'object' && l !== null ? l : {};
  const x = L.change(src, {}) || { rule: L.DEFAULTS.rule };
  return Object.assign({}, L.DEFAULTS, { cells: null }, x);
};
/** @param {Partial<SubLifeData> | null | undefined} l */
const spare = l => L.change(l, {});
/** the box it would be in a pattern: as many keys as there are rows @param {LifeLabState} s @returns {Sub} */
const box = s => {
  const lo = KEYS[s.rows] ?? 57;
  const sp = spare(s.life);
  /** @type {Sub} */
  const u = { type: 'LIFE', s: 0, len: s.len, lo, hi: lo, sel: 0, vars: [{ rep: 1, notes: [] }], ...(sp ? { life: sp } : {}) };
  while (u.hi < 127 && L.grid(song(), false, u).rows < s.rows) u.hi++;
  return u;
};
/** @param {LifeLabState} s */
const grid = s => L.grid(song(), false, box(s));
/** @param {LifeLabState} s @param {number} gen */
const notes = (s, gen) => L.notesOf(song(), false, box(s), gen);
/** @param {LifeLabState} s @param {string} id */
const first = (s, id) => { const g = grid(s); return A.shape(id, g.rows, g.cols, s.life.rule); };
/** @param {unknown} o @returns {LifeLabState} */
const read = o => {
  const n = typeof o === 'object' && o !== null ? o : {};
  const lifeVal = Reflect.get(n, 'life'), rowsVal = Reflect.get(n, 'rows'), lenVal = Reflect.get(n, 'len'), genVal = Reflect.get(n, 'gen'), autoVal = Reflect.get(n, 'auto');
  /** @type {LifeLabState} */
  const s = {
    life: full(lifeVal),
    rows: typeof rowsVal === 'number' && rowsVal in KEYS ? rowsVal : 8,
    len: lenVal === 32 ? 32 : 16,
    gen: typeof genVal === 'number' && Number.isInteger(genVal) && genVal > 0 ? Math.min(9999, genVal) : 0,
    auto: autoVal === undefined ? 1 : autoVal ? 1 : 0,
  };
  if (!lifeVal) { s.life.keys = 'FIVE'; s.life = full({ ...s.life, cells: first(s, 'gliders') }); }
  return s;
};
/** @type {Record<string, [string, number, number, number]>} */
const NUM = { every: ['TIMES ROUND A PICTURE', 1, 16, L.DEFAULTS.every], step: ['STEPS A CELL', 1, 16, L.DEFAULTS.step], most: ['MOST AT ONCE', 1, 16, L.DEFAULTS.most], v: ['VELOCITY', 1, 127, L.DEFAULTS.v] };
/** @type {Record<string, [string, string[], (string | number)[]]>} */
const PICK = { end: ['WHEN IT DIES OR SETTLES', ['START AGAIN', 'NEW RANDOM', 'HOLD'], ['AGAIN', 'NEW', 'HOLD']], wrap: ['EDGES', ['JOINED', 'WALLS'], [1, 0]], keys: ['KEYS', ['FIVE NOTES', 'SCALE', 'ALL KEYS'], ['FIVE', 'SCALE', 'ALL']], join: ['SIDE BY SIDE', ['ONE LONG NOTE', 'SEPARATE'], [1, 0]], fresh: ['WHICH SOUND', ['ALL', 'ONLY NEW ONES'], [0, 1]], flat: ['OLDER CELLS', ['QUIETER', 'AS LOUD'], [0, 1]] };
/** @param {object} o @param {string} k */
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
/** @param {LifeLabState} _ @param {string} k @returns {LabSettingDef | null} */
const setting = (_, k) => {
  /** @param {(string | number)[]} path @param {string} name @param {number} lo @param {number} hi @param {number} def @param {(v: number) => string} [show] @returns {LabSettingDef} */
  const number = (path, name, lo, hi, def, show = String) => ({ path, name, lo, hi, step: 1, int: true, def, show });
  /** @returns {[(string | number)[], unknown][]} */
  const random = () => [[['life', 'cells'], null], [['gen'], 0]];
  if (k === 'picture') return number(['gen'], 'PICTURE', 0, 9999, 0);
  if (k === 'auto') return number(['auto'], 'EVERY TIME ROUND', 0, 1, 1, v => (v ? 'ON' : 'OFF'));
  if (k === 'seed') return { ...number(['life', 'seed'], 'RANDOM NUMBER', 0, 999999, 1), also: random };
  if (k === 'fill') return { ...number(['life', 'fill'], 'HOW FULL', 0, 100, 30, v => v + '%'), also: random };
  const numSpec = own(NUM, k) ? NUM[k] : undefined;
  if (numSpec) return number(['life', k], numSpec[0], numSpec[1], numSpec[2], numSpec[3]);
  const pickSpec = own(PICK, k) ? PICK[k] : undefined;
  if (pickSpec) return { path: ['life', k], name: pickSpec[0], names: pickSpec[1], values: pickSpec[2] };
  return k === 'rows' ? { path: ['rows'], name: 'KEYS HIGH', names: ['8', '12', '16'], values: [8, 12, 16] } : k === 'len' ? { path: ['len'], name: 'STEPS LONG', names: ['16', '32'], values: [16, 32] } : null;
};
/** @param {LifeLabState} s @param {number[] | null} cells */
const begun = (s, cells) => { s.life = full({ ...s.life, cells }); s.gen = 0; };
/** @typedef {{ value?: unknown, cells?: unknown, step?: unknown, row?: unknown, on?: unknown, from?: unknown }} LifeActArgs */
/** @type {Record<string, (s: LifeLabState, a: LifeActArgs) => string | undefined | void>} */
const acts = {
  /** a rule by its name or its text, and the first picture that suits it */
  rule: (s, a) => { const rule = L.ruleOf(String(a.value ?? '')), r = A.RULES.find(x => x.rule === rule); if (!rule) return 'No rule ' + a.value + '. Give a name (CONWAY) or a rule (B3/S23, W30)'; s.life.rule = rule; if (r && r.fill != null) s.life.fill = r.fill; begun(s, first(s, (r && r.from) || 'random')); return undefined; },
  shape: (s, a) => { const val = String(a.value ?? ''); if (!L.isShape(val)) return 'No shape ' + a.value; const found = A.SHAPES.find(([i, name]) => i === val.toLowerCase() || name === val.toUpperCase()); if (!found) return 'No shape ' + a.value; begun(s, first(s, found[0])); return undefined; },
  /** the first picture as it was drawn; none: by the random number */
  cells: (s, a) => { begun(s, Array.isArray(a.cells) ? a.cells.filter((/** @type {unknown} */ v) => typeof v === 'number') : null); },
  cell: (s, a) => {
    const g = grid(s), c = typeof a.step === 'number' ? a.step - 1 : -1, r = typeof a.row === 'number' ? a.row - 1 : -1;
    if (!(Number.isInteger(c) && c >= 0 && c < g.cols && Number.isInteger(r) && r >= 0 && r < g.rows)) return 'The grid is ' + g.cols + ' across by ' + g.rows + ' high';
    const f = L.run(song(), false, box(s)).run.frame(0), k = c + 256 * r;
    const parseFn = Reflect.get(A, 'parse'), pensFn = Reflect.get(A, 'pens');
    const R = typeof parseFn === 'function' ? parseFn.call(A, s.life.rule) : null;
    let list = s.life.cells;
    if (!list) {
      list = [];
      const pens = typeof pensFn === 'function' ? pensFn.call(A, R) : null;
      const p0 = Array.isArray(pens) ? pens[0] : undefined;
      for (let q = 0; q < g.rows; ++q) for (let x = 0; x < g.cols; ++x) { const v = f.cells[q * g.cols + x]; if (v) list.push(x + 256 * q + 65536 * (v === p0 ? 0 : v)); }
    }
    const there = list.some(v => (v & 65535) === k), on = a.on == null ? !there : !!a.on;
    list = list.filter(v => (v & 65535) !== k);
    if (on) list.push(k);
    begun(s, list);
    return undefined;
  },
  grow: (s, a) => { s.gen = Math.min(9999, (typeof a.from === 'number' && Number.isInteger(a.from) && a.from >= 0 ? a.from : s.gen) + 1); },
};
Store.define({
  id: 'life', title: 'LIFE LAB', fresh: () => read(null), read, setting,
  keys: () => ['picture', 'auto', 'rows', 'len', 'seed', 'fill', ...Object.keys(PICK), ...Object.keys(NUM)],
  acts,
  rest: (was, is) => {
    /** @type {[string, object][]} */
    const out = [];
    if (was.life.rule !== is.life.rule) out.push(['rule', { value: is.life.rule }]);
    if (was.life.seed !== is.life.seed) out.push(['set', { control: 'seed', value: is.life.seed }]);
    if (was.life.fill !== is.life.fill) out.push(['set', { control: 'fill', value: is.life.fill }]);
    if (out.length || !Store.same(was.life.cells, is.life.cells)) out.push(['cells', is.life.cells ? { cells: is.life.cells } : {}]);
    return out;
  },
});
// ---------------------------------------------------------------- played
/** @returns {LifeLabState} */
const st = () => {
  const fn = Reflect.get(Store, 'state');
  return typeof fn === 'function' ? read(fn.call(Store, 'life')) : read(null);
};
const ms = () => 15000 / (song().bpm || 120);
/** @type {ReturnType<typeof setTimeout> | number} */
let timer = 0;
let due = 0, at = 0, track = 0;
/** @type {LifeLabState | null} */
let seen = null;
const tell = () => { if (P.changed) P.changed(); };
const beat = () => {
  if (!P.on) return;
  const s = st(); P.gen(); P.step = (P.step + 1) % s.len; if (P.step === 0 && s.auto && due) ++at;
  const M = root.S88;
  for (const n of notes(s, P.gen())) if (n.s === P.step) { try { M.noteOn(track, n.n, n.v ?? 100); setTimeout(() => M.noteOff(track, n.n), Math.max(60, (n.l ?? 1) * ms() * 0.95)); } catch { /* (no sound here) */ } }
  tell(); due = Math.max((due || Date.now()) + ms(), Date.now() - 60);
  timer = setTimeout(beat, Math.max(0, due - Date.now()));
  /** @type {unknown} */
  const q = timer;
  if (typeof q === 'object' && q !== null && 'unref' in q && typeof q.unref === 'function') q.unref();
};
/** @type {S88LifePlayApi} */
const P = {
  on: false, step: -1, changed: null, box, grid, notes, full, spare,
  /** the picture that is on: the player's while it plays, unless a hand or a script has chosen another */
  gen: () => {
    const s = st();
    if (!P.on) return s.gen;
    if (s !== seen) { if (seen && (s.gen !== seen.gen || !Store.same(s.life.cells, seen.life.cells) || s.life.rule !== seen.life.rule)) at = s.gen; seen = s; }
    return at;
  },
  start: t => { P.stop(); track = t; seen = st(); at = seen.gen; due = 0; P.on = true; P.step = -1; try { if (root.S88.start) root.S88.start(); } catch { /* (no sound here) */ } beat(); },
  /** stopped: the picture it had come to */
  stop: () => { const g = P.gen(); clearTimeout(timer); P.on = false; P.step = -1; tell(); return g; },
};
Reflect.set(root, 'S88LifePlay', P);
})(typeof window !== 'undefined' ? window : globalThis);
