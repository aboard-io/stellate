// The wheel of picks (ui/table/things/picks, src/stellate88/table/Picks.h).
//   node tests/table/picks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard } from './harness.mjs';
import { with_, played, plays, loud, told, pitch, STOPS } from './players.mjs';

standard('picks', { note: null, set: { NOISE: 100 } });
const hz = k => 440 * 2 ** ((k - 69) / 12);
await plays(test, assert, 'picks', 'guitar', [[0, 52, 2, 0.6], [4, 57, 2, 0.6], [6.5, 60, 2, 0.6], [10, 64, 3, 0.6]]);
test('harder is louder', async () => { const [a, b] = [await played(with_('guitar', [['picks', { HARD: 15 }, [[0, 45, 4, 0.7]]]]), 0.6), await played(with_('guitar', [['picks', { HARD: 80 }, [[0, 45, 4, 0.7]]]]), 0.6)]; assert(loud(b.L, 0, 24000) > 1.8 * loud(a.L, 0, 24000)); });
test('with fingers beside it, it plucks what they stop, and without one there the open string', async () => {
  const at = async f => { const e = await played(with_('guitar', [['picks', {}, [[4, 48, 7, 0.6]]], ['fingers', {}, f, STOPS.guitar]]), 1.4); return pitch(e.L, 42000, 4096, 90, 160); };
  const [there, not] = [await at([[4, 48, 7, 0.6]]), await at([[24, 60, 1, 0.5]])]; assert(Math.abs(there - hz(48)) < 2, String(there)); assert(Math.abs(not - hz(45)) < 2, String(not));
});
test('worn out, it cuts strings', async () => {
  const many = Array.from({ length: 32 }, (_, i) => [i / 2, [45, 57, 60, 64][i % 4], 0.5, 0.7]), e = await played(with_('guitar', [['picks', { WORN: 100 }, many]], {}, { length: 16 }), 8); assert(told(e, 0).slice(0, 6).some(v => v >= 512), String(told(e, 0)));
});
