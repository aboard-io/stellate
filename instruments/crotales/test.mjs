import test from 'node:test';
import assert from 'node:assert/strict';
import { readParts, assemble, performance } from '../../tools/instrument.mjs';
import { engine } from '../../tests/table/harness.mjs';

test('crotales has 25 cast bronze discs on tiered bars and realistic orchestral weight', () => {
  const s = assemble(readParts('crotales'));
  assert.equal(s.voices.length, 25);
  assert(s.grams > 10000 && s.grams < 24000, 'weight ' + s.grams);
  assert(s.draw.some(q => q.colour === 'blue' && q.motion?.vector != null));
});

test('wider aluminium discs and yarn mallets change pitch, decay, brightness and weight', async () => {
  const play = async spec => {
    const e = await engine(17);
    const { patch } = performance(spec, 90);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0,0,0], mode: 1 }] }));
    e.midi(0x90, 90, 96);
    return e.render(.28).L;
  };
  const stock = assemble(readParts('crotales'));
  const before = await play(stock);

  const p = readParts('crotales');
  for (const k of Object.keys(p)) {
    if (p[k].bank === 'discs') { p[k].of = 'aluminium'; p[k].radius *= 1.1; }
    if (p[k].bank === 'heads') p[k].of = 'yarn';
  }
  const remix = assemble(p);
  assert(remix.grams < stock.grams);
  assert(remix.voices[0].ratio > 1.05);
  assert(remix.voices[0].controls.damp > 1);
  assert(remix.voices[0].controls.pos < .5);
  const after = await play(remix);
  assert(after.every(Number.isFinite));
  const delta = after.reduce((m, x, i) => Math.max(m, Math.abs(x - before[i])), 0);
  assert(delta > 1e-4);
});
