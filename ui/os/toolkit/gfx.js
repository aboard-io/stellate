// STELLATE 88 system software: graphics. A logical 1024 x 640 screen drawn as vectors at the
// display's real resolution: every rectangle and glyph is placed on whole device pixels, nothing
// is ever bitmap-scaled. 256 colours chosen from 4,096, named in one table. Defines window.S88G.
// Two video modes (spec 13.6): HI-RES 1024 x 640 and LO-RES (the TV mode, the phone) 200 high and 320 to 433 wide;
// G.W and G.H are the mode's, in logical pixels: the layout grid. G.D is the mode's density, dots a logical pixel:
// HI-RES 1; LO-RES 2 (its grid as it was, drawn with twice the dots: finer icons and lines; its words are HI-RES's
// size, a font pixel a logical pixel). The smallest thing
// drawn is a dot.
(function () {
'use strict';
const G = window.S88G = /** @type {S88GfxApi} */ ({});
G.W = 1024; G.H = 640; G.D = 1;
// [width, height, dots a logical pixel]
G.MODES = { hires: [1024, 640, 1], lores: [320, 200, 2] };
G.mode = 'hires';
G.setMode = m => { const md = G.MODES[m]; if (!md || (m === G.mode && G.W === md[0] && G.H === md[1] && G.D === md[2])) return false; G.mode = m; [G.W, G.H, G.D] = md; G.setFonts(); G.resize(); return true; };
// LO-RES's grid: its width (320 to 433) and its density (1 or 2)
G.setLores = (w, d, h = 200) => { G.MODES.lores = [w | 0, h | 0 || 200, d === 1 ? 1 : 2]; if (G.mode === 'lores') G.setMode('lores'); }; // (h: 200, or taller held upright)
G.dot = () => 1 / G.D; // one dot, in logical pixels
// The look (a display setting, kept as LO-RES is): PIXEL, the pixel fonts and every line and curve walked onto the dot
// grid; or SMOOTH, the system's sans and lines, polygons, discs and rings drawn antialiased at the display's
// resolution. Fills, frames and icons stay on whole pixels in both. G.setLook switches it (and keeps it, s88.look)
G.LOOKS = ['pixel', 'smooth'];
const lookStore = () => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; } };
G.storedLook = () => { const st = lookStore(); let v = null; try { v = st && st.getItem('s88.look'); } catch (e) { /* none */ } return v === 'smooth' ? 'smooth' : 'pixel'; };
G.look = G.storedLook();
G.setLook = (l, keep = true) => {
  const v = l === 'smooth' ? 'smooth' : 'pixel';
  if (keep) { const st = lookStore(); try { if (st) st.setItem('s88.look', v); } catch (e) { /* private mode */ } }
  if (typeof document !== 'undefined' && document.body && document.body.classList) document.body.classList.toggle('modern', v === 'smooth');
  if (v === G.look) return false;
  G.look = v; G.setFonts(); G.patCache = {}; G.iconCache = {}; G.pixCache = {}; G.resize(); return true;
};

// ======================================================================= palette: 256 of 4,096
// Every colour the screen draws is a 12-bit colour from this table, by name.
const NAMED = {
  // the case and the chrome (NeXT greys, a little warm)
  black: '000', ink: '111', g1: '222', g2: '333', g3: '444', g4: '555', g5: '666', g6: '777', g7: '888', g8: '999',
  g9: 'aaa', g10: 'bbb', g11: 'ccc', g12: 'ddd', g13: 'eee', white: 'fff',
  desk: '223', desk2: '334', face: 'aab', faceHi: 'dde', faceLo: '667', faceDk: '445', paper: 'eed', paper2: 'ddc',
  // MODERN (SMOOTH) dark-slate DAW chrome tokens (high-contrast studio surfaces, crisp hairlines, saturated accents)
  mDesk: '012', mBar: '112', mPanel: '123', mPanelHi: '223', mCard: '224', mCardHi: '234', mCtrl: '234', mCtrlHi: '345',
  mWell: '011', mBorder: '335', mBorderHi: '457', mInk: 'eef', mMuted: '89b', mAccent: '37f', mAccentHi: '6af',
  // the display wells: deep blue-green glass, a sampling workstation's sequencer page
  well: '012', well2: '023', wellLine: '134', wellLine2: '245', wellBar: '356', wellText: '8de', wellDim: '479', wellHi: 'bff',
  lcd: '120', lcdText: '9f6', lcdDim: '363',
  // signals
  play: '4d6', playDk: '183', rec: 'e33', recDk: '811', amber: 'fb3', amberDk: 'a60', sel: 'fc4', select: '36c', selectHi: '58e',
  link: '5bf', warn: 'f73', ok: '6e8', tip: 'ffd', tipLine: '553', glide: 'f6c', accent: 'ff5', plus: '3e9', plusDk: '186',
  // the eight track colours and their shades
  t0: 'f63', t0d: 'a32', t0l: 'fb9', t1: 'fb2', t1d: 'a70', t1l: 'fd8', t2: '9d4', t2d: '582', t2l: 'ce9',
  t3: '3cb', t3d: '177', t3l: '9ee', t4: '5af', t4d: '26a', t4l: 'adf', t5: '87f', t5d: '43a', t5l: 'ccf',
  t6: 'c6e', t6d: '738', t6l: 'ebf', t7: 'f7b', t7d: 'a35', t7l: 'fbd',
  // operator types
  opOFF: '667', opOSC: '5af', opFM: 'f73', opTABLE: '9d4', opPD: 'c6e', opPLUCK: 'fb2', opSAMPLE: '3cb', opVOICE: 'f7b', opDRUM: 'e44', opMANGLE: 'c93',
  opPHYS: 'c96', opADD: '7cf', opSPECTRA: '9ad', opVECTOR: '6c8', opSPLICE: 'eb6', opSHAPER: 'd7c', opFORMANT: 'f9a', opCHAOS: 'e63', opFM6: '8bd', opFM4: 'bd8', opPIANO: 'c85', opWIND: 'db7', opBRASS: 'fc4', opBUILT: '9cb', opGUITAR: 'da6', opSTRUCK: 'ac9', // (spec 54; FM6 and FM4 spec 70)
  // icons and pointers: the VGA sixteen, and each icon material as highlight, face and shade (the early-1990s desktops)
  vBlack: '000', vMaroon: '800', vGreen: '080', vOlive: '880', vNavy: '008', vPurple: '808', vTeal: '088', vSilver: 'ccc',
  vGrey: '888', vRed: 'f00', vLime: '0f0', vYellow: 'ff0', vBlue: '00f', vFuchsia: 'f0f', vAqua: '0ff', vWhite: 'fff',
  mRh: 'f99', mR: 'e22', mRl: '800', mYh: 'ffc', mY: 'fe2', mYl: 'a80', mGh: '9f9', mG: '2c3', mGl: '060',
  mBh: '9bf', mB: '36e', mBl: '018', mCh: 'cff', mC: '2cc', mCl: '077', mQh: 'fbf', mQ: 'c4c', mQl: '626',
  mOh: 'fc8', mO: 'f82', mOl: 'a40', mSh: 'fed', mS: 'fca', mSl: 'c86', mNh: 'db7', mN: 'b74', mNl: '642',
  mMh: 'fff', mM: 'ccc', mMl: '777', mDh: 'aaa', mD: '777', mDl: '333', mWh: 'fff', mW: 'eee', mWl: 'aaa',
  mPh: 'fde', mP: 'f8b', mPl: 'b46', mEh: 'cf8', mE: '8c3', mEl: '361', mKh: '245', mK: '012', mKl: '012',
  mVh: 'ccf', mV: '86e', mVl: '427', brown: '742', skin: 'fca',
  // the floppies' plastic (ui/os/core/png.js P.SHELLS, the same: the disk box and the exported PNG agree), body and lit edge
  dk0: '223', dk0e: '445', dk1: '235', dk1e: '358', dk2: '422', dk2e: '644', dk3: '432', dk3e: '654',
  dk4: '324', dk4e: '547', dk5: '243', dk5e: '465', dk6: '445', dk6e: '778', dk7: '244', dk7e: '477',
};
/** @type {string[]} */
const PAL = [];
/** @type {Record<string, string>} */
const C = G.C = {};
const seen = new Set();
/** @param {string} h */
const hex = h => '#' + h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
for (const [k, h] of Object.entries(NAMED)) { C[k] = hex(h); if (!seen.has(h)) { seen.add(h); PAL.push(h); } }
// the rest of the 256: a 6-level cube and the grey ramp, as the hardware's default palette
for (const r of '0369cf') for (const g of '0369cf') for (const b of '0369cf') { if (PAL.length >= 256) break; const h = r + g + b; if (!seen.has(h)) { seen.add(h); PAL.push(h); } }
for (let i = 0; PAL.length < 256; ++i) { const h = (i * 0x111 + 0x123).toString(16).slice(-3).padStart(3, '0'); if (!seen.has(h)) { seen.add(h); PAL.push(h); } }
G.PALETTE = PAL.map(hex);
G.TRACK = ['t0', 't1', 't2', 't3', 't4', 't5', 't6', 't7'];
G.tc = (t, shade) => C['t' + (((t % 8) + 8) % 8) + (shade || '')];
// the icon materials, by letter: [highlight, face, shade]
G.MAT = {}; for (const k of 'RYGBCQOSNMDWPEKV') G.MAT[k.toLowerCase()] = ['m' + k + 'h', 'm' + k, 'm' + k + 'l'];

