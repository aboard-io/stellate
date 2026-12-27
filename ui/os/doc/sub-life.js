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
(function (root) {
'use strict';
const A = () => root.S88Automata || require('../music/automata.js');
const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));
/** @type {{ [k: string]: any }} */ const DEFAULTS = { rule: 'B3/S23', seed: 1, fill: 30, wrap: 1, end: 'AGAIN', every: 1, step: 1, keys: 'SCALE', most: 4, join: 1, v: 100, flat: 0, fresh: 0 };
const ENDS = ['AGAIN', 'NEW', 'HOLD'], KEYS = ['SCALE', 'FIVE', 'ALL'];
const of = (/** @type {any} */ u) => Object.assign({}, DEFAULTS, u.life || {});
const scaleOf = (/** @type {any} */ s) => (root.S88 && root.S88.SCALES && root.S88.scaleSteps((s && s.scale) || 'MAJOR')) || [0, 2, 4, 5, 7, 9, 11];

/** five notes of a seven-note scale: without its 4th and 7th, or, where it is minor, its 2nd and 6th (Model.cpp's) */
const five = (/** @type {number[]} */ sc, half = sc) => (sc.length !== 7 ? sc : sc.filter((/** @type {any} */ _, /** @type {number} */ i) => (half.includes(4) ? i !== 3 && i !== 6 : i !== 1 && i !== 5)));
/** a SUB's rows (the key or pad of each, from the lowest), columns and the steps of one: lifeFrom's */
function grid(/** @type {any} */ s, /** @type {boolean} */ drum, /** @type {any} */ u, /** @type {any} */ tr = null) {
  const l = of(u), step = Math.max(clamp(Math.round(l.step), 1, 16), Math.ceil(u.len / 256)), cols = Math.ceil(u.len / step), o = !drum && (s?.tuning || tr?.tuning) ? root.S88.octave(s, tr) : null, of7 = o ? o.steps : scaleOf(s), sc = l.keys === 'FIVE' ? five(of7, scaleOf(s)) : of7, key = o ? o.key : (s && s.key) || 0, per = o ? o.per : 12, all = [], keys = [];
  for (let n = u.lo; n <= u.hi; ++n) { all.push(n); if (drum || l.keys === 'ALL' || sc.includes((((n - key) % per) + per) % per)) keys.push(n); }
  const use = keys.length ? keys : all; use.length = Math.min(use.length, 64, Math.floor(4096 / cols));
  return { keys: use, rows: use.length, cols, step };
}
const kept = new Map(); // the last few runs, by what they are
/** a SUB's run, and what makes notes of it */
function run(/** @type {any} */ s, /** @type {boolean} */ drum, /** @type {any} */ u, /** @type {any} */ tr = null) {
  const l = of(u), g = grid(s, drum, u, tr), spec = { rule: l.rule, rows: g.rows, cols: g.cols, wrap: l.wrap, seed: l.seed, fill: l.fill, cells: l.cells || null, end: l.end }, id = JSON.stringify(spec);
  let r = kept.get(id); if (r) kept.delete(id); else r = A().begin(spec);
  kept.set(id, r); if (kept.size > 24) kept.delete(kept.keys().next().value);
  return { l, g, run: r };
}
/** which picture plays, when the pattern has played so many times before in the song */
const pictureAt = (/** @type {any} */ u, /** @type {number} */ plays) => Math.floor(Math.max(0, plays) / clamp(of(u).every, 1, 16));
/** the notes of picture g, as the pattern's */
function notesOf(/** @type {any} */ s, /** @type {boolean} */ drum, /** @type {any} */ u, /** @type {number} */ g, /** @type {any} */ tr = null) {
  const x = run(s, drum, u, tr), l = x.l;
  return A().notes(x.run.frame(g), x.g.rows, x.g.cols, l).map(n => { const at = n.c * x.g.step; return { s: u.s + at, n: x.g.keys[n.r], l: Math.min(n.len * x.g.step, u.len - at), v: n.v, p: 100, c: 0, r: 1, o: 0, g: 0, a: 0 }; });
}
/** cells from notes: each on the row nearest its key, joined cells for a long one */
function cellsFrom(/** @type {any} */ s, /** @type {boolean} */ drum, /** @type {any} */ u, /** @type {any[]} */ notes, /** @type {boolean} */ joined, /** @type {any} */ tr = null) {
  const g = grid(s, drum, u, tr), out = new Set();
  for (const n of notes) {
    let r = 0; g.keys.forEach((k, i) => { if (Math.abs(k - n.n) < Math.abs(g.keys[r] - n.n)) r = i; });
    const c0 = Math.floor((n.s - u.s) / g.step), c1 = joined ? Math.max(c0, Math.ceil((n.s - u.s + (n.l || 1)) / g.step - 1e-6) - 1) : c0;
    for (let c = c0; c <= Math.min(c1, g.cols - 1); ++c) if (c >= 0) out.add(c + 256 * r);
  }
  return [...out].sort((a, b) => a - b);
}
/** the drawn cells of a box that is now another box: each stays at its step and its key */
function rebase(/** @type {any} */ s, /** @type {boolean} */ drum, /** @type {any} */ u, /** @type {any} */ to, /** @type {any} */ tr = null) {
  const l = u.life; if (!l || !l.cells) return l;
  const a = grid(s, drum, u, tr), b = grid(s, drum, Object.assign({}, to, { life: l }), tr), out = [];
  for (const v of l.cells) { const c = v & 255, r = v >> 8 & 255, c2 = c + Math.round((u.s - to.s) / a.step), r2 = b.keys.indexOf(a.keys[r]); if (c2 >= 0 && c2 < b.cols && r2 >= 0) out.push(c2 + 256 * r2 + (v & 0xFF0000)); }
  return Object.assign({}, l, { cells: out });
}
/** a rule by its name or its text, or null; and the first pictures there are */
const ruleOf = (/** @type {string} */ t) => { const n = String(t || '').trim().toUpperCase(), r = A().RULES.find(x => x.name === n); return r ? r.rule : A().typed(n); };
const isShape = (/** @type {string} */ t) => A().SHAPES.some((/** @type {[string, string]} */ [id, name]) => id === String(t).toLowerCase() || name === String(t).toUpperCase());
/** what a command asks for (a rule by name, a first picture by its shape's name), as change() takes it */
function asked(/** @type {any} */ s, /** @type {boolean} */ drum, /** @type {any} */ u, /** @type {any} */ a, /** @type {any} */ tr = null) {
  /** @type {any} */ const by = {}; for (const f of Object.keys(DEFAULTS).concat('cells')) if (a[f] != null) by[f] = a[f];
  if (by.rule != null) by.rule = ruleOf(by.rule); if ((a.seed != null || a.fill != null) && !a.cells && !a.shape) by.cells = null;
  if (a.shape != null) { const [id] = A().SHAPES.find((/** @type {[string, string]} */ [i, name]) => i === String(a.shape).toLowerCase() || name === String(a.shape).toUpperCase()) || ['random'], g = grid(s, drum, Object.assign({}, u, { life: Object.assign({}, u.life, by) }), tr); by.cells = A().shape(id, g.rows, g.cols, by.rule || of(u).rule); }
  return by;
}
/** a life with some of it changed, kept to its ranges; null when the rule is none */
function change(/** @type {any} */ l, /** @type {any} */ by) {
  /** @type {any} */ const x = Object.assign({}, l, by); const rule = by.rule == null ? x.rule || DEFAULTS.rule : A().typed(by.rule); if (!rule) return null;
  x.rule = rule;
  /** @type {[string, number, number][]} */ ([['seed', 0, 999999], ['fill', 0, 100], ['every', 1, 16], ['step', 1, 16], ['most', 1, 16], ['v', 1, 127]]).forEach(([k, a, b]) => { if (x[k] != null) x[k] = clamp(Math.round(Number(x[k]) || 0), a, b); });
  for (const k of ['wrap', 'join', 'flat', 'fresh']) if (x[k] != null) x[k] = x[k] ? 1 : 0;
  if ((x.end != null && !ENDS.includes(x.end)) || (x.keys != null && !KEYS.includes(x.keys))) return null;
  if (Array.isArray(x.cells)) x.cells = [...new Set(x.cells.filter((/** @type {number} */ v) => Number.isInteger(v) && v >= 0 && v < 0x1000000))].slice(0, 4096).sort((a, b) => a - b); else delete x.cells;
  for (const k of Object.keys(x)) if (k !== 'rule' && k !== 'cells' && (!(k in DEFAULTS) || x[k] === DEFAULTS[k])) delete x[k];
  return x;
}
root.S88SubLife = { DEFAULTS, ENDS, KEYS, ruleOf, isShape, asked, of, grid, run, pictureAt, notesOf, cellsFrom, rebase, change };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88SubLife;
})(typeof window !== 'undefined' ? window : globalThis);
