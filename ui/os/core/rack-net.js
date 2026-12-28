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
const root = /** @type {any} */ (typeof window !== 'undefined' ? window : globalThis);
const NT = () => root.S88Micro.NODES, P = () => root.S88RackPasses, U = () => root.S88NetUnits, FX = () => root.S88RackFx, W = () => root.S88Wholes, R = () => root.S88Racks;
/** the unit a MODEL node is; an effect's by its own description (os/core/rack-fx.js) */
const unitOf = (/** @type {any} */ n) => (FX() && FX().isFx(n.unit) ? FX().unit(n) : U().get(n.unit));
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const CABLES = 8, MODELS = 2, /* (how loud a rack with models is: its print, which sets another's, cannot hear them) */ KINDS = ['', 'hold', 'spring', 'turn'], round = (/** @type {number} */ x) => +x.toPrecision(7);
const has = (/** @type {any} */ g) => !!(g && g.nodes && g.nodes.some((/** @type {any} */ n) => n.type === 'MODEL'));
const own = (/** @type {any} */ n, /** @type {string} */ k) => { const q = NT()[n.type].params.find((/** @type {any} */ x) => x[0] === k); return n.p && n.p[k] != null ? +n.p[k] : q ? +q[1] : 0; };
const tie = (/** @type {any} */ n) => !!n && (n.type === 'JOINT IN' || n.type === 'JOINT OUT');

// ---- a value along an input's reach, 0 to 1, as the engine has it (unit::toNorm), and what a cord of 1 does there
const norm = (/** @type {any} */ i, /** @type {number} */ v) => clamp(i.log ? Math.log(clamp(v, i.lo, i.hi) / i.lo) / Math.log(i.hi / i.lo) : (v - i.lo) / (i.hi - i.lo), 0, 1);
const span = (/** @type {any} */ i) => (!i.log && i.lo < 0 ? 0.5 : 1);
/** the amount of a cable that makes 1 at a jack: an octave where the input is a pitch or a frequency, else all of its reach (half, from the middle, when it goes both ways) */
const unitAmount = (/** @type {any} */ i) => (i.volt != null ? i.volt : i.unit === 'semitones' ? 12 / (i.hi - i.lo) / span(i) : i.unit === 'Hz' && i.log ? 1 / Math.log2(i.hi / i.lo) : 1);

