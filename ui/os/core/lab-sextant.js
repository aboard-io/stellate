// THE SEXTANT (docs/SEXTANT.md): six sines that bend one another. Here is what it is set to, what can be done to that, its thirty-two
// sounds, and how a new one is made. It is an instrument in a rack (rack-lab.js): the state is its module's own.
//   { fm: the voice's 155 numbers, as a file has them (fm.js); alg: an algorithm of one's own { mods: [a bit for each operator that bends
//     it], out, fb: [from, to] }, or null for the classic one the numbers name; smooth: 0 the old converter and its sine's 4096 steps, 1
//     neither; preset: where it started; from: { family, seed } when it was made by `make` }
//   X.moves     what one asks of a sound in words. Each is a change of the numbers, by an amount from -1 to 1, and X.told says which
// The engine plays it (src/stellate88/UnitSextant.cpp); ui/os/core/sextant-voice.js has its sums, for the pictures and for the levels.
// Defines window.S88Sextant, and the lab 'sextant' (lab-store.js).
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const Store = root.S88LabStore, V = root.S88SextantVoice, Fm = () => root.S88Fm, msg = root.S88L10n.t;
if (!Store || !V) return;
const OPS = 6, AT = V.AT;
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
/** @param {unknown} v @returns {v is number} */
const num = v => typeof v === 'number' && isFinite(v);
/** @param {unknown} v @returns {v is object} */
const isObj = v => !!v && typeof v === 'object';
const range = (/** @type {number} */ n) => Array.from({ length: n }, (_, i) => i), ALL = range(OPS);
const LV = 4, BP = 8, LD = 9, RD = 10, LC = 11, RC = 12, RS = 13, AMS = 14, KVS = 15, OL = 16, MODE = 17, FC = 18, FF = 19, DET = 20;
const ALG = 134, FB = 135, OKS = 136, LFS = 137, LFD = 138, PMD = 139, AMD = 140, LKS = 141, LFW = 142, PMS = 143, TRN = 144;
/** @typedef {SextantState} St */
/** @typedef {{ value?: unknown, family?: unknown, seed?: unknown, what?: unknown, by?: unknown, op?: unknown, from?: unknown, to?: unknown, on?: unknown, stage?: unknown, rate?: unknown, level?: unknown }} SextantActArgs */

// ---------------------------------------------------------------- who bends whom
const alg = (/** @type {St} */ s) => V.alg(s), heard = (/** @type {St} */ s, /** @type {number} */ i) => !!(alg(s).out >> i & 1);
/** those that are heard; those that only bend another */
const carriers = (/** @type {St} */ s) => ALL.filter(i => heard(s, i)), benders = (/** @type {St} */ s) => ALL.filter(i => !heard(s, i));
/** S with algorithm A: the classic one of that shape when there is one, else its own */
const wear = (/** @type {St} */ s, /** @type {SextantAlg} */ a) => {
  const fb = (s.fm[FB] ?? 0) > 0;
  const k = V.classic().findIndex(c => c.out === a.out && c.mods.every((m, i) => m === a.mods[i]) && (!fb || c.fb[0] === a.fb[0] && c.fb[1] === a.fb[1]));
  if (k >= 0) { s.fm[ALG] = k; s.alg = null; } else s.alg = a;
};
/** @param {unknown} a @returns {SextantAlg | null} */
const readAlg = a => {
  if (!isObj(a)) return null;
  const modsRaw = Reflect.get(a, 'mods');
  if (!Array.isArray(modsRaw)) return null;
  const outRaw = Reflect.get(a, 'out');
  const out = num(outRaw) ? outRaw & 63 : 1;
  const fbRaw = Reflect.get(a, 'fb');
  const f = (/** @type {number} */ i) => {
    const v = Array.isArray(fbRaw) ? fbRaw[i] : undefined;
    return num(v) ? clamp(Math.round(v), 1, OPS) : OPS;
  };
  return { mods: ALL.map(i => (num(modsRaw[i]) ? modsRaw[i] : 0) & 63 & ~(1 << i)), out: out || 1, fb: [f(0), f(1)] };
};
/** @param {unknown} o @returns {St} */
const read = o => {
  const M = Fm().MAX.FM6 ?? [], I = Fm().INIT.FM6 ?? [];
  const rawFm = isObj(o) ? Reflect.get(o, 'fm') : null;
  const hasLen = isObj(rawFm) && typeof Reflect.get(rawFm, 'length') === 'number';
  const fm = I.map((d, i) => {
    const v = hasLen ? Reflect.get(rawFm, i) : undefined;
    return num(v) ? clamp(Math.round(v), 0, M[i] ?? 99) : d;
  });
  /** @type {St} */
  const s = { fm, alg: readAlg(isObj(o) ? Reflect.get(o, 'alg') : null), smooth: isObj(o) && Reflect.get(o, 'smooth') ? 1 : 0 };
  if (isObj(o)) {
    const preset = Reflect.get(o, 'preset');
    if (typeof preset === 'string' && PRESETS.some(p => p.id === preset)) s.preset = preset;
    const from = Reflect.get(o, 'from');
    if (isObj(from)) {
      const family = Reflect.get(from, 'family'), seed = Reflect.get(from, 'seed');
      if (typeof family === 'string' && FAMILIES.some(f => f.id === family) && num(seed)) s.from = { family, seed: seed >>> 0 };
    }
  }
  return s;
};

// ---------------------------------------------------------------- its settings
/** an operator's: [key, where, the most, its words] @type {[string, number, number, string][]} */
const OP = [['r1', 0, 99, 'sextant-op-r1'], ['r2', 1, 99, 'sextant-op-r2'], ['r3', 2, 99, 'sextant-op-r3'], ['r4', 3, 99, 'sextant-op-r4'], ['l1', 4, 99, 'sextant-op-l1'], ['l2', 5, 99, 'sextant-op-l2'], ['l3', 6, 99, 'sextant-op-l3'], ['l4', 7, 99, 'sextant-op-l4'],
  ['level', OL, 99, 'sextant-op-level'], ['coarse', FC, 31, 'sextant-op-coarse'], ['fine', FF, 99, 'sextant-op-fine'], ['detune', DET, 14, 'sextant-op-detune'], ['fixed', MODE, 1, 'sextant-op-fixed'], ['touch', KVS, 7, 'sextant-op-touch'], ['rates', RS, 7, 'sextant-op-rates'], ['tremolo', AMS, 3, 'sextant-op-tremolo'],
  ['break', BP, 99, 'sextant-op-break'], ['left', LD, 99, 'sextant-op-left'], ['right', RD, 99, 'sextant-op-right'], ['lcurve', LC, 3, 'sextant-op-lcurve'], ['rcurve', RC, 3, 'sextant-op-rcurve']];
/** @type {[string, number, number, string][]} */
const ALLV = [['algorithm', ALG, 31, 'sextant-set-algorithm'], ['feedback', FB, 7, 'sextant-set-feedback'], ['sync', OKS, 1, 'sextant-set-sync'], ['transpose', TRN, 48, 'sextant-set-transpose'],
  ['lfo.speed', LFS, 99, 'sextant-set-lfo-speed'], ['lfo.delay', LFD, 99, 'sextant-set-lfo-delay'], ['lfo.pitch', PMD, 99, 'sextant-set-lfo-pitch'], ['lfo.level', AMD, 99, 'sextant-set-lfo-level'], ['lfo.sense', PMS, 7, 'sextant-set-lfo-sense'], ['lfo.sync', LKS, 1, 'sextant-set-lfo-sync'], ['lfo.wave', LFW, 5, 'sextant-set-lfo-wave'],
  ['pitch.r1', 126, 99, 'sextant-set-pitch-r1'], ['pitch.r2', 127, 99, 'sextant-set-pitch-r2'], ['pitch.r3', 128, 99, 'sextant-set-pitch-r3'], ['pitch.r4', 129, 99, 'sextant-set-pitch-r4'], ['pitch.l1', 130, 99, 'sextant-set-pitch-l1'], ['pitch.l2', 131, 99, 'sextant-set-pitch-l2'], ['pitch.l3', 132, 99, 'sextant-set-pitch-l3'], ['pitch.l4', 133, 99, 'sextant-set-pitch-l4']];
