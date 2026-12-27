// A SYNTH AS A SOLID THING (docs/ROOM-SYNTHS.md): its case, its panel, what stands on the panel, its keys, and the loudspeaker it is heard from.
// All of it is made from what ui/room/synth-panel.js measured on the rack's own page, never for one synth by hand.
//
// The panel lies in a frame of its own: x to the right, y out of it, z down it towards the player, in centimetres. A desk's panel slopes and
// its keys lie before it; a cabinet's stands up. How steep is found from the case's own size, which the song has (track.stands, `box`).
//
//   near    the picture is a bare panel, and each knob, cap, switch, jack and cord is a body on it, all of one shape drawn in one call
//   far     a small picture of the whole panel lies on the case: a few parts, whatever the synth
//   MOST    so many are near at a time: those that are largest on the screen. The others give their large pictures back
//
//   S88RoomSynth.shapes(K), .draw(P, t)   what ui/table/things/synth/look.js hands on; near(t): its near view
// Defines window.S88RoomSynth.
(function (/** @type {any} */ root) {
'use strict';
const TAU = Math.PI * 2, PRINT = 100, MOST = 3, CHEEK = 1.5, HORN = [34, 26, 48]; // PRINT: the material that is a picture (ui/tape-room.js)
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), Panel = () => root.S88RoomPanel;
let K = null;

// ---------------------------------------------------------------- shapes
const shape = () => ({ v: [], i: [] });
const corner = (m, p, n, u = 0, w = 0) => { m.v.push(p[0], p[1], p[2], n[0], n[1], n[2], u, w); return m.v.length / 8 - 1; };
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const across = (a, b) => { const q = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...q) || 1; return q.map(v => v / l); };
/** four corners as one flat face, whose front is where N points; uv one for each */
const face = (m, q, N, uv) => { const l = Math.hypot(...N) || 1, n = N.map(v => v / l), at = q.map((p, i) => corner(m, p, n, uv ? uv[i][0] : i & 1, uv ? uv[i][1] : i >> 1)); m.i.push(at[0], at[1], at[2], at[0], at[2], at[3]); };
/** a board whose upper edge follows LINE, [[z, y], ...] from the front to the back, from x0 to x1, its edges taken off by e */
function board(line, x0, x1, e = 0.18) {
  const m = shape(), low = 0, L = line.map(([z, y]) => [z, y]);
  for (const [x, s] of [[x0, -1], [x1, 1]]) for (let i = 0; i + 1 < L.length; ++i) { const [a, b] = [L[i], L[i + 1]]; face(m, [[x, low, a[0]], [x, low, b[0]], [x, b[1] - e, b[0]], [x, a[1] - e, a[0]]], [s, 0, 0]); }
  for (let i = 0; i + 1 < L.length; ++i) {
    const [a, b] = [L[i], L[i + 1]], n = [0, a[0] - b[0], b[1] - a[1]], up = Math.abs(n[1]) < 1e-6 ? [0, 0, a[1] > b[1] ? -1 : 1] : n;
    face(m, [[x0 + e, a[1], a[0]], [x1 - e, a[1], a[0]], [x1 - e, b[1], b[0]], [x0 + e, b[1], b[0]]], up);
    for (const [x, s] of [[x0, -1], [x1, 1]]) face(m, [[x, a[1] - e, a[0]], [x - s * e, a[1], a[0]], [x - s * e, b[1], b[0]], [x, b[1] - e, b[0]]], [s, up[1] ? 1 : 0, up[1] ? 0 : up[2]]);
  }
  const f = L[0], k = L[L.length - 1]; face(m, [[x0, low, f[0]], [x1, low, f[0]], [x1, f[1], f[0]], [x0, f[1], f[0]]], [0, 0, 1]); face(m, [[x0, low, k[0]], [x1, low, k[0]], [x1, k[1], k[0]], [x0, k[1], k[0]]], [0, 0, -1]);
  return m;
}
/** the knobs, r = 10: rings of [radius, height, how deep the flutes are there], N flutes, and what else is on it. From tools/blender/parts.py, whose
 *  pictures of them are on the racks' own pages. line: from where to where the white line runs; cap: a coloured disc; top: a metal inlay */
