import test from 'node:test';
import assert from 'node:assert/strict';
import { maxDelta, part, playPatch } from '../../tests/instruments/fixture.mjs';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { peak } from '../../tests/table/harness.mjs';

test('timbales remixes: tighter heads raise pitch, steel shells change weight/decay, bell stroke triggers channel 2', async () => {
  const stock = assemble(readParts('timbales'));
  assert(stock.grams > 7500 && stock.grams < 16000, `unexpected weight ${stock.grams} g`);
  assert.deepEqual(stock.frame(0, 1), [1, 0, 0]); // low hembra
  assert.deepEqual(stock.frame(3, 1), [0, 1, 0]); // high macho
  assert.deepEqual(stock.frame(6, 1), [0, 0, 1]); // cowbell
  assert.deepEqual(stock.frame(8, 1), [1, 1, 0]); // flam

  // Remix: higher tension + springSteel shells (lower loss, lighter than brass) + ebony sticks
  const bright = readParts('timbales');
  part(bright, 'hhead').tension = 1.25;
  part(bright, 'mhead').tension = 1.25;
  part(bright, 'hembra').of = 'springSteel';
  part(bright, 'macho').of = 'springSteel';
  part(bright, 'lstick').of = 'ebony';
  const remixed = assemble(bright);
  const op0 = performance(stock, 60).patch.ops[0];
  const op1 = performance(remixed, 60).patch.ops[0];

  assert(op1.fine > op0.fine + 150, `expected tighter tension to raise pitch, got ${op1.fine}`);
  assert(op1.pos > op0.pos, `expected harder ebony stick to brighten strike, got ${op1.pos} vs ${op0.pos}`);
  assert(op1.damp < op0.damp, `expected lower-loss steel shells to ring longer, got ${op1.damp} vs ${op0.damp}`);
  assert(remixed.grams < stock.grams, `steel (7800) lighter than brass (8500): ${remixed.grams} vs ${stock.grams}`);

  const play = async (/** @type {object} */ patch) => (await playPatch(patch, 60, 0.25, 64, 100)).L;
  const a = await play(performance(stock, 60).patch);
  const b = await play(performance(remixed, 60).patch);
  assert(peak({ L: b, R: b }) > 0.001);
  const delta = maxDelta(a, b);
  assert(delta > 0.005, `expected audible remix difference, got ${delta}`);
});
