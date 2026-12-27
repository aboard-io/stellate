// The clarinet and its jar of water (ui/table/things/clarinet, src/stellate88/table/Clarinet.h, Reed.cpp, Deeds.h).
//   node tests/table/clarinet.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, peak, note, near, level, instrument } from './harness.mjs';

standard('clarinet', { note: 55, silent: {}, air: true, edge: 12, near: 0.01 });
const horn = instrument('clarinet'), go = async (o, lies, n = 55) => { const b = (await start(horn(o, lies), { note: n })).render(1.4); return [note(b, 1), level(b)]; };

test('it is in tune, low and high', async () => { for (const n of [50, 55, 60, 65, 69, 74, 79]) near((await go({}, [], n))[0], n, 0.15, 'note ' + n); });
test('low notes drown first: the water does nothing to a note until it is over its open hole', async () => {
  const dry = await go({}, [], 50), wet = await go({ WATER: 12 }, [], 50), high = await go({}, [], 62), over = await go({ WATER: 12 }, [], 62);
  assert(wet[1] < dry[1] - 5, `${dry} ${wet}`); near(over[0], high[0], 0.02, 'the high one'); near(over[1], high[1], 0.2, 'and as loud');
  assert((await go({ WATER: 52, BREATH: 45 }, [], 50))[1] < dry[1] - 20, 'too deep for the breath');
});
test('with a part taken off no note is lower than what is left', async () => { const whole = await go({}), bell = await go({ PARTS: 1 }), half = await go({ PARTS: 2 }), low = await go({ PARTS: 1 }, [], 50); near(bell[0], whole[0], 0.1, 'no bell'); assert(low[0] > 52, 'its lowest: ' + low); assert(half[0] > 60, 'upper half: ' + half); });
test('a hole, marbles and a rag are heard', async () => {
  const whole = await go({}, [], 52), hole = await go({}, [['hole', 6, 60]], 52), few = await go({}, [['marble', 3, 40]], 52), rag = await go({}, [['rag', 8, 50]], 52);
  assert(hole[0] > whole[0] + 2, 'hole: ' + hole); assert(Math.abs(few[0] - whole[0]) > 0.3 || few[1] < whole[1] - 1, 'marbles: ' + few); assert(rag[1] < whole[1] - 6, 'rag: ' + rag);
});
test('a finger that hits it is heard, harder is louder', async () => { const hit = async how => { const e = await start(horn(), { note: null }); e.render(0.3); assert.equal(e.call('tabletopHand', 0, 0, 0, 'HIT', 0, 0.3, how), true); return peak(e.render(0.5)); }, a = await hit(0.3), b = await hit(1); assert(a > 0.002 && b > 2 * a, `${a} ${b}`); });
