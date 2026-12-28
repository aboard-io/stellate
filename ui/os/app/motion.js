// STELLATE 88 core: MOTION and SOLID, the VSE-88's animation programs (roadmap 2.2, 2.3; docs/STELLATE88.md 43.33,
// 43.34): their model and commands, no drawing. A scene (song.video.motion, four at most) is shapes on a stage, each with keys on a
// timeline in bars and beats; MOTION's shapes are flat (lines, boxes, ovals, polygons, text, a PAINT picture as a
// sprite), SOLID's are low-poly solids on the same stage and timeline, with the scene's camera and lights (keyed too,
// if asked). The pure part is motion-core.js and solid-core.js (S88Motion, S88Solid). A scene is on the air through a
// slot of the clip memory: the chip's driver asks vid.liveScene for each slot each frame, and a scene that plays into
// it gives its scene list and the song's place (stopped: the timeline's cursor); the chip draws it (43.33), and any
// channel's CLIP source plays it, mixed, keyed and wiped as a clip is. The stage on the screen draws with the chip's
// arithmetic written out in JavaScript (MA.render), the same pixels. Every action is a command of plain arguments, so
// a script (SPL) builds a scene.
(function () {
'use strict';
const Host = window.S88Host, M = window.S88, C = window.S88C, A = window.S88App, St = window.S88State, U = St.U;
const MO = window.S88Motion, SO = window.S88Solid, LIB = window.S88SolidLib, vid = A.vid, PT = A.paint, clamp = Host.clamp;
const MA = A.motion = /** @type {MotionApp} */ ({});
MA.core = MO; MA.solid = SO; MA.lib = LIB;
// ======================================================================= the screen's state (not the song's)
// scene: the scene shown (0..3); sel: its shape picked; at: the timeline's cursor, in sixteenths
const SHAPE = /** @type {{ scene: number, sel: number, at: number }} */ (/** @type {any} */ (St.SHAPE).motion); // (os/core/state.js)
// Each draft owns a cursor. Only the synchronous command call sees it.
// No editor state is installed across an await, even for imported SPL.
let cursor = /** @type {typeof SHAPE | null} */ (null);
MA.ui = () => cursor || U.motion || (U.motion = Object.assign({}, SHAPE));
const stageCommands = new Set([
  'motion.new','motion.bg','motion.bars','motion.slot','motion.track','motion.loop','motion.air',
  'motion.add','motion.pick','motion.del','motion.raise','motion.set','motion.text','motion.at',
  'motion.key','motion.pose','motion.keyDel','motion.ease','motion.wait','motion.path','motion.points',
  'solid.add','solid.cam','solid.light','solid.amb','solid.camKey','solid.camKeyDel','solid.camEase',
  'solid.spin','solid.data','solid.grow'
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
        if (++count>512) { reason=S88L10n.t('ui-motion-preview-allows-512-picture-commands-reason'); return false; }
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
          reason = typeof spec.whyNot==='function' ? spec.whyNot(ctx,args) : spec.whyNot || S88L10n.t('ui-motion-check-the-scene-and-shape-reason');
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
    if (!MA.scene(ctx.s,k)) throw Error(S88L10n.t('ui-motion-add-a-scene-with-motion-new-error'));
    if (widgets.length && !window.S88Spl.parse(src).uses?.includes('controls')) throw Error(S88L10n.t('ui-motion-add-use-controls-above-the-sliders-error'));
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
const FLAT = MO.KINDS, SOLID = MO.SOLIDS;
MA.PROPS = [
  { key: 'col', label: S88L10n.t('ui-motion-colour-label'), tip: S88L10n.t('ui-motion-the-shape-s-colour-a-solid-tip'), min: 0, max: 255 },
  { key: 'fill', label: S88L10n.t('ui-motion-filled-label'), short: S88L10n.t('ui-motion-fill-short'), tip: S88L10n.t('ui-motion-filled-or-outline-only-tip'), min: 0, max: 1, list: ['OUTLINE', 'FILLED'], kinds: ['BOX', 'OVAL', 'POLY'] },
  { key: 'w', label: S88L10n.t('ui-motion-width-label'), tip: S88L10n.t('ui-motion-how-wide-it-is-in-pixels-tip'), min: 1, max: 640, kinds: ['LINE', 'BOX', 'OVAL', 'POLY'].concat(SOLID) },
  { key: 'h', label: S88L10n.t('ui-motion-height-label'), tip: S88L10n.t('ui-motion-how-tall-it-is-in-pixels-tip'), min: 1, max: 400, kinds: ['LINE', 'BOX', 'OVAL', 'POLY', 'TEXT'] },
  { key: 'face', label: S88L10n.t('ui-motion-face-label'), tip: S88L10n.t('ui-motion-choose-the-lettering-for-this-line-tip'), min: 0, max: faces.length-1, list: faces, kinds: ['TEXT'] },
  { key: 'n', label: S88L10n.t('ui-motion-sides-label'), tip: S88L10n.t('ui-motion-a-polygon-s-sides-a-solid-tip'), min: 3, max: 24, kinds: ['POLY', 'BALL', 'TUBE', 'CONE', 'RING', 'LATHE', 'TEAPOT', 'CHART'] },
  { key: 'chart', label: S88L10n.t('ui-motion-chart-label'), tip: S88L10n.t('ui-motion-draw-the-numbers-as-a-pie-tip'), min: 0, max: SO.CHARTS.length - 1, list: SO.CHARTS, kinds: ['CHART'], str: true },
  { key: 'pull', label: S88L10n.t('ui-motion-pull-out-label'), short: S88L10n.t('ui-motion-pull-short'), tip: S88L10n.t('ui-motion-which-pie-slice-stands-out-from-tip'), min: 0, max: SO.CHART_MAX, kinds: ['CHART'] },
  { key: 'clip', label: S88L10n.t('ui-motion-picture-label'), tip: S88L10n.t('ui-motion-the-slot-of-the-clip-memory-tip'), min: 0, max: 7, list: [0, 1, 2, 3, 4, 5, 6, 7].map(k => 'SLOT ' + (k + 1)), kinds: ['SPRITE'] },
  { key: 'shade', label: S88L10n.t('ui-motion-shading-label'), short: S88L10n.t('ui-motion-shade-short'), tip: S88L10n.t('ui-motion-flat-faces-smooth-shading-or-wireframe-tip'), min: 0, max: 2, list: MO.SHADES, kinds: SOLID, str: true },
  { key: 'dither', label: S88L10n.t('ui-motion-dither-label'), tip: S88L10n.t('ui-motion-dither-between-two-colours-to-fake-tip'), min: 0, max: 1, list: ['OFF', 'ON'], kinds: SOLID },
  { key: 'follow', label: S88L10n.t('ui-motion-face-path-label'), short: S88L10n.t('ui-motion-follow-short'), tip: S88L10n.t('ui-motion-rotate-the-shape-to-face-along-tip'), min: 0, max: 1, list: ['OFF', 'ON'] },
  { key: 'vel', label: S88L10n.t('ui-motion-velocity-label'), tip: S88L10n.t('ui-motion-how-far-a-note-s-velocity-tip'), min: 0, max: 100 },
  { key: 'pitch', label: S88L10n.t('ui-motion-pitch-picks-label'), short: S88L10n.t('ui-motion-pitch-short'), tip: S88L10n.t('ui-motion-the-newest-note-s-pitch-picks-tip'), min: 0, max: 3, list: MO.PITCHES, str: true },
];
MA.propsOf = sh => sh ? MA.PROPS.filter(p => !p.kinds || p.kinds.includes(sh.kind)) : [];
const prop = (/** @type {unknown} */ key) => MA.PROPS.find(p => p.key === key) || null;
// a pose's numbers: where a key puts the shape (flat shapes: x, y, s, r, p; solids also z, rx, ry)
MA.POSE = [
  { key: 'x', label: S88L10n.t('ui-motion-x-label'), tip: S88L10n.t('ui-motion-horizontal-position-of-its-center-in-tip'), min: -200, max: 520 },
  { key: 'y', label: S88L10n.t('ui-motion-y-label'), tip: S88L10n.t('ui-motion-vertical-position-of-its-center-in-tip'), min: -200, max: 400 },
  { key: 's', label: S88L10n.t('ui-motion-size-label'), tip: S88L10n.t('ui-motion-scale-in-percent-100-is-actual-tip'), min: 1, max: 800 },
  { key: 'r', label: S88L10n.t('ui-motion-rotate-label'), tip: S88L10n.t('ui-motion-rotation-on-the-screen-in-degrees-tip'), min: -1440, max: 1440 },
  { key: 'p', label: S88L10n.t('ui-motion-along-path-label'), tip: S88L10n.t('ui-motion-position-along-the-path-0-to-tip'), min: 0, max: 1000, path: true },
  { key: 'z', label: S88L10n.t('ui-motion-z-label'), tip: S88L10n.t('ui-motion-depth-in-pixels-negative-is-closer-tip'), min: -300, max: 999, solid: true },
  { key: 'rx', label: S88L10n.t('ui-motion-tilt-label'), tip: S88L10n.t('ui-motion-tilt-forward-or-back-in-degrees-tip'), min: -1440, max: 1440, solid: true },
  { key: 'ry', label: S88L10n.t('ui-motion-spin-label'), tip: S88L10n.t('ui-motion-rotation-around-the-vertical-axis-in-tip'), min: -1440, max: 1440, solid: true },
  { key: 'g', label: S88L10n.t('ui-motion-grow-label'), tip: S88L10n.t('ui-motion-how-much-of-the-chart-is-tip'), min: 0, max: 1000, chart: true },
];
MA.poseOf = sh => sh ? MA.POSE.filter(p => (!p.solid || MO.isSolid(sh.kind)) && (!p.path || (sh.path || []).length > 1) && (!p.chart || sh.kind === 'CHART')) : [];
// a pose's number held to its range (a key's place, size, turn; along the path and GROW in thousandths)
/** @type {Record<string, number[]>} */
const LIM = { s: [1, 1600], p: [0, 1000], g: [0, 1000], x: [-999, 999], y: [-999, 999], z: [-999, 999] };
const poseClamp = (/** @type {string} */ k, /** @type {number} */ v) => { const l = LIM[k] || [-3600, 3600]; return clamp(Math.round(v || 0), l[0], l[1]); };
// a shape's pose at t, with a chart's GROW
/** @param {MotionShape} sh @param {number} t */
const poseOfAt = (sh, t) => { const p = MO.poseAt(sh, t, []); if (sh.kind === 'CHART') p.g = SO.growAt(sh, t); return p; };
const poseSpec = (/** @type {unknown} */ key) => MA.POSE.find(p => p.key === key) || null;
// the picked shape's pose at the cursor, whole numbers (what a new key there would hold)
MA.poseNow = s => { const sh = MA.shape(s), sc = MA.scene(s); if (!sh || !sc) return null; const p = poseOfAt(sh, MA.at(s)), out = /** @type {any} */ ({}); for (const q of MA.POSE) out[q.key] = clamp(Math.round(p[q.key] || 0), q.key === 's' ? 1 : -3600, 3600); out.p = clamp(out.p, 0, 1000); out.g = clamp(out.g, 0, 1000); return out; };
// the key at the cursor (its place in the shape's keys; -1: none), the key at or before it
MA.keyAt = s => { const sh = MA.shape(s), t = MA.at(s); return sh ? sh.keys.findIndex(k => k.t === t) : -1; };
MA.keyBefore = s => { const sh = MA.shape(s), t = MA.at(s); if (!sh) return -1; let at = 0; sh.keys.forEach((k, i) => { if (k.t <= t) at = i; }); return at; };
// the shape with a key at the cursor holding these numbers over its pose there (a key there already: changed)
/** @param {Song} s @param {MotionShape} sh @param {Record<string, number>} vals */
const putKey = (s, sh, vals) => {
  const t = MA.at(s), pose = poseOfAt(sh, t), at = sh.keys.findIndex(k => k.t === t), before = sh.keys.filter(k => k.t <= t).pop();
  const key = at >= 0 ? sh.keys[at] : Object.assign(MO.defKey(t), { ease: before ? before.ease : 'LINEAR' });
  for (const q of MA.POSE) { if (q.chart && sh.kind !== 'CHART') continue; const v = vals[q.key] != null ? +vals[q.key] : at >= 0 ? (key[q.key] == null && q.key === 'g' ? 1000 : key[q.key]) : pose[q.key]; key[q.key] = poseClamp(q.key, v); }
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
  if (kind === 'CHART') { // (its numbers, its style; turned to show its top: a pie tipped toward you, the others a three-quarter view too)
    if (a.data != null) sh.data = chartText(a.data); const st = String(a.chart || '').toUpperCase(); if (SO.CHARTS.includes(st)) sh.chart = st;
    k.rx = sh.chart === 'PIE' ? 35 : 12; k.ry = sh.chart === 'PIE' ? 0 : -25;
  }
  return sh;
};
// a chart's numbers as the song keeps them, SALES 12, RENT 7: from that text (as typed in its field) or a script's {SALES: 12, RENT: 7}
const chartText = (/** @type {unknown} */ v) => (v && typeof v === 'object' ? Object.entries(v).map(([k, n]) => k + ' ' + n).join(', ') : String(v == null ? '' : v)).toUpperCase().slice(0, 64);
// ======================================================================= the camera keyed (43.34)
// a camera key's numbers and their ranges: the camera (CAM), the room, the two lights (LIGHT)
/** @returns {Record<string, number[]>} */
const camRange = () => ({ yaw: [CAM.yaw[2], CAM.yaw[3]], pitch: [CAM.pitch[2], CAM.pitch[3]], eye: [CAM.eye[2], CAM.eye[3]], amb: [0, 100],
  az0: [LIGHT.az[2], LIGHT.az[3]], el0: [LIGHT.el[2], LIGHT.el[3]], level0: [0, 100], az1: [LIGHT.az[2], LIGHT.az[3]], el1: [LIGHT.el[2], LIGHT.el[3]], level1: [0, 100] });
// the camera, the room and the lights at t (the cursor's, if none given): whole numbers, as the chip has them there
MA.camAt = (s, t) => {
  const sc = MA.scene(s); if (!sc) return null;
  const ks = MO.camKeys(sc).map(k => ({ t: Math.round(k.t), ease: Math.max(0, MO.EASES.indexOf(k.ease)), wait: 0, v: MO.CAM_NUMS.map((/** @type {string} */ q) => Math.round(k[q] || 0) * 256) }));
  const v = MO.keyedQ(ks, [], Math.floor((t == null ? MA.at(s) : t) * 256), 0, 0), out = /** @type {Record<string, number>} */ ({});
  MO.CAM_NUMS.forEach((/** @type {string} */ q, /** @type {number} */ i) => { out[q] = Math.round(v[i] / 256); });
  return out;
};
MA.camKeyed = s => { const sc = MA.scene(s); return !!sc && !!sc.camKeys && sc.camKeys.length > 0; };
// the camera key at the cursor (-1: none), the one at or before it
MA.camKeyAt = s => { const sc = MA.scene(s), t = MA.at(s); return sc && sc.camKeys ? sc.camKeys.findIndex(k => k.t === t) : -1; };
MA.camKeyBefore = s => { const sc = MA.scene(s), t = MA.at(s); let at = 0; if (sc && sc.camKeys) sc.camKeys.forEach((k, i) => { if (k.t <= t) at = i; }); return at; };
// the scene with a camera key at t holding these numbers over the camera there (keyed first, from the scene's own, if
// it was not); false: no room
/** @param {Song} s @param {MotionScene} sc @param {number} t @param {Record<string, number>} vals */
const putCam = (s, sc, t, vals) => {
  const now = /** @type {Record<string, number>} */ (MA.camAt(s, t)), rg = camRange();
  if (!sc.camKeys || !sc.camKeys.length) sc.camKeys = [MO.camKey(sc, 0)];
  let k = sc.camKeys.find(q => q.t === t);
  if (!k) { if (sc.camKeys.length >= MO.MAX_KEYS) return false; const before = sc.camKeys.filter(q => q.t <= t).pop(); k = Object.assign(MO.camKey(sc, t), now, { t, ease: before ? before.ease : 'LINEAR' }); sc.camKeys.push(k); sc.camKeys.sort((a, b) => a.t - b.t); }
  const key = /** @type {MotionCamKey} */ (k);
  for (const q of MO.CAM_NUMS) if (vals[q] != null) key[q] = clamp(Math.round(+vals[q] || 0), rg[q][0], rg[q][1]);
  return true;
};
// the scene's own camera, room and lights from numbers (the camera keys taken away: what was at the cursor stays)
/** @param {MotionScene} sc @param {Record<string, number>} v */
const camOwn = (sc, v) => { sc.cam = { yaw: v.yaw, pitch: v.pitch, eye: v.eye }; sc.amb = v.amb; sc.lights = [{ az: v.az0, el: v.el0, level: v.level0 }, { az: v.az1, el: v.el1, level: v.level1 }]; };
// ======================================================================= the commands
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const has = (/** @type {CommandCtx} */ c) => !!MA.scene(c.s), picked = (/** @type {CommandCtx} */ c) => !!MA.shape(c.s);
/** @type {(c: CommandCtx) => [string, object] | null} */
const needScene = c => has(c) ? null : ['motion.new', {}];
/** @type {(c: CommandCtx) => [string, object] | null} */
const needShape = c => !has(c) ? ['motion.new', {}] : picked(c) ? null : ['motion.add', { kind: 'BOX' }];
/** @type {(c: CommandCtx) => [string, object] | null} */
const needSolid = c => { const sh = MA.shape(c.s); return !has(c) ? ['motion.new', {}] : sh && MO.isSolid(sh.kind) ? null : ['solid.add', { kind: 'CUBE' }]; };
const NO_SCENE = S88L10n.t('ui-motion-no-scene-here-yet-new-scene-reason'), NO_SHAPE = S88L10n.t('ui-motion-add-a-shape-first-reason');
// room for one more (the chip is sent sixteen solids and shapes at most, a chart one a piece); for these too
const room = (/** @type {CommandCtx} */ c, /** @type {number} */ more = 1) => { const sc = MA.scene(c.s); return !!sc && MO.chipShapes(sc) + more <= MO.MAX_SHAPES; };
const isChart = (/** @type {CommandCtx} */ c) => { const sh = MA.shape(c.s); return !!sh && sh.kind === 'CHART'; };
/** @type {(c: CommandCtx) => [string, object] | null} */
const needChart = c => !has(c) ? ['motion.new', {}] : isChart(c) ? null : ['solid.add', { kind: 'CHART' }];
const NO_ROOM = S88L10n.t('ui-motion-a-scene-holds-max-shapes-solids-reason', { MAX_SHAPES: String(MO.MAX_SHAPES) });
const addArgs = { kind: 'str', text: 'str?', x: 'int?', y: 'int?', w: 'int?', h: 'int?', col: 'int?', n: 'int?' };
const solidArgs = Object.assign({}, addArgs, { kind: 'str?', item: 'str?', mesh: 'str?', data: 'obj|str?', chart: 'str?' });
// the pieces a chart would be: its numbers changed to these
const piecesOf = (/** @type {MotionShape} */ sh, /** @type {unknown} */ data) => SO.chart(data === undefined ? sh : Object.assign({}, sh, { data: chartText(data) })).pieces.length;
// GROW: keys over the first beats (a bar, unless told), the chart's pieces sized up one after another, each popping in
// over its own stretch; the pose between kept as it was (a spin goes on turning), the keys after it left
/** @param {MotionShape} sh @param {MotionScene} sc @param {unknown} beats */
const growKeys = (sh, sc, beats) => {
  const n = SO.chart(sh).pieces.filter((/** @type {any} */ p) => p.grow).length, span = clamp(beats == null ? 16 : (/** @type {number} */ (beats) | 0) * 4, n, MO.len(sc));
  const times = /** @type {number[]} */ ([]); for (let k = 0; k <= n; ++k) times.push(Math.round(k * span / n));
  const poses = times.map(t => poseOfAt(sh, t)), easeAt = (/** @type {number} */ t) => { const b = sh.keys.filter(q => q.t <= t).pop(); return b ? b.ease : 'LINEAR'; };
  const same = (/** @type {any} */ p, /** @type {any} */ q) => MA.POSE.every(d => d.key === 'g' || Math.round(p[d.key] || 0) === Math.round(q[d.key] || 0));
  const keys = times.map((t, k) => { const key = /** @type {MotionKey} */ (MO.defKey(t)); for (const d of MA.POSE) if (d.key !== 'g') key[d.key] = poseClamp(d.key, poses[k][d.key]);
    key.g = Math.round(1000 * k / n); key.ease = k < n && same(poses[k], poses[k + 1]) ? 'EASE OUT' : easeAt(t); return key; });
  const all = keys.concat(sh.keys.filter(q => q.t > span).map(q => { const c = Object.assign({}, q); delete c.g; return c; }));
  if (all.length > MO.MAX_KEYS) return false;
  sh.keys = all; return true;
};
// the shape solid.add makes (null: none such): a kind of SOLID's own; the LIBRARY's item (one of SOLID's own kinds
// with its sides or its letters, or a MODEL by its name); a model brought in, its mesh packed
/** @param {CommandArgs} a @returns {MotionShape | null} */
const solidOf = a => {
  if (a.item == null) { const kind = String(a.kind || '').toUpperCase(); return SOLID.includes(kind) && kind !== 'MODEL' ? made(kind, a) : null; }
  if (String(a.item).toUpperCase() === 'IMPORT') { const m = a.mesh ? LIB.unpack(String(a.mesh)) : null; if (!m || !m.f.length) return null; const sh = made('MODEL', Object.assign({}, a, { text: a.text || 'MODEL' })); sh.item = 'IMPORT'; sh.mesh = String(a.mesh); return sh; }
  const it = LIB.get(String(a.item)); if (!it) return null;
  if (it.as) return made(it.as.kind, Object.assign({ n: it.as.n, text: it.as.text }, a));
  const sh = made('MODEL', a); sh.item = it.id; return sh;
};
const itemName = (/** @type {CommandArgs} */ a) => { if (String(a.item).toUpperCase() === 'IMPORT') return String(a.text || 'MODEL').toUpperCase(); const it = LIB.get(String(a.item)); return it ? it.name : 'A SOLID'; };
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
    return S88L10n.t('ui-motion-use-index-red-green-blue-with-reason');
  return '';
}
function sceneProblem(/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) {
  if (has(c)) return S88L10n.t('ui-motion-choose-an-empty-scene-in-motion-notice');
  const slot=sceneSlot(c.s,a);
  // A saved variation may own both a display list and a copied Paint backdrop.
  if (slot>=vid.CLIP_SLOTS && !freeSlot(c.s,slot) && !('revisionSlot' in c && c.revisionSlot===slot))
    return S88L10n.t('ui-motion-this-scene-identifier-is-in-use-notice');
  if (a.palette==null) return '';
  const problem=paletteProblem(a.palette);
  if (problem) return problem;
  if (!freeSlot(c.s,sceneSlot(c.s,a))) return S88L10n.t('ui-motion-choose-an-unused-slot-for-a-notice');
  return slot>=vid.CLIP_SLOTS || PT.room(c.s) ? '' : S88L10n.t('ui-motion-a-new-palette-needs-room-for-reason');
}
C.defs('vid', [
  { id: 'motion.scene', args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a choice', on: (c, a) => (MA.ui().scene | 0) === (a.value | 0),
    get: () => MA.ui().scene | 0, opts: () => MA.sceneNames(M.song), gen: (c, r) => ({ value: rnd(r, sceneCount(c.s)) }),
    run: (c, a) => { A.closeSceneDraft(); const u = MA.ui(); u.scene = clamp(a.value | 0, 0, sceneCount(c.s) - 1); u.sel = 0; u.at = 0; } },
  { id: 'motion.new', args: { independent:'int?', slot: 'int?', bars: 'int?', palette: 'list?' }, copyKeys: 'lLt', icon: 'plus', when: (c,a) => !sceneProblem(c,a), whyNot: sceneProblem,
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
  { id:'motion.name',needs:needScene,args:{value:'str'},copyKeys: 'ltw',noIcon:'text',

    when:c=>has(c) && !MA.scene(c.s).panel?.src,
    get:c=>MA.scene(c.s)?.name || '',gen:c=>has(c)?{value:'WATER'}:null,
    run:(c,a)=>edit(c.s,sc=>{sc.name=String(a.value).trim().slice(0,16) || 'SCENE '+(MA.ui().scene+1);}) },
  { id: 'motion.remove', needs: needScene, args: {}, copyKeys: 'lst', icon: 'trash', when: has, whyNot: NO_SCENE, gen: c => has(c) ? {} : null,
    run: c => MA.sceneOps(c.s, MA.ui().scene | 0, null) },
  sceneNum('motion.bars', 'bars', S88L10n.t('ui-motion-motion-bars-label'), 1, MO.MAX_BARS, S88L10n.t('ui-motion-motion-bars-tip')),
  sceneNum('motion.slot', 'slot', S88L10n.t('ui-motion-motion-slot-label'), 0, 7, S88L10n.t('ui-motion-motion-slot-tip'), [0, 1, 2, 3, 4, 5, 6, 7].map(k => 'SLOT ' + (k + 1))),
  sceneNum('motion.bg', 'bg', S88L10n.t('ui-motion-motion-bg-label'), 0, 255, S88L10n.t('ui-motion-motion-bg-tip')),
  { id: 'motion.loop', needs: needScene, args: {}, copyKeys: 'lt', icon: 'loop', when: has, whyNot: NO_SCENE, on: c => { const sc = MA.scene((c || C.ctx()).s); return !!sc && !!sc.loop; },
    gen: c => has(c) ? {} : null, run: c => edit(c.s, sc => { sc.loop = sc.loop ? 0 : 1; }) },
  { id: 'motion.air', needs: needScene, args: { ch: 'int', key:'bool?' }, label: (c, a) => S88L10n.t('command-motion-air-label', { value: String(((a.ch | 0) + 1)) }), short: (c, a) => String((a.ch | 0) + 1), noIcon: 'a number', tip: (c, a) => S88L10n.t('command-motion-air-tip', { value: String(((a.ch | 0) + 1)) }),
    when: c => { const sc=MA.scene(c.s); return !!sc && !slotConflict(c.s,sc); },
    whyNot: c => has(c) ? S88L10n.t('command-motion-air-why-1') : NO_SCENE,
    on: (c,a) => { const s=(c || C.ctx()).s, sc=MA.scene(s); return !!sc && MA.onAir(s,sc).includes(a.ch|0); },
    gen: (c,r) => has(c) ? {ch:rnd(r,4)} : null,
    run: (c, a) => { const sc = /** @type {MotionScene} */ (MA.scene(c.s)), i = clamp(a.ch | 0, 0, 3);
      let ops = vid.ops(c.s, i, 'gen', 'CLIP');
      if (a.key) ops=vid.then(c.s,ops,t=>vid.ops(t,i,'blend','KEY'));
      for (const [k, v] of /** @type {[string, number][]} */ ([['clip', sc.slot | 0], ['fader', 255], ['mute', 0], ['loopA', 0], ['loopB', 0]])) ops = vid.then(c.s, ops, t => vid.ops(t, i, k, v)); return ops; } },
  { id: 'motion.track', needs: needScene, args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a choice', when: has, whyNot: NO_SCENE,
    get: c => { const sc = MA.scene(c.s); return sc ? (sc.track | 0) + 1 : 0; }, opts: c => ['NONE'].concat((c || C.ctx()).s.tracks.map(t => t.name)), gen: (c, r) => has(c) ? { value: rnd(r, c.s.tracks.length + 1) } : null,
    run: (c, a) => edit(c.s, sc => { sc.track = clamp((a.value | 0) - 1, -1, c.s.tracks.length - 1); }) },
  { id: 'motion.add', needs: needScene, args: {...addArgs,font:'str?',fit:'int?'}, label: (c, a) => a.kind ? String(a.kind) : S88L10n.t('command-motion-add-label'), icon: (c, a) => shapeIcons[String(a.kind)] || 'shShape', tip: (c, a) => S88L10n.t('command-motion-add-tip', { value: String((ADD_TIPS[String(a.kind)] || S88L10n.t('ui-motion-a-shape-to-the-stage-tip'))) }),
    when: (c, a) => room(c) && (a.kind == null || FLAT.includes(String(a.kind).toUpperCase())) &&
      (a.fit==null || (String(a.kind).toUpperCase()==='TEXT' && Number.isInteger(a.fit) && a.fit>=1 && a.fit<=MO.W)) &&
      (a.font==null || (String(a.kind).toUpperCase()==='TEXT' && faces.includes(String(a.font).toUpperCase()))),
    whyNot: (c,a) => !has(c) ? NO_SCENE : a.fit!=null && room(c) && (a.fit<1 || a.fit>MO.W || String(a.kind).toUpperCase()!=='TEXT') ? S88L10n.t('command-motion-add-why-1') : a.font!=null && room(c) ? S88L10n.t('command-motion-add-why-2') : S88L10n.t('command-motion-add-why-3', { MAX_SHAPES: String(MO.MAX_SHAPES) }),
    gen: (c, r) => room(c) ? { kind: FLAT[rnd(r, FLAT.length)] } : null, run: add(FLAT) },
  // a solid of SOLID's own kind, or the LIBRARY's item (item: its FOLDER/NAME), or a model brought in (item IMPORT, its
  // mesh packed, its name in text): one undo step, the library closed to show it on the stage
  { id: 'solid.add', needs: needScene, args: solidArgs, label: (c, a) => a.item ? itemName(a) : a.kind ? String(a.kind) : S88L10n.t('command-solid-add-label'), noIcon: 'its name',
    tip: (c, a) => a.item ? S88L10n.t('command-solid-add-tip', { value: String(itemName(a).toLowerCase()), value2: String(LIB.get(a.item) ? ', from ' + LIB.get(a.item).folder.toLowerCase() : '') }) : S88L10n.t('command-solid-add-tip-2', { value: String((ADD_TIPS[String(a.kind)] || S88L10n.t('ui-motion-a-solid-to-the-stage-tip'))) }),
    when: (c, a) => room(c, String(a.kind || '').toUpperCase() === 'CHART' && a.item == null ? piecesOf(made('CHART', a), undefined) : 1) && (a.item != null ? !!solidOf(a) : a.kind == null || (SOLID.includes(String(a.kind).toUpperCase()) && String(a.kind).toUpperCase() !== 'MODEL')), whyNot: c => !has(c) ? NO_SCENE : NO_ROOM,
    gen: (c, r) => { if (!room(c)) return null; const ks = SOLID.filter(k => k !== 'MODEL' && (k !== 'CHART' || room(c, SO.CHART_MAX + 1))); return r() < 0.5 ? { kind: ks[rnd(r, ks.length)] } : { item: LIB.items()[rnd(r, LIB.items().length)].id }; },
    run: (c, a) => { const sh = solidOf(a); if (!sh) return []; const u = MA.ui(); return edit(c.s, sc => { sc.shapes.push(sh); u.sel = sc.shapes.length - 1; }); } },
  { id: 'solid.import', args: {}, copyKeys: 'lst', icon: 'import', writes: [], gen: () => ({}),
    run: () => { MA.importFile(); } },
  { id: 'motion.pick', needs: needShape, args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a choice', when: picked, whyNot: NO_SHAPE, on: (c, a) => MA.sel((c || C.ctx()).s) === (a.value | 0),
    get: c => MA.sel(c.s), opts: c => { const sc = MA.scene((c || C.ctx()).s); return sc ? sc.shapes.map((sh, i) => (i + 1) + ' ' + MA.nameOf(sh)) : []; },
    gen: (c, r) => { const sc = MA.scene(c.s); return sc && sc.shapes.length ? { value: rnd(r, sc.shapes.length) } : null; }, run: (c, a) => { const sc = MA.scene(c.s); if (sc) MA.ui().sel = clamp(a.value | 0, 0, Math.max(0, sc.shapes.length - 1)); } },
  { id: 'motion.del', needs: needShape, args: {}, copyKeys: 'lst', icon: 'trash', when: picked, whyNot: NO_SHAPE, gen: c => picked(c) ? {} : null,
    run: c => { const k = MA.sel(c.s); return edit(c.s, sc => { sc.shapes.splice(k, 1); MA.ui().sel = Math.max(0, Math.min(k, sc.shapes.length - 1)); }); } },
  { id: 'motion.raise', needs: needShape, args: { d: 'int' }, label: (c, a) => (a.d | 0) < 0 ? S88L10n.t('command-motion-raise-label') : S88L10n.t('command-motion-raise-label-2'), icon: (c, a) => (a.d | 0) < 0 ? 'filmBehind' : 'filmFront', tip: (c, a) => (a.d | 0) < 0 ? S88L10n.t('command-motion-raise-tip') : S88L10n.t('command-motion-raise-tip-2'),
    when: (c, a) => { const sc = MA.scene(c.s), k = MA.sel(c.s) + ((a.d | 0) < 0 ? -1 : 1); return !!sc && picked(c) && k >= 0 && k < sc.shapes.length; }, copyKeys: 'w',
    gen: (c, r) => { const sc = MA.scene(c.s); if (!sc || sc.shapes.length < 2) return null; return { d: MA.sel(c.s) > 0 ? -1 : 1 }; },
    run: (c, a) => { const k = MA.sel(c.s), to = k + ((a.d | 0) < 0 ? -1 : 1); return edit(c.s, sc => { const [sh] = sc.shapes.splice(k, 1); sc.shapes.splice(to, 0, sh); MA.ui().sel = to; }); } },
  { id: 'motion.set', needs: needShape, args: { key: 'str', value: 'int' }, label: (c, a) => { const p = prop(a.key); return p ? p.label : S88L10n.t('command-motion-set-label'); }, noIcon: 'a number or a choice', tip: (c, a) => { const p = prop(a.key); return p ? p.tip : S88L10n.t('command-motion-set-tip'); },
    when: (c, a) => MA.propsOf(MA.shape(c.s)).some(p => p.key === a.key), whyNot: c => picked(c) ? S88L10n.t('command-motion-set-why-1') : NO_SHAPE,
    get: (c, a) => { const sh = /** @type {any} */ (MA.shape(c.s)), p = prop(a.key); return !sh || !p ? 0 : p.str ? Math.max(0, /** @type {string[]} */ (p.list).indexOf(sh[p.key])) : sh[p.key] | 0; },
    opts: (c, a) => { const p = prop(a.key); return p && p.list ? p.list.slice() : []; },
    gen: (c, r) => { const l = MA.propsOf(MA.shape(c.s)); if (!l.length) return null; const p = l[rnd(r, l.length)]; return { key: p.key, value: p.min + rnd(r, Math.min(p.max, p.key === 'w' || p.key === 'h' ? 160 : p.max) - p.min + 1) }; },
    run: (c, a) => { const p = prop(a.key); if (!p) return []; const v = clamp(a.value | 0, p.min, p.max); return editShape(c.s, sh => { /** @type {any} */ (sh)[p.key] = p.str ? /** @type {string[]} */ (p.list)[v] : v; }); } },
  { id: 'motion.text', needs: c => { const sh = MA.shape(c.s); return !has(c) ? ['motion.new', {}] : sh && (sh.kind === 'TEXT' || sh.kind === 'LETTER') ? null : ['motion.add', { kind: 'TEXT' }]; }, args: { value: 'str' }, copyKeys: 'ltw', noIcon: 'text',
    when: c => { const sh = MA.shape(c.s); return !!sh && (sh.kind === 'TEXT' || sh.kind === 'LETTER'); },
    get: c => { const sh = MA.shape(c.s); return sh ? sh.text || '' : ''; }, gen: (c, r) => { const sh = MA.shape(c.s); return sh && (sh.kind === 'TEXT' || sh.kind === 'LETTER') ? { value: ['STELLATE 88', 'TONIGHT', 'A', 'NEWS AT 10'][rnd(r, 4)] } : null; },
    run: (c, a) => editShape(c.s, sh => { const words=String(a.value ?? ''); sh.text=(sh.kind==='TEXT' ? words : words.toUpperCase()).slice(0,24); }) },
  { id: 'motion.at', needs: needScene, args: { value: 'num' }, copyKeys: 'lt', noIcon: 'a number', when: has, whyNot: NO_SCENE,
    get: c => MA.at(c.s), range: { min: 0, max: 256 },
    gen: (c, r) => { const sc = MA.scene(c.s); return sc ? { value: rnd(r, MO.len(sc) + 1) } : null; }, run: (c, a) => { const sc = MA.scene(c.s); if (sc) MA.ui().at = clamp(Math.round(+a.value || 0), 0, MO.len(sc)); } },
  { id: 'motion.keyGo', needs: needShape, args: { d: 'int' }, label: (c, a) => (a.d | 0) < 0 ? S88L10n.t('command-motion-key-go-label') : S88L10n.t('command-motion-key-go-label-2'), icon: (c, a) => (a.d | 0) < 0 ? 'left' : 'right', tip: (c, a) => S88L10n.t('command-motion-key-go-tip', { value: ((a.d | 0) < 0) ? 'yes' : 'no' }),
    when: picked, whyNot: NO_SHAPE, gen: (c, r) => picked(c) ? { d: r() < 0.5 ? -1 : 1 } : null,
    run: (c, a) => { const sh = MA.shape(c.s), t = MA.at(c.s); if (!sh) return; const l = sh.keys.map(k => k.t), to = (a.d | 0) < 0 ? l.filter(q => q < t).pop() : l.find(q => q > t); if (to != null) MA.ui().at = to; } },
  { id: 'motion.key', needs: needShape, args: { x: 'num?', y: 'num?', z: 'num?', s: 'num?', r: 'num?', rx: 'num?', ry: 'num?', p: 'num?', g: 'num?' }, copyKeys: 'lst', icon: 'filmSetKey',
    when: c => { const sh = MA.shape(c.s); return !!sh && (MA.keyAt(c.s) >= 0 || sh.keys.length < MO.MAX_KEYS); }, whyNot: c => picked(c) ? S88L10n.t('command-motion-key-why-1', { MAX_KEYS: String(MO.MAX_KEYS) }) : NO_SHAPE,
    gen: (c, r) => picked(c) ? { x: 20 + rnd(r, 280), y: 20 + rnd(r, 160) } : null, run: (c, a) => editShape(c.s, sh => putKey(c.s, sh, /** @type {any} */ (a))) },
  { id: 'motion.pose', needs: needShape, args: { key: 'str', value: 'num' }, label: (c, a) => { const p = poseSpec(a.key); return p ? p.label : S88L10n.t('command-motion-pose-label'); }, noIcon: 'a number', tip: (c, a) => { const p = poseSpec(a.key); return p ? p.tip : S88L10n.t('command-motion-pose-tip'); },
    when: (c, a) => MA.poseOf(MA.shape(c.s)).some(p => p.key === a.key), whyNot: c => picked(c) ? S88L10n.t('command-motion-pose-why-1') : NO_SHAPE,
    get: (c, a) => { const p = MA.poseNow(c.s); return p ? p[String(a.key)] | 0 : 0; },
    gen: (c, r) => { const l = MA.poseOf(MA.shape(c.s)); if (!l.length) return null; const p = l[rnd(r, l.length)], lo = Math.max(p.min, p.key === 's' ? 20 : -360), hi = Math.min(p.max, 360); return { key: p.key, value: lo + rnd(r, hi - lo + 1) }; },
    run: (c, a) => { const p = poseSpec(a.key); return p ? editShape(c.s, sh => putKey(c.s, sh, { [p.key]: clamp(Math.round(+a.value || 0), p.min, p.max) })) : []; } },
  { id: 'motion.keyDel', needs: c => { const n = needShape(c); if (n) return n; const sh = MA.shape(c.s); return !sh || (sh.keys.length > 1 && MA.keyAt(c.s) >= 0) ? null : MA.keyAt(c.s) >= 0 ? ['motion.at', { value: MA.at(c.s) + 4 }] : ['motion.key', {}]; }, // (a second key, at the cursor: the cursor on, then a key)
    args: {}, copyKeys: 'lst', icon: 'filmDropKey', when: c => { const sh = MA.shape(c.s); return !!sh && sh.keys.length > 1 && MA.keyAt(c.s) >= 0; },
    whyNot: c => { const sh = MA.shape(c.s); return !sh ? NO_SHAPE : sh.keys.length < 2 ? S88L10n.t('command-motion-key-del-why-1') : S88L10n.t('command-motion-key-del-why-2'); }, gen: c => { const sh = MA.shape(c.s); return sh && sh.keys.length > 1 && MA.keyAt(c.s) >= 0 ? {} : null; },
    run: c => { const k = MA.keyAt(c.s); return editShape(c.s, sh => { sh.keys.splice(k, 1); }); } },
  { id: 'motion.ease', needs: needShape, args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a choice', when: picked, whyNot: NO_SHAPE,
    get: c => { const sh = MA.shape(c.s); return sh ? Math.max(0, MO.EASES.indexOf(sh.keys[MA.keyBefore(c.s)].ease || 'LINEAR')) : 0; }, opts: () => MO.EASES.slice(), gen: (c, r) => picked(c) ? { value: rnd(r, MO.EASES.length) } : null,
    run: (c, a) => { const k = MA.keyBefore(c.s); return editShape(c.s, sh => { sh.keys[k].ease = MO.EASES[clamp(a.value | 0, 0, MO.EASES.length - 1)]; }); } },
  { id: 'motion.wait', needs: needShape, args: {}, copyKeys: 'lst', noIcon: 'its name', when: picked, whyNot: NO_SHAPE,
    on: c => { const s = (c || C.ctx()).s, sh = MA.shape(s); return !!sh && !!sh.keys[MA.keyBefore(s)].wait; }, gen: c => picked(c) ? {} : null,
    run: c => { const k = MA.keyBefore(c.s); return editShape(c.s, sh => { sh.keys[k].wait = sh.keys[k].wait ? 0 : 1; }); } },
  { id: 'motion.path', needs: needShape, args: { pts: 'list' }, copyKeys: 'lt', icon: 'pencil', when: picked, whyNot: NO_SHAPE,
    gen: (c, r) => picked(c) ? { pts: [0, 1, 2, 3].map(() => [20 + rnd(r, 280), 20 + rnd(r, 160)]) } : null,
    run: (c, a) => editShape(c.s, sh => { const l = MA.thin(a.pts, MO.MAX_PATH); sh.path = l.length > 1 ? l : []; if (sh.path.length && sh.keys.length === 1 && !sh.keys[0].p) { const sc = /** @type {MotionScene} */ (MA.scene(c.s)); sh.keys.push(Object.assign({}, sh.keys[0], { t: MO.len(sc), p: 1000 })); } }) }, // (a first path: a move along it, start to end)
  { id: 'motion.points', needs: c => { const sh = MA.shape(c.s); return !has(c) ? ['motion.new', {}] : sh && (sh.kind === 'POLY' || sh.kind === 'LATHE') ? null : ['motion.add', { kind: 'POLY' }]; }, args: { pts: 'list' }, copyKeys: 'ltw', icon: 'pencil',
    when: c => { const sh = MA.shape(c.s); return !!sh && (sh.kind === 'POLY' || sh.kind === 'LATHE'); },
    gen: (c, r) => { const sh = MA.shape(c.s); return sh && (sh.kind === 'POLY' || sh.kind === 'LATHE') ? { pts: [[0, -40], [10 + rnd(r, 40), -20], [5 + rnd(r, 30), 10], [10 + rnd(r, 40), 30], [0, 40]] } : null; },
    run: (c, a) => editShape(c.s, sh => { const l = MA.thin(a.pts, sh.kind === 'LATHE' ? 16 : MO.MAX_PTS); sh.pts = l.length >= (sh.kind === 'LATHE' ? 2 : 3) ? l : []; }) },
  // a channel moved whole (CHANNEL): from its card or its page, MOVE opens MOTION on it
  { id: 'motion.layer', args: { ch: 'int' }, copyKeys: 'l', icon: 'right', tip: (c, a) => S88L10n.t('command-motion-layer-tip', { value: String(((a.ch | 0) + 1)) }), gen: (c, r) => ({ ch: rnd(r, 4) }),
    run: (c, a) => { const u = vid.ui(); u.sel = clamp(a.ch | 0, 0, 3); u.view = vid.VIEWS.indexOf('MOTION'); } },
  { id: 'motion.home', args: { ch: 'int' }, copyKeys: 'lw', icon: 'undo', tip: (c, a) => S88L10n.t('command-motion-home-tip', { value: String(((a.ch | 0) + 1)) }),
    when: (c, a) => MA.moved(c.s, a.ch | 0), gen: (c, r) => ({ ch: rnd(r, 4) }),
    run: (c, a) => { const i = clamp(a.ch | 0, 0, 3); let ops = /** @type {Op[]} */ ([]); for (const [k, v] of /** @type {[string, number][]} */ ([['x', 0], ['y', 0], ['zoom', 256], ['rotX', 0], ['rotY', 0], ['rotZ', 0], ['eye', 256]])) if (vid.get(c.s, i, k) !== v) ops = vid.then(c.s, ops, t => vid.ops(t, i, k, v)); return ops; } },
  // ---- SOLID's own: the camera, the lights, a spin
  { id: 'solid.cam', needs: needScene, args: { key: 'str', value: 'int' }, label: (c, a) => (CAM[String(a.key)] || ['CAMERA'])[0], noIcon: 'a number', tip: (c, a) => S88L10n.t('command-solid-cam-tip', { value: String((CAM[String(a.key)] || [0, S88L10n.t('ui-motion-the-camera-that-sees-the-solids-tip')])[1]), value2: (MA.camKeyed((c || C.ctx()).s)) ? 'yes' : 'no' }), when: (c, a) => has(c) && !!CAM[String(a.key)], whyNot: NO_SCENE,
    get: (c, a) => { const sc = MA.scene(c.s); if (MA.camKeyed(c.s)) return /** @type {Record<string, number>} */ (MA.camAt(c.s))[String(a.key)] | 0; return sc && sc.cam ? /** @type {any} */ (sc.cam)[String(a.key)] | 0 : 0; },
    gen: (c, r) => { if (!has(c)) return null; const k = Object.keys(CAM)[rnd(r, 3)], q = CAM[k]; return { key: k, value: q[2] + rnd(r, q[3] - q[2] + 1) }; },
    run: (c, a) => { const q = CAM[String(a.key)]; return q ? edit(c.s, sc => { if (sc.camKeys && sc.camKeys.length) return putCam(c.s, sc, MA.at(c.s), { [String(a.key)]: a.value | 0 }); sc.cam = Object.assign({ yaw: 0, pitch: 0, eye: 400 }, sc.cam, { [String(a.key)]: clamp(a.value | 0, q[2], q[3]) }); }) : []; } },
  { id: 'solid.light', needs: needScene, args: { n: 'int', key: 'str', value: 'int' }, label: (c, a) => (LIGHT[String(a.key)] || ['LIGHT'])[0], noIcon: 'a number', tip: (c, a) => S88L10n.t('command-solid-light-tip', { value: String((LIGHT[String(a.key)] || [0, S88L10n.t('ui-motion-a-light-on-the-solids-tip')])[1]), value2: String(((a.n | 0) + 1)) }),
    when: (c, a) => has(c) && !!LIGHT[String(a.key)] && (a.n | 0) >= 0 && (a.n | 0) < 2, whyNot: NO_SCENE,
    get: (c, a) => { const sc = MA.scene(c.s), l = sc && sc.lights && sc.lights[a.n | 0]; if (MA.camKeyed(c.s)) return /** @type {Record<string, number>} */ (MA.camAt(c.s))[String(a.key) + (a.n | 0)] | 0; return l ? /** @type {any} */ (l)[String(a.key)] | 0 : 0; },
    gen: (c, r) => { if (!has(c)) return null; const k = Object.keys(LIGHT)[rnd(r, 3)], q = LIGHT[k]; return { n: rnd(r, 2), key: k, value: q[2] + rnd(r, q[3] - q[2] + 1) }; },
    run: (c, a) => { const q = LIGHT[String(a.key)]; return q ? edit(c.s, sc => { if (sc.camKeys && sc.camKeys.length) return putCam(c.s, sc, MA.at(c.s), { [String(a.key) + (a.n | 0)]: a.value | 0 }); const d = MO.defScene().lights; sc.lights = [0, 1].map(i => Object.assign({}, d[i], (sc.lights || [])[i])); /** @type {any} */ (sc.lights[a.n | 0])[String(a.key)] = clamp(a.value | 0, q[2], q[3]); }) : []; } },
  { id: 'solid.amb', needs: needScene, args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a number', when: has, whyNot: NO_SCENE, range: { min: 0, max: 100 },
    get: c => { const sc = MA.scene(c.s); if (MA.camKeyed(c.s)) return /** @type {Record<string, number>} */ (MA.camAt(c.s)).amb | 0; return sc ? (sc.amb == null ? 20 : sc.amb | 0) : 0; },
    gen: (c, r) => has(c) ? { value: rnd(r, 101) } : null, run: (c, a) => edit(c.s, sc => { if (sc.camKeys && sc.camKeys.length) return putCam(c.s, sc, MA.at(c.s), { amb: a.value | 0 }); sc.amb = clamp(a.value | 0, 0, 100); }) },
  // the camera keyed (43.34): the camera, the room and the lights move between keys on the timeline as a shape does
  { id: 'solid.camKey', needs: needScene, args: {}, copyKeys: 'lst', icon: 'plus',
    when: c => has(c) && MA.camKeyAt(c.s) < 0 && (/** @type {MotionScene} */ (MA.scene(c.s)).camKeys || []).length < MO.MAX_KEYS, whyNot: c => !has(c) ? NO_SCENE : MA.camKeyAt(c.s) >= 0 ? S88L10n.t('command-solid-cam-key-why-1') : S88L10n.t('command-solid-cam-key-why-2', { MAX_KEYS: String(MO.MAX_KEYS) }),
    gen: c => has(c) && MA.camKeyAt(c.s) < 0 ? {} : null, run: c => edit(c.s, sc => putCam(c.s, sc, MA.at(c.s), {})) },
  { id: 'solid.camKeyDel', needs: c => needScene(c) || (MA.camKeyAt(c.s) >= 0 ? null : ['solid.camKey', {}]), args: {}, copyKeys: 'lst', icon: 'del',
    when: c => MA.camKeyAt(c.s) >= 0, whyNot: c => !has(c) ? NO_SCENE : S88L10n.t('command-solid-cam-key-del-why-1'), gen: c => MA.camKeyAt(c.s) >= 0 ? {} : null,
    run: c => { const k = MA.camKeyAt(c.s), now = /** @type {Record<string, number>} */ (MA.camAt(c.s)); return edit(c.s, sc => { const l = sc.camKeys || []; l.splice(k, 1); if (!l.length) { delete sc.camKeys; camOwn(sc, now); } }); } },
  { id: 'solid.camEase', needs: c => needScene(c) || (MA.camKeyed(c.s) ? null : ['solid.camKey', {}]), args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a choice', when: c => MA.camKeyed(c.s), whyNot: c => !has(c) ? NO_SCENE : S88L10n.t('command-solid-cam-ease-why-1'),
    get: c => { const sc = MA.scene(c.s); return sc && sc.camKeys && sc.camKeys.length ? Math.max(0, MO.EASES.indexOf(sc.camKeys[MA.camKeyBefore(c.s)].ease || 'LINEAR')) : 0; }, opts: () => MO.EASES.slice(),
    gen: (c, r) => MA.camKeyed(c.s) ? { value: rnd(r, MO.EASES.length) } : null,
    run: (c, a) => { const k = MA.camKeyBefore(c.s); return edit(c.s, sc => { if (!sc.camKeys || !sc.camKeys[k]) return false; sc.camKeys[k].ease = MO.EASES[clamp(a.value | 0, 0, MO.EASES.length - 1)]; }); } },
  { id: 'solid.spin', needs: needSolid, args: { turns: 'int?', tip: 'int?' }, copyKeys: 'ltw', icon: 'loop', when: c => { const sh = MA.shape(c.s); return !!sh && MO.isSolid(sh.kind); },
    gen: (c, r) => { const sh = MA.shape(c.s); return sh && MO.isSolid(sh.kind) ? { turns: 1 + rnd(r, 2) } : null; },
    run: (c, a) => editShape(c.s, (sh, sc) => { const k0 = sh.keys[0], tip = a.tip == null ? (k0.rx || 20) : clamp(a.tip | 0, -360, 360), n = clamp(a.turns == null ? 1 : a.turns | 0, -4, 4) || 1;
      sh.keys = [Object.assign({}, k0, { t: 0, rx: tip, ry: 0, ease: 'LINEAR', wait: 0 }), Object.assign({}, k0, { t: MO.len(sc), rx: tip, ry: 360 * n, ease: 'LINEAR', wait: 0 })]; }) },
  // ---- CHART: business graphics in 3D (solid-core.js): its numbers typed, built up piece by piece
  { id: 'solid.data', needs: needChart, args: { value: 'obj|str' }, copyKeys: 'lt', noIcon: 'text',
    when: (c, a) => { const sh = MA.shape(c.s); return !!sh && sh.kind === 'CHART' && (a.value == null || room(c, piecesOf(sh, a.value) - piecesOf(sh, undefined))); },
    whyNot: c => isChart(c) ? NO_ROOM : S88L10n.t('command-solid-data-why-1'), get: c => { const sh = MA.shape(c.s); return sh ? String(sh.data == null ? SO.CHART_DATA : sh.data) : ''; },
    gen: (c, r) => isChart(c) ? { value: ['SALES 12, RENT 7, ADS 4', '12 7 4 9', 'JAN 3 FEB 5 MAR 8 APR 6', '5 3'][rnd(r, 4)] } : null,
    run: (c, a) => editShape(c.s, sh => { sh.data = chartText(a.value); }) },
  { id: 'solid.grow', needs: needChart, args: { beats: 'int?' }, copyKeys: 'ltw', icon: 'up',
    when: isChart, gen: (c, r) => isChart(c) ? { beats: 1 + rnd(r, 8) } : null,
    run: (c, a) => editShape(c.s, (sh, sc) => growKeys(sh, sc, a.beats)) },
]);
/** @type {Record<string, string>} */
const ADD_TIPS = { LINE: S88L10n.t('ui-motion-a-line-tip'), BOX: S88L10n.t('ui-motion-a-box-tip'), OVAL: S88L10n.t('ui-motion-an-oval-tip'), POLY: S88L10n.t('ui-motion-a-polygon-so-many-sides-or-tip'), TEXT: S88L10n.t('ui-motion-a-line-of-text-in-the-tip'), SPRITE: S88L10n.t('ui-motion-a-paint-picture-as-a-sprite-tip'),
  CUBE: S88L10n.t('ui-motion-a-cube-tip'), BALL: S88L10n.t('ui-motion-a-ball-tip'), TUBE: S88L10n.t('ui-motion-a-tube-tip'), CONE: S88L10n.t('ui-motion-a-cone-tip'), RING: S88L10n.t('ui-motion-a-ring-tip'), LATHE: S88L10n.t('ui-motion-a-lathe-a-profile-you-draw-tip'), LETTER: S88L10n.t('ui-motion-letters-extruded-tip'), TEAPOT: S88L10n.t('ui-motion-the-teapot-the-graphics-labs-old-tip'), MODEL: S88L10n.t('ui-motion-the-library-s-solid-tip'),
  CHART: S88L10n.t('ui-motion-a-chart-numbers-you-type-drawn-tip') };
/** @type {Record<string, [string, string, number, number]>} */
const CAM = { yaw: [S88L10n.t('ui-motion-orbit-label'), S88L10n.t('ui-motion-camera-orbit-around-the-center-in-tip'), -360, 360], pitch: [S88L10n.t('ui-motion-cam-tilt-label'), S88L10n.t('ui-motion-camera-tilt-looking-down-in-degrees-tip'), -90, 90], eye: [S88L10n.t('ui-motion-distance-label'), S88L10n.t('ui-motion-camera-distance-closer-gives-stronger-perspective-tip'), 64, 4000] };
/** @type {Record<string, [string, string, number, number]>} */
const LIGHT = { az: [S88L10n.t('ui-motion-angle-label'), S88L10n.t('ui-motion-light-direction-around-the-scene-in-tip'), -360, 360], el: [S88L10n.t('ui-motion-height-label'), S88L10n.t('ui-motion-light-height-in-degrees-tip'), -90, 90], level: [S88L10n.t('ui-motion-level-label'), S88L10n.t('ui-motion-light-brightness-0-is-off-tip'), 0, 100] };
MA.CAM = CAM; MA.LIGHT = LIGHT;
MA.nameOf = sh => sh.kind === 'CHART' ? (SO.CHARTS.includes(sh.chart) ? sh.chart : 'PIE') + ' CHART' : sh.kind === 'TEXT' || sh.kind === 'LETTER' ? sh.kind + ' ' + String(sh.text || '').slice(0, 8) : sh.kind === 'MODEL' ? (sh.item === 'IMPORT' ? String(sh.text || 'MODEL') : (LIB.get(sh.item) || { name: 'MODEL' }).name) : sh.kind;
// ======================================================================= the LIBRARY (solid-lib.js)
// a model of one's own (an OBJ or an STL file: picked, or dropped on the machine, ui/os/shell/drop.js): read, thinned
// to fit the chip (LIB.IMPORT), packed into the song, added to the scene shown (a new one, if there is none), SOLID shown
MA.importMesh = (name, bytes) => {
  const m = LIB.parse(name, bytes); if (!m || !m.f.length) { Host.say(S88L10n.t('ui-motion-couldn-t-read-name-not-an-notice', { name: String(name) })); return false; }
  const d = LIB.decimate(m), label = String(name || 'MODEL').replace(/\.[a-z0-9]+$/i, '').toUpperCase().replace(/[^A-Z0-9 ]+/g, ' ').trim().slice(0, 24) || S88L10n.t('ui-motion-model-label');
  if (!MA.scene(M.song)) C.exec('motion.new', {});
  if (C.exec('solid.add', { item: 'IMPORT', mesh: LIB.pack(d), text: label }) === false) { Host.say(S88L10n.t('ui-motion-no-room-for-label-in-this-notice', { label: String(label) })); return false; }
  const u = vid.ui(); u.view = vid.VIEWS.indexOf('SOLID');
  Host.say(S88L10n.t('ui-motion-label-length-corners-length2-triangles-value-notice', { label: String(label), length: String(d.v.length), length2: String(d.f.length), value: String(d.f.length < m.f.length ? ' (of ' + m.f.length + ')' : '') }));
  return true;
};
MA.importFile = async () => {
  const L = window.S88L; if (!L || !L.api) { Host.say(S88L10n.t('ui-motion-models-come-in-from-a-file-notice')); return null; }
  const f = await L.api('importFile', ['obj', 'stl']); if (!f || !f.base64) return null;
  const raw = atob(f.base64), b = new Uint8Array(raw.length); for (let i = 0; i < raw.length; ++i) b[i] = raw.charCodeAt(i);
  return MA.importMesh(f.name, b);
};
// a time in sixteenths as bar.beat.sixteenth
MA.timeText = t => { t = Math.max(0, Math.round(t)); return (Math.floor(t / 16) + 1) + '.' + (Math.floor(t % 16 / 4) + 1) + '.' + (t % 4 + 1); };
})();
