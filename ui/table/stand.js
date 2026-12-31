// THE TABLE's things as they are drawn (docs/TABLE-THINGS.md). Each kind has its look in its own folder,
// ui/table/things/NAME/look.js, which says S88TableLook('NAME', { shapes, ends, draw }) and is given everything it needs:
//   shapes(K)     its parts, made once: { name: shape }. K.lathe(rings, sides), K.box(w, h, d, edge), K.tube(points, r, sides),
//                 K.sheet(at, nu, nv, thick), K.join([shape, matrix], ...), K.at(x, y, z), K.turn(a), K.tip(a), K.roll(a), K.size(x, y, z)
//   ends          where strings are tied on it: { in: [[x, y, z]], out: [[x, y, z]], wheel: [x, y, z, r] }
//   draw(P, t)    puts them down: P.part(name, material, colour, { x, y, z, turn, tip, roll, size, glow, how }),
//                 P.in({ x, y, z, turn, tip, roll }, () => ...) inside a frame, P.light(x, y, z, r, colour, strength)
//                 material: one of ui/table/materials.json (docs/MATERIALS.md), which has its own colour if none is given, or an older name
//                 how: up to three numbers that say how it sounds, never made up (ui/tape-materials.js says what they do), or how its grain lies
//                 P.picture(name, film, { x, y, z, size }): a moving picture on a shape of its own, which the look has as name(K); film is { canvas, stamp } or { label, stamp }
//   moving(t)    a motor needs another frame between notes, even while the transport is stopped
//   steep         from how high it is best seen, if not as all the others are: an angle
//   grips(t)      what a hand can take hold of on it, for ui/table/grip-hand.js (which says what a grip is)
//   parts(t)      what of it can be of another material (thing.spl's `made`), and where: [{ part, at, r }]; t.made(part, which) is what it is of now
//   wires(t)      its strings, if a finger may pluck them: [{ key (what the engine calls it), name, a: [x, y, z] (the end that is plucked by), b }]
//   front         it has a front, and is first seen from there on a narrow screen too
//   sits          one sits before it: all of a table is first seen from there
//   near(t)       its near view, as page.json's `near`, for a kind whose things are not all as large
//   lift(t)       how far off the floor it hangs, if it does
//   surfaces(form) named meshes grouped by board, in the body's frame. P.cut(form, mask) draws the same cells standing or loose.
//   piece(P, b, t) a loose group of those cells, b.form and b.parts, and whatever is fastened to them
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
(function (/** @type {Window & typeof globalThis} */ root) {
'use strict';
/** @type {WeakMap<number[], Array<{ start: number, nu: number, nv: number }>>} */
const grids = new WeakMap(); // v -> K.sheet patches, also after a join and upload
const TAU = Math.PI * 2, R = root.S88TapeRoom, { lathe, box, tube, shape, push } = R.shapes, mul = R.mul;
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const Solid = root.S88TableSolid;
/** @type {Record<string, TableLookSpec>} */
const LOOKS = {};
/** @type {Set<(name: string) => void>} */
const lookHooks = new Set();
/** @param {string} name @param {TableLookSpec} l */
const look = (name, l) => { LOOKS[name] = l; for (const fn of lookHooks) fn(name); };

// ---------------------------------------------------------------- what a look is made with
/** which way a body of the engine's lies (a quaternion on the table: x, y, and z up), as the room has it (x, height, y) */
const lies = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z, /** @type {number} */ w) => new Float32Array([1 - 2 * (y * y + z * z), 2 * (x * z - w * y), 2 * (x * y + w * z), 0, 2 * (x * z + w * y), 1 - 2 * (x * x + y * y), 2 * (y * z - w * x), 0, 2 * (x * y - w * z), 2 * (y * z + w * x), 1 - 2 * (x * x + z * z), 0, 0, 0, 0, 1]);
const at = (x = 0, y = 0, z = 0) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
const size = (x = 1, y = x, z = x) => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]);
/** about the upright (from x to z), nose up (from x to y), and over (from y to z) */
const turn = (/** @type {number} */ a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, 0, 0, 0, 1]); };
const tip = (/** @type {number} */ a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
const roll = (/** @type {number} */ a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); };
/** @typedef {[number, number, number, number, number, number]} BoardBox */
/** the boxes that a piece of something still has (`parts`: a bit each of its form's): [along, how high its middle is, aside, long, high, deep] @param {TableBodyForm} form @param {number} parts @returns {BoardBox[]} */
const boards = (form, parts) => {
  /** @type {BoardBox[]} */
  const out = [];
  for (let i = 1; i < form.length; ++i) {
    if (!(parts >> (i - 1) & 1)) continue;
    const spec = form[i];
    if (!spec || typeof spec === 'string') continue;
    const [what, x, y, low, w] = spec;
    if (what === 'box') out.push([x, low + spec[6] / 2, y, w, spec[6], spec[5]]);
    else if (what === 'cylinder') out.push([x, low + spec[5] / 2, y, 2 * w, spec[5], 2 * w]);
    else out.push([x, low + w, y, 2 * w, 2 * w, 2 * w]);
  }
  return out;
};
/** Split a convex polygon in the original body's frame. Keep normals, texture coordinates and
    edge marks. Both halves get the very same intersection, including at a second break.
    @param {number[][]} poly @param {(p: number[]) => number} distance @param {number} mark @param {(poly: number[][]) => void} left @param {(poly: number[][]) => void} right */
function bisect(poly, distance, mark, left, right) {
  /** @type {number[][]} */
  const a = [];
  /** @type {number[][]} */
  const b = [];
  let p = poly[poly.length - 1];
  if (!p) return;
  let d = distance(p), positive = false;
  for (const q of poly) {
    const e = distance(q);
    if (d * e < 0) {
      const t = d / (d - e);
      /** @type {number[]} */
      const r = [];
      for (let i = 0; i < 8; ++i) r.push((p[i] ?? 0) + t * ((q[i] ?? 0) - (p[i] ?? 0)));
      r[8] = mark | ((p[8] ?? 0) & (q[8] ?? 0)); a.push(r); b.push(r);
    }
    if (!e) q[8] = (q[8] ?? 0) | mark;
    if (e <= 0) a.push(q);
    if (e >= 0) b.push(q);
    if (e > 0) positive = true;
    p = q; d = e;
  }
  if (a.length >= 3) left(a);
  if (b.length >= 3 && positive) right(b);
}

/** The cells of a face are rows of unequal widths. Split on the joins between rows first,
    then between neighbours in that row. Outside the collision boxes the nearest end cell
    owns the overhang. Across the grain make long teeth, along it only a small wander.
    Slice only triangles by the join into narrow strips so even very long triangles (lid)
    follow exactly the same broken line as short ones (purfling).
    @param {BoardBox[]} boxes @param {number[]} ids @param {StandFractureSource} opts @param {(i: number, poly: number[][]) => void} put @returns {(poly: number[][]) => void} */
function partition(boxes, ids, { axes, grain, rib, pitch }, put) {
  let bit = 16;
  /** @param {number[]} indices @param {number} depth @returns {(poly: number[][]) => void} */
  const tree = (indices, depth) => {
    const firstIdx = indices[0];
    if (indices.length === 1 && firstIdx !== undefined) return poly => put(firstIdx, poly);
    const axis = axes[depth] ?? 0, cross = rib && !depth ? 2 : (axes[1 - depth] ?? 0);
    /** @type {number[][]} */
    const rows = [];
    for (const i of indices.slice().sort((a, b) => (boxes[a]?.[axis] ?? 0) - (boxes[b]?.[axis] ?? 0))) {
      const row = rows[rows.length - 1];
      if (row && Math.abs((boxes[row[0] ?? 0]?.[axis] ?? 0) - (boxes[i]?.[axis] ?? 0)) < 0.01) row.push(i);
      else rows.push([i]);
    }
    if (rows.length === 1) return tree(indices, depth + 1);
    const first = rows.shift() || [], next = rows[0]?.[0] ?? 0, a = boxes[first[0] ?? 0], b = boxes[next];
    const atVal = (((a?.[axis] ?? 0) + (a?.[axis + 3] ?? 0) / 2) + ((b?.[axis] ?? 0) - (b?.[axis + 3] ?? 0) / 2)) / 2;
    const mark = bit; bit *= 2;
    const left = tree(first, depth + 1), right = tree(rows.flat(), depth);
    const across = axis === grain, step = pitch || (across ? 1.55 : 4.8) * (grain === 0 ? 1.8 : 1);
    const reach = rib && depth ? 0 : across ? 1.42 : 0.63;
    /** @type {Map<number, number>} */
    const teeth = new Map();
    const tooth = (/** @type {number} */ i) => {
      let v = teeth.get(i);
      if (v === undefined) { v = reach * (0.5 * Math.sin(i * 8.71 + atVal) + 0.33 * Math.sin(i * 3.3 - atVal) + 0.17 * Math.sin(i * 0.61 + atVal)); teeth.set(i, v); }
      return v;
    };
    return poly => {
      let lo = Infinity, hi = -Infinity, start = Infinity, end = -Infinity;
      for (const p of poly) {
        const pa = p[axis] ?? 0, pb = p[cross] ?? 0;
        if (pa < lo) lo = pa;
        if (pa > hi) hi = pa;
        if (pb < start) start = pb;
        if (pb > end) end = pb;
      }
      if (hi < atVal - reach) return left(poly);
      if (lo > atVal + reach) return right(poly);
      // A long, nearly parallel triangle may miss the teeth entirely.
      if (lo > atVal - reach || hi < atVal + reach) {
        let min = Infinity, max = -Infinity;
        for (let i = Math.floor(start / step); i <= Math.ceil(end / step); ++i) {
          const y = atVal + tooth(i);
          if (y < min) min = y;
          if (y > max) max = y;
        }
        if (hi < min) return left(poly);
        if (lo > max) return right(poly);
      }
      // Trim to the band before subdividing a big triangle.
      let rest = poly;
      if (end - start > 5 * step) {
        if (lo < atVal - reach) bisect(rest, p => (p[axis] ?? 0) - atVal + reach, 0, left, q => { rest = q; });
        if (hi > atVal + reach) bisect(rest, p => (p[axis] ?? 0) - atVal - reach, 0, q => { rest = q; }, right);
        start = Math.min(...rest.map(p => p[cross] ?? 0)); end = Math.max(...rest.map(p => p[cross] ?? 0));
      }
      for (let i = Math.floor(start / step); ; ++i) {
        const h = tooth(i), slope = (tooth(i + 1) - h) / step, limit = (i + 1) * step;
        const cutFn = (/** @type {number[][]} */ q) => bisect(q, p => (p[axis] ?? 0) - atVal - h - slope * ((p[cross] ?? 0) - i * step), mark, left, right);
        if (limit >= end - 1e-8) return cutFn(rest);
        bisect(rest, p => (p[cross] ?? 0) - limit, 0, cutFn, q => { rest = q; });
      }
    };
  };
  return tree(ids, 0);
}
/** @type {TableRgb} */
const spruce = [0.78, 0.56, 0.31];
/** @type {TableRgb} */
const maple = [0.71, 0.47, 0.26];
/** Cut the named meshes once per form. A shell uses the outside of a K.sheet and a new
    bare inside. Close its outline and holes as well as the torn edges. Solid lacquered
    panels already have both faces and a rounded rim: close each cut to the mid-plane.
    @param {TableBodyForm} form @param {StandFractureSource[]} sources @param {(name: string) => RoomMeshData | null | undefined} mesh @returns {StandFracturePart[][]} */
function fracture(form, sources, mesh) {
  const boxes = boards(form, -1);
  // The unbroken end stays on the parent. Its cell is the last bit.
  const fixed = sources.find(s => s.fixed);
  if (fixed?.fixed) boxes.push(fixed.fixed);
  /** @type {StandFracturePart[][]} */
  const pieces = boxes.map(() => []);
  for (const s of sources) {
    const m = mesh(s.name);
    if (!m) continue;
    const ids = s.ids || boxes.map((_, i) => i), skin = s.skin, move = s.move || /** @type {TableVec3} */ ([0, 0, 0]);
    /** @type {Array<RoomMeshData | undefined>} */
    const outs = [];
    /** @type {Array<RoomMeshData | undefined>} */
    const ins = [];
    /** @type {Array<RoomMeshData | undefined>} */
    const rims = [];
    /** @type {Array<RoomMeshData | undefined>} */
    const edges = [];
    /** @type {Array<Map<number[], number> | undefined>} */
    const corners = [];
    /** @param {Array<RoomMeshData | undefined>} list @param {number} i @param {string} role @returns {RoomMeshData} */
    const add = (list, i, role) => {
      let existing = list[i];
      if (!existing) {
        const raw = role !== 'face', wood = s.wood || 'maple';
        /** @type {StandFracturePart} */
        const part = { name: s.name, role, shape: shape(), material: raw ? wood : s.material,
          colour: raw ? (wood === 'spruce' ? spruce : maple) : (s.colour ?? null), how: raw ? null : (s.how ?? null) };
        pieces[i]?.push(part); existing = part.shape; list[i] = existing;
      }
      return existing;
    };
    // Through a plate go straight into the instrument, even at the poles
    // where the outline closes and the sheet's tangent vanishes.
    /** @param {number[]} p @param {number} i @returns {TableVec3} */
    const to = (p, i) => {
      const p0 = p[0] ?? 0, p1 = p[1] ?? 0, p2 = p[2] ?? 0, p3 = p[3] ?? 0, p4 = p[4] ?? 0, p5 = p[5] ?? 0;
      if (s.side && skin) return [p0, p1, p2 - s.side * skin];
      if (skin) {
        const w = skin / (Math.hypot(p3, p4, p5) || 1);
        return [p0 - w * p3, p1 - w * p4, p2 - w * p5];
      }
      if (typeof s.cap === 'number') return [p0, s.cap, p2];
      const bi = boxes[i], b1 = boxes[1];
      return s.cap === 'leg' && bi && b1 ? [bi[0], b1[1] + b1[4] / 2, bi[2]] : [p0, 1, p2];
    };
    const cutFn = partition(boxes, ids, s, (i, poly) => {
      const out = add(outs, i, 'face'), inner = skin ? add(ins, i, 'inside') : null;
      const indices = corners[i] ||= new Map();
      let first = 0, last = 0;
      for (let j = 0; j < poly.length; ++j) {
        const p = poly[j]; if (!p) continue;
        const [x = 0, y = 0, z = 0, a = 0, b = 0, c = 0, u = 0, v = 0] = p;
        let index = indices.get(p);
        if (index === undefined) {
          index = out.v.length / 8;
          indices.set(p, index);
          out.v.push(x, y, z, a, b, c, u, v);
          if (inner) { const h = to(p, i); inner.v.push(h[0], h[1], h[2], -a, -b, -c, u, v); }
        }
        if (!j) first = index;
        if (j >= 2) {
          out.i.push(first, last, index);
          if (inner) inner.i.push(first, index, last);
        }
        last = index;
        const q = poly[(j + 1) % poly.length]; if (!q) continue;
        const p8 = p[8] ?? 0, q8 = q[8] ?? 0;
        if (!(p8 & q8) || !(skin || s.cap)) continue;
        const l = to(p, i), r = to(q, i), dx = (q[0] ?? 0) - x, dy = (q[1] ?? 0) - y, dz = (q[2] ?? 0) - z;
        let nx = dy * (l[2] - z) - dz * (l[1] - y), ny = dz * (l[0] - x) - dx * (l[2] - z), nz = dx * (l[1] - y) - dy * (l[0] - x);
        const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
        if (len < 1e-10) continue;
        const boxB = boxes[i], sign = boxB && nx * (x - boxB[0]) + ny * (y - boxB[1]) + nz * (z - boxB[2]) < 0 ? -1 : 1;
        nx *= sign / len; ny *= sign / len; nz *= sign / len;
        const rim = p8 & q8 & ~15 ? add(edges, i, 'edge') : add(rims, i, 'rim'), k = rim.v.length / 8;
        for (const t of [p, q, l, r]) rim.v.push(t[0] ?? 0, t[1] ?? 0, t[2] ?? 0, nx, ny, nz, (t[0] ?? 0) + (t[2] ?? 0), t[1] ?? 0);
        rim.i.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
      }
    });
    /** @type {Array<number[] | undefined>} */
    const points = [];
    const vertex = (/** @type {number} */ n) => {
      const existing = points[n];
      if (existing) return existing;
      const p = m.v.slice(n * 8, n * 8 + 8);
      for (let j = 0; j < 3; ++j) p[j] = (p[j] ?? 0) + (move[j] ?? 0);
      p[8] = skin ? ((p[6] === 0 ? 1 : p[6] === 1 ? 2 : 0) | (p[7] === 0 ? 4 : p[7] === 1 ? 8 : 0)) : 0;
      return (points[n] = p);
    };
    if (skin) {
      // K.sheet lays out two regular grids, u first. Sample the original corners,
      // keeping the boundary rows of each patch (notably the eyes of the f-holes).
      for (const { start, nu, nv } of grids.get(m.v) || []) {
        const row = nv + 1;
        const mid = start + (nu >> 1) * row + (nv >> 1), v = m.v;
        const outer = s.side ? s.side * (v[mid * 8 + 5] ?? 0) > 0 : (v[mid * 8] ?? 0) * (v[mid * 8 + 3] ?? 0) > 0;
        const count = (nu + 1) * row, base = start + (outer ? 0 : count);
        const [du, dv] = s.dense?.[nu] || s.stride || [1, 1];
        for (let u = 0; u < nu; u += du) for (let j = 0; j < nv; j += dv) {
          const k = base + u * row + j, h = Math.min(du, nu - u) * row, w = Math.min(dv, nv - j);
          const a = vertex(k), b = vertex(k + w), c = vertex(k + h), d = vertex(k + h + w);
          cutFn([a, b, c]); cutFn([c, b, d]);
        }
      }
    } else for (let j = 0; j < m.i.length; j += 3)
      cutFn([vertex(m.i[j] ?? 0), vertex(m.i[j + 1] ?? 0), vertex(m.i[j + 2] ?? 0)]);
  }
  return pieces;
}

