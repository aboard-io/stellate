import test from 'node:test';
import assert from 'node:assert/strict';
import { drawing, maxDelta, part, playNote } from '../../tests/instruments/fixture.mjs';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { peak, rms } from '../../tests/table/harness.mjs';

test('twelve-string draws 12 strings in 6 courses, 12 tuning posts, 20 frets, and blue moving pick', () => {
  const spec = assemble(readParts('twelve-string'));
  assert(spec.grams > 1800 && spec.grams < 3200, 'weight ' + spec.grams + ' g');
  assert(drawing(spec).some(q => q.colour === 'blue' && q.motion), 'blue moving pick');
  assert.equal(drawing(spec).filter(q => q.line && q.motion).length, 12, '12 vibrating strings');
  assert.equal(drawing(spec).filter(q => q.of === 'nickelSilver' && q.size?.[0] === 0.14).length, 20);
});

test('cedar top, longer baritone scale, and leather pick shift pitch, brightness, decay, and weight', async () => {
  const play = (/** @type {object} */ spec) => playNote(spec, 64, 0.45);
  const stock = assemble(readParts('twelve-string'));
  const p = readParts('twelve-string');
  part(p, 'top').of = 'cedar';       // softer, higher-loss soundboard
  part(p, 'nut').x -= 0.04;          // longer baritone scale
  part(p, 'player').of = 'leather';  // softer pick -> lower brightness
  const remix = assemble(p);
  const op = performance(remix, 64).patch.ops[0];
  assert(op.fine < -90, 'longer scale lowers pitch: ' + op.fine);
  assert(op.pos < 70, 'softer leather pick lowers brightness: ' + op.pos);
  assert(op.snap < 50, 'softer cedar top lowers body stiffness response: ' + op.snap);
  assert(op.damp < 52, 'higher-loss cedar top shortens decay: ' + op.damp);
  assert.notEqual(Math.round(remix.grams), Math.round(stock.grams));
  const [a, b] = [await play(stock), await play(remix)];
  assert(peak(b) > 0.001 && peak(b) < 4);
  const diff = maxDelta(a.L, b.L);
  assert(diff > 1e-4 && rms(b) > 0.0005);
});