// ---- a model's module: a knob and a jack for each input, a jack for each output and each place it can be joined
const SHOWN = /** @type {Record<string, [string, number]>} */ ({ semitones: ['st', 1], times: ['x', 1], 'of the length': ['%', 100], 'of a period': ['%', 100], '': ['', 1] });
/** where a port's jack is: what is played has one going in; a bow, a crowd, or a string's far end one going out */
const sides = (/** @type {any} */ u, /** @type {any} */ p) => (p.role === 'law' || p.name === 'air' ? ['out'] : /^(bridge|end)$/.test(p.name) && u.port.some((/** @type {any} */ q) => q.name === 'contact') ? ['out'] : ['in']);
/** the module UNIT made on graph G: { mod, id (the start of its nodes' names), x, y, face, row, config }. '' or why not @param {any} g @param {any} a */
const add = (g, a) => {
  if (FX() && FX().isFx(a.unit)) return FX().add(g, a);
  const u = U().get(String(a.unit)); if (!u || u.name === 'rack') return 'There is no model called ' + a.unit;
  if (a.config != null && (typeof a.config !== 'object' || JSON.stringify(a.config).length > 200000)) return 'A model\'s config is a patch';
  const mod = String(a.mod || '').trim().toUpperCase().slice(0, 16).trim() || u.name.toUpperCase().slice(0, 16), p = String(a.id), S = root.S88Racks; let y = a.y | 0;
  if (!/^[A-Za-z0-9_]{1,16}$/.test(p) || g.nodes.some((/** @type {any} */ n) => n.id.startsWith(p + '.'))) return p + ' is no name for a module, or is one already';
  const node = (/** @type {string} */ part, /** @type {string} */ type, /** @type {any} */ o) => { const n = S.add(g, NT(), { type, id: p + '.' + part, mod, x: a.x, y, face: a.face, row: a.row, ...o }); y += 30; return n; };
  const m = node('model', 'MODEL', u.name === 'nest' && !a.config ? { knobs: { patch: 'PATCH' } } : {}); m.unit = u.name; if (a.config) m.config = JSON.parse(JSON.stringify(a.config));
  if (u.name === 'nest' && !a.config) { m.p = { patch: clamp(a.patch | 0, 0, U().library.length - 1) }; }
  for (const i of u.in) {
    // (a force or a sound comes in by a cord; anything else has a knob as well)
    const plain = /^(in|push|phase|sync)$|_in$/.test(i.name), label = i.name.replace(/_in$/, '').toUpperCase(), n = node('i_' + i.name.replace(/\W/g, ''), 'MODEL IN', { ins: { in: label }, ...(plain ? {} : { knobs: { v: label } }) });
    n.port = i.name; n.p = { v: i.def }; if (plain) continue;
    const pct = i.unit === '' && i.lo >= -1 && i.hi <= 1, [unit, scale] = pct ? ['%', 100] : SHOWN[i.unit] || [i.unit.length < 5 && !i.unit.includes('/') ? i.unit : '', 1];
    n.dial = { v: { unit, low: round(i.lo * scale), high: round(i.hi * scale), curve: i.log ? 'log' : 'lin' } };
  }
  const joined = u.port.flatMap((/** @type {any} */ q) => sides(u, q).map(s => [q, s]));
  for (const o of u.out) { const label = o.name.toUpperCase() + (joined.some((/** @type {any[]} */ [q, s]) => s === 'out' && q.name === o.name) ? ' OUT' : ''); node('o_' + o.name.replace(/\W/g, ''), 'MODEL OUT', { outs: { out: label } }).port = o.name; }
  for (const [q, s] of joined) node((s === 'in' ? 'j_' : 'k_') + q.name, s === 'in' ? 'JOINT IN' : 'JOINT OUT', s === 'in' ? { ins: { joint: q.name } } : { outs: { joint: q.name } }).port = q.name;
  const whole = W() && W().kind(m); if (whole) W().plate(g, m, whole);
  return '';
};

// ---- what plays what. The rack's own modules are one program, and each model a unit beside it: a cord that crosses is a SEND or a
// RECEIVE. Only what is on its way to be heard is there at all: a model nothing hears is no slot, and costs nothing.
// A whole instrument with a cord in its GATE is let go by the keys, so it cannot be one of a key's voices. It is a VOICE OF THE RACK'S
// OWN: a second copy of the patch, that the instrument has once and that always runs, in which it and whatever plays it stand. What
// is heard is the two together (and the Fourth Hand stands there always: the song is what turns it), so each sum on the way out is parted: a key's voices give what the keys play, the rack's own the rest
const SUMS = /^(ADD|OUT|AUX OUT)$/, MODEL = /^(MODEL( IN| OUT)?|JOINT (IN|OUT))$/, OWN = "rack's own";
/** G is a graph as rack-passes.js leaves it, its models still in it. { voice, own: null or as voice is, error }: each { graph, cables,
 * models: [{ mod, n, slot }], heard: the models that are heard by themselves, not through the program } @param {any} g @returns {any} */
