// STELLATE 88 core: PERFORM, the moves and the TRANSITION (REMIX in the code; docs/STELLATE88.md 15 and 26) (spec 48): the logic and commands, no drawing.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const D = window.S88D;
const U = window.S88State.U;
const C = window.S88C;
const O = window.S88Ops;
const E = window.S88Edits;
const clamp = Host.clamp;
const A = window.S88App;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
// the controls: k (the perform id, M.paramIndex's key), the lane they write (M.LANES' id), a short name for a narrow
// bar; mid: zero (or flat) in the middle. EQ (14.1): track.eq's fields, 0..127, 64 flat; a host parameter if the engine
// has one (M.paramIndex), else the song is written (the engine reads it with the song)
/** @type {PerfDef[]} */
const PERF = [
  { k: 'LEVEL', name: 'LEVEL', short: 'LEV', lane: 'LEVEL', tip: 'level', min: 0, max: 100, def: 80 },
  { k: 'PAN', name: 'PAN', short: 'PAN', lane: 'PAN', tip: 'pan, left to right', min: -100, max: 100, def: 0, mid: 1 },
  { k: 'CUTOFF', name: 'CUTOFF', short: 'CUT', lane: 'CUTOFF', tip: 'filter cutoff', min: 0, max: 127, def: 110 },
  { k: 'RES', name: 'RESO', short: 'RES', lane: 'RESONANCE', tip: 'filter resonance', min: 0, max: 100, def: 10 },
  { k: 'DRIVE', name: 'DRIVE', short: 'DRV', lane: 'DRIVE', tip: 'drive', min: 0, max: 100, def: 0 },
  { k: 'ENV', name: 'ENV', short: 'ENV', lane: 'ENV', tip: 'filter envelope amount', min: -100, max: 100, def: 0, mid: 1 },
  { k: 'DECAY', name: 'DECAY', short: 'DCY', lane: 'DECAY', tip: 'decay, shorter or longer notes', min: 0, max: 100, def: 50 },
  { k: 'AGE', name: 'AGE', short: 'AGE', lane: 'AGE', tip: 'age, drift and wobble', min: 0, max: 100, def: 0 },
  { k: 'SENDA', name: 'SEND A', short: 'A', lane: 'SEND A', tip: 'send to effect A', min: 0, max: 100, def: 0 },
  { k: 'SENDB', name: 'SEND B', short: 'B', lane: 'SEND B', tip: 'send to effect B', min: 0, max: 100, def: 0 },
  { k: 'SENDC', name: 'SEND C', short: 'C', lane: 'SEND C', tip: 'send to effect C', min: 0, max: 100, def: 0 },
  { k: 'EQLO', name: 'EQ LOW', short: 'LO', lane: 'EQ LOW', eq: 'low', tip: 'EQ low shelf, 64 is flat', mid: 1 },
  { k: 'EQMID', name: 'EQ MID', short: 'MID', lane: 'EQ MID', eq: 'mid', tip: 'EQ mid, 64 is flat', mid: 1 },
  { k: 'EQMIDF', name: 'MID FREQ', short: 'MF', lane: 'EQ MID FREQ', eq: 'midF', tip: 'EQ mid frequency, 200 Hz to 8 kHz' },
  { k: 'EQHI', name: 'EQ HIGH', short: 'HI', lane: 'EQ HIGH', eq: 'high', tip: 'EQ high shelf, 64 is flat', mid: 1 },
];
// track.eq's defaults (14.1), each 0..127: gains 64 (0 dB); lowF 100 Hz of 20..500, midF 1 kHz of 200..8k, midQ 1 of
// 0.3..6, highF 8 kHz of 1.5k..16k, on log scales
const logPos = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.round(Math.log(v / a) / Math.log(b / a) * 127);
const EQ_DEF = M.EQ_DEFAULTS ? M.EQ_DEFAULTS() : { on: 1, low: 64, lowF: logPos(100, 20, 500), mid: 64, midF: logPos(1000, 200, 8000), midQ: logPos(1, 0.3, 6), high: 64, highF: logPos(8000, 1500, 16000) };
 // (model.js's: the scales are there, M.eqLowHz ...)
