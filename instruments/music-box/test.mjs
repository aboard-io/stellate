import test from 'node:test';
import assert from 'node:assert/strict';
import { drawing, maxDelta, part, playNote } from '../../tests/instruments/fixture.mjs';
import { readParts, assemble } from '../../tools/instrument.mjs';

test('music box has 30 comb teeth, pinned turning brass cylinder and governor', () => {
  const s = assemble(readParts('music-box'));
  assert.equal(s.voices.length, 30);
  assert(s.grams > 400 && s.grams < 1500, 'weight ' + s.grams);
  assert.equal(s.frame(64, 1)[4], 1);
  const pins = drawing(s).filter(q => q.colour === 'blue' && q.motion?.roll);
  assert(pins.length >= 60 && pins.every(q => q.motion?.rpm === 3));
  assert(drawing(s).some(q => q.motion?.turn && q.motion.rpm === 240));
});

test('longer bronze comb teeth and softer drum lower pitch, soften pluck and change decay', async () => {
  const play = async (/** @type {object} */ spec) => (await playNote(spec, 67, .28)).L;
  const stock = assemble(readParts('music-box'));
  const before = await play(stock);

  const p = readParts('music-box');
  part(p, 'drum').of = 'maple';
  for (const k of Object.keys(p)) if (part(p, k).bank === 'teeth') {
    part(p, k).of = 'bronze';
    part(p, k).length *= 1.12;
  }
  const remix = assemble(p);
  assert.notEqual(remix.grams, stock.grams);
  assert(remix.voices[0].ratio < .7);
  assert(remix.voices[0].controls.pos < .8);
  assert(remix.voices[0].controls.damp < 1);
  const after = await play(remix);
  assert(after.every(Number.isFinite));
  const delta = maxDelta(after, before);
  assert(delta > 1e-4);
});
