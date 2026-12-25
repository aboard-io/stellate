// Freeze the last Rapier frame. Inspect the landing before place() can rescue it.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { T, Solid } from './drawn.mjs';
import * as R from '../../ui/lib/rapier/rapier.js';

let box;
class World extends R.World {
  createRigidBody(desc) {
    const body = super.createRigidBody(desc);
    if (!box) box = body;
    return body;
  }
  step() {}
}
globalThis.S88RapierModule = Promise.resolve({ ...R, World });
vm.runInThisContext(readFileSync('ui/table/hands.js', 'utf8'));
const hands = globalThis.S88TableHands;
assert(await hands.load());
const s = T.state({ things: [
  { slot: 0, kind: 'out', x: -50, y: 0 },
  { slot: 1, kind: 'harp', x: 0, y: 0 },
] });
const [out, harp] = T.bodies(s);
let failures = 0;
for (const [height, tilt] of [[13, 0], [13, 30], [0.02, 0]]) {
  box = null;
  const grip = hands.make(T, s, [], 'g0');
  grip.let_go();
  box.setTranslation({ x: 0, y: height, z: 0 }, true);
  const a = tilt * Math.PI / 360;
  box.setRotation({ x: Math.sin(a), y: 0, z: 0, w: Math.cos(a) }, true);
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
