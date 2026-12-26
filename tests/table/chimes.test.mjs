// The wind chimes (ui/table/things/chimes, src/stellate88/table/Chimes.h).
//   node tests/table/chimes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, table, change, peak, engine, T, SR } from './harness.mjs';

standard('chimes', { note: null, silent: { BREEZE: 0 }, set: { BREEZE: 80 } });

const K = T.kind('chimes'), v = (id, x) => T.asked(T.dial(K, id), x), set = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, v(k, x)]));
const hits = async s => { const e = await engine(), l = e.call('tabletopHits', T.spec(s, { bpm: 120 }), 0, 0, 240, 120, -1), out = []; for (let i = 0; i < l.length; i += 3) out.push([l[i], l[i + 1], l[i + 2]]); return out; };
const at = (b, f) => { let a = 0, c = 0; for (let i = 4800; i < 43200; ++i) { const w = 0.5 - 0.5 * Math.cos((i - 4800) / 38400 * 6.28318); a += b.L[i] * w * Math.cos(6.283185307 * f * i / SR); c += b.L[i] * w * Math.sin(6.283185307 * f * i / SR); } return Math.hypot(a, c); };
test('a wider window makes more of it, and no window none', async () => {
  const n = []; for (const BREEZE of [0, 25, 90]) n.push(await hits(table([['chimes', 0, 0, set({ BREEZE })]], [], { bars: 32 })));
  assert.equal(n[0].length, 0); assert(n[1].length > 5 && n[2].length > 1.5 * n[1].length, n.map(l => l.length).join());
  assert(new Set(n[2].map(h => h[1])).size >= 5, 'it reaches nearly all the tubes'); assert(new Set(n[2].map(h => h[2].toFixed(3))).size > 20, 'and no two blows are alike');
});
test('a fan stirs it with the window shut', async () => {
  const s = far => table([['chimes', 0, 0, set({ BREEZE: 0 })], ['fan', far ? -400 : -45, 0, { SPEED: 60 }]]); assert((await hits(s(false))).length > 10); assert((await hits(s(true))).length < 5);
});
test('a key strikes the tube that is nearest, with that note', async () => {
  const s = table([['chimes', 0, 0, set({ BREEZE: 0, TUNED: 0, OCTAVE: 4 })]], [], { from: 'KEYS' }), b = (await start(s, { notes: [[0, 64, 2]] })).render(1), hz = 440 * 2 ** (-5 / 12);
  assert(at(b, hz) > 6 * at(b, hz * 2 ** (1 / 12)), 'the E');
});
test('the sail drawn aside and let go swings back through the tubes', async () => {
  const s = table([['chimes', 0, 0, set({ BREEZE: 0, HAND: 0 })]]), e = await start(s); assert(peak(e.render(0.5)) < 1e-6);
  change(e, T.acts.set(s, { slot: 0, key: 'HAND', value: 100 })); e.render(1); const x = e.status().tabletop.things[0][3]; assert(x > 2, 'it is held aside: ' + x);
  change(e, s); let least = 9; for (let i = 0; i < 20; ++i) { e.render(0.05); least = Math.min(least, e.status().tabletop.things[0][3]); } assert(least < -0.5, 'it swings past the middle: ' + least);
});
