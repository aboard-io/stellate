(() => {
'use strict';
// THE DRUM AND BASS ROOM drawn (its logic: os/app/dnb.js). At the top the step, the one thing to do and how far it has
// got (V.roomTop); along the bottom BACK, SKIP or a big NEXT, SHOW ME and PLAY (V.roomButtons). Between them what the
// step is about, big: the break's waveform cut into its slices (a tap hears one and chooses it), and under it the grid
// the slices go back on (a tap puts the chosen slice in a cell, a tap on the same takes it out), PITCH at the right.
// A bass step: the break as a strip of letters, its snares marked, and the part's roll in F minor (press and drag for
// a long note, a tap for a short one, a tap on a note takes it out); the reese's two knobs at the right. THE SWITCH:
// eight blocks of two bars, a tap turns one from ROLL to HALF.
const G = window.S88G, K = window.S88K, V = window.S88V, A = window.S88App, C = window.S88C, U = window.S88State.U, M = window.S88;
const KIND_COL = /** @type {Record<string, Colour>} */ ({ kick: 'mO', snare: 'rec', ghost: 'mP', hat: 'mB' });
const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']; // (flats: the bass is in F minor)
const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));
const noteName = (/** @type {number} */ n) => NAMES[n % 12] + (Math.floor(n / 12) - 1);
const focus = () => U.room.phase === 'show' ? U.room.focus : [];
const blink = () => Math.floor(K.now() / 250) % 2 === 0;
/** the step's own cells to aim at (a check that names them) @returns {number[]} */
const aims = () => { const st = /** @type {any} */ (A.roomStep()), c = st && st.check; if (!c || !c.dnb) return [];
  return c.dnb === 'cells' ? c.at : c.dnb === 'half' ? [0, 8] : c.dnb === 'fill' ? [28, 29, 30, 31] : []; };

/** the break's waveform, a slice a band of its colour, letter and name on it; a tap hears the slice and chooses it
 * @param {number} x @param {number} y @param {number} w @param {number} h */
function wave(x, y, w, h) {
  const sl = A.dnb.slices(), pk = A.dnb.peaks(), sel = A.dnb.sel(), mid = y + h / 2 + 8, amp = h / 2 - 12, f = focus();
  G.fill(x, y, w, h, 'black');
  sl.forEach((s, k) => {
    const x0 = x + Math.round(s.at / 16 * w), x1 = x + Math.round((sl[k + 1] ? sl[k + 1].at : 16) / 16 * w), col = KIND_COL[s.kind] || 'amber', on = k === sel || (f.includes('SLICE ' + k) && blink());
    G.fill(x0, y, x1 - x0, h, on ? 'g3' : 'g1');
    for (let px = x0; px < x1; ++px) { const v = (pk[Math.floor((px - x) / w * pk.length)] || 0) * amp; if (v > 0.5) G.fill(px, mid - v, 1, v * 2, col); }
    G.fill(x0, y, 2, h, 'white'); // (the cut)
    K.elide('dnb.wave.n' + k, x0 + 6, y + 11, x1 - x0 - 8, s.name + ' ' + s.label.toUpperCase(), on ? 'white' : 'g10', 'small');
    if (k === sel) G.frame(x0, y, x1 - x0, h, 'amber', 2);
    K.region(x0, y, x1 - x0, h, { id: 'dnb.wave' + k, cursor: 'hand', cmd: 'dnb.slice', args: { k }, tip: 'Hear ' + s.label + ' and choose it', click: () => C.exec('dnb.slice', { k }) });
  });
  // where the break is, as it plays
  const ps = A.dnb.view() === 'break' ? A.playStep(0) : null;
  if (ps != null) G.fill(x + Math.round((ps % 16) / 16 * w), y, 2, h, 'amber');
}

/** a row of the grid: sixteen cells of a pattern from cell FROM, each its slice's letter in its colour
 * @param {string} id @param {number} p @param {number} from @param {number} x @param {number} y @param {number} w @param {number} h @param {boolean} live */
