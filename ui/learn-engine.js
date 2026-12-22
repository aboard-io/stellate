// STELLATE 88 — Native Minimal Learn Engine (FUX Counterpoint, Courses, Studios, Ear Lab, Manual)
// Uses pure JS rule checkers: window.S88Counterpoint, S88Harmony, S88Bass, S88Drums + S88Abc.
(function (root) {
'use strict';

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
  rhythm: 'NOTES',
};
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];
const MINOR_SCALE = [0, 2, 3, 5, 7, 8, 10];
const ROMAN_NUMS = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'];
const STORAGE_KEY = 's88.learn.fux';

// Paired 1:1 with ui/spl/studios/fux.spl and ui/spl/courses/counterpoint.spl
const FUX_LESSON = [
  { phase: 1, show: true, goal: 'Hear the intervals', ask: 'Tap a note above each cantus note. Aim for a 3, 5, 6 or 8.', recap: 'Thirds, sixths and octaves are at rest. Seconds, fourths and sevenths pull.' },
  { phase: 2, show: true, goal: 'Write note against note', ask: 'One note in each bar. Start and end on an 8, and move mostly by step.', recap: 'First species: one note against each cantus note, every pair a consonance.' },
  { phase: 3, show: true, goal: 'Move against the cantus', ask: 'One bar is marked. Move its note so the voices go opposite ways.', recap: 'Contrary motion keeps two voices apart and easy to follow.' },
  { phase: 4, show: true, goal: 'Avoid parallel perfects', ask: 'Two perfect intervals come in a row. Change one note to break them.', recap: 'Two fifths or octaves in a row fuse the voices into one.' },
  { phase: 5, show: true, goal: 'Write two against one', ask: 'Two notes in each bar. The first of each pair is a 3, 5, 6 or 8.', recap: 'Second species: the beat agrees, and the note between may pass by step.' },
  { phase: 6, show: true, goal: 'Write four against one', ask: 'Four notes in each bar. Land on a 3, 5, 6 or 8 at the start of each.', recap: 'Third species: steps carry the clashes, and leaps land on agreement.' },
  { phase: 7, show: true, goal: 'Hold and resolve', ask: 'Tap halfway through each bar. The note holds over the bar line.', recap: 'Fourth species: a held clash falls a step. Tension, then release.' },
  { phase: 8, show: true, goal: 'Mix the rhythms', ask: 'Tap where each note starts. Mix quarters, halves and whole notes.', recap: 'Fifth species: variety in the line, agreement on the strong beats.' },
  { phase: 9, show: false, goal: 'Write your own piece', ask: 'Write your own line in any rhythm. Come home by step to the octave.', recap: 'You wrote a two-voice piece by the rules students have kept for 300 years.' },
];

// Guided CHORDS studio (from ui/spl/studios/chords.spl)
const CHORDS_STUDIO_STEPS = [
  { goal: 'Home', ask: 'Every key has a home chord, numeral one. Tap I.', want: ['I'], ends: [], recap: 'I is home. A song can wander anywhere, and it sounds finished when it comes back here.' },
  { goal: 'Away and home', ask: 'Tap I, IV, V, then I again: the oldest progression.', want: ['I', 'IV', 'V', 'I'], ends: [], recap: 'IV steps away. V pulls hard back to I. Folk, blues and rock and roll are built on these three.' },
  { goal: 'Four chords of pop', ask: 'Tap I, V, vi, IV: the four chords of a hundred hits.', want: ['I', 'V', 'vi', 'IV'], ends: [], recap: 'vi is the minor one, the bittersweet chord in the middle. These four, round and round, are half the radio.' },
  { goal: 'Start sad', ask: 'Tap vi, IV, I, V: the same four, starting on the minor one.', want: ['vi', 'IV', 'I', 'V'], ends: [], recap: 'The same chords in another order make another song. Start on vi and it sounds sadder.' },
  { goal: 'The fifties', ask: 'Tap I, vi, IV, V: the doo-wop changes.', want: ['I', 'vi', 'IV', 'V'], ends: [], recap: 'A whole decade of slow dances. V at the end wants to go round again.' },
  { goal: 'Your own', ask: 'Tap four chords of your own. End on I to finish, or on V to want more.', want: ['', '', '', ''], ends: ['I', 'V'], recap: 'Ending on V asks a question. Ending on I answers it. That pull is what makes chords move.' },
];

// Guided FORM studio (from ui/spl/studios/form.spl)
const FORM_STUDIO_STEPS = [
  { goal: 'Start', ask: 'A song starts by setting the scene. Tap INTRO.', example: ['INTRO'], rules: [{ first: 'INTRO' }], recap: 'The intro tells you where you are: the tempo, the sound, the key. Then the song can begin.' },
  { goal: 'A verse, then the chorus', ask: 'Tap VERSE, then CHORUS. The verse tells the story, the chorus says the big thing.', example: ['INTRO', 'VERSE', 'CHORUS'], rules: [{ prefix: ['INTRO', 'VERSE', 'CHORUS'] }], recap: 'The verse is thinner and changes its words. The chorus is bigger and keeps them. That is why the chorus lands.' },
  { goal: 'Say it again', ask: 'Tap VERSE, then CHORUS again. The chorus coming back is what people remember.', example: ['INTRO', 'VERSE', 'CHORUS', 'VERSE', 'CHORUS'], rules: [{ prefix: ['INTRO', 'VERSE', 'CHORUS'] }, { twice: 'VERSE' }, { twice: 'CHORUS' }], recap: 'Repetition is the hook. By the second chorus the listener sings along.' },
  { goal: 'Somewhere new', ask: 'Tap BRIDGE, then CHORUS: somewhere the song has not been, then home.', example: ['INTRO', 'VERSE', 'CHORUS', 'VERSE', 'CHORUS', 'BRIDGE', 'CHORUS'], rules: [{ twice: 'CHORUS' }, { before: ['BRIDGE', 'CHORUS'] }], recap: 'The bridge is new chords and a new feeling. After it, the last chorus sounds like coming home.' },
  { goal: 'The end', ask: 'Tap OUTRO to finish, and hear the whole song from the top.', example: ['INTRO', 'VERSE', 'CHORUS', 'VERSE', 'CHORUS', 'BRIDGE', 'CHORUS', 'OUTRO'], rules: [{ first: 'INTRO' }, { last: 'OUTRO' }, { min: 8 }], recap: 'Intro, verse, chorus, verse, chorus, bridge, chorus, outro: the shape of most songs you know.' },
];

// Guided Ear Studio stages (from ui/spl/studios/ear.spl)
const EAR_STAGES = [
  {
    title: 'Up or down',
    goal: 'Up or down',
    ask: 'Press PLAY QUESTION. Two notes: does the second go up, or down? Tap your answer.',
    need: 4,
    recap: 'A melody is notes going up and down. You can hear which way before you can name how far.',
    choices: [
      { label: 'UP', alts: [[0, 2], [0, 4], [0, 7], [0, 12]] },
      { label: 'DOWN', alts: [[2, 0], [4, 0], [7, 0], [12, 0]] },
    ],
  },
  {
    title: 'Kick, snare or hat',
    goal: 'Kick, snare or hat',
    ask: 'One drum each time. Tap KICK, SNARE or HAT.',
    need: 4,
    recap: 'The kick is low and round, the snare a crack in the middle, the hat a tick up high.',
    choices: [
      { label: 'KICK', pad: 0 },
      { label: 'SNARE', pad: 1 },
      { label: 'HAT', pad: 3 },
    ],
  },
  {
    title: 'Major or minor',
    goal: 'Major or minor',
    ask: 'One chord each time. Bright is MAJOR, dark is MINOR. Tap which.',
    need: 5,
    recap: 'Major sounds bright, minor darker. The third is a half step lower in minor.',
    choices: [
      { label: 'MAJOR', together: true, alts: [[0, 4, 7]] },
      { label: 'MINOR', together: true, alts: [[0, 3, 7]] },
    ],
  },
  {
    title: 'How far apart',
    goal: 'How far apart',
    ask: 'Two notes each time. Tap OCTAVE, FIFTH or THIRD.',
    need: 5,
    recap: 'An octave is the same note higher. A fifth is open and strong. A third is sweet.',
    choices: [
      { label: 'OCTAVE', alts: [[0, 12]] },
      { label: 'FIFTH', alts: [[0, 7]] },
      { label: 'THIRD', alts: [[0, 4]] },
    ],
  },
  {
    title: 'Three chords',
    goal: 'Three chords',
    ask: 'One chord each time. Tap MAJOR, MINOR or SEVENTH.',
    need: 5,
    recap: 'A seventh is a major chord with an extra note on top that pulls toward home.',
    choices: [
      { label: 'MAJOR', together: true, alts: [[0, 4, 7]] },
      { label: 'MINOR', together: true, alts: [[0, 3, 7]] },
      { label: 'SEVENTH', together: true, alts: [[0, 4, 7, 10]] },
    ],
  },
  {
    title: 'Major or minor scale',
    goal: 'Major or minor scale',
    ask: 'A scale going up. Tap MAJOR or MINOR.',
    need: 4,
    recap: 'The same idea as chords, stretched across all seven notes of the key.',
    choices: [
      { label: 'MAJOR', alts: [[0, 2, 4, 5, 7, 9, 11, 12]] },
      { label: 'MINOR', alts: [[0, 2, 3, 5, 7, 8, 10, 12]] },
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
// MANUAL PARSER (real schema: title, lead, about[], areas[])
// ============================================================================
function parseManualJson(data) {
  const blocks = [];
  if (Array.isArray(data)) {
    blocks.push({ kind: 'title', txt: 'ICONS' });
    blocks.push({ kind: 'lead', txt: 'Every icon in the machine, by where it is used, and what it is a picture of.' });
    for (const fam of data) {
      if (!fam || typeof fam !== 'object') continue;
      blocks.push({ kind: 'section', txt: String(fam.title || fam.family || 'ICONS').toUpperCase() });
      if (Array.isArray(fam.icons) && fam.icons.length) {
        blocks.push({
          kind: 'icon_list',
          items: fam.icons.filter(Boolean).map(ic => ({
            name: String(ic.name || ''),
            desc: String(ic.is || ic.desc || ic.about || ''),
          })),
        });
      }
    }
    return blocks;
  }
  const d = data && typeof data === 'object' ? data : {};
  if (d.title || d.key) blocks.push({ kind: 'title', txt: String(d.title || d.key).toUpperCase() });
  if (d.lead) blocks.push({ kind: 'lead', txt: String(d.lead) });
  if (typeof d.parts === 'string' && d.parts) blocks.push({ kind: 'note', txt: d.parts });
  if (Array.isArray(d.about)) {
    for (const p of d.about) if (p) blocks.push({ kind: 'p', txt: String(p) });
  } else if (typeof d.about === 'string' && d.about) {
    blocks.push({ kind: 'p', txt: d.about });
  }
  if (Array.isArray(d.areas) && d.areas.length) {
    blocks.push({ kind: 'section', txt: 'CONTROLS & AREAS' });
    for (const a of d.areas) {
      if (!a || typeof a !== 'object') continue;
      blocks.push({
        kind: 'area',
        name: String(a.name || a.title || ''),
        where: String(a.where || ''),
        txt: String(a.text || a.body || a.about || ''),
      });
    }
  }
  if (Array.isArray(d.howto) && d.howto.length) {
    blocks.push({ kind: 'section', txt: 'HOW TO' });
    for (const h of d.howto) {
      if (!h || typeof h !== 'object') continue;
      blocks.push({
        kind: 'howto',
        title: String(h.title || ''),
        steps: Array.isArray(h.steps) ? h.steps.map(String) : [],
      });
    }
  }
  const fallback = d.sections || d.pages || d.topics || d.entries || [];
  if (!blocks.length && Array.isArray(fallback)) {
    for (const it of fallback) {
      if (it.title || it.head || it.name) blocks.push({ kind: 'section', txt: String(it.title || it.head || it.name).toUpperCase() });
      if (it.text || it.body || it.say || it.about) blocks.push({ kind: 'p', txt: String(it.text || it.body || it.say || it.about) });
    }
  }
  return blocks;
}

function formatManualPlainText(data) {
  const blocks = parseManualJson(data);
  const lines = [];
  for (const bl of blocks) {
    if (bl.kind === 'title') { lines.push(bl.txt); lines.push('='.repeat(Math.min(48, Math.max(8, bl.txt.length)))); lines.push(''); }
    else if (bl.kind === 'lead') { lines.push(bl.txt); lines.push(''); }
    else if (bl.kind === 'note') { lines.push(bl.txt); lines.push(''); }
    else if (bl.kind === 'p') { lines.push(bl.txt); lines.push(''); }
    else if (bl.kind === 'section') { lines.push(''); lines.push(bl.txt); lines.push('-'.repeat(Math.min(40, Math.max(6, bl.txt.length)))); }
    else if (bl.kind === 'area') {
      lines.push(bl.name + (bl.where ? ' (' + bl.where + ')' : ''));
      if (bl.txt) lines.push(bl.txt);
      lines.push('');
    } else if (bl.kind === 'howto') {
      lines.push(bl.title);
      (bl.steps || []).forEach((st, i) => lines.push('  ' + (i + 1) + '. ' + st));
      lines.push('');
    } else if (bl.kind === 'icon_list') {
      (bl.items || []).forEach(it => lines.push('  ' + it.name + ' — ' + it.desc));
      lines.push('');
    }
  }
  return lines.join('\n').trim();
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
    : next >= 0 ? (next === 0 && !cp.length ? 'Tap the grid above bar 1 to put your first note.'
      : (showGhosts && coach.best) ? 'Next: bar ' + (next + 1) + '. Green ghosts lead forward; hover one to preview ahead.'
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
  if (playState.raf) { cancelAnimationFrame(playState.raf); playState.raf = 0; }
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
  const bpm = Math.max(40, Math.min(240, opts.bpm || 80));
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
    const elapsed = performance.now() - playState.startMs;
    const step = elapsed / playState.stepMs;
    if (playState.onTick) playState.onTick(Math.min(playState.totalSteps, step));
    playState.raf = requestAnimationFrame(tick);
  };
  playState.raf = requestAnimationFrame(tick);
}

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : { passed: {}, drafts: {}, pick: {} };
  } catch (_) {
    return { passed: {}, drafts: {}, pick: {} };
  }
}
function saveProgress(p) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(p)); } catch (_) {}
}

