// The music box (ui/table/things/comb, src/stellate88/table/Comb.h): pins that pluck a steel comb.
//   node tests/table/comb.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, table, peak, rms, engine, T, SR } from './harness.mjs';

standard('comb', { note: null, silent: {} });

const K = T.kind('comb'), set = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, T.asked(T.dial(K, k), x)]));
const one = (pins, o = {}) => { const s = table([['mainspring', 0, 0, { TICK: 0, BEAT: 0 }]], [], { bars: 8 }), t = T.acts.add(s, { kind: 'comb', x: 16, y: 0 }); return T.state({ ...t, things: t.things.map(q => (q.slot === 1 ? { ...q, pins, set: set({ WORN: 0, ...o }) } : q)) }); };
const hits = async (s, to = 16, song = {}) => { const e = await engine(), l = e.call('tabletopHits', T.spec(s, { bpm: 120, ...song }), 1, 0, to, 120, -1), out = []; for (let i = 0; i < l.length; i += 3) out.push([l[i], l[i + 1], l[i + 2]]); return out.filter(q => q[0] < to - 0.01); };

test('a pin nearer the middle plays a higher note, and all of them are in the scale; the page names the notes that sound', async () => {
  const pins = [[0, 5], [2, 25], [4, 45], [6, 65], [8, 85], [10, 100]];
  for (const [scale, set_] of [['MAJOR', [0, 2, 4, 5, 7, 9, 11]], ['MINOR', [0, 2, 3, 5, 7, 8, 10]]]) for (const DEGREE of [1, 5]) {
    const song = { key: 2, scale }, s = one(pins, { DEGREE, OCTAVE: 4 }), l = await hits(s, 16, song);
    assert.equal(l.length, 6); assert(l.every((q, i) => Math.abs(q[0] - pins[i][0]) < 0.02), l.join(' ')); assert(l.every((q, i) => !i || q[1] > l[i - 1][1]));
    if (globalThis.S88?.SCALES?.[scale]) { assert(l.every(q => set_.includes((q[1] - 2 + 120) % 12)), l.map(q => q[1]).join()); assert.deepEqual(l.map(q => q[1]), pins.map(p => T.noteAt(s.things[1], p[1], song))); }
  }
});
test('it sounds the note it says', async () => {
  const s = one([[0, 50]], { OCTAVE: 4, TEETH: 9, BOX: 30 }), [[, n]] = await hits(s), e = await start(s), b = e.render(1), hz = 440 * 2 ** ((n - 69) / 12);
  const at = f => { let a = 0, c = 0; for (let i = 9600; i < 38400; ++i) { const w = 0.5 - 0.5 * Math.cos((i - 9600) / 28800 * 6.28318); a += b.L[i] * w * Math.cos(6.283185307 * f * i / SR); c += b.L[i] * w * Math.sin(6.283185307 * f * i / SR); } return Math.hypot(a, c); };
  assert(at(hz) > 8 * at(hz * 2 ** (1 / 12)) && at(hz) > 8 * at(hz * 2 ** (-1 / 12)));
});
test('a tooth rings on, and longer when it is asked to; the comb lifted off is still', async () => {
  const tail = async RING => { const b = (await start(one([[0, 40]], { COUNT: 32, RING }))).render(2), of = (a, z) => Math.sqrt(b.L.slice(a * SR, z * SR).reduce((x, y) => x + y * y, 0)); return of(1, 1.4) / of(0.05, 0.3); };
  const short = await tail(5), long = await tail(90); assert(long > short * 5, `${short} ${long}`);
  assert.equal(peak((await start(one([[0, 90], [2, 90]], { HAMMER: 0 }))).render(1)), 0);
});
test('no two plucks alike, every sound of it of a size, the same in any blocks', async () => {
  const many = (await hits(one([[0, 80]]), 96)).map(q => q[2]); assert(new Set(many.map(x => x.toFixed(4))).size >= 5);
  for (const p of K.presets) { const s = one([[0, 20], [4, 60], [8, 95]]), t = T.state({ ...s, things: s.things.map(q => (q.slot === 1 ? { ...q, set: { ...q.set, ...p.set } } : q)) }), b = (await start(t)).render(2); assert(peak(b) > 0.03 && peak(b) < 1.3, `${p.name}: ${peak(b)}`); assert(rms(b) > 0.002); }
  const s = one([[0, 90], [3, 60], [6, 70], [10, 90]]), a = (await start(s)).render(2, [128]), b = (await start(s)).render(2, [32, 96, 256]); let most = 0; for (let i = 0; i < a.L.length; ++i) most = Math.max(most, Math.abs(a.L[i] - b.L[i])); assert(most < 2e-6, String(most));
});
