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

  T['art: an icon into a clip slot (one undo step), a SPRITE on MOTION draws it; STAMP IN PAINT stamps it'] = async () => {
    await ART.iconsReady();
    const slot = free(); library(1);
    for (const id of ['vid.libKind.1', 'vid.artCat.0', 'vid.artSize.1', 'vid.libSlot', 'vid.artPut', 'vid.artBrush']) assert(H.hit(id), 'CLIP ART: ' + id);
    const cats = ART.iconCats(), c2 = Math.min(2, cats.length - 1); H.clickId('vid.artCat.' + c2);
    assert.strictEqual(ART.artCat(), c2, 'a drawer pressed'); const e = ART.inCat(c2)[1]; assert(e && H.hit('vid.artPick' + e.k), 'its icons shown');
    H.clickId('vid.artPick' + e.k); assert.strictEqual(ART.icon(), e.q, 'an icon pressed');
    lints('LIBRARY\'s CLIP ART');
    // into the slot, at twice its size: one undo step, a picture in PAINT's palette with the icon in its middle
    C.exec('vid.libSlot', { value: slot }); C.exec('vid.artSize', { value: 1 });
    const h0 = Doc.history.length; assert.notStrictEqual(C.exec('vid.artPut', {}), false);
    assert.strictEqual(Doc.history.length, h0 + 1, 'one undo step');
    const cl = vid.clips(M.song)[slot]; assert(cl && cl.n === 1 && cl.name === e.q.name && cl.licence === 'Ours' && /^ART-\d{3}$/.test(cl.cat), 'a picture with its card');
    assert.deepStrictEqual(cl.pal, PT.defPal(), 'in PAINT\'s palette');
    const px = PT.frameOf(M.song, slot, 0), x0 = (PT.W - 32) >> 1, y0 = (PT.H - 32) >> 1;
    let ok = true, n = 0; for (let y = 0; y < PT.H; ++y) for (let x = 0; x < PT.W; ++x) { const inn = x >= x0 && x < x0 + 32 && y >= y0 && y < y0 + 32, want = inn ? e.q.px[((y - y0) >> 1) * 16 + ((x - x0) >> 1)] : 0; if (px[y * PT.W + x] !== want) ok = false; if (want) n++; }
    assert(ok, 'the icon doubled in the middle, the key round it');
    // a SPRITE takes the slot's picture: its pixels on the stage, each an icon's colour
    const sceneSlot = slot === 0 ? 1 : 0;
    C.exec('motion.scene', { value: 3 }); if (MA.scene(M.song)) C.exec('motion.remove');
    C.exec('motion.new', { slot: sceneSlot }); C.exec('motion.add', { kind: 'SPRITE' }); C.exec('motion.set', { key: 'clip', value: slot });
    const sh = MA.shape(M.song); assert(sh && sh.kind === 'SPRITE' && (sh.clip | 0) === slot, 'a SPRITE of the slot');
    const r = MA.render(M.song, 3, 0), drawn = [...r.px].filter(v => v).length, used = new Set([...e.q.px].filter(v => v));
    assert(drawn > n * 0.9 && drawn <= n, 'the sprite drawn: ' + drawn + ' of the icon\'s ' + n + ' pixels');
    assert([...r.px].filter(v => v).every(v => used.has(v)), 'in the icon\'s colours');
    while (Doc.history.length > h0 + 1) V.undo();
    V.undo(); assert(!vid.clips(M.song)[slot], 'undo takes the picture out');
    // STAMP IN PAINT: the brush, MATTE, DRAW, on PAINT; a press on an empty slot stamps it there
    C.exec('vid.artSize', { value: 0 }); C.exec('vid.libSlot', { value: slot }); C.exec('vid.artBrush', {});
    assert(PT.custom && PT.custom.w === 16 && PT.custom.key === 0 && same(PT.custom.px, e.q.px), 'the icon as the brush');
    assert.deepStrictEqual([PT.ui().tool, PT.modeName(), vid.VIEWS[vid.ui().view]], ['DRAW', 'MATTE', 'PAINT'], 'drawn with at once, on PAINT');
    assert.strictEqual(PT.ui().slot, slot, 'on the slot picked'); const h1 = Doc.history.length;
    C.exec('paint.stroke', { pts: [[100, 60]] }); assert.strictEqual(Doc.history.length, h1 + 1, 'a stamp, one undo step');
    const f = PT.frameOf(M.song, slot, 0); let hit = true; for (let y = 0; y < 16; ++y) for (let x = 0; x < 16; ++x) { const v = e.q.px[y * 16 + x]; if (v && f[(52 + y) * PT.W + 92 + x] !== v) hit = false; }
    assert(hit, 'stamped where pressed, held by its middle');
    V.undo(); assert(!vid.clips(M.song)[slot], 'and undone');
    PT.setCustom(null);
  };

  T['art: a photo into a slot with its card, and to PAINT\'s PHOTO panel; LIBRARY\'s PHOTOS draw'] = async () => {
    await ART.photosReady();
    const slot = free(); library(2); const p0 = ART.photosIn(0)[0]; assert(p0, 'a photo in the first drawer');
    const d0 = await ART.load(p0.p); assert(d0, 'read: ' + p0.p.file); H.frames(1);
    for (const id of ['vid.libKind.2', 'vid.photoCat.0', 'vid.photoPick' + p0.k, 'vid.libSlot', 'vid.photoPut', 'vid.photoPaint']) assert(H.hit(id), 'PHOTOS: ' + id);
    H.clickId('vid.photoPick' + p0.k); assert.strictEqual(ART.photo(), p0.p);
    lints('LIBRARY\'s PHOTOS');
    C.exec('vid.libSlot', { value: slot }); const h0 = Doc.history.length;
    assert.notStrictEqual(C.exec('vid.photoPut', {}), false); assert.strictEqual(Doc.history.length, h0 + 1, 'one undo step');
    const d = ART.pictures[p0.p.id], cl = vid.clips(M.song)[slot];
    assert(cl && same(PT.frameOf(M.song, slot, 0), d.px) && cl.pal.every((c, i) => c === d.pal[i]), 'its pixels and palette');
    assert(cl.licence === String(p0.p.licence).slice(0, 40) && cl.url === p0.p.page && cl.title === String(p0.p.title).slice(0, 60) && cl.note.includes(p0.p.author), 'its card: licence, page kept, title, who took it');
    // an icon stamped on the photo keeps its own colours (the photo's are 192 up)
    await ART.iconsReady(); const q = ART.icons()[5]; C.exec('vid.artPick', { k: 5 }); C.exec('vid.artSize', { value: 0 }); C.exec('vid.artBrush', {});
    assert(same(PT.custom.px, q.px) && q.px.every(v => !v || PT.palOf(M.song)[v] === PT.defPal()[v]), 'the brush its own colours on the photo'); PT.setCustom(null);
    V.undo(); assert(!vid.clips(M.song)[slot], 'undone');
    // RETOUCH IN PAINT: held on PHOTO, for the slot picked, shown as the picture will have it
    C.exec('vid.photoPaint', {}); const PP = PT.photo;
    assert(PP.src && PP.src.w === PT.W && PP.live && PT.ui().panel === 'PHOTO' && PT.ui().slot === slot && vid.VIEWS[vid.ui().view] === 'PAINT', 'on PAINT\'s PHOTO panel');
    H.page('vid'); assert(H.hit('paint.photo.disk'), 'PHOTO opens the disk too'); H.clickId('paint.photo.disk');
    assert.deepStrictEqual([vid.VIEWS[vid.ui().view], ART.kind()], ['LIBRARY', 2], 'STOCK PHOTOS: LIBRARY, its photos');
    PP.hold('', null);
  };

  T['art: LO-RES LIBRARY shows both disks at every width, the lints holding; a tap picks an icon'] = async () => {
    await ART.iconsReady(); await ART.photosReady(); for (const p of ART.photos()) await ART.load(p);
    const { U } = H, LO = V.lo, closeAll = () => { K.menu = null; K.dialog = null; K.edit = null; K.drag = null; U.lo.sheet = null; U.lo.tip = null; U.lo.explain = 0; U.lo.numpad = null; U.lo.card = ''; U.lo.view = {}; U.lo.scr = {}; };
    const touch = { pointerType: 'touch', pointerId: 2, isPrimary: true };
    closeAll(); C.exec('view.lores', { on: 1 }); H.frames(2);
    try {
      K.lint.clear(); V.errors.length = 0; const over = [];
      C.exec('lo.tab', { tab: 'more' }); C.exec('lo.card', { card: 'vid' }); C.exec('lo.view', { page: 'vid', v: 'library' });
      const grids = LO.WIDTHS.map(w => ({ w, h: 200 })).concat(LO.HEIGHTS.filter(h => h > 200).map(h => ({ w: 320, h })));
      for (const { w, h } of grids.concat([{ w: 0, h: 0 }])) { LO.grid = w ? { w, h, d: 2 } : null;
        for (const kind of [1, 2]) for (let cat = 0; cat < 3; ++cat) { C.exec('vid.libKind', { value: kind }); C.exec(kind === 1 ? 'vid.artCat' : 'vid.photoCat', { value: cat }); H.frames(1);
          for (let k = 0; k < 40; ++k) { K.overlaps.clear(); H.frames(1); K.overlapCheck().forEach(o => over.push(w + 'x' + h + ' ' + kind + ': ' + o)); const st = U.lo.scr['lo.vd.library']; if (!st || st.y >= (st.max || 0)) break; LO.scrollBy('lo.vd.library', 60); }
          if (U.lo.scr['lo.vd.library']) U.lo.scr['lo.vd.library'] = { y: 0, v: 0, t: 0 }; } }
      C.exec('vid.libKind', { value: 1 }); C.exec('vid.artCat', { value: 1 }); H.frames(2);
      const e = ART.inCat(1)[2]; let hit = null;
      for (let k = 0; k < 20 && !((hit = H.hit('lo.vd.art' + e.k)) && hit.w > 0); ++k) { LO.scrollBy('lo.vd.library', 40); H.frames(1); } assert(hit && hit.w > 0, 'an icon to tap'); const [x, y] = H.center(hit); H.down(x, y, touch); H.up(x, y, touch); H.frames(1);
      assert.strictEqual(ART.icon(), e.q, 'a tap picked it');
      assert.deepStrictEqual(V.errors, [], 'a page threw');
      assert.deepStrictEqual([...K.lint.values()].map(l => l.id + ' "' + l.text + '" ' + l.need + '/' + l.have), [], 'the lints (overflow, bounds, the 26 px target)');
      assert.deepStrictEqual([...new Set(over)], [], 'controls that overlap');
    } finally { LO.grid = null; closeAll(); C.exec('view.lores', { on: 0 }); C.exec('vid.libKind', { value: 0 }); H.frames(2); }
  };

  T['art: LO-RES has the disks on its LIBRARY; every command in HELP and well formed'] = async () => {
    await ART.iconsReady(); await ART.photosReady();
    const mine = C.all().filter(c => /^vid\.(art|photo|libKind|libOpen)/.test(c.id)).map(c => c.id);
    assert.strictEqual(mine.length, 11, mine.join(' '));
    assert.deepStrictEqual(C.lint().filter(s => mine.some(id => s.startsWith(id + ':'))), [], 'the command lint');
    await A.help.load(); const areas = A.help.ch.vid.areas, inHelp = new Set(areas.flatMap(a => a.cmds || []));
    assert.deepStrictEqual(mine.filter(id => !inHelp.has(id)), [], 'each in HELP\'s VID');
    assert.deepStrictEqual(mine.filter(id => window.S88V.lo.parity().missing.includes(id)), [], 'each with a way in on LO-RES');
    for (const id of mine) assert(C.tipOf(id, { value: 1, k: 0 }).length <= 80, id + ': its tip');
  };
  return T;
};