function cells(id, p, from, x, y, w, h, live) {
  const sl = A.dnb.slices(), cw = w / 16, q = A.dnb.pattern(p), len = q ? q.len || 16 : 16, ps = A.playStep(0), at = ps != null && (M.status && M.status.cur ? M.status.cur[0] : M.song.tracks[0].cur) === p ? Math.floor(ps) % len : -1;
  const aim = aims(), f = focus();
  for (let i = 0; i < 16; ++i) {
    const s = from + i, cx = Math.round(x + i * cw), cw1 = Math.round(x + (i + 1) * cw) - cx, k = A.dnb.cell(p, s), lit = f.includes('CELL ' + s) && blink();
    G.fill(cx + 1, y, cw1 - 2, h, s === at ? 'g6' : lit ? 'g5' : i % 4 === 0 ? 'g3' : 'g2');
    if (k >= 0 && sl[k]) { G.fill(cx + 4, y + 4, cw1 - 8, h - 8, KIND_COL[sl[k].kind] || 'amber'); G.ctext(cx, y + h / 2, cw1, sl[k].name, 'black', h >= 40 ? 'big' : 'title'); }
    else K.elide(id + '.n' + s, cx, y + h / 2, cw1, String(s % 16 + 1), 'g6', 'small', 'center');
    if (aim.includes(s) && U.room.phase === 'do') G.frame(cx + 1, y, cw1 - 2, h, 'amber', 2);
    if (live) K.region(cx + 1, y, cw1 - 2, h, { id: id + s, cursor: 'hand', cmd: 'dnb.put', args: { s }, tip: 'Put the chosen slice on cell ' + (s % 16 + 1) + ', or take it out', click: () => C.exec('dnb.put', { s }) });
  }
}

/** PITCH, big: a bar from twelve down to twelve up, its handle where the break is @param {number} x @param {number} y @param {number} w */
function pitchBar(x, y, w) {
  const v = A.dnb.pitch(), st = /** @type {any} */ (A.roomStep()), mine = st && st.check && st.check.dnb === 'pitch', h = 40, live = U.room.phase !== 'show';
  K.label('dnb.pitch.l', x, y + 8, w, 'PITCH', mine ? 'amber' : 'g10', 'title');
  K.label('dnb.pitch.v', x, y + 8, w, (v > 0 ? '+' : '') + v + ' ST', 'white', 'title', 'right');
  const by = y + 22, at = x + (v + 12) / 24 * w;
  G.fill(x, by, w, h, 'g2'); G.fill(x + w / 2 - 1, by - 4, 2, h + 8, 'g6');
  if (mine) G.fill(x + (st.check.lo + 12) / 24 * w, by + h - 6, (st.check.hi - st.check.lo) / 24 * w, 6, 'g6');
  G.fill(at - 10, by - 4, 20, h + 8, 'paper');
  const set = (/** @type {number} */ qx) => C.exec('dnb.pitch', { value: Math.round(clamp((qx - x) / w * 24 - 12, -12, 12)) });
  if (live) K.region(x - 10, by - 6, w + 20, h + 12, { id: 'dnb.pitch', kind: 'slider', cursor: 'ew', cmd: 'dnb.pitch', tip: 'Drag left or right: the whole break down or up',
    get: () => A.dnb.pitch(), set: (/** @type {number} */ val) => C.exec('dnb.pitch', { value: val }), min: -12, max: 12, def: 0, down: (/** @type {number} */ qx) => set(qx), move: (/** @type {number} */ qx) => set(qx) });
  return by + h + 10;
}

