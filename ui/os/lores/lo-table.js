// STELLATE 88: LO-RES CUBE (spec 13.6, 13.7; HI-RES's CUBE, a finger's way). FRAMES: the set (choose, new, copy,
// rename, delete, play it on the operator) and its frames as tiles (a tap chooses one, or aims at it); what to do with
// the frame chosen. WAVE: the frame drawn with a finger, its brushes, plain waves, NORM INV REV, sixteen harmonics.
// GRID: the frames flat, X by Y and a layer of Z, a tap to move there or aim (spec 38). CUBE: the set as the kit's cube
// (K.cube, HI-RES CUBE's), its views, its paths, or the waterfall; the operator's place along each axis, named. MORPH: the automorph, its
// legs, AIM. On a track whose operator is not a TABLE operator, it says so and offers to make it one.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, D = window.S88D, V = window.S88V, U = V.U, C = window.S88C, LO = /** @type {S88LoRes} */ (V.lo);
const clamp = Host.clamp;
const TL = () => V.tableLo, T = U.table;
/** @type {LoBtnCell} */
const B = (cmd, args, label, icon, o) => ({ btn: Object.assign({ cmd, args, label, icon: icon || null }, o || {}) });
const wide = (/** @type {LoRow} */ rw) => rw.row ? Object.assign(rw, { row: rw.row.map(c => c && c.btn && c.btn.w ? Object.assign({ w: c.btn.w }, c) : c) }) : rw;
LO.EXCLUDE['table.page'] = "the HI-RES strip of frames turns its pages: LO-RES lists every frame and scrolls";
// a HI-RES picture at phone size: its small targets and its lints left out (LO-RES puts its own on it)
const look = (/** @type {() => void} */ f) => { const keys = new Set(K.lint.keys()); LO.look(f); for (const k of [...K.lint.keys()]) if (!keys.has(k)) K.lint.delete(k); };
LO.opts['table.set'] = () => TL().sets().map(s => s.name);
LO.gets['table.set'] = () => T.set;
LO.opts['morph.loop'] = () => TL().LOOPS.slice();
LO.gets['morph.loop'] = () => Math.min(2, /** @type {Partial<MorphEdit>} */ (TL().morphOf() || {}).loop || 0);

// the head of every view: the set, and whether the operator plays it; null when there is no TABLE operator to play it
function state() {
  const all = TL().sets(); T.set = clamp(T.set, 0, all.length - 1); const set = all[T.set]; if (!set) return null;
  T.frame = clamp(T.frame, 0, set.frames.length - 1);
  const op = TL().curOp(), ok = !!op && op.type === 'TABLE';
  return { set, d: TL().dimsOf(set), op, ok, plays: ok && op.table === set.name };
}
/** @param {Rect} b @param {unknown} [S] */
const noTable = (b, S) => { const k = U.op | 0;
  LO.form('lo.tb.no', b, /** @type {LoRow[]} */ ([
    { text: 'OPERATOR ' + 'ABCD'[k] + ' OF ' + V.tr().name + ' IS NOT A TABLE OPERATOR', col: 'ink' },
    { row: [0, 1, 2, 3].map(j => B('op.select', { k: j }, 'ABCD'[j] + ' ' + ((V.patch().ops[j] || {}).type || 'OFF'), null, { on: k === j, col: 'select' })) },
    B('op.kind', { k, type: 'TABLE' }, 'MAKE ' + 'ABCD'[k] + ' A TABLE OPERATOR', 'oTABLE'),
    { row: (M.song.tracks.map((t, i) => i).filter(i => V.tableOpOf(i) >= 0).slice(0, 3)).map(i => B('table.open', { t: i }, M.song.tracks[i].name, 'cube16')) },
  ]).filter(rw => !rw.row || rw.row.length)); void S; };

