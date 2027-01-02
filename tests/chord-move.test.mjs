// The chords move the notes (ui/os/doc/chord-move.js): what is drawn is what is heard, and a hand that changes the chords takes
// the notes along, or leaves those that fit. Told as a person meets it: a new song, a piano part, chords.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
const require = createRequire(import.meta.url), H = require('./headless.js').boot(); await H.ready;
const { S88: M, S88C: C, S88Lock: L, S88Ops: O, S88App: A } = window; require('../ui/daw-blank.js');
/** the song as a test wants it, whatever is changed */ const edit = (ops, label) => C.exec('song.edit', { ops, label });
const KEYS = 2, C4 = 60, chords = { C: [0, 4, 7], G: [7, 11, 14], Am: [9, 12, 16], F: [5, 9, 12], Dm: [2, 5, 9], Bb: [10, 14, 17] };
const arp = (...names) => names.flatMap((x, b) => chords[x].map((n, i) => ({ s: b * 16 + i * 4, n: C4 + n, l: 4, v: 100 })));
const begin = (notes, len) => { window.S88Doc.load(window.S88DawBlank()); edit([O.set(['tracks', KEYS, 'patterns', 0, 'len'], len), O.set(['tracks', KEYS, 'patterns', 0, 'notes'], notes)], 'DRAW'); };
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
  begin(arp('C', 'G', 'Am', 'F'), 64); await write('C G Am Dm'); const p = O.clone(pat().notes); p[9].n = 74; edit([O.set(['tracks', KEYS, 'patterns', 0, 'notes'], p)], 'DRAW');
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
  begin(arp('C', 'G', 'Am', 'F'), 64); const s = M.song; edit([O.insert(['scenes'], 1, { ...O.clone(s.scenes[0]), id: 'two', name: 'CHORUS' }), O.insert(['sections'], 1, { scene: 'two', bars: 4 })], 'PART');
  await write('Verse: C G Am F // Chorus: F G C Am'); assert.deepEqual(heard(4, 0), of('C', 'G', 'Am', 'F')); assert.deepEqual(pcs(((s, tr = s.tracks[KEYS], p = tr.patterns[s.scenes[1].pats[KEYS]]) => [0, 1, 2, 3].map(b => p.notes.filter(n => n.s >> 4 === b).map(n => n.n)))(M.song)), pcs(of('F', 'G', 'C', 'Am')));
});
test('a track added to such a song plays what is drawn too', () => { begin([], 32); C.exec('track.add', { kind: 'KEYS' }); assert.equal(A.followOf(M.song.tracks.at(-1)), 'NOTES'); });

