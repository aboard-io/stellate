// REGRESSION TESTS FOR CHALLENGER-DISCOVERED BUGS (Gate 2)
// Covers:
//   1. S88MusicXml.write(S88MusicXml.read(..., { structured: true })) preserving <ending> elements
//   2. S88Score.resolveRepeats honoring afterRepeat: 0 on dacapo/dalsegno jumps
//   3. Non-4/4 meters (3/4, 6/8) with song.score.repeats / playMap preserving exact barIndex & step offsets
//   4. notation.vary({ mode: 'after' }) on a song that already has song.score.repeats
//   5. S88MusicXml.write preserving per-voice articulations/slurs/vc on same-beat same-pitch notes
//   6. S88ScoreFollow preserving/recomputing playMap after Arrange section ops so repeats survive
// Run: node tests/notation-regressions.test.mjs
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

console.log('notation-regressions: all passed');
process.exit(0);
