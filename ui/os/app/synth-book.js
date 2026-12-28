// STELLATE 88 core: THE SYNTH BOOK's records, by command: open one, hear it, and hold one of its three things away. The book is
// ui/synthbook (docs/SYNTH-BOOK.md); what is open, held and heard is ui/synthbook/desk.js. Nothing here is written to the song.
// Its drawings, which are in the song, are ui/os/app/lab-synthbook.js.
(function () {
'use strict';
const W = /** @type {any} */ (window), C = W.S88C, Host = W.S88Host;
const Desk = W.S88SynthbookDesk; if (!Desk) return;
const NONE = S88L10n.t('ui-synth-book-no-record-is-open-synthbook-record-reason'), OF = { defines: 'three things', strange: 'strange states' };
/** @typedef {'defines' | 'strange'} Kind */
const has = (/** @type {Kind} */ kind, /** @type {any} */ a) => !!Desk.record && !!Desk.record[kind][a.value - 1];
const why = (/** @type {Kind} */ kind) => () => (Desk.record ? `It has ${Desk.record[kind].length} ${OF[kind]}, counted from 1` : NONE);
/** the record that a word means: its id, the last part of one, its title, or a sound of the library that it speaks for */
async function meant(/** @type {string} */ word) {
  const { records } = await Desk.index(), w = String(word).trim().toLowerCase();
  const is = (/** @type {(r: any) => boolean} */ fn) => records.find(fn);
  return is(r => r.id === w) || is(r => r.sounds.includes(w)) || is(r => r.id.endsWith('/' + w)) || is(r => r.title.toLowerCase() === w) || null;
}
C.defs('synthbook', [
  { id: 'synthbook.record', args: { value: 'str', stay: 'bool?' }, copyKeys: 'lt', icon: 'jump', writes: [],

    gen: () => ({ value: 'clarinet', stay: true }),
    run: async (/** @type {any} */ _c, /** @type {any} */ a) => {
      const r = await meant(a.value);
      if (!r) { Host.say(S88L10n.t('ui-synth-book-the-synth-book-has-no-record-notice', { value: String(a.value) })); return false; }
      await Desk.open(r.id);
      if (!a.stay && W.S88Surface) await C.exec('go.to', { address: '#lab:synthbook/in' });
      return null;
    } },
  { id: 'synthbook.hear', args: {}, copyKeys: 'lt', icon: 'play', writes: [], on: () => Desk.on, when: () => !!Desk.record, whyNot: NONE,
    gen: () => ({}),
    run: async () => { if (!await Desk.play() && Desk.say) Host.say(Desk.say); return null; } },
  { id: 'synthbook.hush', args: {}, copyKeys: 'lwt', icon: 'stop', writes: [], when: () => Desk.on,
    gen: () => ({}), run: () => { Desk.stop(); return null; } },
  { id: 'synthbook.hold', args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a pin', writes: [],
    on: (/** @type {any} */ _c, /** @type {any} */ a) => !!Desk.held && Desk.held.kind === 'defines' && Desk.held.i === a.value - 1,
    when: (/** @type {any} */ _c, /** @type {any} */ a) => has('defines', a), whyNot: why('defines'),
    gen: () => ({ value: 1 }),
    run: (/** @type {any} */ _c, /** @type {any} */ a) => { Desk.hold('defines', a.value - 1); return null; } },
  { id: 'synthbook.strange', args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a number', writes: [],
    on: (/** @type {any} */ _c, /** @type {any} */ a) => !!Desk.held && Desk.held.kind === 'strange' && Desk.held.i === a.value - 1,
    when: (/** @type {any} */ _c, /** @type {any} */ a) => has('strange', a), whyNot: why('strange'),
    gen: () => ({ value: 1 }),
    run: async (/** @type {any} */ _c, /** @type {any} */ a) => { Desk.hold('strange', a.value - 1); if (!await Desk.play() && Desk.say) Host.say(Desk.say); return null; } },
  { id: 'synthbook.whole', args: {}, copyKeys: 'lwt', noIcon: 'a pin', writes: [], when: () => !!Desk.held,
    gen: () => ({}), run: () => { Desk.letGo(); return null; } }
]);
})();
