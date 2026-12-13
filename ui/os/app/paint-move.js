// STELLATE 88 core: PAINT's MOVE (docs/STELLATE88.md 43.18), the animation requester of the 1988 paint programs and the
// broadcast DVE's move: the brush flown from HERE (X, Y) by DX, DY and DZ and turned TURN X, TURN Y and TURN Z degrees
// over STEPS frames, evenly or eased, with TRAILS (the steps before each drawn with it), STILL (every step in one frame)
// and a RAMP (step k in the colour k along a run of the palette, so colour cycling makes the trail run). The poses and
// the pixels are the DVE's (os/app/dve.js, pinned by tests/paint.test.mjs); TO HERE runs the same move backwards, so
// the brush comes from far away and lands at HERE. The settings are the screen's (U.paint.opt.MOVE). DRAW THE MOVE draws
// it into the slot's frames from the one shown on, adding the frames it needs (copies of the picture's last), as one
// command and one undo step. The MOVE tool puts HERE with a press; the view draws every step's outline over the canvas
// while the panel is open, and PLAY flips through the frames (os/hires/pages/v-paint-move.js). No drawing here.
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
  { key: 'x', id: 'x', label: 'X', tip: 'Where the move starts across the picture, or lands with TO HERE', min: -PT.W, max: 2 * PT.W - 1, def: PT.W >> 1 },
  { key: 'y', id: 'y', label: 'Y', tip: 'Where the move starts down the picture, or lands with TO HERE', min: -PT.H, max: 2 * PT.H - 1, def: PT.H >> 1 },
  { key: 'dx', id: 'dx', label: 'DX', tip: 'How far the move goes across, in pixels', min: -1024, max: 1024, def: 0 },
  { key: 'dy', id: 'dy', label: 'DY', tip: 'How far the move goes down, in pixels', min: -1024, max: 1024, def: 0 },
  { key: 'dz', id: 'dz', label: 'DZ', tip: 'How far the move goes into the picture. Below 0 it comes toward you', min: -1024, max: 4096, def: 2048 },
  { key: 'ax', id: 'turnX', label: 'TURN X', tip: 'Degrees it turns about the across axis, its top tipping toward you', min: -3600, max: 3600, def: 0 },
  { key: 'ay', id: 'turnY', label: 'TURN Y', tip: 'Degrees it turns about the upright axis, its right side toward you', min: -3600, max: 3600, def: 0 },
  { key: 'az', id: 'turnZ', label: 'TURN Z', tip: 'Degrees it spins in its own plane, clockwise', min: -3600, max: 3600, def: 720 },
  { key: 'n', id: 'steps', label: 'STEPS', tip: 'Steps in the move, a frame each (STILL puts them all in one)', min: 1, max: 64, def: 24 },
  { key: 'ease', id: 'ease', label: 'EASE', tip: 'How the steps are spaced: evenly, slow away, slow to a stop, or both', list: DV.EASES, min: 0, max: 3, def: 2 },
  { key: 'cyc', id: 'cyclic', label: 'CYCLIC', tip: 'The last step one short of the end, so the frames loop without a seam', list: OFFON, min: 0, max: 1, def: 0 },
  { key: 'trails', id: 'trails', label: 'TRAILS', tip: 'How many steps before each one are drawn with it (64 is every one)', min: 0, max: 64, def: 0,
    when: () => !MV.get().still, whyNot: 'STILL draws every step into one frame already' },
  { key: 'hold', id: 'hold', label: 'HOLD', tip: 'Frames after the last step with the brush at rest where it ends, its trail gone', min: 0, max: 63, def: 0,
    when: () => !MV.get().still, whyNot: 'STILL draws every step into one frame' },
  { key: 'still', id: 'still', label: 'STILL', tip: 'Every step drawn into this frame, a trail on a still picture', list: OFFON, min: 0, max: 1, def: 0 },
  { key: 'ramp', id: 'ramp', label: 'RAMP', tip: 'A run of this many colours from the colour, a step each (0 is off)', min: 0, max: 32, def: 0,
    when: () => PT.modeName() === 'COLOUR', whyNot: 'A ramp colours the brush\'s shape. Choose DRAW MODE COLOUR' },
  { key: 'eye', id: 'eye', label: 'EYE', tip: 'How far the eye is from the picture. Nearer, the perspective is deeper', min: 64, max: 1024, def: DV.EYE },
  { key: 'to', id: 'way', label: 'DIRECTION', tip: 'From HERE along the move, or the move backwards to land at HERE', list: ['FROM HERE', 'TO HERE'], min: 0, max: 1, def: 1 },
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
  const why = end > vid.CLIP_FRAMES ? 'A picture has ' + vid.CLIP_FRAMES + ' frames at most, and this move would end on frame ' + end
    : u.slot<vid.CLIP_SLOTS && add && !PT.room(s, add) ? 'The clip memory has room for ' + free + ' more frame' + (free === 1 ? '' : 's') + ', and this move needs ' + add : '';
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
  { key: 'spin', name: 'SPIN IN', tip: 'From far away, spinning, to land at HERE and stop', set: () => ({ to: 1, dz: 2048, az: 720, n: 24, ease: 2 }) },
  { key: 'fly', name: 'FLY ACROSS', tip: 'From off the left edge to off the right, with a trail', set: br => ({ x: br.ox - br.w, dx: PT.W + br.w, n: 24, ease: 3, trails: 6 }) },
  { key: 'tumble', name: 'TUMBLE', tip: 'Head over heels away into the distance, quicker as it goes', set: () => ({ dz: 1024, ax: 720, az: 90, n: 32, ease: 1 }) },
  { key: 'flip', name: 'CARD FLIP', tip: 'Turned over about its upright, to show its back (mirrored)', set: () => ({ ay: 180, n: 12, ease: 3 }) },
  { key: 'zoom', name: 'ZOOM AWAY', tip: 'Into the distance toward the middle, every step left behind', set: () => ({ dz: 3072, n: 24, ease: 1, trails: 64 }) },
  { key: 'revolve', name: 'REVOLVE', tip: 'A whole turn about its upright that loops without a seam', set: () => ({ ay: 360, n: 32, cyc: 1 }) },
  { key: 'spiral', name: 'SPIRAL', tip: 'Sixteen turning steps into the distance, all in this frame', set: () => ({ dz: 1024, az: 360, n: 16, still: 1 }) },
  { key: 'swoop', name: 'SWOOP IN', tip: 'In from the far right, turning to face you, to land at HERE', set: () => ({ to: 1, dx: PT.W, dy: -60, dz: 768, ay: 60, n: 24, ease: 2, trails: 4 }) },
];
MV.preset = i => {
  const k = clamp(i | 0, 0, MV.PRESETS.length - 1);
  MV.put(Object.assign({ dx: 0, dy: 0, dz: 0, ax: 0, ay: 0, az: 0, ease: 0, cyc: 0, trails: 0, still: 0, hold: 0, to: 0, eye: DV.EYE }, MV.PRESETS[k].set(PT.brush()), { pre: k }));
};
// PLAY: the picture's frames flipped through on the canvas (the view turns them, at the video's frame rate)
MV.playing = false;
// ======================================================================= the tool, the panel
// MOVE: a press on the picture puts HERE; while it is held, the brush is shown there as it rests (facing the eye on the
// picture's plane, where the DVE's pose and a plain stamp are the same pixels). On release its command, not a stroke
PT.tool({ key: 'MOVE', name: 'FLY', icon: 'bullseye', order: 200, kind: 'click', cmd: 'paint.move.place', tip: 'Press on the picture to put HERE, where the move starts or lands',
  apply: (bm, pts, o) => { const p = pts[pts.length - 1]; if (p) R.stamp(bm, o.brush, p[0], p[1], o.mode, o.fg); } });
