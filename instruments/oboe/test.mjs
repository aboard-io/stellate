import test from 'node:test';
import assert from 'node:assert/strict';
import { drawing, maxDelta, part, playNote } from '../../tests/instruments/fixture.mjs';
import { readParts, assemble } from '../../tools/instrument.mjs';
import { peak, start, table, T } from '../../tests/table/harness.mjs';

test('oboe uses both blades, a tapered bore and two octave keys', () => {
  const s = assemble(readParts('oboe'));
  assert.equal(drawing(s).filter(q => q.of === 'cane').length, 2);
  assert.equal(s.tables.registerKey.filter(Boolean).length, 2);
  assert.deepEqual(s.frame(74, 1).slice(7,9), [1,0]);
  assert.deepEqual(s.frame(81, 1).slice(7,9), [0,1]);
  const bore = drawing(s).find(q => q.of === 'grenadilla');
  assert(bore?.rings);
  assert(bore.rings[0][0] > bore.rings[1][0]);
});

test('wood, taper, hole, reed and length each reach the samples', async () => {
  const play = async (/** @type {object} */ spec) => (await playNote(spec, 67, .28)).L;
  const clean = assemble(readParts('oboe')), before = await play(clean);
  for (const [id, key, value] of [['bore','of','maple'], ['bore','outlet',.024],
    ['l1','diameter',.008], ['cane','wall',.0018], ['bore','length',.6324]]) {
    const p = readParts('oboe');
    assert(typeof id === 'string' && typeof key === 'string' && value !== undefined);
    part(p, id)[key] = value;
    const changed = assemble(p), after = await play(changed);
    assert.notEqual(clean.grams, changed.grams);
    assert(after.every(Number.isFinite));
    const delta = maxDelta(after, before);
    console.log(id, key, delta);
    assert(delta > 1e-6);
  }
});

test('a falling oboe leaves pieces and a saved joint', async () => {
  const s = table([['oboe',400]], [], { bars: 8, flings: [[0,100,0,0,300,0,0,0]] });
  const e = await start(s);
  const audio = e.render(1.5);
  const now = e.status().tabletop;
  assert(peak(audio) < 4);
  assert(now.bodies.some((/** @type {number[]} */ b) => b[1] === 0 && b[14] !== undefined && b[14] > 0));
  assert(T && typeof T === 'object' && 'WORN' in T && Array.isArray(T.WORN));
  assert.equal(e.call('tabletopWorn', 0, 0, 0)[0], T.WORN.indexOf('joint'));
});