// ======================================================================= FRAMES
/** @param {Rect} r @param {LoPage} p */
function frames(r, p) {
  const b = LO.header(r, p), S = state(); if (!S) return;
  const { set, d, plays } = S, n = set.frames.length, rows = /** @type {LoRow[]} */ ([]), cube = TL().isCube(d);
  rows.push({ row: [{ pick: 'table.set', label: 'SET', w: '2fr' }, B('table.new', {}, '', 'plus', { w: 30 }), B('table.copy', {}, '', 'dup', { w: 30 }), B('table.newCube', { size: 2 }, 'CUBE', 'cube16')] });
  if (!set.rom) rows.push({ row: [{ draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => K.textField('lo.tb.name', x, y, w, h, { cmd: 'table.rename', get: () => /** @type {NonNullable<TableSetView['user']>} */ (set.user).name, set: v => C.exec('table.rename', { value: v }), max: 10, font: 'small', elide: true, tip: C.tipOf('table.rename'), title: 'THE SET\'S NAME' }), w: '2fr' }, B('table.delete', {}, 'DELETE', 'trash')] });
  rows.push(S.ok ? B('table.use', {}, plays ? 'OPERATOR ' + 'ABCD'[U.op] + ' PLAYS THIS' : 'PLAY ON OPERATOR ' + 'ABCD'[U.op], 'link', { on: plays, col: 'opTABLE', ink: 'ink' }) : { text: 'NO TABLE OPERATOR: SOUND MAKES ONE', col: 'g5' });
  rows.push({ head: n + ' FRAMES' + (cube ? ', A ' + d.join(' X ') + ' CUBE' : '') + (T.aim ? '. AIMING: TAP THE FRAMES' : '. TAP ONE') });
  for (let i = 0; i < n; i += 4) rows.push({ h: 34, row: [0, 1, 2, 3].map(j => { const f = i + j; if (f >= n) return { draw() {} };
    return { draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => { const sel = T.frame === f, id = 'lo.tb.f' + f, aim = T.aim && S.ok;
      G.fill(x, y, w, h, 'well'); G.frame(x, y, w, h, sel ? 'amber' : 'g5', sel ? 2 : 1);
      TL().wave(set.frames[f], x + 3, y + 3, w - 6, h - 12, sel ? 'opTABLE' : 'wellText', 1);
      K.label(id + '.n', x + 3, y + h - 5, w - 6, String(f + 1), sel ? 'amber' : 'wellDim', 'small');
      K.region(x, y, w, h, { id, cursor: 'finger', cmd: aim ? 'table.aimAt' : 'table.frame', args: { f }, tip: aim ? 'Frame ' + (f + 1) + ': morph to it' : 'Frame ' + (f + 1) + ': tap to choose it',
        click: (mx, my, dd) => { if (dd && dd.moved) return; C.exec(aim ? 'table.aimAt' : 'table.frame', { f }); } }); } }; }) });
  if (!set.rom && !cube) rows.push({ row: [B('table.addFrame', {}, 'ADD', 'plus'), B('table.dupFrame', {}, 'DUP', 'dup'), B('table.delFrame', {}, 'DELETE', 'trash'), B('table.moveFrame', {}, 'LATER', 'right')] });
  rows.push({ head: 'FRAME ' + (T.frame + 1) });
  rows.push({ row: [B('table.drawFrame', { f: T.frame }, 'DRAW IT', 'pencil', { click: () => { C.exec('table.drawFrame', { f: T.frame }); C.exec('lo.view', { page: 'table', v: 'wave' }); } }), B('table.playFrom', { f: T.frame }, 'PLAY FROM', 'play'), B('table.morphTo', { f: T.frame }, 'MORPH TO', 'bullseye')] });
  rows.push({ row: [B('table.cube', {}, M.cubeJob && M.cubeJob.state === 1 ? 'RESAMPLING ' + (M.cubeJob.done | 0) + '/32' : 'RESAMPLE TO CUBE', 'cube16', { on: !!(M.cubeJob && M.cubeJob.state === 1) })] }); // (section 46)
  rows.push(B('table.back', {}, 'BACK TO SOUND', 'left', { click: () => { C.exec('table.back'); } }));
  LO.form('lo.tb.fr', b, rows.map(wide));
}

