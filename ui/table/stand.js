// THE TABLE's things as they are drawn (docs/TABLE-THINGS.md). Each kind has its look in its own folder,
// ui/table/things/NAME/look.js, which says S88TableLook('NAME', { shapes, ends, draw }) and is given everything it needs:
//   shapes(K)     its parts, made once: { name: shape }. K.lathe(rings, sides), K.box(w, h, d, edge), K.tube(points, r, sides),
//                 K.sheet(at, nu, nv, thick), K.join([shape, matrix], ...), K.at(x, y, z), K.turn(a), K.tip(a), K.roll(a), K.size(x, y, z)
//   ends          where strings are tied on it: { in: [[x, y, z]], out: [[x, y, z]], wheel: [x, y, z, r] }
//   draw(P, t)    puts them down: P.part(name, material, colour, { x, y, z, turn, tip, roll, size, glow, how }),
//                 P.in({ x, y, z, turn, tip, roll }, () => ...) inside a frame, P.light(x, y, z, r, colour, strength)
//                 material: one of ui/table/materials.json (docs/MATERIALS.md), which has its own colour if none is given, or an older name
//                 how: up to three numbers that say how it sounds, never made up (ui/tape-materials.js says what they do), or how its grain lies
//   steep         from how high it is best seen, if not as all the others are: an angle
//   grips(t)      what a hand can take hold of on it, for ui/table/grip-hand.js (which says what a grip is)
//   parts(t)      what of it can be of another material (thing.spl's `made`), and where: [{ part, at, r }]; t.made(part, which) is what it is of now
//   wires(t)      its strings, if a finger may pluck them: [{ key (what the engine calls it), name, a: [x, y, z] (the end that is plucked by), b }]
//   front         it has a front, and is first seen from there on a narrow screen too
//   sits          one sits before it: all of a table is first seen from there
//   lift(t)       how far off the floor it hangs, if it does
//   loose(P, b)   one of its bodies that has got away, at its own middle: b.r, b.rolled. A steel ball if it does not say
//   view          [aside, down]: how far to the right of there, and from how high, it is seen at first
//   hull(set)     [[x, y, z], ...] the outermost places of it as it is set, for the view to hold, when a box as large as it stands will not do
//   more(K, name) a part that depends on how it is set (a wheel of so many teeth), made when draw first asks for it by that name.
//                 'wait' says that it is still on its way, and it is asked for again
//   model         a file of shapes in its own folder, fetched when the thing is first drawn, not when the page opens; take(buffer) is given it
// Centimetres; y is up; a thing faces along x as it stands at no turn; angles in radians. t is all there is to draw from:
//   t.v(DIAL) in its unit, t.at(DIAL) 0..100, t.loud 0..1, t.wind [x, y] in cm a second, t.told[i] what the engine tells of it
//   (its tell()), t.eased(i) the same without its steps, t.goes(i, j) told[i] in turns, going on at told[j] turns a second, 0..1,
//   t.rim, for what is a gear: { at (how far its rim has gone, in steps), sign (1 or -1, which way round), steps, r (cm), arm, teeth (the
//   angle its teeth stand at when `at` is 0), pace, jam }; t.pins [[step, height]]; t.dice(n) the engine's own chance, 0..1
//   t.lies [[what, over which key, how far along]] what is laid on it; t.more(i) the engine's other numbers of it, 0..255 (its more());
//   t.body(i) its own i-th body as the engine has it, { x, y, z, tip, fast } in its own frame, or null while the engine says nothing
//   t.roll the paper in a piano (T.holes gives its holes); t.stroke(secs) where a machine's arm is, 1 up and 0 as it lands
//   t.keep an object of its own for what goes smoothly between them, and t.dt the seconds since it was last drawn
//   t.taken the dial that a finger is choosing where many are crowded, for that one to be drawn lighter
//   t.secs, t.still (less movement asked for), t.chosen, t.px how many pixels a centimetre has, about, t.eye the place it is seen from, as its own [x, y, z]
// This file also makes the strings, the cloth and the two microphones, and is what the room's picture asks (room.guests,
// ui/tape-room.js). Defines window.S88TableLook and window.S88TableStand.
(function (root) {
'use strict';
const TAU = Math.PI * 2, R = root.S88TapeRoom, { lathe, box, tube, shape, push } = R.shapes, mul = R.mul;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const Solid = root.S88TableSolid, LOOKS = {}, look = (name, l) => { LOOKS[name] = l; };

// ---------------------------------------------------------------- what a look is made with
/** which way a body of the engine's lies (a quaternion on the table: x, y, and z up), as the room has it (x, height, y) */
const lies = (x, y, z, w) => new Float32Array([1 - 2 * (y * y + z * z), 2 * (x * z - w * y), 2 * (x * y + w * z), 0, 2 * (x * z + w * y), 1 - 2 * (x * x + y * y), 2 * (y * z - w * x), 0, 2 * (x * y - w * z), 2 * (y * z + w * x), 1 - 2 * (x * x + z * z), 0, 0, 0, 0, 1]);
const at = (x = 0, y = 0, z = 0) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
const size = (x = 1, y = x, z = x) => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]);
/** about the upright (from x to z), nose up (from x to y), and over (from y to z) */
const turn = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, 0, 0, 0, 1]); };
const tip = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
const roll = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); };
/** the boxes that a piece of something still has (`parts`: a bit each of its form's): [along, how high its middle is, aside, long, high, deep] */
const boards = (form, parts) => form.slice(1).flatMap(([what, x, y, low, w, d, h], i) => !(parts >> i & 1) ? [] : [what === 'box' ? [x, low + h / 2, y, w, h, d] : what === 'cylinder' ? [x, low + d / 2, y, 2 * w, d, 2 * w] : [x, low + w, y, 2 * w, 2 * w, 2 * w]]);
/** a wooden box as the boards that the engine knows it by (thing.spl's `box`: [across, deep, up, wide, thick or long, high] each), so that those that are off are not drawn and one sees in.
    o: low and tall (where the outline is), wide(f), front(x, y) and back(x, y) (where the two faces lie), ys (where the outline has corners), cut(y) -> [[from, to]] (what is cut out of the front there),
    more(i): what else sits on the inside of a board. Of each its outside, and its inside with the edges where it broke, which are bare wood */
