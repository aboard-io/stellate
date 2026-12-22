// Comprehensive Command Graph & Engine Fuzz Test (2,000+ deterministic steps)
// Seeds: 42, 1988, 2026
// Exercises:
//   1. Every REPL command in S88Repl (CMD_SPECS) with valid & edge-case inputs
//   2. S88Ops / S88Doc song edits (tracks, patterns, notes, chords, sections, undo/redo)
//   3. pro-compose.spl (S88Spl runtime) across all 4 roles x 4 arcs x all recipes
//   4. S88MotifBuilder pure helpers (buildPitchRows, computeContourSegments, renderMiniPreviewSvg w/ layers)
//   5. B.build across 100 random genres and seeds with finite-note & schema validation
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

// Boot minimal Node host with real engine/music/doc/SPL/REPL/motif-builder modules
global.window = global.window || {};
global.localStorage = {
  _m: new Map(),
  getItem(k) { return this._m.has(k) ? this._m.get(k) : null; },
  setItem(k, v) { this._m.set(k, String(v)); },
  removeItem(k) { this._m.delete(k); },
};

require(path.join(ROOT, 'ui/model.js'));
require(path.join(ROOT, 'ui/os/core/defs.js'));
require(path.join(ROOT, 'ui/os/host/host.js'));
require(path.join(ROOT, 'ui/os/music/theory.js'));
require(path.join(ROOT, 'ui/os/music/abc.js'));
require(path.join(ROOT, 'ui/os/music/phrase.js'));
require(path.join(ROOT, 'ui/os/music/counterpoint.js'));
require(path.join(ROOT, 'ui/os/music/harmony.js'));
require(path.join(ROOT, 'ui/os/music/bassline.js'));
require(path.join(ROOT, 'ui/os/music/drums.js'));
require(path.join(ROOT, 'ui/os/doc/ops.js'));
require(path.join(ROOT, 'ui/os/doc/names.js'));
require(path.join(ROOT, 'ui/os/doc/fold.js'));
require(path.join(ROOT, 'ui/os/doc/schema.js'));
require(path.join(ROOT, 'ui/os/doc/edits.js'));
require(path.join(ROOT, 'ui/os/doc/store.js'));
require(path.join(ROOT, 'ui/os/core/spl.js'));
const B = require(path.join(ROOT, 'ui/stellate.js'));
B.setGenres(JSON.parse(fs.readFileSync(path.join(ROOT, 'ui/genres.json'), 'utf8')));
B.usePresets({
  patches: JSON.parse(fs.readFileSync(path.join(ROOT, 'ui/presets/patches.json'), 'utf8')),
  kits: JSON.parse(fs.readFileSync(path.join(ROOT, 'ui/presets/kits.json'), 'utf8')),
});
require(path.join(ROOT, 'ui/repl-engine.js'));
require(path.join(ROOT, 'ui/motif-builder.js'));

const M = global.window.S88;
const O = global.window.S88Ops;
const S = global.window.S88Schema;
const Doc = global.window.S88Doc;
const Spl = global.window.S88Spl;
const Repl = global.window.S88Repl;
const MB = global.window.S88MotifBuilder;

const clone = x => JSON.parse(JSON.stringify(x));
const makeRng = seed => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const pick = (arr, r) => arr[Math.floor(r() * arr.length)];

// Expose SPL library loader for both REPL and pro-compose.spl
const libCache = new Map();
const loadSplLib = name => {
  const key = String(name || '').replace(/\.spl$/, '');
  if (libCache.has(key)) return libCache.get(key);
  const p = path.join(ROOT, 'ui/spl/libraries', key + '.spl');
  if (!fs.existsSync(p)) return null;
  const src = fs.readFileSync(p, 'utf8');
  libCache.set(key, src);
  return src;
};
global.window.S88SplBridge = { getLibrarySource: loadSplLib };

