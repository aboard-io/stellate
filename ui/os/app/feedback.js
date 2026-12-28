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
  id, args, label, icon: 'chat', tip, screen: S88L10n.t('ui-feedback-it-is-about-the-page-screen'), writes: [], when: seen, whyNot: S88L10n.t('ui-feedback-this-needs-the-page-why-1'), gen: () => null, run, ...more,
});
const ofOne = { when: known, whyNot: () => seen() ? S88L10n.t('ui-feedback-there-is-no-comment-with-that-why-1') : S88L10n.t('ui-feedback-this-needs-the-page-why-1') };
/** @type {(state: string) => any} */
const put = state => (/** @type {any} */ c, /** @type {any} */ a) => A.feedback.change(a.id, { state });

C.defs('ui', [
  one('feedback.choose', S88L10n.t('ui-feedback-feedback-choose-label'), S88L10n.t('ui-feedback-feedback-choose-tip'), () => { A.feedback.choose(); }),
  one('feedback.list', S88L10n.t('ui-feedback-feedback-list-label'), S88L10n.t('ui-feedback-feedback-list-tip'), () => { A.feedback.list(); }),
  one('feedback.add', S88L10n.t('ui-feedback-feedback-add-label'), S88L10n.t('ui-feedback-feedback-add-tip'),
    (/** @type {any} */ c, /** @type {any} */ a) => {
      const thing = A.feedback.on(a.on);
      if (!thing) { Host.say(S88L10n.t('ui-feedback-nothing-on-this-screen-is-called-notice', { on: String(a.on) })); return false; }
      return A.feedback.add({ text: a.text, thing });
    }, { text: 'str', on: 'str?' }, {
      when: (/** @type {any} */ c, /** @type {any} */ a) => seen() && !!String(a.text || '').trim(),
      whyNot: () => seen() ? S88L10n.t('ui-feedback-write-something-first-why-1') : S88L10n.t('ui-feedback-this-needs-the-page-why-1'),
    }),
  one('feedback.edit', S88L10n.t('ui-feedback-feedback-edit-label'), S88L10n.t('ui-feedback-feedback-edit-tip'),
    (/** @type {any} */ c, /** @type {any} */ a) => A.feedback.change(a.id, { text: a.text }), { id: 'str', text: 'str' }, ofOne),
  one('feedback.close', S88L10n.t('ui-feedback-feedback-close-label'), S88L10n.t('ui-feedback-feedback-close-tip'), put('closed'), { id: 'str' }, ofOne),
  one('feedback.reopen', S88L10n.t('ui-feedback-feedback-reopen-label'), S88L10n.t('ui-feedback-feedback-reopen-tip'), put('open'), { id: 'str' }, ofOne),
  one('feedback.delete', S88L10n.t('ui-feedback-feedback-delete-label'), S88L10n.t('ui-feedback-feedback-delete-tip'), put('deleted'), { id: 'str' }, ofOne),
  one('feedback.notes', S88L10n.t('ui-feedback-feedback-notes-label'), S88L10n.t('ui-feedback-feedback-notes-tip'), () => {
    const items = A.feedback.notes().filter((/** @type {any} */ n) => n.state !== 'deleted');
    Host.say(S88L10n.t('ui-feedback-length-open-of-length2-notice', { length: String(items.filter((/** @type {any} */ n) => n.state === 'open').length), length2: String(items.length) }));
    return { n: items.length, items };
  }),
]);

// ---- what went wrong (ui/faults.js), as text for a person to send. Nothing of the song is in it
const Faults = () => window.S88Faults, L = /** @type {any} */ (window).S88L10n;
const t = (/** @type {string} */ id, /** @type {any} */ a = {}) => L ? L.t(id, a) : id;
/** @type {(id: string, label: string, tip: string, run: any) => any} */
const fault = (id, label, tip, run) => one(id, label, tip, run, {}, { when: () => !!Faults(), icon: 'chat' });
C.defs('ui', [
  fault('faults.list', S88L10n.t('ui-feedback-faults-list-label'), S88L10n.t('ui-feedback-faults-list-tip'), () => {
    const items = Faults().list;
    // (under the line it was typed in; from anywhere else, the start of the last one)
    if (!items.length) Host.say(t('fault-none'));
    else if (A.consoleList?.(items.join('\n\n'))) Host.say(t('fault-listed', { count: items.length }));
    else Host.say(items.at(-1).split('\n').slice(0, 2).join('. '));
    return { n: items.length, items };
  }),
  fault('faults.copy', S88L10n.t('ui-feedback-faults-copy-label'), S88L10n.t('ui-feedback-faults-copy-tip'), async () => {
    await Faults().ready();
    const n = Faults().list.length;
    if (!n) { Host.say(t('fault-none')); return { n, text: '' }; }
    const text = Faults().text();
    try { await navigator.clipboard.writeText(text); Host.say(t('fault-copied', { count: n })); } catch { Host.say(text); }
    return { n, text };
  }),
]);
})();
