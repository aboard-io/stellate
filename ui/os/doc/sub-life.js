// A LIFE SUB (docs/machine/song.md 19.2): a cellular automaton in a box of a pattern. Each time the pattern comes round
// the automaton makes its next picture, and the picture's cells are the notes. Its rows are the keys of the box that are
// in the song's scale (on drums, the pads), its columns the box's steps. The automata are ui/os/music/automata.js; the
// engine plays the same from src/stellate88/Life.cpp and Model.cpp's lifeFrom. The SUB keeps, in its `life`:
//   rule, seed, fill, cells, wrap, end   what automata.js begin() takes (cells: the first picture; none: by the seed)
//   every 1    how many times round a picture stays      step 1    the steps a column takes
//   keys SCALE     the song's scale, FIVE of its notes (none a half step from another), or ALL keys
//   most 4     notes at once     join 1   cells side by side are one long note     v 100   velocity     flat 0   all as loud
//   fresh 0    only the cells that are new
// Defines window.S88SubLife.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
/** @param {unknown} v @returns {v is S88AutomataApi} */
const isAutomata = v => typeof v === 'object' && v !== null && 'begin' in v && typeof v.begin === 'function';
/** @returns {S88AutomataApi} */
const A = () => {
  if (root.S88Automata) return root.S88Automata;
  const loaded = typeof require === 'function' ? require('../music/automata.js') : null;
  if (isAutomata(loaded)) return loaded;
  throw new Error('S88Automata not loaded');
};
/** @param {number} v @param {number} a @param {number} b */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** @type {LifeSettings} */
const DEFAULTS = { rule: 'B3/S23', seed: 1, fill: 30, wrap: 1, end: 'AGAIN', every: 1, step: 1, keys: 'SCALE', most: 4, join: 1, v: 100, flat: 0, fresh: 0 };
const ENDS = ['AGAIN', 'NEW', 'HOLD'], KEYS = ['SCALE', 'FIVE', 'ALL'];
/** @param {Partial<Sub>} u @returns {LifeSettings} */
const of = u => Object.assign({}, DEFAULTS, u.life || {});
/** @param {SongData | null | undefined} s @returns {number[]} */
const scaleOf = s => (root.S88 && root.S88.SCALES && root.S88.scaleSteps((s && s.scale) || 'MAJOR')) || [0, 2, 4, 5, 7, 9, 11];

/** five notes of a seven-note scale: without its 4th and 7th, or, where it is minor, its 2nd and 6th (Model.cpp's)
 * @param {number[]} sc @param {number[]} [half] */
const five = (sc, half = sc) => (sc.length !== 7 ? sc : sc.filter((_, i) => (half.includes(4) ? i !== 3 && i !== 6 : i !== 1 && i !== 5)));
/** a SUB's rows (the key or pad of each, from the lowest), columns and the steps of one: lifeFrom's
 * @param {SongData} s @param {boolean} drum @param {Partial<Sub>} u @param {Track} [tr] @returns {LifeGrid} */
function grid(s, drum, u, tr) {
  const l = of(u), len = u.len ?? 16, lo = u.lo ?? 0, hi = u.hi ?? 127;
  const step = Math.max(clamp(Math.round(l.step), 1, 16), Math.ceil(len / 256)), cols = Math.ceil(len / step);
  const o = !drum && (s?.tuning || tr?.tuning) && root.S88.octave ? root.S88.octave(s, tr) : null;
  const of7 = o ? o.steps : scaleOf(s), sc = l.keys === 'FIVE' ? five(of7, scaleOf(s)) : of7;
  const key = o ? o.key : (s && s.key) || 0, per = o ? o.per : 12;
  /** @type {number[]} */ const all = [];
  /** @type {number[]} */ const keys = [];
  for (let n = lo; n <= hi; ++n) { all.push(n); if (drum || l.keys === 'ALL' || sc.includes((((n - key) % per) + per) % per)) keys.push(n); }
  const use = keys.length ? keys : all; use.length = Math.min(use.length, 64, Math.floor(4096 / cols));
  return { keys: use, rows: use.length, cols, step };
}
/** @type {Map<string, LifeRun>} */
const kept = new Map(); // the last few runs, by what they are
/** a SUB's run, and what makes notes of it
 * @param {SongData} s @param {boolean} drum @param {Sub} u @param {Track} [tr] */
