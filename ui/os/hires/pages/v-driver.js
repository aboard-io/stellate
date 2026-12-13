// STELLATE 88 page: DRIVER (spec sections 24 and 38). The OS's music driver, the way a STELLATE 84 player ran its instruments:
// four tick tables side by side (ARP, WAVE, PULSE, FILTER), each drawn as what it does over the ticks (the ARP a
// staircase of notes, the WAVE a strip of the waves it sets, the PULSE the pulse narrowing and widening, the FILTER
// the cutoff's curve; a LOOP an arrow back, an END a bar) over its rows, tracker style, which stay the precise editor.
// Each table says what it drives: the note (every operator), the operators WAVE and PULSE set (A to D, a link to their
// cards on SOUND, which mark them DRIVEN), the filter. AUDITION holds a note with the tables running; STARTS sets them
// from a program. Below: the rate, vibrato, portamento, hard restart, chord folding, the 4-bit digi mode, and the chip
// tricks of each operator. The row each table plays and the tick are lit on both while a note sounds (the status).
// No tab: SOUND opens it (its parent).
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, D = window.S88D, V = window.S88V, U = V.U, C = window.S88C, O = window.S88Ops;
const { clamp, TABS, TNAME, TTIP, TCOL, RATES, OPN, table, DRIVES, drivable, patchOf, selOf, waveNames, waveVals, SHORTW, FLAGS, fmtV, hex, sim, spanOf, cursorOf, segsOf, PD_FN, firstOp, filterName, liveOf, tickMs } = window.S88App.driverParts; // (os/app/driver.js)
V.add({ key: 'driver', name: 'DRIVER', icon: 'driver', parent: 'sound', tip: 'The music driver: arps, waves, pulse and filter, a tick at a time', draw });



/** @param {string} kind @param {number} v @param {number | null} [pw] @returns {(p: number) => number} */
function waveFn(kind, v, pw) {
  if (kind === 'PD') return PD_FN[clamp(v | 0, 0, PD_FN.length - 1)];
  const name = D.waveName(v | 0) || 'SINE', f = D.waveFn(v | 0) || G.WAVE_FN.SINE, // (every OSC wave, section 31)
    w = clamp(pw == null ? 0.5 : pw, 0.02, 0.98);
  if (!/PULSE/.test(name) || Math.abs(w - 0.5) < 0.01) return f;
  return p => f(p < w ? p / w * 0.5 : 0.5 + (p - w) / (1 - w) * 0.5); // (the pulse's high part w long: the wave stretched to fit)
}

