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
// paths, a click (o.click). A point's bound value may carry put(v, merge) to set it its own way. Adds K.cube to
// window.S88K.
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
const LIGHT = { opOSC: 't4l', opTABLE: 't2l', opFM: 't0l', opPD: 't6l', opVOICE: 't7l', select: 'selectHi', amber: 'sel', plus: 'ok', play: 'ok' };
/** @param {Colour} c @returns {Colour} */
const light = c => LIGHT[c] || (/^t\d$/.test(c) ? c + 'l' : 'wellHi');
/** @param {number} k @param {number} n @param {boolean} [wrap] */
const lattice = (k, n, wrap) => n <= 1 ? 0 : wrap ? 128 * k / n : 127 * k / (n - 1);
const STRIP = 16; // the strip over the cube: what is at the point, and the view's button
/** @type {Record<string, CubeState & { walk?: any, wkey?: string, wt?: number }>} */
const ST = {};
const XYZ = ['X', 'Y', 'Z'];
const SQUARE = [-0.6, 0.42]; // WIRE's own angle (yaw, pitch): where a double-click puts it back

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

K.cube = /** @type {CubeKit} */ (/** @type {unknown} */ ((/** @type {string} */ id, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {CubeDesc} */ o) => {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  const dims = [0, 1, 2].map(a => Math.max(1, (o.dims || [])[a] | 0)), wrap = [0, 1, 2].map(a => !!(o.wrap || [])[a]), axes = [0, 1, 2].map(a => (o.axes || [])[a] || XYZ[a]);
  const col = o.col || K.own || 'select', pcol = light(col), still = K.still || !!o.still, now = K.now(), t = still ? 0 : now / 1000;
  const view = viewOf(id, o, w, h), paths = o.paths || [], pe = o.pathEdit || null;
  const ed = o.edit != null && paths[o.edit] && pe ? paths[o.edit] : null, places = ed ? ed.places : [];
  const st = ST[id] = ST[id] || { at: [0, 0, 0], trail: [], key: '', view, phase: 0, sel: -1, hover: null };
  st.view = view; st.phase = t; st.hover = null; st.drawn = null;
  const sel = ed ? clamp(U().cubeSel[id] == null ? places.length - 1 : U().cubeSel[id], -1, places.length - 1) : -1; st.sel = sel;
  const select = (/** @type {number} */ i) => { U().cubeSel[id] = i; if (pe && pe.select) pe.select(i); };
  const pointNow = o.point ? o.point.map((b, a) => b ? norm(b) : st.at[a]) : null;
  // where it is drawn: the engine's point, else the edited path's walk (a preview, faint), else the point set
  const msOf = (/** @type {CubePlace} */ q) => pe && pe.ms ? pe.ms(q) : +(q.time == null ? 400 : q.time);
  let ghostAt = /** @type {number[] | null} */ (null);
  if (ed && !o.live && places.length > 1 && !still && M().pathStart) {
    const wp = /** @type {any} */ (ed), key = JSON.stringify(ed); if (st.wkey !== key || !st.walk) { st.wkey = key; st.walk = M().pathStart(wp); st.wt = now; }
    const dt = Math.min(200, now - (st.wt || now)); st.wt = now; M().pathStep(st.walk, wp, false, dt, (M().song && M().song.bpm) || 120);
    if (st.walk.hold) st.walk = M().pathStart(wp); // (round again: a preview never stops)
    ghostAt = st.walk.at.slice();
  }
  const want = o.live ? o.live.slice(0, 3).map(v => +v || 0) : ed && places.length ? [places[0].x, places[0].y, places[0].z] : pointNow || [0, 0, 0];
  const skey = id + ':' + dims.join('x'); if (st.key !== skey) { st.key = skey; st.at = want.slice(); st.trail = []; }
  for (let a = 0; a < 3; ++a) { st.at[a] = still ? want[a] : st.at[a] + (want[a] - st.at[a]) * 0.4; if (Math.abs(want[a] - st.at[a]) < 0.3) st.at[a] = want[a]; }
  const T = st.trail, last = T[T.length - 1];
  if (!last || Math.abs(last.at[0] - st.at[0]) + Math.abs(last.at[1] - st.at[1]) + Math.abs(last.at[2] - st.at[2]) > 2) { T.push({ at: st.at.slice(), t: now }); if (T.length > 96) T.shift(); }
  const taken = /** @type {number[][]} */ ([]); // (the handles drawn: an axis's name is not written over one)
  const at = st.at, merge = () => K.drag ? 'cube:' + id + ':' + K.drag.t0 : undefined;
  /** @param {number[]} p @param {string} [mg] */
  const setPoint = (p, mg) => { if (!o.point) return; o.point.forEach((b, a) => { if (!b || b.disabled) return; const v = denorm(b, p[a]); if (v === b.get()) return;
    if (b.put) b.put(v, mg); else if (mg && b.cmd) C().exec(b.cmd, Object.assign({}, b.args, { value: v }), { merge: mg }); else b.set(v); }); };
  /** @param {number} v @param {number} a */
  const fit = (v, a) => wrap[a] ? ((Math.round(v) % 128) + 128) % 128 : clamp(Math.round(v), 0, 127);
  const readAt = (/** @type {number[]} */ p) => o.read ? o.read(p[0], p[1], p[2]) : null;

  // ---- a glyph (smaller than 40 px): the cube at its smallest, the point where it is, the paths; a click opens it
  if (w < 40 || h < 40) { glyph(); return; }
  // ---- the strip: what is at the point, and the buttons (the view's, always; WANDER, RETRACE, EXPAND where they fit)
  const btn = { icon: null, font: 'small', flat: true, face: 'faceLo', inkOff: 'white', on: false };
  const all = viewsOf(o), next = all[(all.indexOf(view) + 1) % all.length];
  let bx = x + w;
  // (each where it fits, in this order: the view's, EXPAND, WANDER, RETRACE)
  const put = (/** @type {string} */ bid, /** @type {string} */ label, /** @type {any} */ bo) => { const bw = Math.ceil(G.tw(label, 'small')) + 10; if (bx - bw - x < 4) return; bx -= bw; K.button(id + '.' + bid, bx, y, bw, 14, Object.assign({}, btn, { label }, bo)); bx -= 2; };
  if (!o.bare && all.length > 1) put('view', NAMES[view], { cmd: 'cube.view', args: { id, v: next }, tip: 'Seen as ' + NAMES[view] + '. Click for ' + NAMES[next] }); // (one view: no button)
  if (o.expand && !o.bare) put('expand', o.expand.label, { cmd: o.expand.cmd, args: o.expand.args || {} });
  if (o.wander && !o.bare) put('wander', 'WANDER', { cmd: o.wander.cmd, args: o.wander.args || {} });
  if (o.retrace && !o.bare) put('retrace', 'RETRACE', { cmd: o.retrace.cmd, args: Object.assign({}, o.retrace.args || {}, { [o.retrace.key || 'places']: retrace(T) }) });
  const r0 = readAt(at), here = (r0 && r0.label ? r0.label + '  ' : '') + [0, 1, 2].filter(a => dims[a] > 1 || a === 0).map(a => axes[a] + ' ' + Math.round(at[a])).join(' ');
  if (!o.bare && bx - x >= 44) K.elide(id + '.here', x + 1, y + 7, bx - x - 4, o.name || (o.title ? o.title + '  ' + here : here), o.live && !o.name ? 'ink' : 'g4', 'small');
  const by = o.bare ? y : y + STRIP, bh = o.bare ? h : h - STRIP; // (bare: the picture alone, no strip: LO-RES, where its buttons would be too small to touch)
  G.well(x, by, w, bh);
  if (K.focus === id) G.frame(x, by, w, bh, 'amber');
  K.keyFor[id] = { hits: K.hits, fn: keys };

  // ---- the views
  if (view === 'wire') wire();
  else if (view === 'slices') slices();
  else if (view === 'frames') frames();
  else if (view === 'ribbon') ribbon();
  else torus();
  return;

  // ======================================================================= spaces: where the point and the paths are drawn
  // A space maps a place (0..127 each) to the screen, and back on two axes (pair) holding the third.
  /** @typedef {{ key: string, r: Rect, pair: number[], alt?: number[], proj: (p: number[]) => number[], solve: (sx: number, sy: number, base: number[], pair: number[]) => number[], depth?: (p: number[]) => number, main: boolean, dest?: any }} Space */
  /** @param {string} key @param {Rect} r @param {number} a @param {number} b @param {boolean} main @returns {Space} */
  function flat(key, r, a, b, main) {
    const pad = 3, sx = (/** @type {number} */ v) => r.x + pad + v / 127 * (r.w - 2 * pad - 1), sy = (/** @type {number} */ v) => r.y + r.h - pad - 1 - v / 127 * (r.h - 2 * pad - 1);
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
    const [a, b] = sp.pair, r = sp.r;
    for (let i = 0; i < dims[a]; ++i) { const p = [0, 0, 0]; p[a] = lattice(i, dims[a], wrap[a]); const s = sp.proj(p); G.fill(Math.round(s[0]), r.y + 1, 1, r.h - 2, i ? 'wellLine' : 'wellLine2'); }
    for (let j = 0; j < dims[b]; ++j) { const p = [0, 0, 0]; p[b] = lattice(j, dims[b], wrap[b]); const s = sp.proj(p); G.fill(r.x + 1, Math.round(s[1]), r.w - 2, 1, j ? 'wellLine' : 'wellLine2'); }
    // a wrapped axis: its two edges are one: a mark on each, the same colour, facing the way across
    for (const q of [a, b]) if (wrap[q]) { const ac = q === a;
      for (const end of [0, 1]) { const ex = ac ? (end ? r.x + r.w - 3 : r.x + 1) : r.x + Math.round(r.w / 2) - 2, ey = ac ? r.y + Math.round(r.h / 2) - 2 : end ? r.y + 1 : r.y + r.h - 3;
        G.fill(ex, ey, ac ? 2 : 5, ac ? 5 : 2, 'amber'); } }
  }
  /** what a space shows: the marks, the paths, the trail, the point; then its handles @param {Space} sp @param {{ drop?: boolean }} [so] */
  function scene(sp, so = {}) {
    const handles = ed ? places.map(q => sp.proj([q.x, q.y, q.z])) : []; // (a name is not written under a place's handle)
    for (const m of o.marks || []) { const s = sp.proj(m.at); G.fill(Math.round(s[0]) - 1, Math.round(s[1]) - 1, 3, 3, 'wellText');
      const lx = Math.round(s[0]) - 2, ly = Math.round(s[1]) + 7, lw = Math.min(48, Math.ceil(G.tw(m.name, 'small')) + 2);
      if (sp.r.w >= 150 && sp.main && !handles.some(([hx, hy]) => hx + 6 > lx && hx - 6 < lx + lw && hy + 6 > ly - 5 && hy - 6 < ly + 5)) K.elide(id + '.' + sp.key + '.m' + m.name, lx, ly, 48, m.name, 'wellDim', 'small'); } // (under it: the axis's name is past its end)
    paths.forEach((pa, n) => drawPath(sp, pa, n === o.edit));
    // the trail: where the point has been, fading
    const tr = T.slice(-24); tr.forEach((q, i) => { const s = sp.proj(q.at); G.alpha((i + 1) / (tr.length + 1) * 0.8); G.fill(Math.round(s[0]), Math.round(s[1]), 1, 1, 'white'); }); G.alpha(1);
    if (ghostAt) { const s = sp.proj(ghostAt); G.ring(s[0], s[1], 3, pcol, 1); }
    const s = sp.proj(at); if (sp.main) st.drawn = [Math.round(s[0]), Math.round(s[1])];
    if (so.drop) { const f = sp.proj([at[0], 0, at[2]]); G.dots([s, f], o.live ? 'amber' : 'wellDim', 1, 2, 1); G.fill(Math.round(f[0]) - 1, Math.round(f[1]), 3, 1, 'wellDim'); }
    const big = sp.r.w >= 150 && sp.r.h >= 110; // (a big space: a point a finger finds, and sees)
    if (big) { G.disc(s[0], s[1], 7, 'black'); G.ring(s[0], s[1], 7, o.live ? 'amber' : col, 2); G.disc(s[0], s[1], 3, 'white'); }
    else { G.ring(s[0], s[1], 4, o.live ? 'amber' : col, 1); G.disc(s[0], s[1], 2, 'white'); }
  }
  /** @param {Space} sp @param {CubePath} pa @param {boolean} mine */
  function drawPath(sp, pa, mine) {
    const pl = pa.places || [], c = pa.col || pcol, pts = pl.map(q => sp.proj([q.x, q.y, q.z])); if (!pl.length) return;
    G.alpha(mine ? 1 : 0.5);
    if (pts.length > 1) G.poly(pts, c, 1);
    if (pa.loop != null && pa.loop >= 0 && pa.loop < pl.length - 1) G.dots([pts[pts.length - 1], pts[pa.loop]], c, 1, 2, 1); // (round again: back to the loop point)
    // each leg ticked at equal times: an eased leg's ticks bunch at its ends
    for (let i = 1; i < pts.length; ++i) { const [ax, ay] = pts[i - 1], [ex, ey] = pts[i], n = clamp(Math.round(Math.hypot(ex - ax, ey - ay) / 9), 0, 8);
      for (let j = 1; j < n; ++j) { const f = j / n, e = pl[i].smooth ? f * f * (3 - 2 * f) : f; G.fill(Math.round(ax + (ex - ax) * e), Math.round(ay + (ey - ay) * e), 1, 1, 'white'); } }
    pts.forEach(([px, py], i) => { G.fill(Math.round(px) - 3, Math.round(py) - 3, 7, 7, 'black'); G.fill(Math.round(px) - 2, Math.round(py) - 2, 5, 5, mine && i === sel ? 'amber' : i === 0 ? 'white' : c); });
    if (pa.live) { const s = sp.proj(pa.live); G.disc(s[0], s[1], 2, 'amber'); }
    G.alpha(1);
  }
  /** the regions of a space: its background (the point, or a click that adds a place), the places, the legs, the flags @param {Space} sp @param {{ turn?: boolean }} [so] */
  function hands(sp, so = {}) {
    const bid = id + '.' + sp.key, r = sp.r, pairNow = () => K.mouse.shift && sp.alt ? sp.alt : sp.pair;
    const hv = K.isHover(bid) && !K.drag;
    if (hv) { const p = snap(sp, sp.solve(K.mouse.x, K.mouse.y, ed && sel >= 0 ? [places[sel].x, places[sel].y, places[sel].z] : at, pairNow()), pairNow()); st.hover = p; preview(sp, p); }
    const b0 = o.point && o.point[sp.pair[0]];
    if (!ed && !o.point && !so.turn) { K.region(r.x, r.y, r.w, r.h, { id: bid, tip: sp.pair.map(a => axes[a]).join(' across, ') + ' up' }); return; } // (nothing here moves by hand: a picture)
    K.region(r.x, r.y, r.w, r.h, { id: bid, focus: id, cursor: so.turn ? 'rotate' : ed ? 'cross' : 'hand', kind: ed ? undefined : 'slider',
      cmds: ed ? [pe ? pe.cmds[0] : 'path.addPlace'].concat(so.turn ? ['cube.view'] : []) : (o.point || []).filter(Boolean).map(b => b.cmd).concat(so.turn ? ['cube.view'] : []).slice(0, 4),
      cmd: ed || !b0 ? undefined : b0.cmd, args: ed || !b0 ? undefined : b0.args, dest: ed || so.turn || !b0 ? null : b0.dest,
      tip: (ed ? 'Click to add a place after the selected one' : so.turn ? 'Drag to turn the cube, double-click to square it on' : 'Drag the point: ' + sp.pair.map(a => axes[a]).join(' across, ') + ' up') + (so.turn ? '' : '. Arrow keys move it'),
      down: (mx, my, e) => { if (e && e.button === 2) return; if (!ed && !so.turn && o.point) setPoint(snap(sp, sp.solve(mx, my, at, sp.pair), sp.pair), merge()); },
      move: (mx, my, dx, dy) => { const d = K.drag; if (!d || !d.moved) return;
        if (so.turn) { const v = U().cubeView[id] || {}; C().exec('cube.view', { id, yaw: (v.yaw == null ? SQUARE[0] : v.yaw) + dx * 0.012, pitch: (v.pitch == null ? SQUARE[1] : v.pitch) + dy * 0.012 }); return; }
        if (!ed && o.point) setPoint(snap(sp, sp.solve(mx, my, at, sp.pair), sp.pair), merge()); },
      up: (mx, my, d) => { if (!d || d.moved || (d.h && d.h.id !== bid)) return; const mg = 'cube:' + id + ':' + d.t0, pr = pairNow();
        if (ed) { const base = sel >= 0 ? [places[sel].x, places[sel].y, places[sel].z] : at, p = snap(sp, sp.solve(mx, my, base, pr), pr); if (pe) pe.add(sel + 1, p, mg); select(sel + 1); }
        else if (so.turn && o.point) setPoint(snap(sp, sp.solve(mx, my, at, pr), pr), mg); },
      dbl: so.turn && !ed ? () => C().exec('cube.view', { id, yaw: SQUARE[0], pitch: SQUARE[1] }) : undefined, // (WIRE: square on again)
      wheel: dd => wheelThird(sp, dd) });
    if (ed && pe) pathHands(sp, pairNow);
    else if (so.turn && o.point && pointNow) pointHand(sp, pairNow);
  }
  /** the point's own handle (WIRE: the background turns the cube) @param {Space} sp @param {() => number[]} pairNow */
  function pointHand(sp, pairNow) {
    const s = sp.proj(at), hid = id + '.' + sp.key + '.pt', b0 = /** @type {any[]} */ (o.point)[0];
    taken.push([Math.round(s[0]) - 6, Math.round(s[1]) - 6, 13, 13]);
    K.region(Math.round(s[0]) - 6, Math.round(s[1]) - 6, 13, 13, { id: hid, focus: id, float: true, cursor: 'hand', kind: 'slider', cmd: b0 && b0.cmd, args: b0 && b0.args, dest: b0 && b0.dest,
      tip: short('Drag the point. Hold Shift to move it along ' + axes[2], 'Drag the point. Hold Shift to move it in depth'),
      move: (mx, my) => { const pr = pairNow(); setPoint(snap(sp, sp.solve(mx, my, at, pr), pr), merge()); } });
  }
  /** @param {Space} sp @param {() => number[]} pairNow */
  function pathHands(sp, pairNow) {
    const pl = places, P = /** @type {CubePathEdit} */ (pe), pts = pl.map(q => sp.proj([q.x, q.y, q.z])), base = (/** @type {number} */ i) => [pl[i].x, pl[i].y, pl[i].z];
    // the legs: a handle in the middle of each pulls out a new place; a double-click eases the leg (or not)
    for (let i = 1; i < pts.length; ++i) { const lx = Math.round((pts[i - 1][0] + pts[i][0]) / 2), ly = Math.round((pts[i - 1][1] + pts[i][1]) / 2);
      if (Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) < 16) continue;
      const lid = id + '.' + sp.key + '.l' + i, lh = K.isHover(lid) || K.isDrag(lid);
      G.fill(lx - 2, ly - 2, 5, 5, 'black'); G.frame(lx - 2, ly - 2, 5, 5, lh ? 'white' : pcol);
      taken.push([lx - 4, ly - 4, 9, 9]);
      K.region(lx - 4, ly - 4, 9, 9, { id: lid, focus: id, float: true, cursor: 'hand', cmd: P.cmds[0], cmds: P.cmds, tip: 'Leg ' + i + ': drag to pull out a place, double-click to ' + (pl[i].smooth ? 'straighten it' : 'ease it'),
        move: (mx, my) => { const d = K.drag; if (!d || !d.moved) return; const p = snap(sp, sp.solve(mx, my, base(i), pairNow()), pairNow());
          if (!d.pulled) { d.pulled = true; P.add(i, p, merge()); select(i); } else P.move(i, p, merge()); },
        dbl: () => { if (P.smooth) P.smooth(i, !pl[i].smooth); } });
    }
    pts.forEach(([px, py], i) => {
      const pid = id + '.' + sp.key + '.p' + i, q = pl[i];
      taken.push([Math.round(px) - 5, Math.round(py) - 5, 11, 11]);
      K.region(Math.round(px) - 5, Math.round(py) - 5, 11, 11, { id: pid, focus: id, float: true, cursor: 'hand', cmd: P.cmds[1], cmds: P.cmds,
        tip: 'Place ' + (i + 1) + '. Drag to move it, double-click to take it off',
        down: () => select(i), move: (mx, my) => { const pr = pairNow(); P.move(i, snap(sp, sp.solve(mx, my, base(i), pr), pr), merge()); }, dbl: () => { if (pl.length > 1) { P.del(i); select(Math.max(0, i - 1)); } } });
    });
    if (!sp.main || !pl.length || !P.point) return;
    // the loop and release flags: over their places, or parked in the space's top right corner; drag one onto a place,
    // or off to none
    const ed0 = /** @type {CubePath} */ (ed), tws = [Math.ceil(G.tw('LOOP', 'small')) + 4, Math.ceil(G.tw('REL', 'small')) + 4];
    [['loop', 'LOOP', ed0.loop], ['rel', 'REL', ed0.rel]].forEach(([key, label, v], f) => {
      const on = typeof v === 'number' && v >= 0 && v < pl.length, fid = id + '.' + sp.key + '.' + key, dr = K.isDrag(fid), tw = tws[f];
      const fx = clamp(Math.round(dr ? K.mouse.x - tw / 2 : on ? pts[/** @type {number} */ (v)][0] - tw / 2 : sp.r.x + sp.r.w - 2 - (f ? tw : tws[0] + tws[1] + 3)), sp.r.x + 1, sp.r.x + sp.r.w - tw - 1);
      const fy0 = clamp(Math.round(dr ? K.mouse.y - 5 : on ? pts[/** @type {number} */ (v)][1] - 18 - f * 11 : sp.r.y + 2), sp.r.y + 1, sp.r.y + sp.r.h - 11);
      const hits = (/** @type {number} */ yy) => taken.some(([tx, ty, ttw, tth]) => tx < fx + tw && tx + ttw > fx && ty < yy + 10 && ty + tth > yy);
      const fy = dr ? fy0 : [0, -12, 12, -24, 24].map(d => clamp(fy0 + d, sp.r.y + 1, sp.r.y + sp.r.h - 11)).find(yy => !hits(yy)) ?? fy0; // (a flag is not put over a handle: moved off it)
      taken.push([fx, fy, tw, 10]);
      G.alpha(on || dr ? 1 : 0.55); G.fill(fx, fy, tw, 10, on ? 'amber' : 'g8'); K.elide(fid + '.t', fx + 2, fy + 5, tw - 2, String(label), 'ink', 'small'); G.alpha(1);
      K.region(fx, fy, tw, 10, { id: fid, focus: id, float: true, cursor: 'hand', cmd: P.cmds[3], tip: (key === 'loop' ? 'Where the path goes round from' : 'Where a held note waits') + '. Drag it onto a place, or off for none',
        up: (mx, my, d) => { if (!d || !d.moved || !P.point) return; let best = -1, bd = 12; pts.forEach(([px, py], i) => { const dd = Math.hypot(px - mx, py - my); if (dd < bd) { bd = dd; best = i; } }); P.point(/** @type {'loop' | 'rel'} */ (key), best, 'cube:' + id + ':' + d.t0); } });
    });
  }
  // the wheel over a space moves the axis it does not show (the point, or the selected place) a lattice step
  /** @param {Space} sp @param {number} dd */
  function wheelThird(sp, dd) { const a = [0, 1, 2].find(q => !sp.pair.includes(q)); if (a == null) return; nudge(a, dd > 0 ? 1 : -1, false); }
  /** @param {number} a @param {number} dir @param {boolean} fine */
  function nudge(a, dir, fine) {
    const n = dims[a], step = fine || n <= 1 ? (fine ? 1 : 8) : wrap[a] ? 128 / n : 127 / (n - 1);
    const from = ed && sel >= 0 ? [places[sel].x, places[sel].y, places[sel].z] : pointNow || at, p = from.slice();
    p[a] = fine || n <= 1 ? p[a] + dir * step : lattice(Math.round(p[a] / step) + dir, n, wrap[a]); p[a] = wrap[a] ? ((p[a] % 128) + 128) % 128 : clamp(p[a], 0, 127); p[a] = Math.min(127, p[a]);
    if (ed && sel >= 0 && pe) pe.move(sel, p); else setPoint(p);
  }
  /** @param {KeyInfo} e */
  function keys(e) {
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'ArrowRight') { nudge(0, k === 'ArrowRight' ? 1 : -1, !!e.altKey); return true; }
    if (k === 'ArrowUp' || k === 'ArrowDown') { nudge(e.shiftKey ? 2 : 1, k === 'ArrowUp' ? 1 : -1, !!e.altKey); return true; }
    if ((k === 'Delete' || k === 'Backspace') && ed && pe && sel >= 0 && places.length > 1) { pe.del(sel); select(Math.max(0, sel - 1)); return true; }
    return false;
  }
  // what is under the pointer before a click: what is read there, and (editing) where the next place lands
  /** @param {Space} sp @param {number[]} p */
  function preview(sp, p) {
    const s = sp.proj(p);
    if (ed && sel >= 0) { const f = sp.proj([places[sel].x, places[sel].y, places[sel].z]); G.dots([f, s], pcol, 1, 2, 1); G.frame(Math.round(s[0]) - 3, Math.round(s[1]) - 3, 7, 7, pcol); }
    const rd = readAt(p); if (!rd || (!rd.wave && !rd.label)) return;
    const pw = 40, ph = 18, r = sp.r, px = clamp(Math.round(s[0] + 8), r.x + 1, r.x + r.w - pw - 1), py = clamp(Math.round(s[1] + 8), r.y + 1, r.y + r.h - ph - 1);
    if (r.w < pw + 4 || r.h < ph + 4) return;
    G.fill(px, py, pw, ph, 'black'); G.frame(px, py, pw, ph, rd.col || pcol);
    if (rd.wave) { const fn = rd.wave; G.waveArt(q => fn((q + t * 0.6) % 1), px + 2, py + 2, pw - 4, ph - 4, rd.col || pcol); }
    else K.elide(id + '.' + sp.key + '.read', px + 2, py + ph / 2, pw - 4, String(rd.label), 'white', 'small');
  }
  // the names of the axes, each where a right-click finds its MODULATE and AUTOMATE, and the wheel steps it
  /** @param {string} aid @param {number} a @param {number} lx @param {number} ly @param {number} lw @param {Rect} inR */
  function axisName(aid, a, lx, ly, lw, inR) {
    const s = axes[a]; lw = Math.min(lw, Math.ceil(G.tw(s, 'small')) + 2); if (lw < 8) return;
    lx = clamp(Math.round(lx), inR.x + 1, inR.x + inR.w - lw - 1); ly = clamp(Math.round(ly), inR.y + 6, inR.y + inR.h - 6);
    if (taken.some(([tx, ty, tw, th]) => tx < lx + lw && tx + tw > lx && ty < ly + 6 && ty + th > ly - 6)) return; // (a handle there: the name gives way)
    K.elide(aid, lx, ly, lw, s, 'wellDim', 'small');
    const b = o.point && o.point[a]; if (!b || b.disabled) return;
    if (b.dest) K.destMark(b.dest, lx + lw, ly - 9);
    K.region(lx, ly - 5, lw, 10, { id: aid, focus: id, cursor: 'arrow', kind: 'slider', cmd: b.cmd, args: b.args, dest: b.dest, tip: K.movedBy(b.tip || 'Where the point is along ' + s, b.dest && K.destHook ? K.destHook.routes(b.dest) : []),
      get: b.get, set: b.set, min: b.min, max: b.max, def: b.def, step: b.step, fmt: b.fmt, wheel: dd => nudge(a, dd > 0 ? 1 : -1, false) });
  }

  // what is read at each place of the lattice on a flat space's plane (where the point is along the third), each a
  // name (a chord's): written beside its place when there is room, never under a handle
  /** @param {Space} sp */
  function names(sp) {
    const [a, b] = sp.pair, c3 = [0, 1, 2].find(q => q !== a && q !== b), n3 = dims[/** @type {number} */ (c3)], r = sp.r;
    if (r.w / dims[a] < 34 || r.h / dims[b] < 22) return;
    const z = lattice(clamp(Math.round(at[/** @type {number} */ (c3)] / (wrap[/** @type {number} */ (c3)] ? 128 / n3 : 127 / Math.max(1, n3 - 1))) % n3, 0, n3 - 1), n3, wrap[/** @type {number} */ (c3)]);
    const busy = ed ? places.map(q => sp.proj([q.x, q.y, q.z])).concat(places.slice(1).map((q, i) => { const A = sp.proj([places[i].x, places[i].y, places[i].z]), B = sp.proj([q.x, q.y, q.z]); return [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]; })) : [];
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
    if (w >= 24) paths.forEach(pa => { const pts = (pa.places || []).map(q => P([q.x, q.y, q.z])); if (pts.length > 1) { G.alpha(0.7); G.poly(pts, pa.col || pcol, 1); G.alpha(1); } });
    if (o.live || o.point || ed) { const s = P(at); G.fill(s[0] - 1, s[1] - 1, 3, 3, o.live ? 'amber' : pcol); G.fill(s[0], s[1], 1, 1, 'white'); }
    if (o.click) K.region(x, y, w, h, { id: cid, cursor: 'finger', cmd: o.click.cmd, args: o.click.args, tip: o.click.tip || (o.title || 'The cube') + (o.live ? ' (X ' + Math.round(at[0]) + ' Y ' + Math.round(at[1]) + ' Z ' + Math.round(at[2]) + ')' : ''),
      click: () => C().exec(/** @type {string} */ (/** @type {any} */ (o.click).cmd), /** @type {any} */ (o.click).args || {}) });
  }

  // ======================================================================= WIRE
  function wire() {
    const v = U().cubeView[id] || {}, yaw = v.yaw == null ? SQUARE[0] : v.yaw, pitch = v.pitch == null ? SQUARE[1] : v.pitch;
    const r = { x: x + 1, y: by + 1, w: w - 2, h: bh - 2 }, S = Math.min(r.w, r.h) / 1.85, cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    const cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp0 = Math.sin(pitch);
    const rot = (/** @type {number[]} */ p) => { const u = p[0] / 127 - 0.5, vv = p[1] / 127 - 0.5, z = p[2] / 127 - 0.5, x1 = u * cyw + z * syw, z1 = -u * syw + z * cyw; return [x1, vv * cp - z1 * sp0, vv * sp0 + z1 * cp]; };
    const proj = (/** @type {number[]} */ p) => { const q = rot(p), f = 1 / (1 + q[2] * 0.35); return [cx + q[0] * S * f, cy - q[1] * S * f]; };
    const solve = (/** @type {number} */ mx, /** @type {number} */ my, /** @type {number[]} */ base, /** @type {number[]} */ pair) => {
      const p = base.slice();
      for (let it = 0; it < 6; ++it) { const s0 = proj(p), pa = p.slice(), pb = p.slice(); pa[pair[0]] += 1; pb[pair[1]] += 1;
        const A = proj(pa), B = proj(pb), ax = A[0] - s0[0], ay = A[1] - s0[1], bx2 = B[0] - s0[0], by2 = B[1] - s0[1], det = ax * by2 - ay * bx2; if (Math.abs(det) < 1e-9) break;
        const rx = mx - s0[0], ry = my - s0[1]; p[pair[0]] += (rx * by2 - ry * bx2) / det; p[pair[1]] += (ax * ry - ay * rx) / det; }
      return p.map(q => clamp(q, 0, 127)); };
    /** @type {Space} */
    const sp = { key: 'wire', r, pair: [0, 1], alt: [0, 2], main: true, proj, solve };
    G.clip(r.x, r.y, r.w, r.h);
    const corner = (/** @type {number} */ i) => [i & 1 ? 127 : 0, i & 2 ? 127 : 0, i & 4 ? 127 : 0];
    const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (const [a, b] of edges) { const pa = corner(a), pb = corner(b), back = rot(pa)[2] + rot(pb)[2] > 0.05, A = proj(pa), B = proj(pb); G.line(A[0], A[1], B[0], B[1], back ? 'wellBar' : col, 1); }
    // the lattice, a dot a place
    const n = dims[0] * dims[1] * dims[2];
    if (n <= 512) { G.alpha(0.55); for (let k = 0; k < dims[2]; ++k) for (let j = 0; j < dims[1]; ++j) for (let i = 0; i < dims[0]; ++i) { const s = proj([lattice(i, dims[0], wrap[0]), lattice(j, dims[1], wrap[1]), lattice(k, dims[2], wrap[2])]); G.fill(Math.round(s[0]), Math.round(s[1]), 1, 1, light(col)); } G.alpha(1); }
    // a wrapped axis: its far edge marked as joined to the near one
    [0, 1, 2].forEach(a => { if (!wrap[a]) return; const p0 = [0, 0, 0], p1 = [0, 0, 0]; p1[a] = 127; const A = proj(p0), B = proj(p1); G.dots([A, B], 'amber', 1, 1, 1); });
    // the wave read at the point, running on its plane
    const rd = readAt(at);
    if (rd && rd.wave) { const fn = rd.wave, N = Math.max(12, Math.min(48, Math.round(S))), amp = 18, mid = clamp(at[1], amp, 127 - amp), pts = [];
      for (let i = 0; i <= N; ++i) { const u = i / N, vv = clamp(fn((u * 2 + t * 0.6) % 1) || 0, -1, 1); pts.push(proj([u * 127, mid + vv * amp, at[2]])); }
      G.alpha(0.35); const L0 = proj([0, mid, at[2]]), L1 = proj([127, mid, at[2]]); G.line(L0[0], L0[1], L1[0], L1[1], col, 1); G.alpha(1); G.poly(pts, col, 1); }
    scene(sp, { drop: true });
    G.unclip();
    hands(sp, { turn: true });
    if (r.w >= 100 && r.h >= 70) [0, 1, 2].forEach(a => { if (dims[a] <= 1 && a) return; const p = [0, 0, 0]; p[a] = 127; const s = proj(p), c0 = proj([0, 0, 0]), dx = s[0] - c0[0], dy = s[1] - c0[1], l = Math.hypot(dx, dy) || 1;
      axisName(id + '.wire.ax' + a, a, s[0] + dx / l * 14 - 6, s[1] + dy / l * 12 - 2, 54, r); });
  }

  // ======================================================================= SLICES
  function slices() {
    // in a row when the box is wide (with what is read at the point fourth, when it fits as large), else two by two
    const r = { x: x + 2, y: by + 2, w: w - 4, h: bh - 4 }, row = r.w / r.h >= 1.6, gap = 4, s3 = Math.min(r.h, (r.w - 2 * gap) / 3), s4 = Math.min(r.h, (r.w - 3 * gap) / 4), four = !row || !!o.read || s4 >= s3 * 0.8;
    const nr = four ? 4 : 3, side = Math.floor(row ? (four ? s4 : s3) : Math.min((r.w - gap) / 2, (r.h - gap) / 2));
    const ox = r.x + Math.floor((r.w - (row ? nr * side + (nr - 1) * gap : 2 * side + gap)) / 2), oy = r.y + Math.floor((r.h - (row ? side : 2 * side + gap)) / 2);
    const cell = (/** @type {number} */ i) => row ? { x: ox + i * (side + gap), y: oy, w: side, h: side } : { x: ox + (i % 2) * (side + gap), y: oy + Math.floor(i / 2) * (side + gap), w: side, h: side };
    // X-Y, Z-Y beside it (their Y lines up), X-Z under the first (their X lines up); in a row: X-Y, X-Z, Z-Y
    const spec = row ? [['xy', 0, 1], ['xz', 0, 2], ['zy', 2, 1]] : [['xy', 0, 1], ['zy', 2, 1], ['xz', 0, 2]];
    spec.forEach(([key, a, b], i) => {
      const c = cell(i), sp = flat(String(key), c, /** @type {number} */ (a), /** @type {number} */ (b), i === 0);
      G.fill(c.x, c.y, c.w, c.h, 'well2'); G.frame(c.x, c.y, c.w, c.h, K.isHover(id + '.' + key) ? 'white' : 'wellLine2');
      grid(sp);
      G.clip(c.x, c.y, c.w, c.h); waves(sp); scene(sp); G.unclip();
      hands(sp);
      const nw = Math.max(28, Math.floor(side / 2) - 6); // (a big slice: the axes' names whole)
      if (side >= 44) { axisName(id + '.' + key + '.a', /** @type {number} */ (a), c.x + c.w - nw - 2, c.y + c.h - 7, nw, c); axisName(id + '.' + key + '.b', /** @type {number} */ (b), c.x + 2, c.y + 7, nw, c); }
    });
    if (four) { const c = cell(3), rd = readAt(at); G.fill(c.x, c.y, c.w, c.h, 'black'); G.frame(c.x, c.y, c.w, c.h, 'wellLine2');
      if (rd && rd.wave) { const fn = rd.wave; G.waveArt(q => fn((q + t * 0.6) % 1), c.x + 3, c.y + 3, c.w - 6, c.h - 6, rd.col || col, side >= 60 ? 2 : 1); }
      else if (rd && rd.label) K.elide(id + '.read', c.x + 3, c.y + c.h / 2, c.w - 6, rd.label, 'white', side >= 60 ? 'ui' : 'small', 'center'); }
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
      return o.point || o.live ? one1(fx, i) * one1(fy, j) * one1(fz, k) : 0; }; // (nothing to light without a point: a path's places are its own)
    const onPath = new Set(); for (const pa of paths) for (const q of pa.places || []) onPath.add([0, 1, 2].map(a => { const n = dims[a], v = [q.x, q.y, q.z][a]; if (n <= 1) return 0; const f = wrap[a] ? v / 128 * n : v / 127 * (n - 1); return wrap[a] ? ((Math.round(f) % n) + n) % n : clamp(Math.round(f), 0, n - 1); }).join(','));
    const cellAt = (/** @type {number} */ bi, /** @type {number} */ i, /** @type {number} */ j) => ({ x: Math.round(r.x + bi * ((nx + ex) * cw + gap) + i * cw), y: Math.round(r.y + (ny + ey - 1 - j) * ch), w: Math.max(1, Math.round(cw) - 1), h: Math.max(1, Math.round(ch) - 1) });
    zs.forEach((k, bi) => {
      for (let j = 0; j < ny + ey; ++j) for (let i = 0; i < nx + ex; ++i) {
        const ghost = i >= nx || j >= ny, li = i % nx, lj = j % ny, c = cellAt(bi, i, j), p = [lattice(li, nx, wrap[0]), lattice(lj, ny, wrap[1]), lattice(k, nz, wrap[2])];
        const wt = ghost ? 0 : weight(li, lj, k), cid = id + '.c' + (li + nx * (lj + ny * k)) + (ghost ? 'w' + i + '.' + j : '');
        G.alpha(ghost ? 0.35 : 1); G.fill(c.x, c.y, c.w, c.h, 'well2');
        const rd = c.w >= 8 && c.h >= 6 ? readAt(p) : null;
        if (rd && rd.wave) G.waveArt(rd.wave, c.x + 1, c.y + 1, c.w - 2, c.h - 2, wt > 0.01 ? 'white' : rd.col || 'wellText');
        else if (rd && rd.label && c.w >= 20) K.elide(cid + '.n', c.x + 2, c.y + c.h / 2, c.w - 4, rd.label, onPath.has(li + ',' + lj + ',' + k) ? 'white' : 'wellText', 'small', 'center');
        const mk = (o.marks || []).find(m => Math.abs(m.at[0] - p[0]) < 1 && Math.abs(m.at[1] - p[1]) < 1 && Math.abs(m.at[2] - p[2]) < 1);
        if (mk && !mk.drop && c.w >= 30 && c.h >= 22) K.elide(cid + '.mk', c.x + 2, c.y + c.h - 5, c.w - 4, mk.name, 'wellDim', 'small');
        G.alpha(1);
        if (wt > 0.01) { G.alpha(Math.max(0.3, wt)); G.frame(c.x - 1, c.y - 1, c.w + 2, c.h + 2, 'amber'); G.alpha(1); G.fill(c.x, c.y + c.h - 2, Math.max(1, Math.round(c.w * wt)), 2, 'amber');
          if (c.w >= 34 && c.h >= 26) { const s = Math.round(wt * 100) + '%', sw = Math.ceil(G.tw(s, 'small')) + 4; G.fill(c.x + c.w - sw, c.y + c.h - 12, sw, 9, 'amber'); K.label(cid + '.wt', c.x + c.w - sw + 2, c.y + c.h - 8, sw, s, 'ink', 'small'); } } // (how much of the sound it is)
        if (ghost) continue; // (the wrapped axis: its first place again, after the last)
        const where = XYZ.map((n, a) => dims[a] > 1 ? axes[a] + ' ' + (a ? a === 1 ? lj : k : li) : '').filter(Boolean).join(' '), ctip = short((rd && rd.label ? rd.label + ' at ' : 'At ') + where, rd && rd.label ? String(rd.label) : 'A corner of the cube');
        if (!ed && !o.point) { K.region(c.x, c.y, c.w, c.h, { id: cid, tip: ctip }); continue; } // (nothing moves by hand here: a picture)
        K.region(c.x, c.y, c.w, c.h, { id: cid, focus: id, cursor: 'finger', cmd: ed && pe ? pe.cmds[0] : o.point && o.point[0] ? o.point[0].cmd : 'cube.view', cmds: ed && pe ? [pe.cmds[0]] : (o.point || []).filter(Boolean).map(b => b.cmd),
          tip: short((ed ? 'Click to add a place here' : 'Click to go there') + ', ' + (rd && rd.label ? rd.label + ' at ' : '') + where, (ed ? 'Click to add ' : 'Click to go to ') + (rd && rd.label ? rd.label : 'this corner')),
          down: (mx, my, e) => { if (e && e.button === 2) return; if (ed && pe) { pe.add(sel + 1, p, merge()); select(sel + 1); } else setPoint(p, merge()); } });
      }
      // the seam where a wrapped axis comes round: a line in the colour of where a move is going
      if (ex) { const a0 = cellAt(bi, nx, ny - 1), a1 = cellAt(bi, nx, 0); G.fill(a0.x - 1, a0.y, 1, a1.y + a1.h - a0.y, 'amber'); }
      if (ey) { const b0 = cellAt(bi, 0, ny), b1 = cellAt(bi, nx - 1, ny); G.fill(b0.x, b0.y + b0.h, b1.x + b1.w - b0.x, 1, 'amber'); }
      if (named) { const c0 = cellAt(bi, 0, 0), wB = Math.round((nx + ex) * cw) - 2; K.elide(id + '.dn' + k, c0.x + 2, c0.y + c0.h + 7, wB, String((/** @type {string[]} */ (o.depthNames))[k] || axes[2] + ' ' + (k + 1)), 'wellText', 'small'); }
      if (one && bw === 1 && r.h >= 30) K.elide(id + '.depth', r.x + 2, r.y + r.h - 4, r.w - 4, axes[2] + ' ' + (k + 1) + ' OF ' + nz, 'wellDim', 'small');
    });
    if (cw < 14 || ch < 14) return; // (too small to put a path on: the cells alone)
    // the cell a place is in (the nearest corner), and a cell's place under the pointer
    const idxOf = (/** @type {number[]} */ p) => [0, 1, 2].map(a => { const n = dims[a]; if (n <= 1) return 0; const f = wrap[a] ? p[a] / 128 * n : p[a] / 127 * (n - 1); return wrap[a] ? ((Math.round(f) % n) + n) % n : clamp(Math.round(f), 0, n - 1); });
    const placeOf = (/** @type {number} */ i, /** @type {number} */ j, /** @type {number} */ k) => [lattice(i, nx, wrap[0]), lattice(j, ny, wrap[1]), lattice(k, nz, wrap[2])];
    const under = (/** @type {number} */ mx, /** @type {number} */ my) => { for (let bi = 0; bi < zs.length; ++bi) for (let j = 0; j < ny; ++j) for (let i = 0; i < nx; ++i) { const c = cellAt(bi, i, j); if (mx >= c.x && mx < c.x + c.w + 1 && my >= c.y && my < c.y + c.h + 1) return placeOf(i, j, zs[bi]); } return null; };
    const low = ch >= 30; // (a place's handle low in its cell, clear of what the cell says)
    /** where a path's places are drawn: the middle of the cell (low in it), several in one cell side by side @param {CubePlace[]} pl */
    const spots = pl => { const seen = /** @type {Record<string, number>} */ ({}), all = /** @type {Record<string, number>} */ ({}), keys = pl.map(q => { const ix = idxOf([q.x, q.y, q.z]); return ix.join(','); });
      keys.forEach(kk => { all[kk] = (all[kk] || 0) + 1; });
      return pl.map((q, n) => { const ix = idxOf([q.x, q.y, q.z]), bi = zs.indexOf(ix[2]); if (bi < 0) return null; const c = cellAt(bi, ix[0], ix[1]), kk = keys[n], m = seen[kk] = (seen[kk] == null ? 0 : seen[kk] + 1);
        return [Math.round(c.x + c.w / 2 + (m - (all[kk] - 1) / 2) * 16), Math.round(low ? c.y + c.h - 9 : c.y + c.h / 2)]; }); };
    paths.forEach((pa, n) => { const mine = n === o.edit && !!ed, pl = pa.places || [], pts = spots(pl), c = pa.col || pcol;
      G.alpha(mine ? 1 : 0.5);
      for (let i = 1; i < pts.length; ++i) { const a = pts[i - 1], b = pts[i]; if (a && b) G.line(a[0], a[1], b[0], b[1], c, mine ? 2 : 1); }
      if (pa.loop != null && pa.loop >= 0 && pa.loop < pl.length - 1) { const a = pts[pts.length - 1], b = pts[pa.loop]; if (a && b) G.dots([a, b], c, 1, 2, 1); }
      pts.forEach((q, i) => { if (!q) return; G.fill(q[0] - 4, q[1] - 4, 9, 9, 'black'); G.fill(q[0] - 3, q[1] - 3, 7, 7, mine && i === sel ? 'amber' : i === 0 ? 'white' : c);
        if (mine && cw >= 40) K.label(id + '.fn' + i, q[0] + 6, q[1], 9, String(i + 1), 'wellText', 'small'); });
      if (pa.live) { const lv = spots([{ x: pa.live[0], y: pa.live[1], z: pa.live[2] }])[0]; if (lv) G.ring(lv[0], lv[1], 6, 'amber', 1); }
      G.alpha(1);
      if (!mine || !pe) return;
      const P = pe;
      pts.forEach((q, i) => { if (!q) return; const pid = id + '.fp' + i;
        K.region(q[0] - 5, q[1] - 5, 11, 11, { id: pid, focus: id, float: true, cursor: 'hand', cmd: P.cmds[1], cmds: P.cmds,
          tip: 'Place ' + (i + 1) + (o.read && (o.read(pl[i].x, pl[i].y, pl[i].z) || {}).label ? ', ' + (/** @type {CubeRead} */ (o.read(pl[i].x, pl[i].y, pl[i].z))).label : '') + '. Drag it, or double-click to take it off',
          down: () => select(i), move: (mx, my) => { const d = K.drag; if (!d || !d.moved) return; const p = under(mx, my), now = pl[i]; if (p && idxOf(p).join() !== idxOf([now.x, now.y, now.z]).join()) P.move(i, p, merge()); },
          dbl: () => { if (pl.length > 1) { P.del(i); select(Math.max(0, i - 1)); } } });
      });
      // the moves from the selected place: an arrow to each place a move goes, a button where it lands
      const from = sel >= 0 ? pts[sel] : null;
      if (from && o.moves) o.moves.forEach((mv, q) => { const to = spots([{ x: mv.to[0], y: mv.to[1], z: mv.to[2] }])[0]; if (!to) return;
        const ix = idxOf(mv.to), bi = zs.indexOf(ix[2]), c = cellAt(bi, ix[0], ix[1]), bw2 = Math.ceil(G.tw(mv.label, 'small')) + 6, bx = c.x + 1, by2 = c.y + 1;
        if (c.w < bw2 + 40 || c.h < 30) return; // (top left: a mark's tag is top right)
        G.dots([from, [bx + bw2 / 2, by2 + 11]], 'amber', 1, 2, 1);
        const bid = id + '.mv' + q, hv = K.isHover(bid); G.fill(bx, by2, bw2, 11, hv ? 'white' : 'amber'); K.label(bid + '.t', bx + 3, by2 + 6, bw2 - 4, mv.label, 'ink', 'small');
        K.region(bx, by2, bw2, 11, { id: bid, float: true, cursor: 'finger', kind: 'button', cmd: mv.cmd, args: mv.args, tip: mv.tip || C().tipOf(mv.cmd, mv.args || {}) || mv.label, click: () => C().exec(mv.cmd, mv.args || {}) }); });
    });
    // a mark that moves (the key's home): a tag in its cell, dragged to another
    (o.marks || []).forEach((m, q) => { const dr = m.drop; if (!dr) return; const ix = idxOf(m.at), bi = zs.indexOf(ix[2]); if (bi < 0) return;
      const c = cellAt(bi, ix[0], ix[1]), mid2 = id + '.mk' + q, tw = Math.ceil(G.tw(m.name, 'small')) + 6, dragging = K.isDrag(mid2) && K.drag && K.drag.moved;
      if (c.w < tw + 4 || c.h < 30) return;
      const tx = dragging ? K.mouse.x - tw / 2 : c.x + c.w - tw - 1, ty = dragging ? K.mouse.y - 5 : c.y + 1;
      G.fill(c.x - 1, c.y - 1, c.w + 2, 1, 'amber'); G.fill(c.x - 1, c.y + c.h, c.w + 2, 1, 'amber');
      G.fill(Math.round(tx), Math.round(ty), tw, 11, 'amber'); K.label(mid2 + '.t', Math.round(tx) + 3, Math.round(ty) + 6, tw - 4, m.name, 'ink', 'small');
      K.region(c.x + c.w - tw - 1, c.y + 1, tw, 11, { id: mid2, focus: id, float: true, cursor: 'hand', cmd: dr.cmd, args: dr.args, tip: dr.tip || ('Drag ' + m.name + ' to another place'),
        up: (mx, my, d) => { if (!d || !d.moved) return; const p = under(mx, my); if (p && idxOf(p).join() !== ix.join()) dr.to(p); } });
    });
  }

  // ======================================================================= RIBBON
  function ribbon() {
    const r = { x: x + 2, y: by + 2, w: w - 4, h: bh - 4 };
    // what it shows: the edited path, else the first path, else where the point has been
    const src = ed || paths[0] || null, mine = !!ed;
    /** @type {CubePlace[]} */
    const pl = src ? src.places : T.slice(-16).map((q, i, a) => ({ x: q.at[0], y: q.at[1], z: q.at[2], time: i ? q.t - a[i - 1].t : 0 }));
    const cum = [0]; for (let i = 1; i < pl.length; ++i) cum.push(cum[i - 1] + Math.max(0, msOf(pl[i])));
    const total = Math.max(1, cum[cum.length - 1]), top = Math.round(r.h * 0.58), lane = r.h - top - 2;
    const tx = (/** @type {number} */ ms) => r.x + 4 + ms / total * (r.w - 9);
    const posAt = (/** @type {number} */ ms) => { if (pl.length < 2) return pl.length ? [pl[0].x, pl[0].y, pl[0].z] : at.slice();
      let i = 1; while (i < pl.length - 1 && cum[i] < ms) ++i; const a0 = pl[i - 1], b0 = pl[i], span = cum[i] - cum[i - 1], f = span > 0 ? clamp((ms - cum[i - 1]) / span, 0, 1) : 1, e = b0.smooth ? f * f * (3 - 2 * f) : f;
      return [a0.x + (b0.x - a0.x) * e, a0.y + (b0.y - a0.y) * e, a0.z + (b0.z - a0.z) * e]; };
    G.fill(r.x, r.y, r.w, top, 'black');
    // what it reads along the way: a wave a column (a ridge in time), or a name a block
    const nC = clamp(Math.floor(r.w / 26), 2, 24), cwid = r.w / nC;
    for (let c = 0; c < nC; ++c) { const ms = (c + 0.5) / nC * total, rd = readAt(posAt(ms)), cx0 = Math.round(r.x + c * cwid);
      if (c) G.fill(cx0, r.y + 2, 1, top - 4, 'wellLine'); // (a column a moment: each its own cycle)
      if (rd && rd.wave) G.waveArt(rd.wave, cx0 + 2, r.y + 3, Math.round(cwid) - 4, top - 6, rd.col || col);
      else if (rd && rd.label) { G.alpha(0.35); G.fill(cx0 + 1, r.y + 2, Math.round(cwid) - 2, top - 4, rd.col || col); G.alpha(1); if (cwid >= 20) K.elide(id + '.rb' + c, cx0 + 2, r.y + top / 2, Math.round(cwid) - 4, rd.label, 'white', 'small', 'center'); } }
    // X, Y and Z along the way, under it
    const ly0 = r.y + top + 2;
    G.fill(r.x, ly0, r.w, lane, 'well2');
    const N = Math.max(8, Math.round(r.w / 2));
    [0, 1, 2].forEach(a => { if (dims[a] <= 1 && a) return; const pts = []; for (let i = 0; i <= N; ++i) { const ms = i / N * total, p = posAt(ms); pts.push([tx(ms), ly0 + lane - 2 - p[a] / 127 * (lane - 4)]); }
      G.poly(pts, a === 0 ? col : a === 1 ? pcol : 'wellText', 1); });
    if (r.w >= 90 && lane >= 20) [0, 1, 2].forEach(a => { if (dims[a] <= 1 && a) return; K.elide(id + '.rl' + a, r.x + 2 + a * 10, ly0 + 6, 9, axes[a].slice(0, 1), a === 0 ? col : a === 1 ? pcol : 'wellText', 'small'); });
    if (pl.length < 2) return;
    // the loop and release points; the places, each a handle that drags its time
    if (src && src.loop != null && src.loop >= 0 && src.loop < pl.length) { const lx = Math.round(tx(cum[src.loop])); G.fill(lx, r.y, 1, r.h, 'amber'); G.fill(lx, r.y, 5, 1, 'amber'); }
    if (src && src.rel != null && src.rel >= 0 && src.rel < pl.length) { const lx = Math.round(tx(cum[src.rel])); G.dots([[lx, r.y], [lx, r.y + r.h]], 'amber', 1, 2, 1); }
    pl.forEach((q, i) => { const px = Math.round(tx(cum[i])); G.alpha(0.5); G.fill(px, r.y, 1, top, 'wellLine2'); G.alpha(1);
      G.fill(px - 2, ly0 + lane - 7, 5, 5, mine && i === sel ? 'amber' : i ? pcol : 'white');
      if (!mine || !pe || !pe.time || !i) return;
      const hid = id + '.rt' + i, P = pe, PT = pe.time;
      K.region(px - 4, ly0 + lane - 9, 9, 9, { id: hid, focus: id, float: true, cursor: 'ew', cmd: P.cmds[1], tip: 'Place ' + (i + 1) + ', ' + Math.round(msOf(q)) + ' ms after the one before. Drag to change when',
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
    if (side >= 44) { axisName(id + '.torus.a', a, c0.x + c0.w - 30, c0.y + c0.h - 7, 28, c0); axisName(id + '.torus.b', b, c0.x + 2, c0.y + 7, 28, c0); }
  }
}));
// the places a point passed (the screen's trail), the time between each: at most sixteen, evenly taken
/** @param {{ at: number[], t: number }[]} T @returns {CubePlace[]} */
function retrace(T) {
  const n = T.length; if (n < 2) return [];
  const take = Math.min(16, n), idx = Array.from({ length: take }, (_, i) => Math.round(i * (n - 1) / (take - 1)));
  return idx.map((k, i) => ({ x: Math.round(T[k].at[0]), y: Math.round(T[k].at[1]), z: Math.round(T[k].at[2]), time: i ? Math.max(20, Math.round(T[k].t - T[idx[i - 1]].t)) : 0 }));
}
K.cube.VIEWS = VIEWS;
K.cube.NAMES = NAMES;
K.cube.viewsOf = viewsOf;
K.cube.viewOf = viewOf;
K.cube.state = id => ST[id];
K.cube.light = light;
K.cube.lattice = lattice;
K.cube.retrace = id => retrace(ST[id] ? ST[id].trail : []);
})();
