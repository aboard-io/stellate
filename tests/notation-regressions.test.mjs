// Regressions in the written score, playback order and shared song
// Covers:
//   1. S88MusicXml.write(S88MusicXml.read(..., { structured: true })) preserving <ending> elements
//   2. S88Score.resolveRepeats honoring afterRepeat: 0 on dacapo/dalsegno jumps
//   3. Non-4/4 meters (3/4, 6/8) with song.score.repeats / playMap preserving exact barIndex & step offsets
//   4. notation.vary({ mode: 'after' }) on a song that already has song.score.repeats
//   5. S88MusicXml.write preserving per-voice articulations/slurs/vc on same-beat same-pitch notes
//   6. S88ScoreFollow preserving/recomputing playMap after Arrange section ops so repeats survive
// Run: node tests/notation-regressions.test.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { C, M, Doc, clone } from './hosts-kit.mjs';

const {
  S88Score: S,
  S88MusicXml: MX,
  S88L: L,
} = window;

await L.presetsReady('patches');
await L.presetsReady('kits');

async function initBars(nBars, num = 4, den = 4) {
  await C.exec('song.init', {}, { confirmed: true });
  await C.exec('song.meter', { num, den });
  const s = clone(M.song);
  s.sections = [{ scene: s.scenes[0].id, bars: nBars, repeat: 1 }];
  s.scenes = [s.scenes[0]];
  s.scenes[0].pats = s.tracks.map(() => -1);
  for (const tr of s.tracks) tr.patterns = [];
  Doc.load(s);
}

// 0. A track that follows the chords is written, and sent to a file, as it sounds
{
  await initBars(2);
  const s = clone(M.song), t = s.tracks.findIndex(x => x.mode === 0), sc = s.scenes[0];
  s.key = 2; s.scale = 'DORIAN';
  const prog = s.progs.find(q => q.id === sc.prog) || s.progs[0];
  sc.prog = prog.id;
  prog.chords = [{ root: 'D', q: 'M7', beats: 4 }, { root: 'A#', q: 'MAJ7', beats: 4 }];
  delete prog.home;
  // D F A C over D minor 7; the keys that sound as B flat, D, F and A over the next chord
  Object.assign(s.tracks[t], { follow: 'DEGREE', div: 1, patterns: [{ name: 'A', len: 32,
    notes: [0, 16].flatMap(at => (at ? [62, 66, 69, 73] : [62, 65, 69, 72]).map(n => ({ s: at, n, l: 16, v: 90 }))) }] });
  sc.pats[t] = 0;
  assert.ok(Doc.load(s));
  const real = M.song.tracks[t].patterns[0].notes.map(n => window.S88Lock.follow(M.song, M.song.tracks[t], n.s, n.n)).sort((a, b) => a - b);
  assert.deepEqual(real, [58, 62, 62, 65, 65, 69, 69, 72], 'the song itself: ' + real);
  const heard = window.S88Heard.table(M.song);
  for (const o of [{}, { preserveRepeats: true }, { heard: JSON.parse(JSON.stringify(heard)) }]) {
    const doc = S.fromSong(M.song, o), part = doc.parts.find(p => p.trackIdx === t);
    assert.deepEqual(part.notes.map(n => n.n).sort((a, b) => a - b), real);
    assert.deepEqual(part.notes.filter(n => n.key != null).map(n => n.key).sort((a, b) => a - b), [62, 66, 69, 73]);
    const back = MX.read(MX.write(doc).text).parts.flatMap(p => p.notes.map(n => n.n));
    for (const n of real) assert(back.includes(n), 'in the file: ' + back);
    assert(!back.includes(66) && !back.includes(73));
  }
  const paper = S.fromSong(M.song, { preserveRepeats: true }).parts.find(p => p.trackIdx === t).notes.find(n => n.n === 58);
  await C.exec('notation.note.edit', { t, p: paper.patternIdx, i: paper.noteIdx, bar: paper.barIndex, dn: 12 });
  assert(S.fromSong(M.song).parts.find(p => p.trackIdx === t).notes.some(n => n.n === 70), 'an octave up');
}

