// STELLATE 88 page: CHIP (spec section 63). The old sound chips' ways on a sound: the five MACROS, a value a tick drawn
// as bars (ARP, PITCH, VOL, DUTY, NOISE; a loop point and a release point marked on them, the tick a note is on lit),
// the CHIP VOICES (each operator a PULSE, TRI, WAVE, NOISE or BUZZ channel), the period register's CLOCK and the MIX,
// WAVE RAM drawn in 32 steps of 4 bits, the BUZZER's shape and period. No tab: SOUND opens it (its parent).
(function () {
'use strict';
const M = window.S88, G = window.S88G, K = window.S88K, V = window.S88V, U = V.U, C = window.S88C;
const P = window.S88App.chipParts; // (os/app/chip.js)
const { MACS, MNAME, RANGE, MODES, VOICES, CLOCKS, RATES, BUZZ, MIXES, BLEPS, OPN, STARTS, patchOf, chipOf, macOf, wramOf, waveSel, liveTick, posAt, said, tickMs, centsOut, clamp } = P;
const MCOL = ['plus', 'link', 'opOSC', 'warn', 'opDRUM'];
V.add({ key: 'chip', name: 'CHIP', icon: 'driver', parent: 'sound', tip: 'Chip voices and tracker macros, a tick at a time', draw });

/** @type {{ mac: number, i: number, value: number } | null} */
let lastBar = null;
// ======================================================================= the pictures (LO-RES draws them too)
// a macro as bars, a tick each, in a well; its loop point an arrow back, its release point a bar, the tick a note is on
// amber. A drag across the bars draws them (one undo step a drag). o: { id, tick (-1 none), small }
/** @param {any} ch @param {number} k @param {number} x @param {number} y @param {number} w @param {number} h @param {{ id: string, tick: number, small?: boolean }} o */
function bars(ch, k, x, y, w, h, o) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  const m = macOf(C.ctx(), k), v = m.v, n = v.length, mode = m.mode | 0, [lo, hi] = RANGE(k, mode), col = MCOL[k];
  G.well(x, y, w, h, 'well');
  if (!n) { K.label(o.id + '.none', x + 6, y + h / 2, w - 12, 'NO TICKS YET', 'wellDim', 'small'); K.region(x, y, w, h, { id: o.id + '.r', tip: P.MTIP[k] }); return; }
  const cols = Math.max(16, n), bw = (w - 4) / cols, top = y + 4, bot = y + h - 4;
  const zero = lo < 0 ? 0 : lo, vy = (/** @type {number} */ q) => Math.round(bot - (clamp(q, lo, hi) - lo) / ((hi - lo) || 1) * (bot - top));
  const zy = vy(zero), cur = o.tick >= 0 ? posAt(m, o.tick) : -1;
  if (lo < 0) G.fill(x + 1, zy, w - 2, 1, 'wellLine2');
  for (let i = 0; i < n; ++i) {
    const bx = Math.round(x + 2 + i * bw), bww = Math.max(1, Math.round(bw) - 1), yy = vy(v[i]);
    if (i === cur) G.fill(bx, y + 1, bww, h - 2, 'well2');
    G.fill(bx, Math.min(yy, zy), bww, Math.max(1, Math.abs(zy - yy)), i === cur ? 'amber' : col);
  }
  // the loop point: an arrow back from the end; the release point: a white bar after its tick
  if (m.loop >= 0 && m.loop < n) { const a = Math.round(x + 2 + m.loop * bw), b = Math.round(x + 2 + n * bw) - 1; G.line(a, y + 2, b, y + 2, 'wellText'); G.fill(a, y + 1, 1, 4, 'wellText'); G.fill(b, y + 1, 1, 4, 'wellText'); }
  if (m.rel >= 0 && m.rel < n) { const b = Math.round(x + 2 + (m.rel + 1) * bw) - 1; G.fill(b, y + 3, 2, h - 6, 'white'); }
  if (!o.small) K.label(o.id + '.rg', x + w - 40, top + 4, 36, said(k, mode, hi), 'wellText', 'small', 'right');
  const at = (/** @type {number} */ mx, /** @type {number} */ my) => ({ mac: k, i: clamp(Math.floor((mx - x - 2) / bw), 0, n - 1), value: lo + (bot - my) / ((bot - top) || 1) * (hi - lo) });
  // (a fast drag skips bars: the ones between the last point and this are drawn on the line between them)
  const set = (/** @type {number} */ mx, /** @type {number} */ my, /** @type {boolean} */ first) => {
    const a = at(mx, my), b = first || !lastBar || lastBar.mac !== k ? a : lastBar, merge = { merge: 'chipbar:' + (K.drag ? K.drag.t0 : 0) };
    const d = a.i - b.i, s = d < 0 ? -1 : 1;
    for (let i = b.i; ; i += s) { if (i !== b.i || first || !lastBar) C.exec('chip.bar', { mac: k, i, value: d ? b.value + (a.value - b.value) * (i - b.i) / d : a.value }, merge); if (i === a.i) break; }
    lastBar = a;
  };
  K.region(x, y, w, h, { id: o.id + '.r', cmd: 'chip.bar', cursor: 'pencil', tip: C.tipOf('chip.bar', { mac: k, i: 0 }), down: (/** @type {number} */ mx, /** @type {number} */ my) => set(mx, my, true), move: (/** @type {number} */ mx, /** @type {number} */ my) => set(mx, my, false) });
}
// wave RAM: 32 bars of 0..15, the wave picked; a drag draws it
/** @param {any} ch @param {number} x @param {number} y @param {number} w @param {number} h @param {string} id */
function waveBars(ch, x, y, w, h, id) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  const c0 = C.ctx(), wv = wramOf(c0)[waveSel(c0)] || [], bw = (w - 4) / 32, top = y + 3, bot = y + h - 3;
  G.well(x, y, w, h, 'well');
  G.fill(x + 1, Math.round((top + bot) / 2), w - 2, 1, 'wellLine2');
  for (let i = 0; i < 32; ++i) { const q = clamp((wv[i] == null ? 8 : wv[i]) | 0, 0, 15), yy = Math.round(bot - q / 15 * (bot - top)); G.fill(Math.round(x + 2 + i * bw), yy, Math.max(1, Math.round(bw) - 1), Math.max(1, bot - yy), 'opTABLE'); }
  const set = (/** @type {number} */ mx, /** @type {number} */ my) => C.exec('chip.wram', { i: clamp(Math.floor((mx - x - 2) / bw), 0, 31), value: Math.round((bot - my) / ((bot - top) || 1) * 15) }, { merge: 'chipwave:' + (K.drag ? K.drag.t0 : 0) });
  K.region(x, y, w, h, { id, cmd: 'chip.wram', cursor: 'pencil', tip: C.tipOf('chip.wram', { i: 0 }), down: set, move: set });
}
// the buzzer's shape over two of its periods, stepped on the log table
/** @param {any} ch @param {number} x @param {number} y @param {number} w @param {number} h */
function buzzArt(ch, x, y, w, h) {
  G.well(x, y, w, h, 'well');
  /** @type {number[][]} */ const pts = [];
  for (let i = 0; i <= 64; ++i) { const e = i / 32 * 1.999, q = M.chip.VOL[M.chip.buzzStep(ch.buzz | 0, e)]; pts.push([Math.round(x + 3 + i / 64 * (w - 6)), Math.round(y + h - 4 - q * (h - 8))]); }
  G.poly(pts, 'amber', 1);
}
V.chip = { bars, waveBars, buzzArt };

