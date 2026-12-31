// Stage (g) Multi-Angle Audit: One song, three views (Arrange, Room, Canvas)
// Angles: (1) Three full-song walks compared by S88.song, (2) Command graph audit,
// (3) Undo/redo + save/reopen, (4) Phone 390px / HIG / fluidity check, (5) Old songs, 24-track song, empty song.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { room } from './room/machine.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const m = await room();
const { M, C, A, Doc, T, w: W } = m;
const K = W.S88Chalk;

function exec(cmd, args = {}, opts) {
  return C.exec(cmd, args, opts);
}

const clipNotes = t =>
  W.S88Cells.clips(M.song, t).flatMap(c => W.S88Cells.notes(M.song, t, c)).map(h => ({
    at: h.at + (h.note.o || 0) / 100,
    n: h.note.n,
    l: h.note.l,
    ink: h.note.ink,
  }));

function reset(blank = true) {
  if (blank) {
    m.load(m.blank);
  } else {
    C.exec('song.init', {}, { confirmed: true });
    m.load(JSON.stringify(M.song));
  }
}

const slope = (x0, y0, x1, y1, p = 96, k = 0) =>
  K.stroke(k, Array.from({ length: 24 }, (_, i) => [x0 + (x1 - x0) * i / 23, y0 + (y1 - y0) * i / 23, p]));

function assertValidSong(label) {
  const s = M.song;
  const errs = W.S88Schema.validate(s);
  assert.deepEqual(errs, [], `${label}: schema errors: ${JSON.stringify(errs)}`);
  const exp = W.S88Hosts?.expand?.(s);
  assert.ok(exp, `${label}: S88Hosts.expand should return expanded song`);
  assert.ok(Array.isArray(s.tracks) && s.tracks.length >= 1, `${label}: must have tracks`);
  assert.ok(Array.isArray(s.sections) && s.sections.length >= 1, `${label}: must have sections`);
  assert.ok(Array.isArray(s.scenes) && s.scenes.length >= 1, `${label}: must have scenes`);
}

function playableTracks(song) {
  return song.tracks.map((tr, i) => ({ tr, i })).filter(({ tr }) => tr.host?.id !== 'tabletop' && tr.mode !== 4);
}

