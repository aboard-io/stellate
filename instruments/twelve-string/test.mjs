import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { engine, peak, rms } from '../../tests/table/harness.mjs';

test('twelve-string draws 12 strings in 6 courses, 12 tuning posts, 20 frets, and blue moving pick', () => {
  const spec = assemble(readParts('twelve-string'));
  assert(spec.grams > 1800 && spec.grams < 3200, 'weight ' + spec.grams + ' g');
  assert(spec.draw.some(q => q.colour === 'blue' && q.motion), 'blue moving pick');
  assert.equal(spec.draw.filter(q => q.line && q.motion).length, 12, '12 vibrating strings');
  assert.equal(spec.draw.filter(q => q.of === 'nickelSilver' && q.size?.[0] === 0.14).length, 20);
});

test('cedar top, longer baritone scale, and leather pick shift pitch, brightness, decay, and weight', async () => {
  const play = async s => {
    const e = await engine(17);
    const { patch } = performance(s, 64);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0], mode: 1 }] }));
    e.midi(0x90, 64, 96);
    return e.render(0.45);
  };
  const stock = assemble(readParts('twelve-string'));
  const p = readParts('twelve-string');
  p.top.of = 'cedar';       // softer, higher-loss soundboard
  p.nut.x -= 0.04;          // longer baritone scale
  p.player.of = 'leather';  // softer pick -> lower brightness
  const remix = assemble(p);
  const op = performance(remix, 64).patch.ops[0];
  assert(op.fine < -90, 'longer scale lowers pitch: ' + op.fine);
  assert(op.pos < 70, 'softer leather pick lowers brightness: ' + op.pos);
  assert(op.snap < 50, 'softer cedar top lowers body stiffness response: ' + op.snap);
  assert(op.damp < 52, 'higher-loss cedar top shortens decay: ' + op.damp);
  assert.notEqual(Math.round(remix.grams), Math.round(stock.grams));
  const [a, b] = [await play(stock), await play(remix)];
  assert(peak(b) > 0.001 && peak(b) < 4);
  const diff = a.L.reduce((m, x, i) => Math.max(m, Math.abs(x - b.L[i])), 0);
  assert(diff > 1e-4 && rms(b) > 0.0005);
});
