// STELLATE 88 page: CUBE (its key, table, kept for saved state and the tests). Wave sets as cubes you can see and
// build: the frames in a strip; a frame drawn with the mouse or built from harmonics (DRAW); the set as a waterfall
// in 3D with the in-between waves faint, so the interpolation shows; the set as a cube (K.cube, docs/CUBE.md) seen
// every way at once, WIRE, FRAMES, SLICES and RIBBON, with the operator's point, its paths and AUTOMORPH's legs as a
// path, each drawn and edited in place; a layer at a time (GRID); and a GALLERY of ready cubes, each drawn live and
// played with a click. GENERATE makes a set from a script of the cube library, or resamples the sound. Drawn sets
// live in song.tables. Paul: "I want to see a wavetable moving and see it in 3d and understand how it interpolates
// ... a 3D wavetable cube -- X, Y, and Z -- that I can rotate."
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, D = window.S88D, V = window.S88V, U = V.U, C = window.S88C, O = window.S88Ops, Doc = window.S88Doc;
const { clamp, TOOLS, SHAPES, VIEWS, LOOPS, T, sets, curOp, isTableOp, dimsOf, isCube, axesOf, axisName, fIndex, fCoord, editable, corners, waveAt, basePos, stagePoint, fromXYZ, pathOf, isAuto, curSet, playsSet, morphOf, paint, build, pickInCube, trail: tableTrail } = window.S88App.tableParts; // (os/app/table.js)
// (no tab: TABLE opens from a TABLE operator on SOUND, or a track's cube on ARRANGE; SOUND is its parent, back is Esc)
V.add({ key: 'table', name: 'CUBE', icon: 'pTable', parent: 'sound', tip: 'Build wave cubes, see them every way at once, draw paths through them, and try ready ones', draw });
 // the store's (ui/os/core/state.js): set, frame, view, tool, rotation, aiming


// where the operator is now: the engine says (status tablePos), else the morph played here
/** @param {Operator} op @param {number[]} d @returns {number[]} */
function livePos(op, d) {
  const st = M.status && M.status.tablePos && M.status.tablePos[U.track];
  if (Array.isArray(st) && st.length >= 1) {
    const frac = st.every(v => v >= 0 && v <= 1) && st.some(v => v % 1 !== 0);
    return [0, 1, 2].map(a => (frac ? (st[a] || 0) : (st[a] || 0) / 127) * (d[a] - 1));
  }
  const p = pathOf(op, d);
  if (!p || !op.morph.on) return basePos(op, d);
  const total = p.ms.reduce((a, b) => a + b, 0), loop = op.morph.loop || 0, now = K.now();
  let t;
  if (loop === 2) { const ph = now % (2 * total); t = ph < total ? ph : 2 * total - ph; }
  else if (loop === 1) t = now % total;
  else t = Math.min(total, now % (total + 1200)); // ONCE: run, rest at the end, again (so you can watch it)
  let at = 0;
  for (let k = 0; k < p.ms.length; ++k) { if (t <= at + p.ms[k]) { const u = (t - at) / p.ms[k]; return [0, 1, 2].map(a => p.pts[k][a] + (p.pts[k + 1][a] - p.pts[k][a]) * u); } at += p.ms[k]; }
  return p.pts[p.pts.length - 1];
}

/** @param {number} f @param {number} x @param {number} y */
function frameMenu(f, x, y) {
  const items = [{ cmd: 'table.drawFrame', args: { f } }, { cmd: 'table.morphTo', args: { f } }, { cmd: 'table.playFrom', args: { f } }];
  C.exec('menu.frame', { open: () => K.openMenu('tb.fmenu', x, y, 170, items.map(it => Object.assign(C.itemOpts(it.cmd, it.args), it)), -1, i => C.exec(items[i].cmd, items[i].args), null, 'menu.frame') });
}
// a frame's region: select (or aim), and its menu on a right click
/** @param {string} id @param {number} f @param {number} x @param {number} y @param {number} w @param {number} h @param {string} tip */
function frameHit(id, f, x, y, w, h, tip) {
  K.region(x, y, w, h, { id, cursor: T.aim ? 'bullseye' : 'finger', cmds: ['table.frame', 'table.aimAt', 'menu.frame'], tip: T.aim ? 'Morph to frame ' + (f + 1) : tip,
    down: (mx, my, e) => { if (e && e.button === 2) { K.drag = null; frameMenu(f, mx, my); } },
    click: () => C.exec(T.aim ? 'table.aimAt' : 'table.frame', { f }), hwheel: px => { if (framesBar) framesBar.hwheel(px); } });
}
/** @type {ScrollbarHandle | null} */
let framesBar = null; // the strip's scroll bar, when its frames take more than a page (a trackpad on a frame moves it)
// the path drawn over any view: dotted, a time on each leg you drag to change it
/** @param {Operator} op @param {number[]} d @param {(p: number[]) => number[]} toXY @param {string} idp @param {Rect} [clipR] @param {boolean} [noTimes] */
function drawPath(op, d, toXY, idp, clipR, noTimes) {
  if (!op.morph?.on && !T.aim) return;
  const p = pathOf(op, d); if (!p) return;
  const on = op.morph.on, xy = p.pts.map(toXY);
  G.dots(xy, on ? 'amber' : 'wellDim', 2, 2, 1);
  xy.forEach(([px, py], k) => { G.fill(px - 2, py - 2, 5, 5, k === 0 ? 'white' : on ? 'amber' : 'wellDim'); G.frame(px - 3, py - 3, 7, 7, 'black'); });
  if (noTimes) return; // (LO-RES's GRID: the legs' times are on MORPH, finger-sized)
  p.ms.forEach((ms, k) => {
    const st = op.morph.stages[k], [ax, ay] = xy[k], [bx, by] = xy[k + 1], s = st.sync ? D.SYNCS[st.sync] : K.ms(st.time || 0);
    const tw = Math.ceil(G.tw(s, 'small')) + 6, lx = Math.round((ax + bx) / 2 - tw / 2), ly = Math.round((ay + by) / 2 - 12);
    if (clipR && (lx < clipR.x || lx + tw > clipR.x + clipR.w || ly < clipR.y || ly + 10 > clipR.y + clipR.h)) return;
    G.fill(lx, ly, tw, 10, on ? 'amber' : 'g8'); G.frame(lx - 1, ly - 1, tw + 2, 12, 'black');
    K.label(idp + '.tl' + k, lx + 3, ly + 5, tw - 4, s, 'ink', 'small');
    K.region(lx - 1, ly - 1, tw + 2, 12, { id: idp + '.leg' + k, float: true, cursor: 'ew', cmd: 'morph.leg', tip: 'Leg ' + (k + 1) + ': ' + s + '. Drag across to change its time',
      move: (mx, my, dx) => { const dd = /** @type {KitDrag} */ (K.drag); dd.acc += dx; const steps = Math.trunc(dd.acc / 4); if (!steps) return; dd.acc -= steps * 4; C.exec('morph.leg', { k, steps }, { merge: 'drag:' + dd.t0 }); } });
  });
}


 // (what a song's own set may hold: the kernel's schema)
 

