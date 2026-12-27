// STELLATE 88 core: WHAT A RACK'S PATCH BECOMES BEFORE IT IS COMPILED (docs/STUDIO-INSTRUMENTS.md). The song keeps a rack
// as it was made: its modules and cables, the sliders of its matrix, the eight corners of its cube, and which knobs its
// instrument moves. A few passes turn that into plain nodes and cables for S88Micro.compile, which calls prepare() on
// every graph it is given; a graph with none of these goes through untouched (the same object).
//   g.matrix  { set: { "a|out|node|port": line }, ... }  a slider at a line joins that jack to it (os/core/rack-matrix.js)
//   g.cube    { corners: [{ "node.param": value }] x 8, cords: [[wire ...]] x 8, x, y, z }   eight patches, one a corner
//   KNOB 17 to 22 (SOURCES)                              the cube's point, and how the key is pressed, a voice at a time
//   MODEL and its like                                   the engine's models beside the rack: os/core/rack-net.js
//   g.moves   [{ slot, node, param, lo, hi, curve }]     slot 0..11: the instrument's own knobs, RACK 1 to 12
(function () {
'use strict';
const root = typeof window !== 'undefined' ? window : globalThis;
const T = (/** @type {string} */ type) => root.S88Micro.NODES[type];
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const MODELS = /^(MODEL|JOINT)\b/, joined = (/** @type {any} */ g, /** @type {any} */ w) => { const n = g.nodes.find((/** @type {any} */ x) => x.id === w.from); return !!n && n.type === 'JOINT OUT'; }; // (their knobs and joints are the patch's: S88RackNet)
const SLOTS = 12, FIRST = 4; // (KNOBs 5 to 16 of the compiled voice)

const inPort = (/** @type {any} */ n, /** @type {any} */ x) => (typeof x === 'number' ? x : T(n.type).ins.findIndex(q => q[0] === x));
const outPort = (/** @type {any} */ n, /** @type {any} */ x) => (typeof x === 'number' ? x : T(n.type).outs.findIndex(q => q[0] === x));
const W = () => root.S88Wholes;
/** node ID of a rack, one inside a whole instrument too (os/core/rack-whole.js), and the graph that it is in @param {any} g @param {string} id @returns {[any, any, string]} */
const inside = (g, id) => { const at = W() && W().split(g, id); return at ? [at[0].inner, at[0].inner.nodes.find((/** @type {any} */ n) => n.id === at[1]), at[1]] : [g, g.nodes.find((/** @type {any} */ n) => n.id === id), id]; };
const nodeMap = (/** @type {any} */ g) => new Map(g.nodes.map((/** @type {any} */ n) => [n.id, n]));
const wiredTo = (/** @type {any} */ g, /** @type {any} */ n, /** @type {number} */ i) => g.wires.some((/** @type {any} */ w) => w.to === n.id && inPort(n, w.in) === i);

/** can this setting be moved while a note sounds? 'node' (a number of its own), 'input' (a free input of its name), or why not
 * @param {any} rack @param {string} name @param {string} param */
const movable = (rack, name, param) => {
  const [g, n, node] = inside(rack, name); if (!n || !T(n.type)) return { ok: false, why: 'It is not in this rack now' };
  if (n.type === 'NUMBER' && param === 'v') return { ok: true, how: 'node' };
  if (n.type === 'MODEL IN' || (n.type === 'JOINT IN' && param !== 'kind')) return { ok: true, how: 'model' }; // (a number of the patch's, not the program's)
  const i = T(n.type).ins.findIndex(q => q[0] === param);
  if (i < 0) return { ok: false, why: 'It is read once, as a note starts' };
  if (wiredTo(g, n, i) || g.cube?.cords?.some((/** @type {any[]} */ wires) =>
    wiredTo({ wires }, n, i))) return { ok: false, why: 'A cable moves it already' };
  return { ok: true, how: 'input' };
};

/** a control that is a number, a KNOB or a mix of corners, put where a setting is @param {any} g @param {any} n @param {string} param @param {(id: string) => any[]} make */
const feed = (g, n, param, make) => {
  const how = movable(g, n.id, param); if (!how.ok) return false;
  if (how.how === 'node') { // (its cables stay: the same id, its one output a control)
    const at = g.nodes.indexOf(n), list = make(n.id); g.nodes.splice(at, 1, ...list.map((/** @type {any} */ q) => (q.id === n.id ? { ...n, ...q } : q))); return true;
  }
  const id = '_m.' + n.id + '.' + param, list = make(id); g.nodes.push(...list); g.wires.push({ from: id, out: 0, to: n.id, in: param }); return true;
};

// ---- what a KNOB node past the sixteen follows: the point in the cube (the operator's X, Y, Z: patch.rackCube), or how the
// key is played, each voice its own: a source of the mod matrix sent to one of the twelve that nothing else has, from the
// last down. The song's patch carries those routes (S88Racks writes them with every edit)
const SOURCES = ['X', 'Y', 'Z', 'PRESSURE', 'MOD WHEEL', 'RELEASE VEL'], SRC0 = 16;
const sourceOf = (/** @type {any} */ n) => (n.type === 'KNOB' && n.p && Math.round(+n.p.knob) >= SRC0 ? Math.round(+n.p.knob) - SRC0 : -1);
/** { cube: does it follow the point, routes: [{ src, slot }] } @param {any} g */
const wants = g => {
  const used = new Set(((g && g.moves) || []).map((/** @type {any} */ m) => m.slot)), free = Array.from({ length: SLOTS }, (_, i) => SLOTS - 1 - i).filter(i => !used.has(i)), src = [...new Set(((g && g.nodes) || []).flatMap((/** @type {any} */ n) => (n.inner ? n.inner.nodes : [n])).map(sourceOf))].filter(q => q >= 0).sort((a, b) => a - b);
  const hands = src.filter(q => q >= 3 && SOURCES[q]);
  const routes = hands.slice(0, free.length).map((q, i) => ({ src: SOURCES[q], slot: free[i] }));
  return { cube: !!g?.cube || src.some(q => q < 3), routes,
    ...(hands.length > free.length ? { short: true } : {}) };
};
const sources = (/** @type {any} */ g) => {
  const w = wants(g);
  /** (KNOBs 1 to 3 are the point's now: a design's own stand where they were set; one with X cabled is not a knob at all) */ const still = (/** @type {any} */ n) => { const k = Math.round(+((n.p && n.p.knob) || 0)); if (n.type !== 'KNOB' || !w.cube || k > 2 || wiredTo(g, n, 0)) return n;
    const u = ((g.defaults || [0, 50, 50, 50])[k] ?? 50) / 100, lo = n.p.lo ?? 0, hi = n.p.hi ?? 1; return { ...n, type: 'C+', p: { a: n.p.curve >= 0.5 && lo > 0 && hi > 0 ? lo * Math.pow(hi / lo, u) : lo + (hi - lo) * u, b: 0 } }; };
  g.nodes = g.nodes.map((/** @type {any} */ n) => { const q = sourceOf(n); if (q < 0) return still(n); if (q < 3) return { ...n, p: { ...n.p, knob: q } };
    const r = w.routes.find(x => x.src === SOURCES[q]); return r ? { ...n, p: { ...n.p, knob: FIRST + r.slot } } : { ...n, type: 'NUMBER', knobs: undefined, p: { v: n.p.lo ?? 0 } }; });
};

// ---- the instrument's knobs
const moves = (/** @type {any} */ g) => {
  for (const m of g.moves || []) {
    const n = g.nodes.find((/** @type {any} */ x) => x.id === m.node); if (!n || MODELS.test(n.type)) continue;
    feed(g, n, m.param, id => [{ id, type: 'KNOB', x: n.x, y: n.y, p: { knob: FIRST + clamp(m.slot | 0, 0, SLOTS - 1), lo: +m.lo, hi: +m.hi, curve: m.curve ? 1 : 0 } }]);
  }
};

// ---- the matrix (S88RackMatrix keeps it): every slider standing at a line joins its jack to it. Outputs on one line are
// averaged, as sources of equal impedance on one wire are (two of them, half of each); an input takes the line's, and the
// sum of two when it stands at a line above and at one below. A cord in an input takes it from the matrix
const matrix = (/** @type {any} */ g) => {
  if (!g.matrix || !g.matrix.set) return;
  /** @type {Map<string, { port: number, n: any, from: { id: string, port: number, ctl: () => { id: string, port: number }, sound: boolean }[] }>} */ const taken = new Map();
  let k = 0; const make = (/** @type {string} */ type, p = /** @type {any} */ ({})) => { const id = '_l' + k++; g.nodes.push({ id, type, x: 0, y: 0, p }); return id; };
  const join = (/** @type {any} */ a, /** @type {string} */ to, /** @type {number} */ i) => g.wires.push({ from: a.id, out: a.port, to, in: i });
  for (const l of root.S88RackMatrix.lines(g)) {
    if (!l.outs.length || !l.ins.length) continue;
    const sound = l.outs.some((/** @type {any} */ o) => T(o.n.type).outs[o.port][1] === 'a'); let src = { id: l.outs[0].n.id, port: l.outs[0].port };
    for (const o of l.outs.slice(1)) { const id = make(sound ? 'ADD' : 'C+'); join(src, id, 0); join({ id: o.n.id, port: o.port }, id, 1); src = { id, port: 0 }; }
    if (l.outs.length > 1) { const id = make(sound ? 'GAIN' : 'Cx', sound ? { amt: 1 / l.outs.length } : { b: 1 / l.outs.length }); join(src, id, 0); src = { id, port: 0 }; }
    /** @type {{ id: string, port: number } | null} */ let held = null;
    const ctl = () => { if (!sound) return src; if (!held) { held = { id: make('CONTROL'), port: 0 }; join(src, held.id, 0); } return held; };
    for (const i of l.ins) {
      if (wiredTo(g, i.n, i.port) && !taken.has(i.n.id + '|' + i.port)) continue;
      const key = i.n.id + '|' + i.port, e = taken.get(key) || { n: i.n, port: i.port, from: [] }; e.from.push({ ...src, ctl, sound }); taken.set(key, e);
    }
  }
  for (const e of taken.values()) {
    const wants = T(e.n.type).ins[e.port][1] === 'c'; let at = /** @type {{ id: string, port: number } | null} */ (null);
    for (const f of e.from) { const s = wants ? f.ctl() : { id: f.id, port: f.port }; if (!at) { at = s; continue; } const id = make(wants ? 'C+' : 'ADD'); join(at, id, 0); join(s, id, 1); at = { id, port: 0 }; }
    if (at) join(at, e.n.id, e.port);
  }
};

// ---- the cube: a rack whose eight corners are eight patches of it. X, Y and Z are the voice's knobs 1 to 3, so the
// machine's cube X, Y and Z (its LFOs, its lanes, its paths) move through them. A knob that differs between corners is a
// mix of the eight; a cable at some corners only is turned up and down by the same weights
const cube = (/** @type {any} */ g) => {
  const C = g.cube; if (!C || !Array.isArray(C.corners)) return;
  const at = Array.from({ length: 8 }, (_, k) => C.corners[k] || C.corners[0] || {});
  let n0 = 0; const ctl = (/** @type {string} */ type, /** @type {any} */ p) => { const id = '_c' + n0++; g.nodes.push({ id, type, x: 0, y: 0, p }); return id; };
  const wire = (/** @type {string} */ a, /** @type {string} */ b, /** @type {any} */ i) => g.wires.push({ from: a, out: 0, to: b, in: i });
  /** @type {string[]} */ const axis = [];
  const ax = (/** @type {number} */ k) => axis[k] || (axis[k] = ctl('KNOB', { knob: k, lo: 0, hi: 1 }));
  /** eight numbers at (x, y, z), as few nodes as they need: along an axis where nothing changes there is none @param {number[]} v @param {number} k @returns {number | string} */
  const nest = (v, k) => { // v: 2^(k+1) numbers, axis k the highest
    if (v.every(q => q === v[0])) return v[0];
    const h = v.length / 2, lo = v.slice(0, h), hi = v.slice(h); if (lo.every((q, i) => q === hi[i])) return mix(lo, k - 1);
    if (h === 1) { const m = ctl('Cx', { b: hi[0] - lo[0] }); wire(ax(k), m, 0); if (!lo[0]) return m; const s = ctl('C+', { b: lo[0] }); wire(m, s, 0); return s; }
    const a = mix(lo, k - 1), d = mix(hi.map((q, i) => q - lo[i]), k - 1), m = ctl('Cx', typeof d === 'number' ? { b: d } : {}); wire(ax(k), m, 0); if (typeof d === 'string') wire(d, m, 1);
    if (a === 0) return m; const s = ctl('C+', typeof a === 'number' ? { b: a } : {}); wire(m, s, 0); if (typeof a === 'string') wire(a, s, 1); return s;
  };
  /** what NEST makes for the same numbers, made once @type {Map<string, number | string>} */ const made = new Map();
  const mix = (/** @type {number[]} */ v, /** @type {number} */ k) => { const id = k + ':' + v.join(), had = made.get(id); if (had != null) return had; const r = nest(v, k); made.set(id, r); return r; };
  const cost = (/** @type {number[]} */ v) => { let c = 0; const go = (/** @type {number[]} */ q) => { if (q.every(x => x === q[0])) return; const h = q.length / 2, lo = q.slice(0, h), d = q.slice(h).map((x, i) => x - lo[i]); go(lo); if (d.some(x => x)) { go(d); c += lo.some(x => x) ? 2 : 1; } }; go(v); return c; };
  /** a knob's eight numbers: nested, or, where few corners differ, the number most of them have and each other corner's weight, which every knob shares */
  const knob = (/** @type {number[]} */ v) => {
    const times = (/** @type {number} */ q) => v.filter(x => x === q).length, base = v.reduce((a, q) => (times(q) > times(a) ? q : a), v[0]), other = v.map((q, i) => i).filter(i => v[i] !== base); if (2 * other.length >= cost(v)) return mix(v, 2);
    let s = ''; for (const i of other) { const m = ctl('Cx', { b: v[i] - base }); wire(/** @type {string} */ (mix(v.map((_, q) => (q === i ? 1 : 0)), 2)), m, 0); const a = ctl('C+', s ? {} : { b: base }); wire(m, a, 0); if (s) wire(s, a, 1); s = a; } return s;
  };
  const keys = [...new Set(at.flatMap(c => Object.keys(c)))];
  for (const key of keys) {
    const cut = key.lastIndexOf('.'), node = key.slice(0, cut), param = key.slice(cut + 1), n = g.nodes.find((/** @type {any} */ x) => x.id === node); if (!n || MODELS.test(n.type)) continue;
    const own = n.p && n.p[param] != null ? +n.p[param] : (T(n.type).params.find(q => q[0] === param) || [])[1]; if (own == null) continue;
    const v = at.map(c => (c[key] != null ? +c[key] : +own));
    if (v.every(q => q === v[0])) { n.p = { ...n.p, [param]: v[0] }; continue; }
    if (!movable(g, node, param).ok) { n.p = { ...n.p, [param]: v[0] }; continue; } // (read once: corner 1's, and the page says so)
    const m = knob(v);
    if (typeof m === 'number') continue;
    if (n.type === 'NUMBER') { g.nodes[g.nodes.indexOf(n)] = { ...n, type: 'C+', knobs: undefined, p: { b: 0 } }; wire(m, node, 0); } // (its cables stay, whichever corners have them)
    else wire(m, node, param);
  }
  if (!Array.isArray(C.cords)) return;
  const by = nodeMap(g), all = new Map(), name = (/** @type {any} */ w) => [w.from, outPort(by.get(w.from), w.out), w.to, inPort(by.get(w.to), w.in)].join('|');
  C.cords.forEach((/** @type {any[]} */ list, /** @type {number} */ k) => (list || []).forEach(w => { if (!by.has(w.from) || !by.has(w.to)) return; const id = name(w), e = all.get(id) || { w, on: Array(8).fill(0) }; e.on[k] = 1; all.set(id, e); }));
  /** @type {Map<string, any[]>} */ const into = new Map();
  for (const e of all.values()) { const k = e.w.to + '|' + inPort(by.get(e.w.to), e.w.in); (into.get(k) || into.set(k, []).get(k)).push(e); }
  g.wires = g.wires.filter((/** @type {any} */ w) => !by.has(w.to) || !by.has(w.from) || !into.has(w.to + '|' + inPort(by.get(w.to), w.in)));
  for (const list of into.values()) {
    const to = by.get(list[0].w.to), port = inPort(to, list[0].w.in), sound = T(to.type).ins[port][1] === 'a'; /** @type {string | null} */ let sum = null;
    if (list.length === 1 && list[0].on.every((/** @type {number} */ q) => q)) { g.wires.push(list[0].w); continue; }
    for (const e of list) {
      const w = mix(e.on, 2), gate = ctl(sound ? 'GAIN' : 'Cx', typeof w === 'number' ? (sound ? { amt: w } : { b: w }) : {}); g.wires.push({ ...e.w, to: gate, in: 0 }); if (typeof w === 'string') wire(w, gate, 1);
      if (sum == null) sum = gate; else { const s = ctl(sound ? 'ADD' : 'C+', {}); wire(sum, s, 0); wire(gate, s, 1); sum = s; }
    }
    wire(/** @type {string} */ (sum), to.id, port);
  }
};

// ---- a case (os/core/rack-case.js) is full of inputs nothing is patched to and numbers that only feed numbers. What they
// come to is worked out here, once, so an empty jack costs the voice nothing. What is folded follows from what is wired and
// from numbers with a panel's own switch or sum, never from an amount knob, so that a turned knob is the same program
const lean = (/** @type {any} */ g) => {
  const by = nodeMap(g), into = /** @type {Map<string, any>} */ (new Map()), at = (/** @type {any} */ n, /** @type {number} */ i) => n.id + '|' + i;
  /** a jack with two cords or more is their sum: what has one is never folded */ const many = new Set();
  for (const w of g.wires) { const n = by.get(w.to); if (n && by.has(w.from) && T(n.type)) if (into.has(at(n, inPort(n, w.in)))) many.add(n.id); else into.set(at(n, inPort(n, w.in)), { from: w.from, port: outPort(by.get(w.from), w.out) }); }
  const own = (/** @type {any} */ n, /** @type {string} */ k) => { const q = T(n.type).params.find((/** @type {any} */ x) => x[0] === k); return n.p && n.p[k] != null ? +n.p[k] : q ? +q[1] : 0; };
  /** what node ID comes to: a number, { same: another's output }, or null: itself @type {Map<string, any>} */ const done = new Map();
  /** @param {any} n @param {number} i @returns {any} */
  const input = (n, i) => { const w = into.get(at(n, i)); if (!w) return null; const v = worth(w.from); return typeof v === 'number' || v === 'none' ? v : v && v.same ? v.same : w; };
  /** a knob of the panel's own: it turns, so it is never folded */ const turns = (/** @type {any} */ n, /** @type {string} */ k) => !!(n.knobs && n.knobs[k]);
  /** what a control input reads: a number, another's output, or its own knob ('knob') */ const read = (/** @type {any} */ n, /** @type {any} */ w, /** @type {string} */ k) => w === 'none' ? 0 : w != null ? w : turns(n, k) ? 'knob' : own(n, k);
  const HUSH = /^(DRIVE|SATURATE|CLIP|RECTIFY|PAN|LOWPASS|HIGHPASS|ALLPASS|BANDPASS|BUTTER|ELLIPTIC|XOVER|DELAY|SMOOTH|FOLLOW)$/, silent = (/** @type {any} */ q) => q == null || q === 'none' || q === 0;
  /** @param {string} id @returns {any} */
  const worth = id => {
    if (done.has(id)) return done.get(id); done.set(id, null); // (a loop: itself)
    const n = by.get(id), k = n.type, a = () => input(n, 0), b = () => input(n, 1); let v = /** @type {any} */ (null); if (many.has(id)) return null;
    if (k === 'NUMBER') v = turns(n, 'v') ? null : own(n, 'v');
    else if (k === 'CONTROL') { const x = a(); if (x == null || x === 'none') v = 0; else if (typeof x === 'number') v = x; }
    else if (k === 'C+' || k === 'Cx' || k === 'C/') {
      const x = read(n, a(), 'a'), y = read(n, b(), 'b'), wire = (/** @type {any} */ q) => q && typeof q === 'object' ? { same: q } : null;
      if (typeof x === 'number' && typeof y === 'number') v = k === 'C+' ? x + y : k === 'Cx' ? x * y : y ? x / y : 0;
      else if (k === 'Cx' && (x === 0 || y === 0)) v = 0;
      else if (x === (k === 'C+' ? 0 : 1) && k !== 'C/') v = wire(y);
      else if (y === (k === 'C+' ? 0 : 1)) v = wire(x);
    } else if (k === 'KNOB') { const x = a(); if (typeof x === 'number' && !['lo', 'hi', 'curve'].some(q => turns(n, q))) { const lo = own(n, 'lo'), hi = own(n, 'hi'), u = clamp(x, -1e9, 1e9); v = own(n, 'curve') >= 0.5 && lo > 0 && hi > 0 ? lo * Math.pow(hi / lo, u) : null; } }
    else if (k === 'GAIN' && a() == null) v = 'none';
    else if (k === 'GAIN' && (a() === 'none' || b() === 0)) v = 'none';
    else if (k === 'MULT' && (a() == null || b() == null || a() === 'none' || b() === 'none')) v = 'none';
    else if (HUSH.test(k) && silent(a())) v = 'none'; // (nothing in, nothing out)
    else if (k === 'PAIR' && silent(a()) && silent(b())) v = 'none';
    else if (k === 'ADD') { const x = a(), y = b(), no = (/** @type {any} */ q) => q == null || q === 'none' || q === 0; if (no(x) && no(y)) v = 'none'; else if (no(y) && typeof x === 'object') v = { same: x }; else if (no(x) && typeof y === 'object') v = { same: y }; }
    done.set(id, v); return v;
  };
  /** @type {Map<number, string>} */ const made = new Map(); const wires = /** @type {any[]} */ ([]), extra = /** @type {any[]} */ ([]);
  const number = (/** @type {number} */ v) => { let id = made.get(v); if (!id) { id = '_n' + made.size; made.set(v, id); extra.push({ id, type: 'NUMBER', x: 0, y: 0, p: { v } }); } return id; };
  for (const w of g.wires) {
    const n = by.get(w.to); if (!n || !by.has(w.from) || !T(n.type)) { wires.push(w); continue; }
    const i = inPort(n, w.in), v = worth(w.from), q = T(n.type).ins[i];
    if (v === 'none') { if (!T(n.type).params.some((/** @type {any} */ p) => p[0] === q[0])) continue; wires.push({ from: number(0), out: 0, to: n.id, in: i }); continue; }
    if (typeof v === 'number') wires.push({ from: number(v), out: 0, to: n.id, in: i });
    else if (v && v.same) wires.push({ from: v.same.from, out: v.same.port, to: n.id, in: i });
    else wires.push(w);
  }
  g.wires = wires; g.nodes = g.nodes.concat(extra);
};

// ---- a cord marked NORMAL is not a cord but the inside of the jack it leaves: what a module gives is heard, until a cord takes it
// anywhere else. Out of either side of a pair, it takes both (as a jack that breaks what it is plugged into)
const normals = (/** @type {any} */ g) => {
  if (!g.wires.some((/** @type {any} */ w) => w.normal)) return; const by = nodeMap(g), of = (/** @type {any} */ w) => (by.get(w.from) || {}).mod || w.from;
  const held = new Set(g.wires.filter((/** @type {any} */ w) => w.normal).map((/** @type {any} */ w) => w.from)), gone = new Set(g.wires.filter((/** @type {any} */ w) => !w.normal && held.has(w.from) && (by.get(w.to) || {}).mod !== of(w)).map(of));
  g.wires = g.wires.filter((/** @type {any} */ w) => !w.normal || !gone.has(of(w)));
};

/** the graph the compiler gets, or, WHOLE, before its models are taken out of it @param {any} g @param {boolean} [whole] @returns {any} */
const prepare = (g, whole) => {
  if (!g || !Array.isArray(g.nodes) || !(g.matrix || g.cube || g.case || g.jacks || (g.moves && g.moves.length) || g.wires.some((/** @type {any} */ w) => w.normal) || g.nodes.some((/** @type {any} */ n) => sourceOf(n) >= 0 || n.type === 'MODEL'))) return g;
  const { matrix: m, cube: c0, moves: v, case: k, ...rest } = g, c = c0 && c0.cords && root.S88RackNet && root.S88RackNet.has(g) ? { ...c0, cords: c0.cords.map((/** @type {any[]} */ l) => l.filter(w => !joined(g, w))) } : c0, out = { ...rest, matrix: m, cube: c, moves: v, nodes: g.nodes.map((/** @type {any} */ n) => ({ ...n, p: { ...n.p } })), wires: (g.wires || []).slice() };
  if (root.S88RackNet && root.S88RackNet.has(g) && c0 && c0.cords) out.ties = c0.cords.flat().filter((/** @type {any} */ w) => joined(g, w));
  normals(out); sources(out); moves(out); if (g.jacks) W().jacks(out); matrix(out); cube(out); if (k) lean(out);
  delete out.matrix; delete out.cube; delete out.moves; return !whole && root.S88RackNet && root.S88RackNet.has(out) ? root.S88RackNet.split(out).graph : out;
};
/** where a value stands on a move's reach, 0 to 100, and back (CURVE: even in octaves) */
const norm = (/** @type {any} */ m, /** @type {number} */ v) => clamp(100 * (m.curve && m.lo > 0 && m.hi > 0 ? Math.log(Math.max(v, 1e-9) / m.lo) / Math.log(m.hi / m.lo) : (v - m.lo) / ((m.hi - m.lo) || 1)), 0, 100);
// The classics declare their live controls with design.ride in classics.spl.
// Choose from those same plug-in slots without remapping any host parameter.
/** @type {Record<string, [string, Record<string, string>]>} */
const fronts = {
  silverfish: ['Bass', { cutoff: 'Cutoff', resonance: 'Reso', env: 'Env', decay: 'Decay',
    accent: 'Accent', tune: 'Tune', wave: 'Wave', drive: 'Drive' }],
  walnut: ['Bass', { cutoff: 'Cutoff', emphasis: 'Peak', contour: 'Contour', vol1: 'Low',
    vol2: 'Middle', vol3: 'High', feedback: 'Feedback', decay: 'Decay' }],
  quintet: ['Brass', { cutoff: 'Cutoff', resonance: 'Peak', env_amount: 'Env', wheel: 'Wheel',
    bend: 'Bend', poly_env: 'Contour', lfo: 'Speed', mix_b: 'Blend' }],
  orrery: ['Texture', { cutoff: 'Cutoff', resonance: 'Peak', env_cut: 'Env', shape: 'Shape',
    detune: 'Detune', lfo1_rate: 'Orbit', env2_release: 'Release', wide: 'Width' }],
  snapper: ['Bass', { lp_cutoff: 'Top', lp_peak: 'Top Peak', hp_cutoff: 'Bottom', hp_peak: 'Low Peak',
    lp_env: 'Env', drive: 'Drive', decay: 'Decay', vol2: 'Second' }],
  basement: ['Bass', { cutoff: 'Cutoff', resonance: 'Peak', env: 'Env', decay: 'Decay',
    saw: 'Saw', pulse: 'Pulse', sub: 'Sub', width: 'Width' }],
  cricket: ['Lead', { cutoff: 'Cutoff', peak: 'Peak', env: 'Env', decay1: 'Decay',
    vol1: 'First', vol2: 'Second', battery: 'Battery', lfo: 'Wobble' }],
  tandem: ['Lead', { cutoff: 'Cutoff', resonance: 'Peak', env: 'Env', decay: 'Decay',
    freq2: 'Second', third: 'Third', lfo: 'Wobble', steps: 'Throws' }],
  taproot: ['Sequence', { cutoff: 'Cutoff', resonance: 'Peak', env: 'Env', loud_decay: 'Decay',
    root1: 'Root 1', root2: 'Root 2', root3: 'Root 3', root4: 'Root 4' }],
  triphammer: ['Drums', { cutoff: 'Cutoff', resonance: 'Peak', filter_env: 'Env', decay: 'Decay',
    freq2: 'Second', fm: 'Bent', noise: 'Noise', pitch_decay: 'Fall' }],
  chandelier: ['Brass', { cutoff: 'Cutoff', emphasis: 'Peak', contour: 'Contour', mix3: 'Third',
    voice3: 'Shake', voice_env: 'Bend', unwell: 'Unwell', wheel: 'Wheel' }],
  promenade: ['Pad', { cutoff: 'Cutoff', resonance: 'Reso', env_amount: 'Env', sub: 'Sub',
    late: 'Late', stride: 'Stride', pace: 'Pace', company: 'Company' }],
  turnstile: ['Keys', { cutoff: 'Cutoff', emphasis: 'Peak', contour: 'Contour', drive: 'Drive',
    unwell: 'Unwell', mix4: 'Fourth', glide: 'Glide', wheel: 'Wheel' }],
  vespers: ['Strings', { tone: 'Tone', strings8: 'Strings', men: 'Men', women: 'Women',
    through: 'Shutters', ensemble: 'Ensemble', chant: 'Chant', attack: 'Attack' }],
  bellwether: ['Bell', { cross: 'Cross', timbre: 'Fold', west: 'Free', index: 'Locked',
    beat: 'Beat', feedback: 'Feedback', bite: 'Bite', decay: 'Decay' }],
  roundelay: ['Texture', { round: 'Round', spin: 'Spin', beats: 'Beats', after: 'Wait',
    fold1: 'Fold 1', fold2: 'Fold 2', fold3: 'Fold 3', decay: 'Decay' }],
  brigade: ['Pluck', { tone: 'Tone', ring: 'Ring', bow: 'Bow', air: 'Air',
    pails: 'Pails', breath: 'Breath', second: 'Second', sway: 'Sway' }],
  spindrift: ['Wind', { breath: 'Breath', ring: 'Ring', top: 'Top', grip: 'Grip',
    second: 'Second', meet: 'Meet', mix: 'Mix', colour: 'Colour' }],
  // (six is all it has that a lane may move; the rest is in its page)
  sextant: ['FM', { bright: 'Bright', feedback: 'Feedback', metal: 'Metal', time: 'Time',
    wheel: 'Wheel', level: 'Level' }]
};
const denorm = (/** @type {any} */ m, /** @type {number} */ q) => (m.curve && m.lo > 0 && m.hi > 0 ? m.lo * Math.pow(m.hi / m.lo, q / 100) : m.lo + (m.hi - m.lo) * q / 100);

/** knob NAME of node ID put on the next of the twelve, over all of its reach: a script's way of saying which knobs lanes,
 * LFOs and controllers move from the start. '' or why not @param {any} g @param {{ id: string, name?: string }} a */
const ride = (g, a) => {
  const name = a.name || 'v', n = g.nodes.find((/** @type {any} */ x) => x.id === a.id), can = movable(g, a.id, name); if (!can.ok) return can.why || 'No node ' + a.id;
  const M = g.moves = g.moves || [], had = new Set(M.map((/** @type {any} */ m) => m.slot).concat(wants(g).routes.map((/** @type {any} */ q) => q.slot))); let slot = 0; while (had.has(slot)) ++slot;
  if (slot >= SLOTS) return 'All twelve are used'; if (M.some((/** @type {any} */ m) => m.node === n.id && m.param === name)) return '';
  const model = n.type === 'MODEL IN' && g.nodes.find((/** @type {any} */ x) => x.type === 'MODEL' && x.mod === n.mod), i = model && root.S88RackNet.unitOf(model).in.find((/** @type {any} */ q) => q.name === n.port);
  const q = T(n.type).params.find((/** @type {any} */ x) => x[0] === name) || [name, 0, 0, 1], d = n.dial && n.dial[name];
  M.push(i ? { slot, node: n.id, param: name, lo: i.reach ? i.reach[0] : i.lo, hi: i.reach ? i.reach[1] : i.hi,
      curve: i.log ? 1 : 0 }
    : { slot, node: n.id, param: name, lo: q[2], hi: q[3],
      curve: d && d.curve === 'log' && q[2] > 0 ? 1 : 0 });
  const face = model ? fronts[model.unit] : null;
  if (face && !g.instrument) {
    const [family, labels] = face, by = nodeMap(g);
    const slots = M.flatMap((/** @type {any} */ m) => {
      const knob = by.get(m.node);
      const name = knob.mod === n.mod && labels[knob.port];
      return name ? [{ id: 'k/' + (m.slot + 1), name, slot: m.slot }] : [];
    });
    if (slots.length === Object.keys(labels).length) {
      const starts = stand(g);
      for (const s of slots) s.start = starts[s.slot];
      g.instrument = { family, slots, next: SLOTS + 1 };
    }
  }
  return '';
};
/** where the twelve stand for the knobs of G as they are set; those of the moves that OF says, or all @param {any} g @param {number[]} [rack] @param {((m: any) => boolean) | null} [of] */
const stand = (g, rack, of = null) => { const out = Array.from({ length: SLOTS }, (_, i) => (rack || [])[i] ?? 50); for (const m of g.moves || []) { if (of && !of(m)) continue; const n = inside(g, m.node)[1], q = n && T(n.type).params.find((/** @type {any} */ x) => x[0] === m.param); if (q) out[m.slot] = Math.round(norm(m, n.p && n.p[m.param] != null ? +n.p[m.param] : +q[1]) * 1000) / 1000; } return out; };

root.S88RackPasses = { ride, stand, SLOTS, SOURCES, wants, prepare, movable, norm, denorm, inPort, outPort };
})();
