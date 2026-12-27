// The clarinet and its jar of water (ui/table/things/clarinet, src/stellate88/table/Clarinet.h, Reed.cpp, Deeds.h).
//   node tests/table/clarinet.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { T, table, standard, start, peak, note, near, level, instrument, rms, db, SR } from './harness.mjs';

standard('clarinet', { note: 55, silent: {}, air: true, edge: 12, near: 0.01 });
const horn = instrument('clarinet'), go = async (o, lies, n = 55) => { const b = (await start(horn(o, lies), { note: n })).render(1.4); return [note(b, 1), level(b)]; };

test('it is in tune, low and high', async () => { for (const n of [50, 55, 60, 65, 69, 74, 79]) near((await go({}, [], n))[0], n, 0.15, 'note ' + n); });
test('low notes drown first: the water does nothing to a note until it is over its open hole', async () => {
  const dry = await go({}, [], 50), wet = await go({ WATER: 12 }, [], 50), high = await go({}, [], 62), over = await go({ WATER: 12 }, [], 62);
  assert(wet[1] < dry[1] - 5, `${dry} ${wet}`); near(over[0], high[0], 0.02, 'the high one'); near(over[1], high[1], 0.2, 'and as loud');
  assert((await go({ WATER: 52, BREATH: 45 }, [], 50))[1] < dry[1] - 20, 'too deep for the breath');
});
test('with a part taken off no note is lower than what is left', async () => { const whole = await go({}), bell = await go({ PARTS: 1 }), half = await go({ PARTS: 2 }), low = await go({ PARTS: 1 }, [], 50); near(bell[0], whole[0], 0.1, 'no bell'); near(low[0], 50.8, 0.35, 'its lowest without a bell'); near(half[0], 58.3, 0.6, 'upper half'); });
test('a hole, marbles and a rag are heard', async () => {
  const whole = await go({}, [], 52), hole = await go({}, [['hole', 6, 60]], 52), few = await go({}, [['marble', 3, 40]], 52), rag = await go({}, [['rag', 8, 50]], 52);
  assert(hole[0] > whole[0] + 2, 'hole: ' + hole); assert(Math.abs(few[0] - whole[0]) > 0.3 || few[1] < whole[1] - 1, 'marbles: ' + few); assert(rag[1] < whole[1] - 6, 'rag: ' + rag);
});
test('a finger that hits it is heard, harder is louder', async () => { const hit = async how => { const e = await start(horn(), { note: null }); e.render(0.3); assert.equal(e.call('tabletopHand', 0, 0, 0, 'HIT', 0, 0.3, how), true); return peak(e.render(0.5)); }, a = await hit(0.3), b = await hit(1); assert(a > 0.002 && b > 2 * a, `${a} ${b}`); });
const told = e => e.status().tabletop.things[0].slice(3);
/** what its partials from the third up are, against the first, in dB */
const bright = b => { const f = 440 * 2 ** ((note(b, 1) - 69) / 12), n = 16384, at = k => { let c = 0, s = 0; for (let i = 0; i < n; ++i) { const a = 2 * Math.PI * k * f * i / SR, w = (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)) * b.L[SR + i]; c += w * Math.cos(a); s += w * Math.sin(a); } return c * c + s * s; }; let hi = 0; for (let k = 3; k < 24 && k * f < 12000; ++k) hi += at(k); return 10 * Math.log10(hi / at(1)); };
test('the cane is heard: soft is brighter than hard on every note, about as loud, in tune, and hard speaks softly too', async () => {
  for (const n of [50, 62, 74]) for (const v of [40, 100]) {
    const at = async REED => (await start(horn({ REED }), { notes: [[0, n, 64, v]] })).render(2), [soft, mid, hard] = [await at(0), await at(50), await at(100)], u = [soft, mid, hard].map(bright);
    assert(u[1] > u[2] && u[0] > u[2] + 3, `note ${n} at ${v}: ${u.map(x => x.toFixed(1))}`); assert(Math.abs(level(soft) - level(hard)) < 4, `as loud: ${level(soft)} ${level(hard)}`); near(note(hard, 1), n, 0.4, 'hard'); near(note(soft, 1), n, 0.4, 'soft');
  }
});
test('keys that overlap are slurred: no gap between them, and a rest is one', async () => {
  const least = async second => { const b = (await start(horn(), { notes: [[0, 62, 4.3, 90], [second, 65, 6, 90]] })).render(1), at = second * SR / 8; let low = 1; for (let i = at - 0.02 * SR; i < at + 0.12 * SR; i += 240) low = Math.min(low, rms(b, Math.round(i), Math.round(i) + 1440)); return db(low); };
  const slur = await least(4), rest = await least(6); assert(slur > -20, 'the slur goes down to ' + slur); assert(rest < slur - 8, `a rest: ${rest}, a slur: ${slur}`);
});
test('a long note is not still, and no two are the same', async () => {
  const b = (await start(horn(), { notes: [[0, 60, 12, 90], [16, 60, 12, 90]], bars: 2 })).render(4), l = []; for (let t = 0.3; t < 1.4; t += 0.1) l.push(db(rms(b, Math.round(t * SR), Math.round((t + 0.1) * SR)))); assert(Math.max(...l) - Math.min(...l) > 0.8, 'moves by ' + (Math.max(...l) - Math.min(...l)));
  let d = 0, s = 0; for (let i = 0; i < SR; ++i) { d += (b.L[i] - b.L[i + 2 * SR]) ** 2; s += b.L[i] ** 2; } assert(d > 0.01 * s, 'the same twice');
});
test('the register key and the thumb: a twelfth over, the same fingers and one more', async () => {
  const at = async n => { const e = await start(horn(), { note: n }); e.render(0.6); return told(e); }; for (const n of [50, 55, 60]) { const a = await at(n), b = await at(n + 19); assert.equal(b[0], a[0] | 129); near(b[9], a[9], 0.01, 'and the same hole'); }
});
test('no breath, no bubbles', async () => { const e = await start(horn({ WATER: 45, BREATH: 0 }), { note: 50 }); e.render(3); assert.equal(told(e)[7], 0); });
test('back to a bar in the song: the same breath, the same water in it and as many bubbles behind it', async () => {
  const notes = [[0, 55, 78, 90], [80, 50, 80, 90]], e = await start(horn({ WATER: 22 }), { notes }); e.render(10.4); const was = told(e); e.render(3.4); e.call('locate', { bar: 5 }); e.render(0.6); const now = told(e); // (it goes at the end of the bar, at 14 seconds)
  assert(was[2] > 0.3, 'he blows: ' + was[2]); for (const i of [0, 2, 3, 4, 7, 9]) near(now[i], was[i], Math.max(0.03, 0.03 * Math.abs(was[i])), 'number ' + i);
});
test('a hard blow breaks it for this round, a soft one does not, and a jump back finds it as it was', async () => {
  const by = (kind, o) => { const k = T.kind(kind), set = Object.fromEntries(Object.entries({ EVERY: 0, NOISE: 0, REACH: 55, HEADS: 4, FORCE: 1500, HIGH: 62, WEIGHT: 40, ...o }).filter(([d]) => T.dial(k, d)).map(([d, x]) => [d, T.asked(T.dial(k, d), x)])); return T.state(table([['clarinet', 0, 0], ['out', 190, 0], [kind, -55, 0, set]], [[0, 0, 1, 0, 100, 0]], { from: 'KEYS', bars: 4 })); };
  const off = e => told(e)[10] & 3, soft = await start(by('mallets'), { note: null }); soft.render(4); assert.equal(off(soft), 0, 'mallets take nothing off');
  const e = await start(by('anvil'), { note: null }); let first = -1; for (let i = 0; i < 70 && first < 0; ++i) { e.render(0.1); if (off(e)) first = i / 10; } assert(first >= 0, 'an anvil does');
  e.render(7.4 - first); const was = told(e); assert(off(e)); e.render(0.85); const again = off(e); assert(again === 0 || first < 0.3, 'whole again in the next round: ' + again);
  e.call('locate', { bar: 3 }); e.render(1.9); assert(off(e), 'and broken where it had been broken'); near(told(e)[10], was[10], 1.01, 'the same way');
});

