import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { engine, peak, rms } from '../../tests/table/harness.mjs';

test('dulcimer has trapezoidal box, 36 strings in 12 triple courses, twin bridges, and two blue striking hammers', () => {
  const spec = assemble(readParts('dulcimer'));
  assert(spec.grams > 3800 && spec.grams < 9000, 'weight ' + spec.grams + ' g');
  assert.equal(spec.draw.filter(q => q.colour === 'blue' && q.motion).length, 4, 'two blue hammer heads + tips');
  assert.equal(spec.draw.filter(q => q.line && q.motion).length, 36, '36 strings (12 courses x 3)');
  assert.equal(spec.voices.length, 12);
});

test('felt-padded hammers, cedar top, and heavier treble wire shift pitch, brightness, decay, and weight', async () => {
  const play = async s => {
    const e = await engine(17);
    const { patch } = performance(s, 64);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0], mode: 1 }] }));
    e.midi(0x90, 64, 96);
    return e.render(0.45);
  };
  const stock = assemble(readParts('dulcimer'));
  const p = readParts('dulcimer');
  p.left.of = 'hammerFelt';    // padded felt hammers -> softer/darker strike
  p.top.of = 'cedar';          // softer, higher-loss soundboard
  p.c5.diameter *= 1.15;       // heavier E4 course wire -> lower pitch
  const remix = assemble(p);
  const op = performance(remix, 64).patch.ops[0];
  assert(op.fine < -200, 'heavier wire lowers E4 pitch: ' + op.fine);
  assert(op.pos < 64, 'felt-padded hammer lowers brightness: ' + op.pos);
  assert(op.snap < 50, 'softer cedar top lowers body stiffness response: ' + op.snap);
  assert(op.damp < 50, 'higher-loss cedar top shortens decay: ' + op.damp);
  assert.notEqual(Math.round(remix.grams), Math.round(stock.grams));
  const [a, b] = [await play(stock), await play(remix)];
  assert(peak(b) > 0.001 && peak(b) < 4);
  const diff = a.L.reduce((m, x, i) => Math.max(m, Math.abs(x - b.L[i])), 0);
  assert(diff > 1e-4 && rms(b) > 0.0005);
});
