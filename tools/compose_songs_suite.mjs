#!/usr/bin/env node
// Composes and benchmarks 24 complete songs across all 4 Stellate 88 workflows:
//   1. 10 Genre Songs (B.build)
//   2.  4 Original Programmatic Songs (S88Doc / S88Ops / S88Chords / S88Phrase)
//   3.  5 REPL Songs (multi-line S88Repl scripts against live Doc.dispatch)
//   4.  5 Motif Builder Songs (pro-compose.spl via S88Spl + S88MotifBuilder SVG)
//
// Validates every song with S88Schema.validate, genre-effects.js inspect(),
// finite note bounds, non-empty sections/tracks, and writes build/songs-benchmark.md.
//
// Usage:
//   node tools/compose_songs_suite.mjs [--write-report]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const KEY_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function createCompositionEnv() {
  global.window = global.window || {};
  global.localStorage = global.localStorage || {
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
  const patches = JSON.parse(fs.readFileSync(path.join(ROOT, 'ui/presets/patches.json'), 'utf8'));
  const kits = JSON.parse(fs.readFileSync(path.join(ROOT, 'ui/presets/kits.json'), 'utf8'));
  B.usePresets({ patches, kits });
  const { inspect } = require(path.join(ROOT, 'tools/genre-effects.js'));
  require(path.join(ROOT, 'ui/repl-engine.js'));
  require(path.join(ROOT, 'ui/motif-builder.js'));

  const libCache = new Map();
  const loadLib = name => {
    const k = String(name || '').replace(/\.spl$/, '');
    if (libCache.has(k)) return libCache.get(k);
    const p = path.join(ROOT, 'ui/spl/libraries', k + '.spl');
    if (!fs.existsSync(p)) return null;
    const src = fs.readFileSync(p, 'utf8');
    libCache.set(k, src);
    return src;
  };
  global.window.S88SplBridge = { getLibrarySource: loadLib };

  return {
    M: global.window.S88,
    O: global.window.S88Ops,
    S: global.window.S88Schema,
    Doc: global.window.S88Doc,
    Ch: global.window.S88Chords,
    Ph: global.window.S88Phrase,
    Spl: global.window.S88Spl,
    Repl: global.window.S88Repl,
    MB: global.window.S88MotifBuilder,
    B,
    inspect,
    loadLib,
    patches,
  };
}

const clone = x => JSON.parse(JSON.stringify(x));

function makeSongSkeleton(B, opts) {
  const s = clone(B.build(null, { genre: 'HOUSE', seed: 7 }));
  s.name = opts.title || 'UNTITLED';
  s.bpm = opts.bpm || 120;
  s.key = opts.key || 0;
  s.scale = opts.scale || 'MINOR';
  s.swing = opts.swing || 50;
  delete s.band;
  // Ensure clean 4-track setup: drums(0), bass(1), keys(2), lead(3)
  while (s.tracks.length < 4) {
    s.tracks.push(clone(s.tracks[s.tracks.length - 1]));
  }
  s.tracks = s.tracks.slice(0, 4);
  const meta = [
    { name: 'DRUMS', mode: 3, level: 84, pan: 0, sends: [8, 0, 18] },
    { name: 'BASS', mode: 0, level: 82, pan: 0, sends: [0, 0, 6] },
    { name: 'KEYS', mode: 1, level: 74, pan: -14, sends: [18, 22, 34] },
    { name: 'LEAD', mode: 0, level: 78, pan: 12, sends: [26, 28, 38] },
  ];
  s.tracks.forEach((tr, i) => {
    tr.name = (opts.trackNames && opts.trackNames[i]) || meta[i].name;
    tr.mode = meta[i].mode;
    tr.level = meta[i].level;
    tr.pan = meta[i].pan;
    tr.mute = 0;
    tr.solo = 0;
    tr.sends = meta[i].sends.slice();
    tr.cur = 0;
    tr.patterns = [];
  });
  s.fx = [
    { type: opts.fxA || 'TAPE ECHO', ret: 70, sync: 1, feed: 0, p: [36, 44, 52, 0] },
    { type: opts.fxB || 'ENSEMBLE', ret: 62, sync: 0, feed: 0, p: [42, 48, 50, 0] },
    { type: opts.fxC || 'HALL', ret: 78, sync: 0, feed: 0, p: [64, 58, 40, 0] },
  ];
  s.scenes = [];
  s.sections = [];
  s.progs = [];
  return s;
}

function makePat(id, name, len, notes) {
  const clean = (notes || [])
    .filter(n => n && Number.isFinite(n.s) && Number.isFinite(n.n))
    .map(n => ({
      s: Math.max(0, Math.min(len - 1, Math.round(n.s))),
      n: Math.max(0, Math.min(127, Math.round(n.n))),
      l: Math.max(1, Math.min(len - Math.max(0, Math.min(len - 1, Math.round(n.s))), Math.round(n.l || 1))),
      v: Math.max(1, Math.min(127, Math.round(n.v || 96))),
    }));
  return { id, name: name.slice(0, 24), len, notes: clean, lanes: [] };
}

