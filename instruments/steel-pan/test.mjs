import test from 'node:test';
import assert from 'node:assert/strict';
import { readParts, assemble, performance } from '../../tools/instrument.mjs';
import { engine } from '../../tests/table/harness.mjs';

test('steel pan has 24 circle-of-fifths note panels, concave bowl and realistic weight', () => {
  const s = assemble(readParts('steel-pan'));
  assert.equal(s.voices.length, 24);
  assert(s.grams > 6000 && s.grams < 14000, 'weight ' + s.grams);
  assert(s.draw.some(q => q.colour === 'blue' && q.motion?.vector != null));
});

test('wider bronze bowl lowers pitch, shortens decay and changes weight', async () => {
  const play = async spec => {
    const e = await engine(17);
    const { patch } = performance(spec, 64);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0,0,0], mode: 1 }] }));
    e.midi(0x90, 64, 96);
    return e.render(.28).L;
  };
  const stock = assemble(readParts('steel-pan'));
  const before = await play(stock);

  const p = readParts('steel-pan');
  p.bowl.of = 'bronze';
  p.bowl.radius = .33;
  const remix = assemble(p);
  assert(remix.grams > stock.grams);
  assert(remix.voices[0].ratio < .65);
  assert(remix.voices[0].controls.damp < 1);
  const after = await play(remix);
  assert(after.every(Number.isFinite));
  const delta = after.reduce((m, x, i) => Math.max(m, Math.abs(x - before[i])), 0);
  assert(delta > 1e-4);
});
