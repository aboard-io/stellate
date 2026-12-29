import test from 'node:test';
import assert from 'node:assert/strict';
import { longerPipe } from '../../parts/windkeys/remix.mjs';

test('soprano-sax drops a semitone with a longer path', async () => {
  const { stock } = await longerPipe('soprano-sax');
  assert.equal(stock.frame(56,1)[11],1);
  assert.equal(stock.frame(57,1)[11],0);
});
