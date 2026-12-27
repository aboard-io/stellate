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
test('under an open lid it is the lid that it meets, and no string', async () => {
  const go = async LID => { const e = await start(beside(K, { EVERY: 0, HIGH: 62, WEIGHT: 40 }, [], [], { LID }), { note: null }); e.render(5); return [worn(e), e.status().tabletop.things[1][3 + 6]]; }, [open, high] = await go(66.7), [off, low] = await go(100);
  assert(!open.some(x => x[0] === 'fray' || x[0] === 'string'), JSON.stringify(open)); assert(off.some(x => x[0] === 'fray' || x[0] === 'string'), JSON.stringify(off)); assert(high > 120 && low < 93, `it lands ${high} cm up, and ${low} without the lid`);
});
test('dropped from high up it is felt by the leg nearest to it, and by no other', async () => {
  const e = await start(beside(K, { EVERY: 0, HIGH: 62, WEIGHT: 40 }, [], [], { LID: 100, WEAR: 100 }), { note: null }); e.render(6); const legs = worn(e).filter(q => q[0] === 'leg');
  assert.equal(legs.length, 1, JSON.stringify(legs)); assert(legs[0][2] > 0);
});
