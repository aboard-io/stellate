// The anvil (ui/table/things/anvil, src/stellate88/table/Anvil.h).
//   node tests/table/anvil.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, peak } from './harness.mjs';
import { beside, worn } from './machines.mjs';

standard('anvil', { note: null, set: { NOISE: 100 } });
const K = 'anvil';
test('higher and heavier does more, and it cracks the board', async () => {
  const go = async o => { const e = await start(beside(K, { EVERY: 0, ...o }), { note: null }); const p = Math.max(...[0, 1, 2, 3, 4, 5].map(() => peak(e.render(1)))); return [worn(e), p]; }, [small, p] = await go({ HIGH: 10, WEIGHT: 2 }), [big, q] = await go({ HIGH: 62, WEIGHT: 40 });
  assert(big.length > small.length, `${small.length} ${big.length}`); assert(big.some(x => x[0] === 'crack'), JSON.stringify(big)); assert(q > p && q < 3.9, `${p} ${q}`);
});
