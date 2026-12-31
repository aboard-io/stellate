// STELLATE 88 — REPL Model Verification Suite (6 Pillars of a Great Live Music REPL)
// Run: node tests/repl-model.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import S88L10n from '../ui/lib/l10n/index.js';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function loadScript(ctx, rel) {
  const src = fs.readFileSync(path.join(root, rel), 'utf8');
  vm.runInContext(src, ctx, { filename: rel });
}

// Create browser-like global sandbox
const storage = new Map();
const sandbox = {
  S88L10n,
  console,
  Math,
  Number,
  String,
  Boolean,
  Array,
  Object,
  Map,
  Set,
  RegExp,
  JSON,
  Date,
  Promise,
  Error,
  localStorage: {
    getItem: k => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: k => storage.delete(k),
  },
  S88: {
    SCALE_NAMES: ['MAJOR', 'MINOR', 'DORIAN', 'PHRYGIAN', 'LYDIAN', 'MIXOLYDIAN', 'LOCRIAN', 'HARMONIC MINOR', 'MELODIC MINOR'],
  },
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
const ctx = vm.createContext(sandbox);

loadScript(ctx, 'ui/model.js');
loadScript(ctx, 'ui/os/core/defs.js');
loadScript(ctx, 'ui/os/core/spl.js');
loadScript(ctx, 'ui/os/music/theory.js');
loadScript(ctx, 'ui/os/music/tuning-line.js');
loadScript(ctx, 'ui/os/music/chord-kinds.js');
loadScript(ctx, 'ui/os/music/chord-line.js');
loadScript(ctx, 'ui/os/music/phrase.js');
loadScript(ctx, 'ui/os/doc/ops.js');
loadScript(ctx, 'ui/repl-engine.js');

// Minimal mutable song + host
let song = {
  name: 'TESTSONG',
  bpm: 120,
  swing: 50,
  master: 85,
  key: 0,
  scale: 'MAJOR',
  sections: [{ id: 's1', scene: 'sc1', bars: 4 }],
  scenes: [{ id: 'sc1', name: 'INTRO', prog: 'p1', bars: 4 }],
  progs: [{ id: 'p1', chords: [{ bar: 0, deg: 0, q: 'C', sym: 'C', label: 'C' }] }],
  tracks: [
    { name: 'KIT', mode: 3, level: 80, pan: 0, mute: false, solo: false, patterns: [{ name: 'P1', len: 16, notes: [{ s: 0, n: 36, l: 1, v: 110 }] }] },
    { name: 'BASS', mode: 0, level: 78, pan: 0, mute: false, solo: false, patterns: [{ name: 'P1', len: 16, notes: [{ s: 0, n: 36, l: 4, v: 100 }] }] },
    { name: 'KALIMBA', mode: 0, level: 82, pan: 10, mute: false, solo: false, patterns: [{ name: 'P1', len: 16, notes: [{ s: 0, n: 60, l: 2, v: 100 }] }] },
  ],
};

const undoStack = [];
let activeTrack = 2;
let selectedSec = 0;
let activePat = 0;
let playing = false;
let heard = [];
let cleared = false;

function applyOp(obj, op) {
  const pathArr = op.p || op.path || [];
  let cur = obj;
  for (let i = 0; i < pathArr.length - 1; i++) cur = cur[pathArr[i]];
  const last = pathArr[pathArr.length - 1];
  if (op.op === 'set' || op.t === 'set') cur[last] = JSON.parse(JSON.stringify(op.v ?? op.val));
}

const eng = sandbox.S88Repl.create({
  song: () => song,
  activeTrack: () => activeTrack,
  setActiveTrack: ti => { activeTrack = ti; },
  selectedSec: () => selectedSec,
  setSelectedSec: k => { selectedSec = k; },
  activePat: () => activePat,
  setActivePat: p => { activePat = p; },
  isPlaying: () => playing,
  togglePlay: () => { playing = !playing; },
  undo: () => { if (undoStack.length) song = undoStack.pop(); },
  redo: () => {},
  setTab: () => {},
  dispatch: ops => {
    undoStack.push(JSON.parse(JSON.stringify(song)));
    for (const op of ops) song = sandbox.S88Ops.apply(song, op);
  },
  clearLog: () => { cleared = true; },
  previewNote: () => {},
  hearNotes: (ti, notes) => { heard.push({ ti, n: notes.length }); },
  presets: () => [],
  tunings: () => [
    { name: 'EQUAL', group: 'EQUAL', tip: '12-TET', t: null },
    { name: 'JUST', group: 'HISTORICAL', tip: '5-limit just', t: { name: 'JUST', scale: [111.731, 203.91, 315.641, 386.314, 498.045, 590.224, 701.955, 813.686, 884.359, 1017.596, 1088.269, 1200], keyed: 1 } },
    { name: 'PELOG', group: 'GAMELAN', tip: 'Gamelan pelog', t: { name: 'PELOG', scale: [120, 270, 540, 670, 785, 950, 1200], map: [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6], size: 12, octave: 7, keyed: 1 } },
  ],
});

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
  assert.equal(song.bpm, 134);
  assert.equal(r1.res.adjust?.kind, 'tempo');
  assert.equal(r1.err.length, 0);

  const r2 = await exec('swing 62');
  assert.equal(song.swing, 62);
  assert.equal(r2.res.adjust?.kind, 'tempo');

  const r3 = await exec('master 72');
  assert.equal(song.master, 72);
  assert.equal(r3.res.adjust?.kind, 'master');

  const r3b = await exec('main 64');
  assert.equal(song.master, 64);
  assert.equal(r3b.res.adjust?.kind, 'master');

  const r4 = await exec('bars 8');
  assert.equal(song.sections[0].bars, 8);
  assert.equal(r4.res.adjust?.kind, 'tempo');
});

