import test from 'node:test';
import assert from 'node:assert/strict';
import { readParts, assemble, performance } from '../../tools/instrument.mjs';
import { engine } from '../../tests/table/harness.mjs';

test('woodblock has hollowed slot cavity, cushioned mount and concert mallet', () => {
  const s = assemble(readParts('woodblock'));
  assert.equal(s.voices.length, 1);
  assert(s.grams > 500 && s.grams < 1400, 'weight ' + s.grams);
  assert(s.draw.some(q => q.of === 'blackLacquer'));
  assert(s.draw.some(q => q.colour === 'blue' && q.motion?.roll < 0));
});

test('longer cedar woodblock and yarn mallet lower pitch, dampen faster and soften strike', async () => {
  const play = async spec => {
    const e = await engine(17);
    const { patch } = performance(spec, 64);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0,0,0], mode: 1 }] }));
    e.midi(0x90, 64, 96);
    return e.render(.25).L;
  };
  const stock = assemble(readParts('woodblock'));
  const before = await play(stock);

  const p = readParts('woodblock');
  p.block.of = 'cedar';
  p.block.length = .25;
  p.beater.of = 'yarn';
  const remix = assemble(p);
  assert(remix.grams < stock.grams);
  assert(remix.voices[0].ratio < .85);
  // PHYS (Struck.cpp): cedar has higher loss than rosewood -> higher damp (shorter decay).
  assert(remix.voices[0].controls.damp > 1);
  assert(remix.voices[0].controls.pos < .5);
  const after = await play(remix);
  assert(after.every(Number.isFinite));
  const delta = after.reduce((m, x, i) => Math.max(m, Math.abs(x - before[i])), 0);
  assert(delta > 1e-4);
});