// ---- what must not be lost, and what must not be moved (the first reading of this by somebody else found every one)
const one = (n = 60, at = 0, more = {}) => ({ s: at, n, l: 4, v: 100, ...more }), lay = (notes, len, more = {}) => { begin(notes, len); if (Object.keys(more).length) edit(Object.entries(more).map(([k, v]) => O.set(['tracks', KEYS, 'patterns', 0, k], v)), 'SET'); };
const drawn = () => pat().notes.map(n => [n.s, n.n]), chord = (i, pc) => C.run('chord.root', { p: 0, i, value: pc });
const part = (id, prog) => { const s = M.song; edit([O.insert(['progs'], 1, { ...O.clone(s.progs[0]), id: prog, name: 'TWO' }), O.insert(['scenes'], 1, { ...O.clone(s.scenes[0]), id, name: 'TWO', prog })], 'PART'); };
test('what was changed by hand between two chords stays changed', async () => {
  begin([one()], 64); await chord(3, 2); edit([O.set(['tracks', KEYS, 'patterns', 0, 'notes', 0, 'v'], 23), O.set(['tracks', KEYS, 'patterns', 0, 'notes', 0, 'p'], 0)], 'SOFT'); await chord(3, 3);
  assert.equal(pat().notes[0].v, 23); assert.equal(pat().notes[0].p, 0);
});
test('a note drawn after an undo is that note, and so is one in another song', async () => {
  begin([one()], 64); await chord(0, 2); assert.deepEqual(drawn(), [[0, 62]]); window.S88Doc.undo(); edit([O.set(['tracks', KEYS, 'patterns', 0, 'notes'], [one(62)])], 'DRAW'); await chord(3, 2); assert.deepEqual(drawn(), [[0, 62]]);
  begin([one()], 64); await chord(0, 2); begin([one(62)], 64); await chord(3, 2); assert.deepEqual(drawn(), [[0, 62]]);
});
test('a new key leaves what is written, and a chord after it too', async () => { begin([one()], 64); await chord(3, 2); await C.run('song.key', { value: 2 }); const was = drawn(); await chord(3, 3); assert.deepEqual(drawn(), was); });
test('a part of the song whose chords are not changed keeps its notes, with no room for a copy and laid down nowhere', async () => {
  begin([one()], 64); part('two', 'P2'); await chord(0, 2); const s = M.song, of = k => s.tracks[KEYS].patterns[s.scenes[k].pats[KEYS]].notes[0].n; assert.deepEqual([of(0), of(1)], [62, 60]);
  begin([one()], 64); part('two', 'P2'); const full = M.song.tracks[KEYS].patterns; edit([O.set(['tracks', KEYS, 'patterns'], Array.from({ length: 64 }, (_, i) => O.clone(full[i] || full[0])))], 'FULL'); await chord(0, 2);
  assert.equal(M.song.tracks[KEYS].patterns[M.song.scenes[1].pats[KEYS]].notes[0].n, 60);
});
test('notes past the end are not heard after it either, and are not lost', async () => {
  lay([one(), one(73, 20)], 32); edit([O.set(['tracks', KEYS, 'patterns', 0, 'len'], 16)], 'SHORT'); await chord(0, 2);
  assert(!drawn().some(([, n]) => n % 12 === 1), JSON.stringify(drawn())); assert(M.song.tracks[KEYS].patterns.some(p => p.notes.some(n => n.n === 73 && n.s >= p.len)));
  lay([one(), one(73, 255)], 256); edit([O.set(['tracks', KEYS, 'patterns', 0, 'len'], 16)], 'SHORT'); await chord(0, 2); assert.equal(M.song.progs[0].chords[0].root, 'D', 'and the chord is changed');
});
test('a name changes no notes', async () => { begin([one()], 16); await C.run('prog.rename', { p: 0, value: 'RENAMED' }); assert.equal(pat().len, 16); assert.deepEqual(drawn(), [[0, 60]]); });
test('a note does not come into a variant’s square', async () => {
  lay([one(), one(64, 4)], 64, { subs: [{ s: 0, len: 16, lo: 62, hi: 67, vars: [{ rep: 1, notes: [one(64, 4)] }, { rep: 1, notes: [one(65, 8)] }] }] }); const had = pat().subs.length; await chord(0, 2); assert.equal(had, 1); assert.deepEqual(drawn()[0], [0, 60]);
});
test('one time in two stays one time in two', async () => { begin([one(60, 0, { c: 1 })], 16); await write('C D E F'); assert.equal(pat().len, 16); });
test('what follows by a mangle, or runs free, is not moved as well', async () => {
  lay([one()], 64, { mangles: [M.mangle('FOLLOW')] }); assert.equal(pat().mangles.length, 1); await chord(0, 2); assert.deepEqual(drawn(), [[0, 60]]);
  begin([one()], 16); edit([O.set(['tracks', KEYS, 'clock'], 'FREE')], 'FREE'); await write('D E'); assert.deepEqual(drawn(), [[0, 60]]);
});
test('a chord of five beats: under every chord a note of it', async () => {
  begin([one()], 16); edit([O.set(['sections', 0, 'bars'], 32)], 'LONG'); await write('C D E F'); const c = O.clone(M.song.progs[0].chords[0]); edit([O.set(['progs', 0, 'chords', 0], { ...c, beats: 5 })], 'LONGER');
  const s = M.song, tr = s.tracks[KEYS]; for (const n of pat().notes) assert(L.chordFor(s, tr, n.s).tones.some(x => (x + L.chordFor(s, tr, n.s).root - n.n) % 12 === 0), `${n.n} at ${n.s} of ${pat().len}`); assert.equal(pat().len, 68);
});
test('beside a track As written, a new one still plays what is drawn', async () => { begin([], 32); await C.run('track.follow', { t: KEYS, value: 0 }); C.exec('track.add', { kind: 'KEYS' }); assert.equal(A.followOf(M.song.tracks.at(-1)), 'NOTES'); });

