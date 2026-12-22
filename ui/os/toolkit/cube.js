// STELLATE 88 system software: the cube, one element of the kit (docs/HIG.md 1, docs/CUBE.md). K.cube(id, x, y, w, h, o)
// draws a place in three axes from a description, never drawing code: its lattice (dims), its wrapped axes, the point
// (three bound values, each dragged through its command), where the engine has it now (live), what is there (read: a
// wave, a chord's name), named places (marks) and paths through it. Five ways to see it, one small button to switch,
// remembered per cube (cube.view):
//   WIRE    the cube in perspective, turned by dragging empty space: the lattice, the point and its drop line, its trail,
//           the paths, and the wave read at the point running on its plane
//   SLICES  three flat faces (X-Y, X-Z, Z-Y), each a pad to drag the point in; the default when small
//   FRAMES  the lattice laid flat, a picture of each corner; the point lights the corners it mixes, by their weights;
//           a wrapped axis shows its first column again after the last, joined. A click goes there
//   RIBBON  a path in time: what it reads along the way, left to right, and X, Y and Z under it; its places' times dragged
//   TORUS   a wrapped plane tiled, so its edges visibly join (only with an axis wrapped)
// Paths are drawn in every view that shows space. While a path is edited (o.edit), a click in space adds a place after
// the selected one, a place drags, a leg's handle pulls a new place out of it (a double-click eases the leg), a place
// double-clicked goes, and the LOOP and RELEASE flags drag onto places; near the lattice it snaps (Alt: always). The
// arrow keys move the point (or the selected place), Shift with up and down its third axis, Alt one step. It stands
// still for a person who asks for less motion (K.still). In FRAMES a path is drawn over the cells, its places dragged
// from cell to cell; the moves from the selected place (o.moves) are arrows to buttons where they land, and a mark
// with drop (a key's home) is a tag dragged to another cell. Under 40 px it is a glyph: a wire cube, the point, the
// paths, a click (o.click). A point's bound value may carry put(v, merge) to set it its own way.
// Hands (docs/HIG.md 13): WIRE turns on two axes by a drag on empty space, coasts a little when let go (never under
// K.still), is remembered per cube and squared on by a double-click; it edits nothing (a click there with a path edited adds
// a place, once the double-click's time has passed). Hover shows what is at a place;
// a press held still on the point plays it (o.audition) until let go. With REC armed (cube.rec) or Cmd held, a drag of
// the point is recorded: let go, the gesture (thinned to sixteen places, its times kept) is o.record's path, looping on
// the cube, in the drag's one undo step. The strip (what is at the point, the view's button, the path tools) is
// K.cubeBar: a page with several views of one cube draws one, and its cubes bar: false. By touch (o.touch, LO-RES) a
// handle is a finger's size and a wheel-only region no target. Adds K.cube and K.cubeBar to window.S88K.
// Drawn sturdy, for a low pixel count (docs/HIG.md 13, "Pixel rules", PIX below): near edges 2 px and far 1, a few
// strong ticks and the eight corners (no lattice of dots), the point a solid disc outlined and ringed, the edited path
// 2 px, places 7 px squares outlined, every handle grabbed at least 13 px (a finger's on LO-RES) and 4 px past what is
// drawn; one flat dark panel behind every cube. Small sizes are simplified in steps, never shrunk (LADDER). What one
// frame drew is read back from K.cube.state(id).m. EXPAND, the small control at the top right of every cube 40 px and
// larger (Enter on the focused cube), lays the cube over the page large: K.cube.overlay, the same for every cube.
(function () {
'use strict';
const G = window.S88G, K = window.S88K;
const C = () => window.S88C, U = () => window.S88State.U, M = () => window.S88;
const clamp = K.clamp;
/** a tooltip kept to one short phrase (the copy rules: 80 characters): the long one when it fits, else the short @param {string} long @param {string} brief */
const short = (long, brief) => long.length <= 80 ? long : brief;
/** @type {CubeViewName[]} */
const VIEWS = ['wire', 'slices', 'frames', 'ribbon', 'torus'];
/** @type {Record<string, string>} */
const NAMES = { wire: 'WIRE', slices: 'SLICES', frames: 'FRAMES', ribbon: 'RIBBON', torus: 'TORUS' };
/** @type {Record<string, Colour>} */
const LIGHT = { opOSC: 't4l', opTABLE: 't2l', opFM: 't0l', opPD: 't6l', opVOICE: 't7l', select: 'selectHi', amber: 'sel', plus: 'ok', play: 'ok', g9: 'g12' };
/** @param {Colour} c @returns {Colour} */
const light = c => LIGHT[c] || (/^t\d$/.test(c) ? c + 'l' : 'wellHi');
/** @param {number} k @param {number} n @param {boolean} [wrap] */
const lattice = (k, n, wrap) => n <= 1 ? 0 : wrap ? 128 * k / n : 127 * k / (n - 1);
const STRIP = 16; // the strip over the cube: what is at the point, and the view's button
/** @type {Record<string, CubeState & { walk?: any, wkey?: string, wt?: number }>} */
const ST = {};
const XYZ = ['X', 'Y', 'Z'];
/** the cube laid over the page (U.cubeFocus), as its page described it this frame: the overlay draws it from this @type {{ id: string, o: CubeDesc } | null} */
let FOCUS = null;
const SQUARE = [-0.6, 0.42]; // WIRE's own angle (yaw, pitch): where a double-click puts it back
const SQUARE_FLAT = [-0.28, -0.62]; // a set one layer deep: looked down on, a little turned, so its sheet and the frames standing on it read at once
const COAST = 400; // ms a turn let go coasts, easing out, however fast the drag
const COAST_MAX = 0.035; // radians a coast turns in its first 16 ms at most
const HOLD = 350; // ms a press stays still on the point before it plays it
const TURN = 0.012; // radians a pixel of drag turns WIRE
const CLEAR = 17; // px a place along one axis stands from the point at least: their handles apart
const DBL = 400; // ms within which a second press is a double-click (K.pointerDown)
// the pixel rules (docs/HIG.md 13), in logical px: what each thing on a cube is drawn as and grabbed by
const PIX = {
  near: 2, far: 1, // a cube's edges: those facing you, those behind
  core: 7, // the point: a white disc this wide, outlined 1 px dark, ringed 2 px in its colour, outlined again (15 in all; 13 on a space under 60)
  place: 7, // a path's place: a square this wide, outlined 1 px dark
  pathSel: 2, path: 1, read: 2, // the path edited, the others; what is read (a wave, a response) in the cube's colour
  grab: 13, reach: 4, // a handle is grabbed at least this wide, and this far past what is drawn
  turn: 4, // px a drag of empty WIRE goes before it turns: a click never nudges the view
  tick: 7, ticks: 9, // a tick's length across its edge, and at most so many along one
  label: 10, // a band for an axis's name outside a pad (the small font's height and a pixel each side)
  ctl: 13, // the EXPAND control's side
};
// simplified in steps by the picture's size, never shrunk: under glyph a glyph; under face the point on one face (X-Y),
// no lattice, no names; under two two pads (X-Y and Z-Y) in place of WIRE and SLICES (FRAMES, RIBBON and TORUS are flat
// already: kept, unnamed); above, the view in full. Its size: the shorter side, or a wide box's mean side (the square
// root of its area), at most half again the shorter (a 184 by 102 box has room for WIRE; a 300 by 60 strip has not).
// Under glyph by the shorter side alone
const LADDER = { glyph: 40, face: 70, two: 110 };
/** the step of the ladder a picture is drawn at @param {number} w @param {number} h @returns {'glyph' | 'face' | 'two' | 'full'} */
const stepOf = (w, h) => { const s = Math.min(w, h), m = s < LADDER.glyph ? s : Math.min(Math.sqrt(w * h), 1.5 * s); return m < LADDER.glyph ? 'glyph' : m < LADDER.face ? 'face' : m < LADDER.two ? 'two' : 'full'; };
/** a handle's grab box: what is drawn, and PIX.reach past it, at least PIX.grab @param {number} drawn */
const grabOf = drawn => Math.max(PIX.grab, drawn + 2 * PIX.reach);

/** @param {CubeDesc} o */
const viewsOf = o => VIEWS.filter(v => (v !== 'torus' || (o.wrap || []).some(Boolean)) && (!o.views || o.views.includes(v)));
/** @param {string} id @param {CubeDesc} o @param {number} w @param {number} h @returns {CubeViewName} */
const viewOf = (id, o, w, h) => {
  const all = viewsOf(o), mine = /** @type {CubeViewName} */ ((U().cubeView[id] || {}).v);
  if (mine && all.includes(mine)) return mine;
  return (w < 110 || h < 90) && all.includes('slices') ? 'slices' : o.view && all.includes(o.view) ? o.view : all[0];
};
// a bound value as 0..127 and back
/** @param {any} b */
const norm = b => clamp((b.get() - b.min) / ((b.max - b.min) || 1), 0, 1) * 127;
/** @param {any} b @param {number} v */
const denorm = (b, v) => { const step = b.step || 1; return clamp(Math.round((b.min + clamp(v, 0, 127) / 127 * (b.max - b.min)) / step) * step, b.min, b.max); };

// ======================================================================= the strip: what is there, the view, the path tools
// K.cubeBar(id, x, y, w, o): one a page (docs/HIG.md 13, "Sizes"). o is the cube's description; o.of the cube (or the
// cubes) whose point, trail and hover it reads. What is under the pointer first, else what is at the point; the edited
// path's name; the view's button (one view: none); WANDER; RETRACE (o.record with the trail); REC (cube.rec: the
// next drag of the point is recorded); KEEP (o.keep: what the cube shows kept as a library path). Each where it fits,
// from the right, in that order: what does not fit is dropped from the left, KEEP first. A path's other tools (NEW, its name, its clock, MAKE, DUP, DEL) are the PATHS panel's (K.paths), not
// the strip's (EXPAND is the cube's own corner); the path's name is a button, its menu SLOWER, FASTER, SMOOTH, SIMPLER, EVEN (A.pathTools). Its buttons' ids are id + '.view', '.keep', '.wander', '.retrace', '.rec'. Each axis is said in
// the field's units: o.fmt[a], else through the point's bound value (its fmt, its choices, or its number in its range).
// The words never elide: what fits least is dropped (the title, then Z, Y, what is read, X)
/** an axis's name and where it may go: id, axis, x, y, width, the box it stays in, whether it is a second corner @typedef {[string, number, number, number, number, Rect, boolean?]} AxisNameAt */
/** @param {string} id @param {number} x @param {number} y @param {number} w @param {CubeDesc & { of?: string | string[] }} o */
function bar(id, x, y, w, o) {
  const ofs = o.of == null ? [id] : Array.isArray(o.of) ? o.of : [o.of], st = ST[ofs[0]];
  const dims = [0, 1, 2].map(a => Math.max(1, (o.dims || [])[a] | 0)), axes = [0, 1, 2].map(a => (o.axes || [])[a] || XYZ[a]);
  const btn = { icon: null, font: 'small', flat: true, face: 'faceLo', inkOff: 'white', on: false };
  const vkey = o.fx && o.fx.part === 'main' ? o.fx.of + '.fx' : ofs[0]; // (laid over the page: its view and turn its own, the page's as they were)
  const all = viewsOf(o), view = st ? st.view : viewOf(vkey, o, w, 999), next = all[(all.indexOf(view) + 1) % all.length], key = o.recKey || id;
  const pb = pointOf(o, st);
  let bx = x + w;
  const put = (/** @type {string} */ bid, /** @type {string} */ label, /** @type {any} */ bo) => { const bw = Math.ceil(G.tw(label, 'small')) + 10; if (bx - bw - x < 4) return; bx -= bw; K.button(id + '.' + bid, bx, y, bw, 14, Object.assign({}, btn, { label }, bo)); bx -= 2; };
  if (all.length > 1 && o.viewButton !== false) put('view', NAMES[view], { cmd: 'cube.view', args: { id: vkey, v: next }, tip: 'Seen as ' + NAMES[view] + '. Click for ' + NAMES[next] }); // (one view: no button)
  if (o.wander) put('wander', 'WANDER', { cmd: o.wander.cmd, args: o.wander.args || {} });
  if (o.record) { const tr = st ? st.trail : [];
    put('retrace', 'RETRACE', { cmd: o.record.cmd, args: Object.assign({}, o.record.args || {}, { places: retrace(tr) }), tip: 'Make a path of where the point has been, to walk it again' });
    if (pb) put('rec', 'REC', { cmd: 'cube.rec', args: { id: key }, on: !!U().cubeRec[key], onCol: 'rec' }); }
  if (o.take && !pb) put('rec', 'REC', { cmd: o.take.cmd, args: o.take.args || {}, on: !!o.take.on, onCol: 'rec', tip: o.take.tip });
  if (o.keep) put('keep', o.keep.label || 'KEEP', { cmd: o.keep.cmd, args: o.keep.args || {}, tip: o.keep.tip || 'Keep it in the song\'s PATHS, to lay on another cube' }); // (KEEP last: where there is no room, it goes before REC)
  // the path being edited, by its name, in its colour (its tools are the PATHS panel's)
  const ep = o.edit != null && o.paths ? o.paths[o.edit] : null;
  // (a sound's or the library's: its name is a button, and under it SLOWER, FASTER, SMOOTH, SIMPLER and EVEN; how long a round is beside it)
  const tp = toolsOf(o), named = ep && ep.name ? ep : tp ? (ep ? { name: 'PATH', col: ep.col } : (o.paths || []).find(q => q && q.name)) : null;
  if (named && named.name) { const text = named.name + (tp ? ' · ' + tp.said : ''), pw = Math.ceil(G.tw(text, 'small')) + (tp ? 12 : 6); if (bx - x - pw >= 64) { bx -= pw;
      if (tp) K.menuButton(id + '.path', bx, y, pw, 14, Object.assign({}, btn, { cmd: 'menu.pathTools', label: text, menuW: 110, items: () => tp.items }));
      else K.label(id + '.path', bx + 4, y + 7, pw - 4, named.name, 'white', 'small');
      G.fill(bx, y + 2, 2, 10, named.col || light(o.col || 'g9')); bx -= 4; } }
  // what is there: under the pointer (any of the cubes it speaks for), else at the point
  const hov = ofs.map(q => ST[q] && ST[q].seen).find(Boolean), at = hov || (st ? st.at : [0, 0, 0]), rd = o.read ? o.read(at[0], at[1], at[2]) : null;
  /** @type {{ s: string, k: number, gap: string }[]} */
  let parts = [];
  if (o.name) parts = [{ s: o.name, k: 9, gap: ' ' }];
  else {
    if (o.title) parts.push({ s: o.title, k: 1, gap: '  ' });
    if (hov) parts.push({ s: 'HERE', k: 9, gap: ' ' });
    if (rd && rd.label) parts.push({ s: String(rd.label), k: 5, gap: '  ' });
    [0, 1, 2].filter(a => dims[a] > 1 || a === 0).forEach(a => parts.push({ s: axes[a] + ' ' + said(o, a, at[a], pb), k: [6, 4, 3][a], gap: ' ' }));
  }
  const room = bx - x - 4, text = () => parts.map((q, i) => q.s + (i < parts.length - 1 ? q.gap : '')).join('');
  while (parts.length && G.tw(text(), 'small') > room) { let lo = 0; parts.forEach((q, i) => { if (q.k < parts[lo].k) lo = i; }); parts.splice(lo, 1); }
  if (parts.length && room >= 20) K.label(id + '.here', x + 1, y + 7, room, text(), hov ? 'white' : LVof(o, st) && !o.name ? 'ink' : 'g4', 'small');
}
/** the tools of the path a cube shows (the one edited, else its first by name): a sound's own through its edit (pathEdit.tools), the library's by its name; none: null @param {CubeDesc} o */
const toolsOf = o => { const A = window.S88App; if (!A.pathTools) return null; const pe = o.pathEdit;
  if (o.edit != null && pe && pe.tools) return A.pathTools(pe.tools);
  const pa = (o.paths || []).find(q => q && q.name), i = pa ? A.pathLib().findIndex(q => q.name === pa.name) : -1; return i >= 0 ? A.pathTools({ i }) : null; };
/** the point the strip speaks for: o.point, else the chosen of o.points @param {CubeDesc} o @param {any} st */
const pointOf = (o, st) => o.points ? ((o.points[st && st.psel != null ? st.psel : o.chosen || 0] || /** @type {any} */ ({})).point || null) : o.point || null;
/** @param {CubeDesc} o @param {any} st */
const LVof = (o, st) => o.points ? ((o.points[st && st.psel != null ? st.psel : o.chosen || 0] || /** @type {any} */ ({})).live || null) : o.live || null;
// a place along axis a in the field's own units: o.fmt[a], else the point's bound value there (its fmt, its choices, or
// its number to its step); a cube with no point and no fmt says the place, 0 to 127
/** @param {CubeDesc} o @param {number} a @param {number} v 0..127 @param {any[] | null} [pb] the point */
function said(o, a, v, pb) {
  const f = (o.fmt || [])[a], b = (pb === undefined ? o.point : pb) && /** @type {any[]} */ (pb === undefined ? o.point : pb)[a];
  if (f) return f(v);
  if (!b || b.min == null || b.max == null) return String(Math.round(v));
  const q = denorm(b, v);
  if (b.fmt) return String(b.fmt(q));
  if (Array.isArray(b.opts) && b.opts.length) { const it = b.opts[Math.round(q)]; if (it != null) return String(it && typeof it === 'object' ? it.label : it); }
  const st0 = b.step || 1; return String(st0 >= 1 ? Math.round(q) : +q.toFixed(Math.min(3, Math.ceil(-Math.log10(st0)))));
}
K.cubeBar = (id, x, y, w, o) => bar(id, Math.round(x), Math.round(y), Math.round(w), o);

// ======================================================================= a path walked by the song's time, in JS
// K.cube.songAt(key, path, o): where a path is at the transport's time while the song plays (null when it is stopped),
// walked as the engine walks one (M.pathStep: its times, its eased legs, round from its loop), so a page whose path is no
// engine path (PLACE's lanes, the song's FORM, CHORDS) shows a moving point. o.ms: at that time instead; o.from: the
// song's step it starts at; o.bpm. The walk is kept by key and stepped on from where it was, begun again on a seek back
/** @type {Record<string, { k: string, ms: number, r: any }>} */
const WALKS = {};
/** @param {string} key @param {CubePath} path @param {{ ms?: number, from?: number, bpm?: number }} [o] @returns {number[] | null} */
function songAt(key, path, o = {}) {
  const Mm = /** @type {any} */ (M()), tr = Mm.transport, pl = path && path.places || []; if (!pl.length || !Mm.pathStart) return null;
  const bpm = o.bpm || (tr && tr.bpm) || (Mm.song && Mm.song.bpm) || 120;
  let ms = o.ms; if (ms == null) { if (!tr || !tr.playing) return null; ms = Math.max(0, (+tr.posSteps || 0) - (o.from || 0)) * 15000 / bpm; }
  const k = JSON.stringify(pl) + ':' + path.loop + ':' + path.rel + ':' + bpm; let wk = WALKS[key];
  if (!wk || wk.k !== k || ms < wk.ms) wk = WALKS[key] = { k, ms: 0, r: Mm.pathStart(path) };
  let left = ms - wk.ms; for (let g = 0; left > 0 && g < 100000 && !wk.r.hold; ++g) { const d = Math.min(left, 1000); Mm.pathStep(wk.r, path, false, d, bpm); left -= d; }
  wk.ms = ms; return wk.r.at.slice();
}

// ======================================================================= THE PATHS LIBRARY, a panel any page can show
// K.paths(id, x, y, w, h, o): the song's paths (song.paths), each a chip with its ribbon (X, Y and Z in time, in the
// path's colour) and its name and the operators it is laid on. Drag one onto a cube: it is laid there (paths.lay); onto
// another control: o.drop(i, dest). A click chooses it; under the chips, the chosen one's name, RESET or FREE, its
// clock, MAKE (a path derived from it), DUP and DEL. o.sound: the sound's own paths (not in the library) after them,
// each a chip a click KEEPs in the library.
/** a path's ribbon: X, Y and Z through its time, X brightest @param {{ places?: CubePlace[], loop?: number }} lp @param {number} gx @param {number} gy @param {number} gw @param {number} gh @param {Colour} c */
const ribbonPic = (lp, gx, gy, gw, gh, c) => {
  const pl = lp.places || [], cum = [0]; G.fill(gx, gy, gw, gh, 'black');
  for (let i = 1; i < pl.length; ++i) cum.push(cum[i - 1] + Math.max(0, +(pl[i].time == null ? 400 : pl[i].time)));
  const tot = cum[cum.length - 1] || 1, X = (/** @type {number} */ ms) => gx + 1 + ms / tot * (gw - 3), Y = (/** @type {number} */ v) => gy + gh - 2 - v / 127 * (gh - 4);
  [2, 1, 0].forEach(a => { const key = /** @type {'x' | 'y' | 'z'} */ ('xyz'[a]); G.alpha([1, 0.65, 0.4][a]);
    if (pl.length < 2) { if (pl.length) G.fill(gx + 1, Math.round(Y(pl[0][key])), gw - 3, 1, c); }
    else G.poly(pl.map((q, i) => [X(cum[i]), Y(q[key])]), c, 1); });
  G.alpha(1);
};
/** a library path as a graph, to edit by hand: time across (its start at the left, its end at the right), where it is
 * up, one line an axis (the one chosen bright, its places handles). Drag a place in time and height, click the line to
 * add one, double-click one to take it off; the first is START, the last END; where it loops and waits flagged
 * @param {string} id @param {number} i its place in the library @param {LibPath} lp @param {number} x @param {number} y @param {number} w @param {number} h @param {Colour} c */
function pathGraph(id, i, lp, x, y, w, h, c) {
  const A = window.S88App, Us = /** @type {any} */ (window.S88State.U), pl = lp.places || [], ms = pl.map((q, k) => k ? Math.max(1, A.pathLegMs(q)) : 0), cum = [0];
  for (let k = 1; k < pl.length; ++k) cum.push(cum[k - 1] + ms[k]);
  const tot = Math.max(1, cum[cum.length - 1]), KEYS = /** @type {('x' | 'y' | 'z')[]} */ (['x', 'y', 'z']);
  const span = KEYS.map(k => Math.max(...pl.map(q => q[k])) - Math.min(...pl.map(q => q[k])));
  const ax = Us.pathAxis >= 0 && Us.pathAxis < 3 ? Us.pathAxis : Math.max(0, span.indexOf(Math.max(...span))), key = KEYS[ax]; // (unchosen: the axis it moves most on)
  const sel = clamp(Us.pathPlace | 0, 0, pl.length - 1), padL = 34, padR = 30, gx = x + padL, gw = w - padL - padR, gy = y + 12, gh = h - 24;
  const X = (/** @type {number} */ t) => Math.round(gx + t / tot * gw), Y = (/** @type {number} */ v) => Math.round(gy + gh - v / 127 * gh);
  G.well(x, y, w, h, 'well');
  for (let q = 0; q <= 4; ++q) G.fill(gx, Y(q * 127 / 4), gw, 1, q % 4 ? 'wellLine2' : 'wellBar');
  K.elide(id + '.g.s', x + 2, gy + gh + 7, padL + 20, 'START', 'wellHi', 'small'); K.elide(id + '.g.e', x + w - 60, gy + gh + 7, 58, 'END · ' + A.pathMath.said(tot, Math.max(20, +(/** @type {any} */ (M()).song.bpm || 120))), 'wellHi', 'small', 'right');
  // the other axes faint, the one edited bright; the way back to the loop place dotted
  KEYS.forEach((k, a) => { if (a === ax || pl.length < 2) return; G.alpha(0.35); G.poly(pl.map((q, n) => [X(cum[n]), Y(q[k])]), c, 1); G.alpha(1); });
  if (pl.length > 1) G.poly(pl.map((q, n) => [X(cum[n]), Y(q[key])]), c, 2);
  if (lp.loop >= 0 && lp.loop < pl.length) { const lx = X(cum[lp.loop]); G.dots([[lx, gy], [lx, gy + gh]], 'amber', 2, 2, 1); K.elide(id + '.g.lp', lx + 3, gy - 5, 60, 'LOOP', 'amber', 'small'); }
  if (lp.rel >= 0 && lp.rel < pl.length) { const rx = X(cum[lp.rel]); G.dots([[rx, gy], [rx, gy + gh]], 'white', 2, 2, 1); K.elide(id + '.g.rl', rx + 3, gy + gh + 7, 60, 'WAIT', 'white', 'small'); }
  // the background: a click adds a place where it is (the leg under it split there)
  const tOf = (/** @type {number} */ mx) => clamp((mx - gx) / gw, 0, 1) * tot, vOf = (/** @type {number} */ my) => clamp(Math.round((gy + gh - my) / gh * 127), 0, 127);
  K.region(x, y, w, h, { id: id + '.g', cursor: 'cross', cmd: 'paths.addPlace', args: { i, at: pl.length }, tip: 'Click to add a place here. Drag a place to move it, double-click to take it off',
    click: (mx, my) => { const t = tOf(mx); let at = cum.findIndex(q => q > t); if (at < 1) at = pl.length;
      const f = at < pl.length ? (t - cum[at - 1]) / Math.max(1, ms[at]) : 0.5; C().exec('paths.addPlace', { i, at, f, [key]: vOf(my) }); } });
  // the places: a handle each, START and END named by where they stand
  pl.forEach((q, k) => { const hx = X(cum[k]), hy = Y(q[key]), on = k === sel, R = 5;
    G.fill(hx - R, hy - R, 2 * R + 1, 2 * R + 1, 'black'); G.fill(hx - R + 1, hy - R + 1, 2 * R - 1, 2 * R - 1, on ? 'amber' : k === 0 || k === pl.length - 1 ? 'white' : c);
    if (q.smooth && k) G.fill(hx - 1, hy - 1, 3, 3, 'black'); // (a leg eased into this place: a dot in its handle)
    K.region(hx - R - 3, hy - R - 3, 2 * R + 7, 2 * R + 7, { id: id + '.g.p' + k, cursor: 'move', kind: 'slider', cmd: 'paths.place', args: { i, k },
      tip: (k === 0 ? 'The start' : k === pl.length - 1 ? 'The end' : 'Place ' + (k + 1)) + ': drag it, double-click to take it off',
      down: () => { Us.pathPlace = k; const d = /** @type {any} */ (K.drag); if (d) { d.t0p = cum[k]; d.prev = cum[k - 1] || 0; d.next = k + 1 < pl.length ? cum[k + 1] : -1; d.nextMs = ms[k + 1] || 0; } },
      move: (mx, my) => { const d = /** @type {any} */ (K.drag); if (!d || !d.moved) return; const mg = { merge: 'pathg:' + d.t0 }, v = vOf(my);
        if (k === 0) { C().exec('paths.place', { i, k, [key]: v }, mg); return; }
        // (its time, between its neighbours: the next place stays where it was, the end moves the end)
        const t = d.next >= 0 ? clamp(tOf(mx), d.prev + 1, d.next - 1) : Math.max(d.prev + 1, d.prev + (mx - X(d.prev)) / gw * tot);
        C().exec('paths.place', { i, k, [key]: v, time: t - d.prev }, mg);
        if (d.next >= 0) C().exec('paths.place', { i, k: k + 1, time: d.next - t }, mg); },
      dbl: () => { if (pl.length > 2) C().exec('paths.delPlace', { i, k }); } }); });
  return { ax, sel, key };
}
K.paths = (id, x, y, w, h, o = {}) => {
  const A = window.S88App, Mm = /** @type {any} */ (M()), lib = /** @type {LibPath[]} */ (A.pathLib ? A.pathLib() : []), sel = A.pathSel ? A.pathSel() : -1, pt = A.patch ? A.patch() : null;
  const sps = /** @type {SoundPath[]} */ ((pt && /** @type {any} */ (pt).paths) || []), own = o.sound ? sps.map((p, n) => ({ p, n })).filter(q => q.p && !q.p.lib) : [];
  const r = K.panel(x, y, w, h, 'PATHS' + (lib.length ? ' · ' + lib.length : ''), { icon: 'cube16', own: o.col || 'select', right: 44 });
  K.button(id + '.new', x + w - 42, y + 2, 40, 14, { cmd: 'paths.new', label: 'NEW', icon: null, font: 'small', flat: true, face: 'faceLo', inkOff: 'white' });
  if (!lib.length && !own.length) { // (said whole, on as many lines as it takes; too narrow for that, the shortest)
    const ls = G.wrap('No paths yet: NEW, or on a cube WANDER, RETRACE or REC', r.w - 8, 'small'), fits = ls.length * 10 <= r.h - 4;
    (fits ? ls : ['No paths yet']).forEach((l, i) => K.label(id + '.none' + (i || ''), r.x + 4, r.y + 9 + i * 10, r.w - 8, l, 'g4', 'small')); return; }
  const laidOn = (/** @type {string} */ name) => pt ? (pt.ops || []).map((op, k) => { const d = op.drive | 0; return d > 0 && (sps[d - 1] || /** @type {any} */ ({})).lib === name ? 'ABCD'[k] : ''; }).join('') : '';
  // (the chosen one's tools: a row where the panel is tall enough for it under a row of chips, else in MAKE's menu)
  const ch = 20, gap = 4, tools = sel >= 0 && r.h >= ch + gap + K.H && o.tools !== false, tp = tools && A.pathTools ? A.pathTools({ i: sel }) : null, editing = !!o.edit && !!window.S88State.U.pathEdit && tools && r.h >= ch + 2 * (gap + K.H) + 44, row2 = !!tp && !editing && r.h >= ch + 2 * (gap + K.H), graph = editing ? r.h - ch - 2 * (gap + K.H) - gap : 0, area = graph ? ch : tools ? r.h - (row2 ? 2 : 1) * (K.H + gap) : r.h;
  const cols = Math.max(1, Math.floor((r.w + gap) / 132)), cw = Math.floor((r.w - gap * (cols - 1)) / cols), rows = Math.max(1, Math.floor((area + gap) / (ch + gap)));
  const n = lib.length + own.length, first = sel >= cols * rows ? (Math.floor(sel / cols) - rows + 1) * cols : 0; // (the chosen one in view)
  for (let q = first; q < Math.min(n, first + cols * rows); ++q) {
    const cx = r.x + ((q - first) % cols) * (cw + gap), cy = r.y + Math.floor((q - first) / cols) * (ch + gap);
    if (q < lib.length) { const lp = lib[q], i = q, on = laidOn(lp.name), c = /** @type {Colour} */ (Mm.PATH_COLS[lp.col & 7] || 'selectHi');
      K.source(id + '.p' + i, cx, cy, cw, ch, { label: lp.name + (on ? ' · ' + on : ''), picW: 28, pic: (gx, gy, gw, gh) => ribbonPic(lp, gx, gy, gw, gh, c), on: i === sel, col: 'select', lays: true, cmds: ['paths.lay', 'paths.pick'],
        tip: 'Drag onto a cube to lay it there' + (o.drop ? ', or onto a control to move it' : '') + '. Click to choose', // (its name is on it: the tip says what to do)
        click: () => C().exec('paths.pick', { i }),
        drop: dest => { const m = /^OP ([A-D]) TABLE [XYZ]$/.exec(String(dest && dest.id || '')), k = dest && dest.k != null ? dest.k : m ? 'ABCD'.indexOf(m[1]) : -1;
          if (k >= 0) C().exec('paths.lay', { i, k }); else if (o.drop) o.drop(i, dest); } });
      if (i === sel) G.frame(cx - 1, cy - 1, cw + 2, ch + 2, 'amber');
    } else { const { p, n: sn } = own[q - lib.length];
      K.source(id + '.s' + sn, cx, cy, cw, ch, { label: 'PATH ' + (sn + 1) + ' · THE SOUND\'S', picW: 28, pic: (gx, gy, gw, gh) => ribbonPic(p, gx, gy, gw, gh, 'wellText'), cmds: ['paths.keep', 'op.value'],
        tip: 'Path ' + (sn + 1) + ', the sound\'s own: drag it onto a cube or a control. Click to keep it in the library',
        click: () => C().exec('paths.keep', { n: sn }), lays: true,
        drop: dest => { const m = /^OP ([A-D]) TABLE [XYZ]$/.exec(String(dest && dest.id || '')), k = dest && dest.k != null ? dest.k : m ? 'ABCD'.indexOf(m[1]) : -1;
          if (k >= 0) C().exec('op.value', { k, key: 'drive', value: sn + 1 }); else if (o.dropSound) o.dropSound(sn, dest); } }); }
  }
  if (!tools) return;
  // the chosen path: its name, RESET or FREE, its clock (where there is room), MAKE, DUP and DEL
  const lp = lib[sel], ty = r.y + r.h - K.H, wide = r.w >= 420, args = { i: sel }, ew = o.edit ? 50 : 0;
  if (ew) K.button(id + '.edit', r.x + r.w - ew, ty, ew, K.H, { cmd: 'paths.edit', label: window.S88State.U.pathEdit ? 'DONE' : 'EDIT', icon: null, font: 'small' });
  const cs = K.cols(r.x, r.w - (ew ? ew + 4 : 0), wide ? ['1.3fr', 52, '1fr', '1fr', 50, 36, 36] : ['1fr', 52, 50, 36, 36], 4);
  if (graph) { // the path as a graph, and the place chosen: which line, where it loops and waits, its leg eased, off
    const gy0 = r.y + ch + gap, gr = pathGraph(id, sel, lp, r.x, gy0, r.w, graph, /** @type {Colour} */ (Mm.PATH_COLS[lp.col & 7] || 'selectHi')), py = gy0 + graph + gap, k = gr.sel, q = lp.places[k];
    const pc = K.cols(r.x, r.w, ['1fr', 30, 30, 30, 62, 62, 70, 44], 4), Us = /** @type {any} */ (window.S88State.U);
    K.label(id + '.pl', pc[0][0], py + K.H / 2, pc[0][1], (k === 0 ? 'START' : k === lp.places.length - 1 ? 'END' : 'PLACE ' + (k + 1)) + ' OF ' + lp.places.length + ' · ' + 'XYZ'[gr.ax] + ' ' + q[gr.key] + (k ? ' · ' + Math.round(A.pathLegMs(q)) + ' MS' : ''), 'wellText', 'small');
    ['X', 'Y', 'Z'].forEach((nm, a) => K.button(id + '.ax' + a, pc[1 + a][0], py, pc[1 + a][1], K.H, { label: nm, icon: null, font: 'small', on: gr.ax === a, col: 'select', tip: 'Edit the path along ' + nm, click: () => { Us.pathAxis = a; } }));
    K.button(id + '.loopAt', pc[4][0], py, pc[4][1], K.H, { cmd: 'paths.point', args: { i: sel, key: 'loop', k }, icon: null, font: 'small' });
    K.button(id + '.relAt', pc[5][0], py, pc[5][1], K.H, { cmd: 'paths.point', args: { i: sel, key: 'rel', k }, icon: null, font: 'small' });
    K.button(id + '.ease', pc[6][0], py, pc[6][1], K.H, { cmd: 'paths.place', args: { i: sel, k, smooth: q.smooth ? 0 : 1 }, label: 'EASED', icon: null, font: 'small', on: !!q.smooth, col: 'select', tip: 'The leg into this place eases in and out' });
    K.button(id + '.delAt', pc[7][0], py, pc[7][1], K.H, { cmd: 'paths.delPlace', args: { i: sel, k }, label: 'DEL', icon: null, font: 'small' });
  }
  K.textField(id + '.name', cs[0][0], ty, cs[0][1], K.H, { cmd: 'paths.name', get: () => lp.name, set: (/** @type {string} */ v) => C().exec('paths.name', { i: sel, value: v }), max: 16, elide: true, tip: C().tipOf('paths.name', args) });
  K.button(id + '.free', cs[1][0], ty, cs[1][1], K.H, { cmd: 'paths.free', args, icon: null, font: 'small' });
  let c0 = 2;
  if (wide) { K.field(id + '.bars', cs[2][0], ty, cs[2][1], K.H, Object.assign(C().bind('paths.clock', { i: sel, key: 'bars' }), { label: 'BARS' }));
    K.field(id + '.ratio', cs[3][0], ty, cs[3][1], K.H, Object.assign(C().bind('paths.clock', { i: sel, key: 'ratio' }), { label: 'RATIO' })); c0 = 4; }
  const make = [['mirror', { axes: 'y' }], ['reverse', {}], ['slide', { by: [16, 0, 0] }], ['stretch', { k: 2 }], ['delay', {}], ['quantise', { n: 4 }]];
  const derived = () => make.map(([how, ex]) => ({ cmd: 'paths.derive', args: Object.assign({ i: sel, how }, ex) }));
  K.menuButton(id + '.make', cs[c0][0], ty, cs[c0][1], K.H, Object.assign({ cmd: 'menu.pathMake', label: 'MAKE', icon: null, font: 'small', menuW: 150, items: () => tp && !row2 ? /** @type {any[]} */ (tp.items).concat([{ sep: true, label: 'A NEW PATH' }], derived()) : derived() },
    tp && !row2 ? { tip: 'Change this path where it is, or make a new one from it' } : {}));
  K.button(id + '.dup', cs[c0 + 1][0], ty, cs[c0 + 1][1], K.H, { cmd: 'paths.copy', args, label: 'DUP', icon: null, font: 'small' });
  K.button(id + '.del', cs[c0 + 2][0], ty, cs[c0 + 2][1], K.H, { cmd: 'paths.delete', args, label: 'DEL', icon: null, font: 'small' });
  if (!tp || !row2) return;
  // its tools, each changing it where it is, and how long one round takes (what does not fit is left to the right: EVEN first)
  const y2 = ty - K.H - gap, lw = Math.ceil(G.tw(tp.said, 'small')) + 8, hows = /** @type {string[]} */ (tp.hows).slice(0, Math.max(2, Math.min(tp.hows.length, Math.floor((r.w - lw + 4) / 60)))), ts = K.cols(r.x, r.w - lw, hows.map(() => '1fr'), 4);
  hows.forEach((how, q) => K.button(id + '.' + how, ts[q][0], y2, ts[q][1], K.H, { cmd: tp.cmd, args: Object.assign({ how }, tp.args), icon: null, font: 'small' }));
  K.label(id + '.len', r.x + r.w - lw + 4, y2 + K.H / 2, lw - 4, tp.said, 'wellText', 'small', 'right');
};

K.cube = /** @type {CubeKit} */ (/** @type {unknown} */ ((/** @type {string} */ id, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {CubeDesc} */ o) => {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  // (laid over the page large, EXPAND: here only its place, the overlay draws it from this description, K.cube.overlay)
  if (!o.fx && U().cubeFocus === id && w >= LADDER.glyph && h >= LADDER.glyph) { FOCUS = { id, o }; G.fill(x, y, w, h, 'well'); G.frame(x, y, w, h, 'wellLine2'); return; }
  const dims = [0, 1, 2].map(a => Math.max(1, (o.dims || [])[a] | 0)), wrap = [0, 1, 2].map(a => !!(o.wrap || [])[a]), axes = [0, 1, 2].map(a => (o.axes || [])[a] || XYZ[a]);
  const col = o.col || (K.own && K.own !== 'select' ? K.own : 'g9'), pcol = light(col), still = K.still, now = K.now(), t = still || o.still ? 0 : now / 1000; // (o.still: what is read stands; the cube still turns, coasts and eases)
  const vk = o.fx && o.fx.part === 'main' ? o.fx.of + '.fx' : id; // (the key its view and turn are kept under: laid over the page, its own)
  const view = viewOf(vk, o, w, h), paths = o.paths || [], pe = o.pathEdit || null;
  const ed = o.edit != null && paths[o.edit] && pe ? paths[o.edit] : null, places = ed ? ed.places : [];
  // a path of as many places as it has (pathEdit.fixed: an envelope's stages): none added, none taken off, and empty
  // space still the point's, as with no path edited
  const fixed = !!(ed && pe && pe.fixed), canAdd = !!(ed && pe && pe.add && !fixed), canDel = !!(ed && pe && pe.del && !fixed), own = !!ed && !fixed;
  const st = ST[id] = ST[id] || { at: [0, 0, 0], trail: [], key: '', view, phase: 0, sel: -1, hover: null };
  st.view = view; st.phase = t; st.seen = st.hover; st.hover = null; st.drawn = null; st.box = { x, y, w, h };
  // what this frame drew, read back (K.cube.state(id).m): the step of the ladder, the point's width, the edges', the
  // paths', what is read, a place's, the least grab of a handle, the ticks and corners and lattice dots drawn
  st.m = { step: 'full', point: 0, near: 0, far: 0, pathSel: 0, path: 0, read: 0, place: 0, grab: 0, ticks: 0, corners: 0, lattice: 0, names: 0 };
  const sk = o.fx && o.fx.of || id; // (the place chosen is the cube's, whichever of its views in the overlay chose it)
  const sel = ed ? clamp(U().cubeSel[sk] == null ? places.length - 1 : U().cubeSel[sk], -1, places.length - 1) : -1; st.sel = sel;
  const select = (/** @type {number} */ i) => { U().cubeSel[sk] = i; if (pe && pe.select) pe.select(i); };
  // several points (o.points: every track a point on one stage), one chosen: its point is the cube's point (PB), the
  // others drawn in their colours, each with a handle; the one point (o.point) is a list of one
  // (the page's chosen (o.chosen, a track chosen anywhere) is the point; the cube keeps its own only where the page has none)
  const pts = o.points || null, psel = pts && pts.length ? clamp(o.chosen != null && o.chosen >= 0 ? o.chosen : U().cubeSel[sk + '.pt'] == null ? 0 : U().cubeSel[sk + '.pt'], 0, pts.length - 1) : 0;
  const PB = pts ? (pts[psel] && pts[psel].point) || null : o.point || null, LV = pts ? (pts[psel] && pts[psel].live) || null : o.live || null;
  const choose = (/** @type {number} */ j) => { U().cubeSel[sk + '.pt'] = j; if (o.choose) o.choose(j); };
  st.psel = psel;
  // the marks the only places a path stands on (o.lattice 'marks': scenes and the song's form): fixed, a click adds one
  const lat = o.lattice === 'marks' && (o.marks || []).length > 0;
  // a set one layer deep (dims [n, 1, 1] or [n, m, 1]): WIRE draws it as a sheet on the floor, its frames standing on it
  const flatSet = dims[2] <= 1 && o.flat !== false, SQ = flatSet ? SQUARE_FLAT : SQUARE; st.flat = flatSet && view === 'wire'; st.ridges = 0;
  // a click with a path edited (WIRE's empty space; a mark): its place is added once no second click came (a double-click squares on, or takes a place off)
  if (st.pend && (!ed || !pe || st.pend.view !== view)) st.pend = null;
  else if (st.pend && pe && K.now() - st.pend.t >= DBL) { const q = st.pend; st.pend = null; if (canAdd && pe.add) { pe.add(q.at, q.p, q.mg); select(q.at); } }
  const pointNow = PB ? PB.map((b, a) => b ? norm(b) : st.at[a]) : null;
  // a path along one axis (an envelope): its places are values on that axis, the other two where the point is
  /** @param {CubePath | null | undefined} pa @returns {number} */
  const axOf = pa => pa && pa.axis ? 'xyz'.indexOf(pa.axis) : -1;
  // where it is drawn: the engine's point, else the point set, else the edited path's first place; the edited path's walk a preview, faint
  const msOf = (/** @type {CubePlace} */ q) => pe && pe.ms ? pe.ms(q) : +(q.time == null ? 400 : q.time);
  let ghostAt = /** @type {number[] | null} */ (null);
  if (ed && !LV && places.length > 1 && !still && M().pathStart) {
    const wp = /** @type {any} */ (ed), key = JSON.stringify(ed); if (st.wkey !== key || !st.walk) { st.wkey = key; st.walk = M().pathStart(wp); st.wt = now; }
    const dt = Math.min(200, now - (st.wt || now)); st.wt = now; M().pathStep(st.walk, wp, false, dt, (M().song && M().song.bpm) || 120);
    if (st.walk.hold) st.walk = M().pathStart(wp); // (round again: a preview never stops)
    ghostAt = st.walk.at.slice();
  }
  const want = LV ? LV.slice(0, 3).map(v => +v || 0) : pointNow ? pointNow : ed && places.length ? [places[0].x, places[0].y, places[0].z] : [0, 0, 0];
  const skey = id + ':' + dims.join('x') + ':' + psel; if (st.key !== skey) { st.key = skey; st.at = want.slice(); st.trail = []; }
  for (let a = 0; a < 3; ++a) { st.at[a] = still ? want[a] : st.at[a] + (want[a] - st.at[a]) * 0.4; if (Math.abs(want[a] - st.at[a]) < 0.3) st.at[a] = want[a]; }
  const T = st.trail, last = T[T.length - 1];
  if (!last || Math.abs(last.at[0] - st.at[0]) + Math.abs(last.at[1] - st.at[1]) + Math.abs(last.at[2] - st.at[2]) > 2) { T.push({ at: st.at.slice(), t: now }); if (T.length > 96) T.shift(); }
  /** a path's place in the cube: its own, or (a path along one axis) its value there with the point's other two @param {CubePath | null | undefined} pa @param {CubePlace} q */
  const P3 = (pa, q) => { const a = axOf(pa); if (a < 0) return [q.x, q.y, q.z]; const p = (pointNow || st.at).slice(); p[a] = [q.x, q.y, q.z][a]; return p; };
  /** a place put on the edited path: along one axis, only that axis moves @param {number[]} p */
  const onAxis = p => { const a = axOf(ed); if (a < 0) return p; const q = (pointNow || st.at).slice(); q[a] = p[a]; return q; };
  if (ghostAt && axOf(ed) >= 0) ghostAt = P3(ed, { x: ghostAt[0], y: ghostAt[1], z: ghostAt[2] });
  const taken = /** @type {number[][]} */ ([]); // (the handles drawn: an axis's name is not written over one)
  const namedAt = /** @type {number[][]} */ ([]); // (the axes' names written, each with a space either side: two never read as one)
  const at = st.at, merge = () => K.drag ? 'cube:' + id + ':' + K.drag.t0 : undefined;
  /** @param {number[]} p @param {string} [mg] */
  const setPoint = (p, mg) => { if (!PB) return; if (st.rec) st.rec.g.push({ x: p[0], y: p[1], z: p[2], t: K.now() - st.rec.t0 }); setOf(PB, p, mg); };
  /** a point's three bound values set to a place, each through its command @param {any[]} B @param {number[]} p @param {string} [mg] */
  const setOf = (B, p, mg) => {
    B.forEach((b, a) => { if (!b || b.disabled) return; const v = denorm(b, p[a]); if (v === b.get()) return;
    if (b.put) b.put(v, mg); else if (mg && b.cmd) C().exec(b.cmd, Object.assign({}, b.args, { value: v }), { merge: mg }); else b.set(v); }); };
  /** where point j of several is now (the engine's, else its values) @param {number} j */
  const ptAt = j => { const q = /** @type {CubePoint[]} */ (pts)[j]; if (j === psel) return at; return q.live ? q.live.slice(0, 3).map(v => +v || 0) : q.point.map((b, a) => b ? norm(b) : 0); };
  // points that stand on one another (two tracks panned and levelled alike) fan out round where they stand while the
  // pointer is over them, each its own spot to pick, a 1 px line back to its place; the chosen stays where it is
  /** @type {Map<string, number[][]>} */ const fans = new Map();
  /** where point j is drawn and grabbed in a space @param {Space} sp @param {number} j @returns {number[]} */
  const spotOf = (sp, j) => { let f = fans.get(sp.key); if (!f) { f = fanOf(sp); fans.set(sp.key, f); } return f[j]; };
  /** @param {Space} sp @returns {number[][]} */
  const fanOf = sp => {
    const P = /** @type {CubePoint[]} */ (pts), raw = P.map((_, j) => sp.proj(ptAt(j))), out = raw.map(q => [q[0], q[1]]), mx = K.mouse.x, my = K.mouse.y, r = sp.r;
    if (mx < r.x || mx >= r.x + r.w || my < r.y || my >= r.y + r.h || P.length < 2) { if (st.fan === sp.key) st.fan = null; return out; }
    const was = st.fan === sp.key ? st.fanAt : null, ref = was || (() => { let b = -1, bd = 9; raw.forEach((q, j) => { const d = Math.hypot(q[0] - mx, q[1] - my); if (d < bd) { bd = d; b = j; } }); return b < 0 ? null : raw[b]; })();
    if (!ref) return out;
    const lot = raw.map((_, j) => j).filter(j => Math.hypot(raw[j][0] - ref[0], raw[j][1] - ref[1]) < 6), fan = lot.filter(j => j !== psel), n = fan.length;
    const R = Math.max(16, Math.ceil(7.5 / Math.sin(Math.PI / Math.max(2, n)))) + (lot.includes(psel) ? 2 : 0);
    if (lot.length < 2 || Math.hypot(ref[0] - mx, ref[1] - my) > (was ? R + 10 : 9)) { if (st.fan === sp.key) st.fan = null; return out; }
    st.fan = sp.key; st.fanAt = ref; st.m.fanned = n;
    fan.forEach((j, k) => { const a = -Math.PI / 2 + k * 2 * Math.PI / n; out[j] = [clamp(Math.round(ref[0] + Math.cos(a) * R), r.x + 7, r.x + r.w - 8), clamp(Math.round(ref[1] + Math.sin(a) * R), r.y + 7, r.y + r.h - 8)]; });
    return out; };
  /** @param {number} v @param {number} a */
  const fit = (v, a) => wrap[a] ? ((Math.round(v) % 128) + 128) % 128 : clamp(Math.round(v), 0, 127);
  const readAt = (/** @type {number[]} */ p) => o.read ? o.read(p[0], p[1], p[2]) : null;
  /** WIRE turned by DY (yaw) and DP (pitch), radians: free all the way round, remembered (cube.view) @param {number} dy @param {number} dp */
  const turn = (dy, dp) => { const v = U().cubeView[vk] || {}, round = (/** @type {number} */ q) => Math.atan2(Math.sin(q), Math.cos(q));
    C().exec('cube.view', { id: vk, yaw: round((v.yaw == null ? SQ[0] : v.yaw) + dy), pitch: round((v.pitch == null ? SQ[1] : v.pitch) + dp) }); };

  // ---- a glyph (smaller than 40 px): the cube at its smallest, the point where it is, the paths; a click opens it
  if (w < LADDER.glyph || h < LADDER.glyph) { st.m.step = st.step = 'glyph'; glyph(); return; }
  // ---- the strip (K.cubeBar): none when bare (LO-RES: the picture alone) or when the page draws one for its views
  const strip = !o.bare && o.bar !== false;
  if (strip) bar(id, x, y, w, o);
  const by = strip ? y + STRIP : y, bh = strip ? h - STRIP : h;
  // ---- the step of the ladder the picture is at (a box of 40 with a strip still gets its face)
  const step0 = stepOf(w, bh), step = step0 === 'glyph' ? 'face' : step0; st.m.step = st.step = step;
  // ---- hands: a press held still on the point plays it; a recorded drag; a turn let go coasts
  const recKey = o.recKey || id, armed = () => !!(o.record && PB && U().cubeRec[recKey]);
  if (st.press && (!K.drag || K.drag.t0 !== st.press.t0)) { if (st.press.on && o.audition) C().exec(o.audition.cmd, Object.assign({}, o.audition.args || {}, { on: false })); st.press = null; }
  if (st.press && !st.press.on && o.audition && K.drag && !K.drag.moved && now - st.press.t0 >= HOLD) { st.press.on = true; C().exec(o.audition.cmd, Object.assign({}, o.audition.args || {}, { on: true })); }
  /** a press on the point (or where a press moves it): held, it plays; armed or with Cmd, the drag is recorded @param {any} [e] */
  const pressPoint = e => { if (!K.drag) return; st.press = { t0: K.drag.t0, on: false }; st.rec = o.record && PB && (armed() || (e && (e.metaKey || e.ctrlKey))) ? { t0: now, g: [] } : null; };
  /** let go: the recorded gesture made a path that loops (in the drag's undo step) @param {string} mg */
  const letGo = mg => { const r = st.rec; st.rec = null; if (!r || !o.record) return; if (r.g.length >= 2) { delete U().cubeRec[recKey]; C().exec(o.record.cmd, Object.assign({}, o.record.args || {}, { places: r.g }), { merge: mg }); } };
  // one flat dark panel behind every cube, framed, so it reads as an object (amber: it takes the keys)
  G.fill(x, by, w, bh, 'well'); G.frame(x, by, w, bh, K.focus === id ? 'amber' : 'wellLine2');
  K.keyFor[id] = { hits: K.hits, fn: keys };

  // ---- the views, by the ladder: small, simplified in steps (LADDER)
  const h0 = K.hits.length, later = /** @type {(() => void)[]} */ ([]);
  // (EXPAND at the top right corner: nothing written under it. By touch its page's tools hold it, LO.cube: a finger's
  // square would cover what is under it; laid over the screen, the band's BACK is the way back)
  const ctl = (!o.fx && o.expand !== false && !o.touch) || (!!o.fx && o.fx.part === 'main' && !o.touch); // (by touch, over the screen: its band's BACK)
  if (ctl) taken.push([x + w - PIX.ctl - 4, by, PIX.ctl + 4, PIX.ctl + 4]);
  if (step === 'face') face();
  else if (step === 'two' && (view === 'wire' || view === 'slices')) slices();
  else if (view === 'wire') wire();
  else if (view === 'slices') slices();
  else if (view === 'frames') frames();
  else if (view === 'ribbon') ribbon();
  else torus();
  for (const f of later) f(); // (what is read under the pointer: over all the view drew, its names and numbers)
  if (ctl) expandCtl();
  if (o.touch) fingers(h0, o.touch);
  // (the least grab of the cube's handles, as drawn this frame: a finger's on LO-RES)
  for (let i = h0; i < K.hits.length; ++i) { const q = /** @type {any} */ (K.hits[i]); if (!q.float || q.small) continue; const g = Math.min(q.w, q.h); if (!st.m.grab || g < st.m.grab) st.m.grab = g; }
  return;

  // (EXPAND: the corner control, the module's; on the cube laid over, it takes it back)
  function expandCtl() { corner(id + '.expand', x, by, w, pcol, !!o.fx, o.fx ? o.fx.of : id); }

  // ======================================================================= by touch (o.touch: the least a finger finds)
  // A handle drawn small (the point in WIRE) is given a finger's size to press, round where it is drawn and kept inside
  // the cube; what only a mouse can do (a wheel on an axis's name) is no finger's target. A pad the edge cuts is the page's
  /** @param {number} from the first of the cube's hits @param {number} min */
  function fingers(from, min) {
    for (let i = from; i < K.hits.length; ++i) { const q = /** @type {any} */ (K.hits[i]); if (Math.min(q.w, q.h) >= min || Math.min(q.w, q.h) <= 0) continue;
      if (q.wheel && !q.down && !q.click && !q.move && !q.dbl) { q.small = true; continue; }
      if (Math.max(q.w, q.h) >= min) continue;
      const nw = Math.max(q.w, min), nh = Math.max(q.h, min); q.x = clamp(q.x - (nw - q.w) / 2, x, x + w - nw); q.y = clamp(q.y - (nh - q.h) / 2, by, by + bh - nh); q.w = nw; q.h = nh; }
  }

  // ======================================================================= spaces: where the point and the paths are drawn
  // A space maps a place (0..127 each) to the screen, and back on two axes (pair) holding the third.
  /** @typedef {{ key: string, r: Rect, pair: number[], alt?: number[], proj: (p: number[]) => number[], solve: (sx: number, sy: number, base: number[], pair: number[]) => number[], depth?: (p: number[]) => number, main: boolean, dest?: any, row?: boolean }} Space */
  /** @param {string} key @param {Rect} r @param {number} a @param {number} b @param {boolean} main @returns {Space} */
  function flat(key, r, a, b, main) {
    const pad = r.w >= 150 && r.h >= 110 ? 8 : Math.min(r.w, r.h) >= 40 ? 6 : 3, sx = (/** @type {number} */ v) => r.x + pad + v / 127 * (r.w - 2 * pad - 1), sy = (/** @type {number} */ v) => r.y + r.h - pad - 1 - v / 127 * (r.h - 2 * pad - 1);
    return { key, r, pair: [a, b], main, proj: p => [sx(p[a]), sy(p[b])],
      solve: (mx, my, base) => { const p = base.slice(); p[a] = (mx - r.x - pad) / (r.w - 2 * pad - 1) * 127; p[b] = (r.y + r.h - pad - 1 - my) / (r.h - 2 * pad - 1) * 127; return p.map((v, q) => clamp(v, 0, 127)); } };
  }
  /** snapped to the lattice on the pair's axes when near it (Alt: always) @param {Space} sp @param {number[]} p @param {number[]} pair */
  function snap(sp, p, pair) {
    const q = p.slice(); for (const a of pair) { const n = dims[a], k = n <= 1 ? 0 : Math.round(p[a] / (wrap[a] ? 128 / n : 127 / (n - 1))); q[a] = Math.min(127, lattice(wrap[a] ? k % n : clamp(k, 0, n - 1), n, wrap[a])); }
    const s0 = sp.proj(p), s1 = sp.proj(q);
    return K.mouse.alt || Math.hypot(s0[0] - s1[0], s0[1] - s1[1]) < 6 ? q : p.map(v => Math.round(v));
  }
  /** the lattice's places on a space: dots, or lines on a flat one */
  /** @param {Space} sp */
  function grid(sp) {
    // (a few strong ticks in from the foot and the left edge, a tick a place, at most PIX.ticks: no lattice of lines)
    const [a, b] = sp.pair, r = sp.r, L = Math.min(5, Math.floor(Math.min(r.w, r.h) / 8));
    const each = (/** @type {number} */ q, /** @type {(s: number[]) => void} */ f) => { const n = dims[q], every = Math.max(1, Math.ceil((n - 1) / (PIX.ticks - 1)));
      for (let i = 0; i < n; ++i) { if (i % every && i !== n - 1) continue; const p = [0, 0, 0]; p[q] = lattice(i, n, wrap[q]); f(sp.proj(p)); st.m.ticks++; } };
    if (L >= 2 && dims[a] > 1) each(a, s => G.fill(Math.round(s[0]), r.y + r.h - 1 - L, 1, L, 'wellText'));
    if (L >= 2 && dims[b] > 1) each(b, s => G.fill(r.x + 1, Math.round(s[1]), L, 1, 'wellText'));
    // a wrapped axis: its two edges are one: a mark on each, in the cube's colour, facing the way across
    for (const q of [a, b]) if (wrap[q]) { const ac = q === a;
      for (const end of [0, 1]) { const ex = ac ? (end ? r.x + r.w - 3 : r.x + 1) : r.x + Math.round(r.w / 2) - 2, ey = ac ? r.y + Math.round(r.h / 2) - 2 : end ? r.y + 1 : r.y + r.h - 3;
        G.fill(ex, ey, ac ? 2 : 5, ac ? 5 : 2, col); } }
  }
  /** where a path's places are on a space's screen. A path along one axis stands on the line through the point along it,
   * its places spread across the line by their times (an envelope, its time running across) @param {Space} sp @param {CubePath} pa */
  function screenOf(sp, pa) {
    const pl = pa.places || [], a = axOf(pa), pts = pl.map(q => sp.proj(P3(pa, q))); if (a < 0 || pl.length < 2) return pts;
    if (sp.row) return pts; // (a row: the places stand on the row's own line, where their shapes are; their times are the RIBBON's)
    const o0 = sp.proj(pointNow || at), e = (pointNow || at).slice(); e[a] = clamp(e[a] + 16, 0, 127); if (e[a] === (pointNow || at)[a]) e[a] -= 16;
    const o1 = sp.proj(e), dx = o1[0] - o0[0], dy = o1[1] - o0[1], L = Math.hypot(dx, dy); if (L < 0.5) return pts; // (the axis seen end on: the places one on another)
    const nx = -dy / L, ny = dx / L, cum = [0]; for (let i = 1; i < pl.length; ++i) cum.push(cum[i - 1] + Math.max(0, msOf(pl[i])));
    const tot = cum[cum.length - 1], span = Math.min(120, Math.max(sp.r.w, sp.r.h) * 0.25); // (wider as the space is: its places clear of the point)
    // (a place across from the point (its value the point's, its time halfway) stands clear of the point's handle, on
    // its side (the places in their order of time), further out where another place's handle is)
    const out = pts.map((q, i) => { const f = (tot > 0 ? cum[i] / tot : i / (pl.length - 1)) - 0.5; return [q[0] + nx * f * span, q[1] + ny * f * span]; });
    const near = (/** @type {number[]} */ a, /** @type {number[]} */ b) => Math.abs(a[0] - b[0]) < 12 && Math.abs(a[1] - b[1]) < 12;
    pts.forEach((q, i) => { const d = (out[i][0] - q[0]) * nx + (out[i][1] - q[1]) * ny;
      const ax = q[0] - o0[0], ay = q[1] - o0[1], an = ax * nx + ay * ny, bx = ax - an * nx, by = ay - an * ny, need = Math.sqrt(Math.max(0, CLEAR * CLEAR - bx * bx - by * by));
      if (Math.abs(an + d) >= need) return;
      const sg = an + d < 0 ? -1 : 1, at = (/** @type {number} */ e) => [q[0] + nx * (e - an), q[1] + ny * (e - an)], free = (/** @type {number[]} */ p) => p[0] >= sp.r.x + 6 && p[0] <= sp.r.x + sp.r.w - 6 && p[1] >= sp.r.y + 6 && p[1] <= sp.r.y + sp.r.h - 6 && !out.some((o, k) => k !== i && near(o, p));
      out[i] = [0, 12, 24].map(e => sg * (need + e)).map(at).find(free) || at(sg * need); });
    return out;
  }
  /** a name written beside a place on a space, where it covers no handle, leg, name or the point: under it, over it, then
   * beside it; none where none is free @param {Space} sp @param {string} nid @param {string} s @param {number[]} p0 the place on the screen
   * @param {Colour} c @param {number[][]} busy the handles and legs drawn (x, y) */
  function nameBeside(sp, nid, s, p0, c, busy) {
    const lw = Math.ceil(G.tw(s, 'small')) + 2; if (lw > sp.r.w / 3) return false; // (a name is written whole, or not at all)
    const free = (/** @type {number} */ lx, /** @type {number} */ ly) => lx >= sp.r.x + 1 && lx + lw <= sp.r.x + sp.r.w - 1 && ly - 5 >= sp.r.y + 1 && ly + 5 <= sp.r.y + sp.r.h - 1
      && !busy.some(([hx, hy]) => hx + 9 > lx && hx - 9 < lx + lw && hy + 9 > ly - 5 && hy - 9 < ly + 5) && !taken.some(([tx, ty, tw, th]) => tx < lx + lw + 4 && tx + tw + 4 > lx && ty < ly + 5 && ty + th > ly - 5); // (4 px clear of another name: two never read as one)
    const sx = Math.round(p0[0]), sy = Math.round(p0[1]), spot = [[sx - 2, sy + 7], [sx - 2, sy + 12], [sx - 2, sy - 12], [sx - 2, sy + 14], [sx - 2, sy - 14], [sx + 9, sy], [sx - lw - 9, sy], [sx - 2, sy + 18], [sx - 2, sy - 18], [sx + 13, sy], [sx - lw - 13, sy]].find(([lx, ly]) => free(lx, ly));
    if (!spot) return false;
    G.fill(spot[0] - 1, spot[1] - 5, lw + 1, 10, 'well'); K.label(nid, spot[0], spot[1], lw, s, c, 'small'); st.m.names++; // (a dark backing: whole where it crosses a line)
    taken.push([spot[0], spot[1] - 5, lw, 10]); return true;
  }
  /** what a space shows: the marks, the paths, the trail, the points; then its handles @param {Space} sp @param {{ drop?: boolean }} [so] */
  function scene(sp, so = {}) {
    const handles = ed ? screenOf(sp, ed) : []; // (a name is not written under a place's handle, nor a leg's)
    const legs = canAdd && !lat ? handles.slice(1).map((q, i) => [(handles[i][0] + q[0]) / 2, (handles[i][1] + q[1]) / 2, Math.hypot(q[0] - handles[i][0], q[1] - handles[i][1])]).filter(q => q[2] >= 16) : [];
    const busy = handles.concat(legs, lat ? (o.marks || []).map(m => sp.proj(m.at)) : []); // (nor under a fixed place, a handle too)
    { const s = sp.proj(at), g = grabOf(15), h2 = (g - 1) / 2; taken.push([Math.round(s[0]) - h2, Math.round(s[1]) - h2, g, g]); } // (nor over the point, drawn after, nor where it is grabbed)
    if (pts) pts.forEach((_, j) => { if (j === psel) return; const s = spotOf(sp, j), g = grabOf(11), h2 = (g - 1) / 2; taken.push([Math.round(s[0]) - h2, Math.round(s[1]) - h2, g, g]); });
    (o.marks || []).forEach((m, n) => { const s = sp.proj(m.at);
      if (lat) { G.fill(Math.round(s[0]) - 3, Math.round(s[1]) - 3, 7, 7, 'black'); G.frame(Math.round(s[0]) - 3, Math.round(s[1]) - 3, 7, 7, 'wellText'); taken.push([Math.round(s[0]) - 3, Math.round(s[1]) - 3, 7, 7]); } // (a place a path stands on: a stone, no axis's name over it)
      else G.fill(Math.round(s[0]) - 1, Math.round(s[1]) - 1, 3, 3, 'wellText'); });
    paths.forEach((pa, n) => drawPath(sp, pa, n === o.edit && !!ed));
    // (the marks' names over the paths, each on its dark backing: a leg never runs through a name, and a name that would
    // cover another, a place or the point is not written)
    if (sp.r.w >= 150 && sp.main && !sp.row) (o.marks || []).forEach(m => { if (m.name) nameBeside(sp, id + '.' + sp.key + '.m' + m.name, m.name, sp.proj(m.at), 'wellDim', busy); });
    // the trail: where the point has been, fading
    const tr = T.slice(-24); tr.forEach((q, i) => { const s = sp.proj(q.at); G.alpha((i + 1) / (tr.length + 1) * 0.8); G.fill(Math.round(s[0]), Math.round(s[1]), 1, 1, 'white'); }); G.alpha(1);
    if (ghostAt) { const s = sp.proj(ghostAt); G.ring(s[0], s[1], 3, pcol, 1); }
    const big = sp.r.w >= 150 && sp.r.h >= 110, small = Math.min(sp.r.w, sp.r.h) < 60; // (a big space: room for the points' names)
    // the other points (several on one stage): each a smaller solid disc in its colour, outlined, its name beside it
    if (pts) pts.forEach((q, j) => { if (j === psel) return; const s = spotOf(sp, j), c = q.col || pcol, cx = Math.round(s[0]) + 0.5, cy = Math.round(s[1]) + 0.5, s0 = sp.proj(ptAt(j));
      if (Math.hypot(s0[0] - s[0], s0[1] - s[1]) > 1) G.line(Math.round(s0[0]), Math.round(s0[1]), Math.round(s[0]), Math.round(s[1]), c, 1); // (fanned out: a line back to where it stands)
      G.disc(cx, cy, 5.5, 'black'); G.disc(cx, cy, 4.5, c); G.disc(cx, cy, 2.5, 'black'); G.disc(cx, cy, 1.5, 'white');
      if (q.name && sp.main && big) nameBeside(sp, id + '.' + sp.key + '.n' + q.id, q.name, s, c, busy); });
    if (!PB && !LV && lat) return; // (a path on fixed places, no point of its own: the path is all)
    const s = sp.proj(at); if (sp.main) st.drawn = [Math.round(s[0]), Math.round(s[1])];
    taken.push([Math.round(s[0]) - 7, Math.round(s[1]) - 7, 15, 15]); // (no name over the point)
    // its drop line to the floor and its shadow there, 1 px solid
    if (so.drop) { const f = sp.proj([at[0], 0, at[2]]); G.line(Math.round(s[0]), Math.round(s[1]), Math.round(f[0]), Math.round(f[1]), LV ? 'amber' : pcol, 1); G.fill(Math.round(f[0]) - 3, Math.round(f[1]), 7, 1, LV ? 'amber' : pcol); }
    const pc = pts && pts[psel] && pts[psel].col || col;
    pointPic(s[0], s[1], LV ? 'amber' : pc, small);
    if (pts && pts[psel] && pts[psel].name && sp.main && big) nameBeside(sp, id + '.' + sp.key + '.n' + pts[psel].id, pts[psel].name, s, 'white', busy);
  }
  /** the point: a solid white disc PIX.core wide, a dark outline, a ring in its colour (amber: where the engine has it),
   * a dark outline again, so it reads on any wave or picture behind; centred on a pixel, so it is round
   * @param {number} sx @param {number} sy @param {Colour} rc @param {boolean} small a space under 60: the ring 1 px */
  function pointPic(sx, sy, rc, small) {
    const cx = Math.round(sx) + 0.5, cy = Math.round(sy) + 0.5, core = PIX.core / 2, R = core + 1 + (small ? 1 : 2) + 1;
    G.disc(cx, cy, R, 'black'); G.disc(cx, cy, R - 1, rc); G.disc(cx, cy, core + 1, 'black'); G.disc(cx, cy, core, 'white');
    st.m.point = Math.max(st.m.point, 2 * R);
  }
  /** @param {Space} sp @param {CubePath} pa @param {boolean} mine */
  function drawPath(sp, pa, mine) {
    const pl = pa.places || [], c = pa.col || pcol, pts2 = screenOf(sp, pa); if (!pl.length) return;
    const wd = mine ? PIX.pathSel : PIX.path; st.m[mine ? 'pathSel' : 'path'] = wd;
    // (a row: the stretch of the line the path sweeps, a bar under the line in its colour; no legs, they would lie on one another)
    // (a small row: the bar and where the path is now, nothing else: its stops would stand on one another; they are EXPAND's)
    const rowSmall = !!sp.row && sp.r.w < 150 && !mine;
    if (sp.row && pts2.length > 1) { const xs = pts2.map(q => Math.round(q[0])), x0 = Math.min(...xs), x1 = Math.max(...xs), ly2 = Math.round(pts2[0][1]), bh = rowSmall ? 3 : 2;
      G.fill(x0 - 1, ly2 + 1, Math.max(5, x1 - x0 + 3), bh + 2, 'black'); G.fill(x0, ly2 + 2, Math.max(3, x1 - x0 + 1), bh, c); }
    else if (pts2.length > 1) G.poly(pts2.map(q => [Math.round(q[0]), Math.round(q[1])]), c, wd);
    if (pa.loop != null && pa.loop >= 0 && pa.loop < pl.length - 1) G.dots([pts2[pts2.length - 1], pts2[pa.loop]], c, 2, 2, 1); // (round again: back to the loop point)
    // the leg under the pointer (or its handle held) brightens: white, 2 px
    if (mine && pts2.length > 1) { const mx = K.mouse.x, my = K.mouse.y, inR = mx >= sp.r.x && mx < sp.r.x + sp.r.w && my >= sp.r.y && my < sp.r.y + sp.r.h;
      for (let i = 1; i < pts2.length; ++i) { const [ax, ay] = pts2[i - 1], [ex, ey] = pts2[i], lid = id + '.' + sp.key + '.l' + i;
        const L2 = (ex - ax) ** 2 + (ey - ay) ** 2, f = L2 ? clamp(((mx - ax) * (ex - ax) + (my - ay) * (ey - ay)) / L2, 0, 1) : 0, d = Math.hypot(mx - ax - f * (ex - ax), my - ay - f * (ey - ay));
        if (K.isDrag(lid) || (!K.drag && (K.isHover(lid) || (inR && d <= PIX.reach && f > 0.05 && f < 0.95)))) { G.line(Math.round(ax), Math.round(ay), Math.round(ex), Math.round(ey), 'white', 2); break; } } }
    // each leg of the path edited ticked at equal times: an eased leg's ticks bunch at its ends
    if (mine) for (let i = 1; i < pts2.length; ++i) { const [ax, ay] = pts2[i - 1], [ex, ey] = pts2[i], n = clamp(Math.round(Math.hypot(ex - ax, ey - ay) / 9), 0, 8);
      for (let j = 1; j < n; ++j) { const f = j / n, e = pl[i].smooth ? f * f * (3 - 2 * f) : f; G.fill(Math.round(ax + (ex - ax) * e), Math.round(ay + (ey - ay) * e), 1, 1, 'black'); } }
    // its places: squares PIX.place wide, outlined (a path only shown, of many places (a step each): a mark at most every sixteenth of it, smaller)
    if (!rowSmall) {
    const every = mine ? 1 : Math.ceil(pl.length / 16), q2 = mine ? PIX.place : 5, o2 = (q2 + 1) / 2;
    if (mine) st.m.place = q2;
    pts2.forEach(([px, py], i) => { if (i % every) return; const qx = Math.round(px), qy = Math.round(py); G.fill(qx - o2, qy - o2, q2 + 2, q2 + 2, 'black'); G.fill(qx - o2 + 1, qy - o2 + 1, q2, q2, mine && i === sel ? 'amber' : i === 0 ? 'white' : c); });
    }
    // a path along one axis: each place's time beside it (when the space is the main one and big enough to read)
    const legs = canAdd && !lat ? pts2.slice(1).map((q, i) => [(pts2[i][0] + q[0]) / 2, (pts2[i][1] + q[1]) / 2, Math.hypot(q[0] - pts2[i][0], q[1] - pts2[i][1])]).filter(q => q[2] >= 16) : [];
    if (mine && axOf(pa) >= 0 && sp.main && sp.r.w >= 150) pts2.forEach((q, i) => { if (!i) return; const ms = Math.round(msOf(pl[i])); nameBeside(sp, id + '.' + sp.key + '.tm' + i, ms >= 1000 ? (ms / 1000).toFixed(1) + ' S' : ms + ' MS', q, 'wellText', pts2.concat(legs)); });
    // where it is now: its own moving point, in its colour (every path through the cube, not only the one walked)
    const lv = pa.live || (pa.song ? songAt(id + ':' + paths.indexOf(pa), pa) : null);
    if (lv) { const s = sp.proj(axOf(pa) >= 0 ? P3(pa, { x: lv[0], y: lv[1], z: lv[2] }) : lv), cx = Math.round(s[0]) + 0.5, cy = Math.round(s[1]) + 0.5; G.disc(cx, cy, 5.5, 'black'); G.ring(cx, cy, 3.5, c, 2); G.disc(cx, cy, 1.5, 'white'); } // (where a path is now: ringed in its colour, outlined, white within)
  }
  /** the regions of a space: its background (the point, or a click that adds a place), the point's handle, the other
   * points', the marks a path stands on, the places, the legs, the flags @param {Space} sp @param {{ turn?: boolean }} [so] */
  function hands(sp, so = {}) {
    const bid = id + '.' + sp.key, r = sp.r, pairNow = () => K.mouse.shift && sp.alt && !o.fine ? sp.alt : sp.pair; // (Shift: in depth; in the overlay, a tenth of the speed)
    const hv = K.isHover(bid) && !K.drag, selAt = () => ed && sel >= 0 ? P3(ed, places[sel]) : at;
    if (hv) { const p = snap(sp, sp.solve(K.mouse.x, K.mouse.y, selAt(), pairNow()), pairNow()); st.hover = p; later.push(() => preview(sp, p)); }
    const b0 = PB && PB[sp.pair[0]], adds = canAdd && !lat; // (a click on empty space adds a place: not where the places are fixed, nor their number)
    if (!ed && !PB && !so.turn && !pts) { K.region(r.x, r.y, r.w, r.h, { id: bid, lay: o.lay, tip: sp.pair.map(a => axes[a]).join(' across, ') + ' up' }); return; } // (nothing here moves by hand: a picture)
    K.region(r.x, r.y, r.w, r.h, { id: bid, focus: id, lay: o.lay, cursor: so.turn ? 'rotate' : adds ? 'cross' : own ? 'arrow' : armed() ? 'pencil' : 'hand', kind: own ? undefined : 'slider',
      cmds: own ? [pe ? pe.cmds[0] : 'path.addPlace'].concat(so.turn ? ['cube.view'] : []) : (PB || []).filter(Boolean).map(b => b.cmd).concat(so.turn ? ['cube.view'] : []).slice(0, 4),
      cmd: own || !b0 ? undefined : b0.cmd, args: own || !b0 ? undefined : b0.args, dest: b0 ? b0.dest : null, // (WIRE too, and a path edited: a modulator dropped anywhere on the cube moves its first axis, docs/HIG.md 10)
      tip: (so.turn ? 'Drag to turn the cube, double-click to square it on' + (adds ? '. Click to add a place' : '') : adds ? 'Click to add a place after the selected one' : lat ? 'Click a place to add it to the path' : 'Drag the point: ' + sp.pair.map(a => axes[a]).join(' across, ') + ' up') + (so.turn || own ? '' : '. Arrow keys move it'),
      down: (mx, my, e) => { if (e && e.button === 2) return; st.coast = null; if (so.turn) st.pend = null; /* (pressed again before a click's place was added: a double-click or a turn, neither adds it) */ if (!own && !so.turn && PB) { pressPoint(e); if (!(o.fine && e && e.shiftKey)) setPoint(aim(sp, mx, my, pointNow || at, sp.pair), merge()); } }, // (Shift held in the overlay: no jump, the drag moves it finely from where it is)
      move: (mx, my, dx, dy) => { const d = /** @type {any} */ (K.drag); if (!d || !d.moved) return;
        if (so.turn) { if (!d.turned) { if (Math.hypot(mx - d.x0, my - d.y0) < PIX.turn) return; d.turned = true; st.pend = null; } // (a deliberate drag turns it; a click never nudges the view, and a click still waiting out a double-click is dropped: the turn edits nothing)
          turn(dx * TURN, dy * TURN); st.spin = { v: [dx * TURN, dy * TURN], t: K.now() }; return; }
        if (!own && PB) setPoint(aim(sp, mx, my, pointNow || at, sp.pair), merge()); },
      up: (mx, my, d) => { if (d && !so.turn && !own) letGo('cube:' + id + ':' + d.t0);
        if (d && d.moved && /** @type {any} */ (d).turned && so.turn && st.spin && !still && K.now() - st.spin.t < 120) { const v = st.spin.v, m = Math.hypot(v[0], v[1]), k = m > COAST_MAX ? COAST_MAX / m : 1; st.coast = { v: [v[0] * k, v[1] * k], t: K.now(), t0: K.now(), done: 0 }; } // (let go while turning: it coasts a little, gently)
        if (!d || d.moved || (d.h && d.h.id !== bid)) return; const mg = 'cube:' + id + ':' + d.t0, pr = pairNow();
        if (!adds) return; // (no path chosen, or its places fixed: a click on empty space edits nothing; the point has its own handle)
        const p = onAxis(snap(sp, sp.solve(mx, my, selAt(), pr), pr));
        if (so.turn) st.pend = { p, t: K.now(), mg, at: sel + 1, view }; // (WIRE: the place waits out a double-click, which squares it on instead)
        else { if (pe) pe.add(sel + 1, p, mg); select(sel + 1); } },
      dbl: so.turn ? () => { st.coast = null; st.pend = null; C().exec('cube.view', { id: vk, yaw: SQ[0], pitch: SQ[1] }); } : undefined, // (WIRE: square on again, editing nothing)
      wheel: dd => wheelThird(sp, dd) });
    // (the marks first, the other points and the places over them, the point on top of all: a press on the point is
    // the point's, a place or another point under it is still the point (a path along one axis stands its places clear
    // of it; a place where the point is, the newest of a recorded path, is reached once the point moves off it))
    // (the point's reach, the 4 px past it, under them all: a mark or a place beside the point is still its own)
    // (the places' reach too, under the marks: a free mark beside a place is still the mark's)
    const ph = PB && pointNow && (so.turn || ed || pts);
    if (ph) pointHand(sp, pairNow, grabOf(15));
    if (ed && pe) pathHands(sp, pairNow, true);
    if (lat && ed && pe) marksHands(sp);
    if (pts) pointsHands(sp, pairNow);
    if (ed && pe) pathHands(sp, pairNow, false);
    if (ph) pointHand(sp, pairNow, Math.max(PIX.grab, 15));
  }
  /** the point's own handle (WIRE, whose background turns the cube; a path edited, whose background adds places), g px
   * square @param {Space} sp @param {() => number[]} pairNow @param {number} g */
  function pointHand(sp, pairNow, g) {
    const s = sp.proj(at), hid = id + '.' + sp.key + '.pt', b0 = /** @type {any[]} */ (PB)[0], o2 = (g - 1) / 2;
    taken.push([Math.round(s[0]) - 7, Math.round(s[1]) - 7, 15, 15]);
    K.region(Math.round(s[0]) - o2, Math.round(s[1]) - o2, g, g, { id: hid, focus: id, lay: o.lay, float: true, cursor: armed() ? 'pencil' : 'hand', kind: 'slider', cmd: b0 && b0.cmd, args: b0 && b0.args, dest: b0 && b0.dest,
      tip: armed() ? 'Drag the point: the gesture is recorded, and loops' : o.fine ? 'Drag the point, or Shift-drag at a tenth of the speed, and hold it still to hear it' : pts && pts[psel] && pts[psel].name ? short('Drag ' + pts[psel].name + ', Shift-drag along ' + axes[2] + ', hold it still to hear it', 'Drag ' + pts[psel].name + ', or move it with the arrow keys')
        : short('Drag the point, Shift-drag along ' + axes[2] + ', hold it still to hear it', 'Drag the point, Shift-drag in depth'),
      down: (mx, my, e) => { st.coast = null; pressPoint(e); },
      move: (mx, my) => { const pr = pairNow(); setPoint(aim(sp, mx, my, pointNow || at, pr), merge()); },
      up: (mx, my, d) => { if (d) letGo('cube:' + id + ':' + d.t0); } });
  }
  /** the other points of several, each a handle: a press chooses it, a drag moves it (one undo step) @param {Space} sp @param {() => number[]} pairNow */
  function pointsHands(sp, pairNow) {
    /** @type {CubePoint[]} */ (pts).forEach((q, j) => { if (j === psel || !q.point) return;
      const s = spotOf(sp, j), s0 = sp.proj(ptAt(j)), dx = s[0] - s0[0], dy = s[1] - s0[1], b0 = q.point[0], hid = id + '.' + sp.key + '.q' + j, g = grabOf(11), o2 = (g - 1) / 2;
      taken.push([Math.round(s[0]) - 6, Math.round(s[1]) - 6, 13, 13]);
      K.region(Math.round(s[0]) - o2, Math.round(s[1]) - o2, g, g, { id: hid, focus: id, lay: o.lay, float: true, cursor: 'hand', kind: 'slider', cmd: b0 && b0.cmd, args: b0 && b0.args, dest: b0 && b0.dest,
        tip: short((q.name || 'Point ' + (j + 1)) + ': drag it, or click to choose it', 'Drag it, or click to choose it'),
        down: () => { st.coast = null; st.fanOff = [dx, dy]; choose(j); },
        move: (mx, my) => { const d = K.drag; if (!d || !d.moved) return; st.fan = null; const pr = pairNow(), from = q.point.map((b, a) => b ? norm(b) : 0); const off = st.fanOff || [0, 0]; setOf(q.point, aim(sp, mx - off[0], my - off[1], from, pr), merge()); } }); }); // (from a fanned spot: moved as far as the pointer, from where it stands)
  }
  /** the marks a path stands on (o.lattice 'marks'): a click adds the mark after the selected place, once no second click came @param {Space} sp */
  function marksHands(sp) {
    (o.marks || []).forEach((m, n) => { const s = sp.proj(m.at), mid = id + '.' + sp.key + '.k' + n, g = grabOf(7), o2 = (g - 1) / 2;
      K.region(Math.round(s[0]) - o2, Math.round(s[1]) - o2, g, g, { id: mid, focus: id, float: true, cursor: 'finger', cmd: /** @type {CubePathEdit} */ (pe).cmds[0], tip: short('Click to add ' + (m.name || 'this place') + ' to the path, after the selected place', 'Click to add ' + (m.name || 'it') + ' to the path'),
        up: (mx, my, d) => { if (!d || d.moved) return; const m2 = markNear(sp, mx, my) || m; st.pend = { p: m2.at.slice(), t: K.now(), mg: 'cube:' + id + ':' + d.t0, at: sel + 1, view }; } }); }); // (marks that overlap: the nearest the pointer, not the last drawn)
  }
  /** the mark nearest a place on the screen, within reach (14 px) @param {Space} sp @param {number} mx @param {number} my */
  function markNear(sp, mx, my) { let best = null, bd = 14; for (const m of o.marks || []) { const s = sp.proj(m.at), dd = Math.hypot(s[0] - mx, s[1] - my); if (dd < bd) { bd = dd; best = m; } } return best; }
  /** a path's handles: reach (its places' reach alone, drawn under the marks), or the rest over them
   * (the legs with the reach: there are no marks where legs are) @param {Space} sp @param {() => number[]} pairNow @param {boolean} reach */
  function pathHands(sp, pairNow, reach) {
    const pl = places, P = /** @type {CubePathEdit} */ (pe), pts2 = screenOf(sp, /** @type {CubePath} */ (ed)), base = (/** @type {number} */ i) => P3(ed, pl[i]);
    // the legs: a handle in the middle of each pulls out a new place; a double-click eases the leg (or not). None where the places are fixed
    if (reach && !lat && canAdd) for (let i = 1; i < pts2.length; ++i) { const lx = Math.round((pts2[i - 1][0] + pts2[i][0]) / 2), ly = Math.round((pts2[i - 1][1] + pts2[i][1]) / 2);
      if (Math.hypot(pts2[i][0] - pts2[i - 1][0], pts2[i][1] - pts2[i - 1][1]) < 16) continue;
      const lid = id + '.' + sp.key + '.l' + i, lh = K.isHover(lid) || K.isDrag(lid);
      G.fill(lx - 2, ly - 2, 5, 5, 'black'); G.frame(lx - 2, ly - 2, 5, 5, lh ? 'white' : pcol);
      taken.push([lx - 4, ly - 4, 9, 9]); const g = grabOf(5), o2 = (g - 1) / 2;
      K.region(clamp(lx - o2, x, Math.max(x, x + w - g)), clamp(ly - o2, by, Math.max(by, by + bh - g)), g, g, { id: lid, focus: id, float: true, cursor: 'hand', cmd: P.cmds[0], cmds: P.cmds, tip: 'Leg ' + i + ': drag to pull out a place, double-click to ' + (pl[i].smooth ? 'straighten it' : 'ease it'),
        move: (mx, my) => { const d = K.drag; if (!d || !d.moved) return; const p = onAxis(aim(sp, mx, my, base(i), pairNow()));
          if (!d.pulled) { d.pulled = true; if (P.add) P.add(i, p, merge()); select(i); } else P.move(i, p, merge()); },
        dbl: () => { if (P.smooth) P.smooth(i, !pl[i].smooth); } });
    }
    // (each place twice: its reach, 4 px past it, under them all; then its own square, PIX.grab, over them: where
    // places crowd, a press on one is that one's)
    const placeHand = (/** @type {number[]} */ [px, py], /** @type {number} */ i, /** @type {number} */ g) => {
      const pid = id + '.' + sp.key + '.p' + i, o2 = (g - 1) / 2;
      if (g > PIX.grab) taken.push([Math.round(px) - 5, Math.round(py) - 5, 11, 11]);
      K.region(clamp(Math.round(px) - o2, x, Math.max(x, x + w - g)), clamp(Math.round(py) - o2, by, Math.max(by, by + bh - g)), g, g, { id: pid, focus: id, float: true, cursor: 'finger', cmd: P.cmds[1], cmds: P.cmds,
        tip: lat ? 'Place ' + (i + 1) + '. Click to add it again after the selected place, drag it to another place, double-click to take it off' : 'Place ' + (i + 1) + (canDel ? '. Drag to move it, double-click to take it off' : '. Drag to move it'),
        down: () => { if (!lat) select(i); }, // (fixed places: a click adds the mark under it after the selected place, so it chooses nothing; a drag chooses it)
        move: (mx, my) => { const d = K.drag; if (!d || !d.moved) return;
          if (lat) { if (sel !== i) select(i); const m = markNear(sp, mx, my), q = pl[i]; if (m && (m.at[0] !== q.x || m.at[1] !== q.y || m.at[2] !== q.z)) P.move(i, m.at.slice(), merge()); return; } // (fixed places: from mark to mark)
          const pr = pairNow(); P.move(i, onAxis(aim(sp, mx, my, base(i), pr)), merge()); },
        up: lat ? (mx, my, d) => { if (!d || d.moved) return; const q = pl[i], m = markNear(sp, mx, my); st.pend = { p: m ? m.at.slice() : [q.x, q.y, q.z], t: K.now(), mg: 'cube:' + id + ':' + d.t0, at: sel + 1, view }; } : undefined, // (the mark nearest the pointer: a free mark beside a place is its own)
        dbl: () => { st.pend = null; if (canDel && P.del && pl.length > 1) { P.del(i); select(Math.max(0, i - 1)); } } });
    };
    if (reach) { pts2.forEach((q, i) => placeHand(q, i, grabOf(PIX.place + 2))); return; }
    pts2.forEach((q, i) => placeHand(q, i, PIX.grab));
    if (!sp.main || !pl.length || !P.point) return;
    // the loop and release flags: over their places, or parked in the space's top right corner; drag one onto a place,
    // or off to none
    const ed0 = /** @type {CubePath} */ (ed), tws = [Math.ceil(G.tw('LOOP', 'small')) + 4, Math.ceil(G.tw('REL', 'small')) + 4];
    [['loop', 'LOOP', ed0.loop], ['rel', 'REL', ed0.rel]].forEach(([key, label, v], f) => {
      const on = typeof v === 'number' && v >= 0 && v < pl.length, fid = id + '.' + sp.key + '.' + key, dr = K.isDrag(fid), tw = tws[f];
      const fx0 = clamp(Math.round(dr ? K.mouse.x - tw / 2 : on ? pts2[/** @type {number} */ (v)][0] - tw / 2 : sp.r.x + sp.r.w - 2 - (f ? tw : tws[0] + tws[1] + 3)), sp.r.x + 1, sp.r.x + sp.r.w - tw - 1);
      const fy0 = clamp(Math.round(dr ? K.mouse.y - 5 : on ? pts2[/** @type {number} */ (v)][1] - 18 - f * 11 : sp.r.y + 2), sp.r.y + 1, sp.r.y + sp.r.h - 11);
      const hits = (/** @type {number} */ xx, /** @type {number} */ yy) => taken.some(([tx, ty, ttw, tth]) => tx < xx + tw && tx + ttw > xx && ty < yy + 10 && ty + tth > yy);
      // (a flag is not put over a handle, a name or the point: moved off it, up or down first, then aside)
      const tries = [0, -12, 12, -24, 24, -36, 36].flatMap(dy => [0, -(tw + 6), tw + 6].map(dx => [clamp(fx0 + dx, sp.r.x + 1, sp.r.x + sp.r.w - tw - 1), clamp(fy0 + dy, sp.r.y + 1, sp.r.y + sp.r.h - 11)]));
      const [fx, fy] = dr ? [fx0, fy0] : tries.find(([xx, yy]) => !hits(xx, yy)) || [fx0, fy0];
      taken.push([fx, fy, tw, 10]);
      // (set: the path's colour, dark words; parked: the well's dark, framed, light words: readable either way, no alpha)
      if (on || dr) G.fill(fx, fy, tw, 10, pcol); else { G.fill(fx, fy, tw, 10, 'well'); G.frame(fx, fy, tw, 10, 'wellLine2'); }
      K.elide(fid + '.t', fx + 2, fy + 5, tw - 2, String(label), on || dr ? 'ink' : 'wellText', 'small');
      K.region(fx, fy - 2, Math.max(tw, PIX.grab), 14, { id: fid, focus: id, float: true, cursor: 'hand', cmd: P.cmds[3], tip: (key === 'loop' ? 'Where the path goes round from' : 'Where a held note waits') + '. Drag it onto a place, or off for none',
        up: (mx, my, d) => { if (!d || !d.moved || !P.point) return; let best = -1, bd = 12; pts2.forEach(([px, py], i) => { const dd = Math.hypot(px - mx, py - my); if (dd < bd) { bd = dd; best = i; } }); P.point(/** @type {'loop' | 'rel'} */ (key), best, 'cube:' + id + ':' + d.t0); } });
    });
  }
  /** where a drag puts what it holds: under the pointer, snapped near the lattice; in the overlay (o.fine) with Shift
   * held, a tenth of the way the pointer has gone since Shift went down, from where it was then
   * @param {Space} sp @param {number} mx @param {number} my @param {number[]} from @param {number[]} pr @returns {number[]} */
  function aim(sp, mx, my, from, pr) {
    const raw = sp.solve(mx, my, from, pr), d = /** @type {any} */ (K.drag);
    if (!o.fine || !d) return snap(sp, raw, pr);
    const sh = !!K.mouse.shift;
    if (!d.fine || d.fine.sh !== sh || d.fine.key !== sp.key) d.fine = { sh, key: sp.key, mx, my, raw, base: from.slice() };
    if (!sh) return snap(sp, raw, pr);
    // (a tenth of the pointer's move since Shift went down, solved where the pointer was then: never cut short by the
    // pad's edge the pointer runs past)
    const f = d.fine, q = sp.solve(f.mx + (mx - f.mx) / 10, f.my + (my - f.my) / 10, from, pr), p = f.base.slice();
    for (const a of pr) p[a] = clamp(f.base[a] + q[a] - f.raw[a], 0, 127);
    return p;
  }
  // the wheel over a space moves the axis it does not show (the point, or the selected place) a lattice step
  /** @param {Space} sp @param {number} dd */
  function wheelThird(sp, dd) { const a = [0, 1, 2].find(q => !sp.pair.includes(q)); if (a == null) return; nudge(a, dd > 0 ? 1 : -1, false); }
  /** @param {number} a @param {number} dir @param {boolean} fine */
  function nudge(a, dir, fine) {
    const n = dims[a], step = fine || n <= 1 ? (fine ? 1 : 8) : wrap[a] ? 128 / n : 127 / (n - 1), placeOn = own && sel >= 0 && pe && !lat && (axOf(ed) < 0 || axOf(ed) === a);
    // (in the overlay, a single step is one of the field's own: its value and the next, through its command)
    if (fine && o.fine && !placeOn && PB && PB[a] && !PB[a].disabled) { const b = PB[a], v = clamp(b.get() + dir * (b.step || 1), b.min, b.max); if (v !== b.get()) { if (b.put) b.put(v); else b.set(v); } return; }
    const from = placeOn ? P3(ed, places[sel]) : pointNow || at, p = from.slice();
    p[a] = fine || n <= 1 ? p[a] + dir * step : lattice(Math.round(p[a] / step) + dir, n, wrap[a]); p[a] = wrap[a] ? ((p[a] % 128) + 128) % 128 : clamp(p[a], 0, 127); p[a] = Math.min(127, p[a]);
    if (placeOn && pe) pe.move(sel, p); else setPoint(p);
  }
  /** @param {KeyInfo} e */
  function keys(e) {
    const k = e.key;
    // (places fixed: left and right choose the place before or after; the point, if any, moves up and down)
    if (lat && ed && (k === 'ArrowLeft' || k === 'ArrowRight')) { if (places.length) select(clamp(sel + (k === 'ArrowRight' ? 1 : -1), 0, places.length - 1)); return true; }
    // (Enter: the cube laid over the page large, EXPAND; in the overlay the arrows take single steps)
    if (k === 'Enter' && !o.fx && !e.metaKey && !e.ctrlKey) { C().exec('cube.focus', { id }); return true; }
    if (k === 'ArrowLeft' || k === 'ArrowRight') { nudge(0, k === 'ArrowRight' ? 1 : -1, !!e.altKey || !!o.fine); return true; }
    if (k === 'ArrowUp' || k === 'ArrowDown') { nudge(e.shiftKey ? 2 : 1, k === 'ArrowUp' ? 1 : -1, !!e.altKey || !!o.fine); return true; }
    if ((k === 'Delete' || k === 'Backspace') && canDel && pe && pe.del && sel >= 0 && places.length > 1) { pe.del(sel); select(Math.max(0, sel - 1)); return true; }
    return false;
  }
  // what is under the pointer before a click: what is read there, and (editing) where the next place lands
  /** @param {Space} sp @param {number[]} p */
  function preview(sp, p) {
    const s = sp.proj(p);
    if (ed && sel >= 0 && !lat) { const f = sp.proj(P3(ed, places[sel])); G.dots([f, s], pcol, 1, 2, 1); G.frame(Math.round(s[0]) - 3, Math.round(s[1]) - 3, 7, 7, pcol); }
    const rd = readAt(p); if (!rd || (!rd.wave && !rd.label)) return;
    // (a word read is written whole, its box as wide as it, beside the pointer where it covers no name, handle or the point; none where none is free)
    const pw = rd.wave ? 40 : Math.ceil(G.tw(String(rd.label), 'small')) + 6, ph = rd.wave ? 18 : 12, r = sp.r;
    if (r.w < pw + 4 || r.h < ph + 4) return;
    const hs = ed ? screenOf(sp, ed).map(q => [Math.round(q[0]) - 5, Math.round(q[1]) - 5, 11, 11]) : [], busy = taken.concat(hs);
    const free = (/** @type {number} */ bx, /** @type {number} */ by) => !busy.some(([tx, ty, tw, th]) => tx < bx + pw && tx + tw > bx && ty < by + ph && ty + th > by);
    const spots = [[8, 8], [8, -8 - ph], [-8 - pw, 8], [-8 - pw, -8 - ph], [8, 20], [8, -20 - ph]].map(([dx, dy]) => [clamp(Math.round(s[0] + dx), r.x + 1, r.x + r.w - pw - 1), clamp(Math.round(s[1] + dy), r.y + 1, r.y + r.h - ph - 1)]);
    const spot = rd.wave ? spots[0] : spots.find(([bx, by]) => free(bx, by)); if (!spot) return;
    const [px, py] = spot;
    G.fill(px, py, pw, ph, 'black'); G.frame(px, py, pw, ph, rd.col || pcol);
    if (rd.wave) { const fn = rd.wave; G.waveArt(q => fn((q + t * 0.6) % 1), px + 2, py + 2, pw - 4, ph - 4, rd.col || pcol); }
    else K.elide(id + '.' + sp.key + '.read', px + 2, py + ph / 2, pw - 4, String(rd.label), 'white', 'small');
  }
  // the names of the axes, each where a right-click finds its MODULATE and AUTOMATE, and the wheel steps it
  /** @param {string} aid @param {number} a @param {number} lx @param {number} ly @param {number} lw @param {Rect} inR @param {boolean} [past] a WIRE axis's end: its name out past the corner */
  function axisName(aid, a, lx, ly, lw, inR, past) {
    const s = axes[a]; lw = Math.min(lw, Math.ceil(G.tw(s, 'small')) + 2); if (lw < 8) return false;
    const x0 = Math.round(lx), y0 = Math.round(ly);
    lx = clamp(x0, inR.x + 1, inR.x + inR.w - lw - 1); ly = clamp(y0, inR.y + 6, inR.y + inR.h - 6);
    if (past && Math.abs(ly - y0) > 3) return false; // (out past its corner, or not at all: pushed down or up into the box, it would sit on the cube's edge)
    if (lx < x || lx + lw > x + w) return false; // (inside the cube's own box, or not at all: never across what stands beside it)
    if (taken.some(([tx, ty, tw, th]) => tx < lx + lw && tx + tw > lx && ty < ly + 6 && ty + th > ly - 6) || namedAt.some(([tx, ty, tw, th]) => tx < lx + lw && tx + tw > lx && ty < ly + 5 && ty + th > ly - 5)) return false; // (a handle there, or a name a space from it: the name gives way)
    if (lw < Math.ceil(G.tw(s, 'small')) + 2) return false; // (whole, or not at all)
    G.fill(lx - 1, ly - 5, lw + 1, 10, 'well'); K.label(aid, lx, ly, lw, s, 'wellText', 'small'); taken.push([lx, ly - 5, lw, 10]); namedAt.push([lx - 4, ly - 5, lw + 8, 10]); st.m.names++;
    const b = PB && PB[a]; if (!b || b.disabled || o.touch) return true; // (by touch a name is only a name: a wheel is no finger's)
    if (b.dest) K.destMark(b.dest, lx + lw, ly - 9);
    const gw = Math.max(lw, PIX.grab);
    K.region(lx - Math.floor((gw - lw) / 2), ly - 6, gw, PIX.grab, { id: aid, focus: id, float: true, cursor: 'arrow', kind: 'slider', cmd: b.cmd, args: b.args, dest: b.dest, tip: K.movedBy(b.tip || 'Where the point is along ' + s, b.dest && K.destHook ? K.destHook.routes(b.dest) : []),
      get: b.get, set: b.set, min: b.min, max: b.max, def: b.def, step: b.step, fmt: b.fmt, wheel: dd => nudge(a, dd > 0 ? 1 : -1, false) });
    return true;
  }

  // what is read at each place of the lattice on a flat space's plane (where the point is along the third), each a
  // name (a chord's): written beside its place when there is room, never under a handle
  /** @param {Space} sp */
  function names(sp) {
    const [a, b] = sp.pair, c3 = [0, 1, 2].find(q => q !== a && q !== b), n3 = dims[/** @type {number} */ (c3)], r = sp.r;
    if (r.w / dims[a] < 34 || r.h / dims[b] < 22) return;
    const z = lattice(clamp(Math.round(at[/** @type {number} */ (c3)] / (wrap[/** @type {number} */ (c3)] ? 128 / n3 : 127 / Math.max(1, n3 - 1))) % n3, 0, n3 - 1), n3, wrap[/** @type {number} */ (c3)]);
    const busy = ed ? places.map(q => sp.proj(P3(ed, q))).concat(places.slice(1).map((q, i) => { const A = sp.proj(P3(ed, places[i])), B = sp.proj(P3(ed, q)); return [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]; })) : [];
    for (let j = 0; j < dims[b]; ++j) for (let i = 0; i < dims[a]; ++i) {
      const p = [0, 0, 0]; p[a] = lattice(i, dims[a], wrap[a]); p[b] = lattice(j, dims[b], wrap[b]); p[/** @type {number} */ (c3)] = z;
      const rd = readAt(p); if (!rd || !rd.label) continue;
      const s0 = sp.proj(p), lx = Math.round(s0[0]) + 7, ly = Math.round(s0[1]) - 7, lw = Math.min(Math.round(r.w / dims[a]) - 12, Math.ceil(G.tw(rd.label, 'small')) + 2);
      if (lx + lw > r.x + r.w - 2 || ly - 5 < r.y + 1 || busy.some(([hx, hy]) => hx + 7 > lx && hx - 7 < lx + lw && hy + 7 > ly - 5 && hy - 7 < ly + 5)) continue;
      K.elide(id + '.' + sp.key + '.nm' + i + '.' + j, lx, ly, lw, rd.label, 'wellText', 'small');
    }
  }

  // the wave read at each place of the lattice on a flat space's plane (the third axis where the point is), faint
  // behind the point: what is where, before a finger goes there. Only where there is room for a wave to be seen
  /** @param {Space} sp */
  function waves(sp) {
    if (!o.read) return;
    const [a, b] = sp.pair, r = sp.r, na = dims[a], nb = dims[b], cwid = (r.w - 6) / Math.max(1, wrap[a] ? na : na - 1), chgt = (r.h - 6) / Math.max(1, wrap[b] ? nb : nb - 1);
    if (Math.min(cwid, chgt) < 22 || na * nb > 64) return;
    const ww = Math.min(48, Math.round(cwid * 0.62)), wh = Math.min(30, Math.round(chgt * 0.5));
    G.alpha(0.5);
    for (let j = 0; j < nb; ++j) for (let i = 0; i < na; ++i) {
      const p = at.slice(); p[a] = lattice(i, na, wrap[a]); p[b] = lattice(j, nb, wrap[b]);
      const rd = readAt(p); if (!rd || !rd.wave) continue;
      const s0 = sp.proj(p), wx = clamp(Math.round(s0[0] - ww / 2), r.x + 2, r.x + r.w - ww - 2), wy = clamp(Math.round(s0[1] - wh / 2), r.y + 2, r.y + r.h - wh - 2);
      G.waveArt(rd.wave, wx, wy, ww, wh, rd.col || pcol);
    }
    G.alpha(1);
  }

  // ======================================================================= the glyph: the cube at its smallest
  // (a 16 to 39 px box: a wire cube square on, its back up and right, the paths a line, the point; a click its o.click)
  function glyph() {
    const cid = id, hv = !!o.click && K.isHover(cid), e = Math.max(5, Math.round(Math.min(w, h) * 0.56)), dz = Math.max(2, Math.round(e * 0.45));
    const fx = x + Math.round((w - e - dz) / 2), fy = y + Math.round((h - e - dz) / 2) + dz;
    const P = (/** @type {number[]} */ p) => [Math.round(fx + p[0] / 127 * e + p[2] / 127 * dz), Math.round(fy + e - p[1] / 127 * e - p[2] / 127 * dz)];
    G.fill(x, y, w, h, hv ? 'well2' : 'well'); G.frame(x, y, w, h, hv ? 'white' : 'wellLine2');
    G.frame(fx + dz, fy - dz, e + 1, e + 1, 'wellDim');
    for (const [cx0, cy0] of [[0, 0], [e, 0], [e, e], [0, e]]) G.line(fx + cx0, fy + cy0, fx + cx0 + dz, fy + cy0 - dz, cx0 === 0 && cy0 === e ? 'wellDim' : col);
    G.frame(fx, fy, e + 1, e + 1, col);
    if (w >= 24) paths.forEach(pa => { const pts = (pa.places || []).map(q => P(P3(pa, q))); if (pts.length > 1) { G.alpha(0.7); G.poly(pts, pa.col || pcol, 1); G.alpha(1); } });
    if (LV || PB || ed) { const s = P(at); G.fill(s[0] - 2, s[1] - 2, 5, 5, 'black'); G.fill(s[0] - 1, s[1] - 1, 3, 3, LV ? 'amber' : pcol); G.fill(s[0], s[1], 1, 1, 'white'); st.m.point = 5; }
    if (o.click) K.region(x, y, w, h, { id: cid, cursor: 'finger', cmd: o.click.cmd, args: o.click.args, tip: o.click.tip || (o.title || 'The cube') + (LV ? ' (X ' + Math.round(at[0]) + ' Y ' + Math.round(at[1]) + ' Z ' + Math.round(at[2]) + ')' : ''),
      click: () => C().exec(/** @type {string} */ (/** @type {any} */ (o.click).cmd), /** @type {any} */ (o.click).args || {}) });
  }

  // ======================================================================= WIRE
  function wire() {
    // a turn let go still moving coasts, easing out to a stop within COAST ms, its speed capped (never for a person who
    // asks for less motion): its whole turn is the speed let go at, times a third of COAST
    if (st.coast) { if (still || K.isDrag(id + '.wire')) st.coast = null; else { const c0 = st.coast, e = clamp((K.now() - c0.t0) / COAST, 0, 1), f = 1 - Math.pow(1 - e, 3), whole = COAST / 16 / 3;
      if (f > c0.done) { turn(c0.v[0] * whole * (f - c0.done), c0.v[1] * whole * (f - c0.done)); c0.done = f; } if (e >= 1) st.coast = null; } }
    const v = U().cubeView[vk] || {}, yaw = v.yaw == null ? SQ[0] : v.yaw, pitch = v.pitch == null ? SQ[1] : v.pitch;
    const r = { x: x + 1, y: by + 1, w: w - 2, h: bh - 2 }, S = flatSet ? Math.min(r.w / 1.5, r.h / 1.45) : Math.min(r.w, r.h) / 1.85, cx = r.x + r.w / 2, cy = r.y + r.h / 2 + (flatSet ? S * 0.04 : 0); // (a sheet is flatter than a box: larger)
    const cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp0 = Math.sin(pitch);
    /** a place in the turned space (each -0.5..0.5: across, up, in depth) @param {number} u @param {number} vv @param {number} z */
    const rotV = (u, vv, z) => { const x1 = u * cyw + z * syw, z1 = -u * syw + z * cyw; return [x1, vv * cp - z1 * sp0, vv * sp0 + z1 * cp]; };
    // a set one layer deep lies on the floor: X across, Y in depth (a ribbon when Y is one place too), up left for its frames to stand
    const FL = -0.1, DEP = dims[1] > 1 || (PB && PB[1]) ? 1 : 0.3;
    const rot = (/** @type {number[]} */ p) => flatSet ? rotV(p[0] / 127 - 0.5, FL, (p[1] / 127 - 0.5) * DEP) : rotV(p[0] / 127 - 0.5, p[1] / 127 - 0.5, p[2] / 127 - 0.5);
    const projV = (/** @type {number[]} */ q) => { const f = 1 / (1 + q[2] * 0.35); return [cx + q[0] * S * f, cy - q[1] * S * f]; };
    const proj = (/** @type {number[]} */ p) => projV(rot(p));
    const solve = (/** @type {number} */ mx, /** @type {number} */ my, /** @type {number[]} */ base, /** @type {number[]} */ pair) => {
      const p = base.slice();
      for (let it = 0; it < 6; ++it) { const s0 = proj(p), pa = p.slice(), pb = p.slice(); pa[pair[0]] += 1; pb[pair[1]] += 1;
        const A = proj(pa), B = proj(pb), ax = A[0] - s0[0], ay = A[1] - s0[1], bx2 = B[0] - s0[0], by2 = B[1] - s0[1], det = ax * by2 - ay * bx2; if (Math.abs(det) < 1e-9) break;
        const rx = mx - s0[0], ry = my - s0[1]; p[pair[0]] += (rx * by2 - ry * bx2) / det; p[pair[1]] += (ax * ry - ay * rx) / det; }
      return p.map(q => clamp(q, 0, 127)); };
    /** @type {Space} */
    const sp = { key: 'wire', r, pair: [0, 1], alt: flatSet ? undefined : [0, 2], main: true, proj, solve };
    G.clip(r.x, r.y, r.w, r.h);
    const corner = (/** @type {number} */ i) => [i & 1 ? 127 : 0, i & 2 ? 127 : 0, i & 4 && dims[2] > 1 ? 127 : 0]; // (no third axis: a square, turned)
    // the edges by depth: the near ones (in front of the middle) 2 px in its light colour, the far 1 px, the three
    // meeting at the farthest corner dimmest (the cube reads which way it faces). A flat set: its sheet's four
    const edges = (flatSet ? [[0, 1], [2, 3], [0, 2], [1, 3]] : [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]).map(([a, b]) => ({ a, b, d: rot(corner(a))[2] + rot(corner(b))[2] })).sort((e1, e2) => e2.d - e1.d);
    if (flatSet) { G.alpha(0.5); G.fillPoly([0, 1, 3, 2].map(i => proj(corner(i))), 'well2'); G.alpha(1); } // (the sheet itself, faint)
    const R2 = (/** @type {number[]} */ q) => [Math.round(q[0]), Math.round(q[1])];
    edges.forEach(({ a, b, d }, n) => { const A = R2(proj(corner(a))), B = R2(proj(corner(b))), near = d < 0, wd = near ? PIX.near : PIX.far;
      G.line(A[0], A[1], B[0], B[1], near ? pcol : !flatSet && n < 3 ? 'wellDim' : col, wd); st.m[near ? 'near' : 'far'] = wd; });
    // the corners: a square at each, nearer brighter (no lattice of dots: the ticks say where its places are)
    const nc = flatSet ? 4 : dims[2] > 1 ? 8 : 4;
    for (let i = 0; i < nc; ++i) { const c0 = corner(i), q = R2(proj(c0)), nr = rot(c0)[2] < 0; G.fill(q[0] - 1, q[1] - 1, 3, 3, nr ? pcol : col); st.m.corners++; }
    // a wrapped axis: its edge from the origin dashed 2 px, joined round to the far one
    [0, 1, 2].forEach(a => { if (!wrap[a] || (flatSet && a === 2)) return; const p0 = [0, 0, 0], p1 = [0, 0, 0]; p1[a] = 127; const A = R2(proj(p0)), B = R2(proj(p1)); G.dots([A, B], col, 3, 2, 2); });
    // the lattice ticked along the three edges from the origin corner: a few strong ticks (at most PIX.ticks an edge,
    // its ends the corners), each 2 px across the edge
    const ticks = /** @type {{ a: number, i: number, s: number[], nx: number, ny: number }[]} */ ([]);
    [0, 1, 2].forEach(a => { if (dims[a] <= 1) return; const e0 = proj([0, 0, 0]), p1 = [0, 0, 0]; p1[a] = 127; const e1 = proj(p1), ex = e1[0] - e0[0], ey = e1[1] - e0[1], L = Math.hypot(ex, ey) || 1, nx = -ey / L, ny = ex / L;
      const n = dims[a], every = Math.max(1, Math.ceil((n - 1) / (PIX.ticks - 1)));
      for (let i = 0; i < n; ++i) { if (i % every && i !== n - 1) continue; const p = [0, 0, 0]; p[a] = lattice(i, n, wrap[a]); const s = proj(p), h2 = (PIX.tick - 1) / 2;
        if ((i && i < n - 1) || (wrap[a] && i)) { G.line(Math.round(s[0] - nx * h2), Math.round(s[1] - ny * h2), Math.round(s[0] + nx * h2), Math.round(s[1] + ny * h2), 'wellText', 2); st.m.ticks++; }
        ticks.push({ a, i, s, nx, ny }); } });
    const rd = readAt(at);
    if (flatSet) ridges(rotV, projV, FL, DEP);
    // the wave read at the point, running on its plane (a flat set: standing at the point, over its frame)
    else if (rd && rd.wave) { const fn = rd.wave, N = Math.max(12, Math.min(48, Math.round(S))), amp = 18, mid = clamp(at[1], amp, 127 - amp), pts = [];
      for (let i = 0; i <= N; ++i) { const u = i / N, vv = clamp(fn((u * 2 + t * 0.6) % 1) || 0, -1, 1); pts.push(proj([u * 127, mid + vv * amp, at[2]])); }
      G.alpha(0.35); const L0 = proj([0, mid, at[2]]), L1 = proj([127, mid, at[2]]); G.line(L0[0], L0[1], L1[0], L1[1], col, 1); G.alpha(1); G.poly(pts, col, PIX.read); st.m.read = PIX.read; }
    scene(sp, { drop: !flatSet });
    if (st.pend) { const s = proj(st.pend.p); G.frame(Math.round(s[0]) - 3, Math.round(s[1]) - 3, 7, 7, pcol); } // (a click's place, about to be added)
    G.unclip();
    hands(sp, { turn: true });
    if (r.w < 100 || r.h < 70) return;
    // each axis named at its end, out past the corner; then the ticks' numbers where they fit (never over a handle or a name)
    [0, 1, 2].forEach(a => { if (dims[a] <= 1 && a) return; const p = [0, 0, 0]; p[a] = 127; const s = proj(p), c0 = proj([0, 0, 0]), dx = s[0] - c0[0], dy = s[1] - c0[1], l = Math.hypot(dx, dy) || 1;
      if (l < 12) return; // (seen end on: the axis points at you, its name would sit on the corner)
      const nm = axes[a], lw = Math.ceil(G.tw(nm, 'small')) + 2, lx = s[0] + dx / l * 10 - (dx < 0 ? lw : 0), ly = s[1] + dy / l * 9;
      axisName(id + '.wire.ax' + a, a, lx, ly, lw, r, true); });
    if (r.w >= 160 && r.h >= 120) { const spaced = (/** @type {number} */ a) => { const tt = ticks.filter(q => q.a === a); return tt.length < 2 || Math.hypot(tt[1].s[0] - tt[0].s[0], tt[1].s[1] - tt[0].s[1]) >= 14; };
      for (const q of ticks) { if (!spaced(q.a) || (q.i && q.i < dims[q.a] - 1 && dims[q.a] > 8)) continue; const str0 = String(q.i + 1), tw = Math.ceil(G.tw(str0, 'small')) + 2, side = q.ny > 0 ? 1 : -1;
        const tx = Math.round(q.s[0] - q.nx * 8 * side - tw / 2), ty = Math.round(q.s[1] - q.ny * 8 * side);
        if (tx < r.x + 1 || tx + tw > r.x + r.w - 1 || ty - 5 < r.y + 1 || ty + 5 > r.y + r.h - 1 || taken.some(([hx, hy, hw, hh]) => hx < tx + tw + 3 && hx + hw + 3 > tx && hy < ty + 5 && hy + hh > ty - 5)) continue; // (3 px clear: a number never reads as part of a name)
        taken.push([tx, ty - 5, tw, 10]); G.fill(tx - 1, ty - 5, tw + 1, 10, 'well'); K.label(id + '.wire.t' + q.a + '.' + q.i, tx, ty, tw, str0, 'wellText', 'small'); } }
  }

  /** a flat set's frames standing on its sheet, a ridge each (back to front, each hiding what is behind it), the one at
   * the point running in the cube's colour: like the CUBE page's waterfall, so a set one layer deep reads at once
   * @param {(u: number, v: number, z: number) => number[]} rotV @param {(q: number[]) => number[]} projV @param {number} FL @param {number} DEP */
  function ridges(rotV, projV, FL, DEP) {
    if (!o.read) return;
    const nx = dims[0], ny = dims[1], stepX = Math.max(1, Math.ceil(nx / 32)), stepY = Math.max(1, Math.ceil(ny / 12)), cell = nx <= 1 ? 127 : wrap[0] ? 128 / nx : 127 / (nx - 1);
    const half = Math.min(63.5, cell * stepX * 0.46), AMP = 0.14, N = 18;
    const ix = Math.round(at[0] / cell), jy = ny <= 1 ? 0 : Math.round(at[1] / (wrap[1] ? 128 / ny : 127 / (ny - 1)));
    /** @type {{ i: number, j: number, d: number, x0: number, y0: number }[]} */
    const items = [];
    for (let j = 0; j < ny; j += stepY) for (let i = 0; i < nx; i += stepX) { const x0 = lattice(i, nx, wrap[0]), y0 = lattice(j, ny, wrap[1]); items.push({ i, j, x0, y0, d: rotV(x0 / 127 - 0.5, FL, (y0 / 127 - 0.5) * DEP)[2] }); }
    items.sort((a, b) => b.d - a.d);
    for (const it of items) {
      const rd = readAt([it.x0, it.y0, at[2]]); if (!rd || !rd.wave) continue;
      const here = Math.abs(it.i - ix) < stepX && Math.abs(it.j - jy) < stepY, fn = rd.wave, z = (it.y0 / 127 - 0.5) * DEP, lo = Math.max(0, it.x0 - half), hi = Math.min(127, it.x0 + half), pts = [];
      for (let q = 0; q <= N; ++q) { const f = q / N, v = clamp(fn(here ? (f + t * 0.6) % 1 : f) || 0, -1, 1); pts.push(projV(rotV((lo + (hi - lo) * f) / 127 - 0.5, FL + AMP + v * AMP * 0.9, z))); }
      // (a frame on the sheet's front or back edge stands just off it, with no foot line of its own: the edge stays whole)
      const onEdge = !wrap[1] && (it.j === 0 || it.j >= ny - 1), FL2 = FL + (onEdge ? 0.015 : 0), foot = [projV(rotV(hi / 127 - 0.5, FL2, z)), projV(rotV(lo / 127 - 0.5, FL2, z))];
      G.fillPoly(pts.concat(foot), 'well'); G.alpha(here ? 1 : 0.7); G.poly(pts, here ? col : pcol, here ? 2 : 1); G.alpha(1);
      if (!onEdge) G.line(foot[0][0], foot[0][1], foot[1][0], foot[1][1], 'wellLine2', 1); st.ridges = (st.ridges || 0) + 1;
    }
  }

  // ======================================================================= SLICES
  function slices() {
    // the pads (and what is read at the point, beside them) laid out as large as they go: in a row, two by two, or one
    // over another. In full, each pad's names outside it: the one up in a band over it, the one across in a band under
    const r = { x: x + 2, y: by + 2, w: w - 4, h: bh - 4 }, gap = 4, NB = step === 'full' ? PIX.label : 0;
    const flatOnly = flatSet && !(PB && PB[2]); // (a set one layer deep, its depth not set by hand: X-Z and Z-Y would be empty lines)
    if (flatOnly && dims[1] <= 1 && dims[0] > 1 && !(PB && PB[1])) { row(r, NB); return; } // (a row: its frames across, the point along them)
    /** @type {[string, number, number][]} */
    const spec = flatOnly ? [['xy', 0, 1]] : step === 'two' ? [['xy', 0, 1], ['zy', 2, 1]] : r.w / r.h >= 1.6 ? [['xy', 0, 1], ['xz', 0, 2], ['zy', 2, 1]] : [['xy', 0, 1], ['zy', 2, 1], ['xz', 0, 2]];
    // (laid over the screen by touch, what is read is large in the column beside: the pads take its room)
    const readToo = !!o.read && !(o.read(0, 0, 0) || {}).picture && (flatOnly || step === 'full') && !(o.fx && o.touch), n = spec.length + (readToo ? 1 : 0); // (a picture read is drawn large laid over the page, not in a pad's cell)
    // (each layout's side: a row, two by two, a column)
    const ways = [[n, 1], [2, Math.ceil(n / 2)], [1, n]].filter(([c, q]) => c * q >= n && (c > 1 || n <= 2)).map(([c, q]) => ({ c, q, side: Math.floor(Math.min((r.w - (c - 1) * gap) / c, (r.h - q * 2 * NB - (q - 1) * gap) / q)) }));
    const best = ways.reduce((a0, b0) => b0.side > a0.side ? b0 : a0), side = best.side, cellH = side + 2 * NB;
    const ox = r.x + Math.floor((r.w - (best.c * side + (best.c - 1) * gap)) / 2), oy = r.y + Math.floor((r.h - (best.q * cellH + (best.q - 1) * gap)) / 2);
    const cell = (/** @type {number} */ i) => ({ x: ox + (i % best.c) * (side + gap), y: oy + Math.floor(i / best.c) * (cellH + gap) + NB, w: side, h: side });
    // X-Y, Z-Y beside it (their Y lines up), X-Z under the first (their X lines up); in a row: X-Y, X-Z, Z-Y
    const cands = /** @type {AxisNameAt[]} */ ([]); spec.forEach(([key, a, b], i) => slicePad(key, a, b, cell(i), side, i === 0, NB, cands));
    // (the pads' names: each axis named once first, wherever it fits, then again where there is room: a long name over
    // one pad, running on over the next, never leaves an axis unnamed)
    const named = new Set(), done = new Set(); // (passes: each axis once where its names go; at another corner of its pads; then again where there is room)
    for (const pass of [0, 1, 2]) cands.forEach((q, i) => { if (done.has(i) || !!q[6] !== (pass === 1) || (pass < 2 && named.has(q[1]))) return; if (axisName(q[0], q[1], q[2], q[3], q[4], q[5])) { done.add(i); named.add(q[1]); } });
    if (readToo) readCell(cell(spec.length), side);
  }
  /** SLICES of a row (dims [n, 1, 1], Y not set by hand: an LFO's shapes): its frames across, each its picture over the
   * line the point rides, the ones it is between white; what is read there beside them, large. A click goes to the
   * nearest frame (the snap), a drag blends between them @param {Rect} r @param {number} NB */
  function row(r, NB) {
    // (wide: what is read a band over the row, as wide as it; tall: the same band, the row under it no taller than its
    // pictures want; else a square beside it)
    const gap = 4, H = r.h - 2 * NB, wide = !!o.read && r.w >= r.h * 1.3, tall = !!o.read && !wide && r.h >= r.w, rowH = Math.max(40, Math.round(r.w * 0.55));
    const rh = wide ? Math.floor(H * 0.42) : tall ? Math.max(0, H - rowH - gap) : 0, side = !o.read || wide || tall ? 0 : Math.max(0, Math.min(H, Math.floor(r.w * 0.4)));
    const pr = { x: r.x, y: r.y + NB + (rh ? rh + gap : 0), w: r.w - (side ? side + gap : 0), h: H - (rh ? rh + gap : 0) };
    // (each frame a slot of the row's width, its picture in it and the line from the first slot's middle to the last's:
    // so the pictures never cross, and each stands over its place on the line)
    const n = dims[0], vpad = pr.w >= 150 && pr.h >= 110 ? 8 : 6, slot = (pr.w - 4) / Math.max(1, n), pad = Math.round(2 + slot / 2), ly = pr.y + pr.h - vpad - 4, sx = (/** @type {number} */ v) => pr.x + pad + v / 127 * (pr.w - 2 * pad - 1);
    /** @type {Space} */
    const sp = { key: 'xy', r: pr, pair: [0, 1], main: true, row: true, proj: p => [sx(p[0]), ly], solve: (mx, my, base) => { const p = base.slice(); p[0] = clamp((mx - pr.x - pad) / (pr.w - 2 * pad - 1) * 127, 0, 127); return p; } };
    G.fill(pr.x, pr.y, pr.w, pr.h, 'well'); G.frame(pr.x, pr.y, pr.w, pr.h, K.isHover(id + '.xy') ? 'white' : 'wellLine2');
    const f = at[0] / 127 * (n - 1), i0 = Math.floor(f), cw = slot, ph = ly - pr.y - 10;
    // (a picture a slot, 4 px apart; the two the point is between on a lighter slot, drawn 2 px white: it stands out)
    if (cw >= 8 && ph >= 12) for (let i = 0; i < n; ++i) { const p = [lattice(i, n, false), 0, 0], rd = readAt(p); if (!rd || !rd.wave) continue;
      const lit = PB || LV ? i === i0 || (i === i0 + 1 && f > i0) : false, x0 = Math.round(pr.x + 2 + i * slot), ww = Math.round(pr.x + 2 + (i + 1) * slot) - x0 - 4, wide2 = lit && ww >= 12;
      if (lit) G.fill(x0 + 1, pr.y + 2, ww + 2, ph + 4, 'well2');
      G.waveArt(rd.wave, x0 + 2 + (wide2 ? 1 : 0), pr.y + 4 + (wide2 ? 1 : 0), ww - (wide2 ? 2 : 0), ph - (wide2 ? 2 : 0), lit ? 'white' : 'wellText', wide2 ? PIX.read : 1); }
    G.fill(pr.x + pad, ly, pr.w - 2 * pad, 1, 'wellText'); // (the line the point rides)
    if (step !== 'face') grid(sp);
    G.clip(pr.x, pr.y, pr.w, pr.h); scene(sp); G.unclip();
    hands(sp);
    // (each frame's picture a handle over the pad's: a press goes to that frame, exactly; a drag from it blends)
    const mid = (/** @type {number} */ i) => Math.round((sx(lattice(i, n, false)) + sx(lattice(i + 1, n, false))) / 2); // (between two frames: where one's handle ends and the next's begins)
    // (by touch, narrower than a finger: none, the page's place buttons go there instead)
    if (PB && PB[0] && !ed && cw >= Math.max(8, o.touch || 0) && ph >= 12) for (let i = 0; i < n; ++i) { const p = [lattice(i, n, false), at[1], at[2]], fx = i ? mid(i - 1) : pr.x + 1, ww = (i < n - 1 ? mid(i) : pr.x + pr.w - 1) - fx, b0 = PB[0];
      const nm = ((o.marks || []).find(m => Math.abs(m.at[0] - p[0]) < 1) || { name: '' }).name;
      K.region(fx, pr.y + 2, ww, ph + 4, { id: id + '.xy.f' + i, focus: id, lay: o.lay, cursor: armed() ? 'pencil' : 'finger', kind: 'slider', cmd: b0.cmd, args: b0.args, dest: b0.dest,
        tip: short('Click to go to ' + (nm || 'this frame') + ', drag to blend into its neighbours', 'Go to ' + (nm || 'this frame')),
        down: (mx, my, e) => { if (e && e.button === 2) return; st.coast = null; pressPoint(e); setPoint(p, merge()); },
        move: (mx, my) => { const d = K.drag; if (!d || !d.moved) return; setPoint(aim(sp, mx, my, pointNow || at, sp.pair), merge()); },
        up: (mx, my, d) => { if (d) letGo('cube:' + id + ':' + d.t0); } }); }
    if (rh) readCell({ x: r.x, y: r.y + NB, w: r.w, h: rh }, rh);
    // (a path on this row: its name in the read band's corner, in its colour, written whole or not at all: the row has a path)
    if (rh >= 14 && paths.length) { const pa = paths[0], nm = String(pa.name || 'PATH'), nw = Math.ceil(G.tw(nm, 'small')) + 4;
      if (nw + 20 <= r.w) { G.fill(r.x + 2, r.y + NB + 2, nw + 6, 9, 'black'); G.fill(r.x + 4, r.y + NB + 5, 3, 3, pa.col || pcol); K.label(id + '.pathName', r.x + 9, r.y + NB + 6.5, nw, nm, 'white', 'small'); } }
    else if (side) readCell({ x: pr.x + pr.w + gap, y: pr.y + Math.floor((pr.h - side) / 2), w: side, h: side }, side);
    if (NB) { const aw = Math.ceil(G.tw(axes[0], 'small')) + 2; axisName(id + '.xy.a', 0, pr.x + pr.w - aw, pr.y + pr.h + 6, aw, { x: pr.x, y: pr.y - NB, w: pr.w, h: pr.h + 2 * NB }); }
  }
  /** a pad of SLICES: two axes, the third where the point is; its names outside it, in bands NB high (none: unnamed)
   * @param {string} key @param {number} a @param {number} b @param {Rect} c @param {number} side @param {boolean} main @param {number} NB @param {AxisNameAt[]} [cands] (its names put there to draw after every pad, else drawn now) */
  function slicePad(key, a, b, c, side, main, NB, cands) {
    const sp = flat(key, c, a, b, main);
    G.fill(c.x, c.y, c.w, c.h, 'well'); G.frame(c.x, c.y, c.w, c.h, K.isHover(id + '.' + key) ? 'white' : 'wellLine2');
    if (step !== 'face') grid(sp); // (the face has no lattice)
    G.clip(c.x, c.y, c.w, c.h); if (step === 'full') waves(sp); scene(sp); G.unclip();
    hands(sp);
    if (!NB) return;
    const band = { x: c.x, y: c.y - NB, w: c.w, h: c.h + 2 * NB }, aw = Math.ceil(G.tw(axes[a], 'small')) + 2, bw = Math.ceil(G.tw(axes[b], 'small')) + 2;
    const ns = /** @type {AxisNameAt[]} */ ([[id + '.' + key + '.a', a, c.x + c.w - aw, c.y + c.h + 6, aw, band], // (across: under the pad, at its right)
      [id + '.' + key + '.b', b, c.x, c.y - 6, bw, { x: c.x, y: band.y, w: Math.max(c.w, x + w - c.x - 1), h: band.h }]]); // (up: over the pad, at its left; a long name runs on over the band beside it, inside the cube)
    if (cands) cands.push(...ns, [ns[0][0], a, c.x, c.y + c.h + 6, aw, band, true], [ns[1][0], b, c.x + c.w - bw, c.y - 6, bw, band, true]); else ns.forEach(q => axisName(q[0], q[1], q[2], q[3], q[4], q[5]));
  }
  /** the face (LADDER: 40 to 70 px): the point on one face, X across and Y up, the whole picture; no lattice, no names */
  function face() {
    slicePad('xy', 0, 1, { x: x + 2, y: by + 2, w: w - 4, h: bh - 4 }, Math.min(w, bh) - 4, true, 0);
  }
  /** SLICES' fourth: what is read under the pointer, else at the point, 2 px in the cube's colour @param {Rect} c @param {number} side */
  function readCell(c, side) {
    const rd = readAt(st.seen || at); G.fill(c.x, c.y, c.w, c.h, 'well'); G.frame(c.x, c.y, c.w, c.h, 'wellLine2');
    if (rd && rd.wave) { const fn = rd.wave; G.waveArt(q => fn((q + t * 0.6) % 1), c.x + 3, c.y + 3, c.w - 6, c.h - 6, rd.col || col, PIX.read); st.m.read = PIX.read; }
    else if (rd && rd.label && G.tw(String(rd.label), 'small') <= c.w - 6) K.label(id + '.read', c.x + 3, c.y + c.h / 2, c.w - 6, String(rd.label), 'white', 'small', 'center');
    void side;
  }

  // ======================================================================= FRAMES
  function frames() {
    const r = { x: x + 2, y: by + 2, w: w - 4, h: bh - 4 }, [nx, ny, nz] = dims;
    const ex = wrap[0] ? 1 : 0, ey = wrap[1] ? 1 : 0, gap = 3;
    // every depth side by side; too many to see: the depth the point is at
    const fullW = (r.w - (nz - 1) * gap) / (nz * (nx + ex)), one = fullW < 9 && nz > 1, zs = one ? [clamp(Math.round(at[2] / (wrap[2] ? 128 / nz : 127 / Math.max(1, nz - 1))) % nz, 0, nz - 1)] : Array.from({ length: nz }, (_, k) => k);
    const bw = zs.length, named = !!o.depthNames && bw > 1 && r.h >= 80, cw = Math.max(2, (r.w - (bw - 1) * gap) / (bw * (nx + ex))), ch = Math.max(2, (r.h - (named ? 11 : 0)) / (ny + ey) - (one ? 3 : 0));
    const frac = (/** @type {number} */ a) => { const n = dims[a]; if (n <= 1) return [0, 0, 0]; const f = wrap[a] ? at[a] / 128 * n : at[a] / 127 * (n - 1), i0 = Math.floor(f), w1 = f - i0; return [wrap[a] ? ((i0 % n) + n) % n : clamp(i0, 0, n - 1), wrap[a] ? (i0 + 1) % n : clamp(i0 + 1, 0, n - 1), w1]; };
    const fx = frac(0), fy = frac(1), fz = frac(2), weight = (/** @type {number} */ i, /** @type {number} */ j, /** @type {number} */ k) => {
      const one1 = (/** @type {number[]} */ f, /** @type {number} */ q) => (q === f[0] ? 1 - f[2] : 0) + (q === f[1] && f[1] !== f[0] ? f[2] : 0) + (q === f[0] && f[1] === f[0] ? f[2] : 0);
      return PB || LV ? one1(fx, i) * one1(fy, j) * one1(fz, k) : 0; }; // (nothing to light without a point: a path's places are its own)
    const onPath = new Set(); for (const pa of paths) for (const q of pa.places || []) onPath.add([0, 1, 2].map(a => { const n = dims[a], v = [q.x, q.y, q.z][a]; if (n <= 1) return 0; const f = wrap[a] ? v / 128 * n : v / 127 * (n - 1); return wrap[a] ? ((Math.round(f) % n) + n) % n : clamp(Math.round(f), 0, n - 1); }).join(','));
    const nameRects = /** @type {number[][]} */ ([]); // (where the cells' names are written: a move's guide is broken there)
    const tags = /** @type {[Rect, string, number][]} */ ([]), drawTags = () => tags.forEach(([c, cid, wt]) => { const s = Math.round(wt * 100) + '%', sw = Math.ceil(G.tw(s, 'small')) + 4; G.fill(c.x + c.w - sw, c.y + c.h - 12, sw, 9, 'amber'); K.label(cid + '.wt', c.x + c.w - sw + 2, c.y + c.h - 8, sw, s, 'ink', 'small'); });
    const cellAt = (/** @type {number} */ bi, /** @type {number} */ i, /** @type {number} */ j) => ({ x: Math.round(r.x + bi * ((nx + ex) * cw + gap) + i * cw), y: Math.round(r.y + (ny + ey - 1 - j) * ch), w: Math.max(1, Math.round(cw) - 1), h: Math.max(1, Math.round(ch) - 1) });
    /** the frame under the pointer, as a place (REC's drag across the frames) @param {number} mx @param {number} my @returns {number[] | null} */
    const cellUnder = (mx, my) => { for (let bi = 0; bi < zs.length; ++bi) for (let j = 0; j < ny; ++j) for (let i = 0; i < nx; ++i) { const c = cellAt(bi, i, j);
      if (mx >= c.x && mx < c.x + c.w + 1 && my >= c.y && my < c.y + c.h + 1) return [lattice(i, nx, wrap[0]), lattice(j, ny, wrap[1]), lattice(zs[bi], nz, wrap[2])]; } return null; };
    zs.forEach((k, bi) => {
      for (let j = 0; j < ny + ey; ++j) for (let i = 0; i < nx + ex; ++i) {
        const ghost = i >= nx || j >= ny, li = i % nx, lj = j % ny, c = cellAt(bi, i, j), p = [lattice(li, nx, wrap[0]), lattice(lj, ny, wrap[1]), lattice(k, nz, wrap[2])];
        const wt = ghost ? 0 : weight(li, lj, k), cid = id + '.c' + (li + nx * (lj + ny * k)) + (ghost ? 'w' + i + '.' + j : '');
        G.alpha(ghost ? 0.35 : 1); G.fill(c.x, c.y, c.w, c.h, 'well2');
        const rd = c.w >= 8 && c.h >= 6 ? readAt(p) : null;
        if (rd && rd.wave) G.waveArt(rd.wave, c.x + 1, c.y + 1, c.w - 2, c.h - 2, wt > 0.01 ? 'white' : rd.col || 'wellText', c.w >= 30 && c.h >= 20 ? PIX.read : 1);
        else if (rd && rd.label && c.w >= 20) { K.elide(cid + '.n', c.x + 2, c.y + c.h / 2, c.w - 4, rd.label, onPath.has(li + ',' + lj + ',' + k) ? 'white' : 'wellText', 'small', 'center');
          const tw0 = Math.min(c.w - 4, Math.ceil(G.tw(String(rd.label), 'small'))); nameRects.push([c.x + c.w / 2 - tw0 / 2 - 3, c.y + c.h / 2 - 7, tw0 + 6, 14]); }
        const mk = (o.marks || []).find(m => Math.abs(m.at[0] - p[0]) < 1 && Math.abs(m.at[1] - p[1]) < 1 && Math.abs(m.at[2] - p[2]) < 1);
        if (mk && !mk.drop && c.w >= 30 && c.h >= 22) K.elide(cid + '.mk', c.x + 2, c.y + c.h - 5, c.w - 4, mk.name, 'wellDim', 'small');
        G.alpha(1);
        // (a corner the point mixes: framed amber, solid (no alpha), 2 px for the one it is mostly; how much, the bar under it)
        if (wt > 0.01) { G.frame(c.x - 1, c.y - 1, c.w + 2, c.h + 2, 'amber'); if (wt >= 0.5) G.frame(c.x - 2, c.y - 2, c.w + 4, c.h + 4, 'amber'); G.fill(c.x, c.y + c.h - 2, Math.max(1, Math.round(c.w * wt)), 2, 'amber');
          if (c.w >= 34 && c.h >= 26) tags.push([c, cid, wt]); } // (how much of the sound it is: a tag, drawn over the paths)
        if (ghost) continue; // (the wrapped axis: its first place again, after the last)
        const where = XYZ.map((n, a) => dims[a] > 1 ? axes[a] + ' ' + (a ? a === 1 ? lj : k : li) : '').filter(Boolean).join(' '), ctip = short((rd && rd.label ? rd.label + ' at ' : 'At ') + where, rd && rd.label ? String(rd.label) : 'A corner of the cube');
        if (!ed && !PB) { K.region(c.x, c.y, c.w, c.h, { id: cid, tip: ctip }); continue; } // (nothing moves by hand here: a picture)
        K.region(c.x, c.y, c.w, c.h, { id: cid, focus: id, lay: o.lay, cursor: 'finger', cmd: canAdd && pe ? pe.cmds[0] : PB && PB[0] ? PB[0].cmd : 'cube.view', cmds: canAdd && pe ? [pe.cmds[0]] : (PB || []).filter(Boolean).map(b => b.cmd),
          tip: short((canAdd ? 'Click to add a place here' : 'Click to go there') + ', ' + (rd && rd.label ? rd.label + ' at ' : '') + where, (canAdd ? 'Click to add ' : 'Click to go to ') + (rd && rd.label ? rd.label : 'this corner')),
          // (REC armed: the frames are where the point is dragged, frame to frame, the gesture recorded, even where a click adds a place)
          move: (mx, my) => { if (!st.rec) return; const q = cellUnder(mx, my); if (q) setPoint(q, merge()); }, up: (mx, my, d) => { if (st.rec && d) letGo('cube:' + id + ':' + d.t0); },
          down: (mx, my, e) => { if (e && e.button === 2) return; if (PB && armed()) { pressPoint(e); setPoint(p, merge()); return; } if (own && !canAdd) return; if (canAdd && pe && pe.add) { const mk2 = lat ? (o.marks || []).find(m => idxOf(m.at).join() === [li, lj, k].join()) : null; if (lat && !mk2) return; pe.add(sel + 1, mk2 ? mk2.at.slice() : p, merge()); select(sel + 1); } else { pressPoint(); setPoint(p, merge()); } } });
      }
      // the seam where a wrapped axis comes round: a line in the cube's colour
      if (ex) { const a0 = cellAt(bi, nx, ny - 1), a1 = cellAt(bi, nx, 0); G.fill(a0.x - 1, a0.y, 1, a1.y + a1.h - a0.y, col); }
      if (ey) { const b0 = cellAt(bi, 0, ny), b1 = cellAt(bi, nx - 1, ny); G.fill(b0.x, b0.y + b0.h, b1.x + b1.w - b0.x, 1, col); }
      if (named) { const c0 = cellAt(bi, 0, 0), wB = Math.round((nx + ex) * cw) - 2; K.elide(id + '.dn' + k, c0.x + 2, c0.y + c0.h + 7, wB, String((/** @type {string[]} */ (o.depthNames))[k] || axes[2] + ' ' + (k + 1)), 'wellText', 'small'); }
      if (one && bw === 1 && r.h >= 30) K.elide(id + '.depth', r.x + 2, r.y + r.h - 4, r.w - 4, axes[2] + ' ' + (k + 1) + ' OF ' + nz, 'wellDim', 'small');
    });
    if (cw < 14 || ch < 14) { drawTags(); return; } // (too small to put a path on: the cells alone)
    // the cell a place is in (the nearest corner), and a cell's place under the pointer
    const idxOf = (/** @type {number[]} */ p) => [0, 1, 2].map(a => { const n = dims[a]; if (n <= 1) return 0; const f = wrap[a] ? p[a] / 128 * n : p[a] / 127 * (n - 1); return wrap[a] ? ((Math.round(f) % n) + n) % n : clamp(Math.round(f), 0, n - 1); });
    const placeOf = (/** @type {number} */ i, /** @type {number} */ j, /** @type {number} */ k) => [lattice(i, nx, wrap[0]), lattice(j, ny, wrap[1]), lattice(k, nz, wrap[2])];
    const under = (/** @type {number} */ mx, /** @type {number} */ my) => { for (let bi = 0; bi < zs.length; ++bi) for (let j = 0; j < ny; ++j) for (let i = 0; i < nx; ++i) { const c = cellAt(bi, i, j); if (mx >= c.x && mx < c.x + c.w + 1 && my >= c.y && my < c.y + c.h + 1) return placeOf(i, j, zs[bi]); } return null; };
    const low = ch >= 30; // (a place's handle low in its cell, clear of what the cell says)
    /** where a path's places are drawn: the middle of the cell (low in it), several in one cell side by side @param {CubePlace[]} pl */
    const spots = pl => { const seen = /** @type {Record<string, number>} */ ({}), all = /** @type {Record<string, number>} */ ({}), keys = pl.map(q => { const ix = idxOf([q.x, q.y, q.z]); return ix.join(','); });
      keys.forEach(kk => { all[kk] = (all[kk] || 0) + 1; });
      return pl.map((q, n) => { const ix = idxOf([q.x, q.y, q.z]), bi = zs.indexOf(ix[2]); if (bi < 0) return null; const c = cellAt(bi, ix[0], ix[1]), kk = keys[n], m = seen[kk] = (seen[kk] == null ? 0 : seen[kk] + 1);
        return [clamp(Math.round(c.x + c.w / 2 + (m - (all[kk] - 1) / 2) * 16), r.x + 5, r.x + r.w - 6), Math.round(low ? c.y + c.h - 9 : c.y + c.h / 2)]; }); }; // (inside the view, however many share a cell)
    paths.forEach((pa, n) => { const mine = n === o.edit && !!ed, pl = pa.places || [], pts = spots(pl), c = pa.col || pcol;
      G.alpha(mine ? 1 : 0.5);
      for (let i = 1; i < pts.length; ++i) { const a = pts[i - 1], b = pts[i]; if (a && b) G.line(a[0], a[1], b[0], b[1], c, mine ? PIX.pathSel : PIX.path); }
      if (pa.loop != null && pa.loop >= 0 && pa.loop < pl.length - 1) { const a = pts[pts.length - 1], b = pts[pa.loop]; if (a && b) G.dots([a, b], c, 1, 2, 1); }
      pts.forEach((q, i) => { if (!q) return; G.fill(q[0] - 4, q[1] - 4, 9, 9, 'black'); G.fill(q[0] - 3, q[1] - 3, 7, 7, mine && i === sel ? 'amber' : i === 0 ? 'white' : c);
        if (mine && cw >= 40) K.label(id + '.fn' + i, q[0] + 9, q[1], 9, String(i + 1), 'wellText', 'small'); }); // (beside its grab)
      if (pa.live) { const lv = spots([{ x: pa.live[0], y: pa.live[1], z: pa.live[2] }])[0]; if (lv) G.ring(lv[0], lv[1], 6, 'amber', 1); }
      G.alpha(1);
      if (!mine || !pe) return;
      const P = pe;
      // (each place twice, as in the other views: its reach, 4 px past it, under them all; then its own square, PIX.grab,
      // over them: where places crowd, a press on one is that one's)
      const hand = (/** @type {number[]} */ q, /** @type {number} */ i, /** @type {number} */ g) => { const pid = id + '.fp' + i, o2 = (g - 1) / 2;
        K.region(q[0] - o2, q[1] - o2, g, g, { id: pid, focus: id, float: true, cursor: 'hand', cmd: P.cmds[1], cmds: P.cmds,
          tip: 'Place ' + (i + 1) + (o.read && (o.read(pl[i].x, pl[i].y, pl[i].z) || {}).label ? ', ' + (/** @type {CubeRead} */ (o.read(pl[i].x, pl[i].y, pl[i].z))).label : '') + (canDel ? '. Drag it, or double-click to take it off' : '. Drag it'),
          down: () => select(i), move: (mx, my) => { const d = K.drag; if (!d || !d.moved) return; const p = under(mx, my), now = pl[i]; if (p && idxOf(p).join() !== idxOf([now.x, now.y, now.z]).join()) P.move(i, p, merge()); },
          dbl: () => { if (canDel && P.del && pl.length > 1) { P.del(i); select(Math.max(0, i - 1)); } } }); };
      pts.forEach((q, i) => { if (q) hand(q, i, grabOf(9)); });
      pts.forEach((q, i) => { if (q) hand(q, i, PIX.grab); });
      // the moves from the selected place: an arrow to each place a move goes, a button where it lands
      const from = sel >= 0 ? pts[sel] : null;
      if (from && o.moves) o.moves.forEach((mv, q) => { const to = spots([{ x: mv.to[0], y: mv.to[1], z: mv.to[2] }])[0]; if (!to) return;
        const ix = idxOf(mv.to), bi = zs.indexOf(ix[2]), c = cellAt(bi, ix[0], ix[1]), bw2 = Math.ceil(G.tw(mv.label, 'small')) + 6, bx = c.x + 1, by2 = c.y + 1;
        if (c.w < bw2 + 40 || c.h < 30) return; // (top left: a mark's tag is top right)
        { const tx2 = bx + bw2 / 2, ty2 = by2 + 11, L = Math.hypot(tx2 - from[0], ty2 - from[1]), n = Math.floor(L / 4); // (dotted, 2 px, broken where a cell's name is written: never through one)
          for (let i = 0; i <= n; ++i) { const qx = Math.round(from[0] + (tx2 - from[0]) * i / Math.max(1, n)), qy = Math.round(from[1] + (ty2 - from[1]) * i / Math.max(1, n));
            if (!nameRects.some(([rx, ry, rw, rh]) => qx >= rx && qx < rx + rw && qy >= ry && qy < ry + rh)) G.fill(qx, qy, 2, 2, 'amber'); } }
        const bid = id + '.mv' + q, hv = K.isHover(bid); G.fill(bx, by2, bw2, PIX.grab, hv ? 'white' : 'amber'); K.label(bid + '.t', bx + 3, by2 + 7, bw2 - 4, mv.label, 'ink', 'small');
        K.region(bx, by2, bw2, PIX.grab, { id: bid, float: true, cursor: 'finger', kind: 'button', cmd: mv.cmd, args: mv.args, tip: mv.tip || C().tipOf(mv.cmd, mv.args || {}) || mv.label, click: () => C().exec(mv.cmd, mv.args || {}) }); });
    });
    drawTags();
    // a mark that moves (the key's home): a tag in its cell, dragged to another
    (o.marks || []).forEach((m, q) => { const dr = m.drop; if (!dr || lat) return; /* (places fixed: no mark moves) */ const ix = idxOf(m.at), bi = zs.indexOf(ix[2]); if (bi < 0) return;
      const c = cellAt(bi, ix[0], ix[1]), mid2 = id + '.mk' + q, tw = Math.ceil(G.tw(m.name, 'small')) + 6, dragging = K.isDrag(mid2) && K.drag && K.drag.moved;
      if (c.w < tw + 4 || c.h < 30) return;
      const tx = dragging ? K.mouse.x - tw / 2 : c.x + c.w - tw - 1, ty = dragging ? K.mouse.y - 5 : c.y + 1;
      G.fill(c.x - 1, c.y - 1, c.w + 2, 1, 'amber'); G.fill(c.x - 1, c.y + c.h, c.w + 2, 1, 'amber');
      G.fill(Math.round(tx), Math.round(ty), tw, PIX.grab, 'amber'); K.label(mid2 + '.t', Math.round(tx) + 3, Math.round(ty) + 7, tw - 4, m.name, 'ink', 'small');
      K.region(c.x + c.w - tw - 1, c.y + 1, tw, PIX.grab, { id: mid2, focus: id, float: true, cursor: 'hand', cmd: dr.cmd, args: dr.args, tip: dr.tip || ('Drag ' + m.name + ' to another place'),
        up: (mx, my, d) => { if (!d || !d.moved) return; const p = under(mx, my); if (p && idxOf(p).join() !== ix.join()) dr.to(p); } });
    });
  }

  // ======================================================================= RIBBON
  function ribbon() {
    const r = { x: x + 2, y: by + 2, w: w - 4, h: bh - 4 };
    // what it shows: the edited path, else the first path, else where the point has been
    const src = ed || paths[0] || null, mine = !!ed;
    /** @type {CubePlace[]} */
    const pl = src ? (axOf(src) >= 0 ? src.places.map(q => { const p = P3(src, q); return Object.assign({}, q, { x: p[0], y: p[1], z: p[2] }); }) : src.places) : T.slice(-16).map((q, i, a) => ({ x: q.at[0], y: q.at[1], z: q.at[2], time: i ? q.t - a[i - 1].t : 0 }));
    const cum = [0]; for (let i = 1; i < pl.length; ++i) cum.push(cum[i - 1] + Math.max(0, msOf(pl[i])));
    const total = Math.max(1, cum[cum.length - 1]), top = Math.round(r.h * 0.58), lane = r.h - top - 2;
    const tx = (/** @type {number} */ ms) => r.x + 4 + ms / total * (r.w - 9);
    const posAt = (/** @type {number} */ ms) => { if (pl.length < 2) return pl.length ? [pl[0].x, pl[0].y, pl[0].z] : at.slice();
      let i = 1; while (i < pl.length - 1 && cum[i] < ms) ++i; const a0 = pl[i - 1], b0 = pl[i], span = cum[i] - cum[i - 1], f = span > 0 ? clamp((ms - cum[i - 1]) / span, 0, 1) : 1, e = b0.smooth ? f * f * (3 - 2 * f) : f;
      return [a0.x + (b0.x - a0.x) * e, a0.y + (b0.y - a0.y) * e, a0.z + (b0.z - a0.z) * e]; };
    G.fill(r.x, r.y, r.w, top, 'well');
    // what it reads along the way: a wave a column (a ridge in time), or a name a block
    const nC = clamp(Math.floor(r.w / 26), 2, 24), cwid = r.w / nC;
    // (places fixed on named marks, a song's scenes: a block each from its place to the next, named by its mark, whole or not at all)
    const markOf = (/** @type {CubePlace} */ q) => (o.marks || []).find(m => Math.abs(m.at[0] - q.x) < 1 && Math.abs(m.at[1] - q.y) < 1 && Math.abs(m.at[2] - q.z) < 1);
    if (lat && src && pl.length > 1) pl.forEach((q, i) => { const m = markOf(q), x0 = Math.round(tx(cum[i])), x1 = Math.round(i < pl.length - 1 ? tx(cum[i + 1]) : r.x + r.w - 1);
      G.alpha(i % 2 ? 0.22 : 0.35); G.fill(x0 + 1, r.y + 2, Math.max(1, x1 - x0 - 2), top - 4, col); G.alpha(1);
      const nm = m && m.name ? m.name : ''; if (nm && G.tw(nm, 'small') + 4 <= x1 - x0 - 2) K.label(id + '.rb' + i, x0 + 3, r.y + top / 2, x1 - x0 - 4, nm, 'white', 'small'); });
    else for (let c = 0; c < nC; ++c) { const ms = (c + 0.5) / nC * total, rd = readAt(posAt(ms)), cx0 = Math.round(r.x + c * cwid);
      if (c) G.fill(cx0, r.y + 2, 1, top - 4, 'wellLine'); // (a column a moment: each its own cycle)
      if (rd && rd.wave) { G.waveArt(rd.wave, cx0 + 2, r.y + 3, Math.round(cwid) - 4, top - 6, rd.col || col, PIX.read); st.m.read = PIX.read; }
      else if (rd && rd.label) { G.alpha(0.35); G.fill(cx0 + 1, r.y + 2, Math.round(cwid) - 2, top - 4, rd.col || col); G.alpha(1); if (cwid >= 20) K.elide(id + '.rb' + c, cx0 + 2, r.y + top / 2, Math.round(cwid) - 4, rd.label, 'white', 'small', 'center'); } }
    // X, Y and Z along the way, under it
    const ly0 = r.y + top + 2;
    G.fill(r.x, ly0 - 1, r.w, 1, 'wellLine2');
    const N = Math.max(8, Math.round(r.w / 2));
    [0, 1, 2].forEach(a => { if (dims[a] <= 1 && a) return; const pts = []; for (let i = 0; i <= N; ++i) { const ms = i / N * total, p = posAt(ms); pts.push([tx(ms), ly0 + lane - 2 - p[a] / 127 * (lane - 4)]); }
      G.poly(pts, a === 0 ? col : a === 1 ? pcol : 'wellText', a === 0 ? 2 : 1); });
    // (each line's axis named whole, in its colour, one after another: what does not fit is not named, never cut short)
    if (r.w >= 90 && lane >= 20) { let nx = r.x + 2; [0, 1, 2].forEach(a => { if ((dims[a] <= 1 && a) || !axes[a]) return; const tw = Math.ceil(G.tw(axes[a], 'small')) + 1;
      if (nx + tw > r.x + r.w - 2) { nx = Infinity; return; } G.fill(nx - 1, ly0 + 2, tw + 2, 9, 'well'); K.label(id + '.rl' + a, nx, ly0 + 6, tw, axes[a], a === 0 ? col : a === 1 ? pcol : 'wellText', 'small'); nx += tw + 8; }); }
    if (pl.length < 2) return;
    // the loop and release points; the places, each a handle that drags its time
    if (src && src.loop != null && src.loop >= 0 && src.loop < pl.length) { const lx = Math.round(tx(cum[src.loop])); G.fill(lx, r.y, 1, r.h, pcol); G.fill(lx, r.y, 5, 1, pcol); }
    if (src && src.rel != null && src.rel >= 0 && src.rel < pl.length) { const lx = Math.round(tx(cum[src.rel])); G.dots([[lx, r.y], [lx, r.y + r.h]], pcol, 1, 2, 1); }
    pl.forEach((q, i) => { const px = Math.round(tx(cum[i])); G.alpha(0.5); G.fill(px, r.y, 1, top, 'wellLine2'); G.alpha(1);
      G.fill(px - 4, ly0 + lane - 9, 9, 9, 'black'); G.fill(px - 3, ly0 + lane - 8, 7, 7, mine && i === sel ? 'amber' : i ? pcol : 'white');
      if (!mine || !pe) return;
      // places fixed (a song's scenes): a place dragged along the ribbon goes before or after the others, its time with it
      if (lat) { if (!pe.order) return; const P = pe, ord = P.order, oid = id + '.ro' + i, dr = K.isDrag(oid) && K.drag && K.drag.moved;
        if (dr) { G.fill(Math.round(K.mouse.x), r.y, 1, r.h, 'amber'); G.fill(Math.round(K.mouse.x) - 2, ly0 + lane - 7, 5, 5, 'amber'); }
        K.region(px - 8, ly0 + lane - 13, 17, 17, { id: oid, focus: id, float: true, cursor: 'ew', cmd: P.cmds[1], tip: 'Place ' + (i + 1) + '. Drag it along to play it earlier or later',
          down: () => select(i), up: (mx, my, d) => { if (!d || !d.moved) return; const xs = pl.map((_, k2) => tx(cum[k2])); let to = xs.filter((q2, k2) => k2 !== i && q2 < mx).length; to = clamp(to, 0, pl.length - 1);
            if (to !== i) { ord(i, to, 'cube:' + id + ':' + d.t0); select(to); } } });
        if (!pe.time || !i) return;
        const gid = id + '.rt' + i, PT = pe.time, gh = K.isHover(gid) || K.isDrag(gid);
        G.fill(px - 1, r.y + 3, 3, 9, gh ? 'white' : pcol);
        K.region(px - 6, r.y + 1, PIX.grab, PIX.grab, { id: gid, focus: id, float: true, cursor: 'ew', cmd: P.cmds[1], tip: 'Place ' + (i + 1) + ', ' + Math.round(msOf(q)) + ' ms after the one before. Drag to change when',
          down: () => select(i), move: (mx) => { const ms = clamp((mx - r.x - 4) / (r.w - 9) * total, cum[i - 1], cum[i - 1] + 600000); PT(i, ms - cum[i - 1], merge()); } });
        return; }
      if (!pe.time || !i) return;
      const hid = id + '.rt' + i, P = pe, PT = pe.time;
      K.region(px - 8, ly0 + lane - 13, 17, 17, { id: hid, focus: id, float: true, cursor: 'ew', cmd: P.cmds[1], tip: 'Place ' + (i + 1) + ', ' + Math.round(msOf(q)) + ' ms after the one before. Drag to change when',
        down: () => select(i), move: (mx) => { const ms = clamp((mx - r.x - 4) / (r.w - 9) * total, cum[i - 1], cum[i - 1] + 600000); PT(i, ms - cum[i - 1], merge()); } });
    });
    // where it is now (the engine's path phase), a line in the playing colour
    const lv = src && src.live; if (lv && lv.length >= 6) { const from = lv[3] | 0, to = lv[4] | 0, f = +lv[5] || 0, ms = to === from + 1 ? cum[from] + f * (cum[to] - cum[from]) : cum[clamp(from, 0, cum.length - 1)];
      G.fill(Math.round(tx(clamp(ms, 0, total))), r.y, 1, r.h, K.PLAYHEAD); }
    else if (ghostAt && st.walk) { const w0 = st.walk, ms = cum[clamp(w0.from, 0, cum.length - 1)] + (w0.seg === w0.from + 1 ? w0.f * ((cum[w0.seg] || 0) - cum[w0.from]) : 0); G.alpha(0.5); G.fill(Math.round(tx(clamp(ms, 0, total))), r.y, 1, r.h, K.PLAYHEAD); G.alpha(1); }
  }

  // ======================================================================= TORUS: a wrapped plane, tiled
  function torus() {
    const r = { x: x + 1, y: by + 1, w: w - 2, h: bh - 2 }, wr = [0, 1, 2].filter(a => wrap[a]);
    const a = wr.length >= 2 ? wr[0] : 0, b = wr.length >= 2 ? wr[1] : wr[0] === 2 ? 2 : 1; // (the wrapped axes; one alone, across X with Y, or Z, up)
    const ta = wrap[a] ? 1 : 0, tb = wrap[b] ? 1 : 0, side = Math.floor(Math.min(r.w / (1 + ta), r.h / (1 + tb)));
    const c0 = { x: Math.round(r.x + (r.w - side) / 2), y: Math.round(r.y + (r.h - side) / 2), w: side, h: side };
    G.clip(r.x, r.y, r.w, r.h);
    for (let dj = -tb; dj <= tb; ++dj) for (let di = -ta; di <= ta; ++di) {
      const c = { x: c0.x + di * side, y: c0.y - dj * side, w: side, h: side }, sp = flat('t' + di + dj, c, a, b, !di && !dj);
      G.alpha(di || dj ? 0.35 : 1); G.fill(c.x, c.y, c.w, c.h, 'well2'); grid(sp); scene(sp); G.alpha(1);
      if (!di && !dj && o.read) names(sp);
    }
    G.frame(c0.x, c0.y, c0.w, c0.h, col);
    G.unclip();
    const sp = flat('torus', c0, a, b, true);
    hands(sp);
    const aw = Math.ceil(G.tw(axes[a], 'small')) + 2, bw = Math.ceil(G.tw(axes[b], 'small')) + 2;
    if (side >= 44 && step === 'full') { axisName(id + '.torus.a', a, c0.x + c0.w - aw - 2, c0.y + c0.h - 7, aw, c0); axisName(id + '.torus.b', b, c0.x + 2, c0.y + 7, bw, c0); }
  }
}));
// ======================================================================= EXPAND: the corner control
// The same corner of every cube 40 px and larger, and of a picture that is an effect's face (K.picture's o.expand): a
// small square that lays the cube over the page large (K.cube.overlay), and on the cube laid over, takes it back
/** @param {string} cid the control's id @param {number} x @param {number} y @param {number} w the box's @param {Colour} pcol @param {boolean} open @param {string} of the cube */
function corner(cid, x, y, w, pcol, open, of) {
  const s = PIX.ctl, cx = x + w - s - 2, cy = y + 2, hv = K.isHover(cid);
  G.fill(cx, cy, s, s, hv ? 'well2' : 'well'); G.frame(cx, cy, s, s, hv ? 'white' : pcol);
  // (four corners pointing out: larger; pointing in: back)
  const c = hv ? 'white' : pcol;
  for (const [qx, qy, dx, dy] of [[cx + 3, cy + 3, 1, 1], [cx + s - 4, cy + 3, -1, 1], [cx + 3, cy + s - 4, 1, -1], [cx + s - 4, cy + s - 4, -1, -1]]) {
    const ox = open ? qx + dx * 2 : qx, oy = open ? qy + dy * 2 : qy, sx = open ? -dx : dx, sy = open ? -dy : dy;
    G.fill(Math.min(ox, ox + sx * 2), oy, 3, 1, c); G.fill(ox, Math.min(oy, oy + sy * 2), 1, 3, c); }
  K.region(cx, cy, s, s, { id: cid, float: true, cursor: 'finger', kind: 'button', cmd: 'cube.focus', args: { id: of },
    tip: open ? 'Back to the page as it was (Escape)' : 'Show this cube large, to place it exactly (Enter)', click: () => C().exec('cube.focus', { id: of }) });
}
// ======================================================================= EXPAND: one cube laid over the page, large
// K.cube.overlay(R, opt): drawn by the screen after the page (over R, the page's rect), for the cube U.cubeFocus names,
// from the description its page gave it this frame (a cube its page no longer draws closes). The same for every cube:
// a large WIRE to turn and SLICES beside it to place the point exactly, the RIBBON of its paths under them; down the
// right, a field per axis in the field's own units (K.field bound to the same command: a typed value is one undo step,
// and a right-click still offers MODULATE and AUTOMATE), what is read at the point drawn large, the page's own rows
// (o.extra(x, y, w): the height they took) and the song's PATHS (o.library, K.paths' options). A drag with Shift moves a
// tenth of the speed; the arrow keys take single steps (Shift with up and down: the third axis). Its corner control,
// Escape or a click outside close it, and the page is as it was. By touch (opt.touch, LO-RES) R is the whole screen,
// transport and tabs covered: a band over it with the cube's name and BACK (opt.btn: LO.btn), the one way back; the
// cube in SLICES under the finger and the fields a finger's size (opt.num: LO.num), opt.row high. A field whose axis
// has named places (an LFO's shapes, a chord's kinds: no digit in any), or whose point names its own places (b.picks: an
// effect's STEP axis, 1/16 .. 1 BAR), is a pick list of them (o.picks); else a number typed in the field's own units (o.parse)
/** @param {Rect} R @param {{ touch?: number, row?: number, num?: (id: string, x: number, y: number, w: number, h: number, o: any) => void, btn?: (id: string, x: number, y: number, w: number, h: number, o: any) => void }} [opt] */
function overlay(R, opt = {}) {
  const u = U(), fid = u.cubeFocus, f = FOCUS; FOCUS = null;
  if (fid && (!f || f.id !== fid)) u.cubeFocus = null; // (its page did not draw it this frame: gone, so closed)
  if (!u.cubeFocus) { if (FX0) { K.focus = FX0.focus; FX0 = null; } return false; } // (closed: the page's focus as it was before, so its pixels are)
  if (!FX0 || FX0.id !== fid) { FX0 = { id: fid, focus: FX0 ? FX0.focus : K.focus }; K.focus = fid; } // (opened: its keys go to it)
  const o = f.o, lo = !!opt.touch, gap = lo ? 2 : 8, rowH = opt.row || K.H, col = /** @type {Colour} */ (o.col || 'g9');
  const all = viewsOf(Object.assign({}, o, { views: undefined })), title = (o.title ? o.title + ' · ' : '') + 'THE CUBE, LARGE';
  const close = () => C().exec('cube.focus', { id: fid });
  if (!lo) { G.alpha(0.72); G.fill(R.x, R.y, R.w, R.h, 'black'); G.alpha(1); }
  K.region(R.x, R.y, R.w, R.h, { id: fid + '.fx.away', modal: true, cmd: 'cube.focus', args: { id: fid }, tip: lo ? title : 'Click outside to go back to the page as it was', click: lo ? undefined : close });
  const m = lo ? 0 : 8, P = { x: R.x + m, y: R.y + m, w: R.w - 2 * m, h: R.h - 2 * m };
  /** @type {Rect} */
  let r;
  if (lo) { const top = rowH + 3, bw = Math.max(rowH * 2 + 12, Math.ceil(G.tw('BACK', 'small')) + 30); // (the band: its name, and BACK at its right, as a list's close)
    G.fill(P.x, P.y, P.w, P.h, 'face'); G.fill(P.x, P.y, P.w, top, 'g2');
    K.elide(fid + '.fx.t', P.x + 6, P.y + top / 2, P.w - bw - 12, o.title || 'THE CUBE', 'white', G.tw(o.title || 'THE CUBE', 'title') <= P.w - bw - 12 ? 'title' : 'small');
    const bo = { cmd: 'cube.focus', args: { id: fid }, label: 'BACK', icon: 'left', tip: 'Back to the page as it was', click: close };
    if (opt.btn) opt.btn(fid + '.fx.back', P.x + P.w - bw - 2, P.y + 1, bw, rowH, bo); else K.button(fid + '.fx.back', P.x + P.w - bw - 2, P.y + 1, bw, rowH, bo);
    r = { x: P.x + 2, y: P.y + top + 2, w: P.w - 4, h: P.h - top - 4 }; }
  else { r = K.panel(P.x, P.y, P.w, P.h, title, { own: col, icon: 'cube16' }); K.region(P.x, P.y, P.w, P.h, { id: fid + '.fx.bg', tip: title }); }
  const cw = lo ? clamp(Math.round(r.w * 0.36), 96, 140) : clamp(Math.round(r.w * 0.27), 180, 250), mw = r.w - cw - gap, cx = r.x + mw + gap;
  // ---- the cube: the main view (its own strip: WANDER, RETRACE, REC, the view), SLICES beside it, the RIBBON under
  /** @param {'main' | 'sub'} part @param {any} more */
  const as = (part, more) => Object.assign({}, o, { fx: { part, of: fid }, fine: true, name: undefined, click: null }, more);
  if (lo) K.cube(fid, r.x, r.y, mw, r.h, as('main', { bare: true, views: /** @type {CubeViewName[]} */ (['slices']), view: 'slices', touch: opt.touch }));
  else {
    const rbh = all.includes('ribbon') && r.h >= 300 ? clamp(Math.round(r.h * 0.28), 70, 140) : 0, th = r.h - (rbh ? rbh + gap : 0);
    // (a set one frame deep, an LFO's shapes: its row is the picture, large, and WIRE only a thin strip of it: the row first)
    const d0 = o.dims || [1, 1, 1], row1 = all.includes('slices') && d0[0] > 1 && (d0[1] | 0) <= 1 && (d0[2] | 0) <= 1;
    const side = all.includes('slices') && !row1 ? Math.min(Math.round(mw * 0.3), th, 220) : 0;
    K.cube(fid, r.x, r.y, mw - (side ? side + gap : 0), th, as('main', { bar: true, bare: false, views: all, view: row1 ? 'slices' : all.includes('wire') ? 'wire' : all[0] }));
    if (side) K.cube(fid + '.fx.sl', r.x + mw - side, r.y, side, th, as('sub', { bar: false, views: ['slices'], view: 'slices' }));
    if (rbh) K.cube(fid + '.fx.rb', r.x, r.y + th + gap, mw, rbh, as('sub', { bar: false, views: ['ribbon'], view: 'ribbon' }));
  }
  // ---- down the right: a field per axis (the chosen point's, of several), what is read there large, the page's rows, the PATHS
  const st = ST[fid], B = pointOf(o, st), axes = [0, 1, 2].map(a => (o.axes || [])[a] || XYZ[a]);
  let yy = r.y;
  if (o.points && st && st.psel != null && o.points[st.psel] && o.points[st.psel].name) { K.label(fid + '.fx.who', cx, yy + 6, cw, String(o.points[st.psel].name), 'ink', 'small'); yy += 12; }
  if (B) B.forEach((b, a) => { if (!b || b.disabled) return; // (enabled as the point is: a value it sets, whatever its command's args say alone)
    const fo = Object.assign({}, b, { label: lo ? axes[a] : G.fit(axes[a], Math.round(cw * 0.45), 'small'), disabled: false }); if (b.put) fo.set = (/** @type {number} */ v) => b.put(v, 'cube.fx:' + fid + ':' + K.now()); // (by touch the field says its name whole, over its value if need be; a value put in several commands, one undo)
    // (in the field's own units, as the strip says it: SAW UP, 4 IN 32, MAJOR 3RDS; typed, those words or their number)
    if (!b.fmt && ((o.fmt || [])[a] || (Array.isArray(b.opts) && b.opts.length))) { const unit = (/** @type {number} */ v) => said(o, a, clamp((v - b.min) / ((b.max - b.min) || 1), 0, 1) * 127, B), st0 = b.step || 1;
      fo.fmt = unit; fo.parse = (/** @type {string} */ t) => { const T = String(t).trim().toUpperCase(), n = K.parseNum(T), nd = Math.max(1, ((o.dims || [])[a] | 0) || 1), wr = !!(o.wrap || [])[a];
        // (the cube's own places first, exactly (an LFO's PULSE at 79.375), then every step of the value)
        const vs = Array.from({ length: nd }, (_, i) => b.min + lattice(i, nd, wr) / 127 * (b.max - b.min)).concat(Array.from({ length: Math.min(1024, Math.floor((b.max - b.min) / st0) + 1) }, (_, i) => b.min + i * (b.max - b.min) / Math.max(1, Math.min(1023, Math.floor((b.max - b.min) / st0)))));
        const by = (/** @type {(s: string) => boolean} */ f) => { const ok = vs.filter(v => f(unit(v).toUpperCase())), own = ok.filter((v, i) => vs.indexOf(v) < nd); return (own.length ? own : ok).sort((p, q) => Math.abs(p - b.get()) - Math.abs(q - b.get()))[0]; };
        const same = by(s => s === T); if (same != null) return same;
        const num = isFinite(n) ? by(s => K.parseNum(s) === n) : undefined; return num != null ? num : n; }; }
    // (by touch, an axis whose places all have names: a list of them to pick from, not a number to type)
    if (lo && !fo.picks) { const say = fo.fmt || b.fmt, nd = Math.max(1, ((o.dims || [])[a] | 0) || 1), wr = !!(o.wrap || [])[a];
      const vs = nd > 1 ? Array.from({ length: nd }, (_, i) => b.min + lattice(i, nd, wr) / 127 * (b.max - b.min)) : Array.isArray(b.opts) ? b.opts.map((/** @type {any} */ _, /** @type {number} */ i) => b.min + i * (b.step || 1)) : [];
      const picks = say ? vs.map(v => ({ v, label: String(say(v)) })).filter((p, i, all) => all.findIndex(q => q.label === p.label) === i) : [];
      if (picks.length > 1 && picks.every(p => p.label && !/\d/.test(p.label))) fo.picks = picks; }
    if (!lo) delete fo.picks;
    if (lo && opt.num) opt.num(fid + '.fx.f' + a, cx, yy, cw, rowH, fo); else K.field(fid + '.fx.f' + a, cx, yy, cw, K.H, fo);
    yy += (lo ? rowH : K.H) + (lo ? 2 : 4); });
  // (by touch, the path tools under the fields: REC, then a drag of the point is a path; WANDER)
  if (lo && opt.btn) { const rk = o.recKey || fid, ts = /** @type {ButtonOpts[]} */ ([]);
    if (o.record && B) ts.push({ cmd: 'cube.rec', args: { id: rk }, label: 'REC', icon: null, on: !!u.cubeRec[rk], col: 'rec', tip: 'Then drag the point: the gesture is a path that loops' });
    if (o.wander) ts.push({ cmd: o.wander.cmd, args: o.wander.args || {}, label: 'WANDER', icon: null });
    if (ts.length) { const tw = Math.floor((cw - (ts.length - 1) * 2) / ts.length); ts.forEach((t, i) => /** @type {NonNullable<typeof opt.btn>} */ (opt.btn)(fid + '.fx.t' + i, cx + i * (tw + 2), yy, tw, rowH, t)); yy += rowH + 2; } }
  const at = st ? st.at : [0, 0, 0], lv = LVof(o, st); let rd = o.read ? o.read(at[0], at[1], at[2]) : null;
  if (rd && rd.picture && lv) rd = /** @type {NonNullable<CubeDesc['read']>} */ (o.read)(lv[0], lv[1], lv[2]) || rd; // (a picture: where the engine has the point, a path playing)
  if (rd && rd.picture) { const ph = Math.min(lo ? r.y + r.h - yy - 2 : Math.max(cw, Math.round(r.h * 0.4)), r.y + r.h - yy - (lo ? 2 : 120), Math.round(cw * 1.2));
    // (what the cube reads at the point: the effect's picture, large, measured there; no handles: the point is the cube's)
    if (ph >= 40) { K.picture(fid + '.fx.pic', cx, yy, cw, ph, rd.picture()); yy += ph + gap; } }
  else if (rd && (rd.wave || rd.label)) { const rh = lo ? Math.max(30, Math.min(48, r.y + r.h - yy - 2)) : 64;
    if (yy + rh <= r.y + r.h) { G.fill(cx, yy, cw, rh, 'well'); G.frame(cx, yy, cw, rh, col);
      if (rd.wave) { const fn = rd.wave, tt = K.still || o.still ? 0 : K.now() / 1000; G.waveArt(q => fn((q + tt * 0.6) % 1), cx + 4, yy + 4, cw - 8, rh - (rd.label ? 18 : 8), rd.col || col, PIX.read); }
      if (rd.label) { const s0 = String(rd.label), fnt = G.tw(s0, 'big') <= cw - 8 && !rd.wave ? 'big' : G.tw(s0, 'ui') <= cw - 8 ? 'ui' : 'small'; K.elide(fid + '.fx.read', cx + 4, rd.wave ? yy + rh - 8 : yy + rh / 2, cw - 8, s0, 'white', fnt, 'center'); }
      yy += rh + gap; } }
  if (!lo && o.extra) yy += o.extra(cx, yy, cw) + gap;
  const ph = r.y + r.h - yy;
  if (!lo && o.library !== false && ph >= 36) K.paths(fid + '.fx.paths', cx, yy, cw, ph, Object.assign({ col }, o.library || {}));
  K.owner(null);
  return true;
}
/** the cube laid over the page and the focus before it (put back when it closes) @type {{ id: string, focus: any } | null} */
let FX0 = null;
// Escape closes the cube laid over the page (before the keys go to what was pressed last)
K.cubeKey = e => { if (e.key !== 'Escape' || !U().cubeFocus) return false; C().exec('cube.focus', { id: U().cubeFocus }); return true; };
// the places a point passed (the screen's trail), the time between each: at most sixteen, evenly taken
/** @param {{ at: number[], t: number }[]} T @returns {CubePlace[]} */
function retrace(T) {
  const n = T.length; if (n < 2) return [];
  const take = Math.min(16, n), idx = Array.from({ length: take }, (_, i) => Math.round(i * (n - 1) / (take - 1)));
  return idx.map((k, i) => ({ x: Math.round(T[k].at[0]), y: Math.round(T[k].at[1]), z: Math.round(T[k].at[2]), time: i ? Math.max(20, Math.round(T[k].t - T[idx[i - 1]].t)) : 0 }));
}
K.cube.VIEWS = VIEWS;
K.cube.PIX = PIX;
K.cube.LADDER = LADDER;
K.cube.overlay = overlay;
// a picture's EXPAND (K.picture o.expand): the cube's own corner at its top right, for cube id; the corner's side
K.cube.corner = (id, x, y, w, col) => { corner(id + '.expand', x, y, w, light(col), false, id); return PIX.ctl; };
K.cube.NAMES = NAMES;
K.cube.norm = norm; // (a bound value as the cube's 0..127)
K.cube.viewsOf = viewsOf;
K.cube.toolsOf = toolsOf;
K.cube.viewOf = viewOf;
K.cube.state = id => ST[id];
K.cube.light = light;
K.cube.lattice = lattice;
K.cube.retrace = id => retrace(ST[id] ? ST[id].trail : []);
K.cube.songAt = songAt;
K.cube.said = said;
})();
