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
assert.match(T.read('C Ebmaj9', C4).error, /Ebmaj7 is the nearest/); assert.match(T.read('(C Am', C4).error, /bracket/);
const low = T.read('C/E C/G C/D G7/F', C4).chords; assert.deepEqual(low.map(c => [c.inv, c.bass]), [[1, undefined], [2, undefined], [0, 'D'], [3, undefined]]);

// every kind, by letter and by degree, there and back
for (const q of Object.keys(M.CHORD_TONES)) for (const c of [{ root: 'F#', q }, { deg: 'II', q }, { deg: 'bVI', q }]) {
  const t = T.symbol(c, C4), [b] = T.read(t, C4).chords; assert(b, q + ' as ' + t); assert.deepEqual([b.root, b.deg, String(b.q)], [c.root, c.deg, q], t);
}
// a line is the same after it was written and read again
for (const [t, bar] of [['C Am F G', 4], ['C | Am F | G@3 D', 4], ['C@2 Am', 4], ['C | Am F', 3], ['C/E Gsus4 | F', 4], ['C@1.5 F@0.5 G', 4]]) {
  const a = T.read(t, C4, { bar }).chords, b = T.read(T.write(a, C4, { bar }), C4, { bar }).chords; assert.deepEqual(b, a, t + ' > ' + T.write(a, C4, { bar }));
}
// what is wrong is named, with its place, and nothing is guessed
for (const [t, word, at] of [['C Hm F', 'Hm', 2], ['C Am@x', 'Am@x', 2], ['% C', '%', 0], ['C Xzz', 'Xzz', 2]]) { const r = T.read(t, C4); assert.deepEqual([r.word, r.at, r.chords.length], [word, at, 0], t); assert(r.error); }
assert.equal(T.read('', C4).chords.length, 0);

// the command: in the song's bars, with what a hand had made kept, one step to undo, and what goes with it
const now = () => M.song.progs[0].chords;
assert((await C.run('prog.write', { p: 0, text: 'C Am F G' })).ok);
await C.exec('chord.pedal', { p: 0, i: 1, note: 'E' }); const held = now()[1].pedal; assert(held);
assert((await C.run('prog.write', { p: 0, text: 'Dm C Am F G' })).ok);
assert.deepEqual(now()[2].pedal, held, 'the held bass stays with its chord'); assert(!now()[1].pedal);
const before = JSON.stringify(now()), no = await C.run('prog.write', { p: 0, text: 'C Hm' });
assert.equal(no.ok, false); assert.match(no.why, /Hm is not a chord/); assert.equal(JSON.stringify(now()), before);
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
console.log('chord-line: read, written, and kept'); process.exit(0);