test('Angle 1: Three full-song walks (Arrange alone, Room alone, Canvas alone) produce valid unified songs', () => {
  // ---- Walk A: Arrange alone ----
  reset(true);
  // Track 1 (pitched): add melody notes
  A.selectTrack(1);
  exec('note.add', { notes: [{ s: 0, n: 60, l: 4, v: 96 }, { s: 4, n: 64, l: 4, v: 92 }, { s: 8, n: 67, l: 4, v: 90 }] });
  // Track 0 (drums): add drum notes
  A.selectTrack(0);
  exec('note.add', { notes: [{ s: 0, n: 0, l: 1, v: 110 }, { s: 4, n: 1, l: 1, v: 100 }, { s: 8, n: 0, l: 1, v: 110 }] });
  // Add a bass track + notes
  exec('track.add', { name: 'Bass', mode: 0 });
  const bassT = M.song.tracks.length - 1;
  A.selectTrack(bassT);
  exec('note.add', { notes: [{ s: 0, n: 48, l: 8, v: 100 }, { s: 8, n: 55, l: 8, v: 95 }] });
  // Add second pattern & second section, name them
  exec('pattern.new', {});
  exec('section.add', {});
  exec('session.name', { k: 0, value: 'Verse' });
  exec('session.name', { k: 1, value: 'Chorus' });
  // Open Room -> all playable tracks seated
  exec('stand.all', {});
  // Duplicate a seated track -> must get its own Room slot (not share slot with original!)
  const beforeDupCount = T.stands.read(M.song).things.length;
  exec('track.duplicate', { t: 1 });
  const afterDupTable = T.stands.read(M.song);
  assert.ok(afterDupTable.things.length > beforeDupCount, 'Walk A: duplicated seated track gets its own Room body');
  assert.notEqual(T.stands.slotAt(M.song, 1), T.stands.slotAt(M.song, 2), 'Walk A: duplicate has distinct Room slot from original');
  assertValidSong('Walk A (Arrange)');
  const songA = JSON.parse(JSON.stringify(M.song));
  // Verify Room & Canvas both see the Arrange song
  const sessA = A.sessionState(M.song);
  assert.equal(sessA.sections.length, 2, 'Walk A: Session Sheet sees both sections');
  assert.equal(sessA.sections[0].name, 'Verse');
  assert.ok(sessA.players.length >= 4, 'Walk A: Session Sheet sees all seated players');
  assert.ok(K.of(M.song.tracks[1]), 'Walk A: Canvas can inspect Arrange song');

  // ---- Walk B: Room alone ----
  reset(true);
  exec('stand.all', {});
  exec('room.add', { kind: 'piano' });
  exec('room.add', { kind: 'trumpet' });
  exec('room.add', { kind: 'snare' });
  exec('room.add', { kind: 'pegwheel' });
  // Edit Room dials & sequencer pins
  const tblB0 = T.stands.read(M.song);
  const pianoSlot = tblB0.things.find(o => o.kind === 'piano').slot;
  const wheelSlot = tblB0.things.find(o => o.kind === 'pegwheel').slot;
  exec('room.set', { slot: pianoSlot, key: 'LID', value: 78 });
  exec('seq.togglePin', { slot: wheelSlot, step: 0 });
  exec('seq.togglePin', { slot: wheelSlot, step: 8 });
  // Open pegwheel in Machine Builder, tweak, save, send back to Room
  exec('builder.open', { slot: wheelSlot });
  exec('builder.save', { name: 'Walk B Wheel' });
  exec('builder.toRoom', { slot: wheelSlot });
  // Compose sections via Session Sheet
  exec('section.add', {});
  exec('session.name', { k: 0, value: 'Groove' });
  exec('session.name', { k: 1, value: 'Break' });
  const pianoTrack = T.stands.at(M.song, pianoSlot)[0];
  assert.ok(pianoTrack >= 0, 'Walk B: Room piano has an Arrange track');
  A.selectTrack(pianoTrack);
  exec('note.add', { notes: [{ s: 0, n: 62, l: 4, v: 90 }] });
  exec('session.record', { t: pianoTrack, name: 'Solo' });
  assertValidSong('Walk B (Room)');
  const songB = JSON.parse(JSON.stringify(M.song));
  // Verify Arrange & Canvas both see everything created in Room
  assert.ok(playableTracks(songB).length >= 5, 'Walk B: Arrange has tracks for all sounding Room things + Machine Builder');
  assert.ok(songB.sections.length >= 3, 'Walk B: Arrange sees Room Session Sheet sections');
  assert.ok(A.roomSequencers(songB).length >= 1, 'Walk B: Arrange/Canvas sequencer list sees Room builder/sequencers');

  // ---- Walk C: Canvas alone ----
  reset(true);
  exec('track.add', { name: 'Lead', mode: 0 });
  const tMel1 = 1, tMel2 = M.song.tracks.length - 1;
  exec('track.lock', { t: tMel1, to: 'key', pull: 100, grid: 2, time: 0 });
  exec('chalk.set', { t: tMel1, how: 'slide' });
  exec('track.lock', { t: tMel2, to: 'key', pull: 100, grid: 2, time: 0 });
  exec('chalk.set', { t: tMel2, how: 'slide' });
  // Draw strokes on both pitched tracks
  exec('chalk.draw', { t: tMel1, strokes: [slope(0, 6000, 12, 7200)] });
  exec('chalk.draw', { t: tMel2, strokes: [slope(0, 4800, 12, 5500)] });
  // Slice track 1 line onto straight grid -> verify notes appear in Arrange
  exec('chalk.slice', { t: tMel1, list: [0], grid: 2, triplets: false, to: 'key' });
  const c1 = clipNotes(tMel1);
  assert.ok(c1.length >= 2, 'Walk C: sliced line produced Arrange notes');
  const firstNote = c1[0];
  // Grab & move a note directly on Canvas
  exec('chalk.noteMove', { t: tMel1, at: firstNote.at, n: firstNote.n, by: 2, up: 2 });
  assert.ok(clipNotes(tMel1).some(q => q.n === firstNote.n + 2), 'Walk C: Canvas noteMove updates Arrange pattern');
  // Slice track 2 on triplet grid, then unslice it back to a line
  exec('chalk.slice', { t: tMel2, list: [0], grid: 2, triplets: true, to: 'key' });
  const sid = K.of(M.song.tracks[tMel2]).lines[0]?.id;
  assert.ok(sid > 0, 'Walk C: triplet slice recorded original line id');
  assert.ok(clipNotes(tMel2).length >= 2, 'Walk C: triplet slice produced notes');
  exec('chalk.unslice', { t: tMel2, id: sid });
  assert.equal(K.of(M.song.tracks[tMel2]).strokes.length, 1, 'Walk C: unslice restores single original line');
  // Add section & name from Canvas
  exec('section.add', {});
  exec('session.name', { k: 0, value: 'Sketch A' });
  exec('session.name', { k: 1, value: 'Sketch B' });
  // Open Room -> Canvas tracks are seated
  exec('stand.all', {});
  assertValidSong('Walk C (Canvas)');
  const songC = JSON.parse(JSON.stringify(M.song));

  // ---- Structural comparison across all 3 walks ----
  for (const [name, s] of [['Arrange', songA], ['Room', songB], ['Canvas', songC]]) {
    assert.ok(s.tracks.some(tr => tr.host?.id === 'tabletop'), `${name}: has Room track`);
    assert.ok(s.sections.length >= 2, `${name}: multi-section song`);
    const playable = playableTracks(s);
    const seated = playable.filter(({ i }) => T.stands.slotAt(s, i) >= 0);
    assert.equal(seated.length, playable.length, `${name}: every playable track is seated in the Room`);
    assert.ok(s.tracks.some(tr => tr.patterns.some(p => p.notes.length > 0)) || s.tracks.some(tr => tr.host?.id === 'builder'),
      `${name}: contains playable musical content`);
  }
});

