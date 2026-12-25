// The notes found in a recording, as data (ui/os/doc/sung.js): what is kept, what each edit does, and that a clip cut, trimmed,
// slipped, copied or turned round keeps notes that still fit.   node tests/sung.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), N = require('../ui/os/doc/sung.js'), K = require('../ui/os/doc/clips.js');
const test = (name, fn) => { fn(); console.log('ok   ' + name); };
const RATE = 48000, T = { rate: () => RATE, len: () => RATE * 10 }, C = K.clock({ bpm: 120 });
const note = (a, b, was, more) => ({ a: Math.round(a * RATE), b: Math.round(b * RATE), was, ...more }), sec = f => f / RATE;
const three = () => [note(1, 2, 59.8), note(2, 3, 62.3), note(4, 5, 63.9)];
const chromatic = Array.from({ length: 128 }, (_, n) => n), major = chromatic.filter(n => [0, 2, 4, 5, 7, 9, 11].includes(n % 12));
const clip = more => ({ media: 7, at: 8, lock: 0, ...more, sung: { v: 1, notes: three() } });

test('what is as sung is not written, and nonsense is brought into range', () => {
  assert.deepEqual(N.tidy({ a: 1, b: 9, was: 60, to: 60, drift: 100, vib: 100, bend: 100, gain: 0, throat: 0, start: 1, end: 9 }), { a: 1, b: 9, was: 60 });
  assert.deepEqual(N.tidy({ a: 1.4, b: 9, was: 60, to: 300, drift: -5, vib: 500, gain: 99, throat: -40, junk: 1 }), { a: 1, b: 9, was: 60, to: 127, drift: 0, vib: 200, gain: 24, throat: -12 });
  assert.equal(N.edited(N.tidy({ a: 1, b: 2, was: 60 })), false); assert.equal(N.edited({ a: 1, b: 2, was: 60, vib: 0 }), true);
});
test('a clip’s notes are in order and none is over another; no notes, no field', () => {
  const c = N.put({ media: 1 }, [note(3, 4, 60), note(1, 3.5, 61), note(1.2, 1.4, 62)]);
  assert.deepEqual(c.sung.notes.map(n => [sec(n.a), sec(n.b), n.was]), [[1, 3.5, 61], [3.5, 4, 60]]);
  assert.ok(!('sung' in N.put(c, [])));
});
test('a new listen replaces what it heard and leaves the rest', () => {
  const c = N.found(clip(), [note(1.5, 2.5, 70)], 1 * RATE, 2 * RATE);
  assert.deepEqual(c.sung.notes.map(n => n.was), [70, 63.9]);
});
test('tuning: from as sung to exact, and a note moved by hand keeps its new place', () => {
  const l = three(), half = N.snap(l, [0, 1, 2], chromatic, 50);
  assert.deepEqual(half.map(n => n.to), [59.9, 62.15, 63.95]);
  assert.deepEqual(N.snap(l, [0, 1, 2], chromatic, 0), l); assert.deepEqual(N.snap(l, [0, 1, 2], chromatic).map(N.pitch), [60, 62, 64]);
  assert.deepEqual(N.snap(l, [1], major, 100).map(N.pitch), [59.8, 62, 63.9]);
  assert.equal(N.tuned(l, chromatic), 0); assert.equal(N.tuned(half, chromatic), 50); assert.equal(N.tuned(N.snap(l, [0, 1, 2], chromatic), chromatic), 100);
  const moved = N.change(l, [0], n => ({ ...n, to: 67 })); assert.equal(N.pitch(N.snap(moved, [0], chromatic, 100)[0]), 67); assert.equal(N.pitch(N.snap(moved, [0], chromatic, 0)[0]), 66.8);
  assert.equal(N.snap(l, [0], chromatic, 100, 20)[0].drift, 20);
});
test('the keys of a tuning: quarter tones, a map with a silent key, and a reference that is not 440', () => {
  const quarter = { scale: Array.from({ length: 24 }, (_, i) => (i + 1) * 50), root: 60 }; assert.deepEqual([60, 61, 84, 59].map(n => N.keyPitch(quarter, 0, n)), [60, 60.5, 72, 59.5]);
  const seven = { scale: [200, 400, 500, 700, 900, 1100, 1200], map: [0, -1, 1, -1, 2, 3, -1, 4, -1, 5, -1, 6], size: 12, octave: 7, root: 60 }; assert.deepEqual([60, 61, 62, 72, 71].map(n => N.keyPitch(seven, 0, n)), [60, null, 62, 72, 71]);
  const equal = Array.from({ length: 12 }, (_, i) => (i + 1) * 100); assert.ok(Math.abs(N.keyPitch({ scale: equal, root: 60, ref: 69, hz: 432 }, 0, 69) - 68.6823) < 0.001); assert.equal(N.keyPitch({ scale: equal, keyed: 1 }, 2, 62), 62); assert.equal(N.keyPitch(null, 0, 61), 61);
});
test('steps of a scale go to the next pitch, or the nearest one on the way', () => {
  assert.equal(N.stepped(major, 60, 1), 62); assert.equal(N.stepped(major, 60, -1), 59); assert.equal(N.stepped(major, 59.8, 1), 60); assert.equal(N.stepped(major, 60.2, 1), 62); assert.equal(N.stepped(major, 60.2, -1), 60); assert.equal(N.stepped(major, 127, 3), 127);
});
test('time: a note stops at its neighbours, and a group moves together', () => {
  const l = three(), all = 10 * RATE, at = q => [sec(N.start(q)), sec(N.end(q))];
  assert.deepEqual(at(N.time(l, 1, null, 3.5 * RATE, all)[1]), [2, 3.5]); assert.deepEqual(at(N.time(l, 1, null, 9 * RATE, all)[1]), [2, 4]); assert.deepEqual(at(N.time(l, 1, 0, null, all)[1]), [2, 3]);
  assert.deepEqual(at(N.time(l, 1, 2.9999 * RATE, null, all, 960)[1]), [2.98, 3]);
  assert.deepEqual(N.shift(l, [0, 1], 5 * RATE, all).map(at), [[2, 3], [3, 4], [4, 5]]); assert.deepEqual(N.shift(l, [0], RATE, all), l); assert.deepEqual(at(N.shift(l, [0], -9 * RATE, all)[0]), [0, 1]);
  assert.deepEqual(N.shift(N.shift(l, [2], RATE, all), [2], -RATE, all), l, 'back where it was, it says nothing');
});
test('to the grid: notes that touch go on touching, and none is lost', () => {
  const l = [note(1.1, 1.9, 60), note(1.9, 3, 62), note(4.2, 5, 64)], line = f => Math.round(f / RATE) * RATE, q = N.quantise(l, [0, 1, 2], line, 100, 10 * RATE);
  assert.deepEqual(q.map(n => [sec(N.start(n)), sec(N.end(n))].map(v => +v.toFixed(3))), [[1, 2], [2, 3.1], [4, 4.8]]);
  assert.deepEqual(N.quantise(l, [0, 1, 2], line, 0, 10 * RATE), l);
  const dense = Array.from({ length: 40 }, (_, i) => note(i * 0.2, i * 0.2 + 0.2, 60)), d = N.quantise(dense, dense.map((_, i) => i), line, 100, 10 * RATE, 960);
  d.forEach((n, i) => { assert.ok(N.end(n) > N.start(n)); if (i) assert.ok(N.start(n) >= N.end(d[i - 1]), 'none over another'); });
});
test('cut, joined and forgotten', () => {
  const l = three().map((n, i) => (i === 1 ? { ...n, to: 64, vib: 20 } : n)), cut = N.split(l, 1, 2.25 * RATE, a => (a < 2.1 * RATE ? 62 : 62.5));
  assert.deepEqual(cut.slice(1, 3).map(n => [sec(n.a), sec(n.b), n.was, n.to, n.vib]), [[2, 2.25, 62, 63.7, 20], [2.25, 3, 62.5, 64.2, 20]]);
  assert.equal(N.split(l, 1, 2 * RATE), l, 'not at its edge');
  const back = N.join(cut, [1, 2], () => 62.3); assert.deepEqual(back, l.map(N.tidy)); assert.equal(N.join(l, [0]).length, 2, 'one alone is joined to the next');
  assert.deepEqual(N.remove(l, [0, 2]).map(n => n.was), [62.3]);
  const moved = [{ ...l[0], start: 0.5 * RATE, end: 1.5 * RATE }], halves = N.split(moved, 0, 1.5 * RATE); assert.deepEqual(halves.map(n => [sec(N.start(n)), sec(N.end(n))]), [[0.5, 1], [1, 1.5]]);
});
test('the curve gives the middle pitch and the loudness of a part', () => {
  const curve = { hop: 10, from: 100, semis: [null, 60, 61, 62, null], loud: [-90, -20, -10, -15, -90] };
  assert.equal(N.middle(curve, 100, 150), 61); assert.equal(N.middle(curve, 100, 110), null); assert.equal(N.loudest(curve, 100, 150), -10); assert.equal(N.middle(null, 0, 1), null);
});
test('a clip’s own edits keep its notes, and each half plays its own', () => {
  const c = clip({ from: RATE, len: 5 * RATE }), same = n => assert.deepEqual(n.sung, c.sung);
  const g = K.geo(c, T, C), s = g.place(1.5 * RATE), halves = K.split(c, s, T, C); assert.equal(halves.length, 2); halves.forEach(same);
  const plays = x => { const q = K.geo(x, T, C); return N.played(x, q.from, q.len); };
  assert.deepEqual(plays(c), [0, 1, 2]); assert.deepEqual(plays(halves[0]), [0, 1]); assert.deepEqual(plays(halves[1]), [1, 2]);
  const shorter = K.trimStart(c, g.place(2.5 * RATE), T, C); same(shorter); assert.deepEqual(plays(shorter), [2]);
  same(K.trimEnd(c, g.place(RATE), T, C)); assert.deepEqual(plays(K.trimEnd(c, g.place(RATE), T, C)), [0]);
  same(K.slip(c, 1.5 * RATE, T, C)); assert.deepEqual(plays(K.slip(c, 1.5 * RATE, T, C)), [1, 2]);
  same(K.move(c, 99)); same(K.tidy({ ...c, rev: 1 })); same(K.fit({ ...c }, 100, 0, T, C)); same(K.addMark(c, 2 * RATE, T, C));
  const looped = K.split({ ...c, loops: 3 }, K.geo({ ...c, loops: 3 }, T, C).place(6.5 * RATE), T, C); assert.ok(looped.length > 2); looped.forEach(same);
});
