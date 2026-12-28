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
const Doc = window.S88Doc;
const clamp = Host.clamp;
const A = window.S88App;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
// the controls: k (the perform id, M.paramIndex's key), the lane they write (M.LANES' id), a short name for a narrow
// bar; mid: zero (or flat) in the middle. EQ (14.1): track.eq's fields, 0..127, 64 flat; a host parameter if the engine
// has one (M.paramIndex), else the song is written (the engine reads it with the song)
/** @type {PerfDef[]} */
const PERF = [
  { k: 'LEVEL', name: S88L10n.t('ui-perform-level-label'), short: S88L10n.t('ui-perform-lev-short'), lane: 'LEVEL', tip: S88L10n.t('ui-perform-level-tip'), min: 0, max: 100, def: 80 },
  { k: 'PAN', name: S88L10n.t('ui-perform-pan-label'), short: S88L10n.t('ui-perform-pan-short'), lane: 'PAN', tip: S88L10n.t('ui-perform-pan-left-to-right-tip'), min: -100, max: 100, def: 0, mid: 1 },
  { k: 'CUTOFF', name: S88L10n.t('ui-perform-cutoff-label'), short: S88L10n.t('ui-perform-cut-short'), lane: 'CUTOFF', tip: S88L10n.t('ui-perform-filter-cutoff-tip'), min: 0, max: 127, def: 110 },
  { k: 'RES', name: S88L10n.t('ui-perform-reso-label'), short: S88L10n.t('ui-perform-res-short'), lane: 'RESONANCE', tip: S88L10n.t('ui-perform-filter-resonance-tip'), min: 0, max: 100, def: 10 },
  { k: 'DRIVE', name: S88L10n.t('ui-perform-drive-label'), short: S88L10n.t('ui-perform-drv-short'), lane: 'DRIVE', tip: S88L10n.t('ui-perform-drive-tip'), min: 0, max: 100, def: 0 },
  { k: 'ENV', name: S88L10n.t('ui-perform-env-label'), short: S88L10n.t('ui-perform-env-short'), lane: 'ENV', tip: S88L10n.t('ui-perform-filter-envelope-amount-tip'), min: -100, max: 100, def: 0, mid: 1 },
  { k: 'DECAY', name: S88L10n.t('ui-perform-decay-label'), short: S88L10n.t('ui-perform-dcy-short'), lane: 'DECAY', tip: S88L10n.t('ui-perform-decay-shorter-or-longer-notes-tip'), min: 0, max: 100, def: 50 },
  { k: 'AGE', name: S88L10n.t('ui-perform-age-label'), short: S88L10n.t('ui-perform-age-short'), lane: 'AGE', tip: S88L10n.t('ui-perform-age-drift-and-wobble-tip'), min: 0, max: 100, def: 0 },
  { k: 'SENDA', name: S88L10n.t('ui-perform-send-a-label'), short: S88L10n.t('ui-perform-a-short'), lane: 'SEND A', tip: S88L10n.t('ui-perform-send-to-effect-a-tip'), min: 0, max: 100, def: 0 },
  { k: 'SENDB', name: S88L10n.t('ui-perform-send-b-label'), short: S88L10n.t('ui-perform-b-short'), lane: 'SEND B', tip: S88L10n.t('ui-perform-send-to-effect-b-tip'), min: 0, max: 100, def: 0 },
  { k: 'SENDC', name: S88L10n.t('ui-perform-send-c-label'), short: S88L10n.t('ui-perform-c-short'), lane: 'SEND C', tip: S88L10n.t('ui-perform-send-to-effect-c-tip'), min: 0, max: 100, def: 0 },
  { k: 'EQLO', name: S88L10n.t('ui-perform-eq-low-label'), short: S88L10n.t('ui-perform-lo-short'), lane: 'EQ LOW', eq: 'low', tip: S88L10n.t('ui-perform-eq-low-shelf-64-is-flat-tip'), mid: 1 },
  { k: 'EQMID', name: S88L10n.t('ui-perform-eq-mid-label'), short: S88L10n.t('ui-perform-mid-short'), lane: 'EQ MID', eq: 'mid', tip: S88L10n.t('ui-perform-eq-mid-64-is-flat-tip'), mid: 1 },
  { k: 'EQMIDF', name: S88L10n.t('ui-perform-mid-freq-label'), short: S88L10n.t('ui-perform-mf-short'), lane: 'EQ MID FREQ', eq: 'midF', tip: S88L10n.t('ui-perform-eq-mid-frequency-200-hz-to-tip') },
  { k: 'EQHI', name: S88L10n.t('ui-perform-eq-high-label'), short: S88L10n.t('ui-perform-hi-short'), lane: 'EQ HIGH', eq: 'high', tip: S88L10n.t('ui-perform-eq-high-shelf-64-is-flat-tip'), mid: 1 },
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
C.def({ id: 'track.eqOn', place: 'tracks.$t.eq.on', toggles: true, args: { t: 'int' }, copyKeys: 'ls', icon: 'eqBands', when: (c, a) => okTrack(c, a), on: (c, a) => okTrack(c, a) && eqOf(a.t).on !== 0,
  tip: (c, a) => S88L10n.t('command-track-eq-on-tip', { name: String((c.s.tracks[a.t] || c.tr).name) }), gen: (c, r) => ({ t: rnd(r, c.s.tracks.length) }),
  run: (c, a) => { const eq = c.s.tracks[a.t].eq; return eq ? [O.set(['tracks', a.t, 'eq', 'on'], eq.on === 0 ? 1 : 0)] : [O.set(['tracks', a.t, 'eq'], Object.assign({}, EQ_DEF, { on: 0 }))]; } });
/** a scene going round, from the next bar, or at once when stopped. Straight to the engine (light): no step of undo @param {number} i */
const round = i => {
  const on = A.playing(), inHand = E.sceneNow(M.song, i).filter(o => !on || o.path[0] === 'curScene');
  // (M.launchScene writes these into the song itself, and what is written there is taken for a change somebody made)
  if (inHand.length) Doc.dispatch(inHand, { label: S88L10n.t('ui-perform-scene-label'), history: false, played: true });
  if (M.start) M.start();
  M.launchScene(i);
  if (!on) M.play();
  if (M.transport) M.transport.mode = 'PATTERN';
  A.followEngine();
};
C.defs('arrange', [
  { id: 'perform.clearLane', args: { k: 'str', t: 'int' }, copyKeys: 'wl', icon: 'del', when: (c, a) => laneIdx(c, a.t, a.k) >= 0,
    tip: (c, a) => { const pat = curPat(c, a.t) || /** @type {Partial<Pattern>} */ ({}); return S88L10n.t('command-perform-clear-lane-tip', { value: String((laneOf(a.k) || 'control')), name: String(pat.name) }); },
    gen: withLane, run: (c, a) => { const cc = ctl(a.t, a.k); if (cc) stopMotion(cc.key); Host.say(S88L10n.t('ui-perform-cleared-value-on-name-notice', { value: String(laneOf(a.k)), name: String(c.s.tracks[a.t].name) })); return [O.splice(lanesPath(c, a.t), laneIdx(c, a.t, a.k), 1)]; } },
  { id: 'perform.clearTrack', args: { t: 'int' }, copyKeys: 'wl', icon: 'trash', when: (c, a) => okTrack(c, a) && perfLanes(c, a.t).length > 0,
    tip: (c, a) => { const t = c.s.tracks[a.t] || c.tr; return S88L10n.t('command-perform-clear-track-tip', { name: String(t.name), value: String(((curPat(c, a.t) || {}).name || S88L10n.t('ui-perform-this-pattern-tip'))) }); },
    gen: (c, r) => { const ts = c.s.tracks.map((t, i) => i).filter(i => perfLanes(c, i).length); return ts.length ? { t: ts[rnd(r, ts.length)] } : null; },
    run: (c, a) => { PERF.forEach(P => { const cc = ctl(a.t, P.k); if (cc) stopMotion(cc.key); }); Host.say(S88L10n.t('ui-perform-cleared-the-lanes-of-name-notice', { name: String(c.s.tracks[a.t].name) })); return perfLanes(c, a.t).reverse().map(j => O.splice(lanesPath(c, a.t), j, 1)); } },
  { id: 'perform.stop', args: {}, copyKeys: 'lst', icon: 'stop', gen: () => ({}), run: () => { stopMotion(-1); Host.say(S88L10n.t('ui-perform-stopped-notice')); } },
  { id: 'perform.smooth', args: { v: 'int' }, copyKeys: 'l', noIcon: 'its label', short: (c, a) => D.SMOOTH[a.v], icon: /** @type {(c: CommandCtx, a: CommandArgs) => string} */ (/** @type {unknown} */ ((/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => a.v === 0 ? 'jump' : a.v === 1 ? 'stairs' : null)) /* (null: no icon, as a button reads it) */, on: (c, a) => smoothNow() === D.SMOOTH[a.v], tip: (c, a) => D.SMOOTH_TIP[a.v],
    gen: (c, r) => ({ v: rnd(r, D.SMOOTH.length) }), run: (c, a) => smoothNow() === D.SMOOTH[a.v] ? [] : [O.set(['perform', 'smooth'], D.SMOOTH[a.v])] },
  { id: 'pattern.queue', args: { t: 'int', value: 'int', light: 'bool?' }, copyKeys: 'l', noIcon: 'a choice', when: (c, a) => okTrack(c, a) && !!c.s.tracks[a.t].patterns[a.value], tip: (c, a) => S88L10n.t('command-pattern-queue-tip', { name: String((c.s.tracks[a.t] || c.tr).name) }),
    gen: (c, r) => { const t = rnd(r, c.s.tracks.length); return { t, value: rnd(r, c.s.tracks[t].patterns.length) }; }, run: (c, a) => { if (a.light) { M.flush(); M.queuePattern(a.t, a.value); return; } A.transport({ type: 'LAUNCH_PATTERN', t: a.t, p: a.value }); } },
  { id: 'remix.len', args: { value: 'int' }, copyKeys: 'lst', noIcon: 'a choice', get: () => RX().len, gen: (c, r) => ({ value: rnd(r, LENS.length) }), run: (c, a) => { RX().len = clamp(a.value | 0, 0, LENS.length - 1); } },
  { id: 'remix.hold', args: { v: 'int' }, copyKeys: 'l', noIcon: 'its label', short: (c, a) => a.v ? S88L10n.t('command-remix-hold-short') : S88L10n.t('command-remix-hold-short-2'), on: (c, a) => !!RX().hold === !!a.v, tip: (c, a) => a.v ? S88L10n.t('command-remix-hold-tip') : S88L10n.t('command-remix-hold-tip-2'), gen: (c, r) => ({ v: rnd(r, 2) }), run: (c, a) => { RX().hold = a.v ? 1 : 0; } },
  { id: 'remix.target', args: { value: 'int' }, copyKeys: 'lst', noIcon: 'a choice', get: () => RX().target + 1, gen: (c, r) => ({ value: rnd(r, c.s.tracks.length + 1) }), run: (c, a) => { RX().target = clamp((a.value | 0) - 1, -1, M.song.tracks.length - 1); } },
  { id: 'remix.mix', args: { value: 'int' }, copyKeys: 'lst', noIcon: 'a slider', get: () => RX().mix, gen: (c, r) => ({ value: rnd(r, 101) }), run: (c, a) => { RX().mix = clamp(a.value, 0, 100); } },
  { id: 'remix.seed', args: { value: 'int' }, copyKeys: 'lst', noIcon: 'a number', get: () => RX().seed, gen: (c, r) => ({ value: 1 + rnd(r, 999) }), run: (c, a) => { RX().seed = clamp(a.value | 0, 1, 999); } },
  { id: 'remix.slice', args: { value: 'int' }, copyKeys: 'lst', noIcon: 'a choice', get: () => RX().slice, gen: (c, r) => ({ value: rnd(r, SLICES.length) }), run: (c, a) => { RX().slice = clamp(a.value | 0, 0, SLICES.length - 1); } },
  { id: 'remix.amount', args: { value: 'int' }, copyKeys: 'lst', noIcon: 'a slider', get: () => RX().amount, gen: (c, r) => ({ value: rnd(r, 101) }), run: (c, a) => { RX().amount = clamp(a.value | 0, 0, 100); } },
  { id: 'remix.edit', args: { value: 'int' }, copyKeys: 'lst', noIcon: 'a choice', get: () => RX().edit, gen: (c, r) => ({ value: rnd(r, M.REMIX_EDITS.length) }), run: (c, a) => { RX().edit = clamp(a.value | 0, 0, M.REMIX_EDITS.length - 1); } },
  { id: 'remix.dice', args: {}, copyKeys: 'lt', icon: 'dice', gen: () => ({}), run: () => { RX().seed = 1 + Math.floor(Math.random() * 999); } },
  { id: 'scene.launch', args: { i: 'int', light: 'bool?' }, copyKeys: 'l', icon: 'scene', when: (c, a) => !!c.s.scenes[a.i], tip: (c, a) => { const sc = c.s.scenes[a.i]; return sc ? S88L10n.t('command-scene-launch-tip', { name: String(sc.name) }) : ''; },
    gen: (c, r) => c.s.scenes.length ? { i: rnd(r, c.s.scenes.length) } : null, run: (c, a) => { if (a.light) return round(a.i); A.transport({ type: 'LAUNCH_SCENE', i: a.i }); Host.say(S88L10n.t('ui-perform-scene-name-notice', { name: String(c.s.scenes[a.i].name) })); } },
  { id: 'scene.now', args: { i: 'int' }, copyKeys: 'lwt', icon: 'scene', when: (c, a) => !!c.s.scenes[a.i], gen: (c, r) => ({ i: rnd(r, c.s.scenes.length) }), run: (c, a) => E.sceneNow(c.s, a.i) },
  { id: 'scene.rename', place: 'scenes.$i.name', args: { i: 'int' }, copyKeys: 'lt', icon: 'rename', when: (c, a) => !!c.s.scenes[a.i], prompt: { title: S88L10n.t('ui-perform-rename-scene-title'), text: S88L10n.t('ui-perform-the-scene-s-name-text'), value: (c, a) => /** @type {string} */ (c.s.scenes[a.i].name), max: 24 },
    gen: (c, r) => c.s.scenes.length ? { i: rnd(r, c.s.scenes.length), value: 'S' + rnd(r, 99) } : null, run: (c, a) => [O.set(['scenes', a.i, 'name'], String(a.value).trim().slice(0, 24))] },
  { id: 'scene.delete', args: { i: 'int' }, copyKeys: 'wlt', icon: 'trash', when: (c, a) => !!c.s.scenes[a.i] && c.s.scenes.length > 1, gen: (c, r) => c.s.scenes.length ? { i: rnd(r, c.s.scenes.length) } : null, run: (c, a) => E.deleteScene(c.s, a.i) },
]);
})();
