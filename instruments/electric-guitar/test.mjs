import test from 'node:test';
import assert from 'node:assert/strict';
import { drawing, maxDelta, part, playNote } from '../../tests/instruments/fixture.mjs';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { peak, rms } from '../../tests/table/harness.mjs';

test('electric guitar has contoured solid body (no raw box), 22 frets, 3 pickups, blue moving pick', () => {
  const spec = assemble(readParts('electric-guitar'));
  assert(spec.grams > 2800 && spec.grams < 4500, 'weight ' + spec.grams + ' g');
  assert(drawing(spec).some(q => q.arch && q.of === 'walnut'), 'contoured arch body');
  assert(drawing(spec).some(q => q.colour === 'blue' && q.motion), 'blue moving pick');
  assert.equal(drawing(spec).filter(q => q.of === 'nickelSilver' && q.size?.[0] === 0.14).length, 22);
  assert.equal(drawing(spec).filter(q => q.of === 'blackLacquer' && q.size?.[0] === 1.8).length, 3);
});

test('pickup shift, body wood, and heavier gauge shift pitch, brightness, decay, and weight', async () => {
  const play = (/** @type {object} */ spec) => playNote(spec, 64, 0.45);
  const stock = assemble(readParts('electric-guitar'));
  const p = readParts('electric-guitar');
  part(p, 'top').of = 'maple';        // denser, lower-loss? maple is heavier (705 vs 610)
  part(p, 'pickup').x -= 0.04;        // move pickup toward neck -> higher snap -> warmer
  part(p, 'first').diameter *= 1.15;  // heavier gauge -> lower pitch
  part(p, 'player').of = 'brass';     // metal pick -> brighter attack
  const remix = assemble(p);
  const op = performance(remix, 64).patch.ops[0];
  assert(op.fine < -200, 'heavier gauge lowers pitch: ' + op.fine);
  assert(op.pos > 64, 'brass pick raises brightness: ' + op.pos);
  assert(op.snap > 50, 'neckward pickup raises pickup distance control: ' + op.snap);
  assert(op.damp > 50, 'denser maple body extends sustain: ' + op.damp);
  assert(remix.grams > stock.grams + 200, 'maple body is heavier');
  const [a, b] = [await play(stock), await play(remix)];
  assert(peak(b) > 0.001 && peak(b) < 4);
  const diff = maxDelta(a.L, b.L);
  assert(diff > 1e-4 && rms(b) > 0.0005);
});
