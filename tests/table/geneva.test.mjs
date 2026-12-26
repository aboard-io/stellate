// The Geneva wheel (ui/table/things/geneva, src/stellate88/table/Geneva.h).
//   node tests/table/geneva.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, table, engine, T } from './harness.mjs';

standard('geneva', { note: null, silent: {} });

const v = (id, x) => T.asked(T.dial(T.kind('geneva'), id), x), set = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, v(k, x)]));
/** the notes it plays, of six bars cut to six notes, with a peg at the beat and one at the half */
const notes = async (PINS, pins = [[0, 90], [8, 60]]) => {
  const e = await engine(), s = table([['mainspring', 0, 0, { TICK: 0 }], ['geneva', 14.9, 0, set({ COUNT: 16, PINS, ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5, SIX: 6 })]], [], { bars: 8 }); s.things[1].pins = pins;
  const h = e.call('tabletopHits', T.spec(T.state(s), { bpm: 120 }), 1, 0, 128, 120, -1), out = []; for (let i = 0; i < h.length; i += 3) out.push(h[i + 1]); return out;
};
test('each turn has the next bar, and after six the first again', async () => {
  const n = await notes(1); assert(n.length >= 15, n.join()); for (let i = 0; i + 1 < 16 && i + 1 < n.length; i += 2) assert.equal(n[i], n[i + 1], 'both pegs of a turn fall on one bar: ' + n.join());
  const turns = n.filter((_, i) => i % 2 === 0); assert.equal(new Set(turns.slice(0, 6)).size, 6); assert.equal(turns[6], turns[0]); assert(turns.slice(1, 6).every((x, i) => x > turns[i]));
});
test('with two pins it goes on twice in a turn', async () => { const n = await notes(2); assert.equal(new Set(n.slice(0, 6)).size, 6, n.join()); });
