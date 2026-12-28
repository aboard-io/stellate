// The foot (ui/table/things/foot, src/stellate88/table/Foot.h).
//   node tests/table/foot.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard } from './harness.mjs';
import { with_, played, plays, loud, six, told, onset } from './players.mjs';

standard('foot', { note: null, set: { NOISE: 100 } });
const S = six(120), HOW = set => [['foot', set, [[0, 36, 3, 0.8], [8, 36, 3, 0.8]]]];
await plays(test, assert, 'foot', 'kick', [[1, 36, 2, 0.8], [4, 36, 2, 0.6], [6.5, 36, 1, 0.7], [10, 36, 2, 0.8]], { near: 24 });
test('on the first beat of all, when it has had no time to swing, it is a few thousandths of a second late and no more', async () => {
  const at = async (l, more) => onset((await played(with_('kick', l, {}, more), 0.3, { note: null, bars: 32, notes: more ? [[0, 36, 1, 102]] : undefined })).L, 0, 2e-4), late = await at([['foot', {}, [[0, 36, 1, 0.8]]]]) - await at([], { chosen: 0 }); assert(late >= 0 && late < 240, late + ' samples');
});
test('buried, the skin has no tail; let off it, the drum rings', async () => {
  const [off, on] = await Promise.all([0, 100].map(BURY => played(with_('kick', HOW({ BURY }), { PILLOW: 0 }), 2)));
  const tail = e => loud(e.L, 9600, 9600) / loud(e.L, 0, 4800); assert(tail(on) < tail(off) * 0.6, `${tail(on)} and ${tail(off)}`);
});
test('a second stroke that comes before the spring has the beater back is softer, and with a tight spring less so', async () => {
  const two = async SPRING => { const e = await played(with_('kick', [['foot', { SPRING }, [[0, 36, 0.5, 0.8], [0.6, 36, 0.5, 0.8]]]], { PILLOW: 100 }), 0.4), a = loud(e.L, 1300, 2400), b = loud(e.L, 1300 + 0.6 * S, 2400); return b / a; };
  const [slack, tight] = [await two(0), await two(100)]; assert(slack < tight * 0.85, `${slack} and ${tight}`);
});
test('worn out, it tears the skin, and it does nothing where nothing stands', async () => {
  const many = Array.from({ length: 32 }, (_, i) => [i / 2, 36, 0.4, 0.9]), at = async (set, x) => { const e = await played(with_('kick', [['foot', set, many, x]], {}, { length: 16 }), 9); return e; };
  const [whole, torn] = [await at({}), await at({ WORN: 100 })]; assert.notDeepEqual(told(whole, 0), told(torn, 0));
  const air = await at({}, [200, 200, 0]); assert.equal(told(air, 1)[5], -1); assert(loud(air.L, 0, 9 * 48000) < 1e-4);
});
