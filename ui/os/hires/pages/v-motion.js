// STELLATE 88 page: VID's MOTION and SOLID views (docs/STELLATE88.md 43.33, 43.34): the two animation programs' screen,
// one for both, as they share a stage and a timeline. The stage big on the left, where VID shows its picture: the
// scene at the timeline's cursor (playing: at the song's place), the picked shape's path, keys and handle over it; a
// drag on it does what the tool says (MOVE: a key where the cursor is; PATH: the shape's path; DRAW: a polygon's
// corners, a lathe's profile). SOLID's LIBRARY takes the stage's place while it is open: its folders down the left,
// the words to find, the items as pictures, a press adds one. Down the right: the scenes, the shapes to add (MOTION's
// flat ones; SOLID's LIBRARY and a model brought in),
// the scene's shapes, the tools, the timeline (a row a shape, its keys, the cursor), then the SCENE (its length, where
// it plays, the camera and lights, what it costs the chip) or the SHAPE (its settings, its pose at the cursor).
// The model and the commands are os/app/motion.js. Called by v-vid.js for VID's views MOTION and SOLID (V.vidViews).
(function () {
'use strict';
const M = window.S88, G = window.S88G, K = window.S88K, V = window.S88V, C = window.S88C;
const A = window.S88App, MA = A.motion, MO = window.S88Motion, LIB = window.S88SolidLib, vid = A.vid;
// ======================================================================= the stage
/** @type {RgbaCanvas | null} */ let cvs = null;
/** @type {{ px: Uint8Array | null, pal: number[] | null }} */ let shown = { px: null, pal: null };
const rgba = new Uint8ClampedArray(MO.W * MO.H * 4), rgba32 = new Uint32Array(rgba.buffer);
/** @type {{ key: string, sc: MotionScene | null, r: MotionFrame | null, song?: any }} */ let last = { key: '', sc: null, r: null };
/** @type {{ tool: string, pts: number[][] } | null} */ let stroke = null; // (a path or corners being drawn)
// the scene's frame now, kept while the scene, the time and the song are the same
const frameNow = () => {
  const s = M.song, u = MA.ui(), sc = MA.scene(s); if (!sc) return null;
  const t = vid.playing() ? MA.songTime(s) : MA.at(s), key = (u.scene | 0) + ':' + t;
  if (last.sc !== sc || last.key !== key || last.song !== s) last = { key, sc, r: MA.render(s, u.scene | 0, t), song: s };
  return last.r;
};
/** @param {Uint8Array} px @param {number[]} pal */
function refresh(px, pal) {
  if (shown.px === px && shown.pal === pal && cvs) return;
  const lut = Uint32Array.from({ length: 256 }, (_, k) => { const c = pal[k] | 0; return (0xFF000000 | (((c & 15) * 17) << 16) | ((((c >> 4) & 15) * 17) << 8) | (((c >> 8) & 15) * 17)) >>> 0; });
  for (let i = 0; i < px.length; ++i) rgba32[i] = px[i] ? lut[px[i]] : ((((i % MO.W) >> 3) + ((i / MO.W | 0) >> 3)) & 1 ? 0xFF181818 : 0xFF000000) >>> 0; // (the key: a faint checker)
  if (!cvs) cvs = G.rgbaCanvas(MO.W, MO.H);
  if (cvs) cvs.put(rgba);
  shown = { px, pal };
}
/** @param {number} x @param {number} y @param {number} w @param {number} h */
function stage(x, y, w, h) {
  const s = M.song, u = MA.ui(), sc = MA.scene(s), sh = MA.shape(s);
  G.fill(x - 2, y - 2, w + 4, h + 4, 'black');
  if (MA.tabNow(s) === 'CHANNEL') { layerStage(x, y, w, h); return; }
  const k = Math.min(w / MO.W, h / MO.H), sw = Math.round(MO.W * k), shh = Math.round(MO.H * k), sx = x + Math.round((w - sw) / 2), sy = y + Math.round((h - shh) / 2);
  if (!sc) { G.fill(sx, sy, sw, shh, 'black'); const say = 'NO SCENE YET: CLICK NEW SCENE'; K.label('motion.empty', sx + 8, sy + shh / 2, sw - 16, G.tw(say, 'ui') <= sw - 16 ? say : 'NO SCENE', 'g8', 'ui', 'center'); K.region(sx, sy, sw, shh, { id: 'motion.stage', tip: 'The stage: 320 by 200, as the chip draws it' }); return; }
  const r = frameNow(); if (r) { refresh(r.px, MA.palOf(s, sc)); if (cvs) G.image(cvs.canvas, sx, sy, sw, shh); }
  const at = (/** @type {number[]} */ p) => [sx + p[0] * k, sy + p[1] * k];
  G.clip(sx, sy, sw, shh);
  if (sh && !vid.playing()) {
    // the picked shape: its path, where its keys put it, where it is now
    if ((sh.path || []).length > 1) G.dots(sh.path.map(at), 'amber', 3, 3, 1);
    const pose = MO.place(sh, MO.poseAt(sh, MA.at(s), MA.notesOf(s, sc)));
    for (const q of sh.keys) { const p = at([MO.place(sh, /** @type {any} */ (q)).x, MO.place(sh, /** @type {any} */ (q)).y]); G.fill(p[0] - 2, p[1] - 2, 5, 5, 'black'); G.fill(p[0] - 1, p[1] - 1, 3, 3, q.t === MA.at(s) ? 'white' : 'amber'); }
    const p = at([pose.x, pose.y]); G.fill(p[0] - 7, p[1], 15, 1, 'white'); G.fill(p[0], p[1] - 7, 1, 15, 'white'); G.frame(p[0] - 4, p[1] - 4, 9, 9, 'black');
  }
  if (stroke && stroke.pts.length > 1) G.poly(stroke.pts.map(at), 'white', 1);
  G.unclip();
  const tool = MA.TOOLS.find(q => q[0] === u.tool) || MA.TOOLS[0], pick = (/** @type {number} */ mx, /** @type {number} */ my) => [Math.round((mx - sx) / k), Math.round((my - sy) / k)];
  const cmd = tool[0] === 'PATH' ? 'motion.path' : tool[0] === 'DRAW' ? 'motion.points' : 'motion.key';
  const move = (/** @type {number} */ mx, /** @type {number} */ my) => {
    const p = pick(mx, my);
    if (stroke) { const l = stroke.pts[stroke.pts.length - 1]; if (!l || l[0] !== p[0] || l[1] !== p[1]) stroke.pts.push(p); return; }
    if (tool[0] === 'MOVE' && C.can('motion.key', {})) C.exec('motion.key', { x: p[0], y: p[1] }, { merge: K.drag ? 'drag:' + K.drag.t0 : null });
  };
  K.region(sx, sy, sw, shh, { id: 'motion.stage', cursor: tool[0] === 'MOVE' ? 'finger' : 'pencil', cmd, tip: tool[2],
    down: (mx, my) => { if (tool[0] !== 'MOVE') stroke = { tool: tool[0], pts: [pick(mx, my)] }; else move(mx, my); },
    move,
    up: () => { const d = stroke; stroke = null; if (!d || !C.can(cmd, {})) return;
      if (d.tool === 'PATH') { C.exec('motion.path', { pts: d.pts }); return; }
      const hsh = MA.shape(M.song), pose = MA.poseNow(M.song); if (!hsh || !pose) return;
      C.exec('motion.points', { pts: d.pts.map(q => hsh.kind === 'LATHE' ? [Math.abs(q[0] - pose.x), q[1] - pose.y] : [q[0] - pose.x, q[1] - pose.y]) }); } });
}
// ======================================================================= SOLID's LIBRARY
// where the stage is, while it is open: the folders down the left, the words to find, the items as pictures (each
// made once, a few a frame), a press on one adds it to the scene; a bar and the wheel scroll them
/** @type {Map<string, RgbaCanvas | null>} */ const pics = new Map();
const TW = 84, TH = 74, PW = 72, PH = 54; // (an item's tile, its picture)
/** @param {number} x @param {number} y @param {number} w @param {number} h */
function library(x, y, w, h) {
  const u = MA.ui(), items = MA.libItems();
  G.fill(x - 2, y - 2, w + 4, h + 4, 'black'); G.fill(x, y, w, h, 'g12'); G.frame(x, y, w, h, 'g8');
  K.label('solid.lib.title', x + 8, y + 13, 100, 'LIBRARY', 'ink', 'title');
  const cs = K.cols(x + 112, w - 118, ['1fr', 70, 70], 4);
  K.textField('solid.find', cs[0][0], y + 4, cs[0][1], 18, { cmd: 'solid.find', get: () => MA.ui().q || '', set: (/** @type {string} */ v) => C.exec('solid.find', { value: v }), upper: true, allowEmpty: true, max: 16,
    placeholder: 'find', tip: C.tipOf('solid.find'), font: 'ui' });
  K.button('solid.import', cs[1][0], y + 3, cs[1][1], 20, { cmd: 'solid.import', label: 'IMPORT', icon: undefined, font: 'small' });
  K.button('solid.close', cs[2][0], y + 3, cs[2][1], 20, { cmd: 'solid.lib', args: { on: 0 }, label: 'CLOSE', icon: undefined, font: 'small', tip: 'Close the library: the stage' });
  // the folders
  const fw = 132, fy = y + 30, fh = Math.max(14, Math.min(20, Math.floor((h - 36) / LIB.FOLDERS.length)));
  LIB.FOLDERS.forEach((/** @type {string} */ f, /** @type {number} */ k) => K.button('solid.folder.' + k, x + 6, fy + k * fh, fw, fh - 2, { cmd: 'solid.folder', args: { value: k }, label: f, on: !u.q && (u.folder | 0) === k, font: 'small', tip: 'The ' + f.toLowerCase() + ': ' + LIB.inFolder(f).length }));
  // the items
  const gx = x + fw + 12, gy = fy, gw = w - (gx - x) - 6 - K.SB(), gh = h - (gy - y) - 22, per = Math.max(1, Math.floor(gw / TW)), vis = Math.max(1, Math.floor(gh / TH)), rows = Math.ceil(items.length / per);
  u.top = K.clamp(u.top | 0, 0, Math.max(0, rows - vis));
  G.fill(gx, gy, gw, gh, 'well'); G.frame(gx, gy, gw, gh, 'wellLine2');
  K.region(gx, gy, gw, gh, { id: 'solid.lib.items', tip: 'The items. The wheel scrolls them', cmd: 'view.scroll', under: true, wheel: (/** @type {number} */ d) => { u.top = K.clamp((u.top | 0) - d, 0, Math.max(0, rows - vis)); } });
  let made = 0; const ox = gx + Math.floor((gw - per * TW) / 2);
  for (let r = 0; r < vis; ++r) for (let c = 0; c < per; ++c) {
    const i = (u.top + r) * per + c, it = items[i]; if (!it) break;
    const tx = ox + c * TW, ty = gy + 2 + r * TH, hv = K.over(tx + 1, ty, TW - 2, TH - 2);
    if (hv) G.fill(tx + 1, ty, TW - 2, TH - 2, 'g10');
    const key = it.id; let pic = pics.get(key);
    if (pic === undefined && (LIB.thumbReady(key, PW, PH) || made < 4)) { made++; const c2 = G.rgbaCanvas(PW, PH); if (c2) c2.put(LIB.thumb(key, PW, PH)); pic = c2; pics.set(key, pic); }
    if (pic) G.image(pic.canvas, tx + Math.floor((TW - PW) / 2), ty + 2, PW, PH); else G.fill(tx + Math.floor((TW - PW) / 2) + PW / 2 - 2, ty + PH / 2, 4, 4, 'g8');
    K.elide('solid.lib.name.' + i, tx + 3, ty + PH + 10, TW - 6, it.name, 'ink', 'small', 'center');
    K.region(tx + 1, ty, TW - 2, TH - 2, { id: 'solid.lib.item.' + i, cursor: 'finger', cmd: 'solid.add', args: { item: it.id }, tip: it.name + ', ' + it.folder.toLowerCase() + '. A press adds it',
      click: () => C.exec('solid.add', { item: it.id }), wheel: (/** @type {number} */ d) => { u.top = K.clamp((u.top | 0) - d, 0, Math.max(0, rows - vis)); } });
  }
  K.scrollbar('solid.lib.sb', gx + gw, gy, K.SB(), gh, { pos: u.top | 0, view: vis, total: rows, set: (/** @type {number} */ v) => { u.top = v; }, area: { x: gx, y: gy, w: gw, h: gh } });
  K.label('solid.lib.count', gx, y + h - 10, gw, (u.q ? 'FOUND ' : '') + items.length + (items.length === 1 ? ' SOLID' : ' SOLIDS') + (u.q ? '' : ' IN ' + LIB.FOLDERS[u.folder | 0]), 'g5', 'small');
}
// CHANNEL: the chip's picture, the picked channel's frame outlined where it is (flat: its place and size); a drag on
// the picture moves the channel, one undo step
/** @param {number} x @param {number} y @param {number} w @param {number} h */
function layerStage(x, y, w, h) {
  const s = M.song, i = vid.ui().sel | 0, k = Math.min(w / vid.W, h / vid.H), sw = Math.round(vid.W * k), shh = Math.round(vid.H * k), sx = x + Math.round((w - sw) / 2), sy = y + Math.round((h - shh) / 2);
  const cv = vid.canvas(); if (cv) G.image(cv, sx, sy, sw, shh); else G.fill(sx, sy, sw, shh, 'black');
  const z = (vid.get(s, i, 'zoom') | 0) / 256, fw = vid.W * z * k, fh = vid.H * z * k, cx = sx + (vid.W / 2 + (vid.get(s, i, 'x') | 0)) * k, cy = sy + (vid.H / 2 + (vid.get(s, i, 'y') | 0)) * k;
  G.clip(sx, sy, sw, shh); G.frame(Math.round(cx - fw / 2), Math.round(cy - fh / 2), Math.round(fw), Math.round(fh), 'amber'); G.fill(cx - 7, cy, 15, 1, 'white'); G.fill(cx, cy - 7, 1, 15, 'white'); G.unclip();
  /** @type {{ mx: number, my: number, x: number, y: number } | null} */ let d = null;
  const move = (/** @type {number} */ mx, /** @type {number} */ my) => { if (!d) return; const m = { merge: K.drag ? 'drag:' + K.drag.t0 : null };
    C.exec('vid.x', { ch: i, value: Math.round(d.x + (mx - d.mx) / k) }, m); C.exec('vid.y', { ch: i, value: Math.round(d.y + (my - d.my) / k) }, m); };
  K.region(sx, sy, sw, shh, { id: 'motion.stage', cursor: 'finger', cmd: 'motion.layer', args: { ch: i }, tip: 'Channel ' + (i + 1) + ' on the picture. A drag moves it',
    down: (mx, my) => { d = { mx, my, x: vid.get(s, i, 'x') | 0, y: vid.get(s, i, 'y') | 0 }; }, move, up: () => { d = null; } });
}
// CHANNEL's panel: which channel; its place, size and turn as bars; RESET
const LAYER = /** @type {[string, string, number, number][]} */ ([['vid.x', 'X', -320, 320], ['vid.y', 'Y', -200, 200], ['vid.zoom', 'SIZE', 32, 1024], ['vid.eye', 'DEPTH', 64, 1024], ['vid.rotX', 'TILT', -360, 360], ['vid.rotY', 'TURN', -360, 360], ['vid.rotZ', 'SPIN', -360, 360]]);
/** @param {number} x @param {number} y @param {number} w */
function layer(x, y, w) {
  const s = M.song, i = vid.ui().sel | 0;
  K.seg('motion.ch', x + 6, y, 4 * 30, 20, { items: [0, 1, 2, 3].map(k => ({ cmd: 'vid.sel', args: { ch: k }, label: String(k + 1) })), col: 'amber', ink: 'black', idOf: k => 'motion.ch' + k });
  K.elide('motion.chName', x + 6 + 4 * 30 + 8, y + 10, w - 4 * 30 - 100, 'CHANNEL ' + (i + 1) + ' · ' + vid.get(s, i, 'gen'), 'ink', 'ui');
  K.button('motion.home', x + w - 6 - 76, y, 76, 20, { cmd: 'motion.home', args: { ch: i }, font: 'small' });
  let yy = y + 26; const c2 = K.cols(x + 6, w - 12, ['1fr', '1fr'], 4);
  LAYER.forEach(([id, label, min, max], j) => { const b = C.bind(id, { ch: i }), c = j < 2 ? c2[j] : j < 4 ? c2[j - 2] : null;
    const at = c ? c : [x + 6, w - 12], ry = j < 2 ? yy : j < 4 ? yy + 22 : yy + 44 + (j - 4) * 22;
    K.bar('motion.layer.' + id.slice(4), at[0], ry, at[1], 18, Object.assign(b, { label, min, max, set: K.onChange({ get: b.get, set: b.set }), col: 'amber' })); });
  yy += 44 + 3 * 22 + 4;
  K.elide('motion.layerNote', x + 8, yy + 9, w - 16, 'CHANNEL 1 IS ON TOP. TO ANIMATE A SHAPE, USE SCENE AND SHAPE', 'g5', 'small');
}
// the tabs at the panel's foot
/** @param {number} x @param {number} y @param {number} w @param {boolean} scene */
function tabs(x, y, w, scene) {
  const keys = scene ? ['SCENE', 'SHAPE', 'CHANNEL'] : ['SCENE', 'CHANNEL'], tw = Math.floor((w - 12) / keys.length), now = MA.tabNow(M.song);
  keys.forEach((key, k) => K.button('motion.tab.' + key, x + 6 + k * tw, y, tw - 2, 20, { cmd: 'motion.tab', args: { key }, label: key, on: now === key, font: 'small' }));
}
// ======================================================================= the panel, down the right
const SHORT = /** @type {Record<string, string>} */ ({ SPRITE: 'SPRT', LETTER: 'LETR', TEAPOT: 'TPOT' });
const shortOf = (/** @type {MotionShape} */ q) => q.kind === 'CHART' ? MA.nameOf(q).split(' ')[0] : q.kind === 'MODEL' ? MA.nameOf(q).replace(/[^A-Z0-9]/g, '') || 'MODL' : SHORT[q.kind] || q.kind;
/** a setting of the shape, or a number of its pose: a choice as a list, a number as a bar
 * @param {string} cmd @param {any} q @param {number} x @param {number} y @param {number} w */
function control(cmd, q, x, y, w) {
  const b = C.bind(cmd, { key: q.key });
  if (q.list) K.pick('motion.' + cmd.slice(7) + '.' + q.key, x, y, w, 18, Object.assign(b, { label: q.short || q.label, lw: 64, opts: q.list }));
  else K.bar('motion.' + cmd.slice(7) + '.' + q.key, x, y, w, 18, Object.assign(b, { label: q.label, min: q.min, max: q.max, set: K.onChange({ get: b.get, set: b.set }), col: 'amber' }));
}
/** @param {boolean} solid @param {number} x @param {number} y @param {number} w @param {number} h */
function panel(solid, x, y, w, h) {
  const s = M.song, u = MA.ui(), sc = MA.scene(s), sh = MA.shape(s);
  G.fill(x, y, w, h, 'g12'); G.frame(x, y, w, h, 'g8');
  K.label('motion.title', x + 8, y + 11, 70, solid ? 'SOLID' : 'MOTION', 'ink', 'title');
  const bw = Math.floor((w - 86) / 4);
  for (let k = 0; k < 4; ++k) K.button('motion.scene.' + k, x + 80 + k * bw, y + 3, bw - 2, 18, { cmd: 'motion.scene', args: { value: k }, label: 'SCENE ' + (k + 1), on: (u.scene | 0) === k, col: MA.scene(s, k) ? 'amber' : undefined, font: 'small' });
  let yy = y + 26;
  if (MA.tabNow(s) === 'CHANNEL') { tabs(x, yy, w, !!sc); layer(x, yy + 28, w); return; }
  if (!sc) {
    K.button('motion.new', x + 6, yy, 130, 20, { cmd: 'motion.new', primary: true });
    K.label('motion.none1', x + 8, yy + 36, w - 16, solid ? '3D MODELS, ANIMATED WITH KEYFRAMES' : '2D SHAPES, ANIMATED WITH KEYFRAMES', 'g5', 'small');
    K.label('motion.none2', x + 8, yy + 50, w - 16, 'TIMED IN BARS. PICK A CHANNEL TO SHOW IT ON', 'g5', 'small');
    tabs(x, yy + 66, w, false);
    return;
  }
  // the shapes to add: MOTION's kinds; SOLID's LIBRARY (where the stage is) and a model of one's own
  if (solid) { const cs = K.cols(x + 6, w - 12, ['2fr', '1fr', '1fr'], 2);
    K.button('motion.lib', cs[0][0], yy, cs[0][1], 20, { cmd: 'solid.lib', label: 'LIBRARY', on: !!u.lib, font: 'small', primary: !u.lib });
    K.button('motion.chart', cs[1][0], yy, cs[1][1], 20, { cmd: 'solid.add', args: { kind: 'CHART' }, label: 'CHART', font: 'small' });
    K.button('motion.import', cs[2][0], yy, cs[2][1], 20, { cmd: 'solid.import', label: 'IMPORT', font: 'small' });
    yy += 26; }
  else { const kinds = MO.KINDS, per = kinds.length, aw = Math.floor((w - 12) / per);
    kinds.forEach((/** @type {string} */ kind, /** @type {number} */ i) => K.button('motion.add.' + kind, x + 6 + (i % per) * aw, yy + Math.floor(i / per) * 22, aw - 2, 20, { cmd: 'motion.add', args: { kind }, label: kind, font: 'small' }));
    yy += Math.ceil(kinds.length / per) * 22 + 4; }
  // the scene's shapes, eight a row (both programs' are on the one stage)
  const lw = Math.floor((w - 12) / 8);
  if (!sc.shapes.length) K.label('motion.noshape', x + 8, yy + 10, w - 16, 'NO SHAPES YET: ADD ONE ABOVE', 'g5', 'small');
  sc.shapes.forEach((q, i) => K.button('motion.pick.' + i, x + 6 + (i % 8) * lw, yy + Math.floor(i / 8) * 20, lw - 2, 18, { cmd: 'motion.pick', args: { value: i }, label: shortOf(q).slice(0, 4), on: MA.sel(s) === i, font: 'small', tip: 'Shape ' + (i + 1) + ': ' + MA.nameOf(q).toLowerCase() }));
  yy += Math.max(1, Math.ceil(sc.shapes.length / 8)) * 20 + 2;
  { const cs = K.cols(x + 6, w - 12, [70, 24, 24, 8, '1fr', '1fr', '1fr'], 2);
    K.button('motion.del', cs[0][0], yy, cs[0][1], 20, { cmd: 'motion.del', label: 'REMOVE', icon: undefined, font: 'small' });
    K.button('motion.back', cs[1][0], yy, cs[1][1], 20, { cmd: 'motion.raise', args: { d: -1 }, label: '' });
    K.button('motion.front', cs[2][0], yy, cs[2][1], 20, { cmd: 'motion.raise', args: { d: 1 }, label: '' });
    MA.TOOLS.forEach((/** @type {string[]} */ t, /** @type {number} */ i) => K.button('motion.tool.' + t[0], cs[4 + i][0], yy, cs[4 + i][1], 20, { cmd: 'motion.tool', args: { key: t[0] }, label: t[1], font: 'small' })); }
  yy += 26;
  // the timeline: the cursor, its keys, the tween that leaves the key
  { const cs = K.cols(x + 6, w - 12, [22, 64, 22, '1fr', '1fr'], 2);
    K.button('motion.kprev', cs[0][0], yy, cs[0][1], 20, { cmd: 'motion.keyGo', args: { d: -1 }, label: '' });
    K.label('motion.time', cs[1][0], yy + 10, cs[1][1], MA.timeText(vid.playing() ? MO.timeIn(sc, MA.songTime(s)) : MA.at(s)), 'ink', 'ui', 'center');
    K.button('motion.knext', cs[2][0], yy, cs[2][1], 20, { cmd: 'motion.keyGo', args: { d: 1 }, label: '' });
    K.button('motion.key', cs[3][0], yy, cs[3][1], 20, { cmd: 'motion.key', label: '+ KEY', icon: undefined, font: 'small' });
    K.button('motion.keyDel', cs[4][0], yy, cs[4][1], 20, { cmd: 'motion.keyDel', label: '- KEY', icon: undefined, font: 'small' }); }
  yy += 24;
  { // a row a shape: its keys; the bars and beats ruled; the cursor. A press or a drag moves the cursor
    // (the camera's keys, 43.34, on a row of their own at the top: SOLID's, or a scene whose camera is keyed)
    const cam = solid || MA.camKeyed(s) ? 1 : 0, n = MO.len(sc), rows = Math.max(4, sc.shapes.length + cam), rh = rows > 12 ? 4 : rows > 8 ? 6 : 7, tx = x + 6, tw = w - 12, th = rows * rh + 4, px = (/** @type {number} */ t) => tx + 1 + Math.round((tw - 3) * t / n);
    G.fill(tx, yy, tw, th, 'well'); G.frame(tx, yy, tw, th, 'wellLine2');
    for (let t = 4; t < n; t += 4) G.fill(px(t), yy + 1, 1, th - 2, t % 16 ? 'g3' : 'g6');
    if (cam) { G.fill(tx + 1, yy + 2, tw - 2, rh, 'g2'); for (const key of sc.camKeys || []) G.fill(px(Math.min(n, key.t)) - 1, yy + 3, 3, rh - 2, 'play'); }
    sc.shapes.forEach((q, j) => { const i = j + cam; if (MA.sel(s) === j) G.fill(tx + 1, yy + 2 + i * rh, tw - 2, rh, 'g4'); for (const key of q.keys) G.fill(px(Math.min(n, key.t)) - 1, yy + 3 + i * rh, 3, rh - 2, key.wait ? 'rec' : MA.sel(s) === j ? 'amber' : 'g9'); });
    const cur = vid.playing() ? MO.timeIn(sc, MA.songTime(s)) : MA.at(s); G.fill(px(cur), yy + 1, 1, th - 2, vid.playing() ? K.PLAYHEAD : 'white');
    const go = (/** @type {number} */ mx) => C.exec('motion.at', { value: K.clamp(Math.round((mx - tx - 1) * n / (tw - 3)), 0, n) });
    K.region(tx, yy, tw, th, { id: 'motion.timeline', cursor: 'finger', cmd: 'motion.at', tip: solid || MA.camKeyed(s) ? 'The timeline: the camera\'s keys on the top row, then a row a shape. A press moves the cursor' : 'The timeline: a row a shape, its keys. A press moves the cursor', down: go, move: go });
    yy += th + 4; }
  // SCENE or SHAPE
  const tab = MA.tabNow(s);
  tabs(x, yy, w, true);
  yy += 26;
  const c2 = K.cols(x + 6, w - 12, ['1fr', '1fr'], 4), c3 = K.cols(x + 6, w - 12, ['1fr', '1fr', '1fr'], 4);
  /** @param {string} id @param {number[]} c @param {string} cmd @param {object} args @param {string} label @param {number} min @param {number} max */
  const bar = (id, c, cmd, args, label, min, max) => { const b = C.bind(cmd, args); K.bar(id, c[0], yy, c[1], 18, Object.assign(b, { label, min, max, set: K.onChange({ get: b.get, set: b.set }), col: 'amber' })); };
  if (tab === 'SHAPE' && sh) {
    const props = MA.propsOf(sh);
    props.forEach((/** @type {any} */ q, /** @type {number} */ i) => control('motion.set', q, c2[i % 2][0], yy + Math.floor(i / 2) * 22, c2[i % 2][1]));
    yy += Math.ceil(props.length / 2) * 22;
    if (sh.kind === 'TEXT' || sh.kind === 'LETTER') {
      K.textField('motion.text', x + 6, yy, w - 12, 18, { cmd: 'motion.text', get: () => { const q = MA.shape(M.song); return q ? q.text || '' : ''; }, set: (/** @type {string} */ v) => C.exec('motion.text', { value: v }), upper: true, allowEmpty: true, max: sh.kind === 'LETTER' ? 8 : 24,
        placeholder: 'the words', tip: C.tipOf('motion.text'), font: 'ui' });
      yy += 22;
    }
    if (sh.kind === 'CHART') { // its numbers, typed; GROW: keys that build it up a piece at a time
      K.textField('motion.data', x + 6, yy, w - 12 - 74, 18, { cmd: 'solid.data', get: () => { const q = MA.shape(M.song); return q ? String(q.data == null ? '' : q.data) : ''; }, set: (/** @type {string} */ v) => C.exec('solid.data', { value: v }), upper: true, allowEmpty: true, max: 64,
        placeholder: 'the numbers', tip: C.tipOf('solid.data'), font: 'ui' });
      K.button('motion.grow', x + w - 6 - 70, yy - 1, 70, 20, { cmd: 'solid.grow', label: 'GROW', icon: undefined, font: 'small' });
      yy += 22;
    }
    // the key at or before the cursor: how it leaves, whether it waits; then the pose at the cursor (a change is a key there)
    K.pick('motion.ease', x + 6, yy, w - 12 - 74, 18, Object.assign(C.bind('motion.ease', {}), { label: 'TWEEN', lw: 56, opts: MO.EASES }));
    K.button('motion.wait', x + w - 6 - 70, yy - 1, 70, 20, { cmd: 'motion.wait', label: 'WAIT', font: 'small' });
    yy += 22;
    MA.poseOf(sh).forEach((/** @type {any} */ q, /** @type {number} */ i) => control('motion.pose', q, c3[i % 3][0], yy + Math.floor(i / 3) * 22, c3[i % 3][1]));
    return;
  }
  { const cs = K.cols(x + 6, w - 12, ['1fr', 70, 84], 4);
    bar('motion.bars', cs[0], 'motion.bars', {}, 'BARS', 1, MO.MAX_BARS);
    K.button('motion.loop', cs[1][0], yy - 1, cs[1][1], 20, { cmd: 'motion.loop', label: 'LOOP', icon: undefined, font: 'small' });
    K.button('motion.remove', cs[2][0], yy - 1, cs[2][1], 20, { cmd: 'motion.remove', label: 'REMOVE', icon: undefined, font: 'small' }); }
  yy += 22;
  K.label('motion.slotL', x + 8, yy + 9, 78, 'PLAYS INTO', 'ink', 'small');
  { const sw = Math.floor((w - 98) / 8); for (let k = 0; k < 8; ++k) K.button('motion.slot.' + k, x + 90 + k * sw, yy, sw - 2, 18, { cmd: 'motion.slot', args: { value: k }, label: String(k + 1), on: (sc.slot | 0) === k, col: 'amber', font: 'small', tip: 'Drawn into slot ' + (k + 1) + ' of the clip memory as it plays' }); }
  yy += 22;
  K.label('motion.airL', x + 8, yy + 9, 78, 'ON CHANNEL', 'ink', 'small');
  for (let i = 0; i < 4; ++i) K.button('motion.air.' + i, x + 90 + i * 28, yy, 26, 18, { cmd: 'motion.air', args: { ch: i }, label: String(i + 1), font: 'small' });
  K.pick('motion.track', x + 90 + 4 * 28 + 6, yy, w - 96 - 4 * 28 - 6, 18, Object.assign(C.bind('motion.track', {}), { label: 'NOTES', lw: 44, opts: ['NONE'].concat(s.tracks.map(t => t.name)) }));
  yy += 22;
  bar('motion.bg', c2[0], 'motion.bg', {}, 'BACKGROUND', 0, 255); bar('motion.amb', c2[1], 'solid.amb', {}, 'AMBIENT', 0, 100);
  yy += 22;
  if (solid || MA.camKeyed(s)) { // the camera keyed (43.34): a key at the cursor, taken away, its tween
    const cs = K.cols(x + 6, w - 12, [64, 64, '1fr'], 4);
    K.button('motion.camKey', cs[0][0], yy - 1, cs[0][1], 20, { cmd: 'solid.camKey', label: '+ CAM', icon: undefined, font: 'small' });
    K.button('motion.camKeyDel', cs[1][0], yy - 1, cs[1][1], 20, { cmd: 'solid.camKeyDel', label: '- CAM', icon: undefined, font: 'small' });
    K.pick('motion.camEase', cs[2][0], yy, cs[2][1], 18, Object.assign(C.bind('solid.camEase', {}), { label: 'CAM TWEEN', lw: 70, opts: MO.EASES }));
    yy += 22;
  }
  Object.keys(MA.CAM).forEach((key, i) => bar('motion.cam.' + key, c3[i], 'solid.cam', { key }, MA.CAM[key][0].replace('CAMERA ', 'CAM '), MA.CAM[key][2], MA.CAM[key][3]));
  yy += 22;
  for (let n = 0; n < 2; ++n) { Object.keys(MA.LIGHT).forEach((key, i) => bar('motion.light.' + n + key, c3[i], 'solid.light', { n, key }, 'L' + (n + 1) + ' ' + MA.LIGHT[key][0], MA.LIGHT[key][2], MA.LIGHT[key][3])); yy += 22; }
  // what it costs the chip: the frame's cycles against a frame's, the rate that leaves, its bytes of the clip memory
  const cost = MA.cost(s);
  if (cost && yy + 34 <= y + h) {
    const f = Math.min(1, cost.cost / cost.budget), mw = w - 12;
    G.fill(x + 6, yy + 2, mw, 6, 'well'); G.fill(x + 6, yy + 2, Math.max(1, Math.round(mw * f)), 6, cost.cost > cost.budget ? 'rec' : 'play');
    K.label('motion.cost1', x + 8, yy + 16, w - 16, 'FRAME ' + Math.round(cost.cost / 1000) + 'K OF ' + Math.round(cost.budget / 1000) + 'K CYCLES: ' + Math.round(cost.rate) + ' FPS' + (cost.tris ? ', ' + cost.tris + ' TRIANGLES' : ''), cost.cost > cost.budget ? 'rec' : 'ink', 'small');
    K.label('motion.cost2', x + 8, yy + 28, w - 16, 'MEMORY ' + (cost.bytes / 1024).toFixed(1) + ' KB OF THE CLIP MEMORY\'S ' + Math.round(cost.ram / 1024), 'g5', 'small');
    K.region(x + 6, yy, mw, 34, { id: 'motion.cost', tip: 'Read only: what the scene costs the chip now. Past a frame, its rate falls' });
  }
}
V.vidViews = V.vidViews || {};
V.vidViews.MOTION = { canvas: stage, panel: (x, y, w, h) => panel(false, x, y, w, h) };
V.vidViews.SOLID = { canvas: (x, y, w, h) => { if (MA.ui().lib && MA.scene(M.song) && MA.tabNow(M.song) !== 'CHANNEL') library(x, y, w, h); else stage(x, y, w, h); }, panel: (x, y, w, h) => panel(true, x, y, w, h) };
})();
