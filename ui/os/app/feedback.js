// STELLATE 88 core: comments on the page itself, by command (feedback.*; docs/FEEDBACK.md). The page gives A.feedback (ui/feedback.js),
// which has the icon, the sheet and the list, and knows where comments are kept. None of it is in the song or its undo.
(function () {
'use strict';
const C = window.S88C, A = window.S88App, Host = window.S88Host;
const seen = () => !!A.feedback;
/** @type {(c: any, a: any) => any} */
const known = (c, a) => seen() && A.feedback.notes().some((/** @type {any} */ n) => n.id === a.id);
/** @type {(id: string, label: string, tip: string, run: any, args?: any, more?: any) => any} */
const one = (id, label, tip, run, args = {}, more = {}) => ({
  id, args, label, icon: 'chat', tip, screen: 'It is about the page', writes: [], when: seen, whyNot: 'This needs the page', gen: () => null, run, ...more,
});
const ofOne = { when: known, whyNot: () => seen() ? 'There is no comment with that id' : 'This needs the page' };
/** @type {(state: string) => any} */
const put = state => (/** @type {any} */ c, /** @type {any} */ a) => A.feedback.change(a.id, { state });

C.defs('ui', [
  one('feedback.choose', 'COMMENT ON A THING', 'Choose a thing on the page and write what you think of it', () => { A.feedback.choose(); }),
  one('feedback.list', 'COMMENTS', 'The comments you have written, and their answers', () => { A.feedback.list(); }),
  one('feedback.add', 'COMMENT', 'Keep a comment about this screen, or about the thing on it with that name',
    (/** @type {any} */ c, /** @type {any} */ a) => {
      const thing = A.feedback.on(a.on);
      if (!thing) { Host.say('Nothing on this screen is called ' + a.on); return false; }
      return A.feedback.add({ text: a.text, thing });
    }, { text: 'str', on: 'str?' }, {
      when: (/** @type {any} */ c, /** @type {any} */ a) => seen() && !!String(a.text || '').trim(),
      whyNot: () => seen() ? 'Write something first' : 'This needs the page',
    }),
  one('feedback.edit', 'CHANGE A COMMENT', 'Other words for a comment. An answered one is open again',
    (/** @type {any} */ c, /** @type {any} */ a) => A.feedback.change(a.id, { text: a.text }), { id: 'str', text: 'str' }, ofOne),
  one('feedback.close', 'CLOSE A COMMENT', 'It is done with. It stays under Closed in the list', put('closed'), { id: 'str' }, ofOne),
  one('feedback.reopen', 'OPEN A COMMENT AGAIN', 'It is not done with after all', put('open'), { id: 'str' }, ofOne),
  one('feedback.remove', 'DELETE A COMMENT', 'Take it out of the list. Opening it again brings it back', put('deleted'), { id: 'str' }, ofOne),
  one('feedback.notes', 'COMMENTS AS DATA', 'Every comment that is not deleted, with its state and its answers', () => {
    const items = A.feedback.notes().filter((/** @type {any} */ n) => n.state !== 'deleted');
    Host.say(items.filter((/** @type {any} */ n) => n.state === 'open').length + ' open of ' + items.length);
    return { n: items.length, items };
  }),
]);

// ---- what went wrong (ui/faults.js), as text for a person to send. Nothing of the song is in it
const Faults = () => window.S88Faults, L = /** @type {any} */ (window).S88L10n;
const t = (/** @type {string} */ id, /** @type {any} */ a = {}) => L ? L.t(id, a) : id;
/** @type {(id: string, label: string, tip: string, run: any) => any} */
const fault = (id, label, tip, run) => one(id, label, tip, run, {}, { when: () => !!Faults(), icon: 'chat' });
C.defs('ui', [
  fault('faults.list', 'SHOW FAULTS', 'List recent faults in the Script room', () => {
    const items = Faults().list;
    // (under the line it was typed in; from anywhere else, the start of the last one)
    if (!items.length) Host.say(t('fault-none'));
    else if (A.consoleList?.(items.join('\n\n'))) Host.say(t('fault-listed', { count: items.length }));
    else Host.say(items.at(-1).split('\n').slice(0, 2).join('. '));
    return { n: items.length, items };
  }),
  one('glitches.copy', 'COPY AUDIO GLITCHES', 'Copy the audio glitch log as text', async () => {
    const log = window.S88Glitches, n = log.list.length, text = log.text();
    if (!n) Host.say(t('glitch-none'));
    else {
      try { await navigator.clipboard.writeText(text); Host.say(t('glitch-copied')); }
      catch { Host.say(text); }
    }
    return { n, text };
  }, {}, { icon: 'chat', when: () => !!window.S88Glitches, whyNot: 'This needs the page' }),
  fault('faults.copy', 'COPY FAULTS', 'Copy recent faults to the clipboard as text', async () => {
    await Faults().ready();
    const n = Faults().list.length;
    if (!n) { Host.say(t('fault-none')); return { n, text: '' }; }
    const text = Faults().text();
    try { await navigator.clipboard.writeText(text); Host.say(t('fault-copied', { count: n })); } catch { Host.say(text); }
    return { n, text };
  }),
]);
})();
