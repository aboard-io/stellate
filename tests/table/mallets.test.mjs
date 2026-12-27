// The row of mallets (ui/table/things/mallets, src/stellate88/table/Mallets.h).
//   node tests/table/mallets.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, peak } from './harness.mjs';
import { beside, worn } from './machines.mjs';

standard('mallets', { note: null, set: { NOISE: 100 } });
const K = 'mallets';
test('its mallets find the piano\'s own strings, and wear them out', async () => {
  const s = beside(K, { OCTAVE: 3, HEADS: 4, FORCE: 700 }, [[0, 6], [2, 31], [4, 56], [6, 81], [8, 6], [10, 56]]), e = await start(s, { note: null }); let l = []; const b = e.render(1); for (let i = 0; i < 20; ++i) e.render(1); l = worn(e);
  assert(peak(b) > 0.02 && peak(b) < 3.9, 'peak ' + peak(b)); const keys = new Set(l.filter(q => q[0] !== 'crack').map(q => q[1])); assert(keys.size >= 3, JSON.stringify(l));
  const scale = [0, 2, 4, 5, 7, 9, 11]; void scale; assert([...keys].every(k => k >= 36 && k <= 84));
});
test('felt, softly, does next to no harm', async () => { const go = async o => { const e = await start(beside(K, { OCTAVE: 3, ...o }, [[0, 6], [4, 6], [8, 6]]), { note: null }); for (let i = 0; i < 20; ++i) e.render(1); return worn(e).reduce((n, q) => n + Math.abs(q[2]), 0); }; const soft = await go({ HEADS: 0, FORCE: 90 }), hard = await go({ HEADS: 4, FORCE: 700 }); assert(hard > 5 * soft + 5, `${soft} ${hard}`); });
