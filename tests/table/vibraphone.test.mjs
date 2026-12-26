// The vibraphone and its vanes (ui/table/things/vibraphone, src/stellate88/table/Vibraphone.h).
//   node tests/table/vibraphone.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, table, rms, engine, T, SR } from './harness.mjs';

standard('vibraphone', { note: null, silent: {} });

const v = (id, x) => T.asked(T.dial(T.kind('vibraphone'), id), x), set = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, v(k, x)]));
/** how far its loudness goes up and down in the two seconds after a stroke, against a straight line down */
const shakes = async o => { const b = (await start(table([['vibraphone', 0, 0, set({ RING: 90, ...o })]], [], { from: 'KEYS', bars: 8 }), { notes: [[0, 60, 3]] })).render(3), l = Array.from({ length: 80 }, (_, i) => Math.log(rms(b, Math.round((0.6 + i * 0.025) * SR), Math.round((0.65 + i * 0.025) * SR)))); return Math.sqrt(l.reduce((a, x, i) => a + (x - (l[0] + (l[79] - l[0]) * i / 79)) ** 2, 0) / 80); };
test('the vanes swell what rings, and held open they leave it alone', async () => { const on = await shakes({ MOTOR: 2 }), off = await shakes({ MOTOR: 0 }); assert(on > 0.12 && on > 3 * off, `${on.toFixed(3)} and ${off.toFixed(3)}`); });
test('the shaft turned by hand shuts the tubes', async () => { const loud = async SHAFT => rms((await start(table([['vibraphone', 0, 0, set({ MOTOR: 0, SHAFT })]], [], { from: 'KEYS' }), { notes: [[0, 60, 3]] })).render(2)); assert(await loud(25) < 0.6 * await loud(0)); });
test('a belt lets the mallets fall as often as it says', async () => {
  const n = async STROKES => { const e = await engine(), s = table([['mainspring', 0, 0, { TICK: 0 }], ['vibraphone', 60, 0, set({ BARREL: 1, STROKES })]], [[0, 0, 1, 0, 100, 1]], { bars: 8 }); return e.call('tabletopHits', T.spec(s, { bpm: 120 }), 1, 0, 128, 120, -1).length / 3; };
  const one = await n(1), four = await n(4); assert(one >= 11 && one <= 14, 'twelve turns: ' + one); assert(four >= 48 && four <= 53, 'four to a turn: ' + four);
});