// ======================================================================= the page
/** @param {Rect} r */
function draw(r) {
  const c0 = C.ctx(), pt = /** @type {Patch} */ (patchOf(c0)), ch = chipOf(c0);
  const c = V.header(r, 'CHIP', 'driver', G.tc(U.track, 'd'));
  const hx = r.x + 140, hy = r.y + 4;
  K.elide('chip.name', hx, hy + 9, 140, (c0.drum ? 'PAD ' + (U.pad + 1) + ' · ' : '') + (pt.name || 'INIT'), 'white', 'ui');
  K.menuButton('chip.starts', hx + 146, hy, 92, 18, { cmd: 'menu.chipStart', menuW: 200, items: () => STARTS.map((/** @type {any} */ p) => ({ cmd: 'chip.start', args: { name: p.name } })) });
  K.button('chip.hear', hx + 244, hy, 108, 18, { cmd: 'sound.audition', hold: on => C.exec('sound.audition', { on }), on: !!U.drv.held, col: 'amber', ink: 'ink' });
  if (ch) K.button('chip.remove', hx + 358, hy, 90, 18, { cmd: 'chip.remove' });
  K.button('chip.back', r.x + r.w - 96, hy, 90, 18, { cmd: 'go.sound', label: 'SOUND', icon: 'pSound' });
  if (!ch) return empty(c);
  const BH = 132, by = c.y + c.h - BH, cols = K.cols(c.x + 6, c.w - 12, ['1fr', 300], 8);
  macros(c0, ch, cols[0][0], c.y, cols[0][1], by - c.y - 8);
  voices(c0, pt, ch, cols[1][0], c.y, cols[1][1], by - c.y - 8);
  wave(c0, ch, cols[0][0], by, cols[0][1], BH);
  buzzer(ch, cols[1][0], by, cols[1][1], BH);
}
/** @param {Rect} c */
function empty(c) {
  const w = 460, x = c.x + (c.w - w) / 2, y = c.y + 60;
  const p = K.panel(x, y, w, 150, 'NO CHIP YET', { col: 'g3', icon: 'driver' });
  ['Macros step a sound a tick at a time: arps, duty sweeps, noise drums.', 'Chip voices play the old chips: four duties, a stepped triangle,',
    'wave RAM, the short noise and the buzzer, tuned by a period register.'].forEach((s, i) => K.elide('chip.none' + i, p.x, p.y + 10 + i * 16, p.w, s, 'ink'));
  K.button('chip.add', p.x, p.y + 70, 200, 24, { cmd: 'chip.add' });
  K.menuButton('chip.starts2', p.x + 210, p.y + 70, 200, 24, { cmd: 'menu.chipStart', menuW: 200, items: () => STARTS.map((/** @type {any} */ q) => ({ cmd: 'chip.start', args: { name: q.name } })) });
  K.label('chip.none.s', p.x, p.y + 110, p.w, 'Without a chip the sound plays as before.', 'g4', 'small');
}
// the five macros: a tab each, the one in focus as bars, its length, loop, release and mode under them
/** @param {CommandCtx} c0 @param {any} ch @param {number} x @param {number} y @param {number} w @param {number} h */
function macros(c0, ch, x, y, w, h) {
  const k = clamp(U.chip.mac | 0, 0, 4), m = macOf(c0, k), tick = liveTick(c0);
  const p = K.panel(x, y, w, h, 'MACROS · A TICK IS ' + tickMs(ch) + ' MS', { col: 'g3', icon: 'stairs' });
  const tb = K.cols(p.x, p.w, ['1fr', '1fr', '1fr', '1fr', '1fr'], 3);
  MACS.forEach((/** @type {string} */ _, /** @type {number} */ q) => K.button('chip.m' + q, tb[q][0], p.y, tb[q][1], 18, { cmd: 'chip.mac', args: { mac: q }, label: MNAME[q] + ' ' + macOf(c0, q).v.length, font: 'small', col: 'select' }));
  const bh = p.h - 22 - 46;
  bars(ch, k, p.x, p.y + 22, p.w, bh, { id: 'chip.bars', tick });
  const ry = p.y + 26 + bh, g = K.cols(p.x, p.w, [30, 30, '1fr', '1fr', '1fr', 60], 4);
  K.button('chip.less', g[0][0], ry, g[0][1], 18, { cmd: 'chip.tick', args: { mac: k, d: -1 }, label: '', iconSize: 12 });
  K.button('chip.more', g[1][0], ry, g[1][1], 18, { cmd: 'chip.tick', args: { mac: k, d: 1 }, label: '', iconSize: 12 });
  if (m.v.length) {
    K.field('chip.loop', g[2][0], ry, g[2][1], 18, Object.assign(C.bind('chip.point', { mac: k, key: 'loop' }), { label: 'LOOP', lw: 34 }));
    K.field('chip.rel', g[3][0], ry, g[3][1], 18, Object.assign(C.bind('chip.point', { mac: k, key: 'rel' }), { label: 'REL', lw: 30 }));
    K.button('chip.clear', g[5][0], ry, g[5][1], 18, { cmd: 'chip.clear', args: { mac: k }, font: 'small' });
  }
  if (k < 2) K.pick('chip.mode', g[4][0], ry, g[4][1], 18, /** @type {PickOpts} */ (Object.assign(C.bind('chip.mode', { mac: k }), { label: 'MODE', lw: 36, opts: MODES[k] })));
  const tip = m.v.length ? MNAME[k] + ': ' + m.v.slice(0, 16).map((/** @type {number} */ q) => said(k, m.mode | 0, q)).join(' ') + (m.v.length > 16 ? ' ...' : '') : P.MTIP[k];
  K.elide('chip.vals', p.x, ry + 30, p.w, tip, 'g4', 'small');
}
// each operator's chip voice; the clock, mix and tick rate; how far the clock puts A4 and C8 out
/** @param {CommandCtx} c0 @param {Patch} pt @param {any} ch @param {number} x @param {number} y @param {number} w @param {number} h */
function voices(c0, pt, ch, x, y, w, h) {
  const p = K.panel(x, y, w, h, 'VOICES', { col: 'g3', icon: 'pSound' });
  for (let k = 0; k < 4; ++k) {
    const yy = p.y + k * 22, op = /** @type {Partial<Operator>} */ ((pt.ops || [])[k] || {});
    K.label('chip.op' + k, p.x, yy + 9, 20, OPN[k], (op.type || 'OFF') === 'OFF' ? 'g6' : 'ink', 'ui');
    K.pick('chip.v' + k, p.x + 22, yy, p.w - 22, 18, /** @type {PickOpts} */ (Object.assign(C.bind('chip.voice', { k }), { opts: VOICES })));
  }
  const g = K.grid(p.x, p.y + 92, p.w, 22 * 4, 2, 4, 6);
  K.pick('chip.clock', g(0, 0).x, g(0, 0).y, p.w, 18, /** @type {PickOpts} */ (Object.assign(C.bind('chip.value', { key: 'clock' }), { label: 'CLOCK', lw: 44, opts: CLOCKS })));
  K.pick('chip.mix', g(0, 1).x, g(0, 1).y, g(0, 1).w, 18, /** @type {PickOpts} */ (Object.assign(C.bind('chip.value', { key: 'mix' }), { label: 'MIX', lw: 28, opts: MIXES })));
  K.pick('chip.rate', g(1, 1).x, g(1, 1).y, g(1, 1).w, 18, /** @type {PickOpts} */ (Object.assign(C.bind('chip.value', { key: 'rate' }), { label: 'RATE', lw: 34, opts: RATES })));
  K.field('chip.sync', g(0, 2).x, g(0, 2).y, g(0, 2).w, 18, Object.assign(C.bind('chip.value', { key: 'sync' }), { label: 'A 16TH', lw: 52, dim: (ch.rate | 0) !== 4 }));
  const clk = ch.clock | 0, out = clk ? 'A4 ' + fmtC(centsOut(440, clk, 1)) + ' · C8 ' + fmtC(centsOut(4186.01, clk, 1)) : 'IN TUNE';
  K.label('chip.tune', g(1, 2).x, g(1, 2).y + 9, g(1, 2).w, out, 'g4', 'small');
  K.pick('chip.blep', g(0, 3).x, g(0, 3).y, g(0, 3).w, 18, /** @type {PickOpts} */ (Object.assign(C.bind('chip.value', { key: 'blep' }), { label: 'BLEP', lw: 34, opts: BLEPS })));
  K.button('chip.bus', g(1, 3).x, g(1, 3).y, g(1, 3).w, 18, { cmd: 'chip.bus' });
}
const fmtC = (/** @type {number} */ q) => (q > 0 ? '+' : '') + q + 'C';
// wave RAM: the waves (a tab each, + for another), the one picked drawn as 32 bars
/** @param {CommandCtx} c0 @param {any} ch @param {number} x @param {number} y @param {number} w @param {number} h */
function wave(c0, ch, x, y, w, h) {
  const n = wramOf(c0).length, p = K.panel(x, y, w, h, 'WAVE RAM · 32 X 4 BITS', { col: 'g3', icon: 'stairs' });
  for (let q = 0; q <= Math.min(7, n); ++q) K.button('chip.w' + q, p.x + q * 30, p.y, 28, 16, { cmd: 'chip.wave', args: { w: q }, font: 'small', col: 'select' });
  waveBars(ch, p.x, p.y + 20, p.w, p.h - 20, 'chip.wram');
}
// the buzzer: its shape (drawn), its period's ratio, the square that gates it
/** @param {any} ch @param {number} x @param {number} y @param {number} w @param {number} h */
function buzzer(ch, x, y, w, h) {
  const p = K.panel(x, y, w, h, 'BUZZER', { col: 'g3', icon: 'smooth' });
  buzzArt(ch, p.x, p.y, 90, p.h - 4);
  const bx = p.x + 96, bw = p.w - 96;
  K.pick('chip.buzz', bx, p.y, bw, 18, /** @type {PickOpts} */ (Object.assign(C.bind('chip.value', { key: 'buzz' }), { label: 'SHAPE', lw: 40, opts: BUZZ })));
  K.field('chip.ratio', bx, p.y + 22, bw, 18, Object.assign(C.bind('chip.ratio', {}), { label: 'RATIO', lw: 40 }));
  K.field('chip.sq', bx, p.y + 44, bw, 18, Object.assign(C.bind('chip.value', { key: 'sq' }), { label: 'SQUARE', lw: 52, fmt: K.pct }));
  K.field('chip.semi', bx, p.y + 66, bw, 18, Object.assign(C.bind('chip.value', { key: 'semi' }), { label: 'SEMI', lw: 40 }));
}
})();
