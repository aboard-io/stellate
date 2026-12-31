import test from 'node:test';
import assert from 'node:assert/strict';
import { drawing, maxDelta, part, playNote } from '../../tests/instruments/fixture.mjs';
import { readParts, assemble } from '../../tools/instrument.mjs';

test('crotales has 25 cast bronze discs on tiered bars and realistic orchestral weight', () => {
  const s = assemble(readParts('crotales'));
  assert.equal(s.voices.length, 25);
  assert(s.grams > 10000 && s.grams < 24000, 'weight ' + s.grams);
  assert(drawing(s).some(q => q.colour === 'blue' && q.motion?.vector != null));
});

test('wider aluminium discs and yarn mallets change pitch, decay, brightness and weight', async () => {
  const play = async (/** @type {object} */ spec) => (await playNote(spec, 90, .28)).L;
  const stock = assemble(readParts('crotales'));
  const before = await play(stock);

  const p = readParts('crotales');
  for (const k of Object.keys(p)) {
    if (part(p, k).bank === 'discs') { part(p, k).of = 'aluminium'; part(p, k).radius *= 1.1; }
    if (part(p, k).bank === 'heads') part(p, k).of = 'yarn';
  }
  const remix = assemble(p);
  assert(remix.grams < stock.grams);
  assert(remix.voices[0].ratio > 1.05);
  assert(remix.voices[0].controls.damp > 1);
  assert(remix.voices[0].controls.pos < .5);
  const after = await play(remix);
  assert(after.every(Number.isFinite));
  const delta = maxDelta(after, before);
  assert(delta > 1e-4);
});
