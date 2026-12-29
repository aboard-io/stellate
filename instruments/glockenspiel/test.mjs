import test from 'node:test';
import assert from 'node:assert/strict';
import { readParts, assemble, performance } from '../../tools/instrument.mjs';
import { engine } from '../../tests/table/harness.mjs';

test('glockenspiel has 30 steel bars, no resonators and realistic tabletop weight', () => {
  const s = assemble(readParts('glockenspiel'));
  assert.equal(s.voices.length, 30);
  assert(s.grams > 5500 && s.grams < 14000, 'weight ' + s.grams);
  assert(s.draw.some(q => q.colour === 'blue' && q.motion?.vector != null));
});

test('bronze bars and yarn mallets lower pitch, soften strike and change weight', async () => {
  const play = async spec => {
    const e = await engine(17);
    const { patch } = performance(spec, 84);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0,0,0], mode: 1 }] }));
    e.midi(0x90, 84, 96);
    return e.render(.25).L;
  };
  const stock = assemble(readParts('glockenspiel'));
  const before = await play(stock);

  const p = readParts('glockenspiel');
  for (const k of Object.keys(p)) {
    if (p[k].bank === 'notes') p[k].of = 'bronze';
    if (p[k].bank === 'heads') p[k].of = 'yarn';
  }
  const remix = assemble(p);
  assert(remix.grams > stock.grams);
  assert(remix.voices[0].ratio < .75);
  assert(remix.voices[0].controls.pos < .5);
  const after = await play(remix);
  assert(after.every(Number.isFinite));
  const delta = after.reduce((m, x, i) => Math.max(m, Math.abs(x - before[i])), 0);
  assert(delta > 1e-4);
});
