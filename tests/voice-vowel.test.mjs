// Focused tests for shared filter curve icons and sing-a-vowel (model, schema, SPL, commands, undo, copy, notation, MusicXML).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

/**
 * @typedef {{ s: number; n: number; l: number; v: number; w?: string; ph?: string }} TestNote
 * @typedef {{ name: string; len: number; notes: TestNote[] }} TestPattern
 * @typedef {{ type?: string; engine?: number; vowel?: number }} TestOp
 * @typedef {{ mode: number; name?: string; vowel?: string; patch: { ops: TestOp[] }; patterns: TestPattern[] }} TestTrack
 * @typedef {{ scene: string; bars: number; vowel?: string[] }} TestSection
 * @typedef {{ id: string; pats: number[] }} TestScene
 * @typedef {{ tracks: TestTrack[]; sections: TestSection[]; scenes: TestScene[] }} TestSong
 * @typedef {readonly [number, number]} CurvePoint
 * @typedef {{
 *   S88: {
 *     FILTERS: readonly string[];
 *     song: TestSong;
 *     initSong(): TestSong;
 *     vowelPlayed(song: TestSong): TestSong;
 *     vowelAt(song: TestSong, t: number, k: number): string;
 *   };
 *   S88D: {
 *     filterIconPoints(i: number, n: number): readonly CurvePoint[];
 *     filterIconSvg(i: number, w: number, h: number): string;
 *     FILTER_FAMILIES: readonly (readonly [string, readonly string[]])[];
 *     FILTER_LAB_SOLVER: readonly number[];
 *   };
 *   S88C: {
 *     get(id: string): { tip?: string } | null | undefined;
 *     exec(id: string, args?: object, opts?: { at?: { track: number } }): unknown;
 *   };
 *   S88Schema: { song: object; check(schema: object, data: unknown): readonly unknown[] };
 *   S88Edits: {
 *     duplicateTrack(song: TestSong, idx: number): readonly unknown[];
 *     removeTrack(song: TestSong, idx: number): readonly unknown[];
 *   };
 *   S88SongSpl: { write(song: TestSong): string; build(spec: object): TestSong };
 *   S88Doc: { history: readonly unknown[] };
 *   S88Ops: { clone<T>(v: T): T; applyAll<T>(target: T, ops: readonly unknown[]): T };
 * }} HeadlessGlobals
 * @typedef {{ w?: string; extender?: string }} ScoreNote
 * @typedef {{ parts: { notes: ScoreNote[] }[] }} ScoreDoc
 * @typedef {{ fromSong(song: TestSong, opts?: { preserveRepeats?: boolean }): ScoreDoc }} ScoreModule
 * @typedef {{ write(doc: ScoreDoc): { text: string } }} MusicXmlModule
 * @typedef {{ engrave(doc: ScoreDoc, opts?: { wrapWidth?: number; space?: number }): { svg: string } | null }} EngraveModule
 */

/** @param {unknown} v @returns {v is { boot(): { ready: Promise<unknown> } }} */
function isHeadlessModule(v) { return typeof v === 'object' && v !== null && 'boot' in v && typeof v.boot === 'function'; }
/** @param {unknown} v @returns {v is ScoreModule} */
function isScoreModule(v) { return typeof v === 'object' && v !== null && 'fromSong' in v && typeof v.fromSong === 'function'; }
/** @param {unknown} v @returns {v is MusicXmlModule} */
function isMusicXmlModule(v) { return typeof v === 'object' && v !== null && 'write' in v && typeof v.write === 'function'; }
/** @param {unknown} v @returns {v is EngraveModule} */
function isEngraveModule(v) { return typeof v === 'object' && v !== null && 'engrave' in v && typeof v.engrave === 'function'; }

const load = createRequire(import.meta.url);
const headless = load('./headless.js');
if (!isHeadlessModule(headless)) throw new Error('headless module missing');
const H = headless.boot();
await H.ready;

/** @param {unknown} v @returns {v is HeadlessGlobals} */
function isHeadlessGlobals(v) {
  return typeof v === 'object' && v !== null && 'S88' in v && 'S88D' in v && 'S88C' in v && 'S88Schema' in v && 'S88Edits' in v && 'S88SongSpl' in v && 'S88Doc' in v && 'S88Ops' in v;
}
const w = globalThis.window;
if (!isHeadlessGlobals(w)) throw new Error('Headless globals missing');
const M = w.S88, D = w.S88D, C = w.S88C, S = w.S88Schema, E = w.S88Edits, Spl = w.S88SongSpl, Doc = w.S88Doc;
const Sc = load('../ui/os/doc/note-score.js');
const MX = load('../ui/os/doc/musicxml.js');
const Eng = load('../ui/os/doc/score-engrave.js');
if (!isScoreModule(Sc) || !isMusicXmlModule(MX) || !isEngraveModule(Eng)) throw new Error('score modules missing');