A.EQ_DEF = EQ_DEF;
PERF.forEach(P => { if (P.eq) Object.assign(P, { min: 0, max: 127, def: EQ_DEF[P.eq] }); });
A.PERF = PERF;
const SLICES = ['SHRINK', '1/4', '1/8', '1/16', '1/32'];
const LENS = ['1/4', '1/2', '1', '2', '4', '8'];
const RX = () => U.perform.remix;
 // a track's column: the width it has with sixteen tracks, always
const paramIndex = (/** @type {number} */ t, /** @type {string} */ k) => M.paramIndex(t, k);
const smoothNow = () => (M.song.perform && M.song.perform.smooth) || 'STEP';
// where a host parameter is in the song
const pathOf = (/** @type {number} */ i) => { const q = M.PARAMS[i]; return (q.track != null ? ['tracks', q.track] : []).concat(q.at); };
// a control of a track: where it lives, its range, its host parameter (or -1) and its key in the gestures' state
/** @param {number} t @param {string} k @returns {PerfCtl | null} */
function ctl(t, k) {
  const P = PERF.find(p => p.k === k); if (!P || !M.song.tracks[t]) return null;
  const i = paramIndex(t, k);
  if (i >= 0 && M.PARAMS[i]) { const q = M.PARAMS[i]; return { P, t, i, key: i, path: pathOf(i), min: q.min, max: q.max, def: q.def }; }
  if (P.eq) return { P, t, i: -1, key: 't' + t + P.k, path: ['tracks', t, 'eq', P.eq], min: 0, max: 127, def: P.def };
  return null;
}
// SMOOTH as a length in steps (the engine's SMOOTH_STEPS): JUMP at once, STEP to the next step, 1/4 a beat, then bars
/** @type {Record<string, number>} */
const SMOOTH_STEPS = { JUMP: 0, STEP: 1, '1/4': 4, '1/2': 8, '1 BAR': 16, '2 BARS': 32, '4 BARS': 64, '8 BARS': 128 };
A.SMOOTH_STEPS = SMOOTH_STEPS;
const okTrack = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !!c.s.tracks[a.t];
// recorded automation: the lanes a perform control writes, in the track's current pattern (what CLEAR takes away)
const PERF_DSTS = PERF.map(P => P.lane);
const curPat = (/** @type {CommandCtx} */ c, /** @type {number} */ t) => { const tr = c.s.tracks[t]; return tr ? tr.patterns[tr.cur || 0] : null; };
const laneOf = (/** @type {string} */ k) => (PERF.find(P => P.k === k) || {}).lane;
const laneIdx = (/** @type {CommandCtx} */ c, /** @type {number} */ t, /** @type {string} */ k) => { const pat = curPat(c, t), d = laneOf(k); return pat && d ? pat.lanes.findIndex(l => l.dst === d) : -1; };
const perfLanes = (/** @type {CommandCtx} */ c, /** @type {number} */ t) => { const pat = curPat(c, t); return pat ? pat.lanes.map((l, j) => PERF_DSTS.includes(l.dst) ? j : -1).filter(j => j >= 0) : []; };
A.perfLanes = (/** @type {number} */ t) => perfLanes(C.ctx(), t);
const lanesPath = (/** @type {CommandCtx} */ c, /** @type {number} */ t) => ['tracks', t, 'patterns', c.s.tracks[t].cur || 0, 'lanes'];
const stopMotion = (/** @type {number | string} */ key) => { if (M.motionStop && typeof key === 'number') M.motionStop(key); if (key === -1) Object.keys(U.perform.targets).forEach(k => delete U.perform.targets[k]); else delete U.perform.targets[key]; U.perform.motion = null; };
const withLane = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const all = /** @type {{ t: number, k: string }[]} */ ([]); c.s.tracks.forEach((t, i) => PERF.forEach(P => { if (laneIdx(c, i, P.k) >= 0) all.push({ t: i, k: P.k }); })); return all.length ? all[rnd(r, all.length)] : null; };
const eqOf = (/** @type {number} */ t) => Object.assign({}, EQ_DEF, (M.song.tracks[t] || {}).eq || {});
C.def({ id: 'track.eqOn', place: 'tracks.$t.eq.on', toggles: true, args: { t: 'int' }, label: 'EQ ON', short: 'EQ', icon: 'eqBands', when: (c, a) => okTrack(c, a), on: (c, a) => okTrack(c, a) && eqOf(a.t).on !== 0,
  tip: (c, a) => (c.s.tracks[a.t] || c.tr).name + "'s EQ on or off", gen: (c, r) => ({ t: rnd(r, c.s.tracks.length) }),
  run: (c, a) => { const eq = c.s.tracks[a.t].eq; return eq ? [O.set(['tracks', a.t, 'eq', 'on'], eq.on === 0 ? 1 : 0)] : [O.set(['tracks', a.t, 'eq'], Object.assign({}, EQ_DEF, { on: 0 }))]; } });
