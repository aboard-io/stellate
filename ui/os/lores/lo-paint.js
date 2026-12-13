// STELLATE 88: LO-RES PAINT (docs/STELLATE88.md 43.18; HI-RES's PAINT, os/hires/pages/v-paint.js and its panels). VID's
// PAINT view for a finger: the canvas (HI-RES's own, V.paintCanvas: a press runs the tool, a drag draws) at the top
// held upright, on the left on its side; beside or under it the rows: the picture (its slot, its frames), the tools,
// the brushes and the draw mode, the colours (the drawing colour and the background, then the palette, 16 a row: a tap
// sets the one the switch above it names), then the panel chosen (TOOL, BRUSH, TEXT, MOVE, PALETTE, CYCLE, TV, PHOTO), each
// HI-RES's panel as rows. A finger has no other button: the background colour is drawn with by making it the colour.
// lo-vid.js adds the view (LO.paintView) and its commands (LO.PAINT_COVERS).
(function () {
'use strict';
const M = window.S88, G = window.S88G, K = window.S88K, V = window.S88V, C = window.S88C, LO = /** @type {S88LoRes} */ (V.lo);
const A = window.S88App, PT = A.paint, vid = A.vid;
const hex = (/** @type {number} */ v) => (v | 0).toString(16).toUpperCase().padStart(3, '0');
const short = (/** @type {string} */ id) => { const c = /** @type {any} */ (C.get(id)) || {}; return String(c.short || c.label || id); };
let toBg = false; // (what a tap on the palette sets: the drawing colour, or the background)
// ---- rows
const blank = { label: '' };
// (LO-RES draws an icon only from its own two-dot drawing, 24 px: one without it is left off, its button in words)
const two = (/** @type {string | null | undefined} */ ic) => !!ic && G.iconSizes(ic).includes(24);
const btn = (/** @type {string} */ cmd, /** @type {any} */ args, /** @type {string} */ label, /** @type {string | null} */ icon, /** @type {any} */ o = null) => {
  return { btn: Object.assign({ cmd, args, label, icon: two(icon) ? icon : null }, o || {}) };
};
// a value as a bar: a drag that changes the song is one undo step (HI-RES's merge)
const bar = (/** @type {string} */ cmd, /** @type {any} */ args, /** @type {string} */ label, /** @type {any} */ o = null) => ({ h: LO.ROW, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => {
  const b = C.bind(cmd, args), set = (/** @type {number} */ v) => { if (v !== b.get()) C.exec(cmd, Object.assign({}, args, { value: v }), { merge: K.drag ? 'drag:' + K.drag.t0 : null }); };
  return LO.bar('lo.pt.' + cmd.slice(6) + Object.values(args).map(v => '.' + v).join(''), x, y, w, h, Object.assign(b, o || {}, { set }), label, (o && o.col) || 'amber'); } });
const pick = (/** @type {string} */ cmd, /** @type {any} */ args, /** @type {string} */ label) => ({ pick: cmd, args, label });
// cells n a row, the last row filled out
const rowsOf = (/** @type {any[]} */ cells, /** @type {number} */ per) => { const out = []; for (let k = 0; k < cells.length; k += per) out.push({ row: cells.slice(k, k + per).concat(Array(per - Math.min(per, cells.length - k)).fill(blank)) }); return out; };
const perRow = (/** @type {number} */ w, /** @type {number} */ min) => Math.max(3, Math.floor((w - K.SB() - LO.GAP + 2) / (min + 2))); // (cells min wide, 2 apart)
// a row of cells, split when they would be narrower than a finger
const fit = (/** @type {any[]} */ cells, /** @type {number} */ w) => rowsOf(cells, Math.min(cells.length, perRow(w, 32)));
const palNow = () => { const c = PT.clip(M.song, PT.ui().slot); return PT.palShown(c || { pal: PT.palOf(M.song) }); };
const swatch = (/** @type {number} */ k) => ({ w: 20, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => { G.fill(x, y + 3, w, h - 6, 'black'); G.fill(x + 1, y + 4, w - 2, h - 8, V.hex12(palNow()[k] | 0)); } });

// ======================================================================= the picture, the tools, the colours
// At 320 x 200 five rows fit between the title and the bottom edge.
/** @type {Record<string, string>} */
const shortTool = { AIRBRUSH: 'SPRAY', SOLIDBOX: 'BLOCK', SOLIDOVAL: 'DISC', GRADIENT: 'SHADE' };
LO.SHEETS.paintTools = () => ({
  title: 'PAINT TOOLS', per: 4,
  items: PT.tools.map(t => ({
    label: t.name, icon: t.icon, on: PT.ui().tool === t.key,
    short: () => shortTool[t.key] || t.name,
    cmd: t.key === 'BRUSH' ? 'paint.pickup' : 'paint.tool',
    args: t.key === 'BRUSH' ? {} : { key: t.key },
  })),
});
function topRows(/** @type {number} */ w) {
  const u = PT.ui(), s = M.song, c = PT.clip(s, u.slot), n = c ? c.n : 0, rows = /** @type {any[]} */ ([]);
  rows.push(pick('paint.slot', {}, ''), { row: [Object.assign(btn('paint.step', { d: -1 }, '', 'left'), { w: 28 }),
    { label: n ? (u.frame + 1) + '/' + n : '-', col: 'ink', w: '1fr' }, Object.assign(btn('paint.step', { d: 1 }, '', 'right'), { w: 28 })] });
  rows.push(...fit(['paint.addFrame', 'paint.delFrame', 'paint.clear'].map((id, i) => btn(id, {}, w < 210 ? ['+', '-', 'CLR'][i] : short(id), null)), w));
  if (n) {
    rows.push({ h: 44, wide: true, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ pw) => V.paintFilmstrip?.(x, y, pw, 44) });
    rows.push({ row: [btn('paint.onion', {}, 'ONION', null, { on: !!u.onion }), btn('paint.move.play', {}, PT.move.playing ? 'STOP' : 'PLAY', null)] });
    rows.push(pick('paint.beats', {}, 'LOOP'), btn('lo.sheet',{kind:'layerDefaults',args:{paint:1}},'SET DEFAULT',null,{leads:['paint.air'],tip:'Use this picture as a layer default'}));
  }
  if (c) rows.push({field:'vid.clipName',args:{slot:u.slot},max:24,upper:true});
  rows.push({row:[btn('paint.new',{},'NEW','plus'),btn('paint.new',{copy:1},'COPY','dup'),btn('vid.clipDel',{slot:u.slot},'DEL','trash')]});
  rows.push({ row: [btn('paint.focus', {}, 'CANVAS', null), btn('paint.exchange', {}, 'SWAP', null)] });
  // the brushes, each drawn as it is, and the one picked up; then the draw mode
  const ks = PT.BRUSHES.map((_, i) => i).concat(PT.custom ? [-1] : []);
  rows.push({ head: 'BRUSHES' }, ...rowsOf(ks.map(k => ({ draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ bw, /** @type {number} */ bh) => brushCell(k, x, y, bw, bh) })), perRow(w, 32)));
  rows.push(pick('paint.mode', {}, 'MODE'));
  // the colours: the drawing colour and the background (the one a tap on the palette sets lit), the palette 16 a row
  rows.push({ head: 'COLOURS' }, { row: [swatch(u.fg), btn('paint.fg', { value: u.fg }, 'FG ' + u.fg, null, { on: !toBg, click: () => { toBg = false; C.exec('paint.fg', { value: u.fg }); } }),
    swatch(u.bg), btn('paint.bg', { value: u.bg }, 'BG ' + u.bg, null, { on: toBg, click: () => { toBg = true; C.exec('paint.bg', { value: u.bg }); } })] });
  rows.push({ row: [btn('paint.protect', {}, 'PROTECT', null, { on: !!u.stencil?.includes(u.fg) }), btn('paint.invertMask', {}, 'INVERT', null), btn('paint.freeMask', {}, 'FREE ALL', null)] });
  const sw = Math.max(6, Math.min(12, Math.floor((w - K.SB() - LO.GAP) / 16)));
  rows.push({ h: 16 * sw, wide: true, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ pw) => palette(x + Math.floor((pw - 16 * sw) / 2), y, sw) });
  return rows;
}
// a brush, drawn as it is (a whole number of screen pixels a brush pixel), lit when it is the one
function brushCell(/** @type {number} */ k, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) {
  const u = PT.ui(), br = k < 0 ? /** @type {RasterBrush} */ (PT.custom) : PT.builtin(k), on = u.brush === k, room = h - 8;
  G.fill(x, y, w, h, on ? 'select' : 'g13'); G.frame(x, y, w, h, 'g8');
  const d = Math.max(1, Math.min(2, Math.floor(room / Math.max(br.w, br.h)))), bw = Math.min(br.w * d, w - 6), bh = Math.min(br.h * d, room), ox = x + Math.floor((w - bw) / 2), oy = y + Math.floor((h - bh) / 2);
  for (let j = 0; j < br.h && j * d < room; ++j) for (let q = 0; q < br.w && q * d < w - 6; ++q) if (br.px[j * br.w + q] !== br.key) G.fill(ox + q * d, oy + j * d, d, d, on ? 'white' : 'ink');
  return K.region(x, y, w, h, { id: 'lo.pt.b.' + k, cursor: 'finger', cmd: 'paint.brush', args: { value: k }, tip: C.tipOf('paint.brush', { value: k }), click: (/** @type {number} */ mx, /** @type {number} */ my, /** @type {any} */ dd) => { if (!(dd && dd.moved)) C.exec('paint.brush', { value: k }); } });
}
// the palette, 16 a row: a tap sets the drawing colour (or the background, with BG lit)
function palette(/** @type {number} */ gx, /** @type {number} */ gy, /** @type {number} */ sw) {
  const u = PT.ui(), pal = palNow();
  for (let k = 0; k < 256; ++k) G.fill(gx + (k % 16) * sw, gy + Math.floor(k / 16) * sw, sw, sw, V.hex12(pal[k] | 0));
  for (const k of u.stencil || []) {
    const left = gx + (k % 16) * sw + Math.floor(sw / 2) - 2, top = gy + Math.floor(k / 16) * sw + Math.floor(sw / 2) - 2;
    G.fill(left, top, 4, 4, 'black'); G.fill(left + 1, top + 1, 2, 2, 'white');
  }
  for (const [k, col] of /** @type {[number, Colour][]} */ ([[u.bg, 'g5'], [u.fg, 'white']])) { G.frame(gx + (k % 16) * sw - 1, gy + Math.floor(k / 16) * sw - 1, sw + 2, sw + 2, 'black'); G.frame(gx + (k % 16) * sw, gy + Math.floor(k / 16) * sw, sw, sw, col); }
  const cmd = toBg ? 'paint.bg' : 'paint.fg';
  return K.region(gx, gy, 16 * sw, 16 * sw, { id: 'lo.pt.pal', cursor: 'finger', cmd, tip: toBg ? 'A tap: the background colour' : 'A tap: the colour you draw in',
    click: (/** @type {number} */ mx, /** @type {number} */ my, /** @type {any} */ d) => { if (d && d.moved) return; C.exec(cmd, { value: Math.max(0, Math.min(255, Math.floor((my - gy) / sw) * 16 + Math.floor((mx - gx) / sw))) }); } });
}