const WAVES = ['TRIANGLE', 'SAW DOWN', 'SAW UP', 'SQUARE', 'SINE', 'S&H'], CURVES = ['-LIN', '-EXP', '+EXP', '+LIN'];
const byKey = new Map(OP.map(x => [x[0], x])), byAll = new Map(ALLV.map(x => [x[0], x]));
const signed = (/** @type {number} */ v) => (v > 0 ? '+' + v : String(v).replace('-', '−'));
/** @param {St} _s @param {string} key @returns {LabSettingDef<St> | null} */
const setting = (_s, key) => {
  if (key === 'smooth') return { path: ['smooth'], name: msg('sextant-set-smooth'), lo: 0, hi: 1, step: 1, int: true, def: 0, show: String };
  const m = /^op([1-6])\.(\w+)$/.exec(key);
  const opStr = m?.[1], prop = m?.[2];
  const i = opStr ? +opStr - 1 : 0, q = prop ? byKey.get(prop) : byAll.get(key);
  if (!q) return null;
  const at = opStr ? AT(i) + q[1] : q[1], name = opStr ? msg('sextant-op-of', { op: opStr, what: msg(q[3]) }) : msg(q[3]);
  const base = { path: ['fm', at], name, short: msg(q[3]) };
  if (key === 'lfo.wave') return { ...base, names: WAVES, values: range(6) };
  if (prop && /curve$/.test(prop)) return { ...base, names: CURVES, values: range(4) };
  const mid = prop === 'detune' ? 7 : key === 'transpose' ? 24 : 0, plus = key === 'algorithm' ? 1 : 0;
  /** @type {LabSettingDef<St>} */
  const out = { ...base, lo: 0, hi: q[2], step: 1, int: true, def: Fm().INIT.FM6?.[at] ?? 0, show: v => (mid ? signed(v - mid) : String(v + plus)) };
  if (plus) out.also = () => [[['alg'], null]];
  return out;
};
const KEYS = [...ALL.flatMap(i => OP.map(q => 'op' + (i + 1) + '.' + q[0])), ...ALLV.map(q => q[0]), 'smooth'];

// ---------------------------------------------------------------- asked for in words
const get = (/** @type {St} */ s, /** @type {number} */ i, /** @type {number} */ k) => s.fm[AT(i) + k] ?? 0;
const put = (/** @type {St} */ s, /** @type {number} */ i, /** @type {number} */ k, /** @type {number} */ v) => {
  const at = AT(i) + k;
  s.fm[at] = clamp(Math.round(v), 0, Fm().MAX.FM6?.[at] ?? 99);
};
const add = (/** @type {St} */ s, /** @type {number[]} */ l, /** @type {number} */ k, /** @type {number} */ by) => l.forEach(i => put(s, i, k, get(s, i, k) + by));
const tune = (/** @type {St} */ s, /** @type {number} */ i, /** @type {number} */ r) => { const [c, f] = V.nearest(clamp(r, .5, 61)); put(s, i, MODE, 0); put(s, i, FC, c); put(s, i, FF, f); };
const nearIn = (/** @type {number[]} */ l, /** @type {number} */ r) => l.reduce((a, b) => (Math.abs(Math.log(b / r)) < Math.abs(Math.log(a / r)) ? b : a));
/** partials of a bar and of a bell, that no key's harmonics are near */
const METAL = [.71, 1.41, 2.76, 3.52, 5.4, 6.27, 8.93, 11.34, 13.34], EVEN = [2, 4, 6, 8, 10, 12, 14];
const toward = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ k) => a * (b / a) ** k;
/** A on its way to B, K of it, by way of the harmonics: one between them is first brought into tune */
const inTune = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ k) => (Math.abs(a - Math.round(a)) < .06 ? Math.max(1, Math.round(toward(a, b, k))) + (k < .5 && a > .9 ? a - Math.round(a) : 0) : toward(a, Math.max(1, Math.round(a)), Math.min(1, k * 1.5)));
/** the operators whose sound is a pitch of the key's */
const tuned = (/** @type {St} */ s, /** @type {number[]} */ l) => l.filter(i => !get(s, i, MODE));
const ALIVE_DET = [-3, 4, 3, -4, 5, -5];
/** @type {{ id: string, less: string, more: string, say: string, go: (s: St, by: number) => void }[]} each: at BY from -1 to 1, the first word to the second */
const MOVES = [
  { id: 'bright', less: 'sextant-move-dark', more: 'sextant-move-bright', say: 'sextant-move-bright-tip', go(s, by) { add(s, benders(s), OL, 18 * by); } },
  { id: 'metal', less: 'sextant-move-wood', more: 'sextant-move-metal', say: 'sextant-move-metal-tip', go(s, by) {
    const b = benders(s), k = Math.abs(by);
    if (by > 0) { for (const i of tuned(s, b)) { const r = V.ratio(s.fm, i); tune(s, i, toward(r, nearIn(METAL, r * 1.2), k)); } add(s, ALL, 1, -14 * k); add(s, ALL, 2, -14 * k); add(s, b, OL, 5 * k); }
    // (wood: what bends is gone at once, and the bar's own second partial is at four times the first)
    else { for (const i of tuned(s, b)) { const r = V.ratio(s.fm, i); tune(s, i, inTune(r, nearIn([1, 4, 10], r), k)); } for (const i of b) { put(s, i, 1, get(s, i, 1) + (78 - get(s, i, 1)) * k); put(s, i, LV + 1, get(s, i, LV + 1) * (1 - .8 * k)); put(s, i, LV + 2, get(s, i, LV + 2) * (1 - k)); } for (const i of carriers(s)) { put(s, i, 1, get(s, i, 1) + Math.max(0, 48 - get(s, i, 1)) * k); put(s, i, LV + 2, get(s, i, LV + 2) * (1 - k)); } } } },
  { id: 'far', less: 'sextant-move-near', more: 'sextant-move-far', say: 'sextant-move-far-tip', go(s, by) { // (air takes the highs first; the attack is blurred by the room, and a loud thing is a soft one)
    add(s, benders(s), OL, by > 0 ? -13 * by : -7 * by); add(s, carriers(s), OL, by > 0 ? -9 * by : -3 * by); add(s, carriers(s), 0, by > 0 ? -34 * by : -20 * by); add(s, carriers(s), 3, -14 * Math.max(0, by)); add(s, ALL, KVS, -2 * by); } },
  { id: 'long', less: 'sextant-move-short', more: 'sextant-move-long', say: 'sextant-move-long-tip', go(s, by) { for (const k of [1, 2, 3]) add(s, ALL, k, -22 * by); } },
  { id: 'soft', less: 'sextant-move-struck', more: 'sextant-move-swelled', say: 'sextant-move-soft-tip', go(s, by) {
    const b = benders(s); if (by > 0) { add(s, carriers(s), 0, -52 * by); add(s, b, 0, -58 * by); return; }
    for (const i of ALL) put(s, i, 0, get(s, i, 0) + (99 - get(s, i, 0)) * -by); for (const i of b) { put(s, i, LV, get(s, i, LV) + (99 - get(s, i, LV)) * -by); put(s, i, LV + 1, get(s, i, LV + 1) * (1 + .4 * by)); put(s, i, OL, get(s, i, OL) - 6 * by); } } },
  { id: 'full', less: 'sextant-move-hollow', more: 'sextant-move-full', say: 'sextant-move-full-tip', go(s, by) { for (const i of tuned(s, benders(s))) { const r = V.ratio(s.fm, i); tune(s, i, inTune(r, by > 0 ? Math.max(1, Math.round(r / 2)) : nearIn(EVEN, r), Math.abs(by))); } } },
  { id: 'alive', less: 'sextant-move-still', more: 'sextant-move-alive', say: 'sextant-move-alive-tip', go(s, by) {
    ALL.forEach(i => { const d = get(s, i, DET) - 7; put(s, i, DET, 7 + (by < 0 ? d * (1 + by) : d + by * (ALIVE_DET[i] ?? 0))); });
    s.fm[PMD] = clamp(Math.round((s.fm[PMD] ?? 0) * (by < 0 ? 1 + by : 1) + Math.max(0, by) * 16), 0, 99);
    s.fm[AMD] = Math.round((s.fm[AMD] ?? 0) * (by < 0 ? 1 + by : 1));
    if (by > 0) { s.fm[PMS] = Math.max(s.fm[PMS] ?? 0, 2); if (!s.fm[LFS]) s.fm[LFS] = 33; } } },
  { id: 'rough', less: 'sextant-move-clean', more: 'sextant-move-rough', say: 'sextant-move-rough-tip', go(s, by) {
    s.fm[FB] = clamp(Math.round((s.fm[FB] ?? 0) + 7 * by), 0, 7);
    if (by > 0) { const from = alg(s).fb[0] - 1, room = 82 - get(s, from, OL); if (room > 0 && !heard(s, from)) put(s, from, OL, get(s, from, OL) + room * by * .7); } } },
  { id: 'touch', less: 'sextant-move-even', more: 'sextant-move-touchy', say: 'sextant-move-touch-tip', go(s, by) { add(s, benders(s), KVS, 6 * by); add(s, carriers(s), KVS, 3 * by); } },
];
const moved = (/** @type {St} */ s, /** @type {string} */ id, /** @type {number} */ by) => { const m = MOVES.find(x => x.id === id), is = Store.clone(s); if (m) m.go(is, clamp(by, -1, 1)); return is; };
const list = (/** @type {number[]} */ l) => l.map(i => i + 1).join(', ');
/** what is not as it was, in a sentence for each kind of number, the first few @returns {string} */
const told = (/** @type {St} */ was, /** @type {St} */ is, most = 3) => {
  /** @type {string[]} */
  const out = [];
  const say = (/** @type {string} */ what, /** @type {number[]} */ l, /** @type {string | number} */ a, /** @type {string | number} */ b) => out.push(l.length === OPS ? msg('sextant-told-all', { what, from: a, to: b }) : l.length ? msg('sextant-told-ops', { what, ops: list(l), from: a, to: b, n: l.length }) : msg('sextant-told', { what, from: a, to: b }));
  if (!Store.same(alg(was), alg(is))) out.push(is.alg ? msg('sextant-told-own') : msg('sextant-told-classic', { n: (is.fm[ALG] ?? 0) + 1 }));
  const r = ALL.filter(i => Fm().freq('FM6', was.fm, i + 1) !== Fm().freq('FM6', is.fm, i + 1));
  const r0 = r[0];
  if (r0 !== undefined) say(msg('sextant-told-ratio'), r, Fm().freq('FM6', was.fm, r0 + 1), Fm().freq('FM6', is.fm, r0 + 1));
  for (const q of [byKey.get('level'), ...OP.filter(x => !['level', 'coarse', 'fine', 'fixed'].includes(x[0]))]) {
    if (!q) continue;
    const l = ALL.filter(i => get(was, i, q[1]) !== get(is, i, q[1])), l0 = l[0];
    if (l0 !== undefined) {
      const show = setting(is, 'op1.' + q[0]);
      const t = (/** @type {number} */ v) => (show?.show ? show.show(v) : (show?.names?.[v] ?? v));
      say(msg(q[3]), l, t(get(was, l0, q[1])), t(get(is, l0, q[1])));
    }
  }
  for (const q of ALLV) if (q[0] !== 'algorithm' && was.fm[q[1]] !== is.fm[q[1]]) {
    const x = setting(is, q[0]);
    if (!x) continue;
    const t = (/** @type {number} */ v) => (x.show ? x.show(v) : (x.names?.[v] ?? v));
    say(x.name, [], t(was.fm[q[1]] ?? 0), t(is.fm[q[1]] ?? 0));
  }
  if (was.smooth !== is.smooth) out.push(msg(is.smooth ? 'sextant-told-smooth' : 'sextant-told-grain'));
  return out.length > most ? out.slice(0, most).join(' ') + ' ' + msg('sextant-told-more', { n: out.length - most }) : out.join(' ');
};