function run(s, drum, u, tr) {
  const l = of(u), g = grid(s, drum, u, tr);
  const spec = { rule: l.rule, rows: g.rows, cols: g.cols, wrap: l.wrap, seed: l.seed, fill: l.fill, cells: l.cells || null, end: l.end };
  const id = JSON.stringify(spec);
  let r = kept.get(id); if (r) kept.delete(id); else r = A().begin(spec);
  kept.set(id, r);
  if (kept.size > 24) { const first = kept.keys().next().value; if (first !== undefined) kept.delete(first); }
  return { l, g, run: r };
}
/** which picture plays, when the pattern has played so many times before in the song
 * @param {Sub} u @param {number} plays */
const pictureAt = (u, plays) => Math.floor(Math.max(0, plays) / clamp(of(u).every, 1, 16));
/** the notes of picture g, as the pattern's
 * @param {SongData} s @param {boolean} drum @param {Sub} u @param {number} g @param {Track} [tr] @returns {Note[]} */
function notesOf(s, drum, u, g, tr) {
  const x = run(s, drum, u, tr), l = x.l;
  return A().notes(x.run.frame(g), x.g.rows, x.g.cols, l).map(n => {
    const at = n.c * x.g.step;
    return { s: u.s + at, n: x.g.keys[n.r] ?? u.lo, l: Math.min(n.len * x.g.step, u.len - at), v: n.v, p: 100, c: 0, r: 1, o: 0, g: 0, a: 0 };
  });
}
/** cells from notes: each on the row nearest its key, joined cells for a long one
 * @param {SongData} s @param {boolean} drum @param {Sub} u @param {Note[]} notes @param {boolean} joined @param {Track} [tr] @returns {number[]} */
function cellsFrom(s, drum, u, notes, joined, tr) {
  const g = grid(s, drum, u, tr);
  /** @type {Set<number>} */ const out = new Set();
  for (const n of notes) {
    let r = 0; g.keys.forEach((k, i) => { if (Math.abs(k - n.n) < Math.abs((g.keys[r] ?? 0) - n.n)) r = i; });
    const c0 = Math.floor((n.s - u.s) / g.step), c1 = joined ? Math.max(c0, Math.ceil((n.s - u.s + (n.l || 1)) / g.step - 1e-6) - 1) : c0;
    for (let c = c0; c <= Math.min(c1, g.cols - 1); ++c) if (c >= 0) out.add(c + 256 * r);
  }
  return [...out].sort((a, b) => a - b);
}
/** the drawn cells of a box that is now another box: each stays at its step and its key
 * @param {SongData} s @param {boolean} drum @param {Sub} u @param {Partial<Sub>} to @param {Track} [tr] @returns {SubLifeData | null | undefined} */
function rebase(s, drum, u, to, tr) {
  const l = u.life; if (!l || !l.cells) return l;
  const a = grid(s, drum, u, tr), b = grid(s, drum, Object.assign({}, to, { life: l }), tr);
  /** @type {number[]} */ const out = [];
  for (const v of l.cells) {
    const c = v & 255, r = (v >> 8) & 255, c2 = c + Math.round((u.s - (to.s ?? u.s)) / a.step);
    const ak = a.keys[r], r2 = ak !== undefined ? b.keys.indexOf(ak) : -1;
    if (c2 >= 0 && c2 < b.cols && r2 >= 0) out.push(c2 + 256 * r2 + (v & 0xFF0000));
  }
  return Object.assign({}, l, { cells: out });
}
/** a rule by its name or its text, or null; and the first pictures there are @param {string} t */
const ruleOf = t => { const n = String(t || '').trim().toUpperCase(), r = A().RULES.find(x => x.name === n); return r ? r.rule : A().typed(n); };
/** @param {string} t */
const isShape = t => A().SHAPES.some(([id, name]) => id === String(t).toLowerCase() || name === String(t).toUpperCase());
/** what a command asks for (a rule by name, a first picture by its shape's name), as change() takes it
 * @type {S88SubLifeApi['asked']} */
