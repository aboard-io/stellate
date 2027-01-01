// PHOTO DISK 1 (the Library beside VideoLab's Paint: ui/video-studio.js): every photo is a 320 x 200 picture with its source,
// author and a public-domain or CC0 licence, in ui/CREDITS.txt too.
'use strict';
module.exports = (H, assert) => {
  const PT = window.S88App.paint;
  const fs = require('fs'), path = require('path'), zlib = require('zlib'), UI = path.join(__dirname, '..', '..', 'ui');
  const T = {};
  /** a PNG of 8-bit indexes as tools/make_photos.mjs writes one (a row is left alone, or told from the one before it or over it) */
  const read = (/** @type {Buffer} */ b) => {
    let w = 0, h = 0, kind = '';
    /** @type {Buffer[]} */ const idat = [];
    /** @type {number[]} */ const pal = [];
    for (let at = 8; at + 8 <= b.length; at += 12 + b.readUInt32BE(at)) {
      const t = b.toString('latin1', at + 4, at + 8), d = b.subarray(at + 8, at + 8 + b.readUInt32BE(at));
      if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); kind = d[8] + ' ' + d[9]; }
      else if (t === 'PLTE') for (let i = 0; i + 2 < d.length; i += 3) pal.push(((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4));
      else if (t === 'IDAT') idat.push(d);
    }
    while (pal.length < 256) pal.push(0);
    const raw = zlib.inflateSync(Buffer.concat(idat)), px = new Uint8Array(w * h);
    for (let y = 0; y < h; ++y) for (let x = 0, how = raw[y * (w + 1)]; x < w; ++x) {
      assert(how < 3, 'a row is told in a way this test does not read');
      px[y * w + x] = raw[y * (w + 1) + 1 + x] + (how === 1 && x ? px[y * w + x - 1] : how === 2 && y ? px[(y - 1) * w + x] : 0);
    }
    return { w, h, kind, px, pal };
  };

  T['art: the photo disk: every photo a picture with its source and a free licence'] = () => {
    const photos = JSON.parse(fs.readFileSync(path.join(UI, 'photos', 'index.json'), 'utf8')), credits = fs.readFileSync(path.join(UI, 'CREDITS.txt'), 'utf8');
    assert(photos.length >= 8, 'photos: ' + photos.length);
    let size = 0;
    for (const p of photos) {
      assert(/^(Public domain|CC0)/.test(p.licence) && p.author && p.title && p.note && /^https:\/\//.test(p.page) && /^https:\/\//.test(p.url), p.id + ': its licence, author, title, note and page');
      assert(credits.includes(p.page), p.id + ': in ui/CREDITS.txt');
      const b = fs.readFileSync(path.join(UI, 'photos', p.file)), d = read(b); size += b.length;
      assert(d.w === 320 && d.h === 200 && d.kind === '8 3', p.id + ': a picture of 320 x 200 in a palette');
      assert.deepStrictEqual(d.pal.slice(0, 192), PT.defPal().slice(0, 192), p.id + ': PAINT\'s palette to 191, its colours past it');
      assert(!d.px.some(v => v < 192), p.id + ': its pixels in its own colours, 192 up');
    }
    assert(size < 4096 * 1024, 'the photo disk is modest: ' + Math.round(size / 1024) + ' KB');
  };

  return T;
};
