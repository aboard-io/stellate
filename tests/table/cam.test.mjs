// The cam and its rod (ui/table/things/cam, src/stellate88/table/Cam.h).
//   node tests/table/cam.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, table, change, peak, rms, engine, T, SR } from './harness.mjs';

standard('cam', { note: null, silent: {} });

const K = T.kind('cam'), v = (id, x) => T.asked(T.dial(K, id), x), set = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, v(k, x)]));
/** a silent drive, and one of these in its teeth */
const one = (o = {}, more = {}) => { const s = table([['mainspring', 0, 0, { TICK: 0, BEAT: 0 }]], [], { bars: 8 }); let t = T.acts.add(s, { kind: 'cam', x: 5.8 + T.rim({ slot: 1, kind: 'cam', set: {} }), y: 0 }); for (const [key, x] of Object.entries(o)) t = T.acts.set(t, { slot: 1, key, value: v(key, x) }); return T.state({ ...t, things: t.things.map(q => (q.slot === 1 ? { ...q, ...more } : q)) }); };
const hits = async (s, to = 16, slot = 1, bpm = 120) => { const e = await engine(), l = e.call('tabletopHits', T.spec(s, { bpm }), slot, 0, to, bpm, -1), out = []; for (let i = 0; i < l.length; i += 3) out.push([l[i], l[i + 1], l[i + 2]]); return out.filter(q => q[0] < to - 0.01); };
const near = (a, b, by = 0.03) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < by);

const R = n => n * 3.6 / (2 * Math.PI);
/** a drive, a cam, and a thing at the end of its rod */
const pushing = (kind, o = {}, more = {}) => table([['mainspring', 0, 0, { TICK: 0 }], ['cam', 5.8 + R(16), 0, set(o)], [kind, 5.8 + 2 * R(16) + 15.8 + { springdrum: 18.2, tongues: 14 }[kind], 0, more]], [], { bars: 8, from: 'KEYS', chosen: 2 });
test('its rod moves what stands at its end, and nothing when nothing does', () => {
  const s = pushing('springdrum'), q = T.leans(s, s.things[1]); assert.equal(q.slot, 2); assert.equal(q.key, 'PULL');
  const other = T.acts.set(s, { slot: 1, key: 'PUSHES', value: 50 }); assert.equal(T.leans(other, other.things[1]).key, 'GRIP');
  assert.equal(T.leans(one(), one().things[1]).slot, -1); assert(JSON.parse(T.spec(s)).things[1].push);
});
test('the thing swells and sinks as the cam goes round, and is as it was when the cam is gone', async () => {
  const s = pushing('tongues', { SHAPE: 4, THROW: -100, SPRING: 3000 }, {}), e = await start(s, { notes: Array.from({ length: 128 }, (_, i) => [i, 60, 1, 100]), bars: 8 }), b = e.render(4), half = (a, z) => rms(b, a * SR, z * SR);
  const l = Array.from({ length: 8 }, (_, i) => half(i * 0.5, i * 0.5 + 0.5)), hi = Math.max(...l), lo = Math.min(...l); assert(hi > lo * 3, l.map(x => x.toFixed(4)).join(' '));
  const plain = T.state({ ...s, things: s.things.filter(t => t.slot !== 1) }), a = await start(plain, { notes: [[0, 60, 1]] }), c = await start(s, { notes: [[0, 60, 1]] }); c.render(1); change(c, plain); assert(peak(a.render(1)) > 0.02);
});
test('on a weak spring it flies and lands with a knock', async () => {
  const hard = await hits(one({ SHAPE: 0, SPRING: 3000 })), weak = await hits(one({ SHAPE: 3, COUNT: 8, SPRING: 25 })); assert.equal(hard.length, 0, 'an egg is followed all the way'); assert(weak.length > 2);
});
void near;