// ======================================================================= WAVE: a frame drawn with a finger, and its harmonics
/** @param {Rect} r @param {LoPage} p */
function wave(r, p) {
  const b = LO.header(r, p), S = state(); if (!S) return;
  const { set } = S, frame = set.frames[T.frame];
  const draw = (/** @type {number} */ gx, /** @type {number} */ gy, /** @type {number} */ dw, /** @type {number} */ dh) => {
    G.well(gx, gy, dw, dh, 'well');
    for (let k = 1; k < 8; ++k) G.fill(gx + Math.round(k * dw / 8), gy, 1, dh, 'wellLine');
    G.fill(gx, gy + Math.round(dh / 2), dw, 1, 'wellLine2');
    TL().wave(set.frames[T.frame], gx, gy + 4, dw, dh - 8, 'opTABLE', 2);
    K.elide('lo.tb.fl', gx + 5, gy + 8, dw - 10, 'FRAME ' + (T.frame + 1) + ' OF ' + set.frames.length + (set.rom ? ' · ROM' : ''), 'wellText', 'small');
    const toV = (/** @type {number} */ my) => clamp(1 - (my - gy - 4) / (dh - 8) * 2, -1, 1), toI = (/** @type {number} */ mx) => clamp(Math.round((mx - gx) / dw * 255), 0, 255);
    K.region(gx, gy, dw, dh, { id: 'lo.tb.draw', cursor: 'pencil', cmd: 'table.draw', args: { f: T.frame }, tip: 'Draw the frame',
      down: (mx, my) => { const dd = /** @type {KitDrag} */ (K.drag), mg = 'drag:' + dd.t0, st = TL().editable(TL().curSet(), mg); dd.buf = Float32Array.from(st.frames[T.frame]); dd.last = [toI(mx), toV(my)]; TL().paint(dd.buf, dd.last[0], dd.last[1], dd.last[0], dd.last[1]); C.exec('table.draw', { f: T.frame, data: D.frameToB64(dd.buf) }, { merge: mg }); },
      move: (mx, my) => { const dd = /** @type {KitDrag} */ (K.drag); if (!dd.buf) return; const i = toI(mx), v = toV(my); TL().paint(dd.buf, dd.last[0], dd.last[1], i, v); dd.last = [i, v]; C.exec('table.draw', { f: T.frame, data: D.frameToB64(dd.buf) }, { merge: 'drag:' + dd.t0 }); } });
  };
  const harm = (/** @type {number} */ gx, /** @type {number} */ gy, /** @type {number} */ dw, /** @type {number} */ dh) => {
    if (!K.isDrag('lo.tb.harm')) T.harm=TL().harmonics(frame);
    const hs = T.harm || Array(16).fill(0), bw = dw / 16;
    G.well(gx, gy, dw, dh, 'well');
    hs.forEach((a, k) => { const hh = Math.round(clamp(a, 0, 1) * (dh - 4)); G.fill(Math.round(gx + k * bw) + 1, gy + dh - 2 - hh, Math.max(1, Math.round(bw) - 2), hh, 'opTABLE'); });
    K.label('lo.tb.hl', gx + 4, gy + 6, dw - 8, 'HARMONICS 1 TO 16', 'wellText', 'small');
    const at = (/** @type {number} */ mx, /** @type {number} */ my) => [clamp(Math.floor((mx - gx) / bw), 0, 15), clamp((gy + dh - 2 - my) / (dh - 4), 0, 1)];
    const set1 = (/** @type {number} */ mx, /** @type {number} */ my) => { const [k, a] = at(mx, my), h = (T.harm || Array(16).fill(0)).slice(); h[k] = Math.round(a * 100) / 100; C.exec('table.harmonics', { f: T.frame, hs: h }, { merge: K.drag ? 'drag:' + K.drag.t0 : null }); };
    K.region(gx, gy, dw, dh, { id: 'lo.tb.harm', cursor: 'ns', cmd: 'table.harmonics', args: { f: T.frame }, tip: 'Draw the harmonics', down: set1, move: set1 });
  };
  LO.form('lo.tb.wv', b, [
    { h: 60, draw },
    { row: TL().TOOLS.map((t, v) => B('table.tool', { v }, ['SMOOTH', 'STEPS', 'PENCIL'][v], null, { col: 'select' })).concat([B('lo.sheet', { kind: 'tableShapes' }, 'A WAVE', 'plus')]) },
    { row: ['NORM', 'INV', 'REV'].map(kind => B('table.frameOp', { kind }, kind)) },
    { h: 50, draw: harm },
  ].map(wide));
}
LO.SHEETS.tableShapes = () => ({ title: 'A PLAIN WAVE FOR THE FRAME', items: Object.keys(TL().SHAPES).map(name => ({ label: name, cmd: 'table.shape', args: { name } })) });

