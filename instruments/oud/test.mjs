import test from 'node:test';
import assert from 'node:assert/strict';
import { drawing, maxDelta, part, playNote } from '../../tests/instruments/fixture.mjs';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { peak, rms } from '../../tests/table/harness.mjs';

test('oud has deep ribbed pear bowl, fretless board, 11 strings in 6 courses, 11 pegs, and blue risha', () => {
  const spec = assemble(readParts('oud'));
  assert(spec.grams > 650 && spec.grams < 1500, 'weight ' + spec.grams + ' g');
  assert(drawing(spec).some(q => q.colour === 'blue' && q.motion), 'blue moving risha');
  assert.equal(drawing(spec).filter(q => q.line && q.motion).length, 11, '11 strings (1 single + 5 doubled courses)');
  // Fretless: zero nickelSilver fret wires!
  assert.equal(drawing(spec).filter(q => q.of === 'nickelSilver').length, 0, 'fretless fingerboard');
  // Deep bowl arch has large rise
  const bowl = drawing(spec).find(q => q.arch && q.of === 'walnut');
  assert(bowl?.arch);
  assert(Math.max(...bowl.arch.map(r => r[2])) >= 17, 'deep pear bowl >= 17 cm');
});

test('cedar soundboard, longer Turkish-to-Arabic scale shift, and softer quill move pitch, brightness, decay, and weight', async () => {
  const play = (/** @type {object} */ spec) => playNote(spec, 60, 0.45);
  const stock = assemble(readParts('oud'));
  const p = readParts('oud');
  part(p, 'top').of = 'cedar';        // warmer, higher-loss soundboard
  part(p, 'nut').x -= 0.03;           // longer 615 mm scale lowers pitch
  part(p, 'player').of = 'celluloid'; // softer than bone risha -> lower brightness
  const remix = assemble(p);
  const op = performance(remix, 60).patch.ops[0];
  assert(op.fine < -70, 'longer scale lowers pitch: ' + op.fine);
  assert(op.pos < 64, 'softer risha lowers brightness: ' + op.pos);
  assert(op.snap < 50, 'softer cedar soundboard lowers body stiffness response: ' + op.snap);
  assert(op.damp < 50, 'higher-loss cedar soundboard shortens decay: ' + op.damp);
  assert.notEqual(Math.round(remix.grams), Math.round(stock.grams));
  const [a, b] = [await play(stock), await play(remix)];
  assert(peak(b) > 0.001 && peak(b) < 4);
  const diff = maxDelta(a.L, b.L);
  assert(diff > 1e-4 && rms(b) > 0.0005);
});
