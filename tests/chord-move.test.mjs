// The chords move the notes (ui/os/doc/chord-move.js): what is drawn is what is heard, and a hand that changes the chords takes
// the notes along, or leaves those that fit. Told as a person meets it: a new song, a piano part, chords.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
const require = createRequire(import.meta.url), H = require('./headless.js').boot(); await H.ready;
const { S88: M, S88C: C, S88Lock: L, S88Ops: O, S88App: A } = window; require('../ui/daw-blank.js');
const KEYS = 2, C4 = 60, chords = { C: [0, 4, 7], G: [7, 11, 14], Am: [9, 12, 16], F: [5, 9, 12], Dm: [2, 5, 9], Bb: [10, 14, 17] };
const arp = (...names) => names.flatMap((x, b) => chords[x].map((n, i) => ({ s: b * 16 + i * 4, n: C4 + n, l: 4, v: 100 })));
const begin = (notes, len) => { window.S88Doc.load(window.S88DawBlank()); A.editBy([O.set(['tracks', KEYS, 'patterns', 0, 'len'], len), O.set(['tracks', KEYS, 'patterns', 0, 'notes'], notes)], 'DRAW'); };
const pat = () => { const s = M.song; return s.tracks[KEYS].patterns[s.scenes[0].pats[KEYS]]; };
/** what is heard, bar by bar, as pitches in order */
const heard = (bars = 4, k = 0) => { const s = M.song, tr = s.tracks[KEYS], p = tr.patterns[s.scenes[k].pats[KEYS]]; return Array.from({ length: bars }, (_, b) => p.notes.filter(n => n.s >= b * 16 % p.len && n.s < b * 16 % p.len + 16).map(n => L.follow(s, tr, b * 16 + n.s % 16, n.n))); };
const of = (...names) => names.map(x => chords[x].map(n => C4 + n)), pcs = l => l.map(b => b.map(n => n % 12).sort((a, b) => a - b));
const write = text => C.run('prog.write', { text });

test('a new song plays what is drawn, over chords nobody chose', () => { begin(arp('Dm', 'Bb', 'F', 'C'), 64); assert.deepEqual(heard(), of('Dm', 'Bb', 'F', 'C')); });
test('chords that the notes play already leave them alone', async () => { await write('Dm Bb F C'); assert.deepEqual(heard(), of('Dm', 'Bb', 'F', 'C')); });
test('one chord after another, by its root and then its kind, ends the same', async () => {
  begin(arp('Dm', 'Bb', 'F', 'C'), 64);
  for (const [i, root, q] of [[0, 2, 'MIN'], [1, 10, 'MAJ'], [2, 5, 'MAJ'], [3, 0, 'MAJ']]) { await C.run('chord.root', { p: 0, i, value: root }); await C.run('chord.kind', { p: 0, i, q: q === 'MIN' ? 'm' : '' }); }
  assert.deepEqual(heard(), of('Dm', 'Bb', 'F', 'C'));
});
test('a chord that is changed takes its bar along, and only that', async () => {
  begin(arp('C', 'G', 'Am', 'F'), 64); await write('C G Am Dm');
  assert.deepEqual(pcs(heard()), pcs(of('C', 'G', 'Am', 'Dm'))); assert.deepEqual(heard().slice(0, 3), of('C', 'G', 'Am'));
});
test('major made minor is heard', async () => { begin(arp('C', 'G', 'Am', 'F'), 64); await write('C G Am Fm'); assert.deepEqual(heard()[3], [65, 68, 72]); });
test('a chord dragged past others and back leaves the notes where they were', async () => {
  begin(arp('C', 'G', 'Am', 'F'), 64); for (const pc of [0, 7, 2, 9, 4, 11, 6, 5]) await C.run('chord.triad', { p: 0, i: 3, pc });
  assert.deepEqual(heard(), of('C', 'G', 'Am', 'F'));
});
test('one bar that goes round is written out under the chords that are written, though they are those it came with', async () => {
  begin(arp('C'), 16); assert.deepEqual(heard(), of('C', 'C', 'C', 'C')); await write('C G Am F');
  assert.equal(pat().len, 64); assert.deepEqual(pcs(heard()), pcs(of('C', 'G', 'Am', 'F')));
  await write('C C C C'); assert.equal(pat().len, 16); assert.deepEqual(heard(), of('C', 'C', 'C', 'C'));
});
test('what is touched by hand since is what is moved', async () => {
  begin(arp('C', 'G', 'Am', 'F'), 64); await write('C G Am Dm'); const p = O.clone(pat().notes); p[9].n = 74; A.editBy([O.set(['tracks', KEYS, 'patterns', 0, 'notes'], p)], 'DRAW');
  await write('C G Am Dm7'); assert.equal(heard()[3][0], 74);
});
test('one undo takes back the chord and the notes', async () => { begin(arp('C', 'G', 'Am', 'F'), 64); await write('C G Am Dm'); window.S88Doc.undo(); assert.deepEqual(heard(), of('C', 'G', 'Am', 'F')); assert.equal(M.song.progs[0].chords.length, 4); });
test('As written stays, and says so', async () => {
  begin(arp('C', 'G', 'Am', 'F'), 64); await C.run('track.follow', { t: KEYS, value: 0 }); await write('C G Am Dm'); assert.deepEqual(heard(), of('C', 'G', 'Am', 'F')); assert.deepEqual(A.unfollowing(M.song), [KEYS]);
  await C.run('follow.adopt', {}); assert.deepEqual(A.unfollowing(M.song), []);
});
test('a song that is moved twice is found, and one command mends it', async () => {
  begin(arp('C', 'G', 'Am', 'F'), 64); await C.run('track.follow', { t: KEYS, value: 1 }); assert.notDeepEqual(heard(), of('C', 'G', 'Am', 'F')); assert.deepEqual(window.S88ChordMove.doubled(M.song), [KEYS]);
  await C.run('follow.written', {}); assert.deepEqual(heard(), of('C', 'G', 'Am', 'F')); assert.deepEqual(window.S88ChordMove.doubled(M.song), []);
});
test('two parts of the song with one pattern and chords of their own', async () => {
  begin(arp('C', 'G', 'Am', 'F'), 64); const s = M.song; A.editBy([O.insert(['scenes'], 1, { ...O.clone(s.scenes[0]), id: 'two', name: 'CHORUS' }), O.insert(['sections'], 1, { scene: 'two', bars: 4 })], 'PART');
  await write('Verse: C G Am F // Chorus: F G C Am'); assert.deepEqual(heard(4, 0), of('C', 'G', 'Am', 'F')); assert.deepEqual(pcs(((s, tr = s.tracks[KEYS], p = tr.patterns[s.scenes[1].pats[KEYS]]) => [0, 1, 2, 3].map(b => p.notes.filter(n => n.s >> 4 === b).map(n => n.n)))(M.song)), pcs(of('F', 'G', 'C', 'Am')));
});
test('a track added to such a song plays what is drawn too', () => { begin([], 32); C.exec('track.add', { kind: 'KEYS' }); assert.equal(A.followOf(M.song.tracks.at(-1)), 'NOTES'); });
test.after(() => setTimeout(() => process.exit(), 50));
