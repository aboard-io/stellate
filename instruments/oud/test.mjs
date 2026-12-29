import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { engine, peak, rms } from '../../tests/table/harness.mjs';

test('oud has deep ribbed pear bowl, fretless board, 11 strings in 6 courses, 11 pegs, and blue risha', () => {
  const spec = assemble(readParts('oud'));
  assert(spec.grams > 650 && spec.grams < 1500, 'weight ' + spec.grams + ' g');
  assert(spec.draw.some(q => q.colour === 'blue' && q.motion), 'blue moving risha');
  assert.equal(spec.draw.filter(q => q.line && q.motion).length, 11, '11 strings (1 single + 5 doubled courses)');
  // Fretless: zero nickelSilver fret wires!
  assert.equal(spec.draw.filter(q => q.of === 'nickelSilver').length, 0, 'fretless fingerboard');
  // Deep bowl arch has large rise
  const bowl = spec.draw.find(q => q.arch && q.of === 'walnut');
  assert(Math.max(...bowl.arch.map(r => r[2])) >= 17, 'deep pear bowl >= 17 cm');
});

test('cedar soundboard, longer Turkish-to-Arabic scale shift, and softer quill move pitch, brightness, decay, and weight', async () => {
  const play = async s => {
    const e = await engine(17);
    const { patch } = performance(s, 60);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0], mode: 1 }] }));
    e.midi(0x90, 60, 96);
    return e.render(0.45);
  };
  const stock = assemble(readParts('oud'));
  const p = readParts('oud');
  p.top.of = 'cedar';        // warmer, higher-loss soundboard
  p.nut.x -= 0.03;           // longer 615 mm scale lowers pitch
  p.player.of = 'celluloid'; // softer than bone risha -> lower brightness
  const remix = assemble(p);
  const op = performance(remix, 60).patch.ops[0];
  assert(op.fine < -70, 'longer scale lowers pitch: ' + op.fine);
  assert(op.pos < 64, 'softer risha lowers brightness: ' + op.pos);
  assert(op.snap < 50, 'softer cedar soundboard lowers body stiffness response: ' + op.snap);
  assert(op.damp < 50, 'higher-loss cedar soundboard shortens decay: ' + op.damp);
  assert.notEqual(Math.round(remix.grams), Math.round(stock.grams));
  const [a, b] = [await play(stock), await play(remix)];
  assert(peak(b) > 0.001 && peak(b) < 4);
  const diff = a.L.reduce((m, x, i) => Math.max(m, Math.abs(x - b.L[i])), 0);
  assert(diff > 1e-4 && rms(b) > 0.0005);
});
