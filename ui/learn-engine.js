// STELLATE 88 — Native Minimal Learn Engine (FUX Counterpoint, Courses, Studios, Ear Lab, Manual)
// Uses pure JS rule checkers: window.S88Counterpoint, S88Harmony, S88Bass, S88Drums + S88Abc.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;

const LETTERS_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const ABC_NAMES = ['C', '^C', 'D', '^D', 'E', 'F', '^F', 'G', '^G', 'A', '^A', 'B'];
const NOTE_BASE = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const DRUM_PAD_ORDER = 'KSCHOTRB';
const DRUM_PAD_NAMES = ['KICK', 'SNARE', 'CLAP', 'HAT', 'OPEN', 'TOM', 'RIM', 'BELL'];
const DRUM_FEEL = {
  X: { v: 120, a: 1 },
  x: { v: 96 },
  s: { v: 64 },
  g: { v: 36 },
  l: { v: 64, o: 30 },
  r: { v: 80, r: 3 },
};
const FUX_GRAIN = { 1: 8, 2: 4, 3: 2, 4: 4, 5: 2 };
const FUX_TAG = {
  dissonance: 'CLASH',
  parallel: 'PARALLEL',
  hidden: 'HIDDEN',
  unison: 'UNISON',
  cross: 'CROSSED',
  begin: 'START',
  end: 'END',
  cadence: 'CADENCE',
  repeat: 'REPEAT',
  leap: 'LEAP',
  recover: 'STEP BACK',
  leaps: 'LEAPS',
  range: 'RANGE',
  apart: 'TOO FAR',
  key: 'KEY',
  suspension: 'RESOLVE',
  count: 'NOTES',
  get rhythm() { return msg('lesson-text-tag-notes'); },
};
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];
const MINOR_SCALE = [0, 2, 3, 5, 7, 8, 10];
const ROMAN_NUMS = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'];
const STORAGE_KEY = 's88.learn.fux';

// Paired 1:1 with ui/spl/studios/fux.spl and ui/spl/courses/counterpoint.spl
const FUX_LESSON = [
  { phase: 1, show: true, get goal() { return msg('lesson-text-hear-the-intervals'); }, get ask() { return msg('lesson-text-tap-one-note-above-each-grey'); }, get recap() { return msg('lesson-text-thirds-sixths-and-octaves-are-at'); } },
  { phase: 2, show: true, get goal() { return msg('lesson-text-write-note-against-note'); }, get ask() { return msg('lesson-text-one-note-in-each-bar-start'); }, get recap() { return msg('lesson-text-first-species-one-note-against-each'); } },
  { phase: 3, show: true, get goal() { return msg('lesson-text-move-against-the-cantus'); }, get ask() { return msg('lesson-text-one-bar-is-marked-move-its'); }, get recap() { return msg('lesson-text-contrary-motion-keeps-two-voices-apart'); } },
  { phase: 4, show: true, get goal() { return msg('lesson-text-avoid-parallel-perfects'); }, get ask() { return msg('lesson-text-two-perfect-intervals-come-in-a'); }, get recap() { return msg('lesson-text-two-fifths-or-octaves-in-a'); } },
  { phase: 5, show: true, get goal() { return msg('lesson-text-write-two-against-one'); }, get ask() { return msg('lesson-text-two-notes-in-each-bar-the'); }, get recap() { return msg('lesson-text-second-species-the-beat-agrees-and'); } },
  { phase: 6, show: true, get goal() { return msg('lesson-text-write-four-against-one'); }, get ask() { return msg('lesson-text-four-notes-in-each-bar-land'); }, get recap() { return msg('lesson-text-third-species-steps-carry-the-clashes'); } },
  { phase: 7, show: true, get goal() { return msg('lesson-text-hold-and-resolve'); }, get ask() { return msg('lesson-text-tap-halfway-through-each-bar-the'); }, get recap() { return msg('lesson-text-fourth-species-a-held-clash-falls'); } },
  { phase: 8, show: true, get goal() { return msg('lesson-text-mix-the-rhythms'); }, get ask() { return msg('lesson-text-tap-where-each-note-starts-mix'); }, get recap() { return msg('lesson-text-fifth-species-variety-in-the-line'); } },
  { phase: 9, show: false, get goal() { return msg('lesson-text-write-your-own-piece'); }, get ask() { return msg('lesson-text-write-your-own-line-in-any'); }, get recap() { return msg('lesson-text-you-wrote-a-two-voice-piece'); } },
];

// Guided CHORDS studio (from ui/spl/studios/chords.spl)
const CHORDS_STUDIO_STEPS = [
  { get goal() { return msg('lesson-text-home'); }, get ask() { return msg('lesson-text-every-key-has-a-home-chord'); }, want: ['I'], ends: [], get recap() { return msg('lesson-text-i-is-home-a-song-can'); } },
  { get goal() { return msg('lesson-text-away-and-home'); }, get ask() { return msg('lesson-text-tap-i-iv-v-then-i'); }, want: ['I', 'IV', 'V', 'I'], ends: [], get recap() { return msg('lesson-text-iv-steps-away-v-pulls-hard'); } },
  { get goal() { return msg('lesson-text-four-chords-of-pop'); }, get ask() { return msg('lesson-text-tap-i-v-vi-iv-the'); }, want: ['I', 'V', 'vi', 'IV'], ends: [], get recap() { return msg('lesson-text-vi-is-the-minor-one-the'); } },
  { get goal() { return msg('lesson-text-start-sad'); }, get ask() { return msg('lesson-text-tap-vi-iv-i-v-the'); }, want: ['vi', 'IV', 'I', 'V'], ends: [], get recap() { return msg('lesson-text-the-same-chords-in-another-order'); } },
  { get goal() { return msg('lesson-text-the-fifties'); }, get ask() { return msg('lesson-text-tap-i-vi-iv-v-the'); }, want: ['I', 'vi', 'IV', 'V'], ends: [], get recap() { return msg('lesson-text-a-whole-decade-of-slow-dances'); } },
  { get goal() { return msg('lesson-text-your-own'); }, get ask() { return msg('lesson-text-tap-four-chords-of-your-own'); }, want: ['', '', '', ''], ends: ['I', 'V'], get recap() { return msg('lesson-text-ending-on-v-asks-a-question'); } },
];

