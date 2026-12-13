// STELLATE 88 page: VID's PAINT view (docs/STELLATE88.md 43.18), the paint program's screen in the manner of 1988: the
// picture big on the left (where VID shows its picture), the toolbox down the right. The canvas is the frame painted,
// its palette's colours; a stroke is previewed as the pointer moves (the tool run on a copy) and stored on release as
// one command, paint.stroke, which replays it (os/app/paint.js). The other button draws in the background colour. The
// right: the picture (its slot, its frames), the tools (PT.tools, each file's own), the brushes and the draw mode, the
// colours (FG over BG, the palette 32 a row; the other button sets BG), then the panel chosen among the ones other
// files add (V.paintPanels: the palette's editor, MOVE, the TV's guides ...). Things drawn over the canvas (the safe
// areas, a grid) are V.paintOverlays'. Called by v-vid.js for VID's view 8.
(function () {
'use strict';
const M = window.S88, G = window.S88G, K = window.S88K, V = window.S88V, C = window.S88C;
const A = window.S88App, PT = A.paint, vid = A.vid;
/** @type {Record<string, (x: number, y: number, w: number, h: number) => void>} */
V.paintPanels = V.paintPanels || {}; // (key -> its drawing; the panel itself, its name and tip, is the core's: PT.panel)
/** @type {PaintOverlay[]} */
V.paintOverlays = V.paintOverlays || [];
// ======================================================================= the canvas
/** @type {RgbaCanvas | null} */ let cvs = null;
// (what the canvas shows: the pixels, the palette, the key, and the stroke's count of changes, since a stroke draws
// into the same pixels every move, so the same pixels are not the same picture)
/** @type {{ prev?: Uint8Array | null, next?: Uint8Array | null, px: Uint8Array | null, pal: number[] | null, key: number, n: number }} */ let shown = { px: null, pal: null, key: -1, n: -1 };
const rgba = new Uint8ClampedArray(PT.W * PT.H * 4), rgba32 = new Uint32Array(rgba.buffer);
let owed = false; // (colours made that the canvas has not been given yet)
// the stroke under way: the frame as it was, the preview, the points, the tool and the colour
// (n counts the changes made to the preview, each one shown at the next frame)
/** @type {{ base: Uint8Array, trail: PaintTrail, bm: RasterBitmap, pts: number[][], tool: PaintTool, fg: number, frame: number, slot: number, rest: number, n: number } | null} */ let stroke = null;
// the palette's 12-bit colours as RGBA words (little-endian: R first)
const lutOf = (/** @type {number[]} */ pal) => Uint32Array.from({ length: 256 }, (_, k) => { const c = pal[k] | 0; return (0xFF000000 | (((c & 15) * 17) << 16) | ((((c >> 4) & 15) * 17) << 8) | (((c >> 8) & 15) * 17)) >>> 0; });
/** @param {Uint8Array} px @param {number[]} pal @param {boolean} key @param {number} n */
function refresh(px, pal, key, n) {
  const u = PT.ui(), count = PT.frames(M.song, u.slot);
  const ghost = (/** @type {number} */ offset) => u.onion && !PT.move.playing && count > 1 ? PT.frameOf(M.song, u.slot, (u.frame + offset + count) % count) : null;
  const prev = ghost(-1), next = count > 2 ? ghost(1) : null;
  if (shown.prev !== prev || shown.next !== next || shown.px !== px || shown.pal !== pal || shown.key !== (key ? 1 : 0) || shown.n !== n) {
    if (stroke) PT.protect(stroke.base, px);
    const lut = lutOf(pal);
    if (key) for (let i = 0; i < px.length; ++i) rgba32[i] = px[i] ? lut[px[i]] : ((((i % PT.W) >> 3) + ((i / PT.W | 0) >> 3)) & 1 ? 0xFF555555 : 0xFF333333) >>> 0;
    else for (let i = 0; i < px.length; ++i) rgba32[i] = lut[px[i]];
    // Tint neighbouring silhouettes only on the display. Both the brush and colour picker see the original indices.
    if (prev) for (let i = 0; i < px.length; i++) {
      const a = prev[i] && prev[i] !== px[i], b = next && next[i] && next[i] !== px[i];
      if (!a && !b) continue;
      const tint = a && b ? 0xFFFAAECE : a ? 0xFFFFBA44 : 0xFF9665FF;
      rgba32[i] = 0xFF000000 | (((rgba32[i] & 0xFEFEFE) + (tint & 0xFEFEFE)) >>> 1);
    }
    shown = { px, pal, key: key ? 1 : 0, n, prev, next }; owed = true;
  }
  if (!cvs) cvs = G.rgbaCanvas(PT.W, PT.H);
  if (cvs && owed) { cvs.put(rgba); owed = false; }
}
// the canvas's colours as last made (the tests': what a stroke under way shows)
V.paintShown = () => rgba;
// the view of the canvas on the screen: where, how big a picture pixel is, the corner shown (magnified)
/** @param {number} x @param {number} y @param {number} w @param {number} h @returns {PaintView} */
function viewOf(x, y, w, h) {
  const u = PT.ui(), z = [1, 2, 4].includes(u.zoom) ? u.zoom : 1, sc = Math.min(w / PT.W, h / PT.H) * z, vw = Math.round(PT.W / z), vh = Math.round(PT.H / z);
  u.zx = Math.max(0, Math.min(PT.W - vw, u.zx | 0)); u.zy = Math.max(0, Math.min(PT.H - vh, u.zy | 0));
  const cw = Math.round(vw * sc), ch = Math.round(vh * sc);
  return { x: x + Math.round((w - cw) / 2), y: y + Math.round((h - ch) / 2), w: cw, h: ch, scale: sc, zx: u.zx, zy: u.zy, zoom: z, vw, vh };
}
const pick = (/** @type {PaintView} */ v, /** @type {number} */ mx, /** @type {number} */ my) => [Math.max(-64, Math.min(PT.W + 63, v.zx + Math.floor((mx - v.x) / v.scale))), Math.max(-64, Math.min(PT.H + 63, v.zy + Math.floor((my - v.y) / v.scale)))];
// a tool that works while the pointer rests (AIRBRUSH): a puff counted on the last point every PUFF_MS, and drawn (the
// point's spray again with one more puff: the same dots as before, and the new ones)
function rest() {
  const d = stroke, SH = PT.shapes; if (!d || !d.tool.hold || !d.tool.apply || !SH) return;
  const now = K.now(), p = d.pts[d.pts.length - 1], o = PT.ctx(M.song, { tool: d.tool.key, fg: d.fg });
  while (now - d.rest >= SH.PUFF_MS && (p[2] | 0) < SH.PUFFS) { p[2] = (p[2] | 0) + 1; d.rest += SH.PUFF_MS; d.tool.apply(d.bm, [p], o); d.n++; }
}
// the tool run on the preview: freehand a piece at a time, a shape again from the frame as it was
/** @param {number[]} p */
function grow(p) {
  const d = stroke; if (!d) return;
  const last = d.pts[d.pts.length - 1]; if (last && last[0] === p[0] && last[1] === p[1]) return;
  if (d.tool.kind === 'click') return;
  d.pts.push(p); d.rest = K.now();
  if (!d.tool.apply) return; // (a tool of its own command: the band is drawn over)
  const o = PT.ctx(M.song, { tool: d.tool.key, fg: d.fg });
  o.trail = d.trail;
  if (d.tool.kind === 'free') d.tool.apply(d.bm, d.pts.slice(-2), o);
  else { d.bm.px.set(d.base); d.tool.apply(d.bm, d.pts, o); }
  d.n++;
}
// The strip and the canvas share a clock. With the song running, seek directly to its current beat.
/** @type {number | null} */ let started = null;
function advance() {
  const u = PT.ui(), c = PT.clip(M.song, u.slot), mv = PT.move;
  if (!c || c.n < 2 || mv.playPanel !== u.panel) mv.playing = false;
  if (!mv.playing || !c) { started = null; return; }
  const speed = c.beats ? c.n * (M.song.bpm || 120) / (60 * c.beats) : vid.of(M.song).fps || 30;
  const now = K.now();
  if (started == null) started = now - u.frame * 1000 / speed;
  const phase = c.beats && vid.playing() ? vid.pos() * c.n / (4 * c.beats) : (now - started) * speed / 1000;
  u.frame = Math.floor(Math.max(0, phase)) % c.n;
}
// Sample the centre of each five-pixel square for a 64 by 40 still.
V.paintThumb = (surface,px,pal) => {
  const pixels = new Uint32Array(64 * 40), lut = lutOf(pal);
  for (let j = 0; j < pixels.length; j++) pixels[j] = lut[px[(Math.floor(j / 64) * 5 + 2) * PT.W + (j % 64) * 5 + 2]];
  surface.put(new Uint8ClampedArray(pixels.buffer));
};
// Keep only the visible thumbnails. A changed frame or palette invalidates its tile.
/** @type {{ px: Uint8Array, pal: number[], surface: RgbaCanvas }[]} */
const thumbs = [];
V.paintFilmstrip = (x, y, w, h) => {
  const u = PT.ui(), c = PT.clip(M.song, u.slot);
  if (!c) return;
  if (u.zoom > 1 && w >= 92) {
    const nw = Math.min(Math.floor(w / 2), Math.floor(h * PT.W / PT.H)), nh = Math.floor(nw * PT.H / PT.W);
    const left = x, top = y + Math.floor((h - nh) / 2), vw = PT.W / u.zoom, vh = PT.H / u.zoom;
    if (cvs) G.image(cvs.canvas, left, top, nw, nh);
    const sx = left + Math.round(nw * u.zx / PT.W), sy = top + Math.round(nh * u.zy / PT.H);
    G.frame(sx, sy, Math.round(nw / u.zoom), Math.round(nh / u.zoom), 'amber');
    const pan = (/** @type {number} */ mx, /** @type {number} */ my) => C.exec('paint.pan', {
      dx: Math.round((mx - left) * PT.W / nw - u.zx - vw / 2), dy: Math.round((my - top) * PT.H / nh - u.zy - vh / 2) });
    K.region(left, top, nw, nh, { id: 'paint.overview', cmd: 'paint.pan', args: { dx: 0, dy: 0 }, cursor: 'finger',
      tip: 'Drag in the whole picture to move the magnified view', down: pan, move: pan });
    x += nw + 6; w -= nw + 6;
  }
  const cap = Math.max(1, Math.floor(w / Math.min(68, Math.floor(h * 1.1))));
  const count = Math.min(cap, c.n), first = Math.min(c.n - count, Math.max(0, u.frame - Math.floor(count / 2)));
  const step = Math.min(76, Math.floor(w / count)), tw = Math.min(step - 6, Math.floor((h - 15) * PT.W / PT.H)), th = Math.floor(tw * PT.H / PT.W);
  for (let i = 0; i < count; i++) {
    const k = first + i, left = x + i * step, active = k === u.frame, px = PT.frameOf(M.song, u.slot, k);
    G.fill(left, y, step - 2, h, active ? 'select' : 'g3');
    if (px && (thumbs[i]?.px !== px || thumbs[i]?.pal !== c.pal)) {
      const surface = thumbs[i]?.surface || G.rgbaCanvas(64, 40);
      if (surface) {
        V.paintThumb(surface,px,c.pal); thumbs[i] = { px, pal: c.pal, surface };
      }
    }
    if (thumbs[i]) G.imageCrop(thumbs[i].surface.canvas, 0, 0, 64, 40, left + Math.floor((step - 2 - tw) / 2), y + 3, tw, th);
    G.text(left + Math.floor((step - G.tw(String(k + 1), 'small')) / 2), y + h - 6, String(k + 1), active ? 'white' : 'g12', 'small');
    K.region(left, y, step - 2, h, { id: 'paint.thumb.' + k, cmd: 'paint.frame', args: { value: k }, cursor: 'finger',
      tip: 'Edit frame ' + (k + 1), click: () => C.exec('paint.frame', { value: k }) });
  }
};
V.paintFrames = (x, y, w, h) => {
  const u = PT.ui(), c = PT.clip(M.song, u.slot), play = PT.move.playing;
  G.fill(x - 2, y, w + 4, h, 'g2');
  const yy = y + Math.floor((h - 48) / 2);
  K.button('paint.loop', x + 3, yy, 80, 22, { cmd: 'paint.move.play', label: play ? 'STOP' : 'PLAY', font: 'small' });
  K.button('paint.onion', x + 3, yy + 26, 80, 22, { cmd: 'paint.onion', label: 'ONION', font: 'small' });
  K.pick('paint.beats', x + 87, yy, 132, 22, Object.assign(C.bind('paint.beats', {}), { opts: PT.beatLabels, label: 'LOOP', lw: 36, lc: 'white', font: 'small' }));
  K.menuButton('paint.default',x+87,yy+26,132,22,{cmd:'vid.scenes',label:'SET DEFAULT',font:'small',icon:'caret',
    tip:'Make this painting the default on a layer. Keep its cuts and wipes.',menuW:144,items:()=>V.layerDefaults(true)});
  if (c) V.paintFilmstrip?.(x + 226, y + 3, w - 226, h - 6);
  if (!c || c.n === 1) K.elide('paint.animHint', x + (u.zoom > 1 ? 424 : 316), yy + 24, w - (u.zoom > 1 ? 428 : 320), c ? 'Choose + FRAME to draw the next pose.' : 'Draw here, then add a frame to animate it.', 'g12', 'small');
};
V.paintCanvas = (x, y, w, h) => {
  advance();
  const u = PT.ui(), s = M.song, c = PT.clip(s, u.slot), n = c ? c.n : 0;
  if (u.frame >= Math.max(1, n)) u.frame = Math.max(0, n - 1);
  rest();
  G.fill(x - 2, y - 2, w + 4, h + 4, 'black');
  const v = viewOf(x, y, w, h), px = stroke ? stroke.bm.px : PT.frameOf(s, u.slot, u.frame), pal = PT.palShown(c || { pal: defPal() });
  // (a panel's own picture in the frame's place: PHOTO's, the photo as it will be kept. The canvas is then its own)
  const covered = !stroke && !!V.paintCover && V.paintCover(v);
  if (covered) { /* drawn */ }
  else if (px) { refresh(px, pal, !!u.key, stroke ? stroke.n : 0); if (cvs) G.imageCrop(cvs.canvas, v.zx, v.zy, v.vw, v.vh, v.x, v.y, v.w, v.h); }
  else { G.fill(v.x, v.y, v.w, v.h, 'black'); const say = 'SLOT ' + (u.slot + 1) + ' IS EMPTY: DRAW, AND IT IS A PICTURE'; K.label('paint.empty', v.x + 8, v.y + v.h / 2, v.w - 16, G.tw(say, 'ui') <= v.w - 16 ? say : 'SLOT ' + (u.slot + 1) + ' IS EMPTY', 'g8', 'ui', 'center'); }
  for (const o of V.paintOverlays) if (o.on() && !(o.key === 'BRUSH' && (stroke || covered))) o.draw(v);
  if (covered) return;
  // a tool of its own command, dragged: its band, from the press to the pointer
  if (stroke && stroke.tool.band && stroke.pts.length) {
    const p0 = V.paintAt(v, stroke.pts[0]), p1 = V.paintAt(v, stroke.pts[stroke.pts.length - 1]);
    G.clip(v.x, v.y, v.w, v.h);
    if (stroke.tool.band === 'line') { G.line(p0[0], p0[1], p1[0], p1[1], 'white', 1); }
    else { const bx = Math.min(p0[0], p1[0]), by = Math.min(p0[1], p1[1]), bw = Math.abs(p1[0] - p0[0]) + v.scale, bh = Math.abs(p1[1] - p0[1]) + v.scale; G.frame(bx - 1, by - 1, bw + 2, bh + 2, 'black'); G.frame(bx, by, bw, bh, 'white'); }
    G.unclip();
  }
  const t = PT.toolOf(u.tool) || PT.tools[0]; if (!t) return;
  K.region(v.x, v.y, v.w, v.h, { id: 'paint.canvas', paintView:v, cursor: t.cursor || 'pencil', cmd: t.cmd || 'paint.stroke', tip: t.tip, // (the command the press will run: the tool's own, else a stroke)
    down: (mx, my, e) => {
      PT.move.playing = false;
      const base = PT.frameOf(M.song, u.slot, u.frame) || (PT.clip(M.song, u.slot) ? null : new Uint8Array(PT.W * PT.H)); if (!base) return;
      const p = pick(v, mx, my), fg = e && /** @type {MouseEvent} */ (e).button === 2 ? u.bg : u.fg;
      stroke = { base, trail: { travel: 0, stamps: 0 }, bm: { w: PT.W, h: PT.H, px: base.slice() }, pts: [p], tool: t, fg, frame: u.frame, slot: u.slot, rest: K.now(), n: 0 };
      if (t.apply) t.apply(stroke.bm, [p], { ...PT.ctx(M.song, { tool: t.key, fg }), trail: stroke.trail });
    },
    move: (mx, my) => grow(pick(v, mx, my)),
    up: () => { const d = stroke; stroke = null; if (!d || d.slot !== u.slot) return; if (d.tool.cmd) C.exec(d.tool.cmd, { pts: d.pts }); else C.exec('paint.stroke', { pts: d.pts, tool: d.tool.key, fg: d.fg, frame: d.frame }); } });
};
// a 12-bit colour (0xRGB) as the screen's #RRGGBB
V.hex12 = c => /** @type {Colour} */ ('#' + [8, 4, 0].map(k => ((c >> k) & 15).toString(16).repeat(2)).join(''));
// a picture pixel's place on the screen (its top left), in a view of the canvas
V.paintAt = (v, p) => [v.x + (p[0] - v.zx) * v.scale, v.y + (p[1] - v.zy) * v.scale];
/** @type {number[] | null} */ let dp = null;
const defPal = () => dp || (dp = PT.defPal());
// ======================================================================= the toolbox, down the right
const SW = 10; // (a swatch of the palette: 32 a row)
V.paintPanel = (x, y, w, h) => {
  const u = PT.ui(), s = M.song, c = PT.clip(s, u.slot), n = c ? c.n : 0;
  G.fill(x, y, w, h, 'g12'); G.frame(x, y, w, h, 'g8');
  K.button('paint.focus', x + 6, y + 3, 70, 18, { cmd: 'paint.focus', label: 'CANVAS', font: 'small' });
  const left=x+80, end=x+w-6;
  if (c) K.textField('paint.name',left,y+3,end-left-96,18,{cmd:'vid.clipName',elide:true,
    get:()=>c.name,set:value=>C.exec('vid.clipName',{slot:u.slot,value}),max:24,upper:true,
    tip:'Name this picture in Scenes and Sequence',font:'ui'});
  else K.label('paint.emptyName',left,y+12,end-left-96,'SLOT '+(u.slot+1),'ink','ui');
  K.menuButton('paint.list',end-94,y+3,22,18,{cmd:'vid.scenes',label:'',icon:'caret',menuW:240,
    tip:'Open a painting or sprite slot',items:()=>{
      const items=PT.addresses(s).map((slot,value)=>({
        cmd:'paint.slot',args:{value},label:PT.clip(s,slot)?.name || 'EMPTY',
        hint:slot<vid.CLIP_SLOTS?'SLOT '+(slot+1):'PAINT',icon:'pencil'
      }));
      return [...items.slice(vid.CLIP_SLOTS),...items.slice(0,vid.CLIP_SLOTS)];
    }});
  K.button('paint.new',end-70,y+3,22,18,{cmd:'paint.new',label:'',icon:'plus'});
  K.button('paint.copy',end-46,y+3,22,18,{cmd:'paint.new',args:{copy:1},label:'',icon:'dup'});
  K.button('paint.remove',end-22,y+3,22,18,{cmd:'vid.clipDel',args:{slot:u.slot},label:'',icon:'trash',
    tip:'Remove this picture and all its frames. Undo brings them back.'});
  let yy = y + 26;
  // its frames: the one shown, back and on, one more, one less, CLEAR
  K.button('paint.prev', x + 6, yy, 22, 20, { cmd: 'paint.step', args: { d: -1 }, label: '', icon: 'left' });
  K.label('paint.fr', x + 32, yy + 10, 92, n ? 'FRAME ' + (u.frame + 1) + ' OF ' + n : 'NO FRAMES', 'ink', 'small');
  K.button('paint.next', x + 126, yy, 22, 20, { cmd: 'paint.step', args: { d: 1 }, label: '', icon: 'right' });
  const bw = Math.floor((w - 160) / 3);
  K.button('paint.add', x + 154, yy, bw - 2, 20, { cmd: 'paint.addFrame', font: 'small' });
  K.button('paint.del', x + 154 + bw, yy, bw - 2, 20, { cmd: 'paint.delFrame', font: 'small' });
  K.button('paint.clr', x + 154 + 2 * bw, yy, bw - 2, 20, { cmd: 'paint.clear', font: 'small' });
  yy += 26;
  // the tools, eight a row, each its icon (its name is on the TOOL panel and its tip under the pointer)
  const TPR = 8, tw = Math.floor((w - 12) / TPR);
  PT.tools.forEach((t, i) => K.button('paint.t.' + t.key, x + 6 + (i % TPR) * tw, yy + Math.floor(i / TPR) * 24, tw - 2, 22, { cmd: t.key === 'BRUSH' ? 'paint.pickup' : 'paint.tool', args: t.key === 'BRUSH' ? {} : { key: t.key }, label: '', icon: t.icon, on: u.tool === t.key }));
  yy += Math.ceil(PT.tools.length / TPR) * 24 + 4;
  // the brushes, each drawn as it is (and the one picked up), then the draw mode
  const nb = PT.BRUSHES.length + (PT.custom ? 1 : 0), bs = Math.min(26, Math.floor((w - 12) / nb));
  for (let i = 0; i < nb; ++i) {
    const k = i < PT.BRUSHES.length ? i : -1, br = k < 0 ? /** @type {RasterBrush} */ (PT.custom) : PT.builtin(k), bx = x + 6 + i * bs, on = u.brush === k;
    G.fill(bx, yy, bs - 2, 22, on ? 'select' : 'g13'); G.frame(bx, yy, bs - 2, 22, 'g8');
    const d = Math.max(1, Math.min(2, Math.floor(18 / Math.max(br.w, br.h)))), ox = bx + Math.floor((bs - 2 - Math.min(br.w * d, bs - 4)) / 2), oy = yy + Math.floor((22 - Math.min(br.h * d, 18)) / 2);
    const pic = k < 0 && V.paintBrushPic?.(br);
    if (pic) {
      const scale = Math.min(18 / br.h, (bs - 6) / br.w);
      G.image(pic.canvas, bx + (bs - 2 - br.w * scale) / 2, yy + (22 - br.h * scale) / 2, br.w * scale, br.h * scale);
    } else for (let j = 0; j < br.h && j * d < 18; ++j) for (let q = 0; q < br.w && q * d < bs - 4; ++q) if (br.px[j * br.w + q] !== br.key) G.fill(ox + q * d, oy + j * d, d, d, on ? 'white' : 'ink');
    K.region(bx, yy, bs - 2, 22, { id: 'paint.b.' + i, cursor: 'finger', cmd: 'paint.brush', args: { value: k }, tip: C.tipOf('paint.brush', { value: k }), click: () => C.exec('paint.brush', { value: k }) });
  }
  yy += 26;
  K.seg('paint.mode', x + 6, yy, w - 12, 18, Object.assign(C.bind('paint.mode', {}), { opts: PT.MODES, col: 'amber', ink: 'black', font: 'small' }));
  yy += 24;
  // the colours: FG on BG, the colour's number and its 4-bit red, green and blue; the palette below, 32 a row
  const pal = c ? c.pal : defPal(), hex = (/** @type {number} */ v) => (v | 0).toString(16).toUpperCase().padStart(3, '0');
  const swatch = (/** @type {number} */ k, /** @type {number} */ sx, /** @type {number} */ sy, /** @type {number} */ ww, /** @type {number} */ hh) => G.fill(sx, sy, ww, hh, V.hex12(pal[k] | 0));
  G.frame(x + 6, yy, 30, 30, 'black'); swatch(u.bg, x + 7, yy + 1, 28, 28); G.frame(x + 13, yy + 7, 16, 16, 'black'); swatch(u.fg, x + 14, yy + 8, 14, 14);
  K.region(x + 6, yy, 30, 30, { id: 'paint.fgbg', cursor: 'finger', cmd: 'paint.exchange', tip: C.tipOf('paint.exchange', {}), click: () => C.exec('paint.exchange') });
  K.label('paint.fgL', x + 42, yy + 8, w - 196, 'COLOUR ' + u.fg + '  #' + hex(pal[u.fg]), 'ink', 'small');
  K.label('paint.bgL', x + 42, yy + 22, w - 196, 'BACKGROUND ' + u.bg + '  #' + hex(pal[u.bg]), 'g5', 'small');
  const sx = x + w - 150;
  K.button('paint.protect', sx, yy, 68, 30, { cmd: 'paint.protect', label: 'PROTECT', font: 'small' });
  K.button('paint.invert', sx + 70, yy, 74, 14, { cmd: 'paint.invertMask', label: 'INVERT', font: 'small' });
  K.button('paint.free', sx + 70, yy + 16, 74, 14, { cmd: 'paint.freeMask', label: 'FREE ALL', font: 'small' });
  yy += 36;
  const gx = x + 6 + Math.floor((w - 12 - 32 * SW) / 2), gy = yy;
  for (let k = 0; k < 256; ++k) swatch(k, gx + (k % 32) * SW, gy + Math.floor(k / 32) * SW, SW, SW);
  if (u.panel === 'PALETTE' && PT.cycleUi().ramp) {
    const shown = PT.palShown(c || { pal });
    for (let k = Math.min(u.fg, u.bg); k <= Math.max(u.fg, u.bg); k++) {
      const left = gx + (k % 32) * SW, top = gy + Math.floor(k / 32) * SW;
      G.fill(left, top, SW, SW, V.hex12(shown[k]));
      G.fill(left, top + SW - 2, SW, 2, 'black');
      G.fill(left, top + SW - 1, SW, 1, 'white');
    }
  }
  for (const k of u.stencil || []) {
    const left = gx + (k % 32) * SW + 3, top = gy + Math.floor(k / 32) * SW + 3;
    G.fill(left, top, 5, 5, 'black'); G.fill(left + 1, top + 1, 3, 3, 'white');
  }
  for (const [k, col] of /** @type {[number, Colour][]} */ ([[u.bg, 'g5'], [u.fg, 'white']])) { G.frame(gx + (k % 32) * SW - 1, gy + Math.floor(k / 32) * SW - 1, SW + 2, SW + 2, 'black'); G.frame(gx + (k % 32) * SW, gy + Math.floor(k / 32) * SW, SW, SW, col); }
  K.region(gx, gy, 32 * SW, 8 * SW, { id: 'paint.pal', cursor: 'finger', cmd: 'paint.fg', tip: 'A colour to draw in. The other button: the background colour',
    down: (mx, my, e) => { const k = Math.max(0, Math.min(255, Math.floor((my - gy) / SW) * 32 + Math.floor((mx - gx) / SW))); C.exec(e && /** @type {MouseEvent} */ (e).button === 2 ? 'paint.bg' : 'paint.fg', { value: k }); } });
  yy += 8 * SW + 6;
  // the panels the other files add: a tab each, the one chosen below
  const ps = PT.panels.filter(p => V.paintPanels[p.key]); if (!ps.length) return;
  if (!ps.some(p => p.key === u.panel)) u.panel = ps[0].key;
  // (each tab as wide as its name asks, what is left over shared out)
  const tws = ps.map(p => G.tw(p.name, 'small')), pad = (w - 12 - tws.reduce((a, b) => a + b, 0)) / ps.length;
  let px0 = 0;
  ps.forEach((p, i) => { const a = Math.round(px0), b = Math.round(px0 += tws[i] + pad); K.button('paint.p.' + p.key, x + 6 + a, yy, b - a - 2, 20, { cmd: 'paint.panel', args: { key: p.key }, on: u.panel === p.key, label: p.name, font: 'small' }); });
  yy += 24;
  V.paintPanels[u.panel](x + 6, yy, w - 12, y + h - 4 - yy);
};
// the TOOL panel: the tool's own settings, a choice as a row of its options, a number as a bar
V.paintPanels.TOOL = (x, y, w, h) => {
  const u = PT.ui(), t = PT.toolOf(u.tool); if (!t) return;
  const l = t.opts || [];
  const sequence = u.tool === 'DRAW' && u.brush < 0 && PT.brushFrames.length > 1;
  K.label('paint.tname', x + 4, y + 7, w - 8, sequence ? 'DRAW   ' + PT.brushFrames.length + ' FRAMES' : t.name, 'ink', 'small');
  if (!l.length) { K.label('paint.noopt', x + 4, y + 21, w - 8, 'NO SETTINGS', 'g5', 'small'); return; }
  l.forEach((q, i) => {
    const ry = y + 16 + i * 24; if (ry + 20 > y + h) return;
    const b = Object.assign(C.bind('paint.opt', { key: q.key }), { label: q.label, col: 'amber' });
    if (q.list) { K.label('paint.ol.' + q.key, x + 2, ry + 9, 86, q.label, 'ink', 'small'); K.seg('paint.o.' + q.key, x + 90, ry, w - 90, 18, Object.assign(b, { opts: q.list, ink: 'black', font: 'small' })); }
    else K.bar('paint.o.' + q.key, x, ry, w, 18, Object.assign(b, { min: q.min || 0, max: q.max, set: K.onChange(C.bind('paint.opt', { key: q.key })) }));
  });
};
})();
