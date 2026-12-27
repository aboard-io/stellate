// WHO FOLLOWS THE CHORDS, by what is written (ui/os/doc/lock.js, ui/os/app/chords.js): node tests/follow-fit.test.mjs
// A part that repeats moves with the chords. One that makes the changes itself sounds as written, and follows what is changed later.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const H = createRequire(import.meta.url)('./headless.js').boot(); await H.ready;
const { S88Lock: L, S88C: C, S88: M, S88Ops: O, S88Doc: Doc } = globalThis.window;
const C3 = [60, 64, 67], CHANGES = [C3, [55, 59, 62], [57, 60, 64], [53, 57, 60]], start = JSON.stringify(M.song);
const make = async (bars, { mode = 0, follow = 'DEGREE', len = 64 } = {}) => {
  const s = JSON.parse(start), t = s.tracks.findIndex(x => x.mode === 0);
  Object.assign(s.tracks[t], { name: 'PIANO', mode, follow, div: 1, patterns: [{ name: 'A', len, mangles: [], lanes: [], notes: bars.flatMap((c, b) => c.map(n => M.note({ s: b * 16, n, l: 12, v: 100 }))) }] });
  s.scenes = [{ ...s.scenes[0], pats: s.tracks.map((_, i) => i === t ? 0 : -1) }]; s.sections = [{ scene: s.scenes[0].id, bars: 4 }]; s.key = 0; s.scale = 'MAJOR';
  s.progs = [{ id: s.scenes[0].prog, name: 'CHORDS', chords: [{ deg: 'I', q: 'MAJ', inv: 0, beats: 16 }], home: { deg: 'I', q: 'MAJ', inv: 0, beats: 4 } }];
  Doc.dispatch([O.set([], s)], { history: false }); assert.equal(M.song.tracks[t].name, 'PIANO'); return t;
};
/** what is heard in each bar */
const heard = t => { const tr = M.song.tracks[t], p = tr.patterns[0]; return [0, 1, 2, 3].map(b => p.notes.filter(n => n.s === b * 16 % p.len).map(n => L.follow(M.song, tr, b * 16, n.n))); };
const pcs = l => l.map(c => [...new Set(c.map(n => n % 12))].sort((a, b) => a - b)), notes = t => M.song.tracks[t].patterns[0].notes.map(n => n.n), write = text => C.exec('prog.write', { p: 0, text });
const G = [2, 7, 11], AM = [0, 4, 9], F = [0, 5, 9], CC = [0, 4, 7], EM = [4, 7, 11];

for (const [what, bars, len] of [['one bar of C', [C3], 16], ['C in every bar', [C3, C3, C3, C3], 64]]) {
  const t = await make(bars, { len }), was = notes(t); await write('C G Am F');
  assert.deepEqual(pcs(heard(t)), [CC, G, AM, F], what + ' goes with the chords'); assert.deepEqual(notes(t), was); assert.equal(M.song.tracks[t].follow, 'DEGREE');
}
{ // the changes written out: as they were, on the grid too, and a chord changed later is followed
  const t = await make(CHANGES), was = notes(t); await write('C G Am F'); assert.deepEqual(heard(t), CHANGES, 'not moved twice'); assert.deepEqual(notes(t), was, 'the notes stay where they were written');
  assert.equal(M.song.tracks[t].follow, 'CHORD TONES'); await write('C G Em F'); assert.deepEqual(pcs(heard(t))[2], EM, 'and it follows');
  await C.exec('edit.undo'); await C.exec('edit.undo'); assert.equal(M.song.tracks[t].follow, 'DEGREE', 'one step with the chords'); }
{ // with a tune in it: it sounds the same, to the note, and then moves in the scale
  const tune = CHANGES.map((c, i) => [...c, [74, 72, 71, 72][i]]), t = await make(tune); await write('C G Am F'); assert.deepEqual(heard(t), tune); assert.equal(M.song.tracks[t].follow, 'DEGREE');
  await write('C G Em F'); assert.notDeepEqual(heard(t)[2], tune[2]); assert.deepEqual(heard(t)[3], tune[3]); }
{ // a bass, a note at a time, goes to the root
  const bass = [[36], [43], [45], [41]], t = await make(bass, { mode: 1 }); await write('C G Am F'); assert.deepEqual(heard(t), bass); await write('C G Em F'); assert.equal(heard(t)[2][0] % 12, 4); }
{ // what a hand has set to play as written stays so, until it is asked to follow
  const t = await make([C3, C3, C3, C3], { follow: 'OFF' }); await write('C G Am F'); assert.deepEqual(pcs(heard(t)), [CC, CC, CC, CC]);
  await C.exec('follow.fit', { t }); assert.deepEqual(pcs(heard(t)), [CC, G, AM, F]); }
{ const t = await make(CHANGES, { follow: 'OFF' }); await write('C G Am F'); await C.exec('follow.fit', { t, scale: true }); assert.deepEqual(heard(t), CHANGES); assert.equal(M.song.tracks[t].follow, 'DEGREE'); }
assert.deepEqual(H.errors, []);
console.log('ok: repeated notes go with the chords, and notes that make the changes are not moved twice');
