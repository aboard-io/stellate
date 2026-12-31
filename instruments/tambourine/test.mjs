import test from 'node:test';
import assert from 'node:assert/strict';
import { maxDelta, part, playPatch } from '../../tests/instruments/fixture.mjs';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { peak } from '../../tests/table/harness.mjs';

test('tambourine remixes: steel jingles raise pitch and lengthen ring, wider head lowers pitch', async () => {
  const stock = assemble(readParts('tambourine'));
  // Tambourine (~0.5 kg) + compact studio holder & hand striker (~0.45 kg) ~0.7 to 1.6 kg
  assert(stock.grams > 650 && stock.grams < 1800, `unexpected weight ${stock.grams} g`);

  // Remix 1: springSteel jingles (faster wave speed -> higher pitch, lower loss -> longer ring, lighter)
  const steel = readParts('tambourine');
  part(steel, 'jingles').of = 'springSteel';
  part(steel, 'hand').of = 'maple';
  const remixed = assemble(steel);
  const op0 = performance(stock, 64).patch.ops[0];
  const op1 = performance(remixed, 64).patch.ops[0];

  assert(op1.fine > op0.fine + 300, `expected steel jingles higher pitch than brass, got ${op1.fine}`);
  assert(op1.pos > op0.pos, `expected harder striker brighter, got ${op1.pos} vs ${op0.pos}`);
  assert(op1.damp < op0.damp, `expected lower-loss steel jingles to ring longer, got ${op1.damp} vs ${op0.damp}`);
  assert(remixed.grams < stock.grams, `expected steel (7800) lighter than brass (8500): ${remixed.grams} vs ${stock.grams}`);

  // Remix 2: larger 12-inch frame drops pitch
  const wide = readParts('tambourine');
  part(wide, 'rim').radius = 0.1524;
  const opWide = performance(assemble(wide), 64).patch.ops[0];
  assert(opWide.fine < op0.fine - 100, `expected 12-inch frame lower pitch, got ${opWide.fine}`);

  const play = async (/** @type {object} */ patch) => (await playPatch(patch, 64, 0.25, 64, 100)).L;
  const a = await play(performance(stock, 64).patch);
  const b = await play(performance(remixed, 64).patch);
  assert(peak({ L: b, R: b }) > 0.001);
  const delta = maxDelta(a, b);
  assert(delta > 0.005, `expected audible remix difference, got ${delta}`);
});
