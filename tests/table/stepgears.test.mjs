// The step gears (ui/table/things/stepgears): the standard questions. What it does in a train is in singwheel.test.mjs.
//   node tests/table/stepgears.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { standard, T } from './harness.mjs';
standard('stepgears', { note: null, silent: {} });

test('the wheels of each pair have just the teeth its speed asks for, and theirs meet: none slips on the other', () => {
  const g = T.kind('stepgears').gear, look = JSON.parse(/PAIRS = (\[\[.*?\]\])/.exec(readFileSync(new URL('../../ui/table/things/stepgears/look.js', import.meta.url), 'utf8'))?.[1] || '[]'); assert.equal(look.length, g.arbors.length);
  const first = look[0][1] / look[0][0]; look.forEach(([middle, own], i) => assert(Math.abs(first * middle / own - g.arbors[i][2]) < 1e-7, `arbor ${i}: ${middle}:${own}`));
});
