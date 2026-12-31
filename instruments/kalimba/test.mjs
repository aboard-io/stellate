import test from 'node:test';
import assert from 'node:assert/strict';
import { drawing, maxDelta, part, playNote } from '../../tests/instruments/fixture.mjs';
import { readParts, assemble } from '../../tools/instrument.mjs';

test('kalimba has 17 fanned steel tines, soundhole and realistic handheld weight', () => {
  const s = assemble(readParts('kalimba'));
  assert.equal(s.voices.length, 17);
  assert(s.grams > 200 && s.grams < 650, 'weight ' + s.grams);
  assert(drawing(s).some(q => q.colour === 'blue' && q.motion?.vector != null));
});

test('longer bronze tines lower pitch, shorten decay and increase weight', async () => {
  const play = async (/** @type {object} */ spec) => (await playNote(spec, 64, .28)).L;
  const stock = assemble(readParts('kalimba'));
  const before = await play(stock);

  const p = readParts('kalimba');
  for (const k of Object.keys(p)) if (part(p, k).bank === 'tines') {
    part(p, k).of = 'bronze';
    part(p, k).length *= 1.15;
  }
  const remix = assemble(p);
  assert(remix.grams > stock.grams);
  assert(remix.voices[0].ratio < .65);
  assert(remix.voices[0].controls.damp < 1);
  const after = await play(remix);
  assert(after.every(Number.isFinite));
  const delta = maxDelta(after, before);
  assert(delta > 1e-4);
});
