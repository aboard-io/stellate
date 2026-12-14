// STELLATE 88 page: CHIP (spec section 63). The old sound chips' ways on a sound: the MACROS, a value a tick drawn as
// bars (ARP, PITCH, VOL, DUTY, NOISE; a loop point and a release point marked on them, the tick a note is on lit) and
// the cube registers as one path through the cube (CUBE: the cube is the face, its three registers' bars under MORE),
// the CHIP VOICES (each operator a PULSE, TRI, WAVE, NOISE or BUZZ channel), the period register's CLOCK and the MIX,
// WAVE RAM drawn in 32 steps of 4 bits, the BUZZER's shape and period. No tab: SOUND opens it (its parent).
(function () {
'use strict';
const M = window.S88, G = window.S88G, K = window.S88K, V = window.S88V, U = V.U, C = window.S88C;
const P = window.S88App.chipParts; // (os/app/chip.js)
const { MACS, MNAME, RANGE, MODES, VOICES, CLOCKS, RATES, BUZZ, MIXES, BLEPS, OPN, STARTS, patchOf, chipOf, macOf, wramOf, waveSel, liveTick, posAt, said, tickMs, centsOut, clamp } = P;
const MCOL = ['plus', 'link', 'opOSC', 'warn', 'opDRUM', 'opTABLE', 'opTABLE', 'opTABLE'];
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
V.chip = { bars, waveBars, buzzArt, tickDesc }; // (tickDesc: LO-RES CHIP's cube is this one)

// ======================================================================= the page
/** @param {Rect} r */
function draw(r) {
  const c0 = C.ctx(), pt = /** @type {Patch} */ (patchOf(c0)), ch = chipOf(c0);
  const c = V.header(r, 'CHIP', 'driver', { col: G.tc(U.track, 'd'), back: 'sound', actions: [
    { id: 'chip.hear', cmd: 'sound.audition', hold: (/** @type {boolean} */ on) => C.exec('sound.audition', { on }), on: !!U.drv.held, col: 'amber', ink: 'ink', w: 108 },
    { id: 'chip.starts', cmd: 'menu.chipStart', w: 92, menuW: 200, menu: () => STARTS.map((/** @type {any} */ p) => ({ cmd: 'chip.start', args: { name: p.name } })) },
    ch && { id: 'chip.remove', cmd: 'chip.remove', w: 90 }] });
  K.elide('chip.name', c.hx, r.y + 13, c.hw, (c0.drum ? 'PAD ' + (U.pad + 1) + ' · ' : '') + (pt.name || 'INIT'), 'white', 'ui');
  // no chip yet: nothing but the button that adds one (STARTS, in the header, adds one ready made)
  if (!ch) { K.button('chip.add', c.x + 6, c.y, 200, 24, { cmd: 'chip.add', primary: true }); return; }
  // (docs/HIG.md 8) WAVE RAM and the BUZZER are there when a voice plays them: a WAVE channel, a BUZZ channel
  const vs = /** @type {number[]} */ (ch.voice || []), hasWave = vs.includes(VOICES.indexOf('WAVE')), hasBuzz = vs.includes(VOICES.indexOf('BUZZ'));
  const BH = hasWave || hasBuzz ? 132 : 0, by = c.y + c.h - BH, cols = K.cols(c.x + 6, c.w - 12, ['1fr', 300], 8), th = BH ? by - c.y - 8 : c.h - 6;
  macros(c0, ch, cols[0][0], c.y, cols[0][1], th);
  voices(c0, pt, ch, cols[1][0], c.y, cols[1][1], th);
  if (hasWave) wave(c0, ch, cols[0][0], by, hasBuzz ? cols[0][1] : c.w - 12, BH);
  if (hasBuzz) buzzer(ch, hasWave ? cols[1][0] : cols[0][0], by, hasWave ? cols[1][1] : c.w - 12, BH);
}
// the macros: a tab each, the one in focus as bars, its length, loop, release and mode under them. The cube registers
// (CUBE, CUBE Y, CUBE Z) are one tab: their ticks one path through the cube, which is the face; their bars under MORE
/** @param {CommandCtx} c0 @param {any} ch @param {number} x @param {number} y @param {number} w @param {number} h */
function macros(c0, ch, x, y, w, h) {
  const k = Math.min(5, clamp(U.chip.mac | 0, 0, MACS.length - 1)), m = macOf(c0, k), tick = liveTick(c0), cube = k === 5, n = cube ? P.cubeLen(c0) : m.v.length, more = cube && K.isMore('chip.cube');
  const p = K.panel(x, y, w, h, 'MACROS · A TICK IS ' + tickMs(ch) + ' MS', { own: G.TRACK[U.track % 8], icon: 'stairs', right: cube ? 64 : 0 });
  if (cube) K.more('chip.cube', x + w - 58, y + 2, 54, { tip: 'CUBE, CUBE Y and CUBE Z as bars, a tick each' });
  const tb = K.cols(p.x, p.w, MACS.slice(0, 6).map(() => '1fr'), 3);
  MACS.slice(0, 6).forEach((/** @type {string} */ _, /** @type {number} */ q) => K.button('chip.m' + q, tb[q][0], p.y, tb[q][1], 18, { cmd: 'chip.mac', args: { mac: q }, label: MNAME[q] + ' ' + (q === 5 ? P.cubeLen(c0) : macOf(c0, q).v.length), font: 'small', on: q === k }));
  if (!n) { K.button('chip.more', p.x, p.y + 24, 200, 24, { cmd: 'chip.tick', args: { mac: k, d: 1 }, label: 'ADD A TICK', primary: true, tip: P.MTIP[k] }); return; } // (nothing to draw yet: the button that adds the first)
  const bh = p.h - 22 - 46 + (cube ? 20 : 0);
  if (cube) { // the cube the face; under MORE its three registers as bars beside it
    const bw = more ? Math.min(260, Math.round(p.w * 0.4)) : 0, cw = p.w - (bw ? bw + 8 : 0);
    tickCube(c0, ch, tick, p.x, p.y + 22, cw, bh);
    if (bw) { const rh = Math.floor((bh - 8) / 3); [5, 6, 7].forEach((q, j) => { const by = p.y + 22 + j * (rh + 4);
      bars(ch, q, p.x + p.w - bw, by, bw, rh, { id: 'chip.bars' + q, tick, small: true }); K.label('chip.bn' + q, p.x + p.w - bw + 4, by + rh - 7, 60, MNAME[q], 'wellText', 'small'); }); }
  } else bars(ch, k, p.x, p.y + 22, p.w, bh, { id: 'chip.bars', tick });
  const ry = p.y + 26 + bh, g = K.cols(p.x, p.w, [30, 30, '1fr', '1fr', '1fr', 60], 4);
  K.button('chip.less', g[0][0], ry, g[0][1], 18, { cmd: 'chip.tick', args: { mac: k, d: -1 }, label: '', iconSize: 12 });
  K.button('chip.more', g[1][0], ry, g[1][1], 18, { cmd: 'chip.tick', args: { mac: k, d: 1 }, label: '', iconSize: 12 });
  K.field('chip.loop', g[2][0], ry, g[2][1], 18, Object.assign(C.bind('chip.point', { mac: k, key: 'loop' }), { label: 'LOOP', lw: 34 }));
  K.field('chip.rel', g[3][0], ry, g[3][1], 18, Object.assign(C.bind('chip.point', { mac: k, key: 'rel' }), { label: 'REL', lw: 30 }));
  K.button('chip.clear', g[5][0], ry, g[5][1], 18, { cmd: 'chip.clear', args: { mac: k }, font: 'small' });
  if (k < 2) K.pick('chip.mode', g[4][0], ry, g[4][1], 18, /** @type {PickOpts} */ (Object.assign(C.bind('chip.mode', { mac: k }), { label: 'MODE', lw: 36, opts: MODES[k] })));
  if (cube) return; // (the cube says its places)
  const tip = MNAME[k] + ': ' + m.v.slice(0, 16).map((/** @type {number} */ q) => said(k, m.mode | 0, q)).join(' ') + (m.v.length > 16 ? ' ...' : '');
  K.elide('chip.vals', p.x, ry + 30, p.w, tip, 'g4', 'small');
}
// each operator's chip voice; the clock, mix and tick rate; how far the clock puts A4 and C8 out
/** @param {CommandCtx} c0 @param {Patch} pt @param {any} ch @param {number} x @param {number} y @param {number} w @param {number} h */
function voices(c0, pt, ch, x, y, w, h) {
  const more = K.isMore('chip.clock'), p = K.panel(x, y, w, h, 'VOICES', { own: G.TRACK[U.track % 8], icon: 'pSound', right: 64 });
  K.more('chip.clock', x + w - 58, y + 2, 54, { tip: 'The chip\'s clock, its tick rate, BLEP and the console bus' });
  for (let k = 0; k < 4; ++k) {
    const yy = p.y + k * 22, op = /** @type {Partial<Operator>} */ ((pt.ops || [])[k] || {});
    K.label('chip.op' + k, p.x, yy + 9, 20, OPN[k], (op.type || 'OFF') === 'OFF' ? 'g6' : 'ink', 'ui');
    K.pick('chip.v' + k, p.x + 22, yy, p.w - 22, 18, /** @type {PickOpts} */ (Object.assign(C.bind('chip.voice', { k }), { opts: VOICES })));
  }
  /** @param {string} id @param {string} key @param {string} label @param {string[]} opts @param {number} yy */
  const pick = (id, key, label, opts, yy) => K.pick(id, p.x, yy, p.w, 18, /** @type {PickOpts} */ (Object.assign(C.bind('chip.value', { key }), { label, lw: 44, opts })));
  let yy = p.y + 92;
  pick('chip.mix', 'mix', 'MIX', MIXES, yy); yy += 22;
  if (!more) return;
  // what is set once a song: the period register's clock (and how far it puts the notes out), the tick, BLEP, the bus
  const clk = ch.clock | 0, c2 = clk ? K.cols(p.x, p.w, ['1fr', 110], 6) : [[p.x, p.w]];
  K.pick('chip.clock', c2[0][0], yy, c2[0][1], 18, /** @type {PickOpts} */ (Object.assign(C.bind('chip.value', { key: 'clock' }), { label: 'CLOCK', lw: 44, opts: CLOCKS })));
  if (clk) K.elide('chip.tune', c2[1][0], yy + 9, c2[1][1], 'A4 ' + fmtC(centsOut(440, clk, 1)) + ' · C8 ' + fmtC(centsOut(4186.01, clk, 1)), 'g4', 'small');
  yy += 22;
  pick('chip.rate', 'rate', 'RATE', RATES, yy); yy += 22;
  if ((ch.rate | 0) === 4) { K.field('chip.sync', p.x, yy, p.w, 18, Object.assign(C.bind('chip.value', { key: 'sync' }), { label: 'A 16TH', lw: 52 })); yy += 22; } // (ticks counted in a sixteenth: only when the rate follows the tempo)
  const g = K.cols(p.x, p.w, ['1fr', '1fr'], 6);
  K.pick('chip.blep', g[0][0], yy, g[0][1], 18, /** @type {PickOpts} */ (Object.assign(C.bind('chip.value', { key: 'blep' }), { label: 'BLEP', lw: 34, opts: BLEPS })));
  K.button('chip.bus', g[1][0], yy, g[1][1], 18, { cmd: 'chip.bus' });
  yy += 22;
  K.pick('chip.step', p.x, yy, p.w, 18, /** @type {PickOpts} */ (Object.assign(C.bind('chip.value', { key: 'step' }), { label: 'CUBE', lw: 52, opts: ['MIXED', 'STEPPED'] }))); // (docs/CUBE.md: a cube read on a frame)
}
/** the newest tick's place as the cube's point: three bound values, each set through chip.place (the other two kept)
 * @param {CommandCtx} c @param {number} n */
const lastTick = (c, n) => [0, 1, 2].map(a => { const i = n - 1, get = () => { const v = macOf(C.ctx(), [5, 6, 7][a]).v; return v.length ? clamp(+v[Math.min(i, v.length - 1)] | 0, 0, 127) : 0; };
  return { cmd: 'chip.place', args: { i }, min: 0, max: 127, step: 1, get, label: MNAME[[5, 6, 7][a]],
    put: (/** @type {number} */ v, /** @type {string | undefined} */ mg) => { const at = [0, 1, 2].map(b => { const w = macOf(C.ctx(), [5, 6, 7][b]).v; return b === a ? v : w.length ? +w[Math.min(i, w.length - 1)] | 0 : 0; });
      C.exec('chip.place', { i, x: at[0], y: at[1], z: at[2] }, mg ? { merge: mg } : {}); } }; });

// the cube registers' ticks as places (docs/CUBE.md, the chip and the cube; docs/HIG.md 13): tick i is the place [CUBE,
// CUBE Y, CUBE Z] at i (a register shorter than the others holds its last value), one path through the cube of the
// operator the chip reads it with, a tick a place. It is edited as a path: a click in the cube adds a tick after the one
// chosen, a place drags, Delete drops it, the LOOP and REL flags drag onto places (chip.place, chip.unplace, chip.point:
// the three registers at once). The newest tick is the point (a drag moves it, REC records a gesture of it as the ticks,
// WANDER walks them: chip.record, chip.wander). The tick a note is on is the live point. STEPPED: each tick a frame alone
/** @param {CommandCtx} c0 @param {any} ch @param {number} tick @returns {CubeDesc} */
function tickDesc(c0, ch, tick) {
  const pt = /** @type {Patch} */ (patchOf(c0)), op = (pt.ops || []).find(o => o.type === 'TABLE'), name = op ? op.table || 'SAW' : 'BASICS', d = V.cubeOfSet.dims(name);
  const ms = [5, 6, 7].map(q => macOf(c0, q)), n = Math.max(1, P.cubeLen(c0)), at = (/** @type {any} */ m, /** @type {number} */ i) => m.v.length ? clamp(m.v[Math.min(i, m.v.length - 1)] | 0, 0, 127) : 0;
  const pl = Array.from({ length: n }, (_, i) => ({ x: at(ms[0], i), y: at(ms[1], i), z: at(ms[2], i), time: i ? +tickMs(ch) : 0 }));
  const cur = tick >= 0 ? posAt(ms[0], tick) : -1, lp = cur >= 0 ? pl[Math.min(cur, pl.length - 1)] : null;
  const r = (/** @type {number} */ v) => Math.round(clamp(v, 0, 127)), mg = (/** @type {string | undefined} */ m) => m ? { merge: m } : {};
  /** @type {CubePathEdit} */
  const pe = { cmds: ['chip.place', 'chip.place', 'chip.unplace', 'chip.point'],
    add: (i, p, m) => C.exec('chip.place', { i, x: r(p[0]), y: r(p[1]), z: r(p[2]), add: true }, mg(m)),
    move: (i, p, m) => C.exec('chip.place', { i, x: r(p[0]), y: r(p[1]), z: r(p[2]) }, mg(m)),
    del: i => C.exec('chip.unplace', { i }),
    point: (key, i, m) => C.exec('chip.point', { mac: 5, key, value: i }, mg(m)) };
  return { dims: d, axes: ['CUBE', 'CUBE Y', 'CUBE Z'], col: G.TRACK[U.track % 8], title: name + ((ch.step | 0) ? ' · STEPPED' : ''), read: V.cubeOfSet.read(name, d, op),
    point: P.cubeLen(c0) ? lastTick(c0, P.cubeLen(c0)) : null, record: { cmd: 'chip.record' }, wander: { cmd: 'chip.wander' },
    live: lp ? [lp.x, lp.y, lp.z] : null, paths: [{ places: pl, loop: ms[0].loop, rel: ms[0].rel }], edit: 0, pathEdit: pe, view: 'wire', views: ['wire', 'frames', 'slices', 'ribbon'] };
}
/** @param {CommandCtx} c0 @param {any} ch @param {number} tick @param {number} x @param {number} y @param {number} w @param {number} h */
const tickCube = (c0, ch, tick, x, y, w, h) => K.cube('chip.cube', x, y, w, h, tickDesc(c0, ch, tick));
const fmtC = (/** @type {number} */ q) => (q > 0 ? '+' : '') + q + 'C';
// wave RAM: the waves (a tab each, + for another), the one picked drawn as 32 bars
/** @param {CommandCtx} c0 @param {any} ch @param {number} x @param {number} y @param {number} w @param {number} h */
function wave(c0, ch, x, y, w, h) {
  const n = wramOf(c0).length, p = K.panel(x, y, w, h, 'WAVE RAM · 32 X 4 BITS', { own: G.TRACK[U.track % 8], icon: 'stairs' });
  for (let q = 0; q <= Math.min(7, n); ++q) K.button('chip.w' + q, p.x + q * 30, p.y, 28, 14, { cmd: 'chip.wave', args: { w: q }, font: 'small' });
  waveBars(ch, p.x, p.y + 20, p.w, p.h - 20, 'chip.wram');
}
// the buzzer: its shape (drawn), its period's ratio, the square that gates it
/** @param {any} ch @param {number} x @param {number} y @param {number} w @param {number} h */
function buzzer(ch, x, y, w, h) {
  const p = K.panel(x, y, w, h, 'BUZZER', { own: G.TRACK[U.track % 8], icon: 'smooth' });
  buzzArt(ch, p.x, p.y, 90, p.h - 4);
  const bx = p.x + 96, bw = p.w - 96;
  K.pick('chip.buzz', bx, p.y, bw, 18, /** @type {PickOpts} */ (Object.assign(C.bind('chip.value', { key: 'buzz' }), { label: 'SHAPE', lw: 40, opts: BUZZ })));
  K.field('chip.ratio', bx, p.y + 22, bw, 18, Object.assign(C.bind('chip.ratio', {}), { label: 'RATIO', lw: 40 }));
  K.field('chip.sq', bx, p.y + 44, bw, 18, Object.assign(C.bind('chip.value', { key: 'sq' }), { label: 'SQUARE', lw: 52, fmt: K.pct }));
  K.field('chip.semi', bx, p.y + 66, bw, 18, Object.assign(C.bind('chip.value', { key: 'semi' }), { label: 'SEMI', lw: 40 }));
}
})();
