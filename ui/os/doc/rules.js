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
})();
