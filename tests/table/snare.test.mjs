// The snare drum and what is laid on its skin (ui/table/things/snare, src/stellate88/table/Snare.h).
//   node tests/table/snare.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, peak, rms, db, SR, instrument } from './harness.mjs';

standard('snare', { note: 38, silent: {}, air: true, edge: 12 });
const snare = instrument('snare'), play = async (o, lies, n = 38, notes = [[0, n, 4]], secs = 0.6) => (await start(snare(o, lies), { notes })).render(secs), at = (b, from, to) => db(rms(b, from * SR, to * SR));
const top = (o, lo = 60, hi = 900) => { let best = 0, hz = 0; const z = Math.floor(0.12 * SR); for (let f = lo; f < hi; f += 4) { let r = 0, i = 0; for (let n = 0; n < z; ++n) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * n / z), p = 2 * Math.PI * f * n / SR; r += o.L[n] * w * Math.cos(p); i += o.L[n] * w * Math.sin(p); } const v = Math.hypot(r, i); if (v > best) { best = v; hz = f; } } return hz; };
const highs = o => { let d = 0, s = 0; for (let n = 1; n < 0.12 * SR; ++n) { d += (o.L[n] - o.L[n - 1]) ** 2; s += o.L[n] ** 2; } return 10 * Math.log10(d / s); };

test('the wires are most of what is high', async () => { const on = highs(await play({})), off = highs(await play({ WIRES: 0 })); assert(on > off + 5, `${on} ${off}`); });
test('a tighter skin is higher, and what lies on it brings it down', async () => {
  const wood = { WIRES: 0 }, plain = top(await play(wood)), slack = top(await play({ WIRES: 0, TIGHT: -14 })), water = top(await play(wood, [['water', 40, 0]])); assert(slack < plain * 0.75, `${plain} ${slack}`); assert(water < plain * 0.75, `water ${water}`);
});
test('a coin holds what it lies on: much in the middle, little at the rim', async () => { const o = { WIRES: 0 }, plain = peak(await play(o)), middle = peak(await play(o, [['coin', 40, 0]])), rim = peak(await play(o, [['coin', 40, 95]])); assert(middle < 0.8 * plain && rim > 0.85 * plain, `${plain} ${middle} ${rim}`); });
test('a coin jumps, falls and bounces', async () => {
  const e = await start(snare({}, [['coin', 10, 20]]), { notes: [[0, 38, 2]] }), up = []; for (let i = 0; i < 40; ++i) { e.render(0.03); up.push(e.status().tabletop.things[0][3 + 4]); }
  assert(Math.max(...up) > 2, up.join(' ')); assert.equal(up.at(-1), 0); let hops = 0; for (let i = 1; i < up.length; ++i) if (up[i] > up[i - 1] && (i < 2 || up[i - 1] <= up[i - 2])) ++hops; assert(hops >= 2, 'hops ' + hops);
});
test('a slit takes its ring', async () => { const whole = at(await play({ WIRES: 0 }), 0.03, 0.1), slit = at(await play({ WIRES: 0 }, [['slit', 34, 0]]), 0.03, 0.1); assert(slit < whole - 8, `${whole} ${slit}`); });
test('held, it rolls; and C sharp is the rim', async () => { const roll = await play({ ROLL: 80 }, [], 38, [[0, 38, 12]], 1.2), once = await play({}, [], 38, [[0, 38, 12]], 1.2); assert(at(roll, 0.6, 1.1) > at(once, 0.6, 1.1) + 15); assert(top(await play({}, [], 37)) > 600); });
