// The steps on a classic's panel (ui/kit/classic-line.js): a pattern read as steps and written back is the same notes; a
// slid-from note reaches the next; FLOW keeps the pitches in their order through a change of time, and gives them back.
import assert from 'node:assert/strict';
import '../ui/kit/classic-line.js';
const L = globalThis.S88ClassicLine, note = o => ({ p: 100, c: 0, r: 1, o: 0, g: 0, a: 0, ...o });
const pat = { len: 8, notes: [note({ s: 0, n: 36, l: 0.58, v: 96 }), note({ s: 1, n: 48, l: 1, v: 96, a: 1 }), note({ s: 2, n: 39, l: 0.58, v: 96, g: 1 }), note({ s: 4, n: 41, l: 2.58, v: 96 })] };
const s = L.read(pat), text = q => q.map(x => ({ note: x.n + (x.a ? '!' : '') + (x.g ? '/' : ''), hold: '-', rest: '.' }[x.t])).join(' ');
assert.equal(text(s), '36 48! 39/ . 41 - - .'); assert.deepEqual(L.write(s, pat.notes, note), pat.notes, 'the same notes');
// a slide taken out shortens the note before it; put in, it lengthens it
const off = L.write(L.set(s, 2, { g: 0 }), pat.notes, note); assert.equal(off[1].l, 0.58, 'no longer tied'); assert.equal(L.write(L.set(s, 1, { g: 1 }), pat.notes, note)[0].l, 1, 'tied');
// a rest in FLOW moves the pitches after it along, and a note again brings back the one that fell off the end
const a = L.flow(s, 1, 'rest'); assert.equal(text(a.steps), '36 . 48! . 39/ - - .'); assert.equal(a.spare.length, 1); assert.equal(text(L.flow(a.steps, 1, 'note', a.spare).steps), text(s));
assert.equal(text(L.set(s, 1, { t: 'rest' })), '36 . 39/ . 41 - - .', 'without it the others stay');
assert.equal(text(L.set(s, 3, { t: 'note' })), '36 48! 39/ 39 41 - - .', 'a new note has the pitch before it');
assert.equal(text(L.roll(s, 'pitch', 1)), '41 36 48! . 39/ - - .'); assert.equal(text(L.roll(s, 'time', 1)), '. 36 48! 39/ . 41 - -'); assert.equal(text(L.roll(L.roll(s, 'pitch', 1), 'pitch', -1)), text(s));
// a chord's other notes are left alone
const chord = { len: 4, notes: [note({ s: 0, n: 36, l: 1, v: 90 }), note({ s: 0, n: 43, l: 1, v: 90 })] }; assert.deepEqual(L.write(L.set(L.read(chord), 0, { n: 45 }), chord.notes, note).map(q => q.n), [36, 45]);
console.log('classic-line ok');
// a pitch FLOW pushes off the end leaves nothing under the step it was on; a chord under a step stays
{ const flat = [0, 1, 2, 3].map(k => note({ s: k, n: 40 + k, l: 0.58, v: 96 })), r = L.flow(L.read({ len: 4, notes: flat }), 1, 'rest'), out = L.write(r.steps, flat, note);
  assert.deepEqual(out.map(q => [q.s, q.n]), [[0, 40], [2, 41], [3, 42]]); assert.deepEqual(L.write(L.flow(L.read({ len: 4, notes: out }), 1, 'note', r.spare).steps, out, note).map(q => [q.s, q.n]), flat.map(q => [q.s, q.n]));
  const two = [note({ s: 0, n: 40, l: 1, v: 96 }), note({ s: 0, n: 47, l: 1, v: 96 })]; assert.deepEqual(L.write(L.read({ len: 4, notes: two }), two, note).map(q => q.n), [40, 47]); }
