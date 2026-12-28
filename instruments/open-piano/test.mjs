import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { engine, start, table, swing, peak } from '../../tests/table/harness.mjs';

// The sample-for-sample comparison uses the unchanged source grand.
export function stock(parts) {
  for (const p of Object.values(parts)) if (p.type === 'string') p.length = 2;
  return parts;
}

test('sixty-one exposed twenty-foot strings lower A4 to about 144 Hz', async () => {
  const p = readParts('open-piano'), spec = assemble(p);
  assert.equal(spec.type, 'PIANO');
  assert.equal(spec.draw.filter(q => q.rod?.[1] === 609.6).length, 61);
  assert(spec.voices.every(v => v.ratio === 2/6.096));
  const patch = performance(spec,69).patch;
  const e = await engine(17);
  const tracks = [{ patch, midiCh: 1, sends: [0,0,0], mode: 1 }];
  e.call('setSong', JSON.stringify({ tracks }));
  e.midi(0x90,69,96);
  const room = await start(table([['open-piano']]), { note: 69 });
  for (const take of [e.render(.8),room.render(.8)]) {
    assert(peak(take) > .001 && peak(take) < 4);
    const level = hz => swing(take.L.subarray(8000), hz, 48000);
    const hz = 440 * 2/6.096;
    assert(level(hz) > 5*Math.max(level(440),level(hz-6),level(hz+6)));
  }
  p.wires21.length /= 2;
  const changed = assemble(p);
  assert.equal(changed.voices[21].ratio, 4/6.096);
  assert.equal(changed.voices[22].ratio, 2/6.096);
});
