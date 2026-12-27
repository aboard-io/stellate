// A typed line of chords, read and written: every kind of chord comes back as it was, the bars are the song's, and a slip is named.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const H = createRequire(import.meta.url)('./headless.js').boot(); await H.ready;
const { S88: M, S88Chords: T, S88C: C } = window, C4 = { key: 0, scale: 'MAJOR' };
const of = (t, s = C4, o) => { const r = T.read(t, s, o); assert(!r.error, t + ': ' + r.error); return r.chords.map(c => [T.symbol(c, s), c.beats].join(' ')); };

assert.deepEqual(of('C Am F G'), ['C 4', 'Am 4', 'F 4', 'G 4']);
assert.deepEqual(of('C | Am F | G@3 D |'), ['C 4', 'Am 2', 'F 2', 'G 3', 'D 1']);
assert.deepEqual(of('C@2 Am*2 %'), ['C 8', 'Am 4', 'Am 4', 'Am 4']);
assert.deepEqual(of('(C | Am F)*2 | %'), ['C 4', 'Am 2', 'F 2', 'C 4', 'Am 2', 'F 2', 'Am 2', 'F 2']);
assert.deepEqual(of('am, dm - g7 → c'), ['Am 4', 'Dm 4', 'G7 4', 'C 4']); // (pasted, or typed with a thumb)
assert.deepEqual(of('ii7 V7 Imaj7 bVII viio'), ['ii7 4', 'V7 4', 'Imaj7 4', 'bVII 4', 'viio 4']);
assert.deepEqual(of('C | Am F', C4, { bar: 3 }), ['C 3', 'Am 1.5', 'F 1.5']);
assert.deepEqual(of('C Am F', C4, { bar: 3 }).map(x => x.split(' ')[1]), ['3', '3', '3']);
assert.equal(T.read('C Am F | G', C4, { bar: 4 }).chords.reduce((v, c) => v + c.beats, 0), 8); // (three in a bar come out whole)
// as people jot them down
const beats = (t, o) => T.read(t, C4, o).chords.map(c => c.beats);
assert.deepEqual(of('C [Am F] G'), ['C 4', 'Am 2', 'F 2', 'G 4']); // (a bar that two share, as in the notes of the REPL)
assert.deepEqual(of('C - Em7 - Dsus4 D (x2)'), [...Array(2)].flatMap(() => ['C 4', 'Em7 4', 'Dsus4 2', 'D 2']));
assert.deepEqual(beats('C(3) G/B(2) | Am(3) F(2)', { bar: 5 }), [3, 2, 3, 2]); assert.deepEqual(beats('G / A / | D / / /'), [2, 2, 4]);
assert.deepEqual(beats('Cm (2) Ab (2)'), [8, 8]); assert.deepEqual(of('|: C | F :| G'), ['C 4', 'F 4', 'C 4', 'F 4', 'G 4']);
assert.deepEqual(beats('F#m — D —'), [8, 8]); assert.deepEqual(beats('C - - - | F - G -'), [4, 2, 2]);
const song = T.read('Verse: F#m — D — // Chorus: A | E | Bm D', C4); assert.deepEqual(song.parts, [{ name: 'Verse', from: 0, to: 2 }, { name: 'Chorus', from: 2, to: 6 }]); assert.equal(song.bars, 7);
assert.deepEqual(T.read('[A] C F [B] G', C4).parts.map(p => p.name), ['A', 'B']); assert.equal(T.read('V: (C5 F5)x2 // C: G5 C5', C4).bars, 6);
assert.match(T.read('(C Am', C4).error, /bracket/);
const low = T.read('C/E C/G C/D G7/F', C4).chords; assert.deepEqual(low.map(c => [c.inv, c.bass]), [[1, undefined], [2, undefined], [0, 'D'], [3, undefined]]);

// (figures under a numeral, with a line between them or none)
for (const [a, b] of [['V6/5', 'V65'], ['V4/3', 'V43'], ['V4/2', 'V42'], ['I6/4', 'I64'], ['ii\u00f86/5', 'ii\u00f865'], ['vii\u00b04/2', 'vii\u00b042']]) { const [x, y] = [a, b].map(t => T.read(t, C4).chords[0]); assert(y.inv, b); assert.deepEqual(x, y, a); }
assert.equal(T.read('I6/9', C4).chords[0].inv, 0);

