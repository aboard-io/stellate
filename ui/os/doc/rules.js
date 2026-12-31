// STELLATE 88: the document's rules that are its own edits' (os/doc/edits.js), in force from the start: a mangle's settings go
// with its copies, one drum sounds at a time, and the chords take the notes along. Doc.rules (os/doc/store.js) asks each of them of every change.
(function () {
'use strict';
const E = window.S88Edits;
window.S88Doc.rules.push(E.sameMangles, E.oneAtATime);
// the chords, changed by a hand, take the notes of what is written by hand along (chord-move.js). Not where a whole list of
// sequences is put in: those were read from the notes, or come with a song
const ofChords = (/** @type {Op} */ op) => op.path[0] === 'progs' && (op.path.length > 1 || op.op === 'splice') || op.path[0] === 'prog' || op.path[0] === 'scenes' && op.path[2] === 'prog';
window.S88Doc.rules.push((was, is, ops, o) => {
  // (somebody else's chords come with what they did to the notes)
  if (!was || !ops || !ops.length || o?.source === 'remote') return null;
  if (!ops.every(ofChords)) { const l = window.S88ChordMove.drawnAnew(was, is, ops); return l.length ? l : null; }
  return ops.some(op => op.path[0] !== 'prog') ? window.S88ChordMove.after(was, is) : null;
});
// A hosted plug-in's worker is found by its uid. A sound or a strip copied by any command brings the uid along: the copy gets
// its own, and the one that was there keeps its worker
/** @param {Song} s @returns {{ uid: string, path: Path }[]} */
const hosted = s => s.tracks.flatMap((tr, t) => [
  ...(tr.extPlugins || []).map((p, i) => ({ uid: p?.uid || '', path: ['tracks', t, 'extPlugins', i, 'uid'] })),
  ...(tr.inserts || []).map((x, i) => ({ uid: x?.ext?.uid || '', path: ['tracks', t, 'inserts', i, 'ext', 'uid'] })),
].filter(x => x.uid));
window.S88Doc.rules.push((was, is, _ops, o) => {
  if (!was || was.tracks === is.tracks || o?.source === 'remote') return null;
  const all = hosted(is);
  if (new Set(all.map(x => x.uid)).size === all.length) return null;
  const stood = new Map(hosted(was).map(x => [x.uid, x.path.join()]));
  /** @type {Op[]} */ const out = [];
  for (const uid of new Set(all.map(x => x.uid))) {
    const same = all.filter(x => x.uid === uid), keeps = same.find(x => x.path.join() === stood.get(uid)) || same[0];
    for (const x of same) if (x !== keeps) out.push(window.S88Ops.set(x.path, window.S88.newPluginUid()));
  }
  return out;
});
// Every effect has a place in its strip's grid of Labs. Whoever puts one into the list by hand (the browser, a rack, the
// Synth Book) need not know the grid: it is given the next free place, and joined on as Arrange joins it. An edit that
// writes the joins itself knows what it does: that one is checked, not mended.
const M = window.S88;
window.S88Doc.rules.push((was, is, ops, o) => {
  // (somebody else's edit comes with its own joins; a tile moved by hand is checked too)
  if (!was || !ops || o?.source === 'remote') return null;
  // A hand-moved tile exempts only its own strip. Its joins follow it through track and bus moves.
  const moved = new Set();
  ops.forEach((op, i) => {
    if (op.path.at(-1) !== 'cell' || op.path.at(-3) !== 'inserts') return;
    const beforeMove = window.S88Ops.applyAll(was, ops.slice(0, i));
    const joins = window.S88Schema.insertOwner(beforeMove, op.path)?.joins;
    if (joins) moved.add(joins);
  });
  /** @type {Op[]} */ const out = [];
  let no = '';
  /** the lists and joins there were, wherever their strip is now @type {Set<unknown> | undefined} */ let old;
  const before = () => {
    const all = new Set();
    window.S88Schema.forEachInsertChain(was, (path, list) => all.add(list).add(window.S88Schema.insertOwner(was, path)?.joins));
    return all;
  };
  window.S88Schema.forEachInsertChain(is, (path, list) => {
    if (path[0] === 'loss' || no) return;
    const strip = window.S88Schema.insertOwner(is, path);
    if (!strip || moved.has(strip.joins) || (!list.length && !strip.joins?.length)) return;
    if (strip.joins && !M.gridError({ inserts: list, joins: strip.joins })) return;
    old ||= before();
    if (strip.joins ? !old.has(strip.joins) : old.has(list)) return;
    if (!list.length) {
      out.push(window.S88Ops.set([...path.slice(0, -1), 'joins'], []));
      return;
    }
    const grid = M.gridOf(strip);
    no = M.gridError(grid);
    if (!no) out.push(window.S88Ops.set(path, grid.inserts), window.S88Ops.set([...path.slice(0, -1), 'joins'], grid.joins));
  });
  return no ? { no } : out.length ? out : null;
});
})();
