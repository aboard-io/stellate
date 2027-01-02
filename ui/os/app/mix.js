// STELLATE 88 core: MIX (docs/STELLATE88.md 3 and 35) (spec 48). The mixer's commands: the inserts, the sends, the levels, the effects and their chain, the master, SMART MIX.
(function () {
'use strict';
const words = window.S88L10n.t;
const Host = window.S88Host;
const msg = window.S88L10n.t;
const M = window.S88, D = window.S88D, L = window.S88L, A = window.S88App, C = window.S88C, O = window.S88Ops, E = window.S88Edits, Doc = window.S88Doc, U = window.S88State.U;
const clamp = Host.clamp;
/** @type {Record<string, string>} */
const SHORT = { OFF: 'OFF' };
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const HS = () => /** @type {any} */ (window).S88Hosts;
const noStudio = (/** @type {any} */ a) => { const d = HS().get(a.id); return !d || !d.build ? 'No studio called ' + a.id : a.preset && !d.presets().some((/** @type {any} */ p) => p.name === a.preset) ? 'No sound called ' + a.preset : ''; };
const noKnob = (/** @type {any} */ song, /** @type {any} */ a) => {
  if (!HS().at(song, a.t) && !(song.tracks[a.t]?.stands >= 0)) return 'This track has no studio or rack as its instrument';
  return a.key && !HS().knob(song, a.t, a.key) ? 'No knob called ' + a.key : '';
};
const T = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => c.s.tracks[a.t];
// (section 35: an insert of a track {t, slot}, a GROUP {g, slot}, the master {g: -1, slot} or a pad's strip {t, pad, slot}: desk.js)
const ins = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => A.insOwner(c, a) ? A.insList(c.s, a)[a.slot] : undefined;
const trackOnly = (/** @type {InsWhere} */ a) => a.g == null && a.pad == null && a.loss == null;
const tg = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => rnd(r, c.s.tracks.length);
// every insert that has a KEY (a VOCODER), as {t, slot}
const withSlot = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const t = tg(c, r), n = A.inserts(c.s.tracks[t]).length; return n ? { t, slot: rnd(r, n) } : null; };
/** the edits that make the insert at a place (or, whole, the instrument of a track) this version of itself: its settings, its amount, its key
 * @param {Song} s @param {any} a where: { t, slot }, { g, slot }, { t, pad, slot }, and whole @param {any} version @returns {Op[]} */
A.versionOps = (s, a, version) => {
  const { t, slot = 0 } = a;
  if (!a.whole) return A.insOps(s, a, list => { list[slot] = { ...list[slot], ...version, p: version.p.slice() }; return list; });
  const H = window.S88Hosts, x = /** @type {any} */ (H.nativeFace(s, t));
  return H.setMany(s, t, Object.fromEntries(version.p.flatMap((/** @type {number} */ v, /** @type {number} */ k) => v === x.p[k] ? [] : [[x.knobs[k].key, H.fromNorm(x.knobs[k], v / 100)]])));
};
/** two versions of an effect that are heard in turn. says: how it goes, for whoever watches @type {{ at: { bar: number, secs: number } | null, says: string, watch: (f: (says: string) => void) => () => void }} */
const compared = A.compared = { at: null, says: '', watch: f => { watchers.add(f); return () => { watchers.delete(f); }; } };
const watchers = /** @type {Set<(says: string) => void>} */ (new Set());
const tell = (/** @type {string} */ text) => { compared.says = text; for (const f of watchers) f(text); };
const compareNo = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => a.side != null && !['a', 'b', 'none'].includes(a.side) ? 'The side is a, b or none'
  : a.on === 'none' ? '' : !a.a && !a.b ? compared.at ? '' : 'Give it two versions first, a and b' : !Array.isArray(a.a?.p) || !Array.isArray(a.b?.p) ? 'Each version has its settings (p)'
    : (a.whole ? c.s.tracks[a.t ?? c.t] : ins(c, a)) ? '' : 'There is no such effect';
const editSlot = (/** @type {CommandArgs} */ a, /** @type {(x: Insert) => Insert} */ fn) => A.insOps(M.song, a, list => { list[a.slot] = fn(Object.assign({}, list[a.slot])); return list; });
const INS_SET = ['p', 'mix', 'on', 'key', 'keyPad', 'keyHp', 'rows', 'labClock', 'send', 'threshold', 'hears', 'pattern', 'length', 'sendSteps', 'ir'];
/** why an insert cannot be set so @param {CommandCtx} c @param {CommandArgs} a */
const insSetNo = (c, a) => {
  const x = ins(c, a), keys = Object.keys(a.set || {}), bad = keys.find(k => !INS_SET.includes(k)); if (!x) return 'No insert in that slot'; if (!keys.length || bad) return (bad ? `An insert has no ${bad}. ` : '') + 'It has ' + INS_SET.join(', ');
  if (a.set.p && !(Array.isArray(a.set.p) && a.set.p.length <= 64 && a.set.p.every(Number.isFinite))) return 'p is a list of numbers, one for each setting'; return M.LABS[x.type] && !labFits(c.s, x, a.set.p || x.p, a.set.on ?? x.on) ? labWhy() : '';
};
const S = window.S88Schema;
const ROLES = () => M.ROLES || ['AUTO', 'DRUMS', 'BASS', 'LEAD', 'VOICE', 'PAD', 'KEYS', 'OTHER'];
/** @type {(s: Song) => MixSettings} */
const mixOf = s => /** @type {MixSettings} */ (Object.assign(M.MIX_DEFAULTS ? M.MIX_DEFAULTS() : {}, M.BUS_DEFAULTS(), s.mix || {}));
// the engine's MXA-88 status (M.status.mix), for a track or the master
const mixStat = (/** @type {string} */ k, /** @type {number | null | undefined} */ t = null) => { const m = M.status && M.status.mix; if (!m || m[k] == null) return null; return t == null ? m[k] : m[k][t]; };
const dbf = (/** @type {number} */ v) => (v > 0 ? '+' : '') + (Math.round(v * 10) / 10).toFixed(1);
// ---- PDC (section 69): a latency in samples as the screen says it (ms); a track's (its pads and inserts), a GROUP's,
// song.mix's values: [key, label, short, tip, fmt]; and its switches
/** @type {[string, string, string, string, (v: number) => string][]} */
const MIXV = [
  ['glue', 'GLUE', 'GLUE', 'Glue compressor on the master', C.fmt.pct],
  ['tape', 'TAPE', 'TAPE', 'Tape saturation on the master', C.fmt.pct],
  ['gain', 'MIX GAIN', 'GAIN', 'Gain into the master, in dB', dbf],
  ['monoHz', 'MONO BELOW', 'HZ', 'Below this the bass is mono', v => Math.round(v) + ' Hz'],
  ['width', 'MIX WIDTH', 'WIDTH', 'How wide the whole mix is: 0 is mono, 100 as it came', C.fmt.pct],
  ['ceiling', 'CEILING', 'CEIL', 'Limiter ceiling, dB true peak', v => dbf(v)],
  ['bits', 'OUTPUT BITS', 'BITS', 'Output bit depth', v => String(v)],
  ['busThr', 'BUS THRESHOLD', 'THRESH', 'The level the bus compressor starts to press at, in dB', dbf],
  ['busRatio', 'BUS RATIO', 'RATIO', 'How hard the bus compressor presses. 2 is gentle, 4 firm, 10 hard', v => Math.round(v * 10) / 10 + ':1'],
  ['busAtk', 'BUS ATTACK', 'ATTACK', 'How soon the bus compressor presses. A slow one lets the hits through', v => Math.round(v * 10) / 10 + ' ms'],
  ['busRel', 'BUS RELEASE', 'RELEASE', 'How soon the bus compressor lets go. At 0 it follows the music', v => v < 1 ? 'AUTO' : Math.round(v) + ' ms'],
  ['busMake', 'BUS MAKE-UP', 'MAKE-UP', 'Level added after the bus compressor, in dB', dbf],
  ['busMix', 'BUS AMOUNT', 'AMOUNT', 'How much of the compressed sound you hear. Under 100, some of the mix goes round it', C.fmt.pct],
  ['busHp', 'BUS LOW EAR', 'EAR', 'The bus compressor takes no notice of what is under this', v => v < 1 ? 'OFF' : Math.round(v) + ' Hz'],
];
/** @type {[MixSwitch, string, string, string][]} */
const MIXB = [
  ['monoBass', 'MONO BASS', 'mixBassCentre', 'Centre frequencies below the cutoff. Higher sounds keep their stereo position'],
  ['comp', 'GAIN MATCH', 'mixGainMatch', 'Keep the level steady as drive and resonance change'],
  ['limiter', 'LIMITER', 'mixLimit', 'Limit peaks to the ceiling before tape saturation'],
  ['bus', 'BUS COMPRESSOR', 'mixLimit', 'Press the whole mix together, left and right alike'],
  ['dither', 'DITHER', 'mixDither', 'Below 16 bits, add a little noise to soften distortion in quiet sounds'],
];
const STRIP_EQ = [['low', 'EQ LOW'], ['lowF', 'EQ LOW FREQUENCY'], ['mid', 'EQ MID'], ['midF', 'EQ MID FREQUENCY'], ['midQ', 'EQ MID WIDTH'], ['high', 'EQ HIGH'], ['highF', 'EQ HIGH FREQUENCY'],
  ['mid2', 'EQ MID 2'], ['mid2F', 'EQ MID 2 FREQUENCY'], ['mid2Q', 'EQ MID 2 WIDTH'], ['top', 'HIGH CUT']];
const cutOf = (/** @type {Track | null | undefined} */ tr) => ((tr && tr.eq) || {}).cut || 0;
// a VOCODER's KEY choices: NONE, then every track (its own refused: it cannot hear itself)
// A song stores voices, pictures and effects together. Only effect addresses
// belong in this picker. The position of a row is never a program address.
const isEffect = (/** @type {MicroProg | undefined} */ p) => !!p && (p.tool || 'MUSIC EFFECT') === 'MUSIC EFFECT';
/** @type {WeakMap<MicroProg, {source:string, icon:string}>} */
const effectArt = new WeakMap();
A.effectIcon = p => {
  if (!p?.spl) return A.studioToolInfo?.(p)?.icon || 'fx:USER';
  const prior = effectArt.get(p);
  if (prior?.source === p.spl) return prior.icon;
  const icon = A.splIcon(p.spl) || 'fx:USER';
  effectArt.set(p, {source:p.spl, icon});
  return icon;
};
const effects = (/** @type {Song} */ song) => (song.micro || []).flatMap((p, value) =>
  isEffect(p) ? [{ value, label: p.name, icon: A.effectIcon(p), tip: p.error || p.about || p.name, disabled: !!p.error }] : []);
const firstEffect = (/** @type {Song} */ song) => {
  const list = effects(song).filter(p => !p.disabled);
  return (list.find(p => p.value === U.design.prog) || list[0])?.value ?? -1;
};
/** (spec 72) a MUSIC EFFECT design's knobs: four, or as many as its highest KNOB asks (16 at most) @param {MicroGraph | null | undefined} g */
A.designKnobs = g => Math.min(window.S88Micro.NKNOB, Math.max(4, (g && g.knobs ? g.knobs.length : 0), ...((g && g.nodes) || []).filter(n => n.type === 'KNOB').map(n => 1 + Math.round(+((n.p || {}).knob || 0)))));
/** @param {FaceControl} c @param {number} value @param {number} max */
A.faceValue = (c, value, max) => {
  const t = value / max;
  const number=window.S88Spl.controlNumber;
  const v=number(c,t);
  let decimals=Math.abs(v)>=100?0:2;
  // Preserve distinctions such as two adjacent flutter depths. A displayed
  // value should select the same knob position when copied into a script.
  if (c.unit && max===100 && (c.scale==='linear'||c.scale==='exp')) {
    const spacing=Math.min(value>0?v-number(c,(value-1)/max):Infinity,
      value<max?number(c,(value+1)/max)-v:Infinity);
    while (decimals<5 && Math.abs(+v.toFixed(decimals)-v)*2>=spacing) decimals++;
  }
  return String(+v.toFixed(decimals))+c.unit;
};
// Both the design editor and the studio player compile the same insert.
A.effectEntry = (g,name,about) => {
  const MC=window.S88Micro;
  const nk = A.designKnobs(g), knobs = (g.knobs || []).slice(0, nk);
  while (knobs.length < nk) knobs.push('P' + (knobs.length + 1));
  const r = MC.compile(g, name);
  const base = r.prog || { mc: MC.VERSION, name, lines: [], init: [], code: [] };
  /** @type {MicroProg} */
  const e = Object.assign({}, base, { name: String(name).toUpperCase().slice(0, 24), knobs, tool: 'MUSIC EFFECT', graph: g, cost: r.cost });
  if (about) e.about = about;
  if (g.defaults) e.defaults = g.defaults.slice(0, nk); // (where a USER insert playing it sets its knobs: the machine's effect's own settings)
  if (!r.ok) { e.error = r.error; e.code = []; e.lines = []; e.init = []; e.cost = 0; } // (refused: the insert passes the track dry, and says why)
  return e;
};
A.userInsert = (song, prog, d = song.micro?.[prog]?.defaults) => {
  const x = M.insert({ type: 'USER' });
  return { ...x, on: 1, prog, p: d && d.length >= 4 ? d.slice(0, window.S88Micro.NKNOB) : x.p };
};
const newInsert = (/** @type {Song} */ song, /** @type {string} */ type) =>
  type === 'USER' ? A.userInsert(song, firstEffect(song)) : M.insert({ type });

// lanes, routes and controllers that address an insert by its place ('INSERT 2 P3', inserts.1.p.2): when inserts move, they
// follow (a new number), and those of an insert that leaves the track go: with it to the other track, or away
const INS_RE = /^INSERT (\d+) (P\d+|MIX|KEY HP)$/;
/** every sound of a track, by its place: its own, its other sounds and its rack's machines, a kit's drums each @param {any} tr @returns {Path[]} */
const soundsOf = tr => {
  const of = (/** @type {any} */ x, /** @type {Path} */ at) => (x?.kit || []).map((/** @type {any} */ _, /** @type {number} */ i) => at.concat('kit', i)).concat(x?.patch ? [at.concat('patch')] : []);
  const all = (/** @type {any} */ x, /** @type {Path} */ at) => of(x, at).concat((x.sounds || []).flatMap((/** @type {any} */ y, /** @type {number} */ i) => of(y, at.concat('sounds', i))));
  return all(tr, []).concat(Object.keys(tr.units || {}).flatMap(id => all(tr.units[id], ['units', id])));
};
/** @param {Song} s @param {number} t @param {(n: number) => number} map */
function remapRefs(s, t, map) {
  /** @type {Op[]} */
  const ops = [];
  /** @type {InsertRefs} */
  const gone = { lanes: [], routes: [], knobs: [] };
  const tr = /** @type {any} */ (s.tracks[t]);
  tr.patterns.forEach((/** @type {any} */ pat, /** @type {number} */ pi) => [...E.musics(pat), ...Object.keys(pat.units || {}).map(id => ({ at: /** @type {Path} */ (['units', id]), q: pat.units[id] }))].forEach(({ at, q: p }) => { let ch = false;
    /** @type {Lane[]} */
    const l2 = [];
    (p.lanes || []).forEach((/** @type {Lane} */ l) => { const m = INS_RE.exec(l.dst || ''); if (!m || !m[1] || !m[2]) { l2.push(l); return; } const nn = map(+m[1]); if (!nn) { ch = true; if (!at.length) gone.lanes.push({ pattern: pi, part: m[2], lane: l }); return; } if (nn !== +m[1]) { ch = true; l2.push(Object.assign({}, l, { dst: 'INSERT ' + nn + ' ' + m[2] })); } else l2.push(l); });
    if (ch) ops.push(O.set(['tracks', t, 'patterns', pi, ...at, 'lanes'], l2)); }));
  for (const path of soundsOf(tr)) { const P = O.get(tr, path); if (!P || !Array.isArray(P.mod)) continue; let ch = false;
    // (the sound in front has its routes counted and carried; the same of a sound that is not are only taken out)
    const front = path[0] === (tr.mode === 3 ? 'kit' : 'patch');
    const mod2 = P.mod.map((/** @type {Route} */ r) => { const m = INS_RE.exec(typeof r?.dst === 'string' ? r.dst : ''); if (!m || !m[1] || !m[2]) return r; const nn = map(+m[1]); if (nn === +m[1]) return r; ch = true; if (!nn) { if (front) gone.routes.push(Object.assign({}, r, { part: m[2], pad: tr.mode === 3 ? +path[1] : -1 })); return { src: 0, dst: 'OFF', amt: 0, via: 0 }; } return Object.assign({}, r, { dst: 'INSERT ' + nn + ' ' + m[2] }); });
    if (ch) ops.push(O.set(['tracks', t].concat(path, 'mod'), mod2)); }
  // (a controller's own list counts from 0; one on a slot that is gone goes as well)
  for (const [cc, at] of Object.entries(tr.midiKnobs || {})) { const m = /^inserts\.(\d+)\.(.+)$/.exec(String(at)); if (m && m[1] && m[2] && !map(+m[1] + 1)) gone.knobs.push({ cc, part: m[2] }); }
  ops.push(...E.followKnobs(['tracks', t, 'midiKnobs'], tr.midiKnobs, 'inserts', n => map(n + 1) - 1));
  return { ops, gone };
}
/** a song made over (a genre mixed in), without the lanes, routes and controllers of effects that did not come along @param {Song} s @returns {Song} */
A.freeRefs = s => s.tracks.reduce((was, tr, t) => { const l = A.inserts(tr), { ops } = remapRefs(was, t, n => (l[n - 1] && l[n - 1].type !== 'OFF' ? n : 0)); return ops.length ? O.applyAll(was, ops) : was; }, s);
/** What came with an insert, on the other track, addressing it where it lands (slot N, from 1): its routes in free route slots, a drum's on
 * the same drum; its lanes in the patterns that play where theirs did; its controllers. What has no room there is left out, and counted.
 * @param {Song} s the song with the insert gone from the first track @param {number} from @param {number} t @param {number} n @param {InsertRefs} gone */
function carryRefs(s, from, t, n, gone) {
  const tr = /** @type {any} */ (s.tracks[t]), ops = /** @type {Op[]} */ ([]); let routes = 0, lanes = 0;
  /** @type {Map<string, { path: Path, mod: (Route | null)[] }>} */
  const mods = new Map();
  for (const r of gone.routes) {
    const path = /** @type {Path} */ (tr.mode === 3 ? ['kit', Math.min(/** @type {number} */ (r.pad) >= 0 ? /** @type {number} */ (r.pad) : U.pad, (tr.kit || []).length - 1)] : ['patch']), P = O.get(tr, path); if (!P) continue;
    const key = path.join('.'), to = mods.get(key) || { path, mod: (P.mod || []).slice() }, mod = to.mod, x = Object.assign({}, r, { dst: 'INSERT ' + n + ' ' + r.part }); delete x.part; delete x.pad;
    if (mod.some((/** @type {Route | null} */ m) => m && O.equal(m, x))) { routes++; continue; } // (drums that all had it, on one sound: once)
    let k = mod.findIndex((/** @type {Route | null} */ m) => !m || ((m.dst === 'OFF' || /** @type {string | number} */ (m.dst) === 0 || !m.dst) && !m.src)); if (k < 0 && mod.length < (M.MAX_ROUTES || 32)) k = mod.length; if (k < 0) continue;
    mod[k] = x; mods.set(key, to); routes++;
  }
  mods.forEach(({ path, mod }) => ops.push(O.set(['tracks', t].concat(path, 'mod'), mod)));
  /** @type {Map<number, Lane[]>} */
  const byPattern = new Map();
  for (const { pattern, part, lane } of gone.lanes) {
    const there = new Set(s.scenes.filter(sc => sc.pats[from] === pattern).map(sc => sc.pats[t]).filter((p) => p != null && p >= 0 && !!tr.patterns[p])); let put = false;
    if (!there.size && tr.patterns[pattern]) there.add(pattern); // (it plays nowhere yet: the pattern of the same place)
    there.forEach(p => {
      if (p == null) return;
      const list = byPattern.get(p) || (tr.patterns[p].lanes || []).slice(), dst = 'INSERT ' + n + ' ' + part;
      if (list.length >= 32 || list.some((/** @type {Lane} */ l) => l.dst === dst)) return;
      list.push(Object.assign({}, O.clone(E.laneIn(lane, tr.patterns[p].len)), { dst })); byPattern.set(p, list); put = true;
    });
    if (put) lanes++;
  }
  byPattern.forEach((list, p) => ops.push(O.set(['tracks', t, 'patterns', p, 'lanes'], list)));
  if (gone.knobs.length) ops.push(O.set(['tracks', t, 'midiKnobs'], Object.assign({}, tr.midiKnobs, Object.fromEntries(gone.knobs.map(({ cc, part }) => [cc, `inserts.${n - 1}.${part}`])))));
  return { ops, routes, lanes };
}
const some = (/** @type {number} */ n, /** @type {string} */ what) => n + ' ' + what + (n > 1 ? 's' : '');
const saidGone = (/** @type {InsertRefs} */ g) => [g.lanes.length && some(g.lanes.length, 'lane') + ' removed', g.routes.length && some(g.routes.length, 'route') + ' freed'].filter(Boolean).join(', ');
// A track's places keep their numbers (INSERT 2 is a destination), so one before the last may be empty: an OFF.
const isEmpty = (/** @type {Insert | null | undefined} */ x) => !x || !x.type || x.type === 'OFF';
A.insertFree = list => { const i = (list || []).findIndex(isEmpty); return i < 0 ? (list || []).length : i; };
const MAX_GRID = 15, GRID_FULL = 'The grid holds 15 effects.';
/** the place an insert may go: the one asked for (one of the first three, or no further than next to the last), else the first empty one (-1: too far or full) @param {CommandCtx} c @param {CommandArgs} a */
const placeFor = (c, a) => { const l = A.insList(c.s, a), i = a.slot != null && (trackOnly(a) || a.slot < l.length) ? a.slot : A.insertFree(l); return i >= 0 && i <= Math.max(2, l.length) && (a.loss != null || i < MAX_GRID) ? i : -1; };
/** @param {CommandCtx} c @param {CommandArgs} a */
const gridFull = (c, a) => a.loss == null && ((a.slot != null ? a.slot : A.insertFree(A.insList(c.s, a))) >= MAX_GRID);
/** the ops that put x in a place, those before it kept (empty ones as OFF), none left empty after the last @param {CommandCtx} c @param {CommandArgs} a @param {number} at @param {Insert} x */
const putInsert = (c, a, at, x) => A.insOps(c.s, a, l => {
  while (l.length < at) l.push(M.insert({ type: 'OFF' }));
  l[at] = !isEmpty(x) && l[at]?.cell != null ? {...x,cell:l[at].cell} : x;
  while (l.length && isEmpty(l[l.length - 1])) l.pop();
  return l;
});
// Admission happens before the first write, including when recalling a whole bank entry.
/** @param {any} song @param {any} x @param {number[]} [p] @param {number} [on] @param {any} [was] */
function labFits(song, x, p, on = x?.on, was = x) {
  const spec = M.LABS[x?.type];
  if (!spec) return true;
  const price = M.labCost(x.type, p);
  if (price > 1536) return false;
  const change = price - (was?.p && was.on !== 0 ? M.insertCost(song, was) : 0);
  if (change <= 0 || on === 0) return true;
  const { load, cap } = M.dspLoad(song);
  return load + change <= cap;
}
const labWhy = () => /** @type {any} */ (window).S88L10n.t('labs-full');
const typeName = (/** @type {number | string} */ v) => typeof v === 'number' ? D.INSERTS[v] : v;
/** an insert changed to another type in its place: on or off, its gate and its key as they were, and its mix where it was moved @param {Song} s @param {Insert | undefined} x @param {string} type */
const asType = (s, x, type) => { const n = newInsert(s, type); if (isEmpty(x)) return n; n.cell=x?.cell; const was = /** @type {Insert} */ (x), def = M.insert({ type: was.type }).mix;
  return Object.assign(n, { on: was.on }, was.mix !== def ? { mix: was.mix } : {}, A.hasKey({ type }) && was.key != null ? { key: was.key, keyPad: was.keyPad, keyHp: was.keyHp } : {}); };
/** the song's program that an insert is to play: one it has (its number) or one to bring in. at -1: no room for it @param {Song} s @param {any} prog @returns {{ at: number, prog: any, isNew: boolean }} */
const bringProg = (s, prog) => { const all = s.micro || []; if (typeof prog === 'number') return { at: all[prog] ? prog : -1, prog: all[prog], isNew: false };
  const i = all.findIndex(m => m && m.name === prog.name && m.spl === prog.spl); /* (one edited since is another program) */ return i >= 0 ? { at: i, prog: all[i], isNew: false } : { at: all.length < 64 ? all.length : -1, prog, isNew: true }; };
/** the kick of a song: the first track of drums that has one, and which of its drums it is. It is what another sound makes room for
 * when nothing else is said @param {Song} s @param {number} [but] a track that it is not looked for on */
A.kickOf = (s, but = -1) => {
  for (const [key, t] of s.tracks.entries()) {
    const keyPad = key === but || t.mode !== 3 ? -1 : (t.kit || []).findIndex(p => /\b(kick|bass drum|bd)\b/i.test(p?.name || ''));
    if (keyPad >= 0) return { key, keyPad };
  }
  return null;
};
/** what a sound is to make room for: the track that was said, or else the kick @param {CommandCtx} c @param {CommandArgs} a @returns {CommandArgs & {key: number}} */
const roomKey = (c, a) => /** @type {any} */ ({ ...a, ...(a.key == null && A.kickOf(c.s, a.t ?? c.t)) });
// ---- room for a voice that sings words (docs/SINGER.md, "With a band"). Two wide bells on each part that plays chords or a
// tune, where a word's vowels and its consonants are told apart. They go down only while the voice sings, and only that much
const VOICE_ROOM = [{ hz: 2500, q: 0.5, db: -4 }, { hz: 800, q: 0.7, db: -3 }];
const VOICE_FROM = -45, VOICE_IN = 20, VOICE_OUT = 150; // dB she has to be over in the bell; ms down, and up again
const VOICE_LIFT = { db: 3, hz: 2200, level: 1.5 };     // and the voice's own bell, if it has none yet, and dB on its fader
const place = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.round(1000 * Math.log(v / lo) / Math.log(hi / lo)) / 10;
/** @param {Song} s @param {number} key @returns {Insert} */
const voiceBells = (s, key) => {
  const x = Object.assign(newInsert(s, 'FREQLAB'), { key, keyPad: -1, keyHp: 0 }), p = /** @type {number[]} */ (x.p).slice();
  VOICE_ROOM.forEach((b, i) => {
    p[9 + i * 10] = 100/13;
    p[9 + i * 10 + 3] = 50;
    p[9 + i * 10 + 9] = 100;
    p[9 + i * 10 + 2] = place(b.hz, 20, 18000);
    p[9 + i * 10 + 4] = place(b.q, 0.35, 20);
    p[9 + i * 10 + 5] = (VOICE_FROM + 60) / 0.6;
    p[9 + i * 10 + 6] = Math.round(500 + b.db / 0.036) / 10;
    p[9 + i * 10 + 7] = Math.round(50 * Math.log10(VOICE_IN));
    p[9 + i * 10 + 8] = Math.round(50 * Math.log10(VOICE_OUT / 10));
  });
  return Object.assign(x, { p });
};
/** the track of the one who sings the words, alone: -1 for none. A bass that talks is not it, and one who sings (SUNG,
 * SINGER) comes before a voice that only speaks its notes. (SMART MIX calls every track with a VOICE a voice, so its word is not asked)
 * @param {Song} s */
A.leadVoice = s => {
  const all = s.tracks.map(t => {
    const notes = (t.patterns || []).flatMap(p => p.notes || []);
    const o = M.layers(t.patch).find((/** @type {any} */ q) => q && q.type === 'VOICE' && !((q.choir | 0) > 1) && q.level !== 0);
    if (!o || !notes.length || t.mute || t.mode === 3 || t.mode === 4 || t.role === 'BASS' || t.role === 'DRUMS') return 0;
    if (!t.lyric && !notes.some(n => n.w)) return 0;
    const middle = notes.map(n => n.n).sort((a, b) => a - b)[notes.length >> 1] ?? 0;
    return (/** @type {any} */ (o).engine | 0) >= 5 ? 2 : middle >= 48 ? 1 : 0;
  });
  return all.includes(2) ? all.indexOf(2) : all.indexOf(1);
};
/** is there room for that voice already, on any track? @param {Song} s @param {number} key */
A.hasVoiceRoom = (s, key) => s.tracks.some(t => A.inserts(t).some(x => x && x.type === 'FREQLAB' && x.key === key));
/** what makes room for that voice; nothing where it has been made. roles: each track's part in the mix, as SMART MIX says
 * @param {Song} s @param {string[]} roles @returns {Op[]} */
A.voiceRoomOps = (s, roles = []) => {
  const key = A.leadVoice(s), /** @type {Op[]} */ ops = [];
  if (key < 0) return ops;
  const lifted = A.hasVoiceRoom(s, key); // (she is brought up once, however many tracks come later)
  s.tracks.forEach((t, i) => {
    const l = A.inserts(t), role = t.role && t.role !== 'AUTO' ? t.role : roles[i] || (t.mode === 1 ? 'BASS' : 'KEYS'), at = A.insertFree(l);
    if (i === key || t.mode === 3 || t.mode === 4 || role === 'BASS' || role === 'DRUMS') return;
    if (l.some(x => x && x.type === 'FREQLAB' && x.key === key)) return;
    ops.push(...A.insOps(s, { t: i }, q => { q[at] = voiceBells(s, key); return q; }));
  });
  const eq = Object.assign({}, M.EQ_DEFAULTS(), s.tracks[key].eq || {});
  if (!ops.length || lifted) return ops;
  if (Math.abs(eq.mid - 64) < 0.5) ops.push(O.set(['tracks', key, 'eq'], Object.assign(eq, { on: 1, mid: 64 + 3.2 * VOICE_LIFT.db, midF: Math.round(55 + 72 * Math.log(VOICE_LIFT.hz / 1000) / Math.log(8)), midQ: 51 })));
  ops.push(O.set(['tracks', key, 'level'], Math.min(100, Math.round((s.tracks[key].level ?? 80) * 10 ** (VOICE_LIFT.level / 20)))));
  return ops;
};
/** what may play as an insert: a music effect that works, or a rack @param {any} p */
const playsAsInsert = p => !!p && !p.error && (isEffect(p) || (p.tool === 'VOICE' && !!p.graph));
/** old gear a track is played through, as inserts (the Library draws them), and the send effect that stands for it on the whole mix */
A.AGING = [
  { id: 'tape', units: [{type: "FUZZLAB",mix: 65,
    p: [66.882521,46,50,50,0,39,50,50,60,3.571429,0,0,56,100,100,53.414027,0,0,0,50,0,100,50,0,0,0,50,0,100,50,0,0,0,50,0,100,50,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,78,0]}, {type: "FILTERLAB",mix: 55,
    p: [62,18,0,50,0,39,50,50,60,2,0,50,50,50,100,50,0,100,18.06843,37.5,50,100,50,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,100,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0]}] },
  { id: 'film', units: [{type: "FUZZLAB",mix: 45,
    p: [25,44,50,50,0,39,50,50,60,35.714286,0,27.36,50,100,90,50,0,0,0,50,0,100,50,0,0,0,50,0,100,50,0,0,0,50,0,100,50,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,78,0],gain: 2}, {type: "FILTERLAB",mix: 60,
    p: [54,24,0,50,0,39,50,50,60,2,0,50,50,50,100,50,0,100,18.06843,37.5,50,100,50,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,100,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0]}] },
  { id: 'disc', units: [{type: "FUZZLAB",mix: 52,
    p: [25,44,50,50,0,39,50,50,60,35.714286,0,24.32,50,100,90,50,0,0,0,50,0,100,50,0,0,0,50,0,100,50,0,0,0,50,0,100,50,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,78,0],gain: 2}, {type: "FUZZLAB",mix: 40,
    p: [61.984054,50,50,50,0,39,50,50,60,3.571429,0,0,53.6,100,100,52.734335,0,0,0,50,0,100,50,0,0,0,50,0,100,50,0,0,0,50,0,100,50,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,78,0]}] },
  { id: 'digital', units: [{type: "FUZZLAB",mix: 70,
    p: [25,44,50,50,0,39,50,50,60,35.714286,0,14.44,50,100,90,50,0,0,0,50,0,100,50,0,0,0,50,0,100,50,0,0,0,50,0,100,50,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,78,0],gain: 2}] },
  { id: 'machines', units: [{ type: 'BEATLAB', mix: 35, p: [50,33.333333,35,10,25,48.387097,0,7,0,16.666666666666668,100,50,50,50,18,20,0,100,50,50,50,0,0,0,100,50,50,50,0,0,0,100,50,50,50,0,0,0,100,50,50,50,0,0,0,100,50,50,50,0,0,0,100,50,50,50,0,0,0,100,50,50,50,0,0,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,100,100,100,100,100,100,100] }, {type: "FUZZLAB",mix: 55,
    p: [72.070412,40,50,50,0,39,50,50,60,3.571429,0,0,59,100,100,52.034939,0,0,0,50,0,100,50,0,0,0,50,0,100,50,0,0,0,50,0,100,50,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,78,0]}] },
  { id: 'motion', units: [{type: "MODLAB",mix: 65,
    p: [58,58,25,50,100,0,50,50,50,50,0,0,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0]}, {type: "FILTERLAB",mix: 45,
    p: [66,34,0,50,0,39,50,50,60,2,0,50,50,50,100,50,0,100,18.06843,37.5,50,100,50,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,100,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0]}] },
  { id: 'room', units: [{type: "LIMITLAB",mix: 70,
    p: [56,51.863137,0.912011,19.054607,0,39,50,50,60,28.571429,0,50,50,50,100,50,0,0,50,50,50,100,50,0,0,50,50,50,100,50,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,90]}, {type: "FILTERLAB",mix: 40,
    p: [68,12,0,50,0,39,50,50,60,2,0,50,50,50,100,50,0,100,18.06843,37.5,50,100,50,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,100,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0]}] },
];
const agingOf = (/** @type {CommandArgs} */ a) => A.AGING.find(x => x.id === a.id);
/** the inserts of an old machine that fit a track @param {CommandCtx} c @param {CommandArgs} a */
const agingFit = (c, a) => { const x = agingOf(a); return x ? x.units.slice() : []; };
/** the controllers of a bus's inserts, or the master's, go where the inserts go @param {Song} s @param {InsWhere} a @param {(i: number) => number} map */
const followed = (s, a, map) => a.g == null ? [] : E.followKnobs(['midiKnobs'], /** @type {any} */ (s).midiKnobs, a.g === -1 ? 'mix.inserts' : `buses.${a.g}.inserts`, map);
/** a copied plug-in runs in a worker of its own @param {Insert} x */
const ownWorker = x => { if (x.ext) x.ext = { ...x.ext, uid: M.newPluginUid() }; };
// an insert from one track (or slot) to another: moved (or copied); the references follow
/** @param {CommandCtx} c @param {CommandArgs} a @param {boolean} copy */
function moveInsert(c, a, copy) {
  // (a group's, the master's and a pad's have no lanes that would have to go with them, but controllers may move them)
  if (!trackOnly(a)) {
    const list = A.insList(c.s, a);
    if (copy) {
      const x = Object.assign({}, list[a.slot]);
      delete x.cell; delete x.rack; ownWorker(x);
      const at = clamp(a.to != null ? a.to : list.length, 0, list.length);
      U.mix.slot = at;
      return A.insOps(c.s, a, l => { l.splice(at, 0, x); return l; });
    }
    U.mix.slot = a.to; const order = list.map((_, i) => i); order.splice(a.to, 0, ...order.splice(a.slot, 1));
    return A.insOps(c.s, a, l => order.map((i,k) => ({...(l[i] || M.insert()),cell:l[k]?.cell}))).concat(followed(c.s, a, i => order.indexOf(i)));
  }
  const from = a.t, to = a.toT != null ? a.toT : a.t, src = A.inserts(c.s.tracks[from]), x = Object.assign({}, src[a.slot]);
  if (to === from && !copy) { // within the track: the order, and every reference renumbered
    const order = src.map((_, i) => i); const [mv] = order.splice(a.slot, 1); if (mv != null) order.splice(a.to, 0, mv);
    U.mix.slot = a.to; return A.insertOps(from, l => order.map((i,k) => ({...(l[i] || M.insert()),cell:l[k]?.cell}))).concat(remapRefs(c.s, from, n => order.indexOf(n - 1) + 1).ops);
  }
  delete x.cell; delete x.rack; // (on another track, or twice, it is the song's own)
  if (copy) ownWorker(x);
  const at = clamp(a.to != null ? a.to : A.inserts(c.s.tracks[to]).length, 0, A.inserts(c.s.tracks[to]).length);
  // (first out of the one track, then a place made in the other, then what came with it put there: each on the song the last one left)
  let s = c.s, msg = '';
  /** @type {Op[]} */
  let ops = [];
  const then = (/** @type {Op[]} */ more) => { ops = ops.concat(more); s = /** @type {Song} */ (O.applyAll(s, more)); };
  const r = copy ? null : remapRefs(s, from, n => n === a.slot + 1 ? 0 : n > a.slot + 1 ? n - 1 : n);
  if (r) then(A.insertOps(from, l => l.filter((_, i) => i !== a.slot)).concat(r.ops));
  then(remapRefs(s, to, n => n > at ? n + 1 : n).ops); then(A.insertOps(to, l => { l.splice(at, 0, x); return l; }, s));
  if (r) { const { gone } = r, on = carryRefs(s, from, to, at + 1, gone); then(on.ops);
    const said = (/** @type {number} */ n, /** @type {number} */ all, /** @type {string} */ what) => all && some(all, what) + (n === all ? ' moved' : ', ' + n + ' moved');
    msg = [said(on.lanes, gone.lanes.length, 'lane'), said(on.routes, gone.routes.length, 'route')].filter(Boolean).join('; '); }
  A.selectTrack(to); U.mix.slot = at;
  return A.sayOnEdit(ops, (copy ? 'Copied ' : 'Moved ') + x.type + ' to ' + c.s.tracks[to].name + ', slot ' + (at + 1) + (msg ? ': ' + msg : ''));
}
// Cells address the seams. Moving a tile keeps its slot, lanes and processor.
/** @param {CommandCtx} c @param {CommandArgs} a */
const insertOwner = (c, a) => a.loss != null ? { loss: a.loss } : a.g != null ? { g: a.g } :
  { t: a.t ?? c.t, ...(a.pad != null ? { pad: a.pad } : {}) };
const ownerArgs = { t:'int?', g:'int?', pad:'int?' };
/** @param {CommandCtx} c @param {CommandArgs} a @param {string} action */
function gridEdit(c,a,action) {
  /** @param {string} why @returns {{ why: string, ops: Op[] }} */
  const fail = why => ({ why, ops: [] });
  if (!A.insOwner(c,a)) return fail('Choose a track, bus or drum.');
  const path = a.g === -1 ? ['mix'] : a.g != null ? ['buses',a.g] :
    a.pad != null ? ['tracks',a.t,'kit',a.pad,'strip'] : ['tracks',a.t];
  /** @type {{ inserts?: Insert[]; joins?: LabJoin[] } | undefined} */
  const owner = a.g === -1 ? c.s.mix : a.g != null ? c.s.buses?.[a.g] :
    a.pad != null ? c.s.tracks[a.t]?.kit?.[a.pad]?.strip : c.s.tracks[a.t];
  let grid = M.gridOf(owner);
  /** @type {Op[]} */
  const extra = [];
  let proposed=c.s;
  const {inserts} = grid;
  // Retarget in the same undo step as the graph. The slot order stays put.
  const follow = (/** @type {string} */ oldKey, /** @type {string} */ newKey) => {
    (c.s.automation || []).forEach((lane,i)=>{
      const t=lane.target;
      const same=a.g===-1 ? t.module==='master' : a.g!=null ? t.module==='bus' && t.k===a.g :
        !t.module && t.track===a.t && (t.pad??-1)===(a.pad??-1);
      if (same && t.param===oldKey) extra.push(O.set(['automation',i,'target','param'],newKey));
    });
  };
  const cell = a.cell;
  const occupied = (/** @type {number} */ k) => inserts.some(x=>x.type!=='OFF' && x.cell===k);
  if (action==='put' || action==='move') {
    if (action==='put' && A.insertFree(inserts)>=MAX_GRID) return fail(GRID_FULL);
    if (!Number.isInteger(cell) || (action==='put' && occupied(cell))) return fail('Choose an empty place.');
    if (action==='put') {
      if (!D.INSERTS.includes(a.type) || a.type==='OFF') return fail('Choose an effect.');
      if (a.type==='LOOPLAB' && !trackOnly(a)) return fail('Looplab needs a track.');
      let x = newInsert(c.s,a.type);
      if (a.type==='USER' && a.prog!=null) {
        const {at,prog,isNew}=bringProg(c.s,a.prog);
        if (!isEffect(prog) || prog.error) return fail('Choose a working music effect.');
        if (at<0) return fail('This song has 64 programs of its own already.');
        if (isNew) {
          const checked=window.S88Micro.verify(prog);
          if (!checked.ok) return fail(checked.error || 'Choose a working music effect.');
          const micro=[...(c.s.micro||[]),{...O.clone(prog),cost:checked.cost}];
          proposed={...c.s,micro};
          extra.push(O.set(['micro'],micro));
        }
        const p=(prog.defaults||[]).slice();
        while (p.length<4) p.push(50);
        x=A.userInsert(c.s,at,p);
      }
      x.cell=cell;
      if (x.type==='EXT HW') {
        const hw=c.s.io?.hwInsert;
        x.extHwSend=hw?.sendBus??-1;
        x.extHwRet=hw?.returnBus??-1;
        x.extHwLat=hw?.latencySamples??0;
      }
      inserts[A.insertFree(inserts)]=x;
      if (cell%5 && occupied(cell-1))
        grid.joins.push({from:cell-1,to:cell,kind:'all',level:100,split:50});
    } else {
      const x = inserts[a.slot];
      if (!x || x.type==='OFF') return fail('Choose an effect to move.');
      const old=x.cell;
      const other=inserts.find(y=>y.type!=='OFF' && y.cell===cell);
      if (cell===old) return fail('Choose another place.');
      // Map both ends from the original grid, including a join between
      // the swapped Labs. follow() also reads the original lane targets.
      const moved=(/** @type {number} */ k)=>k===old?cell:other && k===cell?old:k;
      follow('grid:send:'+old,'grid:send:'+cell);
      if (other) {
        follow('grid:send:'+cell,'grid:send:'+old);
        other.cell=old;
      }
      grid.joins=grid.joins.flatMap(j=>{
        const from=moved(j.from), to=moved(j.to);
        if (from===j.from && to===j.to) return [j];
        if (from>=0 && (Math.abs(from%5-to%5)>1 || Math.abs(Math.floor(from/5)-Math.floor(to/5))>1)) return [];
        for (const field of ['level','split'])
          follow('grid:'+field+':'+j.from+':'+j.to,'grid:'+field+':'+from+':'+to);
        return [{...j,from,to}];
      });
      x.cell=cell;
    }
  } else if (action==='join') {
    const {from,to,kind}=a;
    const k=grid.joins.findIndex(j=>j.from===from && j.to===to || j.from===to && j.to===from);
    if (from===-1 && kind==='nothing' && to>=0) {
      grid.joins[k<0?grid.joins.length:k]={from,to,kind:'all',level:0,split:50};
    } else if (kind==='none') {
      if (k<0) return fail('These effects are already apart.');
      grid.joins.splice(k,1);
    } else {
      if (k>=0 && grid.joins[k]?.from!==from)
        for (const field of ['level','split'])
          follow('grid:'+field+':'+to+':'+from,'grid:'+field+':'+from+':'+to);
      const prev = k < 0 ? undefined : grid.joins[k];
      /** @type {LabJoin} */
      const edge = { ...(prev ?? { level: 100, split: 50 }), from, to, kind };
      if (a.level != null) edge.level = O.clone(a.level);
      if (a.split != null) edge.split = O.clone(a.split);
      if (a.rate != null) edge.rate = O.clone(a.rate);
      if (a.levels != null) edge.levels = O.clone(a.levels);
      if (a.splits != null) edge.splits = O.clone(a.splits);
      if (a.levelDepth != null) edge.levelDepth = O.clone(a.levelDepth);
      if (a.splitDepth != null) edge.splitDepth = O.clone(a.splitDepth);
      grid.joins[k<0?grid.joins.length:k]=edge;
    }
  } else if (action==='send') {
    const x=inserts[a.slot];
    if (!x || !['DELAYLAB','VERBLAB'].includes(x.type)) return fail('Choose Delaylab or Verblab.');
    for (const field of ['send','hears','threshold','length','pattern','sendSteps'])
      if (a[field]!=null) x[field]=O.clone(a[field]);
  } else {
    const named=a.name!=null && A.shelf(A.gridSpl.KEEP).find(x=>x.name===a.name);
    if (a.name!=null && !named) return fail('You have saved no grid called '+a.name+'.');
    try { grid=named?O.clone(named.grid):a.text!=null?A.gridSpl.read(a.text):typeof a.data==='string'?JSON.parse(a.data):O.clone(a.data); }
    catch { return fail(a.text!=null?words('labgrid-invalid'):'Choose a saved grid.'); }
  }
  const reason=M.gridError(grid);
  if (reason) return fail(reason);
  const cost = (/** @type {Insert[]} */ list) => list.reduce((sum,x) =>
    sum + (x.on===0 || x.type==='OFF' ? 0 : M.insertCost(proposed,x)),0);
  for (const x of grid.inserts) {
    if (x.type==='LOOPLAB' && !trackOnly(a)) return fail('Looplab needs a track.');
    if (x.ext && !trackOnly(a)) return fail('Hosted effects need a track.');
    const labDef = M.LABS[x.type];
    if (action==='load') delete x.rack; // A grid loaded on its own has no rack.
    if (action==='load' && (!Array.isArray(x.p) || (labDef && x.p.length!==labDef.fields.length)))
      return fail('Check the settings for '+x.type+'.');
    if (labDef && M.labCost(x.type,x.p)>1536) return fail(labWhy());
  }
  if (action==='load' || action==='put') {
    const change=cost(grid.inserts)-cost(owner?.inserts || []);
    const {load,cap}=M.dspLoad(c.s);
    if (change>0 && load+change>cap) return fail(labWhy());
  }
  const ops = a.pad!=null && !owner
    ? [O.set(path,{...M.PAD_STRIP_DEFAULTS(),inserts:grid.inserts,joins:grid.joins})]
    : [O.set([...path,'inserts'],grid.inserts),O.set([...path,'joins'],grid.joins)];
  const knobs=trackOnly(a) && a.t!=null && owner ? E.knobsThere({...c.s.tracks[a.t],inserts:grid.inserts}) : undefined;
  if (knobs) ops.push(O.set([...path,'midiKnobs'],knobs)); // (what moved an effect that is gone moves nothing)
  ops.unshift(...extra);
  const error=ops.flatMap(op=>S.checkOp(c.s,op))[0];
  return error ? fail(error) : {why:'',ops};
}
/** @param {string} action */
const gridCommand = action => ({
  writes:['tracks','buses','mix'], icon:'fx:FILTERLAB',
  when:(/** @type {CommandCtx} */ c,/** @type {CommandArgs} */ a)=>!gridEdit(c,a,action).why,
  whyNot:(/** @type {CommandCtx} */ c,/** @type {CommandArgs} */ a)=>gridEdit(c,a,action).why,
  run:(/** @type {CommandCtx} */ c,/** @type {CommandArgs} */ a)=>gridEdit(c,a,action).ops
});
/** Reverb, then delay, at the end of the final mix, beside what is there: no cell moves and no send changes. What to load, or why not.
 * @param {CommandCtx} c @returns {{ why?: string, there?: boolean, data?: LabGrid }} */
function spaceOf(c) {
  const s = c.s, { inserts, joins } = O.clone(M.gridOf(s.mix)), live = inserts.filter(x => x && x.type !== 'OFF');
  const verb = live.find(x => x.type === 'VERBLAB'), delay = live.find(x => x.type === 'DELAYLAB');
  if (verb && delay && joins.some(j => j.from === verb.cell && j.to === delay.cell && j.kind === 'all')) return { there: true };
  const byHand = { why: words('chain-connect-reverb-and-delay-by-hand') };
  // (loading a grid strips rack links; an input on the delay already would make this a parallel mix)
  if (live.some(x => x.rack != null) || (s.automation || []).some(l => l.target.module === 'master' && l.target.param.startsWith('grid:'))
      || (delay && joins.some(j => j.to === delay.cell)) || (verb && joins.some(j => j.from === verb.cell))) return byHand;
  const free = Array.from({ length: 15 }, (_, i) => i).filter(i => !live.some(x => x.cell === i));
  if (free.length < Number(!verb) + Number(!delay)) return { why: words('chain-make-room-for-reverb-and-delay') };
  const pair = (verb ? [verb.cell] : free).flatMap(from => (delay ? [delay.cell] : free).map(to => ({ from, to })))
    .find(({ from, to }) => from !== to && Math.abs(from % 5 - to % 5) <= 1 && Math.abs(Math.floor(from / 5) - Math.floor(to / 5)) <= 1);
  if (!pair) return byHand;
  /** @param {string} type @param {number} cell @param {number} mix */
  const add = (type, cell, mix) => { const slot = inserts.findIndex(x => !x || x.type === 'OFF'); inserts[slot < 0 ? inserts.length : slot] = { ...M.insert({ type, cell }), mix }; };
  if (!verb) { add('VERBLAB', pair.from, 28); joins.push({ from: -1, to: pair.from, kind: 'all', level: 100, split: 50 }); }
  if (!delay) add('DELAYLAB', pair.to, 22);
  joins.push({ ...pair, kind: 'all', level: 100, split: 50 });
  if (M.gridError({ inserts, joins })) return byHand;
  const { why } = gridEdit(c, { g: -1, data: { inserts, joins } }, 'load');
  return why ? { why } : { data: { inserts, joins } };
}
C.defs('mix', [
  { id:'mix.space', args:{}, writes:['mix'], label:'REVERB AND DELAY ON THE MIX', short:'SPACE', icon:'fx:VERBLAB', words:['reverb','delay','finish','master'],
    tip:'Put Verb Lab and then Delay Lab at the end of the final mix. The effects that are there stay where they are',
    when:c=>!spaceOf(c).why, whyNot:c=>spaceOf(c).why || '', gen:()=>({}), on:c=>!!spaceOf(c).there,
    run:c=>{ const { data } = spaceOf(c); return data ? gridEdit(c, { g:-1, data }, 'load').ops : []; } },
  { id:'grid.put', ...gridCommand('put'), label:'PLACE AN EFFECT',
    writes:['tracks','buses','mix','micro'],
    words:['add','effect','place','insert'],
    args:{...ownerArgs,cell:'int',type:'str',prog:'int|obj?'},
    next: (c, a) => {
      if (a.g === -1 && a.type === 'VERBLAB' && a.cell % 5 !== 4) return [{ command: 'grid.put', args: { g: -1, cell: (a.cell ?? 0) + 1, type: 'DELAYLAB' }, why: 'Chain Delaylab after Verblab on Final Mix' }];
      const slot = A.insList(c.s, a).findIndex(x => x?.cell === a.cell && x.type === a.type);
      if (slot < 0) return [];
      return [{ command: 'insert.mix', args: { ...insertOwner(c, a), slot, value: 40 }, why: 'Adjust the wet and dry mix of the new effect' }];
    },
    gen:(c,r)=>{ const t=tg(c,r), used=new Set(M.gridOf(c.s.tracks[t]).inserts.filter(x=>x.type!=='OFF').map(x=>x.cell)), free=Array.from({length:15},(_,k)=>k).filter(k=>!used.has(k)); return free.length?{t,cell:free[rnd(r,free.length)],type:D.INSERTS[1+rnd(r,D.INSERTS.length-1)]}:null; },
    tip:'Place an effect in cell 0 to 14. Five cells make a row. The effect on its left feeds it.' },
  { id:'grid.move', ...gridCommand('move'), writes:['tracks','buses','mix','automation'], label:'MOVE AN EFFECT',
    args:{...ownerArgs,slot:'int',cell:'int'},
    gen:(c,r)=>{ const x=withSlot(c,r); if (!x) return null; const cur=M.gridOf(c.s.tracks[x.t]).inserts[x.slot]?.cell??x.slot, cells=Array.from({length:15},(_,k)=>k).filter(k=>k!==cur); return {t:x.t,slot:x.slot,cell:cells[rnd(r,cells.length)]}; },
    tip:'Move an effect or swap two effects. Lanes follow the effects and any joins that still touch.' },
  { id:'grid.join', ...gridCommand('join'), writes:['tracks','buses','mix','automation'], label:'JOIN TWO EFFECTS',
    words:['route','wire','split','parallel','series','dry'],
    args:{...ownerArgs,from:'int',to:'int',kind:'str',level:'num?',split:'num?',
      levels:'list?',splits:'list?',rate:'num?',levelDepth:'num?',splitDepth:'num?'},
    gen:(c,r)=>{ const x=withSlot(c,r); if (!x) return null; const cell=M.gridOf(c.s.tracks[x.t]).inserts[x.slot]?.cell??x.slot; return {t:x.t,from:-1,to:cell,kind:'all',level:rnd(r,101)}; },
    tip: 'Join touching cells of the grid: -1 is the strip itself. Give what goes across (all, lows, highs, loud, quiet), its level and its split, in steps or as a wave. NOTHING closes an input' },
  { id:'grid.load', ...gridCommand('load'), label:'LOAD A GRID',
    args:{...ownerArgs,data:'str|obj?',name:'str?',text:'str?'}, examples:[{say:'load my grid Wide hall',args:{name:'Wide hall'}}], gen:(c,r)=>({
      t:tg(c,r), data:M.gridOf(null,[newInsert(c.s,'FILTERLAB')])
    }), tip:'Replace the effects and joins on one strip with a grid: one you saved (name), one from a file (text), or the grid itself (data).' },
  { id:'insert.send', ...gridCommand('send'), label:'LAB SEND',
    words:['pattern','steps','trigger','hold','freeze','send'],
    args:{...ownerArgs,slot:'int',send:'int?',threshold:'num?',hears:'int?',
      pattern:'int?',length:'int?',sendSteps:'list?'},
    gen: (c, r) => {
      const list = c.s.tracks.flatMap((tr, t) => A.inserts(tr).flatMap((x, slot) =>
        x && ['DELAYLAB', 'VERBLAB'].includes(x.type) ? [{ t, slot }] : []));
      const q = list[rnd(r, list.length)];
      return q ? { ...q, send: rnd(r, 4) } : null;
    },
    tip:'Send to the echo or room. Choose 0 for always, 1 for loud notes, 2 for triggers or 3 for hold. Use sendSteps to play up to 16 choices.' },
  { id: 'insert.add', args: { t: 'int?', type: 'str', slot: 'int?', pad: 'int?', g: 'int?', loss: 'int?' }, whyNot: (c, a) => M.LABS[a.type] && !labFits(c.s, { type: a.type }) ? labWhy() : a.type && !D.INSERTS.includes(a.type) ? 'No insert called ' + a.type : !A.insOwner(c, a) ? 'Say which track: track=2' : placeFor(c, a) >= 0 ? 'There is an insert in that place' : gridFull(c, a) ? GRID_FULL : 'That place is too far after the last insert', label: 'ADD AN INSERT', icon: 'plus',
    when: (c, a) => (a.type !== 'LOOPLAB' || trackOnly(a)) && A.insOwner(c, a) && (!a.type || (D.INSERTS.includes(a.type) && a.type !== 'OFF')) && placeFor(c, a) >= 0 && isEmpty(A.insList(c.s, a)[placeFor(c, a)]) && labFits(c.s, { type: a.type }), tip: 'Add an insert, in the first empty place or the one named (slot). g: -1 is the master',
    next: (c, a) => {
      const slot = U.mix.slot;
      return [{ command: 'insert.mix', args: { ...insertOwner(c, a), slot, value: 45 }, why: 'Adjust the Lab Main Mix wet/dry balance' }];
    },
    gen: (c, r) => ({ t: tg(c, r), type: D.INSERTS[1 + rnd(r, D.INSERTS.length - 1)] }),
    run: (c, a) => { const n = placeFor(c, a), first = !A.insList(c.s, a).length; if (trackOnly(a)) { A.selectTrack(a.t); U.mix.sel = null; } U.mix.slot = n;
      const ops = putInsert(c, a, n, newInsert(c.s, a.type || 'BEATLAB'));
      // a loop's insert works on each copy: a loop on Freeze makes none, so the first one turns Recopy on (one undo step)
      if (a.loss != null && first && !(c.s.loss?.[a.loss]?.copy)) { Host.say('Recopy is on so each pass runs through the insert.'); return ops.concat(O.set(['loss', a.loss, 'copy'], 2)); }
      return ops; } },
  // an effect written in SPL, or a rack that listens, as an insert: one of the song's own (its number), or one brought in
  { id: 'insert.program', args: { prog: 'int|obj', t: 'int?', slot: 'int?', p: 'list?', g: 'int?', loss: 'int?' }, writes: ['micro', 'tracks', 'buses', 'loss'], label: (c, a) => 'INSERT ' + String((bringProg(c.s, a.prog ?? -1).prog || {}).name || 'A PROGRAM'), short: 'PROGRAM', icon: 'fx:USER',
    when: (c, a) => A.insOwner(c, a) && a.prog != null && playsAsInsert(bringProg(c.s, a.prog).prog) && bringProg(c.s, a.prog).at >= 0 && placeFor(c, a) >= 0,
    whyNot: (c, a) => !A.insOwner(c, a) ? 'Say which track: t=2' : !playsAsInsert(bringProg(c.s, a.prog ?? -1).prog) ? 'Choose a working music effect' : placeFor(c, a) < 0 ? (gridFull(c, a) ? GRID_FULL : 'That place is too far after the last insert') : 'This song has 64 programs of its own already',
    tip: 'Play a track through an effect written in SPL. It goes in the first empty place, or the one named (slot)',
    needs: c => firstEffect(c.s) >= 0 ? null : ['design.new', { factory: 0 }], gen: (c, r) => { const n = firstEffect(c.s), t = tg(c, r); return n < 0 ? null : { t, prog: n, slot: rnd(r, 3) }; },
    run: (c, a) => { const { at, prog, isNew } = bringProg(c.s, a.prog), n = placeFor(c, a), whole = a.p && a.p.length === (prog.knobs || []).length ? a.p : undefined;
      if (trackOnly(a)) { A.selectTrack(a.t); U.mix.sel = null; } U.mix.slot = n;
      const p = /** @type {number[]} */ ((whole || prog.defaults || []).slice()); while (p.length < 4) p.push(50); // (four always)
      const x = prog.tool === 'VOICE' ? HS().effectOf(isNew ? Object.assign({}, c.s, { micro: (c.s.micro || []).concat([prog]) }) : c.s, at) : A.userInsert(c.s, at, p);
      return /** @type {Op[]} */ (isNew ? [O.set(['micro'], (c.s.micro || []).concat([prog]))] : []).concat(putInsert(c, a, n, x)); } },
  // the usual pump, in one press: the sound dips when another one hits (ui/spl/effects/dynamics/pump.spl)
  { id: 'insert.makeRoom', args: { t: 'int?', key: 'int?', keyPad: 'int?' }, writes: ['tracks'],
    label: 'MAKE ROOM FOR A SOUND', short: 'MAKE ROOM', icon: 'fx:LIMITLAB',
    when: (c, b) => {
      const a = roomKey(c, b);
      return !!T(c, a) && a.key !== (a.t ?? c.t) && !!c.s.tracks[a.key] && placeFor(c, a) >= 0;
    },
    whyNot: (c, b) => {
      const a = roomKey(c, b);
      if (!T(c, a)) return 'Say which track: t=2';
      if (a.key == null) return 'No drum track has a kick. Say which track to make room for: key=0';
      if (!c.s.tracks[a.key] || a.key === (a.t ?? c.t)) return 'Choose another track to make room for';
      return gridFull(c, a) ? GRID_FULL : 'That place is too far after the last insert';
    },
    tip: 'Duck this track with Limitlab when another track or drum hits. The kick is the default.',
    words: ['duck', 'sidechain', 'pump', 'under the kick'],
    examples: [{ say: 'duck the bass under the kick', args: { t: 1 } }, { say: 'the pad makes room for the voice', args: { t: 3, key: 6 } }],
    gen: (c, r) => { const n = c.s.tracks.length, t = tg(c, r); return n < 2 ? null : { t, key: (t + 1 + rnd(r, n - 1)) % n }; },
    run: (c, b) => {
      const a = roomKey(c, b), n = placeFor(c, a), t = a.t ?? c.t;
      A.selectTrack(t); U.mix.slot = n;
      const x = M.insert({ type: 'LIMITLAB', key: a.key, keyPad: a.keyPad ?? -1, mix: 65 });
      Object.assign(x.p, {0: 53, 1: 46, 2: 2, 3: 9, 9: 71});
      return putInsert(c, { ...a, t }, n, x);
    } },
  // a voice's words, clear of the band: what a song written here has from the start
  { id: 'mix.voiceRoom', args: {}, writes: ['tracks.*.inserts', 'tracks.*.joins', 'tracks.*.insert', 'tracks.*.eq', 'tracks.*.level'], label: 'MAKE ROOM FOR THE VOICE', short: 'VOICE ROOM', icon: 'fx:FREQLAB',
    when: c => A.voiceRoomOps(c.s, M.status?.mix?.role).length > 0, whyNot: c => A.leadVoice(c.s) < 0 ? 'Nobody sings words in this song' : 'There is room for the voice already', gen: () => ({}),
    tip: 'Turn the band down a little where the words are, only while the voice sings', run: c => A.voiceRoomOps(c.s, M.status?.mix?.role) },
  { id: 'mix.aging', args: { id: 'str', t: 'int?' }, writes: ['tracks.*.inserts', 'tracks.*.joins', 'tracks.*.insert', 'buses'], label: (c, a) => 'AGING: ' + String(a.id || '').toUpperCase(), short: 'AGING', noIcon: 'its name', when: (c, a) => !!agingOf(a) && (a.t == null || (!!T(c, a) && agingFit(c, a).length > 0 && A.inserts(T(c, a)).filter(x => !isEmpty(x)).length + agingFit(c, a).length <= MAX_GRID)),
    whyNot: (c, a) => !agingOf(a) ? 'Aging is one of ' + A.AGING.map(x => x.id).join(', ') : !T(c, a) ? 'No such track' : A.inserts(T(c, a)).filter(x => !isEmpty(x)).length + agingFit(c, a).length > MAX_GRID ? GRID_FULL : 'Choose a track', tip: 'Play a track (t) through old gear, as inserts in its empty places. With no track, its room or its tape echo is added as a bus',
    gen: (c, r) => ({ id: A.AGING[rnd(r, A.AGING.length)].id, ...(r() < 0.8 ? { t: tg(c, r) } : {}) }),
    run: (c, a) => a.t == null ? [O.set(['buses'], (c.s.buses || []).concat([A.busWith(c.s, { type: a.id === 'room' ? 'VERBLAB' : 'DELAYLAB' })]))]
      : A.insOps(c.s, { t: a.t }, l => { for (const u of agingFit(c, a)) { const i = A.insertFree(l), x = M.insert(O.clone(u)); if (i < l.length) l[i] = x; else l.push(x); } return l; }) },
  { id: 'insert.remove', args: { slot: 'int?', t: 'int?', keep: 'bool?', pad: 'int?', g: 'int?', loss: 'int?' }, label: 'REMOVE THE INSERT', icon: 'trash', keys: ['delete', 'backspace'], keyArgs: () => Object.assign({ slot: U.mix.slot }, A.deskSel()), when: (c, a) => !!ins(c, a),
    whyNot: (c, a) => !A.insOwner(c, a) ? 'Choose a track, bus, master (-1), drum pad, or loop' : 'No insert in that slot',
    tip: () => words('insert-remove-tip'), gen: withSlot,
    run: (c, a) => { U.mix.slot = Math.max(0, a.slot - 1);
      if (!trackOnly(a)) return A.insOps(c.s, a, l => l.filter((_, i) => i !== a.slot)).concat(followed(c.s, a, i => (i === a.slot ? -1 : i > a.slot ? i - 1 : i)));
      const r = remapRefs(c.s, a.t, n => n === a.slot + 1 ? 0 : n > a.slot + 1 && !a.keep ? n - 1 : n); const msg = saidGone(r.gone); if (msg) Host.say('Removed ' + /** @type {Insert} */ (ins(c, a)).type + ' (' + msg + ')');
      return (a.keep ? putInsert(c, a, a.slot, M.insert({ type: 'OFF' })) : A.insertOps(a.t, l => l.filter((_, i) => i !== a.slot))).concat(r.ops); } },
  { id: 'insert.reset', args: { slot: 'int?', t: 'int?', pad: 'int?', g: 'int?', loss: 'int?' }, writes: ['tracks', 'buses', 'mix', 'loss'], label: () => words('insert-reset-label'), short: () => words('insert-reset-short'), icon: 'init',
    words: ['default', 'init', 'clear', 'reset'],
    when: (c, a) => { const x = ins(c, a); if (!x) return false; const def = M.LABS[x.type] ? M.insert({ type: x.type }) : null; return !def || labFits(c.s, def, def.p, x.on, x); },
    whyNot: (c, a) => !A.insOwner(c, a) ? 'Choose a track, bus, master (-1), drum pad, or loop' : ins(c, a) ? labWhy() : 'No insert in that slot',
    tip: () => words('insert-reset-tip'), gen: withSlot,
    run: (c, a) => editSlot(a, x => {
      const fresh = x.type === 'USER' && x.prog != null ? A.userInsert(c.s, x.prog) : M.insert({ type: x.type });
      const out = Object.assign({}, fresh, { on: x.on });
      if (x.cell != null) out.cell = x.cell;
      if (x.rack != null) out.rack = x.rack;
      if (x.ext != null) out.ext = x.ext;
      if (A.hasKey(x) && x.key != null) Object.assign(out, { key: x.key, keyPad: x.keyPad, keyHp: x.keyHp });
      return out;
    }) },
  { id: 'insert.copy', args: { slot: 'int?', t: 'int?', to: 'int?', toT: 'int?', pad: 'int?', g: 'int?' }, label: 'COPY THE INSERT', icon: 'dup',
    when: (c, a) => {
      const x = ins(c, a);
      if (!x || !labFits(c.s, x, x.p, x.on, null)) return false;
      if (!trackOnly(a)) return a.toT == null && A.insList(c.s, a).length < MAX_GRID;
      const to = a.toT != null ? a.toT : a.t;
      return !!c.s.tracks[to] && A.inserts(c.s.tracks[to]).length < MAX_GRID;
    },
    whyNot: (c, a) => {
      const x = ins(c, a);
      if (!x) return 'No insert in that slot';
      if (!trackOnly(a)) return a.toT != null ? words('insert-copy-strip') : A.insList(c.s, a).length >= MAX_GRID ? GRID_FULL : labWhy();
      const to = a.toT != null ? a.toT : a.t;
      return !c.s.tracks[to] ? 'Choose a track to copy to' : A.inserts(c.s.tracks[to]).length >= MAX_GRID ? GRID_FULL : labWhy();
    },
    tip: (c, a) => !trackOnly(a) ? words('insert-duplicate-strip') : words('insert-copy-to', { track: (c.s.tracks[a.toT != null ? a.toT : a.t] || c.tr).name }),
    gen: (c, r) => { const x = withSlot(c, r); if (!x) return null; const ts = c.s.tracks.map((t, i) => i).filter(i => A.inserts(c.s.tracks[i]).length < 6); return ts.length ? Object.assign(x, { toT: ts[rnd(r, ts.length)] }) : null; }, run: (c, a) => moveInsert(c, a, true) },
  { id: 'insert.move', args: { slot: 'int?', t: 'int?', to: 'int?', toT: 'int?', pad: 'int?', g: 'int?' }, label: 'MOVE THE INSERT', icon: 'hand',
    when: (c, a) => { if (!trackOnly(a)) return !!ins(c, a) && a.to >= 0 && a.to < A.insList(c.s, a).length && a.to !== a.slot; if (!ins(c, a)) return false; const to = a.toT != null ? a.toT : a.t; if (!c.s.tracks[to]) return false; return to === a.t ? a.to >= 0 && a.to < A.inserts(T(c, a)).length && a.to !== a.slot : A.inserts(c.s.tracks[to]).length < MAX_GRID; },
    whyNot: (c, a) => { const to = a.toT != null ? a.toT : a.t; return trackOnly(a) && !!ins(c, a) && to !== a.t && !!c.s.tracks[to] && A.inserts(c.s.tracks[to]).length >= MAX_GRID ? GRID_FULL : 'Choose another place for the insert'; },
    tip: (c, a) => (a.toT != null && a.toT !== a.t ? 'Move this insert to ' + (c.s.tracks[a.toT] || c.tr).name : 'Move this insert along the chain'),
    gen: (c, r) => { const x = withSlot(c, r); if (!x) return null; const n = A.inserts(c.s.tracks[x.t]).length; if (r() < 0.5 && n > 1) return Object.assign(x, { to: (x.slot + 1 + rnd(r, n - 1)) % n }); const ts = c.s.tracks.map((t, i) => i).filter(i => i !== x.t && A.inserts(c.s.tracks[i]).length < 6); return ts.length ? Object.assign(x, { toT: ts[rnd(r, ts.length)] }) : null; },
    run: (c, a) => moveInsert(c, a, false) },
  { id: 'insert.bypass', place: ['tracks.$t.inserts.$slot.on', 'buses.$g.inserts.$slot.on', 'tracks.$t.kit.$pad.strip.inserts.$slot.on', 'loss.$loss.inserts.$slot.on'], toggles: true, args: { slot: 'int?', t: 'int?', pad: 'int?', g: 'int?', loss: 'int?' }, label: 'BYPASS', icon: (c,a)=>ins(c,a)?.on===0?'mixBypass':'mixThrough', on: (c, a) => { const x = ins(c, a); return !!x && x.on !== 0; }, when: (c, a) => { const x = ins(c,a); return !!x && (x.on !== 0 || labFits(c.s, x, x.p, 1)); },
    words: ['power', 'mute', 'enable', 'disable', 'on', 'off', 'bypass'],
    whyNot: (c, a) => ins(c, a) ? labWhy() : /** @type {any} */ (window).S88L10n.t('macro-insert'),
    tip: (c,a)=>{ const x=ins(c,a); return (x?.on===0?'Switch on ':'Bypass ')+(x?.type || 'the insert'); }, gen: withSlot, run: (c, a) => editSlot(a, x => Object.assign(x, { on: x.on === 0 ? 1 : 0 })) },
  { id: 'insert.type', args: { slot: 'int?', t: 'int?', value: 'int|str', pad: 'int?', g: 'int?', loss: 'int?' }, label: 'INSERT TYPE', short: 'TYPE', noIcon: 'a choice',
    when: (c, a) => A.insOwner(c, a) && (a.value == null || (D.INSERTS.includes(typeName(a.value)) && labFits(c.s, { type: typeName(a.value) }, undefined, ins(c, a)?.on, ins(c, a)))) && (!!ins(c, a) || (a.value != null && typeName(a.value) !== 'OFF' && placeFor(c, a) >= 0)),
    whyNot: (c, a) => M.LABS[typeName(a.value)] && ins(c, a) ? labWhy() : a.value != null && !D.INSERTS.includes(typeName(a.value)) ? 'No insert called ' + a.value : gridFull(c, a) ? GRID_FULL : 'No such place for an insert', tip: 'The kind of insert in this place. One goes into an empty place too, and OFF empties it', get: (c, a) => Math.max(0, D.INSERTS.indexOf(/** @type {string} */ ((ins(c, a) || {}).type))), opts: () => D.INSERTS.slice(), gen: (c, r) => { const x = withSlot(c, r); return x ? Object.assign(x, { value: rnd(r, D.INSERTS.length) }) : null; },
    run: (c, a) => { const x = ins(c, a), type = typeName(a.value); return x && x.type === type ? [] : putInsert(c, a, placeFor(c, a), asType(c.s, x, type)); } },
  { id: 'insert.mix', place: ['tracks.$t.inserts.$slot.mix', 'buses.$g.inserts.$slot.mix', 'tracks.$t.kit.$pad.strip.inserts.$slot.mix', 'loss.$loss.inserts.$slot.mix'], args: { slot: 'int?', t: 'int?', value: 'int', pad: 'int?', g: 'int?', loss: 'int?' }, label: 'INSERT MIX', short: 'MIX', noIcon: 'a slider', when: (c, a) => !!ins(c, a),
    needs: (c, a) => a && !ins(c, a) && A.insOwner(c, a) ? ['insert.add', { ...insertOwner(c, a), ...(a.slot != null ? { slot: a.slot } : {}), type: 'VERBLAB' }] : null,
    whyNot: (c, a) => !A.insOwner(c, a) ? 'Choose a track, bus, master (-1), drum pad, or loop' : 'No insert in that slot',
    words: ['wet', 'dry', 'blend', 'amount', 'parallel', 'mix'],
    tip: 'Blend the original sound with the effect (0 dry, 100 wet)', get: (c,a) => ins(c,a)?.mix ?? 100, gen: (c, r) => { const x = withSlot(c, r); return x ? Object.assign(x, { value: rnd(r, 101) }) : null; }, run: (c, a) => editSlot(a, x => Object.assign(x, { mix: clamp(a.value, 0, 100) })) },
  { id: 'insert.lab', args: { t: 'int?', slot: 'int', pad: 'int?', g: 'int?', loss: 'int?', type: 'str', p: 'list', mix: 'num?', on: 'bool?', labClock: 'list?', rows: 'list?', ir: 'str?', recall: 'int?' },
    label: () => /** @type {any} */ (window).S88L10n.t('labs-preset'), icon: 'save', tip: () => /** @type {any} */ (window).S88L10n.t('labs-recall'), writes: ['tracks', 'buses', 'mix', 'loss'],
    when: (c, a) => {
      const x = ins(c, a), spec = x && M.LABS[x.type];
      if (x?.type==='LOOPLAB') {
        const params=D.insertParams(x,c.s);
        return a.type===x.type && trackOnly(a) && !a.rows && !a.labClock && a.ir==null &&
          Array.isArray(a.p) && a.p.length===params.length && params.every((q,k)=>{
            const v=a.p[k];
            return Number.isFinite(v) && v>=(q.min??0) && v<=(q.max??100) && (!q.list || Number.isInteger(v));
          });
      }
      if(a.rows && (x?.type!=='BEATLAB' || a.rows.length>8 ||
        !a.rows.every((/** @type {unknown} */ r)=>typeof r==='string' && r.length<=480))) return false;
      if(a.ir!=null && (x?.type!=='VERBLAB' || a.ir.length>64)) return false;
      if(a.labClock && (a.labClock.length!==4 || !a.labClock.every((/** @type {number} */ v)=>Number.isInteger(v) && v>=0 && v<16384 && (v&7)<=4 && ((v>>3)&7)<=4))) return false;
      return !!spec && a.type === x.type && Array.isArray(a.p) && a.p.length === spec.fields.length &&
        a.p.every((/** @type {number} */ v) => Number.isFinite(v) && v >= 0 && v <= 100) && labFits(c.s, x, a.p, a.on == null ? undefined : +a.on);
    },
    whyNot: labWhy,
    gen: (c, r) => {
      const list = c.s.tracks.flatMap((tr, t) => A.inserts(tr).flatMap((x, slot) =>
        x && M.LABS[x.type] ? [{ t, slot, x }] : []));
      const q = list[rnd(r, list.length)];
      if (!q) return null;
      return { t: q.t, slot: q.slot, type: q.x.type, p: q.x.p.slice(), mix: rnd(r, 101) };
    },
    run: (c, a) => editSlot(a, x => ({ ...x, p: a.p.slice(),
      ...(a.rows ? {rows:a.rows.slice()} : {}),
      ...(a.ir!=null ? {ir:a.ir} : {}),
      ...(a.labClock ? {labClock:a.labClock.slice()} : {}),
      ...(a.recall!==0 ? {labRecall:((x.labRecall||0)+1)&0x7fffffff} : {}),
      mix: clamp(a.mix ?? x.mix, 0, 100), on: a.on == null ? x.on : +a.on })) },
  // (what a comparison of two versions keeps: all that differs, in one step)
  { id: 'insert.settings', args: { slot: 'int?', t: 'int?', pad: 'int?', g: 'int?', loss: 'int?', set: 'obj' }, label: 'SETTINGS OF THE INSERT', noIcon: 'a script', writes: ['tracks', 'buses', 'mix', 'loss'], tip: 'Several things of an insert in one step: ' + INS_SET.join(', '),
    examples: [{ say: 'The first insert of track 2 half wet, its first setting low', args: { t: 1, slot: 0, set: { p: [10], mix: 50 } } }], when: (c, a) => !insSetNo(c, a), whyNot: insSetNo, gen: (c, r) => { const x = withSlot(c, r); return x ? Object.assign(x, { set: { mix: rnd(r, 101) } }) : null; },
    run: (c, a) => editSlot(a, x => ({ ...x, ...O.clone(a.set), ...(a.set.p && { p: /** @type {number[]} */ (x.p).map((v, k) => a.set.p[k] ?? v).concat(a.set.p.slice(x.p.length)) }) })) },
  { id: 'insert.compare', outside: 'the two are heard, by turns', args: { a: 'obj?', b: 'obj?', side: 'str?', slot: 'int?', t: 'int?', pad: 'int?', g: 'int?', loss: 'int?', whole: 'bool?' }, writes: [], goes: true, label: () => msg('fxface-compare'), noIcon: 'two buttons, A and B',
    tip: 'Hear two versions of an effect in turn while the song plays, as loud as each other. With a side alone it goes to the other one, and none ends it. The song is not changed',
    examples: [{ say: 'compare this delay with half of it', args: { t: 0, slot: 0, a: { p: [50, 50, 50, 50], mix: 100 }, b: { p: [50, 50, 50, 50], mix: 50 }, side: 'a' } }, { say: 'now the other one', args: { side: 'b' } }],
    when: (c, a) => !compareNo(c, a), whyNot: compareNo, gen: () => ({ side: 'none' }),
    run: (c, a) => {
      if (a.side === 'none') { compared.at = null; tell(''); Host.compare(null); return true; }
      const on = a.side === 'b' ? 1 : 0;
      if (!a.a) return Host.compare({ on });
      try {
        const songs = [a.a, a.b].map(v => M.songForEngine(O.applyAll(c.s, A.versionOps(c.s, a, v))));
        if (!compared.at) { const bar = Math.max(0, Math.floor((M.heardSteps?.() || 0) / 16)), map = M.tempoMap?.(c.s); compared.at = { bar, secs: map ? map.at(16 * (bar + 2)) - map.at(16 * bar) : 480 / c.s.bpm }; }
        return Host.compare({ songs, ...compared.at, on }, (id, args) => { if (compared.at) tell(msg(id, args)); });
      } catch (e) { Host.say(String(e instanceof Error && e.message || e)); return false; }
    } },
  { id: 'insert.param',
    whyNot: (c, a) => M.LABS[ins(c, a)?.type || ''] ? labWhy() : /** @type {any} */ (window).S88L10n.t(ins(c, a) ? 'macro-setting' : 'macro-insert'),
    place: ['tracks.$t.inserts.$slot.p.$k', 'buses.$g.inserts.$slot.p.$k', 'tracks.$t.kit.$pad.strip.inserts.$slot.p.$k', 'loss.$loss.inserts.$slot.p.$k'], args: { k: 'int', slot: 'int?', t: 'int?', value: 'num', pad: 'int?', g: 'int?', loss: 'int?' }, label: 'INSERT SETTING', noIcon: 'a slider', when: (c, a) => {
      const x = ins(c, a);
      return !!x && a.k >= 0 && a.k < Math.max(4, D.insertParams(x, c.s).length)
        && (!M.LABS[x.type] || a.value == null || labFits(c.s, x, Object.assign(x.p.slice(), { [a.k]: a.value })));
    }, tip: (c, a) => { const x = ins(c, a); const q = x && D.insertParams(x, c.s)[a.k]; return x && q ? (q.help ? D.sentence(q.help) : x.type + ' ' + q.label) : 'Insert setting'; },
    get: (c, a) => { const x = ins(c, a), q = x && D.insertParams(x, c.s)[a.k]; return x && x.p && x.p[a.k] != null ? x.p[a.k] : q && q.def != null ? q.def : 0; },
    opts: /** @type {CommandSpec['opts']} */ ((c, a) => { const x = ins(c, a), q = x && D.insertParams(x, c.s)[a.k]; return q && q.list ? q.list.slice() : null; }),
    gen: (c, r) => { const x = withSlot(c, r); if (!x) return null; const q = D.insertParams(A.inserts(c.s.tracks[x.t])[x.slot], c.s); return q.length ? Object.assign(x, { k: rnd(r, q.length), value: rnd(r, 101) }) : null; },
    run: (c, a) => editSlot(a, x => { const qs = D.insertParams(x, c.s), q = qs[a.k] || {}, p = (x.p || []).slice(); if (a.k >= 4) while (p.length < a.k) p.push(p.length >= 4 && qs[p.length] && qs[p.length].def != null ? qs[p.length].def : 50); /* (P5..P16: those before it at where they start) */ p[a.k] = clamp(a.value, q.min != null ? q.min : 0, q.max != null ? q.max : 100); return Object.assign(x, { p }); }) },
  // USER (section 49): which of the song's designs it plays (song.micro), and its knobs named by it
  { id: 'insert.prog', args: { slot: 'int?', t: 'int?', value: 'int', pad: 'int?', g: 'int?', loss: 'int?' }, label: 'EFFECT DESIGN', short: 'DESIGN', noIcon: 'a choice',
    when: (c, a) => {
      if (ins(c, a)?.type !== 'USER') return false;
      const p = c.s.micro?.[a.value];
      return a.value == null || a.value === -1 || (isEffect(p) && !p?.error);
    },
    whyNot: () => 'Choose a working music effect for a USER insert',
    tip: 'Choose an effect from this song. Switching loads its starting settings.',
    get: (c, a) => {
      const i = ins(c, a)?.prog ?? -1, p = c.s.micro?.[i];
      return isEffect(p) && !p?.error ? i : -1;
    },
    opts: c => [{ value: -1, label: 'DRY', tip: 'Pass the sound through without an effect' }, ...effects(c.s)],
    needs: c => {
      if (c.s.tracks.some(tr => A.inserts(tr).some(x => x.type === 'USER'))) return null;
      const t = c.s.tracks.findIndex((tr, t) => A.insOwner(c, {t}));
      return firstEffect(c.s) >= 0 ? ['insert.add', { t, type: 'USER' }] : ['design.new', { factory: 0 }];
    },
    gen: (c, r) => {
      /** @type {{t:number, slot:number}[]} */ const at = [];
      c.s.tracks.forEach((tr, t) => A.inserts(tr).forEach((x, slot) => { if (x.type === 'USER') at.push({ t, slot }); }));
      const choices = effects(c.s).filter(p => !p.disabled);
      return at.length ? { ...at[rnd(r, at.length)], value: choices.length ? choices[rnd(r, choices.length)].value : -1 } : null;
    },
    run: (c, a) => {
      if (ins(c, a)?.prog === a.value) return;
      const { prog, p } = A.userInsert(c.s, a.value);
      return editSlot(a, x => ({ ...x, prog, p }));
    } },
  { id: 'insert.row', place: ['tracks.$t.inserts.$slot.rows.$k', 'buses.$g.inserts.$slot.rows.$k', 'tracks.$t.kit.$pad.strip.inserts.$slot.rows.$k', 'loss.$loss.inserts.$slot.rows.$k'], args: { k: 'int', slot: 'int?', t: 'int?', value: 'str', pad: 'int?', g: 'int?', loss: 'int?' }, label: 'LANE OF STEPS', short: 'STEPS', noIcon: 'its steps are drawn',
    when: (c, a) => ins(c, a)?.type === 'BEATLAB' && a.k >= 0 && a.k < 7, whyNot: () => 'Choose a BEATLAB insert and lane 0 to 6',
    tip: 'The steps of one lane: a number, or . for a rest; ?60 by chance, _ tied to the next, / gliding to it', get: (c, a) => M.rowsOf(ins(c, a))[a.k | 0],
    needs: c => c.s.tracks.some(tr => A.inserts(tr).some(x => x.type === 'BEATLAB')) ? null : ['insert.add', { type: 'BEATLAB' }],
    gen: (c, r) => { const at = /** @type {{ t: number, slot: number }[]} */ ([]); c.s.tracks.forEach((tr, t) => A.inserts(tr).forEach((x, slot) => { if (x.type === 'BEATLAB') at.push({ t, slot }); })); return at.length ? Object.assign(at[rnd(r, at.length)], { k: rnd(r, 7), value: Array.from({ length: 8 }, () => (rnd(r, 2) ? '.' : String(rnd(r, 25)))).join(' ') }) : null; },
    run: (c, a) => editSlot(a, x => { const rows = M.rowsOf(x); rows[a.k | 0] = M.writeRow(M.readRow(a.value, a.k | 0)); return Object.assign(x, { rows }); }) },
  { id: 'track.send', args: { k: 'int', t: 'int' }, label: 'SEND', noIcon: 'a bar', tip: (c, a) => (T(c, a) || c.tr).name + ' to ' + A.busName(c.s, a.k), when: (c, a) => !!T(c, a) && !!(c.s.buses || [])[a.k], whyNot: (c, a) => T(c, a) ? 'No such bus' : 'No such track',
    value: { path: (c, a) => ['tracks', a.t, 'sends', a.k] }, needs: c => (c.s.buses || []).length ? null : ['bus.add', { type: 'VERBLAB' }], gen: (c, r) => (c.s.buses || []).length ? { t: tg(c, r), k: rnd(r, (c.s.buses || []).length), value: rnd(r, 101) } : null },
  { id: 'track.pan', whyNot: c => 'The song has tracks 1 to ' + c.s.tracks.length, args: { t: 'int' }, label: 'PAN', noIcon: 'a bar', tip: (c, a) => (T(c, a) || c.tr).name + ' pan', when: (c, a) => !!T(c, a), value: { path: (c, a) => ['tracks', a.t, 'pan'], fmt: C.fmt.pan }, gen: (c, r) => ({ t: tg(c, r), value: rnd(r, 201) - 100 }) },
  // the strip EQ by band (14.1): the shelves' gains and corners, the mid's gain, frequency and width, each 0..127 (64 flat
  // for a gain), to a tenth, as the mixer's own suggestions leave them; the knobs on screen use the parameter names (EQ LOW ...)
  { id: 'track.eq', whyNot: (c, a) => c.s.tracks[a.t ?? c.t] ? 'The bands are ' + STRIP_EQ.map(b => b[0]).join(', ') : 'The song has tracks 1 to ' + c.s.tracks.length, place: 'tracks.$t.eq.$band', args: { band: 'str', t: 'int', value: 'num' }, label: 'STRIP EQ', noIcon: 'a bar', when: (c, a) => !!T(c, a) && STRIP_EQ.some(b => b[0] === a.band),
    tip: (c, a) => (T(c, a) || c.tr).name + ' ' + ((STRIP_EQ.find(b => b[0] === a.band) || [])[1] || 'EQ'),
    get: (c, a) => Object.assign({}, A.EQ_DEF || M.EQ_DEFAULTS(), M.EQ_MORE(), (T(c, a) || c.tr).eq || {})[a.band], gen: (c, r) => ({ t: tg(c, r), band: STRIP_EQ[rnd(r, STRIP_EQ.length)][0], value: rnd(r, 128) }),
    run: (c, a) => { const tr = T(c, a), v = clamp(Math.round((+a.value || 0) * 10) / 10, 0, 127); if (tr.eq && tr.eq[a.band] === v) return [];
      return tr.eq ? [O.set(['tracks', a.t, 'eq', a.band], v)] : [O.set(['tracks', a.t, 'eq'], Object.assign({}, A.EQ_DEF || M.EQ_DEFAULTS(), { [a.band]: v }))]; } },
  // the strip EQ's LOW CUT (14.1): a 12 dB high-pass before the shelves, 0 off (a strip with no EQ yet gets a flat one)
  { id: 'track.eqCut', whyNot: c => 'The song has tracks 1 to ' + c.s.tracks.length, place: 'tracks.$t.eq.cut', args: { t: 'int', value: 'int' }, label: 'LOW CUT', short: 'CUT', noIcon: 'a bar', when: (c, a) => !!T(c, a), tip: (c, a) => { const v = cutOf(T(c, a) || c.tr); return (T(c, a) || c.tr).name + ' low cut: ' + (v > 0 ? Math.round(M.eqCutHz(v)) + ' Hz' : 'off'); },
    get: (c, a) => cutOf(T(c, a) || c.tr), gen: (c, r) => ({ t: tg(c, r), value: rnd(r, 128) }),
    run: (c, a) => { const tr = T(c, a), v = clamp(Math.round((+a.value || 0) * 10) / 10, 0, 127); if (cutOf(tr) === v) return [];
      return tr.eq ? [O.set(['tracks', a.t, 'eq', 'cut'], v)] : [O.set(['tracks', a.t, 'eq'], Object.assign({}, A.EQ_DEF || M.EQ_DEFAULTS(), { cut: v }))]; } },
  { id: 'track.level', whyNot: c => 'The song has tracks 1 to ' + c.s.tracks.length, args: { t: 'int' }, label: 'LEVEL', noIcon: 'a bar', tip: (c, a) => (T(c, a) || c.tr).name + ' level, ' + C.fmt.db(/** @type {number} */ ((T(c, a) || c.tr).level)), when: (c, a) => !!T(c, a), value: { path: (c, a) => ['tracks', a.t, 'level'] }, gen: (c, r) => ({ t: tg(c, r), value: rnd(r, 101) }) },
  // MXA-88 (src/stellate88/Mix.h): a track's role; the master section (song.mix)
  { id: 'track.role', whyNot: c => 'The song has tracks 1 to ' + c.s.tracks.length, args: { t: 'int' }, label: 'ROLE', noIcon: 'a choice', when: (c, a) => !!T(c, a), tip: (c, a) => { const t = T(c, a) || c.tr, res = mixStat('role', a.t); return t.name + "'s role in the mix: " + (t.role || 'AUTO') + ((t.role || 'AUTO') === 'AUTO' && res ? ' (as ' + res + ')' : ''); },
    value: { path: (c, a) => ['tracks', a.t, 'role'], show: v => Math.max(0, ROLES().indexOf(v || 'AUTO')), unshow: i => ROLES()[i] || 'AUTO', choices: () => ROLES() }, gen: (c, r) => ({ t: tg(c, r), value: ROLES()[rnd(r, ROLES().length)] }) },
  ...MIXV.map(([k, label, short, tip, fmt]) => ({ id: 'mix.' + k, args: {}, label, short, noIcon: 'a slider', tip, value: { path: () => ['mix', k], fmt, prep: (/** @type {any} */ c) => c.s.mix ? [] : [O.set(['mix'], M.MIX_DEFAULTS())] }, gen: (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const n = /** @type {NumNode} */ (S.at(['mix', k])); return { value: n.min + rnd(r, n.max - n.min + 1) }; } })),
  ...MIXB.map(([k, label, icon, tip]) => ({ id: 'mix.' + k, args: {}, place: 'mix.' + k, toggles: true, label, short:label, icon, tip, on: (/** @type {CommandCtx} */ c) => mixOf(c.s)[k] !== 0, gen: () => ({}), run: (/** @type {CommandCtx} */ c) => A.mixOps(c.s, { [k]: mixOf(c.s)[k] !== 0 ? 0 : 1 }) })),
  { id: 'song.master', args: {}, label: 'MAIN', short: 'MAIN', noIcon: 'a number', tip: 'Main volume', value: { path: () => ['master'] }, gen: (c, r) => ({ value: rnd(r, 101) }) },
  { id: 'mix.flat', args: {}, label: 'FLAT MIX', short: 'FLAT MIX', icon: 'init', tip: 'Every level 80, centred, no sends', gen: () => ({}),
    run: c => c.s.tracks.flatMap((q, i) => [O.set(['tracks', i, 'level'], 80), O.set(['tracks', i, 'pan'], 0), O.set(['tracks', i, 'sends'], [])]) },
  { id: 'track.width', whyNot: c => 'The song has tracks 1 to ' + c.s.tracks.length, args: { t: 'int' }, label: 'WIDTH', short: 'WIDTH', noIcon: 'a bar', when: (c, a) => !!T(c, a), tip: (c, a) => (T(c, a) || c.tr).name + ' width: 0 mono, 100 as is, 200 wide (mono sum kept)',
    value: { path: (c, a) => ['tracks', a.t, 'width'], def: 100 }, gen: (c, r) => ({ t: tg(c, r), value: rnd(r, 201) }) },
  // a studio as a track's instrument (os/core/hosts.js), and any instrument's own knobs, by the names a lane has them under
  { id: 'track.studio', args: { t: 'int', id: 'str', preset: 'str?', state: 'obj?', name: 'str?' }, label: 'STUDIO AS THE INSTRUMENT', noIcon: 'a word', when: (c, a) => !!T(c, a) && !noStudio(a), tip: 'Give the track a studio as its instrument',
    whyNot: (c, a) => noStudio(a),
    gen: (c, r) => ({ t: tg(c, r), id: ['drone', 's85'][rnd(r, 2)] }), run: (c, a) => { const p = a.preset && HS().get(a.id).presets().find((/** @type {any} */ q) => q.name === a.preset); return HS().mountOps(c.s, a.t, a.id, p ? { state: p.state, name: p.name } : a.state ? { state: a.state } : {}).concat(a.name ? [O.set(['tracks', a.t, 'name'], a.name.slice(0, 24))] : []); } },
  { id: 'track.knob', args: { t: 'int', key: 'str', value: 'num' }, label: 'KNOB OF THE INSTRUMENT', noIcon: 'a bar', when: (c, a) => !!T(c, a) && !noKnob(c.s, a), tip: 'Set a knob of the instrument on the track',
    whyNot: (c, a) => noKnob(c.s, a),
    gen: (c, r) => ({ t: tg(c, r), key: 'level', value: rnd(r, 101) }), run: (c, a) => HS().setOps(c.s, a.t, a.key, +a.value).ops },
  { id: 'track.knobs', args: { t: 'int', set: 'obj' }, label: 'KNOBS OF THE INSTRUMENT', noIcon: 'a script', writes: ['tracks', 'micro', 'tables'], when: (c, a) => !!T(c, a) && !!a.set && Object.keys(a.set).every(key => !noKnob(c.s, { t: a.t, key })), tip: 'Set several knobs of the instrument on the track in one step',
    whyNot: (c, a) => T(c, a) ? Object.keys(a.set || {}).map(key => noKnob(c.s, { t: a.t, key })).find(Boolean) || 'No knobs were given' : 'No track',
    gen: (c, r) => ({ t: tg(c, r), set: { level: rnd(r, 101) } }), run: (c, a) => HS().setMany(c.s, a.t, a.set) },
]);

// ======================================================================= SMART MIX
// One click: the engine's smartMix(opts) -> {ops, report} (src/stellate88/SmartMix.h: each track's loudness estimated
// from the song's model and set against its role's place, the master gain for the target; ui/bridge.js says the shape)
// applied as one undo step, and what it did, track by track. An engine without the command (an old build): a stand-in
// here sets each track's level by its role (and says it is a stand-in).
/** @type {Record<string, number>} */
const ROLE_LEVEL = { DRUMS: 88, BASS: 80, LEAD: 78, VOICE: 82, PAD: 60, KEYS: 68, OTHER: 66 };
A.smartMixStub = song => {
  const roles = (M.status && M.status.mix && M.status.mix.role) || [];
  /** @type {Op[]} */
  const ops = [];
  /** @type {SmartRow[]} */
  const report = [];
  song.tracks.forEach((t, i) => {
    const role = (t.role && t.role !== 'AUTO' ? t.role : roles[i]) || (t.mode === 3 ? 'DRUMS' : t.mode === 1 ? 'BASS' : 'KEYS'), to = ROLE_LEVEL[role] || 70;
    if (Math.round(/** @type {number} */ (t.level)) !== to) ops.push(O.set(['tracks', i, 'level'], to));
    report.push({ t: i, role, before: Math.round(/** @type {number} */ (t.level)), after: to, lufs: null, dr: null });
  });
  return { ops, report, stub: true };
};
// the report as the panel shows it: a row a track {t, role, before, after, lufs, dr, why, eq, ins}, the master's line, and
// the EQ's notes (who owns the low end, the mix's build-up). eq and ins: what changed, [{what, text, why}] (kept: not)
/** @type {S88AppApi['smartReport']} */
const smartReport = rep => {
  if (Array.isArray(rep)) return { rows: rep, master: null, notes: null };
  /** @type {EngineSmartReport} */
  const r = rep || {};
  const n = (/** @type {number | null | undefined} */ v) => v == null || !isFinite(v) ? null : +v;
  const eqOf = (/** @type {EngineSmartTrack} */ q) => (q.eq || []).filter(x => !x.kept).map(x => ({ what: x.what, text: x.what === 'LOW CUT' ? 'CUT ' + x.to : x.what + ' ' + String(x.to || '').replace(' DB AT ', ' @ '), why: x.why }));
  const insOf = (/** @type {EngineSmartTrack} */ q) => (q.inserts || []).map(x => ({ what: x.type, text: (x.what === 'added' ? '+' : '') + (SHORT[x.type] || x.type), why: (x.what === 'added' ? 'Added ' : 'Set ') + x.type + ': ' + x.why }));
  return { rows: (r.tracks || []).map(q => ({ t: q.t, role: q.role, before: Math.round(n(q.levelBefore) ?? 0), after: Math.round(n(q.levelAfter) ?? 0), lufs: n(q.loudnessAfter ?? q.loudness), dr: n(q.dr), why: q.why, eq: eqOf(q), ins: insOf(q) })),
    master: r.master || null, notes: r.eq || null };
};
A.smartReport = smartReport;
// the genre SMART MIX mixes the song for: its BAND genre (a MORE LIKE's destination), as the band's profile says
A.smartProfile = song => {
  const band = L.band(), b = (song && song.band) || {}, g = (b.moreLike && b.moreLike.to) || b.genre;
  return g && band.smartProfile ? band.smartProfile(g) : undefined;
};
/** how the engine is to mix the song: its genre's loudness, places, EQ and dynamics (none: the engine's own) @param {Song} song */
A.smartOpts = song => {
  const band = L.band(), b = (song && song.band) || {}, g = (b.moreLike && b.moreLike.to) || b.genre, profile = A.smartProfile(song);
  const opts = g && band.smartMixOpts ? band.smartMixOpts(g) : profile ? { profile } : {};
  const target = A.reference?.target;
  return target == null ? opts : { ...opts, target };
};
/** the changes the engine gives, as the song can take them: a track with no EQ, or a song with no master settings, gets it whole @param {Song} s @param {unknown} ops @returns {Op[]} */
const goodOps = (s, ops) => {
  /** @type {Op[]} */ const out = []; /** @type {Map<string, any>} */ const made = new Map();
  for (const o of (Array.isArray(ops) ? ops : [])) {
    if (!o || !(o.op === 'set' || o.op === 'splice' || o.op === 'move') || !Array.isArray(o.path)) continue;
    const at = o.path[0] === 'mix' ? 1 : o.path[0] === 'tracks' && o.path[2] === 'eq' ? 3 : 0, path = o.path.slice(0, at), key = path.join('.');
    if (!at || o.op !== 'set' || (O.get(s, path) && o.path.length > at)) { out.push(o); continue; }
    if (!made.has(key)) { made.set(key, Object.assign({}, at === 1 ? M.MIX_DEFAULTS() : M.EQ_DEFAULTS(), O.get(s, path) || {})); out.push(O.set(path, made.get(key))); }
    if (o.path.length === at) {
      const target = made.get(key), savedIns = target.inserts, savedJoins = target.joins;
      Object.assign(target, o.value);
      if (at === 1 && savedIns?.length && !o.value?.inserts?.length) target.inserts = savedIns;
      if (at === 1 && savedJoins?.length && !o.value?.joins?.length) target.joins = savedJoins;
    } else if (o.path.length === at + 1) made.get(key)[o.path[at]] = o.value; else out.push(o);
  }
  return out;
};
const askEngine = async (/** @type {any} */ opts) => { const r = M.smartMix ? await M.smartMix(opts) : null; return typeof r === 'string' ? JSON.parse(r) : r; };
const askEq = () => askEngine({ profile: A.smartOpts(M.song).profile, levels: 0, inserts: 0, eq: 1 });
// (a song with a console is brought to its console's loudness and places, as it was when it was new. Its tone and its tools
// are the console's, which goes on what has come since; and with nothing to listen with, the console's own levels are the best there are)
const askMix = async (/** @type {boolean} */ inserts) => {
  const lean = A.smartOpts(M.song), aim = await A.consoleAim();
  if (!aim) return askEngine({ ...lean, listen: 1, ...(inserts ? {} : { inserts: 0 }) });
  const first = M.song.tracks.some((/** @type {any} */ t) => !t.mixWas && !t.mute) ? await A.consoleAgain() : [], song = O.applyAll(JSON.parse(JSON.stringify(M.song)), first);
  const r = await askEngine({ ...lean, ...aim, ...(A.reference?.target == null ? {} : { target: A.reference.target }), song: JSON.stringify(song), listen: 1 });
  return r && Array.isArray(r.ops) ? { ...r, ops: first.concat(r.report?.heard ? r.ops : []) } : r;
};
const trackNames = (/** @type {Song} */ s) => s.tracks.map(t => t.name).join('\n');
C.defs('mix', [
  // (eq: the EQ alone, from the notes, without listening. inserts false: no effect is put on a track)
  { id: 'mix.smart', outside: 'the sound engine listens to the whole song first', args: { eq: 'bool?', inserts: 'bool?' }, whyNot: 'SMART MIX is working', label: (c, a) => a.eq ? 'EQ EVERY TRACK' : 'SMART MIX', short: 'SMART MIX', icon: 'smartmix', when: () => !U.mix.busy, tip: (c, a) => a.eq ? 'Set each track\'s EQ from what it plays' : 'Listen to the song, then set each track\'s level, EQ and dynamics', gen: () => ({}),
    run: (c, a) => { U.mix.busy = 1; if (!a.eq) Host.say('Listening…');
      const was = trackNames(M.song), ask = a.eq ? askEq() : askMix(a.inserts !== false);
      return ask.catch(() => null).then(r => {
        U.mix.busy = 0;
        // (the song may have been worked on while it listened: what it says goes on the song as it is now)
        if (trackNames(M.song) !== was) { U.mix.smart = null; Host.say('The tracks changed while it listened. Do it again'); return null; }
        const res = r && Array.isArray(r.ops) ? r : a.eq ? { ops: [], report: null } : A.smartMixStub(M.song), ops = goodOps(M.song, res.ops);
        const rp = smartReport(res.report);
        U.mix.smart = { report: rp.rows, master: rp.master, notes: rp.notes, stub: !!res.stub, n: ops.length };
        Host.say((a.eq ? 'EQ: ' : 'SMART MIX: ') + ops.length + ' change' + (ops.length === 1 ? '' : 's') + (res.stub ? ', levels only' : ''));
        return ops;
      }); } },
  { id: 'mix.smartUndo', needs: () => U.mix.smart || U.mix.busy ? null : ['mix.smart', {}], args: {}, whyNot: 'Nothing of SMART MIX to undo', label: 'UNDO SMART MIX', short: 'UNDO', icon: 'undo', when: () => !!U.mix.smart && Doc.canUndo(), tip: 'Undo every SMART MIX change', gen: () => ({}),
    run: () => { const h = Doc.history[Doc.history.length - 1]; if (h && /SMART MIX/.test(h.label || '')) A.undo(); U.mix.smart = null; } },
]);
// ======================================================================= the stage: a track's PLACE as a cube, its motion a path
// (docs/HIG.md 13; PLACE, section 67) X AZIMUTH (round the head, wrapped), Y DISTANCE (in log: the ear hears 1 m to 2 m as
// 10 m to 20 m), Z HEIGHT; each 0..127. A track's motion is a path: the pattern in front's three lanes, TRACK AZIMUTH,
// TRACK DISTANCE and TRACK ELEVATION (the engine plays them as any lane), one round a pattern. Made by a gesture (REC,
// RETRACE: place.path) or WANDER (place.orbit: once round the head); STILL (place.still) takes it away.
const NEAR = 0.5, FAR_M = 50, LANES = ['TRACK AZIMUTH', 'TRACK DISTANCE', 'TRACK ELEVATION'];
const placeAxes = {
  /** metres to the DISTANCE axis @param {number} m */ y: m => clamp(Math.round(127 * Math.log(clamp(m, NEAR, FAR_M) / NEAR) / Math.log(FAR_M / NEAR)), 0, 127),
  /** the DISTANCE axis to metres, to a tenth @param {number} y */ m: y => Math.round(NEAR * Math.pow(FAR_M / NEAR, clamp(y, 0, 127) / 127) * 10) / 10,
  /** degrees to the AZIMUTH axis (wrapped) @param {number} az */ x: az => ((Math.round((az + 180) / 360 * 128) % 128) + 128) % 128,
  /** the AZIMUTH axis to degrees @param {number} x */ az: x => Math.round(((x % 128) + 128) % 128 / 128 * 360 - 180),
  /** degrees to the HEIGHT axis @param {number} el */ z: el => clamp(Math.round((el + 90) / 180 * 127), 0, 127),
  /** the HEIGHT axis to degrees @param {number} z */ el: z => Math.round(clamp(z, 0, 127) / 127 * 180 - 90),
  LANES };
A.placeAxes = placeAxes;
// a lane's 0..127 to the axis's, and back: AZIMUTH and HEIGHT are the lanes' own scale; DISTANCE's lane is in metres, linear
/** @param {number} a @param {number} v */
const laneToAxis = (a, v) => a === 1 ? placeAxes.y(NEAR + (FAR_M - NEAR) * v / 127) : a === 0 ? placeAxes.x(v / 127 * 360 - 180) : clamp(Math.round(v), 0, 127);
/** @param {number} a @param {number} v */
const axisToLane = (a, v) => a === 1 ? clamp(Math.round((placeAxes.m(v) - NEAR) / (FAR_M - NEAR) * 127), 0, 127) : a === 0 ? clamp(Math.round((placeAxes.az(v) + 180) / 360 * 127), 0, 127) : clamp(Math.round(v), 0, 127);
/** the pattern's place lanes' indices (-1: none) @param {Pattern | undefined} pat */
const placeLanes = pat => LANES.map(d => pat ? pat.lanes.findIndex(l => l.dst === d) : -1);
/** where a track is at a step of its pattern (fractional: the song playing), as the lanes put it: each lane's last value
 * set at or before the step (round the pattern), else the track's own place; null when it does not move
 * @param {Song} s @param {number} t @param {number} step @returns {number[] | null} */
A.placeAt = (s, t, step) => {
  const tr = s.tracks[t], pat = tr && tr.patterns[tr.cur || 0], js = placeLanes(pat); if (!pat || js.every(j => j < 0)) return null;
  const pl = A.placeOf(tr), own = [placeAxes.x(pl.az), placeAxes.y(pl.dist), placeAxes.z(pl.el)], len = Math.max(1, pat.len | 0), i0 = ((Math.floor(step) % len) + len) % len;
  return js.map((j, a) => { if (j < 0) return own[a]; const v = pat.lanes[j].vals;
    for (let k = 0; k < len; ++k) { const q = v[(i0 - k + len) % len]; if (q != null && q >= 0) return laneToAxis(a, q); } return own[a]; });
};
/** ops: the pattern's three place lanes set to vals (each len long), made where missing; PLACE turned on (PHONES) if off
 * @param {CommandCtx} c @param {number[][]} vals */
const writeLanes = (c, vals) => {
  const js = placeLanes(c.pat), LP = ['tracks', c.t, 'patterns', c.p, 'lanes'], ops = /** @type {Op[]} */ ([]); let n = c.pat.lanes.length;
  if (!c.tr.place) ops.push(O.set(['tracks', c.t, 'place'], { render: 'PHONES' }));
  else if (A.placeOf(c.tr).render === 'OFF') ops.push(O.set(['tracks', c.t, 'place', 'render'], 'PHONES'));
  js.forEach((j, a) => { if (j >= 0) ops.push(O.set(LP.concat(j, 'vals'), vals[a])); else ops.push(O.insert(LP, n++, { dst: LANES[a], vals: vals[a], play: 'LOOP', on: 1 })); });
  return ops;
};
C.defs('global', [
  { id: 'place.path', args: { places: 'list' }, label: 'MOVE IT ROUND', short: 'RETRACE', icon: 'rec', requires: ['track'],
    when: (c, a) => Array.isArray(a.places) && a.places.length >= 2 && c.pat.lanes.length + placeLanes(c.pat).filter(j => j < 0).length <= 32,
    whyNot: () => 'Move the point first: what it did is the path', tip: 'The gesture becomes the track\'s motion: one round a pattern, as lanes',
    gen: (c, r) => ({ places: [{ x: rnd(r, 128), y: rnd(r, 128), z: 64, t: 0 }, { x: rnd(r, 128), y: rnd(r, 128), z: rnd(r, 128), t: 300 + rnd(r, 900) }, { x: rnd(r, 128), y: 64, z: 64, t: 1400 }] }),
    run: (c, a) => {
      let tt = 0; const g = /** @type {any[]} */ (a.places).filter(q => q && typeof q === 'object').map((q, i) => { tt = q.t != null ? +q.t : tt + (i ? +q.time || 0 : 0); return { p: [+q.x || 0, +q.y || 0, +q.z || 0], t: tt }; });
      if (g.length < 2) return [];
      const len = Math.max(1, c.pat.len | 0), t0 = g[0].t, span = Math.max(1, g[g.length - 1].t - t0), vals = [0, 1, 2].map(() => /** @type {number[]} */ ([]));
      for (let i = 0; i < len; ++i) { const at = t0 + span * i / len; let k = 0; while (k < g.length - 2 && g[k + 1].t < at) ++k;
        const A0 = g[k], A1 = g[k + 1], f = clamp((at - A0.t) / Math.max(1, A1.t - A0.t), 0, 1);
        for (let ax = 0; ax < 3; ++ax) { let d = A1.p[ax] - A0.p[ax]; if (ax === 0 && Math.abs(d) > 64) d -= Math.sign(d) * 128; // (round the head the short way)
          vals[ax].push(axisToLane(ax, ax === 0 ? ((A0.p[0] + d * f) % 128 + 128) % 128 : A0.p[ax] + d * f)); } }
      Host.say(c.tr.name + ' moves round you: one round a pattern, ' + len + ' steps');
      return writeLanes(c, vals); } },
  { id: 'place.orbit', args: {}, label: 'ROUND THE HEAD', short: 'WANDER', icon: 'loop', requires: ['track'], when: c => c.pat.lanes.length + placeLanes(c.pat).filter(j => j < 0).length <= 32,
    whyNot: () => 'All 32 lanes are in use', tip: 'The track goes once round your head a pattern, where it stands now', gen: () => ({}),
    run: c => { const pl = A.placeOf(c.tr), len = Math.max(1, c.pat.len | 0), x0 = placeAxes.x(pl.az), y = placeAxes.y(pl.dist), z = placeAxes.z(pl.el);
      Host.say(c.tr.name + ' goes round your head once a pattern');
      return writeLanes(c, [Array.from({ length: len }, (_, i) => axisToLane(0, (x0 + Math.round(128 * i / len)) % 128)), Array(len).fill(axisToLane(1, y)), Array(len).fill(axisToLane(2, z))]); } },
  { id: 'place.still', args: {}, label: 'KEEP IT STILL', short: 'STILL', icon: 'trash', requires: ['track'], when: c => placeLanes(c.pat).some(j => j >= 0),
    whyNot: () => 'It does not move: nothing to take away', tip: 'Take the track\'s motion away: it stays where its point is', gen: () => ({}),
    run: c => placeLanes(c.pat).filter(j => j >= 0).sort((x, y) => y - x).map(j => O.remove(['tracks', c.t, 'patterns', c.p, 'lanes'], j)) },
]);
// ======================================================================= THE SETTING CUBE (docs/CUBE.md, "Kernel cubes")
// Every effect's face is a cube of its three most musical settings, chosen by data: M.FX_CUBE beside the definitions
// (model.js), or an SPL effect's own `cube` line (else its first three controls). Each axis is even in the space its rule
// names (STEP a list, octaves, decibels, log time, feedback as decay, a ratio as its slope), so a small move is a small
// change and a path between two places is heard as one: the axis's 0..127 is that space, the setting's stored 0..100 (or
// a list's index) the nearest to it. The point is the settings; a path is the effect's automation, the lanes INSERT n Pk
// of the track's pattern (the engine's one mechanism), one round a pattern, as MIX's STAGE does with PAN and LEVEL.
/** an axis's data 'id rule [scale low high unit]' @param {string} s */
const axisSpec = s => { const w = String(s).trim().split(/\s+/); return { id: w[0], rule: w[1] || 'lin', c: w.length >= 6 ? /** @type {FaceControl} */ ({ label: '', tip: '', scale: /** @type {FaceControl['scale']} */ (w[2]), low: +w[3], high: +w[4], unit: w[5] }) : null }; };
/** an SPL control's rule when its program names none @param {FaceControl} c */
const ruleOf = c => ['choice', 'steps', 'powers', 'switch'].includes(c.scale) ? 'step' : c.unit === 'dB' ? 'db' : c.scale === 'exp' ? (c.unit === 'Hz' ? 'oct' : 'time') : 'lin';
/** a quantity said short, in its unit @param {number} v @param {string} unit */
const said = (v, unit) => {
  const n = (/** @type {number} */ x) => String(Math.abs(x) >= 100 ? Math.round(x) : Math.abs(x) >= 10 ? Math.round(x * 10) / 10 : Math.round(x * 100) / 100);
  if (unit === 'Hz') return v >= 1000 ? n(v / 1000) + ' KHZ' : n(v) + ' HZ';
  if (unit === 'ms') return v >= 1000 ? n(v / 1000) + ' S' : n(v) + ' MS';
  return n(v) + (/^[a-wyz]/i.test(unit) ? ' ' : '') + unit.toUpperCase(); // (45%, 4:1, 2X, 4/16; 3 OCT, 6 ST)
};
/** one axis of an effect's cube: k (its setting), label, rule; at(p) its 0..127 for a stored value, of(v) the stored value
 * nearest an axis's 0..127, fmt(p) what it is in its units @returns {FxAxis} */
const fxAxis = (/** @type {number} */ k, /** @type {string} */ label, /** @type {string} */ rule, /** @type {FaceControl | null} */ c, /** @type {string[] | undefined} */ list, /** @type {number} */ max) => {
  const n = list ? list.length - 1 : max, phys = (/** @type {number} */ p) => list || !c ? p : window.S88Spl.controlNumber(c, p / max);
  const vs = Array.from({ length: n + 1 }, (_, p) => phys(p)), hi = Math.max(...vs.map(Math.abs)), floor = hi / 1000;
  const g = (/** @type {number} */ v) => rule === 'oct' || rule === 'time' ? Math.log(Math.max(v, floor || 1e-9)) : rule === 'db' ? (c && c.unit === 'dB' ? v : 20 * Math.log10(Math.max(v, floor || 1e-9)))
    : rule === 'decay' ? -Math.log(1 - Math.min(0.999, Math.max(0, v / 100))) : rule === 'slope' ? 1 - 1 / Math.max(1, v) : v;
  let us = vs.map(g);
  if (rule === 'step') { const levels = [...new Set(vs)]; us = vs.map(v => levels.indexOf(v) / Math.max(1, levels.length - 1)); }
  else { const lo = Math.min(...us), top = Math.max(...us); us = us.map(u => top > lo ? (u - lo) / (top - lo) : 0); if (g(vs[n]) < g(vs[0])) us = us.map(u => 1 - u); }
  const at = (/** @type {number} */ p) => Math.round(us[clamp(Math.round(p), 0, n)] * 127);
  /** the stored value nearest v (of several alike, the middle one: a STEP's level is the setting's own) @param {number} v */
  const of = v => { let best = 0, d = Infinity; for (let p = 0; p <= n; ++p) { const e = Math.abs(us[p] * 127 - v); if (e < d - 1e-9) { d = e; best = p; } }
    let end = best; while (end < n && us[end + 1] === us[best]) ++end; return Math.round((best + end) / 2); };
  const fmt = (/** @type {number} */ p) => { p = clamp(Math.round(p), 0, n); const v = vs[p];
    if (list) return String(list[p]);
    if (rule === 'decay') { const f = v / 100, r = f <= 0.001 ? 0 : Math.ceil(Math.log(0.001) / Math.log(Math.min(f, 0.999))); return r ? r + (r === 1 ? ' REPEAT' : ' REPEATS') : 'NO REPEATS'; }
    if (!c) return p + '%';
    if (rule === 'db' && c.unit !== 'dB') { if (v <= floor) return 'OFF'; const db = 20 * Math.log10(v); return (db > 0 ? '+' : '') + (Math.round(db * 10) / 10) + ' DB'; }
    if (c.marks && c.marks[Math.round(p * 100 / max)]) return String(c.marks[Math.round(p * 100 / max)]).toUpperCase();
    return said(v, c.unit); };
  /** the number fmt says at p, in the unit's base (Hz, ms, dB, repeats) @param {number} p */
  const num = p => { const v = vs[p]; if (list || !c) return p; if (rule === 'decay') { const f = v / 100; return f <= 0.001 ? 0 : Math.ceil(Math.log(0.001) / Math.log(Math.min(f, 0.999))); }
    return rule === 'db' && c.unit !== 'dB' ? (v <= floor ? -Infinity : 20 * Math.log10(v)) : v; };
  /** a value typed in the units shown (10.4 KHZ, 250 MS, -6 DB, 1/8 DOT), as the stored value nearest it, or null @param {string} t */
  const parse = t => { const T = String(t).trim().toUpperCase(); if (list) { const i = list.findIndex(q => String(q).toUpperCase() === T); if (i >= 0) return i; }
    for (let p = 0; p <= n; ++p) if (fmt(p) === T) return p;
    let x = parseFloat(T.replace(/^[^-+.\d]+/, '')); if (!isFinite(x)) return null;
    if (/K(HZ)?$/.test(T)) x *= 1000; else if (c && c.unit === 'ms' && /\dS$/.test(T) && !/MS$/.test(T)) x *= 1000;
    if (list) { const i = list.findIndex(q => String(q).toUpperCase().startsWith(T)); return i >= 0 ? i : list.some(q => /\d/.test(String(q))) ? null : clamp(Math.round(x), 0, n); } // (1/4 for 1/4; a bare number the place's index only where no place's name holds one)
    let best = 0; for (let p = 1; p <= n; ++p) if (Math.abs(num(p) - x) < Math.abs(num(best) - x)) best = p; return best; };
  /** a stored value, whole or between, in Hz (a frequency setting's; null for any other) @param {number} p */
  const hz = !list && c && c.unit === 'Hz' ? (/** @type {number} */ p) => phys(clamp(p, 0, n)) : null;
  return { k, label: label.toUpperCase(), rule, n, at, of, fmt, parse, hz };
};
/** an insert's cube: its three axes, or null (none set, OFF, or fewer than three settings: bars stay) @param {Song} s
 * @param {Insert | null | undefined} x @param {EffectFace | null | undefined} [face] an SPL effect's (USER) @param {InsWhere} [where] @returns {FxAxis[] | null} */
A.fxAxes = (s, x, face, where) => {
  if (!x || !x.type || x.type === 'OFF') return null;
  const ps = D.insertParams(x, s), timed = where && A.tapeDuration ? A.tapeDuration(where) !== null : false; // (a timed TAPE LOOP's first knob is its LOOP length, a pick of its own: not on the cube)
  if (x.type === 'USER') { const cs = face ? face.controls : null; if (!cs) return null;
    const pick = face && face.cube && face.cube.length === 3 ? face.cube : cs.map((q, k) => ({ k, rule: '' })).filter(a => cs[a.k].scale !== 'switch' && !(timed && a.k === 0)).slice(0, 3);
    if (pick.length < 3 || pick.some(a => !cs[a.k])) return null;
    return pick.map(a => fxAxis(a.k, cs[a.k].label, a.rule || ruleOf(cs[a.k]), cs[a.k], undefined, 100)); }
  const specs = (M.FX_CUBE[x.type] || ps.slice(0, 3).map(q => q.id + (q.list ? ' step' : ' lin'))).map(axisSpec);
  const ks = specs.map(sp => ps.findIndex(q => q.id === sp.id)); if (specs.length < 3 || ks.some(k => k < 0)) return null;
  return specs.map((sp, i) => { const q = ps[ks[i]]; return fxAxis(ks[i], q.label, q.list ? 'step' : sp.rule, sp.c, q.list, q.max != null && !q.list ? q.max : 100); });
};
/** the lanes an insert's settings are automated by: INSERT n Pk (a track's insert; a GROUP's or a pad's have none) @param {InsWhere & { slot?: number }} a @param {number} k */
const fxDst = (a, k) => 'INSERT ' + (((a.slot || 0) | 0) + 1) + ' P' + (k + 1);
/** the pattern the automation is in: the track's in front @param {Song} s @param {number} t */
const fxPat = (s, t) => { const tr = s.tracks[t]; return tr && tr.patterns ? tr.patterns[tr.cur || 0] : undefined; };
/** the three lanes' indices (-1: none) @param {Pattern | undefined} pat @param {InsWhere & { slot?: number }} a @param {FxAxis[]} axes */
const fxLanes = (pat, a, axes) => axes.map(ax => pat ? pat.lanes.findIndex(l => l.dst === fxDst(a, ax.k)) : -1);
/** a stored value as a lane's 0..127 and back (the lane's range is the setting's 0..100; a list's index stays its own) */
const toLane = (/** @type {number} */ p) => clamp(Math.round(p * 127 / 100), 0, 127), ofLane = (/** @type {number} */ v) => v * 100 / 127;
/** where an insert's settings stand, on its axes @param {Insert} x @param {FxAxis[]} axes @param {Song} s */
const fxOwn = (x, axes, s) => { const ps = D.insertParams(x, s); return axes.map(ax => ax.at(x.p && x.p[ax.k] != null ? x.p[ax.k] : (ps[ax.k] || {}).def != null ? /** @type {number} */ (ps[ax.k].def) : 50)); };
/** an insert's automation as a path through its cube (a place a step where any of its lanes is set), or null
 * @param {Song} s @param {InsWhere & { slot?: number }} a @param {FxAxis[]} axes @returns {{ places: CubePlace[], steps: number } | null} */
A.fxPath = (s, a, axes) => {
  if (!trackOnly(a)) return null; const x = A.insList(s, a)[(a.slot || 0) | 0], pat = fxPat(s, /** @type {number} */ (a.t)), js = fxLanes(pat, a, axes); if (!x || !pat || js.every(j => j < 0)) return null;
  const own = fxOwn(x, axes, s), len = Math.max(1, pat.len | 0), ms = 15000 / ((s.bpm | 0) || 120);
  /** @type {CubePlace[]} */ const out = []; let last = -1;
  for (let i = 0; i < len; ++i) { const v = js.map((j, ax) => { const q = j >= 0 ? pat.lanes[j].vals[i] : -1; return q != null && q >= 0 ? axes[ax].at(ofLane(q)) : -1; });
    if (v.every(q => q < 0)) continue; const p = v.map((q, ax) => q >= 0 ? q : out.length ? [out[out.length - 1].x, out[out.length - 1].y, out[out.length - 1].z][ax] : own[ax]);
    out.push({ x: p[0], y: p[1], z: p[2], time: last < 0 ? 0 : (i - last) * ms, smooth: 1 }); last = i; }
  return out.length ? { places: out, steps: len } : null;
};
/** where an insert's lanes have it at a step (the song playing), or null when none moves it @param {Song} s
 * @param {InsWhere & { slot?: number }} a @param {FxAxis[]} axes @param {number} step */
A.fxAt = (s, a, axes, step) => {
  if (!trackOnly(a)) return null; const x = A.insList(s, a)[(a.slot || 0) | 0], pat = fxPat(s, /** @type {number} */ (a.t)), js = fxLanes(pat, a, axes); if (!x || !pat || js.every(j => j < 0)) return null;
  const own = fxOwn(x, axes, s), len = Math.max(1, pat.len | 0), i0 = ((Math.floor(step) % len) + len) % len;
  return js.map((j, ax) => { if (j < 0) return own[ax]; const v = pat.lanes[j].vals;
    for (let k = 0; k < len; ++k) { const q = v[(i0 - k + len) % len]; if (q != null && q >= 0) return axes[ax].at(ofLane(q)); } return own[ax]; });
};
/** the axes of the insert a command names, or null @param {CommandCtx} c @param {CommandArgs} a */
const fxAxesOf = (c, a) => { const x = ins(c, a); if (!x) return null; const p = x.type === 'USER' ? ((/** @type {any} */ (c.s)).micro || [])[x.prog == null ? -1 : x.prog] : null;
  let face = null; if (p && p.spl) { try { face = window.S88Effect.from(A.designText(p)).face; } catch (e) { face = null; } } else if (p && p.graph && p.graph.controls) face = { title: '', meter: false, controls: (p.knobs || []).map((/** @type {string} */ label, /** @type {number} */ i) => p.graph.controls[i] || { label, tip: '', scale: 'linear', low: 0, high: 100, unit: '' }) };
  return A.fxAxes(c.s, x, /** @type {EffectFace | null} */ (face), /** @type {InsWhere & { slot: number }} */ (/** @type {unknown} */ (a))); };
const fxOk = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => trackOnly(a) && !!ins(c, a) && !!fxAxesOf(c, a) && !!fxPat(c.s, a.t);
/** lanes free for the three (32 a pattern) @param {CommandCtx} c @param {CommandArgs} a */
const fxRoom = (c, a) => { const pat = /** @type {Pattern} */ (fxPat(c.s, a.t)), axes = /** @type {FxAxis[]} */ (fxAxesOf(c, a)); return pat.lanes.length + fxLanes(pat, a, axes).filter(j => j < 0).length <= 32; };
const fxWhy = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !trackOnly(a) ? 'A GROUP\'s or a pad\'s insert has no lanes: automate a track\'s' : !ins(c, a) ? 'No insert there' : !fxAxesOf(c, a) ? 'This effect has fewer than three settings' : 'The pattern holds 32 lanes';
let fxWanders = 0; // (insert.wander with no seed: another drift each time)
C.defs('global', [
  { id: 'insert.path', args: { t: 'int', slot: 'int', places: 'list' }, label: 'AUTOMATE THE EFFECT', short: 'REC', icon: 'rec',
    when: (c, a) => Array.isArray(a.places) && a.places.length >= 2 && fxOk(c, a) && fxRoom(c, a), whyNot: (c, a) => !Array.isArray(a.places) || a.places.length < 2 ? 'Move the point first: what it did is the path' : fxWhy(c, a),
    tip: 'Your gesture in the cube becomes the effect\'s automation, one round a pattern',
    gen: (c, r) => { const x = withSlot(c, r); return x ? Object.assign(x, { places: [{ x: rnd(r, 128), y: rnd(r, 128), z: 64, t: 0 }, { x: rnd(r, 128), y: rnd(r, 128), z: rnd(r, 128), t: 300 + rnd(r, 900) }, { x: rnd(r, 128), y: 64, z: 64, t: 1400 }] }) : null; },
    run: (c, a) => {
      let tt = 0; const g = /** @type {any[]} */ (a.places).filter(q => q && typeof q === 'object').map((q, i) => { tt = q.t != null ? +q.t : tt + (i ? +q.time || 0 : 0); return { p: [+q.x || 0, +q.y || 0, +q.z || 0], t: tt }; });
      if (g.length < 2) return [];
      const axes = /** @type {FxAxis[]} */ (fxAxesOf(c, a)), pat = /** @type {Pattern} */ (fxPat(c.s, a.t)), p = c.s.tracks[a.t].cur || 0, len = Math.max(1, pat.len | 0), t0 = g[0].t, span = Math.max(1, g[g.length - 1].t - t0), vals = [0, 1, 2].map(() => /** @type {number[]} */ ([]));
      for (let i = 0; i < len; ++i) { const at = t0 + span * i / len; let k = 0; while (k < g.length - 2 && g[k + 1].t < at) ++k;
        const A0 = g[k], A1 = g[k + 1], f = clamp((at - A0.t) / Math.max(1, A1.t - A0.t), 0, 1);
        for (let ax = 0; ax < 3; ++ax) vals[ax].push(toLane(axes[ax].of(A0.p[ax] + (A1.p[ax] - A0.p[ax]) * f))); }
      const x = /** @type {Insert} */ (ins(c, a)); Host.say(x.type + ' on ' + c.s.tracks[a.t].name + ' moves: one round a pattern, ' + len + ' steps');
      const LP = ['tracks', a.t, 'patterns', p, 'lanes'], ops = /** @type {Op[]} */ ([]); let n = pat.lanes.length;
      fxLanes(pat, a, axes).forEach((j, ax) => { if (j >= 0) ops.push(O.set(LP.concat(j, 'vals'), vals[ax])); else ops.push(O.insert(LP, n++, { dst: fxDst(a, axes[ax].k), vals: vals[ax], play: 'LOOP', on: 1 })); });
      return ops; } },
  { id: 'insert.wander', args: { t: 'int', slot: 'int', seed: 'int?' }, label: 'WANDER', short: 'WANDER', icon: 'random', when: (c, a) => fxOk(c, a) && fxRoom(c, a), whyNot: fxWhy,
    tip: 'The effect drifts about where it is set, as its automation. Again, another drift',
    gen: (c, r) => { const x = withSlot(c, r); return x ? Object.assign(x, { seed: rnd(r, 9999) }) : null; },
    run: (c, a) => { let n = (a.seed != null ? a.seed | 0 : ++fxWanders * 7919) % 2147483646 + 1; const r = () => { n = (n * 16807) % 2147483647; return (n & 0xffff) / 65536; };
      const home = fxOwn(/** @type {Insert} */ (ins(c, a)), /** @type {FxAxis[]} */ (fxAxesOf(c, a)), c.s), pl = [{ x: home[0], y: home[1], z: home[2], t: 0 }];
      for (let i = 1; i < 6; ++i) pl.push({ x: clamp(Math.round(home[0] + (r() * 2 - 1) * 26), 0, 127), y: clamp(Math.round(home[1] + (r() * 2 - 1) * 26), 0, 127), z: clamp(Math.round(home[2] + (r() * 2 - 1) * 26), 0, 127), t: i * 1000 });
      pl.push({ x: home[0], y: home[1], z: home[2], t: 6000 }); // (and home again, so the round loops without a jump)
      return /** @type {RunnableCommand} */ (C.get('insert.path')).run(c, Object.assign({}, a, { places: pl })); } },
  { id: 'insert.lay', args: { t: 'int', slot: 'int', i: 'int' }, label: 'LAY ON THE EFFECT', short: 'LAY', icon: 'link',
    when: (c, a) => !!((/** @type {any} */ (c.s)).paths || [])[a.i] && fxOk(c, a) && fxRoom(c, a), whyNot: (c, a) => !((/** @type {any} */ (c.s)).paths || [])[a.i] ? 'No such path in the library' : fxWhy(c, a),
    tip: 'The effect walks the library\'s path: its automation, the path once a pattern',
    gen: (c, r) => { const n = ((/** @type {any} */ (c.s)).paths || []).length, x = withSlot(c, r); return n && x ? Object.assign(x, { i: rnd(r, n) }) : null; },
    run: (c, a) => { const lp = /** @type {LibPath} */ ((/** @type {any} */ (c.s)).paths[a.i]), ms = 15000 / ((c.s.bpm | 0) || 120); let tt = 0;
      const pl = (lp.places || []).map((q, i) => { tt += i ? (q.sync ? 0 : +(q.time || 0)) || ms * 4 : 0; return { x: +q.x || 0, y: +q.y || 0, z: +q.z || 0, t: tt }; });
      if (pl.length === 1) pl.push(Object.assign({}, pl[0], { t: 1000 }));
      Host.say('The effect walks ' + lp.name); return /** @type {RunnableCommand} */ (C.get('insert.path')).run(c, Object.assign({}, a, { places: pl })); } },
]);

// ======================================================================= what a mix would do now
// Only where there is a band to mix: three tracks or more that play
C.hints('mix', c => {
  const s = c.s, plays = s.tracks.map((_, t) => t).filter(t => s.tracks[t]?.patterns.some(p => p?.notes?.length));
  /** @type {{ command: string, args: object, why: string }[]} */ const l = [];
  const firstPlay = plays[0];
  if (plays.length < 3 || firstPlay == null) return l;
  const bass = plays.find(t => { const tr = s.tracks[t]; return !!tr && tr.mode !== 3 && (tr.role === 'BASS' || /\bbass\b/i.test(tr.name)); });
  const bassTr = bass != null ? s.tracks[bass] : null, kick = A.kickOf(s, bass);
  if (bass != null && bassTr && kick && !A.inserts(bassTr).some(x => x?.key === kick.key)) {
    l.push({ command: 'insert.makeRoom', args: { t: bass }, why: 'The bass and the kick are both low. The bass can dip when the kick hits.' });
  }
  const firstLevel = s.tracks[firstPlay]?.level;
  if (plays.every(t => s.tracks[t]?.level === firstLevel)) l.push({ command: 'mix.smart', args: {}, why: 'Every track is at the same level.' });
  if ((s.buses?.length ?? 0) > 0 && plays.every(t => !(s.tracks[t]?.sends || []).some(v => v > 0))) {
    l.push({ command: 'track.send', args: { t: firstPlay, k: 0, value: 25 }, why: 'Send a track to the reverb or delay bus for stage depth.' });
  }
  const mixIns = (s.mix?.inserts || []).filter(x => x && x.type !== 'OFF');
  if (!mixIns.length) {
    l.push({ command: 'mix.space', args: {}, why: 'Finish the final mix by routing Main Mix through Reverb and then Delay.' });
  }
  return l;
});
})();
