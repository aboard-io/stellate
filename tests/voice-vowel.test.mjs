// Focused tests for shared filter curve icons and sing-a-vowel (model, schema, SPL, commands, undo, copy, notation, MusicXML).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const H = require('./headless.js').boot();
await H.ready;

const w = globalThis.window;
const M = w.S88, D = w.S88D, C = w.S88C, S = w.S88Schema, E = w.S88Edits, Spl = w.S88SongSpl, Doc = w.S88Doc;
const Sc = require('../ui/os/doc/note-score.js');
const MX = require('../ui/os/doc/musicxml.js');
const Eng = require('../ui/os/doc/score-engrave.js');

// 1. Shared filter curve icons: computed once, valid SVG, distinct from neighbors
{
  const n = M.FILTERS.length;
  assert.ok(n >= 40, 'has all model filters');
  const pts = [];
  for (let i = 0; i < n; ++i) {
    const a = D.filterIconPoints(i, 64);
    const b = D.filterIconPoints(i, 64);
    assert.strictEqual(a, b, 'curve points are memoized (computed once) for type ' + i);
    assert.equal(a.length, 65);
    for (const [x, y] of a) assert.ok(Number.isFinite(x) && Number.isFinite(y), 'finite point for ' + i);
    const svg = D.filterIconSvg(i, 22, 16);
    assert.equal(svg, D.filterIconSvg(i, 22, 16), 'SVG memoized for ' + i);
    assert.ok(svg.startsWith('<svg ') && svg.includes('</svg>'), 'valid SVG for ' + i);
    pts.push(a);
  }
  const dist = (a, b) => Math.sqrt(a.reduce((s, p, k) => s + (p[1] - b[k][1]) ** 2, 0) / a.length);
  for (let i = 1; i < n; ++i) {
    assert.ok(dist(pts[i - 1], pts[i]) > 0.03, `neighbors ${M.FILTERS[i - 1]} and ${M.FILTERS[i]} visually distinct`);
  }
  for (const [, names] of D.FILTER_FAMILIES) {
    const ids = names.map(nm => M.FILTERS.indexOf(nm));
    for (let i = 1; i < ids.length; ++i) {
      assert.ok(dist(pts[ids[i - 1]], pts[ids[i]]) > 0.03, `family neighbors ${names[i - 1]} and ${names[i]} distinct`);
    }
  }
  assert.equal(D.FILTER_LAB_SOLVER.length, 58);
  for (let i = 0; i < D.FILTER_LAB_SOLVER.length; ++i) {
    const svg = D.filterIconSvg(D.FILTER_LAB_SOLVER[i], 20, 16);
    assert.ok(svg.startsWith('<svg ') && svg.includes('<path'), 'Filter Lab kind ' + i + ' produces SVG');
  }
  console.log('ok   shared filter curve icons (41 synth + 58 Filter Lab, memoized & distinct)');
}

