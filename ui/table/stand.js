// THE TABLE's things as they are drawn (docs/TABLE-THINGS.md). Each kind has its look in its own folder,
// ui/table/things/NAME/look.js, which says S88TableLook('NAME', { shapes, ends, draw }) and is given everything it needs:
//   shapes(K)     its parts, made once: { name: shape }. K.lathe(rings, sides), K.box(w, h, d, edge), K.tube(points, r, sides),
//                 K.sheet(at, nu, nv, thick), K.join([shape, matrix], ...), K.at(x, y, z), K.turn(a), K.tip(a), K.roll(a), K.size(x, y, z)
//   ends          where strings are tied on it: { in: [[x, y, z]], out: [[x, y, z]], wheel: [x, y, z, r] }
//   draw(P, t)    puts them down: P.part(name, material, colour, { x, y, z, turn, tip, roll, size, glow, how }),
//                 P.in({ x, y, z, turn, tip, roll }, () => ...) inside a frame, P.light(x, y, z, r, colour, strength)
//                 how: up to three numbers that say how it sounds, never made up (ui/tape-materials.js says what they do)
//   lift(t)       how far off the floor it hangs, if it does
//   loose(P, b)   one of its bodies that has got away, at its own middle: b.r, b.rolled. A steel ball if it does not say
// Centimetres; y is up; a thing faces along x as it stands at no turn; angles in radians. t is all there is to draw from:
//   t.v(DIAL) in its unit, t.at(DIAL) 0..100, t.loud 0..1, t.wind [x, y] in cm a second, t.told[i] what the engine tells of it
//   (its tell()), t.eased(i) the same without its steps, t.goes(i, j) told[i] in turns, going on at told[j] turns a second, 0..1,
//   t.secs, t.still (less movement asked for), t.chosen
// This file also makes the strings, the cloth and the two microphones, and is what the room's picture asks (room.guests,
// ui/tape-room.js). Defines window.S88TableLook and window.S88TableStand.
(function (root) {
'use strict';
const TAU = Math.PI * 2, R = root.S88TapeRoom, { lathe, box, tube, shape, push } = R.shapes, mul = R.mul;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const Solid = root.S88TableSolid, LOOKS = {}, look = (name, l) => { LOOKS[name] = l; };

// ---------------------------------------------------------------- what a look is made with
const at = (x = 0, y = 0, z = 0) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
const size = (x = 1, y = x, z = x) => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]);
/** about the upright (from x to z), nose up (from x to y), and over (from y to z) */
const turn = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, 0, 0, 0, 1]); };
const tip = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
const roll = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); };
/** several shapes as one, each where its matrix puts it: one thing to draw, not many */
function join(...list) {
  const m = shape();
  for (const [s, M = at()] of list) {
    const from = m.v.length / 8, v = s.v;
    for (let i = 0; i < v.length; i += 8) {
      const p = [0, 1, 2].map(k => M[k] * v[i] + M[4 + k] * v[i + 1] + M[8 + k] * v[i + 2] + M[12 + k]);
      const n = [0, 1, 2].map(k => { const l = M[k * 4] ** 2 + M[k * 4 + 1] ** 2 + M[k * 4 + 2] ** 2; return l; });
      const q = [0, 1, 2].map(k => M[k] * v[i + 3] / n[0] + M[4 + k] * v[i + 4] / n[1] + M[8 + k] * v[i + 5] / n[2]), l = Math.hypot(...q) || 1;
      push(m, p, q.map(e => e / l), v[i + 6], v[i + 7]);
    }
    for (const k of s.i) m.i.push(from + k);
  }
  return m;
}
/** a bent sheet with two faces: f(u, v) -> [x, y, z], u and v 0..1 */
function sheet(f, nu = 16, nv = 8, thick = 0.12) {
  const m = shape(), e = 1e-3, minus = (a, b) => a.map((q, i) => q - b[i]);
  const face = (u, v) => { const a = minus(f(Math.min(1, u + e), v), f(Math.max(0, u - e), v)), b = minus(f(u, Math.min(1, v + e)), f(u, Math.max(0, v - e))), n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...n) || 1; return n.map(q => q / l); };
  for (const s of [1, -1]) {
    const from = m.v.length / 8;
    for (let i = 0; i <= nu; ++i) for (let j = 0; j <= nv; ++j) { const p = f(i / nu, j / nv), n = face(i / nu, j / nv).map(q => q * s); push(m, p.map((q, k) => q + n[k] * thick / 2), n, i / nu, j / nv); }
    for (let i = 0; i < nu; ++i) for (let j = 0; j < nv; ++j) { const b = from + i * (nv + 1) + j; m.i.push(b, b + 1, b + nv + 1, b + nv + 1, b + 1, b + nv + 2); }
  }
  return m;
}
const K = { TAU, lathe, box, tube, sheet, join, at, turn, tip, roll, size, mul };
const MATERIAL = { steel: 1, dark: 3, lamp: 6, flat: 8, marble: 9, ...root.S88TapeMaterials.NUMBER };
// a few colours, so that all of it is one room's furniture. Orange is not among them: it means sound
const COLOUR = { white: [1, 1, 1], cream: [0.78, 0.71, 0.56], teal: [0.022, 0.145, 0.15], red: [0.30, 0.022, 0.014], green: [0.07, 0.19, 0.12], blue: [0.07, 0.13, 0.26], black: [0.03, 0.03, 0.034], grey: [0.21, 0.22, 0.23],
  brass: [0.83, 0.60, 0.26], copper: [0.80, 0.42, 0.26], steel: [0.60, 0.61, 0.64], walnut: [0.20, 0.10, 0.055], beech: [0.55, 0.36, 0.20], paper: [0.80, 0.77, 0.69], sound: [1, 0.55, 0.18] };