// Live session state inside S88Learn
const state = {
  progress: loadProgress(),
  fux: {
    phaseIdx: 0,
    coachMode: 'guide', // guide | hint | off
    demo: false,
    playStep: -1,
  },
  harmony: {
    drafts: {}, // phaseIdx -> { low, high }
    selChord: 0,
  },
  bass: {
    drafts: {}, // phaseIdx -> notes[]
    tool: 'normal', // normal | accent | slide
  },
  drums: {
    drafts: {}, // phaseIdx -> hits[]
    bar: 0,
    tool: 'hit', // hit | accent | ghost | roll
    swing: {}, // phaseIdx -> number
  },
  studios: {
    chordsStep: 0,
    chordsSlots: [-1, -1, -1, -1],
    chordsWon: {},
    formStep: 0,
    formOrder: [],
    formWon: {},
  },
  courses: {}, // id -> parsed course
};

function draftKey(kind, phaseIdx, pickIdx) {
  return kind + ':' + phaseIdx + ':' + (pickIdx || 0);
}
function getFuxDraft(phase, pickIdx) {
  const k = draftKey('fux', phase.idx, pickIdx);
  if (state.progress.drafts && Array.isArray(state.progress.drafts[k])) {
    return state.progress.drafts[k].map(x => Object.assign({}, x));
  }
  const pair = getFuxPair(phase, pickIdx, 'task');
  return pair.cp.map(x => Object.assign({}, x));
}
function setFuxDraft(phase, pickIdx, cp) {
  const k = draftKey('fux', phase.idx, pickIdx);
  state.progress.drafts = state.progress.drafts || {};
  state.progress.drafts[k] = cp.map(x => ({ s: x.s, n: x.n, l: x.l, v: x.v || 96 }));
  saveProgress(state.progress);
}
function getFuxPick(phaseIdx) {
  return (state.progress.pick && state.progress.pick[phaseIdx]) || 0;
}
function setFuxPick(phaseIdx, pickIdx) {
  state.progress.pick = state.progress.pick || {};
  state.progress.pick[phaseIdx] = pickIdx;
  saveProgress(state.progress);
}

