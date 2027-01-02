// THE SYNTH BOOK'S DESK: which record is open, which of its things is held away, and the engine that plays it. The commands
// (ui/os/app/synth-book.js) and the page (ui/synthbook/page.js) both work here, so a script does what a thumb does. Nothing
// of it is in the song. It draws nothing. Defines S88SynthbookDesk:
//   await index()          the book's contents: { records: [{ id, title, sentence, sounds, figure }], without }
//   await find(sound)      the record that speaks for a sound of the library, or null
//   known(sound)           the same at once, once the contents have been read
//   await open(id)         a record on the desk; it is { record, heard } from then on
//   hold(kind, i)          one of the "defines", or one of the "strange" states, from 0: the riff goes on without it, or in it
//   letGo()                the sound whole again
//   await play(), stop()   the riff, round and round; on: whether it is
//   await openPage(id)     a page of the book ("rooms/plate"): { page, dials, turned, input, past } from then on. It is played, too, by play()
//   turn(name, v)          one of its settings; feed(input) what goes into an effect; before(on) the effect left out, to compare
//   strike(key), lift(key) one note of it, while a finger is down
//   say                    why there is no sound, in words, or ''
//   listeners              a Set of functions, told of every change
// If the engine cannot play a thing, nothing sounds. No oscillator, sample or other sound ever stands in for it.
(function (root) {
'use strict';
const msg = (/** @type {string} */ id, /** @type {Record<string, string | number>} */ vars = {}) => (root.S88L10n ? root.S88L10n.t(id, vars) : id);
const L = () => root.S88L, Play = () => root.S88SynthbookPlay;
/** @param {string} path */
const read = async path => {
  const text = await L().fetchText('synthbook/' + path);
  return text ? JSON.parse(text) : null;
};
const D = {
  record: null, heard: null, held: null, on: false, say: '', listeners: new Set(),
  /** @type {any} */ page: null, dials: [], turned: {}, input: '', past: false, began: 0, song: null,
  /** WHAT: nothing, or 'turned', a dial, and 'struck', a key: the page is not drawn again for those. @param {string} [what] */
  told(what) { for (const f of [...D.listeners]) f(D, what); }
};
/** @typedef {{ id: string, title: string, sentence: string, sounds: string[] }} BookRecord */
/** @type {Promise<{ records: BookRecord[], without: Record<string, string> }> | null} */
let contents = null;
/** @type {BookRecord[]} */
let all = [];
let player = null, songs = null, turn = 0, plays = 0;

D.index = () => contents || (contents = Promise.all([read('index.json'), root.S88Library.ready().catch(() => null)]).then(([i]) => {
  if (!i) contents = null;
  all = i ? i.records : [];
  return i || { records: [], without: {} };
}));
/** @param {string} sound */
D.known = sound => all.find(r => r.sounds.includes(sound)) || null;
/** @param {string} sound */
D.find = async sound => { await D.index(); return D.known(sound); };
/** @param {string} id */
D.open = async id => {
  const known = (await D.index()).records.some(r => r.id === id);
  if (!known) throw new Error(msg('synthbook-no-record', { name: id }));
  if (D.record && D.record.id === id) { D.told(); return D; }
  D.stop();
  hushLibrary();
  D.page = null;
  const mine = ++turn, [record, heard] = await Promise.all([read(`records/${id}.json`), read(`heard/${id}.json`)]);
  if (mine !== turn) return D;
  Object.assign(D, { record, heard, held: null, say: '' });
  songs = new Map();
  D.told();
  return D;
};
D.close = () => {
  D.stop();
  ++turn;
  Object.assign(D, { page: null, record: null, heard: null, held: null, say: '' });
};

// ---- the pages
let sections = null; const pagesOf = new Map();
/** @param {string} name */
D.foldName = name => name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
/** @param {[string, string, string, string[], string[]]} row */
D.names = ([key, title, sound, of = [], aliases = []]) => [
  key, title, ...aliases, ...[sound, ...of].flatMap(id => [id, id.replace(/^\w+:/, ''), id.replace(/^.*[:.]/, '').replace(/-model$/, '')])
];
/** Chapters in reading order, with rows of key, title, sound, related sources and former titles. */
D.sections = () => sections || (sections = read('pages/index.json').then(l => { if (!l) sections = null; return l || []; }));
const NUM = (/** @type {unknown} */ n) => (typeof n === 'number' ? n : 0);
/** the dials of a page: those it names, and, where a record names too few, the first others that its sound has */
async function dialsOf(page) {
  const book = Play(), sound = page.sound;
  const bare = page.effect || book.machine(sound) || book.pageOf(sound) ? null : await book.bare(sound);
  const patch = bare?.tracks[0].patch;
  const placed = (/** @type {string} */ name) => {
    const q = bare && book.placesOf(bare,name)[0];
    if (!q) return null;
    let value = patch;
    for (const field of q.path) value = value?.[field];
    return { ...q, now:page.set?.[name] ?? value ?? q.def };
  };
  const all = await book.settings(sound,page.set || {});
  const out = Object.keys(page.dials || {}).map(name =>
    all.find((/** @type {{name:string}} */ q) => q.name === name) || placed(name)).filter(Boolean);
  // A pinned lesson compares exactly the settings heard by its writer.
  if (page.pins) return out.map(q => ({ ...q, title: page.dials[q.name] || said(q.label || q.name) }));
  // Retain the lesson's named dials, then the remaining layer settings.
  // The book plays an expanded resonator, so use its own writable paths.
  const model = page.section !== 'voices' && (Play().body?.(page.sound) || page.record?.startsWith('model/') ||
    page.sound.startsWith('thing:') && root.S88InstrumentPhotos?.includes(page.sound.slice(6)) ||
    patch && root.S88ModelPictures?.photo(patch.ops?.[0],patch));
  for (const q of all) if (out.length < (model ? 8 : 3) && !out.includes(q) && q.name !== 'model' && (q.choices || q.hi > q.lo)) out.push(q);
  if (model && !Play().machine(page.sound)) {
    for (const [field,title] of Object.entries({
      level:msg('tree-level'), width:msg('tree-width'), drive:msg('tree-drive'), age:msg('tree-age'),
      crush:msg('tree-crush'), cut:msg('tree-cutoff'), res:msg('tree-resonance')
    })) {
      const name = 'patch.' + field;
      if (out.length >= 8) break;
      if (out.some((/** @type {{name:string}} */ d) => d.name === name)) continue;
      const q = placed(name);
      if (q) out.push({...q, title});
    }
  }
  return out.slice(0, model ? 8 : 6).map(q => ({ ...q, title: page.dials?.[q.name] || q.title || said(q.label || q.name) }));
}
const said = s => { const t = String(s).replace(/^patch\./, '').replace(/[-_.]+/g, ' ').toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); };
/** a page as it is written, without opening it; pageOf: which one goes with a record */
D.peek = async (/** @type {string} */ id) => {
  const [sec, key] = String(id).split('/');
  if (!pagesOf.has(sec)) pagesOf.set(sec, (await D.sections()).some(s => s.id === sec) ? await read(`pages/${sec}.json`) : null);
  const found = pagesOf.get(sec)?.[key];
  if (!found) throw new Error(msg('synthbook-no-page', { name: id }));
  return found;
};
D.pageOf = async record => { for (const s of await D.sections()) { await D.peek(s.id + '/' + s.pages[0][0]); const at = Object.entries(pagesOf.get(s.id)).find(([, p]) => p.record === record); if (at) return s.id + '/' + at[0]; } return ''; };
/** @param {string} id */
D.openPage = async id => {
  const found = await D.peek(id), [sec, key] = String(id).split('/');
  if (D.page && D.page.id === id) { D.told(); return D; }
  D.stop();
  hushLibrary();
  const mine = ++turn;
  await D.index();
  const record = found.record ? await read(`records/${found.record}.json`) : null;
  const page = { ...found, id, section: sec, key, set: { ...record?.set, ...found.set }, play: record?.play, effect: Play().works(found.sound) };
  const dials = await dialsOf(page);
  if (mine !== turn) return D;
  Object.assign(D, { page, dials, turned: {}, input: page.effect ? page.input || 'chord' : '', past: false, record: null, heard: null, held: null, say: '', song: null });
  songs = new Map();
  D.told();
  return D;
};
/** where a dial stands: in the source's own numbers, or one of its choices */
D.stands = q => (q.name in D.turned ? D.turned[q.name] : q.now);
/** the same from 0 to 1, for a drawing */
D.share = (/** @type {string} */ name) => { const q = D.dials.find(x => x.name === name); if (!q) return null; const v = D.stands(q); return q.choices ? q.choices.indexOf(v) / Math.max(1, q.choices.length - 1) : (NUM(v) - q.lo) / (q.hi - q.lo || 1); };
D.turn = (/** @type {string} */ name, v) => { if (D.stands(D.dials.find(q => q.name === name)) === v) return; D.turned = { ...D.turned, [name]: v }; ++moves; D.told('turned'); if (D.on) bring(); };
D.feed = (/** @type {string} */ input) => { D.input = input; ++moves; D.told(); if (D.on) bring(); };
D.before = (/** @type {boolean} */ on) => { D.past = !!on; ++moves; D.told(); if (D.on) bring(); };
let moves = 0;
const RIFF = 'C3 D#3 G3 A#3 C4- G3- ';
async function pageSong(notes = true) {
  const p = D.page, set = D.turned;
  if (p.effect) return Play().through(p, { set, input: D.input, on: !D.past });
  const riff = !notes ? { notes: [] } : p.play ? await Play().riff({ ...p, play: p.play }) : { ...Play().notesOf(p.riff || RIFF), bpm: p.bpm || 110 };
  return Play().song(p, { set, ...riff });
}
/** the notes under fingers: the page's sound with nothing written in it, and the key */
const down = new Set();
D.strike = async key => {
  if (!D.page || D.page.effect || down.has(key)) return false;
  if (!D.can()) { silent(); return false; }
  down.add(key);
  try {
    player = player || root.S88Audition.player();
    if (!D.on) {
      const id = 'keys:' + D.page.id, song = await pageSong(false);
      if (player.on === id ? !await player.change(song) : !await player.play(id, song)) return false;
    }
    if (down.has(key)) await player.engine.call('noteOn', 0, key, 100);
    D.told('struck');
    return true;
  } catch (e) { silent(e); return false; }
};
D.lift = key => { if (down.delete(key) && player?.engine) player.engine.call('noteOff', 0, key); D.told('struck'); };
D.down = down;

/** what is held: the settings it is taken away by, and how much louder or softer it is then played */
const stateOf = held => {
  if (!held) return { set: {}, gain: 0 };
  const { record: r, heard: h } = D, { kind, i } = held;
  return {
    set: kind === 'defines' ? r.defines[i].remove : r.strange[i].set,
    gain: h ? h.trims[kind][i] : 0
  };
};
D.stateOf = stateOf;
const nameOf = held => D.page ? 'page' + moves : named(held);
const named = held => (held ? held.kind + held.i : 'whole');
async function songOf(held) {
  if (D.page) return pageSong();
  const name = nameOf(held), kept = songs, { record } = D, state = stateOf(held); // (another record may be opened meanwhile)
  if (!kept.has('riff')) kept.set('riff', await Play().riff(record));
  if (!kept.has(name)) kept.set(name, await Play().song(record, { ...state, ...kept.get('riff') }));
  return kept.get(name);
}
/** one thing is heard at a time: a relative that the library plays stops */
function hushLibrary() {
  if (root.S88App?.shelves?.on || root.S88App?.beside?.on) root.S88C.exec('library.hush');
}

/** the engine is brought to what is played and held now, however often that changed while it was busy */
let busy = null;
const bring = () => (busy = busy || (async () => {
  try {
    const now = () => plays + nameOf(D.held);
    for (let at = null; D.on && at !== now();) {
      at = now();
      const mine = plays, song = await songOf(D.held);
      if (mine !== plays || !D.on) continue; // (stopped; and perhaps begun again, on another record)
      const id = D.page ? 'page:' + D.page.id + ':' + D.input : 'book:' + D.record.id, begins = player.on !== id;
      const went = player.on === id ? await player.change(song) : await player.play(id, song);
      if (begins) { D.began = Date.now(); D.song = song; }
      if (!went && mine === plays && D.on) throw new Error('the engine would not take the song');
    }
  } catch (e) {
    silent(e);
  } finally {
    busy = null;
  }
})());
function silent(e) {
  if (e) root.S88Faults.warn('', e);
  D.on = false;
  D.say = msg('synthbook-silent');
  if (player) player.stop();
  D.told();
}
D.can = () => !!(root.S88Web && root.S88Web.engine && root.AudioContext);
D.play = async () => {
  if (!(D.record || D.page) || D.on) return D.on;
  if (!D.can()) { silent(); return false; }
  player = player || root.S88Audition.player();
  hushLibrary();
  ++plays;
  D.on = true;
  D.say = '';
  D.told();
  await bring();
  return D.on;
};
D.stop = () => {
  ++plays;
  const was = D.on;
  D.on = false;
  if (player) player.stop();
  if (was) D.told();
};
// A related operator has no library entry. Use the desk's player so that
// changing records or closing the book also stops this one-note preview.
/** @param {string} sound */
D.preview = async sound => {
  D.stop();
  if (!D.can()) { silent(); return false; }
  hushLibrary();
  const mine = plays;
  try {
    const song = await Play().song({ sound }, { notes: [{ s: 0, n: 60, l: 12, v: 96 }] });
    if (mine !== plays) return false;
    player = player || root.S88Audition.player();
    const went = await player.play('book:' + sound, song);
    if (mine !== plays) return false;
    if (!went) { silent(); return false; }
    // Stop before the two-bar phrase repeats at 120 bpm.
    setTimeout(() => { if (mine === plays) D.stop(); }, 3500);
    return true;
  } catch (e) { if (mine === plays) silent(e); return false; }
};
D.hold = (/** @type {string} */ kind, /** @type {number} */ i) => {
  const list = D.record && D.record[kind];
  if (!list || !list[i]) return false;
  D.held = { kind, i };
  D.told();
  if (D.on) bring();
  return true;
};
D.letGo = () => {
  if (!D.held) return;
  D.held = null;
  D.told();
  if (D.on) bring();
};
/** the engine is let go of, when the book is shut */
D.end = () => {
  D.stop();
  hushLibrary();
  if (player) player.end();
  player = null;
};
/** what is heard now: { mono, bins, sampleRate }, also while only a key sounds, or null */
D.sees = () => (player && player.on && player.an ? player.data() : null);
/** what is heard now: the last of the wave, or null */
D.wave = () => (D.on && player && player.an ? player.data().mono : null);
root.S88SynthbookDesk = D;
})(typeof window !== 'undefined' ? window : globalThis);