// Guided FORM studio (from ui/spl/studios/form.spl)
const FORM_STUDIO_STEPS = [
  { get goal() { return msg('lesson-text-start'); }, get ask() { return msg('lesson-text-a-song-starts-by-setting-the'); }, example: ['INTRO'], rules: [{ first: 'INTRO' }], get recap() { return msg('lesson-text-the-intro-tells-you-where-you'); } },
  { get goal() { return msg('lesson-text-a-verse-then-the-chorus'); }, get ask() { return msg('lesson-text-tap-verse-then-chorus-the-verse'); }, example: ['INTRO', 'VERSE', 'CHORUS'], rules: [{ prefix: ['INTRO', 'VERSE', 'CHORUS'] }], get recap() { return msg('lesson-text-the-verse-is-thinner-and-changes'); } },
  { get goal() { return msg('lesson-text-say-it-again'); }, get ask() { return msg('lesson-text-tap-verse-then-chorus-again-the'); }, example: ['INTRO', 'VERSE', 'CHORUS', 'VERSE', 'CHORUS'], rules: [{ prefix: ['INTRO', 'VERSE', 'CHORUS'] }, { twice: 'VERSE' }, { twice: 'CHORUS' }], get recap() { return msg('lesson-text-repetition-is-the-hook-by-the'); } },
  { get goal() { return msg('lesson-text-somewhere-new'); }, get ask() { return msg('lesson-text-tap-bridge-then-chorus-somewhere-the'); }, example: ['INTRO', 'VERSE', 'CHORUS', 'VERSE', 'CHORUS', 'BRIDGE', 'CHORUS'], rules: [{ twice: 'CHORUS' }, { before: ['BRIDGE', 'CHORUS'] }], get recap() { return msg('lesson-text-the-bridge-is-new-chords-and'); } },
  { get goal() { return msg('lesson-text-the-end'); }, get ask() { return msg('lesson-text-tap-outro-to-finish-and-hear'); }, example: ['INTRO', 'VERSE', 'CHORUS', 'VERSE', 'CHORUS', 'BRIDGE', 'CHORUS', 'OUTRO'], rules: [{ first: 'INTRO' }, { last: 'OUTRO' }, { min: 8 }], get recap() { return msg('lesson-text-intro-verse-chorus-verse-chorus-bridge'); } },
];

// Guided Ear Studio stages (from ui/spl/studios/ear.spl)
const EAR_STAGES = [
  {
    get title() { return msg('lesson-text-up-or-down'); },
    get goal() { return msg('lesson-text-up-or-down'); },
    get ask() { return msg('lesson-text-two-notes-up-or-down'); },
    need: 4,
    get recap() { return msg('lesson-text-a-melody-is-notes-going-up'); },
    choices: [
      { get label() { return msg('lesson-text-answer-up'); }, alts: [[0, 2], [0, 4], [0, 7], [0, 12]] },
      { get label() { return msg('lesson-text-answer-down'); }, alts: [[2, 0], [4, 0], [7, 0], [12, 0]] },
    ],
  },
  {
    get title() { return msg('lesson-text-kick-snare-or-hat'); },
    get goal() { return msg('lesson-text-kick-snare-or-hat'); },
    get ask() { return msg('lesson-text-one-drum-each-time-tap-kick'); },
    need: 4,
    get recap() { return msg('lesson-text-the-kick-is-low-and-round'); },
    choices: [
      { get label() { return msg('lesson-text-answer-kick'); }, pad: 0 },
      { get label() { return msg('lesson-text-answer-snare'); }, pad: 1 },
      { get label() { return msg('lesson-text-answer-hat'); }, pad: 3 },
    ],
  },
  {
    get title() { return msg('lesson-text-major-or-minor'); },
    get goal() { return msg('lesson-text-major-or-minor'); },
    get ask() { return msg('lesson-text-one-chord-each-time-bright-is'); },
    need: 5,
    get recap() { return msg('lesson-text-major-sounds-bright-minor-darker-the'); },
    choices: [
      { get label() { return msg('lesson-text-answer-major'); }, together: true, alts: [[0, 4, 7]] },
      { get label() { return msg('lesson-text-answer-minor'); }, together: true, alts: [[0, 3, 7]] },
    ],
  },
  {
    get title() { return msg('lesson-text-how-far-apart'); },
    get goal() { return msg('lesson-text-how-far-apart'); },
    get ask() { return msg('lesson-text-two-notes-each-time-tap-octave'); },
    need: 5,
    get recap() { return msg('lesson-text-an-octave-is-the-same-note'); },
    choices: [
      { get label() { return msg('lesson-text-answer-octave'); }, alts: [[0, 12]] },
      { get label() { return msg('lesson-text-answer-fifth'); }, alts: [[0, 7]] },
      { get label() { return msg('lesson-text-answer-third'); }, alts: [[0, 4]] },
    ],
  },
  {
    get title() { return msg('lesson-text-three-chords'); },
    get goal() { return msg('lesson-text-three-chords'); },
    get ask() { return msg('lesson-text-one-chord-each-time-tap-major'); },
    need: 5,
    get recap() { return msg('lesson-text-a-seventh-is-a-major-chord'); },
    choices: [
      { get label() { return msg('lesson-text-answer-major'); }, together: true, alts: [[0, 4, 7]] },
      { get label() { return msg('lesson-text-answer-minor'); }, together: true, alts: [[0, 3, 7]] },
      { get label() { return msg('lesson-text-answer-seventh'); }, together: true, alts: [[0, 4, 7, 10]] },
    ],
  },
  {
    get title() { return msg('lesson-text-major-or-minor-scale'); },
    get goal() { return msg('lesson-text-major-or-minor-scale'); },
    get ask() { return msg('lesson-text-a-scale-going-up-tap-major'); },
    need: 4,
    get recap() { return msg('lesson-text-the-same-idea-as-chords-stretched'); },
    choices: [
      { get label() { return msg('lesson-text-answer-major'); }, alts: [[0, 2, 4, 5, 7, 9, 11, 12]] },
      { get label() { return msg('lesson-text-answer-minor'); }, alts: [[0, 2, 3, 5, 7, 8, 10, 12]] },
    ],
  },
];

