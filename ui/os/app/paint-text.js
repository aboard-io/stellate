// STELLATE 88 core: PAINT's TEXT (docs/STELLATE88.md 43.18): words set in the type ROM's faces and TYPE CARTRIDGE 1's
// (43.10, 43.13), coloured, outlined and shadowed, then pixels like the rest. The letters are the chip's: the core asks
// for them through a hook (PT.typeset, filled by the screen from the VSE-88's own type), so a word set
// here is the same letters WORDS draws. The words become a brush (PT.text.brush): the face in the colour, OUTLINE and
// SHADOW in the background colour, its key a colour it does not use. The TEXT tool puts it down at a press, in its
// own colours; AS A BRUSH picks it up, so it can be drawn with, turned, or flown in with MOVE. The settings are the
// screen's (U.paint.opt.TEXT). No drawing here.
(function () {
'use strict';
const Host = window.S88Host;
const C = window.S88C;
const A = window.S88App;
const R = window.S88Raster;
const PT = A.paint, vid = A.vid;
const TX = PT.text = /** @type {PaintTextApi} */ ({});
const clamp = Host.clamp;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
// the hook: one line in a face at a cap height, as a coverage mask (VseChip.type); null where there is no chip
/** @type {(font: number, size: number, s: string) => ({ w: number; h: number; mask: Uint8Array; width: number } | null)} */
PT.typeset = () => null;
// (and whether it can now: the chip loaded)
PT.canType = () => false;
// ======================================================================= the settings
TX.MAX = 40; // letters
TX.SIZES = { min: 7, max: 100, def: 24 };
TX.OUTLINE_MAX = 3; TX.SHADOW_MAX = 8;
/** @type {PaintTextValues} */
const DEF = { words: 'STELLATE 88', face: 0, size: TX.SIZES.def, outline: 0, shadow: 0 };
const own = () => { const u = PT.ui(); if (!u.opt) u.opt = {}; return u.opt.TEXT || (u.opt.TEXT = {}); };
// the faces there are: the ROM's four, the cartridge's eight while it is in its slot, FACES DISK 1's eight while it is in
// the drive (vid.facesIn); a face is its place in this list, the chip's font its place in vid.FONTS (TX.font)
TX.faces = () => vid.facesIn();
TX.font = (/** @type {number} */ face) => Math.max(0, vid.FONTS.indexOf(TX.faces()[face]));
// the words kept to what the type ROM has: printable ASCII, TX.MAX letters
TX.clean = s => String(s == null ? '' : s).replace(/[^\x20-\x7e]/g, '').slice(0, TX.MAX);
TX.get = () => {
  const o = own(), n = TX.faces().length;
  return { words: o.words == null ? DEF.words : TX.clean(o.words), face: clamp((o.face == null ? DEF.face : o.face) | 0, 0, n - 1),
    size: clamp((o.size == null ? DEF.size : o.size) | 0, TX.SIZES.min, TX.SIZES.max), outline: clamp((o.outline | 0), 0, TX.OUTLINE_MAX), shadow: clamp((o.shadow | 0), 0, TX.SHADOW_MAX) };
};
TX.put = v => Object.assign(own(), v);
// ======================================================================= the brush
// the words' face as a mask cut to its letters (coverage at least half: the picture's pixels have one colour each),
// or null (no words, no chip)
TX.mask = v => {
  const t = v.words.trim() ? PT.typeset(TX.font(v.face), v.size, v.words) : null; if (!t || !t.mask) return null;
  let x0 = t.w, x1 = -1, y0 = t.h, y1 = -1;
  for (let y = 0; y < t.h; ++y) for (let x = 0; x < t.w; ++x) if (t.mask[y * t.w + x] >= 128) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, px = new Uint8Array(w * h);
  for (let y = 0; y < h; ++y) for (let x = 0; x < w; ++x) px[y * w + x] = t.mask[(y + y0) * t.w + x + x0] >= 128 ? 1 : 0;
  return { w, h, px };
};
// the brush: the face in fg; round it OUTLINE pixels (a disc's) and SHADOW pixels down and right of the face and its
// outline, both in bg; the key the first colour that is neither; its handle in the middle. Its side kept to the
// picture's width (PT.BRUSH_MAX). Null when there is nothing to set
// (kept a while, by what made it; forgotten when the hook changes)
/** @type {Map<string, RasterBrush | null>} */
const made = new Map();
/** @type {unknown} */
let hook = null;
TX.brush = (fg, bg, v = TX.get()) => {
  fg &= 255; bg &= 255;
  const k = [v.words, v.face, v.size, v.outline, v.shadow, fg, bg].join('|');
  if (hook !== PT.typeset) { made.clear(); hook = PT.typeset; }
  if (made.has(k)) return /** @type {RasterBrush | null} */ (made.get(k));
  const m = TX.mask(v); if (!m) { made.set(k, null); return null; }
  const ol = v.outline, sh = v.shadow, pad = ol, w = Math.min(PT.BRUSH_MAX || PT.W, m.w + 2 * pad + sh), h = Math.min(PT.H, m.h + 2 * pad + sh);
  let key = 0; while (key === fg || key === bg) key++;
  const br = { w, h, px: new Uint8Array(w * h).fill(key), ox: w >> 1, oy: h >> 1, key };
  const face = (/** @type {number} */ x, /** @type {number} */ y) => x >= 0 && y >= 0 && x < m.w && y < m.h && m.px[y * m.w + x] === 1;
  // the face grown by the outline (a disc of radius ol), in the brush's places
  const grown = new Uint8Array(w * h);
  for (let y = 0; y < h; ++y) for (let x = 0; x < w; ++x) {
    let on = false;
    for (let dy = -ol; dy <= ol && !on; ++dy) for (let dx = -ol; dx <= ol && !on; ++dx) if (dx * dx + dy * dy <= ol * ol + ol && face(x - pad + dx, y - pad + dy)) on = true;
    grown[y * w + x] = on ? 1 : 0;
  }
  if (sh) for (let y = sh; y < h; ++y) for (let x = sh; x < w; ++x) if (grown[(y - sh) * w + x - sh]) br.px[y * w + x] = bg;
  for (let i = 0; i < w * h; ++i) if (grown[i]) br.px[i] = bg;
  for (let y = 0; y < h; ++y) for (let x = 0; x < w; ++x) if (face(x - pad, y - pad)) br.px[y * w + x] = fg;
  made.set(k, br); if (made.size > 32) made.delete(/** @type {string} */ (made.keys().next().value));
  return br;
};
// how far the words run past the picture's right edge, in pixels (0 when they fit): what is past it is cut
/** @type {[string, unknown, number]} */
let overWas = ['', null, 0];
TX.over = (v = TX.get()) => {
  const k = [v.words, v.face, v.size].join('|'); if (overWas[0] === k && overWas[1] === PT.typeset) return overWas[2];
  const t = v.words.trim() ? PT.typeset(TX.font(v.face), v.size, v.words) : null, n = t ? Math.max(0, t.width - Math.min(t.w, PT.W)) : 0;
  overWas = [k, PT.typeset, n]; return n;
};
// why there is nothing to set, in words ('' when there is)
TX.why = (v = TX.get()) => !v.words.trim() ? 'Type the words first' : !PT.canType() ? 'The letters are the video chip\'s, and it is not running here' : '';
// ======================================================================= the tool, the panel
// TEXT: a press puts the words down there, their middle at the pointer, in their own colours (the face in the colour,
// the outline and the shadow in the background colour)
PT.tool({ key: 'TEXT', name: 'TEXT', icon: 'shText', order: 75, kind: 'click', cursor: 'cross', tip: 'Press to put the words down, set in the TEXT panel\'s face',
  apply: (bm, pts, o) => { const p = pts[pts.length - 1], br = p && TX.brush(o.fg, o.bg); if (br) R.stamp(bm, br, p[0], p[1], 'MATTE', o.fg); } });
PT.panel({ key: 'TEXT', name: 'TEXT', tip: 'Words in the type ROM\'s faces, outlined and shadowed', order: 20 });
C.watchers.push((id, a) => { if (id === 'paint.tool' && a && a.key === 'TEXT') PT.ui().panel = 'TEXT'; });
// ======================================================================= the commands
/** @type {(id: string, key: 'size' | 'outline' | 'shadow', label: string, min: number, max: number, tip: string) => CommandSpec} */
const num = (id, key, label, min, max, tip) => ({ id, args: { value: 'int' }, label, noIcon: 'a number', tip, writes: [], get: () => TX.get()[key], range: { min, max },
  gen: (c, r) => ({ value: min + rnd(r, max - min + 1) }), run: (c, a) => { TX.put({ [key]: clamp(Math.round(+a.value || 0), min, max) }); } });
C.defs('vid', [
  { id: 'paint.text.words', args: { value: 'str' }, label: 'THE WORDS', noIcon: 'text', tip: 'What TEXT sets: one line, ' + TX.MAX + ' letters at most', writes: [],
    get: () => TX.get().words, gen: (c, r) => ({ value: ['STELLATE 88', 'NEWS AT TEN', 'Hello', ''][rnd(r, 4)] }), run: (c, a) => { TX.put({ words: TX.clean(a.value) }); } },
  { id: 'paint.text.face', args: { value: 'int' }, label: 'FACE', noIcon: 'a choice', tip: 'The face for the words, from the type ROM, the cartridge or the disk', writes: [],
    get: () => TX.get().face, opts: () => TX.faces(), when: (c, a) => a.value == null || (a.value | 0) < TX.faces().length, whyNot: 'That face is on TYPE CARTRIDGE 1 or FACES DISK 1, which is out',
    gen: (c, r) => ({ value: rnd(r, TX.faces().length) }), run: (c, a) => { TX.put({ face: clamp(a.value | 0, 0, TX.faces().length - 1) }); } },
  num('paint.text.size', 'size', 'SIZE', TX.SIZES.min, TX.SIZES.max, 'How tall the capitals are, in pixels'),
  num('paint.text.outline', 'outline', 'OUTLINE', 0, TX.OUTLINE_MAX, 'A line this many pixels wide round the letters, in the background colour'),
  num('paint.text.shadow', 'shadow', 'SHADOW', 0, TX.SHADOW_MAX, 'A shadow this many pixels down and right, in the background colour'),
  { id: 'paint.text.brush', args: {}, label: 'AS A BRUSH', icon: 'pickup', tip: 'The words picked up as your brush, to draw with, turn, or fly in with MOVE', writes: [],
    when: () => !TX.why() && !!TX.brush(PT.ui().fg, PT.ui().bg), whyNot: () => TX.why() || 'The words have no letters to set', gen: () => TX.why() ? null : {},
    run: () => { const u = PT.ui(), br = TX.brush(u.fg, u.bg); if (!br) return; PT.setCustom(br); u.mode = PT.MODES.indexOf('MATTE'); u.tool = 'DRAW'; } },
]);
})();
