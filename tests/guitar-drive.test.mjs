import assert from 'node:assert/strict';
import test from 'node:test';
import bank from '../ui/presets/patches.json' with { type: 'json' };
import { resonator } from '../tools/instruments/resonator.mjs';
import { renderEngineNote } from './model-recording.mjs';

for (const id of ['overdriven-guitar', 'distortion-guitar']) {
  test(id + ' X increases tape drive from the unchanged factory sound', async () => {
    const patch = bank.find(p => p.patch.instrument?.id === id)?.patch;
    assert(patch);
    const play = (/** @type {object} */ p) => renderEngineNote(p, 57, { vel: 73, dur: .25, tail: .1 });
    const factory = await play(patch);
    assert(factory.some(x => Math.abs(x) > .001));
    const raw = resonator(patch);
    const op = raw.ops[0];
    assert.equal(op.pos, 0);
    assert.deepEqual(await play(raw), factory);
    // Compare with the same tape stage set directly, with no control assignment.
    const reference = resonator(patch);
    const fixed = reference.ops[0].net.slots[1];
    fixed.config = { lab: 'FUZZLAB', p: [37.5] };
    assert.deepEqual(await play(reference), factory);
    let previous = factory;
    for (const x of [63.5, 127]) {
      op.pos = x;
      fixed.config.p[0] = 37.5 + x / 127 * 25;
      const turned = await play(raw);
      assert(turned.every(Number.isFinite) && turned.some((v, i) => v !== previous[i]));
      assert.deepEqual(await play(reference), turned);
      previous = turned;
    }
  });
}