// (FLY: it was MOVE, which MOTION is: MOTION moves a shape or a channel as the song plays, FLY paints the brush flown into
// the picture's frames)
PT.panel({ key: 'MOVE', name: 'FLY', tip: 'The brush flown and turned over the frames, with trails', order: 30 });
// choosing the tool shows its panel (the outlines, and the settings it places)
C.watchers.push((id, a) => { if (id === 'paint.tool' && a && a.key === 'MOVE') PT.ui().panel = 'MOVE'; });
// ======================================================================= the commands
const slotFrames = (/** @type {CommandCtx} */ c) => PT.frames(c.s, PT.ui().slot);
// (HERE and the ramp are where and in what colours, not the move: a ready-made move stays lit when they change)
const KEEP = ['x', 'y', 'ramp'];
/** @param {PaintMoveSetting} q @returns {CommandSpec} */
const setting = q => ({ id: 'paint.move.' + q.id, needs: () => q.when && !q.when() && q.key === 'ramp' ? ['paint.mode', { value: 0 }] : null, args: { value: 'int' }, label: q.label, noIcon: q.list ? 'a choice' : 'a number', tip: q.tip, writes: [],
  get: () => MV.get()[q.key], opts: q.list ? () => /** @type {string[]} */ (q.list).slice() : undefined, range: q.list ? undefined : { min: q.min, max: q.max, def: q.def },
  when: q.when ? () => !!(/** @type {() => boolean} */ (q.when))() : undefined, whyNot: q.whyNot,
  gen: (c, r) => q.when && !q.when() ? null : { value: q.min + rnd(r, q.max - q.min + 1) },
  run: (c, a) => { MV.put(Object.assign({ [q.key]: clamp(Math.round(+a.value || 0), q.min, q.max) }, KEEP.includes(q.key) ? {} : { pre: -1 })); } });
