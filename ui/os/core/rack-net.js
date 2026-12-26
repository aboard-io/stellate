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
const NT = () => root.S88Micro.NODES, P = () => root.S88RackPasses, U = () => root.S88NetUnits, FX = () => root.S88RackFx, W = () => root.S88Wholes;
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

// ---- the rack without its models: each cord that crosses is a SEND or a RECEIVE. G is a graph as rack-passes.js leaves it
/** @param {any} g @returns {{ graph: any, cables: any[], error: string }} */
const split = g => {
  if (!has(g)) return { graph: g, cables: [], error: '' };
  const by = new Map(g.nodes.map((/** @type {any} */ n) => [n.id, n])), models = new Map(), cables = /** @type {any[]} */ ([]), wires = /** @type {any[]} */ ([]); let error = '';
  for (const n of g.nodes) if (n.type === 'MODEL') { if (models.has(n.mod)) error = n.mod + ' is two models'; models.set(n.mod, n); }
  if (FX() && FX().heavy(g) > FX().MOST) error = error || FX().FULL; // (a mode turned to a heavier one)
  const out = { ...g, nodes: g.nodes.filter((/** @type {any} */ n) => !/^(MODEL( IN| OUT)?|JOINT (IN|OUT))$/.test(n.type)), wires };
  /** @type {Map<string, number>} */ const sent = new Map(), got = new Map(); const full = () => { error = error || 'A rack and its models have ' + CABLES + ' cords each way between them'; };
  for (const w of g.wires) {
    const a = by.get(w.from), b = by.get(w.to); if (!a || !b) { wires.push(w); continue; }
    if (tie(a) || tie(b)) { if (!(a.type === 'JOINT OUT' && b.type === 'JOINT IN')) error = error || 'A joint is joined to a joint: ' + (b.mod || b.id) + ' takes a signal, or gives one'; continue; }
    if (b.type === 'MODEL IN') {
      if (a.type === 'MODEL OUT') { cables.push({ from: [a.mod, a.port], to: b }); continue; }
      const key = a.id + '|' + P().outPort(a, w.out); let k = sent.get(key); if (k == null) { k = sent.size; sent.set(key, k); if (k >= CABLES) { full(); continue; } out.nodes.push({ id: '_s' + k, type: 'SEND', x: 0, y: 0, p: { port: k } }); wires.push({ from: a.id, out: w.out, to: '_s' + k, in: 0 }); }
      if (k < CABLES) cables.push({ from: ['', 'out.' + (k + 1)], to: b }); continue;
    }
    if (a.type === 'MODEL OUT') {
      const key = a.mod + '|' + a.port; let k = got.get(key); if (k == null) { k = got.size; got.set(key, k); if (k >= CABLES) { full(); continue; } out.nodes.push({ id: '_r' + k, type: 'RECEIVE', x: 0, y: 0, p: { port: k } }); cables.push({ from: [a.mod, a.port], back: k }); }
      if (k < CABLES) wires.push({ ...w, from: '_r' + k, out: 0 }); continue;
    }
    wires.push(w);
  }
  return { graph: error ? { ...out, error } : out, cables, error };
};

