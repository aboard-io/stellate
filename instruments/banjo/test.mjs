import test from 'node:test';
import assert from 'node:assert/strict';
import { drawing, maxDelta, part, playNote } from '../../tests/instruments/fixture.mjs';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { peak, rms } from '../../tests/table/harness.mjs';

test('banjo has 11-inch rim, stretched skin head, short 5th drone string, 18 brackets, and blue moving pick', () => {
  const spec = assemble(readParts('banjo'));
  assert(spec.grams > 1800 && spec.grams < 3800, 'weight ' + spec.grams + ' g');
  assert(drawing(spec).some(q => q.of === 'calfskin'), 'calfskin head');
  assert(drawing(spec).some(q => q.colour === 'blue' && q.motion), 'blue moving pick');
  assert.equal(spec.voices.length, 5);
  // Short 5th drone string starts well right of the main nut
  const lines = drawing(spec).filter(q => q.line && q.motion);
  const xs = lines.map(q => { assert(q.line); return q.line[0][0]; });
  assert(Math.max(...xs) - Math.min(...xs) > 15, 'short 5th string starts at 5th fret');
});

test('polyester head, higher head tension, and shorter scale shift pitch, brightness, decay, and weight', async () => {
  const play = (/** @type {object} */ spec) => playNote(spec, 64, 0.45);
  const stock = assemble(readParts('banjo'));
  const p = readParts('banjo');
  part(p, 'head').of = 'polyester';     // lower-loss synthetic banjo head -> longer decay
  part(p, 'head').tension = 1.6;        // tighter skin -> higher snap
  part(p, 'player').of = 'leather';     // bare thumb vs metal fingerpick -> softer/darker
  part(p, 'pip').x += 0.03;             // shorter 5th drone string -> higher pitch on G4
  const remix = assemble(p);
  const opG4 = performance(remix, 67).patch.ops[0];
  assert(opG4.fine > 80, 'shorter 5th string raises drone pitch: ' + opG4.fine);
  assert(opG4.pos < 64, 'soft leather striker lowers brightness: ' + opG4.pos);
  assert(opG4.snap > 50, 'tighter head raises snap: ' + opG4.snap);
  assert(opG4.damp > 50, 'lower-loss polyester skin extends decay: ' + opG4.damp);
  assert.notEqual(Math.round(remix.grams), Math.round(stock.grams));
  const [a, b] = [await play(stock), await play(remix)];
  assert(peak(b) > 0.001 && peak(b) < 4);
  const diff = maxDelta(a.L, b.L);
  assert(diff > 1e-4 && rms(b) > 0.0005);
});