// ============================================================================
// PURE UTILITIES & PARSERS
// ============================================================================
function pc(n) { return ((Math.round(n) % 12) + 12) % 12; }
function noteName(n) {
  const m = Math.round(n);
  return LETTERS_SHARP[pc(m)] + (Math.floor(m / 12) - 1);
}
function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
function parsePitch(tok) {
  const m = /^([a-gA-G])([#b]?)(-?\d)$/.exec(String(tok || '').trim());
  if (!m) return null;
  const base = NOTE_BASE[m[1].toLowerCase()];
  if (base == null) return null;
  const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  return (parseInt(m[3], 10) + 1) * 12 + base + acc;
}
function scaleOf(key, scale) {
  const P = root.S88Phrase;
  if (P && typeof P.scaleOf === 'function') {
    try {
      const r = P.scaleOf(pc(key || 0), String(scale || 'MAJOR'));
      if (Array.isArray(r) && r.length) return r;
    } catch (_) {}
  }
  const st = /MINOR|AEOLIAN/i.test(String(scale || '')) ? MINOR_SCALE : MAJOR_SCALE;
  return st.map(i => pc((key || 0) + i));
}

// Mirror of ui/spl/libraries/notes.spl parse_line()
function parseLine(text, unit) {
  const u = Math.max(0.25, Number(unit) || 8);
  const out = [];
  let at = 0;
  const words = String(text || '').trim().split(/\s+/);
  for (const w of words) {
    if (!w) continue;
    const accent = w.includes('!');
    const slide = w.includes('^');
    const bare = w.replace(/[!^]/g, '');
    let l = u;
    const parts = bare.split('/');
    if (parts.length > 1) {
      const d = Number(parts[1]);
      if (d > 0) l = u / d;
    }
    const times = parts[0].split(/[@*]/); // (c4@3 three units long, as in a phrase; c4*3 is read the same here)
    if (times.length > 1) {
      const mult = Number(times[1]);
      if (mult > 0) l = u * mult;
    }
    const rawNames = times[0].split(',').filter(Boolean);
    const rest = rawNames.length === 1 && rawNames[0] === '~';
    out.push({ s: Math.round(at), l: Math.max(1, Math.round(l)), names: rawNames, rest, accent, slide });
    at += l;
  }
  return out;
}

function voiceNotes(text, unit, vel = 96) {
  const out = [];
  for (const w of parseLine(text, unit)) {
    if (w.rest) continue;
    const n = parsePitch(w.names[0]);
    if (n == null) continue;
    const o = { s: w.s, n, l: w.l, v: vel };
    if (w.accent) o.a = 1;
    if (w.slide) o.g = 1;
    out.push(o);
  }
  return out;
}

function choraleNotes(text, unit) {
  const low = [];
  const high = [];
  for (const w of parseLine(text, unit)) {
    if (w.rest) continue;
    w.names.forEach((nm, vi) => {
      const n = parsePitch(nm);
      if (n == null) return;
      const o = { s: w.s, n, l: w.l, v: 90 };
      if (vi < 2) low.push(o);
      else high.push(o);
    });
  }
  return { low, high, all: low.concat(high) };
}

function parseChordSym(sym) {
  const s = String(sym || '').trim();
  const m = /^([a-gA-G])([#b]?)(.*)$/.exec(s);
  if (!m) return { root: 0, q: 'MAJ', tones: [0, 4, 7], name: 'C' };
  const base = NOTE_BASE[m[1].toLowerCase()] || 0;
  const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  const r = pc(base + acc);
  const kind = root.S88Chords?.parseKind?.(m[3]);
  if (kind) {
    const ivs = root.S88.chordTones(kind);
    return { root: r, q: kind, tones: ivs.map(x => pc(r + x)), ivs, name: m[1].toUpperCase() + m[2] + root.S88Chords.suffix(kind) };
  }
  const rest = m[3].toLowerCase();
  let q = 'MAJ';
  let ivs = [0, 4, 7];
  if (rest === 'maj7') { q = 'MAJ7'; ivs = [0, 4, 7, 11]; }
  else if (rest === 'm7') { q = 'M7'; ivs = [0, 3, 7, 10]; }
  else if (rest === 'm') { q = 'MIN'; ivs = [0, 3, 7]; }
  else if (rest === '7') { q = '7'; ivs = [0, 4, 7, 10]; }
  else if (rest === 'dim' || rest === 'o') { q = 'DIM'; ivs = [0, 3, 6]; }
  else if (rest === 'dim7') { q = 'DIM7'; ivs = [0, 3, 6, 9]; }
  else if (rest === 'm7b5') { q = 'M7B5'; ivs = [0, 3, 6, 10]; }
  else if (rest === 'aug' || rest === '+') { q = 'AUG'; ivs = [0, 4, 8]; }
  const label = m[1].toUpperCase() + (m[2] === '#' ? '#' : m[2] === 'b' ? 'b' : '') + (rest === 'm' ? 'm' : rest);
  return { root: r, q, tones: ivs.map(x => pc(r + x)), ivs, name: label };
}

function parseChanges(text) {
  const tokens = String(text || '').trim().split(/\s+/).filter(Boolean);
  const chords = [];
  const notes = [];
  tokens.forEach((tok, i) => {
    const c = parseChordSym(tok);
    chords.push({ s: i * 16, l: 16, root: c.root, tones: c.tones, name: c.name });
    c.ivs.forEach(iv => notes.push({ s: i * 16, n: 48 + c.root + iv, l: 16, v: 72 }));
  });
  return { chords, notes };
}

// Mirror of ui/spl/libraries/writing.spl groove()
function parseDrumGrid(objStr) {
  const out = [];
  const re = /([A-Z])\s*:\s*"([^"]*)"/g;
  let m;
  while ((m = re.exec(String(objStr || ''))) !== null) {
    const pad = DRUM_PAD_ORDER.indexOf(m[1]);
    if (pad < 0) continue;
    const raw = m[2].replace(/\|/g, '');
    if (!raw.length) continue;
    let full = raw;
    while (full.length < 64) full += raw;
    for (let s = 0; s < 64; s++) {
      const ch = full[s];
      const spec = DRUM_FEEL[ch];
      if (!spec) continue;
      const o = { s, n: pad, l: 1, v: spec.v };
      if (spec.a) o.a = spec.a;
      if (spec.o) o.o = spec.o;
      if (spec.r) o.r = spec.r;
      out.push(o);
    }
  }
  return out.sort((a, b) => a.s - b.s || a.n - b.n);
}

function evalStrExpr(expr, vars) {
  const s = String(expr || '').trim();
  if (!s.includes('+')) {
    if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
      return s.slice(1, -1).replace(/\\"/g, '"');
    }
    return Object.prototype.hasOwnProperty.call(vars, s) ? String(vars[s]) : s;
  }
  return s.split('+').map(part => evalStrExpr(part, vars)).join('');
}

function splitTopArgs(argStr) {
  const args = [];
  let cur = '';
  let depth = 0;
  let inQ = '';
  for (let i = 0; i < argStr.length; i++) {
    const ch = argStr[i];
    if (inQ) {
      cur += ch;
      if (ch === '\\' && i + 1 < argStr.length) { cur += argStr[++i]; continue; }
      if (ch === inQ) inQ = '';
      continue;
    }
    if (ch === '"' || ch === "'") { inQ = ch; cur += ch; continue; }
    if (ch === '{' || ch === '[' || ch === '(') { depth++; cur += ch; continue; }
    if (ch === '}' || ch === ']' || ch === ')') { depth--; cur += ch; continue; }
    if (ch === ',' && depth === 0) { args.push(cur.trim()); cur = ''; continue; }
    cur += ch;
  }
  if (cur.trim()) args.push(cur.trim());
  return args;
}

function parseCourseSpl(id, text) {
  const vars = {};
  const course = {
    id: String(id || 'counterpoint'),
    title: String(id || '').toUpperCase(),
    voices: [1, 2, 3, 5],
    bpm: 80,
    swing: 50,
    key: 0,
    scale: 'MAJOR',
    phases: [],
  };
  let cur = null;
  let mode = 'pre'; // pre | lead | example | task | answer
  let phaseBpm = course.bpm;
  let phaseSwing = course.swing;
  let phaseScale = course.scale;
  let phaseKey = course.key;

  const ensureVoices = () => course.voices;
  const lines = String(text || '').replace(/\r/g, '').split('\n');
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const focusM = /^#\s*@focus\s+(.+)$/.exec(line);
    if (focusM && cur) { cur.focus = focusM[1].trim(); continue; }
    if (line.startsWith('#')) continue;

    const letM = /^let\s+([a-zA-Z_]\w*)\s*=\s*(.+)$/.exec(line);
    if (letM) {
      vars[letM[1]] = evalStrExpr(letM[2], vars);
      continue;
    }
    const bpmM = /^song\.bpm\s+value\s*=\s*(\d+)/.exec(line);
    if (bpmM) {
      const v = parseInt(bpmM[1], 10);
      if (cur) cur.bpm = v; else { course.bpm = v; phaseBpm = v; }
      continue;
    }
    const swM = /^song\.swing\s+value\s*=\s*(\d+)/.exec(line);
    if (swM) {
      const v = parseInt(swM[1], 10);
      if (cur) cur.swing = v; else { course.swing = v; phaseSwing = v; }
      continue;
    }
    const keyM = /^song\.key\s+value\s*=\s*(\d+)/.exec(line);
    if (keyM) {
      const v = parseInt(keyM[1], 10);
      if (cur) cur.key = v; else { course.key = v; phaseKey = v; }
      continue;
    }
    const scM = /^song\.scale\s+value\s*=\s*"([^"]+)"/.exec(line);
    if (scM) {
      if (cur) cur.scale = scM[1]; else { course.scale = scM[1]; phaseScale = scM[1]; }
      continue;
    }

    const callM = /^([a-zA-Z_]\w*)\((.*)\)$/.exec(line);
    if (!callM) continue;
    const fn = callM[1];
    const args = splitTopArgs(callM[2]);

    if (fn === 'course') { course.title = evalStrExpr(args[0], vars); continue; }
    if (fn === 'voices' && args.length === 4) { course.voices = args.map(a => parseInt(a, 10)); continue; }
    if (fn === 'phase') {
      const idx = course.phases.length;
      cur = {
        idx,
        title: evalStrExpr(args[0], vars),
        focus: '',
        bpm: phaseBpm,
        swing: phaseSwing,
        key: phaseKey,
        scale: phaseScale,
        cards: [],
        cues: [],
        guide: null,
        task: '',
        check: 0,
        wrongExample: false,
        exampleSpecies: 0,
        unit: 8,
        // Example tracks
        exCf: [],
        exCp: [],
        exLow: [],
        exHigh: [],
        exChords: [],
        exChordNotes: [],
        exHits: [],
        // Task initial tracks
        taskCf: [],
        taskCp: [],
        taskLow: [],
        taskHigh: [],
        taskChords: [],
        taskChordNotes: [],
        taskHits: [],
        // Answer model tracks
        ansCp: [],
        ansLow: [],
        ansHigh: [],
        ansHits: [],
        ansSwing: null,
        // Alternative cantus options (counterpoint)
        choices: [],
        // Unified preview notes
        notes: [],
        hasExample: false,
      };
      course.phases.push(cur);
      mode = 'lead';
      continue;
    }
    if (!cur) continue;

    if (fn === 'card') { cur.cards.push(evalStrExpr(args[0], vars)); continue; }
    if (fn === 'cue') { cur.cues.push(evalStrExpr(args[0], vars)); continue; }
    if (fn === 'guide') {
      cur.guide = { prompt: evalStrExpr(args[0], vars), segments: parseInt(args[1], 10) || 4, duration: parseInt(args[2], 10) || 4 };
      continue;
    }
    if (fn === 'example' || fn === 'mistake') {
      cur.wrongExample = (fn === 'mistake');
      const a0 = evalStrExpr(args[0], vars);
      cur.exampleSpecies = /^\d+$/.test(a0) ? parseInt(a0, 10) : a0;
      mode = 'example';
      continue;
    }
    if (fn === 'task') { cur.task = evalStrExpr(args[0], vars); mode = 'task'; continue; }
    if (fn === 'answer') { mode = 'answer'; continue; }
    if (fn === 'check') {
      const a0 = evalStrExpr(args[0], vars);
      cur.check = /^\d+$/.test(a0) ? parseInt(a0, 10) : a0;
      continue;
    }
    if (fn === 'cantus') {
      cur.choices.push({
        cf: evalStrExpr(args[0], vars),
        answer: evalStrExpr(args[1] || '""', vars),
        mend: evalStrExpr(args[2] || '""', vars),
      });
      continue;
    }

    const [tCf, tCp, tExCf, tExCp] = ensureVoices();
    if (fn === 'voice') {
      const tr = parseInt(args[0], 10);
      const txt = evalStrExpr(args[1], vars);
      const u = parseInt(args[2], 10) || 8;
      const ns = voiceNotes(txt, u, 96);
      if (mode === 'example') {
        if (tr === tExCf) cur.exCf = ns;
        else if (tr === tExCp) cur.exCp = ns;
      } else if (mode === 'task') {
        if (tr === tCf) { cur.taskCf = ns; cur.unit = u; }
        else if (tr === tCp) cur.taskCp = ns;
      } else if (mode === 'answer') {
        if (tr === tCp) cur.ansCp = ns;
      }
      continue;
    }
    if (fn === 'chorale') {
      const txt = evalStrExpr(args[2], vars);
      const u = parseInt(args[3], 10) || 8;
      const ch = choraleNotes(txt, u);
      if (mode === 'example') {
        cur.exLow = ch.low;
        cur.exHigh = ch.high;
      } else if (mode === 'task') {
        cur.taskLow = ch.low;
        cur.taskHigh = ch.high;
        cur.unit = u;
      } else if (mode === 'answer') {
        cur.ansLow = ch.low;
        cur.ansHigh = ch.high;
      }
      continue;
    }
    if (fn === 'changes') {
      const txt = evalStrExpr(args[1], vars);
      const parsed = parseChanges(txt);
      if (mode === 'example') {
        cur.exChords = parsed.chords;
        cur.exChordNotes = parsed.notes;
      } else if (mode === 'task') {
        cur.taskChords = parsed.chords;
        cur.taskChordNotes = parsed.notes;
      }
      continue;
    }
    if (fn === 'bassline') {
      const tr = parseInt(args[0], 10);
      const txt = evalStrExpr(args[1], vars);
      const u = parseInt(args[2], 10) || 4;
      const ns = voiceNotes(txt, u, 100);
      if (mode === 'pre') {
        // Shared drum vamp bassline — ignored for drum hits
      } else if (mode === 'example') {
        if (tr === tExCp) cur.exCp = ns;
      } else if (mode === 'task') {
        if (tr === tCp) { cur.taskCp = ns; cur.unit = u; }
      } else if (mode === 'answer') {
        if (tr === tCp) cur.ansCp = ns;
      }
      continue;
    }
    if (fn === 'groove') {
      const hits = parseDrumGrid(args.slice(1).join(','));
      if (mode === 'example') cur.exHits = hits;
      else if (mode === 'task') cur.taskHits = hits;
      else if (mode === 'answer') {
        cur.ansHits = hits;
        if (cur.swing !== phaseSwing) cur.ansSwing = cur.swing;
      }
      continue;
    }
  }

  // Handle drums phase 5 answer swing (song.swing value=62 appears inside answer())
  for (const ph of course.phases) {
    if (course.id === 'drums' && String(ph.check).endsWith(':swing') && ph.ansSwing == null) {
      ph.ansSwing = ph.swing >= 56 ? ph.swing : 62;
      ph.swing = 50;
    }
    if (course.id === 'counterpoint') {
      ph.hasExample = ph.exCf.length > 0 && ph.exCp.length > 0;
      ph.notes = ph.exCf.concat(ph.exCp);
    } else if (course.id === 'harmony') {
      ph.hasExample = ph.exLow.length > 0 || ph.exHigh.length > 0;
      ph.notes = ph.exLow.concat(ph.exHigh);
    } else if (course.id === 'bass') {
      ph.hasExample = ph.exCp.length > 0;
      ph.notes = ph.exChordNotes.concat(ph.exCp);
    } else if (course.id === 'drums') {
      ph.hasExample = ph.exHits.length > 0;
      ph.notes = ph.exHits;
    }
  }
  return course;
}

