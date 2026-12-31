import test from 'node:test';
import assert from 'node:assert/strict';
import { drawing, maxDelta, part, playNote } from '../../tests/instruments/fixture.mjs';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { peak, rms } from '../../tests/table/harness.mjs';

test('ukulele has tenor proportions, 2+2 headstock, re-entrant G4 on top slot, and blue moving finger', () => {
  const spec = assemble(readParts('ukulele'));
  assert(spec.grams > 400 && spec.grams < 850, 'weight ' + spec.grams + ' g');
  assert(drawing(spec).some(q => q.colour === 'blue' && q.motion), 'blue moving finger');
  assert.equal(spec.voices.map((/** @type {{note:number}} */ v) => v.note).join(','), '60,64,67,69');
  // Re-entrant G4 (voice channel 2) is drawn on the negative-z bass slot
  const slots = drawing(spec).flatMap(({line, motion}) =>
    line && motion?.channel !== undefined && motion.channel < 4 ? [{ z: line[0][2], channel: motion.channel }] : []);
  const g4Line = slots.find(q => q.channel === 2);
  assert(g4Line);
  assert.equal(slots.length, 4);
  assert.equal(g4Line.z, Math.min(...slots.map(q => q.z)));
  assert.deepEqual(slots.sort((a,b) => a.z - b.z).map(q => spec.voices[q.channel].note), [67,60,64,69]);
});

test('spruce top, gut strings, and felt pick shift pitch, brightness, decay, and weight', async () => {
  const play = (/** @type {object} */ spec) => playNote(spec, 64, 0.45);
  const stock = assemble(readParts('ukulele'));
  const p = readParts('ukulele');
  part(p, 'top').of = 'spruce';
  part(p, 'second').of = 'gut';        // denser gut lowers E4 pitch
  part(p, 'player').of = 'hammerFelt'; // softer felt lowers brightness
  const remix = assemble(p);
  const op = performance(remix, 64).patch.ops[0];
  assert(op.fine < -120, 'denser gut lowers pitch: ' + op.fine);
  assert(op.pos < 64, 'felt striker lowers brightness: ' + op.pos);
  assert(op.snap > 50, 'spruce soundboard raises body response: ' + op.snap);
  assert(op.damp > 50, 'lower-loss spruce top extends decay: ' + op.damp);
  assert(remix.grams < stock.grams, 'spruce top is lighter than walnut');
  const [a, b] = [await play(stock), await play(remix)];
  assert(peak(b) > 0.001 && peak(b) < 4);
  const diff = maxDelta(a.L, b.L);
  assert(diff > 1e-4 && rms(b) > 0.0005);
});
