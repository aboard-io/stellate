import test from 'node:test';
import assert from 'node:assert/strict';
import { longerPipe } from '../../parts/windkeys/remix.mjs';

test('english-horn drops a semitone with a longer path', async () => {
  const { stock } = await longerPipe('english-horn');
  assert.equal(stock.draw.filter(q=>q.of==='cane').length,2);
  assert.deepEqual(stock.frame(67,1).slice(7,9),[0,1]);
});