// ======================================================================= the page
/** @param {Rect} r */
function draw(r) {
  const s = M.song, all = sets(); T.set = clamp(T.set, 0, all.length - 1);
  let set = all[T.set]; if (!set) return;
  T.frame = clamp(T.frame, 0, set.frames.length - 1);
  const d = dimsOf(set), op = curOp(), useOk = isTableOp(op), plays = useOk && op.table === set.name;
  // the header: back to SOUND (its parent), the four views as tabs, the set's own actions, then HEAR and USE. The set
  // shown, and a drawn set's name, in the strip between. (RESAMPLE TO CUBE's home is SAMPLE.)
  const c = V.header(r, 'CUBE', 'pTable', { col: G.tc(U.track, 'd'), back: 'sound',
    views: VIEWS.map((vw, v) => ({ id: 'tb.view.' + v, cmd: 'table.view', args: { v }, label: vw.label, icon: vw.icon, iconSize: 16 })),
    actions: [{ id: 'tb.gen', cmd: 'menu.cubeMake', label: 'GENERATE', icon: 'plus', w: 92, menuW: 220, menu: () => genItems() }, { id: 'tb.new', cmd: 'table.new', label: '' }, { id: 'tb.copy', cmd: 'table.copy', label: '' }, !set.rom && { id: 'tb.del', cmd: 'table.delete', label: '' },
      { id: 'tb.hear', cmd: 'sound.audition', label: 'AUDITION', hold: (/** @type {boolean} */ on) => C.exec('sound.audition', { on }), on: !!U.drv.held },
      { id: 'tb.use', cmd: 'table.use', icon: 'link', label: plays ? 'PLAYING ON ' + 'ABCD'[U.op] : 'PLAY ON ' + 'ABCD'[U.op], on: plays }] });
  const hy = r.y + 4, nameW = !set.rom && c.hw >= 240 ? 110 : 0, setW = Math.min(186, c.hw - (nameW ? nameW + 4 : 0));
  K.owner(G.TRACK[U.track % 8]); // (outside the panels: the track's)
  if (setW >= 80) K.pick('tb.set', c.hx, hy, setW, K.H, { cmd: 'table.set', label: 'SET', lc: 'g11', opts: all.map(x => ({ label: x.name, icon: x.rom ? 'oTABLE' : 'pencil' })), get: () => T.set, set: v => C.exec('table.set', { value: v }), tip: C.tipOf('table.set') });
  if (nameW) K.textField('tb.name', c.hx + setW + 4, hy, nameW, K.H, { cmd: 'table.rename', get: () => /** @type {{ name: string }} */ (set.user).name, /* (a drawn set's: the song's) */ set: v => C.exec('table.rename', { value: v }), max: 10, elide: true, tip: C.tipOf('table.rename') });
  if (T.view === 4) { gallery(c.x + 6, c.y, c.w - 12, c.h - 6); K.owner(null); return; } // (the gallery: the page's width, no strip)
  const live = useOk && plays ? livePos(op, d) : [T.frame % d[0], 0, 0];
  // ---- the strip of frames
  const sh = strip(set, d, op, plays, live, c.x + 6, c.y, c.w - 12, 52);
  // ---- the left: the view and its tools (DRAW's brushes, the CUBE's SQUARE ON); the right: the operator's position and the automorph
  const rw = 252, lx = c.x + 6, lw = c.w - 12 - rw - 10, ty = c.y + sh + 8, tools = T.view === 0, vy = ty + (tools ? K.ROW + 2 : 0), vh = c.y + c.h - 6 - vy;
  if (T.view === 0) {
    const tb = K.flow(lx, ty, 4);
    const tx = tb.take(84); TOOLS.forEach((tl, v) => K.button('tb.tool.' + v, tx + v * 28, ty, 26, K.H, { cmd: 'table.tool', args: { v }, label: '', iconSize: 16 }));
    K.menuButton('tb.shape', tb.take(100) + 2, ty, 96, K.H, { cmd: 'menu.tableShape', icon: 'plus', label: 'NEW WAVE', menuW: 150, items: () => Object.keys(SHAPES).map(n => ({ cmd: 'table.shape', args: { name: n } })) });
    tb.take(4);
    for (const lab of ['NORM', 'INV', 'REV']) K.button('tb.op' + lab, tb.take(46), ty, 46, K.H, { cmd: 'table.frameOp', args: { kind: lab }, label: lab, icon: null });
    drawView(set, lx, vy, lw, vh - 84);
    harmonics(set, lx, vy + vh - 78, lw, 78);
  } else if (T.view === 1) waterfall(set, d, op, plays, live, lx, vy, lw, vh);
  else if (T.view === 3) grid(set, d, op, plays, live, lx, vy, lw, vh);
  else allViews(set, d, op, plays, lx, ty, lw, c.y + c.h - 6 - ty); // (the cube, every way at once)
  const ph = position(set, d, op, plays, live, lx + lw + 10, ty, rw);
  if (plays) automorph(set, d, op, plays, lx + lw + 10, ty + ph + 8, rw, c.y + c.h - 6 - (ty + ph + 8)); // (nothing to aim until the operator plays this set)
  K.owner(null);
}

// GENERATE: a set made by a script of the cube library (then played), a cube of the first eight frames, the sound resampled
/** @returns {MenuItem[]} */
const genItems = () => /** @type {MenuItem[]} */ ([{ sep: true, label: 'MADE BY A SCRIPT' }]).concat(window.S88App.cubeScripts().map(g => ({ cmd: 'cube.make', args: { script: g.script } })),
  [{ sep: true, label: 'FROM WHAT THERE IS' }, { cmd: 'table.newCube', args: {} }, { cmd: 'table.cube', args: {} }]);

// ======================================================================= CUBE: the set every way at once (K.cube)
// WIRE and FRAMES above, SLICES and RIBBON under them: one point (the operator's, when it plays the set), one set of
// paths: the sound's (the one the operator's PATH names is edited in place) and AUTOMORPH's legs as a path (edited
// when no PATH is: a click adds a leg, a drag moves one's end, a double-click takes it off)
/** @param {Operator} op @param {number[]} d @returns {CubePath | null} */
function autoPath(op, d) {
  const p = isAuto(op.morph) ? pathOf(op, d) : null; if (!p) return null;
  const to = (/** @type {number[]} */ q) => q.map((v, a) => d[a] > 1 ? Math.round(v / (d[a] - 1) * 127) : 0);
  return { places: p.pts.map((q, i) => { const v = to(q); return { x: v[0], y: v[1], z: v[2], time: i ? p.ms[i - 1] : 0 }; }), loop: (op.morph.loop | 0) === 1 ? 0 : -1, col: 'amber' };
}
/** AUTOMORPH's legs, edited as a path: each change its morph command @returns {CubePathEdit} */
const morphEdit = () => { const mo = (/** @type {string | undefined} */ m) => m ? { merge: m } : {}, q = (/** @type {number} */ v) => clamp(Math.round(v), 0, 127);
  return { cmds: ['morph.aimPoint', 'morph.move', 'morph.delLeg', 'morph.time'],
    add: (at, p) => { C.exec('morph.aimPoint', { x: q(p[0]), y: q(p[1]), z: q(p[2]) }); },
    move: (i, p, m) => { if (i) C.exec('morph.move', { k: i - 1, x: q(p[0]), y: q(p[1]), z: q(p[2]) }, mo(m)); else [0, 1, 2].forEach(a => C.exec('morph.from', { axis: a, value: q(p[a]) }, mo(m))); },
    del: i => { if (i) C.exec('morph.delLeg', { k: i - 1 }); },
    time: (i, ms, m) => { if (i) C.exec('morph.time', { k: i - 1, time: Math.round(clamp(ms, 10, 20000)) }, mo(m)); } }; };
/** @param {TableSetView} set @param {number[]} d @param {Operator} op @param {boolean} plays @param {number} x @param {number} y @param {number} w @param {number} h */
function allViews(set, d, op, plays, x, y, w, h) {
  const k = U.op, pt = V.patch(), paths = plays ? /** @type {SoundPath[]} */ (/** @type {any} */ (pt).paths || []) : [], drive = plays ? (op.drive | 0) - 1 : -1;
  const plive = (M.pathPos && M.pathPos[U.track]) || [], cl = plays ? (M.cubePos && M.cubePos[U.track] || [])[k] : null;
  /** @type {CubePath[]} */
  const cps = paths.map((p, n) => ({ places: p.places || [], loop: p.loop, rel: p.rel, live: plive[n] || null, col: n === drive ? undefined : 'wellDim' }));
  let edit = drive >= 0 && drive < paths.length ? drive : null, pe = edit != null ? V.cubePathEdit(edit) : null;
  const am = plays ? autoPath(op, d) : null;
  if (am) { cps.push(am); if (edit == null && isCube(d)) { edit = cps.length - 1; pe = morphEdit(); } }
  const wrap = plays ? [!!op.wrapX, !!op.wrapY, !!op.wrapZ] : [false, false, false], axes = [0, 1, 2].map(a => G.fit(axisName(set, a), 54, 'small'));
  const read = V.cubeOfSet.read(set.name, d, plays ? op : undefined);
  /** @param {CubeViewName} view @returns {CubeDesc} */
  const desc = view => ({ dims: d, wrap, axes, origin: plays ? [op.originX | 0, op.originY | 0, op.originZ | 0] : null, read, paths: cps, edit, pathEdit: pe, col: 'opTABLE', view,
    point: plays ? ['pos', 'posY', 'posZ'].map(key => C.bind('op.value', { k, key })) : null, live: cl ? [cl[0], cl[1], cl[2] || 0] : null,
    wander: plays ? { cmd: 'cube.wander', args: { k } } : null, retrace: plays ? { cmd: 'cube.retrace', args: { k } } : null });
  const g = 6, th = Math.round((h - g) * 0.6), bh = h - g - th, ww = Math.round((w - g) * 0.56), sw = Math.round((w - g) * 0.5);
  K.cube('tb.k.wire', x, y, ww, th, desc('wire'));
  K.cube('tb.k.frames', x + ww + g, y, w - ww - g, th, desc('frames'));
  K.cube('tb.k.slices', x, y + th + g, sw, bh, desc('slices'));
  K.cube('tb.k.ribbon', x + sw + g, y + th + g, w - sw - g, bh, desc('ribbon'));
}