// 1. Shared filter curve icons: computed once, valid SVG, distinct from neighbors
{
  const n = M.FILTERS.length;
  assert.ok(n >= 40, 'has all model filters');
  /** @type {(readonly CurvePoint[])[]} */
  const pts = [];
  for (let i = 0; i < n; ++i) {
    const a = D.filterIconPoints(i, 64);
    const b = D.filterIconPoints(i, 64);
    assert.equal(a, b, 'curve points are memoized (computed once) for type ' + i);
    assert.equal(a.length, 65);
    for (const [x, y] of a) assert.ok(Number.isFinite(x) && Number.isFinite(y), 'finite point for ' + i);
    const svg = D.filterIconSvg(i, 22, 16);
    assert.equal(svg, D.filterIconSvg(i, 22, 16), 'SVG memoized for ' + i);
    assert.ok(svg.startsWith('<svg ') && svg.includes('</svg>'), 'valid SVG for ' + i);
    pts.push(a);
  }
  /** @param {readonly CurvePoint[]} a @param {readonly CurvePoint[]} b */
  const dist = (a, b) => Math.sqrt(a.reduce((s, p, k) => {
    const q = b[k];
    assert.ok(q);
    return s + (p[1] - q[1]) ** 2;
  }, 0) / a.length);
  for (let i = 1; i < n; ++i) {
    const prev = pts[i - 1], cur = pts[i];
    assert.ok(prev && cur);
    assert.ok(dist(prev, cur) > 0.03, `neighbors ${M.FILTERS[i - 1]} and ${M.FILTERS[i]} visually distinct`);
  }
  for (const [, names] of D.FILTER_FAMILIES) {
    const ids = names.map(nm => M.FILTERS.indexOf(nm));
    for (let i = 1; i < ids.length; ++i) {
      const idPrev = ids[i - 1], idCur = ids[i];
      assert.ok(idPrev !== undefined && idCur !== undefined);
      const pPrev = pts[idPrev], pCur = pts[idCur];
      assert.ok(pPrev && pCur);
      assert.ok(dist(pPrev, pCur) > 0.03, `family neighbors ${names[i - 1]} and ${names[i]} distinct`);
    }
  }
  assert.equal(D.FILTER_LAB_SOLVER.length, 58);
  for (let i = 0; i < D.FILTER_LAB_SOLVER.length; ++i) {
    const solver = D.FILTER_LAB_SOLVER[i];
    assert.ok(solver !== undefined);
    const svg = D.filterIconSvg(solver, 20, 16);
    assert.ok(svg.startsWith('<svg ') && svg.includes('<path'), 'Filter Lab kind ' + i + ' produces SVG');
  }
  console.log('ok   shared filter curve icons (41 synth + 58 Filter Lab, memoized & distinct)');
}

// 2. M.vowelNotes & M.vowelPlayed: words preserved, repeated notes begin anew, slurs carry on, shared patterns & sections
{
  const song = M.initSong();
  const tr = song.tracks[0];
  assert.ok(tr);
  tr.mode = 1;
  tr.patch.ops[0] = { ...tr.patch.ops[0], type: 'VOICE', engine: 6 };
  tr.patterns[0] = {
    name: 'A', len: 16,
    notes: [
      { s: 0, n: 60, l: 4, v: 100, w: 'Stop' },
      { s: 4, n: 60, l: 4, v: 100, w: 'six' },      // repeated note -> new vowel attack
      { s: 8, n: 64, l: 4, v: 100, w: '-' },         // slur -> carries on
      { s: 12, n: 62, l: 4, v: 100, w: '_' },        // breath -> kept
    ],
  };
  assert.equal(M.vowelPlayed(song), song, 'no rewrite when all tracks/sections are WORDS');

  tr.vowel = 'AH';
  const played = M.vowelPlayed(song);
  assert.notEqual(played, song);
  assert.deepEqual(tr.patterns[0].notes.map(x => x.w), ['Stop', 'six', '-', '_']);
  const tr0 = played.tracks[0];
  const pn = tr0?.patterns[0]?.notes;
  assert.ok(tr0 && pn);
  assert.equal(pn[0]?.ph, 'AA1'); assert.equal(pn[0]?.w, undefined);
  assert.equal(pn[1]?.ph, 'AA1'); assert.equal(pn[1]?.w, undefined);
  assert.equal(pn[2]?.w, '-');    assert.equal(pn[2]?.ph, undefined);
  assert.equal(pn[3]?.w, '_');
  const op0 = tr0.patch.ops[0];
  assert.ok(op0);
  assert.ok(!('vowel' in op0));

  // Per-section override on shared pattern & shared scene: Section 0 = AH, Section 1 = WORDS
  tr.vowel = 'WORDS';
  song.sections = [
    { scene: 's1', bars: 1, vowel: ['AH'] },
    { scene: 's1', bars: 1, vowel: ['WORDS'] },
  ];
  assert.equal(M.vowelAt(song, 0, 0), 'AH');
  assert.equal(M.vowelAt(song, 0, 1), 'WORDS');
  const mixed = M.vowelPlayed(song);
  const mSec0 = mixed.sections[0], mSec1 = mixed.sections[1];
  assert.ok(mSec0 && mSec1);
  assert.notEqual(mSec0.scene, mSec1.scene, 'shared scene cloned for mixed vowels');
  const sc0 = mixed.scenes.find(sc => sc.id === mSec0.scene);
  const sc1 = mixed.scenes.find(sc => sc.id === mSec1.scene);
  assert.ok(sc0 && sc1);
  const p0Idx = sc0.pats[0], p1Idx = sc1.pats[0];
  assert.ok(p0Idx !== undefined && p1Idx !== undefined);
  assert.equal(mixed.tracks[0]?.patterns[p0Idx]?.notes[0]?.ph, 'AA1');
  assert.equal(mixed.tracks[0]?.patterns[p1Idx]?.notes[0]?.w, 'Stop');
  assert.equal(mSec0.vowel, undefined, 'section.vowel stripped from engine payload');
  console.log('ok   M.vowelPlayed (words kept, repeated notes fresh, slurs carry, per-section shared scene clone)');
}

