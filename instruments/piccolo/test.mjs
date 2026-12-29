import test from 'node:test';
import assert from 'node:assert/strict';
import { longerPipe } from '../../parts/windkeys/remix.mjs';

test('piccolo drops a semitone with a longer path', async () => {
  const { stock } = await longerPipe('piccolo');
  assert.deepEqual(stock.frame(74,1).slice(1,7),Array(6).fill(1));
});
