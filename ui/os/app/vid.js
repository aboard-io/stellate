// STELLATE 88 core: VID, the VSE-88's page: channels, master, cues, clips, wipes (docs/STELLATE88.md 43) (spec 48): the logic and commands, no drawing.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const C = window.S88C;
const U = window.S88State.U;
const A = window.S88App;
const vid = A.vid;
/** the VID channel shown (what MODULATE from a VID control routes to) */
A.vidSel = () => vid.ui().sel | 0;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n), CH = [0, 1, 2, 3], NV = vid.VIEWS.length;
// ======================================================================= the commands
const chGen = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => ({ ch: rnd(r, 4) });
const nth = (/** @type {CommandArgs} */ a) => ' (layer ' + ((a.ch | 0) + 1) + ')';
// a channel's number: its range, its value now, its ops
/** @type {(id: string, key: string, label: string, min: number, max: number, tip: string, fmt?: (v: number) => string) => VidNumSpec} */
const num = (id, key, label, min, max, tip, fmt) => ({ id, args: { ch: 'int', value: 'num' }, label, noIcon: 'a number', tip: (c, a) => tip + nth(a), fmt,
  get: (c, a) => vid.get(c.s, a.ch | 0, key), gen: (c, r) => ({ ch: rnd(r, 4), value: min + rnd(r, max - min + 1) }),
  run: (c, a) => vid.ops(c.s, a.ch | 0, key, Host.clamp(Math.round(+a.value || 0), min, max)), range: { min, max } });
/** @type {(id: string, key: string, label: string, icon: string, tip: string | [string,string]) => CommandSpec} */
const flip = (id, key, label, icon, tip) => ({ id, args: { ch: 'int' }, label, icon, tip: (c, a) => (typeof tip==='string' ? tip : tip[vid.get(c.s,a.ch|0,key) ? 1 : 0]) + nth(a), on: (c, a) => !!vid.get((c || C.ctx()).s, a.ch | 0, key), gen: chGen,
  run: (c, a) => vid.ops(c.s, a.ch | 0, key, vid.get(c.s, a.ch | 0, key) ? 0 : 1) });
/** @type {(id: string, key: string, label: string, list: string[], tip: string) => CommandSpec} */
const choice = (id, key, label, list, tip) => ({ id, args: { ch: 'int', value: 'int' }, label, noIcon: 'a choice', tip: (c, a) => tip + nth(a), get: (c, a) => Math.max(0, list.indexOf(vid.get(c.s, a.ch | 0, key))),
  gen: (c, r) => ({ ch: rnd(r, 4), value: rnd(r, list.length) }), run: (c, a) => vid.ops(c.s, a.ch | 0, key, list[Host.clamp(a.value | 0, 0, list.length - 1)]) });
// the master's numbers
/** @type {(id: string, key: string, label: string, min: number, max: number, tip: string, fmt?: (v: number) => string) => VidNumSpec} */
const mnum = (id, key, label, min, max, tip, fmt) => ({ id, args: { value: 'num' }, label, noIcon: 'a number', tip, fmt, get: c => vid.master(c.s)[key],
  gen: (c, r) => ({ value: min + rnd(r, max - min + 1) }), run: (c, a) => vid.masterOps(c.s, key, Host.clamp(Math.round(+a.value || 0), min, max)), range: { min, max } });
