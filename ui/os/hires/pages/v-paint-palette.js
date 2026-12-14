// STELLATE 88 page: VID's PAINT view, the palette, colour cycling and the TV's graphics (docs/STELLATE88.md 43.18;
// os/hires/pages/v-paint.js says how a panel and an overlay are added). The panels PALETTE (the drawing colour's red,
// green and blue, SPREAD, COPY, SWAP, the ready-made palettes), CYCLE (the picture's cycles, each one's run, rate and
// way, PREVIEW) and TV (the safe areas, the key, twitter, the colours a TV cannot carry and MAKE SAFE); over the canvas
// the safe areas and the rows that twitter; and the palette the canvas shows while CYCLE previews, turned by the clock
// (the screen's alone: the maths and the commands are the core's, os/app/paint-palette.js).
(function () {
'use strict';
const M = window.S88, G = window.S88G, K = window.S88K, V = window.S88V, C = window.S88C;
const A = window.S88App, PT = A.paint, vid = A.vid;
const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));
const hex = (/** @type {number} */ v) => (v | 0).toString(16).toUpperCase().padStart(3, '0');
// ======================================================================= the preview: the palette turned as it plays
// While CYCLE's PREVIEW is lit the canvas shows the picture's palette turned by its cycles as the VSE-88 turns it
// (PT.cycleAt): the frames at the video's rate since the preview began, the beats at the song's tempo. The same
// palette is handed back while nothing has turned, so the canvas is not drawn again for nothing
let t0 = -1;
/** @type {number[] | null} */ let turned = null;
PT.palShown = c => {
  const u = PT.ui(), o = PT.cycleUi(), ramp = u.panel === 'PALETTE' && Math.abs(u.fg - u.bg) >= 2 ? o.ramp : 0;
  if (!ramp && !o.preview) { t0 = -1; turned = null; return c.pal; }
  const now = K.now(); if (t0 < 0) t0 = now;
  const base = ramp ? PT.spread(c.pal, u.fg, u.bg) : c.pal;
  const cycles = ramp === 2 ? (c.cycle || []).concat(PT.rampCycle(u.fg, u.bg)) : c.cycle;
  const animate = ramp !== 1 && cycles && cycles.length;
  const fps = vid.of(M.song).fps || 30, t = Math.floor((now - t0) * fps / 1000);
  const p = animate ? PT.cycleAt(base, cycles, t, fps, Math.round((M.song.bpm || 120) * 100)) : base, q = turned;
  if (q && q.length === p.length && p.every((v, k) => v === q[k])) return q;
  return (turned = p);
};
// ======================================================================= over the canvas
// the safe areas: ACTION SAFE (90%: 288 x 180, 16 and 10 pixels in) and TITLE SAFE (80%: 256 x 160, 32 and 20
// in), each a frame in its colour on a black one, named in its corner
/** @type {[number, string, number, number, number, number, Colour][]} */
const SAFE = [[1, 'ACTION SAFE', 16, 10, 288, 180, 'amber'], [2, 'TITLE SAFE', 32, 20, 256, 160, 'link']];
V.paintOverlays.push({ key: 'SAFE', on: () => (PT.ui().guides | 0) > 0, draw: v => {
  const g = PT.ui().guides | 0;
  G.clip(v.x, v.y, v.w, v.h);
  for (const [bit, name, ax, ay, aw, ah, col] of SAFE) {
    if (!(g & bit)) continue;
    const [sx, sy] = V.paintAt(v, [ax, ay]), sw = aw * v.scale, sh = ah * v.scale;
    G.frame(sx - 1, sy - 1, sw + 2, sh + 2, 'black'); G.frame(sx + 1, sy + 1, sw - 2, sh - 2, 'black'); G.frame(sx, sy, sw, sh, col);
    K.label('paint.safe.s' + bit, sx + 5, sy + 9, Math.max(0, sw - 8), name, 'black', 'small'); K.label('paint.safe.' + bit, sx + 4, sy + 8, Math.max(0, sw - 8), name, col, 'small');
  }
  G.unclip();
} });
// the rows that twitter in the frame shown, in the palette shown (kept while the two are the ones they were)
/** @type {{ px: Uint8Array | null, pal: number[] | null, runs: number[][] }} */
let tw = { px: null, pal: null, runs: [] };
V.paintTwitter = () => {
  const u = PT.ui(), s = M.song, c = PT.clip(s, u.slot), px = c ? PT.frameOf(s, u.slot, u.frame) : null; if (!c || !px) return [];
  const pal = PT.palShown(c); if (tw.px !== px || tw.pal !== pal) tw = { px, pal, runs: PT.twitter(px, PT.W, PT.H, pal) };
  return tw.runs;
};
// TWITTER: each run framed in red, and its row marked at the canvas's left edge
V.paintOverlays.push({ key: 'TWITTER', on: () => !!PT.tvUi().twitter, draw: v => {
  const runs = /** @type {() => number[][]} */ (V.paintTwitter)(); if (!runs.length) return;
  G.clip(v.x, v.y, v.w, v.h);
  let row = -1;
  for (const [y, x0, x1] of runs) {
    const [sx, sy] = V.paintAt(v, [x0, y]), rw = (x1 - x0 + 1) * v.scale;
    if (sy + v.scale < v.y || sy > v.y + v.h) continue;
    G.frame(sx - 1, sy - 1, rw + 2, v.scale + 2, 'rec');
    if (y !== row) { row = y; G.fill(v.x, sy, 4, v.scale, 'rec'); }
  }
  G.unclip();
} });
// ======================================================================= the panels' pieces
// a bar of a command that changes the song: one drag, one undo step
/** @param {string} id @param {string} cmd @param {CommandArgs} args @param {number} x @param {number} y @param {number} w @param {number} h @param {Partial<BarOpts>} extra */
const bar = (id, cmd, args, x, y, w, h, extra) => {
  const b = C.bind(cmd, args);
  K.bar(id, x, y, w, h, Object.assign(b, { set: (/** @type {number} */ v) => { if (v !== b.get()) C.exec(cmd, Object.assign({}, args, { value: v }), { merge: K.drag ? 'drag:' + K.drag.t0 : null }); } }, extra));
};
// a choice of a command's (its options from the command, or these)
/** @param {string} id @param {string} cmd @param {CommandArgs} args @param {number} x @param {number} y @param {number} w @param {string[]} [opts] */
const choice = (id, cmd, args, x, y, w, opts) => { const b = C.bind(cmd, args); K.seg(id, x, y, w, 18, Object.assign(b, { opts: opts || b.opts || [], col: 'amber', ink: 'black', font: 'small' })); };
// a run of the palette, entries lo to hi, as a strip of its colours
/** @param {number[]} pal @param {number} lo @param {number} hi @param {number} x @param {number} y @param {number} w @param {number} h */
const strip = (pal, lo, hi, x, y, w, h) => {
  const a = Math.min(lo, hi), n = Math.abs(hi - lo) + 1;
  G.fill(x, y, w, h, 'black');
  for (let i = 0; i < n; ++i) { const x0 = x + 1 + Math.floor(i * (w - 2) / n), x1 = x + 1 + Math.floor((i + 1) * (w - 2) / n); if (x1 > x0) G.fill(x0, y + 1, x1 - x0, h - 2, V.hex12(pal[a + i] | 0)); }
};
V.paintStrip = strip; // (LO-RES's PALETTE and CYCLE rows show it too)
const picture = () => { const u = PT.ui(); return PT.clip(M.song, u.slot); };
// ======================================================================= PALETTE
// The drawing colour's red, green and blue (each change of a drag one undo step), the colour and its 12-bit value;
// SPREAD, COPY and SWAP from the drawing colour to the background, and the run between them; the ready-made palettes
V.paintPanels.PALETTE = (x, y, w, h) => {
  const u = PT.ui(), pal = PT.palOf(M.song), hw = Math.floor((w - 4) / 2), rx = x + hw + 4, rw = w - hw - 4;
  /** @type {Colour[]} */ const GUN = ['rec', 'play', 'select'];
  ['RED', 'GREEN', 'BLUE'].forEach((name, k) => bar('paint.pl.g' + k, 'paint.gun', { gun: k }, k === 1 ? rx : x, y + (k === 2 ? 22 : 0), k === 1 ? rw : hw, 18, { label: name, col: GUN[k] }));
  G.frame(rx, y + 22, 18, 18, 'black'); G.fill(rx + 1, y + 23, 16, 16, V.hex12(pal[u.fg] | 0));
  K.label('paint.pl.c', rx + 24, y + 31, rw - 24, 'COLOUR ' + u.fg + '  #' + hex(pal[u.fg]), 'ink', 'small');
  const mode = PT.cycleUi().ramp || 0, fb = { from: u.fg, to: u.bg }, c = picture();
  const shown = PT.palShown(c || { pal });
  K.seg('paint.pl.try', x, y + 46, w, 18, { items: ['ORIGINAL', 'TRY RAMP', 'TRY CYCLE'].map((label, value) => ({ cmd: 'paint.rampPreview', args: { value }, label })), font: 'small' });
  K.seg('paint.pl.do', x, y + 92, w, 18, { items: [{ cmd: 'paint.spread', args: { ...fb, cycle: mode === 2 ? 1 : 0 }, label: mode === 2 ? 'KEEP BOTH' : mode ? 'KEEP RAMP' : 'SPREAD' }, { cmd: 'paint.copyColour', args: fb, label: 'COPY' }, { cmd: 'paint.swap', args: { a: u.fg, b: u.bg }, label: 'SWAP' }], font: 'small' });
  K.label('paint.pl.run', x, y + 78, 112, 'COLOURS ' + Math.min(u.fg, u.bg) + ' TO ' + Math.max(u.fg, u.bg), 'g5', 'small');
  strip(shown, u.fg, u.bg, x + 116, y + 71, w - 116, 14);
  K.label('paint.pl.rl', x, y + 126, 64, 'READY-MADE', 'ink', 'small');
  K.seg('paint.pl.ready', x + 66, y + 117, w - 66, 18, { items: PT.READY.map((name, i) => ({ cmd: 'paint.palette', args: { value: i }, label: name })), col: 'amber', ink: 'black', font: 'small' });
};
// ======================================================================= CYCLE
// The picture's cycles (up to four; the one shown lit), + CYCLE, - CYCLE, PREVIEW; then the one shown: its run of
// colours as they show now, FROM and TO, RATE and whether it counts seconds or beats, its way and whether it turns,
// and BG TO FG (its run set from the background to the drawing colour)
V.paintPanels.CYCLE = (x, y, w, h) => {
  const u = PT.ui(), c = picture(), l = PT.cyclesOf(M.song), k = clamp(PT.cycleUi().sel | 0, 0, Math.max(0, l.length - 1)), hw = Math.floor((w - 4) / 2), rx = x + hw + 4, rw = w - hw - 4;
  // (docs/HIG.md 8) no cycle yet: the one button that adds the first; then a tab a cycle there is, not four slots
  if (!l.length) { K.button('paint.cy.add', x, y, w, 24, { cmd: 'paint.cycleAdd', primary: true }); return; }
  const cs = K.cols(x, w, [24 * l.length, '1fr', '1fr', '1fr'], 4);
  K.seg('paint.cy.n', cs[0][0], y, cs[0][1], 18, { items: l.map((_, i) => i).map(i => ({ cmd: 'paint.cycleRange', args: { value: i }, label: String(i + 1) })), col: 'amber', ink: 'black', font: 'small' });
  K.button('paint.cy.add', cs[1][0], y, cs[1][1], 18, { cmd: 'paint.cycleAdd', font: 'small' });
  K.button('paint.cy.del', cs[2][0], y, cs[2][1], 18, { cmd: 'paint.cycleDel', args: { k }, font: 'small' });
  K.button('paint.cy.pre', cs[3][0], y, cs[3][1], 18, { cmd: 'paint.cyclePreview', label: 'PREVIEW', col: 'amber', ink: 'black', font: 'small' });
  const q = l[k];
  if (!q) return;
  const a = { k };
  strip(c ? PT.palShown(c) : PT.palOf(M.song), q.lo, q.hi, x, y + 26, w, 14);
  bar('paint.cy.lo', 'paint.cycleSet', Object.assign({ key: 'lo' }, a), x, y + 46, hw, 18, { label: 'FROM' });
  bar('paint.cy.hi', 'paint.cycleSet', Object.assign({ key: 'hi' }, a), rx, y + 46, rw, 18, { label: 'TO' });
  bar('paint.cy.rate', 'paint.cycleSet', Object.assign({ key: 'rate' }, a), x, y + 68, hw, 18, { label: 'RATE' });
  choice('paint.cy.beat', 'paint.cycleSet', Object.assign({ key: 'beat' }, a), rx, y + 68, rw);
  choice('paint.cy.rev', 'paint.cycleSet', Object.assign({ key: 'rev' }, a), x, y + 90, hw);
  choice('paint.cy.on', 'paint.cycleSet', Object.assign({ key: 'on' }, a), rx, y + 90, rw);
  K.button('paint.cy.from', x, y + 114, w, 18, { cmd: 'paint.cycleFrom', args: a, font: 'small' });
};
// ======================================================================= TV
// The safe areas over the canvas; the key as a checker and the TWITTER guide; the 256 colours with those a composite
// signal could not carry marked (a press picks one, the other button the background), how many, and MAKE SAFE
V.paintPanels.TV = (x, y, w, h) => {
  const u = PT.ui(), pal = PT.palOf(M.song), bad = PT.illegal(pal), runs = PT.tvUi().twitter ? /** @type {() => number[][]} */ (V.paintTwitter)() : [];
  K.label('paint.tv.sl', x, y + 9, 70, 'SAFE AREAS', 'ink', 'small');
  choice('paint.tv.safe', 'paint.guides', {}, x + 72, y, w - 72);
  K.seg('paint.tv.on', x, y + 24, w, 18, { items: [{ cmd: 'paint.key', label: 'SHOW THE KEY' }, { cmd: 'paint.twitter', label: 'TWITTER' }], col: 'amber', ink: 'black', font: 'small' });
  const rows = new Set(runs.map(r => r[0])).size, hw = Math.floor(w / 2);
  K.label('paint.tv.ll', x, y + 56, PT.tvUi().twitter ? hw + 40 : w, bad.length ? bad.length + (bad.length === 1 ? ' COLOUR' : ' COLOURS') + (PT.tvUi().twitter ? ' TOO STRONG' : ' TOO STRONG FOR TV, MARKED') : 'EVERY COLOUR IS LEGAL FOR TV', bad.length ? 'rec' : 'ink', 'small');
  // the colours, 32 a row, the illegal ones with a mark
  const sw = Math.floor(w / 32), sh = 7, gx = x + Math.floor((w - 32 * sw) / 2), gy = y + 64, off = new Set(bad);
  for (let k = 0; k < 256; ++k) {
    const sx = gx + (k % 32) * sw, sy = gy + Math.floor(k / 32) * sh; G.fill(sx, sy, sw, sh, V.hex12(pal[k] | 0));
    if (off.has(k)) { G.fill(sx + (sw >> 1) - 2, sy + 1, 4, sh - 2, 'black'); G.fill(sx + (sw >> 1) - 1, sy + 2, 2, sh - 4, 'white'); }
  }
  G.frame(gx + (u.fg % 32) * sw - 1, gy + Math.floor(u.fg / 32) * sh - 1, sw + 2, sh + 2, 'white');
  K.region(gx, gy, 32 * sw, 8 * sh, { id: 'paint.tv.pal', cursor: 'finger', cmd: 'paint.fg', tip: 'The colours, those a TV cannot carry marked. A press picks one',
    down: (mx, my, e) => { const k = clamp(Math.floor((my - gy) / sh) * 32 + Math.floor((mx - gx) / sw), 0, 255); C.exec(e && /** @type {MouseEvent} */ (e).button === 2 ? 'paint.bg' : 'paint.fg', { value: k }); } });
  if (PT.tvUi().twitter) K.label('paint.tv.tw', x + hw + 44, y + 56, w - hw - 44, rows ? 'TWITTER ON ' + rows + (rows === 1 ? ' ROW' : ' ROWS') : 'NO ROW TWITTERS', rows ? 'rec' : 'ink', 'small', 'right');
  if (bad.length) K.button('paint.tv.make', x, y + 128, w, 18, { cmd: 'paint.makeSafe', label: 'MAKE SAFE', font: 'small' }); // (nothing too strong: nothing to make safe, no button)
};
})();