// ---------------------------------------------------------------- how loud
/** the key a family is judged at, and how long it is held @type {Record<string, number>} */
const HOME = { bass: 36, drums: 48 }, LOUD = .11;
/** the loudest third of a second, a little as an ear has it: what is over about 1 kHz counts for more */
const loudness = (/** @type {St} */ s, key = 60) => {
  const sr = 24000, slow = Math.min(...carriers(s).map(i => get(s, i, 0))) < 45;
  const x = V.play(s, slow ? { key, vel: 100, secs: 4, hold: 4, sr } : { key, vel: 100, secs: 1.5, hold: 1.2, sr }), w = 1200;
  /** @type {number[]} */
  const e = [];
  let a = 0, sum = 0, top = 0;
  for (let i = 0; i < x.length; ++i) {
    const xi = x[i] ?? 0;
    a += .23 * (xi - a); const y = xi + .6 * (xi - a); sum += y * y;
    if (i % w === w - 1) { e.push(sum / w); sum = 0; }
  }
  for (let i = 0; i + 6 <= e.length; ++i) top = Math.max(top, e.slice(i, i + 6).reduce((p, q) => p + q, 0) / 6);
  return Math.sqrt(top);
};
/** the ones that are heard turned until it is as loud as the others */
const levelled = (/** @type {St} */ s, key = 60) => {
  for (let k = 0; k < 4; ++k) {
    const l = loudness(s, key); if (!l) break;
    const by = Math.round(Math.log2(LOUD / l) * 8), room = 99 - Math.max(...carriers(s).map(i => get(s, i, OL))), step = Math.min(by, room);
    if (!step) break;
    add(s, carriers(s), OL, step);
  }
  return s;
};

