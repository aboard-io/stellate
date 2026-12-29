import test from 'node:test';
import assert from 'node:assert/strict';
import { readParts, assemble, performance } from '../../tools/instrument.mjs';
import { engine } from '../../tests/table/harness.mjs';

test('music box has 30 comb teeth, pinned turning brass cylinder and governor', () => {
  const s = assemble(readParts('music-box'));
  assert.equal(s.voices.length, 30);
  assert(s.grams > 400 && s.grams < 1500, 'weight ' + s.grams);
  assert.equal(s.frame(64, 1)[4], 1);
  const pins = s.draw.filter(q => q.colour === 'blue' && q.motion?.roll);
  assert(pins.length >= 60 && pins.every(q => q.motion.rpm === 3));
  assert(s.draw.some(q => q.motion?.turn && q.motion.rpm === 240));
});

test('longer bronze comb teeth and softer drum lower pitch, soften pluck and change decay', async () => {
  const play = async spec => {
    const e = await engine(17);
    const { patch } = performance(spec, 67);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0,0,0], mode: 1 }] }));
    e.midi(0x90, 67, 96);
    return e.render(.28).L;
  };
  const stock = assemble(readParts('music-box'));
  const before = await play(stock);

  const p = readParts('music-box');
  p.drum.of = 'maple';
  for (const k of Object.keys(p)) if (p[k].bank === 'teeth') {
    p[k].of = 'bronze';
    p[k].length *= 1.12;
  }
  const remix = assemble(p);
  assert.notEqual(remix.grams, stock.grams);
  assert(remix.voices[0].ratio < .7);
  assert(remix.voices[0].controls.pos < .8);
  assert(remix.voices[0].controls.damp < 1);
  const after = await play(remix);
  assert(after.every(Number.isFinite));
  const delta = after.reduce((m, x, i) => Math.max(m, Math.abs(x - before[i])), 0);
  assert(delta > 1e-4);
});
