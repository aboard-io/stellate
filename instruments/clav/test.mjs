import test from 'node:test';
import assert from 'node:assert/strict';
import { remix } from '../../parts/keyboardmanual/remix.mjs';

test('clav A4 with five percent more length', async () => {
  const { before, after } = await remix('clav', 'wires', 'length', 1/1.05);
  assert(after.pos < before.pos);
  assert(after.damp > before.damp);
});
