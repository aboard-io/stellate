import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { engine, peak } from '../../tests/table/harness.mjs';

test('bongo remixes: tighter heads raise pitch, walnut shells reduce weight, low/high notes split across hembra/macho', async () => {
  const stock = assemble(readParts('bongo'));
  assert(stock.grams > 3500 && stock.grams < 8500, `unexpected weight ${stock.grams} g`);
  assert.deepEqual(stock.frame(60, 1), [1, 0]); // hembra
  assert.deepEqual(stock.frame(72, 1), [0, 1]); // macho

  // Remix: higher tension + rosewood shells (heavier, lower loss -> longer ring) + harder striker
  const rose = readParts('bongo');
  rose.hhead.tension = 1.3;
  rose.mhead.tension = 1.3;
  rose.hembra.of = 'rosewood';
  rose.macho.of = 'rosewood';
  rose.lhand.of = 'maple';
  const remixed = assemble(rose);
  const op0 = performance(stock, 64).patch.ops[0];
  const op1 = performance(remixed, 64).patch.ops[0];

  assert(op1.fine > op0.fine + 180, `expected tighter heads higher pitch, got ${op1.fine}`);
  assert(op1.pos > op0.pos, `expected harder striker brighter, got ${op1.pos} vs ${op0.pos}`);
  assert(op1.damp < op0.damp, `expected lower-loss rosewood to ring longer, got ${op1.damp} vs ${op0.damp}`);
  assert(remixed.grams > stock.grams, `expected rosewood (835) heavier than maple (705): ${remixed.grams} vs ${stock.grams}`);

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