// ======================================================================= GALLERY: ready cubes, each drawn live, tried with a click
/** @param {number} x @param {number} y @param {number} w @param {number} h */
function gallery(x, y, w, h) {
  const secs = window.S88App.cubeGallery().filter(q => q.items.length), sets = D.tableSets(M.song);
  const tw = 148, th = 118, gap = 8, per = Math.max(1, Math.floor((w + gap) / (tw + gap)));
  /** @type {{ head?: string, it?: any, x: number, y: number }[]} */
  const cells = []; let cy = 0;
  secs.forEach(sec => { cells.push({ head: sec.head, x: 0, y: cy }); cy += 16;
    sec.items.forEach((it, i) => { if (i && i % per === 0) cy += th + gap; cells.push({ it, x: (i % per) * (tw + gap), y: cy }); }); cy += th + gap + 4; });
  const total = cy, more = total > h, SB = K.SB(), off = U.cubeGallery = more ? clamp(U.cubeGallery | 0, 0, total - h) : 0;
  G.clip(x, y, w, h);
  for (const q of cells) { const yy = y + q.y - off; if (yy + (q.head ? 16 : th) < y || yy > y + h) continue;
    if (q.head) { if (yy >= y && yy + 12 <= y + h) K.label('tb.gh.' + q.y, x, yy + 7, w, q.head, 'g4', 'small'); continue; }
    if (yy < y || yy + th > y + h) continue; // (a tile half out of view is not drawn: scroll to it)
    tile(q.it, x + q.x, yy, tw, th, sets); }
  G.unclip();
  if (more) K.scrollbar('tb.gsb', x + w - SB, y, SB, h, { pos: off, view: h, total, step: th + gap, notch: th + gap, tip: 'More cubes', set: v => { U.cubeGallery = v; }, area: { x, y, w: w - SB - 4, h } });
}
/** a gallery's cube: its name, the cube drawn live (a set's, the LFO shapes', the harmony lattice's), a click tries it
 * @param {{ name: string, cmd: string, args: CommandArgs, script?: string }} it @param {number} x @param {number} y @param {number} w @param {number} h @param {TableSetView[]} sets */
function tile(it, x, y, w, h, sets) {
  const id = 'tb.g.' + it.name.replace(/[^A-Z0-9]/gi, ''), hv = K.isHover(id + '.try'), set = sets.find(q => q.name === it.name), gen = !!M.GEN[it.name];
  G.fill(x, y, w, h, hv ? 'g13' : 'g12'); G.frame(x, y, w, h, hv ? 'ink' : 'g6');
  K.elide(id + '.n', x + 4, y + 8, w - 50, it.name, 'ink', 'small');
  K.button(id + '.try', x + w - 44, y + 2, 42, 14, { cmd: it.cmd, args: it.args, label: it.cmd === 'cube.make' ? 'MAKE' : 'PLAY', icon: null, font: 'small', flat: true, face: 'faceLo', inkOff: 'white' });
  const cx = x + 3, cyy = y + 17, cw = w - 6, chh = h - 20;
  if (it.name === 'HARMONY') { const H = window.S88Chords, d = H.LATTICE, s = M.song;
    K.cube(id, cx, cyy, cw, chh, { dims: d, wrap: [true, true, false], axes: ['MAJOR 3RDS', 'MINOR 3RDS', 'MINOR'], col: 'amber', view: 'frames', views: ['frames', 'torus', 'wire'],
      read: (px, py, pz) => { const pl = H.pointPlace([px, py, pz]); return { label: H.name(H.chordAt({ at: pl, beats: 4 }, s), s) }; },
      paths: [{ places: H.pathOf(((s.progs || [])[0] || { chords: [] }).chords, s).map((e, i) => { const p = H.placePoint(e.at); return { x: p[0], y: p[1], z: p[2], time: i ? 500 : 0 }; }), col: 'amber' }] }); return; }
  if (!set && !gen) { // (a script's cube not made yet: MAKE runs its script)
    G.well(cx, cyy, cw, chh); K.label(id + '.w', cx + 6, cyy + chh / 2 - 6, cw - 12, 'NOT MADE YET', 'wellText', 'small', 'center');
    K.elide(id + '.s', cx + 6, cyy + chh / 2 + 6, cw - 12, 'MAKE RUNS ' + String(it.script || '').replace('examples/', '').toUpperCase() + '.SPL', 'wellDim', 'small', 'center');
    K.region(cx, cyy, cw, chh, { id: id + '.none', tip: 'Not in the song yet: MAKE runs its script (the cube library) and plays it' }); return; }
  const d = V.cubeOfSet.dims(it.name), t = K.still ? 0 : K.now() / 1000, sway = (/** @type {number} */ f) => Math.round(63.5 + 63.5 * Math.sin(t * f)); // (each drawn live: its point wanders slowly through it)
  K.cube(id, cx, cyy, cw, chh, { dims: d, axes: gen ? ['SHAPE', M.GEN_Y[it.name] || 'Y', (M.GEN_Z || {})[it.name] || 'Z'] : ['X', 'Y', 'Z'], col: it.args.lfo ? 't3' : 'opTABLE', title: d.join(' X '),
    read: V.cubeOfSet.read(it.name, d), live: [sway(0.37), d[1] > 1 ? sway(0.23) : 0, d[2] > 1 ? sway(0.17) : 0], view: d[1] > 1 || d[2] > 1 ? 'wire' : 'frames', views: ['wire', 'frames', 'slices'] });
}

// the glyph: the kit's cube at its smallest (16 x 16), the track's TABLE operator's set, the point where it reads now
// (status tablePos, 0..127) and the paths it walks; a click opens CUBE on it
V.cubeGlyph = (t, x, y, id) => {
  const tr = M.song.tracks[t], k = V.tableOpOf ? V.tableOpOf(t) : -1, op = k >= 0 && tr && tr.patch ? tr.patch.ops[k] : null, p = (M.status && M.status.tablePos && M.status.tablePos[t]) || null;
  const name = op ? op.table || 'SAW' : 'SAW', d = V.cubeOfSet.dims(name), paths = op && (op.drive | 0) > 0 ? [((/** @type {any} */ (tr.patch).paths || [])[(op.drive | 0) - 1])].filter(Boolean) : [];
  K.cube(id, Math.round(x), Math.round(y), 16, 16, { dims: d, col: 'opTABLE', title: name, live: p ? [p[0], p[1] || 0, p[2] || 0] : null, paths,
    click: { cmd: 'table.open', args: { t }, tip: C.tipOf('table.open', { t }) + (p ? ' (X ' + Math.round(p[0]) + ' Y ' + Math.round(p[1] || 0) + ' Z ' + Math.round(p[2] || 0) + ')' : '') } });
};

