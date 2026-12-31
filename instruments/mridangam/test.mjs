import test from 'node:test';
import assert from 'node:assert/strict';
import { maxDelta, part, playPatch } from '../../tests/instruments/fixture.mjs';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { peak } from '../../tests/table/harness.mjs';

test('mridangam remixes: heavier soru lowers pitch, lighter walnut shell changes damping/weight, strokes route left/right', async () => {
  const stock = assemble(readParts('mridangam'));
  assert(stock.grams > 5500 && stock.grams < 10500, `unexpected weight ${stock.grams} g`);
  assert.deepEqual(stock.frame(0, 1), [1, 0]); // thom (left toppi)
  assert.deepEqual(stock.frame(4, 1), [0, 1]); // dhin (right valantalai)
  assert.deepEqual(stock.frame(7, 1), [1, 1]); // tham (both)

  // Remix: thicker black soru loading + walnut shell (higher loss, lighter) + harder hand striker
  const low = readParts('mridangam');
  part(low, 'soru').wall = 0.0044;
  part(low, 'body').of = 'walnut';
  part(low, 'lhand').of = 'maple';
  const remixed = assemble(low);
  const op0 = performance(stock, 60).patch.ops[0];
  const op1 = performance(remixed, 60).patch.ops[0];

  assert(op1.fine < op0.fine - 100, `expected thicker soru to lower pitch, got ${op1.fine}`);
  assert(op1.pos > op0.pos, `expected harder striker brighter, got ${op1.pos} vs ${op0.pos}`);
  assert(op1.damp > op0.damp, `expected higher-loss walnut shell to damp faster, got ${op1.damp} vs ${op0.damp}`);
  assert(remixed.grams < stock.grams, `expected walnut (610) lighter than rosewood (835): ${remixed.grams} vs ${stock.grams}`);

  const play = async (/** @type {object} */ patch) => (await playPatch(patch, 67, 0.25, 64, 100)).L; // tham
  const a = await play(performance(stock, 67).patch);
  const b = await play(performance(remixed, 67).patch);
  assert(peak({ L: b, R: b }) > 0.001);
  const delta = maxDelta(a, b);
  assert(delta > 0.005, `expected audible remix difference, got ${delta}`);
});
