// STELLATE 88 — Real Compositional REPL Engine (window.S88Repl)
// Connects the REPL room and global Quick Command Bar directly to Doc.dispatch,
// S88Ops, S88Edits, S88Phrase, S88Abc, presets, local samples, and S88Spl.session.
(function (root) {
'use strict';
const L10n = root.S88L10n || require('./lib/l10n/index.js'), msg = L10n.t;

/** @typedef {(kind: string, text: unknown) => void} Push */
/** @typedef {{ prefill: string | null, adjust: { kind: string, track?: number } | null }} ReplAnswer */
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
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
  ['sound', 'The sound of each track'],
  ['mix', 'Mixer console, sends, EQ & master'],
  ['learn', 'Interactive theory, Ear & Play labs'],
  ['repl', 'Full SPL Console & System Browser'],
  ['lanes', 'Track lanes & articulation automation'],
  ['ops', 'Operators & modulation routing'],
];
const CMD_SPECS = [
  { cmd: '=', cat: 'COMPOSE', syntax: '= <notes | [chord] | ~ | |>', get desc() { return msg('repl-cmd-notes'); }, example: '= c4 e g c5 | b4 g f d', takesArgs: true },
  { cmd: 'lines', cat: 'COMPOSE', syntax: 'lines [name]', get desc() { return msg('repl-cmd-lines'); }, example: 'lines acid', takesArgs: true },
  { cmd: 'write', cat: 'COMPOSE', syntax: 'write <phrase>', get desc() { return msg('repl-cmd-write'); }, example: 'write c4 e g b', takesArgs: true },
  { cmd: 'append', cat: 'COMPOSE', syntax: 'append <phrase>', get desc() { return msg('repl-cmd-append'); }, example: 'append a4 g4 e4 c4', takesArgs: true },
  { cmd: 'show', cat: 'COMPOSE', syntax: 'show', get desc() { return msg('repl-cmd-show'); }, example: 'show', takesArgs: false },
  { cmd: 'rows', cat: 'COMPOSE', syntax: 'rows', get desc() { return msg('repl-cmd-rows'); }, example: 'rows', takesArgs: false },
  { cmd: 'style', cat: 'COMPOSE', syntax: 'style <notes|intervals|tracker>', get desc() { return msg('repl-cmd-style'); }, example: 'style intervals', takesArgs: true },
  { cmd: 'hear', cat: 'COMPOSE', syntax: 'hear', get desc() { return msg('repl-cmd-hear'); }, example: 'hear', takesArgs: false },
  { cmd: 'abc', cat: 'COMPOSE', syntax: 'abc [ABC notes]', get desc() { return msg('repl-cmd-abc'); }, example: 'abc CDEF | G2E2', takesArgs: true },
  { cmd: 'up', cat: 'COMPOSE', syntax: 'up <semitones>', get desc() { return msg('repl-cmd-up'); }, example: 'up 2', takesArgs: true },
  { cmd: 'down', cat: 'COMPOSE', syntax: 'down <semitones>', get desc() { return msg('repl-cmd-down'); }, example: 'down 2', takesArgs: true },
  { cmd: 'oct', cat: 'COMPOSE', syntax: 'oct <octaves>', get desc() { return msg('repl-cmd-oct'); }, example: 'oct 1', takesArgs: true },
  { cmd: 'unit', cat: 'COMPOSE', syntax: 'unit [1/1|1/2|1/4|1/8|1/16|off]', get desc() { return msg('repl-cmd-unit'); }, example: 'unit 1/8', takesArgs: true },
  { cmd: 'gate', cat: 'COMPOSE', syntax: 'gate [5..100]', get desc() { return msg('repl-cmd-gate'); }, example: 'gate 50', takesArgs: true },
  { cmd: 'step', cat: 'COMPOSE', syntax: 'step <degrees>', get desc() { return msg('repl-cmd-step'); }, example: 'step 2', takesArgs: true },
  { cmd: 'inv', cat: 'COMPOSE', syntax: 'inv', get desc() { return msg('repl-cmd-inv'); }, example: 'inv', takesArgs: false },
  { cmd: 'rev', cat: 'COMPOSE', syntax: 'rev', get desc() { return msg('repl-cmd-rev'); }, example: 'rev', takesArgs: false },
  { cmd: 'harm', cat: 'COMPOSE', syntax: 'harm [degrees]', get desc() { return msg('repl-cmd-harm'); }, example: 'harm 2', takesArgs: true },
  { cmd: 'copy', cat: 'COMPOSE', syntax: 'copy', get desc() { return msg('repl-cmd-copy'); }, example: 'copy', takesArgs: false },
  { cmd: 'paste', cat: 'COMPOSE', syntax: 'paste', get desc() { return msg('repl-cmd-paste'); }, example: 'paste', takesArgs: false },
  { cmd: 'del', cat: 'COMPOSE', syntax: 'del', get desc() { return msg('repl-cmd-del'); }, example: 'del', takesArgs: false },
  { cmd: 'add', cat: 'COMPOSE', syntax: 'add <midi 0..127>', get desc() { return msg('repl-cmd-add'); }, example: 'add 60', takesArgs: true },
  { cmd: 'chord', cat: 'COMPOSE', syntax: 'chord <C Am | F G@3 | vi | %>', get desc() { return msg('repl-cmd-chord'); }, example: 'chord C Am F G', takesArgs: true },
  { cmd: 'kind', cat: 'SOUND', syntax: 'kind [neuron|cube|sample|audio|studio|voice]', get desc() { return msg('repl-cmd-kind'); }, example: 'kind cube', takesArgs: true },
  { cmd: 'preset', cat: 'SOUND', syntax: 'preset <name>', get desc() { return msg('repl-cmd-preset'); }, example: 'preset SPEECH NARRATOR', takesArgs: true },
  { cmd: 'bpm', cat: 'SESSION', syntax: 'bpm <1..1000>', get desc() { return msg('repl-cmd-bpm'); }, example: 'bpm 122', takesArgs: true },
  { cmd: 'tempo', cat: 'SESSION', syntax: 'tempo <bar> <bpm> [line|hold|late|early] | tempo swell <-50..50> | tempo off', get desc() { return msg('repl-cmd-tempo'); }, example: 'tempo 5 90', takesArgs: true },
  { cmd: 'swing', cat: 'SESSION', syntax: 'swing <50..75>', get desc() { return msg('repl-cmd-swing'); }, example: 'swing 58', takesArgs: true },
  { cmd: 'master', cat: 'MIX', syntax: 'master <0..100>', get desc() { return msg('repl-cmd-master'); }, example: 'master 85', takesArgs: true },
  { cmd: 'bars', cat: 'SESSION', syntax: 'bars <1..32>', get desc() { return msg('repl-cmd-bars'); }, example: 'bars 8', takesArgs: true },
  { cmd: 'meter', cat: 'SESSION', syntax: 'meter [num/den]', get desc() { return msg('repl-cmd-meter'); }, example: 'meter 7/8', takesArgs: true },
  { cmd: 'len', cat: 'COMPOSE', syntax: 'len [1..256]', get desc() { return msg('repl-cmd-len'); }, example: 'len 19', takesArgs: true },
  { cmd: 'euclid', cat: 'COMPOSE', syntax: 'euclid <hits> [steps=16] [pitch]', get desc() { return msg('repl-cmd-euclid'); }, example: 'euclid 5 16', takesArgs: true },
  { cmd: 'genre', cat: 'COMPOSE', syntax: 'genre <name> | list [q] | intel | <field> [value] | hear | edit | differs | new <name> | back', get desc() { return msg('repl-cmd-genre'); }, example: 'genre list jazz', takesArgs: true },
  { cmd: 'genres', cat: 'COMPOSE', syntax: 'genres [query]', get desc() { return msg('repl-cmd-genres'); }, example: 'genres maqam', takesArgs: true },
  { cmd: 'intel', cat: 'MIX', syntax: 'intel', get desc() { return msg('repl-cmd-intel'); }, example: 'intel', takesArgs: false },
  { cmd: 'labs', cat: 'MIX', syntax: 'labs [ir | <LAB>]', get desc() { return msg('repl-cmd-labs'); }, example: 'labs ir', takesArgs: true },
  { cmd: 'lab', cat: 'MIX', syntax: 'lab <LAB|voice|canvas> [ir=<slug>] [mix=<0..100>] [main]', get desc() { return msg('repl-cmd-lab'); }, example: 'lab verblab ir=jazz-club mix=35', takesArgs: true },
  { cmd: 'docs', cat: 'SESSION', syntax: 'docs [topic]', get desc() { return msg('repl-cmd-docs'); }, example: 'docs labs', takesArgs: true },
  { cmd: 'explain', cat: 'COMPOSE', syntax: 'explain <line-or-id>', get desc() { return msg('repl-cmd-explain'); }, example: 'explain acid', takesArgs: true },
  { cmd: 'cloud', cat: 'COMPOSE', syntax: 'cloud [low-high ...] [hits n ...] [vel n ...] [hold n ...] [low|mid|high|even] [bars n] [seed n] [chromatic] | cloud again', get desc() { return msg('repl-cmd-cloud'); }, example: 'cloud c3-c4 c5-c6 hits 4 12 vel 40 110 low', takesArgs: true },
  { cmd: 'vel', cat: 'COMPOSE', syntax: 'vel [1..127 ...] [slow|fast]', get desc() { return msg('repl-cmd-vel'); }, example: 'vel 40 110', takesArgs: true },
  { cmd: 'pitch', cat: 'COMPOSE', syntax: 'pitch [note ...] [slow|fast] [chromatic]', get desc() { return msg('repl-cmd-pitch'); }, example: 'pitch c3 c5', takesArgs: true },
  { cmd: 'hold', cat: 'COMPOSE', syntax: 'hold [steps ...] [slow|fast]', get desc() { return msg('repl-cmd-hold'); }, example: 'hold 0.5 4', takesArgs: true },
  { cmd: 'cascade', cat: 'COMPOSE', syntax: 'cascade <1..32> [step n ...] [up n ...] [every n ...] [fade %] [on steps]', get desc() { return msg('repl-cmd-cascade'); }, example: 'cascade 4 step 2 every 3 fade 20', takesArgs: true },
  { cmd: 'slide', cat: 'COMPOSE', syntax: 'slide [steps] | slide off [steps]', get desc() { return msg('repl-cmd-slide'); }, example: 'slide 3 7 10-11', takesArgs: true },
  { cmd: 'accent', cat: 'COMPOSE', syntax: 'accent [steps] | accent off [steps]', get desc() { return msg('repl-cmd-accent'); }, example: 'accent 0 6 12', takesArgs: true },
  { cmd: 'cutoff', cat: 'SOUND', syntax: 'cutoff [0..127 ...] | cutoff off', get desc() { return msg('repl-cmd-cutoff'); }, example: 'cutoff 20 110', takesArgs: true },
  { cmd: 'sub', cat: 'COMPOSE', syntax: 'sub <from-to> [low-high] = <phrase> / <phrase> | sub <from-to> [low-high] life <rule> <shape> | sub <n> <a..p|add|dup|rep|del|keep|type|life>', get desc() { return msg('repl-cmd-sub'); }, example: 'sub 12-15 = c5 g4 / ~', takesArgs: true },
  { cmd: 'drums', cat: 'COMPOSE', syntax: 'drums [kick x... snare ....x... hat x.x.]', get desc() { return msg('repl-cmd-drums'); }, example: 'drums kick x... snare ....x... hat x.x.', takesArgs: true },
  { cmd: 'mangle', cat: 'COMPOSE', syntax: 'mangle [name] [setting value ...] | mangle <n> <setting value ...|on|off|del>', get desc() { return msg('repl-cmd-mangle'); }, example: 'mangle acid seed 7 density 80', takesArgs: true },
  { cmd: 'mono', cat: 'SOUND', syntax: 'mono', get desc() { return msg('repl-cmd-mono'); }, example: 'mono', takesArgs: false },
  { cmd: 'poly', cat: 'SOUND', syntax: 'poly', get desc() { return msg('repl-cmd-poly'); }, example: 'poly', takesArgs: false },
  { cmd: 'section', cat: 'SESSION', syntax: 'section [add [bars]|copy|repeat|remove|move <n>]', get desc() { return msg('repl-cmd-section'); }, example: 'section copy', takesArgs: true },
  { cmd: 'key', cat: 'SESSION', syntax: 'key <C..B> [scale]', get desc() { return msg('repl-cmd-key'); }, example: 'key A MINOR', takesArgs: true },
  { cmd: 'scale', cat: 'SESSION', syntax: 'scale <SCALE>', get desc() { return msg('repl-cmd-scale'); }, example: 'scale DORIAN', takesArgs: true },
  { cmd: 'tuning', cat: 'SESSION', syntax: 'tuning <19 equal | 9/8 5/4 3/2 | fifths 696.6 x12 | a name | A=415 | list>', get desc() { return msg('repl-cmd-tuning'); }, example: 'tuning 19 equal', takesArgs: true },
  { cmd: 'play', cat: 'SESSION', syntax: 'play', get desc() { return msg('repl-cmd-play'); }, example: 'play', takesArgs: false },
  { cmd: 'stop', cat: 'SESSION', syntax: 'stop', get desc() { return msg('repl-cmd-stop'); }, example: 'stop', takesArgs: false },
  { cmd: 'clips', cat: 'SESSION', syntax: 'clips [open <track> | list]', get desc() { return msg('repl-cmd-clips'); }, example: 'clips list', takesArgs: true },
  { cmd: 'clip', cat: 'SESSION', syntax: 'clip <n> gain <dB> | pitch <semitones> | rev | mute | mode <beats|tones|texture|full|repitch> | move <bar> | split <bar> | loops <n> | tempo <bpm|find> | straighten | delete', get desc() { return msg('repl-cmd-clip'); }, example: 'clip 1 pitch -5', takesArgs: true },
  { cmd: 'export', cat: 'SESSION', syntax: 'export [mix] [stems] [midi | midi written] [all] [16|24|32f] [44.1|48|96] [section <n> | loop | bars <a>-<b>] [tail <seconds>] | export stop', get desc() { return msg('repl-cmd-export'); }, example: 'export stems midi 24 48', takesArgs: true },
  { cmd: 'undo', cat: 'SESSION', syntax: 'undo', get desc() { return msg('repl-cmd-undo'); }, example: 'undo', takesArgs: false },
  { cmd: 'redo', cat: 'SESSION', syntax: 'redo', get desc() { return msg('repl-cmd-redo'); }, example: 'redo', takesArgs: false },
  { cmd: 'in', cat: 'SESSION', syntax: 'in <track> [s <n>] [m <from-to>] | in /', get desc() { return msg('repl-cmd-in'); }, example: 'in b s 4 m 1-4', takesArgs: true },
  { cmd: 'out', cat: 'SESSION', syntax: 'out [all]', get desc() { return msg('repl-cmd-out'); }, example: 'out', takesArgs: false },
  { cmd: 'where', cat: 'SESSION', syntax: 'where', get desc() { return msg('repl-cmd-where'); }, example: 'where', takesArgs: false },
  { cmd: 'ls', cat: 'SESSION', syntax: 'ls [tracks|scenes|presets]', get desc() { return msg('repl-cmd-ls'); }, example: 'ls tracks', takesArgs: true },
  { cmd: 'track', cat: 'MIX', syntax: 'track <n|name> | track add <poly|mono|drums> [name] | track rename <name> | track remove', get desc() { return msg('repl-cmd-track'); }, example: 'track bass', takesArgs: true },
  { cmd: 'mute', cat: 'MIX', syntax: 'mute [track]', get desc() { return msg('repl-cmd-mute'); }, example: 'mute 1', takesArgs: true },
  { cmd: 'solo', cat: 'MIX', syntax: 'solo [track]', get desc() { return msg('repl-cmd-solo'); }, example: 'solo lead', takesArgs: true },
  { cmd: 'vol', cat: 'MIX', syntax: 'vol [track] <0..100>', get desc() { return msg('repl-cmd-vol'); }, example: 'vol 80', takesArgs: true },
  { cmd: 'pan', cat: 'MIX', syntax: 'pan [track] <-50..50>', get desc() { return msg('repl-cmd-pan'); }, example: 'pan -15', takesArgs: true },
  { cmd: 'view', cat: 'VIEW', syntax: 'view <room>', get desc() { return msg('repl-cmd-view'); }, example: 'view sound', takesArgs: true },
  { cmd: 'help', cat: 'SESSION', syntax: 'help [compose|mix|spl|menu]', get desc() { return msg('repl-cmd-help'); }, example: 'help compose', takesArgs: true },
  { cmd: 'alias', cat: 'SESSION', syntax: 'alias [name=cmd]', get desc() { return msg('repl-cmd-alias'); }, example: 'alias g=view score', takesArgs: true },
  { cmd: 'history', cat: 'SESSION', syntax: 'history', get desc() { return msg('repl-cmd-history'); }, example: 'history', takesArgs: false },
  { cmd: 'stats', cat: 'SESSION', syntax: 'stats', get desc() { return msg('repl-cmd-stats'); }, example: 'stats', takesArgs: false },
  { cmd: 'clear', cat: 'SESSION', syntax: 'clear', get desc() { return msg('repl-cmd-clear'); }, example: 'clear', takesArgs: false },
  { cmd: 'let', cat: 'SPL', syntax: 'let <name> = <expr>', get desc() { return msg('repl-cmd-let'); }, example: 'let root = 60', takesArgs: true },
  { cmd: 'repeat', cat: 'SPL', syntax: 'repeat <n> ... end', get desc() { return msg('repl-cmd-repeat'); }, example: 'repeat 4 say "tick" end', takesArgs: true },
  { cmd: 'for', cat: 'SPL', syntax: 'for <x> in <list> ... end', get desc() { return msg('repl-cmd-for'); }, example: 'for n in [60,64,67] say n end', takesArgs: true },
  { cmd: 'def', cat: 'SPL', syntax: 'def <name>(args) ... end', get desc() { return msg('repl-cmd-def'); }, example: 'def dbl(x) return x * 2 end', takesArgs: true },
  { cmd: 'test', cat: 'SPL', syntax: 'test ["<name>" ... end | <name>]', get desc() { return msg('repl-cmd-test'); }, example: 'test "a fifth" expect 60 + 7 is 67 end', takesArgs: true },
  { cmd: 'say', cat: 'SPL', syntax: 'say <expr>', get desc() { return msg('repl-cmd-say'); }, example: 'say map([1,2,3], str)', takesArgs: true },
];
/** the graph's commands as rows beside the REPL's own words: id, arguments, what it does (S88C.graph; the host says which a script may run) */
let graphRows = null;
function graphSpecs() {
  const C = root.S88C, h = root.S88App && root.S88App.splHost; if (!C || !C.graph || !h) return [];
  if (graphRows && graphRows.of === C.all().length) return graphRows;
  graphRows = C.graph({ now: false }).filter(x => h.has(x.id)).map(x => ({ cmd: x.id, cat: x.family.toUpperCase(), syntax: [x.id, ...x.args.map(a => a.optional ? '[' + a.word + ']' : a.word + '=')].join(' '), desc: x.tip || x.label, label: x.label, example: '', takesArgs: x.args.length > 0 }));
  graphRows.of = C.all().length; return graphRows;
}
const specsAll = () => CMD_SPECS.concat(graphSpecs());
/** what an argument may be, in words */
const argWords = a => (a.choices ? a.choices.slice(0, 12).map(c => c && typeof c === 'object' ? c.label : c).join(', ') + (a.choices.length > 12 ? ' and ' + (a.choices.length - 12) + ' more' : '') : a.min != null && a.max != null ? a.min + ' to ' + a.max : a.min != null ? 'from ' + a.min : { int: 'a whole number', num: 'a number', bool: 'true or false', str: 'text', list: 'a list', obj: 'an object' }[a.type] || '') + (a.unit ? ' ' + a.unit : '');
const VIEWS = new Set(['score', 'arrange', 'lanes', 'ops', 'sound', 'mix', 'learn', 'repl']);
const ALIAS_KEY = 's88.repl.aliases';

/** SPL written on one line, a statement to a line: a new line before each word that starts one, outside quotes and brackets */
function blockLines(line) {
  let out = '', depth = 0, quote = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"' && line[i - 1] !== '\\') quote = !quote;
    if (!quote && '([{'.includes(ch)) depth++;
    if (!quote && ')]}'.includes(ch)) depth--;
    if (!quote && !depth && i && /\s/.test(line[i - 1]) && /^(?:(?:say|let|return|if|elif|else|for|repeat|while|end|break|continue|fail|expect)\b|\w+\.\w+\s+\w+=)/.test(line.slice(i))
      && !/^\s*test\s+"[^"]*"\s*$/.test(out) && !/\bexpect\s+$/.test(out)) out += '\n'; // (a test's FOR is on its first line, and EXPECT takes a command)
    out += ch;
  }
  return out;
}