// 3. Commands (track.vowel, section.vowel), help, one undo per act, schema, SPL round-trip, duplicate/copy
{
  const cmdTr = C.get('track.vowel'), cmdSec = C.get('section.vowel');
  assert.ok(cmdTr && cmdTr.tip && cmdSec && cmdSec.tip, 'commands registered with help');
  const at = { track: 1 };
  const h0 = Doc.history.length;
  assert.ok(C.exec('track.vowel', { value: 'OH' }, { at }), 'track.vowel executes');
  assert.equal(M.song.tracks[1]?.vowel, 'OH');
  assert.equal(Doc.history.length, h0 + 1, 'track.vowel is one undo step');
  assert.ok(C.exec('section.vowel', { k: 0, t: 1, value: 'EE' }, { at }), 'section.vowel executes');
  assert.equal(M.song.sections[0]?.vowel?.[1], 'EE');
  assert.equal(M.vowelAt(M.song, 1, 0), 'EE');
  assert.equal(Doc.history.length, h0 + 2, 'section.vowel is one undo step');
  C.exec('edit.undo');
  assert.equal(M.vowelAt(M.song, 1, 0), 'OH', 'undo section.vowel restores track vowel');
  C.exec('edit.undo');
  assert.equal(M.song.tracks[1]?.vowel || 'WORDS', 'WORDS', 'undo track.vowel restores WORDS');

  // Schema, SPL round-trip, JSON save/reopen, duplicateTrack
  const song = M.initSong();
  assert.ok(song.tracks[0]);
  song.tracks[0].vowel = 'OH';
  song.sections = [
    { scene: 's1', bars: 2, vowel: ['EE'] },
    { scene: 's1', bars: 2, vowel: ['WORDS'] },
  ];
  /** @type {TestSong} */
  const copy = JSON.parse(JSON.stringify(song));
  assert.deepEqual(S.check(S.song, copy), [], 'schema check passes with zero errors');
  assert.equal(copy.tracks[0]?.vowel, 'OH');
  assert.equal(copy.sections[0]?.vowel?.[0], 'EE');
  assert.equal(copy.sections[1]?.vowel?.[0], 'WORDS');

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
  assert.equal(rebuilt.tracks[0]?.vowel, 'OH');
  assert.equal(rebuilt.sections[0]?.vowel?.[0], 'EE');
  assert.equal(rebuilt.sections[1]?.vowel?.[0], 'WORDS');

  const O = w.S88Ops;
  const duped = O.applyAll(O.clone(song), E.duplicateTrack(song, 0));
  assert.equal(duped.tracks[1]?.vowel, 'OH', 'duplicated track keeps track vowel');
  assert.equal(duped.sections[0]?.vowel?.[1], 'EE', 'duplicated track copies section vowel');
  const removed = O.applyAll(O.clone(duped), E.removeTrack(duped, 0));
  assert.equal(removed.tracks[0]?.vowel, 'OH', 'removing track 0 shifts remaining track vowel');
  assert.equal(removed.sections[0]?.vowel?.[0], 'EE', 'removing track 0 shifts remaining section vowel');
  console.log('ok   commands, undo, schema, SPL round-trip, JSON save/reopen, duplicateTrack');
}

// 4. Notation ("Ah" with extender line) and MusicXML export
{
  const song = M.initSong();
  const tr = song.tracks[0];
  assert.ok(tr);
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
  const notes = scoreDoc.parts[0]?.notes;
  assert.ok(notes);
  assert.equal(notes[0]?.w, 'Ah');
  assert.equal(notes[0]?.extender, 'start');
  assert.equal(notes[1]?.w, undefined);
  assert.equal(notes[1]?.extender, 'continue');
  assert.equal(notes[2]?.extender, 'continue');
  assert.equal(notes[3]?.extender, 'stop');
  assert.equal(notes[4]?.w, 'Soft');
  assert.equal(notes[5]?.w, 'stars');
  assert.equal(notes[6]?.w, 'shine');
  assert.equal(notes[7]?.w, 'bright');

  const engraved = Eng.engrave(scoreDoc, { wrapWidth: 720, space: 6 });
  assert.ok(engraved);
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
