// The plain gear (ui/table/things/cog, src/stellate88/table/Cog.h).
//   node tests/table/cog.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, table, change, peak, rms, engine, T, SR } from './harness.mjs';

standard('cog', { note: null, silent: {} });

const K = T.kind('cog'), v = (id, x) => T.asked(T.dial(K, id), x), set = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, v(k, x)]));

test('a wheel beyond it goes as fast as one beside the drive, and the other way round', () => {
  const R = n => n * 3.6 / (2 * Math.PI), D = R(10), c = R(8), w = R(16), s = table([['mainspring', 0, 0], ['cog', D + c, 0], ['pegwheel', D + 2 * c + w, 0]]), q = T.trains(s);
  assert.equal(q[2].root, 0); assert(Math.abs(q[2].ratio - 1) < 1e-6); assert.equal(q[1].sign, -1); assert.equal(q[2].sign, 1);
});
test('made larger, it moves out what stands beyond it, and all go on turning', () => {
  const R = n => n * 3.6 / (2 * Math.PI), D = R(10), c = R(8), w = R(16), s = T.acts.set(table([['mainspring', 0, 0], ['cog', D + c, 0], ['pegwheel', D + 2 * c + w, 0]]), { slot: 1, key: 'COUNT', value: v('COUNT', 14) });
  assert.equal(T.trains(s)[2]?.root, 0); assert(!T.trains(s)[2].jam);
});
void [start, change, peak, rms, engine, SR, set];
