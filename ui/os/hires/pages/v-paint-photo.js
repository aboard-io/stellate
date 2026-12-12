// STELLATE 88 page: VID's PAINT view, PHOTO (docs/STELLATE88.md 43.18; os/app/paint-photo.js is its maths, its state and
// its commands): the panel (IMPORT A PHOTO, THIS FRAME, the dither, the palette and its colours, brightness, contrast,
// posterise, the fit and the zoom, KEEP and CANCEL), the photo shown over the canvas as the picture will have it while
// the panel is open (made again at each change; a drag moves the part of the photo shown), and the file's decoding (the
// browser's own decoder, the photo no bigger than a picture needs). Added to v-paint.js's registries.
(function () {
'use strict';
const M = window.S88, G = window.S88G, K = window.S88K, V = window.S88V, C = window.S88C, P64 = window.S88PNG;
const A = window.S88App, PT = A.paint, PP = PT.photo, PH = PP.maths;
// ======================================================================= the file decoded
// a picked file as RGBA: its longest side LONG pixels at most (four times the picture's width: ZOOM still has pixels
// to show, and a change is made again at once)
const LONG = 1280;
if (typeof document !== 'undefined' && typeof Image !== 'undefined' && typeof URL !== 'undefined' && typeof Blob !== 'undefined') PP.decode = f => new Promise((resolve, reject) => {
  const type = 'image/' + String(f.name.split('.').pop() || 'png').toLowerCase().replace('jpg', 'jpeg'), url = URL.createObjectURL(new Blob([/** @type {BlobPart} */ (/** @type {unknown} */ (P64.fromB64(f.base64)))], { type })), img = new Image();
  img.onload = () => {
    const sw = img.naturalWidth, sh = img.naturalHeight, k = Math.min(1, LONG / Math.max(sw, sh, 1)), w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k)), data = sw && sh ? G.rgbaOf(img, w, h) : null;
    URL.revokeObjectURL(url); resolve(data ? { w, h, data } : null);
  };
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('not a picture')); };
  img.src = url;
});
// ======================================================================= the photo over the canvas
/** @type {RgbaCanvas | null} */ let cvs = null;
/** @type {PhotoMade | null} */ let shown = null;
const rgba = new Uint8ClampedArray(PT.W * PT.H * 4), rgba32 = new Uint32Array(rgba.buffer);
/** @type {{ mx: number, my: number, x: number, y: number } | null} */ let drag = null;
// v-paint.js asks before it draws the frame: true when the photo is shown in its place (the canvas is then the
// photo's: a drag moves the part of it shown, and no tool draws under it)
V.paintCover = v => {
  if (!PP.src || !PP.live || PT.ui().panel !== 'PHOTO') { drag = null; return false; }
  const m = PP.made(M.song); if (!m) return false;
  if (shown !== m) {
    for (let i = 0; i < m.px.length; ++i) { const c = m.pal[m.px[i]] | 0; rgba32[i] = (0xFF000000 | (((c & 15) * 17) << 16) | ((((c >> 4) & 15) * 17) << 8) | (((c >> 8) & 15) * 17)) >>> 0; }
    if (!cvs) cvs = G.rgbaCanvas(PT.W, PT.H);
    if (cvs) cvs.put(rgba);
    shown = m;
  }
  if (cvs) G.imageCrop(cvs.canvas, v.zx, v.zy, v.vw, v.vh, v.x, v.y, v.w, v.h); else G.fill(v.x, v.y, v.w, v.h, 'black');
  const move = (/** @type {number} */ mx, /** @type {number} */ my) => {
    const d = drag, t = PP.travel(); if (!d) return;
    for (const [key, at, from, room] of /** @type {['x' | 'y', number, number, number][]} */ ([['x', mx - d.mx, d.x, t[0]], ['y', my - d.my, d.y, t[1]]])) {
      if (room < 1) continue;
      const val = Math.max(-100, Math.min(100, Math.round(from - at / v.scale / room * 100)));
      if (val !== PP.get()[key]) C.exec('paint.photo.set', { key, value: val });
    }
  };
  K.region(v.x, v.y, v.w, v.h, { id: 'paint.photo.canvas', cursor: 'hand', cmd: 'paint.photo.set', args: { key: 'x' }, tip: 'The photo as the picture will have it. Drag: the part of it shown',
    down: (mx, my) => { const o = PP.get(); drag = { mx, my, x: o.x, y: o.y }; }, move, up: () => { drag = null; } });
  return true;
};
// what is held, in a line (LO-RES's PHOTO rows say it too)
V.paintPhotoStatus = () => {
  const s = PP.src, m = s && PP.live ? PP.made(M.song) : null;
  return !s ? 'NO PHOTO YET' : PP.name + ' ' + s.w + ' X ' + s.h + (m ? ', ' + new Set(m.px).size + ' COLOURS' : ', KEPT');
};
// ======================================================================= the panel
const FMT = /** @type {Record<string, (v: number) => string>} */ ({ poster: v => v >= 16 ? 'OFF' : String(v), zoom: v => v + '%' });
V.paintPhotoFmt = FMT;
V.paintPanels.PHOTO = (x, y, w, h) => {
  const half = K.cols(x, w, ['1fr', '1fr'], 4), SET = /** @type {Record<string, PhotoSetting>} */ ({}); for (const q of PP.SETTINGS) SET[q.key] = q;
  const bar = (/** @type {string} */ key, /** @type {number} */ bx, /** @type {number} */ by, /** @type {number} */ bw) => { const q = SET[key], b = C.bind('paint.photo.set', { key });
    K.bar('paint.photo.' + key, bx, by, bw, 18, Object.assign(b, { label: q.label, col: 'amber', min: q.min, max: q.max, fmt: FMT[key], set: K.onChange(C.bind('paint.photo.set', { key })) })); };
  const seg = (/** @type {string} */ key, /** @type {number} */ bx, /** @type {number} */ by, /** @type {number} */ bw, /** @type {string[]} */ opts) => K.seg('paint.photo.' + key, bx, by, bw, 18, Object.assign(C.bind('paint.photo.set', { key }), { opts, col: 'amber', ink: 'black', font: 'small' }));
  const step = Math.max(19, Math.min(22, Math.floor((h + 2) / 6)));
  let yy = y;
  // (STOCK PHOTOS: the photo disk on LIBRARY, 43.37)
  const three = K.cols(x, w, ['1fr', '1fr', '1fr'], 4);
  K.button('paint.photo.import', three[0][0], yy, three[0][1], 18, { cmd: 'paint.photo.import', args: {}, label: 'IMPORT A PHOTO', font: 'small' });
  K.button('paint.photo.take', three[1][0], yy, three[1][1], 18, { cmd: 'paint.photo.take', args: {}, label: 'THIS FRAME', font: 'small' });
  K.button('paint.photo.disk', three[2][0], yy, three[2][1], 18, { cmd: 'vid.libOpen', args: { value: 2 }, label: 'STOCK PHOTOS', font: 'small' }); yy += step;
  K.label('paint.photo.dl', x + 2, yy + 9, 44, 'DITHER', 'ink', 'small'); seg('dither', x + 48, yy, w - 48, PH.DITHERS); yy += step;
  seg('own', half[0][0], yy, half[0][1], ['PICTURE\'S', 'ITS OWN']); bar('colours', half[1][0], yy, half[1][1]); yy += step;
  bar('bright', half[0][0], yy, half[0][1]); bar('contrast', half[1][0], yy, half[1][1]); yy += step;
  bar('poster', half[0][0], yy, half[0][1]); bar('zoom', half[1][0], yy, half[1][1]); yy += step;
  seg('fit', half[0][0], yy, half[0][1], PH.FITS);
  const two = K.cols(half[1][0], half[1][1], ['1fr', '1fr'], 4);
  K.button('paint.photo.keep', two[0][0], yy, two[0][1], 18, { cmd: 'paint.photo.keep', args: {}, label: 'KEEP', icon: null, font: 'small', primary: !!(PP.src && PP.live) });
  K.button('paint.photo.drop', two[1][0], yy, two[1][1], 18, { cmd: 'paint.photo.drop', args: {}, label: 'CANCEL', icon: null, font: 'small' });
};
})();