// ======================================================================= the canvas
/** @type {HTMLCanvasElement | null} */
let cv = null;
// (set by G.setup, before anything is drawn)
let g = /** @type {CanvasRenderingContext2D} */ (/** @type {unknown} */ (null));
G.S = 1; // device pixels per logical pixel
G.setup = canvas => { cv = /** @type {HTMLCanvasElement} */ (canvas); g = G.g = /** @type {CanvasRenderingContext2D} */ (cv.getContext('2d')); if (typeof document !== 'undefined' && document.body && document.body.classList) document.body.classList.toggle('modern', G.look === 'smooth'); G.resize(); };
let fitKey = '';
G.resize = () => {
  if (!cv) return;
  const W = G.W, H = G.H, dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
  let devW;
  // a machine with a video chip (the native STELLATE 88's VDP-88): one logical pixel is one pixel of the mode; the
  // window scales it by whole numbers
  if (typeof window !== 'undefined' && window.S88Blitter) devW = W * G.D; // (a dot is a pixel of the framebuffer)
  else if (G.mode === 'lores') { // whole device pixels a dot, if that is not much smaller than whole pixels a logical pixel
    const st = cv.style, key = [W, H, G.D, dpr, typeof innerWidth !== 'undefined' ? innerWidth : 0, typeof innerHeight !== 'undefined' ? innerHeight : 0].join('/');
    if (st && key !== fitKey) { fitKey = key; st.width = ''; if (st.setProperty) { st.setProperty('--ar', String(W / H)); st.setProperty('--aw', String(W)); st.setProperty('--ah', String(H)); } }
    const r = cv.getBoundingClientRect ? cv.getBoundingClientRect() : { width: W, height: H };
    const room = (r.width || W) * dpr, perDot = Math.floor(room / (W * G.D) + 1e-6), perPx = Math.max(1, Math.floor(room / W + 1e-6));
    // (an iPhone: 5 device px a logical pixel fits, 2 a dot only 4; then a dot is 2 or 3 device px, too small to see)
    devW = perDot >= 1 && perDot * G.D >= 0.85 * perPx ? W * G.D * perDot : W * perPx;
    // (held upright, 320 wide: the width filled, as HI-RES fills its window. Whole pixels would leave an iPhone a fifth
    // of its width and make a 26 px target 26 pt; filled, about 32)
    if (H > 200 && r.width) devW = Math.max(devW, Math.floor(room));
    if (st && !st.width && r.width) st.width = (devW / dpr) + 'px';
  } else {
    if (fitKey && cv.style) { const st = cv.style; st.width = ''; fitKey = ''; if (st.removeProperty) ['--ar', '--aw', '--ah'].forEach(k => st.removeProperty(k)); }
    const r = cv.getBoundingClientRect ? cv.getBoundingClientRect() : { width: W, height: H };
    const cssW = r.width || W;
    devW = Math.min(W * 4, Math.max(W / 2, Math.round(cssW * dpr))); // (pinched in: sharper, to four times)
  }
  G.S = devW / W;
  const devH = Math.round(H * G.S);
  if (cv.width !== devW || cv.height !== devH) { cv.width = devW; cv.height = devH; G.patCache = {}; G.iconCache = {}; G.pixCache = {}; }
  g.imageSmoothingEnabled = false;
};
G.begin = (scrollY = 0) => { g.setTransform(G.S, 0, 0, G.S, 0, -Math.round(scrollY * G.S)); g.imageSmoothingEnabled = false; g.globalAlpha = 1; };
// a logical coordinate on whole device pixels; at two dots a logical pixel, on the dot grid first (then the nearest
// device pixel: every dot the same size when a dot is a whole number of them)
/** @param {number} v */
const snap = v => { if (G.D !== 1) v = Math.round(v * G.D) / G.D; return Math.round(v * G.S) / G.S; };
G.snap = snap;
G.px = () => 1 / G.S; // one device pixel, in logical units

