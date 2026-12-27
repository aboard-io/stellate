// Reference harmonies, independent of the reader. Each | is a printed bar, each
// word an equal share of it. Count a bar only if all its beats agree.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import headless from './headless.js';

const scores = [
  ['greensleeves', 12, 12, 'Am | C | G | G/B | Am | F | E | E | Am | C | G | G/B | Am | E | Am | Am'],
  ['bach-prelude-c', 0, 16, 'C | Dm7/C | G7/B | C | Am/C | D7/C | G/B | Cmaj7/B | Am7 | D7 | G | C#dim7/G'],
  ['chopin-prelude-4', 4, 16, 'Em/G | B7sus4/F# B7/F# | B7b5/F Bm7b5/F | E7 Em7 | Am7/E F#m7b5/E | F#m7b5/E D#dim7 | D7 | Dm7 Bm7b5/D'],
  ['beethoven-fur-elise', 6, 6, 'E7 | Am | E | Am | E7 | Am | E | Am'],
  ['satie-gymnopedie-1', 0, 12, 'Gmaj7 | Dmaj7 | Gmaj7 | Dmaj7 | Gmaj7 | Dmaj7 | Gmaj7 | Dmaj7'],
];

// These three scores aren't in the library. Analytical sketches only, no
// melody. The bass and upper pitch classes are inputs, separate from the labels.
const reductions = [
  ['Canon in D', 2, 'MAJOR', 'D A | Bm F#m | G D | G A | D A | Bm F#m | G D | G A',
    '2:69 9:14 | 11:26 6:91 | 7:b2 2:69 | 7:b2 9:14 | 2:69 9:14 | 11:26 6:91 | 7:b2 2:69 | 7:b2 9:14'],
  ['Prelude 20', 0, 'MINOR', 'Cm Fm G7 Cm | Ab Db Eb7 Ab | G C7 Fm G7 | Cm Fm G7 Cm | Cm G/B Cm7/Bb F/A | Ab Eb/G F#dim7 G | Cm G/B Cm7/Bb F/A | Ab Fm G7 Cm',
    '0:037 5:508 7:b25 0:370 | 8:803 1:158 3:7a1 8:038 | 7:b27 0:47a 5:085 7:b25 | 0:370 5:085 7:b25 0:037 | ' +
    '0:370 11:27b 10:037 9:059 | 8:038 7:3a7 6:903 7:b27 | 0:370 11:27b 10:037 9:059 | 8:038 5:085 7:b25 0:370'],
  ['Moonlight I', 1, 'MINOR', 'C#m | C#m7/B | A D/F# | C#m/G# G#7 | C#m | C#m7/B | E B7/D# | E',
    '1:814 | 11:814 | 9:914 6:926 | 8:814 8:036 | 1:814 | 11:814 | 4:8b4 3:69b | 4:8b4'],
];
const H = headless.boot(); await H.ready;
const { S88: M, S88App: A, S88C: C, S88Spl: Spl, S88Doc: Doc, S88Chords: X } = window;
function check(id, song, chords, start, bar, text) {
  const expected = text.split(' | '), misses = [];
  let end = 0;
  const spans = chords.map(c => ({ c, to: end += c.beats * 4 }));
  for (const [i, words] of expected.entries()) {
    const want = words.split(' ').map(w => { const c = X.one(w, song); assert(c, w); return c; });
    const got = Array.from({ length: bar }, (_, j) => spans.find(x => x.to > start + i * bar + j).c);
    if (!got.every((c, j) => {
      const w = want[Math.floor(j * want.length / bar)];
      return X.rootPc(c, song) === X.rootPc(w, song) && c.q === w.q && (c.inv || 0) === w.inv && !c.bass;
    })) misses.push((i + 1) + '=' + [...new Set(got.map(c => X.symbol(c, song)))].join(' '));
  }
  console.log(id, (expected.length - misses.length) + '/' + expected.length, misses.join(', '));
  return 1 - misses.length / expected.length;
}
const results = [];
for (const [id, start, bar, text] of scores) {
  await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
  Doc.begin();
  try { const r = await Spl.run(fs.readFileSync(new URL('../ui/spl/scores/' + id + '.spl', import.meta.url), 'utf8'), A.splHost); assert(r.ok, r.error); }
  finally { Doc.end(); }
  const song = M.song, found = window.S88Piece.findChords(song, start % bar);
  results.push(check(id, song, found, start, bar, text));
  const saved = window.S88Piece.withChords(song, found);
  assert.deepEqual(song.progs, saved.progs, id + ': regenerate with --chords');
  assert.deepEqual(song.scenes, saved.scenes);
  if (id === 'greensleeves') {
    const lock = t => window.S88Lock.chordAt(song, t).chord.root;
    assert.deepEqual([8, 12, 24, 84, 96, 108, 204, 396].map(lock), [9, 9, 0, 4, 4, 9, 0, 9]);
  }
}
for (const [id, key, scale, text, sketch] of reductions) {
  const notes = [];
  let s = 0;
  for (const bar of sketch.split(' | ')) {
    const cells = bar.split(' '), l = 16 / cells.length;
    for (const cell of cells) {
      const [bass, upper] = cell.split(':');
      notes.push({ s, l, n: 36 + Number(bass) });
      const broken = id !== 'Prelude 20';
      [...upper].forEach((p, j) => notes.push({ s: s + (broken ? j * l / 3 : 0), l: broken ? l / 3 : l, n: 60 + parseInt(p, 12) }));
      s += l;
    }
  }
  assert.equal(s, 16 * text.split(' | ').length);
  const song = { key, scale };
  results.push(check(id + ' (reduction)', song, X.readHarmony(notes, song, s), 0, 16, text));
}
assert(results.every(r => r >= 0.5));
assert(results.reduce((a, x) => a + x, 0) / results.length >= 0.85);

