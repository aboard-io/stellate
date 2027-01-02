// STELLATE 88 — REPL Model Verification Suite (6 Pillars of a Great Live Music REPL)
// Run: node tests/repl-model.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url), H = require('./headless').boot();
await H.ready;
for (const f of ['repl-line', 'repl-engine']) require('../ui/' + f + '.js');
const { S88: M, S88Doc: Doc, S88App: A, S88Repl, S88State: { U } } = window;

// A small song: a kit, a bass and a kalimba, one pattern each
const small = M.initSong(), note = (n, l, v) => M.note({ s: 0, n, l, v });
Object.assign(small, { name: 'TESTSONG', bpm: 120, swing: 50, master: 85, key: 0, scale: 'MAJOR' });
small.tracks = [['KIT', 3, 80, 0, note(0, 1, 110)], ['BASS', 0, 78, 0, note(36, 4, 100)], ['KALIMBA', 0, 82, 10, note(60, 2, 100)]].map(([name, mode, level, pan, n], i) =>
  ({ ...M.newTrack(i, { name, mode, level, pan, patch: M.patch({}) }), patterns: [{ name: 'P1', len: 16, notes: [n], lanes: [], mangles: [] }] }));
small.scenes[0].pats = [0, 0, 0];
assert.notEqual(Doc.load(small), false);
U.track = 2; U.arrange.at = 0;
const heard = [], hear = A.hearPattern;
A.hearPattern = (t, p) => { heard.push({ t, n: p.notes.length }); return hear(t, p); };
const eng = S88Repl.create();

async function exec(line) {
  const log = [];
  const res = await eng.run(line, (k, txt) => log.push({ k, txt: String(txt) }));
  return { res, log, out: log.filter(x => x.k === 'out').map(x => x.txt), err: log.filter(x => x.k === 'err').map(x => x.txt) };
}

let passed = 0;
async function test(name, fn) {
  await fn();
  console.log('ok  ', name);
  passed++;
}

// Pillar 1 & 2: Direct session adjustments + structured adjust descriptors
await test('bpm / swing / master / bars return adjust contexts & mutate song', async () => {
  const r1 = await exec('bpm 134');
  assert.equal(M.song.bpm, 134);
  assert.equal(r1.res.adjust?.kind, 'tempo');
  assert.equal(r1.err.length, 0);

  const r2 = await exec('swing 62');
  assert.equal(M.song.swing, 62);
  assert.equal(r2.res.adjust?.kind, 'tempo');

  const r3 = await exec('master 72');
  assert.equal(M.song.master, 72);
  assert.equal(r3.res.adjust?.kind, 'master');

  const r3b = await exec('main 64');
  assert.equal(M.song.master, 64);
  assert.equal(r3b.res.adjust?.kind, 'master');

  const r4 = await exec('bars 8');
  assert.equal(M.song.sections[0].bars, 8);
  assert.equal(r4.res.adjust?.kind, 'tempo');
});

await test('track / vol / pan / mute / solo / key / scale / chord', async () => {
  const rt = await exec('track kalimba');
  assert.equal(U.track, 2);
  assert.equal(rt.res.adjust?.kind, 'track');

  await exec('vol 68');
  assert.equal(M.song.tracks[2].level, 68);
  await exec('pan -20');
  assert.equal(M.song.tracks[2].pan, -20);
  await exec('mute');
  assert.equal(M.song.tracks[2].mute, 1);
  await exec('mute');
  assert.equal(M.song.tracks[2].mute, 0);
  await exec('solo');
  assert.equal(M.song.tracks[2].solo, 1);

  const rk = await exec('key D DORIAN');
  assert.equal(M.song.key, 2);
  assert.equal(M.song.scale, 'DORIAN');
  assert.equal(rk.res.adjust?.kind, 'harmony');

  const rc = await exec('chord Dm G C Am');
  assert.equal(M.song.progs[0].chords.length, 4);
  assert.equal(rc.res.adjust?.kind, 'harmony');
});

