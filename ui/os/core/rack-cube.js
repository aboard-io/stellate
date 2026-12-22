// STELLATE 88 core: A RACK AS A CUBE (docs/RACK-CUBE.md), with no screen in it. Its eight corners are eight patches of the
// same modules: a knob that differs between corners is mixed by where the point stands, a cord at some corners only is
// turned up and down with it (os/core/rack-passes.js does both). The point is the operator's X, Y and Z, so what moves a
// wave cube moves this: LFOs, lanes, routes and paths. Corner K is at X = K's bit 1, Y = bit 2, Z = bit 4, 0 or 127.
//   g.cube  { corners: [{ "node.param": value }] x 8, cords: [[wire ...]] x 8 or none (the same at every corner),
//             at: [x, y, z], where the point stands to begin with, path: { corners: [k ...], beats }, what carries it }
// The page shows one corner at a time, view(g, k), an ordinary graph; put(g, seen, k) takes an edit of it back.
(function () {
'use strict';
const root = /** @type {any} */ (typeof window !== 'undefined' ? window : globalThis);
const NT = () => root.S88Micro.NODES, P = () => root.S88RackPasses;
const clone = (/** @type {any} */ x) => JSON.parse(JSON.stringify(x));
const same = (/** @type {any} */ a, /** @type {any} */ b) => JSON.stringify(a) === JSON.stringify(b);
const at = (/** @type {number} */ k) => [k & 1 ? 127 : 0, k & 2 ? 127 : 0, k & 4 ? 127 : 0];
/** a cable by its ends, however its sockets are written */
const wireKey = (/** @type {Map<string, any>} */ by, /** @type {any} */ w) => [w.from, P().outPort(by.get(w.from), w.out), w.to, P().inPort(by.get(w.to), w.in)].join('|');
const start = (/** @type {any} */ g) => { if (!g.cube) g.cube = { corners: Array.from({ length: 8 }, () => ({})) }; };
const own = (/** @type {any} */ n, /** @type {string} */ k) => { const q = (NT()[n.type].params || []).find((/** @type {any} */ x) => x[0] === k); return n.p && n.p[k] != null ? +n.p[k] : q ? +q[1] : 0; };

/** the patch at corner K, a graph with no cube in it @param {any} g @param {number} k */
const view = (g, k) => {
  if (!g.cube) return g; const v = clone(g), c = v.cube.corners[k] || {}; if (v.cube.cords) v.wires = v.cube.cords[k]; delete v.cube;
  for (const n of v.nodes) for (const q of NT()[n.type] ? NT()[n.type].params : []) { const key = n.id + '.' + q[0]; if (c[key] != null) n.p = { ...n.p, [q[0]]: c[key] }; }
  return v;
};
/** what is the same at every corner said once, and what has gone forgotten @param {any} g */
const tidy = g => {
  const C = g.cube, by = new Map(g.nodes.map((/** @type {any} */ n) => [n.id, n])); if (!C) return g;
  for (const key of new Set(C.corners.flatMap((/** @type {any} */ c) => Object.keys(c)))) {
    const cut = /** @type {string} */ (key).lastIndexOf('.'), n = by.get(/** @type {string} */ (key).slice(0, cut)), k = /** @type {string} */ (key).slice(cut + 1);
    if (!n) { C.corners.forEach((/** @type {any} */ c) => delete c[/** @type {string} */ (key)]); continue; }
    const v = C.corners.map((/** @type {any} */ c) => c[/** @type {string} */ (key)] ?? own(n, k)); if (v.some((/** @type {number} */ q) => q !== v[0])) continue;
    n.p = { ...n.p, [k]: v[0] }; C.corners.forEach((/** @type {any} */ c) => delete c[/** @type {string} */ (key)]);
  }
  if (C.cords) {
    C.cords = C.cords.map((/** @type {any[]} */ l) => l.filter(w => by.has(w.from) && by.has(w.to))); const list = C.cords.map((/** @type {any[]} */ l) => l.map(w => wireKey(/** @type {any} */ (by), w)).sort());
    g.wires = clone(C.cords[0]); if (list.every((/** @type {any} */ l) => same(l, list[0]))) delete C.cords;
  }
  return g;
};
/** corner K changed to what SEEN (view(g, k), edited) says: knobs and cords are this corner's; modules, a setting read only
 * once and what is inside a module are every corner's @param {any} g @param {any} seen @param {number} k */
const put = (g, seen, k) => {
  if (!g.cube) return seen; const was = view(g, k), out = clone(seen), old = new Map(was.nodes.map((/** @type {any} */ n) => [n.id, n])), base = new Map(g.nodes.map((/** @type {any} */ n) => [n.id, n]));
  out.cube = clone(g.cube); const C = out.cube, by = new Map(out.nodes.map((/** @type {any} */ n) => [n.id, n]));
  for (const n of out.nodes) {
    const o = /** @type {any} */ (old.get(n.id)), b = /** @type {any} */ (base.get(n.id)); if (!o || !b || o.type !== n.type) continue;
    for (const q of NT()[n.type].params) { const p = q[0], now = own(n, p), key = n.id + '.' + p;
      if (now !== own(o, p)) { if (P().movable(was, n.id, p).ok) C.corners[k][key] = now; else { C.corners.forEach((/** @type {any} */ c) => delete c[key]); continue; } }
      if (own(b, p) !== now) n.p = { ...n.p, [p]: own(b, p) }; }
  }
  const a = new Map(was.wires.map((/** @type {any} */ w) => [wireKey(/** @type {any} */ (old), w), w])), z = new Map(out.wires.map((/** @type {any} */ w) => [wireKey(/** @type {any} */ (by), w), w]));
  const cords = C.cords || Array.from({ length: 8 }, () => clone(was.wires)), inside = (/** @type {any} */ w) => { const x = /** @type {any} */ (by.get(w.from)), y = /** @type {any} */ (by.get(w.to)); return !x || !y || !!x.mod && x.mod === y.mod; };
  for (const [key, w] of a) if (!z.has(key) && inside(w)) cords.forEach((/** @type {any[]} */ l, /** @type {number} */ i) => { cords[i] = l.filter(q => !old.has(q.from) || !old.has(q.to) || wireKey(/** @type {any} */ (old), q) !== key); });
  const fresh = (/** @type {any} */ w) => !old.has(w.from) || !old.has(w.to); // (a module just put in brings its own wires)
  for (const [key, w] of z) if (!a.has(key) && (inside(w) || fresh(w))) cords.forEach((/** @type {any[]} */ l, /** @type {number} */ i) => { if (i !== k) l.push(w); });
  cords[k] = out.wires; C.cords = cords; return tidy(out);
};
/** corner A's patch put on corner B too @param {any} g @param {number} a @param {number} b */
const copy = (g, a, b) => { const C = g.cube; C.corners[b] = { ...C.corners[a] }; if (C.cords) C.cords[b] = clone(C.cords[a]); tidy(g); };
/** corner K's knobs, moved at random by up to AMOUNT (0..1) of their reach: those that can move while it sounds, no switch, no
 * level (REACH says what a knob's reach is: { lo, hi, log } in the node's numbers, or null to leave it) @param {any} g @param {number} k @param {number} amount @param {(n: any, param: string) => any} reach @param {() => number} rnd */
const vary = (g, k, amount, reach, rnd = Math.random) => {
  const v = view(g, k);
  for (const n of v.nodes) for (const p of Object.keys(n.knobs || {})) {
    const r = reach(n, p); if (!r || !P().movable(v, n.id, p).ok) continue; const now = own(n, p), log = r.log && r.lo > 0 && now > 0, to = (/** @type {number} */ x) => (log ? Math.log(x) : x), u = (to(now) - to(r.lo)) / (to(r.hi) - to(r.lo)), w = Math.max(0, Math.min(1, u + (rnd() * 2 - 1) * amount));
    n.p = { ...n.p, [p]: +(log ? Math.exp(to(r.lo) + w * (to(r.hi) - to(r.lo))) : r.lo + w * (r.hi - r.lo)).toPrecision(4) };
  }
  return put(g, v, k);
};
/** the rack with one patch again, corner K's @param {any} g @param {number} k */
const flat = (g, k) => view(g, k);
/** how many knobs and cords differ between corners @param {any} g */
const differs = g => { const C = g.cube; if (!C) return { knobs: 0, cords: 0 }; const by = new Map(g.nodes.map((/** @type {any} */ n) => [n.id, n])), n = new Map(); for (const l of C.cords || []) for (const w of l) { const q = wireKey(/** @type {any} */ (by), w); n.set(q, (n.get(q) || 0) + 1); }
  return { knobs: new Set(C.corners.flatMap((/** @type {any} */ c) => Object.keys(c))).size, cords: [...n.values()].filter(q => q < 8).length }; };
const three = (/** @type {any} */ q) => Array.isArray(q) && q.length === 3 && q.every(x => +x >= 0 && +x <= 127), round = (/** @type {any} */ q) => !!q && Array.isArray(q.corners) && q.corners.length > 1 && q.corners.length < 9 && q.corners.every((/** @type {any} */ k) => at(+k) && +k >= 0 && +k < 8) && root.S88._internal.SYNC_BEATS.indexOf(+q.beats) > 0;
/** the path round CORNERS, BEATS to each @param {number[]} corners @param {number} sync */
const path = (corners, sync) => root.S88.path({ places: corners.map(k => { const [x, y, z] = at(k); return { x, y, z, sync, smooth: 1 }; }), loop: 0 });
/** what design.cube says, checked @param {any} g @param {any} v @returns {boolean} */
const read = (g, v) => {
  if (!v || !Array.isArray(v.corners) || v.corners.length !== 8) return false; const has = new Set(g.nodes.map((/** @type {any} */ n) => n.id));
  if (v.cords && (!Array.isArray(v.cords) || v.cords.length !== 8 || v.cords.flat().some((/** @type {any} */ w) => !w || !has.has(w.from) || !has.has(w.to)))) return false;
  g.cube = { corners: v.corners.map((/** @type {any} */ c) => Object.fromEntries(Object.entries(c || {}).filter(([, x]) => Number.isFinite(+(/** @type {any} */ (x)))).map(([k, x]) => [k, +(/** @type {any} */ (x))]))), ...(v.cords ? { cords: clone(v.cords) } : {}), ...(three(v.at) ? { at: v.at.map(Number) } : {}), ...(round(v.path) ? { path: { corners: v.path.corners.map(Number), beats: +v.path.beats } } : {}) }; tidy(g); return true;
};
root.S88RackCube = { at, start, view, put, copy, vary, flat, differs, read, path };
})();
