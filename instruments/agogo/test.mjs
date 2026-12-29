import test from 'node:test';
import assert from 'node:assert/strict';
import { readParts, assemble, performance } from '../../tools/instrument.mjs';
import { engine } from '../../tests/table/harness.mjs';

test('agogo has two conical bells joined by a U-bow and wooden beater', () => {
  const s = assemble(readParts('agogo'));
  assert.equal(s.voices.length, 2);
  assert(s.grams > 500 && s.grams < 1600, 'weight ' + s.grams);
  assert(s.draw.some(q => q.colour === 'blue' && q.motion?.vector === 2));
});

test('larger brass bells and softer beater lower pitch, shorten decay and change sound', async () => {
  const play = async spec => {
    const e = await engine(17);
    const { patch } = performance(spec, 64);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0,0,0], mode: 1 }] }));
    e.midi(0x90, 64, 96);
    return e.render(.25).L;
  };
  const stock = assemble(readParts('agogo'));
  const before = await play(stock);

  const p = readParts('agogo');
  p.lowbell.of = 'brass';
  p.lowbell.length *= 1.15;
  p.beater.of = 'yarn';
  const remix = assemble(p);
  assert(remix.grams > stock.grams);
  assert(remix.voices[0].ratio < .7);
  // PHYS (Struck.cpp): brass has higher loss than iron -> higher damp (shorter decay).
  assert(remix.voices[0].controls.damp > 1);
  assert(remix.voices[0].controls.pos < .6);
  const after = await play(remix);
  assert(after.every(Number.isFinite));
  const delta = after.reduce((m, x, i) => Math.max(m, Math.abs(x - before[i])), 0);
  assert(delta > 1e-4);
});