// ============================================================================
// FUX COUNTERPOINT ENGINE (ported from ui/os/app/course.js)
// ============================================================================
function speciesOf(c) {
  const CP = root.S88Counterpoint;
  if (typeof c === 'string') return (CP && CP.RULESETS && CP.RULESETS[c]) ? CP.RULESETS[c].species : 1;
  return Math.max(1, Math.min(5, Number(c) || 1));
}

function fuxPlainRule(m, sp) {
  const bar = 'Bar ' + Math.max(1, m.unit) + ': ';
  const t = String(m.text || '');
  const kind = /OCTAVE/.test(t) ? 'octaves' : /UNISON/.test(t) ? 'unisons' : 'fifths';
  switch (m.rule) {
    case 'dissonance': return /OFF THE BEAT/.test(t) ? bar + 'a clash off the beat must pass by step.' : sp > 1 ? bar + 'a clash on the beat. Make it a 3, 5, 6 or 8.' : bar + 'a clash. Pick a 3, 5, 6 or 8 above the cantus.';
    case 'parallel': return bar + 'two ' + kind + ' in a row. Move one note.';
    case 'hidden': return bar + 'both voices move one way into a 5 or 8. Go the other way.';
    case 'unison': return bar + 'a unison in the middle. Keep unisons for the ends.';
    case 'cross': return bar + 'your line dips under the cantus. Keep it above.';
    case 'begin': return 'Start on a 1, 5 or 8 above the cantus.';
    case 'end': return 'End on the same note as the cantus, or an octave above.';
    case 'cadence': return bar + 'come home by step, B up to C over D down to C.';
    case 'repeat': return sp === 4 ? bar + 'the same note struck again. Hold it over or move.' : bar + 'the same note twice. Move to another.';
    case 'leap': return bar + 'that leap is awkward to sing. Try a smaller one.';
    case 'recover': return bar + 'after a big leap, step back the other way.';
    case 'leaps': return bar + 'too many leaps in a row. Move by step.';
    case 'range': return 'Your line spans more than a tenth. Bring it closer.';
    case 'apart': return bar + 'the voices are more than a twelfth apart.';
    case 'key': return bar + 'that note is not in the key.';
    case 'suspension': return bar + 'a held clash must fall a step to a 3 or 6.';
    case 'count':
    case 'rhythm': return /MIX AT LEAST/.test(t) ? 'Mix the lengths: some quarters, some halves.' : /LAST NOTE|AT THE END/.test(t) ? 'Put one long note in the last bar.' : bar + 'fill each place in this bar.';
    default: return bar + t.charAt(0) + t.slice(1).toLowerCase().replace(/: /g, '. ').replace(/\.?$/, '.');
  }
}