// every kind, by letter and by degree, there and back
for (const q of Object.keys(M.CHORD_TONES)) for (const c of [{ root: 'F#', q }, { deg: 'II', q }, { deg: 'bVI', q }]) {
  const t = T.symbol(c, C4), [b] = T.read(t, C4).chords; assert(b, q + ' as ' + t); assert.deepEqual([b.root, b.deg, String(b.q)], [c.root, c.deg, q], t);
}
// a line is the same after it was written and read again
for (const [t, bar] of [['C Am F G', 4], ['C | Am F | G@3 D', 4], ['C@2 Am', 4], ['C | Am F', 3], ['C/E Gsus4 | F', 4], ['C@1.5 F@0.5 G', 4]]) {
  const a = T.read(t, C4, { bar }).chords, b = T.read(T.write(a, C4, { bar }), C4, { bar }).chords; assert.deepEqual(b, a, t + ' > ' + T.write(a, C4, { bar }));
}
// what is wrong is named, with its place, and nothing is guessed
for (const [t, word, at] of [['C Jm F', 'Jm', 2], ['C Am@x', 'Am@x', 2], ['% C', '%', 0], ['C Xzz', 'Xzz', 2]]) { const r = T.read(t, C4); assert.deepEqual([r.word, r.at, r.chords.length], [word, at, 0], t); assert(r.error); }
assert.equal(T.read('', C4).chords.length, 0);

// the command: in the song's bars, with what a hand had made kept, one step to undo, and what goes with it
const now = () => M.song.progs[0].chords;
assert((await C.run('prog.write', { p: 0, text: 'C Am F G' })).ok);
await C.exec('chord.pedal', { p: 0, i: 1, note: 'E' }); const held = now()[1].pedal; assert(held);
assert((await C.run('prog.write', { p: 0, text: 'Dm C Am F G' })).ok);
assert.deepEqual(now()[2].pedal, held, 'the held bass stays with its chord'); assert(!now()[1].pedal);
const before = JSON.stringify(now()), no = await C.run('prog.write', { p: 0, text: 'C Jm' });
assert.equal(no.ok, false); assert.match(no.why, /Jm is not a chord/); assert.equal(JSON.stringify(now()), before);
assert((await C.run('prog.write', { p: 0, text: 'C F G C' })).ok);
assert.equal(C.help.next({ most: 1 })[0].command, 'prog.loop'); assert(C.help.find('type a chord progression').slice(0, 3).some(x => x.id === 'prog.write'));

