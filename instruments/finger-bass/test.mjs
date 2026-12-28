import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { engine, peak, rms } from '../../tests/table/harness.mjs';

test('finger bass has 34-inch scale, 4 thick strings, split pickup, 20 frets, and blue finger player', () => {
  const spec = assemble(readParts('finger-bass'));
  assert(spec.grams > 3400 && spec.grams < 5200, 'weight ' + spec.grams + ' g');
  assert(spec.draw.some(q => q.colour === 'blue' && q.motion), 'blue moving finger');
  assert.equal(spec.draw.filter(q => q.of === 'nickelSilver' && q.size?.[0] === 0.14).length, 20);
  assert.equal(spec.voices.length, 4);
});

test('short-scale remix with celluloid pick shifts pitch up, raises brightness, and lowers weight', async () => {
  const play = async s => {
    const e = await engine(17);
    const { patch } = performance(s, 43);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0], mode: 1 }] }));
    e.midi(0x90, 43, 96);
    return e.render(0.45);
  };
  const stock = assemble(readParts('finger-bass'));
  const p = readParts('finger-bass');
  p.nut.x += 0.102; // 30-inch short scale raises pitch
  p.player.of = 'celluloid'; // hard pick instead of finger pad
  p.top.of = 'spruce'; // lighter, lower-loss wood
  const remix = assemble(p);
  const op = performance(remix, 43).patch.ops[0];
  assert(op.fine > 150, 'shorter scale raises pitch: ' + op.fine);
  assert(op.pos > 64, 'hard pick raises brightness: ' + op.pos);
  assert(op.damp > 50, 'lower-loss spruce shifts decay: ' + op.damp);
  assert(remix.grams < stock.grams - 400, 'spruce body is lighter');
  const [a, b] = [await play(stock), await play(remix)];
  assert(peak(b) > 0.001 && peak(b) < 4);
  const diff = a.L.reduce((m, x, i) => Math.max(m, Math.abs(x - b.L[i])), 0);
  assert(diff > 1e-4 && rms(b) > 0.0005);
});