// ======================================================================= the pictures
// A table as what it does, in a well (x, y, w, h): over its ticks (ARP, PULSE, FILTER) or a row a cell (WAVE). o: {id,
// play (the row the note plays, -1 none), tick (the note's ticks, -1 none), sel (the row picked), tab, small}. A click
// on a stretch picks its row.
/** @param {Driver} drv @param {Patch} pt @param {number} k @param {number} x @param {number} y @param {number} w @param {number} h @param {DriverPicOpts} o */
function picture(drv, pt, k, x, y, w, h, o) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  const id = o.id, T = drv[TABS[k]] || table(), rows = T.rows || [];
  G.well(x, y, w, h, 'well');
  if (!rows.length) { K.label(id + '.none', x + 6, y + h / 2, w - 12, ['NO NOTES YET', 'NO WAVES YET', 'NO WIDTHS YET', 'NO CUTOFFS YET'][k], 'wellDim', 'small'); return; }
  if (k === 1) return waveStrip(drv, pt, x, y, w, h, o);
  const S = sim(drv, pt, 256), span = spanOf(S, k), cur = o.play >= -1 && o.tick >= 0 ? cursorOf(S, k, o.tick, span) : -1;
  const gx = x + 3, gw = w - 6, tx = (/** @type {number} */ t) => Math.round(gx + t / span * gw), top = y + 13, bot = y + h - 4;
  const segs = segsOf(S, k, span), loop0 = S.loops[k][0], loopAt = loop0 ? loop0.tick : span + 1;
  G.clip(x + 1, y + 1, w - 2, h - 2);
  // the rows: alternate bands; the row picked a lighter one; the stretch playing amber along the top
  segs.forEach((sg, i) => { const a = tx(sg.t0), b = tx(sg.t1); if (sg.row === o.sel) G.fill(a, y + 1, Math.max(1, b - a), h - 2, 'well2'); else if (i % 2) G.dither(a, y + 1, Math.max(1, b - a), h - 2, 'well', 'well2');
    if (cur >= sg.t0 && cur < sg.t1) G.fill(a, y + 1, Math.max(1, b - a), 3, 'amber');
    const rn = hex(sg.row); if (!o.small && b - a - 3 >= Math.ceil(G.tw(rn, 'small'))) K.label(id + '.rn' + i, a + 2, y + 8, b - a - 3, rn, sg.row === o.sel ? 'wellHi' : 'wellDim', 'small'); }); // (a row's number where it fits: a short stretch has none)
  const col = TCOL[k];
  if (k === 0) { // ARP: a staircase of semitones over the note (an absolute row: from C4), the note itself dotted
    const vs = S.ticks.slice(0, span).map(q => q.arp), lo0 = Math.min(0, ...vs), hi0 = Math.max(0, ...vs), pad = Math.max(0, 12 - (hi0 - lo0)) / 2, lo = lo0 - pad, hi = hi0 + pad;
    const vy = (/** @type {number} */ v) => Math.round(bot - (v - lo) / ((hi - lo) || 1) * (bot - top));
    G.dots([[gx, vy(0)], [gx + gw, vy(0)]], 'wellLine2', 1, 2);
    passes(span, loopAt, (a, b) => { /** @type {number[][]} */ const pts = []; for (let t = a; t < b; ++t) { pts.push([tx(t), vy(vs[t])]); pts.push([tx(t + 1), vy(vs[t])]); } if (pts.length) G.poly(pts, col, 2); });
    if (!o.small) K.label(id + '.rg', x + w - 34, top + 2, 30, (hi0 > 0 ? '+' : '') + hi0, 'wellText', 'small', 'right');
  } else if (k === 2) { // PULSE: the pulse itself, a cycle every few ticks, its high part as wide as the width then
    const per = Math.max(1, Math.round(14 / (gw / span))), lo = bot - 2, hi = top + 4;
    passes(span, loopAt, (a, b) => { for (let t = a; t < b; t += per) {
      const q = S.ticks[t], pw = q.pw >= 0 ? q.pw : ((firstOp(pt, T.ops == null ? 1 : T.ops).pw || 50) * 40.95), x0 = tx(t), x1 = tx(Math.min(b, t + per)), xm = Math.round(x0 + (x1 - x0) * clamp(pw / 4095, 0.02, 0.98));
      G.poly([[x0, lo], [x0, hi], [xm, hi], [xm, lo], [x1, lo]], col, 1); } });
  } else { // FILTER: the cutoff over the ticks, filled; where the resonance is set, its peak
    const vy = (/** @type {number} */ v) => Math.round(bot - clamp(v, 0, 127) / 127 * (bot - top));
    passes(span, loopAt, (a, b) => { /** @type {number[][]} */ const pts = []; for (let t = a; t <= Math.min(b, span - 1); ++t) pts.push([tx(t), vy(S.ticks[t].cut)]); if (pts.length > 1) { G.fillPoly(pts.concat([[pts[pts.length - 1][0], bot], [pts[0][0], bot]]), 'wellLine'); G.poly(pts, col, 2); } });
    segs.forEach((sg, i) => { const q = S.ticks[sg.t0], rw = /** @type {Partial<DriverRow>} */ (rows[sg.row] || {}); if (rw.r != null && rw.r >= 0 && !o.small) { const px = tx(sg.t0) + 1, py = vy(q.cut); G.fill(px, py - 4, 1, 4, 'white'); if (tx(sg.t1) - px > 20) K.label(id + '.q' + i, px + 3, py - 4, 24, 'Q' + rw.r, 'wellText', 'small'); } });
  }
  // a LOOP: an arrow back along the top to where it goes; an END: a bar, the last row holding after it
  if (loop0 && loop0.tick < span) { const b = tx(loop0.tick), st = (S.enter[k].find(q => q.row === loop0.to) || { tick: 0 }).tick, a = tx(st);
    G.dots([[b, y + 4], [b, bot]], 'wellText', 1, 1); G.line(a, y + 5, b, y + 5, 'wellText'); G.fill(a + 1, y + 4, 1, 3, 'wellText'); G.fill(a + 2, y + 3, 1, 5, 'wellText'); }
  if (S.end[k] >= 0 && S.end[k] < span) { const b = tx(S.end[k]); G.fill(b, y + 3, 2, h - 6, 'white'); if (!o.small && x + w - b > 26) K.label(id + '.end', b + 4, y + 9, 24, 'END', 'wellText', 'small'); }
  // the tick the note is on
  if (cur >= 0) { const cx = tx(cur); G.fill(cx, y + 1, 1, h - 2, 'amber'); G.fill(cx - 1, y + h - 4, 3, 3, 'amber'); }
  G.unclip();
  // a click on a stretch picks its row
  K.region(x, y, w, h, { id: id + '.pic', cursor: 'finger', cmd: 'drv.row.sel', tip: TNAME[k] + ' over ' + span + ' ticks. Click a stretch to pick its row',
    click: mx => { const t = clamp(Math.floor((mx - gx) / gw * span), 0, span - 1), sg = segs.find(q => t >= q.t0 && t < q.t1); if (sg) C.exec('drv.row.sel', { tab: k, i: sg.row }); } });
}
// a table's ticks, its first time through bright and the rounds after its loop fainter
/** @param {number} span @param {number} loopAt @param {(a: number, b: number) => void} f */
function passes(span, loopAt, f) { f(0, Math.min(span, loopAt)); if (loopAt < span) { G.alpha(0.55); f(loopAt, span); G.alpha(1); } }
// WAVE: a row a cell, the wave it sets drawn in it (at the PULSE table's width there), its ticks under it; a LOOP an
// arrow back, an END a bar; the row playing amber with how far through its ticks it is
/** @param {Driver} drv @param {Patch} pt @param {number} x @param {number} y @param {number} w @param {number} h @param {DriverPicOpts} o */
function waveStrip(drv, pt, x, y, w, h, o) {
  const id = o.id, T = drv.wave, rows = T.rows, n = rows.length, mask = T.ops == null ? 1 : T.ops, op = firstOp(pt, mask), kind = op.type === 'PD' ? 'PD' : 'OSC';
  const cw = Math.max(o.cell || 16, Math.floor((w - 4) / Math.max(4, n))), vis = Math.max(1, Math.floor((w - 4) / cw)), s0 = clamp((o.sel | 0) - vis + 1, 0, Math.max(0, n - vis));
  const S = o.tick >= 0 ? sim(drv, pt, Math.min(4096, o.tick)) : null, last = S && S.enter[1].length ? S.enter[1][S.enter[1].length - 1] : null;
  const pwOf = () => { const P = drv.pulse; if (!P || !P.rows || !P.rows.length || !((P.ops == null ? 1 : P.ops) & mask)) return (op.pw != null ? op.pw : 50) / 100; const q = sim(drv, pt, 1).ticks[0]; return q.pw >= 0 ? q.pw / 4095 : 0.5; };
  const pw = pwOf();
  for (let j = 0; j < vis && s0 + j < n; ++j) {
    const i = s0 + j, rw = rows[i], cx = x + 2 + j * cw, play = i === o.play || (o.play === -2 && last && last.row === i), sel = i === o.sel; // (past the END: the last row holds)
    G.fill(cx, y + 2, cw - 2, h - 4, play ? 'well2' : sel ? 'wellLine' : 'well'); G.frame(cx, y + 2, cw - 2, h - 4, play ? 'amber' : sel ? 'wellHi' : 'wellLine2');
    if (rw.c === 1) { const ax = cx + 3, aw = cw - 8, my = y + h / 2; G.line(ax, my, ax + aw, my, 'wellText'); G.fill(ax + 1, my - 1, 1, 3, 'wellText'); G.fill(ax + 2, my - 2, 1, 5, 'wellText'); if (cw >= 26) K.label(id + '.l' + i, cx + 2, y + h - 9, cw - 5, (G.tw('TO ' + hex(rw.v | 0), 'small') <= cw - 5 ? 'TO ' : '') + hex(rw.v | 0), 'wellText', 'small'); } // (a narrow cell: the row alone)
    else if (rw.c === 2) { G.fill(cx + Math.round(cw / 2) - 2, y + 6, 2, h - 12, 'white'); }
    else {
      const v = (rw.v | 0) < 0 ? ((op.wave || 0) | 0) : rw.v | 0, f = waveFn(kind, v, pw), dim = (rw.f | 0) & 12;
      G.waveArt(f, cx + 2, y + 6, cw - 6, h - 22, dim ? 'wellDim' : play ? 'amber' : TCOL[1], cw >= 30 ? 2 : 1);
      const nm = (rw.v | 0) < 0 ? 'KEEP' : (kind === 'PD' ? D.PD_SHAPES[v] : D.WAVES[D.waveIndex(v)]) || '', fl = FLAGS.filter((q) => (rw.f | 0) & q[1]).map((q) => q[0]).join('');
      if (cw >= 26) K.elide(id + '.n' + i, cx + 2, y + h - 9, cw - 5, (SHORTW[nm] || nm).slice(0, Math.max(1, Math.floor((cw - 6) / 6))) + (fl ? ' ' + fl : ''), play ? 'amber' : 'wellText', 'small');
      if (play && last && last.row === i) { const done = clamp((o.tick - last.tick) / Math.max(1, rw.t | 0), 0, 1); G.fill(cx + 1, y + h - 4, Math.max(1, Math.round((cw - 4) * done)), 2, 'amber'); }
    }
    K.region(cx, y + 2, cw - 2, h - 4, { id: id + '.c' + i, cursor: 'finger', cmd: 'drv.row.sel', tip: 'Row ' + hex(i) + ', ' + (rw.c === 1 ? 'a loop back to ' + hex(rw.v | 0) : rw.c === 2 ? 'the end' : (rw.t | 0) + ' ticks') + '. Click to pick it',
      click: () => C.exec('drv.row.sel', { tab: 1, i }) });
  }
}
/** @param {CommandCtx | { drum: boolean }} c0 @param {Patch} pt @param {number} k @param {number} x @param {number} y @param {number} w @param {number} h @param {string} idp @param {boolean} [lo] */
function targets(c0, pt, k, x, y, w, h, idp, lo) {
  if (k === 0 || k === 3) {
    G.fill(x, y, w, h, 'g12'); G.frame(x, y, w, h, 'g9');
    const s = k === 0 ? 'TO THE NOTE: EVERY OPERATOR' : 'TO THE FILTER: ' + filterName(pt);
    K.elide(idp + '.to', x + 4, y + h / 2, w - 8, s, 'ink', 'small');
    K.region(x, y, w, h, { id: idp + '.toh', tip: k === 0 ? 'ARP moves the pitch of the whole note, every operator' : 'FILTER moves the sound\'s filter. A sound without one gets LOW 12' });
    return;
  }
  const lw = 20, bw = Math.floor((w - lw - 4 * 2 - 30) / 4);
  K.label(idp + '.to', x + 2, y + h / 2, lw, 'TO', 'ink', 'small');
  for (let q = 0; q < 4; ++q) { const op = /** @type {Partial<Operator>} */ ((pt.ops || [])[q] || {}), ty = op.type || 'OFF';
    K.button(idp + '.op' + q, x + lw + q * (bw + 2), y, bw, h, { cmd: 'drv.ops', args: { tab: k, k: q }, label: G.tw(OPN[q] + ' ' + ty.slice(0, 3), 'small') <= bw - 8 ? OPN[q] + ' ' + ty.slice(0, 3) : OPN[q], font: 'small', col: 'op' + ty, ink: 'ink' }); }
  K.button(idp + '.all', x + w - 30, y, 30, h, { cmd: 'drv.ops', args: { tab: k, k: 4 }, label: 'ALL', font: 'small', col: 'select' });
  void c0; void lo;
}
V.drv = { sim, picture, targets, waveFn, liveOf, TNAME, TCOL, DRIVES, drivable,
  // the tables that reach operator k of a patch: ARP (the note) and, by their targets, WAVE and PULSE
  drivenBy: (/** @type {Patch | null | undefined} */ pt, /** @type {number} */ k) => { const d = pt && /** @type {Driver | undefined} */ (pt.drv); if (!pt || !d || !/** @type {Partial<Operator>} */ ((pt.ops || [])[k] || {}).type || pt.ops[k].type === 'OFF') return [];
    return [0, 1, 2].filter(t => { const T = d[TABS[t]]; return T && Array.isArray(T.rows) && T.rows.length && (t === 0 || (((T.ops == null ? 1 : T.ops) >> k) & 1)); }).map(t => TNAME[t]); } };