test('Angle 2: Command graph audit (no fourth.*, valid writes, documented in ONE-SONG.md, builder.keep -> builder.toRoom)', () => {
  const allCmds = C.all ? C.all() : (C.list ? C.list() : []);
  const ids = allCmds.map(c => (typeof c === 'string' ? c : c.id)).filter(Boolean);
  assert.ok(ids.length > 50, 'command graph loaded');

  // 1. Zero fourth.* commands left anywhere
  const leftoverFourth = ids.filter(id => /^fourth\b|\.fourth\b/i.test(id));
  assert.deepEqual(leftoverFourth, [], `No fourth.* commands may remain: ${leftoverFourth.join(', ')}`);

  // 2. All core cross-view commands exist, and all view-sync/new commands declare explicit writes
  const coreExist = ['track.add', 'track.remove', 'track.duplicate', 'note.add', 'pattern.new', 'section.add', 'section.move'];
  for (const id of coreExist) assert.ok(C.get(id), `Core command ${id} must be registered`);

  const mustHaveWrites = [
    'room.add', 'room.take', 'room.set', 'room.pin',
    'stand.put', 'stand.all', 'stand.by', 'stand.leave',
    'session.switch', 'session.name', 'session.record',
    'seq.add', 'seq.set', 'seq.togglePin', 'seq.print',
    'chalk.draw', 'chalk.slice', 'chalk.unslice', 'chalk.noteMove', 'chalk.noteRemove',
    'builder.open', 'builder.use', 'builder.save', 'builder.toRoom', 'builder.keep', 'builder.sound',
  ];
  for (const id of mustHaveWrites) {
    const def = C.get(id);
    assert.ok(def, `Command ${id} must be registered`);
    assert.ok(Array.isArray(def.writes) && def.writes.length > 0, `Mutating command ${id} must declare non-empty writes`);
  }

  // 3. docs/ONE-SONG.md documents every view family & key commands
  const oneSongDoc = fs.readFileSync(path.join(ROOT, 'docs/ONE-SONG.md'), 'utf8');
  for (const token of ['track.add', 'room.add', 'stand.all', 'chalk.slice', 'session.switch', 'builder.toRoom', 'seq.togglePin']) {
    assert.ok(oneSongDoc.includes(token), `docs/ONE-SONG.md should mention ${token}`);
  }
  assert.ok(!/fourth\./i.test(oneSongDoc), 'docs/ONE-SONG.md should not reference deleted fourth.* commands');

  // 4. Verify builder.keep (with Room closed) -> builder.toRoom { t } seats existing track in Room
  reset(true);
  exec('builder.use', { value: 'pegwheel' });
  exec('builder.keep', {});
  const bt = M.song.tracks.findIndex(tr => tr.host?.id === 'builder');
  assert.ok(bt >= 0, 'builder.keep created builder track');
  assert.equal(T.stands.slotAt(M.song, bt), -1, 'Room not opened yet');
  exec('builder.toRoom', { t: bt });
  assert.ok(T.stands.slotAt(M.song, bt) >= 0, 'builder.toRoom { t } seated existing builder track in Room');
  assertValidSong('builder.keep -> builder.toRoom');
});