function getFuxPair(phase, pickIdx, which) {
  if (!phase) return { cf: [], cp: [], model: [] };
  if (which === 'example' && phase.hasExample) {
    return { cf: phase.exCf.slice(), cp: phase.exCp.slice(), model: phase.exCp.slice() };
  }
  const u = phase.unit || 8;
  if (pickIdx > 0 && phase.choices && phase.choices[pickIdx - 1]) {
    const ch = phase.choices[pickIdx - 1];
    return {
      cf: voiceNotes(ch.cf, u, 96),
      cp: ch.mend ? voiceNotes(ch.mend, u, 96) : [],
      model: ch.answer ? voiceNotes(ch.answer, u, 96) : [],
    };
  }
  return {
    cf: phase.taskCf.slice(),
    cp: phase.taskCp.slice(),
    model: phase.ansCp.slice(),
  };
}

function computeFuxGrid(phase, opts = {}) {
  const CP = root.S88Counterpoint;
  if (!phase || !CP) return null;
  const pickIdx = opts.pickIdx || 0;
  const which = opts.demo && phase.hasExample ? 'example' : 'task';
  const coachMode = opts.coachMode || 'guide';
  const pair = getFuxPair(phase, pickIdx, which);
  const cf = pair.cf.slice().sort((a, b) => a.s - b.s);
  const cp = (which === 'example' ? pair.cp : (opts.cp || pair.cp)).slice().sort((a, b) => a.s - b.s);
  if (cf.length < 2) return null;

  const key = opts.key != null ? opts.key : (phase.key || 0);
  const scale = opts.scale || phase.scale || 'MAJOR';
  const rules = which === 'example' ? (phase.exampleSpecies || 0) : phase.check;
  const sp = speciesOf(rules || 1);
  const g = FUX_GRAIN[sp] || 8;
  const last = cf.length - 1;
  const end = cf[last].s + cf[last].l;
  const cols = cf.map((c, u) => ({
    s: c.s,
    l: c.l,
    n: c.n,
    slots: u === last ? [c.s] : sp === 4 ? [c.s + c.l / 2] : Array.from({ length: Math.max(1, Math.round(c.l / g)) }, (_, k) => c.s + k * g),
  }));
  const slots = cols.flatMap(c => c.slots);
  const pcs = scaleOf(key, scale);
  const lo = Math.min(...cf.map(c => c.n), ...cp.map(c => c.n));
  const hi = Math.max(Math.max(...cf.map(c => c.n)) + 17, lo + 24, ...cp.map(c => c.n));
  const rows = [];
  for (let n = hi; n >= lo; --n) {
    if (pcs.includes(pc(n)) || cf.some(c => c.n === n) || cp.some(c => c.n === n)) rows.push(n);
  }

  const r = rules ? CP.check({ cf, cp, species: rules, key, scale }) : { ok: true, marks: [] };
  const verts = CP.verticals(cf, cp).filter(v => cp.some(x => v.at >= x.s && v.at < x.s + x.l));
  const lastOn = cp.length ? cp[cp.length - 1].s : -1;
  const closed = cp.some(x => x.s === cf[last].s);
  const filled = cols.map((c, u) => sp === 5
    ? cp.some(x => x.s < c.s + c.l && x.s + x.l > c.s)
    : c.slots.every((s, k) => cp.some(x => x.s === s) || (u === 0 && k === 0 && sp > 1 && sp < 4)));
  const ahead = m => !closed && (
    m.at > lastOn
    || (['count', 'rhythm'].includes(m.rule) && !/EXTRA|SHORTEN|ONE LONG/.test(m.text))
    || (m.at === lastOn && /OFF THE BEAT/.test(m.text))
  );
  const live = (r.marks || []).filter(m => m.rule !== 'empty' && !ahead(m));
  const bad = cols.map((c, u) => live.filter(m => m.unit === u + 1));
  const bars = cols.map((c, u) => ({ ok: filled[u] && !bad[u].length, filled: filled[u], tag: bad[u].length ? (FUX_TAG[bad[u][0].rule] || 'LOOK') : '' }));
  const issue = live[0] || null;
  const next = filled.indexOf(false);
  const pathInfo = (which === 'task' && !r.ok && rules && CP.paths)
    ? CP.paths({ cf, cp, species: rules, key, scale, slots, rows, grain: g })
    : { at: -1, unit: 0, ghosts: [], deadEnd: false, backtrack: null, best: null };
  const showGhosts = which === 'task' && !r.ok && (coachMode === 'guide' || (coachMode === 'hint' && (!!issue || pathInfo.deadEnd)));
  const coach = Object.assign({ mode: coachMode, showGhosts }, pathInfo);
  const say = r.ok ? 'Every bar holds. Listen to the two lines.'
    : (coach.deadEnd && coach.backtrack) ? coach.backtrack.text
    : issue ? fuxPlainRule(issue, sp)
    : next >= 0 ? (next === 0 && !cp.length ? 'Start in the first column, above the grey note.'
      : (showGhosts && coach.best) ? 'Next: bar ' + (next + 1) + '. Green boxes show possible next notes.'
      : 'Next: bar ' + (next + 1) + '.')
    : '';
  return {
    which,
    species: sp,
    grain: g,
    end,
    cols,
    slots,
    rows,
    cf,
    cp,
    verts,
    marks: live,
    bars,
    issue,
    say,
    coach,
    ok: !!r.ok,
    have: r.ok ? cols.length : bars.filter(b => b.ok).length,
    need: cols.length,
    demo: which === 'example',
    model: pair.model,
  };
}

