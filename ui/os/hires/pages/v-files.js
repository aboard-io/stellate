// STELLATE 88 page: FILES. The disk box (the EMPTY SONG disk first, then the songs you saved, then the demos: each a
// 3.5" floppy PNG with the song inside, its plastic and its label's band by the song), presets of every kind, and INIT
// for every part of the song. Saving, exporting and importing are the title bar's; a song from a genre is COMPOSE's.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, D = window.S88D, L = window.S88L, P = window.S88PNG, V = window.S88V, U = V.U, C = window.S88C, O = window.S88Ops, Doc = window.S88Doc;
const clamp = Host.clamp;
const A = window.S88App, refresh = A.filesRefresh;
const { TABS, tabOf, KINDS, images, rnd, factsOf, allOf, catOf, shownPresets, diskItems, INITS, shelves, loadArgs, load } = window.S88App.filesParts; // (os/app/files.js)
V.add({ key: 'files', name: 'FILES', icon: 'pFiles', tip: 'Songs, presets and init', draw });
 // a cache of the floppies' pictures (not state: it is the PNGs, decoded)
/** @param {string} b64 */
function imageOf(b64) {
  if (!b64 || typeof Image === 'undefined') return null;
  if (!images.has(b64)) { const im = new Image(); im.src = 'data:image/png;base64,' + b64; images.set(b64, im); }
  const im = /** @type {HTMLImageElement} */ (images.get(b64)); return im.complete && im.naturalWidth ? im : null;
}

// (the commands: the core's, os/app/files.js)

/** @param {Rect} r */
function draw(r) {
  const tab = tabOf(), c = V.header(r, 'FILES', 'pFiles', { views: [1, 2, 3].map(v => ({ id: 'fl.tab.' + v, cmd: 'files.tab', args: { v }, label: /** @type {FilesTab} */ (TABS[v]).label, icon: /** @type {FilesTab} */ (TABS[v]).icon })) });
  if (tab === 1) { if (!U.files.songs || A.filesDirty) refresh(); diskBox(c); }
  else if (tab === 2) presets(c);
  else inits(c);
}

// ======================================================================= the disk box
// a floppy drawn (a saved one is its own PNG): its plastic and its label's band from the song's facts (P.diskLook, as
// the exported PNG), the name and a line under it on the label
/** @param {number} x @param {number} y @param {number} w @param {number} h @param {string} name @param {string} sub
 *  @param {{ shell: number, band: number }} look @param {HTMLImageElement | null} img */
