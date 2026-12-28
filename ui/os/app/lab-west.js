// STELLATE 88 core: THE WEST DISTRIBUTOR's commands. The lab is in the song as song.labs.west; what can be done to it is
// ui/os/core/lab-west.js, its sound ui/os/core/rack-player.js: a rack on a track, which follows the lab's knobs. No drawing: the
// page is ui/west-distributor.js.
(function () {
'use strict';
const W = /** @type {any} */ (window), M = window.S88, C = window.S88C, A = /** @type {any} */ (window.S88App), D = W.S88WestDistributorDsp, Store = W.S88LabStore, Lab = W.S88WestLab, P = W.S88RackPlayer && W.S88RackPlayer.of('west'); if (!D || !Lab) return;
/** @typedef {() => number} Rnd */
const n = (/** @type {Rnd} */ r, /** @type {number} */ k) => Math.floor(r() * k), st = () => Store.state('west'), place = (/** @type {Rnd} */ r) => (1 + n(r, 4)) + 'abcde'[n(r, 5)];
// (the key it holds: C3 is the note the lab says, and another key moves all of it)
const HELD = 48;
const PATCHES = () => Object.values(D.PRESETS).map((/** @type {any} */ p) => ({ label: p.name, value: p.id })), can = () => A.labTrack(null, 2) >= 0;
/** the track to put it on: the one asked for, the one it is on, or the second (as the page always did), when they take an instrument */
const where = (/** @type {any} */ a) => { const at = Lab.track(); return a.t == null && at >= 0 ? at : A.labTrack(a.t, 2); };
const on = async () => Lab.track() >= 0 || (await C.exec('west.keep', {}), Lab.track() >= 0);
A.labCommands('west', { what: 'the West Distributor', writes: ['labs', 'micro', 'tables', 'tracks'] }, [
  { id: 'west.use', act: 'use', args: { value: 'str?' }, copyKeys: 'lt', noIcon: 'a list', choices: PATCHES, get: () => st().preset, gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ value: PATCHES()[n(r, 5)].value }) },
  { id: 'west.lead', act: 'lead', args: { from: 'str', to: 'str' }, label: S88L10n.t('ui-lab-west-control-lead-label'), noIcon: 'a cord', tip: S88L10n.t('ui-lab-west-take-a-voltage-1a-to-4e-tip'), gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ from: place(r), to: r() < 0.5 ? place(r) : 'mix' + (1 + n(r, 4)) + '.' + (1 + n(r, 3)) }) },
  { id: 'west.resetLeads', act: 'resetLeads', args: {}, label: S88L10n.t('ui-lab-west-reset-leads-label'), noIcon: 'a word', tip: S88L10n.t('ui-lab-west-every-voltage-back-to-the-pin-tip') },
  { id: 'west.pin', act: 'pin', args: { to: 'str' }, label: S88L10n.t('ui-lab-west-pin-label'), noIcon: 'a hole', tip: S88L10n.t('ui-lab-west-press-a-pin-of-the-distributor-tip'), gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ to: place(r) }) },
  { id: 'west.keep', args: { t: 'int?' }, copyKeys: 'ltw', icon: 'down', writes: ['micro', 'tables', 'tracks'], when: (/** @type {any} */ _c, /** @type {any} */ a) => can() && where(a) >= 0, gen: () => ({ t: 2 }),
    run: async (/** @type {any} */ _c, /** @type {any} */ a) => { const b = await P.build(), t = where(a), ops = W.S88Racks.mountOps(M.song, t, b, { notes: false }); if (!ops.length) { window.S88Host.say(S88L10n.t('ui-lab-west-the-song-has-all-the-designs-notice')); return ops; } const next = W.S88Ops.applyAll(M.song, ops); return ops.concat(Lab.tank(next, t, st())); } },
  { id: 'west.play', args: {}, copyKeys: 'ltw', noIcon: 'a switch', on: () => P.on, when: can, writes: ['micro', 'tables', 'tracks'], gen: () => ({}), run: async () => { if (await on()) await P.play(HELD); return null; } },
  { id: 'west.stop', args: {}, copyKeys: 'ltw', noIcon: 'a switch', when: () => P.on, writes: [], gen: () => ({}), run: () => { P.stop(); return null; } },
  { id: 'west.note', args: { value: 'int', vel: 'int?' }, copyKeys: 'ltw', noIcon: 'a key', when: (/** @type {any} */ _c, /** @type {any} */ a) => can() && a.value >= 24 && a.value <= 96, writes: ['micro', 'tables', 'tracks'], gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ value: 40 + n(r, 24) }), run: async (/** @type {any} */ _c, /** @type {any} */ a) => { if (await on()) await P.play(a.value, Math.max(1, Math.min(127, a.vel || 110))); return null; } },
  { id: 'west.strike', args: {}, copyKeys: 'ltw', noIcon: 'a word', when: can, writes: ['micro', 'tables', 'tracks'], gen: () => ({}), run: async () => { if (await on()) await P.play(P.held ? P.held.n : HELD, 118); return null; } },
]);
})();