// ---------------------------------------------------------------- the things of one table, for one picture
const PLAIN = { shapes: k => ({ body: k.lathe([[0.001, 0], [5, 0], [5, 8], [4.6, 8.4], [0.001, 8.4]].reverse(), 40) }), draw: P => P.part('body', 'wood', 'walnut') };
/** T: S88Tabletop. room: S88TapeRoom.make's */
function make(room, T) {
  const made = {}, cords = new Map(), eases = {}, round = lathe(Array.from({ length: 21 }, (_, i) => { const a = -Math.PI / 2 + Math.PI * i / 20; return [Math.max(0.0005, Math.cos(a)), Math.sin(a)]; }), 32);
  let kept = null, state = null, grip = null, pinned = '', list_ = [], now = null, seen = -1, heard = null, secs = 0, still = false, draft = null, chosenString = -1;
  const CORDS = { kind: 'cords', one: 0 }, LOOSE = { kind: 'loose', one: 0 };
  const lookOf = kind => LOOKS[kind] || PLAIN;
  const meshes = kind => made[kind] || (made[kind] = Object.fromEntries(Object.entries(lookOf(kind).shapes(K)).map(([n, s]) => [n, room.mesh(s)])));
  const own = made['.'] = {
    ball: room.mesh(round),
    foot: room.mesh(lathe([[5.2, 0], [5.2, 0.5], [4.7, 0.9], [0.7, 1.2], [0.5, 1.6], [0.001, 1.6]], 40)),
    pole: room.mesh(lathe([[0.32, 0], [0.32, 1]], 14)),
    body: room.mesh(lathe([[0.001, -9.5], [0.7, -9.5], [0.95, -9.2], [1.15, -4], [1.15, 0], [0.001, 0]], 28)),
    head: room.mesh(lathe([[1.15, 0], [1.3, 0.3], [1.3, 2.2], [1.1, 2.9], [0.6, 3.35], [0.001, 3.45]], 28)),
    cloth: room.mesh(box(1, 0.2, 1, 0.09)),
  };
  /** the table as it stands this moment: as it is kept, but for what a hand is shoving (ui/table/hands.js) */
  const posed = () => {
    if (!kept) return null; if (!grip) return kept;
    const at_ = id => { const p = grip.pose(id); return p && { x: p.x, y: p.y, turn: Math.atan2(2 * (p.q[0] * p.q[2] - p.q[3] * p.q[1]), 1 - 2 * (p.q[1] ** 2 + p.q[2] ** 2)) * 180 / Math.PI, lean: p }; };
    return { ...kept, things: kept.things.map(t => ({ ...t, ...at_('g' + t.slot) })), mics: kept.mics.map((m, i) => { const p = at_('m' + i); return p ? Object.assign([p.x, p.y, m[2]], { lean: p.lean }) : m; }) };
  };
  /** where something stands, as a frame: upright, or leaning as it was shoved */
  const frame = (t, X, Z, lift) => {
    const p = t.lean; if (!p) return mul(at((t.x ?? t[0]) - X, lift, (t.y ?? t[1]) - Z), t.turn ? turn(t.turn * Math.PI / 180) : at());
    const [x, y, z, w] = p.q; return new Float32Array([1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y), 0, 2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x), 0, 2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y), 0, p.x - X, lift + p.z, p.y - Z, 1]);
  };
  /** what stands there as solids (ui/table/solid.js), made again when anything has moved */
  const bodies = () => {
    const key = state.things.map(t => [t.slot, t.kind, t.x.toFixed(2), t.y.toFixed(2), t.turn.toFixed(1)]).join() + state.mics.map(m => m.map(v => v.toFixed(2))).join(); if (key === pinned) return list_;
    pinned = key; list_ = T.bodies(state); return list_;
  };
  /** where things are: slot -> { x, y, turn } */
  const thing = slot => state.things.find(t => t.slot === slot);
  const kindOf = t => T.kind(t.kind);
  /** a place on a thing as a place in the room: [x, height, y] */
  const out = (t, p) => { const a = t.turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [t.x + p[0] * c - p[2] * s, p[1], t.y + p[0] * s + p[2] * c]; };
  const end = (t, side, i) => { const k = kindOf(t), e = (lookOf(t.kind).ends || {})[side], w = k.size[0] * 0.42; return (e && e[i]) || [side === 'in' ? -w : w, 2.4, (i || 0) * 3]; };
  const endAt = (slot, side, i) => { const t = thing(slot); return t ? out(t, end(t, side, i)) : null; };
  const wheel = t => (lookOf(t.kind).ends || {}).wheel || [0, 3, 0, 3];

  // ---- strings: out of the end, down to the wood, along it, and up into the other
  const cordLine = (a, b, ca, cb) => {
    const away = (p, c) => { const x = p[0] - c[0], z = p[2] - c[1], l = Math.hypot(x, z) || 1; return [x / l, z / l]; }, d = Math.hypot(a[0] - b[0], a[2] - b[2]), k = clamp(d * 0.42, 3, 34), u = away(a, ca), v = cb ? away(b, cb) : [0, 0];
    const p1 = [a[0] + u[0] * k, a[2] + u[1] * k], p2 = [b[0] + v[0] * k, b[2] + v[1] * k], n = clamp(Math.round(d / 3), 18, 60), low = 0.42, pts = [];
    for (let i = 0; i <= n; ++i) {
      const t = i / n, q = 1 - t, f = [q * q * q, 3 * q * q * t, 3 * q * t * t, t * t * t], down = h => clamp((t * d) / Math.max(3, h * 1.5), 0, 1), up = h => clamp((q * d) / Math.max(3, h * 1.5), 0, 1), soft = e => 1 - e * e * (3 - 2 * e);
      pts.push([a[0] * f[0] + p1[0] * f[1] + p2[0] * f[2] + b[0] * f[3], Math.max(low, a[1] * soft(down(a[1])), b[1] * soft(up(b[1]))), a[2] * f[0] + p1[1] * f[1] + p2[1] * f[2] + b[2] * f[3]]);
    }
    return pts;
  };
  /** the same, laid round what stands between: worked out when an end or a thing has moved */
  const laidLine = (id, from, to, a, b, ca, cb) => {
    const key = [a, b, ca, cb].flat().map(v => (v ?? 0).toFixed(1)).join(), was = laid.get(id); const all = bodies(); if (was && was.key === key && was.all === all) return was.pts;
    const pts = Solid.round(cordLine(a, b, ca, cb), all.filter(q => q.id !== from && q.id !== to), 0.5); laid.set(id, { key, all, pts }); return pts;
  };
  const laid = new Map();
  /** a belt: round both wheels, lying flat */
  const beltLine = (a, ra, b, rb) => {
    const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, g = Math.atan2(dz, dx), off = Math.acos(clamp((ra - rb) / l, -1, 1)), pts = [];
    for (let i = 0; i <= 14; ++i) { const e = g + off + (TAU - 2 * off) * i / 14; pts.push([a[0] + Math.cos(e) * ra, a[1], a[2] + Math.sin(e) * ra]); }
    for (let i = 0; i <= 14; ++i) { const e = g - off + 2 * off * i / 14; pts.push([b[0] + Math.cos(e) * rb, b[1], b[2] + Math.sin(e) * rb]); }
    pts.push(pts[0].slice()); return pts;
  };
  const cord = (id, pts, r) => {
    const o = pts[0], key = pts.map(p => p.map(v => v.toFixed(1)).join()).join(';'); let c = cords.get(id);
    if (!c || c.key !== key) { if (c) c.mesh.drop(); c = { key, at: [o[0], o[2]], pts, mesh: room.mesh(tube(pts.map(p => [p[0] - o[0], p[1], p[2] - o[2]]), r, 8)) }; cords.set(id, c); }
    c.seen = seen; return c;
  };

  // ---- one thing
  const P = { list: null, room: null, spots: null, M: null, meshes: null,
    part(name, material, colour, o = {}) {
      const m = P.meshes[name]; if (!m) return; let M = P.M; const s = o.size;
      if (o.x || o.y || o.z) M = mul(M, at(o.x || 0, o.y || 0, o.z || 0)); if (o.turn) M = mul(M, turn(o.turn)); if (o.tip) M = mul(M, tip(o.tip)); if (o.roll) M = mul(M, roll(o.roll));
      if (s != null) M = mul(M, Array.isArray(s) ? size(...s) : size(s));
      P.list.push([m, M, MATERIAL[material] ?? 21, Array.isArray(colour) ? colour : COLOUR[colour] || COLOUR.white, o.glow || 0, null, P.own, o.how]);
    },
    in(o, fn) { const was = P.M; let M = mul(was, at(o.x || 0, o.y || 0, o.z || 0)); if (o.turn) M = mul(M, turn(o.turn)); if (o.tip) M = mul(M, tip(o.tip)); if (o.roll) M = mul(M, roll(o.roll)); P.M = M; fn(); P.M = was; },
    light(x, y, z, r, colour, strength) { if (!(strength > 0.004)) return; const M = P.M, c = Array.isArray(colour) ? colour : COLOUR[colour] || COLOUR.sound; P.spots.push(M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14], r, c[0], c[1], c[2], strength); } };
  const told = slot => (now && now.things && now.things[slot]) || null;
  /** what the engine says some twenty times a second, gone smoothly between */
  const ease = (slot, dt) => {
    const e = eases[slot] || (eases[slot] = { v: [], phase: {} }), n = told(slot); if (n) n.forEach((v, i) => { const was = e.v[i]; e.v[i] = was == null || Math.abs(v - was) > 40 && i > 2 ? v : was + (v - was) * Math.min(1, dt * (i ? 14 : v > was ? 24 : 8)); }); else if (e.v[0]) e.v[0] *= Math.exp(-dt * 6);
    return e;
  };
  const given = (t, dt) => {
    const e = ease(t.slot, dt), k = kindOf(t), n = told(t.slot) || [];
    return { v: id => { const d = T.dial(k, id); return d ? T.meant(d, T.value(t, id)) : 0; }, at: id => T.value(t, id), loud: clamp((e.v[0] || 0) * 1.6, 0, 1), wind: [e.v[1] || 0, e.v[2] || 0], told: n.slice(3), eased: i => e.v[i + 3] || 0,
      goes(i, j) { const rate = e.v[j + 3] || 0, key = i + '.' + j; let p = e.phase[key] || 0; if (e.stamp !== secs || !e.stamps?.[key]) { p += rate * dt; if (n.length && heard !== e.heard?.[key]) { let d = n[i + 3] - p; d -= Math.round(d); if (Math.abs(rate) < 6) p += d * 0.35; (e.heard ||= {})[key] = heard; } p -= Math.floor(p); e.phase[key] = p; (e.stamps ||= {})[key] = 1; e.stamp = secs; } return p; },
      secs, still, chosen: state.chosen === t.slot };
  };
  const loud = slot => clamp((eases[slot]?.v[0] || 0) * 1.6, 0, 1);
  let spots = [], step = 0.016; const gave = {};

  const G = {
    key: '',
    all: () => (!state ? [] : [...state.things.map(t => { const k = kindOf(t); return { id: 'g' + t.slot, x: t.x, y: t.y, r: Math.max(k.size[0], k.size[1]) / 2, h: k.size[2], loud: loud(t.slot) }; }), ...state.mics.map((m, i) => ({ id: 'm' + i, x: m[0], y: m[1], r: 5, h: m[2] + 4, aside: true }))]),
    spots: (X, Z) => { void X; void Z; const s = spots; return s; },
    /** the floor under what stands there, and where two things nearly meet: [x, y, cos, sin, w / 2, d / 2, r, low, high, whose] */
    feet(X, Z) {
      if (!state) return { floor: [], near: [] }; const floor = [], close = new Set(), all = bodies(), whose = b => (b.id[0] === 'g' ? +b.id.slice(1) : 100 + +b.id.slice(1));
      const one = (f, b, up = 0) => { const [p, q, , o] = f.p, l = q ? Math.hypot(q[0] - p[0], q[1] - p[1]) : 0; return [f.x - X, f.y - Z, l ? (q[0] - p[0]) / l : 1, l ? (q[1] - p[1]) / l : 0, l / 2, o ? Math.hypot(o[0] - p[0], o[1] - p[1]) / 2 : 0, f.r, f.lo + up, f.hi + up, whose(b)]; };
      const lifts = b => { const t = b.id[0] === 'g' && thing(+b.id.slice(1)), l = t && lookOf(t.kind).lift; return l && gave[t.slot] ? Math.max(0, l(gave[t.slot])) : 0; };
      for (const b of all) { const up = lifts(b); for (const f of Solid.flats(b)) { const low = f.lo > 2.5 ? f.lo + up : f.lo; if (low < 16) floor.push(one({ ...f, lo: 0 }, b, low)); } }
      const pair = []; all.forEach((a, i) => all.slice(i + 1).forEach(b => { for (const f of Solid.flats(a)) for (const g of Solid.flats(b)) { if (Math.hypot(f.x - g.x, f.y - g.y) > f.far + g.far + 7) continue; const d = Solid.apart(f, g); if (d < 7) pair.push([d, f, a, g, b]); } }));
      const near = []; for (const [, f, a, g, b] of pair.sort((x, y) => x[0] - y[0])) for (const [e, o] of [[f, a], [g, b]]) if (near.length < 8 && !close.has(e)) { close.add(e); near.push(one(e, o)); }
      return { floor, near };
    },
    solids(X, Z, small) {
      const list = []; spots = []; state = posed(); if (!state) return list; ++seen; P.list = list; P.spots = spots;
      const lift = state.cloth ? 0.16 : 0;
      if (state.cloth) { let b = [1e9, 1e9, -1e9, -1e9]; for (const t of state.things) { const r = T.reach(kindOf(t)) + 14; b = [Math.min(b[0], t.x - r), Math.min(b[1], t.y - r), Math.max(b[2], t.x + r), Math.max(b[3], t.y + r)]; } if (b[0] < b[2]) list.push([own.cloth, mul(at((b[0] + b[2]) / 2 - X, 0.1, (b[1] + b[3]) / 2 - Z), size(b[2] - b[0], 1, b[3] - b[1])), 23, [0.36, 0.42, 0.40], 0]); }
      for (const t of state.things) {
        const k = kindOf(t); const g = given(t, step); if (small(t.x, t.y, Math.max(...k.size) * 0.6, k.size[2] / 2)) continue;
        P.meshes = meshes(t.kind); P.own = { kind: t.kind, one: t.slot, id: t.slot }; P.M = frame(t, X, Z, lift); gave[t.slot] = g; lookOf(t.kind).draw(P, g);
      }
      const hot = l => 0.015 + 0.85 * Math.pow(l, 0.8);
      state.strings.forEach((q, i) => {
        const a = thing(q[0]), b = thing(q[2]); let c;
        if (q[5]) { const wa = wheel(a), wb = wheel(b); c = cord('b' + q.slice(0, 4), beltLine(out(a, wa), wa[3], out(b, wb), wb[3]), 0.3); }
        else { const id = 's' + q.slice(0, 4); c = cord(id, laidLine(id, 'g' + q[0], 'g' + q[2], endAt(q[0], 'out', q[1]), endAt(q[2], 'in', q[3]), [a.x, a.y], [b.x, b.y]), 0.36); }
        c.string = i; list.push([c.mesh, at(c.at[0] - X, lift, c.at[1] - Z), q[5] ? 22 : 26, q[5] ? [0.05, 0.05, 0.05] : i === chosenString ? [0.5, 0.3, 0.12] : [0.10, 0.085, 0.075], q[5] ? 0 : hot(loud(q[0]) * q[4] / 100) * (0.25 + q[4] / 133) + (i === chosenString ? 0.25 : 0), null, CORDS]);
      });
      if (draft && thing(draft.from)) { const a = thing(draft.from), c = cord('draft', cordLine(endAt(draft.from, 'out', draft.end), draft.to, [a.x, a.y], null), 0.4); list.push([c.mesh, at(c.at[0] - X, lift, c.at[1] - Z), 26, [0.5, 0.3, 0.12], 0.7, null, CORDS]); }
      const mid = state.things.length ? [state.things.reduce((s, t) => s + t.x, 0) / state.things.length, state.things.reduce((s, t) => s + t.y, 0) / state.things.length] : [0, 0];
      for (const [i, m] of state.mics.entries()) {
        const [x, y, z] = m;
        if (small(x, y, 12, z / 2)) continue; const a = Math.atan2(mid[1] - y, mid[0] - x), B = frame(m, X, Z, lift);
        const mine = { kind: 'mic', one: i, id: 100 + i };
        list.push([own.foot, B, 3, [0.05, 0.05, 0.055], 0, null, mine], [own.pole, mul(B, size(1, Math.max(1, z - 1), 1)), 1, COLOUR.white, 0, null, mine]);
        const M = mul(mul(mul(B, at(0, z, 0)), turn(a )), tip(-Math.PI / 2 - 0.25)); // (it looks along the table, and down a little)
        list.push([own.body, M, 3, [0.05, 0.05, 0.055], 0, null, mine], [own.head, M, 24, COLOUR.steel, 0, null, mine]);
      }
      if (now && now.loose) for (const [from, x, y, z, r, rolled] of now.loose) {
        if (small(x, y, r * 2, z)) continue; const t = thing(from), l = t && lookOf(t.kind).loose; P.meshes = t ? { ...meshes(t.kind), ball: own.ball } : own; P.own = LOOSE; P.M = at(x - X, lift + z, y - Z);
        if (l) l(P, { r, rolled, x, y, z }); else P.part('ball', 'steel', 'white', { size: r, tip: rolled });
      }
      for (const [k, c] of cords) if (c.seen !== seen) { c.mesh.drop(); cords.delete(k); }
      return list;
    },
  };
  room.guests(G);
  return {
    /** the table as it is; what the engine says of it (M.status.tabletop, or null) and when */
    table(s) { kept = s; state = posed(); G.key = s ? s.things.map(t => t.slot + t.kind).join() : ''; },
    now(n, t, dt, calm) { if (n !== now) heard = t; now = n; step = dt; secs = t; still = calm; },
    /** what a hand has hold of, or null: things stand where it says until then */
    grip(g) { grip = g; pinned = ''; state = posed(); },
    draft(d) { draft = d; }, string(i) { chosenString = i; },
    /** a string near a point of the canvas: its number, or -1 */
    near(x, y, reach = 20) { let best = -1, d = reach; for (const c of cords.values()) { if (c.string == null) continue; for (const p of c.pts) { const [a, b, w] = room.at(p); if (w < 0.5) continue; const l = Math.hypot(a - x, b - y); if (l < d) { d = l; best = c.string; } } } return best; },
    /** the middle of string i, for its value to stand by */
    along(i) { for (const c of cords.values()) if (c.string === i) return c.pts[c.pts.length >> 1]; return null; },
    endAt, loud, size: slot => kindOf(thing(slot)).size, parts: () => Object.values(made).reduce((n, m) => n + Object.keys(m).length, 0),
  };
}
root.S88TableLook = look; root.S88TableStand = { make, LOOKS, K, MATERIAL, COLOUR };
})(window);
