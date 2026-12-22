// STELLATE 88 core: the song (spec 48). Its own values (tempo, swing, key, scale, name) and its history (undo and
// redo), as commands: no drawing. Every surface shows the same; HI-RES has them up top, LO-RES in its frame.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, A = window.S88App, C = window.S88C, Doc = window.S88Doc, D = window.S88D, O = window.S88Ops, E = window.S88Edits;

// ======================================================================= the history
// a step that replaced the whole song (COMPOSE's NEW SONG and MIX IN, an open): undone or redone while playing, the
// engine takes the song at the next bar, where it is (replaceSong), as MIX IN brought it in
const wholeSong = (/** @type {HistoryEntry | undefined} */ e) => !!(e && e.ops && e.ops.some(o => Array.isArray(o.path) && !o.path.length));
A.undo = () => { if (wholeSong(Doc.history[Doc.history.length - 1]) && M.replaceSoon) M.replaceSoon(); const l = Doc.undo(); Host.say(l ? 'Undone: ' + l : 'Nothing to undo'); return l; };
A.redo = () => { if (wholeSong(Doc.future[Doc.future.length - 1]) && M.replaceSoon) M.replaceSoon(); const l = Doc.redo(); Host.say(l ? 'Redone: ' + l : 'Nothing to redo'); return l; };

// ======================================================================= inits: every part has one
A.INIT = {
  song: () => {
    const s = { limits: {}, machine: { dsp: 'D' }, name: 'UNTITLED', bpm: 120, swing: 50, swingDiv: 16, key: 0, scale: 'MINOR', master: 85, v: 4, sections: [{ scene: 's1', bars: 8 }],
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
  // undo
  { id: 'edit.undo', args: {}, whyNot: 'Nothing to undo', label: 'UNDO', icon: 'undo', keys: ['cmd+z'], requires: ['undo'], tip: () => 'Undo' + (Doc.canUndo() ? ' ' + Doc.history[Doc.history.length - 1].label : ''), gen: () => ({}), run: () => { A.undo(); } },
  { id: 'edit.redo', args: {}, whyNot: 'Nothing to redo', label: 'REDO', icon: 'redo', keys: ['cmd+shift+z'], requires: ['redo'], tip: () => 'Redo' + (Doc.canRedo() ? ' ' + Doc.future[Doc.future.length - 1].label : ''), gen: () => ({}), run: () => { A.redo(); } },
]);
})();