// Build a fake S88Repl host wired straight to live Doc.dispatch
function makeReplHost(initSong) {
  let playing = false;
  let activeTrack = 0;
  let activeSec = 0;
  let activeTab = 'score';
  let masterVol = 80;
  const logs = [];
  Doc.load(clone(initSong));
  return {
    logs,
    song: () => M.song,
    activeTrack: () => Math.min(activeTrack, Math.max(0, (M.song.tracks || []).length - 1)),
    setActiveTrack: t => { activeTrack = Math.max(0, Math.min(t, (M.song.tracks || []).length - 1)); },
    activeSection: () => Math.min(activeSec, Math.max(0, (M.song.sections || []).length - 1)),
    selectedSec: () => Math.min(activeSec, Math.max(0, (M.song.sections || []).length - 1)),
    setActiveSection: i => { activeSec = Math.max(0, Math.min(i, (M.song.sections || []).length - 1)); },
    activePat: ti => {
      const tr = M.song.tracks[ti];
      return tr ? Math.max(0, Math.min(tr.cur || 0, Math.max(0, tr.patterns.length - 1))) : 0;
    },
    setActivePat: (ti, pi) => {
      const tr = M.song.tracks[ti];
      if (tr && tr.patterns[pi]) Doc.dispatch([O.set(['tracks', ti, 'cur'], pi)], 'CUR');
    },
    activeTab: () => activeTab,
    setTab: tab => { activeTab = tab; },
    isPlaying: () => playing,
    togglePlay: () => { playing = !playing; },
    masterLevel: () => masterVol,
    setMasterLevel: v => { masterVol = Math.max(0, Math.min(100, v)); },
    dispatch: (ops, label) => {
      const ok = Doc.dispatch(ops, label || 'REPL');
      return ok;
    },
    undo: () => { if (Doc.canUndo()) Doc.undo(); },
    redo: () => { if (Doc.canRedo()) Doc.redo(); },
    clearLog: () => { logs.length = 0; },
    auditionPat: () => {},
    presets: () => ({ patches: JSON.parse(fs.readFileSync(path.join(ROOT, 'ui/presets/patches.json'), 'utf8')).slice(0, 12) }),
    applyPreset: async (ti, p) => {
      const tr = M.song.tracks[ti];
      if (tr && p) Doc.dispatch([O.set(['tracks', ti, 'sound'], p.name || tr.sound)], 'PRESET');
    },
    getStats: () => ({ libs: libCache.size, tracks: (M.song.tracks || []).length }),
  };
}

const SEEDS = [42, 1988, 2026];
let totalSteps = 0;
const startMs = Date.now();

