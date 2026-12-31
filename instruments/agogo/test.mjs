import test from 'node:test';
import assert from 'node:assert/strict';
import { drawing, maxDelta, part, playNote } from '../../tests/instruments/fixture.mjs';
import { readParts, assemble } from '../../tools/instrument.mjs';

test('agogo has two conical bells joined by a U-bow and wooden beater', () => {
  const s = assemble(readParts('agogo'));
  assert.equal(s.voices.length, 2);
  assert(s.grams > 500 && s.grams < 1600, 'weight ' + s.grams);
  assert(drawing(s).some(q => q.colour === 'blue' && q.motion?.vector === 2));
});

test('larger brass bells and softer beater lower pitch, shorten decay and change sound', async () => {
  const play = async (/** @type {object} */ spec) => (await playNote(spec, 64, .25)).L;
  const stock = assemble(readParts('agogo'));
  const before = await play(stock);

  const p = readParts('agogo');
  part(p, 'lowbell').of = 'brass';
  part(p, 'lowbell').length *= 1.15;
  part(p, 'beater').of = 'yarn';
  const remix = assemble(p);
  assert(remix.grams > stock.grams);
  assert(remix.voices[0].ratio < .7);
  // PHYS (Struck.cpp): brass has higher loss than iron -> higher damp (shorter decay).
  assert(remix.voices[0].controls.damp > 1);
  assert(remix.voices[0].controls.pos < .6);
  const after = await play(remix);
  assert(after.every(Number.isFinite));
  const delta = maxDelta(after, before);
  assert(delta > 1e-4);
});
