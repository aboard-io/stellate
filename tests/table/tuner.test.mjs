// The tuning machine (ui/table/things/tuner, src/stellate88/table/Tuner.h).
//   node tests/table/tuner.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, peak } from './harness.mjs';
import { beside, worn } from './machines.mjs';

standard('tuner', { note: null, set: { NOISE: 100 } });
const K = 'tuner';
test('it turns pins up until strings go', async () => {
  const s = beside(K, { EVERY: 0, TWIST: 1, EACH: 3 }), e = await start(s, { note: null }); e.render(1.5); const l = worn(e).filter(q => q[0].startsWith('tune')); assert(l.length && l.every(q => q[2] > 0), JSON.stringify(worn(e)));
  const down = await start(beside(K, { EVERY: 0, TWIST: -1, EACH: 3 }), { note: null }); down.render(1.5); assert(worn(down).filter(q => q[0].startsWith('tune')).every(q => q[2] < 0));
  const far = await start(beside(K, { EVERY: 0, TWIST: 3, EACH: 6 }), { note: null }); let most = 0; for (let i = 0; i < 10; ++i) most = Math.max(most, peak(far.render(1))); assert(worn(far).some(q => q[0] === 'string'), 'one snaps'); assert(most < 3.9);
});
