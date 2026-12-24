// STELLATE 88 core: the song (spec 48). Its own values (tempo, swing, key, scale, name) and its history (undo and
// redo), as commands: no drawing. Every surface shows the same.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, A = window.S88App, C = window.S88C, Doc = window.S88Doc, D = window.S88D, O = window.S88Ops, E = window.S88Edits, S = window.S88Schema;
/** @type {Song | null} the song kept aside while another is heard */
let aside = null;

// ======================================================================= the history
// a step that replaced the whole song (COMPOSE's NEW SONG and MIX IN, an open): undone or redone while playing, the
// engine takes the song at the next bar, where it is (replaceSong), as MIX IN brought it in
const wholeSong = (/** @type {HistoryEntry | undefined} */ e) => !!(e && e.ops && e.ops.some(o => Array.isArray(o.path) && !o.path.length));
A.undo = () => { if (wholeSong(Doc.history[Doc.history.length - 1]) && M.replaceSoon) M.replaceSoon(); const l = Doc.undo(); Host.say(l ? 'Undone: ' + l : 'Nothing to undo'); return l; };
A.redo = () => { if (wholeSong(Doc.future[Doc.future.length - 1]) && M.replaceSoon) M.replaceSoon(); const l = Doc.redo(); Host.say(l ? 'Redone: ' + l : 'Nothing to redo'); return l; };

// ======================================================================= inits: every part has one
A.INIT = {
  song: () => {
    const s = { limits: {}, name: 'UNTITLED', bpm: 120, swing: 50, swingDiv: 16, key: 0, scale: 'MINOR', master: 85, v: 4, sections: [{ scene: 's1', bars: 8 }],
      tracks: Array.from({ length: 8 }, (_, i) => M.newTrack(i, i === 0 ? { name: 'DRUMS', mode: 3, kit: A.INIT.kit() } : { name: ['DRUMS', 'BASS', 'KEYS', 'PAD', 'PERC', 'LEAD', 'VOICE', 'TEXTURE'][i], mode: i === 1 || i === 5 ? 1 : 0, patch: D.initPatch() })),
      scenes: [{ id: 's1', name: 'LOOP', color: 't0', pats: Array(8).fill(0) }], prog: { text: 'i VI III VII', bars: 2 }, perform: { smooth: 'STEP' }, tables: [],
      fx: [{ type: 'ECHO', p: [50, 40, 50, 20], ret: 60, sync: 1, div: 3 }, { type: 'ENSEMBLE', p: [30, 50, 80, 60], ret: 50, sync: 0 }, { type: 'HALL', p: [60, 20, 50, 80], ret: 70, sync: 0 }] }; // (the chain A B C, the reverb last: 3.1)
    s.tracks[4].mode = 3; s.tracks[4].name = 'PERC'; s.tracks[4].kit = A.INIT.kit(); s.tracks[4].patch = D.initPatch(); s.tracks[4].follow = 'OFF'; // (a drum track follows nothing)
    return s;
  },
  track: i => { const t = M.newTrack(i, { patch: D.initPatch() }); delete /** @type {Track & { mangles?: unknown }} */ (t).mangles; t.inserts = []; delete t.insert; t.patterns = [E.newPattern('A', 16)]; return t; },
  pattern: (name, len) => E.newPattern(name || 'A', len || 16),
  patch: () => D.initPatch(),
  kit: () => Array.from({ length: 8 }, (_, k) => Object.assign(D.initPatch(), { name: 'PAD ' + (k + 1), note: 36 + k })),
  op: () => D.initOp(),
  fx: () => ({ type: 'OFF', p: [50, 50, 50, 50], ret: 70, sync: 0 }),
  insert: () => ({ type: 'OFF', p: [50, 50, 50, 50], steps: 0xFFFF, mix: 100 }),
};
// A send slot set (its type, a preset, INIT): the slot alone. The chain's order stays as it is (docs/STELLATE88.md 3.1).
// The slot keeps its FEED.
A.fxSlotOps = (s, k, slot) => JSON.stringify(slot) !== JSON.stringify(/** @type {FxSlot[]} */ (s.fx)[k]) ? [O.set(['fx', k], slot)] : [];
// ======================================================================= inserts: up to three a track (or the one)
// track.inserts (0..3, in series, each {type, p, steps, mix, on}) when the engine has it; else track.insert alone.
// the ops that make a track's inserts fn(list): written as inserts, and the first also as insert (the engine reads it)
A.insertOps = (t, fn) => {
  const tr = M.song.tracks[t], list = fn(A.inserts(tr).map(x => Object.assign({}, x))).slice(0, 3);
  const first = list.find(x => x.on !== 0) || A.INIT.insert(), plain = Object.assign({}, first); delete plain.on;
  const ops = [O.set(['tracks', t, 'inserts'], list)];
  if ('insert' in tr && !O.equal(plain, tr.insert)) ops.push(O.set(['tracks', t, 'insert'], Object.assign({ mode: 0 }, plain)));
  return ops;
};