// a cue's values (a.k: which cue)
// (the walk's way in to a command on a cue: a cue first)
const CUE_SAYS = ['VERSE ONE', 'CHORUS', 'THE BRIDGE/HOLD ON', 'Tonight', ''];
// Both rulers show the same span the chip will play. Captions never end a picture.
vid.placement=(s,ch,bar)=>{
  const cues=vid.cues(s), layer=vid.chan(s,ch);
  let edge, until, hasPicture=false;
  for (const q of cues) {
    if (q.ch!==ch || q.do==='WORDS') continue;
    hasPicture=true;
    if (q.bar===bar) edge=q;
    if (q.bar>bar) { until=q.bar; break; }
  }
  const opening=!hasPicture && bar>0 && !layer.mute && layer.fader>0;
  const room=cues.length+(edge?0:1)+(opening?1:0)<=vid.MAX_CUES;
  const blocked=!room || !!(edge && edge.do!=='CUT OUT' && !/IN$/.test(edge.do));
  const label=!room?S88L10n.t('ui-vid-cue-list-full-label'):!edge?S88L10n.t('ui-vid-place-scene-label'):/IN$/.test(edge.do)?S88L10n.t('ui-vid-replace-clip-label'):edge.do==='CUT OUT'?S88L10n.t('ui-vid-replace-exit-label'):S88L10n.t('ui-vid-exit-at-this-bar-label');
  return {edge,until,opening,room,blocked,label};
};
/** @param {Song} s @param {CommandArgs} a */
function canPlace(s,a) {
  if (!Number.isInteger(a.ch) || !Number.isInteger(a.bar) || a.ch<0 || a.ch>3 || a.bar<0 || a.bar>999 || a.slot< -1) return false;
  return !vid.placement(s,a.ch,a.bar).blocked &&
    (a.backdrop!=null ? a.slot==null && a.generator==null && !!vid.backdrop(s,a.backdrop) :
     a.generator!=null ? a.slot==null && !!vid.of(s).generators?.[a.generator] :
      a.slot!=null && (a.slot===-1 || !!vid.clips(s)[a.slot] || A.motion.slotScene(s,a.slot)>=0));
}
// Build exactly the same cuts, variation and layer visibility for a
// private preview and a real placement. Only Place moves the ruler.
/** @param {Song} s @param {CommandArgs} a */
function planPlacement(s,a) {
  const {edge,opening}=vid.placement(s,a.ch,a.bar), cues=vid.cues(s).slice();
  const cut={ch:a.ch,do:'CUT IN',wipe:0,beats:4,soft:0,border:0,bcol:0,rev:0};
  if (opening) cues.push({...cut,bar:0});
  const q=/** @type {VidCue} */ ({...(edge && edge.do!=='CUT OUT'?edge:cut),bar:a.bar,slot:a.slot??-1});
  const scene=a.backdrop!=null && vid.backdrop(s,a.backdrop);
  const saved=vid.of(s).generators || [];
  if (scene || a.generator!=null) {
    q.generator=scene?saved.length:a.generator;
    if (edge?.generator!==q.generator) delete q.mangle;
  } else {
    if ((edge?.generator??-1)>=0) delete q.mangle;
    delete q.generator;
  }
  if (edge && vid.cueSlot(s,edge)!==vid.cueSlot(s,q) && vid.variation(s,vid.cueSlot(s,q))) delete q.mangle;
  if (edge) cues[cues.indexOf(edge)]=q; else cues.push(q);
  cues.sort((x,y)=>x.bar-y.bar || x.ch-y.ch);
  const place=vid.setOps(s,['cues'],cues);
  const ops=scene?vid.then(s,place,t=>vid.setOps(t,['generators'],[...saved,scene])):place;
  return {cue:cues.indexOf(q),ops:edge ? ops : vid.then(s,ops,t=>vid.showOps(t,a.ch,s))};
}
vid.previewPlacement=(s,scene)=>{
  const {target,...picture}=scene;
  if (!target) return null;
  const args={...picture,...target};
  if (!canPlace(s,args)) return null;
  return window.S88Ops.applyAll(s,planPlacement(s,args).ops);
};
// A default picture can be on air before the first exit. Only make an
// entrance there when the layer doesn't already have a bar-zero edge.
/** @param {Song} s @param {number} ch */
function needsOpening(s,ch) {
  const first=vid.cues(s).find(q=>q.ch===ch && q.do!=='WORDS');
  return !first || (first.bar>0 && /OUT$/.test(first.do));
}
const normalClip={stride:0,alternate:0,flip:0,rate:100,offset:0,repeat:0,reverse:0,hold:0,mirror:0,crop:100,cycle:0,bypass:0};
/** @type {Record<keyof VidMangle,number[]>} */
const clipRanges={stride:[-256,256],alternate:[0,1],flip:[0,1],rate:[25,400],offset:[0,255],repeat:[0,256],reverse:[0,1],hold:[0,1],mirror:[0,1],crop:[100,400],cycle:[0,64],bypass:[0,1]};
const clipKeys=/** @type {(keyof VidMangle)[]} */ (Object.keys(clipRanges));
vid.clipValues=(s,k=U.vid?.cue??-1)=>{
  const q=vid.cues(s)[k];
  return {...normalClip,...(q && vid.clipSettings(s,q))};
};
// Read once at the start of an audition. Before/After retains the draft.
vid.clipArgs=(s,k,value)=>{
  const tool=A.clipTools[value-1], args={...tool.args};
  if (tool.controls?.some(c=>c.initial==null)) {
    const values=vid.clipValues(s,k);
    for (const c of tool.controls) if (c.initial==null) args[c.key]=values[c.key];
  }
  return args;
};
vid.mangleText=q=>{
  const m=q.mangle;
  if (!m) return '';
  const changing=m.stride || m.alternate || m.flip;
  const repeat=m.repeat || (changing?4:0);
  return [m.bypass?'BYPASSED':'',m.rate!==100?m.rate+'%':'',m.offset?'+'+m.offset+' STEPS':'',
    repeat?'REPEAT '+(repeat/4)+' BEAT'+(repeat===4?'':'S'):'',
    m.stride?'STEP '+(m.stride>0?'+':'')+m.stride:'',m.alternate?'BOUNCE':'',m.flip?'FLIP EACH PASS':'',m.reverse?'REVERSE':'',
    m.hold?'HOLD':'',m.mirror?'MIRROR':'',m.crop!==100?'CROP '+m.crop+'%':'',
    m.cycle?'CYCLE '+m.cycle:''].filter(Boolean).join('   ');
};
vid.sceneChoice=(s,slot)=>{
  const ma=A.motion, index=ma.slotScene(s,slot);
  if (index>=0) {
    const sc=ma.scene(s,index), solid=sc.shapes.some((/** @type {MotionShape} */ sh)=>ma.core.isSolid(sh.kind));
    return {label:ma.sceneTitle(sc),hint:solid?S88L10n.t('ui-vid-3d-tip'):S88L10n.t('ui-vid-motion-tip'),icon:solid?'filmSolid':'filmMotion'};
  }
  const clip=vid.clips(s)[slot];
  return clip ? {label:clip.name || S88L10n.t('ui-vid-picture-value-label', { value: String((slot+1)) }),hint:S88L10n.t('ui-vid-paint-tip'),icon:'pencil'} : null;
};
// The library does not depend on a scene having any clips in the sequence.
vid.sceneBadge=sc=>sc.gen==='WORDS' ? {icon:'shText',hint:S88L10n.t('ui-vid-title-tip')} : sc.gen==='USER' ? {icon:'studyCode',hint:S88L10n.t('ui-vid-spl-tip')} : {icon:'pVid',hint:sc.gen};
vid.previewScenes=(s,limit=Infinity)=>{
  const items=/** @type {ReturnType<typeof vid.previewScenes>} */([]);
  for (const slot of A.motion.pictureSlots(s)) {
    if (items.length>=limit) return items;
    const choice=vid.sceneChoice(s,slot);
    if (choice) items.push({...choice,cmd:'vid.previewLoop',args:{slot}});
  }
  const saved=vid.of(s).generators || [];
  for (let generator=0;generator<saved.length && items.length<limit;generator++) {
    const sc=saved[generator];
    items.push({cmd:'vid.previewLoop',args:{generator},label:sc.name,...vid.sceneBadge(sc)});
  }
  return items;
};
/** @param {string} kind */
function showEditor(kind) {
  C.exec('vid.view',{value:vid.VIEWS.indexOf(kind)});
}
// Keep the proposed cut while the artist goes back to the canvas.
vid.editPreview=({slot,target})=>{
  if (slot==null || !target) return;
  const {ch,bar}=target, index=A.motion.slotScene(M.song,slot);
  vid.stopPreview();
  const ui=vid.ui();
  ui.sel=ch; ui.cue=-1; ui.scrub=bar*16;
  if (index<0) vid.openPainting(slot);
  else vid.openScene(ch,index,0);
};
/** @param {number} slot */
vid.openPainting=slot=>{
  const value=A.paint.addresses(M.song).indexOf(slot);
  if (value<0) return;
  C.exec('paint.slot',{value});
  showEditor('PAINT');
};
/** @param {number} ch @param {number} index @param {number} at */
vid.openScene=(ch,index,at)=>{
  const scene = A.motion.scene(M.song, index);
  if (!scene) return;
  const solid = scene.shapes.some((/** @type {MotionShape} */ shape) => A.motion.core.isSolid(shape.kind));
  C.exec('vid.sel', { ch }); C.exec('motion.scene', { value: index });
  C.exec('motion.at', { value: at });
  showEditor(solid?'SOLID':'MOTION');
};
// Backdrops are named chip presets. Only Place adds the finished settings
// to the song, so the file stays independent of future preset changes.
vid.backdrops=A.splBackdrops.map(({file,name,gen})=>{
  const {icon,about}=A.splMetadata['backdrops/'+file];
  return {label:name,hint:gen,icon:icon || 'pVid',tip:about,cmd:'vid.previewLoop',args:{backdrop:name}};
});
/** @param {Song} s @param {string} title */
vid.generatorName=(s,title)=>{
  const used=new Set((vid.of(s).generators || []).map(sc=>sc.name));
  let name=title;
  for (let i=2;used.has(name);i++) name=title.slice(0,23-String(i).length)+' '+i;
  return name;
};
/** @param {Song} s @param {CommandArgs} args @returns {VidGenerator} */
function backdropScene(s,{name,gen,knobs,speed,seed=1}) {
  const {text,font,look,prog}=vid.defChannel(0);
  return {name:vid.generatorName(s,name.trim().toUpperCase()),gen,seed,text,font,look,prog,speed,
    k:Array.from({length:8},(_,j)=>knobs[j] ?? 0)};
}
// Preview and Run accept the same literal title card. Its text supplies
// a library name on first save. Renaming a scene never changes its words.
vid.titleCard=(s,args)=>{
  const {text,font,look,speed,knobs,seed=1}=args;
  if (Object.keys(args).some(k=>!['text','font','look','speed','knobs','seed'].includes(k))) return S88L10n.t('ui-vid-check-the-title-settings-notice');
  if (typeof text!=='string' || text.length>49 || /[\r\n]/.test(text)) return S88L10n.t('ui-vid-use-up-to-49-characters-a-notice');
  if (!vid.FONTS.includes(font) || !vid.LOOKS.includes(look)) return S88L10n.t('ui-vid-choose-a-title-font-and-finish-notice');
  const error=window.S88Pix.registerError(args);
  if (error) return error;
  const name=text.replaceAll('/',' ').trim().toUpperCase().slice(0,24) || 'TITLE';
  return {...backdropScene(s,{name,gen:'WORDS',seed,knobs,speed}),text,font,look};
};
vid.backdrop=(s,title)=>{
  const preset=A.splBackdrops.find(p=>p.name===title);
  return preset && backdropScene(s,preset);
};
// Both displays create an independent scene before choosing where to place it.
vid.newSceneMenu=()=>['PAINT','MOTION','SOLID'].map(kind=>({
  label:S88L10n.t('ui-vid-new-value-label', { value: String(kind==='SOLID'?'3D':kind) }),icon:kind==='PAINT'?'pencil':kind==='SOLID'?'filmSolid':'filmMotion',cmd:kind==='PAINT'?'paint.new':'motion.new',
  act:()=>{
    if (kind==='PAINT') C.exec('paint.new',{});
    else {
      C.exec('motion.scene',{value:A.motion.nextScene(M.song)});
      C.exec('motion.new',{independent:1});
    }
    showEditor(kind);
  }
}));
vid.sceneChoices=(s,ch,bar)=>{
  const items=/** @type {ReturnType<typeof vid.sceneChoices>} */([]);
  for (const item of vid.previewScenes(s)) {
    if (bar!=null) items.push({...item,cmd:'vid.place',args:{ch,bar,...item.args}});
    else {
      const saved=vid.of(s).generators?.[item.args.generator??-1];
      const hint=saved ? (saved.variation?S88L10n.t('ui-vid-copy-base-tip'):S88L10n.t('ui-vid-copy-hint-tip', { hint: String(item.hint) })) : item.hint;
      items.push({...item,cmd:'vid.layer',args:{ch,...item.args},hint});
    }
  }
  if (bar!=null) items.push({cmd:'vid.place',args:{ch,bar,slot:-1},label:S88L10n.t('ui-vid-layer-default-label'),icon:'pVid'});
  return items;
};
// The draft and the committed clip use exactly the same SPL settings.
/** @param {Song} s @param {VidCue} q @param {CommandArgs} args */
function changedClip(s,q,args) {
  const base=vid.clipSettings(s,{...q,mangle:undefined});
  const m={...normalClip,...(args.reset?{}:q.mangle??base),bypass:0};
  for (const key of clipKeys) if (args[key]!=null) m[key]=args[key];
  const next={...q};
  const resetOnly=args.reset && !clipKeys.some(key=>args[key]!=null);
  // Bypass alone has no effect on a plain scene. A saved variation
  // can be bypassed even when there are no other local settings.
  const changed=clipKeys.some(key=>(base || key!=='bypass') && m[key]!==(base?.[key]??normalClip[key]));
  if (!resetOnly && changed) next.mangle=m;
  else delete next.mangle;
  return next;
}
// Let a drag survive multiple preview rebuilds. Never retain settings on
// the shared SPL tool, or commit a preview while the player is comparing.
/** @param {Song} s @param {number} k @param {number} value @param {CommandArgs} args @param {boolean} before */
function tryClip(s,k,value,args,before,page=0) {
  const next=changedClip(s,vid.cues(s)[k],args);
  vid.startPreview(undefined,{k,value,args,next,before,page});
}
vid.trialControls=({k,value,args})=>{
  const controls=A.clipTools[value-1].controls || [];
  const defaults=controls.some(c=>c.initial==null)?vid.clipValues(M.song,k):normalClip;
  return controls.map(({key,label,min,max,initial,options})=>({
    key,label:label.toUpperCase(),min,max,def:initial??defaults[key],get:()=>args[key],opts:options?.map(s=>s.trim().toUpperCase()),
    set:v=>{
      const trial=vid.loopPreview()?.trial;
      if (!trial || trial.k!==k || trial.value!==value || !Number.isFinite(v)) return;
      const n=Host.clamp(Math.round(v),min,max);
      if (trial.args[key]===n && !trial.before) return;
      tryClip(M.song,k,value,{...trial.args,[key]:n},false,trial.page);
    }
  }));
};
// Turning a page changes only the view. Keep the current preview frames and
// index choices in the original panel so a later pair edits the right field.
vid.trialPanel=trial=>{
  const all=vid.trialControls(trial), pages=Math.ceil(all.length/2), first=trial.page*2;
  const labels=Array.from({length:pages},(_,p)=>all.slice(p*2,p*2+2).map(c=>c.label).join(' / '));
  return {first,pages,labels,controls:all.slice(first,first+2),select:page=>{
    if (pages>1 && trial===vid.loopPreview()?.trial) trial.page=page%pages;
  }};
};
vid.mangleItems=k=>A.clipTools.map(({name},i)=>{
  const meta=A.splMetadata['clip-mangles/'+name];
  const args={k,value:i+1};
  return {cmd:vid.playing()?'vid.mangle':'vid.previewLoop',args,group:meta.section?.toUpperCase(),label:meta.title?.toUpperCase(),tip:meta.about,icon:meta.icon||null};
});
// Keep preset numbers stable. Adjust needs the stopped preview to do
// anything, so leave it out of the live one-click menu.
const adjustIndex=A.clipTools.findIndex(t=>clipKeys.every(key=>
  t.controls?.some(c=>c.key===key && c.initial===null)));
