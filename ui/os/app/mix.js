// STELLATE 88 core: MIX (docs/STELLATE88.md 3 and 35) (spec 48). The mixer's commands: the inserts, the sends, the levels, the effects and their chain, the master, SMART MIX.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, D = window.S88D, L = window.S88L, A = window.S88App, C = window.S88C, O = window.S88Ops, E = window.S88Edits, Doc = window.S88Doc, U = window.S88State.U;
const clamp = Host.clamp;
/** @type {Record<string, string>} */
const SHORT = { 'TRANCE GATE': 'GATE', CHOPPER: 'CHOP', FILTER: 'FILT', DRIVE: 'DRIV', CRUSHER: 'CRSH', AUTOPAN: 'PAN', COMPRESSOR: 'COMP', TRANSIENT: 'TRNS', 'NOISE GATE': 'NGATE', OFF: 'OFF' };
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
// the song's send effects (the schema fills them in)
const FX = (/** @type {Song} */ s) => /** @type {FxSlot[]} */ (s.fx);
/** @param {Song} s @param {number} from @param {number} to */
function fxMove(s,from,to) {
  const order=M.fxOrderOf(s), [slot]=order.splice(from,1);
  order.splice(to,0,slot);
  return order;
}
/** @param {Song} s @param {number} k */
function fxRoute(s,k) {
  const slots=FX(s), off=!slots[k]?.type || slots[k].type==='OFF';
  const to=off?-1:M.fxNext(s,k), order=M.fxOrderOf(s);
  const feed=Math.round(slots[k]?.feed || 0), letter='ABCDEFGH'[k];
  const label=off?'EFFECT '+letter+' OFF':to<0?letter+' ENDS THE CHAIN':
    'FEED '+letter+' INTO '+'ABCDEFGH'[to]+' '+slots[to].type;
  return {to,feed,label,skip:to>=0 && order.indexOf(to)>order.indexOf(k)+1};
}
const reverbOrder=(/** @type {Song} */ s)=>M.fxReverbLast(FX(s),M.fxOrderOf(s));
const HS = () => /** @type {any} */ (window).S88Hosts;
const noStudio = (/** @type {any} */ a) => { const d = HS().get(a.id); return !d || !d.build ? 'No studio called ' + a.id : a.preset && !d.presets().some((/** @type {any} */ p) => p.name === a.preset) ? 'No sound called ' + a.preset : ''; };
const noKnob = (/** @type {any} */ song, /** @type {any} */ a) => {
  if (!HS().at(song, a.t)) return 'This track has no studio or rack as its instrument';
  return a.key && !HS().knob(song, a.t, a.key) ? 'No knob called ' + a.key : '';
};
const T = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => c.s.tracks[a.t];
// (section 35: an insert of a track {t, slot}, a GROUP {g, slot}, the master {g: -1, slot} or a pad's strip {t, pad, slot}: desk.js)
const ins = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => A.insOwner(c, a) ? A.insList(c.s, a)[a.slot] : undefined;
const trackOnly = (/** @type {InsWhere} */ a) => a.g == null && a.pad == null && a.loss == null;
const tg = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => rnd(r, c.s.tracks.length);
// every insert that has a KEY (a VOCODER), as {t, slot}
const withSlot = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const t = tg(c, r), n = A.inserts(c.s.tracks[t]).length; return n ? { t, slot: rnd(r, n) } : null; };
const editSlot = (/** @type {CommandArgs} */ a, /** @type {(x: Insert) => Insert} */ fn) => A.insOps(M.song, a, list => { list[a.slot] = fn(Object.assign({}, list[a.slot])); return list; });
// a send effect changed to another: its time in step with the song where it has one (an echo a dotted eighth, a sweep a
// bar), and the effects pack's own settings where they should start (four always)
const fxName = (/** @type {number | string} */ v) => typeof v === 'number' ? D.FX_TYPES[v] : v;
const fxDiv = (/** @type {string} */ type) => D.FX_SYNC[type] === 'RATE' ? 2 : 3;
/** @param {Song} s @param {number} k @param {string} type @param {number[]} [p] @returns {FxSlot} */
const fxAs = (s, k, type, p) => { const defs = (M.FX_PARAM_DEFS || {})[type], fx = /** @type {FxSlot} */ (Object.assign({}, FX(s)[k], { type, sync: D.FX_SYNC[type] ? 1 : 0 }));
  if (fx.sync) fx.div = fxDiv(type);
  if (p) fx.p = p; else if (defs) fx.p = [0, 1, 2, 3].map(j => defs[j] ? defs[j].def : 50); return fx; };
