// The axe (ui/table/things/axe, src/stellate88/table/Axe.h).
//   node tests/table/axe.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, peak } from './harness.mjs';
import { beside, worn } from './machines.mjs';

standard('axe', { note: null, set: { NOISE: 100 } });
const K = 'axe';
test('it comes down when it says, goes through strings, and each time somewhere else', async () => {
  const e = await start(beside(K, { EVERY: 2, FORCE: 1500, STEP: 5 }), { note: null }), n = []; let most = 0;
  for (let i = 0; i < 8; ++i) { const b = e.render(2); most = Math.max(most, peak(b)); n.push(worn(e).filter(q => q[0] === 'string').length); }
  assert(n[0] === 0 && n[1] > 0 && n[7] > n[2], n.join()); assert(most > 0.1 && most < 3.9, 'peak ' + most);
});
test('the same twice, and after a jump the same strings are gone', async () => {
  const s = beside(K, { EVERY: 2, FORCE: 1200 }), long = await start(s, { note: null }); long.render(9); const there = await start(s, { note: null, from: 4 }); there.render(1); assert.deepEqual(worn(there), worn(long)); assert(worn(long).length > 3);
});
test('it waits for a knock, falls once, and is wound up before the next', async () => {
  const e = await start(beside(K, { WAITS: 1, FORCE: 1000 }), { note: null }); e.render(3); assert.deepEqual(worn(e), []);
  const k = await start(beside(K, { WAITS: 1, FORCE: 1000 }, [], [['anvil', 190, 60, { EVERY: 0, WEIGHT: 40 }]]), { note: null }); k.render(2.4); assert(worn(k).length > 0, 'an anvil knocks on the table');
});
