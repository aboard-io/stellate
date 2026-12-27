// The crank for a bow (ui/table/things/bow, src/stellate88/table/Bow.h).
//   node tests/table/bow.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start } from './harness.mjs';
import { with_, played, plays, loud, six, told, pitch, STOPS } from './players.mjs';

standard('bow', { note: null, set: { NOISE: 100 } });
const S = six(120), hz = k => 440 * 2 ** ((k - 69) / 12);
await plays(test, assert, 'bow', 'cello', [[0, 43, 3.6, 0.6], [4, 48, 2, 0.6], [6.5, 50, 3, 0.6], [10, 57, 3, 0.6]], { near: 40 });
test('a note that follows is a stroke the other way, one that hangs on to the last is not, and a long one turns where the hair ends', async () => {
  const ways = async notes => { const e = await start(with_('cello', [['bow', {}, notes]]), { note: null, bars: 32 }), l = []; for (let i = 0; i < 300; ++i) { e.render(0.01); const q = told(e, 1), v = Math.sign(q[9]); if (l.at(-1) !== v && Math.abs(q[9]) > 5 && q[3] < 3) l.push(v); assert(Math.abs(q[8]) <= 23.01, 'on the hair: ' + q[8]); } return l.length; };
  const [apart, over, long] = [await ways([[0, 43, 3.95, 0.5], [4, 45, 3.95, 0.5], [8, 47, 3.95, 0.5], [12, 48, 12, 0.5]]), await ways([[0, 43, 4.3, 0.3], [4, 45, 4.3, 0.3], [8, 47, 4.3, 0.3], [12, 48, 12, 0.3]]), await ways([[0, 43, 24, 0.8]])];
  assert(apart > over, `${apart} and ${over}`); assert(long >= 2, String(long));
});
test('leaning on it changes the sound', async () => { const [a, b] = [await played(with_('cello', [['bow', { PRESS: 0 }, [[0, 43, 8, 0.6]]]]), 1), await played(with_('cello', [['bow', { PRESS: 100 }, [[0, 43, 8, 0.6]]]]), 1)]; let d = 0; for (let i = 9600; i < 43000; ++i) d += (a.L[i] - b.L[i]) ** 2; assert(Math.sqrt(d / 33400) > 0.1 * loud(a.L, 9600, 33400)); });
test('with fingers beside it, it bows what they stop; fingers that come late leave it the open string', async () => {
  const tune = [[4, 45, 7, 0.6]], both = set => played(with_('cello', [['bow', {}, tune], ['fingers', set, tune.map(q => [q[0], q[1], q[2], q[3]]), STOPS.cello]]), 1.4), a = await both({});
  assert(Math.abs(1200 * Math.log2(pitch(a.L, 44000, 4096, 80, 150) / hz(45))) < 30, 'stopped: ' + pitch(a.L, 44000, 4096, 80, 150));
  const none = await played(with_('cello', [['bow', {}, tune], ['fingers', {}, [[24, 57, 1, 0.5]], STOPS.cello]]), 1.4); assert(Math.abs(1200 * Math.log2(pitch(none.L, 44000, 4096, 80, 150) / hz(43))) < 30, 'open: ' + pitch(none.L, 44000, 4096, 80, 150));
});
