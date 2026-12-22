// The quick command line's slide, accent, cutoff and sub, on the real document (schema, edits, store).
// Run: node tests/repl-steps.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
global.window = global;
global.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
for (const f of ['model', 'os/core/defs', 'os/host/host', 'os/music/theory', 'os/music/phrase', 'os/doc/ops', 'os/doc/names', 'os/doc/fold', 'os/doc/schema', 'os/doc/edits', 'os/doc/store', 'os/core/spl']) require('../ui/' + f + '.js');
require('../ui/stellate.js');
require('../ui/repl-engine.js');
const { S88: M, S88Doc: Doc, S88Ops: O, S88Edits: E, S88Repl } = window;

let track = 0, sec = 0, eng;
const pats = ti => M.song.tracks[ti].patterns;
const pat = () => pats(track)[M.song.tracks[track].cur || 0];
const inSec = k => pats(track)[E.sceneOf(M.song, k).pats[track]];
function start(mode = 1) {
  const s = mode === 3 ? M.newSong() : M.initSong();
  assert.notEqual(Doc.load(JSON.parse(JSON.stringify(s))), false);
  track = M.song.tracks.findIndex(t => t.mode === mode);
  if (track < 0) { track = M.song.tracks.findIndex(t => t.mode !== 3); Doc.dispatch([O.set(['tracks', track, 'mode'], mode)], 'MODE'); }
  sec = 0;
  eng = S88Repl.create({
    song: () => M.song, activeTrack: () => track, setActiveTrack: t => { track = t; }, selectedSec: () => sec, setSelectedSec: k => { sec = k; },
    activePat: () => M.song.tracks[track].cur || 0, setActivePat: p => { if ((M.song.tracks[track].cur || 0) !== p) Doc.dispatch([O.set(['tracks', track, 'cur'], p)], 'CUR'); },
    isPlaying: () => false, togglePlay() {}, setTab() {}, clearLog() {}, presets: () => [], undo: () => Doc.undo(), redo: () => Doc.redo(),
    dispatch: (ops, label) => Doc.dispatch(ops, { label }), lastDocError: () => (Doc.errors || []).slice(-1)[0] || '',
  });
}
async function ok(line) { const r = await exec(line); assert.deepEqual(r.err, [], line); return r.out.join('\n'); }
async function no(line, re) { const before = JSON.stringify(M.song), r = await exec(line); assert.match(r.err.join('\n'), re, line); assert.equal(JSON.stringify(M.song), before, line + ' changed the song'); }
async function exec(line) { const out = [], err = []; await eng.run(line, (k, t) => (k === 'err' ? err : k === 'out' ? out : []).push(String(t))); return { out, err }; }
const on = f => pat().notes.filter(x => x[f]).map(x => x.s);
async function test(name, fn) { start(); await fn(); console.log('ok  ', name); }

