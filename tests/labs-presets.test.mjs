// The same offline path as the full audit, on four fixed recipes.
import assert from 'node:assert/strict';
import {check} from '../tools/lab_presets_check.mjs';

const names=['Small room','Stairwell answer','Stepped spectrum','Low end stays put'];
const rows=await check(names);
assert.equal(rows.length,names.length);
for(const row of rows) {
  assert.deepEqual(row.flags,[],row.name);
  assert.deepEqual(row.results.map(r=>r.source),['drums','bass','chord','voice','mix']);
  for(const r of row.results) {
    assert.ok(Number.isFinite(r.lu) && Number.isFinite(r.peak) && r.peak<=0);
    assert.ok(r.tail<=-80 && r.cpuMs>0);
  }
}

