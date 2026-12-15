// STELLATE 88 system software: an effect's picture, one element of the kit (docs/PICTURES.md). K.picture(id, x, y, w, h, o)
// draws what an effect DOES, measured (S88Effect.probe runs the effect's own program on a test signal), and puts its
// handles on that drawing. Five kinds, by data, never drawing code an effect:
//   taps      level against time on the beat grid (an echo, a reverb, a gate): a stem a tap, shaded by its tone
//   response  gain against frequency, log (a filter, an EQ, a wah): the curve, 0 dB and the decades marked
//   transfer  output against input (a drive, a folder, a compressor): the curve over the line out = in
//   cycle     one period of a movement repeated along the beats (a tremolo, an autopan): left and right when they differ
//   field     a place in space, left to right against width (a pan, a doubler): the point and its spread
// o: { kind, data (the probe's), handles: [{ role, value (its knob's place 0..1), set(v, merge), label, text (the value
// said in units), unit, cmd, args, dir (-1: right is less), def }], col, beats (the window of taps and cycle), cmd and
// click (the glyph's), tip }.
// The handle: across, and width on a cycle, move along X; up, and width on a field, along Y: the one or two of them a
// point on the drawing, where the drawing shows them (the first repeat, the peak or the corner, the knee, the trough,
// the place). Shade (and a role left over) is a rail at the right edge. A drag moves each value by how far it went
// (the width or the height its whole range), Shift a tenth as fast; the drag's values are set once a frame, through
// the caller's set with the drag's merge key, so the drag is one undo step. The arrow keys move the handle pressed
// last (left and right along X, up and down along Y), Shift a tenth of a step. A double-click puts its values back
// (def). Sizes, simplified in steps, never shrunk (LADDER): under 40 px a glyph (a click its o.click); under 70 the
// picture without handles or text; above, the handles and their values said in units under the drawing, each whole
// or not at all. Pixel rules (docs/HIG.md 13, PIX): no alpha, one flat well behind it framed 1 px, what is read 2 px,
// a handle a 7 px square outlined 1 px dark and grabbed at least 13 px and 4 px past what is drawn. What a frame drew
// is read back from K.picture.state(id).m. Adds K.picture to window.S88K.
(function () {
'use strict';
const G = window.S88G, K = window.S88K;
const clamp = K.clamp;
/** @type {PictureKind[]} */
const KINDS = ['taps', 'response', 'transfer', 'cycle', 'field'];
// the pixel rules, in logical px
const PIX = { read: 2, guide: 1, handle: 7, grab: 13, reach: 4, rail: 15, band: 10, gap: 8 };
const LADDER = { glyph: 40, face: 70 };
const IN = Math.floor(PIX.grab / 2) + 1; // (the drawing's inset: a handle at its edge grabbed inside the frame)
/** @type {Record<string, Colour>} */
const LIGHT = { select: 'selectHi', amber: 'sel', plus: 'ok', play: 'ok', g9: 'g12', opOSC: 't4l', opTABLE: 't2l', opFM: 't0l', opPD: 't6l', opVOICE: 't7l' };
/** @param {Colour} c @returns {Colour} */
const light = c => LIGHT[c] || (/^t\d$/.test(c) ? /** @type {Colour} */ (c + 'l') : 'wellHi');
/** @param {Colour} c @returns {Colour} */
const dark = c => /^t\d$/.test(c) ? /** @type {Colour} */ (c + 'd') : 'wellBar';
/** a tap's colour by its tone: dark, the picture's own, light @param {Colour} c @param {number} tone */
const shade = (c, tone) => tone < 0.4 ? dark(c) : tone < 0.75 ? c : light(c);
/** @type {Record<string, PictureState>} */
const ST = {};
/** what is set where: X (across; width on a cycle), Y (up; width on a field), the rails (shade, and any left over) @param {PictureKind} kind @param {PictureHandleDesc[]} hs */
const placeOf = (kind, hs) => {
  const by = (/** @type {string} */ r) => hs.find(q => q.role === r) || null;
  const x = kind === 'field' ? by('across') : by('across') || by('width'), y = by('up') || (kind === 'field' ? by('width') : null);
  return { x, y, rails: hs.filter(q => q !== x && q !== y) };
};

/** @param {string} id @param {number} x @param {number} y @param {number} w @param {number} h @param {PictureDesc} o */
function picture(id, x, y, w, h, o) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  const kind = KINDS.includes(o.kind) ? o.kind : 'taps', col = o.col || (K.own && K.own !== 'select' ? K.own : 'select'), hs = o.handles || [];
  const st = ST[id] = ST[id] || { sel: 0, pend: null };
  const s = Math.min(w, h), step = s < LADDER.glyph ? 'glyph' : s < LADDER.face ? 'face' : 'full';
  st.m = { step, read: 0, guide: 0, handle: 0, grab: 0, texts: 0 };
  // the values a drag moved since the last frame, set once now (the drag's merge key: one undo step)
  st.hs = hs; flush(st, hs);
  G.fill(x, y, w, h, 'well'); G.frame(x, y, w, h, K.focus === id ? 'amber' : 'wellLine2');
  const d = o.data && o.data.kind === kind ? o.data : null;
  if (step === 'glyph') {
    draw(kind, d, { x: x + 2, y: y + 2, w: w - 4, h: h - 4 }, col, 1, o, st);
    if (o.click) K.region(x, y, w, h, { id, cursor: 'finger', cmd: o.cmd, tip: o.tip || 'Open the picture', click: o.click });
    return;
  }
  const full = step === 'full' && hs.length > 0, place = placeOf(kind, hs), rails = full ? place.rails : [];
  const band = full ? PIX.band : 0, rw = rails.length * PIX.rail;
  // the drawing's box: inside the frame, the rails at its right, the words under it
  const r = { x: x + IN, y: y + IN, w: w - 2 * IN - rw, h: h - 2 * IN - band }; // (a handle's grab stays inside the frame, and off the words)
  const at = draw(kind, d, r, col, PIX.read, o, st);
  if (!full) { if (o.click) K.region(x, y, w, h, { id, cursor: 'finger', cmd: o.cmd, tip: o.tip || 'Open the picture', click: o.click }); return; }
  K.keyFor[id] = { hits: K.hits, fn: e => keys(e, st, place, hs) };
  // the point: X and Y where the drawing shows them, else where the values are
  if (place.x || place.y) {
    const fx = at ? at[0] : place.x ? place.x.value : 0.5, fy = at ? at[1] : place.y ? place.y.value : 0.5;
    const px = Math.round(r.x + clamp(fx, 0, 1) * (r.w - 1)), py = Math.round(r.y + (1 - clamp(fy, 0, 1)) * (r.h - 1));
    handle(id + '.pt', px, py, [place.x, place.y], r.w, r.h, col, st, 0, hs, o);
  }
  // the rails: a value up and down the right edge
  rails.forEach((q, i) => {
    const rx = x + w - IN - (rails.length - i - 1) * PIX.rail, ry0 = r.y, ry1 = r.y + r.h - 1;
    G.fill(rx, ry0, 1, ry1 - ry0 + 1, 'wellLine2'); ++st.m.guide;
    if (q.role === 'shade') [0.2, 0.6, 0.9].forEach((t, j) => G.fill(rx - 3, Math.round(ry1 - (j + 0.5) / 3 * (ry1 - ry0)) - 1, 2, 3, shade(col, t))); // (dark to light, low to high)
    handle(id + '.' + q.role, rx, Math.round(ry1 - clamp(q.value, 0, 1) * (ry1 - ry0)), [null, q], r.w, r.h, col, st, i + 1, hs, o);
  });
  // the values, said in units under the drawing: each whole or not at all
  let tx = x + IN; const ty = y + h - 1 - PIX.band / 2;
  for (const q of [place.x, place.y, ...rails]) {
    if (!q) continue;
    const words = (q.label ? q.label + ' ' : '') + (q.text != null ? q.text : Math.round(q.value * 100) + (q.unit || '%')), tw = Math.ceil(G.tw(words, 'small'));
    if (tx + tw > x + w - IN) break;
    G.text(tx, ty, words, 'wellText', 'small'); ++st.m.texts; tx += tw + PIX.gap;
  }
}

/** the drawing of one kind in r, what is read wd px; returns where its handle stands (0..1 across and up) or null
 * @param {PictureKind} kind @param {PictureData | null} d @param {Rect} r @param {Colour} col @param {number} wd @param {PictureDesc} o @param {PictureState} st @returns {number[] | null} */
function draw(kind, d, r, col, wd, o, st) {
  if (r.w < 4 || r.h < 4) return null;
  const X = (/** @type {number} */ f) => r.x + clamp(f, 0, 1) * (r.w - 1), Y = (/** @type {number} */ f) => r.y + (1 - clamp(f, 0, 1)) * (r.h - 1);
  const guideX = (/** @type {number} */ f, /** @type {Colour} */ c) => { G.fill(Math.round(X(f)), r.y, 1, r.h, c); ++st.m.guide; };
  const guideY = (/** @type {number} */ f, /** @type {Colour} */ c) => { G.fill(r.x, Math.round(Y(f)), r.w, 1, c); ++st.m.guide; };
  const curve = (/** @type {number[][]} */ pts, /** @type {Colour} */ c) => { if (pts.length > 1) { G.poly(pts.map(p => [X(p[0]), Y(p[1])]), c, wd); st.m.read = Math.max(st.m.read, wd); } };
  const big = wd > 1; // (grids only when there is room for them)
  if (kind === 'taps') {
    const B = Math.max(1, Math.round(o.beats || (d && d.beats) || 4)), taps = d ? d.taps : [], top = Math.max(1, ...taps.map(q => q.level));
    if (big) for (let b = 1; b < B; ++b) guideX(b / B, 'wellLine');
    if (d && big && d.env && d.env.length) { const n = d.env.length, span = d.beats / B; G.poly(d.env.map((v, i) => [X(i / (n - 1) * span), Y(v / top)]), 'wellLine2', 1); ++st.m.guide; }
    for (const q of taps) { if (q.t > B) continue; const tx = Math.round(X(q.t / B)), ty = Math.round(Y(q.level / top)), b = Math.round(Y(0)); G.fill(tx - (wd > 1 ? 1 : 0), ty, wd, b - ty + 1, shade(col, q.tone)); st.m.read = Math.max(st.m.read, wd); }
    const main = taps.find(q => q.t > 0.02 && q.t <= B) || taps[0];
    return main ? [main.t / B, main.level / top] : null;
  }
  if (kind === 'response') {
    const lo = -48, hi = d ? Math.max(12, Math.ceil(Math.max(...d.db) / 6) * 6) : 12, f = (/** @type {number} */ db) => (db - lo) / (hi - lo);
    const h0 = d ? d.hz[0] : 20, h1 = d ? d.hz[d.hz.length - 1] : 20000, lx = (/** @type {number} */ hz) => Math.log(hz / h0) / Math.log(h1 / h0);
    if (big) { for (const dec of [100, 1000, 10000]) if (dec > h0 && dec < h1) guideX(lx(dec), 'wellLine'); guideY(f(0), 'wellLine2'); }
    if (!d) return null;
    curve(d.hz.map((hz, i) => [lx(hz), f(d.db[i])]), col);
    const n = d.db.length, top = Math.max(...d.db), edge = Math.max(d.db[0], d.db[n - 1]), k = d.db.indexOf(top);
    let i = k; // (a peak that stands out; else the corner, 3 dB down from the flat side)
    if (!(top > edge + 1 && k > 0 && k < n - 1)) { const falls = d.db[0] >= d.db[n - 1]; i = falls ? d.db.findIndex(v => v < d.db[0] - 3) : n - 1 - d.db.slice().reverse().findIndex(v => v < d.db[n - 1] - 3); if (i < 0 || i >= n) i = n >> 1; }
    return [lx(d.hz[i]), f(d.db[i])];
  }
  if (kind === 'transfer') {
    const m = d ? Math.max(1, ...d.y.map(Math.abs)) : 1, fy = (/** @type {number} */ v) => 0.5 + v / m / 2;
    if (big) { guideX(0.5, 'wellLine2'); guideY(0.5, 'wellLine2'); G.line(X(0), Y(fy(-1)), X(1), Y(fy(1)), 'wellLine', 1); ++st.m.guide; }
    if (!d) return null;
    curve(d.x.map((v, i) => [(v + 1) / 2, fy(d.y[i])]), col);
    let k = 48, bend = 0; // (the knee: where the curve bends most, on the rising half)
    for (let i = 33; i < d.y.length - 1; ++i) { const b = Math.abs(d.y[i + 1] - 2 * d.y[i] + d.y[i - 1]); if (b > bend + 1e-4) { bend = b; k = i; } }
    return [(d.x[k] + 1) / 2, fy(d.y[k])];
  }
  if (kind === 'cycle') {
    const B = Math.max(1, Math.round(o.beats || 4)), P = d && d.beats > 0 ? d.beats : 1;
    if (big) for (let b = 1; b < B; ++b) guideX(b / B, 'wellLine');
    if (!d) return null;
    const top = Math.max(1, ...d.left, ...d.right), n = Math.max(16, Math.min(512, Math.round(r.w / 2)));
    const at = (/** @type {number[]} */ g, /** @type {number} */ t) => { const q = ((t % P) + P) % P / P * g.length, a = Math.floor(q) % g.length, b = (a + 1) % g.length, fr = q - Math.floor(q); return g[a] * (1 - fr) + g[b] * fr; };
    const line = (/** @type {number[]} */ g) => Array.from({ length: n + 1 }, (_, i) => [i / n, at(g, i / n * B) / top]);
    const two = d.left.some((v, i) => Math.abs(v - d.right[i]) > 0.05);
    if (two) { curve(line(d.right), light(col)); curve(line(d.left), col); } else curve(line(d.gain), col);
    if (big && P < B) guideX(P / B, 'wellText'); // (where the first period ends)
    const g = two ? d.left : d.gain, lo = Math.min(...g), k = g.indexOf(lo);
    return [Math.min(1, k / g.length * P / B), lo / top];
  }
  // field: left to right, and up the width; the place a 2 px span as wide as it spreads
  if (big) { guideX(0.5, 'wellLine2'); guideY(0, 'wellLine'); }
  if (!d) return null;
  const fx = (d.pan + 1) / 2, fy = d.width, half = Math.max(0.01, d.width / 2);
  const yy = Math.round(Y(fy)); G.fill(Math.round(X(fx - half)), yy - (wd > 1 ? 1 : 0), Math.max(1, Math.round(X(fx + half) - X(fx - half))), wd, col); st.m.read = Math.max(st.m.read, wd);
  return [fx, fy];
}

/** a handle: a 7 px square outlined, grabbed 13 px at least; it moves its X and Y values by how far it is dragged
 * @param {string} hid @param {number} px @param {number} py @param {(PictureHandleDesc | null)[]} xy @param {number} sw the width its range spans @param {number} sh the height
 * @param {Colour} col @param {PictureState} st @param {number} n which handle (the keys move the one pressed last) @param {PictureHandleDesc[]} hs @param {PictureDesc} o */
function handle(hid, px, py, xy, sw, sh, col, st, n, hs, o) {
  const [qx, qy] = xy, hv = K.isHover(hid) || K.isDrag(hid), s = PIX.handle, g = Math.max(PIX.grab, s + 2 * PIX.reach), o2 = Math.floor(g / 2), id = hid.slice(0, hid.lastIndexOf('.'));
  G.fill(px - Math.floor(s / 2) - 1, py - Math.floor(s / 2) - 1, s + 2, s + 2, 'black'); G.fill(px - Math.floor(s / 2), py - Math.floor(s / 2), s, s, hv ? 'white' : light(col));
  st.m.handle = s; if (!st.m.grab || g < st.m.grab) st.m.grab = g;
  const both = [qx, qy].filter(Boolean), names = both.map(q => (q.label || q.role) + ' ' + (q === qx ? 'across' : 'up'));
  const cmds = both.map(q => q.cmd).filter(Boolean);
  K.region(px - o2, py - o2, g, g, { id: hid, focus: id, float: true, cursor: 'hand', cmd: cmds[0], cmds: cmds.length > 1 ? cmds : undefined, args: (qx || qy || {}).args,
    tip: (o.tip && hs.length === 1 ? o.tip : 'Drag: ' + names.join(', ')).slice(0, 80),
    down: () => { st.sel = n; st.from = both.map(q => q.value); st.at = [K.mouse.x, K.mouse.y]; st.k = K.mouse.shift ? 0.1 : 1; st.mg = K.drag ? 'picture:' + id + ':' + K.drag.t0 : undefined; },
    move: (/** @type {number} */ mx, /** @type {number} */ my, /** @type {number} */ _dx, /** @type {number} */ _dy, /** @type {any} */ e) => {
      if (!st.at || !st.from) return;
      const k = e && e.shiftKey ? 0.1 : 1; // (Shift: a tenth as fast, from where it went down or up)
      if (k !== st.k) { st.from = both.map((q, i) => pendOr(st, q, /** @type {number[]} */ (st.from)[i])); st.at = [mx, my]; st.k = k; }
      const at = st.at, from = st.from;
      both.forEach((q, i) => { const dv = q === qx ? (mx - at[0]) / Math.max(1, sw) : (at[1] - my) / Math.max(1, sh); queue(st, q, from[i] + dv * k * (q.dir === -1 ? -1 : 1)); });
    },
    up: () => { flush(st, st.hs || hs); st.at = st.from = null; },
    dbl: both.every(q => q.def != null) ? () => both.forEach(q => q.set(/** @type {number} */ (q.def))) : null });
}
/** @param {PictureState} st @param {PictureHandleDesc} q @param {number} v */
const pendOr = (st, q, v) => st.pend && st.pend.has(q.role) ? /** @type {number} */ (st.pend.get(q.role)) : v;
/** @param {PictureState} st @param {PictureHandleDesc} q @param {number} v */
const queue = (st, q, v) => { (st.pend = st.pend || new Map()).set(q.role, clamp(v, 0, 1)); };
/** the values queued since the last frame, set: once a frame each, the drag's merge key @param {PictureState} st @param {PictureHandleDesc[]} hs */
function flush(st, hs) {
  const p = st.pend; st.pend = null; if (!p) return;
  for (const q of hs) if (p.has(q.role)) { const v = /** @type {number} */ (p.get(q.role)); if (Math.abs(v - q.value) > 1e-9) q.set(v, st.mg); }
}
/** the arrow keys: the handle pressed last, a step (Shift a tenth) @param {KeyInfo} e @param {PictureState} st @param {ReturnType<typeof placeOf>} place @param {PictureHandleDesc[]} hs */
function keys(e, st, place, hs) {
  const k = e.key, step = e.shiftKey ? 0.001 : 0.01, pt = place.x || place.y ? 1 : 0;
  const on = st.sel < pt ? { x: place.x, y: place.y } : { x: null, y: place.rails[st.sel - pt] || null };
  const q = k === 'ArrowLeft' || k === 'ArrowRight' ? on.x : k === 'ArrowUp' || k === 'ArrowDown' ? on.y : null;
  if (!q || !hs.includes(q)) return false;
  const dir = (k === 'ArrowRight' || k === 'ArrowUp' ? 1 : -1) * (q.dir === -1 ? -1 : 1), v = clamp(q.value + dir * step, 0, 1);
  if (v !== q.value) q.set(v);
  return true;
}

const kit = /** @type {PictureKit} */ (/** @type {unknown} */ (picture));
kit.KINDS = KINDS; kit.PIX = PIX; kit.LADDER = LADDER;
kit.state = id => ST[id];
K.picture = kit;
})();