// ======================================================================= the strip
/** @param {TableSetView} set @param {number[]} d @param {Operator} op @param {boolean} plays @param {number[]} live @param {number} x @param {number} y @param {number} w @param {number} h @returns {number} */
function strip(set, d, op, plays, live, x, y, w, h) {
  const n = set.frames.length, bw = 26, sw = w - bw - 6, per = Math.max(8, Math.min(16, n)), pages = Math.ceil(n / per);
  T.page = clamp(T.page, 0, pages - 1);
  if (T.frame < T.page * per || T.frame >= (T.page + 1) * per) T.page = Math.floor(T.frame / per);
  const f0 = T.page * per, fw = (sw - (per - 1) * 4) / per, cx = (/** @type {number} */ k) => x + (k - f0) * (fw + 4) + fw / 2;
  for (let s2 = 0; s2 < per; ++s2) {
    const k = f0 + s2, fx = Math.round(x + s2 * (fw + 4)), fww = Math.round(fw), f = set.frames[k];
    if (!f) {
      if (k === n && !set.rom && n < 8 && !isCube(d)) K.button('tb.addf', fx, y, fww, h, { cmd: 'table.addFrame', label: fww > 60 ? 'FRAME' : '' });
      else G.dither(fx, y, fww, h, 'g10', 'g11');
      continue;
    }
    const sel = T.frame === k, hv = K.isHover('tb.f' + k), w8 = corners(d, live[0], live[1], live[2]).get(k) || 0;
    G.fill(fx, y, fww, h, 'well'); G.frame(fx - 1, y - 1, fww + 2, h + 2, sel ? 'amber' : hv ? 'white' : 'g5', sel ? 2 : 1);
    if (plays && w8 > 0.001) { G.fill(fx, y + h - 3, Math.max(1, Math.round(fww * w8)), 3, 'amber'); if (w8 > 0.2 && !sel) G.frame(fx - 1, y - 1, fww + 2, h + 2, 'amber'); } // heard: by its weight
    wave(f, fx + 3, y + 4, fww - 6, h - 18, sel ? 'opTABLE' : 'wellText', 1);
    const [i, j, kk] = fCoord(d, k);
    K.label('tb.fn' + k, fx + 4, y + h - 9, fww - 8, isCube(d) && fww > 50 ? (k + 1) + ' · ' + i + j + kk : String(k + 1), sel ? 'amber' : 'wellDim', 'small');
    frameHit('tb.f' + k, k, fx, y, fww, h, 'Frame ' + (k + 1) + (isCube(d) ? ' (X' + i + ' Y' + j + ' Z' + kk + ')' : '') + '. Right-click for more');
    if (sel) K.button('tb.fm' + k, fx + fww - 16, y + 2, 14, 14, { cmd: 'menu.frame', icon: 'caret', label: '', flat: true, face: 'well', inkOff: 'wellText', click: () => frameMenu(k, fx + fww - 16, y + 17) });
  }
  if (plays && !isCube(d)) drawPath(op, d, p => [Math.round(cx(p[0])), y + Math.round(h / 2)], 'tb.sp', { x, y, w: sw, h });
  // where it reads now (a row of frames): a line at the fractional frame, moving as the sound plays
  const pp = ((M.playPos && M.playPos[U.track]) || []).find((/** @type {{ kind: string, op: number, frame?: number } | null} */ q) => q && q.kind === 'TABLE' && q.op === U.op), fr = pp && typeof pp.frame === 'number' ? pp.frame : live[0]; // (the engine's frame, the voice heard last)
  if (plays && !isCube(d) && fr >= f0 && fr <= f0 + per - 1) { const lx = Math.round(cx(fr)); G.fill(lx, y - 2, 1, h + 4, 'white'); G.fill(lx - 1, y - 3, 3, 2, 'amber'); G.fill(lx - 1, y + h + 1, 3, 2, 'amber'); }
  const bx = x + w - bw;
  // more frames than a page: the machine's scroll bar under them, a page a step (the strip is that much taller)
  framesBar = null;
  if (pages > 1) { const SB = K.SB(); framesBar = K.scrollbar('tb.sb', x, y + h + 2, sw, SB, { pos: T.page, view: 1, total: pages, cmd: 'table.page', args: { per }, area: { x, y, w: sw, h }, tip: 'More frames', set: v => C.exec('table.page', { d: v - T.page, per }) }); return h + SB + 2; }
  K.button('tb.fdup', bx, y, bw, 14, { cmd: 'table.dupFrame', label: '' });
  K.button('tb.fdel', bx, y + 19, bw, 14, { cmd: 'table.delFrame', label: '' });
  K.button('tb.fmov', bx, y + 38, bw, 14, { cmd: 'table.moveFrame', label: '' });
  return h;
}

// ======================================================================= DRAW: a frame with the mouse
/** @param {TableSetView} set @param {number} gx @param {number} gy @param {number} dw @param {number} dh */
function drawView(set, gx, gy, dw, dh) {
  const frame = set.frames[T.frame];
  G.well(gx, gy, dw, dh, 'well');
  for (let k = 1; k < 8; ++k) G.fill(gx + Math.round(k * dw / 8), gy, 1, dh, 'wellLine');
  G.fill(gx, gy + Math.round(dh / 2), dw, 1, 'wellLine2');
  if (set.frames[T.frame - 1]) wave(set.frames[T.frame - 1], gx, gy + 4, dw, dh - 8, 'wellLine2', 1);
  wave(frame, gx, gy + 4, dw, dh - 8, 'opTABLE', 2);
  K.label('tb.fl', gx + 6, gy + 10, 200, 'FRAME ' + (T.frame + 1) + ' OF ' + set.frames.length + (set.rom ? ' · ROM' : ''), 'wellText', 'small');
  const toV = (/** @type {number} */ my) => clamp(1 - (my - gy - 4) / (dh - 8) * 2, -1, 1), toI = (/** @type {number} */ mx) => clamp(Math.round((mx - gx) / dw * 255), 0, 255);
  K.region(gx, gy, dw, dh, { id: 'tb.draw', cursor: 'pencil', cmd: 'table.draw', tip: 'Draw the frame. ' + TOOLS[T.tool].tip,
    down: (mx, my) => { const dd = /** @type {KitDrag} */ (K.drag), mg = 'drag:' + dd.t0; set = editable(set, mg); dd.buf = Float32Array.from(set.frames[T.frame]); dd.last = [toI(mx), toV(my)]; paint(dd.buf, toI(mx), toV(my), toI(mx), toV(my)); C.exec('table.draw', { f: T.frame, data: D.frameToB64(dd.buf) }, { merge: mg }); },
    move: (mx, my) => { const dd = /** @type {KitDrag} */ (K.drag); if (!dd.buf) return; const i = toI(mx), v = toV(my); paint(dd.buf, dd.last[0], dd.last[1], i, v); dd.last = [i, v]; C.exec('table.draw', { f: T.frame, data: D.frameToB64(dd.buf) }, { merge: 'drag:' + dd.t0 }); } });
}
// a wave, on the pixel grid: one point a logical pixel
/** @param {ArrayLike<number>} f @param {number} x @param {number} y @param {number} w @param {number} h @param {Colour} c @param {number} wd */
function wave(f, x, y, w, h, c, wd) {
  const pts = /** @type {number[][]} */ ([]), n = Math.max(2, Math.round(w));
  for (let i = 0; i <= n; ++i) { const v = f[Math.min(255, Math.floor(i / n * 255.999))]; pts.push([x + i * w / n, y + h / 2 - v * h / 2]); }
  G.poly(pts, c, wd);
}
/** @param {TableSetView} set @param {number} x @param {number} y @param {number} w @param {number} h */
function harmonics(set, x, y, w, h) {
  const r = K.panel(x, y, w, h, 'HARMONICS', { own: G.TRACK[U.track % 8], icon: 'pMix' });
  const n = 16, bwid = 60, hw = r.w - bwid - 8, bw = hw / n, bh = r.h;
  if (!K.isDrag('tb.harm')) {
    T.harm = harmonicLevels(set.frames[T.frame]);
  }
  const hs = T.harm;
  G.well(r.x, r.y, hw, bh, 'well');
  hs.forEach((v, k) => { const hh = Math.round(v * (bh - 2)); G.fill(Math.round(r.x + k * bw + 1), r.y + bh - 1 - hh, Math.max(1, Math.round(bw) - 2), hh, k % 2 ? 'opTABLE' : 'plus'); });
  K.region(r.x, r.y, hw, bh, { id: 'tb.harm', cursor: 'ns', cmd: 'table.harmonics', tip: 'Draw harmonics 1 to 16',
    down: (mx, my) => setH(mx, my), move: (mx, my) => setH(mx, my) });
  /** @param {number} mx @param {number} my */
  function setH(mx, my) { const k = clamp(Math.floor((mx - r.x) / bw), 0, n - 1); hs[k] = clamp((r.y + bh - my) / bh, 0, 1); C.exec('table.harmonics', { f: T.frame, hs: hs.slice() }, { merge: K.drag ? 'drag:' + K.drag.t0 : null }); }
  const bx = r.x + r.w - bwid;
  K.button('tb.hclr', bx, r.y + Math.floor(bh / 2) - K.H - 2, bwid, K.H, { cmd: 'table.harmonics', args: { f: T.frame, hs: Array.from({ length: 16 }, (_, k) => k ? 0 : 1) }, icon: 'init', label: 'ONE', tip: 'Fundamental only: a sine' });
  K.button('tb.hsaw', bx, r.y + Math.ceil(bh / 2) + 2, bwid, K.H, { cmd: 'table.harmonics', args: { f: T.frame, hs: Array.from({ length: 16 }, (_, k) => 1 / (k + 1)) }, icon: null, label: '1/N', tip: 'Each harmonic at 1/n: a saw' });
}