// ---- round 3
const run = async (notes, at = {}) => { const e = await start(horn(at), { notes, bpm: 60 }); return async () => { e.render(0.25); return told(e); }; }, bit = k => 2 ** k;
test('every key is some note\'s: those a player takes from the note he comes from', async () => {
  const after = async (a, b, c) => { const go = await run([[0, a, 1], [1, b, 1], ...(c ? [[2, c, 1]] : [])]); let q; for (let i = 0; i < (c ? 3 : 2); ++i) q = await go(); return q[0]; };
  assert(await after(56, 57) & bit(17), 'B from B flat: the fork'); assert(await after(58, 61) & bit(16), 'E flat from C: the sliver'); assert(await after(63, 64) & bit(18), 'F sharp from F: two at the side');
  assert(await after(67, 68) & bit(19), 'B flat from A'); assert(await after(67, 65, 67) & bit(20), 'a shake from G to A');
});
test('where the air gets out is read from the fingers: over the clarinet by the first hole under the vent, and in a rest at the top', async () => {
  const go = await run([[0, 83, 1], [4, 50, 1]], { WATER: 22 }); near((await go())[9], 23.6, 0.3, 'MIDI 83'); await go(); await go(); const rest = await go(); near(rest[9], 43, 0.3, 'all fingers up'); near(rest[4], 0, 0.1, 'no water over that');
  // (and the next low note finds the pipe full, up to where the water stands outside)
  const e = await start(horn({ WATER: 22, BREATH: 60 }), { notes: [[0, 50, 1], [16, 50, 8]], bpm: 60 }); e.render(3.95); let most = 0; for (let i = 0; i < 12; ++i) { e.render(0.02); most = Math.max(most, told(e)[4]); } assert(most > 6, 'he has water to push out: ' + most);
});
test('the next round begins with it whole', async () => {
  const k = T.kind('anvil'), set = Object.fromEntries(Object.entries({ EVERY: 1, AT: 50, NOISE: 0, REACH: 55, HIGH: 62, WEIGHT: 40 }).map(([d, x]) => [d, T.asked(T.dial(k, d), x)])), e = await start(T.state(table([['clarinet', 0, 0], ['out', 190, 0], ['anvil', -55, 0, set]], [[0, 0, 1, 0, 100, 0]], { from: 'KEYS', bars: 2 })), { note: null });
  let hurt = 0, whole = 0; for (let i = 0; i < 80; ++i) { e.render(0.05); hurt = Math.max(hurt, Math.floor(told(e)[11]), told(e)[10]); } for (let i = 0; i < 2; ++i) { e.render(0.05); whole = Math.floor(told(e)[11]) + told(e)[10]; } assert(hurt > 0, 'it was hurt'); assert.equal(whole, 0, 'and is whole');
});
