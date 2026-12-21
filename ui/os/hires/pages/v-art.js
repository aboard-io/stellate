// STELLATE 88 page: VID's LIBRARY, its CLIP ART and PHOTOS (docs/STELLATE88.md 43.37; os/app/art.js is their logic and
// commands). CLIP ART: the disk's drawers as buttons, the drawer's icons at twice their size, the icon picked large on a
// checker (the key's squares), its size, the slot it goes into, PUT IN SLOT and STAMP IN PAINT. PHOTOS: the drawers,
// the drawer's photos, the photo picked with its card (who took it, its licence), PUT IN SLOT and RETOUCH IN PAINT.
// v-vid.js's LIBRARY calls V.artLibrary when its kind is not FILMS. Defines V.artLibrary.
(function () {
'use strict';
const G = window.S88G, K = window.S88K, V = window.S88V, C = window.S88C;
const A = window.S88App, ART = A.art, PT = A.paint;
const { vid, SLOTS, slotName, bind } = A.vidParts; // (os/app/vid.js)
// PAINT's palette as the screen's colours (the icons are in it)
/** @type {string[] | null} */ let HEX = null;
const hex = (/** @type {number} */ c) => '#' + ((c >> 8) & 15).toString(16) + ((c >> 4) & 15).toString(16) + (c & 15).toString(16);
const pal = () => HEX || (HEX = PT.defPal().map(hex));
// an icon drawn, sc screen pixels a pixel (built once at each scale)
const icon = (/** @type {ArtIcon} */ q, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ sc) => {
  const P = pal(); G.pixmap('art.' + q.id + '.' + sc, q.w, q.h, sc, (i, j) => { const v = q.px[j * q.w + i]; return v ? P[v] : null; }, x, y);
};
// the key's squares under a picture (as PAINT shows colour 0)
const checker = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ s) => {
  G.fill(x, y, w, h, 'g10'); for (let j = 0; j * s < h; ++j) for (let i = (j & 1); i * s < w; i += 2) G.fill(x + i * s, y + j * s, Math.min(s, w - i * s), Math.min(s, h - j * s), 'g12');
};
// a photo's thumbnail: its PNG as the browser shows it
/** @type {Record<string, HTMLImageElement>} */ const thumbs = {};
ART.thumb = p => thumbs[p.id] || (typeof Image === 'undefined' ? null : (thumbs[p.id] = Object.assign(new Image(), { src: 'photos/' + p.file })));
// a row of drawers: buttons, as many to a row as fit, each its command
const drawers = (/** @type {string} */ id, /** @type {string} */ cmd, /** @type {string[]} */ cats, /** @type {number} */ cur, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w) => {
  const per = Math.max(1, Math.min(cats.length, Math.floor(w / 70))), rows = Math.ceil(cats.length / per);
  for (let r = 0; r < rows; ++r) {
    const part = cats.slice(r * per, (r + 1) * per);
    K.seg(id + r, x, y + r * 20, w * part.length / per, 18, { items: part.map((c, j) => ({ cmd, args: { value: r * per + j }, label: c, on: r * per + j === cur })), font: 'small', col: 'amber', ink: 'black', idOf: i => id + '.' + (r * per + i) });
  }
  return y + rows * 20;
};
const slotRow = (/** @type {Song} */ s, /** @type {number} */ x, /** @type {number} */ y) => K.pick('vid.libSlot', x, y, 104, 18, bind('vid.libSlot', {}, { label: null, opts: SLOTS.map(k => slotName(s, k)), short: (/** @type {number} */ k) => G.fit(slotName(s, SLOTS[k] ?? k), 82, 'small') }));

/** @param {number} x @param {number} y @param {number} w @param {number} h @param {Song} s */
function clipArt(x, y, w, h, s) {
  const list = ART.icons(), cats = ART.iconCats();
  if (!list.length) { K.elide('vid.artNone', x + 8, y + 40, w - 16, 'THE CLIP ART DISK COMES IN FROM CLIPART/ICONS.JSON', 'g6', 'small'); return; }
  K.elide('vid.artFrom', x + 8, y + 30, w - 16, 'CLIP ART DISK 1: ' + list.length + ' ICONS DRAWN FOR THE STELLATE 88, IN ' + cats.length + ' DRAWERS', 'g5', 'small');
  const cat = ART.artCat(); let ry = drawers('vid.artCat', 'vid.artCat', cats, cat, x + 8, y + 40, w - 16) + 4;
  // the drawer's icons, twice their size, as many to a row as fit
  const inn = ART.inCat(cat), cell = 38, cols = Math.max(1, Math.floor((w - 16) / cell)), sel = vid.ui().art | 0;
  inn.forEach(({ q, k }, j) => {
    const tx = x + 8 + (j % cols) * cell, ty = ry + Math.floor(j / cols) * cell, on = k === sel;
    G.fill(tx, ty, cell - 2, cell - 2, on ? 'g13' : 'g11'); icon(q, tx + 2, ty + 2, 2);
    if (on) G.frame(tx - 1, ty - 1, cell, cell, 'amber');
    K.region(tx, ty, cell - 2, cell - 2, { id: 'vid.artPick' + k, cmd: 'vid.artPick', args: { k }, tip: q.name, cursor: 'finger', click: () => C.exec('vid.artPick', { k }) });
  });
  ry += Math.ceil(inn.length / cols) * cell + 6;
  // the icon picked, large on the key's squares, and what it is
  const q = ART.icon(); if (!q) return;
  const big = 6, bs = q.w * big; checker(x + 8, ry, bs + 8, bs + 8, 8); icon(q, x + 12, ry + 4, big); G.frame(x + 8, ry, bs + 8, bs + 8, 'g8');
  const tx = x + bs + 26, tw = x + w - 8 - tx, k = ART.size(), at = ART.icons().indexOf(q);
  K.elide('vid.artName', tx, ry + 8, tw, q.name, 'ink', 'title');
  K.elide('vid.artCatOf', tx, ry + 26, tw, q.cat + ' · CAT. ART-' + String(at + 1).padStart(3, '0'), 'g5', 'small');
  K.elide('vid.artLic', tx, ry + 40, tw, 'DRAWN ' + q.w + ' X ' + q.h + ' · OURS, FREE TO USE', 'g5', 'small');
  K.label('vid.artSize.l', tx, ry + 63, 40, 'SIZE', 'g5', 'small');
  K.seg('vid.artSize', tx + 34, ry + 54, tw - 34, 18, Object.assign(bind('vid.artSize', {}), { opts: ART.SIZES.map(z => String(16 * z)), col: 'amber', ink: 'black', font: 'small' }));
  K.button('vid.artBrush', tx, ry + 78, tw, 18, { cmd: 'vid.artBrush', label: 'STAMP IN PAINT', icon: 'pickup' });
  ry += bs + 16;
  const room = ART.room(s, vid.ui().clip | 0);
  slotRow(s, x + 8, ry);
  K.button('vid.artPut', x + 116, ry, w - 124, 18, Object.assign({ cmd: 'vid.artPut', label: room ? 'PUT IN SLOT · ' + (16 * k) + ' X ' + (16 * k) : 'NO ROOM', icon: 'import' }, room ? {} : { disabled: true }));
  K.elide('vid.artHint', x + 8, ry + 30, w - 16, 'IN A SLOT, A SPRITE ON MOTION TAKES IT, ITS KEY LEFT OUT', 'g5', 'small');
}

/** @param {number} x @param {number} y @param {number} w @param {number} h @param {Song} s */
function photos(x, y, w, h, s) {
  const list = ART.photos(), cats = ART.photoCats();
  if (!list.length) { K.elide('vid.photoNone', x + 8, y + 40, w - 16, 'THE PHOTO DISK COMES IN FROM PHOTOS/INDEX.JSON', 'g6', 'small'); return; }
  K.elide('vid.photoFrom', x + 8, y + 30, w - 16, 'PHOTO DISK 1: ' + list.length + ' STOCK PHOTOS, EACH FREE OF RIGHTS', 'g5', 'small');
  const cat = ART.photoCat(); let ry = drawers('vid.photoCat', 'vid.photoCat', cats, cat, x + 8, y + 40, w - 16) + 4;
  const inn = ART.photosIn(cat), cols = 3, gap = 4, tw = Math.floor((w - 16 - (cols - 1) * gap) / cols), th = Math.round(tw * 0.625), sel = vid.ui().photo | 0;
  inn.forEach(({ p, k }, j) => {
    const tx = x + 8 + (j % cols) * (tw + gap), ty = ry + Math.floor(j / cols) * (th + gap), img = ART.thumb ? ART.thumb(p) : null, on = k === sel;
    G.fill(tx, ty, tw, th, 'black');
    if (img && img.complete && img.naturalWidth) G.image(img, tx, ty, tw, th); else K.elide('vid.photoT' + k, tx + 2, ty + th / 2, tw - 4, p.name, 'g8', 'small', 'center');
    if (on) G.frame(tx - 1, ty - 1, tw + 2, th + 2, 'amber');
    K.region(tx, ty, tw, th, { id: 'vid.photoPick' + k, cmd: 'vid.photoPick', args: { k }, tip: p.name, cursor: 'finger', click: () => C.exec('vid.photoPick', { k }) });
  });
  ry += Math.ceil(inn.length / cols) * (th + gap) + 4;
  const p = ART.photo(); if (!p) return;
  // the photo picked, and its card
  const pw = 160, ph = 100, img = ART.thumb ? ART.thumb(p) : null;
  G.fill(x + 8, ry, pw, ph, 'black'); if (img && img.complete && img.naturalWidth) G.image(img, x + 8, ry, pw, ph); G.frame(x + 8, ry, pw, ph, 'g8');
  const cx = x + pw + 16, cw = x + w - 8 - cx, at = ART.photos().indexOf(p);
  K.elide('vid.photoName', cx, ry + 8, cw, p.name, 'ink', G.tw(p.name, 'title') > cw ? 'ui' : 'title');
  const lines = [p.title || '', p.author ? 'BY ' + p.author : '', [p.year, 'CAT. PHOTO-' + String(at + 1).padStart(3, '0')].filter(Boolean).join(' · '), p.licence || ''];
  lines.forEach((t, j) => K.elide('vid.photoCard' + j, cx, ry + 26 + j * 14, cw, String(t).toUpperCase(), j === 3 ? 'ink' : 'g5', 'small'));
  ry += ph + 6;
  K.elide('vid.photoNote', x + 8, ry + 6, w - 16, String(p.note || '').toUpperCase(), 'g5', 'small');
  ry += 16;
  const room = ART.room(s, vid.ui().clip | 0);
  slotRow(s, x + 8, ry);
  K.button('vid.photoPut', x + 116, ry, w - 124, 18, Object.assign({ cmd: 'vid.photoPut', label: room ? 'PUT IN SLOT' : 'NO ROOM', icon: 'import' }, room ? {} : { disabled: true }));
  K.button('vid.photoPaint', x + 8, ry + 22, w - 16, 18, { cmd: 'vid.photoPaint', label: 'RETOUCH IN PAINT', icon: 'pencil' });
}

V.artLibrary = (x, y, w, h, s) => { if (ART.kind() === 1) clipArt(x, y, w, h, s); else photos(x, y, w, h, s); };
})();
