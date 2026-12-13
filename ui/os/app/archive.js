// STELLATE 88 core: THE ARCHIVE CARD (docs/STELLATE88.md 72): a 1990 card of samples, old spoken word and dance
// one-shots cut from free recordings on archive.org (ui/CREDITS.txt), put in and taken out as the song asks
// (song.machine.archive: the engine package's syncCards fetches it, ui/bridge.js). Its samples are instruments like the
// ROM's, under its own categories, SPOKEN and DANCE: a SAMPLE operator, a pad, SAMPLE's CHOP and AUDIO take them as they
// take any. No drawing: HI-RES draws its slot on MEMORY and its line in the sample menus; LO-RES its rows.
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, O = window.S88Ops, Host = window.S88Host;

/** @returns {any} the card as the engine says it is, or null when it is out */
A.archiveCard = () => (M.cardIn && M.cardIn('ARCHIVE') ? M.cards.ARCHIVE : null);
/** the sample categories the card brings (its samples' own: SPOKEN, DANCE) */
A.ARCHIVE_CATS = ['SPOKEN', 'DANCE'];
const wanted = (/** @type {CommandCtx} */ c) => !!(c.s.machine && c.s.machine.archive);

C.defs('global', [
  { id: 'machine.archive', args: {}, label: 'THE ARCHIVE CARD', noIcon: 'a card: its label', on: wanted,
    tip: c => wanted(c) ? 'THE ARCHIVE CARD is in: old voices and dance hits, under SPOKEN and DANCE' : 'Put THE ARCHIVE CARD in: old voices and dance hits, as samples',
    gen: () => ({}), run: c => {
      const on = !wanted(c);
      Host.say(on ? 'THE ARCHIVE CARD: SPOKEN AND DANCE SAMPLES' : 'THE ARCHIVE CARD IS OUT: ITS SAMPLES ARE SILENT');
      return [O.set(['machine'], Object.assign({}, c.s.machine || {}, { archive: on ? 1 : 0 }))];
    } },
]);
})();
