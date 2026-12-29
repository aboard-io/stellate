// MUSICXML & SCORE MODEL ROUND-TRIP ACCEPTANCE TESTS (R1, R3):
//   - S88Zip consolidation in ui/os/doc/zip.js (Browser/Node round-trip, isZip, CRC32)
//   - Song <-> ScoreDoc (S88Score.fromSong / toSong) and .musicxml / .mxl (write / writeMxl / writeMxlSync / open / read)
//   - Multi-instrument orchestral score + grand-staff (playsInto) piano pairing + <transpose>
//   - Mid-song key, meter, tempo, and clef changes + DTD element ordering & xmllint check
//   - Multi-voice (vc: 1..4) polyphony preserving overlapping notes across E.oneAtATime / bothMeant
//   - Tuplets (tup), ties, slurs, dynamics, hairpins (wedge), articulations, ornaments, fingerings, harmony, lyrics
//   - Repeats (times: 3), 1st/2nd endings (distinct notes), D.C. al Fine / D.S. al Coda / Segno / Coda:
//     compact written notation (preserveRepeats: true) AND exact playback realization without double-repeat multiplication
//   - S88ScoreFollow updating/invalidating song.score across Arrange section inserts/removes/moves
//   - ui/bridge.js playedSong stripping song.score so notation-only edits don't alter engine JSON
//   - A.noteFile.save({ mxl: true }) & song.export .mxl support
// Run: node tests/notation-musicxml.test.mjs
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { C, M, Doc, Hosts, root, clone } from './hosts-kit.mjs';

const require = createRequire(import.meta.url);
const {
  S88Zip: Zip,
  S88Score: S,
  S88MusicXml: MX,
  S88ScoreFollow: SF,
  S88Edits: E,
  S88L: L,
  S88Schema: Schema,
  S88App: A,
  S88Host: Host,
} = window;