// 1. Structured MusicXML round-trip must preserve <ending> elements
{
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">
  <part-list><score-part id="P1"><part-name>Flute</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1"><attributes><divisions>24</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes><note><pitch><step>C</step><octave>5</octave></pitch><duration>96</duration><voice>1</voice></note></measure>
    <measure number="2"><barline location="left"><repeat direction="forward"/></barline><direction><direction-type><segno/></direction-type><sound segno="S1"/></direction><note><pitch><step>D</step><octave>5</octave></pitch><duration>96</duration><voice>1</voice></note></measure>
    <measure number="3"><barline location="left"><ending number="1,2" type="start"/></barline><note><pitch><step>E</step><octave>5</octave></pitch><duration>96</duration><voice>1</voice></note><barline location="right"><ending number="1,2" type="stop"/><repeat direction="backward" times="3"/></barline></measure>
    <measure number="4"><barline location="left"><ending number="3" type="start"/></barline><note><pitch><step>F</step><octave>5</octave></pitch><duration>96</duration><voice>1</voice></note><barline location="right"><ending number="3" type="stop"/></barline></measure>
    <measure number="5"><direction><direction-type><words>To Coda</words></direction-type><sound tocoda="C1"/></direction><direction><direction-type><words>D.S. al Coda</words></direction-type><sound dalsegno="S1"/></direction><note><pitch><step>G</step><octave>5</octave></pitch><duration>96</duration><voice>1</voice></note></measure>
    <measure number="6"><direction><direction-type><coda/></direction-type><sound coda="C1"/></direction><note><pitch><step>C</step><octave>6</octave></pitch><duration>96</duration><voice>1</voice></note></measure>
  </part>
</score-partwise>`;
  const r1 = MX.read(xml, 'endings.musicxml');
  const structured = MX.read(xml, 'endings.musicxml', { structured: true });
  const written = MX.write(structured).text;
  const r2 = MX.read(written, 'endings-back.musicxml');
  assert.deepEqual(r2.playOrder, r1.playOrder, 'structured MX.read -> MX.write must preserve playOrder with endings');
  assert.match(written, /<ending[^>]*type="start"/, 'structured MX.write must emit <ending type="start">');
  console.log('ok   Reg 1: structured MusicXML round-trip preserves <ending> elements');
}

// 2. S88Score.resolveRepeats honors afterRepeat: 0 on dacapo/dalsegno jumps
{
  const res = S.resolveRepeats(3, [
    { fromBar: 0, toBar: 1, times: 2 },
  ], [
    { kind: 'fine', bar: 1 },
    { kind: 'dacapo', bar: 2, afterRepeat: 0 },
  ]);
  assert.deepEqual(res.playOrder, [0, 1, 0, 1, 2, 0, 1, 0, 1], 'afterRepeat: 0 must replay inner repeat after D.C.');
  console.log('ok   Reg 2: S88Score.resolveRepeats honors afterRepeat: 0 on jumps');
}

// 3. Non-4/4 meters (3/4) with song.score.repeats preserve barIndex & beatOffset
{
  await initBars(3, 3, 4);
  await C.exec('track.select', { t: 1 });
  await C.exec('notation.note.put', { t: 1, bar: 0, step: 0, n: 60, l: 4, v: 90 });
  await C.exec('notation.note.put', { t: 1, bar: 1, step: 0, n: 64, l: 4, v: 90 });
  await C.exec('notation.repeat.set', { fromBar: 0, toBar: 1, times: 2 });
  const sc = S.fromSong(M.song, { preserveRepeats: true });
  const nts = sc.parts.find(p => p.trackIdx === 1).notes;
  assert.deepEqual(nts.map(x => [x.barIndex, x.t, x.n]), [[0, 0, 60], [1, 3, 64]], '3/4 with repeat keeps bar 0 at beat 0 and bar 1 at beat 3');
  console.log('ok   Reg 3: 3/4 meter with song.score.repeats preserves barIndex and beat positions');
}

// 4. notation.vary({ mode: 'after' }) when song already has repeats appends after repeat instead of writing into pass 2
{
  await initBars(2, 4, 4);
  await C.exec('track.select', { t: 1 });
  await C.exec('notation.note.put', { t: 1, bar: 0, step: 0, n: 60, l: 16, v: 90 });
  await C.exec('notation.note.put', { t: 1, bar: 1, step: 0, n: 62, l: 16, v: 90 });
  await C.exec('notation.repeat.set', { fromBar: 0, toBar: 1, times: 2 });
  await C.exec('notation.vary', { kind: 'transpose', t: 1, fromBar: 0, toBar: 1, semitones: 12, mode: 'after' });
  const written = S.fromSong(M.song, { preserveRepeats: true });
  const played = S.fromSong(M.song);
  assert.equal(written.bars.length, 4, 'written score expands from 2 to 4 bars');
  assert.deepEqual(written.parts.find(p => p.trackIdx === 1).notes.map(x => x.n), [60, 62, 72, 74], 'written score keeps original + transposed notes');
  assert.deepEqual(played.parts.find(p => p.trackIdx === 1).notes.map(x => x.n), [60, 62, 60, 62, 72, 74], 'played score plays repeat then variation');
  console.log('ok   Reg 4: notation.vary mode:"after" appends cleanly after existing repeat');
}

// 5. S88MusicXml.write preserves per-voice articulations/slurs on same-beat same-pitch notes
{
  const sc = {
    version: '4.0', name: 'SAME PITCH VC',
    tempos: [{ t: 0, bpm: 120 }], meters: [{ t: 0, num: 4, den: 4 }], keys: [{ t: 0, fifths: 0, minor: false }],
    bars: [{ barIndex: 0, number: '1', beatOffset: 0, lenBeats: 4 }],
    parts: [{
      id: 'P1', name: 'Flute', program: 73, drums: false, staves: 1, clefs: [{ staff: 1, sign: 'G', line: 2 }],
      notes: [
        { t: 0, d: 2, n: 72, v: 90, voice: 1, staff: 1, barIndex: 0, articulations: ['accent'] },
        { t: 0, d: 1, n: 72, v: 70, voice: 2, staff: 1, barIndex: 0, articulations: ['staccato'] },
      ],
    }],
    end: 4, left: [],
  };
  const xml = MX.write(sc).text;
  assert.match(xml, /<accent\/>/, 'voice 1 accent preserved');
  assert.match(xml, /<staccato\/>/, 'voice 2 staccato preserved on same-beat same-pitch note');
  console.log('ok   Reg 5: S88MusicXml.write preserves per-voice metadata on same-beat same-pitch notes');
}

// 6. S88ScoreFollow preserves/recomputes playMap across Arrange section ops so repeats stay active
{
  await initBars(4, 4, 4);
  await C.exec('track.select', { t: 1 });
  await C.exec('notation.note.put', { t: 1, bar: 0, step: 0, n: 60, l: 16, v: 90 });
  await C.exec('notation.note.put', { t: 1, bar: 1, step: 0, n: 62, l: 16, v: 90 });
  await C.exec('notation.repeat.set', { fromBar: 0, toBar: 1, times: 2 });
  await C.exec('section.add', { at: 0, bars: 2 });
  const sc = S.fromSong(M.song, { preserveRepeats: true });
  assert.ok(sc.repeats?.length === 1, 'repeat still preserved in ScoreDoc after Arrange section.add');
  assert.equal(sc.repeats[0].fromBar, 2, 'repeat bar range shifted to bar 2');
  console.log('ok   Reg 6: S88ScoreFollow keeps playMap/repeats intact after Arrange section.add');
}

// Exercise the whole conversion through the song, including the editor's
// written bar addresses. Collect independent failures in one run.
const faults = [];
async function check(label, action) {
  try { await action(); console.log('ok  ', label); }
  catch (e) { faults.push(label); console.log(label, e.stack.slice(0, 500)); }
}
const put = args => C.exec('notation.note.put', { t: 1, n: 60, bar: 0, l: 4, ...args });
const written = () => S.fromSong(M.song, { preserveRepeats: true });
const part = () => written().parts.find(p => p.trackIdx === 1);
await check('extra note leaves existing pen strokes alone', async () => {
  await initBars(2);
  await C.exec('chalk.draw', { t: 1, strokes: [{ k: 0, m: [0,6000,90,128,6500,90] }] });
  const before = clone(M.song);
  assert.equal(before.tracks[1].chalk.strokes.length, 1);
  await put({ step: 8 });
  assert.deepEqual(M.song.tracks[1].chalk, before.tracks[1].chalk);
  Doc.undo();
  assert.deepEqual(clone(M.song), before);
});
await check('late attack in final bar does not append a section', async () => {
  await initBars(1);
  await put({ step: 12 });
  assert.equal(written().bars.length, 1);
});
await check('erase one explicit rest only', async () => {
  await initBars(2);
  await put({});
  for (const step of [4, 8]) await put({ rest: true, step });
  await C.exec('notation.erase', { t: 1, fromBar: 0, step: 4, vc: 1, rests: true, marks: false });
  assert.equal(part().notes.length, 1);
  assert.deepEqual(M.song.score.rests.map(r => r.at), [2]);
});
await check('written tie retains its tail inside repeat', async () => {
  await initBars(2);
  await put({ step: 12, l: 8 });
  await C.exec('notation.repeat.set', { fromBar: 0, toBar: 1, times: 2 });
  assert.equal(part().notes[0].d, 2);
});
await check('section repeat in 6/8 includes four written bars', async () => {
  await initBars(3, 6, 8);
  await put({ bar: 3 });
  const s = clone(M.song);
  s.sections[0].repeat = 2;
  Doc.load(s);
  assert.deepEqual(written().playOrder, [0,1,2,3,0,1,2,3]);
});
await check('one bar of a looping pattern can be edited', async () => {
  await initBars(3);
  await put({});
  const s = clone(M.song);
  const p = s.scenes[0].pats[1];
  s.tracks[1].patterns[p].len = 16;
  Doc.load(s);
  await C.exec('notation.note.edit', { t: 1, p, i: 0, bar: 1, dn: 2 });
  assert.deepEqual(part().notes.map(x => x.n), [60,62,60]);
  Doc.undo();
  assert.deepEqual(part().notes.map(x => x.n), [60,60,60]);
});
await check('transposition follows the part through compressed import', async () => {
  await initBars(1);
  await put({});
  const transpose = { diatonic: -1, chromatic: -2 };
  await C.exec('notation.attr.set', { t: 1, transpose });
  assert.deepEqual(part().transpose, transpose);
  const read = await MX.open(await MX.writeMxl(written()), 'song.mxl');
  const lib = { patches: L.loadPresets('patches'), kits: L.loadPresets('kits') };
  const back = S.fromSong(S.toSong(read, lib).song).parts.find(p => p.notes.length);
  assert.equal(back.notes[0].n, 60);
  assert.deepEqual(back.transpose, transpose);
});
await check('truncated and mismatched score files are refused', async () => {
  await initBars(1);
  await put({});
  const xml = MX.write(written()).text;
  assert.throws(() => MX.read(xml.slice(0, xml.lastIndexOf('</score-partwise>'))));
  assert.throws(() => MX.read(xml.replace('</pitch>', '</wrong>')));
  await assert.rejects(MX.open(MX.writeMxlSync(written()).slice(0, -80)));
});
await check('percussion hits map back to their line', () => {
  const out = window.S88ScoreWindow.engrave([{ drums: true, notes: [{ s: 0, l: 2, n: 36 }] }],
    { start: 0, steps: 16, barSteps: 16, num: 4, den: 4 });
  const hit = out.hits.find(h => h.kind === 'note');
  assert.equal(out.geom.pitchToY(0, 36), hit.cy);
});
await check('mixed meters keep the actual window length and rest', () => {
  const out = window.S88ScoreEngrave.engrave([{
    notes: [], explicitRests: [{ t: 1, d: 1, voice: 1 }]
  }], { steps: 8, barSteps: 16, barMeta: [{ lenBeats: 1 }, { lenBeats: 1 }] });
  assert.equal(out.bars.length, 2);
  assert.equal(out.bars[1].beat0, 1);
  assert.ok(out.hits.some(h => h.explicit));
});
await check('tempo swing, tuplets and words survive the song round trip', async () => {
  await initBars(2);
  const s = clone(M.song);
  s.swing = 63;
  s.swingDiv = 8;
  Doc.load(s);
  await put({ notes: [60,64,67].map((n,i) => ({
    n, s: i * 4 / 3, l: 4 / 3, tup: [3,2], w: ['Sun','and','rain'][i],
  })) });
  const lib = { patches: L.loadPresets('patches'), kits: L.loadPresets('kits') };
  const back = S.toSong(MX.read(MX.write(written()).text), lib).song;
  assert.equal(back.swing, 63);
  assert.equal(back.swingDiv, 8);
  const notes = S.fromSong(back).parts.find(p => p.notes.length).notes;
  assert.deepEqual(notes.map(n => n.w), ['Sun','and','rain']);
  assert.ok(notes.every(n => n.tup?.[0] === 3));
});
await check('meter and key changes start at the named bar and persist', async () => {
  await initBars(4);
  await C.exec('notation.attr.set', { t: 1, bar: 1, num: 3, den: 4, fifths: 2 });
  await put({bar: 3, step: 0});
  assert.deepEqual(written().bars.slice(0,4).map(b => b.lenBeats), [4,3,3,3]);
  assert.equal(part().notes[0].barIndex, 3);
  assert.equal(part().notes[0].t, 10);
});
await check('marks are part of the exported notes', async () => {
  await initBars(2);
  await put({bar: 1});
  await C.exec('notation.note.edit', { dy: 'sfz', art: 'tenuto', w: 'Light' });
  const xml = MX.write(written()).text;
  assert.ok(xml.includes('<sfz/>') && xml.includes('<tenuto/>') && xml.includes('Light'));
});
await check('editing a repeated note in 6/8 reaches both passes', async () => {
  await initBars(3, 6, 8);
  await put({});
  await C.exec('notation.repeat.set', { fromBar: 0, toBar: 1, times: 2 });
  const x = part().notes[0];
  await C.exec('notation.note.edit', { t: 1, p: x.patternIdx, i: x.noteIdx, bar: 0, dn: 2 });
  const heard = () => S.fromSong(M.song).parts.find(p => p.trackIdx === 1).notes.map(n => n.n);
  assert.deepEqual(heard(), [62,62]);
  Doc.undo();
  assert.deepEqual(heard(), [60,60]);
});
await check('short pattern continues through a section split for a repeat', async () => {
  await initBars(6);
  await put({});
  await put({bar: 1, n: 64});
  const s = clone(M.song);
  s.tracks[1].patterns[s.scenes[0].pats[1]].len = 32;
  Doc.load(s);
  await C.exec('notation.repeat.set', { fromBar: 2, toBar: 3, times: 2 });
  assert.deepEqual(part().notes.map(n => n.n), [60,64,60,64,60,64]);
});
await check('a first note creates its section in the same undo step', async () => {
  await initBars(1);
  const s = clone(M.song);
  s.sections = [];
  Doc.load(s);
  await put({});
  assert.equal(part().notes.length, 1);
  Doc.undo();
  assert.equal(M.song.sections.length, 0);
});
await check('repeat passes take insert and erase together', async () => {
  await initBars(3, 6, 8);
  await put({});
  await C.exec('notation.repeat.set', { fromBar: 0, toBar: 1, times: 2 });
  await put({ bar: 1, n: 66 });
  const pitches = () => S.fromSong(M.song).parts.find(p => p.trackIdx === 1).notes.map(n => n.n);
  assert.deepEqual(pitches(), [60,66,60,66]);
  await C.exec('notation.erase', { t: 1, fromBar: 1, toBar: 1 });
  assert.deepEqual(pitches(), [60,60]);
  const x = part().notes[0];
  await C.exec('notation.erase', { t: 1, p: x.patternIdx, idxs: [x.noteIdx], bar: 0 });
  assert.deepEqual(pitches(), []);
});
await check('moving a player carries written attributes and marks', async () => {
  await initBars(4);
  await put({bar: 1});
  await C.exec('notation.note.edit', { dy: 'p' });
  await C.exec('notation.attr.set', { t: 1, bar: 0, fifths: 1,
    transpose: { chromatic: -2 } });
  await put({bar: 3, rest: true});
  await C.exec('track.move', { from: 1, to: 0 });
  assert.equal(M.song.score.marks[0].t, 0);
  assert.equal(M.song.score.transpose.t0.chromatic, -2);
  assert.equal(M.song.score.rests[0].part, 0);
});
await check('written gap before the next beat stays a rest', () => {
  const out = window.S88ScoreWindow.engrave([{ notes: [
    { s: 0, l: 2, n: 60 }, { s: 4, l: 4, n: 64 }
  ] }], { start: 0, steps: 16, barSteps: 16, num: 4, den: 4, systemWidth: 380 });
  assert.equal(out.hits.find(h => h.kind === 'note').dur, .5);
});
await check('transposing part uses written pitch on paper and sounding pitch on input', () => {
  const out = window.S88ScoreEngrave.engrave([
    { clef: 'treble', transpose: { chromatic: -2 }, notes: [{ s: 0, l: 4, n: 60 }] },
    { clef: 'treble', notes: [{ s: 0, l: 4, n: 62 }] }
  ], { steps: 16, barSteps: 16, systemWidth: 390 });
  const [a,b] = out.hits.filter(x => x.kind === 'note');
  assert.equal(a.cy - out.staffBoxes[0].topY, b.cy - out.staffBoxes[1].topY);
  assert.equal(out.geom.pitchToY(0, 60), a.cy);
  assert.equal(out.geom.yToPitch(0, a.cy).midi, 60);
});
await check('two voices share an accidental until the barline', () => {
  const out = window.S88ScoreEngrave.engrave([{ clef: 'treble', notes: [
    { s: 0, n: 66, l: 4, vc: 1 }, { s: 8, n: 66, l: 4, vc: 2 },
    { s: 16, n: 66, l: 4, vc: 1 },
  ] }], { steps: 32, barSteps: 16, num: 4, den: 4 });
  const heads = [...out.svg.matchAll(/<g class="score-note" data-s0="([\d.]+)"[^>]*>(.*?)<\/g>/g)];
  heads.sort((a,b) => +a[1] - +b[1]);
  assert.deepEqual(heads.map(m => m[2].includes('accidentalSharp')), [true,false,true]);
});
await check('marking follows the edited attack', async () => {
  await initBars(1);
  await put({});
  await C.exec('notation.note.edit', { dy: 'pp', art: 'tenuto' });
  await C.exec('notation.note.edit', { ds: 2, dn: 2 });
  const x = part().notes[0];
  assert.deepEqual(x.dynamics, ['pp']);
  assert.deepEqual(x.articulations, ['tenuto']);
});
await check('one inserted 6/8 bar moves the next note by twelve steps', async () => {
  await initBars(3,6,8);
  await put({ bar: 1 });
  const snapshot = clone(M.song);
  await C.exec('notation.bar.insert', { at: 1 });
  assert.equal(part().notes[0].t, 6);
  assert.equal(written().bars.length, 5);
  await C.exec('notation.bar.remove', { at: 1 });
  assert.equal(part().notes[0].t, 3);
  Doc.undo();
  Doc.undo();
  assert.deepEqual(clone(M.song), snapshot);
});
await check('a mixed meter repeat uses each written length', async () => {
  await initBars(4);
  await C.exec('notation.attr.set', { t: 1, bar: 1, num: 3, den: 4 });
  await put({ bar: 2 });
  await C.exec('notation.repeat.set', { fromBar: 1, toBar: 2, times: 2 });
  const heard = S.fromSong(M.song).parts.find(p => p.trackIdx === 1);
  assert.deepEqual(heard.notes.map(n => n.t), [7,13]);
});
await check('invalid XML attributes and oversized text files are refused', async () => {
  await initBars(1);
  await put({});
  const xml = MX.write(written()).text;
  assert.throws(() => MX.read(xml.replace('<part id=', '<part broken id=')));
  await assert.rejects(MX.open(new TextEncoder().encode(xml), 'piece.xml', { maxBytes: 1024 }));
});
await check('6/8 repeat keeps patterns and scenes outside the arrangement', async () => {
  await initBars(3,6,8);
  await put({});
  const s = clone(M.song);
  const spare = s.tracks[1].patterns.length;
  s.tracks[1].patterns.push({ name: 'unused', len: 16, notes: [] });
  s.scenes.push({ ...clone(s.scenes[0]), id: 'spare' });
  Doc.load(s);
  await C.exec('notation.repeat.set', { fromBar: 0, toBar: 1, times: 2 });
  assert.equal(M.song.tracks[1].patterns[spare]?.name, 'unused');
  assert.ok(M.song.scenes.some(sc => sc.id === 'spare'));
});
await check('bar insert and remove preserve every turn of a short loop', async () => {
  await initBars(4);
  await put({});
  const s = clone(M.song);
  s.tracks[1].patterns[s.scenes[0].pats[1]].len = 16;
  Doc.load(s);
  await C.exec('notation.bar.insert', { at: 1 });
  assert.deepEqual(part().notes.map(n => n.barIndex), [0,2,3,4]);
  Doc.undo();
  await C.exec('notation.bar.remove', { at: 1 });
  assert.deepEqual(part().notes.map(n => n.barIndex), [0,1,2]);
});
await check('erasing a note leaves no marking for its replacement', async () => {
  await initBars(1);
  await put({});
  await C.exec('notation.note.edit', { dy: 'pp', art: 'tenuto' });
  const x = part().notes[0];
  await C.exec('notation.erase', { t: 1, p: x.patternIdx, idxs: [x.noteIdx], bar: 0 });
  assert.equal(part().notes.length, 0);
  await put({});
  assert.equal(part().notes[0].dynamics, undefined);
  assert.equal(part().notes[0].articulations, undefined);
});
await check('markings return to their player after a MusicXML song import', async () => {
  await initBars(2);
  await put({bar: 1});
  await C.exec('notation.note.edit', { dy: 'sfz', art: 'tenuto', orn: 'turn', fi: 3 });
  const xml = MX.write(written()).text;
  const lib = { patches: L.loadPresets('patches'), kits: L.loadPresets('kits') };
  const s = S.toSong(MX.read(xml), lib).song;
  const back = S.fromSong(s, { preserveRepeats: true }).parts.find(p => p.notes.length);
  assert.deepEqual(back.notes[0].dynamics, ['sfz']);
  assert.ok(back.notes[0].articulations.includes('tenuto'));
  assert.deepEqual(back.notes[0].ornaments, ['turn']);
  assert.equal(back.notes[0].fi, 3);
});
await check('show a changed meter only once within the system', () => {
  const out = window.S88ScoreWindow.engrave([{ clef: 'treble', notes: [] }], {
    start: 0, steps: 40, barSteps: 16, num: 4, den: 4, systemWidth: 960,
    barMeta: [4,3,3].map(num => ({ num, den: 4, lenBeats: num })),
  });
  assert.equal((out.svg.match(/<use href="#[^"]*-timeSig3"/g) || []).length, 1);
});
await check('a clef change moves only later notes and hit targets', () => {
  const out = window.S88ScoreWindow.engrave([{ clef: 'treble', notes: [
    { s: 0, n: 60, l: 4 }, { s: 16, n: 60, l: 4 }
  ] }], {
    start: 0, steps: 32, barSteps: 16, systemWidth: 960,
    barMeta: [{}, { clefChanges: [{ staff: 1, sign: 'F', line: 4 }] }],
  });
  const [a,b] = out.hits.filter(q => q.kind === 'note');
  assert.ok(a.cy > b.cy);
  assert.equal(out.geom.pitchToY(0, 60, null, 0), a.cy);
  assert.equal(out.geom.yToPitch(0, b.cy, 1).midi, 60);
});
await check('SVG uses written ending numbers and brackets independent parts', () => {
  const score = {
    bars: [{ lenBeats: 4, ending: [2], endingStop: 'discontinue' }],
    parts: ['a','b','c','d'].map(id => ({ id, name: id, notes: [] })),
  };
  const svg = window.S88ScoreEngrave.svgFile(score);
  assert.match(svg, /data-ending="2\."/);
  assert.match(svg, /class="score-bracket"/);
});
await check('Arrange moves sparse changes and later rests with the music', async () => {
  await initBars(6);
  await put({});
  await C.exec('notation.attr.set', { t: 1, bar: 3, fifths: 2 });
  await put({ bar: 5, rest: true });
  await C.exec('section.add', { at: 0, bars: 2 });
  assert.equal(written().bars.findIndex(b => b.fifths === 2), 5);
  assert.equal(M.song.score.rests[0].bar, 7);
});
await check('Notation opens the written parts and mounts only nearby systems', async () => {
  // Exercise the view's sizing, selection and scroll handlers without a browser.
  const noop = () => {};
  const controls = new Map();
  /** @type {Record<string, (event?:object)=>void>} */
  const events = {};
  function h(/** @type {string} */ _tag, attrs = {}, ...children) {
    const el = { dataset: {}, ...attrs, children, style: attrs.style || {},
      isConnected: true, getClientRects: () => [1],
      clientWidth: 354, clientHeight: 560, offsetHeight: 34, scrollTop: 0,
      addEventListener(k, fn) { const prev=this[k]; this[k]=e=>{prev?.(e); fn(e);}; },
      append(child) { this.children.push(child); child.remove = () => {
        this.children.splice(this.children.indexOf(child), 1);
      }; },
      replaceChildren(...items) { this.children = items; },
      prepend: noop, focus: noop, contains: () => true, getBoundingClientRect: () => ({top:0,left:0,right:354,bottom:200}),
      setAttribute(/** @type {string} */ k, /** @type {string} */ v) { Reflect.set(this, k, v); },
      querySelector: (/** @type {string} */ sel) => sel === '.ink' ? el.children[0]
        : controls.get(sel.match(/^\[data-k=(.+)\]$/)?.[1] ?? ''),
      querySelectorAll: () => [],
      classList: { add: noop, toggle: noop },
    };
    controls.set(attrs['data-k'] || attrs.class, el);
    return el;
  }
  const body = h('body');
  const document = { body, activeElement: null };
  let lang = 'en';
  const language = {
    lang: () => lang,
    t: (/** @type {string} */ key) => lang + '-' + key,
  };
  let tick = noop;
  let tool = (/** @type {string} */ _id) => {};
  let savedFont = 'bravura';
  const localStorage = { getItem() {
    if (!savedFont) throw Error('Storage refused');
    return savedFont;
  } };
  const room = { made: {}, need: noop };
  /** @typedef {(k:number,x:number,y:number,x0?:number,y0?:number)=>void} Zoom */
  /** @type {{by?:Zoom}} */
  const hand = {};
  /** @type {Map<number,()=>void>} */
  const pending = new Map();
  let token = 0, ms = 0;
  const queue = (/** @type {()=>void} */ fn) => {
    if (fn.name === 'tick') { tick = fn; return 0; }
    pending.set(++token, fn);
    return token;
  };
  const cancel = (/** @type {number} */ id) => pending.delete(id);
  function advance() {
    const [id, fn] = pending.entries().next().value ?? [];
    assert.ok(id && fn);
    pending.delete(id);
    fn();
  }
  function rest() {
    for (let i = 0; pending.size && i < 1000; ++i) advance();
    assert.equal(pending.size, 0);
  }
  const host = Object.assign(Object.create(window), {
    S88Rooms: room, S88L10n: language,
    S88Plain: { h, closeMenu: noop,
      choice(/** @type {[string,object,string,typeof tool]} */ ...args) {
        tool = args[3];
        return h('div');
      },
    },
    setTimeout: queue, clearTimeout: cancel,
    S88Pinch: {
      on(/** @type {object} */ _el, /** @type {{by:Zoom}} */ opts) {
        hand.by = opts.by;
        return noop;
      },
      keys: () => noop,
    },
    addEventListener(/** @type {string} */ k, /** @type {()=>void} */ fn) { events[k]=fn; },
    removeEventListener(/** @type {string} */ k, /** @type {()=>void} */ fn) { if (events[k] === fn) delete events[k]; },
  });
  vm.runInNewContext(readFileSync(new URL('../ui/room-score.js', import.meta.url), 'utf8'), {
    window: host, document, localStorage, performance: { now: () => ++ms },
    requestAnimationFrame: queue, cancelAnimationFrame: cancel,
    ResizeObserver: class { observe() {} disconnect() {} },
  });
  let running = false, playBar = 0;
  const g = { U: { t: 2, k: 0 }, playing: () => running, barNow: () => playBar,
    nice: String, perBar: () => 16, heard: noop, paint: noop, secBars: q => q.bars,
    patAt: (k, t) => window.S88Edits.sceneOf(M.song, k)?.pats[t] ?? -1 };
  const open = () => room.made.score(h('div'), g);
  const systems = () => controls.get('sc-roll').children.filter(e => e.class === 'sc-bars');
  const pressed = () => controls.get('staff-all')['aria-pressed'];
  const load = name => window.S88Schema.readSong(JSON.parse(
    readFileSync(new URL('../ui/songs/' + name + '.json', import.meta.url), 'utf8')));
  Doc.load(load('hymn'));
  const view = await open();
  assert.equal(pressed(), 'true');
  assert.equal(systems()[0]['data-bar'], 0);
  assert.ok(systems().length < 6);
  const paper = controls.get('paper');
  paper.scrollTop = Math.floor(parseFloat(controls.get('sc-roll').style.height) / 2);
  paper.scroll();
  assert.ok(systems().every(e => e['data-bar'] > 0));
  assert.ok(systems().some(e => e['data-bar'] === 12));
  assert.ok(new Set(systems().map(e => e.style.height)).size > 1);
  controls.get('player').onchange({ target: { value: '2' } });
  view.paint();
  assert.equal(pressed(), 'false');
  view.close();
  const back = await open();
  assert.equal(pressed(), 'false');
  back.close();

  const song = load('fugue');
  Doc.load(song);
  const fugue = await open();
  assert.equal(pressed(), 'true');
  fugue.close();
  const plain = clone(song);
  plain.name = 'Quarters';
  for (const scene of plain.scenes) scene.pats[2] = 0;
  plain.tracks.forEach((tr, t) => {
    for (const p of tr.patterns) p.notes = t !== 2 ? [] :
      Array.from({ length: p.len / 4 }, (_, i) => ({ s: i * 4, l: 4, n: 48, v: 90 }));
  });
  Doc.load(plain);
  const single = await open();
  assert.equal(pressed(), 'false');
  const ink = systems()[0].children[0].innerHTML;
  assert.equal((ink.match(/class="score-note"/g) || []).length, 8);
  assert.equal(systems()[1]['data-bar'], 2);
  assert.ok(parseFloat(systems()[4].style.top) < 560);
  const down = (note,shiftKey=false,bar=0) => {
    controls.get('paper').pointerdown({button:0,clientX:96,clientY:45,shiftKey,
      target:{closest:sel=>sel==='.score-note'?{dataset:{track:2,note,bar}}:null}});
  };
  const up = () => {
    if (!events.pointerup) throw Error('Missing pointerup handler');
    events.pointerup({type:'pointerup'});
  };
  const click = (...args) => { down(...args); up(); };
  click(0);
  click(1,true);
  assert.equal(window.S88Notation.getSelection().notes.length,4);
  click(2);
  assert.deepEqual(Array.from(window.S88Notation.getSelection().notes,x=>x.i),[2]);
  single.close();

  const duet=clone(plain);
  delete duet.score; duet.tracks[2].cur=0;
  duet.sections=[0,1].map(i=>({scene:duet.scenes[i].id,bars:1,repeat:1}));
  duet.tracks[2].patterns=[0,1].map(i=>{
    duet.scenes[i].pats[2]=i;
    const p=window.S88Edits.newPattern('Duet',16);
    p.notes=(i?[67]:[60,64,65]).map((n,j)=>M.note({s:j*4,n,l:1,v:90}));
    return p;
  });
  Doc.load(duet);
  const drag=await open();
  click(0);
  click(0,true,1);
  down(0,false,1);
  controls.get('paper').pointermove({clientX:121,clientY:45});
  up();
  const selected=window.S88Notation.getSelection().notes;
  assert.deepEqual(Array.from(selected,x=>[x.bar,x.s]),[[0,1],[0,5],[0,9],[1,1]]);
  Doc.undo();
  assert.deepEqual(M.song,duet);
  drag.close();

  const snapped=clone(duet), preview=[];
  snapped.key=0; snapped.scale='MAJOR';
  snapped.progs=[{id:'p',chords:[{deg:'I',q:'MAJ',beats:1},{deg:'IV',q:'MAJ',beats:3}]}];
  snapped.scenes.forEach(sc=>sc.prog='p');
  snapped.tracks[2].follow='CHORD TONES';
  snapped.tracks[2].patterns[0].notes=[M.note({s:3,o:60,n:60,l:1}),M.note({s:6,n:65,l:1})];
  Doc.load(snapped);
  g.heard=(_t,n)=>preview.push(n);
  const arrows=await open();
  click(0);
  assert.equal(preview.at(-1),60);
  click(1,true);
  arrows.keys({target:{},key:'ArrowUp',altKey:true,preventDefault:noop});
  const staffKeys=()=>S.fromSong(M.song).parts.find(p=>p.trackIdx===2).notes.slice(0,2).map(n=>n.n);
  assert.deepEqual(staffKeys(),[64,69]);
  Doc.undo();
  assert.deepEqual(staffKeys(),[60,65]);
  const on=M.noteOn, off=M.noteOff;
  try {
    M.noteOn=g.heard; M.noteOff=noop;
    preview.length=0;
    down(0);
    for (let clientY=40;clientY>=-26;clientY-=2)
      controls.get('paper').pointermove({clientX:96,clientY});
    assert.deepEqual(preview,[...preview].sort((a,b)=>a-b));
    up();
    assert.notEqual(staffKeys()[0],60);
    assert.equal(preview.at(-1),staffKeys()[0]);
  } finally { M.noteOn=on; M.noteOff=off; arrows.close(); }

  // A second room can open on Bravura without changing the first room's printout.
  const pack = JSON.parse(readFileSync(new URL('../ui/fonts/smufl/leland.json', import.meta.url), 'utf8'));
  assert.ok(host.S88ScoreEngrave.registerFont('leland', pack));
  savedFont = 'leland';
  delete plain.score;
  plain.sections = Array.from({length: 50}, () => ({scene: plain.scenes[0].id, bars: 10, repeat: 1}));
  Doc.load(plain);
  const first = await open(), print = events.beforeprint, release = events.afterprint;
  assert.ok(systems().length < 18);
  assert.ok(systems()[0].children[0].innerHTML.includes(pack.g.noteheadBlack.d));
  savedFont = '';
  const second = await open();
  assert.ok(!systems()[0].children[0].innerHTML.includes(pack.g.noteheadBlack.d));
  if (!print || !release) throw Error('Missing print handlers');
  print();
  const lines = controls.get('sc-print').children;
  assert.equal(lines.length, 250);
  assert.ok(lines.every((/** @type {{innerHTML:string}} */ line) => line.innerHTML.includes(pack.g.noteheadBlack.d)));
  release();
  assert.equal(body.children.length, 0);
  first.close();
  second.close();
  assert.equal(events.beforeprint, undefined);
  savedFont = 'bravura';

  plain.sections = [];
  Doc.load(plain);
  const empty = await open();
  assert.ok(parseFloat(systems()[0].style.top) > 12 + controls.get('rnone').offsetHeight);
  empty.close();

  // Two bars on a phone become one. Drive the room through the pinch callback.
  plain.sections = [{scene: plain.scenes[0].id, bars: 16, repeat: 1}];
  assert.ok(Doc.load(plain));
  const win = host.S88ScoreWindow;
  const drawings = new Map();
  host.S88ScoreWindow = {
    ...win,
    engrave(/** @type {unknown[]} */ ...args) {
      const got = win.engrave(...args);
      drawings.set(got.svg, got);
      return got;
    },
  };
  const zoomed = await open(), by = hand.by;
  assert.ok(by);
  const page = controls.get('paper'), roll = controls.get('sc-roll');
  const drawing = (i = 0) => drawings.get(systems()[i].children[0].innerHTML);
  const initial = drawing(), made = win.made;
  const note = initial.hits.find((/** @type {{barIndex:number}} */ h) => h.barIndex === 1);
  const x = note.cx, y = parseFloat(systems()[0].style.top) + note.cy;
  assert.equal(initial.bars.length, 2);
  by(1.1, x, y);
  by(1.3, x + 10, y + 20, x, y);
  assert.equal(drawing(), initial);
  assert.equal(win.made, made);
  const [dx, dy, k] = roll.style.transform.match(/[-+0-9.]+/g).map(Number);
  assert.ok(Math.abs(dx + x * k - x - 10) < .001);
  assert.ok(Math.abs(dy + y * k - y - 20) < .001);
  const rect = () => ({left: dx, top: dy + 16 * k, right: dx + 354 * k, bottom: 200});
  systems()[0].getBoundingClientRect = systems()[0].children[0].getBoundingClientRect = rect;
  page.pointerdown({button:0, clientX:x+10, clientY:y+20, target:{}});
  up();
  assert.equal(host.S88Notation.getSelection().notes[0]?.bar, 1);
  assert.equal(win.made, made);
  advance();
  advance();
  assert.equal(drawing(), initial, 'partial layout stays off the page');
  rest();
  assert.equal(roll.style.transform, '');
  assert.equal(win.made - made, systems().length);
  const line = systems().findIndex((/** @type {{'data-bar':number}} */ e) => e['data-bar'] === 1);
  const next = drawing(line);
  assert.equal(next.bars.length, 1);
  assert.equal(next.geom.barAtX(x + 10).barIndex, 1);
  const top = parseFloat(systems()[line].style.top) - page.scrollTop;
  assert.ok(Math.abs(top + next.hits[0].cy - (y + 20)) < .01);
  by(1.1, x, y);
  by(1/1.1, x, y);
  rest();
  assert.equal(drawing(line), next, 'unchanged systems reuse their drawing');

  const head = () => drawing().hits[0].pitch;
  const original = head();
  by(.99, x, y);
  advance();
  assert.notEqual(await C.exec('notation.note.edit', {t:2,p:0,i:0,dn:1}), false);
  zoomed.paint();
  rest();
  assert.notEqual(head(), original);
  by(1.01, x, y);
  Doc.undo();
  zoomed.paint();
  rest();
  assert.equal(head(), original);
  by(1.02, x, y);
  advance();
  advance();
  const other = clone(plain);
  other.name = 'Higher';
  other.tracks[2].patterns[0].notes[0].n += 12;
  assert.ok(Doc.load(other));
  zoomed.paint();
  rest();
  assert.equal(head(), original + 12);
  page.clientWidth = 1080;
  zoomed.paint();
  const wide = drawing();
  const pointed = wide.bars.at(-1);
  assert.ok(wide.bars.length >= 3);
  const marks = (/** @type {string} */ svg) => svg.replace(/\bs\d+-/g, 'sN-');
  const printed = () => {
    events.beforeprint?.();
    const lines = controls.get('sc-print').children.map(
      (/** @type {{innerHTML:string}} */ e) => marks(e.innerHTML));
    events.afterprint?.();
    return lines;
  };
  const firstPage = printed();
  const startX = pointed.x1 - 30;
  const startY = parseFloat(systems()[0].style.top) + wide.staffBoxes[0].topY - page.scrollTop;
  page.touchstart({touches:[{}, {}]});
  by(.5, startX, startY);
  assert.equal(pending.size, 0, 'holding two fingers still keeps the picture');
  page.touchend();
  rest();
  const smaller = printed();
  const at = drawing().bars[pointed.barIndex];
  assert.equal(at.barIndex, pointed.barIndex);
  assert.equal(systems()[0].style.top, '16px');
  assert.equal(page.scrollTop, 0);
  assert.ok(parseFloat(systems()[0].style.height) < page.clientHeight);
  const px = (at.x0 + at.x1) / 2;
  const py = 16 + drawing().staffBoxes[0].topY;
  // Force a fresh engraving at this size, independent of zoom history.
  page.clientWidth++;
  zoomed.paint();
  page.clientWidth--;
  zoomed.paint();
  assert.deepEqual(printed(), smaller);
  by(2, px, py);
  rest();
  assert.deepEqual(printed(), firstPage);
  // Pan with the pinch to the bar's natural position. Both coordinates
  // should be exact where no scroll limit intervenes.
  by(.5, px, py, startX, startY);
  rest();
  assert.equal(drawing().geom.barAtX(px).barIndex, pointed.barIndex);
  assert.ok(Math.abs(parseFloat(systems()[0].style.top) +
    drawing().staffBoxes[0].topY - page.scrollTop - py) < .01);
  assert.deepEqual(printed(), smaller);

  page.clientWidth = 1280;
  zoomed.paint();
  const disabled = (/** @type {string} */ key) => controls.get(key)['aria-disabled'];
  const beforeZoom = printed();
  const count = win.made;
  by(4, 600, 400);
  assert.equal(disabled('larger'), 'true');
  assert.equal(disabled('smaller'), 'false');
  assert.equal(win.made, count);
  const midZoom = printed();
  assert.notDeepEqual(midZoom, beforeZoom);
  rest();
  assert.deepEqual(printed(), midZoom);
  by(.1, 600, 400);
  assert.equal(disabled('larger'), 'false');
  assert.equal(disabled('smaller'), 'true');
  rest();
  assert.equal(systems()[0].style.top, '16px');

  lang = 'es';
  zoomed.paint();
  assert.equal(controls.get('staff-all').children[0], 'es-notes-all');
  assert.equal(page['aria-label'], 'es-score-score-press-a-note-to-choose');
  assert.equal(controls.get('larger').title, 'es-score-larger');

  // Losing the touched child need not involve an engraving at all.
  for (const kind of ['touchend', 'touchcancel', 'blur']) {
    const target = Object.assign(new EventTarget(), { remove: noop });
    roll.append(target);
    const pair = [{target}, {target}];
    page.touchstart({touches:[...pair, {target}]});
    by(1.1, x, y);
    page.touchend({type:'touchend', touches:pair});
    assert.equal(pending.size, 0);
    target.remove();
    if (kind === 'blur') events.blur?.();
    else target.dispatchEvent(new Event(kind));
    rest();
    assert.equal(roll.style.transform, '');
    by(1 / 1.1, x, y);
    rest();
    assert.equal(roll.style.transform, '');
  }

  // The first line on the transformed page is no longer bar zero.
  page.clientWidth = 354;
  zoomed.paint();
  page.scrollTop = 0;
  page.scroll();
  by(2, 100, 500);
  const visible = systems().filter((/** @type {{style:{top:string}}} */ e) =>
    2 * parseFloat(e.style.top) - 500 <= 12).at(-1)['data-bar'];
  assert.ok(visible > 0);
  document.activeElement = page;
  zoomed.keys({key:'Enter', target:page, preventDefault:noop});
  assert.equal(host.S88Notation.getSelection().notes[0]?.bar, visible);
  document.activeElement = null;
  rest();

  const transport = host.S88App.U.arrange;
  transport.stopBar = 0;
  tick();
  by(1.3, x, y);
  transport.stopBar = 15;
  tick();
  rest();
  tick();
  const last = systems().findIndex((/** @type {{'data-bar':number}} */ e) =>
    e['data-bar'] === 15);
  assert.ok(last >= 0);
  assert.ok(parseFloat(systems()[last].style.top) - page.scrollTop < page.clientHeight);
  transport.stopBar = 0;
  tick();
  assert.equal(page.scrollTop, 4);
  running = true;
  tick();
  by(.95, x, y);
  playBar = 15;
  tick();
  rest();
  tick();
  assert.ok(page.scrollTop > page.clientHeight);
  running = false;
  tick();

  // Follow the middle bar both ways as systems join and split.
  page.scrollTop = parseFloat(roll.style.height) / 2 - 200;
  page.scroll();
  const middle = () => {
    const i = systems().findIndex((/** @type {unknown} */ _, /** @type {number} */ i) =>
      drawing(i).bars.some((/** @type {{barIndex:number}} */ b) => b.barIndex === 8));
    assert.ok(i >= 0);
    const line = drawing(i);
    const bar = line.bars.find((/** @type {{barIndex:number}} */ b) => b.barIndex === 8);
    const y = parseFloat(systems()[i].style.top) + line.staffBoxes[0].topY - page.scrollTop;
    assert.ok(y >= 0 && y < page.clientHeight);
    return { x: (bar.x0 + bar.x1) / 2, y };
  };
  const here = middle(), before = page.scrollTop;
  by(.65, here.x, here.y);
  rest();
  const there = middle();
  assert.ok(page.scrollTop < before);
  assert.ok(Math.abs(there.y - here.y) < .01);
  by(1 / .65, there.x, there.y);
  rest();
  assert.ok(Math.abs(middle().y - here.y) < .01);
  assert.ok(Math.abs(page.scrollTop - before) < .01);

  // Give each replacement system its live rectangle, including the glide.
  function staffRect() {
    const [left, shift, ratio] = roll.style.transform?.match(/[-+0-9.]+/g)?.map(Number) ?? [0, 0, 1];
    const line = systems()[0];
    const y = parseFloat(line.style.top) * ratio + shift - page.scrollTop;
    const rect = () => ({ left, top:y, right:left + page.clientWidth * ratio,
      bottom:y + parseFloat(line.style.height) * ratio });
    line.getBoundingClientRect = line.children[0].getBoundingClientRect = rect;
    return { left, y, ratio };
  }
  const repaint = () => zoomed.paint();
  Doc.listeners.push(repaint);
  try {
    M.noteOn = M.noteOff = noop;
    for (const mode of ['select', 'note']) {
      assert.ok(Doc.load(clone(plain)));
      zoomed.paint();
      tool(mode);
      page.scrollTop = 0;
      page.scroll();
      const got = drawing(), hit = got.hits[0];
      const pitch = mode === 'note' ? hit.pitch + 7 : hit.pitch;
      const y = got.geom.pitchToY(0, pitch, null, 0);
      const x = hit.cx;
      by(1.5, x, 110);
      advance();
      const r = staffRect();
      const clientX = r.left + x * r.ratio, clientY = r.y + y * r.ratio;
      page.pointerdown({button:0, clientX, clientY, target:{}});
      const selectedPitch = () => {
        const ref = host.S88Notation.getSelection().notes[0];
        return M.song.tracks[ref.t].patterns[ref.p].notes[ref.i].n;
      };
      assert.equal(selectedPitch(), pitch);
      const move = (/** @type {number} */ y) => {
        staffRect();
        page.pointermove({clientX, clientY:y});
      };
      const space = got.staffBoxes[0].space * r.ratio;
      move(clientY - space);
      const higher = selectedPitch();
      assert.ok(higher > pitch && higher <= pitch + 4);
      move(clientY - space - .1);
      assert.equal(selectedPitch(), higher);
      by(1.1, 150, 400);
      rest();
      move(clientY - space);
      assert.equal(selectedPitch(), higher);
      const live = staffRect();
      move(live.y + drawing().geom.pitchToY(0, pitch, null, 0) * live.ratio);
      assert.equal(selectedPitch(), pitch);
      up();
      rest();
      assert.equal(roll.style.transform, '');
      by(1 / 1.65, x, 110);
      rest();
    }
  } finally {
    M.noteOn = on;
    M.noteOff = off;
    Doc.listeners.splice(Doc.listeners.indexOf(repaint), 1);
  }
  by(.9, x, y);
  zoomed.close();
  assert.equal(events.blur, undefined);
  assert.equal(events.touchend, undefined);
  assert.equal(events.touchcancel, undefined);
  assert.equal(pending.size, 0);
});
assert.deepEqual(faults, []);

console.log('notation-regressions: all passed');
process.exit(0);
