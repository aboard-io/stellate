import test from 'node:test';
import assert from 'node:assert/strict';
import { longerPipe } from '../../parts/windkeys/remix.mjs';

test('baritone-sax drops a semitone with a longer path', async () => {
  const { stock } = await longerPipe('baritone-sax');
  assert.equal(stock.frame(37,1)[2],1);
  assert.equal(stock.frame(38,1)[2],0);
});
