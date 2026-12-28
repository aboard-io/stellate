import test from 'node:test';
import assert from 'node:assert/strict';
import { readParts, assemble, performance } from '../../tools/instrument.mjs';
import { engine } from '../../tests/table/harness.mjs';

test('gong ageng has hanging bossed bronze gong, carved gayor stand and padded beater', () => {
  const s = assemble(readParts('gong-ageng'));
  assert.equal(s.voices.length, 1);
  assert(s.grams > 30000 && s.grams < 70000, 'weight ' + s.grams);
  assert(s.draw.some(q => q.colour === 'blue' && q.motion?.roll < 0));
});

test('larger gong and harder beater lower pitch, brighten attack and increase weight', async () => {
  const play = async spec => {
    const e = await engine(17);
    const { patch } = performance(spec, 48);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0,0,0], mode: 1 }] }));
    e.midi(0x90, 48, 96);
    return e.render(.32).L;
  };
  const stock = assemble(readParts('gong-ageng'));
  const before = await play(stock);

  const p = readParts('gong-ageng');
  p.gong.radius = .48;
  p.tabuh.of = 'beech';
  const remix = assemble(p);
  assert(remix.grams > stock.grams);
  assert(remix.voices[0].ratio < .8);
  assert(remix.voices[0].controls.pos > 1.5);
  const after = await play(remix);
  assert(after.every(Number.isFinite));
  const delta = after.reduce((m, x, i) => Math.max(m, Math.abs(x - before[i])), 0);
  assert(delta > 1e-4);
});
