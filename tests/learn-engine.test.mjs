import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import S88L10n from '../ui/lib/l10n/index.js';

const rootDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function loadLearnEnv() {
  const ctx = {
    window: null,
    globalThis: null,
    S88L10n,
    console,
    Math,
    Object,
    Array,
    Number,
    String,
    Set,
    Map,
    JSON,
    RegExp,
    parseInt,
    localStorage: { getItem: () => null, setItem: () => {} },
    performance: { now: () => 0 },
    setTimeout,
    clearTimeout,
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const rel of [
    'ui/os/music/counterpoint.js',
    'ui/os/music/harmony.js',
    'ui/os/music/bassline.js',
    'ui/os/music/drums.js',
    'ui/learn-engine.js',
  ]) {
    vm.runInContext(fs.readFileSync(path.join(rootDir, rel), 'utf8'), ctx, { filename: rel });
  }
  return ctx;
}

const env = loadLearnEnv();
const L = env.S88Learn;

test('counterpoint.spl: all 9 phases parse and model answers pass S88Counterpoint.check', () => {
  const src = fs.readFileSync(path.join(rootDir, 'ui/spl/courses/counterpoint.spl'), 'utf8');
  const co = L.parseCourseSpl('counterpoint', src);
  assert.equal(co.phases.length, 9);
  for (const ph of co.phases) {
    assert.ok(ph.taskCf.length >= 8, `phase ${ph.title} missing taskCf`);
    assert.ok(ph.ansCp.length >= 8, `phase ${ph.title} missing ansCp`);
    const r = env.S88Counterpoint.check({ cf: ph.taskCf, cp: ph.ansCp, species: ph.check, key: ph.key, scale: ph.scale });
    assert.equal(r.ok, true, `phase ${ph.title} model failed: ${JSON.stringify(r.marks)}`);
    // Check alternative cantus model answers too
    for (let k = 0; k < ph.choices.length; k++) {
      const pair = L.getFuxPair(ph, k + 1, 'task');
      assert.ok(pair.cf.length >= 8);
      assert.ok(pair.model.length >= 8);
      const rc = env.S88Counterpoint.check({ cf: pair.cf, cp: pair.model, species: ph.check, key: ph.key, scale: ph.scale });
      assert.equal(rc.ok, true, `phase ${ph.title} cantus #${k + 1} model failed: ${JSON.stringify(rc.marks)}`);
    }
  }
});

test('computeFuxGrid provides live ghosts and flags parallel fifths/octaves', () => {
  const src = fs.readFileSync(path.join(rootDir, 'ui/spl/courses/counterpoint.spl'), 'utf8');
  const co = L.parseCourseSpl('counterpoint', src);
  const ph1 = co.phases[1]; // First species
  const gEmpty = L.computeFuxGrid(ph1, { pickIdx: 0, cp: [], coachMode: 'guide' });
  assert.ok(gEmpty.coach.showGhosts);
  assert.ok(gEmpty.coach.ghosts.some(g => g.status === 'viable'), 'expected viable ghost paths on empty bar 1');
  assert.equal(gEmpty.ok, false);

  // Parallels phase (index 3) ships with an intentional parallel mistake to mend
  const phPar = co.phases[3];
  const gBad = L.computeFuxGrid(phPar, { pickIdx: 0, cp: phPar.taskCp, coachMode: 'guide' });
  assert.equal(gBad.ok, false);
  assert.ok(gBad.bars.some(b => b.tag === 'PARALLEL'), 'expected PARALLEL tag on mistake phase');

  // Model answer passes cleanly
  const gOk = L.computeFuxGrid(phPar, { pickIdx: 0, cp: phPar.ansCp, coachMode: 'guide' });
  assert.equal(gOk.ok, true);
  assert.equal(gOk.have, gOk.need);
});

