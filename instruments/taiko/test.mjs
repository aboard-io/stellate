import test from 'node:test';
import assert from 'node:assert/strict';
import { maxDelta, part, playPatch } from '../../tests/instruments/fixture.mjs';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { peak } from '../../tests/table/harness.mjs';

test('taiko remixes: larger diameter drops pitch, softer bachi darkens strike, lighter shell reduces weight', async () => {
  const stock = assemble(readParts('taiko'));
  // Real 1.6-shaku nagado-daiko + stand is ~17-24 kg
  assert(stock.grams > 15000 && stock.grams < 26000, `unexpected weight ${stock.grams} g`);

  // Remix 1: larger 1.8-shaku barrel + yarn-softened stick (rubber) + cedar shell
  const big = readParts('taiko');
  part(big, 'body').radius = 0.27;
  part(big, 'body').belly = 0.315;
  part(big, 'left').of = 'rubber';
  part(big, 'body').of = 'cedar';
  const remixed = assemble(big);
  const op0 = performance(stock, 64).patch.ops[0];
  const op1 = performance(remixed, 64).patch.ops[0];

  assert(op1.fine < op0.fine - 150, `expected pitch drop, got ${op1.fine} vs ${op0.fine}`);
  assert(op1.pos < op0.pos, `expected darker strike, got ${op1.pos} vs ${op0.pos}`);
  assert(op1.damp < op0.damp, `expected lower cedar loss -> less damp, got ${op1.damp} vs ${op0.damp}`);
  assert(remixed.grams < stock.grams, `expected lighter cedar drum, got ${remixed.grams} vs ${stock.grams}`);

  // Verify audio differs cleanly in engine
  const play = async (/** @type {object} */ patch) => (await playPatch(patch, 64, 0.25, 64, 100)).L;
  const a = await play(op0 ? performance(stock, 64).patch : null);
  const b = await play(performance(remixed, 64).patch);
  assert(peak({ L: b, R: b }) > 0.001);
  const delta = maxDelta(a, b);
  assert(delta > 0.005, `expected audible remix difference, got ${delta}`);
});
