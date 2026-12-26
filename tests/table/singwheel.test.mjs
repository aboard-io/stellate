// The singing wheel, the step gears it stands at, and the needle plate (ui/table/things/singwheel, stepgears, needleplate).
//   node tests/table/singwheel.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, change, table, peak, rms, T, SR } from './harness.mjs';

standard('singwheel', { note: null, silent: {} });

const K = T.kind('singwheel'), set = (k, o) => Object.fromEntries(Object.entries(o).map(([i, x]) => [i, T.asked(T.dial(k, i), x)]));
/** a drive and one singing wheel in its teeth */
const one = (o = {}, drive = {}) => { const s = table([['mainspring', 0, 0, { TICK: 0, ...drive }]], [], { bars: 16 }), t = T.acts.add(s, { kind: 'singwheel', x: 40, y: 0 }); assert.equal(typeof t, 'object', t);
  const u = T.state({ ...t, things: t.things.map(q => (q.kind === 'singwheel' ? { ...q, set: { ...q.set, ...set(K, o) } } : q)) }), slot = u.things.find(q => q.kind === 'singwheel').slot, r = T.rim(T.at(u, slot)) + T.rim(T.at(u, 0)); return T.acts.move(u, { slot, x: r, y: 0 }); };
const part = (a, from, to) => ({ L: a.L.subarray(Math.round(from * SR), Math.round(to * SR)), R: a.R.subarray(Math.round(from * SR), Math.round(to * SR)) });

test('each of the four sings, and only while the leather goes by', async () => {
  for (let k = 0; k < 4; ++k) {
    const e = await start(one({ SINGS: k, COUNT: 32, LEATHER: 50, RING: 0, OCTAVE: 3 })), a = e.render(12), loud = rms(part(a, 2.2, 3.4)); // (at 120, thirty-two steps are four seconds; half of them have leather)
    const name = T.dial(K, 'SINGS').marks[k][1]; assert(loud > 0.003 && peak(a) < 1.2, `${name}: ${loud} ${peak(a)}`);
    const l = Array.from({ length: 40 }, (_, i) => rms(part(a, 4 + i * 0.2, 4.2 + i * 0.2))).sort((p, q) => p - q); assert(l[2] < l[37] * 0.35, `${name}: ${l[2]} ${l[37]}`);
  }
});
test('moved off the wheel, or with the song stopped, it does not sing', async () => {
  assert(peak((await start(one({ TOUCHES: 0 }))).render(3)) < 1e-5); assert(peak((await start(one(), { playing: false })).render(2)) < 1e-5);
});
test('in any blocks, and at any rate, it is the same', async () => {
  for (const SINGS of [0, 2]) { const s = one({ SINGS }), a = (await start(s)).render(2, [128]), b = (await start(s)).render(2, [32, 96, 256]); let most = 0; for (let i = 0; i < a.L.length; ++i) most = Math.max(most, Math.abs(a.L[i] - b.L[i])); assert(most < 2e-5, String(most)); }
});
test('at another arbor of the step gears it turns at that speed', () => {
  let s = T.state({ things: [{ slot: 0, kind: 'stepgears', x: 0, y: 0 }, { slot: 1, kind: 'mainspring', x: 60, y: 0 }], mics: [[-60, -60, 40], [60, -60, 40]] }); s = T.acts.move(s, { slot: 1, x: 9 + T.rim(T.at(s, 0)) + T.rim(T.at(s, 1)), y: 0 });
  s = T.acts.add(s, { kind: 'singwheel', x: -60, y: 0, turn: 180 }); const slot = s.things.at(-1).slot, r = T.rim(T.at(s, slot)) + T.rim(T.at(s, 0)), stand = (i, k) => { const a = i * Math.PI / 3, q = T.acts.move(T.acts.turn(s, { slot, value: i * 60 }), { slot, x: Math.cos(a) * (9 + r) + 0.6, y: Math.sin(a) * (9 + r) + 0.4 }), t = T.trains(q)[slot]; assert(t.root === 1 && Math.abs(t.ratio - k) < 1e-6, `arbor ${i}: ${JSON.stringify(t)}`); };
  stand(3, 1 / 4); stand(2, 1 / 3); stand(4, 1 / 5); stand(5, 1 / 8);
});
test('the drone clock turns, all of it, and what is led through the plate goes from side to side', async () => {
  const p = T.START.find(q => q.id === 'drone-clock'), s = T.state(p), train = Object.values(T.trains(s)), drive = s.things.find(t => t.kind === 'mainspring').slot; assert(train.every(t => t.root === drive && !t.jam), JSON.stringify(train));
  const a = (await start(s, { bpm: 120, bars: 64 })).render(12); assert(peak(a) < 1, String(peak(a))); const lean = Array.from({ length: 30 }, (_, i) => { const q = part(a, 1 + i / 3, 1.3 + i / 3), l = rms({ L: q.L, R: q.L }), r = rms({ L: q.R, R: q.R }); return (l - r) / (l + r); });
  assert(Math.max(...lean) > 0.1 && Math.min(...lean) < -0.1, lean.map(v => v.toFixed(2)).join(' '));
});
/** the same table with a seam every bar and with none: how much of what is heard the seams change, after the second of them */
const seams = async (s, seconds = 7) => { const go = async bars => (await start(T.state({ ...s, bars }), { bpm: 120, bars: 16 })).render(seconds), a = await go(1), b = await go(16), d = { L: a.L.map((v, i) => v - b.L[i]), R: a.R.map((v, i) => v - b.R[i]) }; return rms(part(d, 1, seconds)) / rms(part(b, 1, seconds)); };
test('a round ends and nothing of it is heard: the leather is not lifted, the needle does not leap', async () => {
  for (const SINGS of [0, 2]) { const off = await seams(one({ LEATHER: 100, SINGS })); assert(off < 0.1, `${SINGS}: ${off}`); }
});
test('stopped, it rings out, and then the table sleeps', async () => {
  const e = await start(one({ LEATHER: 100, RING: 0 })); e.render(2); e.call('stop'); const on = e.render(1); assert(peak(on) > 1e-4); e.render(12); let last = null; for (let i = 0; i < 3; ++i) last = e.render(1); assert(peak(last) < 1e-6, String(peak(last)));
  const none = await start(table([['out', 0, 0]]), { playing: false }); none.render(1); const base = none.render(2).ms, now = e.render(2).ms; assert(now < base * 1.6 + 4, `asleep it costs next to nothing: ${now} ms, a bare table ${base}`);
});
test('so high that nothing of it is left, it is silent and does no harm', async () => { const e = await start({ ...one({ OCTAVE: 5, DEGREE: 7 }) }); assert(peak(e.render(2)) < 2); });
test('rung and then so soft for a while that nothing is heard, it still rings when it is let out again', async () => {
  const set_ = LEVEL => one({ SINGS: 1, COUNT: 32, LEATHER: 5, RING: 100, LEVEL }), e = await start(set_(74), { bpm: 30, bars: 16 }); e.render(3); const was = rms(e.render(0.2)); change(e, set_(0)); e.render(1.5); assert(peak(e.render(0.1)) < 1e-4); change(e, set_(74)); e.render(0.3);
  const now = rms(e.render(0.2)); assert(now > was * 0.05, `${was} before, ${now} after`);
});