// ---------------------------------------------------------------- its thirty-two sounds, and new ones
/** @typedef {[number | string, number, number[], number[], Record<string, number>?]} Row an operator: its ratio, or '180 Hz' for one that no key moves; its level; its rates; its levels; and more of it by key */
/** @typedef {{ alg?: number | SextantAlg, fb?: number, smooth?: number, ops: Row[], all?: Record<string, number> }} BuildSpec */
/** @type {{ id: string, say: string }[]} */
const FAMILIES = [{ id: 'keys', say: 'sextant-family-keys' }, { id: 'bells', say: 'sextant-family-bells' }, { id: 'bass', say: 'sextant-family-bass' }, { id: 'plucks', say: 'sextant-family-plucks' }, { id: 'strings', say: 'sextant-family-strings' }, { id: 'blown', say: 'sextant-family-blown' }, { id: 'drums', say: 'sextant-family-drums' }, { id: 'strange', say: 'sextant-family-strange' }];
/** a state from its rows: A the algorithm, 1 to 32 or one of one's own @param {BuildSpec} o @returns {St} */
const build = o => {
  /** @type {St} */
  const s = { fm: (Fm().INIT.FM6 ?? []).slice(), alg: null, smooth: o.smooth ? 1 : 0 };
  if (typeof o.alg === 'number') s.fm[ALG] = o.alg - 1;
  s.fm[FB] = o.fb || 0;
  /** @type {Row} */
  const defRow = [1, 0, [99, 99, 99, 99], [99, 99, 99, 0]];
  ALL.forEach(i => {
    const [r, level, rates, levels, more] = o.ops[i] || defRow;
    if (typeof r === 'string') { const l = Math.log10(parseFloat(r)), c = clamp(Math.floor(l), 0, 3); put(s, i, MODE, 1); put(s, i, FC, c); put(s, i, FF, (l - c) * 100); }
    else tune(s, i, r);
    put(s, i, OL, level);
    for (let k = 0; k < 4; ++k) { put(s, i, k, rates[k] ?? 0); put(s, i, LV + k, levels[k] ?? 0); }
    if (more) for (const k of Object.keys(more)) { const q = byKey.get(k), mv = more[k]; if (q && mv !== undefined) put(s, i, q[1], k === 'detune' ? 7 + mv : mv); }
  });
  if (typeof o.alg === 'object') wear(s, readAlg(o.alg) || alg(s));
  if (o.all) for (const k of Object.keys(o.all)) { const q = byAll.get(k), av = o.all[k]; if (q && av !== undefined) s.fm[q[1]] = clamp(av + (k === 'transpose' ? 24 : 0), 0, q[2]); }
  return s;
};
// <spl sextant> made by tools/content.mjs from ui/spl/rooms/sextant.spl: change it there
/** @type {[string, string, BuildSpec][]} */
const SOUNDS = [
  ['keys', 'sextant-p-glass-tines', { alg: 5, fb: 2, ops: [[1, 92, [97, 34, 24, 55], [99, 88, 0, 0], { touch: 2, rates: 2 }], [14, 58, [99, 58, 40, 60], [99, 62, 0, 0], { touch: 6, rates: 3 }], [1, 79, [97, 32, 22, 55], [99, 90, 0, 0], { detune: 3, touch: 1, rates: 2 }], [1, 72, [97, 36, 24, 50], [99, 84, 30, 0], { touch: 5, right: 24 }], [1, 75, [97, 30, 22, 55], [99, 90, 0, 0], { detune: -4 }], [3, 58, [97, 44, 30, 50], [99, 74, 0, 0], { touch: 6 }]] }],
  ['keys', 'sextant-p-night-tram', { alg: 5, fb: 4, ops: [[1, 92, [92, 30, 18, 48], [99, 92, 0, 0], { touch: 2, tremolo: 1 }], [1, 76, [95, 34, 20, 48], [99, 82, 50, 0], { touch: 5 }], [1, 78, [92, 28, 18, 48], [99, 92, 0, 0], { detune: 4, tremolo: 1 }], [2, 66, [95, 40, 24, 48], [99, 78, 30, 0], { touch: 6, right: 30 }], [0.5, 74, [90, 30, 20, 48], [99, 88, 0, 0], { detune: -3 }], [1, 62, [95, 40, 20, 48], [99, 70, 20, 0], { touch: 4 }]], all: { 'lfo.speed': 34, 'lfo.level': 38, 'lfo.wave': 4, 'lfo.sync': 0 } }],
  ['keys', 'sextant-p-felt-upright', { alg: 8, fb: 3, ops: [[1, 94, [96, 40, 26, 58], [99, 86, 0, 0], { touch: 3, rates: 3 }], [1, 70, [96, 46, 30, 58], [99, 74, 20, 0], { touch: 5, rates: 3, right: 40 }], [2, 82, [96, 46, 30, 60], [99, 76, 0, 0], { touch: 3, rates: 3 }], [1, 66, [97, 52, 32, 60], [99, 66, 0, 0], { touch: 6, right: 40 }], ['140 Hz', 58, [99, 78, 60, 70], [99, 40, 0, 0], { touch: 5 }], [3, 52, [99, 60, 40, 60], [99, 50, 0, 0], { touch: 6 }]] }],
  ['keys', 'sextant-p-toy-clavier', { alg: 3, fb: 6, ops: [[1, 94, [99, 46, 34, 74], [99, 88, 0, 0], { touch: 2, rates: 4 }], [3, 72, [99, 40, 30, 70], [99, 86, 40, 0], { touch: 4 }], [1, 62, [99, 44, 30, 70], [99, 80, 30, 0]], [0.5, 88, [99, 48, 36, 74], [99, 86, 0, 0], { rates: 4 }], [5, 66, [99, 50, 34, 70], [99, 78, 20, 0], { touch: 5 }], [1, 70, [99, 46, 30, 70], [99, 80, 40, 0]]] }],
  ['bells', 'sextant-p-harbour-bell', { alg: 5, ops: [[1, 92, [99, 26, 14, 26], [99, 86, 0, 0], { touch: 1 }], [3.5, 76, [99, 28, 16, 28], [99, 80, 0, 0], { touch: 3 }], [0.5, 88, [96, 22, 12, 24], [99, 90, 0, 0], { detune: 3 }], [2.76, 66, [99, 26, 16, 26], [99, 82, 0, 0]], [2.4, 78, [99, 34, 20, 30], [99, 78, 0, 0], { detune: -4 }], [6.27, 66, [99, 44, 26, 30], [99, 70, 0, 0], { touch: 5 }]] }],
  ['bells', 'sextant-p-ice-cubes', { alg: 5, ops: [[2, 88, [99, 42, 26, 40], [99, 76, 0, 0], { touch: 3 }], [8.93, 64, [99, 52, 34, 40], [99, 60, 0, 0], { touch: 5 }], [4, 80, [99, 46, 30, 40], [99, 70, 0, 0], { detune: 5 }], [5.4, 64, [99, 48, 30, 40], [99, 66, 0, 0], { touch: 5 }], [1, 76, [99, 36, 22, 36], [99, 78, 0, 0], { detune: -5 }], [11.34, 56, [99, 60, 40, 40], [99, 40, 0, 0]]] }],
  ['bells', 'sextant-p-tin-carillon', { alg: 7, fb: 5, ops: [[1, 90, [99, 32, 20, 34], [99, 82, 0, 0]], [1.41, 72, [99, 34, 22, 34], [99, 76, 0, 0], { touch: 4 }], [2, 84, [99, 36, 22, 34], [99, 78, 0, 0], { detune: 4 }], [3.52, 66, [99, 38, 24, 34], [99, 70, 0, 0], { touch: 4 }], [7.07, 60, [99, 50, 30, 34], [99, 60, 0, 0]], [2.13, 64, [99, 46, 30, 34], [99, 60, 0, 0]]] }],
  ['bells', 'sextant-p-temple-bowl', { alg: 32, ops: [[1, 88, [58, 22, 12, 22], [99, 92, 0, 0], { detune: -5 }], [1, 80, [56, 22, 12, 22], [99, 92, 0, 0], { detune: 6 }], [2.76, 78, [66, 26, 14, 24], [99, 86, 0, 0], { detune: 3 }], [2.76, 74, [66, 26, 14, 24], [99, 86, 0, 0], { detune: -4 }], [5.4, 64, [80, 34, 18, 26], [99, 76, 0, 0], { touch: 4 }], [8.93, 54, [90, 42, 22, 30], [99, 66, 0, 0], { touch: 6 }]] }],
  ['bass', 'sextant-p-rubber-boot', { alg: 16, fb: 5, ops: [[1, 99, [97, 42, 30, 66], [99, 90, 70, 0], { touch: 1 }], [1, 74, [97, 56, 34, 60], [99, 66, 50, 0], { touch: 5 }], [2, 66, [98, 60, 40, 60], [99, 56, 40, 0], { touch: 4 }], [1, 58, [97, 60, 40, 60], [99, 60, 0, 0]], [0.5, 68, [96, 48, 30, 60], [99, 78, 66, 0]], [3, 56, [99, 66, 40, 60], [99, 40, 0, 0], { touch: 5 }]] }],
  ['bass', 'sextant-p-slate', { alg: 3, fb: 6, ops: [[1, 98, [97, 36, 22, 62], [99, 92, 86, 0]], [1, 76, [94, 44, 26, 60], [99, 80, 70, 0], { touch: 4 }], [1, 70, [94, 48, 28, 60], [99, 72, 60, 0]], [0.5, 92, [96, 34, 22, 62], [99, 94, 88, 0], { detune: 2 }], [1, 70, [94, 46, 26, 60], [99, 76, 64, 0], { touch: 3 }], [2, 66, [94, 50, 28, 60], [99, 70, 50, 0]]] }],
  ['bass', 'sextant-p-knuckle', { alg: 17, fb: 7, ops: [[1, 99, [99, 46, 34, 72], [99, 88, 0, 0], { touch: 2 }], [1, 74, [99, 60, 40, 66], [99, 60, 20, 0], { touch: 5 }], [1, 68, [99, 52, 36, 66], [99, 70, 30, 0]], [4, 70, [99, 72, 50, 66], [99, 30, 0, 0], { touch: 6 }], [3, 62, [99, 62, 40, 66], [99, 50, 0, 0], { touch: 4 }], [9, 58, [99, 78, 60, 66], [99, 10, 0, 0], { touch: 6 }]] }],
  ['bass', 'sextant-p-submarine', { alg: 5, fb: 3, ops: [[0.5, 98, [88, 30, 20, 56], [99, 95, 92, 0]], [0.5, 66, [66, 30, 20, 50], [99, 86, 78, 0], { touch: 3 }], [1, 84, [86, 32, 20, 56], [99, 90, 84, 0], { detune: 3 }], [1, 62, [60, 36, 22, 50], [99, 78, 64, 0], { touch: 4 }], [1, 76, [86, 40, 26, 56], [99, 80, 60, 0], { detune: -3 }], [3.01, 50, [80, 40, 26, 50], [99, 60, 30, 0]]] }],
  ['plucks', 'sextant-p-wire-harp', { alg: 5, fb: 4, ops: [[1, 92, [99, 34, 24, 40], [99, 82, 0, 0], { rates: 3, touch: 2 }], [1, 76, [99, 50, 30, 40], [99, 66, 20, 0], { touch: 5, right: 30 }], [2, 82, [99, 38, 26, 42], [99, 76, 0, 0], { rates: 3, detune: 3 }], [3, 66, [99, 54, 34, 40], [99, 56, 0, 0], { touch: 5 }], [1, 76, [99, 36, 24, 40], [99, 80, 0, 0], { rates: 3, detune: -4 }], [5, 60, [99, 62, 40, 40], [99, 40, 0, 0], { touch: 6 }]] }],
  ['plucks', 'sextant-p-kite-string', { alg: 1, fb: 7, ops: [[1, 94, [99, 38, 28, 46], [99, 80, 0, 0], { rates: 3, touch: 2 }], [2, 72, [99, 44, 30, 46], [99, 74, 0, 0], { touch: 5 }], [1, 80, [99, 40, 28, 46], [99, 78, 0, 0], { rates: 3, detune: 4 }], [1, 74, [99, 48, 30, 46], [99, 66, 20, 0], { touch: 4 }], [3, 60, [99, 58, 36, 46], [99, 50, 0, 0]], [1, 64, [99, 60, 40, 46], [99, 50, 0, 0]]], all: { 'pitch.l4': 50, 'pitch.l1': 53, 'pitch.r1': 99, 'pitch.r2': 70 } }],
  ['plucks', 'sextant-p-oak-bars', { alg: 5, ops: [[1, 96, [99, 48, 36, 50], [99, 72, 0, 0], { rates: 4, touch: 2 }], [4, 62, [99, 72, 50, 50], [99, 30, 0, 0], { touch: 5 }], [4, 78, [99, 60, 44, 54], [99, 60, 0, 0], { rates: 4, touch: 3 }], [10, 52, [99, 80, 60, 50], [99, 0, 0, 0], { touch: 6 }], ['420 Hz', 66, [99, 82, 70, 70], [99, 20, 0, 0], { touch: 5 }], [1, 50, [99, 80, 60, 50], [99, 0, 0, 0]]] }],
  ['plucks', 'sextant-p-thumb-tin', { alg: 5, fb: 3, ops: [[1, 94, [99, 42, 32, 46], [99, 76, 0, 0], { rates: 3, touch: 2 }], [6.27, 60, [99, 62, 44, 46], [99, 44, 0, 0], { touch: 6 }], [1, 80, [99, 44, 32, 46], [99, 74, 0, 0], { detune: 5, rates: 3 }], [5.4, 58, [99, 58, 40, 46], [99, 50, 0, 0], { touch: 5 }], [2, 66, [99, 56, 40, 50], [99, 60, 0, 0]], [13.34, 58, [99, 74, 50, 50], [99, 20, 0, 0], { touch: 6 }]] }],
  ['strings', 'sextant-p-cold-bow', { alg: 2, fb: 7, ops: [[1, 92, [52, 30, 20, 46], [96, 99, 95, 0]], [1, 76, [56, 34, 24, 46], [92, 99, 92, 0], { touch: 3, right: 20 }], [1, 80, [50, 30, 20, 46], [96, 99, 95, 0], { detune: 4 }], [1, 72, [54, 34, 24, 46], [92, 99, 90, 0], { touch: 3, right: 20 }], [3, 56, [50, 34, 24, 46], [90, 99, 88, 0]], [1, 60, [50, 34, 24, 46], [90, 99, 88, 0]]], all: { 'lfo.speed': 36, 'lfo.delay': 40, 'lfo.pitch': 9, 'lfo.sense': 3, 'lfo.wave': 4 } }],
  ['strings', 'sextant-p-wide-meadow', { alg: 5, fb: 5, ops: [[1, 88, [38, 24, 18, 34], [94, 99, 96, 0], { detune: -6 }], [1, 72, [34, 24, 18, 34], [90, 99, 94, 0], { right: 20 }], [1, 79, [36, 24, 18, 34], [94, 99, 96, 0], { detune: 6 }], [1, 72, [32, 24, 18, 34], [88, 99, 94, 0], { right: 20 }], [2, 76, [36, 24, 18, 34], [94, 99, 94, 0], { detune: 2 }], [1, 70, [30, 24, 18, 34], [88, 99, 92, 0], { right: 30 }]], all: { 'lfo.speed': 28, 'lfo.pitch': 5, 'lfo.sense': 3, 'lfo.wave': 0 } }],
  ['strings', 'sextant-p-paper-choir', { alg: 7, fb: 2, ops: [[1, 90, [44, 30, 22, 40], [95, 99, 96, 0], { detune: 3 }], [5, 58, [40, 30, 24, 40], [88, 99, 90, 0]], [1, 79, [42, 30, 22, 40], [95, 99, 96, 0], { detune: -4 }], [3, 58, [38, 30, 24, 40], [88, 99, 90, 0]], [1, 64, [40, 30, 24, 40], [88, 99, 90, 0]], ['630 Hz', 48, [40, 30, 24, 40], [88, 99, 88, 0]]], all: { 'lfo.speed': 34, 'lfo.delay': 30, 'lfo.pitch': 8, 'lfo.sense': 3, 'lfo.wave': 4 } }],
  ['strings', 'sextant-p-rosin', { alg: 18, fb: 7, ops: [[1, 98, [58, 36, 24, 52], [94, 99, 94, 0], { touch: 2 }], [1, 70, [60, 40, 28, 50], [94, 99, 90, 0], { touch: 4 }], [1, 74, [60, 40, 28, 50], [94, 99, 92, 0], { touch: 3 }], [3, 64, [66, 44, 30, 50], [99, 92, 84, 0], { touch: 4 }], [1, 60, [70, 48, 30, 50], [99, 88, 78, 0]], [7, 52, [80, 60, 40, 50], [99, 70, 50, 0], { touch: 5 }]], all: { 'lfo.speed': 37, 'lfo.delay': 46, 'lfo.pitch': 12, 'lfo.sense': 3, 'lfo.wave': 4 } }],
  ['blown', 'sextant-p-tin-horns', { alg: 22, fb: 7, ops: [[1, 92, [66, 40, 28, 58], [94, 99, 95, 0], { touch: 1 }], [1, 74, [56, 40, 30, 54], [90, 99, 90, 0], { touch: 4 }], [1, 78, [64, 40, 28, 58], [94, 99, 95, 0], { detune: 4 }], [1, 76, [62, 40, 28, 58], [94, 99, 95, 0], { detune: -4 }], [2, 70, [66, 40, 28, 58], [94, 99, 92, 0]], [1, 77, [54, 40, 30, 54], [88, 99, 90, 0], { touch: 4, right: 18 }]] }],
  ['blown', 'sextant-p-fog-signal', { alg: 3, fb: 5, ops: [[0.5, 97, [46, 30, 24, 44], [94, 99, 97, 0]], [1, 72, [38, 30, 24, 40], [86, 99, 92, 0], { touch: 3 }], [0.5, 64, [40, 30, 24, 40], [86, 99, 92, 0]], [0.5, 84, [44, 30, 24, 44], [94, 99, 97, 0], { detune: 6 }], [0.5, 70, [36, 30, 24, 40], [86, 99, 92, 0], { touch: 3 }], [1, 58, [40, 30, 24, 40], [86, 99, 90, 0]]], all: { 'pitch.l4': 48, 'pitch.l1': 50, 'pitch.r1': 66 } }],
  ['blown', 'sextant-p-bottle-row', { alg: 5, fb: 7, ops: [[1, 97, [62, 44, 30, 56], [97, 95, 94, 0], { touch: 2 }], [1, 48, [70, 50, 34, 56], [99, 84, 78, 0], { touch: 4 }], [3, 62, [64, 44, 30, 56], [97, 90, 86, 0]], [1, 46, [64, 44, 30, 56], [97, 90, 86, 0]], [1, 66, [74, 58, 40, 60], [99, 82, 78, 0], { touch: 4 }], [7.13, 88, [80, 58, 40, 60], [99, 92, 90, 0]]], all: { 'lfo.speed': 32, 'lfo.delay': 50, 'lfo.pitch': 5, 'lfo.sense': 3, 'lfo.level': 12, 'lfo.wave': 4 } }],
  ['blown', 'sextant-p-reed-stove', { alg: 14, fb: 4, ops: [[1, 94, [68, 44, 30, 58], [97, 97, 95, 0], { touch: 1 }], [2, 74, [62, 44, 30, 56], [96, 94, 92, 0], { touch: 4, right: 24 }], [1, 80, [66, 44, 30, 58], [97, 97, 95, 0], { detune: 5 }], [4, 62, [62, 44, 30, 56], [96, 92, 88, 0], { touch: 4 }], [2, 58, [60, 44, 30, 56], [96, 92, 88, 0]], [1, 56, [60, 44, 30, 56], [96, 92, 88, 0]]], all: { 'lfo.speed': 35, 'lfo.delay': 44, 'lfo.pitch': 7, 'lfo.sense': 3, 'lfo.wave': 4 } }],
  ['drums', 'sextant-p-cellar-door', { alg: 5, fb: 6, ops: [['58 Hz', 99, [99, 50, 44, 56], [99, 84, 0, 0], { touch: 2 }], ['52 Hz', 78, [99, 76, 60, 60], [99, 20, 0, 0], { touch: 4 }], ['116 Hz', 78, [99, 66, 56, 60], [99, 40, 0, 0], { touch: 4 }], ['90 Hz', 74, [99, 80, 60, 60], [99, 0, 0, 0]], ['900 Hz', 62, [99, 86, 80, 80], [99, 0, 0, 0], { touch: 6 }], ['1300 Hz', 80, [99, 86, 80, 80], [99, 0, 0, 0]]], all: { 'pitch.r1': 99, 'pitch.l1': 62, 'pitch.r2': 84, 'pitch.l2': 50, 'pitch.l4': 62 } }],
  ['drums', 'sextant-p-cutlery-tray', { alg: 5, fb: 7, ops: [[5.4, 86, [99, 58, 46, 60], [99, 60, 0, 0], { touch: 4 }], [7.13, 84, [99, 50, 40, 60], [99, 80, 60, 0]], [8.93, 82, [99, 62, 50, 60], [99, 56, 0, 0], { touch: 4 }], [11.34, 84, [99, 50, 40, 60], [99, 80, 60, 0]], [13.34, 78, [99, 68, 54, 60], [99, 50, 0, 0], { touch: 4 }], [3.77, 90, [99, 40, 30, 60], [99, 90, 80, 0]]] }],
  ['drums', 'sextant-p-wet-snare', { alg: 14, fb: 7, ops: [[1, 92, [99, 62, 52, 64], [99, 56, 0, 0], { touch: 3 }], [1.6, 72, [99, 74, 60, 60], [99, 30, 0, 0]], [2, 92, [99, 58, 50, 60], [99, 62, 0, 0], { touch: 3 }], [7.93, 90, [99, 48, 36, 60], [99, 84, 70, 0]], [13.1, 88, [99, 44, 30, 60], [99, 90, 80, 0]], [11.71, 92, [99, 44, 30, 60], [99, 90, 80, 0]]], all: { 'pitch.r1': 99, 'pitch.l1': 56, 'pitch.r2': 86, 'pitch.l4': 56 } }],
  ['drums', 'sextant-p-hollow-log', { alg: 5, fb: 4, ops: [[1, 97, [99, 60, 50, 60], [99, 60, 0, 0], { touch: 2 }], [1.5, 68, [99, 78, 60, 60], [99, 20, 0, 0], { touch: 5 }], [2.76, 80, [99, 68, 56, 60], [99, 46, 0, 0], { touch: 4 }], [4, 62, [99, 80, 60, 60], [99, 0, 0, 0]], ['820 Hz', 64, [99, 86, 76, 76], [99, 0, 0, 0], { touch: 6 }], [6.27, 66, [99, 86, 76, 76], [99, 0, 0, 0]]], all: { 'pitch.r1': 99, 'pitch.l1': 54, 'pitch.r2': 88, 'pitch.l4': 54 } }],
  ['strange', 'sextant-p-slow-satellite', { alg: 1, fb: 4, ops: [[1, 88, [28, 20, 14, 28], [90, 99, 92, 0], { detune: -3 }], [1.01, 80, [18, 12, 14, 26], [99, 40, 92, 0]], [2, 84, [26, 20, 14, 28], [90, 99, 92, 0], { detune: 5 }], [0.5, 80, [16, 14, 12, 26], [30, 99, 40, 0]], [3.01, 62, [14, 16, 12, 26], [99, 20, 84, 0]], [7, 54, [20, 12, 14, 26], [10, 99, 20, 0]]], all: { 'lfo.speed': 8, 'lfo.pitch': 10, 'lfo.sense': 2, 'lfo.sync': 0 } }],
  ['strange', 'sextant-p-broken-fridge', { alg: 14, fb: 6, ops: [[1, 92, [70, 40, 26, 48], [97, 95, 92, 0]], ['4 Hz', 82, [60, 30, 26, 40], [90, 99, 90, 0]], [0.5, 90, [66, 40, 26, 48], [97, 95, 92, 0], { detune: 4, tremolo: 2 }], ['11 Hz', 78, [40, 30, 20, 40], [80, 99, 86, 0]], [1, 72, [50, 30, 20, 40], [90, 80, 86, 0]], ['60 Hz', 70, [50, 30, 20, 40], [90, 99, 88, 0]]], all: { 'lfo.speed': 48, 'lfo.level': 60, 'lfo.wave': 5, 'lfo.sync': 0 } }],
  ['strange', 'sextant-p-ring-road', { alg: { mods: [2, 4, 8, 1, 0, 16], out: 49, fb: [5, 6] }, fb: 0, ops: [[1, 92, [80, 32, 22, 46], [99, 94, 90, 0]], [2, 62, [74, 30, 20, 44], [99, 92, 88, 0], { touch: 4 }], [1, 66, [70, 34, 22, 44], [94, 99, 84, 0]], [3, 62, [66, 34, 22, 44], [92, 99, 86, 0]], [0.5, 76, [76, 32, 22, 46], [99, 94, 90, 0], { detune: 3 }], [1, 76, [76, 32, 22, 46], [99, 92, 88, 0], { detune: -5 }]], all: { 'lfo.speed': 24, 'lfo.pitch': 6, 'lfo.sense': 2 } }],
  ['strange', 'sextant-p-moths-at-a-lamp', { alg: { mods: [2, 33, 8, 36, 0, 0], out: 21, fb: [6, 6] }, fb: 5, ops: [[1, 90, [58, 34, 22, 42], [96, 92, 88, 0], { detune: -4 }], [1.41, 74, [50, 40, 26, 42], [99, 84, 80, 0], { touch: 4 }], [2, 84, [56, 34, 22, 42], [96, 92, 86, 0], { detune: 5 }], [2.76, 72, [48, 40, 26, 42], [99, 84, 78, 0], { touch: 4 }], [4, 62, [66, 44, 30, 42], [99, 80, 70, 0]], ['9 Hz', 74, [40, 30, 20, 40], [80, 99, 88, 0]]], all: { 'lfo.speed': 40, 'lfo.pitch': 9, 'lfo.sense': 3, 'lfo.wave': 5, 'lfo.sync': 0 } }],
];
// </spl>
/** what `levelled` found for each, in steps of 3/4 dB on the ones that are heard @type {Record<string, number>} */
const TRIM = { 'glass-tines': -8, 'night-tram': -6, 'felt-upright': -4, 'toy-clavier': -1, 'harbour-bell': -11, 'ice-cubes': -2, 'tin-carillon': -5, 'temple-bowl': -5, 'rubber-boot': -10, 'slate': -11, 'knuckle': -7, 'submarine': -12, 'wire-harp': -6, 'kite-string': -8, 'oak-bars': 1, 'thumb-tin': -5, 'cold-bow': -5, 'wide-meadow': -5, 'paper-choir': -6, 'rosin': -10, 'tin-horns': -8, 'fog-signal': -15, 'bottle-row': -9, 'reed-stove': -10, 'cellar-door': -5, 'cutlery-tray': 7, 'wet-snare': 1, 'hollow-log': 2, 'slow-satellite': -5, 'broken-fridge': -6, 'ring-road': -9, 'moths-at-a-lamp': -4 };
/** @type {{ id: string, family: string, readonly name: string, make: () => St }[]} */
const PRESETS = SOUNDS.map(([family, say, o]) => ({ id: say.slice(10), family, get name() { return msg(say); }, make: () => { const s = build(o); add(s, carriers(s), OL, TRIM[say.slice(10)] || 0); Fm().setName('FM6', s.fm, say.slice(10).replace(/-/g, ' ')); s.preset = say.slice(10); return s; } }));