const parts = g => {
  const none = { graph: g, cables: [], models: [], heard: new Map(), empty: false }; if (!has(g)) return { voice: none, own: null, error: '' };
  const by = new Map(g.nodes.map((/** @type {any} */ n) => [n.id, n])), into = new Map(), of = new Map(); let error = '';
  for (const w of g.wires) { const a = by.get(w.from), b = by.get(w.to); if (!a || !b || tie(a) || tie(b)) { if (a && b && !(a.type === 'JOINT OUT' && b.type === 'JOINT IN')) error = error || 'A joint is joined to a joint: ' + (b.mod || b.id) + ' takes a signal, or gives one'; continue; } (into.get(b.id) || into.set(b.id, []).get(b.id)).push(w); }
  for (const n of g.nodes) if (n.type === 'MODEL') { if (of.has(n.mod)) error = error || n.mod + ' is two models'; of.set(n.mod, n); }
  if (FX() && FX().heavy(g) > FX().MOST) error = error || FX().FULL; // (a mode turned to a heavier one)
  const ties = new Map(); for (const w of (g.ties || g.wires)) { const a = by.get(w.from), b = by.get(w.to); if (tie(a) && tie(b)) for (const [x, y] of [[a, b], [b, a]]) (ties.get(x.mod) || ties.set(x.mod, new Set()).get(x.mod)).add(y.mod); }
  const fx = (/** @type {string} */ m) => !!FX() && of.has(m) && FX().once(of.get(m).unit), whole = (/** @type {string} */ m) => W() && of.has(m) ? W().kind(of.get(m)) : null;
  const jacks = (/** @type {string} */ m) => g.nodes.filter((/** @type {any} */ n) => n.type === 'MODEL IN' && n.mod === m && into.has(n.id));
  const let_go = new Set([...of.keys()].filter(m => W() && root.S88RackTracks.isTrack(of.get(m)) || whole(m) && jacks(m).some((/** @type {any} */ n) => n.port === 'gate' && !unitOf(of.get(m)).in.some((/** @type {any} */ i) => i.name === 'gate')) || (whole(m) || {}).alone)), two = let_go.size > 0;
  // has a node anything in it of an instrument the keys let go of (0), and anything else (1)
  /** @type {Map<string, boolean>} */ const known = new Map();
  const from = (/** @type {number} */ k, /** @type {string} */ id) => {
    const key = k + id, had = known.get(key); if (had != null) return had; known.set(key, false);
    const n = by.get(id), model = n.type === 'MODEL OUT', srcs = model ? (whole(n.mod) ? [] : jacks(n.mod).flatMap((/** @type {any} */ q) => into.get(q.id))) : into.get(id) || []; let v;
    if (model && (let_go.has(n.mod) || two && fx(n.mod))) v = k === 0;
    else if (k === 0) v = srcs.some((/** @type {any} */ w) => from(0, w.from));
    else if (SUMS.test(n.type)) v = srcs.some((/** @type {any} */ w) => from(1, w.from));
    else { const l = srcs.filter((/** @type {any} */ w) => from(0, w.from)); v = !l.length || l.some((/** @type {any} */ w) => from(1, w.from)); }
    known.set(key, v); return v;
  };
  const make = (/** @type {boolean} */ own) => ({ own, graph: { ...g, nodes: /** @type {any[]} */ ([]), wires: /** @type {any[]} */ ([]) }, cables: /** @type {any[]} */ ([]), models: /** @type {any[]} */ ([]), heard: new Map(), empty: false, seen: new Set(), sent: new Map(), got: new Map() });
  const voice = make(false), alone = make(true), sides = [voice, alone], full = () => { error = error || 'A rack and its models have ' + CABLES + ' cords each way between them'; };
  /** where model M stands for one that is in copy C */ const home = (/** @type {any} */ c, /** @type {string} */ m) => (!two ? voice : let_go.has(m) || fx(m) ? alone : whole(m) ? voice : c);
  /** its slot: a model that both copies have is two */ const slot = (/** @type {any} */ c, /** @type {string} */ m) => slotName(m) + (home(c, m) === alone && !let_go.has(m) && !fx(m) ? ' ' + OWN : ''), rack = (/** @type {any} */ c) => (c.own ? OWN : 'rack');
  // PART: on the way out, where a sum is parted. A node that is parted and is also whole somewhere is two nodes
  const parted = (/** @type {any} */ c, /** @type {string} */ id) => two && (c.own ? from(1, id) : from(0, id)), keeps = (/** @type {any} */ c, /** @type {any} */ w, /** @type {boolean} */ part) => !two || !part || from(c.own ? 0 : 1, w.from);
  const model = (/** @type {any} */ c0, /** @type {string} */ m) => {
    const c = home(c0, m); if (c.seen.has('u ' + m)) return; c.seen.add('u ' + m); const n = of.get(m); if (!n) return; c.models.push({ mod: m, n, slot: slot(c, m), ...(fx(m) && !let_go.has(m) ? { keyed: 1 } : {}) });
    for (const j of jacks(m)) for (const w of into.get(j.id)) {
      if (two && fx(m) && !let_go.has(m)) { for (const q of sides) if (from(q.own ? 0 : 1, w.from)) cable(q, w, j, slot(c, m), true); } else cable(c, w, j, slot(c, m), false);
    }
    for (const o of ties.get(m) || []) model(c, o);
  };
  /** cord W to jack J of the model in slot TO, from copy C */
  const cable = (/** @type {any} */ c, /** @type {any} */ w, /** @type {any} */ j, /** @type {string} */ to, /** @type {boolean} */ part) => {
    const a = by.get(w.from); if (a.type === 'MODEL OUT') { model(c, a.mod); c.cables.push({ from: slot(c, a.mod) + '.' + a.port, to: j, slot: to }); return; }
    const id = visit(c, a.id, part), key = id + '|' + P().outPort(a, w.out); let k = c.sent.get(key);
    if (k == null) { k = c.sent.size; c.sent.set(key, k); if (k >= CABLES) { full(); return; } c.graph.nodes.push({ id: '_s' + k, type: 'SEND', x: 0, y: 0, p: { port: k } }); c.graph.wires.push({ from: id, out: w.out, to: '_s' + k, in: 0 }); }
    if (k < CABLES) c.cables.push({ from: rack(c) + '.out.' + (k + 1), to: j, slot: to });
  };
  /** the node of the program that gives what cord W does: [its name, its output] */
  const source = (/** @type {any} */ c, /** @type {any} */ w, /** @type {boolean} */ part) => {
    const a = by.get(w.from); if (a.type !== 'MODEL OUT') return [visit(c, a.id, part), w.out];
    const key = a.mod + '|' + a.port; model(c, a.mod); let k = c.got.get(key);
    if (k == null) { k = c.got.size; c.got.set(key, k); if (k >= CABLES) { full(); return ['', 0]; } c.graph.nodes.push({ id: '_r' + k, type: 'RECEIVE', x: 0, y: 0, p: { port: k } }); c.cables.push({ from: slot(c, a.mod) + '.' + a.port, back: k, slot: rack(c), amount: of.get(a.mod).inner ? 1 / MODELS : 1 }); }
    return ['_r' + k, 0];
  };
  const visit = (/** @type {any} */ c, /** @type {string} */ id, /** @type {boolean} */ part) => {
    const name = !part && parted(c, id) ? id + '~' : id; if (c.seen.has(name)) return name; c.seen.add(name);
    const n = by.get(id); c.graph.nodes.push(name === id ? n : { ...n, id: name });
    for (const w of into.get(id) || []) { if (SUMS.test(n.type) && !keeps(c, w, part)) continue; const [f, o] = source(c, w, part); if (f) c.graph.wires.push({ ...w, from: f, out: o, to: name }); }
    return name;
  };
  const out = g.nodes.find((/** @type {any} */ n) => n.type === 'OUT');
  for (const c of two ? sides : [voice]) {
    const wires = into.get(out.id) || [], side = (/** @type {any} */ w) => P().inPort(out, w.in), mine = wires.filter((/** @type {any} */ w) => keeps(c, w, true)), both = [0, 1].every(k => wires.some((/** @type {any} */ w) => side(w) === k));
    // (an instrument built of parts, straight out: as it is, and not through the program)
    for (const m of new Set(mine.map((/** @type {any} */ w) => by.get(w.from)).filter((/** @type {any} */ a) => a.type === 'MODEL OUT' && of.has(a.mod) && of.get(a.mod).inner && home(c, a.mod) === c).map((/** @type {any} */ a) => a.mod))) {
      const l = mine.filter((/** @type {any} */ w) => by.get(w.from).type === 'MODEL OUT' && by.get(w.from).mod === m), at = (/** @type {number} */ k) => l.filter((/** @type {any} */ w) => side(w) === k).map((/** @type {any} */ w) => by.get(w.from).port).join(), e = W().entry(g, of.get(m)), wide = !!(e.wave && e.wave.wide) || W().effects(of.get(m)).length > 0;
      if (wide ? !(at(0) === 'sound' && at(1) === 'other') : !(/^(sound|other)$/.test(at(0)) && (at(1) ? /^(sound|other)$/.test(at(1)) : !both))) continue;
      model(c, m); c.heard.set(m, 1); for (const w of l) mine.splice(mine.indexOf(w), 1);
    }
    c.seen.add(out.id); c.graph.nodes.push(out);
    for (const w of mine) { const [f, o] = source(c, w, true); if (f) c.graph.wires.push({ ...w, from: f, out: o }); }
    // (one side alone is heard on both: not when the other's cord went another way)
    if (both && mine.length) for (const k of [0, 1]) if (!mine.some((/** @type {any} */ w) => side(w) === k)) { c.graph.nodes.push({ id: '_z', type: 'NUMBER', x: 0, y: 0, p: { v: 0 } }); c.graph.wires.push({ from: '_z', out: 0, to: out.id, in: k }); }
    for (const n of g.nodes) if (/^(SEND|AUX OUT)$/.test(n.type) && (into.get(n.id) || []).some((/** @type {any} */ w) => keeps(c, w, true))) visit(c, n.id, true);
  }
  for (const c of sides) { c.empty = !c.graph.wires.length; if (!c.graph.nodes.some(n => n.type === 'IN')) c.graph.nodes.unshift(...g.nodes.filter((/** @type {any} */ n) => n.type === 'IN')); if (error) c.graph.error = error; delete c.graph.ties; }
  return { voice, own: two ? alone : null, error };
};
/** the program a key's voice runs, as S88Micro.compile gets it @param {any} g */
const split = g => { const p = parts(g); return { graph: p.voice.graph, cables: p.voice.cables, error: p.error }; };

