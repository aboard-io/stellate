// Life Lab, as the labs' store has it (lab-store.js): cells that live by a rule, on a grid of keys by steps, played round and round. It
// is a LIFE SUB without a pattern (ui/os/doc/sub-life.js): the same rules, settings, pictures and notes, so what is heard here is what
// a kept SUB plays. life: the SUB's own settings, all of them there; rows, len: the grid; gen: the picture that is on, 0 the first;
// auto: a new picture each time round. While it plays, the picture that is on is the player's, and where it stops is where it is left.
// The commands are ui/os/app/lab-life.js, the page ui/life-lab.js.
// Defines window.S88LifePlay { on, step, gen(), changed, start(t), stop(), box(state), grid(state), notes(state, gen) }.
(function (/** @type {any} */ root) {
'use strict';
const Store = root.S88LabStore, A = root.S88Automata, L = root.S88SubLife; if (!Store || !A || !L) return;
const KEYS = /** @type {Record<number, number>} */ ({ 8: 57, 12: 48, 16: 45 }); // (how many rows: the lowest key)
const song = () => (root.S88 && root.S88.song) || { key: 0, scale: 'MAJOR', bpm: 120 };
/** the settings, all of them, or a SUB's: those that are not as usual */
const full = (/** @type {any} */ l) => { const x = L.change(l || {}, {}) || { rule: L.DEFAULTS.rule }; return Object.assign({}, L.DEFAULTS, { cells: null }, x); }, spare = (/** @type {any} */ l) => L.change(l, {});
/** the box it would be in a pattern: as many keys as there are rows */
const box = (/** @type {any} */ s) => { const u = { type: 'LIFE', s: 0, len: s.len, lo: KEYS[s.rows], hi: KEYS[s.rows], sel: 0, vars: [{ rep: 1, notes: [] }], life: spare(s.life) }; while (u.hi < 127 && L.grid(song(), false, u).rows < s.rows) u.hi++; return u; };
const grid = (/** @type {any} */ s) => L.grid(song(), false, box(s)), notes = (/** @type {any} */ s, /** @type {number} */ gen) => L.notesOf(song(), false, box(s), gen);
const first = (/** @type {any} */ s, /** @type {string} */ id) => { const g = grid(s); return A.shape(id, g.rows, g.cols, s.life.rule); };
const read = (/** @type {any} */ o) => {
  const n = o || {}, s = { life: full(n.life), rows: KEYS[n.rows] ? n.rows : 8, len: n.len === 32 ? 32 : 16, gen: Number.isInteger(n.gen) && n.gen > 0 ? Math.min(9999, n.gen) : 0, auto: n.auto === undefined ? 1 : n.auto ? 1 : 0 };
  if (!n.life) { s.life.keys = 'FIVE'; s.life = full({ ...s.life, cells: first(s, 'gliders') }); } return s;
};
/** @type {Record<string, any[]>} */ const NUM = { every: ['TIMES ROUND A PICTURE', 1, 16], step: ['STEPS A CELL', 1, 16], most: ['MOST AT ONCE', 1, 16], v: ['VELOCITY', 1, 127] };
/** @type {Record<string, [string, string[], any[]]>} */ const PICK = { end: ['WHEN IT DIES OR SETTLES', ['START AGAIN', 'NEW RANDOM', 'HOLD'], ['AGAIN', 'NEW', 'HOLD']], wrap: ['EDGES', ['JOINED', 'WALLS'], [1, 0]], keys: ['KEYS', ['FIVE NOTES', 'SCALE', 'ALL KEYS'], ['FIVE', 'SCALE', 'ALL']], join: ['SIDE BY SIDE', ['ONE LONG NOTE', 'SEPARATE'], [1, 0]], fresh: ['WHICH SOUND', ['ALL', 'ONLY NEW ONES'], [0, 1]], flat: ['OLDER CELLS', ['QUIETER', 'AS LOUD'], [0, 1]] };
const own = (/** @type {any} */ o, /** @type {string} */ k) => Object.prototype.hasOwnProperty.call(o, k);
const setting = (/** @type {any} */ _, /** @type {string} */ k) => {
  const number = (/** @type {any[]} */ path, /** @type {string} */ name, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {number} */ def, /** @type {any} */ show = String) => ({ path, name, lo, hi, step: 1, int: true, def, show }), random = () => [[['life', 'cells'], null], [['gen'], 0]];
  if (k === 'picture') return number(['gen'], 'PICTURE', 0, 9999, 0); if (k === 'auto') return number(['auto'], 'EVERY TIME ROUND', 0, 1, 1, (/** @type {number} */ v) => (v ? 'ON' : 'OFF'));
  if (k === 'seed') return { ...number(['life', 'seed'], 'RANDOM NUMBER', 0, 999999, 1), also: random }; if (k === 'fill') return { ...number(['life', 'fill'], 'HOW FULL', 0, 100, 30, (/** @type {number} */ v) => v + '%'), also: random };
  if (own(NUM, k)) return number(['life', k], NUM[k][0], NUM[k][1], NUM[k][2], L.DEFAULTS[k]); if (own(PICK, k)) return { path: ['life', k], name: PICK[k][0], names: PICK[k][1], values: PICK[k][2] };
  return k === 'rows' ? { path: ['rows'], name: 'KEYS HIGH', names: ['8', '12', '16'], values: [8, 12, 16] } : k === 'len' ? { path: ['len'], name: 'STEPS LONG', names: ['16', '32'], values: [16, 32] } : null;
};
const begun = (/** @type {any} */ s, /** @type {any} */ cells) => { s.life = full({ ...s.life, cells }); s.gen = 0; };
/** @type {Record<string, (s: any, a: any) => any>} */
const acts = {
  /** a rule by its name or its text, and the first picture that suits it */
  rule: (s, a) => { const rule = L.ruleOf(a.value), r = A.RULES.find((/** @type {any} */ x) => x.rule === rule); if (!rule) return S88L10n.t('ui-lab-life-no-rule-value-give-a-name-notice', { value: String(a.value) }); s.life.rule = rule; if (r && r.fill != null) s.life.fill = r.fill; begun(s, first(s, (r && r.from) || 'random')); },
  shape: (s, a) => { if (!L.isShape(a.value)) return S88L10n.t('ui-lab-life-no-shape-value-notice', { value: String(a.value) }); const [id] = A.SHAPES.find((/** @type {any} */ [i, name]) => i === String(a.value).toLowerCase() || name === String(a.value).toUpperCase()); begun(s, first(s, id)); },
  /** the first picture as it was drawn; none: by the random number */
  cells: (s, a) => { begun(s, a.cells || null); },
  cell: (s, a) => { const g = grid(s), c = a.step - 1, r = a.row - 1; if (!(Number.isInteger(c) && c >= 0 && c < g.cols && Number.isInteger(r) && r >= 0 && r < g.rows)) return S88L10n.t('ui-lab-life-the-grid-is-cols-across-by-notice', { cols: String(g.cols), rows: String(g.rows) }); const f = L.run(song(), false, box(s)).run.frame(0), R = A.parse(s.life.rule), k = c + 256 * r; let list = s.life.cells; if (!list) { list = []; for (let q = 0; q < g.rows; ++q) for (let x = 0; x < g.cols; ++x) { const v = f.cells[q * g.cols + x]; if (v) list.push(x + 256 * q + 65536 * (v === A.pens(R)[0] ? 0 : v)); } } const there = list.some((/** @type {number} */ v) => (v & 65535) === k), on = a.on == null ? !there : !!a.on; list = list.filter((/** @type {number} */ v) => (v & 65535) !== k); if (on) list.push(k); begun(s, list); },
  grow: (s, a) => { s.gen = Math.min(9999, (Number.isInteger(a.from) && a.from >= 0 ? a.from : s.gen) + 1); },
};
Store.define({ id: 'life', title: S88L10n.t('ui-lab-life-life-lab-title'), fresh: () => read(null), read, setting, keys: () => ['picture', 'auto', 'rows', 'len', 'seed', 'fill', ...Object.keys(PICK), ...Object.keys(NUM)], acts,
  rest: (/** @type {any} */ was, /** @type {any} */ is) => { /** @type {[string, any][]} */ const out = []; if (was.life.rule !== is.life.rule) out.push(['rule', { value: is.life.rule }]); for (const k of ['seed', 'fill']) if (was.life[k] !== is.life[k]) out.push(['set', { control: k, value: is.life[k] }]); if (out.length || !Store.same(was.life.cells, is.life.cells)) out.push(['cells', is.life.cells ? { cells: is.life.cells } : {}]); return out; } });
// ---------------------------------------------------------------- played
/** @type {any} */ const P = { on: false, step: -1, changed: null, box, grid, notes, full, spare }; /** @type {any} */ let timer = 0, due = 0, at = 0, seen = /** @type {any} */ (null), track = 0;
const st = () => Store.state('life'), ms = () => 15000 / (song().bpm || 120), tell = () => { if (P.changed) P.changed(); };
/** the picture that is on: the player's while it plays, unless a hand or a script has chosen another */
P.gen = () => { const s = st(); if (!P.on) return s.gen; if (s !== seen) { if (seen && (s.gen !== seen.gen || !Store.same(s.life.cells, seen.life.cells) || s.life.rule !== seen.life.rule)) at = s.gen; seen = s; } return at; };
const beat = () => {
  if (!P.on) return; const s = st(); P.gen(); P.step = (P.step + 1) % s.len; if (P.step === 0 && s.auto && due) ++at; const M = root.S88;
  for (const n of notes(s, P.gen())) if (n.s === P.step) { try { M.noteOn(track, n.n, n.v); setTimeout(() => M.noteOff(track, n.n), Math.max(60, n.l * ms() * 0.95)); } catch (e) { /* (no sound here) */ } }
  tell(); due = Math.max((due || Date.now()) + ms(), Date.now() - 60); timer = setTimeout(beat, Math.max(0, due - Date.now())); const q = /** @type {any} */ (timer); if (q && q.unref) q.unref();
};
P.start = (/** @type {number} */ t) => { P.stop(); track = t; seen = st(); at = seen.gen; due = 0; P.on = true; P.step = -1; try { if (root.S88.start) root.S88.start(); } catch (e) { /* (no sound here) */ } beat(); };
/** stopped: the picture it had come to */
P.stop = () => { const g = P.gen(); clearTimeout(timer); P.on = false; P.step = -1; tell(); return g; };
root.S88LifePlay = P;
})(typeof window !== 'undefined' ? window : globalThis);