test('Angle 3: Undo, redo, save and reopen preserve full cross-view state', () => {
  reset(true);
  const initialSnap = JSON.parse(JSON.stringify(M.song));

  // Build rich cross-view state step by step
  exec('stand.all', {});
  exec('track.add', { name: 'Strings', mode: 0 });
  exec('room.add', { kind: 'trumpet' });
  exec('room.add', { kind: 'pegwheel' });
  const tbl = T.stands.read(M.song);
  const wheelSlot = tbl.things.find(o => o.kind === 'pegwheel').slot;
  exec('seq.togglePin', { slot: wheelSlot, step: 4 });
  exec('chalk.draw', { t: 1, strokes: [slope(0, 6000, 12, 7200)] });
  exec('chalk.slice', { t: 1, list: [0], grid: 2, triplets: false, to: 'key' });
  exec('section.add', {});
  exec('session.name', { k: 1, value: 'Bridge' });
  exec('builder.open', { id: 'comb' });
  exec('builder.save', { name: 'Saved Comb' });
  exec('builder.toRoom', {});
  assertValidSong('Rich song before save');

  const richJson = JSON.stringify(M.song);
  const richObj = JSON.parse(richJson);

  // Save -> migrate -> validate
  const migrated = W.S88Schema.readSong(JSON.parse(richJson));
  assert.deepEqual(W.S88Schema.validate(migrated), [], 'Migrated saved song validates cleanly');

  // Undo all the way back to initial state, validating every single step
  let undoSteps = 0;
  while (Doc.canUndo?.()) {
    Doc.undo();
    undoSteps++;
    assert.deepEqual(W.S88Schema.validate(M.song), [], `Undo step ${undoSteps} must stay schema-valid`);
    assert.ok(undoSteps < 100, 'Undo loop must terminate');
  }
  assert.ok(undoSteps >= 8, `Expected >= 8 undo steps, got ${undoSteps}`);
  assert.deepEqual(M.song, initialSnap, 'Full undo restores exact initial song');

  // Redo all the way forward and verify deep equality with richObj
  let redoSteps = 0;
  while (Doc.canRedo?.()) {
    Doc.redo();
    redoSteps++;
    assert.deepEqual(W.S88Schema.validate(M.song), [], `Redo step ${redoSteps} must stay schema-valid`);
  }
  assert.equal(redoSteps, undoSteps, 'Redo count matches undo count');
  assert.deepEqual(M.song, richObj, 'Full redo restores exact cross-view song state');

  // Reload saved JSON into fresh state and verify all views see it intact
  m.load(JSON.stringify(migrated));
  assertValidSong('Reloaded song');
  assert.equal(A.sessionState(M.song).sections[1].name, 'Bridge');
  assert.ok(M.song.tracks.some(tr => tr.host?.id === 'builder'), 'Reloaded song preserves Machine Builder track');
  assert.ok(M.song.tracks.some(tr => tr.host?.id === 'tabletop'), 'Reloaded song preserves Room track');
  assert.ok(K.of(M.song.tracks[1]).lines.length >= 1, 'Reloaded song preserves Canvas sliced line history');
  assert.ok(A.roomSequencers(M.song).length >= 2, 'Reloaded song preserves Room sequencers');
  assert.equal(A.sessionState(M.song).sections.length, 2, 'Reloaded song preserves Session Sheet sections');
});

