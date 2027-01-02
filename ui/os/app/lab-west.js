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
  { id: 'west.use', act: 'use', args: { value: 'str?' }, label: 'PATCH', noIcon: 'a list', tip: 'One of the patches: its knobs, pins, scale and note. The leads stay', choices: PATCHES, get: () => st().preset, gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ value: PATCHES()[n(r, 5)].value }) },
  { id: 'west.lead', act: 'lead', args: { from: 'str', to: 'str' }, label: 'CONTROL LEAD', noIcon: 'a cord', tip: 'Take a voltage, 1a to 4e, to a pin of the distributor (3c) or an input of the mixer (mix2.3)', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ from: place(r), to: r() < 0.5 ? place(r) : 'mix' + (1 + n(r, 4)) + '.' + (1 + n(r, 3)) }) },
  { id: 'west.resetLeads', act: 'resetLeads', args: {}, label: 'RESET LEADS', noIcon: 'a word', tip: 'Every voltage back to the pin of its own name' },
  { id: 'west.pin', act: 'pin', args: { to: 'str' }, label: 'PIN', noIcon: 'a hole', tip: 'Press a pin of the distributor, 1a to 4e: a little, a lot, then out', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ to: place(r) }) },
  { id: 'west.keep', outside: 'it keeps something on this computer', args: { t: 'int?' }, label: 'PUT ON A TRACK', icon: 'down', tip: 'Its rack as a track\'s instrument, set as the lab is. The lab\'s knobs move it from then on', writes: ['micro', 'tables', 'tracks'], when: (/** @type {any} */ _c, /** @type {any} */ a) => can() && where(a) >= 0, whyNot: 'No such track, or it is an audio track', gen: () => ({ t: 2 }),
    run: async (/** @type {any} */ _c, /** @type {any} */ a) => { const b = await P.build(), t = where(a), ops = W.S88Racks.mountOps(M.song, t, b, { notes: false }); if (!ops.length) { window.S88Host.say('The song has all the designs it can hold'); return ops; } const next = W.S88Ops.applyAll(M.song, ops); return ops.concat(Lab.tank(next, t, st())); } },
  { id: 'west.play', outside: 'it waits for a book to come', args: {}, label: 'POWER', noIcon: 'a switch', tip: 'Switch it on: it holds its note and the rack plays by itself. It goes on a track first, if it is on none', on: () => P.on, when: can, whyNot: 'It needs a track that takes an instrument', writes: ['micro', 'tables', 'tracks'], gen: () => ({}), run: async () => { if (await on()) await P.play(HELD); return null; } },
  { id: 'west.stop', args: {}, label: 'POWER OFF', noIcon: 'a switch', tip: 'Let it fall silent', when: () => P.on, whyNot: 'It is off', writes: [], gen: () => ({}), run: () => { P.stop(); return null; } },
  { id: 'west.note', outside: 'it waits for a book to come', args: { value: 'int', vel: 'int?' }, label: 'TOUCH PLATE', noIcon: 'a key', tip: 'Hold another note, 24 to 96, in place of the last', when: (/** @type {any} */ _c, /** @type {any} */ a) => can() && a.value >= 24 && a.value <= 96, whyNot: 'A note is 24 to 96', writes: ['micro', 'tables', 'tracks'], gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ value: 40 + n(r, 24) }), run: async (/** @type {any} */ _c, /** @type {any} */ a) => { if (await on()) await P.play(a.value, Math.max(1, Math.min(127, a.vel || 110))); return null; } },
  { id: 'west.strike', outside: 'it waits for a book to come', args: {}, label: 'STRIKE', noIcon: 'a word', tip: 'Strike all four gates: its note again, hard', when: can, whyNot: 'It needs a track that takes an instrument', writes: ['micro', 'tables', 'tracks'], gen: () => ({}), run: async () => { if (await on()) await P.play(P.held ? P.held.n : HELD, 118); return null; } },
]);
})();
