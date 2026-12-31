// STELLATE 88 core: AN EFFECT AS A MODULE OF A RACK (docs/RACKS.md, "Effects as modules"). Every effect there
// is, by one adapter. What an effect is called, its settings, their ends, their words and where they start are
// read from the effect's own description, and nothing of it is written again here:
//   the machine's inserts     S88.INSERT_TYPES (ui/model.js); in the engine "fx:NOISE GATE" (src/stellate88/UnitFx.cpp)
//   the factory's microcode   S88Micro.OWN, from ui/spl/effects; in the engine "fx:program" with its program
//   one of the song's own     a design made with MUSIC EFFECT; its program is copied into the module
// The module is a MODEL of the rack's (os/core/rack-net.js), so it is patched, turned and undone as they are:
//   MODEL         unit "fx:NOISE GATE"; PATCH: which of its modes. An own effect keeps { program } in its config
//   in_l, in_r    the sound in (the left alone is both); in_key: what a COMPRESSOR or a VOCODER listens to
//   i_ID          a setting, by its id in the effect's description (never its place or its label, which may change): its
//                 knob, and a jack where a voltage makes sense. i_mix: from dry to the effect
//   out_l, out_r  the sound out
// This file draws nothing: it says how the panel is divided, and ui/kit/rack-*.js draws it as any other.
(function () {
'use strict';
/** @typedef {any} Any */
const root = /** @type {Any} */ (typeof window !== 'undefined' ? window : globalThis);
const M = () => root.S88, MC = () => root.S88Micro, S = () => root.S88Racks;
/** a slot is ten nanoseconds a sample: an effect of eight is heavy, and a track runs four (as in UnitFx.h) */
const HEAVY = 8, MOST = 4, JACKS = 8;
const FULL = 'This rack has four heavy effects, Drone Labs or Machine Builders, the most it can run. Take one out, or choose a lighter one';
const CROWDED = 'The racks of this track have four heavy effects, Drone Labs or Machine Builders, the most a track can run. Take one out, or choose a lighter one';
/** the shelves of the drawer, in their order, and the colour of the plates on each */
const KINDS = /** @type {[string, string][]} */ ([
  ['space', '#27406b'], ['echo', '#3a5f73'], ['modulation', '#4d3f7a'], ['drive', '#a8472c'],
  ['dynamics', '#2f5a45'], ['filter', '#1f5f78'], ['pitch', '#7a3f63'], ['rhythm', '#7a5a1e'],
  ['wear', '#5c4a3a'], ['spectral', '#3b3f8a'], ['string', '#6a5a2c'],
]);
const plateOf = (/** @type {string} */ kind) => (KINDS.find(k => k[0] === kind) || ['', '#1f5c4a'])[1];
const slug = (/** @type {string} */ s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const isFx = (/** @type {Any} */ unit) => /^fx:/.test(String(unit || ''));
/** one that stands once for its track, whatever plays on it: an effect, and a lab (UnitDrone.cpp, UnitFourth.cpp), which is as heavy as one can be */
const HELD = /^(dronelab|fourthhand)$/, once = (/** @type {Any} */ unit) => isFx(unit) || HELD.test(String(unit || '')) || unit === 'eightyfive'; // (the last is tracks of the engine's, and light: UnitEighty.cpp)
const slotsOf = (/** @type {number} */ cycles) => Math.ceil(cycles / 30);
const copy = (/** @type {Any} */ x) => JSON.parse(JSON.stringify(x));

// ================================================================ an effect's own words, as a module needs them
/** a number and its unit, as a person reads them @param {number} x @param {string} unit */
const tell = (x, unit) => {
  const big = unit === 'Hz' && Math.abs(x) >= 1000, y = big ? x / 1000 : x, a = Math.abs(y);
  const digits = a >= 100 ? 0 : a >= 10 ? 1 : 2, name = big ? 'kHz' : unit;
  return +y.toFixed(digits) + (/^(%|x|:1|)$/.test(name) ? name : ' ' + name);
};
/** what 0 to 100 stands for, along a line or by equal ratios @param {number} lo @param {number} hi @param {boolean} exp */
const along = (lo, hi, exp) => (/** @type {number} */ v) => (exp ? lo * Math.pow(hi / lo, v / 100) : lo + (hi - lo) * v / 100);
/** a setting's real number, where S88.FX_CUBE says one: "cutoff cut exp 20 18000 Hz" @param {string} rule */
const scaleOf = rule => {
  const w = rule.split(' '); if (w.length < 6) return null;
  const at = along(+w[3], +w[4], w[2] === 'exp');
  return (/** @type {number} */ v) => tell(at(v), w[5]);
};
const percent = (/** @type {number} */ v) => tell(v, '%'); // (a setting with no quantity of its own: how far along it is)
/** the settings of an insert: { id, port (the engine's), name, def, list, first (its main one), tell }. One that reaches
 * outside a rack, to another track, is left as it starts @param {Any} t */
const ofInsert = t => {
  const rules = /** @type {string[]} */ (M().FX_CUBE[t.name] || []), id = (/** @type {string} */ r) => r.split(' ')[0];
  return t.params.map((/** @type {Any} */ q, /** @type {number} */ k) => ({
    id: q.id, port: 'p' + (k + 1), name: q.label, def: q.def, list: q.list || null,
    first: !!rules[0] && id(rules[0]) === q.id, tell: scaleOf(rules.find(r => id(r) === q.id) || '') || percent,
  }));
};
/** what a program's script says of its knobs: control TIME "Time" exp 20 2000 "ms", and the marks of a choice
 * @param {string} text */
const said = text => {
  const out = /** @type {Record<string, Any>} */ ({});
  for (const m of text.matchAll(/^\s*control (\w+) "[^"]*" (\w+) (-?[\d.]+) (-?[\d.]+) "([^"]*)"/gm))
    out[m[1]] = { scale: m[2], lo: +m[3], hi: +m[4], unit: m[5], marks: [] };
  for (const m of text.matchAll(/^\s*(?:control (\w+) "[^"]*" switch\b|switch (\w+) ")/gm))
    out[m[1] || m[2]] = { scale: 'switch', lo: 0, hi: 1, unit: '', marks: [] };
  for (const m of text.matchAll(/^\s*mark (\w+) (-?[\d.]+) "([^"]*)"/gm)) if (out[m[1]]) out[m[1]].marks.push([+m[2], m[3]]);
  return out;
};
const scale = (/** @type {Any} */ c) => along(c.lo, c.hi, /^(exp|powers)$/.test(c.scale));
/** the places of a program's knob that stands in one of a few, by their marks; null for one that goes anywhere
 * @param {Any} c */
const places = c => {
  if (c.scale === 'switch') return ['OFF', 'ON'];
  if (!/^(choice|steps)$/.test(c.scale)) return null;
  const last = Math.round(c.hi - c.lo), at = scale(c);
  return Array.from({ length: last + 1 }, (_, k) => {
    const mark = c.marks.find((/** @type {Any} */ q) => Math.abs(q[0] - k * 100 / last) < 1);
    return mark ? mark[1] : tell(at(k * 100 / last), c.unit);
  });
};
/** the settings of a program @param {Any} p */
const ofProgram = p => {
  const says = said(String(p.spl || ''));
  return (p.knobs || []).slice(0, 16).map((/** @type {string} */ name, /** @type {number} */ k) => {
    const c = says[name], list = c ? places(c) : null, by = list ? 100 / (list.length - 1) : 1;
    const def = (p.defaults || [])[k] ?? 50;
    // (by: what a place of the list is to the engine, which has every knob of a program from 0 to 100)
    return { id: slug(name), port: 'p' + (k + 1), name, def: Math.round(def / by * 1e6) / 1e6, list, by,
      first: k === 0, tell: c && c.unit ? (/** @type {number} */ v) => tell(scale(c)(v), c.unit) : percent };
  }).map((/** @type {Any} */ q) => (q.list ? { ...q, def: Math.round(q.def) } : q));
};
/** a program as the engine reads it: without its drawing, its script and its words @param {Any} p */
const bare = p => {
  const { graph: _g, spl: _s, about: _a, tool: _t, face: _f, ...rest } = p; return copy(rest);
};

// ================================================================ the effects
const ofType = (/** @type {Any} */ t) => ({
  name: t.name, unit: 'fx:' + t.name, kind: t.kind || 'space', about: t.help || '', settings: ofInsert(t),
  modes: t.modes ? t.modes.filter((/** @type {string} */ m) => m !== 'OWN') : null, // (a recording: an insert's only)
  mix: t.mix != null ? t.mix : 100, key: !!t.keyed || !!t.key,
  // P: its settings as they are, for one whose price they change (MULTIMODE's DRIVE). Else as it starts
  cost: (/** @type {number} */ mode, /** @type {number[]} */ p = t.params.map((/** @type {Any} */ q) => q.def)) =>
    M().LABS?.[t.name] ? 1536 :
      M().insertCost({ micro: [] }, { type: t.name, mode, p }),
});
const ofProg = (/** @type {Any} */ p, /** @type {string} */ kind) => ({
  name: p.name, unit: 'fx:program', kind, about: p.about || '', settings: ofProgram(p),
  modes: null, mix: null, program: bare(p),
  key: (p.code || []).some((/** @type {Any[]} */ c) => c[0] === 'BSIDE'), cost: () => MC().verify(p).cost,
});
const kept = new Map(), read = new WeakMap(); // (by name, and by program)
/** the machine's effect called NAME, or null: { name, unit, kind, about, settings, modes, mix (null: it has its
 * own), key, cost(mode) }. ADVANCE NOTICE is late by the tempo, which a rack is not told @param {string} name */
const of = name => {
  const n = String(name).toUpperCase(); if (kept.has(n)) return kept.get(n);
  const t = M().INSERT_TYPES.find((/** @type {Any} */ q) => q.name === n), own = (MC().OWN || {})[n];
  const d = t ? (t.idle || n === 'OFF' || n === 'USER' || n === 'LOOPLAB' || n === 'ADVANCE NOTICE' ? null : ofType(t))
    : own ? ofProg(own, (MC().OWN_KINDS || {})[n] || 'filter') : null;
  if (d) kept.set(n, d); return d;
};
/** why one of the song's own cannot be a module, or '' @param {Any} p */
const bad = p => {
  if (!p || p.error || !(p.code || []).length) return 'It does not run yet';
  if ((p.irs || []).some((/** @type {Any[]} */ q) => !String(q[0]).startsWith('@'))) return 'It uses a recording, which a rack cannot reach';
  const v = MC().verify(p); return v.ok ? '' : v.error;
};
/** the song's own effects @param {Any} song */
const mine = song => ((song || {}).micro || []).filter((/** @type {Any} */ p) => p && p.tool === 'MUSIC EFFECT' && !of(p.name));
/** every effect a rack may have; SONG's own after the machine's @param {Any} [song] */
const all = song => [
  ...M().INSERT_TYPES.map((/** @type {Any} */ t) => of(t.name)), ...Object.keys(MC().OWN || {}).map(of),
  ...mine(song).filter((/** @type {Any} */ p) => !bad(p)).map((/** @type {Any} */ p) => ofProg(p, 'yours')),
].filter(Boolean);
/** the effect a MODEL node is, from its unit's name or the program in it @param {Any} n */
const ofNode = n => {
  if (!n || !isFx(n.unit)) return null; if (n.unit !== 'fx:program') return of(n.unit.slice(3));
  const p = n.config && n.config.program; if (!p) return null;
  if (!read.has(p)) read.set(p, ofProg(p, 'yours')); return read.get(p);
};

// ================================================================ the module
/** whether a voltage can turn a setting: anything along a line, and a switch of two; not a list of lengths */
const turns = (/** @type {Any} */ q) => !q.list || q.list.length === 2;
/** its settings with their nodes' names; MIX the last, where the effect has none itself @param {Any} d */
const settings = d => {
  let left = JACKS;
  const list = d.settings.map((/** @type {Any} */ q, /** @type {number} */ i) => ({ ...q, node: 'i_' + slug(q.id), jack: !M().LABS?.[d.name]?.fields[i][3] && turns(q) && left-- > 0 }));
  if (d.mix != null) list.push({ id: 'mix', port: 'mix', name: 'MIX', def: d.mix, list: null, node: 'i_mix', jack: true, tell: percent });
  return list;
};
const INS = [['in_l', 'left', 'IN L'], ['in_r', 'right', 'IN R'], ['in_key', 'key', 'KEY']];
const OUTS = [['out_l', 'sound', 'OUT L'], ['out_r', 'other', 'OUT R']];
const modeOf = (/** @type {Any} */ n) => Math.max(0, Math.round((n.p && +n.p.patch) || 0));
/** each setting of the effect N at the most it is ever given: by its knob, a corner of a cube, a move or a cord, as
 * the engine reckons it (Graph.cpp, compile) @param {Any} g @param {Any} n @param {Any} d */
const topOf = (g, n, d) => {
  const top = /** @type {number[]} */ ([]);
  for (const q of d.settings) {
    const m = g.nodes.find((/** @type {Any} */ x) => x.type === 'MODEL IN' && x.mod === n.mod && x.port === q.id);
    if (!m) continue; const key = m.id + '.v', most = q.list ? q.list.length - 1 : 100;
    const move = (g.moves || []).find((/** @type {Any} */ x) => x.node === m.id && x.param === 'v');
    const corners = ((g.cube || {}).corners || []).map((/** @type {Any} */ c) => c && c[key]).filter((/** @type {Any} */ v) => v != null);
    const wired = move || g.wires.some((/** @type {Any} */ w) => w.to === m.id);
    top[+q.port.slice(1) - 1] = wired ? most : Math.max((m.p && m.p.v) ?? q.def, ...corners);
  }
  return top;
};
const isHeavy = (/** @type {Any} */ g, /** @type {Any} */ n) => {
  if (HELD.test(n.unit)) return true;
  const d = ofNode(n); return !!d && slotsOf(d.cost(modeOf(n), topOf(g, n, d))) >= HEAVY;
};
/** how many heavy effects graph G has @param {Any} g */
const heavy = g => g.nodes.filter((/** @type {Any} */ n) => n.type === 'MODEL' && isHeavy(g, n)).length +
  g.nodes.flatMap((/** @type {Any} */ n) => n.fx || []).filter((/** @type {Any} */ x) => of(x.type) && slotsOf(of(x.type).cost(x.mode || 0, x.p)) >= HEAVY).length;
/** the designs track T of SONG plays or has hung on it as effects, each as often as it is there @param {Any} song @param {number} t */
const onTrack = (song, t) => {
  const tr = song.tracks[t] || {}, at = /** @type {number[]} */ ([]);
  for (const o of (tr.patch || {}).ops || []) if (o && o.type === 'TABLE' && o.live)
    at.push(((song.tables || []).find((/** @type {Any} */ x) => x.name === o.table) || {}).design ?? -1);
  for (const x of tr.inserts || []) if (x && x.type === 'USER') at.push(x.prog ?? -1);
  return at;
};
/** why design PROG may not come to be graph G, or '': all the racks of a track share its four heavy effects. TO: a track
 * it is put on, beside what is there @param {Any} song @param {number} prog @param {Any} g @param {number} [to] */
const crowded = (song, prog, g, to) => {
  const n = g ? heavy(g) : 0, graph = (/** @type {number} */ k) => ((song.micro || [])[k] || {}).graph;
  if (!n) return '';
  const full = song.tracks.some((/** @type {Any} */ _, /** @type {number} */ t) => {
    const at = onTrack(song, t); if (t === to) at.push(prog);
    if (!at.includes(prog)) return false;
    return at.reduce((sum, k) => sum + (k === prog ? n : graph(k) ? heavy(graph(k)) : 0), 0) > MOST;
  });
  return full ? CROWDED : '';
};
/** the module put on graph G: { unit: "fx:NOISE GATE", mod, id, x, y, face, row, patch (its mode), config }. '' or why not
 * @param {Any} g @param {Any} a */
const add = (g, a) => {
  const name = String(a.unit).slice(3).toUpperCase(), given = a.config && a.config.program;
  const own = given || !of(name) && mine((M() || {}).song).find((/** @type {Any} */ q) => String(q.name).toUpperCase() === name);
  if (!own && !of(name)) return 'There is no effect called ' + name;
  if (own && bad(own)) return bad(own);
  const d = own ? ofProg(own, 'yours') : of(name), mode = d.modes ? Math.max(0, Math.min(d.modes.length - 1, a.patch | 0)) : 0;
  const mod = String(a.mod || '').trim().toUpperCase().slice(0, 16).trim() || d.name.slice(0, 16), p = String(a.id); let y = a.y | 0;
  if (!/^[A-Za-z0-9_-]{1,16}$/.test(p) || g.nodes.some((/** @type {Any} */ n) => n.id.startsWith(p + '.')))
    return p + ' is no name for a module, or is one already';
  if (slotsOf(d.cost(mode)) >= HEAVY && heavy(g) >= MOST) return FULL;
  const node = (/** @type {string} */ part, /** @type {string} */ type, /** @type {Any} */ o) => {
    const n = S().add(g, MC().NODES, { type, id: p + '.' + part, mod, x: a.x, y, face: a.face, row: a.row, ...o });
    y += 30; return n;
  };
  const m = node('model', 'MODEL', d.modes ? { knobs: { patch: 'MODE' } } : {});
  m.unit = own ? 'fx:program' : 'fx:' + d.name;
  if (own) m.config = { program: bare(own) };
  if (d.modes) m.p = { patch: mode };
  for (const [id, port, label] of INS) if (port !== 'key' || d.key) node(id, 'MODEL IN', { ins: { in: label } }).port = port;
  for (const q of settings(d)) {
    const n = node(q.node, 'MODEL IN', { knobs: { v: q.name }, ...(q.jack ? { ins: { in: q.name } } : {}) });
    n.port = q.id; n.p = { v: q.def };
  }
  for (const [id, port, label] of OUTS) node(id, 'MODEL OUT', { outs: { out: label } }).port = port;
  if (g.case) root.S88RackCase.place(g, { mod, group: 'EFFECT', plate: plateOf(d.kind), plus: 40 + 5 * slotsOf(d.cost(mode)) });
  return '';
};
/** the unit a MODEL node is, as os/core/rack-net.js asks, from the effect's description alone: every effect has the
 * same few inputs (UnitFx.cpp, declare). Of a setting: TO, the engine's name of it; of a list, BY, what a place is to
 * the engine, how far a volt moves it and how far its knob goes @param {Any} n */
const unit = n => {
  const d = ofNode(n); if (!d) return null;
  const port = (/** @type {string} */ name, /** @type {Any} */ o) => ({ name, unit: '', lo: 0, hi: 100, def: 0, audio: true, log: false, ...o });
  return { name: d.unit, life: 'instrument', port: [], out: OUTS.map(o => ({ name: o[1] })),
    in: [...INS.map(i => port(i[1], { lo: -1, hi: 1 })), ...settings(d).map((/** @type {Any} */ q) => {
      const last = q.list ? q.list.length - 1 : 0, by = q.by || 1;
      return port(q.id, { def: q.def, to: q.port, ...(q.list ? { by, volt: last * by / 100, reach: [0, last] } : {}) });
    })] };
};
/** the slot of the patch it is: { unit, config } @param {Any} n @param {Any} [o] { scale, key } */
const slot = (n, o = {}) => {
  const d = ofNode(n); if (!d) return { unit: n.unit }; const c = /** @type {Any} */ ({});
  if (M().LABS?.[d.name]) {
    c.lab=d.name;
    c.p=M().insert({type:d.name}).p;
    c.cv=[];
    if(n.config?.rows) c.rows=n.config.rows;
    if(n.config?.labClock) c.labClock=n.config.labClock;
  }
  if (d.modes) c.mode = modeOf(n); if (d.program) c.program = d.program;
  if (o.scale) { c.scale = o.scale; c.key = o.key || 0; }
  return { unit: c.lab ? 'fx:lab' : d.unit, ...(Object.keys(c).length ? { config: c } : {}) };
};

// ================================================================ its panel
/** the colour of a knob's cap, by what it turns, as the other modules have it */
const CAPS = /** @type {[RegExp, string][]} */ ([
  [/^RES|FEEDBACK|^REGEN|^RING$|^Q$/, 'red'], [/DRIVE|FUZZ|^GAIN|SUSTAIN|SATUR|FOLD$|^BOOST/, 'orange'],
  [/DECAY|TIME|SIZE|LENGTH|RELEASE|^SWELL/, 'green'], [/RATE|DEPTH|SPEED|WOW|SWAY|SWEEP|MOVE|DRIFT|^MOD$/, 'violet'],
  [/CUTOFF|FREQ|TONE|DAMP|^LOW|^HIGH|COLOU?R|DULL|CORNER/, 'navy'], [/^MIX|LEVEL|OUTPUT|MASTER/, 'black'],
]);
/** what the knobs of node N show, by their params; null for a node of no effect @param {Any} g @param {Any} n */
const dials = (g, n) => {
  if (n.type !== 'MODEL' && n.type !== 'MODEL IN') return null;
  const m = n.type === 'MODEL' ? n : g.nodes.find((/** @type {Any} */ x) => x.type === 'MODEL' && x.mod === n.mod);
  const d = ofNode(m); if (!d) return null;
  const choice = (/** @type {string[]} */ names, /** @type {number} */ def) => ({ def, unit: '', low: 0, high: names.length - 1, names });
  if (n.type === 'MODEL') return d.modes ? { patch: choice(d.modes, 0) } : null;
  const list = settings(d), q = list.find((/** @type {Any} */ x) => x.id === n.port); if (!q) return null;
  if (q.list) return { v: choice(q.list, q.def) };
  const main = list.find((/** @type {Any} */ x) => x.first && !x.list) || list.find((/** @type {Any} */ x) => !x.list);
  const cap = CAPS.find(c => c[0].test(q.name));
  return { v: { def: q.def, unit: '', low: 0, high: 100, curve: 'lin', size: q === main ? 'md' : 'sm',
    cap: cap ? cap[1] : 'pale', tell: q.tell } };
};
/** the sections of its panel, as S88RackCase.layout reads a face's: its settings, in two columns when they are
 * many, then the voltages that turn them, the sound in and the sound out @param {Any} n its MODEL node */
const face = n => {
  const d = ofNode(n); if (!d) return null; const list = settings(d);
  const is = (/** @type {(p: Any) => boolean} */ f) => ({ test: (/** @type {string} */ _, /** @type {Any} */ p) => !!p && f(p) });
  const jack = (/** @type {RegExp} */ part) => is(p => !!p.jack && part.test(p.jack.node));
  const late = new Set(list.length > 6 ? list.slice(Math.ceil(list.length / 2)).map((/** @type {Any} */ q) => q.name.slice(0, 10)) : []); // (as faceNames cuts it)
  const knobs = [[['', is(p => !p.jack && !late.has(p.name))]], ...(late.size ? [[['', is(p => !p.jack)]]] : [])];
  const cv = ['CV IN', jack(/\.i_/)], sound = [['SOUND IN', jack(/\.in_/)], ['SOUND OUT', jack(/\.out_/)]];
  const wide = list.filter((/** @type {Any} */ q) => q.jack).length > 4;
  return { cols: [...knobs, ...(wide ? [[cv], sound] : [[cv, ...sound]])] };
};

// Display five knobs. Leave the other named ports and any cables in the graph.
/** @param {Any} m */
function front(m) {
  const d=ofNode(m.fx);
  if (!d || !M().LABS?.[d.name]) return m;
  const visible=settings(d).filter((/** @type {Any} */ q, /** @type {number} */ i)=>i<4 || q.id==='mix');
  return {...m, knobs:m.knobs.filter((/** @type {Any} */ k)=>visible.some((/** @type {Any} */ q)=>k.node.endsWith('.'+q.node)))};
}
/** Read or edit an isolated graph copy, including a preset as a single edit.
 * @param {Any} g @param {string} mod @param {Any} [edit] */
function labSlot(g,mod,edit) {
  const nodes=g?.nodes.filter((/** @type {Any} */ n)=>n.mod===mod);
  const model=nodes?.find((/** @type {Any} */ n)=>n.type==='MODEL');
  const d=ofNode(model);
  if (!d || !M().LABS?.[d.name]) return null;
  const ports=new Map(nodes.filter((/** @type {Any} */ n)=>n.type==='MODEL IN').map((/** @type {Any} */ n)=>[n.port,n]));
  const x=M().insert({type:d.name});
  if(model.config?.rows) x.rows=model.config.rows.slice();
  if(model.config?.labClock) x.labClock=model.config.labClock.slice();
  const list=settings(d);
  for (const [i,q] of list.entries()) {
    const value=ports.get(q.id)?.p?.v ?? q.def;
    if (q.id==='mix') x.mix=value;
    else x.p[i]=value;
  }
  if (!edit) return x;
  if (edit.rows) model.config={...model.config,rows:edit.rows.slice()};
  if (edit.labClock) model.config={...model.config,labClock:edit.labClock.slice()};
  if (edit.p) x.p=edit.p.slice();
  if (edit.k!=null) x.p[edit.k]=edit.value;
  if (edit.mix!=null) x.mix=edit.mix;
  if (x.p.length!==d.settings.length || M().labCost(d.name,x.p)>1536) return null;
  for (const [i,q] of list.entries()) {
    const v=q.id==='mix'?x.mix:x.p[i];
    const n=ports.get(q.id);
    if (n) n.p.v=v;
    else if (v!==q.def) {
      // Rack saved before the extra fields were added.
      const id=model.id.replace(/\.model$/,'.'+q.node);
      const next=S().add(g,MC().NODES,{type:'MODEL IN',id,mod,x:model.x,y:model.y,knobs:{v:q.name}});
      next.port=q.id; next.p={v};
    }
  }
  return x;
}

// ================================================================ in the drawer
/** a line of capitals as a sentence @param {string} s */
const sentence = s => {
  const t = s.trim(), u = t === t.toUpperCase() ? t.toLowerCase() : t;
  return (u.charAt(0).toUpperCase() + u.slice(1)).replace(/([^.!?])$/, '$1.');
};
/** every effect as an entry of the drawer: what S88Racks.addModule makes a module of @param {Any} [song] */
const defs = song => all(song).map((/** @type {Any} */ d) => ({
  lib: 'euro-effects', fn: 'effect', title: 'EURO ' + d.name, args: [JSON.stringify(d.name)], group: 'EFFECT',
  kind: d.kind, about: sentence(d.about || d.name), heavy: slotsOf(d.cost(0)) >= HEAVY,
}));
root.S88RackFx = { front, labSlot, KINDS, HEAVY, MOST, FULL, CROWDED, isFx, once, crowded, of, ofNode, all, add, unit, slot, heavy, isHeavy, modeOf, dials, face, defs, slotsOf };
})();