// 1. Fuzz EVERY REPL command in CMD_SPECS (valid & edge-case inputs) across 3 seeds (~750 steps)
const REPL_SAMPLES = {
  '=': () => pick(['= c4 e g c5', '= c4~ d4 e4 | f4 g4 a4 b4', '= [c4 e4 g4] [f4 a4 c5]', '= ~', '= invalid???'], curRng),
  'clips': () => pick(['clips', 'clips list', 'clips open 1', 'clips open 99'], curRng),
  'clip': () => pick(['clip 1 gain -3', 'clip 1 semi 5', 'clip 2 rev', 'clip 1 mode tones', 'clip 1 loops 2', 'clip 1 tempo find', 'clip 9 delete', 'clip'], curRng),
  'export': () => pick(['export midi', 'export stop', 'export bogus'], curRng),
  'write': () => pick(['write c4 d e g', 'write a3 c4 e4 g4', 'write '], curRng),
  'append': () => pick(['append c5 b4 a4 g4', 'append e4 g4'], curRng),
  'show': () => 'show',
  'genre': () => pick(['genre house', 'genre tempo [120, 126]', 'genre hear', 'genre bogus'], curRng),
  'rows': () => 'rows',
  'style': () => pick(['style notes', 'style intervals', 'style tracker', 'style bogustype'], curRng),
  'hear': () => 'hear',
  'abc': () => pick(['abc', 'abc CDEF | G2E2'], curRng),
  'up': () => pick(['up 2', 'up 7', 'up 99', 'up -3'], curRng),
  'down': () => pick(['down 2', 'down 12', 'down 999'], curRng),
  'oct': () => pick(['oct 1', 'oct -1', 'oct 5'], curRng),
  'step': () => pick(['step 1', 'step -2', 'step 0'], curRng),
  'inv': () => 'inv',
  'rev': () => 'rev',
  'harm': () => pick(['harm', 'harm 2', 'harm 4'], curRng),
  'copy': () => 'copy',
  'paste': () => 'paste',
  'del': () => 'del',
  'add': () => pick(['add 60', 'add 0', 'add 127', 'add 200'], curRng),
  'chord': () => pick(['chord C Am F G', 'chord Dm7 G7 Cmaj7', 'chord'], curRng),
  'preset': () => pick(['preset a', 'preset NONEXISTENT_ZZZ'], curRng),
  'bpm': () => pick(['bpm 120', 'bpm 20', 'bpm 300', 'bpm 999', 'bpm abc'], curRng),
  'len': () => pick(['len 19', 'len 1', 'len 256', 'len 999', 'len show', 'len abc'], curRng),
  'euclid': () => pick(['euclid 5 16', 'euclid 3 8 60', 'euclid 0 16', 'euclid 20 16', 'euclid abc'], curRng),
  'tuning': () => pick(['tuning just', 'tuning equal', 'tuning list', 'tuning 19 equal', 'tuning nosuch'], curRng),
  'meter': () => pick(['meter 3/4', 'meter 7/8', 'meter 11/8', 'meter 4/4', 'meter show', 'meter 5/3', 'meter abc'], curRng),
  'tempo': () => pick(['tempo', 'tempo 5 90 late', 'tempo 1 140 hold', 'tempo 9999 5', 'tempo swell 20', 'tempo swell 99', 'tempo off', 'tempo x'], curRng),
  'swing': () => pick(['swing 50', 'swing 62', 'swing 75', 'swing 10'], curRng),
  'master': () => pick(['master 0', 'master 82', 'master 100', 'master 200'], curRng),
  'bars': () => pick(['bars 1', 'bars 4', 'bars 8', 'bars 64'], curRng),
  'euclid': () => pick(['euclid 5 16', 'euclid 3 8 48', 'euclid 0 16', 'euclid 16 16'], curRng),
  'unit': () => pick(['unit 1/8', 'unit off', 'unit 1/3'], curRng),
  'gate': () => pick(['gate 50', 'gate 100', 'gate 2'], curRng),
  'cloud': () => pick(['cloud', 'cloud again', 'cloud c3-c4 c5-c6 hits 1 8 vel 40 110 low high', 'cloud c2 bars 2 hold 0.5 9 chromatic seed 9', 'cloud kick-hat hits 0 4', 'cloud bogus'], curRng),
  'vel': () => pick(['vel', 'vel 40 110', 'vel 1 127 1 slow', 'vel 999'], curRng),
  'pitch': () => pick(['pitch', 'pitch c3 c5', 'pitch c0 c9 c0 fast', 'pitch 0 127 chromatic', 'pitch h'], curRng),
  'hold': () => pick(['hold', 'hold 0.5 4', 'hold 1/8', 'hold 256 0.05 slow', 'hold 0'], curRng),
  'cascade': () => pick(['cascade 4 step 2 every 3 fade 20', 'cascade 32 up 5 -7 every 1 fade -50', 'cascade 3 every 2 on 0 8', 'cascade 99'], curRng),
  'slide': () => pick(['slide 0 4', 'slide off', 'slide all'], curRng),
  'accent': () => pick(['accent 0 4', 'accent off', 'accent x'], curRng),
  'cutoff': () => pick(['cutoff 20 110', 'cutoff off', 'cutoff 999'], curRng),
  'sub': () => pick(['sub', 'sub 0-3 = c4 e', 'sub 1 dup', 'sub 1 b', 'sub 1 play c4 > e4', 'sub 1 turn c4 e4', 'sub 1 free c4', 'sub 1 keep'], curRng),
  'drums': () => pick(['drums', 'drums kick x... hat x.x.', 'drums nope x'], curRng),
  'mangle': () => pick(['mangle', 'mangle acid seed 7', 'mangle echo', 'mangle 1 off', 'mangle 1 del'], curRng),
  'mono': () => pick(['mono'], curRng),
  'poly': () => pick(['poly'], curRng),
  'section': () => pick(['section', 'section copy', 'section remove', 'section move 1'], curRng),
  'key': () => pick(['key C MAJOR', 'key D DORIAN', 'key Bb MINOR', 'key F# PHRYGIAN', 'key Z'], curRng),
  'scale': () => pick(['scale MAJOR', 'scale DORIAN', 'scale MINOR', 'scale LYDIAN', 'scale NOPE'], curRng),
  'tuning': () => pick(['tuning equal', 'tuning just', 'tuning pythagorean', 'tuning list', 'tuning bogus'], curRng),
  'play': () => 'play',
  'stop': () => 'stop',
  'undo': () => 'undo',
  'redo': () => 'redo',
  'in': () => pick(['in track 1', 'in track 2', 'in section 1', 'in pattern 0', 'in bogus 99'], curRng),
  'out': () => 'out',
  'where': () => 'where',
  'ls': () => pick(['ls', 'ls tracks', 'ls scenes', 'ls presets'], curRng),
  'track': () => pick(['track 1', 'track 2', 'track 99'], curRng),
  'mute': () => pick(['mute', 'mute 1', 'mute 99'], curRng),
  'solo': () => pick(['solo', 'solo 2', 'solo 99'], curRng),
  'vol': () => pick(['vol 80', 'vol 1 55', 'vol 0', 'vol 150'], curRng),
  'pan': () => pick(['pan -20', 'pan 0', 'pan 25', 'pan 200'], curRng),
  'view': () => pick(['view score', 'view arrange', 'view mix', 'view repl', 'view nope'], curRng),
  'help': () => pick(['help', 'help compose', 'help mix', 'help spl'], curRng),
  'alias': () => pick(['alias', 'alias zz=show', 'alias bad'], curRng),
  'history': () => 'history',
  'stats': () => 'stats',
  'clear': () => 'clear',
  'let': () => 'let x = 42',
  'repeat': () => 'repeat 2 as i say i end',
  'for': () => 'for n in [60, 64, 67] say n end',
  'def': () => 'def f(a) return a + 1 end',
  'say': () => 'say 1 + 2',
  'track.clip': () => pick(['track.clip what="1 semi -5"', 'track.clip what="bogus" t=99'], curRng),
  'song.export': () => pick(['song.export what="midi"', 'song.export what="bogus"'], curRng),
  'song.bpm': () => 'song.bpm value=124',
  'song.key': () => 'song.key value="D"',
  'song.scale': () => 'song.scale value="DORIAN"',
  'transport.play': () => 'transport.play',
  'transport.stop': () => 'transport.stop',
  'track.select': () => 'track.select t=0',
  'track.mute': () => 'track.mute t=0 value=false',
  'track.solo': () => 'track.solo t=0 value=false',
  'track.vol': () => 'track.vol t=0 value=75',
  'note.add': () => 'note.add step=0 pitch=60 len=2 vel=100',
  'phrase.put': () => 'phrase.put text="c4 e g b"',
  'view.set': () => 'view.set name="score"',
};

