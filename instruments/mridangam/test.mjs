import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { engine, peak } from '../../tests/table/harness.mjs';

test('mridangam remixes: heavier soru lowers pitch, lighter walnut shell changes damping/weight, strokes route left/right', async () => {
  const stock = assemble(readParts('mridangam'));
  assert(stock.grams > 5500 && stock.grams < 10500, `unexpected weight ${stock.grams} g`);
  assert.deepEqual(stock.frame(0, 1), [1, 0]); // thom (left toppi)
  assert.deepEqual(stock.frame(4, 1), [0, 1]); // dhin (right valantalai)
  assert.deepEqual(stock.frame(7, 1), [1, 1]); // tham (both)

  // Remix: thicker black soru loading + walnut shell (higher loss, lighter) + harder hand striker
  const low = readParts('mridangam');
  low.soru.wall = 0.0044;
  low.body.of = 'walnut';
  low.lhand.of = 'maple';
  const remixed = assemble(low);
  const op0 = performance(stock, 60).patch.ops[0];
  const op1 = performance(remixed, 60).patch.ops[0];

  assert(op1.fine < op0.fine - 100, `expected thicker soru to lower pitch, got ${op1.fine}`);
  assert(op1.pos > op0.pos, `expected harder striker brighter, got ${op1.pos} vs ${op0.pos}`);
  assert(op1.damp > op0.damp, `expected higher-loss walnut shell to damp faster, got ${op1.damp} vs ${op0.damp}`);
  assert(remixed.grams < stock.grams, `expected walnut (610) lighter than rosewood (835): ${remixed.grams} vs ${stock.grams}`);

  const play = async patch => {
    const e = await engine(64);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0], mode: 1 }] }));
    e.midi(0x90, 67, 100); // tham
    return e.render(0.25).L;
  };
  const a = await play(performance(stock, 67).patch);
  const b = await play(performance(remixed, 67).patch);
  assert(peak({ L: b, R: b }) > 0.001);
  const delta = a.reduce((m, x, i) => Math.max(m, Math.abs(x - b[i])), 0);
  assert(delta > 0.005, `expected audible remix difference, got ${delta}`);
});
