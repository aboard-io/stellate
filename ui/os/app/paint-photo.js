// STELLATE 88 core: PAINT's photos (os/app/paint.js says how commands are
// added). A photo is brought in as the picture: cut and scaled to the drawing, retouched (brightness and contrast,
// posterised), then every pixel given one of the picture's 256 colours, with a dither or none: the picture's own
// palette, or one made from the photo by median cut (PAINT's pictures each have a palette of their own, 256 of 4,096).
// First the maths, pure (pixels in, new pixels out, integers wherever a pixel is decided, nothing read from the screen,
// so node's tests load this file alone). Then the commands: the photo held is the
// session's (as the brush picked up is), with settings that can change until KEEP stores it as the frame:
// one undo step. Colour 0 is the key, so a photo never uses it.
// The drawing, and the file's decoding, are the screen's. Defines S88App.paint.photo
// (and module.exports in node: the maths).
(function (root) {
'use strict';
const PH = /** @type {PaintPhotoMaths} */ ({});
const lim = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => v < a ? a : v > b ? b : v;
// ======================================================================= colours
// an 8-bit gun as the nearest of the palette's sixteen (a gun g shows as 17 g), and a 12-bit colour's luma (white 15,000)
const g4 = (/** @type {number} */ v) => v <= 0 ? 0 : v >= 255 ? 15 : Math.floor((v + 8) / 17);
const luma = (/** @type {number} */ c) => 299 * ((c >> 8) & 15) + 587 * ((c >> 4) & 15) + 114 * (c & 15);
PH.c12 = (r, g, b) => (g4(r) << 8) | (g4(g) << 4) | g4(b);
// how far apart two 12-bit colours look: the guns' differences squared, green counted most and blue least
const WR = 3, WG = 4, WB = 2;
PH.dist = (a, b) => { const r = ((a >> 8) & 15) - ((b >> 8) & 15), g = ((a >> 4) & 15) - ((b >> 4) & 15), u = (a & 15) - (b & 15); return WR * r * r + WG * g * g + WB * u * u; };
// ======================================================================= crop and scale
// The window: the part of the photo the picture shows, in the photo's own pixels { x, y, w, h } (it may reach past the
// photo: black there). FILL: the largest box of the picture's shape inside the photo (the sides or the top and bottom
// cut). FIT: the smallest round all of it (bars). STRETCH: all of it, its shape given up. ZOOM (100 to 800, a hundred
// the whole window) makes the window smaller about its middle; X and Y (-100 to 100) move it, 100 as far as the
// photo's edge (or, where the window is wider than the photo, the photo to the window's)
PH.FITS = ['FILL', 'FIT', 'STRETCH'];
PH.window = (sw, sh, W, H, o = {}) => {
  const fit = lim(o.fit || 0, 0, 2), zoom = lim(o.zoom == null ? 100 : o.zoom | 0, 100, 800);
  let bw = sw, bh = sh;
  if (fit !== 2) { const wide = sw * H >= sh * W; if ((fit === 0) === wide) bw = sh * W / H; else bh = sw * H / W; }
  const w = Math.max(1, Math.round(bw * 100 / zoom)), h = Math.max(1, Math.round(bh * 100 / zoom));
  const x = Math.round((sw - w) / 2 + Math.abs(sw - w) / 2 * lim(o.x || 0, -100, 100) / 100), y = Math.round((sh - h) / 2 + Math.abs(sh - h) / 2 * lim(o.y || 0, -100, 100) / 100);
  return { x, y, w, h };
};
// a box of an image as an image of its own (cut to the image; null when nothing of it is inside)
PH.crop = (src, x, y, w, h) => {
  const x0 = lim(x | 0, 0, src.w), y0 = lim(y | 0, 0, src.h), x1 = lim((x | 0) + (w | 0), 0, src.w), y1 = lim((y | 0) + (h | 0), 0, src.h); if (x1 <= x0 || y1 <= y0) return null;
  const data = new Uint8ClampedArray((x1 - x0) * (y1 - y0) * 4);
  for (let j = y0; j < y1; ++j) data.set(src.data.subarray((j * src.w + x0) * 4, (j * src.w + x1) * 4), (j - y0) * (x1 - x0) * 4);
  return { w: x1 - x0, h: y1 - y0, data };
};
// the window scaled to W x H: picture pixel (x, y) is the mean of the window's pixels from floor(x w / W) to one short
// of floor((x + 1) w / W) (at least one: a window smaller than the picture is scaled up in blocks), each weighed by
// its alpha (over black), rounded to the nearest. Outside the photo: black. RGBA, every alpha 255
PH.scale = (src, W, H, win) => {
  const q = win || { x: 0, y: 0, w: src.w, h: src.h }, out = new Uint8ClampedArray(W * H * 4), d = src.data, sw = src.w, sh = src.h;
  const xs = new Int32Array(W + 1), ys = new Int32Array(H + 1);
  for (let x = 0; x <= W; ++x) xs[x] = q.x + Math.floor(x * q.w / W);
  for (let y = 0; y <= H; ++y) ys[y] = q.y + Math.floor(y * q.h / H);
  for (let y = 0; y < H; ++y) {
    const b0 = ys[y], b1 = Math.max(b0 + 1, ys[y + 1]);
    for (let x = 0; x < W; ++x) {
      const a0 = xs[x], a1 = Math.max(a0 + 1, xs[x + 1]), n = (a1 - a0) * (b1 - b0), o = (y * W + x) * 4;
      let r = 0, g = 0, b = 0;
      for (let j = Math.max(0, b0); j < b1 && j < sh; ++j) for (let i = Math.max(0, a0), p = (j * sw + i) * 4; i < a1 && i < sw; ++i, p += 4) { const a = d[p + 3]; r += d[p] * a; g += d[p + 1] * a; b += d[p + 2] * a; }
      const k = 255 * n; out[o] = Math.floor((2 * r + k) / (2 * k)); out[o + 1] = Math.floor((2 * g + k) / (2 * k)); out[o + 2] = Math.floor((2 * b + k) / (2 * k)); out[o + 3] = 255;
    }
  }
  return out;
};
// ======================================================================= the retouches before the colours are chosen
// BRIGHTNESS and CONTRAST, each -100 to 100: a gun v is 128 + f (v - 128) + 1.28 b, f = 259 (c + 255) / (255 (259 - c))
// with c the contrast as -255 to 255 (0: f = 1; 100: black or white), kept to 0..255. The 256 answers as a table
PH.curve = (bright, contrast) => {
  const c = lim(Math.round(contrast || 0), -100, 100) * 255 / 100, f = 259 * (c + 255) / (255 * (259 - c)), b = lim(Math.round(bright || 0), -100, 100) * 1.28;
  return Uint8Array.from({ length: 256 }, (_, v) => lim(Math.round(128 + f * (v - 128) + b), 0, 255));
};
// POSTERISE: each gun kept to n levels spread evenly from black to full (n 2 to 16; 16 and more: left alone, the
// palette's own sixteen), a gun to the nearest
PH.steps = n => { n = n | 0; if (n < 2 || n > 15) return null; return Uint8Array.from({ length: 256 }, (_, v) => Math.floor((2 * Math.floor((2 * v * (n - 1) + 255) / 510) * 255 + (n - 1)) / (2 * (n - 1)))); };
const mapped = (/** @type {ArrayLike<number>} */ rgba, /** @type {Uint8Array | null} */ t) => { const out = new Uint8ClampedArray(rgba.length); if (!t) { out.set(rgba); return out; } for (let i = 0; i < rgba.length; i += 4) { out[i] = t[rgba[i]]; out[i + 1] = t[rgba[i + 1]]; out[i + 2] = t[rgba[i + 2]]; out[i + 3] = rgba[i + 3]; } return out; };
PH.adjust = (rgba, bright, contrast) => mapped(rgba, PH.curve(bright, contrast));
PH.posterise = (rgba, n) => mapped(rgba, PH.steps(n));
// the same on a palette (a picture already painted: its 256 colours changed, its pixels left)
const palMapped = (/** @type {number[]} */ pal, /** @type {Uint8Array | null} */ t) => t ? pal.map(c => PH.c12(t[((c >> 8) & 15) * 17], t[((c >> 4) & 15) * 17], t[(c & 15) * 17])) : pal.slice();
PH.adjustPal = (pal, bright, contrast) => palMapped(pal, PH.curve(bright, contrast));
PH.posterisePal = (pal, n) => palMapped(pal, PH.steps(n));
// ======================================================================= a palette from the photo: median cut
// The photo's colours as the 4,096 the palette can hold, counted. One box holds them all; n - 1 times the box with the
// greatest (longest side x the whole part of its count's square root) is cut in two (the first on a tie; a box of one
// colour is never cut): its colours sorted along its longest side (the guns weighed as the distance weighs them, red
// before green before blue on a tie; then by their value), cut where the count first reaches half, a colour at least
// each side. A box's colour is its colours' mean by count, each gun rounded to the nearest. The colours, those the
// same once only, dark to bright (by luma, then by value). At most n of them, 1 to 255
PH.medianCut = (rgba, n) => {
  n = lim(n | 0, 1, 255);
  const count = new Uint32Array(4096);
  for (let i = 0; i + 3 < rgba.length; i += 4) count[PH.c12(rgba[i], rgba[i + 1], rgba[i + 2])]++;
  /** @typedef {{ cs: number[], pop: number, axis: number, score: number }} Box */
  const SH = [8, 4, 0], WT = [WR, WG, WB];
  const box = (/** @type {number[]} */ cs) => {
    let pop = 0, axis = 0, side = -1; for (const c of cs) pop += count[c];
    for (let k = 0; k < 3; ++k) { let lo = 15, hi = 0; for (const c of cs) { const g = (c >> SH[k]) & 15; if (g < lo) lo = g; if (g > hi) hi = g; } const s = (hi - lo) * WT[k]; if (s > side) { side = s; axis = k; } }
    return /** @type {Box} */ ({ cs, pop, axis, score: cs.length > 1 ? side * Math.max(1, isqrt(pop)) : -1 });
  };
  const all = []; for (let c = 0; c < 4096; ++c) if (count[c]) all.push(c);
  if (!all.length) return [];
  const boxes = [box(all)];
  while (boxes.length < n) {
    let at = -1; for (let k = 0; k < boxes.length; ++k) if (boxes[k].score >= 0 && (at < 0 || boxes[k].score > boxes[at].score)) at = k;
    if (at < 0) break;
    const b = boxes[at], sh = SH[b.axis], cs = b.cs.slice().sort((p, q) => (((p >> sh) & 15) - ((q >> sh) & 15)) || p - q);
    let cut = 1, sum = 0; for (let k = 0; k < cs.length - 1; ++k) { sum += count[cs[k]]; cut = k + 1; if (2 * sum >= b.pop) break; }
    boxes.splice(at, 1, box(cs.slice(0, cut)), box(cs.slice(cut)));
  }
  const out = new Set();
  for (const b of boxes) { let r = 0, g = 0, u = 0; for (const c of b.cs) { const k = count[c]; r += ((c >> 8) & 15) * k; g += ((c >> 4) & 15) * k; u += (c & 15) * k; } const m = (/** @type {number} */ v) => Math.floor((2 * v + b.pop) / (2 * b.pop)); out.add((m(r) << 8) | (m(g) << 4) | m(u)); }
  return [...out].sort((p, q) => luma(p) - luma(q) || p - q);
};
// the picture's palette with the photo's colours in it: entries 1 to n the colours, the key (0) and the rest as they
// were (so what is left of the palette is still there to draw a title in)
PH.withColours = (pal, colours) => { const out = pal.slice(0, 256); while (out.length < 256) out.push(0); colours.slice(0, 255).forEach((c, k) => { out[1 + k] = c & 0xFFF; }); return out; };
// ======================================================================= the colours chosen: quantising, the dithers
// the ordered dithers' thresholds, n x n (4 or 8), each 0 to n n - 1 once: the 4 x 4 is the DITHER tool's (Bayer's),
// the 8 x 8 made from it the same way (each quarter the 4 x 4 times four, plus 0, 2, 3, 1)
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
PH.bayer = n => { if (n !== 8) return B4.slice(); const out = []; for (let y = 0; y < 8; ++y) for (let x = 0; x < 8; ++x) out.push(4 * B4[(y & 3) * 4 + (x & 3)] + [0, 2, 3, 1][(y >> 2) * 2 + (x >> 2)]); return out; };
PH.DITHERS = ['NONE', '4 X 4', '8 X 8', 'DIFFUSE'];
// how far an ordered dither pushes a gun, end to end: how far apart the palette's colours lie. For each entry from
// first to last, the distance to the nearest other one that is not the same colour (the guns as 0..255, a straight
// line, its whole part); their mean's whole part, kept from 17 (one step of a gun: what 4,096 colours need) to 96.
// One colour, or none: 17
const isqrt = (/** @type {number} */ v) => { let r = Math.floor(Math.sqrt(v)); while (r * r > v) r--; while ((r + 1) * (r + 1) <= v) r++; return r; };
PH.spread = (pal, first = 1, last = 255) => {
  let sum = 0, n = 0;
  for (let i = first; i <= last; ++i) {
    let best = -1;
    for (let j = first; j <= last; ++j) { const a = pal[i] | 0, b = pal[j] | 0; if (a === b) continue; const r = ((a >> 8) & 15) - ((b >> 8) & 15), g = ((a >> 4) & 15) - ((b >> 4) & 15), u = (a & 15) - (b & 15), d = r * r + g * g + u * u; if (best < 0 || d < best) best = d; }
    if (best > 0) { sum += isqrt(289 * best); n++; }
  }
  return n ? lim(Math.floor(sum / n), 17, 96) : 17;
};
// Every pixel of W x H RGBA as an entry of the palette from `first` to `last` (1 to 255: never the key), the nearest
// by PH.dist to the pixel as a 12-bit colour (the lowest entry on a tie). dither 0: as it is. 1, 2: ordered, 4 x 4 or
// 8 x 8: each gun first moved by floor(((2 (N - 1 - t) + 1) s - N s) / (2 N)), t the threshold at (x mod n, y mod n),
// N = n n (so the brighter of two colours lies where the DITHER tool puts its colour), s PH.spread of the entries
// (o.spread to give it). 3: error diffusion (Floyd and Steinberg's), the rows left to right
// then right to left by turns: a pixel's guns plus what it was handed in sixteenths (floored), kept to 0..255; what it
// is short of its entry's colour goes 7 to the next pixel, 3, 5 and 1 to the three under it (behind, under, ahead)
PH.quantise = (rgba, W, H, pal, o = {}) => {
  const first = lim(o.first == null ? 1 : o.first | 0, 0, 255), last = lim(o.last == null ? 255 : o.last | 0, first, 255), dither = lim(o.dither || 0, 0, 3);
  const near = new Int16Array(4096).fill(-1), out = new Uint8Array(W * H);
  const nearest = (/** @type {number} */ c) => {
    if (near[c] >= 0) return near[c];
    let best = first, bd = 1e9; for (let k = first; k <= last; ++k) { const d = PH.dist(c, pal[k] | 0); if (d < bd) { bd = d; best = k; if (!d) break; } }
    return (near[c] = best);
  };
  if (dither === 3) {
    let cur = new Int32Array((W + 2) * 3), nxt = new Int32Array((W + 2) * 3);
    for (let y = 0; y < H; ++y) {
      const back = y & 1, step = back ? -1 : 1;
      for (let x = back ? W - 1 : 0; x >= 0 && x < W; x += step) {
        const i = (y * W + x) * 4, e = (x + 1) * 3, v = [0, 1, 2].map(k => lim(rgba[i + k] + (cur[e + k] >> 4), 0, 255)), q = nearest(PH.c12(v[0], v[1], v[2])), c = pal[q] | 0;
        out[y * W + x] = q;
        for (let k = 0; k < 3; ++k) { const d = v[k] - ((c >> (8 - 4 * k)) & 15) * 17; cur[e + 3 * step + k] += 7 * d; nxt[e - 3 * step + k] += 3 * d; nxt[e + k] += 5 * d; nxt[e + 3 * step + k] += d; }
      }
      const t = cur; cur = nxt; nxt = t; nxt.fill(0);
    }
    return out;
  }
  const n = dither === 2 ? 8 : 4, N = n * n, M = dither ? PH.bayer(n) : null, s = !M ? 0 : o.spread == null ? PH.spread(pal, first, last) : o.spread | 0;
  for (let y = 0, i = 0; y < H; ++y) for (let x = 0; x < W; ++x, i += 4) {
    const d = M ? Math.floor(((2 * (N - 1 - M[(y % n) * n + (x % n)]) + 1) * s - N * s) / (2 * N)) : 0;
    out[y * W + x] = nearest(PH.c12(rgba[i] + d, rgba[i + 1] + d, rgba[i + 2] + d));
  }
  return out;
};
// ======================================================================= a picture already painted
// its pixels as RGBA in its palette's colours (the key as its own colour): where a retouch of a painted picture starts
PH.rgbaOf = (px, pal, out=new Uint8ClampedArray(px.length * 4)) => { for (let i = 0; i < px.length; ++i) { const c = pal[px[i]] | 0; out[i * 4] = ((c >> 8) & 15) * 17; out[i * 4 + 1] = ((c >> 4) & 15) * 17; out[i * 4 + 2] = (c & 15) * 17; out[i * 4 + 3] = 255; } return out; };
// the palette remapped: a picture's pixels in palette `from` as the entries of palette `to` that look nearest (with a
// dither or none). o.keep: the key stays the key (a pixel of colour 0 is left 0)
PH.remap = (px, W, H, from, to, o = {}) => {
  const out = PH.quantise(PH.rgbaOf(px, from), W, H, to, o);
  if (o.keep) for (let i = 0; i < px.length; ++i) if (!px[i]) out[i] = 0;
  return out;
};
// ======================================================================= all of it: a photo as a picture
// o: fit, zoom, x, y (the window); bright, contrast, poster; dither; own (0: the palette given; 1: one made from the
// photo, `colours` of them (2 to 255) in entries 1 up, the rest of the palette given kept). { px, pal, n }: the
// pixels, the picture's palette, how many colours were the photo's to use
PH.DEF = { fit: 0, zoom: 100, x: 0, y: 0, bright: 0, contrast: 0, poster: 16, dither: 1, own: 1, colours: 32 };
PH.retouched = (scaled, o = {}) => { let px = scaled; if (o.bright || o.contrast) px = PH.adjust(px, o.bright || 0, o.contrast || 0); const t = PH.steps(o.poster == null ? 16 : o.poster | 0); return t ? mapped(px, t) : px; };
PH.coloured = (rgba, W, H, pal, o = {}) => {
  const base = pal.slice(0, 256); while (base.length < 256) base.push(0);
  if (!o.own) return { px: PH.quantise(rgba, W, H, base, { dither: o.dither }), pal: base, n: 255 };
  const cs = PH.medianCut(rgba, lim(o.colours == null ? PH.DEF.colours : o.colours | 0, 2, 255)), made = PH.withColours(base, cs);
  return { px: PH.quantise(rgba, W, H, made, { dither: o.dither, first: 1, last: Math.max(1, cs.length) }), pal: made, n: cs.length };
};
PH.make = (src, W, H, pal, o = {}) => PH.coloured(PH.retouched(PH.scale(src, W, H, PH.window(src.w, src.h, W, H, o)), o), W, H, pal, o);
if (typeof module !== 'undefined' && module.exports) module.exports = PH;
// ======================================================================= the paint program's part (not node's)
const A = root.S88App; if (!A || !A.paint) return;
const C = root.S88C, PT = A.paint, vid = A.drawings, Host = root.S88Host, clamp = Host.clamp;
const PP = PT.photo = /** @type {PaintPhotoApi} */ ({ maths: PH, src: null, name: '', decode: null });
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
// ======================================================================= the settings (the screen's: U.paint.opt.PHOTO)
PP.OWN = ['THE PICTURE\'S', 'ITS OWN'];
/** @type {PhotoSetting[]} */
PP.SETTINGS = [
  { key: 'dither', label: 'DITHER', tip: 'Colours the palette lacks: left out, a pattern of two, or scattered', min: 0, max: PH.DITHERS.length - 1, list: PH.DITHERS },
  { key: 'own', label: 'PALETTE', tip: 'The picture\'s colours as they are, or a palette made from the photo', min: 0, max: 1, list: PP.OWN },
  { key: 'colours', label: 'COLOURS', tip: 'How many colours a palette of its own has: 16 or 32 looks like pixel art', min: 2, max: 255 },
  { key: 'bright', label: 'BRIGHT', tip: 'Brightness: the photo lighter or darker before its colours are chosen', min: -100, max: 100 },
  { key: 'contrast', label: 'CONTRAST', tip: 'Contrast: the lights and darks pushed apart, or pulled together', min: -100, max: 100 },
  { key: 'poster', label: 'POSTER', tip: 'Posterise: how many levels each of red, green and blue keeps (16 is all)', min: 2, max: 16 },
  { key: 'fit', label: 'FIT', tip: 'FILL cuts what does not fit, FIT shows all of it, STRETCH pulls it', min: 0, max: PH.FITS.length - 1, list: PH.FITS },
  { key: 'zoom', label: 'ZOOM', tip: 'How close: 100 is all the photo that fits, 800 an eighth of it', min: 100, max: 800 },
  { key: 'x', label: 'ACROSS', tip: 'The part of the photo shown, left to right. Or drag the photo', min: -100, max: 100 },
  { key: 'y', label: 'DOWN', tip: 'The part of the photo shown, top to bottom. Or drag the photo', min: -100, max: 100 },
];
const SET = /** @type {Record<string, PhotoSetting>} */ ({}); for (const q of PP.SETTINGS) SET[q.key] = q;
const own = () => { const u = PT.ui(); if (!u.opt) u.opt = {}; return u.opt.PHOTO || (u.opt.PHOTO = {}); };
PP.get = () => { const o = own(), out = /** @type {any} */ ({}); for (const q of PP.SETTINGS) out[q.key] = clamp(Math.round(+(o[q.key] == null ? /** @type {any} */ (PH.DEF)[q.key] : o[q.key]) || 0), q.min, q.max); return out; };
PP.put = v => { Object.assign(own(), v); };
// ======================================================================= the photo held, and what it makes
// a photo taken up (a file's, or a frame of the picture): the session's, as the brush picked up is.
PP.hold = (name, img) => {
  scaledWas={k:'',src:null,v:null};
  touchedWas={k:'',from:null,v:null};
  madeWas={k:'',from:null,pal:null,v:null};
  PP.src = img; PP.name = String(name || 'PHOTO').replace(/\.[^.]*$/, '').toUpperCase().slice(0, 24) || 'PHOTO'; };
C.engine.hold('photo', { get: () => ({ src: PP.src, name: PP.name }), put: (/** @type {any} */ v) => { PP.src = v.src; PP.name = v.name; }, passing: true });
// made in three steps, each kept while what it is made from is the same: the window scaled, the retouches, the colours
/** @type {{ k: string, src: PhotoImage | null, v: Uint8ClampedArray | null }} */ let scaledWas = { k: '', src: null, v: null };
/** @type {{ k: string, from: Uint8ClampedArray | null, v: Uint8ClampedArray | null }} */ let touchedWas = { k: '', from: null, v: null };
/** @type {{ k: string, from: Uint8ClampedArray | null, pal: number[] | null, v: PhotoMade | null }} */ let madeWas = { k: '', from: null, pal: null, v: null };
PP.made = s => {
  const src = PP.src; if (!src) return null;
  const o = PP.get(), pal = PT.palOf(s);
  const k1 = [o.fit, o.zoom, o.x, o.y].join(','); if (scaledWas.src !== src || scaledWas.k !== k1) scaledWas = { k: k1, src, v: PH.scale(src, PT.W, PT.H, PH.window(src.w, src.h, PT.W, PT.H, o)) };
  const sc = /** @type {Uint8ClampedArray} */ (scaledWas.v), k2 = [o.bright, o.contrast, o.poster].join(','); if (touchedWas.from !== sc || touchedWas.k !== k2) touchedWas = { k: k2, from: sc, v: PH.retouched(sc, o) };
  const tc = /** @type {Uint8ClampedArray} */ (touchedWas.v), k3 = [o.dither, o.own, o.colours].join(','); if (madeWas.from !== tc || madeWas.k !== k3 || madeWas.pal !== pal) madeWas = { k: k3, from: tc, pal, v: PH.coloured(tc, PT.W, PT.H, pal, o) };
  return madeWas.v;
};
// how far the photo can be dragged each way, in picture pixels, across and down (X or Y from 0 to 100)
PP.travel = () => { const src = PP.src; if (!src) return [0, 0]; const w = PH.window(src.w, src.h, PT.W, PT.H, PP.get()); return [Math.abs(src.w - w.w) / 2 * PT.W / w.w, Math.abs(src.h - w.h) / 2 * PT.H / w.h]; };
const same = (/** @type {number[]} */ a, /** @type {number[]} */ b) => a.length === b.length && a.every((v, k) => (v | 0) === (b[k] | 0));
// KEEP's ops: the photo as the frame shown (an empty slot: a new picture, the photo's name its name), and its palette
// the picture's. A picture of more frames whose palette changes has the other frames remapped to it, so they look as
// they did as nearly as the new colours allow (their key kept). The clip as one op: one undo step
PP.keepOps = s => {
  const u = PT.ui(), slot = u.slot, c = PT.clip(s, slot), m = PP.made(s); if (!m) return [];
  const enc = vid.frameTo(m.px);
  if (!c) return PT.room(s) ? vid.clipOps(s, slot, { name: PP.name || 'PICTURE ' + (slot + 1), n: 1, pal: m.pal.slice(), data: '', fd: [enc] }) : [];
  const k = clamp(u.frame | 0, 0, c.n - 1), newPal = !same(c.pal, m.pal);
  const fd = c.fd && c.fd.length === c.n ? c.fd.slice() : (vid.clipFrames(c) || []).map(vid.frameTo);
  if (newPal) for (let j = 0; j < c.n; ++j) { const px = j === k ? null : PT.frameOf(s, slot, j); if (px) fd[j] = vid.frameTo(PH.remap(px, PT.W, PT.H, c.pal, m.pal, { keep: 1 })); }
  if (!newPal && fd[k] === enc && c.fd && c.fd.length === c.n) return [];
  fd[k] = enc;
  return vid.clipOps(s, slot, Object.assign({}, c, { data: '', fd, n: fd.length, pal: m.pal.slice() }));
};
// IMPORT A PHOTO: a file picked through the machine's own layer (the browser's picker, a phone's), decoded by the
// screen (PP.decode: the browser's own decoder; none where there is no page)
PP.importFile = async () => {
  const L = root.S88L;
  if (!PP.decode || !L || !L.api) { Host.say('Photos come in from a file, in the browser'); return null; }
  const f = await L.api('importFile', ['png', 'jpg', 'jpeg']); if (!f || !f.base64) return null;
  const img = await PP.decode(f).catch(() => null);
  if (!img || !img.w || !img.h) { Host.say('Couldn\'t read ' + f.name); return null; }
  PP.hold(f.name, img); Host.say(PP.name + ': ' + img.w + ' X ' + img.h + '. KEEP makes it the picture');
  return img;
};
// ======================================================================= the commands
const has = (/** @type {CommandCtx} */ c) => !!PT.clip(c.s, PT.ui().slot);
const can = (/** @type {CommandCtx} */ c) => has(c) || PT.room(c.s);
/** @type {(c: CommandCtx) => [string, object] | null} */
const held = c => PP.src ? null : has(c) ? ['paint.photo.take', {}] : ['paint.clear', {}];
const NONE = 'No photo yet. IMPORT A PHOTO brings one in';
C.defs('vid', [
  { id:'paint.photo.disk',gen:()=>{const id=PP.disk?.keys().next().value;return id?{id}:null;},args:{id:'str'},writes:[],label:'PHOTO DISK',icon:'vidCapture',
    tip:'Open this photograph for retouching. Keep puts it in the current frame.',
    when:(_,a)=>!!PP.disk?.has(String(a.id)),whyNot:'Open the photo disk first',
    run:(_,a)=>{const entry=PP.disk?.get(String(a.id)),img=entry?.read();if(entry && img) PP.hold(entry.name,img);} },
  { id: 'paint.photo.import', outside: 'it reads a file', args: {}, label: 'IMPORT A PHOTO', short: 'IMPORT', icon: 'import', tip: 'A PNG or JPEG from a file, shown as the picture will have it', writes: [], gen: () => ({}),
    run: () => { if(PP.pickFile) PP.pickFile();else PP.importFile(); } },
  { id: 'paint.photo.take', needs: c => has(c) ? null : ['paint.clear', {}], args: {}, label: 'RETOUCH THIS FRAME', short: 'THIS FRAME', icon: 'pickup', tip: 'The frame shown taken up as the photo, to retouch and keep again', writes: [],
    when: has, whyNot: 'The slot is empty: nothing to retouch', gen: c => has(c) ? {} : null,
    run: c => { const u = PT.ui(), cl = /** @type {VidClip} */ (PT.clip(c.s, u.slot)), px = PT.frameOf(c.s, u.slot, clamp(u.frame | 0, 0, cl.n - 1)); if (px) PP.hold(cl.name, { w: PT.W, h: PT.H, data: PH.rgbaOf(px, cl.pal) }); } },
  { id: 'paint.photo.set', whyNot: (_c, a) => 'There is no setting called ' + a.key, args: { key: 'str', value: 'int' }, label: (c, a) => (SET[String(a.key)] || { label: 'A SETTING' }).label, noIcon: 'a number or a choice', writes: [],
    tip: (c, a) => (SET[String(a.key)] || { tip: 'A setting of the photo' }).tip, when: (c, a) => String(a.key) in SET,
    get: (c, a) => /** @type {any} */ (PP.get())[String(a.key)] | 0, opts: (c, a) => { const q = SET[String(a.key)]; return q && q.list ? q.list.slice() : []; },
    gen: (c, r) => { const q = PP.SETTINGS[rnd(r, PP.SETTINGS.length)]; return { key: q.key, value: q.min + rnd(r, q.max - q.min + 1) }; },
    run: (c, a) => { const q = SET[String(a.key)]; if (q) PP.put({ [q.key]: clamp(Math.round(+a.value || 0), q.min, q.max) }); } },
  { id: 'paint.photo.keep', needs: held, args: {}, label: 'KEEP THE PHOTO', short: 'KEEP', icon: 'check', tip: 'The photo as shown becomes this frame of the picture: one undo step',
    when: c => !!PP.src && can(c), whyNot: c => !PP.src ? NONE : 'The clip memory is full', gen: c => PP.src && can(c) ? {} : null,
    run: c => PP.keepOps(c.s) },
  { id: 'paint.photo.drop', needs: held, args: {}, label: 'PUT THE PHOTO AWAY', short: 'CANCEL', icon: 'del', tip: 'The photo let go, the picture left as it is', writes: [],
    when: () => !!PP.src, whyNot: NONE, gen: () => PP.src ? {} : null, run: () => { PP.hold('', null); } },
]);
})(typeof window !== 'undefined' ? window : globalThis);