// ======================================================================= GRID: the frames flat, a finger's way (spec 38)
// The set as HI-RES's GRID draws it (X by Y, a layer of Z; a row wraps): a tap puts the operator there, or with AIM adds
// a point to the path; Z a bar of its own (or the layer looked at); the axes by what grows along them.
/** @param {Rect} r @param {LoPage} p */
function gridView(r, p) {
  const b = LO.header(r, p), S = state(); if (!S) return;
  const { set, d, op, plays } = S, cube = TL().isCube(d), live = plays ? TL().livePos(op, d) : [T.frame % d[0], 0, 0], nm = (/** @type {number} */ a) => TL().axisName(set, a), rows = /** @type {LoRow[]} */ ([]);
  rows.push({ text: plays ? (T.aim ? 'AIMING: TAP TO ADD A POINT' : 'TAP TO MOVE ' + 'ABCD'[U.op] + ' THERE') : S.ok ? 'OPERATOR ' + 'ABCD'[U.op] + ' PLAYS ' + op.table + '. TAP A FRAME' : 'NO TABLE OPERATOR ON THIS TRACK', col: plays ? 'ink' : 'g5' });
  rows.push({ h: 104, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => TL().grid(set, d, op, plays, live, x, y, w, h, { id: 'lo.tb.g', left: 14, zH: 0, noTimes: true }) });
  if (cube && d[2] > 1) {
    if (plays) rows.push({ bar: 'op.value', args: { k: U.op, key: 'posZ' }, label: nm(2) + ' (Z): THE LAYER', col: 'opTABLE', o: { min: 0, max: 127, def: 0 } });
    else rows.push({ row: /** @type {LoCell[]} */ ([{ label: nm(2), w: '2fr' }]).concat(Array.from({ length: d[2] }, (_, k) => B('table.layer', { value: k }, String(k + 1), null, { on: (T.layer | 0) === k, col: 'select' }))) });
  }
  rows.push({ row: [S.ok && plays ? B('table.aim', {}, T.aim ? 'AIMING' : 'AIM', 'bullseye', { col: 'amber', ink: 'ink', w: '2fr' }) : S.ok ? B('table.use', {}, 'PLAY ON ' + 'ABCD'[U.op], 'link', { col: 'opTABLE', ink: 'ink', w: '2fr' }) : B('op.kind', { k: U.op | 0, type: 'TABLE' }, 'MAKE ' + 'ABCD'[U.op | 0] + ' A TABLE', 'oTABLE', { w: '2fr' }),
    B('sound.audition', {}, 'AUDITION', 'speaker', { hold: (/** @type {boolean} */ on) => C.exec('sound.audition', { on }), on: !!U.drv.held, col: 'amber', ink: 'ink', w: '2fr' })] });
  rows.push({ text: set.frames.length + ' FRAMES, ' + d.join(' X ') + (cube ? ': ' + [0, 1, 2].filter(a => d[a] > 1).map(nm).join(', ') : ''), col: 'g5' });
  LO.form('lo.tb.gr', b, rows.map(wide));
}