/** the reese's knobs, big: a drag up or down turns one @param {any} spec @param {number} x @param {number} y @param {number} w */
function knobs(spec, x, y, w) {
  const list = /** @type {{ module: string, knob: string, label: string, lo?: number, hi?: number }[]} */ (spec.knobs || []), st = /** @type {any} */ (A.roomStep()), live = U.room.phase !== 'show';
  list.forEach((b, i) => {
    const k = A.roomKnob(b.module, b.knob); if (!k) return;
    const cx = x + w / 2, cy = y + 50 + i * 130, R = 34, tr = A.roomTravel(b, k), t = tr.at(k.value), a = (-135 + 270 * t) * Math.PI / 180;
    const mine = !!st && !!st.check && !!st.check.knob && String(st.check.knob[0]).toUpperCase() === b.module && String(st.check.knob[1]).toUpperCase() === b.knob;
    const lit = focus().includes(b.module + ' ' + b.knob) && blink();
    for (let q = 0; q <= 30; ++q) { const u = q / 30, aa = (-135 + 270 * u) * Math.PI / 180; G.disc(cx + Math.sin(aa) * (R + 8), cy - Math.cos(aa) * (R + 8), 2, u <= t ? 'amber' : 'g3'); }
    G.disc(cx, cy, R + 1, 'black'); G.disc(cx, cy, R, lit ? 'amber' : 'g11'); G.disc(cx, cy, R * 0.62, 'g13');
    G.line(cx + Math.sin(a) * 6, cy - Math.cos(a) * 6, cx + Math.sin(a) * R, cy - Math.cos(a) * R, 'black', 4);
    K.elide('dnb.knob.l' + i, x, cy + R + 20, w, b.label.toUpperCase() + ' ' + Math.round(t * 100) + '%', mine ? 'amber' : 'white', 'title', 'center');
    const set = (/** @type {number} */ v) => C.exec('design.param', { id: k.node, name: k.param, value: clamp(v, tr.lo, tr.hi) });
    if (live) K.region(cx - R - 10, cy - R - 10, 2 * R + 20, 2 * R + 20, { id: 'dnb.knob' + i, kind: 'slider', cursor: 'ns', cmd: 'design.param', args: { id: k.node, name: k.param },
      tip: b.label + ': drag up or down', get: () => k.value, set, min: tr.lo, max: tr.hi, def: clamp(k.def, tr.lo, tr.hi),
      down: () => { if (K.drag) /** @type {any} */ (K.drag).turn0 = t; }, move: (/** @type {number} */ qx, /** @type {number} */ qy) => { const d = /** @type {any} */ (K.drag); if (d && d.moved && d.turn0 != null) set(tr.to(d.turn0 + (d.y0 - qy) / 160)); },
      dbl: () => set(clamp(k.def, tr.lo, tr.hi)), wheel: (/** @type {number} */ d) => set(tr.to(t + d / 60)) });
  });
}

/** the break as a strip of letters, two bars of ROLLING, its snares marked: what the bass plays against
 * @param {number} x @param {number} y @param {number} w @param {number} h */
function strip(x, y, w, h) {
  const sl = A.dnb.slices(), cw = w / 32, sn = A.dnb.snareCells();
  for (let s = 0; s < 32; ++s) {
    const q = A.dnb.pattern(1), len = q ? q.len || 16 : 16, k = A.dnb.cell(1, s % len), cx = Math.round(x + s * cw), cw1 = Math.round(x + (s + 1) * cw) - cx;
    G.fill(cx, y, cw1 - 1, h, sn.includes(s) ? 'recDk' : s % 4 === 0 ? 'g3' : 'g2');
    if (k >= 0 && sl[k]) G.ctext(cx, y + h / 2, cw1, sl[k].name, KIND_COL[sl[k].kind] || 'white', 'title');
  }
}

/** a part's roll: its rows the notes of F minor, low at the bottom; snares' cells tinted; press and drag for a note as
 * long as the drag, tap a note to take it out @param {number} x @param {number} y @param {number} w @param {number} h */
