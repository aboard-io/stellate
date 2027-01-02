// STELLATE 88 core: what went wrong, by command (faults.*, glitches.*; docs/FAULTS.md). The page keeps it (ui/faults.js, ui/glitches.js).
// None of it is in the song or its undo.
(function () {
'use strict';
const C = window.S88C, A = window.S88App, Host = window.S88Host;
/** @param {string} id @param {string} label @param {string} tip @param {NonNullable<CommandSpec['run']>} run @param {() => boolean} when @returns {CommandSpec} */
const one = (id, label, tip, run, when) => ({
  id, args: {}, label, icon: 'chat', tip, screen: 'It is about the page', writes: [], whyNot: 'This needs the page', gen: () => null, run, when,
});

// what went wrong (ui/faults.js), as text for a person to send. Nothing of the song is in it
const Faults = () => window.S88Faults, L = window.S88L10n;
const t = (/** @type {string} */ id, /** @type {Record<string, string | number>} */ a = {}) => L ? L.t(id, a) : id;
C.defs('ui', [
  one('faults.list', 'SHOW FAULTS', 'List recent faults in the Script room', () => {
    const items = Faults().list;
    // (under the line it was typed in; from anywhere else, the start of the last one)
    if (!items.length) Host.say(t('fault-none'));
    else if (A.consoleList?.(items.join('\n\n'))) Host.say(t('fault-listed', { count: items.length }));
    else Host.say(String(items.at(-1)).split('\n').slice(0, 2).join('. '));
    return { n: items.length, items };
  }, () => !!Faults()),
  one('glitches.copy', 'COPY AUDIO GLITCHES', 'Copy the audio glitch log as text', async () => {
    const log = window.S88Glitches, n = log.list.length, text = log.text();
    if (!n) Host.say(t('glitch-none'));
    else {
      try { await navigator.clipboard.writeText(text); Host.say(t('glitch-copied')); }
      catch { Host.say(text); }
    }
    return { n, text };
  }, () => !!window.S88Glitches),
  one('faults.copy', 'COPY FAULTS', 'Copy recent faults to the clipboard as text', async () => {
    await Faults().ready();
    const n = Faults().list.length;
    if (!n) { Host.say(t('fault-none')); return { n, text: '' }; }
    const text = Faults().text();
    try { await navigator.clipboard.writeText(text); Host.say(t('fault-copied', { count: n })); } catch { Host.say(text); }
    return { n, text };
  }, () => !!Faults()),
]);
})();