// ======================================================================= CUBE: the set as a cube (K.cube), the operator's place in it
// HI-RES CUBE's own cube (one description, V.tableLo.cubeDesc), bare: a finger drags the point, turns WIRE, adds a
// place to the path edited; the views, WANDER, RETRACE, REC (the next drag of the point is a path that loops: a held
// gesture) and a new path are buttons under it, finger-sized. 3D is the
// waterfall. Then the operator's place along each axis, named.
const CUBE_ID = 'lo.tb.k';
/** @param {Rect} r @param {LoPage} p */
function cubeView(r, p) {
  const b = LO.header(r, p), S = state(); if (!S) return;
  const { set, d, op, plays } = S, live = S.ok && plays ? TL().livePos(op, d) : [T.frame % d[0], 0, 0], k = U.op | 0, fall = T.view === 1;
  const desc = Object.assign(TL().cubeDesc(set, d, op, plays)('wire'), { bare: true });
  const views = K.cube.viewsOf(desc), now = K.cube.viewOf(CUBE_ID, desc, 999, 999);
  const pic = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => {
    if (fall) look(() => TL().waterfall(set, d, op, plays, live, x, y, w, h)); else K.cube(CUBE_ID, x, y, w, h, desc); };
  /** a view of the cube: K.cube's (and off the waterfall), or 3D @param {CubeViewName | null} v */
  const viewBtn = v => v ? B('cube.view', { id: CUBE_ID, v }, K.cube.NAMES[v], null, { on: !fall && now === v, col: 'select', click: () => { if (fall) C.exec('table.view', { v: 2 }); C.exec('cube.view', { id: CUBE_ID, v }); } })
    : B('table.view', { v: 1 }, '3D', null, { on: fall, col: 'select', click: () => C.exec('table.view', { v: fall ? 2 : 1 }) });
  const rows = /** @type {any[]} */ ([
    { h: 150, draw: pic },
    { row: /** @type {(CubeViewName | null)[]} */ (views).concat([null]).map(viewBtn) },
  ]);
  if (S.ok && plays) {
    rows.push({ row: [B('cube.wander', { k }, 'WANDER', 'random'), B('paths.record', { k, places: K.cube.retrace(CUBE_ID) }, 'RETRACE', 'loop'), B('cube.rec', { id: CUBE_ID }, 'REC', 'rec', { on: !!U.cubeRec[CUBE_ID], col: 'rec' }), B('cube.path', { k }, 'A PATH', 'plus')] });
    /** @type {[string, number][]} */ ([['pos', 0], ['posY', 1], ['posZ', 2]]).forEach(([key, a]) => { if (d[a] > 1 || !a) rows.push({ bar: 'op.value', args: { k, key }, label: TL().axisName(set, a) + ' (' + 'XYZ'[a] + ')', col: 'opTABLE', o: { min: 0, max: 127, def: 0 } }); });
  } else rows.push({ text: S.ok ? 'OPERATOR ' + 'ABCD'[k] + ' PLAYS ' + op.table + ': FRAMES CAN SWITCH IT' : 'NO TABLE OPERATOR ON THIS TRACK', col: 'g5' });
  rows.push({ text: set.frames.length + ' FRAMES, ' + d.join(' X ') + (fall ? '' : '. DRAG THE POINT. TAP WIRE TWICE TO SQUARE IT ON'), col: 'g5' });
  LO.form('lo.tb.cb', b, rows.map(wide));
}

// ======================================================================= MORPH: the automorph
/** @param {Rect} r @param {LoPage} p */
function morph(r, p) {
  const b = LO.header(r, p), S = state(); if (!S) return;
  const { d, plays } = S, cube = TL().isCube(d);
  if (!S.ok || !plays) { LO.form('lo.tb.mo', b, [{ text: S.ok ? 'PLAY THIS SET ON THE OPERATOR FIRST' : 'NO TABLE OPERATOR ON THIS TRACK', col: 'ink' }, S.ok ? B('table.use', {}, 'PLAY ON OPERATOR ' + 'ABCD'[U.op], 'link', { col: 'opTABLE', ink: 'ink' }) : B('op.kind', { k: U.op | 0, type: 'TABLE' }, 'MAKE ' + 'ABCD'[U.op | 0] + ' A TABLE OPERATOR', 'oTABLE')]); return; }
  const m = TL().morphOf() || D.newMorph(), rows = /** @type {LoRow[]} */ ([]);
  rows.push({ row: [B('table.aim', {}, T.aim ? 'AIMING: TAP FRAMES' : 'AIM', 'bullseye', { col: 'amber', ink: 'ink', w: '2fr', click: () => { C.exec('table.aim'); if (T.aim) C.exec('lo.view', { page: 'table', v: 'frames' }); } }), B('morph.on', {}, m.on ? 'ON' : 'OFF', 'power', { col: 'play', ink: 'ink' })] });
  rows.push({ row: [{ pick: 'morph.loop', label: 'AT THE END', w: '2fr' }, B('morph.clear', {}, 'CLEAR', 'init')] });
  if (cube) {
    const from = TL().fromXYZ(m, d);
    rows.push({ head: 'WHERE IT STARTS' });
    rows.push({ h: 34, row: [0, 1, 2].map(axis => ({ draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => LO.num('lo.tb.mf' + axis, x, y, w, h, { cmd: 'morph.from', get: () => from[axis], set: v => C.exec('morph.from', { axis, value: v }), min: 0, max: 127, step: 1, def: 0, label: 'XYZ'[axis], tip: C.tipOf('morph.from', { axis }) }) })) });
    rows.push({ head: 'A LEG TO A POINT INSIDE' });
    rows.push({ row: [B('morph.aimPoint', { x: 64, y: 64, z: 64 }, 'TO THE MIDDLE', 'bullseye'), B('morph.aimPoint', { x: 127, y: 127, z: 127 }, 'TO THE FAR CORNER', 'bullseye')] });
  } else rows.push({ text: 'FROM FRAME ' + ((/** @type {number} */ (m.from) | 0) + 1), col: 'ink' });
  rows.push({ head: m.stages.length ? 'THE LEGS' : 'NO LEGS' });
  m.stages.forEach((/** @type {Morph['stages'][number]} */ st, /** @type {number} */ k) => {
    const pt = TL().stagePoint(st, d), name = st.x != null ? 'X' + Math.round(st.x) + ' Y' + Math.round(st.y || 0) + ' Z' + Math.round(st.z || 0) : 'FRAME ' + ((/** @type {number} */ (st.to) | 0) + 1);
    rows.push({ row: [{ label: (k + 1) + ' TO ' + name, w: '2fr' }, B('morph.sync', { k }, st.sync ? 'SYNC' : 'MS', 'metro', { col: 'amber', ink: 'ink' }), B('morph.delLeg', { k }, '', 'del', { w: 30 })] });
    rows.push({ row: [st.sync ? { draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => LO.num('lo.tb.ls' + k, x, y, w, h, { cmd: 'morph.time', get: () => st.sync, set: v => C.exec('morph.time', { k, sync: v }), min: 1, max: D.SYNCS.length - 1, step: 1, def: 5, fmt: v => D.SYNCS[v], label: 'HOW LONG', tip: 'How long this leg takes, in beats' }) }
      : { draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => LO.num('lo.tb.lt' + k, x, y, w, h, { cmd: 'morph.time', get: () => st.time || 400, set: v => C.exec('morph.time', { k, time: v }), min: 10, max: 20000, step: 10, def: 400, fmt: K.ms, label: 'HOW LONG', tip: 'How long this leg takes' }) },
      B('morph.leg', { k, steps: -1 }, 'SHORTER'), B('morph.leg', { k, steps: 1 }, 'LONGER')], h: 30 });
    if (st.x != null && cube) rows.push({ h: 30, row: [0, 1, 2].map(axis => ({ draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => LO.num('lo.tb.lp' + k + axis, x, y, w, h, { cmd: 'morph.point', get: () => /** @type {Record<string, number>} */ (st)['xyz'[axis]] || 0, set: v => C.exec('morph.point', { k, axis, value: v }), min: 0, max: 127, step: 1, def: 0, label: 'XYZ'[axis], tip: C.tipOf('morph.point', { k, axis }) }) })) });
    void pt;
  });
  LO.form('lo.tb.mo', b, rows.map(wide));
}

