import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { engine, peak } from '../../tests/table/harness.mjs';

test('surdo remixes: wood shell adds damping and weight, larger radius drops pitch, muted stroke engages hand', async () => {
  const stock = assemble(readParts('surdo'));
  assert(stock.grams > 4500 && stock.grams < 8500, `unexpected weight ${stock.grams} g`);
  assert.deepEqual(stock.frame(0, 1), [1, 0]); // open mallet
  assert.deepEqual(stock.frame(1, 1), [1, 1]); // muted (mallet + hand)
  assert.deepEqual(stock.frame(3, 1), [0, 1]); // hand only

  // Remix: 22-inch birchPly wood surdo with harder maple mallet head
  const wood = readParts('surdo');
  wood.body.of = 'birchPly';
  wood.body.wall = 0.007;
  wood.body.radius = 0.2794;
  wood.mallet.of = 'maple';
  const remixed = assemble(wood);
  const op0 = performance(stock, 60).patch.ops[0];
  const op1 = performance(remixed, 60).patch.ops[0];

  assert(op1.fine < op0.fine - 100, `expected 22-inch surdo lower in pitch, got ${op1.fine}`);
  assert(op1.pos > op0.pos, `expected maple mallet brighter than felt, got ${op1.pos} vs ${op0.pos}`);
  assert(op1.damp > op0.damp, `expected higher-loss wood shell to damp faster, got ${op1.damp} vs ${op0.damp}`);
  assert(remixed.grams > stock.grams, `expected 7mm birchPly shell heavier than 1.4mm aluminium: ${remixed.grams} vs ${stock.grams}`);

  const play = async patch => {
    const e = await engine(64);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0], mode: 1 }] }));
    e.midi(0x90, 60, 100);
    return e.render(0.25).L;
  };
  const a = await play(performance(stock, 60).patch);
  const b = await play(performance(remixed, 60).patch);
  assert(peak({ L: b, R: b }) > 0.001);
  const delta = a.reduce((m, x, i) => Math.max(m, Math.abs(x - b[i])), 0);
  assert(delta > 0.005, `expected audible remix difference, got ${delta}`);
});
