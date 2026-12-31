// The same offline path as the full audit, including a subtle repair,
// a good drum reference and an original with little effect on some tracks.
import assert from 'node:assert/strict';
import {check} from '../tools/lab_presets_check.mjs';

const names=['Small room','Stairwell answer','Stepped spectrum','Low end stays put','Bass fret control'];
const rows=await check(names);
assert.equal(rows.length,names.length);
for(const row of rows) {
  assert.deepEqual(row.flags,[],row.name);
  assert.equal(row.results.length,10);
  assert.equal(row.minDry,Math.min(...row.results.map(r=>r.dryDistance)));
  for(const set of ['river','plain']) {
    const scores=row.results.filter(r=>r.set===set);
    assert.deepEqual(scores.map(r=>r.source),['drums','bass','chord','voice','mix']);
    for(const r of scores) {
      assert.ok(Number.isFinite(r.lu) && Number.isFinite(r.peak) && r.peak<=0);
      assert.ok(Number.isFinite(r.dryDistance) && r.dryDistance>=0);
      assert.ok(r.tail<=-80 && r.cpuMs>0);
    }
    if(row.name==='Stairwell answer') {
      assert.equal(row.target,'drums');
      assert.equal(row.quiet,false);
      const d=scores[0]?.dryDistance;
      assert.ok(d && (set==='river'?d>.90 && d<.92:d>1.58 && d<1.61));
    }
    if(row.name==='Bass fret control') {
      assert.equal(row.target,'bass');
      assert(row.quiet && Number(scores[1]?.dryDistance)>.8);
      assert.deepEqual(row.bandHz,[1800,4000]);
      assert(row.cutDb?.length===2 && Math.min(...row.cutDb)>1);
    }
  }
}
assert(rows.some(r=>r.original && r.faint.length));