// ======================================================================= the panels, as rows
/** @type {Record<string, (w: number) => any[]>} */
const PANELS = {
  TOOL: () => {
    const t = PT.toolOf(PT.ui().tool); if (!t) return [];
    const l = t.opts || [];
    return /** @type {any[]} */ ([{ text: t.name + (l.length ? '' : ': NO SETTINGS'), col: 'g5' }]).concat(l.map((/** @type {any} */ q) => q.list ? pick('paint.opt', { key: q.key }, q.label) : bar('paint.opt', { key: q.key }, q.label, { min: q.min || 0, max: q.max })));
  },
  BRUSH: w => {
    const u = PT.ui(), br = PT.custom, z = PT.zoomOf();
    const rows = /** @type {any[]} */ ([{ h: 56, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ bw, /** @type {number} */ bh) => {
      const P = bh; G.fill(x, y, P, P, 'g13'); G.frame(x, y, P, P, 'g8');
      for (let j = 0; j < P - 2; j += 6) for (let i = 0; i < P - 2; i += 6) if (((i + j) / 6) & 1) G.fill(x + 1 + i, y + 1 + j, Math.min(6, P - 2 - i), Math.min(6, P - 2 - j), 'g11');
      if (br && V.paintBrushPic) { const m = Math.max(br.w, br.h), s = m <= P - 6 ? Math.min(8, Math.floor((P - 6) / m)) : (P - 6) / m, cv = V.paintBrushPic(br); if (cv) G.image(cv.canvas, x + Math.round((P - br.w * s) / 2), y + Math.round((P - br.h * s) / 2), br.w * s, br.h * s); }
      K.elide('lo.pt.brsz', x + P + 6, y + 12, bw - P - 6, br ? br.w + ' X ' + br.h : 'NONE YET', br ? 'ink' : 'g5', 'small');
      K.elide('lo.pt.brh', x + P + 6, y + 26, bw - P - 6, br ? 'HELD BY ' + PT.HOLDS[PT.hold()] : 'BRUSH, A BOX DRAGGED', 'g5', 'small');
      K.region(x, y, bw, bh, { id: 'lo.pt.brpic', tip: 'Your brush: picked up with the BRUSH tool, or the words AS A BRUSH' }); } }]);
    rows.push(...rowsOf(['paint.brushFlipX', 'paint.brushFlipY', 'paint.brushTurn', 'paint.brushHandle', 'paint.brushDouble', 'paint.brushHalve', 'paint.brushColour', 'paint.brushOutline'].map(id => btn(id, {}, short(id), null)), Math.min(4, perRow(w, 56))));
    rows.push({ head: 'MAGNIFY' }, ...fit(PT.ZOOMS.map((/** @type {number} */ v) => btn('paint.zoom', { value: v }, v + 'X', null, { on: z === v })), w));
    const sx = Math.round(PT.W / z / 4), sy = Math.round(PT.H / z / 4);
    rows.push(...fit(/** @type {[string, number, number][]} */ ([['left', -sx, 0], ['up', 0, -sy], ['down', 0, sy], ['right', sx, 0]]).map(([ic, dx, dy]) => btn('paint.pan', { dx, dy }, '', ic)), w),
      { text: z > 1 ? 'THE VIEW AT ' + u.zx + ',' + u.zy : 'ALL OF THE PICTURE', col: 'g5' });
    return rows;
  },
  TEXT: () => {
    const u = PT.ui(), TX = PT.text;
    return [{ h: LO.ROW, wide: true, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => K.textField('lo.pt.words', x, y, w, h, { cmd: 'paint.text.words', get: () => TX.get().words,
      set: (/** @type {string} */ s) => C.exec('paint.text.words', { value: s }), upper: false, allowEmpty: true, max: TX.MAX, placeholder: 'the words', tip: C.tipOf('paint.text.words'), font: 'small', elide: true }) },
    pick('paint.text.face', {}, 'FACE'), bar('paint.text.size', {}, 'SIZE'),
    bar('paint.text.outline', {}, 'OUTLINE', { fmt: (/** @type {number} */ n) => n ? n + ' PX' : 'OFF' }), bar('paint.text.shadow', {}, 'SHADOW', { fmt: (/** @type {number} */ n) => n ? n + ' PX' : 'OFF' }),
    { h: 48, wide: true, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => V.paintTextPreview && V.paintTextPreview(x, y, w, h) },
    { row: [btn('paint.tool', { key: 'TEXT' }, 'PLACE', null, { on: u.tool === 'TEXT' }), btn('paint.text.brush', {}, 'AS A BRUSH', null)] }];
  },
  MOVE: w => {
    const MV = PT.move, st = MV.get(), pre = MV.pre(), fps = vid.of(M.song).fps || 30, SET = /** @type {Record<string, any>} */ ({}); for (const q of MV.SETTINGS) SET[q.key] = q;
    /** @type {Record<string, (v: number) => string>} */
    const FMT = { hold: v => v ? v + ' ' + (v / fps).toFixed(2) + 'S' : 'OFF', trails: v => v >= 64 ? 'ALL' : String(v), ramp: v => v < 2 ? 'OFF' : String(v), n: v => st.still ? String(v) : v + ' ' + (v / fps).toFixed(2) + 'S' };
    /** @type {LoRows} */
    const rows = rowsOf(MV.PRESETS.map((/** @type {any} */ p, /** @type {number} */ i) => btn('paint.move.preset', { value: i }, p.name, null, { on: pre === i })), Math.min(4, perRow(w, 56)));
    for (const key of ['x', 'y', 'dx', 'dy', 'dz', 'eye', 'ax', 'ay', 'az', 'n', 'trails', 'hold', 'ramp']) { const q = SET[key]; if (q) rows.push(bar('paint.move.' + q.id, {}, q.label, { fmt: FMT[key] })); }
    rows.push(pick('paint.move.ease', {}, 'EASE'), { row: [['cyc', 'CYCLIC'], ['still', 'STILL']].map(([key, label]) => btn('paint.move.' + SET[key].id, { value: st[key] ? 0 : 1 }, label, null, { on: !!st[key] })) },
      pick('paint.move.way', {}, 'WAY'), { row: [btn('paint.tool', { key: 'MOVE' }, 'PLACE', null, { on: PT.ui().tool === 'MOVE' }), btn('paint.move.play', {}, MV.playing ? 'STOP' : 'PLAY', null)] },
      btn('paint.move.draw', {}, 'DRAW THE FLY', 'scene', { primary: true }));
    return rows;
  },
  PALETTE: w => {
    const u = PT.ui(), pal = palNow(), mode = PT.cycleUi().ramp || 0, fb = { from: u.fg, to: u.bg };
    return [bar('paint.gun', { gun: 0 }, 'RED', { col: 'rec' }), bar('paint.gun', { gun: 1 }, 'GREEN', { col: 'play' }), bar('paint.gun', { gun: 2 }, 'BLUE', { col: 'select' }),
      { h: LO.ROW, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => LO.num('lo.pt.colour', x, y, w, h, Object.assign(C.bind('paint.colour', { k: u.fg }), {
        label: 'COLOUR ' + u.fg, min: 0, max: 4095, get: () => PT.palOf(M.song)[u.fg] | 0, set: (/** @type {number} */ v) => C.exec('paint.colour', { k: u.fg, value: v }), fmt: (/** @type {number} */ v) => '#' + hex(v) })) },
      ...fit(['ORIGINAL', 'TRY RAMP', 'TRY CYCLE'].map((name, value) => btn('paint.rampPreview', { value }, name, null)), w),
      ...fit([btn('paint.spread', { ...fb, cycle: mode === 2 ? 1 : 0 }, mode === 2 ? 'KEEP BOTH' : mode ? 'KEEP RAMP' : 'SPREAD', null), btn('paint.copyColour', fb, 'COPY', null), btn('paint.swap', { a: u.fg, b: u.bg }, 'SWAP', null)], w),
      { h: 14, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => { if (V.paintStrip) V.paintStrip(pal, u.fg, u.bg, x, y, w, h); } },
      { text: 'COLOURS ' + Math.min(u.fg, u.bg) + ' TO ' + Math.max(u.fg, u.bg), col: 'g5' },
      { head: 'READY-MADE' }, ...fit(PT.READY.map((/** @type {string} */ name, /** @type {number} */ i) => btn('paint.palette', { value: i }, name, null)), w)];
  },
  CYCLE: w => {
    const l = PT.cyclesOf(M.song), k = Math.max(0, Math.min(Math.max(0, l.length - 1), PT.cycleUi().sel | 0)), q = l[k], a = { k };
    const rows = /** @type {any[]} */ (fit([0, 1, 2, 3].map(i => btn('paint.cycleRange', { value: i }, String(i + 1), null, { on: (PT.cycleUi().sel | 0) === i })), w)
      .concat(fit([btn('paint.cycleAdd', {}, '+ CYCLE', null), btn('paint.cycleDel', a, '- CYCLE', null), btn('paint.cyclePreview', {}, 'PREVIEW', null)], w)));
    if (!q) return rows.concat([{ text: 'NO CYCLES YET. + CYCLE ADDS ONE, BG TO FG', col: 'g5' }]);
    const c = PT.clip(M.song, PT.ui().slot);
    rows.push({ h: 14, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => { if (V.paintStrip) V.paintStrip(c ? PT.palShown(c) : PT.palOf(M.song), q.lo, q.hi, x, y, w, h); } },
      bar('paint.cycleSet', { k, key: 'lo' }, 'FROM'), bar('paint.cycleSet', { k, key: 'hi' }, 'TO'), bar('paint.cycleSet', { k, key: 'rate' }, 'RATE'),
      pick('paint.cycleSet', { k, key: 'beat' }, 'COUNTED'), pick('paint.cycleSet', { k, key: 'rev' }, 'WAY'), pick('paint.cycleSet', { k, key: 'on' }, 'CYCLE'),
      btn('paint.cycleFrom', a, 'BG TO FG', 'stairs'), { text: (Math.abs(q.hi - q.lo) + 1) + ' COLOURS, ' + q.rate + (q.beat ? ' A BEAT' : ' A SECOND'), col: 'g5' });
    return rows;
  },
  PHOTO: w => {
    const PP = PT.photo, FMT = V.paintPhotoFmt || {}, o = PP.get();
    const rows = /** @type {any[]} */ ([{ row: [btn('paint.photo.import', {}, 'IMPORT A PHOTO', null), btn('paint.photo.take', {}, 'THIS FRAME', null)] }, btn('vid.libOpen', { value: 2 }, 'STOCK PHOTOS', 'open'), { text: V.paintPhotoStatus ? V.paintPhotoStatus() : '', col: 'g5' }]);
    for (const q of PP.SETTINGS) { if (q.key === 'colours' && !o.own) continue; rows.push(q.list ? pick('paint.photo.set', { key: q.key }, q.label) : bar('paint.photo.set', { key: q.key }, q.label, { min: q.min, max: q.max, fmt: FMT[q.key] })); }
    rows.push(...fit([btn('paint.photo.keep', {}, 'KEEP', null, { primary: !!(PP.src && PP.live) }), btn('paint.photo.drop', {}, 'CANCEL', null)], w));
    return rows;
  },
  TV: () => {
    const bad = PT.illegal(PT.palOf(M.song)), tw = PT.tvUi().twitter, runs = tw && V.paintTwitter ? V.paintTwitter() : [], nr = new Set(runs.map(r => r[0])).size;
    return [pick('paint.guides', {}, 'SAFE AREAS'), { row: [btn('paint.key', {}, 'SHOW THE KEY', null), btn('paint.twitter', {}, 'TWITTER', null)] },
      { text: bad.length ? bad.length + (bad.length === 1 ? ' COLOUR' : ' COLOURS') + ' TOO STRONG FOR TV' : 'EVERY COLOUR IS LEGAL FOR TV', col: bad.length ? 'rec' : 'g5' },
      btn('paint.makeSafe', {}, 'MAKE SAFE', 'smooth'), tw ? { text: nr ? 'TWITTER ON ' + nr + (nr === 1 ? ' ROW' : ' ROWS') : 'NO ROW TWITTERS', col: nr ? 'rec' : 'g5' } : null];
  },
};
function panelRows(/** @type {number} */ w) {
  const u = PT.ui(), ps = PT.panels.filter(p => PANELS[p.key]); if (!ps.length) return [];
  if (!ps.some(p => p.key === u.panel)) u.panel = ps[0].key;
  return [{ head: 'PANEL' }, ...rowsOf(ps.map(p => btn('paint.panel', { key: p.key }, p.name, null, { on: u.panel === p.key })), Math.min(4, perRow(w, 36))), { head: (ps.find(p => p.key === u.panel) || ps[0]).name }, ...PANELS[u.panel](w)];
}

