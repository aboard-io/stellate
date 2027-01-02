// THE CONSOLE'S LINE (window.S88Repl): what is typed there read as commands, and what they answer printed.
// A word is a command of the graph: one of its own (up is word.up: ui/os/app/repl-words.js, repl-looks.js), or another name of one
// (bpm 122 is song.bpm value=122: ALIASES). What is no word is a line of SPL, run in a session that stays. Here a line is only read:
// what a word does to the song, and why it will not, is its command's.
//   create(host)   a console: run(line, push), suggest(line), the lines typed (histUp, histDown), prompt(). host, all of it may be left
//                  out: moved(ran) the part in front may be another now, and ran the command that did it; plain(label) a step of undo in words
//   specs()        every word, and every command of the graph: { cmd, cat, syntax, desc, example, takesArgs }
(function (root) {
'use strict';
const L10n = root.S88L10n || require('./lib/l10n/index.js'), msg = L10n.t;

/** @typedef {(kind: string, text: unknown) => void} Push */
/** @typedef {{ prefill: string | null, adjust: ReplAbout | null, clear?: boolean }} ReplAnswer */
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const KEY_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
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
/** what a console knows when it is made: nothing typed, and the whole song */
const FRESH = () => ({ path: [], style: 'notes', unit: 0, gate: 100, clip: null, cloud: null, typed: [], answer: null });
const C = () => root.S88C, M = () => root.S88 || {}, song = () => M().song, W = () => root.S88State?.U.words || FRESH();
/** run something with what it says kept back, for the console to print itself: what was said so far is in heard
 * @template T @param {() => T} f @returns {{ ran: T, heard: string[] }} */
const quietly = f => {
  const A = root.S88App, heard = /** @type {string[]} */ ([]), keep = (/** @type {string} */ t) => { heard.push(t); }, was = root.S88Host.use({ say: keep }), list = A.consoleList;
  A.consoleList = (/** @type {string} */ t) => { keep(t); return true; };
  try { return { ran: f(), heard }; } finally { root.S88Host.use(was); if (list) A.consoleList = list; else delete A.consoleList; }
};

// ---- the words that are another name of a command of the graph: what is typed after one, as what the command takes. Each gives
// { args } (with id where it chooses between commands), or { no } (what is wrong), or { ls } (with nothing after it: what there is now),
// or { does } (work that waits). said: what it answers when it is done; then: what ls shows then; links: what may come next
const usage = (/** @type {string} */ w) => 'Usage: ' + usageOf(w);
const trackName = (/** @type {number} */ t) => song().tracks[t].name || 'T' + (t + 1), trackLabel = (/** @type {number} */ t) => (t + 1) + ' (' + (song().tracks[t].name || 'Track') + ')';
const round = (/** @type {unknown} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => clamp(Math.round(Number(v)), lo, hi);
/** a track's mute or solo, turned over @param {'mute' | 'solo'} what @returns {ReplRead} */
const turned = what => ({ args, t, find }) => {
  const at = args[0] ? find(args[0]) : t, tr = song().tracks[at]; if (!tr) return { no: 'Track not found.' };
  return { args: { t: at }, about: { kind: 'track', track: at }, said: () => trackName(at) + ' ' + what + ' ' + (song().tracks[at][what] ? 'ON' : 'OFF') + '.' };
};
/** a track's level or pan @param {'vol' | 'pan'} word @param {number} lo @param {number} hi @returns {ReplRead} */
const amount = (word, lo, hi) => ({ args, t, find }) => {
  const at = args.length >= 2 ? find(args[0]) : t, value = round(args.length >= 2 ? args[1] : args[0], lo, hi);
  return at < 0 || !Number.isFinite(value) ? { no: usage(word) } : { args: { t: at, value }, about: { kind: 'track', track: at }, said: () => trackName(at) + ' ' + word + ' = ' + value };
};
/** one voice, or many @param {'mono' | 'poly'} word @returns {ReplRead} */
const voices = word => ({ tr, t }) => tr.mode > 2 ? { no: 'This is ' + (tr.mode === 3 ? 'a drum' : 'an audio') + ' track. Add another: track add ' + word }
  : { args: { v: word === 'mono' ? 1 : 0 }, said: () => 'Track ' + trackLabel(t) + ' is ' + word.toUpperCase() + '.' };
/** the step that undo or redo goes over, in words @param {'history' | 'future'} side @param {ReplHost} host */
const step = (side, host) => { const l = root.S88Doc[side].at(-1); return l && ((host.plain || String)(l.label) || msg(side === 'history' ? 'script-the-last-change' : 'script-the-change')); };
/** the effects of two songs that differ, by the name of where they are @param {Song} was @param {Song} now @returns {string[]} */
const fxPlaces = (was, now) => {
  const same = (/** @type {unknown} */ a, /** @type {unknown} */ b) => a === b || JSON.stringify(a) === JSON.stringify(b);
  return [
    ...now.tracks.flatMap((t, i) => same(t.inserts, was.tracks[i]?.inserts) ? [] : [t.name || 'T' + (i + 1)]),
    ...(now.buses || []).flatMap((b, i) => same(b, was.buses?.[i]) ? [] : [msg('repl-lab-bus', { name: b.name || String(i + 1) })]),
    ...(same(now.mix?.inserts, was.mix?.inserts) ? [] : [msg('repl-lab-main')]),
  ];
};
/** lab: an effect put on, or a place opened. What is said is read from the song after the change @type {ReplRead} */
const lab = ({ args, line, t }) => {
  const no = (/** @type {string} */ why) => ({ no: why, prefill: line });
  const target = String(args[0] || '').toLowerCase(), type = target.toUpperCase();
  if (!target) return { no: usage('lab') };
  if (target === 'voice') { // (the panel of the track that sings: the one in front, or the first that does)
    /** @type {Track[]} */ const tracks = song().tracks, sings = (/** @type {Track | undefined} */ x) => !!x && x.mode < 3 && !!root.S88App.W?.sings?.(x);
    const at = sings(tracks[t]) ? t : tracks.findIndex(sings);
    return at < 0 ? { no: msg('repl-lab-no-voice'), links: [['VOICE', 'kind voice']] }
      : { id: 'track.select', args: { t: at }, about: { kind: 'track', track: at }, next: ['go.sound', {}], said: () => msg('repl-lab-voice', { name: trackName(at) }) };
  }
  if (target === 'canvas' || target === 'handwriting') return { id: 'go.to', args: { address: '#lab:handwriting' }, said: () => msg('repl-lab-canvas') };
  const gi = root.S88App.genreIntel, IRS = root.S88GenreIntel.VERBLAB_IRS;
  if (!gi.EFFECT_LAB_IDS.has(type)) return no(msg('repl-lab-unknown', { name: args[0] || '' }));
  /** @type {{ type: string, main?: boolean, ir?: string, mix?: number, t?: number }} */ const a = { type };
  for (const x of args.slice(1)) {
    const [, key = '', value = ''] = /^(main|mix|ir)(?:=(.*))?$/i.exec(x) || [], k = key.toLowerCase();
    if (k === 'main' && x.length === 4) a.main = true;
    else if (k === 'mix') {
      if (!value || !Number.isFinite(Number(value))) return no(msg('repl-lab-mix', { value }));
      a.mix = clamp(Number(value), 0, 100);
    } else if (k === 'ir') {
      if (type !== 'VERBLAB') return no(msg('repl-lab-ir-only', { name: type }));
      a.ir = gi.findIrKey(value);
      if (!Object.hasOwn(IRS, a.ir)) return no(msg('repl-lab-ir', { name: value }));
    } else return no(msg('repl-lab-word', { word: x }));
  }
  if (!a.main) a.t = t;
  const was = song(), what = a.ir ? type + ', ' + IRS[a.ir].name : type;
  return { args: a, prefill: line, about: { kind: 'mix', track: a.main ? -1 : t }, links: [['INTEL', 'intel'], ['UNDO', 'undo']], said: () => {
    const place = fxPlaces(was, song()).join(', ');
    return !place ? msg('repl-lab-same', { place: a.main ? msg('repl-lab-main') : was.tracks[t]?.name || msg('repl-lab-track') })
      : [a.mix == null ? msg('repl-lab-set', { what, place }) : msg('repl-lab-set-mix', { what, place, mix: a.mix }), 'Docs: #manual.' + type.toLowerCase()];
  } };
};
/** @type {ReplRead} */
const tempo = ({ args }) => {
  const s = song(), word = String(args[0] || '').toLowerCase(), v = Number(args[1]), to = String(args[2] || 'line').toUpperCase(), bar = Number(args[0]) - 1, then = 'tempo';
  if (!args.length) return { ls: 'tempo' };
  if (word === 'off') return (s.tempo || []).length || s.swell ? { id: 'tempo.clear', args: {}, then } : { ls: 'tempo' };
  if (args[1] != null && Number.isFinite(v)) {
    if (word === 'swell') return { id: 'song.swell', args: { value: round(v, -50, 50) }, then };
    const at = Math.round(bar * 16) / 16, index = (s.tempo || []).findIndex(p => p.bar === at);
    if (bar >= 0 && M().TEMPO_TO.includes(to)) return { id: 'tempo.point', args: { bar: at, bpm: v, to, ...(index < 0 ? {} : { index }) }, then };
  }
  return { no: usage('tempo') };
};
/** @type {ReplRead} */
const section = ({ args, k }) => {
  const verb = (args[0] || '').toLowerCase(), links = /** @type {[string, string][]} */ ([['UNDO', 'undo']]), then = 'sections', count = song().sections.length;
  if (!verb) return { ls: 'sections' };
  if (verb === 'add') {
    const bars = args[1] == null ? 4 : Number(args[1]);
    return !Number.isInteger(bars) || bars < 1 || bars > 32 ? { no: 'Usage: section add [bars 1..32]' } : { id: 'section.add', args: { at: k + 1, bars }, then, links };
  }
  if (verb === 'copy') return { id: 'section.copy', args: { k }, then, links };
  if (verb === 'repeat') return { id: 'section.ghost', args: { k }, then, links };
  if (verb === 'remove') return { id: 'section.remove', args: { k }, then, links };
  if (verb === 'move') {
    const n = Number(args[1]);
    return !Number.isInteger(n) || n < 1 || n > count ? { no: 'Usage: section move <1..' + count + '>' } : n - 1 === k ? { ls: 'sections' } : { id: 'section.move', args: { k, to: n - 1 }, then, links };
  }
  return { no: 'Usage: section · section add [bars] · section copy · section repeat · section remove · section move <n>. To go to one: in s ' + (/^\d+$/.test(verb) ? verb : '2') };
};
/** @type {ReplRead} */
const track = ({ args, rest, t, find }) => {
  const verb = (args[0] || '').toLowerCase(), more = args.slice(1);
  if (verb === 'add') {
    const kind = (more[0] || '').toLowerCase(), mode = new Map([['poly', 0], ['mono', 1], ['drums', 3], ['drum', 3]]).get(kind);
    if (mode == null) return { no: 'Usage: track add <poly|mono|drums> [name]' };
    return { id: 'track.add', args: { mode, ...(mode === 3 ? {} : { kind: 'PLAIN' }), name: (more.slice(1).join(' ') || kind + ' ' + (song().tracks.length + 1)).toUpperCase().slice(0, 24) }, said: () => 'Added track ' + trackLabel(root.S88State.U.track) + '. Next: preset <name>' };
  }
  if (verb === 'rename') {
    const value = more.join(' ').toUpperCase().slice(0, 24);
    return value ? { id: 'track.rename', args: { t, value }, said: () => 'Track ' + trackLabel(t) + '.' } : { no: 'Usage: track rename <name> (10 letters at most)' };
  }
  if (verb === 'remove') {
    if (more.length) return { no: 'track remove takes the track you are in. Go to it first: in ' + more.join(' ') };
    const was = trackLabel(t);
    return { id: 'track.remove', args: { t }, links: [['UNDO', 'undo']], said: () => 'Removed track ' + was + '. Now in ' + trackLabel(root.S88State.U.track) + '.' };
  }
  const at = find(rest);
  if (at < 0) return { no: 'No track matching: ' + rest + '. Available: ' + song().tracks.map((/** @type {Track} */ x, /** @type {number} */ i) => (i + 1) + ' ' + x.name).join(', ') };
  return { id: 'track.select', args: { t: at }, about: { kind: 'track', track: at }, enters: true, said: () => 'Active track: ' + trackLabel(at) };
};
/** @type {ReplRead} */
const preset = ({ rest, tr, t }) => {
  if (!rest) return { no: 'Usage: preset <name>' };
  const kind = tr.mode === 3 ? 'kit' : 'patch', P = root.S88App.presetPicker({ for: kind, t }), q = rest.toLowerCase(), names = P.items.map((/** @type {{ name: string }} */ p) => String(p.name || ''));
  const name = (root.S88Library?.named(P.items, rest) || P.named(rest))?.name || names.find((/** @type {string} */ n) => n.toLowerCase() === q) || names.find((/** @type {string} */ n) => n.toLowerCase().includes(q));
  return name ? { args: { for: kind, name, t }, said: () => 'Loaded preset: ' + name + ' → ' + (song().tracks[t].name || 'Track') } : { no: 'No preset matching: ' + rest };
};
/** the kind of sound a track has (ui/sound-kinds.js), or another @type {ReplRead} */
const kind = ({ rest, t, tr }) => {
  const K = root.S88SoundKinds, id = rest.trim().toUpperCase(), now = () => 'Track ' + trackLabel(t) + ' is ' + K.kindOf(song(), t) + ': ' + K.nameOf(song(), t) + '.';
  if (!K) return { no: 'The kinds of sound are not loaded.' };
  if (id && !K.IDS.includes(id)) return { no: 'The kinds are ' + K.IDS.join(', ').toLowerCase() + '.' };
  if (id && !K.can(tr, id)) return { no: id + ' has no drum kits.' };
  return { does: async push => { if (id && K.kindOf(song(), t) !== id && !await K.pick(t, id)) push('err', 'The sound could not be changed.'); else push('out', now()); } };
};
/** the rooms `view` goes to, and the command that goes there */
/** @type {Record<string, [string, Record<string, unknown>]>} */
const VIEWS = {
  score: ['go.to', { address: '#room:score' }], arrange: ['go.chords', {}], lanes: ['go.notes', {}], ops: ['go.sound', {}], sound: ['go.sound', {}], mix: ['go.mix', {}], learn: ['go.to', { address: '#learn' }], repl: ['go.to', { address: '#room:script' }],
};
/** @type {ReplRead} */
const view = ({ args }) => { const v = (args[0] || '').toLowerCase(), to = Object.hasOwn(VIEWS, v) && VIEWS[v]; return to ? { id: to[0], args: to[1], said: () => 'Switched to ' + v.toUpperCase() + ' room.' } : { no: 'Views: ' + Object.keys(VIEWS).join(', ') }; };
/** @type {ReplRead} */
const exported = ({ args }) => {
  const X = root.S88ExportPage; if (!X) return { no: 'Export is not loaded.' };
  if (args[0] === 'stop') return { id: 'song.exportStop', args: {}, said: () => 'Stopping.' };
  const c = X.command(args); if (c.error) return { no: c.error };
  // (an export takes a while: it says how it ended when it has)
  return { does: async push => { push('out', 'Exporting. export stop gives up.'); void X.ask(c.o).then((/** @type {{ line: string }} */ r) => push('out', r.line)); } };
};
/** a song in one line, piece by piece: the line, or the name of one of the library's @type {ReplRead} */
const explain = ({ rest, line }) => !rest ? { no: usage('explain') } : { does: async push => {
  const A = root.S88App; await A.oneLine.ready();
  const q = rest.toLowerCase(), found = (await A.oneLines()).find((/** @type {ReplLibraryLine} */ x) => x.id === q || x.name.toLowerCase() === q), text = found ? found.line : rest;
  const r = await quietly(() => root.S88C.run('song.lineExplain', { text })).ran, ex = A.oneLine.explain(text);
  if (!r.ok || !ex.ok) { push('err', ex.ok ? r.why : ex.error); return line; }
  push('out', (found ? found.name + ': ' + text + '\n\n' : '') + A.oneLine.explained(ex));
} };

/** the chords as they are now, and how many bars of them @param {string} text what was typed */
const chordsNow = text => {
  const s = song(), bar = root.S88Piece.metre(s).bar / 4, r = root.S88Chords.read(text, s, { bar }), l = s.progs[root.S88State.U.chords.p]?.chords || [];
  return l.length + (l.length === 1 ? ' chord, ' : ' chords, ') + r.bars + (r.bars === 1 ? ' bar: ' : ' bars: ') + root.S88Chords.write(l, s, { bar });
};
/** @type {ReplRead} */
const meter = ({ rest }) => {
  if (!rest || rest === 'show') return { ls: 'meter' };
  const m = rest.match(/^(\d+)\s*\/\s*(\d+)$/), num = clamp(Number(m?.[1]), 1, 32), den = Number(m?.[2]);
  if (!m || ![1, 2, 4, 8, 16].includes(den)) return { no: 'Usage: meter <1..32>/<1|2|4|8|16> (e.g. meter 7/8, meter 3/4, meter 11/8)' };
  return { args: { num, den }, said: () => 'Time signature set to ' + num + '/' + den + ' (' + Math.max(1, Math.round(num * (16 / den))) + ' steps/bar).' };
};
/** @type {ReplRead} */
const tuning = ({ rest }) => {
  if (!rest) return { ls: 'tuning' };
  if (/^(list|show)$/i.test(rest)) return { ls: 'tunings' };
  return { args: { text: rest }, said: () => {
    const Tu = root.S88TuningLine, t = song().tuning || null, r = Tu.reference(song());
    return Tu.write(t).slice(0, 200) + (t ? ', ' + t.scale.length + (t.scale.length === 1 ? ' step. ' : ' steps. ') : '. ') + Tu.noteName(r.n) + ' = ' + Math.round(r.hz * 100) / 100 + ' Hz';
  } };
};
/** the clips of the track in front @param {string[]} args @returns {ReplTurn} */
const clips = args => ({ does: async push => { push('out', await clipWords(args)); } });
async function clipWords(w) {
  const C = root.S88C, K = root.S88Clips, TK = root.S88Takes, a = String(w[0] || 'open').toLowerCase(), r2 = v => Math.round(v * 100) / 100;
  if (a === 'open') { if (w[1]) C.exec('track.select', { t: Number(w[1]) - 1 }); C.exec('go.to', { address: '#room:recording' }); return 'The recordings.'; }
  const t = root.S88State.U.track, clips = () => (song().tracks[t] || {}).clips || [], l = clips(); if (!l.length) throw new Error('This track has no recordings.');
  if (a === 'list') return l.map((c, i) => (i + 1) + ' ' + (c.name || ((TK && TK.info(c.media)) || {}).name || 'clip') + ', bar ' + r2(c.at / 16 + 1)).join(' · ');
  const usage = usageOf('clip'), k = Number(a) - 1, c = l[k], v = String(w[1] || '').toLowerCase(), to = String(w[2] || ''), x = Number(w[2]); if (!c) throw new Error('Usage: ' + usage); if (c.comp) throw new Error('Clip ' + a + ' is made of takes.');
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

const DOCS = 'docs'; // (what docs alone asks help for)
/** (dials: what its answer is about; runs: the commands it may be another name of, when there is not one: id) @type {(ReplSpec & { dials?: string, read: ReplRead })[]} */
const ALIASES = [
  { cmd: '=', cat: 'COMPOSE', syntax: '= <notes | [chord] | ~ | |>', get desc() { return msg('repl-cmd-notes'); }, example: '= c4 e g c5 | b4 g f d', id: 'word.write', read: ({ rest }) => ({ args: { text: rest } }) },
  { cmd: 'explain', cat: 'COMPOSE', syntax: 'explain <line-or-id>', get desc() { return msg('repl-cmd-explain'); }, example: 'explain acid', runs: ['song.lineExplain'], read: explain },
  { cmd: 'chord', cat: 'COMPOSE', syntax: 'chord <C Am | F G@3 | vi | %>', get desc() { return msg('repl-cmd-chord'); }, example: 'chord C Am F G', id: 'prog.write', dials: 'harmony', read: ({ rest }) => rest ? { args: { text: rest }, said: () => chordsNow(rest) } : { ls: 'chords' } },
  { cmd: 'kind', cat: 'SOUND', syntax: 'kind [model|cube|sample|audio|studio|voice]', get desc() { return msg('repl-cmd-kind'); }, example: 'kind cube', runs: ['sound.put'], dials: 'track', read: kind },
  { cmd: 'preset', cat: 'SOUND', syntax: 'preset <name>', get desc() { return msg('repl-cmd-preset'); }, example: 'preset SPEECH NARRATOR', id: 'preset.load', dials: 'track', read: preset },
  { cmd: 'bpm', cat: 'SESSION', syntax: 'bpm <1..1000>', get desc() { return msg('repl-cmd-bpm'); }, example: 'bpm 122', id: 'song.bpm', dials: 'tempo', read: ({ args }) => { const n = Number(args[0]), value = Number.isFinite(n) ? M().bpmIn(n) : NaN; return Number.isFinite(value) ? { args: { value }, said: () => 'Tempo set to ' + value + ' BPM.' } : { no: usage('bpm') }; } },
  { cmd: 'tempo', cat: 'SESSION', syntax: 'tempo <bar> <bpm> [line|hold|late|early] | tempo swell <-50..50> | tempo off', get desc() { return msg('repl-cmd-tempo'); }, example: 'tempo 5 90', runs: ['tempo.point', 'tempo.clear', 'song.swell'], dials: 'tempo', read: tempo },
  { cmd: 'swing', cat: 'SESSION', syntax: 'swing <50..75>', get desc() { return msg('repl-cmd-swing'); }, example: 'swing 58', id: 'song.swing', dials: 'tempo', read: ({ args }) => { const value = round(args[0], 50, 75); return Number.isFinite(value) ? { args: { value }, said: () => 'Swing set to ' + value + '%.' } : { no: usage('swing') }; } },
  { cmd: 'master', cat: 'MIX', syntax: 'master <0..100>', get desc() { return msg('repl-cmd-master'); }, example: 'master 85', id: 'song.master', dials: 'master', read: ({ args }) => { const value = round(args[0], 0, 100); return Number.isFinite(value) ? { args: { value }, said: () => 'Main output set to ' + value + '%.' } : { no: 'Usage: main <0..100>' }; } },
  { cmd: 'bars', cat: 'SESSION', syntax: 'bars <1..32>', get desc() { return msg('repl-cmd-bars'); }, example: 'bars 8', id: 'section.bars', dials: 'tempo', read: ({ args, k }) => { const bars = round(args[0], 1, 32); return Number.isFinite(bars) ? { args: { k, bars }, said: () => 'Section ' + (k + 1) + ' length set to ' + bars + ' bars.' } : { no: usage('bars') }; } },
  { cmd: 'meter', cat: 'SESSION', syntax: 'meter [num/den]', get desc() { return msg('repl-cmd-meter'); }, example: 'meter 7/8', id: 'song.meter', dials: 'tempo', read: meter },
  { cmd: 'genres', cat: 'COMPOSE', syntax: 'genres [query]', get desc() { return msg('repl-cmd-genres'); }, example: 'genres maqam', id: 'word.genre', read: ({ rest }) => ({ args: { text: ['list', rest].join(' ') } }) },
  { cmd: 'intel', cat: 'MIX', syntax: 'intel', get desc() { return msg('repl-cmd-intel'); }, example: 'intel', id: 'intel.show', read: () => ({ args: {}, said: heard => [...heard, 'Tip: type "labs", "genres", "tuning list", or "help docs".'], links: [['LABS', 'labs'], ['IRS', 'labs ir'], ['GENRES', 'genres']] }) },
  { cmd: 'lab', cat: 'MIX', syntax: 'lab <LAB|voice|canvas> [ir=<slug>] [mix=<0..100>] [main]', get desc() { return msg('repl-cmd-lab'); }, example: 'lab verblab ir=jazz-club mix=35', id: 'lab.put', runs: ['lab.put', 'track.select', 'go.sound', 'go.to'], read: lab },
  { cmd: 'docs', cat: 'SESSION', syntax: 'docs [topic]', get desc() { return msg('repl-cmd-docs'); }, example: 'docs labs', id: 'word.help', read: ({ rest }) => ({ args: { text: rest || DOCS } }) },
  { cmd: 'mono', cat: 'SOUND', syntax: 'mono', get desc() { return msg('repl-cmd-mono'); }, example: 'mono', id: 'track.mode', dials: 'track', read: voices('mono') },
  { cmd: 'poly', cat: 'SOUND', syntax: 'poly', get desc() { return msg('repl-cmd-poly'); }, example: 'poly', id: 'track.mode', dials: 'track', read: voices('poly') },
  { cmd: 'section', cat: 'SESSION', syntax: 'section [add [bars]|copy|repeat|remove|move <n>]', get desc() { return msg('repl-cmd-section'); }, example: 'section copy', runs: ['section.add', 'section.copy', 'section.ghost', 'section.remove', 'section.move'], dials: 'tempo', read: section },
  { cmd: 'tuning', cat: 'SESSION', syntax: 'tuning <19 equal | 9/8 5/4 3/2 | fifths 696.6 x12 | a name | A=415 | list>', get desc() { return msg('repl-cmd-tuning'); }, example: 'tuning 19 equal', id: 'tuning.write', dials: 'harmony', read: tuning },
  { cmd: 'play', cat: 'SESSION', syntax: 'play', get desc() { return msg('repl-cmd-play'); }, example: 'play', id: 'transport.play', dials: 'tempo', read: () => ({ args: { on: true }, said: () => 'Playing.' }) },
  { cmd: 'stop', cat: 'SESSION', syntax: 'stop', get desc() { return msg('repl-cmd-stop'); }, example: 'stop', id: 'transport.stop', dials: 'tempo', read: () => ({ args: {}, said: () => 'Stopped.' }) },
  { cmd: 'clips', cat: 'SESSION', syntax: 'clips [open <track> | list]', get desc() { return msg('repl-cmd-clips'); }, example: 'clips list', runs: ['track.select', 'go.to'], read: ({ args }) => clips(args) },
  { cmd: 'clip', cat: 'SESSION', syntax: 'clip <n> gain <dB> | pitch <semitones> | rev | mute | mode <beats|tones|texture|full|repitch> | move <bar> | split <bar> | loops <n> | tempo <bpm|find> | straighten | delete', get desc() { return msg('repl-cmd-clip'); }, example: 'clip 1 pitch -5', runs: ['clip.set', 'clip.reverse', 'clip.mute', 'clip.remove', 'clip.move', 'clip.split', 'clip.fit', 'clip.straighten'], read: ({ args }) => clips(args) },
  { cmd: 'export', cat: 'SESSION', syntax: 'export [mix] [stems] [midi | midi written] [all] [16|24|32f] [44.1|48|96] [section <n> | loop | bars <a>-<b>] [tail <seconds>] | export stop', get desc() { return msg('repl-cmd-export'); }, example: 'export stems midi 24 48', runs: ['song.export', 'song.exportStop'], read: exported },
  { cmd: 'undo', cat: 'SESSION', syntax: 'undo', get desc() { return msg('repl-cmd-undo'); }, example: 'undo', id: 'edit.undo', read: ({ host }) => { const l = step('history', host); return l ? { args: {}, said: () => 'Undid: ' + l } : { does: async push => push('out', 'Nothing to undo.') }; } },
  { cmd: 'redo', cat: 'SESSION', syntax: 'redo', get desc() { return msg('repl-cmd-redo'); }, example: 'redo', id: 'edit.redo', read: ({ host }) => { const l = step('future', host); return l ? { args: {}, said: () => 'Redid: ' + l } : { does: async push => push('out', 'Nothing to redo.') }; } },
  { cmd: 'track', cat: 'MIX', syntax: 'track <n|name> | track add <poly|mono|drums> [name] | track rename <name> | track remove', get desc() { return msg('repl-cmd-track'); }, example: 'track bass', runs: ['track.select', 'track.add', 'track.rename', 'track.remove'], dials: 'track', read: track },
  { cmd: 'mute', cat: 'MIX', syntax: 'mute [track]', get desc() { return msg('repl-cmd-mute'); }, example: 'mute 1', id: 'track.mute', read: turned('mute') },
  { cmd: 'solo', cat: 'MIX', syntax: 'solo [track]', get desc() { return msg('repl-cmd-solo'); }, example: 'solo lead', id: 'track.solo', read: turned('solo') },
  { cmd: 'vol', cat: 'MIX', syntax: 'vol [track] <0..100>', get desc() { return msg('repl-cmd-vol'); }, example: 'vol 80', id: 'track.level', read: amount('vol', 0, 100) },
  { cmd: 'pan', cat: 'MIX', syntax: 'pan [track] <-50..50>', get desc() { return msg('repl-cmd-pan'); }, example: 'pan -15', id: 'track.pan', read: amount('pan', -50, 50) },
  { cmd: 'view', cat: 'VIEW', syntax: 'view <room>', get desc() { return msg('repl-cmd-view'); }, example: 'view sound', runs: ['go.to', 'go.chords', 'go.notes', 'go.sound', 'go.mix'], read: view },
];
for (const c of ALIASES) Object.assign(c, { takesArgs: /[<[]/.test(c.syntax), runs: c.runs || (c.id ? [c.id] : []) });
/** what begins a statement of SPL: these are the language's (ui/os/core/spl.js), and no command */
const LANGUAGE = [
  { cmd: 'let', cat: 'SPL', syntax: 'let <name> = <expr>', get desc() { return msg('repl-cmd-let'); }, example: 'let root = 60' },
  { cmd: 'repeat', cat: 'SPL', syntax: 'repeat <n> ... end', get desc() { return msg('repl-cmd-repeat'); }, example: 'repeat 4 say "tick" end' },
  { cmd: 'for', cat: 'SPL', syntax: 'for <x> in <list> ... end', get desc() { return msg('repl-cmd-for'); }, example: 'for n in [60,64,67] say n end' },
  { cmd: 'def', cat: 'SPL', syntax: 'def <name>(args) ... end', get desc() { return msg('repl-cmd-def'); }, example: 'def dbl(x) return x * 2 end' },
  { cmd: 'test', cat: 'SPL', syntax: 'test ["<name>" ... end | <name>]', get desc() { return msg('repl-cmd-test'); }, example: 'test "a fifth" expect 60 + 7 is 67 end' },
  { cmd: 'say', cat: 'SPL', syntax: 'say <expr>', get desc() { return msg('repl-cmd-say'); }, example: 'say map([1,2,3], str)' },
];
for (const c of LANGUAGE) Object.assign(c, { takesArgs: true });
/** one word written another way @type {Record<string, string>} */
const ALSO = { '?': 'help', main: 'master', clearpat: 'del', line: 'lines' };
const graphSpecs = () => root.S88App?.replSpecs?.graph() || [];
/** the console's own words: those that are commands (word.up), those that are another name of one, and the language's @returns {ReplSpec[]} */
const own = () => [...(root.S88App?.replSpecs?.own() || []), ...ALIASES, ...LANGUAGE];
const specs = () => own().concat(graphSpecs());
const usageOf = (/** @type {string} */ w) => own().find(c => c.cmd === w)?.syntax || w;
/** is this one of them, and not the language's? @param {string} w */
const isWord = w => Object.hasOwn(ALSO, w) || own().some(c => c.cat !== 'SPL' && c.cmd === w);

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

/** @param {ReplHost} [host] */
function create(host = {}) {
  Object.assign(W(), FRESH());
  /** @type {{ label: string, line: string }[]} */ let links = [];
  let histIdx = 0, splSess = /** @type {any} */ (null);
  /** lines changed while going through the history, by their place */
  const edited = new Map();
  /** a desk of the song as it is: where the console is @returns {ReplDesk | null} */
  const desk = () => song() && root.S88App?.desk ? root.S88App.desk(song()) : null;
  const where = () => desk()?.where() || null, prompt = () => desk()?.prompt() || '';
  const aliases = () => root.S88App?.replAliases?.() || {};

  /** @param {[string, string][]} list @param {Push} push */
  function setLinks(list, push) {
    links = list.map(([label, line]) => ({ label, line }));
    if (links.length) push('out', links.map((l, i) => '[' + (i + 1) + '] ' + l.label).join('  '));
  }
  // ---- where the console is, over what is in front: a command runs on the part its path names, and the path goes with a command that
  // puts another in front
  /** @param {ReplDesk} d @param {boolean} [pattern] */
  const front = (d, pattern) => { const w = d.where(); C().front(w ? { track: w.ti, ...(pattern ? { pattern: w.pi < 0 ? null : w.pi } : {}), section: d.secIdx() } : {}); return { ...C().front(), sections: song().sections.length }; };
  /** @param {ReturnType<typeof front>} was @param {boolean} [enters] @param {string} [ran] the command that did */
  const follow = (was, enters, ran) => {
    const now = C().front(), w = W(), moved = now.section !== was.section || song().sections.length !== was.sections;
    if (enters || now.track !== was.track) w.path = [{ kind: 'track', i: now.track }, ...w.path.filter((/** @type {ReplPlace} */ p) => p.kind !== 'track' && p.kind !== 'pattern')];
    if (moved) w.path = w.path.filter((/** @type {ReplPlace} */ p) => p.kind !== 'measures' && p.kind !== 'pattern').map((/** @type {ReplPlace} */ p) => p.kind === 'section' ? { kind: 'section', i: now.section } : p);
    host.moved?.(ran);
  };

  /** a word that is a command of its own: its answer is what it left (U.words.answer) @param {string} id @param {string} text @param {Push} push @returns {Promise<ReplAnswer>} */
  async function word(id, text, push) {
    const w = W(); w.answer = null;
    const r = await C().run(id, C().get(id).args.text && text ? { text } : {}, { typed: true, label: (id.slice(5).toUpperCase() + ' ' + text.slice(0, 24)).trim() });
    const a = /** @type {WordsAnswer | null} */ (r.ok ? w.answer : w.answer || C().get(id).would?.(C().ctx(), { text }));
    host.moved?.();
    (a?.lines || []).forEach(([kind, x]) => push(kind, x));
    if (!r.ok && !a?.lines.some(l => l[0] === 'err')) push('err', r.why);
    if (a?.links.length) setLinks(a.links, push);
    return { prefill: a?.prefill || null, adjust: a?.adjust || null, ...(a?.clear ? { clear: true } : {}) };
  }
  /** what there is, said (word.ls) @param {string} what @param {Push} push */
  const ls = (what, push) => word('word.ls', what, push);

  /** a word that is another name of a command @param {typeof ALIASES[number]} spec @param {string} line @param {string} rest @param {Push} push @returns {Promise<ReplAnswer>} */
  async function named(spec, line, rest, push) {
    const d = desk(); if (!d) { push('err', 'No song is open.'); return { prefill: null, adjust: null }; }
    const t = d.trackIdx(), args = rest.split(/\s+/).filter(Boolean);
    const x = spec.read({ args, rest, line, t, k: d.secIdx(), tr: song().tracks[t], find: d.findTrack, host });
    const about = () => x.about || (spec.dials ? { kind: spec.dials, ...(spec.dials === 'track' ? { track: desk()?.trackIdx() ?? 0 } : {}) } : null);
    if (x.no) { push('err', x.no); if (x.links) setLinks(x.links, push); return { prefill: x.prefill || null, adjust: about() }; }
    if (x.ls) return ls(x.ls, push);
    if (x.does) { const was = front(d), back = await x.does(push, list => setLinks(list, push)); follow(was); return { prefill: typeof back === 'string' ? back : null, adjust: about() }; }
    const id = x.id || spec.id || '';
    if (id.startsWith('word.')) return word(id, String(x.args?.['text'] ?? ''), push);
    const was = front(d), { ran, heard } = quietly(() => C().run(id, x.args || {})), r = await ran;
    if (r.ok && x.next) await quietly(() => C().run(...x.next)).ran;
    follow(was, x.enters, x.next?.[0] || id);
    if (!r.ok) { push('err', r.why); return { prefill: x.prefill || null, adjust: about() }; }
    if (x.said) [x.said(heard)].flat().forEach(l => push('out', l));
    if (x.then) await ls(x.then, push);
    if (x.links) setLinks(x.links, push);
    return { prefill: null, adjust: about() };
  }

  function ensureSpl() {
    if (splSess) return splSess;
    const P = root.S88Spl, base = root.S88App?.splHost; if (typeof P?.session !== 'function' || !base) return null;
    // the graph's commands, as a script runs them, on the part the console is in
    splSess = P.session({
      ...base, song: () => song() || {},
      here: () => { const d = desk(), w = d?.where(); if (d) front(d, true); const b = base.here(); return w ? Object.assign(b, { track: w.ti, pat: w.pi, key: w.s.key || 0, scale: w.s.scale || 'MAJOR', bpm: w.s.bpm || 120 }) : b; },
      exec: (/** @type {string} */ id, /** @type {CommandArgs} */ args) => { const d = desk(), was = d && front(d, true), ok = base.exec(id, args); if (was) follow(was); return ok; },
      lib: (/** @type {string} */ name) => root.S88SplBridge?.getLibrarySource?.(name) || base.lib(name),
    });
    return splSess;
  }

  function nearestCmd(word, aliases) {
    const q = String(word || '').toLowerCase();
    if (!q || q.length < 2 || !/^[a-z]+$/.test(q)) return '';
    const cands = own().map(s => s.cmd).concat(Object.keys(aliases || {}));
    let best = '', bestD = 3;
    for (const c of cands) {
      if (c === q || c.includes('.')) continue;
      const d = root.S88App.replNames.levenshtein(q, c);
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
      const own = first.startsWith('=') || Object.hasOwn(aliases, first) || isWord(first) && !/^\w+\s*=(?!=)/.test(bare);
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
    if (firstWord === 'def' || firstWord === 'for' || firstWord === 'repeat' || firstWord === 'while' || firstWord === 'if' || firstWord === 'explain') return [s];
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

  /** @param {string} line @param {Push} push @returns {Promise<ReplAnswer>} */
  async function runSingle(line, push) {
    const nothing = { prefill: null, adjust: null }, hist = W().typed;
    // History expansion !N
    if (/^!\d+$/.test(line)) {
      const idx = Number(line.slice(1)) - 1;
      if (hist[idx] && hist[idx] !== line) { line = hist[idx]; push('out', '→ ' + line); }
      else { push('err', 'No history item ' + line); return nothing; }
    }
    // Numbered suggestion link 1..9
    if (/^[1-9]$/.test(line)) {
      const lk = links[Number(line) - 1];
      if (lk) { line = lk.line; push('out', '→ ' + line); }
      else { push('err', 'No suggestion [' + line + ']'); return nothing; }
    }
    // Alias expansion (first token, case-insensitive)
    const short = aliases(), firstTok = line.split(/\s+/)[0] || '';
    if (Object.hasOwn(short, firstTok.toLowerCase()) && !line.startsWith('=')) line = short[firstTok.toLowerCase()] + line.slice(firstTok.length);

    const first = line.startsWith('=') ? '=' : line.split(/\s+/)[0] || '', rest = line.slice(first.length).trim(), low = first.toLowerCase(), cmd = Object.hasOwn(ALSO, low) ? ALSO[low] : low;
    // (vel = 3 stays SPL's: a name given a value; and add, without a number)
    const mine = !(cmd !== '=' && /^=(?!=)/.test(rest)) && !(cmd === 'add' && !/^\d/.test(rest));
    try {
      if (mine && root.S88C?.get('word.' + cmd)) return await word('word.' + cmd, rest, push);
      const spec = ALIASES.find(c => c.cmd === cmd); if (mine && spec) return await named(spec, line, rest, push);
      const sess = ensureSpl();
      if (!sess) { push('err', 'SPL runtime not ready.'); return nothing; }
      // test, or test and a name: the tests written here, or the machine's own (a test itself goes on past its name)
      if (cmd === 'test' && !/^test\s+"[^"]*"\s*\S/.test(line)) {
        const r = await root.S88App.splTestAsk(sess, rest, l => push('out', l));
        push(r.ok ? 'out' : 'err', r.said);
        return nothing;
      }
      const looksLikeBlock = /^(let|def|if|for|while|repeat|use|say|test|expect)\b/.test(cmd);
      const isBareCall = !looksLikeBlock && !line.includes('\n') && !line.includes('=') && /^[A-Za-z_][A-Za-z0-9_]*\s*\([^;]*\)$/.test(line);
      if (isBareCall) {
        const callRes = await sess.run('say (' + line + ')');
        if (callRes && callRes.ok && callRes.out && callRes.out.length) {
          callRes.out.forEach(o => push('out', o));
          return nothing;
        }
      }
      const res = await sess.run(looksLikeBlock && !line.includes('\n') && /\bend\s*$/.test(line) ? blockLines(line) : line); // (a block typed on one line: def dbl(x) return x * 2 end)
      if (res.ok) {
        if (res.out && res.out.length) res.out.forEach(o => push('out', o));
        else push('out', 'ok (' + res.steps + ' steps)');
        return nothing;
      }
      // Try evaluating as a bare SPL expression (no `say` required)
      const isStmtErr = /What is |There is no .* in SPL/.test(String(res.error || ''));
      if (isStmtErr && !looksLikeBlock && !line.includes('\n')) {
        const exprRes = await sess.run('say (' + line + ')');
        if (exprRes && exprRes.ok && exprRes.out && exprRes.out.length) {
          exprRes.out.forEach(o => push('out', o));
          return nothing;
        }
      }
      const near = looksLikeBlock ? '' : nearestCmd(cmd, short);
      if (near) {
        push('err', 'Unknown command "' + cmd + '". Did you mean "' + near + '"? (type help)');
      } else {
        push('err', 'Line ' + res.line + ': ' + res.error);
      }
      return nothing;
    } catch (e) {
      push('err', String(e && /** @type {Error} */ (e).message || e));
      return nothing;
    }
  }

  async function run(rawLine, push) {
    const raw = String(rawLine || '').trim();
    if (!raw) return { prefill: null, adjust: null };
    push('in', raw);
    W().typed.push(raw);
    histIdx = W().typed.length;
    edited.clear();
    const oneLine = (/** @type {string} */ text) => root.S88ReplLine?.is(text); // (a song in one line: ui/repl-line.js)
    if (oneLine(raw) && oneLine(raw.split('\n', 1)[0] || '')) return root.S88ReplLine.run(raw, push);
    const lines = typedLines(raw, aliases()), many = lines.length > 1;
    const cmds = lines.flatMap(l => (l.spl || many && oneLine(l.text) ? [l.text] : splitChainedCommands(l.text)).map(text => ({ ...l, text })));
    const D = root.S88Doc, hasUndoRedo = cmds.some(c => /^(?:undo|redo|u|r)$/i.test(c.text.split(/\s+/)[0] || ''));
    const fromHist = cmds.length > 1 && !hasUndoRedo && D ? D.history.length : -1;
    let lastPrefill = null;
    let lastAdjust = null;
    let clear = false;
    for (const part of cmds) {
      // (of several lines, a fault says which)
      const say = !many ? push : (/** @type {string} */ kind, /** @type {unknown} */ x) => push(kind, kind !== 'err' ? x
        : part.spl ? String(x).replace(/^Line (\d+)/, (_, n) => 'Line ' + (Number(n) + part.at)) : part.text + ': ' + x);
      const r = await (many && !part.spl && oneLine(part.text) ? root.S88ReplLine.run(part.text, say) : runSingle(part.text, say));
      if (r && r.prefill) lastPrefill = r.prefill;
      if (r && r.adjust) lastAdjust = r.adjust;
      if (r && r.clear) clear = true;
    }
    if (fromHist >= 0 && D.history.length > fromHist + 1) {
      D.collapse(fromHist, 'REPL ' + raw.slice(0, 32));
    }
    return { prefill: lastPrefill, adjust: lastAdjust, ...(clear ? { clear } : {}) };
  }

  function scaleNotesInfo(s) {
    const k = s ? (s.key || 0) : 0;
    const scName = String((s && s.scale) || 'MAJOR').toUpperCase();
    const ivs = root.S88?.scaleSteps?.(scName) || SCALE_INTERVALS[scName] || SCALE_INTERVALS.MAJOR;
    const notes = ivs.map(i => KEY_NAMES[(k + i) % 12]);
    return { keyName: KEY_NAMES[k % 12], scaleName: scName, notes, ivs };
  }

  function getPresetList() {
    const t = desk()?.trackIdx(); return t == null || t < 0 ? [] : root.S88App.presetPicker({ for: song().tracks[t].mode === 3 ? 'kit' : 'patch', t }).items;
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
    if (raw.trim() && root.S88ReplLine?.for(raw)) return root.S88ReplLine.suggest(raw);
    const s = song();
    const d = desk(), w = d ? d.where() : null, tools = d && root.S88App.replPhrase(d), style = W().style, unit = W().unit, gate = W().gate;
    const si = scaleNotesInfo(s);
    const trName = w && w.tr ? (w.tr.name || ('T' + (w.ti + 1))) : '—';
    const patName = w && w.pat ? (w.pat.name || ('P' + w.pi)) : '—';
    const curBpm = s ? (s.bpm || 120) : 120;
    const scaleLive = si.keyName + ' ' + si.scaleName + ': ' + si.notes.join(' ');
    const allAliases = aliases();
    const specMap = Object.create(null);
    for (const sp of graphSpecs()) specMap[sp.cmd] = specMap[sp.cmd.toLowerCase()] = sp;
    for (const sp of own()) specMap[sp.cmd] = sp;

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
      const cmdEntries = specs().map(sp => ({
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
      baseHelp.live = a ? [a.word + ': ' + root.S88App.replSpecs.argWords(a), a.tip, a.now != null ? 'now ' + a.now : ''].filter(Boolean).join(' · ') : args.map(x => x.word).join(' · ');
      const word = v => typeof v === 'number' || typeof v === 'boolean' ? String(v) : JSON.stringify(String(v));
      if (eq < 0) return { help: baseHelp, items: rankItems(args.filter(x => !given.has(x.word)).map(x => ({ label: x.word + '=', insert: head + x.word + '=', cat: x.optional ? 'MAY' : 'ARG', desc: [root.S88App.replSpecs.argWords(x), x.tip].filter(Boolean).join(' · '), match: x.name })), curArg, 12) };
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
      const list = root.S88D?.TUNINGS || [];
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
        baseHelp.live = 'Now in: ' + (w ? d.formatScope(w) : trName);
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
        ['microtonal', 'Tunings & maqam profiles'],
        ['notation', 'The score, and the style kept with a song'],
        ['canvas', 'The Handwriting Canvas'],
        ['room', 'Recorded rooms, the 3D stage & its LFOs'],
        ['voice', 'The Voice Lab'],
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
      baseHelp.live = !pat ? 'No pattern' : rawCmd === 'sub' ? ((pat.subs || []).map(tools.subText).join(' | ') || 'No SUBs yet · ' + pat.len + ' steps')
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
      const def = tools.mangleDef((tokens[1] || '').toUpperCase());
      if (def && argParts.length > 1) {
        baseHelp.live = def.params.map(q => q.id + ' ' + (q.list ? q.list.slice(0, 4).join('/') + (q.list.length > 4 ? '/…' : '') : q.min + '..' + q.max)).join(' · ');
        return { help: baseHelp, items: [] };
      }
      baseHelp.live = ((w.pat && w.pat.mangles) || []).map((m, i) => (i + 1) + ' ' + m.type).join(' · ') || 'None on this pattern yet';
      return { help: baseHelp, items: rankItems(tools.manglesHere(w).map(m => ({ label: m.name.toLowerCase(), insert: 'mangle ' + m.name.toLowerCase(), cat: 'MANGLE', desc: String(m.help || '').toLowerCase(), match: m.name })), curArg, 14) };
    }
    if (rawCmd === 'section' || rawCmd === 'drums') {
      const forms = rawCmd === 'section' ? [['add 8', 'A new section after this one'], ['copy', 'A copy to change'], ['repeat', 'The same scene again'], ['remove', 'Take this one out'], ['move 1', 'Move this one']]
        : [['kick x... snare ....x... hat x.x.', 'House'], ['kick x......x..x..... snare ....x.......x...', 'Broken'], ['clap ....x...', 'One pad; the others stay']];
      baseHelp.live = rawCmd === 'section' ? ((s && s.sections) || []).length + ' sections · in section ' + (d ? d.secIdx() + 1 : 1) : 'Pads: ' + tools.padWords(w).join(' ');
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
    return N.next(W().typed.slice(-40).filter(l => !isWord(l.trim().split(/\s+/)[0])).concat(raw).join('\n'), { most: 24 }).filter(x => /^[\w"]/.test(x.word)).slice(0, 8).map(x => ({ label: x.word, insert: raw.slice(0, raw.length - x.typed.length) + x.word, cat: 'NEXT', desc: msg('repl-often-here',{share:L10n.number(Math.max(0.01, Math.round(x.sure * 100) / 100), { style: 'percent' })}), match: x.word }));
  }

  /** the lines before, and back to the one that was being written: what is typed over any of them is there again
   * @param {-1 | 1} by @param {string} [now] */
  function recall(by, now) {
    const hist = W().typed;
    if (now !== undefined) edited.set(histIdx, now);
    histIdx = clamp(histIdx + by, 0, hist.length);
    return edited.get(histIdx) ?? hist[histIdx] ?? '';
  }

  return {
    run,
    prompt,
    where,
    style: () => W().style,
    links: () => links,
    hist: () => W().typed,
    histUp: (/** @type {string | undefined} */ now) => recall(-1, now),
    histDown: (/** @type {string | undefined} */ now) => recall(1, now),
    suggest,
    complete: (/** @type {string} */ prefix) => suggest(prefix).items.map(i => i.label),
  };
}

root.S88Repl = { create, specs };
})(window);