LO.add({ key: 'table', name: 'CUBE', icon: 'pTable', tab: 'more', hi: 'table', tip: 'Wave cubes: their frames, the cube every way, its paths and the automorph',
  covers: ['table.open', 'op.kind', 'op.select'],
  views: [{ key: 'frames', name: 'FRAMES', covers: ['table.back', 'table.set', 'table.new', 'table.copy', 'table.cube', 'table.rename', 'table.delete', 'table.use', 'table.newCube', 'table.frame', 'table.aimAt', 'table.addFrame', 'table.dupFrame', 'table.delFrame', 'table.moveFrame', 'table.drawFrame', 'table.playFrom', 'table.morphTo'] },
    { key: 'grid', name: 'GRID', covers: ['table.place', 'table.layer', 'table.aim', 'morph.aimPoint', 'table.aimAt', 'sound.audition', 'op.value'] },
    { key: 'wave', name: 'WAVE', covers: ['table.draw', 'table.tool', 'table.shape', 'table.frameOp', 'table.harmonics', 'lo.sheet'] },
    { key: 'cube', name: 'CUBE', covers: ['table.view', 'cube.view', 'cube.wander', 'paths.record', 'cube.rec', 'cube.path', 'op.value'] },
    { key: 'morph', name: 'MORPH', covers: ['table.aim', 'morph.*'] }],
  draw(r, p) { const b0 = { x: r.x, y: r.y, w: r.w, h: r.h };
    if (!state() || !/** @type {NonNullable<ReturnType<typeof state>>} */ (state()).ok && LO.viewOf('table') !== 'frames') { const b = LO.header(b0, p); return noTable(b); }
    const v = LO.viewOf('table'); if (v === 'wave') wave(r, p); else if (v === 'cube') cubeView(r, p); else if (v === 'morph') morph(r, p); else if (v === 'grid') gridView(r, p); else frames(r, p); } });
})();
