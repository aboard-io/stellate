import test from 'node:test';
import assert from 'node:assert/strict';
import { longerPipe } from '../../parts/windkeys/remix.mjs';

test('recorder drops a semitone with a longer path', async () => {
  const { stock } = await longerPipe('recorder');
  assert(stock.draw.filter(q=>q.of==='maple' && q.rings).every(q=>q.axis==='y'));
  assert.deepEqual(stock.frame(73,1).slice(8,10),[1,0]);
});