await test('slide and accent mark the notes on steps, and off clears them', async () => {
  await ok('= c2*16'); await ok('len 16');
  await ok('slide 3 7,10-11'); await ok('accent 0 6 12');
  assert.deepEqual(on('g'), [3, 7, 10, 11]); assert.deepEqual(on('a'), [0, 6, 12]);
  assert.match(await ok('slide'), /3 7 10 11/);
  await ok('slide off 7'); assert.deepEqual(on('g'), [3, 10, 11]);
  await ok('up 2'); assert.deepEqual(on('g'), [3, 10, 11]);
  await ok('slide off'); assert.deepEqual(on('g'), []); assert.deepEqual(on('a'), [0, 6, 12]);
  await no('slide fish', /Usage/);
});
await test('cutoff holds, sweeps, passes through points and goes', async () => {
  await ok('= c2*16'); await ok('len 16');
  await ok('cutoff 20 110');
  const v = () => pat().lanes.find(l => l.dst === 'CUTOFF')?.vals;
  assert.equal(v().length, 16); assert.equal(v()[0], 20); assert.equal(v()[15], 110); assert.ok(v().every((x, i, a) => !i || x > a[i - 1]));
  await ok('cutoff 64'); assert.ok(v().every(x => x === 64)); assert.equal(pat().lanes.length, 1);
  await no('cutoff 200', /Usage/);
  await ok('cutoff off'); assert.equal(v(), undefined);
});
await test('cutoff over measures writes a short pattern out to reach them', async () => {
  await ok('= c2*16'); await ok('len 16');
  await ok('in ' + (track + 1) + ' s 1 m 1-2'); await ok('cutoff 0 127');
  const p = inSec(0), l = p.lanes.find(x => x.dst === 'CUTOFF');
  assert.equal(p.len, 32); assert.equal(p.notes.length, 32); assert.equal(l.vals[0], 0); assert.equal(l.vals[31], 127);
});
await test('a section edit leaves a pattern shared with another section alone', async () => {
  await ok('= c2*16'); await ok('len 16');
  if (M.song.sections.length < 2) Doc.dispatch([O.insert(['sections'], 1, JSON.parse(JSON.stringify(M.song.sections[0])))], 'SECTION');
  await ok('in ' + (track + 1) + ' s 2'); await ok('cutoff 30 90'); await ok('sub 12-15 = ~');
  assert.equal(inSec(1).lanes.length, 1); assert.equal(inSec(1).subs.length, 1);
  assert.equal((inSec(0).lanes || []).length, 0); assert.equal(inSec(0).subs, undefined);
});
await test('sub: a phrase fills the steps; variants are added, shown, repeated, deleted, kept', async () => {
  await ok('= c2*16'); await ok('len 16');
  await ok('sub 12-15 = c3 d3 e3 g3 / ~');
  const u = () => pat().subs[0];
  assert.deepEqual([u().s, u().len, u().vars.length], [12, 4, 3]);
  assert.deepEqual(E.variantNotes(pat(), 0, 1).map(x => [x.s, x.n, x.l]), [[12, 48, 1], [13, 50, 1], [14, 52, 1], [15, 55, 1]]);
  assert.equal(E.variantNotes(pat(), 0, 2).length, 0);
  await ok('sub 1 b'); assert.deepEqual(pat().notes.filter(x => x.s >= 12).map(x => x.n), [48, 50, 52, 55]);
  await ok('sub 1 a'); assert.equal(pat().notes.length, 16); assert.ok(pat().notes.every(x => x.n === 36));
  await ok('sub 1 add g3'); assert.equal(u().vars.length, 4);
  await ok('sub 1 rep b 3'); assert.equal(u().vars[1].rep, 3);
  await ok('sub 1 dup'); assert.equal(u().vars.length, 5);
  await ok('sub 1 del c'); assert.equal(u().vars.length, 4);
  assert.match(await ok('sub'), /SUB 1: steps 12-15/);
  await no('sub 14-15 = c3', /another SUB/); await no('sub 1 z', /Usage/); await no('sub 20-24 = c3', /0 to 15/);
  await no('sub 0-3 c2-c3 = c6', /outside the rows/); await no('sub 0-3 = c3 (', /Could not read/); await no('sub 4 b', /No SUB 4/);
  await ok('sub 1 keep'); assert.equal(pat().subs, undefined);
});
await test('undo takes back one line; drums take subs and accents, not slides', async () => {
  await ok('= c2*16'); await ok('len 16'); await ok('sub 0-3 = c3'); await ok('undo'); assert.equal(pat().subs, undefined);
  start(3);
  await ok('= [c-1*4, ~ d-1 ~ d-1]'); await ok('len 16'); await ok('accent 0 8'); await no('slide 0', /do not slide/);
  await ok('sub 12-15 = d-1*4'); assert.deepEqual([pat().subs[0].lo, pat().subs[0].hi], [0, 7]);
  assert.deepEqual(E.variantNotes(pat(), 0, 1).map(x => [x.s, x.n]), [[12, 2], [13, 2], [14, 2], [15, 2]]);
});