// Pillar 3: Compositional generation & sculpting
await test('phrase write, euclid, transforms, and show prefill', async () => {
  const re = await exec('euclid 5 16');
  assert.equal(M.song.tracks[2].patterns[0].notes.length, 5);
  assert.equal(re.res.adjust?.kind, 'phrase');
  assert.ok(re.out[0].includes('X'));
  assert.ok(heard.length > 0);

  const rw = await exec('= c4 e g b');
  assert.equal(M.song.tracks[2].patterns[0].notes.length, 4);
  assert.equal(rw.res.adjust?.kind, 'phrase');

  const basePitches = M.song.tracks[2].patterns[0].notes.map(n => n.n);
  await exec('up 2');
  assert.deepEqual(M.song.tracks[2].patterns[0].notes.map(n => n.n), basePitches.map(p => p + 2));
  await exec('down 2');
  assert.deepEqual(M.song.tracks[2].patterns[0].notes.map(n => n.n), basePitches);

  await exec('rev');
  assert.equal(M.song.tracks[2].patterns[0].notes.length, 4);
  await exec('inv');
  assert.equal(M.song.tracks[2].patterns[0].notes.length, 4);
  await exec('harm 2');
  assert.ok(M.song.tracks[2].patterns[0].notes.length > 4);

  const rs = await exec('show');
  assert.ok(rs.res.prefill && rs.res.prefill.startsWith('= '));
  assert.equal(rs.res.adjust?.kind, 'phrase');
});

// Pillar 3b: Semicolon chaining
await test('semicolon command chaining executes sequentially', async () => {
  const r = await exec('track bass ; bpm 126 ; vol 84');
  assert.equal(r.err.length, 0);
  assert.equal(U.track, 1);
  assert.equal(M.song.bpm, 126);
  assert.equal(M.song.tracks[1].level, 84);
  assert.equal(r.res.adjust?.kind, 'track');
});

// Pillar 3c: Bare SPL expressions & persistent session
await test('bare SPL expressions evaluate without say + persistent vars/defs', async () => {
  const r1 = await exec('1 + 2 * 3');
  assert.equal(r1.err.length, 0);
  assert.ok(r1.out.some(x => x.trim() === '7'), 'Expected 7 in ' + JSON.stringify(r1.out));

  await exec('let base = 60');
  const r2 = await exec('base + 7');
  assert.ok(r2.out.some(x => x.trim() === '67'), 'Expected 67 in ' + JSON.stringify(r2.out));

  await exec('def twice(n)\n  return n * 2\nend');
  const r3 = await exec('twice(21)');
  assert.ok(r3.out.some(x => x.trim() === '42'), 'Expected 42 in ' + JSON.stringify(r3.out));
});

// Pillar 4 & 5: History, undo, fuzzy typo recovery & contextual suggest()
await test('history recall, undo, fuzzy command recovery & suggest()', async () => {
  const rTypo = await exec('bmm 120');
  assert.ok(rTypo.err.length > 0 && rTypo.err[0].includes('bpm'), 'Expected bpm hint, got: ' + JSON.stringify(rTypo.err));

  const rTypo2 = await exec('trck 1');
  assert.ok(rTypo2.err.length > 0 && rTypo2.err[0].includes('track'), 'Expected track hint, got: ' + JSON.stringify(rTypo2.err));

  const up = eng.histUp();
  assert.equal(up, 'trck 1');

  const sug = eng.suggest('eu');
  assert.ok(Array.isArray(sug.items) && sug.items.some(i => String(i.label || '').startsWith('euclid')));

  const bpmBefore = M.song.bpm;
  await exec('bpm 144');
  assert.equal(M.song.bpm, 144);
  await exec('undo');
  assert.equal(M.song.bpm, bpmBefore);

  const wiped = await exec('clear');
  assert.equal(wiped.res.clear, true);
});

await test('tuning command switches alternate tunings & suggest() lists them', async () => {
  const rJust = await exec('tuning just');
  assert.equal(rJust.err.length, 0);
  assert.equal(M.song.tuning?.name, 'JUST');
  assert.equal(rJust.res.adjust?.kind, 'harmony');

  const rPelog = await exec('tuning pelog');
  assert.equal(M.song.tuning?.name, 'PELOG');
  assert.equal(M.song.tuning?.scale.length, 7);

  const offers = (line, name) => eng.suggest(line).items.some(i => i.label === name);
  assert.ok(offers('tuning ', 'JUST') && offers('tuning pel', 'PELOG'));

  await exec('tuning equal');
  assert.equal(M.song.tuning, null);
});

console.log('\nPASS: ' + passed + ' REPL model test groups');
process.exit(0);
