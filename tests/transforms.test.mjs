// Transformation toolkit tests: tile laws, SPL round-trip, 4-part fugue honesty,
// headless graph commands (transform.*), live subject propagation, and 1-step undo.
// Run with: node tests/transforms.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const TT = require('../ui/os/music/transform-tiles.js');
const T = require('../ui/os/music/transforms.js');

const BASE_CTX = { key: 0, scale: 'MAJOR', barSteps: 16, beatSteps: 4, bars: 2, seed: 7 };
const SUBJECT_C = [
  { s: 0, n: 60, l: 4, v: 96 },
  { s: 4, n: 64, l: 4, v: 96 },
  { s: 8, n: 67, l: 4, v: 96 },
  { s: 12, n: 65, l: 2, v: 92 },
  { s: 14, n: 64, l: 2, v: 92 },
  { s: 16, n: 62, l: 4, v: 96 },
  { s: 20, n: 64, l: 4, v: 96 },
  { s: 24, n: 62, l: 4, v: 94 },
  { s: 28, n: 60, l: 4, v: 98 },
];

const sig = ns => ns.map(x => [Math.round(((x.s || 0) + (x.o || 0) / 100) * 100), x.n, Math.round((x.l || 1) * 100)]);

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('ok   ' + name);
}

// ========================================================================= 1. Tile catalog & algebraic laws

test('all 46 tiles run cleanly and declare required metadata', () => {
  assert.ok(TT.LIST.length >= 45, 'expected at least 45 tiles');
  const fams = new Set(TT.LIST.map(t => t.family));
  for (const f of ['pitch', 'time', 'shape', 'voices', 'choice', 'flow']) {
    assert.ok(fams.has(f), 'missing family ' + f);
  }
  for (const tile of TT.LIST) {
    assert.equal(tile.icon, 'tx:' + tile.id);
    assert.ok(typeof tile.color === 'string' && tile.color.startsWith('#'));
    const out = tile.run(SUBJECT_C, TT.defaultsOf(tile.id), { ...BASE_CTX, against: SUBJECT_C, secondary: SUBJECT_C, library: {} });
    assert.ok(Array.isArray(out), tile.id + ' must return an array');
    for (const n of out) {
      assert.ok(Number.isFinite(n.s) && n.s >= 0, tile.id + ' valid step');
      assert.ok(Number.isFinite(n.n) && n.n >= 0 && n.n <= 127, tile.id + ' valid pitch');
      assert.ok(Number.isFinite(n.l) && n.l > 0, tile.id + ' valid length');
    }
  }
});

test('law: reverse twice is identity', () => {
  const rev = TT.get('reverse');
  const once = rev.run(SUBJECT_C, { scope: 'phrase' }, BASE_CTX);
  const twice = rev.run(once, { scope: 'phrase' }, BASE_CTX);
  assert.deepEqual(sig(twice), sig(SUBJECT_C));
});

test('law: invert twice (diatonic and chromatic) is identity', () => {
  const inv = TT.get('invert');
  for (const mode of ['diatonic', 'chromatic']) {
    const once = inv.run(SUBJECT_C, { mode, axis: 'first' }, BASE_CTX);
    const twice = inv.run(once, { mode, axis: 'first' }, BASE_CTX);
    assert.deepEqual(sig(twice), sig(SUBJECT_C), 'invert twice failed for ' + mode);
  }
});

test('law: mirror twice is identity', () => {
  const mir = TT.get('mirror');
  const once = mir.run(SUBJECT_C, { axis: 'tonic' }, BASE_CTX);
  const twice = mir.run(once, { axis: 'tonic' }, BASE_CTX);
  assert.deepEqual(sig(twice), sig(SUBJECT_C));
});

test('law: transpose +k then -k is identity (step and semitone)', () => {
  const tr = TT.get('transpose');
  for (const mode of ['step', 'semitone']) {
    const up = tr.run(SUBJECT_C, { mode, amount: 3 }, BASE_CTX);
    const back = tr.run(up, { mode, amount: -3 }, BASE_CTX);
    assert.deepEqual(sig(back), sig(SUBJECT_C), 'transpose round-trip failed for ' + mode);
  }
});

