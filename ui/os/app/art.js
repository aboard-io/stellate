// STELLATE 88 core: PHOTO DISK 1 (docs/STELLATE88.md 43.37), VID's raw pictures beside the films: stock photos
// (tools/make_photos.mjs: ui/photos/*.png, each a PAINT picture already, 320 x 200 in a palette of its own, made by
// PAINT's photo maths). One goes into a clip slot as a picture (one undo step; a SPRITE on MOTION takes a slot's
// picture, a CLIP source plays it), or is PAINT's photo to retouch. Its logic and commands, no drawing. Defines S88App.art.
(function () {
'use strict';
const Host = window.S88Host;
const C = window.S88C;
const A = window.S88App;
const L = window.S88L;
const P64 = window.S88PNG;
const vid = A.vid, PT = A.paint, clamp = Host.clamp;
const ART = A.art = /** @type {ArtApi} */ ({});
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
// what LIBRARY shows (vid.ui().libKind)
ART.KINDS = ['FILMS', 'PHOTOS'];
ART.kind = () => clamp(vid.ui().libKind | 0, 0, ART.KINDS.length - 1);
// its number on the disk's catalogue card
const catNo = (/** @type {string} */ pre, /** @type {number} */ k) => pre + '-' + String(k + 1).padStart(3, '0');
// ======================================================================= the photos
// ui/photos/index.json: each { id, name, cat, file, title, author, year, licence, page, note }; its picture a PNG of
// 8-bit indexes whose palette is the picture's (256 entries, each gun a multiple of 17)
/** @type {ArtPhoto[] | null} */
let photos = null;
/** @type {Promise<void> | null} */
let photoWait = null;
ART.setPhotos = list => { photos = Array.isArray(list) ? list : []; photoWait = null; };
ART.photos = () => { if (!photos && !photoWait) photoWait = L.fetchJSON('photos/index.json').then(v => { photos = Array.isArray(v) ? /** @type {ArtPhoto[]} */ (v) : []; }); return photos || []; };
ART.photosReady = () => { ART.photos(); return photoWait || Promise.resolve(); };
ART.photoCats = () => { const cats = /** @type {string[]} */ ([]); for (const p of ART.photos()) if (cats.indexOf(p.cat) < 0) cats.push(p.cat); return cats; };
ART.photoCat = () => clamp(vid.ui().photoCat | 0, 0, Math.max(0, ART.photoCats().length - 1));
ART.photosIn = cat => { const c = ART.photoCats()[cat]; return ART.photos().map((p, k) => ({ p, k })).filter(e => e.p.cat === c); };
ART.photo = () => { const l = ART.photos(); return l[clamp(vid.ui().photo | 0, 0, Math.max(0, l.length - 1))] || null; };
// a PNG of 8-bit indexes (colour type 3, no interlace) read: its pixels and its palette as 12-bit colours. Null when
// it is not one
ART.readPNG = async bytes => {
  const b = bytes, u32 = (/** @type {number} */ i) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
  if (!b || b.length < 33 || b[0] !== 137 || b[1] !== 80) return null;
  let w = 0, h = 0, at = 8; const idat = /** @type {Uint8Array[]} */ ([]), pal = /** @type {number[]} */ ([]);
  while (at + 8 <= b.length) {
    const n = u32(at), t = String.fromCharCode(b[at + 4], b[at + 5], b[at + 6], b[at + 7]), d = b.subarray(at + 8, at + 8 + n);
    if (t === 'IHDR') { w = u32(at + 8); h = u32(at + 12); if (d[8] !== 8 || d[9] !== 3 || d[12]) return null; }
    else if (t === 'PLTE') for (let i = 0; i + 2 < d.length; i += 3) pal.push(((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4));
    else if (t === 'IDAT') idat.push(d);
    else if (t === 'IEND') break;
    at += 12 + n;
  }
  if (!w || !h || !idat.length) return null;
  const all = new Uint8Array(idat.reduce((s, d) => s + d.length, 0)); let o = 0; for (const d of idat) { all.set(d, o); o += d.length; }
  const raw = await P64.inflate(all), px = new Uint8Array(w * h);
  if (raw.length < (w + 1) * h) return null;
  for (let y = 0; y < h; ++y) {
    const f = raw[y * (w + 1)], row = raw.subarray(y * (w + 1) + 1, (y + 1) * (w + 1)), up = y ? px.subarray((y - 1) * w, y * w) : null, out = px.subarray(y * w, (y + 1) * w);
    for (let x = 0; x < w; ++x) {
      const a = x ? out[x - 1] : 0, c = up && x ? up[x - 1] : 0, bb = up ? up[x] : 0;
      let v = row[x];
      if (f === 1) v += a; else if (f === 2) v += bb; else if (f === 3) v += (a + bb) >> 1;
      else if (f === 4) { const p = a + bb - c, pa = Math.abs(p - a), pb = Math.abs(p - bb), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? bb : c; }
      out[x] = v & 255;
    }
  }
  while (pal.length < 256) pal.push(0);
  return { w, h, px, pal: pal.slice(0, 256) };
};
// a photo's picture, read once: { px, pal } (320 x 200), or null while it comes in or when it cannot be read
/** @type {Record<string, ArtPicture | null>} */
ART.pictures = {};
/** @type {Record<string, Promise<ArtPicture | null>>} */
const reading = {};
ART.load = p => reading[p.id] || (reading[p.id] = L.fetchBytes('photos/' + p.file).then(b => b ? ART.readPNG(b) : null).then(r => {
  const ok = r && r.w === PT.W && r.h === PT.H ? { px: r.px, pal: r.pal } : null; ART.pictures[p.id] = ok; return ok; }).catch(() => (ART.pictures[p.id] = null)));
// a photo as a picture in a slot: its card the photo's (who took it and its licence in the note and the card; its page
// kept, never shown)
ART.photoClip = (p, d) => {
  const at = ART.photos().indexOf(p);
  return { name: String(p.name).toUpperCase().slice(0, 24), n: 1, pal: d.pal.slice(), data: '', fd: [vid.frameTo(d.px)], note: (String(p.note || '') + (p.author ? ' By ' + p.author + '.' : '')).slice(0, 200),
    url: String(p.page || ''), title: String(p.title || '').slice(0, 60), year: String(p.year || '').slice(0, 12), cat: catNo('PHOTO', at < 0 ? 0 : at), licence: String(p.licence || '').slice(0, 40) };
};
// ======================================================================= a picture into a slot
// room for one frame in the slot (its own frames given back)
ART.room = (s, slot) => vid.clipBytes(s) - ((vid.clips(s)[slot] || { n: 0 }).n * PT.FRAME_BYTES) + PT.FRAME_BYTES <= vid.CLIP_RAM;
const slotNow = () => clamp(vid.ui().clip | 0, 0, vid.CLIP_SLOTS - 1);
// a photo put in once it has come in (the command's ops when it already has; else dispatched as it arrives)
ART.putPhoto = async (slot, p) => {
  const d = ART.pictures[p.id] || await ART.load(p);
  if (!d) { Host.say('Couldn\'t read ' + p.name); return null; }
  if (!ART.room(window.S88.song, slot)) { Host.say('The clip memory is full'); return null; }
  const clip = ART.photoClip(p, d);
  window.S88Doc.dispatch(vid.clipOps(window.S88.song, slot, clip), { label: 'PHOTO FROM THE DISK' });
  Host.say('Clip ' + (slot + 1) + ': ' + clip.name);
  return clip;
};
// ======================================================================= the commands
const NO_ROOM = 'The clip memory is full. Empty a slot first';
// a view of VID shown
const go = (/** @type {string} */ name) => { vid.ui().view = vid.VIEWS.indexOf(name); };
const toPaint = () => go('PAINT');
C.defs('vid', [
  { id: 'vid.libKind', args: { value: 'int' }, label: 'LIBRARY', noIcon: 'a choice', tip: 'Show films or photos', get: () => ART.kind(), opts: () => ART.KINDS.slice(),
    on: (c, a) => ART.kind() === (a.value | 0), gen: (c, r) => ({ value: rnd(r, ART.KINDS.length) }), run: (c, a) => { vid.ui().libKind = clamp(a.value | 0, 0, ART.KINDS.length - 1); } },
  { id: 'vid.libOpen', args: { value: 'int' }, label: (c, a) => (a.value | 0) === 1 ? 'STOCK PHOTOS' : 'THE LIBRARY', icon: 'open',
    tip: (c, a) => (a.value | 0) === 1 ? 'The photo disk on LIBRARY: a stock photo to put in a slot or retouch' : 'The film library',
    gen: (c, r) => ({ value: rnd(r, ART.KINDS.length) }), run: (c, a) => { vid.ui().libKind = clamp(a.value | 0, 0, ART.KINDS.length - 1); go('LIBRARY'); } },
  // the photos
  { id: 'vid.photoCat', args: { value: 'int' }, label: 'CATEGORY', noIcon: 'a choice', tip: 'Which of the photo disk\'s drawers is shown', get: () => ART.photoCat(), opts: () => ART.photoCats().slice(),
    on: (c, a) => ART.photoCat() === (a.value | 0), gen: (c, r) => { const n = ART.photoCats().length; return n ? { value: rnd(r, n) } : null; },
    run: (c, a) => { const u = vid.ui(); u.photoCat = clamp(a.value | 0, 0, Math.max(0, ART.photoCats().length - 1)); const f = ART.photosIn(u.photoCat)[0]; if (f) { u.photo = f.k; ART.load(f.p); } } },
  { id: 'vid.photoPick', args: { k: 'int' }, label: 'PHOTO', noIcon: 'its picture', tip: 'A stock photo: its card below. Put it in a slot, or retouch it in PAINT',
    on: (c, a) => (vid.ui().photo | 0) === (a.k | 0), gen: (c, r) => { const n = ART.photos().length; return n ? { k: rnd(r, n) } : null; },
    run: (c, a) => { const u = vid.ui(), l = ART.photos(), k = clamp(a.k | 0, 0, Math.max(0, l.length - 1)), p = l[k]; u.photo = k; if (p) { u.photoCat = Math.max(0, ART.photoCats().indexOf(p.cat)); ART.load(p); } } },
  { id: 'vid.photoPut', args: {}, label: 'PUT IN SLOT', icon: 'import', tip: () => 'The photo as a picture in clip slot ' + (slotNow() + 1) + ', its card with it',
    when: c => !!ART.photo() && ART.room(c.s, slotNow()), whyNot: c => !ART.photo() ? 'The photo disk is still coming in' : NO_ROOM, gen: c => ART.photo() && ART.room(c.s, slotNow()) ? {} : null,
    run: c => { const p = ART.photo(); if (!p) return []; const d = ART.pictures[p.id]; if (d) return vid.clipOps(c.s, slotNow(), ART.photoClip(p, d)); ART.putPhoto(slotNow(), p); return []; } },
  { id: 'vid.photoPaint', args: {}, label: 'RETOUCH IN PAINT', short: 'RETOUCH', icon: 'pencil', tip: () => 'The photo to PAINT\'s PHOTO panel, for slot ' + (slotNow() + 1) + ': KEEP stores it', writes: [],
    when: () => !!ART.photo(), whyNot: 'The photo disk is still coming in', gen: () => ART.photo() ? {} : null,
    run: () => {
      const p = ART.photo(); if (!p) return;
      const go = (/** @type {ArtPicture | null} */ d) => { if (!d || !PT.photo) return; const u = PT.ui(); u.slot = slotNow(); u.frame = 0; PT.photo.hold(p.name, { w: PT.W, h: PT.H, data: PT.photo.maths.rgbaOf(d.px, d.pal) }); toPaint(); };
      const d = ART.pictures[p.id]; if (d) go(d); else ART.load(p).then(go);
    } },
]);
})();
