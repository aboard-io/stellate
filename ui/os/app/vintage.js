// STELLATE 88 core: what the old instruments did (docs/STELLATE88.md 64, 65, 67, 68): an envelope's MSEG (its points,
// curves, sustain, loop, invert), a POLY track made PARAPHONIC (one filter and amp for every key; DIVIDE, an organ's top
// octave divided down), a track's PLACE around the listener (PHONES or SPEAKERS; azimuth, elevation, distance, DOPPLER,
// AIR), and the master's LED low-pass. The commands, no drawing.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const C = window.S88C;
const O = window.S88Ops;
const A = window.S88App;
const D = window.S88D;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const clamp = Host.clamp;

// ======================================================================= the MSEG (section 64)
M.MSEG_MAX = 16; // (the schema's too: os/doc/schema.js)
A.MSEG_LOOPS = ['NONE', 'REPEAT', 'ALTERNATE', 'HOLD'];
/** the point each envelope has picked (where + k: 'op0', 'menv0', 'morph2') @type {Record<string, number>} */
const picked = {};
/** @param {CommandArgs} a */
const keyOf = a => (a.where || 'op') + (a.k | 0);
/** the envelope's path: an operator's, the mod envelope, or a TABLE's MORPH envelope @param {CommandCtx} c @param {CommandArgs} a @returns {Path} */
const envPath = (c, a) => a.where === 'menv' ? A.soundPath(c).concat('menv') : a.where === 'morph' ? A.soundPath(c).concat('ops', a.k | 0, 'morph', 'env') : A.soundPath(c).concat('ops', a.k | 0, 'env');
/** @param {CommandCtx} c @param {CommandArgs} a @returns {Env | undefined} */
const envOf = (c, a) => { if (a.where !== 'menv' && a.where !== 'morph' && a.where !== 'op') return undefined; try { return /** @type {Env | undefined} */ (O.get(c.s, envPath(c, a))); } catch (e) { return undefined; } };
/** its points, or none @param {Env | undefined} e @returns {number[][]} */
const ptsOf = e => (e && Array.isArray(e.pts) ? e.pts : []);
/** @param {CommandCtx} c @param {CommandArgs} a */
const isMseg = (c, a) => ptsOf(envOf(c, a)).length > 0;
/** the point picked on an envelope (the last when it has fewer) @param {CommandArgs} a @param {number} n */
const pickOf = (a, n) => Math.max(0, Math.min(n - 1, picked[keyOf(a)] | 0));
/** @param {CommandCtx} c @param {() => number} r */
const genEnv = (c, r) => { const w = r(); return { where: w < 0.3 ? 'menv' : 'op', k: rnd(r, 4) }; };
/** the operator whose loudness the envelope is, or none @param {CommandCtx} c @param {CommandArgs} a @returns {any} */
const opOf = (c, a) => (a.where === 'op' ? A.soundOp(c, a.k | 0) : null);
/** CHANGE to it, with what it takes for it to be heard: laid over a sound that shapes its own notes @param {CommandCtx} c @param {CommandArgs} a @param {any} change */
const touched = (c, a, change) => { const o = opOf(c, a); return o ? D.envTouch(o, envOf(c, a), change) : change; };
/** @param {CommandCtx} c @param {CommandArgs} a @param {(e: Env) => Partial<Env>} fn the fields changed */
const editEnv = (c, a, fn) => { const e = /** @type {Env} */ (envOf(c, a)), ch = touched(c, a, fn(e)); return swept(a, Object.keys(ch).map(k => O.set(envPath(c, a).concat(k), /** @type {any} */ (ch)[k]))); };
/** the free envelope, moved where it moves nothing: it opens the filter @param {CommandArgs} a @param {any[]} ops @returns {any[]} */
const swept = (a, ops) => (a.where === 'menv' && ops.length ? A.sweepHeard(ops) : ops);
const PF = /** @type {Record<string, [string, number, number, number, string]>} */ ({
  t: ['TIME', 0, 30000, 100, 'How long it takes to get to this point, in ms'],
  l: ['LEVEL', 0, 100, 100, 'The level at this point'],
  c: ['CURVE', -100, 100, 0, 'The bend into this point: up fast, or slow'],
});
/** the layers of a sound that sound @param {CommandCtx} c @returns {number[]} */
const soundsOf = c => ((O.get(c.s, A.soundPath(c)) || {}).ops || []).flatMap((/** @type {any} */ o, /** @type {number} */ k) => (o.type !== 'OFF' && o.level > 0 && o.env ? [k] : []));
/** @param {CommandCtx} c @param {any} env */
const layersNo = (c, env) => !soundsOf(c).length ? 'No layer of this sound has an envelope to set' : Object.keys(env).length && Object.entries(env).every(([k, v]) => 'adsr'.includes(k) && (Array.isArray(v) ? v.length === soundsOf(c).length && v.every(Number.isFinite) : Number.isFinite(v))) ? '' : 'Give a, d, s or r: a number, or a list with one for each layer that sounds';
/** @param {CommandCtx} c @param {any} env @returns {{ q: CommandArgs, env: any }[]} */
const layersTo = (c, env) => { const was = soundsOf(c).map(k => { const o = /** @type {any} */ (A.soundOp(c, k)); return { k, e: D.envShown(o.env, o) }; }); return was.map(({ k, e }, i) => ({ q: { where: 'op', k }, env: Object.fromEntries(Object.entries(env).map(([f, v]) => [f, Array.isArray(v) ? v[i] : D.envAlong(f, e[f], was[0].e[f], v)])) })); };
const where3 = (/** @type {CommandArgs} */ a) => a.where === 'op' || a.where === 'menv'; // (a TABLE's MORPH envelope stays A D S R)
// the shapes an envelope can be drawn as
// <spl envelopes> made by tools/content.mjs from ui/spl/starts/envelopes.spl: change it there
/** @type {Record<string, Partial<Env>>} */
A.MSEG_SHAPES = {
  pluck: { pts: [[8, 100, -40], [260, 12, -55], [480, 0, -35]], sus: -1, ls: -1, le: -1, loop: 'NONE', r: 300 },
  swell: { pts: [[1800, 100, -25], [2200, 68, 15], [3500, 0, -30]], sus: 1, ls: -1, le: -1, loop: 'NONE', r: 4200 },
  tail30: { pts: [[40, 100, -50], [2500, 72, -10], [8000, 42, -15], [19000, 0, -35]], sus: 1, ls: -1, le: -1, loop: 'NONE', r: 28000 },
  pulse: { pts: [[10, 100, 0], [180, 15, -45], [10, 100, 0], [180, 15, -45], [320, 0, -20]], sus: -1, ls: 0, le: 2, loop: 'REPEAT', r: 450 },
  bounce: { pts: [[10, 100, -30], [240, 0, 50], [180, 72, -30], [200, 0, 50], [140, 46, -30], [220, 0, 0]], sus: -1, ls: -1, le: -1, loop: 'NONE', r: 220 },
  clap: { pts: [[2, 100, 0], [11, 12, 60], [2, 95, 0], [12, 10, 60], [2, 100, 0], [14, 45, 70], [260, 0, 70]], sus: -1, ls: -1, le: -1, loop: 'NONE', r: 200 },
  reverse: { pts: [[900, 100, -75], [12, 0, 0]], sus: -1, ls: -1, le: -1, loop: 'NONE', r: 60 },
  sway: { pts: [[400, 100, 0], [900, 40, 0], [900, 80, 0]], sus: -1, ls: 0, le: 2, loop: 'ALTERNATE', r: 900 },
  duck: { pts: [[4, 100, 0], [30, 8, 40], [330, 100, -45]], sus: 2, ls: -1, le: -1, loop: 'NONE', r: 300 },
  stair: { pts: [[15, 100, -85], [320, 70, -85], [320, 42, -85], [320, 18, -85], [450, 0, 0]], sus: -1, ls: -1, le: -1, loop: 'NONE', r: 380 },
};
// </spl>
const clearOf = (/** @type {any} */ e, /** @type {any} */ change) => { const next = Object.assign({}, e || {}, O.clone(change)); for (const k of Object.keys(next)) if (next[k] == null) delete next[k]; return next; };
/** the kinds there are to choose from, of every layer or of one @param {CommandCtx} c @param {CommandArgs} a @returns {string[]} */
const kindsAt = (c, a) => D.envKinds(a.where === 'layers' ? soundsOf(c).map(k => A.soundOp(c, k)).find(D.envOwn) : opOf(c, a));
const NEW = () => ({ a: 5, d: 300, s: 0, r: 300 });
/** the marks of a drawn envelope: name, label, short label, tip @type {[string, string, string, string][]} */
const MARKS = [['sus', 'SUSTAIN HERE', 'SUS', 'Hold here while the key is down'], ['ls', 'LOOP START', 'START', 'The loop goes back to this point'], ['le', 'LOOP END', 'END', 'The loop turns at this point']];
/** @param {CommandCtx} _c @param {CommandArgs} a */
const envNo = (_c, a) => where3(a) ? 'This envelope is A D S R. Turn it into points first' : 'Only an operator\'s envelope and the modulation envelope have points';
C.defs('global', [
  // which kind it is (os/core/envelope-kinds.js), as near to what it was as that kind can be. where 'layers': the loudness of every layer that sounds
  { id: 'env.kind', args: { where: 'str', k: 'int?', kind: 'str' }, writes: ['tracks'], label: (c, a) => a.kind + ' ENVELOPE', short: 'KIND', noIcon: 'a choice',
    when: (c, a) => kindsAt(c, a).includes(a.kind) && (a.where === 'layers' ? soundsOf(c).length > 0 : where3(a) && (a.where === 'menv' ? !!O.get(c.s, A.soundPath(c)) : !!A.soundOp(c, a.k | 0))),
    whyNot: (c, a) => (kindsAt(c, a).includes(a.kind) ? 'There is no envelope there' : 'A kind is one of ' + kindsAt(c, a).join(', ')), tip: 'Choose what kind of envelope it is: the instrument\'s own, four stages, a delay and a hold, a hit, bent, going round, or drawn',
    gen: (c, r) => ({ ...genEnv(c, r), kind: D.ENV_KINDS[rnd(r, D.ENV_KINDS.length)] }),
    run: (c, a) => (a.where === 'layers' ? soundsOf(c).map(k => ({ where: 'op', k })) : [{ where: a.where, k: a.k | 0 }]).flatMap(q => { const e = envOf(c, q), o = opOf(c, q), ch = D.envAs(e || NEW(), a.kind === 'NATURAL' && !D.envOwn(o) ? 'ADSR' : a.kind, o); return Object.keys(ch).length ? swept(q, [O.set(envPath(c, q), clearOf(e || NEW(), ch))]) : []; }) },
  // its times in the song's beats, or in milliseconds
  { id: 'env.beats', whyNot: envNo, args: { where: 'str', k: 'int' }, writes: ['tracks'], label: 'IN BEATS', short: 'BEATS', noIcon: 'its label', when: (c, a) => where3(a) && isMseg(c, a), on: (c, a) => !!(envOf(c, a) || {}).beats,
    tip: 'Its points keep the time of the song', gen: genEnv, run: (c, a) => { const e = /** @type {any} */ (envOf(c, a)); return [O.set(envPath(c, a), clearOf(e, D.envInBeats(e, !e.beats, c.s.bpm || 120)))]; } },
  // an envelope, whole or some of it: a drag on its picture moves two at once. A field given as null goes. where 'layers': its stages on every
  // layer that sounds, each moved by as much as the first is, or a list with a value for each (a drag goes from what they were as it began)
  { id: 'env.put', args: { where: 'str', k: 'int?', env: 'obj' }, writes: ['tracks'], label: (c, a) => (a.where === 'layers' ? 'THE' : a.where === 'menv' ? 'MOD' : 'ABCD'[a.k | 0]) + ' ENVELOPE', noIcon: 'drawn', when: (c, a) => !!a.env && (a.where === 'layers' ? !layersNo(c, a.env) : where3(a) && (a.where === 'menv' ? !!O.get(c.s, A.soundPath(c)) : !!A.soundOp(c, a.k | 0))),
    whyNot: (c, a) => a.where === 'layers' && a.env ? layersNo(c, a.env) : 'There is no envelope there', tip: 'Set an envelope whole: its times, or its points. With layers, every layer that sounds goes along', gen: (c, r) => ({ where: 'menv', k: 0, env: { a: rnd(r, 400), d: 100 + rnd(r, 900) } }),
    examples: [{ say: 'The first layer fades in over a second', args: { where: 'op', k: 0, env: { a: 1000 } } }, { say: 'The whole sound rings for two seconds', args: { where: 'layers', env: { d: 2000 } } }],
    run: (c, a) => (a.where === 'layers' ? layersTo(c, a.env) : [{ q: { where: a.where, k: a.k | 0 }, env: a.env }]).flatMap(({ q, env }) => { const e = /** @type {any} */ (envOf(c, q)), next = Object.assign({}, e || {}, O.clone(touched(c, q, env))); for (const k of Object.keys(next)) if (next[k] == null) delete next[k]; return O.equal(e, next) ? [] : swept(q, [O.set(envPath(c, q), next)]); }) },
  // drawn as points to a shape there is (none: A D S R again)
  { id: 'env.shape', args: { where: 'str', k: 'int', shape: 'str?' }, writes: ['tracks'], label: (c, a) => a.shape ? 'MSEG ' + String(a.shape).toUpperCase() : 'ADSR MODE', noIcon: 'its label', when: (c, a) => where3(a) && (!a.shape || !!A.MSEG_SHAPES[a.shape]) && (a.where === 'menv' || !!A.soundOp(c, a.k)),
    whyNot: (c, a) => 'A shape is one of ' + Object.keys(A.MSEG_SHAPES).join(', '), tip: 'Draw the envelope as one of the ready shapes', gen: (c, r) => ({ where: 'menv', k: 0, shape: Object.keys(A.MSEG_SHAPES)[rnd(r, Object.keys(A.MSEG_SHAPES).length)] }),
    run: (c, a) => { const e = /** @type {any} */ (O.clone(envOf(c, a) || {})), base = Object.assign({ a: 4, d: 300, s: a.where === 'menv' ? 0 : 80, r: 250 }, e); for (const k of ['pts', 'sus', 'ls', 'le', 'loop', 'inv', 'beats']) delete base[k];
      return swept(a, [O.set(envPath(c, a), a.shape ? Object.assign(base, O.clone(touched(c, a, A.MSEG_SHAPES[a.shape]))) : base)]); } },
  { id: 'env.mseg', whyNot: 'Choose an envelope of this sound', args: { where: 'str', k: 'int' }, label: 'MSEG', short: 'MSEG', noIcon: 'its label', when: (c, a) => where3(a) && !!envOf(c, a), on: isMseg,
    tip: (c, a) => isMseg(c, a) ? 'Back to A D S R' : 'Draw the envelope as points: curves, a loop', gen: genEnv,
    run: (c, a) => editEnv(c, a, e => ptsOf(e).length ? { pts: undefined, sus: undefined, ls: undefined, le: undefined, loop: undefined, inv: undefined, beats: undefined }
      : { pts: [[Math.round(e.a || 0), 100, 0], [Math.round(e.d || 0), Math.round(e.s == null ? 80 : e.s), 0]], sus: 1 }) },
  { id: 'env.point', whyNot: (c, a) => where3(a) ? 'The envelope has no such point' : 'Choose an envelope of this sound', args: { where: 'str', k: 'int', i: 'int', key: 'str' }, label: 'A POINT', noIcon: 'a field', when: (c, a) => where3(a) && !!PF[a.key] && a.i >= 0 && a.i < ptsOf(envOf(c, a)).length,
    needs: () => ['env.mseg', { where: 'menv', k: 0 }], tip: (c, a) => (PF[a.key] || PF.t)[4],
    value: { path: (c, a) => envPath(c, a).concat('pts', a.i | 0, ['t', 'l', 'c'].indexOf(a.key)), min: (c, a) => (PF[a.key] || PF.t)[1], max: (c, a) => (PF[a.key] || PF.t)[2], def: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => (PF[a.key] || PF.t)[3] },
    gen: (c, r) => { const g = genEnv(c, r), n = ptsOf(envOf(c, g)).length, key = 'tlc'[rnd(r, 3)]; return n ? Object.assign(g, { i: rnd(r, n), key, value: PF[key][1] + rnd(r, Math.min(2000, PF[key][2] - PF[key][1] + 1)) }) : null; } },
  { id: 'env.pick', whyNot: (c, a) => where3(a) ? 'The envelope has no such point' : 'Choose an envelope of this sound', args: { where: 'str', k: 'int', i: 'int' }, label: 'PICK A POINT', short: 'POINT', noIcon: 'a field', when: (c, a) => where3(a) && a.i >= 0 && a.i < ptsOf(envOf(c, a)).length,
    on: (c, a) => pickOf(a, ptsOf(envOf(c, a)).length) === a.i, tip: (c, a) => 'Point ' + ((a.i | 0) + 1) + ': edit its time, level and curve',
    gen: (c, r) => { const g = genEnv(c, r), n = ptsOf(envOf(c, g)).length; return n ? Object.assign(g, { i: rnd(r, n) }) : null; }, run: (c, a) => { picked[keyOf(a)] = a.i | 0; } },
  { id: 'env.add', args: { where: 'str', k: 'int' }, label: 'ADD A POINT', short: 'ADD', icon: 'plus', when: (c, a) => where3(a) && isMseg(c, a) && ptsOf(envOf(c, a)).length < M.MSEG_MAX,
    whyNot: 'Sixteen points at most', tip: 'Add a point after the one picked', gen: genEnv,
    run: (c, a) => { const ps = ptsOf(envOf(c, a)), i = pickOf(a, ps.length), p = ps[i]; picked[keyOf(a)] = i + 1;
      return editEnv(c, a, e => { const q = ps.map(x => x.slice()); q.splice(i + 1, 0, [100, p[1], 0]); const sh = (/** @type {number | undefined} */ v) => v != null && v > i ? v + 1 : v; return { pts: q, sus: sh(e.sus), ls: sh(e.ls), le: sh(e.le) }; }); } },
  { id: 'env.remove', args: { where: 'str', k: 'int' }, label: 'REMOVE THE POINT', short: 'REMOVE', icon: 'trash', when: (c, a) => where3(a) && ptsOf(envOf(c, a)).length > 1,
    whyNot: 'One point at least: MSEG off goes back to A D S R', tip: 'Remove the point picked', gen: genEnv,
    run: (c, a) => { const ps = ptsOf(envOf(c, a)), i = pickOf(a, ps.length);
      return editEnv(c, a, e => { const q = ps.map(x => x.slice()); q.splice(i, 1); const sh = (/** @type {number | undefined} */ v) => v == null || v < 0 ? v : v === i ? -1 : v > i ? v - 1 : v; return { pts: q, sus: sh(e.sus), ls: sh(e.ls), le: sh(e.le) }; }); } },
  ...MARKS.map(/** @returns {CommandSpec} */ ([key, label, short, tip]) => (({
    id: 'env.' + key, whyNot: envNo, args: { where: 'str', k: 'int' }, label, short, noIcon: 'its label', when: (c, a) => where3(a) && isMseg(c, a),
    on: (c, a) => { const e = /** @type {any} */ (envOf(c, a) || {}); return e[key] != null && e[key] >= 0 && e[key] === pickOf(a, ptsOf(envOf(c, a)).length); },
    tip, gen: genEnv,
    run: (c, a) => { const e = /** @type {any} */ (envOf(c, a)), i = pickOf(a, ptsOf(e).length); return editEnv(c, a, () => ({ [key]: e[key] === i ? -1 : i })); } }))),
  { id: 'env.loop', whyNot: envNo, args: { where: 'str', k: 'int' }, label: 'LOOP', short: 'LOOP', noIcon: 'a choice', when: (c, a) => where3(a) && isMseg(c, a),
    tip: 'Repeat from START to END, go back and forth, or hold at the last point',
    value: { path: (c, a) => envPath(c, a).concat('loop'), show: v => Math.max(0, A.MSEG_LOOPS.indexOf(v || 'NONE')), unshow: i => A.MSEG_LOOPS[i] || 'NONE', choices: () => A.MSEG_LOOPS },
    gen: (c, r) => Object.assign(genEnv(c, r), { value: A.MSEG_LOOPS[rnd(r, 4)] }) },
  { id: 'env.invert', whyNot: envNo, args: { where: 'str', k: 'int' }, label: 'INVERT', short: 'INVERT', noIcon: 'its label', when: (c, a) => where3(a) && isMseg(c, a), on: (c, a) => !!(envOf(c, a) || {}).inv,
    tip: 'Upside down: it falls where it rose', gen: genEnv, run: (c, a) => editEnv(c, a, e => ({ inv: e.inv ? undefined : 1 })) },
]);