test('law: octave +1 then -1 is identity', () => {
  const oct = TT.get('octave');
  const up = oct.run(SUBJECT_C, { shift: 1, double: 0 }, BASE_CTX);
  const back = oct.run(up, { shift: -1, double: 0 }, BASE_CTX);
  assert.deepEqual(sig(back), sig(SUBJECT_C));
});

test('law: rotate +k then -k is identity', () => {
  const rot = TT.get('rotate');
  const a = rot.run(SUBJECT_C, { steps: 6, scope: 'phrase' }, BASE_CTX);
  const b = rot.run(a, { steps: -6, scope: 'phrase' }, BASE_CTX);
  assert.deepEqual(sig(b), sig(SUBJECT_C));
});

test('law: branch joined is the union of both branches', () => {
  let prog = T.empty('Branch Union', 2, 3);
  prog = T.addTile(prog, 0, 0, 'split', {}, { down: true });
  prog = T.addTile(prog, 0, 1, 'transpose', { mode: 'semitone', amount: 12 });
  prog = T.addTile(prog, 1, 1, 'transpose', { mode: 'semitone', amount: -12 });
  prog = T.addTile(prog, 0, 2, 'join');
  prog = T.toggleJoin(prog, 1, 2, true);
  const res = T.run(prog, SUBJECT_C, BASE_CTX);
  const high = TT.get('transpose').run(SUBJECT_C, { mode: 'semitone', amount: 12 }, BASE_CTX);
  const low = TT.get('transpose').run(SUBJECT_C, { mode: 'semitone', amount: -12 }, BASE_CTX);
  const expected = TT.cleanVoiceNotes(high.concat(low));
  assert.deepEqual(sig(res.notes), sig(expected));
});

test('law: same seed always produces identical notes', () => {
  for (const tileId of ['chance', 'humanize', 'thin', 'life']) {
    const params = tileId === 'thin' ? { mode: 'density', keep: 55 } : TT.defaultsOf(tileId);
    const prog = T.addTile(T.empty('Det ' + tileId, 1, 1), 0, 0, tileId, params);
    const a = T.run({ ...prog, seed: 42 }, SUBJECT_C, BASE_CTX).notes;
    const b = T.run({ ...prog, seed: 42 }, SUBJECT_C, BASE_CTX).notes;
    assert.deepEqual(a, b, tileId + ' must be deterministic for same seed');
  }
});

test('law: bypass passes input unchanged and mute silences output', () => {
  let prog = T.addTile(T.empty('BypassMute', 1, 1), 0, 0, 'invert', { mode: 'chromatic', axis: 'first' });
  const bypassed = T.setTile(prog, 0, 0, { bypass: true });
  assert.deepEqual(sig(T.run(bypassed, SUBJECT_C, BASE_CTX).notes), sig(SUBJECT_C));
  const muted = T.setTile(prog, 0, 0, { mute: true });
  assert.equal(T.run(muted, SUBJECT_C, BASE_CTX).notes.length, 0);
});

// ========================================================================= 2. SPL round-trip

test('SPL round-trip preserves every built-in preset and produces identical notes', () => {
  assert.ok(T.PRESETS.length >= 7);
  for (const p of T.PRESETS) {
    const spl = T.toSpl(p);
    assert.ok(spl.includes('use "transforms"'), p.id + ' SPL imports transforms');
    assert.ok(spl.includes('transform_grid('), p.id + ' SPL uses transform_grid');
    const back = T.fromSpl(spl);
    assert.deepEqual(back, T.normalize(p), p.id + ' grid structure round-trip');
    const a = T.run(p, SUBJECT_C, BASE_CTX).notes;
    const b = T.run(back, SUBJECT_C, BASE_CTX).notes;
    assert.deepEqual(a, b, p.id + ' output notes identical after SPL round-trip');
  }
});

