// The anvil (ui/table/things/anvil, src/stellate88/table/Anvil.h).
//   node tests/table/anvil.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, change, peak, T } from './harness.mjs';
import { beside, worn } from './machines.mjs';

standard('anvil', { note: null, set: { NOISE: 100 } });
const K = 'anvil';
test('higher and heavier does more, and it cracks the board', async () => {
  const go = async o => { const e = await start(beside(K, { EVERY: 0, ...o }), { note: null }); const p = Math.max(...[0, 1, 2, 3, 4, 5].map(() => peak(e.render(1)))); return [worn(e), p]; }, [small, p] = await go({ HIGH: 10, WEIGHT: 2 }), [big, q] = await go({ HIGH: 62, WEIGHT: 40 });
  assert(big.length > small.length, `${small.length} ${big.length}`); assert(big.some(x => x[0] === 'crack'), JSON.stringify(big)); assert(q > p && q < 3.9, `${p} ${q}`);
});
test('under an open lid the anvil breaks the lid and spares the wires', async () => {
  const gone = e => e.status().tabletop.things[0][15];
  const settings = { EVERY: 0, HIGH: 62, WEIGHT: 40 };
  async function drop(LID) {
    const e = await start(beside(K, settings, [], [], { LID }), { note: null });
    let height = 0;
    for (let i = 0; i < 60; ++i) {
      e.render(5 / 60);
      height = Math.max(height, e.status().tabletop.things[1][9]);
      if (LID < 100 && gone(e)) break;
    }
    return [e, worn(e), height];
  }
  const [e, open, high] = await drop(66.7), [, off, low] = await drop(100);
  assert(gone(e), 'the lid breaks');
  assert(high > 120 && low < 93, 'landing heights ' + [high, low]);
  // The shock can loosen a tuning pin through the case. Only the
  // unobstructed anvil reaches and parts the wires.
  const fray = open.find(q => q[0] === 'fray');
  assert(fray && open.some(([name, key]) => name.startsWith('tune') && key === fray[1]));
  assert(!open.some(([name]) => name === 'string'));
  assert(off.some(([name]) => name === 'string'));
  e.call('pause');
  const pieces = e => e.status().tabletop.bodies.filter(b => b[14] >= 0);
  assert(pieces(e).length > 0);

  const s = beside(K, { ...settings, WAITS: 100 }, [], [], { LID: 66.7 });
  const slot = s.things.findIndex(t => t.kind === 'piano');
  const broken = T.shards(e.call('tabletopBroken', 0, 0, slot));
  const as = T.acts.scars(s, { slot, list: open.map(q => [...q]), broken });
  const f = await start(as, { note: null });
  f.render(.3);
  assert.equal(gone(f), gone(e), 'the same boards are gone');
  assert(T.at(as, slot).broken.length > 0);
  const mended = T.acts.mend(as, { slot });
  assert(!T.at(mended, slot).broken);
  change(f, mended);
  f.render(.3);
  assert.equal(gone(f), 0, 'mended');
  assert.equal(pieces(f).length, 0, 'and nothing lies about');
});
test('dropped from high up it is felt by the leg nearest to it, and by no other', async () => {
  const e = await start(beside(K, { EVERY: 0, HIGH: 62, WEIGHT: 40 }, [], [], { LID: 100, WEAR: 100 }), { note: null }); e.render(6); const legs = worn(e).filter(q => q[0] === 'leg');
  assert.equal(legs.length, 1, JSON.stringify(legs)); assert(legs[0][2] > 0);
});