// ======================================================================= primitives
const MODERN_COL = /** @type {Record<string, string>} */ ({
  desk: '#0a0e16', desk2: '#0d121c',
  g1: '#0c1018', g2: '#121824', g3: '#161d2b',
  face: '#171e2c', faceHi: '#2b364d', faceLo: '#0d111a', faceDk: '#1e273a',
  g13: '#242f45', g12: '#1d2638', g11: '#253046', g10: '#2d3a54', g9: '#364462', g8: '#415273',
  g7: '#64748b', g6: '#7e90ac', g5: '#94a6c2', g4: '#a8b9d4',
  ink: '#e8eef8', black: '#070a10', white: '#f4f7fc', paper: '#eef1f6', paper2: '#d5dde8',
  select: '#3b82f6', selectHi: '#60a5fa', play: '#22c55e', playDk: '#15803d',
  rec: '#ef4444', recDk: '#991b1b', amber: '#f59e0b', amberDk: '#b45309',
  well: '#090f18', well2: '#0e1726', wellLine: '#1b293d', wellLine2: '#273a54', wellBar: '#344c6e',
  lcd: '#081312', lcdText: '#4ade80', lcdDim: '#1e5c3a',
  mDesk: '#0a0e16', mBar: '#101622', mPanel: '#151c29', mPanelHi: '#1c2536',
  mCard: '#1e283b', mCardHi: '#26324a', mCtrl: '#232e44', mCtrlHi: '#2e3c58',
  mWell: '#090f18', mBorder: '#334155', mBorderHi: '#4f6482',
  mInk: '#e8eef8', mMuted: '#94a6c2', mAccent: '#3b82f6', mAccentHi: '#60a5fa',
});
const col = /** @type {S88GfxApi['col']} */ (/** @param {Colour | null | undefined} c */ c => {
  if (!c || c[0] === '#') return c;
  if (G.look === 'smooth' && MODERN_COL[c]) return MODERN_COL[c];
  return C[c] || c;
});
G.col = col;
G.fill = (x, y, w, h, c) => {
  if (w <= 0 || h <= 0) return;
  const x0 = snap(x), y0 = snap(y), x1 = snap(x + w), y1 = snap(y + h);
  const d = snap(1 / G.D) || 1 / G.S;
  const fc = G.look === 'smooth' && c === 'ink' && (w <= 1 || h <= 1) ? 'mBorder' : c;
  g.fillStyle = col(fc); g.fillRect(x0, y0, Math.max(d, x1 - x0), Math.max(d, y1 - y0)); // never thinner than a dot
};
G.frame = (x, y, w, h, c, t = 1) => {
  const fc = G.look === 'smooth' && c === 'ink' ? 'mBorder' : c;
  G.fill(x, y, w, t, fc); G.fill(x, y + h - t, w, t, fc); G.fill(x, y + t, t, h - 2 * t, fc); G.fill(x + w - t, y + t, t, h - 2 * t, fc);
};
// a raised or sunken bevel: the NeXT way, light from the top left; flat rounded hairline card in MODERN
G.bevel = (x, y, w, h, up = true, face = 'face', hi = 'faceHi', lo = 'faceLo') => {
  if (G.look === 'smooth') {
    if (face) G.rfill(x, y, w, h, 3, face);
    G.rframe(x, y, w, h, 3, up ? 'mBorder' : 'mAccent');
    return;
  }
  if (face) G.fill(x, y, w, h, face);
  G.fill(x, y, w, 1, up ? hi : lo); G.fill(x, y, 1, h, up ? hi : lo);
  G.fill(x, y + h - 1, w, 1, up ? lo : hi); G.fill(x + w - 1, y, 1, h, up ? lo : hi);
};
G.well = (x, y, w, h, face = 'well') => { // a recessed display
  if (G.look === 'smooth') { G.rfill(x, y, w, h, 3, face === 'well' ? 'mWell' : face); G.rframe(x, y, w, h, 3, 'mBorder'); return; }
  G.fill(x - 1, y - 1, w + 2, h + 2, 'faceHi'); G.fill(x - 1, y - 1, w + 1, h + 1, 'faceLo'); G.fill(x, y, w, h, face);
};
// rounded rectangles under MODERN (SMOOTH); crisp square pixels under PIXEL
G.rfill = (x, y, w, h, r, c) => {
  if (w <= 0 || h <= 0) return;
  if (G.look !== 'smooth' || !r || !g || typeof g.roundRect !== 'function') { G.fill(x, y, w, h, c); return; }
  const rr = Math.min(r, w / 2, h / 2);
  g.fillStyle = col(c); g.beginPath(); g.roundRect(snap(x), snap(y), snap(x + w) - snap(x), snap(y + h) - snap(y), rr); g.fill();
};
G.rframe = (x, y, w, h, r, c, t = 1) => {
  if (w <= 0 || h <= 0) return;
  const fc = G.look === 'smooth' && c === 'ink' ? 'mBorder' : c;
  if (G.look !== 'smooth' || !r || !g || typeof g.roundRect !== 'function') { G.frame(x, y, w, h, fc, t); return; }
  const rr = Math.min(r, w / 2, h / 2), p = t * 0.5;
  g.strokeStyle = col(fc); g.lineWidth = t; g.beginPath(); g.roundRect(snap(x) + p, snap(y) + p, Math.max(1, snap(x + w) - snap(x) - t), Math.max(1, snap(y + h) - snap(y) - t), rr); g.stroke();
};
// ======================================================================= the pixel rule
// One dot is the smallest thing drawn (a logical pixel in HI-RES, half of one in LO-RES). Lines, curves, rings and
// filled shapes are rasterised here onto the dot grid (integer line and midpoint walks), at least one dot wide, and filled as
// runs of whole dots: a waveform is the same kind of thing as a glyph. Coordinates and widths are logical pixels; a
// line's width left out is one dot. Every other file draws through these; a test fails on raw canvas strokes anywhere
// else.
/** @type {{ rows: Map<number, Set<number>> }} */
const PX = { rows: new Map() };
/** @param {number} v */
const ip = v => Math.floor(v + 1e-6);
/** @param {number} v */
const idt = v => Math.floor(v * G.D + 1e-6); // a logical coordinate, as the dot it falls in
const pxBegin = () => { PX.rows = new Map(); };
/** @param {number} x @param {number} y */
const pxSet = (x, y) => { let r = PX.rows.get(y); if (!r) PX.rows.set(y, r = new Set()); r.add(x); };
/** @param {number} x @param {number} y @param {number} wd */
const pxBrush = (x, y, wd) => { if (wd <= 1) { pxSet(x, y); return; } const o = (wd - 1) >> 1; for (let j = 0; j < wd; ++j) for (let i = 0; i < wd; ++i) pxSet(x - o + i, y - o + j); };
// the pixels of a line from (x0, y0) to (x1, y1), already on the grid; skip: a dash pattern [on, off]
/** @param {number} x0 @param {number} y0 @param {number} x1 @param {number} y1 @param {number} wd @param {[number, number]} [dash] @param {number} [phase] */
const pxLine = (x0, y0, x1, y1, wd, dash, phase = 0) => {
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, x = x0, y = y0, k = phase;
  for (let guard = 0; guard < 20000; ++guard) {
    if (!dash || (k % (dash[0] + dash[1])) < dash[0]) pxBrush(x, y, wd);
    k++;
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
  return k;
};
/** @param {Colour} c */
const pxEnd = c => { // fill the collected pixels as horizontal runs, one path
  if (!PX.rows.size) return;
  g.fillStyle = col(c); g.beginPath();
  for (const [y, set] of PX.rows) {
    const xs = [...set].sort((a, b) => a - b);
    let a = xs[0], b = a;
    const D = G.D, run = /** @type {(p: number, q: number) => void} */ (p, q) => { const x0 = snap(p / D), x1 = snap((q + 1) / D), y0 = snap(y / D), y1 = snap((y + 1) / D); g.rect(x0, y0, x1 - x0, y1 - y0); };
    for (let i = 1; i < xs.length; ++i) { if (xs[i] === b + 1) b = xs[i]; else { run(a, b); a = b = xs[i]; } }
    run(a, b);
  }
  g.fill(); PX.rows = new Map();
};
/** @param {number | undefined} wd */
const W1 = wd => Math.max(1, Math.round(wd == null ? 1 : wd * G.D)); // a width in dots: never thinner than one (none given: one)
// A machine whose video chip has these in its blitter (the native STELLATE 88's VDP-88, src/machine/) rasterises them
// itself, dot for dot as below, when one dot is one device pixel. Browsers and the plugin never have it.
const BL = () => (G.S === G.D && typeof window !== 'undefined' && window.S88Blitter) || null;
// SMOOTH: a path stroked or filled at the display's resolution, through the centres of the dots the pixel walk would
// take (half a dot in from a coordinate), never thinner than a dot
const SM = () => G.look === 'smooth';
/** @param {Colour} c @param {number} wd a width in dots @param {(h: number) => void} path */
const smStroke = (c, wd, path) => { g.save(); g.strokeStyle = col(c); g.lineWidth = wd / G.D; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); path(0.5 / G.D); g.stroke(); g.restore(); };
/** @param {number[][]} pts @param {number} h @param {boolean} close */
const smPath = (pts, h, close) => { g.moveTo(pts[0][0] + h, pts[0][1] + h); for (let i = 1; i < pts.length; ++i) g.lineTo(pts[i][0] + h, pts[i][1] + h); if (close) g.closePath(); };
/** @param {number[]} a */
const dts = a => G.D === 1 ? a : a.map(v => v * G.D); // logical coordinates, in dots
// a line, in logical pixels
G.line = (x0, y0, x1, y1, c, wd) => {
  wd = W1(wd); const D = G.D;
  if (SM()) { smStroke(c, wd, h => { g.moveTo(x0 + h, y0 + h); g.lineTo(x1 + h, y1 + h); }); return; } // (SMOOTH: every line stroked, so a polyline of short runs is one kind of edge)
  if (idt(x0) === idt(x1) && wd === 1) { const a = Math.min(idt(y0), idt(y1)), b = Math.max(idt(y0), idt(y1)); G.fill(idt(x0) / D, a / D, 1 / D, (b - a + 1) / D, c); return; }
  if (idt(y0) === idt(y1) && wd === 1) { const a = Math.min(idt(x0), idt(x1)), b = Math.max(idt(x0), idt(x1)); G.fill(a / D, idt(y0) / D, (b - a + 1) / D, 1 / D, c); return; }
  const b = BL(); if (b) { b.lines(dts([x0, y0, x1, y1]), c, wd, false, 0, 0); return; }
  pxBegin(); pxLine(idt(x0), idt(y0), idt(x1), idt(y1), wd); pxEnd(c);
};
// a polyline (and optionally its filled inside), in logical pixels
G.poly = (pts, c, wd, close = false, fillc = null) => {
  if (pts.length < 2) return;
  if (fillc) G.fillPoly(pts, fillc);
  if (!c) return;
  wd = W1(wd);
  if (SM()) { smStroke(c, wd, h => smPath(pts, h, close)); return; }
  const b = BL(); if (b) { b.lines(dts(pts.flat()), c, wd, close, 0, 0); return; }
  pxBegin();
  const P = pts.map(p => [idt(p[0]), idt(p[1])]);
  for (let i = 1; i < P.length; ++i) pxLine(P[i - 1][0], P[i - 1][1], P[i][0], P[i][1], wd);
  if (close) pxLine(P[P.length - 1][0], P[P.length - 1][1], P[0][0], P[0][1], wd);
  pxEnd(c);
};
// a dotted polyline: on pixels, off pixels (the automorph's path)
G.dots = (pts, c, on = 1, off = 1, wd) => {
  if (pts.length < 2) return;
  wd = W1(wd); on = Math.max(1, Math.round(on * G.D)); off = Math.max(1, Math.round(off * G.D)); // (on and off: logical pixels, as dots)
  if (SM()) { smStroke(c, wd, h => { g.setLineDash([on / G.D, off / G.D]); g.lineCap = 'butt'; smPath(pts, h, false); }); return; }
  const b = BL(); if (b) { b.lines(dts(pts.flat()), c, wd, false, on, off); return; }
  pxBegin(); let k = 0;
  const P = pts.map(p => [idt(p[0]), idt(p[1])]);
  for (let i = 1; i < P.length; ++i) k = pxLine(P[i - 1][0], P[i - 1][1], P[i][0], P[i][1], wd, [on, off], k) - 1;
  pxEnd(c);
};
// a filled polygon, by scanlines through the centres of the logical pixels
G.fillPoly = (pts, c) => {
  if (pts.length < 3) return;
  if (SM()) { g.fillStyle = col(c); g.beginPath(); smPath(pts, 0, true); g.fill(); return; }
  const b = BL(); if (b) { b.fillPoly(dts(pts.flat()), c); return; }
  if (G.D !== 1) pts = pts.map(p => [p[0] * G.D, p[1] * G.D]); // (in dots)
  let y0 = Infinity, y1 = -Infinity; for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  pxBegin();
  for (let y = ip(y0); y <= ip(y1); ++y) {
    const cy = y + 0.5, xs = [];
    for (let i = 0; i < pts.length; ++i) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length]; if ((ay <= cy && by > cy) || (by <= cy && ay > cy)) xs.push(ax + (cy - ay) / (by - ay) * (bx - ax)); }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.ceil(xs[k] - 0.5); x + 0.5 < xs[k + 1]; ++x) pxSet(x, y);
  }
  pxEnd(c);
};
// one logical pixel
G.plot = (x, y, c) => G.fill(ip(x), ip(y), 1, 1, c);
// a filled circle and a ring (or an arc from a0 to a1, clockwise in screen terms), midpoint style
G.disc = (x, y, r, c) => {
  if (SM()) { g.fillStyle = col(c); g.beginPath(); g.arc(x, y, Math.max(0.5 / G.D, r), 0, Math.PI * 2); g.fill(); return; }
  const b = BL(), D = G.D; if (b) { b.disc(x * D, y * D, r * D, c); return; }
  x *= D; y *= D; r *= D; // (in dots)
  pxBegin(); const R = Math.max(0.5, r);
  for (let py = ip(y - R - 1); py <= ip(y + R + 1); ++py) for (let px = ip(x - R - 1); px <= ip(x + R + 1); ++px) if (Math.hypot(px + 0.5 - x, py + 0.5 - y) <= R + 0.05) pxSet(px, py);
  pxEnd(c);
};
G.ring = (x, y, r, c, wd, a0 = 0, a1 = Math.PI * 2) => {
  wd = W1(wd); const D = G.D;
  if (SM()) { const full = a1 - a0 >= Math.PI * 2 - 1e-6; smStroke(c, wd, () => { if (full) g.arc(x, y, r, 0, Math.PI * 2); else { g.lineCap = 'butt'; g.arc(x, y, r, a0, a1); } }); return; }
  const b = BL(); if (b) { b.ring(x * D, y * D, r * D, c, wd, a0, a1); return; }
  x *= D; y *= D; r *= D; // (in dots)
  pxBegin();
  const full = a1 - a0 >= Math.PI * 2 - 1e-6, TAU = Math.PI * 2, span = ((a1 - a0) % TAU + TAU) % TAU, half = wd / 2 + 0.05;
  for (let py = ip(y - r - wd - 1); py <= ip(y + r + wd + 1); ++py) for (let px = ip(x - r - wd - 1); px <= ip(x + r + wd + 1); ++px) {
    const dx = px + 0.5 - x, dy = py + 0.5 - y, d = Math.hypot(dx, dy);
    if (Math.abs(d - r) > half) continue;
    if (!full) { const a = ((Math.atan2(dy, dx) - a0) % TAU + TAU) % TAU; if (a > span) continue; }
    pxSet(px, py);
  }
  pxEnd(c);
};
// a knob, turned to T (0 to 1) round 270 degrees, R its cap's radius: a flat cap, a line on it, and outside it the ring
// of its travel, lit up to the value, or from its middle when it goes both ways (BI). The same drawing as the Studio's
// (ui/hw-controls.js)
G.knob = (x, y, r, t, o = {}) => {
  const a = (/** @type {number} */ u) => (-225 + 270 * u) * Math.PI / 180, wd = r < 16 ? 2 : r < 28 ? 3 : 4, rr = r + 3 + wd / 2, from = o.bi ? 0.5 : 0, lo = Math.min(from, t), hi = Math.max(from, t);
  G.ring(x, y, rr, o.track || 'g4', wd, a(0), a(1));
  if (hi - lo > 0.005) G.ring(x, y, rr, o.color || 'amber', wd, a(lo), a(hi));
  if (o.bi) G.fill(x - 1, y - rr - wd / 2 - 2, 2, wd + 3, 'white');
  G.disc(x, y, r + 1, 'black'); G.disc(x, y, r, o.cap || 'g13');
  const c = Math.cos(a(t)), s = Math.sin(a(t)); G.line(x + c * r * 0.25, y + s * r * 0.25, x + c * (r - 1), y + s * (r - 1), 'black', wd);
};
// a slider up and down, H long from Y, its middle at X: a slot lit up to its cap, a mark each quarter
G.slider = (x, y, h, t, o = {}) => {
  const top = y + 4, len = h - 8, at = Math.round(top + (1 - t) * len);
  for (let q = 0; q <= 4; ++q) for (const s of [-13, 8]) G.fill(x + s, Math.round(top + q * len / 4), 5, 1, 'g8');
  G.fill(x - 2, top, 4, len, o.track || 'g4'); G.fill(x - 2, at, 4, top + len - at, o.color || 'amber');
  G.fill(x - 11, at - 5, 22, 10, 'black'); G.fill(x - 10, at - 4, 20, 8, o.cap || 'g13'); G.fill(x - 10, at - 1, 20, 2, 'black');
};
G.clip = (x, y, w, h) => {
  g.save(); g.beginPath(); g.rect(snap(x), snap(y), snap(x + w) - snap(x), snap(y + h) - snap(y)); g.clip();
  if (G.texts) { const c = G.clips[G.clips.length - 1]; const x0 = Math.max(x, c ? c.x : -1e9), y0 = Math.max(y, c ? c.y : -1e9), x1 = Math.min(x + w, c ? c.x + c.w : 1e9), y1 = Math.min(y + h, c ? c.y + c.h : 1e9); G.clips.push({ x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) }); }
};
G.unclip = () => { g.restore(); if (G.texts) G.clips.pop(); };
// the text lint's record (K.textCheck): while G.texts is an array, every string drawn, its box and the clip it was in
G.texts = null;
G.clips = [];
G.alpha = a => { g.globalAlpha = a; };

