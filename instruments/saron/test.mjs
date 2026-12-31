import test from 'node:test';
import assert from 'node:assert/strict';
import { drawing, maxDelta, part, playNote } from '../../tests/instruments/fixture.mjs';
import { readParts, assemble } from '../../tools/instrument.mjs';

test('saron has 7 bronze keys on a wooden trough resonator and T-shaped tabuh', () => {
  const s = assemble(readParts('saron'));
  assert.equal(s.voices.length, 7);
  assert(s.grams > 6500 && s.grams < 15000, 'weight ' + s.grams);
  assert(drawing(s).some(q => q.colour === 'blue' && q.motion?.vector != null));
});

test('longer rosewood keys lower pitch, dampen faster and reduce weight', async () => {
  const play = async (/** @type {object} */ spec) => (await playNote(spec, 64, .28)).L;
  const stock = assemble(readParts('saron'));
  const before = await play(stock);

  const p = readParts('saron');
  for (const k of Object.keys(p)) if (part(p, k).bank === 'keys') {
    part(p, k).of = 'rosewood';
    part(p, k).length *= 1.1;
  }
  const remix = assemble(p);
  assert(remix.grams < stock.grams);
  assert(remix.voices[0].ratio < .95);
  // On HAND (Struck.cpp), higher material loss gives higher damp (shorter decay).
  assert(remix.voices[0].controls.damp > 1);
  const after = await play(remix);
  assert(after.every(Number.isFinite));
  const delta = maxDelta(after, before);
  assert(delta > 1e-4);
});
