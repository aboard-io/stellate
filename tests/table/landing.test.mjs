// Freeze the hand's last frame. Inspect the landing before place() can rescue it.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { T, Solid } from './drawn.mjs';

vm.runInThisContext(readFileSync('ui/table/hands.js', 'utf8'));
const hands = globalThis.S88TableHands;
assert(await hands.load(readFileSync('ui/table/hand.wasm')));
const own = hands.own(); own.step = () => {};
const s = T.state({ things: [
  { slot: 0, kind: 'out', x: -50, y: 0 },
  { slot: 1, kind: 'harp', x: 0, y: 0 },
] });
const [out, harp] = T.bodies(s);
let failures = 0;
for (const [height, tilt] of [[13, 0], [13, 30], [0.02, 0]]) {
  const grip = hands.make(T, s, [], 'g0');
  grip.let_go();
  const a = tilt * Math.PI / 360;
  new Float32Array(own.memory.buffer, own.numbers(), 7).set([0, 0, height, -Math.sin(a), 0, 0, Math.cos(a)]);
  own.put(0); // (the first thing there is)
  let under = 0;
  for (let i = 0; i < 90 && grip.step(1 / 120); ++i) {
    const p = grip.pose('g0');
    if (height > 1 && p.z < 12.8 && !Solid.clear({ ...out, ...p }, [harp])) ++under;
  }
  const p = grip.pose('g0');
  const [, x, y] = grip.places().things.find(t => t[0] === 0);
  const gap = Solid.gap({ ...out, x, y }, harp);
  console.log({ height, tilt, gap, under });
  if (gap < 0 || under || p.z || Math.hypot(p.x - x, p.y - y) > 0.001) ++failures;
  grip.end();
}
assert.equal(failures, 0);
