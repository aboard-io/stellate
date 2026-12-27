// STELLATE 88: the document's rules that are its own edits' (os/doc/edits.js), in force from the start: a mangle's settings go
// with its copies, and one drum sounds at a time. Doc.rules (os/doc/store.js) asks each of them of every change.
(function () {
'use strict';
const E = window.S88Edits;
window.S88Doc.rules.push(E.sameMangles, E.oneAtATime);
})();
