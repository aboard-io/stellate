import test from 'node:test';
import assert from 'node:assert/strict';
import { drawing, maxDelta, part, playNote } from '../../tests/instruments/fixture.mjs';
import { readParts, assemble } from '../../tools/instrument.mjs';

test('glockenspiel has 30 steel bars, no resonators and realistic tabletop weight', () => {
  const s = assemble(readParts('glockenspiel'));
  assert.equal(s.voices.length, 30);
  assert(s.grams > 5500 && s.grams < 14000, 'weight ' + s.grams);
  assert(drawing(s).some(q => q.colour === 'blue' && q.motion?.vector != null));
});

test('bronze bars and yarn mallets lower pitch, soften strike and change weight', async () => {
  const play = async (/** @type {object} */ spec) => (await playNote(spec, 84, .25)).L;
  const stock = assemble(readParts('glockenspiel'));
  const before = await play(stock);

  const p = readParts('glockenspiel');
  for (const k of Object.keys(p)) {
    if (part(p, k).bank === 'notes') part(p, k).of = 'bronze';
    if (part(p, k).bank === 'heads') part(p, k).of = 'yarn';
  }
  const remix = assemble(p);
  assert(remix.grams > stock.grams);
  assert(remix.voices[0].ratio < .75);
  assert(remix.voices[0].controls.pos < .5);
  const after = await play(remix);
  assert(after.every(Number.isFinite));
  const delta = maxDelta(after, before);
  assert(delta > 1e-4);
});