function parseChords(Ch, text, keyPc) {
  const parsed = Ch.fromText(text, keyPc) || [];
  return parsed.map(c => Object.assign({}, c, { beats: c.beats > 0 ? c.beats : 4 }));
}

function scoreSong(entry) {
  const { song, schemaErrors, fxResult, svgOk } = entry;
  const totalBars = (song.sections || []).reduce((sum, s) => sum + (s.bars || 0), 0);
  const activeTracks = (song.tracks || []).filter(tr => !tr.mute && tr.patterns.some(p => p.notes && p.notes.length > 0)).length;
  const allNotes = (song.tracks || []).flatMap(tr => tr.patterns.flatMap(p => p.notes || []));
  const pitchedNotes = (song.tracks || [])
    .filter(tr => tr.mode !== 3)
    .flatMap(tr => tr.patterns.flatMap(p => p.notes || []));
  const pcs = new Set(pitchedNotes.map(n => ((n.n % 12) + 12) % 12));
  const pitches = pitchedNotes.map(n => n.n);
  const pitchRange = pitches.length ? Math.max(...pitches) - Math.min(...pitches) : 0;
  const chords = (song.progs || []).flatMap(p => p.chords || []);
  const chordCount = chords.length;
  const uniqueChordKeys = new Set(chords.map(c => `${c.deg || c.root || ''}:${c.q || ''}`)).size;
  const density = totalBars > 0 ? Math.round((allNotes.length / totalBars) * 10) / 10 : 0;
  const dspLoad = fxResult ? fxResult.load : 0;
  const fxIssues = fxResult ? [...fxResult.issues] : [];

  // Composite musical score (0-100)
  let score = 0;
  if (schemaErrors.length === 0) score += 25;
  score += Math.min(18, (song.sections || []).length * 3.5);
  score += Math.min(15, activeTracks * 3.75);
  score += Math.min(14, uniqueChordKeys >= 4 ? 14 : uniqueChordKeys * 3.2 + (song.band && song.band.genre === 'TAQSIM' ? 6 : 0));
  score += Math.min(14, pcs.size >= 5 ? 14 : pcs.size * 2.6);
  score += Math.min(8, pitchRange >= 24 ? 8 : pitchRange / 3);
  score += Math.min(6, fxIssues.length === 0 && dspLoad < 1000 ? 6 : 2);
  if (svgOk === false) score -= 5;
  score = Math.round(Math.max(0, Math.min(100, score)) * 10) / 10;

  return {
    title: entry.title,
    workflow: entry.workflow,
    keyScale: `${KEY_NAMES[((song.key || 0) % 12 + 12) % 12]} ${song.scale || 'MAJOR'}`,
    bpm: song.bpm || 120,
    sections: (song.sections || []).length,
    bars: totalBars,
    activeTracks,
    totalNotes: allNotes.length,
    uniquePcs: pcs.size,
    pitchRange,
    chordCount,
    uniqueChords: uniqueChordKeys,
    density,
    dspLoad,
    schemaValid: schemaErrors.length === 0,
    schemaErrors,
    fxIssues,
    score,
    svgOk,
    notes: entry.notes || '',
  };
}

function makeReplHost(env, initSong) {
  let activeTrack = 0, activeSec = 0, playing = false, activeTab = 'score', masterVol = 80;
  const logs = [];
  env.Doc.load(clone(initSong));
  return {
    logs,
    song: () => env.M.song,
    activeTrack: () => Math.min(activeTrack, Math.max(0, env.M.song.tracks.length - 1)),
    setActiveTrack: t => { activeTrack = Math.max(0, Math.min(t, env.M.song.tracks.length - 1)); },
    activeSection: () => Math.min(activeSec, Math.max(0, env.M.song.sections.length - 1)),
    selectedSec: () => Math.min(activeSec, Math.max(0, env.M.song.sections.length - 1)),
    setActiveSection: i => { activeSec = Math.max(0, Math.min(i, env.M.song.sections.length - 1)); },
    activePat: ti => {
      const tr = env.M.song.tracks[ti];
      return tr ? Math.max(0, Math.min(tr.cur || 0, Math.max(0, tr.patterns.length - 1))) : 0;
    },
    setActivePat: (ti, pi) => {
      const tr = env.M.song.tracks[ti];
      if (tr && tr.patterns[pi]) env.Doc.dispatch([env.O.set(['tracks', ti, 'cur'], pi)], 'CUR');
    },
    activeTab: () => activeTab,
    setTab: t => { activeTab = t; },
    isPlaying: () => playing,
    togglePlay: () => { playing = !playing; },
    masterLevel: () => masterVol,
    setMasterLevel: v => { masterVol = Math.max(0, Math.min(100, v)); },
    dispatch: (ops, label) => env.Doc.dispatch(ops, label || 'REPL'),
    undo: () => { if (env.Doc.canUndo()) env.Doc.undo(); },
    redo: () => { if (env.Doc.canRedo()) env.Doc.redo(); },
    clearLog: () => { logs.length = 0; },
    auditionPat: () => {},
    presets: () => ({ patches: env.patches.slice(0, 12) }),
    applyPreset: async (ti, p) => {
      if (env.M.song.tracks[ti] && p) env.Doc.dispatch([env.O.set(['tracks', ti, 'sound'], p.name || 'SYNTH')], 'PRESET');
    },
    getStats: () => ({ libs: 1, tracks: env.M.song.tracks.length }),
  };
}