// ======================================================================= the commands
C.defs('global', [
  // the song's own values, up top
  { id: 'song.bpm', args: {}, label: 'TEMPO', short: 'BPM', noIcon: 'a number', tip: 'Tempo in beats per minute', value: { path: () => ['bpm'], min: 40, max: 240, def: 120 }, gen: (c, r) => ({ value: 40 + Math.floor(r() * 200) }) },
  { id: 'song.swing', args: {}, label: 'SWING', short: 'SWING', noIcon: 'a number', tip: 'Swing. 50% is straight, 66% a triplet shuffle', value: { path: () => ['swing'], fmt: v => v + '%' }, gen: (c, r) => ({ value: 50 + Math.floor(r() * 26) }) },
  { id: 'song.key', args: {}, label: 'KEY', short: 'KEY', noIcon: 'a choice', tip: 'The song key', value: { path: () => ['key'], choices: () => M.NOTE_NAMES }, gen: (c, r) => ({ value: Math.floor(r() * 12) }) },
  { id: 'song.scale', args: {}, label: 'SCALE', noIcon: 'a choice', tip: 'The song scale', value: { path: () => ['scale'], choices: () => M.SCALE_NAMES, show: v => M.SCALE_NAMES.indexOf(v), unshow: i => M.SCALE_NAMES[i] }, gen: (c, r) => ({ value: M.SCALE_NAMES[Math.floor(r() * M.SCALE_NAMES.length)] }) },
  { id: 'song.name', args: {}, label: 'SONG NAME', noIcon: 'text', tip: 'Song name', value: { path: () => ['name'] }, gen: (c, r) => ({ value: 'SONG ' + Math.floor(r() * 99) }) },
  // another song in place of this one. A song heard before it is chosen (COMPOSE's choices) is no change yet: song.audition puts it
  // where the song is, with the song's own kept aside, and song.auditionEnd keeps it, one undo step, or puts the song back
  { id: 'song.load', args: { song: 'obj', fresh: 'bool?' }, label: 'PUT A SONG IN', noIcon: 'a song', tip: 'Put a whole song in the place of this one. Undo brings the last one back; fresh starts the history again', when: (c, a) => !!a.song && Array.isArray(a.song.tracks) && a.song.tracks.length > 0, whyNot: 'Give it a song, with a track at least', gen: c => ({ song: O.clone(c.s) }),
    run: (c, a) => { aside = null; if (a.fresh) { Doc.load(a.song); return true; } return [O.set([], S.migrate(O.clone(a.song)))]; } },
  { id: 'song.audition', args: { song: 'obj' }, label: 'HEAR A SONG', noIcon: 'a song', tip: 'Put a song in to hear it before you choose. The one you had is kept aside until you keep this or put it back', when: (c, a) => !!a.song && Array.isArray(a.song.tracks) && a.song.tracks.length > 0, whyNot: 'Give it a song, with a track at least', gen: c => ({ song: O.clone(c.s) }),
    run: (c, a) => { if (!aside) aside = O.clone(c.s); Doc.load(O.clone(a.song), { keepHistory: true }); return true; } },
  { id: 'song.auditionEnd', args: { keep: 'bool', song: 'obj?' }, label: (c, a) => a.keep ? 'KEEP THIS SONG' : 'PUT THE SONG BACK', noIcon: 'a choice', tip: 'Keep the song you are hearing (or one made from it), or put the one you had back', when: () => !!aside, whyNot: 'No song is being tried', gen: () => ({ keep: false }), walk: 'after song.audition',
    run: (c, a) => { const own = aside, now = a.song || O.clone(c.s); aside = null; Doc.load(own, { keepHistory: true }); return a.keep ? [O.set([], S.migrate(now))] : true; } },
  // undo
  { id: 'edit.undo', args: {}, whyNot: 'Nothing to undo', label: 'UNDO', icon: 'undo', keys: ['cmd+z'], requires: ['undo'], tip: () => 'Undo' + (Doc.canUndo() ? ' ' + Doc.history[Doc.history.length - 1].label : ''), gen: () => ({}), run: () => { A.undo(); } },
  { id: 'edit.redo', args: {}, whyNot: 'Nothing to redo', label: 'REDO', icon: 'redo', keys: ['cmd+shift+z'], requires: ['redo'], tip: () => 'Redo' + (Doc.canRedo() ? ' ' + Doc.future[Doc.future.length - 1].label : ''), gen: () => ({}), run: () => { A.redo(); } },
]);
})();
