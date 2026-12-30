// What a plug-in's parameter does to its song, and how it reads: the page, plugins/bake.mjs and the tests use this, and the shell does the
// same (PluginShell.cpp: Move and Knob; plugins/settings-check.cpp prints what it says, and tests/plugin-settings.test.mjs holds the two together).
//   q     a parameter of plugin.json: { name, unit, min, max, curve, names?, between?, steps?, none?, sets: [set, ...] }
//   set   { path, sub?, t, words?, by?, or? }: the place in the song, and in a text of the song that is itself JSON (a step may be { id }: the
//         item with that id); its value at even steps from 0 to 1 (WORDS: or what is written there for each choice, a word or a list); BY { of, most }: how far it goes there
//         depends on what is written at OF; OR: what it is where the song does not say; AS: between the ends of T it goes the parameter's own way
(function (root) {
'use strict';
/** @param {unknown} o @param {PlugPath[number]} k @returns {unknown} */
const step = (o, k) => (o == null ? undefined : k && typeof k === 'object' ? (Array.isArray(o) ? o.find(x => x && x.id === k.id) : undefined) : typeof o === 'object' ? Reflect.get(o,k) : undefined);
const at = (/** @type {unknown} */ o, /** @type {PlugPath} */ p) => p.reduce(step, o), clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));
/** how many places a parameter has, or 0 for one that turns freely */
const places = (/** @type {PlugParam} */ q) => (q.between ? 0 : q.names ? q.names.length : q.steps || 0);
const snap = (/** @type {PlugParam} */ q, /** @type {number} */ x) => { const n = places(q); x = clamp(x, 0, 1); return n > 1 ? Math.round(x * (n - 1)) / (n - 1) : x; };
const real = (/** @type {PlugParam} */ q, /** @type {number} */ x) => { const { min: a, max: b, curve: c } = q; return c === 'log' ? a * Math.pow(b / a, x) : c === 'square' ? a + (b - a) * x * x : c === 'cube' ? a + (b - a) * x ** 3 : a + (b - a) * x; };
const norm = (/** @type {PlugParam} */ q, /** @type {number} */ v) => { const { min: a, max: b, curve: c } = q; v = clamp(v, Math.min(a, b), Math.max(a, b)); return c === 'log' ? Math.log(v / a) / Math.log(b / a) : c === 'square' ? Math.sqrt((v - a) / (b - a)) : c === 'cube' ? Math.cbrt((v - a) / (b - a)) : (v - a) / (b - a); };
/** a number that is whole but for the arithmetic, whole */
const whole = (/** @type {number} */ v) => { const n = Math.round(v); return Math.abs(v - n) < 1e-6 ? n : v; };
/** what is written at S when Q is at X. FROM: the thing SUB is in, for BY */
/** @param {PlugParam} q @param {PlugMove} s @param {number} x @param {unknown} [from] */
function value(q, s, x, from) {
  x = snap(q, x);
  if (s.words) return s.words[Math.round(clamp(x, 0, 1) * (s.words.length - 1))];
  if (s.by) { const most = s.by.most[String(at(from, s.by.of))]; if (most != null) return Math.round(clamp(x, 0, 1) * most); }
  if (s.as) x = (real(q, x) - q.min) / (q.max - q.min);
  const p = clamp(x, 0, 1) * (s.t.length - 1), i = Math.min(s.t.length - 2, Math.floor(p)); return whole(Number(s.t[i]) + (Number(s.t[i + 1]) - Number(s.t[i])) * (p - i));
}
/** where Q is when V is written at S, 0 to 1, or -1 when it cannot say */
/** @param {PlugParam} q @param {PlugMove} s @param {unknown} v @param {unknown} [from] */
function where(q, s, v, from) {
  if (s.words) { const w = JSON.stringify(v), i = s.words.findIndex(x => JSON.stringify(x) === w); return i < 0 ? -1 : i / (s.words.length - 1); }
  const number = Number(v); if (!Number.isFinite(number)) return -1; if (s.by) { const most = s.by.most[String(at(from, s.by.of))]; if (most != null) return clamp(number / most, 0, 1); }
  let best = 0, d = Infinity; const { t } = s; for (let i = 0; i < t.length - 1; ++i) { const a = Number(t[i]), b = Number(t[i + 1]), x = b === a ? 0 : clamp((number - a) / (b - a), 0, 1), e = Math.abs(a + (b - a) * x - number); if (e < d - 1e-12) { d = e; best = (i + x) / (t.length - 1); } } return s.as ? norm(q, q.min + best * (q.max - q.min)) : best;
}
/** where Q is in SONG by its place S, 0 to 1, or -1: the song has no such place. READ: the texts of it that have been read, kept from one to the next */
/** @param {PlugParam} q @param {unknown} song @param {PlugMove} s */
function stands(q, song, s, read = new Map()) { let v = at(song, s.path), from = song; if (s.sub) { if (typeof v !== 'string') return -1; if (!read.has(v)) read.set(v, JSON.parse(v)); from = read.get(v); v = at(from, s.sub); } if (v === undefined) v = s.or; return v === undefined ? -1 : where(q, s, v, from); }
/** ROOT with V at the place P, where the last name may be new; the same ROOT when there is no such place */
/** @template T @param {T} root @param {PlugPath} p @param {unknown} v @returns {T} */
function put(root, p, v) {
  const up = at(root, p.slice(0, -1)), k = p[p.length - 1];
  if (up == null || typeof up !== 'object' || (Array.isArray(up) && typeof k === 'number' && !(k in up))) return root;
  /** @template U @param {U} o @param {number} i @returns {U} */
  function go(o, i) {
    const key = p[i];
    if (!o || typeof o !== 'object' || key === undefined) return o;
    const n = typeof key === 'object' ? (Array.isArray(o) ? o.findIndex(x => x?.id === key.id) : -1) : key;
    if (n === -1) return o;
    const copy = Object.assign(Array.isArray(o) ? [] : {}, o);
    Reflect.set(copy, n, i+1 === p.length ? v : go(Reflect.get(o,n), i+1));
    return copy;
  }
  return go(root, 0);
}
const fixed = (/** @type {number} */ v, /** @type {number} */ d) => { const p = 10 ** d, n = Math.floor(Math.abs(v) * p + 0.5) / p; return (v < 0 && n > 0 ? '-' : '') + n.toFixed(d); };
const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** a parameter as it reads at X: "12 ms", "Low 12", "L 30" */
/** @param {PlugParam} q @param {number} x */
function text(q, x) {
  x = snap(q, x); const v = real(q, x), a = Math.floor(Math.abs(v) * 1e4 + 0.5) / 1e4, u = q.unit, plus = q.min < 0 && Number(fixed(v, 2)) > 0 ? '+' : '';
  if (q.marks) {
    const keys = Object.keys(q.marks);
    if (keys.length) return q.marks[keys.reduce((a,b)=>Math.abs(+a-v)<=Math.abs(+b-v)?a:b)] || "";
  }
  if (q.names) return q.names[clamp(Math.round(v - q.min), 0, q.names.length - 1)] || "";
  if (q.none && Math.round(v) === 0) return q.none;
  if (u === 'keys') { const k = Math.round(v); return String(NOTES[k % 12]) + (Math.floor(k / 12) - 1); }
  if (u === 'pan') { const k = Math.round(a); return k ? (v < 0 ? 'L ' : 'R ') + k : 'Center'; }
  if (u === 's' || u === 'ms') { const m = u === 's' ? v * 1000 : v; return m === 0 ? '0 ms' : m < 10 ? fixed(m, 1) + ' ms' : m < 1000 ? fixed(m, 0) + ' ms' : m < 10000 ? fixed(m / 1000, 2) + ' s' : m < 120000 ? fixed(m / 1000, 1) + ' s' : fixed(m / 60000, 1) + ' min'; }
  if (u === 'Hz') return a >= 1000 ? fixed(v / 1000, 2) + ' kHz' : fixed(v, a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : 3) + ' Hz';
  if (q.steps) return (q.min < 0 && v > 0 ? '+' : '') + fixed(v, 0) + (u ? ' ' + u : '');
  if (u === '%') return plus + fixed(v, q.max - q.min <= 20 ? 1 : 0) + '%';
  if (u === '\u00b0') return fixed(v, 0) + u;
  return plus + fixed(v, u === 'cm' ? 0 : u === 'cents' || u === 'dB' || u === 'm' || u === '/min' || (!u && q.max - q.min > 5) ? 1 : 2) + (u ? ' ' + u : '');
}
/** the song as the engine plays it: a rack as the net it is, or the numbers it is worked out to (HS, O: the app's S88Hosts, S88Ops) */
/** @param {PlugHosts} HS @param {PlugOps} O @param {PlugSong} doc */
function played(HS, O, doc) {
  const s = O.clone(HS.expand ? HS.expand(doc) : doc); if (s.tracks[0].patch.ops[0].type === 'NET') { delete s.micro; s.tables = []; return s; }
  s.micro = O.clone((doc.micro || []).length ? HS.expand(doc).micro || [] : []); for (const m of s.micro) if (m && m.wave && Array.isArray(m.wave.init)) while (m.wave.init.length < 128) m.wave.init.push(0); // (what it leaves off is nought, and a setting may be there)
  return s;
}
/** where the settings of a patch bay that are not among its twelve knobs are, in the numbers it is worked out to: { a parameter's id: its sets }.
 *  A cord moved puts them elsewhere, so this is asked again then. ALL: the parameters, each with its panel's `key` */
