import test from 'node:test';
import assert from 'node:assert/strict';
import { longerPipe } from '../../parts/windkeys/remix.mjs';

test('contrabassoon drops a semitone with a longer path', async () => {
  const { stock } = await longerPipe('contrabassoon');
  assert.equal(stock.draw.filter(q=>q.line).length,5);
  assert(stock.outlets[0][1]>90);
});
