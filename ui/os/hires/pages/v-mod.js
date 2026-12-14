// STELLATE 88 page: MOD. Four LFOs (their shapes drawn; bars, no knobs), the mod envelope, and the mod matrix: up to
// thirty-two routes from a source to a destination, listed by what they move (Paul: "clustered by voice": each operator,
// A B C D, then the whole voice, the filter, the amp, the envelopes, the LFOs, the DAC, the singer, the track's strip,
// the inserts: M.DEST_GROUPS), a + for each group to add a route there. Everything continuous is a destination
// (section 15, M.DESTS): a route's destination is picked as a group, then a parameter in it. The selected track's
// sound (on a drum track, the selected pad's).
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, D = window.S88D, V = window.S88V, U = V.U, C = window.S88C, O = window.S88Ops;
V.add({ key: 'mod', name: 'MOD', icon: 'pMod', tip: 'LFOs, mod envelope and mod matrix', draw });
const App = window.S88App, { GROUPS, groupOf, groupDests, assigned, dstId, SRC_SHORT, GSHORT, NL, NR, stepsOf, divOf, unitOf } = App.modLo; // (os/app/mod.js)
/** @param {Rect} r */
function draw(r) {
  const pt = V.patch();
  const c = /** @type {any} */ (V.header(r, 'MOD', 'pMod', { col: G.tc(U.track, 'd'), actions: [{ id: 'md.init', cmd: 'mod.init', w: 90 }] }));
  K.elide('md.p', c.hx, r.y + 13, Math.min(300, c.hw), pt.name + (V.drum() ? ' · PAD ' + (U.pad + 1) : ''), 'white');
  // a CUBE LFO has five rows more (its set, and its cube: where it stands in it): the panels grow by the most
  const more = Math.max(0, ...(pt.lfo || []).slice(0, NL()).map((_, k) => C.can('lfo.pos', { k }) ? 5 : 0));
  const n = NL(), cs = K.cols(c.x + 6, c.w - 12, Array(n).fill('1fr').concat(['1.15fr']), 6), ph = 190 + more * 20;
  for (let k = 0; k < n; ++k) lfo(pt, k, cs[k][0], c.y, cs[k][1], ph);
  const er = K.panel(cs[n][0], c.y, cs[n][1], ph, 'MOD ENVELOPE', { icon: 'pMod', own: 't3' });
  V.envBox(pt.menv, 'md.env', er.x, er.y, er.w, er.h - 4, 't3', 'menv');
  const prh = 50;
  paths(pt, c.x + 6, c.y + ph + 6, c.w - 12, prh);
  matrix(pt, c.x + 6, c.y + ph + prh + 12, c.w - 12, c.h - ph - prh - 16);
}
// the sound's paths, sources as the LFOs are: each a chip with its cube, the path drawn through it and where a note has
// it now; drag one onto a control and PATH n X moves it, onto a cube oscillator's cube and the whole point walks it
/** @param {Patch} pt @param {number} x @param {number} y @param {number} w @param {number} h */
function paths(pt, x, y, w, h) {
  const ps = /** @type {SoundPath[]} */ (/** @type {any} */ (pt).paths || []), t = U.track, live = (M.pathPos && M.pathPos[t]) || [];
  const r = K.panel(x, y, w, h, 'PATHS' + (ps.length ? ' · ' + ps.length + ' OF ' + M.NUM_PATHS : ''), { icon: 'cube16', own: 't3', right: 90 });
  K.button('md.addpath', x + w - 86, y + 2, 82, 14, { cmd: 'path.add', label: 'ADD PATH', icon: 'plus', iconSize: 12, font: 'small', flat: true, face: 'faceLo', inkOff: 'white' });
  if (!ps.length) { K.elide('md.nopath', r.x + 4, r.y + 10, r.w - 8, 'A point that moves through a cube by itself. ADD PATH, or on SOUND expand a cube and draw one through it.', 'g4', 'small'); return; }
  const used = new Set((pt.mod || []).filter(m => m.amt && m.dst && m.dst !== 'OFF').map(m => m.src)), cw = Math.min(200, Math.floor((r.w - 6 * (ps.length - 1)) / Math.max(1, ps.length)));
  ps.forEach((p, n) => { const pl = p.places || [], drives = (pt.ops || []).map((o, k) => (o.drive | 0) === n + 1 ? 'ABCD'[k] : '').filter(Boolean), lv = live[n];
    const on = drives.length > 0 || [0, 1, 2].some(a => used.has(M.PATH_SRC(n, a)));
    K.source('md.path' + n, r.x + n * (cw + 6), r.y, cw, r.h - 2, { label: 'PATH ' + (n + 1) + ' · ' + pl.length + (pl.length === 1 ? ' PLACE' : ' PLACES') + (drives.length ? ' · ' + drives.join(' ') : ''), picW: Math.min(30, r.h),
      pic: (gx, gy, gw, gh) => K.cube('md.path' + n + '.c', gx, gy, Math.min(gw, gh), gh, { dims: [2, 2, 2], col: 't3', paths: [{ places: pl, loop: p.loop, rel: p.rel, col: 'white' }], live: lv ? [lv[0], lv[1], lv[2]] : null }),
      on, cmds: ['mod.modulate', 'op.value'], tip: 'Path ' + (n + 1) + ': drag it onto a control and its X moves it, or onto a cube oscillator\'s cube and its point walks the path',
      drop: dest => { const m = /^OP ([A-D]) TABLE [XYZ]$/.exec(String(dest.id || ''));
        if (m) C.exec('op.value', { k: 'ABCD'.indexOf(m[1]), key: 'drive', value: n + 1 });
        else C.exec('mod.modulate', { dst: dest.id, t: dest.t != null ? dest.t : t, src: M.PATH_SRC(n, 0), stay: true }); } }); });
}
// who reads LFO k (a dot on its title when a route does)
const readers = (/** @type {Patch} */ pt, /** @type {number} */ k) => (pt.mod || []).filter(m => m.amt && dstId(m) !== 'OFF' && m.src === M.MOD_SRCS.indexOf('LFO ' + (k + 1))).length;
/** @param {Patch} pt @param {number} k @param {number} x @param {number} y @param {number} w @param {number} h */
function lfo(pt, k, x, y, w, h) {
  const L = (pt.lfo || [])[k] || M.lfo(), used = readers(pt, k);
  const r = K.panel(x, y, w, h, 'LFO ' + (k + 1) + (used ? ' · ' + used + (used > 1 ? ' ROUTES' : ' ROUTE') : ''), { col: used ? 't3' : 'g3', icon: 'pMod', own: 't3' });
  const gh = 30, A = { k }, drawn = (L.shape | 0) === 11;
  if (drawn) V.lfoStepsBox('md.lfo' + k + '.draw', L, k, r.x, r.y, r.w, gh, used ? 't3' : 'g6');
  else V.lfoPic(L, r.x, r.y, r.w, gh, used ? 't3' : 'g6', 'md.lfo' + k + '.g', 'Two cycles of LFO ' + (k + 1));
  const rh = 20; let yy = r.y + gh + 5;
  K.pick('md.l' + k + '.shape', r.x, yy, r.w, 18, /** @type {PickOpts} */ (Object.assign(C.bind('lfo.shape', A, { lw: 42 }), { cols: 2, short: (/** @type {number} */ v) => (M.LFO_SHAPES[v] || '').replace('SMOOTH RANDOM', 'SMOOTH RND') }))); yy += rh;
  if ((L.shape | 0) === 13) { // CUBE: the set it reads, and where it stands in it (a bar with its picture, moving: docs/HIG.md 9)
    K.pick('md.l' + k + '.table', r.x, yy, r.w, 18, /** @type {PickOpts} */ (Object.assign(C.bind('lfo.table', A, { lw: 42 }), { cols: 3, menuW: 420 }))); yy += rh;
    K.cube('md.l' + k + '.cube', r.x, yy, r.w, 4 * rh - 2, V.lfoCube(L, k, true)); yy += 4 * rh; // (its set as a cube, the point where it stands: drag it)
  }
  K.pick('md.l' + k + '.sync', r.x, yy, r.w, 18, /** @type {PickOpts} */ (Object.assign(C.bind('lfo.sync', A, { lw: 42 }), { cols: 3, menuW: 210 }))); yy += rh;
  if (!divOf(L)) K.slider('md.l' + k + '.rate', r.x, yy, r.w, 18, /** @type {SliderOpts} */ (C.bind('lfo.rate', A, { lw: 42, vw: 28 })));
  else K.label('md.l' + k + '.rl', r.x + 4, yy + 9, r.w - 8, 'RATE: ' + D.LFO_DIVS[divOf(L)], 'g4', 'small');
  yy += rh;
  K.slider('md.l' + k + '.delay', r.x, yy, r.w, 18, /** @type {SliderOpts} */ (C.bind('lfo.delay', A, { lw: 42, vw: 40 }))); yy += rh;
  const glides = [11, 12].includes(L.shape | 0), hw = r.w / 2 - 2;
  K.slider('md.l' + k + '.depth', r.x, yy, glides ? hw : r.w, 18, /** @type {SliderOpts} */ (C.bind('lfo.depth', A, { lw: 42, vw: 30 })));
  if (glides) K.slider('md.l' + k + '.glide', r.x + hw + 4, yy, hw, 18, /** @type {SliderOpts} */ (C.bind('lfo.glide', A, { lw: 40, vw: 30 })));
  yy += rh;
  const third = (r.w - 8) / 3;
  if (drawn) { // KEY, UNI, and how many steps to draw
    K.button('md.l' + k + '.retrig', r.x, yy, third, 18, { cmd: 'lfo.retrig', args: A, label: 'KEY' });
    K.button('md.l' + k + '.uni', r.x + third + 4, yy, third, 18, { cmd: 'lfo.uni', args: A });
    const n32 = stepsOf(L).length === 32;
    K.button('md.l' + k + '.steps', r.x + 2 * third + 8, yy, third, 18, { cmd: 'lfo.steps', args: { k, n: n32 ? 16 : 32 }, label: n32 ? '32' : '16', on: n32, tip: n32 ? 'Draw sixteen steps' : 'Draw thirty-two steps' });
  } else {
    K.button('md.l' + k + '.retrig', r.x, yy, r.w / 2 - 2, 18, { cmd: 'lfo.retrig', args: A });
    K.button('md.l' + k + '.uni', r.x + r.w / 2 + 2, yy, r.w / 2 - 2, 18, { cmd: 'lfo.uni', args: A });
  }
}
// an LFO's picture: two cycles, the random shapes as their stepped random line from a fixed seed (section 31)
/** @param {LfoShape} L @param {number} x @param {number} y @param {number} w @param {number} h @param {Colour} col @param {string} [id] @param {string} [tip] */
V.lfoPic = (L, x, y, w, h, col, id, tip) => {
  G.well(x, y, w, h, 'well'); G.fill(x, y + Math.floor(h / 2), w, 1, 'wellLine2');
  /** @type {number[]} */ let vs = []; try { vs = M.lfoPicture ? M.lfoPicture(L, 2, 80) : []; } catch (e) { vs = []; }
  const pts = vs.map((v, i) => [Math.round(x + 3 + i / 80 * (w - 6)), Math.round(y + h / 2 - Math.max(-1, Math.min(1, v)) * (h / 2 - 4))]);
  if (pts.length) G.poly(pts, col, 2);
  if (id) K.region(x, y, w, h, { id, tip });
};
// DRAWN's steps, drawn: a bar a step about the middle; drag across them to draw (one undo step a drag)
/** @param {string} id @param {Lfo} L @param {number} k @param {number} x @param {number} y @param {number} w @param {number} h @param {Colour} col */
V.lfoStepsBox = (id, L, k, x, y, w, h, col) => {
  const st = stepsOf(L), n = st.length, bw = (w - 4) / n, mid = y + Math.floor(h / 2);
  G.well(x, y, w, h, 'well'); G.fill(x, mid, w, 1, 'wellLine2');
  for (let i = 0; i < n; ++i) { const v = st[i] / 100, bh = Math.round(Math.abs(v) * (h / 2 - 3)), bx = Math.round(x + 2 + i * bw); G.fill(bx, v >= 0 ? mid - bh : mid + 1, Math.max(1, Math.round(bw) - 1), Math.max(1, bh), col); }
  const at = (/** @type {number} */ mx, /** @type {number} */ my) => ({ k, i: Math.max(0, Math.min(n - 1, Math.floor((mx - x - 2) / bw))), value: Math.max(-100, Math.min(100, Math.round((mid - my) / (h / 2 - 3) * 100))) });
  const set = (/** @type {number} */ mx, /** @type {number} */ my) => C.exec('lfo.step', at(mx, my), { merge: 'lfodraw:' + (K.drag ? K.drag.t0 : 0) });
  K.region(x, y, w, h, { id, cmd: 'lfo.step', cursor: 'pencil', tip: C.tipOf('lfo.step', { k, i: 0 }), down: set, move: set });
};
// the matrix: a column of groups (each a header with its + and its routes), flowing into a second column
// the matrix over the panel's whole width: a card for each group (its header, its +, its routes), OP A..D across the
// top as four columns (as the operators on SOUND), the other groups below, each into the shortest column
/** @param {Patch} pt @param {number} x @param {number} y @param {number} w @param {number} h */
function matrix(pt, x, y, w, h) {
  const used = (pt.mod || []).filter(assigned).length;
  const r = K.panel(x, y, w, h, used ? 'ROUTES · ' + used + ' OF ' + NR() : 'ROUTES', { icon: 'link', own: 't3', right: 110 });
  const gs = GROUPS(), mod = pt.mod || [];
  // one way to add, to any group (docs/HIG.md 8: a group with no route is not drawn; a group with one has its own +)
  K.menuButton('md.addroute', x + w - 106, y + 2, 100, 14, { cmd: 'menu.modAdd', label: 'ADD ROUTE', icon: 'plus', iconSize: 12, font: 'small', menuW: 200, cols: 2, items: () => gs.map((/** @type {ModGroup} */ g, /** @type {number} */ gi) => ({ cmd: 'mod.add', args: { g: gi }, label: g.name, icon: null })) });
  if (!used) { K.label('md.none', r.x + 6, r.y + 14, r.w - 12, 'Nothing moves yet. ADD ROUTE here, or on SOUND drag an LFO onto a control, or right-click one and MODULATE.', 'g4'); return; }
  const byGroup = gs.map(() => /** @type {number[]} */ ([])), /** @type {number[]} */ loose = [];
  mod.forEach((m, k) => { if (!assigned(m)) return; const g = groupOf(m); (g >= 0 ? byGroup[g] : loose).push(k); });
  // laid out first (each group a header and its routes, down a column; OP A..D one a column, the rest each into the
  // shortest), then drawn from the scroll down: what does not fit scrolls (a bar at the right, the wheel over it)
  /** @type {{ c: number, y: number, h: number, draw: (X: number, Y: number, W: number) => void }[]} */
  const items = [];
  const ncol = 4, gap = 8, hh = 16, rh = RH(), cg = 4, colY = Array(ncol).fill(0);
  const shortest = () => { let c = 0; for (let i = 1; i < ncol; ++i) if (colY[i] < colY[c]) c = i; return c; };
  const group = (/** @type {number} */ gi, /** @type {number} */ c) => {
    const ks = gi < 0 ? loose : byGroup[gi];
    items.push({ c, y: colY[c], h: hh, draw: (X, Y, W) => header(gi, X, Y, W, ks.length) }); colY[c] += hh;
    ks.forEach((/** @type {number} */ k) => { items.push({ c, y: colY[c], h: rh, draw: (X, Y, W) => route(mod[k], k, X, Y, W) }); colY[c] += rh; });
    colY[c] += cg;
  };
  gs.forEach((/** @type {ModGroup} */ g, /** @type {number} */ gi) => { if (byGroup[gi].length) group(gi, shortest()); });
  if (loose.length) group(-1, shortest());
  const total = Math.max(...colY), more = total > r.h, SB = K.SB(), iw = r.w - (more ? SB + 4 : 0);
  const cw = (iw - gap * (ncol - 1)) / ncol, X = (/** @type {number} */ c) => r.x + c * (cw + gap);
  const off = U.modScroll = more ? Host.clamp(U.modScroll | 0, 0, total - r.h) : 0;
  for (const it of items) { const Y = r.y + it.y - off; if (Y >= r.y && Y + it.h <= r.y + r.h) it.draw(X(it.c), Y, cw); }
  if (more) K.scrollbar('md.sb', r.x + r.w - SB, r.y, SB, r.h, { pos: off, view: r.h, total, step: rh, notch: rh, tip: 'Scroll the routes', set: v => { U.modScroll = v; }, area: { x: r.x, y: r.y, w: iw, h: r.h } });
}
/** @param {number} gi @param {number} x @param {number} y @param {number} w */
function cont(gi, x, y, w) { // a group going on in another column
  const g = GROUPS()[gi];
  G.fill(x, y + 1, w, 14, 'g11');
  K.label('md.gc' + gi, x + 5, y + 8, w - 10, (gi < 0 ? 'NOT ROUTED' : g.name) + ' (ON)', 'white', 'small');
}
/** @param {number} gi @param {number} x @param {number} y @param {number} w @param {number} n */
function header(gi, x, y, w, n) {
  const g = GROUPS()[gi];
  G.fill(x, y + 1, w, 14, n ? 'g11' : 'g12');
  K.label('md.gh' + gi, x + 5, y + 8, w - 40, gi < 0 ? 'NOT ROUTED' : g.name, n ? 'white' : 'g5', 'small');
  if (gi >= 0) K.button('md.add' + gi, x + w - 28, y + 1, 28, 14, { cmd: 'mod.add', args: { g: gi }, icon: 'plus', iconSize: 12, label: '' });
}
// a route, two lines: its source to its parameter; its group, its amount, its remove
// (three lines: the amount its own, the route's whole width; LO-RES two, as it was)
const RH = () => G.mode === 'lores' ? 38 : 56;
/** @param {Route} m @param {number} k @param {number} x @param {number} y @param {number} w */
function route(m, k, x, y, w) {
  const A = { k }, on = m.src && dstId(m) !== 'OFF' && m.amt, id = dstId(m), gi = groupOf(m), ds = gi >= 0 ? groupDests(gi) : [], lo = G.mode === 'lores', hh = RH() - 2;
  G.fill(x, y + 1, w, hh, on ? 'g13' : 'g12');
  if (U.modFocus === k) K.selFrame(x, y + 1, w, hh); // (the route a MODULATE just made)
  K.label('md.mn' + k, x + 3, y + 10, 14, String(k + 1), 'g5', 'small');
  const c1 = K.cols(x + 17, w - 19, ['1fr', 10, '1.3fr'], 3), c2 = K.cols(x + 17, w - 19, lo ? ['0.6fr', '0.8fr', '1.3fr', 16] : ['1fr', '1fr', 16], 3), y1 = y + 2, y2 = y + 20;
  K.pick('md.src' + k, c1[0][0], y1, c1[0][1], 14, Object.assign(C.bind('mod.src', A), { label: undefined, cols: 2, short: (/** @type {number} */ v) => SRC_SHORT[v] || '' }));
  G.icon('right', c1[1][0] - 1, y1 + 2, 'g4');
  K.pick('md.dst' + k, c1[2][0], y1, c1[2][1], 14, { cmd: 'mod.dst', args: A, tip: C.tipOf('mod.dst', Object.assign({ value: id }, A)), opts: ds.map((/** @type {string} */ x) => V.destLabel(x, null, true)), get: () => ds.indexOf(id),
    set: i => C.exec('mod.dst', { k, value: ds[i] }), cols: ds.length > 12 ? 3 : 2, none: '—', menuW: 170, short: i => (M.destShort(ds[i] || '') || '').replace('SAMPLE ', '').slice(0, 6) });
  K.pick('md.grp' + k, c2[0][0], y2, c2[0][1], 14, { cmd: 'mod.group', args: A, tip: C.tipOf('mod.group', A), opts: GROUPS().map((/** @type {ModGroup} */ g) => GSHORT[g.id] || g.id), get: () => gi, set: i => C.exec('mod.group', { k, value: i }), cols: 2, none: '—', menuW: 120, short: i => (GSHORT[(GROUPS()[i] || {}).id] || '').slice(0, 4) });
  K.pick('md.via' + k, c2[1][0], y2, c2[1][1], 14, Object.assign(C.bind('mod.via', A), { label: undefined, cols: 2, none: '—', short: (/** @type {number} */ v) => v ? 'x' + (SRC_SHORT[v] || '') : 'x1' }));
  const amt = lo ? [c2[2][0], y2, c2[2][1]] : [x + 17, y + 38, w - 20];
  K.slider('md.amt' + k, amt[0], amt[1], amt[2], 14, Object.assign(C.bind('mod.amt', A, { lw: 0, vw: 50, label: undefined }), V.amtBind(m, k)));
  const rm = c2[lo ? 3 : 2];
  K.button('md.rm' + k, rm[0], y2 + 1, rm[1], 14, { cmd: 'mod.remove', args: A, icon: 'trash', iconSize: 12, label: '' });
}