// ---- the whole as a patch (docs/MODELLER-GUIDE.md): the one place that writes one
/** a rack's compiled voice as a rack unit's config @param {any} e the design @param {any} [o] { scale, key, effect } */
const config = (e, o = {}) => ({ prog: e.wave, gain: o.effect ? 1 : has(e.graph) ? MODELS : e.gain || 1, set: (e.defaults || [0, 50, 50, 50]).slice(1, 4), cube: P().wants(e.graph).cube ? 1 : 0, ...(e.juice && !o.effect ? { juice: e.juice } : {}), ...(o.scale ? { scale: o.scale, key: o.key || 0 } : {}), ...(o.hand && !o.effect ? { hand: o.hand, ...(o.twin > 0 ? { twin: o.twin } : {}) } : {}) });
/** what a note, the point and the knobs send to the slot called RACK that plays design E */
const wiring = (/** @type {any} */ e, slot = 'rack', effect = false, has_ = e.graph) => {
  const w = P().wants(e.graph), g = e.graph || { nodes: [] }, used = new Set((g.moves || []).filter((/** @type {any} */ m) => m.node && (has_ === e.graph || has_.nodes.some((/** @type {any} */ n) => n.id === m.node || n.id === '_m.' + m.node + '.' + m.param || n.id === m.node + '~'))).map((/** @type {any} */ m) => m.slot).concat(w.routes.map((/** @type {any} */ r) => r.slot)));
  const hears = (has_ || g).nodes.some((/** @type {any} */ n) => n.type === 'KEY');
  return [...(effect ? [] : [['in.audio', slot + '.in', 1]]), ...(hears ? [[effect ? 'in.audio' : 'in.track', slot + '.key', 1]] : []), ['knob.x', slot + '.x', 1], ...(w.cube ? [['knob.y', slot + '.y', 1], ['knob.z', slot + '.z', 1]] : []), ...[...used].sort((a, b) => a - b).map(k => ['knob.' + (k + 1), slot + '.' + (k + 1), 1])];
};
/** what each output of the rack is made of, for how late it is (Graph.cpp, lateness): the RECEIVEs it is all from, and 0
 * when some of it is the rack's own. A number alone is not a sound @param {any} g what split() leaves */