test('Angle 4: Phone 390px viewport, >=44px touch targets, and view-switch fluidity', () => {
  const hudCss = fs.readFileSync(path.join(ROOT, 'ui/room/hud/hud.css'), 'utf8');
  const hwCss = fs.readFileSync(path.join(ROOT, 'ui/handwriting.css'), 'utf8');
  const mbCss = fs.readFileSync(path.join(ROOT, 'ui/machine-builder.css'), 'utf8');
  const dawJs = fs.readFileSync(path.join(ROOT, 'ui/daw.js'), 'utf8');
  const surfJs = fs.readFileSync(path.join(ROOT, 'ui/surface.js'), 'utf8');
  const dawBarJs = fs.readFileSync(path.join(ROOT, 'ui/daw-bar.js'), 'utf8');

  // Phone responsive rules exist covering 390px width
  assert.ok(/@media \(max-width:\s*699px\)/.test(hudCss), 'hud.css handles <=699px phones');
  assert.ok(/699px[\s\S]*\.rs-toggle \{ right: 10px; bottom: 66px; \}\s*\.rs-builder \{ right: 94px; bottom: 66px; \}/.test(hudCss), 'on a phone Builder and Sheet stand above the tray of tools');
  assert.ok(/@media \(max-width:\s*700px\)/.test(hwCss), 'handwriting.css handles <=700px phones');
  assert.ok(/@media \(max-width:\s*759px\)/.test(mbCss), 'machine-builder.css handles <=759px phones');

  // 44px touch targets across all new/updated controls
  assert.ok(/\.rs-toggle[\s\S]*min-height:\s*44px/.test(hudCss), 'Session Sheet toggle >= 44px');
  assert.ok(/\.rs-builder[\s\S]*min-height:\s*44px/.test(hudCss), 'Room Builder button >= 44px');
  assert.ok(/\.rs-mini[\s\S]*min-width:\s*44px;\s*min-height:\s*44px/.test(hudCss), 'Session Sheet mini buttons >= 44px');
  assert.ok(/\.hs-loops \.pl-b[\s\S]*min-height:\s*var\(--tap\)/.test(hwCss), 'Canvas loop strip buttons >= 44px');
  assert.ok(/\.hs-sticky-pop \.pl-b\s*\{\s*min-height:\s*45px;\s*min-width:\s*45px/.test(hwCss), 'Canvas sticky popover buttons >= 44px on phone');
  assert.ok(dawJs.includes("minWidth: '44px', minHeight: '44px'"), 'Arrange inline sequencer peg buttons >= 44px');

  // No stale .cl-fourthhand CSS rules left
  assert.ok(!mbCss.includes('.cl-fourthhand'), 'machine-builder.css uses .cl-machinebuilder, not .cl-fourthhand');
  assert.ok(mbCss.includes('.cl-machinebuilder'), 'machine-builder.css defines .cl-machinebuilder');

  // Top bar stays Arrange | Room | Canvas | Map, and view switching never stops playback for Room or Canvas
  assert.ok(dawBarJs.includes("'classic'") && dawBarJs.includes("'room'") && dawBarJs.includes("'canvas'") && dawBarJs.includes("'map'"),
    'daw-bar.js keeps Arrange (classic) | Room | Canvas | Map buttons');
  assert.ok(surfJs.includes("id !== 'room' && id !== 'lab:handwriting'"),
    'surface.js never stops playback when switching to Room or Canvas');
});

test('Angle 5: Edge cases — old shipped songs, 24-track song, and empty minimal song', () => {
  // ---- 5a. Old shipped songs ----
  const songFiles = ['init.json', 'general-midi.json', 'band-jazz.json', 'six-in-a-room.json', 'fugue.json', 'acid-jam.json']
    .filter(f => fs.existsSync(path.join(ROOT, 'ui/songs', f)));
  assert.ok(songFiles.length >= 3, `Expected shipped songs in ui/songs/, found ${songFiles.length}`);
  for (const file of songFiles) {
    const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'ui/songs', file), 'utf8'));
    const mig = W.S88Schema.readSong(raw);
    assert.deepEqual(W.S88Schema.validate(mig), [], `Shipped song ${file} migrates & validates cleanly`);
    m.load(JSON.stringify(mig));
    if (C.when('stand.all', {})) exec('stand.all', {});
    assertValidSong(`Shipped song ${file} with Room open`);
    const sess = A.sessionState(M.song);
    assert.ok(sess && sess.sections.length >= 1, `${file}: Session Sheet renders`);
    const seqs = A.roomSequencers(M.song);
    assert.ok(Array.isArray(seqs), `${file}: roomSequencers succeeds`);
    assert.ok(K.of(M.song.tracks[0]), `${file}: Canvas reads song`);
  }

  // ---- 5b. 24-track song ----
  reset(true); // starts with 2 tracks (drums + pitched)
  const t0 = Date.now();
  const programs = [0, 4, 12, 16, 24, 32, 40, 42, 46, 56, 57, 60, 65, 71, 73, 104, 108, 114, 1, 7, 19, 25];
  while (M.song.tracks.length < 24) {
    const idx = M.song.tracks.length;
    exec('track.add', { name: `Track ${idx + 1}`, mode: 0 });
    const prog = programs[(idx - 2) % programs.length];
    Doc.dispatch([W.S88Ops.set(['tracks', idx, 'patch', 'name'], W.S88GmTable?.name?.(prog) || `GM ${prog}`)], { label: 'name' });
  }
  assert.equal(M.song.tracks.length, 24, '24 tracks created');
  // Zero Room cost before opening Room
  assert.equal(M.song.tracks.some(tr => tr.host?.id === 'tabletop'), false, 'Room costs nothing before opened');
  const openStart = Date.now();
  exec('stand.all', {});
  const openMs = Date.now() - openStart;
  assert.ok(openMs < 1500, `24-track Room open should not stall (took ${openMs}ms)`);
  const tbl24 = T.stands.read(M.song);
  assert.ok(tbl24, '24-track song opened Room');
  assert.ok(tbl24.things.length <= T.MOST, `Room things (${tbl24.things.length}) <= MOST (${T.MOST})`);
  const seated24 = playableTracks(M.song).filter(({ i }) => T.stands.slotAt(M.song, i) >= 0);
  assert.equal(seated24.length, 24, 'All 24 tracks seated in the Room');
  assert.equal(A.sessionState(M.song).players.length, 24, 'Session Sheet lists all 24 players');
  assertValidSong('24-track song');
  assert.ok(Date.now() - t0 < 5000, '24-track setup + open fast overall');

  // ---- 5c. Empty minimal song (1 empty track, 0 notes) ----
  reset(true);
  exec('track.remove', { t: 1 });
  assert.equal(M.song.tracks.length, 1);
  assert.equal(M.song.tracks[0].patterns[0].notes.length, 0);
  assert.equal(M.song.tracks.some(tr => tr.host?.id === 'tabletop'), false, 'Room costs nothing when never opened');
  assert.ok(K.of(M.song.tracks[0]), 'Canvas handles empty song');
  assert.equal(A.roomSequencers(M.song).length, 0, 'Sequencers list empty on empty song');
  assert.equal(A.sessionState(M.song).sections.length, 1, 'Session Sheet works before Room opened');
  exec('stand.all', {});
  assert.equal(A.sessionState(M.song).players.length, 1, 'Empty song seats its 1 track cleanly');
  exec('builder.open', { id: 'first' });
  assertValidSong('Empty minimal song');
});