await test('track / vol / pan / mute / solo / key / scale / chord', async () => {
  const rt = await exec('track kalimba');
  assert.equal(activeTrack, 2);
  assert.equal(rt.res.adjust?.kind, 'track');

  await exec('vol 68');
  assert.equal(song.tracks[2].level, 68);
  await exec('pan -20');
  assert.equal(song.tracks[2].pan, -20);
  await exec('mute');
  assert.equal(song.tracks[2].mute, 1);
  await exec('mute');
  assert.equal(song.tracks[2].mute, 0);
  await exec('solo');
  assert.equal(song.tracks[2].solo, 1);

  const rk = await exec('key D DORIAN');
  assert.equal(song.key, 2);
  assert.equal(song.scale, 'DORIAN');
  assert.equal(rk.res.adjust?.kind, 'harmony');

  const rc = await exec('chord Dm G C Am');
  assert.equal(song.progs[0].chords.length, 4);
  assert.equal(rc.res.adjust?.kind, 'harmony');
});

// Pillar 3: Compositional generation & sculpting
await test('phrase write, euclid, transforms, and show prefill', async () => {
  const re = await exec('euclid 5 16');
  assert.equal(song.tracks[2].patterns[0].notes.length, 5);
  assert.equal(re.res.adjust?.kind, 'phrase');
  assert.ok(re.out[0].includes('X'));
  assert.ok(heard.length > 0);

  const rw = await exec('= c4 e g b');
  assert.equal(song.tracks[2].patterns[0].notes.length, 4);
  assert.equal(rw.res.adjust?.kind, 'phrase');

  const basePitches = song.tracks[2].patterns[0].notes.map(n => n.n);
  await exec('up 2');
  assert.deepEqual(song.tracks[2].patterns[0].notes.map(n => n.n), basePitches.map(p => p + 2));
  await exec('down 2');
  assert.deepEqual(song.tracks[2].patterns[0].notes.map(n => n.n), basePitches);

  await exec('rev');
  assert.equal(song.tracks[2].patterns[0].notes.length, 4);
  await exec('inv');
  assert.equal(song.tracks[2].patterns[0].notes.length, 4);
  await exec('harm 2');
  assert.ok(song.tracks[2].patterns[0].notes.length > 4);

  const rs = await exec('show');
  assert.ok(rs.res.prefill && rs.res.prefill.startsWith('= '));
  assert.equal(rs.res.adjust?.kind, 'phrase');
});

// Pillar 3b: Semicolon chaining
await test('semicolon command chaining executes sequentially', async () => {
  const r = await exec('track bass ; bpm 126 ; vol 84');
  assert.equal(r.err.length, 0);
  assert.equal(activeTrack, 1);
  assert.equal(song.bpm, 126);
  assert.equal(song.tracks[1].level, 84);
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

  const bpmBefore = song.bpm;
  await exec('bpm 144');
  assert.equal(song.bpm, 144);
  await exec('undo');
  assert.equal(song.bpm, bpmBefore);

  await exec('clear');
  assert.equal(cleared, true);
});

await test('tuning command switches alternate tunings & suggest() lists them', async () => {
  const rJust = await exec('tuning just');
  assert.equal(rJust.err.length, 0);
  assert.equal(song.tuning?.name, 'JUST');
  assert.equal(rJust.res.adjust?.kind, 'harmony');

  const rPelog = await exec('tuning pelog');
  assert.equal(song.tuning?.name, 'PELOG');
  assert.equal(song.tuning?.scale.length, 7);

  const sug = eng.suggest('tuning ');
  assert.ok(sug.items.some(i => i.label === 'JUST') && sug.items.some(i => i.label === 'PELOG'));

  await exec('tuning equal');
  assert.equal(song.tuning, null);
});

console.log('\nPASS: ' + passed + ' REPL model test groups');