// a checkerboard of two palette colours, one logical pixel a cell, built at device resolution
G.patCache = {};
G.dither = (x, y, w, h, a, b) => {
  const key = a + '/' + b + '/' + G.D;
  let p = G.patCache[key];
  if (p === undefined) {
    p = null;
    try {
      const k = Math.max(1, Math.round(G.S / G.D)), c = document.createElement('canvas'); c.width = c.height = 2 * k; // (a cell a dot)
      const x2 = c.getContext('2d');
      if (x2 && x2.fillRect) {
        x2.fillStyle = col(b) || 'rgba(0,0,0,0)'; if (b) x2.fillRect(0, 0, 2 * k, 2 * k);
        x2.fillStyle = col(a); x2.fillRect(0, 0, k, k); x2.fillRect(k, k, k, k);
        p = g.createPattern(c, 'repeat');
        if (p && p.setTransform && typeof DOMMatrix !== 'undefined') p.setTransform(new DOMMatrix([1 / G.S, 0, 0, 1 / G.S, 0, 0])); // (device pixels: the pattern does not scale)
      }
    } catch (e) { p = null; }
    G.patCache[key] = p;
  }
  if (!p) { G.fill(x, y, w, h, a); return; }
  const x0 = snap(x), y0 = snap(y);
  g.fillStyle = p; g.fillRect(x0, y0, snap(x + w) - x0, snap(y + h) - y0);
};

