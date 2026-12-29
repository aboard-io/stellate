import test from 'node:test';
import assert from 'node:assert/strict';
import { longerPipe } from '../../parts/windkeys/remix.mjs';

test('shakuhachi drops a semitone with a longer path', async () => {
  const { stock } = await longerPipe('shakuhachi');
  assert.deepEqual(stock.frame(62,1).slice(1),[1,1,1,1,1]);
});