// ======================================================================= 3D: the waterfall
// Back to front, each wave hides what is behind it (hidden lines); the waves in between the
// frames are drawn faint, so you can see how one frame turns into the next; the live wave moves.
/** @param {TableSetView} set @param {number[]} d @param {Operator} op @param {boolean} plays @param {number[]} live @param {number} x @param {number} y @param {number} w @param {number} h */
function waterfall(set, d, op, plays, live, x, y, w, h) {
  G.well(x, y, w, h, 'well');
  // a card's cube has 256 frames or more: drawn as at most 48 rows, every step-th frame (each row stands for its step)
  const n = set.frames.length, step = Math.max(1, Math.ceil(n / 48)), rows = Math.ceil(n / step), rowOf = (/** @type {number} */ k) => Math.floor(k / step), frameOfRow = (/** @type {number} */ r) => Math.min(n - 1, r * step);
  const sub = rows <= 8 ? 3 : rows <= 16 ? 1 : 0, L = (rows - 1) * (sub + 1) + 1;
  const dx = L > 1 ? Math.min(16, w * 0.34 / (L - 1)) : 0, dy = L > 1 ? Math.min(12, h * 0.52 / (L - 1)) : 0;
  const ww = w - 24 - dx * (L - 1), amp = Math.max(8, Math.min(h * 0.16, (h - dy * (L - 1)) / 2 - 12));
  const org = (/** @type {number} */ j) => [x + 12 + dx * j, y + h - amp - 14 - dy * j];
  /** @type {{ j: number, f: number, real?: boolean, live?: boolean }[]} */
  const items = [];
  for (let j = 0; j < L; ++j) items.push({ j, f: step > 1 ? frameOfRow(j) : j / (sub + 1), real: j % (sub + 1) === 0 }); // (in-between rows only when every frame is drawn)
  // where the live wave sits: its lattice point as a fractional frame index (its row, drawn)
  const fl = isCube(d) ? fIndex(d, Math.round(live[0]), Math.round(live[1]), Math.round(live[2])) : live[0];
  if (plays) items.push({ j: (step > 1 ? fl / step : fl) * (sub + 1), f: fl, live: true });
  items.sort((a, b) => b.j - a.j || (a.live ? 1 : -1));
  const frameAt = (/** @type {number} */ fi) => { const a = Math.floor(fi), b = Math.min(n - 1, a + 1), u = fi - a, fa = set.frames[a], fb = set.frames[b], out = new Float32Array(256); for (let i = 0; i < 256; ++i) out[i] = fa[i] * (1 - u) + fb[i] * u; return out; };
  const selRow = rowOf(T.frame);
  G.clip(x, y, w, h);
  for (const it of items) {
    const [ox, oy] = org(it.j), wv = it.live ? waveAt(set, d, live[0], live[1], live[2]) : it.real ? set.frames[Math.round(it.f)] : frameAt(it.f);
    const pts = /** @type {number[][]} */ ([]), np = Math.max(2, Math.round(ww / 2));
    for (let i = 0; i <= np; ++i) pts.push([ox + i * ww / np, oy - wv[Math.min(255, Math.floor(i / np * 255.999))] * amp]);
    G.fillPoly(pts.concat([[ox + ww, oy + amp + 3], [ox, oy + amp + 3]]), 'well');
    const k = Math.round(it.f), sel = it.real && (step > 1 ? rowOf(k) === selRow : k === T.frame);
    const c = it.live ? 'amber' : sel ? 'white' : it.real ? 'opTABLE' : 'wellLine2';
    G.poly(pts, c, it.live ? 2 : 1);
    if (it.live) { G.fill(Math.round(ox) - 7, Math.round(oy) - 1, 5, 3, 'amber'); G.fill(Math.round(ox) - 3, Math.round(oy) - 2, 1, 5, 'amber'); } // a marker on the live wave's row
    if (it.real) { G.fill(Math.round(ox) - 1, Math.round(oy), 3, 1, 'wellDim'); if (step === 1 || sel || rowOf(k) % 4 === 0) K.label('tb.wn' + k, Math.round(ox + ww) + 4, Math.round(oy), 20, String(k + 1), sel ? 'white' : 'wellDim', 'small'); }
  }
  G.unclip();
  // the rows to click (front ones on top), and the path
  // (each row's band from halfway to the one behind to halfway to the one in front: they touch, never overlap)
  const sp = dy * (sub + 1), half = rows > 1 ? sp / 2 : 6;
  for (let r = rows - 1; r >= 0; --r) { const k = frameOfRow(r), [ox, oy] = org(r * (sub + 1)), y0 = Math.round(oy - half), y1 = Math.round(oy + half); frameHit('tb.wf' + k, k, Math.round(ox), y0, Math.round(ww), Math.max(1, y1 - y0), 'Frame ' + (k + 1) + (step > 1 ? ' (a row a ' + step + ' frames)' : '') + '. Right-click for more'); }
  if (plays && !isCube(d)) drawPath(op, d, p => { const [ox, oy] = org(p[0] / step * (sub + 1)); return [Math.round(ox), Math.round(oy)]; }, 'tb.wp', { x, y, w, h });
}