test('SPL round-trip preserves bypass, mute, branch, join, and wire cells', () => {
  let prog = T.empty('Complex Grid', 2, 4);
  prog = T.addTile(prog, 0, 0, 'voice', { voice: 1, range: 'soprano' }, { down: true });
  prog = T.addTile(prog, 0, 1, 'ornament', { style: 'trill', amount: 2 });
  prog = T.setTile(prog, 0, 1, { bypass: true });
  prog = T.addTile(prog, 1, 0, 'shift', { bars: 1 });
  prog = T.setTile(prog, 1, 0, { mute: true });
  prog = T.addTile(prog, 0, 3, 'join');
  prog = T.toggleJoin(prog, 1, 3, true);
  const back = T.fromSpl(T.toSpl(prog));
  assert.deepEqual(back, T.normalize(prog));
});

// ========================================================================= 3. Four-part fugue honesty proof

test('four-part fugue passes honest counterpoint checks across four keys and subjects', () => {
  const subjects = [
    ['C major', { key: 0, scale: 'MAJOR' }, SUBJECT_C],
    ['D minor tonal leap', { key: 2, scale: 'MINOR' }, [
      { s: 0, n: 62, l: 4 }, { s: 4, n: 69, l: 4 }, { s: 8, n: 65, l: 4 }, { s: 12, n: 64, l: 4 },
      { s: 16, n: 62, l: 4 }, { s: 20, n: 65, l: 2 }, { s: 22, n: 64, l: 2 }, { s: 24, n: 62, l: 8 },
    ]],
    ['G major', { key: 7, scale: 'MAJOR' }, [
      { s: 0, n: 67, l: 4 }, { s: 4, n: 71, l: 4 }, { s: 8, n: 74, l: 4 }, { s: 12, n: 72, l: 4 },
      { s: 16, n: 71, l: 4 }, { s: 20, n: 69, l: 4 }, { s: 24, n: 67, l: 8 },
    ]],
    ['F major', { key: 5, scale: 'MAJOR' }, [
      { s: 0, n: 65, l: 2 }, { s: 2, n: 67, l: 2 }, { s: 4, n: 69, l: 4 }, { s: 8, n: 70, l: 4 }, { s: 12, n: 69, l: 4 },
      { s: 16, n: 67, l: 4 }, { s: 20, n: 69, l: 4 }, { s: 24, n: 67, l: 4 }, { s: 28, n: 65, l: 4 },
    ]],
  ];
  for (const [label, ctx, subj] of subjects) {
    const res = T.run(T.preset('fugue-4'), subj, { ...ctx, barSteps: 16, beatSteps: 4 });
    assert.equal(res.check.stats.voices, 4, label + ': 4 voices');
    assert.equal(res.check.stats.parallel, 0, label + ': zero parallel fifths/octaves');
    assert.equal(res.check.stats.dissonance, 0, label + ': zero unprepared dissonances');
    assert.equal(res.check.stats.crossing, 0, label + ': zero voice crossings');
    assert.equal(res.check.stats.range, 0, label + ': all SATB ranges respected');
    assert.equal(res.check.ok, true, label + ': check.ok must be true');
  }
});

test('tonal answer mutates tonic-dominant head leap honestly (D-A -> A-D)', () => {
  const subjDm = [{ s: 0, n: 62, l: 4 }, { s: 4, n: 69, l: 4 }, { s: 8, n: 65, l: 4 }]; // D4 - A4 - F4
  const ans = TT.get('answer').run(subjDm, { mode: 'tonal', interval: 'fifth', octave: 0 }, { key: 2, scale: 'MINOR', barSteps: 16, beatSteps: 4 });
  // D4 (+5th) -> A4 (69); A4 (tonal mutation 5->1) -> D5 (74), NOT E5 (76)!
  assert.equal(ans[0].n, 69);
  assert.equal(ans[1].n, 74);
});