let curRng = makeRng(42);
const baseSong = B.build(null, { genre: 'HOUSE', seed: 7 });
const replSpecs = Repl.CMD_SPECS.map(s => s.cmd);
const replCovered = new Set();

for (const seed of SEEDS) {
  curRng = makeRng(seed);
  const host = makeReplHost(baseSong);
  const repl = Repl.create(host);
  const push = (kind, msg) => host.logs.push([kind, msg]);
  // Guarantee every single CMD_SPEC runs at least once per seed
  for (const cmd of replSpecs) {
    assert.ok(REPL_SAMPLES[cmd], `Missing REPL fuzz generator for ${cmd}`);
    const line = REPL_SAMPLES[cmd]();
    await repl.run(line, push);
    replCovered.add(cmd);
    totalSteps++;
  }
  // Then run 360 random mixed commands per seed
  for (let i = 0; i < 360; i++) {
    const cmd = pick(replSpecs, curRng);
    await repl.run(REPL_SAMPLES[cmd](), push);
    totalSteps++;
  }
  // Validate final song state against schema AND zero refused Doc ops
  assert.deepEqual(Doc.errors, [], `REPL fuzz seed ${seed} had refused ops: ${Doc.errors.slice(0, 5).join('; ')}`);
  const errs = S.validate(M.song);
  assert.deepEqual(errs, [], `REPL fuzz seed ${seed} produced invalid song: ${errs.slice(0, 5).join('; ')}`);
}
assert.equal(replCovered.size, replSpecs.length, 'Every REPL CMD_SPEC must be fuzzed');
console.log(`ok   REPL fuzz: ${replCovered.size}/${replSpecs.length} specs across ${SEEDS.length} seeds (${SEEDS.length * (replSpecs.length + 360)} steps, 0 refused ops)`);