// ======================================================================= GRID: the frames flat (spec 38)
// A cube as X by Y, a layer of Z at a time (where the operator plays when it plays this set, else the layer picked):
// each cell the wave there (between two layers, the wave in between), the axes named by what grows along them, the
// operator's place a dot, the automorph's path across it. A click puts the operator there; aiming, it adds a point to
// the path. A row of frames wraps, eight a line, read left to right.
/** @param {TableSetView} set @param {number[]} d @param {number} x @param {number} y @param {number} w @param {number} h @param {HiTableGridOpts} [o] */
function gridGeom(set, d, x, y, w, h, o = {}) {
  const cube = isCube(d), n = set.frames.length, nx = cube ? d[0] : Math.min(8, n), ny = cube ? d[1] : Math.ceil(n / nx);
  const zH = cube && d[2] > 1 ? (o.zH != null ? o.zH : 24) : 0, gx = x + (o.left != null ? o.left : 18), gy = y + 16, gw = x + w - 6 - gx, gh = y + h - 14 - zH - gy; // (Z: a bar under the well)
  const cw = gw / nx, ch = gh / ny;
  // a lattice point (cube) or a fractional frame (row) to the screen, and back
  const toXY = (/** @type {number[]} */ p) => { if (cube) return [Math.round(gx + (p[0] + 0.5) * cw), Math.round(gy + (ny - 1 - p[1] + 0.5) * ch)];
    const f = clamp(p[0], 0, n - 1), a = Math.floor(f), b = Math.min(n - 1, a + 1), u = f - a, c = (/** @type {number} */ k) => [gx + (k % nx + 0.5) * cw, gy + (Math.floor(k / nx) + 0.5) * ch], A = c(a), B = c(b);
    return Math.floor(a / nx) === Math.floor(b / nx) ? [Math.round(A[0] + (B[0] - A[0]) * u), Math.round(A[1])] : u < 0.5 ? [Math.round(A[0]), Math.round(A[1])] : [Math.round(B[0]), Math.round(B[1])]; };
  /** @param {number} mx @param {number} my @returns {{ f: number, x: number, y?: number }} */
  const at = (mx, my) => { const i = clamp(Math.floor((mx - gx) / cw), 0, nx - 1), j = clamp(Math.floor((my - gy) / ch), 0, ny - 1);
    if (cube) { const fx = clamp((mx - gx) / cw - 0.5, 0, nx - 1), fy = clamp(ny - 1 - ((my - gy) / ch - 0.5), 0, ny - 1);
      return { f: fIndex(d, i, ny - 1 - j, clamp(Math.round(T.zNow || 0), 0, d[2] - 1)), x: nx > 1 ? Math.round(fx / (nx - 1) * 127) : 0, y: ny > 1 ? Math.round(fy / (ny - 1) * 127) : 0 }; }
    const f = Math.min(n - 1, j * nx + i); return { f, x: n > 1 ? Math.round(f / (n - 1) * 127) : 0 }; };
  return { cube, n, nx, ny, zH, gx, gy, gw, gh, cw, ch, toXY, at };
}
/** @param {TableSetView} set @param {number[]} d @param {Operator} op @param {boolean} plays @param {number[]} live @param {number} x @param {number} y @param {number} w @param {number} h @param {HiTableGridOpts} [o] */
function grid(set, d, op, plays, live, x, y, w, h, o = {}) {
  const g = gridGeom(set, d, x, y, w, h, o), { cube, n, nx, ny, gx, gy, gw, gh, cw, ch } = g, names = axesOf(set), idp = o.id || 'tb.g';
  const zl = cube ? (plays ? live[2] : clamp(T.layer | 0, 0, d[2] - 1)) : 0; T.zNow = zl;
  const wts = plays ? corners(d, live[0], live[1], live[2]) : new Map(), wh = h - g.zH;
  G.well(x, y, w, wh, 'well');
  G.clip(x + 1, y + 1, w - 2, wh - 2);
  for (let j = 0; j < ny; ++j) for (let i = 0; i < nx; ++i) {
    const cx = Math.round(gx + i * cw), cy = Math.round(gy + j * ch), cww = Math.round(gx + (i + 1) * cw) - cx, chh = Math.round(gy + (j + 1) * ch) - cy;
    /** @type {ArrayLike<number>} */
    let wv;
    /** @type {number} */
    let f, wgt = 0;
    if (cube) { const lj = ny - 1 - j; f = fIndex(d, i, lj, Math.round(zl)); wv = d[2] > 1 && zl % 1 ? waveAt(set, d, i, lj, zl) : set.frames[f]; for (const [k, q] of wts) { const c = fCoord(d, k); if (c[0] === i && c[1] === lj) wgt += q; } }
    else { f = j * nx + i; if (f >= n) { G.dither(cx + 1, cy + 1, cww - 2, chh - 2, 'well', 'well2'); continue; } wv = set.frames[f]; wgt = wts.get(f) || 0; }
    const sel = f === T.frame;
    G.fill(cx + 1, cy + 1, cww - 2, chh - 2, wgt > 0.001 ? 'well2' : 'well'); G.frame(cx + 1, cy + 1, cww - 2, chh - 2, wgt > 0.2 ? 'amber' : sel ? 'white' : 'wellLine2');
    wave(wv, cx + 4, cy + 4, cww - 8, chh - 8, wgt > 0.001 ? 'amber' : sel ? 'white' : 'wellText', cww > 60 ? 2 : 1);
    if (wgt > 0.001) G.fill(cx + 2, cy + chh - 4, Math.max(1, Math.round((cww - 4) * wgt)), 2, 'amber'); // (heard: by its weight)
    if (!cube && cww >= 30) K.label(idp + '.n' + f, cx + 4, cy + chh - 6, 20, String(f + 1), 'wellDim', 'small');
  }
  // the path across it (the points on other layers too, where they fall in X and Y), and the operator's place
  if (plays) drawPath(op, d, g.toXY, idp + '.p', { x, y, w, h: wh }, o.noTimes);
  if (plays) { const [px, py] = g.toXY(live); G.disc(px, py, 4, 'amber'); G.ring(px, py, 6, 'white', 1); }
  if (T.aim && plays && K.isHover(idp + '.hit')) { const q = g.at(K.mouse.x, K.mouse.y), pt = cube ? [q.x / 127 * (d[0] - 1), (q.y || 0) / 127 * Math.max(0, d[1] - 1), 0] : [q.f, 0, 0], [ax2, ay2] = g.toXY(pt); G.ring(ax2, ay2, 6, 'rec', 2); G.ring(ax2, ay2, 3, 'white', 1); }
  G.unclip();
  // the axes, by name: X along the bottom, Y up the left, Z the layer
  if (cube) {
    K.elide(idp + '.ax', gx, y + h - 7 - g.zH, gw, names[0] + ' →', 'mRh', 'small', 'center');
    if (d[1] > 1) K.elide(idp + '.ay', x + 4, y + 8, gw, '↑ ' + names[1], 'mGh', 'small');
  } else K.elide(idp + '.ax', gx, y + h - 7, gw, (n > nx ? 'READ ACROSS: ' : '') + names[0] + ' →', 'mRh', 'small', 'center');
  K.region(gx, gy, gw, gh, { id: idp + '.hit', cursor: T.aim ? 'bullseye' : 'finger', cmds: ['table.place', 'morph.aimPoint', 'table.aimAt', 'table.frame'],
    tip: T.aim ? 'Click to add a point to the path' : plays ? 'Click to put operator ' + 'ABCD'[U.op] + ' there' : 'Click a frame to pick it',
    click: (mx, my, dd) => { if (dd && dd.moved) return; const q = g.at(mx, my);
      if (T.aim && plays) { if (cube) C.exec('morph.aimPoint', { x: q.x, y: q.y, z: d[2] > 1 ? clamp(op.posZ | 0, 0, 127) : 0 }); /* (Z: the layer its bar sets) */ else C.exec('table.aimAt', { f: q.f }); return; }
      if (plays) C.exec('table.place', cube ? { x: q.x, y: q.y } : { x: q.x }); else C.exec('table.frame', { f: q.f }); } });
  // Z: where the operator plays along it (it plays this set), else the layer looked at
  if (cube && d[2] > 1 && g.zH > 0) {
    const zy = y + h - g.zH + 4, zw = w;
    if (plays) K.slider(idp + '.z', x, zy, zw, 18, Object.assign(C.bind('op.value', { k: U.op, key: 'posZ' }), { label: G.fit(/** @type {string} */ (names[2]), 80, 'small'), lw: 84, vw: 28, min: 0, max: 127, def: 0, col: 'mB', tip: 'Operator ' + 'ABCD'[U.op] + ', ' + names[2] + ' (Z): the layer it plays' }));
    else { K.label(idp + '.zl', x, zy + 9, 80, G.fit(/** @type {string} */ (names[2]), 80, 'small'), 'ink', 'small'); /* (Z, more than one layer: named) */ K.seg(idp + '.zs', x + 84, zy, zw - 84, 18, { cmd: 'table.layer', opts: Array.from({ length: d[2] }, (_, k) => ({ label: String(k + 1), cmd: 'table.layer', args: { value: k } })), get: () => T.layer | 0, set: v => C.exec('table.layer', { value: v }), tip: 'The layer shown' }); }
  }
}

