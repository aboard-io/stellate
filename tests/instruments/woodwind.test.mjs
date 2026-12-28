import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble, performance, readParts, parseParts } from '../../tools/instrument.mjs';
test('a shorter pipe and a longer jet have separate controls', () => {
  assert.throws(() => parseParts('fit woodwind clarinet\npad vent role=wrong'));
  const pipe = readParts('clarinet');
  assert.equal(assemble(pipe).tables.registerKey.filter(Boolean).length, 1);
  pipe.bore.length *= 1.02;
  assert(performance(assemble(pipe), 64).patch.ops[0].fine < 0);
  const flute = readParts('flute');
  flute.lip.length *= 1.1;
  assert(performance(assemble(flute), 64).patch.ops[0].damp > 50);
});