test('Pass 2: Bidirectional instrument/knob swaps, dangling seq cleanup, slice save->reload->unslice, and full song library', () => {
  // ---- 2a. In-place instrument swap & bidirectional Room<->Arrange knob sync ----
  reset(true);
  exec('stand.put', { t: 1, kind: 'piano' });
  const sl = T.stands.slotAt(M.song, 1);
  assert.ok(sl >= 0, 'track 1 standing at piano');
  const origPos = { x: T.at(T.stands.read(M.song), sl).x, y: T.at(T.stands.read(M.song), sl).y };
  // Turn piano LID dial -> reflected in Room state
  exec('room.set', { slot: sl, key: 'LID', value: 25 });
  assert.equal(T.at(T.stands.read(M.song), sl).set.LID, 25);
  // Swap track 1 in Arrange to Trumpet physical model (BRASS:0) -> updates Room body IN PLACE
  const trumpetPatch = M.patch({ name: 'Trumpet', ops: [M.op({ type: 'BRASS', wave: 0, level: 100 })] });
  Doc.dispatch([W.S88Ops.set(['tracks', 1, 'patch'], trumpetPatch)], { label: 'Trumpet' });
  const afterBrass = T.at(T.stands.read(M.song), sl);
  assert.equal(afterBrass.kind, 'trumpet', 'Room body swapped in place to trumpet');
  assert.equal(afterBrass.x, origPos.x, 'Room body kept exact x position');
  assert.equal(afterBrass.y, origPos.y, 'Room body kept exact y position');
  // Swap track 1 in Arrange to custom synth (OSC:0) -> swaps in place to speaker + stands
  const synthPatch = M.patch({ name: 'Saw Lead', ops: [M.op({ type: 'OSC', wave: 0, level: 100 })] });
  Doc.dispatch([W.S88Ops.set(['tracks', 1, 'patch'], synthPatch)], { label: 'Saw Lead' });
  const afterSynth = T.at(T.stands.read(M.song), sl);
  assert.equal(afterSynth.kind, 'speaker', 'Room body swapped in place to speaker');
  assert.equal(M.song.tracks[1].stands, sl, 'Track switched to stands=slot');
  assert.equal(M.song.tracks[1].host, undefined, 'A speaker has no stand host');
  // Arrange level (0..100) -> Room speaker LEVEL dial (0..50 unity)
  exec('track.level', { t: 1, value: 72 });
  assert.equal(T.at(T.stands.read(M.song), sl).set.LEVEL, 36, 'Arrange level moves Room speaker LEVEL');
  // Room speaker LEVEL dial (including >50 boost!) -> Arrange track level stays schema-valid (0..100)
  exec('room.set', { slot: sl, key: 'LEVEL', value: 40 });
  assert.equal(M.song.tracks[1].level, 80, 'Room speaker LEVEL moves Arrange track level');
  exec('room.set', { slot: sl, key: 'LEVEL', value: 85 });
  assert.equal(M.song.tracks[1].level, 100, 'Room speaker LEVEL boost clamps Arrange track level at schema max 100');
  assertValidSong('Pass 2a: bidirectional instrument & knob sync');

  // ---- 2b. room.take on Machine Builder speaker & track.remove with plugged stepseq ----
  reset(true);
  exec('stand.all', {});
  exec('builder.open', { id: 'pegwheel' });
  exec('builder.toRoom', {});
  const bt = M.song.tracks.findIndex(tr => tr.host?.id === 'builder');
  assert.ok(bt >= 0);
  const bSlot = M.song.tracks[bt].stands;
  assert.ok(bSlot >= 0);
  exec('room.take', { slot: bSlot });
  assert.equal(M.song.tracks.some(tr => tr.host?.id === 'builder'), false, 'room.take removes bound Machine Builder track');
  assertValidSong('Pass 2b-i: room.take on builder speaker');

  // Plug stepseq into a fresh melodic track, then remove that track from Arrange
  exec('track.add', { name: 'SeqTarget', mode: 0 });
  const stT = M.song.tracks.length - 1;
  exec('seq.add', { kind: 'stepseq', track: stT });
  exec('track.remove', { t: stT });
  assertValidSong('Pass 2b-ii: track.remove with plugged stepseq');

  // ---- 2c. chalk.slice -> save -> migrate -> reload -> chalk.unslice & chalk.noteRemove ----
  reset(true);
  exec('track.lock', { t: 1, to: 'key', pull: 100, grid: 2, time: 0 });
  exec('chalk.set', { t: 1, how: 'slide' });
  exec('chalk.draw', { t: 1, strokes: [slope(0, 6000, 12, 7200)] });
  exec('chalk.slice', { t: 1, list: [0], grid: 2, triplets: false, to: 'key' });
  const savedSlice = JSON.stringify(M.song);
  const reloadedSlice = W.S88Schema.readSong(JSON.parse(savedSlice));
  assert.deepEqual(W.S88Schema.validate(reloadedSlice), []);
  m.load(JSON.stringify(reloadedSlice));
  const savedSid = K.of(M.song.tracks[1]).lines[0]?.id;
  assert.ok(savedSid > 0, 'Slice line history survived save/reload');
  // Test chalk.noteRemove on a sliced note
  const beforeRm = clipNotes(1).length;
  const firstSliced = clipNotes(1)[0];
  exec('chalk.noteRemove', { t: 1, at: firstSliced.at, n: firstSliced.n });
  assert.ok(clipNotes(1).length < beforeRm, 'chalk.noteRemove deletes sliced note directly');
  Doc.undo();
  assert.equal(clipNotes(1).length, beforeRm, 'undo restores deleted sliced note');
  // Now unslice back to the original line after reload!
  exec('chalk.unslice', { t: 1, id: savedSid });
  assert.equal(K.of(M.song.tracks[1]).strokes.length, 1, 'chalk.unslice restores original line after save/reload');
  assertValidSong('Pass 2c: slice save/reload/unslice');

  // ---- 2d. SPL scripts.json & commands.json hygiene ----
  const scriptsJson = fs.readFileSync(path.join(ROOT, 'ui/spl/scripts.json'), 'utf8');
  const cmdsJson = fs.readFileSync(path.join(ROOT, 'ui/spl/commands.json'), 'utf8');
  assert.ok(!scriptsJson.includes('fourth-hand.spl') && !scriptsJson.includes('examples/fourth.spl'),
    'scripts.json has no dead fourth.spl or fourth-hand.spl references');
  assert.ok(scriptsJson.includes('machine-builder.spl'), 'scripts.json indexes machine-builder.spl');
  assert.ok(!/"fourth\./.test(cmdsJson), 'commands.json has zero fourth.* commands');
  for (const id of ['builder.toRoom', 'session.switch', 'chalk.slice', 'seq.togglePin']) {
    assert.ok(cmdsJson.includes(`"${id}"`), `commands.json indexes ${id}`);
  }

  // ---- 2e. Every single shipped song in ui/songs/ ----
  const allSongs = fs.readdirSync(path.join(ROOT, 'ui/songs')).filter(f => f.endsWith('.json') && f !== 'index.json');
  assert.ok(allSongs.length >= 10, `Expected full song library, found ${allSongs.length}`);
  for (const file of allSongs) {
    const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'ui/songs', file), 'utf8'));
    const mig = W.S88Schema.readSong(raw);
    const errs = W.S88Schema.validate(mig);
    assert.deepEqual(errs, [], `Library song ${file}: schema errors ${JSON.stringify(errs)}`);
    m.load(JSON.stringify(mig));
    if (C.when('stand.all', {})) exec('stand.all', {});
    assertValidSong(`Library song ${file} with Room open`);
    assert.ok(A.sessionState(M.song).sections.length >= 1, `${file}: Session Sheet valid`);
    assert.ok(Array.isArray(A.roomSequencers(M.song)), `${file}: Sequencers valid`);
  }
});