vid.adjustIcon=adjustIndex<0 ? null : A.splMetadata['clip-mangles/'+A.clipTools[adjustIndex].name].icon??null;
vid.adjustClip=k=>adjustIndex<0 || vid.playing() ? null : {k,value:adjustIndex+1};
vid.mangleMenu=k=>{
  const items=vid.mangleItems(k);
  if (adjustIndex>=0) {
    const q=vid.cues(M.song)[k];
    if (vid.playing()) items.splice(adjustIndex,1);
    else if (q && vid.clipSettings(M.song,q)) items.unshift(...items.splice(adjustIndex,1));
  }
  return items;
};
const selectedClip=(/** @type {CommandArgs} */ a)=>a.k ?? vid.ui().cue;
/** @param {Song} s @param {number} k */
function canCopyAppearance(s,k) {
  const q=vid.cues(s)[k];
  if (!q || !/IN$/.test(q.do)) return false;
  if (vid.of(s).generators?.[q.generator??-1]) return true;
  const slot=vid.cueSlot(s,q);
  return slot>=0 && (!!vid.clips(s)[slot] || A.motion.slotScene(s,slot)>=0);
}
/** @param {Song} s @param {number} k @param {boolean} [save] */
function copyAppearance(s,k,save=false) {
  const q=vid.cues(s)[k], sources=vid.of(s).generators || [], source=sources[q.generator??-1];
  const kind=save?'MIX':'COPY';
  const preset=save ? {variation:q.mangle} : {};
  if (source) {
    const copy={...source,...preset,name:vid.pictureName(s,source.name,24,kind)};
    const next={...q,generator:sources.length};
    if (save) delete next.mangle;
    return vid.then(s,vid.setOps(s,['generators'],[...sources,copy]),t=>vid.setOps(t,['cues',k],next));
  }
  const from=vid.cueSlot(s,q), slot=vid.nextPicture(s);
  const clip=vid.clips(s)[from], ma=A.motion, index=ma.slotScene(s,from);
  let ops=clip ? vid.clipOps(s,slot,{...clip,...(index<0?preset:{}),name:vid.pictureName(s,clip.name,24,kind)}) : [];
  if (index>=0) {
    const scene=ma.scene(s,index);
    const copy={...scene,...preset,slot,name:vid.pictureName(s,ma.sceneTitle(scene),16,kind)};
    ops=vid.then(s,ops,t=>ma.sceneOps(t,ma.nextScene(t),copy));
  }
  const next={...q,slot};
  if (save) delete next.mangle;
  return vid.then(s,ops,t=>vid.setOps(t,['cues',k],next));
}
const cueNeeds = (/** @type {CommandCtx} */ c) => vid.cues(c.s).length ? null : /** @type {[string, object]} */ (['vid.cueAdd', {}]);
/** @type {(f: (c: CommandCtx, r: () => number) => CommandArgs) => (c: CommandCtx, r: () => number) => CommandArgs | null} */
const cueGen = f => (c, r) => { const n = vid.cues(c.s).length; return n ? Object.assign({ k: rnd(r, n) }, f(c, r)) : null; };
/** @type {(id: string, key: keyof VidCue, label: string, min: number, max: number, tip: string) => VidNumSpec} */
const cueNum = (id, key, label, min, max, tip) => ({ id, needs: cueNeeds, args: { k: 'int', value: 'num' }, label, noIcon: 'a number', tip, get: (c, a) => {
    const q = vid.cues(c.s)[a.k | 0], v = q ? q[key] : undefined;
    if (key==='beats' && q?.join) return Math.min(q.beats,vid.joinLimit(c.s,q)||64);
    return v == null ? min : v;
  },
  gen: cueGen((c, r) => ({ value: min + rnd(r, max - min + 1) })), run: (c, a) => vid.cueSetOps(c.s, a.k | 0, key, Host.clamp(Math.round(+a.value || 0), min, max)), range: { min, max } });
/** @type {(id: string, key: keyof VidCue, label: string, list: string[], tip: string, map?: boolean) => CommandSpec} */
const cueChoice = (id, key, label, list, tip, map) => ({ id, needs: cueNeeds, args: { k: 'int', value: 'int' }, label, noIcon: 'a choice', tip, get: (c, a) => { const q = vid.cues(c.s)[a.k | 0], v = q ? q[key] : undefined; return map ? Number(v) | 0 : Math.max(0, list.indexOf(/** @type {string} */ (v))); },
  gen: cueGen((c, r) => ({ value: rnd(r, list.length) })), run: (c, a) => vid.cueSetOps(c.s, a.k | 0, key, map ? Host.clamp(a.value | 0, 0, list.length - 1) : list[Host.clamp(a.value | 0, 0, list.length - 1)]) });
const NUMS = [
  num('vid.fader', 'fader', S88L10n.t('ui-vid-vid-fader-label'), 0, 255, S88L10n.t('ui-vid-vid-fader-tip'), v => Math.round(v * 100 / 255) + '%'),
  num('vid.seed', 'seed', S88L10n.t('ui-vid-vid-seed-label'), 1, 9999, S88L10n.t('ui-vid-vid-seed-tip')),
  num('vid.speed', 'speed', S88L10n.t('ui-vid-vid-speed-label'), 0, 255, S88L10n.t('ui-vid-vid-speed-tip')),
  num('vid.x', 'x', S88L10n.t('ui-vid-vid-x-label'), -320, 320, S88L10n.t('ui-vid-vid-x-tip')),
  num('vid.y', 'y', S88L10n.t('ui-vid-vid-y-label'), -200, 200, S88L10n.t('ui-vid-vid-y-tip')),
  num('vid.zoom', 'zoom', S88L10n.t('ui-vid-vid-zoom-label'), 32, 1024, S88L10n.t('ui-vid-vid-zoom-tip'), v => Math.round(v * 100 / 256) + '%'),
  num('vid.rotX', 'rotX', S88L10n.t('ui-vid-vid-rot-x-label'), -360, 360, S88L10n.t('ui-vid-vid-rot-x-tip'), v => v + '°'),
  num('vid.rotY', 'rotY', S88L10n.t('ui-vid-vid-rot-y-label'), -360, 360, S88L10n.t('ui-vid-vid-rot-y-tip'), v => v + '°'),
  num('vid.rotZ', 'rotZ', S88L10n.t('ui-vid-vid-rot-z-label'), -360, 360, S88L10n.t('ui-vid-vid-rot-z-tip'), v => v + '°'),
  num('vid.eye', 'eye', S88L10n.t('ui-vid-vid-eye-label'), 64, 1024, S88L10n.t('ui-vid-vid-eye-tip')),
  num('vid.a', 'env.a', S88L10n.t('ui-vid-vid-a-label'), 0, 120, S88L10n.t('ui-vid-vid-a-tip'), v => v + 'F'),
  num('vid.d', 'env.d', S88L10n.t('ui-vid-vid-d-label'), 0, 120, S88L10n.t('ui-vid-vid-d-tip'), v => v + 'F'),
  num('vid.s', 'env.s', S88L10n.t('ui-vid-vid-s-label'), 0, 255, S88L10n.t('ui-vid-vid-s-tip'), v => Math.round(v * 100 / 255) + '%'),
  num('vid.r', 'env.r', S88L10n.t('ui-vid-vid-r-label'), 0, 120, S88L10n.t('ui-vid-vid-r-tip'), v => v + 'F'),
  num('vid.loopA', 'loopA', S88L10n.t('ui-vid-vid-loop-a-label'), 0, 63, S88L10n.t('ui-vid-vid-loop-a-tip'), v => 'F' + (v + 1)),
  num('vid.loopB', 'loopB', S88L10n.t('ui-vid-vid-loop-b-label'), 0, 64, S88L10n.t('ui-vid-vid-loop-b-tip'), v => v ? 'F' + v : 'END'),
  mnum('vid.trails', 'trails', S88L10n.t('ui-vid-vid-trails-label'), 0, 255, S88L10n.t('ui-vid-vid-trails-tip'), v => v ? Math.round(v * 100 / 255) + '%' : 'OFF'),
  mnum('vid.echo', 'echo', S88L10n.t('ui-vid-vid-echo-label'), 0, 60, S88L10n.t('ui-vid-vid-echo-tip'), v => v ? v + 'F' : 'OFF'),
  mnum('vid.echoMix', 'echoMix', S88L10n.t('ui-vid-vid-echo-mix-label'), 0, 255, S88L10n.t('ui-vid-vid-echo-mix-tip'), v => Math.round(v * 100 / 255) + '%'),
  mnum('vid.depth', 'depth', S88L10n.t('ui-vid-vid-depth-label'), 0, 64, S88L10n.t('ui-vid-vid-depth-tip'), v => Math.round(v * 100 / 256) + '%'),
  mnum('vid.scan', 'scan', S88L10n.t('ui-vid-vid-scan-label'), 0, 255, S88L10n.t('ui-vid-vid-scan-tip'), v => v ? Math.round(v * 100 / 255) + '%' : 'OFF'),
  cueNum('vid.cueBar', 'bar', S88L10n.t('ui-vid-vid-cue-bar-label'), 0, 999, S88L10n.t('ui-vid-vid-cue-bar-tip')),
  cueNum('vid.cueBeats', 'beats', S88L10n.t('ui-vid-vid-cue-beats-label'), 1, 64, S88L10n.t('ui-vid-vid-cue-beats-tip')),
  cueNum('vid.cueSoft', 'soft', S88L10n.t('ui-vid-vid-cue-soft-label'), 0, 64, S88L10n.t('ui-vid-vid-cue-soft-tip')),
  cueNum('vid.cueBorder', 'border', S88L10n.t('ui-vid-vid-cue-border-label'), 0, 32, S88L10n.t('ui-vid-vid-cue-border-tip')),
];
/** @type {Record<string, { min?: number, max?: number, fmt?: (v: number) => string }>} */
const R = {};
for (const n of NUMS) R[n.id] = Object.assign({}, n.range, n.fmt ? { fmt: n.fmt } : {});
const SLOTS = [0, 1, 2, 3, 4, 5, 6, 7];
// a slot's clip's words (in the song), a library film's (on this machine)
/** @type {(id: string, key: keyof VidClip, label: string, tip: string) => CommandSpec} */
const clipText = (id, key, label, tip) => ({ id, args: { slot: 'int', value: 'str' }, label, noIcon: 'text', tip, get: (c, a) => { const cl = vid.clips(c.s)[a.slot | 0]; return (cl && cl[key]) || ''; },
  when: (c, a) => !!vid.clips(c.s)[a.slot | 0], needs: c => vid.clips(c.s).some(Boolean) ? null : ['vid.clipTest', { slot: 0 }], // (the walk's way in, as DELETE CLIP's: a clip in a slot first)
  gen: (c, r) => { const f = SLOTS.filter(k => vid.clips(c.s)[k]); return f.length ? { slot: f[rnd(r, f.length)], value: ['A CAT', 'SAN FRANCISCO, 1955', ''][rnd(r, 3)] } : null; },
  run: (c, a) => vid.clipMetaOps(c.s, a.slot | 0, key, a.value) });
/** @type {(id: string, key: keyof LibClip, label: string, tip: string) => CommandSpec} */
const libText = (id, key, label, tip) => ({ id, args: { k: 'int', value: 'str' }, label, noIcon: 'text', tip, get: (c, a) => { const f = vid.library()[a.k | 0]; return String((f && f[key]) || ''); },
  when: (c, a) => !!vid.library()[a.k | 0], gen: (c, r) => { const n = vid.library().length; return n ? { k: rnd(r, n), value: ['GOOD FOR THE INTRO', ''][rnd(r, 2)] } : null; },
  run: (c, a) => { const f = vid.library()[a.k | 0]; if (f) vid.libEdit(f.id, key, a.value); } });