/** a scene going round, from the next bar, or at once when stopped. Straight to the engine (light): no step of undo @param {number} i */
const round = i => { const on = A.playing(); if (M.start) M.start(); M.launchScene(i); if (!on) M.play(); if (M.transport) M.transport.mode = 'PATTERN'; A.followEngine(); };
C.defs('arrange', [
  { id: 'perform.clearLane', args: { k: 'str', t: 'int' }, whyNot: 'No lane moves this control in this pattern', label: 'CLEAR THIS LANE', icon: 'del', when: (c, a) => laneIdx(c, a.t, a.k) >= 0,
    tip: (c, a) => { const pat = curPat(c, a.t) || /** @type {Partial<Pattern>} */ ({}); return 'Clear the ' + (laneOf(a.k) || 'control') + ' lane in ' + pat.name + ' and stop it'; },
    gen: withLane, run: (c, a) => { const cc = ctl(a.t, a.k); if (cc) stopMotion(cc.key); Host.say('Cleared ' + laneOf(a.k) + ' on ' + c.s.tracks[a.t].name); return [O.splice(lanesPath(c, a.t), laneIdx(c, a.t, a.k), 1)]; } },
  { id: 'perform.clearTrack', args: { t: 'int' }, whyNot: 'The track has no recorded lanes in this pattern', label: "CLEAR THE TRACK'S LANES", icon: 'trash', when: (c, a) => okTrack(c, a) && perfLanes(c, a.t).length > 0,
    tip: (c, a) => { const t = c.s.tracks[a.t] || c.tr; return 'Clear every recorded lane of ' + t.name + ' in ' + ((curPat(c, a.t) || {}).name || 'this pattern'); },
    gen: (c, r) => { const ts = c.s.tracks.map((t, i) => i).filter(i => perfLanes(c, i).length); return ts.length ? { t: ts[rnd(r, ts.length)] } : null; },
    run: (c, a) => { PERF.forEach(P => { const cc = ctl(a.t, P.k); if (cc) stopMotion(cc.key); }); Host.say('Cleared the lanes of ' + c.s.tracks[a.t].name); return perfLanes(c, a.t).reverse().map(j => O.splice(lanesPath(c, a.t), j, 1)); } },
  { id: 'perform.stop', args: {}, label: 'STOP THE MOTIONS', short: 'STOP', icon: 'stop', tip: 'Stop every moving gesture', gen: () => ({}), run: () => { stopMotion(-1); Host.say('Stopped'); } },
  { id: 'perform.hold', args: { v: 'int' }, label: 'HOLD OR LATCH A MOVE', noIcon: 'its label', short: (c, a) => a.v ? 'HOLD' : 'LATCH', on: (c, a) => !!U.perform.hold === !!a.v,
    tip: (c, a) => a.v ? 'A move springs back when you let go' : 'A move stays where you let go', gen: (c, r) => ({ v: rnd(r, 2) }), run: (c, a) => { U.perform.hold = a.v ? 1 : 0; } },
  { id: 'perform.smooth', args: { v: 'int' }, label: 'SMOOTHING', noIcon: 'its label', short: (c, a) => D.SMOOTH[a.v], icon: /** @type {(c: CommandCtx, a: CommandArgs) => string} */ (/** @type {unknown} */ ((/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => a.v === 0 ? 'jump' : a.v === 1 ? 'stairs' : null)) /* (null: no icon, as a button reads it) */, on: (c, a) => smoothNow() === D.SMOOTH[a.v], tip: (c, a) => D.SMOOTH_TIP[a.v],
    gen: (c, r) => ({ v: rnd(r, D.SMOOTH.length) }), run: (c, a) => smoothNow() === D.SMOOTH[a.v] ? [] : [O.set(['perform', 'smooth'], D.SMOOTH[a.v])] },
  { id: 'pattern.queue', args: { t: 'int', value: 'int', light: 'bool?' }, label: 'PLAY A PATTERN', noIcon: 'a choice', when: (c, a) => okTrack(c, a) && !!c.s.tracks[a.t].patterns[a.value], tip: (c, a) => (c.s.tracks[a.t] || c.tr).name + ' pattern, changes at the next bar',
    gen: (c, r) => { const t = rnd(r, c.s.tracks.length); return { t, value: rnd(r, c.s.tracks[t].patterns.length) }; }, run: (c, a) => { if (a.light) { M.flush(); M.queuePattern(a.t, a.value); return; } A.transport({ type: 'LAUNCH_PATTERN', t: a.t, p: a.value }); } },
  { id: 'perform.record', args: {}, label: 'RECORD GESTURES', short: 'RECORD', icon: 'rec', on: () => !!U.perform.record, tip: 'Record moves into the playing pattern as lanes', gen: () => ({}), run: () => { U.perform.record = U.perform.record ? 0 : 1; } },
  { id: 'perform.play', args: { v: 'int' }, label: 'GESTURES PLAY', noIcon: 'its label', short: (c, a) => ['ONCE', 'LOOP', 'PING-PONG'][a.v], on: (c, a) => U.perform.play === a.v, tip: (c, a) => ['A move plays once and holds', 'A move repeats in time', 'A move plays forward, then back'][a.v], gen: (c, r) => ({ v: rnd(r, 3) }), run: (c, a) => { U.perform.play = a.v; } },
  { id: 'remix.len', args: { value: 'int' }, label: 'TRANSITION LENGTH', short: 'LEN', noIcon: 'a choice', tip: 'How many of the scene\'s last bars a pad plays over', get: () => RX().len, gen: (c, r) => ({ value: rnd(r, LENS.length) }), run: (c, a) => { RX().len = clamp(a.value | 0, 0, LENS.length - 1); } },
  { id: 'remix.hold', args: { v: 'int' }, label: 'HOLD OR LATCH', noIcon: 'its label', short: (c, a) => a.v ? 'HOLD' : 'LATCH', on: (c, a) => !!RX().hold === !!a.v, tip: (c, a) => a.v ? 'A pad runs while held, at once' : 'A pad runs its length up to the scene\'s end', gen: (c, r) => ({ v: rnd(r, 2) }), run: (c, a) => { RX().hold = a.v ? 1 : 0; } },
  { id: 'remix.target', args: { value: 'int' }, label: 'TRANSITION ON', short: 'ON', noIcon: 'a choice', tip: 'The transition on the master or one track', get: () => RX().target + 1, gen: (c, r) => ({ value: rnd(r, c.s.tracks.length + 1) }), run: (c, a) => { RX().target = clamp((a.value | 0) - 1, -1, M.song.tracks.length - 1); } },
  { id: 'remix.mix', args: { value: 'int' }, label: 'TRANSITION MIX', short: 'MIX', noIcon: 'a slider', tip: 'Transition wet level', get: () => RX().mix, gen: (c, r) => ({ value: rnd(r, 101) }), run: (c, a) => { RX().mix = clamp(a.value, 0, 100); } },
  { id: 'remix.seed', args: { value: 'int' }, label: 'TRANSITION SEED', short: 'SEED', noIcon: 'a number', tip: 'Seed for SHUFFLE, SCRATCH, AUTO, CHOPPER and SPLICER', get: () => RX().seed, gen: (c, r) => ({ value: 1 + rnd(r, 999) }), run: (c, a) => { RX().seed = clamp(a.value | 0, 1, 999); } },
  { id: 'remix.slice', args: { value: 'int' }, label: 'TRANSITION SLICE', short: 'SLICE', noIcon: 'a choice', tip: 'How big a slice is, for STUTTER, SHUFFLE, CHOPPER and SPLICER', get: () => RX().slice, gen: (c, r) => ({ value: rnd(r, SLICES.length) }), run: (c, a) => { RX().slice = clamp(a.value | 0, 0, SLICES.length - 1); } },
  { id: 'remix.amount', args: { value: 'int' }, label: 'CHOP AMOUNT', short: 'CHOP', noIcon: 'a slider', tip: 'How hard CHOPPER cuts, from a few cuts to shredded', get: () => RX().amount, gen: (c, r) => ({ value: rnd(r, 101) }), run: (c, a) => { RX().amount = clamp(a.value | 0, 0, 100); } },
  { id: 'remix.edit', args: { value: 'int' }, label: 'SPLICE EDIT', short: 'EDIT', noIcon: 'a choice', tip: 'How SPLICER rearranges the bar (RANDOM uses the seed)', get: () => RX().edit, gen: (c, r) => ({ value: rnd(r, M.REMIX_EDITS.length) }), run: (c, a) => { RX().edit = clamp(a.value | 0, 0, M.REMIX_EDITS.length - 1); } },
  { id: 'remix.dice', args: {}, label: 'NEW SEED', icon: 'dice', tip: 'New seed', gen: () => ({}), run: () => { RX().seed = 1 + Math.floor(Math.random() * 999); } },
  { id: 'scene.launch', args: { i: 'int', light: 'bool?' }, label: 'LAUNCH A SCENE', icon: 'scene', when: (c, a) => !!c.s.scenes[a.i], tip: (c, a) => { const sc = c.s.scenes[a.i]; return sc ? 'Launch scene ' + sc.name : ''; },
    gen: (c, r) => c.s.scenes.length ? { i: rnd(r, c.s.scenes.length) } : null, run: (c, a) => { if (a.light) return round(a.i); A.transport({ type: 'LAUNCH_SCENE', i: a.i }); Host.say('Scene ' + c.s.scenes[a.i].name); } },
  { id: 'scene.now', args: { i: 'int' }, label: 'A SCENE IN HAND', icon: 'scene', when: (c, a) => !!c.s.scenes[a.i], whyNot: 'No such scene', tip: 'Put the patterns of a scene on the tracks without playing it', gen: (c, r) => ({ i: rnd(r, c.s.scenes.length) }), run: (c, a) => E.sceneNow(c.s, a.i) },
  { id: 'scene.rename', place: 'scenes.$i.name', args: { i: 'int' }, label: 'RENAME A SCENE', icon: 'rename', when: (c, a) => !!c.s.scenes[a.i], tip: 'Rename this scene', prompt: { title: 'RENAME SCENE', text: "The scene's name:", value: (c, a) => /** @type {string} */ (c.s.scenes[a.i].name), max: 10 },
    gen: (c, r) => c.s.scenes.length ? { i: rnd(r, c.s.scenes.length), value: 'S' + rnd(r, 99) } : null, run: (c, a) => [O.set(['scenes', a.i, 'name'], String(a.value).slice(0, 10))] },
  { id: 'scene.delete', args: { i: 'int' }, whyNot: 'A song keeps at least one scene', label: 'DELETE A SCENE', icon: 'trash', when: (c, a) => !!c.s.scenes[a.i] && c.s.scenes.length > 1, tip: 'Delete this scene', gen: (c, r) => c.s.scenes.length ? { i: rnd(r, c.s.scenes.length) } : null, run: (c, a) => E.deleteScene(c.s, a.i) },
]);
})();
