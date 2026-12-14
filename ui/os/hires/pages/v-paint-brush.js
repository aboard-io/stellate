// STELLATE 88 page: VID's PAINT view, the brush you pick up and MAGNIFY (docs/STELLATE88.md 43.18; os/app/paint-brush.js
// is the model, os/hires/pages/v-paint.js says how a panel and an overlay are added). The BRUSH panel: the brush picked
// up shown bigger on a checker (its background, the key, is the checker), its handle marked, its size and where it is
// held; the brush changes as buttons, two rows of four; then MAGNIFY (1X, 2X, 4X), the arrows that move the magnified
// view and where its corner is. Over the canvas, while a tool that draws with the brush is chosen, the brush picked up
// follows the pointer: its box, and in MATTE its own colours.
(function () {
'use strict';
const M = window.S88, G = window.S88G, K = window.S88K, V = window.S88V;
const A = window.S88App, PT = A.paint;
// ======================================================================= the brush as a picture
// the brush's pixels in the picture's colours, its key clear (a canvas of its own, made again when the brush or the
// palette is another)
/** @type {{ br: RasterBrush | null, pal: number[] | null, cvs: RgbaCanvas | null }} */
let shot = { br: null, pal: null, cvs: null };
/** @type {number[] | null} */ let dp = null;
const palNow = () => { const c = PT.clip(M.song, PT.ui().slot); return c ? PT.palShown(c) : dp || (dp = PT.defPal()); };
/** @param {RasterBrush} br @returns {RgbaCanvas | null} */
function picture(br) {
  const pal = palNow();
  if (shot.br === br && shot.pal === pal) return shot.cvs;
  const cvs = G.rgbaCanvas(br.w, br.h);
  if (cvs) {
    const rgba = new Uint8ClampedArray(br.w * br.h * 4);
    for (let i = 0; i < br.px.length; ++i) {
      const k = br.px[i]; if (k === br.key) continue;
      const c = pal[k] | 0; rgba[i * 4] = ((c >> 8) & 15) * 17; rgba[i * 4 + 1] = ((c >> 4) & 15) * 17; rgba[i * 4 + 2] = (c & 15) * 17; rgba[i * 4 + 3] = 255;
    }
    cvs.put(rgba);
  }
  shot = { br, pal, cvs };
  return cvs;
}
V.paintBrushPic = picture; // (LO-RES's BRUSH rows show it too)
// ======================================================================= the BRUSH panel
const ROW1 = ['paint.brushFlipX', 'paint.brushFlipY', 'paint.brushTurn', 'paint.brushHandle'], ROW2 = ['paint.brushDouble', 'paint.brushHalve', 'paint.brushColour', 'paint.brushOutline'];
V.paintPanels.BRUSH = (x, y, w, h) => {
  const u = PT.ui(), br = PT.custom, P = br ? Math.max(56, Math.min(84, h - 30)) : 0; // (the brush's box: as big as the panel lets it be)
  // (docs/HIG.md 8) no brush picked up (the BRUSH tool, in the toolbox, picks one up): CLIP ART, which gives one, and
  // nothing about a brush that is not there
  const get = (/** @type {number} */ gx, /** @type {number} */ gy, /** @type {number} */ gw) => K.button('paint.br.art', gx, gy, gw, 18, { cmd: 'vid.libOpen', args: { value: 1 }, label: 'CLIP ART', font: 'small' });
  if (!br) get(x, y, w);
  else {
  // the brush, as big as fits (a whole number of screen pixels a brush pixel, up to 8), on the checker of its key
  G.frame(x, y, P, P, 'black');
  for (let j = 0; j < P - 2; j += 6) for (let i = 0; i < P - 2; i += 6) G.fill(x + 1 + i, y + 1 + j, Math.min(6, P - 2 - i), Math.min(6, P - 2 - j), ((i + j) / 6) & 1 ? 'g3' : 'g2');
  {
    const room = P - 6, m = Math.max(br.w, br.h), s = m <= room ? Math.min(8, Math.floor(room / m)) : room / m, bw = br.w * s, bh = br.h * s;
    const bx = x + Math.round((P - bw) / 2), by = y + Math.round((P - bh) / 2), cvs = picture(br);
    if (cvs) G.image(cvs.canvas, bx, by, bw, bh);
    const hx = Math.round(bx + (br.ox + 0.5) * s), hy = Math.round(by + (br.oy + 0.5) * s);
    G.fill(hx - 3, hy, 7, 1, 'amber'); G.fill(hx, hy - 3, 1, 7, 'amber');
    K.region(x, y, P, P, { id: 'paint.br.pic', tip: 'The brush, ' + br.w + ' by ' + br.h + ', held by its ' + String(PT.HOLDS[PT.hold()]).toLowerCase() + ' (the amber cross)' });
  }
  // the changes, two rows of four, then its size and where it is held
  const rx = x + P + 6, rw = w - P - 6, bw = Math.floor((rw + 2) / 4);
  [ROW1, ROW2].forEach((row, r) => row.forEach((id, i) => K.button('paint.br.' + id.slice(11), rx + i * bw, y + r * 24, bw - 2, 18, { cmd: id, args: {}, font: 'small', icon: bw >= 64 ? ({ 'paint.brushTurn': 'quarterTurn', 'paint.brushFlipX': 'flip', 'paint.brushColour': 'dropper' }[id] || null) : null })));
  // (another brush: CLIP ART, the clip art disk on LIBRARY, whose STAMP IN PAINT makes an icon the brush, 43.37)
  get(rx, y + 48, rw - 2);
  }
  // MAGNIFY: how much, the arrows (a quarter of the view a press), where the view's corner is
  const my = br ? y + Math.max(P, 66) + 6 : y + 24, z = PT.zoomOf();
  K.label('paint.br.mag', x, my + 10, 50, 'MAGNIFY', 'ink', 'small');
  K.seg('paint.br.zoom', x + 52, my, 84, 18, { items: PT.ZOOMS.map(v => ({ cmd: 'paint.zoom', args: { value: v }, label: v + 'X' })), col: 'amber', ink: 'black', font: 'small' });
  const sx = Math.round(PT.W / z / 4), sy = Math.round(PT.H / z / 4), ax = x + 144;
  if (z > 1) /** @type {[string, number, number][]} */ ([['l', -sx, 0], ['u', 0, -sy], ['d', 0, sy], ['r', sx, 0]]).forEach(([k, dx, dy], i) => K.button('paint.br.pan.' + k, ax + i * 22, my, 20, 18, { cmd: 'paint.pan', args: { dx, dy } }));
  if (z > 1) K.label('paint.br.at', ax + 92, my + 10, x + w - ax - 92, 'AT ' + u.zx + ',' + u.zy, 'g5', 'small'); // (the arrows and the place: only of a magnified view)
};
// ======================================================================= the brush under the pointer
// Use the same stamp and stencil as DRAW. Keep the overlay separate from the frame and the colour picker.
/** @type {RgbaCanvas | null} */ let stamp = null;
const pixels = new Uint8ClampedArray(PT.FRAME_BYTES * 4);
const paper = new Uint8Array(PT.FRAME_BYTES);
/** @type {unknown[]} */ let last = [];
V.paintOverlays.push({ key: 'BRUSH', on: () => PT.ui().tool === 'DRAW' && !PT.move.playing && K.mouse.inside && !K.menu,
  draw: v => {
    const u = PT.ui(), br = PT.brush(), mx = K.mouse.x, my = K.mouse.y;
    if (mx < v.x || my < v.y || mx >= v.x + v.w || my >= v.y + v.h) return;
    const x = v.zx + Math.floor((mx - v.x) / v.scale), y = v.zy + Math.floor((my - v.y) / v.scale);
    const base = PT.frameOf(M.song, u.slot, u.frame) || paper, pal = palNow();
    const key = [x, y, br, u.fg, u.mode, u.opt.DRAW, u.stencil, base, pal];
    if (!stamp) stamp = G.rgbaCanvas(PT.W, PT.H);
    if (stamp && key.some((q, i) => last[i] !== q)) {
      const after = PT.strokeOn(M.song, { tool: 'DRAW', pts: [[x, y]] });
      pixels.fill(0);
      if (after) for (let j = Math.max(0, y - br.oy); j < Math.min(PT.H, y - br.oy + br.h); j++) {
        for (let i = Math.max(0, x - br.ox); i < Math.min(PT.W, x - br.ox + br.w); i++) {
          const p = j * PT.W + i;
          if (base[p] === after[p]) continue;
          const c = pal[after[p]];
          pixels[p * 4] = ((c >> 8) & 15) * 17; pixels[p * 4 + 1] = ((c >> 4) & 15) * 17;
          pixels[p * 4 + 2] = (c & 15) * 17; pixels[p * 4 + 3] = 255;
        }
      }
      stamp.put(pixels); last = key;
    }
    if (stamp) G.imageCrop(stamp.canvas, v.zx, v.zy, v.vw, v.vh, v.x, v.y, v.w, v.h);
    const [hx, hy] = V.paintAt(v, [x, y]), size = Math.max(1, Math.round(v.scale));
    G.clip(v.x, v.y, v.w, v.h);
    G.frame(hx - 2, hy - 2, size + 4, size + 4, 'black'); G.frame(hx - 1, hy - 1, size + 2, size + 2, 'white');
    G.unclip();
  } });
})();