// 2. M.vowelNotes & M.vowelPlayed: words preserved, repeated notes begin anew, slurs carry on, shared patterns & sections
{
  const song = M.initSong();
  const tr = song.tracks[0];
  tr.mode = 1;
  tr.patch.ops[0] = { ...tr.patch.ops[0], type: 'VOICE', engine: 6, vowel: 30 };
  tr.patterns[0] = {
    name: 'A', len: 16,
    notes: [
      { s: 0, n: 60, l: 4, v: 100, w: 'Stop' },
      { s: 4, n: 60, l: 4, v: 100, w: 'six' },      // repeated note -> new vowel attack
      { s: 8, n: 64, l: 4, v: 100, w: '-' },         // slur -> carries on
      { s: 12, n: 62, l: 4, v: 100, w: '_' },        // breath -> kept
    ],
  };
  assert.strictEqual(M.vowelPlayed(song), song, 'no rewrite when all tracks/sections are WORDS');

  tr.vowel = 'AH';
  const played = M.vowelPlayed(song);
  assert.notStrictEqual(played, song);
  assert.deepEqual(tr.patterns[0].notes.map(x => x.w), ['Stop', 'six', '-', '_']);
  const pn = played.tracks[0].patterns[0].notes;
  assert.equal(pn[0].ph, 'AA1'); assert.equal(pn[0].w, undefined);
  assert.equal(pn[1].ph, 'AA1'); assert.equal(pn[1].w, undefined);
  assert.equal(pn[2].w, '-');    assert.equal(pn[2].ph, undefined);
  assert.equal(pn[3].w, '_');
  assert.equal(played.tracks[0].patch.ops[0].vowel, 0);

  // Per-section override on shared pattern & shared scene: Section 0 = AH, Section 1 = WORDS
  tr.vowel = 'WORDS';
  song.sections = [
    { scene: 's1', bars: 1, vowel: ['AH'] },
    { scene: 's1', bars: 1, vowel: ['WORDS'] },
  ];
  assert.equal(M.vowelAt(song, 0, 0), 'AH');
  assert.equal(M.vowelAt(song, 0, 1), 'WORDS');
  const mixed = M.vowelPlayed(song);
  assert.notEqual(mixed.sections[0].scene, mixed.sections[1].scene, 'shared scene cloned for mixed vowels');
  const sc0 = mixed.scenes.find(sc => sc.id === mixed.sections[0].scene);
  const sc1 = mixed.scenes.find(sc => sc.id === mixed.sections[1].scene);
  assert.equal(mixed.tracks[0].patterns[sc0.pats[0]].notes[0].ph, 'AA1');
  assert.equal(mixed.tracks[0].patterns[sc1.pats[0]].notes[0].w, 'Stop');
  assert.equal(mixed.sections[0].vowel, undefined, 'section.vowel stripped from engine payload');
  console.log('ok   M.vowelPlayed (words kept, repeated notes fresh, slurs carry, per-section shared scene clone)');
}

// 3. Commands (track.vowel, section.vowel), help, one undo per act, schema, SPL round-trip, duplicate/copy
{
  const cmdTr = C.get('track.vowel'), cmdSec = C.get('section.vowel');
  assert.ok(cmdTr && cmdTr.tip && cmdSec && cmdSec.tip, 'commands registered with help');
  const at = { track: 1 };
  const h0 = Doc.history.length;
  assert.ok(C.exec('track.vowel', { value: 'OH' }, { at }), 'track.vowel executes');
  assert.equal(M.song.tracks[1].vowel, 'OH');
  assert.equal(Doc.history.length, h0 + 1, 'track.vowel is one undo step');
  assert.ok(C.exec('section.vowel', { k: 0, t: 1, value: 'EE' }, { at }), 'section.vowel executes');
  assert.equal(M.song.sections[0].vowel[1], 'EE');
  assert.equal(M.vowelAt(M.song, 1, 0), 'EE');
  assert.equal(Doc.history.length, h0 + 2, 'section.vowel is one undo step');
  C.exec('edit.undo');
  assert.equal(M.vowelAt(M.song, 1, 0), 'OH', 'undo section.vowel restores track vowel');
  C.exec('edit.undo');
  assert.equal(M.song.tracks[1].vowel || 'WORDS', 'WORDS', 'undo track.vowel restores WORDS');

  // Schema, SPL round-trip, JSON save/reopen, duplicateTrack
  const song = M.initSong();
  song.tracks[0].vowel = 'OH';
  song.sections = [
    { scene: 's1', bars: 2, vowel: ['EE'] },
    { scene: 's1', bars: 2, vowel: ['WORDS'] },
  ];
  const copy = JSON.parse(JSON.stringify(song));
  assert.deepEqual(S.check(S.song, copy), [], 'schema check passes with zero errors');
  assert.equal(copy.tracks[0].vowel, 'OH');
  assert.equal(copy.sections[0].vowel[0], 'EE');
  assert.equal(copy.sections[1].vowel[0], 'WORDS');

  const splText = Spl.write(song);
  assert.ok(splText.includes('vowel: "OH"'), 'SPL writes track vowel');
  assert.ok(splText.includes('vowel: ["EE"]'), 'SPL writes section vowel');
  assert.ok(!Spl.write(M.initSong()).includes('vowel:'), 'default WORDS omitted in SPL');
  const rebuilt = Spl.build({
    name: 'V', bpm: 120,
    scenes: [{ id: 's1', name: 'A', pats: [0] }],
    sections: [{ scene: 's1', bars: 2, vowel: ['EE'] }, { scene: 's1', bars: 2, vowel: ['WORDS'] }],
    tracks: [{ name: 'VOICE', mode: 'MONO', vowel: 'OH', patterns: [{ name: 'A', len: 16, notes: [[0, 'C4', 4]] }] }],
  });
  assert.equal(rebuilt.tracks[0].vowel, 'OH');
  assert.equal(rebuilt.sections[0].vowel[0], 'EE');
  assert.equal(rebuilt.sections[1].vowel[0], 'WORDS');

  const O = w.S88Ops;
  const duped = O.applyAll(O.clone(song), E.duplicateTrack(song, 0));
  assert.equal(duped.tracks[1].vowel, 'OH', 'duplicated track keeps track vowel');
  assert.equal(duped.sections[0].vowel[1], 'EE', 'duplicated track copies section vowel');
  const removed = O.applyAll(O.clone(duped), E.removeTrack(duped, 0));
  assert.equal(removed.tracks[0].vowel, 'OH', 'removing track 0 shifts remaining track vowel');
  assert.equal(removed.sections[0].vowel[0], 'EE', 'removing track 0 shifts remaining section vowel');
  console.log('ok   commands, undo, schema, SPL round-trip, JSON save/reopen, duplicateTrack');
}

