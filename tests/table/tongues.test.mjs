// The steel tongues (ui/table/things/tongues, src/stellate88/table/Tongues.h).
//   node tests/table/tongues.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, table, change, peak, rms, engine, T, SR } from './harness.mjs';

standard('tongues', { note: null, silent: {}, edge: 25 });

const K = T.kind('tongues'), v = (id, x) => T.asked(T.dial(K, id), x), set = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, v(k, x)]));
// (a finger drawn over them is meant to be heard: its dial has an edge)
const N = [57, 60, 62, 64, 67, 69];
test('a key plays the tongue that is nearest, and it sounds that note', async () => {
  const s = table([['tongues', 0, 0, set({ TUNED: 0, OCTAVE: 4 })]], [], { from: 'KEYS' }), e = await start(s, { notes: [[0, 60, 2]] }), b = e.render(1);
  const at = f => { let a = 0, c = 0; for (let i = 4800; i < 43200; ++i) { const w = 0.5 - 0.5 * Math.cos((i - 4800) / 38400 * 6.28318); a += b.L[i] * w * Math.cos(6.283185307 * f * i / SR); c += b.L[i] * w * Math.sin(6.283185307 * f * i / SR); } return Math.hypot(a, c); }, hz = 440 * 2 ** (-9 / 12);
  assert(at(hz) > 6 * at(hz * 2 ** (1 / 12)), 'middle C'); void N;
});
test('a finger drawn across strikes them one after the other', async () => {
  const s = table([['tongues', 0, 0, { SWEEP: 0 }]]), e = await start(s); assert(peak(e.render(0.5)) < 1e-6); let most = 0, seen = 0;
  for (let i = 1; i <= 20; ++i) { change(e, T.acts.set(s, { slot: 0, key: 'SWEEP', value: i * 5 })); e.render(0.05); const t = e.status().tabletop.things[0].slice(3, 11); seen = Math.max(seen, t.filter(x => x > 0.05).length); most = Math.max(most, ...t); }
  assert(seen >= 4, 'several are still ringing: ' + seen); assert(most > 0.2);
});
test('an arm on a belt strikes eight to a turn, and more with more fingers', async () => {
  const s = ARMS => T.state({ ...table([['mainspring', 0, 0, { TICK: 0 }], ['tongues', 40, 0, set({ ARMS })]], [[0, 0, 1, 0, 100, 1]], { bars: 8 }) }), e = await engine(), n = async ARMS => (await engine()).call('tabletopHits', T.spec(s(ARMS), { bpm: 120 }), 1, 0, 40, 120, -1).length / 3; void e;
  const a = await n(1), b = await n(3); assert(Math.abs(a - 32) <= 2, 'four turns: ' + a); assert(b > 2.5 * a);
});
test('a marble that falls on it is heard, water sinks it', async () => {
  const s = table([['tongues', 0, 0, {}]]), e = await start(s, { notes: [[0, 60, 1]] }), dry = e.render(1), f = await start(T.acts.pour(s, { x: 6, y: 0, grams: 40 }), { notes: [[0, 60, 1]] }), wet = f.render(1); let d = 0; for (let i = 0; i < dry.L.length; ++i) d = Math.max(d, Math.abs(dry.L[i] - wet.L[i])); assert(d > 0.01);
});
