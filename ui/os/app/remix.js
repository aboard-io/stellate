// STELLATE 88 core: scene and pattern launches, track EQ and Remix transitions.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const U = window.S88State.U;
const C = window.S88C;
const O = window.S88Ops;
const E = window.S88Edits;
const Doc = window.S88Doc;
const clamp = Host.clamp;
const A = window.S88App;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const EQ_DEF = A.EQ_DEF = M.EQ_DEFAULTS();
const SLICES = ['SHRINK', '1/4', '1/8', '1/16', '1/32'];
const LENS = ['1/4', '1/2', '1', '2', '4', '8'];
const RX = () => U.remix;
const okTrack = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !!c.s.tracks[a.t];
const eqOf = (/** @type {number} */ t) => Object.assign({}, EQ_DEF, (M.song.tracks[t] || {}).eq || {});
C.def({ id: 'track.eqOn', whyNot: c => 'The song has tracks 1 to ' + c.s.tracks.length, place: 'tracks.$t.eq.on', toggles: true, args: { t: 'int' }, label: 'EQ ON', short: 'EQ', icon: 'eqBands', when: (c, a) => okTrack(c, a), on: (c, a) => okTrack(c, a) && eqOf(a.t).on !== 0,
  tip: (c, a) => (c.s.tracks[a.t] || c.tr).name + "'s EQ on or off", gen: (c, r) => ({ t: rnd(r, c.s.tracks.length) }),
  run: (c, a) => { const eq = c.s.tracks[a.t].eq; return eq ? [O.set(['tracks', a.t, 'eq', 'on'], eq.on === 0 ? 1 : 0)] : [O.set(['tracks', a.t, 'eq'], Object.assign({}, EQ_DEF, { on: 0 }))]; } });