const F = 1, KNOBS = {
  flutes: { rings: [[10, 0], [10, 1.7], [9.3, 2.5], [7.45, 3.1], [6.95, 3.6, F], [6.5, 9.6, F], [6.4, 10.5], [5.8, 10.9], [0.01, 10.9]], n: 20, deep: 0.75, dark: true, top: [4.9, 11.1], line: [9.4, 5.2] },
  tall: { rings: [[10, 0], [10, 1.7], [9.3, 2.5], [7.8, 3.4], [7.35, 4.4, F], [6.95, 11.2, F], [6.3, 12.6], [0.01, 12.6]], n: 12, deep: 0.85, top: [5.62, 12.8], line: [9.5, 6.1] },
  selector: { rings: [[8.7, 0], [8.7, 2], [8.2, 2.5], [6, 2.9], [5.6, 9], [5, 9.9], [0.01, 9.9]], n: 0, deep: 0, bar: true, dark: true, line: [10.4, 3] },
  dial: { rings: [[10, 0], [10, 1.6], [9.2, 2.3], [7.3, 3.6], [6.6, 6], [6.35, 10.4], [5.6, 11.5], [0.01, 11.5]], n: 0, deep: 0, top: [4.98, 11.65], line: [9.6, 5.4] },
  ring: { rings: [[10, 0], [10, 2.4], [9.4, 3.1], [8, 3.2]], n: 0, deep: 0, metal: [[8, 3], [7.9, 10.3], [7.2, 11.1], [0.01, 11.1]], line: [7.5, 1.2], ink: [0.02, 0.02, 0.025] },
  knurl: { rings: [[10, 0], [10, 1.2], [9.8, 1.6, F], [9.25, 9.4, F], [8.6, 11], [7.7, 11.2], [0.01, 11.2]], n: 40, deep: 0.42, dark: true, cap: [7.55, 12], line: [9.4, 2.2] },
  ribs: { rings: [[9.9, 0], [9.9, 1], [9.6, 1.4, F], [9.4, 11.6, F], [8.3, 13.3], [0.01, 13.3]], n: 18, deep: 0.62, line: [9, 2.6] },
  lobes: { rings: [[10, 0], [10, 2.2], [8.1, 3.4, F], [7.65, 10.2, F], [6.8, 11.9, F], [0.01, 11.9]], n: 8, deep: 1.35, line: [9.6, 3.4] },
  dome: { rings: [[10, 0], [10, 1.4], [9.6, 1.8, F], [8.6, 10, F], [7.6, 11.4], [6, 12.4], [3.4, 13.1], [0.01, 13.3]], n: 24, deep: 0.62, line: [9.7, 3.2] },
  bell: { rings: [[10, 0], [10, 0.7], [8.4, 1.6], [7.2, 3], [6.85, 4.2, F], [6.6, 9.9, F], [5.5, 11.65], [0.01, 11.65]], n: 48, deep: 0.36, line: [9.7, 2.6] },
};
/** a turned thing with flutes in its side. N flutes, DEEP */
function fluted(rings, n, deep) {
  const m = shape(), seg = n ? Math.max(48, n * (n > 30 ? 3 : 4)) : 40, r = (q, a) => q[0] - (q[2] ? deep * (0.5 - 0.5 * Math.cos(a * n)) : 0), at = (q, a) => [Math.cos(a) * r(q, a), q[1], Math.sin(a) * r(q, a)];
  for (let k = 0; k + 1 < rings.length; ++k) {
    const p = rings[k], q = rings[k + 1], from = m.v.length / 8, rough = !!(p[2] || q[2]);
    for (let i = 0; i <= seg; ++i) {
      const a = i / seg * TAU, e = 1e-3, N = across(minus(at(q, a), at(p, a)), minus(rough ? at(p, a + e) : [Math.cos(a + e) * p[0], p[1], Math.sin(a + e) * p[0]], rough ? at(p, a - e) : [Math.cos(a - e) * p[0], p[1], Math.sin(a - e) * p[0]]));
      const out = N[0] * Math.cos(a) + N[2] * Math.sin(a) + N[1] < 0 ? N.map(v => -v) : N; corner(m, at(p, a), out, i / seg, p[1]); corner(m, at(q, a), out, i / seg, q[1]);
    }
    for (let i = 0; i < seg; ++i) { const b = from + i * 2; m.i.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
  }
  return m;
}
/** the line on a knob: a strip that lies on it from radius A in to radius B, pointing up the panel */
function mark(rings, a, b, wide = 0.55, metal) {
  const m = shape(), all = metal ? [...rings, ...metal] : rings, path = [], up = 0.14; let last = null;
  for (let k = 0; k + 1 < all.length; ++k) { const [p, q] = [all[k], all[k + 1]]; for (let i = 0; i <= 8; ++i) { const u = i / 8, r = p[0] + (q[0] - p[0]) * u, y = p[1] + (q[1] - p[1]) * u; if (r > a || r < b || y < 0.5) continue; if (last && Math.hypot(last[0] - r, last[1] - y) < 0.05) continue; path.push(last = [r, y]); } }
  for (let k = 0; k + 1 < path.length; ++k) { const [p, q] = [path[k], path[k + 1]], d = [q[1] - p[1], p[0] - q[0]], l = Math.hypot(...d) || 1, n = [0, d[1] / l, -d[0] / l], P = ([r, y]) => [y + n[1] * up, -r + n[2] * up]; const [A, B] = [P(p), P(q)]; face(m, [[-wide, A[0], A[1]], [wide, A[0], A[1]], [wide, B[0], B[1]], [-wide, B[0], B[1]]], n); }
  return m;
}
const disc = (r, y0, y1, seg = 40) => K.lathe([[r, y0], [r, y1 - 0.12], [r - 0.12, y1], [0.001, y1]], seg);
function shapes(k) {
  K = k; const { lathe, box, join, at, roll } = K, s = {
    cap: box(18, 7, 8, 1.1), capline: box(15, 0.3, 1.2, 0.05), pin: box(1, 1, 1, 0.12), thumb: box(11, 5, 10, 1.2),
    pane: box(1, 0.02, 1, 0.001), plate: box(30, 3, 53, 0.6), gap: join([box(15, 0.2, 31, 0.05), at(0, 1.6, 0)]), paddle: join([box(13, 17, 7, 1.6), at(0, 9.5, 0)], [box(18, 7, 9, 2), at(0, 18, 0)]),
    bat: join([lathe([[6.4, 0], [6.4, 1.6], [5.6, 2.2], [4.4, 2.6], [3.9, 3.4]], 24)]), stick: lathe([[1.7, 0], [2.1, 12], [2.9, 17], [2.6, 18.6], [1.2, 19.2], [0.001, 19.3]], 20),
    nut: lathe([[8.4, 0], [8.4, 1.6], [7.6, 2.2], [5.2, 2.2], [4.6, 1.2]], 6), collar: lathe([[6.9, 0], [6.9, 1.4], [6.2, 2], [4.2, 2], [3.6, 0.8]], 32), hole: lathe([[4.7, 0.9], [0.001, 0.9]], 24), banana: lathe([[8.4, 0], [8.4, 2.4], [7.6, 3.4], [4.2, 3.4], [3.4, 1.2]], 32), joint: box(15.5, 3, 15.5, 1),
    plug: lathe([[6.4, 1.4], [6.8, 2.4], [6.8, 10.4], [5.8, 12], [2.6, 13], [2.4, 18], [0.001, 18]], 24), bezel: lathe([[5.6, 0], [5.6, 1.1], [4.9, 1.6], [4.3, 1.6]], 28), dome: lathe([[4.3, 1.2], [4.0, 2.6], [2.9, 3.7], [1.4, 4.3], [0.001, 4.45]], 24),
    wheel: lathe([[0.001, -0.5], [0.94, -0.5], [1, -0.42], [1, 0.42], [0.94, 0.5], [0.001, 0.5]], 72),
    // the keys: 11.5 cm of each are seen. The middle of its far end is where it turns
    white: join([box(1, 1.5, 12.2, 0.12), at(0, -0.75, 6.1)]), black: join([box(1, 1.3, 7.6, 0.14), at(0, 0.45, 3.8)]),
    block: box(1, 1, 1, 0.004), horn: box(HORN[0], HORN[2], HORN[1], 0.45), baffle: box(HORN[0] - 2.8, HORN[2] - 2.8, 1, 0.3),
    // the loudspeaker, its foot in the middle
    rim: join([lathe([[12.4, 0], [12.4, 0.5], [11.9, 0.9], [11, 0.9], [10.8, 0.2]], 56), roll(Math.PI / 2)]), cone: join([lathe([[10.8, 0.2], [10.2, 0.75], [9.4, 0.3], [3.2, -3.4]], 56), roll(Math.PI / 2)]), dust: join([lathe([[3.3, -3.4], [2.8, -2.5], [1.6, -1.8], [0.001, -1.6]], 36), roll(Math.PI / 2)]),
    high: join([lathe([[4.4, 0], [4.4, 0.4], [4, 0.6], [2.4, 0.1], [1.5, 0.3], [0.7, 0.8], [0.001, 0.9]], 40), roll(Math.PI / 2)]), port: join([lathe([[3.2, 0.3], [2.6, 0.3], [2.3, -1.5]], 32), roll(Math.PI / 2)]), dark: join([lathe([[2.4, 0], [0.001, 0]], 32), roll(Math.PI / 2)]),
  };
  for (const [name, q] of Object.entries(KNOBS)) {
    s['k:' + name] = q.bar ? K.join([fluted(q.rings, 0, 0)], [box(4.6, 8.4, 19, 1.1), at(0, 6, -0.6)]) : fluted(q.rings, q.n, q.deep); s['l:' + name] = q.bar ? K.join([box(1.1, 0.24, 8.4, 0.06), at(0, 10.3, -5.6)]) : mark(q.rings, q.line[0], q.line[1], 0.55, q.metal || (q.cap && [[q.cap[0], q.cap[1]], [0.01, q.cap[1]]]));
    if (q.top) s['t:' + name] = disc(q.top[0], q.top[1] - 0.6, q.top[1]); if (q.metal) s['t:' + name] = K.lathe(q.metal, 48); if (q.cap) s['c:' + name] = disc(q.cap[0], q.cap[1] - 1, q.cap[1]);
  }
  return s;
}

// ---------------------------------------------------------------- one rack: its panel, and what is made for it. Two tracks with the same rack have the same
const sets = new Map(); let stamp = 0, wake = () => {};
/** where the panel is in a case BOX, and how large: { s (cm a pixel), cut (px: where the keys begin), a (how steep), y, z (its lower edge), tall } */
const stands = box => box[1] === root.S88Tabletop.stands.DEEP; // (a cabinet, not a desk's)
function lay(p, box) {
  const wide = box[0] - 2 * CHEEK, tall = stands(box), s = tall ? Math.min(wide / p.w, (box[2] - 2 * CHEEK) / p.h) : wide / p.w, keys = p.keys.length ? Math.min(...p.keys.map(k => k.y)) : p.h, cut = p.keys.length && keys > p.h * 0.55 ? keys - 5 : p.h, L = cut * s, desk = cut < p.h;
  if (tall) return { s, cut: p.h, L: p.h * s, a: Math.PI / 2, x: (p.w * s - wide) / 2, y: CHEEK, z: box[1] / 2 - 1.2, tall, desk: false };
  const y = desk ? 6.1 : 3, room = box[1] - (desk ? 12.6 : 0.6) - 0.8, a = Math.max(Math.asin(clamp((box[2] - 6) / L, 0.12, 0.98)), Math.acos(clamp(room / L, 0, 1))); return { s, cut, L, a, x: 0, y, z: box[1] / 2 - (desk ? 12.6 : 0.6), tall: false, desk };
}
const DIM = 0.52; // (a colour of the page is as bright as white paper under a strong lamp; here the lamp is the room's)
const lin = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), colours = new Map();
/** a colour of a style as one of light */
const colour = h => { let c = colours.get(h); if (!c) { const m = /^#(..)(..)(..)/.exec(h || ''); colours.set(h, c = m ? m.slice(1, 4).map(x => lin(parseInt(x, 16) / 255) * DIM) : [0.02, 0.02, 0.023]); } return c; };
const light = c => c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1, CREAM = [0.44, 0.42, 0.36], INK = [0.02, 0.02, 0.025], BLACK = [0.02, 0.02, 0.023];

/** the panel as a sheet with its buttons raised on it, its picture on all of it */
function sheet(p, l, bare) {
  const m = shape(), { s, cut } = l, X = x => (x - p.w / 2) * s, Z = y => (y - cut) * s, uv = (x, y) => [x / p.w, y / p.h], quad = (x0, y0, x1, y1, h) => face(m, [[X(x0), h, Z(y1)], [X(x1), h, Z(y1)], [X(x1), h, Z(y0)], [X(x0), h, Z(y0)]], [0, 1, 0], [uv(x0, y1), uv(x1, y1), uv(x1, y0), uv(x0, y0)]);
  quad(0, 0, p.w, cut, 0);
  if (bare) for (const b of p.parts) if (b.is === 'button') {
    const [x0, x1, y0, y1] = [b.x - b.w / 2, b.x + b.w / 2, b.y - b.h / 2, b.y + b.h / 2], e = Math.min(1.6, b.w / 6, b.h / 6), h = b.high * s, g = h - e * s * 0.7; if (y1 > cut) continue; quad(x0 + e, y0 + e, x1 - e, y1 - e, h);
    // (its sides have the colour that is just inside its edge)
    const side = (ax, ay, bx, by, n) => { const i = 2.4, c = (x, y) => uv(clamp(x, x0 + i, x1 - i), clamp(y, y0 + i, y1 - i)), q = [c(ax, ay), c(bx, by)], T = (x, y) => [clamp(x, x0 + e, x1 - e), clamp(y, y0 + e, y1 - e)], [a, d] = [T(ax, ay), T(bx, by)];
      face(m, [[X(ax), 0, Z(ay)], [X(bx), 0, Z(by)], [X(bx), g, Z(by)], [X(ax), g, Z(ay)]], n, [q[0], q[1], q[1], q[0]]); face(m, [[X(ax), g, Z(ay)], [X(bx), g, Z(by)], [X(d[0]), h, Z(d[1])], [X(a[0]), h, Z(a[1])]], [n[0], 0.8, n[2]], [q[0], q[1], q[1], q[0]]); };
    side(x0, y1, x1, y1, [0, 0, 1]); side(x1, y0, x0, y0, [0, 0, -1]); side(x1, y1, x1, y0, [1, 0, 0]); side(x0, y0, x0, y1, [-1, 0, 0]);
  }
  return m;
}
/** the case: two cheeks of wood, and between them the box that the panel closes */
function cases(l, box) {
  const [W, D, H] = box, w = W / 2, back = -D / 2, front = D / 2, top = l.y + Math.sin(l.a) * l.L, far = Math.max(back + 0.5, l.z - Math.cos(l.a) * l.L), up = 0.75, out = {};
  if (l.tall) {
    const edge = [[front, H], [back, H]], gap = -2 * l.x, high = H - 2 * CHEEK - l.L; // (what the rack does not fill is closed with a plain plate)
    out.wood = K.join([board(edge, -w, -w + CHEEK)], [board(edge, w - CHEEK, w)], [K.box(W - CHEEK * 2, CHEEK, D, 0.1), K.at(0, CHEEK / 2 - 0.1, 0)], [K.box(W - CHEEK * 2, CHEEK, D, 0.1), K.at(0, H - CHEEK / 2, 0)]);
    out.inside = K.join([K.box(W - CHEEK * 2, H - 1, D - 3, 0.05), K.at(0, H / 2, -1.2)], ...(gap > 0.3 ? [[K.box(gap - 0.1, H - 2 * CHEEK, 1, 0.08), K.at(w - CHEEK - gap / 2, H / 2, front - 1.7)]] : []), ...(high > 0.3 ? [[K.box(W - CHEEK * 2, high - 0.1, 1, 0.08), K.at(0, H - CHEEK - high / 2, front - 1.7)]] : [])); return out;
  }
  const line = l.desk ? [[front, 4.6], [front - 0.8, 5.4], [l.z + 0.6, 5.6 + up], [l.z, l.y + up], [far, top + up], [back, top + up]] : [[front, l.y + up * 0.6], [l.z, l.y + up], [far, top + up], [back, top + up]];
  out.wood = K.join([board(line, -w, -w + CHEEK)], [board(line, w - CHEEK, w)], ...(l.desk ? [[K.box(W - CHEEK * 2, 3.6, 1.6, 0.25), K.at(0, 1.8, front - 0.9)]] : []));
  const low = 0.3, floor = l.desk ? [[front - 1.7, 2.6], [l.z, 2.6], [l.z - 0.01, l.y - low]] : [[front - 0.1, l.y - low], [l.z, l.y - low]]; out.inside = board([...floor, [far, top - low], [back + 0.2, top - low]], -w + CHEEK, w - CHEEK, 0.02); return out;
}
/** every cord as it hangs before the panel, those of one colour together: [colour, shape] */
function hanging(p, l) {
  const by = new Map(), { s, cut } = l; for (const c of p.cords) { const a = [(c.a[0] - p.w / 2) * s, 0.9, (c.a[1] - cut) * s], b = [(c.b[0] - p.w / 2) * s, 0.9, (c.b[1] - cut) * s], d = Math.hypot(a[0] - b[0], a[2] - b[2]), sag = Math.min(9, 1.6 + d * 0.22), out = 1 + Math.min(4, d * 0.09), pts = [];
    for (let i = 0; i <= 14; ++i) { const u = i / 14, q = 4 * u * (1 - u), e = Math.min(1, 6 * Math.min(u, 1 - u)); pts.push([a[0] + (b[0] - a[0]) * u, a[1] + out * (0.35 * e + 0.65 * q), a[2] + (b[2] - a[2]) * u + sag * q]); } if (!by.has(c.colour)) by.set(c.colour, []); by.get(c.colour).push([K.tube(pts, 0.19, 8)]); }
  return [...by].map(([k, v]) => [colour(k), K.join(...v)]);
}
function setFor(key, song, t, box) {
  let q = sets.get(key); if (q) return q; q = { key, p: null, far: null, near: null, asked: '', cases: new Map(), used: stamp, failed: false }; sets.set(key, q);
  Panel().measure(song, t).then(p => { if (!p) { q.failed = true; return null; } q.p = p; q.asked = 'far'; wake(); return Panel().picture(p, { scale: Math.min(1, 640 / p.w) }); }).then(c => { q.far = c; q.asked = ''; wake(); }).catch(e => { q.failed = true; root.console.error('synth', key, e); }); return q;
}
/** its large picture, asked for when it is near */
const sharpen = (q, wide) => { if (q.near || q.asked || q.failed || !q.p) return; q.asked = 'near'; Panel().picture(q.p, { scale: Math.min(wide, 4096 / q.p.w, 4096 / q.p.h), bare: true }).then(c => { q.near = c; q.asked = ''; wake(); }).catch(e => { q.asked = 'never'; root.console.error('synth', q.key, e); }); };
/** a picture as the room has it: put there once, and again when the room was made anew */
const put = (room, q, name) => { const c = q[name]; if (!c) return null; const has = q[name + 'In']; if (has && has.tex) return has.tex; return (q[name + 'In'] = room.picture(c)).tex; };
const fits = (room, q, box) => {
  const key = box.join(); let c = q.cases.get(key); if (c && c.room === room) return c; const l = lay(q.p, box), made = cases(l, box);
  c = { room, l, wood: room.mesh(made.wood), inside: room.mesh(made.inside), plain: room.mesh(sheet(q.p, l, false)), bare: null, cords: null, keys: null, box }; q.cases.set(key, c); return c;
};

// ---------------------------------------------------------------- what its knobs are set to
let values = new Map(), of = null;
/** where on its way each thing on track T's panel stands: node|param -> its value. The song is another one whenever it has changed */
const valuesOf = (song, t) => {
  if (of !== song) { of = song; values = new Map(); } let v = values.get(t); if (v) return v; v = { at: new Map(), wheel: new Map(), key: Panel().key(song, t) }; const drums = root.S88Hosts.at(song, t)?.kind === 'drums';
  for (const p of root.S88Hosts.params(song, t)) { v.at.set((drums ? p.module : p.node) + '|' + (drums ? p.label : p.param), p.value); v.wheel.set(p.key, p.value); } values.set(t, v); return v;
};

// ---------------------------------------------------------------- drawn
const lined = new Map();
/** which of them are near: the largest on the screen */
const nearest = (slot, big, now) => { lined.set(slot, { big, now }); let n = 0; for (const [k, q] of lined) { if (now - q.now > 0.5 && k !== slot) { lined.delete(k); continue; } if (k !== slot && q.big > big) ++n; } return n < MOST; };
/** M · a place, a turn about y, and a size, at once: there are hundreds of them a frame */
const placed = (M, x, y, z, a, sx, sy = sx, sz = sx) => { const c = Math.cos(a), s = Math.sin(a), m = new Float32Array(16); for (let i = 0; i < 3; ++i) { const X = M[i], Y = M[4 + i], Z = M[8 + i]; m[i] = (X * c + Z * s) * sx; m[4 + i] = Y * sy; m[8 + i] = (Z * c - X * s) * sz; m[12 + i] = X * x + Y * y + Z * z + M[12 + i]; } m[15] = 1; return m; };
const FLAT = [DIM, DIM, DIM], UP = [0.95, 0.95, 0.95], WALNUT = [0.2, 0.1, 0.052], METAL = [0.62, 0.63, 0.65];

function draw(P, t) {
  ++stamp; wake = P.woke; const S = root.S88Tabletop.stands, song = root.S88.song, who = S.at(song, t.slot)[0], box = t.box, N = root.S88TableStand.MATERIAL, M = P.M, list = P.list, room = P.room; if (!box) return;
  const v = who == null ? null : valuesOf(song, who), q = v && v.key ? setFor(v.key, song, who, box) : null; if (q) q.used = stamp;
  speaker(P, t, N); if (!q || !q.p) { P.part('block', 'walnut', WALNUT, { y: box[2] / 2, size: [box[0], box[2], box[1]] }); return; }
  const c = fits(room, q, box), l = c.l, p = q.p, big = room.state.unit / Math.max(20, Math.hypot(t.eye[0], t.eye[1] - box[2] / 2, t.eye[2] - box[1] / 2)) * box[0], // (how wide it is on the screen, in pixels)
     close = big > 300 && nearest(t.slot, big, t.secs); if (close) sharpen(q, root.devicePixelRatio > 1.5 || big > 1100 ? 2 : 1.4);
  const near = close && put(room, q, 'near'), tex = near || put(room, q, 'far'), own = { kind: 'synth ' + q.key + (near ? ' near' : ''), one: t.slot, id: t.slot };
  if (near && !c.bare) { c.bare = room.mesh(sheet(p, l, true)); c.cords = hanging(p, l).map(([k, m]) => [k, room.mesh(m)]); }
  const B = K.mul(K.mul(M, K.at(l.x, l.y, l.z)), K.roll(l.a)), add = (m, A, mat, col, glow, how) => list.push([m, A, mat, col, glow || 0, tex, own, how]);
  add(c.wood, M, N.walnut, WALNUT); add(c.inside, M, 3, BLACK); if (tex) add(near ? c.bare : c.plain, B, PRINT, l.tall ? UP : FLAT);
  if (near) { for (const [k, m] of c.cords) add(m, B, 22, k); furnish(P, q, c, B, v, N, t); } keys(P, c, p, l, M, N, t);
}
let nth = 0;
/** what stands on the panel, each where the page has it */
function furnish(P, q, c, B, v, N, t) {
  const { p, l } = { p: q.p, l: c.l }, { s, cut } = l, half = p.w / 2, list = P.list, S = P.meshes, id = t.slot; nth = 0;
  const add = (kind, m, M, mat, col, glow, how) => { list.push([m, M, mat, col, glow || 0, null, kind, how]); }, own = (kind) => ({ kind: 'on ' + kind, one: id * 4096 + ++nth, id });
  for (const e of p.parts) {
    const x = (e.x - half) * s, z = (e.y - cut) * s; if (e.y > cut) continue; const value = e.node == null ? undefined : v.at.get(e.node + '|' + e.param), u = value === undefined ? e.u : Panel().along(value, e);
    if (e.is === 'knob') {
      const name = KNOBS[e.model] ? e.model : 'flutes', K_ = KNOBS[name], o = own('knob ' + name), A = placed(B, x, 0, z, (-135 + 270 * u) * Math.PI / 180, e.r * s / 10), body = colour(e.cap), lit = K_.ink || (light(K_.dark ? BLACK : body) > 0.2 ? INK : CREAM);
      add(o, S['k:' + name], A, 3, K_.dark ? BLACK : body); add(o, S['l:' + name], A, N.paper, lit); if (S['t:' + name]) add(o, S['t:' + name], A, K_.top && K_.dark ? N.metal : N.aluminium, K_.top && K_.dark ? body : METAL); if (S['c:' + name]) add(o, S['c:' + name], A, 3, body);
    } else if (e.is === 'fader') {
      if (e.matrix) { const o = own('pin'); add(o, S.pin, placed(B, x, 0.12, z, 0, 11.6 * s, 4.25 * s, 9.2 * s), N.lacquer, colour(e.cap)); continue; }
      const px = e.lies ? e.from[0] + (e.to[0] - e.from[0]) * u : e.x, py = e.lies ? e.y : e.from[1] + (e.to[1] - e.from[1]) * u, o = own('fader'), body = colour(e.cap), A = placed(B, (px - half) * s, 0, (py - cut) * s, e.lies ? Math.PI / 2 : 0, s);
      add(o, S.cap, placed(A, 0, 4, 0, 0, 1), N.lacquer, body, 0, [0.7]); add(o, S.capline, placed(A, 0, 7.5, 0, 0, 1), N.paper, light(body) > 0.2 ? INK : CREAM);
    } else if (e.is === 'lever' || e.is === 'slide') {
      const on = value === undefined ? e.on : value > 0.5 * (e.scale || 1); if (e.is === 'slide') { const o = own('slide'); add(o, S.thumb, placed(B, x, 0.1, z, 0, s), N.lacquer, colour(e.cap)); continue; }
      const o = own('lever'), A = placed(B, x, 0, z, 0, s * e.k); add(o, S.bat, A, N.chrome, METAL); add(o, S.stick, K.mul(placed(A, 0, 1.6, 0, 0, 1), K.roll(on ? -0.54 : 0.54)), N.chrome, METAL);
    } else if (e.is === 'glass') { if (e.window) add(own('glass'), S.pane, placed(B, x, 0.03, z, 0, e.w * s, 1, e.h * s), N.rubber, [0.004, 0.004, 0.005]);
    } else if (e.is === 'paddle') {
      const o = own('paddle'), on = value === undefined ? e.on : value > 0.5 * (e.scale || 1), A = placed(B, x, 0, z - 2 * s, 0, s); add(o, S.plate, A, N.aluminium, METAL); add(o, S.gap, A, 8, [0, 0, 0]); add(o, S.paddle, K.mul(placed(A, 0, -1, 0, 0, 1), K.roll(on ? -0.42 : 0.42)), 3, colour(e.cap));
    } else if (e.is === 'jack') {
      const o = own('jack ' + e.kind), A = placed(B, x, 0, z, 0, s * (e.kind === 'banana' ? 0.9 : 1)); if (e.kind === 'banana') add(o, S.banana, A, N.lacquer, colour(e.cap)); else if (e.kind === 'joint') add(o, S.joint, A, 3, BLACK); else add(o, e.kind === 'small' ? S.collar : S.nut, A, N.chrome, METAL); add(o, S.hole, A, 8, [0, 0, 0]);
    } else if (e.is === 'lamp') {
      const o = own('lamp'), k = Math.max(e.w, e.h) * s / 10, A = placed(B, x, 0, z, 0, k), col = colour(e.colour); add(o, S.bezel, A, N.chrome, METAL); add(o, S.dome, A, N.lacquer, col.map(a => a * (e.on ? 1 : 0.22)), e.on ? 0.8 : 0);
    } else if (e.is === 'wheel') {
      const o = own('wheel'), r = e.h * s * 0.56, turned = ((v.wheel.get(e.key) ?? 0) - e.min) / ((e.max - e.min) || 1) - 0.5, A = K.mul(placed(B, x, -r * 0.62, z, 0, 1), K.tip(Math.PI / 2)); add(o, S.wheel, K.mul(K.mul(A, K.turn(turned * 1.6)), K.size(r, e.w * s * 0.62, r)), N.lacquer, [0.32, 0.3, 0.25], 0, [0.8]);
    }
  }
}
/** the keys before the panel, each turning about its far end */
function keys(P, c, p, l, M, N, t) {
  if (!l.desk) return; const S = P.meshes, half = p.w / 2, own = { kind: 'synth keys ' + p.keys.length, one: t.slot, id: t.slot }, y = 5.9, z = l.z + 0.35;
  for (const k of p.keys) { const down = t.down ? t.down(k.note) : 0, A = K.mul(placed(M, (k.x + k.w / 2 - half) * l.s, y, z, 0, 1), K.roll(down * 0.055)); P.list.push([k.black ? S.black : S.white, placed(A, 0, 0, 0, 0, k.w * l.s - 0.09, 1, 1), k.black ? 3 : N.ivorySubstitute, k.black ? [0.012, 0.012, 0.013] : [0.4, 0.385, 0.335], 0, null, own]); }
}
/** the loudspeaker: a closed box of its own, whose cone goes as the engine says */
function speaker(P, t, N) {
  const h = t.horn, [w, d, high] = HORN, out = (t.told[1] || 0) * 0.7;
  P.in({ x: h[0], z: h[1], turn: h[2] * Math.PI / 180 }, () => {
    P.part('horn', 'walnut', WALNUT, { y: high / 2 }); P.part('baffle', 'dark', [0.03, 0.03, 0.033], { y: high / 2, z: d / 2 - 0.4 });
    const f = d / 2 + 0.12; P.part('rim', 'aluminium', METAL, { y: 17, z: f }); P.part('cone', 'paper', [0.035, 0.034, 0.034], { y: 17, z: f + out }); P.part('dust', 'paper', [0.05, 0.05, 0.05], { y: 17, z: f + out }); P.part('high', 'dark', [0.05, 0.05, 0.055], { y: 36.5, z: f }); for (const x of [-10.5, 10.5]) { P.part('port', 'dark', BLACK, { x, y: 36.5, z: f }); P.part('dark', 'flat', [0, 0, 0], { x, y: 36.5, z: f + 0.05 }); }
  }); void N;
}
/** what is seen of it from near: all of the panel */
const view = t => { const [w, d, h] = t.box, up = stands(t.box); return { at: up ? [0, h / 2 + 10, d / 2] : [0, h * 0.42, d * 0.17], wide: w * 1.04, high: up ? h + 6 : h * 0.86 + d * 0.98, from: 0, down: up ? (h < 40 ? 14 : 4) : 44, phone: { wide: w * 0.62 } }; };
root.S88RoomSynth = { shapes, draw, view, lay, KNOBS, get sets() { return sets; } };
})(window);
