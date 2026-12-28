// STELLATE 88 — Real Compositional REPL Engine (window.S88Repl)
// Connects the REPL room and global Quick Command Bar directly to Doc.dispatch,
// S88Ops, S88Edits, S88Phrase, S88Abc, presets, local samples, and S88Spl.session.
(function (root) {
'use strict';
const L10n = root.S88L10n || require('./lib/l10n/index.js'), msg = L10n.t;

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
  ['score', S88L10n.t('ui-repl-engine-notation-piano-roll-editor-tip')],
  ['arrange', S88L10n.t('ui-repl-engine-song-sections-scenes-chord-timeline-tip')],
  ['sound', S88L10n.t('ui-repl-engine-the-sound-of-each-track-tip')],
  ['mix', S88L10n.t('ui-repl-engine-mixer-console-sends-eq-master-tip')],
  ['learn', S88L10n.t('ui-repl-engine-interactive-theory-ear-play-labs-tip')],
  ['repl', S88L10n.t('ui-repl-engine-full-spl-console-system-browser-tip')],
  ['lanes', S88L10n.t('ui-repl-engine-track-lanes-articulation-automation-tip')],
  ['ops', S88L10n.t('ui-repl-engine-operators-modulation-routing-tip')],
];
const CMD_SPECS = [
  { cmd: '=', cat: 'COMPOSE', syntax: '= <notes | [chord] | ~ | |>', get desc() { return msg('repl-cmd-notes'); }, example: '= c4 e g c5 | b4 g f d', takesArgs: true },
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
  { cmd: 'genre', cat: 'COMPOSE', syntax: 'genre <name> | <field> [value] | hear | edit | differs | new <name> | back', get desc() { return msg('repl-cmd-genre'); }, example: 'genre tempo [120, 126]', takesArgs: true },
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
  { cmd: 'repeat', cat: 'SPL', syntax: 'repeat <n> as <i> ... end', get desc() { return msg('repl-cmd-repeat'); }, example: 'repeat 4 as i say i end', takesArgs: true },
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
  graphRows = C.graph({ now: false }).filter(x => h.has(x.id)).map(x => ({ cmd: x.id, cat: x.family.toUpperCase(), syntax: [x.id, ...x.args.map(a => a.optional ? '[' + a.name + ']' : a.name + '=')].join(' '), desc: x.tip || x.label, label: x.label, example: '', takesArgs: x.args.length > 0 }));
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

  const ED = () => root.S88Edits;

  function entryOf(kind) {
    for (let i = ctxPath.length - 1; i >= 0; i--) if (ctxPath[i].kind === kind) return ctxPath[i];
    return null;
  }

  function hasCtx(kind) {
    return !!entryOf(kind);
  }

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
    return (w.tr.name || S88L10n.t('ui-repl-engine-this-track-notice')) + ' rests in section ' + (w.activeSec + 1) + '. To write it a part there: in s ' + (w.activeSec + 1) + (k >= 0 ? '. It plays in section ' + (k + 1) : '');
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
      match: (t, nm) => t.mode === 3 || /drum|kit|perc|beat|808|909/i.test(nm),
    },
    {
      tokens: ['b', 'bs', 'bas', 'bass', 'sub', '808', 'low'],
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
    if (!s || !w.tr) return { error: S88L10n.t('ui-repl-engine-no-active-track-error') };
    const barSteps = w.barSteps || barStepsOf(s);
    const secs = Array.isArray(s.sections) ? s.sections : [];
    // Case 1: Explicit section in ctxPath
    if (w.sec != null && secs[w.sec]) {
      const k = w.sec;
      const sec = secs[k];
      const secBars = Math.max(1, Math.round(sec.bars || 4));
      if (w.measures) {
        if (w.measures.from > secBars) {
          return { error: S88L10n.t('ui-repl-engine-section-value-only-has-sec-bars-error', { value: String((k + 1)), secBars: String(secBars) }) };
        }
        const fromBar = clamp(w.measures.from, 1, secBars);
        const toBar = clamp(w.measures.to, fromBar, secBars);
        const stepLo = (fromBar - 1) * barSteps;
        const stepHi = Math.min(256, toBar * barSteps);
        if (stepHi <= stepLo) return { error: S88L10n.t('ui-repl-engine-measure-range-is-outside-256-step-error') };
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
        return { error: S88L10n.t('ui-repl-engine-measures-from-to-exceed-song-length-error', { from: String(w.measures.from), to: String(w.measures.to), value: String(Math.max(0, curBar - 1)) }) };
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
            return { ok: false, error: S88L10n.t('ui-repl-engine-cannot-isolate-section-pattern-limit-reached-error') };
          }
          const newPi = trCur.patterns.length;
          const blank = makeBlankPattern(trCur, Math.min(256, Math.max(16, w.barSteps || 16)));
          const assign = E.setCell(d, tg.secIdx, w.ti, newPi, E.sceneSections(d, tg.secIdx).length > 1);
          if (!assign.length) return { ok: false, error: S88L10n.t('ui-repl-engine-cannot-isolate-section-scene-limit-reached-error') };
          const allocOps = [opsApi.insert(['tracks', w.ti, 'patterns'], newPi, blank)].concat(assign, [opsApi.set(['tracks', w.ti, 'cur'], newPi)]);
          d = opsApi.applyAll(d, allocOps);
          allOps.push(...allocOps);
          pi = newPi;
          forkedCount++;
        } else if (isPatternSharedOutsideSection(d, tg.secIdx, w.ti, pi)) {
          const forkOps = E.copyCell(d, tg.secIdx, w.ti);
          if (!forkOps.length) return { ok: false, error: S88L10n.t('ui-repl-engine-cannot-isolate-section-pattern-or-scene-error') };
          d = opsApi.applyAll(d, forkOps);
          allOps.push(...forkOps);
          const scAfter = E.sceneOf(d, tg.secIdx);
          pi = scAfter ? scAfter.pats[w.ti] : pi;
          forkedCount++;
        }
      }
      const pat = d.tracks[w.ti].patterns[pi];
      if (!pat) return { ok: false, error: S88L10n.t('ui-repl-engine-no-active-pattern-error') };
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
    if (!allOps.length) return { ok: false, error: sawError || S88L10n.t('ui-repl-engine-nothing-to-modify-in-active-scope-error') };
    const ok = host.dispatch(allOps, label);
    if (ok === false) {
      const err = host.lastDocError ? host.lastDocError() : '';
      return { ok: false, error: S88L10n.t('ui-repl-engine-edit-refused-value-error', { value: String(err ? ': ' + err : '.') }) };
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

  function setLinks(list, push) {
    links = list.map(([label, line]) => ({ label, line }));
    if (links.length) push('out', links.map((l, i) => '[' + (i + 1) + '] ' + l.label).join('  '));
  }

  // (an export takes a while: it says how it ended when it has)
  const startExport = (o, tell) => { root.S88ExportPage.ask(o).then(r => tell(r.line)); };

  function ensureSpl() {
    if (splSess) return splSess;
    const P = root.S88Spl;
    if (!P || typeof P.session !== 'function') return null;
    // the graph's commands, as a script runs them, on the part the REPL is in; a command that puts another track or pattern in front moves the REPL there
    const base = root.S88App && root.S88App.splHost, C = root.S88C, none = id => S88L10n.t('ui-repl-engine-unknown-command-id-notice', { id: String(id) });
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
    if (!w) { push('err', S88L10n.t('ui-repl-engine-no-active-track-try-in-d-error')); return; }
    const ph = PH();
    if (!ph) { push('err', S88L10n.t('ui-repl-engine-phrase-parser-not-loaded-error')); return; }
    const opts = { key: w.s.key || 0, scale: scaleOf(w.s), mode: style === 'intervals' ? 'interval' : undefined };
    if (unit) opts.unit = unit;
    const r = style === 'tracker' ? ph.readTracker(expr, opts) : ph.read(expr, opts);
    if (r.steps > 256) { push('err', S88L10n.t('ui-repl-engine-that-is-steps-steps-a-pattern-error', { steps: String(r.steps) })); return; }
    if (gate < 100) r.notes.forEach(x => { x.l = Math.max(0.05, noteLen(x.l * gate / 100)); });
    let cut = false;
    if (!r.notes.length) { push('err', S88L10n.t('ui-repl-engine-no-notes-parsed-from-expr-error', { expr: String(expr) })); return; }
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
    }, S88L10n.t('ui-repl-engine-value-yes-append-no-write-value2-label', { value: (append) ? 'yes' : 'no', value2: String(expr.slice(0, 24)) }));
    if (!res.ok) { push('err', res.error); return; }
    if (host.hearNotes) host.hearNotes(w.ti, r.notes);
    push('out', S88L10n.t('ui-repl-engine-value-notes-to-value2-value22-yes-notice', { value: String((append ? 'Appended ' : 'Wrote ') + r.notes.length), value2: String(formatScope(w)), value22: (res.forked) ? 'yes' : 'no', value222: String(r.notes[0] && r.warn ? ' (' + r.warn + ')' : '') }));
    if (cut) push('out', S88L10n.t('ui-repl-engine-the-line-is-longer-than-these-notice'));
    if ((w.tr.mode === 1 || w.tr.mode === 2) && r.notes.some((x, i) => r.notes.some((y, j) => j > i && y.s === x.s))) push('out', S88L10n.t('ui-repl-engine-this-track-is-mono-of-notes-notice'));
    setLinks([['HEAR', 'hear'], ['SHOW', 'show'], ['UP 2', 'up 2'], ['UNDO', 'undo']], push);
  }

  function applyTransform(kind, arg, push) {
    const w = where();
    if (!w) { push('err', S88L10n.t('ui-repl-engine-no-active-track-error')); return; }
    const ph = PH();
    const res = applyScopedEdit(w, ctx => {
      if (!ctx.inside.length) return { error: S88L10n.t('ui-repl-engine-no-notes-in-active-scope-error') };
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
    }, S88L10n.t('ui-repl-engine-repl-value-label', { value: String(kind.toUpperCase()) }));
    if (!res.ok) { push('err', res.error); return; }
    if (host.hearNotes) host.hearNotes(w.ti, res.notes);
    push('out', S88L10n.t('ui-repl-engine-value-applied-to-value2-count-notes-notice', { value: String(kind.toUpperCase()), value2: String(formatScope(w)), count: String(res.count), value22: (res.forked) ? 'yes' : 'no' }));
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
    if (!w || !w.pat) { push('err', S88L10n.t('ui-repl-engine-no-active-pattern-error')); return; }
    const flag = cmd === 'slide' ? 'g' : 'a', plural = cmd + 's';
    if (cmd === 'slide' && w.drum) { push('err', S88L10n.t('ui-repl-engine-drums-do-not-slide-try-accent-error')); return; }
    const list = notes => { const at = [...new Set(notes.filter(x => x[flag]).map(x => x.s))]; return at.length ? plural + ' on ' + at.join(' ') : 'no ' + plural; };
    if (!args.length) {
      const sc = readScopedNotes(w);
      if (sc.error) push('err', sc.error); else push('out', formatScope(w) + ': ' + list(sc.notes) + '.');
      return;
    }
    const off = /^off$/i.test(args[0]);
    const all = off ? args.length === 1 : args.length === 1 && /^all$/i.test(args[0]);
    const steps = all ? null : parseSteps(off ? args.slice(1) : args);
    if (!all && !steps) { push('err', S88L10n.t('ui-repl-engine-usage-cmd-3-7-10-11-error', { cmd: String(cmd), cmd2: String(cmd), cmd22: String(cmd) })); return; }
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
    }, S88L10n.t('ui-repl-engine-repl-value-label', { value: String(cmd.toUpperCase()) }));
    if (!res.ok) { push('err', res.error); return; }
    const missed = steps ? [...steps].filter(x => !hit.has(x)) : [];
    push(hit.size ? 'out' : 'err', S88L10n.t('ui-repl-engine-value-value2-yes-isolated-no-value22-notice', { value: String(formatScope(w)), value2: (res.forked) ? 'yes' : 'no', value22: String(list(after)), value222: String(missed.length ? ' No note on ' + missed.join(' ') + '.' : '') }));
    if (cmd === 'slide' && !off && hit.size && w.tr.mode !== 1) push('out', S88L10n.t('ui-repl-engine-this-track-is-poly-slides-are-notice'));
    setLinks([['ROWS', 'rows'], ['UNDO', 'undo']], push);
  }

  // Edit the patterns in scope beyond their notes. fn(d, pi, lo, hi, base, total) gives ops (or {error}); a pattern another
  // section shares is copied first, and one shorter than the measures asked for is written out to reach them.
  function editScopedPatterns(w, fn, label) {
    const E = ED(), A = O();
    if (!E || !E.setPatternLength) return { ok: false, error: S88L10n.t('ui-repl-engine-pattern-editing-is-not-loaded-error') };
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
        if (pi == null || pi < 0 || !d.tracks[w.ti].patterns[pi]) return { ok: false, error: S88L10n.t('ui-repl-engine-section-value-has-no-pattern-on-error', { value: String((tg.secIdx + 1)) }) };
        if (isPatternSharedOutsideSection(d, tg.secIdx, w.ti, pi)) {
          const ops = E.copyCell(d, tg.secIdx, w.ti);
          if (!ops.length) return { ok: false, error: S88L10n.t('ui-repl-engine-cannot-isolate-section-pattern-or-scene-error') };
          put(ops);
          pi = E.sceneOf(d, tg.secIdx).pats[w.ti];
          forked++;
        }
      }
      const pat = d.tracks[w.ti].patterns[pi];
      if (!pat) return { ok: false, error: S88L10n.t('ui-repl-engine-no-active-pattern-error') };
      const lo = tg.stepLo, hi = tg.stepHi != null ? tg.stepHi : pat.len;
      if (hi > pat.len) {
        if ((pat.subs || []).length) return { ok: false, error: S88L10n.t('ui-repl-engine-this-pattern-is-len-steps-with-error', { len: String(pat.len), hi: String(hi) }) };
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
      return { ok: false, error: S88L10n.t('ui-repl-engine-edit-refused-value-error', { value: String(err ? ': ' + err : '.') }) };
    }
    if (host.setActivePat && lastPi >= 0) host.setActivePat(lastPi);
    return { ok: true, forked, total, plan };
  }

  function cutoffCmd(args, push) {
    const w = where();
    if (!w || !w.pat) { push('err', S88L10n.t('ui-repl-engine-no-active-pattern-error')); return; }
    const find = pat => (pat.lanes || []).findIndex(l => l.dst === 'CUTOFF');
    if (!args.length) {
      const l = (w.pat.lanes || [])[find(w.pat)];
      push('out', formatScope(w) + ': ' + (l ? 'cutoff ' + l.vals.map(v => v < 0 ? '.' : v).join(' ') : 'no cutoff lane. Try: cutoff 20 110'));
      return;
    }
    const off = args.length === 1 && /^off$/i.test(args[0]);
    const pts = off ? [] : args.map(Number);
    if (!off && pts.some(v => !Number.isFinite(v) || v < 0 || v > 127)) { push('err', S88L10n.t('ui-repl-engine-usage-cutoff-0-127-cutoff-20-error')); return; }
    const res = editScopedPatterns(w, (d, pi, lo, hi, base, total) => {
      const at = ['tracks', w.ti, 'patterns', pi], pat = d.tracks[w.ti].patterns[pi], j = find(pat), old = j >= 0 ? pat.lanes[j] : null;
      if (off && !old) return [];
      if (!old && (pat.lanes || []).length >= 32) return { error: S88L10n.t('ui-repl-engine-this-pattern-already-has-32-lanes-error') };
      const vals = Array.from({ length: pat.len }, (_, i) => old ? old.vals[i % old.vals.length] : -1);
      for (let i = lo; i < hi; i++) {
        if (off) { vals[i] = -1; continue; }
        const x = total > 1 ? (base + i - lo) / (total - 1) * (pts.length - 1) : 0, k = Math.min(Math.floor(x), pts.length - 1);
        vals[i] = Math.round(pts[k] + ((pts[k + 1] ?? pts[k]) - pts[k]) * (x - k));
      }
      if (vals.every(v => v < 0)) return [O().remove(at.concat('lanes'), j)];
      const lane = { dst: 'CUTOFF', vals, play: 'LOOP', on: 1 };
      return old ? [O().set(at.concat('lanes', j), lane)] : pat.lanes ? [O().insert(at.concat('lanes'), pat.lanes.length, lane)] : [O().set(at.concat('lanes'), [lane])];
    }, S88L10n.t('ui-repl-engine-repl-cutoff-label'));
    if (!res.ok) { push('err', res.error); return; }
    push('out', S88L10n.t('ui-repl-engine-value-cutoff-value2-notice', { value: String(formatScope(w) + (res.forked ? ' (isolated)' : '')), value2: String(off ? 'off' : pts.join(' → ') + ' over ' + res.total + ' steps') }));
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
      if (names.includes(t)) { if (out[t]) return { error: S88L10n.t('ui-repl-engine-t-is-written-twice-error', { t: String(t) }) }; at = t; out[t] = []; } else out[at].push(t);
    }
    const bare = names.find(n => out[n] && !out[n].length);
    return bare ? { error: S88L10n.t('ui-repl-engine-bare-needs-a-number-after-it-error', { bare: String(bare) }) } : out;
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
    if (!w) { push('err', S88L10n.t('ui-repl-engine-no-active-track-error')); return; }
    let seed = 1;
    if (args.length === 1 && /^again$/i.test(args[0])) {
      if (!lastCloud) { push('err', S88L10n.t('ui-repl-engine-no-cloud-to-draw-again-yet-error')); return; }
      args = lastCloud.args; seed = lastCloud.seed + 1;
    }
    const flags = args.map(x => x.toLowerCase()), weight = flags.filter(t => WEIGHTS.includes(t)).map(t => t.toUpperCase()), free = flags.includes('chromatic');
    const o = readOptions(flags.filter(t => !WEIGHTS.includes(t) && t !== 'chromatic'), ['hits', 'vel', 'hold', 'bars', 'seed']);
    if (o.error) { push('err', o.error); return; }
    const last = w.drum ? M().padsOf(w.tr) - 1 : 127, padNum = t => /^\d+$/.test(t) ? Number(t) : padWords(w).indexOf(t);
    const pitch = o[''].length ? readRanges(o[''], 0, last, w.drum ? padNum : parseKey) : [w.drum ? [0, last] : [48, 72]];
    if (!pitch) { push('err', w.drum ? S88L10n.t('ui-repl-engine-on-drums-the-range-is-pads-error', { value: String(padWords(w).join(' ')) }) : usage); return; }
    const ask = (name, dflt, lo, hi, one, say) => { const r = o[name] ? readRanges(o[name], lo, hi, one) : dflt; if (!r) push('err', S88L10n.t('ui-repl-engine-name-is-say-error', { name: String(name), say: String(say) })); return r; };
    const most = Math.max(1, Math.floor(w.barSteps / (unit || 1))), some = Math.min(8, most); // (one a place, a place a step or a unit)
    const hits = ask('hits', [[some, some]], 0, most, plainNum, 'notes a bar, 0 to ' + most + ', e.g. hits ' + Math.ceil(most / 4) + ' ' + most); if (!hits) return;
    const vel = ask('vel', [[80, 110]], 1, 127, plainNum, '1 to 127, or a range, e.g. vel 40-60 90-110'); if (!vel) return;
    const hold = ask('hold', [[unit || 2, unit || 2]], 0.05, 256, lenNum, 'steps or 1/8, or a range, e.g. hold 1 4'); if (!hold) return;
    if (hits.some(r => r[0] !== r[1])) { push('err', S88L10n.t('ui-repl-engine-hits-takes-single-numbers-hits-4-error')); return; }
    const whole = (name, hi) => o[name].length === 1 && /^\d+$/.test(o[name][0]) && Number(o[name][0]) <= hi ? Number(o[name][0]) : -1;
    if (o.seed && (seed = whole('seed', 999999)) < 0) { push('err', S88L10n.t('ui-repl-engine-seed-is-one-whole-number-0-error')); return; }
    let len = 0;
    if (o.bars) {
      const longest = Math.floor(256 / w.barSteps), n = whole('bars', longest);
      if (w.measures) { push('err', S88L10n.t('ui-repl-engine-the-measures-you-are-in-say-error')); return; }
      if (n < 1) { push('err', S88L10n.t('ui-repl-engine-bars-is-1-to-longest-error', { longest: String(longest) })); return; }
      len = n * w.barSteps;
    }
    const res = reshape(w, (_, steps) => {
      const notes = PH().cloud({ steps, bar: w.barSteps, grid: unit || 1, seed, hits: hits.map(r => r[0]), pitch, vel, hold, weight, key: w.s.key || 0, scale: free || w.drum ? null : scaleOf(w.s) });
      if (gate < 100) notes.forEach(x => { x.l = Math.max(0.05, noteLen(x.l * gate / 100)); });
      return notes.length ? { notes } : { error: S88L10n.t('ui-repl-engine-no-hits-no-notes-try-hits-error') };
    }, S88L10n.t('ui-repl-engine-repl-cloud-label'), len);
    if (!res.ok) { push('err', res.error); return; }
    // (kept without its seed: `again` gives the next)
    const at = flags.indexOf('seed');
    lastCloud = { args: at < 0 ? flags : flags.filter((_, i) => i !== at && i !== at + 1), seed };
    if (host.hearNotes) host.hearNotes(w.ti, res.made.notes);
    push('out', S88L10n.t('ui-repl-engine-cloud-on-value-value2-yes-isolated-notice', { value: String(formatScope(w)), value2: (res.forked) ? 'yes' : 'no', count: String(res.count), total: String(res.total), seed: String(seed) }));
    setLinks([['AGAIN', 'cloud again'], ['PLAY', 'play'], ['SHOW', 'show'], ['UNDO', 'undo']], push);
  }
  function rampCmd(cmd, args, push) {
    const w = where(), ph = PH();
    if (!w) { push('err', S88L10n.t('ui-repl-engine-no-active-track-error')); return; }
    if (cmd === 'pitch' && w.drum) { push('err', S88L10n.t('ui-repl-engine-drums-keep-their-pads-try-vel-error')); return; }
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
    if (!vals.length || vals.some(v => !(v >= lo && v <= hi))) { push('err', S88L10n.t('ui-repl-engine-usage-cmd-error', { cmd: String({ vel: S88L10n.t('ui-repl-engine-vel-40-110-vel-40-110-notice'), pitch: S88L10n.t('ui-repl-engine-pitch-c3-c5-pitch-c3-c5-notice'), hold: S88L10n.t('ui-repl-engine-hold-0-5-4-hold-1-notice') }[cmd]) })); return; }
    const res = reshape(w, ns => ns.length ? { notes: ph.ramp(ns, cmd, vals, { curve, key: w.s.key || 0, scale: free ? null : scaleOf(w.s) }) } : { error: S88L10n.t('ui-repl-engine-no-notes-in-active-scope-error') }, S88L10n.t('ui-repl-engine-repl-value-label', { value: String(cmd.toUpperCase()) }));
    if (!res.ok) { push('err', res.error); return; }
    if (cmd !== 'vel' && host.hearNotes) host.hearNotes(w.ti, res.made.notes); // (what is heard here is all as loud: play tells)
    push('out', S88L10n.t('ui-repl-engine-value-value2-yes-isolated-no-cmd-notice', { value: String(formatScope(w)), value2: (res.forked) ? 'yes' : 'no', cmd: String(cmd), value22: String(say(res.made.notes)) }));
    setLinks([['PLAY', 'play'], ['UNDO', 'undo']], push);
  }
  function cascadeCmd(args, push) {
    const w = where(), ph = PH();
    if (!w) { push('err', S88L10n.t('ui-repl-engine-no-active-track-error')); return; }
    const o = readOptions(args, ['step', 'up', 'every', 'fade', 'on']);
    if (o.error) { push('err', o.error); return; }
    const count = o[''].length === 1 && /^\d+$/.test(o[''][0]) ? Number(o[''][0]) : 0;
    if (count < 1 || count > ph.CASCADE_MAX) { push('err', S88L10n.t('ui-repl-engine-usage-cascade-4-step-2-every-error', { CASCADE_MAX: String(ph.CASCADE_MAX) })); return; }
    if (w.drum && (o.step || o.up)) { push('err', S88L10n.t('ui-repl-engine-drums-keep-their-pads-try-cascade-error')); return; }
    const list = (name, lo, hi, what) => {
      if (!o[name]) return [];
      const l = o[name].map(t => /^[+-]?\d+$/.test(t) ? Number(t) : NaN);
      if (l.some(v => !(v >= lo && v <= hi))) { push('err', S88L10n.t('ui-repl-engine-name-is-what-lo-to-hi-error', { name: String(name), what: String(what), lo: String(lo), hi: String(hi) })); return null; }
      return l;
    };
    const step = list('step', -14, 14, 'steps of the scale'), up = step && list('up', -24, 24, 'semitones'), every = up && list('every', 1, 64, 'steps later'), fade = every && list('fade', -50, 95, '% softer each time');
    if (!fade) return;
    if (fade.length > 1) { push('err', S88L10n.t('ui-repl-engine-fade-is-one-number-error')); return; }
    const on = o.on ? parseSteps(o.on) : null;
    if (o.on && !on) { push('err', S88L10n.t('ui-repl-engine-on-takes-steps-as-rows-shows-error')); return; }
    const res = reshape(w, (ns, end) => {
      if (!ns.length) return { error: S88L10n.t('ui-repl-engine-no-notes-in-active-scope-error') };
      const r = ph.cascade(ns, { count, end, step: step.length || up.length || w.drum ? step : [1], up, every, fade: fade.length ? fade[0] : 20, on, key: w.s.key || 0, scale: scaleOf(w.s) });
      return r.added ? r : { error: on && !ns.some(x => on.has(x.s)) ? S88L10n.t('ui-repl-engine-no-note-on-value-error', { value: String([...on].join(' ')) }) : r.full ? S88L10n.t('ui-repl-engine-this-pattern-is-full-error') : S88L10n.t('ui-repl-engine-nothing-to-add-what-it-sets-error') };
    }, S88L10n.t('ui-repl-engine-repl-cascade-label'));
    if (!res.ok) { push('err', res.error); return; }
    if (host.hearNotes) host.hearNotes(w.ti, res.made.notes);
    push('out', S88L10n.t('ui-repl-engine-value-added-notes-added-value2-value22-notice', { value: String(formatScope(w) + (res.forked ? ' (isolated)' : '')), added: String(res.made.added), value2: String(res.made.past ? '; ' + res.made.past + ' past the end left out' : ''), value22: (res.made.full) ? 'yes' : 'no' }));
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
    if (!text.trim()) return { error: S88L10n.t('ui-repl-engine-an-empty-variant-write-for-silence-error') };
    const ph = PH();
    if (!ph) return { error: S88L10n.t('ui-repl-engine-phrase-parser-not-loaded-error') };
    const opts = { key: s.key || 0, scale: scaleOf(s), mode: style === 'intervals' ? 'interval' : undefined };
    const r = style === 'tracker' ? ph.readTracker(text, opts) : ph.read(text, opts);
    if (r.ok === false) return { error: S88L10n.t('ui-repl-engine-could-not-read-value-error-error', { value: String(text.trim()), error: String(r.error) }) };
    const span = style === 'tracker' ? u.len : (r.steps || 16), k = u.len / span, seen = new Set(), notes = [];
    for (const x of r.notes) {
      if (x.n < u.lo || x.n > u.hi) return { error: S88L10n.t('ui-repl-engine-value-has-a-note-outside-the-error', { value: String(text.trim()), value2: String(rowsText(u)) }) };
      const at = Math.round(x.s * k), id = at + ':' + x.n;
      if (at >= u.len || seen.has(id)) continue;
      seen.add(id);
      notes.push({ s: at, n: x.n - u.lo, l: clamp(Math.round((x.s + x.l) * k) - at, 1, u.len - at), v: 100 });
    }
    return { notes };
  }
  function rowsText(u) {
    const ph = PH(), nm = n => ph && ph.name ? ph.name(n) : String(n);
    return nm(u.lo) + ' to ' + nm(u.hi);
  }
  function subText(u, i) {
    const top = u.hi >= 127 || (u.lo === 0 && u.hi === 7);
    return 'SUB ' + (i + 1) + ': steps ' + u.s + '-' + (u.s + u.len - 1) + (u.lo === 0 && top ? '' : ', ' + rowsText(u)) + ' · '
      + (ED().subType(u) === 'LIFE' ? lifeText(u) : u.vars.map((v, k) => VAR_LETTER(k) + (v.rep > 1 ? '×' + v.rep : '') + (k === (u.sel || 0) ? '*' : '')).join(' ') + (ED().subType(u) === 'LINKS' ? ' · LINKS' : ''));
  }
  // a LIFE SUB: life conway glider every 2
  const LF = () => root.S88SubLife, LIFE_NUM = { seed: 'seed', fill: 'fill', every: 'every', step: 'step', most: 'most', vel: 'v' }, LIFE_ON = ['wrap', 'join', 'flat', 'fresh'];
  function lifeText(u) {
    const l = LF().of(u), d = LF().DEFAULTS;
    return 'LIFE ' + root.S88Automata.nameOf(l.rule) + (root.S88Automata.nameOf(l.rule) === l.rule ? '' : ' (' + l.rule + ')') + ' · ' + (l.cells ? l.cells.length + ' cells drawn' : 'seed ' + l.seed + ', fill ' + l.fill)
      + Object.keys(LIFE_NUM).filter(k => !/seed|fill/.test(k) && l[LIFE_NUM[k]] !== d[LIFE_NUM[k]]).map(k => ' · ' + k + ' ' + l[LIFE_NUM[k]]).join('') + LIFE_ON.filter(k => l[k] !== d[k]).map(k => ' · ' + k + (l[k] ? ' on' : ' off')).join('') + (l.keys === d.keys ? '' : ' · keys ' + l.keys.toLowerCase()) + (l.end === d.end ? '' : ' · end ' + l.end.toLowerCase());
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
    return { error: S88L10n.t('ui-repl-engine-no-rule-or-shape-value-try-error', { value: String(rest.join(' ')) }) };
  }
  /** E.setLife from those words */
  function lifeOps(d, w, pi, k, words) { const a = readLife(words), u = d.tracks[w.ti].patterns[pi].subs[k]; return a.error ? a : ED().setLife(d, w.ti, pi, k, LF().asked(d, w.drum, u, a)); }

  // the shown variant's note a word names: c4, or c4@8 for the one on step 8 (a pad by its number)
  function subNote(word, u, pat, drum) {
    const m = String(word).match(/^([a-g][#b]?-?\d+|\d+)(?:@(\d+))?$/i), key = m ? /^\d+$/.test(m[1]) ? Number(m[1]) : parseKey(m[1]) : -1;
    if (key < 0) return { error: S88L10n.t('ui-repl-engine-word-is-not-a-note-write-error', { word: String(word), value: (drum) ? 'yes' : 'no' }) };
    const n = pat.notes.filter(x => ED().subInside(u, x) && x.n === key && (m[2] == null || x.s === Number(m[2]))).sort((a, b) => a.s - b.s)[0];
    return n ? { at: [n.s, n.n] } : { error: S88L10n.t('ui-repl-engine-no-word-in-the-variant-in-error', { word: String(word) }) };
  }
  // sub 1 play c4 > e4: a line. sub 1 random c4 e4 g4 x2: a group. sub 1 free e4: neither
  function subRule(d, w, pi, k, u, verb, words) {
    const E = ED(), pat = d.tracks[w.ti].patterns[pi], find = t => subNote(t, u, pat, w.drum);
    if (verb === 'play' || verb === 'stop') {
      const [a, b] = words.join(' ').split('>').map(x => x.trim()), rests = /^!/.test(a || '');
      if (!a || !b) return { error: S88L10n.t('ui-repl-engine-usage-sub-value-verb-c4-e4-error', { value: String((k + 1)), verb: String(verb), verb2: String(verb) }) };
      const x = find(a.replace(/^!\s*/, '')), y = find(b); if (x.error || y.error) return x.error ? x : y;
      return E.setLine(d, w.ti, pi, k, x.at, y.at, { when: rests ? 'RESTS' : 'PLAYS', then: verb.toUpperCase() });
    }
    const times = /^x(\d+)$/i.exec(words[words.length - 1] || ''), list = (times ? words.slice(0, -1) : words).map(find), bad = list.find(x => x.error);
    if (bad || !list.length) return bad || { error: S88L10n.t('ui-repl-engine-usage-sub-value-verb-c4-e4-error-2', { value: String((k + 1)), verb: String(verb), value2: (verb === 'free') ? 'yes' : 'no' }) };
    if (verb === 'free') {
      let s = d; const ops = [], go = o => { ops.push(...o); s = O().applyAll(s, o); };
      for (const x of list) { const n = pat.notes.find(q => q.s === x.at[0] && q.n === x.at[1]); go(E.clearLines(s, w.ti, pi, k, x.at)); if (n.group) go(E.setGroup(s, w.ti, pi, k, n.group, { notes: E.subGroups(s.tracks[w.ti].patterns[pi], k).find(g => g.g === n.group).notes.filter(q => q.s !== n.s || q.n !== n.n).map(q => [q.s, q.n]) })); }
      return ops;
    }
    const one = pat.notes.find(q => q.s === list[0].at[0] && q.n === list[0].at[1]), g = (one && one.group) || E.freeGroup(pat, k);
    return g ? E.setGroup(d, w.ti, pi, k, g, { how: verb === 'turn' ? 'IN TURN' : verb.toUpperCase(), n: times ? Number(times[1]) : 1, notes: list.map(x => x.at) }) : { error: S88L10n.t('ui-repl-engine-a-sub-has-up-to-8-error') };
  }
  function ruleText(pat, k) {
    const E = ED(), nm = n => rowsText({ lo: n.n, hi: n.n }).split(' to ')[0] + '@' + n.s;
    return E.subLines(pat, k).map(l => l.then.toLowerCase() + ' ' + (l.when === 'RESTS' ? '!' : '') + nm(l.from) + ' > ' + nm(l.to))
      .concat(E.subGroups(pat, k).map(g => (g.how === 'IN TURN' ? 'turn' : g.how.toLowerCase()) + ' ' + g.notes.map(nm).join(' ') + (g.n > 1 ? ' x' + g.n : '')));
  }

  function subCmd(rest, push) {
    const w = where(), E = ED();
    if (!w || !w.pat) { push('err', S88L10n.t('ui-repl-engine-no-active-pattern-error')); return; }
    const usage = 'Usage: sub 12-15 = c5 g4 / ~ · sub 1 add e5 d5 · sub 1 dup · sub 1 b · sub 1 rep b 3 · sub 1 del b · sub 1 keep · sub 1 play c4 > e4 · sub 1 stop c4 > e4 · sub 1 random c4 e4 g4 · sub 1 turn c4 e4 g4 · sub 0-15 c4-c6 life conway glider · sub 1 life rule 30 every 2 · sub 1 type notes';
    const patAt = (d, pi) => d.tracks[w.ti].patterns[pi];
    const list = pi => {
      const subs = (patAt(song(), pi) || {}).subs || [];
      if (!subs.length) push('out', S88L10n.t('ui-repl-engine-value-no-subs-try-sub-12-notice', { value: String(formatScope(w)) }));
      subs.forEach((u, i) => push('out', subText(u, i)));
      if (subs.length) push('out', S88L10n.t('ui-repl-engine-is-the-variant-in-the-grid-notice'));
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
        if (lo < 0 || hi < lo || hi > last) { push('err', S88L10n.t('ui-repl-engine-the-rows-are-low-high-e-error', { value: String(w.drum ? ' (drum pads: 0-' + last + ')' : '') })); return; }
      }
      if (b < a || head.length > 2 || (life && eq >= 0)) { push('err', usage); return; }
      const texts = eq < 0 ? [] : rest.slice(eq + 1).split('/');
      if (texts.length > E.VAR_MAX - 1) { push('err', S88L10n.t('ui-repl-engine-a-sub-holds-var-max-variants-error-2', { VAR_MAX: String(E.VAR_MAX) })); return; }
      edit = (d, pi, from, to, base, total) => {
        if (total !== to - from) return { error: S88L10n.t('ui-repl-engine-these-measures-cross-sections-choose-one-error', { value: String((w.ti + 1)) }) };
        const pat = patAt(d, pi), u = { s: from + a, len: b - a + 1, lo, hi, sel: 0, vars: [{ rep: 1, notes: [] }] };
        if (from + b >= to) return { error: S88L10n.t('ui-repl-engine-steps-here-run-0-to-value-error', { value: String((to - from - 1)) }) };
        if ((pat.subs || []).length >= E.SUB_MAX) return { error: S88L10n.t('ui-repl-engine-all-eight-subs-are-in-use-error') };
        if (!E.subFits(pat, u)) return { error: S88L10n.t('ui-repl-engine-that-covers-part-of-another-sub-error') };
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
        if (!u) return { error: S88L10n.t('ui-repl-engine-no-sub-value-here-type-sub-error', { value: String((k + 1)) }) };
        const need = v => !u.vars[v] ? { error: S88L10n.t('ui-repl-engine-sub-value-has-variants-a-to-error', { value: String((k + 1)), value2: String(VAR_LETTER(u.vars.length - 1)) }) } : null;
        if (life) return head.length === 1 ? lifeOps(d, w, pi, k, life) : { error: usage };
        if (!verb) return [];
        if (verb === 'type') { const id = (head[2] || '').toUpperCase(), ids = root.S88SubTypes.ids; return ids.includes(id) ? E.setSubType(d, w.ti, pi, k, id) : { error: S88L10n.t('ui-repl-engine-a-sub-is-value-as-in-error', { value: String(ids.join(', ')), value2: String((k + 1)) }) }; }
        if (verb === 'keep' && E.subType(u) === 'LIFE') return E.dissolveSub(d, w.ti, pi, k, Math.max(0, Number(head[2] || 1) - 1) * LF().of(u).every);
        if (E.subType(u) === 'LIFE') return { error: S88L10n.t('ui-repl-engine-sub-value-is-life-it-has-error', { value: String((k + 1)), value2: String((k + 1)) }) };
        if ((verb === 'add' || verb === 'dup') && u.vars.length >= E.VAR_MAX) return { error: S88L10n.t('ui-repl-engine-a-sub-holds-var-max-variants-error', { VAR_MAX: String(E.VAR_MAX) }) };
        if (verb === 'add') {
          const v = readVariant(rest.replace(/^\S+\s+\S+\s*/, ''), u, w.s);
          return v.error ? v : [O().insert(['tracks', w.ti, 'patterns', pi, 'subs', k, 'vars'], u.vars.length, { rep: 1, notes: v.notes })];
        }
        if (verb === 'dup' && head.length === 2) return E.addVariant(d, w.ti, pi, k, true);
        if (verb === 'keep' && head.length === 2) return E.dissolveSub(d, w.ti, pi, k);
        if (/^(play|stop|random|turn|shuffle|free)$/.test(verb)) return subRule(d, w, pi, k, u, verb, head.slice(2));
        if (verb === 'rep') {
          const v = letter(head[2]), n = Number(head[3]);
          if (v < 0 || !Number.isInteger(n) || n < 1 || n > E.REP_MAX) return { error: S88L10n.t('ui-repl-engine-usage-sub-value-rep-b-1-error', { value: String((k + 1)), REP_MAX: String(E.REP_MAX) }) };
          return need(v) || E.setRepeat(d, w.ti, pi, k, v, n);
        }
        if (verb === 'del') {
          const v = letter(head[2]);
          if (v < 0) return { error: S88L10n.t('ui-repl-engine-usage-sub-value-del-b-or-error', { value: String((k + 1)), value2: String((k + 1)) }) };
          return need(v) || (u.vars.length < 2 ? { error: S88L10n.t('ui-repl-engine-the-last-variant-stays-to-remove-error', { value: String((k + 1)) }) } : E.removeVariant(d, w.ti, pi, k, v));
        }
        const v = head.length === 2 ? letter(verb) : -1;
        return v < 0 ? { error: usage } : need(v) || E.showVariant(d, w.ti, pi, k, v);
      };
      // (looking at one changes nothing: no copy of a shared pattern is made)
      if (!verb && !life) {
        const u = (w.pat.subs || [])[k];
        push(u ? 'out' : 'err', u ? subText(u, k) : S88L10n.t('ui-repl-engine-no-sub-value-here-notice', { value: String((k + 1)) }));
        if (u) ruleText(w.pat, k).forEach(t => push('out', '  ' + t));
        return;
      }
    }
    const res = editScopedPatterns(w, edit, S88L10n.t('ui-repl-engine-repl-sub-label'));
    if (!res.ok) { push('err', res.error); return; }
    if (res.forked) push('out', S88L10n.t('ui-repl-engine-value-isolated-notice', { value: String(formatScope(where())) }));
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
    if (!used.length) { push('out', S88L10n.t('ui-repl-engine-value-no-hits-try-drums-kick-notice', { value: String(formatScope(w)) })); return; }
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
    if (!w) { push('err', S88L10n.t('ui-repl-engine-no-active-track-error')); return; }
    if (!w.drum) { push('err', S88L10n.t('ui-repl-engine-this-is-not-a-drum-track-error')); return; }
    if (!args.length) { showDrums(w, push); return; }
    const rows = new Map(), words = padWords(w);
    let pad = -1;
    for (const t of args) {
      if (/^[xX.|-]+$/.test(t) && pad >= 0) { rows.set(pad, (rows.get(pad) || '') + t.replace(/\|/g, '')); continue; }
      pad = padOf(t, w);
      if (pad < 0 || rows.has(pad)) { push('err', pad < 0 ? S88L10n.t('ui-repl-engine-no-pad-t-the-pads-value-error', { t: String(t), value: String(words.join(' ')) }) : S88L10n.t('ui-repl-engine-pad-is-written-twice-error', { pad: String(words[pad]) })); return; }
      rows.set(pad, '');
    }
    const empty = [...rows].find(([, r]) => !r);
    if (empty) { push('err', S88L10n.t('ui-repl-engine-value-needs-a-row-after-it-error', { value: String(words[empty[0]]), value2: String(words[empty[0]]) })); return; }
    const longest = Math.max(...[...rows.values()].map(r => r.length));
    if (longest > 256) { push('err', S88L10n.t('ui-repl-engine-a-row-holds-256-steps-at-error')); return; }
    const res = editScopedPatterns(w, (d, pi, lo, hi) => {
      const at = ['tracks', w.ti, 'patterns', pi], pat = d.tracks[w.ti].patterns[pi];
      const end = w.measures ? hi : Math.max(hi, longest);
      const kept = pat.notes.filter(x => x.s < lo || x.s >= end || !rows.has(M().padOf(w.tr, x.n))), made = [];
      for (const [k, r] of rows) for (let i = lo; i < end; i++) { const c = r[(i - lo) % r.length]; if (c === 'x' || c === 'X') made.push({ s: i, n: k, l: 1, v: c === 'X' ? 120 : 100 }); }
      const ops = end > pat.len ? ED().setPatternLength(d, w.ti, pi, end) : [];
      return ops.concat([O().set(at.concat('notes'), cleanNotes(kept.concat(made)))]);
    }, S88L10n.t('ui-repl-engine-repl-drums-label'));
    if (!res.ok) { push('err', res.error); return; }
    if (res.forked) push('out', S88L10n.t('ui-repl-engine-value-isolated-notice', { value: String(formatScope(where())) }));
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
      if (d.text && word.toLowerCase() === 'text') { p.text = words.slice(i).join(' '); if (!p.text) return { error: S88L10n.t('ui-repl-engine-text-needs-something-after-it-error') }; break; }
      const q = known(word);
      if (!q) return { error: S88L10n.t('ui-repl-engine-name-has-no-word-its-settings-error', { name: String(d.name), word: String(word), value: String(d.params.map(x => x.id).concat(d.text ? ['text'] : []).join(' ')) }) };
      const val = [];
      while (i < words.length && !(val.length && (known(words[i]) || (d.text && words[i].toLowerCase() === 'text')))) val.push(words[i++]);
      const v = val.join(' ');
      const n = q.list ? q.list.findIndex(x => String(x).toUpperCase() === v.toUpperCase()) : Number(v);
      if (q.list ? n < 0 : (!v || !Number.isInteger(n) || n < q.min || n > q.max)) return { error: S88L10n.t('ui-repl-engine-id-is-value-error', { id: String(q.id), value: String(q.list ? S88L10n.t('ui-repl-engine-one-of-value-notice', { value: String(q.list.join(', ')) }) : S88L10n.t('ui-repl-engine-a-whole-number-min-to-max-notice', { min: String(q.min), max: String(q.max) })) }) };
      p[q.id] = n;
    }
    return { p };
  }
  function mangleCmd(args, push) {
    const w = where();
    if (!w || !w.pat) { push('err', S88L10n.t('ui-repl-engine-no-active-pattern-error')); return; }
    const list = pat => {
      const ms = (pat && pat.mangles) || [];
      ms.forEach((m, i) => push('out', mangleText(m, i)));
      if (!ms.length) push('out', S88L10n.t('ui-repl-engine-value-no-mangles-notice', { value: String(formatScope(w)) }));
    };
    if (!args.length) { list(w.pat); push('out', S88L10n.t('ui-repl-engine-to-add-value-notice', { value: String(manglesHere(w).map(m => m.name.toLowerCase()).join(' ')) })); return; }
    if (w.measures) { push('err', S88L10n.t('ui-repl-engine-a-mangle-works-on-a-whole-error')); return; }
    const k = /^\d+$/.test(args[0]) ? Number(args[0]) - 1 : -1;
    let edit;
    if (k >= 0) {
      const rest = args.slice(1), verb = rest.length === 1 ? rest[0].toLowerCase() : '';
      if (!rest.length) { const m = (w.pat.mangles || [])[k]; push(m ? 'out' : 'err', m ? mangleText(m, k) : S88L10n.t('ui-repl-engine-no-mangle-value-here-notice', { value: String((k + 1)) })); return; }
      edit = (d, pi) => {
        const at = ['tracks', w.ti, 'patterns', pi, 'mangles'], m = (d.tracks[w.ti].patterns[pi].mangles || [])[k];
        if (!m) return { error: S88L10n.t('ui-repl-engine-no-mangle-value-here-type-mangle-error', { value: String((k + 1)) }) };
        if (verb === 'del') return ED().removeMangle(d, w.ti, pi, k);
        if (verb === 'on' || verb === 'off') return [O().set(at.concat(k, 'on'), verb === 'on' ? 1 : 0)];
        const def = mangleDef(m.type), r = def ? readSettings(def, rest) : { error: S88L10n.t('ui-repl-engine-unknown-mangle-error') };
        return r.error ? r : [O().set(at.concat(k, 'p'), Object.assign({}, m.p, r.p))];
      };
    } else {
      const def = mangleDef(args[0].toUpperCase());
      if (!def || !manglesHere(w).includes(def)) { push('err', S88L10n.t('ui-repl-engine-value-here-value2-error', { value: String(def ? S88L10n.t('ui-repl-engine-name-does-not-work-on-this-notice', { name: String(def.name) }) : S88L10n.t('ui-repl-engine-no-mangle-value-notice', { value: String(args[0]) })), value2: String(manglesHere(w).map(m => m.name.toLowerCase()).join(' ')) })); return; }
      const r = readSettings(def, args.slice(1));
      if (r.error) { push('err', r.error); return; }
      edit = (d, pi) => {
        const at = ['tracks', w.ti, 'patterns', pi, 'mangles'], ms = d.tracks[w.ti].patterns[pi].mangles;
        if (ms && ms.length >= 16) return { error: S88L10n.t('ui-repl-engine-a-pattern-holds-16-mangles-at-error') };
        const m = M().mangle(def.name, { p: r.p }, w.drum);
        return [ms ? O().insert(at, ms.length, m) : O().set(at, [m])];
      };
    }
    const res = editScopedPatterns(w, edit, S88L10n.t('ui-repl-engine-repl-mangle-label'));
    if (!res.ok) { push('err', res.error); return; }
    if (res.forked) push('out', S88L10n.t('ui-repl-engine-value-isolated-notice', { value: String(formatScope(where())) }));
    list(song().tracks[w.ti].patterns[res.plan[0].pi]);
    setLinks([['PLAY', 'play'], ['UNDO', 'undo']], push);
  }

  // ---- the song's tracks and sections
  function put(ops, label, push, refusal) {
    if (!ops.length) { push('err', refusal); return false; }
    if (host.dispatch(ops, label) !== false) return true;
    const err = host.lastDocError ? host.lastDocError() : '';
    push('err', S88L10n.t('ui-repl-engine-edit-refused-value-error-2', { value: String(err ? ': ' + err : '.') }));
    return false;
  }
  const trackLabel = i => (i + 1) + ' (' + (song().tracks[i].name || 'Track') + ')';
  function editTrack(verb, args, push) {
    const s = song(), ti = trackIdx(), E = ED();
    if (verb === 'add') {
      const kind = (args[0] || '').toLowerCase(), mode = { poly: 0, mono: 1, drums: 3, drum: 3 }[kind];
      if (mode == null) { push('err', S88L10n.t('ui-repl-engine-usage-track-add-poly-mono-drums-error')); return; }
      const name = (args.slice(1).join(' ') || kind + ' ' + (s.tracks.length + 1)).toUpperCase().slice(0, 24), D = root.S88D;
      const o = { name, mode };
      if (mode !== 3 && D && D.initPatch) o.patch = D.initPatch();
      if (!put(E.addTrack(s, o), S88L10n.t('ui-repl-engine-repl-add-track-label'), push, S88L10n.t('ui-repl-engine-the-song-has-all-its-tracks-notice'))) return;
      selectTrack(song().tracks.length - 1);
      push('out', S88L10n.t('ui-repl-engine-added-track-value-next-preset-name-notice', { value: String(trackLabel(trackIdx())) }));
    } else if (verb === 'rename') {
      const name = args.join(' ').toUpperCase().slice(0, 24);
      if (!name) { push('err', S88L10n.t('ui-repl-engine-usage-track-rename-name-10-letters-error')); return; }
      if (put([O().set(['tracks', ti, 'name'], name)], S88L10n.t('ui-repl-engine-repl-rename-track-label'), push, '')) push('out', S88L10n.t('ui-repl-engine-track-value-notice', { value: String(trackLabel(ti)) }));
    } else {
      if (args.length) { push('err', S88L10n.t('ui-repl-engine-track-remove-takes-the-track-you-error', { value: String(args.join(' ')) })); return; }
      const was = trackLabel(ti);
      if (!put(E.removeTrack(s, ti), S88L10n.t('ui-repl-engine-repl-remove-track-label'), push, 'A song keeps at least one track.')) return;
      selectTrack(Math.min(ti, song().tracks.length - 1));
      push('out', S88L10n.t('ui-repl-engine-removed-track-was-now-in-value-notice', { was: String(was), value: String(trackLabel(trackIdx())) }));
      setLinks([['UNDO', 'undo']], push);
    }
  }
  function selectTrack(ti) {
    ctxPath = ctxPath.filter(x => x.kind !== 'track' && x.kind !== 'pattern');
    ctxPath.unshift({ kind: 'track', i: ti });
    host.setActiveTrack(ti);
  }
  async function kindCmd(word, push) {
    const K = host.kinds && host.kinds(), w = where(), id = String(word || '').trim().toUpperCase();
    if (!w || !K) { push('err', S88L10n.t('ui-repl-engine-no-active-track-error')); return; }
    const now = () => 'Track ' + trackLabel(w.ti) + ' is ' + K.kindOf(song(), w.ti) + ': ' + K.nameOf(song(), w.ti) + '.';
    if (!id) { push('out', now()); return; }
    if (!K.IDS.includes(id)) { push('err', S88L10n.t('ui-repl-engine-the-kinds-are-value-error', { value: String(K.IDS.join(', ').toLowerCase()) })); return; }
    if (!K.can(w.tr, id)) { push('err', S88L10n.t('ui-repl-engine-id-has-no-drum-kits-error', { id: String(id) })); return; }
    if (K.kindOf(song(), w.ti) !== id && !await K.pick(w.ti, id)) { push('err', S88L10n.t('ui-repl-engine-the-sound-could-not-be-changed-error')); return; }
    push('out', now());
  }
  function setMode(cmd, push) {
    const w = where();
    if (!w) { push('err', S88L10n.t('ui-repl-engine-no-active-track-error')); return; }
    if (w.tr.mode === 3 || w.tr.mode === 4) { push('err', S88L10n.t('ui-repl-engine-this-is-value-yes-a-drum-error', { value: (w.tr.mode === 3) ? 'yes' : 'no', cmd: String(cmd) })); return; }
    if (put([O().set(['tracks', w.ti, 'mode'], cmd === 'mono' ? 1 : 0)], S88L10n.t('ui-repl-engine-repl-value-label', { value: String(cmd.toUpperCase()) }), push, '')) push('out', S88L10n.t('ui-repl-engine-track-value-is-value2-notice', { value: String(trackLabel(w.ti)), value2: String(cmd.toUpperCase()) }));
  }
  function sectionCmd(args, push) {
    const E = ED(), s = song(), k = secIdx(), verb = (args[0] || '').toLowerCase();
    const list = () => {
      const d = song(), now = secIdx();
      d.sections.forEach((x, i) => { const sc = E.sceneOf(d, i); push('out', S88L10n.t('ui-repl-engine-value-value2-bars-bars-value22-notice', { value: String((i === now ? '▸ ' : '  ') + (i + 1)), value2: String(((sc && sc.name) || x.scene)), bars: String(x.bars), value22: String(x.repeat > 1 ? ' ×' + x.repeat : '') })); });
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
    const full = E.sceneRoom(s) ? S88L10n.t('ui-repl-engine-the-song-holds-512-sections-at-notice') : S88L10n.t('ui-repl-engine-the-song-has-all-its-scenes-notice'), room = s.sections.length < 512;
    let ops, to = k;
    if (verb === 'add') {
      const bars = args[1] == null ? 4 : Number(args[1]);
      if (!Number.isInteger(bars) || bars < 1 || bars > 32) { push('err', S88L10n.t('ui-repl-engine-usage-section-add-bars-1-32-error')); return; }
      const cap = room ? E.captureScene(s, { at: k + 1, bars }) : [];
      ops = cap.length ? cap.concat(E.addSection(s, k + 1, cap[0].items[0].id, bars)) : []; to = k + 1;
    } else if (verb === 'copy') { ops = E.copySection(s, k); to = k + 1; }
    else if (verb === 'repeat') { ops = room ? E.ghostSection(s, k) : []; to = k + 1; }
    else if (verb === 'remove') {
      if (s.sections.length < 2) { push('err', S88L10n.t('ui-repl-engine-a-song-keeps-at-least-one-error')); return; }
      ops = E.removeSection(s, k); to = Math.min(k, s.sections.length - 2);
    } else if (verb === 'move') {
      const n = Number(args[1]);
      if (!Number.isInteger(n) || n < 1 || n > s.sections.length) { push('err', S88L10n.t('ui-repl-engine-usage-section-move-1-length-error', { length: String(s.sections.length) })); return; }
      if (n - 1 === k) { list(); return; }
      ops = E.moveSection(s, k, n - 1); to = n - 1;
    } else { push('err', S88L10n.t('ui-repl-engine-usage-section-section-add-bars-section-error', { value: String(/^\d+$/.test(verb) ? verb : '2') })); return; }
    if (!put(ops, S88L10n.t('ui-repl-engine-repl-section-value-label', { value: String(verb.toUpperCase()) }), push, full)) return;
    goTo(to);
    list();
    setLinks([['UNDO', 'undo']], push);
  }

  function help(topic, push) {
    if (topic === 'compose') {
      push('out', S88L10n.t('ui-repl-engine-compose-c4-e-g-b-a-notice'));
      push('out', S88L10n.t('ui-repl-engine-lengths-unit-1-16-then-c2-notice'));
      push('out', S88L10n.t('ui-repl-engine-edit-append-phrase-show-rows-style-notice'));
      push('out', S88L10n.t('ui-repl-engine-move-up-down-semi-oct-n-notice'));
      push('out', S88L10n.t('ui-repl-engine-scope-in-d-s-1-in-notice'));
      push('out', S88L10n.t('ui-repl-engine-cloud-cloud-c3-c4-c5-c6-notice'));
      push('out', S88L10n.t('ui-repl-engine-genres-genre-house-genre-tempo-120-notice'));
      push('out', S88L10n.t('ui-repl-engine-ramps-vel-40-110-pitch-c3-notice'));
      push('out', S88L10n.t('ui-repl-engine-cascade-cascade-4-step-2-every-notice'));
      push('out', S88L10n.t('ui-repl-engine-steps-slide-3-7-10-11-notice'));
      push('out', S88L10n.t('ui-repl-engine-subs-sub-12-15-c5-g4-notice'));
      push('out', S88L10n.t('ui-repl-engine-life-sub-0-15-c4-c6-notice'));
      push('out', S88L10n.t('ui-repl-engine-notes-that-decide-sub-1-play-notice'));
      push('out', S88L10n.t('ui-repl-engine-drums-drums-kick-x-snare-x-notice'));
      push('out', S88L10n.t('ui-repl-engine-mangles-mangle-mangle-acid-seed-7-notice'));
      push('out', S88L10n.t('ui-repl-engine-chords-chord-c-am-f-g-notice'));
      return;
    }
    if (topic === 'mix') {
      push('out', S88L10n.t('ui-repl-engine-mix-ls-tracks-scenes-presets-in-notice'));
      push('out', S88L10n.t('ui-repl-engine-tracks-track-add-mono-bass-track-notice'));
      push('out', S88L10n.t('ui-repl-engine-sections-section-section-add-8-section-notice'));
      push('out', S88L10n.t('ui-repl-engine-sound-preset-query-loads-a-sound-notice'));
      return;
    }
    if (topic === 'spl') {
      push('out', S88L10n.t('ui-repl-engine-spl-let-x-60-repeat-4-notice'));
push('out', S88L10n.t('ui-repl-engine-commands-song-bpm-value-128-song-notice', { value: String([...new Set(graphSpecs().map(r => r.cat.toLowerCase()))].join(' ')) }));
      return;
    }
    const N = root.S88Menu, here = N && (topic === 'menu' ? '' : /[>]/.test(topic) || !graphSpecs().some(r => r.cat.toLowerCase() === topic || r.cmd.toLowerCase() === topic) ? N.find(topic) : null);
    if (topic && here != null) { // (a place in the menu tree: what is under it, and what is there, as it stands)
      const c = N.at(topic); if (c) { push('out', c.path + (c.text ? ' · ' + c.text : '')); push('out', '  ' + [c.about, argWords({ ...c, choices: c.choices, type: '' }), c.command, c.enabled ? '' : 'Not now: ' + c.why].filter(Boolean).join(' · ')); return; }
      const rows = N.list(topic === 'menu' ? '' : topic), places = rows.filter(x => x.kind === 'menu'), own = rows.filter(x => x.kind !== 'menu');
      push('out', (here || 'MENU') + (places.length ? ': ' + places.map(x => x.name).join(' · ') : ''));
      own.slice(0, 40).forEach(x => { const v = N.at(x.path); push('out', '  ' + x.name + (v && v.text ? ' · ' + v.text : '') + (v && v.command ? ' · ' + v.command : '')); }); if (own.length > 40) push('out', S88L10n.t('ui-repl-engine-and-value-more-notice', { value: String((own.length - 40)) }));
      return;
    }
    if (topic && root.S88C && graphSpecs().length) { // (a command, a family of them, or a word to look for: from the graph)
      const C = root.S88C, rows = graphSpecs(), one = rows.find(r => r.cmd.toLowerCase() === topic);
      if (one) {
        const x = C.info(one.cmd); push('out', one.cmd + ' · ' + x.label + ' · ' + x.tip); if (x.menu) push('out', S88L10n.t('ui-repl-engine-in-the-menu-menu-notice', { menu: String(x.menu) }));
        for (const a of x.args) push('out', S88L10n.t('ui-repl-engine-name-value-yes-may-be-left-notice', { name: String(a.name), value: (a.optional) ? 'yes' : 'no', value2: String([argWords(a), a.tip, a.now != null ? 'now ' + a.now : ''].filter(Boolean).join(' · ')) }));
        if (x.enabled === false && !x.example && x.why) push('out', S88L10n.t('ui-repl-engine-not-now-why-notice', { why: String(x.why) }));
        return;
      }
      const hits = rows.filter(r => r.cat.toLowerCase() === topic), list = hits.length ? hits : rows.filter(r => (r.cmd + ' ' + r.label + ' ' + r.desc).toLowerCase().includes(topic));
      if (list.length) { list.slice(0, 24).forEach(r => push('out', r.syntax + ' · ' + r.desc)); if (list.length > 24) push('out', S88L10n.t('ui-repl-engine-and-value-more-help-with-a-notice', { value: String((list.length - 24)) })); return; }
      push('err', S88L10n.t('ui-repl-engine-nothing-about-topic-try-help-or-error', { topic: String(topic) })); return;
    }
    push('out', S88L10n.t('ui-repl-engine-stellate-88-console-value-notice', { value: String(prompt()) }));
    push('out', S88L10n.t('ui-repl-engine-scope-in-d-s-1-in-notice-2'));
    push('out', S88L10n.t('ui-repl-engine-compose-c4-e-g-c5-b4-notice'));
    push('out', S88L10n.t('ui-repl-engine-session-play-stop-bpm-n-key-notice'));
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
    if (a === 'open') { if (w[1]) host.setActiveTrack(Number(w[1]) - 1); if (host.go) host.go('room:recording'); return S88L10n.t('ui-repl-engine-the-recordings-notice'); }
    const t = host.activeTrack(), clips = () => (song().tracks[t] || {}).clips || [], l = clips(); if (!l.length) throw new Error(S88L10n.t('ui-repl-engine-this-track-has-no-recordings-error'));
    if (a === 'list') return l.map((c, i) => (i + 1) + ' ' + (c.name || ((TK && TK.info(c.media)) || {}).name || 'clip') + ', bar ' + r2(c.at / 16 + 1)).join(' · ');
    const usage = CMD_SPECS.find(q => q.cmd === 'clip').syntax, k = Number(a) - 1, c = l[k], v = String(w[1] || '').toLowerCase(), to = String(w[2] || ''), x = Number(w[2]); if (!c) throw new Error(S88L10n.t('ui-repl-engine-usage-usage-error', { usage: String(usage) })); if (c.comp) throw new Error(S88L10n.t('ui-repl-engine-clip-a-is-made-of-takes-error', { a: String(a) }));
    const need = (lo, hi) => { if (!to || !Number.isFinite(x) || x < lo || x > hi) throw new Error(S88L10n.t('ui-repl-engine-v-wants-a-number-from-lo-error', { v: String(v), lo: String(lo), hi: String(hi) })); return x; };
    const run = (id, args) => { const n = root.S88Doc.errors.length; if (C.exec(id, { k, ...args }, { at: { track: t } }) === false) throw new Error(root.S88Doc.errors.length > n ? root.S88Doc.errors[root.S88Doc.errors.length - 1] : C.whyNot(id, { k, ...args }) || S88L10n.t('ui-repl-engine-that-can-t-be-done-here-error')); };
    /** what the recording says of itself: its attacks inside this clip, and its tempo */
    const heard = async () => { const q = await TK.heard(c.media), at = clips().indexOf(c); if (at !== k) throw new Error(S88L10n.t('ui-repl-engine-the-clip-changed-try-again-error')); const G = K.geo(c, { rate: id => TK.info(id).rate, len: id => TK.info(id).frames }, K.clock(song(), root.S88.tempoMap ? root.S88.tempoMap(song()) : null)); return { ...q, hits: TK.inside(G, q.hits) }; };
    if (v === 'gain') run('clip.set', { set: { gain: need(-60, 24) } }); else if (v === 'pitch') run('clip.set', { set: { pitch: need(-48, 48) } }); else if (v === 'loops') run('clip.set', { set: { loops: Math.round(need(1, 64)) } });
    else if (v === 'rev') run('clip.reverse'); else if (v === 'mute') run('clip.mute'); else if (v === 'delete') run('clip.remove');
    else if (v === 'mode') { const m = to.toUpperCase(); if (!['BEATS', 'TONES', 'TEXTURE', 'FULL', 'REPITCH'].includes(m)) throw new Error(S88L10n.t('ui-repl-engine-the-modes-are-beats-tones-texture-error')); run('clip.set', { set: { mode: m } }); }
    else if (v === 'move') run('clip.move', { at: (need(1, 9999) - 1) * 16 }); else if (v === 'split') run('clip.split', { at: (need(1, 9999) - 1) * 16 });
    else if (v === 'tempo' && to === 'find') { const q = await heard(); if (!q.tempo) throw new Error(S88L10n.t('ui-repl-engine-it-has-no-steady-tempo-error')); run('clip.fit', { bpm: q.tempo.bpm, down: q.tempo.down, hits: q.hits }); return 'Clip ' + a + ': ' + q.tempo.bpm.toFixed(1) + ' BPM' + (q.tempo.sure < 0.4 ? ', not sure' : '') + '.'; }
    else if (v === 'tempo') run('clip.fit', { bpm: need(M().BPM_MIN, M().BPM_MAX) }); else if (v === 'straighten') run('clip.straighten', { hits: (await heard()).hits }); else throw new Error(S88L10n.t('ui-repl-engine-usage-usage-error', { usage: String(usage) }));
    return 'Clip ' + a + ': ' + v + (to ? ' ' + to : '') + '.';
  }
  async function runSingle(line, push, allAliases) {
    if (!line) return { prefill: null, adjust: null };

    // History expansion !N
    if (/^!\d+$/.test(line)) {
      const idx = Number(line.slice(1)) - 1;
      if (hist[idx] && hist[idx] !== line) { line = hist[idx]; push('out', '→ ' + line); }
      else { push('err', S88L10n.t('ui-repl-engine-no-history-item-line-error', { line: String(line) })); return { prefill: null, adjust: null }; }
    }
    // Numbered suggestion link 1..9
    if (/^[1-9]$/.test(line)) {
      const lk = links[Number(line) - 1];
      if (lk) { line = lk.line; push('out', '→ ' + line); }
      else { push('err', S88L10n.t('ui-repl-engine-no-suggestion-line-error', { line: String(line) })); return { prefill: null, adjust: null }; }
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
      if (cmd === 'genre') { // (genre-book.js)
        if (!host.genres) push('err', S88L10n.t('ui-repl-engine-genres-are-not-loaded-error')); else await host.genres(restStr, push, setLinks);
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
          if (!m) push('err', S88L10n.t('ui-repl-engine-usage-alias-name-command-error'));
          else {
            ownAliases[m[1]] = m[2];
            try { localStorage.setItem(ALIAS_KEY, JSON.stringify(ownAliases)); } catch (e) {}
            push('out', S88L10n.t('ui-repl-engine-alias-saved-value-value2-notice', { value: String(m[1]), value2: String(m[2]) }));
          }
        }
        return { prefill: null, adjust: null };
      }
      if (cmd === 'where') {
        const w = where();
        if (!w) { push('out', S88L10n.t('ui-repl-engine-no-tracks-notice')); return { prefill: null, adjust: null }; }
        push('out', S88L10n.t('ui-repl-engine-value-value2-bpm-value22-value222-value2222-notice', { value: String(prompt()), value2: String((w.s.bpm || 120)), value22: String(KEY_NAMES[w.s.key || 0]), value222: String((w.s.scale || 'MAJOR')), value2222: String(w.pat ? S88L10n.t('ui-repl-engine-length-notes-notice', { length: String((w.pat.notes || []).length) }) : S88L10n.t('ui-repl-engine-no-pattern-notice-2')) }));
        return { prefill: null, adjust: { kind: 'track', track: w.ti } };
      }
      if (cmd === 'in') {
        if (!args.length) {
          push('err', S88L10n.t('ui-repl-engine-usage-in-track-s-n-m-error'));
          return { prefill: null, adjust: null };
        }
        const s = song();
        const parsed = parseInArgs(args);
        if (parsed.root) {
          ctxPath = [];
          push('out', S88L10n.t('ui-repl-engine-returned-to-song-root-value-notice', { value: String(prompt()) }));
          return { prefill: null, adjust: { kind: 'track', track: trackIdx() } };
        }
        let ti = null;
        if (parsed.trackTokens.length) {
          const tq = parsed.trackTokens.join(' ');
          ti = findTrack(tq);
          if (ti < 0) {
            push('err', S88L10n.t('ui-repl-engine-no-track-matching-tq-error', { tq: String(tq) }));
            return { prefill: null, adjust: null };
          }
        }
        if (parsed.sec != null) {
          const secs = (s && s.sections) || [];
          if (parsed.sec < 0 || parsed.sec >= secs.length) {
            push('err', S88L10n.t('ui-repl-engine-no-section-value-song-has-length-error', { value: String((parsed.sec + 1)), length: String(secs.length), value2: (secs.length === 1) ? 'yes' : 'no' }));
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
            push('err', S88L10n.t('ui-repl-engine-no-pattern-pat-tok-error', { patTok: String(parsed.patTok) }));
            return { prefill: null, adjust: null };
          }
          patIdxVal = p;
        }
        if (ti == null && parsed.sec == null && parsed.measures == null && patIdxVal == null) {
          push('err', S88L10n.t('ui-repl-engine-usage-in-track-s-n-m-error'));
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
        push('out', S88L10n.t('ui-repl-engine-entered-desc-notice', { desc: String(desc) }));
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
          push('out', S88L10n.t('ui-repl-engine-exited-to-root-value-notice', { value: String(prompt()) }));
          return { prefill: null, adjust: { kind: 'track', track: trackIdx() } };
        }
        if (!ctxPath.length) {
          push('out', S88L10n.t('ui-repl-engine-already-at-song-root-value-notice', { value: String(prompt()) }));
          return { prefill: null, adjust: { kind: 'track', track: trackIdx() } };
        }
        const popped = ctxPath.pop();
        const remSec = entryOf('section');
        const remTr = entryOf('track');
        if (remSec) host.setSelectedSec(remSec.i);
        if (remTr) host.setActiveTrack(remTr.i);
        push('out', S88L10n.t('ui-repl-engine-left-value-now-at-value2-notice', { value: String(describeCtxEntry(popped)), value2: String(prompt()) }));
        return { prefill: null, adjust: { kind: 'track', track: trackIdx() } };
      }
      if (cmd === 'ls') {
        const s = song();
        const what = (args[0] || 'tracks').toLowerCase();
        if (what === 'scenes') {
          (s.scenes || []).forEach((sc, i) => push('out', S88L10n.t('ui-repl-engine-i-value-value2-b-notice', { i: String(i), value: String((sc.name || 'Scene')), value2: String((sc.bars || 4)) })));
        } else if (what === 'presets') {
          const list = getPresetList();
          push('out', list.length ? (list.slice(0, 30).map(p => p.name).join(' · ') + (list.length > 30 ? ' … (' + list.length + ' total)' : '')) : S88L10n.t('ui-repl-engine-loading-presets-try-again-in-a-notice'));
        } else {
          push('out', S88L10n.t('ui-repl-engine-value-bpm-value2-value22-length-sections-notice', { value: String((s.bpm || 120)), value2: String(KEY_NAMES[s.key || 0]), value22: String((s.scale || 'MAJOR')), length: String((s.sections || []).length) }));
          (s.tracks || []).forEach((t, i) => {
            const mark = i === trackIdx() ? '▸ ' : '  ';
            push('out', S88L10n.t('ui-repl-engine-value-value2-vol-value22-value222-yes-notice', { value: String(mark + (i + 1)), value2: String((t.name || 'T' + (i + 1))), value22: String(Math.round(t.level ?? 80)), value222: (t.mute) ? 'yes' : 'no', value2222: (t.solo) ? 'yes' : 'no' }));
          });
        }
        return { prefill: null, adjust: null };
      }
      if (cmd === 'play') { if (!host.isPlaying()) host.togglePlay(); push('out', S88L10n.t('ui-repl-engine-playing-notice')); return { prefill: null, adjust: { kind: 'tempo' } }; }
      if (cmd === 'stop') { if (host.isPlaying()) host.togglePlay(); push('out', S88L10n.t('ui-repl-engine-stopped-notice')); return { prefill: null, adjust: { kind: 'tempo' } }; }
      if (cmd === 'undo') {
        const undone = host.undo();
        push('out', undone ? (S88L10n.t('ui-repl-engine-undid-undone-notice', { undone: String(undone) })) : S88L10n.t('ui-repl-engine-nothing-to-undo-notice'));
        return { prefill: null, adjust: null };
      }
      if (cmd === 'redo') {
        const redone = host.redo();
        push('out', redone ? (S88L10n.t('ui-repl-engine-redid-redone-notice', { redone: String(redone) })) : S88L10n.t('ui-repl-engine-nothing-to-redo-notice'));
        return { prefill: null, adjust: null };
      }
      if (cmd === 'stats') {
        const st = (root.S88SplBridge && root.S88SplBridge.stats) ? root.S88SplBridge.stats() : {};
        push('out', S88L10n.t('ui-repl-engine-spl-runs-value-last-steps-value2-notice', { value: String((st.runs ?? 0)), value2: String((st.lastSteps ?? '?')), value22: String(((st.loadedLibs || []).length)) }));
        return { prefill: null, adjust: null };
      }
      if (cmd === 'bpm') {
        const b = M().bpmIn(Number(args[0]));
        if (!Number.isFinite(b)) { push('err', S88L10n.t('ui-repl-engine-usage-bpm-1-1000-error')); return { prefill: null, adjust: { kind: 'tempo' } }; }
        host.dispatch([O().set(['bpm'], b)], 'REPL BPM ' + b);
        push('out', S88L10n.t('ui-repl-engine-tempo-set-to-b-bpm-notice', { b: String(b) }));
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
        } else if (args.length) { push('err', S88L10n.t('ui-repl-engine-usage-tempo-bar-bpm-line-hold-error')); return { prefill: null, adjust: { kind: 'tempo' } }; }
        const n = song();
        push('out', ((n.tempo || []).map(p => 'bar ' + (p.bar + 1) + ' ' + p.bpm + ' ' + (p.to || 'HOLD')).join(' · ') || S88L10n.t('ui-repl-engine-one-tempo-bpm-bpm-notice', { bpm: String(n.bpm) })) + (n.swell ? ' · swell ' + n.swell : ''));
        return { prefill: null, adjust: { kind: 'tempo' } };
      }
      if (cmd === 'clip' || cmd === 'clips') {
        try { push('out', await clipWords(args)); } catch (e) { push('err', e.message); }
        return { prefill: null };
      }
      if (cmd === 'export') {
        const X = root.S88ExportPage;
        if (!X) { push('err', S88L10n.t('ui-repl-engine-export-is-not-loaded-error')); return { prefill: null }; }
        if (args[0] === 'stop') { root.S88C.exec('song.exportStop'); push('out', S88L10n.t('ui-repl-engine-stopping-notice')); return { prefill: null }; }
        const c = X.command(args);
        if (c.error) { push('err', c.error); return { prefill: null }; }
        push('out', S88L10n.t('ui-repl-engine-exporting-export-stop-gives-up-notice'));
        startExport(c.o, line => push('out', line));
        return { prefill: null };
      }
      if (cmd === 'swing') {
        const sw = clamp(Math.round(Number(args[0])), 50, 75);
        if (!Number.isFinite(sw)) { push('err', S88L10n.t('ui-repl-engine-usage-swing-50-75-error')); return { prefill: null, adjust: { kind: 'tempo' } }; }
        host.dispatch([O().set(['swing'], sw)], 'REPL SWING ' + sw);
        push('out', S88L10n.t('ui-repl-engine-swing-set-to-sw-notice', { sw: String(sw) }));
        return { prefill: null, adjust: { kind: 'tempo' } };
      }
      if (cmd === 'master') {
        const mv = clamp(Math.round(Number(args[0])), 0, 100);
        if (!Number.isFinite(mv)) { push('err', S88L10n.t('ui-repl-engine-usage-master-0-100-error')); return { prefill: null, adjust: { kind: 'master' } }; }
        host.dispatch([O().set(['master'], mv)], 'REPL MASTER ' + mv);
        push('out', S88L10n.t('ui-repl-engine-master-output-set-to-mv-notice', { mv: String(mv) }));
        return { prefill: null, adjust: { kind: 'master' } };
      }
      if (cmd === 'bars') {
        const nb = clamp(Math.round(Number(args[0])), 1, 32);
        const s = song();
        const k = secIdx();
        if (!Number.isFinite(nb) || !s || !s.sections || !s.sections[k]) {
          push('err', S88L10n.t('ui-repl-engine-usage-bars-1-32-error'));
          return { prefill: null, adjust: { kind: 'tempo' } };
        }
        host.dispatch([O().set(['sections', k, 'bars'], nb)], 'REPL BARS ' + nb);
        push('out', S88L10n.t('ui-repl-engine-section-value-length-set-to-nb-notice', { value: String((k + 1)), nb: String(nb) }));
        return { prefill: null, adjust: { kind: 'tempo' } };
      }
      if (cmd === 'meter') {
        const s = song();
        const raw = restStr.trim();
        if (!raw || raw === 'show') {
          const cur = (s && s.meter) ? s.meter : { num: 4, den: 4 };
          const barSt = Math.max(1, Math.round(cur.num * (16 / cur.den)));
          push('out', S88L10n.t('ui-repl-engine-time-signature-num-den-bar-st-notice', { num: String(cur.num), den: String(cur.den), barSt: String(barSt) }));
          return { prefill: null, adjust: { kind: 'tempo' } };
        }
        const m = raw.match(/^(\d+)\s*\/\s*(\d+)$/);
        const allowedDen = [1, 2, 4, 8, 16];
        if (!m || !allowedDen.includes(Number(m[2]))) {
          push('err', S88L10n.t('ui-repl-engine-usage-meter-1-32-1-2-error'));
          return { prefill: null, adjust: { kind: 'tempo' } };
        }
        const num = clamp(Number(m[1]), 1, 32);
        const den = Number(m[2]);
        const barSt = Math.max(1, Math.round(num * (16 / den)));
        host.dispatch([O().set(['meter'], { num, den })], 'REPL METER ' + num + '/' + den);
        push('out', S88L10n.t('ui-repl-engine-time-signature-set-to-num-den-notice', { num: String(num), den: String(den), barSt: String(barSt) }));
        return { prefill: null, adjust: { kind: 'tempo' } };
      }
      if (cmd === 'len') {
        const w = where();
        if (!w || !w.pat) {
          push('err', S88L10n.t('ui-repl-engine-no-active-pattern-error'));
          return { prefill: null, adjust: null };
        }
        if (!args.length || args[0] === 'show') {
          push('out', S88L10n.t('ui-repl-engine-pattern-length-value-steps-notice', { value: String(Math.max(1, w.pat.len || 16)) }));
          return { prefill: null, adjust: { kind: 'phrase', track: w.ti } };
        }
        const nLen = Math.round(Number(args[0]));
        if (!Number.isFinite(nLen) || nLen < 1 || nLen > 256) {
          push('err', S88L10n.t('ui-repl-engine-usage-len-1-256-error'));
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
        push('out', S88L10n.t('ui-repl-engine-pattern-length-set-to-n-len-notice', { nLen: String(nLen), value: (forked) ? 'yes' : 'no' }));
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
          push('err', S88L10n.t('ui-repl-engine-usage-euclid-hits-steps-16-pitch-error'));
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
        }), S88L10n.t('ui-repl-engine-repl-euclid-n-hits-n-steps-label', { nHits: String(nHits), nSteps: String(nSteps) }));
        if (!res.ok) { push('err', res.error); return { prefill: null, adjust: null }; }
        if (host.hearNotes && notes.length) host.hearNotes(w.ti, notes.slice(0, 8));
        const mask = Array.from({ length: Math.min(nSteps, 32) }, (_, i) => idxList.includes(i) ? 'X' : '.').join('');
        push('out', S88L10n.t('ui-repl-engine-euclid-n-hits-n-steps-on-notice', { nHits: String(nHits), nSteps: String(nSteps), value: String(formatScope(w)), value2: (res.forked) ? 'yes' : 'no', mask: String(mask) }));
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
        if (idx < 0) { push('err', S88L10n.t('ui-repl-engine-usage-key-c-b-scale-error')); return { prefill: null, adjust: { kind: 'harmony' } }; }
        const ops = [O().set(['key'], idx)];
        const sc = args.slice(1).join(' ').toUpperCase();
        const any = sc && scaleRead(args.slice(1).join(' '));
        if (any) ops.push(...any);
        else if (sc) { push('err', S88L10n.t('ui-repl-engine-no-such-scale-value-error', { value: String(args.slice(1).join(' ')) })); return { prefill: null, adjust: { kind: 'harmony' } }; }
        host.dispatch(ops, 'REPL KEY ' + KEY_NAMES[idx]);
        push('out', S88L10n.t('ui-repl-engine-key-set-to-idx-value-notice', { idx: String(KEY_NAMES[idx]), value: String(sc ? ' ' + sc : '') }));
        return { prefill: null, adjust: { kind: 'harmony' } };
      }
      if (cmd === 'scale') {
        const sc = restStr.toUpperCase();
        const any = scaleRead(restStr);
        if (!any) { push('err', root.S88Scale ? root.S88Scale.read(restStr, song()).error : S88L10n.t('ui-repl-engine-scales-value-error', { value: String(SCALE_NAMES.join(', ')) })); return { prefill: null, adjust: { kind: 'harmony' } }; }
        host.dispatch(any, 'REPL SCALE ' + sc);
        push('out', S88L10n.t('ui-repl-engine-scale-set-to-sc-notice', { sc: String(sc) }));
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
        if (ti < 0) { push('err', S88L10n.t('ui-repl-engine-no-track-matching-rest-str-error', { restStr: String(restStr) })); return { prefill: null, adjust: null }; }
        host.setActiveTrack(ti);
        ctxPath = ctxPath.filter(x => x.kind !== 'track' && x.kind !== 'pattern').concat({ kind: 'track', i: ti });
        push('out', S88L10n.t('ui-repl-engine-active-track-value-value2-notice', { value: String((ti + 1)), value2: String((song().tracks[ti].name || 'Track')) }));
        return { prefill: null, adjust: { kind: 'track', track: ti } };
      }
      if (cmd === 'mute' || cmd === 'solo') {
        const ti = args[0] ? findTrack(args[0]) : trackIdx();
        const s = song();
        if (ti < 0 || !s.tracks[ti]) { push('err', S88L10n.t('ui-repl-engine-track-not-found-error')); return { prefill: null, adjust: null }; }
        const nextVal = s.tracks[ti][cmd] ? 0 : 1;
        host.dispatch([O().set(['tracks', ti, cmd], nextVal)], 'REPL ' + cmd.toUpperCase());
        push('out', S88L10n.t('ui-repl-engine-value-cmd-value2-yes-on-no-notice', { value: String((s.tracks[ti].name || ('T' + (ti + 1)))), cmd: String(cmd), value2: (nextVal) ? 'yes' : 'no' }));
        return { prefill: null, adjust: { kind: 'track', track: ti } };
      }
      if (cmd === 'vol') {
        const ti = args.length >= 2 ? findTrack(args[0]) : trackIdx();
        const v = clamp(Math.round(Number(args.length >= 2 ? args[1] : args[0])), 0, 100);
        if (ti < 0 || !Number.isFinite(v)) { push('err', S88L10n.t('ui-repl-engine-usage-vol-track-0-100-error')); return { prefill: null, adjust: null }; }
        host.dispatch([O().set(['tracks', ti, 'level'], v)], 'REPL VOL');
        push('out', S88L10n.t('ui-repl-engine-value-vol-v-notice', { value: String((song().tracks[ti].name || ('T' + (ti + 1)))), v: String(v) }));
        return { prefill: null, adjust: { kind: 'track', track: ti } };
      }
      if (cmd === 'pan') {
        const ti = args.length >= 2 ? findTrack(args[0]) : trackIdx();
        const p = clamp(Math.round(Number(args.length >= 2 ? args[1] : args[0])), -50, 50);
        if (ti < 0 || !Number.isFinite(p)) { push('err', S88L10n.t('ui-repl-engine-usage-pan-track-50-50-error')); return { prefill: null, adjust: null }; }
        host.dispatch([O().set(['tracks', ti, 'pan'], p)], 'REPL PAN');
        push('out', S88L10n.t('ui-repl-engine-value-pan-p-notice', { value: String((song().tracks[ti].name || ('T' + (ti + 1)))), p: String(p) }));
        return { prefill: null, adjust: { kind: 'track', track: ti } };
      }
      if (cmd === 'view') {
        const v = (args[0] || '').toLowerCase();
        if (!VIEWS.has(v)) { push('err', S88L10n.t('ui-repl-engine-views-value-error', { value: String([...VIEWS].join(', ')) })); return { prefill: null, adjust: null }; }
        host.setTab(v);
        push('out', S88L10n.t('ui-repl-engine-switched-to-value-room-notice', { value: String(v.toUpperCase()) }));
        return { prefill: null, adjust: null };
      }
      if (cmd === 'style') {
        const s = (args[0] || '').toLowerCase();
        if (s === 'notes' || s === 'intervals' || s === 'tracker') { style = s; push('out', S88L10n.t('ui-repl-engine-style-value-notice', { value: String(s.toUpperCase()) })); }
        else push('out', S88L10n.t('ui-repl-engine-current-style-value-use-notes-intervals-notice', { value: String(style.toUpperCase()) }));
        return { prefill: null, adjust: { kind: 'phrase', track: trackIdx() } };
      }
      if (cmd === 'unit') {
        const t = (args[0] || '').toLowerCase(), m = /^1\/(1|2|4|8|16)$/.exec(t);
        if (t && !m && t !== 'off') { push('err', S88L10n.t('ui-repl-engine-usage-unit-1-1-1-2-error')); return { prefill: null, adjust: null }; }
        if (t) unit = m ? 16 / Number(m[1]) : 0;
        push('out', unit ? S88L10n.t('ui-repl-engine-each-note-you-write-is-1-notice', { value: String(16 / unit), value2: (style === 'tracker') ? 'yes' : 'no' })
          : S88L10n.t('ui-repl-engine-no-unit-a-bar-is-shared-notice'));
        return { prefill: null, adjust: null };
      }
      if (cmd === 'gate') {
        const g = args.length ? Number(String(args[0]).replace(/%$/, '')) : gate;
        if (!Number.isInteger(g) || g < 5 || g > 100) { push('err', S88L10n.t('ui-repl-engine-usage-gate-5-100-100-a-error')); return { prefill: null, adjust: null }; }
        gate = g;
        push('out', S88L10n.t('ui-repl-engine-each-note-you-write-sounds-for-notice', { value: String(gate === 100 ? S88L10n.t('ui-repl-engine-its-whole-length-notice') : S88L10n.t('ui-repl-engine-gate-of-its-length-notes-already-notice', { gate: String(gate) })) }));
        return { prefill: null, adjust: null };
      }
      if (cmd === 'show') {
        const w = where();
        if (!w) { push('err', S88L10n.t('ui-repl-engine-no-active-track-error')); return { prefill: null, adjust: null }; }
        const sc = readScopedNotes(w);
        if (sc.error) { push('err', sc.error); return { prefill: null, adjust: null }; }
        const txt = formatPat(w);
        push('out', formatScope(w) + ' (' + style + '): ' + txt);
        return { prefill: w.drum ? null : ('= ' + txt), adjust: { kind: 'phrase', track: w.ti } };
      }
      if (cmd === 'rows') {
        const w = where();
        if (!w || !PH()) { push('err', S88L10n.t('ui-repl-engine-no-active-pattern-error')); return { prefill: null, adjust: null }; }
        const sc = readScopedNotes(w);
        if (sc.error) { push('err', sc.error); return { prefill: null, adjust: null }; }
        PH().rows(wholeSteps(sc.notes), { key: w.s.key || 0, from: 0, steps: Math.max(16, sc.steps || 16) }).forEach(r => push('out', r));
        return { prefill: null, adjust: { kind: 'phrase', track: w.ti } };
      }
      if (cmd === 'hear') {
        const w = where();
        if (!w) { push('err', S88L10n.t('ui-repl-engine-nothing-to-hear-error')); return { prefill: null, adjust: null }; }
        const sc = readScopedNotes(w);
        if (sc.error || !(sc.notes || []).length) { push('err', sc.error || S88L10n.t('ui-repl-engine-nothing-to-hear-error')); return { prefill: null, adjust: null }; }
        if (host.hearNotes) host.hearNotes(w.ti, sc.notes);
        push('out', S88L10n.t('ui-repl-engine-auditioning-value-notice', { value: String(formatScope(w)) }));
        return { prefill: null, adjust: { kind: 'phrase', track: w.ti } };
      }
      if (cmd === 'abc') {
        const w = where();
        if (!w || !ABC()) { push('err', S88L10n.t('ui-repl-engine-abc-engine-unavailable-error')); return { prefill: null, adjust: null }; }
        if (!restStr) {
          const sc = readScopedNotes(w);
          if (sc.error) { push('err', sc.error); return { prefill: null, adjust: null }; }
          const scopedPat = { name: (sc.pat && sc.pat.name) || 'A', len: sc.steps, notes: sc.notes };
          const out = ABC().patternToAbc(scopedPat, { title: formatScope(w), key: w.s.key || 0, minor: /MIN/i.test(w.s.scale || ''), bpm: w.s.bpm || 120 });
          out.split('\n').forEach(l => push('out', l));
        } else {
          const parsed = ABC().abcToPattern(restStr.includes('K:') ? restStr : ('X:1\nM:4/4\nL:1/16\nK:' + KEY_NAMES[w.s.key || 0] + '\n' + restStr));
          if (!parsed || !parsed.notes || !parsed.notes.length) { push('err', S88L10n.t('ui-repl-engine-could-not-parse-abc-notes-error')); return { prefill: null, adjust: null }; }
          if (!writeNotes(w, parsed.notes, S88L10n.t('ui-repl-engine-repl-abc-import-label'))) { push('err', S88L10n.t('ui-repl-engine-could-not-import-abc-into-active-error')); return { prefill: null, adjust: null }; }
          push('out', S88L10n.t('ui-repl-engine-imported-length-notes-from-abc-into-notice', { length: String(parsed.notes.length), value: String(formatScope(w)) }));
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
        if (!PH()) push('err', S88L10n.t('ui-repl-engine-phrase-tools-not-loaded-error'));
        else if (cmd === 'cloud') cloudCmd(args, push); else if (cmd === 'cascade') cascadeCmd(args, push); else rampCmd(cmd, args, push);
        return { prefill: null, adjust: { kind: 'phrase', track: trackIdx() } };
      }
      if (cmd === 'cutoff') { cutoffCmd(args, push); return { prefill: null, adjust: { kind: 'phrase', track: trackIdx() } }; }
      if (cmd === 'drums') { drumsCmd(args, push); return { prefill: null, adjust: { kind: 'phrase', track: trackIdx() } }; }
      if (cmd === 'mangle') { mangleCmd(args, push); return { prefill: null, adjust: { kind: 'phrase', track: trackIdx() } }; }
      if (cmd === 'sub') { subCmd(restStr, push); return { prefill: null, adjust: { kind: 'phrase', track: trackIdx() } }; }
      if (cmd === 'copy') {
        const w = where();
        if (!w) { push('err', S88L10n.t('ui-repl-engine-no-pattern-error')); return { prefill: null, adjust: null }; }
        const sc = readScopedNotes(w);
        if (sc.error) { push('err', sc.error); return { prefill: null, adjust: null }; }
        clipboard = (sc.notes || []).map(x => Object.assign({}, x));
        push('out', S88L10n.t('ui-repl-engine-copied-length-notes-from-value-notice', { length: String(clipboard.length), value: String(formatScope(w)) }));
        return { prefill: null, adjust: { kind: 'phrase', track: w.ti } };
      }
      if (cmd === 'paste') {
        const w = where();
        if (!w || !clipboard) { push('err', S88L10n.t('ui-repl-engine-nothing-in-clipboard-error')); return { prefill: null, adjust: null }; }
        if (!writeNotes(w, clipboard, S88L10n.t('ui-repl-engine-repl-paste-label'))) { push('err', S88L10n.t('ui-repl-engine-could-not-paste-into-active-scope-error')); return { prefill: null, adjust: null }; }
        push('out', S88L10n.t('ui-repl-engine-pasted-length-notes-into-value-notice', { length: String(clipboard.length), value: String(formatScope(w)) }));
        return { prefill: null, adjust: { kind: 'phrase', track: w.ti } };
      }
      if (cmd === 'del' || cmd === 'clearpat') {
        const w = where();
        if (!w) { push('err', S88L10n.t('ui-repl-engine-no-pattern-error')); return { prefill: null, adjust: null }; }
        const res = applyScopedEdit(w, ctx => ({ notes: [], len: ctx.workLen }), S88L10n.t('ui-repl-engine-repl-clear-label'));
        if (!res.ok) { push('err', res.error); return { prefill: null, adjust: null }; }
        push('out', S88L10n.t('ui-repl-engine-cleared-value-value2-yes-isolated-no-notice', { value: String(formatScope(w)), value2: (res.forked) ? 'yes' : 'no' }));
        return { prefill: null, adjust: { kind: 'phrase', track: w.ti } };
      }
      if (cmd === 'add' && /^\d+$/.test(args[0] || '')) {
        const w = where();
        if (!w) { push('err', S88L10n.t('ui-repl-engine-no-active-track-error')); return { prefill: null, adjust: null }; }
        const midi = clamp(Number(args[0]), 0, 127);
        const res = applyScopedEdit(w, ctx => {
          const span = Math.max(1, ctx.stepHi - ctx.stepLo);
          const next = ctx.inside.slice();
          next.push({ s: ctx.stepLo + (next.length % span), n: midi, l: 2, v: 100 });
          return { notes: next, len: ctx.workLen };
        }, S88L10n.t('ui-repl-engine-repl-add-midi-label', { midi: String(midi) }));
        if (!res.ok) { push('err', res.error); return { prefill: null, adjust: null }; }
        if (host.previewNote) host.previewNote(w.ti, midi, 260);
        push('out', S88L10n.t('ui-repl-engine-added-midi-midi-to-value-notice', { midi: String(midi), value: String(formatScope(w)) }));
        return { prefill: null, adjust: { kind: 'phrase', track: w.ti } };
      }
      if (cmd === 'chord') {
        const s = song(), k = secIdx(), sec = s.sections && s.sections[k], sc = sec && (s.scenes || []).find(x => x.id === sec.scene);
        const pi = (s.progs || []).findIndex(p => sc && p.id === sc.prog), harmony = { prefill: null, adjust: { kind: 'harmony' } };
        if (pi < 0) { push('err', S88L10n.t('ui-repl-engine-active-scene-has-no-chord-progression-error')); return harmony; }
        const Ch = root.S88Chords, bar = root.S88Piece ? root.S88Piece.metre(s).bar / 4 : 4, was = s.progs[pi].chords;
        // (with nothing after it: the chords as they are, ready to be changed)
        if (!restStr.trim()) { const line = Ch.write(was, s, { bar }); push('out', line || S88L10n.t('ui-repl-engine-no-chords-yet-try-chord-c-notice')); return { prefill: 'chord ' + line, adjust: { kind: 'harmony' } }; }
        const parsed = Ch.read(restStr, s, { bar });
        if (parsed.error || !parsed.chords.length) { push('err', parsed.error || S88L10n.t('ui-repl-engine-try-chord-c-am-f-g-error')); return harmony; }
        const next = Ch.keep(parsed.chords, was, s);
        host.dispatch([O().set(['progs', pi, 'chords'], next)], 'REPL CHORDS');
        push('out', S88L10n.t('ui-repl-engine-length-value-yes-chord-no-chords-notice', { length: String(next.length), value: (next.length === 1) ? 'yes' : 'no', bars: String(parsed.bars), value2: (parsed.bars === 1) ? 'yes' : 'no', value22: String(Ch.write(next, s, { bar })) }));
        return { prefill: null, adjust: { kind: 'harmony' } };
      }
      if (cmd === 'preset') {
        if (!restStr) { push('err', S88L10n.t('ui-repl-engine-usage-preset-name-error')); return { prefill: null, adjust: null }; }
        const list = getPresetList();
        const q = restStr.toLowerCase();
        const hit = (host.presetNamed && host.presetNamed(restStr)) || list.find(p => String(p.name || '').toLowerCase() === q) || list.find(p => String(p.name || '').toLowerCase().includes(q));
        if (!hit) { push('err', S88L10n.t('ui-repl-engine-no-preset-matching-rest-str-error', { restStr: String(restStr) })); return { prefill: null, adjust: null }; }
        await host.applyPreset(trackIdx(), hit);
        push('out', S88L10n.t('ui-repl-engine-loaded-preset-name-value-notice', { name: String(hit.name), value: String((song().tracks[trackIdx()].name || 'Track')) }));
        return { prefill: null, adjust: { kind: 'track', track: trackIdx() } };
      }

      // Fallback: evaluate directly as real SPL in persistent session with live host!
      const sess = ensureSpl();
      if (!sess) { push('err', S88L10n.t('ui-repl-engine-spl-runtime-not-ready-error')); return { prefill: null, adjust: null }; }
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
        else push('out', S88L10n.t('ui-repl-engine-ok-steps-steps-notice', { steps: String(res.steps) }));
        return { prefill: null, adjust: null };
      }
      // Try evaluating as a bare SPL expression (no `say` required)
      const isStmtErr = /WHAT IS|UNKNOWN/i.test(String(res.error || ''));
      if (isStmtErr && !looksLikeBlock && !line.includes('\n')) {
        const exprRes = await sess.run('say (' + line + ')');
        if (exprRes && exprRes.ok && exprRes.out && exprRes.out.length) {
          exprRes.out.forEach(o => push('out', o));
          return { prefill: null, adjust: null };
        }
      }
      const near = looksLikeBlock ? '' : nearestCmd(cmd, allAliases);
      if (near) {
        push('err', S88L10n.t('ui-repl-engine-unknown-command-cmd-did-you-mean-error', { cmd: String(cmd), near: String(near) }));
      } else {
        push('err', S88L10n.t('ui-repl-engine-line-line-error-error', { line: String(res.line), error: String(res.error) }));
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
    const allAliases = Object.assign({}, defaultAliases, ownAliases);
    const cmds = splitChainedCommands(raw);
    const hasUndoRedo = cmds.some(c => /^(?:undo|redo|u|r)$/i.test(c.split(/\s+/)[0] || ''));
    const fromHist = (cmds.length > 1 && !hasUndoRedo && host.historyLen) ? host.historyLen() : -1;
    let lastPrefill = null;
    let lastAdjust = null;
    for (const part of cmds) {
      const r = await runSingle(part, push, allAliases);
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
        ['c4 e g c5 | b4 g f d', S88L10n.t('ui-repl-engine-ascending-triad-step-down-tip')],
        ['[c4,e,g]@4 [f4,a,c5]@4', S88L10n.t('ui-repl-engine-held-block-chords-tip')],
        ['c4 ~ e4 g4 | a4 g4 e4 d4', S88L10n.t('ui-repl-engine-rhythm-with-rests-tip')],
        ['0 2 4 7 | 5 4 2 0', S88L10n.t('ui-repl-engine-scale-degrees-in-key-tip')],
        ['c4*4 e4(3,8)', 'Repeat (*n) & Euclidean (k,n)'],
        ['c4@2 d4 e4@2 f4 | g4@4', S88L10n.t('ui-repl-engine-mixed-note-durations-n-tip')],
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

    if (/^\s*genre\s/i.test(raw) && root.S88GenreBook) { // (genre-book.js)
      const sp = specMap.genre;
      return { help: { syntax: sp.syntax, cat: sp.cat, desc: sp.desc, example: sp.example, live: root.S88GenreBook.at || '' }, items: root.S88GenreBook.offerLine(raw.replace(/^\s*genre\s+/i, '')).map(i => ({ ...i, cat: 'GENRE' })) };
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
          live: exactSpec ? (S88L10n.t('ui-repl-engine-tab-completes-enter-runs-value-yes-notice', { value: (topSpec.takesArgs) ? 'yes' : 'no' })) : (hits.length + ' match' + (hits.length === 1 ? '' : 'es')),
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
      const a = args.find(x => x.name === (eq < 0 ? curArg : curArg.slice(0, eq))) || (args.length === 1 ? args[0] : null);
      baseHelp.live = a ? [a.name + ': ' + argWords(a), a.tip, a.now != null ? 'now ' + a.now : ''].filter(Boolean).join(' · ') : args.map(x => x.name).join(' · ');
      const word = v => typeof v === 'number' || typeof v === 'boolean' ? String(v) : JSON.stringify(String(v));
      if (eq < 0) return { help: baseHelp, items: rankItems(args.filter(x => !given.has(x.name)).map(x => ({ label: x.name + '=', insert: head + x.name + '=', cat: x.optional ? 'MAY' : 'ARG', desc: [argWords(x), x.tip].filter(Boolean).join(' · '), match: x.name })), curArg, 12) };
      const list = a && (a.type === 'bool' ? [true, false] : a.choices) || [];
      return { help: baseHelp, items: rankItems(list.map(c => { const o = c && typeof c === 'object' ? c : { value: c, label: String(c) }; return { label: o.label, insert: head + a.name + '=' + word(typeof o.value === 'number' && a.name === 'value' ? o.label : o.value), cat: 'VALUE', desc: spec.desc, match: o.label }; }), curArg.slice(eq + 1).replace(/^"|"$/g, ''), 12) };
    }
    if (rawCmd === 'preset') {
      const list = getPresetList();
      const q = argRest.trim();
      const hits = rankItems(list.map(p => ({
        label: String(p.name || ''),
        insert: 'preset ' + String(p.name || ''),
        cat: String(p.cat || 'PRESET'),
        desc: p.about || p.note ? String(p.about || p.note).slice(0, 60) : (p.cat ? p.cat + ' preset' : S88L10n.t('ui-repl-engine-load-preset-notice')),
        match: [p.name, p.cat, p.group].filter(Boolean).join(' '),
      })), q, 12);
      baseHelp.live = list.length ? (list.length + ' presets · target: ' + trName + (q ? (' · ' + hits.length + ' shown') : '')) : S88L10n.t('ui-repl-engine-loading-presets-notice');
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
          { label: S88L10n.t('ui-repl-engine-s-n-label'), insert: 'in s ', cat: 'CTX', desc: msg('repl-engine-enter-a-song-section-1-n'), match: 'section s' },
          { label: S88L10n.t('ui-repl-engine-m-a-b-label'), insert: 'in m ', cat: 'CTX', desc: msg('repl-engine-scope-to-measure-range-e-g'), match: 'measures m' },
          { label: S88L10n.t('ui-repl-engine-d-s-1-label'), insert: 'in d s 1', cat: 'SCOPE', desc: msg('repl-engine-example-drums-section-1'), match: 'd s 1 drums' },
          { label: S88L10n.t('ui-repl-engine-b-m-1-4-label'), insert: 'in b m 1-4', cat: 'SCOPE', desc: msg('repl-engine-example-bass-measures-1-4'), match: 'b m 1-4 bass' },
          { label: S88L10n.t('ui-repl-engine-b-s-4-m-1-4-label'), insert: 'in b s 4 m 1-4', cat: 'SCOPE', desc: msg('repl-engine-example-bass-section-4-measures-1'), match: 'b s 4 m 1-4' },
          { label: S88L10n.t('ui-repl-engine-pattern-label'), insert: 'in pattern ', cat: 'CTX', desc: msg('repl-engine-enter-a-pattern-on-active-track'), match: 'pattern' },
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
          label: p.name || (S88L10n.t('ui-repl-engine-p-i-label', { i: String(i) })),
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
        { label: S88L10n.t('ui-repl-engine-s-1-label'), insert: pfx + 's 1', cat: 'SEC', desc: msg('repl-engine-scope-to-section-1'), match: 's section 1' },
        { label: S88L10n.t('ui-repl-engine-m-1-4-label'), insert: pfx + 'm 1-4', cat: 'MEAS', desc: msg('repl-engine-scope-to-measures-1-4'), match: 'm measures 1-4' },
        { label: S88L10n.t('ui-repl-engine-section-label'), insert: pfx + 'section ', cat: 'SEC', desc: msg('repl-engine-scope-to-a-section'), match: 'section' },
        { label: S88L10n.t('ui-repl-engine-measures-label'), insert: pfx + 'measures ', cat: 'MEAS', desc: msg('repl-engine-scope-to-a-measure-range'), match: 'measures' },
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
      const opts = [['tracks', S88L10n.t('ui-repl-engine-list-all-tracks-with-vol-mute-tip')], ['scenes', S88L10n.t('ui-repl-engine-list-song-scenes-bar-lengths-tip')], ['presets', S88L10n.t('ui-repl-engine-list-first-30-available-presets-tip')]]
        .map(([k, d]) => ({ label: k, insert: 'ls ' + k, cat: 'LIST', desc: d, match: k }));
      baseHelp.live = trackList.length + ' tracks · ' + ((s && s.scenes) ? s.scenes.length : 0) + ' scenes';
      return { help: baseHelp, items: rankItems(opts, curArg, 8) };
    }
    if (rawCmd === 'help' && root.S88Menu) { // (down the menu tree: help Track > Sound > ...)
      const typed = raw.replace(/^\s*\S+\s*/, ''), cut = typed.lastIndexOf('>'), over = cut < 0 ? '' : typed.slice(0, cut), rows = cut < 0 ? null : root.S88Menu.list(over);
      if (rows) return { help: baseHelp, items: rankItems(rows.map(x => ({ label: x.name, insert: 'help ' + over.trim() + ' > ' + x.name, cat: x.kind === 'menu' ? 'MENU' : x.kind.toUpperCase(), desc: x.path, match: x.name })), typed.slice(cut + 1).trim(), 12) };
    }
    if (rawCmd === 'help') {
      const opts = [['menu', S88L10n.t('ui-repl-engine-everything-there-is-by-its-place-tip')], ['compose', S88L10n.t('ui-repl-engine-phrase-notation-abc-transforms-tip')], ['mix', 'Tracks, mute/solo/vol/pan & presets'], ['spl', 'SPL language & dot-commands']]
        .map(([k, d]) => ({ label: k, insert: 'help ' + k, cat: 'HELP', desc: d, match: k }));
      return { help: baseHelp, items: rankItems(opts, curArg, 8) };
    }
    if (rawCmd === 'style') {
      const opts = [['notes', S88L10n.t('ui-repl-engine-absolute-note-names-c4-e-g-tip')], ['intervals', S88L10n.t('ui-repl-engine-scale-degrees-0-2-4-7-tip')], ['tracker', S88L10n.t('ui-repl-engine-vertical-tracker-rows-tip')]]
        .map(([k, d]) => ({ label: k, insert: 'style ' + k, cat: 'STYLE', desc: d, match: k }));
      baseHelp.live = 'Current: ' + style.toUpperCase();
      return { help: baseHelp, items: rankItems(opts, curArg, 6) };
    }
    if (rawCmd === 'unit' || rawCmd === 'gate') {
      const opts = rawCmd === 'unit' ? [['1/4', S88L10n.t('ui-repl-engine-quarter-notes-tip')], ['1/8', S88L10n.t('ui-repl-engine-eighth-notes-tip')], ['1/16', S88L10n.t('ui-repl-engine-sixteenth-notes-tip')], ['1/2', S88L10n.t('ui-repl-engine-half-notes-tip')], ['1/1', S88L10n.t('ui-repl-engine-whole-bars-tip')], ['off', S88L10n.t('ui-repl-engine-share-the-bar-evenly-tip')]]
        : [['100', S88L10n.t('ui-repl-engine-full-length-tip')], ['75', 'A little apart'], ['50', 'Staccato'], ['25', S88L10n.t('ui-repl-engine-very-short-tip')]];
      baseHelp.live = 'Current: ' + (rawCmd === 'gate' ? gate + '%' : unit ? '1/' + 16 / unit : 'off');
      return { help: baseHelp, items: rankItems(opts.map(([v, d]) => ({ label: v, insert: rawCmd + ' ' + v, cat: rawCmd.toUpperCase(), desc: d, match: v })), curArg, 8) };
    }
    if (rawCmd === 'bpm') {
      const tempos = [['85', 'Hip-hop / Downtempo'], ['96', S88L10n.t('ui-repl-engine-boom-bap-groove-tip')], ['110', 'Midtempo / Speech'], ['120', 'Pop / Standard'], ['128', 'House / Dance'], ['140', 'Trap / Garage'], ['160', 'DnB / Fast']]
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
        ['Am F C G', S88L10n.t('ui-repl-engine-classic-a-minor-pop-tip')],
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
          ? [['1', S88L10n.t('ui-repl-engine-scale-step-2nd-tip')], ['2', 'Third'], ['3', 'Fourth'], ['4', 'Fifth'], ['-2', S88L10n.t('ui-repl-engine-third-down-tip')]]
          : [['1', 'Half-step'], ['2', S88L10n.t('ui-repl-engine-whole-tone-tip')], ['3', 'Minor 3rd'], ['4', 'Major 3rd'], ['5', 'Perfect 4th'], ['7', 'Perfect 5th'], ['12', 'Octave']];
      baseHelp.live = 'Target: ' + trName + ' · ' + (w && w.pat ? (w.pat.notes || []).length + ' notes' : 'no pattern');
      return { help: baseHelp, items: rankItems(vals.map(([v, d]) => ({ label: v, insert: rawCmd + ' ' + v, cat: 'SHIFT', desc: d, match: v })), curArg, 8) };
    }
    if (rawCmd === 'slide' || rawCmd === 'accent' || rawCmd === 'cutoff' || rawCmd === 'sub') {
      const pat = w && w.pat, flag = rawCmd === 'slide' ? 'g' : 'a';
      const forms = {
        slide: [['3 7 11', S88L10n.t('ui-repl-engine-slide-into-the-notes-on-these-tip')], ['all', S88L10n.t('ui-repl-engine-every-note-tip')], ['off', 'None']],
        accent: [['0 4 8 12', S88L10n.t('ui-repl-engine-accent-the-beats-tip')], ['0 3 6 10', S88L10n.t('ui-repl-engine-off-the-beat-tip')], ['all', S88L10n.t('ui-repl-engine-every-note-tip')], ['off', 'None']],
        cutoff: [['20 110', S88L10n.t('ui-repl-engine-open-across-the-pattern-tip')], ['110 20', 'Close'], ['20 110 20', 'Open, then close'], ['64', 'Hold'], ['off', 'Remove']],
        sub: [['12-15 = c5 g4 / ~', S88L10n.t('ui-repl-engine-last-beat-as-it-is-then-tip')], ['1 b', S88L10n.t('ui-repl-engine-show-variant-b-in-the-grid-tip')], ['1 add e5 d5', S88L10n.t('ui-repl-engine-one-more-variant-tip')], ['1 dup', S88L10n.t('ui-repl-engine-copy-the-one-shown-tip')], ['1 rep b 3', 'B three times before the next'], ['1 del b', 'Delete B'], ['1 keep', S88L10n.t('ui-repl-engine-back-to-plain-notes-tip')], ['0-15 c4-c6 life conway glider', S88L10n.t('ui-repl-engine-cells-that-live-by-a-rule-tip')], ['1 life seed 7', 'LIFE, from another seed'], ['1 type notes', S88L10n.t('ui-repl-engine-its-type-notes-links-or-life-tip')]],
      }[rawCmd];
      baseHelp.live = !pat ? S88L10n.t('ui-repl-engine-no-pattern-notice') : rawCmd === 'sub' ? ((pat.subs || []).map(subText).join(' | ') || S88L10n.t('ui-repl-engine-no-subs-yet-len-steps-notice', { len: String(pat.len) }))
        : rawCmd === 'cutoff' ? ((pat.lanes || []).some(l => l.dst === 'CUTOFF') ? S88L10n.t('ui-repl-engine-has-a-cutoff-lane-notice') : S88L10n.t('ui-repl-engine-no-cutoff-lane-yet-notice')) + ' · ' + pat.len + ' steps'
          : S88L10n.t('ui-repl-engine-on-now-value-notes-on-value2-notice', { value: String(([...new Set(pat.notes.filter(x => x[flag]).map(x => x.s))].join(' ') || 'none')), value2: String([...new Set(pat.notes.map(x => x.s))].slice(0, 24).join(' ')) });
      return { help: baseHelp, items: rankItems(forms.map(([v, d]) => ({ label: v, insert: rawCmd + ' ' + v, cat: rawCmd.toUpperCase(), desc: d, match: v })), argRest, 8) };
    }
    if (['cloud', 'vel', 'pitch', 'hold', 'cascade'].includes(rawCmd)) {
      const forms = {
        cloud: [['c3-c4 c5-c6 hits 4 12', S88L10n.t('ui-repl-engine-climbing-and-thickening-tip')], ['c3-c6 c4-c5 hits 12 3 vel 110 40', S88L10n.t('ui-repl-engine-closing-in-thinning-fading-tip')], ['c2-c4 low hold 1 4', S88L10n.t('ui-repl-engine-mostly-low-notes-lengthening-tip')], ['again', S88L10n.t('ui-repl-engine-another-draw-tip')]],
        vel: [['40 110', 'Louder'], ['110 40', 'Softer'], ['40 110 40', 'Swell'], ['40 110 slow', S88L10n.t('ui-repl-engine-most-of-it-late-tip')], ['100', S88L10n.t('ui-repl-engine-all-the-same-tip')]],
        pitch: [['c3 c5', 'Climb'], ['c5 c3 fast', 'Fall, quick at first'], ['c4 c5 g3', 'Up, then down']],
        hold: [['0.5 4', S88L10n.t('ui-repl-engine-short-to-long-tip')], ['4 0.5', S88L10n.t('ui-repl-engine-long-to-short-tip')], ['1/8', S88L10n.t('ui-repl-engine-all-eighths-tip')]],
        cascade: [['4 step 2 every 3 fade 20', 'Thirds, climbing away'], ['3 up 12 every 4', 'Octaves'], ['6 step 2 -1 every 3 2 1', 'Zigzag, speeding up'], ['4 step -1 every 2 on 0', S88L10n.t('ui-repl-engine-from-the-first-step-only-tip')]],
      }[rawCmd];
      baseHelp.live = rawCmd === 'cloud' ? scaleLive + (unit ? ' · unit 1/' + 16 / unit : '') : w && w.pat ? w.pat.notes.length + ' notes · ' + w.pat.len + ' steps' : S88L10n.t('ui-repl-engine-no-pattern-notice');
      return { help: baseHelp, items: rankItems(forms.map(([v, d]) => ({ label: v, insert: rawCmd + ' ' + v, cat: rawCmd.toUpperCase(), desc: d, match: v })), argRest, 8) };
    }
    if (rawCmd === 'mangle' && w && w.tr) {
      const def = mangleDef((tokens[1] || '').toUpperCase());
      if (def && argParts.length > 1) {
        baseHelp.live = def.params.map(q => q.id + ' ' + (q.list ? q.list.slice(0, 4).join('/') + (q.list.length > 4 ? '/…' : '') : q.min + '..' + q.max)).join(' · ');
        return { help: baseHelp, items: [] };
      }
      baseHelp.live = ((w.pat && w.pat.mangles) || []).map((m, i) => (i + 1) + ' ' + m.type).join(' · ') || S88L10n.t('ui-repl-engine-none-on-this-pattern-yet-notice');
      return { help: baseHelp, items: rankItems(manglesHere(w).map(m => ({ label: m.name.toLowerCase(), insert: 'mangle ' + m.name.toLowerCase(), cat: 'MANGLE', desc: String(m.help || '').toLowerCase(), match: m.name })), curArg, 14) };
    }
    if (rawCmd === 'section' || rawCmd === 'drums') {
      const forms = rawCmd === 'section' ? [['add 8', 'A new section after this one'], ['copy', 'A copy to change'], ['repeat', S88L10n.t('ui-repl-engine-the-same-scene-again-tip')], ['remove', S88L10n.t('ui-repl-engine-take-this-one-out-tip')], ['move 1', S88L10n.t('ui-repl-engine-move-this-one-tip')]]
        : [['kick x... snare ....x... hat x.x.', 'House'], ['kick x......x..x..... snare ....x.......x...', 'Broken'], ['clap ....x...', S88L10n.t('ui-repl-engine-one-pad-the-others-stay-tip')]];
      baseHelp.live = rawCmd === 'section' ? ((s && s.sections) || []).length + ' sections · in section ' + (secIdx() + 1) : 'Pads: ' + padWords(where()).join(' ');
      return { help: baseHelp, items: rankItems(forms.map(([v, d]) => ({ label: v, insert: rawCmd + ' ' + v, cat: rawCmd.toUpperCase(), desc: d, match: v })), argRest, 8) };
    }
    if (rawCmd === 'abc') {
      baseHelp.live = 'C D E F | G A B c · z rest · 2 double · ^ sharp · _ flat';
      return {
        help: baseHelp,
        items: [
          { label: 'abc', insert: 'abc', cat: 'ABC', desc: msg('repl-engine-export-active-pattern-to-abc-notation'), match: 'abc' },
          { label: S88L10n.t('ui-repl-engine-cdef-g2e2-label'), insert: 'abc CDEF | G2E2', cat: 'ABC', desc: msg('repl-engine-sample-abc-melody-import'), match: 'cdef' },
          { label: S88L10n.t('ui-repl-engine-cegc-bgez-label'), insert: 'abc CEGc | BGEz', cat: 'ABC', desc: msg('repl-engine-sample-arpeggio-with-rest'), match: 'cegc' },
        ],
      };
    }

    return { help: baseHelp, items: spec && spec.cat !== 'SPL' ? [] : nextInSpl(raw) };
  }
  // a line of SPL: what tends to come next in the SPL here (ui/spl-next.js), a name, a number or a text
  function nextInSpl(raw) {
    const N = root.S88SplNext; if (!N) return [];
    return N.next(hist.slice(-40).filter(l => !CMD_SPECS.some(c => c.cat !== 'SPL' && c.cmd === l.trim().split(/\s+/)[0])).concat(raw).join('\n'), { most: 24 }).filter(x => /^[\w"]/.test(x.word)).slice(0, 8).map(x => ({ label: x.word, insert: raw.slice(0, raw.length - x.typed.length) + x.word, cat: 'NEXT', desc: msg('repl-often-here',{share:L10n.number(Math.max(0.01, Math.round(x.sure * 100) / 100), { style: 'percent' })}), match: x.word }));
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

root.S88Repl = { create, CMD_SPECS, specs: specsAll }; // (CMD_SPECS: the REPL's own words; specs(): those and the graph's commands)
})(window);