// ======================================================================= type
// Departure Mono (11 px grid), Silkscreen (8 px) and Pixelify Sans, all SIL OFL, in ui/fonts.
/** @type {Map<string, number>} */
const TW = new Map();
// Text is placed by its cap height so it sits in the vertical middle of whatever holds it.
// The sizes are logical pixels. At two dots a pixel (LO-RES, a phone's screen) the words are Departure Mono at 11
// (22 dots: a font pixel a logical pixel, as on the desk) and titles at 22 (44 dots); they were once half that, 11
// dots, too fine to read on a phone held at arm's length. The logo is Pixelify at 8 (16 dots, the size it is baked at).
const FONTS1 = {
  ui: { css: '11px "Departure Mono", monospace', size: 11, cap: 8 },
  big: { css: '22px "Departure Mono", monospace', size: 22, cap: 16 },
  small: { css: '8px "Silkscreen", monospace', size: 8, cap: 5 },
  label: { css: '8px "Silkscreen", monospace', size: 8, cap: 5 },
  title: { css: '16px "Silkscreen", monospace', size: 16, cap: 11 },
  head: { css: '11px "Departure Mono", monospace', size: 11, cap: 8 },
  logo: { css: '700 16px "Pixelify Sans", sans-serif', size: 16, cap: 11 },
};
const FONTS2 = {
  ui: { css: '11px "Departure Mono", monospace', size: 11, cap: 8 },
  big: { css: '22px "Departure Mono", monospace', size: 22, cap: 16 },
  small: { css: '11px "Departure Mono", monospace', size: 11, cap: 8 },
  label: { css: '11px "Departure Mono", monospace', size: 11, cap: 8 },
  title: { css: '22px "Departure Mono", monospace', size: 22, cap: 16 },
  head: { css: '11px "Departure Mono", monospace', size: 11, cap: 8 },
  logo: { css: '700 8px "Pixelify Sans", sans-serif', size: 8, cap: 5.5 },
};
// SMOOTH (G.look): a crisp condensed sans where present, falling back to the system's sans, its small sizes raised to
// what a real font needs to read, each placed by its own cap height (0.7 of its size). Widths are measured anew on the switch
const SANS = '"Barlow Condensed", "Inter Tight", -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", "Helvetica Neue", Arial, sans-serif';
/** @param {number} wt @param {number} size @returns {FontSpec} */
const sans = (wt, size) => ({ css: wt + ' ' + size + 'px ' + SANS, size, cap: Math.round(size * 1.41) / 2 });
// (the words at 400, so caps no wider than Departure Mono's where they can help it, and the heads as the words, as in
// PIXEL: a page measures a title in either; the labels at 600, to read small)
const SMOOTH1 = { ui: sans(400, 11), big: sans(500, 22), small: sans(600, 8), label: sans(600, 9), title: sans(700, 16), head: sans(400, 11), logo: sans(700, 15) };
const SMOOTH2 = { ui: sans(400, 11), big: sans(500, 22), small: sans(600, 10), label: sans(600, 10), title: sans(700, 22), head: sans(400, 11), logo: sans(700, 8) };
G.FONTS = FONTS1;
G.FONTS_BY_D = { 1: FONTS1, 2: FONTS2 };
G.SMOOTH_BY_D = { 1: SMOOTH1, 2: SMOOTH2 };
G.setFonts = () => { const f = (G.look === 'smooth' ? G.SMOOTH_BY_D : G.FONTS_BY_D)[G.D] || FONTS1; if (f !== G.FONTS) { G.FONTS = f; TW.clear(); } };
G.setFonts(); // (the look kept from the last time)
// (what was measured before a face arrived was the fallback's width)
try { if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => TW.clear()); } catch (e) { /* no font list: tests */ }
G.measure = null; // tests put an exact measurer here (from the font files): (s, a face's spec) its width
/** a string's width in a face @param {string} s @param {FontSpec} F */
const cssWidth = (s, F) => { if (G.measure) return G.measure(s, F); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.font = F.css; const w = g.measureText(s).width; g.restore(); return w; };
// SMOOTH's words take no more room than PIXEL's: a string the sans draws wider than the pixel face is drawn condensed
// to the pixel face's width (G.text), so a page lays out and cuts (K.elide) as it does in PIXEL, nothing cut there whole
// there. G.tw is the width drawn; G.twSans the sans's own
G.tw = (s, f = 'ui') => {
  s = String(s); const k = f + '\u0000' + G.D + '\u0000' + s;
  let w = TW.get(k);
  if (w === undefined) {
    w = cssWidth(s, G.FONTS[f]);
    const P = SM() ? (G.FONTS_BY_D[G.D] || FONTS1)[f] : null; if (P) { TW.set('\u0001' + k, w); w = Math.min(w, cssWidth(s, P)); }
    TW.set(k, w);
  }
  return w;
};
/** SMOOTH: the sans's own width, before it is condensed to PIXEL's @param {string} s @param {string} [f] */
G.twSans = (s, f = 'ui') => { const w = G.tw(s, f), k = '\u0001' + f + '\u0000' + G.D + '\u0000' + String(s); const n = TW.get(k); return n === undefined ? w : n; };
G.resetMeasure = () => TW.clear();
// draws s with its left edge at x and its cap-height box centred on cy
const MOD_TEXT = /** @type {Record<string, string>} */ ({
  g1: '#94a6c2', g2: '#94a6c2', g3: '#a6b7d2', g4: '#b0c0da', g5: '#94a6c2', g6: '#8ea3c2', g7: '#7e90ac',
  g11: '#cbd5e1', g12: '#dde6f3', g13: '#e8eef8',
});
G.text = (x, cy, s, c = 'ink', f = 'ui') => {
  const F = G.FONTS[f]; g.font = F.css;
  g.fillStyle = SM() && typeof c === 'string' && MOD_TEXT[c] ? MOD_TEXT[c] : col(c);
  g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  if (SM()) { const w = G.tw(s, f); if (G.twSans(s, f) > w + 0.01) g.fillText(String(s), snap(x), snap(cy + F.cap / 2), w); else g.fillText(String(s), snap(x), snap(cy + F.cap / 2)); } // (condensed to PIXEL's width)
  else g.fillText(String(s), snap(x), snap(cy + F.cap / 2));
  if (G.texts && String(s).trim()) G.texts.push({ x, y: cy - F.cap / 2, w: G.tw(s, f), h: F.cap, s: String(s), clip: G.clips[G.clips.length - 1] || null, at: K0(), layer: L0() });
};
const K0 = () => (window.S88K && window.S88K.hits ? window.S88K.hits.length : 0); // (how many controls were drawn before it)
const L0 = () => (window.S88K && window.S88K.layerNow ? window.S88K.layerNow() : 0); // (and the layer it was drawn on: the screen's, or an overlay's)
G.ctext = (x, cy, w, s, c, f) => G.text(x + (w - G.tw(s, f)) / 2, cy, s, c, f);
G.rtext = (x, cy, s, c, f) => G.text(x - G.tw(s, f), cy, s, c, f);
G.fit = (s, w, f = 'ui') => { s = String(s); if (G.tw(s, f) <= w) return s; while (s.length > 1 && G.tw(s + '…', f) > w) s = s.slice(0, -1); return s + '…'; };
G.wrap = (s, w, f = 'ui') => {
  const out = []; for (const para of String(s).split('\n')) {
    let line = ''; for (const word of para.split(' ')) { const t = line ? line + ' ' + word : word; if (G.tw(t, f) > w && line) { out.push(line); line = word; } else line = t; }
    out.push(line);
  }
  return out;
};