// ======================================================================= PARAPHONIC (section 65)
A.PARA_MODES = ['OFF', 'PARA', 'DIVIDE'];
A.PARA_TRIGS = ['ANY', 'FIRST'];
const paraOn = (/** @type {CommandCtx} */ c) => !!c.tr && c.tr.mode === 0 && !!c.tr.para && c.tr.para !== 'OFF';
C.defs('global', [
  { id: 'track.para', args: {}, label: 'PARAPHONIC', short: 'PARA', noIcon: 'a choice', when: c => !!c.tr && c.tr.mode === 0, needs: c => c.tr?.mode === 0 ? null : ['track.mode', { v: 0 }], whyNot: 'A POLY track',
    tip: 'One filter and amp for every key, or the divided top octave of an organ',
    value: { path: c => ['tracks', c.t, 'para'], show: v => Math.max(0, A.PARA_MODES.indexOf(v || 'OFF')), unshow: i => A.PARA_MODES[i] || 'OFF', choices: () => A.PARA_MODES },
    gen: (c, r) => ({ value: A.PARA_MODES[rnd(r, 3)] }) },
  { id: 'track.paraTrig', args: {}, label: 'TRIGGER', short: 'TRIG', noIcon: 'a choice', when: paraOn, needs: () => ['track.para', { value: 'PARA' }], whyNot: 'A PARAPHONIC track',
    tip: 'Whether every new key, or only the first, starts the envelopes',
    value: { path: c => ['tracks', c.t, 'paraTrig'], show: v => Math.max(0, A.PARA_TRIGS.indexOf(v || 'ANY')), unshow: i => A.PARA_TRIGS[i] || 'ANY', choices: () => A.PARA_TRIGS },
    gen: (c, r) => ({ value: A.PARA_TRIGS[rnd(r, 2)] }) },
]);

