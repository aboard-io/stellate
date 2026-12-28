import test from 'node:test';
import assert from 'node:assert/strict';
import { longerPipe } from '../../parts/windkeys/remix.mjs';

test('alto-sax drops a semitone with a longer path', async () => {
  const { stock } = await longerPipe('alto-sax');
  assert.equal(stock.frame(49,1)[2],1);
  assert.equal(stock.frame(50,1)[2],0);
});
