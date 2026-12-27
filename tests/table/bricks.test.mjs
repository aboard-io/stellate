// What the song itself throws, and the microphones it carries about (docs/ROOM.md); and the start that has both, "Air, with bricks".
//   node tests/table/bricks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { T, start, change, table, rms, db, same } from './harness.mjs';

const told = (e, k = 0) => e.status().tabletop.things[k].slice(3), flying = e => e.status().tabletop.bodies.filter(q => q[1] === -1);
const kick = (flings, walk) => T.state({ ...table([['cello', 0, 0], ['out', 190, 0]]), flings, walk, bars: 4 }); // (a bar is 2 seconds)
const BRICK = [8, 0, 10, 60, 30, 0, -1200, 0, 0, 0, 0];
test('a brick comes when the song says, breaks what it hits, and the next round begins whole', async () => {
  const e = await start(kick([BRICK]), { note: null, bars: 8 }); e.render(0.95); assert.equal(flying(e).length, 0); assert.equal(told(e)[12], 0);
  e.render(0.5); assert.equal(flying(e).length, 1); e.render(1); assert(told(e)[12] > 0, 'the box is open'); e.render(5.8); assert.equal(told(e)[12], 0, 'whole again'); e.render(1.5); assert(told(e)[12] > 0, 'and again');
});
test('begun in the middle it is as if it had been played from the start', async () => {
  const s = kick([BRICK]), long = await start(s, { note: null }); long.render(5); const there = await start(s, { note: null, from: 2 }); there.render(1);
  assert.equal(told(there)[12], told(long)[12]); assert.equal(there.status().tabletop.bodies.length, long.status().tabletop.bodies.length);
});
test('a microphone goes where it is carried, and one put somewhere by hand stays there', async () => {
  const walk = [[[0, -30, 60, 60], [16, -30, 60, 60], [32, -700, 700, 60]], [[0, 30, 60, 60], [16, 30, 60, 60], [32, 700, 700, 60]]], s = T.state({ ...table([['cello', 0, 0]], [], { from: 'KEYS', chosen: 0 }), walk, bars: 4 });
  const e = await start(s, { note: 50 }); e.render(1); const near = e.render(1); e.render(3); const far = e.render(1); assert(db(rms(near)) - db(rms(far)) > 9, `${db(rms(near))} and ${db(rms(far))}`);
  assert.deepEqual([...T.carried(s, 0, 24)].map(Math.round), [-365, 380, 60]); assert.deepEqual([...T.carried(s, 0, 64)], [-30, 60, 60]);
  const put = T.acts.mic(s, { k: 0, x: -50, y: 80 }); assert.equal(put.walk[0].length, 0); assert.equal(put.walk[1].length, 3);
});
test('"Air, with bricks": by the last chord no leg stands, and hardly a board is left', async () => {
  const p = T.START.find(q => q.id === 'bricks'), e = await start(T.state(p), { note: null, bars: 32, bpm: p.brings.bpm, from: 19 }); e.render(1);
  assert.equal(told(e)[2], 7, 'three legs'); let n = 0; for (let v = told(e, 1)[12] | 0; v; v &= v - 1) ++n; assert(n >= 17, n + ' boards of the cello');
});
