import test from 'node:test';
import assert from 'node:assert/strict';
import { readParts, assemble, performance } from '../../tools/instrument.mjs';
import { engine } from '../../tests/table/harness.mjs';

test('kalimba has 17 fanned steel tines, soundhole and realistic handheld weight', () => {
  const s = assemble(readParts('kalimba'));
  assert.equal(s.voices.length, 17);
  assert(s.grams > 200 && s.grams < 650, 'weight ' + s.grams);
  assert(s.draw.some(q => q.colour === 'blue' && q.motion?.vector != null));
});

test('longer bronze tines lower pitch, shorten decay and increase weight', async () => {
  const play = async spec => {
    const e = await engine(17);
    const { patch } = performance(spec, 64);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0,0,0], mode: 1 }] }));
    e.midi(0x90, 64, 96);
    return e.render(.28).L;
  };
  const stock = assemble(readParts('kalimba'));
  const before = await play(stock);

  const p = readParts('kalimba');
  for (const k of Object.keys(p)) if (p[k].bank === 'tines') {
    p[k].of = 'bronze';
    p[k].length *= 1.15;
  }
  const remix = assemble(p);
  assert(remix.grams > stock.grams);
  assert(remix.voices[0].ratio < .65);
  assert(remix.voices[0].controls.damp < 1);
  const after = await play(remix);
  assert(after.every(Number.isFinite));
  const delta = after.reduce((m, x, i) => Math.max(m, Math.abs(x - before[i])), 0);
  assert(delta > 1e-4);
});