// an insert type's modes as a pop-up's options: MULTIMODE's the filter library's types but OFF, in their groups (section 50)
A.insModes = (/** @type {string | undefined} */ type) => type === 'MULTIMODE' ? D.filterOpts().slice(1) : type === 'CONVOLVER' ? convModes() : (D.insertDef(type || 'OFF').modes || []).map(m => ({ label: m }));
// CONVOLVER's (49.6): the factory's impulses, then every sample by name (mode 5, its name in x.ir)
const convModes = () => M.CONV_IMPULSES.map((/** @type {string} */ m) => ({ label: m, group: 'FACTORY', tip: 'Factory impulse' })).concat(D.sampleGroups().map(g => ({ label: g.group, group: g.cat, tip: 'Sample impulse' })));
/** a CONVOLVER's place in its modes (a sample's: after the factory's) @param {any} x */
const convAt = x => (x.mode | 0) < M.CONV_SAMPLE ? x.mode | 0 : M.CONV_SAMPLE + Math.max(0, D.sampleGroups().findIndex(g => g.group === x.ir));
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
// a send slot's synced times (an ECHO's note lengths, a RATE effect's), and a setting of the effects pack's (a list, maybe)
const syncList = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => (D.FX_SYNC[(FX(c.s)[a.k] || {}).type] === 'RATE' ? D.RATE_SYNC : D.ECHO_SYNC);
const fxDef = (/** @type {Song} */ s, /** @type {CommandArgs} */ a) => ((M.FX_PARAM_DEFS || {})[(FX(s)[a.k] || {}).type] || [])[a.j];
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
    (p.lanes || []).forEach((/** @type {Lane} */ l) => { const m = INS_RE.exec(l.dst || ''); if (!m) { l2.push(l); return; } const nn = map(+m[1]); if (!nn) { ch = true; if (!at.length) gone.lanes.push({ pattern: pi, part: m[2], lane: l }); return; } if (nn !== +m[1]) { ch = true; l2.push(Object.assign({}, l, { dst: 'INSERT ' + nn + ' ' + m[2] })); } else l2.push(l); });
    if (ch) ops.push(O.set(['tracks', t, 'patterns', pi, ...at, 'lanes'], l2)); }));
  for (const path of soundsOf(tr)) { const P = O.get(tr, path); if (!P || !Array.isArray(P.mod)) continue; let ch = false;
    // (the sound in front has its routes counted and carried; the same of a sound that is not are only taken out)
    const front = path[0] === (tr.mode === 3 ? 'kit' : 'patch');
    const mod2 = P.mod.map((/** @type {Route} */ r) => { const m = INS_RE.exec(typeof r?.dst === 'string' ? r.dst : ''); if (!m) return r; const nn = map(+m[1]); if (nn === +m[1]) return r; ch = true; if (!nn) { if (front) gone.routes.push(Object.assign({}, r, { part: m[2], pad: tr.mode === 3 ? +path[1] : -1 })); return { src: 0, dst: 'OFF', amt: 0, via: 0 }; } return Object.assign({}, r, { dst: 'INSERT ' + nn + ' ' + m[2] }); });
    if (ch) ops.push(O.set(['tracks', t].concat(path, 'mod'), mod2)); }
  // (a controller's own list counts from 0; one on a slot that is gone goes as well)
  for (const [cc, at] of Object.entries(tr.midiKnobs || {})) { const m = /^inserts\.(\d+)\.(.+)$/.exec(String(at)); if (m && !map(+m[1] + 1)) gone.knobs.push({ cc, part: m[2] }); }
  ops.push(...E.followKnobs(['tracks', t, 'midiKnobs'], tr.midiKnobs, 'inserts', n => map(n + 1) - 1));
  return { ops, gone };
}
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
    const there = new Set(s.scenes.filter(sc => sc.pats[from] === pattern).map(sc => sc.pats[t]).filter(p => p >= 0 && tr.patterns[p])); let put = false;
    if (!there.size && tr.patterns[pattern]) there.add(pattern); // (it plays nowhere yet: the pattern of the same place)
    there.forEach(p => {
      const list = byPattern.get(p) || (tr.patterns[p].lanes || []).slice(), dst = 'INSERT ' + n + ' ' + part;
      if (list.length >= 32 || list.some((/** @type {Lane} */ l) => l.dst === dst)) return;
      list.push(Object.assign({}, O.clone(lane), { dst })); byPattern.set(p, list); put = true;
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
/** the place an insert may go: the one asked for (one of the first three, or no further than next to the last), else the first empty one (-1: too far) @param {CommandCtx} c @param {CommandArgs} a */
const placeFor = (c, a) => { const l = A.insList(c.s, a), i = a.slot != null && (trackOnly(a) || a.slot < l.length) ? a.slot : A.insertFree(l); return i >= 0 && i <= Math.max(2, l.length) ? i : -1; };
/** the ops that put x in a place, those before it kept (empty ones as OFF), none left empty after the last @param {CommandCtx} c @param {CommandArgs} a @param {number} at @param {Insert} x */
const putInsert = (c, a, at, x) => A.insOps(c.s, a, l => { while (l.length < at) l.push(M.insert({ type: 'OFF' })); l[at] = x; while (l.length && isEmpty(l[l.length - 1])) l.pop(); return l; });
const typeName = (/** @type {number | string} */ v) => typeof v === 'number' ? D.INSERTS[v] : v;
/** an insert changed to another type in its place: on or off, its gate and its key as they were, and its mix where it was moved @param {Song} s @param {Insert | undefined} x @param {string} type */
const asType = (s, x, type) => { const n = newInsert(s, type); if (isEmpty(x)) return n; const was = /** @type {Insert} */ (x), def = M.insert({ type: was.type }).mix;
  return Object.assign(n, { steps: was.steps, on: was.on }, was.mix !== def ? { mix: was.mix } : {}, A.hasKey({ type }) && was.key != null ? { key: was.key, keyPad: was.keyPad, keyHp: was.keyHp } : {}); };
/** the song's program that an insert is to play: one it has (its number) or one to bring in. at -1: no room for it @param {Song} s @param {any} prog @returns {{ at: number, prog: any, isNew: boolean }} */
const bringProg = (s, prog) => { const all = s.micro || []; if (typeof prog === 'number') return { at: all[prog] ? prog : -1, prog: all[prog], isNew: false };
  const i = all.findIndex(m => m && m.name === prog.name && m.spl === prog.spl); /* (one edited since is another program) */ return i >= 0 ? { at: i, prog: all[i], isNew: false } : { at: all.length < 64 ? all.length : -1, prog, isNew: true }; };
/** the factory's Pump, as a song's own program */
const pumpProg = () => O.clone(/** @type {any} */ (window.S88Micro).OWN?.PUMP || null);
/** its settings when it makes room for a sound: the preset of that name. A whole kit is heard by its lowest sounds, so
 * the kick sets it off and the cymbals do not @param {Song} s @param {CommandArgs} a @returns {number[] | null} */
const pumpFor = (s, a) => {
  const sheet = window.S88Effect.sheet(pumpProg()), set = sheet?.presets.find(p => p.name === 'Make room for the kick')?.values;
  if (!sheet || !set) return null;
  const kit = s.tracks[a.key]?.mode === 3 && !(Number(a.keyPad) >= 0);
  return sheet.params.map(q => q.id === 'KEYTOP' && !kit ? q.def : set[q.k] ?? q.def);
};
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
  const x = Object.assign(newInsert(s, 'SURGICAL EQ'), { key, keyPad: -1, keyHp: 0 }), p = /** @type {number[]} */ (x.p).slice();
  VOICE_ROOM.forEach((b, i) => {
    p[i * 10] = place(b.hz, 20, 18000);
    p[i * 10 + 2] = place(b.q, 0.35, 20);
    p[i * 10 + 5] = (VOICE_FROM + 60) / 0.6;
    p[i * 10 + 6] = Math.round(500 + b.db / 0.036) / 10;
    p[i * 10 + 7] = Math.round(50 * Math.log10(VOICE_IN));
    p[i * 10 + 8] = Math.round(50 * Math.log10(VOICE_OUT / 10));
  });
  return Object.assign(x, { p });
};
/** the track of the one who sings the words, alone: -1 for none. A bass that talks is not it, and one who sings (SUNG,
 * SINGER) comes before a voice that only speaks its notes. (SMART MIX calls every track with a VOICE a voice, so its word is not asked)
 * @param {Song} s */
A.leadVoice = s => {
  const all = s.tracks.map(t => {
    const notes = (t.patterns || []).flatMap(p => p.notes || []);
    const o = (t.patch?.ops || []).find((/** @type {any} */ q) => q && q.type === 'VOICE' && !((q.choir | 0) > 1) && q.level !== 0);
    if (!o || !notes.length || t.mute || t.mode === 3 || t.mode === 4 || t.role === 'BASS' || t.role === 'DRUMS') return 0;
    if (!t.lyric && !notes.some(n => n.w)) return 0;
    const middle = notes.map(n => n.n).sort((a, b) => a - b)[notes.length >> 1];
    return (/** @type {any} */ (o).engine | 0) >= 5 ? 2 : middle >= 48 ? 1 : 0;
  });
  return all.includes(2) ? all.indexOf(2) : all.indexOf(1);
};
/** is there room for that voice already, on any track? @param {Song} s @param {number} key */
A.hasVoiceRoom = (s, key) => s.tracks.some(t => A.inserts(t).some(x => x && x.type === 'SURGICAL EQ' && x.key === key));
/** what makes room for that voice; nothing where it has been made. roles: each track's part in the mix, as SMART MIX says
 * @param {Song} s @param {string[]} roles @returns {Op[]} */
A.voiceRoomOps = (s, roles = []) => {
  const key = A.leadVoice(s), /** @type {Op[]} */ ops = [];
  if (key < 0) return ops;
  const lifted = A.hasVoiceRoom(s, key); // (she is brought up once, however many tracks come later)
  s.tracks.forEach((t, i) => {
    const l = A.inserts(t), role = t.role && t.role !== 'AUTO' ? t.role : roles[i] || (t.mode === 1 ? 'BASS' : 'KEYS'), at = A.insertFree(l);
    if (i === key || t.mode === 3 || t.mode === 4 || role === 'BASS' || role === 'DRUMS') return;
    if (l.some(x => x && x.type === 'SURGICAL EQ' && x.key === key)) return;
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
  { id: 'tape', units: [{ type: 'DRIVE', mix: 65, p: [38, 46, 30, 72] }, { type: 'FILTER', mix: 55, p: [62, 18, 20, 40] }] },
  { id: 'film', units: [{ type: 'CRUSHER', mix: 45, p: [72, 48, 28, 52] }, { type: 'FILTER', mix: 60, p: [54, 24, 10, 28] }] },
  { id: 'disc', units: [{ type: 'CRUSHER', mix: 52, p: [64, 58, 32, 48] }, { type: 'DRIVE', mix: 40, p: [28, 50, 18, 70] }] },
  { id: 'digital', units: [{ type: 'CRUSHER', mix: 70, p: [38, 32, 22, 65] }] },
  { id: 'machines', units: [{ type: 'CHOPPER', mix: 35, p: [45, 35, 18, 20] }, { type: 'DRIVE', mix: 55, p: [52, 40, 45, 68] }] },
  { id: 'motion', units: [{ type: 'AUTOPAN', mix: 65, p: [32, 58, 25, 40] }, { type: 'FILTER', mix: 45, p: [66, 34, 48, 52] }] },
  { id: 'room', units: [{ type: 'COMPRESSOR', mix: 70, p: [56, 48, 32, 64] }, { type: 'FILTER', mix: 40, p: [68, 12, 10, 20] }] },
];
const agingOf = (/** @type {CommandArgs} */ a) => A.AGING.find(x => x.id === a.id);
/** the inserts of an old machine that fit a track @param {CommandCtx} c @param {CommandArgs} a */
const agingFit = (c, a) => { const x = agingOf(a); return x ? x.units.slice() : []; };
/** the controllers of a group's inserts, or the master's, go where the inserts go @param {Song} s @param {InsWhere} a @param {(i: number) => number} map */
const followed = (s, a, map) => a.g == null ? [] : E.followKnobs(['midiKnobs'], /** @type {any} */ (s).midiKnobs, a.g === -1 ? 'mix.inserts' : `groups.${a.g}.inserts`, map);
// an insert from one track (or slot) to another: moved (or copied); the references follow
/** @param {CommandCtx} c @param {CommandArgs} a @param {boolean} copy */
function moveInsert(c, a, copy) {
  // (a group's, the master's and a pad's have no lanes that would have to go with them, but controllers may move them)
  if (!trackOnly(a)) { U.mix.slot = a.to; const order = A.insList(c.s, a).map((_, i) => i); order.splice(a.to, 0, ...order.splice(a.slot, 1));
    return A.insOps(c.s, a, l => order.map(i => l[i])).concat(followed(c.s, a, i => order.indexOf(i))); }
  const from = a.t, to = a.toT != null ? a.toT : a.t, src = A.inserts(c.s.tracks[from]), x = Object.assign({}, src[a.slot]);
  if (to === from && !copy) { // within the track: the order, and every reference renumbered
    const order = src.map((_, i) => i); const [mv] = order.splice(a.slot, 1); order.splice(a.to, 0, mv);
    U.mix.slot = a.to; return A.insertOps(from, l => order.map(i => l[i])).concat(remapRefs(c.s, from, n => order.indexOf(n - 1) + 1).ops);
  }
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
  Host.say((copy ? 'Copied ' : 'Moved ') + x.type + ' to ' + c.s.tracks[to].name + ', slot ' + (at + 1) + (msg ? ': ' + msg : ''));
  return ops;
}
C.defs('mix', [
  { id: 'insert.add', args: { t: 'int?', type: 'str', slot: 'int?', pad: 'int?', g: 'int?', loss: 'int?' }, whyNot: (c, a) => a.type && !D.INSERTS.includes(a.type) ? 'No insert called ' + a.type : !A.insOwner(c, a) ? 'Say which track: track=2' : placeFor(c, a) >= 0 ? 'There is an insert in that place' : 'That place is too far after the last insert', label: 'ADD AN INSERT', icon: 'plus',
    when: (c, a) => A.insOwner(c, a) && (!a.type || (D.INSERTS.includes(a.type) && a.type !== 'OFF')) && placeFor(c, a) >= 0 && isEmpty(A.insList(c.s, a)[placeFor(c, a)]), tip: 'Add an insert, in the first empty place or the one named (slot). g: -1 is the master',
    gen: (c, r) => ({ t: tg(c, r), type: D.INSERTS[1 + rnd(r, D.INSERTS.length - 1)] }),
    run: (c, a) => { const n = placeFor(c, a), first = !A.insList(c.s, a).length; if (trackOnly(a)) { A.selectTrack(a.t); U.mix.sel = null; } U.mix.slot = n;
      const ops = putInsert(c, a, n, newInsert(c.s, a.type || 'TRANCE GATE'));
      // a loop's insert works on each copy: a loop on Freeze makes none, so the first one turns Recopy on (one undo step)
      if (a.loss != null && first && !(c.s.loss?.[a.loss]?.copy)) { Host.say('Recopy is on so each pass runs through the insert.'); return ops.concat(O.set(['loss', a.loss, 'copy'], 2)); }
      return ops; } },
  // an effect written in SPL, or a rack that listens, as an insert: one of the song's own (its number), or one brought in
  { id: 'insert.program', args: { prog: 'int|obj', t: 'int?', slot: 'int?', p: 'list?', g: 'int?', loss: 'int?' }, writes: ['micro', 'tracks', 'groups', 'loss'], label: (c, a) => 'INSERT ' + String((bringProg(c.s, a.prog ?? -1).prog || {}).name || 'A PROGRAM'), short: 'PROGRAM', icon: 'fx:USER',
    when: (c, a) => A.insOwner(c, a) && a.prog != null && playsAsInsert(bringProg(c.s, a.prog).prog) && bringProg(c.s, a.prog).at >= 0 && placeFor(c, a) >= 0,
    whyNot: (c, a) => !A.insOwner(c, a) ? 'Say which track: t=2' : !playsAsInsert(bringProg(c.s, a.prog ?? -1).prog) ? 'Choose a working music effect' : placeFor(c, a) < 0 ? 'That place is too far after the last insert' : 'This song has 64 programs of its own already',
    tip: 'Play a track through an effect written in SPL. It goes in the first empty place, or the one named (slot)',
    needs: c => firstEffect(c.s) >= 0 ? null : ['design.new', { factory: 0 }], gen: (c, r) => { const n = firstEffect(c.s), t = tg(c, r); return n < 0 ? null : { t, prog: n, slot: rnd(r, 3) }; },
    run: (c, a) => { const { at, prog, isNew } = bringProg(c.s, a.prog), n = placeFor(c, a), whole = a.p && a.p.length === (prog.knobs || []).length ? a.p : undefined;
      if (trackOnly(a)) { A.selectTrack(a.t); U.mix.sel = null; } U.mix.slot = n;
      const p = /** @type {number[]} */ ((whole || prog.defaults || []).slice()); while (p.length < 4) p.push(50); // (four always)
      const x = prog.tool === 'VOICE' ? HS().effectOf(isNew ? Object.assign({}, c.s, { micro: (c.s.micro || []).concat([prog]) }) : c.s, at) : A.userInsert(c.s, at, p);
      return /** @type {Op[]} */ (isNew ? [O.set(['micro'], (c.s.micro || []).concat([prog]))] : []).concat(putInsert(c, a, n, x)); } },
  // the usual pump, in one press: the sound dips when another one hits (ui/spl/effects/dynamics/pump.spl)
  { id: 'insert.makeRoom', args: { t: 'int?', key: 'int?', keyPad: 'int?' }, writes: ['micro', 'tracks'], label: 'MAKE ROOM FOR A SOUND', short: 'MAKE ROOM', icon: 'fx:PUMP',
    when: (c, b) => { const a = roomKey(c, b); return !!T(c, a) && a.key !== (a.t ?? c.t) && !!c.s.tracks[a.key] && !!pumpFor(c.s, a) && !(Number(a.keyPad) >= 0 && !A.programHearsPads) && bringProg(c.s, pumpProg()).at >= 0 && placeFor(c, a) >= 0; },
    whyNot: (c, b) => { const a = roomKey(c, b); return !T(c, a) ? 'Say which track: t=2' : a.key == null ? 'No drum track has a kick. Say which track to make room for: key=0' : !c.s.tracks[a.key] || a.key === (a.t ?? c.t) ? 'Choose another track to make room for' : Number(a.keyPad) >= 0 && !A.programHearsPads ? 'It hears a whole kit so far, not one drum' : placeFor(c, a) < 0 ? 'That place is too far after the last insert' : 'This song has 64 programs of its own already'; },
    tip: 'Dip this track (t) whenever another one (key) hits: a Pump, set to listen to it. With no key it is the kick. A drum track is heard by its lowest sounds, or by one drum (keyPad)', words: ['duck', 'sidechain', 'pump', 'under the kick'], examples: [{ say: 'duck the bass under the kick', args: { t: 1 } }, { say: 'the pad makes room for the voice', args: { t: 3, key: 6 } }],
    gen: (c, r) => { const n = c.s.tracks.length, t = tg(c, r); return n < 2 ? null : { t, key: (t + 1 + rnd(r, n - 1)) % n }; },
    run: (c, b) => { const a = roomKey(c, b), { at, prog, isNew } = bringProg(c.s, pumpProg()), n = placeFor(c, a), t = a.t ?? c.t;
      A.selectTrack(t); U.mix.slot = n;
      const x = Object.assign(A.userInsert(c.s, at, pumpFor(c.s, a) || undefined), { key: a.key, keyPad: a.keyPad ?? -1 });
      return /** @type {Op[]} */ (isNew ? [O.set(['micro'], (c.s.micro || []).concat([prog]))] : []).concat(putInsert(c, { ...a, t }, n, x)); } },
  // a voice's words, clear of the band: what a song written here has from the start
  { id: 'mix.voiceRoom', args: {}, writes: ['tracks.*.inserts', 'tracks.*.insert', 'tracks.*.eq', 'tracks.*.level'], label: 'MAKE ROOM FOR THE VOICE', short: 'VOICE ROOM', icon: 'fx:SURGICAL EQ',
    when: c => A.voiceRoomOps(c.s, M.status?.mix?.role).length > 0, whyNot: c => A.leadVoice(c.s) < 0 ? 'Nobody sings words in this song' : 'There is room for the voice already', gen: () => ({}),
    tip: 'Turn the band down a little where the words are, only while the voice sings', run: c => A.voiceRoomOps(c.s, M.status?.mix?.role) },
  { id: 'mix.aging', args: { id: 'str', t: 'int?' }, writes: ['tracks.*.inserts', 'tracks.*.insert', 'fx'], label: (c, a) => 'AGING: ' + String(a.id || '').toUpperCase(), short: 'AGING', noIcon: 'its name', when: (c, a) => !!agingOf(a) && (a.t == null || (!!T(c, a) && agingFit(c, a).length > 0)),
    whyNot: (c, a) => !agingOf(a) ? 'Aging is one of ' + A.AGING.map(x => x.id).join(', ') : !T(c, a) ? 'No such track' : 'Choose a track', tip: 'Play a track (t) through old gear, as inserts in its empty places. With no track, the first send effect becomes its room or its tape',
    gen: (c, r) => ({ id: A.AGING[rnd(r, A.AGING.length)].id, ...(r() < 0.8 ? { t: tg(c, r) } : {}) }),
    run: (c, a) => a.t == null ? A.fxSlotOps(c.s, 0, fxAs(c.s, 0, a.id === 'room' ? 'ROOM' : 'TAPE ECHO', [42, 48, 56, 52]))
      : A.insOps(c.s, { t: a.t }, l => { for (const u of agingFit(c, a)) { const i = A.insertFree(l), x = M.insert(O.clone(u)); if (i < l.length) l[i] = x; else l.push(x); } return l; }) },
  { id: 'insert.remove', args: { slot: 'int?', t: 'int?', keep: 'bool?', pad: 'int?', g: 'int?', loss: 'int?' }, label: 'REMOVE THE INSERT', icon: 'trash', keys: ['delete', 'backspace'], keyArgs: () => Object.assign({ slot: U.mix.slot }, A.deskSel()), when: (c, a) => !!ins(c, a), tip: 'Remove this insert and its lanes. Those after it move up, or with keep stay where they are', gen: withSlot,
    run: (c, a) => { U.mix.slot = Math.max(0, a.slot - 1); if (!trackOnly(a)) return A.insOps(c.s, a, l => l.filter((_, i) => i !== a.slot)).concat(followed(c.s, a, i => (i === a.slot ? -1 : i > a.slot ? i - 1 : i)));
      const r = remapRefs(c.s, a.t, n => n === a.slot + 1 ? 0 : n > a.slot + 1 && !a.keep ? n - 1 : n); const msg = saidGone(r.gone); if (msg) Host.say('Removed ' + /** @type {Insert} */ (ins(c, a)).type + ' (' + msg + ')');
      return (a.keep ? putInsert(c, a, a.slot, M.insert({ type: 'OFF' })) : A.insertOps(a.t, l => l.filter((_, i) => i !== a.slot))).concat(r.ops); } },
  { id: 'insert.copy', args: { slot: 'int?', t: 'int?', to: 'int?', toT: 'int?', pad: 'int?', g: 'int?' }, label: 'COPY THE INSERT', icon: 'dup', when: (c, a) => trackOnly(a) && !!ins(c, a) && !!c.s.tracks[a.toT != null ? a.toT : a.t],
    tip: (c, a) => 'Copy this insert to ' + ((c.s.tracks[a.toT != null ? a.toT : a.t] || c.tr).name),
    gen: (c, r) => { const x = withSlot(c, r); if (!x) return null; const ts = c.s.tracks.map((t, i) => i).filter(i => A.inserts(c.s.tracks[i]).length < 6); return ts.length ? Object.assign(x, { toT: ts[rnd(r, ts.length)] }) : null; }, run: (c, a) => moveInsert(c, a, true) },
  { id: 'insert.move', args: { slot: 'int?', t: 'int?', to: 'int?', toT: 'int?', pad: 'int?', g: 'int?' }, label: 'MOVE THE INSERT', icon: 'hand', when: (c, a) => { if (!trackOnly(a)) return !!ins(c, a) && a.to >= 0 && a.to < A.insList(c.s, a).length && a.to !== a.slot; if (!ins(c, a)) return false; const to = a.toT != null ? a.toT : a.t; if (!c.s.tracks[to]) return false; return to === a.t ? a.to >= 0 && a.to < A.inserts(T(c, a)).length && a.to !== a.slot : true; },
    tip: (c, a) => (a.toT != null && a.toT !== a.t ? 'Move this insert to ' + (c.s.tracks[a.toT] || c.tr).name : 'Move this insert along the chain'),
    gen: (c, r) => { const x = withSlot(c, r); if (!x) return null; const n = A.inserts(c.s.tracks[x.t]).length; if (r() < 0.5 && n > 1) return Object.assign(x, { to: (x.slot + 1 + rnd(r, n - 1)) % n }); const ts = c.s.tracks.map((t, i) => i).filter(i => i !== x.t && A.inserts(c.s.tracks[i]).length < 6); return ts.length ? Object.assign(x, { toT: ts[rnd(r, ts.length)] }) : null; },
    run: (c, a) => moveInsert(c, a, false) },
  { id: 'insert.bypass', place: ['tracks.$t.inserts.$slot.on', 'groups.$g.inserts.$slot.on', 'loss.$loss.inserts.$slot.on'], toggles: true, args: { slot: 'int?', t: 'int?', pad: 'int?', g: 'int?', loss: 'int?' }, label: 'BYPASS', icon: (c,a)=>ins(c,a)?.on===0?'mixBypass':'mixThrough', on: (c, a) => { const x = ins(c, a); return !!x && x.on !== 0; }, when: (c, a) => !!ins(c, a), tip: (c,a)=>{ const x=ins(c,a); return (x?.on===0?'Switch on ':'Bypass ')+(x?.type || 'the insert'); }, gen: withSlot, run: (c, a) => editSlot(a, x => Object.assign(x, { on: x.on === 0 ? 1 : 0 })) },
  { id: 'insert.type', args: { slot: 'int?', t: 'int?', value: 'int|str', pad: 'int?', g: 'int?', loss: 'int?' }, label: 'INSERT TYPE', short: 'TYPE', noIcon: 'a choice',
    when: (c, a) => A.insOwner(c, a) && (a.value == null || D.INSERTS.includes(typeName(a.value))) && (!!ins(c, a) || (a.value != null && typeName(a.value) !== 'OFF' && placeFor(c, a) >= 0)),
    whyNot: (c, a) => a.value != null && !D.INSERTS.includes(typeName(a.value)) ? 'No insert called ' + a.value : 'No such place for an insert', tip: 'The kind of insert in this place. One goes into an empty place too, and OFF empties it', get: (c, a) => Math.max(0, D.INSERTS.indexOf(/** @type {string} */ ((ins(c, a) || {}).type))), opts: () => D.INSERTS.slice(), gen: (c, r) => { const x = withSlot(c, r); return x ? Object.assign(x, { value: rnd(r, D.INSERTS.length) }) : null; },
    run: (c, a) => { const x = ins(c, a), type = typeName(a.value); return x && x.type === type ? [] : putInsert(c, a, placeFor(c, a), asType(c.s, x, type)); } },
  { id: 'insert.mix', place: ['tracks.$t.inserts.$slot.mix', 'groups.$g.inserts.$slot.mix', 'loss.$loss.inserts.$slot.mix'], args: { slot: 'int?', t: 'int?', value: 'int', pad: 'int?', g: 'int?', loss: 'int?' }, label: 'INSERT MIX', short: 'MIX', noIcon: 'a slider', when: (c, a) => !!ins(c, a), tip: 'Blend the original sound with the effect', get: (c,a) => ins(c,a)?.mix ?? 100, gen: (c, r) => { const x = withSlot(c, r); return x ? Object.assign(x, { value: rnd(r, 101) }) : null; }, run: (c, a) => editSlot(a, x => Object.assign(x, { mix: clamp(a.value, 0, 100) })) },
  { id: 'insert.param',
    whyNot: (c, a) => /** @type {any} */ (window).S88L10n.t(ins(c, a) ? 'macro-setting' : 'macro-insert'),
    place: ['tracks.$t.inserts.$slot.p.$k', 'groups.$g.inserts.$slot.p.$k', 'loss.$loss.inserts.$slot.p.$k'], args: { k: 'int', slot: 'int?', t: 'int?', value: 'num', pad: 'int?', g: 'int?', loss: 'int?' }, label: 'INSERT SETTING', noIcon: 'a slider', when: (c, a) => !!ins(c, a) && a.k >= 0 && a.k < Math.max(4, D.insertParams(ins(c, a), c.s).length), tip: (c, a) => { const x = ins(c, a); const q = x && D.insertParams(x, c.s)[a.k]; return x && q ? (q.help ? D.sentence(q.help) : x.type + ' ' + q.label) : 'Insert setting'; },
    get: (c, a) => { const x = ins(c, a), q = x && D.insertParams(x, c.s)[a.k]; return x && x.p && x.p[a.k] != null ? x.p[a.k] : q && q.def != null ? q.def : 0; },
    opts: /** @type {CommandSpec['opts']} */ ((c, a) => { const x = ins(c, a), q = x && D.insertParams(x, c.s)[a.k]; return q && q.list ? q.list.slice() : null; }),
    gen: (c, r) => { const x = withSlot(c, r); if (!x) return null; const q = D.insertParams(A.inserts(c.s.tracks[x.t])[x.slot], c.s); return q.length ? Object.assign(x, { k: rnd(r, q.length), value: rnd(r, 101) }) : null; },
    run: (c, a) => editSlot(a, x => { const qs = D.insertParams(x, c.s), q = qs[a.k] || {}, p = (x.p || []).slice(); if (a.k >= 4) while (p.length < a.k) p.push(p.length >= 4 && qs[p.length] && qs[p.length].def != null ? qs[p.length].def : 50); /* (P5..P16: those before it at where they start) */ p[a.k] = clamp(a.value, q.min != null ? q.min : 0, q.max != null ? q.max : 100); return Object.assign(x, { p }); }) },
  // an insert with modes: FILTER's LOW, BAND, HIGH; MULTIMODE's filter type (section 50: the library, by group); BBD's (66)
  { id: 'insert.mode', place: ['tracks.$t.inserts.$slot.mode', 'groups.$g.inserts.$slot.mode', 'loss.$loss.inserts.$slot.mode'], args: { slot: 'int?', t: 'int?', value: 'int', pad: 'int?', g: 'int?', loss: 'int?' }, label: 'INSERT MODE', short: 'MODE', noIcon: 'a choice',
    when: (c, a) => { const x = ins(c, a), n = x ? A.insModes(x.type).length : 0; return n > 0 && (a.value == null || (a.value >= 0 && a.value < n)); },
    whyNot: () => 'A FILTER, MULTIMODE, CONVOLVER, FIR ECHO or BBD insert', tip: (c, a) => { const x = ins(c, a); return x && x.type === 'MULTIMODE' ? 'The filter type' : x && x.type === 'CONVOLVER' ? 'The impulse' : x && x.type === 'FIR ECHO' ? 'The echo\'s taps: a preset, or OWN' : x && x.type === 'BBD' ? 'Chorus, echo or flange' : 'Low, band or high'; },
    get: (c, a) => { const x = ins(c, a); return x && x.type === 'CONVOLVER' ? convAt(x) : ((x || {}).mode || 0) | 0; }, opts: /** @type {CommandSpec['opts']} */ ((c, a) => { const x = ins(c, a); return x ? A.insModes(x.type) : null; }),
    needs: c => { if (c.s.tracks.some(tr => A.inserts(tr).some(x => A.insModes(x.type).length > 0))) return null; const t = c.s.tracks.findIndex((tr, i) => A.insOwner(c, { t: i })); return ['insert.add', t < 0 ? { type: 'MULTIMODE' } : { t, type: 'MULTIMODE' }]; }, // (on a track with room)
    gen: (c, r) => { const at = /** @type {{ t: number, slot: number, value: number }[]} */ ([]); c.s.tracks.forEach((tr, t) => A.inserts(tr).forEach((x, slot) => { const n = A.insModes(x.type).length; if (n) at.push({ t, slot, value: rnd(r, n) }); })); return at.length ? at[rnd(r, at.length)] : null; },
    run: (c, a) => editSlot(a, x => { const v = clamp(a.value | 0, 0, Math.max(0, A.insModes(x.type).length - 1));
      const shape = x.type === 'MULTIMODE' ? M.shapeStart(v) : null; if (shape != null && (x.p || [])[2] === 50) x.p = x.p.map((q, i) => i === 2 ? shape : q);
      if (x.type !== 'CONVOLVER') return Object.assign(x, { mode: v });
      if (v < M.CONV_SAMPLE) { const o = Object.assign(x, { mode: v }); delete o.ir; return o; }
      return Object.assign(x, { mode: M.CONV_SAMPLE, ir: D.sampleGroups()[v - M.CONV_SAMPLE].group }); }) },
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
  { id: 'insert.gate', args: { k: 'int', slot: 'int?', t: 'int?', pad: 'int?', g: 'int?', loss: 'int?' }, label: 'GATE STEP', noIcon: 'a step', when: (c, a) => !!ins(c, a) && a.k >= 0 && a.k < 16, tip: (c, a) => 'Gate step ' + (a.k + 1) + ', open or closed', gen: (c, r) => { const x = withSlot(c, r); return x ? Object.assign(x, { k: rnd(r, 16) }) : null; },
    on: (c, a) => { const x = ins(c, a); return !!x && !!((x.steps >> a.k) & 1); }, run: (c, a) => editSlot(a, x => Object.assign(x, { steps: ((x.steps == null ? 0xFFFF : x.steps) ^ (1 << a.k)) & 0xFFFF })) },
  // FIR ECHO (section 62): one of its eight taps, -128..127 over 128; moving one makes the taps OWN
  { id: 'insert.fir', args: { k: 'int', slot: 'int?', t: 'int?', value: 'int', pad: 'int?', g: 'int?', loss: 'int?' }, label: 'ECHO TAP', short: 'TAP', noIcon: 'a slider',
    when: (c, a) => { const x = ins(c, a); return !!x && x.type === 'FIR ECHO' && a.k >= 0 && a.k < 8; }, whyNot: () => 'A FIR ECHO insert',
    tip: (c, a) => 'Tap ' + ((a.k | 0) + 1) + ' of the echo\'s filter, -128 to 127', get: (c, a) => M.firTaps(ins(c, a))[a.k | 0],
    needs: c => c.s.tracks.some(tr => A.inserts(tr).some(x => x.type === 'FIR ECHO')) ? null : ['insert.add', { type: 'FIR ECHO' }],
    gen: (c, r) => { const at = /** @type {{ t: number, slot: number }[]} */ ([]); c.s.tracks.forEach((tr, t) => A.inserts(tr).forEach((x, slot) => { if (x.type === 'FIR ECHO') at.push({ t, slot }); })); return at.length ? Object.assign(at[rnd(r, at.length)], { k: rnd(r, 8), value: rnd(r, 256) - 128 }) : null; },
    run: (c, a) => editSlot(a, x => { const f = M.firTaps(x); f[a.k | 0] = clamp(a.value | 0, -128, 127); return Object.assign(x, { fir: f, mode: 5 }); }) },
  { id: 'track.send', args: { k: 'int', t: 'int' }, label: 'SEND', noIcon: 'a bar', tip: (c, a) => (T(c, a) || c.tr).name + ' send to effect ' + 'ABCDEFGH'[a.k] + ' (' + (FX(c.s)[a.k] || {}).type + ')', when: (c, a) => !!T(c, a) && !!FX(c.s)[a.k], value: { path: (c, a) => ['tracks', a.t, 'sends', a.k] }, gen: (c, r) => ({ t: tg(c, r), k: rnd(r, 3), value: rnd(r, 101) }) },
  { id: 'track.pan', args: { t: 'int' }, label: 'PAN', noIcon: 'a bar', tip: (c, a) => (T(c, a) || c.tr).name + ' pan', when: (c, a) => !!T(c, a), value: { path: (c, a) => ['tracks', a.t, 'pan'], fmt: C.fmt.pan }, gen: (c, r) => ({ t: tg(c, r), value: rnd(r, 201) - 100 }) },
  // the strip EQ by band (14.1): the shelves' gains and corners, the mid's gain, frequency and width, each 0..127 (64 flat
  // for a gain), to a tenth, as the mixer's own suggestions leave them; the knobs on screen use the parameter names (EQ LOW ...)
  { id: 'track.eq', place: 'tracks.$t.eq.$band', args: { band: 'str', t: 'int', value: 'num' }, label: 'STRIP EQ', noIcon: 'a bar', when: (c, a) => !!T(c, a) && STRIP_EQ.some(b => b[0] === a.band),
    tip: (c, a) => (T(c, a) || c.tr).name + ' ' + ((STRIP_EQ.find(b => b[0] === a.band) || [])[1] || 'EQ'),
    get: (c, a) => Object.assign({}, A.EQ_DEF || M.EQ_DEFAULTS(), M.EQ_MORE(), (T(c, a) || c.tr).eq || {})[a.band], gen: (c, r) => ({ t: tg(c, r), band: STRIP_EQ[rnd(r, STRIP_EQ.length)][0], value: rnd(r, 128) }),
    run: (c, a) => { const tr = T(c, a), v = clamp(Math.round((+a.value || 0) * 10) / 10, 0, 127); if (tr.eq && tr.eq[a.band] === v) return [];
      return tr.eq ? [O.set(['tracks', a.t, 'eq', a.band], v)] : [O.set(['tracks', a.t, 'eq'], Object.assign({}, A.EQ_DEF || M.EQ_DEFAULTS(), { [a.band]: v }))]; } },
  // the strip EQ's LOW CUT (14.1): a 12 dB high-pass before the shelves, 0 off (a strip with no EQ yet gets a flat one)
  { id: 'track.eqCut', place: 'tracks.$t.eq.cut', args: { t: 'int', value: 'int' }, label: 'LOW CUT', short: 'CUT', noIcon: 'a bar', when: (c, a) => !!T(c, a), tip: (c, a) => { const v = cutOf(T(c, a) || c.tr); return (T(c, a) || c.tr).name + ' low cut: ' + (v > 0 ? Math.round(M.eqCutHz(v)) + ' Hz' : 'off'); },
    get: (c, a) => cutOf(T(c, a) || c.tr), gen: (c, r) => ({ t: tg(c, r), value: rnd(r, 128) }),
    run: (c, a) => { const tr = T(c, a), v = clamp(Math.round((+a.value || 0) * 10) / 10, 0, 127); if (cutOf(tr) === v) return [];
      return tr.eq ? [O.set(['tracks', a.t, 'eq', 'cut'], v)] : [O.set(['tracks', a.t, 'eq'], Object.assign({}, A.EQ_DEF || M.EQ_DEFAULTS(), { cut: v }))]; } },
  { id: 'track.level', args: { t: 'int' }, label: 'LEVEL', noIcon: 'a bar', tip: (c, a) => (T(c, a) || c.tr).name + ' level, ' + C.fmt.db(/** @type {number} */ ((T(c, a) || c.tr).level)), when: (c, a) => !!T(c, a), value: { path: (c, a) => ['tracks', a.t, 'level'] }, gen: (c, r) => ({ t: tg(c, r), value: rnd(r, 101) }) },
  // MXA-88 (src/stellate88/Mix.h): a track's role; the master section (song.mix)
  { id: 'track.role', args: { t: 'int' }, label: 'ROLE', noIcon: 'a choice', when: (c, a) => !!T(c, a), tip: (c, a) => { const t = T(c, a) || c.tr, res = mixStat('role', a.t); return t.name + "'s role in the mix: " + (t.role || 'AUTO') + ((t.role || 'AUTO') === 'AUTO' && res ? ' (as ' + res + ')' : ''); },
    value: { path: (c, a) => ['tracks', a.t, 'role'], show: v => Math.max(0, ROLES().indexOf(v || 'AUTO')), unshow: i => ROLES()[i] || 'AUTO', choices: () => ROLES() }, gen: (c, r) => ({ t: tg(c, r), value: ROLES()[rnd(r, ROLES().length)] }) },
  ...MIXV.map(([k, label, short, tip, fmt]) => ({ id: 'mix.' + k, args: {}, label, short, noIcon: 'a slider', tip, value: { path: () => ['mix', k], fmt, prep: (/** @type {any} */ c) => c.s.mix ? [] : [O.set(['mix'], M.MIX_DEFAULTS())] }, gen: (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const n = /** @type {NumNode} */ (S.at(['mix', k])); return { value: n.min + rnd(r, n.max - n.min + 1) }; } })),
  ...MIXB.map(([k, label, icon, tip]) => ({ id: 'mix.' + k, args: {}, place: 'mix.' + k, toggles: true, label, short:label, icon, tip, on: (/** @type {CommandCtx} */ c) => mixOf(c.s)[k] !== 0, gen: () => ({}), run: (/** @type {CommandCtx} */ c) => A.mixOps(c.s, { [k]: mixOf(c.s)[k] !== 0 ? 0 : 1 }) })),
  { id: 'song.master', args: {}, label: 'MASTER', short: 'MASTER', noIcon: 'a number', tip: 'Master level', value: { path: () => ['master'] }, gen: (c, r) => ({ value: rnd(r, 101) }) },
  { id: 'mix.flat', args: {}, label: 'FLAT MIX', short: 'FLAT MIX', icon: 'init', tip: 'Every level 80, centred, no sends', gen: () => ({}),
    run: c => c.s.tracks.flatMap((q, i) => [O.set(['tracks', i, 'level'], 80), O.set(['tracks', i, 'pan'], 0), O.set(['tracks', i, 'sends'], [0, 0, 0])]) },
  // the effects
  { id: 'fx.type', place: 'fx.$k.type', args: { k: 'int', value: 'int|str' }, label: 'EFFECT TYPE', noIcon: 'a choice', tip: (c, a) => 'The effect in slot ' + 'ABCDEFGH'[a.k], when: (c, a) => !!FX(c.s)[a.k] && (a.value == null || D.FX_TYPES.includes(fxName(a.value))), whyNot: (c, a) => FX(c.s)[a.k] ? 'No effect called ' + a.value : 'A song has three effects, k 0 to 2',
    get: (c, a) => Math.max(0, D.FX_TYPES.indexOf((FX(c.s)[a.k] || {}).type)), opts: () => D.FX_TYPES.slice(),
    gen: (c, r) => ({ k: rnd(r, 3), value: rnd(r, D.FX_TYPES.length) }),
    run: (c, a) => fxName(a.value) === FX(c.s)[a.k].type ? [] : A.fxSlotOps(c.s, a.k, fxAs(c.s, a.k, fxName(a.value))) },
  { id: 'fx.init', args: { k: 'int' }, label: 'INIT THE EFFECT', icon: 'init', tip: 'Turn this effect off', gen: (c, r) => ({ k: rnd(r, 3) }), run: (c, a) => A.fxSlotOps(c.s, a.k, A.INIT.fx()) },
  { id: 'fx.ret', args: { k: 'int' }, label: 'EFFECT RETURN', short: 'TO MIX', noIcon: 'a slider', tip: 'How much of this effect reaches the mix. FEED still works at zero.', value: { path: (c, a) => ['fx', a.k, 'ret'] }, gen: (c, r) => ({ k: rnd(r, 3), value: rnd(r, 101) }) },
  { id: 'fx.boost', args: { k: 'int' }, label: 'RETURN BOOST', short: 'BOOST', noIcon: 'a slider', tip: 'More of this effect than its return gives, up to 24 dB: for a room louder than the part in it', value: { path: (c, a) => ['fx', a.k, 'boost'], fmt: v => Math.round(v * 10) / 10 + ' dB', def: 0, max: 24 }, gen: (c, r) => ({ k: rnd(r, 3), value: rnd(r, 25) }) },
  { id: 'fx.sync', args: { k: 'int' }, whyNot: 'This effect has no time to lock to the tempo', label: 'SYNC', short: 'SYNC', icon: 'metro', on: (c, a) => !!(FX(c.s)[a.k] || {}).sync, when: (c, a) => !!D.FX_SYNC[(FX(c.s)[a.k] || {}).type], tip: 'Lock the time to the tempo', gen: (c, r) => ({ k: rnd(r, 3) }),
    run: (c, a) => { const fx = FX(c.s)[a.k], ops = [O.set(['fx', a.k, 'sync'], fx.sync ? 0 : 1)]; if (fx.div == null) ops.push(O.set(['fx', a.k, 'div'], fxDiv(fx.type))); return ops; } },
  { id: 'fx.div', args: { k: 'int' }, label: 'SYNCED TIME', noIcon: 'a choice', tip: 'Its time as a length of the song. Choosing one locks it to the tempo', when: (c, a) => !!D.FX_SYNC[(FX(c.s)[a.k] || {}).type], whyNot: 'This effect has no time to lock to the tempo', value: { path: (c, a) => ['fx', a.k, 'div'], prep: (c, a) => FX(c.s)[a.k].sync ? [] : [O.set(['fx', a.k, 'sync'], 1)], choices: (c, a) => syncList(c, a).slice(), max: (c, a) => syncList(c, a).length - 1 }, gen: (c, r) => ({ k: rnd(r, 3), value: rnd(r, 8) }) },
  // the chain (3.1): each slot's FEED into the next slot that is on; the order, A B C unless set by hand (pinned); REVERB LAST sorts it
  { id: 'fx.feed', args: { k: 'int' }, label: 'FEED', short: 'FEED', noIcon: 'a slider', when: (c, a) => M.fxNext(c.s, a.k) >= 0,
    tip: (c, a) => { const n = M.fxNext(c.s, a.k); return 'How much of effect ' + 'ABCDEFGH'[a.k] + ' goes on into ' + (n >= 0 ? 'effect ' + 'ABCDEFGH'[n] + ' (' + FX(c.s)[n].type + '), the next in the chain' : 'the next effect in the chain'); },
    value: { path: (c, a) => ['fx', a.k, 'feed'], fmt: C.fmt.pct, def: 0 }, gen: (c, r) => { const ks = [0, 1, 2].filter(k => M.fxNext(c.s, k) >= 0); return ks.length ? { k: ks[rnd(r, ks.length)], value: rnd(r, 101) } : null; } },
  { id: 'fx.add', args: { value: 'int|str?' }, writes: ['fx', 'fxOrder', 'tracks.*.sends', 'groups.*.sends'], label: 'ADD A SHARED EFFECT', icon: 'plus', when: (c, a) => FX(c.s).length < M.MAX_FX && (a?.value == null || D.FX_TYPES.includes(fxName(a.value))), whyNot: (c, a) => a?.value != null && !D.FX_TYPES.includes(fxName(a.value)) ? 'No effect called ' + a.value : 'A song has ' + M.MAX_FX + ' shared effects at most', tip: 'One more place for an effect that every track can send to', gen: () => ({}),
    run: (c, a) => { const s = /** @type {any} */ (c.s), n = FX(s).length, off = Object.assign(A.INIT.fx(), { div: 0, feed: 0 });
      // (which effect: with that effect's own usual settings. None: an empty place)
      const fresh = a.value == null ? off : fxAs(/** @type {any} */ ({ fx: [off] }), 0, fxName(a.value)), more = (/** @type {any[]} */ l, /** @type {string} */ k) => (l || []).flatMap((x, i) => (x.sends || []).length <= n ? [O.set([k, i, 'sends'], Array.from({ length: n + 1 }, (_, j) => (x.sends || [])[j] || 0))] : []);
      return [O.set(['fx'], FX(s).concat([/** @type {any} */ (fresh)])), O.set(['fxOrder'], M.fxOrderOf(s).concat([n])), ...more(s.tracks, 'tracks'), ...more(s.groups, 'groups')]; } },
  { id: 'fx.order', args: { from: 'int', to: 'int' }, label: 'MOVE THE EFFECT', icon: 'hand', when: (c, a) => a.from >= 0 && a.to >= 0 && Math.max(a.from, a.to) < M.fxOrderOf(c.s).length && a.from !== a.to,
    tip: (c, a) => {
      const slot=M.fxOrderOf(c.s)[a.from];
      if (slot==null || !(a.to>=0 && a.to<M.fxOrderOf(c.s).length)) return 'Move an effect earlier or later in the chain';
      const order=fxMove(c.s,a.from,a.to), route=fxRoute({...c.s,fxOrder:order},slot);
      return 'Move '+'ABCDEFGH'[slot]+(a.to<a.from?' earlier. ':' later. ')+route.label+(route.to<0?'':' '+route.feed+'%');
    }, gen: (c, r) => { const from = rnd(r, 3); return { from, to: (from + 1 + rnd(r, 2)) % 3 }; },
    run: (c, a) => { const o = fxMove(c.s,a.from,a.to); return [O.set(['fxOrder'], o), O.set(['fxPin'], 1)]; } },
  { id: 'fx.reverbLast', args: {}, label: 'REVERB LAST', short: 'REVERB LAST', icon: 'mixReverbLast', on: c => reverbOrder(c.s).join() === M.fxOrderOf(c.s).join(), tip: 'Move reverbs to the end. Keep the other effects in their current order.',
    gen: () => ({}), run: c => { const o = reverbOrder(c.s); return o.join() !== M.fxOrderOf(c.s).join() ? [O.set(['fxOrder'], o), O.set(['fxPin'], 1)] : []; } },
  { id: 'track.width', args: { t: 'int' }, label: 'WIDTH', short: 'WIDTH', noIcon: 'a bar', when: (c, a) => !!T(c, a), tip: (c, a) => (T(c, a) || c.tr).name + ' width: 0 mono, 100 as is, 200 wide (mono sum kept)',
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
    gen: (c, r) => ({ t: tg(c, r), set: { level: rnd(r, 101) } }), run: (c, a) => { let s = c.s; const ops = /** @type {Op[]} */ ([]); for (const [key, v] of Object.entries(a.set)) { const x = HS().setOps(s, a.t, key, +v).ops; if (x.length) { ops.push(...x); s = O.applyAll(s, x); } } return ops; } },
  { id: 'fx.param', args: { j: 'int', k: 'int' }, label: 'EFFECT SETTING', noIcon: 'a slider', tip: (c, a) => (FX(c.s)[a.k] || {}).type + ' ' + ((D.FX_PARAMS[(FX(c.s)[a.k] || {}).type] || [])[a.j] || ''), value: { path: (c, a) => ['fx', a.k, 'p', a.j], choices: /** @type {NonNullable<CommandSpec['value']>['choices']} */ ((c, a) => { const q = fxDef(c.s, a); return q && q.list ? q.list.slice() : undefined; }) } /* (undefined: no list) */, gen: (c, r) => ({ k: rnd(r, 3), j: rnd(r, 4), value: rnd(r, 101) }) },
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
    if (o.path.length === at) Object.assign(made.get(key), o.value); else if (o.path.length === at + 1) made.get(key)[o.path[at]] = o.value; else out.push(o);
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
  { id: 'mix.smart', args: { eq: 'bool?', inserts: 'bool?' }, whyNot: 'SMART MIX is working', label: (c, a) => a.eq ? 'EQ EVERY TRACK' : 'SMART MIX', short: 'SMART MIX', icon: 'smartmix', when: () => !U.mix.busy, tip: (c, a) => a.eq ? 'Set each track\'s EQ from what it plays' : 'Listen to the song, then set each track\'s level, EQ and dynamics', gen: () => ({}),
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
// ======================================================================= THE STAGE (MIX's second view; docs/HIG.md 13)
// Every track a point on one stage: X LEFT-RIGHT (its pan), Y NEAR-FAR (its level: up is nearer, louder), Z DRY-WET (its
// send A, the main send); each 0..127. A track PLACE puts (PHONES or SPEAKERS) is the same point PLACE moves: LEFT-RIGHT
// is its azimuth in front of you (-90 to 90 degrees; past that it is PLACE's, behind), NEAR-FAR its distance (up is
// nearer), so MIX's stage and PLACE are one place seen twice. A track's automation is its path: the pattern in front's
// lanes (PAN, LEVEL, SEND A; placed, TRACK AZIMUTH and TRACK DISTANCE with SEND A), one round a pattern; REC makes it
// (mix.path), as a gesture of the point.
const STAGE_LANES = ['PAN', 'LEVEL', 'SEND A'];
const stageFront = {
  /** degrees to LEFT-RIGHT (the half in front) @param {number} az */ x: az => clamp(Math.round((clamp(az, -90, 90) + 90) / 180 * 127), 0, 127),
  /** LEFT-RIGHT to degrees @param {number} x */ az: x => Math.round(clamp(x, 0, 127) / 127 * 180 - 90) };
/** whether PLACE puts the track (its stage point is its PLACE) @param {Track} tr */
const placed = tr => !!tr && A.placeOf(tr).render !== 'OFF';
/** the lanes a track's stage point reads (-1: none) @param {Pattern | undefined} pat @param {boolean} pl */
const stageLanes = (pat, pl) => { const at = (/** @type {string} */ d) => pat ? pat.lanes.findIndex(l => l.dst === d) : -1; return pl ? [at(LANES[0]), at(LANES[1]), at('SEND A')] : STAGE_LANES.map(at); };
/** the stage's axis a to the lane's 0..127 @param {number} a @param {number} v @param {boolean} pl */
const stageToLane = (a, v, pl) => !pl || a === 2 ? clamp(Math.round(v), 0, 127) : a === 0 ? clamp(Math.round((stageFront.az(v) + 180) / 360 * 127), 0, 127) : axisToLane(1, 127 - v);
/** where a track stands on the stage by its own values (no lane) @param {Track} tr @returns {number[]} */
A.stageOwn = tr => { const pl = A.placeOf(tr), send = ((tr.sends || [])[0] || 0) / 100 * 127;
  return placed(tr) ? [stageFront.x(pl.az), 127 - placeAxes.y(pl.dist), send] : [((+(tr.pan ?? 0) || 0) + 100) / 200 * 127, (+(tr.level ?? 0) || 0) / 100 * 127, send].map(v => clamp(Math.round(v), 0, 127)); };
A.stageFront = stageFront;
C.defs('global', [
  { id: 'mix.path', args: { places: 'list' }, label: 'AUTOMATE ITS PLACE', short: 'REC', icon: 'rec', requires: ['track'],
    when: (c, a) => Array.isArray(a.places) && a.places.length >= 2 && c.pat.lanes.length + stageLanes(c.pat, placed(c.tr)).filter(j => j < 0).length <= 32,
    whyNot: () => 'Move the point first: what it did is the path', tip: 'The gesture on the stage becomes the track\'s automation, one pattern long',
    gen: (c, r) => ({ places: [{ x: rnd(r, 128), y: rnd(r, 128), z: 64, t: 0 }, { x: rnd(r, 128), y: rnd(r, 128), z: rnd(r, 128), t: 300 + rnd(r, 900) }, { x: rnd(r, 128), y: 64, z: 64, t: 1400 }] }),
    run: (c, a) => {
      let tt = 0; const g = /** @type {any[]} */ (a.places).filter(q => q && typeof q === 'object').map((q, i) => { tt = q.t != null ? +q.t : tt + (i ? +q.time || 0 : 0); return { p: [+q.x || 0, +q.y || 0, +q.z || 0], t: tt }; });
      if (g.length < 2) return [];
      const pl = placed(c.tr), len = Math.max(1, c.pat.len | 0), t0 = g[0].t, span = Math.max(1, g[g.length - 1].t - t0), vals = [0, 1, 2].map(() => /** @type {number[]} */ ([]));
      for (let i = 0; i < len; ++i) { const at = t0 + span * i / len; let k = 0; while (k < g.length - 2 && g[k + 1].t < at) ++k;
        const A0 = g[k], A1 = g[k + 1], f = clamp((at - A0.t) / Math.max(1, A1.t - A0.t), 0, 1);
        for (let ax = 0; ax < 3; ++ax) vals[ax].push(stageToLane(ax, A0.p[ax] + (A1.p[ax] - A0.p[ax]) * f, pl)); }
      Host.say(c.tr.name + ' moves on the stage: one round a pattern, ' + len + ' steps');
      const js = stageLanes(c.pat, pl), dst = pl ? [LANES[0], LANES[1], 'SEND A'] : STAGE_LANES, LP = ['tracks', c.t, 'patterns', c.p, 'lanes'], ops = /** @type {Op[]} */ ([]); let n = c.pat.lanes.length;
      js.forEach((j, ax) => { if (j >= 0) ops.push(O.set(LP.concat(j, 'vals'), vals[ax])); else ops.push(O.insert(LP, n++, { dst: dst[ax], vals: vals[ax], play: 'LOOP', on: 1 })); });
      return ops; } },
  { id: 'mix.wander', args: { seed: 'int?' }, label: 'WANDER', short: 'WANDER', icon: 'random', requires: ['track'],
    when: c => c.pat.lanes.length + stageLanes(c.pat, placed(c.tr)).filter(j => j < 0).length <= 32, whyNot: () => 'The pattern holds 32 lanes',
    tip: 'Automation that drifts the track round its place on the stage, one pattern long',
    gen: (c, r) => ({ seed: rnd(r, 9999) }),
    run: (c, a) => { let n = (a.seed != null ? a.seed | 0 : ++stageWanders * 7919) % 2147483646 + 1; const r = () => { n = (n * 16807) % 2147483647; return (n & 0xffff) / 65536; };
      const home = A.stageOwn(c.tr), reach = [28, 22, 24], pl = [{ x: home[0], y: home[1], z: home[2], t: 0 }];
      for (let i = 1; i < 6; ++i) pl.push({ x: clamp(Math.round(home[0] + (r() * 2 - 1) * reach[0]), 0, 127), y: clamp(Math.round(home[1] + (r() * 2 - 1) * reach[1]), 0, 127), z: clamp(Math.round(home[2] + r() * reach[2]), 0, 127), t: i * 1000 });
      pl.push({ x: home[0], y: home[1], z: home[2], t: 6000 }); // (and home again, so the round loops without a jump)
      return /** @type {RunnableCommand} */ (C.get('mix.path')).run(c, { places: pl }); } },
]);
let stageWanders = 0; // (mix.wander with no seed: another drift each time)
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
  const s = c.s, plays = s.tracks.map((_, t) => t).filter(t => s.tracks[t].patterns.some(p => p?.notes?.length)), /** @type {any[]} */ l = [];
  if (plays.length < 3) return l;
  const bass = plays.find(t => s.tracks[t].mode !== 3 && (s.tracks[t].role === 'BASS' || /\bbass\b/i.test(s.tracks[t].name))), kick = A.kickOf(s, bass);
  if (bass != null && kick && !A.inserts(s.tracks[bass]).some(x => x?.key === kick.key)) {
    l.push({ command: 'insert.makeRoom', args: { t: bass }, why: 'The bass and the kick are both low. The bass can dip when the kick hits.' });
  }
  if (plays.every(t => s.tracks[t].level === s.tracks[plays[0]].level)) l.push({ command: 'mix.smart', args: {}, why: 'Every track is at the same level.' });
  return l;
});
})();
