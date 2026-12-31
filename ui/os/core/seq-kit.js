// WHAT THE FOUR UNRULY SEQUENCERS SHARE (docs/UNRULY.md): frogs, a shore, knitting and a proof. Each is a lab (ui/os/core/lab-store.js)
// whose run(state, env) is a pure sum: the same state plays the same notes, for ever, and any bar of it can be asked for.
//   K.hash(...whole numbers)     0 to 1, the same for the same numbers: every chance is its own, so changing one thing shuffles nothing else
//   K.env(song, t)               what a machine has to know of track t: { scale: its keys in the scale, tonic, span: steps a bar, beat, pads, mono }
//   K.key(env, degree, low)      a step of the scale over the first tonic at LOW; on a kit, a pad
//   K.finish(notes, env, len)    notes as a pattern has them: whole steps, inside it, none over another of its key
//   K.play(id, env, o)           run, kept while nothing changes. o: { from }  -> { notes, lane: 0 to 127 for each step, film, len, from }
//   K.define(lab)                a lab, with the settings and the acts they all have: seed, from, bars, low, loud; use, next, roll
(function (root) {
'use strict';
if (!root.S88LabStore && typeof require !== 'undefined') require('./lab-store.js');
const Store = root.S88LabStore;
/** @param {string} id @param {Record<string, string | number>} [o] */
const msg = (id, o) => (o ? root.S88L10n.t(id, o) : root.S88L10n.t(id));
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v)), mod = (/** @type {number} */ a, /** @type {number} */ b) => ((a % b) + b) % b;
const MOST = 256, FAR = 960; // (steps a pattern holds; the last bar one may start at)
const hash = (/** @type {number[]} */ ...l) => { let h = 0x9e3779b9; for (const x of l) { h = Math.imul(h ^ (x | 0), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; } return (h >>> 0) / 4294967296; };
/** @param {Song} song @param {number} t @returns {SeqEnv} */
const env = (song, t) => {
  const tr = song.tracks[t], M = root.S88, { beat, span } = root.S88App.audition.grid(song, tr?.div), kit = tr?.mode === 3;
  return { scale: kit ? [] : root.S88App.audition.scaleOf(song, tr || {}), tonic: song.key || 0, span, beat, pads: kit && tr ? M.padsOf(tr) : 0, mono: tr?.mode === 1 };
};
/** @type {SeqEnv} */
const PLAIN = { scale: Array.from({ length: 128 }, (_, i) => i).filter(n => [0, 2, 4, 5, 7, 9, 11].includes(n % 12)), tonic: 0, span: 16, beat: 4, pads: 0, mono: false };
/** @param {SeqEnv} e @param {number} degree @param {number} low */
const key = (e, degree, low) => {
  if (e.pads) return mod(degree, e.pads);
  if (!e.scale.length) return clamp(low, 0, 127);
  let i = e.scale.findIndex(n => n >= low && mod(n - e.tonic, 12) === 0); if (i < 0) i = Math.max(0, e.scale.findIndex(n => n >= low));
  // (past the top of the keys it comes down by octaves)
  const oct = Math.max(1, e.scale.filter(n => n >= 48 && n < 60).length); let k = i + degree;
  while (k >= e.scale.length || (e.scale[k] ?? 0) > 108) k -= oct;
  while (k < 0 || (e.scale[k] ?? 128) < 21) k += oct;
  return e.scale[k] ?? clamp(low, 0, 127);
};
/** the step of the scale a key is, over the tonic at LOW: the other way round
 * @param {SeqEnv} e @param {number} n @param {number} low */
const degree = (e, n, low) => {
  if (e.pads) return mod(n, e.pads);
  if (!e.scale.length) return 0;
  const home = key(e, 0, low);
  /** @param {number} x */
  const at = x => e.scale.reduce((a, q, i) => (Math.abs(q - x) < Math.abs((e.scale[a] ?? 0) - x) ? i : a), 0);
  return at(n) - at(home);
};
/** @param {SeqNote[]} notes @param {SeqEnv} e @param {number} len @returns {SeqNote[]} */
const finish = (notes, e, len) => {
  const list = notes.map(q => ({ s: Math.round(q.s), n: q.n, l: q.l, v: clamp(Math.round(q.v), 1, 127) })).filter(q => q.s >= 0 && q.s < len).sort((a, b) => a.s - b.s || b.v - a.v);
  /** @type {SeqNote[]} */
  const out = [];
  /** @type {Map<number, SeqNote>} */
  const last = new Map();
  for (const q of list) {
    const was = e.mono ? out[out.length - 1] : last.get(q.n); if (was && was.s === q.s) continue;
    if (was && was.s + was.l > q.s) was.l = q.s - was.s; q.l = clamp(Math.round(q.l * 100) / 100, .25, len - q.s); out.push(q); last.set(q.n, q);
  }
  return out;
};
/** @type {Map<string, (s: SeqBaseState, e: SeqEnv, from: number, len: number) => SeqRunResult>} */
const runners = new Map();
/** @type {Map<string, { name: string, is: SeqPlayResult }>} */
const kept = new Map();
/** @param {unknown} v @returns {v is SeqBaseState} */
const isSeqState = v => !!v && typeof v === 'object' && 'seed' in v && 'from' in v && 'bars' in v && 'low' in v && 'loud' in v;
/** @param {string} id @param {SeqEnv} e @param {{ from?: number, state?: SeqBaseState }} [o] @returns {SeqPlayResult} */
const play = (id, e, o = {}) => {
  Store.get(id);
  const run = runners.get(id); if (!run) throw new Error('no seq lab ' + id);
  const stateFn = 'state' in Store && typeof Store.state === 'function' ? Store.state : null;
  const rawState = o.state || (stateFn ? stateFn.call(Store, id) : null);
  if (!isSeqState(rawState)) throw new Error('invalid state for ' + id);
  const s = rawState, from = o.from == null ? s.from : o.from;
  const name = JSON.stringify([s, from, e.span, e.beat, e.pads, e.mono, e.tonic, e.scale.length, e.scale[0], e.scale[3], e.scale[5]]);
  const was = kept.get(id); if (was && was.name === name) return was.is;
  const len = barsOf(s, e) * e.span, r = run(s, e, from, len);
  const is = { ...r, notes: finish(r.notes, e, len), lane: r.lane.map(v => clamp(Math.round(v), 0, 127)), len, from };
  kept.set(id, { name, is }); return is;
};
/** @param {SeqBaseState} s @param {SeqEnv} e */
const barsOf = (s, e) => Math.max(1, Math.min(s.bars, Math.floor(MOST / e.span)));
/** a whole number of O in its range, or DEF @param {unknown} v @param {number} lo @param {number} hi @param {number} def */
const whole = (v, lo, hi, def) => (typeof v === 'number' && isFinite(v) ? clamp(Math.round(v), lo, hi) : def);
/** @type {SeqOwnDef[]} */
const ALL = [
  ['seed', 'unruly-seed', 'unruly-seed-tip', 0, 9999, 1], ['from', 'unruly-from', 'unruly-from-tip', 0, FAR, 0, v => String(v + 1)], ['bars', 'unruly-bars', 'unruly-bars-tip', 1, 16, 4],
  ['low', 'unruly-low', 'unruly-low-tip', 24, 84, 60, v => root.S88?.noteName?.(v) || String(v)], ['loud', 'unruly-loud', 'unruly-loud-tip', 20, 127, 100],
];
/** @param {unknown} o @param {string} k @returns {unknown} */
const prop = (o, k) => (o && typeof o === 'object' && k in o ? Reflect.get(o, k) : undefined);
/** @template {SeqBaseState} S @template {object} [P=Partial<S>] @template [F=unknown]
 * @param {SeqLabSpec<S, P, F>} l */
const define = l => {
  const list = [...l.own, ...ALL];
  /** @param {unknown} o @returns {S} */
  const read = o => {
    /** @type {SeqBaseState} */
    const s = { seed: 1, from: 0, bars: 4, low: 60, loud: 100 };
    for (const [k, , , lo, hi, def] of list) Reflect.set(s, k, whole(prop(o, k), lo, hi, def));
    const p = l.presets.find(x => x.id === prop(o, 'preset'));
    if (p) s.preset = p.id;
    return l.read(o, s);
  };
  /** @param {SeqPreset<P> | undefined} p */
  const start = p => read(p ? { ...p.make(), preset: p.id } : {});
  runners.set(l.id, (s, e, from, len) => l.run(read(s), e, from, len));
  return Store.define({
    ...l, read, fresh: () => start(l.presets[0]), keys: () => list.map(q => q[0]),
    setting: (_s, k) => { const q = list.find(x => x[0] === k); return q ? { path: [k], name: msg(q[1]).toUpperCase(), short: msg(q[1]), tip: msg(q[2]), lo: q[3], hi: q[4], step: 1, int: true, def: q[5], show: q[6] || String } : null; },
    tidy: read,
    acts: {
      // (another one keeps where it plays: its bars, its height, how loud)
      use: (s, /** @type {SeqActArgs} */ a) => { const p = l.presets.find(x => x.id === a.value); if (!p) return msg('unruly-no-preset', { name: String(a.value ?? '') }); const n = start(p), keep = { bars: s.bars, low: s.low, loud: s.loud }; for (const k of Object.keys(s)) Reflect.deleteProperty(s, k); Object.assign(s, n, keep); return undefined; },
      next: (s, /** @type {SeqActArgs} */ a) => { const n = s.from + (a.by == null ? 1 : a.by) * s.bars; if (n < 0) return msg('unruly-first'); if (n > FAR) return msg('unruly-last'); s.from = n; return undefined; },
      roll: s => { s.seed = mod(s.seed + 1, 10000); },
      ...l.acts,
    },
  });
};
root.S88SeqKit = { hash, env, PLAIN, key, degree, finish, play, define, barsOf, clamp, mod, whole, MOST, FAR };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88SeqKit;
})(typeof window !== 'undefined' ? window : globalThis);