function create(host) {
  let ctxPath = []; // stack of { kind: 'track'|'section'|'pattern', i: number }
  let style = 'notes'; // 'notes' | 'intervals' | 'tracker'
  let unit = 0; // the steps a written note takes (unit 1/8: 2), or 0: a bar is shared by what is written in it
  let gate = 100; // how much of its place a written note sounds, in percent
  let clipboard = null;
  let lastCloud = null; // { args, seed }: what `cloud again` draws anew
  /** @type {{ label: string, line: string }[]} */
  let links = [];
  /** @type {string[]} */
  const hist = [];
  let histIdx = 0;
  /** what was typed at a place in the history @type {Map<number, string>} */
  const edited = new Map();
  let splSess = null;
  let ownAliases = {};
  try { ownAliases = JSON.parse(localStorage.getItem(ALIAS_KEY) || '{}') || {}; } catch (e) {}
  const defaultAliases = { p: 'play', s: 'stop', u: 'undo', r: 'redo', h: 'help', w: 'where', sc: 'view score', arr: 'view arrange', snd: 'view sound' };

  const song = () => host.song();
  const M = () => root.S88 || {};
  const O = () => root.S88Ops;
  const PH = () => root.S88Phrase;
  const ABC = () => root.S88Abc;

  const ED = () => root.S88Edits;

  /** @param {string} kind */
  function entryOf(kind) {
    for (let i = ctxPath.length - 1; i >= 0; i--) if (ctxPath[i].kind === kind) return ctxPath[i];
    return null;
  }

  /** @param {string} kind */
  function hasCtx(kind) {
    return !!entryOf(kind);
  }

  /** @param {string} kind */
  function atOf(kind) {
    const e = entryOf(kind);
    return e && typeof e.i === 'number' ? e.i : -1;
  }

  function measuresCtx() {
    const e = entryOf('measures');
    return e ? { from: e.from, to: e.to } : null;
  }

  function formatMeasures(m) {
    if (!m) return '';
    return 'M' + (m.from === m.to ? m.from : (m.from + '-' + m.to));
  }

  function barStepsOf(s) {
    const raw = s && s.meter && typeof s.meter === 'object' ? s.meter : null;
    const num = clamp(Math.round(Number(raw && raw.num) || 4), 1, 32);
    const allowedDen = [1, 2, 4, 8, 16];
    const rawDen = Math.round(Number(raw && raw.den) || 4);
    const den = allowedDen.includes(rawDen) ? rawDen : 4;
    return Math.max(1, Math.round(num * (16 / den)));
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
    const sec = atOf('section');
    if (sec >= 0 && ED() && typeof ED().sceneOf === 'function' && s.sections && s.sections[sec]) {
      const sc = ED().sceneOf(s, sec);
      if (sc && Array.isArray(sc.pats) && sc.pats[ti] != null) {
        const sp = sc.pats[ti];
        if (sp >= 0 && sp < tr.patterns.length) return sp;
        if (sp < 0) return -1;
      }
    }
    const fromHost = host.activePat ? host.activePat(ti) : 0;
    if (fromHost < 0) return -1;
    return clamp(fromHost, 0, tr.patterns.length - 1);
  }

  // why a track has no pattern to write in: it rests in this section, and where it plays
  function restsHere(w) {
    const k = w.s.sections.findIndex((x, i) => { const sc = ED().sceneOf(w.s, i); return sc && sc.pats[w.ti] >= 0; });
    return (w.tr.name || 'This track') + ' rests in section ' + (w.activeSec + 1) + '. To write it a part there: in s ' + (w.activeSec + 1) + (k >= 0 ? '. It plays in section ' + (k + 1) : '');
  }
  function where() {
    const s = song();
    const ti = trackIdx();
    if (ti < 0) return null;
    const tr = s.tracks[ti];
    const pi = patIdx(ti);
    const pat = pi >= 0 ? tr.patterns[pi] : null;
    const explicitSec = hasCtx('section') ? atOf('section') : null;
    return {
      s,
      ti,
      tr,
      pi,
      pat,
      drum: tr.mode === 3,
      sec: explicitSec,
      activeSec: secIdx(),
      measures: measuresCtx(),
      barSteps: barStepsOf(s),
    };
  }

  function prompt() {
    const s = song();
    const w = where();
    const parts = [String((s && s.name) || 'STELLATE').toUpperCase()];
    if (ctxPath.length > 0 && w) {
      if (w.tr) parts.push(String(w.tr.name || ('T' + (w.ti + 1))).toUpperCase());
      if (hasCtx('section')) parts.push('S' + (atOf('section') + 1));
      if (hasCtx('pattern') && w.pat) parts.push('P:' + String(w.pat.name || ('P' + w.pi)).toUpperCase());
      if (hasCtx('measures')) parts.push(formatMeasures(measuresCtx()));
      return parts.join(' / ') + ' ›';
    }
    if (w && w.tr) parts.push(String(w.tr.name || ('T' + (w.ti + 1))).toUpperCase());
    if (w && w.pat) parts.push(String(w.pat.name || ('P' + w.pi)).toUpperCase());
    return parts.join(' / ') + ' ›';
  }

  function isSubsequence(q, name) {
    let qi = 0;
    let first = -1;
    let last = -1;
    for (let ni = 0; ni < name.length && qi < q.length; ni++) {
      if (name[ni] === q[qi]) {
        if (first < 0) first = ni;
        last = ni;
        qi++;
      }
    }
    if (qi !== q.length) return null;
    return { startsAtZero: first === 0, span: last - first + 1 };
  }

  const ROLE_SYNONYMS = [
    {
      tokens: ['d', 'dr', 'drm', 'drum', 'drums', 'kit', 'perc', 'percussion', 'beat', 'beats', 'rhythm', 'kick', 'snare', 'hat'],
      match: (t, nm) => t.mode === 3 || /drum|kit|perc|beat|boom|club/i.test(nm),
    },
    {
      tokens: ['b', 'bs', 'bas', 'bass', 'sub', 'subkick', 'low'],
      match: (t, nm) => /bass|sub/i.test(nm),
    },
    {
      tokens: ['v', 'vx', 'vox', 'voc', 'vocal', 'vocals', 'voice', 'sing', 'singer', 'choir', 'speech'],
      match: (t, nm) => t.mode === 4 || /vox|voc|voice|sing|choir|speech/i.test(nm),
    },
    {
      tokens: ['l', 'ld', 'lead', 'mel', 'melody', 'solo', 'synth', 'arp'],
      match: (t, nm) => /lead|mel|synth|arp/i.test(nm),
    },
    {
      tokens: ['k', 'ky', 'key', 'keys', 'piano', 'ep', 'organ', 'pad', 'chord', 'chords', 'str', 'strings'],
      match: (t, nm) => /key|piano|ep|organ|pad|chord|str/i.test(nm),
    },
  ];

  function findTrack(tok) {
    const s = song();
    if (!s || !s.tracks || !s.tracks.length || tok == null) return -1;
    const q = String(tok).trim().toLowerCase();
    if (!q) return -1;
    // 2. Direct index: 1, 2, t1, tr2, trk3, track4
    const numM = q.match(/^(?:(?:t|tr|trk|track)\s*)?(\d+)$/);
    if (numM) {
      const i = Number(numM[1]) - 1;
      return i >= 0 && i < s.tracks.length ? i : -1;
    }
    const items = s.tracks.map((t, i) => ({
      i,
      t,
      nm: String((t && t.name) || '').trim().toLowerCase(),
      words: String((t && t.name) || '').trim().toLowerCase().split(/[\s_\-/]+/).filter(Boolean),
    }));
    // 3. Exact name match
    const exact = items.find(x => x.nm === q);
    if (exact) return exact.i;
    // 4. Full-name prefix match (prefer shorter name, then earlier index)
    const prefixes = items.filter(x => x.nm.startsWith(q))
      .sort((a, b) => a.nm.length - b.nm.length || a.i - b.i);
    if (prefixes.length) return prefixes[0].i;
    // 5. Word-start prefix match
    const wordPre = items.filter(x => x.words.some(wd => wd.startsWith(q)))
      .sort((a, b) => a.nm.length - b.nm.length || a.i - b.i);
    if (wordPre.length) return wordPre[0].i;
    // 5b. Built-in band member role fallback (e.g. `in b` finds `UPRIGHT` on a Jazz song)
    const mem = s.band && Array.isArray(s.band.members) ? s.band.members : null;
    if (mem) {
      const roleMap = { d: 0, dr: 0, drum: 0, drums: 0, kit: 0, b: 1, bs: 1, bass: 1, c: 2, ch: 2, chord: 2, chords: 2, k: 2, key: 2, keys: 2, l: 3, ld: 3, lead: 3 };
      if (Object.hasOwn(roleMap, q)) {
        const mi = mem[roleMap[q]];
        if (Number.isInteger(mi) && mi >= 0 && mi < s.tracks.length) return mi;
      }
    }
    // 6. Role / mode synonym fallback
    for (const grp of ROLE_SYNONYMS) {
      if (grp.tokens.includes(q)) {
        const hit = items.find(x => grp.match(x.t, x.nm));
        if (hit) return hit.i;
      }
    }
    // 7. Substring match
    const subs = items.filter(x => x.nm.includes(q))
      .sort((a, b) => a.nm.length - b.nm.length || a.i - b.i);
    if (subs.length) return subs[0].i;
    // 8. Ordered subsequence match
    const subseqs = [];
    for (const x of items) {
      const sc = isSubsequence(q, x.nm);
      if (sc) subseqs.push({ i: x.i, startsAtZero: sc.startsAtZero ? 0 : 1, span: sc.span, len: x.nm.length });
    }
    if (subseqs.length) {
      subseqs.sort((a, b) => a.startsAtZero - b.startsAtZero || a.span - b.span || a.len - b.len || a.i - b.i);
      return subseqs[0].i;
    }
    // 9. Levenshtein typo tolerance
    if (q.length >= 3) {
      const maxD = q.length <= 4 ? 1 : 2;
      let bestIdx = -1;
      let bestD = maxD + 1;
      for (const x of items) {
        let d = levenshtein(q, x.nm);
        for (const wd of x.words) {
          const dw = levenshtein(q, wd);
          if (dw < d) d = dw;
        }
        if (d < bestD) { bestD = d; bestIdx = x.i; }
      }
      if (bestIdx >= 0) return bestIdx;
    }
    return -1;
  }

  function keyIdx(tok) {
    let k = String(tok || '').toUpperCase();
    if (FLAT_MAP[k]) k = FLAT_MAP[k];
    return KEY_NAMES.indexOf(k);
  }

  function scaleOf(s) {
    const nm = String((s && s.scale) || 'MAJOR').toUpperCase();
    return M().scaleSteps?.(nm) || nm;
  }

  // a note's length in steps, to a hundredth (one gated short sounds for part of a step)
  const noteLen = l => Math.round((l || 1) * 100) / 100;
  const wholeSteps = ns => ns.map(x => Object.assign({}, x, { l: Math.max(1, Math.round(x.l || 1)) }));
  function cleanNotes(notes) {
    return (notes || []).map(n => Object.assign({}, n, {
      s: clamp(Math.round(n.s || 0), 0, 255),
      n: clamp(Math.round(n.n || 0), 0, 127),
      l: clamp(noteLen(n.l), 0.05, 256),
      v: clamp(Math.round(n.v != null ? n.v : 100), 1, 127),
    })).sort((a, b) => a.s - b.s || a.n - b.n);
  }

  function unrollNotesToLen(notes, curLen, targetLen) {
    const src = (notes || []).map(x => Object.assign({}, x));
    const stepLen = Math.max(1, Math.round(curLen || 16));
    if (!src.length || stepLen >= targetLen) return src;
    const out = [];
    for (let off = 0; off < targetLen; off += stepLen) {
      for (const nt of src) {
        const ns = Math.round(nt.s || 0) + off;
        if (ns >= targetLen) continue;
        const maxL = Math.max(1, targetLen - ns);
        out.push(Object.assign({}, nt, {
          s: ns,
          l: clamp(noteLen(nt.l), 0.05, maxL),
        }));
      }
    }
    return out;
  }

  function isPatternSharedOutsideSection(s, k, ti, pi) {
    const E = ED();
    if (!E || !s || !Array.isArray(s.sections)) return false;
    if (typeof E.sceneSections === 'function' && E.sceneSections(s, k).length > 1) return true;
    for (let j = 0; j < s.sections.length; j++) {
      if (j === k) continue;
      const sc = E.sceneOf(s, j);
      if (sc && Array.isArray(sc.pats) && sc.pats[ti] === pi) return true;
    }
    return false;
  }

  function resolveScopedTargets(w) {
    const s = w && w.s;
    if (!s || !w.tr) return { error: 'No active track.' };
    const barSteps = w.barSteps || barStepsOf(s);
    const secs = Array.isArray(s.sections) ? s.sections : [];
    // Case 1: Explicit section in ctxPath
    if (w.sec != null && secs[w.sec]) {
      const k = w.sec;
      const sec = secs[k];
      const secBars = Math.max(1, Math.round(sec.bars || 4));
      if (w.measures) {
        if (w.measures.from > secBars) {
          return { error: 'Section ' + (k + 1) + ' only has ' + secBars + ' measures.' };
        }
        const fromBar = clamp(w.measures.from, 1, secBars);
        const toBar = clamp(w.measures.to, fromBar, secBars);
        const stepLo = (fromBar - 1) * barSteps;
        const stepHi = Math.min(256, toBar * barSteps);
        if (stepHi <= stepLo) return { error: 'Measure range is outside 256-step pattern limit.' };
        return { targets: [{ secIdx: k, stepLo, stepHi, secBars, isMeasureScoped: true, mustIsolate: true }] };
      }
      return { targets: [{ secIdx: k, stepLo: 0, stepHi: null, secBars, isMeasureScoped: false, mustIsolate: true }] };
    }
    // Case 2: Song-level measures without explicit section
    if (w.measures) {
      const targets = [];
      let curBar = 1;
      for (let k = 0; k < secs.length; k++) {
        const sec = secs[k];
        const secBars = Math.max(1, Math.round(sec.bars || 4));
        const span = secBars * Math.max(1, Math.round(sec.repeat || 1));
        const secStart = curBar;
        const secEnd = curBar + span - 1;
        const ovLo = Math.max(w.measures.from, secStart);
        const ovHi = Math.min(w.measures.to, secEnd);
        if (ovLo <= ovHi) {
          const localFrom = clamp(ovLo - secStart + 1, 1, secBars);
          const localTo = clamp(ovHi - secStart + 1, localFrom, secBars);
          const stepLo = (localFrom - 1) * barSteps;
          const stepHi = Math.min(256, localTo * barSteps);
          if (stepHi > stepLo) {
            targets.push({ secIdx: k, stepLo, stepHi, secBars, isMeasureScoped: true, mustIsolate: true });
          }
        }
        curBar += span;
      }
      if (!targets.length) {
        return { error: 'Measures ' + w.measures.from + '-' + w.measures.to + ' exceed song length (' + Math.max(0, curBar - 1) + ' measures).' };
      }
      return { targets };
    }
    // Case 3: Track / pattern / root (no section, no measures)
    if (!w.pat) return { error: restsHere(w) };
    return {
      targets: [{
        secIdx: null,
        patIdx: w.pi,
        stepLo: 0,
        stepHi: null,
        secBars: Math.max(1, Math.ceil((w.pat.len || 16) / barSteps)),
        isMeasureScoped: false,
        mustIsolate: false,
      }],
    };
  }

  function makeBlankPattern(tr, len) {
    const names = new Set((tr.patterns || []).map(p => p.name));
    let name = 'A';
    for (let n = 1; n <= 99; n++) {
      const cand = 'P' + n;
      if (!names.has(cand)) { name = cand; break; }
    }
    return { name, len: clamp(Math.round(len || 16), 1, 256), notes: [], lanes: [], mangles: [] };
  }

  function applyScopedEdit(w, editFn, label) {
    const resolved = resolveScopedTargets(w);
    if (resolved.error) return { ok: false, error: resolved.error };
    const E = ED();
    const opsApi = O();
    let d = w.s;
    const allOps = [];
    let lastPi = w.pi;
    let totalNotes = 0;
    const touchedNotes = [];
    let forkedCount = 0;
    let sawError = '';
    for (const tg of resolved.targets) {
      let pi = tg.patIdx;
      if (tg.secIdx != null && E && typeof E.sceneOf === 'function') {
        const sc = E.sceneOf(d, tg.secIdx);
        pi = sc && Array.isArray(sc.pats) ? sc.pats[w.ti] : -1;
      }
      if (tg.mustIsolate && tg.secIdx != null && E) {
        const trCur = d.tracks[w.ti];
        if (pi == null || pi < 0 || !trCur.patterns[pi]) {
          const maxP = E.PATTERNS_MAX || 64;
          if (trCur.patterns.length >= maxP) {
            return { ok: false, error: 'Cannot isolate section (pattern limit reached).' };
          }
          const newPi = trCur.patterns.length;
          const blank = makeBlankPattern(trCur, Math.min(256, Math.max(16, w.barSteps || 16)));
          const assign = E.setCell(d, tg.secIdx, w.ti, newPi, E.sceneSections(d, tg.secIdx).length > 1);
          if (!assign.length) return { ok: false, error: 'Cannot isolate section (scene limit reached).' };
          const allocOps = [opsApi.insert(['tracks', w.ti, 'patterns'], newPi, blank)].concat(assign, [opsApi.set(['tracks', w.ti, 'cur'], newPi)]);
          d = opsApi.applyAll(d, allocOps);
          allOps.push(...allocOps);
          pi = newPi;
          forkedCount++;
        } else if (isPatternSharedOutsideSection(d, tg.secIdx, w.ti, pi)) {
          const forkOps = E.copyCell(d, tg.secIdx, w.ti);
          if (!forkOps.length) return { ok: false, error: 'Cannot isolate section (pattern or scene limit reached).' };
          d = opsApi.applyAll(d, forkOps);
          allOps.push(...forkOps);
          const scAfter = E.sceneOf(d, tg.secIdx);
          pi = scAfter ? scAfter.pats[w.ti] : pi;
          forkedCount++;
        }
      }
      const pat = d.tracks[w.ti].patterns[pi];
      if (!pat) return { ok: false, error: 'No active pattern.' };
      const barSteps = w.barSteps || barStepsOf(d);
      const stepLo = tg.stepLo;
      const stepHi = tg.stepHi != null ? tg.stepHi : clamp(pat.len || 16, 1, 256);
      const workLen = tg.isMeasureScoped
        ? clamp(Math.max(pat.len || barSteps, Math.min(256, tg.secBars * barSteps), stepHi), 1, 256)
        : clamp(pat.len || 16, 1, 256);
      const baseNotes = tg.isMeasureScoped
        ? unrollNotesToLen(pat.notes || [], pat.len || barSteps, workLen)
        : (pat.notes || []).map(x => Object.assign({}, x));
      const inside = tg.isMeasureScoped ? baseNotes.filter(x => x.s >= stepLo && x.s < stepHi) : baseNotes;
      const outside = tg.isMeasureScoped ? baseNotes.filter(x => x.s < stepLo || x.s >= stepHi) : [];
      const res = editFn({
        song: d,
        ti: w.ti,
        pi,
        pat,
        inside,
        outside,
        stepLo,
        stepHi,
        workLen,
        isMeasureScoped: tg.isMeasureScoped,
        barSteps,
      });
      if (res && res.error) { sawError = res.error; continue; }
      if (res && res.skip) continue;
      let nextInside = (res && Array.isArray(res.notes)) ? res.notes : [];
      if (tg.isMeasureScoped) {
        nextInside = nextInside
          .filter(x => Math.round(x.s || 0) >= stepLo && Math.round(x.s || 0) < stepHi)
          .map(x => {
            const ns = Math.round(x.s || 0);
            return res && res.clipLen
              ? Object.assign({}, x, { s: ns, l: clamp(noteLen(x.l), 0.05, Math.max(1, stepHi - ns)) })
              : Object.assign({}, x, { s: ns });
          });
      }
      const finalNotes = cleanNotes(outside.concat(nextInside));
      const finalLen = clamp(Math.round(res && res.len != null ? res.len : workLen), 1, 256);
      const noteOp = opsApi.set(['tracks', w.ti, 'patterns', pi, 'notes'], finalNotes);
      d = opsApi.applyAll(d, [noteOp]);
      allOps.push(noteOp);
      if (finalLen !== pat.len) {
        const lenOps = (E && E.setPatternLength)
          ? E.setPatternLength(d, w.ti, pi, finalLen)
          : [opsApi.set(['tracks', w.ti, 'patterns', pi, 'len'], finalLen)];
        d = opsApi.applyAll(d, lenOps);
        allOps.push(...lenOps);
      }
      lastPi = pi;
      totalNotes += nextInside.length;
      touchedNotes.push(...nextInside);
    }
    if (!allOps.length) return { ok: false, error: sawError || 'Nothing to modify in active scope.' };
    const ok = host.dispatch(allOps, label);
    if (ok === false) {
      const err = host.lastDocError ? host.lastDocError() : '';
      return { ok: false, error: 'Edit refused' + (err ? ': ' + err : '.') };
    }
    if (host.setActivePat && lastPi >= 0) host.setActivePat(lastPi);
    return { ok: true, count: totalNotes, notes: touchedNotes, forked: forkedCount, pi: lastPi };
  }

  function readScopedNotes(w) {
    const resolved = resolveScopedTargets(w);
    if (resolved.error) return { error: resolved.error };
    const E = ED();
    const s = w.s;
    const barSteps = w.barSteps || barStepsOf(s);
    const out = [];
    let offset = 0;
    let firstPat = w.pat;
    for (const tg of resolved.targets) {
      let pi = tg.patIdx;
      if (tg.secIdx != null && E && typeof E.sceneOf === 'function') {
        const sc = E.sceneOf(s, tg.secIdx);
        pi = sc && Array.isArray(sc.pats) ? sc.pats[w.ti] : -1;
      }
      const pat = (pi != null && pi >= 0) ? w.tr.patterns[pi] : null;
      if (pat && !firstPat) firstPat = pat;
      const stepLo = tg.stepLo;
      const stepHi = tg.stepHi != null ? tg.stepHi : Math.max(16, (pat && pat.len) || 16);
      if (pat) {
        const workLen = tg.isMeasureScoped
          ? clamp(Math.max(pat.len || barSteps, Math.min(256, tg.secBars * barSteps), stepHi), 1, 256)
          : Math.max(16, pat.len || 16);
        const base = tg.isMeasureScoped
          ? unrollNotesToLen(pat.notes || [], pat.len || barSteps, workLen)
          : (pat.notes || []);
        const slice = tg.isMeasureScoped ? base.filter(x => x.s >= stepLo && x.s < stepHi) : base;
        for (const x of slice) {
          out.push(Object.assign({}, x, { s: (x.s - stepLo) + offset }));
        }
      }
      offset += Math.max(1, stepHi - stepLo);
    }
    return { notes: out.sort((a, b) => a.s - b.s || a.n - b.n), steps: Math.max(16, offset), pat: firstPat };
  }

  function writeNotes(w, notes, label) {
    if (!w) return false;
    const res = applyScopedEdit(w, ctx => {
      const barSteps = ctx.barSteps || 16;
      if (ctx.isMeasureScoped) {
        const shifted = (notes || []).map(x => Object.assign({}, x, { s: Math.round(x.s || 0) + ctx.stepLo }));
        return { notes: shifted, len: ctx.workLen, clipLen: true };
      }
      const clean = cleanNotes(notes || []);
      const maxEnd = clean.reduce((m, x) => Math.max(m, x.s + x.l), barSteps);
      const len = Math.min(256, Math.max(ctx.pat.len || barSteps, Math.ceil(maxEnd / barSteps) * barSteps));
      return { notes: clean, len };
    }, label);
    return res.ok;
  }

  function formatScope(w) {
    if (!w || !w.tr) return '—';
    const parts = [String(w.tr.name || ('T' + (w.ti + 1))).toUpperCase()];
    if (w.sec != null) parts.push('S' + (w.sec + 1));
    if (w.measures) parts.push(formatMeasures(w.measures));
    else if (w.pat) parts.push(String(w.pat.name || ('P' + w.pi)).toUpperCase());
    return parts.join(' · ');
  }

  function describeCtxEntry(entry) {
    if (!entry) return '';
    if (entry.kind === 'track') {
      const tr = song() && song().tracks && song().tracks[entry.i];
      return 'track ' + (tr ? (tr.name || ('T' + (entry.i + 1))) : (entry.i + 1));
    }
    if (entry.kind === 'section') return 'section ' + (entry.i + 1);
    if (entry.kind === 'pattern') return 'pattern ' + entry.i;
    if (entry.kind === 'measures') return 'measures ' + (entry.from === entry.to ? entry.from : (entry.from + '-' + entry.to));
    return entry.kind;
  }

  function parseMeasureRange(tokens, idx) {
    const t0 = String(tokens[idx] || '');
    if (!t0) return null;
    const mPair = t0.match(/^(\d+)\s*(?:-|\.\.|:)\s*(\d+)$/);
    if (mPair) {
      let a = Number(mPair[1]), b = Number(mPair[2]);
      if (!Number.isFinite(a) || !Number.isFinite(b) || a < 1 || b < 1) return null;
      if (a > b) [a, b] = [b, a];
      return { from: Math.round(a), to: Math.round(b), consumed: 1 };
    }
    if (/^\d+$/.test(t0)) {
      const a = Number(t0);
      if (a < 1) return null;
      const t1 = String(tokens[idx + 1] || '').toLowerCase();
      const t2 = String(tokens[idx + 2] || '');
      if ((t1 === 'to' || t1 === '-' || t1 === '..') && /^\d+$/.test(t2)) {
        let b = Number(t2);
        if (b < 1) return null;
        return a <= b ? { from: a, to: b, consumed: 3 } : { from: b, to: a, consumed: 3 };
      }
      return { from: a, to: a, consumed: 1 };
    }
    return null;
  }

  function parseInArgs(rawArgs) {
    const res = { trackTokens: [], sec: null, measures: null, patTok: null, root: false };
    if (rawArgs.length === 1 && /^(?:\/|root|top)$/i.test(rawArgs[0])) {
      res.root = true;
      return res;
    }
    let sawClause = false;
    for (let i = 0; i < rawArgs.length; i++) {
      const tok = String(rawArgs[i] || '');
      const low = tok.toLowerCase();
      const next = String(rawArgs[i + 1] || '');
      // Section clause: section 1, sec 1, s 1
      if ((low === 'section' || low === 'sec' || low === 's') && /^\d+$/.test(next)) {
        res.sec = Number(next) - 1;
        sawClause = true;
        i += 1;
        continue;
      }
      // Compact section: s1, s4, sec2, section3
      const mSec = low.match(/^(?:section|sec|s)(\d+)$/);
      if (mSec && (sawClause || res.trackTokens.length > 0 || rawArgs.length > 1 || low.length > 1)) {
        res.sec = Number(mSec[1]) - 1;
        sawClause = true;
        continue;
      }
      // Measures clause: measures 1-4, measure 2, meas 1-4, bars 1-4, bar 2, m 1-4
      // NOTE: bare 'b' is intentionally NOT treated as a measure keyword so `in b m 1-4` resolves b=BASS.
      if (low === 'measures' || low === 'measure' || low === 'meas' || low === 'bars' || low === 'bar' || low === 'm') {
        const rng = parseMeasureRange(rawArgs, i + 1);
        if (rng) {
          res.measures = { from: rng.from, to: rng.to };
          sawClause = true;
          i += rng.consumed;
          continue;
        }
      }
      // Compact measures: m1-4, m2, bars1-4, measure2
      const mMeas = low.match(/^(?:measures?|meas|bars?|m)(\d+(?:(?:-|\.\.|:)\d+)?)$/);
      if (mMeas) {
        const rng = parseMeasureRange([mMeas[1]], 0);
        if (rng) {
          res.measures = { from: rng.from, to: rng.to };
          sawClause = true;
          continue;
        }
      }
      // Pattern clause: pattern 1, pat A, p 2 (only when an arg follows)
      if ((low === 'pattern' || low === 'pat' || low === 'p') && i + 1 < rawArgs.length && !(i === 0 && rawArgs.length === 1)) {
        res.patTok = rawArgs[i + 1];
        sawClause = true;
        i += 1;
        continue;
      }
      const mPat = low.match(/^(?:pattern|pat)(\d+)$/);
      if (mPat) {
        res.patTok = mPat[1];
        sawClause = true;
        continue;
      }
      // Optional track keyword
      if ((low === 'track' || low === 'trk' || low === 'tr') && !sawClause && !res.trackTokens.length) {
        continue;
      }
      if (!sawClause) {
        res.trackTokens.push(tok);
      }
    }
    return res;
  }

  function formatPat(w) {
    if (!w) return '~';
    const sc = readScopedNotes(w);
    if (sc.error) return '~';
    const ns = wholeSteps(sc.notes || []).map(x => ({ s: x.s, n: x.n, l: x.l }));
    if (!ns.length) return '~';
    if (w.drum) return ns.map(x => 'PAD ' + (x.n + 1) + '@' + x.s).join(' ');
    const ph = PH();
    if (!ph) return ns.map(x => x.n + '@' + x.s).join(' ');
    const opts = { key: w.s.key || 0, from: 0, steps: Math.max(16, sc.steps || 16), scale: scaleOf(w.s) };
    if (style === 'tracker') return ph.writeTracker(ns, opts);
    return ph.write(ns, Object.assign({}, opts, unit ? { unit } : {}, style === 'intervals' ? { mode: 'interval' } : {}));
  }

  /** @param {[string, string][]} list @param {Push} push */
  function setLinks(list, push) {
    links = list.map(([label, line]) => ({ label, line }));
    if (links.length) push('out', links.map((l, i) => '[' + (i + 1) + '] ' + l.label).join('  '));
  }

  // (an export takes a while: it says how it ended when it has)
  const startExport = (/** @type {object} */ o, /** @type {(line: string) => void} */ tell) => { host.exportPage.ask(o).then(r => tell(r.line)); };

  function ensureSpl() {
    if (splSess) return splSess;
    const P = root.S88Spl;
    if (!P || typeof P.session !== 'function') return null;
    // the graph's commands, as a script runs them, on the part the REPL is in; a command that puts another track or pattern in front moves the REPL there
    const base = root.S88App && root.S88App.splHost, C = root.S88C, none = id => 'Unknown command: ' + id;
    const front = () => { const w = where(); return w ? { track: w.ti, pattern: w.pi, ...(secIdx() == null ? {} : { section: secIdx() }) } : {}; };
    const splHost = {
      ...(base || {}), song: () => song() || {},
      here: () => { const w = where(); if (base) C.front(front()); const b = base ? base.here() : {}; return w ? Object.assign(b, { track: w.ti, pat: w.pi, key: w.s.key || 0, scale: w.s.scale || 'MAJOR', bpm: w.s.bpm || 120 }) : b; },
      has: id => !!base && base.has(id), check: (id, args) => base ? base.check(id, args) : [none(id)], whyNot: (id, args) => base ? base.whyNot(id, args) : none(id),
      exec: (id, args) => {
        if (!base) return false;
        C.front(front()); const was = C.front(), ok = base.exec(id, args), now = C.front();
        if (now.track !== was.track) { host.setActiveTrack(now.track); ctxPath = ctxPath.filter(p => p.kind !== 'track' && p.kind !== 'pattern').concat({ kind: 'track', i: now.track }); }
        if (now.pattern !== was.pattern && host.setActivePat) host.setActivePat(now.pattern);
        return ok;
      },
      lib: name => { const own = root.S88SplBridge && root.S88SplBridge.getLibrarySource ? root.S88SplBridge.getLibrarySource(name) : null; return own || (base ? base.lib(name) : null); },
    };
    splSess = P.session(splHost);
    return splSess;
  }

  function applyPhrase(expr, append, push) {
    const w = where();
    if (!w) { push('err', 'No active track. Try: in d s 1'); return; }
    const ph = PH();
    if (!ph) { push('err', 'Phrase parser not loaded.'); return; }
    const opts = { key: w.s.key || 0, scale: scaleOf(w.s), mode: style === 'intervals' ? 'interval' : undefined };
    if (unit) opts.unit = unit;
    const r = style === 'tracker' ? ph.readTracker(expr, opts) : ph.read(expr, opts);
    if (r.steps > 256) { push('err', 'That is ' + r.steps + ' steps. A pattern holds 256 at most.'); return; }
    if (gate < 100) r.notes.forEach(x => { x.l = Math.max(0.05, noteLen(x.l * gate / 100)); });
    let cut = false;
    if (!r.notes.length) { push('err', 'No notes parsed from: ' + expr); return; }
    const res = applyScopedEdit(w, ctx => {
      const barSteps = ctx.barSteps || 16;
      cut = !!(unit && ctx.isMeasureScoped && !append && r.steps > ctx.stepHi - ctx.stepLo);
      if (append) {
        const old = ctx.inside.slice();
        if (ctx.isMeasureScoped) {
          const end = old.reduce((m, x) => Math.max(m, (x.s || 0) + (x.l || 1)), ctx.stepLo);
          const start = end > ctx.stepLo ? end : ctx.stepLo;
          const added = r.notes.map(x => ({ s: x.s + start, n: x.n, l: x.l, v: 100 }));
          return { notes: old.concat(added), len: ctx.workLen, clipLen: true };
        }
        const end = old.reduce((m, x) => Math.max(m, (x.s || 0) + (x.l || 1)), 0);
        const barStart = Math.ceil(end / barSteps) * barSteps;
        const next = old.concat(r.notes.map(x => ({ s: x.s + barStart, n: x.n, l: x.l, v: 100 })));
        const maxEnd = next.reduce((m, x) => Math.max(m, x.s + x.l), barSteps);
        return { notes: next, len: Math.min(256, Math.max(ctx.workLen, Math.ceil(maxEnd / barSteps) * barSteps)) };
      }
      if (ctx.isMeasureScoped) {
        return { notes: r.notes.map(x => ({ s: x.s + ctx.stepLo, n: x.n, l: x.l, v: 100 })), len: ctx.workLen, clipLen: true };
      }
      const next = r.notes.map(x => ({ s: x.s, n: x.n, l: x.l, v: 100 }));
      const maxEnd = next.reduce((m, x) => Math.max(m, x.s + x.l), barSteps);
      return { notes: next, len: Math.min(256, Math.max(ctx.workLen, Math.ceil(maxEnd / barSteps) * barSteps)) };
    }, (append ? 'APPEND ' : 'WRITE ') + expr.slice(0, 24));
    if (!res.ok) { push('err', res.error); return; }
    if (host.hearNotes) host.hearNotes(w.ti, r.notes);
    push('out', (append ? 'Appended ' : 'Wrote ') + r.notes.length + ' notes to ' + formatScope(w) + (res.forked ? ' (isolated)' : '') + (r.notes[0] && r.warn && r.warn.length ? ' (' + r.warn + ')' : ''));
    if (cut) push('out', 'The line is longer than these measures: what runs past them is left out.');
    if ((w.tr.mode === 1 || w.tr.mode === 2) && r.notes.some((x, i) => r.notes.some((y, j) => j > i && y.s === x.s))) push('out', 'This track is MONO: of notes struck together, one is heard. To hear the chord: poly');
    setLinks([['HEAR', 'hear'], ['SHOW', 'show'], ['UP 2', 'up 2'], ['UNDO', 'undo']], push);
  }

  function applyTransform(kind, arg, push) {
    const w = where();
    if (!w) { push('err', 'No active track.'); return; }
    const ph = PH();
    const res = applyScopedEdit(w, ctx => {
      if (!ctx.inside.length) return { error: 'No notes in active scope.' };
      const old = ctx.inside.map(x => Object.assign({}, x, { s: x.s | 0, n: x.n | 0, l: x.l || 1, v: x.v != null ? x.v : 100 }));
      const winLen = Math.max(1, ctx.stepHi - ctx.stepLo);
      let next = old;
      if (kind === 'up' || kind === 'down' || kind === 'oct') {
        const semi = kind === 'oct' ? (Number(arg || 1) * 12) : (kind === 'down' ? -Number(arg || 1) : Number(arg || 1));
        next = old.map(x => Object.assign({}, x, { n: clamp(x.n + semi, 0, 127) }));
      } else if (kind === 'step') {
        const by = Number(arg || 1);
        if (ph && ph.stepBy) next = old.map(x => Object.assign({}, x, { n: clamp(ph.stepBy(x.n, by, w.s.key || 0, scaleOf(w.s)), 0, 127) }));
      } else if (kind === 'rev') {
        next = old.map(x => Object.assign({}, x, {
          s: ctx.stepLo + Math.max(0, winLen - (x.s - ctx.stepLo) - x.l),
        })).sort((a, b) => a.s - b.s || a.n - b.n);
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
      return { notes: next, len: ctx.workLen };
    }, 'REPL ' + kind.toUpperCase());
    if (!res.ok) { push('err', res.error); return; }
    if (host.hearNotes) host.hearNotes(w.ti, res.notes);
    push('out', kind.toUpperCase() + ' applied to ' + formatScope(w) + ' (' + res.count + ' notes' + (res.forked ? ', isolated' : '') + ').');
    setLinks([['HEAR', 'hear'], ['SHOW', 'show'], ['UNDO', 'undo']], push);
  }

  // ---- slides, accents, the cutoff lane and SUBs: what the notes of a phrase do not say
  // steps as typed: 3 7 10-11 (or 3,7), from 0 as rows numbers them. null: not steps
  function parseSteps(toks) {
    const out = new Set();
    for (const t of toks.join(' ').split(/[\s,]+/).filter(Boolean)) {
      const m = t.match(/^(\d+)(?:-(\d+))?$/);
      if (!m) return null;
      const a = Number(m[1]), b = m[2] != null ? Number(m[2]) : a;
      if (b < a || b > 255) return null;
      for (let i = a; i <= b; i++) out.add(i);
    }
    return out;
  }

  function markNotes(cmd, args, push) {
    const w = where();
    if (!w || !w.pat) { push('err', 'No active pattern.'); return; }
    const flag = cmd === 'slide' ? 'g' : 'a', plural = cmd + 's';
    if (cmd === 'slide' && w.drum) { push('err', 'Drums do not slide. Try: accent 0 4 8 12'); return; }
    const list = notes => { const at = [...new Set(notes.filter(x => x[flag]).map(x => x.s))]; return at.length ? plural + ' on ' + at.join(' ') : 'no ' + plural; };
    if (!args.length) {
      const sc = readScopedNotes(w);
      if (sc.error) push('err', sc.error); else push('out', formatScope(w) + ': ' + list(sc.notes) + '.');
      return;
    }
    const off = /^off$/i.test(args[0]);
    const all = off ? args.length === 1 : args.length === 1 && /^all$/i.test(args[0]);
    const steps = all ? null : parseSteps(off ? args.slice(1) : args);
    if (!all && !steps) { push('err', 'Usage: ' + cmd + ' 3 7 10-11 · ' + cmd + ' all · ' + cmd + ' off [steps]'); return; }
    // (the steps run on through every section the scope covers, as they do in rows)
    let base = 0;
    const hit = new Set(), after = [];
    const res = applyScopedEdit(w, ctx => {
      const shift = base - ctx.stepLo;
      base += ctx.stepHi - ctx.stepLo;
      const notes = ctx.inside.map(x => {
        const at = x.s + shift, on = !steps || steps.has(at);
        if (on) hit.add(at);
        const next = on ? Object.assign({}, x, { [flag]: off ? 0 : 1 }) : x;
        after.push(Object.assign({}, next, { s: at }));
        return next;
      });
      return { notes, len: ctx.workLen };
    }, 'REPL ' + cmd.toUpperCase());
    if (!res.ok) { push('err', res.error); return; }
    const missed = steps ? [...steps].filter(x => !hit.has(x)) : [];
    push(hit.size ? 'out' : 'err', formatScope(w) + (res.forked ? ' (isolated)' : '') + ': ' + list(after) + '.' + (missed.length ? ' No note on ' + missed.join(' ') + '.' : ''));
    if (cmd === 'slide' && !off && hit.size && w.tr.mode !== 1) push('out', 'This track is POLY: slides are meant for a MONO track and may not be heard. To change it: mono');
    setLinks([['ROWS', 'rows'], ['UNDO', 'undo']], push);
  }

  // Edit the patterns in scope beyond their notes. fn(d, pi, lo, hi, base, total) gives ops (or {error}); a pattern another
  // section shares is copied first, and one shorter than the measures asked for is written out to reach them.
  function editScopedPatterns(w, fn, label) {
    const E = ED(), A = O();
    if (!E || !E.setPatternLength) return { ok: false, error: 'Pattern editing is not loaded.' };
    const resolved = resolveScopedTargets(w);
    if (resolved.error) return { ok: false, error: resolved.error };
    let d = w.s, forked = 0, lastPi = w.pi, base = 0;
    const all = [];
    const put = ops => { d = A.applyAll(d, ops); all.push(...ops); };
    const plan = [];
    for (const tg of resolved.targets) {
      let pi = tg.patIdx;
      if (tg.secIdx != null) {
        const sc = E.sceneOf(d, tg.secIdx);
        pi = sc && Array.isArray(sc.pats) ? sc.pats[w.ti] : -1;
        if (pi == null || pi < 0 || !d.tracks[w.ti].patterns[pi]) return { ok: false, error: 'Section ' + (tg.secIdx + 1) + ' has no pattern on this track yet. Write some notes first.' };
        if (isPatternSharedOutsideSection(d, tg.secIdx, w.ti, pi)) {
          const ops = E.copyCell(d, tg.secIdx, w.ti);
          if (!ops.length) return { ok: false, error: 'Cannot isolate section (pattern or scene limit reached).' };
          put(ops);
          pi = E.sceneOf(d, tg.secIdx).pats[w.ti];
          forked++;
        }
      }
      const pat = d.tracks[w.ti].patterns[pi];
      if (!pat) return { ok: false, error: 'No active pattern.' };
      const lo = tg.stepLo, hi = tg.stepHi != null ? tg.stepHi : pat.len;
      if (hi > pat.len) {
        if ((pat.subs || []).length) return { ok: false, error: 'This pattern is ' + pat.len + ' steps with a SUB in it, shorter than the measures asked for. Set its length first: len ' + hi };
        const at = ['tracks', w.ti, 'patterns', pi], len = pat.len;
        const notes = cleanNotes(unrollNotesToLen(pat.notes, len, hi)), lanes = pat.lanes || [];
        put(E.setPatternLength(d, w.ti, pi, hi).concat([A.set(at.concat('notes'), notes)]));
        lanes.forEach((l, j) => {
          if (!l.steps && l.play !== 'ONCE') put([A.set(at.concat('lanes', j), Object.assign({}, l, { vals: Array.from({ length: hi }, (_, i) => l.vals[i % len]), handles: [] }))]);
        });
      }
      plan.push({ pi, lo, hi });
      lastPi = pi;
    }
    const total = plan.reduce((a, x) => a + x.hi - x.lo, 0);
    for (const x of plan) {
      const ops = fn(d, x.pi, x.lo, x.hi, base, total);
      if (ops && ops.error) return { ok: false, error: ops.error };
      put(ops || []);
      base += x.hi - x.lo;
    }
    if (!all.length) return { ok: true, forked: 0, total, plan, same: true };
    if (host.dispatch(all, label) === false) {
      const err = host.lastDocError ? host.lastDocError() : '';
      return { ok: false, error: 'Edit refused' + (err ? ': ' + err : '.') };
    }
    if (host.setActivePat && lastPi >= 0) host.setActivePat(lastPi);
    return { ok: true, forked, total, plan };
  }

  function cutoffCmd(args, push) {
    const w = where();
    if (!w || !w.pat) { push('err', 'No active pattern.'); return; }
    const find = pat => (pat.lanes || []).findIndex(l => l.dst === 'CUTOFF');
    if (!args.length) {
      const l = (w.pat.lanes || [])[find(w.pat)];
      push('out', formatScope(w) + ': ' + (l ? 'cutoff ' + l.vals.map(v => v < 0 ? '.' : v).join(' ') : 'no cutoff lane. Try: cutoff 20 110'));
      return;
    }
    const off = args.length === 1 && /^off$/i.test(args[0]);
    const pts = off ? [] : args.map(Number);
    if (!off && pts.some(v => !Number.isFinite(v) || v < 0 || v > 127)) { push('err', 'Usage: cutoff <0..127> · cutoff 20 110 · cutoff 20 110 40 · cutoff off'); return; }
    const res = editScopedPatterns(w, (d, pi, lo, hi, base, total) => {
      const at = ['tracks', w.ti, 'patterns', pi], pat = d.tracks[w.ti].patterns[pi], j = find(pat), old = j >= 0 ? pat.lanes[j] : null;
      if (off && !old) return [];
      if (!old && (pat.lanes || []).length >= 32) return { error: 'This pattern already has 32 lanes.' };
      const vals = Array.from({ length: pat.len }, (_, i) => old ? old.vals[i % old.vals.length] : -1);
      for (let i = lo; i < hi; i++) {
        if (off) { vals[i] = -1; continue; }
        const x = total > 1 ? (base + i - lo) / (total - 1) * (pts.length - 1) : 0, k = Math.min(Math.floor(x), pts.length - 1);
        vals[i] = Math.round(pts[k] + ((pts[k + 1] ?? pts[k]) - pts[k]) * (x - k));
      }
      if (vals.every(v => v < 0)) return [O().remove(at.concat('lanes'), j)];
      const lane = { dst: 'CUTOFF', vals, play: 'LOOP', on: 1 };
      return old ? [O().set(at.concat('lanes', j), lane)] : pat.lanes ? [O().insert(at.concat('lanes'), pat.lanes.length, lane)] : [O().set(at.concat('lanes'), [lane])];
    }, 'REPL CUTOFF');
    if (!res.ok) { push('err', res.error); return; }
    push('out', formatScope(w) + (res.forked ? ' (isolated)' : '') + ': cutoff ' + (off ? 'off' : pts.join(' → ') + ' over ' + res.total + ' steps') + '.');
    setLinks([['PLAY', 'play'], ['UNDO', 'undo']], push);
  }

  // ---- cloud, vel, pitch, hold and cascade: the notes in scope reshaped as one phrase
  // fn(notes, total) has the scope's notes from step 0, on through every section it covers, and gives { notes } (or
  // { error }); len: a new length for a whole pattern
  function reshape(w, fn, label, len) {
    const sc = readScopedNotes(w), resolved = resolveScopedTargets(w);
    if (sc.error || resolved.error) return { ok: false, error: sc.error || resolved.error };
    const cut = resolved.targets[0].isMeasureScoped;
    const total = cut ? resolved.targets.reduce((a, x) => a + x.stepHi - x.stepLo, 0) : len || (sc.pat ? sc.pat.len : Math.max(16, w.barSteps));
    const made = fn(sc.notes.map(x => Object.assign({}, x, { v: x.v != null ? x.v : 100, l: x.l || 1 })), total);
    if (made.error) return { ok: false, error: made.error };
    let base = 0;
    const res = applyScopedEdit(w, ctx => {
      const from = base, to = cut ? base + ctx.stepHi - ctx.stepLo : Infinity;
      if (cut) base = to;
      return { notes: made.notes.filter(x => x.s >= from && x.s < to).map(x => Object.assign({}, x, { s: x.s - from + ctx.stepLo })), len: cut ? ctx.workLen : total };
    }, label);
    return res.ok ? Object.assign(res, { made, total }) : res;
  }
  // the words of a line sorted under the option each follows: c3-c4 hits 4 8 -> { '': ['c3-c4'], hits: ['4', '8'] }
  function readOptions(args, names) {
    const out = { '': [] };
    let at = '';
    for (const t of args.map(x => x.toLowerCase())) {
      if (names.includes(t)) { if (out[t]) return { error: t + ' is written twice.' }; at = t; out[t] = []; } else out[at].push(t);
    }
    const bare = names.find(n => out[n] && !out[n].length);
    return bare ? { error: bare + ' needs a number after it.' } : out;
  }
  // numbers, each a value or a low-high range: [[lo, hi], ...]; null where one is not, or is out of bounds
  function readRanges(toks, lo, hi, one) {
    const out = [];
    for (const t of toks) {
      let r = one(t);
      if (r == null || !(r >= 0)) { const m = t.match(/^(.*[^-])-([^-].*)$/), a = m && one(m[1]), b = m && one(m[2]); r = m && a >= 0 && b >= 0 ? [a, b] : null; } else r = [r, r];
      if (!r || r.some(v => !(v >= lo && v <= hi))) return null;
      out.push(r);
    }
    return out;
  }
  const plainNum = t => /^\d+(\.\d+)?$|^\.\d+$/.test(t) ? Number(t) : -1;
  const lenNum = t => { const m = /^1\/(1|2|4|8|16|32)$/.exec(t); return m ? 16 / Number(m[1]) : plainNum(t); };
  const WEIGHTS = ['low', 'mid', 'high', 'even'];
  function cloudCmd(args, push) {
    const usage = 'Usage: cloud c3-c4 c5-c6 hits 4 12 vel 40 110 hold 1 4 low · cloud again';
    const w = where();
    if (!w) { push('err', 'No active track.'); return; }
    let seed = 1;
    if (args.length === 1 && /^again$/i.test(args[0])) {
      if (!lastCloud) { push('err', 'No cloud to draw again yet. Try: cloud c3-c5 hits 8'); return; }
      args = lastCloud.args; seed = lastCloud.seed + 1;
    }
    const flags = args.map(x => x.toLowerCase()), weight = flags.filter(t => WEIGHTS.includes(t)).map(t => t.toUpperCase()), free = flags.includes('chromatic');
    const o = readOptions(flags.filter(t => !WEIGHTS.includes(t) && t !== 'chromatic'), ['hits', 'vel', 'hold', 'bars', 'seed']);
    if (o.error) { push('err', o.error); return; }
    const last = w.drum ? M().padsOf(w.tr) - 1 : 127, padNum = t => /^\d+$/.test(t) ? Number(t) : padWords(w).indexOf(t);
    const pitch = o[''].length ? readRanges(o[''], 0, last, w.drum ? padNum : parseKey) : [w.drum ? [0, last] : [48, 72]];
    if (!pitch) { push('err', w.drum ? 'On drums the range is pads: cloud kick-hat (' + padWords(w).join(' ') + ')' : usage); return; }
    const ask = (name, dflt, lo, hi, one, say) => { const r = o[name] ? readRanges(o[name], lo, hi, one) : dflt; if (!r) push('err', name + ' is ' + say + '.'); return r; };
    const most = Math.max(1, Math.floor(w.barSteps / (unit || 1))), some = Math.min(8, most); // (one a place, a place a step or a unit)
    const hits = ask('hits', [[some, some]], 0, most, plainNum, 'notes a bar, 0 to ' + most + ', e.g. hits ' + Math.ceil(most / 4) + ' ' + most); if (!hits) return;
    const vel = ask('vel', [[80, 110]], 1, 127, plainNum, '1 to 127, or a range, e.g. vel 40-60 90-110'); if (!vel) return;
    const hold = ask('hold', [[unit || 2, unit || 2]], 0.05, 256, lenNum, 'steps or 1/8, or a range, e.g. hold 1 4'); if (!hold) return;
    if (hits.some(r => r[0] !== r[1])) { push('err', 'hits takes single numbers: hits 4 12 goes from 4 a bar to 12'); return; }
    const whole = (name, hi) => o[name].length === 1 && /^\d+$/.test(o[name][0]) && Number(o[name][0]) <= hi ? Number(o[name][0]) : -1;
    if (o.seed && (seed = whole('seed', 999999)) < 0) { push('err', 'seed is one whole number, 0 to 999999.'); return; }
    let len = 0;
    if (o.bars) {
      const longest = Math.floor(256 / w.barSteps), n = whole('bars', longest);
      if (w.measures) { push('err', 'The measures you are in say how long it is. Leave out bars.'); return; }
      if (n < 1) { push('err', 'bars is 1 to ' + longest + '.'); return; }
      len = n * w.barSteps;
    }
    const res = reshape(w, (_, steps) => {
      const notes = PH().cloud({ steps, bar: w.barSteps, grid: unit || 1, seed, hits: hits.map(r => r[0]), pitch, vel, hold, weight, key: w.s.key || 0, scale: free || w.drum ? null : scaleOf(w.s) });
      if (gate < 100) notes.forEach(x => { x.l = Math.max(0.05, noteLen(x.l * gate / 100)); });
      return notes.length ? { notes } : { error: 'No hits, no notes. Try: hits 4 12' };
    }, 'REPL CLOUD', len);
    if (!res.ok) { push('err', res.error); return; }
    // (kept without its seed: `again` gives the next)
    const at = flags.indexOf('seed');
    lastCloud = { args: at < 0 ? flags : flags.filter((_, i) => i !== at && i !== at + 1), seed };
    if (host.hearNotes) host.hearNotes(w.ti, res.made.notes);
    push('out', 'Cloud on ' + formatScope(w) + (res.forked ? ' (isolated)' : '') + ': ' + res.count + ' notes over ' + res.total + ' steps, seed ' + seed + '.');
    setLinks([['AGAIN', 'cloud again'], ['PLAY', 'play'], ['SHOW', 'show'], ['UNDO', 'undo']], push);
  }
  function rampCmd(cmd, args, push) {
    const w = where(), ph = PH();
    if (!w) { push('err', 'No active track.'); return; }
    if (cmd === 'pitch' && w.drum) { push('err', 'Drums keep their pads. Try: vel 40 110'); return; }
    const text = x => cmd === 'vel' ? String(x.v != null ? x.v : 100) : cmd === 'hold' ? String(noteLen(x.l)) : ph.name(x.n, w.s.key || 0, scaleOf(w.s));
    const say = ns => ns.slice(0, 32).map(text).join(' ') + (ns.length > 32 ? ' ...' : '');
    if (!args.length) {
      const sc = readScopedNotes(w);
      if (sc.error) push('err', sc.error); else push('out', formatScope(w) + ': ' + (sc.notes.length ? cmd + ' ' + say(sc.notes) : 'no notes') + '.');
      return;
    }
    const toks = args.map(x => x.toLowerCase()), curve = toks.includes('slow') ? 3 : toks.includes('fast') ? -3 : 0, free = cmd === 'pitch' && toks.includes('chromatic');
    const vals = toks.filter(t => t !== 'slow' && t !== 'fast' && !(free && t === 'chromatic')).map(cmd === 'pitch' ? parseKey : cmd === 'hold' ? lenNum : plainNum);
    const [lo, hi] = { vel: [1, 127], pitch: [0, 127], hold: [0.05, 256] }[cmd];
    if (!vals.length || vals.some(v => !(v >= lo && v <= hi))) { push('err', 'Usage: ' + { vel: 'vel 40 110 · vel 40 110 60 · vel 40 110 slow (1 to 127)', pitch: 'pitch c3 c5 · pitch c3 c5 g4 · pitch c3 c5 fast · pitch c3 c5 chromatic', hold: 'hold 0.5 4 · hold 1/16 1/4 · hold 4 1 slow (in steps)' }[cmd]); return; }
    const res = reshape(w, ns => ns.length ? { notes: ph.ramp(ns, cmd, vals, { curve, key: w.s.key || 0, scale: free ? null : scaleOf(w.s) }) } : { error: 'No notes in active scope.' }, 'REPL ' + cmd.toUpperCase());
    if (!res.ok) { push('err', res.error); return; }
    if (cmd !== 'vel' && host.hearNotes) host.hearNotes(w.ti, res.made.notes); // (what is heard here is all as loud: play tells)
    push('out', formatScope(w) + (res.forked ? ' (isolated)' : '') + ': ' + cmd + ' ' + say(res.made.notes) + '.');
    setLinks([['PLAY', 'play'], ['UNDO', 'undo']], push);
  }
  function cascadeCmd(args, push) {
    const w = where(), ph = PH();
    if (!w) { push('err', 'No active track.'); return; }
    const o = readOptions(args, ['step', 'up', 'every', 'fade', 'on']);
    if (o.error) { push('err', o.error); return; }
    const count = o[''].length === 1 && /^\d+$/.test(o[''][0]) ? Number(o[''][0]) : 0;
    if (count < 1 || count > ph.CASCADE_MAX) { push('err', 'Usage: cascade 4 step 2 every 3 fade 20 · cascade 6 step 2 -1 every 3 2 1 on 0 8 (1 to ' + ph.CASCADE_MAX + ' notes)'); return; }
    if (w.drum && (o.step || o.up)) { push('err', 'Drums keep their pads. Try: cascade 4 every 3 fade 20'); return; }
    const list = (name, lo, hi, what) => {
      if (!o[name]) return [];
      const l = o[name].map(t => /^[+-]?\d+$/.test(t) ? Number(t) : NaN);
      if (l.some(v => !(v >= lo && v <= hi))) { push('err', name + ' is ' + what + ', ' + lo + ' to ' + hi + '.'); return null; }
      return l;
    };
    const step = list('step', -14, 14, 'steps of the scale'), up = step && list('up', -24, 24, 'semitones'), every = up && list('every', 1, 64, 'steps later'), fade = every && list('fade', -50, 95, '% softer each time');
    if (!fade) return;
    if (fade.length > 1) { push('err', 'fade is one number.'); return; }
    const on = o.on ? parseSteps(o.on) : null;
    if (o.on && !on) { push('err', 'on takes steps, as rows shows them: on 0 8'); return; }
    const res = reshape(w, (ns, end) => {
      if (!ns.length) return { error: 'No notes in active scope.' };
      const r = ph.cascade(ns, { count, end, step: step.length || up.length || w.drum ? step : [1], up, every, fade: fade.length ? fade[0] : 20, on, key: w.s.key || 0, scale: scaleOf(w.s) });
      return r.added ? r : { error: on && !ns.some(x => on.has(x.s)) ? 'No note on ' + [...on].join(' ') + '.' : r.full ? 'This pattern is full.' : 'Nothing to add: what it sets off falls past the end, off the keyboard or on notes already there.' };
    }, 'REPL CASCADE');
    if (!res.ok) { push('err', res.error); return; }
    if (host.hearNotes) host.hearNotes(w.ti, res.made.notes);
    push('out', formatScope(w) + (res.forked ? ' (isolated)' : '') + ': ' + res.made.added + ' notes added' + (res.made.past ? '; ' + res.made.past + ' past the end left out' : '') + (res.made.full ? '; stopped, the pattern is full' : '') + '.');
    setLinks([['PLAY', 'play'], ['SHOW', 'show'], ['UNDO', 'undo']], push);
  }

  const VAR_LETTER = i => String.fromCharCode(65 + i);
  function parseKey(t) {
    if (/^\d+$/.test(t)) return Number(t);
    const m = String(t).toLowerCase().match(/^([a-g])([#b]?)(-?\d+)$/);
    if (!m) return -1;
    return { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12;
  }
  // a variant from a phrase: the phrase fills the SUB's steps, however many bars it is written in
  function readVariant(text, u, s) {
    if (!text.trim()) return { error: 'An empty variant: write ~ for silence.' };
    const ph = PH();
    if (!ph) return { error: 'Phrase parser not loaded.' };
    const opts = { key: s.key || 0, scale: scaleOf(s), mode: style === 'intervals' ? 'interval' : undefined };
    const r = style === 'tracker' ? ph.readTracker(text, opts) : ph.read(text, opts);
    if (r.ok === false) return { error: 'Could not read "' + text.trim() + '": ' + r.error };
    const span = style === 'tracker' ? u.len : (r.steps || 16), k = u.len / span, seen = new Set(), notes = [];
    for (const x of r.notes) {
      if (x.n < u.lo || x.n > u.hi) return { error: '"' + text.trim() + '" has a note outside the rows of this SUB (' + rowsText(u) + ').' };
      const at = Math.round(x.s * k), id = at + ':' + x.n;
      if (at >= u.len || seen.has(id)) continue;
      seen.add(id);
      notes.push({ s: at, n: x.n - u.lo, l: clamp(Math.round((x.s + x.l) * k) - at, 1, u.len - at), v: 100 });
    }
    return { notes };
  }
  function rowsText(u) {
    const ph = PH(), nm = n => ph && ph.name ? ph.name(n, song().key, song().scale) : String(n);
    return nm(u.lo) + ' to ' + nm(u.hi);
  }
  function subText(u, i) {
    const top = u.hi >= 127 || (u.lo === 0 && u.hi === 7);
    return 'SUB ' + (i + 1) + ': steps ' + u.s + '-' + (u.s + u.len - 1) + (u.lo === 0 && top ? '' : ', ' + rowsText(u)) + ' · '
      + (ED().subType(u) === 'LIFE' ? lifeText(u) : u.vars.map((v, k) => VAR_LETTER(k) + (v.rep > 1 ? '×' + v.rep : '') + (k === (u.sel || 0) ? '*' : '')).join(' ') + (ED().subType(u) === 'LINKS' ? ' · LINKS' : ''));
  }
  // a LIFE SUB: life conway glider every 2
  const LF = () => root.S88SubLife;
  /** @type {Record<string, 'seed' | 'fill' | 'every' | 'step' | 'most' | 'v'>} */
  const LIFE_NUM = { seed: 'seed', fill: 'fill', every: 'every', step: 'step', most: 'most', vel: 'v' };
  /** @type {readonly ('wrap' | 'join' | 'flat' | 'fresh')[]} */
  const LIFE_ON = ['wrap', 'join', 'flat', 'fresh'];
  function lifeText(u) {
    const l = LF().of(u), d = LF().DEFAULTS;
    return 'LIFE ' + root.S88Automata.nameOf(l.rule) + (root.S88Automata.nameOf(l.rule) === l.rule ? '' : ' (' + l.rule + ')') + ' · ' + (l.cells ? l.cells.length + ' cells drawn' : 'seed ' + l.seed + ', fill ' + l.fill)
      + Object.entries(LIFE_NUM).filter(([k, prop]) => !/seed|fill/.test(k) && l[prop] !== d[prop]).map(([k, prop]) => ' · ' + k + ' ' + l[prop]).join('') + LIFE_ON.filter(k => l[k] !== d[k]).map(k => ' · ' + k + (l[k] ? ' on' : ' off')).join('') + (l.keys === d.keys ? '' : ' · keys ' + l.keys.toLowerCase()) + (l.end === d.end ? '' : ' · end ' + l.end.toLowerCase());
  }
  /** the words after life, as sub.life's arguments: a rule, a first picture, then settings */
  function readLife(words) {
    const a = {}, rest = [];
    for (let i = 0; i < words.length; ++i) {
      const k = words[i].toLowerCase(), v = (words[i + 1] || '').toLowerCase();
      if (LIFE_NUM[k] && /^\d+$/.test(v)) { a[LIFE_NUM[k]] = Number(v); ++i; } else if (LIFE_ON.includes(k) && /^(on|off)$/.test(v)) { a[k] = v === 'on' ? 1 : 0; ++i; } else if (k === 'end' && LF().ENDS.includes(v.toUpperCase())) { a.end = v.toUpperCase(); ++i; } else if (k === 'keys' && LF().KEYS.includes(v.toUpperCase())) { a.keys = v.toUpperCase(); ++i; } else rest.push(words[i]);
    }
    for (let i = rest.length; i >= 0; --i) {
      const rule = rest.slice(0, i).join(' '), shape = rest.slice(i).join(' ');
      if ((!rule || LF().ruleOf(rule)) && (!shape || LF().isShape(shape))) return Object.assign(a, rule ? { rule } : {}, shape ? { shape } : {});
    }
    return { error: 'No rule or shape "' + rest.join(' ') + '". Try: life conway glider, life b36/s23 random seed 7, life rule 30' };
  }
  /** E.setLife from those words */
  function lifeOps(d, w, pi, k, words) { const a = readLife(words), u = d.tracks[w.ti].patterns[pi].subs[k]; return a.error ? a : ED().setLife(d, w.ti, pi, k, LF().asked(d, w.drum, u, a, d.tracks[w.ti])); }

  // the shown variant's note a word names: c4, or c4@8 for the one on step 8 (a pad by its number)
  function subNote(word, u, pat, drum) {
    const m = String(word).match(/^([a-g][#b]?-?\d+|\d+)(?:@(\d+))?$/i), key = m ? /^\d+$/.test(m[1]) ? Number(m[1]) : parseKey(m[1]) : -1;
    if (key < 0) return { error: '"' + word + '" is not a note. Write ' + (drum ? 'a pad, as in 0, or 0@8 for the one on step 8.' : 'one like c4, or c4@8 for the one on step 8.') };
    const n = pat.notes.filter(x => ED().subInside(u, x) && x.n === key && (m[2] == null || x.s === Number(m[2]))).sort((a, b) => a.s - b.s)[0];
    return n ? { at: [n.s, n.n] } : { error: 'No ' + word + ' in the variant in the grid.' };
  }
  // sub 1 play c4 > e4: a line. sub 1 random c4 e4 g4 x2: a group. sub 1 free e4: neither
  function subRule(d, w, pi, k, u, verb, words) {
    const E = ED(), pat = d.tracks[w.ti].patterns[pi], find = t => subNote(t, u, pat, w.drum);
    if (verb === 'play' || verb === 'stop') {
      const [a, b] = words.join(' ').split('>').map(x => x.trim()), rests = /^!/.test(a || '');
      if (!a || !b) return { error: 'Usage: sub ' + (k + 1) + ' ' + verb + ' c4 > e4, or ' + verb + ' !c4 > e4 for when c4 does not play' };
      const x = find(a.replace(/^!\s*/, '')), y = find(b); if (x.error || y.error) return x.error ? x : y;
      return E.setLine(d, w.ti, pi, k, x.at, y.at, { when: rests ? 'RESTS' : 'PLAYS', then: verb.toUpperCase() });
    }
    const times = /^x(\d+)$/i.exec(words[words.length - 1] || ''), list = (times ? words.slice(0, -1) : words).map(find), bad = list.find(x => x.error);
    if (bad || !list.length) return bad || { error: 'Usage: sub ' + (k + 1) + ' ' + verb + ' c4 e4 g4' + (verb === 'free' ? '' : ', and x2 at the end to play two each time') };
    if (verb === 'free') {
      let s = d; const ops = [], go = o => { ops.push(...o); s = O().applyAll(s, o); };
      for (const x of list) { const n = pat.notes.find(q => q.s === x.at[0] && q.n === x.at[1]); go(E.clearLines(s, w.ti, pi, k, x.at)); if (n.group) go(E.setGroup(s, w.ti, pi, k, n.group, { notes: E.subGroups(s.tracks[w.ti].patterns[pi], k).find(g => g.g === n.group).notes.filter(q => q.s !== n.s || q.n !== n.n).map(q => [q.s, q.n]) })); }
      return ops;
    }
    const one = pat.notes.find(q => q.s === list[0].at[0] && q.n === list[0].at[1]), g = (one && one.group) || E.freeGroup(pat, k);
    return g ? E.setGroup(d, w.ti, pi, k, g, { how: verb === 'turn' ? 'IN TURN' : verb.toUpperCase(), n: times ? Number(times[1]) : 1, notes: list.map(x => x.at) }) : { error: 'A SUB has up to 8 groups.' };
  }
  function ruleText(pat, k) {
    const E = ED(), nm = n => rowsText({ lo: n.n, hi: n.n }).split(' to ')[0] + '@' + n.s;
    return E.subLines(pat, k).map(l => l.then.toLowerCase() + ' ' + (l.when === 'RESTS' ? '!' : '') + nm(l.from) + ' > ' + nm(l.to))
      .concat(E.subGroups(pat, k).map(g => (g.how === 'IN TURN' ? 'turn' : g.how.toLowerCase()) + ' ' + g.notes.map(nm).join(' ') + (g.n > 1 ? ' x' + g.n : '')));
  }

  function subCmd(rest, push) {
    const w = where(), E = ED();
    if (!w || !w.pat) { push('err', 'No active pattern.'); return; }
    const usage = 'Usage: sub 12-15 = c5 g4 / ~ · sub 1 add e5 d5 · sub 1 dup · sub 1 b · sub 1 rep b 3 · sub 1 del b · sub 1 keep · sub 1 play c4 > e4 · sub 1 stop c4 > e4 · sub 1 random c4 e4 g4 · sub 1 turn c4 e4 g4 · sub 0-15 c4-c6 life conway glider · sub 1 life rule 30 every 2 · sub 1 type notes';
    const patAt = (d, pi) => d.tracks[w.ti].patterns[pi];
    const list = pi => {
      const subs = (patAt(song(), pi) || {}).subs || [];
      if (!subs.length) push('out', formatScope(w) + ': no SUBs. Try: sub 12-15 = c5 g4 / ~');
      subs.forEach((u, i) => push('out', subText(u, i)));
      if (subs.length) push('out', '(* is the variant in the grid, the one = and the other words edit)');
    };
    if (!rest) { list(w.pi); return; }
    const eq = rest.indexOf('='), all = (eq < 0 ? rest : rest.slice(0, eq)).trim().split(/\s+/), at = all.findIndex(x => /^life$/i.test(x)), head = at < 0 ? all : all.slice(0, at), life = at < 0 ? null : all.slice(at + 1);
    const span = head[0].match(/^(\d+)-(\d+)$/);
    let edit;
    if (span) {
      const a = Number(span[1]), b = Number(span[2]);
      const last = w.drum ? M().padsOf(w.tr) - 1 : 127;
      let lo = 0, hi = last;
      if (head[1]) {
        const m = head[1].match(/^([a-g][#b]?-?\d+|\d+)-([a-g][#b]?-?\d+|\d+)$/i);
        lo = m ? parseKey(m[1]) : -1; hi = m ? parseKey(m[2]) : -1;
        if (lo < 0 || hi < lo || hi > last) { push('err', 'The rows are low-high, e.g. sub 12-15 c4-c5 = ...' + (w.drum ? ' (drum pads: 0-' + last + ')' : '')); return; }
      }
      if (b < a || head.length > 2 || (life && eq >= 0)) { push('err', usage); return; }
      const texts = eq < 0 ? [] : rest.slice(eq + 1).split('/');
      if (texts.length > E.VAR_MAX - 1) { push('err', 'A SUB holds ' + E.VAR_MAX + ' variants at most.'); return; }
      edit = (d, pi, from, to, base, total) => {
        if (total !== to - from) return { error: 'These measures cross sections. Choose one: in ' + (w.ti + 1) + ' s 1' };
        const pat = patAt(d, pi), u = { s: from + a, len: b - a + 1, lo, hi, sel: 0, vars: [{ rep: 1, notes: [] }] };
        if (from + b >= to) return { error: 'Steps here run 0 to ' + (to - from - 1) + '.' };
        if ((pat.subs || []).length >= E.SUB_MAX) return { error: 'All eight SUBs are in use.' };
        if (!E.subFits(pat, u)) return { error: 'That covers part of another SUB. Type sub to see them.' };
        for (const t of texts) {
          const v = readVariant(t, u, w.s);
          if (v.error) return v;
          u.vars.push({ rep: 1, notes: v.notes });
        }
        const at = ['tracks', w.ti, 'patterns', pi, 'subs'], made = pat.subs ? [O().insert(at, pat.subs.length, u)] : [O().set(at, [u])];
        if (!life) return made;
        const ops = lifeOps(O().applyAll(d, made), w, pi, (pat.subs || []).length, life); return ops.error ? ops : made.concat(ops);
      };
    } else {
      const k = /^\d+$/.test(head[0]) ? Number(head[0]) - 1 : -1, verb = (head[1] || '').toLowerCase();
      const letter = t => /^[a-p]$/i.test(t || '') ? t.toLowerCase().charCodeAt(0) - 97 : -1;
      if (k < 0 || eq >= 0) { push('err', usage); return; }
      edit = (d, pi) => {
        const u = (patAt(d, pi).subs || [])[k];
        if (!u) return { error: 'No SUB ' + (k + 1) + ' here. Type sub to see them.' };
        const need = v => !u.vars[v] ? { error: 'SUB ' + (k + 1) + ' has variants A to ' + VAR_LETTER(u.vars.length - 1) + '.' } : null;
        if (life) return head.length === 1 ? lifeOps(d, w, pi, k, life) : { error: usage };
        if (!verb) return [];
        if (verb === 'type') { const id = (head[2] || '').toUpperCase(), ids = root.S88SubTypes.ids; return ids.includes(id) ? E.setSubType(d, w.ti, pi, k, id) : { error: 'A SUB is ' + ids.join(', ') + ', as in sub ' + (k + 1) + ' type life' }; }
        if (verb === 'keep' && E.subType(u) === 'LIFE') return E.dissolveSub(d, w.ti, pi, k, Math.max(0, Number(head[2] || 1) - 1) * LF().of(u).every);
        if (E.subType(u) === 'LIFE') return { error: 'SUB ' + (k + 1) + ' is LIFE: it has no variants. sub ' + (k + 1) + ' type notes gives them back.' };
        if ((verb === 'add' || verb === 'dup') && u.vars.length >= E.VAR_MAX) return { error: 'A SUB holds ' + E.VAR_MAX + ' variants at most.' };
        if (verb === 'add') {
          const v = readVariant(rest.replace(/^\S+\s+\S+\s*/, ''), u, w.s);
          return v.error ? v : [O().insert(['tracks', w.ti, 'patterns', pi, 'subs', k, 'vars'], u.vars.length, { rep: 1, notes: v.notes })];
        }
        if (verb === 'dup' && head.length === 2) return E.addVariant(d, w.ti, pi, k, true);
        if (verb === 'keep' && head.length === 2) return E.dissolveSub(d, w.ti, pi, k);
        if (/^(play|stop|random|turn|shuffle|free)$/.test(verb)) return subRule(d, w, pi, k, u, verb, head.slice(2));
        if (verb === 'rep') {
          const v = letter(head[2]), n = Number(head[3]);
          if (v < 0 || !Number.isInteger(n) || n < 1 || n > E.REP_MAX) return { error: 'Usage: sub ' + (k + 1) + ' rep b <1..' + E.REP_MAX + '>' };
          return need(v) || E.setRepeat(d, w.ti, pi, k, v, n);
        }
        if (verb === 'del') {
          const v = letter(head[2]);
          if (v < 0) return { error: 'Usage: sub ' + (k + 1) + ' del b (or sub ' + (k + 1) + ' keep: the variant in the grid stays as plain notes)' };
          return need(v) || (u.vars.length < 2 ? { error: 'The last variant stays. To remove the SUB: sub ' + (k + 1) + ' keep' } : E.removeVariant(d, w.ti, pi, k, v));
        }
        const v = head.length === 2 ? letter(verb) : -1;
        return v < 0 ? { error: usage } : need(v) || E.showVariant(d, w.ti, pi, k, v);
      };
      // (looking at one changes nothing: no copy of a shared pattern is made)
      if (!verb && !life) {
        const u = (w.pat.subs || [])[k];
        push(u ? 'out' : 'err', u ? subText(u, k) : 'No SUB ' + (k + 1) + ' here.');
        if (u) ruleText(w.pat, k).forEach(t => push('out', '  ' + t));
        return;
      }
    }
    const res = editScopedPatterns(w, edit, 'REPL SUB');
    if (!res.ok) { push('err', res.error); return; }
    if (res.forked) push('out', formatScope(where()) + ' (isolated)');
    list(res.plan[0].pi);
    setLinks([['PLAY', 'play'], ['SUBS', 'sub'], ['UNDO', 'undo']], push);
  }

  // ---- drum rows: kick x...x... snare ....x... (a row shorter than the pattern plays again until it fills it)
  const PADS = ['kick', 'snare', 'clap', 'hat', 'open', 'tom', 'rim', 'bell'];
  /** a kit's pads by name: the eight words, and pad9 to pad16 in a larger kit */
  const padWords = w => Array.from({ length: M().padsOf(w && w.tr) }, (_, k) => PADS[k] || 'pad' + (k + 1));
  const padOf = (t, w) => { const q = String(t).toLowerCase(); return padWords(w).findIndex((x, k) => x === q || (k < 8 && x[0] === q)); };
  function showDrums(w, push) {
    const sc = readScopedNotes(w);
    if (sc.error) { push('err', sc.error); return; }
    const used = [...new Set(sc.notes.map(x => M().padOf(w.tr, x.n)))].sort((a, b) => a - b);
    if (!used.length) { push('out', formatScope(w) + ': no hits. Try: drums kick x... snare ....x... hat x.x.'); return; }
    const steps = w.measures ? sc.steps : (w.pat ? w.pat.len : sc.steps);
    const words = padWords(w);
    for (const pad of used) {
      const row = Array(steps).fill('.');
      sc.notes.forEach(x => { if (M().padOf(w.tr, x.n) === pad && x.s < steps) row[x.s] = (x.v || 100) > 110 ? 'X' : 'x'; });
      push('out', words[pad].padEnd(6) + row.join('').replace(/(.{16})(?=.)/g, '$1|'));
    }
  }
  function drumsCmd(args, push) {
    const w = where();
    if (!w) { push('err', 'No active track.'); return; }
    if (!w.drum) { push('err', 'This is not a drum track. Go to one first: in drums, or make one: track add drums'); return; }
    if (!args.length) { showDrums(w, push); return; }
    const rows = new Map(), words = padWords(w);
    let pad = -1;
    for (const t of args) {
      if (/^[xX.|-]+$/.test(t) && pad >= 0) { rows.set(pad, (rows.get(pad) || '') + t.replace(/\|/g, '')); continue; }
      pad = padOf(t, w);
      if (pad < 0 || rows.has(pad)) { push('err', pad < 0 ? 'No pad "' + t + '". The pads: ' + words.join(' ') : words[pad] + ' is written twice.'); return; }
      rows.set(pad, '');
    }
    const empty = [...rows].find(([, r]) => !r);
    if (empty) { push('err', words[empty[0]] + ' needs a row after it, e.g. ' + words[empty[0]] + ' x...x...'); return; }
    const longest = Math.max(...[...rows.values()].map(r => r.length));
    if (longest > 256) { push('err', 'A row holds 256 steps at most.'); return; }
    const res = editScopedPatterns(w, (d, pi, lo, hi) => {
      const at = ['tracks', w.ti, 'patterns', pi], pat = d.tracks[w.ti].patterns[pi];
      const end = w.measures ? hi : Math.max(hi, longest);
      const kept = pat.notes.filter(x => x.s < lo || x.s >= end || !rows.has(M().padOf(w.tr, x.n))), made = [];
      for (const [k, r] of rows) for (let i = lo; i < end; i++) { const c = r[(i - lo) % r.length]; if (c === 'x' || c === 'X') made.push({ s: i, n: k, l: 1, v: c === 'X' ? 120 : 100 }); }
      const ops = end > pat.len ? ED().setPatternLength(d, w.ti, pi, end) : [];
      return ops.concat([O().set(at.concat('notes'), cleanNotes(kept.concat(made)))]);
    }, 'REPL DRUMS');
    if (!res.ok) { push('err', res.error); return; }
    if (res.forked) push('out', formatScope(where()) + ' (isolated)');
    showDrums(where(), push);
    setLinks([['HEAR', 'hear'], ['PLAY', 'play'], ['UNDO', 'undo']], push);
  }

  // ---- mangles: a pattern's generators and rewriters, their settings by name
  const mangleDef = type => (M().MANGLES || []).find(m => m.name === type);
  const manglesHere = w => (M().MANGLES || []).filter(m => m.name !== 'USER' && m.modes.includes(w.tr.mode === 2 ? 1 : w.tr.mode));
  function mangleText(m, i) {
    const d = mangleDef(m.type);
    const ps = d ? d.params.map(q => { const v = (m.p || {})[q.id] ?? q.def; return q.id + ' ' + (q.list ? String(q.list[v] ?? v) : v); }) : [];
    if (d && d.text) ps.push('text ' + (m.p || {}).text);
    return (i + 1) + ': ' + m.type + (m.on === 0 ? ' (off)' : '') + ' · ' + ps.join(', ');
  }
  // settings as typed: seed 7 density 80 (or seed=7); a choice by its name, which may be two words (1/8 dot)
  function readSettings(d, toks) {
    const p = {}, words = toks.join(' ').replace(/\s*=\s*/g, ' ').split(/\s+/).filter(Boolean);
    const known = t => d.params.find(q => q.id.toLowerCase() === t.toLowerCase());
    for (let i = 0; i < words.length;) {
      const word = words[i++];
      if (d.text && word.toLowerCase() === 'text') { p.text = words.slice(i).join(' '); if (!p.text) return { error: 'text needs something after it.' }; break; }
      const q = known(word);
      if (!q) return { error: d.name + ' has no "' + word + '". Its settings: ' + d.params.map(x => x.id).concat(d.text ? ['text'] : []).join(' ') };
      const val = [];
      while (i < words.length && !(val.length && (known(words[i]) || (d.text && words[i].toLowerCase() === 'text')))) val.push(words[i++]);
      const v = val.join(' ');
      const n = q.list ? q.list.findIndex(x => String(x).toUpperCase() === v.toUpperCase()) : Number(v);
      if (q.list ? n < 0 : (!v || !Number.isInteger(n) || n < q.min || n > q.max)) return { error: q.id + ' is ' + (q.list ? 'one of ' + q.list.join(', ') : 'a whole number, ' + q.min + ' to ' + q.max) + '.' };
      p[q.id] = n;
    }
    return { p };
  }
  function mangleCmd(args, push) {
    const w = where();
    if (!w || !w.pat) { push('err', 'No active pattern.'); return; }
    const list = pat => {
      const ms = (pat && pat.mangles) || [];
      ms.forEach((m, i) => push('out', mangleText(m, i)));
      if (!ms.length) push('out', formatScope(w) + ': no mangles.');
    };
    if (!args.length) { list(w.pat); push('out', 'To add: ' + manglesHere(w).map(m => m.name.toLowerCase()).join(' ')); return; }
    if (w.measures) { push('err', 'A mangle works on a whole pattern. Leave the measures first: out'); return; }
    const k = /^\d+$/.test(args[0]) ? Number(args[0]) - 1 : -1;
    let edit;
    if (k >= 0) {
      const rest = args.slice(1), verb = rest.length === 1 ? rest[0].toLowerCase() : '';
      if (!rest.length) { const m = (w.pat.mangles || [])[k]; push(m ? 'out' : 'err', m ? mangleText(m, k) : 'No mangle ' + (k + 1) + ' here.'); return; }
      edit = (d, pi) => {
        const at = ['tracks', w.ti, 'patterns', pi, 'mangles'], m = (d.tracks[w.ti].patterns[pi].mangles || [])[k];
        if (!m) return { error: 'No mangle ' + (k + 1) + ' here. Type mangle to see them.' };
        if (verb === 'del') return ED().removeMangle(d, w.ti, pi, k);
        if (verb === 'on' || verb === 'off') return [O().set(at.concat(k, 'on'), verb === 'on' ? 1 : 0)];
        const def = mangleDef(m.type), r = def ? readSettings(def, rest) : { error: 'Unknown mangle.' };
        return r.error ? r : [O().set(at.concat(k, 'p'), Object.assign({}, m.p, r.p))];
      };
    } else {
      const def = mangleDef(args[0].toUpperCase());
      if (!def || !manglesHere(w).includes(def)) { push('err', (def ? def.name + ' does not work on this kind of track' : 'No mangle "' + args[0] + '"') + '. Here: ' + manglesHere(w).map(m => m.name.toLowerCase()).join(' ')); return; }
      const r = readSettings(def, args.slice(1));
      if (r.error) { push('err', r.error); return; }
      edit = (d, pi) => {
        const at = ['tracks', w.ti, 'patterns', pi, 'mangles'], ms = d.tracks[w.ti].patterns[pi].mangles;
        if (ms && ms.length >= 16) return { error: 'A pattern holds 16 mangles at most.' };
        const m = M().mangle(def.name, { p: r.p }, w.drum);
        return [ms ? O().insert(at, ms.length, m) : O().set(at, [m])];
      };
    }
    const res = editScopedPatterns(w, edit, 'REPL MANGLE');
    if (!res.ok) { push('err', res.error); return; }
    if (res.forked) push('out', formatScope(where()) + ' (isolated)');
    list(song().tracks[w.ti].patterns[res.plan[0].pi]);
    setLinks([['PLAY', 'play'], ['UNDO', 'undo']], push);
  }

  // ---- the song's tracks and sections
  function put(ops, label, push, refusal) {
    if (!ops.length) { push('err', refusal); return false; }
    if (host.dispatch(ops, label) !== false) return true;
    const err = host.lastDocError ? host.lastDocError() : '';
    push('err', 'Edit refused' + (err ? ': ' + err : '.'));
    return false;
  }
  const trackLabel = i => (i + 1) + ' (' + (song().tracks[i].name || 'Track') + ')';
  function editTrack(verb, args, push) {
    const s = song(), ti = trackIdx(), E = ED();
    if (verb === 'add') {
      const kind = (args[0] || '').toLowerCase(), mode = { poly: 0, mono: 1, drums: 3, drum: 3 }[kind];
      if (mode == null) { push('err', 'Usage: track add <poly|mono|drums> [name]'); return; }
      const name = (args.slice(1).join(' ') || kind + ' ' + (s.tracks.length + 1)).toUpperCase().slice(0, 24), D = root.S88D;
      const o = { name, mode };
      if (mode !== 3 && D && D.initPatch) o.patch = D.initPatch();
      if (!put(E.addTrack(s, o), 'REPL ADD TRACK', push, 'The song has all its tracks. Remove one first.')) return;
      selectTrack(song().tracks.length - 1);
      push('out', 'Added track ' + trackLabel(trackIdx()) + '. Next: preset <name>');
    } else if (verb === 'rename') {
      const name = args.join(' ').toUpperCase().slice(0, 24);
      if (!name) { push('err', 'Usage: track rename <name> (10 letters at most)'); return; }
      if (put([O().set(['tracks', ti, 'name'], name)], 'REPL RENAME TRACK', push, '')) push('out', 'Track ' + trackLabel(ti) + '.');
    } else {
      if (args.length) { push('err', 'track remove takes the track you are in. Go to it first: in ' + args.join(' ')); return; }
      const was = trackLabel(ti);
      if (!put(E.removeTrack(s, ti), 'REPL REMOVE TRACK', push, 'A song keeps at least one track.')) return;
      selectTrack(Math.min(ti, song().tracks.length - 1));
      push('out', 'Removed track ' + was + '. Now in ' + trackLabel(trackIdx()) + '.');
      setLinks([['UNDO', 'undo']], push);
    }
  }
  function selectTrack(ti) {
    ctxPath = ctxPath.filter(x => x.kind !== 'track' && x.kind !== 'pattern');
    ctxPath.unshift({ kind: 'track', i: ti });
    host.setActiveTrack(ti);
  }
  /** a change to the song, with the reason when it says no @param {object[]} ops @param {string} label @returns {{ why: string }} */
  function dispatchSaying(ops, label) {
    const D = root.S88Doc, before = D?.onRefused, seen = D?.errors?.length || 0;
    let why = '';
    if (D) D.onRefused = (/** @type {string} */ no) => { why = String(no); };
    try { host.dispatch(ops, label); } finally { if (D) D.onRefused = before; }
    return { why: why || ((D?.errors?.length || 0) > seen ? String(D.errors.at(-1)) : '') };
  }
  /** the effects of two songs that differ, by the name of where they are @param {Song} was @param {Song} now @returns {string[]} */
  const fxPlaces = (was, now) => {
    const same = (/** @type {unknown} */ a, /** @type {unknown} */ b) => a === b || JSON.stringify(a) === JSON.stringify(b);
    return [
      ...now.tracks.flatMap((t, i) => same(t.inserts, was.tracks[i]?.inserts) ? [] : [t.name || 'T' + (i + 1)]),
      ...(now.buses || []).flatMap((b, i) => same(b, was.buses?.[i]) ? [] : [msg('repl-lab-bus', { name: b.name || String(i + 1) })]),
      ...(same(now.mix?.inserts, was.mix?.inserts) ? [] : [msg('repl-lab-main')]),
    ];
  };
  /** lab: an effect put on, or a place opened. What is said is read from the song after the change
   * @param {string[]} args @param {string} line @param {Push} push @returns {ReplAnswer} */
  function labCmd(args, line, push) {
    const no = (/** @type {string} */ why) => { push('err', why); return { prefill: line, adjust: null }; };
    const target = String(args[0] || '').toLowerCase(), type = target.toUpperCase();
    if (!target) return { ...no('Usage: ' + CMD_SPECS.find(c => c.cmd === 'lab')?.syntax), prefill: null };
    if (target === 'voice') return voicePanel(push);
    if (target === 'canvas' || target === 'handwriting') {
      if (!host.go) return no(msg('repl-lab-no-canvas'));
      host.go('lab:handwriting');
      push('out', msg('repl-lab-canvas'));
      return { prefill: null, adjust: null };
    }
    const gi = root.S88App && root.S88App.genreIntel;
    const I = root.S88GenreIntel || (typeof require === 'function' ? require('./genre-intel.js') : null);
    if (!gi || !gi.EFFECT_LAB_IDS.has(type)) return no(msg('repl-lab-unknown', { name: args[0] || '' }));
    let main = false, ir = '';
    /** @type {number | null} */
    let mix = null;
    for (const a of args.slice(1)) {
      const [, key = '', value = ''] = /^(main|mix|ir)(?:=(.*))?$/i.exec(a) || [], k = key.toLowerCase();
      if (k === 'main' && a.length === 4) main = true;
      else if (k === 'mix') {
        if (!value || !Number.isFinite(Number(value))) return no(msg('repl-lab-mix', { value }));
        mix = clamp(Number(value), 0, 100);
      } else if (k === 'ir') {
        if (type !== 'VERBLAB') return no(msg('repl-lab-ir-only', { name: type }));
        ir = gi.findIrKey(value);
        if (!I || !Object.hasOwn(I.VERBLAB_IRS, ir)) return no(msg('repl-lab-ir', { name: value }));
      } else return no(msg('repl-lab-word', { word: a }));
    }
    const s = song(), ti = main ? undefined : trackIdx(), pathBase = main ? ['mix', 'inserts'] : ['tracks', ti, 'inserts'];
    const list = (main ? s.mix?.inserts : s.tracks[ti ?? 0]?.inserts) || [];
    let ops;
    if (ir) {
      // (a song with no band has nowhere to write the space of its genre down: the effect goes on all the same)
      ops = gi.verblabIrOps(s, ir, mix ?? undefined, ti).filter((/** @type {{ path: (string | number)[] }} */ op) => s.band || op.path[0] !== 'band');
    } else {
      const slot = M().insert({ type });
      slot.on = 1;
      if (mix != null) slot.mix = mix;
      ops = [O().set(pathBase, [...list, slot])];
    }
    const had = Boolean(ir) && fxHas(s, type, ti);
    const taken = dispatchSaying(ops, 'LAB ' + type + (ir ? ' ' + ir.toUpperCase() : '')), now = song();
    const places = fxPlaces(s, now);
    if (!places.length) {
      if (taken.why || !had) return no(taken.why || msg('repl-lab-refused'));
      push('out', msg('repl-lab-same', { place: main ? msg('repl-lab-main') : s.tracks[ti ?? 0]?.name || msg('repl-lab-track') }));
      return { prefill: null, adjust: null };
    }
    const what = ir ? type + ', ' + I.VERBLAB_IRS[ir].name : type, place = places.join(', ');
    push('out', mix == null ? msg('repl-lab-set', { what, place }) : msg('repl-lab-set-mix', { what, place, mix }));
    push('out', 'Docs: #manual.' + type.toLowerCase());
    setLinks([['INTEL', 'intel'], ['UNDO', 'undo']], push);
    return { prefill: null, adjust: { kind: 'mix', track: ti ?? -1 } };
  }
  /** is this effect there already? On the main mix, a bus's counts too: that is where its room is
   * @param {Song} s @param {string} type @param {number | undefined} ti */
  const fxHas = (s, type, ti) => {
    const all = ti == null ? [...(s.mix?.inserts || []), ...(s.buses || []).flatMap(b => [b, ...(b.inserts || [])])] : s.tracks[ti]?.inserts || [];
    return all.some(x => x.type === type);
  };
  /** the panel of the track that sings: the one in front, or the first that does @param {Push} push @returns {ReplAnswer} */
  function voicePanel(push) {
    /** @type {Track[]} */
    const tracks = song().tracks;
    const sings = (/** @type {Track | undefined} */ t) => !!t && t.mode < 3 && !!root.S88App?.W?.sings?.(t);
    const at = sings(tracks[trackIdx()]) ? trackIdx() : tracks.findIndex(sings);
    if (at < 0) {
      push('err', msg('repl-lab-no-voice'));
      setLinks([['VOICE', 'kind voice']], push);
      return { prefill: null, adjust: null };
    }
    host.setActiveTrack(at);
    push('out', msg('repl-lab-voice', { name: tracks[at]?.name || String(at + 1) }));
    host.setTab('sound');
    return { prefill: null, adjust: { kind: 'track', track: at } };
  }
  /** @param {string} word @param {Push} push */
  async function kindCmd(word, push) {
    const K = host.kinds && host.kinds(), w = where(), id = String(word || '').trim().toUpperCase();
    if (!w || !K) { push('err', 'No active track.'); return; }
    const now = () => 'Track ' + trackLabel(w.ti) + ' is ' + K.kindOf(song(), w.ti) + ': ' + K.nameOf(song(), w.ti) + '.';
    if (!id) { push('out', now()); return; }
    if (!K.IDS.includes(id)) { push('err', 'The kinds are ' + K.IDS.join(', ').toLowerCase() + '.'); return; }
    if (!K.can(w.tr, id)) { push('err', id + ' has no drum kits.'); return; }
    if (K.kindOf(song(), w.ti) !== id && !await K.pick(w.ti, id)) { push('err', 'The sound could not be changed.'); return; }
    push('out', now());
  }
  function setMode(cmd, push) {
    const w = where();
    if (!w) { push('err', 'No active track.'); return; }
    if (w.tr.mode === 3 || w.tr.mode === 4) { push('err', 'This is ' + (w.tr.mode === 3 ? 'a drum' : 'an audio') + ' track. Add another: track add ' + cmd); return; }
    if (put([O().set(['tracks', w.ti, 'mode'], cmd === 'mono' ? 1 : 0)], 'REPL ' + cmd.toUpperCase(), push, '')) push('out', 'Track ' + trackLabel(w.ti) + ' is ' + cmd.toUpperCase() + '.');
  }
  function sectionCmd(args, push) {
    const E = ED(), s = song(), k = secIdx(), verb = (args[0] || '').toLowerCase();
    const list = () => {
      const d = song(), now = secIdx();
      d.sections.forEach((x, i) => { const sc = E.sceneOf(d, i); push('out', (i === now ? '▸ ' : '  ') + (i + 1) + ': ' + ((sc && sc.name) || x.scene) + '  ' + x.bars + ' bars' + (x.repeat > 1 ? ' ×' + x.repeat : '')); });
    };
    if (!verb) { list(); return; }
    const goTo = i => {
      const e = entryOf('section');
      if (e) e.i = i;
      ctxPath = ctxPath.filter(x => x.kind !== 'measures' && x.kind !== 'pattern');
      host.setSelectedSec(i);
      const sc = E.sceneOf(song(), i), p = sc && sc.pats ? sc.pats[trackIdx()] : -1;
      if (p >= 0 && host.setActivePat) host.setActivePat(p);
    };
    const full = E.sceneRoom(s) ? 'The song holds 512 sections at most.' : 'The song has all its scenes.', room = s.sections.length < 512;
    let ops, to = k;
    if (verb === 'add') {
      const bars = args[1] == null ? 4 : Number(args[1]);
      if (!Number.isInteger(bars) || bars < 1 || bars > 32) { push('err', 'Usage: section add [bars 1..32]'); return; }
      const cap = room ? E.captureScene(s, { at: k + 1, bars }) : [];
      ops = cap.length ? cap.concat(E.addSection(s, k + 1, cap[0].items[0].id, bars)) : []; to = k + 1;
    } else if (verb === 'copy') { ops = E.copySection(s, k); to = k + 1; }
    else if (verb === 'repeat') { ops = room ? E.ghostSection(s, k) : []; to = k + 1; }
    else if (verb === 'remove') {
      if (s.sections.length < 2) { push('err', 'A song keeps at least one section.'); return; }
      ops = E.removeSection(s, k); to = Math.min(k, s.sections.length - 2);
    } else if (verb === 'move') {
      const n = Number(args[1]);
      if (!Number.isInteger(n) || n < 1 || n > s.sections.length) { push('err', 'Usage: section move <1..' + s.sections.length + '>'); return; }
      if (n - 1 === k) { list(); return; }
      ops = E.moveSection(s, k, n - 1); to = n - 1;
    } else { push('err', 'Usage: section · section add [bars] · section copy · section repeat · section remove · section move <n>. To go to one: in s ' + (/^\d+$/.test(verb) ? verb : '2')); return; }
    if (!put(ops, 'REPL SECTION ' + verb.toUpperCase(), push, full)) return;
    goTo(to);
    list();
    setLinks([['UNDO', 'undo']], push);
  }

  /** @param {string} topic @param {Push} push */
  function help(topic, push) {
    if (topic === 'genres') {
      push('out', 'GENRES: genres [query] · genre <name> · genre intel · genre list <q> · genre hear · genre differs · genre edit · genre new <name>');
      push('out', 'SET FIELDS: genre tempo [112, 118] · genre space.ir "jazz-club" · genre space.stage "quartet" · genre era "LP, 1975" · genre room "house"');
      push('out', 'PERFORMER & VIEW: genre performer.profile "egypt" · genre performer.ornament "roll" · genre notation.font "petaluma" · genre canvas.paper "parchment"');
      push('out', '3D & VOICE: genre lead.mic "Ribbon" · genre lead.space_lfo {shape: "orbit", rate: 25, size: 18} · genre lead.vocal {style: "folk", breath: 25}');
      push('out', 'Docs: #manual.genres · #manual.mixing · #manual.tunings');
      setLinks([['LIST JAZZ', 'genres jazz'], ['TARAB INTEL', 'genre tarab'], ['SONG INTEL', 'intel']], push);
      return;
    }
    if (topic === 'labs') {
      push('out', 'LABS: labs (all 10 Effect Labs, the voice and Canvas) · labs ir (all 25 VERBLAB convolution IRs)');
      push('out', 'ADD / SET: lab verblab ir=concert-hall mix=30 · lab delaylab mix=20 main · lab limitlab main · lab fuzzlab mix=45');
      push('out', 'OPEN: lab voice (the panel of the track that sings) · lab canvas (Handwriting Canvas)');
      push('out', 'SPL: lab.list · lab.put type="DELAYLAB" main=true mix=20 · intel.ir value="spring-tank" mix=35');
      push('out', 'Docs: #manual.effects-rack · #manual.mixing · #manual.voices · #manual.studios');
      setLinks([['ALL LABS', 'labs'], ['ALL 25 IRS', 'labs ir'], ['JAZZ CLUB IR', 'lab verblab ir=jazz-club mix=30']], push);
      return;
    }
    if (topic === 'microtonal' || topic === 'tuning' || topic === 'maqam' || topic === 'performer') {
      push('out', 'MICROTONAL: tuning list · tuning 19 equal · tuning A=415 · tuning 9/8 5/4 3/2 · intel.performer profile="egypt" amount=100');
      push('out', 'PROFILES: shelf (default) · levant-folk (Bayati 6th -20 cents) · egypt (Rast 3rd -12 cents) · syria (Rast 3rd +12 cents)');
      push('out', 'ORNAMENTS: plain · roll · octave · turn (intel.performer ornament="roll")');
      push('out', 'Docs: #manual.tunings · #manual.genres');
      setLinks([['TUNING LIST', 'tuning list'], ['TARAB', 'genre tarab'], ['SONG INTEL', 'intel']], push);
      return;
    }
    if (topic === 'notation') {
      push('out', 'NOTATION: view score · intel.notation font="petaluma" accidentals="quarter" repeats="barline"');
      push('out', 'FONTS: bravura (classical) · petaluma (jazz) · leland (clean) · sebastian (microtonal/historical) · leipzig (baroque)');
      push('out', 'ACCIDENTALS: standard · quarter · arrow · cents · REPEATS: expand · barline');
      push('out', 'Docs: #manual.score · #manual.scores');
      setLinks([['OPEN SCORE', 'view score'], ['JAZZ FONT', 'intel.notation font="petaluma"']], push);
      return;
    }
    if (topic === 'canvas' || topic === 'handwriting') {
      push('out', 'CANVAS: lab canvas · intel.canvas paper="parchment" density="medium"');
      push('out', 'PAPERS: slate · parchment · graph · staff · chalk · DENSITY: sparse · medium · dense');
      push('out', 'Docs: #manual.studios · #lab:handwriting');
      setLinks([['OPEN CANVAS', 'lab canvas']], push);
      return;
    }
    if (topic === 'room' || topic === 'stage' || topic === 'space' || topic === '3d') {
      push('out', '3D ROOM & SPACE: intel.room value="house" · intel.ir value="stone-cathedral" · stage.on · stage.depth · stage.height · stage.lfo');
      push('out', 'ROOM TEMPLATES: classical-orchestra · drone-cathedral · house · string-quartet · tape-lab · techno');
      push('out', '3D LFO SHAPES: orbit · fig8 · helix · pendulum · bounce · drift');
      push('out', 'Docs: #manual.mixing · #manual.room');
      setLinks([['SONG INTEL', 'intel'], ['ALL 25 IRS', 'labs ir']], push);
      return;
    }
    if (topic === 'voice') {
      push('out', 'VOICE LAB: lab voice · intel.vocal style="folk" breath=25 vibrato=40 register="mix"');
      push('out', 'STYLES: plain · chest · operatic · folk · whisper · nasal · bright · dark · gravel · REGISTERS: chest · mix · head · falsetto');
      push('out', 'Docs: #manual.voices · #manual.singers');
      setLinks([['OPEN VOICE LAB', 'lab voice']], push);
      return;
    }
    if (topic === 'transforms' || topic === 'transform') {
      push('out', 'TRANSFORMS: transform.open · transform.tile.add · transform.apply · up/down/oct/step/inv/rev/harm · cloud · mangle');
      push('out', '46 visual tiles across pitch, time, shape, voices, choice, and flow — all accessible from SPL and REPL.');
      push('out', 'Docs: #manual.transforms · #manual.spl');
      setLinks([['SONG INTEL', 'intel'], ['ALL LABS', 'labs'], ['UNDO', 'undo']], push);
      return;
    }
    if (topic === 'shortcuts' || topic === 'keys') {
      push('out', 'REPL KEYS: Enter run · Shift+Enter newline (multi-line SPL) · Tab completes · Up/Down the lines before · Escape, then Tab or Shift+Tab, leaves the prompt · Escape twice empties it');
      push('out', 'NUMBER LINKS: When an answer offers numbered choices, type 1, 2, 3 and press Enter.');
      push('out', 'SCREEN READER: Console output and errors announce politely via aria-live. Type "intel" or "where" anytime for full context.');
      push('out', 'Docs: #manual.repl · #manual.access');
      return;
    }
    if (topic === 'docs' || topic === 'mixing') {
      push('out', 'DOCS & GUIDES:');
      push('out', '  #manual.repl — Command line & SPL prompt');
      push('out', '  #manual.genres — 540 genres, dials, reading & intelligence');
      push('out', '  #manual.effects-rack — All 10 Effect Labs & 25 convolution IRs');
      push('out', '  #manual.mixing — Consoles, 3D Space Cube, microphones & era masters');
      push('out', '  #manual.tunings — Microtonal tunings, maqam & ragas');
      push('out', '  #manual.score — Direct score engraving, SMuFL fonts & MusicXML');
      push('out', '  #manual.voices — Voices, words & singing');
      push('out', '  #manual.studios — Handwriting Canvas');
      push('out', '  #manual.transforms — 46-tile musical transformation system');
      push('out', '  #manual.spl — Full SPL programming manual');
      return;
    }
    if (topic === 'compose') {
      push('out', 'COMPOSE: = c4 e g b | a g f e · = [c4,e,g] ~ [d,f,a]@2 · = 0 2 4 7 · = c4*4 e(3,8)');
      push('out', 'LENGTHS: unit 1/16, then = c2*16 (every note a sixteenth, on over the bars) · unit off · gate 50 (each sounds half its length)');
      push('out', 'EDIT: append <phrase> · show · rows · style notes|intervals|tracker · hear · abc [notes]');
      push('out', 'MOVE: up/down <semi> · oct <n> · step <deg> · inv · rev · harm [deg] · copy · paste · del');
      push('out', 'SCOPE: in d s 1 · in b m 1-4 · in b s 4 m 1-4 · out  (edits only modify that section/measures)');
      push('out', 'CLOUD: cloud c3-c4 c5-c6 hits 4 12 vel 40 110 low  (random notes in the key, their bounds moving) · cloud again (another draw) · also hold 1 4, bars 4, seed 7, chromatic');
      push('out', 'GENRES: genre house · genre tempo [120, 126] · genre drums.kick [0, 6, 8] · genre differs · genre hear · genre edit');
      push('out', 'RAMPS: vel 40 110 · pitch c3 c5 · hold 0.5 4  (the notes between fill in) · vel 40 110 slow (or fast)');
      push('out', 'CASCADE: cascade 4 step 2 every 3 fade 20  (each note sets off 4 more) · cascade 6 step 2 -1 every 3 2 1 on 0 8');
      push('out', 'STEPS: slide 3 7 10-11 · accent 0 6 12 · slide off · cutoff 20 110 · cutoff off  (steps from 0, as rows shows them)');
      push('out', 'SUBS: sub 12-15 = c5 g4 / ~  (those steps play as they are, then each phrase in turn) · sub 1 add e5 d5 · sub 1 b · sub 1 rep b 3 · sub 1 keep');
      push('out', 'LIFE: sub 0-15 c4-c6 life conway glider  (cells that live by a rule: a new picture each time round) · sub 1 life rule 30 every 2 · sub 1 life seed 7 most 2 end new · sub 1 keep 3  (its third picture, as notes) · sub 1 type notes');
      push('out', 'NOTES THAT DECIDE: sub 1 play c4 > e4  (e4 plays when c4 does) · sub 1 stop c4 > e4 · sub 1 play !c4 > e4  (when it does not) · sub 1 random c4 e4 g4  (one of them) · sub 1 turn c4 e4 g4  (one after another) · sub 1 shuffle c4 e4 g4 x2 · sub 1 free e4');
      push('out', 'DRUMS: drums kick x... snare ....x... hat x.x.  (X hits harder; the pads: kick snare clap hat open tom rim bell)');
      push('out', 'MANGLES: mangle · mangle acid seed 7 density 80 · mangle 1 density 40 · mangle 1 off · mangle 1 del');
      push('out', 'CHORDS: chord C Am F G  (sets active scene progression)');
      return;
    }
    if (topic === 'mix') {
      push('out', 'MIX: ls [tracks|scenes|presets] · in <track> [s <n>] [m <a-b>] · mute [t] · solo [t] · vol [t] <0..100> · pan [t] <-50..50>');
      push('out', 'TRACKS: track add mono bass · track rename acid · track remove · mono · poly');
      push('out', 'SECTIONS: section · section add 8 · section copy · section repeat · section move 3 · section remove');
      push('out', 'SOUND: preset <query> (loads a sound by its name) | kind <neuron|cube|sample|audio|studio|voice>');
      return;
    }
    if (topic === 'spl') {
      push('out', 'SPL: let x = 60 · for i in 0..4 ... end · for x in xs ... end · def f(a) ... end · map · filter · say');
push('out', 'COMMANDS: song.bpm value=128 · song.key value="D" · phrase.put text="c4 e g" bar=1 · go.mix  (help <command> tells its arguments; help <family>, as in help track, lists them; help menu, or help Track > Sound, shows them by place: ' + [...new Set(graphSpecs().map(r => r.cat.toLowerCase()))].join(' ') + ')');
      return;
    }
    const N = root.S88Menu, here = N && (topic === 'menu' ? '' : /[>]/.test(topic) || !graphSpecs().some(r => r.cat.toLowerCase() === topic || r.cmd.toLowerCase() === topic) ? N.find(topic) : null);
    if (topic && here != null) { // (a place in the menu tree: what is under it, and what is there, as it stands)
      const c = N.at(topic); if (c) { push('out', c.path + (c.text ? ' · ' + c.text : '')); push('out', '  ' + [c.about, argWords({ ...c, choices: c.choices, type: '' }), c.command, c.enabled ? '' : 'Not now: ' + c.why].filter(Boolean).join(' · ')); return; }
      const rows = N.list(topic === 'menu' ? '' : topic), places = rows.filter(x => x.kind === 'menu'), own = rows.filter(x => x.kind !== 'menu');
      push('out', (here || 'MENU') + (places.length ? ': ' + places.map(x => x.name).join(' · ') : ''));
      own.slice(0, 40).forEach(x => { const v = N.at(x.path); push('out', '  ' + x.name + (v && v.text ? ' · ' + v.text : '') + (v && v.command ? ' · ' + v.command : '')); }); if (own.length > 40) push('out', 'And ' + (own.length - 40) + ' more.');
      return;
    }
    if (topic && root.S88C && graphSpecs().length) { // (a command, a family of them, or a word to look for: from the graph)
      const C = root.S88C, rows = graphSpecs(), one = rows.find(r => r.cmd.toLowerCase() === topic);
      if (one) {
        const x = C.info(one.cmd); push('out', one.cmd + ' · ' + x.label + ' · ' + x.tip); if (x.menu) push('out', '  In the menu: ' + x.menu);
        for (const a of x.args) push('out', '  ' + a.word + (a.optional ? ' (may be left out)' : '') + ': ' + [argWords(a), a.tip, a.now != null ? 'now ' + a.now : ''].filter(Boolean).join(' · '));
        if (x.enabled === false && !x.example && x.why) push('out', '  Not now: ' + x.why);
        return;
      }
      const hits = rows.filter(r => r.cat.toLowerCase() === topic), list = hits.length ? hits : rows.filter(r => (r.cmd + ' ' + r.label + ' ' + r.desc).toLowerCase().includes(topic));
      if (list.length) { list.slice(0, 24).forEach(r => push('out', r.syntax + ' · ' + r.desc)); if (list.length > 24) push('out', 'And ' + (list.length - 24) + ' more: help with a longer word.'); return; }
      push('err', 'Nothing about "' + topic + '". Try help, or help <command>.'); return;
    }
    push('out', 'Stellate CONSOLE · ' + prompt());
    push('out', 'Start: intel (full song readout) · genres [q] · labs [ir] · lab <LAB> [ir=] [mix=] [main] · explain <line>');
    push('out', 'Scope: in d s 1 · in b m 1-4 · in b s 4 m 1-4 · out [all] · where · ls · undo · redo');
    push('out', 'Compose: = c4 e g c5 | b4 g f d · append · show · rows · hear · abc · up/down/oct/inv/rev/harm · unit · gate · cloud · drums · mangle · chord');
    push('out', 'Session: play · stop · bpm <n> · key <C..B> [scale] · tuning <...> · mute/solo/vol/pan · preset <q> · view <room>');
    push('out', 'Help topics: help genres · labs · mixing · microtonal · notation · canvas · room · voice · transforms · shortcuts · compose · mix · spl · docs');
    push('out', 'Keys: Enter run · Shift+Enter newline · Tab complete · Up/Down history · Escape clear. Type 1-5 to follow numbered links.');
    setLinks([['ALL LABS', 'labs'], ['SONG INTEL', 'intel'], ['GENRES', 'genres'], ['DOCS', 'docs']], push);
  }

  function levenshtein(a, b) {
    const s = String(a || '').toLowerCase();
    const t = String(b || '').toLowerCase();
    const m = s.length, n = t.length;
    if (!m) return n;
    if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) {
        cur[j] = s[i - 1] === t[j - 1] ? prev[j - 1] : Math.min(prev[j - 1], prev[j], cur[j - 1]) + 1;
      }
      prev = cur;
    }
    return prev[n];
  }

  function nearestCmd(word, aliases) {
    const q = String(word || '').toLowerCase();
    if (!q || q.length < 2 || !/^[a-z]+$/.test(q)) return '';
    const cands = CMD_SPECS.map(s => s.cmd).concat(Object.keys(aliases || {}));
    let best = '', bestD = 3;
    for (const c of cands) {
      if (c === q || c.includes('.')) continue;
      const d = levenshtein(q, c);
      if (d < bestD) { bestD = d; best = c; }
    }
    return best;
  }

  /** What was typed, a line at a time. Lines of SPL that follow each other are one program, a block goes down to its end, and any
   * other line is a command of its own: none is taken for the words of the line before it.
   * @param {string} raw @param {Record<string, string>} aliases @returns {{ text: string, at: number, spl: boolean }[]} */
  function typedLines(raw, aliases) {
    if (!raw.includes('\n') || /^abc\b/i.test(raw)) return [{ text: raw, at: 0, spl: false }];
    /** @type {{ text: string, at: number, spl: boolean }[]} */
    const out = [];
    let depth = 0, open = 0;
    raw.split(/\r?\n/).forEach((row, at) => {
      const line = row.trim(), last = out.at(-1), bare = line.replace(/"(?:\\.|[^"\\])*"/g, '""').replace(/#.*$/, '').trim();
      const inside = depth > 0 || open > 0, first = (line.split(/\s+/)[0] || '').toLowerCase();
      if (!inside && !bare) return; // (an empty line, or a remark)
      const own = first.startsWith('=') || Object.hasOwn(aliases, first) || CMD_SPECS.some(c => c.cat !== 'SPL' && c.cmd === first) && !/^\w+\s*=(?!=)/.test(bare);
      const spl = inside || !own && /^(?:(?:let|def|if|for|while|repeat|use|say|test|expect|fail|oversample|end|return)\b|\w+\.\w+(?:\s|$)|\w+\s*=(?!=)|\w+\()/.test(bare);
      if (spl) {
        if (/^(?:(?:def|if|for|while|repeat|oversample)\b|test\s+")/.test(bare) && !/\bend$/.test(bare)) ++depth;
        else if (/^end\b/.test(bare)) depth = Math.max(0, depth - 1);
        for (const ch of bare) open = Math.max(0, open + ('([{'.includes(ch) ? 1 : ')]}'.includes(ch) ? -1 : 0));
      }
      if (spl && last?.spl) last.text += '\n'.repeat(at - last.at - (last.text.split('\n').length - 1)) + row;
      else out.push({ text: spl ? row : line, at, spl });
    });
    return out;
  }

  /** @param {string} raw */
  function splitChainedCommands(raw) {
    const s = String(raw || '').trim();
    if (!s.includes(';') || s.startsWith('=')) return [s];
    const firstWord = s.split(/\s+/)[0].toLowerCase();
    if (firstWord === 'def' || firstWord === 'for' || firstWord === 'repeat' || firstWord === 'while' || firstWord === 'if') return [s];
    const out = [];
    let cur = '', q = '', depth = 0;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (q) {
        cur += ch;
        if (ch === '\\' && i + 1 < s.length) { cur += s[++i]; continue; }
        if (ch === q) q = '';
        continue;
      }
      if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; }
      if (ch === '(' || ch === '[' || ch === '{') { depth++; cur += ch; continue; }
      if (ch === ')' || ch === ']' || ch === '}') { depth = Math.max(0, depth - 1); cur += ch; continue; }
      if (ch === ';' && depth === 0) {
        const piece = cur.trim();
        if (piece) out.push(piece);
        cur = '';
        continue;
      }
      cur += ch;
    }
    const tail = cur.trim();
    if (tail) out.push(tail);
    return out.length ? out : [s];
  }

  function euclidSteps(hits, steps) {
    const n = clamp(Math.round(steps), 1, 64);
    const k = clamp(Math.round(hits), 0, n);
    if (k === 0) return [];
    const out = [];
    for (let i = 0; i < n; i++) {
      if (Math.floor((i * k) / n) !== Math.floor(((i - 1) * k) / n) || i === 0) {
        if (out.length < k) out.push(i);
      }
    }
    return out;
  }

  /** `clip 2 pitch -5` and the like, on the track in front, as the graph's clip commands: what to say; it throws the reason */
  async function clipWords(w) {
    const C = root.S88C, K = root.S88Clips, TK = root.S88Takes, a = String(w[0] || 'open').toLowerCase(), r2 = v => Math.round(v * 100) / 100;
    if (a === 'open') { if (w[1]) host.setActiveTrack(Number(w[1]) - 1); if (host.go) host.go('room:recording'); return 'The recordings.'; }
    const t = host.activeTrack(), clips = () => (song().tracks[t] || {}).clips || [], l = clips(); if (!l.length) throw new Error('This track has no recordings.');
    if (a === 'list') return l.map((c, i) => (i + 1) + ' ' + (c.name || ((TK && TK.info(c.media)) || {}).name || 'clip') + ', bar ' + r2(c.at / 16 + 1)).join(' · ');
    const usage = CMD_SPECS.find(q => q.cmd === 'clip').syntax, k = Number(a) - 1, c = l[k], v = String(w[1] || '').toLowerCase(), to = String(w[2] || ''), x = Number(w[2]); if (!c) throw new Error('Usage: ' + usage); if (c.comp) throw new Error('Clip ' + a + ' is made of takes.');
    const need = (lo, hi) => { if (!to || !Number.isFinite(x) || x < lo || x > hi) throw new Error(v + ' wants a number from ' + lo + ' to ' + hi + '.'); return x; };
    const run = (id, args) => { const n = root.S88Doc.errors.length; if (C.exec(id, { k, ...args }, { at: { track: t } }) === false) throw new Error(root.S88Doc.errors.length > n ? root.S88Doc.errors[root.S88Doc.errors.length - 1] : C.whyNot(id, { k, ...args }) || 'That can’t be done here.'); };
    /** what the recording says of itself: its attacks inside this clip, and its tempo */
    const heard = async () => { const q = await TK.heard(c.media), at = clips().indexOf(c); if (at !== k) throw new Error('The clip changed. Try again.'); const G = K.geo(c, { rate: id => TK.info(id).rate, len: id => TK.info(id).frames }, K.clock(song(), root.S88.tempoMap ? root.S88.tempoMap(song()) : null)); return { ...q, hits: TK.inside(G, q.hits) }; };
    if (v === 'gain') run('clip.set', { set: { gain: need(-60, 24) } }); else if (v === 'pitch') run('clip.set', { set: { pitch: need(-48, 48) } }); else if (v === 'loops') run('clip.set', { set: { loops: Math.round(need(1, 64)) } });
    else if (v === 'rev') run('clip.reverse'); else if (v === 'mute') run('clip.mute'); else if (v === 'delete') run('clip.remove');
    else if (v === 'mode') { const m = to.toUpperCase(); if (!['BEATS', 'TONES', 'TEXTURE', 'FULL', 'REPITCH'].includes(m)) throw new Error('The modes are beats, tones, texture, full and repitch.'); run('clip.set', { set: { mode: m } }); }
    else if (v === 'move') run('clip.move', { at: (need(1, 9999) - 1) * 16 }); else if (v === 'split') run('clip.split', { at: (need(1, 9999) - 1) * 16 });
    else if (v === 'tempo' && to === 'find') { const q = await heard(); if (!q.tempo) throw new Error('It has no steady tempo.'); run('clip.fit', { bpm: q.tempo.bpm, down: q.tempo.down, hits: q.hits }); return 'Clip ' + a + ': ' + q.tempo.bpm.toFixed(1) + ' BPM' + (q.tempo.sure < 0.4 ? ', not sure' : '') + '.'; }
    else if (v === 'tempo') run('clip.fit', { bpm: need(M().BPM_MIN, M().BPM_MAX) }); else if (v === 'straighten') run('clip.straighten', { hits: (await heard()).hits }); else throw new Error('Usage: ' + usage);
    return 'Clip ' + a + ': ' + v + (to ? ' ' + to : '') + '.';
  }
  /** @param {string} line @param {Push} push @param {Record<string, string>} allAliases */
  async function runSingle(line, push, allAliases) {
    if (!line) return { prefill: null, adjust: null };

    // History expansion !N
    if (/^!\d+$/.test(line)) {
      const idx = Number(line.slice(1)) - 1;
      if (hist[idx] && hist[idx] !== line) { line = hist[idx]; push('out', '→ ' + line); }
      else { push('err', 'No history item ' + line); return { prefill: null, adjust: null }; }
    }
    // Numbered suggestion link 1..9
    if (/^[1-9]$/.test(line)) {
      const lk = links[Number(line) - 1];
      if (lk) { line = lk.line; push('out', '→ ' + line); }
      else { push('err', 'No suggestion [' + line + ']'); return { prefill: null, adjust: null }; }
    }

    // Alias expansion (first token, case-insensitive)
    const firstTok = line.split(/\s+/)[0];
    const aliasVal = allAliases[firstTok.toLowerCase()];
    if (aliasVal && !line.startsWith('=')) {
      const rest = line.slice(firstTok.length);
      line = aliasVal + rest;
    }

    const parts = line.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const restStr = line.slice(parts[0].length).trim();
    const args = parts.slice(1);

    try {
      if (cmd === 'clear') { host.clearLog(); return { prefill: null, adjust: null }; }
      if (cmd === 'help' || cmd === '?') { help(args.join(' ').toLowerCase().trim(), push); return { prefill: null, adjust: null }; }
      if (cmd === 'docs') { help(args.join(' ').toLowerCase().trim() || 'docs', push); return { prefill: null, adjust: null }; }
      if (cmd === 'genres') {
        if (!host.genres) push('err', 'Genres are not loaded.'); else await host.genres('list ' + restStr, push, setLinks);
        return { prefill: null, adjust: null };
      }
      if (cmd === 'intel') {
        const s = song();
        const gi = root.S88App && root.S88App.genreIntel;
        if (gi && gi.summarize) { gi.summarize(s).forEach(l => push('out', l)); }
        else { push('out', (s.name || 'SONG') + ' · ' + (s.bpm || 120) + ' BPM · ' + KEY_NAMES[s.key || 0] + ' ' + (s.scale || 'MAJOR')); }
        push('out', 'Tip: type "labs", "genres", "tuning list", or "help docs".');
        setLinks([['LABS', 'labs'], ['IRS', 'labs ir'], ['GENRES', 'genres']], push);
        return { prefill: null, adjust: null };
      }
      if (cmd === 'labs') {
        const I = root.S88GenreIntel || (typeof require === 'function' ? require('./genre-intel.js') : null);
        const gi = root.S88App && root.S88App.genreIntel;
        const sub = (args[0] || '').toLowerCase();
        if (sub === 'ir' || sub === 'irs' || sub === 'impulse') {
          if (!I) { push('err', 'IR catalog unavailable.'); return { prefill: null, adjust: null }; }
          push('out', '25 built-in VERBLAB convolution IRs (use: lab verblab ir=<slug> [mix=0..100] [main]):');
          const keys = Object.keys(I.VERBLAB_IRS);
          for (let i = 0; i < keys.length; i += 5) {
            push('out', '  ' + keys.slice(i, i + 5).join(', '));
          }
          push('out', 'Docs: #manual.effects-rack');
          setLinks([['CONCERT HALL', 'lab verblab ir=concert-hall mix=30'], ['JAZZ CLUB', 'lab verblab ir=jazz-club mix=28'], ['SPRING TANK', 'lab verblab ir=spring-tank mix=35'], ['REVERSE BLOOM', 'lab verblab ir=reverse-bloom mix=40']], push);
          return { prefill: null, adjust: null };
        }
        const labs = (gi && gi.LABS) || [];
        if (sub) {
          const hit = labs.find(l => l.id.toLowerCase() === sub || l.id.toLowerCase().includes(sub));
          if (!hit) { push('err', 'No lab called "' + args[0] + '". Type "labs" to list all 10 Effect Labs, Voice Lab, and Canvas.'); return { prefill: null, adjust: null }; }
          push('out', hit.id + ': ' + hit.about);
          push('out', '  Controls: ' + hit.controls);
          push('out', '  Help: ' + hit.help + (hit.room ? ' · Open: lab ' + hit.id.toLowerCase() : ' · Add: lab ' + hit.id.toLowerCase() + ' mix=35'));
          setLinks([[hit.room ? 'OPEN ' + hit.id : 'ADD ' + hit.id, 'lab ' + hit.id.toLowerCase()]], push);
          return { prefill: null, adjust: null };
        }
        push('out', 'Stellate Labs (10 Effect Labs + Voice Lab + Handwriting Canvas):');
        labs.forEach(l => push('out', '  ' + l.id + ' — ' + l.about + ' [' + l.controls + ']'));
        push('out', 'Try: labs ir · lab verblab ir=concert-hall mix=30 · lab delaylab main · lab voice · lab canvas');
        push('out', 'Docs: #manual.effects-rack · #manual.voices · #manual.studios');
        setLinks([['25 IRS', 'labs ir'], ['VOICE LAB', 'lab voice'], ['CANVAS', 'lab canvas'], ['ADD VERBLAB', 'lab verblab ir=jazz-club mix=30']], push);
        return { prefill: null, adjust: null };
      }
      if (cmd === 'lab') return labCmd(args, line, push);
      if (cmd === 'genre') { // (genre-book.js)
        if (!host.genres) push('err', 'Genres are not loaded.'); else await host.genres(restStr, push, setLinks);
        return { prefill: null, adjust: null };
      }
      if (cmd === 'history') {
        hist.slice(-15).forEach((h, i) => push('out', (Math.max(0, hist.length - 15) + i + 1) + ': ' + h));
        return { prefill: null, adjust: null };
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
        return { prefill: null, adjust: null };
      }
      if (cmd === 'where') {
        const w = where();
        if (!w) { push('out', 'No tracks.'); return { prefill: null, adjust: null }; }
        push('out', prompt() + ' · ' + (w.s.bpm || 120) + ' BPM · ' + KEY_NAMES[w.s.key || 0] + ' ' + (w.s.scale || 'MAJOR') + ' · ' + (w.pat ? (w.pat.notes || []).length + ' notes' : 'no pattern'));
        return { prefill: null, adjust: { kind: 'track', track: w.ti } };
      }
      if (cmd === 'in') {
        if (!args.length) {
          push('err', 'Usage: in <track> [s <n>] [m <from-to>]  (e.g. in d s 1 · in b m 1-4 · in b s 4 m 1-4)');
          return { prefill: null, adjust: null };
        }
        const s = song();
        const parsed = parseInArgs(args);
        if (parsed.root) {
          ctxPath = [];
          push('out', 'Returned to song root: ' + prompt());
          return { prefill: null, adjust: { kind: 'track', track: trackIdx() } };
        }
        let ti = null;
        if (parsed.trackTokens.length) {
          const tq = parsed.trackTokens.join(' ');
          ti = findTrack(tq);
          if (ti < 0) {
            const avail = (s && s.tracks || []).map((t, i) => (i + 1) + ' ' + t.name).join(', ');
            push('err', 'No track matching: ' + tq + (avail ? '. Available: ' + avail : ''));
            return { prefill: null, adjust: null };
          }
        }
        if (parsed.sec != null) {
          const secs = (s && s.sections) || [];
          if (parsed.sec < 0 || parsed.sec >= secs.length) {
            push('err', 'No section ' + (parsed.sec + 1) + ' (song has ' + secs.length + ' section' + (secs.length === 1 ? '' : 's') + ').');
            return { prefill: null, adjust: null };
          }
        }
        let patIdxVal = null;
        if (parsed.patTok != null) {
          const targetTi = ti != null ? ti : trackIdx();
          const tr = s && s.tracks && s.tracks[targetTi];
          const p = /^\d+$/.test(parsed.patTok)
            ? Number(parsed.patTok)
            : (tr && tr.patterns ? tr.patterns.findIndex(x => String(x.name || '').toLowerCase() === String(parsed.patTok).toLowerCase()) : -1);
          if (!tr || !tr.patterns || !tr.patterns[p]) {
            push('err', 'No pattern ' + parsed.patTok);
            return { prefill: null, adjust: null };
          }
          patIdxVal = p;
        }
        if (ti == null && parsed.sec == null && parsed.measures == null && patIdxVal == null) {
          push('err', 'Usage: in <track> [s <n>] [m <from-to>]  (e.g. in d s 1 · in b m 1-4 · in b s 4 m 1-4)');
          return { prefill: null, adjust: null };
        }
        // Build canonical hierarchy: track -> section -> pattern -> measures
        const prevTrack = entryOf('track');
        const prevSec = entryOf('section');
        const prevPat = entryOf('pattern');
        const nextPath = [];
        if (ti != null) {
          nextPath.push({ kind: 'track', i: ti });
          if (parsed.sec != null) nextPath.push({ kind: 'section', i: parsed.sec });
          if (patIdxVal != null) nextPath.push({ kind: 'pattern', i: patIdxVal });
          if (parsed.measures != null) nextPath.push({ kind: 'measures', from: parsed.measures.from, to: parsed.measures.to });
        } else {
          if (prevTrack) nextPath.push(prevTrack);
          if (parsed.sec != null) nextPath.push({ kind: 'section', i: parsed.sec });
          else if (prevSec) nextPath.push(prevSec);
          if (patIdxVal != null) nextPath.push({ kind: 'pattern', i: patIdxVal });
          else if (prevPat && parsed.sec == null) nextPath.push(prevPat);
          if (parsed.measures != null) nextPath.push({ kind: 'measures', from: parsed.measures.from, to: parsed.measures.to });
        }
        ctxPath = nextPath;
        const trEnt = entryOf('track');
        const secEnt = entryOf('section');
        const patEnt = entryOf('pattern');
        if (trEnt) host.setActiveTrack(trEnt.i);
        if (secEnt) {
          host.setSelectedSec(secEnt.i);
          if (host.setActivePat && ED() && typeof ED().sceneOf === 'function') {
            const curTi = trEnt ? trEnt.i : trackIdx();
            const sc = ED().sceneOf(s, secEnt.i);
            if (sc && Array.isArray(sc.pats) && sc.pats[curTi] >= 0) host.setActivePat(sc.pats[curTi]);
          }
        }
        if (patEnt && host.setActivePat) host.setActivePat(patEnt.i);
        const desc = ctxPath.map(e => describeCtxEntry(e)).join(' · ');
        push('out', 'Entered ' + desc + '.');
        return {
          prefill: null,
          adjust: parsed.measures != null || patIdxVal != null
            ? { kind: 'phrase', track: trackIdx() }
            : (ti != null ? { kind: 'track', track: ti } : { kind: 'tempo' }),
        };
      }
      if (cmd === 'out') {
        if (args[0] && /^(?:all|top|root|\/)$/i.test(args[0])) {
          ctxPath = [];
          push('out', 'Exited to root: ' + prompt());
          return { prefill: null, adjust: { kind: 'track', track: trackIdx() } };
        }
        if (!ctxPath.length) {
          push('out', 'Already at song root (' + prompt() + ').');
          return { prefill: null, adjust: { kind: 'track', track: trackIdx() } };
        }
        const popped = ctxPath.pop();
        const remSec = entryOf('section');
        const remTr = entryOf('track');
        if (remSec) host.setSelectedSec(remSec.i);
        if (remTr) host.setActiveTrack(remTr.i);
        push('out', 'Left ' + describeCtxEntry(popped) + '. Now at ' + prompt());
        return { prefill: null, adjust: { kind: 'track', track: trackIdx() } };
      }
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
        return { prefill: null, adjust: null };
      }
      if (cmd === 'play') { if (!host.isPlaying()) host.togglePlay(); push('out', 'Playing.'); return { prefill: null, adjust: { kind: 'tempo' } }; }
      if (cmd === 'stop') { if (host.isPlaying()) host.togglePlay(); push('out', 'Stopped.'); return { prefill: null, adjust: { kind: 'tempo' } }; }
      if (cmd === 'undo') {
        const undone = host.undo();
        push('out', undone ? ('Undid: ' + undone) : 'Nothing to undo.');
        return { prefill: null, adjust: null };
      }
      if (cmd === 'redo') {
        const redone = host.redo();
        push('out', redone ? ('Redid: ' + redone) : 'Nothing to redo.');
        return { prefill: null, adjust: null };
      }
      if (cmd === 'stats') {
        const st = (root.S88SplBridge && root.S88SplBridge.stats) ? root.S88SplBridge.stats() : {};
        push('out', 'SPL runs=' + (st.runs ?? 0) + ' · lastSteps=' + (st.lastSteps ?? '?') + ' · libs=' + ((st.loadedLibs || []).length));
        return { prefill: null, adjust: null };
      }
      if (cmd === 'bpm') {
        const b = M().bpmIn(Number(args[0]));
        if (!Number.isFinite(Number(args[0])) || !Number.isFinite(b)) { push('err', 'Usage: bpm <1..1000>'); return { prefill: null, adjust: { kind: 'tempo' } }; }
        host.dispatch([O().set(['bpm'], b)], 'REPL BPM ' + b);
        push('out', 'Tempo set to ' + b + ' BPM.');
        return { prefill: null, adjust: { kind: 'tempo' } };
      }
      if (cmd === 'tempo') {
        const s = song(), v = Number(args[1]), to = String(args[2] || 'line').toUpperCase(), bar = Number(args[0]) - 1, word = String(args[0] || '').toLowerCase();
        const pts = (s.tempo || []).map(p => Object.assign({}, p));
        if (word === 'off') host.dispatch([O().set(['tempo'], []), O().set(['swell'], 0)], 'REPL TEMPO OFF');
        else if (word === 'swell' && args[1] != null && Number.isFinite(v)) host.dispatch([O().set(['swell'], clamp(Math.round(v), -50, 50))], 'REPL SWELL');
        else if (bar >= 0 && args[1] != null && Number.isFinite(v) && ['LINE', 'HOLD', 'LATE', 'EARLY'].includes(to)) {
          if (!pts.length && bar > 0) pts.push({ bar: 0, bpm: s.bpm, to: 'LINE' });
          const at = Math.round(bar * 16) / 16;
          host.dispatch([O().set(['tempo'], pts.filter(p => p.bar !== at).concat([{ bar: at, bpm: M().bpmIn(v), to }]).sort((a, b) => a.bar - b.bar))], 'REPL TEMPO');
        } else if (args.length) { push('err', 'Usage: tempo <bar> <bpm> [line|hold|late|early] | tempo swell <-50..50> | tempo off'); return { prefill: null, adjust: { kind: 'tempo' } }; }
        const n = song();
        push('out', ((n.tempo || []).map(p => 'bar ' + (p.bar + 1) + ' ' + p.bpm + ' ' + (p.to || 'HOLD')).join(' · ') || 'One tempo, ' + n.bpm + ' BPM') + (n.swell ? ' · swell ' + n.swell : ''));
        return { prefill: null, adjust: { kind: 'tempo' } };
      }
      if (cmd === 'clip' || cmd === 'clips') {
        try { push('out', await clipWords(args)); } catch (e) { push('err', e.message); }
        return { prefill: null };
      }
      if (cmd === 'export') {
        const X = host.exportPage;
        if (!X) { push('err', 'Export is not loaded.'); return { prefill: null }; }
        if (args[0] === 'stop') { root.S88C.exec('song.exportStop'); push('out', 'Stopping.'); return { prefill: null }; }
        const c = X.command(args);
        if (c.error) { push('err', c.error); return { prefill: null }; }
        push('out', 'Exporting. export stop gives up.');
        startExport(c.o, line => push('out', line));
        return { prefill: null };
      }
      if (cmd === 'swing') {
        const sw = clamp(Math.round(Number(args[0])), 50, 75);
        if (!Number.isFinite(sw)) { push('err', 'Usage: swing <50..75>'); return { prefill: null, adjust: { kind: 'tempo' } }; }
        host.dispatch([O().set(['swing'], sw)], 'REPL SWING ' + sw);
        push('out', 'Swing set to ' + sw + '%.');
        return { prefill: null, adjust: { kind: 'tempo' } };
      }
      if (cmd === 'main' || cmd === 'master') {
        const mv = clamp(Math.round(Number(args[0])), 0, 100);
        if (!Number.isFinite(mv)) { push('err', 'Usage: main <0..100>'); return { prefill: null, adjust: { kind: 'master' } }; }
        host.dispatch([O().set(['master'], mv)], 'REPL MAIN ' + mv);
        push('out', 'Main output set to ' + mv + '%.');
        return { prefill: null, adjust: { kind: 'master' } };
      }
      if (cmd === 'bars') {
        const nb = clamp(Math.round(Number(args[0])), 1, 32);
        const s = song();
        const k = secIdx();
        if (!Number.isFinite(nb) || !s || !s.sections || !s.sections[k]) {
          push('err', 'Usage: bars <1..32>');
          return { prefill: null, adjust: { kind: 'tempo' } };
        }
        host.dispatch([O().set(['sections', k, 'bars'], nb)], 'REPL BARS ' + nb);
        push('out', 'Section ' + (k + 1) + ' length set to ' + nb + ' bars.');
        return { prefill: null, adjust: { kind: 'tempo' } };
      }
      if (cmd === 'meter') {
        const s = song();
        const raw = restStr.trim();
        if (!raw || raw === 'show') {
          const cur = (s && s.meter) ? s.meter : { num: 4, den: 4 };
          const barSt = Math.max(1, Math.round(cur.num * (16 / cur.den)));
          push('out', 'Time signature: ' + cur.num + '/' + cur.den + ' (' + barSt + ' steps/bar).');
          return { prefill: null, adjust: { kind: 'tempo' } };
        }
        const m = raw.match(/^(\d+)\s*\/\s*(\d+)$/);
        const allowedDen = [1, 2, 4, 8, 16];
        if (!m || !allowedDen.includes(Number(m[2]))) {
          push('err', 'Usage: meter <1..32>/<1|2|4|8|16> (e.g. meter 7/8, meter 3/4, meter 11/8)');
          return { prefill: null, adjust: { kind: 'tempo' } };
        }
        const num = clamp(Number(m[1]), 1, 32);
        const den = Number(m[2]);
        const barSt = Math.max(1, Math.round(num * (16 / den)));
        host.dispatch([O().set(['meter'], { num, den })], 'REPL METER ' + num + '/' + den);
        push('out', 'Time signature set to ' + num + '/' + den + ' (' + barSt + ' steps/bar).');
        return { prefill: null, adjust: { kind: 'tempo' } };
      }
      if (cmd === 'len') {
        const w = where();
        if (!w || !w.pat) {
          push('err', 'No active pattern.');
          return { prefill: null, adjust: null };
        }
        if (!args.length || args[0] === 'show') {
          push('out', 'Pattern length: ' + Math.max(1, w.pat.len || 16) + ' steps.');
          return { prefill: null, adjust: { kind: 'phrase', track: w.ti } };
        }
        const nLen = Math.round(Number(args[0]));
        if (!Number.isFinite(nLen) || nLen < 1 || nLen > 256) {
          push('err', 'Usage: len <1..256>');
          return { prefill: null, adjust: { kind: 'phrase', track: w.ti } };
        }
        const E = ED();
        const ops = [];
        let d = w.s;
        let targetPi = w.pi;
        let forked = false;
        if (w.sec != null && E && typeof E.sceneOf === 'function' && isPatternSharedOutsideSection(d, w.sec, w.ti, targetPi)) {
          const forkOps = E.copyCell(d, w.sec, w.ti);
          if (forkOps.length) {
            d = O().applyAll(d, forkOps);
            ops.push(...forkOps);
            const scAfter = E.sceneOf(d, w.sec);
            targetPi = scAfter ? scAfter.pats[w.ti] : targetPi;
            forked = true;
          }
        }
        const lenOps = (E && E.setPatternLength)
          ? E.setPatternLength(d, w.ti, targetPi, nLen)
          : [O().set(['tracks', w.ti, 'patterns', targetPi, 'len'], nLen)];
        ops.push(...lenOps);
        host.dispatch(ops, 'REPL LEN ' + nLen);
        if (forked && host.setActivePat) host.setActivePat(targetPi);
        push('out', 'Pattern length set to ' + nLen + ' steps' + (forked ? ' (isolated)' : '') + '.');
        return { prefill: null, adjust: { kind: 'phrase', track: w.ti } };
      }
      if (cmd === 'euclid') {
        const w = where();
        const hits = Number(args[0]);
        const winSpan = (w && w.measures && w.barSteps)
          ? Math.min(64, (w.measures.to - w.measures.from + 1) * w.barSteps)
          : 16;
        const steps = args[1] != null ? Number(args[1]) : winSpan;
        if (!w || !Number.isFinite(hits) || !Number.isFinite(steps)) {
          push('err', 'Usage: euclid <hits> [steps=16] [pitch]');
          return { prefill: null, adjust: null };
        }
        const nSteps = clamp(Math.round(steps), 1, 64);
        const nHits = clamp(Math.round(hits), 0, nSteps);
        const defaultPitch = w.drum ? 36 : (60 + ((w.s.key || 0) % 12));
        const pitch = args[2] != null && Number.isFinite(Number(args[2])) ? clamp(Math.round(Number(args[2])), 0, 127) : defaultPitch;
        const idxList = euclidSteps(nHits, nSteps);
        const notes = idxList.map(st => ({ s: st, n: pitch, l: 1, v: st === 0 ? 114 : 96 }));
        const res = applyScopedEdit(w, ctx => ({
          notes: ctx.isMeasureScoped ? notes.map(x => Object.assign({}, x, { s: x.s + ctx.stepLo })) : notes,
          len: ctx.isMeasureScoped ? ctx.workLen : Math.max(ctx.workLen, nSteps),
          clipLen: ctx.isMeasureScoped,
        }), 'REPL EUCLID ' + nHits + '/' + nSteps);
        if (!res.ok) { push('err', res.error); return { prefill: null, adjust: null }; }
        if (host.hearNotes && notes.length) host.hearNotes(w.ti, notes.slice(0, 8));
        const mask = Array.from({ length: Math.min(nSteps, 32) }, (_, i) => idxList.includes(i) ? 'X' : '.').join('');
        push('out', 'Euclid(' + nHits + ', ' + nSteps + ') on ' + formatScope(w) + (res.forked ? ' (isolated)' : '') + ': ' + mask);
        return { prefill: null, adjust: { kind: 'phrase', track: w.ti } };
      }
      // any scale, by name or by its notes, as ops
      const scaleRead = text => {
        const up = text.trim().toUpperCase();
        if (SCALE_NAMES.includes(up)) return [O().set(['scale'], up)];
        const r = root.S88Scale && root.S88Scale.read(text, song());
        if (!r || r.error) return null;
        const x = { name: r.name, steps: r.steps.map(v => v * 100), period: 1200 }, W = root.S88World;
        return [O().set(['scale'], W.nearest(x, root.S88.SCALES)), ...(r.steps.some(v => v % 1) ? [O().set(['tuning'], W.tuning(x))] : [])];
      };
      if (cmd === 'key') {
        const idx = keyIdx(args[0]);
        if (idx < 0) { push('err', 'Usage: key <C..B> [scale]'); return { prefill: null, adjust: { kind: 'harmony' } }; }
        const ops = [O().set(['key'], idx)];
        const sc = args.slice(1).join(' ').toUpperCase();
        const any = sc && scaleRead(args.slice(1).join(' '));
        if (any) ops.push(...any);
        else if (sc) { push('err', 'No such scale: ' + args.slice(1).join(' ')); return { prefill: null, adjust: { kind: 'harmony' } }; }
        host.dispatch(ops, 'REPL KEY ' + KEY_NAMES[idx]);
        push('out', 'Key set to ' + KEY_NAMES[idx] + (sc ? ' ' + sc : '') + '.');
        return { prefill: null, adjust: { kind: 'harmony' } };
      }
      if (cmd === 'scale') {
        const sc = restStr.toUpperCase();
        const any = scaleRead(restStr);
        if (!any) { push('err', root.S88Scale ? root.S88Scale.read(restStr, song()).error : 'Scales: ' + SCALE_NAMES.join(', ')); return { prefill: null, adjust: { kind: 'harmony' } }; }
        host.dispatch(any, 'REPL SCALE ' + sc);
        push('out', 'Scale set to ' + sc + '.');
        return { prefill: null, adjust: { kind: 'harmony' } };
      }
      if (cmd === 'tuning') {
        const Tu = root.S88TuningLine, now = song().tuning || null, harmony = { prefill: null, adjust: { kind: 'harmony' } };
        const from = sg => { const r = Tu.reference(sg); return Tu.noteName(r.n) + ' = ' + Math.round(r.hz * 100) / 100 + ' Hz'; };
        // (with nothing after it: the tuning as it is, ready to be changed)
        if (!restStr.trim()) { const line = Tu.write(now); push('out', line + '. ' + from(song())); return { prefill: 'tuning ' + line, adjust: harmony.adjust }; }
        if (/^(list|show)$/i.test(restStr.trim())) { push('out', Tu.library().map(t => t.name.toLowerCase()).join(' \u00b7 ')); return harmony; }
        const r = Tu.read(restStr, { key: song().key || 0, now });
        if (r.error) { push('err', r.error); return harmony; }
        host.dispatch([O().set(['tuning'], r.t), ...(r.ref ? [O().set(['ref'], r.ref)] : [])], 'REPL TUNING ' + r.name);
        push('out', Tu.write(r.t).slice(0, 200) + (r.t ? ', ' + r.t.scale.length + (r.t.scale.length === 1 ? ' step. ' : ' steps. ') : '. ') + from(song()));
        return harmony;
      }
      if (cmd === 'track' && /^(?:add|rename|remove)$/i.test(args[0] || '')) { editTrack(args[0].toLowerCase(), args.slice(1), push); return { prefill: null, adjust: { kind: 'track', track: trackIdx() } }; }
      if (cmd === 'kind') { await kindCmd(restStr, push); return { prefill: null, adjust: { kind: 'track', track: trackIdx() } }; }
      if (cmd === 'mono' || cmd === 'poly') { setMode(cmd, push); return { prefill: null, adjust: { kind: 'track', track: trackIdx() } }; }
      if (cmd === 'section') { sectionCmd(args, push); return { prefill: null, adjust: { kind: 'tempo' } }; }
      if (cmd === 'track') {
        const ti = findTrack(restStr);
        if (ti < 0) {
          const avail = (song().tracks || []).map((t, i) => (i + 1) + ' ' + t.name).join(', ');
          push('err', 'No track matching: ' + restStr + (avail ? '. Available: ' + avail : ''));
          return { prefill: null, adjust: null };
        }
        host.setActiveTrack(ti);
        ctxPath = ctxPath.filter(x => x.kind !== 'track' && x.kind !== 'pattern').concat({ kind: 'track', i: ti });
        push('out', 'Active track: ' + (ti + 1) + ' (' + (song().tracks[ti].name || 'Track') + ')');
        return { prefill: null, adjust: { kind: 'track', track: ti } };
      }
      if (cmd === 'mute' || cmd === 'solo') {
        const ti = args[0] ? findTrack(args[0]) : trackIdx();
        const s = song();
        if (ti < 0 || !s.tracks[ti]) { push('err', 'Track not found.'); return { prefill: null, adjust: null }; }
        const nextVal = s.tracks[ti][cmd] ? 0 : 1;
        host.dispatch([O().set(['tracks', ti, cmd], nextVal)], 'REPL ' + cmd.toUpperCase());
        push('out', (s.tracks[ti].name || ('T' + (ti + 1))) + ' ' + cmd + ' ' + (nextVal ? 'ON' : 'OFF') + '.');
        return { prefill: null, adjust: { kind: 'track', track: ti } };
      }
      if (cmd === 'vol') {
        const ti = args.length >= 2 ? findTrack(args[0]) : trackIdx();
        const v = clamp(Math.round(Number(args.length >= 2 ? args[1] : args[0])), 0, 100);
        if (ti < 0 || !Number.isFinite(v)) { push('err', 'Usage: vol [track] <0..100>'); return { prefill: null, adjust: null }; }
        host.dispatch([O().set(['tracks', ti, 'level'], v)], 'REPL VOL');
        push('out', (song().tracks[ti].name || ('T' + (ti + 1))) + ' vol = ' + v);
        return { prefill: null, adjust: { kind: 'track', track: ti } };
      }
      if (cmd === 'pan') {
        const ti = args.length >= 2 ? findTrack(args[0]) : trackIdx();
        const p = clamp(Math.round(Number(args.length >= 2 ? args[1] : args[0])), -50, 50);
        if (ti < 0 || !Number.isFinite(p)) { push('err', 'Usage: pan [track] <-50..50>'); return { prefill: null, adjust: null }; }
        host.dispatch([O().set(['tracks', ti, 'pan'], p)], 'REPL PAN');
        push('out', (song().tracks[ti].name || ('T' + (ti + 1))) + ' pan = ' + p);
        return { prefill: null, adjust: { kind: 'track', track: ti } };
      }
      if (cmd === 'view') {
        const v = (args[0] || '').toLowerCase();
        if (!VIEWS.has(v)) { push('err', 'Views: ' + [...VIEWS].join(', ')); return { prefill: null, adjust: null }; }
        host.setTab(v);
        push('out', 'Switched to ' + v.toUpperCase() + ' room.');
        return { prefill: null, adjust: null };
      }
      if (cmd === 'style') {
        const s = (args[0] || '').toLowerCase();
        if (s === 'notes' || s === 'intervals' || s === 'tracker') { style = s; push('out', 'Style: ' + s.toUpperCase()); }
        else push('out', 'Current style: ' + style.toUpperCase() + ' (use: notes | intervals | tracker)');
        return { prefill: null, adjust: { kind: 'phrase', track: trackIdx() } };
      }
      if (cmd === 'unit') {
        const t = (args[0] || '').toLowerCase(), m = /^1\/(1|2|4|8|16)$/.exec(t);
        if (t && !m && t !== 'off') { push('err', 'Usage: unit 1/1, 1/2, 1/4, 1/8 or 1/16, or unit off'); return { prefill: null, adjust: null }; }
        if (t) unit = m ? 16 / Number(m[1]) : 0;
        push('out', unit ? 'Each note you write is 1/' + 16 / unit + ' long: c2*16 plays 16 of them, @2 makes one twice as long, | goes to the next bar.' + (style === 'tracker' ? ' (The tracker style keeps a step a word.)' : '')
          : 'No unit: a bar is shared evenly by what you write in it. To set one: unit 1/8');
        return { prefill: null, adjust: null };
      }
      if (cmd === 'gate') {
        const g = args.length ? Number(String(args[0]).replace(/%$/, '')) : gate;
        if (!Number.isInteger(g) || g < 5 || g > 100) { push('err', 'Usage: gate 5..100 (100: a note sounds for its whole length)'); return { prefill: null, adjust: null }; }
        gate = g;
        push('out', 'Each note you write sounds for ' + (gate === 100 ? 'its whole length.' : gate + '% of its length. Notes already written stay as they are.'));
        return { prefill: null, adjust: null };
      }
      if (cmd === 'show') {
        const w = where();
        if (!w) { push('err', 'No active track.'); return { prefill: null, adjust: null }; }
        const sc = readScopedNotes(w);
        if (sc.error) { push('err', sc.error); return { prefill: null, adjust: null }; }
        const txt = formatPat(w);
        push('out', formatScope(w) + ' (' + style + '): ' + txt);
        return { prefill: w.drum ? null : ('= ' + txt), adjust: { kind: 'phrase', track: w.ti } };
      }
      if (cmd === 'rows') {
        const w = where();
        if (!w || !PH()) { push('err', 'No active pattern.'); return { prefill: null, adjust: null }; }
        const sc = readScopedNotes(w);
        if (sc.error) { push('err', sc.error); return { prefill: null, adjust: null }; }
        PH().rows(wholeSteps(sc.notes), { key: w.s.key || 0, from: 0, steps: Math.max(16, sc.steps || 16) }).forEach(r => push('out', r));
        return { prefill: null, adjust: { kind: 'phrase', track: w.ti } };
      }
      if (cmd === 'hear') {
        const w = where();
        if (!w) { push('err', 'Nothing to hear.'); return { prefill: null, adjust: null }; }
        const sc = readScopedNotes(w);
        if (sc.error || !(sc.notes || []).length) { push('err', sc.error || 'Nothing to hear.'); return { prefill: null, adjust: null }; }
        if (host.hearNotes) host.hearNotes(w.ti, sc.notes);
        push('out', 'Auditioning ' + formatScope(w) + '.');
        return { prefill: null, adjust: { kind: 'phrase', track: w.ti } };
      }
      if (cmd === 'abc') {
        const w = where();
        if (!w || !ABC()) { push('err', 'ABC engine unavailable.'); return { prefill: null, adjust: null }; }
        if (!restStr) {
          const sc = readScopedNotes(w);
          if (sc.error) { push('err', sc.error); return { prefill: null, adjust: null }; }
          const scopedPat = { name: (sc.pat && sc.pat.name) || 'A', len: sc.steps, notes: sc.notes };
          const out = ABC().patternToAbc(scopedPat, { title: formatScope(w), key: w.s.key || 0, minor: /MIN/i.test(w.s.scale || ''), bpm: w.s.bpm || 120 });
          out.split('\n').forEach(l => push('out', l));
        } else {
          const parsed = ABC().abcToPattern(restStr.includes('K:') ? restStr : ('X:1\nM:4/4\nL:1/16\nK:' + KEY_NAMES[w.s.key || 0] + '\n' + restStr));
          if (!parsed || !parsed.notes || !parsed.notes.length) { push('err', 'Could not parse ABC notes.'); return { prefill: null, adjust: null }; }
          if (!writeNotes(w, parsed.notes, 'REPL ABC IMPORT')) { push('err', 'Could not import ABC into active scope.'); return { prefill: null, adjust: null }; }
          push('out', 'Imported ' + parsed.notes.length + ' notes from ABC into ' + formatScope(w) + '.');
        }
        return { prefill: null, adjust: { kind: 'phrase', track: w.ti } };
      }
      if (line.startsWith('=') || cmd === 'write') {
        const expr = line.startsWith('=') ? line.slice(1).trim() : restStr;
        applyPhrase(expr, false, push);
        return { prefill: null, adjust: { kind: 'phrase', track: trackIdx() } };
      }
      if (cmd === 'append') { applyPhrase(restStr, true, push); return { prefill: null, adjust: { kind: 'phrase', track: trackIdx() } }; }
      if (cmd === 'up' || cmd === 'down' || cmd === 'oct' || cmd === 'step' || cmd === 'rev' || cmd === 'inv' || cmd === 'harm') {
        applyTransform(cmd, args[0], push);
        return { prefill: null, adjust: { kind: 'phrase', track: trackIdx() } };
      }
      if (cmd === 'slide' || cmd === 'accent') { markNotes(cmd, args, push); return { prefill: null, adjust: { kind: 'phrase', track: trackIdx() } }; }
      // (vel = 3 stays SPL's: a name given a value)
      if (['cloud', 'vel', 'pitch', 'hold', 'cascade'].includes(cmd) && !/^=/.test(args[0] || '')) {
        if (!PH()) push('err', 'Phrase tools not loaded.');
        else if (cmd === 'cloud') cloudCmd(args, push); else if (cmd === 'cascade') cascadeCmd(args, push); else rampCmd(cmd, args, push);
        return { prefill: null, adjust: { kind: 'phrase', track: trackIdx() } };
      }
      if (cmd === 'cutoff') { cutoffCmd(args, push); return { prefill: null, adjust: { kind: 'phrase', track: trackIdx() } }; }
      if (cmd === 'drums') { drumsCmd(args, push); return { prefill: null, adjust: { kind: 'phrase', track: trackIdx() } }; }
      if (cmd === 'mangle') { mangleCmd(args, push); return { prefill: null, adjust: { kind: 'phrase', track: trackIdx() } }; }
      if (cmd === 'sub') { subCmd(restStr, push); return { prefill: null, adjust: { kind: 'phrase', track: trackIdx() } }; }
      if (cmd === 'copy') {
        const w = where();
        if (!w) { push('err', 'No pattern.'); return { prefill: null, adjust: null }; }
        const sc = readScopedNotes(w);
        if (sc.error) { push('err', sc.error); return { prefill: null, adjust: null }; }
        clipboard = (sc.notes || []).map(x => Object.assign({}, x));
        push('out', 'Copied ' + clipboard.length + ' notes from ' + formatScope(w) + '.');
        return { prefill: null, adjust: { kind: 'phrase', track: w.ti } };
      }
      if (cmd === 'paste') {
        const w = where();
        if (!w || !clipboard) { push('err', 'Nothing in clipboard.'); return { prefill: null, adjust: null }; }
        if (!writeNotes(w, clipboard, 'REPL PASTE')) { push('err', 'Could not paste into active scope.'); return { prefill: null, adjust: null }; }
        push('out', 'Pasted ' + clipboard.length + ' notes into ' + formatScope(w) + '.');
        return { prefill: null, adjust: { kind: 'phrase', track: w.ti } };
      }
      if (cmd === 'del' || cmd === 'clearpat') {
        const w = where();
        if (!w) { push('err', 'No pattern.'); return { prefill: null, adjust: null }; }
        const res = applyScopedEdit(w, ctx => ({ notes: [], len: ctx.workLen }), 'REPL CLEAR');
        if (!res.ok) { push('err', res.error); return { prefill: null, adjust: null }; }
        push('out', 'Cleared ' + formatScope(w) + (res.forked ? ' (isolated)' : '') + '.');
        return { prefill: null, adjust: { kind: 'phrase', track: w.ti } };
      }
      if (cmd === 'add' && /^\d+$/.test(args[0] || '')) {
        const w = where();
        if (!w) { push('err', 'No active track.'); return { prefill: null, adjust: null }; }
        const midi = clamp(Number(args[0]), 0, 127);
        const res = applyScopedEdit(w, ctx => {
          const span = Math.max(1, ctx.stepHi - ctx.stepLo);
          const next = ctx.inside.slice();
          next.push({ s: ctx.stepLo + (next.length % span), n: midi, l: 2, v: 100 });
          return { notes: next, len: ctx.workLen };
        }, 'REPL ADD ' + midi);
        if (!res.ok) { push('err', res.error); return { prefill: null, adjust: null }; }
        if (host.previewNote) host.previewNote(w.ti, midi, 260);
        push('out', 'Added MIDI ' + midi + ' to ' + formatScope(w) + '.');
        return { prefill: null, adjust: { kind: 'phrase', track: w.ti } };
      }
      if (cmd === 'chord') {
        const s = song(), k = secIdx(), sec = s.sections && s.sections[k], sc = sec && (s.scenes || []).find(x => x.id === sec.scene);
        const pi = (s.progs || []).findIndex(p => sc && p.id === sc.prog), harmony = { prefill: null, adjust: { kind: 'harmony' } };
        if (pi < 0) { push('err', 'Active scene has no chord progression.'); return harmony; }
        const Ch = root.S88Chords, bar = root.S88Piece ? root.S88Piece.metre(s).bar / 4 : 4, was = s.progs[pi].chords;
        // (with nothing after it: the chords as they are, ready to be changed)
        if (!restStr.trim()) { const line = Ch.write(was, s, { bar }); push('out', line || 'No chords yet. Try: chord C Am F G'); return { prefill: 'chord ' + line, adjust: { kind: 'harmony' } }; }
        const parsed = Ch.read(restStr, s, { bar });
        if (parsed.error || !parsed.chords.length) { push('err', parsed.error || 'Try: chord C Am F G'); return harmony; }
        const next = Ch.keep(parsed.chords, was, s);
        host.dispatch([O().set(['progs', pi, 'chords'], next)], 'REPL CHORDS');
        push('out', next.length + (next.length === 1 ? ' chord, ' : ' chords, ') + parsed.bars + (parsed.bars === 1 ? ' bar: ' : ' bars: ') + Ch.write(next, s, { bar }));
        return { prefill: null, adjust: { kind: 'harmony' } };
      }
      if (cmd === 'preset') {
        if (!restStr) { push('err', 'Usage: preset <name>'); return { prefill: null, adjust: null }; }
        const list = getPresetList();
        const q = restStr.toLowerCase();
        const hit = (host.presetNamed && host.presetNamed(restStr)) || list.find(p => String(p.name || '').toLowerCase() === q) || list.find(p => String(p.name || '').toLowerCase().includes(q));
        if (!hit) { push('err', 'No preset matching: ' + restStr); return { prefill: null, adjust: null }; }
        await host.applyPreset(trackIdx(), hit);
        push('out', 'Loaded preset: ' + hit.name + ' → ' + (song().tracks[trackIdx()].name || 'Track'));
        return { prefill: null, adjust: { kind: 'track', track: trackIdx() } };
      }

      // Fallback: evaluate directly as real SPL in persistent session with live host!
      const sess = ensureSpl();
      if (!sess) { push('err', 'SPL runtime not ready.'); return { prefill: null, adjust: null }; }
      // test, or test and a name: the tests written here, or the machine's own (a test itself goes on past its name)
      if (cmd === 'test' && !/^test\s+"[^"]*"\s*\S/.test(line)) {
        const r = await root.S88App.splTestAsk(sess, restStr, l => push('out', l));
        push(r.ok ? 'out' : 'err', r.said);
        return { prefill: null, adjust: null };
      }
      const looksLikeBlock = /^(let|def|if|for|while|repeat|use|say|test|expect)\b/.test(cmd);
      const isBareCall = !looksLikeBlock && !line.includes('\n') && !line.includes('=') && /^[A-Za-z_][A-Za-z0-9_]*\s*\([^;]*\)$/.test(line);
      if (isBareCall) {
        const callRes = await sess.run('say (' + line + ')');
        if (callRes && callRes.ok && callRes.out && callRes.out.length) {
          callRes.out.forEach(o => push('out', o));
          return { prefill: null, adjust: null };
        }
      }
      const res = await sess.run(looksLikeBlock && !line.includes('\n') && /\bend\s*$/.test(line) ? blockLines(line) : line); // (a block typed on one line: def dbl(x) return x * 2 end)
      if (res.ok) {
        if (res.out && res.out.length) res.out.forEach(o => push('out', o));
        else push('out', 'ok (' + res.steps + ' steps)');
        return { prefill: null, adjust: null };
      }
      // Try evaluating as a bare SPL expression (no `say` required)
      const isStmtErr = /What is |There is no .* in SPL/.test(String(res.error || ''));
      if (isStmtErr && !looksLikeBlock && !line.includes('\n')) {
        const exprRes = await sess.run('say (' + line + ')');
        if (exprRes && exprRes.ok && exprRes.out && exprRes.out.length) {
          exprRes.out.forEach(o => push('out', o));
          return { prefill: null, adjust: null };
        }
      }
      const near = looksLikeBlock ? '' : nearestCmd(cmd, allAliases);
      if (near) {
        push('err', 'Unknown command "' + cmd + '". Did you mean "' + near + '"? (type help)');
      } else {
        push('err', 'Line ' + res.line + ': ' + res.error);
      }
      return { prefill: null, adjust: null };
    } catch (e) {
      push('err', String(e && e.message || e));
      return { prefill: null, adjust: null };
    }
  }

  async function run(rawLine, push) {
    const raw = String(rawLine || '').trim();
    if (!raw) return { prefill: null, adjust: null };
    push('in', raw);
    hist.push(raw);
    histIdx = hist.length;
    edited.clear();
    const oneLine = (/** @type {string} */ text) => root.S88ReplLine?.is(text); // (a song in one line: ui/repl-line.js)
    if (oneLine(raw) && oneLine(raw.split('\n', 1)[0] || '')) return root.S88ReplLine.run(raw, push);
    const allAliases = Object.assign({}, defaultAliases, ownAliases);
    const lines = typedLines(raw, allAliases), many = lines.length > 1;
    const cmds = lines.flatMap(l => (l.spl || many && oneLine(l.text) ? [l.text] : splitChainedCommands(l.text)).map(text => ({ ...l, text })));
    const hasUndoRedo = cmds.some(c => /^(?:undo|redo|u|r)$/i.test(c.text.split(/\s+/)[0] || ''));
    const fromHist = (cmds.length > 1 && !hasUndoRedo && host.historyLen) ? host.historyLen() : -1;
    let lastPrefill = null;
    let lastAdjust = null;
    for (const part of cmds) {
      // (of several lines, a fault says which)
      const say = !many ? push : (/** @type {string} */ kind, /** @type {unknown} */ x) => push(kind, kind !== 'err' ? x
        : part.spl ? String(x).replace(/^Line (\d+)/, (_, n) => 'Line ' + (Number(n) + part.at)) : part.text + ': ' + x);
      const r = await (many && !part.spl && oneLine(part.text) ? root.S88ReplLine.run(part.text, say) : runSingle(part.text, say, allAliases));
      if (r && r.prefill) lastPrefill = r.prefill;
      if (r && r.adjust) lastAdjust = r.adjust;
    }
    if (fromHist >= 0 && host.historyLen && host.collapseHistory && host.historyLen() > fromHist + 1) {
      host.collapseHistory(fromHist, 'REPL ' + raw.slice(0, 32));
    }
    return { prefill: lastPrefill, adjust: lastAdjust };
  }

  function scaleNotesInfo(s) {
    const k = s ? (s.key || 0) : 0;
    const scName = String((s && s.scale) || 'MAJOR').toUpperCase();
    const ivs = root.S88?.scaleSteps?.(scName) || SCALE_INTERVALS[scName] || SCALE_INTERVALS.MAJOR;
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
    if (raw.trim() && root.S88ReplLine?.is(raw)) return root.S88ReplLine.suggest(raw);
    const s = song();
    const w = where();
    const si = scaleNotesInfo(s);
    const trName = w && w.tr ? (w.tr.name || ('T' + (w.ti + 1))) : '—';
    const patName = w && w.pat ? (w.pat.name || ('P' + w.pi)) : '—';
    const curBpm = s ? (s.bpm || 120) : 120;
    const scaleLive = si.keyName + ' ' + si.scaleName + ': ' + si.notes.join(' ');
    const allAliases = Object.assign({}, defaultAliases, ownAliases);
    const specMap = Object.create(null);
    for (const sp of graphSpecs()) specMap[sp.cmd] = specMap[sp.cmd.toLowerCase()] = sp;
    for (const sp of CMD_SPECS) specMap[sp.cmd] = sp;

    const cleanTrim = raw.trim();
    if (!cleanTrim) {
      const starters = [
        { label: '= c4 e g c5 | b4 g f d', insert: '= c4 e g c5 | b4 g f d', cat: 'PHRASE', desc: msg('repl-engine-write-a-quick-melody') },
        { label: 'preset ', insert: 'preset ', cat: 'SOUND', desc: msg('repl-engine-load-a-sound-by-its-name') },
        { label: 'bpm ', insert: 'bpm ', cat: 'SESSION', desc: msg('repl-start-tempo',{tempo:curBpm}) },
        { label: 'key ', insert: 'key ', cat: 'SESSION', desc: msg('repl-start-key',{key:si.keyName,scale:si.scaleName}) },
        { label: 'chord ', insert: 'chord ', cat: 'COMPOSE', desc: msg('repl-engine-set-scene-chord-progression') },
        { label: 'in track ', insert: 'in track ', cat: 'SESSION', desc: msg('repl-engine-switch-active-track-context') },
        { label: 'view ', insert: 'view ', cat: 'VIEW', desc: msg('repl-engine-jump-to-score-arrange-sound-mix') },
        { label: 'show', insert: 'show', cat: 'COMPOSE', desc: msg('repl-engine-inspect-active-pattern-notes') },
        { label: 'hear', insert: 'hear', cat: 'COMPOSE', desc: msg('repl-engine-audition-active-pattern') },
        { label: 'help ', insert: 'help ', cat: 'SESSION', desc: msg('repl-engine-browse-compose-mix-or-spl-help') },
      ];
      return {
        help: {
          syntax: 'type command · = notes · Tab to complete',
          cat: 'READY',
          desc: patName && patName !== '—' ? msg('repl-at-pattern',{track:trName,pattern:patName,tempo:curBpm}) : msg('repl-at-track',{track:trName,tempo:curBpm}),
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
          desc: msg('repl-engine-notes-c4-d-eb5-rest-chord'),
          example: pfxSpace + 'c4 e g c5 | b4 g f d',
          live: [unit ? 'unit 1/' + 16 / unit : '', gate < 100 ? 'gate ' + gate : '', scaleLive].filter(Boolean).join(' · '),
        },
        items: templates,
      };
    }

    if (/^\s*genre\s/i.test(raw) && host.genreBook) { // (genre-book.js)
      const sp = specMap.genre;
      return { help: { syntax: sp.syntax, cat: sp.cat, desc: sp.desc, example: sp.example, live: host.genreBook.at || '' }, items: host.genreBook.offerLine(raw.replace(/^\s*genre\s+/i, '')).map(i => ({ ...i, cat: 'GENRE' })) };
    }
    const hasTrailingSpace = /\s$/.test(raw);
    const tokens = cleanTrim.split(/\s+/);
    let rawCmd = tokens[0].toLowerCase();
    // Expand alias for contextual help when typing arguments
    const isFirstTok = tokens.length === 1 && !hasTrailingSpace;
    if (isFirstTok) {
      const q = tokens[0].toLowerCase();
      const cmdEntries = specsAll().map(sp => ({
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
          desc: msg('repl-no-command',{word:tokens[0]}),
          example: 'say 1 + 2',
          live: scaleLive,
        },
        items: hits.length ? hits : nextInSpl(raw),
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
      desc: msg('repl-track-line',{index:t.idx + 1,level:t.vol,mute:t.mute ? 'yes' : 'no',solo:t.solo ? 'yes' : 'no'}),
      match: t.name + ' ' + (t.idx + 1),
    })), q, 12);

    const baseHelp = spec ? {
      syntax: spec.syntax,
      cat: spec.cat,
      desc: spec.desc,
      example: spec.example,
      live: '',
    } : { syntax: rawCmd + ' ...', cat: 'SPL', desc: msg('repl-engine-evaluated-in-persistent-spl-session'), example: 'help spl', live: '' };

    if (spec && spec.cmd.includes('.') && root.S88C && root.S88C.get(spec.cmd)) { // (a command of the graph: its arguments, and what each may be)
      const eq = curArg.indexOf('='), given = new Set(argParts.slice(0, -1).map(a => a.split('=')[0])), head = raw.slice(0, raw.length - curArg.length), args = root.S88C.argsOf(spec.cmd);
      const a = args.find(x => x.word === (eq < 0 ? curArg : curArg.slice(0, eq))) || (args.length === 1 ? args[0] : null);
      baseHelp.live = a ? [a.word + ': ' + argWords(a), a.tip, a.now != null ? 'now ' + a.now : ''].filter(Boolean).join(' · ') : args.map(x => x.word).join(' · ');
      const word = v => typeof v === 'number' || typeof v === 'boolean' ? String(v) : JSON.stringify(String(v));
      if (eq < 0) return { help: baseHelp, items: rankItems(args.filter(x => !given.has(x.word)).map(x => ({ label: x.word + '=', insert: head + x.word + '=', cat: x.optional ? 'MAY' : 'ARG', desc: [argWords(x), x.tip].filter(Boolean).join(' · '), match: x.name })), curArg, 12) };
      const list = a && (a.type === 'bool' ? [true, false] : a.choices) || [];
      return { help: baseHelp, items: rankItems(list.map(c => { const o = c && typeof c === 'object' ? c : { value: c, label: String(c) }; return { label: o.label, insert: head + a.word + '=' + word(typeof o.value === 'number' && a.name === 'value' ? o.label : o.value), cat: 'VALUE', desc: spec.desc, match: o.label }; }), curArg.slice(eq + 1).replace(/^"|"$/g, ''), 12) };
    }
    if (rawCmd === 'preset') {
      const list = getPresetList();
      const q = argRest.trim();
      const hits = rankItems(list.map(p => ({
        label: String(p.name || ''),
        insert: 'preset ' + String(p.name || ''),
        cat: String(p.cat || 'PRESET'),
        desc: p.about || p.note ? String(p.about || p.note).slice(0, 60) : (p.cat ? p.cat + ' preset' : 'Load preset'),
        match: [p.name, p.cat, p.group].filter(Boolean).join(' '),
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
        const hits = rankItems(KEY_NAMES.map(k => ({ label: k, insert: 'key ' + k, cat: 'KEY', desc: msg('repl-set-root',{key:k}), match: k })), curArg, 12);
        baseHelp.live = 'Current: ' + si.keyName + ' ' + si.scaleName + ' · Flats OK (Db Eb Gb Ab Bb)';
        return { help: baseHelp, items: hits };
      }
      const rootTok = tokens[1] ? tokens[1].toUpperCase() : si.keyName;
      const scQuery = tokens.slice(2).join(' ') + (hasTrailingSpace && tokens.length >= 2 ? '' : '');
      const hits = rankItems(SCALE_NAMES.map(sc => ({ label: sc, insert: 'key ' + rootTok + ' ' + sc, cat: 'SCALE', desc: msg('repl-intervals',{steps:SCALE_INTERVALS[sc].join(',')}), match: sc })), hasTrailingSpace ? '' : scQuery, 12);
      baseHelp.live = 'Root: ' + rootTok + ' · Current scale: ' + si.scaleName;
      return { help: baseHelp, items: hits };
    }
    if (rawCmd === 'scale') {
      const q = hasTrailingSpace ? argRest.trim() : argRest;
      const hits = rankItems(SCALE_NAMES.map(sc => ({ label: sc, insert: 'scale ' + sc, cat: 'SCALE', desc: msg('repl-intervals',{steps:SCALE_INTERVALS[sc].join(',')}), match: sc })), q, 12);
      baseHelp.live = 'Current: ' + scaleLive;
      return { help: baseHelp, items: hits };
    }
    if (rawCmd === 'tuning') {
      const list = (host.tunings ? host.tunings() : null)
        || (root.S88D && Array.isArray(root.S88D.TUNINGS) ? root.S88D.TUNINGS : []);
      const q = hasTrailingSpace ? argRest.trim() : argRest;
      const curNm = (s && s.tuning && s.tuning.name) || 'EQUAL';
      const hits = rankItems(list.map(t => ({
        label: t.name,
        insert: 'tuning ' + t.name.toLowerCase(),
        cat: t.group || 'TUNING',
        desc: t.tip || (t.t ? (t.t.scale.length + ' steps') : '12-TET'),
        match: t.name,
      })), q, 14);
      baseHelp.live = 'Current: ' + curNm;
      return { help: baseHelp, items: hits };
    }
    if (rawCmd === 'in') {
      const kind = (tokens[1] || '').toLowerCase();
      if (argParts.length <= 1) {
        const direct = trackList.map(t => ({ label: t.name, insert: 'in ' + t.name.toLowerCase(), cat: 'TRACK', desc: msg('repl-track-number',{index:t.idx + 1}), match: t.name }));
        const kinds = [
          { label: 's <n>', insert: 'in s ', cat: 'CTX', desc: msg('repl-engine-enter-a-song-section-1-n'), match: 'section s' },
          { label: 'm <a-b>', insert: 'in m ', cat: 'CTX', desc: msg('repl-engine-scope-to-measure-range-e-g'), match: 'measures m' },
          { label: 'd s 1', insert: 'in d s 1', cat: 'SCOPE', desc: msg('repl-engine-example-drums-section-1'), match: 'd s 1 drums' },
          { label: 'b m 1-4', insert: 'in b m 1-4', cat: 'SCOPE', desc: msg('repl-engine-example-bass-measures-1-4'), match: 'b m 1-4 bass' },
          { label: 'b s 4 m 1-4', insert: 'in b s 4 m 1-4', cat: 'SCOPE', desc: msg('repl-engine-example-bass-section-4-measures-1'), match: 'b s 4 m 1-4' },
          { label: 'pattern ', insert: 'in pattern ', cat: 'CTX', desc: msg('repl-engine-enter-a-pattern-on-active-track'), match: 'pattern' },
          { label: '/', insert: 'in /', cat: 'CTX', desc: msg('repl-engine-exit-to-song-root'), match: '/ root' },
        ];
        baseHelp.live = 'Now in: ' + (w ? formatScope(w) : trName);
        return { help: baseHelp, items: rankItems(direct.concat(kinds), curArg, 12) };
      }
      if (kind === 'track') {
        baseHelp.live = trackList.length + ' tracks · active: ' + trName;
        return { help: baseHelp, items: trackItems('in track ', curArg) };
      }
      if (kind === 'section' || kind === 'sec' || kind === 's') {
        const secs = (s && s.sections) ? s.sections.map((sc, i) => ({
          label: String(i + 1),
          insert: 'in ' + kind + ' ' + (i + 1),
          cat: 'SEC',
          desc: msg('repl-scene-bars',{name:sc.scene || 'S' + (i + 1),count:sc.bars || 4}),
          match: String(i + 1) + ' ' + String(sc.scene || ''),
        })) : [];
        baseHelp.live = secs.length + ' sections in song';
        return { help: baseHelp, items: rankItems(secs, curArg, 12) };
      }
      if (kind === 'pattern' || kind === 'pat') {
        const pats = (w && w.tr && w.tr.patterns) ? w.tr.patterns.map((p, i) => ({
          label: p.name || ('P' + i),
          insert: 'in ' + kind + ' ' + i,
          cat: 'PAT',
          desc: msg('repl-pattern-notes',{index:i,count:(p.notes || []).length}),
          match: (p.name || '') + ' ' + i,
        })) : [];
        baseHelp.live = trName + ': ' + pats.length + ' patterns';
        return { help: baseHelp, items: rankItems(pats, curArg, 12) };
      }
      const pfx = tokens.slice(0, hasTrailingSpace ? tokens.length : tokens.length - 1).join(' ') + ' ';
      const prevLow = (tokens[hasTrailingSpace ? tokens.length - 1 : tokens.length - 2] || '').toLowerCase();
      if (prevLow === 's' || prevLow === 'sec' || prevLow === 'section') {
        const secs = (s && s.sections) ? s.sections.map((sc, i) => ({
          label: String(i + 1),
          insert: pfx + (i + 1),
          cat: 'SEC',
          desc: msg('repl-scene-bars',{name:sc.scene || 'S' + (i + 1),count:sc.bars || 4}),
          match: String(i + 1),
        })) : [];
        baseHelp.live = secs.length + ' sections · add m <a-b> after section';
        return { help: baseHelp, items: rankItems(secs, curArg, 12) };
      }
      const follow = [
        { label: 's 1', insert: pfx + 's 1', cat: 'SEC', desc: msg('repl-engine-scope-to-section-1'), match: 's section 1' },
        { label: 'm 1-4', insert: pfx + 'm 1-4', cat: 'MEAS', desc: msg('repl-engine-scope-to-measures-1-4'), match: 'm measures 1-4' },
        { label: 'section ', insert: pfx + 'section ', cat: 'SEC', desc: msg('repl-engine-scope-to-a-section'), match: 'section' },
        { label: 'measures ', insert: pfx + 'measures ', cat: 'MEAS', desc: msg('repl-engine-scope-to-a-measure-range'), match: 'measures' },
      ];
      baseHelp.live = 'Compound scope: in <track> [s <n>] [m <a-b>]';
      return { help: baseHelp, items: rankItems(follow, curArg, 10) };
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
        const nums = (isVol ? [['0', 'silent'], ['40', 'soft'], ['65', 'mix'], ['80', 'nominal'], ['100', 'full']] : [['-50', 'hard-left'], ['-25', 'left'], ['0', 'centre'], ['25', 'right'], ['50', 'hard-right']])
          .map(([v, d]) => ({ label: v, insert: rawCmd + ' ' + v, cat: rawCmd.toUpperCase(), desc: msg('repl-amount-on',{amount:d,track:trName}), match: v }));
        return { help: baseHelp, items: rankItems(nums.concat(trackItems(rawCmd + ' ', curArg)), curArg, 12) };
      }
      const target = tokens[1];
      const vals = (isVol ? [['0', 'silent'], ['40', 'soft'], ['65', 'mix'], ['80', 'nominal'], ['100', 'full']] : [['-50', 'hard-left'], ['-25', 'left'], ['0', 'centre'], ['25', 'right'], ['50', 'hard-right']])
        .map(([v, d]) => ({ label: v, insert: rawCmd + ' ' + target + ' ' + v, cat: rawCmd.toUpperCase(), desc: d, match: v }));
      return { help: baseHelp, items: rankItems(vals, curArg, 10) };
    }
    if (rawCmd === 'ls') {
      const opts = [['tracks', 'List all tracks with vol / mute / solo'], ['scenes', 'List song scenes & bar lengths'], ['presets', 'List first 30 available presets']]
        .map(([k, d]) => ({ label: k, insert: 'ls ' + k, cat: 'LIST', desc: d, match: k }));
      baseHelp.live = trackList.length + ' tracks · ' + ((s && s.scenes) ? s.scenes.length : 0) + ' scenes';
      return { help: baseHelp, items: rankItems(opts, curArg, 8) };
    }
    if (rawCmd === 'help' && root.S88Menu) { // (down the menu tree: help Track > Sound > ...)
      const typed = raw.replace(/^\s*\S+\s*/, ''), cut = typed.lastIndexOf('>'), over = cut < 0 ? '' : typed.slice(0, cut), rows = cut < 0 ? null : root.S88Menu.list(over);
      if (rows) return { help: baseHelp, items: rankItems(rows.map(x => ({ label: x.name, insert: 'help ' + over.trim() + ' > ' + x.name, cat: x.kind === 'menu' ? 'MENU' : x.kind.toUpperCase(), desc: x.path, match: x.name })), typed.slice(cut + 1).trim(), 12) };
    }
    if (rawCmd === 'labs' && tokens.length <= 2) {
      const gi = root.S88App && root.S88App.genreIntel;
      const opts = [{ label: 'ir', insert: 'labs ir', cat: 'LABS', desc: 'List all 25 VERBLAB convolution IRs' }, ...((gi && gi.LABS) || []).map(l => ({ label: l.id.toLowerCase(), insert: 'labs ' + l.id.toLowerCase(), cat: 'LABS', desc: l.about }))];
      return { help: baseHelp, items: rankItems(opts, curArg, 14) };
    }
    if (rawCmd === 'lab') {
      const I = root.S88GenreIntel;
      if (tokens.length <= 2 && !/^ir=/i.test(curArg)) {
        const gi = root.S88App && root.S88App.genreIntel;
        const opts = ((gi && gi.LABS) || []).map(l => ({ label: l.id.toLowerCase(), insert: 'lab ' + l.id.toLowerCase() + (l.id === 'VERBLAB' ? ' ir=' : ' '), cat: 'LAB', desc: l.about }));
        return { help: baseHelp, items: rankItems(opts, curArg, 14) };
      }
      if (/^ir=/i.test(curArg) && I) {
        const q = curArg.slice(3).toLowerCase(), head = raw.slice(0, raw.length - q.length);
        const opts = Object.entries(I.VERBLAB_IRS).map(([id, info]) => ({ label: id, insert: head + id, cat: 'IR', desc: info.name }));
        return { help: baseHelp, items: rankItems(opts, q, 14) };
      }
    }
    if (rawCmd === 'help') {
      const opts = [
        ['genres', '540 genres, intelligence, search & editing'],
        ['labs', 'All 10 Effect Labs, 25 convolution IRs, Voice Lab & Canvas'],
        ['mixing', 'Consoles, 3D Space Cube, microphones & era masters'],
        ['microtonal', 'Tunings, maqam profiles & ornaments'],
        ['notation', 'SMuFL fonts, microtonal accidentals & repeats'],
        ['canvas', 'Handwriting Canvas papers & density'],
        ['room', '3D Studio Templates, stages & Space Cube LFOs'],
        ['voice', 'Voice Lab styles, breath, vibrato & registers'],
        ['transforms', '46-tile musical transformation system'],
        ['shortcuts', 'Keyboard shortcuts & screen-reader navigation'],
        ['docs', 'Direct links to every manual chapter'],
        ['menu', 'Everything there is, by its place'],
        ['compose', 'Phrase notation, ABC & transforms'],
        ['mix', 'Tracks, mute/solo/vol/pan & presets'],
        ['spl', 'SPL language & dot-commands'],
      ].map(([k, d]) => ({ label: k, insert: 'help ' + k, cat: 'HELP', desc: d, match: k }));
      return { help: baseHelp, items: rankItems(opts, curArg, 15) };
    }
    if (rawCmd === 'style') {
      const opts = [['notes', 'Absolute note names (c4 e g b)'], ['intervals', 'Scale degrees (0 2 4 7)'], ['tracker', 'Vertical tracker rows']]
        .map(([k, d]) => ({ label: k, insert: 'style ' + k, cat: 'STYLE', desc: d, match: k }));
      baseHelp.live = 'Current: ' + style.toUpperCase();
      return { help: baseHelp, items: rankItems(opts, curArg, 6) };
    }
    if (rawCmd === 'unit' || rawCmd === 'gate') {
      const opts = rawCmd === 'unit' ? [['1/4', 'Quarter notes'], ['1/8', 'Eighth notes'], ['1/16', 'Sixteenth notes'], ['1/2', 'Half notes'], ['1/1', 'Whole bars'], ['off', 'Share the bar evenly']]
        : [['100', 'Full length'], ['75', 'A little apart'], ['50', 'Staccato'], ['25', 'Very short']];
      baseHelp.live = 'Current: ' + (rawCmd === 'gate' ? gate + '%' : unit ? '1/' + 16 / unit : 'off');
      return { help: baseHelp, items: rankItems(opts.map(([v, d]) => ({ label: v, insert: rawCmd + ' ' + v, cat: rawCmd.toUpperCase(), desc: d, match: v })), curArg, 8) };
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
    if (rawCmd === 'slide' || rawCmd === 'accent' || rawCmd === 'cutoff' || rawCmd === 'sub') {
      const pat = w && w.pat, flag = rawCmd === 'slide' ? 'g' : 'a';
      const forms = {
        slide: [['3 7 11', 'Slide into the notes on these steps'], ['all', 'Every note'], ['off', 'None']],
        accent: [['0 4 8 12', 'Accent the beats'], ['0 3 6 10', 'Off the beat'], ['all', 'Every note'], ['off', 'None']],
        cutoff: [['20 110', 'Open across the pattern'], ['110 20', 'Close'], ['20 110 20', 'Open, then close'], ['64', 'Hold'], ['off', 'Remove']],
        sub: [['12-15 = c5 g4 / ~', 'Last beat: as it is, then c5 g4, then silence'], ['1 b', 'Show variant B in the grid'], ['1 add e5 d5', 'One more variant'], ['1 dup', 'Copy the one shown'], ['1 rep b 3', 'B three times before the next'], ['1 del b', 'Delete B'], ['1 keep', 'Back to plain notes'], ['0-15 c4-c6 life conway glider', 'Cells that live by a rule'], ['1 life seed 7', 'LIFE, from another seed'], ['1 type notes', 'Its type: notes, links or life']],
      }[rawCmd];
      baseHelp.live = !pat ? 'No pattern' : rawCmd === 'sub' ? ((pat.subs || []).map(subText).join(' | ') || 'No SUBs yet · ' + pat.len + ' steps')
        : rawCmd === 'cutoff' ? ((pat.lanes || []).some(l => l.dst === 'CUTOFF') ? 'Has a cutoff lane' : 'No cutoff lane yet') + ' · ' + pat.len + ' steps'
          : 'On now: ' + ([...new Set(pat.notes.filter(x => x[flag]).map(x => x.s))].join(' ') || 'none') + ' · notes on ' + [...new Set(pat.notes.map(x => x.s))].slice(0, 24).join(' ');
      return { help: baseHelp, items: rankItems(forms.map(([v, d]) => ({ label: v, insert: rawCmd + ' ' + v, cat: rawCmd.toUpperCase(), desc: d, match: v })), argRest, 8) };
    }
    if (['cloud', 'vel', 'pitch', 'hold', 'cascade'].includes(rawCmd)) {
      const forms = {
        cloud: [['c3-c4 c5-c6 hits 4 12', 'Climbing and thickening'], ['c3-c6 c4-c5 hits 12 3 vel 110 40', 'Closing in, thinning, fading'], ['c2-c4 low hold 1 4', 'Mostly low, notes lengthening'], ['again', 'Another draw']],
        vel: [['40 110', 'Louder'], ['110 40', 'Softer'], ['40 110 40', 'Swell'], ['40 110 slow', 'Most of it late'], ['100', 'All the same']],
        pitch: [['c3 c5', 'Climb'], ['c5 c3 fast', 'Fall, quick at first'], ['c4 c5 g3', 'Up, then down']],
        hold: [['0.5 4', 'Short to long'], ['4 0.5', 'Long to short'], ['1/8', 'All eighths']],
        cascade: [['4 step 2 every 3 fade 20', 'Thirds, climbing away'], ['3 up 12 every 4', 'Octaves'], ['6 step 2 -1 every 3 2 1', 'Zigzag, speeding up'], ['4 step -1 every 2 on 0', 'From the first step only']],
      }[rawCmd];
      baseHelp.live = rawCmd === 'cloud' ? scaleLive + (unit ? ' · unit 1/' + 16 / unit : '') : w && w.pat ? w.pat.notes.length + ' notes · ' + w.pat.len + ' steps' : 'No pattern';
      return { help: baseHelp, items: rankItems(forms.map(([v, d]) => ({ label: v, insert: rawCmd + ' ' + v, cat: rawCmd.toUpperCase(), desc: d, match: v })), argRest, 8) };
    }
    if (rawCmd === 'mangle' && w && w.tr) {
      const def = mangleDef((tokens[1] || '').toUpperCase());
      if (def && argParts.length > 1) {
        baseHelp.live = def.params.map(q => q.id + ' ' + (q.list ? q.list.slice(0, 4).join('/') + (q.list.length > 4 ? '/…' : '') : q.min + '..' + q.max)).join(' · ');
        return { help: baseHelp, items: [] };
      }
      baseHelp.live = ((w.pat && w.pat.mangles) || []).map((m, i) => (i + 1) + ' ' + m.type).join(' · ') || 'None on this pattern yet';
      return { help: baseHelp, items: rankItems(manglesHere(w).map(m => ({ label: m.name.toLowerCase(), insert: 'mangle ' + m.name.toLowerCase(), cat: 'MANGLE', desc: String(m.help || '').toLowerCase(), match: m.name })), curArg, 14) };
    }
    if (rawCmd === 'section' || rawCmd === 'drums') {
      const forms = rawCmd === 'section' ? [['add 8', 'A new section after this one'], ['copy', 'A copy to change'], ['repeat', 'The same scene again'], ['remove', 'Take this one out'], ['move 1', 'Move this one']]
        : [['kick x... snare ....x... hat x.x.', 'House'], ['kick x......x..x..... snare ....x.......x...', 'Broken'], ['clap ....x...', 'One pad; the others stay']];
      baseHelp.live = rawCmd === 'section' ? ((s && s.sections) || []).length + ' sections · in section ' + (secIdx() + 1) : 'Pads: ' + padWords(where()).join(' ');
      return { help: baseHelp, items: rankItems(forms.map(([v, d]) => ({ label: v, insert: rawCmd + ' ' + v, cat: rawCmd.toUpperCase(), desc: d, match: v })), argRest, 8) };
    }
    if (rawCmd === 'abc') {
      baseHelp.live = 'C D E F | G A B c · z rest · 2 double · ^ sharp · _ flat';
      return {
        help: baseHelp,
        items: [
          { label: 'abc', insert: 'abc', cat: 'ABC', desc: msg('repl-engine-export-active-pattern-to-abc-notation'), match: 'abc' },
          { label: 'CDEF | G2E2', insert: 'abc CDEF | G2E2', cat: 'ABC', desc: msg('repl-engine-sample-abc-melody-import'), match: 'cdef' },
          { label: 'CEGc | BGEz', insert: 'abc CEGc | BGEz', cat: 'ABC', desc: msg('repl-engine-sample-arpeggio-with-rest'), match: 'cegc' },
        ],
      };
    }

    return { help: baseHelp, items: spec && spec.cat !== 'SPL' ? [] : nextInSpl(raw) };
  }
  // a line of SPL: what tends to come next in the SPL here (ui/spl-next.js), a name, a number or a text
  /** @param {string} raw */
  function nextInSpl(raw) {
    const N = root.S88SplNext; if (!N) return [];
    return N.next(hist.slice(-40).filter(l => !CMD_SPECS.some(c => c.cat !== 'SPL' && c.cmd === l.trim().split(/\s+/)[0])).concat(raw).join('\n'), { most: 24 }).filter(x => /^[\w"]/.test(x.word)).slice(0, 8).map(x => ({ label: x.word, insert: raw.slice(0, raw.length - x.typed.length) + x.word, cat: 'NEXT', desc: msg('repl-often-here',{share:L10n.number(Math.max(0.01, Math.round(x.sure * 100) / 100), { style: 'percent' })}), match: x.word }));
  }

  /** the lines before, and back to the one that was being written: what is typed over any of them is there again
   * @param {-1 | 1} by @param {string} [now] */
  function recall(by, now) {
    if (now !== undefined) edited.set(histIdx, now);
    histIdx = clamp(histIdx + by, 0, hist.length);
    return edited.get(histIdx) ?? hist[histIdx] ?? '';
  }

  return {
    run,
    prompt,
    where,
    style: () => style,
    links: () => links,
    hist: () => hist,
    histUp: (/** @type {string | undefined} */ now) => recall(-1, now),
    histDown: (/** @type {string | undefined} */ now) => recall(1, now),
    suggest,
    complete: (/** @type {string} */ prefix) => suggest(prefix).items.map(i => i.label),
  };
}

root.S88Repl = { create, CMD_SPECS, specs: specsAll }; // (CMD_SPECS: the REPL's own words; specs(): those and the graph's commands)
})(window);