// ======================================================================= pixel maps: little bitmaps (icons) built once at device resolution
// cell(i, j) gives a colour name or null for each of the n x m cells; each cell is sc logical pixels.
G.pixCache = {};
G.pixmap = (key, n, m, sc, cell, x, y) => {
  const k = key + '@' + G.S;
  let c = G.pixCache[k];
  if (c === undefined) {
    c = null;
    try {
      const cv2 = document.createElement('canvas'); cv2.width = Math.round(n * sc * G.S); cv2.height = Math.round(m * sc * G.S);
      const x2 = cv2.getContext('2d');
      if (x2 && x2.fillRect) {
        for (let j = 0; j < m; ++j) for (let i = 0; i < n; ++i) { const cc = cell(i, j); if (!cc) continue; x2.fillStyle = col(cc); const x0 = Math.round(i * sc * G.S), y0 = Math.round(j * sc * G.S); x2.fillRect(x0, y0, Math.round((i + 1) * sc * G.S) - x0, Math.round((j + 1) * sc * G.S) - y0); }
        c = cv2;
      }
    } catch (e) { c = null; }
    G.pixCache[k] = c;
  }
  if (c) { G.image(c, x, y, n * sc, m * sc); return; }
  for (let j = 0; j < m; ++j) for (let i = 0; i < n; ++i) { const cc = cell(i, j); if (cc) G.fill(x + i * sc, y + j * sc, sc, sc, cc); }
};

