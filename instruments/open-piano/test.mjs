import test from 'node:test';
import assert from 'node:assert/strict';
import { drawing, part, playPatch } from '../../tests/instruments/fixture.mjs';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { start, table, swing, peak } from '../../tests/table/harness.mjs';

test('sixty-one exposed twenty-foot strings lower A4 to about 144 Hz', async () => {
  const p = readParts('open-piano'), spec = assemble(p);
  assert.equal(spec.type, 'PIANO');
  assert.equal(drawing(spec).filter(q => q.rod?.[1] === 609.6).length, 61);
  assert(spec.voices.every((/** @type {{ratio:number}} */ v) => v.ratio === 2/6.096));
  const patch = performance(spec,69).patch;
  const dry = await playPatch(patch, 69, .8);
  const room = await start(table([['open-piano']]), { note: 69 });
  for (const take of [dry,room.render(.8)]) {
    assert(peak(take) > .001 && peak(take) < 4);
    const level = (/** @type {number} */ hz) => swing(take.L.subarray(8000), hz, 48000);
    const hz = 440 * 2/6.096;
    assert(level(hz) > 5*Math.max(level(440),level(hz-6),level(hz+6)));
  }
  part(p, 'wires21').length /= 2;
  const changed = assemble(p);
  assert.equal(changed.voices[21].ratio, 4/6.096);
  assert.equal(changed.voices[22].ratio, 2/6.096);
});
