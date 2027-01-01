// PAINT's photos, the maths, in node: the window cut from a photo and scaled to the picture,
// brightness, contrast and posterise, a palette made by median cut, the colours chosen with each dither, a painted
// picture's palette remapped, and all of it in one. The photos are made here (ramps, blocks, a hashed noise).
//   node tests/paint-photo.test.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert';
const require = createRequire(import.meta.url);
const P = require('../ui/os/app/paint-photo.js');
let n = 0; const T = (name, f) => { f(); n++; console.log('ok  ' + name); };
const W = 320, H = 200;
// a photo w x h from a function of the place: [r, g, b] or [r, g, b, a]
const photo = (w, h, f) => { const data = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; ++y) for (let x = 0; x < w; ++x) { const c = f(x, y); data.set([c[0], c[1], c[2], c[3] == null ? 255 : c[3]], (y * w + x) * 4); } return { w, h, data }; };
const at = (rgba, w, x, y) => [...rgba.slice((y * w + x) * 4, (y * w + x) * 4 + 3)];
const hash = a => { let h = 0x811c9dc5; for (let i = 0; i < a.length; ++i) { h ^= a[i]; h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16).padStart(8, '0'); };
const PINS = ['622e8b4d', '60fb51e2', '1cd1ef3c', '3b77834d', '4c2ff1e8', '49c190ca', 'dcef6370'], WANT24 = [3, 2, 3, 4, 3, 3];
const noise = (x, y) => { let h = Math.imul(x * 374761393 + y * 668265263, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1274126177); return (h ^ (h >>> 16)) & 255; };
// a scene with something of everything: a sky's ramp, a sun, a hill, grain
const scene = photo(640, 480, (x, y) => {
  const g = noise(x, y) % 24, sun = (x - 450) ** 2 + (y - 130) ** 2 < 70 ** 2, hill = y > 330 + 40 * Math.sin(x / 70);
  return sun ? [250, 220 - g, 90] : hill ? [30 + g, 110 + (x >> 3) % 60 + g, 40] : [40 + (y >> 2), 80 + (y >> 2) + g, 200 - (y >> 3)];
});
const grey = c => [((c >> 8) & 15), ((c >> 4) & 15), (c & 15)];
const defPal = () => { const p = [0x000, 0xFFF]; for (let k = 2; k < 256; ++k) p.push(((k * 37) & 15) << 8 | ((k * 11) & 15) << 4 | ((k * 5) & 15)); return p; };