C.defs('vid', MV.SETTINGS.map(setting).concat([
  { id: 'paint.move.preset', args: { value: 'int' }, label: (c, a) => a.value == null ? 'A READY-MADE MOVE' : (MV.PRESETS[clamp(a.value | 0, 0, MV.PRESETS.length - 1)]).name, noIcon: 'its name',
    tip: (c, a) => a.value == null ? 'A ready-made move to start from' : MV.PRESETS[clamp(a.value | 0, 0, MV.PRESETS.length - 1)].tip, writes: [],
    on: (c, a) => MV.pre() === (a.value | 0), get: () => MV.pre(), opts: () => MV.PRESETS.map(p => p.name), gen: (c, r) => ({ value: rnd(r, MV.PRESETS.length) }),
    run: (c, a) => { MV.preset(a.value | 0); } },
  { id: 'paint.move.place', args: { pts: 'list' }, label: 'PUT HERE', icon: 'bullseye', tip: 'HERE, where the move starts or lands, put at a press on the picture', writes: [],
    gen: (c, r) => ({ pts: [[rnd(r, PT.W), rnd(r, PT.H)]] }),
    run: (c, a) => { const p = (Array.isArray(a.pts) ? a.pts : []).filter(q => Array.isArray(q) && q.length >= 2).pop(); if (!p) return;
      MV.put({ x: clamp(Math.round(+p[0] || 0), byKey.x.min, byKey.x.max), y: clamp(Math.round(+p[1] || 0), byKey.y.min, byKey.y.max) }); } },
  { id: 'paint.move.draw', args: {}, label: 'DRAW THE FLY', icon: 'scene', tip: 'The brush drawn at every step of the fly, a frame a step from this one', writes: ['video'],
    when: c => !MV.plan(c.s).why, whyNot: c => MV.plan(c.s).why, gen: c => MV.plan(c.s).why ? null : {},
    run: c => { const px = MV.render(c.s); return px ? PT.putManyOps(c.s, PT.ui().slot, px) : []; } },
  { id: 'paint.move.play', needs: c => MV.playing || slotFrames(c) > 1 ? null : ['paint.addFrame', {}], args: {}, label: 'PLAY THE FRAMES', short: 'PLAY', icon: () => MV.playing ? 'stop' : 'play', tip: 'The picture\'s frames flipped through at the chosen beat length or the video frame rate', writes: [],
    on: () => MV.playing, when: c => MV.playing || slotFrames(c) > 1, whyNot: 'The picture has one frame. DRAW THE MOVE makes more',
    gen: c => MV.playing || slotFrames(c) > 1 ? {} : null, run: () => { MV.playing = !MV.playing; MV.playPanel = PT.ui().panel; } },
]));
})();