// 2. Fuzz S88Ops / S88Doc edits + undo/redo invariants (~600 steps)
let opsSteps = 0;
for (const seed of SEEDS) {
  const r = makeRng(seed + 101);
  Doc.load(clone(baseSong));
  const checkValid = label => {
    const errs = S.validate(M.song);
    assert.deepEqual(errs, [], `S88Ops fuzz ${label} (seed ${seed}): ${errs.slice(0, 4).join('; ')}`);
  };
  for (let i = 0; i < 200; i++) {
    const act = Math.floor(r() * 8);
    const ti = Math.floor(r() * M.song.tracks.length);
    const tr = M.song.tracks[ti];
    const pi = tr.cur || 0;
    const pat = tr.patterns[pi];
    if (act === 0) {
      Doc.dispatch([O.set(['bpm'], 60 + Math.floor(r() * 140))], 'BPM');
    } else if (act === 1) {
      Doc.dispatch([O.set(['tracks', ti, 'level'], Math.floor(r() * 101))], 'LVL');
    } else if (act === 2) {
      Doc.dispatch([O.set(['tracks', ti, 'pan'], -50 + Math.floor(r() * 101))], 'PAN');
    } else if (act === 3 && pat) {
      const notes = (pat.notes || []).slice(0, 32);
      const len = pat.len || 16;
      const s = Math.floor(r() * len);
      notes.push({ s, n: 36 + Math.floor(r() * 48), l: Math.max(1, Math.min(4, len - s)), v: 40 + Math.floor(r() * 80) });
      Doc.dispatch([O.set(['tracks', ti, 'patterns', pi, 'notes'], notes)], 'NOTE');
    } else if (act === 4) {
      Doc.dispatch([O.set(['tracks', ti, 'mute'], r() < 0.5 ? 1 : 0)], 'MUTE');
    } else if (act === 5) {
      const si = Math.floor(r() * M.song.sections.length);
      Doc.dispatch([O.set(['sections', si, 'bars'], 1 + Math.floor(r() * 8))], 'BARS');
    } else if (act === 6) {
      const s = Math.floor(r() * 3);
      Doc.dispatch([O.set(['tracks', ti, 'sends', s], Math.floor(r() * 101))], 'SEND');
    } else if (act === 7 && Doc.canUndo()) {
      const snap = JSON.stringify(M.song);
      Doc.undo();
      Doc.redo();
      assert.equal(JSON.stringify(M.song), snap, `Undo/redo identity failed at step ${i} seed ${seed}`);
    }
    if (i % 20 === 19) checkValid(`step ${i}`);
    opsSteps++;
    totalSteps++;
  }
  assert.deepEqual(Doc.errors, [], `S88Ops fuzz seed ${seed} had refused ops: ${Doc.errors.slice(0, 5).join('; ')}`);
  checkValid('final');
}
console.log(`ok   S88Ops/Doc fuzz: ${opsSteps} steps with undo/redo identity & schema checks`);

// 3. Fuzz pro-compose.spl (4 roles x 4 arcs x all recipes) + S88MotifBuilder (~250+ calls)
const proHost = {
  song: () => M.song,
  here: () => ({ track: 0, pat: 0, section: 0, key: 0, scale: 'MINOR', bpm: 120 }),
  has: () => false,
  check: () => [],
  exec: () => false,
  whyNot: () => '',
  lib: loadSplLib,
};
const proSess = Spl.session(proHost);
const proLoad = await proSess.run(loadSplLib('pro-compose'));
assert.ok(proLoad.ok, 'pro-compose.spl failed to load: ' + proLoad.error);

const roles = ['drums', 'bass', 'keys', 'lead'];
const barChords = [
  { root: 0, tones: [0, 3, 7] },
  { root: 8, tones: [0, 4, 7] },
  { root: 3, tones: [0, 4, 7] },
  { root: 10, tones: [0, 4, 7] },
];
const arcsRes = await proSess.run('let _arcs = pro_arc_presets()\nsay _arcs');
assert.ok(arcsRes.ok, 'pro_arc_presets failed');
const arcs = await proSess.run('say len(pro_arc_presets())');
assert.ok(arcs.ok && Number(arcs.out[0]) >= 4, 'Expected at least 4 song arcs');