// ---- and what the mending of those broke (the second reading)
const fill = n => { const full = M.song.tracks[KEYS].patterns; edit([O.set(['tracks', KEYS, 'patterns'], Array.from({ length: n }, (_, i) => O.clone(full[i] || full[0])))], 'FULL'); }, draw = notes => edit([O.set(['tracks', KEYS, 'patterns', 0, 'notes'], notes)], 'DRAW');
test('a chord dragged all the way round and back brings a long pattern back whole', async () => {
  begin([one(60, 240)], 256); edit([O.set(['sections', 0, 'bars'], 32)], 'LONG'); await write('C C C'); const had = drawn();
  for (const pc of [7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5, 0]) { await C.run('chord.triad', { p: 0, i: 0, pc }); assert(drawn().length > 0); }
  assert.deepEqual(drawn(), had); assert.equal(pat().len, 256);
});
test('with no room for a copy, what lies past the end is still there', async () => {
  begin([one(), one(73, 20), one(81, 255)], 256); edit([O.set(['tracks', KEYS, 'patterns', 0, 'len'], 16)], 'SHORT'); fill(64); await chord(0, 2);
  assert.deepEqual(pat().notes.slice(-2).map(n => n.n), [73, 81]);
});
test('somebody else’s chord comes with their notes, and is not worked out again', () => {
  begin([one()], 64); window.S88Doc.dispatch([O.set(['progs', 0, 'chords', 0], { ...O.clone(M.song.progs[0].chords[0]), deg: 'V' })], { source: 'remote', history: false }); assert.deepEqual(drawn(), [[0, 60]]);
});
test('back past a drawing, what is there is what was drawn then', async () => { begin([one(62)], 64); draw([one(60)]); await chord(0, 2); window.S88Doc.undo(); window.S88Doc.undo(); assert.deepEqual(drawn(), [[0, 62]]); await chord(3, 2); assert.deepEqual(drawn(), [[0, 62]]); });
test('three parts of the song and room for one more pattern: all of them, or none', async () => {
  begin([one()], 64); part('two', 'P2'); { const s = M.song; edit([O.insert(['progs'], 2, { ...O.clone(s.progs[0]), id: 'P3' }), O.insert(['scenes'], 2, { ...O.clone(s.scenes[0]), id: 'three', name: 'THREE', prog: 'P3' }), O.insert(['sections'], 1, { scene: 'two', bars: 4 }), O.insert(['sections'], 2, { scene: 'three', bars: 4 })], 'PARTS'); }
  fill(63); const text = M.song.scenes.map((q, i) => `${q.name}: ${'DEB'[i]}`).join(' // '); await write(text); const s = M.song; assert.deepEqual(s.scenes.map(q => s.tracks[KEYS].patterns[q.pats[KEYS]].notes[0].n), [60, 60, 60]); assert.deepEqual(s.scenes.map(q => s.progs.find(p => p.id === q.prog).chords.length), [1, 1, 1], 'and the chords are written');
});
test('a name in between does not make a chord forget where its notes came from', async () => { begin([one()], 64); await chord(0, 6); await C.run('prog.rename', { p: 0, value: 'RENAMED' }); await chord(0, 0); assert.deepEqual(drawn(), [[0, 60]]); });
// ---- what ten thousand songs made up at random found (the third reading): what was drawn is kept with the pattern itself
const S = () => M.song, playedBy = k => { const p = S().tracks[KEYS].patterns[S().scenes[k].pats[KEYS]]; return [p.len, p.notes.map(n => [n.s, n.n])]; };
const twoParts = () => { part('two', 'P2'); edit([O.insert(['sections'], 1, { scene: 'two', bars: 4 })], 'PART'); };
const partChord = (p, pc) => C.run('chord.root', { p, i: 0, value: pc });
test('whoever edits a part’s notes goes on there when a chord gives it a pattern of its own, and after an undo', async () => {
  begin([one()], 64); twoParts(); await write('Verse: C // TWO: C'); await C.run('cell.editNotes', { k: 0, t: KEYS }); assert.equal(window.S88State.U.roll.editCell?.t, KEYS);
  await write('Verse: D'); assert.deepEqual(playedBy(0)[1], [[0, 62]]); const p = A.patternIndex(KEYS); assert.equal(p, S().scenes[0].pats[KEYS]);
  window.S88Doc.undo(); assert.equal(A.patternIndex(KEYS), S().scenes[0].pats[KEYS]); window.S88Doc.redo();
  await C.run('note.remove', { i: 0 }); assert.deepEqual(playedBy(0)[1], []); assert.deepEqual(playedBy(1)[1], [[0, 60]]);
});
test('undone is as if it had not been done: the next chord finds the notes that are there', async () => {
  begin([one()], 64); await write('C'); await chord(0, 6); await chord(0, 2); window.S88Doc.undo(); await chord(0, 0); assert.deepEqual(drawn(), [[0, 60]]);
});
test('two notes are not brought onto one key, and another hand has the same notes', async () => {
  begin([one(63, 0, { v: 72 }), one(64, 0, { v: 110 })], 64); await write('C'); const was = O.clone(S()); await C.run('chord.kind', { p: 0, i: 0, q: 'm' });
  assert.equal(new Set(drawn().map(String)).size, 2); const now = O.clone(S());
  window.S88Doc.load(was); window.S88Doc.dispatch([O.set(['progs'], now.progs), O.set(['tracks', KEYS, 'patterns'], now.tracks[KEYS].patterns)], { source: 'remote', history: false }); assert.deepEqual(drawn(), now.tracks[KEYS].patterns[0].notes.map(n => [n.s, n.n]));
});
test('two parts with one pattern: each goes back to what was drawn', async () => {
  begin([one(62)], 64); twoParts(); await write('Verse: C // TWO: C'); await write('Verse: D'); await write('TWO: G'); await write('Verse: C'); await write('TWO: C');
  assert.deepEqual(playedBy(0)[1], [[0, 62]]); assert.deepEqual(playedBy(1)[1], [[0, 62]]);
});
test('a loop drawn over chords is that loop again when they are back', async () => {
  begin([], 16); edit([O.set(['sections', 0, 'bars'], 8)], 'LONG'); await write('C G Am F'); draw([one()]); await chord(0, 2); assert(pat().len > 16); await chord(0, 0); assert.equal(pat().len, 16); assert.deepEqual(drawn(), [[0, 60]]);
});
test('any walk of chords that ends on the first ones ends on the first notes', async () => {
  let r = 7; const rnd = n => (r = (r * 1103515245 + 12345) & 0x7fffffff) % n;
  for (let song = 0; song < 60; ++song) {
    const len = [16, 32, 36, 64][rnd(4)], notes = Array.from({ length: 1 + rnd(8) }, () => one(48 + rnd(30), rnd(len), { l: 1 + rnd(8), v: 40 + rnd(80) })).sort((a, b) => a.s - b.s);
    begin([], len); if (rnd(2)) twoParts(); edit([O.set(['sections', 0, 'bars'], [4, 8, 9][rnd(3)])], 'LONG'); await write('C G Am F'); draw(notes); if (S().progs[1]) await C.run('chord.root', { p: 1, i: 0, value: rnd(12) });
    const first = [playedBy(0), S().scenes[1] && playedBy(1)], whole = O.clone(S()), steps = 3 + rnd(6);
    for (let k = 0; k < steps; ++k) { const i = rnd(4); if (rnd(4)) await chord(i, rnd(12)); else { const had = S().progs; await chord(i, rnd(12)); if (S().progs !== had) window.S88Doc.undo(); } }
    for (let i = 0; i < 4; ++i) if (S().progs[0].chords[i].root !== whole.progs[0].chords[i].root || S().progs[0].chords[i].deg !== whole.progs[0].chords[i].deg) edit([O.set(['progs', 0, 'chords', i], O.clone(whole.progs[0].chords[i]))], 'BACK');
    assert.deepEqual([playedBy(0), S().scenes[1] && playedBy(1)], first, `song ${song}`);
  }
});
// ---- the fourth reading, twenty thousand songs
const remote = (was, f) => { const now = O.clone(S()); return (async () => { window.S88Doc.load(was); window.S88Doc.dispatch([O.set(['progs'], now.progs), ...now.tracks[KEYS].patterns.flatMap((p, i) => S().tracks[KEYS].patterns[i] ? [O.set(['tracks', KEYS, 'patterns', i, 'len'], p.len), O.set(['tracks', KEYS, 'patterns', i, 'notes'], p.notes), O.set(['tracks', KEYS, 'patterns', i, 'drawn'], p.drawn || null)] : [])], { source: 'remote', history: false }); return f(now); })(); };
test('the editor goes with its part when that is given other chords, or another place', async () => {
  begin([one()], 64); await write('C'); await C.run('section.copy', { k: 0 }); edit([O.insert(['progs'], 1, { ...O.clone(S().progs[0]), id: 'PD', chords: [{ ...O.clone(S().progs[0].chords[0]), deg: 'II', q: 'MIN' }] })], 'PROG');
  await C.run('cell.editNotes', { k: 0, t: KEYS }); await C.run('scene.prog', { k: S().scenes.findIndex(x => x.id === S().sections[0].scene), p: 1 }); await C.run('note.remove', { i: 0 });
  const at = k => S().tracks[KEYS].patterns[S().scenes.find(x => x.id === S().sections[k].scene).pats[KEYS]].notes.map(n => n.n); assert.deepEqual([at(0), at(1)], [[], [60]]);
});
test('two notes at one time by their offsets are two notes still, here and in another hand', async () => {
  begin([one(63, 1, { o: 50, v: 72, l: 1 }), one(64, 2, { o: -50, v: 110, l: 1 })], 64); await write('C'); const was = O.clone(S()); await C.run('chord.kind', { p: 0, i: 0, q: 'm' }); assert.equal(new Set(pat().notes.map(n => n.n)).size, 2);
  await remote(was, now => assert.deepEqual(pat().notes, now.tracks[KEYS].patterns[0].notes));
});
test('a pattern that was emptied and drawn again has nothing older', async () => {
  begin([one()], 16); await write('C D'); const l = O.clone(pat().notes); assert(pat().drawn); await C.run('pattern.clear', {}); assert(!pat().drawn); draw(l); await write('C'); assert.equal(pat().len, 32); assert.equal(pat().notes.length, 2);
});
test('a part that is copied has the drawing too', async () => {
  begin([one()], 64); await write('C'); await chord(0, 6); await C.run('section.copy', { k: 0 }); await chord(0, 0); const s = S(); for (const sec of s.sections) assert.deepEqual(s.tracks[KEYS].patterns[s.scenes.find(x => x.id === sec.scene).pats[KEYS]].notes.map(n => n.n), [60]);
});
test('the same chords, written in another order of words, are the same chords', async () => { begin([], 16); await write('I V'); draw([one()]); await chord(0, 2); await write('I V'); assert.equal(pat().len, 16); assert.deepEqual(drawn(), [[0, 60]]); });
test('a note longer than its loop sounds as long in another hand, and the loop comes back there too', async () => {
  begin([one(60, 0, { l: 9 })], 8); edit([O.set(['sections', 0, 'bars'], 4)], 'LONG'); await write('C'); const was = O.clone(S()); await write('C D'); assert(pat().len > 8);
  await remote(was, now => assert.deepEqual(pat().notes, now.tracks[KEYS].patterns[0].notes)); await write('C'); assert.equal(pat().len, 8); assert.equal(pat().notes[0].l, 9);
});
test('more notes than a pattern holds are not written out, and the chords are written', async () => {
  begin(Array.from({ length: 17 }, (_, i) => one(12 + i * 4, 0, { l: 1 })), 1); edit([O.set(['sections', 0, 'bars'], 16)], 'LONG'); await write([...Array(15).fill('C'), 'D'].join(' ')); assert.equal(S().progs[0].chords.length, 16); assert.equal(pat().len, 1);
});
test('one drawing for many parts over the same chords', async () => { begin([one(62)], 64); await write('C'); for (let i = 0; i < 6; ++i) await C.run('section.copy', { k: 0 }); await write('D'); for (const p of S().tracks[KEYS].patterns) assert((p.drawn || []).length < 2); });
// ---- the fifth reading
const partOf = k => { const s = S(); return s.tracks[KEYS].patterns[s.scenes.find(x => x.id === s.sections[k].scene).pats[KEYS]]; };
test('two parts over the same chords have one drawing: that of the part that has stood there', async () => {
  begin([], 64); await write('D'); await C.run('section.copy', { k: 0 }); await write('Verse 2: C'); draw([one(62)]); const at = S().scenes.findIndex(x => x.id === S().sections[1].scene), first = S().progs.findIndex(q => q.id === S().scenes.find(x => x.id === S().sections[0].scene).prog);
  await C.run('scene.prog', { k: at, p: Math.max(0, first) }); await write('C'); assert.deepEqual([partOf(0).notes[0].n, partOf(1).notes[0].n], [60, 60]);
});
test('the notes of a copied cell are still that part\'s after its chords are written', async () => {
  begin([one()], 64); await write('C'); await C.run('cell.copyNotes', { k: 0, t: KEYS }); await C.run('section.copy', { k: 0 }); const name = S().scenes.find(x => x.id === S().sections[0].scene).name; await write(name + ': D'); await C.run('note.remove', { i: 0 });
  assert.deepEqual([partOf(0).notes.length, partOf(1).notes.map(n => n.n)], [0, [60]]);
});
test('the same chords written for one part leave its loop alone, and after others it comes back', async () => {
  begin([], 16); await write('C G'); draw([one()]); await C.run('section.copy', { k: 0 }); const name = S().scenes.find(x => x.id === S().sections[0].scene).name;
  await write(name + ': C G'); assert.deepEqual([partOf(0).len, partOf(0).notes.length], [16, 1]); await write(name + ': D G'); await write(name + ': C G'); assert.deepEqual([partOf(0).len, partOf(0).notes.map(n => n.n)], [16, [60]]);
});
test('to look at a variant is not to change the notes', async () => {
  begin([one()], 64); await write('C'); await C.run('sub.add', { s: 8, len: 8, lo: 48, hi: 80 }); await C.run('sub.addVar', { k: 0 }); await chord(0, 6); await C.run('sub.show', { k: 0, v: 0 }); await chord(0, 0); assert.deepEqual(pat().notes.map(n => n.n), [60]);
});
test('what lies past the end of a part does not go with the next part\'s chords', async () => {
  begin([one(), one(60, 16)], 32); await write('C'); edit([O.set(['sections', 0, 'bars'], 1)], 'SHORT'); await C.run('section.copy', { k: 0 }); const nm = k => S().scenes.find(x => x.id === S().sections[k].scene).name; await write(`${nm(0)}: D // ${nm(1)}: E`);
  assert.deepEqual(partOf(0).notes.map(n => n.n), [62, 62]);
});
test('a note that does not say how long it is goes with the others', async () => { begin([{ s: 0, n: 60, v: 100 }, { s: 4, n: 64, l: 1, v: 100 }], 64); await write('C'); await write('D'); assert.deepEqual(pat().notes.map(n => n.n), [62, 66]); });
test.after(() => setTimeout(() => process.exit(), 50));
