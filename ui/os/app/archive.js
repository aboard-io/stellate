// STELLATE 88 core: THE ARCHIVE CARD (docs/STELLATE88.md 72): a 1990 card of samples, old spoken word and dance
// one-shots cut from free recordings on archive.org (ui/CREDITS.txt), put in and taken out as the song asks
// (song.machine.archive: the engine package's syncCards fetches it, ui/bridge.js). Its samples are instruments like the
// ROM's, under its own categories, SPOKEN and DANCE: a SAMPLE operator, a pad, SAMPLE's CHOP and AUDIO take them as they
// take any. No drawing.
(function () {
'use strict';
const C = window.S88C, O = window.S88Ops, Host = window.S88Host;

const wanted = (/** @type {CommandCtx} */ c) => !!(c.s.machine && c.s.machine.archive);

C.defs('global', [
  { id: 'machine.archive', place: 'machine.archive', toggles: true, args: {}, copyKeys: 'l', noIcon: 'a card: its label', on: wanted,
    tip: c => wanted(c) ? S88L10n.t('command-machine-archive-tip') : S88L10n.t('command-machine-archive-tip-2'),
    gen: () => ({}), run: c => {
      const on = !wanted(c);
      Host.say(on ? S88L10n.t('ui-archive-the-archive-card-spoken-and-dance-notice') : S88L10n.t('ui-archive-the-archive-card-is-out-its-notice'));
      return [O.set(['machine'], Object.assign({}, c.s.machine || {}, { archive: on ? 1 : 0 }))];
    } },
]);
})();
