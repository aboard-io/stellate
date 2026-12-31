import test from 'node:test';
import assert from 'node:assert/strict';
import { maxDelta, part, playPatch } from '../../tests/instruments/fixture.mjs';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { peak } from '../../tests/table/harness.mjs';

test('conga remixes: tumba diameter drops pitch and adds weight, softer/harder hand changes brightness', async () => {
  const stock = assemble(readParts('conga'));
  assert(stock.grams > 9500 && stock.grams < 15500, `unexpected weight ${stock.grams} g`);
  assert.deepEqual(stock.frame(64, 1), [1, 0]);
  assert.deepEqual(stock.frame(65, 1), [0, 1]);

  // Remix: 12.5-inch tumba in denser rosewood (lower loss) with thicker rawhide head
  const tumba = readParts('conga');
  part(tumba, 'body').radius = 0.1588;
  part(tumba, 'body').belly = 0.204;
  part(tumba, 'body').of = 'rosewood';
  part(tumba, 'head').wall = 0.0022;
  part(tumba, 'lhand').of = 'maple';
  const remixed = assemble(tumba);
  const op0 = performance(stock, 64).patch.ops[0];
  const op1 = performance(remixed, 64).patch.ops[0];

  assert(op1.fine < op0.fine - 200, `expected tumba lower pitch than conga, got ${op1.fine}`);
  assert(op1.pos > op0.pos, `expected harder striker brighter, got ${op1.pos} vs ${op0.pos}`);
  assert(op1.damp < op0.damp, `expected lower-loss rosewood to ring longer, got ${op1.damp} vs ${op0.damp}`);
  assert(remixed.grams > stock.grams, `expected larger rosewood tumba heavier: ${remixed.grams} vs ${stock.grams}`);

  const play = async (/** @type {object} */ patch) => (await playPatch(patch, 64, 0.25, 64, 100)).L;
  const a = await play(performance(stock, 64).patch);
  const b = await play(performance(remixed, 64).patch);
  assert(peak({ L: b, R: b }) > 0.001);
  const delta = maxDelta(a, b);
  assert(delta > 0.005, `expected audible remix difference, got ${delta}`);
});
