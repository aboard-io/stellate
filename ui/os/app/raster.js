// STELLATE 88 core: the raster, PAINT's drawing on indexed pixels. A bitmap is { w, h, px }:
// px a Uint8Array of w x h palette indexes, a row after another. Everything here is integer and pure (a bitmap in,
// changed in place; nothing drawn on the screen), so a stroke replayed from its points makes the same pixels in any
// browser, and the tests run it in node. A brush is a bitmap with a handle (ox, oy: the pixel under the pointer) and a
// key (the index it leaves out, -1 none). Defines window.S88Raster (and module.exports in node).
(function (root) {
'use strict';
const R = /** @type {S88RasterApi} */ ({});
R.make = (w, h, c = 0) => ({ w, h, px: new Uint8Array(w * h).fill(c) });
R.copy = b => ({ w: b.w, h: b.h, px: b.px.slice() });
R.inside = (b, x, y) => x >= 0 && y >= 0 && x < b.w && y < b.h;
R.get = (b, x, y) => (x >= 0 && y >= 0 && x < b.w && y < b.h ? b.px[y * b.w + x] : -1);
R.plot = (b, x, y, c) => { if (x >= 0 && y >= 0 && x < b.w && y < b.h) b.px[y * b.w + x] = c; };
// a run of a row, cut to the bitmap
R.hline = (b, x0, x1, y, c) => {
  if (y < 0 || y >= b.h) return;
  if (x0 > x1) { const t = x0; x0 = x1; x1 = t; }
  x0 = Math.max(0, x0); x1 = Math.min(b.w - 1, x1);
  if (x0 <= x1) b.px.fill(c, y * b.w + x0, y * b.w + x1 + 1);
};
// the points of a line, end to end (an integer walk: each step one pixel along the long axis), each given to f
R.walk = (x0, y0, x1, y1, f) => {
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let e = dx + dy, x = x0, y = y0;
  for (;;) {
    f(x, y);
    if (x === x1 && y === y1) return;
    const e2 = 2 * e;
    if (e2 >= dy) { e += dy; x += sx; }
    if (e2 <= dx) { e += dx; y += sy; }
  }
};
R.line = (b, x0, y0, x1, y1, c) => R.walk(x0, y0, x1, y1, (x, y) => R.plot(b, x, y, c));
// a rectangle from corner to corner (either way round), its outline or filled
R.box = (b, x0, y0, x1, y1, c, fill) => {
  const xa = Math.min(x0, x1), xb = Math.max(x0, x1), ya = Math.min(y0, y1), yb = Math.max(y0, y1);
  if (fill) { for (let y = ya; y <= yb; ++y) R.hline(b, xa, xb, y, c); return; }
  R.hline(b, xa, xb, ya, c); R.hline(b, xa, xb, yb, c);
  for (let y = ya + 1; y < yb; ++y) { R.plot(b, xa, y, c); R.plot(b, xb, y, c); }
};
// the rows an ellipse covers about (cx, cy), radii rx and ry: f(y, xa, xb) for each row, xa..xb its span. The span
// of row dy is the widest dx with (dx/rx)^2 + (dy/ry)^2 <= 1, in integers (dx^2 ry^2 + dy^2 rx^2 <= rx^2 ry^2, the
// radii taken half a pixel wider so a radius of 0 is a line and 1 a plus)
R.spans = (cx, cy, rx, ry, f) => {
  rx = Math.abs(rx); ry = Math.abs(ry);
  const a = 2 * rx + 1, bb = 2 * ry + 1, aa = a * a, b2 = bb * bb, lim = aa * b2; // (in half pixels: (2dx)^2 b^2 + (2dy)^2 a^2 <= a^2 b^2)
  let dx = rx;
  for (let dy = 0; dy <= ry; ++dy) {
    while (dx > 0 && 4 * dx * dx * b2 + 4 * dy * dy * aa > lim) dx--;
    f(cy - dy, cx - dx, cx + dx); if (dy) f(cy + dy, cx - dx, cx + dx);
  }
};
// an ellipse's outline, or filled. The outline of row dy from the middle runs, on each side, from just past the
// half-width of the row beyond it (dy + 1) out to its own, so a flat top and a steep side are both whole; the rows
// past the top and bottom count as -1, so those are drawn whole
R.ellipse = (b, cx, cy, rx, ry, c, fill) => {
  if (fill) { R.spans(cx, cy, rx, ry, (y, xa, xb) => R.hline(b, xa, xb, y, c)); return; }
  ry = Math.abs(ry);
  /** @type {number[]} */
  const w = []; R.spans(cx, cy, rx, ry, (y, xa, xb) => { if (y <= cy) w[cy - y] = xb - cx; }); w[ry + 1] = -1;
  for (let dy = 0; dy <= ry; ++dy) {
    const i = Math.min(w[dy + 1] + 1, w[dy]);
    for (const y of dy ? [cy - dy, cy + dy] : [cy]) { R.hline(b, cx - w[dy], cx - i, y, c); R.hline(b, cx + i, cx + w[dy], y, c); }
  }
};
// a flood fill: the 4-connected area of the colour at (x, y) turned to c (scanline, a stack of seeds). Returns how
// many pixels changed
R.flood = (b, x, y, c) => {
  const from = R.get(b, x, y); if (from < 0 || from === c) return 0;
  const W = b.w, px = b.px, st = [x, y]; let n = 0;
  while (st.length) {
    const sy = /** @type {number} */ (st.pop()), sx0 = /** @type {number} */ (st.pop());
    let xa = sx0; while (xa > 0 && px[sy * W + xa - 1] === from) xa--;
    let xb = sx0; while (xb < W - 1 && px[sy * W + xb + 1] === from) xb++;
    if (px[sy * W + sx0] !== from) continue;
    px.fill(c, sy * W + xa, sy * W + xb + 1); n += xb - xa + 1;
    for (const ny of [sy - 1, sy + 1]) {
      if (ny < 0 || ny >= b.h) continue;
      let inRun = false;
      for (let k = xa; k <= xb; ++k) { const on = px[ny * W + k] === from; if (on && !inRun) st.push(k, ny); inRun = on; }
    }
  }
  return n;
};
// ======================================================================= brushes
// the built-in brushes: a round one (a disc of diameter n) and a square one, in index 1 on key 0
R.round = n => {
  n = Math.max(1, n | 0); const r = n - 1, br = { w: n, h: n, px: new Uint8Array(n * n), ox: n >> 1, oy: n >> 1, key: 0 };
  // (each pixel's centre within the circle through the middle of the edge pixels: (2i - r)^2 + (2j - r)^2 <= r^2 + 1)
  for (let j = 0; j < n; ++j) for (let i = 0; i < n; ++i) if ((2 * i - r) ** 2 + (2 * j - r) ** 2 <= r * r + Math.max(1, r)) br.px[j * n + i] = 1;
  return br;
};
R.square = n => { n = Math.max(1, n | 0); return { w: n, h: n, px: new Uint8Array(n * n).fill(1), ox: n >> 1, oy: n >> 1, key: 0 }; };
// a part of a bitmap as a brush (the BRUSH tool's pick-up): its handle in the middle, its key the background colour
R.grab = (b, x0, y0, x1, y1, key = 0) => {
  const xa = Math.max(0, Math.min(x0, x1)), xb = Math.min(b.w - 1, Math.max(x0, x1)), ya = Math.max(0, Math.min(y0, y1)), yb = Math.min(b.h - 1, Math.max(y0, y1));
  const w = Math.max(1, xb - xa + 1), h = Math.max(1, yb - ya + 1), br = { w, h, px: new Uint8Array(w * h), ox: w >> 1, oy: h >> 1, key };
  for (let j = 0; j < h; ++j) for (let i = 0; i < w; ++i) br.px[j * w + i] = R.get(b, xa + i, ya + j) & 255;
  return br;
};
// the brush put down with its handle at (x, y). The draw modes (DRAW MODE):
//   MATTE    the brush's own colours, its key left out (a picked-up brush as it was)
//   COLOUR   every pixel but the key in fg (a brush as a shape: the built-in brushes, a picked-up one as a stencil)
//   REPLACE  every pixel, the key too (a block pasted whole)
R.stamp = (b, br, x, y, mode = 'COLOUR', fg = 1) => {
  const x0 = x - br.ox, y0 = y - br.oy;
  for (let j = 0; j < br.h; ++j) {
    const yy = y0 + j; if (yy < 0 || yy >= b.h) continue;
    for (let i = 0; i < br.w; ++i) {
      const xx = x0 + i; if (xx < 0 || xx >= b.w) continue;
      const k = br.px[j * br.w + i];
      if (mode === 'REPLACE') b.px[yy * b.w + xx] = k;
      else if (k !== br.key) b.px[yy * b.w + xx] = mode === 'MATTE' ? k : fg;
    }
  }
};
// the brush along a line (each point of it one stamp): freehand's strokes between the pointer's samples
R.brushLine = (b, br, x0, y0, x1, y1, mode, fg) => R.walk(x0, y0, x1, y1, (x, y) => R.stamp(b, br, x, y, mode, fg));

root.S88Raster = R;
if (typeof module !== 'undefined' && module.exports) module.exports = R;
})(typeof window !== 'undefined' ? window : globalThis);