T('a gun is the nearest of the palette\'s sixteen; the distance counts green most', () => {
  assert.strictEqual(P.c12(0, 8, 9), 0x001); assert.strictEqual(P.c12(255, 247, 246), 0xFFE); assert.strictEqual(P.c12(300, -4, 128), 0xF08);
  for (let g = 0; g < 16; ++g) assert.strictEqual(P.c12(g * 17, g * 17, g * 17), g * 0x111);
  assert.strictEqual(P.dist(0x123, 0x123), 0); assert.strictEqual(P.dist(0x000, 0x100), 3); assert.strictEqual(P.dist(0x000, 0x010), 4); assert.strictEqual(P.dist(0x000, 0x002), 8);
});
T('the window: FILL cuts what does not fit, FIT takes all of it with bars, STRETCH all of it; ZOOM about the middle; X and Y to the edges', () => {
  // 640 x 480 into 320 x 200 (8:5): FILL keeps the width and 400 rows from the middle
  assert.deepStrictEqual(P.window(640, 480, W, H, {}), { x: 0, y: 40, w: 640, h: 400 });
  assert.deepStrictEqual(P.window(640, 480, W, H, { fit: 1 }), { x: -64, y: 0, w: 768, h: 480 }, 'FIT: bars at the sides');
  assert.deepStrictEqual(P.window(640, 480, W, H, { fit: 2 }), { x: 0, y: 0, w: 640, h: 480 });
  assert.deepStrictEqual(P.window(1000, 200, W, H, {}), { x: 340, y: 0, w: 320, h: 200 }, 'a wide photo: its sides cut');
  assert.deepStrictEqual(P.window(1000, 200, W, H, { fit: 1 }), { x: 0, y: -212, w: 1000, h: 625 }, 'FIT: bars above and below');
  assert.deepStrictEqual(P.window(640, 480, W, H, { zoom: 200 }), { x: 160, y: 140, w: 320, h: 200 });
  assert.deepStrictEqual(P.window(640, 480, W, H, { zoom: 200, x: -100, y: 100 }), { x: 0, y: 280, w: 320, h: 200 }, 'to the left and the bottom edge');
  assert.deepStrictEqual(P.window(640, 480, W, H, { y: -100 }), { x: 0, y: 0, w: 640, h: 400 }); assert.deepStrictEqual(P.window(640, 480, W, H, { y: 100 }), { x: 0, y: 80, w: 640, h: 400 });
  assert.deepStrictEqual(P.window(640, 480, W, H, { fit: 1, x: 100 }), { x: 0, y: 0, w: 768, h: 480 }, 'FIT: the photo to the window\'s side');
  assert.deepStrictEqual(P.window(640, 480, W, H, { zoom: 5000, x: 900 }), P.window(640, 480, W, H, { zoom: 800, x: 100 }), 'kept in range');
  assert.deepStrictEqual(P.window(1, 1, W, H, { zoom: 800 }), { x: 0, y: 0, w: 1, h: 1 }, 'never less than a pixel');
});
T('scale: a picture pixel is the mean of its block; outside the photo black; alpha over black; a small photo in blocks', () => {
  const p = photo(640, 400, (x, y) => [(x & 1) ? 200 : 100, y >> 1, 7]);
  const s = P.scale(p, W, H);
  assert.strictEqual(s.length, W * H * 4); assert.deepStrictEqual(at(s, W, 0, 0), [150, 0, 7]); assert.deepStrictEqual(at(s, W, 319, 199), [150, 199, 7]);
  for (let i = 3; i < s.length; i += 4) assert.strictEqual(s[i], 255);
  // a half rounds up: 100, 101 a row over 2 x 1 blocks
  assert.deepStrictEqual(at(P.scale(photo(4, 1, x => [100 + (x & 1), 0, 0]), 2, 1), 2, 0, 0), [101, 0, 0]);
  // FIT: the bars black, the photo between them
  const f = P.scale(photo(200, 200, () => [255, 255, 255]), W, H, P.window(200, 200, W, H, { fit: 1 }));
  assert.deepStrictEqual(at(f, W, 0, 100), [0, 0, 0]); assert.deepStrictEqual(at(f, W, 59, 100), [0, 0, 0]); assert.deepStrictEqual(at(f, W, 60, 100), [255, 255, 255]); assert.deepStrictEqual(at(f, W, 259, 0), [255, 255, 255]); assert.deepStrictEqual(at(f, W, 260, 199), [0, 0, 0]);
  // alpha: half there is half as bright; none is black
  assert.deepStrictEqual(at(P.scale(photo(2, 1, x => [200, 100, 50, x ? 0 : 255]), 1, 1), 1, 0, 0), [100, 50, 25]);
  // 2 x 2 up to 4 x 4: each pixel a block of four
  const u = P.scale(photo(2, 2, (x, y) => [x * 255, y * 255, 0]), 4, 4);
  assert.deepStrictEqual([at(u, 4, 0, 0), at(u, 4, 1, 1), at(u, 4, 2, 1), at(u, 4, 3, 3)], [[0, 0, 0], [0, 0, 0], [255, 0, 0], [255, 255, 0]]);
  // the same size, the same pixels
  const same = photo(W, H, (x, y) => [x & 255, y, noise(x, y)]); assert.deepStrictEqual([...P.scale(same, W, H)], [...same.data]);
});
T('crop: a box of the photo as a photo of its own, cut to it', () => {
  const p = photo(10, 6, (x, y) => [x, y, 0]), c = P.crop(p, 8, 4, 5, 5);
  assert(c && c.w === 2 && c.h === 2); assert.deepStrictEqual(at(c.data, 2, 0, 0), [8, 4, 0]); assert.deepStrictEqual(at(c.data, 2, 1, 1), [9, 5, 0]);
  assert.strictEqual(P.crop(p, 20, 0, 5, 5), null); assert.strictEqual(P.crop(p, 0, 0, 0, 5), null);
  const all = P.crop(p, -5, -5, 100, 100); assert(all && all.w === 10 && all.h === 6); assert.deepStrictEqual([...all.data], [...p.data]);
});
T('brightness and contrast: nothing at 0; brighter, darker; contrast about the middle; all the way is black or white', () => {
  assert.deepStrictEqual([...P.curve(0, 0)], Array.from({ length: 256 }, (_, v) => v));
  assert.deepStrictEqual([P.curve(50, 0)[0], P.curve(50, 0)[100], P.curve(50, 0)[200]], [64, 164, 255]); assert.deepStrictEqual([P.curve(-100, 0)[127], P.curve(-100, 0)[255]], [0, 127]);
  const c = P.curve(0, 50); assert(c[128] === 128 && c[64] < 64 && c[192] > 192 && c[0] === 0 && c[255] === 255);
  const f = P.curve(0, -50); assert(f[128] === 128 && f[0] > 0 && f[255] < 255);
  const hard = P.curve(0, 100); assert.deepStrictEqual([hard[0], hard[127], hard[129], hard[255]], [0, 0, 255, 255]);
  for (let v = 1; v < 256; ++v) for (const t of [c, f, P.curve(30, -20)]) assert(t[v] >= t[v - 1], 'never backwards');
  const p = photo(4, 1, x => [x * 60, 128, 255, 77]), a = P.adjust(p.data, 20, 0);
  assert.deepStrictEqual([...a.slice(0, 8)], [26, 154, 255, 77, 86, 154, 255, 77], 'the guns moved, the alpha kept'); assert.strictEqual(p.data[0], 0, 'the photo left as it was');
});
T('posterise: each gun to n even levels, the nearest; 16 leaves the photo alone', () => {
  assert.strictEqual(P.steps(16), null); assert.strictEqual(P.steps(1), null);
  assert.deepStrictEqual([...new Set(P.steps(2))], [0, 255]); assert.strictEqual(P.steps(2)[127], 0); assert.strictEqual(P.steps(2)[128], 255);
  assert.deepStrictEqual([...new Set(P.steps(4))], [0, 85, 170, 255]); assert.deepStrictEqual([P.steps(4)[42], P.steps(4)[43], P.steps(4)[127], P.steps(4)[128]], [0, 85, 85, 170]);
  for (let k = 2; k < 16; ++k) assert.strictEqual(new Set(P.steps(k)).size, k);
  const p = photo(3, 1, x => [x * 100, 30, 250]); assert.deepStrictEqual([...P.posterise(p.data, 3)].filter((v, i) => i % 4 < 3), [0, 0, 255, 128, 0, 255, 255, 0, 255]);
  assert.deepStrictEqual([...P.posterise(p.data, 16)], [...p.data]);
  // on a palette: a painted picture's colours, its pixels left
  assert.deepStrictEqual(P.posterisePal([0x000, 0x7F8, 0x3C4], 2), [0x000, 0x0FF, 0x0F0]); assert.deepStrictEqual(P.adjustPal([0x000, 0x888, 0xFFF], 50, 0), [0x444, 0xCCC, 0xFFF]); assert.deepStrictEqual(P.adjustPal([0x123], 0, 0), [0x123]);
});
T('median cut: a photo\'s few colours are its palette; more are cut where they are most; dark to bright; never more than asked', () => {
  const four = photo(8, 8, (x, y) => [[255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 255]][(x >> 2) + 2 * (y >> 2)]);
  assert.deepStrictEqual(P.medianCut(four.data, 255), [0x00F, 0xF00, 0x0F0, 0xFFF], 'by luma: blue, red, green, white');
  assert.deepStrictEqual(P.medianCut(four.data, 4), [0x00F, 0xF00, 0x0F0, 0xFFF]); assert.strictEqual(P.medianCut(four.data, 2).length, 2); assert.deepStrictEqual(P.medianCut(four.data, 1), [0x888], 'one box: their mean');
  assert.deepStrictEqual(P.medianCut(new Uint8ClampedArray(0), 16), []);
  // a grey ramp cut in 4: each quarter's mean; in 16, the sixteen greys
  const ramp = photo(16, 1, x => [x * 17, x * 17, x * 17]); assert.deepStrictEqual(P.medianCut(ramp.data, 16), Array.from({ length: 16 }, (_, k) => k * 0x111));
  assert.deepStrictEqual(P.medianCut(ramp.data, 4), [0x222, 0x666, 0xAAA, 0xEEE]);
  // most of the photo in a few reds, a little of it one blue: the reds get the entries, the blue keeps one
  const red = photo(100, 10, (x, y) => y === 9 && x > 89 ? [0, 0, 255] : [100 + x, 0, 0]), m = P.medianCut(red.data, 6);
  assert.strictEqual(m.length, 6); assert(m.includes(0x00F), 'the blue: ' + m.map(c => c.toString(16))); assert.strictEqual(m.filter(c => !(c & 0xFF)).length, 5, 'five reds');
  for (const k of [2, 16, 32, 255]) { const cs = P.medianCut(scene.data, k); assert(cs.length <= k && cs.length >= Math.min(k, 2) && new Set(cs).size === cs.length, k + ' colours: ' + cs.length); for (let i = 1; i < cs.length; ++i) assert(299 * grey(cs[i])[0] + 587 * grey(cs[i])[1] + 114 * grey(cs[i])[2] >= 299 * grey(cs[i - 1])[0] + 587 * grey(cs[i - 1])[1] + 114 * grey(cs[i - 1])[2]); }
  assert.strictEqual(P.medianCut(scene.data, 32).length, 32);
  // the palette with them in: from entry 1, the key and the rest kept
  const pal = defPal(), w = P.withColours(pal, [0x111, 0x222, 0x333]); assert.deepStrictEqual(w.slice(0, 5), [0x000, 0x111, 0x222, 0x333, pal[4]]); assert.deepStrictEqual(w.slice(4), pal.slice(4)); assert.strictEqual(P.withColours([1, 2], []).length, 256);
});
T('quantise, no dither: every pixel its nearest entry, never the key; the lowest entry on a tie; only the entries allowed', () => {
  const pal = [0x000, 0x000, 0xFFF, 0xF00, 0x0F0, 0x00F, 0xF00]; while (pal.length < 256) pal.push(0x000);
  const p = photo(6, 1, x => [[0, 0, 0], [255, 255, 255], [250, 10, 5], [0, 200, 30], [10, 10, 240], [120, 120, 120]][x]);
  assert.deepStrictEqual([...P.quantise(p.data, 6, 1, pal)], [1, 2, 3, 4, 5, 1], 'black is entry 1, not the key; red the first of the two; mid grey nearer black by one');
  assert.deepStrictEqual([...P.quantise(p.data, 6, 1, pal, { first: 2, last: 4 })], WANT24, 'white, red and green alone');
  for (const q of P.quantise(p.data, 6, 1, pal, { first: 2, last: 4 })) assert(q >= 2 && q <= 4);
  // a photo of the palette's own colours comes back as them
  const dp = defPal().map((c, k) => k ? c : 0), own = photo(255, 1, x => grey(dp[x + 1]).map(g => g * 17)), back = P.quantise(own.data, 255, 1, dp);
  for (let x = 0; x < 255; ++x) assert.strictEqual(dp[back[x]], dp[x + 1]);
});
T('the ordered dithers: Bayer\'s thresholds, each once; a flat grey between two entries is a pattern of the two in its proportion; 4 x 4 and 8 x 8 repeat', () => {
  assert.deepStrictEqual(P.bayer(4), [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]);
  const b8 = P.bayer(8); assert.deepStrictEqual(b8.slice().sort((a, b) => a - b), Array.from({ length: 64 }, (_, k) => k)); assert.deepStrictEqual(b8.slice(0, 8), [0, 32, 8, 40, 2, 34, 10, 42]);
  // the spread: how far apart the entries lie (the greys a gun apart: 29, the diagonal of a step of 17; two far apart: 96 at most; one: 17)
  const greys = Array.from({ length: 256 }, (_, k) => (k & 15) * 0x111); assert.deepStrictEqual([P.spread(greys), P.spread([0, 0x000, 0xFFF], 1, 2), P.spread([0, 0x000, 0x333], 1, 2), P.spread([0, 0x123], 1, 1)], [29, 96, 88, 17]);
  const pal = [0x000, 0x000, 0xFFF]; while (pal.length < 256) pal.push(0);
  for (const [d, n] of [[1, 4], [2, 8]]) {
    for (const [v, part] of [[128, 0.5], [64, 0.25], [191, 0.75]]) {
      const q = P.quantise(photo(16, 16, () => [v, v, v]).data, 16, 16, pal, { dither: d, first: 1, last: 2, spread: 255 });
      let white = 0; for (const k of q) { assert(k === 1 || k === 2); if (k === 2) white++; }
      assert(Math.abs(white / 256 - part) <= 1 / 16, n + ' x ' + n + ' grey ' + v + ': ' + white + ' of 256 white');
      for (let y = 0; y < 16; ++y) for (let x = 0; x < 16; ++x) assert.strictEqual(q[y * 16 + x], q[(y % n) * 16 + (x % n)], 'the pattern repeats');
    }
    // black stays black and white white, whatever the spread
    assert.deepStrictEqual([...new Set(P.quantise(photo(8, 8, () => [0, 0, 0]).data, 8, 8, pal, { dither: d, first: 1, last: 2 }))], [1]);
    assert.deepStrictEqual([...new Set(P.quantise(photo(8, 8, () => [255, 255, 255]).data, 8, 8, pal, { dither: d, first: 1, last: 2 }))], [2]);
  }
  // the 4 x 4 at a half is the DITHER tool's checkerboard
  const half = P.quantise(photo(4, 4, () => [128, 128, 128]).data, 4, 4, pal, { dither: 1, first: 1, last: 2, spread: 255 });
  assert.deepStrictEqual([...half], [2, 1, 2, 1, 1, 2, 1, 2, 2, 1, 2, 1, 1, 2, 1, 2]);
});
T('error diffusion: a flat grey keeps its brightness over the picture; a ramp has no bands; black and white stay', () => {
  const pal = [0x000, 0x000, 0xFFF]; while (pal.length < 256) pal.push(0);
  for (const v of [30, 100, 128, 200]) {
    const q = P.quantise(photo(64, 64, () => [v, v, v]).data, 64, 64, pal, { dither: 3, first: 1, last: 2 }); let white = 0; for (const k of q) if (k === 2) white++;
    assert(Math.abs(white / 4096 - v / 255) < 0.01, 'grey ' + v + ': ' + (white / 4096).toFixed(3));
  }
  assert.deepStrictEqual([...new Set(P.quantise(photo(8, 8, () => [0, 0, 0]).data, 8, 8, pal, { dither: 3 }))], [1]);
  // a ramp left to right in two colours: each column's white part grows with it (no dither: one edge)
  const ramp = photo(256, 64, x => [x, x, x]), q = P.quantise(ramp.data, 256, 64, pal, { dither: 3, first: 1, last: 2 }), col = x => { let w = 0; for (let y = 0; y < 64; ++y) for (let i = x; i < x + 32; ++i) if (q[y * 256 + i] === 2) w++; return w / (64 * 32); };
  for (let x = 0; x + 32 <= 256; x += 32) assert(Math.abs(col(x) - (x + 15.5) / 255) < 0.03, 'columns from ' + x + ': ' + col(x).toFixed(3));
  const flat = P.quantise(ramp.data, 256, 64, pal, { first: 1, last: 2 }); assert.deepStrictEqual([flat[0], flat[127], flat[128], flat[255]], [1, 1, 2, 2]);
});
T('a painted picture: its pixels as RGBA; its palette remapped to another, the key kept when asked', () => {
  const from = [0x000, 0xF00, 0x0F0, 0x00F]; while (from.length < 256) from.push(0x888);
  const to = [0x000, 0x00F, 0x0E0, 0xE00, 0x000]; while (to.length < 256) to.push(0xFFF);
  const px = Uint8Array.from([0, 1, 2, 3, 1, 0]);
  assert.deepStrictEqual([...P.rgbaOf(px, from).slice(0, 12)], [0, 0, 0, 255, 255, 0, 0, 255, 0, 255, 0, 255]);
  assert.deepStrictEqual([...P.remap(px, 6, 1, from, to)], [4, 3, 2, 1, 3, 4], 'by their look: black to the black that is not the key');
  assert.deepStrictEqual([...P.remap(px, 6, 1, from, to, { keep: 1 })], [0, 3, 2, 1, 3, 0], 'the key stays the key');
  assert.deepStrictEqual([...P.remap(px, 6, 1, from, from, { keep: 1 })], [...px], 'to its own palette: as it was');
});
T('all of it: a photo as a picture in a palette of its own, or the picture\'s; each dither; pinned', () => {
  const pal = defPal();
  const a = P.make(scene, W, H, pal, P.DEF);
  assert.strictEqual(a.px.length, W * H); assert.strictEqual(a.n, 32); assert.deepStrictEqual(a.pal.slice(33), pal.slice(33), 'the rest of the palette kept'); assert.strictEqual(a.pal[0], 0);
  for (const q of a.px) assert(q >= 1 && q <= 32, 'only the photo\'s entries, never the key');
  assert.strictEqual(new Set(a.px).size, 32, 'every colour made is used');
  const b = P.make(scene, W, H, pal, Object.assign({}, P.DEF, { own: 0 }));
  assert.deepStrictEqual(b.pal, pal, 'the picture\'s palette as it was'); for (const q of b.px) assert(q >= 1);
  // nearer the photo with a palette of its own than with one that was not made for it
  const err = r => { const s = P.scale(scene, W, H, P.window(scene.w, scene.h, W, H, {})); let e = 0; for (let i = 0; i < W * H; ++i) { const c = r.pal[r.px[i]]; e += Math.abs(s[i * 4] - ((c >> 8) & 15) * 17) + Math.abs(s[i * 4 + 1] - ((c >> 4) & 15) * 17) + Math.abs(s[i * 4 + 2] - (c & 15) * 17); } return e / (W * H); };
  const plain = o => P.make(scene, W, H, pal, Object.assign({}, P.DEF, { dither: 0 }, o));
  assert(err(plain({ colours: 255 })) < err(plain({ colours: 16 })) && err(plain({ colours: 16 })) < err(plain({ own: 0 })), [err(plain({ colours: 255 })), err(plain({ colours: 16 })), err(plain({ own: 0 }))].map(v => v.toFixed(1)).join(' '));
  // a dither keeps an area's colour nearer than none does: the mean over 8 x 8 blocks
  const blocks = r => { const s = P.scale(scene, W, H, P.window(scene.w, scene.h, W, H, {})); let e = 0; for (let by = 0; by < H; by += 8) for (let bx = 0; bx < W; bx += 8) for (let k = 0; k < 3; ++k) { let want = 0, got = 0; for (let y = by; y < by + 8; ++y) for (let x = bx; x < bx + 8; ++x) { want += s[(y * W + x) * 4 + k]; got += ((r.pal[r.px[y * W + x]] >> (8 - 4 * k)) & 15) * 17; } e += Math.abs(want - got) / 64; } return e / (W * H / 64 * 3); };
  const e8 = [0, 1, 2, 3].map(d => blocks(P.make(scene, W, H, pal, Object.assign({}, P.DEF, { colours: 8, dither: d }))));
  assert(e8[1] < e8[0] && e8[2] < e8[0] && e8[3] < e8[0], 'eight colours, the blocks\' error: ' + e8.map(v => v.toFixed(2)).join(' '));
  // the retouches reach the picture: brighter is brighter, posterised has fewer colours, ZOOM shows the middle
  const lum = r => { let l = 0; for (const q of r.px) { const c = r.pal[q]; l += 299 * ((c >> 8) & 15) + 587 * ((c >> 4) & 15) + 114 * (c & 15); } return l / r.px.length; };
  assert(lum(plain({ bright: 40 })) > lum(plain({})) + 1000 && lum(plain({ bright: -40 })) < lum(plain({})) - 1000);
  const post = plain({ colours: 255, poster: 2 }); assert(new Set([...post.px].map(q => post.pal[q])).size <= 8 && [...post.px].every(q => grey(post.pal[q]).every(g => g === 0 || g === 15)), 'two levels a gun: eight colours at most');
  const z = plain({ colours: 255, zoom: 400, x: 54, y: -60 }), sunny = z.pal[z.px[100 * W + 160]]; assert(grey(sunny)[0] >= 14 && grey(sunny)[2] <= 7, 'the sun fills the middle: ' + sunny.toString(16));
  // pinned (the same pixels in any JavaScript: integers decide them)
  const pins = [0, 1, 2, 3].map(d => hash(P.make(scene, W, H, pal, Object.assign({}, P.DEF, { dither: d })).px)).concat([hash(b.px), hash(Uint16Array.from(a.pal)), hash(P.make(scene, W, H, pal, { fit: 1, zoom: 150, x: 30, y: -20, bright: 10, contrast: 25, poster: 6, dither: 3, own: 1, colours: 64 }).px)]);
  assert.deepStrictEqual(pins, PINS, JSON.stringify(pins));
});

console.log(n + ' tests passed');