function struckFuxNote(gr, s, n, curCp) {
  const had = (curCp || []).slice();
  const at = had.find(x => x.s === s);
  let on = had.filter(x => x.s !== s).map(x => ({ s: x.s, n: x.n, v: x.v || 96 }));
  if (!at || at.n !== n) on.push({ s, n, v: (at && at.v) || 96 });
  on = on.filter(x => gr.slots.includes(x.s) || gr.species === 5).sort((a, b) => a.s - b.s);
  const fin = gr.cols[gr.cols.length - 1].s;
  const cap = gr.species >= 4 ? gr.cols[0].l : gr.grain;
  const barEnd = t => {
    const c = gr.cols.find(q => t >= q.s && t < q.s + q.l);
    return c ? c.s + c.l : gr.end;
  };
  return on.map((x, i) => ({
    s: x.s,
    n: x.n,
    v: x.v,
    l: x.s >= fin ? gr.end - x.s : Math.min(on[i + 1] ? on[i + 1].s : gr.species === 5 ? barEnd(x.s) : gr.end, gr.end, x.s + cap) - x.s,
  }));
}

// ============================================================================
// TWO-VOICE & SINGLE-VOICE ABC GENERATOR
// ============================================================================
function midiToAbc(midi) {
  const m = Math.round(midi);
  const pcIdx = pc(m);
  const oct = Math.floor(m / 12) - 1;
  let tok = ABC_NAMES[pcIdx];
  if (oct >= 5) {
    tok = tok.toLowerCase();
    for (let i = 5; i < oct; i++) tok += "'";
  } else if (oct === 4) {
    // uppercase C..B
  } else {
    for (let i = 4; i > oct; i--) tok += ',';
  }
  return tok;
}

