// What the blows on the Table sound like, and what they disturb (src/stellate88/table/Rough.h, Machine.h, ../PianoRoll.h).
//   S88_ENGINE_DIR=build/mine node --test tests/table/rough.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { start, T, SR, table, rms, tosses } from './harness.mjs'; import { beside } from './machines.mjs';
const cut = (q, a, b) => ({ L: q.L.subarray(Math.round(a * SR), Math.round(b * SR)), R: q.R.subarray(Math.round(a * SR), Math.round(b * SR)) }), loudness = (q, a, b) => 20 * Math.log10(rms(cut(q, a, b)) + 1e-9), onset = q => q.L.findIndex(v => Math.abs(v) > 0.02) / SR;
/** how much of a stretch is at a frequency, and about it: a list, every 3 % from 160 Hz up */
const lines = (q, a, b) => { const { L } = cut(q, a, b), n = L.length, out = []; for (let hz = 160; hz < 6000; hz *= 1.03) { let re = 0, im = 0; const c = Math.cos(2 * Math.PI * hz / SR), s = Math.sin(2 * Math.PI * hz / SR); let x = 1, y = 0; for (let i = 0; i < n; ++i) { const w = L[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)); re += w * x; im += w * y; const t = x * c - y * s; y = x * s + y * c; x = t; } out.push([hz, Math.hypot(re, im) / n]); } return out; };
/** how far one stands out of those within half an octave of it, dB: a note does, and a thump that has more below than above does not */
const pitch = l => Math.max(...l.map((q, i) => { const v = l.slice(Math.max(0, i - 12), i + 13).map(o => o[1]).sort((a, b) => a - b); return 20 * Math.log10(q[1] / v[v.length >> 1]); }));
const piano = (more = {}, lid = 0) => table([['piano', 0, 0, { LID: lid }], ['out', 170, 0]], [[0, 0, 1, 0]], more);
const brick = (e, v = 900) => assert(tosses(e, 'brick', [0, 20, 125], [0, 0, -v])), hears = async (state, secs = 3) => { const e = await start(state, { note: null }); e.render(0.05); brick(e); return e.render(secs); };

