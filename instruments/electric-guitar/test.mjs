import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { engine, peak, rms } from '../../tests/table/harness.mjs';

test('electric guitar has contoured solid body (no raw box), 22 frets, 3 pickups, blue moving pick', () => {
  const spec = assemble(readParts('electric-guitar'));
  assert(spec.grams > 2800 && spec.grams < 4500, 'weight ' + spec.grams + ' g');
  assert(spec.draw.some(q => q.arch && q.of === 'walnut'), 'contoured arch body');
  assert(spec.draw.some(q => q.colour === 'blue' && q.motion), 'blue moving pick');
  assert.equal(spec.draw.filter(q => q.of === 'nickelSilver' && q.size?.[0] === 0.14).length, 22);
  assert.equal(spec.draw.filter(q => q.of === 'blackLacquer' && q.size?.[0] === 1.8).length, 3);
});

test('pickup shift, body wood, and heavier gauge shift pitch, brightness, decay, and weight', async () => {
  const play = async s => {
    const e = await engine(17);
    const { patch } = performance(s, 64);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0], mode: 1 }] }));
    e.midi(0x90, 64, 96);
    return e.render(0.45);
  };
  const stock = assemble(readParts('electric-guitar'));
  const p = readParts('electric-guitar');
  p.top.of = 'maple';        // denser, lower-loss? maple is heavier (705 vs 610)
  p.pickup.x -= 0.04;        // move pickup toward neck -> higher snap -> warmer
  p.first.diameter *= 1.15;  // heavier gauge -> lower pitch
  p.player.of = 'brass';     // metal pick -> brighter attack
  const remix = assemble(p);
  const op = performance(remix, 64).patch.ops[0];
  assert(op.fine < -200, 'heavier gauge lowers pitch: ' + op.fine);
  assert(op.pos > 64, 'brass pick raises brightness: ' + op.pos);
  assert(op.snap > 50, 'neckward pickup raises pickup distance control: ' + op.snap);
  assert(op.damp > 50, 'denser maple body extends sustain: ' + op.damp);
  assert(remix.grams > stock.grams + 200, 'maple body is heavier');
  const [a, b] = [await play(stock), await play(remix)];
  assert(peak(b) > 0.001 && peak(b) < 4);
  const diff = a.L.reduce((m, x, i) => Math.max(m, Math.abs(x - b.L[i])), 0);
  assert(diff > 1e-4 && rms(b) > 0.0005);
});
