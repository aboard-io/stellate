// STELLATE 88 core: A RACK AS A CUBE (docs/RACK-CUBE.md), with no screen in it. Its eight corners are eight patches of the
// same modules: a knob that differs between corners is mixed by where the point stands, a cord at some corners only is
// turned up and down with it (os/core/rack-passes.js does both). The point is the operator's X, Y and Z, so what moves a
// wave cube moves this: LFOs, lanes, routes and paths. Corner K is at X = K's bit 1, Y = bit 2, Z = bit 4, 0 or 127.
//   g.cube  { corners: [{ "node.param": value }] x 8, cords: [[wire ...]] x 8 or none (the same at every corner),
//             at: [x, y, z], where the point stands to begin with, path: { corners: [k ...], beats }, what carries it }
// The page shows one corner at a time, view(g, k), an ordinary graph; put(g, seen, k) takes an edit of it back.
(function () {
'use strict';
const root = typeof window !== 'undefined' ? window : globalThis;
const NT = () => root.S88Micro.NODES, P = () => root.S88RackPasses;
/** @template T @param {T} x @returns {T} */
const clone = x => JSON.parse(JSON.stringify(x));
/** @param {unknown} a @param {unknown} b */
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** @param {number} k @returns {[number, number, number]} */
const at = k => [k & 1 ? 127 : 0, k & 2 ? 127 : 0, k & 4 ? 127 : 0];
/** a cable by its ends, however its sockets are written
 * @param {Map<string, MicroNode>} by @param {MicroWire} w */
const wireKey = (by, w) => {
  const from = by.get(w.from), to = by.get(w.to);
  return [w.from, from ? P().outPort(from, w.out) : -1, w.to, to ? P().inPort(to, w.in) : -1].join('|');
};
/** @param {MicroGraph} g */
const start = g => { if (!g.cube) g.cube = { corners: Array.from({ length: 8 }, () => ({})) }; };
/** @param {MicroNode} n @param {string} k */
const own = (n, k) => {
  const q = (NT()[n.type]?.params || []).find(x => x[0] === k);
  const v = n.p?.[k];
  return v != null ? +v : q ? +q[1] : 0;
};

/** the patch at corner K, a graph with no cube in it @param {MicroGraph} g @param {number} k @returns {MicroGraph} */
const view = (g, k) => {
  if (!g.cube) return g;
  const v = clone(g), cube = v.cube;
  if (!cube) return v;
  const c = cube.corners[k] || {};
  const cords = cube.cords?.[k];
  if (cords) v.wires = cords;
  delete v.cube;
  for (const n of v.nodes) for (const q of NT()[n.type]?.params || []) { const key = n.id + '.' + q[0], val = c[key]; if (val != null) n.p = { ...n.p, [q[0]]: val }; }
  return v;
};
/** what is the same at every corner said once, and what has gone forgotten @param {MicroGraph} g @returns {MicroGraph} */
const tidy = g => {
  const C = g.cube; if (!C) return g;
  /** @type {Map<string, MicroNode>} */
  const by = new Map(g.nodes.map(n => [n.id, n]));
  for (const key of new Set(C.corners.flatMap(c => Object.keys(c)))) {
    const cut = key.lastIndexOf('.'), n = by.get(key.slice(0, cut)), k = key.slice(cut + 1);
    if (!n) { C.corners.forEach(c => delete c[key]); continue; }
    const v = C.corners.map(c => c[key] ?? own(n, k)), v0 = v[0];
    if (v0 === undefined || v.some(q => q !== v0)) continue;
    n.p = { ...n.p, [k]: v0 }; C.corners.forEach(c => delete c[key]);
  }
  if (C.cords) {
    C.cords = C.cords.map(l => l.filter(w => by.has(w.from) && by.has(w.to)));
    const list = C.cords.map(l => l.map(w => wireKey(by, w)).sort());
    if (C.cords[0]) g.wires = clone(C.cords[0]);
    if (list.every(l => same(l, list[0]))) delete C.cords;
  }
  return g;
};
/** corner K changed to what SEEN (view(g, k), edited) says: knobs and cords are this corner's; modules, a setting read only
 * once and what is inside a module are every corner's @param {MicroGraph} g @param {MicroGraph} seen @param {number} k @returns {MicroGraph} */
const put = (g, seen, k) => {
  if (!g.cube) return seen;
  const was = view(g, k), out = clone(seen);
  /** @type {Map<string, MicroNode>} */
  const old = new Map(was.nodes.map(n => [n.id, n]));
  /** @type {Map<string, MicroNode>} */
  const base = new Map(g.nodes.map(n => [n.id, n]));
  out.cube = clone(g.cube);
  const C = out.cube;
  /** @type {Map<string, MicroNode>} */
  const by = new Map(out.nodes.map(n => [n.id, n]));
  const corner = C.corners[k];
  for (const n of out.nodes) {
    const o = old.get(n.id), b = base.get(n.id); if (!o || !b || o.type !== n.type) continue;
    for (const q of NT()[n.type]?.params || []) {
      const p = q[0], now = own(n, p), key = n.id + '.' + p;
      if (now !== own(o, p)) { if (P().movable(was, n.id, p).ok && corner) corner[key] = now; else { C.corners.forEach(c => delete c[key]); continue; } }
      if (own(b, p) !== now) n.p = { ...n.p, [p]: own(b, p) };
    }
  }
  /** @type {Map<string, MicroWire>} */
  const a = new Map(was.wires.map(w => [wireKey(old, w), w]));
  /** @type {Map<string, MicroWire>} */
  const z = new Map(out.wires.map(w => [wireKey(by, w), w]));
  const cords = C.cords || Array.from({ length: 8 }, () => clone(was.wires));
  /** @param {MicroWire} w */
  const inside = w => { const x = by.get(w.from), y = by.get(w.to); return !x || !y || (!!x.mod && x.mod === y.mod); };
  for (const [key, w] of a) if (!z.has(key) && inside(w)) cords.forEach((l, i) => { cords[i] = l.filter(q => !old.has(q.from) || !old.has(q.to) || wireKey(old, q) !== key); });
  /** @param {MicroWire} w */
  const fresh = w => !old.has(w.from) || !old.has(w.to); // (a module just put in brings its own wires)
  for (const [key, w] of z) if (!a.has(key) && (inside(w) || fresh(w))) cords.forEach((l, i) => { if (i !== k) l.push(w); });
  cords[k] = out.wires; C.cords = cords; return tidy(out);
};
/** corner A's patch put on corner B too @param {MicroGraph} g @param {number} a @param {number} b */
const copy = (g, a, b) => {
  const C = g.cube; if (!C) throw new TypeError('Missing cube');
  C.corners[b] = { ...C.corners[a] };
  const wa = C.cords?.[a]; if (C.cords && wa) C.cords[b] = clone(wa);
  tidy(g);
};
/** corner K's knobs, moved at random by up to AMOUNT (0..1) of their reach: those that can move while it sounds, no switch, no
 * level (REACH says what a knob's reach is: { lo, hi, log } in the node's numbers, or null to leave it)
 * @param {MicroGraph} g @param {number} k @param {number} amount
 * @param {(n: MicroNode, param: string) => { lo: number, hi: number, log?: boolean } | null} reach @param {() => number} [rnd] @returns {MicroGraph} */
const vary = (g, k, amount, reach, rnd = window.S88.dice) => {
  const v = view(g, k);
  for (const n of v.nodes) for (const p of Object.keys(n.knobs || {})) {
    const r = reach(n, p); if (!r || !P().movable(v, n.id, p).ok) continue; const now = own(n, p), log = r.log && r.lo > 0 && now > 0, to = (/** @type {number} */ x) => (log ? Math.log(x) : x), u = (to(now) - to(r.lo)) / (to(r.hi) - to(r.lo)), w = Math.max(0, Math.min(1, u + (rnd() * 2 - 1) * amount));
    n.p = { ...n.p, [p]: +(log ? Math.exp(to(r.lo) + w * (to(r.hi) - to(r.lo))) : r.lo + w * (r.hi - r.lo)).toPrecision(4) };
  }
  return put(g, v, k);
};
/** the rack with one patch again, corner K's @param {MicroGraph} g @param {number} k */
const flat = (g, k) => view(g, k);
/** how many knobs and cords differ between corners @param {MicroGraph} g */
const differs = g => {
  const C = g.cube; if (!C) return { knobs: 0, cords: 0 };
  /** @type {Map<string, MicroNode>} */
  const by = new Map(g.nodes.map(n => [n.id, n]));
  /** @type {Map<string, number>} */
  const n = new Map();
  for (const l of C.cords || []) for (const w of l) { const q = wireKey(by, w); n.set(q, (n.get(q) || 0) + 1); }
  return { knobs: new Set(C.corners.flatMap(c => Object.keys(c))).size, cords: [...n.values()].filter(q => q < 8).length };
};
/** @param {unknown} w @returns {w is MicroWire} */
const isWire = w => !!w && typeof w === 'object' && 'from' in w && typeof w.from === 'string' && 'to' in w && typeof w.to === 'string'
  && 'out' in w && (typeof w.out === 'string' || typeof w.out === 'number') && 'in' in w && (typeof w.in === 'string' || typeof w.in === 'number');
/** @param {unknown} q @returns {q is unknown[]} */
const three = q => Array.isArray(q) && q.length === 3 && q.every(x => { const v = Number(x); return v >= 0 && v <= 127; });
/** @param {unknown} q @returns {q is { corners: unknown[], beats: unknown }} */
const round = q => !!q && typeof q === 'object' && 'corners' in q && 'beats' in q && Array.isArray(q.corners) && q.corners.length > 1 && q.corners.length < 9 && q.corners.every(k => { const n = Number(k); return n >= 0 && n < 8; }) && root.S88._internal.SYNC_BEATS.indexOf(Number(q.beats)) > 0;
/** the path round CORNERS, BEATS to each @param {number[]} corners @param {number} sync */
const path = (corners, sync) => root.S88.path({ places: corners.map(k => { const [x, y, z] = at(k); return { x, y, z, sync, smooth: 1 }; }), loop: 0 });
/** @param {unknown} c @returns {Record<string, number>} */
const readCorner = c => c && typeof c === 'object' ? Object.fromEntries(Object.entries(c).filter(([, x]) => Number.isFinite(Number(x))).map(([k, x]) => [k, Number(x)])) : {};
/** @param {unknown} c @param {Set<string>} has @returns {c is MicroWire[][]} */
const isCords = (c, has) => Array.isArray(c) && c.length === 8 && c.every(l => Array.isArray(l) && l.every(w => isWire(w) && has.has(w.from) && has.has(w.to)));
/** what design.cube says, checked @param {MicroGraph} g @param {unknown} v @returns {boolean} */
const read = (g, v) => {
  if (!v || typeof v !== 'object' || !('corners' in v) || !Array.isArray(v.corners) || v.corners.length !== 8) return false;
  const has = new Set(g.nodes.map(n => n.id));
  const rawCords = 'cords' in v ? v.cords : undefined;
  if (rawCords && !isCords(rawCords, has)) return false;
  const rawAt = 'at' in v ? v.at : undefined;
  const rawPath = 'path' in v ? v.path : undefined;
  g.cube = {
    corners: v.corners.map(readCorner),
    ...(rawCords && isCords(rawCords, has) ? { cords: clone(rawCords) } : {}),
    ...(three(rawAt) ? { at: rawAt.map(Number) } : {}),
    ...(round(rawPath) ? { path: { corners: rawPath.corners.map(Number), beats: Number(rawPath.beats) } } : {}),
  };
  tidy(g); return true;
};
root.S88RackCube = { at, start, view, put, copy, vary, flat, differs, read, path };
})();
