// PAINT's raster and the DVE's maths, in node: what each draws, exactly. The DVE's pixels
// for a few poses and a MOVE are pinned by hash: they are the integers the chip's C++ will be held to, so a change
// that moves one is a change to the machine (say so in the spec, as a chip's golden).
//   node tests/paint.test.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert';
const require = createRequire(import.meta.url);
const R = require('../ui/os/app/raster.js'), DV = require('../ui/os/app/dve.js');
const hash = px => { let x = 2166136261 >>> 0; for (const v of px) { x ^= v; x = Math.imul(x, 16777619) >>> 0; } return x.toString(16); };
const count = b => b.px.reduce((n, v) => n + (v ? 1 : 0), 0);
const box = b => { let x0 = b.w, x1 = -1, y0 = b.h, y1 = -1; b.px.forEach((v, i) => { if (!v) return; const x = i % b.w, y = (i / b.w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }); return [x0, y0, x1, y1]; };
let n = 0; const T = (name, f) => { f(); n++; console.log('ok  ' + name); };

T('a line has both ends and a pixel for each step of its long axis', () => {
  const b = R.make(32, 16); R.line(b, 2, 3, 20, 9, 5);
  assert.strictEqual(R.get(b, 2, 3), 5); assert.strictEqual(R.get(b, 20, 9), 5); assert.strictEqual(count(b), 19);
  const c = R.make(32, 16); R.line(c, 20, 9, 2, 3, 5); assert.strictEqual(count(c), 19);
});
T('a box from either corner; filled, its area', () => {
  const b = R.make(32, 16); R.box(b, 10, 12, 3, 2, 1); assert.deepStrictEqual(box(b), [3, 2, 10, 12]); assert.strictEqual(count(b), 2 * 8 + 2 * 9);
  const f = R.make(32, 16); R.box(f, 3, 2, 10, 12, 1, true); assert.strictEqual(count(f), 8 * 11);
});
T('an ellipse is symmetric and within its radii; a radius of 0 is a line', () => {
  const b = R.make(64, 64); R.ellipse(b, 30, 30, 12, 7, 1, true);
  assert.deepStrictEqual(box(b), [18, 23, 42, 37]);
  for (let y = 0; y <= 60; ++y) for (let x = 0; x <= 60; ++x) assert.strictEqual(R.get(b, x, y), R.get(b, 60 - x, 60 - y), 'symmetric at ' + x + ',' + y);
  const o = R.make(64, 64); R.ellipse(o, 30, 30, 12, 7, 1); assert(count(o) < count(b) && count(o) > 40, 'the outline: ' + count(o));
  for (let y = 23; y <= 37; ++y) { let run = 0, runs = 0; for (let x = 0; x < 64; ++x) { const on = R.get(o, x, y) === 1; if (on && !run) runs++; run = on ? 1 : 0; } assert(runs >= 1 && runs <= 2, 'row ' + y + ': ' + runs + ' runs'); }
  const l = R.make(16, 16); R.ellipse(l, 8, 8, 5, 0, 1, true); assert.strictEqual(count(l), 11);
});
T('flood fill takes the 4-connected area and stops at a diagonal', () => {
  const b = R.make(16, 16); R.box(b, 2, 2, 12, 12, 3); R.line(b, 2, 2, 12, 12, 3);
  const k = R.flood(b, 10, 4, 7); assert.strictEqual(k, count({ px: b.px.map(v => v === 7 ? 1 : 0) }));
  assert.strictEqual(R.get(b, 4, 10), 0, 'the other side of the diagonal is left'); assert.strictEqual(R.flood(b, 10, 4, 7), 0, 'the same colour again: nothing');
});
T('brushes: round and square, stamped in COLOUR, MATTE and REPLACE', () => {
  assert.strictEqual(count(R.round(1)), 1); assert.strictEqual(count(R.round(3)), 5); // (a plus)
  assert.strictEqual(count(R.round(5)), 21); assert.strictEqual(count(R.square(4)), 16);
  const br = R.make(3, 1); Object.assign(br, { ox: 1, oy: 0, key: 0 }); br.px.set([4, 0, 6]);
  const b = R.make(8, 4, 9);
  R.stamp(b, br, 2, 1, 'MATTE'); assert.deepStrictEqual([...b.px.slice(8, 12)], [9, 4, 9, 6]);
  R.stamp(b, br, 2, 2, 'COLOUR', 2); assert.deepStrictEqual([...b.px.slice(16, 20)], [9, 2, 9, 2]);
  R.stamp(b, br, 2, 3, 'REPLACE'); assert.deepStrictEqual([...b.px.slice(24, 28)], [9, 4, 0, 6]);
  const g = R.grab(b, 1, 1, 3, 3, 9); assert.deepStrictEqual([g.w, g.h, g.ox, g.oy, g.key], [3, 3, 1, 1, 9]); assert.deepStrictEqual([...g.px.slice(0, 3)], [4, 9, 6]);
});
T('the sine table: a quarter wave, exact at the quadrants, sin and cos a quarter apart', () => {
  assert.strictEqual(DV.SIN.length, 257); assert.deepStrictEqual([DV.sin(0), DV.sin(256), DV.sin(512) + 0, DV.sin(768), DV.sin(1024 + 256), DV.sin(-256)], [0, 4096, 0, -4096, 4096, -4096]);
  for (let a = -2048; a < 2048; a += 7) assert.strictEqual(DV.cos(a), DV.sin(a + 256));
  for (let a = 0; a < 1024; ++a) assert(Math.abs(DV.sin(a) - 4096 * Math.sin(a * Math.PI / 512)) <= 0.5, 'sin ' + a);
  assert.deepStrictEqual([DV.deg(90), DV.deg(-90), DV.deg(45), DV.deg(360), DV.deg(1)], [256, -256, 128, 1024, 3]);
});
const flat = R.make(320, 200);
const brush = (() => { const b = R.make(40, 24); Object.assign(b, { ox: 20, oy: 12, key: 0 }); for (let j = 0; j < 24; ++j) for (let i = 0; i < 40; ++i) b.px[j * 40 + i] = 1 + ((i >> 2) + (j >> 2)) % 30; return b; })();
T('DVE: facing the eye on the picture\'s plane, a brush lands exactly as R.stamp puts it, anywhere', () => {
  for (const [x, y] of [[160, 100], [3, 197], [319, 0], [77, 41]]) {
    const a = R.copy(flat), b = R.copy(flat); DV.stamp(a, brush, { x, y }); R.stamp(b, brush, x, y, 'MATTE'); assert.strictEqual(hash(a.px), hash(b.px), 'at ' + x + ',' + y);
  }
});
T('DVE: a quarter turn about Z stands the brush on end; twice as far away it is half the size', () => {
  const a = R.copy(flat); DV.stamp(a, brush, { x: 160, y: 100, az: 256 }); const [x0, y0, x1, y1] = box(a); assert.deepStrictEqual([x1 - x0 + 1, y1 - y0 + 1], [24, 40]);
  const f = R.copy(flat); DV.stamp(f, brush, { x: 160, y: 100, z: DV.EYE }); const q = box(f); assert.deepStrictEqual([q[2] - q[0] + 1, q[3] - q[1] + 1], [20, 12]);
});
T('DVE: turned 60 degrees about Y it is half as wide, its near side taller; edge on it is not drawn; turned round it is mirrored', () => {
  const a = R.copy(flat); DV.stamp(a, brush, { x: 160, y: 100, ay: DV.deg(60) }); const [x0, , x1] = box(a); assert(Math.abs((x1 - x0 + 1) - 20) <= 2, 'width ' + (x1 - x0 + 1));
  const e = R.copy(flat); assert.strictEqual(DV.stamp(e, brush, { x: 160, y: 100, ay: 256 }), 0);
  const m = R.copy(flat), r = R.copy(flat); DV.stamp(m, brush, { x: 160, y: 100, ay: 512 }); DV.stamp(r, brush, { x: 160, y: 100 });
  for (let j = 0; j < 24; ++j) for (let i = 0; i < 40; ++i) assert.strictEqual(R.get(m, 140 + i, 88 + j), R.get(r, 179 - i, 88 + j), 'mirrored at ' + i + ',' + j);
});
T('DVE: the pixels of four poses and a MOVE are what they were (the chip will be held to these)', () => {
  const want = ['a3702225', '4d289395', 'ee0835df', 'cb3de9d4'];
  const poses = [{ x: 160, y: 100 }, { x: 100, y: 80, z: 120, ax: DV.deg(30), ay: DV.deg(-50), az: DV.deg(20) }, { x: 200, y: 120, z: -80, ax: DV.deg(170), az: DV.deg(400) }, { x: 20, y: 10, z: 600, ay: DV.deg(89) }];
  poses.forEach((p, i) => { const c = R.copy(flat); DV.stamp(c, brush, p); assert.strictEqual(hash(c.px), want[i], 'pose ' + i); });
  const fr = [0, 1, 2, 3, 4, 5].map(() => R.copy(flat));
  assert.deepStrictEqual(DV.move(fr, brush, { x: 60, y: 100, dx: 200, dy: -20, dz: 400, ax: 90, ay: 360, az: -180, n: 6, ease: 3, trails: 2 }, { mode: 'COLOUR', ramp: [32, 47] }), [0, 1, 2, 3, 4, 5]);
  assert.strictEqual(fr.map(f => hash(f.px)).join(' '), 'c73279c5 1ddbdce4 4710f38c 84d567d0 236981f1 dd9e49f1');
});
T('MOVE: easing starts and ends where an even move does; trails draw the steps before; STILL puts them all in one frame', () => {
  for (const e of [0, 1, 2, 3]) { assert.strictEqual(DV.ease(0, 8, e), 0); assert.strictEqual(DV.ease(7, 8, e), 4096); }
  assert(DV.ease(2, 8, 1) < DV.ease(2, 8, 0) && DV.ease(2, 8, 2) > DV.ease(2, 8, 0), 'in is slow away, out is quick away');
  assert.strictEqual(DV.ease(7, 8, 0, 1), 3584, 'cyclic: the last step one short of the end');
  const m = { x: 40, y: 100, dx: 240, n: 5 }, one = [0, 1, 2, 3, 4].map(() => R.copy(flat)), all = [0, 1, 2, 3, 4].map(() => R.copy(flat));
  DV.move(one, brush, m); DV.move(all, brush, Object.assign({ trails: 64 }, m));
  assert(count(all[4]) > 4 * count(one[4]) && count(all[0]) === count(one[0]), 'the last frame holds every step');
  const still = [R.copy(flat)]; assert.deepStrictEqual(DV.move(still, brush, Object.assign({ still: 1 }, m)), [0]); assert.strictEqual(hash(still[0].px), hash(all[4].px));
});
console.log(n + ' passed');
