// STELLATE 88 core: THE SYNTH BOOK's records, by command: open one, hear it, and hold one of its three things away. The book is
// ui/synthbook (docs/SYNTH-BOOK.md); what is open, held and heard is ui/synthbook/desk.js. Nothing here is written to the song.
// Its drawings, which are in the song, are ui/os/app/lab-synthbook.js.
(function () {
'use strict';
const W = /** @type {any} */ (window), C = W.S88C, Host = W.S88Host;
const Desk = W.S88SynthbookDesk; if (!Desk) return;
const NONE = 'No record is open: synthbook.record opens one', OF = { defines: 'three things', strange: 'strange states' };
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
  { id: 'synthbook.record', args: { value: 'str', stay: 'bool?' }, label: 'OPEN A RECORD', icon: 'jump', writes: [],
    tip: 'Open the Synth Book at the record of a sound: its name, or a sound of the library. stay: open it here and turn no page',
    gen: () => ({ value: 'clarinet', stay: true }),
    run: async (/** @type {any} */ _c, /** @type {any} */ a) => {
      const r = await meant(a.value);
      if (!r) { Host.say('The Synth Book has no record of ' + a.value); return false; }
      await Desk.open(r.id);
      if (!a.stay && W.S88Surface) await C.exec('go.to', { address: '#lab:synthbook/in' });
      return null;
    } },
  { id: 'synthbook.hear', args: {}, label: 'HEAR IT', icon: 'play', writes: [], on: () => Desk.on, when: () => !!Desk.record, whyNot: NONE,
    tip: 'Play the riff of the open record, round and round, beside the song', gen: () => ({}),
    run: async () => { if (!await Desk.play() && Desk.say) Host.say(Desk.say); return null; } },
  { id: 'synthbook.hush', args: {}, label: 'STOP HEARING IT', icon: 'stop', writes: [], when: () => Desk.on, whyNot: 'It is not playing',
    tip: 'Stop the riff of the open record', gen: () => ({}), run: () => { Desk.stop(); return null; } },
  { id: 'synthbook.hold', args: { value: 'int' }, label: 'HOLD A PIN', noIcon: 'a pin', writes: [],
    on: (/** @type {any} */ _c, /** @type {any} */ a) => !!Desk.held && Desk.held.kind === 'defines' && Desk.held.i === a.value - 1,
    when: (/** @type {any} */ _c, /** @type {any} */ a) => has('defines', a), whyNot: why('defines'),
    tip: 'Take away one of the three things that define the open record, 1 to 3, while its riff goes on', gen: () => ({ value: 1 }),
    run: (/** @type {any} */ _c, /** @type {any} */ a) => { Desk.hold('defines', a.value - 1); return null; } },
  { id: 'synthbook.strange', args: { value: 'int' }, label: 'STRANGE STATE', noIcon: 'a number', writes: [],
    on: (/** @type {any} */ _c, /** @type {any} */ a) => !!Desk.held && Desk.held.kind === 'strange' && Desk.held.i === a.value - 1,
    when: (/** @type {any} */ _c, /** @type {any} */ a) => has('strange', a), whyNot: why('strange'),
    tip: 'Put the open record into one of its strange states, counted from 1, and play it', gen: () => ({ value: 1 }),
    run: async (/** @type {any} */ _c, /** @type {any} */ a) => { Desk.hold('strange', a.value - 1); if (!await Desk.play() && Desk.say) Host.say(Desk.say); return null; } },
  { id: 'synthbook.whole', args: {}, label: 'LET THE PIN GO', noIcon: 'a pin', writes: [], when: () => !!Desk.held, whyNot: 'Nothing is held',
    tip: 'Let go of the pin or the strange state: the sound is whole again', gen: () => ({}), run: () => { Desk.letGo(); return null; } }
]);
})();