function planks(o) {
  const jag = (x, y) => 0.55 * Math.sin(x * 1.9 + y) + 0.35 * Math.sin(x * 4.7 + y * 3) + 0.2 * Math.sin(x * 11.3 + y * 7), LONG = 4; // (the grain goes up: across it a board breaks in long splinters, along it nearly straight)
  const at_ = (list, u) => { const n = list.length - 1, k = Math.min(n - 1, Math.floor(u * n)); return list[k] + (list[k + 1] - list[k]) * (u * n - k); }, rim = y => o.wide(clamp((y - o.low) / o.tall, 0, 1));
  return ([x, y, z, w, d, h], i, inner) => {
    if (w > 5 && d > 5) return null; // (an end: the sides hide it)
    const y0 = Math.max(o.low, z), y1 = Math.min(o.low + o.tall, z + h), torn0 = z > o.low + 1, torn1 = z + h < o.low + o.tall - 1, ys = [y0, ...o.ys.filter(q => q > y0 + 0.02 && q < y1 - 0.02), y1], n = ys.length - 1, out = [];
    const up = (x_, at) => at + (torn0 && at - y0 < 6 ? LONG * 0.3 * jag(x_, y0) * (1 - (at - y0) / 6) : 0) + (torn1 && y1 - at < 6 ? LONG * 0.3 * jag(x_, y1) * (1 - (y1 - at) / 6) : 0);
    if (d > 5) {
      const s = Math.sign(x), p = (u, v) => { const a = at_(ys, u), q = [0, a, 0], b = o.back(s * rim(a), a) + 0.1, f = o.front(s * rim(a), a) - 0.1, deep = b + (f - b) * v, y_ = up(deep, a); return [s * rim(y_), y_, deep]; };
      if (!inner) return sheet(p, n, 8, 0.24);
      const slope = a => (rim(a + 0.05) - rim(a - 0.05)) / 0.1; // (as far in everywhere, where the outline goes across as well)
      out.push([sheet((u, v) => { const q = p(u, v), m = clamp(slope(q[1]), -30, 30), l = Math.hypot(1, m); return [q[0] - s * 0.16 / l, q[1] + 0.16 * m / l, q[2]]; }, n, 8, 0.03)]); for (const [u, torn] of [[0, torn0], [1, torn1]]) if (torn) out.push([sheet((a, v) => { const q = p(u, a); return [q[0] + (v - 0.5) * 0.2, q[1], q[2]]; }, 24, 1, 0.02)]);
    } else {
      const top = y > 0, face = top ? o.front : o.back, a = x - w / 2, b = x + w / 2, inside = q => clamp(q, a, b), cuts = at => (top && o.cut ? o.cut(at) : []), many = cuts((y0 + y1) / 2).length, way = top ? -1 : 1;
      for (let k = 0; k <= many; ++k) {
        const l = at => inside(k ? cuts(at)[k - 1][1] : -rim(at)), r = at => Math.max(l(at), inside(k < many ? cuts(at)[k][0] : rim(at))), much = Math.max(...ys.map(q => r(q) - l(q))); if (much < 0.05) continue;
        const p = (u, v, off = 0) => { const at = at_(ys, u), left = l(at), x_ = left + (r(at) - left) * v, y_ = up(x_, at); return [x_, y_, face(x_, y_) + off]; }, nv = Math.ceil(much / 0.8);
        if (!inner) { out.push([sheet((u, v) => p(u, v), n, nv, 0.3)]); continue; }
        out.push([sheet((u, v) => p(u, v, way * 0.18), n, nv, 0.03)]);
        for (const v of [0, 1]) out.push([sheet((u, q) => p(u, v, (q - 0.5) * 0.24), n, 1, 0.02)]);
        for (const [u, torn] of [[0, torn0], [1, torn1]]) if (torn) out.push([sheet((v, q) => p(u, v, (q - 0.5) * 0.24), nv, 1, 0.02)]);
      }
    }
    if (inner) out.push(...(o.more(i) || [])); return out.length ? join(...out) : null;
  };
}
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
/** a flat ring or disc with any outline, lying down: out(a) its rim at an angle, inner its hole (0: none), from y0 to y1 */
function plate(out, inner, y0, y1, n = 96) {
  const m = shape(), at_ = (r, a, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
  for (const [y, s] of [[y1, 1], [y0, -1]]) { const b = m.v.length / 8; for (let i = 0; i <= n; ++i) { const a = i / n * TAU, r = out(a); push(m, at_(inner || 0.001, a, y), [0, s, 0], (inner || 0) / r, a / TAU); push(m, at_(r, a, y), [0, s, 0], 1, a / TAU); } for (let i = 0; i < n; ++i) { const k = b + i * 2; m.i.push(k, k + 1, k + 3, k, k + 3, k + 2); } }
  for (let i = 0; i < n; ++i) { // (every little face its own, so a tooth has edges)
    const a = i / n * TAU, e = (i + 1) / n * TAU, p = at_(out(a), a, 0), q = at_(out(e), e, 0), d = [q[2] - p[2], 0, p[0] - q[0]], l = Math.hypot(...d) || 1, k = m.v.length / 8, N = d.map(v => v / l); if (N[0] * p[0] + N[2] * p[2] < 0) { N[0] = -N[0]; N[2] = -N[2]; }
    push(m, [p[0], y0, p[2]], N, 0, 0); push(m, [q[0], y0, q[2]], N, 0, 1); push(m, [p[0], y1, p[2]], N, 1, 0); push(m, [q[0], y1, q[2]], N, 1, 1); m.i.push(k, k + 1, k + 3, k, k + 3, k + 2);
  }
  if (inner) { const b = m.v.length / 8; for (let i = 0; i <= n; ++i) { const a = i / n * TAU, N = [-Math.cos(a), 0, -Math.sin(a)]; push(m, at_(inner, a, y0), N, 0, i / n); push(m, at_(inner, a, y1), N, 1, i / n); } for (let i = 0; i < n; ++i) { const k = b + i * 2; m.i.push(k, k + 1, k + 3, k, k + 3, k + 2); } }
  return m;
}
const TEETH = 4; // to a step: every gear on the table has them as close, so any two go together
/** what a machine stands on: a foot, a spindle for its gear with a pulley for a belt at `belt`, and from there a post, r thick, up to `top` */
const tower = (r, top, belt = 13) => lathe([[0.001, 0.05], [3.4, 0], [3.4, 0.7], [2.6, 1.3], [1.2, 2], [0.8, 3], [0.8, belt - 1.7], [1.75, belt - 1.5], [1.5, belt - 1.2], [1.5, belt + 1.2], [1.75, belt + 1.5], [r, belt + 2.2], [r, top - 0.3], [r * 0.8, top], [0.001, top]], 32);
/** a toothed wheel of so many steps, r its middle line: a rim with teeth, spokes, a hub */
function gear(steps, r, y0, y1, spokes = 5) {
  const n = steps * TEETH, deep = 0.27, tooth = a => { const f = ((a / TAU * n) % 1 + 1) % 1, d = Math.min(f, 1 - f); return r + deep * (d < 0.15 ? 1 : d > 0.36 ? -1 : 1 - (d - 0.15) / 0.105); };
  const list = [[plate(tooth, r > 4.4 ? r - 1.5 : 0, y0, y1, n * 8)]];
  if (r > 4.4) { list.push([lathe([[0.7, y0], [1.7, y0], [1.7, y1 + 0.15], [0.7, y1 + 0.15]], 32)]); for (let i = 0; i < spokes; ++i) list.push([box(r - 2.4, (y1 - y0) * 0.8, 0.9, 0.08), mul(turn((i + 0.5) / spokes * TAU), at((r - 2.4) / 2 + 1.3, (y0 + y1) / 2, 0))]); }
  return join(...list);
}
const K = { planks, plate, tower, gear, TEETH, TAU, lathe, box, tube, sheet, join, at, turn, tip, roll, size, mul };
const REAL = root.S88TableMaterials, MATERIAL = { steel: 1, dark: 3, lamp: 6, flat: 8, marble: 9, lacquer: 21, ...root.S88TapeMaterials.NUMBER, ...REAL.NUMBER }; // (the real ones: ui/table/materials.json)
// a few colours, so that all of it is one room's furniture. Orange is not among them: it means sound
const COLOUR = { white: [1, 1, 1], cream: [0.78, 0.71, 0.56], teal: [0.022, 0.145, 0.15], red: [0.30, 0.022, 0.014], green: [0.07, 0.19, 0.12], blue: [0.07, 0.13, 0.26], black: [0.03, 0.03, 0.034], grey: [0.21, 0.22, 0.23],
  brass: [0.83, 0.60, 0.26], copper: [0.80, 0.42, 0.26], steel: [0.60, 0.61, 0.64], walnut: [0.20, 0.10, 0.055], beech: [0.55, 0.36, 0.20], paper: [0.80, 0.77, 0.69], sound: [1, 0.55, 0.18] };

// ---------------------------------------------------------------- the things of one table, for one picture
const PLAIN = { shapes: k => ({ body: k.lathe([[0.001, 0], [5, 0], [5, 8], [4.6, 8.4], [0.001, 8.4]].reverse(), 40) }), draw: P => P.part('body', 'wood', 'walnut') };
/** T: S88Tabletop. room: S88TapeRoom.make's */
function make(room, T) {
  const made = {}, cords = new Map(), eases = {}, round = lathe(Array.from({ length: 21 }, (_, i) => { const a = -Math.PI / 2 + Math.PI * i / 20; return [Math.max(0.0005, Math.cos(a)), Math.sin(a)]; }), 32);
  let waits = false, kept = null, state = null, grip = null, pinned = '', list_ = [], now = null, seen = -1, heard = null, secs = 0, still = false, draft = null, chosenString = -1, taken = null;
  const FLOWN = { kind: 'thrown', one: 0, id: -1 }, Throw = root.S88TableThrow;
  const CORDS = { kind: 'cords', one: 0 }, LOOSE = { kind: 'loose', one: 0 };
  const lookOf = kind => LOOKS[kind] || PLAIN;
  const meshes = kind => made[kind] || (made[kind] = Object.fromEntries(Object.entries(lookOf(kind).shapes(K)).map(([n, s]) => [n, room.mesh(s)])));
  /** a look's own file of shapes, fetched when the thing is first drawn, and given to it whole (look.take). null: it did not come */
  const bring = (kind, l) => { waits = true; if (l.asked) return; l.asked = true; root.fetch('table/things/' + kind + '/' + l.model).then(r => (r.ok ? r.arrayBuffer() : null)).catch(() => null).then(b => l.take(b)); };
  /** a part that only some need, made when it is first asked for: a wheel of so many teeth (look.more(K, name) gives its shape) */
  const lazy = (kind, name) => { const l = lookOf(kind), s = l.more && l.more(K, name); if (s === 'wait') { bring(kind, l); return null; } if (s) asked.set(kind + ' ' + name, { kind, name, at: seen }); return (made[kind][name] = s ? room.mesh(s) : null); };
  /** and given back when for a while nothing has asked for it: a dial that was drawn over its whole way leaves a wheel for each step */
  const asked = new Map(), sweep = () => { for (const [k, q] of asked) if (seen - q.at > 240) { made[q.kind][q.name]?.drop(); delete made[q.kind][q.name]; asked.delete(k); } };
  const own = made['.'] = {
    ball: room.mesh(round), board: room.mesh(box(1, 1, 1, 0.01)),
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
    return { ...T.sided(kept, { ...kept, things: kept.things.map(t => ({ ...t, ...at_('g' + t.slot) })) }), mics: kept.mics.map((m, i) => { const p = at_('m' + i); return p ? Object.assign([p.x, p.y, m[2]], { lean: p.lean }) : m; }) };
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
  /** and the other way about */
  const within = (t, p) => { const a = t.turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), x = p[0] - t.x, y = p[2] - t.y; return [x * c + y * s, p[1], y * c - x * s]; };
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
    optic(kind, w, h, depth, ...settings) {
      const o = { kind, model: P.M, w, h, depth, settings, keep: gave[P.own.one]?.keep }; G.optics.push(o); return o;
    },
    part(name, material, colour, o = {}) {
      let m = P.meshes[name]; if (m === undefined) m = lazy(P.own.kind, name); if (!m) return; const q = asked.size && asked.get(P.own.kind + ' ' + name); if (q) q.at = seen; let M = P.M; const s = o.size;
      if (o.x || o.y || o.z) M = mul(M, at(o.x || 0, o.y || 0, o.z || 0)); if (o.turn) M = mul(M, turn(o.turn)); if (o.tip) M = mul(M, tip(o.tip)); if (o.roll) M = mul(M, roll(o.roll));
      if (s != null) M = mul(M, Array.isArray(s) ? size(...s) : size(s));
      P.list.push([m, M, MATERIAL[material] ?? 21, Array.isArray(colour) ? colour : COLOUR[colour] || REAL.COLOUR[material] || COLOUR.white, o.glow || 0, null, P.own, o.how]);
    },
    in(o, fn) { const was = P.M; let M = mul(was, at(o.x || 0, o.y || 0, o.z || 0)); if (o.turn) M = mul(M, turn(o.turn)); if (o.tip) M = mul(M, tip(o.tip)); if (o.roll) M = mul(M, roll(o.roll)); P.M = M; fn(); P.M = was; },
    light(x, y, z, r, colour, strength) { if (!(strength > 0.004)) return; const M = P.M, c = Array.isArray(colour) ? colour : COLOUR[colour] || COLOUR.sound; P.spots.push(M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14], r, c[0], c[1], c[2], strength); } };
  const told = slot => (now && now.things && now.things[slot]) || null;
  /** what the engine says some twenty times a second, gone smoothly between */
  const ease = (slot, dt) => {
    const e = eases[slot] || (eases[slot] = { v: [], phase: {} }), n = told(slot); if (n) n.forEach((v, i) => { const was = e.v[i]; e.v[i] = was == null || Math.abs(v - was) > 40 && i > 2 ? v : was + (v - was) * Math.min(1, dt * (i ? 14 : v > was ? 24 : 8)); }); else if (e.v[0]) e.v[0] *= Math.exp(-dt * 6);
    return e;
  };
  // ---- wheels that turn each other: where the first of them is goes for all, so their teeth stay in each other's
  let trainsOf = null, trainsIs = {}; const rolls = {}, NONE = { root: -1, ratio: 0, sign: 1, by: -1, jam: false };
  const train = t => { if (trainsOf !== state) { trainsOf = state; trainsIs = T.trains(state); } return trainsIs[t.slot] || NONE; };
  const roll_ = (slot, dt) => {
    const e = rolls[slot] || (rolls[slot] = { at: 0, stamp: -1, heard: null }), n = told(slot); if (e.stamp === secs) return e.at; e.stamp = secs; if (!n) return e.at;
    e.at += (n[4] || 0) * dt; if (heard !== e.heard) { const d = n[3] - e.at; e.at = Math.abs(d) > 1.5 ? n[3] : e.at + d * 0.3; e.heard = heard; } return e.at;
  };
  /** how a wheel's teeth stand when its train is at nothing: in the gaps of the wheel that turns it. An angle on the table */
  const teeth = (t, i = 0, deep = 0) => {
    const q = train(t), b = q.by >= 0 && !q.belt && deep < 24 && q.on[0] === i && thing(q.by); if (!b) return 0; // (the other arbors of a set stand as they please)
    const own = T.rims(t)[i], its = T.rims(b)[q.on[1]]; if (!own || !its) return 0;
    const a = Math.atan2(own.y - its.y, own.x - its.x), u = (a - teeth(b, q.on[1], deep + 1)) * TEETH * T.steps(b) / TAU; return a + Math.PI - (0.5 - u) * TAU / (TEETH * T.steps(t));
  };
  const rimOf = (t, dt) => { const k = kindOf(t); if (!k.gear) return null; const q = train(t), n = T.steps(t); return { at: q.root < 0 ? 0 : roll_(q.root, dt) * q.ratio, sign: q.sign, jam: q.jam, steps: n, r: T.rim(t), arm: T.arm(t), teeth: teeth(t) - t.turn * Math.PI / 180, arbors: k.gear.arbors.map((a, i) => ({ x: a[0], y: a[1], k: a[2], teeth: teeth(t, i) - t.turn * Math.PI / 180 })), pace: (told(q.root)?.[4] || 0) * q.ratio }; };
  /** the engine's own chance (World::dice): what is worn is drawn as worn */
  const dice = (slot, n) => { let x = (Math.imul(state.seed, 7919) + Math.imul(slot, 104729) + n) >>> 0; x ^= x >>> 16; x = Math.imul(x, 0x7feb352d); x ^= x >>> 15; x = Math.imul(x, 0x846ca68b); x ^= x >>> 16; return ((x >>> 8) & 0xffffff) / 16777216; };
  const given = (t, dt) => {
    const e = ease(t.slot, dt), k = kindOf(t), n = told(t.slot) || [], as = !n.length && t.worn && t.worn.length ? T.asWorn(t) : null; const tells = as ? null : T.more(now, t.slot), again = e.drawn === secs; e.drawn = secs;
    return { v: id => { const d = T.dial(k, id); return d ? T.meant(d, T.value(t, id)) : 0; }, at: id => T.value(t, id), loud: clamp((e.v[0] || 0) * 1.6, 0, 1), wind: [e.v[1] || 0, e.v[2] || 0], told: as ? as.told : n.slice(3), eased: i => e.v[i + 3] || 0,
      goes(i, j) { const rate = e.v[j + 3] || 0, key = i + '.' + j; let p = e.phase[key] || 0; if (e.stamp !== secs || !e.stamps?.[key]) { p += rate * dt; if (n.length && heard !== e.heard?.[key]) { let d = n[i + 3] - p; d -= Math.round(d); if (Math.abs(rate) < 6) p += d * 0.35; (e.heard ||= {})[key] = heard; } p -= Math.floor(p); e.phase[key] = p; (e.stamps ||= {})[key] = 1; e.stamp = secs; } return p; },
      /** a machine's stroke (machine::Works): 1 with its arm up, 0 as it lands; it takes `falls` seconds to come down */
      body(i) { // its own i-th body, in its own frame: how far out, how high, how far aside, and how far its nose is up
        const row = now && now.bodies ? now.bodies.filter(b => b[1] === t.slot && !(b[14] >= 0))[i] : null; if (!row) return null; const [, , , x, y, z, qx, qy, qz, qw, vx, vy, vz] = row, s = clamp(secs - heard, 0, 0.03), a = t.turn * Math.PI / 180, c = Math.cos(a), d = Math.sin(a), dx = x + vx * s - t.x, dy = y + vy * s - t.y;
        return { x: dx * c + dy * d, y: z + vz * s, z: dy * c - dx * d, tip: Math.atan2(2 * (qx * qz - qw * qy), Math.hypot(1 - 2 * (qy * qy + qz * qz), 2 * (qx * qy + qw * qz))), fast: Math.hypot(vx, vy, vz) };
      },
      stroke(falls) {
        const q = e.keep ||= {}, whole = n[6] || 0; if (q.word !== heard) { q.word = heard; q.left = n[5]; } else q.left = Math.max(0, (q.left ?? -1) - (again ? 0 : dt));
        if (!(n[5] >= 0)) return 1 - clamp(e.v[8] || 0, 0, 1); const f = Math.min(falls, whole * 0.4 || falls), l = q.left; if (l < f) return 1 - ((f - l) / f) ** 2;
        const rest = Math.min(0.2, whole * 0.15), u = clamp((whole - l - rest) / Math.max(0.05, whole - f - rest), 0, 1); return whole > 0 ? u * u * (3 - 2 * u) : 1;
      },
      secs, still, chosen: state.chosen === t.slot, taken: taken?.slot === t.slot ? taken.dial : '', rim: rimOf(t, dt), pins: t.pins || [], dice: n_ => dice(t.slot, n_),
      age: heard == null ? 0 : clamp(secs - heard, 0, .05), px: room.state.unit / Math.max(1, room.state.view.d), eye: within(t, room.eye()), slot: t.slot, wire: t.video?.wire, roll: t.roll || null, lies: t.lies || [], made: (part, one) => T.material(t, part, one), keep: e.keep ||= {}, dt: again ? 0 : dt, more: i => (as ? as.more[i] : tells ? tells[i] : 0) || 0 };
  };
  const loud = slot => clamp((eases[slot]?.v[0] || 0) * 1.6, 0, 1);
  let spots = [], step = 0.016; const gave = {};
  /** a piece whose thing has no other picture of it */
  const broke = (P, b) => { P.meshes = own; P.own = LOOSE; for (const [x, y, z, w, h, d] of b.boards) P.part('board', 'wood', [0.42, 0.27, 0.13], { x, y, z, size: [w, h, d] }); };

  /** a wheel with something at its rim: the corners of all of it on the table */
  const footprint = (t, z) => { const a = t.turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), far = z[0] / 2, r = T.rim(t), w = z[1] / 2; return [[-r, -r], [-r, r], [far, -w * 0.9], [far, w * 0.9]].map(([x, y]) => [t.x + x * c - y * s, t.y + x * s + y * c]); };
  const beyond = t => { const a = t.turn * Math.PI / 180, d = T.arm(t) + 8.2; return kindOf(t).gear.rim.length ? [3, 7, 11].map(h => [t.x + Math.cos(a) * d, h, t.y + Math.sin(a) * d]) : []; };
  const G = {
    key: '', optics: null,
    all: () => (!state ? [] : [...state.things.map(t => { const k = kindOf(t), z = T.sizeOf(t); return { id: 'g' + t.slot, x: t.x, y: t.y, r: k.gear && !k.gear.arbors.length ? T.rim(t) + 1.2 : Math.max(z[0], z[1]) / 2, h: k.size[2], steep: lookOf(t.kind).steep || 0, front: !!lookOf(t.kind).front, sits: lookOf(t.kind).sits ? Math.atan2(-Math.cos(t.turn * Math.PI / 180), -Math.sin(t.turn * Math.PI / 180)) - (lookOf(t.kind).view?.[0] || 0) : null, down: lookOf(t.kind).view?.[1], hull: lookOf(t.kind).hull ? lookOf(t.kind).hull(id => T.value(t, id)).map(p => out(t, p)).map(p => [p[0], p[2], p[1]]) : null, more: k.gear ? beyond(t) : null, loud: loud(t.slot), pts: k.gear && k.gear.rim.length ? footprint(t, z) : lookOf(t.kind).sits ? [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([x, y]) => out(t, [x * z[0] / 2, 0, y * z[1] / 2])).map(p => [p[0], p[2]]) : null }; }), ...state.mics.map((m, i) => ({ id: 'm' + i, x: m[0], y: m[1], r: 5, h: m[2] + 4, aside: true }))]),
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
      const list = []; if (G.optics) G.optics.length = 0; spots = []; waits = false; state = posed(); if (!state) return list; if (++seen % 120 === 0) sweep(); P.list = list; P.spots = spots;
      const lift = state.cloth ? 0.16 : 0;
      if (state.cloth) { let b = [1e9, 1e9, -1e9, -1e9]; for (const t of state.things) { const r = T.reach(kindOf(t), t) + 14; b = [Math.min(b[0], t.x - r), Math.min(b[1], t.y - r), Math.max(b[2], t.x + r), Math.max(b[3], t.y + r)]; } if (b[0] < b[2]) list.push([own.cloth, mul(at((b[0] + b[2]) / 2 - X, 0.1, (b[1] + b[3]) / 2 - Z), size(b[2] - b[0], 1, b[3] - b[1])), 23, [0.36, 0.42, 0.40], 0]); }
      for (const t of state.things) {
        const k = kindOf(t); const g = given(t, step); if (small(t.x, t.y, Math.max(...T.sizeOf(t)) * 0.6, k.size[2] / 2)) continue;
        P.meshes = meshes(t.kind); P.own = { kind: t.kind, one: t.slot, id: t.slot }; P.M = frame(t, X, Z, lift); gave[t.slot] = g; lookOf(t.kind).draw(P, g);
      }
      if (state.thrown || Throw.flying()) { P.meshes = made.thrown || (made.thrown = Object.fromEntries(Object.entries(Throw.look.shapes(K)).map(([n, s]) => [n, room.mesh(s)]))); P.own = FLOWN; Throw.look.draw(P, { T, state, late: secs - heard, frame: M => mul(at(-X, lift, -Z), M) }); waits = waits || !!Throw.flying(); }
      const hot = l => 0.015 + 0.85 * Math.pow(l, 0.8);
      state.strings.forEach((q, i) => {
        const a = thing(q[0]), b = thing(q[2]); let c;
        if (q[5]) { const wa = wheel(a), wb = wheel(b); c = cord('b' + q.slice(0, 4), beltLine(out(a, wa), wa[3], out(b, wb), wb[3]), 0.3); }
        else { const id = 's' + q.slice(0, 4); c = cord(id, laidLine(id, 'g' + q[0], 'g' + q[2], endAt(q[0], 'out', q[1]), endAt(q[2], 'in', q[3]), [a.x, a.y], [b.x, b.y]), 0.36); }
        c.string = i; list.push([c.mesh, at(c.at[0] - X, lift, c.at[1] - Z), q[5] ? 22 : 26, q[5] ? [0.05, 0.05, 0.05] : i === chosenString ? [0.5, 0.3, 0.12] : [0.10, 0.085, 0.075], q[5] ? 0 : hot(loud(q[0]) * q[4] / 100) * (0.25 + q[4] / 133) + (i === chosenString ? 0.25 : 0), null, CORDS]);
      });
      if (draft && thing(draft.from)) { const a = thing(draft.from), c = cord('draft', cordLine(endAt(draft.from, 'out', draft.end), draft.to, [a.x, a.y], null), 0.4); list.push([c.mesh, at(c.at[0] - X, lift, c.at[1] - Z), 26, [0.5, 0.3, 0.12], 0.7, null, CORDS]); }
      const mid = state.things.length ? [state.things.reduce((s, t) => s + t.x, 0) / state.things.length, state.things.reduce((s, t) => s + t.y, 0) / state.things.length] : [0, 0];
      for (const i of state.mics.keys()) {
        const m = grip ? state.mics[i] : T.carried(state, i, now?.pos);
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
      // what goes its own way, as the engine has it; until it says more, it goes on as it went, and falls
      if (now && now.bodies) for (const [, slot, form, x, y, z, qx, qy, qz, qw, vx, vy, vz, r, parts = -1] of now.bodies) if (slot >= 0) {
        const t = thing(slot), look = t && lookOf(t.kind), l = look && (parts >= 0 ? look.piece || broke : look.body); if (!l || (form >= 0 && !kindOf(t).bodies?.[form])) continue; /* (another thing stands there since the engine said so) */ const s = Math.max(0, Math.min(0.06, secs - heard)), px = x + vx * s, py = y + vy * s, pz = Math.max(Math.min(z, r), z + vz * s - (vx || vy || vz ? 490.5 * s * s : 0));
        P.meshes = meshes(t.kind); P.own = { kind: t.kind, one: slot, id: slot }; P.M = mul(at(px - X, lift + pz, py - Z), lies(qx, qy, qz, qw)); l(P, { form: form < 0 ? '' : kindOf(t).bodies[form][0], r, ...(parts >= 0 ? { parts, boards: boards(kindOf(t).bodies[form], parts) } : {}) }, gave[slot]);
      }
      for (const [k, c] of cords) if (c.seen !== seen) { c.mesh.drop(); cords.delete(k); }
      return list;
    },
  };
  room.guests(G);
  return {
    /** the table as it is; what the engine says of it (M.status.tabletop, or null) and when */
    table(s) {
      if (s?.things.some(t => lookOf(t.kind).optical)) G.optics ||= [];
      else if (G.optics) { G.optics = null; root.S88RoomOptics.release(room.gl); }
      kept = s; state = posed(); G.key = s ? s.things.map(t => t.slot + t.kind).join() : '';
    },
    now(n, t, dt, calm) { if (n !== now) heard = t; now = n; step = dt; secs = t; still = calm; },
    /** what a hand has hold of, or null: things stand where it says until then */
    grip(g) { grip = g; pinned = ''; state = posed(); },
    draft(d) { draft = d; }, string(i) { chosenString = i; },
    /** a string near a point of the canvas: its number, or -1 */
    near(x, y, reach = 20) { let best = -1, d = reach; for (const c of cords.values()) { if (c.string == null) continue; for (const p of c.pts) { const [a, b, w] = room.at(p); if (w < 0.5) continue; const l = Math.hypot(a - x, b - y); if (l < d) { d = l; best = c.string; } } } return best; },
    /** the middle of string i, for its value to stand by */
    along(i) { for (const c of cords.values()) if (c.string === i) return c.pts[c.pts.length >> 1]; return null; },
    endAt, loud,
    /** the holes of a wheel of pegs as they are now, turning or not: { n, r, sign, at: [[x, h, y]] by step, spot(step), a (the angle of its step 0) }, or null */
    holes(slot) {
      const t = thing(slot); if (!t || !kindOf(t).pins) return null; const q = rimOf(t, 0), k = kindOf(t), d = k.dials.find(o => o.id === 'GEAR'), l = lookOf(t.kind), [r, h] = l.ring(q.r);
      const a = t.turn * Math.PI / 180 + q.sign * q.at * (d ? l.gears[t.set.GEAR == null ? Math.round(d.rest / 100 * 7) : Math.round(t.set.GEAR / 100 * 7)] : 1) * TAU / q.steps, spot = (step, high) => { const w = a - q.sign * step * TAU / q.steps, R = l.radius && high != null ? l.radius(q.r, high) : r; return [t.x + Math.cos(w) * R, h, t.y + Math.sin(w) * R]; }, n = l.radius ? T.meant(k.dials.find(o => o.id === 'TEETH'), t.set.TEETH ?? k.dials.find(o => o.id === 'TEETH').rest) : 0;
      return { n: q.steps, tracks: Array.from({ length: n }, (_, i) => Math.round((i + 0.5) / n * 100)), r, h, sign: q.sign, a, x: t.x, y: t.y, spot, at: Array.from({ length: q.steps }, (_, i) => spot(i)), pace: q.pace };
    },
    /** what of a thing is under a point of the canvas, by its own look: look.touch(up, t, only), where up(h) is the place on the thing h cm over the floor, [x, z] */
    touch(slot, px, py, only) {
      const t = state && thing(slot), l = t && lookOf(t.kind); if (!l?.touch) return null; const a = t.turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
      const up = h => { const f = room.floor(px, py, h); return f && [(f[0] - t.x) * c + (f[1] - t.y) * s, (f[1] - t.y) * c - (f[0] - t.x) * s]; }, whole = q => { if (q && (q.x == null || q.z == null)) { const p = up(q.y ?? kindOf(t).size[2]); if (p) [q.x, q.z] = p; } return q; }; // (where on the thing, whoever's look did not say so)
      return whole(l.touch(up, { slot: t.slot, roll: t.roll || null, lies: t.lies || [], at: id => T.value(t, id), px: room.state.unit / Math.max(1, room.state.view.d) }, only));
    },
    /** a part of a thing close to, by its own look: look.close(what, at, wide), so wide a piece of it. Quickly there */
    close(slot, what, at, wide) {
      const t = state && thing(slot), l = t && lookOf(t.kind); if (!l?.close) return; const q = l.close(what, at, wide), a = t.turn * Math.PI / 180;
      const b = a + (q.turn || 0); room.near(q.pts.map(p => out(t, p)).map(p => [p[0], p[2], p[1]]), Math.atan2(-Math.cos(b), -Math.sin(b)), q.pitch); // (turn: from which side one looks at it)
    },
    /** whether a thing has a near view: page.json's `near`, where a player touches it and how much is seen there */
    hasNear: slot => { const t = state && thing(slot); return !!(t && kindOf(t).near); },
    /** the near view of a thing: the place that is touched in the middle, and `wide` by `high` cm about it on the picture. slowly: carried there, not fetched */
    goNear(slot, slowly) {
      const t = state && thing(slot), k = t && kindOf(t); if (!k?.near) return false; const v = room.state.view, narrow = room.state.w / room.state.h < 0.95, n = narrow ? { ...k.near, ...k.near.phone } : k.near;
      const l = lookOf(t.kind), a = t.turn * Math.PI / 180, face = n.from ?? (l.front ? 0 : l.sits ? -90 : null), now_ = v.yaw + (narrow ? Math.PI / 2 : 0); let yaw = face == null ? now_ : face * Math.PI / 180 - a; yaw -= Math.round((yaw - now_) / TAU) * TAU; // (the short way round)
      const c = Math.cos(yaw), s = Math.sin(yaw), [x, h, y] = out(t, n.at), pts = [-1, 1].flatMap(i => [-1, 1].map(j => [x + i * n.wide / 2 * c, y - i * n.wide / 2 * s, h + j * n.high / 2]));
      room.near(pts, yaw, (n.down ?? 14) * Math.PI / 180, slowly); return true;
    },
    /** whether a point of the canvas is on the thing itself, by its solids: what looks past its waist is not */
    sees(slot, x, y) {
      const b = state && bodies().find(q => q.id === 'g' + slot); if (!b) return false; const { from, dir } = room.ray(x, y), d = room.state.view.d, all = Solid.flats(b);
      for (let t = d * 0.2; t < d * 1.8; t += 1) { const h = from[1] + dir[1] * t; if (h < 0) return false; const p = { p: [[from[0] + dir[0] * t, from[2] + dir[2] * t]], r: 0.6, lo: h - 0.2, hi: h + 0.2 }; if (all.some(f => Solid.apart(p, f) < 0)) return true; }
      return false;
    },
    /** what a finger is choosing, for the look to show it (t.taken): a grip's dial, or null */
    take(slot, dial) { taken = dial ? { slot, dial } : null; },
    /** a second look at what a part of a thing moves, by its own look: look.works(set, at). rect: where on the picture; null: none */
    works(slot, at, wide, rect) {
      const t = state && thing(slot), l = t && lookOf(t.kind), q = rect && l && l.works && l.works(id => T.value(t, id), at); if (!q) { room.window(null); return false; }
      const p = out(t, q.at), a = t.turn * Math.PI / 180; room.window({ rect, at: [p[0], p[2], p[1]], yaw: Math.atan2(-Math.cos(a), -Math.sin(a)), pitch: q.pitch, wide }); return true;
    },
    /** something of it is still on its way */ get waits() { return waits; },
    /** what a hand can take hold of on a thing, by its own look: each with where it is on the picture, and where a dial's far end is */
    grips(slot) { const t = state && thing(slot), l = t && lookOf(t.kind); return l?.grips && gave[slot] ? l.grips(gave[slot]).map(g => ({ ...g, xy: this.gripAt(slot, g.at), to: g.by && this.gripAt(slot, g.at.map((v, i) => v + g.by[i])) })) : []; },
    /** the strings of it that a finger may pluck, by its own look: each with its two ends on the picture */
    wires(slot) { const t = state && thing(slot), l = t && lookOf(t.kind); return l?.wires && gave[slot] ? l.wires(gave[slot]).map(w => ({ ...w, xy: this.gripAt(slot, w.a), to: this.gripAt(slot, w.b) })) : []; },
    /** what can be made of something else on it, on the picture @returns {any[]} */ remade(slot) { const t = state && thing(slot), l = t && lookOf(t.kind); return l?.parts && gave[slot] ? l.parts(gave[slot]).map(g => ({ ...g, xy: g.at && this.gripAt(slot, g.at) })) : []; },
    /** a place on a thing, on the picture */ gripAt(slot, p) { return room.at(out(thing(slot), p)); },
    /** a place on a thing, as one in the room */ spot(slot, p) { const t = state && thing(slot); return t && out(t, p); },
    look: kind => LOOKS[kind],
    /** how far a wheel of pegs has turned, in its own steps */
    step(slot) { const o = this.holes(slot), t = thing(slot); if (!o) return 0; const w = (o.sign * (o.a - t.turn * Math.PI / 180) / TAU * o.n) % o.n; return (w + o.n) % o.n; },
    size: slot => kindOf(thing(slot)).size, parts: () => Object.values(made).reduce((n, m) => n + Object.keys(m).length, 0),
  };
}
root.S88TableLook = look; root.S88TableStand = { make, boards, LOOKS, K, MATERIAL, COLOUR };
})(window);