function floppy(x, y, w, h, name, sub, look, img) {
  if (img) { G.image(img, x, y, w, h); return; }
  const body = 'dk' + look.shell, edge = 'dk' + look.shell + 'e', band = 't' + clamp(look.band - 8, 0, 7);
  G.fill(x, y, w, h, 'black'); G.fill(x + 1, y + 1, w - 2, h - 2, body); G.fill(x + 1, y + 1, w - 6, 1, edge); G.fill(x + 1, y + 1, 1, h - 2, edge);
  const sx = x + w * 0.27, sw = w * 0.57, sh = h * 0.34;
  G.dither(x + w * 0.11, y + 2, w * 0.73, sh + 1, 'black', body);
  G.fill(sx, y + 1, sw, sh, 'g10'); G.fill(sx, y + 1, sw, 1, 'white'); G.fill(sx + sw * 0.58, y + 5, sw * 0.22, sh - 10, 'black');
  G.fill(x + w * 0.12, y + h * 0.39, w * 0.76, h * 0.6, 'paper'); G.fill(x + w * 0.12, y + h * 0.39, w * 0.76, 3, band);
  K.elide('fl.fn:' + name, x + w * 0.12 + 4, y + h * 0.39 + 12, w * 0.76 - 8, name, 'ink', 'small');
  K.elide('fl.fs:' + name + sub, x + w * 0.12 + 4, y + h * 0.39 + 22, w * 0.76 - 8, sub, 'g5', 'small');
}
/** @param {Rect} c */
function diskBox(c) {
  const items = diskItems();
  const bx = c.x + 6, by = c.y, bw = c.w - 12, bh = c.h - 6;
  G.fill(bx, by, bw, bh, 'g2'); G.frame(bx, by, bw, bh, 'black'); G.fill(bx + 1, by + 1, bw - 2, 1, 'g4');
  const fw = 104, fh = 108, gap = 10, lip = 30, rowH = fh - 22 + lip + 18, vis = Math.max(1, Math.floor((bh - 30) / rowH)), SB = K.SB();
  // more rows than show: the machine's scroll bar down the right of the box, and the floppies in the room it leaves
  const colsIn = (/** @type {number} */ ww) => Math.max(1, Math.floor((ww - 24 + gap) / (fw + gap))), more = shelves(items, colsIn(bw)).length > vis, iw = more ? bw - SB - 6 : bw, cols = colsIn(iw);
  const all = shelves(items, cols), sc = K.scrolls['fl.disk'] = K.scrolls['fl.disk'] || { v: 0 };
  const rows = all.length;
  sc.v = clamp(sc.v, 0, Math.max(0, rows - vis));
  const scroll = (/** @type {number} */ d) => { sc.v = clamp(sc.v - d, 0, Math.max(0, rows - vis)); };
  K.region(bx, by, iw, bh, { id: 'fl.boxbg', tip: 'The empty song, your songs and the demos', cmd: 'view.scroll', wheel: scroll });
  if (more) K.scrollbar('fl.disk.sb', bx + bw - SB - 4, by + 4, SB, bh - 8, { pos: sc.v, view: vis, total: rows, notch: 1, set: v => { sc.v = v; }, area: { x: bx, y: by, w: iw, h: bh } });
  const x0 = bx + 14; // (the disks from the box's left, a row at a time)
  let i = 0; for (let rI = 0; rI < sc.v; ++rI) i += all[rI].items.length;
  for (let rI = 0; rI < vis; ++rI) {
    const sh = all[sc.v + rI]; if (!sh) break;
    const ry = by + 26 + rI * rowH, row = sh.items, i0 = i;
    G.fill(bx + 8, ry - 4, iw - 16, fh - 18, 'g1');
    if (sh.name) K.label('fl.shelf' + rI, bx + 10, ry - 14, 200, sh.name, 'g9', 'small'); // (above the disks' lift on hover)
    row.forEach((it, k) => {
      const n = i0 + k, x = x0 + k * (fw + gap), hv = K.isHover('fl.disk' + n), y = ry + (hv ? -8 : 0);
      floppy(x, y, fw, fh, it.name, it.sub, P.diskLook(factsOf(it)), it.png ? imageOf(it.png) : null);
      if (it.kind === 'new') K.region(x, ry - 8, fw, fh - 22 + 8, { id: 'fl.disk' + n, cursor: 'finger', cmd: 'song.init', tip: C.tipOf('song.init'), click: () => C.exec('song.init'), wheel: scroll });
      else { const args = { kind: it.kind, name: it.name, file: it.file };
        K.region(x, ry - 8, fw, fh - 22 + 8, { id: 'fl.disk' + n, cursor: 'finger', cmd: 'disk.open', tip: C.tipOf('disk.open', args), click: () => C.exec('disk.open', args), wheel: scroll }); }
    });
    const ly = ry + fh - 22;
    G.fill(bx + 4, ly, iw - 8, lip, 'g3'); G.fill(bx + 4, ly, iw - 8, 1, 'g6'); G.fill(bx + 4, ly + lip - 1, iw - 8, 1, 'black');
    row.forEach((it, k) => {
      const n = i0 + k, x = x0 + k * (fw + gap), look = P.diskLook(factsOf(it));
      G.fill(x + 6, ly + 6, fw - 12, 18, 'paper'); G.fill(x + 6, ly + 6, 3, 18, 't' + clamp(look.band - 8, 0, 7));
      K.elide('fl.dn' + n, x + 12, ly + 15, fw - 20, it.name, 'ink', 'small');
      if (it.kind === 'saved' && K.isHover('fl.disk' + n)) K.button('fl.ddel' + n, x + fw - 22, ry - 4, 18, 14, { cmd: 'disk.delete', args: { name: it.name }, label: '', flat: true });
    });
    i += row.length;
  }
}
// ======================================================================= presets
/** @param {Rect} c */
function presets(c) {
  const kind = U.files.kind;
  { const cs = K.cols(c.x + 6, c.w - 12, KINDS.map(() => '1fr'), 2); KINDS.forEach((k, v) => K.button('fl.kind.' + v, cs[v][0], c.y, cs[v][1], K.H, { cmd: 'presets.kind', args: { v } })); }
  const all = allOf(kind), cats = ['ALL'].concat([...new Set(all.map(catOf))]);
  const y = c.y + K.ROW + 4, h = c.h - K.ROW - 10;
  K.list('fl.cats', c.x + 6, y, 150, h, { n: cats.length, rowH: 20, sel: Math.max(0, cats.indexOf(U.files.cat)), cmd: 'presets.cat',
    draw: (i, x, yy, w, hh, hv, sel) => { G.icon('folder', x + 4, yy + 4, sel ? 'white' : 'g4'); K.label('fl.cat' + i, x + 20, yy + hh / 2, w - 24, cats[i], sel ? 'white' : 'ink'); }, click: i => C.exec('presets.cat', { cat: cats[i] }), tip: i => 'Show ' + cats[i] });
  const shown = shownPresets();
  const lx = c.x + 164, lw = 300;
  const fw = kind === 'library' ? 96 : 0; if (fw) K.pick('fl.feel', lx + lw - fw, y, fw, 18, /** @type {PickOpts} */ (C.bind('presets.feel', {})));
  K.textField('fl.q', lx, y, lw - (fw ? fw + 4 : 0), 18, { cmd: 'presets.search', get: () => U.files.q || '', set: v => C.exec('presets.search', { value: v }), allowEmpty: true, placeholder: 'find… (a name, a genre)', max: 24, tip: C.tipOf('presets.search') });
  K.list('fl.pre', lx, y + 24, lw, h - 24, { n: shown.length, rowH: 20, sel: U.files.sel, cmds: ['presets.pick', 'preset.load'],
    draw: (i, x, yy, w, hh, hv, sel) => { const p = shown[i]; K.label('fl.pn' + i, x + 6, yy + hh / 2, w - 70, p.name, sel ? 'white' : 'ink'); K.label('fl.pc' + i, x + w - 64, yy + hh / 2, 60, p.src === 'USER' ? 'USER' : catOf(p), sel ? 'white' : 'g5', 'small', 'right'); },
    click: i => C.exec('presets.pick', { i }), dbl: i => { C.exec('presets.pick', { i }); load(kind, shown[i]); }, tip: i => shown[i].name });
  if (!shown.length) K.label('fl.nopre', lx + 10, y + 40, lw - 20, L.presets[kind] && L.presets[kind].length ? 'None in ' + U.files.cat : 'Loading presets…', 'g5');
  const p = shown[U.files.sel];
  const ix = lx + lw + 10, iw = c.x + c.w - 6 - ix;
  const r = K.panel(ix, y, iw, h, p ? p.name : 'PRESET', { col: 'g3', icon: 'star' });
  if (!p) { K.label('fl.pick', r.x, r.y + 10, r.w, 'No preset selected', 'g4'); return; }
  const where = { patches: V.drum() ? 'pad ' + (U.pad + 1) + ' of ' + V.tr().name : 'the sound of ' + V.tr().name, kits: 'the kit of ' + V.tr().name, fx: 'effect slot A', inserts: 'the insert of ' + V.tr().name, mangles: 'the mangles of ' + V.tr().name, grooves: 'the pattern ' + V.pattern().name + ' of ' + V.tr().name, library: 'the pattern ' + V.pattern().name + ' of ' + V.tr().name, voices: 'the singer of ' + V.tr().name }[kind];
  K.label('fl.pw', r.x, r.y + 8, r.w, 'Goes into ' + where + '.', 'ink');
  K.label('fl.pcat', r.x, r.y + 24, r.w, 'CATEGORY ' + catOf(p) + (p.src === 'USER' ? ' · YOURS' : ''), 'g4', 'small');
  if (kind === 'library') { // THE LIBRARY's: its genre and family, the others that share it, its cells (a drum pattern on a drum track)
    const q = /** @type {PickRec} */ (p), gs = /** @type {string[]} */ (q.genres || []), fit = (q.mode === 3) === V.drum();
    K.label('fl.lg', r.x, r.y + 80, r.w, 'GENRE ' + (q.genre || '') + ' · ' + (q.family || '') + (gs.length > 1 ? ' · AND ' + (gs.length - 1) + ' MORE' : ''), 'g5', 'small');
    if (q.text) K.label('fl.lt', r.x, r.y + 96, r.w, /** @type {string} */ (q.text), 'g5', 'small');
    const sg = (/** @type {unknown} */ v) => (+(v || 0) > 0 ? '+' : '') + (+(v || 0));
    if (q.feel) K.label('fl.lfe', r.x, r.y + 112, r.w, q.feel + ' · ' + q.tempo + ' · ' + q.bpm + ' BPM · COLOUR ' + (q.colour || 'NONE') + ' · TRIM ' + sg(q.trim) + ' · TONE ' + sg(q.tone), 'g5', 'small');
    if (!fit) K.label('fl.lf', r.x, r.y + 128, r.w, q.mode === 3 ? 'A drum pattern: choose a drum track.' : 'A theme: choose a track that is not drums.', 'g4', 'small');
  }
  const f = K.flow(r.x, r.y + 40, 6);
  if (kind === 'fx') ['A', 'B', 'C'].forEach((s, k) => K.button('fl.fx' + k, f.take(64), f.y, 64, K.H, { cmd: 'preset.load', args: { for: 'fx', slot: k, name: p.name }, label: 'SLOT ' + s, icon: null, tip: 'Load into effect slot ' + s }));
  else K.button('fl.load', f.take(160), f.y, 160, 24, { cmd: 'preset.load', args: loadArgs(kind, p), label: 'LOAD', icon: 'import', primary: true, tip: 'Load it into ' + where });
  if (kind === 'library' || kind === 'grooves') K.button('fl.hear', f.take(110), f.y + 3, 110, K.H, { cmd: 'preset.hear', args: { for: kind, name: p.name }, label: 'HEAR IT', icon: 'speaker' });
  if (p.src === 'USER') K.button('fl.pdel', r.x + r.w - 100, f.y + (kind === 'fx' ? 0 : 3), 100, K.H, { cmd: 'preset.delete', args: { kind, name: p.name }, label: 'DELETE' });
}
V.files = { KINDS, allOf, catOf, shownPresets, diskItems, INITS, refresh, loadArgs: (/** @type {string} */ k, /** @type {{ name: string }} */ p) => loadArgs(k, p) }; // (LO-RES's FILES lists them too)

// ======================================================================= init anything
/** @param {Rect} c */
function inits(c) {
  // a plain grid from the top left: buttons of one size, each icon at its own drawn size (16 where it has one, else 12:
  // never scaled), the words beside it
  const bw = 196, bh = K.H, gap = 6, cols = Math.max(1, Math.floor((c.w - 12 + gap) / (bw + gap)));
  INITS().forEach(([label, icon], i) => {
    const x = c.x + 6 + (i % cols) * (bw + gap), y = c.y + Math.floor(i / cols) * (bh + gap), isz = G.iconSizes(icon).includes(16) ? 16 : 12;
    K.button('fl.i' + i, x, y, bw, bh, { cmd: 'init.part', args: { i }, label: '', icon: null });
    G.icon(icon, x + 6 + (16 - isz) / 2, y + (bh - isz) / 2, 'ink', null, isz);
    K.label('fl.il' + i, x + 28, y + bh / 2, bw - 34, 'INIT ' + label, 'ink');
  });
}
})();
