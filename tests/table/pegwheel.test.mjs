// The peg wheel (ui/table/things/pegwheel, src/stellate88/table/Pegwheel.h, src/stellate88/Beaten.h).
//   node tests/table/pegwheel.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, table, change, peak, rms, engine, T, SR } from './harness.mjs';

standard('pegwheel', { note: null, silent: {} });

const K = T.kind('pegwheel'), v = (id, x) => T.asked(T.dial(K, id), x), set = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, v(k, x)]));
/** a drive and one wheel in its teeth */
const one = (pins, o = {}, drive = {}) => { const s = table([['mainspring', 0, 0, { TICK: 0, ...drive }]], [], { bars: 8 }), t = T.acts.add(s, { kind: 'pegwheel', x: 16, y: 0 }), u = T.state({ ...t, things: t.things.map(q => (q.slot === 1 ? { ...q, pins, set: set({ WORN: 0, ...o }) } : q)) }); return o.COUNT ? T.acts.set(T.acts.set(u, { slot: 1, key: 'COUNT', value: v('COUNT', 16) }), { slot: 1, key: 'COUNT', value: v('COUNT', o.COUNT) }) : u; };
const hits = async (s, to = 32, bpm = 120) => { const e = await engine(), l = e.call('tabletopHits', T.spec(s, { bpm }), 1, 0, to, bpm, -1), out = []; for (let i = 0; i < l.length; i += 3) out.push([l[i], l[i + 1], l[i + 2]]); return out.filter(q => q[0] < to - 0.01); }; // (one on the last line may fall to either side)
const near = (a, b, by = 0.02) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < by);
const places = async (...a) => (await hits(...a)).map(q => q[0]);

test('a peg strikes at its own step, every time round', async () => {
  const l = await places(one([[0, 90], [4, 80], [6.5, 80], [12, 90]])); assert(near(l, [0, 4, 6.5, 12, 16, 20, 22.5, 28]), l.join());
  assert(near(await places(one([[0, 90]], { COUNT: 5 }), 26), [0, 5, 10, 15, 20, 25]), 'five crosses the bar');
  assert(near(await places(one([[0, 90]], { GEAR: 7 })), [0, 8, 16, 24]), 'geared up it comes round twice');
  assert(near(await places(one([[0, 90], [1, 90]], { COUNT: 12, GEAR: 4 })), [0, 4 / 3, 16, 16 + 4 / 3]), 'twelve in the time of sixteen');
});
test('its first sound is on the step, to the sample or two, whatever it is', async () => {
  for (const [STRIKES, bpm] of [[1, 120], [3, 120], [6, 120]]) { const e = await start(one([[4, 100]], { STRIKES }), { bpm }), b = e.render(3), at = b.L.findIndex(x => Math.abs(x) > 0.002), beat = 60 / bpm * SR; assert(at > beat && at < beat + 0.006 * SR, `${STRIKES}: ${(at - beat) / SR * 1000} ms (the sound's way to the microphone is in it)`); }
});
test('a higher peg strikes harder, one close behind another softer, and no two blows are alike', async () => {
  const how = async p => (await hits(one(p), 16)).map(q => q[2]), [lo] = await how([[0, 30]]), [hi] = await how([[0, 95]]); assert(hi > lo * 2);
  const [, alone] = await how([[0, 80], [8, 80]]), [, close] = await how([[7.75, 80], [8, 80]]); assert(close < alone * 0.8, `${close} and ${alone}`);
  const many = (await hits(one([[0, 80]]), 128)).map(q => q[2]); assert(new Set(many.map(x => x.toFixed(4))).size >= 7); assert(Math.max(...many) / Math.min(...many) < 1.3);
  assert.deepEqual(many, (await hits(one([[0, 80]]), 128)).map(q => q[2]), 'and the same twice');
});
test('worn pegs are late, each by its own amount and always the same', async () => {
  const l = await places(one([[0, 80], [4, 80], [8, 80], [12, 80]], { WORN: 100 })), late = l.map((x, i) => x - i * 4); assert(late.every(x => x > -0.04 && x < 0.3)); assert(new Set(late.slice(0, 4).map(x => x.toFixed(3))).size > 2); assert(near(late.slice(0, 4), late.slice(4)));
});
test('no hammer, no sound; and what does not turn does not strike', async () => {
  const e = await start(one([[0, 90], [2, 90]], { HAMMER: 0 })); assert.equal(peak(e.render(2)), 0);
  const alone = await start(table([['pegwheel', 0, 0, {}]])); assert(peak(alone.render(2)) < 1e-6);
});
test('it can be turned back by hand, and strikes as it goes', async () => {
  const s = one([[0, 90], [4, 90], [8, 90], [12, 90]], {}, { CLOCK: 100, HAND: 50 }), e = await start(s, { playing: false }); assert(peak(e.render(0.5)) < 1e-6);
  change(e, T.acts.set(s, { slot: 0, key: 'HAND', value: 25 })); assert(peak(e.render(0.5)) > 0.01);
});
test('every one of the thirteen things sounds, and has a body', async () => {
  for (let k = 0; k < 13; ++k) { const e = await start(one([[0, 90]], { STRIKES: k, LEVEL: 75 })), b = e.render(1), p = peak(b); assert(p > 0.05 && p < 1.3, `${T.dial(K, 'STRIKES').marks[k][1]}: ${p}`); assert(rms(b) > 0.002); }
});
test('at any rate and in any blocks it strikes the same, and exported as played', async () => {
  const s = one([[0, 90], [3, 60], [6, 70], [10, 90]], { STRIKES: 1 }), a = (await start(s)).render(2, [128]), b = (await start(s)).render(2, [32, 96, 256]); let most = 0; for (let i = 0; i < a.L.length; ++i) most = Math.max(most, Math.abs(a.L[i] - b.L[i])); assert(most < 2e-6, String(most));
});
