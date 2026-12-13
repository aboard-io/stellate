// STELLATE 88: LO-RES MOTION and SOLID (docs/STELLATE88.md 43.33, 43.34; HI-RES's, os/hires/pages/v-motion.js). Two
// views of VID for a finger: the stage (HI-RES's own: a drag does what the tool says) across the top held upright, on
// the left on its side; beside or under it the rows: the scene, the shapes to add (MOTION's flat ones; SOLID's
// LIBRARY, which while open takes the rows: its folder, the words to find, the items as pictures; A CHART), the shape picked, the tools, the timeline's cursor and keys, the shape's settings and its pose at the
// cursor, then the scene (its length, where it plays; on SOLID the camera and the lights) and what it costs the chip.
// lo-vid.js adds the views (LO.motionView) and their commands (LO.MOTION_COVERS, LO.SOLID_COVERS).
(function () {
'use strict';
const M = window.S88, K = window.S88K, V = window.S88V, C = window.S88C, LO = /** @type {S88LoRes} */ (V.lo);
const A = window.S88App, MA = A.motion, MO = window.S88Motion, LIB = window.S88SolidLib;
// ---- rows
const blank = { label: '' };
const btn = (/** @type {string} */ cmd, /** @type {any} */ args, /** @type {string} */ label, /** @type {any} */ o = null) => {
  const art = C.iconOf(cmd, args);
  const icon = art && window.S88G.iconSizes(art).includes(24) ? art : null;
  return { btn: Object.assign({ cmd, args, label, icon }, o || {}) };
};
const bar = (/** @type {string} */ cmd, /** @type {any} */ args, /** @type {string} */ label, /** @type {number} */ min, /** @type {number} */ max) => ({ h: LO.ROW, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => {
  const b = C.bind(cmd, args), set = (/** @type {number} */ v) => { if (v !== b.get()) C.exec(cmd, Object.assign({}, args, { value: v }), { merge: K.drag ? 'drag:' + K.drag.t0 : null }); };
  return LO.bar('lo.mo.' + cmd.replace('.', '-') + Object.values(args).map(v => '.' + v).join(''), x, y, w, h, /** @type {any} */ (Object.assign(b, { min, max, set })), label, 'amber'); } });
const pick = (/** @type {string} */ cmd, /** @type {any} */ args, /** @type {string} */ label) => ({ pick: cmd, args, label });
// the timeline's keys: the camera's along the top half (43.34), the picked shape's along the bottom (a key that waits,
// red), the bars and beats ruled, the cursor; a tap or a drag along it moves the cursor
const keysRow = (/** @type {MotionScene} */ sc, /** @type {MotionShape | null} */ sh) => ({ h: LO.ROW, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => {
  const G = window.S88G, n = MO.len(sc), px = (/** @type {number} */ t) => x + 2 + Math.round((w - 5) * Math.min(n, t) / n), half = Math.floor((h - 4) / 2);
  G.fill(x, y, w, h, 'well'); G.frame(x, y, w, h, 'wellLine2');
  for (let t = 4; t < n; t += 4) G.fill(px(t), y + 1, 1, h - 2, t % 16 ? 'g3' : 'g6');
  for (const k of sc.camKeys || []) G.fill(px(k.t) - 1, y + 2, 3, half, 'play');
  if (sh) for (const k of sh.keys) G.fill(px(k.t) - 1, y + 2 + half, 3, half, k.wait ? 'rec' : 'amber');
  G.fill(px(MA.at(M.song)), y + 1, 1, h - 2, 'white');
  const go = (/** @type {number} */ mx) => C.exec('motion.at', { value: Math.max(0, Math.min(n, Math.round((mx - x - 2) * n / (w - 5)))) }, { merge: K.drag ? 'drag:' + K.drag.t0 : null });
  return K.region(x, y, w, h, { id: 'lo.mo.keys', cursor: 'ew', cmd: 'motion.at', axis: 'x', tip: 'The keys: the camera\'s along the top, the shape\'s below. Tap or drag to move the cursor', down: go, move: go });
} });
const rowsOf = (/** @type {any[]} */ cells, /** @type {number} */ per) => { const out = []; for (let k = 0; k < cells.length; k += per) out.push({ row: cells.slice(k, k + per).concat(Array(per - Math.min(per, cells.length - k)).fill(blank)) }); return out; };
const perRow = (/** @type {number} */ w, /** @type {number} */ min) => Math.max(2, Math.floor((w - K.SB() - LO.GAP + 2) / (min + 2)));
/** a setting or a number of the pose: a choice as a list, a number as a bar */
const control = (/** @type {string} */ cmd, /** @type {any} */ q) => q.list ? pick(cmd, { key: q.key }, q.label) : bar(cmd, { key: q.key }, q.label, q.min, q.max);
// CHANNEL: a channel moved whole, its place, size and turn (HI-RES's CHANNEL tab); the stage shows it while picked
const VB = (/** @type {string} */ cmd, /** @type {number} */ ch, /** @type {string} */ label, /** @type {number} */ min, /** @type {number} */ max) => bar(cmd, { ch }, label, min, max);
function layerRows(/** @type {number} */ w) {
  const s = M.song, i = A.vid.ui().sel | 0;
  return [{ head: 'LAYER ' + (i + 1) + ' · ' + A.vid.get(s, i, 'gen') }, ...rowsOf([0, 1, 2, 3].map(ch => btn('vid.sel', { ch }, String(ch + 1), { on: i === ch })), w < 150 ? 2 : 4),
    VB('vid.x', i, 'X', -320, 320), VB('vid.y', i, 'Y', -200, 200), VB('vid.zoom', i, 'SIZE', 32, 1024), VB('vid.eye', i, 'DEPTH', 64, 1024),
    VB('vid.rotX', i, 'TILT', -360, 360), VB('vid.rotY', i, 'TURN', -360, 360), VB('vid.rotZ', i, 'SPIN', -360, 360), btn('motion.home', { ch: i }, 'RESET')];
}
// SOLID's LIBRARY: CLOSE and IMPORT, the folder, the words to find, then the items as pictures, a few a row; a tap adds one
/** @type {Map<string, RgbaCanvas | null>} */ const pics = new Map();
let madeAt = 0, made = 0;
function libRows(/** @type {number} */ w) {
  const u = MA.ui(), items = /** @type {{ id: string, name: string, folder: string }[]} */ (MA.libItems()), per = Math.max(2, Math.floor((w - K.SB() - LO.GAP) / 92)), out = /** @type {any[]} */ ([]);
  out.push({ row: [btn('solid.import', {}, 'IMPORT', { icon: 'import' }), btn('solid.lib', { on: 0 }, '', { icon: 'windowClose', w: 30, tip: 'Close the library' })] }, pick('solid.folder', {}, 'FOLDER'), { field: 'solid.find', args: {}, max: 16, upper: true },
    { text: (u.q ? 'FOUND ' : '') + items.length + (items.length === 1 ? ' SOLID' : ' SOLIDS') + (u.q ? '' : ' IN ' + LIB.FOLDERS[u.folder | 0]), col: 'g5' });
  for (let k = 0; k < items.length; k += per) {
    const some = items.slice(k, k + per);
    out.push({ h: 72, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ ww, /** @type {number} */ h) => {
      const G = window.S88G, cs = K.cols(x, ww, some.map(() => '1fr').concat(Array(per - some.length).fill('1fr')), LO.GAP), now = K.now();
      if (now !== madeAt) { madeAt = now; made = 0; }
      some.forEach((it, j) => {
        const [tx, tw] = cs[j], pw = Math.min(tw - 4, 72), ph = Math.round(pw * 0.75);
        G.fill(tx, y, tw, h, 'g12'); G.frame(tx, y, tw, h, 'g8');
        let pic = pics.get(it.id);
        if (pic === undefined && (LIB.thumbReady(it.id, 72, 54) || made < 3)) { made++; const c = G.rgbaCanvas(72, 54); if (c) c.put(LIB.thumb(it.id, 72, 54)); pic = c; pics.set(it.id, pic); }
        if (pic) G.image(pic.canvas, tx + Math.floor((tw - pw) / 2), y + 2, pw, ph);
        K.elide('lo.so.lib.name.' + (k + j), tx + 2, y + h - 8, tw - 4, it.name, 'ink', 'small', 'center');
        K.region(tx, y, tw, h, { id: 'lo.so.lib.' + (k + j), cursor: 'finger', cmd: 'solid.add', args: { item: it.id }, tip: it.name + ', ' + it.folder.toLowerCase() + '. A tap adds it', click: () => C.exec('solid.add', { item: it.id }) });
      });
      return null;
    } });
  }
  return out;
}
LO.opts['motion.scene'] = () => MA.sceneNames(M.song).map((label,k)=>{
  const sc=MA.scene(M.song,k);
  const icon=sc ? (sc.shapes.some((/** @type {MotionShape} */ sh)=>MO.isSolid(sh.kind))?'filmSolid':'filmMotion') : 'plus';
  return {label,icon,hint:MA.sceneRoute(M.song,k)};
});
function rows(/** @type {boolean} */ solid, /** @type {number} */ w) {
  const s = M.song, sc = MA.scene(s), sh = MA.shape(s);
  const draft=A.sceneDraft();
  if (draft) return [
    {head:MA.sceneTitle(sc)},
    {row:[btn('spl.picture',{scene:'apply'},'UPDATE',{tip:'Keep these settings'}),
      btn('spl.picture',{scene:'cancel'},'CANCEL',{tip:'Leave the scene unchanged'})]},
    ...LO.pictureRows(draft,true),
    {draw:(/** @type {number} */ x,/** @type {number} */ y,/** @type {number} */ w,/** @type {number} */ h)=>
      LO.bar('lo.mo.seek',x,y,w,h,{cmd:'spl.picture',args:{scene:'play'},min:0,max:MO.len(MA.scene(draft.song,draft.k)),step:1,
        get:()=>Math.floor(draft.at),set:at=>C.exec('spl.picture',{scene:'play',at})},'STEP','select')}
  ];
  const tabs=sc ? ['SCENE','SHAPE','CHANNEL'] : ['SCENE','CHANNEL'];
  const compact=w<tabs.length*54+20;
  const out=/** @type {any[]} */ ([{row:tabs.map(key=>{
    const icon=key==='SCENE'?'scene':key==='SHAPE'?'shShape':'pVid';
    return btn('motion.tab',{key},compact?'':key==='CHANNEL'?'LAYER':key,{icon:compact?icon:null});
  })}]);
  if (MA.tabNow(s) === 'CHANNEL') return out.concat(layerRows(w));
  out.push(pick('motion.scene', {}, ''));
  if (!sc) return out.concat([btn('motion.new', {independent:1}, 'NEW SCENE'), { text: 'TAP A LOOP TO TRY IT IN SCRIPT.', col: 'g5' }]);
  if (sc.panel?.src) out.push(btn('spl.picture',{scene:'open'},'CONTROLS',
    {icon:'pMix',tip:'Try the saved controls on the stage'}),btn('spl.open',{name:'pictures/current',preview:true},'SCRIPT',
    {icon:'studyCode',tip:'Reopen this picture and its controls',click:()=>V.openPictureScript('pictures/current')}));
  if (solid && MA.ui().lib) return out.concat(libRows(w));
  if (solid) out.push({ head: 'ADD A SOLID' }, { row: [btn('solid.lib', { on: 1 }, 'LIBRARY'), btn('solid.import', {}, 'IMPORT')] }, btn('solid.add', { kind: 'CHART' }, 'A CHART'));
  else out.push({ head: 'ADD A SHAPE' }, ...rowsOf(MO.KINDS.map((/** @type {string} */ kind) => btn('motion.add', { kind }, kind)), Math.min(4, perRow(w, 60))));
  if (sc.shapes.length) out.push({ head: 'THE SHAPE' }, pick('motion.pick', {}, 'SHAPE'), { row: [btn('motion.del', {}, 'REMOVE'), btn('motion.raise', { d: -1 }, 'BEHIND'), btn('motion.raise', { d: 1 }, 'IN FRONT')] });
  out.push({ head: 'A DRAG ON THE STAGE' }, { row: MA.TOOLS.map((/** @type {string[]} */ t) => btn('motion.tool', { key: t[0] }, t[1])) });
  out.push({ head: 'THE TIMELINE: ' + MA.timeText(MA.at(s)) }, keysRow(sc, sh), bar('motion.at', {}, 'CURSOR', 0, MO.len(sc)));
  if (sh) {
    out.push({ row: [btn('motion.keyGo', { d: -1 }, 'KEY'), btn('motion.keyGo', { d: 1 }, 'KEY')] }, { row: [btn('motion.key', {}, 'SET KEY'), btn('motion.keyDel', {}, 'DROP KEY')] });
    out.push(pick('motion.ease', {}, 'TWEEN'), btn('motion.wait', {}, 'WAIT FOR A NOTE'));
    if (solid && MO.isSolid(sh.kind)) out.push(btn('solid.spin', {}, 'SPIN OVER THE TIMELINE'));
    out.push({ head: MA.nameOf(sh) }, ...MA.propsOf(sh).map((/** @type {any} */ q) => control('motion.set', q)));
    if (sh.kind === 'TEXT' || sh.kind === 'LETTER') out.push({ field: 'motion.text', args: {}, max: sh.kind === 'LETTER' ? 8 : 24, upper: sh.kind==='LETTER' });
    if (sh.kind === 'CHART') out.push({ field: 'solid.data', args: {}, max: 64, upper: true }, btn('solid.grow', {}, 'GROW, A PIECE AT A TIME'));
    out.push({ head: 'ITS POSE AT THE CURSOR' }, ...MA.poseOf(sh).map((/** @type {any} */ q) => control('motion.pose', q)));
  }
  out.push({head:'THE SCENE'});
  if (!sc.panel?.src) out.push({field:'motion.name',args:{},max:16,upper:false});
  out.push(bar('motion.bars', {}, 'BARS', 1, MO.MAX_BARS), btn('motion.loop', {}, 'LOOP'), ...(sc.slot<A.vid.CLIP_SLOTS?[pick('motion.slot', {}, 'PLAYS INTO')]:[]),
    { text: 'SET LAYER', col: 'g5' }, ...rowsOf([0, 1, 2, 3].map(ch => btn('motion.air', { ch }, String(ch + 1))), w < 150 ? 2 : 4), pick('motion.track', {}, 'NOTES FROM'), bar('motion.bg', {}, 'BACKGROUND', 0, 255));
  if (solid) {
    out.push({ head: 'CAMERA AND LIGHTS' + (MA.camKeyed(s) ? ', KEYED' : '') }, { row: [btn('solid.camKey', {}, '+ CAM KEY'), btn('solid.camKeyDel', {}, '- CAM KEY')] }, pick('solid.camEase', {}, 'CAMERA TWEEN'), ...Object.keys(MA.CAM).map(key => bar('solid.cam', { key }, MA.CAM[key][0], MA.CAM[key][2], MA.CAM[key][3])), bar('solid.amb', {}, 'ROOM LIGHT', 0, 100));
    for (let n = 0; n < 2; ++n) for (const key of Object.keys(MA.LIGHT)) out.push(bar('solid.light', { n, key }, 'LIGHT ' + (n + 1) + ' ' + MA.LIGHT[key][0], MA.LIGHT[key][2], MA.LIGHT[key][3]));
  }
  const cost = MA.cost(s);
  if (cost) out.push({ text: 'FRAME ' + Math.round(cost.cost / 1000) + 'K OF ' + Math.round(cost.budget / 1000) + 'K: ' + Math.round(cost.rate) + ' FPS', col: cost.cost > cost.budget ? 'rec' : 'g5' }, { text: 'MEMORY ' + (cost.bytes / 1024).toFixed(1) + ' KB', col: 'g5' });
  out.push(btn('motion.remove', {}, 'REMOVE THE SCENE'));
  return out;
}
// b: the room under VID's title. On its side the stage on the left; held upright, across the top
LO.motionView = (/** @type {{x: number, y: number, w: number, h: number}} */ b, /** @type {boolean} */ solid) => {
  const view = V.vidViews && V.vidViews.MOTION; if (!view) return;
  // Four switches, three gaps and the scroll bar must fit beside the stage.
  const minPanel = A.sceneDraft() ? 4*26+4*LO.GAP+K.SB()+2 : 132;
  const side = b.h < 260, cw = side ? Math.min(Math.round(b.h * MO.W / MO.H), b.w - minPanel) : b.w, ch = Math.round(cw * MO.H / MO.W);
  view.canvas(b.x + 2, b.y + 2, cw - 4, ch - 4);
  const r = side ? { x: b.x + cw + 2, y: b.y, w: b.w - cw - 2, h: b.h } : { x: b.x, y: b.y + ch + 2, w: b.w, h: b.h - ch - 2 };
  LO.form(A.sceneDraft() ? 'lo.mo.controls' : solid ? 'lo.so' : 'lo.mo', r, rows(solid, r.w), { pair: false });
};
// the commands each view covers, and what a finger does first for some: a scene, a shape, a solid
LO.MOTION_COVERS = ['motion.*', 'vid.x', 'vid.y', 'vid.zoom', 'vid.eye', 'vid.rotX', 'vid.rotY', 'vid.rotZ'];
LO.SOLID_COVERS = ['solid.*'];
LO.PATHS = LO.PATHS || {};
const SCENE = /** @type {any[]} */ ([['motion.tab', { key: 'SCENE' }], ['motion.new', {}]]), SHAPED = SCENE.concat([['motion.add', { kind: 'BOX' }]]), SOLID = SCENE.concat([['solid.lib', { on: 1 }], ['solid.folder', { value: 0 }], ['solid.add', { item: 'PRIMITIVES/CUBE' }]]);
['motion.name','motion.remove', 'motion.bars', 'motion.slot', 'motion.bg', 'motion.loop', 'motion.air', 'motion.track', 'motion.add', 'motion.at', 'solid.cam', 'solid.light', 'solid.amb', 'solid.lib', 'solid.import'].forEach(id => { LO.PATHS[id] = SCENE; });
['solid.add', 'solid.folder', 'solid.find'].forEach(id => { LO.PATHS[id] = SCENE.concat([['solid.lib', { on: 1 }]]); });
['motion.pick', 'motion.del', 'motion.set', 'motion.key', 'motion.pose', 'motion.keyGo', 'motion.ease', 'motion.wait'].forEach(id => { LO.PATHS[id] = SHAPED; });
const LAYER = /** @type {any[]} */ ([['motion.tab', { key: 'CHANNEL' }]]);
['vid.x', 'vid.y', 'vid.zoom', 'vid.eye', 'vid.rotX', 'vid.rotY', 'vid.rotZ'].forEach(id => { LO.PATHS[id] = LAYER; });
LO.PATHS['motion.home'] = LAYER.concat([['vid.x', { ch: 0, value: 40 }]]);
LO.PATHS['motion.raise'] = SHAPED.concat([['motion.add', { kind: 'OVAL' }]]);
LO.PATHS['motion.keyDel'] = SHAPED.concat([['motion.at', { value: 8 }], ['motion.key', {}]]);
LO.PATHS['motion.path'] = SHAPED.concat([['motion.tool', { key: 'PATH' }]]);
LO.PATHS['motion.points'] = SCENE.concat([['motion.add', { kind: 'POLY' }], ['motion.tool', { key: 'DRAW' }]]);
LO.PATHS['motion.text'] = SCENE.concat([['motion.add', { kind: 'TEXT' }]]);
LO.PATHS['solid.spin'] = SOLID;
LO.PATHS['solid.data'] = LO.PATHS['solid.grow'] = SCENE.concat([['solid.add', { kind: 'CHART' }]]);
LO.PATHS['motion.scene'] = [['motion.tab', { key: 'SCENE' }]]; // (its choice is on SCENE and SHAPE, not CHANNEL)
LO.PATHS['solid.camKey'] = SCENE;
LO.PATHS['solid.camKeyDel'] = LO.PATHS['solid.camEase'] = SCENE.concat([['solid.camKey', {}]]);
})();
