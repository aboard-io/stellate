import test from 'node:test';
import assert from 'node:assert/strict';
import { readParts, assemble, performance } from '../../tools/instrument.mjs';
import { engine } from '../../tests/table/harness.mjs';

test('xylophone has 44 rosewood bars with raised accidentals and realistic mass', () => {
  const s = assemble(readParts('xylophone'));
  assert.equal(s.voices.length, 44);
  assert(s.grams > 22000 && s.grams < 45000, 'weight ' + s.grams);
  assert(s.draw.some(q => q.colour === 'blue' && q.motion?.vector != null));
});

test('aluminium bars and shorter pipes raise pitch, lengthen decay and change weight', async () => {
  const play = async spec => {
    const e = await engine(17);
    const { patch } = performance(spec, 72);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0,0,0], mode: 1 }] }));
    e.midi(0x90, 72, 96);
    return e.render(.25).L;
  };
  const stock = assemble(readParts('xylophone'));
  const before = await play(stock);

  const p = readParts('xylophone');
  for (const k of Object.keys(p)) {
    if (p[k].bank === 'notes') p[k].of = 'aluminium';
    if (p[k].bank === 'pipes') p[k].length *= .8;
  }
  const remix = assemble(p);
  assert(remix.grams > stock.grams);
  assert(remix.voices[0].ratio > 1.2);
  assert(remix.voices[0].controls.damp > 1);
  assert(remix.voices[0].controls.posZ > 1);
  const after = await play(remix);
  assert(after.every(Number.isFinite));
  const delta = after.reduce((m, x, i) => Math.max(m, Math.abs(x - before[i])), 0);
  assert(delta > 1e-4);
});
