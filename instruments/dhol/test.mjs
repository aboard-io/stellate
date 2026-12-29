import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { engine, peak } from '../../tests/table/harness.mjs';

test('dhol remixes: smaller shell raises pitch, cedar shell changes weight/damping, strokes route to dagga/tilli', async () => {
  const stock = assemble(readParts('dhol'));
  assert(stock.grams > 7000 && stock.grams < 15000, `unexpected weight ${stock.grams} g`);
  assert.deepEqual(stock.frame(0, 1), [1, 0]); // dagga
  assert.deepEqual(stock.frame(2, 1), [0, 1]); // tilli
  assert.deepEqual(stock.frame(4, 1), [1, 1]); // both

  // Remix: smaller 14-inch folk dhol in lighter cedar with rubber-tipped beater
  const small = readParts('dhol');
  small.body.radius = 0.175;
  small.body.belly = 0.205;
  small.body.of = 'cedar';
  small.dstick.of = 'rubber';
  const remixed = assemble(small);
  const op0 = performance(stock, 60).patch.ops[0];
  const op1 = performance(remixed, 60).patch.ops[0];

  assert(op1.fine > op0.fine + 150, `expected smaller radius to raise pitch, got ${op1.fine}`);
  assert(op1.pos < op0.pos, `expected softer rubber beater to darken strike, got ${op1.pos} vs ${op0.pos}`);
  assert(op1.damp < op0.damp, `expected lower-loss cedar shell to ring longer, got ${op1.damp} vs ${op0.damp}`);
  assert(remixed.grams < stock.grams, `expected smaller cedar dhol lighter: ${remixed.grams} vs ${stock.grams}`);

  const play = async patch => {
    const e = await engine(64);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0], mode: 1 }] }));
    e.midi(0x90, 64, 100); // both
    return e.render(0.25).L;
  };
  const a = await play(performance(stock, 64).patch);
  const b = await play(performance(remixed, 64).patch);
  assert(peak({ L: b, R: b }) > 0.001);
  const delta = a.reduce((m, x, i) => Math.max(m, Math.abs(x - b[i])), 0);
  assert(delta > 0.005, `expected audible remix difference, got ${delta}`);
});
