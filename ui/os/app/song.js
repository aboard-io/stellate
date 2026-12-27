// STELLATE 88 core: the song (spec 48). Its own values (tempo, swing, key, scale, name) and its history (undo and
// redo), as commands: no drawing. Every surface shows the same.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, A = window.S88App, C = window.S88C, Doc = window.S88Doc, D = window.S88D, O = window.S88Ops, E = window.S88Edits, S = window.S88Schema;
/** puts the song back that is kept aside while another is heard @type {(() => void) | null} */
let aside = null;

// ======================================================================= the history
// a step that replaced the whole song (COMPOSE's NEW SONG and MIX IN, an open): undone or redone while playing, the
// engine takes the song at the next bar, where it is (replaceSong), as MIX IN brought it in
const wholeSong = (/** @type {HistoryEntry | undefined} */ e) => !!(e && e.ops && e.ops.some(o => Array.isArray(o.path) && !o.path.length));
/** what a step did, in plain words: move clip */
const inWords = (/** @type {string} */ l) => { const w = window.S88Settings?.nice(l) || l; return /^[A-Z][a-z]/.test(w) ? w[0].toLowerCase() + w.slice(1) : w; };
A.undo = () => {
  if (Doc.refuseEdit?.()) return null;
  if (wholeSong(Doc.history[Doc.history.length - 1]) && M.replaceSoon) M.replaceSoon();
  const any = Doc.canUndo(), l = Doc.undo();
  if (l || !any) Host.say(l ? 'Undone: ' + inWords(l) : 'Nothing to undo'); // (it says itself why one is not undone)
  return l;
};
A.redo = () => {
  if (Doc.refuseEdit?.()) return null;
  if (wholeSong(Doc.future[Doc.future.length - 1]) && M.replaceSoon) M.replaceSoon();
  const any = Doc.canRedo(), l = Doc.redo();
  if (l || !any) Host.say(l ? 'Redone: ' + inWords(l) : 'Nothing to redo');
  return l;
};

// ======================================================================= inits: every part has one
A.INIT = {
  song: () => {
    const s = { limits: {}, name: 'UNTITLED', bpm: 120, swing: 50, swingDiv: 16, key: 0, scale: 'MINOR', master: 85, v: 4, sections: [{ scene: 's1', bars: 8 }],
      tracks: Array.from({ length: 8 }, (_, i) => M.newTrack(i, i === 0 ? { name: 'DRUMS', mode: 3, kit: A.INIT.kit() } : { name: ['DRUMS', 'BASS', 'KEYS', 'PAD', 'PERC', 'LEAD', 'VOICE', 'TEXTURE'][i], mode: i === 1 || i === 5 ? 1 : 0, patch: A.INIT.patch() })),
      scenes: [{ id: 's1', name: 'LOOP', color: 't0', pats: Array(8).fill(0) }], prog: { text: 'i VI III VII', bars: 2 }, perform: { smooth: 'STEP' }, tables: [],
      fx: [{ type: 'ECHO', p: [50, 40, 50, 20], ret: 60, sync: 1, div: 3 }, { type: 'ENSEMBLE', p: [30, 50, 80, 60], ret: 50, sync: 0 }, { type: 'HALL', p: [60, 20, 50, 80], ret: 70, sync: 0 }] }; // (the chain A B C, the reverb last: 3.1)
    s.tracks[4].mode = 3; s.tracks[4].name = 'PERC'; s.tracks[4].kit = A.INIT.kit(); s.tracks[4].patch = A.INIT.patch(); s.tracks[4].follow = 'OFF'; // (a drum track follows nothing)
    return s;
  },
  track: i => { const t = M.newTrack(i, { patch: A.INIT.patch() }); delete /** @type {Track & { mangles?: unknown }} */ (t).mangles; t.inserts = []; delete t.insert; t.patterns = [E.newPattern('A', 16)]; return t; },
  pattern: (name, len) => E.newPattern(name || 'A', len || 16),
  patch: () => M.patch(D.initPatch()), // (whole, as a song read from a file has it: a plain wave is a table)
  kit: () => Array.from({ length: 8 }, (_, k) => Object.assign(A.INIT.patch(), { name: 'PAD ' + (k + 1), note: 36 + k })),
  op: () => D.initOp(),
  fx: () => ({ type: 'OFF', p: [50, 50, 50, 50], ret: 70, sync: 0 }),
  insert: () => ({ type: 'OFF', p: [50, 50, 50, 50], steps: 0xFFFF, mix: 100 }),
};
// A send slot set (its type, a preset, INIT): the slot alone. The chain's order stays as it is (docs/STELLATE88.md 3.1).
// The slot keeps its FEED.
A.fxSlotOps = (s, k, slot) => JSON.stringify(slot) !== JSON.stringify(/** @type {FxSlot[]} */ (s.fx)[k]) ? [O.set(['fx', k], slot)] : [];
// ======================================================================= inserts: as many a track as anybody likes (or the one)
// track.inserts (as many as anybody likes, in series, each {type, p, steps, mix, on}) when the engine has it; else track.insert alone.
// the ops that make a track's inserts fn(list): written as inserts, and the first also as insert (the engine reads it)
// s: the song they are in (the one that is open, if none is given)
A.insertOps = (t, fn, s = M.song) => {
  const tr = s.tracks[t], list = fn(A.inserts(tr).map(x => Object.assign({}, x)));
  const first = list.find(x => x.on !== 0) || A.INIT.insert(), plain = Object.assign({}, first); delete plain.on;
  const ops = [O.set(['tracks', t, 'inserts'], list)];
  if ('insert' in tr && !O.equal(plain, tr.insert)) ops.push(O.set(['tracks', t, 'insert'], Object.assign({ mode: 0 }, plain)));
  return ops;
};

