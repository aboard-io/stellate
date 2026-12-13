// STELLATE 88 core: PAINT's brush you pick up, the colour picker and MAGNIFY (docs/STELLATE88.md 43.18), the model, the
// tools and the commands (os/hires/pages/v-paint-brush.js draws the BRUSH panel and the brush under the pointer).
// BRUSH: a box dragged over the picture is picked up as the brush (raster.js R.grab, its key the background colour, its
// handle in the middle), then drawn with as any brush is: in MATTE its own colours, in COLOUR its shape in the colour.
// CUT OUT leaves the box filled with the background colour (one undo step); without it nothing in the song changes.
// The brush changes work on the brush picked up, each a new brush (the old one never written to): flipped either way,
// turned a quarter, doubled, halved, all in the colour, outlined, and held by its middle or a corner. They are the
// screen's, as the brush is: never in the song, never an undo step. PICK takes the colour under the pointer to draw
// in. MAGNIFY shows the canvas 1, 2 or 4 times as big (U.paint.zoom), its corner zx, zy in picture pixels.
(function () {
'use strict';
const Host = window.S88Host;
const C = window.S88C;
const A = window.S88App;
const R = window.S88Raster;
const PT = A.paint;
const clamp = Host.clamp;
const W = PT.W, H = PT.H;
// ======================================================================= the brush changes (pure: a brush in, a new one out)
// a brush's side is at most the picture's width (DOUBLE and OUTLINE stop there)
PT.BRUSH_MAX = W;
// where the pointer holds a brush: the middle, then the corners clockwise from the top left
PT.HOLDS = ['THE MIDDLE', 'TOP LEFT', 'TOP RIGHT', 'BOTTOM RIGHT', 'BOTTOM LEFT'];
/** @param {number} w @param {number} h @param {number} key @returns {RasterBrush} */
const blank = (w, h, key) => ({ w, h, px: new Uint8Array(w * h).fill(key & 255), ox: w >> 1, oy: h >> 1, key });
// the handle put at a place of the brush's box (PT.HOLDS)
PT.holdAt = (br, at) => {
  const w = br.w, h = br.h, p = [[w >> 1, h >> 1], [0, 0], [w - 1, 0], [w - 1, h - 1], [0, h - 1]][clamp(at | 0, 0, 4)];
  return Object.assign({}, br, { ox: p[0], oy: p[1] });
};
// a brush w2 by h2 whose pixel (i, j) is the old brush's pixel at f(i, j) (an index)
/** @param {RasterBrush} br @param {number} w2 @param {number} h2 @param {(i: number, j: number) => number} f */
const remap = (br, w2, h2, f) => { const o = blank(w2, h2, br.key); for (let j = 0; j < h2; ++j) for (let i = 0; i < w2; ++i) o.px[j * w2 + i] = br.px[f(i, j)]; return o; };
PT.brushOps = {
  // left to right, and upside down
  flipX: br => remap(br, br.w, br.h, (i, j) => j * br.w + br.w - 1 - i),
  flipY: br => remap(br, br.w, br.h, (i, j) => (br.h - 1 - j) * br.w + i),
  // a quarter turn clockwise: the old pixel (x, y) goes to (h - 1 - y, x), so the new (i, j) is the old (j, h - 1 - i)
  turn: br => remap(br, br.h, br.w, (i, j) => (br.h - 1 - i) * br.w + j),
  // each pixel two by two
  double: br => remap(br, br.w * 2, br.h * 2, (i, j) => (j >> 1) * br.w + (i >> 1)),
  // each two by two one pixel: its first pixel that is not the key, reading across then down, so a line one pixel
  // wide is kept (an odd side's last column or row is a block of its own)
  halve: br => {
    const w2 = (br.w + 1) >> 1, h2 = (br.h + 1) >> 1, o = blank(w2, h2, br.key);
    for (let j = 0; j < h2; ++j) for (let i = 0; i < w2; ++i) {
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const x = 2 * i + dx, y = 2 * j + dy; if (x >= br.w || y >= br.h) continue;
        const v = br.px[y * br.w + x]; if (v !== br.key) { o.px[j * w2 + i] = v; break; }
      }
    }
    return o;
  },
  // every pixel but the key in colour c
  colour: (br, c) => Object.assign(blank(br.w, br.h, br.key), { px: br.px.map(v => v === br.key ? v : c & 255) }),
  // grown by a pixel each side, and every key pixel beside the shape (left, right, above or below) in colour c
  outline: (br, c) => {
    const w2 = br.w + 2, h2 = br.h + 2, o = blank(w2, h2, br.key);
    const on = (/** @type {number} */ x, /** @type {number} */ y) => x >= 0 && y >= 0 && x < br.w && y < br.h && br.px[y * br.w + x] !== br.key;
    for (let j = 0; j < h2; ++j) for (let i = 0; i < w2; ++i) {
      const x = i - 1, y = j - 1;
      if (on(x, y)) o.px[j * w2 + i] = br.px[y * br.w + x];
      else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) o.px[j * w2 + i] = c & 255;
    }
    return o;
  },
};
// the place the brush picked up is held by (PT.HOLDS: 0 the middle), kept with the brush it is for: a change keeps
// the place (a brush held by its top left corner is held by its top left corner flipped), a new brush is held by its
// middle
/** @type {{ br: RasterBrush | null, at: number }} */
let held = { br: null, at: 0 };
PT.hold = () => (PT.custom && held.br === PT.custom ? held.at : 0);
// the brush picked up, changed: held where it was, and the brush drawn with
/** @param {(br: RasterBrush) => RasterBrush} transform @param {number} [at] */
const keep = (transform, at = PT.hold()) => {
  const frames = PT.brushFrames.map(br => PT.holdAt(transform(br), at));
  held = { br: frames[0], at }; PT.setCustom(frames[0], frames);
};
// ======================================================================= picking up, the colour, the view
// the box from corner to corner, cut to the picture: [x0, y0, x1, y1], or null when none of it is on the picture
/** @param {unknown} pts @returns {number[] | null} */
const boxOf = pts => {
  const l = (Array.isArray(pts) ? pts : []).filter(q => Array.isArray(q) && q.length >= 2); if (!l.length) return null;
  const a = l[0], b = l[l.length - 1], num = (/** @type {unknown} */ v) => Math.round(+(/** @type {any} */ (v)) || 0);
  const x0 = Math.max(0, Math.min(num(a[0]), num(b[0]))), x1 = Math.min(W - 1, Math.max(num(a[0]), num(b[0]))), y0 = Math.max(0, Math.min(num(a[1]), num(b[1]))), y1 = Math.min(H - 1, Math.max(num(a[1]), num(b[1])));
  return x0 <= x1 && y0 <= y1 ? [x0, y0, x1, y1] : null;
};
// the point pressed (the last of the points), or null when it is off the picture
/** @param {unknown} pts @returns {number[] | null} */
const pointOf = pts => { const l = Array.isArray(pts) ? pts : [], p = l[l.length - 1]; if (!Array.isArray(p)) return null; const x = Math.round(+p[0] || 0), y = Math.round(+p[1] || 0); return x >= 0 && y >= 0 && x < W && y < H ? [x, y] : null; };
// the frame painted on now (null: the slot is empty)
const frameNow = (/** @type {CommandCtx} */ c) => { const u = PT.ui(); return PT.frameOf(c.s, u.slot, u.frame); };
// the magnifications, and the view's corner kept where the picture is: zx in 0..W - W/zoom, zy in 0..H - H/zoom
PT.ZOOMS = [1, 2, 4];
PT.zoomOf = () => { const z = PT.ui().zoom; return PT.ZOOMS.includes(z) ? z : 1; };
// the view at magnification z with its middle on (cx, cy), in picture pixels
PT.zoomTo = (z, cx, cy) => {
  const u = PT.ui(), zz = PT.ZOOMS.includes(z) ? z : 1, vw = Math.round(W / zz), vh = Math.round(H / zz);
  u.zoom = zz; u.zx = clamp(Math.round(cx - vw / 2), 0, W - vw); u.zy = clamp(Math.round(cy - vh / 2), 0, H - vh);
};
// the middle of the view now
const mid = () => { const u = PT.ui(), z = PT.zoomOf(); return [(u.zx | 0) + W / z / 2, (u.zy | 0) + H / z / 2]; };
// ======================================================================= the tools
PT.tool({ key: 'BRUSH', name: 'BRUSH', icon: 'pickup', order: 80, kind: 'shape', band: 'box', cmd: 'paint.grab', cursor: 'cross', tip: 'Drag a box over the picture to pick that part up as your brush',
  opts: [{ key: 'frames', label: 'FRAMES', tip: 'Take this many frames starting here, up to the last frame', min: 1, def: 1, max: 64 },
    { key: 'cut', label: 'CUT OUT', tip: 'The box you pick up is left filled with the background colour', def: 0, max: 1, list: ['OFF', 'ON'] }] });
