// STELLATE 88: FM6 and FM4's editor (docs/STELLATE88.md 70), no page of its own: SOUND draws an FM operator's card the
// width of all four with V.fmPanel while it is open (fm.wide). The voice's own numbers down the left (its name, the
// algorithm and its diagram, the feedback, the LFO), then a column an operator: its envelope drawn (drag a corner: up
// and down its level, across its rate), its level, its frequency, its envelope's numbers, or with KEYS its keyboard
// and velocity; or BANK, the bank page (V.fmBankPanel): its 32 slots, the one picked heard, sent, moved, named, stored,
// its performances. Every number is fm.value (os/app/fm.js): typed, dragged, wheeled. V.fmDiagram draws an algorithm.
(function () {
'use strict';
const Host = window.S88Host;
const G = window.S88G, K = window.S88K, V = window.S88V, U = V.U, C = window.S88C, F = window.S88Fm, A = window.S88App;
const clamp = Host.clamp;

// ======================================================================= an algorithm, drawn
// each operator a numbered box, a modulator over what it modulates, the carriers on a bar at the bottom; the feedback
// loop a line round the side of the box it feeds
/** @type {S88ScreenApi['fmDiagram']} */
V.fmDiagram = (kind, alg, x, y, w, h, sel) => {
  G.well(x, y, w, h);
  const Al = F.ALGS[kind][clamp(alg | 0, 0, F.ALGS[kind].length - 1)], cell = F.layout(kind, alg), n = Al.mods.length;
  let cols = 1, rows = 1; for (let i = 1; i <= n; i++) { cols = Math.max(cols, cell[i].x + 1); rows = Math.max(rows, cell[i].y + 1); }
  const cw = Math.min(26, Math.floor((w - 8) / cols)), rh = Math.min(22, Math.floor((h - 12) / rows)), bw = Math.max(10, cw - 8), bh = Math.max(9, rh - 8);
  const ox = x + Math.round((w - cols * cw) / 2), by0 = y + h - 10;
  const at = (/** @type {number} */ i) => ({ x: ox + cell[i].x * cw + (cw - bw) / 2, y: by0 - (cell[i].y + 1) * rh + (rh - bh) / 2 });
  // the links: a modulator's bottom to its target's top
  for (let i = 1; i <= n; i++) for (const j of Al.mods[i - 1]) {
    if (j === i) continue; const a = at(j), b = at(i);
    G.line(Math.round(a.x + bw / 2), Math.round(a.y + bh), Math.round(b.x + bw / 2), Math.round(b.y), 'wellText');
  }
  // the carriers to the bar
  const outs = Al.out.map(at); if (outs.length) {
    const l = Math.min(...outs.map(p => p.x)), r = Math.max(...outs.map(p => p.x)) + bw;
    for (const p of outs) G.line(Math.round(p.x + bw / 2), Math.round(p.y + bh), Math.round(p.x + bw / 2), by0 + 3, 'wellText');
    G.fill(Math.round(l), by0 + 3, Math.round(r - l), 2, 'wellHi');
  }
  // the feedback: from one operator back into another (or itself), round the right of the boxes
  { const a = at(Al.fb[0]), b = at(Al.fb[1]), rx = Math.round(Math.max(a.x, b.x) + bw + 3);
    G.line(Math.round(a.x + bw), Math.round(a.y + bh / 2), rx, Math.round(a.y + bh / 2), 'amber'); G.line(rx, Math.round(a.y + bh / 2), rx, Math.round(b.y - 2), 'amber');
    G.line(rx, Math.round(b.y - 2), Math.round(b.x + bw / 2), Math.round(b.y - 2), 'amber'); }
  for (let i = 1; i <= n; i++) {
    const p = at(i), car = Al.out.includes(i), bx = Math.round(p.x), byy = Math.round(p.y);
    G.fill(bx, byy, bw, bh, i === sel ? 'select' : car ? 'amber' : 'g12'); G.frame(bx, byy, bw, bh, 'ink');
    K.elide('fmd.' + i, bx, byy + bh / 2, bw, String(i), i === sel ? 'white' : 'ink', 'small', 'center');
  }
};

// ======================================================================= an operator's envelope, drawn and dragged
// FM6: four rates and four levels (from L4 to L1, L2, L3, held, back to L4); FM4: the attack to the top, the first
// decay to D1 LEVEL, the second on down while held, the release. A corner dragged: up and down its level, across its rate
/** @param {string} kind @param {number[]} fm @param {number} op @returns {{ pts: number[][], keys: [number, number][] }} points (time 0..1, level 0..1), and what each corner moves: [rate's number, level's number] */
function envOf(kind, fm, op) {
  const o = op ? F.opAt(kind, op) : 126, wid = (/** @type {number} */ r, /** @type {number} */ max) => 0.03 + (1 - r / max) * 0.22;
  if (kind === 'FM6') {
    const L = [fm[o + 4], fm[o + 5], fm[o + 6], fm[o + 7]].map(v => v / 99), R = [fm[o], fm[o + 1], fm[o + 2], fm[o + 3]];
    let t = 0; const pts = [[0, L[3]]];
    for (let j = 0; j < 3; j++) { t += wid(R[j], 99); pts.push([t, L[j]]); }
    t += 0.12; pts.push([t, L[2]]); t += wid(R[3], 99); pts.push([t, L[3]]);
    return { pts: pts.map(p => [p[0] / Math.max(1, t), p[1]]), keys: [[o, o + 4], [o + 1, o + 5], [o + 2, o + 6], [-1, -1], [o + 3, o + 7]] };
  }
  const ar = fm[o], d1 = fm[o + 1], d2 = fm[o + 2], rr = fm[o + 3], dl = fm[o + 4] / 15;
  let t = wid(ar, 31); const pts = [[0, 0], [t, 1]]; t += wid(d1, 31); pts.push([t, dl]);
  t += 0.14; const held = d2 ? Math.max(0, dl - (d2 / 31) * 0.8) : dl; pts.push([t, held]); t += wid(rr * 2, 31); pts.push([t, 0]);
  return { pts: pts.map(p => [p[0] / Math.max(1, t), p[1]]), keys: [[o, -1], [o + 1, o + 4], [o + 2, -1], [o + 3, -1]] };
}
/** @param {Operator} op @param {number} k @param {number} n the operator 1.. @param {number} x @param {number} y @param {number} w @param {number} h */
function envBox(op, k, n, x, y, w, h) {
  const kind = op.type, fm = A.fmVoice(op), e = envOf(kind, fm, n), id = 'fm' + k + (n ? '.eg' + n : '.peg');
  G.well(x, y, w, h);
  const px = (/** @type {number[]} */ p) => [Math.round(x + 3 + p[0] * (w - 7)), Math.round(y + h - 3 - p[1] * (h - 6))];
  const pts = e.pts.map(px);
  G.alpha(0.4); G.fillPoly(pts.concat([[pts[pts.length - 1][0], y + h - 3], [pts[0][0], y + h - 3]]), 'op' + kind); G.alpha(1); G.poly(pts, 'wellHi', 1);
  pts.slice(1).forEach((p, j) => { if (e.keys[j][0] >= 0) G.fill(p[0] - 1, p[1] - 1, 3, 3, K.isDrag(id) && U.fmCorner === j ? 'select' : 'wellText'); });
  // the corner nearest the press; dragged: up and down its level, across its rate (faster to the left)
  /** @type {{ j: number, r: number, l: number, mx: number, my: number } | null} */
  let g = null;
  K.region(x, y, w, h, { id, cursor: 'move', cmd: 'fm.value', args: { k, i: e.keys[0][0] },
    tip: (n ? 'Operator ' + n + '\'s envelope' : 'The pitch envelope') + ': drag a corner up and down for its level, across for its rate',
    down: (mx, my) => {
      let j = 0, best = 1e9; pts.slice(1).forEach((p, i) => { if (e.keys[i][0] < 0) return; const d = Math.abs(p[0] - mx) + Math.abs(p[1] - my) * 0.5; if (d < best) { best = d; j = i; } });
      const [ri, li] = e.keys[j]; U.fmCorner = j; g = { j, r: ri >= 0 ? fm[ri] : 0, l: li >= 0 ? fm[li] : 0, mx, my };
    },
    move: (mx, my) => {
      if (!g) return; const [ri, li] = e.keys[g.j], merge = { merge: 'fmeg:' + /** @type {KitDrag} */ (K.drag).t0 + ':' + ri + ':' + li };
      if (li >= 0) { const top = F.MAX[kind][li], v = clamp(Math.round(g.l + (g.my - my) / (h - 6) * top), 0, top); if (v !== fm[li]) C.exec('fm.value', { k, i: li, value: v }, merge); }
      if (ri >= 0) { const top = F.MAX[kind][ri], v = clamp(Math.round(g.r - (mx - g.mx) / (w * 0.6) * top), 0, top); if (v !== fm[ri]) C.exec('fm.value', { k, i: ri, value: v }, merge); }
    } });
}

// ======================================================================= the editor
/** a number of the voice as a field (or a pick, when it names a choice) @param {string} id @param {number} k @param {string} kind @param {number} i @param {number} x @param {number} y @param {number} w @param {{ label?: string, lw?: number, bare?: boolean }} [o] */
function num(id, k, kind, i, x, y, w, o = {}) {
  if (i < 0) return;
  const label = o.label != null ? o.label : A.fmLabel(kind, i), opts = A.fmOpts(kind, i), b = C.bind('fm.value', { k, i });
  if (opts) { K.pick(id, x, y + 1, w, 14, Object.assign(b, { label, lw: o.lw, opts, def: F.INIT[kind][i] })); return; }
  K.field(id, x, y + 1, w, 14, Object.assign(b, { label, lw: o.lw, fmt: A.fmFmt(kind, i), bare: o.bare }));
}
// an FM6 operator's level across the keyboard (its scaling), drawn and dragged: the break point across; below it and
// above it, how far the level leaves it (up and down: the depth; which way and how it bends: the curve's, a choice)
/** @param {number} k @param {number} n the operator 1.. @param {number[]} fm @param {number} x @param {number} y @param {number} w @param {number} h */
function scaleBox(k, n, fm, x, y, w, h) {
  const a = (/** @type {string} */ key) => A.fmAt('FM6', n, key), id = 'fm' + k + '.ks' + n, iB = a('BREAK'), iL = a('L DEPTH'), iR = a('R DEPTH');
  const bp = fm[iB] / F.MAX.FM6[iB], mid = y + Math.round(h / 2), amp = h / 2 - 4, gx = x + 3, gw = w - 7, bx = Math.round(gx + bp * gw);
  const way = (/** @type {number} */ c) => c < 2 ? -1 : 1, bend = (/** @type {number} */ c, /** @type {number} */ d) => c === 1 || c === 2 ? d * d : d;
  const lvl = (/** @type {number} */ t) => { const lo = t < bp, c = fm[a(lo ? 'L CURVE' : 'R CURVE')], d = lo ? (bp - t) / Math.max(0.05, bp) : (t - bp) / Math.max(0.05, 1 - bp); return way(c) * bend(c, d) * fm[lo ? iL : iR] / 99; };
  G.well(x, y, w, h);
  G.fill(x + 1, mid, w - 2, 1, 'wellLine2');
  const pts = /** @type {number[][]} */ ([]); for (let i = 0; i <= gw; i += 2) pts.push([gx + i, Math.round(mid - lvl(i / gw) * amp)]);
  G.alpha(0.4); G.fillPoly(pts.concat([[gx + gw, mid], [gx, mid]]), 'opFM6'); G.alpha(1); G.poly(pts, 'wellHi', 1);
  G.fill(bx, y + 2, 1, h - 4, 'wellText'); G.fill(bx - 1, mid - 1, 3, 3, K.isDrag(id) ? 'select' : 'wellHi');
  /** @type {{ i: number, v: number, s: number, mx: number, my: number } | null} */
  let g = null;
  K.region(x, y, w, h, { id, cursor: 'move', cmd: 'fm.value', args: { k, i: iB },
    tip: 'Operator ' + n + '\'s level across the keyboard: drag the line across for the break point, either side up and down for its depth',
    down: (mx, my) => { const i = Math.abs(mx - bx) <= 5 ? iB : mx < bx ? iL : iR; g = { i, v: fm[i], s: i === iB ? 0 : way(fm[a(i === iL ? 'L CURVE' : 'R CURVE')]), mx, my }; },
    move: (mx, my) => {
      if (!g) return; const top = F.MAX.FM6[g.i], merge = { merge: 'fmks:' + /** @type {KitDrag} */ (K.drag).t0 + ':' + g.i };
      const v = clamp(Math.round(g.i === iB ? g.v + (mx - g.mx) / gw * top : g.v + g.s * (g.my - my) / amp * top), 0, top);
      if (v !== fm[g.i]) C.exec('fm.value', { k, i: g.i, value: v }, merge);
    } });
}
/** @type {S88ScreenApi['fmPanel']} */
V.fmPanel = (op, k, x, y, w, h) => {
  const kind = op.type, fm = A.fmVoice(op), n = kind === 'FM6' ? 6 : 4, at = (/** @type {string} */ key) => A.fmG(kind, key), id = 'fm' + k + '.';
  const alg = fm[at('ALG')], Al = F.ALGS[kind][alg] || F.ALGS[kind][0], sel = clamp(U.fmOp || 1, 1, n), keys = U.fmView === 1;
  // (docs/HIG.md 6, 9) The pictures are the controls: an operator's envelope, its keyboard scaling, the pitch envelope
  // are dragged. Their numbers, the voice's LFO and sensitivities, the files and MIDI are under MORE (the fold 'fm').
  const more = K.isMore('fm');
  // ---- the voice, down the left: its name, the algorithm and its feedback, the diagram
  const lw = 196, lx = x, R = 18; let ly = y;
  K.button(id + 'name', lx, ly, lw, 18, { cmd: 'fm.name', args: { k }, label: F.name(kind, fm) || 'NO NAME', icon: null }); ly += R + 2;
  num(id + 'alg', k, kind, at('ALG'), lx, ly, lw / 2 - 2, { label: 'ALG', lw: 28 }); num(id + 'fb', k, kind, at('FB'), lx + lw / 2 + 2, ly, lw / 2 - 2, { label: 'FB', lw: 22 }); ly += R;
  const pitch = keys && kind === 'FM6', glob = kind === 'FM6' ? ['TRNSP', 'LFW', 'LFS', 'LFD', 'PMD', 'AMD', 'PMS', 'LKS', 'OKS'] : ['TRPS', 'LFW', 'LFS', 'LFD', 'PMD', 'AMD', 'PMS', 'AMS', 'SY'];
  const foot = more ? 42 : 0, left = y + h - foot - ly; // (what the column has under ALG and FB)
  const ph = pitch ? 44 : 0, under = more ? (pitch ? 4 * R + 4 : keys ? R + 4 : 0) + 4 * R : keys && !pitch ? R + 4 : 0;
  const dh = Math.min(more ? 104 : 160, left - under - (ph ? ph + 4 : 0) - 4);
  if (dh >= 40) { V.fmDiagram(kind, alg, lx, ly, lw, dh, sel); K.region(lx, ly, lw, dh, { id: id + 'diag', tip: 'Algorithm ' + (alg + 1) + ': the yellow operators are heard, the rest modulate them; the amber line is the feedback' }); ly += dh + 4; }
  if (pitch) { // the pitch envelope, drawn and dragged; its numbers under MORE
    envBox(op, k, 0, lx, ly, lw, ph); ly += ph + 4;
    if (more) { for (let j = 0; j < 4; j++) { num(id + 'pr' + j, k, kind, 126 + j, lx, ly, lw / 2 - 2, { label: 'R' + (j + 1), lw: 20 }); num(id + 'pl' + j, k, kind, 130 + j, lx + lw / 2 + 2, ly, lw / 2 - 2, { label: 'L' + (j + 1), lw: 20 }); ly += R; } ly += 4; }
  } else if (keys) { num(id + 'rev', k, kind, at('REV'), lx, ly, lw, { lw: 80 }); ly += R + 4; }
  if (more) {
    for (const key of glob) { if (ly + 16 > y + h - foot) break; num(id + key, k, kind, at(key), lx, ly, lw, { lw: 80 }); ly += R; }
    // the files and MIDI, two rows at the foot
    const fy = y + h - 38, fc = K.cols(lx, lw, ['1fr', '1fr', '1fr'], 2), sc = K.cols(lx, lw, ['1fr', '1fr'], 2);
    /** @type {[string, CommandArgs][]} */ ([['fm.export', { k }], ['fm.exportBank', { k }], ['fm.import', {}]]).forEach(([cmd, args], j) => K.button(id + 'f' + j, fc[j][0], fy, fc[j][1], 18, { cmd, args, font: 'small', iconSize: 12 }));
    K.button(id + 'send', sc[0][0], fy + 20, sc[0][1], 18, { cmd: 'fm.send', args: { k }, font: 'small', iconSize: 12 });
    K.button(id + 'listen', sc[1][0], fy + 20, sc[1][1], 18, { cmd: 'fm.listen', args: {}, font: 'small', iconSize: 12, on: !!U.fmListen });
  }
  // ---- the operators, a column each, operator 1 on the left
  const ox = x + lw + 8, ow = w - lw - 8;
  K.seg(id + 'view', ox, y, 210, 14, { items: [0, 1, 2].map(v => ({ cmd: 'fm.view', args: { v } })), idOf: v => id + 'view' + v, font: 'small' });
  K.more('fm', x + w - 54, y, 54, { tip: 'Every number of the voice: the envelopes\', the LFO, the files and MIDI' });
  if (U.fmView === 2) { V.fmBankPanel(ox, y + 22, ow, h - 22); return; }
  const cw = Math.floor((ow - (n - 1) * 4) / n), cy = y + 22;
  for (let j = 1; j <= n; j++) {
    const cx = ox + (j - 1) * (cw + 4), heard = Al.out.includes(j), a = (/** @type {string} */ key) => A.fmAt(kind, j, key), cid = id + 'o' + j + '.';
    K.button(cid + 'sel', cx, cy, cw, 18, { cmd: 'fm.op', args: { k, op: j }, label: j + (heard ? ' · HEARD' : ' · MOD'), icon: null, on: sel === j, col: heard ? 'amber' : 'g12', ink: 'ink', font: 'small' });
    let ry = cy + 22;
    const two = (/** @type {string} */ k1, /** @type {string} */ k2, /** @type {string} */ l1, /** @type {string} */ l2) => {
      num(cid + k1, k, kind, a(k1), cx, ry, cw / 2 - 1, { label: l1, lw: 20, bare: true }); num(cid + k2, k, kind, a(k2), cx + cw / 2 + 1, ry, cw / 2 - 1, { label: l2, lw: 20, bare: true }); ry += R; };
    const one = (/** @type {string} */ key, /** @type {string} */ label) => { num(cid + key, k, kind, a(key), cx, ry, cw, { label, lw: 44 }); ry += R; };
    if (!keys) {
      const rows = (kind === 'FM6' ? 5 : 6) + (more ? (kind === 'FM6' ? 4 : 3) : 0);
      const eh = Math.max(30, Math.min(more ? 56 : 120, h - 22 - 22 - rows * R - 6)); envBox(op, k, j, cx, ry, cw, eh); ry += eh + 4;
      K.slider(cid + 'lv', cx, ry + 1, cw, 14, Object.assign(C.bind('fm.value', { k, i: a('LEVEL') }), { label: 'LV', lw: 18, vw: 18, col: 'op' + kind })); ry += R;
      // its frequency: a ratio or hertz, as it reads; RATIO or FIXED beside it
      const fixed = !!fm[a('MODE')];
      K.label(cid + 'hz', cx + 2, ry + 8, cw - 44, F.freq(kind, fm, j), 'ink', 'small');
      K.button(cid + 'mode', cx + cw - 42, ry + 1, 42, 14, { cmd: 'fm.value', args: { k, i: a('MODE'), value: fixed ? 0 : 1 }, label: 'FIXED', icon: null, on: fixed, font: 'small', tip: fixed ? 'Back to a ratio of the key' : 'A fixed pitch in hertz' }); ry += R;
      one('COARSE', 'CRS'); one('FINE', 'FINE');
      if (kind === 'FM6') { one('DETUNE', 'DET'); if (more) { two('R1', 'L1', 'R1', 'L1'); two('R2', 'L2', 'R2', 'L2'); two('R3', 'L3', 'R3', 'L3'); two('R4', 'L4', 'R4', 'L4'); } }
      else { one('WAVE', 'WAVE'); one('DETUNE', 'DET'); if (more) { two('ATTACK', 'DECAY 1', 'AR', 'D1'); two('DECAY 2', 'RELEASE', 'D2', 'RR'); two('D1 LEVEL', 'EG SHIFT', 'DL', 'SH'); } }
    } else if (kind === 'FM6') { // its level across the keyboard, drawn and dragged; the break point's and the depths' numbers under MORE
      const rows = 5 + (more ? 3 : 0), sh = Math.max(30, Math.min(more ? 56 : 120, h - 22 - 22 - rows * R - 6)); scaleBox(k, j, fm, cx, ry, cw, sh); ry += sh + 4;
      one('L CURVE', 'L CRV'); one('R CURVE', 'R CRV'); one('VEL', 'VEL'); one('AMP MOD', 'AMS'); one('RATE KEY', 'RATE');
      if (more) { one('BREAK', 'BRK'); one('L DEPTH', 'L DPT'); one('R DEPTH', 'R DPT'); }
    }
    else { one('VEL', 'VEL'); one('AMP MOD', 'AMS'); one('RATE KEY', 'RATE'); one('LEVEL KEY', 'LVL K'); one('EG BIAS', 'BIAS'); one('RANGE', 'RANGE'); }
  }
};

// ======================================================================= the bank page
// the bank's name and kind, LOAD and SAVE; its 32 slots in four columns (the one picked lit); the picked slot's HEAR,
// SEND, UP, DOWN, NAME, STORE; then the performances that came with it
/** @type {S88ScreenApi['fmBankPanel']} */
V.fmBankPanel = (x, y, w, h) => {
  const c = C.ctx(), b = A.fmBankNow(c), sel = clamp(U.fmSlot | 0, 0, 31), id = 'fmb.';
  K.elide(id + 'name', x + 2, y + 8, w - 200, b.name + ' · ' + b.kind + ' · 32', 'ink', 'small');
  K.button(id + 'load', x + w - 196, y, 96, 14, { cmd: 'fm.import', args: {}, font: 'small', iconSize: 12 });
  K.button(id + 'save', x + w - 98, y, 98, 14, { cmd: 'fm.bankSave', args: {}, font: 'small', iconSize: 12 });
  const top = y + 20, rh = 14, cw = Math.floor((w - 3 * 4) / 4);
  for (let i = 0; i < 32; i++) {
    const cx = x + Math.floor(i / 8) * (cw + 4), cy = top + (i % 8) * (rh + 1);
    K.button(id + 's' + i, cx, cy, cw, rh, { cmd: 'fm.slot', args: { i }, icon: null, on: sel === i, font: 'small' });
  }
  const ay = top + 8 * (rh + 1) + 3, acts = /** @type {[string, CommandArgs][]} */ ([['fm.slotHear', { i: sel }], ['fm.slotSend', { i: sel }], ['fm.slotMove', { i: sel, d: -1 }], ['fm.slotMove', { i: sel, d: 1 }], ['fm.slotName', { i: sel }], ['fm.slotStore', { i: sel }]]);
  const aw = Math.floor((w - 5 * 4) / 6);
  acts.forEach(([cmd, args], j) => K.button(id + 'a' + j, x + j * (aw + 4), ay, aw, 14, { cmd, args, font: 'small', iconSize: 12 }));
  // the performances: each its name and its instruments' voices (a voice of this bank by its slot)
  let py = ay + 20;
  if (!b.perfs.length) return;
  K.label(id + 'perf', x + 2, py + 6, w - 4, 'PERFORMANCES · ' + b.perfs.length, 'g4', 'small'); py += 13;
  b.perfs.forEach((p, j) => {
    if (py + 12 > y + h) return;
    const used = Array.from({ length: F.PERF.INST }, (_, i) => F.inst(p.data, i)).filter(q => q.NOTES > 0);
    const names = used.map(q => { const n = q['VOICE HI'] ? -1 : q.VOICE; return n >= 0 && n < 32 ? F.name(b.kind, b.voices[n]) : 'VOICE ' + (q['VOICE HI'] * 128 + q.VOICE + 1); });
    K.elide(id + 'p' + j, x + 2, py + 6, w - 4, (p.name || 'PERFORMANCE') + ': ' + (names.join(', ') || 'NO INSTRUMENTS'), 'ink', 'small'); py += 13;
  });
};
})();