// ============================================================================
// 1. FUX INTERACTIVE COUNTERPOINT STAGE
// ============================================================================
function buildFuxSvgMarkup(gr, opts = {}) {
  const W = 860;
  const H = 372;
  const lw = 48;
  const top = 30;
  const foot = 52;
  const gx = lw + 6;
  const gw = W - gx - 12;
  const gh = H - top - foot;
  const rows = gr.rows;
  const rh = Math.max(9, Math.min(24, gh / Math.max(1, rows.length)));
  const gridH = rows.length * rh;
  const s0 = gr.cols[0].s;
  const span = Math.max(1, gr.end - s0);
  const X = s => gx + ((s - s0) * gw) / span;
  const Y = n => top + rows.indexOf(n) * rh;
  const slotW = sl => X(Math.min(gr.end, sl + (sl >= gr.cols[gr.cols.length - 1].s ? gr.end - sl : gr.grain))) - X(sl);

  const coach = gr.coach || { showGhosts: false, ghosts: [], deadEnd: false, backtrack: null, best: null, at: -1 };
  const btUnit = coach.deadEnd && coach.backtrack ? coach.backtrack.unit - 1 : -1;
  const bad = new Set((gr.marks || []).map(m => m.at));
  const parts = [];

  parts.push(`<svg id="fux-grid-svg" class="fux-svg" viewBox="0 0 ${W} ${H}" width="100%" data-s0="${s0}" data-end="${gr.end}" data-gx="${gx}" data-gw="${gw}" data-top="${top}" data-rh="${rh}" data-rows="${rows.join(',')}">`);
  parts.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="#14191D"/>`);

  // Column bars & sub-beat lines
  gr.cols.forEach((col, u) => {
    const bx = X(col.s);
    const bw = X(col.s + col.l) - bx;
    const b = gr.bars[u];
    const fill = u % 2 ? '#1A2026' : '#20272E';
    const rim = u === btUnit ? '#FFB800' : b.ok ? '#3FE07D' : b.tag ? '#FF4B4B' : '#3A4652';
    parts.push(`<rect x="${bx + 1}" y="${top}" width="${Math.max(4, bw - 2)}" height="${gridH}" fill="${fill}" stroke="${rim}" stroke-width="${(b.ok || b.tag || u === btUnit) ? 2.5 : 1}"/>`);
    const hdrCol = u === btUnit ? '#FFB800' : b.ok ? '#3FE07D' : b.tag ? '#FF6B6B' : '#9AA7B4';
    const hdrTxt = (b.ok ? '✓ ' : u === btUnit ? '↺ ' : '') + 'BAR ' + (u + 1);
    parts.push(`<text x="${bx + bw / 2}" y="${top - 10}" text-anchor="middle" fill="${hdrCol}" font-family="monospace" font-size="11" font-weight="900">${hdrTxt}</text>`);
    for (const sl of col.slots) {
      if (sl > col.s) {
        parts.push(`<line x1="${X(sl)}" y1="${top}" x2="${X(sl)}" y2="${top + gridH}" stroke="#313C46" stroke-width="1" stroke-dasharray="3,3"/>`);
      }
    }
  });

  // Pitch labels & C octave guides
  rows.forEach((n, i) => {
    const y = top + i * rh;
    const isC = pc(n) === 0;
    if (isC) parts.push(`<line x1="${gx}" y1="${y + rh}" x2="${gx + gw}" y2="${y + rh}" stroke="#485664" stroke-width="1.5"/>`);
    if (rh >= 11 || isC) {
      parts.push(`<text x="${lw}" y="${y + rh / 2 + 4}" text-anchor="end" fill="${isC ? '#FFB800' : '#8A98A5'}" font-family="monospace" font-size="10" font-weight="${isC ? 900 : 700}">${noteName(n)}</text>`);
    }
  });

  // Ghosted legal paths & threads (behind placed notes)
  if (!gr.demo && coach.showGhosts && coach.at >= 0) {
    const atX = X(coach.at);
    const atW = slotW(coach.at);
    const prevNote = gr.cp.filter(q => q.s < coach.at).pop() || null;

    for (const gh2 of coach.ghosts) {
      const gy = Y(gh2.n);
      if (gy < top) continue;
      if (gh2.status === 'viable' && prevNote && Y(prevNote.n) >= top) {
        const isBest = gh2 === coach.best;
        parts.push(`<line x1="${X(prevNote.s) + slotW(prevNote.s) / 2}" y1="${Y(prevNote.n) + rh / 2}" x2="${atX + atW / 2}" y2="${gy + rh / 2}" stroke="${isBest ? '#3FE07D' : '#1E6E42'}" stroke-width="${isBest ? 2 : 1}"/>`);
      }
      if (gh2.status === 'viable') {
        parts.push(`<rect class="fux-ghost-box" x="${atX + 4}" y="${gy + 2}" width="${Math.max(6, atW - 8)}" height="${Math.max(6, rh - 4)}" fill="#184E32" stroke="#3FE07D" stroke-width="1.5" data-pitch="${gh2.n}"/>`);
        if (rh >= 11) {
          parts.push(`<text x="${atX + atW / 2}" y="${gy + rh / 2 + 3.5}" text-anchor="middle" fill="#D5FFE4" font-family="monospace" font-size="9" font-weight="900">${gh2.iv}</text>`);
        }
      } else {
        parts.push(`<rect x="${atX + 5}" y="${gy + 3}" width="${Math.max(4, atW - 10)}" height="${Math.max(4, rh - 6)}" fill="none" stroke="#FFB800" stroke-width="1.2" stroke-dasharray="3,2"/>`);
      }
    }

    // Dynamic thread container (re-drawn on mouse hover!)
    const threadPts = [];
    if (coach.best && coach.best.thread && coach.best.thread.length) {
      threadPts.push(`${X(coach.at) + atW / 2},${Y(coach.best.n) + rh / 2}`);
      for (const st of coach.best.thread) {
        const sy = Y(st.n);
        if (sy < top) break;
        threadPts.push(`${X(st.s) + slotW(st.s) / 2},${sy + rh / 2}`);
      }
    }
    parts.push(`<g id="fux-thread-layer">`);
    if (threadPts.length > 1) {
      parts.push(`<polyline points="${threadPts.join(' ')}" fill="none" stroke="#3FE07D" stroke-width="2" stroke-dasharray="4,3"/>`);
      for (const st of coach.best.thread) {
        const sy = Y(st.n);
        if (sy < top) break;
        parts.push(`<rect x="${X(st.s) + 5}" y="${sy + 3}" width="${Math.max(4, slotW(st.s) - 10)}" height="${Math.max(4, rh - 6)}" fill="none" stroke="#3FE07D" stroke-width="1.5"/>`);
      }
    }
    parts.push(`</g>`);

    // Dead-end backtrack amber escape thread
    if (coach.deadEnd && coach.backtrack && coach.backtrack.thread && coach.backtrack.thread.length) {
      const btPts = [];
      for (const st of coach.backtrack.thread) {
        const sy = Y(st.n);
        if (sy < top) break;
        btPts.push(`${X(st.s) + slotW(st.s) / 2},${sy + rh / 2}`);
        parts.push(`<rect x="${X(st.s) + 4}" y="${sy + 2}" width="${Math.max(6, slotW(st.s) - 8)}" height="${Math.max(6, rh - 4)}" fill="rgba(255,184,0,0.16)" stroke="#FFB800" stroke-width="2"/>`);
      }
      if (btPts.length > 1) parts.push(`<polyline points="${btPts.join(' ')}" fill="none" stroke="#FFB800" stroke-width="2.5"/>`);
    }
  }

  // Cantus firmus notes (outlined slate)
  for (const q of gr.cf) {
    const qy = Y(q.n);
    if (qy < top) continue;
    const nw = Math.max(8, X(q.s + q.l) - X(q.s) - 6);
    parts.push(`<rect x="${X(q.s) + 3}" y="${qy + 2}" width="${nw}" height="${Math.max(6, rh - 4)}" fill="#33414E" stroke="#F4F1EA" stroke-width="2"/>`);
    if (rh >= 12) parts.push(`<text x="${X(q.s) + 7}" y="${qy + rh / 2 + 3.5}" fill="#F4F1EA" font-family="monospace" font-size="9" font-weight="900">${noteName(q.n)}</text>`);
  }

  // Counterpoint line (amber normal, red error, blue example)
  for (const q of gr.cp) {
    const qy = Y(q.n);
    if (qy < top) continue;
    const nw = Math.max(8, X(q.s + q.l) - X(q.s) - 6);
    const fill = bad.has(q.s) ? '#FF4B4B' : gr.demo ? '#3B9EFF' : '#FFB800';
    const ink = bad.has(q.s) ? '#FFFFFF' : '#111111';
    parts.push(`<rect x="${X(q.s) + 3}" y="${qy + 2}" width="${nw}" height="${Math.max(6, rh - 4)}" fill="${fill}" stroke="#111111" stroke-width="1.5"/>`);
    if (rh >= 12 && nw >= 22) parts.push(`<text x="${X(q.s) + nw / 2 + 3}" y="${qy + rh / 2 + 3.5}" text-anchor="middle" fill="${ink}" font-family="monospace" font-size="9" font-weight="900">${noteName(q.n)}</text>`);
  }

  // Hover cell indicator
  parts.push(`<rect id="fux-hover-cell" x="-100" y="-100" width="0" height="0" fill="none" stroke="#FFFFFF" stroke-width="2" pointer-events="none"/>`);

  // Clickable slot regions
  if (!gr.demo) {
    for (const sl of gr.slots) {
      parts.push(`<rect class="fux-slot-hit" x="${X(sl)}" y="${top}" width="${Math.max(6, slotW(sl))}" height="${gridH}" fill="transparent" data-slot="${sl}" style="cursor:pointer"/>`);
    }
  }

  // Animated playhead line
  const phVisible = (opts.playStep != null && opts.playStep >= s0 && opts.playStep < gr.end);
  const phX = phVisible ? X(opts.playStep) : 0;
  parts.push(`<line id="fux-playhead" x1="${phX}" y1="${top}" x2="${phX}" y2="${top + gridH}" stroke="#FFFFFF" stroke-width="2.5" opacity="${phVisible ? 1 : 0}" pointer-events="none"/>`);

  // Interval figures row & rule tags row
  const fy = top + gridH + 19;
  for (const v of gr.verts) {
    const col = bad.has(v.at) ? '#FF4B4B' : v.kind === 'dissonant' ? '#FFB800' : '#3FE07D';
    parts.push(`<text x="${X(v.at) + 12}" y="${fy}" text-anchor="middle" fill="${col}" font-family="monospace" font-size="14" font-weight="900">${v.num}</text>`);
  }
  gr.cols.forEach((col, u) => {
    const tag = gr.bars[u].tag;
    if (tag) {
      parts.push(`<text x="${X(col.s) + (X(col.s + col.l) - X(col.s)) / 2}" y="${fy + 18}" text-anchor="middle" fill="#FF6B6B" font-family="monospace" font-size="10" font-weight="900">${tag}</text>`);
    }
  });

  parts.push(`</svg>`);
  return parts.join('');
}

function mountFuxStage(container, host, phaseIdxOverride) {
  if (!container) return;
  const course = state.courses.counterpoint;
  if (!course || !course.phases.length) {
    container.innerHTML = '<div class="raw-note-txt">Loading Fux Counterpoint Studio…</div>';
    return;
  }
  if (typeof phaseIdxOverride === 'number' && phaseIdxOverride >= 0 && phaseIdxOverride < course.phases.length) {
    state.fux.phaseIdx = phaseIdxOverride;
  }
  const pi = Math.max(0, Math.min(course.phases.length - 1, state.fux.phaseIdx));
  state.fux.phaseIdx = pi;
  const phase = course.phases[pi];
  const lesson = FUX_LESSON[pi] || { goal: phase.title, ask: phase.task, recap: '', show: phase.hasExample };
  const pickIdx = getFuxPick(pi);
  const totalCantus = 1 + (phase.choices ? phase.choices.length : 0);
  const curCp = getFuxDraft(phase, pickIdx);
  const gr = computeFuxGrid(phase, {
    pickIdx,
    cp: curCp,
    demo: state.fux.demo,
    coachMode: state.fux.coachMode,
    key: phase.key || 0,
    scale: phase.scale || 'MAJOR',
  });
  if (!gr) {
    container.innerHTML = '<div class="raw-note-txt">Could not build grid for phase ' + escapeHtml(phase.title) + '</div>';
    return;
  }

  // Persist pass badge
  state.progress.passed = state.progress.passed || {};
  if (!gr.demo && gr.ok) {
    state.progress.passed[pi] = true;
    saveProgress(state.progress);
  }
  const passedMap = state.progress.passed || {};
  const isPlaying = playState.activeKey === 'fux';

  const stepButtons = course.phases.map((ph, idx) => {
    const cls = ['p-btn', idx === pi ? 'active t-amber' : (passedMap[idx] ? 't-green' : '')].filter(Boolean).join(' ');
    const mark = passedMap[idx] ? '✓ ' : '';
    return `<button type="button" class="${cls}" data-fux-act="phase" data-idx="${idx}">${mark}${idx + 1}. ${escapeHtml(ph.title)}</button>`;
  }).join('');

  const bt = gr.coach && gr.coach.deadEnd && gr.coach.backtrack ? gr.coach.backtrack : null;
  const cmLabel = state.fux.coachMode === 'off' ? 'EXAM' : state.fux.coachMode.toUpperCase();
  const statusCls = gr.ok ? 'is-ok' : (gr.coach && gr.coach.deadEnd) || gr.issue ? 'is-warn' : '';
  const sayText = gr.demo ? 'WATCH AND LISTEN: THE EXAMPLE, ONCE ROUND (BLUE)' : gr.say;
  const cardsHtml = (phase.cards || []).map(c => `<p class="raw-learn-prose">${escapeHtml(c)}</p>`).join('');

  container.innerHTML = `
    <div class="raw-fux-wrap">
      <div class="raw-fux-steps">${stepButtons}</div>
      <div class="raw-fux-banner">
        <div class="raw-fux-goal">
          <div class="raw-card-title">FUX · ${pi + 1} / ${course.phases.length} · ${escapeHtml(lesson.goal.toUpperCase())}${phase.focus ? ' — ' + escapeHtml(phase.focus) : ''}</div>
          <div class="raw-fux-ask">${escapeHtml(lesson.ask)}</div>
        </div>
        <div class="raw-fux-meter">
          <span class="raw-fux-count ${gr.ok ? 'is-ok' : ''}">BARS GOOD ${gr.have} / ${gr.need}</span>
          <div class="raw-fux-bar"><div class="raw-fux-bar-fill ${gr.ok ? 'is-ok' : ''}" style="width:${Math.round((gr.have / Math.max(1, gr.need)) * 100)}%"></div></div>
        </div>
      </div>
      <div class="raw-fux-toolbar">
        <button type="button" class="p-btn ${isPlaying && !state.fux.demo ? 'active t-red' : 't-green'}" data-fux-act="play">${isPlaying && !state.fux.demo ? 'STOP' : 'HEAR MINE'}</button>
        ${phase.hasExample ? `<button type="button" class="p-btn ${state.fux.demo ? 'active t-blue' : 't-blue'}" data-fux-act="demo">${state.fux.demo ? 'SHOWING EX...' : 'SHOW ME'}</button>` : ''}
        <button type="button" class="p-btn ${state.fux.coachMode !== 'off' ? 'active t-green' : ''}" data-fux-act="coach">COACH: ${cmLabel}</button>
        ${!gr.demo && !gr.ok && (gr.issue || (gr.coach && (gr.coach.best || bt))) ? `<button type="button" class="p-btn" data-fux-act="hearfix">HEAR FIX</button>` : ''}
        ${bt ? `<button type="button" class="p-btn active t-amber" data-fux-act="backtrack">BACKTRACK B${bt.unit}</button>` : ''}
        ${totalCantus > 1 ? `<button type="button" class="p-btn" data-fux-act="cantus">NEW CANTUS (${pickIdx + 1}/${totalCantus})</button>` : ''}
        <button type="button" class="p-btn" data-fux-act="model">MODEL</button>
        <button type="button" class="p-btn" data-fux-act="clear">CLEAR</button>
        <button type="button" class="p-btn t-blue" data-fux-act="load">LOAD IN TIMELINE</button>
        ${gr.ok && pi < course.phases.length - 1 ? `<button type="button" class="p-btn active t-green" data-fux-act="next">NEXT EXERCISE →</button>` : ''}
      </div>
      <div class="raw-fux-legend">
        <span><i class="fux-sw fux-sw-cf"></i> CANTUS (OUTLINED)</span>
        <span><i class="fux-sw fux-sw-cp"></i> YOUR LINE (AMBER)</span>
        <span><i class="fux-sw fux-sw-ex"></i> EXAMPLE (BLUE)</span>
        <span><i class="fux-sw fux-sw-gh"></i> LEGAL PATHS (GREEN)</span>
        <span><i class="fux-sw fux-sw-bad"></i> RULE BREAK (RED)</span>
      </div>
      <div class="raw-fux-board">${buildFuxSvgMarkup(gr, { playStep: state.fux.playStep })}</div>
      <div class="raw-fux-say ${statusCls}">${escapeHtml(sayText)}</div>
      <div class="raw-fux-foot">
        <div class="raw-card">
          <div class="raw-card-title">${escapeHtml(phase.title)} · RULES & NOTES</div>
          ${cardsHtml}
          <div class="raw-learn-task">TASK: ${escapeHtml(phase.task || lesson.ask)}</div>
          ${lesson.recap ? `<div class="raw-fux-recap"><strong>TAKEAWAY:</strong> ${escapeHtml(lesson.recap)}</div>` : ''}
        </div>
        <div class="raw-card">
          <div class="raw-card-title">ENGRAVED SCORE (${gr.demo ? 'EXAMPLE' : 'YOUR LINE'} · 2 VOICES)</div>
          <div id="fux-abc-preview" class="raw-learn-abc"></div>
        </div>
      </div>
    </div>
  `;

  // Hydrate 2-voice engraved notation
  const abcEl = container.querySelector('#fux-abc-preview');
  const abcStr = twoVoiceToAbc(
    phase.title + (gr.demo ? ' (Example)' : ''),
    gr.cp,
    gr.cf,
    phase.bpm || 80,
    { upperName: 'LINE', lowerName: 'CANTUS', lowerClef: 'treble' }
  );
  renderAbcInto(abcEl, abcStr, (abcEl && abcEl.clientWidth) ? abcEl.clientWidth - 16 : 480);

  // Bind SVG pointer hover (ghost threads + target box without re-render!)
  const svg = container.querySelector('#fux-grid-svg');
  if (svg && !gr.demo) {
    const s0 = Number(svg.getAttribute('data-s0')) || 0;
    const end = Number(svg.getAttribute('data-end')) || 64;
    const gx = Number(svg.getAttribute('data-gx')) || 54;
    const gw = Number(svg.getAttribute('data-gw')) || 790;
    const top = Number(svg.getAttribute('data-top')) || 30;
    const rh = Number(svg.getAttribute('data-rh')) || 16;
    const rows = (svg.getAttribute('data-rows') || '').split(',').map(Number);
    const hoverRect = svg.querySelector('#fux-hover-cell');
    const threadLayer = svg.querySelector('#fux-thread-layer');
    const X = s => gx + ((s - s0) * gw) / Math.max(1, end - s0);
    const Y = n => top + rows.indexOf(n) * rh;
    const slotW = sl => X(Math.min(end, sl + (sl >= gr.cols[gr.cols.length - 1].s ? end - sl : gr.grain))) - X(sl);

    const pointerToCell = ev => {
      const rect = svg.getBoundingClientRect();
      const vx = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 860;
      const vy = ((ev.clientY - rect.top) / Math.max(1, rect.height)) * 372;
      const ri = Math.floor((vy - top) / rh);
      if (ri < 0 || ri >= rows.length) return null;
      const n = rows[ri];
      const step = s0 + ((vx - gx) / Math.max(1, gw)) * (end - s0);
      let bestSlot = -1;
      for (const sl of gr.slots) {
        const w = (sl >= gr.cols[gr.cols.length - 1].s ? end - sl : gr.grain);
        if (step >= sl && step < sl + w) { bestSlot = sl; break; }
      }
      if (bestSlot < 0) return null;
      return { slot: bestSlot, pitch: n };
    };

    svg.addEventListener('pointermove', ev => {
      const cell = pointerToCell(ev);
      if (!cell || !hoverRect) return;
      hoverRect.setAttribute('x', String(X(cell.slot) + 3));
      hoverRect.setAttribute('y', String(Y(cell.pitch) + 2));
      hoverRect.setAttribute('width', String(Math.max(6, slotW(cell.slot) - 6)));
      hoverRect.setAttribute('height', String(Math.max(6, rh - 4)));

      if (threadLayer && gr.coach && gr.coach.showGhosts && cell.slot === gr.coach.at) {
        const gh = gr.coach.ghosts.find(x => x.n === cell.pitch && x.status === 'viable');
        if (gh && gh.thread && gh.thread.length) {
          const pts = [`${X(cell.slot) + slotW(cell.slot) / 2},${Y(gh.n) + rh / 2}`];
          const boxes = [];
          for (const st of gh.thread) {
            const sy = Y(st.n);
            if (sy < top) break;
            pts.push(`${X(st.s) + slotW(st.s) / 2},${sy + rh / 2}`);
            boxes.push(`<rect x="${X(st.s) + 5}" y="${sy + 3}" width="${Math.max(4, slotW(st.s) - 10)}" height="${Math.max(4, rh - 6)}" fill="rgba(255,255,255,0.12)" stroke="#FFFFFF" stroke-width="1.8"/>`);
          }
          threadLayer.innerHTML = `<polyline points="${pts.join(' ')}" fill="none" stroke="#FFFFFF" stroke-width="2.2"/>` + boxes.join('');
        }
      }
    });

    svg.addEventListener('pointerleave', () => {
      if (hoverRect) { hoverRect.setAttribute('x', '-100'); hoverRect.setAttribute('width', '0'); }
    });

    svg.addEventListener('click', ev => {
      const cell = pointerToCell(ev);
      if (!cell) return;
      const nextCp = struckFuxNote(gr, cell.slot, cell.pitch, curCp);
      setFuxDraft(phase, pickIdx, nextCp);
      // Audition cantus note + clicked counterpoint note
      const cfNote = gr.cf.find(c => cell.slot >= c.s && cell.slot < c.s + c.l);
      if (host && host.playNote) {
        const ti = host.melodicTrack ? host.melodicTrack() : 0;
        if (cfNote) host.playNote(ti, cfNote.n, 380, 72);
        const placed = nextCp.find(x => x.s === cell.slot);
        if (placed) host.playNote(ti, placed.n, 420, 104);
      }
      mountFuxStage(container, host);
    });
  }

  // Bind toolbar & phase buttons
  container.querySelectorAll('[data-fux-act]').forEach(btn => {
    btn.addEventListener('click', () => {
      const act = btn.getAttribute('data-fux-act');
      const bpm = phase.bpm || 80;
      const stepMs = (60000 / bpm / 4);
      const updatePlayhead = step => {
        state.fux.playStep = step;
        const line = container.querySelector('#fux-playhead');
        if (line) {
          const s0 = gr.cols[0].s;
          const x = 54 + ((step - s0) * (860 - 54 - 12)) / Math.max(1, gr.end - s0);
          line.setAttribute('x1', String(x));
          line.setAttribute('x2', String(x)); line.setAttribute('opacity', '1');
        }
      };

      if (act === 'phase') {
        stopLearnPlayback();
        state.fux.demo = false;
        state.fux.phaseIdx = Number(btn.getAttribute('data-idx')) || 0;
        state.fux.playStep = -1;
        mountFuxStage(container, host);
      } else if (act === 'next') {
        stopLearnPlayback();
        state.fux.demo = false;
        state.fux.phaseIdx = Math.min(course.phases.length - 1, pi + 1);
        state.fux.playStep = -1;
        mountFuxStage(container, host);
      } else if (act === 'coach') {
        const modes = ['guide', 'hint', 'off'];
        state.fux.coachMode = modes[(modes.indexOf(state.fux.coachMode) + 1) % modes.length];
        mountFuxStage(container, host);
      } else if (act === 'cantus') {
        stopLearnPlayback();
        setFuxPick(pi, (pickIdx + 1) % totalCantus);
        state.fux.demo = false;
        mountFuxStage(container, host);
      } else if (act === 'clear') {
        stopLearnPlayback();
        setFuxDraft(phase, pickIdx, []);
        state.fux.demo = false;
        mountFuxStage(container, host);
      } else if (act === 'model') {
        stopLearnPlayback();
        if (gr.model && gr.model.length) setFuxDraft(phase, pickIdx, gr.model);
        state.fux.demo = false;
        mountFuxStage(container, host);
      } else if (act === 'backtrack' && bt) {
        stopLearnPlayback();
        setFuxDraft(phase, pickIdx, curCp.filter(x => x.s < bt.at));
        mountFuxStage(container, host);
      } else if (act === 'hearfix') {
        const targetAt = gr.issue ? gr.issue.at : (bt ? bt.at : (gr.coach && gr.coach.at >= 0 ? gr.coach.at : gr.cols[0].s));
        const cfNote = gr.cf.find(c => targetAt >= c.s && targetAt < c.s + c.l) || gr.cf[0];
        const fixPitch = bt ? bt.alt : (gr.coach && gr.coach.best ? gr.coach.best.n : cfNote.n + 7);
        const curNote = gr.cp.find(x => x.s === targetAt);
        const ti = host && host.melodicTrack ? host.melodicTrack() : 0;
        const evs = [];
        if (curNote && curNote.n !== fixPitch) {
          evs.push({ at: 0, fn: () => { host.playNote(ti, cfNote.n, 360, 74); host.playNote(ti, curNote.n, 360, 102); } });
          evs.push({ at: 3.5, fn: () => { host.playNote(ti, cfNote.n, 420, 74); host.playNote(ti, fixPitch, 420, 108); } });
          scheduleSequence('fux-fix', evs, { stepMs: 140, totalSteps: 7 });
        } else {
          evs.push({ at: 0, fn: () => { host.playNote(ti, cfNote.n, 420, 74); host.playNote(ti, fixPitch, 420, 108); } });
          scheduleSequence('fux-fix', evs, { stepMs: 140, totalSteps: 4 });
        }
      } else if (act === 'play') {
        if (playState.activeKey === 'fux' && !state.fux.demo) {
          stopLearnPlayback();
          state.fux.playStep = -1;
          mountFuxStage(container, host);
          return;
        }
        state.fux.demo = false;
        const pair = getFuxPair(phase, pickIdx, 'task');
        const cpPlay = getFuxDraft(phase, pickIdx);
        const ti = host && host.melodicTrack ? host.melodicTrack() : 0;
        const ti2 = host && host.melodicTrack ? host.melodicTrack(1) : ti;
        const evs = [];
        for (const n of pair.cf) evs.push({ at: n.s, fn: () => host.playNote(ti2, n.n, Math.max(180, n.l * stepMs * 0.92), 78) });
        for (const n of cpPlay) evs.push({ at: n.s, fn: () => host.playNote(ti, n.n, Math.max(180, n.l * stepMs * 0.92), 104) });
        scheduleSequence('fux', evs, {
          bpm,
          totalSteps: gr.end,
          onTick: updatePlayhead,
          onStop: () => { state.fux.playStep = -1; if (container.isConnected) mountFuxStage(container, host); },
        });
        mountFuxStage(container, host);
      } else if (act === 'demo' && phase.hasExample) {
        if (playState.activeKey === 'fux' && state.fux.demo) {
          stopLearnPlayback();
          state.fux.demo = false;
          state.fux.playStep = -1;
          mountFuxStage(container, host);
          return;
        }
        state.fux.demo = true;
        const ex = getFuxPair(phase, pickIdx, 'example');
        const ti = host && host.melodicTrack ? host.melodicTrack() : 0;
        const ti2 = host && host.melodicTrack ? host.melodicTrack(1) : ti;
        const evs = [];
        for (const n of ex.cf) evs.push({ at: n.s, fn: () => host.playNote(ti2, n.n, Math.max(180, n.l * stepMs * 0.92), 78) });
        for (const n of ex.cp) evs.push({ at: n.s, fn: () => host.playNote(ti, n.n, Math.max(180, n.l * stepMs * 0.92), 104) });
        scheduleSequence('fux', evs, {
          bpm,
          totalSteps: gr.end,
          demo: true,
          onTick: updatePlayhead,
          onStop: () => {
            state.fux.demo = false;
            state.fux.playStep = -1;
            if (container.isConnected) mountFuxStage(container, host);
          },
        });
        mountFuxStage(container, host);
      } else if (act === 'load') {
        if (host && host.loadPatternToTimeline) {
          const pair = getFuxPair(phase, pickIdx, 'task');
          const cpPlay = getFuxDraft(phase, pickIdx);
          host.loadPatternToTimeline([
            { name: 'CANTUS', notes: pair.cf, len: gr.end },
            { name: 'LINE', notes: cpPlay.length ? cpPlay : phase.exCp, len: gr.end },
          ], 'FUX ' + phase.title);
        }
      }
    });
  });
}

// ============================================================================
// 2. INTERACTIVE HARMONY, BASS, AND DRUMS COURSE STAGES
// ============================================================================
function mountHarmonyStage(container, course, phase, host) {
  const pi = phase.idx;
  if (!state.harmony.drafts[pi]) {
    state.harmony.drafts[pi] = {
      low: phase.taskLow.map(x => Object.assign({}, x)),
      high: phase.taskHigh.map(x => Object.assign({}, x)),
    };
  }
  const draft = state.harmony.drafts[pi];
  const ruleKey = String(phase.check || 'harmony:shapes').split(':')[1] || 'shapes';
  const HA = root.S88Harmony;
  const f = HA ? HA.fromTracks([draft.low, draft.high]) : { voices: [[], [], [], []], track: [] };
  const checkRes = HA ? HA.check({ voices: f.voices.slice(0, 4), track: f.track, key: phase.key || 0, scale: phase.scale || 'MAJOR', rules: ruleKey }) : { ok: true, marks: [], chords: [] };
  const slots = [0, 8, 16, 24, 32, 40, 48, 56];
  const rows = [];
  for (let m = 79; m >= 40; m--) {
    if (MAJOR_SCALE.includes(pc(m))) rows.push(m);
  }
  const maxStep = Math.max(24, ...phase.exLow.concat(phase.exHigh, phase.ansLow, phase.ansHigh, draft.low, draft.high).map(x => x.s + (x.l || 8)));
  const nCols = Math.max(3, Math.min(8, Math.ceil(maxStep / 8)));
  const activeSlots = slots.slice(0, nCols);

  const chordLabels = activeSlots.map(sl => {
    const notesAt = draft.low.concat(draft.high).filter(x => x.s === sl).map(x => x.n);
    const id = (HA && notesAt.length) ? HA.identify(notesAt, phase.key || 0, phase.scale || 'MAJOR') : null;
    return id ? id.name : '—';
  });

  const W = 780, H = 340, lw = 42, top = 32, foot = 26;
  const gx = lw + 6, gw = W - gx - 10, gh = H - top - foot;
  const rh = gh / rows.length;
  const cw = gw / nCols;
  const svgParts = [`<svg id="harm-grid-svg" class="fux-svg" viewBox="0 0 ${W} ${H}" width="100%">`, `<rect width="${W}" height="${H}" fill="#14191D"/>`];
  activeSlots.forEach((sl, ci) => {
    const x = gx + ci * cw;
    svgParts.push(`<rect x="${x + 1}" y="${top}" width="${cw - 2}" height="${gh}" fill="${ci % 2 ? '#1A2026' : '#20272E'}" stroke="#33414E" stroke-width="1"/>`);
    svgParts.push(`<text x="${x + cw / 2}" y="${top - 10}" text-anchor="middle" fill="#FFB800" font-family="monospace" font-size="11" font-weight="900">${ci + 1}: ${escapeHtml(chordLabels[ci])}</text>`);
  });
  rows.forEach((n, ri) => {
    const y = top + ri * rh;
    const isC = pc(n) === 0;
    if (isC) svgParts.push(`<line x1="${gx}" y1="${y + rh}" x2="${gx + gw}" y2="${y + rh}" stroke="#485664" stroke-width="1"/>`);
    if (isC || n === 64 || n === 55 || n === 43) {
      svgParts.push(`<text x="${lw}" y="${y + rh / 2 + 3.5}" text-anchor="end" fill="${isC ? '#FFB800' : '#8A98A5'}" font-family="monospace" font-size="9" font-weight="700">${noteName(n)}</text>`);
    }
  });
  draft.low.forEach(nt => {
    const ci = activeSlots.indexOf(nt.s), ri = rows.indexOf(nt.n);
    if (ci < 0 || ri < 0) return;
    svgParts.push(`<rect x="${gx + ci * cw + 4}" y="${top + ri * rh + 1}" width="${cw - 8}" height="${Math.max(5, rh - 2)}" fill="#3B9EFF" stroke="#111" stroke-width="1"/>`);
  });
  draft.high.forEach(nt => {
    const ci = activeSlots.indexOf(nt.s), ri = rows.indexOf(nt.n);
    if (ci < 0 || ri < 0) return;
    svgParts.push(`<rect x="${gx + ci * cw + 4}" y="${top + ri * rh + 1}" width="${cw - 8}" height="${Math.max(5, rh - 2)}" fill="#FFB800" stroke="#111" stroke-width="1"/>`);
  });
  svgParts.push(`<text x="${gx}" y="${H - 8}" fill="#9AA7B4" font-family="monospace" font-size="10">Click cells: &lt; C4 adds to LOWER (Bass/Tenor · Blue) · ≥ C4 adds to UPPER (Alto/Soprano · Amber)</text>`);
  svgParts.push(`</svg>`);

  const firstMsg = checkRes.ok ? 'All 4-voice harmony rules pass!' : (checkRes.marks && checkRes.marks[0] ? checkRes.marks[0].text : 'Add notes to build 4-voice chords.');
  const cardsHtml = (phase.cards || []).map(c => `<p class="raw-learn-prose">${escapeHtml(c)}</p>`).join('');

  container.innerHTML = `
    <div class="raw-fux-wrap">
      <div class="raw-card-title">HARMONY · ${pi + 1} / ${course.phases.length} · ${escapeHtml(phase.title)}</div>
      <div class="raw-fux-toolbar">
        <button type="button" class="p-btn t-green" data-h-act="play-ex">HEAR EXAMPLE</button>
        <button type="button" class="p-btn t-blue" data-h-act="play-mine">HEAR MINE</button>
        <button type="button" class="p-btn" data-h-act="model">MODEL ANSWER</button>
        <button type="button" class="p-btn" data-h-act="clear">CLEAR</button>
        <button type="button" class="p-btn t-amber" data-h-act="load">LOAD IN TIMELINE</button>
      </div>
      <div class="raw-fux-board">${svgParts.join('')}</div>
      <div class="raw-fux-say ${checkRes.ok ? 'is-ok' : 'is-warn'}">${escapeHtml(firstMsg)}</div>
      <div class="raw-fux-foot">
        <div class="raw-card">
          <div class="raw-card-title">LESSON</div>
          ${cardsHtml}
          <div class="raw-learn-task">TASK: ${escapeHtml(phase.task)}</div>
        </div>
        <div class="raw-card">
          <div class="raw-card-title">ENGRAVED CHORALE</div>
          <div id="harm-abc-preview" class="raw-learn-abc"></div>
        </div>
      </div>
    </div>
  `;

  const abcEl = container.querySelector('#harm-abc-preview');
  renderAbcInto(abcEl, twoVoiceToAbc(phase.title, draft.high.length ? draft.high : phase.exHigh, draft.low.length ? draft.low : phase.exLow, phase.bpm || 72, { upperName: 'UPPER', lowerName: 'LOWER', lowerClef: 'bass' }), 420);

  const svg = container.querySelector('#harm-grid-svg');
  if (svg) {
    svg.addEventListener('click', ev => {
      const r = svg.getBoundingClientRect();
      const vx = ((ev.clientX - r.left) / Math.max(1, r.width)) * W;
      const vy = ((ev.clientY - r.top) / Math.max(1, r.height)) * H;
      const ci = Math.floor((vx - gx) / cw);
      const ri = Math.floor((vy - top) / rh);
      if (ci < 0 || ci >= nCols || ri < 0 || ri >= rows.length) return;
      const sl = activeSlots[ci];
      const n = rows[ri];
      const arr = n < 60 ? draft.low : draft.high;
      const idx = arr.findIndex(x => x.s === sl && x.n === n);
      if (idx >= 0) arr.splice(idx, 1);
      else arr.push({ s: sl, n, l: 8, v: 90 });
      if (host && host.playNote) host.playNote(host.melodicTrack ? host.melodicTrack() : 0, n, 420, 96);
      mountHarmonyStage(container, course, phase, host);
    });
  }

  container.querySelectorAll('[data-h-act]').forEach(btn => {
    btn.addEventListener('click', () => {
      const act = btn.getAttribute('data-h-act');
      const ti = host && host.melodicTrack ? host.melodicTrack() : 0;
      const stepMs = 60000 / (phase.bpm || 72) / 4;
      if (act === 'model') {
        draft.low = phase.ansLow.map(x => Object.assign({}, x));
        draft.high = phase.ansHigh.map(x => Object.assign({}, x));
        mountHarmonyStage(container, course, phase, host);
      } else if (act === 'clear') {
        draft.low = []; draft.high = [];
        mountHarmonyStage(container, course, phase, host);
      } else if (act === 'play-ex' || act === 'play-mine') {
        const ns = act === 'play-ex' ? phase.exLow.concat(phase.exHigh) : draft.low.concat(draft.high);
        scheduleSequence('harmony', ns.map(x => ({ at: x.s, fn: () => host.playNote(ti, x.n, Math.max(260, x.l * stepMs * 0.9), 84) })), { bpm: phase.bpm || 72, totalSteps: Math.max(32, maxStep) });
      } else if (act === 'load' && host && host.loadPatternToTimeline) {
        const srcL = draft.low.length ? draft.low : phase.exLow;
        const srcH = draft.high.length ? draft.high : phase.exHigh;
        host.loadPatternToTimeline([
          { name: 'LOWER', notes: srcL, len: Math.max(32, nCols * 8) },
          { name: 'UPPER', notes: srcH, len: Math.max(32, nCols * 8) },
        ], 'HARMONY ' + phase.title);
      }
    });
  });
}

function mountBassStage(container, course, phase, host) {
  const pi = phase.idx;
  if (!state.bass.drafts[pi]) {
    state.bass.drafts[pi] = phase.taskCp.map(x => Object.assign({}, x));
  }
  const bassNotes = state.bass.drafts[pi];
  const ruleKey = String(phase.check || 'bass:roots').split(':')[1] || 'roots';
  const BB = root.S88Bass;
  const spec = (BB && BB.RULESETS && BB.RULESETS[ruleKey]) || { grid: 4 };
  const grid = Math.max(2, spec.grid === 1 ? 2 : spec.grid); // keep clickable on screen (2-step for 16ths/acid)
  const checkRes = BB ? BB.check({ chords: phase.taskChords, bass: bassNotes, key: phase.key || 0, scale: phase.scale || 'MAJOR', rules: ruleKey, mono: true, len: 64 }) : { ok: true, marks: [] };

  const rows = [];
  for (let n = 55; n >= 28; n--) rows.push(n);
  const W = 820, H = 310, lw = 42, top = 34, foot = 20;
  const gx = lw + 6, gw = W - gx - 10, gh = H - top - foot;
  const rh = gh / rows.length;
  const X = s => gx + (s / 64) * gw;
  const svgParts = [`<svg id="bass-grid-svg" class="fux-svg" viewBox="0 0 ${W} ${H}" width="100%">`, `<rect width="${W}" height="${H}" fill="#14191D"/>`];

  (phase.taskChords || []).forEach((ch, ci) => {
    const x = X(ch.s), w = X(ch.s + ch.l) - x;
    svgParts.push(`<rect x="${x}" y="${top}" width="${w}" height="${gh}" fill="${ci % 2 ? '#1A2026' : '#20272E'}" stroke="#3A4652" stroke-width="1.5"/>`);
    svgParts.push(`<text x="${x + w / 2}" y="${top - 10}" text-anchor="middle" fill="#FFB800" font-family="monospace" font-size="12" font-weight="900">BAR ${ci + 1}: ${escapeHtml(ch.name)}</text>`);
    // Subtle chord-root band
    rows.forEach((n, ri) => {
      if (pc(n) === ch.root) {
        svgParts.push(`<rect x="${x + 1}" y="${top + ri * rh}" width="${w - 2}" height="${rh}" fill="rgba(63,224,125,0.12)"/>`);
      }
    });
  });
  for (let s = 0; s < 64; s += 4) {
    svgParts.push(`<line x1="${X(s)}" y1="${top}" x2="${X(s)}" y2="${top + gh}" stroke="#2B3540" stroke-width="1"/>`);
  }
  rows.forEach((n, ri) => {
    if (pc(n) === 0 || n === 40 || n === 45 || n === 50) {
      svgParts.push(`<text x="${lw}" y="${top + ri * rh + rh / 2 + 3}" text-anchor="end" fill="${pc(n) === 0 ? '#FFB800' : '#8A98A5'}" font-family="monospace" font-size="9" font-weight="700">${noteName(n)}</text>`);
    }
  });
  bassNotes.forEach(nt => {
    const ri = rows.indexOf(nt.n);
    if (ri < 0) return;
    const x = X(nt.s), w = Math.max(8, (nt.l / 64) * gw - 2);
    const col = nt.a ? '#FF4B4B' : nt.g ? '#3B9EFF' : '#FFB800';
    svgParts.push(`<rect x="${x + 1}" y="${top + ri * rh + 1}" width="${w}" height="${Math.max(5, rh - 2)}" fill="${col}" stroke="#111" stroke-width="1"/>`);
  });
  svgParts.push(`</svg>`);

  const msg = checkRes.ok ? 'All bass line rules pass!' : (checkRes.marks && checkRes.marks[0] ? checkRes.marks[0].text : 'Write your bass line under the chords.');
  const cardsHtml = (phase.cards || []).map(c => `<p class="raw-learn-prose">${escapeHtml(c)}</p>`).join('');

  container.innerHTML = `
    <div class="raw-fux-wrap">
      <div class="raw-card-title">BASS LINES · ${pi + 1} / ${course.phases.length} · ${escapeHtml(phase.title)}</div>
      <div class="raw-fux-toolbar">
        <button type="button" class="p-btn t-green" data-b-act="play-ex">HEAR EXAMPLE</button>
        <button type="button" class="p-btn t-blue" data-b-act="play-mine">HEAR MINE</button>
        <button type="button" class="p-btn" data-b-act="model">MODEL ANSWER</button>
        <button type="button" class="p-btn" data-b-act="clear">CLEAR</button>
        <button type="button" class="p-btn ${state.bass.tool === 'normal' ? 'active t-amber' : ''}" data-b-tool="normal">NOTE</button>
        <button type="button" class="p-btn ${state.bass.tool === 'accent' ? 'active t-red' : ''}" data-b-tool="accent">ACCENT (!)</button>
        <button type="button" class="p-btn ${state.bass.tool === 'slide' ? 'active t-blue' : ''}" data-b-tool="slide">SLIDE (^)</button>
        <button type="button" class="p-btn t-blue" data-b-act="load">LOAD IN TIMELINE</button>
      </div>
      <div class="raw-fux-board">${svgParts.join('')}</div>
      <div class="raw-fux-say ${checkRes.ok ? 'is-ok' : 'is-warn'}">${escapeHtml(msg)}</div>
      <div class="raw-card">
        <div class="raw-card-title">LESSON (GREEN SHADING = CHORD ROOT)</div>
        ${cardsHtml}
        <div class="raw-learn-task">TASK: ${escapeHtml(phase.task)}</div>
      </div>
    </div>
  `;

  const svg = container.querySelector('#bass-grid-svg');
  if (svg) {
    svg.addEventListener('click', ev => {
      const r = svg.getBoundingClientRect();
      const vx = ((ev.clientX - r.left) / Math.max(1, r.width)) * W;
      const vy = ((ev.clientY - r.top) / Math.max(1, r.height)) * H;
      const stepRaw = ((vx - gx) / gw) * 64;
      const ri = Math.floor((vy - top) / rh);
      if (stepRaw < 0 || stepRaw >= 64 || ri < 0 || ri >= rows.length) return;
      const s = Math.floor(stepRaw / grid) * grid;
      const n = rows[ri];
      const existing = bassNotes.findIndex(x => x.s === s && x.n === n);
      if (existing >= 0) {
        bassNotes.splice(existing, 1);
      } else {
        // Mono line: replace note at same step
        const same = bassNotes.findIndex(x => x.s === s);
        if (same >= 0) bassNotes.splice(same, 1);
        const o = { s, n, l: grid, v: state.bass.tool === 'accent' ? 120 : 100 };
        if (state.bass.tool === 'accent') o.a = 1;
        if (state.bass.tool === 'slide') o.g = 1;
        bassNotes.push(o);
      }
      if (host && host.playNote) host.playNote(host.melodicTrack ? host.melodicTrack() : 0, n, 280, 102);
      mountBassStage(container, course, phase, host);
    });
  }

  container.querySelectorAll('[data-b-tool]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.bass.tool = btn.getAttribute('data-b-tool');
      mountBassStage(container, course, phase, host);
    });
  });

  container.querySelectorAll('[data-b-act]').forEach(btn => {
    btn.addEventListener('click', () => {
      const act = btn.getAttribute('data-b-act');
      const ti = host && host.melodicTrack ? host.melodicTrack() : 0;
      const ti2 = host && host.melodicTrack ? host.melodicTrack(1) : ti;
      const stepMs = 60000 / (phase.bpm || 100) / 4;
      if (act === 'model') {
        state.bass.drafts[pi] = phase.ansCp.map(x => Object.assign({}, x));
        mountBassStage(container, course, phase, host);
      } else if (act === 'clear') {
        state.bass.drafts[pi] = [];
        mountBassStage(container, course, phase, host);
      } else if (act === 'play-ex' || act === 'play-mine') {
        const ch = act === 'play-ex' ? phase.exChordNotes : phase.taskChordNotes;
        const bn = act === 'play-ex' ? phase.exCp : bassNotes;
        const evs = [];
        ch.forEach(x => evs.push({ at: x.s, fn: () => host.playNote(ti2, x.n, Math.max(200, x.l * stepMs * 0.9), 64) }));
        bn.forEach(x => evs.push({ at: x.s, fn: () => host.playNote(ti, x.n, Math.max(140, x.l * stepMs * 0.92), x.a ? 120 : 102) }));
        scheduleSequence('bass', evs, { bpm: phase.bpm || 100, totalSteps: 64 });
      } else if (act === 'load' && host && host.loadPatternToTimeline) {
        host.loadPatternToTimeline([
          { name: 'CHORDS', notes: phase.taskChordNotes, len: 64 },
          { name: 'BASS', notes: bassNotes.length ? bassNotes : phase.exCp, len: 64 },
        ], 'BASS ' + phase.title);
      }
    });
  });
}

function mountDrumsStage(container, course, phase, host) {
  const pi = phase.idx;
  if (!state.drums.drafts[pi]) {
    state.drums.drafts[pi] = phase.taskHits.map(x => Object.assign({}, x));
  }
  const hits = state.drums.drafts[pi];
  const bar = state.drums.bar % 4;
  const z = bar * 16;
  const ruleKey = String(phase.check || 'drums:floor').split(':')[1] || 'floor';
  const DD = root.S88Drums;
  const sw = state.drums.swing[pi] != null ? state.drums.swing[pi] : (phase.swing || 50);
  const checkRes = DD ? DD.check({ hits, len: 64, swing: sw, swingDiv: 16, rules: ruleKey }) : { ok: true, marks: [] };

  const gridRows = DRUM_PAD_NAMES.map((nm, pad) => {
    const cells = [];
    for (let i = 0; i < 16; i++) {
      const s = z + i;
      const hit = hits.find(h => h.s === s && h.n === pad);
      const cls = ['raw-dcell', i % 4 === 0 ? 'is-beat' : ''];
      let lbl = '';
      if (hit) {
        if (hit.r >= 2) { cls.push('is-roll'); lbl = 'R'; }
        else if (hit.a) { cls.push('is-acc'); lbl = 'X'; }
        else if (hit.v <= 50) { cls.push('is-ghost'); lbl = 'g'; }
        else { cls.push('is-on'); lbl = '●'; }
      }
      cells.push(`<button type="button" class="${cls.join(' ')}" data-d-pad="${pad}" data-d-step="${s}">${lbl}</button>`);
    }
    return `<div class="raw-drow"><div class="raw-dpad">${nm}</div><div class="raw-dcells">${cells.join('')}</div></div>`;
  }).join('');

  const barTabs = [0, 1, 2, 3].map(b => `<button type="button" class="p-btn ${b === bar ? 'active t-amber' : ''}" data-d-bar="${b}">BAR ${b + 1}</button>`).join('');
  const msg = checkRes.ok ? 'Groove passes every check for ' + phase.title + '!' : (checkRes.marks && checkRes.marks[0] ? checkRes.marks[0].text : 'Tap cells to build the groove.');
  const cardsHtml = (phase.cards || []).map(c => `<p class="raw-learn-prose">${escapeHtml(c)}</p>`).join('');

  container.innerHTML = `
    <div class="raw-fux-wrap">
      <div class="raw-card-title">DRUM GROOVES · ${pi + 1} / ${course.phases.length} · ${escapeHtml(phase.title)} (${phase.bpm || 120} BPM)</div>
      <div class="raw-fux-toolbar">
        <button type="button" class="p-btn t-green" data-d-act="play-ex">HEAR EXAMPLE</button>
        <button type="button" class="p-btn t-blue" data-d-act="play-mine">HEAR MINE</button>
        <button type="button" class="p-btn" data-d-act="model">MODEL ANSWER</button>
        <button type="button" class="p-btn" data-d-act="copy-all">COPY BAR 1 → ALL</button>
        <button type="button" class="p-btn" data-d-act="clear">CLEAR</button>
        <button type="button" class="p-btn t-blue" data-d-act="load">LOAD IN TIMELINE</button>
      </div>
      <div class="raw-fux-toolbar">
        ${barTabs}
        <span class="raw-grp-lbl">HIT:</span>
        <button type="button" class="p-btn ${state.drums.tool === 'hit' ? 'active t-amber' : ''}" data-d-tool="hit">HIT</button>
        <button type="button" class="p-btn ${state.drums.tool === 'accent' ? 'active t-red' : ''}" data-d-tool="accent">ACCENT</button>
        <button type="button" class="p-btn ${state.drums.tool === 'ghost' ? 'active t-cyan' : ''}" data-d-tool="ghost">GHOST</button>
        <button type="button" class="p-btn ${state.drums.tool === 'roll' ? 'active t-violet' : ''}" data-d-tool="roll">ROLL</button>
        <span class="raw-grp-lbl">SWING: ${sw}%</span>
        <button type="button" class="p-btn" data-d-act="swing-dn">-</button>
        <button type="button" class="p-btn" data-d-act="swing-up">+</button>
      </div>
      <div class="raw-dgrid">${gridRows}</div>
      <div class="raw-fux-say ${checkRes.ok ? 'is-ok' : 'is-warn'}">${escapeHtml(msg)}</div>
      <div class="raw-card">
        <div class="raw-card-title">LESSON</div>
        ${cardsHtml}
        <div class="raw-learn-task">TASK: ${escapeHtml(phase.task)}</div>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-d-bar]').forEach(btn => {
    btn.addEventListener('click', () => { state.drums.bar = Number(btn.getAttribute('data-d-bar')) || 0; mountDrumsStage(container, course, phase, host); });
  });
  container.querySelectorAll('[data-d-tool]').forEach(btn => {
    btn.addEventListener('click', () => { state.drums.tool = btn.getAttribute('data-d-tool'); mountDrumsStage(container, course, phase, host); });
  });
  container.querySelectorAll('[data-d-pad]').forEach(btn => {
    btn.addEventListener('click', () => {
      const pad = Number(btn.getAttribute('data-d-pad'));
      const s = Number(btn.getAttribute('data-d-step'));
      const idx = hits.findIndex(h => h.s === s && h.n === pad);
      if (idx >= 0) {
        hits.splice(idx, 1);
      } else {
        const o = { s, n: pad, l: 1, v: state.drums.tool === 'accent' ? 120 : state.drums.tool === 'ghost' ? 36 : 96 };
        if (state.drums.tool === 'accent') o.a = 1;
        if (state.drums.tool === 'roll') o.r = 3;
        hits.push(o);
      }
      if (host && host.playDrum) host.playDrum(pad, state.drums.tool === 'ghost' ? 40 : 104);
      mountDrumsStage(container, course, phase, host);
    });
  });
  container.querySelectorAll('[data-d-act]').forEach(btn => {
    btn.addEventListener('click', () => {
      const act = btn.getAttribute('data-d-act');
      const bpm = phase.bpm || 120;
      const stepMs = 60000 / bpm / 4;
      if (act === 'swing-dn') { state.drums.swing[pi] = Math.max(50, sw - 4); mountDrumsStage(container, course, phase, host); }
      else if (act === 'swing-up') { state.drums.swing[pi] = Math.min(75, sw + 4); mountDrumsStage(container, course, phase, host); }
      else if (act === 'model') {
        state.drums.drafts[pi] = phase.ansHits.map(x => Object.assign({}, x));
        if (phase.ansSwing != null) state.drums.swing[pi] = phase.ansSwing;
        mountDrumsStage(container, course, phase, host);
      } else if (act === 'clear') {
        state.drums.drafts[pi] = [];
        mountDrumsStage(container, course, phase, host);
      } else if (act === 'copy-all') {
        const bar0 = hits.filter(h => h.s >= 0 && h.s < 16);
        const next = [];
        for (let b = 0; b < 4; b++) bar0.forEach(h => next.push(Object.assign({}, h, { s: h.s + b * 16 })));
        state.drums.drafts[pi] = next;
        mountDrumsStage(container, course, phase, host);
      } else if (act === 'play-ex' || act === 'play-mine') {
        const list = act === 'play-ex' ? phase.exHits : hits;
        const evs = list.map(h => {
          const swingOff = (h.s % 2 === 1 && sw > 50) ? ((sw - 50) / 50) * 0.65 : 0;
          return { at: h.s + swingOff, fn: () => host.playDrum(h.n, h.a ? 122 : h.v || 96) };
        });
        scheduleSequence('drums', evs, { bpm, totalSteps: 64 });
      } else if (act === 'load' && host && host.loadPatternToTimeline) {
        host.loadPatternToTimeline([{ name: 'DRUMS', notes: hits.length ? hits : phase.exHits, len: 64, isDrum: true }], 'DRUMS ' + phase.title);
      }
    });
  });
}