// The drum staves and tilted ribs share a centre. Measure to the nearest
// point on each member in its own axes, with a small preference for its
// centre line where two envelopes overlap.
/** @param {TableSolidSpec} solid @returns {(p: number[]) => number} */
function memberDistance(solid) {
  const type = solid[0], x = solid[1], z = solid[2], low = solid[3], w = solid[4];
  if (type === 'cylinder') {
    const d = solid[5];
    return p => {
      const r = Math.hypot((p[0] ?? 0) - x, (p[2] ?? 0) - z), y = Math.abs((p[1] ?? 0) - low - d / 2);
      return Math.max(0, r - w) ** 2 + Math.max(0, y - d / 2) ** 2 + .001 * r * r;
    };
  }
  const d = type === 'sphere' ? w : solid[5];
  const h = type === 'box' ? solid[6] : d;
  const turnDeg = type === 'box' ? (solid[7] ?? 0) : type === 'capsule' ? (solid[6] ?? 0) : 0;
  const leanDeg = type === 'box' ? (solid[8] ?? 0) : 0;
  const a = turnDeg * TAU / 360, b = leanDeg * TAU / 360;
  const c = Math.cos(a), s = Math.sin(a), u = Math.cos(b), v = Math.sin(b);
  const y = low + (Math.abs(v) * w + Math.abs(u) * h) / 2;
  const gap = (/** @type {number} */ p, /** @type {number} */ span) => Math.max(0, Math.abs(p) - span / 2) ** 2 + .001 * (p / span) ** 2;
  return p => {
    const p0 = p[0] ?? 0, p1 = p[1] ?? 0, p2 = p[2] ?? 0;
    const t = c * (p0 - x) + s * (p2 - z), dy = p1 - y;
    return gap(t * u + dy * v, w) + gap(c * (p2 - z) - s * (p0 - x), d)
      + gap(dy * u - t * v, h);
  };
}

/** @typedef {[number, TableRgb, number, (WebGLTexture | null | undefined)?, (StandPartOwner | null | undefined)?, (number[] | null | undefined)?]} RowFinish */
/** @typedef {Array<{ shape: RoomMeshData, finish: RowFinish }> & { solid: TableSolidSpec, form: number, bit: number }} RawWreckCell */
/** @typedef {Array<{ shape: RoomMeshHandle, finish: RowFinish }> & { solid: TableSolidSpec, form: number, bit: number }} UploadedWreckCell */

// Cut a look in the instrument's coordinates. Where a triangle straddles
// two pieces, share its edge midpoints. Keep the normals, UVs and finish.
/** @param {RoomDrawRow[]} rows @param {RawWreckCell[]} cells */
function cutMembers(rows, cells) {
  const distances = cells.map(q => memberDistance(q.solid));
  for (const row of rows) {
    const mesh = row[0], M = row[1];
    /** @type {RowFinish} */
    const finish = [row[2], row[3], row[4], row[5], row[6], row[7]];
    const { v, i } = join([mesh, M]);
    /** @type {Array<{ p: number[], cell?: number, index?: number }>} */
    const vertices = [];
    /** @type {Array<RoomMeshData | undefined>} */
    const parts = [];
    for (let j = 0; j < v.length; j += 8) {
      const p = v.slice(j, j + 8);
      let best = Infinity, cell = 0;
      for (let n = 0; n < distances.length; ++n) {
        const distFn = distances[n];
        if (!distFn) continue;
        const d = distFn(p);
        if (d < best) { best = d; cell = n; }
      }
      vertices.push({ p, cell });
    }
    const mid = (/** @type {{ p: number[] }} */ a, /** @type {{ p: number[] }} */ b) => ({ p: a.p.map((x, j) => (x + (b.p[j] ?? 0)) / 2) });
    /** @param {number} cell @param {{ p: number[], cell?: number, index?: number }} a @param {{ p: number[], cell?: number, index?: number }} b @param {{ p: number[], cell?: number, index?: number }} c */
    function face(cell, a, b, c) {
      let m = parts[cell];
      if (!m) {
        m = shape();
        parts[cell] = m;
        cells[cell]?.push({ shape: m, finish });
      }
      for (const p of [a, b, c]) {
        if (p.cell !== cell || p.index == null) {
          const index = m.v.length / 8;
          if (p.cell === cell) p.index = index;
          m.v.push(...p.p);
          m.i.push(index);
        } else m.i.push(p.index);
      }
    }
    for (let j = 0; j < i.length; j += 3) {
      const a = vertices[i[j] ?? 0], b = vertices[i[j + 1] ?? 0], c = vertices[i[j + 2] ?? 0];
      if (!a || !b || !c || a.cell == null || b.cell == null || c.cell == null) continue;
      if (a.cell === b.cell && b.cell === c.cell) { face(a.cell, a, b, c); continue; }
      const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      face(a.cell, a, ab, ca);
      face(b.cell, b, bc, ab);
      face(c.cell, c, ca, bc);
      if (a.cell === b.cell || a.cell === c.cell) face(a.cell, ab, bc, ca);
      else if (b.cell === c.cell) face(b.cell, ab, bc, ca);
      else {
        const centre = { p: a.p.map((x, k) => (x + (b.p[k] ?? 0) + (c.p[k] ?? 0)) / 3) };
        face(a.cell, ca, ab, centre);
        face(b.cell, ab, bc, centre);
        face(c.cell, bc, ca, centre);
      }
    }
  }
}

/** several shapes as one, each where its matrix puts it: one thing to draw, not many @param {Array<[RoomMeshData, TableMat4?]>} list @returns {RoomMeshData} */
function join(...list) {
  const m = shape();
  for (const [s, M = at()] of list) {
    const from = m.v.length / 8, v = s.v;
    const srcGrids = grids.get(v);
    if (srcGrids) {
      const patches = grids.get(m.v) || [];
      for (const q of srcGrids) patches.push({ ...q, start: q.start + from });
      grids.set(m.v, patches);
    }
    const m0 = M[0] ?? 1, m1 = M[1] ?? 0, m2 = M[2] ?? 0, m4 = M[4] ?? 0, m5 = M[5] ?? 1, m6 = M[6] ?? 0, m8 = M[8] ?? 0, m9 = M[9] ?? 0, m10 = M[10] ?? 1, m12 = M[12] ?? 0, m13 = M[13] ?? 0, m14 = M[14] ?? 0;
    const n0 = m0 ** 2 + m1 ** 2 + m2 ** 2, n1 = m4 ** 2 + m5 ** 2 + m6 ** 2, n2 = m8 ** 2 + m9 ** 2 + m10 ** 2;
    for (let i = 0; i < v.length; i += 8) {
      const v0 = v[i] ?? 0, v1 = v[i + 1] ?? 0, v2 = v[i + 2] ?? 0, v3 = v[i + 3] ?? 0, v4 = v[i + 4] ?? 0, v5 = v[i + 5] ?? 0;
      /** @type {TableVec3} */
      const p = [m0 * v0 + m4 * v1 + m8 * v2 + m12, m1 * v0 + m5 * v1 + m9 * v2 + m13, m2 * v0 + m6 * v1 + m10 * v2 + m14];
      const q0 = m0 * v3 / n0 + m4 * v4 / n1 + m8 * v5 / n2, q1 = m1 * v3 / n0 + m5 * v4 / n1 + m9 * v5 / n2, q2 = m2 * v3 / n0 + m6 * v4 / n1 + m10 * v5 / n2, l = Math.hypot(q0, q1, q2) || 1;
      push(m, p, [q0 / l, q1 / l, q2 / l], v[i + 6] ?? 0, v[i + 7] ?? 0);
    }
    for (const k of s.i) m.i.push(from + k);
  }
  return m;
}
/** a bent sheet with two faces: f(u, v) -> [x, y, z], u and v 0..1 @param {(u: number, v: number) => TableVec3} f @param {number} [nu] @param {number} [nv] @param {number} [thick] @returns {RoomMeshData} */
function sheet(f, nu = 16, nv = 8, thick = 0.12) {
  const m = shape(), e = 1e-3;
  /** @param {TableVec3} a @param {TableVec3} b @returns {TableVec3} */
  const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  /** @param {number} u @param {number} v @returns {TableVec3} */
  const face = (u, v) => { const a = minus(f(Math.min(1, u + e), v), f(Math.max(0, u - e), v)), b = minus(f(u, Math.min(1, v + e)), f(u, Math.max(0, v - e))), n0 = a[1] * b[2] - a[2] * b[1], n1 = a[2] * b[0] - a[0] * b[2], n2 = a[0] * b[1] - a[1] * b[0], l = Math.hypot(n0, n1, n2) || 1; return [n0 / l, n1 / l, n2 / l]; };
  grids.set(m.v, [{ start: 0, nu, nv }]);
  for (const s of [1, -1]) {
    const from = m.v.length / 8;
    for (let i = 0; i <= nu; ++i) for (let j = 0; j <= nv; ++j) {
      const p = f(i / nu, j / nv), fn = face(i / nu, j / nv);
      /** @type {TableVec3} */
      const n = [fn[0] * s, fn[1] * s, fn[2] * s];
      push(m, [p[0] + n[0] * thick / 2, p[1] + n[1] * thick / 2, p[2] + n[2] * thick / 2], n, i / nu, j / nv);
    }
    for (let i = 0; i < nu; ++i) for (let j = 0; j < nv; ++j) { const b = from + i * (nv + 1) + j; m.i.push(b, b + 1, b + nv + 1, b + nv + 1, b + 1, b + nv + 2); }
  }
  return m;
}
/** A torn tube. Both rims use the same circumferential profile. Crumple and
    ovalise the last few millimetres, then join the two skins around the open bore.
    @param {(a: number, v: number, oval: number) => TableVec3} surface @param {number} length @param {number} n @param {number} ends @returns {RoomMeshData} */
