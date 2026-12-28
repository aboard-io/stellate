import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { engine, peak, rms } from '../../tests/table/harness.mjs';

test('nylon guitar has slotted headstock, 19 frets, blue moving finger, and real proportions', () => {
  const spec = assemble(readParts('nylon-guitar'));
  assert(spec.grams > 1200 && spec.grams < 2000, 'weight ' + spec.grams + ' g');
  assert(spec.draw.some(q => q.colour === 'blue' && q.motion), 'blue moving player');
  assert.equal(spec.draw.filter(q => q.of === 'nickelSilver' && q.size?.[0] === 0.14).length, 19);
});

test('spruce top and gut trebles shift pitch, brightness, decay, and weight', async () => {
  const play = async s => {
    const e = await engine(17);
    const { patch } = performance(s, 64);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0], mode: 1 }] }));
    e.midi(0x90, 64, 96);
    return e.render(0.45);
  };
  const stock = assemble(readParts('nylon-guitar'));
  const p = readParts('nylon-guitar');
  p.top.of = 'spruce';
  p.first.of = 'gut';
  p.player.of = 'bone';
  p.nut.x -= 0.03; // longer scale lowers pitch
  const remix = assemble(p);
  const op = performance(remix, 64).patch.ops[0];
  assert(op.fine < -200, 'denser gut + longer scale lowers pitch: ' + op.fine);
  assert(op.pos > 64, 'harder bone striker increases brightness: ' + op.pos);
  assert(op.snap > 50, 'stiffer spruce top increases body response: ' + op.snap);
  assert(op.damp > 50, 'lower-loss spruce top extends decay: ' + op.damp);
  assert.notEqual(Math.round(remix.grams), Math.round(stock.grams));
  const [a, b] = [await play(stock), await play(remix)];
  assert(peak(b) > 0.001 && peak(b) < 4);
  const diff = a.L.reduce((m, x, i) => Math.max(m, Math.abs(x - b.L[i])), 0);
  assert(diff > 1e-4 && rms(b) > 0.0005);
});
