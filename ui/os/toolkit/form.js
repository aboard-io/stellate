// STELLATE 88 system software: the toolkit's smart controls (docs/HIG.md). A page names commands; these draw them.
//   K.control  the right element for a command, from the command itself (C.describe): an action a button, a switch a
//              lit button, up to three choices segments and more a pick, a counted number a field, any other a bar
//   K.form     rows of them, laid out: a panel is a list of command names (HIG 12)
//   K.more     a panel's fold: what you set once a song, out of the way until asked for (HIG 6)
//   K.xy       two values turned together, as one point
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
/** the rows with a radar's settings taken out as rows of four bars, ahead of the rest of their row (docs/PICTURES-SURVEY.md:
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