let motifSteps = 0;
for (const role of roles) {
  const starterRes = await proSess.run(`let _m_${role} = pro_starter_motif("${role}", 0, "MINOR", "default")\nsay len(_m_${role})`);
  assert.ok(starterRes.ok && Number(starterRes.out[0]) > 0, `Empty starter motif for ${role}`);
  const recsRes = await proSess.run(`let _r_${role} = pro_role_recipes("${role}")\nsay len(_r_${role})`);
  assert.ok(recsRes.ok);
  const nRecs = Number(recsRes.out[0]);
  for (let k = 0; k < nRecs; k++) {
    const res = await proSess.run(
      `let _rec = _r_${role}[${k}]\n` +
      `let _ns = pro_build_section_notes("${role}", _m_${role}, 4, 16, 0, "MINOR", [{root:0,tones:[0,3,7]},{root:8,tones:[0,4,7]},{root:3,tones:[0,4,7]},{root:10,tones:[0,4,7]}], _rec.id)\n` +
      `say len(_ns)`
    );
    assert.ok(res.ok, `pro_build_section_notes failed for ${role} recipe #${k}: ${res.error}`);
    motifSteps++;
    totalSteps++;
  }
  // Test S88MotifBuilder pure helpers across all roles
  const rows = MB.buildPitchRows(role === 'drums' ? 'lead' : role, 0, [0, 2, 3, 5, 7, 8, 10], 0, [0, 3, 7], false);
  assert.ok(rows.length >= 20);
  const rowMap = new Map(rows.map((row, idx) => [row.midi, idx]));
  const sampleNotes = [{ s: 0, n: role === 'bass' ? 48 : 60, l: 2, v: 100 }, { s: 4, n: role === 'bass' ? 51 : 67, l: 2, v: 100 }, { s: 8, n: role === 'bass' ? 43 : 72, l: 4, v: 110 }];
  const segs = MB.computeContourSegments(sampleNotes, rowMap, 20, 14, [0, 3, 7], 0);
  assert.ok(segs && typeof segs === 'object');
  const svg = MB.renderMiniPreviewSvg({
    nBars: 4,
    chordNames: ['Cm', 'Ab', 'Eb', 'Bb'],
    layers: [{ role, notes: sampleNotes }],
  }, 180, 48);
  assert.ok(typeof svg === 'string' && svg.includes('<svg'), `renderMiniPreviewSvg failed for ${role}`);
  motifSteps += 3;
  totalSteps += 3;
}
// Also test 4 arcs x 4 sections via pro_build_section_notes
const arcLoop = await proSess.run(
  `let _cnt = 0\n` +
  `for a in pro_arc_presets()\n` +
  `  for sec in a.sections\n` +
  `    for role in ["drums", "bass", "keys", "lead"]\n` +
  `      let m = pro_starter_motif(role, 2, "DORIAN", "default")\n` +
  `      let ns = pro_build_section_notes(role, m, sec.bars, 16, 2, "DORIAN", [{root:2,tones:[0,3,7]},{root:7,tones:[0,4,7]},{root:0,tones:[0,3,7]},{root:9,tones:[0,3,7]}], sec.rec[role])\n` +
  `      _cnt = _cnt + 1\n` +
  `    end\n` +
  `  end\n` +
  `end\n` +
  `say _cnt`
);
assert.ok(arcLoop.ok, `Arc matrix fuzz failed: ${arcLoop.error}`);
motifSteps += Number(arcLoop.out[0] || 0);
totalSteps += Number(arcLoop.out[0] || 0);
console.log(`ok   Motif Builder & pro-compose.spl fuzz: ${motifSteps} checks (all 4 roles x 4 arcs x all recipes + SVG layers)`);

// 4. Fuzz B.build across 100 random genres and seeds
const allGenres = B.genres().map(g => g.name);
const grng = makeRng(2026);
let genreBuilds = 0;
for (let i = 0; i < 100; i++) {
  const gName = pick(allGenres, grng);
  const seed = 1 + Math.floor(grng() * 10000);
  const song = B.build(null, { genre: gName, seed });
  assert.ok(song && song.sections.length > 0 && song.tracks.length > 0, `Empty song for ${gName}@${seed}`);
  const errs = S.validate(song);
  assert.deepEqual(errs, [], `Invalid built song for ${gName}@${seed}: ${errs.slice(0, 4).join('; ')}`);
  for (const tr of song.tracks) {
    for (const p of tr.patterns) {
      for (const n of p.notes) {
        assert.ok(Number.isFinite(n.s + n.n + n.l + n.v) && n.s >= 0 && n.s < p.len && n.l >= 1, `Bad note in ${gName}@${seed}`);
      }
    }
  }
  genreBuilds++;
  totalSteps++;
}
console.log(`ok   B.build fuzz: ${genreBuilds} random genre x seed songs validated`);
console.log(`\nALL COMMAND GRAPH FUZZ TESTS PASSED: ${totalSteps} total steps in ${((Date.now() - startMs) / 1000).toFixed(1)}s`);