function mountCourseStage(container, courseId, phaseIdx, host) {
  if (!container) return;
  const cid = courseId || 'counterpoint';
  if (cid === 'counterpoint') {
    mountFuxStage(container, host, phaseIdx);
    return;
  }
  const course = state.courses[cid];
  if (!course || !course.phases.length) {
    container.innerHTML = '<div class="raw-note-txt">Loading ' + escapeHtml(cid) + ' course…</div>';
    return;
  }
  const pi = Math.max(0, Math.min(course.phases.length - 1, phaseIdx || 0));
  const phase = course.phases[pi];
  if (cid === 'harmony') mountHarmonyStage(container, course, phase, host);
  else if (cid === 'bass') mountBassStage(container, course, phase, host);
  else if (cid === 'drums') mountDrumsStage(container, course, phase, host);
}

// ============================================================================
// 3. INTERACTIVE STUDIOS STAGE (CHORDS & FORM)
// ============================================================================
function diatonicChordMidis(degIdx, keyPc) {
  const root = 48 + pc((keyPc || 0) + MAJOR_SCALE[degIdx]);
  const third = 48 + pc((keyPc || 0) + MAJOR_SCALE[(degIdx + 2) % 7]) + (degIdx + 2 >= 7 ? 12 : 0);
  const fifth = 48 + pc((keyPc || 0) + MAJOR_SCALE[(degIdx + 4) % 7]) + (degIdx + 4 >= 7 ? 12 : 0);
  return [root, third, fifth];
}
function diatonicChordName(degIdx, keyPc) {
  const r = pc((keyPc || 0) + MAJOR_SCALE[degIdx]);
  return LETTERS_SHARP[r] + (degIdx === 6 ? '°' : (degIdx === 1 || degIdx === 2 || degIdx === 5) ? 'm' : '');
}

