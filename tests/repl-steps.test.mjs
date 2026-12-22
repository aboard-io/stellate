// The quick command line's slide, accent, cutoff, sub, drums, mangle, tracks and sections, on the real document (schema, edits, store).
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
    activePat: () => { const sc = E.sceneOf(M.song, sec); return sc && sc.pats[track] === -1 ? -1 : M.song.tracks[track].cur || 0; }, // (as the Studio: -1 where the track rests) setActivePat: p => { if ((M.song.tracks[track].cur || 0) !== p) Doc.dispatch([O.set(['tracks', track, 'cur'], p)], 'CUR'); },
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
await test('drums: rows by name fill the pattern, and the pads not named stay', async () => {
  start(3);
  await ok('del'); await ok('len 16'); await ok('drums kick x... snare ....X...|....X... h x.x.');
  const at = n => pat().notes.filter(x => x.n === n).map(x => x.s);
  assert.deepEqual([at(0), at(1), at(3)], [[0, 4, 8, 12], [4, 12], [0, 2, 4, 6, 8, 10, 12, 14]]);
  assert.ok(pat().notes.filter(x => x.n === 1).every(x => x.v === 120));
  await ok('drums clap ............x...'); assert.deepEqual([at(2), at(0).length], [[12], 4]);
  assert.match(await ok('drums'), /kick {2}x\.\.\.x\.\.\.x\.\.\.x\.\.\./);
  await no('drums cowbell x...', /The pads/); await no('drums kick', /needs a row/); await no('drums kick x... k x.', /twice/);
  start(); await no('drums kick x...', /not a drum track/);
});
await test('mangle: added with settings by name, changed, bypassed, removed', async () => {
  await ok('= c2*4'); await ok('mangle acid seed 7 density 80 lock on'); await ok('mangle echo time 1/8 dot repeats=3');
  assert.deepEqual(pat().mangles.map(m => m.type), ['ACID', 'ECHO']);
  assert.deepEqual([pat().mangles[0].p.seed, pat().mangles[0].p.density, pat().mangles[0].p.lock, pat().mangles[1].p.time, pat().mangles[1].p.repeats], [7, 80, 1, 3, 3]);
  await ok('mangle 1 density 40'); assert.deepEqual([pat().mangles[0].p.density, pat().mangles[0].p.seed], [40, 7]);
  await ok('mangle 1 off'); assert.equal(pat().mangles[0].on, 0);
  await ok('mangle 1 del'); assert.deepEqual(pat().mangles.map(m => m.type), ['ECHO']);
  await no('mangle acid tempo 3', /Its settings/); await no('mangle acid density 400', /0 to 100/); await no('mangle strum', /kind of track/); await no('mangle 4 off', /No mangle 4/);
});
await test('tracks and sections: added, renamed, moved and removed', async () => {
  const n = M.song.tracks.length; await ok('track remove'); assert.equal(M.song.tracks.length, n - 1);
  await ok('track add mono acid'); assert.equal(track, n - 1); assert.deepEqual([M.song.tracks[track].name, M.song.tracks[track].mode], ['ACID', 1]);
  await ok('track rename squelch'); assert.equal(M.song.tracks[track].name, 'SQUELCH');
  await ok('poly'); assert.equal(M.song.tracks[track].mode, 0); await ok('mono');
  await no('section remove', /at least one section/);
  await ok('section add 8'); assert.deepEqual(M.song.sections.map(x => x.bars), [4, 8]); assert.equal(sec, 1);
  await ok('section copy'); await ok('section repeat'); assert.equal(M.song.sections.length, 4); assert.equal(M.song.sections[2].scene, M.song.sections[3].scene);
  await ok('section move 1'); assert.equal(sec, 0); await ok('section remove'); assert.equal(M.song.sections.length, 3);
  await no('section move 9', /1\.\.3/);
});
await test('a chord on a mono track says that one note is heard', async () => {
  assert.match(await ok('= [c4,eb4,g4]'), /MONO/); assert.equal(pat().notes.length, 3);
  assert.doesNotMatch(await ok('= c4 e g'), /MONO/);
  await ok('poly'); assert.doesNotMatch(await ok('= [c4,eb4,g4]'), /MONO/);
});
await test('unit gives written notes one length, gate how much of it sounds', async () => {
  const ls = () => pat().notes.map(x => [x.s, x.l]);
  await ok('unit 1/8'); await ok('= c4 e g'); assert.deepEqual(ls(), [[0, 2], [2, 2], [4, 2]]);
  await ok('= c4 d e f g a b c5 d5'); assert.deepEqual(ls().at(-1), [16, 2]); assert.equal(pat().len, 32);
  const before = JSON.stringify(ls()), shown = (await ok('show')).split('): ')[1]; await ok('= ' + shown); assert.equal(JSON.stringify(ls()), before);
  await ok('unit 1/16'); await ok('=c2 * 16'); assert.deepEqual(ls(), Array.from({ length: 16 }, (_, k) => [k, 1])); await ok('unit 1/8');
  await ok('gate 25'); await ok('= c4 e@2'); assert.deepEqual(ls(), [[0, 0.5], [2, 1]]);
  await ok('up 2'); assert.deepEqual(ls(), [[0, 0.5], [2, 1]]); await ok('show'); await ok('rows');
  await ok('gate 100'); await ok('unit off'); await ok('= c4 e'); assert.deepEqual(ls(), [[0, 8], [8, 8]]);
  await ok('in 1 s 1 m 1'); await ok('unit 1/4'); assert.match(await ok('= c4 d e f g'), /longer than these measures/);
  await no('unit 3', /Usage/); await no('gate 0', /Usage/); await no('= ' + 'c4 '.repeat(65), /256/);
});
await test('a track at rest in a section says so, and where it plays', async () => {
  await ok('section copy');
  const k = E.sceneIndex(M.song, M.song.sections[1].scene); Doc.dispatch([O.set(['scenes', k, 'pats', track], -1)], 'REST');
  await ok('out'); await ok('out'); sec = 1; await no('= c4 e', /rests in section 2\. To write it a part there: in s 2\. It plays in section 1/);
  await ok('in s 2'); await ok('= c4 e'); assert.equal(inSec(1).notes.length, 2);
});
