// STELLATE 88 core: THE SYNTH BOOK's records, by command: open one, hear it, and hold one of its three things away. The book is
// ui/synthbook (docs/SYNTH-BOOK.md); what is open, held and heard is ui/synthbook/desk.js. Nothing here is written to the song.
// Its drawings, which are in the song, are ui/os/app/lab-synthbook.js.
(function () {
'use strict';
const W = /** @type {any} */ (window), C = W.S88C, Host = W.S88Host;
const Desk = W.S88SynthbookDesk; if (!Desk) return;
const NONE = 'No record is open. Put one on first', OF = { defines: 'three things', strange: 'strange states' };
/** @typedef {'defines' | 'strange'} Kind */
const has = (/** @type {Kind} */ kind, /** @type {any} */ a) => !!Desk.record && !!Desk.record[kind][a.value - 1];
const why = (/** @type {Kind} */ kind) => () => (Desk.record ? `It has ${Desk.record[kind].length} ${OF[kind]}, counted from 1` : NONE);
/** the record that a word means: its id, the last part of one, its title, or a sound of the library that it speaks for */
async function meant(/** @type {string} */ word) {
  const { records } = await Desk.index(), w = String(word).trim().toLowerCase();
  const is = (/** @type {(r: any) => boolean} */ fn) => records.find(fn);
  return is(r => r.id === w) || is(r => r.sounds.includes(w) || r.sounds.includes('page:' + w)) || is(r => r.id.endsWith('/' + w)) || is(r => r.title.toLowerCase() === w) || null;
}
/** the page that a word means: "rooms/plate", "plate", its title, or a sound or an effect that it is of */
async function pageOf(/** @type {string} */ word) {
  const w = String(word).trim().toLowerCase(), all = (await Desk.sections()).flatMap((/** @type {any} */ s) => s.pages.map((/** @type {[string, string, string, ...unknown[]]} */ p) => ({ id: s.id + '/' + p[0], name: p[1], sound: p[2], names: Desk.names(p) })));
  const is = (/** @type {(r: any) => boolean} */ fn) => all.find(fn);
  if (!Desk.foldName(w)) return null;
  return is(p => p.id === w) || is(p => p.id.endsWith('/' + w)) || is(p => p.name.toLowerCase() === w) || is(p => p.sound.toLowerCase() === w || p.sound.toLowerCase().replace(/^\w+:/, '') === w)
    || is(p => p.names.some((/** @type {string} */ n) => n.toLowerCase() === w))
    || is(p => p.names.some((/** @type {string} */ n) => Desk.foldName(n) === Desk.foldName(w))) || null;
}
const NOPAGE = 'No page is open. Open one of the book first', dial = (/** @type {any} */ a) => Desk.page && Desk.dials.find((/** @type {any} */ q) => q.name === a.name);
const FEEDS = ['voice', 'drums', 'chord', 'noise', 'track'], KEPT = 's88.sketch.off';
/** whether drawings are clean lines, and that they are so in every frame that draws them */
const plain = { get on() { try { return localStorage.getItem(KEPT) === '1'; } catch { return !!plain.was; } }, was: false,
  set on(/** @type {boolean} */ v) { plain.was = v; try { localStorage.setItem(KEPT, v ? '1' : '0'); } catch { /* kept till reload */ } } };
Desk.sketchOff = () => plain.on;
C.engine.hold('drawings', { get: () => (plain.on), put: (/** @type {any} */ v) => { plain.on = v; }, passing: true });
C.defs('synthbook', [
  { id: 'synthbook.page', outside: 'it waits for a book to come', args: { value: 'str', stay: 'bool?' }, label: 'OPEN A PAGE', icon: 'jump', writes: [],
    tip: 'Open a page of the Synth Book: rooms/plate, its name, or the sound or effect it is of. stay: open it here and turn no page', gen: () => ({ value: 'rooms/plate', stay: true }),
    run: async (/** @type {any} */ _c, /** @type {any} */ a) => {
      const p = await pageOf(a.value); if (!p) { Host.say('The Synth Book has no page of ' + a.value); return false; }
      if (!a.stay && W.S88App.onPage) { await C.exec('go.to', { address: '#lab:synthbook/in@' + p.id }); return null; }
      await Desk.openPage(p.id); return null;
    } },
  { id: 'synthbook.turn', args: { name: 'str', value: 'any' }, label: 'TURN A DIAL', noIcon: 'a slider', writes: [], when: (/** @type {any} */ _c, /** @type {any} */ a) => !!dial(a),
    whyNot: () => (Desk.page ? 'Its dials are ' + Desk.dials.map((/** @type {any} */ q) => q.name).join(', ') : NOPAGE), tip: 'Set a dial of the open page, in its own numbers. The song is not changed', gen: () => ({ name: 'decay', value: 40 }),
    run: (/** @type {any} */ _c, /** @type {any} */ a) => { const q = dial(a); if (q.choices ? !q.choices.includes(a.value) : !(+a.value >= q.lo && +a.value <= q.hi)) { Host.say(q.choices ? 'It can be ' + q.choices.join(', ') : `It goes from ${q.lo} to ${q.hi}`); return false; } Desk.turn(q.name, q.choices ? a.value : +a.value); return null; } },
  { id: 'synthbook.feed', args: { value: 'str' }, label: 'WHAT GOES IN', noIcon: 'a choice', writes: [], on: (/** @type {any} */ _c, /** @type {any} */ a) => Desk.input === a.value, when: (/** @type {any} */ _c, /** @type {any} */ a) => !!Desk.page?.effect && FEEDS.includes(a.value),
    whyNot: () => (!Desk.page ? NOPAGE : Desk.page.effect ? 'It can be ' + FEEDS.join(', ') : 'Only an effect is fed'), tip: 'What goes into the effect of the open page: voice, drums, chord, noise, or track, the chosen one. It plays at once', gen: () => ({ value: 'drums' }),
    run: async (/** @type {any} */ _c, /** @type {any} */ a) => { Desk.feed(a.value); if (!await Desk.play() && Desk.say) Host.say(Desk.say); return null; } },
  { id: 'synthbook.past', args: { value: 'bool?' }, label: 'WITHOUT THE EFFECT', icon: 'power', writes: [], on: () => !!Desk.past, when: () => !!Desk.page?.effect, whyNot: () => (Desk.page ? 'Only an effect has a before and an after' : NOPAGE),
    tip: 'Leave the effect of the open page out, or put it back, to compare', gen: () => ({ value: true }), run: (/** @type {any} */ _c, /** @type {any} */ a) => { Desk.before(a.value ?? !Desk.past); return null; } },
  { id: 'synthbook.key', args: { value: 'int', up: 'bool?' }, label: 'PLAY A NOTE', noIcon: 'a key', writes: [], when: (/** @type {any} */ _c, /** @type {any} */ a) => !!Desk.page && !Desk.page.effect && a.value >= 0 && a.value < 128, whyNot: () => (Desk.page ? 'It is an effect: feed it a sound' : NOPAGE),
    tip: 'Play a note of the open page, until up lets it go', gen: () => ({ value: 60, up: true }), run: async (/** @type {any} */ _c, /** @type {any} */ a) => { if (a.up) Desk.lift(a.value); else await Desk.strike(a.value); return null; } },
  { id: 'synthbook.use', args: { t: 'int?' }, label: 'USE IN THE SONG', icon: 'star', writes: ['tracks', 'micro', 'tables', 'buses', 'labs', 'machine', 'scenes', 'bpm', 'swing'], when: (/** @type {any} */ c, /** @type {any} */ a) => !!Desk.page && !!c.s.tracks[a.t ?? c.t], whyNot: () => (Desk.page ? 'There is no such track' : NOPAGE),
    tip: 'Put the open page on the track as its dials stand: a sound in the place of the one there, an effect after those there', gen: () => ({ t: 0 }),
    run: async (/** @type {any} */ c, /** @type {any} */ a) => {
      const t = a.t ?? c.t, name = Desk.page.title;
      try {
        const song = W.S88.song, ops = await W.S88SynthbookPlay.opsOf(Desk.page, Desk.turned, song, t);
        if (!ops.length || song.tracks[t] !== W.S88.song.tracks[t] || song.micro !== W.S88.song.micro) return false;
        return W.S88App.sayOnEdit(ops, W.S88L10n.t('synthbook-is-on-track', { name, track: t + 1 }));
      } catch (e) { Host.say(String(/** @type {any} */ (e).message || e)); return false; } } },
  { id: 'synthbook.sketch', args: { value: 'bool?' }, label: 'HAND-SKETCHED', icon: 'pencil', writes: [], toggles: true, on: () => !plain.on, tip: 'Draw the Synth Book by hand, or in clean lines and plain type. It is remembered',
    gen: () => ({ value: true }), run: (/** @type {any} */ _c, /** @type {any} */ a) => { plain.on = !(a.value ?? plain.on); Desk.told('sketch'); return null; } },
  { id: 'synthbook.record', outside: 'it waits for a book to come', args: { value: 'str', stay: 'bool?' }, label: 'OPEN A RECORD', icon: 'jump', writes: [],
    tip: 'Open the Synth Book at the record of a sound: its name, or a sound of the library. stay: open it here and turn no page',
    gen: () => ({ value: 'clarinet', stay: true }),
    run: async (/** @type {any} */ _c, /** @type {any} */ a) => {
      const r = await meant(a.value);
      if (!r) { Host.say('The Synth Book has no record of ' + a.value); return false; }
      await Desk.open(r.id);
      if (!a.stay && W.S88App.onPage) await C.exec('go.to', { address: '#lab:synthbook/in' });
      return null;
    } },
  { id: 'synthbook.hear', args: { id: 'str?' }, label: 'HEAR IT', icon: 'play', writes: [], on: () => Desk.on,
    when: (/** @type {any} */ _c, /** @type {any} */ a) => (a.id == null ? !!(Desk.record || Desk.page) : /^op:./.test(a.id)),
    whyNot: (/** @type {any} */ _c, /** @type {any} */ a) => (a.id == null ? NONE : 'Give it an operator, as op:SAW. library.hear has the sounds of the library'),
    tip: 'Play the open page or record, round and round, beside the song. id: one note of an operator that the book speaks of, as op:SAW', gen: () => ({}),
    run: async (/** @type {any} */ _c, /** @type {any} */ a) => { if (!await (a.id == null ? Desk.play() : Desk.preview(a.id)) && Desk.say) Host.say(Desk.say); return null; } },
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
