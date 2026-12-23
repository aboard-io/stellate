// The cube's hand (ui/kit/cube.js): X and Y on the sheet, a pull past its upper or lower edge moves Z, and no jumps.
//   node tests/cube-drag.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const C = createRequire(import.meta.url)('../ui/kit/cube.js'), S = C.shape(120, 130);
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, a + ' is not ' + b);
const drag = (v, path, o) => { let last = null; const out = []; for (const [x, y] of path) { v = C.move(S, v, x, y, last, o); last = y; out.push(v); } return out; };

test('the point is where the hand is, and only X and Y move inside the sheet', () => {
  for (const p of [[0.5, 0.5], [0.2, 0.7], [0.9, 0.1]]) { const q = S.at(p[0], p[1], 0.4), v = C.move(S, [0, 0, 0.4], q[0], q[1], null); near(v[0], p[0]); near(v[1], p[1]); assert.equal(v[2], 0.4); }
});
test('pulling on past the top lifts the sheet, the point under the hand; back down is X and Y at once', () => {
  const [x, y] = S.at(0.5, 0.5, 0.3), up = drag([0.5, 0.5, 0.3], Array.from({ length: 30 }, (_, i) => [x, y - 2 * i])), top = up.at(-1);
  assert.ok(top[2] > 0.5 && top[2] < 1); near(S.at(...top)[1], y - 58);
  const back = C.move(S, top, x, y - 50, y - 58); assert.equal(back[2], top[2]); near(S.at(...back)[1], y - 50);
  const down = drag([0.5, 0.5, 0.9], Array.from({ length: 60 }, (_, i) => [x, y + 2 * i])); assert.equal(down.at(-1)[2], 0); // (and stops at the floor)
});
test('along the edge Z stays; a hand put down outside does not move it; a set without Z has none', () => {
  const [x, y] = S.at(0, 0, 0.5); assert.equal(C.move(S, [0.5, 0.5, 0.5], x, y - 40, null)[2], 0.5);
  assert.equal(C.move(S, [0, 0, 0.5], x + 40, y, y)[2], 0.5); assert.equal(C.move(S, [0, 0, 0.5], x, y - 20, y, { z: false })[2], 0.5);
});
test('no jumps: any path of small steps moves the point by small steps', () => {
  let seed = 3; const r = () => (seed = (seed * 48271) % 2147483647) / 2147483647 - 0.5; let x = 60, y = 65, v = [0.5, 0.5, 0.5], last = null;
  for (let i = 0; i < 20000; ++i) { x += r() * 4; y += r() * 4 + Math.sin(i / 200); if (y < -40 || y > 170) y = Math.max(-40, Math.min(170, y)); const n = C.move(S, v, x, y, last), a = S.at(...v), b = S.at(...n); assert.ok(n.every(q => q >= 0 && q <= 1)); if (i) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 9, i + ': ' + [a, b]); v = n; last = y; }
});