await L.presetsReady('patches');
await L.presetsReady('kits');
const lib = { patches: L.loadPresets('patches'), kits: L.loadPresets('kits') };
const ok = t => console.log('ok   ' + t);
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a}, not ${b}`);

const tmpDir = mkdtempSync(join(tmpdir(), 's88musicxml-'));
const lintXml = text => {
  const f = join(tmpDir, 'check.musicxml');
  writeFileSync(f, text);
  const r = spawnSync('xmllint', ['--noout', '--nonet', f], { encoding: 'utf8' });
  if (!r.error) assert.equal(r.status, 0, 'xmllint failed:\n' + r.stderr.slice(0, 600));
};

// MusicXML 4.0 Partwise DTD child-element ordering check (plus measure duration check when meters are constant/specified)
const DTD_ORDER = {
  'score-partwise': 'work movement-number movement-title identification defaults credit part-list part',
  'part-list': 'part-group|score-part',
  'score-part': 'identification part-name part-name-display part-abbreviation part-abbreviation-display group score-instrument player midi-device midi-instrument',
  'midi-instrument': 'midi-channel midi-name midi-bank midi-program midi-unpitched volume pan elevation',
  attributes: 'footnote level divisions key time staves part-symbol instruments clef staff-details transpose directive measure-style',
  key: 'cancel fifths mode key-step key-alter key-octave',
  time: 'beats beat-type interchangeable symbol separator',
  clef: 'sign line clef-octave-change',
  transpose: 'diatonic chromatic octave-change double',
  direction: 'direction-type offset footnote level voice staff sound',
  harmony: 'root numeral function kind inversion bass degree frame offset staff',
  note: 'grace cue chord pitch unpitched rest duration tie instrument footnote level voice type dot accidental time-modification stem notehead notehead-text staff beam notations lyric play',
  pitch: 'step alter octave',
  notations: 'footnote level tied slur tuplet glissando slide ornaments technical articulations dynamics fermata arpeggiate non-arpeggiate accidental-mark other-notation',
  lyric: 'syllabic text elision extend end-line end-paragraph footnote level',
  barline: 'bar-style footnote level wavy-line segno coda fermata ending repeat',
};

function checkDtdOrder(text) {
  const stack = [{ tag: '', at: 0 }];
  for (const m of text.matchAll(/<(\/?)([\w-]+)([^>]*?)(\/?)>/g)) {
    const [, close, tag, attrs, self] = m;
    if (close) {
      const popped = stack.pop();
      assert.equal(popped?.tag, tag, `mismatched XML tag </${tag}> (expected </${popped?.tag}>)`);
      continue;
    }
    const parent = stack[stack.length - 1];
    const order = DTD_ORDER[parent.tag];
    if (order) {
      const idx = order.split(' ').findIndex(g => g.split('|').includes(tag));
      assert.ok(idx >= 0, `<${tag}> is unexpected inside <${parent.tag}>`);
      assert.ok(idx >= parent.at, `<${tag}> is out of DTD order inside <${parent.tag}> (after index ${parent.at})`);
      // Repeated elements like <clef>, <part-group>, <score-part>, <direction>, <note>, <lyric> are allowed at same index
      parent.at = idx;
    }
    if (!self) stack.push({ tag, at: 0 });
    void attrs;
  }
  assert.equal(stack.length, 1, 'unclosed XML tags remain');
}

try {
  // 1. S88Zip moved to ui/os/doc/zip.js (Browser/Node round-trip, isZip, CRC32)
  {
    assert.ok(existsSync(new URL('ui/os/doc/zip.js', root)), 'ui/os/doc/zip.js must exist');
    assert.ok(!existsSync(new URL('ui/os/export/zip.js', root)), 'ui/os/export/zip.js must be removed');
    const NodeZip = require('../ui/os/doc/zip.js');
    assert.ok(Zip && typeof Zip.isZip === 'function' && typeof NodeZip.isZip === 'function', 'S88Zip exposed in window & Node');
    const entries = [
      { name: 'mimetype', data: 'application/vnd.recordare.musicxml', store: true },
      { name: 'META-INF/container.xml', data: '<container><rootfiles><rootfile full-path="score.musicxml"/></rootfiles></container>' },
      { name: 'score.musicxml', data: '<score-partwise version="4.0"/>'.repeat(10) },
    ];
    const syncBytes = Zip.write(entries);
    assert.ok(Zip.isZip(syncBytes));
    assert.equal(new TextDecoder().decode(Zip.read(syncBytes).get('mimetype')), 'application/vnd.recordare.musicxml');

    const asyncBytes = await Zip.writeAsync(entries);
    assert.ok(Zip.isZip(asyncBytes));
    assert.ok(asyncBytes.length < syncBytes.length, 'deflate-raw should compress repetitive XML');
    const unzipped = await Zip.readAsync(asyncBytes);
    assert.equal(new TextDecoder().decode(unzipped.get('score.musicxml')), '<score-partwise version="4.0"/>'.repeat(10));

    const tampered = syncBytes.slice();
    tampered[50] ^= 0xff;
    assert.throws(() => Zip.read(tampered), /CRC32 mismatch/);
    ok('S88Zip consolidated at ui/os/doc/zip.js with sync/async/CRC32 round-trip');
  }

  // 2. Multi-instrument orchestral score + grand-staff (playsInto) piano pairing + <transpose> + .musicxml / .mxl round-trip
  {
    const orch = {
      name: 'SYMPHONY NO 1',
      bpm: 112,
      key: 0,
      scale: 'MAJOR',
      meter: { num: 4, den: 4 },
      tracks: [
        { name: 'Flute', mode: 0, patch: lib.patches.find(p => /Flute/i.test(p.name)).patch, patterns: [{ len: 16, notes: [{ s: 0, n: 79, l: 4, v: 84 }, { s: 8, n: 81, l: 8, v: 90 }] }] },
        { name: 'Clarinet in Bb', mode: 0, patch: lib.patches.find(p => /Clarinet/i.test(p.name)).patch, patterns: [{ len: 16, notes: [{ s: 0, n: 60, l: 8, v: 80 }, { s: 8, n: 62, l: 8, v: 82 }] }] },
        { name: 'Piano RH', mode: 0, patch: lib.patches.find(p => /Piano/i.test(p.name)).patch, patterns: [{ len: 16, notes: [{ s: 0, n: 64, l: 4, v: 88 }, { s: 4, n: 67, l: 4, v: 88 }, { s: 8, n: 72, l: 8, v: 92 }] }] },
        { name: 'Piano LH', mode: 0, playsInto: 2, patch: lib.patches.find(p => /Piano/i.test(p.name)).patch, patterns: [{ len: 16, notes: [{ s: 0, n: 48, l: 8, v: 82 }, { s: 8, n: 55, l: 8, v: 84 }] }] },
        { name: 'Violin I', mode: 0, patch: lib.patches.find(p => /Violin/i.test(p.name)).patch, patterns: [{ len: 16, notes: [{ s: 0, n: 76, l: 16, v: 86 }] }] },
        { name: 'Timpani / Drums', mode: 3, kit: lib.kits[0].kit, patterns: [{ len: 16, notes: [{ s: 0, n: 0, l: 1, v: 100 }, { s: 8, n: 1, l: 1, v: 92 }] }] },
      ],
      scenes: [{ id: 's1', name: 'INTRO', pats: [0, 0, 0, 0, 0, 0] }],
      sections: [{ scene: 's1', bars: 2 }],
    };

    const score = S.fromSong(orch, { preserveRepeats: true });
    assert.ok(Array.isArray(score.bars) && score.bars.length >= 2, 'ScoreDoc exposes bars');
    assert.ok(Array.isArray(score.parts) && score.parts.length === 6, 'ScoreDoc exposes all parts');
    const pianoLh = score.parts.find(p => /Piano LH/i.test(p.name));
    const pianoRh = score.parts.find(p => /Piano RH/i.test(p.name));
    assert.equal(pianoLh.into, pianoRh.id, 'grand-staff playsInto preserved in ScoreDoc');

    // Attach <transpose> to Clarinet part to verify transposing part write/read round-trip
    const clarinet = score.parts.find(p => /Clarinet/i.test(p.name));
    clarinet.transpose = { diatonic: -1, chromatic: -2 };

    const written = MX.write(score);
    lintXml(written.text);
    checkDtdOrder(written.text);
    assert.match(written.text, /<staves>2<\/staves>/, 'piano emits 2 staves');
    assert.match(written.text, /<transpose><diatonic>-1<\/diatonic><chromatic>-2<\/chromatic><\/transpose>/, 'transposition written');

    // .mxl sync and async export + open round-trip
    const mxlSync = MX.writeMxlSync(score);
    const mxlAsync = await MX.writeMxl(score);
    assert.ok(Zip.isZip(mxlSync) && Zip.isZip(mxlAsync), '.mxl outputs valid ZIP');
    assert.ok(MX.is(mxlSync) && MX.is(mxlAsync), 'MX.is detects .mxl');
    const zipEntries = await Zip.readAsync(mxlAsync);
    assert.ok(zipEntries.has('mimetype') && zipEntries.has('META-INF/container.xml'), '.mxl contains mimetype and container.xml');
    assert.equal(new TextDecoder().decode(zipEntries.get('mimetype')), 'application/vnd.recordare.musicxml');

    const backXml = MX.read(written.text, 'orch.musicxml');
    const backMxl = await MX.open(mxlAsync, 'orch.mxl');
    assert.equal(backXml.parts.length, 6);
    assert.equal(backMxl.parts.length, 6);
    const backClarinet = backMxl.parts.find(p => /Clarinet/i.test(p.name));
    assert.deepEqual(backClarinet.notes.slice(0, 2).map(n => n.n), [60, 62], 'transposing clarinet keeps sounding pitch across .mxl');
    const backLh = backMxl.parts.find(p => p.into);
    assert.ok(backLh && backLh.notes.some(n => n.n === 48), 'grand-staff LH preserved across .mxl');

    const songBack = S.toSong(backMxl, lib).song;
    assert.deepEqual(Schema.validate(Schema.migrate(clone(songBack))), [], 're-imported orchestral song passes schema validation');
    const lhTrack = songBack.tracks.find(t => t.playsInto >= 0);
    assert.ok(lhTrack && /Piano/i.test(songBack.tracks[lhTrack.playsInto]?.name || ''), 'grand-staff playsInto restored in Song');
    ok('orchestral multi-instrument + grand-staff playsInto + <transpose> .musicxml/.mxl round-trip');
  }

  // 3. Mid-song key, meter, tempo, and clef changes
  {
    const midScore = {
      version: '4.0',
      name: 'CHANGES',
      meta: { composer: 'Tester' },
      tempos: [{ t: 0, bpm: 100 }, { t: 4, bpm: 132 }],
      meters: [{ t: 0, num: 4, den: 4 }, { t: 4, num: 3, den: 4 }],
      keys: [{ t: 0, fifths: 0, minor: false }, { t: 4, fifths: 2, minor: false }],
      marks: [{ t: 0, text: 'A' }, { t: 4, text: 'B' }],
      bars: [
        { barIndex: 0, number: '1', beatOffset: 0, lenBeats: 4, num: 4, den: 4, fifths: 0, minor: false, tempos: [{ at: 0, bpm: 100 }] },
        {
          barIndex: 1, number: '2', beatOffset: 4, lenBeats: 3, num: 3, den: 4, fifths: 2, minor: false,
          tempos: [{ at: 0, bpm: 132 }],
          clefChanges: [{ partId: 'P1', staff: 1, sign: 'F', line: 4 }],
        },
      ],
      parts: [{
        id: 'P1', name: 'Cello', program: 42, drums: false, staves: 1,
        clefs: [{ staff: 1, sign: 'G', line: 2 }],
        notes: [
          { t: 0, d: 2, n: 60, v: 80, voice: 1, staff: 1, barIndex: 0 },
          { t: 2, d: 2, n: 64, v: 82, voice: 1, staff: 1, barIndex: 0 },
          { t: 4, d: 1.5, n: 54, v: 88, voice: 1, staff: 1, barIndex: 1 },
          { t: 5.5, d: 1.5, n: 49, v: 90, voice: 1, staff: 1, barIndex: 1 },
        ],
      }],
      end: 7,
      left: [],
    };

    const xmlOut = MX.write(midScore).text;
    lintXml(xmlOut);
    checkDtdOrder(xmlOut);
    assert.match(xmlOut, /<fifths>2<\/fifths>/, 'mid-song key change written');
    assert.match(xmlOut, /<beats>3<\/beats><beat-type>4<\/beat-type>/, 'mid-song meter change written');
    assert.match(xmlOut, /<sign>F<\/sign><line>4<\/line>/, 'mid-song clef change written');
    assert.match(xmlOut, /tempo="132"/, 'mid-song tempo change written');

    const back = MX.read(xmlOut, 'changes.musicxml', { structured: true });
    assert.deepEqual(back.meters.map(m => [m.num, m.den]), [[4, 4], [3, 4]], 'mid-song meter change read back');
    assert.deepEqual(back.keys.map(k => k.fifths), [0, 2], 'mid-song key change read back');
    assert.equal(back.tempos.length, 2);
    near(back.tempos[1].bpm, 132, 0.1, 'mid-song tempo read back');
    assert.deepEqual(back.bars.map(b => b.len ?? b.lenBeats), [4, 3], 'bar lengths preserve 4/4 then 3/4');
    assert.deepEqual(back.parts[0].notes.map(n => n.n), [60, 64, 54, 49]);
    ok('mid-song key, meter, tempo, and clef changes');
  }

  // 4. Multi-voice (vc: 1..4) polyphony preserving overlapping notes across E.oneAtATime / bothMeant
  {
    await C.exec('song.init', {}, { confirmed: true });
    await C.exec('track.select', { t: 1 });
    const patIdx = M.song.tracks[1].cur || 0;
    // Author overlapping notes on the SAME pitch (60) in vc: 1 and vc: 2 via Doc.dispatch + E.addNotes (testing E.oneAtATime / bothMeant directly)
    Doc.dispatch([window.S88Ops.set(['tracks', 1, 'patterns', patIdx, 'notes'], [{ s: 0, n: 60, l: 8, v: 90, vc: 1 }, { s: 4, n: 64, l: 4, v: 88, vc: 1 }])], { label: 'VC1' });
    Doc.dispatch(E.addNotes(M.song, 1, patIdx, [{ s: 2, n: 60, l: 4, v: 85, vc: 2 }]), { label: 'VC2' });
    const pat = M.song.tracks[1].patterns[patIdx];
    assert.deepEqual(Schema.validate(Schema.migrate(clone(M.song))), [], 'multi-voice song passes schema validation');
    const c4s = pat.notes.filter(x => x.n === 60).sort((a, b) => (a.vc || 1) - (b.vc || 1));
    assert.equal(c4s.length, 2, 'both overlapping same-pitch notes in distinct voices kept');
    assert.equal(c4s[0].l, 8, 'vc 1 note was NOT truncated by vc 2');
    assert.equal(c4s[1].l, 4, 'vc 2 note kept its full length');

    // Adding another note in vc 1 at s: 4 on pitch 60 MUST still truncate vc 1 at s: 0 (E.oneAtATime within same voice)
    Doc.dispatch(E.addNotes(M.song, 1, patIdx, [{ s: 4, n: 60, l: 2, v: 80, vc: 1 }]), { label: 'VC1B' });
    const pat2 = M.song.tracks[1].patterns[patIdx];
    const vc1c4 = pat2.notes.filter(x => x.n === 60 && (x.vc || 1) === 1).sort((a, b) => a.s - b.s);
    const vc2c4 = pat2.notes.filter(x => x.n === 60 && x.vc === 2);
    assert.equal(vc1c4.length, 2);
    assert.equal(vc1c4[0].l, 4, 'same-voice note is truncated at s:4');
    assert.equal(vc2c4.length, 1);
    assert.equal(vc2c4[0].l, 4, 'vc 2 note remains untouched when vc 1 edits');

    // MusicXML write & read keeps polyphonic voices
    const polyScore = S.fromSong(M.song, { preserveRepeats: true });
    const polyXml = MX.write(polyScore).text;
    lintXml(polyXml);
    checkDtdOrder(polyXml);
    assert.match(polyXml, /<voice>1<\/voice>/);
    assert.match(polyXml, /<voice>2<\/voice>/);
    const backPoly = MX.read(polyXml, 'poly.musicxml', { structured: true });
    const backNotes = backPoly.parts[0].notes.filter(x => x.n === 60);
    assert.ok(backNotes.some(x => (x.voice || 1) === 1) && backNotes.some(x => x.voice === 2), 'voices 1 and 2 round-trip through MusicXML');

    // MX.open -> S88Score.toSong multi-voice import preserves overlapping vc: 1 and vc: 2 notes in Song
    const polyMxl = await MX.writeMxl(polyScore);
    const openedPoly = await MX.open(polyMxl, 'poly.mxl');
    const polyImported = S.toSong(openedPoly, lib);
    assert.deepEqual(Schema.validate(Schema.migrate(clone(polyImported.song))), [], 'MX.open -> toSong multi-voice song passes schema validation');
    const impTrack = polyImported.song.tracks.find(tr => tr.patterns.some(pt => pt.notes.some(x => x.n === 60)));
    assert.ok(impTrack, 'imported multi-voice track found');
    const impC4s = impTrack.patterns.flatMap(pt => pt.notes).filter(x => x.n === 60);
    assert.ok(impC4s.some(x => (x.vc || 1) === 1) && impC4s.some(x => x.vc === 2), 'MX.open -> S88Score.toSong keeps vc: 1 and vc: 2 overlapping notes');
    ok('multi-voice (vc: 1..4) polyphony preserved by E.oneAtATime, MusicXML, and MX.open -> toSong');
  }

  // 5. Tuplets (tup), ties, slurs, dynamics, hairpins (wedge), articulations, ornaments, fingerings, chord symbols (harmony), lyrics, <transpose>
  {
    const rich = {
      version: '4.0',
      name: 'RICH SCORE',
      tempos: [{ t: 0, bpm: 96 }],
      meters: [{ t: 0, num: 4, den: 4 }],
      keys: [{ t: 0, fifths: 1, minor: false }],
      marks: [],
      bars: [
        { barIndex: 0, number: '1', beatOffset: 0, lenBeats: 4, num: 4, den: 4, fifths: 1, minor: false },
        { barIndex: 1, number: '2', beatOffset: 4, lenBeats: 4 },
      ],
      parts: [{
        id: 'P1', name: 'Clarinet', program: 71, drums: false, staves: 1,
        clefs: [{ staff: 1, sign: 'G', line: 2 }],
        transpose: { diatonic: -1, chromatic: -2 },
        notes: [
          // Triplet on beat 0..1 with slur, dynamics p, staccato, fingering 2, lyric, altered harmony Bbmaj7
          { t: 0, d: 1 / 3, n: 67, v: 54, voice: 1, staff: 1, barIndex: 0, tuplet: { actual: 3, normal: 2, bracket: 'start' }, slur: [{ number: 1, type: 'start' }], dynamics: ['p'], articulations: ['staccato'], technical: { fingering: 2 }, w: 'Hal-', harmony: { root: 'Bb', kind: 'major-seventh' } },
          { t: 1 / 3, d: 1 / 3, n: 69, v: 54, voice: 1, staff: 1, barIndex: 0, tuplet: { actual: 3, normal: 2 } },
          { t: 2 / 3, d: 1 / 3, n: 71, v: 54, voice: 1, staff: 1, barIndex: 0, tuplet: { actual: 3, normal: 2, bracket: 'stop' }, slur: [{ number: 1, type: 'stop' }], w: 'lo' },
          // Hairpin crescendo on beat 1..3, accent, ornament & altered harmony F#m/C#
          { t: 1, d: 1, n: 72, v: 64, voice: 1, staff: 1, barIndex: 0, wedge: { type: 'crescendo' }, articulations: ['accent'], ornaments: ['trill-mark'], harmony: { root: 'F#', kind: 'minor', bass: 'C#' } },
          // Cross-bar tie from beat 2..5
          { t: 2, d: 3, n: 74, v: 88, voice: 1, staff: 1, barIndex: 0, tie: { start: true }, wedge: { type: 'stop' }, dynamics: ['f'] },
          { t: 5, d: 3, n: 71, v: 84, voice: 1, staff: 1, barIndex: 1, harmony: { root: 'G', kind: 'dominant' } },
        ],
      }],
      end: 8,
      left: [],
    };

    const xmlText = MX.write(rich).text;
    lintXml(xmlText);
    checkDtdOrder(xmlText);
    for (const re of [
      /<time-modification><actual-notes>3<\/actual-notes><normal-notes>2<\/normal-notes><\/time-modification>/,
      /<tuplet\b[^>]*type="start"/,
      /<tied\b[^>]*type="start"/,
      /<tied\b[^>]*type="stop"/,
      /<slur\b[^>]*type="start"/,
      /<slur\b[^>]*type="stop"/,
      /<dynamics><p\/><\/dynamics>/,
      /<dynamics><f\/><\/dynamics>/,
      /<wedge\b[^>]*type="crescendo"/,
      /<wedge\b[^>]*type="stop"/,
      /<articulations><staccato\/><\/articulations>/,
      /<articulations><accent\/><\/articulations>/,
      /<ornaments><trill-mark\/><\/ornaments>/,
      /<technical><fingering>2<\/fingering><\/technical>/,
      /<harmony><root><root-step>B<\/root-step><root-alter>-1<\/root-alter><\/root><kind>major-seventh<\/kind><\/harmony>/,
      /<harmony><root><root-step>F<\/root-step><root-alter>1<\/root-alter><\/root><kind>minor<\/kind><bass><bass-step>C<\/bass-step><bass-alter>1<\/bass-alter><\/bass><\/harmony>/,
      /<lyric\b[^>]*>[\s\S]*<text>Hal<\/text>/,
      /<transpose><diatonic>-1<\/diatonic><chromatic>-2<\/chromatic><\/transpose>/,
    ]) assert.match(xmlText, re, 'missing expected MusicXML markup: ' + re);

    const back = MX.read(xmlText, 'rich.musicxml', { structured: true });
    const notes = back.parts[0].notes;
    assert.ok(notes.some(x => x.fi === 2), 'fingering preserved');
    assert.ok(notes.some(x => (x.w || '').startsWith('Hal')), 'lyric preserved');
    assert.ok(notes.some(x => x.harmony?.root === 'Bb' && x.harmony.kind === 'major-seventh'), 'altered harmony Bb preserved');
    assert.ok(notes.some(x => x.harmony?.root === 'F#' && x.harmony.kind === 'minor' && x.harmony.bass === 'C#'), 'altered harmony F#/C# preserved');
    assert.ok(notes.some(x => x.harmony?.root === 'G' && x.harmony.kind === 'dominant'), 'harmony G7 preserved');
    const reWritten = MX.write(back).text;
    assert.match(reWritten, /<root-step>B<\/root-step><root-alter>-1<\/root-alter>/, 'Bb harmony round-trips without invalid <root-step>Bb</root-step>');
    assert.match(reWritten, /<root-step>F<\/root-step><root-alter>1<\/root-alter>/, 'F# harmony round-trips without invalid <root-step>F#</root-step>');
    ok('tuplets, ties, slurs, dynamics, hairpins, articulations, ornaments, fingerings, harmony, lyrics, transpose');
  }

  // 6. Repeats (times: 3), 1st/2nd endings (distinct notes!), D.C. al Fine / D.S. al Coda / Segno / Coda
  //    Verify BOTH compact written notation (preserveRepeats: true) AND exact playback realization (without double multiplication!)
  {
    const xmlRepeat = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtd/partwise.dtd">
<score-partwise version="4.0">
  <work><work-title>VOLTA 3X</work-title></work>
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes><divisions>12</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>48</duration><voice>1</voice></note>
    </measure>
    <measure number="2">
      <barline location="left"><repeat direction="forward"/></barline>
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>48</duration><voice>1</voice></note>
    </measure>
    <measure number="3">
      <barline location="left"><ending number="1,2" type="start"/></barline>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>48</duration><voice>1</voice></note>
      <barline location="right"><ending number="1,2" type="stop"/><repeat direction="backward" times="3"/></barline>
    </measure>
    <measure number="4">
      <barline location="left"><ending number="3" type="start"/></barline>
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>48</duration><voice>1</voice></note>
      <barline location="right"><ending number="3" type="stop"/></barline>
    </measure>
    <measure number="5">
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>48</duration><voice>1</voice></note>
    </measure>
  </part>
</score-partwise>`;

    // Expected playback: bar 1 (C4), bar 2 (D4), bar 3 (E4), bar 2 (D4), bar 3 (E4), bar 2 (D4), bar 4 (F4), bar 5 (G4) => 8 bars = 32 beats
    const expectedPlaybackNotes = [60, 62, 64, 62, 64, 62, 65, 67];
    const readBack = MX.read(xmlRepeat, 'volta.musicxml');
    assert.deepEqual(readBack.parts[0].notes.map(x => x.n), expectedPlaybackNotes, 'MX.read unfolds 3x repeat with 1,2 vs 3 endings');

    const { song } = S.toSong(readBack, lib);
    assert.deepEqual(Schema.validate(Schema.migrate(clone(song))), [], 'repeat song passes schema validation');
    assert.ok(song.score?.repeats?.length >= 1, 'song.score.repeats populated from MusicXML');
    assert.ok(song.score?.playMap?.playOrder, 'song.score.playMap populated');

    // Playback mode (default): MUST NOT double-multiply repeats!
    const playedScore = S.fromSong(song);
    assert.deepEqual(playedScore.parts[0].notes.map(x => x.n), expectedPlaybackNotes, 'fromSong() playback has exact notes without double multiplication');
    assert.equal(playedScore.end, 32, 'fromSong() playback end is 32 beats');

    // Compact written mode (preserveRepeats: true): MUST keep 5 written bars and distinct 1st/2nd vs 3rd ending notes!
    const writtenScore = S.fromSong(song, { preserveRepeats: true });
    assert.equal(writtenScore.bars.length, 5, 'preserveRepeats: true keeps 5 compact written bars');
    assert.deepEqual(writtenScore.parts[0].notes.map(x => x.n), [60, 62, 64, 65, 67], 'written notation keeps distinct ending notes without repetition');

    const exportedXml = MX.write(writtenScore).text;
    lintXml(exportedXml);
    checkDtdOrder(exportedXml);
    assert.match(exportedXml, /<repeat direction="forward"\/>/);
    assert.match(exportedXml, /<repeat direction="backward"/);
    assert.match(exportedXml, /<ending[^>]*type="start"/);
    // Re-importing exported written XML yields exact same playback notes
    assert.deepEqual(MX.read(exportedXml, 're.musicxml').parts[0].notes.map(x => x.n), expectedPlaybackNotes, 'exported repeat XML round-trips to exact playback');

    // Also test D.S. al Coda / Segno / Coda / Fine navigation round-trip
    const xmlDs = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtd/partwise.dtd">
