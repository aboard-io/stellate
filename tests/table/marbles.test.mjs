// The marble run (ui/table/things/marbles, src/stellate88/table/Marbles.h).
//   node tests/table/marbles.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, table, change, peak, rms, engine, T, SR } from './harness.mjs';

standard('marbles', { note: null, silent: {} });

const K = T.kind('marbles'), v = (id, x) => T.asked(T.dial(K, id), x), set = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, v(k, x)]));
/** a silent drive, and one of these in its teeth */
const one = (o = {}, more = {}) => { const s = table([['mainspring', 0, 0, { TICK: 0, BEAT: 0 }]], [], { bars: 8 }); let t = T.acts.add(s, { kind: 'marbles', x: 5.8 + T.rim({ slot: 1, kind: 'marbles', set: {} }), y: 0 }); for (const [key, x] of Object.entries(o)) t = T.acts.set(t, { slot: 1, key, value: v(key, x) }); return T.state({ ...t, things: t.things.map(q => (q.slot === 1 ? { ...q, ...more } : q)) }); };
const hits = async (s, to = 16, slot = 1, bpm = 120) => { const e = await engine(), l = e.call('tabletopHits', T.spec(s, { bpm }), slot, 0, to, bpm, -1), out = []; for (let i = 0; i < l.length; i += 3) out.push([l[i], l[i + 1], l[i + 2]]); return out.filter(q => q[0] < to - 0.01); };
const near = (a, b, by = 0.13) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < by);

test('the first bar is struck where the pin is, and the next ones a hop after each other', async () => {
  const at = async (pins, o, n = 16) => (await hits(one({ HOPS: 1, ...o }, { pins }), n)).map(q => q[0]);
  assert(near(await at([[0, 100]]), [0, 1, 2, 3, 4, 5])); assert(near(await at([[4, 34]]), [4, 5, 6])); assert(near(await at([[8, 5]]), [8])); assert(near(await at([[0, 50]], { HOPS: 3 }), [0, 2, 4]));
});
test('it goes down the scale, and each stair ends where it is told', async () => {
  const l = async o => (await hits(one(o, { pins: [[0, 100]] }))).map(q => q[1]), a = await l({ LEFT: 1, FORK: 0 }), b = await l({ RIGHT: 5, FORK: 1 }); assert(a.every((x, i) => !i || x < a[i - 1]), a.join()); assert.equal(a.at(-1) % 12, 0); assert.notEqual(b.at(-1), a.at(-1));
  const two = (await hits(one({ LEFT: 1, RIGHT: 5, FORK: 2 }, { pins: [[0, 10], [8, 10]] }))).map(q => q[1]); assert.notEqual(two[0], two[1], 'by turns');
});
test('with no cup they roll out over the table, and no more than there is room for', async () => {
  const e = await start(one({ CUP: 0 }, { pins: [[0, 40], [4, 40], [8, 40], [12, 40]] })); assert(peak(e.render(8)) < 2); const l = e.status().tabletop.loose; assert(l.length >= 3 && l.length <= 16, String(l.length));
});
test('gate shut, no sound; every bar of every stuff sounds', async () => {
  assert.equal(peak((await start(one({ GATE: 0 }))).render(1.5)), 0); for (const MADE of [0, 1, 2]) for (const OCTAVE of [2, 6]) { const b = (await start(one({ MADE, OCTAVE }))).render(1); assert(peak(b) > 0.02 && peak(b) < 1.3, `${MADE} ${OCTAVE}: ${peak(b)}`); }
});
void SR;
