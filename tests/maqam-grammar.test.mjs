import assert from 'node:assert/strict';
import { maqam } from 'stellate88/composition-kit';
import { readFileSync } from 'node:fs';

const d = maqam('Bayati', 62);
assert.equal(d.pitch(1), 63.5);
assert.equal(d.key(1), 64);
assert.equal(d.tuning.scale[1], 150);
assert.equal(d.scale, '0 2 3 5 7 8 10');
assert.equal(d.key(-1), 60);
assert.equal(d.pitch(8), 75.5);
assert.deepEqual(d.path('open'), [0,1,2,3]);
assert.deepEqual(d.path('resolve'), [3,2,1,0]);
assert.deepEqual(d.path('resolve', 5), [5,4,3,2,1,0]);
assert.deepEqual(d.path('resolve', -2), [-2,-1,0]);
assert.equal(maqam('scale/arab/hijaz', 62).tuning, null);
assert.equal(maqam('Rast',60).pitch(2),63.5);
assert.equal(maqam('Rast',60).pivot,4);
assert.throws(()=>d.pitch(.5));
assert.throws(()=>d.key(200));
assert.throws(()=>d.path('intro'),{code:'UNKNOWN_VALUE'});
assert.throws(()=>maqam('major',60),{code:'UNKNOWN_VALUE'});
assert.throws(()=>maqam('bayati',128),{code:'OUT_OF_RANGE'});

d.path('open').pop();
d.tuning.scale[1] = 200;
assert.equal(d.path('open').length,4);
assert.equal(maqam('bayati',62).tuning.scale[1],150);
const catalog = JSON.parse(readFileSync(new URL('../ui/spl/theory/index.json', import.meta.url)));
const modes = catalog.filter(x=>x.id.startsWith('scale/arab/'));
assert.ok(modes.length >= 10);
for (const record of modes) {
  const m = maqam(record.id, 60);
  assert.deepEqual(m.rests, record.rests.map(i=>i-1));
  assert.equal(m.pivot, record.king-1);
  for (const [i,cents] of record.steps.entries()) {
    assert.equal(m.pitch(i),60+cents/100);
    const key = m.key(i)-60;
    assert.equal(key && m.tuning ? m.tuning.scale[key-1] : key*100, cents);
  }
  for (const [phase,start,end] of [['open',0,m.pivot],['explore',m.pivot,m.pivot],['resolve',m.pivot,0]]) {
    const path=m.path(phase);
    assert.equal(path[0],start);
    assert.equal(path.at(-1),end);
    assert.ok(path.length>1);
  }
}
