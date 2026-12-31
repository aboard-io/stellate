import test from 'node:test';
import assert from 'node:assert/strict';
import { drawing, maxDelta, part, playNote } from '../../tests/instruments/fixture.mjs';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { peak, rms } from '../../tests/table/harness.mjs';

test('finger bass has 34-inch scale, 4 thick strings, split pickup, 20 frets, and blue finger player', () => {
  const spec = assemble(readParts('finger-bass'));
  assert(spec.grams > 3400 && spec.grams < 5200, 'weight ' + spec.grams + ' g');
  assert(drawing(spec).some(q => q.colour === 'blue' && q.motion), 'blue moving finger');
  assert.equal(drawing(spec).filter(q => q.of === 'nickelSilver' && q.size?.[0] === 0.14).length, 20);
  assert.equal(spec.voices.length, 4);
});

test('short-scale remix with celluloid pick shifts pitch up, raises brightness, and lowers weight', async () => {
  const play = (/** @type {object} */ spec) => playNote(spec, 43, 0.45);
  const stock = assemble(readParts('finger-bass'));
  const p = readParts('finger-bass');
  part(p, 'nut').x += 0.102; // 30-inch short scale raises pitch
  part(p, 'player').of = 'celluloid'; // hard pick instead of finger pad
  part(p, 'top').of = 'spruce'; // lighter, lower-loss wood
  const remix = assemble(p);
  const op = performance(remix, 43).patch.ops[0];
  assert(op.fine > 150, 'shorter scale raises pitch: ' + op.fine);
  assert(op.pos > 64, 'hard pick raises brightness: ' + op.pos);
  assert(op.damp > 50, 'lower-loss spruce shifts decay: ' + op.damp);
  assert(remix.grams < stock.grams - 400, 'spruce body is lighter');
  const [a, b] = [await play(stock), await play(remix)];
  assert(peak(b) > 0.001 && peak(b) < 4);
  const diff = maxDelta(a.L, b.L);
  assert(diff > 1e-4 && rms(b) > 0.0005);
});
