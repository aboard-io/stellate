// STELLATE 88 core: PAINT's shape tools (docs/STELLATE88.md 43.18): LINE, CURVE, BOX and SOLID BOX, OVAL and SOLID OVAL
// (TV ROUND: a circle that is round on the television), SHAPE (a freehand shape, closed and filled), AIRBRUSH, and the
// patterned fills DITHER and GRADIENT. Each is a pure tool (os/app/paint.js, PT.tool): the frame's pixels, the
// pointer's points and what it is given in, the pixels changed in place, integers only, so the preview and the stroke
// replayed from its points (paint.stroke) are the same pixels in every browser. Outlines are the brush stamped along
// the shape in the draw mode (raster.js R.stamp); fills are the colour. The geometry is plain functions
// (A.paint.shapes, and module.exports in node, so tests/paint-shapes.test.mjs runs it with raster.js and nothing else).
(function (root) {
'use strict';
const R = root.S88Raster;
const SH = /** @type {PaintShapesApi} */ ({});
const fdiv = (/** @type {number} */ a, /** @type {number} */ b) => Math.floor(a / b); // (exact: both whole, |a| < 2^53)
const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));
// ======================================================================= integers
// the whole square root, exact (the float's guess put right by whole numbers, so no library can make it differ)
SH.isqrt = n => {
  if (!(n > 0)) return 0;
  let r = Math.floor(Math.sqrt(n));
  while (r * r > n) r--;
  while ((r + 1) * (r + 1) <= n) r++;
  return r;
};
// a 32-bit hash of four whole numbers (the airbrush's dots): each mixed in, then avalanched
const mix = (/** @type {number} */ h) => { h ^= h >>> 16; h = Math.imul(h, 0x7feb352d); h ^= h >>> 15; h = Math.imul(h, 0x846ca68b); h ^= h >>> 16; return h >>> 0; };
SH.hash = (a, b, c, d) => mix(Math.imul(a | 0, 0x9e3779b1) ^ mix(Math.imul(b | 0, 0x85ebca77) ^ mix(Math.imul(c | 0, 0xc2b2ae3d) ^ mix((d | 0) + 0x27d4eb2f))));
// the ordered dither's 4 x 4 (Bayer): a pixel's threshold 0..15 by its place on the picture (x & 3, y & 3), so
// neighbouring areas dithered apart line up
SH.BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
SH.bayer = (x, y) => SH.BAYER[((y & 3) << 2) | (x & 3)];
// ======================================================================= paths: the pixels of an outline, in order
// A path is a flat list x0, y0, x1, y1, ... of picture pixels, not cut to the picture (a brush just off the edge still
// draws on it). The brush is stamped at each, a pixel the same as the one before left out.
/** @param {RasterBitmap} bm @param {number[]} p @param {PaintInk} o */
SH.trace = (bm, p, o) => {
  for (let i = 0; i < p.length; i += 2) if (i === 0 || p[i] !== p[i - 2] || p[i + 1] !== p[i - 1]) R.stamp(bm, o.brush, p[i], p[i + 1], o.mode, o.fg);
};
// the pixels of a straight line, end to end (raster.js's integer walk)
SH.linePath = (x0, y0, x1, y1) => { const p = /** @type {number[]} */ ([]); R.walk(x0, y0, x1, y1, (x, y) => { p.push(x, y); }); return p; };
// a path with its corners taken out: where a pixel's neighbours before and after touch corner to corner, it is a
// step of a staircase and goes (so a curve one pixel wide has no doubled pixels at its turns)
SH.thin = p => {
  if (p.length <= 4) return p.slice();
  const q = [p[0], p[1]];
  for (let i = 2; i < p.length - 2; i += 2) {
    const ax = q[q.length - 2], ay = q[q.length - 1], bx = p[i + 2], by = p[i + 3];
    if (Math.abs(bx - ax) === 1 && Math.abs(by - ay) === 1) continue;
    q.push(p[i], p[i + 1]);
  }
  q.push(p[p.length - 2], p[p.length - 1]);
  return q;
};
// a rectangle's outline from corner to corner, either way round: along the top, down the right, back along the
// bottom, up the left (each pixel once; a box one pixel high or wide is its line)
SH.boxPath = (x0, y0, x1, y1) => {
  const xa = Math.min(x0, x1), xb = Math.max(x0, x1), ya = Math.min(y0, y1), yb = Math.max(y0, y1), p = /** @type {number[]} */ ([]);
  for (let x = xa; x <= xb; ++x) p.push(x, ya);
  for (let y = ya + 1; y <= yb; ++y) p.push(xb, y);
  if (yb > ya) for (let x = xb - 1; x >= xa; --x) p.push(x, yb);
  if (xb > xa) for (let y = yb - 1; y > ya; --y) p.push(xa, y);
  return p;
};
// an ellipse's half-widths, row by row out from the middle: w[dy], the widest dx of row dy (raster.js R.spans, so the
// outline and SOLID OVAL's fill are the same ellipse)
const halfWidths = (/** @type {number} */ rx, /** @type {number} */ ry) => { const w = /** @type {number[]} */ ([]); R.spans(0, 0, rx, ry, (y, xa, xb) => { if (y <= 0) w[-y] = xb; }); return w; };
// an ellipse's outline about (cx, cy), radii rx and ry, top row to bottom, each row's left run then its right: a row's
// run reaches in to one past the next row out, so a steep side has no gaps and a flat one no doubled pixels; the top
// and bottom rows whole. Radius 0 one way is a line the other
SH.ovalPath = (cx, cy, rx, ry) => {
  rx = Math.abs(rx); ry = Math.abs(ry);
  const w = halfWidths(rx, ry), p = /** @type {number[]} */ ([]);
  const row = (/** @type {number} */ y, /** @type {number} */ dy) => {
    const wd = w[dy], s = Math.min(dy < ry ? w[dy + 1] + 1 : 0, wd);
    if (s === 0) { for (let x = cx - wd; x <= cx + wd; ++x) p.push(x, y); return; }
    for (let x = cx - wd; x <= cx - s; ++x) p.push(x, y);
    for (let x = cx + s; x <= cx + wd; ++x) p.push(x, y);
  };
  for (let dy = ry; dy > 0; --dy) row(cy - dy, dy);
  row(cy, 0);
  for (let dy = 1; dy <= ry; ++dy) row(cy + dy, dy);
  return p;
};
// the radii an oval is given by a drag from its middle by (dx, dy): the drag's own; or, TV ROUND, the circle through
// the pointer as the television shows it. A pixel of 320 x 200 on a 4:3 tube is 5/6 as wide as it is tall, so the
// circle is 6/5 as wide in pixels as it is tall: its radius, in sixths of a pixel's height, is the whole root of
// (5 dx)^2 + (6 dy)^2; that over 5 is rx, over 6 is ry, each to the nearest pixel
SH.ovalRadii = (dx, dy, tv) => {
  dx = Math.abs(dx); dy = Math.abs(dy);
  if (!tv) return [dx, dy];
  const s = SH.isqrt(25 * dx * dx + 36 * dy * dy);
  return [fdiv(2 * s + 5, 10), fdiv(2 * s + 6, 12)];
};
// CURVE's path, from one drag: a quadratic curve from the first point to the last that passes through the point of
// the drag farthest from the straight line between them, M (its control point C = 2M - (P0 + P2) / 2, so the curve is
// at M halfway). Sampled at N + 1 points, N the control polygon's length made even (each step about a pixel at most,
// and M a sample); each half from its own end to M, a sample that end plus its offset ((N - j)^2 A + j (N - j) 2C +
// j^2 B - N^2 A over N^2, A the end and B the other) rounded half away from zero, the samples joined by raster.js's
// line, the half thinned from its end. So a drag mirrored is a curve mirrored, pixel for pixel. A drag along the line
// (or a press alone) is the straight line; one that comes back to where it started, a line out to M
/** @param {number[][]} pts */
SH.curvePath = pts => {
  if (!pts.length) return [];
  const [x0, y0] = pts[0], [x2, y2] = pts[pts.length - 1], ux = x2 - x0, uy = y2 - y0;
  let best = -1, mx = x0, my = y0;
  for (const [x, y] of pts) {
    const d = ux || uy ? Math.abs(ux * (y - y0) - uy * (x - x0)) : (x - x0) ** 2 + (y - y0) ** 2;
    if (d > best) { best = d; mx = x; my = y; }
  }
  if (best <= 0) return SH.linePath(x0, y0, x2, y2);
  if (!ux && !uy) return SH.linePath(x0, y0, mx, my);
  const cx = 4 * mx - x0 - x2, cy = 4 * my - y0 - y2; // (2C)
  const N = (clamp((Math.abs(cx - 2 * x0) + Math.abs(cy - 2 * y0) + Math.abs(2 * x2 - cx) + Math.abs(2 * y2 - cy)) >> 1, 2, 4096) + 1) & ~1, H = N >> 1, NN = N * N;
  const rnd = (/** @type {number} */ v) => v < 0 ? -fdiv(NN - 2 * v, 2 * NN) : fdiv(2 * v + NN, 2 * NN);
  const half = (/** @type {number} */ ax, /** @type {number} */ ay, /** @type {number} */ bx, /** @type {number} */ by) => {
    const p = [ax, ay]; let px = ax, py = ay;
    for (let j = 1; j <= H; ++j) {
      const a = N - j, x = ax + rnd(a * a * ax + j * a * cx + j * j * bx - NN * ax), y = ay + rnd(a * a * ay + j * a * cy + j * j * by - NN * ay);
      if (x === px && y === py) continue;
      R.walk(px, py, x, y, (u, v) => { if (u !== px || v !== py) p.push(u, v); });
      px = x; py = y;
    }
    return p;
  };
  const p = SH.thin(half(x0, y0, x2, y2)), q = SH.thin(half(x2, y2, x0, y0));
  for (let i = q.length - 4; i >= 0; i -= 2) p.push(q[i], q[i + 1]); // (the other half back from M to its end, M once)
  return p;
};
// ======================================================================= fills
// SHAPE's fill: the polygon through the points (closed, last to first; a point is a pixel's centre, as the raster's
// lines have it) by the even-odd rule: each row's crossings with the edges as exact fractions (an edge holds the rows
// from its upper end to one short of its lower, so a corner between two edges going on is crossed once and a peak
// not at all), sorted, taken in pairs, the pixels from the first to the second; then each edge as a line one pixel
// wide, so the fill meets its outline and a thin shape still shows where it went. In colour c
/** @param {RasterBitmap} bm @param {number[][]} pts @param {number} c */
SH.polyFill = (bm, pts, c) => {
  const n = pts.length; if (!n) return;
  let ya = Infinity, yb = -Infinity;
  for (const p of pts) { ya = Math.min(ya, p[1]); yb = Math.max(yb, p[1]); }
  ya = Math.max(0, ya); yb = Math.min(bm.h - 1, yb);
  /** @type {number[][]} */ const xs = [];
  for (let y = ya; y <= yb && n > 2; ++y) {
    xs.length = 0;
    for (let i = 0; i < n; ++i) {
      const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % n];
      if (y < Math.min(y0, y1) || y >= Math.max(y0, y1)) continue;
      // (the crossing at x0 + (y - y0) (x1 - x0) / (y1 - y0), as num / den with den > 0)
      let num = x0 * (y1 - y0) + (y - y0) * (x1 - x0), den = y1 - y0;
      if (den < 0) { num = -num; den = -den; }
      xs.push([num, den]);
    }
    xs.sort((a, b) => a[0] * b[1] - b[0] * a[1]);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const [na, da] = xs[k], [nb, db] = xs[k + 1], xa = -fdiv(-na, da), xb = fdiv(nb, db); // (the first rounded up, the second down)
      if (xa <= xb) R.hline(bm, xa, xb, y, c);
    }
  }
  for (let i = 0; i < n; ++i) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % n]; R.line(bm, x0, y0, x1, y1, c); }
};
// the area of one colour a press is on (raster.js's 4-connected flood, on a copy): its pixels' places in the frame and
// the box round them; null off the picture
/** @param {RasterBitmap} bm @param {number} x @param {number} y */
SH.area = (bm, x, y) => {
  const from = R.get(bm, x, y); if (from < 0) return null;
  const cp = R.copy(bm), n = R.flood(cp, x, y, (from + 1) & 255), at = new Int32Array(n), W = bm.w;
  let k = 0, x0 = W, y0 = bm.h, x1 = -1, y1 = -1;
  for (let i = 0; i < cp.px.length; ++i) if (cp.px[i] !== bm.px[i]) {
    at[k++] = i; const u = i % W, v = (i / W) | 0;
    if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v;
  }
  return { at, x0, y0, x1, y1 };
};
// DITHER: the area under the press in dots of fg on bg by the ordered dither, level 0 (all bg) to 16 (all fg), 8 a
// checkerboard
SH.dither = (bm, x, y, fg, bg, level) => {
  const a = SH.area(bm, x, y); if (!a) return;
  for (const i of a.at) bm.px[i] = SH.bayer(i % bm.w, (i / bm.w) | 0) < level ? fg : bg;
};
// GRADIENT's directions: from the colour down, up, right, left, out from the middle, in from the edges
SH.DIRS = ['DOWN', 'UP', 'RIGHT', 'LEFT', 'OUT', 'IN'];
// GRADIENT: the area under the press shaded through a run of the palette, fg, fg + 1, ... (n colours, cut at 255),
// across the box round the area in the direction dir. Each pixel's place along it, v of vmax: its row or column from
// the box's side; OUT, its distance from the box's middle with the box taken as a circle (the whole root of
// (dx h)^2 + (dy w)^2, in half pixels), vmax the area's farthest; IN, that the other way. Banded: n bands of equal
// width. Dithered: the place in sixteenths of a step, and a pixel goes a colour on where its fraction passes the
// ordered dither's threshold, so the bands blend into each other
SH.gradient = (bm, x, y, fg, n, dir, dither) => {
  const a = SH.area(bm, x, y); if (!a) return;
  const W = bm.w, { x0, y0, x1, y1 } = a, bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  n = clamp(Math.min(n | 0, 256 - fg), 1, 256);
  const radial = dir >= 4, v = new Int32Array(a.at.length);
  let vmax = 0;
  a.at.forEach((i, k) => {
    const u = i % W, w = (i / W) | 0;
    const t = dir === 0 ? w - y0 : dir === 1 ? y1 - w : dir === 2 ? u - x0 : dir === 3 ? x1 - u : SH.isqrt(((2 * u - x0 - x1) * bh) ** 2 + ((2 * w - y0 - y1) * bw) ** 2);
    v[k] = t; if (t > vmax) vmax = t;
  });
  if (!radial) vmax = dir < 2 ? y1 - y0 : x1 - x0;
  a.at.forEach((i, k) => {
    const t = dir === 5 ? vmax - v[k] : v[k];
    let s;
    if (!dither || vmax === 0) s = fdiv(t * n, vmax + 1);
    else { const pos = fdiv(t * (n - 1) * 16, vmax); s = (pos >> 4) + ((pos & 15) > SH.bayer(i % W, (i / W) | 0) ? 1 : 0); }
    bm.px[i] = fg + clamp(s, 0, n - 1);
  });
};
// ======================================================================= the airbrush
// a spray of `flow` dots within `size` pixels of (x, y), each the brush stamped: its place drawn from a hash of the
// spray's place and the dot's number (a try at a time, until one falls inside the circle), so a spray at a place is
// always the same dots, and a stroke replayed sprays what the preview sprayed
/** @param {RasterBitmap} bm @param {number} x @param {number} y @param {PaintInk} o @param {number} size @param {number} flow */
SH.sprayAt = (bm, x, y, o, size, flow, puff = 0) => {
  const r = Math.max(1, size | 0), d = 2 * r + 1, lim = r * r + r, j0 = 64 * (puff | 0);
  for (let j = j0; j < j0 + flow; ++j) for (let t = 0; t < 8; ++t) {
    const h = SH.hash(x, y, j, t), dx = (h & 0xffff) % d - r, dy = (h >>> 16) % d - r;
    if (dx * dx + dy * dy <= lim) { R.stamp(bm, o.brush, x + dx, y + dy, o.mode, o.fg); break; }
  }
};
// AIRBRUSH along the points: a spray at the first, then at steps of half the size along each move (the move's end
// the last), at most 64 a move. A point's third number is the puffs sprayed while the pointer rested there (the view
// counts them, PUFF_MS apart): puff p is FLOW more dots at the place, their own (dot j of puff p is dot 64 p + j of the
// hash), so a held spray thickens, and puff 0 is the spray as it was. A spray at a place is the same dots each time and reads nothing of the picture, so the
// same spray twice running is the spray once: the view's pieces (the press, then each move with the point before it,
// so each sample sprayed twice running) and the stroke replayed whole are the same pixels
/** @param {RasterBitmap} bm @param {number[][]} pts @param {PaintInk} o */
SH.spray = (bm, pts, o) => {
  if (!pts.length) return;
  const size = clamp((o.opt && o.opt.size) | 0 || 12, 1, 64), flow = clamp((o.opt && o.opt.flow) | 0 || 6, 1, 64), step = Math.max(1, size >> 1);
  const puffs = (/** @type {number[]} */ p) => { for (let q = 1, n = clamp((p[2] | 0), 0, SH.PUFFS); q <= n; ++q) SH.sprayAt(bm, p[0], p[1], o, size, flow, q); };
  SH.sprayAt(bm, pts[0][0], pts[0][1], o, size, flow); puffs(pts[0]);
  for (let i = 1; i < pts.length; ++i) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], k = clamp(Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)) / step), 1, 64);
    for (let j = 1; j <= k; ++j) SH.sprayAt(bm, ax + fdiv(2 * (bx - ax) * j + k, 2 * k), ay + fdiv(2 * (by - ay) * j + k, 2 * k), o, size, flow);
    puffs(pts[i]);
  }
};
// a held spray: a puff every PUFF_MS, PUFFS at most at one place
SH.PUFF_MS = 60;
SH.PUFFS = 255;
// ======================================================================= the tools
const first = (/** @type {number[][]} */ pts) => pts[0], last = (/** @type {number[][]} */ pts) => pts[pts.length - 1];
const OFF_ON = ['OFF', 'ON'];
const TV = { key: 'tv', label: S88L10n.t('ui-paint-shapes-tv-round-label'), tip: S88L10n.t('ui-paint-shapes-on-a-circle-round-on-the-tip'), def: 0, max: 1, list: OFF_ON };
const oval = (/** @type {number[][]} */ pts, /** @type {PaintInk} */ o) => { const [cx, cy] = first(pts), [x, y] = last(pts); return [cx, cy].concat(SH.ovalRadii(x - cx, y - cy, (o.opt && o.opt.tv) | 0)); };
/** @type {PaintTool[]} */
SH.TOOLS = [
  { key: 'AIRBRUSH', name: 'AIRBRUSH', icon: 'shSpray', order: 15, kind: 'free', cursor: 'cross', hold: true, tip: S88L10n.t('ui-paint-shapes-spray-the-brush-in-dots-round-tip'),
    opts: [{ key: 'size', label: S88L10n.t('ui-paint-shapes-size-label'), tip: S88L10n.t('ui-paint-shapes-how-far-from-the-pointer-the-tip'), def: 12, min: 2, max: 40 },
      { key: 'flow', label: S88L10n.t('ui-paint-shapes-flow-label'), tip: S88L10n.t('ui-paint-shapes-how-many-dots-each-move-of-tip'), def: 6, min: 1, max: 32 }],
    apply: (bm, pts, o) => SH.spray(bm, pts, o) },
  { key: 'LINE', name: 'LINE', icon: 'shLine', order: 20, kind: 'shape', cursor: 'cross', tip: S88L10n.t('ui-paint-shapes-a-straight-line-with-the-brush-tip'),
    apply: (bm, pts, o) => { if (pts.length) SH.trace(bm, SH.linePath(first(pts)[0], first(pts)[1], last(pts)[0], last(pts)[1]), o); } },
  { key: 'CURVE', name: 'CURVE', icon: 'shCurve', order: 25, kind: 'shape', cursor: 'cross', tip: S88L10n.t('ui-paint-shapes-a-curve-with-the-brush-bent-tip'),
    apply: (bm, pts, o) => SH.trace(bm, SH.curvePath(pts), o) },
  { key: 'BOX', name: 'BOX', icon: 'shBox', order: 30, kind: 'shape', cursor: 'cross', tip: S88L10n.t('ui-paint-shapes-a-box-drawn-with-the-brush-tip'),
    apply: (bm, pts, o) => { if (pts.length) SH.trace(bm, SH.boxPath(first(pts)[0], first(pts)[1], last(pts)[0], last(pts)[1]), o); } },
  { key: 'SOLIDBOX', name: 'SOLID BOX', icon: 'shSolidBox', order: 35, kind: 'shape', cursor: 'cross', tip: S88L10n.t('ui-paint-shapes-a-box-filled-with-the-colour-tip'),
    apply: (bm, pts, o) => { if (pts.length) R.box(bm, first(pts)[0], first(pts)[1], last(pts)[0], last(pts)[1], o.fg, true); } },
  { key: 'OVAL', name: 'OVAL', icon: 'shOval', order: 40, kind: 'shape', cursor: 'cross', tip: S88L10n.t('ui-paint-shapes-an-ellipse-drawn-with-the-brush-tip'),
    opts: [TV], apply: (bm, pts, o) => { if (pts.length) { const [cx, cy, rx, ry] = oval(pts, o); SH.trace(bm, SH.ovalPath(cx, cy, rx, ry), o); } } },
  { key: 'SOLIDOVAL', name: 'SOLID OVAL', icon: 'shSolidOval', order: 45, kind: 'shape', cursor: 'cross', tip: S88L10n.t('ui-paint-shapes-an-ellipse-filled-with-the-colour-tip'),
    opts: [TV], apply: (bm, pts, o) => { if (pts.length) { const [cx, cy, rx, ry] = oval(pts, o); R.spans(cx, cy, rx, ry, (y, xa, xb) => R.hline(bm, xa, xb, y, o.fg)); } } },
  { key: 'SHAPE', name: 'SHAPE', icon: 'shShape', order: 50, kind: 'shape', cursor: 'cross', tip: S88L10n.t('ui-paint-shapes-draw-round-a-shape-and-it-tip'),
    apply: (bm, pts, o) => SH.polyFill(bm, pts, o.fg) },
  { key: 'DITHER', name: 'DITHER', icon: 'shDither', order: 80, kind: 'click', tip: S88L10n.t('ui-paint-shapes-fill-an-area-with-dots-of-tip'),
    opts: [{ key: 'level', label: S88L10n.t('ui-paint-shapes-level-label'), tip: S88L10n.t('ui-paint-shapes-how-much-is-the-colour-0-tip'), def: 8, max: 16 }],
    apply: (bm, pts, o) => { const p = last(pts); if (p) SH.dither(bm, p[0], p[1], o.fg, o.bg, clamp(o.opt && o.opt.level != null ? o.opt.level | 0 : 8, 0, 16)); } },
  { key: 'GRADIENT', name: 'GRADIENT', icon: 'shGradient', order: 85, kind: 'click', tip: S88L10n.t('ui-paint-shapes-fill-an-area-shaded-through-the-tip'),
    opts: [{ key: 'range', label: S88L10n.t('ui-paint-shapes-range-label'), tip: S88L10n.t('ui-paint-shapes-how-many-colours-of-the-palette-tip'), def: 8, min: 2, max: 32 },
      { key: 'dir', label: S88L10n.t('ui-paint-shapes-direction-label'), tip: S88L10n.t('ui-paint-shapes-which-way-from-the-colour-down-tip'), def: 0, max: SH.DIRS.length - 1, list: SH.DIRS },
      { key: 'dither', label: S88L10n.t('ui-paint-shapes-dither-label'), tip: S88L10n.t('ui-paint-shapes-on-dots-where-the-colours-meet-tip'), def: 1, max: 1, list: OFF_ON }],
    apply: (bm, pts, o) => { const p = last(pts), q = o.opt || {}; if (p) SH.gradient(bm, p[0], p[1], o.fg, q.range == null ? 8 : q.range | 0, clamp(q.dir | 0, 0, SH.DIRS.length - 1), q.dither == null ? 1 : q.dither | 0); } },
];
// in the screen: on PAINT's toolbox (paint.js loads first); in node: the geometry alone
const A = root.S88App, PT = A && A.paint;
if (PT) { PT.shapes = SH; for (const t of SH.TOOLS) PT.tool(t); }
if (typeof module !== 'undefined' && module.exports) module.exports = SH;
})(typeof window !== 'undefined' ? window : globalThis);
