// PHOTO DISK 1 (docs/STELLATE88.md 43.37): every photo is a 320 x 200 picture with its source, author and a
// public-domain or CC0 licence, in ui/CREDITS.txt too.
'use strict';
module.exports = (H, assert) => {
  const A = window.S88App, ART = A.art, PT = A.paint;
  const fs = require('fs'), path = require('path'), UI = path.join(__dirname, '..', '..', 'ui');
  const T = {};

  T['art: the photo disk loads: every photo a picture with its source and a free licence'] = async () => {
    await ART.photosReady();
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
  };

  return T;
};
