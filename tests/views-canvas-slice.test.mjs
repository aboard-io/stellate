// Stage (c): Canvas whole-song sync, direct pattern-note editing, and Slice (straight + triplets + unslice)
import test from 'node:test';
import assert from 'node:assert/strict';
import { room } from './room/machine.mjs';

const m = await room();
const { M, C, A, Doc, T, w } = m;
const O = w.S88Ops;
const K = w.S88Chalk;
const Cells = w.S88Cells;
const Schema = w.S88Schema;

/** @param {number} x0 @param {number} y0 @param {number} x1 @param {number} y1 */
const slope = (x0, y0, x1, y1, p = 96, k = 0) =>
  K.stroke(k, Array.from({ length: 32 }, (_, i) => [x0 + (x1 - x0) * i / 31, y0 + (y1 - y0) * i / 31, p]));

const clipNotes = t =>
  Cells.clips(M.song, t).flatMap(c => Cells.notes(M.song, t, c)).map(h => ({
    at: h.at + (h.note.o || 0) / 100,
    n: h.note.n,
    l: h.note.l,
    ink: h.note.ink,
  }));

test('canvas drawing syncs immediately to Arrange clips and Room in one undo', async () => {
  m.load(m.blank);
  await m.did('stand.all');
  const t = 1; // pitched track standing in Room
  assert(A.standOf(t), 'track stands in Room');
  const before = m.song();

  const r = await m.did('chalk.draw', { t, strokes: [slope(0, 6000, 8, 6700)] });
  assert(r.ok, r.why);
  assert.equal(r.steps, 1);
  assert(K.saved(M.song, t), 'immediately synced to song grid');
  const notes = clipNotes(t);
  assert(notes.some(q => q.ink === 1), 'Arrange clip immediately contains the drawn note');
  // Room engine sees the exact same track patterns via Hosts.expand
  const expanded = w.S88Hosts.expand(M.song, false);
  assert(expanded.tracks[t].patterns.some(p => p.notes.some(q => q.ink === 1)), 'Room immediately receives the drawn note');
  assert.deepEqual(Schema.validate(M.song), []);

  Doc.undo();
  assert.equal(m.song(), before, 'one undo reverts Canvas, Arrange, and Room together');
});

test('canvas can grab, move, and erase existing Arrange/Room pattern notes directly', async () => {
  m.load(m.blank);
  const t = 1;
  await m.did('track.select', { t });
  await m.did('note.add', { notes: [{ s: 0, n: 60, l: 4, v: 100 }] });
  const beforeMove = m.song();

  // Move the Arrange note directly from Canvas
  const rMove = await m.did('chalk.noteMove', { t, at: 0, n: 60, by: 4, up: 4 });
  assert(rMove.ok, rMove.why);
  const after = clipNotes(t);
  assert(after.some(q => Math.round(q.at) === 4 && q.n === 64), 'Arrange note moved to step 4, E4 (64)');
  assert(!after.some(q => Math.round(q.at) === 0 && q.n === 60));

  Doc.undo();
  assert.equal(m.song(), beforeMove, 'noteMove is one undo');
  Doc.redo();

  // Erase the Arrange note using Canvas Rubber
  const rRub = await m.did('chalk.rub', { t, path: [[4.5, 6400]], wide: 1, high: 120, whole:true });
  assert(rRub.ok, rRub.why);
  assert.equal(clipNotes(t).filter(q => q.n === 64 && q.at===4).length, 0, 'rubber erased pattern note directly');
  Doc.undo();
  assert(clipNotes(t).some(q => q.n === 64), 'undo restored erased pattern note');
});

test('chalk.slice cuts a line into grid notes by key and scale, supports triplets, cross-cut, undo, and return to line', async () => {
  m.load(m.blank);
  const t = 1;
  // Set C major (key 0, scale MAJOR)
  Doc.dispatch([O.set(['key'], 0), O.set(['scale'], 'MAJOR')], { label: 'C major' });
  await m.did('track.lock', { t, to: 'key', pull: 100, grid: 2, time: 0 });
  await m.did('chalk.set', { t, how: 'slide' });

  await m.did('chalk.layer',{t,mono:false});
  // Draw two lines: line 0 rises C4 -> C5 over 1 bar (0..16), line 1 sits high at 8400 (0..8)
  const line0 = slope(0, 6000, 16, 7200);
  const line1 = slope(0, 8400, 8, 8400);
  await m.did('chalk.draw', { t, strokes: [line0, line1] });
  assert.equal(K.of(M.song.tracks[t]).strokes.length, 2);

  const beforeSlice = m.song();
  // Cross-cut gesture slices ONLY line 0 (crossing at x=8, y from 5800 to 7400), leaving line 1 untouched
  const rSlice = await m.did('chalk.slice', { t, cut: [[8, 5800], [8, 7400]], grid: 2 });
  assert(rSlice.ok, rSlice.why);
  assert.equal(rSlice.steps, 1);

  const stAfter = K.of(M.song.tracks[t]);
  // 16 sixteenths / grid 2 = 8 sliced notes + 1 untouched line1 = 9 strokes
  assert.equal(stAfter.strokes.length, 9, `expected 8 sliced notes + 1 untouched line, got ${stAfter.strokes.length}`);
  const sliced = stAfter.strokes.filter(q => q.sid);
  assert.equal(sliced.length, 8);
  assert.equal(stAfter.lines.length, 1, 'original line preserved for unslice');

  // Verify every sliced note pitch belongs to C major scale (0,2,4,5,7,9,11)
  const cMajor = new Set([0, 2, 4, 5, 7, 9, 11]);
  const arrNotes = clipNotes(t).filter(q => sliced.some((/** @type {{ id: number }} */ piece)=>piece.id===q.ink));
  assert(arrNotes.length >= 8, 'sliced notes synced straight to Arrange');
  for (const q of sliced) {
    const midi = Math.round(q.m[1] / 100);
    assert(cMajor.has(midi % 12), `sliced pitch ${midi} must be in C major`);
  }
  assert.deepEqual(Schema.validate(M.song), []);

  // Undo restores exact pre-slice state in one step
  Doc.undo();
  assert.equal(m.song(), beforeSlice, 'slice is one undo step');
  Doc.redo();

  // Make an unrelated edit, then return to line via chalk.unslice without undoing the other edit!
  await m.did('track.rename', { t, value: 'MELODY' });
  const rUnslice = await m.did('chalk.unslice', { t });
  assert(rUnslice.ok, rUnslice.why);
  assert.equal(M.song.tracks[t].name, 'MELODY', 'unrelated edit preserved');
  assert.equal(K.of(M.song.tracks[t]).strokes.length, 2, 'returned to original 2 lines');
  assert.equal(K.of(M.song.tracks[t]).lines.length, 0);
  assert.deepEqual(Schema.validate(M.song), []);

  // Triplet slicing: 1 bar (16 sixteenths) sliced on 1/8 triplets (4/3 sixteenths) -> 12 triplet notes!
  const restored = K.of(M.song.tracks[t]).strokes.findIndex((/** @type {{ m: number[] }} */ q)=>q.m.at(-3)===16*K.FINE);
  assert(restored>=0);
  const rTrip = await m.did('chalk.slice', { t, list: [restored], triplets: true });
  assert(rTrip.ok, rTrip.why);
  const tripNotes = K.of(M.song.tracks[t]).strokes.filter(q => q.sid);
  assert.equal(tripNotes.length, 12, '1 bar on 1/8 triplets yields 12 notes');
  assert.deepEqual(Schema.validate(M.song), []);
});