// the time signature (with optional cyclic groupings / unmetered mode), and the tempo curve's points in order
const meterOf = (/** @type {Song} */ s) => {
  const m = /** @type {any} */ (s.meter || {});
  const out = /** @type {any} */ ({ num: m.num || 4, den: m.den || 4 });
  if (Array.isArray(m.groups) && m.groups.length) out.groups = m.groups.slice();
  if (m.unmetered) out.unmetered = 1;
  if (m.cycleName) out.cycleName = m.cycleName;
  if (m.step) out.step = m.step;
  if (m.turned) out.turned = 1;
  return out;
};
const meterLabel = (/** @type {any} */ m) => m.unmetered ? 'Free' : (Array.isArray(m.groups) && m.groups.length ? m.groups.join('+') : m.num) + '/' + m.den;
const tempoOf = (/** @type {Song} */ s) => O.clone(s.tempo || []).sort((/** @type {{ bar: number }} */ a, /** @type {{ bar: number }} */ b) => a.bar - b.bar);

// ======================================================================= the commands
C.defs('global', [
  // the song's own values, up top
  { id: 'song.bpm', args: {}, label: 'TEMPO', short: 'BPM', noIcon: 'a number', tip: 'Tempo in beats per minute', value: { path: () => ['bpm'], def: 120 }, gen: (c, r) => ({ value: 40 + Math.floor(r() * 200) }) },
  { id: 'song.swell', args: {}, label: 'SWELL', short: 'SWELL', noIcon: 'a number', tip: 'Each bar breathes: above 0 its first half goes faster and its second slower, below 0 the other way. The bar is as long as it was', value: { path: () => ['swell'], fmt: v => v + '%' }, gen: (c, r) => ({ value: Math.floor(r() * 101) - 50 }) },
  { id: 'song.player', args: {}, label: 'SCORE PLAYER', short: 'PLAYER', noIcon: 'a number', tip: 'How much the players shape a score: the tune in front, phrases that rise and fall and end, long notes that live. 0 plays exactly what is written',
    when: c => !!c.s.play, whyNot: 'This song is not from a score', value: { path: () => ['play', 'amount'], def: 50, fmt: v => v + '%' }, gen: (c, r) => ({ value: Math.floor(r() * 101) }) },
  { id: 'song.meter', args: { den: 'int?', num: 'int?', groups: 'list?', unmetered: 'int?', cycleName: 'str?', step: 'int?' }, label: 'TIME SIGNATURE', noIcon: 'its label is the time', short: c => meterLabel(meterOf(c.s)), tip: 'How many beats a bar has, what note a beat is, optional cyclic groupings, or unmetered free pulse',
    when: (c, a) => (a.num != null || a.den != null || a.groups != null || a.unmetered != null || a.cycleName != null)
      && (a.num == null || (a.num >= 1 && a.num <= 32))
      && (a.den == null || [1, 2, 4, 8, 16].includes(a.den))
      && (a.groups == null || (Array.isArray(a.groups) && a.groups.length <= 16 && a.groups.every((/** @type {any} */ v) => Number.isInteger(v) && v >= 1 && v <= 16)))
      && (!a.groups || !a.groups.length || a.num == null || a.num === a.groups.reduce((/** @type {number} */ x, /** @type {number} */ y) => x + y, 0))
      && (a.unmetered == null || a.unmetered === 0 || a.unmetered === 1),
    whyNot: 'A bar has 1 to 32 beats, each a 1, 2, 4, 8 or 16, in groups that add up to them, or no meter at all',
    gen: (c, r) => ({ num: 2 + Math.floor(r() * 10), den: r() < 0.5 ? 4 : 8 }),
    run: (c, a) => {
      const m = meterOf(c.s), sum = (/** @type {number[]} */ l) => l.reduce((x, y) => x + y, 0), to = /** @type {any} */ ({ num: a.num ?? (a.groups && a.groups.length ? sum(a.groups) : m.num), den: a.den ?? m.den });
      const kept = !m.groups || sum(m.groups) === to.num; // (another number of beats: the old groups and their name go)
      const groups = a.groups != null ? a.groups.slice() : kept ? m.groups : null;
      const unmetered = a.unmetered != null ? (a.unmetered ? 1 : 0) : (m.unmetered ? 1 : 0);
      const cycleName = a.cycleName != null ? String(a.cycleName).slice(0, 24) : kept && a.groups == null ? (m.cycleName || '') : '';
      if (Array.isArray(groups) && groups.length) to.groups = groups;
      if (unmetered) to.unmetered = 1;
      if (cycleName) to.cycleName = cycleName;
      const step = a.step != null ? a.step : kept && a.groups == null ? m.step || 0 : 0;
      if (step) to.step = Math.min(8, step);
      if (m.turned && kept && a.groups == null && cycleName === m.cycleName) to.turned = 1;
      return O.equal(c.s.meter, to) ? [] : [O.set(['meter'], to)];
    } },
  // the tempo curve: song.tempo's points over the bars, each with how the tempo goes on from it
  { id: 'tempo.point', args: { bar: 'num', bpm: 'num', index: 'int?', to: 'str?' }, label: (c, a) => a.index == null ? 'ADD TEMPO POINT' : 'MOVE TEMPO POINT', icon: 'pencil', tip: (c, a) => a.index == null ? 'The tempo at a bar. The first one starts the curve from the song\'s own tempo' : 'Move a point of the tempo curve, as far as the points beside it',
    when: (c, a) => (a.index == null ? tempoOf(c.s).length < 255 : !!tempoOf(c.s)[a.index]) && (a.to == null || M.TEMPO_TO.includes(a.to)), whyNot: (c, a) => a.index != null && !tempoOf(c.s)[a.index] ? 'No such point' : a.to != null && !M.TEMPO_TO.includes(a.to) ? 'A point goes on by ' + M.TEMPO_TO.join(', ') : 'A song holds 256 tempo points at most',
    gen: (c, r) => ({ bar: Math.floor(r() * 16), bpm: 60 + Math.floor(r() * 120), to: M.TEMPO_TO[Math.floor(r() * M.TEMPO_TO.length)] }),
    run: (c, a) => { const pts = tempoOf(c.s), bar = Math.max(0, Math.min(9999, a.bar)), bpm = M.bpmIn(a.bpm);
      if (a.index != null) { const l = pts[a.index - 1], r = pts[a.index + 1]; pts[a.index] = { bar: Math.max(l ? l.bar : 0, Math.min(r ? r.bar : 9999, bar)), bpm, to: a.to || pts[a.index].to }; }
      else { if (!pts.length && bar > 0) pts.push({ bar: 0, bpm: c.s.bpm, to: 'LINE' }); pts.push({ bar, bpm, to: a.to || 'LINE' }); pts.sort((x, y) => x.bar - y.bar); }
      return [O.set(['tempo'], pts)]; } },
  { id: 'tempo.here', args: { value: 'num', bar: 'num?' }, writes: ['bpm', 'tempo'], label: 'TEMPO HERE', icon: 'tempo', tip: 'The tempo at a bar, or where the song is. A tempo line keeps its shape: all of it is faster or slower by as much',
    when: (c, a) => a.value >= M.BPM_MIN && a.value <= M.BPM_MAX, whyNot: () => `A tempo is from ${M.BPM_MIN} to ${M.BPM_MAX}`, gen: (c, r) => ({ value: 60 + Math.floor(r() * 120), bar: Math.floor(r() * 8) }),
    run: (c, a) => E.tempoTo(c.s, a.value, a.bar != null ? a.bar * 16 : M.heardSteps() || 0) },
  { id: 'tempo.points', args: { points: 'list' }, writes: ['tempo'], label: 'DRAW THE TEMPO', icon: 'pencil', tip: 'Every point of the tempo curve at once, each a bar, its beats a minute (bpm) and how it goes on (to)', when: (c, a) => a.points.length <= 256 && a.points.every((/** @type {any} */ p) => !!p && p.bar >= 0 && p.bpm >= M.BPM_MIN && p.bpm <= M.BPM_MAX && (p.to == null || M.TEMPO_TO.includes(p.to))), whyNot: 'Up to 256 points, each with a bar and a bpm from 20 to 300',
    gen: (c, r) => ({ points: [{ bar: 0, bpm: 100 }, { bar: 8, bpm: 60 + Math.floor(r() * 100) }] }), run: (c, a) => [O.set(['tempo'], a.points.map((/** @type {any} */ p) => ({ bar: p.bar, bpm: p.bpm, to: p.to || 'LINE' })).sort((/** @type {any} */ x, /** @type {any} */ y) => x.bar - y.bar))] },
  { id: 'tempo.shape', args: { index: 'int', to: 'str?' }, label: 'TEMPO SHAPE', icon: 'pMod', tip: 'How the tempo goes on from this point: held, a line, late or early', when: (c, a) => !!tempoOf(c.s)[a.index] && (a.to == null || M.TEMPO_TO.includes(a.to)), whyNot: 'A point of the tempo curve',
    needs: () => ['tempo.point', { bar: 4, bpm: 90 }], gen: (c, r) => tempoOf(c.s).length ? { index: Math.floor(r() * tempoOf(c.s).length) } : null,
    run: (c, a) => { const pts = tempoOf(c.s), T = M.TEMPO_TO; pts[a.index].to = a.to || T[(T.indexOf(pts[a.index].to || 'HOLD') + 1) % T.length]; return [O.set(['tempo'], pts)]; } },
  { id: 'tempo.pointDel', args: { index: 'int' }, label: 'REMOVE TEMPO POINT', icon: 'trash', tip: 'Take this point out of the tempo curve', when: (c, a) => !!tempoOf(c.s)[a.index], whyNot: 'No such point',
    needs: () => ['tempo.point', { bar: 4, bpm: 90 }], gen: (c, r) => tempoOf(c.s).length ? { index: Math.floor(r() * tempoOf(c.s).length) } : null,
    run: (c, a) => [O.set(['tempo'], tempoOf(c.s).filter((_, i) => i !== a.index))] },
  { id: 'tempo.clear', args: {}, label: 'CLEAR TEMPO CURVE', icon: 'init', tip: 'One tempo all through: no points and no swell', when: c => tempoOf(c.s).length > 0 || !!c.s.swell, whyNot: 'The tempo is steady already', needs: () => ['song.swell', { value: 10 }], gen: () => ({}),
    run: () => [O.set(['tempo'], []), O.set(['swell'], 0)] },
  { id: 'song.swing', args: {}, label: 'SWING', short: 'SWING', noIcon: 'a number', tip: 'Swing. 50% is straight, 66% a triplet shuffle', value: { path: () => ['swing'], fmt: v => v + '%' }, gen: (c, r) => ({ value: 50 + Math.floor(r() * 26) }) },
  { id: 'song.key', args: {}, label: 'KEY', short: 'KEY', noIcon: 'a choice', tip: 'The song key', value: { path: () => ['key'], choices: () => M.NOTE_NAMES }, gen: (c, r) => ({ value: Math.floor(r() * 12) }) },
  { id: 'song.scale', args: {}, label: 'SCALE', noIcon: 'a choice', tip: 'The song scale', value: { path: () => ['scale'], choices: c => M.scaleChoices(c.s.scale), show: v => M.scaleChoices(v).indexOf(v), unshow: i => M.scaleChoices(M.song.scale)[i] }, gen: (c, r) => ({ value: M.SCALE_NAMES[Math.floor(r() * M.SCALE_NAMES.length)] }) },
  { id: 'song.name', args: {}, label: 'SONG NAME', noIcon: 'text', tip: 'Song name', value: { path: () => ['name'] }, gen: (c, r) => ({ value: 'SONG ' + Math.floor(r() * 99) }) },
  // another song in place of this one. A song heard before it is chosen (COMPOSE's choices) is no change yet: song.audition puts it
  // where the song is, with the song's own kept aside, and song.auditionEnd keeps it, one undo step, or puts the song back
  { id: 'song.load', args: { song: 'obj', fresh: 'bool?' }, label: 'PUT A SONG IN', noIcon: 'a song', tip: 'Put a whole song in the place of this one. Undo brings the last one back; fresh starts the history again', when: (c, a) => !!a.song && Array.isArray(a.song.tracks) && a.song.tracks.length > 0, whyNot: 'Give it a song, with a track at least', gen: c => ({ song: O.clone(c.s) }),
    run: (c, a) => { aside?.(); aside = null; if (a.fresh) { Doc.load(a.song); return true; } return [O.set([], S.migrate(O.clone(a.song)))]; } },
  { id: 'song.audition', args: { song: 'obj' }, label: 'HEAR A SONG', noIcon: 'a song', tip: 'Put a song in to hear it before you choose. The one you had is kept aside until you keep this or put it back', when: (c, a) => !!a.song && Array.isArray(a.song.tracks) && a.song.tracks.length > 0, whyNot: 'Give it a song, with a track at least', gen: c => ({ song: O.clone(c.s) }),
    run: (c, a) => { aside ||= Doc.checkpoint(); Doc.load(O.clone(a.song)); return true; } },
  { id: 'song.auditionEnd', args: { keep: 'bool', song: 'obj?' }, label: (c, a) => a.keep ? 'KEEP THIS SONG' : 'PUT THE SONG BACK', noIcon: 'a choice', tip: 'Keep the song you are hearing (or one made from it), or put the one you had back', when: () => !!aside, whyNot: 'No song is being tried', gen: () => ({ keep: false }), walk: 'after song.audition',
    run: (c, a) => { const now = a.song || O.clone(Doc.own()); aside?.(); aside = null; return a.keep ? [O.set([], S.migrate(now))] : true; } },
  // undo
  { id: 'edit.undo', args: {}, whyNot: 'Nothing to undo', label: 'UNDO', icon: 'undo', keys: ['cmd+z'], requires: ['undo'], tip: () => 'Undo' + (Doc.canUndo() ? ' ' + Doc.history[Doc.history.length - 1].label : ''), gen: () => ({}), run: () => { A.undo(); } },
  { id: 'edit.redo', args: {}, whyNot: 'Nothing to redo', label: 'REDO', icon: 'redo', keys: ['cmd+shift+z'], requires: ['redo'], tip: () => 'Redo' + (Doc.canRedo() ? ' ' + Doc.future[Doc.future.length - 1].label : ''), gen: () => ({}), run: () => { A.redo(); } },
]);
})();
