// STELLATE 88 core: THE DRONE LAB's commands (docs/DRONE.md). The drone is in the song as song.labs.drone, or it is track t's
// instrument (t); what can be done to it is ui/os/core/lab-drone.js, its sound ui/os/core/drone-player.js. A control's name is the
// one it has everywhere: drone.set control="v1.x" value=80. No drawing: the page is ui/drone-lab.js.
(function () {
'use strict';
const W = /** @type {any} */ (window), M = window.S88, A = /** @type {any} */ (window.S88App), O = window.S88Ops, E = window.S88Edits, Doc = window.S88Doc, D = W.S88DroneVoices, T = W.S88DroneTunings, P = W.S88DronePlayer, Store = W.S88LabStore; if (!D || !Store) return;
/** @typedef {() => number} Rnd */
const pick = (/** @type {Rnd} */ r, /** @type {any[]} */ l) => l[Math.floor(r() * l.length)], n = (/** @type {Rnd} */ r, /** @type {number} */ k) => 1 + Math.floor(r() * k), st = (/** @type {number | undefined} */ t = undefined) => Store.state('drone', t);
const names = (/** @type {any[]} */ l) => l.map(x => ({ label: x.name, value: x.id })), H = () => W.S88Hosts, SILENT = S88L10n.t('ui-lab-drone-the-drone-needs-a-browser-to-reason');
const has = (/** @type {string} */ key, /** @type {(x: any) => any} */ f) => (/** @type {any} */ _c, /** @type {Rnd} */ r) => { const l = st()[key]; return l.length ? f(pick(r, l)) : null; };
A.labCommands('drone', { track: true, what: 'the drone' }, [
  { id: 'drone.use', act: 'use', args: { value: 'str?' }, copyKeys: 'lt', noIcon: 'a list', choices: () => names(D.PRESETS), get: () => st().preset, gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ value: pick(r, D.PRESETS).id }) },
  { id: 'drone.tuning', act: 'tuning', args: { value: 'str?' }, copyKeys: 'lt', noIcon: 'a list', choices: () => names(T.LIST), get: () => st().tuning, gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ value: pick(r, T.LIST).id }) },
  { id: 'drone.example', act: 'example', args: { value: 'str|int?' }, copyKeys: 'lt', noIcon: 'a list', choices: (/** @type {any} */ s) => D.tuning(s).tries.map((/** @type {any} */ x) => x.name), get: () => '', gen: () => ({ value: 1 }) },
  { id: 'drone.peg', act: 'peg', args: { v: 'int', hole: 'int', high: 'num?' }, label: S88L10n.t('ui-lab-drone-peg-label'), noIcon: 'a hole in a wheel', tip: W.S88L10n.t('drone-lab-peg-tip'), gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => { const v = n(r, 4); return { v, hole: n(r, st().voices[v - 1].holes) }; } },

  // ---- joining things
  { id: 'drone.connect', act: 'connect', args: { lfo: 'int', to: 'str', amt: 'num?' }, label: S88L10n.t('ui-lab-drone-connect-lfo-label'), noIcon: 'a cord', tip: S88L10n.t('ui-lab-drone-put-an-lfo-1-to-12-tip'), gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ lfo: n(r, 12), to: pick(r, ['v1.x', 'v2.y', 'v3.level', 'f1.tune', 'bank.4', 'space', 'feed']), amt: Math.round(r() * 200 - 100) }) },
  { id: 'drone.disconnect', act: 'disconnect', args: { lfo: 'int', to: 'str' }, label: S88L10n.t('ui-lab-drone-take-lfo-off-label'), icon: 'trash', tip: S88L10n.t('ui-lab-drone-take-an-lfo-off-a-control-tip'), gen: has('routes', x => ({ lfo: x.lfo, to: x.to })) },
  { id: 'drone.tie', act: 'tie', args: { from: 'str', to: 'str', amt: 'num?' }, label: S88L10n.t('ui-lab-drone-feedback-line-label'), noIcon: 'a cord', tip: S88L10n.t('ui-lab-drone-feed-a-voice-v1-to-v4-tip'), gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ from: pick(r, D.NODES), to: pick(r, D.NODES), amt: Math.round(r() * 100) }) },
  { id: 'drone.untie', act: 'untie', args: { from: 'str', to: 'str' }, label: S88L10n.t('ui-lab-drone-take-line-away-label'), icon: 'trash', tip: S88L10n.t('ui-lab-drone-take-a-feedback-line-away-tip'), gen: has('ties', x => ({ from: x.from, to: x.to })) },
  { id: 'drone.wire', act: 'wire', args: { from: 'str', to: 'str', amt: 'num?' }, label: S88L10n.t('ui-lab-drone-cord-label'), noIcon: 'a cord', tip: S88L10n.t('ui-lab-drone-send-a-voice-v1-the-feedback-tip'), gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ from: pick(r, ['bank', 'fb', 'p1']), to: 'out', amt: Math.round(r() * 100) }) },
  { id: 'drone.unwire', act: 'unwire', args: { from: 'str', to: 'str' }, label: S88L10n.t('ui-lab-drone-take-cord-away-label'), icon: 'trash', tip: S88L10n.t('ui-lab-drone-take-a-cord-away-what-has-tip'), gen: has('wires', x => ({ from: x.from, to: x.to })) },
  { id: 'drone.out', act: 'out', args: { from: 'str', amt: 'num' }, label: S88L10n.t('ui-lab-drone-straight-out-label'), noIcon: 'a fader', tip: S88L10n.t('ui-lab-drone-how-much-of-a-thing-goes-tip'), gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ from: pick(r, ['bank', 'fb', 'p2']), amt: Math.round(r() * 100) }) },
  { id: 'drone.insert', act: 'insert', args: { type: 'str', v: 'int?' }, label: S88L10n.t('ui-lab-drone-add-effect-label'), icon: 'plus', tip: S88L10n.t('ui-lab-drone-put-an-effect-in-the-way-tip'), gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => (st().inserts.length > 6 ? null : { type: pick(r, D.EFFECTS()), v: n(r, 4) }) },
  { id: 'drone.remove', act: 'remove', args: { k: 'int' }, label: S88L10n.t('ui-lab-drone-take-effect-out-label'), icon: 'trash', tip: S88L10n.t('ui-lab-drone-take-effect-k-i1-to-i16-tip'), gen: has('inserts', x => ({ k: x.id })) },
  { id: 'drone.carry', act: 'carry', args: { k: 'int', v: 'int?' }, label: S88L10n.t('ui-lab-drone-move-effect-label'), noIcon: 'a move', tip: S88L10n.t('ui-lab-drone-move-effect-k-to-voice-v-tip'), gen: has('inserts', x => ({ k: x.id, v: 1 })) },

  // ---- from one sound to another
  { id: 'drone.store', act: 'store', args: { value: 'str?' }, copyKeys: 'lt', noIcon: 'a letter', choices: () => D.STOPS, get: () => '', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ value: pick(r, D.STOPS) }) },
  { id: 'drone.go', act: 'go', args: { value: 'str?' }, copyKeys: 'lt', noIcon: 'a letter', choices: (/** @type {any} */ s) => D.STOPS.filter((/** @type {string} */ k) => s.stops[k]), get: () => (st().travel || {}).to || '', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => { const s = st(), l = Object.keys(s.stops).filter(k => !s.travel || s.travel.to !== k); return l.length ? { value: pick(r, l) } : null; } },
  { id: 'drone.back', act: 'back', args: {}, label: S88L10n.t('ui-lab-drone-go-back-label'), icon: 'undo', tip: S88L10n.t('ui-lab-drone-go-back-to-where-the-move-tip') },
  { id: 'drone.hold', act: 'hold', args: {}, label: S88L10n.t('ui-lab-drone-hold-label'), noIcon: 'a word', tip: S88L10n.t('ui-lab-drone-hold-the-move-where-it-is-tip'), on: () => !!(st().travel && st().travel.hold) },
  { id: 'drone.stay', act: 'stay', args: {}, label: S88L10n.t('ui-lab-drone-stay-here-label'), noIcon: 'a word', tip: S88L10n.t('ui-lab-drone-end-the-move-and-keep-the-tip') },

  // ---- hearing it, and keeping it
  { id: 'drone.play', args: {}, copyKeys: 'lt', noIcon: 'a word', when: () => P.able(), whyNot: SILENT, on: () => !!P.run, writes: [], gen: () => ({}), run: () => P.start() },
  { id: 'drone.stop', args: {}, copyKeys: 'ltw', noIcon: 'a word', when: () => !!(P.run || P.busy), writes: [], gen: () => ({}), run: () => { P.stop(); return null; } },
  { id: 'drone.keep', args: {}, copyKeys: 'ltw', icon: 'down', writes: ['tracks', 'scenes'], when: () => !D.keep(st(), M.song, O, E).error, gen: () => ({}), run: () => D.keep(st(), M.song, O, E).ops },
  { id: 'drone.song', args: {}, copyKeys: 'lt', noIcon: 'a word', gen: () => null, run: () => Doc.load(D.newSong(st(), E, M.song.bpm), { undoable: true, label: S88L10n.t('ui-lab-drone-drone-song-label') }) },
  { id: 'drone.save', args: { value: 'str' }, copyKeys: 'ltw', icon: 'save', writes: ['labs'], gen: () => ({ value: 'MINE' }),
    when: (/** @type {any} */ _c, /** @type {any} */ a) => a.value === undefined || !!String(a.value).trim(), run: (/** @type {any} */ _c, /** @type {any} */ a) => { const name = String(a.value).trim().slice(0, 24), s = Object.assign({}, st(), { preset: 'own:' + name }), no = H().saveState(name, 'drone', s); if (no) { window.S88Host.say(no); return null; } return Store.opsTo('drone', s); } },
  { id: 'drone.load', args: { value: 'str?' }, copyKeys: 'ltw', noIcon: 'a list', writes: ['labs'], opts: () => mine().map(x => ({ label: x.name, value: x.name })), get: () => st().preset.replace(/^own:/, ''), gen: () => null, when: (/** @type {any} */ _c, /** @type {any} */ a) => a.value === undefined || mine().some(x => x.name === a.value),
    run: async (/** @type {any} */ _c, /** @type {any} */ a) => { const x = mine().find(q => q.name === a.value), d = x && await H().read(x.src); if (!d || !d.data) return []; return Store.ops('drone', 'sound', { value: { ...d.data.state, preset: 'own:' + x.name } }).ops; } },
  { id: 'drone.forget', args: { value: 'str' }, copyKeys: 'ltw', icon: 'trash', writes: [], gen: () => null, when: (/** @type {any} */ _c, /** @type {any} */ a) => mine().some(x => x.name === a.value), run: (/** @type {any} */ _c, /** @type {any} */ a) => { const no = H().forget(a.value); if (no) window.S88Host.say(no); return null; } },
]);
/** @returns {any[]} */
function mine() { return H().saved().filter((/** @type {any} */ x) => x.id === 'drone'); }
})();
