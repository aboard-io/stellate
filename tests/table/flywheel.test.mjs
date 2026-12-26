// The flywheel (ui/table/things/flywheel, src/stellate88/table/Flywheel.h).
//   node tests/table/flywheel.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, table, change, peak, rms, engine, T, SR } from './harness.mjs';

standard('flywheel', { note: null, silent: {} });

const K = T.kind('flywheel'), v = (id, x) => T.asked(T.dial(K, id), x), set = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, v(k, x)]));
const told = async (moves, secs, o = {}, song = {}) => { // (moves: [[seconds, cord 0..100]])
  const s = table([['flywheel', 0, 0, set(o)]], [], { bars: 32 }), e = await start(s, { bars: 32, ...song }), out = []; let at = 0;
  for (const [t, hand] of [...moves, [secs, 0]]) { while (at < t - 1e-6) { e.render(0.05); at += 0.05; out.push(e.status().tabletop.things[0]); } change(e, T.acts.set(s, { slot: 0, key: 'HAND', value: hand })); }
  return out; // [loud, wind x, wind y, where, pace, cord, in]
};
const PULL = [[0.5, 100], [1.2, 0], [1.6, 100], [2.2, 0]];
test('it stands until it is pulled, runs on, and runs down', async () => {
  const l = await told(PULL, 14, { BEAT: 0, WEIGHT: 3 }); assert.equal(l[5][4], 0); const best = Math.max(...l.map(q => q[4])); assert(best > 4, 'pulled it goes: ' + best);
  assert(l[60][4] > best * 0.4, 'it runs on'); assert(l.at(-1)[4] < l[60][4] * 0.6, 'and down'); assert(l.every((q, i) => !i || q[3] >= l[i - 1][3] - 1e-3), 'and never back');
});
test('a heavy one runs for longer', async () => { const left = async WEIGHT => { const l = await told(PULL, 10, { BEAT: 0, WEIGHT }); return l.at(-1)[4] / Math.max(...l.map(q => q[4])); }; assert(await left(30) > 2 * await left(1.5)); });
test('near the speed of the song it falls in with it and stays', async () => {
  const l = await told([], 12, { SPEED: 112, BEAT: 1 }, { bpm: 120 }), off = l.slice(-40).map(q => { const d = q[3] - 0; return d - Math.round(d); }); assert(Math.abs(l.at(-1)[4] - 8) < 0.1, 'eight steps a second: ' + l.at(-1)[4]); assert(l.at(-1)[6] === 1); void off;
  const free = await told([], 12, { SPEED: 112, BEAT: 0 }, { bpm: 120 }); assert(Math.abs(free.at(-1)[4] - 112 / 15) < 0.05);
});
test('the brake stops it', async () => { const l = await told([], 3, { SPEED: 100, BRAKE: 1 }); assert(l.at(-1)[4] < 0.7); });
void [peak, rms, engine, SR];