function mountStudiosStage(container, studioId, host) {
  if (!container) return;
  const sid = studioId === 'form' ? 'form' : 'chords';
  const song = host && host.getSong ? host.getSong() : null;
  const keyPc = song ? (song.key || 0) : 0;

  if (sid === 'chords') {
    const si = Math.max(0, Math.min(CHORDS_STUDIO_STEPS.length - 1, state.studios.chordsStep));
    const st = CHORDS_STUDIO_STEPS[si];
    const slots = state.studios.chordsSlots;
    const ok = st.want.every((w, i) => w ? slots[i] === ROMAN_NUMS.indexOf(w) : slots[i] >= 0)
      && (!st.ends.length || st.ends.includes(ROMAN_NUMS[slots[3]]));
    if (ok) state.studios.chordsWon[si] = true;

    const slotHtml = slots.map((d, i) => `
      <button type="button" class="raw-st-slot ${d >= 0 ? 'is-filled' : ''}" data-cs-clear="${i}">
        <span class="raw-st-slot-num">${i + 1}</span>
        <span class="raw-st-slot-roman">${d >= 0 ? ROMAN_NUMS[d] : '—'}</span>
        <span class="raw-st-slot-name">${d >= 0 ? diatonicChordName(d, keyPc) : 'EMPTY'}</span>
      </button>
    `).join('');

    const numBtns = ROMAN_NUMS.map((num, d) => `
      <button type="button" class="p-btn t-blue raw-st-num" data-cs-add="${d}">
        <strong>${num}</strong> <small>${diatonicChordName(d, keyPc)}</small>
      </button>
    `).join('');

    const stepBtns = CHORDS_STUDIO_STEPS.map((s, i) => `<button type="button" class="p-btn ${i === si ? 'active t-amber' : (state.studios.chordsWon[i] ? 't-green' : '')}" data-cs-step="${i}">${state.studios.chordsWon[i] ? '✓ ' : ''}${i + 1}. ${escapeHtml(s.goal)}</button>`).join('');

    container.innerHTML = `
      <div class="raw-fux-wrap">
        <div class="raw-fux-steps">${stepBtns}</div>
        <div class="raw-fux-banner">
          <div class="raw-fux-goal">
            <div class="raw-card-title">CHORDS STUDIO · ${si + 1} / ${CHORDS_STUDIO_STEPS.length} · ${escapeHtml(st.goal.toUpperCase())}</div>
            <div class="raw-fux-ask">${escapeHtml(st.ask)}</div>
          </div>
          <span class="raw-fux-count ${ok ? 'is-ok' : ''}">${ok ? 'GOOD!' : 'KEEP GOING'}</span>
        </div>
        <div class="raw-st-slots">${slotHtml}</div>
        <div class="raw-cluster">${numBtns}</div>
        <div class="raw-fux-toolbar">
          <button type="button" class="p-btn t-green" data-cs-act="play">PLAY PROGRESSION</button>
          <button type="button" class="p-btn t-blue" data-cs-act="show">SHOW ME</button>
          <button type="button" class="p-btn" data-cs-act="clear">CLEAR</button>
          <button type="button" class="p-btn" data-cs-act="cof">OPEN CIRCLE OF FIFTHS</button>
          ${si < CHORDS_STUDIO_STEPS.length - 1 ? `<button type="button" class="p-btn ${ok ? 'active t-green' : ''}" data-cs-act="next">NEXT →</button>` : ''}
        </div>
        <div class="raw-fux-say ${ok ? 'is-ok' : ''}">${escapeHtml(ok ? 'GOOD! ' + st.recap : st.recap)}</div>
      </div>
    `;

    const playChordIdx = (d, dur = 540) => {
      if (d < 0 || !host || !host.playNote) return;
      const ti = host.melodicTrack ? host.melodicTrack() : 0;
      diatonicChordMidis(d, keyPc).forEach(n => host.playNote(ti, n, dur, 86));
    };
    container.querySelectorAll('[data-cs-step]').forEach(b => b.addEventListener('click', () => {
      state.studios.chordsStep = Number(b.getAttribute('data-cs-step')) || 0;
      state.studios.chordsSlots = [-1, -1, -1, -1];
      mountStudiosStage(container, 'chords', host);
    }));
    container.querySelectorAll('[data-cs-add]').forEach(b => b.addEventListener('click', () => {
      const d = Number(b.getAttribute('data-cs-add'));
      let idx = slots.indexOf(-1);
      if (idx < 0) { slots.shift(); slots.push(d); } else { slots[idx] = d; }
      playChordIdx(d, 480);
      mountStudiosStage(container, 'chords', host);
    }));
    container.querySelectorAll('[data-cs-clear]').forEach(b => b.addEventListener('click', () => {
      const idx = Number(b.getAttribute('data-cs-clear'));
      slots[idx] = -1;
      mountStudiosStage(container, 'chords', host);
    }));
    container.querySelectorAll('[data-cs-act]').forEach(b => b.addEventListener('click', () => {
      const act = b.getAttribute('data-cs-act');
      if (act === 'clear') { state.studios.chordsSlots = [-1, -1, -1, -1]; mountStudiosStage(container, 'chords', host); }
      else if (act === 'next') { state.studios.chordsStep = Math.min(CHORDS_STUDIO_STEPS.length - 1, si + 1); state.studios.chordsSlots = [-1, -1, -1, -1]; mountStudiosStage(container, 'chords', host); }
      else if (act === 'cof' && host && host.openHarmonyLab) host.openHarmonyLab();
      else if (act === 'play') {
        const evs = slots.map((d, i) => ({ at: i * 4, fn: () => playChordIdx(d, 640) }));
        scheduleSequence('studio-chords', evs, { bpm: 100, totalSteps: 16 });
      } else if (act === 'show') {
        const wantIdx = st.want.map(w => w ? ROMAN_NUMS.indexOf(w) : 0);
        const evs = wantIdx.map((d, i) => ({ at: i * 4, fn: () => playChordIdx(d, 640) }));
        scheduleSequence('studio-chords', evs, { bpm: 100, totalSteps: Math.max(4, wantIdx.length * 4) });
      }
    }));
    return;
  }

  // FORM studio
  const si = Math.max(0, Math.min(FORM_STUDIO_STEPS.length - 1, state.studios.formStep));
  const st = FORM_STUDIO_STEPS[si];
  const order = state.studios.formOrder;
  const ruleMet = r => {
    if (r.first && order[0] !== r.first) return false;
    if (r.prefix && !r.prefix.every((k, i) => order[i] === k)) return false;
    if (r.twice && order.filter(k => k === r.twice).length < 2) return false;
    if (r.before) { const i = order.indexOf(r.before[0]); if (i < 0 || order.indexOf(r.before[1], i + 1) < 0) return false; }
    if (r.last && order[order.length - 1] !== r.last) return false;
    if (r.min && order.length < r.min) return false;
    return true;
  };
  const ruleText = r => r.first ? 'START WITH ' + r.first
    : r.prefix ? 'BEGIN ' + r.prefix.join(' → ')
    : r.twice ? r.twice + ' TWICE'
    : r.before ? r.before[0] + ' THEN ' + r.before[1]
    : r.last ? 'END WITH ' + r.last
    : r.min ? r.min + ' SECTIONS OR MORE' : '';
  const miss = st.rules.find(r => !ruleMet(r));
  const ok = !miss;
  if (ok) state.studios.formWon[si] = true;

  const blockPalette = ['INTRO', 'VERSE', 'CHORUS', 'BRIDGE', 'OUTRO'].map(k => `<button type="button" class="p-btn t-violet" data-fm-add="${k}">+ ${k}</button>`).join('');
  const placedHtml = order.length
    ? order.map((k, i) => `<button type="button" class="p-btn active t-amber" data-fm-rm="${i}">${i + 1}. ${k} ×</button>`).join('')
    : '<span class="raw-note-txt">Click blocks below to build your song form…</span>';
  const stepBtns = FORM_STUDIO_STEPS.map((s, i) => `<button type="button" class="p-btn ${i === si ? 'active t-amber' : (state.studios.formWon[i] ? 't-green' : '')}" data-fm-step="${i}">${state.studios.formWon[i] ? '✓ ' : ''}${i + 1}. ${escapeHtml(s.goal)}</button>`).join('');

  container.innerHTML = `
    <div class="raw-fux-wrap">
      <div class="raw-fux-steps">${stepBtns}</div>
      <div class="raw-fux-banner">
        <div class="raw-fux-goal">
          <div class="raw-card-title">FORM STUDIO · ${si + 1} / ${FORM_STUDIO_STEPS.length} · ${escapeHtml(st.goal.toUpperCase())}</div>
          <div class="raw-fux-ask">${escapeHtml(st.ask)}</div>
        </div>
        <span class="raw-fux-count ${ok ? 'is-ok' : ''}">${ok ? 'GOOD!' : (miss ? ruleText(miss) : '')}</span>
      </div>
      <div class="raw-card"><div class="raw-card-title">YOUR SONG ORDER (${order.length})</div><div class="raw-cluster">${placedHtml}</div></div>
      <div class="raw-cluster">${blockPalette}</div>
      <div class="raw-fux-toolbar">
        <button type="button" class="p-btn t-green" data-fm-act="show">FILL EXAMPLE</button>
        <button type="button" class="p-btn" data-fm-act="clear">CLEAR</button>
        ${si < FORM_STUDIO_STEPS.length - 1 ? `<button type="button" class="p-btn ${ok ? 'active t-green' : ''}" data-fm-act="next">NEXT →</button>` : ''}
      </div>
      <div class="raw-fux-say ${ok ? 'is-ok' : ''}">${escapeHtml(ok ? 'GOOD! ' + st.recap : st.recap)}</div>
    </div>
  `;

  container.querySelectorAll('[data-fm-step]').forEach(b => b.addEventListener('click', () => { state.studios.formStep = Number(b.getAttribute('data-fm-step')) || 0; mountStudiosStage(container, 'form', host); }));
  container.querySelectorAll('[data-fm-add]').forEach(b => b.addEventListener('click', () => { if (order.length < 12) order.push(b.getAttribute('data-fm-add')); mountStudiosStage(container, 'form', host); }));
  container.querySelectorAll('[data-fm-rm]').forEach(b => b.addEventListener('click', () => { order.splice(Number(b.getAttribute('data-fm-rm')), 1); mountStudiosStage(container, 'form', host); }));
  container.querySelectorAll('[data-fm-act]').forEach(b => b.addEventListener('click', () => {
    const act = b.getAttribute('data-fm-act');
    if (act === 'clear') { state.studios.formOrder = []; mountStudiosStage(container, 'form', host); }
    else if (act === 'show') { state.studios.formOrder = st.example.slice(); mountStudiosStage(container, 'form', host); }
    else if (act === 'next') { state.studios.formStep = Math.min(FORM_STUDIO_STEPS.length - 1, si + 1); mountStudiosStage(container, 'form', host); }
  }));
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
  parseManualJson,
  formatManualPlainText,
  computeFuxGrid,
  struckFuxNote,
  getFuxPair,
  twoVoiceToAbc,
  stopLearnPlayback,
  mountFuxStage,
  mountCourseStage,
  mountStudiosStage,
  scheduleSequence,
};
})(typeof window !== 'undefined' ? window : globalThis);
