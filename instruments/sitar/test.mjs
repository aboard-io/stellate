import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { engine, peak, rms } from '../../tests/table/harness.mjs';

test('sitar has double gourds, 20 arched brass frets, 11 sympathetic strings, jawari bridge, and blue mizrab', () => {
  const spec = assemble(readParts('sitar'));
  assert(spec.grams > 1800 && spec.grams < 4800, 'weight ' + spec.grams + ' g');
  assert(spec.draw.some(q => q.colour === 'blue' && q.motion), 'blue moving mizrab');
  assert.equal(spec.draw.filter(q => q.rings && q.of === 'cedar').length, 2, 'main gourd and upper tumba');
  assert.equal(spec.draw.filter(q => q.line && q.of === 'brass').length, 20, '20 arched brass frets');
  assert.equal(spec.draw.filter(q => q.line && q.motion).length, 16, '5 main + 11 sympathetic strings');
});

test('ebony bridge, longer scale, and celluloid pick shift pitch, brightness, sympathetic resonance, and decay', async () => {
  const play = async s => {
    const e = await engine(17);
    const { patch } = performance(s, 64);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0], mode: 1 }] }));
    e.midi(0x90, 64, 96);
    return e.render(0.45);
  };
  const stock = assemble(readParts('sitar'));
  const p = readParts('sitar');
  p.top.of = 'cedar';         // softer, higher-loss tabli
  p.nut.x -= 0.04;            // longer bass-sitar scale lowers pitch
  p.player.of = 'celluloid';  // softer than steel wire mizrab -> lower brightness
  p.bridge.of = 'ebony';      // lower modulus than bone -> shifts jawari coupling
  const remix = assemble(p);
  const op = performance(remix, 64).patch.ops[0];
  assert(op.fine < -60, 'longer scale lowers pitch: ' + op.fine);
  assert(op.pos < 64, 'softer celluloid pick lowers brightness: ' + op.pos);
  assert(op.snap < 50, 'cedar tabli + softer bridge lowers body response: ' + op.snap);
  assert(op.damp < 50, 'higher-loss cedar tabli shortens decay: ' + op.damp);
  assert.notEqual(Math.round(remix.grams), Math.round(stock.grams));
  const [a, b] = [await play(stock), await play(remix)];
  assert(peak(b) > 0.001 && peak(b) < 4);
  const diff = a.L.reduce((m, x, i) => Math.max(m, Math.abs(x - b.L[i])), 0);
  assert(diff > 1e-4 && rms(b) > 0.0005);
});
