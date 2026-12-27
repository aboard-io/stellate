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
//   say                    why there is no sound, in words, or ''
//   listeners              a Set of functions, told of every change
// If the engine cannot play a thing, nothing sounds. No oscillator, sample or other sound ever stands in for it.
(function (root) {
'use strict';
const msg = (key, args) => root.S88L10n.t(key, args);
const L = () => root.S88L, Play = () => root.S88SynthbookPlay;
const read = async path => {
  const text = await L().fetchText('synthbook/' + path);
  return text ? JSON.parse(text) : null;
};
const D = {
  record: null, heard: null, held: null, on: false, say: '', listeners: new Set(),
  told() { for (const f of [...D.listeners]) f(D); }
};
let contents = null, all = [], player = null, songs = null, turn = 0, plays = 0;

D.index = () => contents || (contents = Promise.all([read('index.json'), root.S88Library.ready().catch(() => null)]).then(([i]) => {
  if (!i) contents = null;
  all = i ? i.records : [];
  return i || { records: [], without: {} };
}));
D.known = sound => all.find(r => r.sounds.includes(sound)) || null;
D.find = async sound => { await D.index(); return D.known(sound); };
D.open = async id => {
  const known = (await D.index()).records.some(r => r.id === id);
  if (!known) throw new Error(msg('synthbook-no-record', { name: id }));
  if (D.record && D.record.id === id) { D.told(); return D; }
  D.stop();
  hushLibrary();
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
  Object.assign(D, { record: null, heard: null, held: null, say: '' });
};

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
const nameOf = held => (held ? held.kind + held.i : 'whole');
async function songOf(held) {
  const name = nameOf(held), kept = songs, { record } = D, state = stateOf(held); // (another record may be opened meanwhile)
  if (!kept.has('riff')) kept.set('riff', await Play().riff(record));
  if (!kept.has(name)) kept.set(name, await Play().song(record, { ...state, ...kept.get('riff') }));
  return kept.get(name);
}
/** one thing is heard at a time: a relative that the library plays stops */
function hushLibrary() {
  if (root.S88App?.shelves?.on) root.S88C.exec('library.hush');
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
      const id = 'book:' + D.record.id;
      const went = player.on === id ? await player.change(song) : await player.play(id, song);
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
  if (!D.record || D.on) return D.on;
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
  const was = D.on;
  D.on = false;
  if (player) player.stop();
  if (was) D.told();
};
D.hold = (kind, i) => {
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
/** what is heard now: the last of the wave, or null */
D.wave = () => (D.on && player && player.an ? player.data().mono : null);
root.S88SynthbookDesk = D;
})(typeof window !== 'undefined' ? window : globalThis);
