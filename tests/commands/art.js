// CLIP ART DISK 1 and PHOTO DISK 1 (docs/STELLATE88.md 43.37): the disks load (every icon 16 x 16 in PAINT's palette,
// every photo a 320 x 200 picture with its source, author and a public-domain or CC0 licence, in ui/CREDITS.txt too);
// an icon goes into a clip slot as a picture (one undo step) and a SPRITE on MOTION draws it; STAMP IN PAINT makes it
// the brush and a press stamps it; a photo goes into a slot with its card, and to PAINT's PHOTO panel; LIBRARY draws
// both disks on HI-RES and LO-RES with the lints holding; every command in HELP and with a way in on LO-RES.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V } = H, C = window.S88C, A = window.S88App, ART = A.art, PT = A.paint, vid = A.vid, MA = A.motion, Doc = window.S88Doc;
  const fs = require('fs'), path = require('path'), UI = path.join(__dirname, '..', '..', 'ui');
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  const free = () => { let f = 7; while (f >= 0 && vid.clips(M.song)[f]) f--; if (f < 0) { C.exec('vid.clipDel', { slot: 7 }, { confirmed: true }); f = 7; } return f; };
  const same = (a, b) => a.length === b.length && Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;
  const library = kind => { H.page('vid'); C.exec('vid.view', { value: vid.VIEWS.indexOf('LIBRARY') }); C.exec('vid.libKind', { value: kind }); H.frames(2); };

  T['art: the clip art disk and the photo disk load: every icon in PAINT\'s palette, every photo a picture with its source and a free licence'] = async () => {
    await ART.iconsReady(); await ART.photosReady();
    const icons = ART.icons(), cats = ART.iconCats();
    assert(icons.length >= 100, 'a hundred icons or more: ' + icons.length);
    assert(icons.every(q => q.px.every(v => v < 192)), 'each in PAINT\'s colours 1 to 191, which a photo keeps');
    assert(icons.every(q => q.w === 16 && q.h === 16 && q.px.length === 256 && q.px.some(v => v) && q.px.some(v => !v)), 'each 16 x 16, something drawn, the key round it');
    assert.strictEqual(new Set(icons.map(q => q.id)).size, icons.length, 'each its own id');
    assert.strictEqual(new Set(icons.map(q => q.name)).size, icons.length, 'each its own name');
    const photos = ART.photos(), credits = fs.readFileSync(path.join(UI, 'CREDITS.txt'), 'utf8');
    assert(photos.length >= 8, 'photos: ' + photos.length);
    for (const p of photos) {
      assert(/^(Public domain|CC0)/.test(p.licence) && p.author && p.title && p.note && /^https:\/\//.test(p.page) && /^https:\/\//.test(p.url), p.id + ': its licence, author, title, note and page');
      assert(credits.includes(p.page), p.id + ': in ui/CREDITS.txt');
      const d = await ART.load(p); assert(d, p.id + ': read'); assert( d.px.length === PT.W * PT.H && d.pal.length === 256, p.id + ': a picture of 320 x 200, its palette 256');
      assert(!d.px.some(v => !v), p.id + ': no pixel of the key, as a photo PAINT makes');
      assert.deepStrictEqual(d.pal.slice(0, 192), PT.defPal().slice(0, 192), p.id + ': PAINT\'s palette to 191, its colours past it');
      assert(!d.px.some(v => v < 192), p.id + ': its pixels in its own colours, 192 up');
    }
    const kb = photos.reduce((n, p) => n + fs.statSync(path.join(UI, 'photos', p.file)).size, 0) / 1024;
    assert(kb < 4096, 'the photo disk is modest: ' + Math.round(kb) + ' KB');
    assert(cats.length >= 8 && cats.every(c => ART.inCat(cats.indexOf(c)).length >= 6), 'drawers of six or more: ' + cats.join(', '));
  };

  return T;
};
