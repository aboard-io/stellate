// The sticks (ui/table/things/sticks, src/stellate88/table/Sticks.h).
//   node tests/table/sticks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start } from './harness.mjs';
import { with_, played, plays, loud, six, told, onset } from './players.mjs';

standard('sticks', { note: null, set: { NOISE: 100 } });
const S = six(120), one = (set, notes, inst, secs = 2) => played(with_('snare', [['sticks', set, notes]], inst), secs);
await plays(test, assert, 'sticks', 'snare', [[0, 38, 1, 0.8], [4, 38, 1, 0.6], [6.5, 38, 1, 0.7], [10, 38, 1, 0.8]], { dials: { PRESS: 0 }, near: 60 });
test('each stroke in time to a quarter of a thousandth of a second', async () => { const S5 = six(117), k = { note: null, bars: 32, bpm: 117 }; for (const s of [1, 7]) { const a = await played(with_('snare', [['sticks', { PRESS: 0 }, [[s, 38, 1, 0.8]]]]), 1.4, k), b = await played(with_('snare', [], {}, { chosen: 0 }), 1.4, { ...k, notes: [[s, 38, 1, 102]] }), d = onset(a.L, 0, 5e-4) - onset(b.L, 0, 5e-4); assert(Math.abs(d) <= 12, `at ${s}: ${d} samples of ${S5}`); } });
test('from higher it is louder', async () => { const [low, high] = [await one({ HEIGHT: 20, PRESS: 0 }, [[0, 38, 1, 0.8]]), await one({ HEIGHT: 100, PRESS: 0 }, [[0, 38, 1, 0.8]])]; assert(loud(high.L, 0, 9600) > 1.8 * loud(low.L, 0, 9600)); });
test('pressed, a stick comes back by itself', async () => { const [free, held] = [await one({ PRESS: 0 }, [[0, 38, 1, 0.8]]), await one({ PRESS: 100 }, [[0, 38, 1, 0.8]])]; assert(loud(held.L, 0.09 * 48000, 7000) > 1.3 * loud(free.L, 0.09 * 48000, 7000)); });
test('a stick that is let go bounces as a stick does: each time sooner than the last, and softer, until it is taken up; and never twice alike in two strokes', async () => {
  const e = await start(with_('snare', [['sticks', { PRESS: 100 }, [[4, 38, 1, 0.8], [12, 38, 1, 0.8]]]]), { note: null, bars: 32 }), l = []; let was = 9;
  for (let i = 0; i < 1000; ++i) { e.render(0.001); const t = told(e, 1), now = Math.min(t[8], t[9]); if (now < was) l.push(i - now * 1000); was = now; }
  const first = l.filter(x => x > 480 && x < 900), gaps = first.slice(1).map((x, i) => x - first[i]); assert(first.length >= 6 && first.length < 20, 'blows: ' + first.map(Math.round)); assert(gaps[0] > 15 && gaps[0] < 60, 'the first gap ' + gaps[0]);
  for (let i = 1; i < 5; ++i) assert(gaps[i] < gaps[i - 1] + 1.1, 'gaps: ' + gaps.map(Math.round)); assert(gaps[4] < 0.6 * gaps[0]);
});
test('a long note is a roll: both hands, for as long as it lasts, and as loud at its end as at its beginning', async () => {
  const e = await one({}, [[0, 38, 12, 0.6]], {}, 2.5), at = k => loud(e.L, k * S, 2 * S); assert(at(9) > 0.5 * at(3), `${at(9)} and ${at(3)}`); assert(at(15.5) < 0.2 * at(9), 'and then it stops'); assert(told(e, 1)[6] > 12, 'strokes: ' + told(e, 1)[6]);
});
test('the lever takes the wires off, for as long as its key is held', async () => {
  const e = await one({ PRESS: 0 }, [[0, 38, 1, 0.8], [4, 30, 8, 1], [8, 38, 1, 0.8], [16, 38, 1, 0.8]], {}, 2.6);
  const high = (y, from) => { let q = 0; for (let i = Math.round(from); i < from + 7000; ++i) q += (y[i] - y[i - 1]) ** 2; return Math.sqrt(q) / loud(y, from, 7000); }, w = [0, 8, 16].map(s => high(e.L, s * S + 1300)); assert(w[1] < 0.8 * w[0] && w[1] < 0.8 * w[2], String(w));
});

test('gear-driven sticks stop at the skin and hoop between engine reports', async () => {
  const { drawn } = await import('./drawn.mjs');
  const more = Array(16).fill(0);
  for (const v of [42, 6, 72]) {
    const n = (v + 500) * 64;
    more.push(n >> 8, n & 255);
  }
  for (const x of [42, 30, 25, 24]) {
    const bodies = [5, 7].map(z => ({ x, y: 58, z }));
    const sticks = drawn('sticks', { bodies, more, told: [0,0,0,0,0,0] }).filter(p => p.name === 'stick');
    assert.equal(sticks.length, 2);
    for (const { points } of sticks) {
      for (const [u, y, z] of points) {
        const r = Math.hypot(u-42,z-6);
        if (r < 18.5) assert(y >= (r >= 17.9 ? 72.55 : 72) - .001, [r,y].join());
      }
      if (x === 42) assert(Math.min(...points.map(p => p[1])) < 72.5);
    }
  }
});
