import test from 'node:test';
import assert from 'node:assert/strict';
import { longerPipe } from '../../parts/windkeys/remix.mjs';

test('bass-clarinet drops a semitone with a longer path', async () => {
  const { stock } = await longerPipe('bass-clarinet');
  assert.deepEqual(stock.frame(34,1).slice(8,12),[1,1,1,1]);
  assert.deepEqual(stock.frame(38,1).slice(8,12),[0,0,0,0]);
});
