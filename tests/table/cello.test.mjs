// The cello, its bow and what hands do to it (ui/table/things/cello, src/stellate88/table/Cello.h, Bowed.cpp, Deeds.h).
//   node tests/table/cello.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, peak, note, near, level, rms, SR, instrument } from './harness.mjs';

standard('cello', { note: 48, silent: {}, air: true, edge: 12, near: 0.01 });
const cello = instrument('cello'), go = async (o, lies, n = 48) => { const b = (await start(cello({ VIBRATO: 0, ...o }, lies), { note: n })).render(1.4); return [note(b, 1), level(b)]; };
const high = b => { let y = 0, h = 0; for (let i = SR; i < b.L.length; ++i) { y += (b.L[i] - y) * 0.123; h += (b.L[i] - y) ** 2; } return 10 * Math.log10(h / (b.L.length - SR)); };

test('it is in tune on every string', async () => { for (const n of [38, 43, 48, 52, 57, 62, 69]) near((await go({}, [], n))[0], n, 0.08, 'note ' + n); });
test('a peg lets its own string down, and no other', async () => { near((await go({ PEGG: -3 }))[0], 45, 0.15, 'the G string'); near((await go({ PEGA: -7 }))[0], 48, 0.05, 'the A string let down'); });
test('a string goes on when the bow is on another', async () => {
  const two = async second => { const e = await start(cello({ VIBRATO: 0 }), { notes: [[0, 43, 4], ...(second ? [[4, 60, 4]] : [])] }); e.render(0.75); return e.status().tabletop.things[0].slice(3); }, t = await two(true); assert(t[3 + 1 + 1] > 0.003, 'the G string still moves: ' + t);
});
test('a pencil woven in is heard at its own place: it stops the string there', async () => { near((await go({}, [['pencil', 14, 40]], 43))[0], 43 + 12 * Math.log2(1 / 0.6), 0.5, 'its note'); });
test('sand and a saw cut: less of what is low', async () => {
  const whole = await go({}, [], 40), sand = await go({}, [['sand', 25, 50]], 40), cut = await go({}, [['cut', 40, 50]], 40); assert(sand[1] < whole[1] - 1.5, `sand ${whole} ${sand}`); assert(cut[1] < whole[1] - 4, `cut ${cut}`); near(cut[0], whole[0], 0.05, 'and the same note');
});
test('the mute, the saw and too much force each sound their own way', async () => {
  const at = async o => (await start(cello({ VIBRATO: 0, ...o }), { note: 48 })).render(1.6), plain = await at({}), mute = await at({ MUTE: 1 }), saw = await at({ BOW: 2 }), hard = await at({ FORCE: 100, SPEED: 30 }); assert(high(mute) < high(plain) - 2, 'mute'); assert(high(saw) > high(plain) + 1, 'saw'); const n = note(hard, 1), d = Math.abs(n - 48); assert(d > 0.3 || high(hard) > high(plain) + 2, 'pressed: ' + n);
});
test('the bow turns when it comes to its end', async () => { const e = await start(cello({ SPEED: 100 }), { note: 48 }), at = []; for (let i = 0; i < 30; ++i) { e.render(0.1); at.push(e.status().tabletop.things[0][5]); } let turns = 0; for (let i = 2; i < 30; ++i) if ((at[i] - at[i - 1]) * (at[i - 1] - at[i - 2]) < 0) ++turns; assert(turns >= 2, `${turns}: ${at.map(x => x.toFixed(0))}`); assert(Math.max(...at.map(Math.abs)) < 26); });
test('a finger that hits it is heard, harder is louder', async () => { const hit = async how => { const e = await start(cello(), { note: null }); e.render(0.3); assert.equal(e.call('tabletopHand', 0, 0, 0, 'HIT', 0, 0.2, how), true); return peak(e.render(0.5)); }, a = await hit(0.3), b = await hit(1); assert(a > 0.002 && b > 2 * a, `${a} ${b}`); });