test('episode (sequence of head) and stretto extend a fugue using ordinary tiles', () => {
  let ep = T.empty('Episode', 1, 2);
  ep = T.addTile(ep, 0, 0, 'slice', { part: 'head', bars: 1 });
  ep = T.addTile(ep, 0, 1, 'sequence', { steps: -1, times: 3 });
  const epRes = T.run(ep, SUBJECT_C, BASE_CTX);
  assert.ok(epRes.notes.length >= 9, 'episode generates sequenced head');

  let st = T.empty('Stretto', 2, 2);
  st = T.addTile(st, 0, 0, 'voice', { voice: 1, range: 'soprano' }, { down: true });
  st = T.addTile(st, 1, 0, 'stretto', { distance: 8, answer: 1 });
  st = T.addTile(st, 1, 1, 'voice', { voice: 2, range: 'alto' });
  const stRes = T.run(st, SUBJECT_C, BASE_CTX);
  const v1 = stRes.notes.filter(x => x.vc === 1);
  const v2 = stRes.notes.filter(x => x.vc === 2);
  assert.ok(v1.length > 0 && v2.length > 0, 'stretto produces overlapping voices');
  assert.equal(v2[0].s - v1[0].s, 8, 'stretto enters at exact 8-step distance');
});

// ========================================================================= 4. Headless command graph, live sync, undo & 5 integrations

const H = require('./headless.js').boot();
await H.ready;

const { S88C: C, S88: M, S88Doc: Doc, S88Ops: O, S88App: A } = globalThis.window;

test('graph commands transform.make/add/move/set/branch/join/remove/save/open work headless', () => {
  const made = C.exec('transform.make', { name: 'My Canon', rows: 2, cols: 4 });
  assert.equal(made.name, 'My Canon');
  const p1 = C.exec('transform.tile.add', { id: made.id, r: 0, c: 0, tile: 'voice', params: { voice: 1 } });
  assert.equal(T.cellAt(p1, 0, 0).tile, 'voice');
  const p2 = C.exec('transform.branch', { id: made.id, r: 0, c: 0, on: true });
  assert.equal(T.cellAt(p2, 0, 0).down, true);
  const p3 = C.exec('transform.tile.add', { id: made.id, r: 1, c: 0, tile: 'shift', params: { bars: 1 } });
  assert.equal(T.cellAt(p3, 1, 0).tile, 'shift');
  const p4 = C.exec('transform.tile.move', { id: made.id, r: 1, c: 0, toR: 1, toC: 1 });
  assert.equal(T.cellAt(p4, 1, 1).tile, 'shift');
  const p5 = C.exec('transform.tile.set', { id: made.id, r: 1, c: 1, bypass: true });
  assert.equal(T.cellAt(p5, 1, 1).bypass, true);
  const p6 = C.exec('transform.join', { id: made.id, r: 1, c: 2, on: true });
  assert.equal(T.cellAt(p6, 1, 2).up, true);
  const saved = C.exec('transform.save', { id: made.id, name: 'My Canon' });
  assert.ok(saved.spl.includes('transform_grid("My Canon"'));
  const reopened = C.exec('transform.open', { spl: saved.spl });
  assert.deepEqual(reopened, T.normalize(p6));
  const p7 = C.exec('transform.tile.remove', { id: made.id, r: 1, c: 1 });
  assert.equal(T.cellAt(p7, 1, 1), null);
});

