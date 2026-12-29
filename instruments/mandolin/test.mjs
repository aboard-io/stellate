import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { engine, peak, rms } from '../../tests/table/harness.mjs';

test('mandolin has teardrop archtop with f-holes, 8 paired strings in 4 courses, 20 frets, and blue pick', () => {
  const spec = assemble(readParts('mandolin'));
  assert(spec.grams > 700 && spec.grams < 1500, 'weight ' + spec.grams + ' g');
  assert(spec.draw.some(q => q.colour === 'blue' && q.motion), 'blue moving pick');
  assert.equal(spec.draw.filter(q => q.line && q.motion).length, 8, '8 strings in 4 paired courses');
  assert.equal(spec.draw.filter(q => q.of === 'nickelSilver' && q.size?.[0] === 0.14).length, 20);
  // Verify f-hole arch slots exist
  const topArch = spec.draw.find(q => q.arch && q.of === 'spruce').arch;
  assert(topArch.some(row => row[3] > 0 && row[4] > row[3]), 'carved spruce top has f-hole slots');
});

test('cedar top, thicker octave-mandolin scale, and bone pick shift pitch, brightness, decay, and weight', async () => {
  const play = async s => {
    const e = await engine(17);
    const { patch } = performance(s, 64);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0], mode: 1 }] }));
    e.midi(0x90, 64, 96);
    return e.render(0.45);
  };
  const stock = assemble(readParts('mandolin'));
  const p = readParts('mandolin');
  p.top.of = 'cedar';       // softer, higher-loss top
  p.nut.x -= 0.05;          // longer mandola scale lowers pitch
  p.player.of = 'bone';     // harder bone pick raises brightness
  const remix = assemble(p);
  const op = performance(remix, 64).patch.ops[0];
  assert(op.fine < -180, 'longer scale lowers pitch: ' + op.fine);
  assert(op.pos > 64, 'harder bone pick raises brightness: ' + op.pos);
  assert(op.snap < 50, 'softer cedar top lowers body response: ' + op.snap);
  assert(op.damp < 50, 'higher-loss cedar top shortens decay: ' + op.damp);
  assert.notEqual(Math.round(remix.grams), Math.round(stock.grams));
  const [a, b] = [await play(stock), await play(remix)];
  assert(peak(b) > 0.001 && peak(b) < 4);
  const diff = a.L.reduce((m, x, i) => Math.max(m, Math.abs(x - b.L[i])), 0);
  assert(diff > 1e-4 && rms(b) > 0.0005);
});
