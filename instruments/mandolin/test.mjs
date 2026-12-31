import test from 'node:test';
import assert from 'node:assert/strict';
import { drawing, maxDelta, part, playNote } from '../../tests/instruments/fixture.mjs';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { peak, rms } from '../../tests/table/harness.mjs';

test('mandolin has teardrop archtop with f-holes, 8 paired strings in 4 courses, 20 frets, and blue pick', () => {
  const spec = assemble(readParts('mandolin'));
  assert(spec.grams > 700 && spec.grams < 1500, 'weight ' + spec.grams + ' g');
  assert(drawing(spec).some(q => q.colour === 'blue' && q.motion), 'blue moving pick');
  assert.equal(drawing(spec).filter(q => q.line && q.motion).length, 8, '8 strings in 4 paired courses');
  assert.equal(drawing(spec).filter(q => q.of === 'nickelSilver' && q.size?.[0] === 0.14).length, 20);
  // Verify f-hole arch slots exist
  const topArch = drawing(spec).find(q => q.arch && q.of === 'spruce')?.arch;
  assert(topArch);
  assert(topArch.some(row => row[3] > 0 && row[4] > row[3]), 'carved spruce top has f-hole slots');
});

test('cedar top, thicker octave-mandolin scale, and bone pick shift pitch, brightness, decay, and weight', async () => {
  const play = (/** @type {object} */ spec) => playNote(spec, 64, 0.45);
  const stock = assemble(readParts('mandolin'));
  const p = readParts('mandolin');
  part(p, 'top').of = 'cedar';       // softer, higher-loss top
  part(p, 'nut').x -= 0.05;          // longer mandola scale lowers pitch
  part(p, 'player').of = 'bone';     // harder bone pick raises brightness
  const remix = assemble(p);
  const op = performance(remix, 64).patch.ops[0];
  assert(op.fine < -180, 'longer scale lowers pitch: ' + op.fine);
  assert(op.pos > 64, 'harder bone pick raises brightness: ' + op.pos);
  assert(op.snap < 50, 'softer cedar top lowers body response: ' + op.snap);
  assert(op.damp < 50, 'higher-loss cedar top shortens decay: ' + op.damp);
  assert.notEqual(Math.round(remix.grams), Math.round(stock.grams));
  const [a, b] = [await play(stock), await play(remix)];
  assert(peak(b) > 0.001 && peak(b) < 4);
  const diff = maxDelta(a.L, b.L);
  assert(diff > 1e-4 && rms(b) > 0.0005);
});