function voiceToAbcBody(notes, endSteps, barSteps) {
  const ns = (notes || []).slice().sort((a, b) => a.s - b.s);
  const end = Math.max(barSteps, endSteps || 64);
  let out = '';
  let cur = 0;
  let barPos = 0;
  const emit = (tok, dur) => {
    let rem = dur;
    while (rem > 0) {
      const leftInBar = barSteps - barPos;
      const take = Math.min(rem, leftInBar);
      out += tok + (take === 1 ? '' : String(take));
      barPos += take;
      rem -= take;
      if (barPos >= barSteps) {
        out += ' | ';
        barPos = 0;
      } else if (rem > 0) {
        out += '-';
      }
    }
  };
  for (const nt of ns) {
    if (nt.s > cur) emit('z', nt.s - cur);
    const dur = Math.max(1, nt.l || 4);
    emit(midiToAbc(nt.n), Math.min(dur, end - nt.s));
    cur = Math.min(end, nt.s + dur);
  }
  if (cur < end) emit('z', end - cur);
  return out.trim().replace(/\|$/, '|]');
}

function twoVoiceToAbc(title, upperNotes, lowerNotes, bpm, opts = {}) {
  const barSteps = 16;
  const end = Math.max(64, ...upperNotes.concat(lowerNotes).map(n => n.s + (n.l || 1)));
  const uName = opts.upperName || 'LINE';
  const lName = opts.lowerName || 'CANTUS';
  const lClef = opts.lowerClef || (lowerNotes.some(n => n.n < 53) ? 'bass' : 'treble');
  return [
    'X:1',
    'T:' + String(title || 'Counterpoint'),
    'M:4/4',
    'L:1/16',
    'Q:1/4=' + Math.round(bpm || 80),
    'K:C',
    'V:1 clef=treble name="' + uName + '"',
    'V:2 clef=' + lClef + ' name="' + lName + '"',
    '[V:1] ' + voiceToAbcBody(upperNotes, end, barSteps),
    '[V:2] ' + voiceToAbcBody(lowerNotes, end, barSteps),
  ].join('\n');
}

