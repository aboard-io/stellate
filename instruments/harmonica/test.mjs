import test from 'node:test';
import assert from 'node:assert/strict';
import { geometry } from '../../tests/instruments/clearance.mjs';

test('all twenty reeds bend inside the cover lips', () => {
  const {pose}=geometry('harmonica');
  for (const force of [0,.5,1]) {
    const meshes=pose({more:Array(20).fill(force)});
    const lips=meshes.filter(m=>m.q.of==='nickelSilver' && m.q.size?.[2]<.1);
    const tongues=meshes.filter(m=>m.q.motion?.roll);
    assert.equal(lips.length,2);
    assert.equal(tongues.length,20);
    for (const reed of tongues) for (const lip of lips) assert(reed.hi[2]+.08<lip.lo[2]);
  }
});