test('struckFuxNote handles 1st and 4th species durations cleanly', () => {
  const src = fs.readFileSync(path.join(rootDir, 'ui/spl/courses/counterpoint.spl'), 'utf8');
  const co = L.parseCourseSpl('counterpoint', src);
  const g1 = L.computeFuxGrid(co.phases[1], { cp: [] });
  const placed1 = L.struckFuxNote(g1, 0, 72, []);
  assert.equal(placed1.length, 1);
  assert.equal(placed1[0].l, 8);
  // Toggling same pitch removes it
  assert.equal(L.struckFuxNote(g1, 0, 72, placed1).length, 0);

  // Fourth species holds across barlines (length 8 from step 4 to 12)
  const g4 = L.computeFuxGrid(co.phases[6], { cp: [] });
  const placed4 = L.struckFuxNote(g4, 4, 72, []);
  assert.equal(placed4[0].s, 4);
  assert.equal(placed4[0].l, 8);
});

test('harmony.spl: all 9 phases parse and model answers pass S88Harmony.check', () => {
  const src = fs.readFileSync(path.join(rootDir, 'ui/spl/courses/harmony.spl'), 'utf8');
  const co = L.parseCourseSpl('harmony', src);
  assert.equal(co.phases.length, 9);
  for (const ph of co.phases) {
    assert.ok(ph.ansLow.length > 0 && ph.ansHigh.length > 0, `harmony phase ${ph.title} missing model`);
    const ruleKey = String(ph.check).split(':')[1];
    const f = env.S88Harmony.fromTracks([ph.ansLow, ph.ansHigh]);
    const r = env.S88Harmony.check({ voices: f.voices.slice(0, 4), track: f.track, key: ph.key, scale: ph.scale, rules: ruleKey });
    assert.equal(r.ok, true, `harmony ${ph.title} failed: ${JSON.stringify(r.marks)}`);
  }
});

test('bass.spl: all 9 phases parse and model answers pass S88Bass.check', () => {
  const src = fs.readFileSync(path.join(rootDir, 'ui/spl/courses/bass.spl'), 'utf8');
  const co = L.parseCourseSpl('bass', src);
  assert.equal(co.phases.length, 9);
  for (const ph of co.phases) {
    assert.ok(ph.taskChords.length > 0, `bass phase ${ph.title} missing chords`);
    assert.ok(ph.ansCp.length > 0, `bass phase ${ph.title} missing model`);
    const ruleKey = String(ph.check).split(':')[1];
    const r = env.S88Bass.check({ chords: ph.taskChords, bass: ph.ansCp, key: ph.key, scale: ph.scale, rules: ruleKey, mono: true, len: 64 });
    assert.equal(r.ok, true, `bass ${ph.title} failed: ${JSON.stringify(r.marks)}`);
  }
});

test('drums.spl: all 9 phases parse and model answers pass S88Drums.check', () => {
  const src = fs.readFileSync(path.join(rootDir, 'ui/spl/courses/drums.spl'), 'utf8');
  const co = L.parseCourseSpl('drums', src);
  assert.equal(co.phases.length, 9);
  for (const ph of co.phases) {
    assert.ok(ph.exHits.length > 0, `drums phase ${ph.title} missing example hits`);
    assert.ok(ph.ansHits.length > 0, `drums phase ${ph.title} missing model hits`);
    const ruleKey = String(ph.check).split(':')[1];
    const sw = ph.ansSwing != null ? ph.ansSwing : ph.swing;
    const r = env.S88Drums.check({ hits: ph.ansHits, len: 64, swing: sw, swingDiv: 16, rules: ruleKey });
    assert.equal(r.ok, true, `drums ${ph.title} failed: ${JSON.stringify(r.marks)}`);
  }
});

test('transposing each diatonic triad preserves its two stacked thirds', () => {
  for(let key=0;key<12;key++) for(let degree=0;degree<7;degree++){
    const [a,b,c] = L.diatonicChordMidis(degree,key);
    assert.deepEqual([b-a,c-b],degree===6?[3,3]:[0,3,4].includes(degree)?[4,3]:[3,4]);
  }
});
