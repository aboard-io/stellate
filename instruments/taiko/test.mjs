import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { engine, peak } from '../../tests/table/harness.mjs';

test('taiko remixes: larger diameter drops pitch, softer bachi darkens strike, lighter shell reduces weight', async () => {
  const stock = assemble(readParts('taiko'));
  // Real 1.6-shaku nagado-daiko + stand is ~17-24 kg
  assert(stock.grams > 15000 && stock.grams < 26000, `unexpected weight ${stock.grams} g`);

  // Remix 1: larger 1.8-shaku barrel + yarn-softened stick (rubber) + cedar shell
  const big = readParts('taiko');
  big.body.radius = 0.27;
  big.body.belly = 0.315;
  big.left.of = 'rubber';
  big.body.of = 'cedar';
  const remixed = assemble(big);
  const op0 = performance(stock, 64).patch.ops[0];
  const op1 = performance(remixed, 64).patch.ops[0];

  assert(op1.fine < op0.fine - 150, `expected pitch drop, got ${op1.fine} vs ${op0.fine}`);
  assert(op1.pos < op0.pos, `expected darker strike, got ${op1.pos} vs ${op0.pos}`);
  assert(op1.damp < op0.damp, `expected lower cedar loss -> less damp, got ${op1.damp} vs ${op0.damp}`);
  assert(remixed.grams < stock.grams, `expected lighter cedar drum, got ${remixed.grams} vs ${stock.grams}`);

  // Verify audio differs cleanly in engine
  const play = async patch => {
    const e = await engine(64);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0], mode: 1 }] }));
    e.midi(0x90, 64, 100);
    return e.render(0.25).L;
  };
  const a = await play(op0 ? performance(stock, 64).patch : null);
  const b = await play(performance(remixed, 64).patch);
  assert(peak({ L: b, R: b }) > 0.001);
  const delta = a.reduce((m, x, i) => Math.max(m, Math.abs(x - b[i])), 0);
  assert(delta > 0.005, `expected audible remix difference, got ${delta}`);
});