test('a blow on the case has a body and no note, and what is loose on it hops until it lies', async () => {
  const q = await hears(piano()), at = onset(q), l = lines(q, at, at + 0.06), all = l.reduce((n, v) => n + v[1] ** 2, 0), low = l.filter(v => v[0] < 1000).reduce((n, v) => n + v[1] ** 2, 0);
  assert(low > 0.5 * all, 'most of it is a body, 160 to 1000 Hz'); const body = pitch(l.filter(v => v[0] < 1000)); console.log('  ' + body.toFixed(1) + ' dB'); assert(body < 10, 'no one line in it: ' + body);
  assert(loudness(q, at + 0.2, at + 0.5) > -65, 'it rattles on: ' + loudness(q, at + 0.2, at + 0.5)); assert(loudness(q, 2.4, 3) < -80, 'and then lies still: ' + loudness(q, 2.4, 3));
  // (no hiss: between two hops there is nothing)
  const e = Array.from({ length: 60 }, (_, i) => rms(cut(q, at + 0.15 + i * 0.008, at + 0.158 + i * 0.008))).sort((a, b) => a - b); assert(e[6] < 0.25 * e[56], `it comes in hops: ${e[6]} and ${e[56]}`);
});
test('two blows are never quite alike', async () => {
  const e = await start(piano(), { note: null }); e.render(0.05); const go = () => { brick(e); const q = e.render(1.2), at = onset(q); return cut(q, at, at + 0.05).L; }, a = go(), b = go();
  let ab = 0, aa = 0, bb = 0; for (let i = 0; i < Math.min(a.length, b.length); ++i) { ab += a[i] * b[i]; aa += a[i] ** 2; bb += b[i] ** 2; } assert(ab / Math.sqrt(aa * bb) < 0.97, 'as like as ' + ab / Math.sqrt(aa * bb));
});
test('a corner comes down: long, rough, and no high tone is left over nothing', async () => {
  // With the opposite front leg intact the corner barely tips and
  // the meter picks up the boot tapping time. Drop the last front support.
  const s = beside('boot', { FORCE: 1200, EVERY: 2, TOE: 0 });
  const t = T.state({ ...s, things: s.things.map(q => q.slot ? q : { ...q, worn: [['leg', 0, 100], ['leg', 1, 99]] }) });
  const e = await start(t, { note: null }), q = e.render(4), at = onset(q);
  assert(loudness(q, at + 0.6, at + 1.4) > -45, 'it goes on: ' + loudness(q, at + 0.6, at + 1.4));
  const l = lines(q, at + 1.9, at + 2.9), high = Math.max(...l.filter(v => v[0] > 1500).map(v => v[1])); assert(20 * Math.log10(high + 1e-9) < -75, 'over 1500 Hz: ' + 20 * Math.log10(high + 1e-9));
});
const roll = Array.from({ length: 120 }, (_, i) => [i, 60 + i % 12, 0.8, 90]), off = e => e.status().tabletop.things[0].slice(3)[9];
test('a hard blow makes the paper slip, and it catches up', async () => {
  const s = T.state({ things: [{ slot: 0, kind: 'piano', x: 0, y: 0, roll: { notes: roll.flat(), length: 128 }, set: { LID: 0 } }, { slot: 1, kind: 'out', x: 170, y: 0 }], strings: [[0, 0, 1, 0, 100, 0]] });
  const e = await start(s, { note: null, bpm: 100 }); e.render(1); const before = off(e);
  brick(e, 1800); e.render(0.5); const slipped = off(e); e.render(7); const after = off(e);
  assert(Math.abs(before) < 1e-3 && slipped < -0.05 && slipped > -1.5, `${before}, ${slipped}`); assert(Math.abs(after) < 0.01, 'and later ' + after);
});
test('a knock beside it makes a machine sag, and it catches up; a loose one has lost a tooth', async () => {
  const lag = async LOOSE => { // (against one that nobody knocks)
    const s = beside('axe', { LOOSE, EVERY: 4, FORCE: 100 }), rim = e => e.status().tabletop.things[1][3], go = async knock => { const e = await start(s, { note: null }); e.render(1); if (knock) for (const x of [-20, 4]) tosses(e, 'brick', [x, 130, 30], [0, 0, -1500]); e.render(0.5); const a = rim(e); e.render(7); return [a, rim(e)]; }, [a, b] = [await go(false), await go(true)]; return [a[0] - b[0], a[1] - b[1]]; };
  const [tight, slack] = [await lag(0), await lag(60)]; assert(tight[0] > 0.05, 'it sags: ' + tight); assert(Math.abs(tight[1]) < 0.01, 'and catches up: ' + tight); assert(slack[1] > 0.05, 'a tooth: ' + slack);
});
test('stopped, the machines run down, one after another', async () => {
  const s = beside('axe', { NOISE: 100, EVERY: 4 }, [], [['boot', -114, 98, { NOISE: 100, TOE: 0, EVERY: 4 }, 270], ['tuner', -152, -25, { NOISE: 100, EVERY: 4 }, 0]]), e = await start(T.state({ ...s, strings: [...s.strings] }), { note: null }); e.render(1.3); e.call('stop');
  const rim = i => e.status().tabletop.things[i][3], ends = [1, 3, 4].map(() => 0), was = [1, 3, 4].map(rim), first = [...was]; for (let k = 1; k <= 40; ++k) { e.render(0.05); [1, 3, 4].forEach((i, n) => { const v = rim(i); if (Math.abs(v - was[n]) > 1e-4) ends[n] = k * 0.05; was[n] = v; }); }
  assert(ends.every(v => v > 0.3 && v < 1.6), 'each for a while: ' + ends); assert(new Set(ends.map(v => v.toFixed(2))).size > 1, 'and not together: ' + ends); assert(was.every((v, i) => v > first[i] + 0.3), `they run on: ${first} ${was}`);
});
