// The film's breaker (src/vse88/Glitch.cpp, ui/video-glitch.wasm): what it writes is a JPEG, a wipe begins with the first
// picture whole and ends with the second, the same seed breaks it the same way, and the vectors it finds are the way a picture
// went.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const W = 640,
  H = 360,
  BYTES = W * H * 4;
const wasm = readFileSync(new URL('../ui/video-glitch.wasm', import.meta.url));
const { instance } = await WebAssembly.instantiate(wasm, { env: { emscripten_notify_memory_growth() {} } });
const g = /** @type {any} */ (instance.exports);
g._initialize();
g.gl_size(W, H);
const pic = i => new Uint8ClampedArray(g.memory.buffer, g.gl_pic(i), BYTES);
/** soft shapes, moved by dx and dy */
function scene(dx, dy, tint) {
  const d = new Uint8ClampedArray(BYTES);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const u = x - dx,
        v = y - dy,
        k = (y * W + x) * 4;
      d[k] = 128 + 60 * Math.sin(u / 17) + 50 * Math.cos(v / 23 + u / 41);
      d[k + 1] = 120 + 70 * Math.sin(v / 13 + u / 60);
      d[k + 2] = tint + 40 * Math.cos((u + v) / 29);
      d[k + 3] = 255;
    }
  return d;
}
const hash = () => pic(2).reduce((a, v) => (Math.imul(a, 31) + v) >>> 0, 7);
const a = scene(0, 0, 90),
  b = scene(40, 9, 170);

// a JPEG from its first mark to its last
const broken = seed => {
  pic(0).set(a);
  g.gl_break(40, 40, 0.8, 0.02, 0.3, 0, 0, seed);
  return hash();
};
const once = broken(5),
  file = new Uint8Array(g.memory.buffer, g.gl_file(), g.gl_fileSize()).slice();
assert.deepEqual([...file.slice(0, 3), ...file.slice(-2)], [0xff, 0xd8, 0xff, 0xff, 0xd9]);
assert.notEqual(broken(6), once, 'another seed, another breakage');
assert.equal(broken(5), once, 'the same seed, the same');

// the wipe: at its ends nothing is broken, and all of it is the one or the other
const cells = g.gl_cols() * g.gl_rows();
const take = t => {
  pic(0).set(a);
  pic(1).set(b);
  g.gl_take(32, 40, t, 0.45, 0.7, 0.05, 0.1, 0.45, 3);
  const second = new Uint8Array(g.memory.buffer, g.gl_state(), cells).filter(v => v === 1).length;
  return { broken: pic(2).filter((v, i) => i % 4 === 3 && v > 0).length, second };
};
assert.deepEqual(take(0), { broken: 0, second: 0 });
assert.deepEqual(take(1), { broken: 0, second: cells });
assert.ok(take(0.5).broken > W * H * 0.15, 'in the middle it is broken');

// motion: a picture moved by 6 and 4 is found to have been
pic(4).set(scene(0, 0, 90));
pic(5).set(scene(6, 4, 90));
g.gl_motion();
const middle = axis => {
  const v = new Int16Array(g.memory.buffer, g.gl_vectors(axis), cells),
    l = [];
  for (let y = 4; y < g.gl_rows() - 4; y++)
    for (let x = 4; x < g.gl_cols() - 4; x++) l.push(v[y * g.gl_cols() + x]);
  return Math.abs(l.sort((p, q) => p - q)[l.length >> 1]);
};
assert.deepEqual([middle(0), middle(1)], [6, 4]);
console.log('PASS video-breaker');