// ======================================================================= drawn pictures: the SVG icons (iconsvg.js), under SMOOTH
// ops on a v x v grid, drawn in a box s wide at (x, y), antialiased at the display's resolution: [path data, fill,
// stroke, stroke width, opacity, even-odd], fill and stroke 0 none, 1 ink, 2 acc, 3+ pal[slot-3]. False where there is
// no Path2D (a test's canvas): the caller draws its bitmap instead.
/** @type {Map<string, Path2D>} */
const P2D = new Map();
/** @param {string | null | undefined} h */
const hexLuma = h => {
  if (!h || h[0] !== '#') return 0;
  const s = h.length === 4 ? h[1] + h[1] + h[2] + h[2] + h[3] + h[3] : h.slice(1, 7);
  return parseInt(s.slice(0, 2), 16) * 0.299 + parseInt(s.slice(2, 4), 16) * 0.587 + parseInt(s.slice(4, 6), 16) * 0.114;
};
G.vec = (ops, x, y, s, v, ink, acc, pal) => {
  if (typeof Path2D !== 'function' || !g || typeof g.save !== 'function') return false;
  const k = s / v, a0 = g.globalAlpha, ca = col(acc), cp = pal ? pal.map(c => col(c)) : null;
  let ci = col(ink);
  // White-filled SVG icons (like dice) draw interior pips/details in ink: keep them dark when acc is bright white in MODERN
  if (SM() && hexLuma(ca) > 210 && hexLuma(ci) > 190 && ops.some(op => op[1] === 2)) ci = '#0b0f18';
  const pick = (/** @type {number} */ slot) => slot === 1 ? ci : slot === 2 ? ca : (cp && cp[slot - 3]) || ca;
  g.save(); g.imageSmoothingEnabled = true; g.translate(snap(x), snap(y)); g.scale(k, k); g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [d, f, st, w, o, eo] of ops) {
    let p = P2D.get(d); if (!p) P2D.set(d, p = new Path2D(d));
    g.globalAlpha = a0 * o;
    if (f) { g.fillStyle = pick(f); g.fill(p, eo ? 'evenodd' : 'nonzero'); }
    if (st) { g.strokeStyle = pick(st); g.lineWidth = w; g.stroke(p); }
  }
  g.restore(); g.globalAlpha = a0; return true;
};
// SVG-to-Pixel rasterizer for PIXEL mode: renders vector SVG ops onto a 2x supersampled scratch canvas,
// snaps alpha hard (zero muddy AA fringe), quantizes RGB to the 12-bit hardware ramp, and caches the pixel bitmap.
G.vecPixel = (key, ops, x, y, s, v, ink, acc, pal) => {
  if (typeof Path2D !== 'function' || typeof document === 'undefined' || !document.createElement) return false;
  const n = Math.max(8, Math.round(s * (G.D || 1)));
  const ck = 'vp:' + key + '@' + n + '/' + ink + '/' + acc + '/' + (pal ? pal.join(',') : '');
  let c = G.pixCache[ck];
  if (c === undefined) {
    c = null;
    try {
      const ss = 2, sw = n * ss, src = document.createElement('canvas'); src.width = src.height = sw;
      const sx = src.getContext('2d', { willReadFrequently: true });
      if (sx && sx.getImageData) {
        const ci = col(ink), ca = col(acc), cp = pal ? pal.map(q => col(q)) : null;
        const pick = (/** @type {number} */ slot) => slot === 1 ? ci : slot === 2 ? ca : (cp && cp[slot - 3]) || ca;
        sx.save(); sx.scale(sw / v, sw / v); sx.lineCap = 'round'; sx.lineJoin = 'round';
        for (const [d, f, st, w, o, eo] of ops) {
          let p = P2D.get(d); if (!p) P2D.set(d, p = new Path2D(d));
          sx.globalAlpha = o;
          if (f) { sx.fillStyle = pick(f); sx.fill(p, eo ? 'evenodd' : 'nonzero'); }
          if (st) { sx.strokeStyle = pick(st); sx.lineWidth = Math.max(w, v / n * 1.1); sx.stroke(p); }
        }
        sx.restore();
        const img = sx.getImageData(0, 0, sw, sw).data;
        const dst = document.createElement('canvas'); dst.width = dst.height = n;
        const dx = dst.getContext('2d');
        if (dx && dx.createImageData) {
          const out = dx.createImageData(n, n), od = out.data;
          const q12 = (/** @type {number} */ u) => Math.round(u / 17) * 17;
          for (let j = 0; j < n; ++j) for (let i = 0; i < n; ++i) {
            let bestA = 0, br = 0, bg = 0, bb = 0, sumA = 0;
            for (let sy = 0; sy < ss; ++sy) for (let sx2 = 0; sx2 < ss; ++sx2) {
              const o2 = ((j * ss + sy) * sw + (i * ss + sx2)) * 4, a = img[o2 + 3];
              sumA += a;
              if (a > bestA) { bestA = a; br = img[o2]; bg = img[o2 + 1]; bb = img[o2 + 2]; }
            }
            if (bestA >= 112 || sumA >= 240) {
              const o4 = (j * n + i) * 4;
              od[o4] = q12(br); od[o4 + 1] = q12(bg); od[o4 + 2] = q12(bb); od[o4 + 3] = 255;
            }
          }
          dx.putImageData(out, 0, 0);
          c = dst;
        }
      }
    } catch (e) { c = null; }
    G.pixCache[ck] = c;
  }
  if (!c) return false;
  G.image(c, x, y, s, s);
  return true;
};
// selective antialiased signal trace inside dark wells (even under PIXEL where crisp waveforms beat stair-stepping)
G.trace = (pts, c, wd) => {
  if (pts.length < 2 || !c) return;
  if (!BL() && g && typeof g.stroke === 'function') { smStroke(c, W1(wd), h => smPath(pts, h, false)); return; }
  G.poly(pts, c, wd);
};
// vector music notation ops (from S88Abc.engrave): antialiased Path2D/ellipse/text on browser canvas, clean fallback on test canvas
G.scoreOps = (ox, oy, ops, pal) => {
  if (!Array.isArray(ops) || !ops.length) return;
  const col = (/** @type {string} */ c) => (pal && pal[c]) ? G.hex(pal[c]) : (c && c[0] === '#' ? c : G.hex(c || 'ink'));
  if (!BL() && typeof Path2D === 'function' && g && typeof g.save === 'function') {
    g.save();
    g.translate(ox, oy);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const op of ops) {
      if (op.t === 'line') {
        g.strokeStyle = col(op.stroke); g.lineWidth = op.width || 1;
        g.beginPath(); g.moveTo(op.x1, op.y1); g.lineTo(op.x2, op.y2); g.stroke();
      } else if (op.t === 'path') {
        let p = P2D.get(op.d); if (!p) P2D.set(op.d, p = new Path2D(op.d));
        if (op.fill && op.fill !== 'none') { g.fillStyle = col(op.fill); g.fill(p); }
        if (op.stroke && op.stroke !== 'none') { g.strokeStyle = col(op.stroke); g.lineWidth = op.width || 1.5; g.stroke(p); }
      } else if (op.t === 'ellipse') {
        g.save();
        g.translate(op.cx, op.cy);
        if (op.rotDeg) g.rotate(op.rotDeg * Math.PI / 180);
        g.beginPath(); g.ellipse(0, 0, op.rx, op.ry, 0, 0, Math.PI * 2);
        if (op.fill && op.fill !== 'none') { g.fillStyle = col(op.fill); g.fill(); }
        if (op.stroke && op.stroke !== 'none') { g.strokeStyle = col(op.stroke); g.lineWidth = op.width || 1.4; g.stroke(); }
        g.restore();
      } else if (op.t === 'text') {
        g.fillStyle = col(op.color);
        g.font = `${op.weight || '600'} ${Math.max(12, op.size || 12)}px Georgia, "Times New Roman", serif`;
        g.textAlign = op.anchor === 'start' ? 'left' : op.anchor === 'end' ? 'right' : 'center';
        g.textBaseline = 'alphabetic';
        g.fillText(op.text, op.x, op.y);
      }
    }
    g.restore();
    return;
  }
  // Headless / pixel fallback
  for (const op of ops) {
    if (op.t === 'line') G.poly([[ox + op.x1, oy + op.y1], [ox + op.x2, oy + op.y2]], 'ink', Math.max(1, Math.round(op.width || 1)));
    else if (op.t === 'ellipse') G.fill(Math.round(ox + op.cx - op.rx), Math.round(oy + op.cy - op.ry), Math.max(2, Math.round(op.rx * 2)), Math.max(2, Math.round(op.ry * 2)), 'ink');
  }
};

