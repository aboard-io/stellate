import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { engine, peak, rms } from '../../tests/table/harness.mjs';

test('ukulele has tenor proportions, 2+2 headstock, re-entrant G4 on top slot, and blue moving finger', () => {
  const spec = assemble(readParts('ukulele'));
  assert(spec.grams > 400 && spec.grams < 850, 'weight ' + spec.grams + ' g');
  assert(spec.draw.some(q => q.colour === 'blue' && q.motion), 'blue moving finger');
  assert.equal(spec.voices.map(v => v.note).join(','), '60,64,67,69');
  // Re-entrant G4 (voice channel 2) is drawn on the positive-z bass slot
  const g4Line = spec.draw.find(q => q.line && q.motion?.channel === 2);
  const slots = spec.draw.filter(q => q.line && q.motion?.channel < 4);
  assert.equal(slots.length,4);
  assert.equal(g4Line.line[0][2], Math.max(...slots.map(q=>q.line[0][2])));
  assert.deepEqual(slots.sort((a,b)=>b.line[0][2]-a.line[0][2]).map(q=>spec.voices[q.motion.channel].note),[67,60,64,69]);
});

test('spruce top, gut strings, and felt pick shift pitch, brightness, decay, and weight', async () => {
  const play = async s => {
    const e = await engine(17);
    const { patch } = performance(s, 64);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0], mode: 1 }] }));
    e.midi(0x90, 64, 96);
    return e.render(0.45);
  };
  const stock = assemble(readParts('ukulele'));
  const p = readParts('ukulele');
  p.top.of = 'spruce';
  p.second.of = 'gut';        // denser gut lowers E4 pitch
  p.player.of = 'hammerFelt'; // softer felt lowers brightness
  const remix = assemble(p);
  const op = performance(remix, 64).patch.ops[0];
  assert(op.fine < -120, 'denser gut lowers pitch: ' + op.fine);
  assert(op.pos < 64, 'felt striker lowers brightness: ' + op.pos);
  assert(op.snap > 50, 'spruce soundboard raises body response: ' + op.snap);
  assert(op.damp > 50, 'lower-loss spruce top extends decay: ' + op.damp);
  assert(remix.grams < stock.grams, 'spruce top is lighter than walnut');
  const [a, b] = [await play(stock), await play(remix)];
  assert(peak(b) > 0.001 && peak(b) < 4);
  const diff = a.L.reduce((m, x, i) => Math.max(m, Math.abs(x - b.L[i])), 0);
  assert(diff > 1e-4 && rms(b) > 0.0005);
});