PT.tool({ key: 'PICK', name: 'PICK', icon: 'dropper', order: 82, kind: 'click', cmd: 'paint.pick', cursor: 'cross', tip: 'Press on the picture to draw in the colour there' });
PT.tool({ key: 'MAGNIFY', name: 'MAGNIFY', icon: 'magnifier', order: 84, kind: 'click', cmd: 'paint.magnify', cursor: 'cross', tip: 'Press to magnify twice as much about that point, and at 4X to see it all' });
// ======================================================================= the panel (its drawing: V.paintPanels.BRUSH)
PT.panel({ key: 'BRUSH', name: 'BRUSH', tip: 'Your brush, its changes, and how much the picture is magnified', order: 10 });
// ======================================================================= the commands
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const mine = () => !!PT.custom;
const NO_BRUSH = 'Pick a brush up first, with BRUSH';
// the step that brings a brush change within reach: a brush picked up, from a picture painted first if need be
const grabNeed = (/** @type {CommandCtx} */ c) => PT.custom ? null : frameNow(c) ? ['paint.grab', { pts: [[40, 30], [71, 53]] }] : ['paint.stroke', { pts: [[40, 30], [70, 50]], tool: 'DRAW', fg: 1 }];
const fits = (/** @type {number} */ grow, /** @type {number} */ k = 1) => !!PT.custom && Math.max(PT.custom.w, PT.custom.h) * k + grow <= PT.BRUSH_MAX;
const notKey = () => !!PT.custom && (PT.ui().fg & 255) !== PT.custom.key;
const CHANGES = /** @type {CommandSpec[]} */ ([
  { id: 'paint.brushFlipX', label: 'FLIP ACROSS', short: 'FLIP X', tip: 'Flip your brush left to right', run: () => keep(br => PT.brushOps.flipX(br)) },
  { id: 'paint.brushFlipY', label: 'FLIP UP-DOWN', short: 'FLIP Y', tip: 'Flip your brush upside down', run: () => keep(br => PT.brushOps.flipY(br)) },
  { id: 'paint.brushTurn', label: 'TURN A QUARTER', short: 'TURN', tip: 'Turn your brush a quarter turn clockwise', run: () => keep(br => PT.brushOps.turn(br)) },
  { id: 'paint.brushDouble', label: 'DOUBLE', short: 'DOUBLE', tip: 'Your brush twice as wide and twice as tall', when: () => fits(0, 2), whyNot: () => mine() ? 'A brush is ' + PT.BRUSH_MAX + ' pixels a side at most' : NO_BRUSH,
    run: () => keep(br => PT.brushOps.double(br)) },
  { id: 'paint.brushHalve', label: 'HALVE', short: 'HALVE', tip: 'Your brush half as wide and half as tall', when: () => { const b = PT.custom; return !!b && (b.w > 1 || b.h > 1); }, whyNot: () => mine() ? 'The brush is one pixel' : NO_BRUSH,
    run: () => keep(br => PT.brushOps.halve(br)) },
  { id: 'paint.brushColour', label: 'ALL IN THE COLOUR', short: 'COLOUR', tip: 'Every pixel of your brush but its background in the colour you draw in', when: notKey,
    whyNot: () => mine() ? 'The colour is the brush\'s background, so the brush would vanish' : NO_BRUSH, run: () => keep(br => PT.brushOps.colour(br, PT.ui().fg)) },
  { id: 'paint.brushOutline', label: 'OUTLINE', short: 'OUTLINE', tip: 'A line one pixel wide round your brush, in the colour you draw in', when: () => notKey() && fits(2),
    whyNot: () => !mine() ? NO_BRUSH : !notKey() ? 'The colour is the brush\'s background, so the outline would not show' : 'A brush is ' + PT.BRUSH_MAX + ' pixels a side at most',
    run: () => keep(br => PT.brushOps.outline(br, PT.ui().fg)) },
  { id: 'paint.brushHandle', label: 'HANDLE', short: 'HANDLE', tip: 'Where you hold your brush: the middle, then each corner in turn', run: () => keep(br => br, (PT.hold() + 1) % PT.HOLDS.length) },
]).map(d => /** @type {CommandSpec} */ (Object.assign({ args: {}, noIcon: 'a word on the BRUSH panel', when: mine, whyNot: NO_BRUSH, gen: () => (PT.custom ? {} : null), needs: grabNeed }, d)));
C.defs('vid', CHANGES.concat([
  { id: 'paint.grab', args: { pts: 'list' }, label: 'PICK UP A BRUSH', noIcon: 'a box dragged over the picture', tip: 'The box from corner to corner picked up as your brush',
    when: c => !!frameNow(c), whyNot: 'The slot is empty. Draw something to pick up first',
    gen: (c, r) => { if (!frameNow(c)) return null; const x = rnd(r, W), y = rnd(r, H); return { pts: [[x, y], [x + rnd(r, 64) - 32, y + rnd(r, 48) - 24]] }; },
    needs: c => frameNow(c) ? null : ['paint.stroke', { pts: [[40, 30], [70, 50]], tool: 'DRAW', fg: 1 }],
    run: (c, a) => {
      const u = PT.ui(), cur = frameNow(c), b = boxOf(a.pts); if (!cur) return;
      if (!b) { Host.say('The box is off the picture'); return; }
      const opt = PT.optsOf('BRUSH'), end = Math.min(PT.frames(c.s, u.slot), u.frame + opt.frames);
      const frames = [], cuts = /** @type {Record<number, Uint8Array>} */ ({});
      for (let k = u.frame; k < end; k++) {
        const src = PT.frameOf(c.s, u.slot, k); if (!src) return;
        frames.push(R.grab({ w: W, h: H, px: src }, b[0], b[1], b[2], b[3], u.bg & 255));
        if (opt.cut) {
          const px = cuts[k] = src.slice();
          R.box({ w: W, h: H, px }, b[0], b[1], b[2], b[3], u.bg & 255, true);
          PT.protect(src, px);
        }
      }
      if (!frames.length) return;
      held = { br: frames[0], at: 0 }; PT.setCustom(frames[0], frames);
      u.mode = 1; if (u.tool === 'BRUSH') u.tool = 'DRAW';
      if (opt.cut) return frames.length === 1 ? PT.putOps(c.s, u.slot, u.frame, cuts[u.frame]) : PT.putManyOps(c.s, u.slot, cuts);
    } },
  { id: 'paint.pick', args: { pts: 'list' }, label: 'PICK A COLOUR', noIcon: 'a press on the picture', tip: 'The colour under the pointer becomes the one you draw in',
    when: c => !!frameNow(c), whyNot: 'The slot is empty, so there is no colour to pick',
    gen: (c, r) => frameNow(c) ? { pts: [[rnd(r, W), rnd(r, H)]] } : null,
    run: (c, a) => { const f = frameNow(c), p = pointOf(a.pts); if (f && p) PT.ui().fg = f[p[1] * W + p[0]]; } },
  { id: 'paint.zoom', args: { value: 'int' }, label: 'MAGNIFY', noIcon: 'a choice', on: (c, a) => PT.zoomOf() === a.value,
    tip: (c, a) => a.value === 1 ? 'The whole picture, not magnified' : a.value === 2 ? 'The picture twice as big, about the middle of the view' : a.value === 4 ? 'The picture four times as big, about the middle of the view' : 'How much the picture is magnified',
    get: () => PT.zoomOf(), opts: () => PT.ZOOMS.map(z => ({ label: z + 'X', value: z })), gen: (c, r) => ({ value: PT.ZOOMS[rnd(r, PT.ZOOMS.length)] }),
    run: (c, a) => { const z = a.value | 0, m = mid(); PT.zoomTo(z >= 4 ? 4 : z >= 2 ? 2 : 1, m[0], m[1]); } },
  { id: 'paint.magnify', args: { pts: 'list' }, label: 'MAGNIFY HERE', noIcon: 'a press on the picture', tip: 'Twice as big about the point pressed, and from 4X back to the whole picture',
    gen: (c, r) => ({ pts: [[rnd(r, W), rnd(r, H)]] }),
    run: (c, a) => { const p = pointOf(a.pts) || mid(), z = PT.zoomOf(); PT.zoomTo(z >= 4 ? 1 : z * 2, p[0], p[1]); } },
  { id: 'paint.pan', args: { dx: 'int', dy: 'int' }, label: 'MOVE THE VIEW', icon: (c, a) => (a.dx | 0) < 0 ? 'left' : (a.dx | 0) > 0 ? 'right' : (a.dy | 0) < 0 ? 'up' : 'down',
    tip: (c, a) => 'Move the magnified view ' + ((a.dx | 0) < 0 ? 'left' : (a.dx | 0) > 0 ? 'right' : (a.dy | 0) < 0 ? 'up' : 'down'),
    when: () => PT.zoomOf() > 1, whyNot: 'At 1X the whole picture shows. Magnify it first', needs: () => PT.zoomOf() > 1 ? null : ['paint.zoom', { value: 2 }],
    gen: (c, r) => PT.zoomOf() > 1 ? { dx: rnd(r, 81) - 40, dy: rnd(r, 51) - 25 } : null,
    run: (c, a) => { const m = mid(); PT.zoomTo(PT.zoomOf(), m[0] + (a.dx | 0), m[1] + (a.dy | 0)); } },
]));
})();
