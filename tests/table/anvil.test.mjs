// The anvil (ui/table/things/anvil, src/stellate88/table/Anvil.h).
//   node tests/table/anvil.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, change, peak, T } from './harness.mjs';
import { beside, worn } from './machines.mjs';

standard('anvil', { note: null, set: { NOISE: 100 } });
const K = 'anvil';
test('higher and heavier does more, and it cracks the board', async () => {
  // Both drops can reach the output ceiling. Compare peaks with 12 dB of headroom.
  const go = async o => { const e = await start(T.state({ ...beside(K, { EVERY: 0, ...o }), level: 25 }), { note: null }); const p = Math.max(...[0, 1, 2, 3, 4, 5].map(() => peak(e.render(1)))); return [worn(e), 4 * p]; }, [small, p] = await go({ HIGH: 10, WEIGHT: 2 }), [big, q] = await go({ HIGH: 62, WEIGHT: 40 });
  assert(big.length > small.length, `${small.length} ${big.length}`); assert(big.some(x => x[0] === 'crack'), JSON.stringify(big)); assert(q > p && q < 3.9, `${p} ${q}`);
});
test('under an open lid it is the lid that it meets, and no string; and that goes to pieces, that fall and lie there', async () => {
  const gone = e => e.status().tabletop?.things[0][3 + 12] || 0, go = async (LID, secs) => { const e = await start(beside(K, { EVERY: 0, HIGH: 62, WEIGHT: 40 }, [], [], { LID }), { note: null }); const b = []; for (let i = 0; i < 60 && !(LID < 100 && gone(e)); ++i) { e.render(secs / 60); b.push(e.status().tabletop.things[1][3 + 6]); } return [e, worn(e), Math.max(...b)]; };
  const [e, open, high] = await go(66.7, 5), [, off, low] = await go(100, 5), wires = l => l.some(x => x[0] === 'fray' || x[0] === 'string');
  assert(gone(e), 'the lid breaks'); assert(!wires(open), JSON.stringify(open)); assert(wires(off), JSON.stringify(off)); assert(high > 120 && low < 93, `it lands ${high} cm up, and ${low} without the lid`);
  e.call('pause'); const lie = e.status().tabletop.bodies.filter(b => b[14] >= 0); assert(lie.length > 0, 'pieces of it go about');
  // (written down, the next round begins with it as it was; and mended, it is whole)
  const s = beside(K, { EVERY: 0, HIGH: 62, WEIGHT: 40, WAITS: 100 }, [], [], { LID: 66.7 }), slot = s.things.findIndex(t => t.kind === 'piano'), as = T.acts.scars(s, { slot, list: open.map(q => [...q]), broken: T.shards(e.call('tabletopBroken', 0, 0, slot)) }), f = await start(as, { note: null });
  f.render(0.3); assert.equal(gone(f), gone(e), 'the same boards are gone'); assert(T.at(as, slot).broken.length > 0);
  const mended = T.acts.mend(as, { slot }); assert(!T.at(mended, slot).broken); change(f, mended); f.render(0.3); assert.equal(gone(f), 0, 'mended'); assert.equal(f.status().tabletop.bodies.filter(b => b[14] >= 0).length, 0, 'and nothing lies about');
});
test('dropped from high up it is felt by the leg nearest to it, and by no other', async () => {
  const e = await start(beside(K, { EVERY: 0, HIGH: 62, WEIGHT: 40 }, [], [], { LID: 100, WEAR: 100 }), { note: null }); e.render(6); const legs = worn(e).filter(q => q[0] === 'leg');
  assert.equal(legs.length, 1, JSON.stringify(legs)); assert(legs[0][2] > 0);
});