// ======================================================================= drawing
/** @param {Rect} r */
function draw(r) {
  const c0 = C.ctx(), pt = /** @type {Patch} */ (patchOf(c0)), drv = /** @type {Driver | undefined} */ (pt.drv);
  const c = V.header(r, 'DRIVER', 'driver', G.tc(U.track, 'd'));
  const hx = r.x + 140, hy = r.y + 4;
  K.elide('drv.name', hx, hy + 9, 140, (c0.drum ? 'PAD ' + (U.pad + 1) + ' · ' : '') + (pt.name || 'INIT'), 'white', 'ui');
  K.menuButton('drv.presets', hx + 146, hy, 92, 18, { cmd: 'menu.drvPreset', menuW: 200, items: () => D.DRV_PRESETS.map(p => ({ cmd: 'drv.preset', args: { name: p.name } })) });
  K.button('drv.hear', hx + 244, hy, 108, 18, { cmd: 'sound.audition', hold: on => C.exec('sound.audition', { on }), on: !!U.drv.held, col: 'amber', ink: 'ink' });
  if (drv) K.button('drv.remove', hx + 358, hy, 90, 18, { cmd: 'drv.remove' });
  K.button('drv.back', r.x + r.w - 96, hy, 90, 18, { cmd: 'go.sound', label: 'SOUND', icon: 'pSound' });
  if (!drv) return empty(c, pt);
  const BH = 120, by = c.y + c.h - BH, th = by - c.y - 8;
  const cols = K.cols(c.x + 6, c.w - 12, ['1fr', '1fr', '1fr', '1fr'], 8);
  cols.forEach(([x, w], k) => tablePanel(c0, pt, drv, k, x, c.y, w, th));
  const bc = K.cols(c.x + 6, c.w - 12, ['1fr', 250], 8);
  settings(c0, drv, bc[0][0], by, bc[0][1], BH);
  tricks(c0, pt, bc[1][0], by, bc[1][1], BH);
}
/** @param {Rect} c @param {Patch} pt */
function empty(c, pt) {
  const w = 460, x = c.x + (c.w - w) / 2, y = c.y + 60;
  const p = K.panel(x, y, w, 170, 'NO DRIVER YET', { col: 'g3', icon: 'driver' });
  const lines = ['The driver plays this sound a tick at a time, as a STELLATE 84 player did.', 'Fast arps fake chords on one voice. A wave table makes drums.',
    'Pulse and filter tables sweep. Vibrato waits, notes slide and always attack.'];
  lines.forEach((s, i) => K.elide('drv.none' + i, p.x, p.y + 10 + i * 16, p.w, s, 'ink'));
  K.button('drv.add', p.x, p.y + 70, 200, 24, { cmd: 'drv.add' });
  K.menuButton('drv.presets2', p.x + 210, p.y + 70, 200, 24, { cmd: 'menu.drvPreset', label: 'START FROM A PRESET', menuW: 200, items: () => D.DRV_PRESETS.map(q => ({ cmd: 'drv.preset', args: { name: q.name } })) });
  K.label('drv.none.s', p.x, p.y + 116, p.w, 'Without a driver the sound plays exactly as before.', 'g4', 'small');
}

