// The same offline path as the full audit, including a subtle repair,
// a good drum reference and an original with little effect on some tracks.
import assert from 'node:assert/strict';
import {check} from '../tools/lab_presets_check.mjs';

const names=['Small room','Stairwell answer','Stepped spectrum','Low end stays put','Bass fret control'];
const rows=await check(names);
assert.equal(rows.length,names.length);
for(const row of rows) {
  // Restoring the two shipped sounds also restores their measured faults.
  // Require the audit to report them and bound each at the original level.
  const residue=row.name==='Stepped spectrum', overshoot=row.name==='Low end stays put';
  assert.deepEqual(row.flags,residue?['tail']:overshoot?['peak']:[],row.name);
  if(residue) assert(Math.abs(Math.max(...row.results.map(r=>r.tail))+41.54)<.01);
  if(overshoot) assert(Math.abs(Math.max(...row.results.map(r=>r.peak))-.404)<.01);
  assert.equal(row.results.length,10);
  assert.equal(row.minDry,Math.min(...row.results.map(r=>r.dryDistance)));
  for(const set of ['river','plain']) {
    const scores=row.results.filter(r=>r.set===set);
    assert.deepEqual(scores.map(r=>r.source),['drums','bass','chord','voice','mix']);
    for(const r of scores) {
      assert.ok(Number.isFinite(r.lu) && Number.isFinite(r.peak) && r.peak<=(overshoot?.41:0));
      assert.ok(Number.isFinite(r.dryDistance) && r.dryDistance>=0);
      assert.ok(r.tail<=(residue?-41.53:-80) && r.cpuMs>0);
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
