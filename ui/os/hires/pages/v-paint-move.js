// STELLATE 88 page: VID's PAINT view, MOVE (docs/STELLATE88.md 43.18; os/app/paint-move.js is its model and commands):
// the panel (the ready-made moves four a row, the numbers two a row, the choices, DRAW THE MOVE) and, while it is open,
// the move over the canvas before it is drawn: the brush's outline at every step, its four corners put through the DVE's
// own projection (so an outline is where that step's pixels will go), the steps between dim, the first white and the
// last amber (orange when it comes to rest across the edge of TITLE SAFE, where a TV may cut it), a dot at each
// outline's first corner so its turns show, and the path of its handle. PLAY flips through the picture's frames at the
// video's frame rate. Added to v-paint.js's registries (V.paintPanels, V.paintOverlays).
(function () {
'use strict';
const M = window.S88, G = window.S88G, K = window.S88K, V = window.S88V, C = window.S88C;
const A = window.S88App, PT = A.paint, vid = A.vid, DV = window.S88Dve, MV = PT.move;
const SET = /** @type {Record<string, PaintMoveSetting>} */ ({}); for (const q of MV.SETTINGS) SET[q.key] = q;
// ======================================================================= the preview over the canvas
const PIC = { w: PT.W, h: PT.H, px: new Uint8Array(0) }; // (the projection asks only the picture's size)
// TITLE SAFE: the middle 80% (32 and 20 pixels in), where words are kept so every TV shows them
const SAFE = [Math.round(PT.W / 10), Math.round(PT.H / 10), PT.W - Math.round(PT.W / 10), PT.H - Math.round(PT.H / 10)];
// a line in picture pixels cut to a box (Liang and Barsky): its part inside, or null
/** @param {number[]} a @param {number[]} b @param {number[]} box @returns {number[] | null} */
const cut = (a, b, box) => {
  let t0 = 0, t1 = 1; const dx = b[0] - a[0], dy = b[1] - a[1];
  for (const [p, q] of [[-dx, a[0] - box[0]], [dx, box[2] - a[0]], [-dy, a[1] - box[1]], [dy, box[3] - a[1]]]) {
    if (p === 0) { if (q < 0) return null; continue; }
    const r = q / p; if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
  }
  return [a[0] + t0 * dx, a[1] + t0 * dy, a[0] + t1 * dx, a[1] + t1 * dy];
};
/** @type {PaintOverlay & { drawn: number }} */
const preview = { key: 'MOVE', drawn: 0,
  on: () => PT.ui().panel === 'MOVE' && !MV.playing,
  draw: v => {
    const st = MV.get(), P = MV.poses(MV.moveOf(st), st.to), br = PT.brush(), o = { eye: st.eye }, last = P.length - 1;
    const corners = [[-br.ox, -br.oy], [br.w - br.ox, -br.oy], [br.w - br.ox, br.h - br.oy], [-br.ox, br.h - br.oy]];
    const box = [v.zx - 1, v.zy - 1, v.zx + v.vw + 1, v.zy + v.vh + 1], scr = (/** @type {number} */ px, /** @type {number} */ py) => V.paintAt(v, [px, py]);
    const seg = (/** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {Colour} */ col) => { const q = cut(a, b, box); if (!q) return; const p0 = scr(q[0], q[1]), p1 = scr(q[2], q[3]); G.line(p0[0], p0[1], p1[0], p1[1], col, 1); };
    const far = (/** @type {number[] | null} */ p) => !p || Math.abs(p[0]) > 1 << 14 || Math.abs(p[1]) > 1 << 14; // (behind the eye, or at it)
    G.clip(v.x, v.y, v.w, v.h);
    // the perspective centre (the picture's middle), where a move into the distance goes; then the handle's path
    { const m = scr(PT.W >> 1, PT.H >> 1); G.fill(m[0] - 3, m[1], 7, 1, 'amberDk'); G.fill(m[0], m[1] - 3, 1, 7, 'amberDk'); }
    /** @type {number[] | null} */ let prev = null;
    for (const p of P) { const hp = DV.project(PIC, p, 0, 0, o); if (!far(hp) && prev) seg(prev, /** @type {number[]} */ (hp), 'amberDk'); prev = far(hp) ? null : hp; }
    // the outlines: the steps between, then the first and the last on top
    const order = P.map((_, k) => k).filter(k => k > 0 && k < last).concat(last > 0 ? [0, last] : [0]);
    let n = 0;
    for (const k of order) {
      const q = corners.map(([s, t]) => DV.project(PIC, P[k], s, t, o)); if (q.some(far)) continue;
      const c = /** @type {number[][]} */ (q), xs = c.map(p => p[0]), ys = c.map(p => p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), seen = x1 > 0 && y1 > 0 && x0 < PT.W && y0 < PT.H;
      const unsafe = seen && (x0 < SAFE[0] || y0 < SAFE[1] || x1 > SAFE[2] || y1 > SAFE[3]);
      const col = /** @type {Colour} */ (k === last ? (unsafe ? 'warn' : 'amber') : k === 0 ? 'white' : 'wellText');
      if (k === 0 || k === last) for (let i = 0; i < 4; ++i) seg([c[i][0] + 1 / v.scale, c[i][1] + 1 / v.scale], [c[(i + 1) & 3][0] + 1 / v.scale, c[(i + 1) & 3][1] + 1 / v.scale], 'black');
      for (let i = 0; i < 4; ++i) seg(c[i], c[(i + 1) & 3], col);
      if (c[0][0] >= v.zx && c[0][1] >= v.zy && c[0][0] < v.zx + v.vw && c[0][1] < v.zy + v.vh) { const d = scr(c[0][0], c[0][1]); G.fill(d[0] - 1, d[1] - 1, 3, 3, col); }
      n++;
    }
    G.unclip();
    preview.drawn = n;
  } };
V.paintOverlays.push(preview);
// ======================================================================= the panel
// a number's value as the bar shows it: TRAILS 64 is ALL, a RAMP below 2 is OFF, the STEPS with their time on the TV
/** @type {Record<string, (v: number) => string>} */
const FMT = { hold: v => v ? v + '  ' + (v / (vid.of(M.song).fps || 30)).toFixed(2) + 'S' : 'OFF', trails: v => v >= 64 ? 'ALL' : String(v), ramp: v => v < 2 ? 'OFF' : String(v), n: v => MV.get().still ? String(v) : v + '  ' + (v / (vid.of(M.song).fps || 30)).toFixed(2) + 'S' };
const EASE = [{ label: 'EVEN', tip: 'The steps evenly spaced' }, { label: 'IN', tip: 'Slow away, then quicker' }, { label: 'OUT', tip: 'Quick away, slowing to a stop' }, { label: 'BOTH', tip: 'Slow away, and slowing to a stop' }];
const WAY = [{ label: 'FROM HERE', tip: 'The move starts at HERE' }, { label: 'TO HERE', tip: 'The move backwards, landing at HERE' }];
const ROWS = [['x', 'y'], ['dx', 'dy'], ['dz', 'eye'], ['ax', 'ay'], ['az', 'n'], ['trails', 'hold'], ['ramp']];
V.paintPanels.MOVE = (x, y, w, h) => {
  const st = MV.get(), pre = MV.pre(), pitch = Math.max(12, Math.min(17, Math.floor((h + 3) / 11))), rh = pitch - 3;
  const half = K.cols(x, w, ['1fr', '1fr'], 4), four = K.cols(x, w, ['1fr', '1fr', '1fr', '1fr'], 2);
  let yy = y;
  // the ready-made moves
  MV.PRESETS.forEach((p, i) => K.button('pm.pre.' + p.key, four[i % 4][0], yy + Math.floor(i / 4) * pitch, four[i % 4][1], rh, { cmd: 'paint.move.preset', args: { value: i }, label: p.name, on: pre === i, font: 'small' }));
  yy += Math.ceil(MV.PRESETS.length / 4) * pitch;
  // the numbers
  for (const row of ROWS) {
    row.forEach((key, i) => { const q = SET[key], id = 'paint.move.' + q.id;
      K.bar('pm.' + q.id, half[i][0], yy, half[i][1], rh, Object.assign(C.bind(id, {}), { label: q.label, col: 'amber', fmt: FMT[key], set: K.onChange(C.bind(id, {})) })); });
    yy += pitch;
  }
  // the easing, CYCLIC and STILL
  const sw = K.cols(half[1][0], half[1][1], ['1fr', '1fr'], 2);
  K.seg('pm.ease', half[0][0], yy, half[0][1], rh, Object.assign(C.bind('paint.move.ease', {}), { opts: EASE, col: 'amber', ink: 'black', font: 'small' }));
  for (const [i, key] of /** @type {[number, string][]} */ ([[0, 'cyc'], [1, 'still']])) { const q = SET[key], on = !!st[key];
    K.button('pm.' + q.id, sw[i][0], yy, sw[i][1], rh, { cmd: 'paint.move.' + q.id, args: { value: on ? 0 : 1 }, label: q.label, on, col: 'amber', ink: 'black', font: 'small' }); }
  yy += pitch;
  // from or to HERE, the MOVE tool that puts it, PLAY, and DRAW THE MOVE
  const cs = K.cols(x, w, [120, 42, 40, '1fr'], 3);
  K.seg('pm.way', cs[0][0], yy, cs[0][1], rh, Object.assign(C.bind('paint.move.way', {}), { opts: WAY, col: 'amber', ink: 'black', font: 'small' }));
  K.button('pm.place', cs[1][0], yy, cs[1][1], rh, { cmd: 'paint.tool', args: { key: 'MOVE' }, label: 'PLACE', icon: undefined, col: 'amber', ink: 'black', font: 'small' });
  K.button('pm.play', cs[2][0], yy, cs[2][1], rh, { cmd: 'paint.move.play', args: {}, icon: undefined, col: 'amber', ink: 'black', font: 'small' });
  K.button('pm.draw', cs[3][0], yy, cs[3][1], rh, { cmd: 'paint.move.draw', args: {}, label: 'DRAW THE FLY', icon: undefined, primary: true, font: 'small' });
};
})();
