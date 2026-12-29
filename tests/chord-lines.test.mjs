// THE CHANGES OF CHORD ON THEIR BARS: chord.line, chord.split and chord.remove with fill, in SPL and in the graph; and the row of chords
// in the song (ui/daw-rows.js), whose blocks are where the bars of the clips are, in every metre and as often as a progression goes round.
//   node tests/chord-lines.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), HL = require('./headless.js').boot(); await HL.ready;
const { S88: M, S88Chords: H, S88C: C, S88App: A } = window, ok = s => console.log('ok   ' + s);
const near = (a, b, why) => { assert.equal(a.length, b.length, why); a.forEach((x, i) => assert(Math.abs(x - b[i]) < 1e-6, (why || '') + ' ' + i + ': ' + x + ' is not ' + b[i])); };
const list = () => M.song.progs[0].chords, lens = () => list().map(c => c.beats), at = () => H.starts(list()), T = 1 / 3;
const put = async (...beats) => { await C.exec('prog.chords', { p: 0, chords: beats.map((b, i) => ({ deg: ['I', 'VI', 'IV', 'V'][i % 4], q: 'MAJ', inv: 0, beats: b })) }, { confirmed: true }); };
const run = (id, args) => C.exec(id, { p: 0, ...args });

{ // a line, and nothing after it
  await put(4, 4, 4, 4); await run('chord.line', { i: 1, at: 6 }); near(lens(), [4, 2, 6, 4]);
  await run('chord.line', { i: 0, at: 4 - 2 * T }); near(lens(), [4 - 2 * T, 2 + 2 * T, 6, 4], 'thirds');
  for (let n = 0; n < 40; ++n) await run('chord.line', { i: 0, at: 4 - (n % 5) * T }); near(at(), [0, 4 - 4 * T, 6, 12], 'thirds do not wander');
  await run('chord.line', { i: 3, at: 20 }); near(lens().slice(2), [6, 8], 'the last line is the end');
  await run('chord.line', { i: 1, at: at()[1] }); assert.equal(list().length, 3, 'at its other end the chord is gone'); near(at(), [0, 4 - 4 * T, 12], 'and the next has its time');
  assert(!C.when('chord.line', { p: 0, i: 0, at: 99 }) && C.whyNot('chord.line', { p: 0, i: 0, at: 99 }), 'past the next chord: it says why not');
  ok('a line moves alone, also by thirds, and takes out a chord it closes');
}
{ // split, and taken out
  await put(4, 3, 4); await run('chord.split', { i: 0, at: 1 }); near(lens(), [1, 3, 3, 4]); await run('chord.split', { i: 2 }); near(lens(), [1, 3, 2, 1, 4], 'in its middle, at a beat');
  await run('chord.remove', { i: 1, fill: true }); near(at(), [0, 4, 6, 7], 'the one before goes on'); await run('chord.remove', { i: 0, fill: true }); near(at(), [0, 6, 7], 'the first: the next begins sooner');
  await run('chord.remove', { i: 0 }); near(lens(), [1, 4], 'and with no fill the gap is closed');
  await put(0.25, 4); assert(!C.when('chord.split', { p: 0, i: 0 }) && C.whyNot('chord.split', { p: 0, i: 0 }));
  ok('split at a beat; taken out with the rest on their bars, or closed');
}
{ // in a script
await put(4, 4, 4, 4); await window.S88Spl.run('chord.line progression=0 chord=1 at=7\nchord.split progression=0 chord=2 at=10\nchord.remove progression=0 chord=0 fill=true', A.splHost);
  near(at(), [0, 7, 10, 12]); ok('the same in a script');
}
{ // the row: every chord where the tracks have that beat, part after part and round after round; a chord that its part ends says so
  window.S88Plain ||= /** @type {any} */ ({}); window.S88DawMoves ||= () => ({ lanes: () => [] }); for (const f of ['chord-flow', 'daw-rows']) require(`../ui/${f}.js`);
  for (const [num, den] of [[4, 4], [3, 4], [6, 8], [12, 8], [5, 8], [2, 2]]) {
    await C.exec('song.meter', { num, den }, { confirmed: true });
    const s = M.song, bar = window.S88Piece.metre(s).bar, B = bar / 4, E = window.S88Edits, secBars = q => q.bars * (q.repeat || 1);
    window.S88Doc.dispatch([window.S88Ops.set(['scenes'],s.scenes.map(sc=>({...sc,prog:s.progs[0].id})))]);
    await put(B, B / 2, B / 2 - T, B + T); // (three bars, and a line on a third of a beat)
    const secStart = k => M.song.sections.slice(0, k).reduce((a, q) => a + secBars(q), 0), g = { U: { k: 0 }, secBars, secStart, sceneAt: k => E.sceneOf(M.song, k), act() {}, say() {}, paint() {}, secName: String };
    const all = window.S88DawRows(g).chordsAlong(), song = secStart(M.song.sections.length) * 4; let end = 0;
    for (const x of all) { assert(Math.abs(x.at * 4 - end) < 1e-6, `${num}/${den}: no gap and no overlap`); end = (x.at + x.long) * 4; if (x.i === 0) assert(Math.abs((x.at - secStart(x.k)) * 16 / bar % 3) < 1e-6, 'each round begins on a bar'); }
    assert(Math.abs(end - song) < 1e-6, `${num}/${den}: to the end of the song`); assert(all.length > 4);
    for (const [k, q] of M.song.sections.entries()) { const last = all.findLast(x => x.k === k); assert.equal(last.cut, Math.abs(secBars(q) * 4 / (3 * B) % 1) > 1e-6 && last.long * 4 < last.c.beats - 1e-6); }
  }
  ok('the row has each chord on its bars: 4/4, 3/4, 6/8, 12/8, 5/8, 2/2');
}
{
  const s=structuredClone(M.initSong(1)), E=window.S88Edits;
  s.key=0; s.scale='MAJOR';
  s.sections=[{scene:s.scenes[0].id,bars:4}];
  s.scenes[0].prog=s.progs[0].id;
  s.progs[0].chords=['I','IV','V','vi'].map((deg,i)=>({deg,q:i===3?'MIN':'MAJ',beats:4}));
  window.S88Doc.load(s);
  const row=window.S88DawRows({U:{k:0},secBars:q=>q.bars*(q.repeat||1),
    secStart:k=>E.sectionStart(M.song,k),sceneAt:k=>E.sceneOf(M.song,k)});
  const names=()=>row.chordsAlong().map(x=>window.S88ChordWhy.name(x.c,M.song));
  const before=names();
  await C.exec('section.split',{k:0,at:1});
  assert.deepEqual(names(),before);
  await C.exec('notation.bar.insert',{at:2,count:1});
  assert.deepEqual(names(),[before[0],before[1],before[2],before[2],before[3]]);
  ok('Arrange shows the old chord names at a split and the chord at an insertion twice');
}
process.exit();