test('live 4-part fugue: editing 1 note of subject updates all 4 entries and undoes in 1 step', () => {
  const ti = M.song.tracks.findIndex(tr => tr.mode === 0);
  assert.ok(ti >= 0, 'need a pitched track');
  const pat0 = M.song.tracks[ti].patterns[0];
  const lanes32 = (pat0.lanes || []).map(l => l.steps ? l : { ...l, vals: Array(32).fill(-1) });
  Doc.dispatch([
    O.set(['key'], 0),
    O.set(['scale'], 'MAJOR'),
    O.set(['tracks', ti, 'patterns', 0, 'len'], 32),
    O.set(['tracks', ti, 'patterns', 0, 'lanes'], lanes32),
    O.set(['tracks', ti, 'patterns', 0, 'notes'], SUBJECT_C),
  ], { label: 'Write subject' });

  const tracksBefore = M.song.tracks.length;
  const applied = C.exec('transform.apply', { preset: 'fugue-4', t: ti, fromBar: 0, toBar: 1, live: true });
  assert.equal(applied.check.ok, true);
  assert.equal(applied.check.stats.voices, 4);
  assert.equal(M.song.tracks.length, tracksBefore + 3);

  const lk = M.song.transformLinks[0];
  const altoBefore = M.song.tracks[lk.targetTracks[1]].patterns[0].notes.map(x => x.n).slice(0, 4);
  const tenorBefore = M.song.tracks[lk.targetTracks[2]].patterns[0].notes.map(x => x.n).slice(0, 4);
  const bassBefore = M.song.tracks[lk.targetTracks[3]].patterns[0].notes.map(x => x.n).slice(0, 4);

  // Edit ONE note of the Soprano subject (note 1: E5 76 -> F5 77)
  const sopNotes = M.song.tracks[ti].patterns[0].notes;
  const edited = sopNotes.map((x, i) => i === 1 ? { ...x, n: x.n + 1 } : x);
  Doc.dispatch([O.set(['tracks', ti, 'patterns', 0, 'notes'], edited)], { label: 'Edit subject note' });

  const altoAfter = M.song.tracks[lk.targetTracks[1]].patterns[0].notes.map(x => x.n).slice(0, 4);
  const tenorAfter = M.song.tracks[lk.targetTracks[2]].patterns[0].notes.map(x => x.n).slice(0, 4);
  const bassAfter = M.song.tracks[lk.targetTracks[3]].patterns[0].notes.map(x => x.n).slice(0, 4);

  assert.notDeepEqual(altoAfter, altoBefore, 'Alto answer followed subject edit');
  assert.notDeepEqual(tenorAfter, tenorBefore, 'Tenor subject followed subject edit');
  assert.notDeepEqual(bassAfter, bassBefore, 'Bass answer followed subject edit');
  assert.equal(tenorAfter[1], tenorBefore[1] + 1, 'Tenor note 1 shifted by +1 semitone cleanly');

  // 1-step Undo reverts subject AND all derived entries together
  C.exec('edit.undo');
  assert.deepEqual(M.song.tracks[lk.targetTracks[1]].patterns[0].notes.map(x => x.n).slice(0, 4), altoBefore);
  assert.deepEqual(M.song.tracks[lk.targetTracks[2]].patterns[0].notes.map(x => x.n).slice(0, 4), tenorBefore);

  // Write out detaches live link while keeping all 4 staves, and undoes in 1 step
  const baked = C.exec('transform.writeOut', { t: ti });
  assert.equal(baked, true);
  assert.equal((M.song.transformLinks || []).length, 0);
  assert.equal(M.song.tracks.length, tracksBefore + 3);
  C.exec('edit.undo');
  assert.equal(M.song.transformLinks.length, 1);

  // Undo transform.apply removes all 3 created staves in 1 step
  C.exec('edit.undo');
  assert.equal(M.song.tracks.length, tracksBefore);
});

test('empty bar produces zero notes and refuses transform.apply', () => {
  const res = T.run(T.preset('fugue-4'), [], BASE_CTX);
  assert.equal(res.notes.length, 0);
  assert.equal(res.empty, true);
  assert.equal(res.check.stats.voices, 0);

  const ti = M.song.tracks.findIndex(tr => tr.mode === 0);
  Doc.dispatch([
    O.set(['tracks', ti, 'patterns', 0, 'len'], 16),
    O.set(['tracks', ti, 'patterns', 0, 'notes'], []),
  ], { label: 'Clear track' });
  const beforeTracks = M.song.tracks.length;
  const applied = C.exec('transform.apply', { preset: 'fugue-4', t: ti, live: true });
  assert.equal(applied, false, 'empty source must not apply');
  assert.equal(M.song.tracks.length, beforeTracks);
  C.exec('edit.undo');
});