// ======================================================================= the view
// b: the room under VID's title. On its side the canvas on the left, as big as the rows beside it let it be; held
// upright the canvas across the top
LO.paintView = (/** @type {{x: number, y: number, w: number, h: number}} */ b) => {
  if (!V.paintCanvas) return;
  if (PT.ui().focus) {
    const margin = b.h < 260 ? 34 : 0;
    V.paintCanvas(b.x + margin + 2, b.y + 2, b.w - margin - 4, b.h - (margin ? 4 : 34));
    LO.btn('paint.restore', b.x + 1, margin ? b.y + 1 : b.y + b.h - 30, 30, 28, { cmd: 'paint.focus', icon: 'left', label: '' });
    return;
  }
  const side = b.h < 260, cw = side ? Math.min(Math.round(b.h * PT.W / PT.H), b.w - 132) : b.w, ch = Math.round(cw * PT.H / PT.W);
  V.paintCanvas(b.x + 2, b.y + 2, cw - 4, ch - 4);
  const r = side ? { x: b.x + cw + 2, y: b.y, w: b.w - cw - 2, h: b.h } : { x: b.x, y: b.y + ch + 2, w: b.w, h: b.h - ch - 2 };
  LO.form('lo.pt', r, topRows(r.w).concat(panelRows(r.w)), { pair: false });
};
// the commands PAINT's view covers, and what a finger does first for some: a picture to work on, a brush picked up,
// a cycle, the panel each lives on
LO.PAINT_COVERS = ['paint.*', 'vid.libOpen']; // (vid.libOpen: STOCK PHOTOS on PHOTO, the photo disk on LIBRARY, 43.37)
LO.PATHS = LO.PATHS || {};
const panel = (/** @type {string} */ key) => /** @type {any[]} */ ([['paint.panel', { key }]]);
const DRAWN = [['paint.tool', { key: 'DRAW' }], ['paint.stroke', {}]];
['paint.addFrame', 'paint.clear'].forEach(id => { LO.PATHS[id] = DRAWN; });
for (const id of ['paint.air', 'paint.beats', 'paint.onion']) LO.PATHS[id] = DRAWN;
LO.PATHS['paint.step'] = DRAWN.concat([['paint.addFrame', {}]]);
LO.PATHS['paint.delFrame'] = DRAWN.concat([['paint.addFrame', {}]]);
LO.PATHS['paint.move.play'] = DRAWN.concat([['paint.addFrame', {}]], panel('MOVE'));
LO.PATHS['paint.grab'] = DRAWN.concat([['paint.tool', { key: 'BRUSH' }]]);
LO.PATHS['paint.pick'] = [['paint.tool', { key: 'PICK' }]];
LO.PATHS['paint.magnify'] = [['paint.tool', { key: 'MAGNIFY' }]];
LO.PATHS['paint.move.place'] = [['paint.tool', { key: 'MOVE' }]];
LO.PATHS['paint.opt'] = [['paint.tool', { key: 'AIRBRUSH' }]].concat(panel('TOOL'));
const BRUSHED = panel('TEXT').concat([['paint.text.brush', {}]]);
LO.PATHS['paint.brush'] = BRUSHED;
['paint.brushFlipX', 'paint.brushFlipY', 'paint.brushTurn', 'paint.brushHandle', 'paint.brushDouble', 'paint.brushHalve', 'paint.brushColour', 'paint.brushOutline'].forEach(id => { LO.PATHS[id] = BRUSHED.concat(panel('BRUSH')); });
['paint.zoom', 'paint.pan'].forEach(id => { LO.PATHS[id] = panel('BRUSH'); });
LO.PATHS['paint.pan'] = panel('BRUSH').concat([['paint.zoom', { value: 2 }]]);
['paint.text.words', 'paint.text.face', 'paint.text.size', 'paint.text.outline', 'paint.text.shadow', 'paint.text.brush'].forEach(id => { LO.PATHS[id] = panel('TEXT'); });
PT.move.SETTINGS.forEach((/** @type {any} */ q) => { LO.PATHS['paint.move.' + q.id] = panel('MOVE'); });
LO.PATHS['paint.move.ramp'] = [['paint.mode', { value: PT.MODES.indexOf('COLOUR') }]].concat(panel('MOVE')); // (a ramp colours the brush: DRAW MODE COLOUR)
['paint.move.preset', 'paint.move.draw'].forEach(id => { LO.PATHS[id] = panel('MOVE'); });
['paint.gun', 'paint.colour', 'paint.rampPreview', 'paint.spread', 'paint.copyColour', 'paint.swap', 'paint.palette'].forEach(id => { LO.PATHS[id] = panel('PALETTE'); });
['paint.cycleRange', 'paint.cycleAdd', 'paint.cyclePreview'].forEach(id => { LO.PATHS[id] = panel('CYCLE'); });
['paint.cycleDel', 'paint.cycleSet', 'paint.cycleFrom'].forEach(id => { LO.PATHS[id] = panel('CYCLE').concat([['paint.cycleAdd', {}]]); });
['paint.guides', 'paint.key', 'paint.twitter', 'paint.makeSafe'].forEach(id => { LO.PATHS[id] = panel('TV'); });
['paint.photo.import', 'paint.photo.set', 'vid.libOpen'].forEach(id => { LO.PATHS[id] = panel('PHOTO'); });
LO.PATHS['paint.photo.take'] = DRAWN.concat(panel('PHOTO'));
['paint.photo.keep', 'paint.photo.drop'].forEach(id => { LO.PATHS[id] = DRAWN.concat(panel('PHOTO'), [['paint.photo.take', {}]]); });
})();
