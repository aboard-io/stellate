// Motion draws and animates shapes, text and Paint sprites on a timeline.
(function () {
'use strict';
const Host = window.S88Host, M = window.S88, C = window.S88C, A = window.S88App, St = window.S88State, U = St.U;
const MO = window.S88Motion, vid = A.vid, PT = A.paint, clamp = Host.clamp;
const MA = A.motion = /** @type {MotionApp} */ ({});
MA.core = MO;
// ======================================================================= the screen's state (not the song's)
// scene: the scene shown (0..3); sel: its shape picked; at: the timeline's cursor, in sixteenths
const SHAPE = /** @type {{ scene: number, sel: number, at: number }} */ (/** @type {any} */ (St.SHAPE).motion); // (os/core/state.js)
// Each draft owns a cursor. Only the synchronous command call sees it.
// No editor state is installed across an await, even for imported SPL.
let cursor = /** @type {typeof SHAPE | null} */ (null);
MA.ui = () => cursor || U.motion || (U.motion = Object.assign({}, SHAPE));
const stageCommands = new Set([
  'motion.new','motion.bg','motion.bars','motion.slot','motion.track','motion.loop','motion.air',
  'motion.add','motion.pick','motion.removeShape','motion.raise','motion.set','motion.text','motion.at',
  'motion.key','motion.pose','motion.keyRemove','motion.ease','motion.wait','motion.path','motion.points',
]);
MA.draft = async (/** @type {string} */ src, /** @type {Song} */ base, /** @type {number} */ k,
  /** @type {Record<string,PanelValue>} */ values={}, /** @type {Map<string,string>} */ libraries=new Map(), /** @type {PictureRevision=} */ revision) => {
  const selection = {...SHAPE,scene:k};
  const O = window.S88Ops, occupied=!!MA.scene(base,k);
  const ctx = {...C.ctx(),revisionSlot:revision && occupied ? MA.scene(base,k).slot : -1,s:occupied ? O.applyAll(base,MA.sceneOps(base,k,null)) : base};
  // Reopening a scene must not re-route its channels or allocate a second Paint clip.
  const colours = /** @type {Map<number,number>} */ (new Map());
  const session = {origins:new WeakMap(),vars:new Map(),defs:Object.create(null),loaded:new Set(),rng:88};
  let reason = '', count = 0;
  const result = await window.S88Spl.run(src,{
    ...A.splHost,
    song:()=>ctx.s,
    here:()=>({...A.splHost.here?.(),values}),
    lib:async name=>{
      if (libraries.has(name)) return libraries.get(name) || '';
      const text=await A.splHost.lib?.(name);
      if (text!=null) libraries.set(name,text);
      return text ?? null;
    },
    has:id=>stageCommands.has(id),
    check:(id,args)=>C.checkArgs(id,args),
    whyNot:()=>reason,
    exec:(id,args)=>{
      const spec = C.get(id);
      if (!stageCommands.has(id) || !spec?.run) return false;
      const previous = cursor;
      try {
        cursor = selection;
        if (++count>512) { reason='Preview allows 512 picture commands'; return false; }
        if (revision) {
          if (id==='motion.air' || id==='motion.slot') return true;
          if (id==='motion.new') {
            reason=paletteProblem(args.palette);
            if (reason) return false;
            for (const [i,r,g,b] of args.palette || []) colours.set(i,(r<<8)|(g<<4)|b);
            args={...args,slot:revision.slot,palette:undefined};
          }
        }
        if (spec.when && !spec.when(ctx,args)) {
          reason = typeof spec.whyNot==='function' ? spec.whyNot(ctx,args) : spec.whyNot || 'Check the scene and shape';
          return false;
        }
        const ops = spec.run(ctx,args);
        if (Array.isArray(ops)) ctx.s=O.applyAll(ctx.s,ops);
        return ops==null || Array.isArray(ops);
      } finally { cursor = previous; }
    }
  },session);
  const widgets = session.vars.get('panel') ?? [];
  if (result.ok) try {
    if (!MA.scene(ctx.s,k)) throw Error('Add a scene with motion.new');
    if (widgets.length && !window.S88Spl.parse(src).uses?.includes('controls')) throw Error('Add use "controls" above the sliders');
    A.checkControls(widgets,true,session.origins);
    if (hasType(MA.scene(ctx.s,k)) && !PT.canType()) await vid.load();
    if (revision) {
      // Only a colour that changed in SPL can replace a painted colour.
      const pal=MA.palOf(base,MA.scene(base,k)).slice();
      for (const [i,rgb] of colours) {
        if (revision.palette.has(i) && revision.palette.get(i)!==rgb) pal[i]=rgb;
      }
      const old=MA.scene(base,k);
      if (old?.variation)
        ctx.s=O.applyAll(ctx.s,vid.setOps(ctx.s,['motion',k,'variation'],old.variation));
      if (old && old.name!==MA.scene(ctx.s,k).name)
        ctx.s=O.applyAll(ctx.s,vid.setOps(ctx.s,['motion',k,'name'],old.name));
      ctx.s=O.applyAll(ctx.s,scenePalette(ctx.s,k,revision.slot,pal));
    }
  } catch (e) { result.ok=false; result.error=/** @type {Error} */ (e).message; result.line=/** @type {{line?:number}} */ (e).line; }
  return {result,song:ctx.s,colours,widgets:result.ok ? widgets : [],selection};
};
// ======================================================================= the song's scenes
MA.scenes = s => vid.of(s).motion || [];
MA.scene = (s, k) => MA.scenes(s)[k == null ? MA.ui().scene | 0 : k] || null;
// Resolve the SPL title for display only. The saved scene and the program
// must remain identical when reopening a panel from an older disk.
const titles = /** @type {WeakMap<MotionScene,string>} */ (new WeakMap());
MA.sceneTitle = sc => {
  if (!sc.panel?.src || !/^SCENE [0-9]+$/.test(sc.name)) return sc.name;
  let title=titles.get(sc);
  if (!title) {
    title=window.S88Spl.metadata(sc.panel.src).title?.toUpperCase() || sc.name;
    titles.set(sc,title);
  }
  return title;
};
// Two scenes can target the same slot. Only its first drawable scene
// supplies the picture, even if that slot feeds several channels.
MA.sceneRoute = (s,k) => {
  const sc=MA.scene(s,k);
  if (!sc) return '';
  if (!sc.shapes.length) return 'NO SHAPES';
  if (slotConflict(s,sc)) return 'SLOT BUSY';
  const uses=vid.cues(s).filter(q=>q.slot===sc.slot && /IN$/.test(q.do)).length;
  if (uses) return uses+(uses===1?' CLIP':' CLIPS');
  const channels=MA.onAir(s,sc);
  return channels.length ? (channels.length===1?'LAYER ':'LAYERS ')+channels.map(i=>i+1).join(' ') : sc.slot>=vid.CLIP_SLOTS ? 'UNUSED' : 'NO LAYER';
};
MA.nextScene = s => {
  const scenes=MA.scenes(s), hole=scenes.indexOf(null);
  return hole<0 ? scenes.length : hole;
};
// Four thumbnails per page, with room to start a new page.
const sceneCount = (/** @type {Song} */ s) => (Math.floor(MA.scenes(s).length/MO.SCENE_PAGE)+1)*MO.SCENE_PAGE;
MA.sceneNames = s => Array.from({length:sceneCount(s)},(_,k)=>{
  const sc=MA.scene(s,k), name=sc ? MA.sceneTitle(sc) : 'EMPTY';
  return name==='SCENE '+(k+1) ? name : (k+1)+'  '+name;
});
// a channel away from the middle, its own size or facing you
MA.moved = (s, i) => ['x', 'y', 'rotX', 'rotY', 'rotZ'].some(k => (vid.get(s, i, k) | 0) !== 0) || (vid.get(s, i, 'zoom') | 0) !== 256 || (vid.get(s, i, 'eye') | 0) !== 256;
MA.shape = s => { const sc = MA.scene(s); return sc ? sc.shapes[clamp(MA.ui().sel | 0, 0, Math.max(0, sc.shapes.length - 1))] || null : null; };
MA.sel = s => { const sc = MA.scene(s); return sc ? clamp(MA.ui().sel | 0, 0, Math.max(0, sc.shapes.length - 1)) : 0; };
MA.at = s => { const sc = MA.scene(s); return sc ? clamp(Math.round(MA.ui().at || 0), 0, MO.len(sc)) : 0; };
// the ops that put a scene in place k (null: none there)
MA.sceneOps = (s, k, sc) => { const l = MA.scenes(s).slice(); while (l.length <= k) l.push(null); l[k] = sc; while (l.length && !l[l.length - 1]) l.pop(); return vid.setOps(s, ['motion'], l); };
// the scene shown, changed by f (given a copy of it); f may return false: nothing
/** @param {Song} s @param {(sc: MotionScene) => unknown} f */
const edit = (s, f) => { const sc = MA.scene(s); if (!sc) return []; const c = A.clone(sc); return f(c) === false ? [] : MA.sceneOps(s, MA.ui().scene | 0, c); };
// the shape picked, changed by f
/** @param {Song} s @param {(sh: MotionShape, sc: MotionScene) => unknown} f */
const editShape = (s, f) => edit(s, sc => { const sh = sc.shapes[MA.sel(s)]; return sh ? f(sh, sc) : false; });
// the notes that drive a scene: its track's pattern (the one playing; stopped, the one in front), along the scene
MA.scenePattern = (s, sc) => {
  const t = sc.track | 0, tr = t >= 0 ? s.tracks[t] : null; if (!tr) return null;
  const st = /** @type {any} */ (M.status || {}), preview = vid.previewStep();
  let index = clamp(vid.playing() ? ((st.cur || [])[t] | 0) : (tr.cur | 0), 0, tr.patterns.length - 1);
  if (preview != null) {
    let end = 0;
    const k = s.sections.findIndex(q => (end += q.bars * (q.repeat || 1)) * 16 > preview);
    index = k < 0 ? -1 : window.S88Edits.sceneOf(s, k)?.pats[t] ?? -1;
  }
  return tr.patterns[index] || null;
};
MA.notesOf = (s, sc) => {
  const pat=MA.scenePattern(s,sc); if (!pat) return [];
  return MO.unroll(pat.notes, Math.max(1, pat.len | 0), MO.len(sc));
};
// the picture of a clip slot, for a sprite (its first frame)
const spriteOf = (/** @type {Song} */ s) => (/** @type {number} */ slot) => { const px = PT.frameOf(s, slot, 0); return px ? { w: PT.W, h: PT.H, px } : null; };
// A palette can allocate a blank Paint frame. Only a painted backdrop
// should replace a scene's background. Paint replaces edited frame buffers.
const painted = /** @type {WeakMap<Uint8Array,boolean>} */ (new WeakMap());
function backdrop(/** @type {Song} */ s, /** @type {MotionScene} */ sc) {
  const frame=PT.frameOf(s,sc.slot|0,0);
  if (!frame || !sc.bg) return frame;
  if (!painted.has(frame)) painted.set(frame,frame.some(v=>v!==0));
  return painted.get(frame)?frame:null;
}
// the scene's frame at t: { px, pixels, cost, tris } (o.only: no backdrop). The slot's own clip, if it has one, is
// the scene's backdrop (its first frame) and its palette
// Keep the three drawing faces at their original numbers. The remaining
// numbers are stable ROM, cartridge and disk slots, even with a drive empty.
const faces=['STROKE','BOLD','ITALIC',...vid.FONTS];
const hasType = (/** @type {MotionScene} */ sc) => sc.shapes.some(sh=>sh.kind==='TEXT' && (sh.face||0)>=3);
/** @param {number[]} pal @param {number} col */
function inkRows(pal,col) {
  const rows=new Uint8Array(1024);
  const fg=pal[col];
  for (let i=0;i<256;i++) {
    rows[768+i]=col;
    for (let a=1;a<4;a++) {
      // Index zero is a hole in a keyed title. Keep its edge hard where
      // there is no background in the scene to mix with.
      let best=a<2 ? i : col;
      if (i && col && i!==col) {
        const mix=(/** @type {number} */ shift)=>((fg>>shift&15)*a+(pal[i]>>shift&15)*(4-a))/4;
        const r=mix(8),g=mix(4),b=mix(0);
        let error=Infinity;
        for (let j=1;j<256;j++) {
          const p=pal[j], d=((p>>8&15)-r)**2+((p>>4&15)-g)**2+((p&15)-b)**2;
          if (d<error) { best=j; error=d; }
        }
      }
      rows[(a-1)*256+i]=best;
    }
  }
  return rows;
}
/** @param {Song} song @param {MotionScene} sc */
MA.typeOptions=(song,sc)=>{
  if (!hasType(sc) || !PT.canType()) return;
  const pal=MA.palOf(song,sc), installed=vid.facesIn();
  const inks=/** @type {Map<number,Uint8Array>} */ (new Map());
  return {key:JSON.stringify([installed,pal]),mask(/** @type {MotionShape} */ sh) {
    const face=faces[sh.face||0], font=installed.includes(face) ? vid.FONTS.indexOf(face) : 0;
    let size=clamp(sh.h,4,120);
    let line=PT.typeset(font,size,sh.text);
    // Fit a long line on the standard stage, including italic overhang.
    const width = Math.min(MO.W-8,sh.fit || MO.W-8);
    while (line && line.width>width && size>4) {
      size=Math.max(4,Math.floor(size*width/line.width));
      line=PT.typeset(font,size,sh.text);
    }
    if (!line) return null;
    const coverage=line.mask.map(v=>Math.round(v*4/255));
    const box=MO.spriteBox(coverage,line.w,line.h);
    if (!box) return null;
    const w=Math.min(box.w,sh.fit || MO.W),h=Math.min(box.h,MO.H);
    const bytes=new Uint8Array(1024+w*h);
    let ink=inks.get(sh.col);
    if (!ink) { ink=inkRows(pal,sh.col); inks.set(sh.col,ink); }
    bytes.set(ink);
    for (let y=0;y<h;y++) {
      const start=(box.y+y)*line.w+box.x;
      if (box.w <= w) bytes.set(coverage.subarray(start,start+w),1024+y*w);
      else {
        // Below the cartridge's four-pixel minimum, average each column's
        // coverage across the full line so the last letters still appear.
        for (let x=0;x<w;x++) {
          const a=x*box.w, b=a+box.w;
          let sum=0;
          for (let i=Math.floor(a/w);i*w<b;i++)
            sum+=line.mask[start+i]*(Math.min(b,(i+1)*w)-Math.max(a,i*w));
          bytes[1024+y*w+x]=Math.round(sum*4/(box.w*255));
        }
      }
    }
    return {w,h,bytes};
  }};
};
MA.render = (s, k, t) => {
  const sc = MA.scene(s, k); if (!sc) return null;
  const own = backdrop(s,sc);
  return MO.render(sc, t, { type: MA.typeOptions(s,sc), notes: MA.notesOf(s, sc), sprite: (/** @type {number} */ slot) => slot === (sc.slot | 0) ? null : spriteOf(s)(slot), base: own || undefined });
};
MA.palOf = (s, sc) => { const c = PT.clip(s, sc.slot | 0); return c ? c.pal : sc.pal || defPal(); };
/** @type {number[] | null} */ let dp = null;
const defPal = () => dp || (dp = PT.defPal());
// ======================================================================= on the air: a slot drawn a frame at a time
// the song's place now, in sixteenths: the engine's, carried on between its steps by the clock
let lastPos = -1, lastAt = 0;
MA.songTime = s => { if (vid.exportStep!=null) return vid.exportStep; const pos = vid.pos(), now = Host.now(); if (pos !== lastPos) { lastPos = pos; lastAt = now; return pos; } return pos + Math.min(1, Math.max(0, now - lastAt) * (s.bpm || 120) * 4 / 60000); };
// the chip's cycles a frame (43.1: 512,000 at 30 a second, 614,400 at 25)
MA.budget = s => (vid.of(s).fps === 25 ? 614400 : 512000);
MA.fps = s => (vid.of(s).fps === 25 ? 25 : 30);
// what the scene shown costs now: its frame's cycles against the budget, the rate that leaves, its bytes
MA.cost = (s, k) => {
  const sc = MA.scene(s, k), r = sc ? MA.render(s, k == null ? MA.ui().scene | 0 : k, vid.playing() ? MA.songTime(s) : MA.at(s)) : null; if (!sc || !r) return null;
  const budget = MA.budget(s), fps = MA.fps(s);
  return { cost: r.cost, budget, fps, rate: MO.rate(r.cost, budget, fps), pixels: r.pixels, tris: r.tris, bytes: MO.bytes(sc), ram: vid.CLIP_RAM };
};
/** @type {WeakMap<number[],any>} */
const blanks = new WeakMap();
// the scene that plays into a slot now (the first that does; null: the song's own clip): the chip draws it (43.33), a
// frame each frame period it is free, over the slot's own clip's first frame (or a blank clip of the default palette,
// loaded for its palette), at the song's place (stopped: the timeline's cursor, the scene shown; else its start). Its
// list is made again only when the scene or its notes change; its cost is the frame's, so over the budget the chip
// keeps a frame for as many frame periods as it cost: the rate drops, never a frame
// The first nonempty scene in a slot supplies both the picture and the timeline.
const indexes = new WeakMap();
/** @param {Song} s @returns {Map<number,number>} */
function sceneIndex(s) {
  const scenes=MA.scenes(s);
  let index=indexes.get(scenes);
  if (!index) {
    index=new Map();
    scenes.forEach((sc,k)=>{ if (sc?.shapes.length && !index.has(sc.slot)) index.set(sc.slot,k); });
    indexes.set(scenes,index);
  }
  return index;
}
MA.slotScene = (s,slot) => sceneIndex(s).get(slot) ?? -1;
MA.pictureSlots = s => Array.from(new Set([...sceneIndex(s).keys(),
  ...vid.clips(s).flatMap((clip,k)=>clip?[k]:[])]));
vid.liveScene = (s, slot) => {
  const k = MA.slotScene(s, slot); if (k < 0) return null;
  const sc = /** @type {MotionScene} */ (MA.scene(s, k)), play = vid.playing(), fps = MA.fps(s);
  const preview = vid.previewStep();
  let t = preview ?? (play ? MA.songTime(s) : (MA.ui().scene | 0) === k ? MA.at(s) : 0);
  if (play || preview != null) { const q = (s.bpm || 120) * 4 / 60 / fps; t = Math.floor(t / q + 1e-8) * q; } // (a frame period's worth of the song)
  const pal=MA.palOf(s,sc);
  let clip=PT.clip(s,slot) || blanks.get(pal);
  if (!clip) {
    clip={blank:1,n:1,pal,frames:[new Uint8Array(MO.W*MO.H)]};
    blanks.set(pal,clip);
  }
  return { clip, list: MO.listOf(sc, { type: MA.typeOptions(s,sc), notes: MA.notesOf(s, sc), base: !!backdrop(s,sc) }).ints, t: Math.floor(t * 256) };
};
// the channels that play a scene's slot
// A channel reads the first drawable scene for the slot. Do not light a
// second scene's buttons or let them accidentally send the first one.
function slotConflict(/** @type {Song} */ s, /** @type {MotionScene} */ sc) {
  const owner=MA.slotScene(s,sc.slot);
  return owner>=0 && MA.scene(s,owner)!==sc;
}
MA.onAir = (s,sc) => slotConflict(s,sc) ? [] : [0,1,2,3].filter(i=>{
  const c=vid.chan(s,i);
  return c.gen==='CLIP' && (c.clip|0)===(sc.slot|0);
});
// ======================================================================= what a shape has to set
// (key, label, tip, min, max; list: a choice by place; kinds: the shapes that have it, none: all)
/** @type {Record<string, string>} */
const shapeIcons = { LINE: 'shLine', BOX: 'shBox', OVAL: 'shOval', POLY: 'shShape', TEXT: 'shText', SPRITE: 'filmSprite' };
const FLAT = MO.KINDS;
MA.PROPS = [
  { key: 'col', label: 'COLOUR', tip: 'The shape\'s colour', min: 0, max: 255 },
  { key: 'fill', label: 'FILLED', short: 'FILL', tip: 'Filled, or outline only', min: 0, max: 1, list: ['OUTLINE', 'FILLED'], kinds: ['BOX', 'OVAL', 'POLY'] },
  { key: 'w', label: 'WIDTH', tip: 'How wide it is, in pixels', min: 1, max: 640, kinds: ['LINE', 'BOX', 'OVAL', 'POLY'] },
  { key: 'h', label: 'HEIGHT', tip: 'How tall it is, in pixels. A line\'s thickness, a letter\'s height', min: 1, max: 400, kinds: ['LINE', 'BOX', 'OVAL', 'POLY', 'TEXT'] },
  { key: 'face', label: 'FACE', tip: 'Choose the lettering for this line', min: 0, max: faces.length-1, list: faces, kinds: ['TEXT'] },
  { key: 'n', label: 'SIDES', tip: 'The number of sides', min: 3, max: 24, kinds: ['POLY'] },
  { key: 'clip', label: 'PICTURE', tip: 'The slot of the clip memory whose picture is the sprite', min: 0, max: 7, list: [0, 1, 2, 3, 4, 5, 6, 7].map(k => 'SLOT ' + (k + 1)), kinds: ['SPRITE'] },
  { key: 'follow', label: 'FACE PATH', short: 'FOLLOW', tip: 'Rotate the shape to face along its path', min: 0, max: 1, list: ['OFF', 'ON'] },
  { key: 'vel', label: 'VELOCITY', tip: 'How far a note\'s velocity scales each move. 0: not at all', min: 0, max: 100 },
  { key: 'pitch', label: 'PITCH PICKS', short: 'PITCH', tip: 'The newest note\'s pitch picks its place: across, up, or along the path', min: 0, max: 3, list: MO.PITCHES, str: true },
];
MA.propsOf = sh => sh ? MA.PROPS.filter(p => !p.kinds || p.kinds.includes(sh.kind)) : [];
const prop = (/** @type {unknown} */ key) => MA.PROPS.find(p => p.key === key) || null;
// Position, scale, angle and progress along the path.
MA.POSE = [
  { key: 'x', label: 'X', tip: 'Horizontal position of its center, in pixels', min: -200, max: 520 },
  { key: 'y', label: 'Y', tip: 'Vertical position of its center, in pixels', min: -200, max: 400 },
  { key: 's', label: 'SIZE', tip: 'Scale in percent. 100 is actual size', min: 1, max: 800 },
  { key: 'r', label: 'ROTATE', tip: 'Rotation on the screen, in degrees clockwise', min: -1440, max: 1440 },
  { key: 'p', label: 'ALONG PATH', tip: 'Position along the path, 0 to 1000', min: 0, max: 1000, path: true },
];
MA.poseOf = sh => sh ? MA.POSE.filter(p => !p.path || (sh.path || []).length > 1) : [];
// a pose's number held to its range (a key's place, size, turn; along the path and GROW in thousandths)
/** @type {Record<string, number[]>} */
const LIM = { s: [1, 1600], p: [0, 1000], x: [-999, 999], y: [-999, 999] };
const poseClamp = (/** @type {string} */ k, /** @type {number} */ v) => { const l = LIM[k] || [-3600, 3600]; return clamp(Math.round(v || 0), l[0], l[1]); };
// The pose at the cursor.
/** @param {MotionShape} sh @param {number} t */
const poseOfAt = (sh, t) => MO.poseAt(sh, t, []);
const poseSpec = (/** @type {unknown} */ key) => MA.POSE.find(p => p.key === key) || null;
// the picked shape's pose at the cursor, whole numbers (what a new key there would hold)
MA.poseNow = s => { const sh = MA.shape(s), sc = MA.scene(s); if (!sh || !sc) return null; const p = poseOfAt(sh, MA.at(s)), out = /** @type {any} */ ({}); for (const q of MA.POSE) out[q.key] = clamp(Math.round(p[q.key] || 0), q.key === 's' ? 1 : -3600, 3600); out.p = clamp(out.p, 0, 1000); return out; };
// the key at the cursor (its place in the shape's keys; -1: none), the key at or before it
MA.keyAt = s => { const sh = MA.shape(s), t = MA.at(s); return sh ? sh.keys.findIndex(k => k.t === t) : -1; };
MA.keyBefore = s => { const sh = MA.shape(s), t = MA.at(s); if (!sh) return -1; let at = 0; sh.keys.forEach((k, i) => { if (k.t <= t) at = i; }); return at; };
// the shape with a key at the cursor holding these numbers over its pose there (a key there already: changed)
/** @param {Song} s @param {MotionShape} sh @param {Record<string, number>} vals */
const putKey = (s, sh, vals) => {
  const t = MA.at(s), pose = poseOfAt(sh, t), at = sh.keys.findIndex(k => k.t === t), before = sh.keys.filter(k => k.t <= t).pop();
  const key = at >= 0 ? sh.keys[at] : Object.assign(MO.defKey(t), { ease: before ? before.ease : 'LINEAR' });
  for (const q of MA.POSE) { const v = vals[q.key] != null ? +vals[q.key] : at >= 0 ? key[q.key] : pose[q.key]; key[q.key] = poseClamp(q.key, v); }
  if (at < 0) { if (sh.keys.length >= MO.MAX_KEYS) return false; sh.keys.push(key); sh.keys.sort((a, b) => a.t - b.t); }
  return true;
};
/** @param {unknown} p @param {number} max @returns {number[][]} */
const ptsOf = (p, max) => (Array.isArray(p) ? p : []).filter(q => Array.isArray(q) && q.length >= 2).map(q => [clamp(Math.round(+q[0] || 0), -999, 999), clamp(Math.round(+q[1] || 0), -999, 999)]).filter((q, i, l) => !i || q[0] !== l[i - 1][0] || q[1] !== l[i - 1][1]).slice(0, max);
// a drawn line thinned to at most max points (every nth kept, and its end)
MA.thin = (pts, max) => { const l = ptsOf(pts, 4096); if (l.length <= max) return l; const out = []; for (let i = 0; i < max - 1; ++i) out.push(l[Math.floor(i * (l.length - 1) / (max - 1))]); out.push(l[l.length - 1]); return out; };
// a new shape of a kind, with what the command gave (text, x, y, w, h, col, n)
/** @param {string} kind @param {CommandArgs} a */
const made = (kind, a) => {
  const sh = MO.defShape(kind), k = sh.keys[0];
  if (a.text != null) sh.text = (kind==='TEXT' ? String(a.text) : String(a.text).toUpperCase()).slice(0,24);
  if (kind==='TEXT' && a.fit!=null) sh.fit=a.fit;
  if (kind==='TEXT' && a.font!=null) sh.face=faces.indexOf(String(a.font).toUpperCase());
  if (a.w != null) sh.w = clamp(a.w | 0, 1, 640); if (a.h != null) sh.h = clamp(a.h | 0, 1, 400); if (a.col != null) sh.col = clamp(a.col | 0, 0, 255); if (a.n != null) sh.n = clamp(a.n | 0, 3, 24);
  if (a.x != null) k.x = clamp(a.x | 0, -999, 999); if (a.y != null) k.y = clamp(a.y | 0, -999, 999);
  return sh;
};
// ======================================================================= the commands
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const has = (/** @type {CommandCtx} */ c) => !!MA.scene(c.s), picked = (/** @type {CommandCtx} */ c) => !!MA.shape(c.s);
/** @type {(c: CommandCtx) => [string, object] | null} */
const needScene = c => has(c) ? null : ['motion.new', {}];
/** @type {(c: CommandCtx) => [string, object] | null} */
const needShape = c => !has(c) ? ['motion.new', {}] : picked(c) ? null : ['motion.add', { kind: 'BOX' }];
const NO_SCENE = 'No scene here yet. NEW SCENE makes one', NO_SHAPE = 'Add a shape first';
const room = (/** @type {CommandCtx} */ c, /** @type {number} */ more = 1) => { const sc = MA.scene(c.s); return !!sc && MO.chipShapes(sc) + more <= MO.MAX_SHAPES; };
const NO_ROOM = 'A scene holds ' + MO.MAX_SHAPES + ' shapes at most';
const addArgs = { kind: 'str', text: 'str?', x: 'int?', y: 'int?', w: 'int?', h: 'int?', col: 'int?', n: 'int?' };
/** @param {string[]} kinds @returns {(c: CommandCtx, a: CommandArgs) => Op[]} */
const add = kinds => (c, a) => { const kind = String(a.kind).toUpperCase(); if (!kinds.includes(kind)) return []; const u = MA.ui(); return edit(c.s, sc => { sc.shapes.push(made(kind, a)); u.sel = sc.shapes.length - 1; }); };
/** a number of the scene itself */
const sceneNum = (/** @type {string} */ id, /** @type {'bars' | 'slot' | 'bg' | 'amb'} */ key, /** @type {string} */ label, /** @type {number} */ min, /** @type {number} */ max, /** @type {string} */ tip, /** @type {string[] | null} */ list = null) => /** @type {CommandSpec} */ ({
  id, needs: needScene, args: { value: 'int' }, label, noIcon: list ? 'a choice' : 'a number', tip, when: has, whyNot: NO_SCENE, get: c => { const sc = MA.scene(c.s); return sc ? sc[key] | 0 : min; }, range: { min, max },
  opts: list ? () => list.slice() : undefined, gen: (c, r) => has(c) ? { value: min + rnd(r, max - min + 1) } : null, run: (c, a) => edit(c.s, sc => { sc[key] = clamp(a.value | 0, min, max); }) });
// Optional RGB entries belong to this scene's clip slot, never the current
// Paint selection. Only allocate a new palette over an unused slot.
const freeSlot = (/** @type {Song} */ s, /** @type {number} */ i) =>
  !PT.clip(s,i) && !MA.scenes(s).some(sc=>sc && sc.slot===i);
const sceneSlot = (/** @type {Song} */ s, /** @type {CommandArgs} */ a) =>
  a.slot!=null ? Math.max(0,a.slot|0) : a.independent ? vid.nextPicture(s) :
    [7,6,5,4,3,2,1,0].find(i=>freeSlot(s,i)) ?? vid.nextPicture(s);
/** @param {Song} s @param {number} k @param {number} slot @param {number[]} pal */
function scenePalette(s,k,slot,pal) {
  return slot<vid.CLIP_SLOTS || PT.clip(s,slot) ? PT.palOps(s,pal,slot) : vid.setOps(s,['motion',k,'pal'],pal);
}
function paletteProblem(/** @type {CommandArgs['palette']} */ palette) {
  if (palette==null) return '';
  if (!Array.isArray(palette) || !palette.length || palette.length>256 ||
    palette.some(row=>!Array.isArray(row) || row.length!==4 ||
      row.some((v,i)=>!Number.isInteger(v)||v<0||v>(i===0?255:15))))
    return 'Use [index, red, green, blue] with colours from 0 to 15';
  return '';
}
function sceneProblem(/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) {
  if (has(c)) return 'Choose an empty scene in Motion first';
  const slot=sceneSlot(c.s,a);
  // A saved variation may own both a display list and a copied Paint backdrop.
  if (slot>=vid.CLIP_SLOTS && !freeSlot(c.s,slot) && !('revisionSlot' in c && c.revisionSlot===slot))
    return 'This scene identifier is in use';
  if (a.palette==null) return '';
  const problem=paletteProblem(a.palette);
  if (problem) return problem;
  if (!freeSlot(c.s,sceneSlot(c.s,a))) return 'Choose an unused slot for a new palette';
  return slot>=vid.CLIP_SLOTS || PT.room(c.s) ? '' : 'A new palette needs room for one frame';
}
C.defs('vid', [
  { id: 'motion.scene', args: { value: 'int' }, label: 'SCENE', noIcon: 'a choice', tip: 'Choose a scene to edit', on: (c, a) => (MA.ui().scene | 0) === (a.value | 0),
    get: () => MA.ui().scene | 0, opts: () => MA.sceneNames(M.song), gen: (c, r) => ({ value: rnd(r, sceneCount(c.s)) }),
    run: (c, a) => { A.closeSceneDraft(); const u = MA.ui(); u.scene = clamp(a.value | 0, 0, sceneCount(c.s) - 1); u.sel = 0; u.at = 0; } },
  { id: 'motion.new', args: { independent:'int?', slot: 'int?', bars: 'int?', palette: 'list?' }, label: 'NEW SCENE', short: 'NEW SCENE', icon: 'plus', tip: 'Start an empty scene, two bars long', when: (c,a) => !sceneProblem(c,a), whyNot: sceneProblem,
    gen: c => has(c) ? null : {},
    run: (c,a) => {
      const sc=MO.defScene(), k=MA.ui().scene|0;
      sc.name='SCENE '+(k+1); sc.slot=sceneSlot(c.s,a);
      if (a.bars!=null) sc.bars=clamp(a.bars|0,1,MO.MAX_BARS);
      MA.ui().sel=0; MA.ui().at=0;
      const ops=MA.sceneOps(c.s,k,sc);
      if (!a.palette) return ops;
      const pal=PT.defPal().slice();
      for (const [i,r,g,b] of a.palette) pal[i]=(r<<8)|(g<<4)|b;
      return vid.then(c.s,ops,s=>scenePalette(s,k,sc.slot,pal));
    } },
  { id:'motion.name',needs:needScene,args:{value:'str'},label:'SCENE NAME',noIcon:'text',
    tip:'Name this picture in Scenes and Sequence',
    when:c=>has(c) && !MA.scene(c.s).panel?.src,whyNot:'Name a scripted scene in its SPL title',
    get:c=>MA.scene(c.s)?.name || '',gen:c=>has(c)?{value:'WATER'}:null,
    run:(c,a)=>edit(c.s,sc=>{sc.name=String(a.value).trim().slice(0,16) || 'SCENE '+(MA.ui().scene+1);}) },
  { id: 'motion.remove', needs: needScene, args: {}, label: 'REMOVE SCENE', short: 'REMOVE', icon: 'trash', tip: 'Delete this scene and everything in it', when: has, whyNot: NO_SCENE, gen: c => has(c) ? {} : null,
    run: c => MA.sceneOps(c.s, MA.ui().scene | 0, null) },
  sceneNum('motion.bars', 'bars', 'BARS', 1, MO.MAX_BARS, 'How many bars long the scene\'s timeline is'),
  sceneNum('motion.slot', 'slot', 'PLAYS INTO', 0, 7, 'The slot of the clip memory the scene is drawn into as it plays', [0, 1, 2, 3, 4, 5, 6, 7].map(k => 'SLOT ' + (k + 1))),
  sceneNum('motion.bg', 'bg', 'BACKGROUND', 0, 255, 'The stage\'s colour. 0 is the key: a KEY channel shows through it'),
  { id: 'motion.loop', needs: needScene, args: {}, label: 'LOOP', icon: 'loop', tip: 'Loop the scene, or hold the last frame', when: has, whyNot: NO_SCENE, on: c => { const sc = MA.scene((c || C.ctx()).s); return !!sc && !!sc.loop; },
    gen: c => has(c) ? {} : null, run: c => edit(c.s, sc => { sc.loop = sc.loop ? 0 : 1; }) },
  { id: 'motion.air', needs: needScene, args: { ch: 'int', key:'bool?' }, label: (c, a) => 'SET LAYER ' + ((a.ch | 0) + 1), short: (c, a) => String((a.ch | 0) + 1), noIcon: 'a number', tip: (c, a) => 'Make this scene layer ' + ((a.ch | 0) + 1) + '\'s default picture, timed clips go in Sequence',
    when: c => { const sc=MA.scene(c.s); return !!sc && !slotConflict(c.s,sc); },
    whyNot: c => has(c) ? 'Another scene uses this slot. Choose a different one under Plays Into.' : NO_SCENE,
    on: (c,a) => { const s=(c || C.ctx()).s, sc=MA.scene(s); return !!sc && MA.onAir(s,sc).includes(a.ch|0); },
    gen: (c,r) => has(c) ? {ch:rnd(r,4)} : null,
    run: (c, a) => { const sc = /** @type {MotionScene} */ (MA.scene(c.s)), i = clamp(a.ch | 0, 0, 3);
      let ops = vid.ops(c.s, i, 'gen', 'CLIP');
      if (a.key) ops=vid.then(c.s,ops,t=>vid.ops(t,i,'blend','KEY'));
      for (const [k, v] of /** @type {[string, number][]} */ ([['clip', sc.slot | 0], ['fader', 255], ['mute', 0], ['loopA', 0], ['loopB', 0]])) ops = vid.then(c.s, ops, t => vid.ops(t, i, k, v)); return ops; } },
  { id: 'motion.track', needs: needScene, args: { value: 'int' }, label: 'NOTES FROM', noIcon: 'a choice', tip: 'The track whose notes trigger WAIT keys, VELOCITY and PITCH', when: has, whyNot: NO_SCENE,
    get: c => { const sc = MA.scene(c.s); return sc ? (sc.track | 0) + 1 : 0; }, opts: c => ['NONE'].concat((c || C.ctx()).s.tracks.map(t => t.name)), gen: (c, r) => has(c) ? { value: rnd(r, c.s.tracks.length + 1) } : null,
    run: (c, a) => edit(c.s, sc => { sc.track = clamp((a.value | 0) - 1, -1, c.s.tracks.length - 1); }) },
  { id: 'motion.add', needs: needScene, args: {...addArgs,font:'str?',fit:'int?'}, label: (c, a) => a.kind ? String(a.kind) : 'ADD A SHAPE', icon: (c, a) => shapeIcons[String(a.kind)] || 'shShape', tip: (c, a) => 'Add ' + (ADD_TIPS[String(a.kind)] || 'a shape to the stage'),
    when: (c, a) => room(c) && (a.kind == null || FLAT.includes(String(a.kind).toUpperCase())) &&
      (a.fit==null || (String(a.kind).toUpperCase()==='TEXT' && Number.isInteger(a.fit) && a.fit>=1 && a.fit<=MO.W)) &&
      (a.font==null || (String(a.kind).toUpperCase()==='TEXT' && faces.includes(String(a.font).toUpperCase()))),
    whyNot: (c,a) => !has(c) ? NO_SCENE : a.fit!=null && room(c) && (a.fit<1 || a.fit>MO.W || String(a.kind).toUpperCase()!=='TEXT') ? 'Fit text to a width from 1 to 320 pixels' : a.font!=null && room(c) ? 'Choose a Motion text face' : 'A scene holds ' + MO.MAX_SHAPES + ' shapes at most',
    gen: (c, r) => room(c) ? { kind: FLAT[rnd(r, FLAT.length)] } : null, run: add(FLAT) },
  { id: 'motion.pick', needs: needShape, args: { value: 'int' }, label: 'SHAPE', noIcon: 'a choice', tip: 'The selected shape', when: picked, whyNot: NO_SHAPE, on: (c, a) => MA.sel((c || C.ctx()).s) === (a.value | 0),
    get: c => MA.sel(c.s), opts: c => { const sc = MA.scene((c || C.ctx()).s); return sc ? sc.shapes.map((sh, i) => (i + 1) + ' ' + MA.nameOf(sh)) : []; },
    gen: (c, r) => { const sc = MA.scene(c.s); return sc && sc.shapes.length ? { value: rnd(r, sc.shapes.length) } : null; }, run: (c, a) => { const sc = MA.scene(c.s); if (sc) MA.ui().sel = clamp(a.value | 0, 0, Math.max(0, sc.shapes.length - 1)); } },
  { id: 'motion.removeShape', needs: needShape, args: {}, label: 'REMOVE THE SHAPE', short: 'REMOVE', icon: 'trash', tip: 'Delete the selected shape and its keys', when: picked, whyNot: NO_SHAPE, gen: c => picked(c) ? {} : null,
    run: c => { const k = MA.sel(c.s); return edit(c.s, sc => { sc.shapes.splice(k, 1); MA.ui().sel = Math.max(0, Math.min(k, sc.shapes.length - 1)); }); } },
  { id: 'motion.raise', needs: needShape, args: { d: 'int' }, label: (c, a) => (a.d | 0) < 0 ? 'BEHIND' : 'IN FRONT', icon: (c, a) => (a.d | 0) < 0 ? 'filmBehind' : 'filmFront', tip: (c, a) => (a.d | 0) < 0 ? 'Move this shape behind the one below it' : 'Bring this shape in front of the one above it',
    when: (c, a) => { const sc = MA.scene(c.s), k = MA.sel(c.s) + ((a.d | 0) < 0 ? -1 : 1); return !!sc && picked(c) && k >= 0 && k < sc.shapes.length; }, whyNot: 'It is there already',
    gen: (c, r) => { const sc = MA.scene(c.s); if (!sc || sc.shapes.length < 2) return null; return { d: MA.sel(c.s) > 0 ? -1 : 1 }; },
    run: (c, a) => { const k = MA.sel(c.s), to = k + ((a.d | 0) < 0 ? -1 : 1); return edit(c.s, sc => { const [sh] = sc.shapes.splice(k, 1); sc.shapes.splice(to, 0, sh); MA.ui().sel = to; }); } },
  { id: 'motion.set', needs: needShape, args: { key: 'str', value: 'int' }, label: (c, a) => { const p = prop(a.key); return p ? p.label : 'A SETTING'; }, noIcon: 'a number or a choice', tip: (c, a) => { const p = prop(a.key); return p ? p.tip : 'A setting of the shape'; },
    when: (c, a) => MA.propsOf(MA.shape(c.s)).some(p => p.key === a.key), whyNot: c => picked(c) ? 'This shape has no such setting' : NO_SHAPE,
    get: (c, a) => { const sh = /** @type {any} */ (MA.shape(c.s)), p = prop(a.key); return !sh || !p ? 0 : p.str ? Math.max(0, /** @type {string[]} */ (p.list).indexOf(sh[p.key])) : sh[p.key] | 0; },
    opts: (c, a) => { const p = prop(a.key); return p && p.list ? p.list.slice() : []; },
    gen: (c, r) => { const l = MA.propsOf(MA.shape(c.s)); if (!l.length) return null; const p = l[rnd(r, l.length)]; return { key: p.key, value: p.min + rnd(r, Math.min(p.max, p.key === 'w' || p.key === 'h' ? 160 : p.max) - p.min + 1) }; },
    run: (c, a) => { const p = prop(a.key); if (!p) return []; const v = clamp(a.value | 0, p.min, p.max); return editShape(c.s, sh => { /** @type {any} */ (sh)[p.key] = p.str ? /** @type {string[]} */ (p.list)[v] : v; }); } },
  { id: 'motion.text', needs: c => { const sh = MA.shape(c.s); return !has(c) ? ['motion.new', {}] : sh && (sh.kind === 'TEXT') ? null : ['motion.add', { kind: 'TEXT' }]; }, args: { value: 'str' }, label: 'THE WORDS', noIcon: 'text',
    tip: 'What the TEXT says, 24 letters at most', when: c => { const sh = MA.shape(c.s); return !!sh && (sh.kind === 'TEXT'); }, whyNot: 'Pick a TEXT shape first',
    get: c => { const sh = MA.shape(c.s); return sh ? sh.text || '' : ''; }, gen: (c, r) => { const sh = MA.shape(c.s); return sh && (sh.kind === 'TEXT') ? { value: ['Stellate', 'TONIGHT', 'A', 'NEWS AT 10'][rnd(r, 4)] } : null; },
    run: (c, a) => editShape(c.s, sh => { const words=String(a.value ?? ''); sh.text=(sh.kind==='TEXT' ? words : words.toUpperCase()).slice(0,24); }) },
  { id: 'motion.at', needs: needScene, args: { value: 'num' }, label: 'CURSOR', noIcon: 'a number', tip: 'The timeline\'s cursor in sixteenths: the time shown, and where a key goes', when: has, whyNot: NO_SCENE,
    get: c => MA.at(c.s), range: { min: 0, max: 256 },
    gen: (c, r) => { const sc = MA.scene(c.s); return sc ? { value: rnd(r, MO.len(sc) + 1) } : null; }, run: (c, a) => { const sc = MA.scene(c.s); if (sc) MA.ui().at = clamp(Math.round(+a.value || 0), 0, MO.len(sc)); } },
  { id: 'motion.keyGo', needs: needShape, args: { d: 'int' }, label: (c, a) => (a.d | 0) < 0 ? 'THE KEY BEFORE' : 'THE NEXT KEY', icon: (c, a) => (a.d | 0) < 0 ? 'left' : 'right', tip: (c, a) => 'The cursor to the shape\'s ' + ((a.d | 0) < 0 ? 'key before' : 'next key'),
    when: picked, whyNot: NO_SHAPE, gen: (c, r) => picked(c) ? { d: r() < 0.5 ? -1 : 1 } : null,
    run: (c, a) => { const sh = MA.shape(c.s), t = MA.at(c.s); if (!sh) return; const l = sh.keys.map(k => k.t), to = (a.d | 0) < 0 ? l.filter(q => q < t).pop() : l.find(q => q > t); if (to != null) MA.ui().at = to; } },
  { id: 'motion.key', needs: needShape, args: { x: 'num?', y: 'num?', s: 'num?', r: 'num?', p: 'num?' }, label: 'KEY', short: '+ KEY', icon: 'filmSetKey', tip: 'Save this pose at the cursor',
    when: c => { const sh = MA.shape(c.s); return !!sh && (MA.keyAt(c.s) >= 0 || sh.keys.length < MO.MAX_KEYS); }, whyNot: c => picked(c) ? 'A shape holds ' + MO.MAX_KEYS + ' keys at most' : NO_SHAPE,
    gen: (c, r) => picked(c) ? { x: 20 + rnd(r, 280), y: 20 + rnd(r, 160) } : null, run: (c, a) => editShape(c.s, sh => putKey(c.s, sh, /** @type {any} */ (a))) },
  { id: 'motion.pose', needs: needShape, args: { key: 'str', value: 'num' }, label: (c, a) => { const p = poseSpec(a.key); return p ? p.label : 'A POSE'; }, noIcon: 'a number', tip: (c, a) => { const p = poseSpec(a.key); return p ? p.tip : 'A number of the pose at the cursor'; },
    when: (c, a) => MA.poseOf(MA.shape(c.s)).some(p => p.key === a.key), whyNot: c => picked(c) ? 'This shape has no such number' : NO_SHAPE,
    get: (c, a) => { const p = MA.poseNow(c.s); return p ? p[String(a.key)] | 0 : 0; },
    gen: (c, r) => { const l = MA.poseOf(MA.shape(c.s)); if (!l.length) return null; const p = l[rnd(r, l.length)], lo = Math.max(p.min, p.key === 's' ? 20 : -360), hi = Math.min(p.max, 360); return { key: p.key, value: lo + rnd(r, hi - lo + 1) }; },
    run: (c, a) => { const p = poseSpec(a.key); return p ? editShape(c.s, sh => putKey(c.s, sh, { [p.key]: clamp(Math.round(+a.value || 0), p.min, p.max) })) : []; } },
  { id: 'motion.keyRemove', needs: c => { const n = needShape(c); if (n) return n; const sh = MA.shape(c.s); return !sh || (sh.keys.length > 1 && MA.keyAt(c.s) >= 0) ? null : MA.keyAt(c.s) >= 0 ? ['motion.at', { value: MA.at(c.s) + 4 }] : ['motion.key', {}]; }, // (a second key, at the cursor: the cursor on, then a key)
    args: {}, label: 'REMOVE THE KEY', short: '- KEY', icon: 'filmDropKey', tip: 'Remove the pose at the cursor', when: c => { const sh = MA.shape(c.s); return !!sh && sh.keys.length > 1 && MA.keyAt(c.s) >= 0; },
    whyNot: c => { const sh = MA.shape(c.s); return !sh ? NO_SHAPE : sh.keys.length < 2 ? 'A shape keeps its last key' : 'No key at the cursor. The arrows go to one'; }, gen: c => { const sh = MA.shape(c.s); return sh && sh.keys.length > 1 && MA.keyAt(c.s) >= 0 ? {} : null; },
    run: c => { const k = MA.keyAt(c.s); return editShape(c.s, sh => { sh.keys.splice(k, 1); }); } },
  { id: 'motion.ease', needs: needShape, args: { value: 'int' }, label: 'TWEEN', noIcon: 'a choice', tip: 'Easing from this key to the next', when: picked, whyNot: NO_SHAPE,
    get: c => { const sh = MA.shape(c.s); return sh ? Math.max(0, MO.EASES.indexOf(sh.keys[MA.keyBefore(c.s)].ease || 'LINEAR')) : 0; }, opts: () => MO.EASES.slice(), gen: (c, r) => picked(c) ? { value: rnd(r, MO.EASES.length) } : null,
    run: (c, a) => { const k = MA.keyBefore(c.s); return editShape(c.s, sh => { sh.keys[k].ease = MO.EASES[clamp(a.value | 0, 0, MO.EASES.length - 1)]; }); } },
  { id: 'motion.wait', needs: needShape, args: {}, label: 'WAIT FOR A NOTE', short: 'WAIT', noIcon: 'its name', tip: 'Hold this key until the NOTES FROM track plays a note', when: picked, whyNot: NO_SHAPE,
    on: c => { const s = (c || C.ctx()).s, sh = MA.shape(s); return !!sh && !!sh.keys[MA.keyBefore(s)].wait; }, gen: c => picked(c) ? {} : null,
    run: c => { const k = MA.keyBefore(c.s); return editShape(c.s, sh => { sh.keys[k].wait = sh.keys[k].wait ? 0 : 1; }); } },
  { id: 'motion.path', needs: needShape, args: { pts: 'list' }, label: 'PATH', icon: 'pencil', tip: 'Draw a path for the shape to follow. Empty clears it', when: picked, whyNot: NO_SHAPE,
    gen: (c, r) => picked(c) ? { pts: [0, 1, 2, 3].map(() => [20 + rnd(r, 280), 20 + rnd(r, 160)]) } : null,
    run: (c, a) => editShape(c.s, sh => { const l = MA.thin(a.pts, MO.MAX_PATH); sh.path = l.length > 1 ? l : []; if (sh.path.length && sh.keys.length === 1 && !sh.keys[0].p) { const sc = /** @type {MotionScene} */ (MA.scene(c.s)); sh.keys.push(Object.assign({}, sh.keys[0], { t: MO.len(sc), p: 1000 })); } }) }, // (a first path: a move along it, start to end)
  { id: 'motion.points', needs: c => { const sh = MA.shape(c.s); return !has(c) ? ['motion.new', {}] : sh && (sh.kind === 'POLY') ? null : ['motion.add', { kind: 'POLY' }]; }, args: { pts: 'list' }, label: 'CORNERS', icon: 'pencil',
    tip: 'A POLY\'s corners about its middle. None: its own', when: c => { const sh = MA.shape(c.s); return !!sh && (sh.kind === 'POLY'); }, whyNot: 'Pick a POLY shape first',
    gen: (c, r) => { const sh = MA.shape(c.s); return sh && (sh.kind === 'POLY') ? { pts: [[0, -40], [10 + rnd(r, 40), -20], [5 + rnd(r, 30), 10], [10 + rnd(r, 40), 30], [0, 40]] } : null; },
    run: (c, a) => editShape(c.s, sh => { const l = MA.thin(a.pts, MO.MAX_PTS); sh.pts = l.length >= 3 ? l : []; }) },
  // a channel moved whole (CHANNEL): from its card or its page, MOVE opens MOTION on it
  { id: 'motion.layer', args: { ch: 'int' }, label: 'MOVE', icon: 'right', tip: (c, a) => 'Move layer ' + ((a.ch | 0) + 1) + ': its place, size and turn, on MOTION', gen: (c, r) => ({ ch: rnd(r, 4) }),
    run: (c, a) => { const u = vid.ui(); u.sel = clamp(a.ch | 0, 0, 3); u.view = vid.VIEWS.indexOf('MOTION'); } },
  { id: 'motion.home', args: { ch: 'int' }, label: 'RESET', icon: 'undo', tip: (c, a) => 'Channel ' + ((a.ch | 0) + 1) + ' back in the middle, its own size, facing you',
    when: (c, a) => MA.moved(c.s, a.ch | 0), whyNot: 'It is in the middle, its own size, facing you', gen: (c, r) => ({ ch: rnd(r, 4) }),
    run: (c, a) => { const i = clamp(a.ch | 0, 0, 3); let ops = /** @type {Op[]} */ ([]); for (const [k, v] of /** @type {[string, number][]} */ ([['x', 0], ['y', 0], ['zoom', 256], ['rotX', 0], ['rotY', 0], ['rotZ', 0], ['eye', 256]])) if (vid.get(c.s, i, k) !== v) ops = vid.then(c.s, ops, t => vid.ops(t, i, k, v)); return ops; } },
]);
/** @type {Record<string, string>} */
const ADD_TIPS = { LINE: 'a line', BOX: 'a box', OVAL: 'an oval', POLY: 'a polygon: so many sides, or corners you draw', TEXT: 'a line of text in the drawing letters', SPRITE: 'a PAINT picture as a sprite: its part that is not key',
};
MA.nameOf = sh => sh.kind === 'TEXT' ? sh.kind + ' ' + String(sh.text || '').slice(0, 8) : sh.kind;
// a time in sixteenths as bar.beat.sixteenth
MA.timeText = t => { t = Math.max(0, Math.round(t)); return (Math.floor(t / 16) + 1) + '.' + (Math.floor(t % 16 / 4) + 1) + '.' + (t % 4 + 1); };
})();