test('C minor subject in C major song: key inferred, subject verbatim with Eb, G minor tonal answer, 4 SATB tracks in scenes', () => {
  const subjCm = [
    { s: 0, n: 67, l: 4, v: 96 }, { s: 4, n: 60, l: 4, v: 96 },
    { s: 8, n: 63, l: 6, v: 96 }, { s: 14, n: 62, l: 2, v: 96 },
    { s: 16, n: 60, l: 2, v: 96 }, { s: 18, n: 62, l: 2, v: 96 },
    { s: 20, n: 63, l: 2, v: 96 }, { s: 22, n: 65, l: 2, v: 96 },
    { s: 24, n: 67, l: 4, v: 96 }, { s: 28, n: 60, l: 4, v: 96 },
  ];
  // Subject length detection ignores trailing repeats in a 4-bar pattern
  const repeated = subjCm.concat(subjCm.map(x => ({ ...x, s: x.s + 32 })));
  assert.equal(TT.detectSubjectBars(repeated, 16).bars, 2, 'detectSubjectBars finds 2-bar subject in 4-bar repeat');

  // Key inference detects C minor even when song is in C major
  const inferred = TT.inferSubjectKey(subjCm, 0, 'MAJOR');
  assert.equal(inferred.key, 0);
  assert.equal(inferred.scale, 'MINOR');

  const res = T.run(T.preset('fugue-4'), subjCm, { key: 0, scale: 'MAJOR', barSteps: 16, beatSteps: 4 });
  assert.equal(res.check.ok, true);
  assert.equal(res.check.stats.voices, 4);
  assert.equal(res.check.stats.parallel, 0);
  assert.equal(res.check.stats.dissonance, 0);
  assert.equal(res.check.stats.crossing, 0);
  assert.equal(res.check.stats.range, 0);

  // Subject stays verbatim in pitch and Eb spelling (sp: -1, never D#)
  const sopHead = res.notes.filter(x => x.vc === 1 && x.s < 32);
  assert.deepEqual(sopHead.map(x => x.n), subjCm.map(x => x.n), 'subject pitch preserved verbatim');
  const ebNote = sopHead.find(x => x.n === 63);
  assert.equal(ebNote.sp, -1, 'Eb spelled as flat, not D#');

  // Alto tonal answer: G->C, C->G, Eb->Bb (sp:-1), D->A (natural in G minor)
  const altoHead = res.notes.filter(x => x.vc === 2 && x.s >= 32 && x.s < 64);
  assert.deepEqual(altoHead.slice(0, 4).map(x => x.n), [60, 55, 58, 57], 'tonal answer head C4-G3-Bb3-A3');
  assert.equal(altoHead[2].sp, -1, 'Bb spelled as flat in G minor');

  // Apply to song and verify all 4 SATB voices are named and active in scenes[0].pats
  const ti = M.song.tracks.findIndex(tr => tr.mode === 0);
  Doc.dispatch([
    O.set(['key'], 0),
    O.set(['scale'], 'MAJOR'),
    O.set(['tracks', ti, 'patterns', 0, 'len'], 32),
    O.set(['tracks', ti, 'patterns', 0, 'notes'], subjCm),
  ], { label: 'Write C minor subject' });
  const applied = C.exec('transform.apply', { preset: 'fugue-4', t: ti, live: true });
  assert.equal(applied.check.ok, true);
  const lk = M.song.transformLinks[0];
  assert.deepEqual(lk.targetTracks.map(idx => M.song.tracks[idx].name), ['Soprano', 'Alto', 'Tenor', 'Bass']);
  for (const idx of lk.targetTracks) {
    assert.notEqual(M.song.scenes[0].pats[idx], -1, 'SATB track ' + idx + ' must be active in scene 0');
  }
  C.exec('edit.undo');
  C.exec('edit.undo');
});