// ======================================================================= MODULATE and AUTOMATE: the right-click (the commands are os/app/mod.js's)
// a route's amount slider in its unit: get, set, range, step and format over the song's amount (section 31)
/** @param {Route} m @param {number} k @returns {AmtBinding} */
V.amtBind = (m, k) => { const u = unitOf(m); return { get: () => u.show(m.amt), set: v => C.exec('mod.amt', { k, value: u.unshow(v) }), min: u.min, max: u.max, def: 0, step: u.step, fmt: u.fmt }; };
K.destHook = {
  routes: dest => App.routesTo(/** @type {ModDest} */ (dest)).map((/** @type {[Route, number]} */ [m, k]) => M.MOD_SRCS[m.src] + ' ' + V.routeAmountText(m) + ' (route ' + (k + 1) + ')'),
  menu: (dest, x, y) => V.destMenu(dest, x, y, []),
};
// the menu a right-click opens on a destination: MODULATE, AUTOMATE (and what the control adds of its own)
/** @param {RouteDest} dest @param {number} x @param {number} y @param {MenuItem[]} extra */
V.destMenu = (dest, x, y, extra) => {
  /** @type {MenuItem[]} */ const items = extra.concat([{ cmd: 'mod.modulate', args: { dst: dest.id, t: dest.t } }, { cmd: 'lane.automate', args: { dst: dest.id, t: dest.t } }]);
  C.exec('menu.dest', { open: () => K.openMenu('dest.menu', x, y, 240, items.map(it => it.sep ? it : Object.assign(C.itemOpts(/** @type {string} */ (it.cmd), it.args), it)), -1, i => { const it = items[i]; if (it && it.cmd) C.exec(it.cmd, it.args); }, null, 'menu.dest') });
};
})();
