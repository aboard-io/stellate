import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { engine, peak } from '../../tests/table/harness.mjs';

test('tabla pair: thicker syahi lowers pitch, brass bayan changes decay and weight, strokes route to right drum', async () => {
  const stock = assemble(readParts('tabla'));
  // Real concert tabla pair + cushions ~5.5 to 8 kg
  assert(stock.grams > 4800 && stock.grams < 8500, `unexpected weight ${stock.grams} g`);

  // Verify stroke routing: 0=ge (bayan), 4=tin (dayan), 7=dha (both)
  assert.deepEqual(stock.frame(0, 1), [1, 0]);
  assert.deepEqual(stock.frame(4, 1), [0, 1]);
  assert.deepEqual(stock.frame(7, 1), [1, 1]);

  // Remix: heavier/thicker syahi loading on dayan + brass bayan shell + harder striker
  const loaded = readParts('tabla');
  loaded.dsyahi.wall = 0.0044;
  loaded.bayan.of = 'brass';
  loaded.lhand.of = 'maple';
  const remixed = assemble(loaded);
  const op0 = performance(stock, 60).patch.ops[0];
  const op1 = performance(remixed, 60).patch.ops[0];

  assert(op1.fine < op0.fine - 100, `expected thicker syahi to lower pitch, got ${op1.fine}`);
  assert(op1.pos > op0.pos, `expected harder striker to brighten strike, got ${op1.pos} vs ${op0.pos}`);
  assert(op1.damp < op0.damp, `expected lower-loss brass bayan to ring longer, got ${op1.damp} vs ${op0.damp}`);
  assert(remixed.grams < stock.grams, `brass (8500) lighter than copper (8940): ${remixed.grams} vs ${stock.grams}`);

  const play = async patch => {
    const e = await engine(64);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0], mode: 1 }] }));
    e.midi(0x90, 67, 100); // dha (both drums)
    return e.render(0.25).L;
  };
  const a = await play(performance(stock, 67).patch);
  const b = await play(performance(remixed, 67).patch);
  assert(peak({ L: b, R: b }) > 0.001);
  const delta = a.reduce((m, x, i) => Math.max(m, Math.abs(x - b[i])), 0);
  assert(delta > 0.005, `expected audible remix difference, got ${delta}`);
});