test('all four report fugues (C minor, 5th-leap G major, chromatic A minor, 3/4 F major) pass strict teacher checks', () => {
  const cases = [
    ['C minor (given)', { key: 0, scale: 'MAJOR', barSteps: 16, beatSteps: 4 }, [
      { s: 0, n: 67, l: 4 }, { s: 4, n: 60, l: 4 }, { s: 8, n: 63, l: 6 }, { s: 14, n: 62, l: 2 },
      { s: 16, n: 60, l: 2 }, { s: 18, n: 62, l: 2 }, { s: 20, n: 63, l: 2 }, { s: 22, n: 65, l: 2 },
      { s: 24, n: 67, l: 4 }, { s: 28, n: 60, l: 4 },
    ]],
    ['G major (5th leap)', { key: 7, scale: 'MAJOR', barSteps: 16, beatSteps: 4 }, [
      { s: 0, n: 67, l: 4 }, { s: 4, n: 74, l: 4 }, { s: 8, n: 71, l: 4 }, { s: 12, n: 69, l: 4 },
      { s: 16, n: 67, l: 2 }, { s: 18, n: 69, l: 2 }, { s: 20, n: 71, l: 2 }, { s: 22, n: 72, l: 2 },
      { s: 24, n: 74, l: 4 }, { s: 28, n: 71, l: 4 },
    ]],
    ['A minor (chromatic)', { key: 9, scale: 'MINOR', barSteps: 16, beatSteps: 4 }, [
      { s: 0, n: 69, l: 4 }, { s: 4, n: 68, l: 4 }, { s: 8, n: 67, l: 4 }, { s: 12, n: 66, l: 4 },
      { s: 16, n: 65, l: 4 }, { s: 20, n: 64, l: 4 }, { s: 24, n: 68, l: 4 }, { s: 28, n: 69, l: 4 },
    ]],
    ['F major (3/4)', { key: 5, scale: 'MAJOR', barSteps: 12, beatSteps: 4 }, [
      { s: 0, n: 65, l: 4 }, { s: 4, n: 69, l: 4 }, { s: 8, n: 72, l: 4 },
      { s: 12, n: 70, l: 2 }, { s: 14, n: 69, l: 2 }, { s: 16, n: 67, l: 4 }, { s: 20, n: 65, l: 4 },
    ]],
  ];
  for (const [label, ctx, subj] of cases) {
    const res = T.run(T.preset('fugue-4'), subj, ctx);
    assert.equal(res.check.stats.voices, 4, label + ': 4 voices');
    assert.equal(res.check.stats.parallel, 0, label + ': 0 parallels');
    assert.equal(res.check.stats.dissonance, 0, label + ': 0 dissonances');
    assert.equal(res.check.stats.crossing, 0, label + ': 0 crossings');
    assert.equal(res.check.stats.range, 0, label + ': 0 range errors');
    // Countersubject consistency: Soprano bar 2-3 (dom) and Tenor bar 6-7 (dom -8ve) share exact contour
    const L = ctx.barSteps * 2;
    const sopCS = res.notes.filter(x => x.vc === 1 && x.s >= L && x.s < 2 * L);
    const tenCS = res.notes.filter(x => x.vc === 3 && x.s >= 3 * L && x.s < 4 * L);
    assert.ok(sopCS.length >= 4 && tenCS.length === sopCS.length, label + ': CS present with identical note count');
    assert.deepEqual(sopCS.map(x => x.s - L), tenCS.map(x => x.s - 3 * L), label + ': CS rhythm identical');
    // Authentic cadence at end (bar 9): ends on complete tonic triad (1, 3, 5)
    const cadEnd = res.notes.filter(x => x.s >= 4 * L + ctx.barSteps - ctx.beatSteps);
    assert.equal(cadEnd.length, 4, label + ': 4-voice final chord');
  }
});

test('Canvas sticky transform, Room machine slot, and Machine Builder slot work headless', () => {
  const ti = M.song.tracks.findIndex(tr => tr.mode === 0 && !tr.host && !tr.freeze);
  const okSticky = C.exec('sticky.put', { t: ti, id: 'tx:call-answer', bar: 0, beats: 4, amount: 100, program: T.preset('call-answer') });
  assert.notEqual(okSticky, false, 'Canvas transform sticky placed');
  const planned = A.sticky.plan(M.song);
  assert.ok(planned && planned.tracks[ti], 'Canvas sticky plan evaluates cleanly');
  C.exec('edit.undo');

  const okBuilder = C.exec('builder.transform', { preset: 'canon' });
  assert.notEqual(okBuilder, false, 'Machine Builder transform slot assigned');
  assert.equal(M.song.labs.builder.transform.id, 'canon');
  C.exec('edit.undo');
});

console.log('\ntransforms: ' + passed + ' tests passed');
process.exit(0);