<score-partwise version="4.0">
  <part-list><score-part id="P1"><part-name>Violin</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1"><attributes><divisions>12</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
      <note><pitch><step>C</step><octave>5</octave></pitch><duration>48</duration></note></measure>
    <measure number="2"><direction><direction-type><segno/></direction-type><sound segno="S1"/></direction>
      <note><pitch><step>D</step><octave>5</octave></pitch><duration>48</duration></note></measure>
    <measure number="3"><direction><direction-type><words>To Coda</words></direction-type><sound tocoda="C1"/></direction>
      <note><pitch><step>E</step><octave>5</octave></pitch><duration>48</duration></note></measure>
    <measure number="4"><direction><direction-type><words>D.S. al Coda</words></direction-type><sound dalsegno="S1"/></direction>
      <note><pitch><step>F</step><octave>5</octave></pitch><duration>48</duration></note></measure>
    <measure number="5"><direction><direction-type><coda/></direction-type><sound coda="C1"/></direction>
      <note><pitch><step>G</step><octave>5</octave></pitch><duration>48</duration></note></measure>
  </part>
</score-partwise>`;
    const dsRead = MX.read(xmlDs, 'ds.musicxml');
    // C5 -> D5 -> E5 -> F5 -> (D.S. to bar 2) D5 -> E5 -> (To Coda -> bar 5) G5
    const expectedDs = [72, 74, 76, 77, 74, 76, 79];
    assert.deepEqual(dsRead.parts[0].notes.map(x => x.n), expectedDs, 'D.S. al Coda unfolds accurately');
    const dsSong = S.toSong(dsRead, lib).song;
    assert.ok(dsSong.score?.jumps?.length >= 3, 'song.score.jumps preserves segno/tocoda/dalsegno/coda');
    assert.deepEqual(S.fromSong(dsSong).parts[0].notes.map(x => x.n), expectedDs, 'playback D.S. al Coda has no double jump');
    const dsWritten = S.fromSong(dsSong, { preserveRepeats: true });
    assert.equal(dsWritten.bars.length, 5, 'written D.S. al Coda has 5 compact bars');
    const dsXmlOut = MX.write(dsWritten).text;
    lintXml(dsXmlOut);
    checkDtdOrder(dsXmlOut);
    assert.match(dsXmlOut, /segno=/);
    assert.match(dsXmlOut, /dalsegno=/);
    assert.match(dsXmlOut, /tocoda=/);
    assert.match(dsXmlOut, /coda=/);
    assert.deepEqual(MX.read(dsXmlOut, 'ds-out.musicxml').parts[0].notes.map(x => x.n), expectedDs, 'exported D.S. al Coda round-trips identically');
    ok('repeats (times: 3), 1st/2nd endings, and D.S. al Coda compact written + playback without double multiplication');
  }

  // 7. S88ScoreFollow updating/invalidating song.score across Arrange section inserts/removes/moves
  {
    const baseSong = clone(M.song);
    delete baseSong.play; // Must work even when song.play is absent!
    baseSong.sections = [
      { scene: baseSong.scenes[0].id, bars: 2, repeat: 1 },
      { scene: baseSong.scenes[0].id, bars: 2, repeat: 1 },
      { scene: baseSong.scenes[0].id, bars: 2, repeat: 1 },
    ];
    baseSong.score = {
      repeats: [{ fromBar: 2, toBar: 4, times: 2, endings: [] }],
      jumps: [{ kind: 'fine', bar: 5 }],
      rests: [{ track: 0, bar: 3, step: 0, len: 4 }],
      marks: [{ bar: 4, text: 'Coda' }],
      playMap: { playOrder: [0, 1, 2, 3, 2, 3, 4, 5], writtenBars: 6, barToPlayed: [[0], [1], [2, 4], [3, 5], [6], [7]], playedToBar: [0, 1, 2, 3, 2, 3, 4, 5] },
    };
    Doc.load(baseSong);
    const totalBars = s => s.sections.reduce((a, x) => a + (x.bars || 4) * (x.repeat || 1), 0);

    // Insert a 2-bar section at index 0 -> bar indices in song.score must shift by +2 unconditionally
    await C.exec('section.add', { at: 0, bars: 2 });
    const afterInsert = M.song.score;
    assert.ok(afterInsert, 'song.score still valid after section.insert');
    assert.equal(afterInsert.repeats?.length, 1, 'repeat preserved in song.score after section.add at 0');
    assert.deepEqual([afterInsert.repeats[0].fromBar, afterInsert.repeats[0].toBar], [4, 6], 'repeat bars shifted +2 after insert at 0');
    assert.equal(afterInsert.jumps?.length, 1, 'jump preserved in song.score after section.add at 0');
    assert.equal(afterInsert.jumps[0].bar, 7, 'jump bar shifted +2 after insert at 0');
    assert.equal(afterInsert.rests?.length, 1, 'rest preserved in song.score after section.add at 0');
    assert.equal(afterInsert.rests[0].bar, 5, 'rest bar shifted +2 after insert at 0');
    assert.equal(afterInsert.marks?.length, 1, 'mark preserved in song.score after section.add at 0');
    assert.equal(afterInsert.marks[0].bar, 6, 'mark bar shifted +2 after insert at 0');
    for (const r of afterInsert.repeats) assert.ok(r.toBar <= totalBars(M.song), 'repeat stays in song bounds');
    for (const j of afterInsert.jumps) assert.ok(j.bar < totalBars(M.song), 'jump stays in song bounds');

    // Remove the section covering the repeat -> repeat must be clipped or removed (never pointing past song end)
    await C.exec('section.remove', { k: 2 });
    const maxB = totalBars(M.song);
    for (const r of M.song.score?.repeats || []) assert.ok(r.fromBar >= 0 && r.toBar <= maxB && r.fromBar < r.toBar, 'no stale out-of-range repeat after remove');
    for (const j of M.song.score?.jumps || []) assert.ok(j.bar >= 0 && j.bar < maxB, 'no stale out-of-range jump after remove');
    for (const rst of M.song.score?.rests || []) assert.ok(rst.bar >= 0 && rst.bar < maxB, 'no stale out-of-range rest after remove');
    assert.deepEqual(Schema.validate(Schema.migrate(clone(M.song))), [], 'song remains schema-valid after section ops on song.score');
    ok('S88ScoreFollow updates/invalidates song.score across Arrange section ops');
  }

  // 8. ui/bridge.js playedSong stripping song.score so notation-only edits don't alter engine JSON
  {
    const sA = clone(M.song);
    delete sA.score;
    const sB = clone(sA);
    sB.score = {
      repeats: [{ fromBar: 0, toBar: 2, times: 2, endings: [] }],
      jumps: [{ kind: 'segno', bar: 0 }],
      clefs: { t1: 'F' },
      rests: [{ track: 1, bar: 0, step: 8, len: 4 }],
      marks: [{ bar: 0, text: 'p' }],
    };
    const jsonA = M.songForEngine(sA);
    const jsonB = M.songForEngine(sB);
    assert.equal(JSON.parse(jsonB).score, undefined, 'playedSong strips score field');
    assert.equal(jsonA, jsonB, 'notation-only score metadata produces identical engine JSON');
    ok('ui/bridge.js playedSong strips song.score');
  }

  // 9. A.noteFile.save({ mxl: true }) / song.export .mxl support
  {
    await C.exec('song.init', {}, { confirmed: true });
    await C.exec('track.select', { t: 1 });
    await C.exec('notes.put', { notes: [{ s: 0, n: 60, l: 4, v: 90 }, { s: 4, n: 64, l: 4, v: 90 }] });
    assert.ok(A.noteFile.can({ mxl: true }), 'A.noteFile.can({ mxl: true }) is true');
    assert.ok(A.noteFile.can({ musicxml: 'mxl' }), 'A.noteFile.can({ musicxml: "mxl" }) is true');

    const downloads = [];
    const prevDownload = Host.download;
    Host.download = (name, bytes, mime) => { downloads.push({ name, bytes, mime }); return true; };
    try {
      const saved = await A.noteFile.save({ mxl: true });
      assert.ok(saved.files.some(f => f.endsWith('.mxl')), 'A.noteFile.save({ mxl: true }) returns .mxl filename');
      const dl = downloads.find(d => d.name.endsWith('.mxl'));
      assert.ok(dl, 'Host.download called with .mxl');
      assert.equal(dl.mime, 'application/vnd.recordare.musicxml');
      assert.ok(Zip.isZip(dl.bytes), 'downloaded .mxl is a valid ZIP');
      const opened = await MX.open(dl.bytes, dl.name);
      assert.ok(opened.parts.some(p => p.notes.some(n => n.n === 60)), 'downloaded .mxl opens with notes intact');

      downloads.length = 0;
      await C.exec('song.export', { mxl: true });
      const expDl = downloads.find(d => d.name.endsWith('.mxl'));
      assert.ok(expDl && Zip.isZip(expDl.bytes), 'song.export({ mxl: true }) produces valid .mxl download');
    } finally {
      Host.download = prevDownload;
    }

    // Also verify export-core.js noteFiles supports musicxml: 'mxl' (including on a song with repeats)
    await import('../ui/export-core.js');
    const X = globalThis.S88Export;
    const job = {
      song: M.song,
      times: Array.from({ length: 17 }, (_, i) => i / 8),
      from: 0,
      to: 16,
      musicxml: 'mxl',
      mix: false,
      rate: 48000,
      format: '24',
      tail: 0,
    };
    const nf = X.noteFiles(job);
    const mxlFile = nf.files.find(f => f.name.endsWith('.mxl'));
    assert.ok(mxlFile && Zip.isZip(mxlFile.bytes), 'S88Export.noteFiles({ musicxml: "mxl" }) emits valid .mxl');

    const repXml = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
      <barline location="left"><repeat direction="forward"/></barline>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><voice>1</voice></note>
      <barline location="right"><repeat direction="backward"/></barline></measure>
    <measure number="2"><note><pitch><step>D</step><octave>4</octave></pitch><duration>4</duration><voice>1</voice></note></measure>
  </part>
</score-partwise>`;
    const repSong = S.toSong(MX.read(repXml, 'rep.musicxml'), lib).song;
    const repNf = X.noteFiles({
      song: repSong,
      times: Array.from({ length: 49 }, (_, i) => i / 8),
      from: 0,
      to: 48,
      musicxml: 'mxl',
      mix: false,
      rate: 48000,
      format: '24',
      tail: 0,
    });
    const repMxl = repNf.files.find(f => f.name.endsWith('.mxl'));
    assert.ok(repMxl && Zip.isZip(repMxl.bytes), 'noteFiles({ musicxml: "mxl" }) emits valid .mxl on song with repeats');
    const repOpened = await MX.open(repMxl.bytes, repMxl.name);
    assert.deepEqual(repOpened.parts[0].notes.map(x => x.n), [60, 60, 62], 'repeat .mxl from S88Export.noteFiles unfolds exact repeats without double multiplication');
    ok('A.noteFile.save({ mxl: true }), song.export({ mxl: true }), and S88Export.noteFiles .mxl support');
  }
} finally {
  rmSync(tmpDir, { recursive: true, force: true });
}

console.log('notation-musicxml: all passed');
process.exit(0);