// ---- the whole as a patch (docs/MODELLER-GUIDE.md): the one place that writes one
/** a rack's compiled voice as a rack unit's config @param {any} e the design @param {any} [o] { scale, key, effect } */
const config = (e, o = {}) => ({ prog: e.wave, gain: o.effect ? 1 : has(e.graph) ? MODELS : e.gain || 1, set: (e.defaults || [0, 50, 50, 50]).slice(1, 4), cube: P().wants(e.graph).cube ? 1 : 0, ...(e.juice && !o.effect ? { juice: e.juice } : {}), ...(o.scale ? { scale: o.scale, key: o.key || 0 } : {}) });
/** what a note, the point and the knobs send to the slot called RACK that plays design E */
const wiring = (/** @type {any} */ e, slot = 'rack', effect = false) => {
  const w = P().wants(e.graph), g = e.graph || { nodes: [] }, used = new Set((g.moves || []).map((/** @type {any} */ m) => m.slot).concat(w.routes.map((/** @type {any} */ r) => r.slot)));
  const hears = g.nodes.some((/** @type {any} */ n) => n.type === 'KEY');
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
/** design E as a patch, or a cube of eight, for a NET operator. EFFECT: an insert's, whose TRACK IN is the track it is on, and which goes on from note to note @param {any} e @param {any} [o] { scale, key, effect } @returns {any} */
const netOf = (e, o = {}) => {
  const g = e.graph, life = o.effect ? { life: 'player' } : {}, rack = { name: 'rack', unit: 'rack', config: config(e, o), ...life };
  if (!has(g)) return { v: 2, name: e.name, slots: [rack], cables: wiring(e, 'rack', !!o.effect) };
  const whole = P().prepare(g, true), s = split(whole), C = g.cube, by = new Map(g.nodes.map((/** @type {any} */ n) => [n.id, n])); if (s.error) return null;
  const models = g.nodes.filter((/** @type {any} */ n) => n.type === 'MODEL'), of = (/** @type {string} */ mod) => models.find((/** @type {any} */ n) => n.mod === mod), decl = (/** @type {any} */ n) => unitOf(of(n.mod)), inputs = g.nodes.filter((/** @type {any} */ n) => n.type === 'MODEL IN' && of(n.mod));
  const patch = (/** @type {number} */ k) => {
    const value = (/** @type {any} */ n, /** @type {string} */ q) => { const v = C && C.corners[k] && C.corners[k][n.id + '.' + q]; return v != null ? +v : own(n, q); };
    const cables = /** @type {any[]} */ (wiring(e, 'rack', !!o.effect)), sets = new Map(models.map((/** @type {any} */ m) => [m.mod, {}]));
    for (const n of inputs) {
      const i = decl(n).in.find((/** @type {any} */ q) => q.name === n.port); if (!i) continue;
      const by = i.by || 1; // (an effect's: rack-fx.js, unit)
      const m = (g.moves || []).find((/** @type {any} */ q) => q.node === n.id && q.param === 'v');
      if (!m) { sets.get(n.mod)[i.to || n.port] = round(value(n, 'v') * by); continue; }
      const lo = norm(i, m.lo * by), hi = norm(i, m.hi * by); sets.get(n.mod)[i.to || n.port] = round(m.lo * by); cables.push(['knob.' + (m.slot + 1), slotName(n.mod) + '.' + (i.to || n.port), round((hi - lo) / span(i))]);
    }
    // (a whole instrument built of parts: its own knobs that are moved, and what it hears: its voice's wiring, in its own slot)
    for (const m of models) if (m.inner) cables.push(...wiring(W().entry(g, m), slotName(m.mod), !!o.effect));
    for (const c of s.cables) {
      const from = c.from[0] ? slotName(c.from[0]) + '.' + c.from[1] : 'rack.' + c.from[1];
      if (c.back != null) { cables.push([from, 'rack.in.' + (c.back + 1), 1]); continue; }
      const n = by.get(c.to.id), i = decl(n).in.find((/** @type {any} */ q) => q.name === n.port); if (i) cables.push([from, slotName(n.mod) + '.' + (i.to || n.port), round(unitAmount(i) * value(n, 'amt'))]);
      else if (n.port === 'pitch' || n.port === 'gate') cables.push([from, slotName(n.mod) + '.' + n.port, round(value(n, 'amt'))]); // (which any unit has: Graph.cpp, plays)
    }
    const joints = (C && C.cords ? C.cords[k] : g.wires).filter((/** @type {any} */ w) => tie(by.get(w.from)) && tie(by.get(w.to))).map((/** @type {any} */ w) => {
      const a = /** @type {any} */ (by.get(w.from)), b = /** @type {any} */ (by.get(w.to)), port = (/** @type {any} */ n) => decl(n).port.find((/** @type {any} */ q) => q.name === n.port), kind = KINDS[Math.round(value(b, 'kind'))] || (port(a).domain === port(b).domain ? 'hold' : 'turn');
      return [slotName(a.mod) + '.' + a.port, slotName(b.mod) + '.' + b.port, kind, { amount: value(b, 'amount'), ratio: value(b, 'ratio'), stiff: value(b, 'stiff'), loss: value(b, 'loss') }]; });
    const slots = models.map((/** @type {any} */ m) => ({ name: slotName(m.mod), unit: m.unit, ...(m.inner ? { config: config(W().entry(g, m), o) } : FX() && FX().isFx(m.unit) ? FX().slot(m, o) : m.unit === 'nest' && !m.config ? { config: U().library[Math.round(value(m, 'patch'))] || U().library[0] } : m.config ? { config: m.config } : {}), level: 0, set: sets.get(m.mod) }));
    const late = models.some((/** @type {any} */ m) => FX() && FX().isFx(m.unit)) ? { through: through(s.graph) } : {};
    return { slots: [k ? { name: 'rack', unit: 'rack', ...life } : rack, ...slots], cables, joints, ...late };
  };
  const eight = C && (C.cords || C.corners.some((/** @type {any} */ c) => Object.keys(c).some(k => { const n = by.get(k.slice(0, k.lastIndexOf('.'))); return n && /^(MODEL IN|JOINT IN)$/.test(n.type); })));
  if (!eight) return { v: 2, name: e.name, ...patch(0) };
  return { v: 2, name: e.name, cube: Array.from({ length: 8 }, (_, k) => patch(k)), place: [0, 0, 0], paths: [['knob.x', 'x', 1], ['knob.y', 'y', 1], ['knob.z', 'z', 1]] };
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
root.S88RackNet = { CABLES, MODELS, unitOf, has, add, split, netOf, config, filled, norm, sides, own };
})();