function asked(s, drum, u, a, tr) {
  /** @type {Partial<Record<keyof LifeSettings | 'cells', unknown>>} */
  const by = {};
  for (const f of [...Object.keys(DEFAULTS), 'cells']) {
    const val = Reflect.get(a, f);
    if (val != null) Reflect.set(by, f, val);
  }
  if (by.rule != null) by.rule = ruleOf(String(by.rule));
  if ((Reflect.get(a, 'seed') != null || Reflect.get(a, 'fill') != null) && !Reflect.get(a, 'cells') && !Reflect.get(a, 'shape')) by.cells = null;
  const shapeArg = Reflect.get(a, 'shape');
  if (shapeArg != null) {
    const found = A().SHAPES.find(([i, name]) => i === String(shapeArg).toLowerCase() || name === String(shapeArg).toUpperCase());
    const id = found ? found[0] : 'random';
    const nextRule = typeof by.rule === 'string' ? by.rule : of(u).rule;
    const g = grid(s, drum, Object.assign({}, u, { life: Object.assign({}, u.life, by) }), tr);
    by.cells = A().shape(id, g.rows, g.cols, nextRule);
  }
  return by;
}
/** @param {unknown} v @returns {v is 'AGAIN' | 'NEW' | 'HOLD'} */
const isEnd = v => v === 'AGAIN' || v === 'NEW' || v === 'HOLD';
/** @param {unknown} v @returns {v is 'SCALE' | 'FIVE' | 'ALL'} */
const isKeys = v => v === 'SCALE' || v === 'FIVE' || v === 'ALL';
/** a life with some of it changed, kept to its ranges; null when the rule is none
 * @type {S88SubLifeApi['change']} */
function change(l, by) {
  const byRule = Reflect.get(by, 'rule');
  const merged = Object.assign({}, l || {}, by);
  const rawRule = byRule == null ? (typeof Reflect.get(merged, 'rule') === 'string' ? String(Reflect.get(merged, 'rule')) : DEFAULTS.rule) : A().typed(String(byRule));
  if (!rawRule) return null;
  /** @type {SubLifeData} */
  const x = { rule: rawRule };
  /** @type {readonly [keyof Pick<SubLifeData, 'seed' | 'fill' | 'every' | 'step' | 'most' | 'v'>, number, number][]} */
  const ranges = [['seed', 0, 999999], ['fill', 0, 100], ['every', 1, 16], ['step', 1, 16], ['most', 1, 16], ['v', 1, 127]];
  for (const [k, a, b] of ranges) {
    const val = Reflect.get(merged, k);
    if (val != null) {
      const clamped = clamp(Math.round(Number(val) || 0), a, b);
      if (clamped !== DEFAULTS[k]) x[k] = clamped;
    }
  }
  /** @type {readonly (keyof Pick<SubLifeData, 'wrap' | 'join' | 'flat' | 'fresh'>)[]} */
  const flags = ['wrap', 'join', 'flat', 'fresh'];
  for (const k of flags) {
    const val = Reflect.get(merged, k);
    if (val != null) {
      const bit = val ? 1 : 0;
      if (bit !== DEFAULTS[k]) x[k] = bit;
    }
  }
  const endVal = Reflect.get(merged, 'end');
  if (endVal != null) {
    if (!isEnd(endVal)) return null;
    if (endVal !== DEFAULTS.end) x.end = endVal;
  }
  const keysVal = Reflect.get(merged, 'keys');
  if (keysVal != null) {
    if (!isKeys(keysVal)) return null;
    if (keysVal !== DEFAULTS.keys) x.keys = keysVal;
  }
  const cellsVal = Reflect.get(merged, 'cells');
  if (Array.isArray(cellsVal)) {
    x.cells = [...new Set(cellsVal.filter(v => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 0x1000000))].slice(0, 4096).sort((a, b) => a - b);
  }
  return x;
}
/** @type {S88SubLifeApi} */
const api = { DEFAULTS, ENDS, KEYS, ruleOf, isShape, asked, of, grid, run, pictureAt, notesOf, cellsFrom, rebase, change };
root.S88SubLife = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