// A held pedal under a new triad. Empty bars and a single melodic note
// can't justify a further change.
const block = (s, l, ...pitches) => pitches.map(n => ({ s, l, n }));
const key = { key: 0, scale: 'MAJOR' };
const pedal = X.readHarmony([...block(0, 32, 36), ...block(0, 16, 60, 64, 67), ...block(16, 16, 59, 62, 67), ...block(32, 1, 69)], key, 64);
assert.deepEqual(pedal.map(c => [X.symbol(c, key), c.beats]), [['C', 4], ['G/C', 12]]);
const jig = X.readHarmony([...block(0, 6, 48, 52, 55), ...block(6, 6, 43, 47, 50)], key, 12, { bar: 12, beat: 6 });
assert.deepEqual(jig.map(c => [c.root, c.beats]), [['C', 1.5], ['G', 1.5]]);

const run = [60, 62, 64, 65, 67, 69, 71, 72].map((n, i) => ({ s: 16 + 2 * i, n, l: 2 }));
assert.deepEqual(X.readHarmony([...block(0, 16, 41, 45, 48), ...run], key, 32).map(c => [c.root, c.beats]), [['F', 8]]);
const arpeggios = [60, 64, 67, 64, 55, 59, 62, 59].map((n, i) => ({ s: 2 * i, n, l: 2 }));
assert.deepEqual(X.readHarmony(arpeggios, key, 16).map(c => [c.root, c.beats]), [['C', 2], ['G', 2]]);

// An actual MIDI import through the command graph, and a single undo.
await C.exec('song.init', {}, { confirmed: true });
assert(!C.when('prog.find', {}) && C.whyNot('prog.find', {}));
const notes = [...block(0, 8, 48, 52, 55), ...block(8, 8, 41, 45, 48), ...block(16, 16, 43, 47, 50, 53), ...block(32, 16, 48, 52, 55)];
const bytes = window.S88MidiFile.write({ name: 'Changes', end: 12, marks: [], tempos: [{ t: 0, bpm: 120 }], keys: [{ t: 0, fifths: 0 }], meters: [{ t: 0, num: 4, den: 4 }],
  parts: [{ name: 'Keys', program: 0, notes: notes.map(x => ({ t: x.s / 4, n: x.n, d: x.l / 4, v: 90 })) }] });
await C.exec('song.import', { name: 'chords.mid', data: Buffer.from(bytes).toString('base64') });
assert(C.when('prog.find', {}));
assert(!C.when('prog.find', { pickup: 5 }));
const before = structuredClone(M.song), mark = Doc.history.length;
await C.exec('prog.find', {});
assert.equal(Doc.history.length, mark + 1);
assert.deepEqual(M.song.tracks, before.tracks);
assert.deepEqual(M.song.sections, before.sections);
assert.deepEqual(M.song.progs[0].chords.map(c => X.symbol(c, M.song)), ['C', 'F', 'G7', 'C']);
await C.exec('edit.undo');
assert.deepEqual(M.song, before);
process.exit(0);