function renderAbcInto(el, abcText, width) {
  if (!el || !root.S88Abc || !root.S88Abc.renderAbc2Svg) return;
  try {
    const r = root.S88Abc.renderAbc2Svg(abcText, { width: Math.max(300, width || el.clientWidth || 560) });
    el.innerHTML = (r && r.svg) ? r.svg : '';
  } catch (_) {
    el.innerHTML = '';
  }
}

// ============================================================================
// PLAYBACK SCHEDULER & PERSISTED PROGRESS
// ============================================================================
const playState = {
  timers: [],
  raf: 0,
  activeKey: '',
  startMs: 0,
  durationMs: 0,
  stepMs: 180,
  totalSteps: 64,
  demoActive: false,
  onTick: null,
  onStop: null,
};

function stopLearnPlayback() {
  for (const id of playState.timers) clearTimeout(id);
  playState.timers = [];
  if (playState.raf) { root.cancelAnimationFrame?.(playState.raf); playState.raf = 0; }
  const wasDemo = playState.demoActive;
  const cb = playState.onStop;
  playState.activeKey = '';
  playState.demoActive = false;
  playState.onTick = null;
  playState.onStop = null;
  if (cb) try { cb(wasDemo); } catch (_) {}
}

function scheduleSequence(key, events, opts = {}) {
  stopLearnPlayback();
  if (!events || !events.length) return;
  const bpm = root.S88.bpmIn(opts.bpm || 80);
  const stepMs = opts.stepMs || (60000 / bpm / 4);
  const totalSteps = opts.totalSteps || 64;
  const durMs = totalSteps * stepMs + 220;
  playState.activeKey = key;
  playState.startMs = performance.now();
  playState.durationMs = durMs;
  playState.stepMs = stepMs;
  playState.totalSteps = totalSteps;
  playState.demoActive = !!opts.demo;
  playState.onTick = opts.onTick || null;
  playState.onStop = opts.onStop || null;

  for (const ev of events) {
    const ms = Math.max(0, Math.round(ev.at * stepMs));
    const t = setTimeout(() => {
      if (playState.activeKey !== key) return;
      try { ev.fn(); } catch (_) {}
    }, ms);
    playState.timers.push(t);
  }
  const endT = setTimeout(() => {
    if (playState.activeKey === key) stopLearnPlayback();
  }, Math.round(durMs));
  playState.timers.push(endT);

  const tick = () => {
    if (playState.activeKey !== key) return;
    playState.raf = requestAnimationFrame(tick);
    const elapsed = performance.now() - playState.startMs;
    const step = elapsed / playState.stepMs;
    if (playState.onTick) playState.onTick(Math.min(playState.totalSteps, step));
  };
  playState.raf = requestAnimationFrame(tick);
}

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return (raw && JSON.parse(raw)) || {};
  } catch (_) {
    return {};
  }
}
function saveProgress(p) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(p)); } catch (_) {}
}

// the sounds that a course is heard on, in an engine beside the song: its melodies, the first the one in front, and its drums
const VOICES = { counterpoint: ['Oboe', 'Cello'], harmony: ['Pipe organ'], bass: ['Finger bass', 'Tine piano'], chords: ['Grand piano'], drums: ['Finger bass'], ear: ['Grand piano'], cof: ['Grand piano'] };
const soundOf = (/** @type {string} */ id, n = 0) => (VOICES[id] ? VOICES[id][n % VOICES[id].length] + ', model' : ''), KIT = 'Room kit, model';

// Live session state inside S88Learn
const state = {
  progress: loadProgress(),
  fux: { coachMode: 'guide' }, // guide | hint | off
  /** @type {((at: number, now?: number) => void) | null} */ tick: null, // (the page's: how far what is heard is, in steps)
  courses: {}, // id -> parsed course
};

// ---- the keys' chords, for the CHORDS lessons
function diatonicChordMidis(degIdx, keyPc) {
  const root = 48 + pc((keyPc || 0) + MAJOR_SCALE[degIdx]);
  return [0,2,4].map(offset => root + pc(MAJOR_SCALE[(degIdx + offset) % 7] - MAJOR_SCALE[degIdx]));
}
function diatonicChordName(degIdx, keyPc) {
  const r = pc((keyPc || 0) + MAJOR_SCALE[degIdx]);
  return LETTERS_SHARP[r] + (degIdx === 6 ? '°' : (degIdx === 1 || degIdx === 2 || degIdx === 5) ? 'm' : '');
}


root.S88Learn = {
  FUX_LESSON,
  CHORDS_STUDIO_STEPS,
  FORM_STUDIO_STEPS,
  EAR_STAGES,
  state,
  parseLine,
  voiceNotes,
  choraleNotes,
  parseChanges,
  parseDrumGrid,
  parseCourseSpl,
  DRUM_PAD_NAMES,
  ROMAN_NUMS,
  diatonicChordMidis,
  diatonicChordName,
  renderAbcInto,
  saveProgress: () => saveProgress(state.progress),
  computeFuxGrid,
  struckFuxNote,
  getFuxPair,
  twoVoiceToAbc,
  stopLearnPlayback,
  scheduleSequence,
  VOICES, soundOf, KIT,
};
})(typeof window !== 'undefined' ? window : globalThis);