function roll(x, y, w, h) {
  const r = A.dnb.roll(); if (!r) return;
  const lw = 44, gx = x + lw, gw = w - lw, rows = r.rows, rh = Math.floor(h / rows.length), cw = gw / 32, sn = r.t === 2 ? A.dnb.snareCells() : [], live = U.room.phase !== 'show';
  const col = /** @type {Colour} */ (['paper', 'mO', 'mB', 'mG'][r.t] || 'amber'), ps = A.playStep(r.t), at = ps == null ? -1 : Math.floor(ps) % 32;
  rows.forEach((n, i) => {
    const ry = y + (rows.length - 1 - i) * rh, root = n % 12 === 5;
    K.elide('dnb.roll.l' + i, x, ry + rh / 2, lw - 6, noteName(n), root ? 'amber' : 'g10', 'title', 'right');
    for (let s = 0; s < 32; ++s) { const cx = Math.round(gx + s * cw), cw1 = Math.round(gx + (s + 1) * cw) - cx;
      G.fill(cx, ry, cw1 - 1, rh - 1, s === at ? 'g6' : sn.includes(s) ? 'recDk' : s % 4 === 0 ? 'g3' : root ? 'g2' : 'g1'); }
  });
  const q = r.q, d = A.dnb.drag();
  for (const nt of q ? q.notes : []) { const i = rows.indexOf(nt.n); if (i < 0) continue;
    const ry = y + (rows.length - 1 - i) * rh, len = Math.max(1, Math.min(nt.l || 1, 32 - nt.s)); G.fill(Math.round(gx + nt.s * cw) + 2, ry + 3, Math.round(len * cw) - 4, rh - 7, col); }
  if (d) { const i = rows.indexOf(d.n), s0 = Math.min(d.s, d.to), s1 = Math.max(d.s, d.to); if (i >= 0) G.frame(Math.round(gx + s0 * cw) + 2, y + (rows.length - 1 - i) * rh + 3, Math.round((s1 - s0 + 1) * cw) - 4, rh - 7, 'amber', 2); }
  /** @param {number} mx @param {number} my */
  const at2 = (mx, my) => ({ s: clamp(Math.floor((mx - gx) / cw), 0, 31), n: rows[clamp(rows.length - 1 - Math.floor((my - y) / rh), 0, rows.length - 1)] });
  if (live) K.region(gx, y, gw, rows.length * rh, { id: 'dnb.roll', cursor: 'hand', cmd: 'dnb.note', tip: 'Press and drag for a long note, tap for a short one, tap a note to take it out',
    down: (/** @type {number} */ mx, /** @type {number} */ my) => { const p = at2(mx, my); A.dnb.dragTo({ s: p.s, n: p.n, to: p.s }); },
    move: (/** @type {number} */ mx) => { const dd = A.dnb.drag(); if (dd) dd.to = clamp(Math.floor((mx - gx) / cw), 0, 31); },
    click: (/** @type {number} */ mx, /** @type {number} */ my, /** @type {any} */ g) => { const dd = A.dnb.drag(); A.dnb.dragTo(null);
      if (dd && g && g.moved && dd.to !== dd.s) C.exec('dnb.note', { s: Math.min(dd.s, dd.to), n: dd.n, l: Math.abs(dd.to - dd.s) + 1 });
      else { const p = at2(mx, my); C.exec('dnb.note', { s: p.s, n: p.n, l: 2 }); } } });
}

/** THE SWITCH: eight blocks of two bars, ROLL or HALF, the one playing lit @param {number} x @param {number} y @param {number} w @param {number} h */
function blocks(x, y, w, h) {
  const b = A.dnb.plan(), gap = 10, bw = Math.floor((w - gap * 7) / 8), ps = A.playStep(0), cur = M.status && M.status.cur ? M.status.cur[0] : M.song.tracks[0].cur, at = ps != null && cur === 3 ? Math.floor(ps / 32) : -1;
  const live = U.room.phase !== 'show' && A.dnb.view() === 'switch';
  b.forEach((c, i) => {
    const bx = x + i * (bw + gap), half = c === 'H';
    K.button('dnb.block' + i, bx, y, bw, h, { cmd: 'dnb.block', args: { i }, label: half ? 'HALF' : 'ROLL', icon: null, font: 'big', col: half ? 'mB' : 'mG', on: true, disabled: !live, tip: 'Bars ' + (i * 2 + 1) + ' and ' + (i * 2 + 2) + ': a tap turns ROLL and HALF' });
    K.elide('dnb.block.n' + i, bx, y + h + 12, bw, 'BARS ' + (i * 2 + 1) + '-' + (i * 2 + 2), i === at ? 'amber' : 'g10', 'small', 'center');
    if (i === at) G.frame(bx - 3, y - 3, bw + 6, h + 6, 'amber', 3);
  });
}

