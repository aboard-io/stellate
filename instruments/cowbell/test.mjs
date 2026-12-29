import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { engine, peak } from '../../tests/table/harness.mjs';

test('cowbell remixes: brass lowers pitch and adds weight/damping, shorter cha-cha bell raises pitch', async () => {
  const stock = assemble(readParts('cowbell'));
  // Bell (~0.6 kg) + studio cast-iron stand (~1.1 kg) + maple beater (~0.06 kg) ~1.5-2.5 kg
  assert(stock.grams > 1000 && stock.grams < 3500, `unexpected weight ${stock.grams} g`);

  // Remix 1: brass mambo bell (slower wave speed -> lower pitch, higher loss -> more damp, denser -> heavier)
  const brass = readParts('cowbell');
  brass.bell.of = 'brass';
  brass.beater.of = 'rubber';
  const remixed = assemble(brass);
  const op0 = performance(stock, 64).patch.ops[0];
  const op1 = performance(remixed, 64).patch.ops[0];

  assert(op1.fine < op0.fine - 400, `expected brass bell lower pitch than steel/iron, got ${op1.fine}`);
  assert(op1.pos < op0.pos, `expected rubber beater darker than maple, got ${op1.pos} vs ${op0.pos}`);
  assert(op1.damp > op0.damp, `expected higher-loss brass to damp faster than iron, got ${op1.damp} vs ${op0.damp}`);
  assert(remixed.grams > stock.grams, `expected brass (8500) heavier than iron (7800): ${remixed.grams} vs ${stock.grams}`);

  // Remix 2: shorter 5.5-inch cha-cha bell raises pitch
  const short = readParts('cowbell');
  short.bell.height = 0.14;
  const opShort = performance(assemble(short), 64).patch.ops[0];
  assert(opShort.fine > op0.fine + 1000, `expected shorter bell higher pitch, got ${opShort.fine}`);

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
