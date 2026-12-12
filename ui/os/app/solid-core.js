// STELLATE 88 core: SOLID's pure part (roadmap 2.3; docs/STELLATE88.md 43.34): low-poly solids on MOTION's stage and
// timeline (motion-core.js). A solid is a mesh (the primitives, a lathe turned from a drawn profile, letters extruded
// from the machine's drawing strokes, the teapot, a chart drawn from numbers typed), sized, turned by its pose (r about
// Z, then rx about X, then ry about Y, as the DVE turns a picture: R = Ry Rx Rz), placed on the stage (z behind its
// plane), seen by a camera that goes round the stage's middle, lit by two lights and the room. Drawn with a depth
// buffer into the frame's palette indexes: FLAT (a shade a face), SMOOTH (a shade a corner, run across the face) or
// WIRE (its edges); a shade is a step of the colour's row of the palette (sixteen, dark to light), dithered between two
// steps if asked. The screen builds the mesh (SO.mesh) and loads it into the chip in the scene list (SO.encode, Q12);
// the chip turns, sees, lights and fills it in fixed point with the DVE's sines (SO.drawQ here is src/vse88/Motion.cpp
// written out, integer for integer), so a pose makes the same pixels everywhere. What it draws is counted for the
// chip's budget: corners, triangles and pixels. Defines window.S88Solid (and module.exports in node), and MO.solid.
(function (root) {
'use strict';
const MO = root.S88Motion || require('./motion-core.js'), DV = root.S88Dve || require('./dve.js'), R = root.S88Raster || require('./raster.js');
const SO = /** @type {S88SolidApi} */ ({});
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => v < lo ? lo : v > hi ? hi : v;
const turn = (/** @type {number} */ deg) => Math.round(deg * 1024 / 360), sin = (/** @type {number} */ a) => DV.sin(a) / 4096, cos = (/** @type {number} */ a) => DV.cos(a) / 4096;
// ======================================================================= meshes: { v: [[x, y, z]], f: [[i, j, k ...]] }
// (y up, a face's corners anticlockwise seen from outside; made to fit a ball of radius 1)
/** @param {number[][]} v @param {number[][]} f */
const mesh = (v, f) => ({ v, f });
SO.cube = () => mesh([[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].map(p => p.map(q => q * 0.577)),
  [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5]]);
// a profile [[radius, height]] (top first) turned about Y in n steps: a ring of corners a point, a point on the axis
// one corner; the faces between two rings
SO.turned = (prof, n) => {
  const v = [], f = [], at = /** @type {number[]} */ ([]);
  prof.forEach((/** @type {number[]} */ p) => { at.push(v.length); if (Math.abs(p[0]) < 1e-6) v.push([0, p[1], 0]); else for (let i = 0; i < n; ++i) { const a = Math.round(i * 1024 / n); v.push([p[0] * cos(a), p[1], p[0] * sin(a)]); } });
  for (let k = 0; k + 1 < prof.length; ++k) {
    const a = Math.abs(prof[k][0]) < 1e-6, b = Math.abs(prof[k + 1][0]) < 1e-6; if (a && b) continue;
    for (let i = 0; i < n; ++i) { const j = (i + 1) % n;
      if (a) f.push([at[k], at[k + 1] + j, at[k + 1] + i]); else if (b) f.push([at[k] + i, at[k] + j, at[k + 1]]); else f.push([at[k] + i, at[k] + j, at[k + 1] + j, at[k + 1] + i]); }
  }
  return mesh(v, f);
};
SO.ball = n => { const m = Math.max(2, n >> 1), p = []; for (let k = 0; k <= m; ++k) { const a = Math.round(k * 512 / m); p.push([k === 0 || k === m ? 0 : sin(a), cos(a)]); } return SO.turned(p, n); };
SO.tube = n => SO.turned([[0, 0.8], [0.6, 0.8], [0.6, -0.8], [0, -0.8]], n);
SO.cone = n => SO.turned([[0, 0.85], [0.7, -0.7], [0, -0.7]], n);
SO.ring = n => { const m = Math.max(3, n >> 1), v = [], f = [];
  for (let i = 0; i < n; ++i) for (let k = 0; k < m; ++k) { const a = Math.round(i * 1024 / n), b = Math.round(k * 1024 / m), r = 0.7 + 0.28 * cos(b); v.push([r * cos(a), 0.28 * sin(b), r * sin(a)]); }
  for (let i = 0; i < n; ++i) for (let k = 0; k < m; ++k) { const i2 = (i + 1) % n, k2 = (k + 1) % m; f.push([i * m + k, i * m + k2, i2 * m + k2, i2 * m + k]); }
  return mesh(v, f); };
// a tube along a curve (points [x, y] in the XY plane, a radius at each), m sides: the teapot's handle and spout
/** @param {number[][]} line @param {number[]} rad @param {number} m */
const swept = (line, rad, m) => {
  const v = [], f = [];
  line.forEach((p, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1]; const d = Math.hypot(tx, ty) || 1; tx /= d; ty /= d;
    for (let k = 0; k < m; ++k) { const q = Math.round(k * 1024 / m), c = cos(q) * rad[i], s = sin(q) * rad[i]; v.push([p[0] - ty * c, p[1] + tx * c, s]); }
  });
  for (let i = 0; i + 1 < line.length; ++i) for (let k = 0; k < m; ++k) { const k2 = (k + 1) % m; f.push([i * m + k, i * m + k2, (i + 1) * m + k2, (i + 1) * m + k]); }
  return mesh(v, f);
};
/** @param {number[][]} c four control points @param {number} n */
const bezier = (c, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [0, 1].map(k => u * u * u * c[0][k] + 3 * u * u * t * c[1][k] + 3 * u * t * t * c[2][k] + t * t * t * c[3][k]); });
/** @param {{ v: number[][], f: number[][] }[]} list */
const joined = list => { const v = /** @type {number[][]} */ ([]), f = /** @type {number[][]} */ ([]); for (const m of list) { const o = v.length; v.push(...m.v); f.push(...m.f.map(q => q.map(i => i + o))); } return mesh(v, f); };
/** @param {{ v: number[][], f: number[][] }} m fitted to a ball of radius 1 about its middle */
const fitted = m => {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const p of m.v) for (let k = 0; k < 3; ++k) { if (p[k] < lo[k]) lo[k] = p[k]; if (p[k] > hi[k]) hi[k] = p[k]; }
  const c = lo.map((q, k) => (q + hi[k]) / 2); let r = 1e-9;
  for (const p of m.v) r = Math.max(r, Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]));
  return mesh(m.v.map(p => p.map((q, k) => (q - c[k]) / r)), m.f);
};
// The teapot, low-poly, the graphics labs' old test object: its body and lid turned from the profile curves of the
// classic drawing (the rim, the body, the bottom; the lid and its knob), its handle and spout tubes along curves near it
SO.teapot = n => {
  const seg = Math.max(2, Math.round(n / 4));
  const body = bezier([[1.4, 2.4], [1.3375, 2.53], [1.4375, 2.53], [1.5, 2.4]], 2).concat(bezier([[1.5, 2.4], [1.75, 1.875], [2, 1.35], [2, 0.9]], seg).slice(1), bezier([[2, 0.9], [2, 0.45], [1.5, 0.225], [1.5, 0.15]], seg).slice(1), [[0, 0.15]]);
  const lid = [[0, 3.15]].concat(bezier([[0, 3.15], [0.8, 3.15], [0, 2.7], [0.2, 2.55]], seg).slice(1), bezier([[0.2, 2.55], [0.4, 2.4], [1.3, 2.4], [1.4, 2.4]], seg).slice(1)); // (out to the rim's inside, 1.4: no gap to see into the pot through)
  const m = Math.max(4, n >> 1), hl = bezier([[-1.55, 2.0], [-3.0, 2.0], [-3.0, 0.85], [-1.9, 0.6]], seg * 2), sl = bezier([[1.7, 0.75], [2.7, 0.85], [2.3, 2.05], [3.2, 2.4]], seg * 2);
  return fitted(joined([SO.turned(lid, n), SO.turned(body, n), swept(hl, hl.map(() => 0.13), m), swept(sl, sl.map((_, i) => 0.36 - 0.2 * i / (sl.length - 1)), m)]));
};
// letters extruded: each stroke of the line a box (the strokes MO.strokes draws with), half a letter's stroke deep
SO.letters = text => {
  const list = MO.strokes(String(text || 'S').slice(0, 8)).map((/** @type {number[]} */ q) => { const p = MO.strokeQuad(q, 0.95), d = 0.9;
    return mesh(p.map((/** @type {number[]} */ c) => [c[0], -c[1], -d]).concat(p.map((/** @type {number[]} */ c) => [c[0], -c[1], d])), [[3, 2, 1, 0], [4, 5, 6, 7], [1, 5, 4, 0], [2, 6, 5, 1], [3, 7, 6, 2], [0, 4, 7, 3]]); }); // (the stroke's corners go round the other way once y is turned up: its faces too, so they face out)
  return list.length ? fitted(joined(list)) : SO.cube();
};
// a lathe: the profile drawn ([[x, y]] on the stage: how far from the axis, how far down), top first
SO.lathe = (pts, n) => {
  const p = (pts && pts.length >= 2 ? pts : [[0, -40], [30, -30], [12, 0], [26, 30], [0, 40]]).map((/** @type {number[]} */ q) => [Math.abs(q[0]), -q[1]]);
  return fitted(SO.turned(p, n));
};
// MODEL: an item of the LIBRARY (solid-lib.js), by its name, or a model of one's own the song keeps (its mesh packed);
// one the library does not have is a cube
SO.model = shape => {
  const LIB = root.S88SolidLib || (typeof require === 'function' ? require('./solid-lib.js') : null), m = !LIB ? null : shape.mesh ? LIB.unpack(shape.mesh) : LIB.mesh(shape.item);
  return m && m.f.length ? mesh(m.v, m.f) : SO.cube();
};
// ======================================================================= CHART: business graphics, in 3D
// A chart is drawn from numbers typed as words ("SALES 12, RENT 7, ADS 4" or "12 7 4 9"): a PIE of thick bevelled
// wedges, one pulled out; BARS, bevelled boxes on a floor with a ruled back wall; a LINE, a ribbon through the
// values; an AREA, the ribbon down to the floor. Each slice, bar or stretch of ribbon is a piece of its own, the
// floor another: the chip gives a mesh one colour, so the screen sends a chart as one solid a piece (SO.pieces), all
// with the chart's keys, each slice its own row of the palette. They share the chart's middle (a pie's centre, the
// floor's), so they turn and move as one; GROW (a key's g, 0..1000) sizes them up one after another from there.
SO.CHARTS = ['PIE', 'BARS', 'LINE', 'AREA'];
SO.CHART_MAX = 8; // (numbers at most: a chart is nine pieces at most of a scene's sixteen solids)
SO.CHART_DATA = 'SALES 12, RENT 7, ADS 4, TAX 5';
SO.FLOOR = 24; // (the floor's colour: the greys' row)
// the numbers in words: [{ name, v }], at most eight, none below 0. With commas, each part is a number and its name;
// without, a name runs up to its number
SO.chartData = text => {
  const s = String(text == null ? '' : text).toUpperCase(), out = /** @type {{ name: string, v: number }[]} */ ([]);
  const val = (/** @type {string} */ t) => { const m = /^[$£€]?([-+]?(?:\d+\.?\d*|\.\d+))[%KM]?$/.exec(t); return m ? +m[1] : null; };
  const parts = s.split(/[,;\n]/);
  if (parts.length > 1) for (const part of parts) { const tk = part.trim().split(/\s+/).filter(Boolean), k = tk.findIndex(t => val(t) != null); if (k >= 0) out.push({ name: tk.filter((_, i) => i !== k).join(' '), v: /** @type {number} */ (val(tk[k])) }); }
  else { let name = /** @type {string[]} */ ([]); for (const t of s.split(/\s+/).filter(Boolean)) { const v = val(t); if (v == null) name.push(t); else { out.push({ name: name.join(' '), v }); name = []; } } }
  const l = out.slice(0, SO.CHART_MAX).map(q => ({ name: q.name.slice(0, 12), v: Math.max(0, isFinite(q.v) ? q.v : 0) }));
  return l.some(q => q.v > 0) ? l : [{ name: l.length ? l[0].name : '', v: 1 }];
};
// the colour of a chart's slice k: the chart's colour's row of the palette, then every third row on (from red: red,
// yellow, green, blue, magenta, orange ...), a bright step of it
SO.chartCol = (col, k) => { const row = col >= 32 ? (col - 32) >> 4 : 0; return 32 + ((row + 3 * k) % 14) * 16 + 12; };
// a closed piece built face by face, each face turned to face the way given (out of the piece)
const part = () => {
  const v = /** @type {number[][]} */ ([]), f = /** @type {number[][]} */ ([]);
  return { v, f, p: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => v.push([x, y, z]) - 1,
    face: (/** @type {number[]} */ q, /** @type {number[]} */ out) => { let x = 0, y = 0, z = 0; for (let i = 0; i < q.length; ++i) { const a = v[q[i]], b = v[q[(i + 1) % q.length]]; x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]); }
      f.push(x * out[0] + y * out[1] + z * out[2] < 0 ? q.slice().reverse() : q); } };
};
/** a box into a piece @param {ReturnType<typeof part>} P */
const boxInto = (P, /** @type {number} */ x0, /** @type {number} */ y0, /** @type {number} */ z0, /** @type {number} */ x1, /** @type {number} */ y1, /** @type {number} */ z1) => {
  const c = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]].map(q => P.p(q[0], q[1], q[2]));
  P.face([c[0], c[1], c[2], c[3]], [0, -1, 0]); P.face([c[4], c[5], c[6], c[7]], [0, 1, 0]); P.face([c[0], c[1], c[5], c[4]], [0, 0, -1]);
  P.face([c[1], c[2], c[6], c[5]], [1, 0, 0]); P.face([c[2], c[3], c[7], c[6]], [0, 0, 1]); P.face([c[3], c[0], c[4], c[7]], [-1, 0, 0]);
};
const TAU = Math.PI * 2, CH = 1.6; // (a bar's or the line's tallest, a bar's spacing 1)
// a chart's pieces, in its own units then fitted to the ball about its middle: [{ v, f, k (its slice; -1 the floor),
// grow (whether GROW sizes it) }]. steps: a whole pie's steps round
/** @param {string} style @param {{ name: string, v: number }[]} items @param {number} steps @param {number} pull */
const chartParts = (style, items, steps, pull) => {
  const out = /** @type {{ v: number[][], f: number[][], k: number, grow: boolean }[]} */ ([]);
  const keep = (/** @type {ReturnType<typeof part>} */ P, /** @type {number} */ k, /** @type {boolean} */ grow) => out.push({ v: P.v, f: P.f, k, grow });
  if (style === 'PIE') {
    const tot = items.reduce((s, q) => s + q.v, 0), T = 0.34, b = 0.07, top = T / 2, bot = -T / 2, live = items.filter(q => q.v > 0).length; let a = 0;
    items.forEach((q, k) => {
      if (q.v <= 0) return;
      const fr = q.v / tot, m = Math.max(1, Math.round(fr * steps)), a0 = a, a1 = a + fr * TAU, mid = (a0 + a1) / 2, off = pull === k + 1 && live > 1 ? 0.18 : 0; a = a1;
      const ox = Math.sin(mid) * off, oz = -Math.cos(mid) * off, P = part(), at = (/** @type {number} */ r, /** @type {number} */ g, /** @type {number} */ y) => P.p(ox + r * Math.sin(g), y, oz - r * Math.cos(g));
      const ct = P.p(ox, top, oz), cb = P.p(ox, bot, oz), I = [], O = [], B = [];
      for (let j = 0; j <= m; ++j) { const g = a0 + (a1 - a0) * j / m; I.push(at(1 - b, g, top)); O.push(at(1, g, top - b)); B.push(at(1, g, bot)); }
      for (let j = 0; j < m; ++j) { const g = a0 + (a1 - a0) * (j + 0.5) / m, rx = Math.sin(g), rz = -Math.cos(g);
        P.face([ct, I[j], I[j + 1]], [0, 1, 0]); P.face([I[j], I[j + 1], O[j + 1], O[j]], [rx, 1, rz]); P.face([O[j], O[j + 1], B[j + 1], B[j]], [rx, 0, rz]); P.face([cb, B[j], B[j + 1]], [0, -1, 0]); }
      P.face([ct, I[0], O[0], B[0], cb], [-Math.cos(a0), 0, -Math.sin(a0)]); P.face([ct, I[m], O[m], B[m], cb], [Math.cos(a1), 0, Math.sin(a1)]); // (the cut faces: out of the wedge, across its edges)
      keep(P, k, true);
    });
    return out;
  }
  const n = items.length, max = Math.max(...items.map(q => q.v)) || 1, half = n / 2, h = (/** @type {number} */ v) => Math.max(0.03, v / max * CH);
  // the floor and the back wall, ruled at the quarters
  const F = part(); boxInto(F, -half - 0.25, -0.12, -0.6, half + 0.25, 0, 0.62); boxInto(F, -half - 0.25, 0, 0.5, half + 0.25, CH * 1.08, 0.62);
  for (let r = 1; r <= 4; ++r) boxInto(F, -half - 0.2, CH * r / 4 - 0.03, 0.44, half + 0.2, CH * r / 4 + 0.03, 0.5);
  keep(F, -1, false);
  if (style === 'BARS') items.forEach((q, k) => {
    const x0 = -half + k + 0.19, x1 = x0 + 0.62, z0 = -0.31, z1 = 0.31, y = h(q.v), b = Math.min(0.07, y * 0.4), P = part();
    const B = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(c => P.p(c[0], 0, c[1])), M = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(c => P.p(c[0], y - b, c[1]));
    const U = [[x0 + b, z0 + b], [x1 - b, z0 + b], [x1 - b, z1 - b], [x0 + b, z1 - b]].map(c => P.p(c[0], y, c[1])), side = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]];
    P.face(B, [0, -1, 0]); P.face(U, [0, 1, 0]);
    for (let i = 0; i < 4; ++i) { const j = (i + 1) % 4; P.face([B[i], B[j], M[j], M[i]], side[i]); P.face([M[i], M[j], U[j], U[i]], [side[i][0], 1, side[i][2]]); }
    keep(P, k, true);
  });
  else { // a ribbon through the values (LINE), or down to the floor (AREA): a stretch a piece, cut upright where they meet
    const pts = n > 1 ? items.map((q, k) => [-half + k + 0.5, h(q.v)]) : [[-0.4, h(items[0].v)], [0.4, h(items[0].v)]], t = 0.14, d = 0.22;
    for (let k = 0; k + 1 < pts.length; ++k) {
      const [xa, ya] = pts[k], [xb, yb] = pts[k + 1], P = part(), lo = (/** @type {number} */ y) => style === 'AREA' ? 0 : y - t / 2, hi = (/** @type {number} */ y) => style === 'AREA' ? y : y + t / 2;
      const c = [[xa, lo(ya), -d], [xb, lo(yb), -d], [xb, hi(yb), -d], [xa, hi(ya), -d], [xa, lo(ya), d], [xb, lo(yb), d], [xb, hi(yb), d], [xa, hi(ya), d]].map(q => P.p(q[0], q[1], q[2]));
      const up = [-(yb - ya), xb - xa, 0];
      P.face([c[0], c[1], c[2], c[3]], [0, 0, -1]); P.face([c[4], c[5], c[6], c[7]], [0, 0, 1]); P.face([c[3], c[2], c[6], c[7]], up); P.face([c[0], c[1], c[5], c[4]], style === 'AREA' ? [0, -1, 0] : [-up[0], -up[1], 0]);
      P.face([c[0], c[3], c[7], c[4]], [-1, 0, 0]); P.face([c[1], c[2], c[6], c[5]], [1, 0, 0]);
      keep(P, 0, true);
    }
  }
  return out;
};
/** @type {Map<string, any>} */
const charts = new Map();
// a chart's numbers and its pieces, fitted together to the ball about its middle (made once a chart)
SO.chart = sh => {
  const style = SO.CHARTS.includes(sh.chart) ? sh.chart : 'PIE', steps = Math.max(12, clamp(sh.n | 0, 3, 24) * 4), pull = sh.pull == null ? 1 : sh.pull | 0, data = sh.data == null ? SO.CHART_DATA : String(sh.data);
  const key = style + ':' + steps + ':' + pull + ':' + data; let c = charts.get(key); if (c) return c;
  const items = SO.chartData(data), pieces = chartParts(style, items, steps, pull);
  let r = 1e-9; for (const p of pieces) for (const q of p.v) r = Math.max(r, Math.hypot(q[0], q[1], q[2]));
  for (const p of pieces) p.v = p.v.map(q => q.map(x => x / r));
  c = { style, items, pieces };
  if (charts.size > 32) charts.delete(/** @type {string} */ (charts.keys().next().value));
  charts.set(key, c); return c;
};
// how much of piece i (of n that grow) shows at GROW g: each in turn, a 1/n of the way each
const grownQ = (/** @type {number | undefined} */ g, /** @type {number} */ i, /** @type {number} */ n) => clamp((g == null ? 1000 : g) * n / 1000 - i, 0, 1);
// the solids a chart is sent to the chip as: a piece each, its colour, the chart's keys (a piece that grows sized by
// its share of each key's GROW)
SO.pieces = sh => {
  const c = SO.chart(sh), n = c.pieces.filter((/** @type {any} */ p) => p.grow).length; let gi = 0;
  return c.pieces.map((/** @type {any} */ p, /** @type {number} */ i) => {
    const g = p.grow ? gi++ : -1;
    return Object.assign({}, sh, { piece: i, col: p.k < 0 ? SO.FLOOR : SO.chartCol(sh.col | 0, p.k), keys: g < 0 ? sh.keys : sh.keys.map((/** @type {MotionKey} */ k) => Object.assign({}, k, { s: Math.round((k.s == null ? 100 : k.s) * grownQ(k.g, g, n)) })) });
  });
};
// a chart's GROW at t (sixteenths, a fraction allowed), 0..1000: its keys' g (none: 1000) between them, as the pose's
// numbers are
SO.growAt = (sh, t, notes) => {
  const ks = sh.keys.map((/** @type {MotionKey} */ k) => ({ t: clamp(Math.round(+k.t || 0), 0, 1 << 20), ease: Math.max(0, MO.EASES.indexOf(k.ease)), wait: k.wait ? 1 : 0, v: [clamp(Math.round(k.g == null ? 1000 : +k.g || 0), 0, 1000) * 256] }));
  return MO.keyedQ(ks, notes || [], Math.floor(t * 256), clamp(sh.vel | 0, 0, 100), 0)[0] / 256;
};
// a chart's mesh: its piece's (a piece sent to the chip), or every piece together (what it is, whole)
SO.chartMesh = sh => {
  const ps = SO.chart(sh).pieces, one = sh.piece == null ? null : ps[sh.piece | 0], m = one ? mesh(one.v, one.f) : joined(ps);
  return m.f.length ? m : SO.cube();
};
/** @type {Map<string, any>} */
const cache = new Map();
// a shape's mesh, with what drawing needs made once: each face's normal, each corner's (its faces', averaged), the
// edges (each once)
SO.mesh = shape => {
  const n = clamp(shape.n | 0, 3, 24), key = shape.kind + ':' + n + ':' + (shape.kind === 'LETTER' ? shape.text : shape.kind === 'LATHE' ? JSON.stringify(shape.pts || []) : shape.kind === 'MODEL' ? (shape.item || '') + ':' + (shape.mesh || '')
    : shape.kind === 'CHART' ? (shape.chart || '') + ':' + (shape.pull == null ? 1 : shape.pull | 0) + ':' + (shape.piece == null ? '*' : shape.piece | 0) + ':' + (shape.data == null ? SO.CHART_DATA : shape.data) : '');
  let m = cache.get(key); if (m) return m;
  m = shape.kind === 'BALL' ? SO.ball(n) : shape.kind === 'TUBE' ? SO.tube(n) : shape.kind === 'CONE' ? SO.cone(n) : shape.kind === 'RING' ? SO.ring(n) : shape.kind === 'LATHE' ? SO.lathe(shape.pts, n)
    : shape.kind === 'LETTER' ? SO.letters(shape.text) : shape.kind === 'TEAPOT' ? SO.teapot(n) : shape.kind === 'MODEL' ? SO.model(shape) : shape.kind === 'CHART' ? SO.chartMesh(shape) : SO.cube();
  m.fn = m.f.map((/** @type {number[]} */ f) => { // (a face's normal as the sum over its edges: good for any flat face)
    let x = 0, y = 0, z = 0; for (let i = 0; i < f.length; ++i) { const a = m.v[f[i]], b = m.v[f[(i + 1) % f.length]]; x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]); }
    const d = Math.hypot(x, y, z) || 1; return [x / d, y / d, z / d]; });
  m.vn = m.v.map(() => [0, 0, 0]);
  m.f.forEach((/** @type {number[]} */ f, /** @type {number} */ k) => { for (const i of f) for (let q = 0; q < 3; ++q) m.vn[i][q] += m.fn[k][q]; });
  m.vn = m.vn.map((/** @type {number[]} */ p) => { const d = Math.hypot(p[0], p[1], p[2]) || 1; return [p[0] / d, p[1] / d, p[2] / d]; });
  const seen = new Set(); m.e = [];
  for (const f of m.f) for (let i = 0; i < f.length; ++i) { const a = f[i], b = f[(i + 1) % f.length], id = a < b ? a + ':' + b : b + ':' + a; if (a !== b && !seen.has(id)) { seen.add(id); m.e.push([a, b]); } }
  m.tris = m.f.reduce((/** @type {number} */ s, /** @type {number[]} */ f) => s + f.length - 2, 0);
  if (cache.size > 64) cache.delete(/** @type {string} */ (cache.keys().next().value));
  cache.set(key, m); return m;
};
// a mesh in the chip's memory: a corner 6 bytes, a face 4
// (a chart: its pieces' meshes, and each piece past the first a solid of its own, its keys too: MO.bytes's 24 and 20)
SO.bytes = shape => {
  if (shape.kind === 'CHART' && shape.piece == null) return SO.pieces(shape).reduce((/** @type {number} */ n, /** @type {MotionShape} */ p, /** @type {number} */ i) => n + SO.bytes(p) + (i ? 24 + p.keys.length * 20 : 0), 0);
  const m = SO.mesh(shape); return m.v.length * 6 + m.f.length * 4;
};
// ======================================================================= the mesh in the scene list (43.34)
// (MO.encode's, after a solid's path): its corners, a count, each x, y, z then its normal's x, y, z (Q12: a ball of
// radius 1 is 4096); its faces, a count, each a count of corners (3..8), their places, then the face's normal (Q12);
// its edges, a count, each two corners
/** @param {number[]} out @param {MotionShape} shape */
SO.encode = (out, shape) => {
  const m = SO.mesh(shape), Lm = MO.LIMITS, q = (/** @type {number} */ v) => clamp(Math.round(v * 4096), -8192, 8192);
  const nv = Math.min(m.v.length, Lm.verts); out.push(nv);
  for (let i = 0; i < nv; ++i) out.push(q(m.v[i][0]), q(m.v[i][1]), q(m.v[i][2]), q(m.vn[i][0]), q(m.vn[i][1]), q(m.vn[i][2]));
  const fs = m.f.map((/** @type {number[]} */ f, /** @type {number} */ k) => [f, m.fn[k]]).filter((/** @type {any[]} */ x) => x[0].length >= 3 && x[0].length <= Lm.faceN && x[0].every((/** @type {number} */ i) => i < nv)).slice(0, Lm.faces);
  out.push(fs.length); for (const [f, n] of fs) out.push(f.length, ...f, q(n[0]), q(n[1]), q(n[2]));
  const es = m.e.filter((/** @type {number[]} */ e) => e[0] < nv && e[1] < nv).slice(0, Lm.edges); out.push(es.length); for (const e of es) out.push(e[0], e[1]);
};
// ======================================================================= the chip's half: turning, seeing, shading
// (src/vse88/Motion.cpp, integer for integer: the angles 1024ths of a turn, the sines the DVE's Q12, the stage in
// sixteenths of a pixel, the depth too)
const fdiv = MO.fdiv, turnQ = MO.turnQ, isin = DV.sin, icos = DV.cos;
const qmul = (/** @type {number} */ a, /** @type {number} */ b) => fdiv(a * b + 2048, 4096);
/** rows of R = Ry Rx Rz, Q12 (angles in 1024ths): az about Z first, then ax about X, then ay about Y */
SO.matQ = (az, ax, ay) => {
  const sx = isin(ax), cx = icos(ax), sy = isin(ay), cy = icos(ay), sz = isin(az), cz = icos(az), sxsz = qmul(sx, sz), sxcz = qmul(sx, cz);
  return [[qmul(cy, cz) + qmul(sy, sxsz), -qmul(cy, sz) + qmul(sy, sxcz), qmul(sy, cx)], [qmul(cx, sz), qmul(cx, cz), -sx], [-qmul(sy, cz) + qmul(cy, sxsz), qmul(sy, sz) + qmul(cy, sxcz), qmul(cy, cx)]];
};
/** @param {number[][]} m @param {number[]} p */
const mulQ = (m, p) => [0, 1, 2].map(r => fdiv(m[r][0] * p[0] + m[r][1] * p[1] + m[r][2] * p[2] + 2048, 4096));
// the palette's row a colour is in, as sixteen steps dark to light: 32 up, its hue's sixteen; below, the greys' (16..31)
SO.ramp = col => (col >= 32 ? 32 + (((col - 32) >> 4) << 4) : 16);
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
// what the chip is charged: a corner turned and seen 48, a triangle set up 160, a pixel 2 (FLAT) or 4 (SMOOTH), one
// more dithered, an edge's pixel 3, an edge set up 16
SO.COST = { corner: 48, tri: 160, flat: 2, smooth: 4, dither: 1, wire: 3, edge: 16, shape: 64 };
const FAR = 1 << 19, EDGE = 16384; // (the depth's and a corner's furthest, in sixteenths: a corner beyond is drawn from there)
// a solid drawn at its place into the frame, behind what the depth buffer (ctx.z, made here, the scene's) already
// holds: { px, cost, tris }. ctx.cam: the camera, the room and the lights now (MO.CAM_NUMS, Q8)
SO.drawQ = (bm, sh, at, ctx) => {
  const P = SO.COST, m = sh.mesh, W = bm.w, H = bm.h, cam = ctx.cam || [0, 0, 400 * 256, 20 * 256, 0, 0, 0, 0, 0, 0];
  if (!ctx.z) ctx.z = new Int32Array(W * H).fill(0x7FFFFFFF);
  const zb = ctx.z, eye = Math.min(4000, Math.max(64, fdiv(cam[2], 256))), ws = sh.w * at.s, D = 4096 * 3200;
  const T = SO.matQ(-at.turn, -turnQ(at.rx), turnQ(at.ry)), V = SO.matQ(0, -turnQ(cam[1]), -turnQ(cam[0])); // (the turn is clockwise on the screen, as MOTION's shapes turn; a tip brings its top toward the eye; the camera's pitch lifts it to look down, the tops of things toward it)
  const ox = fdiv(at.x, 16) - W * 8, oy = H * 8 - fdiv(at.y, 16), oz = fdiv(at.z, 16);
  // each corner: turned, sized, placed, seen: [screen x, screen y, depth] (null: at or behind the eye)
  const sv = m.v.map((/** @type {number[]} */ p) => {
    const q = mulQ(T, p), w = mulQ(V, [fdiv(q[0] * ws, D) + ox, fdiv(q[1] * ws, D) + oy, fdiv(q[2] * ws, D) + oz]), zc = eye * 16 + w[2];
    return zc < 128 ? null : [clamp(W * 8 + fdiv(w[0] * eye * 16, zc), -EDGE, EDGE), clamp(H * 8 - fdiv(w[1] * eye * 16, zc), -EDGE, EDGE), Math.min(FAR, zc)];
  });
  const lights = /** @type {{ d: number[], k: number }[]} */ ([]);
  for (const l of [[cam[4], cam[5], cam[6]], [cam[7], cam[8], cam[9]]]) { const lv = fdiv(l[2], 256); if (lv <= 0) continue; const a = turnQ(l[0]), e = turnQ(l[1]); lights.push({ d: [qmul(isin(a), icos(e)), isin(e), -qmul(icos(a), icos(e))], k: fdiv(Math.min(100, lv) * 4096, 100) }); }
  const amb = fdiv(clamp(fdiv(cam[3], 256), 0, 100) * 4096, 100);
  /** @param {number[]} n how bright a face that looks this way is (Q12, 0..4096) */
  const lit = n => { let v = amb; for (const l of lights) v += fdiv(l.k * Math.max(0, fdiv(n[0] * l.d[0] + n[1] * l.d[1] + n[2] * l.d[2], 4096)), 4096); return clamp(v, 0, 4096); };
  let px = 0, cost = P.shape + m.v.length * P.corner, tris = 0;
  const col = sh.col;
  if (sh.shade === 2) { // WIRE: the edges, nearer than what is there
    for (const e of m.e) { const a = sv[e[0]], b = sv[e[1]]; if (!a || !b) continue;
      if (Math.max(a[0], b[0]) < 0 || Math.min(a[0], b[0]) >= W * 16 || Math.max(a[1], b[1]) < 0 || Math.min(a[1], b[1]) >= H * 16) continue;
      const x0 = fdiv(a[0], 16), y0 = fdiv(a[1], 16), x1 = fdiv(b[0], 16), y1 = fdiv(b[1], 16), n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; let k = 0;
      R.walk(x0, y0, x1, y1, (/** @type {number} */ x, /** @type {number} */ y) => { const z = a[2] + fdiv((b[2] - a[2]) * k++, n) - 16; if (x >= 0 && y >= 0 && x < W && y < H && z <= zb[y * W + x]) { zb[y * W + x] = z; bm.px[y * W + x] = col; px++; } }); }
    return { px, cost: cost + m.e.length * P.edge + px * P.wire, tris: 0 };
  }
  const ramp = SO.ramp(col), gour = sh.shade === 1, dith = !!sh.dither, per = (gour ? P.smooth : P.flat) + (dith ? P.dither : 0);
  const vi = gour ? m.vn.map((/** @type {number[]} */ n) => lit(mulQ(T, n))) : null;
  m.f.forEach((/** @type {number[]} */ f, /** @type {number} */ fk) => {
    const fi = gour ? 0 : lit(mulQ(T, m.fn[fk]));
    for (let t = 1; t + 1 < f.length; ++t) {
      const a = sv[f[0]], b = sv[f[t]], c = sv[f[t + 1]]; if (!a || !b || !c) continue;
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (area <= 0) continue; // (its back, or edge on: a solid is closed; on the screen y is down, so a front face reads this way round)
      tris++; cost += P.tri;
      const xa = Math.max(0, fdiv(Math.min(a[0], b[0], c[0]) + 7, 16)), xb = Math.min(W - 1, fdiv(Math.max(a[0], b[0], c[0]) - 8, 16));
      const ya = Math.max(0, fdiv(Math.min(a[1], b[1], c[1]) + 7, 16)), yb = Math.min(H - 1, fdiv(Math.max(a[1], b[1], c[1]) - 8, 16));
      const ia = vi ? vi[f[0]] : fi, ib = vi ? vi[f[t]] : fi, ic = vi ? vi[f[t + 1]] : fi;
      for (let y = ya; y <= yb; ++y) for (let x = xa; x <= xb; ++x) {
        const qx = x * 16 + 8, qy = y * 16 + 8;
        const e0 = (b[0] - qx) * (c[1] - qy) - (b[1] - qy) * (c[0] - qx), e1 = (c[0] - qx) * (a[1] - qy) - (c[1] - qy) * (a[0] - qx), e2 = area - e0 - e1;
        if (e0 < 0 || e1 < 0 || e2 < 0) continue;
        const z = fdiv(e0 * a[2] + e1 * b[2] + e2 * c[2], area), i = y * W + x; if (z >= zb[i]) continue;
        zb[i] = z; const v = gour ? fdiv((e0 * ia + e1 * ib + e2 * ic) * 15, area) : ia * 15;
        bm.px[i] = ramp + clamp(dith ? fdiv(v + BAYER[(y & 3) * 4 + (x & 3)] * 256, 4096) : fdiv(v + 2048, 4096), 0, 15); px++;
      }
    }
  });
  return { px, cost: cost + px * per, tris };
};
MO.solid = SO;
root.S88Solid = SO;
if (typeof module !== 'undefined' && module.exports) module.exports = SO;
})(typeof window !== 'undefined' ? window : globalThis);