/** @param {any} spec @param {number} x @param {number} y @param {number} w @param {number} h */
function room(spec, x, y, w, h) {
  G.fill(x, y - 6, w, h + 6, 'ink');
  const v = A.dnb.view(), ty = V.roomTop(spec, x, y, w), by = V.roomButtons(spec, x, y, w, h, [
    { id: 'room.s.play', cmd: 'room.play', label: A.playing() ? 'STOP' : 'PLAY', icon: A.playing() ? 'stop' : 'play' }]);
  const hint = U.room.phase === 'do' && !U.room.finished ? A.roomDnbHint() : '';
  if (hint) K.elide('dnb.hint', x + 400, ty - 14, w - 420, hint, 'amber', 'title', 'right');
  const top = ty + 6, ah = by - 12 - top, lx = x + 20, side = 240, lw = w - 40 - (v === 'grid' || v === 'half' || v === 'reese' ? side + 20 : 0), sx = lx + lw + 20;
  const live = U.room.phase !== 'show';
  if (v === 'break') { wave(lx, top, w - 40, ah); return; }
  if (v === 'grid' || v === 'half') {
    const wh = clamp(Math.floor(ah * 0.34), 64, 130); wave(lx, top, lw, wh);
    const q = A.dnb.pattern(A.dnb.gridPat()), two = !!q && (q.len || 16) >= 32, gy = top + wh + 26, rh = clamp(Math.floor((ah - wh - 26 - (two ? 34 : 0)) / (two ? 2 : 1)), 36, 64);
    K.label('dnb.grid.h', lx, gy - 10, lw, v === 'half' ? 'HALF-TIME · ONE BAR' : 'ROLLING · BAR 1' + (two ? '' : ' (BAR 2 COMES LATER)'), 'g10', 'small');
    cells('dnb.cell', A.dnb.gridPat(), 0, lx, gy, lw, rh, live);
    if (two) { K.label('dnb.grid.h2', lx, gy + rh + 12, lw, 'BAR 2', 'g10', 'small'); cells('dnb.cell', 1, 16, lx, gy + rh + 22, lw, rh, live); }
    const s = A.dnb.slices()[A.dnb.sel()];
    K.label('dnb.chosen.h', sx, top + 8, side, 'CHOSEN SLICE', 'g10', 'small');
    if (s) { G.fill(sx, top + 18, side, 54, KIND_COL[s.kind] || 'amber'); G.ctext(sx, top + 45, side, s.name + '  ' + s.label.toUpperCase(), 'black', 'big'); }
    pitchBar(sx, top + 96, side);
    return;
  }
  if (v === 'sub' || v === 'reese' || v === 'stab') {
    const r = A.dnb.roll();
    K.label('dnb.strip.h', lx, top + 4, lw, 'THE BREAK · ITS SNARES IN RED', 'g10', 'small');
    strip(lx + 44, top + 12, lw - 44, 26);
    K.label('dnb.roll.h', lx, top + 54, lw, (r ? r.name : '') + (v === 'stab' ? ' · C4 TO C5' : ' · F1 TO F2'), 'white', 'title');
    roll(lx, top + 66, lw, ah - 66);
    if (v === 'reese') knobs(spec, sx, top, side);
    return;
  }
  if (v === 'switch') {
    K.label('dnb.switch.h', lx, top + 8, w - 40, 'THE SWITCH · SIXTEEN BARS', 'white', 'title');
    const bh = clamp(Math.floor(ah * 0.45), 60, 120); blocks(lx, top + 22, w - 40, bh);
    const gy = top + 22 + bh + 34, rh = clamp(Math.floor((ah - bh - 70) / 2) - 14, 24, 48), half = Math.floor((w - 60) / 2);
    K.label('dnb.switch.r', lx, gy, half, 'ROLL: ROLLING, BAR 1', 'mG', 'small'); cells('dnb.sw.r', 1, 0, lx, gy + 10, half, rh, false);
    K.label('dnb.switch.hh', lx + half + 20, gy, half, 'HALF: HALF-TIME', 'mB', 'small'); cells('dnb.sw.h', 2, 0, lx + half + 20, gy + 10, half, rh, false);
    if (!live) return;
  }
}
V.roomViews.dnb = room;
})();
