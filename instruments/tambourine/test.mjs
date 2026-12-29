import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { engine, peak } from '../../tests/table/harness.mjs';

test('tambourine remixes: steel jingles raise pitch and lengthen ring, wider head lowers pitch', async () => {
  const stock = assemble(readParts('tambourine'));
  // Tambourine (~0.5 kg) + compact studio holder & hand striker (~0.45 kg) ~0.7 to 1.6 kg
  assert(stock.grams > 650 && stock.grams < 1800, `unexpected weight ${stock.grams} g`);

  // Remix 1: springSteel jingles (faster wave speed -> higher pitch, lower loss -> longer ring, lighter)
  const steel = readParts('tambourine');
  steel.jingles.of = 'springSteel';
  steel.hand.of = 'maple';
  const remixed = assemble(steel);
  const op0 = performance(stock, 64).patch.ops[0];
  const op1 = performance(remixed, 64).patch.ops[0];

  assert(op1.fine > op0.fine + 300, `expected steel jingles higher pitch than brass, got ${op1.fine}`);
  assert(op1.pos > op0.pos, `expected harder striker brighter, got ${op1.pos} vs ${op0.pos}`);
  assert(op1.damp < op0.damp, `expected lower-loss steel jingles to ring longer, got ${op1.damp} vs ${op0.damp}`);
  assert(remixed.grams < stock.grams, `expected steel (7800) lighter than brass (8500): ${remixed.grams} vs ${stock.grams}`);

  // Remix 2: larger 12-inch frame drops pitch
  const wide = readParts('tambourine');
  wide.rim.radius = 0.1524;
  const opWide = performance(assemble(wide), 64).patch.ops[0];
  assert(opWide.fine < op0.fine - 100, `expected 12-inch frame lower pitch, got ${opWide.fine}`);

  const play = async patch => {
    const e = await engine(64);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0], mode: 1 }] }));
    e.midi(0x90, 64, 100);
    return e.render(0.25).L;
  };
  const a = await play(performance(stock, 64).patch);
  const b = await play(performance(remixed, 64).patch);
  assert(peak({ L: b, R: b }) > 0.001);
  const delta = a.reduce((m, x, i) => Math.max(m, Math.abs(x - b[i])), 0);
  assert(delta > 0.005, `expected audible remix difference, got ${delta}`);
});
