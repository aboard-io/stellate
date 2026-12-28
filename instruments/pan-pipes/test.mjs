import test from 'node:test';
import assert from 'node:assert/strict';
import { longerPipe } from '../../parts/windkeys/remix.mjs';
import { performance } from '../../tools/instrument.mjs';

test('pan-pipes drops a semitone with a longer path', async () => {
  const { stock,longer } = await longerPipe('pan-pipes');
  assert.equal(performance(longer,66).patch.ops[0].fine,0);
  assert.equal(stock.frame(79,1)[1]-stock.frame(65,1)[1],26.6);
});
