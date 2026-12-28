// The tuning machine (ui/table/things/tuner, src/stellate88/table/Tuner.h).
//   node tests/table/tuner.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, peak } from './harness.mjs';
import { beside, worn } from './machines.mjs';

standard('tuner', { note: null, set: { NOISE: 100 }, edge: 9 }); // (its strokes click, and the first of the second in which nothing is moved is a soft one)
const K = 'tuner';
test('it turns pins up until strings go', async () => {
  const s = beside(K, { EVERY: 0, TWIST: 1, EACH: 3 }), e = await start(s, { note: null }); e.render(1.5); const l = worn(e).filter(q => q[0].startsWith('tune')); assert(l.length && l.every(q => q[2] > 0), JSON.stringify(worn(e)));
  const down = await start(beside(K, { EVERY: 0, TWIST: -1, EACH: 3 }), { note: null }); down.render(1.5); assert(worn(down).filter(q => q[0].startsWith('tune')).every(q => q[2] < 0));
  const far = await start(beside(K, { EVERY: 0, TWIST: 3, EACH: 6 }), { note: null }); let most = 0; for (let i = 0; i < 10; ++i) most = Math.max(most, peak(far.render(1))); assert(worn(far).some(q => q[0] === 'string'), 'one snaps'); assert(most < 3.9);
});
test('its finger puts the string\u2019s key down before the wrench turns, without a hammer, and the string rings', async () => {
  // (a stroke every four beats, two seconds; and the first one, at the song's own start, finds no time for it)
  const e = await start(beside(K, { EVERY: 3, TWIST: 1, EACH: 6 }), { note: null }), more = () => e.status().tabletop.more; e.render(1); const blows = more().slice(104, 115); let first = null, struck = null;
  for (let t = 0; t < 150 && struck === null; ++t) { e.render(0.01); const m = more().slice(1, 89), k = m.findIndex(b => b & 64); if (k >= 0 && first === null) first = { t, k }; if (m.some(b => (b & 63) > 3)) struck = t; }
  assert(first && struck !== null && struck - first.t > 20 && struck - first.t < 45, JSON.stringify({ first, struck })); assert(more()[1 + first.k] & 128, 'its damper is up'); assert.deepEqual(more().slice(104, 115), blows, 'no hammer rose'); e.render(0.8); assert((more()[1 + first.k] & 63) > 3, 'and it rings on');
});
test('its finger finds the key of a piano that has lost a leg', async () => {
  const under = async lost => { const s = beside(K, { EVERY: 3, TWIST: 1, EACH: 6 }), e = await start({ ...s, things: s.things.map(q => (q.kind === 'piano' ? { ...q, worn: lost } : q)) }, { note: null }); e.render(2.2); return (e.status().tabletop.things.find(q => q[14] >> 16)?.[14] ?? 0) >> 16; };
  const whole = await under([]); assert(whole > 5 && whole < 30, 'a finger: ' + whole);
  // (behind, the pins go down further than the keys)
  for (const [leg, less] of [[0, 0], [1, 0], [2, 6]]) { const now = await under([['leg', leg, 100]]); assert(Math.abs(now - whole + less) <= 1.5, `leg ${leg}: ${now} cm under the pins, and ${whole} when it stands`); }
});
