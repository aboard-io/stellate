// ONE PLACE FOR EVERYTHING THERE IS: sounds, effects, parts, racks, songs, genres, rooms, pictures, lessons, scripts, commands
// and the manual, each one entry in one tree. Nothing is listed here: the entries are read from the lists the app has
// (S88Library, S88SysModules.buildCatalog, ui/spl/scripts.json, S88C, the manual's index), and where an entry stands is
// theirs to say too (S88Shelf.place). It draws nothing: the surface lays the tree out (ui/surface-map.js), and its finder
// lists the same tree (ui/finder.js). Defines S88Browse, a function of the page's helpers (g):
//   await ready()              the lists, loaded once
//   shelves                    [{ id, name, icon, about, n, families: [{ id, name, items }] }]
//   get(id)                    an entry: { id, shelf, family, name, about, icon, says, item?, hear, use, open, verb }
//   search(words)              entries, best first
//   hear(e), use(e, t)         heard on an engine of its own; put on sound T, or opened as the song
//   stop()                     stop what is being heard; on: the id of what is
// An entry can be heard, used or opened when it says so: hear, use and open are true or false.
(function (root) {
'use strict';
const getJson = f => fetch(f).then(r => (r.ok ? r.json() : null)).catch(() => null);
/** files needed by some entries only, loaded when one is first used */
const got = new Map(), need = (...files) => files.reduce((p, f) => p.then(() => got.get(f) || (got.set(f, new Promise((ok, no) => { const s = document.createElement('script'); s.src = f; s.onload = ok; s.onerror = () => { got.delete(f); no(new Error(f + ' did not load')); }; document.body.append(s); })), got.get(f))), Promise.resolve());

const SHELVES = [
  ['sounds', 'Sounds', 'pSound', 'Instruments and drum kits'], ['effects', 'Effects', 'fx:HALL', 'For one sound, or shared by all'], ['parts', 'Parts', 'T_TABLE', 'What sounds and patterns are made of'],
  ['songs', 'Songs', 'pSong', 'Whole songs and scores to open'], ['genres', 'Genres', 'pBand', 'Each writes a new song'], ['racks', 'Racks', 'T_OSC', 'Modules patched with cords'], ['studios', 'Studios', 'studioOsc', 'Rooms to play and build in'], ['pictures', 'Pictures', 'pVid', 'For the video that plays with a song'],
  ['learn', 'Learn', 'mCOURSE', 'Lessons to do'], ['scripts', 'Scripts', 'studyCode', 'SPL to read, run and change'], ['commands', 'Commands', 'grid16', 'Everything the app can do, by name'],
];
// a shelf of the sounds' library, and the shelf here
const LIB = { Instruments: 'sounds', Kits: 'sounds', Effects: 'effects', Phrases: 'parts', Parts: 'parts' };
// commands by the first word of their names
const GROUP = Object.fromEntries(Object.entries({ Song: 'arrange section scene song cue form meter tempo', Playing: 'transport perf dj loop loss play perform jam remix machine', Notes: 'cell roll note phrase groove place words notes pattern step pat gen motif sel', Chords: 'chord chords prog tuning key scale cof', Sounds: 'track sound op lfo mod env zone voice preset patch kit pad n9 vec speech wind', Movement: 'auto macro mangle sub lane morph transform', 'Effects and mix': 'insert fx mix group master eq bus', Recording: 'aud audio clip midi smp sample take tape tapeTable tapeAir tapeWalk tapeHill', Video: 'vid paint solid motion icon', Building: 'design cube rack net host sdk spl path paths console table fm studio', Learning: 'room course drum dnb rhythm', Chips: 'chip drv', Genres: 'band genre', 'Finding the way': 'go view menu filter follow text pop help keys dialog library list edit limits', Files: 'file files disk memory init presets' }).flatMap(([k, l]) => l.split(' ').map(w => [w, k])));

root.S88Browse = g => {
const M = root.S88, L = root.S88L, C = root.S88C, A = root.S88App, O = root.S88Ops, Lib = root.S88Library, SK = root.S88SoundKinds, Au = root.S88Audition;
// the drawing of a family of sounds, where a sound has none of its own (ui/kit/synth-icons.js)
const DRAWN = { Init: 'OSC', Keys: 'PIANO', Guitar: 'GUITAR', Bass: 'PLUCK', Strings: 'BOW', Brass: 'BRASS', Woodwind: 'FLUTE', Voice: 'VOICE', Mallets: 'STRUCK', Synth: 'OSC', Texture: 'SPECTRA', Drums: 'DRUM', 'Drum kits': 'KIT', Operators: 'FM', 'Neural parts': 'VECTOR', Waves: 'TABLE', Recordings: 'AUDIO', Racks: 'RACK' },
  FX = { Space: 'HALL', Echo: 'ECHO', Modulation: 'ENSEMBLE', Drive: 'DRIVE', Dynamics: 'COMPRESSOR', Filter: 'FILTER', Pitch: 'DOUBLER', Rhythm: 'TRANCE GATE', Wear: 'TAPE', Chains: 'USER', 'Effect circuits': 'USER', 'Aging machines': 'TAPE', Grooves: '', Mangles: '' };
const drawn = (i, fam) => (DRAWN[fam] ? 'synth:' + DRAWN[fam] : FX[fam] ? 'fx:' + FX[fam] : fam === 'Grooves' ? 'synth:DRUM' : 'studyCode');
let shelves = [], byId = new Map(), hay = new Map(), coming = null;
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), sentence = s => { s = String(s || ''); return s && s === s.toUpperCase() ? s[0] + s.slice(1).toLowerCase() : s; };

// ---- what a sound needs before it can be put on a track
const loud = i => (i.kind === 'patches' || i.kind === 'kits' ? null : i.kind === 'programs' ? ['spl-bridge.js'] : i.kind === 'models' ? ['spl-bridge.js', 'model-kit.js'] : i.kind === 'racks' ? ['rack-studio.js'] : i.kind === 'recordings' ? ['clip-ops.js', 'takes.js'] : null);
async function readyFor(i) { const f = loud(i); if (f) await need(...f); if (i.kind === 'programs' || i.kind === 'models') await root.S88SplBridge.ensureReady(); await Promise.all(['patches', 'kits'].map(L.presetsReady)); }
SK.connect({ act: () => {}, part: () => {}, say: g.say, changed: () => {}, hear: t => { if (!g.playing()) setTimeout(() => g.hearSoon(t), 150); }, kits: () => L.loadPresets('kits'), patches: () => L.loadPresets('patches'), ready: () => Promise.all([Lib.ready(), ...['patches', 'kits'].map(L.presetsReady)]),
  program: item => root.S88SplBridge.programPatch(root.S88SplBridge.meta.n9SoundPresets.find(p => p.name === item.name), null) });

// ---- the ways a kind is used. For: what the button says. hear: a song to play. use: true when it went on
const SOUND = new Set(['patches', 'kits', 'programs', 'models', 'gm', 'drones', 'waves', 'recordings', 'racks']);
const presets = async kind => { await L.presetsReady(kind); return L.loadPresets(kind) || []; };
/** an effect as an insert of a sound */
const insertOf = async i => { const p = Lib.named(await presets(i.kind), i.name); return p && (p.insert || (p.fx && root.S88.INSERT_TYPES.some(t => t.name === p.fx.type) ? { type: p.fx.type, p: p.fx.p, mix: 60 } : null)); };
async function heardAs(e) {
  const i = e.item;
  if (e.shelf === 'songs') return songOf(e); if (e.shelf === 'genres') return A.bandMake(e.src.raw.name, 1);
  if (i.kind === 'recordings') return Au.sample(() => [O.set(['tracks', 0, 'patch'], M.patch({ name: 'RECORDING', algo: 11, cut: 127, ops: [M.op({ type: 'SAMPLE', sample: i.ref, env: { a: 2, d: 3000, s: 100, r: 250 } })] }))], { notes: [[0, 60, 30, 110]] });
  if (SOUND.has(i.kind)) { await readyFor(i); return Au.sample(await SK.itemOps(0, i), Lib.phrase(i) || { notes: [[0, 60, 12, 100]] }, { drums: i.kind === 'kits' }); }
  // (an effect, on plain chords or on drums, whichever its family is heard best on)
  const drums = Lib.phrase(i) && Lib.phrase(i).drums, base = Lib.get(drums ? 'kits:boom-kit' : 'patches:poly-synth'), put = await SK.itemOps(0, base);
  if (i.kind === 'inserts') { const q = await insertOf(i); return Au.sample(s => put(s).concat(q ? [O.set(['tracks', 0, 'inserts'], [M.insert(q)])] : []), Lib.phrase(i), { drums }); }
  const f = (Lib.named(await presets('fx'), i.name) || {}).fx; return Au.sample(s => put(s).concat(f ? [O.set(['fx', 2], { ...s.fx[2], ...f, ret: f.ret || 70 }), O.set(['tracks', 0, 'sends'], [0, 0, 80])] : []), Lib.phrase(i), { drums });
}
async function songOf(e) {
  if (e.src.kind === 'song') { const r = await fetch('songs/' + e.src.file); if (!r.ok) throw new Error('That song did not open'); return r.json(); }
  await need('kernel.js', 'song-runner.js'); const r = await root.S88Songs.run(await (await fetch(e.src.path)).text()); if (!r.ok) throw new Error(r.error); return r.song;
}
let turn = 0, on = '';
async function hear(e) { const mine = ++turn; if (on === e.id) return stop(); on = e.id; g.heardNow(); if (g.playing()) g.play(); try { const s = await heardAs(e); if (mine !== turn) return; if (!await Au.page.play(e.id + '#' + mine, s) && mine === turn) throw new Error(e.name + ' will not play'); } catch (x) { if (mine === turn) { on = ''; g.say(String(x.message || x)); g.heardNow(); } return; }
  // (a sound's phrase is played once; a song goes on until it is stopped)
  if (e.shelf !== 'songs' && e.shelf !== 'genres') setTimeout(() => { if (mine === turn) stop(); }, 5200); }
function stop() { ++turn; const was = on; on = ''; Au.page.stop(); if (was) g.heardNow(); }
/** put on sound T, or opened as the song. One step of undo */
async function use(e, t) {
  stop(); const tr = M.song.tracks[t], i = e.item;
  try {
    if (e.shelf === 'songs' || e.shelf === 'genres') { g.say(e.shelf === 'genres' ? 'Writing a song\u2026' : 'Opening ' + e.name + '\u2026'); const s = e.shelf === 'genres' ? await A.bandMake(e.src.raw.name, 1 + Math.floor(Math.random() * 9000)) : await songOf(e); g.openSong(s, e.shelf === 'genres' ? g.nice(e.src.raw.name).slice(0, 24) : s.name); g.say(e.name + (e.shelf === 'genres' ? ': a new song, yours to change' : ' is open') + '. Undo brings the last one back'); return true; }
    if (e.shelf === 'commands') { if (!C.can(e.src.id, {})) { g.say(C.whyNot(e.src.id, {}) || 'Not here'); return false; } C.exec(e.src.id, {}); return true; }
    if (SOUND.has(i.kind)) { await readyFor(i); if ((i.kind === 'kits') !== (tr.mode === 3)) throw new Error(i.kind === 'kits' ? 'A kit goes on the drums. Choose them first' : 'Choose a sound other than the drums first'); const was = g.nice(tr.name); if (!await SK.load(t, i)) return false; g.say(was + ' is now ' + e.name); return true; }
    if (i.kind === 'inserts') { const q = await insertOf(i), at = (tr.inserts || []).filter(x => x && x.type !== 'OFF'); if (at.length >= M.MAX_INSERTS) throw new Error('This sound has all the effects it can hold'); g.edit([O.set(['tracks', t, 'inserts'], at.concat(M.insert(q)))], 'ADD ' + e.name.toUpperCase()); g.say(e.name + ' is on ' + g.nice(tr.name)); return true; }
    if (i.kind === 'fx') { const f = (Lib.named(await presets('fx'), i.name) || {}).fx, k = Math.max(0, M.song.fx.findIndex(x => x.type === 'OFF' || x.type === f.type)); g.edit([O.set(['fx', k], { ...M.song.fx[k], ...f, ret: f.ret || 60 }), ...((tr.sends || [])[k] ? [] : [O.set(['tracks', t, 'sends', k], 40)])], 'ADD ' + e.name.toUpperCase()); g.say(g.nice(tr.name) + ' is sent to ' + e.name); return true; }
  } catch (x) { g.say(String(x.message || x)); return false; }
  return false;
}

// ---- the lists
async function make() {
  const [idx, scripts, scores, genres] = await Promise.all([getJson('library-index.json'), getJson('spl/scripts.json'), getJson('spl/scores/index.json'), getJson('genres.json'), Lib.ready(), need('kit/genre-picks.js', 'kit/shelf.js', 'sys-modules.js', 'studio-labs.js')]);
  const Sh = root.S88Shelf, NODE = new Map(Sh.TREE.flatMap(t => t.kids.map(k => [k.id, k]))), all = []; idx.repertoire = (scores || []).map(x => ({ name: x.title, path: 'spl/scores/' + x.id + '.spl', ...x })); idx.micro = []; idx.loss = [];
  for (const k of ['studios', 'racks', 'pictures']) idx[k] = idx[k].map(x => ({ ...x, ...(scripts[k] || []).find(y => y.id === x.id) }));
  const add = (shelf, family, o) => { const e = { hear: false, use: false, open: false, about: '', says: '', ...o, shelf, family }; if (!byId.has(e.id)) { byId.set(e.id, e); all.push(e); } return e; };
  // the sounds' library. Racks stand on their own shelf, where all of them are; recipes are the parts of a NEURON voice
  const racks = new Map();
  for (const i of Lib.items()) { if (i.kind === 'racks') { racks.set(i.ref, i); continue; } if (/:(off|init)$/.test(i.id)) continue; const fam = i.kind === 'kits' ? 'Drum kits' : i.family, sound = SOUND.has(i.kind), fx = i.kind === 'inserts' || i.kind === 'fx';
    add(LIB[i.shelf] || 'parts', fam, { id: i.id, name: i.name, about: i.about, says: i.group === fam || i.group === 'Kit' ? '' : i.group, icon: drawn(i, fam), item: i, hear: sound || fx, use: sound || fx, verb: 'Use' }); }
  const cat = root.S88SysModules.buildCatalog({ libIndex: idx, labApps: root.S88StudioLabs.APPS, customGenres: [], courses: (scripts.courses || []).map(c => ({ id: c.id, title: c.name })), tutorials: idx.tutorials, manual: [], genresCatalog: genres.genres || genres });
  for (const it of cat.all) { const at = Sh.place(it), top = at.node.split('.')[0], shelf = SHELVES.find(s => s[0] === top) ? top : { rack: 'racks', picture: 'pictures', lab: 'studios', studio: 'studios' }[it.kind] || ''; if (!shelf || it.kind === 'manual' || it.kind === 'doc' || Sh.twin(it.uid) || it.kind === 'components') continue;
    const r = it.kind === 'rack' && racks.get(it.id), song = shelf === 'songs' || shelf === 'genres'; add(shelf, at.head && shelf === 'songs' ? at.head : (NODE.get(at.node) || { name: 'Others' }).name, { id: it.uid, name: Sh.title(it), about: sentence(String(it.about || '').replace(/^@title .*/, '')), says: Sh.detail(it), icon: Sh.icon(it), src: it, item: r || null, hear: song || !!r, use: song || !!r, verb: shelf === 'genres' ? 'Write a song' : song ? 'Open' : 'Use', open: !song && shelf !== 'pictures' }); }
  const S = { lessons: 'Lessons', examples: 'Examples', instruments: 'Instruments', voices: 'Voices', panels: 'Panels', effects: 'Effects', mangles: 'Mangles', 'clip-mangles': 'For recordings' };
  for (const k of Object.keys(S)) for (const x of scripts[k] || []) add('scripts', S[k], { id: 'spl:' + k + '/' + x.id, name: Sh.nice(x.name || x.id), about: sentence(x.about), icon: x.icon || 'studyCode', src: x });
  for (const c of C.all()) { const p = c.id.split('.')[0]; let label = ''; try { label = typeof c.label === 'function' ? '' : String(c.label || ''); } catch (e) { /* its name will do */ } add('commands', GROUP[p] || 'Others', { id: 'cmd:' + c.id, name: c.id, about: typeof c.tip === 'string' ? c.tip : '', says: label ? g.nice(label) : '', icon: '', src: c, use: !Object.keys(c.args || {}).length && !c.danger, verb: 'Do it' }); }
  shelves = SHELVES.map(([id, name, icon, about]) => { const fam = new Map(); for (const e of all) if (e.shelf === id) (fam.get(e.family) || fam.set(e.family, []).get(e.family)).push(e); const families = [...fam].map(([n, items]) => ({ id: id + '.' + slug(n), name: n, items })).sort((a, b) => (a.name === 'Others') - (b.name === 'Others') || (id === 'genres' || id === 'songs' ? 0 : b.items.length - a.items.length)); return { id, name, icon, about, families, n: families.reduce((a, f) => a + f.items.length, 0) }; });
  for (const e of all) hay.set(e, [e.name.toLowerCase(), (e.says + ' ' + e.family + ' ' + ((e.item || {}).tags || []).join(' ')).toLowerCase(), (e.about + ' ' + (e.src && e.src.raw ? [e.src.raw.place, e.src.raw.tradition, e.src.raw.composer].join(' ') : '')).toLowerCase()]);
}
/** every word must be found: in the name counts most, then its family and tags, then what is said of it */
function search(q, shelf) {
  const words = q.toLowerCase().trim().split(/\s+/).filter(Boolean), out = []; if (!words.length) return out;
  for (const [e, h] of hay) { if (shelf && e.shelf !== shelf) continue; let sum = 0; for (const w of words) { let best = 0; h.forEach((t, i) => { const p = t.indexOf(w); if (p >= 0) best = Math.max(best, [12, 4, 1][i] * (p === 0 ? 3 : /[^a-z0-9]/.test(t[p - 1]) ? 2 : 1)); }); if (!best) { sum = 0; break; } sum += best; } if (sum) out.push([sum + (h[0] === words.join(' ') ? 100 : 0) - (e.shelf === 'commands' ? 6 : 0), e]); }
  return out.sort((a, b) => b[0] - a[0]).map(x => x[1]);
}
return { ready: () => coming || (coming = make()), get shelves() { return shelves; }, get: id => byId.get(id) || null, search, hear, use, stop, get on() { return on; }, family: id => shelves.flatMap(s => s.families).find(f => f.id === id) || null };
};
})(window);
