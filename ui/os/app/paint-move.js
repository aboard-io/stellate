// STELLATE 88 core: PAINT's MOVE (docs/STELLATE88.md 43.18), the animation requester of the old paint programs and the
// broadcast DVE's move: the brush flown from HERE (X, Y) by DX, DY and DZ and turned TURN X, TURN Y and TURN Z degrees
// over STEPS frames, evenly or eased, with TRAILS (the steps before each drawn with it), STILL (every step in one frame)
// and a RAMP (step k in the colour k along a run of the palette, so colour cycling makes the trail run). The poses and
// the pixels are the DVE's (os/app/dve.js, pinned by tests/paint.test.mjs); TO HERE runs the same move backwards, so
// the brush comes from far away and lands at HERE. The settings are the screen's (U.paint.opt.MOVE). DRAW THE MOVE draws
// it into the slot's frames from the one shown on, adding the frames it needs (copies of the picture's last), as one
// command and one undo step. The MOVE tool puts HERE with a press.
(function () {
'use strict';
const Host = window.S88Host;
const C = window.S88C;
const A = window.S88App;
const R = window.S88Raster;
const DV = window.S88Dve;
const PT = A.paint, vid = A.vid;
const MV = PT.move = /** @type {PaintMoveApi} */ ({});
const clamp = Host.clamp;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const OFFON = ['OFF', 'ON'];
// ======================================================================= the settings
// each: its key in U.paint.opt.MOVE, its command (paint.move.<id>), its label and tip, its range (a choice: its place in
// list), its default (the first ready-made move, SPIN IN, at the picture's middle), and when it applies
/** @type {PaintMoveSetting[]} */
MV.SETTINGS = [
  { key: 'x', id: 'x', label: S88L10n.t('ui-paint-move-x-label'), tip: S88L10n.t('ui-paint-move-where-the-move-starts-across-the-tip'), min: -PT.W, max: 2 * PT.W - 1, def: PT.W >> 1 },
  { key: 'y', id: 'y', label: S88L10n.t('ui-paint-move-y-label'), tip: S88L10n.t('ui-paint-move-where-the-move-starts-down-the-tip'), min: -PT.H, max: 2 * PT.H - 1, def: PT.H >> 1 },
  { key: 'dx', id: 'dx', label: S88L10n.t('ui-paint-move-dx-label'), tip: S88L10n.t('ui-paint-move-how-far-the-move-goes-across-tip'), min: -1024, max: 1024, def: 0 },
  { key: 'dy', id: 'dy', label: S88L10n.t('ui-paint-move-dy-label'), tip: S88L10n.t('ui-paint-move-how-far-the-move-goes-down-tip'), min: -1024, max: 1024, def: 0 },
  { key: 'dz', id: 'dz', label: S88L10n.t('ui-paint-move-dz-label'), tip: S88L10n.t('ui-paint-move-how-far-the-move-goes-into-tip'), min: -1024, max: 4096, def: 2048 },
  { key: 'ax', id: 'turnX', label: S88L10n.t('ui-paint-move-turn-x-label'), tip: S88L10n.t('ui-paint-move-degrees-it-turns-about-the-across-tip'), min: -3600, max: 3600, def: 0 },
  { key: 'ay', id: 'turnY', label: S88L10n.t('ui-paint-move-turn-y-label'), tip: S88L10n.t('ui-paint-move-degrees-it-turns-about-the-upright-tip'), min: -3600, max: 3600, def: 0 },
  { key: 'az', id: 'turnZ', label: S88L10n.t('ui-paint-move-turn-z-label'), tip: S88L10n.t('ui-paint-move-degrees-it-spins-in-its-own-tip'), min: -3600, max: 3600, def: 720 },
  { key: 'n', id: 'steps', label: S88L10n.t('ui-paint-move-steps-label'), tip: S88L10n.t('ui-paint-move-steps-in-the-move-a-frame-tip'), min: 1, max: 64, def: 24 },
  { key: 'ease', id: 'ease', label: S88L10n.t('ui-paint-move-ease-label'), tip: S88L10n.t('ui-paint-move-how-the-steps-are-spaced-evenly-tip'), list: DV.EASES, min: 0, max: 3, def: 2 },
  { key: 'cyc', id: 'cyclic', label: S88L10n.t('ui-paint-move-cyclic-label'), tip: S88L10n.t('ui-paint-move-the-last-step-one-short-of-tip'), list: OFFON, min: 0, max: 1, def: 0 },
  { key: 'trails', id: 'trails', label: S88L10n.t('ui-paint-move-trails-label'), tip: S88L10n.t('ui-paint-move-how-many-steps-before-each-one-tip'), min: 0, max: 64, def: 0,
    when: () => !MV.get().still, whyNot: S88L10n.t('ui-paint-move-still-draws-every-step-into-one-why-1') },
  { key: 'hold', id: 'hold', label: S88L10n.t('ui-paint-move-hold-label'), tip: S88L10n.t('ui-paint-move-frames-after-the-last-step-with-tip'), min: 0, max: 63, def: 0,
    when: () => !MV.get().still, whyNot: S88L10n.t('ui-paint-move-still-draws-every-step-into-one-why-1-2') },
  { key: 'still', id: 'still', label: S88L10n.t('ui-paint-move-still-label'), tip: S88L10n.t('ui-paint-move-every-step-drawn-into-this-frame-tip'), list: OFFON, min: 0, max: 1, def: 0 },
  { key: 'ramp', id: 'ramp', label: S88L10n.t('ui-paint-move-ramp-label'), tip: S88L10n.t('ui-paint-move-a-run-of-this-many-colours-tip'), min: 0, max: 32, def: 0,
    when: () => PT.modeName() === 'COLOUR', whyNot: S88L10n.t('ui-paint-move-a-ramp-colours-the-brush-s-why-1') },
  { key: 'eye', id: 'eye', label: S88L10n.t('ui-paint-move-eye-label'), tip: S88L10n.t('ui-paint-move-how-far-the-eye-is-from-tip'), min: 64, max: 1024, def: DV.EYE },
  { key: 'to', id: 'way', label: S88L10n.t('ui-paint-move-direction-label'), tip: S88L10n.t('ui-paint-move-from-here-along-the-move-or-tip'), list: ['FROM HERE', 'TO HERE'], min: 0, max: 1, def: 1 },
];
const byKey = /** @type {Record<string, PaintMoveSetting>} */ ({}); for (const q of MV.SETTINGS) byKey[q.key] = q;
const own = () => { const u = PT.ui(); if (!u.opt) u.opt = {}; return u.opt.MOVE || {}; };
// the settings as they are (each kept in its range; a ramp of one colour is none)
MV.get = () => {
  const o = own(), out = /** @type {PaintMoveValues} */ ({});
  for (const q of MV.SETTINGS) out[q.key] = o[q.key] == null || !isFinite(o[q.key]) ? q.def : clamp(Math.round(o[q.key]), q.min, q.max);
  if (out.ramp < 2) out.ramp = 0;
  return out;
};
MV.put = v => { const u = PT.ui(); if (!u.opt) u.opt = {}; u.opt.MOVE = Object.assign({}, own(), v); };
// the ready-made move the settings are (its place in PRESETS), -1 when one has been changed since
MV.pre = () => { const p = own().pre; return p == null ? 0 : p | 0; };
// the settings as the DVE's move (os/app/dve.js DV.move: the frames from m.from) and its view and drawing: the draw mode
// and the colour are the core's; a ramp (in COLOUR only: MATTE and REPLACE draw the brush's own colours) runs from the
// colour up the palette, cut at 255
MV.moveOf = (v = MV.get()) => ({ x: v.x, y: v.y, dx: v.dx, dy: v.dy, dz: v.dz, ax: v.ax, ay: v.ay, az: v.az, n: v.n, ease: v.ease, cyc: v.cyc, trails: v.trails, still: v.still, from: 0 });
MV.optsOf = (v = MV.get()) => {
  const mode = PT.modeName(), fg = PT.ui().fg & 255, o = /** @type {DveOpts} */ ({ mode, fg, eye: v.eye });
  if (mode === 'COLOUR' && v.ramp >= 2) o.ramp = [fg, Math.min(255, fg + v.ramp - 1)];
  return o;
};
// step k's pose, a step a frame in the order they play. TO HERE: the move backwards (step k at the pose of step n - 1 - k,
// so the last is HERE, facing the eye on the picture's plane), its easing turned round with it, so EASE OUT still
// slows to a stop at the end as it plays
MV.poses = (m, to) => {
  const n = clamp(m.n | 0, 1, 64), e = (m.ease || 0) | 0, back = Object.assign({}, m, { ease: e === 1 ? 2 : e === 2 ? 1 : e });
  return Array.from({ length: n }, (_, k) => to ? DV.poseAt(back, n - 1 - k) : DV.poseAt(m, k));
};
// the move drawn into frames: DV.move itself FROM HERE; TO HERE, DV.move's own loop (trails oldest first, STILL, the ramp
// a step a colour in the order they play) over the poses backwards. Returns the frames it drew in
MV.draw = (frames, br, m, o, to, hold = 0) => {
  const out = to ? drawBack(frames, br, m, o) : DV.move(frames, br, m, o), h = clamp(hold | 0, 0, 63);
  if (m.still || !h || !out.length) return out;
  // HOLD: the frames after the last step, the brush at its last pose in its last colour, alone
  const P = MV.poses(m, to), n = P.length, ramp = o.ramp, end = out[out.length - 1];
  const fg = ramp ? ramp[0] + (n - 1) % (Math.abs(ramp[1] - ramp[0]) + 1) * (ramp[1] >= ramp[0] ? 1 : -1) : o.fg;
  for (let j = 1; j <= h && frames[end + j]; ++j) { DV.stamp(frames[end + j], br, P[n - 1], Object.assign({}, o, { fg })); out.push(end + j); }
  return out;
};
/** @param {RasterBitmap[]} frames @param {RasterBrush} br @param {DveMove} m @param {DveOpts} o @returns {number[]} */
const drawBack = (frames, br, m, o) => {
  const P = MV.poses(m, 1), n = P.length, T = clamp((m.trails || 0) | 0, 0, 64), from = Math.max(0, (m.from || 0) | 0), ramp = o.ramp;
  const col = (/** @type {number} */ k) => ramp ? ramp[0] + k % (Math.abs(ramp[1] - ramp[0]) + 1) * (ramp[1] >= ramp[0] ? 1 : -1) : o.fg;
  const put = (/** @type {RasterBitmap} */ f, /** @type {number} */ k) => DV.stamp(f, br, P[k], Object.assign({}, o, { fg: col(k) }));
  if (m.still) { if (!frames[from]) return []; for (let k = 0; k < n; ++k) put(frames[from], k); return [from]; }
  const out = [];
  for (let k = 0; k < n && frames[from + k]; ++k) { for (let j = T >= 64 ? 0 : Math.max(0, k - T); j <= k; ++j) put(frames[from + k], j); out.push(from + k); }
  return out;
};
// ======================================================================= DRAW THE MOVE
// where it goes: from the frame shown (an empty slot: a new picture from frame 1), a frame a step (STILL: the one), the
// frames past the picture's end added; why not, in words, when it would pass the 64 frames a picture has or the room
// the clip memory has
MV.plan = s => {
  const u = PT.ui(), v = MV.get(), c = PT.clip(s, u.slot), n0 = c ? c.n : 0, from = c ? clamp(u.frame | 0, 0, n0 - 1) : 0;
  const need = v.still ? 1 : v.n + v.hold, end = from + need, add = Math.max(0, end - n0), free = Math.max(0, Math.floor((vid.CLIP_RAM - vid.clipBytes(s)) / PT.FRAME_BYTES));
  const why = end > vid.CLIP_FRAMES ? S88L10n.t('ui-paint-move-a-picture-has-clip-frames-frames-reason', { CLIP_FRAMES: String(vid.CLIP_FRAMES), end: String(end) })
    : u.slot<vid.CLIP_SLOTS && add && !PT.room(s, add) ? S88L10n.t('ui-paint-move-the-clip-memory-has-room-for-reason', { free: String(free), value: (free === 1) ? 'yes' : 'no', add: String(add) }) : '';
  return { slot: u.slot, from, need, add, why };
};
// the frames it makes (frame -> pixels), each the frame as it was (a new one a copy of the picture's last, blank in an
// empty slot) with the move drawn in: null when it cannot
MV.render = s => {
  const p = MV.plan(s); if (p.why) return null;
  const v = MV.get(), c = PT.clip(s, p.slot), n0 = c ? c.n : 0, last = n0 ? PT.frameOf(s, p.slot, n0 - 1) : null;
  /** @type {RasterBitmap[]} */
  const frames = [];
  for (let k = 0; k < p.need; ++k) { const f = p.from + k < n0 ? PT.frameOf(s, p.slot, p.from + k) : last; frames.push({ w: PT.W, h: PT.H, px: f ? f.slice() : new Uint8Array(PT.FRAME_BYTES) }); }
  MV.draw(frames, PT.brush(), MV.moveOf(v), MV.optsOf(v), v.to, v.hold);
  /** @type {Record<number, Uint8Array>} */
  const out = {}; frames.forEach((f, k) => {
    if (PT.ui().stencil?.length) PT.protect(p.from + k < n0 ? PT.frameOf(s, p.slot, p.from + k) : last, f.px);
    out[p.from + k] = f.px;
  });
  return out;
};
// ======================================================================= the ready-made moves
// each sets the move (from nothing: no distance, no turn, evenly, at the usual perspective) and keeps HERE, but for FLY
// ACROSS, which starts just off the left edge (the brush's size). The colour, the ramp and the draw mode stay as chosen
/** @type {PaintMovePreset[]} */
MV.PRESETS = [
  { key: 'spin', name: 'SPIN IN', tip: S88L10n.t('ui-paint-move-from-far-away-spinning-to-land-tip'), set: () => ({ to: 1, dz: 2048, az: 720, n: 24, ease: 2 }) },
  { key: 'fly', name: 'FLY ACROSS', tip: S88L10n.t('ui-paint-move-from-off-the-left-edge-to-tip'), set: br => ({ x: br.ox - br.w, dx: PT.W + br.w, n: 24, ease: 3, trails: 6 }) },
  { key: 'tumble', name: 'TUMBLE', tip: S88L10n.t('ui-paint-move-head-over-heels-away-into-the-tip'), set: () => ({ dz: 1024, ax: 720, az: 90, n: 32, ease: 1 }) },
  { key: 'flip', name: 'CARD FLIP', tip: S88L10n.t('ui-paint-move-turned-over-about-its-upright-to-tip'), set: () => ({ ay: 180, n: 12, ease: 3 }) },
  { key: 'zoom', name: 'ZOOM AWAY', tip: S88L10n.t('ui-paint-move-into-the-distance-toward-the-middle-tip'), set: () => ({ dz: 3072, n: 24, ease: 1, trails: 64 }) },
  { key: 'revolve', name: 'REVOLVE', tip: S88L10n.t('ui-paint-move-a-whole-turn-about-its-upright-tip'), set: () => ({ ay: 360, n: 32, cyc: 1 }) },
  { key: 'spiral', name: 'SPIRAL', tip: S88L10n.t('ui-paint-move-sixteen-turning-steps-into-the-distance-tip'), set: () => ({ dz: 1024, az: 360, n: 16, still: 1 }) },
  { key: 'swoop', name: 'SWOOP IN', tip: S88L10n.t('ui-paint-move-in-from-the-far-right-turning-tip'), set: () => ({ to: 1, dx: PT.W, dy: -60, dz: 768, ay: 60, n: 24, ease: 2, trails: 4 }) },
];
MV.preset = i => {
  const k = clamp(i | 0, 0, MV.PRESETS.length - 1);
  MV.put(Object.assign({ dx: 0, dy: 0, dz: 0, ax: 0, ay: 0, az: 0, ease: 0, cyc: 0, trails: 0, still: 0, hold: 0, to: 0, eye: DV.EYE }, MV.PRESETS[k].set(PT.brush()), { pre: k }));
};
// ======================================================================= the tool
// MOVE: a press on the picture puts HERE; while it is held, the brush is shown there as it rests (facing the eye on the
// picture's plane, where the DVE's pose and a plain stamp are the same pixels). On release its command, not a stroke
PT.tool({ key: 'MOVE', name: 'FLY', icon: 'bullseye', order: 200, kind: 'click', cmd: 'paint.move.place', tip: S88L10n.t('ui-paint-move-press-on-the-picture-to-put-tip'),
  apply: (bm, pts, o) => { const p = pts[pts.length - 1]; if (p) R.stamp(bm, o.brush, p[0], p[1], o.mode, o.fg); } });
// ======================================================================= the commands
// (HERE and the ramp are where and in what colours, not the move: a ready-made move stays lit when they change)
const KEEP = ['x', 'y', 'ramp'];
/** @param {PaintMoveSetting} q @returns {CommandSpec} */
const setting = q => ({ id: 'paint.move.' + q.id, needs: () => q.when && !q.when() && q.key === 'ramp' ? ['paint.mode', { value: 0 }] : null, args: { value: 'int' }, label: q.label, noIcon: q.list ? 'a choice' : 'a number', tip: q.tip, writes: [],
  get: () => MV.get()[q.key], opts: q.list ? () => /** @type {string[]} */ (q.list).slice() : undefined, range: q.list ? undefined : { min: q.min, max: q.max, def: q.def },
  when: q.when ? () => !!(/** @type {() => boolean} */ (q.when))() : undefined, whyNot: q.whyNot,
  gen: (c, r) => q.when && !q.when() ? null : { value: q.min + rnd(r, q.max - q.min + 1) },
  run: (c, a) => { MV.put(Object.assign({ [q.key]: clamp(Math.round(+a.value || 0), q.min, q.max) }, KEEP.includes(q.key) ? {} : { pre: -1 })); } });
C.defs('vid', MV.SETTINGS.map(setting).concat([
  { id: 'paint.move.preset', args: { value: 'int' }, label: (c, a) => a.value == null ? S88L10n.t('command-paint-move-preset-label') : (MV.PRESETS[clamp(a.value | 0, 0, MV.PRESETS.length - 1)]).name, noIcon: 'its name',
    tip: (c, a) => a.value == null ? S88L10n.t('command-paint-move-preset-tip') : MV.PRESETS[clamp(a.value | 0, 0, MV.PRESETS.length - 1)].tip, writes: [],
    on: (c, a) => MV.pre() === (a.value | 0), get: () => MV.pre(), opts: () => MV.PRESETS.map(p => p.name), gen: (c, r) => ({ value: rnd(r, MV.PRESETS.length) }),
    run: (c, a) => { MV.preset(a.value | 0); } },
  { id: 'paint.move.place', args: { pts: 'list' }, copyKeys: 'lt', icon: 'bullseye', writes: [],
    gen: (c, r) => ({ pts: [[rnd(r, PT.W), rnd(r, PT.H)]] }),
    run: (c, a) => { const p = (Array.isArray(a.pts) ? a.pts : []).filter(q => Array.isArray(q) && q.length >= 2).pop(); if (!p) return;
      MV.put({ x: clamp(Math.round(+p[0] || 0), byKey.x.min, byKey.x.max), y: clamp(Math.round(+p[1] || 0), byKey.y.min, byKey.y.max) }); } },
  { id: 'paint.move.draw', args: {}, copyKeys: 'lt', icon: 'scene', writes: ['video'],
    when: c => !MV.plan(c.s).why, whyNot: c => MV.plan(c.s).why, gen: c => MV.plan(c.s).why ? null : {},
    run: c => { const px = MV.render(c.s); return px ? PT.putManyOps(c.s, PT.ui().slot, px) : []; } },
]));
})();