function torn(surface, length, n, ends) {
  const around = 32;
  const m = sheet((u, v) => {
    const a = TAU * u, start = v < 0.5, distance = length * (start ? v : 1 - v);
    const k = ends & (start ? 1 : 2) ? Math.max(0, 1 - distance / 1.4) : 0;
    const tear = 0.21 * Math.sin(3 * a) + 0.14 * Math.sin(11 * a) + 0.09 * Math.cos(15 * a);
    return surface(a, v * length + k * tear, k * (0.19 * Math.cos(2 * a) + 0.08 * Math.sin(7 * a)));
  }, around, n, 0.075);
  m.transient = true;
  const row = n + 1, side = row * (around + 1);
  for (const end of [0, 1]) if (ends & (1 << end)) for (let i = 0; i < around; ++i) {
    const j = i * row + end * n;
    m.i.push(j, j + row, j + side, j + side, j + row, j + row + side);
  }
  return m;
}
/** a flat ring or disc with any outline, lying down: out(a) its rim at an angle, inner its hole (0: none), from y0 to y1 @param {(a: number) => number} out @param {number} inner @param {number} y0 @param {number} y1 @param {number} [n] @returns {RoomMeshData} */
function plate(out, inner, y0, y1, n = 96) {
  const m = shape();
  /** @param {number} r @param {number} a @param {number} y @returns {TableVec3} */
  const at_ = (r, a, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
  /** @type {Array<[number, number]>} */
  const caps = [[y1, 1], [y0, -1]];
  for (const [y, s] of caps) { const b = m.v.length / 8; for (let i = 0; i <= n; ++i) { const a = i / n * TAU, r = out(a); push(m, at_(inner || 0.001, a, y), [0, s, 0], (inner || 0) / r, a / TAU); push(m, at_(r, a, y), [0, s, 0], 1, a / TAU); } for (let i = 0; i < n; ++i) { const k = b + i * 2; m.i.push(k, k + 1, k + 3, k, k + 3, k + 2); } }
  for (let i = 0; i < n; ++i) { // (every little face its own, so a tooth has edges)
    const a = i / n * TAU, e = (i + 1) / n * TAU, p = at_(out(a), a, 0), q = at_(out(e), e, 0), d0 = q[2] - p[2], d2 = p[0] - q[0], l = Math.hypot(d0, d2) || 1, k = m.v.length / 8;
    /** @type {TableVec3} */
    const N = [d0 / l, 0, d2 / l];
    if (N[0] * p[0] + N[2] * p[2] < 0) { N[0] = -N[0]; N[2] = -N[2]; }
    push(m, [p[0], y0, p[2]], N, 0, 0); push(m, [q[0], y0, q[2]], N, 0, 1); push(m, [p[0], y1, p[2]], N, 1, 0); push(m, [q[0], y1, q[2]], N, 1, 1); m.i.push(k, k + 1, k + 3, k, k + 3, k + 2);
  }
  if (inner) {
    const b = m.v.length / 8;
    for (let i = 0; i <= n; ++i) {
      const a = i / n * TAU;
      /** @type {TableVec3} */
      const N = [-Math.cos(a), 0, -Math.sin(a)];
      push(m, at_(inner, a, y0), N, 0, i / n); push(m, at_(inner, a, y1), N, 1, i / n);
    }
    for (let i = 0; i < n; ++i) { const k = b + i * 2; m.i.push(k, k + 1, k + 3, k, k + 3, k + 2); }
  }
  return m;
}
const TEETH = 4; // to a step: every gear on the table has them as close, so any two go together
/** what a machine stands on: a foot, a spindle for its gear with a pulley for a belt at `belt`, and from there a post, r thick, up to `top` */
const tower = (/** @type {number} */ r, /** @type {number} */ top, belt = 13) => lathe([[0.001, 0.05], [3.4, 0], [3.4, 0.7], [2.6, 1.3], [1.2, 2], [0.8, 3], [0.8, belt - 1.7], [1.75, belt - 1.5], [1.5, belt - 1.2], [1.5, belt + 1.2], [1.75, belt + 1.5], [r, belt + 2.2], [r, top - 0.3], [r * 0.8, top], [0.001, top]], 32);
/** a toothed wheel of so many steps, r its middle line: a rim with teeth, spokes, a hub @param {number} steps @param {number} r @param {number} y0 @param {number} y1 @param {number} [spokes] @param {boolean} [compact] @returns {RoomMeshData} */
function gear(steps, r, y0, y1, spokes = 5, compact = false) {
  const n = steps * TEETH, deep = 0.27, tooth = (/** @type {number} */ a) => { const f = ((a / TAU * n) % 1 + 1) % 1, d = Math.min(f, 1 - f); return r + deep * (d < 0.15 ? 1 : d > 0.36 ? -1 : 1 - (d - 0.15) / 0.105); };
  /** @type {Array<[RoomMeshData, TableMat4?]>} */
  const list = [[plate(compact ? a => tooth(a + TAU / (8 * n)) : tooth, r > 4.4 ? r - 1.5 : 0, y0, y1, n * (compact ? 4 : 8))]];
  if (r > 4.4) { list.push([lathe([[0.7, y0], [1.7, y0], [1.7, y1 + 0.15], [0.7, y1 + 0.15]], 32)]); for (let i = 0; i < spokes; ++i) list.push([box(r - 2.4, (y1 - y0) * 0.8, 0.9, 0.08), mul(turn((i + 0.5) / spokes * TAU), at((r - 2.4) / 2 + 1.3, (y0 + y1) / 2, 0))]); }
  return join(...list);
}
/** @type {StandShapeKit} */
const K = { fracture, torn, plate, tower, gear, TEETH, TAU, lathe, box, tube, sheet, join, at, turn, tip, roll, size, mul };
const REAL = root.S88TableMaterials;
/** @type {Record<string, number>} */
const MATERIAL = { steel: 1, dark: 3, lamp: 6, flat: 8, marble: 9, lacquer: 21, ...root.S88TapeMaterials.NUMBER, ...REAL.NUMBER }; // (the real ones: ui/table/materials.json)
// a few colours, so that all of it is one room's furniture. Orange is not among them: it means sound
/** @type {Record<string, TableRgb>} */
const COLOUR = { white: [1, 1, 1], cream: [0.78, 0.71, 0.56], teal: [0.022, 0.145, 0.15], red: [0.30, 0.022, 0.014], green: [0.07, 0.19, 0.12], blue: [0.07, 0.13, 0.26], black: [0.03, 0.03, 0.034], grey: [0.21, 0.22, 0.23],
  brass: [0.83, 0.60, 0.26], copper: [0.80, 0.42, 0.26], steel: [0.60, 0.61, 0.64], walnut: [0.20, 0.10, 0.055], beech: [0.55, 0.36, 0.20], paper: [0.80, 0.77, 0.69], sound: [1, 0.55, 0.18] };

// A player keeps its display rows between notes. P.part's ordinary
// translate, turn, tip, roll, scale order, written into an existing matrix.
/** @param {TableMat4} m @param {TableMat4} parent @param {StandTransformOpts} o */
function playerMatrix(m, parent, o) {
  const x = o.x || 0, y = o.y || 0, z = o.z || 0;
  const a = Math.cos(o.turn || 0), b = Math.sin(o.turn || 0);
  const c = Math.cos(o.tip || 0), d = Math.sin(o.tip || 0);
  const e = Math.cos(o.roll || 0), f = Math.sin(o.roll || 0);
  const s = o.size ?? 1, u = Array.isArray(s) ? (s[0] ?? 1) : s, v = Array.isArray(s) ? (s[1] ?? u) : s, w = Array.isArray(s) ? (s[2] ?? u) : s;
  for (let i = 0; i < 3; ++i) {
    const X = parent[i] ?? 0, Y = parent[i + 4] ?? 0, Z = parent[i + 8] ?? 0;
    const across = a * X + b * Z, near = a * Z - b * X, high = c * Y - d * across;
    m[i] = u * (c * across + d * Y);
    m[i + 4] = v * (e * high + f * near);
    m[i + 8] = w * (e * near - f * high);
    m[i + 12] = x * X + y * Y + z * Z + (parent[i + 12] ?? 0);
  }
}
// A hinge moves around a single axis. Round each operation as in
// mul(parent, at(...)), then the rotation, then the scale, without
// constructing intermediate matrices for the moving keys.
/** @param {TableMat4} m @param {TableMat4} parent @param {StandTransformOpts} o */
function jointMatrix(m, parent, o) {
  if ((o.tip && (o.turn || o.roll)) || (o.turn && o.roll)) throw new Error('A joint rotates about one axis');
  const f = Math.fround, x = f(o.x || 0), y = f(o.y || 0), z = f(o.z || 0);
  m.set(parent);
  for (let i = 0; i < 3; i++) m[i+12] = (parent[i] ?? 0)*x + (parent[i+4] ?? 0)*y +
    (parent[i+8] ?? 0)*z + (parent[i+12] ?? 0);
  const angle = o.tip || o.turn || o.roll;
  if (angle) {
    const a = o.roll ? 4 : 0, b = o.tip ? 4 : 8;
    const c = f(Math.cos(angle)), s = f(Math.sin(angle));
    for (let i = 0; i < 3; i++) {
      const u = parent[a+i] ?? 0, v = parent[b+i] ?? 0;
      m[a+i] = c*u + s*v;
      m[b+i] = c*v - s*u;
    }
  }
  const size = o.size;
  if (size != null) for (let k = 0; k < 3; k++) {
    const scale = f(typeof size === 'number' ? size : size[k] ?? 1);
    for (let i = 4*k; i < 4*k+3; i++) m[i] = (m[i] ?? 0)*scale;
  }
}
/** @typedef {RoomDrawRow & { fixed?: boolean, spare?: TableMat4, batch?: unknown }} PlayerDrawRow */
/** @param {Record<string, RoomMeshHandle | null>} meshes @param {number} slot */
function playerPen(meshes, slot) {
  /** @type {StandPartOwner} */
  const owner = { kind: 'room-player', one: slot, id: slot };
  /** @type {TableMat4[]} */
  const local = [];
  /** @type {PlayerDrawRow[]} */
  const world = [];
  /** @type {TableMat4[]} */
  const stack = [at()];
  let depth = 0, used = 0, layout = false;
  /** @type {TableMat4 | null} */
  let base = null;
  return {
    meshes,
    begin() { used = 0; base = null; layout = false; },
    /** @param {Pick<StandTransformOpts, 'x' | 'y' | 'z' | 'turn' | 'tip' | 'roll'>} o @param {() => void} fn */
    in(o, fn) {
      const parent = stack[depth] || at();
      const next = stack[depth + 1] ||= at();
      playerMatrix(next, parent, o);
      ++depth; fn(); --depth;
    },
    /** @param {string} name @param {string} material @param {string | TableRgb | null} [colour] @param {StandTransformOpts} [o] */
    part(name, material, colour, o = {}) {
      const i = used++, mesh = meshes[name];
      if (!mesh) return;
      let row = world[i];
      if (!row) {
        local[i] = at();
        /** @type {PlayerDrawRow} */
        const fresh = [mesh, at(), 0, COLOUR.white || [1, 1, 1], 0, null, owner];
        fresh.fixed = true;
        fresh.spare = at();
        row = world[i] = fresh;
      }
      // Inserting or removing a short link changes the instance numbers
      // of subsequent meshes in TapeBatch.
      if (row[0] !== mesh) layout = true;
      row[0] = mesh;
      row[2] = MATERIAL[material] ?? 21;
      row[3] = (Array.isArray(colour) ? colour : colour ? COLOUR[colour] : undefined) || REAL.COLOUR[material] || COLOUR.white || [1, 1, 1];
      const loc = local[i];
      const cur = stack[depth];
      if (loc && cur) playerMatrix(loc, cur, o);
    },
    /** @param {RoomDrawRow[]} list @param {TableMat4} pose */
    submit(list, pose) {
      if (layout) {
        for (let i = 0; i < world.length; ++i) {
          const wRow = world[i];
          if (wRow) wRow.batch = null;
        }
        layout = false;
      }
      let moved = !base;
      for (let j = 0; !moved && j < 16; ++j) moved = pose[j] !== base?.[j];
      base = pose;
      for (let i = 0; i < used; ++i) {
        const out = world[i];
        if (!out) continue;
        if (moved) {
          // TapeBatch checks matrix identity, including on camera rebase.
          const p = local[i], m = out.spare;
          if (p && m) {
            out.spare = out[1]; out[1] = m;
            for (let j = 0; j < 16; j += 4) for (let l = 0; l < 3; ++l)
              m[j + l] = (pose[l] ?? 0) * (p[j] ?? 0) + (pose[4 + l] ?? 0) * (p[j + 1] ?? 0) + (pose[8 + l] ?? 0) * (p[j + 2] ?? 0) + (j === 12 ? (pose[12 + l] ?? 0) : 0);
          }
        }
        list.push(out);
      }
    }
  };
}

// ---------------------------------------------------------------- the things of one table, for one picture
/** @type {TableLookSpec} */
const PLAIN = { shapes: k => ({ body: k.lathe([[0.001, 0], [5, 0], [5, 8], [4.6, 8.4], [0.001, 8.4]].reverse().map(([a, b]) => /** @type {TableVec2} */ ([a, b])), 40) }), draw: P => P.part('body', 'wood', 'walnut') };
/** T: S88Tabletop. room: S88TapeRoom.make's @param {TapeRoomInstance} room @param {S88TabletopApi} T @param {(t: TableThing) => TableRackUnit[]} [units] @returns {S88TableStandInstance} */
function make(room, T, units = () => []) {
  /** @type {Record<string, Record<string, RoomMeshHandle | null>>} */
  const made = {};
  /** @type {Record<string, TableLookSpec>} */
  const madeLook = {};
  /** @type {Map<string, { key: string, at: TableVec2, pts: TableVec3[], mesh: RoomMeshHandle, seen: number, string?: number, cable?: number }>} */
  const cords = new Map();
  /** @type {Record<number, { v: number[], phase: Record<string, number>, kind?: string, keep?: Record<string, unknown>, drawn?: number, stamp?: number, stamps?: Record<string, number>, heard?: Record<string, number | null> }>} */
  const eases = {};
  const round = lathe(Array.from({ length: 21 }, (_, i) => { const a = -Math.PI / 2 + Math.PI * i / 20; return /** @type {TableVec2} */ ([Math.max(0.0005, Math.cos(a)), Math.sin(a)]); }), 32);
  let waits = false, pinned = '', seen = -1, secs = 0, still = false, chosenString = -1, assembleAt = -1;
  /** @type {TableState | null} */
  let kept = null;
  /** @type {TableState | null} */
  let state = null;
  /** @type {TableHandGrip | null} */
  let grip = null;
  /** @type {TableBody[]} */
  let list_ = [];
  /** @type {TableStatus | null} */
  let now = null;
  /** @type {number | null} */
  let heard = null;
  /** @type {{ from: number, end: number, to: TableVec3 } | null} */
  let draft = null;
  /** @type {{ slot: number, dial: string } | null} */
  let taken = null;
  /** @type {((slot: number) => number) | null} */
  let liftFn = null;
  /** @type {Set<number>} */
  const userTouched = new Set();
  /** @type {Map<number, Set<number>>} */
  const liveNoteMap = new Map();
  /** @type {Record<string, RoomMeshHandle | null> | null} */
  let robotMeshes = null;
  const robotCtx = {
    userTouching: (/** @type {number} */ sl) => userTouched.has(sl),
    liveNotes: (/** @type {number} */ sl) => liveNoteMap.get(sl) || null,
  };
  /** @type {Set<() => void>} */
  const loadListeners = new Set();
  /** @type {Map<string, { look: TableLookSpec, pts: TableVec3[] | null }>} */
  const miniBoundsCache = new Map();
  const notifyLoad = () => { waits = true; miniBoundsCache.clear(); for (const fn of loadListeners) fn(); };
  const onLookRegistered = (/** @type {string} */ name) => {
    delete made[name];
    delete madeLook[name];
    notifyLoad();
  };
  lookHooks.add(onLookRegistered);
  const ASSEMBLE_DUR = 0.5;
  /** @type {StandPartOwner} */
  const FLOWN = { kind: 'thrown', one: 0, id: -1 };
  const Throw = root.S88TableThrow;
  /** @type {StandPartOwner} */
  const CORDS = { kind: 'cords', one: 0, id: -1 };
  /** @type {StandPartOwner} */
  const LOOSE = { kind: 'loose', one: 0, id: -1 };
  /** @type {Set<string>} */
  const coming = new Set();
  const lookOf = (/** @type {string} */ kind) => LOOKS[kind] || PLAIN;
  /** @param {string} kind @returns {Record<string, RoomMeshHandle | null>} */
  const meshes = kind => {
    const l = lookOf(kind);
    const existing = made[kind];
    if (existing && madeLook[kind] === l) return existing;
    madeLook[kind] = l;
    // All three voice bodies use exactly the same immutable kit.
    if (l.batch === 'figures') for (const id of Object.keys(made)) {
      const shared = made[id];
      if (shared && madeLook[id]?.shapes === l.shapes) return (made[kind] = shared);
    }
    return (made[kind] = Object.fromEntries(Object.entries(l.shapes(K)).map(([n, s]) => [n, room.mesh(s)])));
  };
  /** a look's own file of shapes, fetched when the thing is first drawn, and given to it whole (look.take). null: it did not come @param {string} kind @param {TableLookSpec} l */
  const bring = (kind, l) => { waits = true; if (l.asked || !l.model) return; l.asked = true; root.fetch('table/things/' + kind + '/' + l.model).then(r => (r.ok ? r.arrayBuffer() : null)).catch(() => null).then(b => { l.take?.(b); notifyLoad(); }); };
  /** a part that only some need, made when it is first asked for: a wheel of so many teeth (look.more(K, name) gives its shape) @type {Map<string, { kind: string, slot: number, mesh: RoomMeshHandle, picture: RoomFilmHandle, stamp: string | number | null, none?: number }>} */
  const films = new Map();
  /** @type {Map<string, { kind: string, name: string, at: number }>} */
  const asked = new Map();
  /** @type {Map<string, { kind: string, name: string, at: number }>} */
  const transient = new Map();
  /** @param {string} kind @param {string} name @returns {RoomMeshHandle | null} */
  const lazy = (kind, name) => {
    const l = lookOf(kind), s = l.more && l.more(K, name);
    if (s === 'wait') { bring(kind, l); return null; }
    if (s) {
      const key = kind + ' ' + name, entry = { kind, name, at: seen };
      asked.set(key, entry);
      if (s.transient) transient.set(key, entry);
    }
    const bucket = made[kind] || (made[kind] = {});
    return (bucket[name] = s ? room.mesh(s) : null);
  };
  // Reclaim torn metal and exposed bracing immediately on mend. Keep ordinary
  // dial settings for a while, as a hand can go straight back to the same one.
  /** @param {Map<string, { kind: string, name: string, at: number }>} entries @param {number} age */
  const sweep = (entries, age) => {
    for (const [k, q] of entries) if (seen - q.at > age) {
      const bucket = made[q.kind];
      if (bucket) { bucket[q.name]?.drop(); delete bucket[q.name]; }
      asked.delete(k); transient.delete(k);
    }
  };
  const plain_ = () => ({
    ball: room.mesh(round),
    // Bevel the edges and leave the broken tenon exposed at the end.
    block: room.mesh(join([box(1, .96, 1, .035), at(0, -.02, 0)],
      [box(.72, .04, .55, .012), at(0, .48, 0)])),
    tube: room.mesh(lathe([[.001, -.5], [1, -.5], [1, .5], [.001, .5]], 24)),
    foot: room.mesh(lathe([[5.2, 0], [5.2, 0.5], [4.7, 0.9], [0.7, 1.2], [0.5, 1.6], [0.001, 1.6]], 40)),
    pole: room.mesh(lathe([[0.32, 0], [0.32, 1]], 14)),
    body: room.mesh(lathe([[0.001, -9.5], [0.7, -9.5], [0.95, -9.2], [1.15, -4], [1.15, 0], [0.001, 0]], 28)),
    head: room.mesh(lathe([[1.15, 0], [1.3, 0.3], [1.3, 2.2], [1.1, 2.9], [0.6, 3.35], [0.001, 3.45]], 28)),
    cloth: room.mesh(box(1, 0.2, 1, 0.09)),
  });
  const own = plain_();
  made['.'] = own;
  /** the picture's context was lost and has come back: all that was made in it is made again, as it is asked for */
  const again = () => { releaseDrawing(); if (G.video) root.S88Host?.pictures()?.release(room.gl); films.clear(); Object.assign(own, plain_()); waits = true; };
  room.renewed?.(again);
  /** the table as it stands this moment: as it is kept, but for what a hand is shoving (ui/table/hands.js) @returns {TableState | null} */
  const posed = () => {
    if (!kept) return null;
    const moving = kept.things.some(t => t.kind === 'piano' && (told(t.slot)?.[13] || told(t.slot)?.[14]));
    if (!moving && !grip) return kept;
    const things = moving ? kept.things.map(t => T.onCastors(t, now) || t) : kept.things;
    if (!grip) return { ...kept, things };
    const g = grip;
    const at_ = (/** @type {string} */ id) => { const p = g.pose(id); return p && { x: p.x, y: p.y, turn: Math.atan2(2 * (p.q[0] * p.q[2] - p.q[3] * p.q[1]), 1 - 2 * (p.q[1] ** 2 + p.q[2] ** 2)) * 180 / Math.PI, lean: p }; };
    return { ...T.sided(kept, { ...kept, things: things.map(t => ({ ...t, ...at_('g' + t.slot) })) }), mics: kept.mics.map((m, i) => { const p = at_('m' + i); return p ? Object.assign(/** @type {TableMic} */ ([p.x, p.y, m[2]]), { lean: p.lean }) : m; }) };
  };
  /** where something stands, as a frame: upright, or leaning as it was shoved @param {TableThing | TableMic} t @param {number} X @param {number} Z @param {number} lift @returns {TableMat4} */
  const frame = (t, X, Z, lift) => {
    const p = t.lean;
    if (!p) {
      const tx = Array.isArray(t) ? t[0] : t.x, ty = Array.isArray(t) ? t[1] : t.y, tTurn = Array.isArray(t) ? 0 : t.turn;
      return mul(at(tx - X, lift, ty - Z), tTurn ? turn(tTurn * Math.PI / 180) : at());
    }
    const [x, y, z, w] = p.q; return new Float32Array([1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y), 0, 2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x), 0, 2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y), 0, p.x - X, lift + p.z, p.y - Z, 1]);
  };
  /** @type {TableBody[] | null} */
  let obsCacheBodies = null;
  /** @type {RoomSafeObstacle[] | null} */
  let obsCacheList = null;
  /** @type {RoomSafeObstacle[]} */
  const obsScratch = [];
  /** what stands there as solids (ui/table/solid.js), made again when anything has moved @returns {TableBody[]} */
  const bodies = () => {
    if (!state) return [];
    const key = state.things.map(t => [t.slot, t.kind, t.x.toFixed(2), t.y.toFixed(2), t.turn.toFixed(1), t.box, t.horn]).join() + state.mics.map(m => m.map(v => v.toFixed(2))).join(); if (key === pinned) return list_;
    pinned = key; list_ = T.bodies(state); return list_;
  };
  /** where things are: slot -> { x, y, turn } */
  const thing = (/** @type {number} */ slot) => state?.things.find(t => t.slot === slot);
  const kindOf = (/** @type {TableThing} */ t) => T.kind(t.kind);
  /** how it is seen near: page.json's `near`, or by its look, if not all of its kind are as large */
  const nearOf = (/** @type {TableThing} */ t) => { const l = lookOf(t.kind); return l.near ? l.near(t, room) : kindOf(t).near; };
  const carried = (/** @type {number} */ slot) => now?.bodies?.find(b => b[1] === slot && (b[2] ?? 0) <= -2);
  // A single clock for the frame, its player and boards already loose.
  /** @param {number[]} row @returns {TableVec3} */
  const location = row => {
    const [, , , x = 0, y = 0, z = 0, , , , , vx = 0, vy = 0, vz = 0, r = 0] = row;
    // A wreck's position is its form origin, not the centre whose
    // velocity we have. Even a supported board used to fall 1.77 cm
    // between reports and jump back at every refresh.
    if ((row[14] ?? -1) >= 0) return [x, z, y];
    const dt = clamp(secs - (heard ?? secs), 0, .06);
    const h = z + vz * dt - (vx || vy || vz ? 490.5 * dt * dt : 0);
    return [x + vx * dt, row[2] === -2 ? h : Math.max(Math.min(z, r), h), y + vy * dt];
  };
  const waiting = (/** @type {number} */ slot) => !!state?.flings?.some(q => q[1] === 100 + slot && q[2] != null);
  const standing = (/** @type {number} */ slot) => !waiting(slot) && !carried(slot);
  /** a place on a thing as a place in the room: [x, height, y] @param {TableThing} t @param {readonly number[]} p @returns {TableVec3} */
  const out = (t, p) => { const a = t.turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), p0 = p[0] ?? 0, p1 = p[1] ?? 0, p2 = p[2] ?? 0; return [t.x + p0 * c - p2 * s, p1, t.y + p0 * s + p2 * c]; };
  /** and the other way about @param {TableThing} t @param {TableVec3} p @returns {TableVec3} */
  const within = (t, p) => { const a = t.turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), x = p[0] - t.x, y = p[2] - t.y; return [x * c + y * s, p[1], y * c - x * s]; };
  /** @param {TableThing} t @param {'in' | 'out'} side @param {number} i @returns {TableVec3} */
  const end = (t, side, i) => { const k = kindOf(t), e = (lookOf(t.kind).ends || {})[side], w = k.size[0] * 0.42, p = e?.[i]; return p ? [p[0] ?? 0, p[1] ?? 0, p[2] ?? 0] : [side === 'in' ? -w : w, 2.4, (i || 0) * 3]; };
  /** @param {number} slot @param {'in' | 'out'} side @param {number} i @returns {TableVec3 | null} */
  const endAt = (slot, side, i) => { const t = thing(slot); return t ? out(t, end(t, side, i)) : null; };
  /** @param {TableThing} t @returns {readonly [number, number, number, number]} */
  const wheel = t => (lookOf(t.kind).ends || {}).wheel || [0, 3, 0, 3];

  // ---- strings: out of the end, down to the wood, along it, and up into the other
  /** @param {TableVec3} a @param {TableVec3} b @param {TableVec2} ca @param {TableVec2 | null} cb @returns {TableVec3[]} */
  const cordLine = (a, b, ca, cb) => {
    const away = (/** @type {TableVec3} */ p, /** @type {TableVec2} */ c) => { const x = p[0] - c[0], z = p[2] - c[1], l = Math.hypot(x, z) || 1; return /** @type {TableVec2} */ ([x / l, z / l]); };
    const d = Math.hypot(a[0] - b[0], a[2] - b[2]), k = clamp(d * 0.42, 3, 34), u = away(a, ca), v = cb ? away(b, cb) : /** @type {TableVec2} */ ([0, 0]);
    const p1 = [a[0] + u[0] * k, a[2] + u[1] * k], p2 = [b[0] + v[0] * k, b[2] + v[1] * k], n = clamp(Math.round(d / 3), 18, 60), low = 0.42;
    /** @type {TableVec3[]} */
    const pts = [];
    for (let i = 0; i <= n; ++i) {
      const t = i / n, q = 1 - t, f0 = q * q * q, f1 = 3 * q * q * t, f2 = 3 * q * t * t, f3 = t * t * t, down = (/** @type {number} */ h) => clamp((t * d) / Math.max(3, h * 1.5), 0, 1), up = (/** @type {number} */ h) => clamp((q * d) / Math.max(3, h * 1.5), 0, 1), soft = (/** @type {number} */ e) => 1 - e * e * (3 - 2 * e);
      pts.push([a[0] * f0 + (p1[0] ?? 0) * f1 + (p2[0] ?? 0) * f2 + b[0] * f3, Math.max(low, a[1] * soft(down(a[1])), b[1] * soft(up(b[1]))), a[2] * f0 + (p1[1] ?? 0) * f1 + (p2[1] ?? 0) * f2 + b[2] * f3]);
    }
    return pts;
  };
  /** @type {Map<string, { key: string, all: TableBody[], pts: TableVec3[] }>} */
  const laid = new Map();
  /** the same, laid round what stands between: worked out when an end or a thing has moved @param {string} id @param {string} from @param {string} to @param {TableVec3} a @param {TableVec3} b @param {TableVec2} ca @param {TableVec2} cb @returns {TableVec3[]} */
  const laidLine = (id, from, to, a, b, ca, cb) => {
    const key = [a, b, ca, cb].flat().map(v => (v ?? 0).toFixed(1)).join(), was = laid.get(id); const all = bodies(); if (was && was.key === key && was.all === all) return was.pts;
    const pts = Solid.round(cordLine(a, b, ca, cb), all.filter(q => q.id !== from && q.id !== to), 0.5); laid.set(id, { key, all, pts }); return pts;
  };
  /** a belt: round both wheels, lying flat @param {TableVec3} a @param {number} ra @param {TableVec3} b @param {number} rb @returns {TableVec3[]} */
  const beltLine = (a, ra, b, rb) => {
    const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, g = Math.atan2(dz, dx), off = Math.acos(clamp((ra - rb) / l, -1, 1));
    /** @type {TableVec3[]} */
    const pts = [];
    for (let i = 0; i <= 14; ++i) { const e = g + off + (TAU - 2 * off) * i / 14; pts.push([a[0] + Math.cos(e) * ra, a[1], a[2] + Math.sin(e) * ra]); }
    for (let i = 0; i <= 14; ++i) { const e = g - off + 2 * off * i / 14; pts.push([b[0] + Math.cos(e) * rb, b[1], b[2] + Math.sin(e) * rb]); }
    if (pts[0]) pts.push([pts[0][0], pts[0][1], pts[0][2]]);
    return pts;
  };
  /** @type {unknown} */
  let patch = null;
  /** @param {string} id @param {TableVec3[]} pts @param {number} r */
  const cord = (id, pts, r) => {
    const o = pts[0] || /** @type {TableVec3} */ ([0, 0, 0]), key = pts.map(p => p.map(v => v.toFixed(1)).join()).join(';'); let c = cords.get(id);
    if (!c || c.key !== key) { if (c) c.mesh.drop(); c = { key, at: [o[0], o[2]], pts, mesh: room.mesh(tube(pts.map(p => /** @type {TableVec3} */ ([p[0] - o[0], p[1], p[2] - o[2]])), r, 8)), seen }; cords.set(id, c); }
    c.seen = seen; return c;
  };

  // A later fracture only regroups the cells. Keep their meshes until the last use
  // of this form, including when it is visible only as debris outside the original view.
  // Frame members without a separate carved surface. These are the
  // same sections and material assignments used to make the free bodies.
  /** @param {TableSolidSpec} spec @param {string} material */
  const section = (spec, material) => {
    const type = spec[0], x = spec[1], z = spec[2], low = spec[3], a = spec[4];
    const b = type === 'sphere' ? a : spec[5];
    const c = type === 'box' ? spec[6] : type === 'capsule' ? (spec[6] ?? 0) : b;
    const angle = type === 'box' ? (spec[7] ?? 0) : 0;
    const lean = type === 'box' ? (spec[8] ?? 0) : 0;
    const sphere = type === 'sphere', cylinder = type === 'cylinder', bar = type === 'capsule';
    const pitch = lean * TAU / 360;
    const h = sphere || bar ? 2 * a : cylinder ? b : Math.abs(a * Math.sin(pitch)) + Math.abs(c * Math.cos(pitch));
    let M = mul(P.M, at(x, low + h / 2, z));
    M = mul(M, turn((bar ? c || 0 : angle) * TAU / 360));
    if (pitch || bar) M = mul(M, tip(bar ? TAU / 4 : pitch));
    const scale = sphere ? size(a) : cylinder || bar ? size(a, b, a) : size(a, c, b);
    P.list.push([sphere ? own.ball : cylinder || bar ? own.tube : own.block, mul(M, scale),
      MATERIAL[material] ?? MATERIAL.beech ?? 20, REAL.COLOUR[material] || COLOUR.white || [1, 1, 1], 0, null, P.own]);
  };
  /** @typedef {{ kind: 'wreck', pieces: UploadedWreckCell[], seen: number } | { kind: 'cut', pieces: Array<Array<{ name: string, role: string, shape: RoomMeshHandle, material: string, colour?: TableRgb | null, how?: number[] | null }>>, seen: number }} CutCacheEntry */
  /** @type {Map<string, CutCacheEntry>} */
  const cuts = new Map();
  const carved = { has: (/** @type {string} */ kind) => kind !== 'piano' }; // (a grand has cuts of its own)
  /** @param {TableThing} t @param {StandThingArg} g @param {number} [form] @param {number} [mask] */
  function wreck(t, g, form = -1, mask = 0) {
    const k = kindOf(t), kBodies = k.bodies || [];
    const lost = kBodies.map((_, i) => g.detached?.(i) ?? 0);
    const key = [t.slot, t.kind, g.bare, ...lost].join('/');
    let entry = cuts.get(key);
    if (!entry || entry.kind !== 'wreck') {
      /** @type {RawWreckCell[]} */
      const rawPieces = [];
      const cellFn = (/** @type {TableSolidSpec} */ solid, /** @type {number} */ formIdx, /** @type {number} */ bit) => rawPieces.push(Object.assign([], { solid, form: formIdx, bit }));
      if ((!g.bare || t.kind !== 'trombone') && k.shoe) cellFn(k.shoe[0], -1, 0);
      kBodies.forEach((bEntry, i) => {
        const name = bEntry[0];
        if (!name.startsWith('wreck') || (g.bare && t.kind === 'trombone' && name !== 'wreckbrass')) return;
        for (let j = 1; j < bEntry.length; ++j) {
          const q = bEntry[j];
          if (q && typeof q !== 'string') cellFn(q, i, 1 << (j - 1));
        }
      });
      // Draw only what the look still owns. The string instruments have
      // already cut out their soundboxes, the marimba its bars and pipes.
      const M = P.M, list = P.list;
      P.M = at();
      P.list = [];
      lookOf(t.kind).draw(P, { ...g, keep: {}, still: true });
      const rows = P.list;
      P.M = M;
      P.list = list;
      cutMembers(rows, rawPieces);
      /** @type {UploadedWreckCell[]} */
      const pieces = rawPieces.map(c => Object.assign(c.map(part => ({ shape: room.mesh(part.shape), finish: part.finish })), { solid: c.solid, form: c.form, bit: c.bit }));
      entry = { kind: 'wreck', pieces, seen };
      cuts.set(key, entry);
    }
    entry.seen = seen;
    for (const cell of entry.pieces) {
      if (form < 0 ? (lost[cell.form] ?? 0) & cell.bit : cell.form !== form || !(mask & cell.bit)) continue;
      for (const part of cell) P.list.push([part.shape, P.M, ...part.finish]);
    }
  }
  /** @param {string} form @param {number} mask @param {Partial<{ material: string, colour: TableRgb | null, how: number[] | null }>} [finish] */
  function cut(form, mask, finish) {
    const kind = P.own.kind, key = kind + '/' + form;
    let entry = cuts.get(key);
    if (!entry || entry.kind !== 'cut') {
      const l = lookOf(kind), body = T.kind(kind).bodies?.find(q => q[0] === form);
      if (!body || !l.surfaces) return;
      const source = (/** @type {string} */ name) => P.meshes[name] || lazy(kind, name);
      const surfaces = l.surfaces(form);
      if (!surfaces.every(s => source(s.name))) return; // case.bin still coming
      const rawPieces = fracture(body, surfaces, source);
      const pieces = rawPieces.map(cell => cell.map(part => ({ ...part, shape: room.mesh(part.shape) })));
      entry = { kind: 'cut', pieces, seen }; cuts.set(key, entry);
    }
    entry.seen = seen;
    entry.pieces.forEach((cell, i) => {
      if (!(mask >> i & 1)) return;
      for (const part of cell) {
        const merged = finish && part.role === 'face' ? { ...part, ...finish } : part;
        P.list.push([merged.shape, P.M, MATERIAL[merged.material] ?? 21, merged.colour || REAL.COLOUR[merged.material] || COLOUR.white || [1, 1, 1], 0, null, P.own, merged.how ?? null]);
      }
    });
  }
  // The origin can be far outside a loose board. Only correct contact near the
  // table. Use actual rotated vertices, including the bridge, scroll and castor.
  /** @type {WeakMap<RoomMeshHandle, { x: number, y: number, z: number, h: number }>} */
  const supports = new WeakMap();
  /** @param {number} start @param {BoardBox[]} boxes @param {TableMat4} M @param {number} floor */
  function seat(start, boxes, M, floor) {
    const m1 = M[1] ?? 0, m5 = M[5] ?? 1, m9 = M[9] ?? 0, m13 = M[13] ?? 0;
    let bottom = Infinity;
    for (const [x, y, z, w, h, d] of boxes) bottom = Math.min(bottom, m13 + m1 * x + m5 * y + m9 * z -
      (Math.abs(m1) * w + Math.abs(m5) * h + Math.abs(m9) * d) / 2);
    let low = Infinity;
    for (let i = start; i < P.list.length; ++i) {
      const row = P.list[i]; if (!row) continue;
      const [mesh, m] = row, { v } = mesh;
      const r1 = m[1] ?? 0, r5 = m[5] ?? 1, r9 = m[9] ?? 0, r13 = m[13] ?? 0;
      let q = supports.get(mesh);
      if (!q || q.x !== r1 || q.y !== r5 || q.z !== r9) {
        let h = Infinity;
        for (let j = 0; j < v.length; j += 8) {
          const y = r1 * (v[j] ?? 0) + r5 * (v[j + 1] ?? 0) + r9 * (v[j + 2] ?? 0);
          if (y < h) h = y;
        }
        q = { x: r1, y: r5, z: r9, h }; supports.set(mesh, q);
      }
      low = Math.min(low, r13 + q.h);
    }
    const near = bottom < floor + 4 ? (bottom - low) * clamp(1 - (bottom - floor) / 4, 0, 1) : 0;
    const dy = Math.max(floor - low, near);
    if (Number.isFinite(dy) && dy > 0) for (let i = start; i < P.list.length; ++i) {
      const row = P.list[i]; if (!row) continue;
      row[1] = row[1].slice(); row[1][13] = (row[1][13] ?? 0) + dy + .0001;
    }
  }

  // One scratch surface for all nameplates. The film retains the uploaded pixels until its name changes.
  /** @type {HTMLCanvasElement | undefined} */
  let labelCanvas;
  /** @param {string} name @returns {HTMLCanvasElement} */
  function lettering(name) {
    const canvas = labelCanvas ||= Object.assign(root.document.createElement('canvas'), { width: 1280, height: 224 });
    const pen = canvas.getContext('2d'), type = root.S88Type;
    if (!pen) return canvas;
    pen.fillStyle = '#ece5d6';
    pen.fillRect(0, 0, canvas.width, canvas.height);
    if (!name) return canvas;
    pen.save();
    pen.translate(640, 112);
    pen.strokeStyle = pen.fillStyle = '#17181a';
    if ([...name].every(c => c === ' ' || type.GLYPHS[c.toUpperCase()])) {
      const { d, w } = type.draw(name, { face: 'guide', size: 124, anchor: 'middle', pen: 17 });
      const fit = Math.min(1, 1170 / w);
      pen.scale(fit, Math.max(.55, fit));
      pen.translate(0, 62);
      pen.lineWidth = 17;
      pen.lineJoin = pen.lineCap = 'round';
      pen.stroke(new Path2D(d));
    } else {
      // Preserve accents and names outside the panel alphabet.
      pen.font = '700 152px "Avenir Next", Avenir, system-ui, sans-serif';
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      pen.fillText(name, 0, 8, 1170);
    }
    pen.restore();
    return canvas;
  }
  // ---- one thing
  /** @type {Set<string> | null} */
  let miniSkip = null;
  /** @typedef {RoomDrawRow & { joint?: boolean, revision?: number }} JointRow */
  /** @typedef {{row: JointRow, spare: TableMat4, parent: TableMat4, x:number, y:number, z:number, roll:number, tip:number, turn:number, entry:{at:number} | undefined}} Joint */
  // The display slot belongs to this table and graphics context. Pose
  // descriptors can outlive both, and the song itself can live on in Undo.
  /** @typedef {StandPartOwner & {joints?: WeakMap<StandTransformOpts, Joint>}} DrawSlot */
  /** @type {DrawSlot[]} */
  const slots = [];
  const pivot = at();
  /** @type {StandDrawPen & {own: DrawSlot}} */
  const P = { cut, list: [], room: null, spots: [], M: at(), meshes: {}, own: { kind: '', one: -1, id: -1 }, woke() { waits = true; notifyLoad(); }, // (what was on its way is there: one more picture)
    optic(kind, w, h, depth, ...settings) {
      const o = { kind, wake: P.woke, model: P.M, w, h, depth, settings, keep: gave[P.own.one]?.keep }; G.optics?.push(o); return o;
    },
    // A retained display list still counts as a use of its lettering.
    retain(kind, names) {
      for (const name of names) {
        const q = asked.get(kind + ' ' + name);
        if (!q) return false;
        q.at = seen;
      }
      return true;
    },
    // One reusable draw row per moving part and seat. The pose moves as
    // a whole. Its optional child has a fixed offset and size on that pose.
    joint(name, material, colour, pose, child) {
      if (P.own.one < 0 || (now?.bodies?.length && carried(P.own.one))) {
        if (child) P.in(pose, () => P.part(name, material, colour, child));
        else P.part(name, material, colour, pose);
        return;
      }
      const bank = P.own.joints ||= new WeakMap();
      const part = child || pose;
      let cached = bank.get(part);
      if (!cached || cached.row[0] !== P.meshes[name]) {
        let mesh = P.meshes[name];
        if (mesh === undefined) mesh = lazy(P.own.kind, name);
        if (!mesh) return;
        /** @type {JointRow} */
        const row = [mesh, at(), 0, [1,1,1], 0, null, P.own, null];
        row.joint = true;
        cached = { row, spare:at(), parent:at(), x:NaN, y:0, z:0, roll:0, tip:0, turn:0,
          entry:asked.get(P.own.kind + ' ' + name) };
        bank.set(part,cached);
      }
      if (cached.entry) cached.entry.at = seen;
      const { row } = cached;
      const x = pose.x || 0, y = pose.y || 0, z = pose.z || 0;
      const roll = pose.roll || 0, tip = pose.tip || 0, turn = pose.turn || 0;
      let moved = x !== cached.x || y !== cached.y || z !== cached.z ||
        roll !== cached.roll || tip !== cached.tip || turn !== cached.turn;
      for (let j=0; !moved && j<16; j++) moved = cached.parent[j] !== P.M[j];
      if (moved) {
        const matrix = cached.spare;
        if (child) {
          jointMatrix(pivot, P.M, pose);
          jointMatrix(matrix, pivot, child);
        } else jointMatrix(matrix, P.M, pose);
        cached.parent.set(P.M);
        cached.x = x; cached.y = y; cached.z = z;
        cached.roll = roll; cached.tip = tip; cached.turn = turn;
        row.revision = (row.revision || 0)+1;
        cached.spare = row[1]; row[1] = matrix;
      }
      row[2] = MATERIAL[material] ?? 21;
      row[3] = colour || REAL.COLOUR[material] || COLOUR.white || [1,1,1];
      row[6] = P.own;
      row[7] = part.how ?? null;
      P.list.push(row);
    },
    part(name, material, colour, o = {}) {
      if (miniSkip?.has(name)) return;
      let m = P.meshes[name]; if (m === undefined) m = lazy(P.own.kind, name); if (!m) return; const q = asked.size ? asked.get(P.own.kind + ' ' + name) : undefined; if (q) q.at = seen; let M = P.M; const s = o.size;
      if (o.x || o.y || o.z) M = mul(M, at(o.x || 0, o.y || 0, o.z || 0)); if (o.turn) M = mul(M, turn(o.turn)); if (o.tip) M = mul(M, tip(o.tip)); if (o.roll) M = mul(M, roll(o.roll));
      if (s != null) M = mul(M, Array.isArray(s) ? size(s[0], s[1], s[2]) : size(s));
      const rgb = Array.isArray(colour) ? colour : (colour ? COLOUR[colour] : undefined) || REAL.COLOUR[material] || COLOUR.white || /** @type {TableRgb} */ ([1, 1, 1]);
      P.list.push([m, M, MATERIAL[material] ?? 21, rgb, o.glow || 0, null, P.own, o.how ?? null]);
    },
    /** a picture on a part of its own (the look's shape of that name, made whole): film { canvas, stamp }, looked at again when the stamp is another */
    picture(name, film, o = {}) {
      const key = P.own.kind + ' ' + P.own.id + ' ' + name;
      let f = films.get(key);
      if (!f) {
        const maker = /** @type {((k: StandShapeKit) => RoomMeshData) | undefined} */ (LOOKS[P.own.kind]?.[name]);
        if (!maker) return;
        f = { kind: P.own.kind, slot: P.own.id, mesh: room.mesh(maker(K)), picture: room.film(), stamp: null };
        films.set(key, f);
      }
      if (film) f.none = 0;
      else if (f.slot >= 0 && (f.none = (f.none || 0) + 1) < 900) waits = true; /* (it is still coming; but not for ever) */ if (film?.pending) waits = true;
      if (film && film.stamp !== f.stamp && (film.canvas || film.label != null)) {
        f.picture.put(film.canvas || lettering(film.label ?? ''));
        f.stamp = film.stamp ?? null;
      }
      let M = mul(P.M, at(o.x || 0, o.y || 0, o.z || 0)); if (o.size) M = mul(M, size(o.size[0], o.size[1], o.size[2])); P.list.push([f.mesh, M, R.PICTURE, COLOUR.white || [1, 1, 1], film ? 1 : 0, film?.tex || f.picture.tex, P.own, film?.tex ? [1, 0, 0] : null]);
    },
    in(o, fn) { const was = P.M; let M = mul(was, at(o.x || 0, o.y || 0, o.z || 0)); if (o.turn) M = mul(M, turn(o.turn)); if (o.tip) M = mul(M, tip(o.tip)); if (o.roll) M = mul(M, roll(o.roll)); P.M = M; fn(); P.M = was; },
    light(x, y, z, r, colour, strength) { if (!(strength > 0.004)) return; const M = P.M, c = Array.isArray(colour) ? colour : COLOUR[colour] || COLOUR.sound || [1, 0.55, 0.18]; P.spots.push((M[0] ?? 1) * x + (M[4] ?? 0) * y + (M[8] ?? 0) * z + (M[12] ?? 0), (M[1] ?? 0) * x + (M[5] ?? 1) * y + (M[9] ?? 0) * z + (M[13] ?? 0), (M[2] ?? 0) * x + (M[6] ?? 0) * y + (M[10] ?? 1) * z + (M[14] ?? 0), r, c[0], c[1], c[2], strength); } };
  const told = (/** @type {number} */ slot) => (now && now.things && now.things[slot]) || null;
  /** what the engine says some twenty times a second, gone smoothly between @param {number} slot @param {number} dt */
  const ease = (slot, dt) => {
    const e = eases[slot] || (eases[slot] = { v: [], phase: {} }), n = told(slot); if (n) n.forEach((v, i) => { const was = e.v[i]; e.v[i] = was == null || Math.abs(v - was) > 40 && i > 2 ? v : was + (v - was) * Math.min(1, dt * (i ? 14 : v > was ? 24 : 8)); }); else if (e.v[0]) e.v[0] *= Math.exp(-dt * 6);
    return e;
  };
  // ---- wheels that turn each other: where the first of them is goes for all, so their teeth stay in each other's
  /** @type {TableState | null} */
  let trainsOf = null;
  /** @type {Record<number, TableTrain>} */
  let trainsIs = {};
  /** @type {Record<number, { at: number, stamp: number, heard: number | null }>} */
  const rolls = {};
  /** @type {TableTrain} */
  const NONE = { root: -1, ratio: 0, sign: 1, by: -1, jam: false, on: [0, 0] };
  const train = (/** @type {TableThing} */ t) => { if (state && trainsOf !== state) { trainsOf = state; trainsIs = T.trains(state); } return trainsIs[t.slot] || NONE; };
  const roll_ = (/** @type {number} */ slot, /** @type {number} */ dt) => {
    const e = rolls[slot] || (rolls[slot] = { at: 0, stamp: -1, heard: null }), n = told(slot); if (e.stamp === secs) return e.at; e.stamp = secs; if (!n) return e.at;
    e.at += (n[4] || 0) * dt; if (heard !== e.heard) { const d = (n[3] ?? 0) - e.at; e.at = Math.abs(d) > 1.5 ? (n[3] ?? 0) : e.at + d * 0.3; e.heard = heard; } return e.at;
  };
  /** how a wheel's teeth stand when its train is at nothing: in the gaps of the wheel that turns it. An angle on the table @param {TableThing} t @param {number} [i] @param {number} [deep] @returns {number} */
  const teeth = (t, i = 0, deep = 0) => {
    const q = train(t), b = q.by >= 0 && !q.belt && deep < 24 && q.on[0] === i ? thing(q.by) : null; if (!b) return 0; // (the other arbors of a set stand as they please)
    const ownRim = T.rims(t)[i], its = T.rims(b)[q.on[1]]; if (!ownRim || !its) return 0;
    const a = Math.atan2(ownRim.y - its.y, ownRim.x - its.x), u = (a - teeth(b, q.on[1], deep + 1)) * TEETH * T.steps(b) / TAU; return a + Math.PI - (0.5 - u) * TAU / (TEETH * T.steps(t));
  };
  /** @param {TableThing} t @param {number} dt @returns {StandRimState | null} */
  const rimOf = (t, dt) => { const k = kindOf(t); if (!k.gear) return null; const q = train(t), n = T.steps(t); return { at: q.root < 0 ? 0 : roll_(q.root, dt) * q.ratio, sign: q.sign, jam: q.jam, steps: n, r: T.rim(t), arm: T.arm(t), teeth: teeth(t) - t.turn * Math.PI / 180, arbors: k.gear.arbors.map((a, i) => ({ x: a[0], y: a[1], k: a[2], teeth: teeth(t, i) - t.turn * Math.PI / 180 })), pace: (told(q.root)?.[4] || 0) * q.ratio }; };
  /** the engine's own chance (World::dice): what is worn is drawn as worn @param {number} slot @param {number} n */
  const dice = (slot, n) => { let x = (Math.imul(state?.seed ?? 0, 7919) + Math.imul(slot, 104729) + n) >>> 0; x ^= x >>> 16; x = Math.imul(x, 0x7feb352d); x ^= x >>> 15; x = Math.imul(x, 0x846ca68b); x ^= x >>> 16; return ((x >>> 8) & 0xffffff) / 16777216; };
  /** @param {TableThing} t @param {number} dt @returns {StandThingArg} */
  const given = (t, dt) => {
    const flight = carried(t.slot);
    const centre = flight ? location(flight) : null;
    const rotation = flight ? lies(flight[6] ?? 0, flight[7] ?? 0, flight[8] ?? 0, flight[9] ?? 1) : null;
    /** @param {TableVec3} p @param {boolean} [vector] @returns {TableVec3} */
    const local = (p, vector = false) => {
      if (!flight || !centre || !rotation) return within(t, p);
      const d0 = vector ? p[0] : p[0] - centre[0], d1 = vector ? p[1] : p[1] - centre[1], d2 = vector ? p[2] : p[2] - centre[2];
      return [
        d0 * (rotation[0] ?? 1) + d1 * (rotation[1] ?? 0) + d2 * (rotation[2] ?? 0),
        d0 * (rotation[4] ?? 0) + d1 * (rotation[5] ?? 1) + d2 * (rotation[6] ?? 0),
        d0 * (rotation[8] ?? 0) + d1 * (rotation[9] ?? 0) + d2 * (rotation[10] ?? 1),
      ];
    };
    const e = ease(t.slot, dt), k = kindOf(t); if (e.kind !== t.kind) { e.kind = t.kind; e.keep = {}; } /* (what a thing remembers is not for the next one in its place) */ const n = told(t.slot) || [], tells = T.more(now, t.slot);
    const preview = t.kind === 'automaton' ? !n.length || !tells?.[0] : !n.length && !!t.worn?.length;
    const as = preview ? T.asWorn(t) : null, againDraw = e.drawn === secs; e.drawn = secs;
    return { posed: grip && t.kind === "camera" ? t : undefined, flight: !!flight, bare: flight?.[2] === -2 && (state?.flingVersion !== 1 || (state?.flings?.length ?? 0) > 48), v: id => { const d = T.dial(k, id); return d ? T.meant(d, T.value(t, id)) : 0; }, at: id => T.value(t, id), loud: clamp((e.v[0] || 0) * 1.6, 0, 1), wind: [e.v[1] || 0, e.v[2] || 0], told: as ? as.told : n.slice(3), eased: i => e.v[i + 3] || 0,
      goes(i, j) { const rate = e.v[j + 3] || 0, key = i + '.' + j; let p = e.phase[key] || 0; if (e.stamp !== secs || !e.stamps?.[key]) { p += rate * dt; if (n.length && heard !== e.heard?.[key]) { let d = (n[i + 3] ?? 0) - p; d -= Math.round(d); if (Math.abs(rate) < 6) p += d * 0.35; (e.heard ||= {})[key] = heard; } p -= Math.floor(p); e.phase[key] = p; (e.stamps ||= {})[key] = 1; e.stamp = secs; } return p; },
      /** a machine's stroke (machine::Works): 1 with its arm up, 0 as it lands; it takes `falls` seconds to come down */
      detached(form) {
        let mask = 0;
        for (const b of now?.bodies || []) if (b[1] === t.slot && b[2] === form && (b[14] ?? 0) > 0) mask |= (b[14] ?? 0);
        return mask;
      },
      body(i) { // its own i-th body, in its own frame: how far out, how high, how far aside, and how far its nose is up
        const row = now && now.bodies ? now.bodies.filter(b => b[1] === t.slot && (b[2] ?? -2) > -2 && !((b[14] ?? -1) >= 0))[i] : null; if (!row) return null; const [, , , x = 0, y = 0, z = 0, qx = 0, qy = 0, qz = 0, qw = 1, vx = 0, vy = 0, vz = 0] = row, s = clamp(secs - (heard ?? secs), 0, 0.03), a = t.turn * Math.PI / 180, c = Math.cos(a), d = Math.sin(a), dx = x + vx * s - t.x, dy = y + vy * s - t.y;
        if (flight) {
          const [lx, ly, lz] = local(location(row));
          const [la, lb, lc] = local([1 - 2 * (qy * qy + qz * qz), 2 * (qx * qz - qw * qy), 2 * (qx * qy + qw * qz)], true);
          return { x: lx, y: ly, z: lz, tip: Math.atan2(lb, Math.hypot(la, lc)), fast: Math.hypot(vx, vy, vz) };
        }
        return { x: dx * c + dy * d, y: z + vz * s, z: dy * c - dx * d, tip: Math.atan2(2 * (qx * qz - qw * qy), Math.hypot(1 - 2 * (qy * qy + qz * qz), 2 * (qx * qy + qw * qz))), fast: Math.hypot(vx, vy, vz) };
      },
      stroke(falls) {
        const q = /** @type {{ word?: number | null, left?: number }} */ (e.keep ||= {}), whole = n[6] || 0; if (q.word !== heard) { q.word = heard; q.left = n[5] ?? -1; } else q.left = Math.max(0, (q.left ?? -1) - (againDraw ? 0 : dt));
        if (!((n[5] ?? -1) >= 0)) return 1 - clamp(e.v[8] || 0, 0, 1); const f = Math.min(falls, whole * 0.4 || falls), l = q.left ?? 0; if (l < f) return 1 - ((f - l) / f) ** 2;
        const rest = Math.min(0.2, whole * 0.15), u = clamp((whole - l - rest) / Math.max(0.05, whole - f - rest), 0, 1); return whole > 0 ? u * u * (3 - 2 * u) : 1;
      },
      secs, still, chosen: state?.chosen === t.slot, taken: taken?.slot === t.slot ? taken.dial : '', rim: rimOf(t, dt), pins: t.pins || [], dice: n_ => dice(t.slot, n_),
      age: heard == null ? 0 : clamp(secs - heard, 0, .05), px: room.state.unit / Math.max(1, room.state.view.d), eye: local(room.eye()), slot: t.slot, wire: t.video?.wire, seq: t.seq, box: t.box, horn: t.horn, knob: t.knob, roll: t.roll || null, lies: t.lies || [], made: (part, one) => T.material(t, part, one), keep: e.keep ||= {}, dt: againDraw ? 0 : dt, more: i => (as ? as.more[i] : tells ? tells[i] : 0) || 0 };
  };
  const loud = (/** @type {number} */ slot) => clamp((eases[slot]?.v[0] || 0) * 1.6, 0, 1);
  /** @type {number[]} */
  let spots = [];
  let step = 0.016;
  /** @type {Record<number, StandThingArg>} */
  const gave = {};
  /** a wheel with something at its rim: the corners of all of it on the table @param {TableThing} t @param {TableVec3} z @returns {TableVec2[]} */
  const footprint = (t, z) => {
    const a = t.turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), far = z[0] / 2, r = T.rim(t), w = z[1] / 2;
    /** @type {TableVec2[]} */
    const corners4 = [[-r, -r], [-r, r], [far, -w * 0.9], [far, w * 0.9]];
    return corners4.map(([x, y]) => [t.x + x * c - y * s, t.y + x * s + y * c]);
  };
  /** @param {TableThing} t @returns {TableVec3[]} */
  const beyond = t => { const a = t.turn * Math.PI / 180, d = T.arm(t) + 8.2; return kindOf(t).gear?.rim.length ? [3, 7, 11].map(h => /** @type {TableVec3} */ ([t.x + Math.cos(a) * d, h, t.y + Math.sin(a) * d])) : []; };
  /** @param {TableThing[]} [things] */
  function dropFilms(things) {
    for (const [key, f] of films) {
      if (things && (f.slot < 0 || things.some(t => t.slot === f.slot && t.kind === f.kind))) continue;
      f.mesh.drop(); f.picture.end();
      films.delete(key);
    }
  }
  /** @param {TableThing[]} [next] */
  function releaseDrawing(next) {
    // Keep shared shapes while another seat still uses them.
    for (const slot of slots) if (slot?.joints && !next?.some(t => t.kind === slot.kind)) {
      for (const mesh of Object.values(made[slot.kind] || {})) mesh?.drop();
      delete made[slot.kind];
      for (const [key,q] of asked) if (q.kind === slot.kind) {
        asked.delete(key);
        transient.delete(key);
      }
    }
    slots.length = 0;
    P.list = [];
    P.meshes = {};
    P.own = { kind:'', one:-1, id:-1 };
    if (next) return;
    for (const k of Object.keys(made)) if (k !== '.') delete made[k];
    robotMeshes = null;
    cords.clear();
    asked.clear();
    transient.clear();
  }
  /** @type {TapeRoomGuest} */
  const G = {
    lost: releaseDrawing,
    end() {
      lookHooks.delete(onLookRegistered);
      loadListeners.clear();
      dropFilms();
      releaseDrawing();
    },
    crane: tall => state && root.S88RoomCamera?.frame(state,tall) || null,
    // Use standing dimensions so throws never pump the ceiling.
    headroom: () => Math.max(0, ...(state?.things || []).map(t => T.sizeOf(t)[2])),
    key: '', optics: null, enclosure: () => grip && state?.room ? { ...state.room, dragging: true } : state?.room,
    all: () => (!state ? [] : [...state.things.filter(t => !waiting(t.slot) || carried(t.slot)).map(t => {
      const k = kindOf(t), z = T.sizeOf(t), row = carried(t.slot), l = lookOf(t.kind);
      if (row) return { id: 'g' + t.slot, x: row[3] ?? 0, y: row[4] ?? 0, r: Math.max(...z) / 2,
        h: Math.max(0, row[5] ?? 0) + z[2], loud: loud(t.slot) };
      if(t.kind==='camera' && root.S88RoomCamera && state) {
        const camera=root.S88RoomCamera, table=state;
        // Most calls (including wall bounds) only need the foot.
        /** @type {ReturnType<S88RoomCameraApi['guest']> | undefined} */
        let pose;
        const current=()=>pose ||= camera.guest(table,t,room);
        return {id:'g'+t.slot,x:t.x,y:t.y,r:6, loud:loud(t.slot),
          get h(){return current().h;}, get hull(){return current().hull;},
          get picks(){return current().picks;}, get middle(){return current().middle;}};
      }
      /** @type {TableVec2[]} */
      const quad = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
      return { id: 'g' + t.slot, x: t.x, y: t.y, r: k.gear && !k.gear.arbors.length ? T.rim(t) + 1.2 : Math.max(z[0], z[1]) / 2, h: t.box || ['projector', 'cloth', 'screen'].includes(t.kind) ? z[2] : k.size[2], steep: l.steep || 0, front: !!l.front, sits: l.sits ? Math.atan2(-Math.cos(t.turn * Math.PI / 180), -Math.sin(t.turn * Math.PI / 180)) - (l.view?.[0] || 0) : null, down: l.view?.[1], hull: l.hull ? l.hull(id => T.value(t, id)).map(p => out(t, p)).map(p => [p[0], p[2], p[1]]) : null, more: k.gear ? beyond(t) : null, loud: loud(t.slot), pts: k.gear && k.gear.rim.length ? footprint(t, z) : l.sits ? quad.map(([x, y]) => out(t, [x * z[0] / 2, 0, y * z[1] / 2])).map(p => [p[0], p[2]]) : null }; }), ...state.mics.map((m, i) => ({ id: 'm' + i, x: m[0], y: m[1], r: 5, h: m[2] + 4, aside: true }))]),
    spots: (X, Z) => { void X; void Z; const s = spots; return s; },
    /** cached obstacle geometry for camera safety & soft occlusion (zero allocation when static) */
    obstacles() {
      if (!state) return [];
      const cur = posed();
      if (!cur) return [];
      const hasDynamic = Boolean(grip || (now?.bodies && now.bodies.length) || (now?.loose && now.loose.length));
      if (!hasDynamic && cur === state) {
        const all = bodies();
        if (obsCacheBodies === all && obsCacheList) return obsCacheList;
        /** @type {RoomSafeObstacle[]} */
        const fresh = [];
        for (let i = 0; i < all.length; ++i) {
          const b = all[i];
          if (!b) continue;
          if (b.id[0] === 'g') {
            const sl = +b.id.slice(1);
            if (waiting(sl)) continue;
            const t = cur.things.find(q => q.slot === sl);
            if (!t) continue;
            const z = T.sizeOf(t);
            fresh.push({
              id: b.id, who: sl, kind: t.kind, x: b.x, y: b.y,
              size: z, span: Math.max(z[0], z[1], z[2]),
              flats: Solid.flats(b), dynamic: false,
            });
          } else if (b.id[0] === 'm') {
            const k = +b.id.slice(1);
            const m = cur.mics[k];
            if (!m) continue;
            fresh.push({
              id: b.id, who: 100 + k, kind: 'mic', x: m[0], y: m[1],
              size: [20, 20, m[2] + 6], span: Math.max(20, m[2] + 6),
              flats: Solid.flats(b), dynamic: false,
            });
          }
        }
        obsCacheBodies = all;
        obsCacheList = fresh;
        return fresh;
      }
      const out = obsScratch;
      out.length = 0;
      const all = cur === state ? bodies() : T.bodies(cur);
      for (let i = 0; i < all.length; ++i) {
        const b = all[i];
        if (!b) continue;
        if (b.id[0] === 'g') {
          const sl = +b.id.slice(1);
          const row = carried(sl);
          if (!row && waiting(sl)) continue;
          const t = cur.things.find(q => q.slot === sl);
          if (!t) continue;
          const z = T.sizeOf(t);
          if (row) {
            const [px, pz, py] = location(row);
            const qx = row[6] ?? 0, qy = row[7] ?? 0, qz = row[8] ?? 0, qw = row[9] ?? 1;
            const rBound = Math.max(row[13] || 10, Math.hypot(z[0], z[1]) * 0.5);
            /** @type {TableFlat[]} */
            let flats;
            if (qx * qx + qz * qz < 0.02) {
              const yawDeg = Math.atan2(2 * (qy * qw), 1 - 2 * qy * qy) * 180 / Math.PI;
              flats = Solid.flats({ id: b.id, x: px, y: py, turn: yawDeg, solids: T.solidsOf(t) });
              for (let j = 0; j < flats.length; ++j) {
                const f = flats[j];
                if (!f) continue;
                f.lo = Math.max(0, f.lo + pz);
                f.hi = f.hi + pz;
              }
            } else {
              flats = [{ p: [[px, py]], r: rBound, lo: Math.max(0, pz - rBound), hi: pz + Math.max(z[2], rBound), x: px, y: py, far: rBound }];
            }
            out.push({
              id: b.id, who: sl, kind: t.kind, x: px, y: py,
              size: z, span: Math.max(z[0], z[1], z[2]),
              flats, dynamic: true,
            });
          } else {
            out.push({
              id: b.id, who: sl, kind: t.kind, x: b.x, y: b.y,
              size: z, span: Math.max(z[0], z[1], z[2]),
              flats: Solid.flats(b), dynamic: Boolean(grip && grip.pose?.(b.id)),
            });
          }
        } else if (b.id[0] === 'm') {
          const k = +b.id.slice(1);
          const m = cur.mics[k];
          if (!m) continue;
          out.push({
            id: b.id, who: 100 + k, kind: 'mic', x: m[0], y: m[1],
            size: [20, 20, m[2] + 6], span: Math.max(20, m[2] + 6),
            flats: Solid.flats(b), dynamic: Boolean(grip && grip.pose?.(b.id)),
          });
        }
      }
      // Dynamic flying / thrown bodies (from engine status; carried slots row[2] <= -2 are handled above)
      if (now?.bodies) {
        for (let i = 0; i < now.bodies.length; ++i) {
          const row = now.bodies[i];
          if (!row || (row[2] ?? -2) < -1) continue;
          const [px, pz, py] = location(row);
          const r = Math.max(6, row[13] || 10);
          const sl = row[1] ?? -1;
          out.push({
            id: sl >= 0 ? 'fly:' + sl + ':' + i : 'thrown:' + i,
            who: sl >= 0 ? sl : -1,
            kind: sl >= 0 ? (thing(sl)?.kind || 'body') : 'thrown',
            x: px, y: py, size: [r * 2, r * 2, r * 2], span: r * 2,
            flats: [{ p: [[px, py]], r, lo: Math.max(0, pz - r), hi: pz + r, x: px, y: py, far: r }],
            dynamic: true,
          });
        }
      }
      if (now?.loose) {
        for (let i = 0; i < now.loose.length; ++i) {
          const looseRow = now.loose[i];
          if (!looseRow) continue;
          const [, lx, ly, lz, lr] = looseRow;
          const r = Math.max(4, lr || 4);
          out.push({
            id: 'loose:' + i, who: -1, kind: 'loose', x: lx, y: ly,
            size: [r * 2, r * 2, r * 2], span: r * 2,
            flats: [{ p: [[lx, ly]], r, lo: Math.max(0, lz - r), hi: lz + r, x: lx, y: ly, far: r }],
            dynamic: true,
          });
        }
      }
      return out;
    },
    feet(X, Z) {
      if (!state) return { floor: [], near: [] };
      /** @type {number[][]} */
      const floor = [];
      /** @type {Set<TableFlat>} */
      const close = new Set();
      const all = bodies().filter(b => b.id[0] !== 'g' || standing(+b.id.slice(1))), whose = (/** @type {TableBody} */ b) => (b.id[0] === 'g' ? +b.id.slice(1) : 100 + +b.id.slice(1));
      /** @param {TableFlat} f @param {TableBody} b @param {number} [up] @returns {number[]} */
      const one = (f, b, up = 0) => { const p = f.p[0] || [0, 0], q = f.p[1], o = f.p[3], l = q ? Math.hypot(q[0] - p[0], q[1] - p[1]) : 0; return [f.x - X, f.y - Z, l && q ? (q[0] - p[0]) / l : 1, l && q ? (q[1] - p[1]) / l : 0, l / 2, o ? Math.hypot(o[0] - p[0], o[1] - p[1]) / 2 : 0, f.r, f.lo + up, f.hi + up, whose(b)]; };
      const lifts = (/** @type {TableBody} */ b) => { const t = b.id[0] === 'g' ? thing(+b.id.slice(1)) : null, l = t ? lookOf(t.kind).lift : undefined, g = t ? gave[t.slot] : undefined; return l && g ? Math.max(0, l(g)) : 0; };
      for (const b of all) {
        const t = b.id[0] === 'g' && thing(whose(b));
        if (t && ['singer','baritone','choristers'].includes(t.kind)) {
          // Two soft contact patches, centred on the walnut runners.
          const angle = t.turn * Math.PI / 180;
          for (const side of [-1,1]) {
            const at = out(t,[0,0,side*(t.kind === 'choristers' ? 61 : 19)]);
            floor.push([at[0]-X,at[2]-Z,Math.cos(angle),Math.sin(angle),10,0,5,4,10,t.slot]);
          }
          continue;
        }
        const up = lifts(b);
        for (const f of Solid.flats(b)) { const low = f.lo > 2.5 ? f.lo + up : f.lo; if (low < 16) {
          const foot = one({ ...f, lo: 0 }, b, Math.max(0, low));
          // Wide collision envelopes are not solid plinths. Keep contact
          // shadows for actual feet and let the light cast the body shadow.
          if ((foot[4] ?? 0) + (foot[6] ?? 0) < 18 && (foot[5] ?? 0) + (foot[6] ?? 0) < 18) floor.push(foot);
        } }
      }
      /** @type {Array<[number, TableFlat, TableBody, TableFlat, TableBody]>} */
      const pair = [];
      all.forEach((a, i) => all.slice(i + 1).forEach(b => { for (const f of Solid.flats(a)) for (const g of Solid.flats(b)) { if (Math.hypot(f.x - g.x, f.y - g.y) > f.far + g.far + 7) continue; const d = Solid.apart(f, g); if (d < 7) pair.push([d, f, a, g, b]); } }));
      /** @type {number[][]} */
      const near = [];
      for (const [, f, a, g, b] of pair.sort((x, y) => x[0] - y[0])) {
        /** @type {Array<[TableFlat, TableBody]>} */
        const both = [[f, a], [g, b]];
        for (const [e, o] of both) if (near.length < 8 && !close.has(e)) { close.add(e); near.push(one(e, o)); }
      }
      return { floor, near };
    },
    solids(X, Z, small) {
      /** @type {RoomDrawRow[]} */
      const list = [];
      if (G.optics) G.optics.length = 0; spots = []; waits = false; state = posed(); if (!state) return list; if (++seen % 120 === 0) sweep(asked, 240); P.list = list; P.spots = spots; P.room = room;
      const lift = state.cloth ? 0.16 : 0;
      if (state.cloth) {
        /** @type {[number, number, number, number]} */
        let b = [1e9, 1e9, -1e9, -1e9];
        for (const t of state.things) { const r = T.reach(kindOf(t), t) + 14; b = [Math.min(b[0], t.x - r), Math.min(b[1], t.y - r), Math.max(b[2], t.x + r), Math.max(b[3], t.y + r)]; }
        if (b[0] < b[2]) list.push([own.cloth, mul(at((b[0] + b[2]) / 2 - X, 0.1, (b[1] + b[3]) / 2 - Z), size(b[2] - b[0], 1, b[3] - b[1])), 23, [0.36, 0.42, 0.40], 0]);
      }
      const asmElapsed = assembleAt >= 0 && !still ? (secs - assembleAt) : ASSEMBLE_DUR;
      if (assembleAt >= 0 && asmElapsed >= ASSEMBLE_DUR) assembleAt = -1;
      const frameStart = root.performance ? root.performance.now() : 0;
      let builtThisFrame = 0;
      for (let ti = 0; ti < state.things.length; ++ti) {
        const t = state.things[ti]; if (!t) continue;
        const row = carried(t.slot);
        if (!row && waiting(t.slot)) continue;
        if (room.isHidden?.('g' + t.slot)) continue;
        const k = kindOf(t), g = given(t, step), z = T.sizeOf(t);
        if (!row && t.kind !== 'camera' && small(t.x, t.y, Math.max(...z) * 0.6, z[2] / 2)) continue;
        if (!LOOKS[t.kind] && root.S88RoomParts?.load) {
          waits = true;
          if (!coming.has(t.kind)) {
            coming.add(t.kind);
            root.S88RoomParts.load('table/things/' + t.kind + '/look.js')
              .catch(() => { LOOKS[t.kind] = PLAIN; });
          }
          continue;
        }
        // Progressive body meshing: spread heavy WebGL mesh builds across frames so a 24-track Room never stalls.
        if (!made[t.kind] && builtThisFrame > 0 && root.performance && root.performance.now() - frameStart > 10) {
          waits = true;
          continue;
        }
        const wasMade = !!made[t.kind];
        if (t.kind === 'rack') g.units = units(t);
        const up = liftFn ? liftFn(t.slot) : 0;
        let asmDrop = 0, asmSc = 1;
        if (assembleAt >= 0 && !still) {
          const delay = Math.min(0.18, ti * 0.03);
          const span = Math.max(0.18, ASSEMBLE_DUR - delay);
          const u = clamp((asmElapsed - delay) / span, 0, 1);
          const easeOut = 1 - Math.pow(1 - u, 3);
          asmDrop = -(1 - easeOut) * Math.min(28, Math.max(12, z[2] * 0.45));
          asmSc = 0.86 + 0.14 * easeOut;
        }
        P.meshes = meshes(t.kind); if (!wasMade && made[t.kind]) ++builtThisFrame;
        P.own = slots[t.slot] ||= { kind: t.kind, one: t.slot, id: t.slot };
        if (row) {
          const [x, h, y] = location(row);
          P.M = mul(at(x - X, lift + h, y - Z), lies(row[6] ?? 0, row[7] ?? 0, row[8] ?? 0, row[9] ?? 1));
          g.floor = at(-X, lift, -Z);
          g.world = ([u, v, w]) => [
            x + (P.M[0] ?? 1) * u + (P.M[4] ?? 0) * v + (P.M[8] ?? 0) * w,
            h + (P.M[1] ?? 0) * u + (P.M[5] ?? 1) * v + (P.M[9] ?? 0) * w,
            y + (P.M[2] ?? 0) * u + (P.M[6] ?? 0) * v + (P.M[10] ?? 1) * w,
          ];
        } else P.M = asmSc < 0.999 ? mul(frame(t, X, Z, lift + up + asmDrop), size(asmSc, asmSc, asmSc)) : frame(t, X, Z, lift + up + asmDrop);
        if (row && (row[10] || row[11] || row[12])) waits = true;
        gave[t.slot] = g;
        const start = list.length;
        if (k.shoe && k.bodies?.some(([name], i) => name.startsWith('wreck') && g.detached?.(i))) {
          if (carved.has(t.kind)) wreck(t, g);
          else section(k.shoe[0], k.shoe[1]);
        } else {
          const look = lookOf(t.kind);
          const robot = root.S88TableRobot;
          if (!row && look.play && robot?.prepare(t, g, look, state, root.S88?.status, robotCtx)) waits = true;
          if (look.batch) P.own.batch = look.batch;
          look.draw(P, g);
          if (look.moving?.(g)) waits = true;
          if (!row && root.S88TableRobot && root.S88TableRobot.wantsRobot(t, look, state)) {
            if (!robotMeshes) {
              robotMeshes = Object.fromEntries(Object.entries(root.S88TableRobot.shapes(K)).map(([n, s]) => [n, room.mesh(s)]));
            }
            const action = g.action;
            if (action) {
              if (action.pen?.meshes !== robotMeshes) action.pen = playerPen(robotMeshes, t.slot);
              const pen = action.pen;
              if (action.pose !== action.version) {
                pen.begin();
                robot.draw(pen, t, g, look, state, robotCtx);
                action.pose = action.version;
              }
              pen.submit(list, P.M);
            }
          }
        }
        if (root.S88RoomCables && !row) {
          P.meshes = own;
          root.S88RoomCables.draw(P, t, state, patch);
        }
        if (row) seat(start, [], P.M, lift);
      }
      if (state.thrown || Throw.flying()) { P.meshes = made.thrown || (made.thrown = Object.fromEntries(Object.entries(Throw.look.shapes(K)).map(([n, s]) => [n, room.mesh(s)]))); P.own = FLOWN; Throw.look.draw(P, { T, state, late: secs - (heard ?? secs), frame: M => mul(at(-X, lift, -Z), M) }); waits = waits || !!Throw.flying(); }
      const hot = (/** @type {number} */ l) => 0.015 + 0.85 * Math.pow(l, 0.8);
      root.S88RoomCables?.lines(state, out, patch, (i, pts, c, glow, kind) => {
        const lead = cord('lead' + i, pts, .48);
        lead.cable = i;
        list.push([lead.mesh, at(lead.at[0] - X, lift, lead.at[1] - Z), 22, c, glow, null, CORDS]);
        if (glow && i >= 0) {
          const pt = pts[Math.floor((secs * 5 % 1) * (pts.length - 1))];
          if (pt) list.push([own.ball, mul(at(pt[0] - X, pt[1] + lift, pt[2] - Z), size(.84)), 22, kind === 'note' ? [1, .23, .01] : c, 1, null, CORDS]);
        }
      }, laidLine);
      state.strings.forEach((q, i) => {
        if (!standing(q[0]) || !standing(q[2])) return;
        const a = thing(q[0]), b = thing(q[2]); if (!a || !b) return;
        let c;
        if (q[5]) { const wa = wheel(a), wb = wheel(b); c = cord('b' + q.slice(0, 4), beltLine(out(a, wa), wa[3], out(b, wb), wb[3]), 0.3); }
        else { const id = 's' + q.slice(0, 4), ea = endAt(q[0], 'out', q[1]), eb = endAt(q[2], 'in', q[3]); if (!ea || !eb) return; c = cord(id, laidLine(id, 'g' + q[0], 'g' + q[2], ea, eb, [a.x, a.y], [b.x, b.y]), 0.36); }
        c.string = i; list.push([c.mesh, at(c.at[0] - X, lift, c.at[1] - Z), q[5] ? 22 : 26, q[5] ? [0.05, 0.05, 0.05] : i === chosenString ? [0.5, 0.3, 0.12] : [0.10, 0.085, 0.075], q[5] ? 0 : hot(loud(q[0]) * q[4] / 100) * (0.25 + q[4] / 133) + (i === chosenString ? 0.25 : 0), null, CORDS]);
      });
      if (draft) { const a = thing(draft.from), ea = a ? endAt(draft.from, 'out', draft.end) : null; if (a && ea) { const c = cord('draft', cordLine(ea, draft.to, [a.x, a.y], null), 0.4); list.push([c.mesh, at(c.at[0] - X, lift, c.at[1] - Z), 26, [0.5, 0.3, 0.12], 0.7, null, CORDS]); } }
      /** @type {TableVec2} */
      const mid = state.things.length ? [state.things.reduce((s, t) => s + t.x, 0) / state.things.length, state.things.reduce((s, t) => s + t.y, 0) / state.things.length] : [0, 0];
      for (const i of state.mics.keys()) {
        if (room.isHidden?.('m' + i)) continue;
        const m = grip ? state.mics[i] : T.carried(state, i, now?.pos);
        if (!m) continue;
        const [x, y, z] = m;
        if (small(x, y, 12, z / 2)) continue; const a = Math.atan2(mid[1] - y, mid[0] - x), B = frame(m, X, Z, lift);
        /** @type {StandPartOwner} */
        const mine = { kind: 'mic', one: i, id: 100 + i };
        list.push([own.foot, B, 3, [0.05, 0.05, 0.055], 0, null, mine], [own.pole, mul(B, size(1, Math.max(1, z - 1), 1)), 1, COLOUR.white || [1, 1, 1], 0, null, mine]);
        const M = mul(mul(mul(B, at(0, z, 0)), turn(a)), tip(-Math.PI / 2 - 0.25)); // (it looks along the table, and down a little)
        list.push([own.body, M, 3, [0.05, 0.05, 0.055], 0, null, mine], [own.head, M, 24, COLOUR.steel || [0.6, 0.61, 0.64], 0, null, mine]);
      }
      if (now && now.loose) for (const [from, x, y, z, r, rolled] of now.loose) {
        if (small(x, y, r * 2, z)) continue; const t = thing(from), l = t ? lookOf(t.kind).loose : undefined; P.meshes = t ? { ...meshes(t.kind), ball: own.ball } : own; P.own = LOOSE; P.M = at(x - X, lift + z, y - Z);
        if (l) l(P, { r, rolled, x, y, z }); else P.part('ball', 'steel', 'white', { size: r, tip: rolled });
      }
      // what goes its own way, as the engine has it; until it says more, it goes on as it went, and falls
      if (now && now.bodies) for (const row of now.bodies) if ((row[1] ?? -1) >= 0 && (row[2] ?? -2) > -2) {
        const [, slot = 0, form = -1, , , , qx = 0, qy = 0, qz = 0, qw = 1, , , , r = 0, parts = -1] = row;
        const t = thing(slot), lSpec = t ? lookOf(t.kind) : null, l = lSpec ? (parts >= 0 ? lSpec.piece : lSpec.body) : undefined;
        const kBodies = t ? kindOf(t).bodies : undefined, formEntry = form >= 0 ? kBodies?.[form] : undefined;
        const member = t && parts >= 0 ? formEntry?.[0] : undefined;
        const isFrame = Boolean(member && member.startsWith('wreck'));
        if (!t || !lSpec || (!l && !isFrame) || (form >= 0 && !formEntry)) continue; /* (another thing stands there since the engine said so) */
        const [px, pz, py] = location(row);
        P.meshes = meshes(t.kind); P.own = { kind: t.kind, one: slot, id: slot }; P.M = mul(at(px - X, lift + pz, py - Z), lies(qx, qy, qz, qw));
        const start = list.length;
        const pieceBoards = formEntry && parts >= 0 ? boards(formEntry, parts) : undefined;
        /** @type {StandPieceBody} */
        const b = { form: formEntry ? formEntry[0] : '', r, ...(parts >= 0 ? { parts, ...(pieceBoards ? { boards: pieceBoards } : {}) } : {}) };
        if (isFrame && carved.has(t.kind) && !lSpec.members) {
          wreck(t, gave[slot] || given(t, step), form, parts);
          seat(start, [], P.M, lift);
          continue;
        }
        if (isFrame && !lSpec.members && formEntry && member) {
          const stock = kindOf(t), first = Number(member.slice(5));
          for (let i = 1; i < formEntry.length; ++i) {
            const q = formEntry[i];
            if (q && typeof q !== 'string' && (parts >> (i - 1) & 1)) section(q, member === 'wreckbrass' ? 'brass' : stock.finishes?.[first + i - 1] || 'maplePly');
          }
          if (lSpec.surfaces && b.boards) seat(start, b.boards, P.M, lift);
          continue;
        }
        if (l) l(P, b, gave[slot] || given(t, step));
        if (parts >= 0) seat(start, lSpec.surfaces ? [] : (b.boards || []), P.M, lift);
      }
      if (transient.size) sweep(transient, 0);
      for (const [key, entry] of cuts) if (entry.seen !== seen) {
        for (const cell of entry.pieces) for (const part of cell) part.shape.drop();
        cuts.delete(key);
      }
      for (const [k, c] of cords) if (c.seen !== seen) { c.mesh.drop(); cords.delete(k); }
      return list;
    },
  };
  /** @type {S88TableStandInstance} */
  const api = {
    /** the table as it is; what the engine says of it (M.status.tabletop, or null) and when */
    table(s) {
      if (kept !== s) {
        dropFilms(s?.things || []);
        releaseDrawing(s?.things || []);
      }
      if (s?.things.some(t => t.kind==='camera' || lookOf(t.kind).optical)) G.optics ||= [];
      else if (G.optics) { G.optics = null; root.S88RoomOptics.release(room.gl); }
      if (G.video && kept && kept !== s) for (const t of kept.things) {
        /** @type {Record<string, string>} */
        const prefixes = { projector: 'beam', screen: 'tv', glitch: 'desk' };
        const prefix = prefixes[t.kind];
        if (prefix && !s?.things.some(x => x.kind === t.kind && x.slot === t.slot)) root.S88Host?.pictures()?.release(room.gl, prefix + t.slot);
      }
      G.video = Boolean(s?.things.some(t => ['screen', 'glitch', 'projector'].includes(t.kind)));
      kept = s; state = posed(); G.key = s ? s.things.map(t => t.slot + t.kind +
        (t.kind==='camera' ? JSON.stringify([t.x,t.y,t.turn,t.set]) : '')).join() : '';
    },
    now(n, t, dt, calm) { if (n !== now) heard = t; now = n; step = dt; secs = t; still = calm; },
    /** what a hand has hold of, or null: things stand where it says until then */
    grip(g) { grip = g; pinned = ''; state = posed(); },
    draft(d) { draft = d; }, string(i) { chosenString = i; },
    /** a string near a point of the canvas: its number, or -1 */
    near(x, y, reach = 20) { let best = -1, d = reach; for (const c of cords.values()) { if (c.string == null) continue; for (const p of c.pts) { const [a, b, w] = room.at(p); if (w < 0.5) continue; const l = Math.hypot(a - x, b - y); if (l < d) { d = l; best = c.string; } } } return best; },
    /** the middle of string i, for its value to stand by */
    along(i) { for (const c of cords.values()) if (c.string === i) return c.pts[c.pts.length >> 1] ?? null; return null; },
    world: out, patch(p) { patch = p; },
    leadAt(xy, reach, touch = false) {
      const [x, y] = xy;
      /** @type {{ distance: number } | null | undefined} */
      let panel;
      /** @type {TableVec3 | undefined} */
      let eye;
      for (const c of cords.values()) if (c.cable != null && c.cable >= 0)
        for (const p of c.pts.slice(4, -4)) {
          const [a, b, w] = room.at(p);
          if (w <= .5 || Math.hypot(a - x, b - y) >= reach) continue;
          if (!eye) {
            panel = root.S88RoomHand.panelAt(state, api, room, xy, touch);
            if (!panel) return c.cable;
            eye = room.ray(x, y).from;
          }
          if (panel && Math.hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]) < panel.distance)
            return c.cable;
        }
      return -1;
    },
    endAt, loud,
    /** the holes of a wheel of pegs as they are now, turning or not: { n, r, sign, at: [[x, h, y]] by step, spot(step), a (the angle of its step 0) }, or null */
    holes(slot) {
      const t = thing(slot); if (!t || !kindOf(t).pins || !LOOKS[t.kind]?.ring) return null; const q = rimOf(t, 0); if (!q) return null; const k = kindOf(t), d = k.dials.find(o => o.id === 'GEAR'), l = lookOf(t.kind); if (!l.ring) return null; const [r, h] = l.ring(q.r);
      const atVal = l.drum != null ? (told(slot)?.[3 + l.drum] || 0) : q.at;
      const gearMult = d && l.gears ? (l.gears[t.set.GEAR == null ? Math.round(d.rest / 100 * 7) : Math.round(t.set.GEAR / 100 * 7)] ?? 1) : 1;
      const a = t.turn * Math.PI / 180 + q.sign * atVal * gearMult * TAU / q.steps;
      /** @param {number} step_ @param {number} [high] @returns {TableVec3} */
      const spot = (step_, high) => { const w = a - q.sign * step_ * TAU / q.steps, rad = l.radius && high != null ? l.radius(q.r, high) : r; return [t.x + Math.cos(w) * rad, h, t.y + Math.sin(w) * rad]; };
      const teethDial = k.dials.find(o => o.id === 'TEETH');
      const n = l.radius && teethDial ? T.meant(teethDial, t.set.TEETH ?? teethDial.rest) : 0;
      return { n: q.steps, tracks: Array.from({ length: n }, (_, i) => Math.round((i + 0.5) / n * 100)), r, h, sign: q.sign, a, x: t.x, y: t.y, spot, at: Array.from({ length: q.steps }, (_, i) => spot(i)), pace: q.pace };
    },
    /** what of a thing is under a point of the canvas, by its own look: look.touch(up, t, only, ray), where up(h) is the place on the thing h cm over the floor, [x, z], and ray is { from, dir } in local space */
    touch(slot, px, py, only) {
      const t = state && thing(slot), l = t && lookOf(t.kind), locate = only === 'face' ? l?.faceAt : l?.touch; if (!t || !l || !locate) return null; const a = t.turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
      const up = (/** @type {number} */ h) => { const f = room.floor(px, py, h); return f ? /** @type {TableVec2} */ ([(f[0] - t.x) * c + (f[1] - t.y) * s, (f[1] - t.y) * c - (f[0] - t.x) * s]) : null; };
      const whole = (/** @type {StandTouchHit | null} */ q) => { if (q && (q.x == null || q.z == null)) { const p = up(q.y ?? kindOf(t).size[2]); if (p) [q.x, q.z] = p; } return q; }; // (where on the thing, whoever's look did not say so)
      const ray = only === 'face' ? null : api.line(slot, px, py);
      return whole(locate.call(l, up, { slot: t.slot, roll: t.roll || null, lies: t.lies || [], at: id => T.value(t, id), px: room.state.unit / Math.max(1, room.state.view.d) }, only, ray));
    },
    /** a part of a thing close to, by its own look: look.close(what, at, wide), so wide a piece of it. Quickly there */
    close(slot, what, atArg, wide) {
      const t = state && thing(slot), l = t && lookOf(t.kind); if (!t || !l?.close) return; const q = l.close(what, atArg, wide), a = t.turn * Math.PI / 180;
      const b = a + (q.turn || 0); room.setFocus?.('g' + slot, room.state.locked); room.near(q.pts.map(p => out(t, p)).map(p => /** @type {TableVec3} */ ([p[0], p[2], p[1]])), Math.atan2(-Math.cos(b), -Math.sin(b)), q.pitch); // (turn: from which side one looks at it)
    },
    /** whether a thing has a near view: page.json's `near`, or its shared play map close-up */
    hasNear: slot => { const t = state && thing(slot); return !!(t && (t.kind==='camera' || nearOf(t) || lookOf(t.kind)?.close)); },
    /** whether a thing has controls to lock in to */
    canLock(slot) {
      const t = state && thing(slot);
      if (!t) return false;
      const k = kindOf(t);
      return Boolean(['desk', 'synth', 'stepseq', 'drumgrid', 'looper', 'glitch', 'screen'].includes(t.kind)
        || t.seq || k?.dials?.length > 0 || k?.near || nearOf(t));
    },
    /** A loudspeaker or a singer can be come near to, but has nothing to turn: no lock is offered over it. */
    offersLock(slot) {
      const t = state && thing(slot);
      return Boolean(t && this.canLock(slot) && !['speaker', 'singer', 'baritone', 'choristers', 'mic'].includes(t.kind));
    },
    /** Compute square-on locked framing + pan bounds for any controllable device, and frame it. */
    lockFrame(slot, panX = 0, panY = 0, slowly = false) {
      const t = state && thing(slot);
      if (!t) return null;
      const vw = Math.max(320, room.state.w || 1366), vh = room.state.h || 800;
      const phone = vw < 700;
      const k = kindOf(t), l = lookOf(t.kind);
      /** @type {TableVec3} */
      let at = [0, 80, 0];
      let totalW = 60, totalH = 60, viewW = 60, viewH = 60, lean = 0, down = 20, from = 0;

      if (t.kind === 'desk') {
        const pose = { y: 79, z: 0, roll: 0.15 };
        totalW = T.stands?.deskWidth?.(root.S88?.song) || 120;
        totalH = 68;
        lean = Math.PI / 2 - pose.roll;
        down = phone ? 62 : 70;
        // Square to the glass, tilted slightly off mirror glare. The lock
        // toolbar and strip have their own margins in tape-room.holding.
        if (panX >= totalW/2-74) {
          const field = totalW/2-56;
          viewH = 62.8;
          down = lean*180/Math.PI - (phone ? 0 : 6);
          at = [0, pose.y - Math.sin(pose.roll) * 2.0, Math.cos(pose.roll) * 2.0];
          if (phone) {
            panX = panX < field+18 ? field : field+36;
            viewW = 36;
            // Leave the lock strip and toolbar clear. At 8.6 px/cm even a
            // 5.2 cm key clears 44 px. Short screens can pan vertically.
            viewH = Math.min(viewH, Math.max(44, vh - 180) / 8.6);
          } else {
            // Wide windows frame Patch and the active module together, filling the width
            // right to the console cheek so studio floor does not take the right third.
            const usableW = Math.max(200, vw - 8);
            const usableH = Math.max(200, vh - 132);
            viewW = Math.min(totalW, Math.max(72, viewH * usableW / usableH));
            panX = Math.min(field + 18, Math.max(0, (totalW - viewW) * 0.5));
          }
        } else if (phone) {
          // ~3 strips at a time at >= 30 px/cm so all Mute/Solo/Pan/EQ/Fader targets are >= 44 px
          viewW = Math.min(totalW, Math.max(11.5, vw / 30));
          viewH = Math.min(totalH, 26);
          at = [0, pose.y - Math.sin(pose.roll) * 18, Math.cos(pose.roll) * 18];
        } else {
          viewW = panX === 0 ? totalW : Math.min(totalW, Math.max(58, vw / 11.5));
          viewH = Math.min(totalH, 68);
          at = [0, pose.y - Math.sin(pose.roll) * 2, Math.cos(pose.roll) * 2];
        }
      } else if (t.kind === 'screen') {
        const val = (/** @type {string} */ id) => T.meant(T.dial(k, id), T.value(t, id));
        const w = val('SIZE'), h = w * 9 / 16, rise = Math.max(val('RISE'), h / 2 + 5);
        const deep = Math.min(19, w * 0.42), leanRad = val('LEAN') * Math.PI / 180;
        totalW = w + 6; totalH = h + 10;
        viewW = phone ? Math.min(totalW, Math.max(26, w * 0.92)) : totalW;
        viewH = phone ? Math.min(totalH, Math.max(22, h + 10)) : totalH;
        at = [0, rise - 1.5, deep / 2 + 1];
        lean = -leanRad;
        down = Math.max(4, 10 - val('LEAN'));
      } else {
        const near = nearOf(t);
        if (near) {
          const n = phone && near.phone ? { ...near, ...near.phone } : near;
          at = n.at || [0, 80, 0];
          totalW = near.wide || n.wide || 60;
          totalH = near.high || n.high || 60;
          viewW = phone ? Math.min(totalW, n.wide || totalW * 0.65) : Math.min(totalW, n.wide || totalW);
          viewH = phone ? Math.min(totalH, n.high || totalH * 0.72) : Math.min(totalH, n.high || totalH);
          lean = n.lean || 0;
          down = n.down ?? 20;
          from = n.from ?? (l.front ? 0 : l.sits ? -90 : 0);
        } else {
          const z = T.sizeOf(t);
          totalW = Math.max(22, z[0] * 1.15);
          totalH = Math.max(22, z[2] * 1.1);
          viewW = phone ? Math.min(totalW, 38) : totalW;
          viewH = phone ? Math.min(totalH, 46) : totalH;
          at = [0, z[2] * 0.55, z[1] * 0.25];
          down = 18;
        }
      }

      const maxPanX = Math.max(0, (totalW - viewW) * 0.5);
      const maxPanY = Math.max(0, (totalH - viewH) * 0.5);
      const pxClamped = clamp(panX || 0, -maxPanX, maxPanX);
      const pyClamped = clamp(panY || 0, -maxPanY, maxPanY);

      const v = room.state.view, narrow = vw / vh < 0.95;
      const a = t.turn * Math.PI / 180;
      const now_ = v.yaw + (narrow ? Math.PI / 2 : 0);
      let yaw = from * Math.PI / 180 - a;
      yaw -= Math.round((yaw - now_) / TAU) * TAU;
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const [bx, bh, by] = out(t, at);
      // Offset center by clamped (panX, panY) along the panel's face axes
      const backShift = pyClamped * Math.sin(lean);
      const cx = bx + pxClamped * c - backShift * s;
      const cy = by - pxClamped * s - backShift * c;
      const ch = bh + pyClamped * Math.cos(lean);
      /** @type {TableVec3[]} */
      const pts = [-1, 1].flatMap(i => [-1, 1].map((j) => {
        const across = i * viewW * 0.5, up = j * viewH * 0.5;
        const back = up * Math.sin(lean);
        /** @type {TableVec3} */
        const pt = [cx + across * c - back * s, cy - across * s - back * c, ch + up * Math.cos(lean)];
        return pt;
      }));
      room.setFocus?.('g' + slot, true);
      const pitchRad = Math.max(0.14, down * Math.PI / 180 - (vw < vh ? 0.1 : 0));
      room.near(pts, yaw, pitchRad, slowly);
      return { slot, panX: pxClamped, panY: pyClamped, maxPanX, maxPanY, viewW, viewH, totalW, totalH };
    },
    /** the near view of a thing: the place that is touched in the middle, and `wide` by `high` cm about it on the picture. slowly: carried there, not fetched */
    goNear(slot, slowly) {
      const t = state && thing(slot);
      if (!t) return false;
      if(t.kind==='camera' && state && root.S88RoomCamera) {
        const frame=root.S88RoomCamera.frame(state,room.state.w/room.state.h<.95,slot,!!root.S88App?.playing?.());
        if(frame) {
          room.setFocus?.('g'+slot);
          room.crane(frame,slowly);
          return true;
        }
      }
      const l = lookOf(t.kind), near = nearOf(t);
      if (l?.close && (t.kind === 'marimba' || t.kind === 'pipe-organ')) {
        api.close(slot, 'keys', null, t.kind === 'marimba' ? 132 : 39);
        return true;
      }
      if (!near && l?.close) {
        const span = room.state.w < 500 ? Math.min(48, room.state.w / 38 * (l.wide || 2.35)) : Math.min(110, room.state.w / 42 * (l.wide || 2.35));
        api.close(slot, 'keys', null, span);
        return true;
      }
      if (!near) return false;
      const v = room.state.view, narrow = room.state.w / room.state.h < 0.95, n = narrow ? { ...near, ...near.phone } : near;
      const a = t.turn * Math.PI / 180, face = n.from ?? (l.front ? 0 : l.sits ? -90 : null), now_ = v.yaw + (narrow ? Math.PI / 2 : 0); let yaw = face == null ? now_ : face * Math.PI / 180 - a; yaw -= Math.round((yaw - now_) / TAU) * TAU; // (the short way round)
      const c = Math.cos(yaw), s = Math.sin(yaw), [x, h, y] = out(t, n.at);
      // Frame the corners of a sloping plate in its own plane.
      const pts = [-1, 1].flatMap(i => [-1, 1].map(j => {
        const across = i * n.wide / 2, up = j * n.high / 2;
        const back = up * Math.sin(n.lean || 0);
        return /** @type {TableVec3} */ ([x + across * c - back * s, y - across * s - back * c, h + up * Math.cos(n.lean || 0)]);
      }));
      room.setFocus?.('g' + slot, room.state.locked);
      room.near(pts, yaw, (n.down ?? 14) * Math.PI / 180, slowly); return true;
    },
    /** mark when the user's fingers are playing a slot so its robot smoothly makes way */
    userTouch(slot, active) { if (active) userTouched.add(slot); else userTouched.delete(slot); },
    /** track live played notes on a slot so its robot stays in sync */
    liveNote(slot, note, on) {
      if (slot == null || slot < 0) return;
      let set = liveNoteMap.get(slot);
      if (!set) { set = new Set(); liveNoteMap.set(slot, set); }
      if (on) set.add(note); else set.delete(note);
    },
    /** whether a point of the canvas is on the thing itself, by its solids: what looks past its waist is not */
    sees(slot, x, y) {
      if(state && thing(slot)?.kind==='camera') return room.pick(x,y,5)?.id==='g'+slot;
      const b = state && bodies().find(q => q.id === 'g' + slot); if (!b) return false; const { from, dir } = room.ray(x, y), d = room.state.view.d, all = Solid.flats(b);
      for (let t = d * 0.2; t < d * 1.8; t += 1) {
        const h = from[1] + dir[1] * t;
        if (h < 0) return false;
        /** @type {TableFlat} */
        const p = { p: [[from[0] + dir[0] * t, from[2] + dir[2] * t]], r: 0.6, lo: h - 0.2, hi: h + 0.2, x: from[0] + dir[0] * t, y: from[2] + dir[2] * t, far: 0.6 };
        if (all.some(f => Solid.apart(p, f) < 0)) return true;
      }
      return false;
    },
    /** what a finger is choosing, for the look to show it (t.taken): a grip's dial, or null */
    take(slot, dial) { taken = dial ? { slot, dial } : null; },
    /** a second look at what a part of a thing moves, by its own look: look.works(set, at). rect: where on the picture; null: none */
    works(slot, atVal, wide, rect) {
      const t = state && thing(slot), l = t && lookOf(t.kind), q = rect && t && l && l.works && l.works(id => T.value(t, id), atVal); if (!t || !q) { room.window(null); return false; }
      const p = out(t, q.at), a = t.turn * Math.PI / 180; room.window({ rect, at: [p[0], p[2], p[1]], yaw: Math.atan2(-Math.cos(a), -Math.sin(a)), pitch: q.pitch, wide }); return true;
    },
    /** extra vertical lift for a pressed thing whose action ring is open */
    lift(fn) { liftFn = fn; },
    /** rise all things out of the dark in 0.5 s when a new room is chosen (at once with reduced motion) */
    assemble(reduced = false) { assembleAt = (reduced || still) ? -1 : secs; },
    assembling: () => assembleAt >= 0 && !still && (secs - assembleAt) < ASSEMBLE_DUR,
    /** subscribe to async look.js / case.bin arrivals so resting HUDs redraw */
    onLoad(fn) {
      loadListeners.add(fn);
      return () => {
        loadListeners.delete(fn);
        if (!loadListeners.size) lookHooks.delete(onLookRegistered);
      };
    },
    /** draw any thing's real 3D look at an arbitrary matrix and scale (Add shelves & floor placement ghost) */
    miniature(kind, rootMatrix, sc, outList, opts = {}) {
      const k = T.kind(kind); if (!k) return;
      if (!LOOKS[kind] && root.S88RoomParts?.load) {
        waits = true;
        if (!coming.has(kind)) {
          coming.add(kind);
          root.S88RoomParts.load('table/things/' + kind + '/look.js')
            .catch(() => { LOOKS[kind] = PLAIN; })
            .finally(() => notifyLoad());
        }
      }
      const was = { list: P.list, spots: P.spots, M: P.M, meshes: P.meshes, own: P.own };
      const startLen = outList.length;
      const cropY0 = opts?.crop?.y0 ?? null;
      const cropY1 = opts?.crop?.y1 ?? null;
      miniSkip = opts.instrument ? new Set([...(lookOf(kind).accessories || []), ...(opts.crop?.skip || [])])
        : opts.crop?.skip ? new Set(opts.crop.skip) : null;
      /** @type {StandThingArg} */
      const quiet = {
        v: id => { const d = T.dial(k, id); return d ? T.meant(d, d.rest) : 0; },
        at: id => { const d = T.dial(k, id); return d ? d.rest : 0; },
        loud: 0, wind: [0, 0], told: opts?.singer != null || kind === 'choristers' ? [.84,0,.1] : [], eased: () => 0, goes: () => 0, stroke: () => 1, body: () => null,
        secs, still: true, chosen: false, taken: '', rim: k.gear ? { at: 0, sign: 1, jam: false, steps: typeof k.gear.steps === 'number' ? k.gear.steps : 16, r: 9.2, arm: 9.2, teeth: 0, arbors: [], pace: 0 } : null,
        pins: k.pegs || [], dice: () => 0.5, age: 0, px: opts.instrument ? 12 : 4, eye: [0, 40, 80], slot: -1, singer: opts?.singer,
        // The same detached form as a holder left behind in the Room.
        ...(opts.instrument ? { detached: (/** @type {number} */ i) => Number(k.bodies?.[i]?.[0] === 'holder') } : {}),
        box: k.id === 'synth' ? [60, 38, 14] : null,
        horn: k.id === 'synth' ? [52, -4, 0] : null,
        lies: [], made: part => k.made?.find(x => x.part === part)?.of?.[0] || '', keep: {}, dt: 0, more: () => 0, units: [],
      };
      // Use real `kind` in P.own so `lazy(P.own.kind, name)` resolves `LOOKS[kind].more` (e.g. slide, foot, axe, piano)!
      /** @type {RoomDrawRow[]} */
      const localList = [];
      P.list = localList; P.spots = []; P.meshes = meshes(kind); P.own = { kind, one: -1, id: -1 };
      P.M = at(0, 0, 0);
      try { lookOf(kind).draw(P, quiet); }
      catch (error) { if (opts.instrument) throw error; }
      finally { miniSkip = null; Object.assign(P, was); }

      // Optional vertical crop (e.g. working end of Bow, Fingers, Foot, Picks): drop parts outside [cropY0, cropY1]
      const rootScaled = sc === 1 ? rootMatrix : mul(rootMatrix, size(sc, sc, sc));
      for (const row of localList) {
        if (cropY0 != null || cropY1 != null) {
          const [meshObj, m] = row;
          const v = meshObj?.v;
          if (v && v.length >= 8) {
            let maxY = -Infinity, minY = Infinity;
            for (let j = 0; j < v.length; j += 8) {
              const y = (m[1] ?? 0) * (v[j] ?? 0) + (m[5] ?? 1) * (v[j + 1] ?? 0) + (m[9] ?? 0) * (v[j + 2] ?? 0) + (m[13] ?? 0);
              if (y > maxY) maxY = y;
              if (y < minY) minY = y;
            }
            const spanY = maxY - minY;
            if (cropY0 != null && (maxY < cropY0 || (minY < cropY0 - 6 && spanY > 14))) continue;
            if (cropY1 != null && (minY > cropY1 || (maxY > cropY1 + 6 && spanY > 14))) continue;
          }
        }
        outList.push([row[0], mul(rootScaled, row[1]), row[2], row[3], row[4], row[5], row[6], row[7]]);
      }

      // If an external model (e.g. piano case.bin) is still loading asynchronously, draw a clean solid silhouette meanwhile
      if (!opts.instrument && outList.length === startLen) {
        const [sx, sy, sz] = k.size || [24, 24, 24];
        const mFallback = mul(rootScaled, mul(at(0, sz * 0.5, 0), size(sx, sz, sy)));
        /** @type {TableRgb} */
        const col = k.id === 'piano' ? [0.02, 0.02, 0.025] : [0.22, 0.12, 0.06];
        outList.push([own.cloth, mFallback, MATERIAL.walnut ?? 20, col, 0, null, { kind, one: -1, id: -1 }]);
      }
    },
    /** exact cached local-space extreme vertices (26-direction hull) of a miniature (with optional crop) */
    miniatureBounds(kind, crop = null, singer) {
      const l = lookOf(kind);
      const key = kind + '|' + singer + '|' + (crop ? JSON.stringify(crop) : '');
      const cached = miniBoundsCache.get(key);
      if (cached && cached.look === l) return cached.pts;
      /** @type {RoomDrawRow[]} */
      const tmp = [];
      api.miniature(kind, at(0, 0, 0), 1, tmp, { ...(crop ? { crop } : {}), singer });
      /** @type {Array<[number, number, number, number, TableVec3 | null]>} */
      const dirs = [];
      for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) for (const dz of [-1, 0, 1]) {
        if (dx || dy || dz) dirs.push([dx, dy, dz, -Infinity, null]);
      }
      let hasPt = false;
      for (const [meshObj, m] of tmp) {
        const v = meshObj?.v;
        if (!v || v.length < 8) continue;
        for (let j = 0; j < v.length; j += 8) {
          const v0 = v[j] ?? 0, v1 = v[j + 1] ?? 0, v2 = v[j + 2] ?? 0;
          const x = (m[0] ?? 1) * v0 + (m[4] ?? 0) * v1 + (m[8] ?? 0) * v2 + (m[12] ?? 0);
          const y = (m[1] ?? 0) * v0 + (m[5] ?? 1) * v1 + (m[9] ?? 0) * v2 + (m[13] ?? 0);
          const z = (m[2] ?? 0) * v0 + (m[6] ?? 0) * v1 + (m[10] ?? 1) * v2 + (m[14] ?? 0);
          hasPt = true;
          for (const q of dirs) {
            const dot = q[0] * x + q[1] * y + q[2] * z;
            if (dot > q[3]) { q[3] = dot; q[4] = [x, y, z]; }
          }
        }
      }
      const pts = hasPt ? dirs.map(q => q[4]).filter(/** @returns {p is TableVec3} */ p => Boolean(p)) : null;
      miniBoundsCache.set(key, { look: l, pts });
      return pts;
    },
    /** something of it is still on its way */ get waits() { return waits; },
    /** what a hand can take hold of on a thing, by its own look: each with where it is on the picture, and where a dial's far end is */
    grips(slot) { const t = state && thing(slot), l = t && lookOf(t.kind), gArg = gave[slot]; return l?.grips && gArg ? l.grips(gArg).map(g => ({ ...g, xy: this.gripAt(slot, g.at), ...(g.by ? { to: this.gripAt(slot, [g.at[0] + g.by[0], g.at[1] + g.by[1], g.at[2] + g.by[2]]) } : {}) })) : []; },
    /** the strings of it that a finger may pluck, by its own look: each with its two ends on the picture */
    wires(slot) { const t = state && thing(slot), l = t && lookOf(t.kind), gArg = gave[slot]; return l?.wires && gArg ? l.wires(gArg).map(w => ({ ...w, xy: this.gripAt(slot, w.a), to: this.gripAt(slot, w.b) })) : []; },
    /** what can be made of something else on it, on the picture @returns {StandRemadeItem[]} */
    remade(slot) { const t = state && thing(slot), l = t && lookOf(t.kind), gArg = gave[slot]; return l?.parts && gArg ? l.parts(gArg).map(g => ({ ...g, ...(g.at ? { xy: this.gripAt(slot, g.at) } : {}) })) : []; },
    /** a place on a thing, on the picture */ gripAt(slot, p) { const t = thing(slot); return t ? room.at(out(t, p)) : [0, 0, 0]; },
    /** a place on a thing, as one in the room */ spot(slot, p) { const t = state && thing(slot); return t ? out(t, p) : null; },
    look: kind => LOOKS[kind],
    /** the line of sight through a point of the picture, and the eye, as places on the thing: { from, dir } */
    line(slot, x, y) { const t = state && thing(slot); if (!t) return null; const { from, dir } = room.ray(x, y), a = within(t, from), b = within(t, [from[0] + dir[0], from[1] + dir[1], from[2] + dir[2]]); return { from: a, dir: [b[0] - a[0], b[1] - a[1], b[2] - a[2]] }; },
    eye(slot) { const t = state && thing(slot); return t ? within(t, room.eye()) : null; },
    /** how far a wheel of pegs has turned, in its own steps */
    step(slot) { const o = this.holes(slot), t = thing(slot); if (!o || !t) return 0; const w = (o.sign * (o.a - t.turn * Math.PI / 180) / TAU * o.n) % o.n; return (w + o.n) % o.n; },
    size: slot => { const t = thing(slot); return t ? kindOf(t).size : [0, 0, 0]; },
    parts: () => Object.values(made).reduce((n, m) => n + Object.keys(m).length, 0),
  };
  /** as a snapshot says it stood: all of it at once, with nothing on its way (ui/room/camera.js) */
  G.take = q => { if (kept !== q.table) api.table(q.table); api.now(q.told, q.secs, 1000, false); };
  room.guests(G); return api;
}
// Take the muscles straight from the engine. Only the posture needs easing.
/** @param {TableVec3} out @param {(K: StandShapeKit) => Record<string, RoomMeshData>} shapes @param {(P: StandDrawPen, state: StandSingingState, t: StandThingArg) => void} draw @returns {TableLookSpec} */
function singing(out, shapes, draw) {
  return {
    front: true, shapes, ends: { in: [], out: [out] },
    draw(P, t) {
      const a = t.told, broken = (a[6] ?? 0) | 0, lips = a[1] || 0;
      P.light(out[0], out[1], out[2], 14, 'sound', Math.min(.48, (a[5] || 0) * 2));
      draw(P, {
        gape: (a[0] || 0) * Math.max(0, 1 - 1.25 * lips), lips,
        tongue: a[2] || 0, nose: a[3] || 0, phone: (a[9] ?? 0) | 0,
        yaw: t.eased(7), bass: t.eased(10),
        swell: t.eased(4), sway: t.eased(11), split: broken & 2, leak: broken & 1,
      }, t);
    },
  };
}
root.S88TableLook = look; root.S88TableStand = { make, boards, LOOKS, K, MATERIAL, COLOUR, singing };
})(window);
