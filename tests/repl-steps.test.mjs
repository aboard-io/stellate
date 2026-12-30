// The quick command line's slide, accent, cutoff, sub, drums, mangle, tracks and sections, on the real document (schema, edits, store).
// Run: node tests/repl-steps.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
global.window = global;
global.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
for (const f of ['model', 'os/core/defs', 'os/host/host', 'os/music/theory', 'os/music/chord-kinds', 'os/music/chord-line', 'os/music/phrase', 'os/doc/ops', 'os/doc/names', 'os/doc/fold', 'os/doc/schema', 'os/doc/edits', 'os/doc/store', 'os/core/spl']) require('../ui/' + f + '.js');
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
  // In the demo the drums enter after the opening section.
  sec = 0;
  while (sec < M.song.sections.length && E.sceneOf(M.song, sec).pats[track] < 0) ++sec;
  assert.ok(sec < M.song.sections.length);
  eng = S88Repl.create({
    song: () => M.song, activeTrack: () => track, setActiveTrack: t => { track = t; }, selectedSec: () => sec, setSelectedSec: k => { sec = k; },
    activePat: () => { const sc = E.sceneOf(M.song, sec); return sc && sc.pats[track] === -1 ? -1 : M.song.tracks[track].cur || 0; }, // (as the Studio: -1 where the track rests)
    setActivePat: (/** @type {number} */ p) => { if ((M.song.tracks[track].cur || 0) !== p) Doc.dispatch([O.set(['tracks', track, 'cur'], p)], 'CUR'); },
    isPlaying: () => false, togglePlay() {}, setTab() {}, clearLog() {}, presets: () => [], undo: () => Doc.undo(), redo: () => Doc.redo(),
    dispatch: (ops, label) => Doc.dispatch(ops, { label }), lastDocError: () => (Doc.errors || []).slice(-1)[0] || '',
  });
}
async function ok(line) { const r = await exec(line); assert.deepEqual(r.err, [], line); return r.out.join('\n'); }
async function no(line, re) { const before = JSON.stringify(M.song), r = await exec(line); assert.match(r.err.join('\n'), re, line); assert.equal(JSON.stringify(M.song), before, line + ' changed the song'); }
async function exec(line) { const out = [], err = []; await eng.run(line, (k, t) => (k === 'err' ? err : k === 'out' ? out : []).push(String(t))); return { out, err }; }
const on = f => pat().notes.filter(x => x[f]).map(x => x.s);
async function test(name, fn) { start(); await fn(); console.log('ok  ', name); }