const through = g => {
  const by = new Map(g.nodes.map((/** @type {any} */ n) => [n.id, n])), into = new Map();
  for (const w of g.wires) into.set(w.to, (into.get(w.to) || []).concat(w.from));
  const from = (/** @type {any} */ n) => {
    const seen = new Set(), found = new Set(), walk = (/** @type {string} */ id) => {
      if (seen.has(id)) return; seen.add(id);
      const q = /** @type {any} */ (by.get(id)), more = into.get(id) || [];
      if (!q || q.type === 'NUMBER') return;
      if (q.type === 'RECEIVE') found.add(Math.round(own(q, 'port')) + 1); else if (!more.length && q !== n) found.add(0);
      more.forEach(walk);
    };
    walk(n.id); return [...found].sort((a, b) => a - b);
  };
  const out = /** @type {Record<string, number[]>} */ ({});
  for (const n of g.nodes) if (n.type === 'OUT') out.out = from(n); else if (n.type === 'SEND') out[Math.round(own(n, 'port')) + 1] = from(n);
  return out;
};
const slotName = (/** @type {string} */ mod) => 'u ' + mod.replace(/\./g, '_');
/** the lab that model N is, if it is one (rack-lab.js): what it tells its unit is not what the song keeps */ const LAB = (/** @type {any} */ n) => root.S88RackLabs && W() ? root.S88RackLabs.of(W().kind(n)) : null;
/** design E as a patch, or a cube of eight, for a NET operator. HAND: how the operator that plays it holds a note and how far a soft one is quieter ({ a, d, s, r, vel }), which its instruments
 * built of parts keep to as they would alone, but for one that has a hand of its own (rack-whole.js, join). EFFECT: an insert's, whose TRACK IN is the track it is on, and which goes on from note to note @param {any} e @param {any} [o] { scale, key, effect } @returns {any} */