// ======================================================================= PLACE (section 67), the LED filter (68)
A.PLACE_RENDERS = ['OFF', 'PHONES', 'SPEAKERS'];
/** the track's place, its defaults where it has none @param {Track | undefined} tr @returns {PlaceSettings} */
A.placeOf = tr => Object.assign({ render: 'OFF', az: 0, el: 0, dist: 2, doppler: 0, air: 1 }, (tr && tr.place) || {});
const PL = /** @type {Record<string, [string, number, number, number, number, string]>} */ ({
  az: ['AZIMUTH', -180, 180, 0, 1, 'Around the head: 0 ahead, 90 right, -90 left, 180 behind'],
  el: ['HEIGHT', -90, 90, 0, 1, 'Above or below: 90 overhead'],
  dist: ['DISTANCE', 0.5, 50, 2, 0.1, 'How far away, in metres: quieter and duller further off'],
});
const prepPlace = (/** @type {CommandCtx} */ c) => c.tr.place ? [] : [O.set(['tracks', c.t, 'place'], {})];
C.defs('global', [
  { id: 'place.render', args: {}, label: 'PLACE', short: 'PLACE', noIcon: 'a choice', requires: ['track'],
    tip: 'Where the track sits, round a head or wider than the speakers',
    value: { path: c => ['tracks', c.t, 'place', 'render'], prep: prepPlace, show: v => Math.max(0, A.PLACE_RENDERS.indexOf(v || 'OFF')), unshow: i => A.PLACE_RENDERS[i] || 'OFF', choices: () => A.PLACE_RENDERS },
    gen: (c, r) => ({ value: A.PLACE_RENDERS[rnd(r, 3)] }) },
  { id: 'place.value', args: { key: 'str' }, label: 'A PLACE', noIcon: 'a field', requires: ['track'], when: (c, a) => !!PL[a.key], tip: (c, a) => (PL[a.key] || PL.az)[5],
    value: { path: (c, a) => ['tracks', c.t, 'place', a.key], prep: prepPlace, min: (c, a) => (PL[a.key] || PL.az)[1], max: (c, a) => (PL[a.key] || PL.az)[2], def: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => (PL[a.key] || PL.az)[3], step: 1 },
    gen: (c, r) => { const ks = Object.keys(PL), key = ks[rnd(r, ks.length)], [, lo, hi] = PL[key]; return { key, value: Math.round(lo + r() * (hi - lo)) }; } },
  { id: 'place.doppler', args: {}, label: 'DOPPLER', short: 'DOPPLER', noIcon: 'its label', requires: ['track'], on: c => !!A.placeOf(c.tr).doppler,
    tip: 'Distance as delay: a moving track bends in pitch', gen: () => ({}),
    run: c => [...prepPlace(c), O.set(['tracks', c.t, 'place', 'doppler'], A.placeOf(c.tr).doppler ? 0 : 1)] },
  { id: 'place.air', args: {}, label: 'AIR', short: 'AIR', noIcon: 'its label', requires: ['track'], on: c => !!A.placeOf(c.tr).air,
    tip: 'The air dulls a far track', gen: () => ({}),
    run: c => [...prepPlace(c), O.set(['tracks', c.t, 'place', 'air'], A.placeOf(c.tr).air ? 0 : 1)] },
  { id: 'place.reset', args: {}, label: 'CENTRE', short: 'CENTRE', icon: 'init', requires: ['track'], when: c => !!c.tr.place, tip: 'Back ahead, at two metres, PLACE off', gen: () => ({}),
    run: c => [O.set(['tracks', c.t, 'place'], undefined)] },
  { id: 'machine.led', place: 'machine.led', toggles: true, args: {}, label: 'LED FILTER', short: 'LED', noIcon: 'its label', on: c => !!((c.s.machine || {}).led),
    tip: 'A fixed 3.3 kHz low-pass on the output, as an old computer\'s', gen: () => ({}),
    run: c => [c.s.machine ? O.set(['machine', 'led'], (c.s.machine || {}).led ? 0 : 1) : O.set(['machine'], { led: 1 })] },
]);
})();
