// STELLATE 88 core: THE SYNTHBOOK's commands. It is in the song as song.labs.synthbook; what can be done to it is
// ui/os/core/lab-synthbook.js, its sound ui/os/core/rack-player.js: each page's rack, on a track. No drawing: ui/synthbook.js.
(function () {
'use strict';
const W = /** @type {any} */ (window), M = window.S88, C = window.S88C, A = /** @type {any} */ (window.S88App), Store = W.S88LabStore, Lab = W.S88SynthbookLab; if (!Lab) return;
/** @typedef {() => number} Rnd */
const P = W.S88RackPlayer.of('synthbook'), n = (/** @type {Rnd} */ r, /** @type {number} */ k) => Math.floor(r() * k), st = () => Store.state('synthbook'), can = () => Lab.track(true) >= 0 || A.labTrack(null, 1) >= 0, NO = S88L10n.t('ui-lab-synthbook-it-needs-a-track-that-takes-reason'), sound = ['micro', 'tables', 'tracks', 'bpm'];
// (a drum track is a kit's to take, or the page's own to give back)
const where = (/** @type {any} */ a) => { const at = Lab.track(true), tr = M.song.tracks[a.t]; return a.t == null ? (at >= 0 ? at : A.labTrack(null, 1)) : tr && tr.mode === 3 && (Lab.kit() || Lab.pageAt(M.song, a.t)) ? a.t : A.labTrack(a.t, 1); };
const on = async () => Lab.track() >= 0 || (await C.exec('synthbook.keep', {}), Lab.track() >= 0);
A.labCommands('synthbook', { what: 'the Synthbook', writes: ['labs', ...sound] }, [
  { id: 'synthbook.open', act: 'open', args: { value: 'any?' }, copyKeys: 'lt', noIcon: 'a list', choices: () => Lab.PAGES.map((/** @type {any} */ p) => ({ label: p.num + '. ' + p.title, value: p.id })), get: () => st().page, gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ value: Lab.PAGES[n(r, Lab.PAGES.length)].id }) },
  { id: 'synthbook.reset', act: 'reset', args: {}, label: S88L10n.t('ui-lab-synthbook-as-drawn-label'), icon: 'init', tip: S88L10n.t('ui-lab-synthbook-the-controls-of-this-page-as-tip') },
  { id: 'synthbook.keep', args: { t: 'int?', riff: 'bool?' }, copyKeys: 'ltw', icon: 'down', writes: sound, when: (/** @type {any} */ _c, /** @type {any} */ a) => where(a) >= 0, gen: () => ({ t: 1 }),
    run: async (/** @type {any} */ _c, /** @type {any} */ a) => { const t = where(a), ops = Lab.mount(M.song, t, await P.build()), q = Lab.tune(); if (!ops.length) { window.S88Host.say(S88L10n.t('ui-lab-synthbook-the-song-has-all-the-designs-notice')); return []; } return a.riff ? ops.concat(A.labNotes(t, Lab.rack().name, q.notes, q.len)) : ops; } },
  { id: 'synthbook.play', args: {}, copyKeys: 'lt', noIcon: 'a switch', on: () => P.on, when: can, whyNot: NO, writes: sound, gen: () => ({}), run: async () => { if (await on()) await P.play(); return null; } },
  { id: 'synthbook.stop', args: {}, copyKeys: 'ltw', noIcon: 'a switch', when: () => P.on, writes: [], gen: () => ({}), run: () => { P.stop(); return null; } },
  { id: 'synthbook.note', args: { value: 'int', vel: 'int?' }, copyKeys: 'lt', noIcon: 'a key', when: (/** @type {any} */ _c, /** @type {any} */ a) => can() && a.value >= 0 && a.value <= 127, whyNot: (/** @type {any} */ _c, /** @type {any} */ a) => (can() ? S88L10n.t('command-synthbook-note-why-1', { value: String(a.value) }) : NO), writes: sound, gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ value: 48 + n(r, 24) }), run: async (/** @type {any} */ _c, /** @type {any} */ a) => { if (await on()) await P.play(a.value, Math.max(1, Math.min(127, a.vel || 108))); return null; } },
]);
})();
