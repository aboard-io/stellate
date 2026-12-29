import test from 'node:test';
import assert from 'node:assert/strict';
import { geometry, gap, crosses } from '../../tests/instruments/clearance.mjs';

const {s,pose}=geometry('ocarina');

test('A4 through F6 have distinct fingerings and fold by octaves', () => {
  const pads=n=>s.frame(n,1).slice(1);
  assert.deepEqual(pads(69),Array(12).fill(1));
  assert.deepEqual(pads(72),[1,1,1,1,1,1,1,1,1,1,0,0]);
  assert.deepEqual(pads(89),Array(12).fill(0));
  assert.equal(new Set(Array.from({length:21},(_,i)=>pads(69+i).join(''))).size,21);
  for (let n=0;n<128;n++) {
    if (n<69) assert.deepEqual(pads(n),pads(n+12));
    if (n>89) assert.deepEqual(pads(n),pads(n-12));
  }
});

test('each spring and pad clears the other eleven mechanisms', () => {
  for (const force of [0,.5,1]) {
    const ms=pose({more:Array(13).fill(force)}).filter(m=>!m.q.holder && m.q.rod);
    assert.equal(new Set(ms.map(m=>m.q.piece)).size,12);
    for (const a of ms) for (const b of ms) if (a.q.piece<b.q.piece) {
      assert(!crosses(a,b));
      assert(gap(a,b,.1)>.05);
    }
  }
});
