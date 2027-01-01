// PAINT's palette maths, in node: SPREAD's ramp, SWAP's pixels, the colours a composite
// signal can carry and MAKE SAFE, colour cycling (the rule the chip's C++ is held to: these cases worked by hand) and
// the rows that twitter.
//   node tests/paint-palette.test.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert';
const require = createRequire(import.meta.url);
const P = require('../ui/os/app/paint-palette.js');
let n = 0; const T = (name, f) => { f(); n++; console.log('ok  ' + name); };
const ids = k => Array.from({ length: k }, (_, i) => i);

T('a colour is its three guns, 0 to 15 each; a gun set alone', () => {
  assert.deepStrictEqual(P.guns(0xF84), [15, 8, 4]); assert.strictEqual(P.rgb12(15, 8, 4), 0xF84); assert.strictEqual(P.rgb12(20, -3, 4), 0xF04, 'kept to 0..15');
  assert.strictEqual(P.withGun(0xF84, 1, 0), 0xF04); assert.strictEqual(P.withGun(0xF84, 2, 15), 0xF8F);
  for (let c = 0; c < 4096; ++c) assert.strictEqual(P.rgb12(...P.guns(c)), c);
});
T('SPREAD: a ramp between the ends, each gun rounded to the nearest; either way round; nothing between neighbours', () => {
  const pal = ids(64); pal[40] = 0x00F; pal[47] = 0xF8F;
  // red 0 to 15 over 7: 15 i / 7 = 2.14, 4.29, 6.43, 8.57, 10.71, 12.86; green 0 to 8: 1.14, 2.29, 3.43, 4.57, 5.71, 6.86
  const want = [0x00F, 0x21F, 0x42F, 0x63F, 0x95F, 0xB6F, 0xD7F, 0xF8F];
  assert.deepStrictEqual(P.spread(pal, 40, 47).slice(40, 48), want); assert.deepStrictEqual(P.spread(pal, 47, 40).slice(40, 48), want);
  assert.deepStrictEqual(P.spread(pal, 40, 47).filter((v, k) => k < 40 || k > 47), pal.filter((v, k) => k < 40 || k > 47), 'nothing else');
  assert.deepStrictEqual(P.spread(pal, 40, 41), pal); assert.deepStrictEqual(P.spread(pal, 40, 40), pal); assert.strictEqual(pal[41], 41, 'the palette given is left as it was');
  // a half rounds up: 0 to 1 over 2 is 0, 1 (0.5 up), 1; 1 to 0 over 2 is 1, 1 (0.5 up), 0
  const q = [0x000, 0, 0x100]; assert.strictEqual(P.spread(q, 0, 2)[1], 0x100); assert.strictEqual(P.spread([0x100, 0, 0x000], 0, 2)[1], 0x100);
});
T('SWAP\'s pixels: the two indexes exchanged, the rest kept', () => {
  const px = Uint8Array.from([0, 5, 9, 5, 7, 9]); assert.deepStrictEqual([...P.swapPx(px, 5, 9)], [0, 9, 5, 9, 7, 5]); assert.deepStrictEqual([...px], [0, 5, 9, 5, 7, 9]);
  assert.deepStrictEqual([...P.swapPx(px, 3, 3)], [...px]);
});
T('legal colours: black, white and the greys are; full yellow, cyan, green, red and blue are not; magenta is', () => {
  for (let g = 0; g < 16; ++g) assert(P.legal(g * 0x111), 'grey ' + g);
  for (const c of [0xFF0, 0x0FF, 0x0F0, 0xF00, 0x00F]) assert(!P.legal(c), c.toString(16) + ' is out');
  assert(P.legal(0xF0F), 'magenta: Y + C 1.003, Y - C -0.177');
  const [y, ch] = P.yc(0xFF0); assert(Math.abs(y - 0.886) < 1e-9 && Math.abs(ch - Math.hypot(0.492 * -0.886, 0.877 * 0.114)) < 1e-9, 'yellow\'s Y and C');
  assert.deepStrictEqual(P.illegal([0x000, 0xFF0, 0x888, 0x00F]), [1, 3]);
});
T('MAKE SAFE: every colour ends legal, a legal one kept; each gun between its colour and the grey, their order kept; red by hand', () => {
  for (let c = 0; c < 4096; ++c) {
    const s = P.safe(c); assert(P.legal(s), c.toString(16) + ' made legal');
    if (P.legal(c)) { assert.strictEqual(s, c); continue; }
    const g = P.guns(c), t = P.guns(s), grey = Math.round(P.yc(c)[0] * 15);
    for (let k = 0; k < 3; ++k) assert(t[k] >= Math.min(g[k], grey) && t[k] <= Math.max(g[k], grey), c.toString(16) + ': gun ' + k + ' toward the grey');
    for (let i = 0; i < 3; ++i) for (let j = 0; j < 3; ++j) if (g[i] >= g[j]) assert(t[i] >= t[j], c.toString(16) + ': the hue kept');
  }
  // full red: Y 0.299, its grey 4; 15 parts of the way 14, 13, 12 ...: (14, 0, 0) Y - C -0.311, (14, 1, 1) -0.222, (13, 1, 1) -0.1998: legal
  assert.strictEqual(P.safe(0xF00), 0xD11);
  assert.deepStrictEqual(P.safePal([0x000, 0xF00, 0x888]), [0x000, 0xD11, 0x888]);
});
T('cycling: forward the colours move up the run, reversed down; lo and hi either way round', () => {
  const p = ids(10);
  assert.deepStrictEqual(P.cyclePal(p, [{ lo: 2, hi: 5, rate: 1, beat: 0, rev: 0, on: 1 }], 1, 0), [0, 1, 5, 2, 3, 4, 6, 7, 8, 9]);
  assert.deepStrictEqual(P.cyclePal(p, [{ lo: 2, hi: 5, rate: 1, beat: 0, rev: 1, on: 1 }], 1, 0), [0, 1, 3, 4, 5, 2, 6, 7, 8, 9]);
  assert.deepStrictEqual(P.cyclePal(p, [{ lo: 5, hi: 2, rate: 1, beat: 0, rev: 0, on: 1 }], 1, 0), [0, 1, 5, 2, 3, 4, 6, 7, 8, 9], 'lo above hi');
  // two steps: entry 2 shows what 4 had (i 0: (0 - 2) mod 4 = 2)
  assert.deepStrictEqual(P.cyclePal(p, [{ lo: 2, hi: 5, rate: 2, beat: 0, rev: 0, on: 1 }], 1, 0), [0, 1, 4, 5, 2, 3, 6, 7, 8, 9]);
  assert.deepStrictEqual(p, ids(10), 'the palette given is left as it was');
});
T('cycling: steps are floor(seconds x rate), or with beat floor(beats x rate); mod the run, never negative', () => {
  const p = ids(10), r = (rate, beat, rev = 0) => [{ lo: 2, hi: 5, rate, beat, rev, on: 1 }];
  assert.deepStrictEqual(P.cyclePal(p, r(10, 0), 0.25, 0), P.cyclePal(p, r(2, 0), 1, 0), '2.5 steps: 2');
  assert.deepStrictEqual(P.cyclePal(p, r(1, 0), 0.99, 0), p, 'under a step: none');
  assert.deepStrictEqual(P.cyclePal(p, r(1, 0), 5, 0), P.cyclePal(p, r(1, 0), 1, 0), '5 steps of a run of 4: 1');
  assert.deepStrictEqual(P.cyclePal(p, r(1, 0), 4, 0), p, 'a whole turn: as it was');
  assert.deepStrictEqual(P.cyclePal(p, r(2, 1), 99, 1.5), [0, 1, 3, 4, 5, 2, 6, 7, 8, 9], 'beats: 1.5 x 2 = 3 steps, the seconds not counted');
  assert.deepStrictEqual(P.cyclePal(p, r(2, 1), 99, 1.5), P.cyclePal(p, r(1, 0, 1), 1, 0), 'three up is one down');
  assert.deepStrictEqual(P.cyclePal(p, r(1, 0), -1, 0), P.cyclePal(p, r(1, 0, 1), 1, 0), 'a step back is a step the other way');
  assert.deepStrictEqual(P.cyclePal(p, r(1, 0), NaN, 0), p);
});
T('cycling: off, rate 0 and a run of one do nothing; the ranges apply in order, each on what the one before left', () => {
  const p = ids(10);
  assert.deepStrictEqual(P.cyclePal(p, [{ lo: 2, hi: 5, rate: 1, beat: 0, rev: 0, on: 0 }], 1, 1), p);
  assert.deepStrictEqual(P.cyclePal(p, [{ lo: 2, hi: 5, rate: 0, beat: 0, rev: 0, on: 1 }], 1, 1), p);
  assert.deepStrictEqual(P.cyclePal(p, [{ lo: 4, hi: 4, rate: 9, beat: 0, rev: 0, on: 1 }], 1, 1), p);
  assert.deepStrictEqual(P.cyclePal(p, null, 1, 1), p); assert.deepStrictEqual(P.cyclePal(p, [{ lo: 2, hi: 5, rate: 1 }], 1, 0), [0, 1, 5, 2, 3, 4, 6, 7, 8, 9], 'on missing: on');
  // 0..3 one up: [3, 0, 1, 2, 4 ...]; then 2..4 (now 1, 2, 4) one up: 4, 1, 2
  assert.deepStrictEqual(P.cyclePal(p, [{ lo: 0, hi: 3, rate: 1, beat: 0, rev: 0, on: 1 }, { lo: 2, hi: 4, rate: 1, beat: 0, rev: 0, on: 1 }], 1, 0), [3, 0, 4, 1, 2, 5, 6, 7, 8, 9]);
  // the other order: 2..4 first ([0, 1, 4, 2, 3 ...]), then 0..3 (0, 1, 4, 2): 2, 0, 1, 4
  assert.deepStrictEqual(P.cyclePal(p, [{ lo: 2, hi: 4, rate: 1, beat: 0, rev: 0, on: 1 }, { lo: 0, hi: 3, rate: 1, beat: 0, rev: 0, on: 1 }], 1, 0), [2, 0, 1, 4, 3, 5, 6, 7, 8, 9]);
  assert.deepStrictEqual(P.cyclePal(ids(6), [{ lo: 3, hi: 255, rate: 1, beat: 0, rev: 0, on: 1 }], 1, 0), [0, 1, 2, 5, 3, 4], 'a run past the palette\'s end: cut to it');
});
T('twitter: a line one pixel high, lighter or darker than both its neighbours over four pixels or more; not an edge, a line two high or a short one', () => {
  const W = 12, H = 9, pal = [0x000, 0xFFF, 0x888, 0x100], bm = new Uint8Array(W * H), row = (y, x0, x1, c) => { for (let x = x0; x <= x1; ++x) bm[y * W + x] = c; };
  row(2, 1, 6, 1); // a white line, 6 long
  row(4, 0, 2, 1); // 3 long: too short
  row(6, 0, 11, 1); row(7, 0, 11, 1); // two high
  assert.deepStrictEqual(P.twitter(bm, W, H, pal), [[2, 1, 6]]);
  // dark on light: a black line in white
  const b2 = new Uint8Array(W * H).fill(1); for (let x = 3; x < 9; ++x) b2[4 * W + x] = 0; assert.deepStrictEqual(P.twitter(b2, W, H, pal), [[4, 3, 8]]);
  // an edge (black above, grey, white below) and a dim line (red 1 of 15 on black) do not
  const b3 = new Uint8Array(W * H); for (let x = 0; x < W; ++x) { b3[3 * W + x] = 2; for (let y = 4; y < H; ++y) b3[y * W + x] = 1; b3[1 * W + x] = 3; }
  assert.deepStrictEqual(P.twitter(b3, W, H, pal), []);
  // the step: a quarter of white's luma (3,750): a grey of 4 (4,000) on black twitters, 3 (3,000) does not
  const b4 = new Uint8Array(W * H); for (let x = 0; x < W; ++x) { b4[2 * W + x] = 1; b4[5 * W + x] = 2; }
  assert.deepStrictEqual(P.twitter(b4, W, H, [0x000, 0x444, 0x333]), [[2, 0, 11]]);
});
console.log(n + ' passed');