// a table: its toolbar, what it drives, its picture, the column heads, the rows (the one picked framed, the one playing
// lit, how far through its ticks under it)
/** @param {CommandCtx} c0 @param {Patch} pt @param {Driver} drv @param {number} k @param {number} x @param {number} y @param {number} w @param {number} h */
function tablePanel(c0, pt, drv, k, x, y, w, h) {
  const T = drv[TABS[k]] || table(), rows = T.rows || [], sel = selOf(c0, k);
  const live = liveOf(c0), playing = live ? live[k] : -1, tick = live && live.length > 5 ? live[5] : -1;
  const p = K.panel(x, y, w, h, TNAME[k] + ' · ' + rows.length + (rows.length === 1 ? ' ROW' : ' ROWS'), { col: 'g3', icon: ['mg:ARP', 'loop', 'stairs', 'pSound'][k] });
  K.region(x, y, w, 19, { id: 'drv.t' + k + '.title', tip: TTIP[k] });
  // the toolbar
  const tb = K.cols(p.x, p.w, ['1fr', '1fr', '1fr', '1fr'], 3);
  /** @type {[string, string, CommandArgs][]} */ ([['add', 'drv.row.add', { tab: k, c: 0 }], ['loop', 'drv.row.add', { tab: k, c: 1 }], ['end', 'drv.row.add', { tab: k, c: 2 }], ['del', 'drv.row.del', { tab: k }]])
    .forEach(([id, cmd, args], i) => K.button('drv.t' + k + '.' + id, tb[i][0], p.y, tb[i][1], 18, { cmd, args, label: '', iconSize: 12 }));
  // what it drives, and what it does
  targets(c0, pt, k, p.x, p.y + 22, p.w, 16, 'drv.t' + k);
  const PH = 66;
  picture(drv, pt, k, p.x, p.y + 42, p.w, PH, { id: 'drv.t' + k + '.p', play: playing, tick: live ? tick : -1, sel });
  // the column heads
  const hy = p.y + 42 + PH + 2, ly = hy + 12;
  const heads = /** @type {[string, number][]} */ ([['#', 4], ['TICKS', 22], [['NOTE', 'WAVE', 'WIDTH', 'CUTOFF'][k], 54]]);
  heads.forEach(([s, dx], i) => K.label('drv.t' + k + '.h' + i, p.x + dx, hy + 4, i === 2 ? 60 : 32, s, 'g4', 'small'));
  G.fill(p.x, ly - 2, p.w, 1, 'faceLo');
  // the rows
  const pitch = 19, vis = Math.max(1, Math.floor((p.y + p.h - 22 - ly) / pitch));
  const sc = clamp(U.drv.scroll[k] | 0, 0, Math.max(0, rows.length - vis));
  if (sc !== (U.drv.scroll[k] | 0)) U.drv.scroll[k] = sc;
  G.well(p.x, ly, p.w, vis * pitch + 2, 'paper');
  if (!rows.length) K.label('drv.t' + k + '.empty', p.x + 6, ly + 10, p.w - 12, 'NO ROWS: ADD ONE', 'g5', 'small');
  const S = live && tick >= 0 ? sim(drv, pt, Math.min(4096, tick)) : null, entered = S ? S.enter[k][S.enter[k].length - 1] : null;
  const lit = playing >= 0 ? playing : playing === -2 && entered ? entered.row : -1; // (past the END: the last row holds)
  for (let j = 0; j < vis && sc + j < rows.length; ++j) {
    const i = sc + j, rw = rows[i], ry = ly + 1 + j * pitch, id = 'drv.t' + k + '.r' + i, playing = lit;
    if (i === playing) G.fill(p.x + 1, ry, p.w - 2, pitch - 1, 'amber');
    else if (i === sel) G.fill(p.x + 1, ry, p.w - 2, pitch - 1, 'g13');
    if (i === sel) G.frame(p.x + 1, ry, p.w - 2, pitch - 1, 'ink');
    if (i === playing && entered && entered.row === i && !rw.c) { const done = clamp((tick - entered.tick) / Math.max(1, rw.t | 0), 0, 1); G.fill(p.x + 2, ry + pitch - 3, Math.max(1, Math.round(16 * done)), 2, 'ink'); } // (the tick: how far through the row)
    K.label(id + '.n', p.x + 4, ry + 9, 14, hex(i), i === playing ? 'ink' : 'g4', 'small');
    K.region(p.x + 1, ry, 18, pitch - 1, { id: id + '.pick', cursor: 'finger', cmd: 'drv.row.sel', tip: C.tipOf('drv.row.sel', { tab: k, i }), click: () => C.exec('drv.row.sel', { tab: k, i }) });
    const fx = p.x + 20, fw = p.x + p.w - 2 - fx;
    rowFields(c0, k, i, rw, fx, ry + 1, fw, pitch - 3);
  }
  // scroll, when the rows run past the panel
  const sy = p.y + p.h - 18;
  if (rows.length > vis) {
    K.button('drv.t' + k + '.up', p.x, sy, 30, 16, { cmd: 'drv.scroll', args: { tab: k, d: -1 }, label: '' });
    K.button('drv.t' + k + '.dn', p.x + 34, sy, 30, 16, { cmd: 'drv.scroll', args: { tab: k, d: 1 }, label: '' });
  }
  K.button('drv.t' + k + '.clear', p.x + p.w - 60, sy, 60, 16, { cmd: 'drv.clear', args: { tab: k }, font: 'small' });
}
// a row's fields: its ticks, then by the table (LOOP and END rows: what they do)
/** @param {CommandCtx} c0 @param {number} k @param {number} i @param {DriverRow} rw @param {number} x @param {number} y @param {number} w @param {number} h */
function rowFields(c0, k, i, rw, x, y, w, h) {
  const id = 'drv.t' + k + '.r' + i, bind = (/** @type {string} */ key, /** @type {Partial<FieldOpts> | undefined} */ extra = undefined) => /** @type {FieldOpts} */ (Object.assign(C.bind('drv.row.value', { tab: k, i, key }), { bare: true }, extra || {}));
  if (rw.c === 1) {
    K.label(id + '.lp', x + 2, y + h / 2, 70, 'LOOP TO', 'ink', 'small');
    K.field(id + '.to', x + 74, y, 40, h, bind('v', { fmt: hex }));
    return;
  }
  if (rw.c === 2) { K.label(id + '.end', x + 2, y + h / 2, w - 4, 'END: HOLD THE LAST', 'ink', 'small'); return; }
  K.field(id + '.t', x, y, 30, h, bind('t'));
  const vx = x + 34, vw = w - 34;
  if (k === 1) { // the wave, and the flags
    const names = waveNames(c0), vals = waveVals(c0), fw = 14, ww = vw - FLAGS.length * (fw + 2) - 2, b = C.bind('drv.row.value', { tab: 1, i, key: 'v' });
    K.pick(id + '.w', vx, y, ww, h, /** @type {PickOpts} */ (Object.assign(b, { opts: names.map((/** @type {string} */ s) => SHORTW[s] || s), get: () => Math.max(0, vals.indexOf(rw.v)), set: (/** @type {number} */ j) => C.exec('drv.row.value', { tab: 1, i, key: 'v', value: vals[j] }), short: (/** @type {number} */ j) => (SHORTW[names[j]] || names[j]).slice(0, 4), def: 0 })));
    FLAGS.forEach(([s, bit], /** @type {number} */ q) => K.button(id + '.f' + bit, vx + ww + 2 + q * (fw + 2), y, fw, h, { cmd: 'drv.row.flag', args: { i, bit }, label: s, font: 'small', col: 'select' }));
    return;
  }
  // ARP, PULSE, FILTER: the mode, then the value (FILTER: and the resonance)
  const mopts = k === 0 ? ['REL', 'NOTE'] : ['SET', 'ADD'], mw = 40;
  K.pick(id + '.m', vx, y, mw, h, /** @type {PickOpts} */ (Object.assign(C.bind('drv.row.value', { tab: k, i, key: 'm' }), { opts: mopts, short: (/** @type {number} */ j) => mopts[j] })));
  const rx = vx + mw + 3, rwid = k === 3 ? Math.floor((vw - mw - 6) / 2) : vw - mw - 3;
  K.field(id + '.v', rx, y, rwid, h, bind('v', { fmt: (/** @type {number} */ v) => fmtV(k, Object.assign({}, rw, { v })) }));
  if (k === 3) K.field(id + '.r', rx + rwid + 3, y, vw - mw - 6 - rwid, h, bind('r', { fmt: (/** @type {number} */ v) => v < 0 ? 'KEEP' : 'Q' + v }));
}
// the driver's own settings
/** @param {CommandCtx} c0 @param {Driver} drv @param {number} x @param {number} y @param {number} w @param {number} h */
function settings(c0, drv, x, y, w, h) {
  const p = K.panel(x, y, w, h, 'TICKS · VIBRATO · GLIDE · TRICKS', { col: 'g3', icon: 'smooth' });
  const g = K.grid(p.x, p.y, p.w, 20 * 4, 4, 4, 8);
  /** @param {string} id @param {Rect} cell @param {string} key @param {string} label @param {Partial<FieldOpts>} [extra] */
  const Fd = (id, cell, key, label, extra) => K.field('drv.s.' + id, cell.x, cell.y, cell.w, 18, Object.assign(C.bind('drv.value', { key }), { label, lw: 74 }, extra || {}));
  K.pick('drv.s.rate', g(0, 0).x, g(0, 0).y, g(0, 0).w, 18, Object.assign(C.bind('drv.value', { key: 'rate' }), { label: 'RATE', lw: 40, opts: RATES }));
  Fd('sync', g(1, 0), 'sync', 'A 16TH', { dim: drv.rate !== 4 });
  Fd('speed', g(2, 0), 'speed', 'SPEED', { fmt: K.pct });
  K.toggle('drv.s.digi', g(3, 0).x, g(3, 0).y, g(3, 0).w, 18, Object.assign(C.bind('drv.value', { key: 'digi' }), { label: 'DIGI 4 BIT', col: 'select' }));
  Fd('vd', g(0, 1), 'vib.depth', 'VIBRATO', { fmt: (/** @type {number} */ v) => v + 'C' });
  Fd('vs', g(1, 1), 'vib.speed', 'VIB SPEED');
  Fd('vl', g(2, 1), 'vib.delay', 'VIB DELAY');
  Fd('porta', g(3, 1), 'porta', 'PORTA', { fmt: (/** @type {number} */ v) => v + 'C' });
  Fd('hr', g(0, 2), 'hr', 'RESTART');
  Fd('chord', g(1, 2), 'chord', 'CHORD', { fmt: (/** @type {number} */ v) => v ? v + ' T' : 'OFF' });
  K.label('drv.s.note', g(0, 3).x, g(0, 3).y + 9, p.w, 'A TICK IS ' + tickMs(drv) + ' MS NOW. RESTART AND CHORD COUNT IN TICKS.', 'g4', 'small');
}
// hard sync and STELLATE 84 ring, from another operator
/** @param {CommandCtx} c0 @param {Patch} pt @param {number} x @param {number} y @param {number} w @param {number} h */
function tricks(c0, pt, x, y, w, h) {
  const p = K.panel(x, y, w, h, 'CHIP TRICKS', { col: 'g3', icon: 'link' });
  const opts = ['OFF'].concat(OPN);
  const cs = K.cols(p.x, p.w, [28, '1fr', '1fr'], 6);
  K.label('drv.k.h1', cs[1][0], p.y + 4, cs[1][1], 'SYNC FROM', 'g4', 'small');
  K.label('drv.k.h2', cs[2][0], p.y + 4, cs[2][1], 'RING FROM', 'g4', 'small');
  for (let k = 0; k < 4; ++k) {
    const yy = p.y + 12 + k * 20, op = /** @type {Partial<Operator>} */ (pt.ops[k] || {});
    K.label('drv.k.op' + k, cs[0][0], yy + 9, cs[0][1], OPN[k], (op.type || 'OFF') === 'OFF' ? 'g6' : 'ink', 'ui');
    ['sync', 'ring'].forEach((key, q) => K.pick('drv.k.' + key + k, cs[1 + q][0], yy, cs[1 + q][1], 18, /** @type {PickOpts} */ (Object.assign(C.bind('op.trick', { k, key }), { opts }))));
  }
}
})();