// 4. Notation ("Ah" with extender line) and MusicXML export
{
  const song = M.initSong();
  const tr = song.tracks[0];
  tr.mode = 1;
  tr.name = 'Soprano';
  tr.patterns[0] = {
    name: 'A', len: 16,
    notes: [
      { s: 0, n: 67, l: 4, v: 100, w: 'Soft' },
      { s: 4, n: 69, l: 4, v: 100, w: 'stars' },
      { s: 8, n: 71, l: 4, v: 100, w: 'shine' },
      { s: 12, n: 72, l: 4, v: 100, w: 'bright' },
    ],
  };
  song.sections = [
    { scene: 's1', bars: 1, vowel: ['AH'] },
    { scene: 's1', bars: 1, vowel: ['WORDS'] },
  ];
  const scoreDoc = Sc.fromSong(song, { preserveRepeats: true });
  const notes = scoreDoc.parts[0].notes;
  assert.equal(notes[0].w, 'Ah');
  assert.equal(notes[0].extender, 'start');
  assert.equal(notes[1].w, undefined);
  assert.equal(notes[1].extender, 'continue');
  assert.equal(notes[2].extender, 'continue');
  assert.equal(notes[3].extender, 'stop');
  assert.equal(notes[4].w, 'Soft');
  assert.equal(notes[5].w, 'stars');
  assert.equal(notes[6].w, 'shine');
  assert.equal(notes[7].w, 'bright');

  const engraved = Eng.engrave(scoreDoc, { wrapWidth: 720, space: 6 });
  assert.ok(engraved.svg.includes('>Ah</text>'), 'Notation SVG renders "Ah"');
  assert.ok(engraved.svg.includes('score-extender'), 'Notation SVG renders extender line');
  assert.ok(engraved.svg.includes('>Soft</text>'), 'Notation SVG keeps words in Chorus');

  const xml = MX.write(scoreDoc).text;
  assert.ok(xml.includes('<text>Ah</text><extend type="start"/>'), 'MusicXML emits lyric extend start');
  assert.ok(xml.includes('<extend type="stop"/>'), 'MusicXML emits lyric extend stop');
  assert.ok(xml.includes('<text>Soft</text>'), 'MusicXML preserves words in Chorus');
  console.log('ok   Notation ("Ah" with extender line) and MusicXML export');
}

console.log('voice-vowel: all passed');
