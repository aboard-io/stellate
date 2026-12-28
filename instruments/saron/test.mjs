import test from 'node:test';
import assert from 'node:assert/strict';
import { readParts, assemble, performance } from '../../tools/instrument.mjs';
import { engine } from '../../tests/table/harness.mjs';

test('saron has 7 bronze keys on a wooden trough resonator and T-shaped tabuh', () => {
  const s = assemble(readParts('saron'));
  assert.equal(s.voices.length, 7);
  assert(s.grams > 6500 && s.grams < 15000, 'weight ' + s.grams);
  assert(s.draw.some(q => q.colour === 'blue' && q.motion?.vector != null));
});

test('longer rosewood keys lower pitch, dampen faster and reduce weight', async () => {
  const play = async spec => {
    const e = await engine(17);
    const { patch } = performance(spec, 64);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0,0,0], mode: 1 }] }));
    e.midi(0x90, 64, 96);
    return e.render(.28).L;
  };
  const stock = assemble(readParts('saron'));
  const before = await play(stock);

  const p = readParts('saron');
  for (const k of Object.keys(p)) if (p[k].bank === 'keys') {
    p[k].of = 'rosewood';
    p[k].length *= 1.1;
  }
  const remix = assemble(p);
  assert(remix.grams < stock.grams);
  assert(remix.voices[0].ratio < .95);
  // On HAND (Struck.cpp), higher material loss gives higher damp (shorter decay).
  assert(remix.voices[0].controls.damp > 1);
  const after = await play(remix);
  assert(after.every(Number.isFinite));
  const delta = after.reduce((m, x, i) => Math.max(m, Math.abs(x - before[i])), 0);
  assert(delta > 1e-4);
});
