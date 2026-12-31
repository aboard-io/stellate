import test from 'node:test';
import assert from 'node:assert/strict';
import { drawing, maxDelta, part, playNote } from '../../tests/instruments/fixture.mjs';
import { readParts, assemble } from '../../tools/instrument.mjs';

test('xylophone has 44 rosewood bars with raised accidentals and realistic mass', () => {
  const s = assemble(readParts('xylophone'));
  assert.equal(s.voices.length, 44);
  assert(s.grams > 22000 && s.grams < 45000, 'weight ' + s.grams);
  assert(drawing(s).some(q => q.colour === 'blue' && q.motion?.vector != null));
});

test('aluminium bars and shorter pipes raise pitch, lengthen decay and change weight', async () => {
  const play = async (/** @type {object} */ spec) => (await playNote(spec, 72, .25)).L;
  const stock = assemble(readParts('xylophone'));
  const before = await play(stock);

  const p = readParts('xylophone');
  for (const k of Object.keys(p)) {
    if (part(p, k).bank === 'notes') part(p, k).of = 'aluminium';
    if (part(p, k).bank === 'pipes') part(p, k).length *= .8;
  }
  const remix = assemble(p);
  assert(remix.grams > stock.grams);
  assert(remix.voices[0].ratio > 1.2);
  assert(remix.voices[0].controls.damp > 1);
  assert(remix.voices[0].controls.posZ > 1);
  const after = await play(remix);
  assert(after.every(Number.isFinite));
  const delta = maxDelta(after, before);
  assert(delta > 1e-4);
});