/** @param {PlugHosts} HS @param {PlugOps} O @param {PlugSong} doc @param {PlugParam[]} all */
function numbers(HS, O, doc, all) {
  /** @type {PlugMapping} */
  const out = {}; const base = played(HS, O, doc).micro, walk = (/** @type {unknown} */ a, /** @type {unknown} */ b, /** @type {PlugPath} */ path, /** @type {PlugPath[]} */ to) => { if (a === b) return; if (b && typeof b === 'object') { for (const k of Object.keys(b)) walk(step(a,k), step(b,k), [...path, Array.isArray(b) ? +k : k], to); } else if (typeof b === 'number' && ['code', 'init'].includes(String(path[3]))) to.push(path); };
  for (const q of all) {
    if (!q.key || q.sets[0]?.path[3] === 'rack') continue; const key = q.key, at_ = (/** @type {number} */ v) => { const r = HS.setOps(doc, 0, key, v * (q.scale || 1)); return r.error ? base : played(HS, O, O.applyAll(doc, r.ops || [])).micro; };
    const mid = (q.min + q.max) / 2, ends = [q.min, q.max, mid].map(at_), to = new Map(); for (const e of ends) {
      /** @type {PlugPath[]} */
       const l = []; walk(base, e, ['micro'], l); for (const p of l) to.set(p.join('.'), p); }
    const read = (/** @type {unknown} */ m, /** @type {PlugPath} */ p) => Number(at(m, p.slice(1)) ?? 0), near = [...to.values()].every(p => { const [a, b, c] = ends.map(m => read(m, p)); return Math.abs((Number(a) + Number(b)) / 2 - Number(c)) < 1e-6; }), n = near && !q.curve && !(places(q) > 2) ? 2 : places(q) || 33, all_ = n === 2 ? ends.slice(0, 2) : Array.from({ length: n }, (_, i) => at_(real(q, i / (n - 1))));
    if (to.size) out[q.key] = [...to.values()].map(p => ({ path: p, t: all_.map(m => read(m, p) ?? 0) }));
  }
  return out;
}
/** @type {PlugMoves} */
const moves = { played, numbers, put, at, places, snap, real, norm, value, where, stands, text };
root.S88PluginMoves = moves;
if (typeof module !== 'undefined' && module.exports) module.exports = moves;
})(typeof window !== 'undefined' ? window : globalThis);
