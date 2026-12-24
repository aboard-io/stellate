// Lines wrapped in a narrow window: how tall each is guessed to be, and where each begins. MIT
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { tops, rowsOf, hangOf } = createRequire(import.meta.url)('../ui/lib/atlas/text-view.js');

assert.equal(rowsOf('', 40), 1);
assert.equal(rowsOf('x'.repeat(40), 40), 1);
assert.equal(rowsOf('x'.repeat(41), 40), 2);
assert(rowsOf('x'.repeat(400), 40) >= 10);
assert.equal(hangOf('    a', 40), 6);
assert(hangOf(' '.repeat(60) + 'a', 30) <= 10, 'a deep line keeps two thirds of the width');

// against the plain way of adding up, with heights that change in any order
let seed = 7;
const any = n => (seed = seed * 16807 % 2147483647) % n;
const N = 500, p = tops(N), rows = Array(N).fill(1);
for (let k = 0; k < 3000; ++k) {
  const i = any(N), n = 1 + any(9);
  assert.equal(p.set(i, n), rows[i] !== n);
  rows[i] = n;
  if (k % 10) continue;
  const at = any(N + 1), top = rows.slice(0, at).reduce((a, b) => a + b, 0);
  assert.equal(p.top(at), top);
  if (at < N) assert.equal(p.at(top + rows[at] - 0.01), at);
}
assert.equal(p.all, rows.reduce((a, b) => a + b, 0));
console.log('wrapped lines: heights, tops and the line at a height');
