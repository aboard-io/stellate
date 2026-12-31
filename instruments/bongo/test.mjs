import test from 'node:test';
import assert from 'node:assert/strict';
import { maxDelta, part, playPatch } from '../../tests/instruments/fixture.mjs';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { peak } from '../../tests/table/harness.mjs';

test('bongo remixes: tighter heads raise pitch, walnut shells reduce weight, low/high notes split across hembra/macho', async () => {
  const stock = assemble(readParts('bongo'));
  assert(stock.grams > 3500 && stock.grams < 8500, `unexpected weight ${stock.grams} g`);
  assert.deepEqual(stock.frame(60, 1), [1, 0]); // hembra
  assert.deepEqual(stock.frame(72, 1), [0, 1]); // macho

  // Remix: higher tension + rosewood shells (heavier, lower loss -> longer ring) + harder striker
  const rose = readParts('bongo');
  part(rose, 'hhead').tension = 1.3;
  part(rose, 'mhead').tension = 1.3;
  part(rose, 'hembra').of = 'rosewood';
  part(rose, 'macho').of = 'rosewood';
  part(rose, 'lhand').of = 'maple';
  const remixed = assemble(rose);
  const op0 = performance(stock, 64).patch.ops[0];
  const op1 = performance(remixed, 64).patch.ops[0];

  assert(op1.fine > op0.fine + 180, `expected tighter heads higher pitch, got ${op1.fine}`);
  assert(op1.pos > op0.pos, `expected harder striker brighter, got ${op1.pos} vs ${op0.pos}`);
  assert(op1.damp < op0.damp, `expected lower-loss rosewood to ring longer, got ${op1.damp} vs ${op0.damp}`);
  assert(remixed.grams > stock.grams, `expected rosewood (835) heavier than maple (705): ${remixed.grams} vs ${stock.grams}`);

  const play = async (/** @type {object} */ patch) => (await playPatch(patch, 64, 0.25, 64, 100)).L;
  const a = await play(performance(stock, 64).patch);
  const b = await play(performance(remixed, 64).patch);
  assert(peak({ L: b, R: b }) > 0.001);
  const delta = maxDelta(a, b);
  assert(delta > 0.005, `expected audible remix difference, got ${delta}`);
});
