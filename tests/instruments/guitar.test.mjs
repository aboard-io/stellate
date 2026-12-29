import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';

test('pick, bridge span and top feed separate guitar controls', () => {
  const p = readParts('steel-guitar');
  p.player.of = 'leather';
  p.nut.x -= .01;
  p.top.wall *= 1.2;
  const op = performance(assemble(p), 64).patch.ops[0];
  assert(op.pos < 64 && op.snap > 50 && op.fine < 0);
});
