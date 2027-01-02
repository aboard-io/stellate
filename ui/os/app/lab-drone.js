// STELLATE 88 core: THE DRONE LAB's commands (docs/DRONE.md). The drone is in the song as song.labs.drone, or it is track t's
// instrument (t); what can be done to it is ui/os/core/lab-drone.js, its sound ui/os/core/drone-player.js. A control's name is the
// one it has everywhere: drone.set control="v1.x" value=80. No drawing: the page is ui/drone-lab.js.
(function () {
'use strict';
const W = /** @type {any} */ (window), M = window.S88, A = /** @type {any} */ (window.S88App), O = window.S88Ops, E = window.S88Edits, Doc = window.S88Doc, D = W.S88DroneVoices, T = W.S88DroneTunings, P = W.S88DronePlayer, Store = W.S88LabStore; if (!D || !Store) return;
/** @typedef {() => number} Rnd */
const pick = (/** @type {Rnd} */ r, /** @type {any[]} */ l) => l[Math.floor(r() * l.length)], n = (/** @type {Rnd} */ r, /** @type {number} */ k) => 1 + Math.floor(r() * k), st = (/** @type {number | undefined} */ t = undefined) => Store.state('drone', t);
const there = (/** @type {any} */ a) => a.t == null || !!Store.raw('drone', a.t);
const names = (/** @type {any[]} */ l) => l.map(x => ({ label: x.name, value: x.id })), H = () => W.S88Hosts, SILENT = 'The drone needs a browser to sound';
const has = (/** @type {string} */ key, /** @type {(x: any) => any} */ f) => (/** @type {any} */ _c, /** @type {Rnd} */ r) => { const l = st()[key]; return l.length ? f(pick(r, l)) : null; };
A.labCommands('drone', { track: true, what: 'the drone' }, [
  { id: 'drone.use', act: 'use', args: { value: 'str?' }, label: 'PROGRAM', noIcon: 'a list', tip: 'Start from one of the drones. What is stored as A to D stays', choices: () => names(D.PRESETS), get: () => st().preset, gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ value: pick(r, D.PRESETS).id }) },
  { id: 'drone.tuning', act: 'tuning', args: { value: 'str?' }, label: 'TUNING', noIcon: 'a list', tip: 'The pitches the voices can stand on. Each goes to the nearest', choices: () => names(T.LIST), get: () => st().tuning, gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ value: pick(r, T.LIST).id }) },
  { id: 'drone.example', act: 'example', args: { value: 'str|int?' }, label: 'HEAR IT AS', noIcon: 'a list', tip: 'Put the four voices on one of the tuning\'s examples', choices: (/** @type {any} */ s) => D.tuning(s).tries.map((/** @type {any} */ x) => x.name), get: () => '', gen: () => ({ value: 1 }) },
  { id: 'drone.peg', act: 'peg', args: { v: 'int', hole: 'int', high: 'num?' }, label: 'PEG', noIcon: 'a hole in a wheel', tip: W.S88L10n.t('drone-lab-peg-tip'), gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => { const v = n(r, 4); return { v, hole: n(r, st().voices[v - 1].holes) }; } },

  // ---- joining things
  { id: 'drone.connect', act: 'connect', args: { lfo: 'int', to: 'str', amt: 'num?' }, label: 'CONNECT LFO', noIcon: 'a cord', tip: 'Put an LFO, 1 to 12, on a control, by -100 to 100', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ lfo: n(r, 12), to: pick(r, ['v1.x', 'v2.y', 'v3.level', 'f1.tune', 'bank.4', 'space', 'feed']), amt: Math.round(r() * 200 - 100) }) },
  { id: 'drone.disconnect', act: 'disconnect', args: { lfo: 'int', to: 'str' }, label: 'TAKE LFO OFF', icon: 'trash', tip: 'Take an LFO off a control', gen: has('routes', x => ({ lfo: x.lfo, to: x.to })) },
  { id: 'drone.tie', act: 'tie', args: { from: 'str', to: 'str', amt: 'num?' }, label: 'FEEDBACK LINE', noIcon: 'a cord', tip: 'Feed a voice (v1 to v4) or a module (f1 to f8) into another, or into itself, by 0 to 100', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ from: pick(r, D.NODES), to: pick(r, D.NODES), amt: Math.round(r() * 100) }) },
  { id: 'drone.untie', act: 'untie', args: { from: 'str', to: 'str' }, label: 'TAKE LINE AWAY', icon: 'trash', tip: 'Take a feedback line away', gen: has('ties', x => ({ from: x.from, to: x.to })) },
  { id: 'drone.wire', act: 'wire', args: { from: 'str', to: 'str', amt: 'num?' }, label: 'CORD', noIcon: 'a cord', tip: 'Send a voice (v1), the feedback (fb), an effect (i9), a place (p1) or the bank into another of them, or out', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ from: pick(r, ['bank', 'fb', 'p1']), to: 'out', amt: Math.round(r() * 100) }) },
  { id: 'drone.unwire', act: 'unwire', args: { from: 'str', to: 'str' }, label: 'TAKE CORD AWAY', icon: 'trash', tip: 'Take a cord away. What has none goes the way it does by itself', gen: has('wires', x => ({ from: x.from, to: x.to })) },
  { id: 'drone.out', act: 'out', args: { from: 'str', amt: 'num' }, label: 'STRAIGHT OUT', noIcon: 'a fader', tip: 'How much of a thing goes straight to OUT, beside where it goes already', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ from: pick(r, ['bank', 'fb', 'p2']), amt: Math.round(r() * 100) }) },
  { id: 'drone.insert', act: 'insert', args: { type: 'str', v: 'int?', sound: 'str?' }, label: 'ADD EFFECT', icon: 'plus', tip: 'Put an effect in the way of voice v, or of them all, as it starts or with one of its lab\'s sounds', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => (st().inserts.length > 6 ? null : { type: pick(r, D.EFFECTS()), v: n(r, 4) }) },
  { id: 'drone.dress', act: 'dress', args: { k: 'int', value: 'str' }, label: 'EFFECT SOUND', noIcon: 'a list', tip: 'Give effect k (1 to 16) one of its lab\'s sounds',
    gen: has('inserts', x => { const l = D.sounds(x.type); return l.length ? { k: x.id, value: l[0].name } : null; }) },
  { id: 'drone.remove', act: 'remove', args: { k: 'int' }, label: 'TAKE EFFECT OUT', icon: 'trash', tip: 'Take effect k (i1 to i16) out. What came to it goes on', gen: has('inserts', x => ({ k: x.id })) },
  { id: 'drone.carry', act: 'carry', args: { k: 'int', v: 'int?' }, label: 'MOVE EFFECT', noIcon: 'a move', tip: 'Move effect k to voice v, or to those for all', gen: has('inserts', x => ({ k: x.id, v: 1 })) },

  // ---- from one sound to another
  { id: 'drone.store', act: 'store', args: { value: 'str?' }, label: 'STORE', noIcon: 'a letter', tip: 'Store the sound as it is now as A, B, C or D', choices: () => D.STOPS, get: () => '', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ value: pick(r, D.STOPS) }) },
  { id: 'drone.go', act: 'go', args: { value: 'str?' }, label: 'GO TO', noIcon: 'a letter', tip: 'Set off for a stored sound. It takes the time of travel.time', choices: (/** @type {any} */ s) => D.STOPS.filter((/** @type {string} */ k) => s.stops[k]), get: () => (st().travel || {}).to || '', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => { const s = st(), l = Object.keys(s.stops).filter(k => !s.travel || s.travel.to !== k); return l.length ? { value: pick(r, l) } : null; } },
  { id: 'drone.back', act: 'back', args: {}, label: 'GO BACK', icon: 'undo', tip: 'Go back to where the move began' },
  { id: 'drone.hold', act: 'hold', args: {}, label: 'HOLD', noIcon: 'a word', tip: 'Hold the move where it is, or let it go on', on: () => !!(st().travel && st().travel.hold) },
  { id: 'drone.stay', act: 'stay', args: {}, label: 'STAY HERE', noIcon: 'a word', tip: 'End the move and keep the sound as it is now' },

  // ---- hearing it, and keeping it
  { id: 'drone.play', args: {}, label: 'PLAY DRONE', noIcon: 'a word', tip: 'Hold the note, on an engine of its own. The song plays on', when: () => P.able(), whyNot: SILENT, on: () => !!P.run, writes: [], gen: () => ({}), run: () => P.start() },
  { id: 'drone.stop', args: {}, label: 'STOP DRONE', noIcon: 'a word', tip: 'Let the drone fall silent', when: () => !!(P.run || P.busy), whyNot: 'It is not playing', writes: [], gen: () => ({}), run: () => { P.stop(); return null; } },
  { id: 'drone.keep', args: {}, label: 'KEEP IN SONG', icon: 'down', tip: 'Add the drone to the song as a track, with the lab as its instrument', writes: ['tracks', 'scenes'], when: () => !D.keep(st(), M.song, O, E).error, whyNot: 'The song has no free track.', gen: () => ({}), run: () => D.keep(st(), M.song, O, E).ops },
  { id: 'drone.song', args: {}, label: 'OPEN AS A NEW SONG', noIcon: 'a word', tip: 'A new song of the drone alone. Undo brings this one back', gen: () => null, run: () => Doc.load(D.newSong(st(), E, M.song.bpm), { opening: true, undoable: true, label: 'DRONE SONG' }) },
  { id: 'drone.save', args: { value: 'str', t: 'int?' }, label: 'SAVE THIS SOUND', icon: 'save', tip: 'Keep the sound by name in this browser: the lab\'s, or the one of track t. A track\'s instrument can be it too', writes: ['labs'], gen: () => ({ value: 'MINE' }),
    when: (/** @type {any} */ _c, /** @type {any} */ a) => there(a) && (a.value === undefined || !!String(a.value).trim()), whyNot: (/** @type {any} */ _c, /** @type {any} */ a) => (there(a) ? 'It needs a name' : 'That track does not have the drone as its instrument'),
    // (the lab's own sound is then called that. A track's stays as it is)
    run: (/** @type {any} */ _c, /** @type {any} */ a) => { const name = String(a.value).trim().slice(0, 24), s = Object.assign({}, st(a.t), { preset: 'own:' + name }), no = H().saveState(name, 'drone', s); if (no) { window.S88Host.say(no); return false; } return a.t == null ? Store.opsTo('drone', s) : []; } },
  { id: 'drone.load', outside: 'it waits for what is kept', args: { value: 'str?' }, label: 'YOURS', noIcon: 'a list', tip: 'One of the sounds saved by name', writes: ['labs'], opts: () => mine().map(x => ({ label: x.name, value: x.name })), get: () => st().preset.replace(/^own:/, ''), gen: () => null, when: (/** @type {any} */ _c, /** @type {any} */ a) => a.value === undefined || mine().some(x => x.name === a.value), whyNot: 'Nothing is saved by that name',
    run: async (/** @type {any} */ _c, /** @type {any} */ a) => { const x = mine().find(q => q.name === a.value), d = x && await H().read(x.src); if (!d || !d.data) return []; return Store.ops('drone', 'sound', { value: { ...d.data.state, preset: 'own:' + x.name } }).ops; } },
  { id: 'drone.forget', args: { value: 'str' }, label: 'DELETE', icon: 'trash', tip: 'Delete a sound saved by name', writes: [], gen: () => null, when: (/** @type {any} */ _c, /** @type {any} */ a) => mine().some(x => x.name === a.value), whyNot: 'Nothing is saved by that name', run: (/** @type {any} */ _c, /** @type {any} */ a) => { const no = H().forget(a.value); if (no) window.S88Host.say(no); return null; } },
]);
/** @returns {any[]} */
function mine() { return H().saved().filter((/** @type {any} */ x) => x.id === 'drone'); }
})();
