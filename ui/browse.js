// ONE PLACE FOR EVERYTHING THERE IS: sounds, effects, parts, racks, songs, genres, rooms, pictures, lessons, scripts, commands
// and the manual, each one entry in one tree. Nothing is listed here: the entries are read from the lists the app has
// (S88Library, S88SysModules.buildCatalog, ui/spl/scripts.json, S88C, the manual's index), and where an entry stands is
// theirs to say too (S88Shelf.place). It draws nothing: Atlas lays the tree out (ui/library-source.js), and its finder
// lists the same tree (ui/finder.js). Defines S88Browse, a function of the page's helpers (g):
//   await ready()              the lists, loaded once
//   shelves                    [{ id, name, icon, about, n, families: [{ id, name, items }] }]
//   get(id)                    an entry: { id, shelf, family, name, about, icon, says, item?, hear, use, open, verb }
//   search(words, shelf?, near?)   entries, best first; near false: only what has all of the words
//   found(words, {from, own, chapters})   the same as the finder lists them: [{ id, items }], a group for each shelf
//   hear(e), use(e, t)         heard on an engine of its own; put on sound T, or opened as the song
//   stop()                     stop what is being heard; on: the id of what is. How it is heard is ui/browse-hear.js
// An entry can be heard, used or opened when it says so: hear, use and open are true or false.
(function (root) {
'use strict';
/** @param {string} f */
const getJson = f => window.S88L ? window.S88L.fetchJSON(f) : fetch(f).then(r => (r.ok ? r.json() : null)).catch(() => null); // (read once for the whole page)
/** files needed by some entries only, loaded when one is first used @param {string[]} files */
const got = new Map(), need = (...files) => files.reduce((p, f) => p.then(() => root.S88Later?.waits(f) || got.has(f) ? null : root.S88Later?.sure()).then(() => root.S88Later?.waits(f) ? root.S88Later.need(f) : got.get(f) || (got.set(f, new Promise((ok, no) => { const s = document.createElement('script'); s.src = f; s.onload = ok; s.onerror = () => { got.delete(f); no(new Error(msg('browse-did-not-load', { name: f }))); }; document.body.append(s); })), got.get(f))), Promise.resolve());

const SHELVES = [
  ['sounds', 'Sounds', 'pSound', 'Instruments and drum kits'], ['effects', 'Effects', 'fx:VERBLAB', 'For one sound, or shared by all'], ['parts', 'Parts', 'T_TABLE', 'What sounds and patterns are made of'],
  ['songs', 'Songs', 'pSong', 'Whole songs and scores to open'], ['genres', 'Genres', 'pBand', 'Each writes a new song'], ['racks', 'Racks', 'T_OSC', 'Synths, drum machines and modular racks to put on a track'], ['room', 'Room', 'cube16', 'Instruments, machines and tape that act on each other'], ['studios', 'Studios', 'studioOsc', 'Rooms to play and build in'], ['pictures', 'Pictures', 'pVid', 'For the video that plays with a song'],
  ['learn', 'Learn', 'mCOURSE', 'Lessons to do'], ['scripts', 'Scripts', 'studyCode', 'SPL to read, run and change'], ['commands', 'Commands', 'grid16', 'Everything the app can do, by name'],
];
// a shelf of the sounds' library, and the shelf here
const LIB = { Instruments: 'sounds', Kits: 'sounds', Effects: 'effects', Phrases: 'parts', Parts: 'parts' };
// commands by the first word of their names
const GROUP = Object.fromEntries(Object.entries({ Song: 'arrange section scene song cue form meter tempo free marker colour', Playing: 'transport perf dj loop loss play jam remix machine beat hand chalk', Notes: 'score cell roll note phrase groove place words notes pattern step pat gen motif sel tune line signs verse', Chords: 'chord chords prog tuning key scale cof changes theory', Sounds: 'track sound op lfo mod env zone voice preset patch kit pad n9 vec speech wind model vector neuron instrument hear controls', Movement: 'auto mangle sub lane morph transform', 'Effects and mix': 'insert fx mix group master eq bus reference plugin', Recording: 'aud audio clip sung midi smp sample take tape comp io', Video: 'vid paint solid motion icon film visualLab videotape newSchool', Building: 'design cube rack net host sdk spl macro path paths console table fm', Learning: 'lesson studio course drum dnb rhythm voices synthbook notice', Chips: 'chip drv', Rooms: 'room stand drone west life builder radiophonic copier chordHarp frogs tide purl proof stoats chance weather game', Genres: 'band genre', 'Finding the way': 'go view menu filter follow text pop help keys dialog library list edit limits', Files: 'file files disk memory init presets feedback' }).flatMap(([k, l]) => l.split(' ').map(w => [w, k])));

// Only presentation is localized. The command id remains the searchable, executable name.
const msg = window.S88L10n.t;
const commandText = {
  'transport.toggle': {
    label: () => msg('command-transport-toggle-label'),
    doc: () => msg('command-transport-toggle-doc')
  }
};
root.S88Browse = g => {
const M = root.S88, L = root.S88L, C = root.S88C, A = root.S88App, O = root.S88Ops, Lib = root.S88Library, SK = root.S88SoundKinds, Au = root.S88Audition;
// the drawing of a family of sounds, where a sound has none of its own (ui/kit/synth-icons.js)
/** @type {Record<string, string>} */
const DRAWN = { Init: 'OSC', Keys: 'PIANO', Guitar: 'GUITAR', Bass: 'PLUCK', Strings: 'BOW', Brass: 'BRASS', Woodwind: 'FLUTE', Voice: 'VOICE', Mallets: 'STRUCK', Synth: 'OSC', Texture: 'SPECTRA', Drums: 'DRUM', 'Drum kits': 'KIT', Operators: 'FM', 'Voice recipes': 'VECTOR', 'Wave cubes': 'TABLE', Recordings: 'AUDIO', Racks: 'RACK' };
/** @type {Record<string, string>} */
const FX = { Space: 'VERBLAB', Echo: 'DELAYLAB', Modulation: 'MODLAB', Drive: 'FUZZLAB', Dynamics: 'LIMITLAB', Filter: 'FILTERLAB', Pitch: 'PITCHLAB', Rhythm: 'BEATLAB', Wear: 'FUZZLAB', Chains: 'USER', 'Effect circuits': 'USER', 'Aging machines': 'FUZZLAB', Grooves: '', Mangles: '' };
/** @param {number} _i @param {string} fam */
const drawn = (_i, fam) => (DRAWN[fam] ? 'synth:' + DRAWN[fam] : FX[fam] ? 'fx:' + FX[fam] : fam === 'Grooves' ? 'synth:DRUM' : 'studyCode');
/** your own, kept in this browser: sounds, kits and songs, first in their shelves */
async function mine(add) {
  const own = async k => { await L.refreshUser(k).catch(() => {}); return (L.user[k] || []).map(u => { try { return { ...(typeof u.json === 'string' ? JSON.parse(u.json) : u.json), name: u.name }; } catch (e) { return null; } }).filter(Boolean); };
  for (const x of await own('patches')) if (x.patch) add('sounds', 'Yours', { id: 'mine:patches/' + x.name, name: g.nice(x.name), says: msg('browse-sound'), icon: 'synth:OSC', hear: true, use: true, del: () => L.api('deletePreset', 'patches', x.name), kept: { kit: false, ops: (s, t = 0) => [O.set(['tracks', t, 'patch'], M.patch(O.clone(x.patch)))] } });
  for (const x of await own('kits')) if (x.kit) add('sounds', 'Yours', { id: 'mine:kits/' + x.name, name: g.nice(x.name), says: msg('browse-kit'), icon: 'synth:KIT', hear: true, use: true, del: () => L.api('deletePreset', 'kits', x.name), kept: { kit: true, ops: (s, t = 0) => [O.set(['tracks', t, 'kit'], x.kit.map((p, k) => M.patch({ note: 36 + k, ...O.clone(p) })))] } });
  for (const x of root.S88Hosts.saved()) {
    // (a preset of a rack stands with the racks, under its synth)
    add(x.of ? 'racks' : 'sounds', x.of ? 'Yours' : x.family || 'Yours', {
      id: 'mine:instruments/' + x.name, name: x.name,
      says: msg('browse-instrument'), icon: x.of ? 'synth:RACK' : 'studioOsc', use: true, hear: x.id === 'rack',
      del: () => root.S88Hosts.forget(x.name), saved: x
    });
  }
  if (root.S88Rooms) for (const name of root.S88Scripts.all()) {
    add('scripts', 'Yours', { id: 'spl:mine/' + name, open: true, name,
      says: msg('browse-script'), icon: 'studyCode', del: () => C.exec('macro.remove', { name }) });
  }
  // (the server's scores are in a room of their own: here is its door)
  if (await A.scores?.check()) add('songs', 'Scores', { id: 'room:scores', name: msg('rooms-scores'), says: msg('scores-count', { count: A.scores.summary()?.counts.available ?? 0 }), icon: 'studyNotes', open: true });
  for (const x of await L.api('listSongs').catch(() => null) || []) add('songs', 'Yours', { id: 'mine:songs/' + x.name, name: g.nice(x.name), says: x.modified ? root.S88L10n.date(new Date(x.modified)) : '', icon: 'pSong', hear: true, use: true, verb: msg('app-open'), del: () => L.api('deleteSong', x.name), kept: { entry: x.name, song: () => A.keptSong(x.name) } });
}
/** a thing of yours thrown away */
async function remove(e) { if (!e.del) return false; stop(); await e.del(); await again(); return true; }
/** the lists made again: something was kept or thrown away */
// (what was listed can be found until the new lists are ready)
async function again() { if (!coming) return; coming = make(); await coming; if (g.shelvesChanged) g.shelvesChanged(); }
root.addEventListener?.('s88instruments', () => {
  if (coming) again();
});
// (until the lists are read, the shelves by their names, with nothing on them)
let shelves = SHELVES.map(([id, name, icon, about]) => ({ id, name, icon, about, families: [], n: 0 })), byId = new Map(), coming = null;
let hay = null; // (what a search looks in: made at the first)
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), sentence = s => { s = String(s || ''); return s && s === s.toUpperCase() ? s[0] + s.slice(1).toLowerCase() : s; };

// ---- what a sound needs before it can be put on a track
const loud = i => (i.kind === 'patches' || i.kind === 'kits' ? null : i.kind === 'programs' ? ['spl-bridge.js'] : i.kind === 'racks' ? ['rack-studio.js'] : null);
async function readyFor(i) { const f = loud(i); if (f) await need(...f); if (i.kind === 'programs') await root.S88SplBridge.ensureReady(); await Promise.all(['patches', 'kits'].map(L.presetsReady)); }
SK.connect({ needs: readyFor, act: () => {}, part: () => {}, say: g.say, changed: () => {}, hear: t => { if (!g.playing()) setTimeout(() => g.hearSoon(t), 150); }, kits: () => L.loadPresets('kits'), patches: () => L.loadPresets('patches'), ready: () => Promise.all([Lib.ready(), ...['patches', 'kits'].map(L.presetsReady)]),
  program: item => root.S88SplBridge.programPatch(root.S88SplBridge.meta.n9SoundPresets.find(p => p.name === item.name), null) });

// ---- the ways a kind is used. For: what the button says. hear: a song to play. use: true when it went on
const SOUND = new Set(['instruments', 'patches', 'kits', 'programs', 'gm', 'drones', 'waves', 'recordings', 'racks']);
const presets = async kind => { await L.presetsReady(kind); return L.loadPresets(kind) || []; };
/** an effect as an insert of a sound */
const insertOf = async i => {
  if (i.lab) return M.insert({ type: i.lab });
  const p = Lib.named(await presets(i.kind), i.name);
  return p && (p.insert || (p.fx && root.S88.INSERT_TYPES.some(t => t.name === p.fx.type) ? { type: p.fx.type, p: p.fx.p, mix: 60 } : null));
};
// ---- what is not a sound: a chain, a circuit, an aging machine, a groove, a transform, one layer
const PARTS = { chains: ['chains.json'], effects: 1, wear: 1, mangles: 1, grooves: 1, ops: 1, recipes: 1 };
let chains = null; const chainOf = async i => Lib.named(chains || (chains = await getJson('presets/chains.json') || []), i.name);
const circuit = async i => { const m = await getJson('micro/' + i.ref + '.json'); if (!m) throw new Error(msg('browse-did-not-load', { name: i.name })); return m; };
const lively = l => (l || []).filter(x => x && x.type !== 'OFF');
/** the ops that put effects at the end of a sound's own */
const adds = (s, t, l) => {
  const have = lively(s.tracks[t].inserts), next = have.concat(l);
  if (next.length > 15) return [O.set(['tracks', t, 'inserts'], next)];
  const grid = M.gridOf(s.tracks[t], next);
  return [O.set(['tracks', t, 'inserts'], grid.inserts), O.set(['tracks', t, 'joins'], grid.joins)];
};
/** the ops that put a built circuit M at the end of sound T, set to P */
const circuitOps = (m, t, p) => s => { const mc = (s.micro || []).slice(); let n = mc.findIndex(x => x && x.name === m.name && x.spl === m.spl); if (n < 0) { if (mc.length >= 64) throw new Error(msg('browse-song-is-full-of-effects', { most: 64 })); n = mc.push(m) - 1; } return [O.set(['micro'], mc), ...adds(s, t, [M.insert({ type: 'USER', prog: n, p: (p && p.length === (m.knobs || []).length ? p : m.defaults || [50, 50, 50, 50]).slice(0, 16) })])]; };
/** the ops that put a chain's shared effects on buses of the song, and what sound T sends to them */
const chainSends = (s, t, c, fx) => {
  const Q = root.S88SendsToBuses, own = Q.toBuses({ fxOrder: c.fxOrder, tracks: [{ sends: c.sends.slice() }], fx: c.fx.map((n, k) => { const f = n && (Lib.named(fx, n) || {}).fx; return f ? { ret: 70, ...f, feed: (c.feeds || [])[k] || 0 } : { type: 'OFF' }; }) });
  const list = s.buses || [], n = own.buses.length, at = list.length, all = at + n;
  if (n !== c.fx.filter(Boolean).length) throw new Error(msg('browse-did-not-load', { name: c.name }));
  if (all > M.MAX_BUSES) throw new Error(msg('browse-max-buses', { count: M.MAX_BUSES }));
  if (!n) return [];
  c.fx.filter(Boolean).forEach((name, k) => { const bus = own.buses[k]; if (bus) bus.name = name.slice(0, 24); });
  const later = l => (l || []).length ? Array(at).fill(0).concat(l) : [];
  return [O.set(['buses'], list.concat(own.buses.map(b => ({ ...b, sends: later(b.sends), sendPre: later(b.sendPre) })))),
    O.set(['tracks', t, 'sends'], Array.from({ length: all }, (_, k) => k < at ? (s.tracks[t].sends || [])[k] || 0 : own.tracks[0].sends[k - at] || 0))];
};
const written = (s, t, k) => { const p = s.tracks[t].patterns[g.patAt(k, t)]; return !!(p?.notes.length || p?.mangles?.length); };
/** Where a groove goes, which is a beat and its bass line: the one that fits it on the track in front, and the other where nothing
 *  is written yet. A line of one's own is not written over while the drums still wait for a beat. */
function groovePlaces(s, t, k) {
  if (s.tracks[t].mode === 4) return [s.tracks.findIndex(tr => tr.mode === 3)].filter(n => n >= 0 && g.patAt(k, n) >= 0);
  const drums = s.tracks.findIndex((tr, n) => tr.mode === 3 && g.patAt(k, n) >= 0 && !written(s, n, k));
  if (s.tracks[t].mode !== 3) return drums < 0 ? [t] : written(s, t, k) ? [drums] : [drums, t];
  const bass = s.tracks.findIndex((tr, n) => tr.mode < 3 && /bass/i.test(tr.name) && g.patAt(k, n) >= 0 && !written(s, n, k));
  return bass < 0 ? [t] : [t, bass];
}
/** the ops of a groove in part K, and the tracks it is on. A song with no note yet takes its tempo too,
 *  unless it has one of its own */
async function grooveOps(t, i, k) {
  const x = Lib.named(await presets('grooves'), i.name), s = M.song, half = n => (s.tracks[n].mode === 3 ? x.drums : x.bass);
  const on = groovePlaces(s, t, k).filter(half);
  if (!on.length) throw new Error(msg('browse-has-no-bass-line', { name: i.name })); // (one that somebody kept can be a beat alone)
  const empty = !s.tracks.some(tr => tr.clips?.length || tr.patterns.some(p => p.notes.length));
  const ops = on.flatMap(n => {
    const p = g.patAt(k, n), tr = s.tracks[n];
    if (p >= 0) return root.S88Edits.replacePattern(s, n, p, O.clone(half(n)));
    // (the track in front rests in this part: it is given a pattern of its own to play there)
    return [O.set(['tracks', n, 'patterns'], tr.patterns.concat({ mangles: [], lanes: [], ...O.clone(half(n)) })), ...root.S88Edits.setCell(s, k, n, tr.patterns.length)];
  });
  if (x.swing >= 50 && x.swing <= 75) ops.push(O.set(['swing'], x.swing));
  if (empty && x.bpm && s.bpm === root.S88DawBlank().bpm) ops.push(O.set(['bpm'], x.bpm));
  return { on, ops };
}
/** the ops of a part of a sound or of a pattern, on sound T and its pattern P, as a function of the song */
async function partOps(t, i, p, whole) {
  if (i.kind === 'effects') return circuitOps(await circuit(i), t);
  if (i.kind === 'wear') { const c = A.AGING.find(x => x.id === i.ref); if (!c) throw new Error(msg('browse-is-not-here', { name: i.name })); return s => adds(s, t, c.units.map(u => M.insert({ ...u, on: 1 }))); }
  if (i.kind === 'chains') { const c = await chainOf(i), ins = await presets('inserts'), fx = await presets('fx'), sound = c.sound && Lib.items().find(x => x.name === (c.sound.patch || c.sound.kit) && x.kind === (c.sound.kit ? 'kits' : 'patches')), put = whole && sound ? await SK.itemOps(t, sound) : () => [];
    const list = c.inserts.map(n => Lib.named(ins, n)?.insert);
    if (list.some(x => !x?.type)) throw new Error(msg('browse-did-not-load', { name: c.name }));
    return s => { const grid = M.gridOf(null, list.map(x => M.insert(x))); return put(s).concat(O.set(['tracks', t, 'inserts'], grid.inserts), O.set(['tracks', t, 'joins'], grid.joins), O.set(['tracks', t, 'width'], c.width ?? 100), ...chainSends(s, t, c, fx)); }; }
  if (i.kind === 'mangles') { const x = Lib.named(await presets('mangles'), i.name); return () => [O.set(['tracks', t, 'patterns', p, 'mangles'], O.clone(x.mangles || []))]; }
  if (i.kind === 'ops') { const x = Lib.named(await presets('ops'), i.name); return s => { const tr = s.tracks[t]; if (tr.mode === 3 || tr.mode === 4) throw new Error(msg('browse-not-the-drums')); const k = whole ? 0 : Math.max(0, SK.mainOp(tr.patch)); return whole ? [O.set(['tracks', t, 'patch'], M.patch({ name: i.name.slice(0, 24), algo: 11, ops: [O.clone(x.op)] }))] : [O.set(['tracks', t, 'patch', 'ops', k], M.op(O.clone(x.op)))]; }; }
  if (i.kind === 'recipes') { await need('spl-bridge.js'); await root.S88SplBridge.ensureReady(); const x = root.S88SplBridge.meta.n9Recipes.find(q => q.name === i.ref); if (!x) throw new Error(msg('browse-is-not-here', { name: i.name })); const op = await recipeOp(x); return s => { if (s.tracks[t].mode === 3 || s.tracks[t].mode === 4) throw new Error(msg('browse-not-the-drums')); return [O.set(['tracks', t, 'patch'], M.patch({ name: i.name.slice(0, 24), algo: 11, cut: 127, ops: [op] }))]; }; }
}
/** a NEURON recipe as one layer */
/** a recipe as one voice, with all it says of the singer too */
async function recipeOp(r) { const n = (v, hi, d = 0) => Math.max(0, Math.min(hi, Math.round(v ?? d))), inst = await root.S88SplBridge.neural9Of({ core: n(r.ca, 11), prog: n(r.pa, 191), cube: r.cube, pcm: r.pcm }, { core: n(r.cb, 11), prog: n(r.pb, 191), cube: r.cube, pcm: r.pcm });
  if (r.soft != null) Object.assign(inst.play, { soft: r.soft, loud: r.loud });
  // Narrow body resonances need per-key measurements. For smoother
  // instruments interpolate the five octave anchors from C2 to C6.
  const curve = (/** @type {number[]} */ values) => values.length === 5 ? Array.from({ length: 49 }, (_, i) => {
    const k = Math.min(3, Math.floor(i / 12)), t = i / 12 - k;
    return (values[k] ?? 0) * (1 - t) + (values[k + 1] ?? 0) * t;
  }) : values;
  if (r.balance || r.cents) inst.keys = { lo: 36 };
  if (r.balance) inst.keys.db = curve(r.balance);
  if (r.cents) inst.keys.cents = curve(r.cents);
  if (r.variation) inst.parts.find((/** @type {{ kind: string; set: { variation?: unknown } }} */ p) => p.kind === 'ddsp').set.variation = r.variation;
  if (r.trim) inst.gain *= 10 ** (r.trim / 20);
  return M.op({ type: 'BUILT', inst: O.clone(inst), level: 100, ratio: 3, keytrack: 1, unison: 1, detune: 0, vel: r.vel ?? 50, pos: n(r.morph, 127), posY: n(r.matter, 127, 64), posZ: n(r.drive, 127, 64), pw: n(r.matter_b ?? (r.matter ?? 64) * 100 / 127, 100), fb: n(r.drive_b ?? (r.drive ?? 64) * 100 / 127, 100), damp: n(r.uni, 100, 50), snap: n(r.strike, 100, 0), cons: n(r.bright, 100, 58), breath: n(r.space, 100, 40), env: { a: 5, d: 900, s: 80, r: 350, ...(r.env || {}) },
    ...(r.vt != null ? { voiceType: r.vt, style: r.style || 0, choir: r.choir || 1, harmony: r.harmony || 0, effort: r.effort ?? 58, singRing: r.ring ?? 30, growl: r.growl || 0, diction: 72, legato: 50 } : {}) }); }
async function partHeard(i) {
  const drums = i.kind === 'grooves' || !!(Lib.phrase(i) || {}).drums;
  if (i.kind === 'ops' || i.kind === 'recipes') { const f = await partOps(0, i, 0, true); return Au.sample(f, { notes: [[0, 60, 7, 100], [8, 64, 7, 100], [16, 67, 14, 100]] }); }
  if (i.kind === 'chains') { const c = await chainOf(i), f = await partOps(0, i, 0, true), s = Au.sample(f, { notes: c.notes }, { drums: !!c.sound.kit, bpm: c.bpm }); const q = s.tracks[0].patterns[0]; q.len = c.len; q.notes = c.notes.map(([a, n, l, v]) => ({ s: a, n, l, v, p: 100, c: 0, r: 1, o: 0 })); return s; }
  const put = await SK.itemOps(0, Lib.get(drums ? 'kits:boom-kit' : 'patches:poly-synth')), s = Au.sample(put, Lib.phrase(i) || { notes: [[0, 48, 4, 100], [4, 55, 4, 100], [8, 60, 4, 100], [12, 63, 4, 100], [16, 48, 4, 100], [20, 55, 4, 100], [24, 60, 8, 100]] }, { drums }); return O.applyAll(s, (await partOps(0, i, 0, true))(s));
}
/** what a tile is, for hearing and using it: an aging machine is named by its id alone */
const itemOf = e => e.item || (/^aging:/.test(e.id) ? { kind: 'wear', ref: e.id.slice(6), name: e.name } : null);
async function heardAs(e) {
  if (e.program) return Au.sample(s => [
    O.set(['micro'], [e.program]),
    O.set(['tracks', 0, 'inserts'], [{ type: 'USER', prog: 0, on: 1, mix: 100, p: e.program.defaults.slice() }])
  ], { notes: [[0, 48, 16, 100], [16, 55, 16, 100]] });
  if (e.hit) return Au.sample(() => [O.set(['tracks', 0, 'kit'], [M.patch({ note: 36, ...O.clone(e.hit) })])], { drums: { K: 'x.......x...x...' } }, { drums: true });
  if (e.saved) {
    const d = await root.S88Hosts.read(e.saved.src);
    if (d.error) throw new Error(d.error);
    return Au.sample(s => root.S88Hosts.presetOps(s, 0, d.data).ops,
      Lib.phrase(e) || { notes: [[0, 60, 12, 100]] });
  }
  const i = itemOf(e); if (e.kept) return e.kept.song ? e.kept.song() : Au.sample(e.kept.ops, e.kept.kit ? null : { notes: [[0, 60, 7, 100], [8, 64, 7, 100], [16, 67, 14, 100]] }, { drums: !!e.kept.kit }); if (i && PARTS[i.kind]) return partHeard(i);
  if (e.shelf === 'songs') return (await songOf(e)).song; if (e.shelf === 'genres') return A.bandMake(e.src.raw.name, 1);
  if (i.kind === 'recordings') return Au.sample(() => [O.set(['tracks', 0, 'patch'], M.patch({ name: 'RECORDING', algo: 11, cut: 127, ops: [M.op({ type: 'SAMPLE', sample: i.ref, env: { a: 2, d: 3000, s: 100, r: 250 } })] }))], { notes: [[0, 60, 30, 110]] });
  if (i.kind === 'instruments') return Au.sample(await SK.itemOps(0,i),{notes:[[0,i.home,12,100]]},{drums:i.family === 'drums'});
  if (SOUND.has(i.kind)) { await readyFor(i); return Au.sample(await SK.itemOps(0, i), Lib.phrase(i) || { notes: [[0, 60, 12, 100]] }, { drums: i.kind === 'kits' }); }
  if (i.lab === 'PITCHLAB') return Au.sung(M.insert({ type: i.lab }));
  const drums = Lib.phrase(i) && Lib.phrase(i).drums, base = Lib.get(drums ? 'kits:boom-kit' : 'patches:poly-synth'), put = await SK.itemOps(0, base);
  if (i.kind === 'inserts') { const q = await insertOf(i); return Au.sample(s => put(s).concat(q ? [O.set(['tracks', 0, 'inserts'], [M.insert(q)])] : []), Lib.phrase(i), { drums }); }
  const f = (Lib.named(await presets('fx'), i.name) || {}).fx; return Au.sample(s => put(s).concat(f ? A.sentTo(s, 0, { preset: { ret: 70, ...f } }, 80) : []), Lib.phrase(i), { drums });
}
async function songOf(e) {
  if (e.kept) return { song: await e.kept.song() };
  if (e.src.kind === 'song') {
    const r = await fetch('songs/' + e.src.file);
    if (!r.ok) throw new Error(msg('browse-that-song-did-not-open'));
    return { song: await r.json() };
  }
  await need('kernel.js', 'song-runner.js');
  const r = await root.S88Songs.run(await (await fetch(e.src.path)).text());
  if (!r.ok) throw new Error(r.error);
  const credit = e.src?.kind === 'repertoire' && root.S88Scores?.creditForBuiltIn?.(e.src.raw);
  if (credit && r.song && !r.song.note) r.song.note = credit;
  return r;
}
/** the ops that put an effect, or what changes the notes, on the sound and the part of a song of one track, or null: it is not one */
function onto(e) {
  if (e.program) return circuitOps(e.program, 0);
  const i = itemOf(e);
  if (!i || e.kept) return null;
  if (['effects', 'wear', 'chains', 'mangles'].includes(i.kind)) return async s => (await partOps(0, i, 0))(s);
  if (i.kind === 'inserts') return async s => { const q = await insertOf(i); return q && adds(s, 0, [M.insert(q)]); };
  if (i.kind !== 'fx') return null;
  return async s => {
    const f = (Lib.named(await presets('fx'), i.name) || {}).fx;
    return f && A.sentTo(s, 0, { preset: { ret: 70, ...f } }, 80);
  };
}
// (ui/browse-hear.js, once something is to be heard: until then nothing is)
let made = null; const watchers = [], H = () => { if (!made) { made = root.S88BrowseHear(g, { sample: heardAs, songOf, on: onto }); for (const f of watchers.splice(0)) f(); } return made; };
/** whether what the pointer rests on is heard */
const AUTO = 's88.library.point', auto = { get on() { try { return localStorage.getItem(AUTO) !== '0'; } catch { return true; } }, set on(v) { try { localStorage.setItem(AUTO, v ? '1' : '0'); } catch { /* (for as long as the page is open) */ } if (!v && made?.pointing) stop(); } };
const hear = (...a) => H().hear(...a), stop = () => made?.stop(), on = () => made?.on || '';
/** F is told what is heard @returns {() => void} it is told no more */
const watchHearing = f => { if (made) return made.watch(f); let off = /** @type {(() => void) | null} */ (null); const later = () => { off = H().watch(f); }; watchers.push(later); return () => { const i = watchers.indexOf(later); if (i >= 0) watchers.splice(i, 1); off?.(); }; };
/** the studio a tile is, where a track can have it as its instrument (ui/os/core/host-studios.js), or null */
const hostOf = id => { const [k, n] = [id.split(':')[0], id.slice(id.indexOf(':') + 1)], d = k === 'lab' ? root.S88Hosts.get({ drone: 'drone', 'stellate-85': 's85', 'machine-builder': 'builder' }[n]) : k === 'studio' ? root.S88Hosts.get(n) : null; return d && d.build ? d : null; };
/** the patch of a drum: a kit's, a recording played whole, or an instrument for one drum */
async function drumOf(e) {
  if (e.hit) return O.clone(e.hit);
  const i = itemOf(e), root0 = i.kind === 'recordings' && (M.samples.find(q => q && (q.group || q.name) === i.ref) || {}).root;
  if (root0) return { ...SK.hit(e.name, i.ref), note: root0 };
  const p = (await heardAs(e)).tracks[0];
  if (!p.patch || p.host) throw new Error(msg('browse-not-the-drums'));
  return p.patch;
}
/** a drum put on a pad, or by itself on a track; a recording in the place of a clip. One step of undo */
async function usePart(e, t, { pad, clip }, current) {
  const tr = M.song.tracks[t], name = e.name.toUpperCase().slice(0, 24);
  if (clip != null) {
    const was = (tr.clips || [])[clip], i = itemOf(e);
    if (!was || i?.kind !== 'recordings') throw new Error(msg('browse-not-in-a-clip', { name: e.name }));
    await readyFor(i);
    const { media } = await SK.clip(i), { off, len, hits, ...kept } = was;
    void off; void len; void hits;
    if (!current() || M.song.tracks[t]?.clips?.[clip] !== was) return false;
    if (!g.edit([O.set(['tracks', t, 'clips', clip], root.S88Clips.tidy({ ...kept, media, name: e.name.slice(0, 40) }))], 'USE ' + name)) return false;
    root.S88Takes.sync();
    g.say(msg('browse-is-now', { track: was.name || g.nice(tr.name), name: e.name }));
    return true;
  }
  if (tr.mode === 3 && pad == null) pad = g.U.pad || 0;
  if (tr.mode === 3 ? !tr.kit[pad] : tr.mode === 4) throw new Error(msg('browse-not-the-drums'));
  const patch = await drumOf(e), was = tr.mode === 3 ? g.padsOf(tr)[pad] : g.nice(tr.name);
  if (!current()) return false;
  if (C.exec('sound.put', { sound: { patch }, name }, { at: { track: t, ...(tr.mode === 3 ? { pad } : {}) }, label: 'USE ' + name }) === false) return false;
  g.say(msg('browse-is-now', { track: was, name: e.name }));
  g.hearSoon(t, tr.mode === 3 ? pad : undefined);
  return true;
}
/** a sound on a track of its own, after the others */
async function useNew(e, t, current) {
  await need('library-preview.js');
  const one = await heardAs(e), n = M.song.tracks.length;
  if (!current() || !root.S88LibraryPreview.put(e, one, t, true)) return false;
  g.U.t = n;
  g.say(msg('browse-is-new', { name: e.name }));
  g.hearSoon(n);
  return true;
}
/** what a command must be told, besides which track: [[name, type]] */
// (a command that waits says by sets that it has a value: to read that would run its file)
const lacks = c => Object.entries(c.args || {}).map(([k, v]) => [k, String(v?.type || v)])
  .filter(([k, type]) => k !== 't' && !type.endsWith('?')).concat((c.sets || c.value) ? [['value', 'num|str']] : []);
/** can it be done from here? One word or number can be asked for, and no more */
const doable = c => { const l = lacks(c); return !c.danger && (!l.length || l.length === 1 && /int|num|str/.test(l[0][1])); };
/** A command done: on track T where it takes one. What it must be told is asked for, with what stands now to begin from */
function carryOut(c, t, told) {
  const args = 't' in (c.args || {}) ? { t } : {}, [need] = lacks(c), now = C.describe(c.id, args);
  const no = a => { if (C.can(c.id, a)) return false; g.say(C.whyNot(c.id, a) || msg('browse-not-here')); return true; };
  if (!need) return !no(args) && C.exec(c.id, args) !== false;
  if (!now.enabled && (c.requires || c.value)) { g.say(now.why || msg('browse-not-here')); return false; }
  const [name, type] = need, choices = now.opts || [], few = choices.length < 17 ? choices.join(', ') : '';
  const range = choices.length ? few : now.min == null ? '' : now.min + ' – ' + now.max;
  if (told != null) { const given = { ...args, [name]: told }; return !no(given) && C.exec(c.id, given) !== false; }
  root.S88Host.prompt({ title: C.labelOf(c.id, args) || c.id, text: [now.tip, range].filter(Boolean).join('. '),
    value: choices.length ? now.text : String(now.value ?? ''), max: 40 }, said => {
    const at = choices.findIndex(o => Words.fold(o) === Words.fold(said)), n = parseFloat(String(said).replace(',', '.'));
    if (choices.length && at < 0 || !choices.length && !type.includes('str') && !Number.isFinite(n))
      return g.say(range || msg('browse-not-here'));
    const given = { ...args, [name]: at >= 0 ? at : Number.isFinite(n) && now.kind !== 'text' && type !== 'str' ? n : said };
    if (!no(given)) C.exec(c.id, given);
  });
  return true;
}
// Stopping an audition is independent of cancelling a choice still loading.
let useTurn = 0;
function cancelUse() { ++useTurn; }
/** the instrument with a page of its own that E is, as instrument.load knows it (ui/os/app/rack-presets.js): a rack, a drawn synth, a drum
 * machine, or a preset of your own. '' is none */
const plug = e => e?.saved ? 'mine:instruments/' + e.saved.name : e?.src?.kind !== 'rack' ? '' : e.src.kit ? (e.item ? 'kit:' + e.item.name : '') : 'rack:' + e.src.id;
/** whether track T can have it: a drum machine goes on the drums, and the rest where keys play */
const fits = (e, t) => { const tr = M.song.tracks[t]; return !!tr && (e.src?.kit || e.saved?.id === 'drums' ? tr.mode === 3 : tr.mode < 3); };
/** put on sound T, or opened as the song. One step of undo */
const use = (e, t, at = {}) => { const going = putOn(e, t, at); return root.S88Loading?.after.wait('use', going) || going; };
async function putOn(e, t, at) {
  const mine = ++useTurn, song = M.song.id;
  const current = () => mine === useTurn && song === M.song.id;
  stop();
  const tr = M.song.tracks[t], i = itemOf(e);
  try {
    // (an instrument that this track cannot have comes on one of its own)
    const id = at.clip == null && at.pad == null && plug(e);
    if (id) {
      const fresh = at.add || !fits(e, t), n = M.song.tracks.length, was = tr && g.nice(tr.name);
      if (await C.exec(fresh ? 'instrument.add' : 'instrument.load', fresh ? { id } : { id, t }) === false || M.song.id !== song) return false;
      const on = fresh ? n : t; if (!M.song.tracks[on]) return false;
      Object.assign(g.U, { t: on, tab: 'sound', ...(innerWidth > 820 ? { shut: false } : {}) }); A.U.track = on; g.paint();
      g.say(fresh ? msg('browse-is-new', { name: e.name }) : msg('browse-is-now', { track: was, name: e.name })); g.hearSoon(on);
      return true;
    }
    if (at.add) return await useNew(e, t, current);
    // (one drum goes on the pad that has its like, or on the pad in front)
    const drum = at.pad == null && tr.mode === 3 && !e.hit && root.S88LibraryPreview?.single(e);
    if (drum) {
      const what = root.S88LibraryPreview.HIT.exec(e.name)?.[1].toLowerCase(), open = /open/i.test(e.name);
      const pad = g.padsOf(tr).findIndex(n => what && n.toLowerCase().includes(what) && open === /open/i.test(n));
      at = { ...at, pad: pad < 0 ? g.U.pad || 0 : pad };
    }
    if (at.clip != null || at.pad != null || e.hit) return await usePart(e, t, at, current);
    const piece = e.table && e.src.path, step = piece && root.S88Doc.history.at(-1);
    if (piece || e.shelf === 'songs' || e.shelf === 'genres') {
      const genre = e.shelf === 'genres';
      g.say(genre ? msg('browse-writing-a-song') : msg('browse-opening', { name: e.name }));
      const r = genre
        ? { song: await A.bandMake(e.src.raw.name, 1 + Math.floor(Math.random() * 9000)) }
        : await songOf(e);
      const name = genre ? g.nice(e.src.raw.name).slice(0, 24) : piece ? root.S88L10n.fromKey('tablething-start-' + e.table) : r.song.name;
      if (piece && step !== root.S88Doc.history.at(-1)) return false;
      const open = s => g.openSong(s, name, e.kept?.entry);
      if (r.media?.length) {
        if (!await A.openRecorded(r, current, open)) return false;
      } else if (!current() || !open(r.song)) return false;
      if (piece) { e.opened = M.song.id; g.enter(e.id); }
      g.say(msg(genre ? 'browse-new-song-is-open' : 'files-is-open-undo-brings-the-last',
        { name: e.name }));
      return true;
    }
    if (e.plugin) {
      const role = e.plugin.isInstrument ? 'instrument' : 'effect';
      if (C.exec('plugin.load', { t, role, plugin: e.plugin }) === false) return false;
      g.say(msg('browse-is-on', { name: e.name, track: g.nice(tr.name) }));
      return true;
    }
    if (e.shelf === 'commands') return carryOut(e.src, t, e.told);
    // (a studio, with what is in it now when it is open; and one of your own instruments. It is opened there, on the track)
    // (a room to begin with is gone into)
    if (e.table) { g.enter(e.id); return true; }
    if (e.host) { const was = g.nice(tr.name); if (C.exec('track.studio', { t, id: e.host.id, name: e.host.title, ...(e.now ? { state: e.now() } : {}) }) === false) return false; g.U.t = t; g.enter('room:face'); g.say(msg('browse-is-now', { track: was, name: e.name })); return true; }
    if (e.kept) {
      if (e.kept.kit !== (tr.mode === 3))
        throw new Error(msg(e.kept.kit ? 'browse-a-kit-goes-on-the-drums' : 'browse-not-the-drums'));
      if (!g.edit(e.kept.ops(M.song, t), 'USE ' + e.name.toUpperCase())) return false;
      g.say(msg('browse-is-now', { track: g.nice(tr.name), name: e.name }));
      g.hearSoon(t);
      return true;
    }
    if (i && PARTS[i.kind]) {
      const inPart = i.kind === 'mangles' || i.kind === 'grooves';
      const p = inPart ? g.patAt(g.U.k, t) : 0;
      if (p < 0 && i.kind !== 'grooves') throw new Error(msg('browse-rests-here',
        { track: g.nice(tr.name), part: g.secName(g.U.k) }));
      const groove = i.kind === 'grooves' && await grooveOps(t, i, g.U.k);
      const ops = groove ? groove.ops : (await partOps(t, i, p))(M.song);
      if (!current() || !g.edit(ops, 'USE ' + e.name.toUpperCase())) return false;
      const on = (groove ? groove.on : [t]).map(n => g.nice(M.song.tracks[n].name));
      const track = new Intl.ListFormat(root.S88L10n.lang()).format(on);
      g.say(inPart ? msg('browse-is-on-in-part', { name: e.name, track, part: g.secName(g.U.k) })
        : msg('browse-is-on', { name: e.name, track }));
      if (!g.playing()) g.hearSoon(t);
      return true;
    }
    if (SOUND.has(i.kind)) {
      await readyFor(i);
      const track = M.song.tracks[t];
      if (!current() || !track) return false;
      const kit = i.kind === 'kits' || (i.kind === 'instruments' && i.family === 'drums');
      if (kit !== (track.mode === 3))
        throw new Error(msg(kit ? 'browse-a-kit-goes-on-the-drums' : 'browse-not-the-drums'));
      const was = g.nice(track.name);
      if (!await SK.load(t, i, current) || !current()) return false;
      g.say(msg('browse-is-now', { track: was, name: e.name }));
      return true;
    }
    if (i.kind === 'inserts') {
      const q = await insertOf(i);
      if (!current()) return false;
      if (!q?.type || q.type === 'OFF') throw new Error(msg('browse-did-not-load', { name: e.name }));
      if (!g.edit(adds(M.song, t, [M.insert(q)]), 'ADD ' + e.name.toUpperCase())) return false;
      g.say(msg('browse-is-on', { name: e.name, track: g.nice(tr.name) }));
      return true;
    }
    if (i.kind === 'fx') {
      const f = (Lib.named(await presets('fx'), i.name) || {}).fx;
      if (!current()) return false;
      if (!f?.type || f.type === 'OFF') throw new Error(msg('browse-did-not-load', { name: e.name }));
      const ops = A.sentTo(M.song, t, { preset: { ret: 60, ...f } }, 40);
      if (!g.edit(ops, 'ADD ' + e.name.toUpperCase())) return false;
      g.say(msg('browse-is-sent-to', { track: g.nice(tr.name), effect: e.name }));
      return true;
    }
  } catch (x) { if (current()) g.say(String(x.message || x)); return false; }
  return false;
}

// ---- the lists
async function make() {
  const ids = new Map();
  const [idx, scripts, scores, genres, menus, sounds] = await Promise.all([getJson('library-index.json'), getJson('spl/scripts.json'), getJson('spl/scores/index.json'), root.S88Drawers.labels('genres'), getJson('os/menus.json'), getJson('synthbook/pages/index.json'), Lib.ready(), need('kit/genre-picks.js', 'kit/shelf.js', 'sys-modules.js', 'studio-labs.js')]);
  const Sh = root.S88Shelf, NODE = new Map(Sh.TREE.flatMap(t => t.kids.map(k => [k.id, k]))), all = []; idx.repertoire = (scores || []).map(x => ({ name: x.title, path: 'spl/scores/' + x.id + '.spl', ...x })); idx.films = scripts.films || []; idx.micro = []; idx.loss = []; idx.soundPages = sounds || [];
  for (const k of ['studios', 'racks', 'pictures']) idx[k] = idx[k].map(x => ({ ...x, ...(scripts[k] || []).find(y => y.id === x.id) }));
  const add = (shelf, family, o) => { const e = { hear: false, use: false, open: false, about: '', says: '', ...o, shelf, family }; if (/^aging:/.test(e.id)) e.hear = e.use = true; if (!ids.has(e.id)) { ids.set(e.id, e); all.push(e); } return e; };
  await mine(add);
  if (M.hosting && M.host && typeof M.host.listPlugins === 'function') {
    const listed = await M.host.listPlugins().catch(() => []);
    for (const p of Array.isArray(listed) ? listed : []) {
      if (!p || p.blacklisted) continue;
      const shelf = p.isInstrument ? 'sounds' : 'effects';
      const id = 'plugin:' + (p.format || 'CLAP') + ':' + (p.pluginId || p.name);
      add(shelf, msg('folder-plug-ins'), {
        id,
        name: p.name || p.pluginId || 'Plugin',
        says: [p.vendor, p.format].filter(Boolean).join(' · '),
        about: [p.vendor, p.format, p.isInstrument ? msg('browse-instrument') : msg('rows-effect')].filter(Boolean).join(' '),
        icon: p.isInstrument ? 'synth:RACK' : 'fx:EXT HW',
        plugin: p,
        hear: false,
        use: true,
        verb: msg('browse-use'),
      });
    }
  }
  for (const lab of Sh.effectLabs(scripts)) {
    const name = Sh.nice(lab.name), id = 'inserts:' + lab.id;
    const item = { id, kind: 'inserts', lab: lab.makes, name, phrase: 'chord', home: 60 };
    add('effects', 'Labs', { id, name, item, icon: lab.icon, about: lab.about,
      hear: true, use: true, verb: msg('browse-use') });
  }
  const effectFolder = { Echo: 'Space and echo', Space: 'Space and echo',
    Modulation: 'Colour', Drive: 'Colour', Filter: 'Colour', Wear: 'Aging' };
  // the sounds' library. Racks stand on their own shelf, where all of them are; recipes are the parts of a NEURON voice
  const racks = new Map();
  // (an aging machine is on the shelf of effects, as aging:ID. The sounds' library has it again, by a name that is still answered to)
  const worn = [];
  // (an instrument and the General MIDI program that plays it have one name: the program says its number, so that they can be told apart)
  for (const item of SK.starters()) add('sounds', 'Instruments', {
    id:item.id, name:item.name, item, icon:'pSound', hear:true, use:true, verb:msg('browse-use')
  });
  const plain = new Set(Lib.items().filter(i => i.kind === 'patches').map(i => i.name));
  const called = i => i.kind === 'gm' && plain.has(i.name) ? i.name + ', GM ' + i.ref : i.name;
  for (const i of Lib.items()) { if (i.kind === 'wear') { worn.push(i); continue; } if (i.kind === 'racks') { racks.set(i.ref, i); continue; } if (/:(off|init)$/.test(i.id)) continue; const fam = i.kind === 'kits' ? 'Drum kits' : i.family, sound = SOUND.has(i.kind), fx = i.kind === 'inserts' || i.kind === 'fx';
    const folder = i.shelf === 'Effects' ? effectFolder[fam] || fam : fam;
    add(LIB[i.shelf] || 'parts', folder, { id: i.id, name: called(i), about: i.about, says: i.group === fam || i.group === 'Kit' ? '' : i.group, icon: drawn(i, fam), item: i, hear: sound || fx || !!PARTS[i.kind], use: sound || fx || !!PARTS[i.kind], verb: msg('browse-use') }); }
  const cat = root.S88SysModules.buildCatalog({ libIndex: idx, labApps: root.S88StudioLabs.APPS, customGenres: [], courses: (scripts.courses || []).map(c => ({ id: c.id, title: c.name })), tutorials: idx.tutorials, genresCatalog: genres });
  const rank = new Map(cat.all.map(it => [it, Sh.rank(it)])), inOrder = cat.all.slice().sort((a, b) => rank.get(a) - rank.get(b)); // (what teaches, from easy to hard)
  for (const it of inOrder) { const at = Sh.place(it), top = at.node.split('.')[0], shelf = SHELVES.find(s => s[0] === top) ? top : { rack: 'racks', picture: 'pictures', lab: 'studios', studio: 'studios' }[it.kind] || ''; if (!shelf || it.kind === 'doc' || Sh.twin(it.uid)) continue;
    const r = it.kind === 'rack' && (it.kit ? Lib.get('kits:' + it.kit) : racks.get(it.id)), song = shelf === 'songs' || shelf === 'genres'; add(shelf, at.head && shelf === 'songs' ? at.head : (NODE.get(at.node) || { name: 'Others' }).name, { id: it.uid, name: Sh.title(it), ...(it.kind === 'repertoire' ? { set: at.set, no: it.raw.no || 0, plays: Sh.plays(it) } : null), about: sentence(String(it.about || '').replace(/^@title .*/, '')), says: Sh.detail(it), icon: Sh.icon(it), src: it, item: r || null, hear: song || !!r, use: song || !!r || !!hostOf(it.uid), host: hostOf(it.uid), verb: shelf === 'genres' ? msg('browse-write-a-song') : song ? msg('app-open') : msg('browse-use'), open: !song && shelf !== 'pictures' }); }
  // (a whole room to begin with. The page has its name in the person's language, and its address is room/ID)
  for (const e of all) if (e.src?.kind === 'room') Object.assign(e, { table: e.src.id, name: (e.src.path ? '♪ ' : '') + (e.src.id === 'first' ? msg('tabletop-start-first') : e.src.id === 'air' ? msg('tabletop-start-air') : root.S88L10n.fromKey('tablething-start-' + e.src.id)), hear: false, open: true });
  for (const i of worn) if (ids.has('aging:' + i.ref)) ids.set(i.id, ids.get('aging:' + i.ref));
  // (the machine's own effects, by name: known without running the file that has them)
  const later = root.S88Later, factory = name => later && !later.ran('os/core/micro-ported.js') ? later.knows('programs', name) : !!root.S88Micro.OWN?.[name];
  const S = { lines: 'Songs in one line', lessons: 'Lessons', examples: 'Examples', instruments: 'Instruments', voices: 'Voices', panels: 'Panels', effects: 'Effects', mangles: 'Mangles', 'clip-mangles': 'For recordings' };
  for (const k of Object.keys(S)) { const seen = new Set(); for (const x of scripts[k] || []) { const again = seen.has(x.id); seen.add(x.id); const name = x.id.toUpperCase(), program = k === 'effects' && factory(name), e = add('scripts', S[k], { hear: program, id: 'spl:' + k + '/' + (again ? x.folder + '/' : '') + x.id, open: true, name: Sh.nice(x.name || x.id) + (again ? ', ' + x.folder : ''), about: sentence(x.about), icon: x.icon || 'studyCode', src: x }); if (program) Object.defineProperty(e, 'program', { get: () => root.S88Micro.OWN[name] }); } } // (the same mangle written twice, as formulas and as a patch: two scripts)
  const appStarters = [
    ['instrument-factory-mini', msg('spl-app-starter-factory-name'), msg('spl-app-starter-factory-about')],
    ['modular-rack-synth', msg('spl-app-starter-rack-name'), msg('spl-app-starter-rack-about')],
    ['score-harmony-coach', msg('spl-app-starter-score-name'), msg('spl-app-starter-score-about')],
    ['foley-physics-stage', msg('spl-app-starter-foley-name'), msg('spl-app-starter-foley-about')],
    ['beat-fx-workbench', msg('spl-app-starter-beat-name'), msg('spl-app-starter-beat-about')],
    ['orbital-choir-cathedral', msg('spl-app-starter-orbital-name'), msg('spl-app-starter-orbital-about')],
    ['euclidean-acid-machine', msg('spl-app-starter-acid-name'), msg('spl-app-starter-acid-about')],
    ['glass-physics-poly-opera', msg('spl-app-starter-opera-name'), msg('spl-app-starter-opera-about')],
    ['blank-app', msg('spl-app-starter-blank-name'), msg('spl-app-starter-blank-about')],
  ];
  for (const [sid, sname, sabout] of appStarters) {
    add('scripts', msg('browse-sdk-app-builder'), { id: 'spl:apps/' + sid, open: true, name: sname, about: sabout, says: msg('browse-sdk-starter'), icon: 'studioOsc' });
  }
  for (const c of C.all()) { const p = c.id.split('.')[0]; let label = ''; try { label = typeof c.label === 'function' ? '' : String(c.label || ''); } catch (e) { /* its name will do */ } add('commands', GROUP[p] || 'Others', { id: 'cmd:' + c.id, name: c.id, menu: menus?.[c.id], about: commandText[c.id]?.doc() || (typeof c.tip === 'string' ? c.tip : ''),
      says: commandText[c.id]?.label() || (label ? g.nice(label) : ''), icon: '', src: c, use: doable(c), verb: msg('browse-do-it') }); }
  // (Learn and Studios are in the order of their tree, with its ids. within: the folder that a list stands in)
  const KIN = new Map(Sh.TREE.filter(t => t.id === 'learn' || t.id === 'studios' || t.id === 'room').flatMap(t => t.kids.map((k, at) => [t.id + '.' + k.name, { id: k.id, icon: k.icon, within: k.within, sign: Sh.PART_ICON[k.within], at }])));
  shelves = SHELVES.map(([id, name, icon, about]) => { const fam = new Map(); for (const e of all) if (e.shelf === id) (fam.get(e.family) || fam.set(e.family, []).get(e.family)).push(e); const families = [...fam].map(([n, items]) => ({ id: id + '.' + slug(n), name: n, items, ...KIN.get(id + '.' + n) })).sort((a, b) =>
    id === 'effects' ? (b.name === 'Labs') - (a.name === 'Labs') :
    KIN.has(id + '.' + a.name) && KIN.has(id + '.' + b.name) ? KIN.get(id + '.' + a.name).at - KIN.get(id + '.' + b.name).at : (b.name === 'Yours') - (a.name === 'Yours') || (b.id === 'Scores') - (a.id === 'Scores') || (a.name === 'Others') - (b.name === 'Others') || (id === 'genres' || id === 'songs' || id === 'learn' ? 0 : b.items.length - a.items.length)); return { id, name, icon, about, families, n: families.reduce((a, f) => a + f.items.length, 0) }; });
  byId = ids;
  hay = null;
  asked.clear();
}
/** what a search reads of each entry: its name; what it is said to be; what is told of it; its
 *  shelf, its family and its group alone @returns {Map<any, string[]>} */
const straw = () => {
  if (hay) return hay;
  hay = new Map();
  vocab = new Set();
  for (const e of byId.values()) {
    if (hay.has(e)) continue;
    const raw = e.src?.raw || {}, command = e.shelf === 'commands';
    // (a command is called by its label, and by its id where that is typed)
    const name = command && e.says ? e.says + ' ' + e.name : e.name;
    const l = [name, [Lib.keywords(e.item || {}), e.says, e.family, ...e.item?.tags || [], ...command && e.src.words || []].join(' '),
      [e.about, raw.place, raw.tradition, raw.composer, raw.set, e.plays].join(' '), ' | ' + [e.shelf, e.family, e.says, ...e.item?.kind === 'grooves' ? ['beat', 'groove', 'loop'] : []].join(' | ') + ' | '].map(Words.fold);
    hay.set(e, l);
    for (const w of (l[0] + ' ' + l[1]).match(/[a-z]{4,}/g) || []) vocab.add(w);
  }
  return hay;
};
const Words = root.S88FindWords, WORTH = [12, 4, 1], ENOUGH = 6;
/** What few come for stands behind what it has a name in common with: a rack called Echo is not what "echo" wants */
const BEHIND = { commands: 14, racks: 24, studios: 24, scripts: 24, parts: 24, pictures: 24 };
let vocab = new Set(); // (the words of the names, for a slip of the pen)
/** how well a term is found in what is read of an entry: at the start of it best, then at the start of a word. whole: nowhere else */
function worth(texts, term, whole) {
  // (it is what the entry is, and not only a word of its name)
  const kind = (' ' + texts[3] + ' ').includes(' | ' + term + ' | ') ? 14 : 0;
  let best = 0;
  texts.slice(0, 3).forEach((t, i) => {
    const p = t.indexOf(term);
    if (p < 0) return;
    // (not the first place that has it, but the best of them)
    const starts = p === 0 ? 3 : t.includes(' ' + term) || /[^a-z0-9]/.test(t[p - 1]) ? 2 : 1;
    if (whole && starts === 1) return;
    best = Math.max(best, WORTH[i] * starts);
  });
  return best + kind;
}
/** Everything that was asked for must be found: in the name it counts most, then in its family and tags, then in what is said of it.
 *  What it may be called instead (ui/find-words.js) counts for less. Where few have it all, those that have the rarest of it come
 *  after them, unless near is false */
function search(q, shelf = '', near = true) {
  // (it is looked for once: the list is drawn again for much that changes nothing of it)
  const key = [q, shelf, near].join('\n'), had = asked.get(key);
  if (had) return had;
  if (asked.size > 11) asked.delete(asked.keys().next().value);
  const l = look(q, shelf, near);
  asked.set(key, l);
  return l;
}
const asked = new Map();
function look(q, shelf, near) {
  const all = straw(), typed = Words.fold(q).trim().replace(/\s+/g, ' '), here = [];
  const known = { vocab, has: w => { for (const l of all.values()) if (l[0].includes(w) || l[1].includes(w) || l[2].includes(w)) return true; return false; } };
  const want = Words.wants(q, known), many = want.map(() => 0);
  if (!want.length) return [];
  for (const [e, texts] of all) {
    if (shelf && e.shelf !== shelf) continue;
    const got = want.map(({ or }) => Math.max(...or.map(([term, weight, other]) => weight * (
      other && /^\w+\.\w+$/.test(term) ? (e.id === 'cmd:' + term ? 50 : 0)
        // (the ids of the commands have every word there is: only what was typed is looked for in them)
        : other && e.shelf === 'commands' ? 0 : worth(texts, term, other)))));
    if (!got.some(Boolean)) continue;
    got.forEach((n, i) => { if (n) ++many[i]; });
    let sum = got.reduce((a, b) => a + b, 0) - (e.item?.kind === 'grooves' || e.table ? 0 : BEHIND[e.shelf] || 0); // (a beat is a whole thing, not a part of a sound)
    if ([e.name, e.shelf === 'commands' ? e.says : '', e.item?.kind === 'grooves' ? 'beat' : ''].some(n => Words.fold(n) === typed)) sum += typed.includes(' ') ? 60 : 22;
    else if (want.length > 1 && texts[0].includes(typed)) sum += 20;
    here.push({ e, sum, got });
  }
  const best = (a, b) => b.sum - a.sum, whole = here.filter(x => x.got.every(Boolean)).sort(best);
  if (near && whole.length < ENOUGH) {
    // (three words that mean one thing, as they were typed, say more than one word does)
    const rare = want.map(({ say }, i) => say.split(' ').length * Math.log(1 + all.size / (1 + many[i])));
    const part = here.filter(x => !x.got.every(Boolean)).map(x => ({ ...x, has: x.got.reduce((n, g, i) => n + (g ? rare[i] : 0), 0) }));
    const most = Math.max(0, ...part.map(x => x.has));
    whole.push(...part.filter(x => x.has === most).sort(best));
  }
  return whole.map(x => x.e);
}
/** a command typed with its number, as 'tempo 122' or '122 bpm': done with it in one press. Or null */
function withNumber(q) {
  const m = /^(.*?)\s*(\d+(?:[.,]\d+)?)\s*(bpm)?$/i.exec(String(q).trim()), words = m && (m[1] || m[3] && 'tempo');
  if (!words) return null;
  const n = parseFloat(m[2].replace(',', '.'));
  // (the first of them that can be done now with that number)
  for (const e of search(words, 'commands', false).slice(0, 8)) {
    const { id } = e.src, args = 't' in (e.src.args || {}) ? { t: g.U.t } : {}, [need, more] = e.use ? lacks(e.src) : [];
    if (!need || more || !/int|num/.test(need[1])) continue;
    const now = C.describe(id, args);
    if (now.opts || now.min == null || n < now.min || n > now.max || !C.can(id, { ...args, [need[0]]: n })) continue;
    return { ...e, name: g.nice(C.labelOf(id, args)) + ' ' + n, says: '', told: n };
  }
  return null;
}
const ASKS = /^(?:how (?:do i|do|does|to|can i)|what (?:is|are)(?: an?)?|teach me(?: to)?|(?:i want to )?learn(?: to| about)?)\b\s*/i;
/** the lessons that answer a question, as 'how do chords work' or 'learn drums', or none. Asked for nothing in particular, the first of them */
function lessons(q) {
  const s = String(q).trim();
  if (!ASKS.test(s)) return [];
  const about = s.replace(ASKS, '').replace(/\s*\b(works?|mean)\s*\??$/i, '');
  return about ? search(about, 'learn') : [byId.get('learn:first')].filter(Boolean);
}
/** What is found as it is listed, a group for each shelf that has some: [{ id, items }], the one with the best hit first, so that what is
 *  called by its name is at the top, whatever it is. from: the shelf that was open, which comes before them. own: what the song has of
 *  it (id 'song'). chapters: the manual's, which come last */
function found(q, { from = '', own = [], chapters = [], hits = search(q) } = {}) {
  const exact = withNumber(q);
  if (exact) hits = [exact, ...hits.filter(e => e.id !== exact.id)];
  const taught = lessons(q);
  hits = [...taught, ...hits.filter(e => !taught.includes(e))];
  const groups = new Map([['song', own]]);
  if (hits.some(e => e.shelf === from)) groups.set(from, []);
  for (const e of hits) {
    if (!groups.has(e.shelf)) groups.set(e.shelf, []);
    groups.get(e.shelf).push(e);
  }
  // (what can be heard or opened comes before what can be done, but for a command that was typed by its own name, when no thing has it)
  const typed = Words.fold(q).trim(), called = (/** @type {any} */ e) => [e.name, e.says].some(n => Words.fold(n || '') === typed);
  const done = groups.get('commands');
  if (done && from !== 'commands' && !(called(done[0]) && !hits.some(e => e.shelf !== 'commands' && called(e)))) { groups.delete('commands'); groups.set('commands', done); }
  const out = [...groups, ['manual', chapters]].map(([id, items]) => ({ id, items }));
  if (from === 'manual') out.unshift(out.pop());
  return out.filter(x => x.items.length);
}
// (a sound or a song kept anywhere in the page is in the library at once)
for (const k of ['saveUser', 'saveSong', 'saveSongCopy']) { const was = L[k]; L[k] = async (...a) => { const r = await was(...a); if (coming) await again(); return r; }; }
root.S88Browse.recipeOp = recipeOp; // (NEURON's room cooks them the same way)
// (the page asks by the commands too, so what is done here is done by name: ui/os/app/shelves.js. A thing the lists do not have as it is, a studio
// with what is in it now, is used as it stands)
/** a drum of a kit is not in the lists, and has an id all the same */
function drum(id) {
  const p = /^pad:/.test(id) && Lib.pad(id, L.loadPresets('kits') || []);
  return p ? { id, shelf: 'sounds', family: 'Drum kits', name: p.name, says: p.kit, about: '', icon: 'synth:DRUM', hit: p.patch, hear: true, use: true, open: false } : null;
}
const all = { ready: () => coming || (coming = make().catch(e => { coming = null; throw e; })), get: id => byId.get(id) || drum(id), search, hear, point: e => H().point(e), stop, use, remove, get on() { return on(); },
  get auto() { return auto.on; }, set auto(v) { auto.on = v; g.heardNow(); } }; A.shelves = all;
const listed = e => byId.get(e.id) === e || !!e.hit, byName = { hear: e => listed(e) ? C.exec('library.hear', { id: e.id }) : hear(e), use: (e, t, { pad, clip, add } = {}) => Promise.resolve(listed(e) ? C.exec('library.use', { id: e.id, t, ...(pad != null ? { pad } : {}), ...(clip != null ? { clip } : {}), ...(add ? { add } : {}) }) : use(e, t, { pad, clip, add })), remove: e => listed(e) && e.del ? C.exec('library.forget', { id: e.id }, { confirmed: true }) : remove(e) };
return {
  ready: all.ready, get shelves() { return shelves; }, get: all.get, search, found, /** of a group, at first */ few: 6, ...byName,
  sample: heardAs, audition: hear, watchHearing, stop, end: () => made?.end(), cancelUse, plug, fits, circuitOps, again, get on() { return on(); },
  /** the pointer is on it, or has gone; or it is on its way there */
  point: e => { if (on() !== e.id) listed(e) ? C.exec('library.hear', { id: e.id, point: true }) : H().point(e); }, leave() { if (made?.pointing) C.exec('library.hush', {}); }, come: e => H().come(e), get auto() { return auto.on; },
  family: id => shelves.flatMap(s => s.families).find(f => f.id === id) || null
};
};
})(window);
