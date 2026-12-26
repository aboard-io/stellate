// The tremolo wheel (ui/table/things/quills, src/stellate88/table/Quills.h).
//   node tests/table/quills.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, table, rms, engine, T } from './harness.mjs';

standard('quills', { note: null, silent: { DOWN: 0 } });

const v = (id, x) => T.asked(T.dial(T.kind('quills'), id), x), set = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, v(k, x)]));
const hits = async o => { const e = await engine(), s = table([['quills', 0, 0, set(o)]], [], { bars: 4 }), h = e.call('tabletopHits', T.spec(s, { bpm: 120 }), 0, 0, 64, 120, -1), out = []; for (let i = 0; i < h.length; i += 3) out.push([h[i], h[i + 1], h[i + 2]]); return out; }; // (eight seconds)
test('each quill plucks each pair once in a turn, and no two alike', async () => {
  const h = await hits({ SPEED: 1, QUILLS: 5, DOWN: 90 }); assert(h.length >= 76 && h.length <= 82, 'eight turns, five quills, two pairs: ' + h.length); assert.equal(new Set(h.map(q => q[1])).size, 2); assert(new Set(h.slice(0, 20).map(q => q[2].toFixed(3))).size > 15);
});
test('let down a little, only the long quills reach', async () => { const few = (await hits({ SPEED: 1, QUILLS: 12, DOWN: 12 })).length, all = (await hits({ SPEED: 1, QUILLS: 12, DOWN: 90 })).length; assert(few > 0 && few < 0.7 * all, few + ' of ' + all); });
test('farther down is louder', async () => { const loud = async DOWN => rms((await start(table([['quills', 0, 0, set({ DOWN })]]))).render(3)); assert(await loud(90) > 1.6 * await loud(35)); });
test('with the keys on it is silent until one is held', async () => { const s = table([['quills', 0, 0, set({ KEYS: 1 })]], [], { from: 'KEYS' }); assert(rms((await start(s)).render(1)) < 1e-6); assert(rms((await start(s, { notes: [[0, 67, 4]] })).render(1)) > 1e-3); });
