import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble, readParts } from '../../tools/instrument.mjs';
import { start, table, T, peak } from '../table/harness.mjs';
import { drawn } from '../table/drawn.mjs';

test('all 49 boxes clear the keybed and the full hammer stroke', () => {
  const spec = assemble(readParts('celesta'));
  const indices = of => spec.draw.flatMap((p, i) => p.of === of ? [i] : []);
  const heads = indices('hammerFelt'), tubes = indices('maple');
  assert.equal(heads.length, 49);
  assert.equal(tubes.length, 49);
  const atRest = drawn('celesta');
  const boxes = tubes.map(i => atRest[i].points);
  assert(boxes.every(points => points.every(([,y]) => y >= 74)));
  for (let j = 0; j <= 10; ++j) {
    const pose = drawn('celesta', { more: Array(49).fill(j/10) });
    for (const [k, i] of heads.entries()) {
      const head = pose[i].points;
      assert(Math.min(...head.map(p => p[2])) > Math.max(...boxes[k].map(p => p[2])));
      const gap = 91.8 - j*.014 - Math.max(...head.map(p => p[1]));
      assert(gap >= 0 && (j < 10 || gap < .02), 'gap ' + gap);
    }
  }
});

test('saved wear weakens one key and mending restores it', async () => {
  const s = table([['celesta']]);
  const worn = T.acts.wear(s, { slot: 0, what: 'fray', which: 4, how: 75 });
  const level = async (state, note) => peak((await start(state, { note })).render(.2));
  assert.deepEqual(Array.from(worn.things[0].worn[0]), ['fray',4,75]);
  const clean = await level(s, 64);
  assert(await level(worn, 64) < .3 * clean);
  assert.equal(await level(worn, 65), await level(s, 65));
  assert.equal(await level(T.acts.mend(worn, { slot: 0 }), 64), clean);
});
