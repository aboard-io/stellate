// STELLATE 88 core: A RACK AMONG THE MODELS (docs/RACK-CUBE.md). A rack's modules are one program that each voice runs. A
// module that is a model, a bow, a string, a wooden body, a whole NEURON patch, is not in that program: it is a unit of
// the engine's (src/stellate88/Unit.h), standing beside it. So a rack that has one is played as a NEURON patch: the rack
// is one slot of it, each model another, a cord from a model to a model a cable or a joint, a cord between a model and an
// ordinary module a cable to one of the rack's eight SENDs or RECEIVEs. The song keeps only the rack; netOf() makes the patch
// each time the engine is given the song (os/core/hosts.js).
//   MODEL        the unit: { unit: "bow", config }; patch: which shipped patch, for NEURON
//   MODEL IN     one of its inputs: { port: "force" }, V its knob in the unit's own numbers, AMT how far a cord moves it
//   MODEL OUT    one of its outputs
//   JOINT IN     where something is joined to it (KIND 0: hold, or turn between a mover of wood and a mover of air)
//   JOINT OUT    what it is joined to others by. A cord between two joints is not a signal: each end feels the other,
//                and a JOINT IN takes as many as are put in it
// A model's node belongs to its module (n.mod), and a module has one MODEL.
(function () {
'use strict';
const root = typeof window !== 'undefined' ? window : globalThis;
/** @returns {Record<string, MicroNodeType>} */ const NT = () => root.S88Micro.NODES;
/** @returns {S88RackPassesTypedApi} */ const P = () => Reflect.get(root, 'S88RackPasses');
const U = () => root.S88NetUnits;
/** @returns {S88RackFxTypedApi | undefined} */ const FX = () => Reflect.get(root, 'S88RackFx');
/** @returns {S88WholesTypedApi | undefined} */ const W = () => Reflect.get(root, 'S88Wholes');
/** @param {object} o @returns {S88RacksTypedApi} */ const racksOf = o => Reflect.get(o, 'S88Racks');
const R = () => racksOf(root);
/** @param {MicroNode | null | undefined} n */
const isTrackNode = n => { const tr = Reflect.get(root, 'S88RackTracks'); return !!(tr && typeof tr.isTrack === 'function' && tr.isTrack(n)); };
/** the unit a MODEL node is; an effect's by its own description (os/core/rack-fx.js) @param {MicroNode} n @returns {RackNetUnit | null} */
const unitOf = n => { const f = FX(); return f && f.isFx(n.unit) ? f.unit(n) : U().get(n.unit || ''); };
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const CABLES = 8, MODELS = 2, /* (how loud a rack with models is: its print, which sets another's, cannot hear them) */ KINDS = ['', 'hold', 'spring', 'turn'], round = (/** @type {number} */ x) => +x.toPrecision(7);
const has = (/** @type {MicroGraph | null | undefined} */ g) => !!(g && g.nodes && g.nodes.some(n => n.type === 'MODEL'));
const own = (/** @type {MicroNode} */ n, /** @type {string} */ k) => { const def = NT()[n.type], q = def?.params.find(x => x[0] === k); return n.p && n.p[k] != null ? +n.p[k] : q ? +q[1] : 0; };
const tie = (/** @type {MicroNode | null | undefined} */ n) => !!n && (n.type === 'JOINT IN' || n.type === 'JOINT OUT');

// ---- a value along an input's reach, 0 to 1, as the engine has it (unit::toNorm), and what a cord of 1 does there
const norm = (/** @type {RackNetUnitInput} */ i, /** @type {number} */ v) => clamp(i.log ? Math.log(clamp(v, i.lo, i.hi) / i.lo) / Math.log(i.hi / i.lo) : (v - i.lo) / (i.hi - i.lo), 0, 1);
const span = (/** @type {RackNetUnitInput} */ i) => (!i.log && i.lo < 0 ? 0.5 : 1);
/** the amount of a cable that makes 1 at a jack: an octave where the input is a pitch or a frequency, else all of its reach (half, from the middle, when it goes both ways) */
const unitAmount = (/** @type {RackNetUnitInput} */ i) => (i.volt != null ? i.volt : i.unit === 'semitones' ? 12 / (i.hi - i.lo) / span(i) : i.unit === 'Hz' && i.log ? 1 / Math.log2(i.hi / i.lo) : 1);

// ---- a model's module: a knob and a jack for each input, a jack for each output and each place it can be joined
/** @type {Record<string, [string, number]>} */
const SHOWN = { semitones: ['st', 1], times: ['x', 1], 'of the length': ['%', 100], 'of a period': ['%', 100], '': ['', 1] };
/** where a port's jack is: what is played has one going in; a bow, a crowd, or a string's far end one going out @param {RackNetUnit} u @param {NetUnit['port'][number]} p @returns {string[]} */
const sides = (u, p) => (p.role === 'law' || p.name === 'air' ? ['out'] : /^(bridge|end)$/.test(p.name) && u.port.some(q => q.name === 'contact') ? ['out'] : ['in']);
/** the module UNIT made on graph G: { mod, id (the start of its nodes' names), x, y, face, row, config }. '' or why not @param {MicroGraph} g @param {object} a */
const add = (g, a) => {
  const f = FX(), unit = Reflect.get(a, 'unit');
  if (f && f.isFx(unit)) return f.add(g, a);
  const u = U().get(String(unit)); if (!u || u.name === 'rack') return 'There is no model called ' + String(unit);
  const cfg = Reflect.get(a, 'config');
  if (cfg != null && (typeof cfg !== 'object' || JSON.stringify(cfg).length > 200000)) return 'A model\'s config is a patch';
  const mod = String(Reflect.get(a, 'mod') || '').trim().toUpperCase().slice(0, 16).trim() || u.name.toUpperCase().slice(0, 16);
  const p = String(Reflect.get(a, 'id')), S = R();
  let y = Number(Reflect.get(a, 'y')) | 0;
  if (!/^[A-Za-z0-9_]{1,16}$/.test(p) || g.nodes.some(n => n.id.startsWith(p + '.'))) return p + ' is no name for a module, or is one already';
  const ax = Reflect.get(a, 'x'), face = Reflect.get(a, 'face'), row = Reflect.get(a, 'row');
  const node = (/** @type {string} */ part, /** @type {string} */ type, /** @type {object} */ o) => {
    const n = S.add(g, NT(), { type, id: p + '.' + part, mod, x: ax, y, face, row, ...o }); y += 30; return n;
  };
  const m = node('model', 'MODEL', u.name === 'nest' && !cfg ? { knobs: { patch: 'PATCH' } } : {});
  m.unit = u.name;
  if (cfg) m.config = JSON.parse(JSON.stringify(cfg));
  if (u.name === 'nest' && !cfg) { m.p = { patch: clamp(Number(Reflect.get(a, 'patch')) | 0, 0, U().library.length - 1) }; }
  for (const i of u.in) {
    // (a force or a sound comes in by a cord; anything else has a knob as well)
    const plain = /^(in|push|phase|sync)$|_in$/.test(i.name), label = i.name.replace(/_in$/, '').toUpperCase();
    const n = node('i_' + i.name.replace(/\W/g, ''), 'MODEL IN', { ins: { in: label }, ...(plain ? {} : { knobs: { v: label } }) });
    n.port = i.name; n.p = { v: i.def }; if (plain) continue;
    const pct = i.unit === '' && i.lo >= -1 && i.hi <= 1, shown = SHOWN[i.unit];
    const [unitStr, scale] = pct ? ['%', 100] : shown || [i.unit.length < 5 && !i.unit.includes('/') ? i.unit : '', 1];
    n.dial = { v: { unit: unitStr, low: round(i.lo * scale), high: round(i.hi * scale), curve: i.log ? 'log' : 'lin' } };
  }
  const joined = u.port.flatMap(q => sides(u, q).map(s => ({ q, s })));
  for (const o of u.out) { const label = o.name.toUpperCase() + (joined.some(j => j.s === 'out' && j.q.name === o.name) ? ' OUT' : ''); node('o_' + o.name.replace(/\W/g, ''), 'MODEL OUT', { outs: { out: label } }).port = o.name; }
  for (const { q, s } of joined) node((s === 'in' ? 'j_' : 'k_') + q.name, s === 'in' ? 'JOINT IN' : 'JOINT OUT', s === 'in' ? { ins: { joint: q.name } } : { outs: { joint: q.name } }).port = q.name;
  const w = W(), whole = w && w.kind(m); if (w && whole) w.plate(g, m, whole);
  return '';
};

// ---- what plays what. The rack's own modules are one program, and each model a unit beside it: a cord that crosses is a SEND or a
// RECEIVE. Only what is on its way to be heard is there at all: a model nothing hears is no slot, and costs nothing.
// A whole instrument with a cord in its GATE is let go by the keys, so it cannot be one of a key's voices. It is a VOICE OF THE RACK'S
// OWN: a second copy of the patch, that the instrument has once and that always runs, in which it and whatever plays it stand. What
// is heard is the two together (and the Fourth Hand stands there always: the song is what turns it), so each sum on the way out is parted: a key's voices give what the keys play, the rack's own the rest
const SUMS = /^(ADD|OUT|AUX OUT)$/, OWN = "rack's own";
/** G is a graph as rack-passes.js leaves it, its models still in it. { voice, own: null or as voice is, error }: each { graph, cables,
 * models: [{ mod, n, slot }], heard: the models that are heard by themselves, not through the program } @param {MicroGraph} g @returns {RackNetParts} */
const parts = g => {
  /** @type {RackNetSide} */
  const none = { own: false, graph: g, cables: [], models: [], heard: new Map(), empty: false, seen: new Set(), sent: new Map(), got: new Map() };
  if (!has(g)) return { voice: none, own: null, error: '' };
  const by = new Map(g.nodes.map(n => [n.id, n]));
  /** @type {Map<string, MicroWire[]>} */ const into = new Map();
  /** @type {Map<string, MicroNode>} */ const of = new Map();
  let error = '';
  for (const w of g.wires) {
    const a = by.get(w.from), b = by.get(w.to);
    if (!a || !b || tie(a) || tie(b)) { if (a && b && !(a.type === 'JOINT OUT' && b.type === 'JOINT IN')) error = error || 'A joint is joined to a joint: ' + (b.mod || b.id) + ' takes a signal, or gives one'; continue; }
    let list = into.get(b.id); if (!list) { list = []; into.set(b.id, list); } list.push(w);
  }
  for (const n of g.nodes) if (n.type === 'MODEL') { const mod = n.mod || ''; if (of.has(mod)) error = error || mod + ' is two models'; of.set(mod, n); }
  const f = FX(), wh = W();
  if (f && f.heavy(g) > f.MOST) error = error || f.FULL; // (a mode turned to a heavier one)
  /** @type {Map<string, Set<string>>} */ const ties = new Map();
  for (const w of (g.ties || g.wires)) {
    const a = by.get(w.from), b = by.get(w.to);
    if (a && b && tie(a) && tie(b)) for (const [x, y] of [[a, b], [b, a]]) {
      const xm = x?.mod || '', ym = y?.mod || '';
      let s = ties.get(xm); if (!s) { s = new Set(); ties.set(xm, s); } s.add(ym);
    }
  }
  const fx = (/** @type {string} */ m) => { const mn = of.get(m); return !!(f && mn && f.once(mn.unit)); };
  const whole = (/** @type {string} */ m) => { const mn = of.get(m); return wh && mn ? wh.kind(mn) : null; };
  const jacks = (/** @type {string} */ m) => g.nodes.filter(n => n.type === 'MODEL IN' && n.mod === m && into.has(n.id));
  const let_go = new Set([...of.keys()].filter(m => {
    const mn = of.get(m); if (!mn) return false;
    if (wh && isTrackNode(mn)) return true;
    const wSpec = whole(m), u = unitOf(mn);
    if (wSpec && jacks(m).some(n => n.port === 'gate' && !(u && u.in.some(i => i.name === 'gate')))) return true;
    return !!(wSpec && wSpec.alone);
  }));
  const two = let_go.size > 0;
  // has a node anything in it of an instrument the keys let go of (0), and anything else (1)
  /** @type {Map<string, boolean>} */ const known = new Map();
  /** @param {number} k @param {string} id @returns {boolean} */
  const from = (k, id) => {
    const key = k + id, had = known.get(key); if (had != null) return had; known.set(key, false);
    const n = by.get(id); if (!n) return false;
    const mod = n.mod || '', isModelOut = n.type === 'MODEL OUT';
    const srcs = isModelOut ? (whole(mod) ? [] : jacks(mod).flatMap(q => into.get(q.id) || [])) : into.get(id) || [];
    let v;
    if (isModelOut && (let_go.has(mod) || two && fx(mod))) v = k === 0;
    else if (k === 0) v = srcs.some(w => from(0, w.from));
    else if (SUMS.test(n.type)) v = srcs.some(w => from(1, w.from));
    else { const l = srcs.filter(w => from(0, w.from)); v = !l.length || l.some(w => from(1, w.from)); }
    known.set(key, v); return v;
  };
  /** @param {boolean} isOwn @returns {RackNetSide} */
  const make = isOwn => ({ own: isOwn, graph: { ...g, nodes: [], wires: [] }, cables: [], models: [], heard: new Map(), empty: false, seen: new Set(), sent: new Map(), got: new Map() });
  const voice = make(false), alone = make(true), sidesList = [voice, alone], full = () => { error = error || 'A rack and its models have ' + CABLES + ' cords each way between them'; };
  /** where model M stands for one that is in copy C @param {RackNetSide} c @param {string} m */
  const home = (c, m) => (!two ? voice : let_go.has(m) || fx(m) ? alone : whole(m) ? voice : c);
  /** its slot: a model that both copies have is two @param {RackNetSide} c @param {string} m */
  const slot = (c, m) => slotName(m) + (home(c, m) === alone && !let_go.has(m) && !fx(m) ? ' ' + OWN : '');
  const rack = (/** @type {RackNetSide} */ c) => (c.own ? OWN : 'rack');
  // PART: on the way out, where a sum is parted. A node that is parted and is also whole somewhere is two nodes
  const parted = (/** @type {RackNetSide} */ c, /** @type {string} */ id) => two && (c.own ? from(1, id) : from(0, id));
  const keeps = (/** @type {RackNetSide} */ c, /** @type {MicroWire} */ w, /** @type {boolean} */ part) => !two || !part || from(c.own ? 0 : 1, w.from);
  /** @param {RackNetSide} c0 @param {string} m */
  const model = (c0, m) => {
    const c = home(c0, m); if (c.seen.has('u ' + m)) return; c.seen.add('u ' + m);
    const n = of.get(m); if (!n) return;
    c.models.push({ mod: m, n, slot: slot(c, m), ...(fx(m) && !let_go.has(m) ? { keyed: 1 } : {}) });
    for (const j of jacks(m)) for (const w of into.get(j.id) || []) {
      if (two && fx(m) && !let_go.has(m)) { for (const q of sidesList) if (from(q.own ? 0 : 1, w.from)) cable(q, w, j, slot(c, m), true); } else cable(c, w, j, slot(c, m), false);
    }
    for (const o of ties.get(m) || []) model(c, o);
  };
  /** cord W to jack J of the model in slot TO, from copy C @param {RackNetSide} c @param {MicroWire} w @param {MicroNode} j @param {string} to @param {boolean} part */
  const cable = (c, w, j, to, part) => {
    const a = by.get(w.from); if (!a) return;
    if (a.type === 'MODEL OUT') { const am = a.mod || ''; model(c, am); c.cables.push({ from: slot(c, am) + '.' + (a.port || ''), to: j, slot: to }); return; }
    const id = visit(c, a.id, part), key = id + '|' + P().outPort(a, w.out); let k = c.sent.get(key);
    if (k == null) { k = c.sent.size; c.sent.set(key, k); if (k >= CABLES) { full(); return; } c.graph.nodes.push({ id: '_s' + k, type: 'SEND', x: 0, y: 0, p: { port: k } }); c.graph.wires.push({ from: id, out: w.out, to: '_s' + k, in: 0 }); }
    if (k < CABLES) c.cables.push({ from: rack(c) + '.out.' + (k + 1), to: j, slot: to });
  };
  /** the node of the program that gives what cord W does: [its name, its output] @param {RackNetSide} c @param {MicroWire} w @param {boolean} part @returns {[string, string | number]} */
  const source = (c, w, part) => {
    const a = by.get(w.from); if (!a) return ['', 0];
    if (a.type !== 'MODEL OUT') return [visit(c, a.id, part), w.out];
    const am = a.mod || '', key = am + '|' + (a.port || ''); model(c, am); let k = c.got.get(key);
    if (k == null) { k = c.got.size; c.got.set(key, k); if (k >= CABLES) { full(); return ['', 0]; } c.graph.nodes.push({ id: '_r' + k, type: 'RECEIVE', x: 0, y: 0, p: { port: k } }); c.cables.push({ from: slot(c, am) + '.' + (a.port || ''), back: k, slot: rack(c), amount: of.get(am)?.inner ? 1 / MODELS : 1 }); }
    return ['_r' + k, 0];
  };
  /** @param {RackNetSide} c @param {string} id @param {boolean} part @returns {string} */
  const visit = (c, id, part) => {
    const name = !part && parted(c, id) ? id + '~' : id; if (c.seen.has(name)) return name; c.seen.add(name);
    const n = by.get(id); if (!n) return name;
    c.graph.nodes.push(name === id ? n : { ...n, id: name });
    for (const w of into.get(id) || []) { if (SUMS.test(n.type) && !keeps(c, w, part)) continue; const [fr, o] = source(c, w, part); if (fr) c.graph.wires.push({ ...w, from: fr, out: o, to: name }); }
    return name;
  };
  const out = g.nodes.find(n => n.type === 'OUT');
  if (!out) return { voice: none, own: null, error: error || 'No OUT' };
  for (const c of two ? sidesList : [voice]) {
    const wires = into.get(out.id) || [], side = (/** @type {MicroWire} */ w) => P().inPort(out, w.in), mine = wires.filter(w => keeps(c, w, true)), both = [0, 1].every(k => wires.some(w => side(w) === k));
    // (an instrument built of parts, straight out: as it is, and not through the program)
    const directMods = new Set(mine.map(w => by.get(w.from)).filter(a => !!a && a.type === 'MODEL OUT' && !!a.mod && !!of.get(a.mod)?.inner && home(c, a.mod) === c).map(a => a?.mod || ''));
    for (const m of directMods) {
      const mn = of.get(m); if (!mn || !wh) continue;
      const l = mine.filter(w => { const a = by.get(w.from); return a?.type === 'MODEL OUT' && a.mod === m; });
      const at = (/** @type {number} */ k) => l.filter(w => side(w) === k).map(w => by.get(w.from)?.port || '').join();
      const e = wh.entry(g, mn), wide = !!(e.wave && e.wave.wide) || wh.effects(mn).length > 0;
      if (wide ? !(at(0) === 'sound' && at(1) === 'other') : !(/^(sound|other)$/.test(at(0)) && (at(1) ? /^(sound|other)$/.test(at(1)) : !both))) continue;
      model(c, m); c.heard.set(m, 1); for (const w of l) mine.splice(mine.indexOf(w), 1);
    }
    c.seen.add(out.id); c.graph.nodes.push(out);
    for (const w of mine) { const [fr, o] = source(c, w, true); if (fr) c.graph.wires.push({ ...w, from: fr, out: o }); }
    // (one side alone is heard on both: not when the other's cord went another way)
    if (both && mine.length) for (const k of [0, 1]) if (!mine.some(w => side(w) === k)) { c.graph.nodes.push({ id: '_z', type: 'NUMBER', x: 0, y: 0, p: { v: 0 } }); c.graph.wires.push({ from: '_z', out: 0, to: out.id, in: k }); }
    for (const n of g.nodes) if (/^(SEND|AUX OUT)$/.test(n.type) && (into.get(n.id) || []).some(w => keeps(c, w, true))) visit(c, n.id, true);
  }
  for (const c of sidesList) { c.empty = !c.graph.wires.length; if (!c.graph.nodes.some(n => n.type === 'IN')) c.graph.nodes.unshift(...g.nodes.filter(n => n.type === 'IN')); if (error) c.graph.error = error; delete c.graph.ties; }
  return { voice, own: two ? alone : null, error };
};
/** the program a key's voice runs, as S88Micro.compile gets it @param {MicroGraph} g */
const split = g => { const p = parts(g); return { graph: p.voice.graph, cables: p.voice.cables, error: p.error }; };

// ---- the whole as a patch (docs/MODELLER-GUIDE.md): the one place that writes one
/** a rack's compiled voice as a rack unit's config @param {MicroProg} e the design @param {RackNetOpts} [o] { scale, key, effect } */
const config = (e, o = {}) => ({ prog: e.wave, gain: o.effect ? 1 : has(e.graph) ? MODELS : e.gain || 1, set: (e.defaults || [0, 50, 50, 50]).slice(1, 4), cube: P().wants(e.graph).cube ? 1 : 0, ...(e.juice && !o.effect ? { juice: e.juice } : {}), ...(o.scale ? { scale: o.scale, key: o.key || 0 } : {}), ...(o.hand && !o.effect ? { hand: o.hand, ...(o.twin && o.twin > 0 ? { twin: o.twin } : {}) } : {}) });
/** what a note, the point and the knobs send to the slot called RACK that plays design E @param {MicroProg} e @returns {[string, string, number][]} */
const wiring = (e, slot = 'rack', effect = false, has_ = e.graph) => {
  const w = P().wants(e.graph), g = e.graph || { nodes: [], wires: [] }, h = has_ || g;
  const used = new Set((g.moves || []).filter(m => m.node && (has_ === e.graph || h.nodes.some(n => n.id === m.node || n.id === '_m.' + m.node + '.' + m.param || n.id === m.node + '~'))).map(m => m.slot).concat(w.routes.map(r => r.slot)));
  const hears = h.nodes.some(n => n.type === 'KEY');
  /** @type {[string, string, number][]} */ const out = [];
  if (!effect) out.push(['in.audio', slot + '.in', 1]);
  if (hears) out.push([effect ? 'in.audio' : 'in.track', slot + '.key', 1]);
  out.push(['knob.x', slot + '.x', 1]);
  if (w.cube) out.push(['knob.y', slot + '.y', 1], ['knob.z', slot + '.z', 1]);
  for (const k of [...used].sort((a, b) => a - b)) out.push(['knob.' + (k + 1), slot + '.' + (k + 1), 1]);
  return out;
};
/** what each output of the rack is made of, for how late it is (Graph.cpp, lateness): the RECEIVEs it is all from, and 0
 * when some of it is the rack's own. A number alone is not a sound @param {MicroGraph} g what split() leaves */
const through = g => {
  const by = new Map(g.nodes.map(n => [n.id, n]));
  /** @type {Map<string, string[]>} */ const into = new Map();
  for (const w of g.wires) into.set(w.to, (into.get(w.to) || []).concat(w.from));
  const from = (/** @type {MicroNode} */ n) => {
    /** @type {Set<string>} */ const seen = new Set();
    /** @type {Set<number>} */ const found = new Set();
    const walk = (/** @type {string} */ id) => {
      if (seen.has(id)) return; seen.add(id);
      const q = by.get(id), more = into.get(id) || [];
      if (!q || q.type === 'NUMBER') return;
      if (q.type === 'RECEIVE') found.add(Math.round(own(q, 'port')) + 1); else if (!more.length && q !== n) found.add(0);
      more.forEach(walk);
    };
    walk(n.id); return [...found].sort((a, b) => a - b);
  };
  /** @type {Record<string, number[]>} */ const out = {};
  for (const n of g.nodes) if (n.type === 'OUT') out.out = from(n); else if (n.type === 'SEND') out[Math.round(own(n, 'port')) + 1] = from(n);
  return out;
};
const slotName = (/** @type {string} */ mod) => 'u ' + mod.replace(/\./g, '_');
/** the lab that model N is, if it is one (rack-lab.js): what it tells its unit is not what the song keeps @param {MicroNode} n @returns {WholeLabHandler | null} */
const LAB = n => { const rl = Reflect.get(root, 'S88RackLabs'), w = W(); return rl && typeof rl.of === 'function' && w ? rl.of(w.kind(n)) || null : null; };
/** design E as a patch, or a cube of eight, for a NET operator. HAND: how the operator that plays it holds a note and how far a soft one is quieter ({ a, d, s, r, vel }), which its instruments
 * built of parts keep to as they would alone, but for one that has a hand of its own (rack-whole.js, join). EFFECT: an insert's, whose TRACK IN is the track it is on, and which goes on from note to note @param {MicroProg} e @param {RackNetOpts} [o] { scale, key, effect } @returns {RackNetPatch | null} */
const netOf = (e, o = {}) => {
  const g = e.graph; if (!g) return null;
  const life = o.effect ? { life: 'player' } : {}, alone = { life: 'instrument', own: 1 };
  if (!has(g)) return { v: 2, name: e.name, slots: [{ name: 'rack', unit: 'rack', config: config(e, o), ...life }], cables: wiring(e, 'rack', !!o.effect) };
  const p = parts(P().prepare(g, true)), C = g.cube, by = new Map(g.nodes.map(n => [n.id, n])); if (p.error) return null;
  const wholes = g.nodes.filter(n => n.inner), copies = p.own ? [p.voice, p.own] : [p.voice], decl = (/** @type {RackNetModel} */ m) => unitOf(m.n);
  const f = FX(), wh = W();
  // (a program with nothing in it is no slot. The rack's own has one of its own, compiled here)
  const racks = copies.filter(c => !c.empty).map(c => {
    const q = c.own ? R().entry(c.graph, e.name, '', MODELS) : e;
    /** @type {RackNetSlot} */
    const s = { name: c.own ? OWN : 'rack', unit: 'rack', config: { ...config(q, { ...o, hand: null }), gain: o.effect ? 1 : MODELS }, ...(c.own ? alone : life) };
    return { c, e: q, name: s.name, slot: s };
  });
  if (racks.some(r => r.e.error)) return null;
  /** @param {number} k @returns {RackNetPatchBody} */
  const patch = k => {
    const value = (/** @type {MicroNode} */ n, /** @type {string} */ q) => { const v = C && C.corners[k]?.[n.id + '.' + q]; return v != null ? +v : own(n, q); };
    /** @type {[string, string, number][]} */ const cables = racks.flatMap(r => wiring({ ...r.e, graph: g }, r.name, !!o.effect, r.c.graph));
    /** @type {RackNetSlot[]} */ const slots = racks.map(r => (k ? { name: r.name, unit: 'rack', ...(r.c.own ? alone : life) } : r.slot));
    for (const c of copies) for (const m of c.models) {
      /** @type {Record<string, number>} */ const set = {};
      const D = decl(m);
      if (D) for (const n of g.nodes) {
        if (n.type !== 'MODEL IN' || n.mod !== m.mod) continue; const i = D.in.find(q => q.name === n.port); if (!i) continue;
        const times = i.by || 1, keyName = i.to || n.port || ''; // (an effect's: rack-fx.js, unit)
        const v = (g.moves || []).find(q => q.node === n.id && q.param === 'v');
        if (!v) { set[keyName] = round(value(n, 'v') * times); continue; }
        const lo = norm(i, v.lo * times), hi = norm(i, v.hi * times); set[keyName] = round(v.lo * times); cables.push(['knob.' + (v.slot + 1), m.slot + '.' + keyName, round((hi - lo) / span(i))]);
      }
      // (a whole instrument built of parts: its own knobs that are moved, and what it hears: its voice's wiring, in its own slot)
      const q = m.n.inner && wh ? wh.entry(g, m.n) : null; if (q) cables.push(...wiring(q, m.slot, !!o.effect));
      const tail = wh ? wh.effects(m.n) : [], loud = (c.heard.has(m.mod) ? 1 : 0) * (m.n.trim || 1);
      const labH = LAB(m.n);
      /** @type {RackNetSlot} */
      const baseSlot = q
        ? { name: m.slot, unit: m.n.unit || '', config: config(q, { ...o, ...(m.n.hand ? { hand: m.n.hand } : o.hand !== undefined ? { hand: o.hand } : {}), twin: wholes.indexOf(m.n) }) }
        : f && f.isFx(m.n.unit)
          ? { name: m.slot, ...f.slot(m.n, o) }
          : m.n.unit === 'nest' && !m.n.config
            ? { name: m.slot, unit: m.n.unit, ...(U().library[Math.round(value(m.n, 'patch'))] || U().library[0] ? { config: U().library[Math.round(value(m.n, 'patch'))] || U().library[0] } : {}) }
            : labH && labH.heard
              ? { name: m.slot, unit: m.n.unit || '', config: labH.heard(m.n) }
              : { name: m.slot, unit: m.n.unit || '', ...(m.n.config ? { config: m.n.config } : {}) };
      slots.push({ ...baseSlot, level: tail.length ? 0 : loud, set, ...(c.own && !m.keyed ? alone : {}) });
    }
    // an instrument's own effects, one after another in its way out: what is patched from its outputs is after them
    /** @type {Map<string, string>} */ const ends = new Map();
    if (f && wh) for (const c of copies) for (const m of c.models) wh.effects(m.n).forEach((x, i, all) => {
      const from = i ? m.slot + ' fx' + i : m.slot, name = m.slot + ' fx' + (i + 1);
      /** @type {MicroNode} */ const n = { id: name, type: 'MODEL', unit: 'fx:' + x.type, p: { patch: x.mode || 0 } };
      /** @type {Record<string, number>} */ const set = {};
      for (const q of f.unit(n).in) if (q.to) set[q.to] = round((q.to === 'mix' ? (x.mix ?? q.def) : (x.p?.[+q.to.slice(1) - 1] ?? q.def)));
      slots.push({ name, ...f.slot(n, o), level: i === all.length - 1 && c.heard.has(m.mod) ? m.n.trim || 1 : 0, set });
      cables.push([from + '.sound', name + '.left', 1], [from + '.other', name + '.right', 1]);
      ends.set(m.slot, name);
    });
    const after = (/** @type {string} */ from) => { const i = from.lastIndexOf('.'), to = ends.get(from.slice(0, i)); return to && /^(sound|other)$/.test(from.slice(i + 1)) ? to + from.slice(i) : from; };
    const trims = new Map(copies.flatMap(c => c.models.map(m => [m.slot, m.n.trim || 1])));
    const trim = (/** @type {string} */ from) => (/\.(sound|other|out|left|right)$/.test(from) && trims.get(from.slice(0, from.lastIndexOf('.')))) || 1;
    const allModels = p.voice.models.concat(p.own ? p.own.models : []);
    for (const c of copies) for (const w of c.cables) {
      if (w.back != null) { cables.push([after(w.from), w.slot + '.in.' + (w.back + 1), round((o.effect ? 1 : (w.amount ?? 1)) * trim(w.from))]); continue; }
      const n = w.to ? by.get(w.to.id) : undefined, m = allModels.find(q => q.slot === w.slot), dm = m ? decl(m) : null;
      if (!n) continue;
      const i = dm ? dm.in.find(q => q.name === n.port) : undefined;
      if (i) cables.push([after(w.from), w.slot + '.' + (i.to || n.port || ''), round(unitAmount(i) * value(n, 'amt'))]);
      else if (n.port === 'pitch' || n.port === 'gate') cables.push([after(w.from), w.slot + '.' + n.port, round(value(n, 'amt'))]); // (which any unit has: Graph.cpp, plays)
    }
    /** @type {RackNetPatchBody['joints']} */
    const joints = copies.flatMap(c => (C && C.cords ? C.cords[k] || [] : g.wires).filter(w => tie(by.get(w.from)) && tie(by.get(w.to))).flatMap(w => {
      const a = by.get(w.from), b = by.get(w.to); if (!a || !b) return [];
      const at = (/** @type {MicroNode} */ n) => c.models.find(q => q.mod === n.mod), x = at(a), y = at(b); if (!x || !y) return [];
      const port = (/** @type {MicroNode} */ n, /** @type {RackNetModel} */ m) => decl(m)?.port.find(q => q.name === n.port);
      const pa = port(a, x), pb = port(b, y);
      const kind = KINDS[Math.round(value(b, 'kind'))] || (pa && pb && pa.domain === pb.domain ? 'hold' : 'turn');
      /** @type {RackNetPatchBody['joints'][number]} */
      const jt = [x.slot + '.' + (a.port || ''), y.slot + '.' + (b.port || ''), kind, { amount: value(b, 'amount'), ratio: value(b, 'ratio'), stiff: value(b, 'stiff'), loss: value(b, 'loss') }];
      return [jt];
    }));
    // Keep the editor's named controls. Only connected continuous addresses
    // consume engine ports. The static plan also drives admission and latency.
    for (const s of slots) if (s.unit === 'fx:lab' && s.config && s.set) {
      /** @type {number[] | undefined} */ const ps = Reflect.get(s.config, 'p');
      /** @type {number[] | undefined} */ const cv = Reflect.get(s.config, 'cv');
      /** @type {string | undefined} */ const labName = Reflect.get(s.config, 'lab');
      if (!Array.isArray(ps) || !Array.isArray(cv) || !labName) continue;
      const base = s.name + '.p', fields = root.S88.LABS?.[labName]?.fields;
      for (let j = 0; j < ps.length; j++) {
        const key = 'p' + (j + 1), sv = s.set[key], pj = ps[j];
        // A seven-digit cord value can round an untouched lab setting.
        if (sv != null && pj != null && sv !== round(pj)) ps[j] = sv;
        delete s.set[key];
      }
      for (const wire of cables) if (wire[1].startsWith(base)) {
        const j = Number(wire[1].slice(base.length)) - 1, fld = fields?.[j];
        if (!Number.isInteger(j) || j < 0 || j >= ps.length || !fld || fld[3]) continue;
        if (!cv.includes(j)) cv.push(j);
        const key = 'p' + (cv.indexOf(j) + 1), pj = ps[j];
        if (pj !== undefined) s.set[key] = pj;
        wire[1] = s.name + '.' + key;
      }
    }
    const late = slots.some(s => f && f.isFx(s.unit)) ? { through: Object.assign({}, ...racks.map(r => Object.fromEntries(Object.entries(through(r.c.graph)).map(([key, v]) => [r.c.own ? OWN + '/' + key : key, v])))) } : {};
    return { slots, cables, joints, ...late };
  };
  const eight = C && (C.cords || C.corners.some(c => Object.keys(c).some(k => { const n = by.get(k.slice(0, k.lastIndexOf('.'))); return n && /^(MODEL IN|JOINT IN)$/.test(n.type); })));
  if (!eight) return { v: 2, name: e.name, ...patch(0) };
  return { v: 2, name: e.name, cube: Array.from({ length: 8 }, (_, k) => patch(k)), place: [0, 0, 0], paths: [['knob.x', 'x', 1], ['knob.y', 'y', 1], ['knob.z', 'z', 1]] };
};
const SLOTS = 16, CORDS = 96;
/** why the engine cannot hold what design E is played as, or '' (Graph.h: a patch's slots and cables) @param {MicroProg} e */
const over = e => {
  if (!e.graph || e.graph.nodes.reduce((k, n) => k + (n.type === 'MODEL' ? 1 + (n.fx || []).length : 0), 0) < 4) return '';
  const n = netOf(e); if (!n) return '';
  const one = n.cube ? n.cube : [n];
  const mostSlots = Math.max(...one.map(q => (q.slots || []).length));
  const mostCables = Math.max(...one.map(q => (q.cables || []).length));
  return mostSlots > SLOTS ? 'A rack plays ' + (SLOTS - 1) + ' instruments and effects at once. Take a cord out, or a module' : mostCables > CORDS ? 'A rack has ' + CORDS + ' cords to its instruments and effects. Take one out' : '';
};
/** a patch that names designs of the song, {"unit": "rack", "config": {"design": "SHADOW"}}, with their programs in it: the same text when it names none
 * @param {string | RackNetPatch | null | undefined} net a patch, a cube, or its text @param {MicroProg[]} micro @param {RackNetOpts} [o] @returns {string | RackNetPatch | null | undefined} */
const filled = (net, micro, o = {}) => {
  const text = typeof net === 'string' ? net : JSON.stringify(net || null); if (!text.includes('"design"')) return net;
  /** @type {unknown} */ let j; try { j = JSON.parse(text); } catch { return net; }
  if (!j || typeof j !== 'object') return net;
  /** @type {Map<string, MicroProg>} */ const named = new Map(); // (a later corner's slot of the same name need not say it again: Graph.cpp)
  const rawCube = Reflect.get(j, 'cube');
  const corners = Array.isArray(rawCube) ? rawCube : [j];
  for (const c of corners) {
    if (!c || typeof c !== 'object') continue;
    const cSlots = Reflect.get(c, 'slots'); if (!Array.isArray(cSlots)) continue;
    for (const s of cSlots) {
      if (!s || typeof s !== 'object' || Reflect.get(s, 'unit') !== 'rack') continue;
      const sName = String(Reflect.get(s, 'name') || ''), sCfg = Reflect.get(s, 'config');
      const design = sCfg && typeof sCfg === 'object' ? Reflect.get(sCfg, 'design') : undefined;
      if (sCfg ? typeof design !== 'string' : !named.has(sName)) continue;
      const e = sCfg && typeof design === 'string' ? (micro || []).find(q => q && q.name === design.toUpperCase() && q.wave) : named.get(sName); if (!e) continue;
      named.set(sName, e);
      if (sCfg) Reflect.set(s, 'config', config(e, o));
      const cCables = Reflect.get(c, 'cables'), list = Array.isArray(cCables) ? cCables : [];
      const mine = list.some(q => Array.isArray(q) && String(q[1]).startsWith(sName + '.'));
      if (!mine) Reflect.set(c, 'cables', list.concat(wiring(e, sName)));
    }
  }
  return JSON.stringify(j);
};
const api = { CABLES, MODELS, unitOf, has, add, split, parts, netOf, over, config, filled, norm, sides, own, slotName };
Reflect.set(root, 'S88RackNet', api);
})();
