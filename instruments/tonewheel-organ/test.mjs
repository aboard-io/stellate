import test from 'node:test';
import assert from 'node:assert/strict';
import { remix } from '../../parts/keyboardmanual/remix.mjs';

test('tonewheel-organ A4 with five percent more radius', async () => {
  const { before, after } = await remix('tonewheel-organ', 'gears', 'radius', 1/1.05);
  assert(after.posY < before.posY);
});