// under the hand: a sus chord and a degree stay what they are in the piano editor
await C.run('score.begin', { meter: '3/4', key: 'G', bars: 4 }); assert((await C.run('score.under', { bars: '1-4', chords: 'G Dsus4 D7 G' })).ok);
assert.equal(T.write(M.song.progs.find(p => p.id === M.song.scenes[0].prog).chords, M.song, { bar: 3 }), 'G Dsus4 D7 G');
assert.deepEqual((await C.run('prog.write', { text: 'I | IV V | I' })).ok && M.song.progs.find(p => p.id === M.song.scenes[0].prog).chords.map(c => c.beats), [3, 1.5, 1.5, 3]);
// named parts are written for the song's own parts, and the other parts keep what they had
await C.run('scene.rename', { i: 0, value: 'Verse' }); await C.run('section.add', { name: 'Chorus' });
const lineOfPart = name => T.write(M.song.progs.find(p => p.id === M.song.scenes.find(x => x.name.toLowerCase() === name).prog).chords, M.song, { bar: 3 });
assert.equal((await C.run('prog.write', { text: 'V: Em C // C: G D' })).ok, true); assert.deepEqual([lineOfPart('verse'), lineOfPart('chorus')], ['Em C', 'G D']);
assert.match((await C.run('prog.write', { text: 'Coda: G' })).why, /no part called Coda/); assert.deepEqual([lineOfPart('verse'), lineOfPart('chorus')], ['Em C', 'G D']);
// every kind of chord there is. What people write, and the notes it has: the lists two others drew up unseen, and the odd cases
const notesOf = w => { const r = T.read(w, C4); assert(!r.error, w + ': ' + r.error); assert.equal(r.chords.length, 1, w); return M.chordTones(r.chords[0].q).join(' '); };
for (const line of `Cmaj9 0 4 7 11 14|C\u03949 0 4 7 11 14|C\u0394 0 4 7 11|C-7 0 3 7 10|Cm(maj7) 0 3 7 11|C-\u03947 0 3 7 11|Cdim7 0 3 6 9|C\u00b07 0 3 6 9|C\u00f8 0 3 6 10|C\u00f89 0 3 6 10 14|Ch7 0 3 6 10|C+7 0 4 8 10
C6/9 0 4 7 9 14|C69#11 0 4 7 9 14 18|Cm6/9 0 3 7 9 14|C7sus4 0 5 7 10|C9sus4 0 5 7 10 14|C13sus4 0 5 7 10 14 21|C7sus4b9 0 5 7 10 13|Csus2sus4 0 2 5 7|C7b5 0 4 6 10|C7#5 0 4 8 10|C7b9 0 4 7 10 13|C7(b9) 0 4 7 10 13
C7#9 0 4 7 10 15|C7b5#9 0 4 6 10 15|C7(b9,#11) 0 4 7 10 13 18|C7(#11, b9) 0 4 7 10 13 18|C13b9#11 0 4 7 10 13 18 21|C7(b9,#9) 0 4 7 10 13 15|C7alt 0 4 8 10 15|Cm11 0 3 7 10 14 17|Cm13 0 3 7 10 14 21|Cmaj9#11 0 4 7 11 14 18
C(no3) 0 7|C7(no3) 0 7 10|C(b5) 0 4 6|C7-5 0 4 6 10|Cadd2 0 2 4 7|Cadd9 0 4 7 14|Cm(add9) 0 3 7 14|Cadd11 0 4 7 17|C5(add8) 0 7 12|Cquartal 0 5 10 15|Ccluster 0 1 2|C{0,1,6} 0 1 6|C{0 1 6} 0 1 6|Cn 0 3.5 7|C{4:5:6:7} 0 3.86 7.02 9.69
D\\C 0 4 7 14 18 21|F#\\C 0 4 7 18 22 25|Lam 0 3 7|Do7 0 3 6 9|Dom7 0 3 7 10|Sol 0 4 7|R\u00e9m7 0 3 7 10`.split(/[|\n]/)) { const [, w, l] = /^(\S+(?: b9\)| 1 6\})?) (.*)$/.exec(line); assert.equal(notesOf(w), l, w); }
// as degrees: borrowed for the next chord, the old names, figures, and numbers
assert.deepEqual(of('V7/V viio7/ii Ger6 It6 N6 V65 I64 V7b9 iiø7 iim7b5').map(x => x.split(' ')[0]), ['II7', '#io7', 'bVI7', 'bVI7(no5)', 'bII/F', 'V7/B', 'I/G', 'V7b9', 'iim7b5', 'iim7b5']);
assert.deepEqual(of('1 5 6- 4 | 1maj7 b7').map(x => x.split(' ')[0]), ['I', 'V', 'vi', 'IV', 'Imaj7', 'bVII']); assert.deepEqual(of('Do Lam Fa Sol7'), ['C 4', 'Am 4', 'F 4', 'G7 4']); assert.deepEqual(of('Hm F#7').map(x => x.split(' ')[0]), ['Bm', 'F#7']);
// whatever notes a chord has, what is written of it is read as the same notes: 5000 by chance, by letter and by degree
let dice = 88; const roll = n => (dice = (dice * 1103515245 + 12345) & 0x7fffffff) % n;
for (let k = 0; k < 5000; ++k) {
  const q = T.kindOf([0, ...Array.from({ length: 1 + roll(7) }, () => 1 + roll(k % 3 ? 22 : 40))]); if (!M.chordTones(q)) continue;
  for (const c of [{ root: 'Bb', q }, { deg: 'II', q }]) { const t = T.symbol(c, C4), r = T.read(t + ' F', C4), [b] = r.chords; assert(b, q + ' as ' + t + ': ' + r.error); assert.deepEqual([b.root, b.deg, b.q], [c.root, c.deg, q], t); }
}
// the song keeps it, plays it and says what it is
assert((await C.run('prog.write', { p: 0, text: 'Ebmaj9 Bb13sus4 Bb7b9 Cm11 Eb7sus4 D\\C' })).ok); assert.equal(T.write(now(), C4, { bar: 3 }), 'Ebmaj9 Bb13sus4 Bb7b9 Cm11 Eb7sus4 D\\C');
assert.deepEqual(window.S88Schema.check(window.S88Schema.song, M.song).filter(e => /prog/.test(e)), []); assert.deepEqual(M.chordPcs(now()[2]).tones, [0, 4, 7, 10, 13]);
assert.equal(T.family('0 3 6 9').name, 'dim'); assert(T.family('0 4 8 10 15').dominant); assert(!T.family('0 5 7 10').minor);
// one bar shared by its chords stays one bar, however it was drawn; a figure turns a numeral's triad; a flat seventh is the plain one
const long = t => T.read(t, C4).chords.map(c => c.beats).join(' '), kinds = t => T.read(t, C4).chords.map(c => M.chordTones(c.q).join(' ') + ' ' + (c.inv || 0)).join(' | ');
for (const t of ['[C G]', '| C G |']) { assert.equal(long(t), '2 2', t); assert.equal(long(T.write(T.read(t, C4).chords, C4)), '2 2'); } assert.equal(long('| C | G |'), '4 4');
assert.equal(kinds('I6 vi6 viio6 V65 Iadd6 C6 V6/9'), '0 4 7 1 | 0 3 7 1 | 0 3 6 1 | 0 4 7 10 1 | 0 4 7 9 0 | 0 4 7 9 0 | 0 4 7 9 14 0'); assert.equal(T.symbol({ deg: 'IV', q: T.parseKind('6') }, C4), 'IVadd6');
assert.equal(kinds('C(add\u266d7) C(b7) C(add7) Cm(add#7)'), '0 4 7 10 0 | 0 4 7 10 0 | 0 4 7 10 0 | 0 3 7 11 0'); assert.match(T.read('Cconstructor', C4).error, /not a chord/); assert.equal(T.parseKind('constructor'), null);
// figures under a diminished numeral, whichever sign it has; brackets around what the chord is; a minor six nine by its dash
assert.equal(kinds('vii\u00b06 vii\u00ba6 viio6 vii\u00b064 vii\u00b065 vii\u00b043 vii\u00b042 vii\u00b07 vii\u00ba7'), '0 3 6 1 | 0 3 6 1 | 0 3 6 1 | 0 3 6 2 | 0 3 6 9 1 | 0 3 6 9 2 | 0 3 6 9 3 | 0 3 6 9 0 | 0 3 6 9 0');
assert.equal(kinds('vii\u00f865 vii\u00d865 vii\u00d843 vii\u00d842 vii\u00d87'), '0 3 6 10 1 | 0 3 6 10 1 | 0 3 6 10 2 | 0 3 6 10 3 | 0 3 6 10 0');
for (const [w, l] of Object.entries({ 'C-6/9': '0 3 7 9 14', 'C-69': '0 3 7 9 14', 'C(dim7)': '0 3 6 9', 'C(\u00b07)': '0 3 6 9', 'C(o7)': '0 3 6 9', 'C(+7)': '0 4 8 10', 'C(aug7)': '0 4 8 10', 'C(-7)': '0 3 7 10', 'C(m7)': '0 3 7 10', 'C(\u00f87)': '0 3 6 10', 'C(dim)': '0 3 6', 'C(m)': '0 3 7', 'C(-7)(b5)': '0 3 6 10',
  // (and what a sign in brackets says of one note stays that)
  'C(maj7)': '0 4 7 11', 'C(-5)': '0 4 6', 'C(+5)': '0 4 8', 'C(+)': '0 4 8', 'C(-9)': '0 4 7 13', 'C(+9)': '0 4 7 15', 'C(+11)': '0 4 7 18', 'C(-13)': '0 4 7 20', 'C(+7,b9)': '0 4 7 11 13', 'Cm(+7)': '0 3 7 11', 'C7(-5)': '0 4 6 10', 'C-5': '0 4 6', 'C-9': '0 3 7 10 14', 'C-6': '0 3 7 9', 'C-13': '0 3 7 10 14 21' })) assert.equal(notesOf(w), l, w);