// ======================================================================= images (thumbnails, previews)
// a picture made elsewhere (the VSE-88's frames, ui/os/hires/vid.js): RGBA bytes into a canvas of its own, drawn by G.image.
// null where there is no canvas to make (a test without one)
G.rgbaCanvas = (w, h) => {
  if (typeof document === 'undefined' || !document.createElement) return null;
  const c = document.createElement('canvas'); if (!c || !c.getContext) return null;
  c.width = w; c.height = h; const cg = c.getContext('2d'); if (!cg || !cg.createImageData || !cg.putImageData) return null;
  const img = cg.createImageData(w, h); if (!img || !img.data) return null;
  return { canvas: c, put: bytes => { img.data.set(bytes); cg.putImageData(img, 0, 0); } };
};
/** A picture as a w x h canvas of its own, cut to fill it (the middle kept), with a title card along the bottom if one is
 * given; null where there is no canvas to make. @param {any} src @param {number} w @param {number} h
 * @param {{ smooth?: boolean, card?: { title: string, text: string } | null }} [o] @returns {HTMLCanvasElement | null} */
G.still = (src, w, h, o = {}) => {
  if (typeof document === 'undefined' || !document.createElement) return null;
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const ctx = out.getContext('2d'); if (!ctx) return null;
  const sw = src.width || w, sh = src.height || h, want = w / h, have = sw / sh;
  const cw = have > want ? Math.max(1, Math.round(sh * want)) : sw, ch = have < want ? Math.max(1, Math.round(sw / want)) : sh;
  ctx.imageSmoothingEnabled = !!o.smooth;
  ctx.drawImage(src, Math.round((sw - cw) / 2), Math.round((sh - ch) / 2), cw, ch, 0, 0, w, h);
  if (o.card) {
    const pad = Math.round(w * 0.045), bh = Math.round(h * 0.13), by = h - bh - pad, bw = w - pad * 2;
    ctx.globalAlpha = 0.8; ctx.fillStyle = G.C.black; ctx.fillRect(pad, by, bw, bh); ctx.globalAlpha = 1;
    ctx.strokeStyle = ctx.fillStyle = G.C.amber; ctx.lineWidth = Math.max(2, Math.round(w / 360)); ctx.strokeRect(pad, by, bw, bh);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = Math.max(12, Math.round(bh * 0.22)) + 'px monospace'; ctx.fillText(o.card.text, w / 2, by + bh * 0.72, bw - 24);
    ctx.fillStyle = G.C.white; ctx.font = 'bold ' + Math.max(18, Math.round(bh * 0.36)) + 'px monospace';
    ctx.fillText(o.card.title, w / 2, by + bh * 0.36, bw - 24);
  }
  return out;
};
/** The top of one canvas copied to another as wide, made to fit (a studio's strip that stays put while the rest scrolls):
 * its height in dots. @param {HTMLCanvasElement} from @param {HTMLCanvasElement} to @param {number} h */
G.copyTop = (from, to, h) => {
  if (to.width !== from.width || to.height !== h) { to.width = from.width; to.height = h; }
  const x2 = to.getContext('2d'); if (x2) x2.drawImage(from, 0, 0, from.width, h, 0, 0, from.width, h);
};
// a picture (an image, a bitmap, a video's frame now) as w x h RGBA bytes, cut to fill it (the middle kept): an import's
G.rgbaOf = (src, w, h) => {
  if (typeof document === 'undefined' || !document.createElement || !src) return null;
  const c = document.createElement('canvas'); if (!c || !c.getContext) return null;
  c.width = w; c.height = h; const cg = c.getContext('2d'); if (!cg || !cg.getImageData) return null;
  const sz = /** @type {{ videoWidth?: number, naturalWidth?: number, width?: number, videoHeight?: number, naturalHeight?: number, height?: number }} */ (src); // (whichever kind it is)
  const sw = sz.videoWidth || sz.naturalWidth || sz.width, sh = sz.videoHeight || sz.naturalHeight || sz.height; if (!sw || !sh) return null;
  const k = Math.max(w / sw, h / sh), dw = sw * k, dh = sh * k;
  cg.imageSmoothingEnabled = true; cg.drawImage(src, (w - dw) / 2, (h - dh) / 2, dw, dh);
  return cg.getImageData(0, 0, w, h).data;
};
// a picture smoothed as it is scaled (VID's SOFT and TV screens, BLOCKS' tiles)
G.imageSoft = (img, x, y, w, h) => { try { g.save(); g.imageSmoothingEnabled = true; g.drawImage(img, x, y, w, h); g.restore(); } catch (e) { g.restore(); } };
// a small copy of a picture, smoothed, as a canvas of its own (null where there is no document)
G.shrink = (src, w, h, into) => {
  if (typeof document === 'undefined' || !document.createElement || !src) return null;
  const c = into || document.createElement('canvas'); if (!c || !c.getContext) return null;
  c.width = w; c.height = h; const cg = c.getContext('2d'); if (!cg) return null;
  cg.imageSmoothingEnabled = true; try { cg.drawImage(src, 0, 0, w, h); } catch (e) { return null; }
  return c;
};
// a part of a picture (a frame of the clip library's grid), smoothed, into x, y, w, h
G.imagePart = (img, sx, sy, sw, sh, x, y, w, h) => { try { g.save(); g.imageSmoothingEnabled = true; g.drawImage(img, sx, sy, sw, sh, x, y, w, h); g.restore(); } catch (e) { g.restore(); } };
// a part of a picture, each pixel square (PAINT's canvas magnified: 43.18)
G.imageCrop = (img, sx, sy, sw, sh, x, y, w, h) => { try { g.imageSmoothingEnabled = false; g.drawImage(img, sx, sy, sw, sh, snap(x), snap(y), snap(x + w) - snap(x), snap(y + h) - snap(y)); } catch (e) { /* not ready */ } };
G.image = (img, x, y, w, h) => { try { g.imageSmoothingEnabled = false; g.drawImage(img, snap(x), snap(y), snap(x + w) - snap(x), snap(y + h) - snap(y)); } catch (e) { /* not ready */ } };
})();
