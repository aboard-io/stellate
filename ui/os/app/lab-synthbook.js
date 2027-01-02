// STELLATE 88 core: THE SYNTHBOOK's commands. It is in the song as song.labs.synthbook; what can be done to it is
// ui/os/core/lab-synthbook.js, its sound ui/os/core/rack-player.js: each page's rack, on a track. No drawing: ui/synthbook.js.
(function () {
'use strict';
const W = /** @type {any} */ (window), M = window.S88, C = window.S88C, A = /** @type {any} */ (window.S88App), Store = W.S88LabStore, Lab = W.S88SynthbookLab; if (!Lab) return;
/** @typedef {() => number} Rnd */
const P = W.S88RackPlayer.of('synthbook'), n = (/** @type {Rnd} */ r, /** @type {number} */ k) => Math.floor(r() * k), st = () => Store.state('synthbook'), can = () => Lab.track(true) >= 0 || A.labTrack(null, 1) >= 0, NO = 'It needs a track that takes an instrument', sound = ['micro', 'tables', 'tracks', 'bpm'];
// (a drum track is a kit's to take, or the page's own to give back)
const where = (/** @type {any} */ a) => { const at = Lab.track(true), tr = M.song.tracks[a.t]; return a.t == null ? (at >= 0 ? at : A.labTrack(null, 1)) : tr && tr.mode === 3 && (Lab.kit() || Lab.pageAt(M.song, a.t)) ? a.t : A.labTrack(a.t, 1); };
const on = async () => Lab.track() >= 0 || (await C.exec('synthbook.keep', {}), Lab.track() >= 0);
A.labCommands('synthbook', { what: 'the Synthbook', writes: ['labs', ...sound] }, [
  { id: 'synthbook.open', act: 'open', args: { value: 'any?' }, label: 'PAGE', noIcon: 'a list', tip: 'Turn to a page by its name or number: an instrument from 1920 to 1990', choices: () => Lab.PAGES.map((/** @type {any} */ p) => ({ label: p.num + '. ' + p.title, value: p.id })), get: () => st().page, gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ value: Lab.PAGES[n(r, Lab.PAGES.length)].id }) },
  { id: 'synthbook.reset', act: 'reset', args: {}, label: 'AS DRAWN', icon: 'init', tip: 'The controls of this page as the drawing begins' },
  { id: 'synthbook.keep', outside: 'it keeps something on this computer', args: { t: 'int?', riff: 'bool?' }, label: 'PUT ON A TRACK', icon: 'down', tip: 'The page as a track\'s instrument, set as the drawing is; with riff, its tune as a new pattern there too', writes: sound, when: (/** @type {any} */ _c, /** @type {any} */ a) => where(a) >= 0, whyNot: 'No such track, or it is an audio track', gen: () => ({ t: 1 }),
    run: async (/** @type {any} */ _c, /** @type {any} */ a) => { const t = where(a), ops = Lab.mount(M.song, t, await P.build()), q = Lab.tune(); if (!ops.length) { window.S88Host.say('The song has all the designs it can hold'); return []; } return a.riff ? ops.concat(A.labNotes(t, Lab.rack().name, q.notes, q.len)) : ops; } },
  { id: 'synthbook.play', outside: 'it waits for a book to come', args: {}, label: 'POWER', noIcon: 'a switch', tip: 'Switch the page on: it plays its riff round and round, or its steps. Its rack goes on a track first, if it is on none', on: () => P.on, when: can, whyNot: NO, writes: sound, gen: () => ({}), run: async () => { if (await on()) await P.play(); return null; } },
  { id: 'synthbook.stop', args: {}, label: 'POWER OFF', noIcon: 'a switch', tip: 'Switch the page off', when: () => P.on, whyNot: 'It is off', writes: [], gen: () => ({}), run: () => { P.stop(); return null; } },
  { id: 'synthbook.note', outside: 'it waits for a book to come', args: { value: 'int', vel: 'int?' }, label: 'KEY', noIcon: 'a key', tip: 'Hold a key of the page, in place of the last', when: (/** @type {any} */ _c, /** @type {any} */ a) => can() && a.value >= 0 && a.value <= 127, whyNot: (/** @type {any} */ _c, /** @type {any} */ a) => (can() ? a.value + ' is not a note' : NO), writes: sound, gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ value: 48 + n(r, 24) }), run: async (/** @type {any} */ _c, /** @type {any} */ a) => { if (await on()) await P.play(a.value, Math.max(1, Math.min(127, a.vel || 108))); return null; } },
]);
})();
