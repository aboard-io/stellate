import test from 'node:test';
import assert from 'node:assert/strict';
import { maxDelta, part, playPatch } from '../../tests/instruments/fixture.mjs';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { peak } from '../../tests/table/harness.mjs';

test('tabla pair: thicker syahi lowers pitch, brass bayan changes decay and weight, strokes route to right drum', async () => {
  const stock = assemble(readParts('tabla'));
  // Real concert tabla pair + cushions ~5.5 to 8 kg
  assert(stock.grams > 4800 && stock.grams < 8500, `unexpected weight ${stock.grams} g`);

  // Verify stroke routing: 0=ge (bayan), 4=tin (dayan), 7=dha (both)
  assert.deepEqual(stock.frame(0, 1), [1, 0]);
  assert.deepEqual(stock.frame(4, 1), [0, 1]);
  assert.deepEqual(stock.frame(7, 1), [1, 1]);

  // Remix: heavier/thicker syahi loading on dayan + brass bayan shell + harder striker
  const loaded = readParts('tabla');
  part(loaded, 'dsyahi').wall = 0.0044;
  part(loaded, 'bayan').of = 'brass';
  part(loaded, 'lhand').of = 'maple';
  const remixed = assemble(loaded);
  const op0 = performance(stock, 60).patch.ops[0];
  const op1 = performance(remixed, 60).patch.ops[0];

  assert(op1.fine < op0.fine - 100, `expected thicker syahi to lower pitch, got ${op1.fine}`);
  assert(op1.pos > op0.pos, `expected harder striker to brighten strike, got ${op1.pos} vs ${op0.pos}`);
  assert(op1.damp < op0.damp, `expected lower-loss brass bayan to ring longer, got ${op1.damp} vs ${op0.damp}`);
  assert(remixed.grams < stock.grams, `brass (8500) lighter than copper (8940): ${remixed.grams} vs ${stock.grams}`);

  const play = async (/** @type {object} */ patch) => (await playPatch(patch, 67, 0.25, 64, 100)).L; // dha (both drums)
  const a = await play(performance(stock, 67).patch);
  const b = await play(performance(remixed, 67).patch);
  assert(peak({ L: b, R: b }) > 0.001);
  const delta = maxDelta(a, b);
  assert(delta > 0.005, `expected audible remix difference, got ${delta}`);
});
