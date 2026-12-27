// What sounds beside the open piano sets its open strings going, through the air (World::heard; PreparedPiano.h, EARS).
//   node tests/table/piano-air.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { start, table, rms, db, peak, T, SR } from './harness.mjs';

const lev = (b, from, till) => db(rms(b, Math.round(from * SR), Math.round(till * SR))), hz = n => 440 * 2 ** ((n - 69) / 12);
const much = (b, f, from, secs = 1.2) => { let re = 0, im = 0; const n = Math.round(secs * SR), at = Math.round(from * SR); for (let i = 0; i < n; ++i) { const w = 1 - Math.cos(2 * Math.PI * i / n), a = 2 * Math.PI * f * i / SR; re += w * b.L[at + i] * Math.cos(a); im += w * b.L[at + i] * Math.sin(a); } return db(Math.hypot(re, im) / n); };
/** the piano beside something that sounds: only the piano is heard, and no string leads to it. held: keys put down without a hammer */
const beside = async (set = {}, { kind = 'trombone', what = { BREATH: 85, SWING: 0 }, at = [0, 61, 150], held = [], note = 46, secs = 3.2, more = {} } = {}) => {
  const on = kind === 'in' ? 2 : 1, s = table([['piano', 0, 0, { LID: 66.7, LOUD: 100, ...set }], [kind, at[0], at[1], what, at[2] || 0], ['out', 0, -190]], [[0, 0, 2, 0, 100], [1, 0, 2, 0, 0]], { from: 'KEYS', chosen: on, ...more });
  if (held.length) s.things[0].roll = { name: 'x', length: 64, notes: held.flatMap(n => [0, n, 60, 4]) };
  return (await start(T.state(s), { notes: [[4, note, 8, 118]] })).render(secs); // (from 0.5 s to 1.5 s)
};

test('a trombone played into the open piano: its strings ring when it stops, and with the dampers down they do not', async () => {
  const [open, damped] = await Promise.all([beside({ PEDAL: 100 }), beside()]), a = lev(open, 1.7, 2.2), b = lev(damped, 1.7, 2.2); console.log(`  after a loud Bb2: ${a.toFixed(1)} dB, and ${b.toFixed(1)} with the pedal up`);
  assert(a > -55, 'it is heard'); assert(a - b > 30); assert(much(open, hz(46), 1.7) - much(open, hz(48), 1.7) > 25, 'the strings that have its notes');
});
test('played into a chord that is held without a sound, only that chord answers', async () => {
  const held = [46, 53, 58, 62], [chord, other] = await Promise.all([beside({}, { held }), beside({}, { held: [48, 52, 55, 59] })]);
  assert(much(chord, hz(46), 1.7) > -80 && much(chord, hz(58), 1.7) - much(chord, hz(55), 1.7) > 40); assert(lev(chord, 1.7, 2.2) - lev(other, 1.7, 2.2) > 15, 'and one that has none of its notes hardly does');
});
test('less with the lid shut, and from across the table', async () => {
  const PEDAL = 100, [open, shut, far] = (await Promise.all([beside({ PEDAL }), beside({ PEDAL, LID: 0 }), beside({ PEDAL }, { at: [0, 260, 150] })])).map(b => lev(b, 1.7, 2.2)); console.log(`  open ${open.toFixed(1)}, shut ${shut.toFixed(1)}, far off ${far.toFixed(1)} dB`);
  assert(open - shut > 5); assert(open - far > 7);
});
test('anything can do it: a clarinet, a snare, and what the track plays', async () => {
  for (const [kind, what, note] of [['clarinet', {}, 58], ['snare', {}, 60], ['in', {}, 53]]) { const [a, b] = (await Promise.all([beside({ PEDAL: 100 }, { kind, what, note, at: [0, 75, 0], more: kind === 'in' ? { from: 'SOUND', chosen: 0 } : {} }), beside({}, { kind, what, note, at: [0, 75, 0], more: kind === 'in' ? { from: 'SOUND', chosen: 0 } : {} })])).map(b => lev(b, 1.8, 2.3)); console.log(`  ${kind} ${a.toFixed(1)}, pedal up ${b.toFixed(1)} dB`); assert(a > -85 && a - b > 12, kind); }
});
test('pianos, harps, a cello and a guitar that all hear each other fall silent, at every lid and level', async () => {
  await Promise.all([[0, 100], [66.7, 100], [100, 50]].map(async ([LID, LOUD]) => {
    const piano = { PEDAL: 100, LID, LOUD }, harp = { HEARS: 100, RINGS: 100, WEIGHT: 0, KEYS: 0 }, s = table([['piano', 0, 0, piano], ['piano', 0, 160, piano, 180], ['harp', 60, 80, harp], ['harp', -90, 85, harp], ['cello', 105, 60, { LOUD: 100, RING: 100 }], ['guitar', -110, 45, { LOUD: 100, RING: 100 }], ['in', 150, 80], ['out', 0, -190]], [[0, 0, 5, 0], [1, 0, 5, 0]], { from: 'SOUND', chosen: 0 });
    const e = await start(T.state(s), { notes: [[0, 46, 4]] }), a = e.render(1), b = e.render(2), c = e.render(3); assert(peak(a) > 1e-4 && peak(a) < 4); assert(rms(c) < rms(b) * 0.7, `lid ${LID}: ${db(rms(b)).toFixed(1)}, then ${db(rms(c)).toFixed(1)} dB`);
  }));
});
test('Trombone into the piano: the pedal is down, and in the rests the piano is what one hears', async () => {
  const q = T.START.find(x => x.id === 'trombone-piano'), go = async PEDAL => { const s = structuredClone(q); s.things[0].set.PEDAL = PEDAL; return (await start(T.state(s), { notes: q.riff.notes.map(([at, n, l, v]) => [at, n, l, v]), bpm: q.brings.bpm, bars: 8 })).render(7); };
  const [a, b] = await Promise.all([go(100), go(0)]), rest = 5 * 60 / 66 / 4 + 0.35; console.log(`  the first rest: ${lev(a, rest, rest + 1).toFixed(1)} dB, under a horn at ${lev(a, 0.3, 1).toFixed(1)}; pedal up ${lev(b, rest, rest + 1).toFixed(1)}`);
  assert(lev(a, rest, rest + 1) > -58); assert(lev(a, rest, rest + 1) - lev(b, rest, rest + 1) > 25); assert(peak(a) < 1);
});
