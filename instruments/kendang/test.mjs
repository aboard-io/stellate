import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { engine, peak } from '../../tests/table/harness.mjs';

test('kendang remixes: smaller ketipung proportions raise pitch, cedar shell reduces weight and loss, strokes route correctly', async () => {
  const stock = assemble(readParts('kendang'));
  assert(stock.grams > 5000 && stock.grams < 10000, `unexpected weight ${stock.grams} g`);
  assert.deepEqual(stock.frame(0, 1), [1, 0]); // dah (big)
  assert.deepEqual(stock.frame(2, 1), [0, 1]); // tak (small)
  assert.deepEqual(stock.frame(7, 1), [1, 1]); // ndang (both)

  // Remix: compact ketipung-sized drum in cedar with looser lacing (higher damping)
  const ketipung = readParts('kendang');
  ketipung.body.bigRadius = 0.135;
  ketipung.body.radius = 0.085;
  ketipung.body.belly = 0.145;
  ketipung.body.height = 0.48;
  ketipung.body.of = 'cedar';
  const remixed = assemble(ketipung);
  const op0 = performance(stock, 60).patch.ops[0];
  const op1 = performance(remixed, 60).patch.ops[0];

  assert(op1.fine > op0.fine + 300, `expected smaller ketipung higher pitch, got ${op1.fine}`);
  assert(op1.damp < op0.damp, `expected shorter lower-loss cedar shell to damp less, got ${op1.damp} vs ${op0.damp}`);
  assert(remixed.grams < stock.grams, `expected compact cedar kendang lighter: ${remixed.grams} vs ${stock.grams}`);

  const play = async patch => {
    const e = await engine(64);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0], mode: 1 }] }));
    e.midi(0x90, 67, 100); // ndang
    return e.render(0.25).L;
  };
  const a = await play(performance(stock, 67).patch);
  const b = await play(performance(remixed, 67).patch);
  assert(peak({ L: b, R: b }) > 0.001);
  const delta = a.reduce((m, x, i) => Math.max(m, Math.abs(x - b[i])), 0);
  assert(delta > 0.005, `expected audible remix difference, got ${delta}`);
});