// where a film from the library goes: the slot picked by hand (an empty one picked in CLIPS or on a layer, or INTO), else
// the first empty one, so a second film never lands on the first
vid.libTarget = (/** @type {Song} */ s) => { const u = /** @type {any} */ (vid.ui()), free = SLOTS.find(k => !vid.clips(s)[k]); return u.libHand || free == null ? u.clip | 0 : free; };
const slotName = (/** @type {Song} */ s, /** @type {number} */ k) => { const c = vid.clips(s)[k]; return (k + 1) + ' ' + (c ? c.name : 'EMPTY'); };
// a channel's command used on its strip shows that channel's card below (Paul: only channel one's could be changed)
const selects = (/** @type {CommandSpec[]} */ ds) => ds.map(d => d.args && d.args.ch && d.run && d.id !== 'vid.sel' ? Object.assign({}, d, { run: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { vid.ui().sel = Host.clamp(a.ch | 0, 0, 3); return /** @type {NonNullable<CommandSpec['run']>} */ (d.run)(c, a); } }) : d);
/** @template {object} [X={}] @param {string} id @param {CommandArgs} args @param {X} [extra] @returns {CommandBinding & X} */
const bind = (id, args, extra) => Object.assign(C.bind(id, args), R[id] || {}, extra || /** @type {X} */ ({}));
// The ruler starts at 1. Keep command and file positions zero-based.
// Crossing another layer or a caption can move this cue in the sorted array.
function barField(/** @type {number} */ k) {
  const initial=k;
  return {min:1,max:1000,pixelsPerStep:8,get:()=>1+(vid.cues(M.song)[k]?.bar??0),
    set:(/** @type {number} */ n)=>{
      const q=vid.cues(M.song)[k], value=n-1;
      if (!q || value===q.bar) return;
      const g=Host.gesture();
      C.exec('vid.cueBar',{k,value},g?{merge:g+':vid.cueBar:'+initial}:{});
      const moved=vid.cues(M.song).findIndex(e=>e.ch===q.ch && e.bar===value && e.do===q.do && e.wipe===q.wipe);
      if (moved>=0) vid.ui().cue=k=moved;
    }};
}
// ======================================================================= drawing
const CHCOL = ['t0', 't2', 't4', 't6'];
// what the page's drawing reads
C.defs('vid', selects(NUMS.map(n => { const d = Object.assign({}, n); delete d.range; delete d.fmt; return d; }).concat([
  choice('vid.gen', 'gen', S88L10n.t('ui-vid-vid-gen-label'), vid.GENS, S88L10n.t('ui-vid-vid-gen-tip')),
  choice('vid.blend', 'blend', S88L10n.t('ui-vid-vid-blend-label'), vid.BLENDS, S88L10n.t('ui-vid-vid-blend-tip')),
  choice('vid.font', 'font', S88L10n.t('ui-vid-vid-font-label'), vid.FONTS, S88L10n.t('ui-vid-vid-font-tip')),
  choice('vid.look', 'look', S88L10n.t('ui-vid-vid-look-label'), vid.LOOKS, S88L10n.t('ui-vid-vid-look-tip')),
  choice('vid.trig', 'trig', S88L10n.t('ui-vid-vid-trig-label'), vid.TRIGS, S88L10n.t('ui-vid-vid-trig-tip')),
  { id:'vid.visible',args:{ch:'int',on:'int'},copyKeys: 'l',icon:'vidSolo',
    tip:(c,a)=>a.on?S88L10n.t('command-vid-visible-tip'):S88L10n.t('command-vid-visible-tip-2'),
    gen:(c,r)=>({ch:rnd(r,4),on:rnd(r,2)}),
    when:(c,a)=>a.ch>=0 && a.ch<4,
    run:(c,a)=>{
      const ch=a.ch, layer=vid.chan(c.s,ch), ui=vid.ui();
      if (vid.cues(c.s)[ui.cue]?.ch!==ch) ui.cue=-1;
      if (!a.on) return vid.ops(c.s,ch,'mute',1);
      const solo=layer.solo || vid.of(c.s).channels.some(other=>other.solo) ? 1 : 0;
      return vid.setOps(c.s,['channels',ch],{...layer,mute:0,solo,fader:layer.fader || 255});
    } },
  flip('vid.mute', 'mute', S88L10n.t('ui-vid-vid-mute-label'), 'vidHide', [S88L10n.t('ui-vid-vid-mute-tip'),S88L10n.t('ui-vid-vid-mute-tip-2')]),
  flip('vid.solo', 'solo', S88L10n.t('ui-vid-vid-solo-label'), 'vidSolo', [S88L10n.t('ui-vid-vid-solo-tip'),S88L10n.t('ui-vid-vid-solo-tip-2')]),
  // (ENVELOPE with no track's notes leaves the channel dark: Paul took that for a fault, so the machine says why)
  Object.assign(flip('vid.env', 'env.on', S88L10n.t('ui-vid-vid-env-label'), 'smooth', S88L10n.t('ui-vid-vid-env-tip')), {
    run: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const on = !vid.get(c.s, a.ch | 0, 'env.on'); if (on && vid.fromOf(c.s, a.ch | 0) < 0) Host.say(S88L10n.t('ui-vid-pick-a-track-in-notes-from-notice')); return vid.ops(c.s, a.ch | 0, 'env.on', on ? 1 : 0); } }),
  flip('vid.level', 'level', S88L10n.t('ui-vid-vid-level-label'), 'meter', S88L10n.t('ui-vid-vid-level-tip')),
  flip('vid.ping', 'ping', S88L10n.t('ui-vid-vid-ping-label'), 'loop', S88L10n.t('ui-vid-vid-ping-tip')),
  { id: 'vid.text', args: { ch: 'int', value: 'str' }, copyKeys: 'l', noIcon: 'text', tip: (c, a) => S88L10n.t('command-vid-text-tip', { value: String(nth(a)) }), get: (c, a) => vid.get(c.s, a.ch | 0, 'text'),
    gen: (c, r) => ({ ch: rnd(r, 4), value: ['STELLATE/88', S88L10n.t('ui-vid-the-river-tip'), 'VSE-88', 'Hello', ''][rnd(r, 5)] }), run: (c, a) => vid.ops(c.s, a.ch | 0, 'text', String(a.value || '').slice(0, 49)) },
  { id: 'vid.clip', args: { ch: 'int', value: 'int' }, copyKeys: 'l', noIcon: 'a choice', tip: (c, a) => S88L10n.t('command-vid-clip-tip', { value: String(nth(a)) }), get: (c, a) => vid.get(c.s, a.ch | 0, 'clip'),
    gen: (c, r) => ({ ch: rnd(r, 4), value: rnd(r, 8) }), run: (c, a) => vid.ops(c.s, a.ch | 0, 'clip', Host.clamp(a.value | 0, 0, 7)) },
  { id: 'vid.from', args: { ch: 'int', value: 'int' }, copyKeys: 'l', noIcon: 'a choice', tip: (c, a) => S88L10n.t('command-vid-from-tip', { value: String(nth(a)) }),
    get: (c, a) => vid.fromOf(c.s, a.ch | 0) + 1, gen: (c, r) => ({ ch: rnd(r, 4), value: rnd(r, c.s.tracks.length + 1) }), run: (c, a) => vid.fromOps(c.s, a.ch | 0, (a.value | 0) - 1) },
  { id: 'vid.fps', args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a choice',
    get: c => vid.of(c.s).fps === 25 ? 1 : 0, gen: (c, r) => ({ value: rnd(r, 2) }), run: (c, a) => vid.fpsOps(c.s, vid.FPS[(a.value | 0) ? 1 : 0]) },
  { id: 'vid.wide', args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a choice',
    get: c => vid.of(c.s).wide ? 1 : 0, gen: (c, r) => ({ value: rnd(r, 2) }), run: (c, a) => vid.setOps(c.s, ['wide'], (a.value | 0) ? 1 : 0) },
  { id:'vid.previewMix',args:{},copyKeys: 'ltw',icon:'vidInMix',

    on:()=>!!vid.loopPreview()?.mix,
    when:()=>!!vid.loopPreview()?.scene && !vid.playing(),
    gen:()=>null,run:()=>{
      const job=vid.loopPreview();
      if (job?.scene) vid.startPreview(job.scene,undefined,!job.mix);
    } },
  { id:'vid.previewLoop',args:{backdrop:'str?',slot:'int?',generator:'int?',k:'int?',value:'int?',before:'int?'},copyKeys: 'lw',icon:'loop',
    tip:(c,a)=>a.k!=null ? S88L10n.t('command-vid-preview-loop-tip') : a.backdrop!=null || a.generator!=null || a.slot!=null ? S88L10n.t('command-vid-preview-loop-tip-2') :
      S88L10n.t('command-vid-preview-loop-tip-3'),
    when:(c,a)=>{
      if (U.page!=='vid' || !vid.ready() || vid.playing() || vid.override || A.render?.job) return false;
      if (a.backdrop!=null) return a.slot==null && a.generator==null && a.k==null && a.value==null && a.before==null && !!vid.backdrop(c.s,a.backdrop);
      if (a.k!=null || a.value!=null || a.before!=null)
        return a.slot==null && a.generator==null && a.k!=null && canCopyAppearance(c.s,a.k) &&
          a.value>0 && a.value<=A.clipTools.length && (a.before==null || a.before===0 || a.before===1);
      if (a.generator!=null) return a.slot==null && !!vid.of(c.s).generators?.[a.generator];
      if (a.slot!=null) return !!vid.sceneChoice(c.s,a.slot);
      return !!vid.loopPreview() || (vid.VIEWS[vid.ui().view]==='TIMELINE');
    },
    gen:()=>null,
    run:(c,a)=>{
      if (a.k!=null) {
        const {k,value}=a, trial=vid.loopPreview()?.trial;
        const compare=a.before!=null && trial?.k===k && trial?.value===value;
        vid.ui().view=vid.VIEWS.indexOf('TIMELINE');
        tryClip(c.s,k,value,compare && trial ? trial.args : vid.clipArgs(c.s,k,value),!!a.before,compare && trial ? trial.page : 0);
      } else if (a.backdrop!=null || a.slot!=null || a.generator!=null) {
        vid.ui().view=vid.VIEWS.indexOf('TIMELINE');
        vid.startPreview(a.backdrop!=null?{backdrop:a.backdrop}:a.generator!=null?{generator:a.generator}:{slot:a.slot});
      } else if (vid.loopPreview()) vid.stopPreview();
      else vid.startPreview();
    } },
  { id: 'vid.scrub', args: { step: 'int' }, copyKeys: 'lt', noIcon: 'the bar ruler',

    gen: () => ({ step: 0 }), run: (c, a) => {
      const ui=vid.ui();
      vid.stopPreview?.();
      ui.scrubStopping=a.step>=0 && (vid.playing() || A.chart().state!=='STOPPED');
      if (ui.scrubStopping) A.transport('STOP');
      if (a.step<0) delete ui.scrub; else ui.scrub=a.step | 0;
    } },
  { id: 'vid.sel', args: { ch: 'int' }, copyKeys: 'l', noIcon: 'its strip', tip: (c, a) => S88L10n.t('command-vid-sel-tip', { value: String(nth(a)) }), on: (c, a) => vid.ui().sel === (a.ch | 0), gen: chGen, run: (c, a) => { vid.ui().sel = Host.clamp(a.ch | 0, 0, 3); } },
  { id:'vid.clipLength',copyKeys: 'ltw',noIcon:'a number',args:{k:'int',value:'int'},

    get:(c,a)=>vid.clipLength(c.s,a.k)?.bars??0,
    when:(c,a)=>{
      const len=vid.clipLength(c.s,a.k);
      return !!len && (len.next>=0 || vid.cues(c.s).length<vid.MAX_CUES) &&
        (a.value==null || (Number.isInteger(a.value) && a.value>=1 && a.value<=len.max));
    },

    needs:c=>vid.cues(c.s).some(q=>/IN$/.test(q.do) && q.bar<999) ? null : ['vid.cueAdd',{ch:0,bar:0,do:'CUT IN'}],
    gen:c=>{
      const k=vid.cues(c.s).findIndex(q=>/IN$/.test(q.do) && q.bar<999);
      return k<0 ? null : {k,value:1};
    },
    run:(c,a)=>{
      const len=vid.clipLength(c.s,a.k), q=vid.cues(c.s)[a.k];
      if (!len || len.bars===a.value) return [];
      const bar=q.bar+a.value;
      return len.next<0 ? vid.cueAddOps(c.s,{bar,ch:q.ch,do:'CUT OUT'}) : vid.cueSetOps(c.s,len.next,'bar',bar);
    } },
  { id:'vid.join',copyKeys: 'lt',icon:'vidSplice',args:{k:'int',value:'int',beats:'int?'},

    opts:()=>['CUT','DISSOLVE','WIPE'],gen:cueGen(()=>({value:1})),
    get:(c,a)=>{const q=vid.cues(c.s)[a.k];return q?.join?(q.do==='WIPE IN'?2:1):0;},
    when:(c,a)=>{const q=vid.cues(c.s)[a.k];return !!q && !!vid.joinLimit(c.s,q) &&
      (a.value==null || (a.value>=0 && a.value<=2));},
    why:S88L10n.t('command-vid-join-why'),
    run:(c,a)=>{
      const q=vid.cues(c.s)[a.k], limit=vid.joinLimit(c.s,q);
      const beats=Host.clamp(a.beats??q.beats,1,limit);
      const next={...q,join:a.value?1:0,do:a.value===2?'WIPE IN':'CUT IN',beats};
      const ui=vid.ui(); ui.cue=a.k; ui.sel=q.ch;
      if (!vid.playing()) ui.scrub=q.bar*16+(a.value?beats*2:0);
      return vid.setOps(c.s,['cues',a.k],next);
    } },
  { id:'vid.mangle',copyKeys: 'ltw',icon:'vidMangle',
    args:{k:'int?',value:'int?',reset:'int?',stride:'int?',alternate:'int?',flip:'int?',rate:'int?',offset:'int?',repeat:'int?',reverse:'int?',hold:'int?',mirror:'int?',crop:'int?',cycle:'int?',bypass:'int?'},

    get:()=>0,opts:()=>['MANGLE',...vid.mangleItems(0).map(it=>it.label || '')],
    when:(c,a)=>{
      if (!canCopyAppearance(c.s,selectedClip(a))) return false;
      if (a.value!=null && (a.value<0 || a.value>A.clipTools.length)) return false;
      return clipKeys.every(key=>a[key]==null || (a[key]>=clipRanges[key][0] && a[key]<=clipRanges[key][1]));
    },
    gen:cueGen(()=>({mirror:1})),
    run:(c,a)=>{
      if (a.value===0) return [];
      const k=selectedClip(a), q=vid.cues(c.s)[k], args=a.value?vid.clipArgs(c.s,k,a.value):a;
      const next=changedClip(c.s,q,args);
      if (vid.loopPreview()?.trial) vid.stopPreview();
      const ui=vid.ui();
      ui.cue=k; ui.sel=q.ch;
      if (!vid.playing() && (ui.scrub==null || ui.scrub<q.bar*16 ||
          vid.cues(c.s).some(t=>t.ch===q.ch && t.do!=='WORDS' && t.bar>q.bar && t.bar*16<=(ui.scrub??0))))
        ui.scrub=q.bar*16+(q.do==='WIPE IN'?Math.min(12,q.beats*4):0);
      return vid.setOps(c.s,['cues',k],next);
    } },
  { id:'vid.independent',args:{k:'int'},copyKeys: 'ltw',icon:'vidIndependent',

    when:(c,a)=>canCopyAppearance(c.s,a.k),
    gen:cueGen(()=>({})),
    run:(c,a)=>copyAppearance(c.s,a.k) },
  { id:'vid.saveVariation',args:{k:'int'},copyKeys: 'ltw',icon:'vidVariation',

    when:(c,a)=>{
      const q=vid.cues(c.s)[a.k];
      return !!q?.mangle && !q.mangle.bypass && canCopyAppearance(c.s,a.k);
    },
    gen:cueGen(()=>({})),
    run:(c,a)=>copyAppearance(c.s,a.k,true) },
  { id:'vid.findClip',args:{k:'int',ch:'int'},copyKeys: 'lt',icon:'vidFindClip',

    when:(c,a)=>a.ch>=0 && a.ch<4 && (a.k===-1 || vid.cues(c.s)[a.k]?.ch===a.ch),
    gen:()=>({k:-1,ch:0}),
    run:(c,a)=>{
      const ui=vid.ui(), q=vid.cues(c.s)[a.k], bar=q?.bar??0;
      ui.view=vid.VIEWS.indexOf('TIMELINE'); ui.cue=a.k; ui.sel=a.ch;
      const offset=q && (q.join || q.do==='WIPE IN') ? Math.min(15,q.beats*2) : 0;
      C.exec('vid.scrub',{step:bar*16+offset});
    } },
  { id:'vid.generatorName',args:{generator:'int',value:'str'},copyKeys: 'ltw',noIcon:'text',
    get:(c,a)=>vid.of(c.s).generators?.[a.generator]?.name || '',
    when:(c,a)=>!!vid.of(c.s).generators?.[a.generator],
    gen:c=>vid.of(c.s).generators?.length?{generator:0,value:'SUNRISE'}:null,
    run:(c,a)=>{
      const name=a.value.trim().toUpperCase().slice(0,24);
      if (!name) return [];
      return vid.setOps(c.s,['generators',a.generator,'name'],name);
    } },
  { id:'vid.title',args:{text:'str',font:'str',look:'str',speed:'int',knobs:'list',seed:'int?'},copyKeys: 'lt',icon:'shText',

    when:(c,a)=>typeof vid.titleCard(c.s,a)!=='string',whyNot:(c,a)=>String(vid.titleCard(c.s,a)),
    gen:()=>({text:'NIGHT WATCH',font:'WIDE',look:'CHROME',speed:64,knobs:[1]}),
    run:(c,a)=>{
      const saved=vid.titleCard(c.s,a);
      if (typeof saved==='string') return Host.say(saved);
      return vid.setOps(c.s,['generators'],[...(vid.of(c.s).generators || []),saved]);
    } },
  { id:'vid.backdrop',args:{name:'str',gen:'str',speed:'int',knobs:'list',seed:'int?'},copyKeys: 'lt',icon:'vidGlobe',

    when:(c,a)=>!window.S88Pix.backdropError(a),whyNot:(c,a)=>window.S88Pix.backdropError(a),
    gen:()=>({name:'GLOBE',gen:'GLOBE',speed:64,knobs:[]}),
    run:(c,a)=>{
      const saved=backdropScene(c.s,a);
      Host.say(S88L10n.t('ui-vid-name-saved-in-scenes-notice', { name: String(saved.name) }));
      return vid.setOps(c.s,['generators'],[...(vid.of(c.s).generators || []),saved]);
    } },
  { id:'vid.capture',args:{ch:'int',name:'str?'},copyKeys: 'ltw',icon:'vidCapture',

    when:(c,a)=>a.ch>=0 && a.ch<4 && vid.chan(c.s,a.ch).gen!=='CLIP' &&
      (!needsOpening(c.s,a.ch) || vid.cues(c.s).length<vid.MAX_CUES),
    gen:chGen,
    run:(c,a)=>{
      const ch=a.ch, s=c.s, layer=vid.chan(s,ch), {gen,seed,speed,text,font,look,prog}=layer;
      const scenes=vid.of(s).generators || [], generator=scenes.length;
      const title=(a.name?.trim() || (gen==='WORDS' && text) || vid.pictureLabel(s,layer)).toUpperCase().slice(0,24);
      const name=vid.generatorName(s,title);
      const saved={name,gen,seed,speed,text,font,look,prog,k:vid.knobs(s,ch)};
      const cues=vid.cues(s).map(q=>q.ch===ch && /IN$/.test(q.do) && (q.slot??-1)<0 && (q.generator??-1)<0 ?
        {...q,generator} : q);
      if (needsOpening(s,ch)) {
        cues.push({ch,bar:0,do:'CUT IN',generator,wipe:0,beats:4,soft:0,border:0,bcol:0,rev:0});
        cues.sort((x,y)=>x.bar-y.bar || x.ch-y.ch);
      }
      const ui=vid.ui();
      ui.sel=ch; ui.cue=cues.findIndex(q=>q.generator===generator);
      if (!vid.playing() && ui.cue>=0) ui.scrub=cues[ui.cue].bar*16;
      Host.say(S88L10n.t('ui-vid-name-saved-in-scenes-notice', { name: String(name) }));
      return vid.then(s,vid.setOps(s,['generators'],[...scenes,saved]),t=>vid.setOps(t,['cues'],cues));
    } },
  { id:'vid.place',args:{backdrop:'str?',ch:'int',bar:'int',slot:'int?',generator:'int?' },copyKeys: 'l',icon:'vidPlace',
    tip:(c,a)=>S88L10n.t('command-vid-place-tip', { value: String((a.ch+1)), value2: String((a.bar+1)) }),
    when:(c,a)=>canPlace(c.s,a),
    whyNot:(c,a)=>!vid.placement(c.s,a.ch,a.bar).room?S88L10n.t('command-vid-place-why-1'):S88L10n.t('command-vid-place-why-2'),
    gen:()=>({ch:0,bar:0,slot:-1}),
    run:(c,a)=>{
      const {cue,ops}=planPlacement(c.s,a), ui=vid.ui();
      ui.sel=a.ch; ui.cue=cue;
      if (!vid.playing()) ui.scrub=a.bar*16;
      return ops;
    } },
  { id:'vid.layer',args:{ch:'int',slot:'int?',generator:'int?'},copyKeys: 'l',icon:'filmMotion',
    tip:(c,a)=>a.generator!=null ? S88L10n.t('command-vid-layer-tip', { value: String((a.ch+1)) }) :
      S88L10n.t('command-vid-layer-tip-2', { value: String((a.ch+1)) }),
    when:(c,a)=>a.ch>=0 && a.ch<4 && (a.generator!=null ?
      a.slot==null && !!vid.of(c.s).generators?.[a.generator] :
      a.slot>=0 && (!!vid.clips(c.s)[a.slot] || A.motion.slotScene(c.s,a.slot)>=0)),
    whyNot:()=> S88L10n.t('command-vid-layer-why-1'), gen:()=>({ch:0,slot:0}),
    run:(c,a)=>{
      const old=vid.chan(c.s,a.ch);
      const saved=vid.of(c.s).generators?.[a.generator??-1];
      const ch={...old,mute:0,fader:old.fader || 255};
      if (saved) {
        // Bar placements follow the scene. A layer default is an editable copy.
        const {gen,seed,speed,text,font,look,prog,k}=saved;
        Object.assign(ch,{gen,seed,speed,text,font,look,prog,k:k.slice()});
        Host.say(S88L10n.t('ui-vid-name-copied-to-layer-value-notice', { name: String(saved.name), value: String((a.ch+1)) }));
      } else {
        const k=vid.knobs(c.s,a.ch); k[5]=k[6]=k[7]=0;
        Object.assign(ch,{gen:'CLIP',clip:a.slot,speed:64,loopA:0,loopB:0,ping:0,k});
      }
      vid.ui().sel=a.ch; vid.ui().cue=-1;
      return vid.setOps(c.s,['channels',a.ch],ch);
    } },
  { id: 'vid.view', args: { value: 'int' }, copyKeys: 'l', noIcon: 'a choice', tip: (c, a) => a.value != null ? S88L10n.t('command-vid-view-tip', { value: String(vid.viewLabel(vid.VIEWS[Host.clamp(a.value | 0, 0, NV - 1)])) }) : S88L10n.t('command-vid-view-tip-2'),
    get: () => vid.ui().view | 0, gen: (c, r) => ({ value: rnd(r, NV) }), run: (c, a) => { vid.ui().view = Host.clamp(a.value | 0, 0, NV - 1); } },
  // TYPE CARTRIDGE 1 (43.13): in or out of the card's slot (the machine's, not the song's)
  { id: 'vid.cart', args: {}, copyKeys: 'l', icon: 'vidType', tip: () => vid.cartIn() ? S88L10n.t('command-vid-cart-tip') : S88L10n.t('command-vid-cart-tip-2'),
    on: () => vid.cartIn(), gen: () => ({}), run: () => { vid.setCart(!vid.cartIn()); window.S88Host.say(S88L10n.t('ui-vid-name-value-yes-in-no-out-notice', { name: String(vid.CART.name), value: (vid.cartIn()) ? 'yes' : 'no' })); } },
  // FACES DISK 1 (43.32): in or out of the card's drive (the machine's, as the cartridge is)
  { id: 'vid.disk', args: {}, copyKeys: 'lt', icon: 'save',
    on: () => vid.diskIn(), gen: () => ({}), run: () => { vid.setDisk(!vid.diskIn()); window.S88Host.say(S88L10n.t('ui-vid-name-value-yes-in-no-out-notice', { name: String(vid.DISK.name), value: (vid.diskIn()) ? 'yes' : 'no' })); } },
  { id: 'vid.wipeSheet', args: { k: 'int' }, copyKeys: 'l', noIcon: 'its name', tip: (c, a) => S88L10n.t('command-vid-wipe-sheet-tip', { value: String(((a.k | 0) + 1)) }), gen: cueGen(() => ({})),
    run: (c, a) => { const u = vid.ui(); u.cue = a.k | 0; u.view = 4; } },
  // the master
  // PULSE (it was STROBE, a white flash: Paul found it dangerous): a soft swell, at most 3 a second
  { id: 'vid.pulse', args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a choice', get: c => vid.master(c.s).pulse | 0,
    gen: (c, r) => ({ value: rnd(r, vid.PULSES.length) }), run: (c, a) => { const ops = vid.masterOps(c.s, 'pulse', Host.clamp(a.value | 0, 0, vid.PULSES.length - 1)); return (vid.of(c.s).master || {}).strobe != null ? vid.then(c.s, ops, t => { const m = Object.assign({}, vid.master(t)); return vid.setOps(t, ['master'], m); }) : ops; } },
  { id: 'vid.screen', args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a choice', get: c => Math.max(0, vid.SCREENS.indexOf(vid.master(c.s).screen)),
    gen: (c, r) => ({ value: rnd(r, vid.SCREENS.length) }), run: (c, a) => vid.masterOps(c.s, 'screen', vid.SCREENS[Host.clamp(a.value | 0, 0, vid.SCREENS.length - 1)]) },
  // ANTIALIAS (43.36): the chip smooths the picture's edges (CHIP LOAD: half a cycle a pixel LOW, one HIGH)
  { id: 'vid.aa', args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a choice', get: c => Math.max(0, vid.AAS.indexOf(vid.master(c.s).aa)),
    gen: (c, r) => ({ value: rnd(r, vid.AAS.length) }), run: (c, a) => vid.masterOps(c.s, 'aa', vid.AAS[Host.clamp(a.value | 0, 0, vid.AAS.length - 1)]) },
  // the source's page: its own settings, its presets, RANDOM
  { id: 'vid.knob', args: { ch: 'int', j: 'int', value: 'num' }, copyKeys: 'l', noIcon: 'a number', tip: (c, a) => { const d = vid.knobList(c.s, a.ch | 0)[a.j | 0]; return (d && d.tip ? d.tip : 'A setting of the source') + nth(a); },
    when: (c, a) => { const d = vid.knobList(c.s, a.ch | 0)[a.j | 0]; return !!d && !d.unused; }, get: (c, a) => vid.knobs(c.s, a.ch | 0)[a.j | 0],
    gen: (c, r) => { const i = rnd(r, 4), l = vid.knobList(c.s, i).map((d, j) => d.unused ? -1 : j).filter(j => j >= 0); return l.length ? { ch: i, j: l[rnd(r, l.length)], value: rnd(r, 9) } : null; },
    run: (c, a) => { const d = vid.knobList(c.s, a.ch | 0)[a.j | 0]; if (!d || d.unused) return []; return vid.knobOps(c.s, a.ch | 0, a.j | 0, Host.clamp(Math.round(+a.value || 0), 0, d.opts ? d.opts.length - 1 : /** @type {number} */ (d.max))); } },
  { id: 'vid.preset', args: { ch: 'int', k: 'int' }, copyKeys: 'l', noIcon: 'its name', tip: (c, a) => { const p = (vid.PRESETS[vid.get(c.s, a.ch | 0, 'gen')] || [])[a.k | 0]; if (p?.[3]) return S88L10n.t('command-vid-preset-tip', { font: String(p[3].font), look: String(p[3].look), value: (vid.cartIn()) ? 'yes' : 'no' });
      return (p ? S88L10n.t('ui-vid-the-source-set-as-value-notice', { value: String(p[0]) }) : 'A preset of the source') + nth(a); },
    when: (c, a) => !!(vid.PRESETS[vid.get(c.s, a.ch | 0, 'gen')] || [])[a.k | 0], gen: (c, r) => ({ ch: rnd(r, 4), k: rnd(r, 4) }), run: (c, a) => vid.presetOps(c.s, a.ch | 0, a.k | 0) },
  { id: 'vid.random', args: { ch: 'int' }, copyKeys: 'l', icon: 'dice', tip: (c, a) => S88L10n.t('command-vid-random-tip', { value: String(nth(a)) }), gen: chGen,
    run: (c, a) => vid.randomOps(c.s, a.ch | 0, Math.random) },
  { id: 'vid.source', args: { ch: 'int' }, copyKeys: 'l', icon: 'right', tip: (c, a) => S88L10n.t('command-vid-source-tip', { value: String(vid.get(c.s,a.ch|0,'gen')), value2: String(nth(a)) }), gen: chGen,
    run: (c, a) => { const u = vid.ui(); u.sel = Host.clamp(a.ch | 0, 0, 3); u.view = 6; } },
  // WIPES: a wipe tried on the picture without a cue (the picked channel wiped in once, over a second)
  { id: 'vid.wipeTry', args: { value: 'int', k:'int?' }, copyKeys: 'l', icon: 'play', tip: (c, a) => S88L10n.t('command-vid-wipe-try-tip', { value: String(vid.wipeName(a.value | 0)) }), gen: (c, r) => ({ value: rnd(r, 32) }),
    run: (c, a) => {
      const cue = a.k == null ? undefined : vid.cues(c.s)[a.k];
      const ch = cue?.ch ?? vid.ui().sel;
      const wipe = a.value === -2 ? -2 : Host.clamp(a.value | 0, 0, vid.WIPE_COUNT - 1);
      if (wipe === -2 && !vid.pixOf(c.s,ch)[2]) { Host.say(S88L10n.t('ui-vid-choose-a-wipe-for-this-layer-notice')); return; }
      vid.tryWipe(wipe, ch, Host.now(), cue);
    } },
  { id: 'vid.kara', args: {}, copyKeys: 'lt', icon: 'rename', on: c => !!vid.kara((c || C.ctx()).s).on, gen: () => ({}),
    run: c => { const k = vid.kara(c.s), ops = vid.karaOps(c.s, 'on', k.on ? 0 : 1); if (!k.on && k.t < 0) { const t = c.s.tracks.findIndex(tr => (tr.patterns || []).some(p => (p.notes || []).some(n => n.w))); if (t >= 0) ops.push(window.S88Ops.set(['video', 'kara', 't'], t)); } return ops; } },
  { id: 'vid.karaBars', args: {}, copyKeys: 'lt', noIcon: 'its name', on: c => !!vid.kara((c || C.ctx()).s).bars, gen: () => ({}),
    run: c => vid.karaOps(c.s, 'bars', vid.kara(c.s).bars ? 0 : 1) },
  // SING ALONG (43.21): the microphone (the host's) against the singer's notes: a live line on the pitch bars, a score
  { id: 'vid.karaSing', screen: S88L10n.t('command-vid-kara-sing-screen'), needs: c => vid.kara(c.s).on ? null : ['vid.kara', {}], args: {}, copyKeys: 'lt', icon: 'singer',
    when: c => !!vid.kara(c.s).on, on: () => !!vid.singing(), gen: () => ({}), run: () => vid.sing(!vid.singing()) },
  { id: 'vid.karaFrom', args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a choice', get: c => vid.kara(c.s).t + 1,
    gen: (c, r) => ({ value: rnd(r, c.s.tracks.length + 1) }), run: (c, a) => vid.karaOps(c.s, 't', Host.clamp((a.value | 0) - 1, -1, c.s.tracks.length - 1)) },
  // clips
  { id: 'vid.clipImport', args: { slot: 'int' }, copyKeys: 'l', icon: 'import', tip: (c, a) => S88L10n.t('command-vid-clip-import-tip', { value: String(((a.slot | 0) + 1)) }), gen: (c, r) => ({ slot: rnd(r, 8) }),
    run: (c, a) => { vid.importFile(Host.clamp(a.slot | 0, 0, 7)); } },
  { id: 'vid.clipTest', args: { slot: 'int' }, copyKeys: 'l', icon: 'vidTest', tip: (c, a) => S88L10n.t('command-vid-clip-test-tip', { value: String(S88L10n.t('ui-vid-value-yes-replace-clip-no-fill-tip', { value: (vid.clips(c.s)[a.slot|0]) ? 'yes' : 'no', value2: String(((a.slot|0)+1)) })) }), gen: (c, r) => ({ slot: rnd(r, 8) }),
    run: (c, a) => vid.clipOps(c.s, Host.clamp(a.slot | 0, 0, 7), vid.testCard()) },
  { id: 'vid.clipDel', args: { slot: 'int' }, copyKeys: 'l', icon: 'del', tip: (c, a) => S88L10n.t('command-vid-clip-del-tip', { value: String(((a.slot | 0) + 1)) }), when: (c, a) => !!vid.clips(c.s)[a.slot | 0], needs: c => vid.clips(c.s).some(Boolean) ? null : ['vid.clipTest', { slot: 0 }],
    gen: (c, r) => { const f = SLOTS.filter(k => vid.clips(c.s)[k]); return f.length ? { slot: f[rnd(r, f.length)] } : null; }, run: (c, a) => vid.clipOps(c.s, a.slot | 0, null) },
  { id: 'vid.clipPick', args: { slot: 'int' }, copyKeys: 'l', noIcon: 'its name', tip: (c, a) => S88L10n.t('command-vid-clip-pick-tip', { value: String(((a.slot | 0) + 1)) }), on: (c, a) => (vid.ui().clip | 0) === (a.slot | 0),
    gen: (c, r) => ({ slot: rnd(r, 8) }), run: (c, a) => { const k = Host.clamp(a.slot | 0, 0, 7); vid.ui().clip = k; /** @type {any} */ (vid.ui()).libHand = vid.clips(c.s)[k] ? 0 : 1; } },
  { id: 'vid.clipFill', args: { slot: 'int' }, copyKeys: 'ls', icon: 'open', tip: (c, a) => S88L10n.t('command-vid-clip-fill-tip', { value: String(((a.slot | 0) + 1)) }), gen: (c, r) => ({ slot: rnd(r, 8) }),
    run: (c, a) => { const u = /** @type {any} */ (vid.ui()); u.clip = Host.clamp(a.slot | 0, 0, 7); u.libHand = 1; u.view = vid.VIEWS.indexOf('LIBRARY'); } },
  clipText('vid.clipName', 'name', S88L10n.t('ui-vid-vid-clip-name-label'), S88L10n.t('ui-vid-vid-clip-name-tip')),
  clipText('vid.clipNote', 'note', S88L10n.t('ui-vid-vid-clip-note-label'), S88L10n.t('ui-vid-vid-clip-note-tip')),
  clipText('vid.clipTitle', 'title', S88L10n.t('ui-vid-vid-clip-title-label'), S88L10n.t('ui-vid-vid-clip-title-tip')),
  clipText('vid.clipYear', 'year', S88L10n.t('ui-vid-vid-clip-year-label'), S88L10n.t('ui-vid-vid-clip-year-tip')),
  clipText('vid.clipCat', 'cat', S88L10n.t('ui-vid-vid-clip-cat-label'), S88L10n.t('ui-vid-vid-clip-cat-tip')),
  clipText('vid.clipLicence', 'licence', S88L10n.t('ui-vid-vid-clip-licence-label'), S88L10n.t('ui-vid-vid-clip-licence-tip')),
  // the library (43.16)
  { id: 'vid.libPick', args: { k: 'int' }, copyKeys: 'lt', noIcon: 'its picture', on: (c, a) => (vid.ui().lib | 0) === (a.k | 0),
    gen: (c, r) => { const n = vid.library().length; return n ? { k: rnd(r, n) } : null; }, run: (c, a) => { vid.ui().lib = Math.max(0, a.k | 0); } },
  libText('vid.libNote', 'note', S88L10n.t('ui-vid-vid-lib-note-label'), S88L10n.t('ui-vid-vid-lib-note-tip')),
  libText('vid.libName', 'name', S88L10n.t('ui-vid-vid-lib-name-label'), S88L10n.t('ui-vid-vid-lib-name-tip')),
  libText('vid.libTitle', 'title', S88L10n.t('ui-vid-vid-lib-title-label'), S88L10n.t('ui-vid-vid-lib-title-tip')),
  libText('vid.libYear', 'year', S88L10n.t('ui-vid-vid-lib-year-label'), S88L10n.t('ui-vid-vid-lib-year-tip')),
  libText('vid.libCat', 'item', S88L10n.t('ui-vid-vid-lib-cat-label'), S88L10n.t('ui-vid-vid-lib-cat-tip')),
  libText('vid.libLicence', 'licence', S88L10n.t('ui-vid-vid-lib-licence-label'), S88L10n.t('ui-vid-vid-lib-licence-tip')),
  { id: 'vid.libSlot', args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a choice', get: c => vid.libTarget(c.s),
    gen: (c, r) => ({ value: rnd(r, 8) }), run: (c, a) => { vid.ui().clip = Host.clamp(a.value | 0, 0, 7); /** @type {any} */ (vid.ui()).libHand = 1; } },
  { id: 'vid.libLen', args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a choice', get: () => (vid.ui().libN || 0) | 0,
    gen: (c, r) => ({ value: rnd(r, 5) }), run: (c, a) => { vid.ui().libN = Host.clamp(a.value | 0, 0, 4); } },
  { id: 'vid.libPut', args: {}, copyKeys: 'lw', icon: 'import', tip: c => S88L10n.t('command-vid-lib-put-tip', { value: String((vid.libTarget(c.s) + 1)) }),
    when: c => !!vid.library()[vid.ui().lib | 0], gen: () => ({}),
    run: c => { const f = vid.library()[vid.ui().lib | 0], slot = vid.libTarget(c.s); if (!f) return; vid.ui().clip = slot; /** @type {any} */ (vid.ui()).libHand = 0; vid.libPut(slot, f); } },
  // cues
  { id: 'vid.cueAdd', args: { bar: 'int?', ch: 'int?', do: 'str?', wipe: 'int?' }, copyKeys: 'lt', icon: 'plus', when: c => vid.cues(c.s).length < vid.MAX_CUES, gen: (c, r) => r() < 0.5 ? {} : { bar: rnd(r, 32), ch: rnd(r, 4), do: vid.CUE_DO[rnd(r, 4)] },
    // (given a bar and a channel, the TIMELINE's click: exactly that cue, then picked; else, playing: on the next bar, so
    // it shows at once; stopped, four bars after the last, or bar 2, so the channel is seen to come in)
    run: (c, a0) => { const a = /** @type {CommandArgs} */ (a0 || {});
      if (a.bar != null && a.ch != null) { const q = { bar: Host.clamp(a.bar | 0, 0, 999), ch: Host.clamp(a.ch | 0, 0, 3), do: vid.CUE_DO.includes(String(a.do)) && a.do !== 'WORDS' ? String(a.do) : 'WIPE IN', wipe: Host.clamp(a.wipe == null ? 0 : a.wipe | 0, 0, vid.WIPE_COUNT - 1), beats: 4 };
        const ops = vid.cueAddOps(c.s, q); vid.ui().cue = vid.cues(c.s).concat([/** @type {VidCue} */ (q)]).sort((x, y) => x.bar - y.bar || x.ch - y.ch).indexOf(/** @type {VidCue} */ (q)); return ops; }
      const l = vid.cues(c.s), last = l[l.length - 1], next = vid.playing() ? Math.floor(vid.pos() / 16) + 1 : -1;
      return vid.cueAddOps(c.s, last ? { bar: Math.min(999, next >= 0 ? next : last.bar + 4), ch: (last.ch + 1) % 4, do: 'WIPE IN', wipe: (last.wipe + 1) % vid.WIPE_COUNT } : { bar: Math.min(999, next >= 0 ? next : 1), ch: 1, do: 'WIPE IN', wipe: 0 }); } },
  { id: 'vid.cuePlay', needs: cueNeeds, args: { k: 'int' }, copyKeys: 'l', icon: 'play', tip: (c, a) => S88L10n.t('command-vid-cue-play-tip', { value: String(((a.k | 0) + 1)) }), gen: cueGen(() => ({})),
    run: (c, a) => { const q = vid.cues(c.s)[a.k | 0]; if (q) A.transport({ type: 'LOCATE', bar: Math.max(0, q.bar - 1) }); } },
  { id: 'vid.cueDel', needs: cueNeeds, args: { k: 'int' }, copyKeys: 'lt', icon: 'del', gen: cueGen(() => ({})), run: (c, a) => vid.cueDelOps(c.s, a.k | 0) },
  cueChoice('vid.cueCh', 'ch', S88L10n.t('ui-vid-vid-cue-ch-label'), ['1', '2', '3', '4'], S88L10n.t('ui-vid-vid-cue-ch-tip'), true),
  cueChoice('vid.cueBcol', 'bcol', S88L10n.t('ui-vid-vid-cue-bcol-label'), vid.BCOLS, S88L10n.t('ui-vid-vid-cue-bcol-tip'), true),
  { id: 'vid.cueRev', needs: cueNeeds, args: { k: 'int' }, copyKeys: 'lt', icon: 'flip', on: (c, a) => !!((vid.cues((c || C.ctx()).s)[a.k | 0] || {}).rev),
    gen: cueGen(() => ({})), run: (c, a) => vid.cueSetOps(c.s, a.k | 0, 'rev', (vid.cues(c.s)[a.k | 0] || {}).rev ? 0 : 1) },
  cueChoice('vid.cueDo', 'do', S88L10n.t('ui-vid-vid-cue-do-label'), vid.CUE_DO, S88L10n.t('ui-vid-vid-cue-do-tip')),
  // text on a cue: a WORDS cue gives its channel its words from its bar on. ADD WORDS with nothing given puts one after
  // the last (the first on bar 1), on the channel the last was on (the first: a WORDS channel, or the one picked);
  // given a bar, a channel and the words (a line of SPL: vid.cueWords bar=4 ch=1 value="CHORUS"), exactly that cue
  { id: 'vid.cueWords', args: { bar: 'int?', ch: 'int?', value: 'str?' }, copyKeys: 'lst', icon: 'plus',
    when: c => vid.cues(c.s).length < vid.MAX_CUES, gen: (c, r) => r() < 0.3 ? {} : { bar: rnd(r, 32), ch: rnd(r, 4), value: CUE_SAYS[rnd(r, CUE_SAYS.length)] },
    run: (c, a) => {
      const l = vid.cues(c.s).filter(q => q.do === 'WORDS'), last = l[l.length - 1], words = CH.find(i => vid.get(c.s, i, 'gen') === 'WORDS');
      const next = vid.playing() ? Math.floor(vid.pos() / 16) + 1 : last ? last.bar + 4 : 0;
      const bar = Host.clamp(a.bar == null ? next : a.bar | 0, 0, 999), ch = Host.clamp(a.ch == null ? (last ? last.ch : words != null ? words : vid.ui().sel | 0) : a.ch | 0, 0, 3);
      if (vid.get(c.s, ch, 'gen') !== 'WORDS') Host.say(S88L10n.t('ui-vid-channel-value-is-not-words-the-notice', { value: String((ch + 1)) }));
      return vid.cueWordsOps(c.s, bar, ch, String(a.value == null ? 'TITLE ' + (l.length + 1) : a.value).slice(0, 49)); } },
  { id: 'vid.cueText', needs: c => vid.cues(c.s).some(q => q.do === 'WORDS') ? null : ['vid.cueWords', {}], args: { k: 'int', value: 'str' }, copyKeys: 'lst', noIcon: 'text',
    get: (c, a) => (vid.cues(c.s)[a.k | 0] || {}).text || '',
    when: (c, a) => a.k == null ? vid.cues(c.s).some(q => q.do === 'WORDS') : (vid.cues(c.s)[a.k | 0] || {}).do === 'WORDS',
    gen: (c, r) => { const l = vid.cues(c.s).map((q, k) => q.do === 'WORDS' ? k : -1).filter(k => k >= 0); return l.length ? { k: l[rnd(r, l.length)], value: CUE_SAYS[rnd(r, CUE_SAYS.length)] } : null; },
    run: (c, a) => (vid.cues(c.s)[a.k | 0] || {}).do === 'WORDS' ? vid.cueSetOps(c.s, a.k | 0, 'text', String(a.value || '').slice(0, 49)) : [] },
  { id: 'vid.cueWipe', needs: cueNeeds, args: { k: 'int', value: 'int' }, copyKeys: 'l', noIcon: 'its icon', tip: (c, a) => a.value === -2 ? S88L10n.t('command-vid-cue-wipe-tip') : a.value != null ? S88L10n.t('command-vid-cue-wipe-tip-2', { value: String(vid.wipeName(a.value | 0)) }) : S88L10n.t('command-vid-cue-wipe-tip-3', { WIPE_COUNT: String(vid.WIPE_COUNT) }),
    get: (c, a) => (vid.cues(c.s)[a.k | 0] || {}).wipe | 0, gen: cueGen((c, r) => ({ value: rnd(r, vid.WIPE_COUNT) })),
    run: (c, a) => vid.cueSetOps(c.s, a.k | 0, 'wipe', a.value === -2 ? -2 : Host.clamp(a.value | 0, 0, vid.WIPE_COUNT - 1)) }, // (-2: the channel's own, 43.20)
  // (43.20) the designs a channel plays: its USER source's, an effect over what it draws, its own wipe (DESIGN makes them)
  { id: 'vid.prog', needs: c => !vid.pixDesigns(c.s, 'GEN').length ? ['design.open', { tool: 1, value: 0 }] : vid.get(c.s, 0, 'gen') !== 'USER' ? ['vid.gen', { ch: 0, value: vid.GENS.indexOf('USER') }] : null, args: { ch: 'int', value: 'int' }, copyKeys: 'lL', noIcon: 'a choice', tip: (c, a) => S88L10n.t('command-vid-prog-tip', { value: String(nth(a)) }),
    when: (c, a) => vid.get(c.s, a.ch | 0, 'gen') === 'USER' && vid.pixDesigns(c.s, 'GEN').length > 0, whyNot: () => S88L10n.t('command-vid-prog-why-1'),
    get: (c, a) => Math.max(0, vid.pixDesigns(c.s, 'GEN').findIndex(([k]) => k === vid.get(c.s, a.ch | 0, 'prog'))), opts: c => vid.pixDesigns(c.s, 'GEN').map(([, p]) => ({ label: p.name, tip: p.about || S88L10n.t('ui-vid-name-value-cycles-a-pixel-tip', { name: String(p.name), value: String(A.designCost(p)) }) })),
    gen: (c, r) => { const l = vid.pixDesigns(c.s, 'GEN'); return l.length ? { ch: rnd(r, 4), value: rnd(r, l.length) } : null; },
    run: (c, a) => { const l = vid.pixDesigns(c.s, 'GEN'), e = l[Host.clamp(a.value | 0, 0, l.length - 1)]; return e ? vid.ops(c.s, a.ch | 0, 'prog', e[0]) : []; } },
  { id: 'vid.fx', needs: c => vid.pixDesigns(c.s, 'FX').length ? null : ['design.open', { tool: 1, value: A.DESIGN_PIC_OWN.findIndex(o=>o.kind==='EFFECT') }], args: { ch: 'int', value: 'int' }, copyKeys: 'lL', noIcon: 'a choice', tip: (c, a) => S88L10n.t('command-vid-fx-tip', { value: String(nth(a)) }),
    when: c => vid.pixDesigns(c.s, 'FX').length > 0, whyNot: () => S88L10n.t('command-vid-fx-why-1'),
    get: (c, a) => 1 + vid.pixDesigns(c.s, 'FX').findIndex(([k]) => k === vid.get(c.s, a.ch | 0, 'fx')), opts: c => [{ label: S88L10n.t('ui-vid-none-label'), tip: S88L10n.t('ui-vid-show-the-layer-without-an-effect-tip') }].concat(vid.pixDesigns(c.s, 'FX').map(([, p]) => ({ label: p.name, tip: p.about || S88L10n.t('ui-vid-name-value-cycles-a-pixel-tip', { name: String(p.name), value: String(A.designCost(p)) }) }))),
    gen: (c, r) => { const l = vid.pixDesigns(c.s, 'FX'); return l.length ? { ch: rnd(r, 4), value: rnd(r, l.length + 1) } : null; },
    run: (c, a) => { const l = vid.pixDesigns(c.s, 'FX'), e = (a.value | 0) > 0 ? l[Math.min(l.length, a.value | 0) - 1] : null; return vid.ops(c.s, a.ch | 0, 'fx', e ? e[0] : -1); } },
  { id: 'vid.wprog', needs: c => vid.pixDesigns(c.s, 'WIPE').length ? null : ['design.open', { tool: 4, value: 0 }], args: { ch: 'int', value: 'int' }, copyKeys: 'ls', noIcon: 'a choice', tip: (c, a) => S88L10n.t('command-vid-wprog-tip', { value: String(nth(a)) }),
    when: c => vid.pixDesigns(c.s, 'WIPE').length > 0, whyNot: () => S88L10n.t('command-vid-wprog-why-1'),
    get: (c, a) => 1 + vid.pixDesigns(c.s, 'WIPE').findIndex(([k]) => k === vid.get(c.s, a.ch | 0, 'wprog')), opts: c => [{ label: S88L10n.t('ui-vid-none-label'), tip: S88L10n.t('ui-vid-a-cue-with-its-own-wipe-tip') }].concat(vid.pixDesigns(c.s, 'WIPE').map(([, p]) => ({ label: p.name, tip: p.about || p.name }))),
    gen: (c, r) => { const l = vid.pixDesigns(c.s, 'WIPE'); return l.length ? { ch: rnd(r, 4), value: rnd(r, l.length + 1) } : null; },
    run: (c, a) => { const l = vid.pixDesigns(c.s, 'WIPE'), e = (a.value | 0) > 0 ? l[Math.min(l.length, a.value | 0) - 1] : null; return vid.ops(c.s, a.ch | 0, 'wprog', e ? e[0] : -1); } },
  { id: 'vid.social', args: { format: 'str' }, label: (c, a) => String(a.format || 'OFF').toUpperCase(), noIcon: 'a format',
    copyKeys: 't',
    when: (c, a) => ['OFF', '16:9', '9:16', '1:1'].includes(String(a.format || '').toUpperCase()),
    on: (c, a) => (/** @type {any} */ (vid.ui()).social || 'OFF') === String(a.format || '').toUpperCase(),
    gen: () => ({ format: '9:16' }),
    run: (c, a) => {
      const f = String(a.format || 'OFF').toUpperCase();
      /** @type {any} */ (vid.ui()).social = f;
      Host.say(f === 'OFF' ? S88L10n.t('ui-vid-social-crop-guide-off-notice') : S88L10n.t('ui-vid-social-frame-value-notice', { value: String(f === '16:9' ? '16:9 YouTube' : f === '9:16' ? '9:16 Reels / Shorts' : '1:1 Square') }));
      if (f === '16:9' && !vid.of(c.s).wide) C.exec('vid.wide', { value: 1 });
      return [];
    } },
])));
A.vidParts = { vid, barField, rnd, CH, NV, chGen, nth, flip, choice, cueGen, cueChoice, NUMS, SLOTS, clipText, libText, slotName, selects, bind, CHCOL };
})();
