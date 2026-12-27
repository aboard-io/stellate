// The boot (ui/table/things/boot, src/stellate88/table/Boot.h).
//   node tests/table/boot.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, peak } from './harness.mjs';
import { beside, worn } from './machines.mjs';

standard('boot', { note: null, set: { NOISE: 100 } });
const K = 'boot';
test('it kicks a leg until it goes', async () => {
  // (the leg at the piano's front, on its treble side)
  const e = await start(beside(K, { EVERY: 0, FORCE: 1200 }), { note: null, bars: 32 });
  let l = [], most = 0; for (let i = 0; i < 40 && !l.some(q => q[0] === 'leg' && q[2] >= 100); ++i) { most = Math.max(most, peak(e.render(1))); l = worn(e); } assert(l.some(q => q[0] === 'leg'), JSON.stringify(l)); assert(l.some(q => q[0] === 'leg' && q[2] >= 100), 'it goes: ' + JSON.stringify(l)); assert(most < 3.9, String(most));
  for (let i = 0; i < 3; ++i) most = Math.max(most, peak(e.render(1))); assert(Math.abs(e.status().tabletop.things[0][3 + 3]) > 0.5, 'and the piano leans'); assert(most < 3.9, String(most));
});
