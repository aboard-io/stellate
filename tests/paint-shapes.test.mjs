// PAINT's shape tools (ui/os/app/paint-shapes.js), in node: the geometry of each, exactly,
// and the rule every tool keeps, that the view's preview (a free tool a piece at a time, a shape again from the frame
// at each move, a click on the press) and the stroke replayed whole from its points are the same pixels. The pixels of
// a scene with every tool are pinned by hash: a change that moves one is a change to what a song's pictures hold.
//   node tests/paint-shapes.test.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert';
const require = createRequire(import.meta.url);
const R = require('../ui/os/app/raster.js'), SH = require('../ui/os/app/paint-shapes.js');
const hash = px => { let x = 2166136261 >>> 0; for (const v of px) { x ^= v; x = Math.imul(x, 16777619) >>> 0; } return x.toString(16); };
const count = (b, c = -1) => b.px.reduce((n, v) => n + ((c < 0 ? v : v === c) ? 1 : 0), 0);
const box = b => { let x0 = b.w, x1 = -1, y0 = b.h, y1 = -1; b.px.forEach((v, i) => { if (!v) return; const x = i % b.w, y = (i / b.w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }); return [x0, y0, x1, y1]; };
const same = (a, b, what) => assert.strictEqual(hash(a.px), hash(b.px), what);
const tool = k => { const t = SH.TOOLS.find(q => q.key === k); assert(t, 'a tool ' + k); return t; };
// what the screen gives a tool (os/app/paint.js PT.ctx), its settings their defaults unless given
const ctx = (k, o = {}) => Object.assign({ fg: 1, bg: 0, brush: R.round(1), mode: 'COLOUR', R, DV: null, pal: [], W: 320, H: 200, frame: 0,
  opt: Object.fromEntries((tool(k).opts || []).map(q => [q.key, q.def])) }, o, { opt: Object.assign(Object.fromEntries((tool(k).opts || []).map(q => [q.key, q.def])), o.opt || {}) });
const run = (k, pts, o = {}, b = R.make(320, 200)) => { tool(k).apply(b, pts, ctx(k, o)); return b; };
// the pixels of an outline drawn with a one-pixel brush: 8-connected (one piece) and closed (a flood from inside
// stays in)
const pieces = b => { const seen = new Uint8Array(b.px.length); let n = 0; for (let i = 0; i < b.px.length; ++i) { if (!b.px[i] || seen[i]) continue; n++; const st = [i]; seen[i] = 1; while (st.length) { const j = st.pop(), x = j % b.w, y = (j / b.w) | 0; for (let dy = -1; dy <= 1; ++dy) for (let dx = -1; dx <= 1; ++dx) { const u = x + dx, v = y + dy; if (u < 0 || v < 0 || u >= b.w || v >= b.h) continue; const k = v * b.w + u; if (b.px[k] && !seen[k]) { seen[k] = 1; st.push(k); } } } } return n; };
let n = 0; const T = (name, f) => { f(); n++; console.log('ok  ' + name); };

T('the whole square root is exact, and the hash and the dither\'s thresholds are what they are', () => {
  for (let k = 0; k < 5000; ++k) { const r = SH.isqrt(k); assert(r * r <= k && (r + 1) * (r + 1) > k, 'isqrt ' + k); }
  for (const k of [2 ** 52 - 1, 2 ** 40 + 12345, 999999999999]) { const r = SH.isqrt(k); assert(r * r <= k && (r + 1) * (r + 1) > k, 'isqrt ' + k); }
  assert.deepStrictEqual([SH.isqrt(0), SH.isqrt(-4), SH.isqrt(1), SH.isqrt(80), SH.isqrt(81)], [0, 0, 1, 8, 9]);
  assert.deepStrictEqual([SH.hash(0, 0, 0, 0), SH.hash(-5, 7, 3, 1), SH.hash(319, 199, 31, 7)].map(h => h.toString(16)), ['a04aad16', '2025ecf3', '194bcddf']);
  assert.deepStrictEqual(SH.BAYER.slice().sort((a, b) => a - b), [...Array(16).keys()], 'each threshold once');
  assert.strictEqual(SH.bayer(4, 4), SH.bayer(0, 0)); assert.strictEqual(SH.bayer(-1, -1), SH.bayer(3, 3), 'it repeats every 4 both ways');
});
T('LINE: the brush along raster.js\'s line, end to end, either way; a press alone is one stamp', () => {
  same(run('LINE', [[10, 20], [5, 9], [200, 90]]), (() => { const b = R.make(320, 200); R.line(b, 10, 20, 200, 90, 1); return b; })(), 'a line one pixel wide');
  const br = R.round(5); same(run('LINE', [[10, 20], [200, 90]], { brush: br, fg: 3 }), (() => { const b = R.make(320, 200); R.brushLine(b, br, 10, 20, 200, 90, 'COLOUR', 3); return b; })(), 'with a brush');
  assert.strictEqual(count(run('LINE', [[40, 40]], { brush: br })), 21, 'one stamp of ROUND 5');
  assert.strictEqual(count(run('LINE', [[-30, 10], [30, 10]])), 31, 'off the picture: what is on it');
});
T('BOX: the outline of raster.js\'s box, from either corner, with a brush along it; SOLID BOX its area', () => {
  const want = R.make(320, 200); R.box(want, 30, 40, 90, 70, 1);
  same(run('BOX', [[30, 40], [60, 60], [90, 70]]), want, 'corner to corner'); same(run('BOX', [[90, 40], [30, 70]]), want, 'the other corners');
  assert.strictEqual(SH.boxPath(3, 4, 9, 8).length / 2, 2 * 7 + 2 * 3, 'each pixel of the outline once');
  assert.deepStrictEqual([SH.boxPath(5, 5, 5, 5).length, SH.boxPath(1, 5, 4, 5).length, SH.boxPath(5, 1, 5, 4).length].map(v => v / 2), [1, 4, 4], 'a point, a row, a column');
  const sq = run('BOX', [[30, 40], [90, 70]], { brush: R.square(4) }); assert.deepStrictEqual(box(sq), [28, 38, 91, 71], 'SQUARE 4 along it (its handle at 2, 2: two before, one after)');
  assert.strictEqual(count(sq, 0) > 0 && R.get(sq, 60, 55), 0, 'empty inside');
  const f = run('SOLIDBOX', [[90, 70], [30, 40]], { fg: 9 }); assert.strictEqual(count(f, 9), 61 * 31); assert.deepStrictEqual(box(f), [30, 40, 90, 70]);
});
T('OVAL: an ellipse\'s outline, one piece and closed, its inside and itself the same ellipse SOLID OVAL fills', () => {
  for (const [rx, ry] of [[12, 7], [40, 25], [3, 30], [30, 3], [1, 1], [60, 50], [7, 7]]) {
    const o = run('OVAL', [[160, 100], [160 + rx, 100 - ry]]), f = run('SOLIDOVAL', [[160, 100], [160 - rx, 100 + ry]], { fg: 2 });
    assert.strictEqual(pieces(o), 1, rx + ' x ' + ry + ': one piece');
    for (let i = 0; i < o.px.length; ++i) if (o.px[i]) assert.strictEqual(f.px[i], 2, rx + ' x ' + ry + ': the outline within the filled one');
    const c = R.copy(o); R.flood(c, 160, 100, 5); assert.strictEqual(R.get(c, 0, 0), 0, rx + ' x ' + ry + ': closed');
    for (let i = 0; i < o.px.length; ++i) assert.strictEqual(c.px[i] !== 0, f.px[i] === 2, rx + ' x ' + ry + ': with its inside, the filled one, at ' + i);
    for (let y = 0; y < 200; ++y) for (let x = 100; x <= 220; ++x) assert.strictEqual(R.get(o, x, y), R.get(o, 320 - x, y), rx + ' x ' + ry + ': symmetric');
    assert.deepStrictEqual(box(o), [160 - rx, 100 - ry, 160 + rx, 100 + ry], rx + ' x ' + ry + ': its radii');
    // no row drawn through the middle (the middle row has its two ends alone)
    assert.strictEqual(count({ px: o.px.slice(100 * 320, 101 * 320) }), rx > 0 && ry > 0 ? 2 : 2 * rx + 1, rx + ' x ' + ry + ': the middle row');
  }
  assert.strictEqual(count(run('OVAL', [[50, 50], [58, 50]])), 17, 'radius 0 down: a line across'); assert.strictEqual(count(run('OVAL', [[50, 50], [50, 44]])), 13, 'and down');
  assert.strictEqual(count(run('OVAL', [[50, 50]])), 1, 'a press alone: a pixel');
  const br = R.round(3), thick = run('OVAL', [[160, 100], [200, 130]], { brush: br }); assert.deepStrictEqual(box(thick), [119, 69, 201, 131], 'a brush along it');
});
T('TV ROUND: the circle through the pointer as a 4:3 television shows it, 6/5 as wide in pixels as it is tall', () => {
  assert.deepStrictEqual([SH.ovalRadii(60, 0, 1), SH.ovalRadii(0, 50, 1), SH.ovalRadii(0, -50, 1), SH.ovalRadii(-36, 30, 1), SH.ovalRadii(0, 0, 1), SH.ovalRadii(-7, 3, 0)], [[60, 50], [60, 50], [60, 50], [51, 42], [0, 0], [7, 3]]);
  for (let d = 1; d < 120; d += 7) { const [rx, ry] = SH.ovalRadii(d, 0, 1); assert(Math.abs(rx * 5 - ry * 6) <= 6, 'round on the TV: ' + rx + ' by ' + ry); }
  const o = run('OVAL', [[160, 100], [220, 100]], { opt: { tv: 1 } }); assert.deepStrictEqual(box(o), [100, 50, 220, 150]);
  const f = run('SOLIDOVAL', [[160, 100], [160, 150]], { opt: { tv: 1 } }); assert.deepStrictEqual(box(f), [100, 50, 220, 150], 'SOLID OVAL too');
});
T('CURVE: from the first point to the last, through the point farthest from the line between; no gaps, no doubled corners', () => {
  const pts = [[20, 150], [60, 90], [100, 60], [160, 50], [240, 80], [300, 150]], p = SH.curvePath(pts);
  assert.deepStrictEqual([p[0], p[1], p[p.length - 2], p[p.length - 1]], [20, 150, 300, 150], 'its ends');
  let through = false; for (let i = 0; i < p.length; i += 2) { if (p[i] === 160 && p[i + 1] === 50) through = true; if (i) { const dx = Math.abs(p[i] - p[i - 2]), dy = Math.abs(p[i + 1] - p[i - 1]); assert(dx <= 1 && dy <= 1 && dx + dy > 0, 'a step of one pixel at ' + i); } }
  assert(through, 'through the bend point');
  for (let i = 2; i + 2 < p.length; i += 2) assert(!(Math.abs(p[i + 2] - p[i - 2]) === 1 && Math.abs(p[i + 3] - p[i - 1]) === 1), 'no staircase corner at ' + i);
  // a symmetric bend is a symmetric curve
  const s = run('CURVE', [[40, 150], [100, 80], [160, 30], [280, 150]]); for (let y = 0; y < 200; ++y) for (let x = 40; x <= 280; ++x) assert.strictEqual(R.get(s, x, y), R.get(s, 320 - x, y), 'symmetric at ' + x + ',' + y);
  assert.strictEqual(R.get(s, 160, 30), 1); assert.strictEqual(R.get(s, 160, 29), 0, 'its top at the bend');
  // along the line (or not dragged off it): the straight line; back to its start: a line out to the farthest point
  same(run('CURVE', [[10, 10], [50, 30], [90, 50]]), run('LINE', [[10, 10], [90, 50]]), 'along the line');
  same(run('CURVE', [[10, 10], [40, 25], [10, 10]]), run('LINE', [[10, 10], [40, 25]]), 'out and back: out');
  assert.strictEqual(count(run('CURVE', [[7, 7]])), 1, 'a press alone');
  const br = run('CURVE', pts, { brush: R.round(5), fg: 4 }); assert(count(br, 4) > 5 * p.length / 2 / 2, 'a brush along it');
});
T('SHAPE: the points closed and filled by the even-odd rule, meeting its outline; a crossing shape has its holes', () => {
  const sq = run('SHAPE', [[20, 20], [80, 20], [80, 60], [20, 60]]), want = R.make(320, 200); R.box(want, 20, 20, 80, 60, 1, true); same(sq, want, 'a square is SOLID BOX');
  // a triangle: every pixel whose centre is inside, and its edges
  const tri = run('SHAPE', [[100, 20], [180, 120], [40, 150]]);
  const inside = (x, y) => { const s = (ax, ay, bx, by) => (bx - ax) * (y - ay) - (by - ay) * (x - ax); const a = s(100, 20, 180, 120), b = s(180, 120, 40, 150), c = s(40, 150, 100, 20); return (a >= 0 && b >= 0 && c >= 0) || (a <= 0 && b <= 0 && c <= 0); };
  for (let y = 0; y < 200; ++y) for (let x = 0; x < 320; ++x) if (inside(x, y)) assert.strictEqual(R.get(tri, x, y), 1, 'inside at ' + x + ',' + y);
  const edges = R.make(320, 200); R.line(edges, 100, 20, 180, 120, 1); R.line(edges, 180, 120, 40, 150, 1); R.line(edges, 40, 150, 100, 20, 1);
  for (let y = 0; y < 200; ++y) for (let x = 0; x < 320; ++x) if (R.get(tri, x, y)) assert(inside(x, y) || R.get(edges, x, y), 'nothing outside its edges at ' + x + ',' + y);
  // a five-pointed star drawn in one go: its middle is a hole
  const star = run('SHAPE', [[160, 10], [220, 190], [60, 70], [260, 70], [100, 190]]);
  assert.strictEqual(R.get(star, 160, 110), 0, 'the middle'); assert.strictEqual(R.get(star, 160, 40), 1, 'a point'); assert.strictEqual(R.get(star, 90, 75), 1, 'another');
  // a scribble back and forth, and points off the picture: no harm
  assert(count(run('SHAPE', [[10, 10], [300, 10], [10, 11], [300, 12]])) > 290); assert(count(run('SHAPE', [[-200, -50], [500, 100], [-100, 400]])) > 10000);
  assert.strictEqual(count(run('SHAPE', [[5, 5]])), 1, 'a press alone'); assert.strictEqual(count(run('SHAPE', [[5, 5], [25, 5]])), 21, 'two points: a line');
});
T('AIRBRUSH: dots within SIZE of the path, FLOW of them a spray, the same dots for the same place every time', () => {
  const a = run('AIRBRUSH', [[100, 100]], { opt: { size: 10, flow: 30 } });
  assert(count(a) > 20 && count(a) <= 30, 'FLOW dots: ' + count(a)); const [x0, y0, x1, y1] = box(a); assert(x0 >= 90 && y0 >= 90 && x1 <= 110 && y1 <= 110, 'within SIZE');
  a.px.forEach((v, i) => { if (v) { const dx = i % 320 - 100, dy = ((i / 320) | 0) - 100; assert(dx * dx + dy * dy <= 110, 'in the circle'); } });
  same(a, run('AIRBRUSH', [[100, 100]], { opt: { size: 10, flow: 30 } }), 'the same again');
  assert(count(run('AIRBRUSH', [[100, 100]], { opt: { size: 10, flow: 4 } })) <= 4, 'less FLOW, fewer dots');
  const wide = run('AIRBRUSH', [[100, 100]], { opt: { size: 40, flow: 30 } }); assert(box(wide)[2] - box(wide)[0] > 40, 'more SIZE, wider');
  // a quick move is sprayed along, half a SIZE a spray: no gap
  const sw = run('AIRBRUSH', [[20, 100], [300, 100]], { opt: { size: 12, flow: 12 } }); for (let x = 20; x < 300; x += 12) { let k = 0; for (let y = 88; y <= 112; ++y) for (let d = 0; d < 12; ++d) if (R.get(sw, x + d, y)) k++; assert(k > 0, 'dots at ' + x); }
  for (let y = 0; y < 200; ++y) for (let x = 0; x < 320; ++x) if (R.get(sw, x, y)) assert(Math.abs(y - 100) <= 12 && x >= 8 && x <= 312, 'near the path');
});
T('AIRBRUSH held: a point\'s third number is the puffs sprayed while it rested, more dots each and their own; 0 is the spray as it was; pieces and the whole agree', () => {
  const o = { opt: { size: 10, flow: 6 } };
  same(run('AIRBRUSH', [[100, 100, 0]], o), run('AIRBRUSH', [[100, 100]], o), 'no puffs: as before');
  const counts = [0, 1, 4, 16].map(k => count(run('AIRBRUSH', [[100, 100, k]], o)));
  assert(counts[0] < counts[1] && counts[1] < counts[2] && counts[2] < counts[3], 'thicker the longer: ' + counts.join(' '));
  const held = run('AIRBRUSH', [[100, 100, 16]], o); held.px.forEach((v, i) => { if (v) { const dx = i % 320 - 100, dy = ((i / 320) | 0) - 100; assert(dx * dx + dy * dy <= 110, 'within SIZE'); } });
  // the view's pieces: the press, a puff at a time on the last point (the point again, one more), each move with the
  // point before it; the stroke replayed whole from its points: the same pixels
  const pts = [[40, 50], [60, 50, 3], [90, 70], [90, 70, 0], [120, 70, 5]], b = R.make(320, 200), t = tool('AIRBRUSH'), c = ctx('AIRBRUSH', o);
  t.apply(b, [[40, 50]], c);
  for (let i = 1; i < pts.length; ++i) { const p = pts[i].slice(0, 2); t.apply(b, [pts[i - 1].slice(0, 2).concat(i > 1 ? [pts[i - 1][2] | 0] : []), p], c); for (let k = 1; k <= (pts[i][2] | 0); ++k) t.apply(b, [p.concat([k])], c); }
  same(b, run('AIRBRUSH', pts, o), 'the pieces and the whole');
  assert.deepStrictEqual([SH.PUFF_MS, SH.PUFFS], [60, 255]);
});
T('DITHER: the area under the press in the ordered dither of the colour on the background, LEVEL 0 to 16', () => {
  const base = R.make(320, 200); R.box(base, 39, 39, 120, 80, 6); R.box(base, 40, 40, 119, 79, 3, true); // (80 x 40 inside an edge)
  const at = lv => run('DITHER', [[0, 0], [60, 60]], { fg: 1, bg: 2, opt: { level: lv } }, R.copy(base));
  for (let lv = 0; lv <= 16; ++lv) {
    const d = at(lv); assert.strictEqual(count(d, 1), 200 * lv, 'LEVEL ' + lv + ': ' + lv + ' sixteenths the colour');
    assert.strictEqual(count(d, 1) + count(d, 2), 80 * 40, 'LEVEL ' + lv + ': the inside, the colour and the background');
    assert.strictEqual(count(d, 6), count(base, 6), 'the edge kept'); assert.strictEqual(R.get(d, 10, 10), 0, 'outside kept');
  }
  const h = at(8); for (let y = 40; y < 80; ++y) for (let x = 40; x < 120; ++x) assert.strictEqual(R.get(h, x, y), (x + y) & 1 ? 2 : 1, 'LEVEL 8: a checkerboard');
  same(run('DITHER', [[400, 30]], {}, R.copy(base)), base, 'off the picture: nothing');
});
T('GRADIENT: the area shaded through RANGE colours from the colour, DOWN, UP, RIGHT, LEFT, OUT and IN, banded or dithered', () => {
  const base = R.make(320, 200); R.box(base, 20, 30, 139, 109, 3, true); // (120 x 80)
  const g = (o) => run('GRADIENT', [[50, 50]], Object.assign({ fg: 32 }, o), R.copy(base));
  const rowOf = (b, y) => [...b.px.slice(y * 320 + 20, y * 320 + 140)], colOf = (b, x) => Array.from({ length: 80 }, (_, j) => R.get(b, x, 30 + j));
  // banded, down: 8 bands of 10 rows, 32 to 39
  const d = g({ opt: { range: 8, dir: 0, dither: 0 } });
  for (let j = 0; j < 80; ++j) assert.deepStrictEqual(new Set(rowOf(d, 30 + j)), new Set([32 + (j / 10 | 0)]), 'band of row ' + j);
  assert.strictEqual(R.get(d, 10, 10), 0, 'outside kept');
  const u = g({ opt: { range: 8, dir: 1, dither: 0 } }); assert.strictEqual(R.get(u, 50, 30), 39); assert.strictEqual(R.get(u, 50, 109), 32, 'UP');
  const r = g({ opt: { range: 4, dir: 2, dither: 0 } }); assert.deepStrictEqual([R.get(r, 20, 50), R.get(r, 49, 50), R.get(r, 50, 50), R.get(r, 139, 50)], [32, 32, 33, 35], 'RIGHT, RANGE 4');
  const l = g({ opt: { range: 4, dir: 3, dither: 0 } }); assert.deepStrictEqual([R.get(l, 20, 50), R.get(l, 139, 50)], [35, 32], 'LEFT');
  // dithered: the first row the colour, the last the end of the run, each row only two neighbouring colours, more of
  // the later going down
  const dd = g({ opt: { range: 8, dir: 0, dither: 1 } }); let was = -1;
  for (let j = 0; j < 80; ++j) { const row = rowOf(dd, 30 + j), lo = Math.min(...row), hi = Math.max(...row); assert(hi - lo <= 1 && lo >= 32 && hi <= 39, 'row ' + j); }
  for (let j = 0; j < 80; j += 8) { let sum = 0; for (let k = 0; k < 8; ++k) sum += rowOf(dd, 30 + j + k).reduce((a, v) => a + v, 0); assert(sum > was, 'more of the later colours going down, row ' + j); was = sum; }
  assert.deepStrictEqual([new Set(rowOf(dd, 30)), new Set(rowOf(dd, 109))], [new Set([32]), new Set([39])], 'from the colour to the end of the run');
  // OUT: the middle the colour, the corners the run's end; IN the other way; the same across as down
  const o = g({ opt: { range: 6, dir: 4, dither: 0 } }); assert.deepStrictEqual([R.get(o, 79, 69), R.get(o, 80, 70), R.get(o, 20, 30), R.get(o, 139, 109), R.get(o, 139, 30)], [32, 32, 37, 37, 37]);
  assert.deepStrictEqual(colOf(o, 79), colOf(o, 79).slice().reverse(), 'symmetric'); assert.deepStrictEqual(rowOf(o, 69), rowOf(o, 69).slice().reverse());
  const i = g({ opt: { range: 6, dir: 5, dither: 0 } }); assert.deepStrictEqual([R.get(i, 79, 69), R.get(i, 20, 30)], [37, 32], 'IN');
  // a run past the palette's end stops at 255; RANGE 2 two colours
  const e = g({ fg: 250, opt: { range: 32, dir: 0, dither: 1 } }); assert(Math.max(...e.px) === 255 && Math.min(...rowOf(e, 30)) === 250);
  assert.deepStrictEqual(new Set(g({ opt: { range: 2, dir: 0, dither: 0 } }).px.filter(v => v !== 0)), new Set([32, 33]));
  // one pixel's area: the colour
  const one = R.make(5, 5); one.px[12] = 7; SH.gradient(one, 2, 2, 40, 8, 4, 1); assert.strictEqual(R.get(one, 2, 2), 40);
});
// the view's way (os/hires/pages/v-paint.js): a free tool given the press, then each move with the point before; a
// shape tool redrawn from the frame as it was, with the points so far; a click tool the press alone, its stroke too
const preview = (k, pts, o, base) => {
  const t = tool(k), c = ctx(k, o), b = R.copy(base);
  t.apply(b, [pts[0]], c);
  if (t.kind === 'click') return b;
  for (let i = 1; i < pts.length; ++i) { if (t.kind === 'free') t.apply(b, pts.slice(i - 1, i + 1), c); else { b.px.set(base.px); t.apply(b, pts.slice(0, i + 1), c); } }
  return b;
};
T('every tool: the preview and the stroke replayed from its points are the same pixels, in every draw mode and with a picked-up brush', () => {
  const base = R.make(320, 200); for (let y = 0; y < 200; ++y) for (let x = 0; x < 320; ++x) base.px[y * 320 + x] = ((x >> 5) + (y >> 5)) & 1 ? 3 : 0;
  const pick = R.grab(base, 28, 28, 36, 35, 0); // (a brush of two colours and the key)
  const drags = [[[30, 40], [31, 42], [35, 50], [60, 70], [61, 70], [120, 160], [200, 150], [260, 40], [250, 38]], [[200, 100], [198, 104], [150, 120], [-20, 130]], [[5, 5], [6, 5]], [[100, 100]]];
  for (const t of SH.TOOLS) for (const mode of ['COLOUR', 'MATTE', 'REPLACE']) for (const brush of [R.round(1), R.round(5), pick]) for (const pts of drags) {
    const o = { fg: 9, bg: 4, mode, brush }, whole = R.copy(base); t.apply(whole, t.kind === 'click' ? [pts[0]] : pts, ctx(t.key, o)); // (a click's stroke is its press)
    same(preview(t.key, pts, o, base), whole, t.key + ' ' + mode + ' ' + brush.w + ' along ' + pts.length + ' points');
  }
});
T('the pixels of a scene drawn with every tool are what they were', () => {
  const b = R.make(320, 200);
  run('GRADIENT', [[0, 0]], { fg: 32, opt: { range: 16, dir: 4 } }, b);
  run('SOLIDBOX', [[20, 20], [120, 90]], { fg: 5 }, b); run('DITHER', [[60, 50]], { fg: 1, bg: 0, opt: { level: 5 } }, b);
  run('SOLIDOVAL', [[220, 60], [260, 30]], { fg: 2, opt: { tv: 1 } }, b); run('OVAL', [[220, 60], [250, 85]], { fg: 1, brush: R.round(3) }, b);
  run('BOX', [[10, 110], [150, 190]], { fg: 7, brush: R.square(2) }, b); run('LINE', [[10, 190], [310, 110]], { fg: 8, brush: R.round(2) }, b);
  run('CURVE', [[170, 190], [200, 120], [240, 110], [310, 190]], { fg: 9 }, b); run('SHAPE', [[160, 100], [200, 180], [120, 140], [210, 130], [140, 180]], { fg: 10 }, b);
  run('AIRBRUSH', [[30, 150], [60, 140], [90, 160], [130, 150]], { fg: 11, opt: { size: 16, flow: 20 } }, b);
  assert.strictEqual(hash(b.px), 'a218e499');
});
console.log(n + ' passed');
