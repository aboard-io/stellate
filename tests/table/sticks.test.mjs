// The sticks (ui/table/things/sticks, src/stellate88/table/Sticks.h).
//   node tests/table/sticks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard } from './harness.mjs';
import { with_, played, plays, loud, six, told } from './players.mjs';

standard('sticks', { note: null, set: { NOISE: 100 } });
const S = six(120), one = (set, notes, inst, secs = 2) => played(with_('snare', [['sticks', set, notes]], inst), secs);
await plays(test, assert, 'sticks', 'snare', [[0, 38, 1, 0.8], [4, 38, 1, 0.6], [6.5, 38, 1, 0.7], [10, 38, 1, 0.8]], { dials: { PRESS: 0 }, near: 60 });
test('from higher it is louder', async () => { const [low, high] = [await one({ HEIGHT: 20, PRESS: 0 }, [[0, 38, 1, 0.8]]), await one({ HEIGHT: 100, PRESS: 0 }, [[0, 38, 1, 0.8]])]; assert(loud(high.L, 0, 9600) > 1.8 * loud(low.L, 0, 9600)); });
test('pressed, a stick comes back by itself', async () => { const [free, held] = [await one({ PRESS: 0 }, [[0, 38, 1, 0.8]]), await one({ PRESS: 100 }, [[0, 38, 1, 0.8]])]; assert(loud(held.L, 0.09 * 48000, 7000) > 1.3 * loud(free.L, 0.09 * 48000, 7000)); });
test('a long note is a roll: both hands, for as long as it lasts, and as loud at its end as at its beginning', async () => {
  const e = await one({}, [[0, 38, 12, 0.6]], {}, 2.5), at = k => loud(e.L, k * S, 2 * S); assert(at(9) > 0.5 * at(3), `${at(9)} and ${at(3)}`); assert(at(15.5) < 0.2 * at(9), 'and then it stops'); assert(told(e, 1)[6] > 12, 'strokes: ' + told(e, 1)[6]);
});
test('the lever takes the wires off, for as long as its key is held', async () => {
  const e = await one({ PRESS: 0 }, [[0, 38, 1, 0.8], [4, 30, 8, 1], [8, 38, 1, 0.8], [16, 38, 1, 0.8]], {}, 2.6);
  const high = (y, from) => { let q = 0; for (let i = Math.round(from); i < from + 7000; ++i) q += (y[i] - y[i - 1]) ** 2; return Math.sqrt(q) / loud(y, from, 7000); }, w = [0, 8, 16].map(s => high(e.L, s * S + 1300)); assert(w[1] < 0.8 * w[0] && w[1] < 0.8 * w[2], String(w));
});
