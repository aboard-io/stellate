// The arm for the slide (ui/table/things/slide, src/stellate88/table/Slide.h).
//   node tests/table/slide.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start } from './harness.mjs';
import { with_, played, plays, loud, six, told, pitch } from './players.mjs';

standard('slide', { note: null, set: { NOISE: 100 } });
const S = six(120), hz = k => 440 * 2 ** ((k - 69) / 12), cents = (e, k, at) => 1200 * Math.log2(pitch(e.L, at, 3000, hz(k) * 0.75, hz(k) * 1.6) / hz(k)), one = (set, notes, secs = 3, o) => played(with_('trombone', [['slide', set, notes]]), secs, o);
await plays(test, assert, 'slide', 'trombone', [[0, 46, 3, 0.7], [4, 50, 2, 0.7], [6.5, 53, 3, 0.7], [10, 53, 3, 0.7]], { near: 60 });
test('it is where each note is when that begins, and nowhere else: held by nothing, the trombone has it itself', async () => {
  const tune = [[0, 46, 2.6, 0.7], [4, 52, 2.6, 0.7], [8, 47, 2.6, 0.7], [12, 41, 2.6, 0.7]], e = await one({ LOOSE: 0 }, tune);
  for (const [at, k] of tune) assert(Math.abs(cents(e, k, at * S + 6000)) < 25, `${k}: ${cents(e, k, at * S + 6000)} cents`);
});
test('too slow for the tune, one hears the way; quick, one does not', async () => {
  const tune = [[0, 46, 3.9, 0.7], [4, 47, 3.9, 0.7]], [slow, fast] = [await one({ QUICK: 60, LOOSE: 0 }, tune, 1.2), await one({ QUICK: 600, LOOSE: 0 }, tune, 1.2)], off = e => Math.abs(cents(e, 47, 4 * S + 7000));
  assert(off(slow) > 60 && off(fast) < 25, `${off(slow)} and ${off(fast)} cents`);
});
test('loose, it runs past the place and finds it again', async () => {
  const way = async LOOSE => { const e = await start(with_('trombone', [['slide', { LOOSE, QUICK: 300 }, [[0, 46, 3, 0.7], [4, 50, 8, 0.7]]]]), { note: null, bars: 32 }), l = []; for (let i = 0; i < 110; ++i) { e.render(0.01); l.push(told(e, 1)[8]); } return l; };
  const [tight, loose] = [await way(0), await way(100)], end = tight.at(-1); assert(end > 20, 'cm: ' + end); assert(Math.max(...tight) < end + 0.1, 'tight, it stops there'); assert(Math.max(...loose) > end + 1.5, `loose, it goes on to ${Math.max(...loose)} of ${end}`); assert(Math.abs(loose.at(-1) - end) < 2, 'and comes back');
});
test('without breath there is no note', async () => { const [much, none] = [await one({ BREATH: 70 }, [[0, 46, 8, 0.7]], 1), await one({ BREATH: 5 }, [[0, 46, 8, 0.7]], 1)]; assert(loud(none.L, 9600, 24000) < 0.5 * loud(much.L, 9600, 24000)); });
test('a ruin dents the slide, and in the end it has it off', async () => {
  const e = await played(with_('trombone', [['slide', { WORN: 100 }, Array.from({ length: 16 }, (_, i) => [i, i % 2 ? 46 : 52, 0.9, 0.8])]], {}, { length: 16 }), 12), f = await played(with_('trombone', [['slide', {}, Array.from({ length: 16 }, (_, i) => [i, i % 2 ? 46 : 52, 0.9, 0.8])]], {}, { length: 16 }), 12);
  assert.equal(told(f, 1)[5], 0); assert(loud(e.L, 11 * 48000, 48000) < 0.6 * loud(f.L, 11 * 48000, 48000), 'it does not play as it did'); 
});