// ======================================================================= CUBE: the set as a cube you turn
/** @param {TableSetView} set @param {number[]} d @param {Operator} op @param {boolean} plays @param {number[]} live @param {number} x @param {number} y @param {number} w @param {number} h */
function cube(set, d, op, plays, live, x, y, w, h) {
  G.well(x, y, w, h, 'well');
  const R = T.rot, cy0 = Math.cos(R.yaw), sy0 = Math.sin(R.yaw), cp = Math.cos(R.pitch), sp = Math.sin(R.pitch);
  const S = Math.min(w, h) * 0.27, ccx = x + w / 2 + 20, ccy = y + h / 2 + 6;
  const proj = /** @type {(...p: number[]) => number[]} */ ((u, v, z) => { const x1 = u * cy0 - z * sy0, z1 = u * sy0 + z * cy0, y2 = v * cp - z1 * sp, z2 = v * sp + z1 * cp, f = 7 / (7 + z2); return [Math.round(ccx + x1 * S * f), Math.round(ccy - y2 * S * f), z2]; });
  const unit = (/** @type {number} */ a, /** @type {number} */ v) => d[a] > 1 ? v / (d[a] - 1) * 2 - 1 : 0;
  const L3 = /** @type {(...p: number[]) => number[]} */ ((i, j, k) => proj(unit(0, i), unit(1, j), unit(2, k)));
  G.clip(x, y, w, h);
  // the box, far edges dim
  const C8 = /** @type {number[][]} */ ([]);
  for (let c = 0; c < 8; ++c) C8.push(proj(c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1));
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (const [a, b] of E) G.line(C8[a][0], C8[a][1], C8[b][0], C8[b][1], (C8[a][2] + C8[b][2]) / 2 > 0.2 ? 'wellLine2' : 'wellDim');
  // the axes from the corner, labelled
  const o = C8[0], ax = /** @type {[string, number[], Colour, number][]} */ ([['X', proj(1.35, -1, -1), 'mRh', 0], ['Y', proj(-1, 1.35, -1), 'mGh', 1], ['Z', proj(-1, -1, 1.35), 'mBh', 2]]);
  for (const [lab, p, col, a] of ax) { G.line(o[0], o[1], p[0], p[1], col, 1); G.fill(p[0] - 1, p[1] - 1, 3, 3, col); const nm = axisName(set, a); K.elide('tb.ax' + lab, p[0] + 4, p[1], Math.min(90, x + w - p[0] - 6), nm, col, 'small'); }
  // the frames at their points, far first; the eight around the live point lit by weight
  const wts = plays ? corners(d, live[0], live[1], live[2]) : new Map(), N = set.frames.length;
  const tw = N > 27 ? 22 : N > 8 ? 30 : 40, th = Math.round(tw * 0.55);
  const pts = /** @type {[number, number[]][]} */ ([]); for (let f = 0; f < N; ++f) { const [i, j, k] = fCoord(d, f); pts.push([f, L3(i, j, k)]); }
  pts.sort((a, b) => b[1][2] - a[1][2]);
  const lp = L3(live[0], live[1], live[2]);
  if (plays) for (const [f, wgt] of wts) { const p = /** @type {[number, number[]]} */ (pts.find(q => q[0] === f))[1]; G.alpha(0.3 + 0.7 * wgt); G.line(lp[0], lp[1], p[0], p[1], 'wellHi', 1); G.alpha(1); }
  for (const [f, p] of pts) {
    const bx = p[0] - (tw >> 1), by = p[1] - (th >> 1), wgt = wts.get(f) || 0, sel = f === T.frame, near = p[2] < 0;
    G.fill(bx, by, tw, th, 'well'); G.frame(bx - 1, by - 1, tw + 2, th + 2, wgt > 0.001 ? 'amber' : sel ? 'white' : near ? 'wellDim' : 'wellLine2');
    wave(set.frames[f], bx + 1, by + 2, tw - 2, th - 4, wgt > 0.001 ? 'amber' : near ? 'opTABLE' : 'wellText', 1);
    if (wgt > 0.001) { const s = Math.round(wgt * 100) + '%', sw2 = Math.ceil(G.tw(s, 'small')) + 4; G.fill(bx + tw - sw2 + 2, by + th + 1, sw2, 9, 'amber'); K.label('tb.cw' + f, bx + tw - sw2 + 4, by + th + 5, sw2, s, 'ink', 'small'); }
  }
  if (plays) {
    // where it has been (the last second or so, fading), the lines down to the floor and back to the walls, the point
    const key = live.map(v => v.toFixed(2)).join(',');
    const trail = /** @type {{ key: string, p: number[] }[]} */ (tableTrail); // (the points the cube's read passed through, newest last)
    if (!trail.length || trail[trail.length - 1].key !== key) { trail.push({ key, p: live.slice() }); if (trail.length > 28) trail.shift(); }
    for (let k = 1; k < trail.length; ++k) { const a = L3(...trail[k - 1].p), b = L3(...trail[k].p); G.alpha(0.15 + 0.6 * k / trail.length); G.line(a[0], a[1], b[0], b[1], 'amber', 1); }
    G.alpha(1);
    const un = [0, 1, 2].map(a => unit(a, live[a])), fl = proj(un[0], -1, un[2]), wl = proj(-1, un[1], un[2]), bk = proj(un[0], un[1], -1);
    for (const [q, col] of /** @type {[number[], Colour][]} */ ([[fl, 'mGh'], [wl, 'mRh'], [bk, 'mBh']])) { G.alpha(0.55); G.line(lp[0], lp[1], q[0], q[1], col, 1); G.alpha(1); G.fill(q[0] - 1, q[1] - 1, 3, 3, col); }
    G.disc(lp[0], lp[1], 4, 'amber'); G.ring(lp[0], lp[1], 6, 'white', 1);
    const tp = M.status && M.status.tablePos && M.status.tablePos[U.track];
    K.label('tb.lpos', lp[0] + 9, lp[1] - 8, 96, Array.isArray(tp) ? tp.map(v => Math.round(v)).join(' ') : live.map(v => v.toFixed(1)).join(' '), 'amber', 'small');
  }
  // aiming: where a click would put the next point (the plane of the last point: Z held; shift: X; option: Y)
  const pathPts = (pathOf(op, d) || { pts: [basePos(op, d)] }).pts, lastP = pathPts[pathPts.length - 1], lastU = [0, 1, 2].map(a => unit(a, lastP[a]));
  const held = K.mouse.shift ? 0 : K.mouse.alt ? 1 : 2;
  if (T.aim && plays && isCube(d) && K.isHover('tb.cube')) {
    const pk = pickInCube(proj, lastU, held, K.mouse.x, K.mouse.y);
    if (pk) { const u = pk.map(v => v / 127 * 2 - 1), q = proj(u[0], u[1], u[2]), lq = proj(...lastU); G.alpha(0.6); G.line(lq[0], lq[1], q[0], q[1], 'rec', 1); G.alpha(1); G.ring(q[0], q[1], 6, 'rec', 2); G.ring(q[0], q[1], 3, 'white', 1); K.label('tb.aimp', q[0] + 9, q[1] + 8, 96, pk.join(' '), 'rec', 'small'); }
  }
  G.unclip();
  if (plays) drawPath(op, d, p => { const q = L3(p[0], p[1], p[2]); return [q[0], q[1]]; }, 'tb.cp', { x, y, w, h });
  // the live wave, big, in the corner
  if (plays) {
    const iw = 150, ih = 60, ix = x + 8, iy = y + h - ih - 8;
    G.fill(ix, iy, iw, ih, 'well2'); G.frame(ix - 1, iy - 1, iw + 2, ih + 2, 'amber');
    wave(waveAt(set, d, live[0], live[1], live[2]), ix + 4, iy + 14, iw - 8, ih - 20, 'amber', 2);
    K.label('tb.cl', ix + 4, iy + 7, iw - 8, 'X ' + live[0].toFixed(1) + '  Y ' + live[1].toFixed(1) + '  Z ' + live[2].toFixed(1), 'amber', 'small');
  }
  K.label('tb.cd', x + 8, y + 10, w - 16, d[0] + ' x ' + d[1] + ' x ' + d[2] + (isCube(d) ? '' : ' · NOT A CUBE'), 'wellText', 'small');
  // drag to turn it; click a frame to pick it (or aim at it)
  const near = (/** @type {number} */ mx, /** @type {number} */ my) => { let best = /** @type {number | null} */ (null), bd = 16; for (const [f, p] of pts) { const dd = Math.hypot(p[0] - mx, p[1] - my); if (dd < bd) { bd = dd; best = f; } } return best; };
  K.region(x, y + 18, w, h - 18, { id: 'tb.cube', cursor: T.aim ? 'bullseye' : 'rotate', cursorDrag: 'rotate', cmds: ['table.turn', 'table.frame', 'table.aimAt', 'morph.aimPoint'],
    tip: T.aim ? (isCube(d) ? 'Click a frame or a point. Shift holds X, option holds Y' : 'Morph to a frame') : 'Drag to turn. Click a frame to select it',
    move: (mx, my, ddx, ddy) => C.exec('table.turn', { yaw: ddx * 0.012, pitch: ddy * 0.012 }),
    up: (mx, my, dd) => {
      if (dd && dd.moved) return; const f = near(mx, my), fp = f == null ? null : /** @type {[number, number[]]} */ (pts.find(q => q[0] === f))[1], onFrame = fp && Math.hypot(fp[0] - mx, fp[1] - my) < 7;
      if (f != null && (!T.aim || !isCube(d) || onFrame)) { C.exec(T.aim ? 'table.aimAt' : 'table.frame', { f }); return; } // (aiming in a cube: on a frame, the frame; else a point)
      if (T.aim && isCube(d) && plays) { const pk = pickInCube(proj, lastU, K.mouse.shift ? 0 : K.mouse.alt ? 1 : 2, mx, my); if (pk) C.exec('morph.aimPoint', { x: pk[0], y: pk[1], z: pk[2] }); else Host.say('Click inside the cube'); return; }
      if (f != null) C.exec('table.frame', { f });
    } });
}

 // the live point's last places (drawn fading: where it has been)

