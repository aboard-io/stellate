// STELLATE 88 core: PAINT, the VSE-88's paint program (docs/STELLATE88.md 43.18): its model and commands, no drawing
// (os/hires/pages/v-paint.js draws it, a view of VID). A picture is a slot of the clip memory: a clip's frames are its
// pages (an animation, a flipbook), its palette is the picture's 256 of 4,096, and index 0 is the key a KEY channel
// lets the picture under show through. So a picture is played by a channel's CLIP source as any clip is, layered,
// blended and wiped in the channel mixer, and counted against the clip memory.
// Each tool is a pure function of the pointer's points over the frame's pixels (apply(bm, pts, o), raster.js's
// bitmaps): the view previews it as the pointer moves, and the stroke is the command paint.stroke, which replays it on
// the frame and stores the frame: one undo step. A frame is kept in the song as its own string (clip.fd), so a stroke
// stores one frame, not the clip. Tools come from their own files (PT.tool({...}), the toolbox's order by `order`).
(function () {
'use strict';
const Host = window.S88Host;
const C = window.S88C;
const A = window.S88App;
const St = window.S88State;
const U = St.U;
const R = window.S88Raster;
const DV = window.S88Dve;
const vid = A.vid;
const PT = A.paint = /** @type {PaintApi} */ ({});
PT.W = vid.CW;
PT.H = vid.CH;
PT.FRAME_BYTES = PT.W * PT.H;
// ======================================================================= the paint program's state (the screen's, not the song's)
// slot: the clip slot painted; frame: its page shown; tool: the tool's key; fg, bg: the colours (a press with the
// other button draws in bg); brush: a built-in brush (BRUSHES), -1 the one picked up; mode: the draw mode; opt: each
// tool's own settings (opt[key]); zoom: the canvas magnified (1, 2, 4), zx, zy: its corner in picture pixels; guides:
// the TV's safe areas over the canvas; key: index 0 shown as a checker
/** @type {PaintUi} */
const SHAPE = { slot: 0, frame: 0, tool: 'DRAW', fg: 1, bg: 0, brush: 1, mode: 0, opt: {}, zoom: 1, zx: 0, zy: 0, guides: 0, key: 0, panel: '' };
St.SHAPE.paint = SHAPE;
const fresh = () => /** @type {PaintUi} */ (JSON.parse(JSON.stringify(SHAPE)));
if (!U.paint) U.paint = fresh();
PT.ui = () => U.paint || (U.paint = fresh());
const clamp = Host.clamp;
// ======================================================================= the palette a new picture starts with
// 0 black (the key), 1 white, then fourteen colours and a grey; 16..31 a grey ramp; 32..255 fourteen hues, sixteen
// shades each: dark to full in ten steps, then toward white in six (a run of the palette to shade and cycle with)
const HUES = [[15, 0, 0], [15, 5, 0], [15, 9, 0], [15, 13, 0], [12, 15, 0], [5, 15, 0], [0, 15, 4], [0, 15, 11], [0, 12, 15], [0, 6, 15], [3, 0, 15], [9, 0, 15], [15, 0, 15], [15, 0, 8]];
PT.defPal = () => {
  const p = [0x000, 0xFFF, 0xF00, 0x0F0, 0x00F, 0xFF0, 0x0FF, 0xF0F, 0xF80, 0x8F0, 0x08F, 0xF08, 0x80F, 0x0F8, 0x964, 0x888];
  for (let k = 0; k < 16; ++k) p.push(k * 0x111);
  for (const h of HUES) for (let k = 0; k < 16; ++k) {
    const g = h.map(v => k < 10 ? Math.round(v * (k + 1) / 10) : Math.round(v + (15 - v) * (k - 9) / 8));
    p.push((g[0] << 8) | (g[1] << 4) | g[2]);
  }
  return p;
};
// ======================================================================= the frames
// a slot's clip; its frame k as pixels (decoded once and kept while the song's copy of it is the same: never written
// to: a tool draws on a copy)
// The first eight addresses are also sprite sources. The rest share
// the scene address space with Motion, so skip gaps in the picker.
PT.addresses = s => Array.from({length:vid.CLIP_SLOTS},(_,k)=>k).concat(
  vid.clips(s).flatMap((c,k)=>c && k>=vid.CLIP_SLOTS?[k]:[]));
PT.clip = (s, slot) => vid.clips(s)[slot] || null;
/** @type {Map<number, { clip: VidClip, px: (Uint8Array | undefined)[], src: (string | undefined)[] }>} */
const cache = new Map();
PT.frameOf = (s, slot, k) => {
  const c = PT.clip(s, slot); if (!c || k < 0 || k >= c.n) return null;
  let e = cache.get(slot);
  // Keep the sprite bank and only the painting currently being edited.
  if (!e && slot>=vid.CLIP_SLOTS) {
    for (const id of cache.keys()) if (id>=vid.CLIP_SLOTS) cache.delete(id);
  }
  if (!e || e.clip !== c) {
    const old = e; e = { clip: c, px: [], src: [] }; cache.set(slot, e);
    if (old && c.fd) c.fd.forEach((f, j) => { if (old.src[j] === f) { /** @type {any} */ (e).px[j] = old.px[j]; /** @type {any} */ (e).src[j] = f; } });
  }
  if (!e.px[k]) {
    if (c.fd && c.fd.length) { e.px[k] = vid.frameFrom(c.fd[k] || ''); e.src[k] = c.fd[k]; }
    else (vid.clipFrames(c) || []).forEach((f, j) => { /** @type {any} */ (e).px[j] = f; });
  }
  return e.px[k] || null;
};
PT.frames = (s, slot) => { const c = PT.clip(s, slot); return c ? c.n : 0; };
// room in the clip memory for n more frames
PT.room = (s, n = 1) => vid.clipBytes(s) + n * PT.FRAME_BYTES <= vid.CLIP_RAM;
const blank = () => new Uint8Array(PT.FRAME_BYTES);
// the ops that store frame k of the slot as px: a new picture when the slot is empty (k 0), the clip turned to one
// string a frame the first time it is painted, a frame added when k is one past the end
PT.putOps = (s, slot, k, px) => {
  const c = PT.clip(s, slot), enc = vid.frameTo(px);
  if (!c) return k === 0 ? vid.clipOps(s, slot, { name: 'PICTURE ' + (slot + 1), n: 1, pal: PT.defPal(), data: '', fd: [enc] }) : [];
  if (k < 0 || k > c.n || k >= vid.CLIP_FRAMES) return [];
  if (!c.fd || c.fd.length !== c.n) {
    const fd = (vid.clipFrames(c) || []).map(vid.frameTo).slice(0, c.n); while (fd.length < c.n) fd.push(vid.frameTo(blank()));
    fd[k] = enc; return vid.clipOps(s, slot, Object.assign({}, c, { data: '', fd, n: fd.length }));
  }
  if (k < c.n) return c.fd[k] === enc ? [] : vid.setOps(s, ['clips', slot, 'fd', k], enc);
  return vid.then(s, vid.setOps(s, ['clips', slot, 'fd'], c.fd.concat([enc])), t => vid.setOps(t, ['clips', slot, 'n'], c.n + 1));
};
// frames as one op: the clip with frames put in place (MOVE, which draws in many at once). px: frame -> pixels
PT.putManyOps = (s, slot, px) => {
  const c = PT.clip(s, slot), keys = Object.keys(px).map(Number).sort((a, b) => a - b); if (!keys.length) return [];
  const base = c ? (c.fd && c.fd.length === c.n ? c.fd.slice() : (vid.clipFrames(c) || []).map(vid.frameTo)) : [];
  for (const k of keys) { if (k > base.length || k >= vid.CLIP_FRAMES) break; base[k] = vid.frameTo(px[k]); }
  const clip = c ? Object.assign({}, c, { data: '', fd: base, n: base.length }) : { name: 'PICTURE ' + (slot + 1), n: base.length, pal: PT.defPal(), data: '', fd: base };
  return vid.clipOps(s, slot, clip);
};
// ======================================================================= brushes and draw modes
// the built-in brushes: round 1, 2, 3, 5, 7, 9 and square 2, 4, 6, 8 (each a bitmap of 1 on key 0)
PT.BRUSHES = [['ROUND 1', 1, 0], ['ROUND 2', 2, 0], ['ROUND 3', 3, 0], ['ROUND 5', 5, 0], ['ROUND 7', 7, 0], ['ROUND 9', 9, 0], ['SQUARE 2', 2, 1], ['SQUARE 4', 4, 1], ['SQUARE 6', 6, 1], ['SQUARE 8', 8, 1]];
/** @type {RasterBrush[]} */
const made = [];
PT.builtin = i => made[i] || (made[i] = (PT.BRUSHES[i][2] ? R.square : R.round)(PT.BRUSHES[i][1]));
// the picked-up brush (the BRUSH tool's), kept for the session: a picture of its own, never in the song
/** @type {RasterBrush | null} */
PT.custom = null;
PT.brushFrames = [];
PT.setCustom = (br, frames) => { PT.brushFrames = frames || (br ? [br] : []); PT.custom = br; PT.ui().brush = br ? -1 : 1; };
PT.brush = () => { const u = PT.ui(); return u.brush < 0 && PT.custom ? PT.custom : PT.builtin(clamp(u.brush | 0, 0, PT.BRUSHES.length - 1)); };
// the draw modes (raster.js R.stamp): COLOUR (the brush's shape in the colour), MATTE (its own colours, its key out),
// REPLACE (all of it, the key too)
PT.MODES = ['COLOUR', 'MATTE', 'REPLACE'];
PT.modeName = () => PT.MODES[clamp(PT.ui().mode | 0, 0, PT.MODES.length - 1)];
// ======================================================================= the tools
/** @type {PaintTool[]} */
PT.tools = [];
PT.tool = t => {
  const at = PT.tools.findIndex(q => q.key === t.key);
  if (at >= 0) PT.tools[at] = t; else PT.tools.push(t);
  PT.tools.sort((a, b) => (a.order || 0) - (b.order || 0));
  return t;
};
PT.toolOf = key => PT.tools.find(t => t.key === key) || null;
// a tool's own settings (t.opts: { key, label, tip, def, max, min?, list? }: a number, or a choice by place in list):
// kept on the screen's state (U.paint.opt[tool][key]), given to the tool as o.opt, shown on the TOOL panel
PT.optsOf = key => { const t = PT.toolOf(key), own = (PT.ui().opt || {})[key] || {}, out = /** @type {Record<string, number>} */ ({}); for (const q of (t && t.opts) || []) out[q.key] = own[q.key] == null ? q.def : own[q.key]; return out; };
// the palette as the canvas shows it (a picture's own; the palette's file turns it round while CYCLE previews)
PT.palShown = c => c.pal;
// what a tool is given: the colour (bg with the other button), the brush and the mode, the raster, the palette, its
// own settings
PT.ctx = (s, a = {}) => {
  const u = PT.ui(), c = PT.clip(s, u.slot), key = String(a.tool || u.tool);
  const sequence = key === 'DRAW' && u.brush < 0 && PT.brushFrames.length > 1 ? PT.brushFrames : undefined;
  return { sequence, fg: a.fg == null ? u.fg : clamp(a.fg | 0, 0, 255), bg: u.bg, brush: PT.brush(), mode: PT.modeName(), R, DV, pal: c ? c.pal : PT.defPal(), opt: PT.optsOf(key), W: PT.W, H: PT.H, frame: u.frame };
};
// (a tool that draws nothing, the BRUSH's pick-up or MAGNIFY, names its own command: t.cmd, run on release with the
// points, { pts }; t.band: what the view draws while it is dragged, 'box' or 'line')
// A stencil follows palette indices across frames. Always consult the untouched frame,
// even when a single brush pass paints a pixel more than once.
PT.protect = (base, pixels) => {
  const stencil = PT.ui().stencil;
  if (!stencil?.length) return;
  const mask = new Uint8Array(256);
  for (const k of stencil) mask[k] = 1;
  if (!base) { if (mask[0]) pixels.fill(0); return; }
  for (let i = 0; i < pixels.length; i++) if (mask[base[i]]) pixels[i] = base[i];
};
// Replay a stroke on a copy. A fully protected stroke makes no undo entry.
PT.strokeOn = (s, a) => {
  const u = PT.ui(), t = PT.toolOf(String(a.tool || u.tool)), k = a.frame == null ? u.frame : a.frame | 0;
  if (!t) return null;
  const cur = PT.frameOf(s, u.slot, k) || (!PT.clip(s, u.slot) && k === 0 ? blank() : null); if (!cur) return null;
  const bm = { w: PT.W, h: PT.H, px: cur.slice() };
  if (!t.apply) return null;
  t.apply(bm, ptsOf(a.pts), PT.ctx(s, a));
  PT.protect(cur, bm.px);
  for (let i = 0; i < bm.px.length; ++i) if (bm.px[i] !== cur[i]) return bm.px;
  return null;
};
/** @param {unknown} p @returns {number[][]} */
// (a point's third number, the puffs a held AIRBRUSH sprayed there, is kept when there are any)
const ptsOf = p => (Array.isArray(p) ? p : []).filter(q => Array.isArray(q) && q.length >= 2).slice(0, 4096).map(q => { const xy = [clamp(Math.round(+q[0] || 0), -1024, 1024), clamp(Math.round(+q[1] || 0), -1024, 1024)], k = clamp(Math.round(+q[2] || 0), 0, 255); return k ? xy.concat([k]) : xy; });
// the two tools every paint program starts with (the rest: their own files, 43.18)
PT.tool({ key: 'DRAW', name: 'DRAW', icon: 'pencil', order: 10, kind: 'free', tip: 'Freehand: the brush drawn along the pointer',
  opts: [{ key: 'spacing', label: 'SPACING', tip: 'Distance in pixels between stamps', min: 1, max: 128, def: 1 },
    { key: 'back', label: 'BRUSH FRAMES', tip: 'Order of the poses in an animated brush', list: ['FORWARD', 'REVERSE', 'BOUNCE'], max: 2, def: 0 }],
  apply: (bm, pts, o) => {
    if (!pts.length) return;
    const brushes = o.sequence || [o.brush], n = brushes.length, spacing = Math.max(1, o.opt.spacing | 0);
    // Carry distance across pointer events. A joint shared by two segments counts only once.
    const trail = /** @type {PaintTrail} */ (o.trail || { travel: 0, stamps: 0 });
    const place = (/** @type {number} */ x, /** @type {number} */ y) => {
      if (trail.x != null && trail.y != null) {
        if (trail.x === x && trail.y === y) return;
        trail.travel += x === trail.x || y === trail.y ? 1 : Math.SQRT2;
        trail.x = x; trail.y = y;
        if (trail.travel < spacing) return;
        trail.travel %= spacing;
      } else { trail.x = x; trail.y = y; }
      const i = trail.stamps++;
      const k = o.opt.back === 1 ? n - 1 - i % n : o.opt.back === 2 && n > 1 ? n - 1 - Math.abs(n - 1 - i % (2 * n - 2)) : i % n;
      R.stamp(bm, brushes[k], x, y, o.mode, o.fg);
    };
    place(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; ++i) R.walk(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], place);
  } });
PT.tool({ key: 'FILL', name: 'FILL', icon: 'fill', order: 90, kind: 'click', tip: 'Fill the area of one colour you press on',
  apply: (bm, pts, o) => { const p = pts[pts.length - 1]; if (p) R.flood(bm, p[0], p[1], o.fg); } });
// ======================================================================= the panels
// the right side's panels below the colours, each another file's (the palette's editor, MOVE, the TV's): its key, its
// name and tip here, its drawing the screen's (V.paintPanels[key])
/** @type {PaintPanelSpec[]} */
PT.panels = [];
PT.panel = p => { const at = PT.panels.findIndex(q => q.key === p.key); if (at >= 0) PT.panels[at] = p; else PT.panels.push(p); PT.panels.sort((a, b) => (a.order || 0) - (b.order || 0)); return p; };
PT.panel({ key: 'TOOL', name: 'TOOL', tip: 'The tool\'s own settings', order: 0 });
// ======================================================================= the commands
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const beatSlot = (/** @type {CommandArgs} */ a) => a.slot == null ? PT.ui().slot : a.slot | 0;
const has = (/** @type {CommandCtx} */ c) => !!PT.clip(c.s, PT.ui().slot);
const nFrames = (/** @type {CommandCtx} */ c) => PT.frames(c.s, PT.ui().slot);
const optSpec = (/** @type {unknown} */ k) => { const t = PT.toolOf(PT.ui().tool); return ((t && t.opts) || []).find(q => q.key === k) || null; };
const frameRoom = (/** @type {CommandCtx} */ c) => nFrames(c)<vid.CLIP_FRAMES && (PT.ui().slot>=vid.CLIP_SLOTS || PT.room(c.s));
function selectPainting(/** @type {number} */ slot) {
  const u=PT.ui();
  PT.move.playing=false;
  if (slot!==u.slot) { u.stencil=[]; PT.cycleUi().ramp=0; }
  u.slot=slot; u.frame=0;
}
// An undo, removal or song change can retire the open picture.
window.S88Doc.listeners.push(()=>{
  const u=U.paint;
  if (u && u.slot>=vid.CLIP_SLOTS && !PT.clip(window.S88.song,u.slot)) selectPainting(0);
});
const painting = () => !vid.ui().full && (U.lo?.on ? U.lo.view?.vid === 'paint' : vid.VIEWS[vid.ui().view] === 'PAINT');
PT.beatLabels = ['FREE', '1 BEAT', ...Array.from({ length: 15 }, (_, k) => (k + 2) + ' BEATS')];
C.defs('vid', [
  { id: 'paint.focus', args: {}, keys: ['v'], label: 'CANVAS', icon: 'full', tip: 'Hide the tools or bring them back', when: painting, gen: () => null,
    on: () => !!PT.ui().focus, run: () => { const u = PT.ui(); u.focus = !u.focus; } },
  { id: 'paint.exchange', args: {}, keys: ['x'], shadows: ['keys.octUp'], label: 'SWAP INKS', noIcon: 'two swatches',
    tip: 'Exchange the drawing and background colours', when: painting, gen: () => ({}),
    run: () => { const u = PT.ui(); [u.fg, u.bg] = [u.bg, u.fg]; } },
  { id: 'paint.pickup', args: {}, keys: ['b'], label: 'PICK UP', icon: 'pickup', tip: 'Drag over a shape to use it as a brush',
    when: painting, gen: () => ({}), run: () => { const u = PT.ui(); u.tool = 'BRUSH'; u.panel = 'TOOL'; } },
  { id: 'paint.step', args: { d: 'int' }, keys: ['[', ']'], keyArgs: (c, key) => ({ d: key === '[' ? -1 : 1 }),
    label: (c, a) => a.d < 0 ? 'PREVIOUS FRAME' : 'NEXT FRAME', icon: (c, a) => a.d < 0 ? 'left' : 'right',
    tip: (c, a) => a.d < 0 ? 'Go back one frame' : 'Go forward one frame', when: c => painting() && nFrames(c) > 1,
    whyNot: 'Add another frame first', needs: c => nFrames(c) > 1 ? null : ['paint.addFrame', {}],
    gen: (c, r) => nFrames(c) > 1 ? { d: r() < 0.5 ? 1 : -1 } : null,
    run: (c, a) => C.exec('paint.frame', { value: (PT.ui().frame + nFrames(c) + Math.sign(a.d)) % nFrames(c) }) },
  { id: 'paint.onion', args: {}, label: 'ONION', noIcon: 'a switch', tip: 'See changes from the previous frame in blue and the next in pink. The first and last frames join.',
    gen: () => ({}), on: () => !!PT.ui().onion, run: () => { const u = PT.ui(); u.onion = !u.onion; } },
  { id: 'paint.beats', args: { value: 'int', slot: 'int?' }, label: 'LOOP', noIcon: 'a choice', tip: 'How many beats the picture lasts. FREE follows the video clock.',
    when: (c, a) => !!PT.clip(c.s, beatSlot(a)), whyNot: 'Draw a picture first', needs: c => has(c) ? null : ['paint.stroke', { pts: [[12, 12]] }],
    get: (c, a) => PT.clip(c.s, beatSlot(a))?.beats || 0, opts: () => PT.beatLabels, gen: (c, r) => has(c) ? { value: rnd(r, 17) } : null,
    run: (c, a) => vid.setOps(c.s, ['clips', beatSlot(a), 'beats'], clamp(a.value | 0, 0, 16)) },
  { id: 'paint.air', args: { ch: 'int' }, label: (c, a) => 'SET LAYER ' + (a.ch + 1), short: (c, a) => String(a.ch + 1), noIcon: 'channel number',
    tip: (c, a) => 'Make this painting the default on layer ' + (a.ch + 1) + ' and show the full loop',
    when: (c, a) => has(c) && a.ch >= 0 && a.ch < 4 && A.motion.slotScene(c.s, PT.ui().slot) < 0,
    whyNot: c => has(c) ? 'A Motion scene plays in this slot. Choose a different slot for the animation.' : 'Draw a picture first',
    needs: c => has(c) ? null : ['paint.stroke', { pts: [[12, 12]] }],
    on: (c, a) => { const ch = vid.chan(c.s, a.ch); return ch.gen === 'CLIP' && ch.clip === PT.ui().slot && !!ch.fader && !ch.mute; },
    gen: (c, r) => has(c) ? { ch: rnd(r, 4) } : null,
    run: (c, a) => {
      const k = vid.knobs(c.s, a.ch).slice(); k[5] = k[6] = k[7] = 0;
      const ch = { ...vid.chan(c.s, a.ch), gen: 'CLIP', clip: PT.ui().slot, mute: 0, fader: 255, speed: 64, loopA: 0, loopB: 0, ping: 0, k };
      vid.ui().sel = a.ch;
      return vid.setOps(c.s, ['channels', a.ch], ch);
    } },
  { id:'paint.new',args:{copy:'int?'},label:'NEW PAINTING',icon:'plus',
    tip:(c,a)=>a.copy?'Copy all frames and colours into a new painting':'Make an independent painting for the sequence',
    when:(c,a)=>!a.copy || has(c),whyNot:'Draw a picture before copying it',gen:()=>({}),
    run:(c,a)=>{
      const slot=vid.nextPicture(c.s), source=a.copy && PT.clip(c.s,PT.ui().slot);
      const name=vid.pictureName(c.s,source?source.name:undefined);
      const clip=source ? {...source,name} :
        {name,n:1,pal:PT.defPal(),data:'',fd:[vid.frameTo(blank())]};
      selectPainting(slot);
      return vid.clipOps(c.s,slot,clip);
    } },
  { id:'paint.slot',args:{value:'int'},label:'PICTURE',noIcon:'a choice',tip:'Choose a painting or a sprite slot',
    on:(c,a)=>PT.ui().slot===PT.addresses(c.s)[a.value],
    get:c=>PT.addresses(c.s).indexOf(PT.ui().slot),
    opts:c=>PT.addresses(c.s).map(k=>k<vid.CLIP_SLOTS?'SLOT '+(k+1)+(PT.clip(c.s,k)?'  '+PT.clip(c.s,k)?.name:''):PT.clip(c.s,k)?.name || 'PAINT'),
    gen:(c,r)=>({value:rnd(r,PT.addresses(c.s).length)}),
    run:(c,a)=>{const slot=PT.addresses(c.s)[a.value]; if (slot!=null) selectPainting(slot);} },
  { id: 'paint.frame', needs: c => nFrames(c) > 1 ? null : ['paint.addFrame', {}], args: { value: 'int' }, label: 'FRAME', noIcon: 'a number', tip: 'The frame of the picture shown and painted on',
    get: () => PT.ui().frame | 0, range: { min: 0, max: vid.CLIP_FRAMES - 1 }, when: c => nFrames(c) > 1, whyNot: 'The picture has one frame. + FRAME makes another',
    gen: (c, r) => nFrames(c) > 1 ? { value: rnd(r, nFrames(c)) } : null, run: (c, a) => { PT.move.playing = false; PT.ui().frame = clamp(a.value | 0, 0, Math.max(0, nFrames(c) - 1)); } },
  { id: 'paint.addFrame', args: {}, label: 'ADD A FRAME', short: '+ FRAME', icon: 'plus', tip: 'A copy of this frame after it: the next page of the animation',
    when: c => has(c) && frameRoom(c), whyNot: c => !has(c) ? 'Paint something first' : nFrames(c) >= vid.CLIP_FRAMES ? 'A picture has 64 frames at most' : 'The clip memory is full',
    gen: c => has(c) && frameRoom(c) ? {} : null,
    run: c => { const u = PT.ui(), cl = /** @type {VidClip} */ (PT.clip(c.s, u.slot)), cur = PT.frameOf(c.s, u.slot, u.frame) || blank();
      const fd = cl.fd && cl.fd.length === cl.n ? cl.fd.slice() : (vid.clipFrames(cl) || []).map(vid.frameTo); fd.splice(u.frame + 1, 0, vid.frameTo(cur)); u.frame++;
      return vid.clipOps(c.s, u.slot, Object.assign({}, cl, { data: '', fd, n: fd.length })); } },
  { id: 'paint.delFrame', args: {}, label: 'REMOVE THIS FRAME', short: '- FRAME', icon: 'trash', tip: 'Take this frame out of the picture',
    when: c => nFrames(c) > 1, whyNot: 'The picture\'s last frame stays. CLEAR empties it', gen: c => nFrames(c) > 1 ? {} : null,
    run: c => { const u = PT.ui(), cl = /** @type {VidClip} */ (PT.clip(c.s, u.slot)), fd = cl.fd && cl.fd.length === cl.n ? cl.fd.slice() : (vid.clipFrames(cl) || []).map(vid.frameTo);
      fd.splice(u.frame, 1); const k = u.frame; u.frame = Math.min(k, fd.length - 1);
      return vid.clipOps(c.s, u.slot, Object.assign({}, cl, { data: '', fd, n: fd.length })); } },
  { id: 'paint.clear', args: {}, label: 'CLEAR THE FRAME', short: 'CLEAR', icon: 'del', tip: 'The frame filled with the background colour',
    when: c => has(c) || PT.room(c.s), whyNot: 'The clip memory is full', gen: () => ({}),
    run: c => { const u = PT.ui(), px = new Uint8Array(PT.FRAME_BYTES).fill(u.bg & 255); PT.protect(PT.frameOf(c.s, u.slot, u.frame), px); return PT.putOps(c.s, u.slot, has(c) ? u.frame : 0, px); } },
  { id: 'paint.tool', args: { key: 'str' }, label: (c, a) => { const t = PT.toolOf(String(a.key)); return t ? t.name : 'A TOOL'; }, icon: (c, a) => { const t = PT.toolOf(String(a.key)); return t ? t.icon : 'pencil'; },
    tip: (c, a) => { const t = PT.toolOf(String(a.key)); return t ? t.tip : 'Choose a tool'; }, on: (c, a) => PT.ui().tool === a.key,
    when: (c, a) => !!PT.toolOf(String(a.key)), gen: (c, r) => PT.tools.length ? { key: PT.tools[rnd(r, PT.tools.length)].key } : null,
    run: (c, a) => { PT.ui().tool = String(a.key); } },
  { id: 'paint.protect', args: {}, label: 'PROTECT', noIcon: 'a palette switch', tip: 'Keep pixels of the selected colour when you paint. Press again to release that colour.',
    on: () => !!PT.ui().stencil?.includes(PT.ui().fg), gen: () => ({}),
    run: () => { const u = PT.ui(), list = u.stencil || []; u.stencil = list.includes(u.fg) ? list.filter(k => k !== u.fg) : list.concat(u.fg); } },
  { id: 'paint.invertMask', args: {}, label: 'INVERT', noIcon: 'a palette switch', tip: 'Swap protected and paintable colours',
    gen: () => ({}), run: () => { const u = PT.ui(), old = new Set(u.stencil); u.stencil = Array.from({ length: 256 }, (_, k) => k).filter(k => !old.has(k)); } },
  { id: 'paint.freeMask', args: {}, label: 'FREE ALL', noIcon: 'a palette switch', tip: 'Release all protected colours',
    gen: () => ({}), run: () => { PT.ui().stencil = []; } },
  { id: 'paint.fg', args: { value: 'int' }, label: 'COLOUR', noIcon: 'a swatch', tip: 'The colour you draw in', get: () => PT.ui().fg | 0, range: { min: 0, max: 255 },
    gen: (c, r) => ({ value: rnd(r, 256) }), run: (c, a) => { PT.ui().fg = clamp(a.value | 0, 0, 255); } },
  { id: 'paint.bg', args: { value: 'int' }, label: 'BACKGROUND', noIcon: 'a swatch', tip: 'The colour the other button draws in, and CLEAR fills with', get: () => PT.ui().bg | 0, range: { min: 0, max: 255 },
    gen: (c, r) => ({ value: rnd(r, 256) }), run: (c, a) => { PT.ui().bg = clamp(a.value | 0, 0, 255); } },
  { id: 'paint.brush', args: { value: 'int' }, label: (c, a) => a.value != null && a.value < 0 ? 'YOUR BRUSH' : 'BRUSH', noIcon: 'a picture of the brush',
    tip: (c, a) => a.value != null && a.value < 0 ? 'The brush you picked up' : 'A brush: ' + (PT.BRUSHES[clamp(a.value | 0, 0, PT.BRUSHES.length - 1)] || ['ROUND 1'])[0].toLowerCase(),
    on: (c, a) => PT.ui().brush === (a.value | 0), when: (c, a) => (a.value | 0) >= 0 || !!PT.custom, whyNot: 'Pick a brush up first, with BRUSH',
    gen: (c, r) => ({ value: rnd(r, PT.BRUSHES.length) }), run: (c, a) => { PT.ui().brush = clamp(a.value | 0, -1, PT.BRUSHES.length - 1); } },
  { id: 'paint.mode', args: { value: 'int' }, label: 'DRAW MODE', noIcon: 'a choice', tip: 'The brush in the colour, in its own colours, or all of it',
    get: () => PT.ui().mode | 0, opts: () => PT.MODES.slice(), gen: (c, r) => ({ value: rnd(r, PT.MODES.length) }), run: (c, a) => { PT.ui().mode = clamp(a.value | 0, 0, PT.MODES.length - 1); } },
  { id: 'paint.panel', args: { key: 'str' }, label: (c, a) => { const p = PT.panels.find(q => q.key === a.key); return p ? p.name : 'A PANEL'; }, noIcon: 'its name',
    tip: (c, a) => { const p = PT.panels.find(q => q.key === a.key); return p ? p.tip : 'What the panel under the colours shows'; }, on: (c, a) => PT.ui().panel === a.key,
    when: (c, a) => PT.panels.some(q => q.key === a.key), gen: (c, r) => PT.panels.length ? { key: PT.panels[rnd(r, PT.panels.length)].key } : null, run: (c, a) => { PT.ui().panel = String(a.key); PT.cycleUi().ramp = 0; } },
  { id: 'paint.opt', needs: () => { const t = PT.toolOf(PT.ui().tool), w = PT.tools.find(q => (q.opts || []).length); return (t && (t.opts || []).length) || !w ? null : ['paint.tool', { key: w.key }]; }, args: { key: 'str', value: 'int' }, label: (c, a) => { const q = optSpec(a.key); return q ? q.label : 'A SETTING'; }, noIcon: 'a number or a choice',
    tip: (c, a) => { const q = optSpec(a.key); return q ? q.tip : 'A setting of the tool'; }, when: (c, a) => !!optSpec(a.key),
    get: (c, a) => PT.optsOf(PT.ui().tool)[String(a.key)] | 0, opts: (c, a) => { const q = optSpec(a.key); return q && q.list ? q.list.slice() : []; },
    gen: (c, r) => { const l = (PT.toolOf(PT.ui().tool) || { opts: [] }).opts || []; if (!l.length) return null; const q = l[rnd(r, l.length)]; return { key: q.key, value: q.list ? rnd(r, q.list.length) : (q.min || 0) + rnd(r, q.max - (q.min || 0) + 1) }; },
    run: (c, a) => { const q = optSpec(a.key); if (!q) return; const u = PT.ui(), o = u.opt[u.tool] = Object.assign({}, u.opt[u.tool] || {}); o[q.key] = clamp(a.value | 0, q.min || 0, q.list ? q.list.length - 1 : q.max); } },
  { id: 'paint.stroke', args: { pts: 'list', tool: 'str?', fg: 'int?', frame: 'int?' }, label: 'PAINT', icon: 'pencil', tip: 'Draw on the picture with the tool',
    when: c => has(c) || PT.room(c.s), whyNot: 'The clip memory is full',
    gen: (c, r) => ({ pts: [0, 1, 2].slice(0, 1 + rnd(r, 3)).map(() => [rnd(r, PT.W), rnd(r, PT.H)]) }),
    run: (c, a) => { const px = PT.strokeOn(c.s, a); if (!px) return []; const u = PT.ui(); return PT.putOps(c.s, u.slot, has(c) ? (a.frame == null ? u.frame : a.frame | 0) : 0, px); } },
]);
})();
