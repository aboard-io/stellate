import test from 'node:test';
import assert from 'node:assert/strict';
import { maxDelta, part, playPatch } from '../../tests/instruments/fixture.mjs';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { peak } from '../../tests/table/harness.mjs';

test('kendang remixes: smaller ketipung proportions raise pitch, cedar shell reduces weight and loss, strokes route correctly', async () => {
  const stock = assemble(readParts('kendang'));
  assert(stock.grams > 5000 && stock.grams < 10000, `unexpected weight ${stock.grams} g`);
  assert.deepEqual(stock.frame(0, 1), [1, 0]); // dah (big)
  assert.deepEqual(stock.frame(2, 1), [0, 1]); // tak (small)
  assert.deepEqual(stock.frame(7, 1), [1, 1]); // ndang (both)

  // Remix: compact ketipung-sized drum in cedar with looser lacing (higher damping)
  const ketipung = readParts('kendang');
  part(ketipung, 'body').bigRadius = 0.135;
  part(ketipung, 'body').radius = 0.085;
  part(ketipung, 'body').belly = 0.145;
  part(ketipung, 'body').height = 0.48;
  part(ketipung, 'body').of = 'cedar';
  const remixed = assemble(ketipung);
  const op0 = performance(stock, 60).patch.ops[0];
  const op1 = performance(remixed, 60).patch.ops[0];

  assert(op1.fine > op0.fine + 300, `expected smaller ketipung higher pitch, got ${op1.fine}`);
  assert(op1.damp < op0.damp, `expected shorter lower-loss cedar shell to damp less, got ${op1.damp} vs ${op0.damp}`);
  assert(remixed.grams < stock.grams, `expected compact cedar kendang lighter: ${remixed.grams} vs ${stock.grams}`);

  const play = async (/** @type {object} */ patch) => (await playPatch(patch, 67, 0.25, 64, 100)).L; // ndang
  const a = await play(performance(stock, 67).patch);
  const b = await play(performance(remixed, 67).patch);
  assert(peak({ L: b, R: b }) > 0.001);
  const delta = maxDelta(a, b);
  assert(delta > 0.005, `expected audible remix difference, got ${delta}`);
});
