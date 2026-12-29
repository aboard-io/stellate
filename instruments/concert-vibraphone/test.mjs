import test from 'node:test';
import assert from 'node:assert/strict';
import { readParts, assemble, performance } from '../../tools/instrument.mjs';
import { engine } from '../../tests/table/harness.mjs';

test('concert vibraphone has 37 level aluminium bars, turning fans and damper pedal', () => {
  const s = assemble(readParts('concert-vibraphone'));
  assert.equal(s.voices.length, 37);
  // All bars sit at one level; blue fan discs and pedal move on play.
  const ch = s.frame(65, 1);
  assert.equal(ch[37 + 12], 1); // pedal channel
  const fans = s.draw.filter(q => q.rings && q.motion?.rpm);
  assert.equal(fans.length,37);
  assert(fans.every(q => q.motion.rpm === 90 && q.motion.channel == null));
  assert(s.draw.some(q => q.colour === 'blue' && q.motion?.roll === .24));
  assert(s.grams > 25000 && s.grams < 65000, 'weight ' + s.grams);
});

test('longer or rosewood vibraphone bars lower pitch, shorten decay and change weight', async () => {
  const play = async spec => {
    const e = await engine(17);
    const { patch } = performance(spec, 65);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0,0,0], mode: 1 }] }));
    e.midi(0x90, 65, 96);
    return e.render(.28).L;
  };
  const stock = assemble(readParts('concert-vibraphone'));
  const before = await play(stock);

  // Remix: rosewood bars (lower wave speed, higher loss, lower density than aluminium)
  const p = readParts('concert-vibraphone');
  for (const k of Object.keys(p)) if (p[k].bank === 'notes') {
    p[k].of = 'rosewood';
    p[k].length *= 1.1;
  }
  const remix = assemble(p);
  assert(remix.grams < stock.grams);
  assert(remix.voices[0].ratio < .7);
  assert(remix.voices[0].controls.damp < 1);
  const after = await play(remix);
  assert(after.every(Number.isFinite));
  const delta = after.reduce((m, x, i) => Math.max(m, Math.abs(x - before[i])), 0);
  assert(delta > 1e-4);
});
