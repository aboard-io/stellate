import test from 'node:test';
import assert from 'node:assert/strict';
import { drawing, maxDelta, part, playNote } from '../../tests/instruments/fixture.mjs';
import { readParts, assemble } from '../../tools/instrument.mjs';

test('tubular bells has 18 hanging brass tubes, damper pedal and chime hammer', () => {
  const s = assemble(readParts('tubular-bells'));
  assert.equal(s.voices.length, 18);
  assert(s.grams > 45000 && s.grams < 105000, 'weight ' + s.grams);
  assert(drawing(s).some(q => q.colour === 'blue' && q.motion?.vector != null));
  assert(drawing(s).some(q => q.colour === 'blue' && q.motion?.roll === .26));
});

test('longer tubes lower pitch and aluminium tubes raise pitch, lengthen decay and reduce weight', async () => {
  const play = async (/** @type {object} */ spec) => (await playNote(spec, 64, .28)).L;
  const stock = assemble(readParts('tubular-bells'));
  const before = await play(stock);

  const longer = readParts('tubular-bells');
  for (const k of Object.keys(longer)) if (part(longer, k).bank === 'tubes') part(longer, k).length *= 1.12;
  const low = assemble(longer);
  assert(low.grams > stock.grams);
  assert(low.voices[0].ratio < .85);
  const lowOut = await play(low);
  assert(lowOut.every(Number.isFinite));
  assert(maxDelta(lowOut, before) > 1e-4);

  const alu = readParts('tubular-bells');
  for (const k of Object.keys(alu)) if (part(alu, k).bank === 'tubes') part(alu, k).of = 'aluminium';
  const bright = assemble(alu);
  assert(bright.grams < stock.grams);
  assert(bright.voices[0].ratio > 1.3);
  assert(bright.voices[0].controls.damp > 1);
  const brightOut = await play(bright);
  assert(brightOut.every(Number.isFinite));
  assert(maxDelta(brightOut, before) > 1e-4);
});
