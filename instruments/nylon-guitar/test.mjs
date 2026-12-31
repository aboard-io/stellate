import test from 'node:test';
import assert from 'node:assert/strict';
import { drawing, maxDelta, part, playNote } from '../../tests/instruments/fixture.mjs';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { peak, rms } from '../../tests/table/harness.mjs';

test('nylon guitar has slotted headstock, 19 frets, blue moving finger, and real proportions', () => {
  const spec = assemble(readParts('nylon-guitar'));
  assert(spec.grams > 1200 && spec.grams < 2000, 'weight ' + spec.grams + ' g');
  assert(drawing(spec).some(q => q.colour === 'blue' && q.motion), 'blue moving player');
  assert.equal(drawing(spec).filter(q => q.of === 'nickelSilver' && q.size?.[0] === 0.14).length, 19);
});

test('spruce top and gut trebles shift pitch, brightness, decay, and weight', async () => {
  const play = (/** @type {object} */ spec) => playNote(spec, 64, 0.45);
  const stock = assemble(readParts('nylon-guitar'));
  const p = readParts('nylon-guitar');
  part(p, 'top').of = 'spruce';
  part(p, 'first').of = 'gut';
  part(p, 'player').of = 'bone';
  part(p, 'nut').x -= 0.03; // longer scale lowers pitch
  const remix = assemble(p);
  const op = performance(remix, 64).patch.ops[0];
  assert(op.fine < -200, 'denser gut + longer scale lowers pitch: ' + op.fine);
  assert(op.pos > 64, 'harder bone striker increases brightness: ' + op.pos);
  assert(op.snap > 50, 'stiffer spruce top increases body response: ' + op.snap);
  assert(op.damp > 50, 'lower-loss spruce top extends decay: ' + op.damp);
  assert.notEqual(Math.round(remix.grams), Math.round(stock.grams));
  const [a, b] = [await play(stock), await play(remix)];
  assert(peak(b) > 0.001 && peak(b) < 4);
  const diff = maxDelta(a.L, b.L);
  assert(diff > 1e-4 && rms(b) > 0.0005);
});