/** a scene going round, from the next bar, or at once when stopped. Straight to the engine (light): no step of undo @param {number} i */
const round = i => {
  const on = A.playing(), inHand = E.sceneNow(M.song, i).filter(o => !on || o.path[0] === 'curScene');
  // (M.launchScene writes these into the song itself, and what is written there is taken for a change somebody made)
  if (inHand.length) Doc.dispatch(inHand, { label: 'SCENE', history: false, played: true });
  if (M.start) M.start();
  M.launchScene(i);
  if (!on) M.play();
  if (M.transport) M.transport.mode = 'PATTERN';
  A.followEngine();
};
/** why a move cannot be held, or '' @param {CommandCtx} c @param {CommandArgs} a */
const moveNo = (c, a) => a.on === false ? '' : !M.REMIX_MODES.includes(a.move) ? 'Choose a move: ' + M.REMIX_MODES.slice(0, 8).join(', ') + ' and ' + (M.REMIX_MODES.length - 8) + ' more' : a.t != null && !c.s.tracks[a.t] ? 'There is no such track' : A.playing() ? '' : 'Play the song, then hold a move';
C.defs('arrange', [
  { id: 'pattern.queue', whyNot: (c, a) => c.s.tracks[a.t] ? 'This track has patterns 1 to ' + c.s.tracks[a.t].patterns.length : 'The song has tracks 1 to ' + c.s.tracks.length, args: { t: 'int', value: 'int', light: 'bool?' }, label: 'PLAY A PATTERN', noIcon: 'a choice', when: (c, a) => okTrack(c, a) && !!c.s.tracks[a.t].patterns[a.value], tip: (c, a) => (c.s.tracks[a.t] || c.tr).name + ' pattern, changes at the next bar',
    gen: (c, r) => { const t = rnd(r, c.s.tracks.length); return { t, value: rnd(r, c.s.tracks[t].patterns.length) }; }, run: (c, a) => { if (a.light) { M.flush(); M.queuePattern(a.t, a.value); return; } A.transport({ type: 'LAUNCH_PATTERN', t: a.t, p: a.value }); } },
  { id: 'remix.move', outside: 'it bends the sound that plays', args: { move: 'str?', on: 'bool?', t: 'int?' }, label: 'HOLD A MOVE', noIcon: 'a pad that is held', writes: [], words: ['stutter', 'scratch', 'brake', 'echo out', 'perform'],
    tip: 'A move over the song while it plays, for as long as it is held: on the whole song, or on one track. With on off it is let go',
    when: (c, a) => !moveNo(c, a), whyNot: moveNo, needs: () => A.playing() ? null : ['transport.play'], noGen: 'It needs a song that plays',
    examples: [{ say: 'hold a stutter over everything', args: { move: 'STUTTER', on: true } }, { say: 'let it go', args: { on: false } }],
    run: (_c, a) => { if (a.on === false) { M.remixStop(); return; } M.flush?.(); M.remix(a.move, { hold: 1, target: a.t ?? -1 }); } },
  { id: 'remix.length', args: { value: 'int' }, label: 'TRANSITION LENGTH', short: 'LEN', noIcon: 'a choice', tip: 'How many of the scene\'s last bars a pad plays over', get: () => RX().len, gen: (c, r) => ({ value: rnd(r, LENS.length) }), run: (c, a) => { RX().len = clamp(a.value | 0, 0, LENS.length - 1); } },
  { id: 'remix.hold', args: { v: 'int' }, label: 'HOLD OR LATCH', noIcon: 'its label', short: (c, a) => a.v ? 'HOLD' : 'LATCH', on: (c, a) => !!RX().hold === !!a.v, tip: (c, a) => a.v ? 'A pad runs while held, at once' : 'A pad runs its length up to the scene\'s end', gen: (c, r) => ({ v: rnd(r, 2) }), run: (c, a) => { const v = a.v ? 1 : 0; if (v === (RX().hold ? 1 : 0)) return C.SAME; RX().hold = v; } },
  { id: 'remix.target', args: { value: 'int' }, label: 'TRANSITION ON', short: 'ON', noIcon: 'a choice', tip: 'The transition on the master or one track', get: () => RX().target + 1, gen: (c, r) => ({ value: rnd(r, c.s.tracks.length + 1) }), run: (c, a) => { RX().target = clamp((a.value | 0) - 1, -1, M.song.tracks.length - 1); } },
  { id: 'remix.mix', args: { value: 'int' }, label: 'TRANSITION MIX', short: 'MIX', noIcon: 'a slider', tip: 'Transition wet level', get: () => RX().mix, gen: (c, r) => ({ value: rnd(r, 101) }), run: (c, a) => { RX().mix = clamp(a.value, 0, 100); } },
  { id: 'remix.seed', args: { value: 'int' }, label: 'TRANSITION SEED', short: 'SEED', noIcon: 'a number', tip: 'Seed for SHUFFLE, SCRATCH, AUTO, CHOPPER and SPLICER', get: () => RX().seed, gen: (c, r) => ({ value: 1 + rnd(r, 999) }), run: (c, a) => { RX().seed = clamp(a.value | 0, 1, 999); } },
  { id: 'remix.slice', args: { value: 'int' }, label: 'TRANSITION SLICE', short: 'SLICE', noIcon: 'a choice', tip: 'How big a slice is, for STUTTER, SHUFFLE, CHOPPER and SPLICER', get: () => RX().slice, gen: (c, r) => ({ value: rnd(r, SLICES.length) }), run: (c, a) => { RX().slice = clamp(a.value | 0, 0, SLICES.length - 1); } },
  { id: 'remix.amount', args: { value: 'int' }, label: 'CHOP AMOUNT', short: 'CHOP', noIcon: 'a slider', tip: 'How hard CHOPPER cuts, from a few cuts to shredded', get: () => RX().amount, gen: (c, r) => ({ value: rnd(r, 101) }), run: (c, a) => { RX().amount = clamp(a.value | 0, 0, 100); } },
  { id: 'remix.edit', args: { value: 'int' }, label: 'SPLICE EDIT', short: 'EDIT', noIcon: 'a choice', tip: 'How SPLICER rearranges the bar (RANDOM uses the seed)', get: () => RX().edit, gen: (c, r) => ({ value: rnd(r, M.REMIX_EDITS.length) }), run: (c, a) => { RX().edit = clamp(a.value | 0, 0, M.REMIX_EDITS.length - 1); } },
  { id: 'remix.dice', args: {}, label: 'NEW SEED', icon: 'dice', tip: 'Roll the dice for another remix of the same song', gen: () => ({}), run: () => { RX().seed = 1 + Math.floor(C.dice() * 999); } },
  { id: 'scene.launch', whyNot: c => 'The song has parts 1 to ' + c.s.scenes.length, args: { i: 'int', light: 'bool?', loop: 'bool?' }, label: 'LAUNCH A SCENE', icon: 'scene', when: (c, a) => !!c.s.scenes[a.i], tip: (c, a) => { const sc = c.s.scenes[a.i]; return sc ? 'Launch scene ' + sc.name + (a.loop ? ', round and round' : '') : ''; },
    gen: (c, r) => c.s.scenes.length ? { i: rnd(r, c.s.scenes.length) } : null, run: (c, a) => { if (a.light) return round(a.i); A.transport({ type: 'LAUNCH_SCENE', i: a.i, ...(a.loop && { k: -1 }) }); Host.say('Scene ' + c.s.scenes[a.i].name); } },
  { id: 'scene.now', args: { i: 'int' }, label: 'A SCENE IN HAND', icon: 'scene', when: (c, a) => !!c.s.scenes[a.i], whyNot: 'No such scene', tip: 'Put the patterns of a scene on the tracks without playing it', gen: (c, r) => ({ i: rnd(r, c.s.scenes.length) }), run: (c, a) => E.sceneNow(c.s, a.i) },
  { id: 'scene.rename', whyNot: c => 'The song has parts 1 to ' + c.s.scenes.length, place: 'scenes.$i.name', args: { i: 'int' }, label: 'RENAME A SCENE', icon: 'rename', when: (c, a) => !!c.s.scenes[a.i], tip: 'Rename this scene', prompt: { title: 'RENAME SCENE', text: "The scene's name:", value: (c, a) => /** @type {string} */ (c.s.scenes[a.i].name), max: 24 },
    gen: (c, r) => c.s.scenes.length ? { i: rnd(r, c.s.scenes.length), value: 'S' + rnd(r, 99) } : null, run: (c, a) => [O.set(['scenes', a.i, 'name'], String(a.value).trim().slice(0, 24))] },
  { id: 'scene.remove', args: { i: 'int' }, whyNot: 'A song keeps at least one scene', label: 'DELETE A SCENE', icon: 'trash', when: (c, a) => !!c.s.scenes[a.i] && c.s.scenes.length > 1, tip: 'Delete this scene', gen: (c, r) => c.s.scenes.length ? { i: rnd(r, c.s.scenes.length) } : null, run: (c, a) => E.deleteScene(c.s, a.i) },
]);
})();