// the operator: where it reads the set, a bar an axis the set has (one frame along an axis: no bar), the white mark
// where it plays; NEW CUBE at its foot. The title says what it plays. Returns its height.
/** @param {TableSetView} set @param {number[]} d @param {Operator} op @param {boolean} plays @param {number[]} live @param {number} x @param {number} y @param {number} w @returns {number} */
function position(set, d, op, plays, live, x, y, w) {
  const axes = /** @type {[string, string, number][]} */ (plays ? [['pos', axisName(set, 0), 0], ['posY', axisName(set, 1), 1], ['posZ', axisName(set, 2), 2]] : []).filter(q => d[q[2]] > 1);
  const h = 18 + 12 + (axes.length + 1) * K.ROW, name = 'OPERATOR ' + 'ABCD'[U.op];
  const r = K.panel(x, y, w, h, name + (plays ? ' · ' + set.name : isTableOp(op) ? ' · PLAYS ' + op.table : ' · NOT A TABLE'), { own: 'opTABLE', icon: 'T_TABLE' });
  // the heard position (the engine's tablePos, or the morph played here) as a thin white mark on each bar: what moves
  const heard = [0, 1, 2].map(a => d[a] > 1 ? live[a] / (d[a] - 1) * 127 : 0);
  axes.forEach(([key, lab, a], i) => {
    const sy = r.y + i * K.ROW;
    K.slider('tb.' + key, r.x, sy, r.w, K.H, Object.assign(C.bind('op.value', { k: U.op, key }), { label: G.fit(lab, 70, 'ui'), lw: 74, vw: 28, min: 0, max: 127, def: 0, col: ['mR', 'mG', 'mB'][a], tip: name[0] + name.slice(1).toLowerCase() + ', ' + lab + ' (' + 'XYZ'[a] + '). The white mark is where it plays' }));
    const sx = r.x + 74, sw = r.w - 74 - 32, mx = Math.round(sx + 1 + (sw - 2) * clamp(heard[a], 0, 127) / 127); G.fill(mx - 2, sy + 1, 1, 16, 'ink'); G.fill(mx - 1, sy + 1, 2, 16, 'white'); G.fill(mx + 1, sy + 1, 1, 16, 'ink'); // (heard: the white mark)
  });
  K.button('tb.ncube', r.x, r.y + axes.length * K.ROW, r.w, K.H, { cmd: 'table.newCube', iconSize: 16, label: 'NEW CUBE' });
  return h;
}

// ======================================================================= the automorph: aim, and what's left in one menu
/** @param {TableSetView} set @param {number[]} d @param {Operator} op @param {boolean} plays @param {number} x @param {number} y @param {number} w @param {number} h */
function automorph(set, d, op, plays, x, y, w, h) {
  const cubic = isCube(d), nums = cubic && K.isMore('table.legs'); // (a cube's points are aimed in the cube; their numbers, to set by hand, under MORE)
  const r = K.panel(x, y, w, h, 'AUTOMORPH', { own: 'opTABLE', icon: 'bullseye', right: cubic ? 64 : 0 });
  if (cubic) K.more('table.legs', x + w - 58, y + 2, 54, { label: 'NUMBERS', less: 'WORDS', tip: 'Each point\'s X, Y and Z, to set by hand' });
  const m = op.morph || D.newMorph();
  K.button('tb.aim', r.x, r.y, r.w, 24, { cmd: 'table.aim', iconSize: 16, label: T.aim ? (T.view === 3 ? 'AIMING: CLICK THE GRID' : isCube(d) && T.view === 2 ? 'AIMING: CLICK IN THE CUBE' : 'AIMING: CLICK FRAMES') : 'AIM', col: 'amber', ink: 'ink' });
  const mc = K.cols(r.x, r.w, [70, '1fr'], 6);
  K.button('tb.mon', mc[0][0], r.y + 30, mc[0][1], K.H, { cmd: 'morph.on', label: isAuto(m) ? 'ON' : m.on ? 'ENV' : 'OFF' }); // (ENV: MORPH is the envelope, on SOUND)
  K.pick('tb.mloop', mc[1][0], r.y + 30, mc[1][1], K.H, { cmd: 'morph.loop', args: {}, opts: LOOPS, get: () => Math.min(2, m.loop || 0), set: v => C.exec('morph.loop', { value: v }), def: 0, tip: C.tipOf('morph.loop') });
  // the legs, as words
  const ly = r.y + 30 + K.ROW + 2, rowH = 20, rows = Math.floor((r.h - 54 - 24) / rowH);
  if (nums) { // on a cube it starts from a point (a frame is a corner of it): X, Y and Z, set by hand like the legs
    const p = fromXYZ(m, d), pt = m.from && typeof m.from === 'object';
    K.label('tb.mfrom', r.x, ly + 9, 34, 'FROM', 'ink', 'small');
    ['x', 'y', 'z'].forEach((key, axis) => K.field('tb.mf' + key, r.x + 36 + axis * 38, ly, 37, 18, { cmd: 'morph.from', get: () => p[axis], set: v => C.exec('morph.from', { axis, value: v }), min: 0, max: 127, step: 1, def: 0, bare: true, col: ['mR', 'mG', 'mB'][axis], tip: C.tipOf('morph.from', { axis }) }));
    K.elide('tb.mfromk', r.x + 154, ly + 9, r.w - 154, pt ? 'A POINT' : 'FRAME ' + ((/** @type {number} */ (m.from) | 0) + 1), 'g3', 'small');
  } else if (cubic) { const p = fromXYZ(m, d); K.elide('tb.mfrom', r.x, ly + 9, r.w, 'FROM X' + Math.round(p[0]) + ' Y' + Math.round(p[1]) + ' Z' + Math.round(p[2]), 'ink', 'small'); }
  else K.elide('tb.mfrom', r.x, ly + 9, r.w, 'FROM FRAME ' + ((/** @type {number} */ (m.from) | 0) + 1), 'ink', 'small');
  m.stages.slice(0, rows - 1).forEach((st, k) => {
    const yy = ly + (k + 1) * rowH, p = stagePoint(st, d), name = st.x != null ? 'X' + p[0].toFixed(1) + ' Y' + p[1].toFixed(1) + ' Z' + p[2].toFixed(1) : 'FRAME ' + (((st.to || 0) | 0) + 1);
    const tx0 = st.x != null && cubic ? 125 : 100;
    if (st.x != null && nums) { // a point in the cube: X, Y and Z to set by hand
      K.label('tb.sn' + k, r.x, yy + 9, 12, String(k + 1), 'ink', 'small');
      /** @type {('x' | 'y' | 'z')[]} */ (['x', 'y', 'z']).forEach((key, axis) => K.field('tb.sp' + k + key, r.x + 10 + axis * 38, yy, 37, 18, { cmd: 'morph.point', get: () => st[key] || 0, set: v => C.exec('morph.point', { k, axis, value: v }), min: 0, max: 127, step: 1, def: 0, bare: true, col: ['mR', 'mG', 'mB'][axis], tip: C.tipOf('morph.point', { k, axis }) }));
    } else K.elide('tb.sn' + k, r.x, yy + 9, tx0 - 4, (k + 1) + ' TO ' + name, 'ink', 'small'); // (a point's X Y Z take a little more room than a frame's name)
    if (st.sync) K.pick('tb.sst' + k, r.x + tx0, yy, r.w - tx0 - 46, 18, { cmd: 'morph.time', args: { k }, opts: D.SYNCS, get: () => st.sync, set: v => C.exec('morph.time', { k, sync: Math.max(1, v) }), tip: 'Leg time, in beats' });
    else K.field('tb.stm' + k, r.x + tx0, yy, r.w - tx0 - 46, 18, { cmd: 'morph.time', args: { k }, get: () => st.time, set: v => C.exec('morph.time', { k, time: v }), min: 10, max: 20000, step: 10, def: 400, fmt: K.ms, tip: 'Leg time' });
    K.button('tb.ssy' + k, r.x + r.w - 42, yy, 20, 18, { cmd: 'morph.sync', args: { k }, label: '' });
    K.button('tb.sdel' + k, r.x + r.w - 20, yy, 20, 18, { cmd: 'morph.delLeg', args: { k }, label: '' });
  });
  K.button('tb.mclr', r.x, r.y + r.h - 18, r.w, 18, { cmd: 'morph.clear', label: 'CLEAR THE PATH' });
}
/** @param {ArrayLike<number>} f */
function harmonicLevels(f) {
    const n=16, mags = /** @type {number[]} */ ([]);
    for (let k = 1; k <= n; ++k) { let re = 0, im = 0; for (let i = 0; i < 256; ++i) { const a = 2 * Math.PI * k * i / 256; re += f[i] * Math.cos(a); im += f[i] * Math.sin(a); } mags.push(Math.hypot(re, im) / 128); }
    const top = Math.max(1e-6, ...mags); return mags.map(m => Math.min(1, m / top));
}
V.tableLo = { harmonics:harmonicLevels, sets, curSet, curOp, dimsOf, isCube, livePos, cube, waterfall, grid, axesOf, axisName, playsSet, wave, morphOf, fCoord, build, paint, stagePoint, fromXYZ, editable, LOOPS, SHAPES, TOOLS }; // (LO-RES's TABLE draws the same pictures)
})();