assert.deepEqual(of('(C(dim7) F)*2 C(-7)/G C(m7)'), ['Cdim7 4', 'F 4', 'Cdim7 4', 'F 4', 'Cm7/G 4', 'Cm7 4']);
// two notes that fall on one key are one: the bass is the one that was asked for
{ const c = T.read('C{0,3.5,4,7,10}/G', C4).chords[0]; assert.equal(M.chordPcs(c, 0, 'MAJOR').bass, 7); assert.deepEqual(T.intervals(c.q), M.chordPcs(c, 0, 'MAJOR').tones); }
// a kind set as a musician writes it (M7 is major), and a voicing of as many notes as the engine holds
assert((await C.run('chord.kind', { p: 0, i: 0, q: 'M7' })).ok); assert.equal(now()[0].q, 'MAJ7'); assert((await C.run('chord.kind', { p: 0, i: 0, q: 'm7' })).ok); assert.equal(now()[0].q, 'M7');
assert((await C.run('chord.kind', { p: 0, i: 0, q: '{0,1,2,3,4,5,6,7}' })).ok); assert((await C.run('chord.voicing', { p: 0, i: 0, notes: [40, 48, 50, 53, 57, 60, 64, 67, 71] })).ok); assert.equal(now()[0].voicing.length, 9);
console.log('chord-line: read, written, and kept'); process.exit(0);
