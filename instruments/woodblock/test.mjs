import test from 'node:test';
import assert from 'node:assert/strict';
import { drawing, maxDelta, part, playNote } from '../../tests/instruments/fixture.mjs';
import { readParts, assemble } from '../../tools/instrument.mjs';

test('woodblock has hollowed slot cavity, cushioned mount and concert mallet', () => {
  const s = assemble(readParts('woodblock'));
  assert.equal(s.voices.length, 1);
  assert(s.grams > 500 && s.grams < 1400, 'weight ' + s.grams);
  assert(drawing(s).some(q => q.of === 'blackLacquer'));
  assert(drawing(s).some(q => q.colour === 'blue' && q.motion?.roll !== undefined && q.motion.roll < 0));
});

test('longer cedar woodblock and yarn mallet lower pitch, dampen faster and soften strike', async () => {
  const play = async (/** @type {object} */ spec) => (await playNote(spec, 64, .25)).L;
  const stock = assemble(readParts('woodblock'));
  const before = await play(stock);

  const p = readParts('woodblock');
  part(p, 'block').of = 'cedar';
  part(p, 'block').length = .25;
  part(p, 'beater').of = 'yarn';
  const remix = assemble(p);
  assert(remix.grams < stock.grams);
  assert(remix.voices[0].ratio < .85);
  // PHYS (Struck.cpp): cedar has higher loss than rosewood -> higher damp (shorter decay).
  assert(remix.voices[0].controls.damp > 1);
  assert(remix.voices[0].controls.pos < .5);
  const after = await play(remix);
  assert(after.every(Number.isFinite));
  const delta = maxDelta(after, before);
  assert(delta > 1e-4);
});