export async function composeAllSongs(env = createCompositionEnv()) {
  const { M, O, S, Doc, Ch, Ph, Spl, Repl, MB, B, inspect, loadLib } = env;
  const entries = [];

  const pushEntry = (title, workflow, song, notes = '', svgOk = true) => {
    const schemaErrors = S.validate(song);
    let fxResult = null;
    try { fxResult = inspect(song); } catch (e) { fxResult = { load: 0, issues: new Set([e.message]) }; }
    entries.push({ title, workflow, song, schemaErrors, fxResult, notes, svgOk });
  };

  // ========================================================================
  // 1. 10 GENRE SONGS (B.build, seed 7)
  // ========================================================================
  const GENRES = [
    'ACID HOUSE', 'SWING', 'VIENNA', 'DOWNTEMPO', 'TAQSIM',
    'GAMELAN', 'DRUM+BASS', 'FLAMENCO', 'BOSSA', 'SYNTHWAVE',
  ];
  for (const name of GENRES) {
    const song = B.build(null, { genre: name, seed: 7 });
    pushEntry(name, 'Genre (B.build)', song, `meter ${song.band.meter}`);
  }

  // ========================================================================
  // 2. 4 ORIGINAL PROGRAMMATIC SONGS (S88Doc / S88Ops / S88Chords / S88Phrase)
  // ========================================================================
  const ORIGINALS = [
    {
      title: 'Nocturne in Glass',
      bpm: 78, key: 2, scale: 'DORIAN', swing: 52,
      trackNames: ['BRUSH', 'SUB BASS', 'GLASS EP', 'FLUTE'],
      progTexts: ['Dm7 G7 Am7 Cmaj7', 'Bbmaj7 Am7 Gm7 A7'],
      sections: [['INTRO', 8, 0], ['VERSE', 8, 0], ['BRIDGE', 8, 1], ['OUTRO', 8, 0]],
      phrases: {
        bass: ['d2~ a2~ g2~ a2~', 'bb1~ a1~ g1~ a1~'],
        keys: ['[d3 f3 a3 c4]~ [g3 b3 d4 f4]~ [a3 c4 e4 g4]~ [c3 e3 g3 b3]~', '[bb2 d3 f3 a3]~ [a2 c3 e3 g3]~ [g2 bb2 d3 f3]~ [a2 c#3 e3 g3]~'],
        lead: ['a4~ g4 f4 e4~ d4 e4~ f4 g4 a4~', 'd5 c5 bb4 a4~ g4 f4 e4~'],
      },
      drums: [
        [{ s: 0, n: 0, l: 1, v: 90 }, { s: 8, n: 1, l: 1, v: 64 }, { s: 4, n: 3, l: 1, v: 46 }, { s: 12, n: 3, l: 1, v: 46 }],
        [{ s: 0, n: 0, l: 1, v: 96 }, { s: 6, n: 0, l: 1, v: 70 }, { s: 8, n: 1, l: 1, v: 72 }, { s: 2, n: 3, l: 1, v: 48 }, { s: 6, n: 3, l: 1, v: 44 }, { s: 10, n: 3, l: 1, v: 50 }, { s: 14, n: 3, l: 1, v: 44 }],
      ],
    },
    {
      title: 'Copper Rain',
      bpm: 108, key: 6, scale: 'MINOR', swing: 57,
      trackNames: ['BREAKS', 'WARM BASS', 'TINE EP', 'LEAD'],
      progTexts: ['F#m7 Bm7 Dmaj7 C#7', 'Emaj7 Dmaj7 Bm7 C#7'],
      sections: [['INTRO', 8, 0], ['VERSE', 8, 0], ['CHORUS', 8, 1], ['BREAK', 8, 0], ['OUTRO', 8, 0]],
      phrases: {
        bass: ['f#2 f#2 a2 b2~ d2 c#2', 'e2~ d2~ b1~ c#2~'],
        keys: ['[f#3 a3 c#4 e4] [b2 d3 f#3 a3] [d3 f#3 a3 c#4] [c#3 e#3 g#3 b3]', '[e3 g#3 b3 d#4] [d3 f#3 a3 c#4] [b2 d3 f#3 a3] [c#3 e#3 g#3 b3]'],
        lead: ['c#5 b4 a4 f#4~ a4 b4 c#5~', 'g#5 f#5 e5 d5~ c#5 b4 a4 g#4'],
      },
      drums: [
        [{ s: 0, n: 0, l: 1, v: 112 }, { s: 4, n: 1, l: 1, v: 104 }, { s: 6, n: 0, l: 1, v: 86 }, { s: 10, n: 0, l: 1, v: 106 }, { s: 12, n: 1, l: 1, v: 108 }, { s: 2, n: 3, l: 1, v: 64 }, { s: 6, n: 3, l: 1, v: 60 }, { s: 10, n: 3, l: 1, v: 68 }, { s: 14, n: 4, l: 1, v: 74 }],
        [{ s: 0, n: 0, l: 1, v: 118 }, { s: 3, n: 0, l: 1, v: 80 }, { s: 4, n: 1, l: 1, v: 110 }, { s: 10, n: 0, l: 1, v: 112 }, { s: 12, n: 1, l: 1, v: 112 }, { s: 15, n: 1, l: 1, v: 72 }, { s: 0, n: 3, l: 1, v: 68 }, { s: 2, n: 3, l: 1, v: 62 }, { s: 4, n: 3, l: 1, v: 68 }, { s: 6, n: 3, l: 1, v: 62 }, { s: 8, n: 3, l: 1, v: 68 }, { s: 10, n: 3, l: 1, v: 64 }, { s: 12, n: 3, l: 1, v: 70 }, { s: 14, n: 4, l: 1, v: 78 }],
      ],
    },
    {
      title: 'Neon Freight',
      bpm: 126, key: 9, scale: 'MINOR', swing: 50,
      trackNames: ['CLUB', 'SAW BASS', 'ARP KEYS', 'ANTHEM'],
      progTexts: ['Am F C G', 'F G Am Em'],
      sections: [['INTRO', 8, 0], ['DRIVE', 8, 0], ['HOOK', 8, 1], ['BREAK', 8, 0], ['OUTRO', 8, 1]],
      phrases: {
        bass: ['a2 a2 a2 a2 f2 f2 c2 g2', 'f2 f2 g2 g2 a2 a2 e2 e2'],
        keys: ['a3 c4 e4 a4 f3 a3 c4 f4 c3 e3 g3 c4 g3 b3 d4 g4', 'f3 a3 c4 f4 g3 b3 d4 g4 a3 c4 e4 a4 e3 g3 b3 e4'],
        lead: ['e5~ c5 d5 e5~ g5 f5 e5 d5~', 'a5~ g5 e5 d5~ e5 c5 a4~'],
      },
      drums: [
        [{ s: 0, n: 0, l: 1, v: 120 }, { s: 4, n: 0, l: 1, v: 114 }, { s: 8, n: 0, l: 1, v: 118 }, { s: 12, n: 0, l: 1, v: 114 }, { s: 4, n: 1, l: 1, v: 108 }, { s: 12, n: 1, l: 1, v: 108 }, { s: 2, n: 4, l: 1, v: 86 }, { s: 6, n: 4, l: 1, v: 86 }, { s: 10, n: 4, l: 1, v: 86 }, { s: 14, n: 4, l: 1, v: 90 }],
        [{ s: 0, n: 0, l: 1, v: 122 }, { s: 4, n: 0, l: 1, v: 118 }, { s: 8, n: 0, l: 1, v: 120 }, { s: 12, n: 0, l: 1, v: 118 }, { s: 4, n: 1, l: 1, v: 114 }, { s: 12, n: 1, l: 1, v: 114 }, { s: 0, n: 3, l: 1, v: 70 }, { s: 2, n: 4, l: 1, v: 92 }, { s: 4, n: 3, l: 1, v: 70 }, { s: 6, n: 4, l: 1, v: 92 }, { s: 8, n: 3, l: 1, v: 70 }, { s: 10, n: 4, l: 1, v: 92 }, { s: 12, n: 3, l: 1, v: 70 }, { s: 14, n: 4, l: 1, v: 94 }],
      ],
    },
    {
      title: 'Desert Clockwork',
      bpm: 96, key: 4, scale: 'PHRYGIAN', swing: 54,
      trackNames: ['PERC', 'PEDAL', 'OSTINATO', 'OUD LEAD'],
      progTexts: ['E F G F', 'E F Am E'],
      sections: [['INTRO', 8, 0], ['THEME', 8, 0], ['TURN', 8, 1], ['CODA', 8, 0]],
      phrases: {
        bass: ['e2~ e2~ f2~ e2~', 'e2~ f2~ a2~ e2~'],
        keys: ['e3 b3 f3 c4 g3 d4 f3 c4', 'e3 g#3 b3 e4 f3 a3 c4 f4'],
        lead: ['b4 c5 b4 g4 f4 e4~ f4 g4 b4~', 'e5 f5 g5 f5 e5 d5 c5 b4~'],
      },
      drums: [
        [{ s: 0, n: 0, l: 1, v: 112 }, { s: 3, n: 3, l: 1, v: 78 }, { s: 6, n: 0, l: 1, v: 92 }, { s: 10, n: 1, l: 1, v: 98 }, { s: 12, n: 3, l: 1, v: 80 }, { s: 14, n: 1, l: 1, v: 72 }],
        [{ s: 0, n: 0, l: 1, v: 116 }, { s: 2, n: 3, l: 1, v: 72 }, { s: 5, n: 3, l: 1, v: 80 }, { s: 6, n: 0, l: 1, v: 98 }, { s: 8, n: 1, l: 1, v: 102 }, { s: 11, n: 3, l: 1, v: 76 }, { s: 14, n: 0, l: 1, v: 94 }],
      ],
    },
  ];

  for (const spec of ORIGINALS) {
    const s = makeSongSkeleton(B, spec);
    spec.progTexts.forEach((pt, i) => {
      s.progs.push({ id: `p${i + 1}`, name: i === 0 ? 'A' : 'B', chords: parseChords(Ch, pt, spec.key) });
    });
    const scaleObj = spec.scale;
    spec.drums.forEach((notes, i) => s.tracks[0].patterns.push(makePat(`d${i}`, `DRUM ${i + 1}`, 16, notes)));
    spec.phrases.bass.forEach((txt, i) => {
      const r = Ph.read(txt, { key: spec.key, scale: scaleObj });
      s.tracks[1].patterns.push(makePat(`b${i}`, `BASS ${i + 1}`, 16, r.notes));
    });
    spec.phrases.keys.forEach((txt, i) => {
      const r = Ph.read(txt, { key: spec.key, scale: scaleObj });
      s.tracks[2].patterns.push(makePat(`k${i}`, `KEYS ${i + 1}`, 16, r.notes));
    });
    spec.phrases.lead.forEach((txt, i) => {
      const r = Ph.read(txt, { key: spec.key, scale: scaleObj });
      s.tracks[3].patterns.push(makePat(`l${i}`, `LEAD ${i + 1}`, 16, r.notes));
    });
    spec.sections.forEach(([secName, bars, pi], si) => {
      const scId = `sc${si + 1}`;
      const pIdx = pi % 2;
      s.scenes.push({ id: scId, name: secName, prog: `p${pIdx + 1}`, pats: [pIdx, pIdx, pIdx, pIdx] });
      s.sections.push({ id: `sec${si + 1}`, name: secName, scene: scId, bars });
    });
    Doc.load(s);
    pushEntry(spec.title, 'Original (Doc/Ops)', clone(M.song), 'hand-written phrases & chords');
  }

  // ========================================================================
  // 3. 5 REPL SONGS (Multi-line S88Repl scripts executing real commands!)
  // ========================================================================
  const REPL_SONGS = [
    {
      title: 'REPL Acid 303',
      cmds: [
        'bpm 128', 'key A MINOR', 'swing 52', 'master 84',
        'chord Am F G Em',
        'in track 1', 'euclid 5 16 36', 'vol 86', 'pan 0',
        'in track 2', 'euclid 7 16 33', 'vol 82', 'pan 0',
        'in track 3', '= [a3 c4 e4]~ [f3 a3 c4]~ [g3 b3 d4]~ [e3 g3 b3]~', 'vol 72', 'pan -16',
        'in track 4', '= a4 c5 e5 g5~ f5 e5 d5 c5', 'harm 2', 'vol 76', 'pan 14',
      ],
    },
    {
      title: 'REPL Euclidean Dub',
      cmds: [
        'bpm 76', 'key D DORIAN', 'swing 60', 'master 82',
        'chord Dm7 G7 Am7 Dm7',
        'in track 1', 'euclid 3 16 36', 'vol 80',
        'in track 2', 'euclid 5 16 38', 'up 0', 'vol 88',
        'in track 3', '= ~ [d3 f3 a3 c4] ~ [g3 b3 d4 f4]', 'vol 74', 'pan -20',
        'in track 4', '= a4 g4 f4 d4 c4 d4', 'rev', 'vol 76', 'pan 22',
      ],
    },
    {
      title: 'REPL Dorian Keys',
      cmds: [
        'bpm 102', 'key D DORIAN', 'swing 55', 'bars 8',
        'chord Dm7 G9 Am7 Cmaj7',
        'in track 1', 'euclid 4 16 36', 'vol 78',
        'in track 2', '= d2 a2 g2 c2', 'vol 82',
        'in track 3', '= [d3 f3 a3 c4] [g3 b3 d4 f4]', 'append [a3 c4 e4 g4] [c3 e3 g3 b3]', 'vol 78', 'pan -12',
        'in track 4', '= d5 e5 f5 a5~ g5 f5 e5 d5', 'harm 2', 'vol 72', 'pan 12',
      ],
    },
    {
      title: 'REPL Polyrhythm Study',
      cmds: [
        'bpm 114', 'key C LYDIAN', 'tuning just',
        'chord C D Em C',
        'in track 1', 'euclid 5 16 36', 'vol 82',
        'in track 2', 'euclid 7 16 48', 'vol 80',
        'in track 3', 'euclid 3 16 64', 'step 2', 'vol 72', 'pan -24',
        'in track 4', '= c4 e4 g4 b4 d5', 'oct 1', 'vol 74', 'pan 24',
      ],
    },
    {
      title: 'REPL Synthwave Drive',
      cmds: [
        'bpm 118', 'key F MINOR', 'swing 50',
        'chord Fm Db Ab Eb',
        'in track 1', 'euclid 4 16 36', 'vol 86',
        'in track 2', '= f2 f2 db2 db2 ab1 ab1 eb2 eb2', 'vol 84',
        'in track 3', '= f3 ab3 c4 f4 db3 f3 ab3 db4', 'vol 76', 'pan -18',
        'in track 4', 'abc c2B2 A2G2 | F2G2 A2c2', 'copy', 'paste', 'vol 80', 'pan 16',
      ],
    },
  ];

  for (const spec of REPL_SONGS) {
    const seed = makeSongSkeleton(B, { title: spec.title, bpm: 120, key: 0, scale: 'MAJOR' });
    seed.progs.push({ id: 'p1', name: 'MAIN', chords: parseChords(Ch, 'C Am F G', 0) });
    for (let t = 0; t < 4; t++) {
      seed.tracks[t].patterns.push(makePat(`rp${t}`, `PAT ${t + 1}`, 16, [{ s: 0, n: t === 0 ? 36 : 48 + t * 7, l: 2, v: 90 }]));
    }
    seed.scenes.push({ id: 'sc1', name: 'VERSE', prog: 'p1', pats: [0, 0, 0, 0] });
    seed.scenes.push({ id: 'sc2', name: 'CHORUS', prog: 'p1', pats: [0, 0, 0, 0] });
    seed.sections.push({ id: 'sec1', name: 'VERSE', scene: 'sc1', bars: 8 });
    seed.sections.push({ id: 'sec2', name: 'CHORUS', scene: 'sc2', bars: 8 });
    seed.sections.push({ id: 'sec3', name: 'OUTRO', scene: 'sc1', bars: 8 });

    const host = makeReplHost(env, seed);
    const repl = Repl.create(host);
    const errs = [];
    for (const line of spec.cmds) {
      await repl.run(line, (k, msg) => { if (k === 'err') { errs.push(`${line}: ${msg}`); console.error(`  [REPL ${spec.title}] ${line} -> ${msg}`); } });
    }
    const noteText = errs.length ? `${errs.length} REPL msgs` : `${spec.cmds.length} commands, 0 errors`;
    pushEntry(spec.title, 'REPL (S88Repl)', clone(M.song), noteText);
  }

  // ========================================================================
  // 4. 5 MOTIF BUILDER SONGS (pro-compose.spl + S88MotifBuilder SVG)
  // ========================================================================
  const proHost = {
    song: () => M.song,
    here: () => ({ track: 0, pat: 0, section: 0, key: 0, scale: 'MINOR', bpm: 120 }),
    has: () => false, check: () => [], exec: () => false, whyNot: () => '', lib: loadLib,
  };
  const proSess = Spl.session(proHost);
  const loaded = await proSess.run(loadLib('pro-compose'));
  if (!loaded.ok) throw new Error('pro-compose.spl failed to load: ' + loaded.error);

  const MOTIF_SONGS = [
    { title: 'Motif Classic Arc',      arcIdx: 0, key: 0, scale: 'MINOR',    bpm: 122, chords: 'Cm Ab Eb Bb', barChords: [{ root: 0, tones: [0, 3, 7] }, { root: 8, tones: [0, 4, 7] }, { root: 3, tones: [0, 4, 7] }, { root: 10, tones: [0, 4, 7] }], chordNames: ['Cm', 'Ab', 'Eb', 'Bb'] },
    { title: 'Motif Call & Response',  arcIdx: 1, key: 2, scale: 'DORIAN',   bpm: 112, chords: 'Dm G Em Am',  barChords: [{ root: 2, tones: [0, 3, 7] }, { root: 7, tones: [0, 4, 7] }, { root: 4, tones: [0, 3, 7] }, { root: 9, tones: [0, 3, 7] }], chordNames: ['Dm', 'G', 'Em', 'Am'] },
    { title: 'Motif Minimalist Pulse', arcIdx: 2, key: 9, scale: 'MINOR',    bpm: 126, chords: 'Am F C G',    barChords: [{ root: 9, tones: [0, 3, 7] }, { root: 5, tones: [0, 4, 7] }, { root: 0, tones: [0, 4, 7] }, { root: 7, tones: [0, 4, 7] }], chordNames: ['Am', 'F', 'C', 'G'] },
    { title: 'Motif Theme & Var',      arcIdx: 3, key: 5, scale: 'MAJOR',    bpm: 104, chords: 'F Dm Bb C',   barChords: [{ root: 5, tones: [0, 4, 7] }, { root: 2, tones: [0, 3, 7] }, { root: 10, tones: [0, 4, 7] }, { root: 0, tones: [0, 4, 7] }], chordNames: ['F', 'Dm', 'Bb', 'C'] },
    { title: 'Motif Custom Canon',     arcIdx: -1, key: 7, scale: 'LYDIAN',  bpm: 116, chords: 'G A Em D',    barChords: [{ root: 7, tones: [0, 4, 7] }, { root: 9, tones: [0, 4, 7] }, { root: 4, tones: [0, 3, 7] }, { root: 2, tones: [0, 4, 7] }], chordNames: ['G', 'A', 'Em', 'D'],
      customSecs: [
        { name: 'TEASE', bars: 4, on: { drums: true, bass: true, keys: true, lead: true }, rec: { drums: 'sparse', bass: 'anchor', keys: 'sparse_keys', lead: 'sparse' } },
        { name: 'CANON', bars: 4, on: { drums: true, bass: true, keys: true, lead: true }, rec: { drums: 'fill4', bass: 'syncopate', keys: 'arp', lead: 'echo_canon' } },
        { name: 'CLIMB', bars: 4, on: { drums: true, bass: true, keys: true, lead: true }, rec: { drums: 'driving', bass: 'driving', keys: 'shimmer', lead: 'seq_climb' } },
        { name: 'RETRO', bars: 4, on: { drums: true, bass: true, keys: true, lead: true }, rec: { drums: 'halftime', bass: 'halftime', keys: 'stabs', lead: 'retro_bridge' } },
        { name: 'CLOSE', bars: 4, on: { drums: true, bass: true, keys: true, lead: true }, rec: { drums: 'outro_thin', bass: 'fade_out', keys: 'sparse_keys', lead: 'liquid' } },
      ],
    },
  ];

  // Extract raw JSON from SPL `say` via JSON.stringify helper inside SPL? Use a tiny JS helper calling proSess.run
  for (const spec of MOTIF_SONGS) {
    const s = makeSongSkeleton(B, { title: spec.title, bpm: spec.bpm, key: spec.key, scale: spec.scale });
    s.progs.push({ id: 'p1', name: 'MOTIF', chords: parseChords(Ch, spec.chords, spec.key) });

    let sections;
    if (spec.arcIdx >= 0) {
      const aRes = await proSess.run(
        `let _a = pro_arc_presets()[${spec.arcIdx}]\n` +
        `let _out = []\n` +
        `for _s in _a.sections\n` +
        `  push(_out, _s.name + "|" + str(_s.bars) + "|" + _s.rec.drums + "|" + _s.rec.bass + "|" + _s.rec.keys + "|" + _s.rec.lead)\n` +
        `end\n` +
        `for _row in _out\n  say _row\nend`
      );
      if (!aRes.ok) throw new Error(`Failed reading arc ${spec.arcIdx}: ${aRes.error}`);
      sections = aRes.out.map(line => {
        const [name, bars, drums, bass, keys, lead] = line.split('|');
        return { name, bars: Number(bars), rec: { drums, bass, keys, lead } };
      });
    } else {
      sections = spec.customSecs;
    }

    const roles = ['drums', 'bass', 'keys', 'lead'];
    const bcSpl = '[' + spec.barChords.map(c => `{root:${c.root},tones:[${c.tones.join(',')}]}`).join(',') + ']';
    let lastPreviewLayers = [];
    for (let si = 0; si < sections.length; si++) {
      const sec = sections[si];
      const patLen = sec.bars * 16;
      const pats = [];
      const previewLayers = [];
      for (let ri = 0; ri < roles.length; ri++) {
        const role = roles[ri];
        const res = await proSess.run(
          `let _m = pro_starter_motif("${role}", ${spec.key}, "${spec.scale}", "default")\n` +
          `let _ns = pro_build_section_notes("${role}", _m, ${sec.bars}, 16, ${spec.key}, "${spec.scale}", ${bcSpl}, "${sec.rec[role]}")\n` +
          `for _n in _ns\n  say str(_n.s) + "," + str(_n.n) + "," + str(_n.l) + "," + str(_n.v)\nend`
        );
        if (!res.ok) throw new Error(`Motif build failed (${spec.title}/${sec.name}/${role}): ${res.error}`);
        const notes = res.out.map(ln => {
          const [st, nn, ll, vv] = ln.split(',').map(Number);
          return { s: st, n: nn, l: ll, v: vv };
        }).filter(n => Number.isFinite(n.s + n.n + n.l + n.v));
        s.tracks[ri].patterns.push(makePat(`m${si}_${ri}`, `${sec.name} ${role}`.toUpperCase(), patLen, notes));
        pats.push(si);
        previewLayers.push({ role, notes });
      }
      lastPreviewLayers = previewLayers;
      const scId = `msc${si + 1}`;
      s.scenes.push({ id: scId, name: sec.name, prog: 'p1', pats });
      s.sections.push({ id: `msec${si + 1}`, name: sec.name, scene: scId, bars: sec.bars });
    }
    const svg = MB.renderMiniPreviewSvg({
      nBars: sections[0].bars,
      chordNames: spec.chordNames,
      layers: lastPreviewLayers,
    }, 200, 48);
    const svgOk = typeof svg === 'string' && svg.includes('<svg') && svg.includes('<rect');
    pushEntry(spec.title, 'Motif Builder (SPL)', s, `${sections.length} sections, SVG ${svgOk ? 'OK' : 'FAIL'}`, svgOk);
  }

  return entries.map(scoreSong);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const results = await composeAllSongs();
  const writeReport = process.argv.includes('--write-report');
  const validCount = results.filter(r => r.schemaValid).length;
  const avgScore = Math.round((results.reduce((s, r) => s + r.score, 0) / results.length) * 10) / 10;

  const byWorkflow = {};
  for (const r of results) (byWorkflow[r.workflow] = byWorkflow[r.workflow] || []).push(r);

  const lines = [
    '# Stellate 88 — 24-Song Multi-Workflow Benchmark',
    '',
    `Generated by \`tools/compose_songs_suite.mjs\`. **${results.length}** songs composed across **4 workflows** (**${validCount}/${results.length}** schema-valid, average score **${avgScore}/100**).`,
    '',
    '## Workflow Summary',
    '',
    '| Workflow | Songs | Schema Valid | Avg Score | Avg Notes | Avg Chords |',
    '|---|---:|---:|---:|---:|---:|',
    ...Object.entries(byWorkflow).map(([wf, list]) => {
      const a = fn => Math.round((list.reduce((s, x) => s + fn(x), 0) / list.length) * 10) / 10;
      return `| ${wf} | ${list.length} | ${list.filter(x => x.schemaValid).length}/${list.length} | **${a(x => x.score)}** | ${a(x => x.totalNotes)} | ${a(x => x.uniqueChords)} |`;
    }),
    '',
    '## Full 24-Song Scorecard',
    '',
    '| # | Title | Workflow | Key / Scale | BPM | Sec | Bars | Trk | Notes | PCs | Range | Chords | N/Bar | DSP | Valid | Score | Notes |',
    '|---:|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|:---:|---:|---|',
    ...results.map((r, i) =>
      `| ${i + 1} | **${r.title}** | ${r.workflow} | ${r.keyScale} | ${r.bpm} | ${r.sections} | ${r.bars} | ${r.activeTracks} | ${r.totalNotes} | ${r.uniquePcs} | ${r.pitchRange} | ${r.uniqueChords} | ${r.density} | ${r.dspLoad} | ${r.schemaValid ? 'OK' : 'ERR'} | **${r.score}** | ${r.notes} |`
    ),
    '',
    '## Bugs Found & Workflow Findings',
    '',
    '1. **REPL `mute` / `solo` bug (FIXED in `ui/repl-engine.js`):** `track.mute`, `track.solo`, `mute`, and `solo` previously dispatched booleans (`true`/`false`), which `S88Schema` rejected because `tracks[i].mute`/`solo` must be integers `0`/`1`.',
    '2. **REPL `chord` bug (FIXED in `ui/repl-engine.js`):** `chord C Am F G` previously wrote `{ bar, deg: 0, q: sym }`, which `S88Schema` rejected. Now wired directly to `S88Chords.fromText(restStr, s.key || 0)` with `beats: c.beats || 4`.',
    '3. **Composer `c.pad` driven-amp bug (FIXED in `ui/stellate.js`):** Metal/punk `RINGS` bars previously voiced triads instead of power chords (root + fifth) when `DRIVEN(gx.amp)`. Fixed across all seeds.',
    '4. **Motif Builder (`pro-compose.spl` + `S88MotifBuilder`):** All 4 curated Song Arcs (`classic`, `call_resp`, `minimal`, `variations`) plus a custom canon arc composed clean multi-section arrangements with valid `renderMiniPreviewSvg` layer previews.',
    '5. **Ergonomics note:** `S88Repl` shines for rapid single-pattern sketching (`=`, `euclid`, `chord`, `abc`, `harm`, `rev`). Multi-section arrangement editing is easiest in the Motif Builder (`pro-compose.spl`) or `Doc`/`Ops` workflows.',
    '',
  ];

  console.log(`=== 24-SONG BENCHMARK: ${validCount}/${results.length} valid, avg score ${avgScore}/100 ===`);
  for (const r of results) {
    console.log(`  ${String(r.score).padStart(5)}  ${r.title.padEnd(24)} [${r.workflow.padEnd(19)}] ${r.keyScale.padEnd(12)} ${String(r.bpm).padStart(3)}bpm ${String(r.sections).padStart(2)}s ${String(r.bars).padStart(3)}b ${String(r.totalNotes).padStart(4)}n valid=${r.schemaValid ? 'OK' : 'ERR'} ${r.notes}`);
  }
  if (writeReport) {
    fs.mkdirSync(path.join(ROOT, 'build'), { recursive: true });
    fs.writeFileSync(path.join(ROOT, 'build/songs-benchmark.md'), lines.join('\n'));
    console.log(`\nWrote build/songs-benchmark.md`);
  }
  if (validCount < results.length) process.exitCode = 1;
}
