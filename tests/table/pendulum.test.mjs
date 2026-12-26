// The pendulum (ui/table/things/pendulum, src/stellate88/table/Pendulum.h).
//   node tests/table/pendulum.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, table, change, peak, rms, engine, T, SR } from './harness.mjs';

standard('pendulum', { note: null, silent: { SWING: 0 } });

const K = T.kind('pendulum'), v = (id, x) => T.asked(T.dial(K, id), x), set = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, v(k, x)]));
const hits = async (s, to = 32, slot = 0, bpm = 120) => { const e = await engine(), l = e.call('tabletopHits', T.spec(s, { bpm }), slot, 0, to, bpm, -1), out = []; for (let i = 0; i < l.length; i += 3) out.push([l[i], l[i + 1], l[i + 2]]); return out.filter(q => q[0] < to - 0.01); };
test('it strikes one side and then the other, so many steps apart', async () => {
  const l = await hits(table([['pendulum', 0, 0, set({ KEEPS: 4, STRIKES: 6, OTHER: 8 })]])); assert.equal(l.length, 8); l.forEach((q, i) => assert(Math.abs(q[0] - i * 4) < 0.02)); assert.equal(l[0][1], l[2][1]); assert.notEqual(l[0][1], l[1][1]);
});
test('free, it takes the time its length gives it, whatever the tempo', async () => {
  const l = await hits(table([['pendulum', 0, 0, set({ KEEPS: 0, LENGTH: 1, SWING: 30 })]], [], { bars: 8 }), 64), secs = (l.at(-1)[0] - l[0][0]) / (l.length - 1) / 8; assert(Math.abs(secs - 0.5) < 0.02, String(secs));
});
test('two free ones on one table come to strike together, and far less when they do not heed', async () => {
  const off = async PULLED => { const s = table([['pendulum', 0, 0, set({ KEEPS: 0, LENGTH: 1, LATE: 0, PULLED })], ['pendulum', 0, 30, set({ KEEPS: 0, LENGTH: 1.01, LATE: 35, PULLED })]], [], { bars: 32 }), [a, b] = [await hits(s, 256, 0), await hits(s, 256, 1)], late = b.slice(-8).map(q => Math.min(...a.map(p => Math.abs(p[0] - q[0])))); return late.reduce((x, y) => x + y, 0) / late.length; };
  const near = await off(100), far = await off(0); assert(near < 0.3, 'together: ' + near); assert(far > near * 2, 'apart: ' + far);
});
test('nothing on either side, nothing to hear; hanging still, nothing', async () => { assert.equal(peak((await start(table([['pendulum', 0, 0, set({ STRIKES: 13, OTHER: 13 })]]))).render(2)), 0); assert.equal(peak((await start(table([['pendulum', 0, 0, set({ SWING: 0 })]]))).render(2)), 0); });
void [change, rms, SR];