await test('chord writes a line of chords, bars and all, and changes nothing when a word is no chord', async () => {
  const has = () => M.song.progs[0].chords.map(c => [c.root || c.deg, c.q, c.beats].join(' '));
  await ok('chord C | Am F | G7'); assert.deepEqual(has(), ['C MAJ 4', 'A MIN 2', 'F MAJ 2', 'G 7 4']);
  assert.match(await ok('chord'), /C \| Am F \| G7/); await ok('chord ii7 V7 I@2'); assert.deepEqual(has(), ['II M7 4', 'V 7 4', 'I MAJ 8']);
  await ok('chord C Hm G');
  assert.equal(has()[1], 'B MIN 4');
  await ok('undo');
  await no('chord C Xm G', /Xm is not a chord/); await ok('undo'); assert.deepEqual(has()[0], 'C MAJ 4');
});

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
await test('sub: a note decides whether another plays, and a group picks', async () => {
  await ok('= c4 e4 g4 b4'); await ok('len 16'); await ok('sub 0-15 c4-b4 = ~'); const n = k => pat().notes.find(x => x.n === k);
  await ok('sub 1 play c4 > e4'); assert.deepEqual(n(64).lines, [{ from: n(60).id, when: 'PLAYS', then: 'PLAY' }]);
  await ok('sub 1 stop !c4 > g4'); assert.deepEqual(n(67).lines, [{ from: n(60).id, when: 'RESTS', then: 'STOP' }]);
  assert.match(await ok('sub 1'), /play c4@0 > e4@\d+[^]*stop !c4@0 > g4@/i);
  await ok('sub 1 free e4 g4'); assert.ok(pat().notes.every(x => !x.lines));
  await ok('sub 1 turn b4 c4 e4 x2'); assert.deepEqual(pat().subs[0].vars[0].groups, [{ how: 'IN TURN', n: 2 }]); assert.deepEqual([n(71).place, n(60).place, n(64).place], [1, 2, 3]);
  assert.match(await ok('sub 1'), /turn b4@\d+ c4@0 e4@\d+ x2/i); await ok('sub 1 free c4'); assert.equal(n(60).group, undefined); assert.equal(n(71).group, 1);
  await no('sub 1 play c4 > d4', /No d4/); await no('sub 1 play c4', /Usage/); await no('sub 1 random', /Usage/); await no('sub 1 play fish > c4', /not a note/);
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
const undone = async (line, f) => { const before = JSON.stringify(pats(track)), n = Doc.history.length; await ok(line); assert.equal(Doc.history.length, n + 1, line + ': one undo step'); f(); await ok('undo'); assert.equal(JSON.stringify(pats(track)), before, line + ': undone'); };
await test('cloud: random notes in the key inside moving bounds, the same each time, and another draw', async () => {
  await ok('key D MINOR');
  const line = 'cloud c3-c4 c5-c6 hits 2 14 vel 30 120 hold 1 4 low bars 4';
  await ok(line);
  const a = JSON.stringify(pat().notes), ns = pat().notes, inKey = [2, 4, 5, 7, 9, 10, 0];
  assert.equal(pat().len, 64); assert.equal(ns.length, 32);
  assert.ok(ns.every(x => inKey.includes(x.n % 12)), 'in D minor');
  assert.ok(ns.every(x => x.n >= 48 + 24 * x.s / 63 - 1 && x.n <= 60 + 24 * x.s / 63 + 1), 'inside the bounds');
  assert.ok(ns.filter(x => x.s >= 32).length > 2 * ns.filter(x => x.s < 32).length, 'thicker'); assert.ok(ns[0].v < ns[ns.length - 1].v);
  await ok(line); assert.equal(JSON.stringify(pat().notes), a);
  assert.match(await ok('cloud again'), /seed 2/); const b = JSON.stringify(pat().notes); assert.notEqual(b, a);
  await ok(line + ' seed 2'); assert.equal(JSON.stringify(pat().notes), b);
  await undone('cloud again', () => {});
  await ok('unit 1/8'); await ok('cloud c4-c5 hits 4'); assert.ok(pat().notes.every(x => x.s % 2 === 0 && x.l <= 2)); await ok('unit off');
  await no('cloud fish', /Usage/); await no('cloud c3-c4 hits', /number after/); await no('cloud hits 40', /0 to 16/); await no('cloud bars 99', /1 to 16/); await no('cloud hits 0', /No hits/);
});
await test('cloud over measures stays in them and moves across the sections they cover; on drums it draws pads', async () => {
  await ok('= c2*16'); await ok('len 16'); await ok('in ' + (track + 1) + ' s 1 m 2'); await ok('cloud c5-c6 hits 4');
  assert.deepEqual(inSec(0).notes.filter(x => x.s < 16).map(x => x.n), Array(16).fill(36)); assert.equal(inSec(0).notes.filter(x => x.s >= 16 && x.s < 32).length, 4);
  await no('cloud bars 2', /measures/);
  await ok('out all'); await ok('section copy'); const bars = M.song.sections[0].bars;
  await ok('in ' + (track + 1)); await ok('in m ' + bars + '-' + (bars + 1)); await ok('cloud c3-c3 c5-c5 hits 16');
  const x = inSec(0).notes.filter(n => n.s >= (bars - 1) * 16), y = inSec(1).notes.filter(n => n.s < 16);
  assert.equal(x[0].n, 48); assert.equal(y[y.length - 1].n, 72); assert.ok(x[x.length - 1].n <= y[0].n);
  start(3); await ok('cloud snare-hat hits 8'); assert.ok(pat().notes.length && pat().notes.every(n => n.n >= 1 && n.n <= 3)); await no('cloud c3-c5', /pads/);
});
await test('sub life: a rule, a shape and settings; its type; a picture kept', async () => {
  await ok('key C MAJOR'); await ok('= c4 e g c5'); await ok('len 16'); const u = () => pat().subs[0];
  assert.match(await ok('sub 0-15 c4-c6 life conway glider'), /LIFE CONWAY \(B3\/S23\) · 5 cells drawn/); assert.equal(u().type, 'LIFE'); assert.equal(pat().notes.length, 0);
  await ok("sub 1 life brian's brain seed 7 every 2 most 2 end new wrap off"); assert.deepEqual({ ...u().life }, { rule: 'B2/S/C3', seed: 7, every: 2, most: 2, end: 'NEW', wrap: 0 });
  await ok('sub 1 life b36s23'); assert.equal(u().life.rule, 'B36/S23'); await no('sub 1 life soup', /No rule or shape/); await no('sub 1 add e5', /LIFE/); assert.match(await ok('sub 1'), /HIGHLIFE.*every 2/);
  await undone('sub 1 keep 2', () => { assert.equal(pat().subs, undefined); assert.ok(pat().notes.length > 0); });
  await ok('sub 1 type notes'); assert.equal(u().type, undefined); assert.deepEqual(pat().notes.map(x => x.n), [60, 64, 67, 72]); await no('sub 1 type soup', /NOTES, LINKS, LIFE/);
  await ok('sub 1 play c4 > e4'); assert.equal(u().type, 'LINKS');
});
await test('vel, pitch and hold fill in between the first note and the last', async () => {
  await ok('= c4 c c c c'); await ok('= c4*4'); await ok('len 16');
  const get = f => pat().notes.map(x => x[f]);
  await ok('vel 40 100'); assert.deepEqual(get('v'), [40, 60, 80, 100]);
  await ok('vel 40 100 slow'); assert.ok(get('v')[1] < 60 && get('v')[3] === 100); await ok('vel 40 100 fast'); assert.ok(get('v')[1] > 60 && get('v')[0] === 40);
  await ok('vel 90'); assert.deepEqual(get('v'), [90, 90, 90, 90]); assert.match(await ok('vel'), /90 90 90 90/);
  await ok('hold 1 4'); assert.deepEqual(get('l'), [1, 2, 3, 4]); await ok('hold 1/8'); assert.deepEqual(get('l'), [2, 2, 2, 2]);
  await ok('key C MAJOR'); await ok('pitch c4 c5'); assert.deepEqual(get('n'), [60, 64, 67, 72]);
  await ok('pitch c4 c5 chromatic'); assert.deepEqual(get('n'), [60, 64, 68, 72]);
  await undone('vel 10 20', () => assert.deepEqual(get('v'), [10, 13, 17, 20]));
  await no('vel 200', /Usage/); await no('vel loud', /Usage/); await no('pitch h4', /Usage/); await no('hold 0', /Usage/);
  assert.match(await ok('let vel = 3; vel = 4; say vel'), /4/); // (SPL's own names keep working)
  start(3); await ok('drums kick x...x...'); await ok('vel 40 100'); await no('pitch c3 c5', /pads/);
});
await test('cascade: a note sets off later ones by a rule, and always ends', async () => {
  await ok('key C MAJOR'); await ok('= c4@4 ~@12'); await ok('len 16');
  await undone('cascade 4 step 2 every 3 fade 20', () => assert.deepEqual(pat().notes.map(x => [x.s, x.n, x.v]), [[0, 60, 100], [3, 64, 80], [6, 67, 64], [9, 71, 51], [12, 74, 41]]));
  await undone('cascade 4 step 2 -1 every 4 2', () => assert.deepEqual(pat().notes.map(x => [x.s, x.n]), [[0, 60], [4, 64], [6, 62], [10, 65], [12, 64]]));
  await undone('cascade 2 up 12 every 4', () => assert.deepEqual(pat().notes.map(x => x.n), [60, 72, 84]));
  assert.match(await ok('cascade 32 every 4'), /3 notes added; 29 past the end/);
  await ok('= c4*16'); await ok('len 16'); await ok('cascade 1 on 0 8 step 1 every 1'); assert.deepEqual(pat().notes.filter(x => x.n === 62).map(x => x.s), [1, 9]);
  await ok('len 256'); for (let i = 0; i < 6; ++i) await exec('cascade 32 step 1 every 1 fade 0'); assert.ok(pat().notes.length <= 1024);
  await no('cascade', /Usage/); await no('cascade 99', /Usage/); await no('cascade 4 every 0', /every is/); await no('cascade 4 on 5 fade 5 step', /number after/);
  start(3); await ok('del'); await ok('drums snare x...............'); await no('cascade 3 step 1', /pads/); await ok('cascade 3 every 2'); assert.deepEqual(pat().notes.map(x => x.n), [1, 1, 1, 1]);
});
