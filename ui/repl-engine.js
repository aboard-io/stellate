// STELLATE 88 — Real Compositional REPL Engine (window.S88Repl)
// Connects the REPL room and global Quick Command Bar directly to Doc.dispatch,
// S88Ops, S88Edits, S88Phrase, S88Abc, presets, local samples, and S88Spl.session.
(function (root) {
'use strict';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const KEY_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_MAP = { DB: 'C#', EB: 'D#', GB: 'F#', AB: 'G#', BB: 'A#' };
const SCALE_NAMES = ['MAJOR', 'MINOR', 'DORIAN', 'PHRYGIAN', 'LYDIAN', 'MIXOLYDIAN', 'LOCRIAN', 'HARMONIC MINOR', 'MELODIC MINOR'];
const SCALE_INTERVALS = {
  MAJOR: [0, 2, 4, 5, 7, 9, 11],
  MINOR: [0, 2, 3, 5, 7, 8, 10],
  DORIAN: [0, 2, 3, 5, 7, 9, 10],
  PHRYGIAN: [0, 1, 3, 5, 7, 8, 10],
  LYDIAN: [0, 2, 4, 6, 7, 9, 11],
  MIXOLYDIAN: [0, 2, 4, 5, 7, 9, 10],
  LOCRIAN: [0, 1, 3, 5, 6, 8, 10],
  'HARMONIC MINOR': [0, 2, 3, 5, 7, 8, 11],
  'MELODIC MINOR': [0, 2, 3, 5, 7, 9, 11],
};
const VIEW_SPECS = [
  ['score', 'Notation & Piano Roll editor'],
  ['arrange', 'Song sections, scenes & chord timeline'],
  ['sound', 'Neural9 & instrument sound designer'],
  ['mix', 'Mixer console, sends, EQ & master'],
  ['learn', 'Interactive theory, Ear & Play labs'],
  ['repl', 'Full SPL Console & System Browser'],
  ['lanes', 'Track lanes & articulation automation'],
  ['ops', 'Operators & modulation routing'],
];
const CMD_SPECS = [
  { cmd: '=', cat: 'COMPOSE', syntax: '= <notes | [chord] | ~ | |>', desc: 'Write a phrase directly to the active pattern', example: '= c4 e g c5 | b4 g f d', takesArgs: true },
  { cmd: 'write', cat: 'COMPOSE', syntax: 'write <phrase>', desc: 'Replace active pattern notes with a phrase', example: 'write c4 e g b', takesArgs: true },
  { cmd: 'append', cat: 'COMPOSE', syntax: 'append <phrase>', desc: 'Append a phrase on the next bar boundary', example: 'append a4 g4 e4 c4', takesArgs: true },
  { cmd: 'show', cat: 'COMPOSE', syntax: 'show', desc: 'Print active pattern as phrase text & prefill editor', example: 'show', takesArgs: false },
  { cmd: 'rows', cat: 'COMPOSE', syntax: 'rows', desc: 'Display active pattern as step-grid rows', example: 'rows', takesArgs: false },
  { cmd: 'style', cat: 'COMPOSE', syntax: 'style <notes|intervals|tracker>', desc: 'Switch phrase display/input notation mode', example: 'style intervals', takesArgs: true },
  { cmd: 'hear', cat: 'COMPOSE', syntax: 'hear', desc: 'Audition the active pattern immediately', example: 'hear', takesArgs: false },
  { cmd: 'abc', cat: 'COMPOSE', syntax: 'abc [ABC notes]', desc: 'Export active pattern to ABC or import ABC notes', example: 'abc CDEF | G2E2', takesArgs: true },
  { cmd: 'up', cat: 'COMPOSE', syntax: 'up <semitones>', desc: 'Transpose active pattern up by semitones', example: 'up 2', takesArgs: true },
  { cmd: 'down', cat: 'COMPOSE', syntax: 'down <semitones>', desc: 'Transpose active pattern down by semitones', example: 'down 2', takesArgs: true },
  { cmd: 'oct', cat: 'COMPOSE', syntax: 'oct <octaves>', desc: 'Shift active pattern by octaves (e.g. 1 or -1)', example: 'oct 1', takesArgs: true },
  { cmd: 'step', cat: 'COMPOSE', syntax: 'step <degrees>', desc: 'Move notes diatonically within song scale', example: 'step 2', takesArgs: true },
  { cmd: 'inv', cat: 'COMPOSE', syntax: 'inv', desc: 'Invert melody intervals around first note', example: 'inv', takesArgs: false },
  { cmd: 'rev', cat: 'COMPOSE', syntax: 'rev', desc: 'Reverse pattern note order (retrograde)', example: 'rev', takesArgs: false },
  { cmd: 'harm', cat: 'COMPOSE', syntax: 'harm [degrees]', desc: 'Add a diatonic harmony voice (default 2 = third)', example: 'harm 2', takesArgs: true },
  { cmd: 'copy', cat: 'COMPOSE', syntax: 'copy', desc: 'Copy active pattern notes to REPL clipboard', example: 'copy', takesArgs: false },
  { cmd: 'paste', cat: 'COMPOSE', syntax: 'paste', desc: 'Paste REPL clipboard into active pattern', example: 'paste', takesArgs: false },
  { cmd: 'del', cat: 'COMPOSE', syntax: 'del', desc: 'Clear all notes from active pattern', example: 'del', takesArgs: false },
  { cmd: 'add', cat: 'COMPOSE', syntax: 'add <midi 0..127>', desc: 'Append a single MIDI note to active pattern', example: 'add 60', takesArgs: true },
  { cmd: 'chord', cat: 'COMPOSE', syntax: 'chord <sym1> <sym2> ...', desc: 'Set the active scene chord progression', example: 'chord C Am F G', takesArgs: true },
  { cmd: 'preset', cat: 'SOUND', syntax: 'preset <name>', desc: 'Fuzzy-load a Neural9, model, or voice preset', example: 'preset SPEECH NARRATOR', takesArgs: true },
  { cmd: 'bpm', cat: 'SESSION', syntax: 'bpm <20..300>', desc: 'Set song tempo in beats per minute', example: 'bpm 122', takesArgs: true },
  { cmd: 'key', cat: 'SESSION', syntax: 'key <C..B> [scale]', desc: 'Set song root key and optional scale', example: 'key A MINOR', takesArgs: true },
  { cmd: 'scale', cat: 'SESSION', syntax: 'scale <SCALE>', desc: 'Set song scale for composition & transforms', example: 'scale DORIAN', takesArgs: true },
  { cmd: 'play', cat: 'SESSION', syntax: 'play', desc: 'Start song playback', example: 'play', takesArgs: false },
  { cmd: 'stop', cat: 'SESSION', syntax: 'stop', desc: 'Stop song playback', example: 'stop', takesArgs: false },
  { cmd: 'undo', cat: 'SESSION', syntax: 'undo', desc: 'Undo the last edit', example: 'undo', takesArgs: false },
  { cmd: 'redo', cat: 'SESSION', syntax: 'redo', desc: 'Redo the previously undone edit', example: 'redo', takesArgs: false },
  { cmd: 'in', cat: 'SESSION', syntax: 'in <track|section|pattern> <id|name>', desc: 'Enter a track, section, or pattern context', example: 'in track 1', takesArgs: true },
  { cmd: 'out', cat: 'SESSION', syntax: 'out', desc: 'Pop back up one context level', example: 'out', takesArgs: false },
  { cmd: 'where', cat: 'SESSION', syntax: 'where', desc: 'Show active song, track, pattern, BPM & key', example: 'where', takesArgs: false },
  { cmd: 'ls', cat: 'SESSION', syntax: 'ls [tracks|scenes|presets]', desc: 'List tracks, scenes, or available presets', example: 'ls tracks', takesArgs: true },
  { cmd: 'track', cat: 'MIX', syntax: 'track <n|name>', desc: 'Select active track by number or name', example: 'track bass', takesArgs: true },
  { cmd: 'mute', cat: 'MIX', syntax: 'mute [track]', desc: 'Toggle mute on active or specified track', example: 'mute 1', takesArgs: true },
  { cmd: 'solo', cat: 'MIX', syntax: 'solo [track]', desc: 'Toggle solo on active or specified track', example: 'solo lead', takesArgs: true },
  { cmd: 'vol', cat: 'MIX', syntax: 'vol [track] <0..100>', desc: 'Set track mixer level (0..100)', example: 'vol 80', takesArgs: true },
  { cmd: 'pan', cat: 'MIX', syntax: 'pan [track] <-50..50>', desc: 'Set track stereo pan (-50 L .. 50 R)', example: 'pan -15', takesArgs: true },
  { cmd: 'view', cat: 'VIEW', syntax: 'view <room>', desc: 'Switch workstation room', example: 'view sound', takesArgs: true },
  { cmd: 'help', cat: 'SESSION', syntax: 'help [compose|mix|spl]', desc: 'Show console help or a focused topic', example: 'help compose', takesArgs: true },
  { cmd: 'alias', cat: 'SESSION', syntax: 'alias [name=cmd]', desc: 'List or define custom command shortcuts', example: 'alias g=view score', takesArgs: true },
  { cmd: 'history', cat: 'SESSION', syntax: 'history', desc: 'Show recent commands (rerun with !N)', example: 'history', takesArgs: false },
  { cmd: 'stats', cat: 'SESSION', syntax: 'stats', desc: 'Show SPL runtime stats and loaded libraries', example: 'stats', takesArgs: false },
  { cmd: 'clear', cat: 'SESSION', syntax: 'clear', desc: 'Clear the REPL output log', example: 'clear', takesArgs: false },
  { cmd: 'let', cat: 'SPL', syntax: 'let <name> = <expr>', desc: 'Bind a variable in the persistent SPL session', example: 'let root = 60', takesArgs: true },
  { cmd: 'repeat', cat: 'SPL', syntax: 'repeat <n> as <i> ... end', desc: 'Run an SPL block n times', example: 'repeat 4 as i say i end', takesArgs: true },
  { cmd: 'for', cat: 'SPL', syntax: 'for <x> in <list> ... end', desc: 'Iterate over a list in SPL', example: 'for n in [60,64,67] say n end', takesArgs: true },
  { cmd: 'def', cat: 'SPL', syntax: 'def <name>(args) ... end', desc: 'Define a reusable SPL function', example: 'def dbl(x) return x * 2 end', takesArgs: true },
  { cmd: 'say', cat: 'SPL', syntax: 'say <expr>', desc: 'Print an SPL expression to the REPL log', example: 'say map([1,2,3], str)', takesArgs: true },
  { cmd: 'song.bpm', cat: 'SPL', syntax: 'song.bpm value=<20..300>', desc: 'SPL command: set song BPM', example: 'song.bpm value=128', takesArgs: true },
  { cmd: 'song.key', cat: 'SPL', syntax: 'song.key value="<C..B>"', desc: 'SPL command: set song root key', example: 'song.key value="D"', takesArgs: true },
  { cmd: 'song.scale', cat: 'SPL', syntax: 'song.scale value="<SCALE>"', desc: 'SPL command: set song scale', example: 'song.scale value="DORIAN"', takesArgs: true },
  { cmd: 'transport.play', cat: 'SPL', syntax: 'transport.play', desc: 'SPL command: start playback', example: 'transport.play', takesArgs: false },
  { cmd: 'transport.stop', cat: 'SPL', syntax: 'transport.stop', desc: 'SPL command: stop playback', example: 'transport.stop', takesArgs: false },
  { cmd: 'track.select', cat: 'SPL', syntax: 'track.select t=<idx> | name="<name>"', desc: 'SPL command: switch active track', example: 'track.select t=0', takesArgs: true },
  { cmd: 'track.mute', cat: 'SPL', syntax: 'track.mute t=<idx> value=<true|false>', desc: 'SPL command: mute or unmute track', example: 'track.mute t=0 value=true', takesArgs: true },
  { cmd: 'track.solo', cat: 'SPL', syntax: 'track.solo t=<idx> value=<true|false>', desc: 'SPL command: solo or unsolo track', example: 'track.solo t=0 value=true', takesArgs: true },
  { cmd: 'track.vol', cat: 'SPL', syntax: 'track.vol t=<idx> value=<0..100>', desc: 'SPL command: set track volume', example: 'track.vol t=0 value=75', takesArgs: true },
  { cmd: 'note.add', cat: 'SPL', syntax: 'note.add step=<s> pitch=<n> len=<l> vel=<v>', desc: 'SPL command: add a note to active pattern', example: 'note.add step=0 pitch=60 len=4 vel=100', takesArgs: true },
  { cmd: 'phrase.put', cat: 'SPL', syntax: 'phrase.put text="<phrase>" [step=0]', desc: 'SPL command: write a phrase into active pattern', example: 'phrase.put text="c4 e g b"', takesArgs: true },
  { cmd: 'view.set', cat: 'SPL', syntax: 'view.set name="<room>"', desc: 'SPL command: switch workstation room', example: 'view.set name="score"', takesArgs: true },
];
const VIEWS = new Set(['score', 'arrange', 'lanes', 'ops', 'sound', 'mix', 'learn', 'repl']);
const ALIAS_KEY = 's88.repl.aliases';

function create(host) {
  let ctxPath = []; // stack of { kind: 'track'|'section'|'pattern', i: number }
  let style = 'notes'; // 'notes' | 'intervals' | 'tracker'
  let clipboard = null;
  let links = []; // [{ label, line }]
  let hist = [];
  let histIdx = 0;
  let splSess = null;
  let ownAliases = {};
  try { ownAliases = JSON.parse(localStorage.getItem(ALIAS_KEY) || '{}') || {}; } catch (e) {}
  const defaultAliases = { p: 'play', s: 'stop', u: 'undo', r: 'redo', h: 'help', w: 'where', sc: 'view score', arr: 'view arrange', snd: 'view sound' };

  const song = () => host.song();
  const M = () => root.S88 || {};
  const O = () => root.S88Ops;
  const PH = () => root.S88Phrase;
  const ABC = () => root.S88Abc;

  function atOf(kind) {
    for (let i = ctxPath.length - 1; i >= 0; i--) if (ctxPath[i].kind === kind) return ctxPath[i].i;
    return -1;
  }

  function trackIdx() {
    const s = song();
    if (!s || !s.tracks || !s.tracks.length) return -1;
    const t = atOf('track');
    return clamp(t >= 0 ? t : (host.activeTrack() || 0), 0, s.tracks.length - 1);
  }

  function secIdx() {
    const s = song();
    if (!s || !s.sections || !s.sections.length) return 0;
    const k = atOf('section');
    return clamp(k >= 0 ? k : (host.selectedSec() || 0), 0, s.sections.length - 1);
  }

  function patIdx(ti) {
    const s = song();
    const tr = s && s.tracks && s.tracks[ti];
    if (!tr || !tr.patterns || !tr.patterns.length) return -1;
    const p = atOf('pattern');
    if (p >= 0 && p < tr.patterns.length) return p;
    const fromHost = host.activePat ? host.activePat(ti) : 0;
    return clamp(fromHost >= 0 ? fromHost : 0, 0, tr.patterns.length - 1);
  }

  function where() {
    const s = song();
    const ti = trackIdx();
    if (ti < 0) return null;
    const tr = s.tracks[ti];
    const pi = patIdx(ti);
    const pat = pi >= 0 ? tr.patterns[pi] : null;
    return { s, ti, tr, pi, pat, drum: tr.mode === 3 };
  }

  function prompt() {
    const s = song();
    const w = where();
    const parts = [String((s && s.name) || 'STELLATE').toUpperCase()];
    if (w && w.tr) parts.push(String(w.tr.name || ('T' + (w.ti + 1))).toUpperCase());
    if (w && w.pat) parts.push(String(w.pat.name || ('P' + w.pi)).toUpperCase());
    return parts.join(' / ') + ' ›';
  }

  function findTrack(tok) {
    const s = song();
    if (!s || !s.tracks || !tok) return -1;
    if (/^\d+$/.test(tok)) {
      const i = Number(tok) - 1;
      return i >= 0 && i < s.tracks.length ? i : -1;
    }
    const q = tok.toLowerCase();
    return s.tracks.findIndex(t => String(t.name || '').toLowerCase() === q) >= 0
      ? s.tracks.findIndex(t => String(t.name || '').toLowerCase() === q)
      : s.tracks.findIndex(t => String(t.name || '').toLowerCase().includes(q));
  }

  function keyIdx(tok) {
    let k = String(tok || '').toUpperCase();
    if (FLAT_MAP[k]) k = FLAT_MAP[k];
    return KEY_NAMES.indexOf(k);
  }

  function scaleOf(s) {
    const nm = String((s && s.scale) || 'MAJOR').toUpperCase();
    const tbl = M().SCALES;
    return (tbl && tbl[nm]) || nm;
  }

  function writeNotes(w, notes, label) {
    if (!w || !w.pat) return false;
    const clean = notes.map(n => ({
      s: Math.max(0, Math.round(n.s)),
      n: clamp(Math.round(n.n), 0, 127),
      l: Math.max(1, Math.round(n.l || 2)),
      v: clamp(Math.round(n.v != null ? n.v : 100), 1, 127),
    })).sort((a, b) => a.s - b.s || a.n - b.n);
    const maxEnd = clean.reduce((m, x) => Math.max(m, x.s + x.l), 16);
    const len = Math.max(16, Math.ceil(maxEnd / 16) * 16);
    host.dispatch([
      O().set(['tracks', w.ti, 'patterns', w.pi, 'notes'], clean),
      O().set(['tracks', w.ti, 'patterns', w.pi, 'len'], Math.max(w.pat.len || 16, len)),
    ], label);
    return true;
  }

  function formatPat(w) {
    if (!w || !w.pat) return '~';
    const ns = (w.pat.notes || []).map(x => ({ s: x.s, n: x.n, l: x.l || 1 }));
    if (!ns.length) return '~';
    if (w.drum) return ns.map(x => 'PAD ' + (x.n + 1) + '@' + x.s).join(' ');
    const ph = PH();
    if (!ph) return ns.map(x => x.n + '@' + x.s).join(' ');
    const opts = { key: w.s.key || 0, from: 0, steps: Math.max(16, w.pat.len || 16), scale: scaleOf(w.s) };
    if (style === 'tracker') return ph.writeTracker(ns, opts);
    return ph.write(ns, Object.assign({}, opts, style === 'intervals' ? { mode: 'interval' } : {}));
  }

  function setLinks(list, push) {
    links = list.map(([label, line]) => ({ label, line }));
    if (links.length) push('out', links.map((l, i) => '[' + (i + 1) + '] ' + l.label).join('  '));
  }

  function ensureSpl() {
    if (splSess) return splSess;
    const P = root.S88Spl;
    if (!P || typeof P.session !== 'function') return null;
    const CMDS = {
      'song.bpm': args => {
        const b = clamp(Math.round(Number(args.value != null ? args.value : args.bpm)), 20, 300);
        host.dispatch([O().set(['bpm'], b)], 'SPL BPM ' + b);
        return true;
      },
      'song.key': args => {
        const idx = typeof args.value === 'number' ? ((args.value | 0) % 12 + 12) % 12 : keyIdx(args.value);
        if (idx < 0) return false;
        host.dispatch([O().set(['key'], idx)], 'SPL KEY ' + KEY_NAMES[idx]);
        return true;
      },
      'song.scale': args => {
        const sc = String(args.value || 'MAJOR').toUpperCase();
        host.dispatch([O().set(['scale'], sc)], 'SPL SCALE ' + sc);
        return true;
      },
      'transport.play': () => { if (!host.isPlaying()) host.togglePlay(); return true; },
      'transport.stop': () => { if (host.isPlaying()) host.togglePlay(); return true; },
      'track.select': args => {
        const ti = typeof args.t === 'number' ? args.t : findTrack(String(args.name || ''));
        if (ti < 0) return false;
        host.setActiveTrack(ti);
        ctxPath = ctxPath.filter(p => p.kind !== 'track' && p.kind !== 'pattern').concat({ kind: 'track', i: ti });
        return true;
      },
      'track.mute': args => {
        const ti = args.t != null ? Number(args.t) : trackIdx();
        const s = song();
        if (!s || !s.tracks[ti]) return false;
        const val = args.value != null ? !!args.value : !s.tracks[ti].mute;
        host.dispatch([O().set(['tracks', ti, 'mute'], val)], 'SPL MUTE T' + (ti + 1));
        return true;
      },
      'track.solo': args => {
        const ti = args.t != null ? Number(args.t) : trackIdx();
        const s = song();
        if (!s || !s.tracks[ti]) return false;
        const val = args.value != null ? !!args.value : !s.tracks[ti].solo;
        host.dispatch([O().set(['tracks', ti, 'solo'], val)], 'SPL SOLO T' + (ti + 1));
        return true;
      },
      'track.vol': args => {
        const ti = args.t != null ? Number(args.t) : trackIdx();
        const v = clamp(Math.round(Number(args.value)), 0, 100);
        const s = song();
        if (!s || !s.tracks[ti]) return false;
        host.dispatch([O().set(['tracks', ti, 'level'], v)], 'SPL VOL T' + (ti + 1));
        return true;
      },
      'note.add': args => {
        const w = where();
        if (!w || !w.pat) return false;
        const next = (w.pat.notes || []).slice();
        next.push({
          s: Math.max(0, Math.round(Number(args.step != null ? args.step : args.s || 0))),
          n: clamp(Math.round(Number(args.pitch != null ? args.pitch : args.n || 60)), 0, 127),
          l: Math.max(1, Math.round(Number(args.len != null ? args.len : args.l || 2))),
          v: clamp(Math.round(Number(args.vel != null ? args.vel : args.v || 100)), 1, 127),
        });
        writeNotes(w, next, 'SPL NOTE.ADD');
        return true;
      },
      'phrase.put': args => {
        const w = where();
        if (!w || !w.pat || !PH()) return false;
        const res = PH().read(String(args.text || ''), { key: w.s.key || 0, scale: scaleOf(w.s), mode: style === 'intervals' ? 'interval' : undefined });
        const offset = Math.max(0, Number(args.step || 0));
        writeNotes(w, res.notes.map(x => ({ s: x.s + offset, n: x.n, l: x.l, v: 100 })), 'SPL PHRASE.PUT');
        return true;
      },
      'view.set': args => {
        const v = String(args.name || args.value || 'score').toLowerCase();
        if (!VIEWS.has(v)) return false;
        host.setTab(v);
        return true;
      },
    };
    const splHost = {
      song: () => song() || {},
      here: () => {
        const w = where();
        return w ? { track: w.ti, pat: w.pi, section: secIdx(), key: w.s.key || 0, scale: w.s.scale || 'MAJOR', bpm: w.s.bpm || 120 } : {};
      },
      has: id => Object.prototype.hasOwnProperty.call(CMDS, id),
      check: id => Object.prototype.hasOwnProperty.call(CMDS, id) ? [] : ['Unknown command: ' + id],
      exec: (id, args) => {
        if (!CMDS[id]) return false;
        return CMDS[id](args || {});
      },
      whyNot: id => 'Unknown command: ' + id,
      lib: name => (root.S88SplBridge && root.S88SplBridge.getLibrarySource) ? root.S88SplBridge.getLibrarySource(name) : null,
    };
    splSess = P.session(splHost);
    return splSess;
  }

  function applyPhrase(expr, append, push) {
    const w = where();
    if (!w || !w.pat) { push('err', 'No pattern on active track. Try: in track 1'); return; }
    const ph = PH();
    if (!ph) { push('err', 'Phrase parser not loaded.'); return; }
    const opts = { key: w.s.key || 0, scale: scaleOf(w.s), mode: style === 'intervals' ? 'interval' : undefined };
    const r = style === 'tracker' ? ph.readTracker(expr, opts) : ph.read(expr, opts);
    if (!r.notes.length) { push('err', 'No notes parsed from: ' + expr); return; }
    let next;
    if (append) {
      const old = (w.pat.notes || []).slice();
      const end = old.reduce((m, x) => Math.max(m, (x.s || 0) + (x.l || 1)), 0);
      const barStart = Math.ceil(end / 16) * 16;
      next = old.concat(r.notes.map(x => ({ s: x.s + barStart, n: x.n, l: x.l, v: 100 })));
    } else {
      next = r.notes.map(x => ({ s: x.s, n: x.n, l: x.l, v: 100 }));
    }
    writeNotes(w, next, (append ? 'APPEND ' : 'WRITE ') + expr.slice(0, 24));
    if (host.hearNotes) host.hearNotes(w.ti, r.notes);
    push('out', (append ? 'Appended ' : 'Wrote ') + r.notes.length + ' notes to ' + (w.tr.name || ('T' + (w.ti + 1))) + ' · ' + (w.pat.name || ('P' + w.pi)) + (r.notes[0] && r.warn ? ' (' + r.warn + ')' : ''));
    setLinks([['HEAR', 'hear'], ['SHOW', 'show'], ['UP 2', 'up 2'], ['SCORE', 'view score']], push);
  }

  function applyTransform(kind, arg, push) {
    const w = where();
    if (!w || !w.pat || !(w.pat.notes || []).length) { push('err', 'No notes in active pattern.'); return; }
    const old = (w.pat.notes || []).map(x => ({ s: x.s | 0, n: x.n | 0, l: Math.max(1, x.l || 1), v: x.v != null ? x.v : 100 }));
    const plen = Math.max(16, w.pat.len || 16);
    const ph = PH();
    let next = old;
    if (kind === 'up' || kind === 'down' || kind === 'oct') {
      const semi = kind === 'oct' ? (Number(arg || 1) * 12) : (kind === 'down' ? -Number(arg || 1) : Number(arg || 1));
      next = old.map(x => Object.assign({}, x, { n: clamp(x.n + semi, 0, 127) }));
    } else if (kind === 'step') {
      const by = Number(arg || 1);
      if (ph && ph.stepBy) next = old.map(x => Object.assign({}, x, { n: clamp(ph.stepBy(x.n, by, w.s.key || 0, scaleOf(w.s)), 0, 127) }));
    } else if (kind === 'rev') {
      next = old.map(x => Object.assign({}, x, { s: Math.max(0, plen - x.s - x.l) })).sort((a, b) => a.s - b.s || a.n - b.n);
    } else if (kind === 'inv') {
      const pivot = old[0].n;
      next = old.map(x => Object.assign({}, x, { n: clamp(pivot * 2 - x.n, 0, 127) }));
    } else if (kind === 'harm') {
      const by = Number(arg || 2);
      const added = old.map(x => Object.assign({}, x, {
        n: clamp((ph && ph.stepBy ? ph.stepBy(x.n, by, w.s.key || 0, scaleOf(w.s)) : x.n + 4), 0, 127),
      }));
      next = old.concat(added);
    }
    writeNotes(w, next, 'REPL ' + kind.toUpperCase());
    if (host.hearNotes) host.hearNotes(w.ti, next);
    push('out', kind.toUpperCase() + ' applied (' + next.length + ' notes).');
    setLinks([['HEAR', 'hear'], ['SHOW', 'show'], ['UNDO', 'undo']], push);
  }

  function help(topic, push) {
    if (topic === 'compose') {
      push('out', 'COMPOSE: = c4 e g b | a g f e · = [c4,e,g] ~ [d,f,a]@2 · = 0 2 4 7 · = c4*4 e(3,8)');
      push('out', 'EDIT: append <phrase> · show · rows · style notes|intervals|tracker · hear · abc [notes]');
      push('out', 'MOVE: up/down <semi> · oct <n> · step <deg> · inv · rev · harm [deg] · copy · paste · del');
      push('out', 'CHORDS: chord C Am F G  (sets active scene progression)');
      return;
    }
    if (topic === 'mix') {
      push('out', 'MIX: ls [tracks|scenes|presets] · in track <n|name> · mute [t] · solo [t] · vol [t] <0..100> · pan [t] <-50..50>');
      push('out', 'SOUND: preset <query> (fuzzy-loads Neural9 / model preset)');
      return;
    }
    if (topic === 'spl') {
      push('out', 'SPL: let x = 60 · repeat 4 as i ... end · for x in xs ... end · def f(a) ... end · map · filter · say');
      push('out', 'COMMANDS: song.bpm value=128 · song.key value="D" · song.scale value="DORIAN" · note.add pitch=60 step=0 len=4 · phrase.put text="c4 e g" · view.set name="score"');
      return;
    }
    push('out', 'STELLATE 88 CONSOLE · ' + prompt());
    push('out', 'Compose: = c4 e g c5 | b4 g f d · append · show · rows · hear · abc · up/down/oct/inv/rev/harm · chord C Am F G');
    push('out', 'Session: in track <n|name> · out · where · ls · play · stop · bpm <n> · key <C..B> [scale] · mute/solo/vol/pan · preset <q>');
    push('out', 'Views: view score|arrange|sound|mix|learn|repl · undo · redo · alias k=cmd · history · !N · clear · help compose|mix|spl');
  }

  async function run(rawLine, push) {
    let line = String(rawLine || '').trim();
    if (!line) return { prefill: null };
    push('in', line);
    hist.push(line);
    histIdx = hist.length;

    // History expansion !N
    if (/^!\d+$/.test(line)) {
      const idx = Number(line.slice(1)) - 1;
      if (hist[idx] && hist[idx] !== line) { line = hist[idx]; push('out', '→ ' + line); }
      else { push('err', 'No history item ' + line); return { prefill: null }; }
    }
    // Numbered suggestion link 1..9
    if (/^[1-9]$/.test(line)) {
      const lk = links[Number(line) - 1];
      if (lk) { line = lk.line; push('out', '→ ' + line); }
      else { push('err', 'No suggestion [' + line + ']'); return { prefill: null }; }
    }

    // Alias expansion (first token)
    const allAliases = Object.assign({}, defaultAliases, ownAliases);
    const firstTok = line.split(/\s+/)[0];
    if (allAliases[firstTok] && !line.startsWith('=')) {
      const rest = line.slice(firstTok.length);
      line = allAliases[firstTok] + rest;
    }

    const parts = line.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const restStr = line.slice(parts[0].length).trim();
    const args = parts.slice(1);

    try {
      if (cmd === 'clear') { host.clearLog(); return { prefill: null }; }
      if (cmd === 'help' || cmd === '?') { help((args[0] || '').toLowerCase(), push); return { prefill: null }; }
      if (cmd === 'history') {
        hist.slice(-15).forEach((h, i) => push('out', (Math.max(0, hist.length - 15) + i + 1) + ': ' + h));
        return { prefill: null };
      }
      if (cmd === 'alias') {
        if (!restStr) {
          Object.entries(allAliases).forEach(([k, v]) => push('out', k + ' = ' + v));
        } else {
          const m = restStr.match(/^([a-zA-Z_]\w*)\s*=\s*(.+)$/);
          if (!m) push('err', 'Usage: alias name=command');
          else {
            ownAliases[m[1]] = m[2];
            try { localStorage.setItem(ALIAS_KEY, JSON.stringify(ownAliases)); } catch (e) {}
            push('out', 'Alias saved: ' + m[1] + ' = ' + m[2]);
          }
        }
        return { prefill: null };
      }
      if (cmd === 'where') {
        const w = where();
        if (!w) { push('out', 'No tracks.'); return { prefill: null }; }
        push('out', prompt() + ' · ' + (w.s.bpm || 120) + ' BPM · ' + KEY_NAMES[w.s.key || 0] + ' ' + (w.s.scale || 'MAJOR') + ' · ' + (w.pat ? (w.pat.notes || []).length + ' notes' : 'no pattern'));
        return { prefill: null };
      }
      if (cmd === 'in') {
        const kind = (args[0] || '').toLowerCase();
        const target = (kind === 'track' || kind === 'section' || kind === 'pattern') ? args.slice(1).join(' ') : args.join(' ');
        if (!target) { push('err', 'Usage: in track <n|name> | in section <n> | in pattern <n>'); return { prefill: null }; }
        if (kind === 'section') {
          const s = song();
          const k = /^\d+$/.test(target) ? Number(target) - 1 : -1;
          if (k < 0 || !s.sections[k]) { push('err', 'No section ' + target); return { prefill: null }; }
          ctxPath = ctxPath.filter(p => p.kind !== 'section').concat({ kind: 'section', i: k });
          host.setSelectedSec(k);
          push('out', 'Entered section ' + (k + 1) + '.');
        } else if (kind === 'pattern') {
          const ti = trackIdx();
          const tr = song().tracks[ti];
          const p = /^\d+$/.test(target) ? Number(target) : (tr.patterns || []).findIndex(x => String(x.name || '').toLowerCase() === target.toLowerCase());
          if (!tr || !tr.patterns[p]) { push('err', 'No pattern ' + target); return { prefill: null }; }
          ctxPath = ctxPath.filter(x => x.kind !== 'pattern').concat({ kind: 'pattern', i: p });
          if (host.setActivePat) host.setActivePat(p);
          push('out', 'Entered pattern ' + (tr.patterns[p].name || p) + '.');
        } else {
          const ti = findTrack(target);
          if (ti < 0) { push('err', 'No track matching: ' + target); return { prefill: null }; }
          ctxPath = ctxPath.filter(x => x.kind !== 'track' && x.kind !== 'pattern').concat({ kind: 'track', i: ti });
          host.setActiveTrack(ti);
          push('out', 'Entered track ' + (ti + 1) + ' (' + (song().tracks[ti].name || 'Track') + ').');
        }
        return { prefill: null };
      }
      if (cmd === 'out') { ctxPath.pop(); push('out', 'Now at ' + prompt()); return { prefill: null }; }
      if (cmd === 'ls') {
        const s = song();
        const what = (args[0] || 'tracks').toLowerCase();
        if (what === 'scenes') {
          (s.scenes || []).forEach((sc, i) => push('out', i + ': ' + (sc.name || 'Scene') + ' (' + (sc.bars || 4) + 'b)'));
        } else if (what === 'presets') {
          const list = getPresetList();
          push('out', list.length ? (list.slice(0, 30).map(p => p.name).join(' · ') + (list.length > 30 ? ' … (' + list.length + ' total)' : '')) : 'Loading presets… try again in a moment.');
        } else {
          push('out', (s.bpm || 120) + ' BPM · ' + KEY_NAMES[s.key || 0] + ' ' + (s.scale || 'MAJOR') + ' · ' + (s.sections || []).length + ' sections');
          (s.tracks || []).forEach((t, i) => {
            const mark = i === trackIdx() ? '▸ ' : '  ';
            push('out', mark + (i + 1) + ': ' + (t.name || 'T' + (i + 1)) + '  vol ' + Math.round(t.level ?? 80) + (t.mute ? ' [M]' : '') + (t.solo ? ' [S]' : ''));
          });
        }
        return { prefill: null };
      }
      if (cmd === 'play') { if (!host.isPlaying()) host.togglePlay(); push('out', 'Playing.'); return { prefill: null }; }
      if (cmd === 'stop') { if (host.isPlaying()) host.togglePlay(); push('out', 'Stopped.'); return { prefill: null }; }
      if (cmd === 'undo') { host.undo(); push('out', 'Undid last change.'); return { prefill: null }; }
      if (cmd === 'redo') { host.redo(); push('out', 'Redid change.'); return { prefill: null }; }
      if (cmd === 'stats') {
        const st = (root.S88SplBridge && root.S88SplBridge.stats) ? root.S88SplBridge.stats() : {};
        push('out', 'SPL runs=' + (st.runs ?? 0) + ' · lastSteps=' + (st.lastRenderSteps ?? '?') + ' · libs=' + ((st.loadedLibs || []).length));
        return { prefill: null };
      }
      if (cmd === 'bpm') {
        const b = clamp(Math.round(Number(args[0])), 20, 300);
        if (!Number.isFinite(b)) { push('err', 'Usage: bpm <20..300>'); return { prefill: null }; }
        host.dispatch([O().set(['bpm'], b)], 'REPL BPM ' + b);
        push('out', 'Tempo set to ' + b + ' BPM.');
        return { prefill: null };
      }
      if (cmd === 'key') {
        const idx = keyIdx(args[0]);
        if (idx < 0) { push('err', 'Usage: key <C..B> [scale]'); return { prefill: null }; }
        const ops = [O().set(['key'], idx)];
        const sc = args.slice(1).join(' ').toUpperCase();
        if (sc && SCALE_NAMES.includes(sc)) ops.push(O().set(['scale'], sc));
        host.dispatch(ops, 'REPL KEY ' + KEY_NAMES[idx]);
        push('out', 'Key set to ' + KEY_NAMES[idx] + (sc ? ' ' + sc : '') + '.');
        return { prefill: null };
      }
      if (cmd === 'scale') {
        const sc = restStr.toUpperCase();
        if (!SCALE_NAMES.includes(sc)) { push('err', 'Scales: ' + SCALE_NAMES.join(', ')); return { prefill: null }; }
        host.dispatch([O().set(['scale'], sc)], 'REPL SCALE ' + sc);
        push('out', 'Scale set to ' + sc + '.');
        return { prefill: null };
      }
      if (cmd === 'track') {
        const ti = findTrack(restStr);
        if (ti < 0) { push('err', 'No track matching: ' + restStr); return { prefill: null }; }
        host.setActiveTrack(ti);
        ctxPath = ctxPath.filter(x => x.kind !== 'track' && x.kind !== 'pattern').concat({ kind: 'track', i: ti });
        push('out', 'Active track: ' + (ti + 1) + ' (' + (song().tracks[ti].name || 'Track') + ')');
        return { prefill: null };
      }
      if (cmd === 'mute' || cmd === 'solo') {
        const ti = args[0] ? findTrack(args[0]) : trackIdx();
        const s = song();
        if (ti < 0 || !s.tracks[ti]) { push('err', 'Track not found.'); return { prefill: null }; }
        const nextVal = !s.tracks[ti][cmd];
        host.dispatch([O().set(['tracks', ti, cmd], nextVal)], 'REPL ' + cmd.toUpperCase());
        push('out', (s.tracks[ti].name || ('T' + (ti + 1))) + ' ' + cmd + ' ' + (nextVal ? 'ON' : 'OFF') + '.');
        return { prefill: null };
      }
      if (cmd === 'vol') {
        const ti = args.length >= 2 ? findTrack(args[0]) : trackIdx();
        const v = clamp(Math.round(Number(args.length >= 2 ? args[1] : args[0])), 0, 100);
        if (ti < 0 || !Number.isFinite(v)) { push('err', 'Usage: vol [track] <0..100>'); return { prefill: null }; }
        host.dispatch([O().set(['tracks', ti, 'level'], v)], 'REPL VOL');
        push('out', (song().tracks[ti].name || ('T' + (ti + 1))) + ' vol = ' + v);
        return { prefill: null };
      }
      if (cmd === 'pan') {
        const ti = args.length >= 2 ? findTrack(args[0]) : trackIdx();
        const p = clamp(Math.round(Number(args.length >= 2 ? args[1] : args[0])), -50, 50);
        if (ti < 0 || !Number.isFinite(p)) { push('err', 'Usage: pan [track] <-50..50>'); return { prefill: null }; }
        host.dispatch([O().set(['tracks', ti, 'pan'], p)], 'REPL PAN');
        push('out', (song().tracks[ti].name || ('T' + (ti + 1))) + ' pan = ' + p);
        return { prefill: null };
      }
      if (cmd === 'view') {
        const v = (args[0] || '').toLowerCase();
        if (!VIEWS.has(v)) { push('err', 'Views: ' + [...VIEWS].join(', ')); return { prefill: null }; }
        host.setTab(v);
        push('out', 'Switched to ' + v.toUpperCase() + ' room.');
        return { prefill: null };
      }
      if (cmd === 'style') {
        const s = (args[0] || '').toLowerCase();
        if (s === 'notes' || s === 'intervals' || s === 'tracker') { style = s; push('out', 'Style: ' + s.toUpperCase()); }
        else push('out', 'Current style: ' + style.toUpperCase() + ' (use: notes | intervals | tracker)');
        return { prefill: null };
      }
      if (cmd === 'show') {
        const w = where();
        if (!w || !w.pat) { push('err', 'No active pattern.'); return { prefill: null }; }
        const txt = formatPat(w);
        push('out', (w.tr.name || 'Track') + ' · ' + (w.pat.name || 'Pat') + ' (' + style + '): ' + txt);
        return { prefill: w.drum ? null : ('= ' + txt) };
      }
      if (cmd === 'rows') {
        const w = where();
        if (!w || !w.pat || !PH()) { push('err', 'No active pattern.'); return { prefill: null }; }
        PH().rows((w.pat.notes || []).map(x => x), { key: w.s.key || 0, from: 0, steps: Math.max(16, w.pat.len || 16) }).forEach(r => push('out', r));
        return { prefill: null };
      }
      if (cmd === 'hear') {
        const w = where();
        if (!w || !w.pat || !(w.pat.notes || []).length) { push('err', 'Nothing to hear.'); return { prefill: null }; }
        if (host.hearNotes) host.hearNotes(w.ti, w.pat.notes);
        push('out', 'Auditioning ' + (w.tr.name || 'Track') + ' · ' + (w.pat.name || 'Pat') + '.');
        return { prefill: null };
      }
      if (cmd === 'abc') {
        const w = where();
        if (!w || !w.pat || !ABC()) { push('err', 'ABC engine unavailable.'); return { prefill: null }; }
        if (!restStr) {
          const out = ABC().patternToAbc(w.pat, { title: w.tr.name || 'Track', key: w.s.key || 0, minor: /MIN/i.test(w.s.scale || ''), bpm: w.s.bpm || 120 });
          out.split('\n').forEach(l => push('out', l));
        } else {
          const parsed = ABC().abcToPattern(restStr.includes('K:') ? restStr : ('X:1\nM:4/4\nL:1/16\nK:' + KEY_NAMES[w.s.key || 0] + '\n' + restStr));
          if (!parsed || !parsed.notes || !parsed.notes.length) { push('err', 'Could not parse ABC notes.'); return { prefill: null }; }
          writeNotes(w, parsed.notes, 'REPL ABC IMPORT');
          push('out', 'Imported ' + parsed.notes.length + ' notes from ABC.');
        }
        return { prefill: null };
      }
      if (line.startsWith('=') || cmd === 'write') {
        const expr = line.startsWith('=') ? line.slice(1).trim() : restStr;
        applyPhrase(expr, false, push);
        return { prefill: null };
      }
      if (cmd === 'append') { applyPhrase(restStr, true, push); return { prefill: null }; }
      if (cmd === 'up' || cmd === 'down' || cmd === 'oct' || cmd === 'step' || cmd === 'rev' || cmd === 'inv' || cmd === 'harm') {
        applyTransform(cmd, args[0], push);
        return { prefill: null };
      }
      if (cmd === 'copy') {
        const w = where();
        if (!w || !w.pat) { push('err', 'No pattern.'); return { prefill: null }; }
        clipboard = (w.pat.notes || []).map(x => Object.assign({}, x));
        push('out', 'Copied ' + clipboard.length + ' notes.');
        return { prefill: null };
      }
      if (cmd === 'paste') {
        const w = where();
        if (!w || !w.pat || !clipboard) { push('err', 'Nothing in clipboard.'); return { prefill: null }; }
        writeNotes(w, clipboard, 'REPL PASTE');
        push('out', 'Pasted ' + clipboard.length + ' notes.');
        return { prefill: null };
      }
      if (cmd === 'del' || cmd === 'clearpat') {
        const w = where();
        if (!w || !w.pat) { push('err', 'No pattern.'); return { prefill: null }; }
        writeNotes(w, [], 'REPL CLEAR PATTERN');
        push('out', 'Cleared pattern.');
        return { prefill: null };
      }
      if (cmd === 'add' && /^\d+$/.test(args[0] || '')) {
        const w = where();
        if (!w || !w.pat) { push('err', 'No active pattern.'); return { prefill: null }; }
        const midi = clamp(Number(args[0]), 0, 127);
        const notes = (w.pat.notes || []).slice();
        notes.push({ s: notes.length % (w.pat.len || 16), n: midi, l: 2, v: 100 });
        writeNotes(w, notes, 'REPL ADD ' + midi);
        if (host.previewNote) host.previewNote(w.ti, midi, 260);
        push('out', 'Added MIDI ' + midi + ' to ' + (w.tr.name || ('T' + (w.ti + 1))) + '.');
        return { prefill: null };
      }
      if (cmd === 'chord') {
        const syms = args.filter(Boolean);
        if (!syms.length) { push('err', 'Usage: chord C Am F G'); return { prefill: null }; }
        const s = song();
        const k = secIdx();
        const sec = s.sections && s.sections[k];
        const sc = sec && (s.scenes || []).find(x => x.id === sec.scene);
        const pr = sc && (s.progs || []).find(p => p.id === sc.prog);
        if (!pr) { push('err', 'Active scene has no chord progression.'); return { prefill: null }; }
        const pi = s.progs.indexOf(pr);
        const nextChords = syms.map((sym, i) => ({ bar: i, deg: 0, q: sym, sym, label: sym }));
        host.dispatch([O().set(['progs', pi, 'chords'], nextChords)], 'REPL CHORDS');
        push('out', 'Set scene progression: ' + syms.join(' – '));
        return { prefill: null };
      }
      if (cmd === 'preset') {
        if (!restStr) { push('err', 'Usage: preset <name>'); return { prefill: null }; }
        const list = getPresetList();
        const q = restStr.toLowerCase();
        const hit = list.find(p => String(p.name || '').toLowerCase() === q) || list.find(p => String(p.name || '').toLowerCase().includes(q));
        if (!hit) { push('err', 'No preset matching: ' + restStr); return { prefill: null }; }
        await host.applyPreset(trackIdx(), hit);
        push('out', 'Loaded preset: ' + hit.name + ' → ' + (song().tracks[trackIdx()].name || 'Track'));
        return { prefill: null };
      }

      // Fallback: evaluate directly as real SPL in persistent session with live host!
      const sess = ensureSpl();
      if (!sess) { push('err', 'SPL runtime not ready.'); return { prefill: null }; }
      const res = await sess.run(line);
      if (!res.ok) push('err', 'Line ' + res.line + ': ' + res.error);
      else if (res.out && res.out.length) res.out.forEach(o => push('out', o));
      else push('out', 'ok (' + res.steps + ' steps)');
      return { prefill: null };
    } catch (e) {
      push('err', String(e && e.message || e));
      return { prefill: null };
    }
  }

  function scaleNotesInfo(s) {
    const k = s ? (s.key || 0) : 0;
    const scName = String((s && s.scale) || 'MAJOR').toUpperCase();
    const ivs = SCALE_INTERVALS[scName] || SCALE_INTERVALS.MAJOR;
    const notes = ivs.map(i => KEY_NAMES[(k + i) % 12]);
    return { keyName: KEY_NAMES[k % 12], scaleName: scName, notes, ivs };
  }

  function getPresetList() {
    const raw = host.presets ? host.presets() : [];
    if (Array.isArray(raw)) return raw;
    if (raw && Array.isArray(raw.patches)) return raw.patches;
    return [];
  }

  function rankItems(list, query, limit = 12) {
    const q = String(query || '').toLowerCase();
    if (!q) return list.slice(0, limit);
    const pre = [];
    const sub = [];
    for (const it of list) {
      const hay = String(it.match || it.label || '').toLowerCase();
      if (hay.startsWith(q)) pre.push(it);
      else if (hay.includes(q)) sub.push(it);
    }
    return pre.concat(sub).slice(0, limit);
  }

  function suggest(rawLine) {
    const raw = String(rawLine || '');
    const s = song();
    const w = where();
    const si = scaleNotesInfo(s);
    const trName = w && w.tr ? (w.tr.name || ('T' + (w.ti + 1))) : '—';
    const patName = w && w.pat ? (w.pat.name || ('P' + w.pi)) : '—';
    const curBpm = s ? (s.bpm || 120) : 120;
    const scaleLive = si.keyName + ' ' + si.scaleName + ': ' + si.notes.join(' ');
    const allAliases = Object.assign({}, defaultAliases, ownAliases);
    const specMap = Object.create(null);
    for (const sp of CMD_SPECS) specMap[sp.cmd] = sp;

    const cleanTrim = raw.trim();
    if (!cleanTrim) {
      const starters = [
        { label: '= c4 e g c5 | b4 g f d', insert: '= c4 e g c5 | b4 g f d', cat: 'PHRASE', desc: 'Write a quick melody' },
        { label: 'preset ', insert: 'preset ', cat: 'SOUND', desc: 'Load Neural9 / voice / model preset' },
        { label: 'bpm ', insert: 'bpm ', cat: 'SESSION', desc: 'Set tempo (now ' + curBpm + ')' },
        { label: 'key ', insert: 'key ', cat: 'SESSION', desc: 'Set key/scale (now ' + si.keyName + ' ' + si.scaleName + ')' },
        { label: 'chord ', insert: 'chord ', cat: 'COMPOSE', desc: 'Set scene chord progression' },
        { label: 'in track ', insert: 'in track ', cat: 'SESSION', desc: 'Switch active track context' },
        { label: 'view ', insert: 'view ', cat: 'VIEW', desc: 'Jump to Score/Arrange/Sound/Mix/Learn/REPL' },
        { label: 'show', insert: 'show', cat: 'COMPOSE', desc: 'Inspect active pattern notes' },
        { label: 'hear', insert: 'hear', cat: 'COMPOSE', desc: 'Audition active pattern' },
        { label: 'help ', insert: 'help ', cat: 'SESSION', desc: 'Browse compose, mix, or spl help' },
      ];
      return {
        help: {
          syntax: 'type command · = notes · Tab to complete',
          cat: 'READY',
          desc: 'Active: ' + trName + ' · ' + patName + ' · ' + curBpm + ' BPM · ' + si.keyName + ' ' + si.scaleName,
          example: '= c4 e g c5 | b4 g f d',
          live: scaleLive,
        },
        items: starters,
      };
    }

    // Phrase composition (=..., write ..., append ...)
    if (raw.startsWith('=') || /^(write|append)\s/i.test(raw)) {
      const isEq = raw.startsWith('=');
      const prefix = isEq ? (raw.startsWith('= ') ? '= ' : '=') : raw.slice(0, raw.indexOf(' ') + 1);
      const pfxSpace = isEq ? '= ' : prefix;
      const templates = [
        ['c4 e g c5 | b4 g f d', 'Ascending triad + step-down'],
        ['[c4,e,g]@4 [f4,a,c5]@4', 'Held block chords'],
        ['c4 ~ e4 g4 | a4 g4 e4 d4', 'Rhythm with rests (~)'],
        ['0 2 4 7 | 5 4 2 0', 'Scale degrees (in key)'],
        ['c4*4 e4(3,8)', 'Repeat (*n) & Euclidean (k,n)'],
        ['c4@2 d4 e4@2 f4 | g4@4', 'Mixed note durations (@n)'],
      ].map(([t, d]) => ({ label: t, insert: pfxSpace + t, cat: 'PHRASE', desc: d }));
      return {
        help: {
          syntax: (isEq ? '=' : prefix.trim()) + ' <notes | [chord] | ~ | @len | | | *n | (k,n)>',
          cat: 'COMPOSE',
          desc: 'Notes c4 d# eb5 · rest ~ · chord [c4,e,g] · dur @2/@4 · bar | · repeat *4 · euclid (3,8)',
          example: pfxSpace + 'c4 e g c5 | b4 g f d',
          live: scaleLive,
        },
        items: templates,
      };
    }

    const hasTrailingSpace = /\s$/.test(raw);
    const tokens = cleanTrim.split(/\s+/);
    let rawCmd = tokens[0].toLowerCase();
    // Expand alias for contextual help when typing arguments
    const isFirstTok = tokens.length === 1 && !hasTrailingSpace;
    if (isFirstTok) {
      const q = tokens[0].toLowerCase();
      const cmdEntries = CMD_SPECS.map(sp => ({
        label: sp.cmd,
        insert: sp.cmd + (sp.takesArgs ? ' ' : ''),
        cat: sp.cat,
        desc: sp.desc,
        match: sp.cmd,
      }));
      for (const [ak, av] of Object.entries(allAliases)) {
        cmdEntries.push({
          label: ak,
          insert: ak + (specMap[av.split(/\s+/)[0]]?.takesArgs ? ' ' : ''),
          cat: 'ALIAS',
          desc: '→ ' + av,
          match: ak,
        });
      }
      const hits = rankItems(cmdEntries, q, 12);
      const exactSpec = specMap[q] || (allAliases[q] ? specMap[allAliases[q].split(/\s+/)[0]] : null);
      const topSpec = exactSpec || (hits[0] && specMap[hits[0].label]) || null;
      return {
        help: topSpec ? {
          syntax: topSpec.syntax,
          cat: topSpec.cat,
          desc: topSpec.desc,
          example: topSpec.example,
          live: exactSpec ? ('Tab completes · Enter runs · ' + (topSpec.takesArgs ? 'args follow' : 'no args')) : (hits.length + ' match' + (hits.length === 1 ? '' : 'es')),
        } : {
          syntax: 'SPL expression',
          cat: 'SPL',
          desc: 'No built-in command matches "' + tokens[0] + '"; press Enter to run as SPL code.',
          example: 'say 1 + 2',
          live: scaleLive,
        },
        items: hits,
      };
    }

    // Argument-level contextual help & completions
    if (allAliases[rawCmd]) rawCmd = allAliases[rawCmd].split(/\s+/)[0].toLowerCase();
    const spec = specMap[rawCmd];
    const argParts = hasTrailingSpace ? tokens.slice(1).concat(['']) : tokens.slice(1);
    const curArg = argParts[argParts.length - 1] || '';
    const argRest = hasTrailingSpace ? tokens.slice(1).join(' ') + (tokens.length > 1 ? ' ' : '') : tokens.slice(1).join(' ');
    const trackList = (s && s.tracks) ? s.tracks.map((t, i) => ({
      name: String(t.name || ('T' + (i + 1))),
      idx: i,
      vol: Math.round(t.level ?? 80),
      pan: Math.round(t.pan ?? 0),
      mute: !!t.mute,
      solo: !!t.solo,
      patCount: (t.patterns || []).length,
    })) : [];
    const trackItems = (pfx, q) => rankItems(trackList.map(t => ({
      label: t.name,
      insert: pfx + t.name,
      cat: 'TRACK',
      desc: '#' + (t.idx + 1) + ' · vol ' + t.vol + (t.mute ? ' [M]' : '') + (t.solo ? ' [S]' : ''),
      match: t.name + ' ' + (t.idx + 1),
    })), q, 12);

    const baseHelp = spec ? {
      syntax: spec.syntax,
      cat: spec.cat,
      desc: spec.desc,
      example: spec.example,
      live: '',
    } : { syntax: rawCmd + ' ...', cat: 'SPL', desc: 'Evaluated in persistent SPL session.', example: 'help spl', live: '' };

    if (rawCmd === 'preset') {
      const list = getPresetList();
      const q = argRest.trim();
      const hits = rankItems(list.map(p => ({
        label: String(p.name || ''),
        insert: 'preset ' + String(p.name || ''),
        cat: String(p.cat || 'PRESET'),
        desc: p.note ? String(p.note).slice(0, 48) : (p.cat ? p.cat + ' preset' : 'Load preset'),
        match: String(p.name || '') + ' ' + String(p.cat || ''),
      })), q, 12);
      baseHelp.live = list.length ? (list.length + ' presets · target: ' + trName + (q ? (' · ' + hits.length + ' shown') : '')) : 'Loading presets…';
      return { help: baseHelp, items: hits };
    }
    if (rawCmd === 'view') {
      const hits = rankItems(VIEW_SPECS.map(([id, d]) => ({ label: id, insert: 'view ' + id, cat: 'VIEW', desc: d, match: id })), curArg, 10);
      baseHelp.live = 'Rooms: score, arrange, sound, mix, learn, repl';
      return { help: baseHelp, items: hits };
    }
    if (rawCmd === 'key') {
      if (argParts.length <= 1) {
        const hits = rankItems(KEY_NAMES.map(k => ({ label: k, insert: 'key ' + k, cat: 'KEY', desc: 'Set root to ' + k + ' (add optional scale)', match: k })), curArg, 12);
        baseHelp.live = 'Current: ' + si.keyName + ' ' + si.scaleName + ' · Flats OK (Db Eb Gb Ab Bb)';
        return { help: baseHelp, items: hits };
      }
      const rootTok = tokens[1] ? tokens[1].toUpperCase() : si.keyName;
      const scQuery = tokens.slice(2).join(' ') + (hasTrailingSpace && tokens.length >= 2 ? '' : '');
      const hits = rankItems(SCALE_NAMES.map(sc => ({ label: sc, insert: 'key ' + rootTok + ' ' + sc, cat: 'SCALE', desc: 'Intervals: ' + SCALE_INTERVALS[sc].join(','), match: sc })), hasTrailingSpace ? '' : scQuery, 12);
      baseHelp.live = 'Root: ' + rootTok + ' · Current scale: ' + si.scaleName;
      return { help: baseHelp, items: hits };
    }
    if (rawCmd === 'scale') {
      const q = hasTrailingSpace ? argRest.trim() : argRest;
      const hits = rankItems(SCALE_NAMES.map(sc => ({ label: sc, insert: 'scale ' + sc, cat: 'SCALE', desc: 'Intervals: ' + SCALE_INTERVALS[sc].join(','), match: sc })), q, 12);
      baseHelp.live = 'Current: ' + scaleLive;
      return { help: baseHelp, items: hits };
    }
    if (rawCmd === 'in') {
      const kind = (tokens[1] || '').toLowerCase();
      if (argParts.length <= 1) {
        const kinds = [
          { label: 'track ', insert: 'in track ', cat: 'CTX', desc: 'Enter a track by number or name', match: 'track' },
          { label: 'section ', insert: 'in section ', cat: 'CTX', desc: 'Enter a song section (1..N)', match: 'section' },
          { label: 'pattern ', insert: 'in pattern ', cat: 'CTX', desc: 'Enter a pattern on active track', match: 'pattern' },
        ].concat(trackList.slice(0, 6).map(t => ({ label: t.name, insert: 'in track ' + t.name, cat: 'TRACK', desc: 'Jump into track #' + (t.idx + 1), match: t.name })));
        baseHelp.live = 'Now in: ' + trName + ' / ' + patName;
        return { help: baseHelp, items: rankItems(kinds, curArg, 12) };
      }
      if (kind === 'track') {
        baseHelp.live = trackList.length + ' tracks · active: ' + trName;
        return { help: baseHelp, items: trackItems('in track ', curArg) };
      }
      if (kind === 'section') {
        const secs = (s && s.sections) ? s.sections.map((sc, i) => ({
          label: String(i + 1),
          insert: 'in section ' + (i + 1),
          cat: 'SEC',
          desc: (sc.scene || ('S' + (i + 1))) + ' (' + (sc.bars || 4) + ' bars)',
          match: String(i + 1) + ' ' + String(sc.scene || ''),
        })) : [];
        baseHelp.live = secs.length + ' sections in song';
        return { help: baseHelp, items: rankItems(secs, curArg, 12) };
      }
      if (kind === 'pattern') {
        const pats = (w && w.tr && w.tr.patterns) ? w.tr.patterns.map((p, i) => ({
          label: p.name || ('P' + i),
          insert: 'in pattern ' + i,
          cat: 'PAT',
          desc: '#' + i + ' · ' + ((p.notes || []).length) + ' notes',
          match: (p.name || '') + ' ' + i,
        })) : [];
        baseHelp.live = trName + ': ' + pats.length + ' patterns';
        return { help: baseHelp, items: rankItems(pats, curArg, 12) };
      }
      return { help: baseHelp, items: trackItems('in track ', curArg) };
    }
    if (rawCmd === 'track' || rawCmd === 'mute' || rawCmd === 'solo') {
      baseHelp.live = 'Active: ' + trName;
      return { help: baseHelp, items: trackItems(rawCmd + ' ', curArg) };
    }
    if (rawCmd === 'vol' || rawCmd === 'pan') {
      const isVol = rawCmd === 'vol';
      const curVal = w && w.tr ? Math.round(isVol ? (w.tr.level ?? 80) : (w.tr.pan ?? 0)) : (isVol ? 80 : 0);
      baseHelp.live = trName + ' ' + rawCmd + ': ' + curVal + (isVol ? ' (0..100)' : ' (-50..50)');
      if (argParts.length <= 1) {
        const nums = (isVol ? [['0', 'Silent'], ['40', 'Soft'], ['65', 'Mix'], ['80', 'Nominal'], ['100', 'Full']] : [['-50', 'Hard L'], ['-25', 'Left'], ['0', 'Center'], ['25', 'Right'], ['50', 'Hard R']])
          .map(([v, d]) => ({ label: v, insert: rawCmd + ' ' + v, cat: rawCmd.toUpperCase(), desc: d + ' on ' + trName, match: v }));
        return { help: baseHelp, items: rankItems(nums.concat(trackItems(rawCmd + ' ', curArg)), curArg, 12) };
      }
      const target = tokens[1];
      const vals = (isVol ? [['0', 'Silent'], ['40', 'Soft'], ['65', 'Mix'], ['80', 'Nominal'], ['100', 'Full']] : [['-50', 'Hard L'], ['-25', 'Left'], ['0', 'Center'], ['25', 'Right'], ['50', 'Hard R']])
        .map(([v, d]) => ({ label: v, insert: rawCmd + ' ' + target + ' ' + v, cat: rawCmd.toUpperCase(), desc: d, match: v }));
      return { help: baseHelp, items: rankItems(vals, curArg, 10) };
    }
    if (rawCmd === 'ls') {
      const opts = [['tracks', 'List all tracks with vol / mute / solo'], ['scenes', 'List song scenes & bar lengths'], ['presets', 'List first 30 available presets']]
        .map(([k, d]) => ({ label: k, insert: 'ls ' + k, cat: 'LIST', desc: d, match: k }));
      baseHelp.live = trackList.length + ' tracks · ' + ((s && s.scenes) ? s.scenes.length : 0) + ' scenes';
      return { help: baseHelp, items: rankItems(opts, curArg, 8) };
    }
    if (rawCmd === 'help') {
      const opts = [['compose', 'Phrase notation, ABC & transforms'], ['mix', 'Tracks, mute/solo/vol/pan & presets'], ['spl', 'SPL language & dot-commands']]
        .map(([k, d]) => ({ label: k, insert: 'help ' + k, cat: 'HELP', desc: d, match: k }));
      return { help: baseHelp, items: rankItems(opts, curArg, 8) };
    }
    if (rawCmd === 'style') {
      const opts = [['notes', 'Absolute note names (c4 e g b)'], ['intervals', 'Scale degrees (0 2 4 7)'], ['tracker', 'Vertical tracker rows']]
        .map(([k, d]) => ({ label: k, insert: 'style ' + k, cat: 'STYLE', desc: d, match: k }));
      baseHelp.live = 'Current: ' + style.toUpperCase();
      return { help: baseHelp, items: rankItems(opts, curArg, 6) };
    }
    if (rawCmd === 'bpm') {
      const tempos = [['85', 'Hip-hop / Downtempo'], ['96', 'Boom bap / Groove'], ['110', 'Midtempo / Speech'], ['120', 'Pop / Standard'], ['128', 'House / Dance'], ['140', 'Trap / Garage'], ['160', 'DnB / Fast']]
        .map(([v, d]) => ({ label: v, insert: 'bpm ' + v, cat: 'BPM', desc: d, match: v }));
      baseHelp.live = 'Current: ' + curBpm + ' BPM';
      return { help: baseHelp, items: rankItems(tempos, curArg, 8) };
    }
    if (rawCmd === 'chord') {
      const r0 = KEY_NAMES[s ? (s.key || 0) : 0];
      const r = i => KEY_NAMES[(s ? (s.key || 0) + i : i) % 12];
      const isMin = /MIN/i.test(si.scaleName);
      const progs = isMin ? [
        [r0 + 'm ' + r(8) + ' ' + r(3) + ' ' + r(10), 'i – VI – III – VII'],
        [r0 + 'm ' + r(5) + 'm ' + r(7) + ' ' + r0 + 'm', 'i – iv – V – i'],
        ['Am F C G', 'Classic A minor pop'],
      ] : [
        [r0 + ' ' + r(9) + 'm ' + r(5) + ' ' + r(7), 'I – vi – IV – V'],
        [r0 + ' ' + r(7) + ' ' + r(9) + 'm ' + r(5), 'I – V – vi – IV'],
        [r(2) + 'm7 ' + r(7) + '7 ' + r0 + 'maj7', 'ii7 – V7 – Imaj7'],
      ];
      baseHelp.live = 'Key: ' + scaleLive;
      return { help: baseHelp, items: progs.map(([p, d]) => ({ label: p, insert: 'chord ' + p, cat: 'CHORD', desc: d, match: p })) };
    }
    if (rawCmd === 'up' || rawCmd === 'down' || rawCmd === 'oct' || rawCmd === 'step' || rawCmd === 'harm') {
      const vals = rawCmd === 'oct'
        ? [['1', '+1 octave'], ['-1', '-1 octave'], ['2', '+2 octaves']]
        : rawCmd === 'step' || rawCmd === 'harm'
          ? [['1', 'Scale step (2nd)'], ['2', 'Third'], ['3', 'Fourth'], ['4', 'Fifth'], ['-2', 'Third down']]
          : [['1', 'Half-step'], ['2', 'Whole tone'], ['3', 'Minor 3rd'], ['4', 'Major 3rd'], ['5', 'Perfect 4th'], ['7', 'Perfect 5th'], ['12', 'Octave']];
      baseHelp.live = 'Target: ' + trName + ' · ' + (w && w.pat ? (w.pat.notes || []).length + ' notes' : 'no pattern');
      return { help: baseHelp, items: rankItems(vals.map(([v, d]) => ({ label: v, insert: rawCmd + ' ' + v, cat: 'SHIFT', desc: d, match: v })), curArg, 8) };
    }
    if (rawCmd === 'abc') {
      baseHelp.live = 'C D E F | G A B c · z rest · 2 double · ^ sharp · _ flat';
      return {
        help: baseHelp,
        items: [
          { label: 'abc', insert: 'abc', cat: 'ABC', desc: 'Export active pattern to ABC notation', match: 'abc' },
          { label: 'CDEF | G2E2', insert: 'abc CDEF | G2E2', cat: 'ABC', desc: 'Sample ABC melody import', match: 'cdef' },
          { label: 'CEGc | BGEz', insert: 'abc CEGc | BGEz', cat: 'ABC', desc: 'Sample arpeggio with rest', match: 'cegc' },
        ],
      };
    }

    return { help: baseHelp, items: [] };
  }

  return {
    run,
    prompt,
    where,
    style: () => style,
    links: () => links,
    hist: () => hist,
    histUp: () => { if (!hist.length) return ''; histIdx = Math.max(0, histIdx - 1); return hist[histIdx] || ''; },
    histDown: () => { if (!hist.length) return ''; histIdx = Math.min(hist.length, histIdx + 1); return hist[histIdx] || ''; },
    suggest,
    complete: prefix => suggest(prefix).items.map(i => i.label),
  };
}

root.S88Repl = { create, CMD_SPECS };
})(window);
