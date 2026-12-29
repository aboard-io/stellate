import test from 'node:test';
import assert from 'node:assert/strict';
import { readParts, assemble, performance } from '../../tools/instrument.mjs';
import { engine } from '../../tests/table/harness.mjs';

test('tubular bells has 18 hanging brass tubes, damper pedal and chime hammer', () => {
  const s = assemble(readParts('tubular-bells'));
  assert.equal(s.voices.length, 18);
  assert(s.grams > 45000 && s.grams < 105000, 'weight ' + s.grams);
  assert(s.draw.some(q => q.colour === 'blue' && q.motion?.vector != null));
  assert(s.draw.some(q => q.colour === 'blue' && q.motion?.roll === .26));
});

test('longer tubes lower pitch and aluminium tubes raise pitch, lengthen decay and reduce weight', async () => {
  const play = async spec => {
    const e = await engine(17);
    const { patch } = performance(spec, 64);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0,0,0], mode: 1 }] }));
    e.midi(0x90, 64, 96);
    return e.render(.28).L;
  };
  const stock = assemble(readParts('tubular-bells'));
  const before = await play(stock);

  const longer = readParts('tubular-bells');
  for (const k of Object.keys(longer)) if (longer[k].bank === 'tubes') longer[k].length *= 1.12;
  const low = assemble(longer);
  assert(low.grams > stock.grams);
  assert(low.voices[0].ratio < .85);
  const lowOut = await play(low);
  assert(lowOut.every(Number.isFinite));
  assert(lowOut.reduce((m, x, i) => Math.max(m, Math.abs(x - before[i])), 0) > 1e-4);

  const alu = readParts('tubular-bells');
  for (const k of Object.keys(alu)) if (alu[k].bank === 'tubes') alu[k].of = 'aluminium';
  const bright = assemble(alu);
  assert(bright.grams < stock.grams);
  assert(bright.voices[0].ratio > 1.3);
  assert(bright.voices[0].controls.damp > 1);
  const brightOut = await play(bright);
  assert(brightOut.every(Number.isFinite));
  assert(brightOut.reduce((m, x, i) => Math.max(m, Math.abs(x - before[i])), 0) > 1e-4);
});
