// STELLATE 88 system software: the toolkit's smart controls (docs/HIG.md). A page names commands; these draw them.
//   K.control  the right element for a command, from the command itself (C.describe): an action a button, a switch a
//              lit button, up to three choices segments and more a pick, a counted number a field, any other a bar
//   K.form     rows of them, laid out: a panel is a list of command names (HIG 12)
//   K.more     a panel's fold: what you set once a song, out of the way until asked for (HIG 6)
//   K.xy       two values turned together, as one point
//   K.radar    one instrument's settings as one shape: a spoke each, a corner dragged along it (a modelled kind's)
// Every handle of a shape is the command's own bound control (C.bind): its tip, its range, its ghost, the M and L
// badges, and a right-click's MODULATE and AUTOMATE. Adds to window.S88K.
(function () {
'use strict';
const G = window.S88G, K = window.S88K;
const C = () => window.S88C, U = () => window.S88State.U;
const clamp = K.clamp;

// ======================================================================= a source to drag (HIG 10)
// K.source(id, x, y, w, h, o): a chip that stands for something that moves values (an LFO, an envelope). Drag it onto
// any control that can be moved (a region with a dest) and o.drop(dest) runs; a click runs o.click. While it is
// dragged a line follows the pointer, green over a control that will take it. o.on: lit (it moves something now).
// o.lays: a path (K.paths): a cube's region that takes one (its lay, { k }) is a place to drop it too, first.
K.source = (id, x, y, w, h, o) => {
  const drag = K.isDrag(id), hv = K.isHover(id), d = K.drag, far = drag && d && d.moved;
  G.fill(x, y, w, h, o.on ? (o.col || 't3') : hv || drag ? 'g13' : 'g12'); G.frame(x, y, w, h, hv || drag ? 'white' : 'g5');
  const aw = (o.art || o.pic) && w >= 40 ? o.picW || 14 : 0; // (its shape, in small: docs/HIG.md 9; or its own picture, o.pic, o.picW wide: a CUBE LFO's cube, a path's)
  if (aw && o.pic) o.pic(x + 2, y + 1, aw - 2, h - 2); else if (aw && o.art) G.waveArt(o.art, x + 2, y + 2, aw - 2, h - 4, 'ink');
  K.elide(id + '.l', x + 3 + aw, y + h / 2, w - 6 - aw, o.label, 'ink', 'small');
  if (far) { const m = K.mouse, ok = !!K.dropDest; G.line(x + w / 2, y + h / 2, m.x, m.y, ok ? 'plus' : 'white', 2); G.fill(m.x - 3, m.y - 3, 7, 7, 'black'); G.fill(m.x - 2, m.y - 2, 5, 5, ok ? 'plus' : 'white'); }
  K.region(x, y, w, h, { id, cursor: 'hand', cmds: o.cmds, tip: o.tip,
    move: (/** @type {number} */ mx, /** @type {number} */ my) => { const t = K.find(mx, my); K.dropDest = o.drop && t && t.id !== id ? (o.lays && t.lay) || t.dest || null : null; },
    up: (/** @type {number} */ mx, /** @type {number} */ my, /** @type {any} */ dd) => { const t = K.find(mx, my), dest = t && t.id !== id ? (o.lays && t.lay) || t.dest : null; K.dropDest = null; if (dd && dd.moved) { if (dest && o.drop) o.drop(dest); } else if (o.click) o.click(); } });
};

// ======================================================================= the fold
// K.more(id, x, y, w): a small flat button, MORE or LESS, that opens and shuts the fold `id` (the command view.more;
// kept in U.more, remembered). Returns whether it is open.
K.isMore = id => !!(U().more && U().more[id]);
K.more = (id, x, y, w, o = {}) => {
  const open = K.isMore(id);
  K.button('more.' + id, x, y, w, 14, { cmd: 'view.more', args: { id }, label: open ? (o.less || 'LESS') : (o.label || 'MORE'), icon: null, font: 'small', flat: true, face: o.face || 'faceLo', inkOff: 'white', on: false,
    tip: open ? 'Fold these away' : (o.tip || 'Show what is set less often') });
  return open;
};

// ======================================================================= a moving picture, in small (HIG 9)
// K.tiny(x, y, w, h, fn): a well with fn(place 0..1, seconds) -> -1..1 drawn across it, now. It moves as the clock
// does; where the person asks for less motion (prefers-reduced-motion) it stands still. K.still says so (every moving
// picture of the kit reads it: K.tiny, K.cube).
K.still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
K.tiny = (x, y, w, h, fn, col) => { const t = K.still ? 0 : K.now() / 1000; G.well(x, y, w, h); G.waveArt((/** @type {number} */ p) => fn(p, t), x + 2, y + 2, w - 4, h - 4, col || 'wellText'); };

// ======================================================================= the control a command is
// o: the control's own options over the command's (label, w, lw, as: 'bar' | 'field' | 'pick' | 'seg' to say which).
/** @param {any} b a bound number @returns {boolean} a number you set by counting (a field), not one you sweep (a bar) */
const counted = b => { const step = b.step || 1, n = (b.max - b.min) / step; return n <= 48; };
K.control = (id, x, y, w, h, cmd, args = {}, /** @type {any} */ o = {}) => {
  const c = C(), d = c.describe(cmd, args);
  if (d.kind === 'action' || d.kind === 'ask' || d.kind === 'toggle') return K.button(id, x, y, w, h, Object.assign({ cmd, args }, o));
  const b = /** @type {any} */ (c.bind(cmd, args));
  // what the setting does, moving, at the control's right end (docs/HIG.md 9)
  if (b.art && o.art !== false && w >= 96) { const aw = 30; K.tiny(x + w - aw, y, aw, h, b.art, b.disabled ? 'wellDim' : undefined); w -= aw + 2; }
  const label = o.label !== undefined ? o.label : (typeof d.short === 'string' && d.short ? d.short : typeof b.label === 'string' ? b.label : d.label);
  if (d.kind === 'text') return K.textField(id, x, y, w, h, Object.assign(b, o));
  if (d.kind === 'choice') {
    const opts = b.opts || d.opts || [], names = opts.map((/** @type {any} */ q) => q && typeof q === 'object' ? q.label : String(q));
    const lw = label ? K.labelW(x, w, label, o.lw) : o.lw != null ? o.lw : 0, each = (w - lw) / Math.max(1, names.length);
    const seg = o.as ? o.as === 'seg' : names.length <= 3 && names.every((/** @type {string} */ n) => G.tw(n, 'small') <= each - 6);
    if (!seg) return K.pick(id, x, y, w, h, Object.assign(b, { label, opts }, o));
    if (label) K.label(id + '.l', x, y + h / 2, lw - 4, label, b.disabled ? K.GHOST.ink : 'ink');
    return K.seg(id, x + lw, y, w - lw, h, Object.assign(b, { opts: names, font: 'small' }, o, { label: undefined }));
  }
  const field = o.as ? o.as === 'field' : counted(b);
  if (field) return K.field(id, x, y, w, h, Object.assign(b, { label }, o));
  return K.bar(id, x, y, w, h, Object.assign(b, { label, set: K.onChange(b), kind: 'slider' }, o));
};

// ======================================================================= rows of controls
// K.form(id, r, rows, o): each row a list of cells side by side (or one cell), K.ROW apart; returns the y after the
// last. A cell: 'cmd' | { cmd, args, w, label, as, ... } (w: K.cols' spec, '1fr' or pixels) | { head: 'A CAPTION' }
// | { radar: [cells] } (read for a face written before: its cells drawn as bars, rows of four ahead of the row's
// other cells) | { xy: [cell, cell], title, h } | { more: 'id', rows: [...], label } (a fold: its
// rows show when it is open) | { gap: px }. o.args: arguments offered to every command (each takes the ones it
// declares: { t, k }); o.lw: the width of a field's or a pick's name; o.h: a control's height (K.H). o.tags: what is
// true now ({ drum: true }); a cell with for: 'drum' (or '!drum') is there only then (docs/HIG.md 8: absent, not a ghost).
// o.grid: the rows of a list share their columns (as many as its widest row has; a shorter row's cells in the first
// of them), so the cells' left edges line up down the rows (docs/HIG.md 2, tabular).
// A cell's id is the form's, a dot, and the cell's id, else its key argument, else its command.
/** @param {any} cell @param {any} o */
const argsFor = (cell, o) => {
  if (cell.args) return cell.args;
  const spec = C().get(cell.cmd), want = (spec && spec.args) || {}, from = o.args || {}, out = /** @type {Record<string, unknown>} */ ({});
  for (const k of Object.keys(want)) if (k !== 'value' && k in from) out[k] = from[k];
  return out;
};
const cellOf = (/** @type {any} */ x) => typeof x === 'string' ? { cmd: x } : x;
// a row's cells
const cellsOf = (/** @type {any} */ row0) => (Array.isArray(row0) ? row0 : [row0]).map(cellOf);
/** the rows with a radar's settings taken out as rows of four bars, ahead of the rest of their row (docs/archive/2026-12-22/PICTURES-SURVEY.md:
 * the radar edits nothing now) @param {any[]} list */
const unradar = list => list.flatMap((/** @type {any} */ row0) => {
  const row = cellsOf(row0), radar = row.filter((/** @type {any} */ c) => c && Array.isArray(c.radar)).flatMap((/** @type {any} */ c) => c.radar.map(cellOf));
  if (!radar.length) return [row0];
  const rest = row.filter((/** @type {any} */ c) => !(c && Array.isArray(c.radar)));
  return [...Array.from({ length: Math.ceil(radar.length / 4) }, (_, i) => radar.slice(4 * i, 4 * i + 4)), ...(rest.length ? [rest] : [])];
});
/** a shorter row's cells on a shared grid: each starts on a column; the columns left over widen its choices, the
 * fewest first (their segments want the room), else its last cell @param {any[]} row @param {number[][]} grid the columns [x, w] @param {any} o @returns {number[][]} */
const spans = (row, grid, o) => {
  const opts = (/** @type {any} */ c) => { const d = C().describe(c.cmd, argsFor(c, o)); if (d.kind !== 'choice') return 0; const b = /** @type {any} */ (C().bind(c.cmd, argsFor(c, o))); return ((b && b.opts) || d.opts || []).length || 99; };
  const n = row.map(() => 1), few = row.map((/** @type {any} */ c, i) => [opts(c), i]).filter(q => q[0] > 0).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(q => q[1]); // (the fewest choices first: they are the segments)
  const to = few.length ? few : [row.length - 1];
  for (let left = grid.length - row.length, j = 0; left > 0; --left, ++j) ++n[to[j % to.length]];
  let at = 0;
  return n.map(k => { const a = grid[at], b = grid[at + k - 1]; at += k; return [a[0], b[0] + b[1] - a[0]]; });
};
/** is this cell there now? @param {any} o */
const here = o => (/** @type {any} */ c) => { const f = c && c.for; if (!f) return true; const not = f[0] === '!', tag = not ? f.slice(1) : f; return !!((o.tags || {})[tag]) !== not; };
/** a cell's own id @param {any} c @param {number} [n] */
K.cellId = (c, n = 0) => c.id || (c.args && typeof c.args.key === 'string' ? c.args.key : c.cmd) || (c.xy ? 'xy' : 'c') + n;
K.form = (id, r, rows, o = {}) => {
  const h = o.h || K.H, gap = o.gap != null ? o.gap : 6;
  let y = r.y, n = 0;
  const walk = (/** @type {any[]} */ list0) => {
    const list = unradar(list0), plain = (/** @type {any[]} */ row) => row.every(c => c && c.cmd && c.w == null && !c.xy);
    const cols = o.grid ? Math.max(0, ...list.map(r0 => cellsOf(r0).filter(here(o))).filter(plain).map(row => row.length)) : 0;
    for (const row0 of list) {
      const row = cellsOf(row0).filter(here(o)), first = row[0];
      if (!first) continue;
      if (first.gap) { y += first.gap; continue; }
      if (first.head != null) { K.section(r.x, y + 2, r.w, String(first.head), o.headCol || 'g4'); y += 14; continue; }
      if (first.more) { const open = K.more(String(first.more), r.x, y + 2, r.w, { label: first.label, tip: first.tip }); y += 20; if (open) walk(first.rows || []); continue; }
      const rh = Math.max(...row.map((/** @type {any} */ c) => c.h || h)), cs = cols > row.length && plain(row) ? spans(row, K.cols(r.x, r.w, Array(cols).fill('1fr'), gap), o) : K.cols(r.x, r.w, row.map((/** @type {any} */ c) => c.w || '1fr'), gap);
      row.forEach((/** @type {any} */ c, i) => {
        const cid = id + '.' + K.cellId(c, n), cx = cs[i][0], cw = cs[i][1]; ++n;
        if (c.xy) { const [a, b] = c.xy.map(cellOf).map((/** @type {any} */ q) => Object.assign(C().bind(q.cmd, argsFor(q, o)), q.label ? { label: q.label } : {})); K.xy(cid, cx, y, cw, rh, a, b, { title: c.title, col: c.col }); }
        else if (c.text != null) K.elide(cid, cx, y + rh / 2, cw, String(c.text), c.col || 'g4', 'small');
        else if (c.cmd && C().get(c.cmd)) { const { cmd, args, w, id: _i, h: _h, for: _f, ...own } = c; K.control(cid, cx, y + (rh - (c.h || h)) / 2, cw, c.h || h, cmd, argsFor(c, o), Object.assign(o.lw && !own.lw ? { lw: o.lw } : {}, own)); }
      });
      y += Math.max(K.ROW, rh + 4);
    }
  };
  walk(rows);
  return y;
};
/** the height K.form's rows take, without drawing (a panel sized to its form) @param {any[]} rows @param {any} [o] */
K.formHeight = (rows, o = {}) => {
  const h = o.h || K.H; let t = 0;
  const walk = (/** @type {any[]} */ list) => { for (const row0 of unradar(list)) { const row = cellsOf(row0).filter(here(o)), f = row[0];
    if (!f) continue;
    if (f.gap) t += f.gap; else if (f.head != null) t += 14; else if (f.more) { t += 20; if (K.isMore(String(f.more))) walk(f.rows || []); } else t += Math.max(K.ROW, Math.max(...row.map((/** @type {any} */ c) => c.h || h)) + 4); } };
  walk(rows); return t;
};

// ======================================================================= the radar: one instrument's settings as a shape
// K.radar(id, x, y, w, h, spokes, o): the settings of one modelled instrument (a kind's fields, M.KINDS: spec 57) as one
// shape in a well, a spoke each, clockwise from the top. Its outline is the sound at a glance, and the dotted outline
// under it (a spoke's ghost) is the shape it was loaded as, so a change shows. Each corner is the setting's own bound
// control (C.bind): drag it along its spoke (the value the pointer is at; shift a fine drag; K.pointHands, as a bar), a
// press anywhere in the well takes the nearest spoke, the wheel steps it, a double-click resets it, a right-click offers
// MODULATE and AUTOMATE. A click on a name types its value; with the radar pressed last, the arrows choose a spoke and
// step it, Enter types it. The spoke in hand shows its value where its name was (K.bar does so by touch). A route that
// moves a setting draws the reach of its movement on its spoke, in the M badge's cyan, and the M beside its name.
// The ladder (HIG 9): fewer than three spokes, or a box whose names would not fit round a shape at least
// RADAR.minR across (K.radarFits), and it draws its spokes as bars, two a row, K.ROW apart, with the same hands.
// spoke: a bound number (get, set, min, max, def, step, fmt, dest, cmd, args, tip) and { id, label, ghost: the value
// the dotted outline has, mod: [lo, hi] the reach of what moves it }. o: { col: the shape's colour, tip, still: drawn
// with no hands (LO-RES's picture) }.
const RADAR = { minR: 22, pad: 4, lh: 12, r0: 5 };
/** @type {Record<string, { sel: number }>} */
const radarState = {};
/** the widest a spoke's name or its value can be @param {any} sp */
const spokeW = sp => Math.ceil(Math.max(G.tw(String(sp.label || ''), 'small'), ...[sp.min, sp.max, sp.def != null ? sp.def : sp.min].map(v => G.tw(sp.fmt ? sp.fmt(v) : String(Math.round(v)), 'small')))) + 4;
/** the shape's geometry in the box: its centre, its radii across and up (an ellipse where the box is wide: a card is
 * wider than it is tall), each spoke's direction and length, and each name's place; the largest that fits with no
 * name over another or out of the box, or null when none does (kept by the box and the names: it is sought once)
 * @param {any[]} spokes @param {number} x @param {number} y @param {number} w @param {number} h */
const radarGeom = (spokes, x, y, w, h) => {
  const n = spokes.length; if (n < 3) return null;
  const ws = spokes.map(spokeW), key = [w, h, ...ws].join(','), hit = radarFit.get(key);
  const fit = hit !== undefined ? hit : radarSeek(n, ws, w, h);
  if (hit === undefined) { if (radarFit.size > 200) radarFit.clear(); radarFit.set(key, fit); }
  if (!fit) return null;
  const cx = Math.round(x + w / 2), cy = Math.round(y + h / 2), ang = (/** @type {number} */ i) => -Math.PI / 2 + i * 2 * Math.PI / n;
  return { cx, cy, Rx: fit.Rx, Ry: fit.Ry, ang, boxes: fit.boxes.map(b => ({ x: b.x + cx, y: b.y + cy, w: b.w, h: b.h })),
    dir: spokes.map((_, i) => { const vx = Math.cos(ang(i)) * fit.Rx, vy = Math.sin(ang(i)) * fit.Ry, L = Math.hypot(vx, vy); return { ux: vx / L, uy: vy / L, L }; }) };
};
/** @type {Map<string, { Rx: number, Ry: number, boxes: Rect[] } | null>} */
const radarFit = new Map();
/** the radii, the largest up first, then the widest across up to twice that; the names' boxes about the centre
 * @param {number} n @param {number[]} ws @param {number} w @param {number} h */
const radarSeek = (n, ws, w, h) => {
  const ang = (/** @type {number} */ i) => -Math.PI / 2 + i * 2 * Math.PI / n;
  /** @param {number} Rx @param {number} Ry */
  const boxes = (Rx, Ry) => ws.map((bw, i) => { const co = Math.cos(ang(i)), si = Math.sin(ang(i)), ax = co * (Rx + RADAR.pad), ay = si * (Ry + RADAR.pad);
    return { x: Math.round(co > 0.3 ? ax : co < -0.3 ? ax - bw : ax - bw / 2), y: Math.round(si < -0.3 ? ay - RADAR.lh : si > 0.3 ? ay : ay - RADAR.lh / 2), w: bw, h: RADAR.lh }; });
  const inside = (/** @type {Rect[]} */ bs) => bs.every(b => b.x >= -w / 2 + 2 && b.y >= -h / 2 + 1 && b.x + b.w <= w / 2 - 2 && b.y + b.h <= h / 2 - 1);
  const apart = (/** @type {Rect[]} */ bs) => !bs.some((a, i) => bs.some((b, j) => j > i && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h));
  for (let Ry = Math.floor(h / 2) - 2; Ry >= RADAR.minR; --Ry)
    for (let Rx = Math.min(Math.floor(w / 2) - 2, 2 * Ry); Rx >= Ry; Rx -= 2) { const bs = boxes(Rx, Ry); if (inside(bs) && apart(bs)) return { Rx, Ry, boxes: bs }; }
  return null;
};
K.radarFits = (spokes, w, h) => !!radarGeom(spokes, 0, 0, w, h);
/** the height the radar's bars take (its smallest step) @param {number} n */
K.radarRowsH = n => ((n + 1) >> 1) * K.ROW - 4;
K.radar = (id, x, y, w, h, spokes, o = {}) => {
  const col = o.col || K.own || 'select', n = spokes.length, geo = radarGeom(spokes, x, y, w, h);
  const bound = spokes.map(sp => Object.assign({}, sp, { set: K.onChange(/** @type {{ get: () => number, set: (v: number) => void }} */ (sp)) }));
  // ---- the smallest step: its spokes as bars, two a row (the ghost a tick, the M badge the bar's own)
  if (!geo) {
    bound.forEach((sp, i) => { const cw = n === 1 ? w : (w - 6) / 2, bx = x + (i & 1 ? cw + 6 : 0), by = y + (i >> 1) * K.ROW;
      K.bar(sp.id, bx, by, cw, K.H, Object.assign({}, sp, { col, kind: 'slider' }));
      if (sp.ghost != null && sp.ghost !== sp.get()) { const f = clamp((sp.ghost - sp.min) / ((sp.max - sp.min) || 1), 0, 1); G.fill(Math.round(bx + 1 + (cw - 3) * f), by + 1, 1, K.H - 2, 'wellText'); } });
    return;
  }
  const { cx, cy, boxes, dir } = geo, r0 = RADAR.r0, st = radarState[id] || (radarState[id] = { sel: 0 }), focused = K.focus === id;
  const frac = (/** @type {any} */ sp, /** @type {number} */ v) => clamp((v - sp.min) / ((sp.max - sp.min) || 1), 0, 1);
  const at = (/** @type {number} */ i, /** @type {number} */ f) => { const q = dir[i], r = r0 + (q.L - r0) * f; return [cx + q.ux * r, cy + q.uy * r]; };
  const near = (/** @type {number} */ mx, /** @type {number} */ my) => { let best = 0, bd = -Infinity; const dx = mx - cx, dy = my - cy, d = Math.hypot(dx, dy) || 1; dir.forEach((q, i) => { const c = (dx * q.ux + dy * q.uy) / d; if (c > bd) { bd = c; best = i; } }); return best; }; // (the spoke the pointer's direction is nearest)
  // each spoke's hands: the value where the pointer stands along it
  const hands = bound.map((sp, i) => { const q = dir[i], pos = (/** @type {number} */ mx, /** @type {number} */ my) => (mx - cx) * q.ux + (my - cy) * q.uy;
    return K.pointHands(sp, (mx, my) => sp.min + (pos(mx, my) - r0) / (q.L - r0) * (sp.max - sp.min), pos, q.L - r0); });
  // the spoke in hand: dragged, under the pointer, or (pressed last) the one the arrows chose
  const d = K.drag, bgId = id + '.bg';
  let hot = -1;
  bound.forEach((sp, i) => { if (K.isDrag(sp.id) || K.isHover(sp.id) || K.isDrag(sp.id + '.t') || K.isHover(sp.id + '.t')) hot = i; });
  if (hot < 0 && d && d.h.id === bgId && d.spoke != null) hot = /** @type {number} */ (d.spoke);
  if (hot < 0 && K.isHover(bgId)) hot = near(K.mouse.x, K.mouse.y);
  if (hot < 0 && focused) hot = st.sel % n;
  // ---- the well, its rings and spokes
  G.fill(x, y, w, h, 'well'); G.frame(x, y, w, h, focused ? 'amber' : 'wellLine2');
  for (const f of [0.5, 1]) G.poly(spokes.map((_, i) => at(i, f)), f === 1 ? 'wellLine2' : 'wellLine', 1, true);
  spokes.forEach((_, i) => { const [ex, ey] = at(i, 1), [sx, sy] = at(i, 0); G.line(sx, sy, ex, ey, i === hot ? 'wellDim' : 'wellLine', 1); });
  // ---- the shape now, in the instrument's colour; over it the ghost, the shape it was loaded as, dotted
  const pts = bound.map((sp, i) => at(i, frac(sp, sp.get())));
  G.alpha(0.4); G.fillPoly(pts, col); G.alpha(1); G.poly(pts, col, 2, true);
  if (spokes.every(sp => sp.ghost != null) && spokes.some(sp => sp.ghost !== sp.get())) { const gp = spokes.map((sp, i) => at(i, frac(sp, /** @type {number} */ (sp.ghost)))); G.dots(gp.concat([gp[0]]), 'white', 2, 2, 1); } // (over the shape: where they differ, both show)
  // ---- what moves a setting: the reach of its routes along its spoke
  bound.forEach((sp, i) => { if (!sp.mod) return; const [a, b] = sp.mod.map((/** @type {number} */ v) => at(i, frac(sp, v))); G.line(a[0], a[1], b[0], b[1], 't3', 3); G.fill(Math.round(a[0]) - 1, Math.round(a[1]) - 1, 3, 3, 't3'); G.fill(Math.round(b[0]) - 1, Math.round(b[1]) - 1, 3, 3, 't3'); });
  // ---- the press anywhere in the well: the nearest spoke (a right-click its MODULATE and AUTOMATE)
  const cmds = [...new Set(bound.map(sp => sp.cmd).filter(Boolean))];
  if (!o.still) K.region(x, y, w, h, { id: bgId, focus: id, under: true, cursor: 'hand', cmd: cmds[0], cmds, args: bound[0].args, tip: o.tip || 'Drag a corner along its line, Shift-drag for fine steps',
    down: (mx, my, e) => { const i = near(mx, my), sp = bound[i]; st.sel = i;
      if (e && e.button === 2) { K.drag = null; if (sp.dest && K.destHook) K.destHook.menu(sp.dest, mx, my); return; }
      if (K.drag) K.drag.spoke = i; hands[i].down(mx, my, e); },
    move: (mx, my) => { const g = K.drag; if (g && g.spoke != null) hands[g.spoke].move(mx, my); },
    up: (mx, my, g) => { if (g && g.spoke != null) hands[g.spoke].up(mx, my, g); },
    wheel: dd => hands[near(K.mouse.x, K.mouse.y)].wheel(dd),
    dbl: (mx, my) => { const hd = hands[near(mx, my)]; if (hd.dbl) hd.dbl(); } });
  // ---- each corner and each name: the setting's own control
  /** type a spoke's value, in its name's place @param {number} i */
  const typeIt = i => { const sp = bound[i], eid = sp.id + '.t';
    K.startEdit(eid, { get: () => sp.fmt ? sp.fmt(sp.get()) : String(sp.get()), set: t => { const v = K.parseNum(t, sp.fmt); if (isFinite(v)) sp.set(hands[i].q(v)); }, upper: false, max: 12,
      tip: 'Type a value from ' + (sp.fmt ? sp.fmt(sp.min) : sp.min) + ' to ' + (sp.fmt ? sp.fmt(sp.max) : sp.max) + '. Enter keeps it, Escape cancels', title: sp.label || '' });
    window.S88Text.selectAll(/** @type {KitEdit} */ (K.edit)); };
  bound.forEach((sp, i) => {
    const [px, py] = pts[i], b = boxes[i], on = i === hot, eid = sp.id + '.t', moved = !!(sp.dest && K.destHook && K.destHook.routes(sp.dest).length);
    G.fill(Math.round(px) - 3, Math.round(py) - 3, 7, 7, 'black'); G.fill(Math.round(px) - 2, Math.round(py) - 2, 5, 5, on ? 'white' : col);
    const tip = K.movedBy(sp.tip || sp.label || '', sp.dest && K.destHook ? K.destHook.routes(sp.dest) : []);
    if (K.edit && K.edit.id === eid) { const r = K.textField(eid, b.x - 2, b.y - 1, Math.max(b.w + 4, 36), 14, K.edit.o); r.cmd = sp.cmd; r.args = sp.args; }
    else {
      if (on) { G.fill(b.x, b.y, b.w, b.h, col); K.label(sp.id + '.l', b.x + 2, b.y + b.h / 2, b.w - 4, sp.fmt ? sp.fmt(sp.get()) : String(Math.round(sp.get())), 'black', 'small', 'center'); }
      else K.label(sp.id + '.l', b.x + 2, b.y + b.h / 2, b.w - 4, String(sp.label || ''), moved ? 't3' : 'wellText', 'small', 'center');
      if (focused && i === st.sel % n) G.frame(b.x - 1, b.y - 1, b.w + 2, b.h + 2, 'amber');
    }
    if (o.still) return;
    const hand = hands[i], common = { focus: id, kind: 'slider', dest: sp.dest, cmd: sp.cmd, args: sp.args, tip, get: sp.get, set: (/** @type {number} */ v) => sp.set(hand.q(v)), min: sp.min, max: sp.max, def: sp.def, step: sp.step || 1, fmt: sp.fmt, wheel: hand.wheel, dbl: hand.dbl };
    if (!(K.edit && K.edit.id === eid)) K.region(b.x, b.y - 1, b.w, 14, Object.assign({ id: eid, cursor: 'beam' }, common, { tip: tip.length <= 60 ? tip + '. Click to type it' : tip,
      down: () => { st.sel = i; }, click: (/** @type {number} */ mx, /** @type {number} */ my, /** @type {KitDrag | undefined} */ g) => { if (!g || !g.moved) typeIt(i); } }));
    K.region(Math.round(px) - 5, Math.round(py) - 5, 11, 11, Object.assign({ id: sp.id, float: true, cursor: 'hand' }, common, {
      down: (/** @type {number} */ mx, /** @type {number} */ my, /** @type {PointerInfo | undefined} */ e) => { st.sel = i; hand.down(mx, my, e); }, move: hand.move, up: hand.up }));
  });
  // ---- the keys, pressed last: left and right choose a spoke, up and down step it, Enter types it
  if (!o.still) K.keyFor[id] = { hits: K.hits, fn: e => {
    const k = e.key, i = st.sel % n;
    if (k === 'ArrowLeft' || k === 'ArrowRight') { st.sel = (i + (k === 'ArrowRight' ? 1 : n - 1)) % n; return true; }
    if (k === 'ArrowUp' || k === 'ArrowDown') { hands[i].wheel(k === 'ArrowUp' ? 1 : -1); return true; }
    if (k === 'Enter') { typeIt(i); return true; }
    return false; } };
};

// ======================================================================= the X-Y point
// K.xy(id, x, y, w, h, a, b, o): two bound values as one point in a well: a left to right, b bottom to top. A drag
// moves both. Each value's name sits on its edge, and is where a right-click finds its MODULATE and AUTOMATE.
// o.draw(x, y, w, h): a picture under the point (a filter's curve). o.curve: a function 0..1 -> 0..1 drawn there, filled below.
K.xy = (id, x, y, w, h, a, b, o = {}) => {
  const col = o.col || K.own || 'select', off = K.ghosted(a) || K.ghosted(b), top = o.title ? 10 : 0, wx = x + 12, wy = y + top, ww = w - 12, wh = h - top - 12;
  if (o.title) K.elide(id + '.t', x, y + 5, w, o.title, 'g4', 'small');
  const fa = clamp((a.get() - a.min) / ((a.max - a.min) || 1), 0, 1), fb = clamp((b.get() - b.min) / ((b.max - b.min) || 1), 0, 1), hv = !off && (K.isHover(id) || K.isDrag(id));
  G.fill(wx, wy, ww, wh, 'well'); G.frame(wx, wy, ww, wh, hv ? 'white' : 'wellLine2');
  if (o.curve) { const n = Math.max(8, ww - 2), pts = []; for (let i = 0; i <= n; ++i) pts.push([wx + 1 + i / n * (ww - 3), wy + wh - 3 - o.curve(i / n) * (wh - 6)]);
    G.alpha(0.3); G.fillPoly(pts.concat([[wx + ww - 2, wy + wh - 2], [wx + 1, wy + wh - 2]]), off ? K.GHOST.bar : col); G.alpha(1); G.poly(pts, off ? K.GHOST.bar : col, 2); }
  if (o.draw) { G.clip(wx + 1, wy + 1, ww - 2, wh - 2); o.draw(wx + 1, wy + 1, ww - 2, wh - 2); G.unclip(); }
  const px = Math.round(wx + 3 + (ww - 7) * fa), py = Math.round(wy + wh - 4 - (wh - 7) * fb);
  G.fill(px, wy + 1, 1, wh - 2, 'wellLine'); G.fill(wx + 1, py, ww - 2, 1, 'wellLine');
  G.fill(px - 3, py - 3, 7, 7, 'black'); G.fill(px - 2, py - 2, 5, 5, off ? K.GHOST.bar : hv ? 'white' : col);
  const text = (/** @type {any} */ q) => (q.label ? q.label + ' ' : '') + (q.fmt ? q.fmt(q.get()) : String(Math.round(q.get())));
  // the names on the edges: each its own value's region (the tip, MODULATE and AUTOMATE; the wheel steps it)
  const edge = (/** @type {string} */ eid, /** @type {any} */ q, /** @type {number} */ ex, /** @type {number} */ ey, /** @type {number} */ ew) => {
    K.elide(eid, ex, ey, ew, text(q), off ? K.GHOST.ink : 'ink', 'small');
    if (q.dest) K.destMark(q.dest, ex + ew - 10, ey - 5);
    const step = q.step || 1, qz = (/** @type {number} */ v) => clamp(Math.round(v / step) * step, q.min, q.max);
    if (off) K.ghostRegion(eid, ex, ey - 6, ew, 12, q, 'slider');
    else K.region(ex, ey - 6, ew, 12, { id: eid, cursor: 'arrow', kind: 'slider', dest: q.dest, cmd: q.cmd, args: q.args, tip: K.movedBy(q.tip || q.label || '', q.dest && K.destHook ? K.destHook.routes(q.dest) : []),
      get: q.get, set: (/** @type {number} */ v) => q.set(qz(v)), min: q.min, max: q.max, def: q.def, step, fmt: q.fmt,
      wheel: (/** @type {number} */ dd) => q.set(qz(q.get() + dd * Math.max(step, Math.round((q.max - q.min) / 64)))), dbl: q.def !== undefined ? () => q.set(q.def) : null });
  };
  const half = Math.floor(ww / 2) - 2;
  edge(o.ids ? o.ids[0] : id + '.x', a, wx, wy + wh + 6, half); edge(o.ids ? o.ids[1] : id + '.y', b, wx + half + 4, wy + wh + 6, half);
  if (off) { K.ghostRegion(id, wx, wy, ww, wh, a, 'slider'); return; }
  const sa = a.step || 1, sb = b.step || 1;
  const put = (/** @type {number} */ mx, /** @type {number} */ my) => {
    const va = clamp(Math.round((a.min + clamp((mx - wx - 3) / (ww - 7), 0, 1) * (a.max - a.min)) / sa) * sa, a.min, a.max), vb = clamp(Math.round((b.min + clamp((wy + wh - 4 - my) / (wh - 7), 0, 1) * (b.max - b.min)) / sb) * sb, b.min, b.max);
    if (va !== a.get()) a.set(va); if (vb !== b.get()) b.set(vb);
  };
  K.region(wx, wy, ww, wh, { id, cursor: 'hand', kind: 'slider', cmds: [a.cmd, b.cmd], args: a.args, tip: (a.tip || a.label || '') + ' across, ' + String(b.tip || b.label || '').toLowerCase() + ' up',
    down: (/** @type {number} */ mx, /** @type {number} */ my, /** @type {any} */ e) => { if (!e || e.button !== 2) put(mx, my); }, move: put,
    dbl: a.def !== undefined && b.def !== undefined ? () => { a.set(a.def); b.set(b.def); } : null });
};
})();
