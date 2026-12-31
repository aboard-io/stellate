import assert from 'node:assert/strict';
import { maqam, modulate } from 'stellate88/composition-kit';
import { readFileSync } from 'node:fs';

const d = maqam('Bayati', 62);
assert.equal(d.pitch(1), 63.5);
assert.equal(d.key(1), 64);
assert.equal(d.tuning?.scale[1], 150);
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
assert.throws(()=>Reflect.apply(d.path,d,['intro']),{code:'UNKNOWN_VALUE'});
assert.throws(()=>maqam('major',60),{code:'UNKNOWN_VALUE'});
assert.throws(()=>maqam('bayati',128),{code:'OUT_OF_RANGE'});

d.path('open').pop();
if (d.tuning) d.tuning.scale[1] = 200;
assert.equal(d.path('open').length,4);
assert.equal(maqam('bayati',62).tuning?.scale[1],150);
/** @type {{ id: string, rests: number[], king: number, steps: number[] }[]} */
const catalog = JSON.parse(readFileSync(new URL('../ui/spl/theory/index.json', import.meta.url), 'utf8'));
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
  /** @type {['open' | 'explore' | 'resolve', number, number][]} */
  const legs = [['open',0,m.pivot],['explore',m.pivot,m.pivot],['resolve',m.pivot,0]];
  for (const [phase,start,end] of legs) {
    const path=m.path(phase);
    assert.equal(path[0],start);
    assert.equal(path.at(-1),end);
    assert.ok(path.length>1);
  }
}

const folk = maqam('bayati',62,'levant-folk');
assert.equal(folk.pitch(5),69.8);
assert.equal(maqam('rast',60,'egypt',.5).pitch(2),63.44);
assert.equal(maqam('rast',60,'syria').pitch(2),63.62);
assert.throws(()=>maqam('hijaz',62,'syria'));
assert.throws(()=>maqam('bayati',62,'levant-folk',2));
const shuri = maqam('bayati-shuri',62);
assert.deepEqual(shuri.path('explore').map(shuri.pitch),[67,68,71,72,71,68,67]);
const route = modulate(folk,shuri,67);
assert.equal(route.key,2);
assert.equal(route.scale,'0 2 3 5 6 7 8 9 10');
assert.equal(route.tuning?.scale[7],780);
assert.deepEqual(modulate(folk,maqam('hijaz',67),67).tuning?.scale,route.tuning?.scale);
assert.throws(()=>modulate(folk,shuri,69));
assert.throws(()=>modulate(folk,d,67));
