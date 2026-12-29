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
(function (root) {
'use strict';
const grids = new WeakMap(); // v -> K.sheet patches, also after a join and upload
const TAU = Math.PI * 2, R = root.S88TapeRoom, { lathe, box, tube, shape, push } = R.shapes, mul = R.mul;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const Solid = root.S88TableSolid, LOOKS = {}, lookHooks = new Set();
const look = (name, l) => { LOOKS[name] = l; for (const fn of lookHooks) fn(name); };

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
/** Split a convex polygon in the original body's frame. Keep normals, texture coordinates and
    edge marks. Both halves get the very same intersection, including at a second break. */
function bisect(poly, distance, mark, left, right) {
  const a = [], b = [];
  let p = poly[poly.length - 1], d = distance(p), positive = false;
  for (const q of poly) {
    const e = distance(q);
    if (d * e < 0) {
      const t = d / (d - e), r = [];
      for (let i = 0; i < 8; ++i) r.push(p[i] + t * (q[i] - p[i]));
      r[8] = mark | (p[8] & q[8]); a.push(r); b.push(r);
    }
    if (!e) q[8] |= mark;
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
    follow exactly the same broken line as short ones (purfling). */
function partition(boxes, ids, { axes, grain, rib, pitch }, put) {
  let bit = 16;
  const tree = (indices, depth) => {
    if (indices.length === 1) return poly => put(indices[0], poly);
    const axis = axes[depth], cross = rib && !depth ? 2 : axes[1 - depth];
    const rows = [];
    for (const i of indices.slice().sort((a, b) => boxes[a][axis] - boxes[b][axis])) {
      const row = rows[rows.length - 1];
      if (row && Math.abs(boxes[row[0]][axis] - boxes[i][axis]) < 0.01) row.push(i);
      else rows.push([i]);
    }
    if (rows.length === 1) return tree(indices, depth + 1);
    const first = rows.shift(), next = rows[0][0], a = boxes[first[0]], b = boxes[next];
    const at = (a[axis] + a[axis + 3] / 2 + b[axis] - b[axis + 3] / 2) / 2;
    const mark = bit; bit *= 2;
    const left = tree(first, depth + 1), right = tree(rows.flat(), depth);
    const across = axis === grain, step = pitch || (across ? 1.55 : 4.8) * (grain === 0 ? 1.8 : 1);
    const reach = rib && depth ? 0 : across ? 1.42 : 0.63;
    const teeth = new Map();
    const tooth = i => {
      if (!teeth.has(i)) teeth.set(i, reach * (0.5 * Math.sin(i * 8.71 + at) + 0.33 * Math.sin(i * 3.3 - at) + 0.17 * Math.sin(i * 0.61 + at)));
      return teeth.get(i);
    };
    return poly => {
      let lo = Infinity, hi = -Infinity, start = Infinity, end = -Infinity;
      for (const p of poly) {
        const a = p[axis], b = p[cross];
        if (a < lo) lo = a;
        if (a > hi) hi = a;
        if (b < start) start = b;
        if (b > end) end = b;
      }
      if (hi < at - reach) return left(poly);
      if (lo > at + reach) return right(poly);
      // A long, nearly parallel triangle may miss the teeth entirely.
      if (lo > at - reach || hi < at + reach) {
        let min = Infinity, max = -Infinity;
        for (let i = Math.floor(start / step); i <= Math.ceil(end / step); ++i) {
          const y = at + tooth(i);
          if (y < min) min = y;
          if (y > max) max = y;
        }
        if (hi < min) return left(poly);
        if (lo > max) return right(poly);
      }
      // Trim to the band before subdividing a big triangle.
      let rest = poly;
      if (end - start > 5 * step) {
        if (lo < at - reach) bisect(rest, p => p[axis] - at + reach, 0, left, q => { rest = q; });
        if (hi > at + reach) bisect(rest, p => p[axis] - at - reach, 0, q => { rest = q; }, right);
        start = Math.min(...rest.map(p => p[cross])); end = Math.max(...rest.map(p => p[cross]));
      }
      for (let i = Math.floor(start / step); ; ++i) {
        const h = tooth(i), slope = (tooth(i + 1) - h) / step, limit = (i + 1) * step;
        const cut = q => bisect(q, p => p[axis] - at - h - slope * (p[cross] - i * step), mark, left, right);
        if (limit >= end - 1e-8) return cut(rest);
        bisect(rest, p => p[cross] - limit, 0, cut, q => { rest = q; });
      }
    };
  };
  return tree(ids, 0);
}
const spruce = [0.78, 0.56, 0.31], maple = [0.71, 0.47, 0.26];
/** Cut the named meshes once per form. A shell uses the outside of a K.sheet and a new
    bare inside. Close its outline and holes as well as the torn edges. Solid lacquered
    panels already have both faces and a rounded rim: close each cut to the mid-plane. */
function fracture(form, sources, mesh) {
  const boxes = boards(form, -1);
  // The unbroken end stays on the parent. Its cell is the last bit.
  const fixed = sources.find(s => s.fixed);
  if (fixed) boxes.push(fixed.fixed);
  const pieces = boxes.map(() => []);
  for (const s of sources) {
    const m = mesh(s.name);
    if (!m) continue;
    const ids = s.ids || boxes.map((_, i) => i), skin = s.skin, move = s.move || [0, 0, 0];
    const outs = [], ins = [], rims = [], edges = [], corners = [];
    const add = (list, i, role) => {
      if (!list[i]) {
        const raw = role !== 'face', wood = s.wood || 'maple';
        const part = { name: s.name, role, shape: shape(), material: raw ? wood : s.material,
          colour: raw ? (wood === 'spruce' ? spruce : maple) : s.colour, how: raw ? null : s.how };
        pieces[i].push(part); list[i] = part.shape;
      }
      return list[i];
    };
    // Through a plate go straight into the instrument, even at the poles
    // where the outline closes and the sheet's tangent vanishes.
    const to = (p, i) => {
      if (s.side) return [p[0], p[1], p[2] - s.side * skin];
      if (skin) {
        const w = skin / (Math.hypot(p[3], p[4], p[5]) || 1);
        return [p[0] - w*p[3], p[1] - w*p[4], p[2] - w*p[5]];
      }
      if (typeof s.cap === 'number') return [p[0], s.cap, p[2]];
      return s.cap === 'leg' ? [boxes[i][0], boxes[1][1] + boxes[1][4]/2, boxes[i][2]] : [p[0], 1, p[2]];
    };
    const cut = partition(boxes, ids, s, (i, poly) => {
      const out = add(outs, i, 'face'), inner = skin && add(ins, i, 'inside');
      const indices = corners[i] ||= new Map();
      let first, last;
      for (let j = 0; j < poly.length; ++j) {
        const p = poly[j], [x, y, z, a, b, c, u, v] = p;
        let index = indices.get(p);
        if (index === undefined) {
          index = out.v.length / 8;
          indices.set(p, index);
          out.v.push(x, y, z, a, b, c, u, v);
          if (skin) { const h = to(p, i); inner.v.push(h[0], h[1], h[2], -a, -b, -c, u, v); }
        }
        if (!j) first = index;
        if (j >= 2) {
          out.i.push(first, last, index);
          if (skin) inner.i.push(first, index, last);
        }
        last = index;
        const q = poly[(j + 1) % poly.length];
        if (!(p[8] & q[8]) || !(skin || s.cap)) continue;
        const l = to(p, i), r = to(q, i), dx = q[0] - x, dy = q[1] - y, dz = q[2] - z;
        let nx = dy * (l[2] - z) - dz * (l[1] - y), ny = dz * (l[0] - x) - dx * (l[2] - z), nz = dx * (l[1] - y) - dy * (l[0] - x);
        const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
        if (len < 1e-10) continue;
        const box = boxes[i], sign = nx * (x - box[0]) + ny * (y - box[1]) + nz * (z - box[2]) < 0 ? -1 : 1;
        nx *= sign / len; ny *= sign / len; nz *= sign / len;
        const rim = p[8] & q[8] & ~15 ? add(edges, i, 'edge') : add(rims, i, 'rim'), k = rim.v.length / 8;
        for (const t of [p, q, l, r]) rim.v.push(t[0], t[1], t[2], nx, ny, nz, t[0] + t[2], t[1]);
        rim.i.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
      }
    });
    const points = [], vertex = n => {
      if (points[n]) return points[n];
      const p = m.v.slice(n * 8, n * 8 + 8);
      for (let j = 0; j < 3; ++j) p[j] += move[j];
      p[8] = skin ? (p[6] === 0 ? 1 : p[6] === 1 ? 2 : 0) | (p[7] === 0 ? 4 : p[7] === 1 ? 8 : 0) : 0;
      return (points[n] = p);
    };
    if (skin) {
      // K.sheet lays out two regular grids, u first. Sample the original corners,
      // keeping the boundary rows of each patch (notably the eyes of the f-holes).
      for (const { start, nu, nv } of grids.get(m.v)) {
        const row = nv + 1;
        const mid = start + (nu >> 1) * row + (nv >> 1), v = m.v;
        const outer = s.side ? s.side * v[mid * 8 + 5] > 0 : v[mid * 8] * v[mid * 8 + 3] > 0;
        const count = (nu + 1) * row, base = start + (outer ? 0 : count);
        const [du, dv] = s.dense?.[nu] || s.stride;
        for (let u = 0; u < nu; u += du) for (let j = 0; j < nv; j += dv) {
          const k = base + u * row + j, h = Math.min(du, nu - u) * row, w = Math.min(dv, nv - j);
          const a = vertex(k), b = vertex(k + w), c = vertex(k + h), d = vertex(k + h + w);
          cut([a, b, c]); cut([c, b, d]);
        }
      }
    } else for (let j = 0; j < m.i.length; j += 3)
      cut([vertex(m.i[j]), vertex(m.i[j + 1]), vertex(m.i[j + 2])]);
  }
  return pieces;
}

// The drum staves and tilted ribs share a centre. Measure to the nearest
// point on each member in its own axes, with a small preference for its
// centre line where two envelopes overlap.
function memberDistance([type, x, z, low, w, d, h, turn = 0, lean = 0]) {
  if (type === 'cylinder') return p => {
    const r = Math.hypot(p[0] - x, p[2] - z), y = Math.abs(p[1] - low - d / 2);
    return Math.max(0, r - w) ** 2 + Math.max(0, y - d / 2) ** 2 + .001 * r * r;
  };
  const a = turn * TAU / 360, b = lean * TAU / 360;
  const c = Math.cos(a), s = Math.sin(a), u = Math.cos(b), v = Math.sin(b);
  const y = low + (Math.abs(v) * w + Math.abs(u) * h) / 2;
  const gap = (p, span) => Math.max(0, Math.abs(p) - span / 2) ** 2 + .001 * (p / span) ** 2;
  return p => {
    const t = c * (p[0] - x) + s * (p[2] - z), dy = p[1] - y;
    return gap(t * u + dy * v, w) + gap(c * (p[2] - z) - s * (p[0] - x), d)
      + gap(dy * u - t * v, h);
  };
}

// Cut a look in the instrument's coordinates. Where a triangle straddles
// two pieces, share its edge midpoints. Keep the normals, UVs and finish.
function cutMembers(rows, cells) {
  const distances = cells.map(q => memberDistance(q.solid));
  for (const [mesh, M, ...finish] of rows) {
    const { v, i } = join([mesh, M]), vertices = [], parts = [];
    for (let j = 0; j < v.length; j += 8) {
      const p = v.slice(j, j + 8);
      let best = Infinity, cell = 0;
      for (let n = 0; n < distances.length; ++n) {
        const d = distances[n](p);
        if (d < best) { best = d; cell = n; }
      }
      vertices.push({ p, cell });
    }
    const mid = (a, b) => ({ p: a.p.map((x, j) => (x + b.p[j]) / 2) });
    function face(cell, a, b, c) {
      if (!parts[cell]) {
        parts[cell] = shape();
        cells[cell].push({ shape: parts[cell], finish });
      }
      const m = parts[cell];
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
      const a = vertices[i[j]], b = vertices[i[j + 1]], c = vertices[i[j + 2]];
      if (a.cell === b.cell && b.cell === c.cell) { face(a.cell, a, b, c); continue; }
      const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      face(a.cell, a, ab, ca);
      face(b.cell, b, bc, ab);
      face(c.cell, c, ca, bc);
      if (a.cell === b.cell || a.cell === c.cell) face(a.cell, ab, bc, ca);
      else if (b.cell === c.cell) face(b.cell, ab, bc, ca);
      else {
        const centre = { p: a.p.map((x, k) => (x + b.p[k] + c.p[k]) / 3) };
        face(a.cell, ca, ab, centre);
        face(b.cell, ab, bc, centre);
        face(c.cell, bc, ca, centre);
      }
    }
  }
}

/** several shapes as one, each where its matrix puts it: one thing to draw, not many */
function join(...list) {
  const m = shape();
  for (const [s, M = at()] of list) {
    const from = m.v.length / 8, v = s.v;
    if (grids.has(v)) {
      const patches = grids.get(m.v) || [];
      for (const q of grids.get(v)) patches.push({ ...q, start: q.start + from });
      grids.set(m.v, patches);
    }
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
  grids.set(m.v, [{ start: 0, nu, nv }]);
  for (const s of [1, -1]) {
    const from = m.v.length / 8;
    for (let i = 0; i <= nu; ++i) for (let j = 0; j <= nv; ++j) { const p = f(i / nu, j / nv), n = face(i / nu, j / nv).map(q => q * s); push(m, p.map((q, k) => q + n[k] * thick / 2), n, i / nu, j / nv); }
    for (let i = 0; i < nu; ++i) for (let j = 0; j < nv; ++j) { const b = from + i * (nv + 1) + j; m.i.push(b, b + 1, b + nv + 1, b + nv + 1, b + 1, b + nv + 2); }
  }
  return m;
}
/** A torn tube. Both rims use the same circumferential profile. Crumple and
    ovalise the last few millimetres, then join the two skins around the open bore. */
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
function gear(steps, r, y0, y1, spokes = 5, compact = false) {
  const n = steps * TEETH, deep = 0.27, tooth = a => { const f = ((a / TAU * n) % 1 + 1) % 1, d = Math.min(f, 1 - f); return r + deep * (d < 0.15 ? 1 : d > 0.36 ? -1 : 1 - (d - 0.15) / 0.105); };
  const list = [[plate(compact ? a => tooth(a + TAU/(8*n)) : tooth, r > 4.4 ? r - 1.5 : 0, y0, y1, n * (compact ? 4 : 8))]];
  if (r > 4.4) { list.push([lathe([[0.7, y0], [1.7, y0], [1.7, y1 + 0.15], [0.7, y1 + 0.15]], 32)]); for (let i = 0; i < spokes; ++i) list.push([box(r - 2.4, (y1 - y0) * 0.8, 0.9, 0.08), mul(turn((i + 0.5) / spokes * TAU), at((r - 2.4) / 2 + 1.3, (y0 + y1) / 2, 0))]); }
  return join(...list);
}
const K = { fracture, torn, plate, tower, gear, TEETH, TAU, lathe, box, tube, sheet, join, at, turn, tip, roll, size, mul };
const REAL = root.S88TableMaterials, MATERIAL = { steel: 1, dark: 3, lamp: 6, flat: 8, marble: 9, lacquer: 21, ...root.S88TapeMaterials.NUMBER, ...REAL.NUMBER }; // (the real ones: ui/table/materials.json)
// a few colours, so that all of it is one room's furniture. Orange is not among them: it means sound
const COLOUR = { white: [1, 1, 1], cream: [0.78, 0.71, 0.56], teal: [0.022, 0.145, 0.15], red: [0.30, 0.022, 0.014], green: [0.07, 0.19, 0.12], blue: [0.07, 0.13, 0.26], black: [0.03, 0.03, 0.034], grey: [0.21, 0.22, 0.23],
  brass: [0.83, 0.60, 0.26], copper: [0.80, 0.42, 0.26], steel: [0.60, 0.61, 0.64], walnut: [0.20, 0.10, 0.055], beech: [0.55, 0.36, 0.20], paper: [0.80, 0.77, 0.69], sound: [1, 0.55, 0.18] };

// ---------------------------------------------------------------- the things of one table, for one picture
const PLAIN = { shapes: k => ({ body: k.lathe([[0.001, 0], [5, 0], [5, 8], [4.6, 8.4], [0.001, 8.4]].reverse(), 40) }), draw: P => P.part('body', 'wood', 'walnut') };
/** T: S88Tabletop. room: S88TapeRoom.make's */
function make(room, T, units = () => []) {
  const made = {}, madeLook = {}, cords = new Map(), eases = {}, round = lathe(Array.from({ length: 21 }, (_, i) => { const a = -Math.PI / 2 + Math.PI * i / 20; return [Math.max(0.0005, Math.cos(a)), Math.sin(a)]; }), 32);
  let waits = false, kept = null, state = null, grip = null, pinned = '', list_ = [], now = null, seen = -1, heard = null, secs = 0, still = false, draft = null, chosenString = -1, taken = null, liftFn = null, assembleAt = -1;
  const loadListeners = new Set();
  const miniBoundsCache = new Map();
  const notifyLoad = () => { waits = true; miniBoundsCache.clear(); for (const fn of loadListeners) fn(); };
  const onLookRegistered = name => {
    delete made[name];
    delete madeLook[name];
    notifyLoad();
  };
  lookHooks.add(onLookRegistered);
  const ASSEMBLE_DUR = 0.5;
  const FLOWN = { kind: 'thrown', one: 0, id: -1 }, Throw = root.S88TableThrow;
  const CORDS = { kind: 'cords', one: 0 }, LOOSE = { kind: 'loose', one: 0 };
  const coming = new Set();
  const lookOf = kind => LOOKS[kind] || PLAIN;
  const meshes = kind => {
    const l = lookOf(kind);
    if (made[kind] && madeLook[kind] === l) return made[kind];
    madeLook[kind] = l;
    return (made[kind] = Object.fromEntries(Object.entries(l.shapes(K)).map(([n, s]) => [n, room.mesh(s)])));
  };
  /** a look's own file of shapes, fetched when the thing is first drawn, and given to it whole (look.take). null: it did not come */
  const bring = (kind, l) => { waits = true; if (l.asked) return; l.asked = true; root.fetch('table/things/' + kind + '/' + l.model).then(r => (r.ok ? r.arrayBuffer() : null)).catch(() => null).then(b => { l.take(b); notifyLoad(); }); };
  /** a part that only some need, made when it is first asked for: a wheel of so many teeth (look.more(K, name) gives its shape) */
  const films = new Map(), asked = new Map(), transient = new Map();
  const lazy = (kind, name) => {
    const l = lookOf(kind), s = l.more && l.more(K, name);
    if (s === 'wait') { bring(kind, l); return null; }
    if (s) {
      const key = kind + ' ' + name, entry = { kind, name, at: seen };
      asked.set(key, entry);
      if (s.transient) transient.set(key, entry);
    }
    return (made[kind][name] = s ? room.mesh(s) : null);
  };
  // Reclaim torn metal and exposed bracing immediately on mend. Keep ordinary
  // dial settings for a while, as a hand can go straight back to the same one.
  const sweep = (entries, age) => {
    for (const [k, q] of entries) if (seen - q.at > age) {
      made[q.kind][q.name]?.drop();
      delete made[q.kind][q.name]; asked.delete(k); transient.delete(k);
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
  }), own = made['.'] = plain_();
  /** the picture's context was lost and has come back: all that was made in it is made again, as it is asked for */
  const again = () => { for (const k of Object.keys(made)) if (k !== '.') delete made[k]; cords.clear(); asked.clear(); transient.clear(); if (G.video) root.S88Host?.pictures()?.release(room.gl); films.clear(); Object.assign(own, plain_()); waits = true; };
  room.renewed?.(again);
  /** the table as it stands this moment: as it is kept, but for what a hand is shoving (ui/table/hands.js) */
  const posed = () => {
    if (!kept) return null;
    const moving = kept.things.some(t => t.kind === 'piano' && (told(t.slot)?.[13] || told(t.slot)?.[14]));
    if (!moving && !grip) return kept;
    const things = moving ? kept.things.map(t => T.onCastors(t, now)) : kept.things;
    if (!grip) return { ...kept, things };
    const at_ = id => { const p = grip.pose(id); return p && { x: p.x, y: p.y, turn: Math.atan2(2 * (p.q[0] * p.q[2] - p.q[3] * p.q[1]), 1 - 2 * (p.q[1] ** 2 + p.q[2] ** 2)) * 180 / Math.PI, lean: p }; };
    return { ...T.sided(kept, { ...kept, things: things.map(t => ({ ...t, ...at_('g' + t.slot) })) }), mics: kept.mics.map((m, i) => { const p = at_('m' + i); return p ? Object.assign([p.x, p.y, m[2]], { lean: p.lean }) : m; }) };
  };
  /** where something stands, as a frame: upright, or leaning as it was shoved */
  const frame = (t, X, Z, lift) => {
    const p = t.lean; if (!p) return mul(at((t.x ?? t[0]) - X, lift, (t.y ?? t[1]) - Z), t.turn ? turn(t.turn * Math.PI / 180) : at());
    const [x, y, z, w] = p.q; return new Float32Array([1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y), 0, 2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x), 0, 2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y), 0, p.x - X, lift + p.z, p.y - Z, 1]);
  };
  /** what stands there as solids (ui/table/solid.js), made again when anything has moved */
  const bodies = () => {
    const key = state.things.map(t => [t.slot, t.kind, t.x.toFixed(2), t.y.toFixed(2), t.turn.toFixed(1), t.box, t.horn]).join() + state.mics.map(m => m.map(v => v.toFixed(2))).join(); if (key === pinned) return list_;
    pinned = key; list_ = T.bodies(state); return list_;
  };
  /** where things are: slot -> { x, y, turn } */
  const thing = slot => state.things.find(t => t.slot === slot);
  const kindOf = t => T.kind(t.kind);
  /** how it is seen near: page.json's `near`, or by its look, if not all of its kind are as large */
  const nearOf = t => (lookOf(t.kind).near ? lookOf(t.kind).near(t, room) : kindOf(t).near);
  const carried = slot => now?.bodies?.find(b => b[1] === slot && b[2] <= -2);
  // A single clock for the frame, its player and boards already loose.
  const location = row => {
    const [, , , x, y, z, , , , , vx, vy, vz, r] = row;
    // A wreck's position is its form origin, not the centre whose
    // velocity we have. Even a supported board used to fall 1.77 cm
    // between reports and jump back at every refresh.
    if (row[14] >= 0) return [x, z, y];
    const dt = clamp(secs - heard, 0, .06);
    const h = z + vz * dt - (vx || vy || vz ? 490.5 * dt * dt : 0);
    return [x + vx * dt, row[2] === -2 ? h : Math.max(Math.min(z, r), h), y + vy * dt];
  };
  const waiting = slot => state.flings?.some(q => q[1] === 100 + slot && q[2] != null);
  const standing = slot => !waiting(slot) && !carried(slot);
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
  let patch = null;
  const cord = (id, pts, r) => {
    const o = pts[0], key = pts.map(p => p.map(v => v.toFixed(1)).join()).join(';'); let c = cords.get(id);
    if (!c || c.key !== key) { if (c) c.mesh.drop(); c = { key, at: [o[0], o[2]], pts, mesh: room.mesh(tube(pts.map(p => [p[0] - o[0], p[1], p[2] - o[2]]), r, 8)) }; cords.set(id, c); }
    c.seen = seen; return c;
  };

  // A later fracture only regroups the cells. Keep their meshes until the last use
  // of this form, including when it is visible only as debris outside the original view.
  // Frame members without a separate carved surface. These are the
  // same sections and material assignments used to make the free bodies.
  const section = ([type, x, z, low, a, b, c, angle = 0, lean = 0], material) => {
    const sphere = type === 'sphere', cylinder = type === 'cylinder', bar = type === 'capsule';
    const pitch = lean * TAU / 360;
    const h = sphere || bar ? 2 * a : cylinder ? b : Math.abs(a * Math.sin(pitch)) + Math.abs(c * Math.cos(pitch));
    let M = mul(P.M, at(x, low + h / 2, z));
    M = mul(M, turn((bar ? c || 0 : angle) * TAU / 360));
    if (pitch || bar) M = mul(M, tip(bar ? TAU / 4 : pitch));
    const scale = sphere ? size(a) : cylinder || bar ? size(a, b, a) : size(a, c, b);
    P.list.push([sphere ? own.ball : cylinder || bar ? own.tube : own.block, mul(M, scale),
      MATERIAL[material] ?? MATERIAL.beech, REAL.COLOUR[material] || COLOUR.white, 0, null, P.own]);
  };
  const cuts = new Map();
  const carved = { has: kind => kind !== 'piano' }; // (a grand has cuts of its own)
  function wreck(t, g, form = -1, mask = 0) {
    const k = kindOf(t);
    const lost = k.bodies.map((_, i) => g.detached(i));
    const key = [t.slot, t.kind, g.bare, ...lost].join('/');
    let entry = cuts.get(key);
    if (!entry) {
      const pieces = [];
      const cell = (solid, form, bit) => pieces.push(Object.assign([], { solid, form, bit }));
      if (!g.bare || t.kind !== 'trombone') cell(k.shoe[0], -1, 0);
      k.bodies.forEach(([name, ...parts], i) => {
        if (!name.startsWith('wreck') || (g.bare && t.kind === 'trombone' && name !== 'wreckbrass')) return;
        parts.forEach((q, j) => cell(q, i, 1 << j));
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
      cutMembers(rows, pieces);
      for (const cell of pieces) for (const part of cell) part.shape = room.mesh(part.shape);
      entry = { pieces };
      cuts.set(key, entry);
    }
    entry.seen = seen;
    for (const cell of entry.pieces) {
      if (form < 0 ? lost[cell.form] & cell.bit : cell.form !== form || !(mask & cell.bit)) continue;
      for (const part of cell) P.list.push([part.shape, P.M, ...part.finish]);
    }
  }
  function cut(form, mask, finish) {
    const kind = P.own.kind, key = kind + '/' + form;
    let entry = cuts.get(key);
    if (!entry) {
      const look = lookOf(kind), body = T.kind(kind).bodies.find(q => q[0] === form);
      const source = name => P.meshes[name] || lazy(kind, name);
      const surfaces = look.surfaces(form);
      if (!surfaces.every(s => source(s.name))) return; // case.bin still coming
      const pieces = fracture(body, surfaces, source);
      for (const cell of pieces) for (const part of cell) part.shape = room.mesh(part.shape);
      entry = { pieces }; cuts.set(key, entry);
    }
    entry.seen = seen;
    entry.pieces.forEach((cell, i) => {
      if (!(mask >> i & 1)) return;
      for (const part of cell) {
        const { shape, material, colour, how } = finish && part.role === 'face' ? { ...part, ...finish } : part;
        P.list.push([shape, P.M, MATERIAL[material], colour || REAL.COLOUR[material] || COLOUR.white, 0, null, P.own, how]);
      }
    });
  }
  // The origin can be far outside a loose board. Only correct contact near the
  // table. Use actual rotated vertices, including the bridge, scroll and castor.
  const supports = new WeakMap();
  function seat(start, boxes, M, floor) {
    let bottom = Infinity;
    for (const [x, y, z, w, h, d] of boxes) bottom = Math.min(bottom, M[13] + M[1]*x + M[5]*y + M[9]*z -
      (Math.abs(M[1])*w + Math.abs(M[5])*h + Math.abs(M[9])*d) / 2);
    let low = Infinity;
    for (let i = start; i < P.list.length; ++i) {
      const [mesh, m] = P.list[i], { v } = mesh;
      let q = supports.get(mesh);
      if (!q || q.x !== m[1] || q.y !== m[5] || q.z !== m[9]) {
        let h = Infinity;
        for (let j = 0; j < v.length; j += 8) {
          const y = m[1]*v[j] + m[5]*v[j+1] + m[9]*v[j+2];
          if (y < h) h = y;
        }
        q = { x: m[1], y: m[5], z: m[9], h }; supports.set(mesh, q);
      }
      low = Math.min(low, m[13] + q.h);
    }
    const near = bottom < floor + 4 ? (bottom - low) * clamp(1 - (bottom - floor) / 4, 0, 1) : 0;
    const dy = Math.max(floor - low, near);
    if (Number.isFinite(dy) && dy > 0) for (let i = start; i < P.list.length; ++i) {
      const row = P.list[i]; row[1] = row[1].slice(); row[1][13] += dy + .0001;
    }
  }

  // One scratch surface for all nameplates. The film retains the uploaded pixels until its name changes.
  let labelCanvas;
  function lettering(name) {
    const canvas = labelCanvas ||= Object.assign(root.document.createElement('canvas'), { width: 1280, height: 224 });
    const pen = canvas.getContext('2d'), type = root.S88Type;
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
  let miniSkip = null;
  const P = { cut, list: null, room: null, spots: null, M: null, meshes: null, woke() { waits = true; notifyLoad(); }, // (what was on its way is there: one more picture)
    optic(kind, w, h, depth, ...settings) {
      const o = { kind, wake: P.woke, model: P.M, w, h, depth, settings, keep: gave[P.own.one]?.keep }; G.optics.push(o); return o;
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
    part(name, material, colour, o = {}) {
      if (miniSkip?.has(name)) return;
      let m = P.meshes[name]; if (m === undefined) m = lazy(P.own.kind, name); if (!m) return; const q = asked.size && asked.get(P.own.kind + ' ' + name); if (q) q.at = seen; let M = P.M; const s = o.size;
      if (o.x || o.y || o.z) M = mul(M, at(o.x || 0, o.y || 0, o.z || 0)); if (o.turn) M = mul(M, turn(o.turn)); if (o.tip) M = mul(M, tip(o.tip)); if (o.roll) M = mul(M, roll(o.roll));
      if (s != null) M = mul(M, Array.isArray(s) ? size(...s) : size(s));
      P.list.push([m, M, MATERIAL[material] ?? 21, Array.isArray(colour) ? colour : COLOUR[colour] || REAL.COLOUR[material] || COLOUR.white, o.glow || 0, null, P.own, o.how]);
    },
    /** a picture on a part of its own (the look's shape of that name, made whole): film { canvas, stamp }, looked at again when the stamp is another */
    picture(name, film, o = {}) {
      const key = P.own.kind + ' ' + P.own.id + ' ' + name;
      const f = films.get(key) || films.set(key, {
        kind:P.own.kind, slot:P.own.id, mesh:room.mesh(LOOKS[P.own.kind][name](K)),
        picture:room.film(), stamp:null
      }).get(key);
      if (film) f.none = 0;
      else if (f.slot >= 0 && (f.none = (f.none || 0) + 1) < 900) waits = true; /* (it is still coming; but not for ever) */ if (film?.pending) waits = true;
      if (film && film.stamp !== f.stamp && (film.canvas || film.label != null)) {
        f.picture.put(film.canvas || lettering(film.label));
        f.stamp = film.stamp;
      }
      let M = mul(P.M, at(o.x || 0, o.y || 0, o.z || 0)); if (o.size) M = mul(M, size(...o.size)); P.list.push([f.mesh, M, R.PICTURE, COLOUR.white, film ? 1 : 0, film?.tex || f.picture.tex, P.own, film?.tex ? [1,0,0] : undefined]);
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
    const flight = carried(t.slot);
    const centre = flight && location(flight), rotation = flight && lies(...flight.slice(6, 10));
    const local = (p, vector = false) => {
      if (!flight) return within(t, p);
      const d = vector ? p : p.map((v, i) => v - centre[i]);
      return [0, 4, 8].map(j => d[0] * rotation[j] + d[1] * rotation[j + 1] + d[2] * rotation[j + 2]);
    };
    const e = ease(t.slot, dt), k = kindOf(t); if (e.kind !== t.kind) { e.kind = t.kind; e.keep = {}; } /* (what a thing remembers is not for the next one in its place) */ const n = told(t.slot) || [], tells = T.more(now, t.slot);
    const preview = t.kind === 'automaton' ? !n.length || !tells?.[0] : !n.length && t.worn?.length;
    const as = preview ? T.asWorn(t) : null, again = e.drawn === secs; e.drawn = secs;
    return { flight: !!flight, bare: flight?.[2] === -2 && (state.flingVersion !== 1 || state.flings?.length > 48), v: id => { const d = T.dial(k, id); return d ? T.meant(d, T.value(t, id)) : 0; }, at: id => T.value(t, id), loud: clamp((e.v[0] || 0) * 1.6, 0, 1), wind: [e.v[1] || 0, e.v[2] || 0], told: as ? as.told : n.slice(3), eased: i => e.v[i + 3] || 0,
      goes(i, j) { const rate = e.v[j + 3] || 0, key = i + '.' + j; let p = e.phase[key] || 0; if (e.stamp !== secs || !e.stamps?.[key]) { p += rate * dt; if (n.length && heard !== e.heard?.[key]) { let d = n[i + 3] - p; d -= Math.round(d); if (Math.abs(rate) < 6) p += d * 0.35; (e.heard ||= {})[key] = heard; } p -= Math.floor(p); e.phase[key] = p; (e.stamps ||= {})[key] = 1; e.stamp = secs; } return p; },
      /** a machine's stroke (machine::Works): 1 with its arm up, 0 as it lands; it takes `falls` seconds to come down */
      detached(form) {
        let mask = 0;
        for (const b of now?.bodies || []) if (b[1] === t.slot && b[2] === form && b[14] > 0) mask |= b[14];
        return mask;
      },
      body(i) { // its own i-th body, in its own frame: how far out, how high, how far aside, and how far its nose is up
        const row = now && now.bodies ? now.bodies.filter(b => b[1] === t.slot && b[2] > -2 && !(b[14] >= 0))[i] : null; if (!row) return null; const [, , , x, y, z, qx, qy, qz, qw, vx, vy, vz] = row, s = clamp(secs - heard, 0, 0.03), a = t.turn * Math.PI / 180, c = Math.cos(a), d = Math.sin(a), dx = x + vx * s - t.x, dy = y + vy * s - t.y;
        if (flight) {
          const [x, y, z] = local(location(row));
          const [a, b, c] = local([1 - 2 * (qy * qy + qz * qz), 2 * (qx * qz - qw * qy), 2 * (qx * qy + qw * qz)], true);
          return { x, y, z, tip: Math.atan2(b, Math.hypot(a, c)), fast: Math.hypot(vx, vy, vz) };
        }
        return { x: dx * c + dy * d, y: z + vz * s, z: dy * c - dx * d, tip: Math.atan2(2 * (qx * qz - qw * qy), Math.hypot(1 - 2 * (qy * qy + qz * qz), 2 * (qx * qy + qw * qz))), fast: Math.hypot(vx, vy, vz) };
      },
      stroke(falls) {
        const q = e.keep ||= {}, whole = n[6] || 0; if (q.word !== heard) { q.word = heard; q.left = n[5]; } else q.left = Math.max(0, (q.left ?? -1) - (again ? 0 : dt));
        if (!(n[5] >= 0)) return 1 - clamp(e.v[8] || 0, 0, 1); const f = Math.min(falls, whole * 0.4 || falls), l = q.left; if (l < f) return 1 - ((f - l) / f) ** 2;
        const rest = Math.min(0.2, whole * 0.15), u = clamp((whole - l - rest) / Math.max(0.05, whole - f - rest), 0, 1); return whole > 0 ? u * u * (3 - 2 * u) : 1;
      },
      secs, still, chosen: state.chosen === t.slot, taken: taken?.slot === t.slot ? taken.dial : '', rim: rimOf(t, dt), pins: t.pins || [], dice: n_ => dice(t.slot, n_),
      age: heard == null ? 0 : clamp(secs - heard, 0, .05), px: room.state.unit / Math.max(1, room.state.view.d), eye: local(room.eye()), slot: t.slot, wire: t.video?.wire, insert: t.insert, seq:t.seq, box: t.box, horn: t.horn, knob: t.knob, roll: t.roll || null, lies: t.lies || [], made: (part, one) => T.material(t, part, one), keep: e.keep ||= {}, dt: again ? 0 : dt, more: i => (as ? as.more[i] : tells ? tells[i] : 0) || 0 };
  };
  const loud = slot => clamp((eases[slot]?.v[0] || 0) * 1.6, 0, 1);
  let spots = [], step = 0.016; const gave = {};
  /** a wheel with something at its rim: the corners of all of it on the table */
  const footprint = (t, z) => { const a = t.turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), far = z[0] / 2, r = T.rim(t), w = z[1] / 2; return [[-r, -r], [-r, r], [far, -w * 0.9], [far, w * 0.9]].map(([x, y]) => [t.x + x * c - y * s, t.y + x * s + y * c]); };
  const beyond = t => { const a = t.turn * Math.PI / 180, d = T.arm(t) + 8.2; return kindOf(t).gear.rim.length ? [3, 7, 11].map(h => [t.x + Math.cos(a) * d, h, t.y + Math.sin(a) * d]) : []; };
  function dropFilms(things) {
    for (const [key,f] of films) {
      if (things && (f.slot < 0 || things.some(t=>t.slot===f.slot && t.kind===f.kind))) continue;
      f.mesh.drop(); f.picture.end();
      films.delete(key);
    }
  }
  const G = {
    end() {
      lookHooks.delete(onLookRegistered);
      loadListeners.clear();
      dropFilms();
    },
    // Use standing dimensions so throws never pump the ceiling.
    headroom: () => Math.max(0,...(state?.things || []).map(t => T.sizeOf(t)[2])),
    key: '', optics: null, enclosure: () => grip && state?.room ? { ...state.room, dragging: true } : state?.room,
    all: () => (!state ? [] : [...state.things.filter(t => !waiting(t.slot) || carried(t.slot)).map(t => {
      const k = kindOf(t), z = T.sizeOf(t), row = carried(t.slot);
      if (row) return { id: 'g' + t.slot, x: row[3], y: row[4], r: Math.max(...z) / 2,
        h: Math.max(0, row[5]) + z[2], loud: loud(t.slot) };
      return { id: 'g' + t.slot, x: t.x, y: t.y, r: k.gear && !k.gear.arbors.length ? T.rim(t) + 1.2 : Math.max(z[0], z[1]) / 2, h: t.box || ['projector','cloth','screen'].includes(t.kind) ? z[2] : k.size[2], steep: lookOf(t.kind).steep || 0, front: !!lookOf(t.kind).front, sits: lookOf(t.kind).sits ? Math.atan2(-Math.cos(t.turn * Math.PI / 180), -Math.sin(t.turn * Math.PI / 180)) - (lookOf(t.kind).view?.[0] || 0) : null, down: lookOf(t.kind).view?.[1], hull: lookOf(t.kind).hull ? lookOf(t.kind).hull(id => T.value(t, id)).map(p => out(t, p)).map(p => [p[0], p[2], p[1]]) : null, more: k.gear ? beyond(t) : null, loud: loud(t.slot), pts: k.gear && k.gear.rim.length ? footprint(t, z) : lookOf(t.kind).sits ? [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([x, y]) => out(t, [x * z[0] / 2, 0, y * z[1] / 2])).map(p => [p[0], p[2]]) : null }; }), ...state.mics.map((m, i) => ({ id: 'm' + i, x: m[0], y: m[1], r: 5, h: m[2] + 4, aside: true }))]),
    spots: (X, Z) => { void X; void Z; const s = spots; return s; },
    /** the floor under what stands there, and where two things nearly meet: [x, y, cos, sin, w / 2, d / 2, r, low, high, whose] */
    obstacles() {
      if (!state) return [];
      const out = [];
      const cur = posed();
      if (!cur) return out;
      const all = T.bodies(cur);
      for (const b of all) {
        if (b.id[0] === 'g') {
          const sl = +b.id.slice(1);
          if (!standing(sl)) continue;
          const t = cur.things.find(q => q.slot === sl);
          if (!t) continue;
          const z = T.sizeOf(t);
          out.push({
            id: b.id, who: sl, kind: t.kind, x: b.x, y: b.y,
            size: z, span: Math.max(z[0], z[1], z[2]),
            flats: Solid.flats(b), dynamic: Boolean(grip && grip.pose?.(b.id)),
          });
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
      // Dynamic flying / thrown / carried bodies (from engine status)
      if (now?.bodies) {
        for (let i = 0; i < now.bodies.length; ++i) {
          const row = now.bodies[i];
          if (row[2] < -1) continue;
          const [px, pz, py] = location(row);
          const r = Math.max(6, row[13] || 10);
          out.push({
            id: row[1] >= 0 ? 'fly:' + row[1] + ':' + i : 'thrown:' + i,
            who: row[1] >= 0 ? row[1] : -1,
            kind: row[1] >= 0 ? (thing(row[1])?.kind || 'body') : 'thrown',
            x: px, y: py, size: [r * 2, r * 2, r * 2], span: r * 2,
            flats: [{ p: [[px, py]], r, lo: Math.max(0, pz - r), hi: pz + r, x: px, y: py, far: r }],
            dynamic: true,
          });
        }
      }
      if (now?.loose) {
        for (let i = 0; i < now.loose.length; ++i) {
          const [, lx, ly, lz, lr] = now.loose[i];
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
      if (!state) return { floor: [], near: [] }; const floor = [], close = new Set(), all = bodies().filter(b => b.id[0] !== 'g' || standing(+b.id.slice(1))), whose = b => (b.id[0] === 'g' ? +b.id.slice(1) : 100 + +b.id.slice(1));
      const one = (f, b, up = 0) => { const [p, q, , o] = f.p, l = q ? Math.hypot(q[0] - p[0], q[1] - p[1]) : 0; return [f.x - X, f.y - Z, l ? (q[0] - p[0]) / l : 1, l ? (q[1] - p[1]) / l : 0, l / 2, o ? Math.hypot(o[0] - p[0], o[1] - p[1]) / 2 : 0, f.r, f.lo + up, f.hi + up, whose(b)]; };
      const lifts = b => { const t = b.id[0] === 'g' && thing(+b.id.slice(1)), l = t && lookOf(t.kind).lift; return l && gave[t.slot] ? Math.max(0, l(gave[t.slot])) : 0; };
      for (const b of all) { const up = lifts(b); for (const f of Solid.flats(b)) { const low = f.lo > 2.5 ? f.lo + up : f.lo; if (low < 16) floor.push(one({ ...f, lo: 0 }, b, low)); } }
      const pair = []; all.forEach((a, i) => all.slice(i + 1).forEach(b => { for (const f of Solid.flats(a)) for (const g of Solid.flats(b)) { if (Math.hypot(f.x - g.x, f.y - g.y) > f.far + g.far + 7) continue; const d = Solid.apart(f, g); if (d < 7) pair.push([d, f, a, g, b]); } }));
      const near = []; for (const [, f, a, g, b] of pair.sort((x, y) => x[0] - y[0])) for (const [e, o] of [[f, a], [g, b]]) if (near.length < 8 && !close.has(e)) { close.add(e); near.push(one(e, o)); }
      return { floor, near };
    },
    solids(X, Z, small) {
      const list = []; if (G.optics) G.optics.length = 0; spots = []; waits = false; state = posed(); if (!state) return list; if (++seen % 120 === 0) sweep(asked, 240); P.list = list; P.spots = spots; P.room = room;
      const lift = state.cloth ? 0.16 : 0;
      if (state.cloth) { let b = [1e9, 1e9, -1e9, -1e9]; for (const t of state.things) { const r = T.reach(kindOf(t), t) + 14; b = [Math.min(b[0], t.x - r), Math.min(b[1], t.y - r), Math.max(b[2], t.x + r), Math.max(b[3], t.y + r)]; } if (b[0] < b[2]) list.push([own.cloth, mul(at((b[0] + b[2]) / 2 - X, 0.1, (b[1] + b[3]) / 2 - Z), size(b[2] - b[0], 1, b[3] - b[1])), 23, [0.36, 0.42, 0.40], 0]); }
      const asmElapsed = assembleAt >= 0 && !still ? (secs - assembleAt) : ASSEMBLE_DUR;
      if (assembleAt >= 0 && asmElapsed >= ASSEMBLE_DUR) assembleAt = -1;
      const frameStart = root.performance ? root.performance.now() : 0;
      let builtThisFrame = 0;
      for (let ti = 0; ti < state.things.length; ++ti) {
        const t = state.things[ti], row = carried(t.slot);
        if (!row && waiting(t.slot)) continue;
        if (room.isHidden?.('g' + t.slot)) continue;
        const k = kindOf(t), g = given(t, step), z = T.sizeOf(t);
        if (!row && small(t.x, t.y, Math.max(...z) * 0.6, z[2] / 2)) continue;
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
        P.meshes = meshes(t.kind); if (!wasMade && made[t.kind]) ++builtThisFrame; P.own = { kind: t.kind, one: t.slot, id: t.slot };
        if (row) {
          const [x, h, y] = location(row);
          P.M = mul(at(x - X, lift + h, y - Z), lies(...row.slice(6, 10)));
          g.floor = at(-X, lift, -Z);
          g.world = ([u, v, w]) => [0, 1, 2].map(i =>
            [x, h, y][i] + P.M[i] * u + P.M[4 + i] * v + P.M[8 + i] * w);
        } else P.M = asmSc < 0.999 ? mul(frame(t, X, Z, lift + up + asmDrop), size(asmSc, asmSc, asmSc)) : frame(t, X, Z, lift + up + asmDrop);
        if (row && (row[10] || row[11] || row[12])) waits = true;
        gave[t.slot] = g;
        const start = list.length;
        if (k.shoe && k.bodies.some(([name], i) => name.startsWith('wreck') && g.detached(i))) {
          if (carved.has(t.kind)) wreck(t, g);
          else section(...k.shoe);
        } else {
          const look = lookOf(t.kind);
          look.draw(P, g);
          if (look.moving?.(g)) waits = true;
        }
        if (root.S88RoomCables && !row) {
          P.meshes = own;
          root.S88RoomCables.draw(P,t,state,patch);
        }
        if (row) seat(start, [], P.M, lift);
      }
      if (state.thrown || Throw.flying()) { P.meshes = made.thrown || (made.thrown = Object.fromEntries(Object.entries(Throw.look.shapes(K)).map(([n, s]) => [n, room.mesh(s)]))); P.own = FLOWN; Throw.look.draw(P, { T, state, late: secs - heard, frame: M => mul(at(-X, lift, -Z), M) }); waits = waits || !!Throw.flying(); }
      const hot = l => 0.015 + 0.85 * Math.pow(l, 0.8);
      root.S88RoomCables?.lines(state,out,patch,(i,pts,c,glow,kind)=>{
        const lead = cord('lead'+i,pts,.48);
        lead.cable = i;
        list.push([lead.mesh,at(lead.at[0]-X,lift,lead.at[1]-Z),22,c,glow,null,CORDS]);
        if (glow && i>=0) {
          const [x,y,z] = pts[Math.floor((secs*5%1)*(pts.length-1))];
          list.push([own.ball,mul(at(x-X,y+lift,z-Z),size(.84)),22,kind==='note'?[1,.23,.01]:c,1,null,CORDS]);
        }
      },laidLine);
      state.strings.forEach((q, i) => {
        if (!standing(q[0]) || !standing(q[2])) return;
        const a = thing(q[0]), b = thing(q[2]); let c;
        if (q[5]) { const wa = wheel(a), wb = wheel(b); c = cord('b' + q.slice(0, 4), beltLine(out(a, wa), wa[3], out(b, wb), wb[3]), 0.3); }
        else { const id = 's' + q.slice(0, 4); c = cord(id, laidLine(id, 'g' + q[0], 'g' + q[2], endAt(q[0], 'out', q[1]), endAt(q[2], 'in', q[3]), [a.x, a.y], [b.x, b.y]), 0.36); }
        c.string = i; list.push([c.mesh, at(c.at[0] - X, lift, c.at[1] - Z), q[5] ? 22 : 26, q[5] ? [0.05, 0.05, 0.05] : i === chosenString ? [0.5, 0.3, 0.12] : [0.10, 0.085, 0.075], q[5] ? 0 : hot(loud(q[0]) * q[4] / 100) * (0.25 + q[4] / 133) + (i === chosenString ? 0.25 : 0), null, CORDS]);
      });
      if (draft && thing(draft.from)) { const a = thing(draft.from), c = cord('draft', cordLine(endAt(draft.from, 'out', draft.end), draft.to, [a.x, a.y], null), 0.4); list.push([c.mesh, at(c.at[0] - X, lift, c.at[1] - Z), 26, [0.5, 0.3, 0.12], 0.7, null, CORDS]); }
      const mid = state.things.length ? [state.things.reduce((s, t) => s + t.x, 0) / state.things.length, state.things.reduce((s, t) => s + t.y, 0) / state.things.length] : [0, 0];
      for (const i of state.mics.keys()) {
        if (room.isHidden?.('m' + i)) continue;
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
      if (now && now.bodies) for (const row of now.bodies) if (row[1] >= 0 && row[2] > -2) {
        const [, slot, form, , , , qx, qy, qz, qw, , , , r, parts = -1] = row;
        const t = thing(slot), look = t && lookOf(t.kind), l = look && (parts >= 0 ? look.piece : look.body); const member = t && parts >= 0 && kindOf(t).bodies?.[form]?.[0];
        const frame = member && member.startsWith('wreck');
        if ((!l && !frame) || (form >= 0 && !kindOf(t).bodies?.[form])) continue; /* (another thing stands there since the engine said so) */
        const [px, pz, py] = location(row);
        P.meshes = meshes(t.kind); P.own = { kind: t.kind, one: slot, id: slot }; P.M = mul(at(px - X, lift + pz, py - Z), lies(qx, qy, qz, qw));
        const start = list.length, b = { form: form < 0 ? '' : kindOf(t).bodies[form][0], r, ...(parts >= 0 ? { parts, boards: boards(kindOf(t).bodies[form], parts) } : {}) };
        if (frame && carved.has(t.kind) && !look?.members) {
          wreck(t, gave[slot] || given(t, step), form, parts);
          seat(start, [], P.M, lift);
          continue;
        }
        if (frame && !look?.members) {
          const stock = kindOf(t), first = Number(member.slice(5));
          stock.bodies[form].slice(1).forEach((q, i) => {
            if (parts >> i & 1) section(q, member === 'wreckbrass' ? 'brass' : stock.finishes?.[first + i] || 'maplePly');
          });
          if (look.surfaces) seat(start, b.boards, P.M, lift);
          continue;
        }
        l(P, b, gave[slot] || given(t, step));
        if (parts >= 0) seat(start, look.surfaces ? [] : b.boards, P.M, lift);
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
  const api = {
    /** the table as it is; what the engine says of it (M.status.tabletop, or null) and when */
    table(s) {
      if (kept !== s) dropFilms(s?.things || []);
      if (s?.things.some(t => lookOf(t.kind).optical)) G.optics ||= [];
      else if (G.optics) { G.optics = null; root.S88RoomOptics.release(room.gl); }
      if (G.video && kept && kept!==s) for (const t of kept.things) {
        const prefix = {projector:'beam',screen:'tv',glitch:'desk'}[t.kind];
        if (prefix && !s?.things.some(x=>x.kind===t.kind && x.slot===t.slot)) root.S88Host?.pictures()?.release(room.gl,prefix+t.slot);
      }
      G.video=s?.things.some(t=>['screen','glitch','projector'].includes(t.kind));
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
    world:out, patch(p) { patch=p; },
    leadAt(xy,reach,touch=false) {
      const [x,y] = xy;
      let panel, eye;
      for (const c of cords.values()) if (c.cable>=0)
        for (const p of c.pts.slice(4,-4)) {
          const [a,b,w] = room.at(p);
          if (w<=.5 || Math.hypot(a-x,b-y)>=reach) continue;
          if (!eye) {
            panel = root.S88RoomHand.panelAt(state,api,room,xy,touch);
            if (!panel) return c.cable;
            eye = room.ray(x,y).from;
          }
          if (Math.hypot(p[0]-eye[0],p[1]-eye[1],p[2]-eye[2]) < panel.distance)
            return c.cable;
        }
      return -1;
    },
    endAt, loud,
    /** the holes of a wheel of pegs as they are now, turning or not: { n, r, sign, at: [[x, h, y]] by step, spot(step), a (the angle of its step 0) }, or null */
    holes(slot) {
      const t = thing(slot); if (!t || !kindOf(t).pins || !LOOKS[t.kind]?.ring) return null; const q = rimOf(t, 0), k = kindOf(t), d = k.dials.find(o => o.id === 'GEAR'), l = lookOf(t.kind), [r, h] = l.ring(q.r);
      const at = l.drum != null ? (told(slot)?.[3 + l.drum] || 0) : q.at;
      const a = t.turn * Math.PI / 180 + q.sign * at * (d ? l.gears[t.set.GEAR == null ? Math.round(d.rest / 100 * 7) : Math.round(t.set.GEAR / 100 * 7)] : 1) * TAU / q.steps, spot = (step, high) => { const w = a - q.sign * step * TAU / q.steps, R = l.radius && high != null ? l.radius(q.r, high) : r; return [t.x + Math.cos(w) * R, h, t.y + Math.sin(w) * R]; }, n = l.radius ? T.meant(k.dials.find(o => o.id === 'TEETH'), t.set.TEETH ?? k.dials.find(o => o.id === 'TEETH').rest) : 0;
      return { n: q.steps, tracks: Array.from({ length: n }, (_, i) => Math.round((i + 0.5) / n * 100)), r, h, sign: q.sign, a, x: t.x, y: t.y, spot, at: Array.from({ length: q.steps }, (_, i) => spot(i)), pace: q.pace };
    },
    /** what of a thing is under a point of the canvas, by its own look: look.touch(up, t, only), where up(h) is the place on the thing h cm over the floor, [x, z] */
    touch(slot, px, py, only) {
      const t = state && thing(slot), l = t && lookOf(t.kind), locate = only === 'face' ? l?.faceAt : l?.touch; if (!locate) return null; const a = t.turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
      const up = h => { const f = room.floor(px, py, h); return f && [(f[0] - t.x) * c + (f[1] - t.y) * s, (f[1] - t.y) * c - (f[0] - t.x) * s]; }, whole = q => { if (q && (q.x == null || q.z == null)) { const p = up(q.y ?? kindOf(t).size[2]); if (p) [q.x, q.z] = p; } return q; }; // (where on the thing, whoever's look did not say so)
      return whole(locate.call(l, up, { slot: t.slot, roll: t.roll || null, lies: t.lies || [], at: id => T.value(t, id), px: room.state.unit / Math.max(1, room.state.view.d) }, only));
    },
    /** a part of a thing close to, by its own look: look.close(what, at, wide), so wide a piece of it. Quickly there */
    close(slot, what, at, wide) {
      const t = state && thing(slot), l = t && lookOf(t.kind); if (!l?.close) return; const q = l.close(what, at, wide), a = t.turn * Math.PI / 180;
      const b = a + (q.turn || 0); room.near(q.pts.map(p => out(t, p)).map(p => [p[0], p[2], p[1]]), Math.atan2(-Math.cos(b), -Math.sin(b)), q.pitch); // (turn: from which side one looks at it)
    },
    /** whether a thing has a near view: page.json's `near`, where a player touches it and how much is seen there */
    hasNear: slot => { const t = state && thing(slot); return !!(t && nearOf(t)); },
    /** whether a thing has controls to lock in to */
    canLock(slot) {
      const t = state && thing(slot);
      if (!t) return false;
      const k = kindOf(t);
      return Boolean(['desk', 'machine', 'synth', 'stepseq', 'drumgrid', 'looper', 'glitch', 'screen'].includes(t.kind)
        || t.seq || k?.dials?.length > 0 || k?.near || nearOf(t));
    },
    /** Compute square-on locked framing + pan bounds for any controllable device, and frame it. */
    lockFrame(slot, panX = 0, panY = 0, slowly = false) {
      const t = state && thing(slot);
      if (!t) return null;
      const vw = Math.max(320, room.state.w || 1366), vh = Math.max(320, room.state.h || 800);
      const phone = vw < 700;
      const k = kindOf(t), l = lookOf(t.kind);
      let at = [0, 80, 0], totalW = 60, totalH = 60, viewW = 60, viewH = 60, lean = 0, down = 20, from = 0;

      if (t.kind === 'desk') {
        const pose = { y: 79, z: 0, roll: 0.15 };
        totalW = T.stands?.deskWidth?.(root.S88?.song) || 120;
        totalH = 68;
        lean = Math.PI / 2 - pose.roll;
        down = phone ? 62 : 70;
        if (phone) {
          // ~3 strips at a time at >= 30 px/cm so all Mute/Solo/Pan/EQ/Fader targets are >= 44 px
          viewW = Math.min(totalW, Math.max(11.5, vw / 30));
          viewH = Math.min(totalH, 26);
          at = [0, pose.y - Math.sin(pose.roll) * 18, Math.cos(pose.roll) * 18];
        } else {
          viewW = Math.min(totalW, Math.max(58, vw / 11.5));
          viewH = Math.min(totalH, 68);
          at = [0, pose.y - Math.sin(pose.roll) * 2, Math.cos(pose.roll) * 2];
        }
      } else if (t.kind === 'machine') {
        const pose = root.S88RoomMachine?.LAB_POSE || { y: 89, z: 0, roll: 0.38 };
        totalW = 64; totalH = 68;
        lean = Math.PI / 2 - pose.roll;
        down = phone ? 52 : 62;
        if (phone) {
          // Fill phone width cleanly with >= 44 px targets (top header + plot + main knobs + presets)
          viewW = Math.min(totalW, Math.max(28, vw / 12.5));
          viewH = Math.min(totalH, 42);
          at = [0, pose.y - Math.sin(pose.roll) * -10, Math.cos(pose.roll) * -10];
        } else {
          viewW = 64; viewH = 68;
          at = [0, pose.y, pose.z];
        }
      } else if (t.kind === 'screen') {
        const val = id => T.meant(T.dial(k, id), T.value(t, id));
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
      const pts = [-1, 1].flatMap(i => [-1, 1].map(j => {
        const across = i * viewW * 0.5, up = j * viewH * 0.5;
        const back = up * Math.sin(lean);
        return [cx + across * c - back * s, cy - across * s - back * c, ch + up * Math.cos(lean)];
      }));
      room.setFocus?.('g' + slot, true);
      const pitchRad = Math.max(0.14, down * Math.PI / 180 - (vw < vh ? 0.1 : 0));
      room.near(pts, yaw, pitchRad, slowly);
      return { slot, panX: pxClamped, panY: pyClamped, maxPanX, maxPanY, viewW, viewH, totalW, totalH };
    },
    /** the near view of a thing: the place that is touched in the middle, and `wide` by `high` cm about it on the picture. slowly: carried there, not fetched */
    goNear(slot, slowly) {
      const t = state && thing(slot), near = t && nearOf(t); if (!near) return false; const v = room.state.view, narrow = room.state.w / room.state.h < 0.95, n = narrow ? { ...near, ...near.phone } : near;
      const l = lookOf(t.kind), a = t.turn * Math.PI / 180, face = n.from ?? (l.front ? 0 : l.sits ? -90 : null), now_ = v.yaw + (narrow ? Math.PI / 2 : 0); let yaw = face == null ? now_ : face * Math.PI / 180 - a; yaw -= Math.round((yaw - now_) / TAU) * TAU; // (the short way round)
      const c = Math.cos(yaw), s = Math.sin(yaw), [x, h, y] = out(t, n.at);
      // Frame the corners of a sloping plate in its own plane.
      const pts = [-1, 1].flatMap(i => [-1, 1].map(j => {
        const across = i * n.wide / 2, up = j * n.high / 2;
        const back = up * Math.sin(n.lean || 0);
        return [x + across*c - back*s, y - across*s - back*c, h + up*Math.cos(n.lean || 0)];
      }));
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
      miniSkip = opts?.crop?.skip ? new Set(opts.crop.skip) : null;
      const quiet = {
        v: id => { const d = T.dial(k, id); return d ? T.meant(d, d.rest) : 0; },
        at: id => { const d = T.dial(k, id); return d ? d.rest : 0; },
        loud: 0, wind: [0, 0], told: [], eased: () => 0, goes: () => 0, stroke: () => 1, body: () => null,
        secs, still: true, chosen: false, taken: '', rim: k.gear ? { at: 0, sign: 1, jam: false, steps: typeof k.gear.steps === 'number' ? k.gear.steps : 16, r: 9.2, arm: 9.2, teeth: 0, arbors: [], pace: 0 } : null,
        pins: k.pegs || [], dice: () => 0.5, age: 0, px: 4, eye: [0, 40, 80], slot: -1, insert:opts?.insert,
        box: k.id === 'synth' ? [60, 38, 14] : null,
        horn: k.id === 'synth' ? [52, -4, 0] : null,
        lies: [], made: (part) => k.made?.find(x => x.part === part)?.of?.[0] || '', keep: {}, dt: 0, more: () => 0, units: [],
      };
      // Use real `kind` in P.own so `lazy(P.own.kind, name)` resolves `LOOKS[kind].more` (e.g. slide, foot, axe, piano)!
      const localList = [];
      P.list = localList; P.spots = []; P.meshes = meshes(kind); P.own = { kind, one: -1, id: -1 };
      P.M = at(0, 0, 0);
      try { lookOf(kind).draw(P, quiet); } catch { /* preview fallback below */ }
      miniSkip = null;

      // Optional vertical crop (e.g. working end of Bow, Fingers, Foot, Picks): drop parts outside [cropY0, cropY1]
      const rootScaled = sc === 1 ? rootMatrix : mul(rootMatrix, size(sc, sc, sc));
      for (const row of localList) {
        if (cropY0 != null || cropY1 != null) {
          const [meshObj, m] = row;
          const v = meshObj?.v;
          if (v && v.length >= 8) {
            let maxY = -Infinity, minY = Infinity;
            for (let j = 0; j < v.length; j += 8) {
              const y = m[1] * v[j] + m[5] * v[j + 1] + m[9] * v[j + 2] + m[13];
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
      if (outList.length === startLen) {
        const [sx, sy, sz] = k.size || [24, 24, 24];
        const mFallback = mul(rootScaled, mul(at(0, sz * 0.5, 0), size(sx, sz, sy)));
        const col = k.id === 'piano' ? [0.02, 0.02, 0.025] : [0.22, 0.12, 0.06];
        outList.push([own.cloth, mFallback, MATERIAL.walnut ?? 20, col, 0, null, P.own]);
      }
      Object.assign(P, was);
    },
    /** exact cached local-space extreme vertices (26-direction hull) of a miniature (with optional crop) */
    miniatureBounds(kind, crop = null) {
      const l = lookOf(kind);
      const key = kind + '|' + (crop ? JSON.stringify(crop) : '');
      const cached = miniBoundsCache.get(key);
      if (cached && cached.look === l) return cached.pts;
      const tmp = [];
      api.miniature(kind, at(0, 0, 0), 1, tmp, crop ? { crop } : undefined);
      const dirs = [];
      for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) for (const dz of [-1, 0, 1]) {
        if (dx || dy || dz) dirs.push([dx, dy, dz, -Infinity, null]);
      }
      let any = false;
      for (const [meshObj, m] of tmp) {
        const v = meshObj?.v;
        if (!v || v.length < 8) continue;
        for (let j = 0; j < v.length; j += 8) {
          const x = m[0] * v[j] + m[4] * v[j + 1] + m[8] * v[j + 2] + m[12];
          const y = m[1] * v[j] + m[5] * v[j + 1] + m[9] * v[j + 2] + m[13];
          const z = m[2] * v[j] + m[6] * v[j + 1] + m[10] * v[j + 2] + m[14];
          any = true;
          for (let d = 0; d < dirs.length; ++d) {
            const q = dirs[d];
            const dot = q[0] * x + q[1] * y + q[2] * z;
            if (dot > q[3]) { q[3] = dot; q[4] = [x, y, z]; }
          }
        }
      }
      const pts = any ? dirs.map(q => q[4]).filter(Boolean) : null;
      miniBoundsCache.set(key, { look: l, pts });
      return pts;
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
    /** the line of sight through a point of the picture, and the eye, as places on the thing: { from, dir } */
    line(slot, x, y) { const t = state && thing(slot); if (!t) return null; const { from, dir } = room.ray(x, y), a = within(t, from), b = within(t, [from[0] + dir[0], from[1] + dir[1], from[2] + dir[2]]); return { from: a, dir: b.map((v, i) => v - a[i]) }; },
    eye(slot) { const t = state && thing(slot); return t ? within(t, room.eye()) : null; },
    /** how far a wheel of pegs has turned, in its own steps */
    step(slot) { const o = this.holes(slot), t = thing(slot); if (!o) return 0; const w = (o.sign * (o.a - t.turn * Math.PI / 180) / TAU * o.n) % o.n; return (w + o.n) % o.n; },
    size: slot => kindOf(thing(slot)).size, parts: () => Object.values(made).reduce((n, m) => n + Object.keys(m).length, 0),
  };
  /** as a snapshot says it stood: all of it at once, with nothing on its way (ui/room/camera.js) */
  G.take = q => { if (kept !== q.table) api.table(q.table); api.now(q.told, q.secs, 1000, false); };
  room.guests(G); return api;
}
// Take the muscles straight from the engine. Only the posture needs easing.
function singing(out, shapes, draw) {
  return {
    front: true, shapes, ends: { in: [], out: [out] },
    draw(P, t) {
      const a = t.told, broken = a[6] | 0, lips = a[1] || 0;
      P.light(...out, 14, 'sound', Math.min(.48, (a[5] || 0)*2));
      draw(P, {
        gape: (a[0] || 0)*Math.max(0, 1-1.25*lips), lips,
        tongue: a[2] || 0, nose: a[3] || 0, phone: a[9] | 0,
        yaw: t.eased(7), bass: t.eased(10),
        swell: t.eased(4), sway: t.eased(11), split: broken & 2, leak: broken & 1,
      }, t);
    },
  };
}
root.S88TableLook = look; root.S88TableStand = { make, boards, LOOKS, K, MATERIAL, COLOUR, singing };
})(window);
