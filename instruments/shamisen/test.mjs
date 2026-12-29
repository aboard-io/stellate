import test from 'node:test';
import assert from 'node:assert/strict';
import { geometry, gap, crosses } from '../../tests/instruments/clearance.mjs';

test('the rim guides the pick all the way to each string', () => {
  const {s,pose}=geometry('shamisen');
  const foot=s.draw.find(q=>q.holder && q.rings);
  assert(Math.max(...foot.rings.map(([r])=>r))<25);
  for (const {note,channel} of s.voices) for (const force of [0,.5,1]) {
    const ms=pose({told:[note,force]});
    const grip=ms.find(m=>m.q.motion && m.q.of==='rosewood');
    const guide=ms.filter(m=>m.q.of==='brass');
    assert.equal(guide.length,4);
    for (const side of guide) {
      assert(!crosses(side,grip));
      assert(gap(side,grip,.1)<.001);
    }
    const blade=ms.filter(m=>m.q.arch && m.q.motion);
    const wire=ms.find(m=>m.q.motion?.channel===channel);
    if (force===1) assert(blade.some(m=>gap(m,wire,.1)<.002));
  }
});