const dice = (/** @type {number} */ seed) => { let a = seed >>> 0; return () => { a = a + 0x6d2b79f5 >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
// How a new one is made: a family has the algorithms, the ratios and the times that make it one, and the dice choose among them. ENV: [rates, levels] of
// what is heard and of what bends it, each a [low, high]; OUT and IN the ratios of the two; BEND how far; B the feedback; MIDDLE: no brighter than this, in harmonics
/** @typedef {[number, number]} Pair */
/** @typedef {[Pair[], Pair[]]} EnvEnds */
/** @typedef {{ algs: number[], out: number[], in: number[], bend: Pair, fb: Pair, middle: number, apart?: number, sway?: Pair, drop?: Pair, tone: EnvEnds, bent: EnvEnds, touch: Pair }} Recipe */
/** @param {Pair[]} r @param {Pair[]} l @returns {EnvEnds} */
const ends = (r, l) => [r, l];
/** @type {Record<string, Recipe>} */
const RECIPES = {
  keys: { algs: [5, 6, 3, 8, 14, 1], out: [1, 1, 1, 2, .5], in: [1, 1, 2, 3, 4, 7, 14], bend: [60, 78], fb: [0, 6], middle: 5, tone: ends([[92, 99], [26, 44], [18, 32], [48, 62]], [[99, 99], [80, 92], [0, 0], [0, 0]]), bent: ends([[94, 99], [36, 62], [24, 42], [48, 60]], [[99, 99], [56, 84], [0, 40], [0, 0]]), touch: [3, 6] },
  bells: { algs: [5, 7, 32, 19, 28], out: [1, 1, 2, .5, 2.76, 3], in: [1.41, 2.76, 3.5, 3.52, 5.4, 6.27, 7.07, 8.93], bend: [58, 78], fb: [0, 5], middle: 8, tone: ends([[94, 99], [20, 38], [12, 22], [22, 34]], [[99, 99], [76, 92], [0, 0], [0, 0]]), bent: ends([[96, 99], [26, 46], [16, 28], [24, 34]], [[99, 99], [60, 82], [0, 0], [0, 0]]), touch: [2, 5] },
  bass: { algs: [3, 16, 17, 18, 5, 2], out: [1, 1, .5, 1], in: [1, 1, 1, 2, 3, .5, 4], bend: [62, 80], fb: [2, 7], middle: 9, tone: ends([[92, 99], [32, 48], [22, 34], [58, 72]], [[99, 99], [84, 95], [0, 90], [0, 0]]), bent: ends([[92, 99], [44, 68], [26, 44], [56, 66]], [[99, 99], [46, 80], [0, 64], [0, 0]]), touch: [3, 6] },
  plucks: { algs: [5, 1, 3, 14, 7, 8], out: [1, 1, 2, 1, 4], in: [1, 2, 3, 4, 5, 6.27, 10], bend: [58, 78], fb: [0, 7], middle: 6, tone: ends([[98, 99], [34, 56], [24, 44], [40, 56]], [[99, 99], [60, 82], [0, 0], [0, 0]]), bent: ends([[98, 99], [46, 74], [30, 52], [40, 52]], [[99, 99], [20, 68], [0, 16], [0, 0]]), touch: [3, 6] },
  strings: { algs: [2, 5, 22, 7, 14, 18], out: [1, 1, 1, 2, 1, .5], in: [1, 1, 1, 2, 3, 5], bend: [58, 74], fb: [3, 7], middle: 6, apart: 6, sway: [4, 13], tone: ends([[34, 58], [24, 36], [18, 26], [32, 50]], [[92, 97], [99, 99], [93, 97], [0, 0]]), bent: ends([[30, 58], [24, 38], [18, 28], [32, 48]], [[84, 94], [99, 99], [86, 95], [0, 0]]), touch: [1, 4] },
  blown: { algs: [22, 14, 3, 16, 18, 5], out: [1, 1, 1, .5], in: [1, 1, 1, 2, 2, 3], bend: [60, 78], fb: [3, 7], middle: 6, sway: [0, 9], tone: ends([[52, 72], [36, 46], [24, 32], [48, 62]], [[93, 98], [97, 99], [92, 97], [0, 0]]), bent: ends([[42, 64], [36, 48], [24, 32], [46, 58]], [[84, 95], [98, 99], [84, 94], [0, 0]]), touch: [3, 5] },
  drums: { algs: [5, 14, 7, 16, 3, 32], out: [1, 1, 2.76, 1.6, .5, 5.4], in: [1.6, 2.76, 5.4, 7.13, 9.7, 11.34, 13.1], bend: [66, 92], fb: [2, 7], middle: 24, drop: [50, 64], tone: ends([[99, 99], [50, 68], [44, 58], [54, 66]], [[99, 99], [30, 78], [0, 0], [0, 0]]), bent: ends([[99, 99], [44, 82], [36, 60], [54, 66]], [[99, 99], [0, 84], [0, 60], [0, 0]]), touch: [3, 6] },
  strange: { algs: [], out: [1, 2, .5, 1, 3], in: [1.01, 1.41, .5, 3.01, 2.76, 7, 1, 2], bend: [58, 80], fb: [0, 6], middle: 10, apart: 5, sway: [2, 14], tone: ends([[26, 90], [20, 40], [12, 28], [28, 48]], [[88, 99], [84, 99], [80, 96], [0, 0]]), bent: ends([[14, 76], [10, 40], [12, 28], [28, 44]], [[30, 99], [20, 99], [20, 92], [0, 0]]), touch: [1, 5] },
};
/** a sound nobody has heard, and always the same one for its FAMILY and SEED @param {string} family @param {number} seed @returns {St} */
const make = (family, seed) => {
  const f = FAMILIES.some(x => x.id === family) ? family : 'keys';
  const R = RECIPES[f] || RECIPES.keys;
  if (!R) return read(null);
  const r = dice(Math.imul(seed >>> 0, 2654435761) ^ FAMILIES.findIndex(x => x.id === f) * 7919);
  const of = (/** @type {number[]} */ l) => l[Math.floor(r() * l.length)] ?? 0;
  const from = (/** @type {Pair} */ [a, b]) => a + r() * (b - a);
  // (a strange one has an algorithm of its own: every one that bends has somewhere to go, and one goes back the way it came)
  /** @type {number | SextantAlg} */
  let a;
  if (R.algs.length) a = of(R.algs);
  else {
    const out = 1 | (r() < .7 ? 4 : 0) | (r() < .4 ? 16 : 0), mods = [0, 0, 0, 0, 0, 0];
    for (const i of ALL) if (!(out >> i & 1)) { const to = of(ALL.filter(j => j < i)); mods[to] = (mods[to] ?? 0) | 1 << i; }
    if (r() < .75) { const back = of(ALL.filter(i => !(out >> i & 1))), at = of(ALL.filter(j => j !== back && mods[j] === 0)); mods[back] = (mods[back] ?? 0) | 1 << at; }
    mods.forEach((m, i) => { mods[i] = m & ~(1 << i); });
    a = { mods, out, fb: [6, 6] };
  }
  const A = typeof a === 'number' ? (V.classic()[a - 1] ?? V.alg(read(null))) : a;
  /** @type {[[number[], number[]], [number[], number[]]]} */
  const times = [[R.tone[0].map(from), R.tone[1].map(from)], [R.bent[0].map(from), R.bent[1].map(from)]];
  /** @type {Row[]} */
  const ops = ALL.map(i => {
    const on = !!(A.out >> i & 1), [p, q] = times[on ? 0 : 1];
    const few = (/** @type {number} */ v, /** @type {number} */ d) => v + (r() - .5) * d;
    const first = on && ![...Array(i).keys()].some(j => A.out >> j & 1);
    return [first ? (f === 'drums' ? of([1, 1, .5]) : f === 'bass' ? 1 : of([1, 1, 1, 1, .5])) : of(on ? R.out : R.in), on ? (first ? 92 : 70 + r() * 11) : from(R.bend), p.map(v => few(v, 8)), q.map(v => (v ? few(v, 6) : 0)), { touch: Math.round(on ? 1 + r() * 2 : from(R.touch)), detune: Math.round((r() - .5) * (R.apart || 3) * 2), rates: /keys|plucks|bass/.test(f) ? 2 : 0, ...(on ? {} : { right: Math.round(r() * 30) }) }];
  });
  const s = build({ alg: a, fb: Math.round(from(R.fb)), ops, all: { ...(R.sway ? { 'lfo.speed': 26 + r() * 14 | 0, 'lfo.delay': r() * 50 | 0, 'lfo.pitch': Math.round(from(R.sway)), 'lfo.sense': 3, 'lfo.wave': 4 } : {}), ...(R.drop ? { 'pitch.r1': 99, 'pitch.r2': 84, 'pitch.l1': Math.round(from(R.drop)), 'pitch.l4': 50 } : {}) } });
  if (R.drop) s.fm[133] = s.fm[130] ?? 50;
  const key = HOME[f] || 60;
  const middle = () => {
    const b = V.bright(s, { key, secs: 1.2, hold: 1, n: 12 });
    let p = 0, q = 0;
    b.bright.forEach((x, k) => { const lv = b.loud[k] ?? 0; p += x * lv; q += lv; });
    return q ? p / q : 0;
  };
  for (let k = 0; k < 8 && middle() > R.middle; ++k) add(s, benders(s), OL, -4);
  levelled(s, key); Fm().setName('FM6', s.fm, f + ' ' + (seed >>> 0) % 10000); s.from = { family: f, seed: seed >>> 0 };
  return s;
};
const nameOf = (/** @type {Pick<SextantState, 'fm' | 'from' | 'preset'>} */ s) => {
  const p = PRESETS.find(x => x.id === s.preset);
  if (p) return p.name;
  const f = s.from && FAMILIES.find(x => x.id === s.from?.family);
  return f && s.from ? msg('sextant-new-name', { family: msg(f.say), n: String(s.from.seed % 10000) }) : Fm().name('FM6', s.fm) || msg('sextant-title');
};

// ---------------------------------------------------------------- what is done to it
/** @param {unknown} v @returns {v is number} */
const isOp = v => num(v) && v >= 1 && v <= OPS && v === Math.round(v);
const replace = (/** @type {St} */ s, /** @type {St} */ next, /** @type {number} */ smooth) => {
  s.fm = next.fm; s.alg = next.alg; s.smooth = smooth;
  if (next.preset !== undefined) s.preset = next.preset; else delete s.preset;
  if (next.from !== undefined) s.from = next.from; else delete s.from;
};
/** @type {Record<string, (s: St, a: SextantActArgs) => string | undefined>} */
const ACTS = {
  use(s, a) { const p = PRESETS.find(x => x.id === a.value); if (!p) return msg('sextant-why-preset'); replace(s, p.make(), s.smooth); return undefined; },
  make(s, a) { if (typeof a.family !== 'string' || !FAMILIES.some(x => x.id === a.family)) return msg('sextant-why-family'); if (!num(a.seed)) return msg('sextant-why-seed'); replace(s, make(a.family, a.seed), s.smooth); return undefined; },
  move(s, a) { if (typeof a.what !== 'string' || !MOVES.some(m => m.id === a.what)) return msg('sextant-why-move'); if (!num(a.by)) return msg('sextant-why-amount'); Object.assign(s, moved(s, a.what, a.by)); return undefined; },
  ratio(s, a) { if (!isOp(a.op)) return msg('sextant-why-op'); if (!num(a.value) || a.value <= 0) return msg('sextant-why-amount'); tune(s, a.op - 1, a.value); return undefined; },
  bend(s, a) { if (!isOp(a.from) || !isOp(a.to)) return msg('sextant-why-op'); if (a.from === a.to) return msg('sextant-why-self'); const g = Store.clone(alg(s)), bit = 1 << (a.from - 1), cur = g.mods[a.to - 1] ?? 0, on = a.on == null ? !(cur & bit) : !!a.on; g.mods[a.to - 1] = on ? cur | bit : cur & ~bit; wear(s, g); return undefined; },
  hear(s, a) { if (!isOp(a.op)) return msg('sextant-why-op'); const g = Store.clone(alg(s)), bit = 1 << (a.op - 1), on = a.on == null ? !(g.out & bit) : !!a.on; if (!on && !(g.out & ~bit)) return msg('sextant-why-one'); g.out = on ? g.out | bit : g.out & ~bit; wear(s, g); return undefined; },
  loop(s, a) { const to = a.to == null ? a.from : a.to; if (!isOp(a.from) || !isOp(to)) return msg('sextant-why-op'); const g = Store.clone(alg(s)); g.fb = [a.from, to]; if (!s.fm[FB]) s.fm[FB] = 4; wear(s, g); return undefined; },
  // a stage of an envelope for several at once: WHAT is bright (all that bend), loud (all that are heard), or an operator
  shape(s, a) { const n = Number(a.what), l = a.what === 'bright' ? benders(s) : a.what === 'loud' ? carriers(s) : isOp(n) ? [n - 1] : null; if (!l) return msg('sextant-why-shape'); if (!num(a.stage) || a.stage < 1 || a.stage > 4) return msg('sextant-why-stage'); const k = Math.round(a.stage) - 1; if (num(a.rate)) add(s, l, k, a.rate); if (num(a.level)) add(s, l, LV + k, a.level); return undefined; },
  copy(s, a) { if (!isOp(a.from) || !isOp(a.to)) return msg('sextant-why-op'); for (let k = 0; k < 21; ++k) s.fm[AT(a.to - 1) + k] = s.fm[AT(a.from - 1) + k] ?? 0; return undefined; },
  voice(s, a) { if (!Array.isArray(a.value) || a.value.length < 145) return msg('sextant-why-voice'); replace(s, read({ fm: a.value, smooth: s.smooth }), s.smooth); return undefined; },
};
const api = { OPS, OP, ALLV, read, setting, alg, heard, carriers, benders, FAMILIES, PRESETS, MOVES, moved, told, make, levelled, loudness, nameOf, HOME, TRIM, build, WAVES };
root.S88Sextant = api;
Store.define({ id: 'sextant', get title() { return msg('sextant-title'); }, fresh: () => { const first = PRESETS[0]; return first ? first.make() : read(null); }, read, keys: () => KEYS, setting, acts: ACTS });
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