const netOf = (e, o = {}) => {
  const g = e.graph, life = o.effect ? { life: 'player' } : {}, alone = { life: 'instrument', own: 1 };
  if (!has(g)) return { v: 2, name: e.name, slots: [{ name: 'rack', unit: 'rack', config: config(e, o), ...life }], cables: wiring(e, 'rack', !!o.effect) };
  const p = parts(P().prepare(g, true)), C = g.cube, by = new Map(g.nodes.map((/** @type {any} */ n) => [n.id, n])); if (p.error) return null;
  const wholes = g.nodes.filter((/** @type {any} */ n) => n.inner), copies = [p.voice, p.own].filter(Boolean), decl = (/** @type {any} */ m) => unitOf(m.n);
  // (a program with nothing in it is no slot. The rack's own has one of its own, compiled here)
  const racks = copies.filter(c => !c.empty).map(c => { const q = c.own ? R().entry(c.graph, e.name, '', MODELS) : e; return { c, e: q, name: c.own ? OWN : 'rack', slot: { name: c.own ? OWN : 'rack', unit: 'rack', config: { ...config(q, { ...o, hand: null }), gain: o.effect ? 1 : MODELS }, ...(c.own ? alone : life) } }; });
  if (racks.some(r => r.e.error)) return null;
  const patch = (/** @type {number} */ k) => {
    const value = (/** @type {any} */ n, /** @type {string} */ q) => { const v = C && C.corners[k] && C.corners[k][n.id + '.' + q]; return v != null ? +v : own(n, q); };
    const cables = /** @type {any[]} */ (racks.flatMap(r => wiring({ ...r.e, graph: g }, r.name, !!o.effect, r.c.graph))), slots = /** @type {any[]} */ (racks.map(r => (k ? { name: r.name, unit: 'rack', ...(r.c.own ? alone : life) } : r.slot)));
    for (const c of copies) for (const m of c.models) {
      const set = /** @type {any} */ ({}), D = decl(m);
      for (const n of g.nodes) {
        if (n.type !== 'MODEL IN' || n.mod !== m.mod) continue; const i = D.in.find((/** @type {any} */ q) => q.name === n.port); if (!i) continue;
        const times = i.by || 1; // (an effect's: rack-fx.js, unit)
        const v = (g.moves || []).find((/** @type {any} */ q) => q.node === n.id && q.param === 'v');
        if (!v) { set[i.to || n.port] = round(value(n, 'v') * times); continue; }
        const lo = norm(i, v.lo * times), hi = norm(i, v.hi * times); set[i.to || n.port] = round(v.lo * times); cables.push(['knob.' + (v.slot + 1), m.slot + '.' + (i.to || n.port), round((hi - lo) / span(i))]);
      }
      // (a whole instrument built of parts: its own knobs that are moved, and what it hears: its voice's wiring, in its own slot)
      const q = m.n.inner ? W().entry(g, m.n) : null; if (q) cables.push(...wiring(q, m.slot, !!o.effect));
      const tail = W() ? W().effects(m.n) : [], loud = (c.heard.has(m.mod) ? 1 : 0) * (m.n.trim || 1);
      slots.push({ name: m.slot, unit: m.n.unit, ...(q ? { config: config(q, { ...o, hand: m.n.hand || o.hand, twin: wholes.indexOf(m.n) }) } : FX() && FX().isFx(m.n.unit) ? FX().slot(m.n, o) : m.n.unit === 'nest' && !m.n.config ? { config: U().library[Math.round(value(m.n, 'patch'))] || U().library[0] } : LAB(m.n) ? { config: LAB(m.n).heard(m.n) } : m.n.config ? { config: m.n.config } : {}), level: tail.length ? 0 : loud, set, ...(c.own && !m.keyed ? alone : {}) });
    }
    // an instrument's own effects, one after another in its way out: what is patched from its outputs is after them
    /** @type {Map<string, string>} */ const ends = new Map();
    for (const c of copies) for (const m of c.models) (W() ? W().effects(m.n) : []).forEach((/** @type {any} */ x, /** @type {number} */ i, /** @type {any[]} */ all) => {
      const from = i ? m.slot + ' fx' + i : m.slot, name = m.slot + ' fx' + (i + 1), n = { type: 'MODEL', unit: 'fx:' + x.type, p: { patch: x.mode || 0 } }, set = /** @type {any} */ ({});
      for (const q of FX().unit(n).in) if (q.to) set[q.to] = round((q.to === 'mix' ? x.mix : x.p[+q.to.slice(1) - 1] ?? q.def));
      slots.push({ name, ...FX().slot(n, o), level: i === all.length - 1 && c.heard.has(m.mod) ? m.n.trim || 1 : 0, set }); cables.push([from + '.sound', name + '.left', 1], [from + '.other', name + '.right', 1]); ends.set(m.slot, name);
    });
    const after = (/** @type {string} */ from) => { const i = from.lastIndexOf('.'), to = ends.get(from.slice(0, i)); return to && /^(sound|other)$/.test(from.slice(i + 1)) ? to + from.slice(i) : from; }, trims = new Map(copies.flatMap(c => c.models.map((/** @type {any} */ m) => [m.slot, m.n.trim || 1]))), trim = (/** @type {string} */ from) => (/\.(sound|other|out|left|right)$/.test(from) && trims.get(from.slice(0, from.lastIndexOf('.')))) || 1;
    for (const c of copies) for (const w of c.cables) {
      if (w.back != null) { cables.push([after(w.from), w.slot + '.in.' + (w.back + 1), round((o.effect ? 1 : w.amount) * trim(w.from))]); continue; }
      const n = by.get(w.to.id), m = p.voice.models.concat(p.own ? p.own.models : []).find((/** @type {any} */ q) => q.slot === w.slot), i = decl(m).in.find((/** @type {any} */ q) => q.name === n.port); if (i) cables.push([after(w.from), w.slot + '.' + (i.to || n.port), round(unitAmount(i) * value(n, 'amt'))]);
      else if (n.port === 'pitch' || n.port === 'gate') cables.push([after(w.from), w.slot + '.' + n.port, round(value(n, 'amt'))]); // (which any unit has: Graph.cpp, plays)
    }
    const joints = copies.flatMap(c => (C && C.cords ? C.cords[k] : g.wires).filter((/** @type {any} */ w) => tie(by.get(w.from)) && tie(by.get(w.to))).flatMap((/** @type {any} */ w) => {
      const a = /** @type {any} */ (by.get(w.from)), b = /** @type {any} */ (by.get(w.to)), at = (/** @type {any} */ n) => c.models.find((/** @type {any} */ q) => q.mod === n.mod), x = at(a), y = at(b); if (!x || !y) return [];
      const port = (/** @type {any} */ n, /** @type {any} */ m) => decl(m).port.find((/** @type {any} */ q) => q.name === n.port), kind = KINDS[Math.round(value(b, 'kind'))] || (port(a, x).domain === port(b, y).domain ? 'hold' : 'turn');
      return [[x.slot + '.' + a.port, y.slot + '.' + b.port, kind, { amount: value(b, 'amount'), ratio: value(b, 'ratio'), stiff: value(b, 'stiff'), loss: value(b, 'loss') }]]; }));
    // Keep the editor's named controls. Only connected continuous addresses
    // consume engine ports. The static plan also drives admission and latency.
    for(const s of slots) if(s.unit==='fx:lab') {
      const {p,cv,lab}=s.config, base=s.name+'.p';
      for(let j=0;j<p.length;j++) {
        const key='p'+(j+1);
        // A seven-digit cord value can round an untouched lab setting.
        if(s.set[key]!=null && s.set[key]!==round(p[j])) p[j]=s.set[key];
        delete s.set[key];
      }
      for(const wire of cables) if(wire[1].startsWith(base)) {
        const j=Number(wire[1].slice(base.length))-1;
        if(!Number.isInteger(j) || j<0 || j>=p.length || root.S88.LABS[lab].fields[j][3]) continue;
        if(!cv.includes(j)) cv.push(j);
        const key='p'+(cv.indexOf(j)+1);
        s.set[key]=p[j];
        wire[1]=s.name+'.'+key;
      }
    }
    const late = slots.some(s => FX() && FX().isFx(s.unit)) ? { through: Object.assign({}, ...racks.map(r => Object.fromEntries(Object.entries(through(r.c.graph)).map(([key, v]) => [r.c.own ? OWN + '/' + key : key, v])))) } : {};
    return { slots, cables, joints, ...late };
  };
  const eight = C && (C.cords || C.corners.some((/** @type {any} */ c) => Object.keys(c).some(k => { const n = by.get(k.slice(0, k.lastIndexOf('.'))); return n && /^(MODEL IN|JOINT IN)$/.test(n.type); })));
  if (!eight) return { v: 2, name: e.name, ...patch(0) };
  return { v: 2, name: e.name, cube: Array.from({ length: 8 }, (_, k) => patch(k)), place: [0, 0, 0], paths: [['knob.x', 'x', 1], ['knob.y', 'y', 1], ['knob.z', 'z', 1]] };
};
/** why the engine cannot hold what design E is played as, or '' (Graph.h: a patch's slots and cables) @param {any} e */
const SLOTS = 16, CORDS = 96, over = e => {
  if (e.graph.nodes.reduce((/** @type {number} */ k, /** @type {any} */ n) => k + (n.type === 'MODEL' ? 1 + (n.fx || []).length : 0), 0) < 4) return ''; const n = netOf(e); if (!n) return ''; const one = n.cube ? n.cube : [n], most = (/** @type {string} */ k) => Math.max(...one.map((/** @type {any} */ q) => q[k].length));
  return most('slots') > SLOTS ? 'A rack plays ' + (SLOTS - 1) + ' instruments and effects at once. Take a cord out, or a module' : most('cables') > CORDS ? 'A rack has ' + CORDS + ' cords to its instruments and effects. Take one out' : '';
};
/** a patch that names designs of the song, {"unit": "rack", "config": {"design": "SHADOW"}}, with their programs in it: the same text when it names none
 * @param {any} net a patch, a cube, or its text @param {any[]} micro @param {any} [o] */
const filled = (net, micro, o = {}) => {
  const text = typeof net === 'string' ? net : JSON.stringify(net || null); if (!text.includes('"design"')) return net;
  let j; try { j = JSON.parse(text); } catch { return net; }
  const named = new Map(); // (a later corner's slot of the same name need not say it again: Graph.cpp)
  for (const c of Array.isArray(j.cube) ? j.cube : [j]) for (const s of c.slots || []) {
    if (s.unit !== 'rack' || (s.config ? typeof s.config.design !== 'string' : !named.has(s.name))) continue;
    const e = s.config ? (micro || []).find(q => q && q.name === s.config.design.toUpperCase() && q.wave) : named.get(s.name); if (!e) continue;
    named.set(s.name, e); if (s.config) s.config = config(e, o); const mine = (c.cables || []).some((/** @type {any[]} */ q) => String(q[1]).startsWith(s.name + '.')); if (!mine) c.cables = (c.cables || []).concat(wiring(e, s.name));
  }
  return JSON.stringify(j);
};
root.S88RackNet = { CABLES, MODELS, unitOf, has, add, split, parts, netOf, over, config, filled, norm, sides, own, slotName };
})();
