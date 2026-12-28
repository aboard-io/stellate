import test from 'node:test';
import assert from 'node:assert/strict';
import { longerPipe } from '../../parts/windkeys/remix.mjs';
import { reference } from './compiler.mjs';

test('tenor-trombone drops a semitone with a longer path', async () => {
  const { stock } = await longerPipe('tenor-trombone', (parts,factor) => {
    parts.bore.length += reference(null,parts).span*(factor-1)/2;
  });
  assert.equal(stock.frame(46,1)[1],0);
  assert(Math.abs(stock.frame(40,1)[1]-56.75)<.1);
});
