// VID opens on Sequence. Scenes hold the artwork, clips place it on layers,
// and each clip can have its own transformations and entrance.
// The chip renders the preview. Both displays share commands in app/vid.js.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, V = window.S88V, C = window.S88C, U = V.U;
const { vid, barField, rnd, CH, NV, chGen, nth, flip, choice, cueGen, cueChoice, NUMS, SLOTS, clipText, libText, slotName, selects, bind, CHCOL } = window.S88App.vidParts; // (os/app/vid.js)
// Both displays open the installed program with the channel's own settings.
V.backdropButton=(generator,clip)=>{
  const name='scenes/'+(generator+1);
  if (!window.S88App.splFind(name)) return null;
  return {cmd:'spl.open',args:{name,preview:true},label:'EDIT SCENE',icon:'studyCode',
    tip:clip?'Edit this picture for one clip or all linked clips.':'Edit the base picture in SPL for all linked clips.',
    click:()=>V.openPictureScript(name,undefined,clip)};
};
// Only offer the artwork in the editor. Paint and Motion may share an
// address, and an empty Motion scene does not yet own its slot.
V.editorPreview=(kind,touch=false)=>{
  const {paint,motion}=window.S88App, s=M.song, painting=kind==='PAINT';
  const slot=painting?paint.ui().slot:motion.scene(s)?.slot??-1;
  const owner=motion.slotScene(s,slot);
  const valid=painting ? !!paint.clip(s,slot) && owner<0 : owner>=0 && owner===motion.ui().scene;
  const args={slot}, ready=valid && C.can('vid.previewLoop',args);
  return {cmd:'vid.previewLoop',args,label:touch?'TRY CLIP':'TRY IN SEQUENCE',icon:touch?null:'filmMotion',
    primary:true,disabled:!ready,
    tip:ready?'Preview this picture on the ruler. Choose Place Scene to keep it.':
      valid?'Stop playback to preview this scene':owner>=0?'Another scene plays here. Choose a different slot.':
      painting?'Draw a picture first':'Add a shape first',
    click:()=>{
      if (!ready) return;
      if (touch) C.exec('lo.view',{page:'vid',v:'sequence'});
      C.exec('vid.previewLoop',args);
    }};
};
V.layerDefaults=paint=>CH.map(ch=>({label:'LAYER '+(ch+1),cmd:paint?'paint.air':'motion.air',args:{ch}}));
V.layerEye=(s,i)=>{
  const layer=vid.chan(s,i), block=vid.layerBlock(s,i), hidden=!!block || !layer.fader;
  return {cmd:'vid.visible',args:{ch:i,on:hidden?1:0},
      label:'',icon:hidden?'vidHide':'vidSolo',on:!hidden,col:layer.solo?'amber':'g12',ink:'ink',
      tip:hidden?(block?.cmd==='vid.solo'?'Join the solo layers':!layer.fader?'Show layer '+(i+1)+' at full opacity':'Show layer '+(i+1)):'Hide layer '+(i+1)+' and keep its opacity'};
};
// The strip and touch inspector share the artwork and the return address.
V.sequenceScene=(ch,k)=>{
  if (k==null) return null;
  const s=M.song, q=vid.cues(s)[k], generator=q?.generator;
  const select=()=>{ C.exec('vid.sel',{ch}); vid.ui().cue=k; };
  const saved=generator!=null && vid.of(s).generators?.[generator];
  if (saved && generator!=null) {
    const button=V.backdropButton(generator,q);
    return {label:saved.name,icon:vid.sceneBadge(saved).icon,edit:button && {...button,
      tip:'Edit '+saved.name+' for this clip or all linked clips.',
      click:()=>{ select(); button.click?.(); }}};
  }
  const layer=vid.chan(s,ch);
  const slot=q ? vid.cueSlot(s,q) : layer.gen==='CLIP'?layer.clip:-1;
  if (slot<0) return null;
  const choice=vid.sceneChoice(s,slot);
  if (!choice) return null;
  const index=window.S88App.motion.slotScene(s,slot);
  const view=choice.hint==='3D'?'SOLID':choice.hint;
  return {...choice,edit:{cmd:'vid.view',args:{value:vid.VIEWS.indexOf(view)},label:'EDIT SCENE',icon:'pencil',
    tip:'Edit '+choice.label+' on layer '+(ch+1)+'. Changes apply to every linked clip.',
    click:()=>{ select(); if (index<0) vid.openPainting(slot); else vid.openScene(ch,index,0); }}};
};
V.pixelScriptButton=(ch,key)=>{
  const link=window.S88App.pixelLink(ch,key);
  if (!link) return null;
  const {name,label}=link;
  return {cmd:'spl.open',args:{name},icon:'studyCode',label:'',
    tip:'Edit this '+label+' in Script',click:()=>V.openPictureScript(name)};
};
// Tiles and the channel's own design use the same audition on both screens.
V.wipeChoice = (k,id) => {
  const cmd = k == null ? 'vid.wipeTry' : 'vid.cueWipe';
  const args = k == null ? {value:id} : {k,value:id};
  return {cmd,args,tip:C.tipOf(cmd,args),click:()=>{
    if (k == null) vid.ui().tryW = id;
    else C.exec('vid.cueWipe',args);
    C.exec('vid.wipeTry',args);
  }};
};
V.wipeScriptButton = (id,ch) => {
  if (id === -2) return V.pixelScriptButton(ch,'wprog');
  const name = window.S88App.wipePath(id);
  if (!name) return null;
  return {cmd:'spl.open',args:{name,preview:true,ch},icon:'studyCode',
    tip:'Edit '+vid.wipeName(id)+' in Script on layer '+(ch+1),
    click:()=>V.openPictureScript(name,ch)};
};
// (MOVE: a channel moved whole is MOTION's CHANNEL, os/app/motion.js: moved, away from the middle, its size or facing you)
const moved = (/** @type {Song} */ s, /** @type {number} */ i) => { const MA = window.S88App.motion; return !!MA && MA.moved(s, i); };
// (its tab after MIX's: the sound's last page, then the picture's)
const page = { key: 'vid', name: 'VID', icon: 'pVid', tip: 'Make a picture, layer it over the music and time the transitions', draw };
{ const at = V.pages.findIndex(p => p.key === 'mix'); if (at >= 0) V.pages.splice(at + 1, 0, page); else V.add(page); }
 // (the picture and its channels are the song's, not a track's: no track list beside it)

 
// (VID's commands: the core's, os/app/vid.js)

// 3-view simplified video architecture (STAGE / CREATE / OUTPUT), mirroring NOTES / SOUND / MIX.
// Advanced tools (CHANNELS, CUES, WIPES, CLIPS, LIBRARY, PLAYLIST) stay one click away under MORE.
const TABS = ['TIMELINE', 'SOURCE', 'SETUP'];
const MORE_VIEWS = ['CHANNELS', 'CUES', 'WIPES', 'CLIPS', 'LIBRARY', 'BLOCKS'];
const TAB_LABEL = /** @type {Record<string,string>} */ ({ TIMELINE: 'STAGE', SOURCE: 'CREATE', SETUP: 'OUTPUT', BLOCKS: 'PLAYLIST' });
/** @param {Rect} r */
function draw(r) {
  const ui = vid.ui(), s = M.song, now = vid.VIEWS[ui.view];
  const editor=sceneEditors.find(([key])=>now===key);
  // The header (K.Shell / HIG 5): 3 primary views (STAGE · CREATE · OUTPUT); a view from MORE or an editor from
  // SCENES appends as an active 4th tab while open.
  const tab=(/** @type {string} */ key)=>{ const value=vid.VIEWS.indexOf(key); return {id:'vid.view.'+value,cmd:'vid.view',args:{value},label:TAB_LABEL[key] || vid.viewLabel(key),on:ui.view===value}; };
  const c = K.Shell(r, 'VID', 'pVid', {
    views:(TABS.includes(now)?TABS:TABS.concat([now])).map(tab),
    actions:[
      editor && /** @type {any} */ ({id:'vid.tryEditor',w:154,...V.editorPreview(editor[0])}),
      {id:'vid.scenes',cmd:'vid.scenes',label:'SCENES',menuW:264,menu:sceneMenu},
      {id:'vid.full',cmd:'vid.full',label:'FULL SCREEN',icon:'full'},
      {id:'vid.more',cmd:'vid.more',label:'MORE',icon:'more16',menuW:214,
        menu:()=>MORE_VIEWS.map(key=>({cmd:'vid.view',args:{value:vid.VIEWS.indexOf(key)},label:vid.viewLabel(key)}))}]});
  if (!vid.ready() && vid.state !== 'NONE') vid.load();
  // BLOCKS: the box picked shows on the picture while its view is up (on the air, the channel's own)
  vid.syncPreview();
  vid.pump(K.now());
  if (V.channel && V.channel.grab) V.channel.grab();
  if (ui.view === 11) { timelineView(c, s); return; } // (TIMELINE: the picture smaller, the song's bars across the page)
  if (ui.view === 8 && window.S88App.paint.ui().focus && V.paintCanvas) {
    const width = Math.min(c.w - 106, Math.floor((c.h - 10) * 1.6)), left = c.x + Math.floor((c.w - width) / 2);
    G.fill(c.x, c.y, c.w, c.h, 'g2');
    V.paintCanvas(left, c.y + 4, width, c.h - 10);
    K.button('paint.restore', c.x + 4, c.y + 4, left - c.x - 8, 18, { cmd: 'paint.focus', label: 'TOOLS', font: 'small', icon: null });
    return;
  }
  // ---- the picture, twice its size
  const px = c.x + 8, py = c.y + 2, pw = 640, ph = Math.round(640 * vid.H / vid.W); // (twice 320 x 200; WIDE in the same width)
  // (PAINT: the picture being painted in its place, 43.18: os/hires/pages/v-paint.js)
  const own = V.vidViews ? V.vidViews[vid.VIEWS[ui.view]] : null; // (MOTION, SOLID, 43.33: a view with a stage of its own in the picture's place, os/hires/pages/v-motion.js)
  if (ui.view === 8 && V.paintCanvas) V.paintCanvas(px, py, pw, Math.max(ph, 400));
  else if (own) own.canvas(px, py, pw, Math.max(ph, 400));
  else {
    G.fill(px - 2, py - 2, pw + 4, ph + 4, 'black');
    picture(px, py, pw, ph);
    K.region(px, py, pw, ph, { id: 'vid.pic', cmd: 'vid.sel', args: { ch: ui.sel }, tip: 'The picture, 320 by 200, all four layers mixed' });
  }
  { const uy = py + (ui.view === 8 || own ? Math.max(ph, 400) : ph) + 6; if (ui.view === 8 && V.paintFrames) V.paintFrames(px, uy, pw, c.y + c.h - uy - 4);
    else if (own) V.sceneStrip(px, uy, pw, c.y + c.h - uy - 4);
    else under(px, uy, pw, c.y + c.h - uy - 4); }
  // ---- the view, down the right
  const sx = px + pw + 12, sw = c.x + c.w - 6 - sx, top = c.y + 2, h = c.y + c.h - 4 - top;
  if (ui.view === 1) setup(sx, top, sw, h, s);
  else if (ui.view === 2) clips(sx, top, sw, h, s);
  else if (ui.view === 3) cues(sx, top, sw, h, s);
  else if (ui.view === 4) wipes(sx, top, sw, h, s);
  else if (ui.view === 5) blocks(sx, top, sw, h);
  else if (ui.view === 6) source(sx, top, sw, h, s);
  else if (ui.view === 7) library(sx, top, sw, h, s);
  else if (ui.view === 8 && V.paintPanel) V.paintPanel(sx, top, sw, h);
  else if (own) own.panel(sx, top, sw, h);
  else {
    const sh = 70;
    CH.forEach(i => strip(i, sx, top + i * (sh + 4), sw, sh, s, ui.sel === i));
    card(ui.sel, sx, top + 4 * (sh + 4) + 2, sw, h - (4 * (sh + 4) + 2), s);
  }
}
// ======================================================================= TIMELINE (2026-12-12)
// Sequence shows each layer against the song ruler. The clip body selects and
// previews, the dotted edges trim, and the amber tab sets the overlap in beats.
/** @param {Rect} c @param {Song} s */
function timelineView(c, s) {
  const drag=K.drag?.videoTrim;
  if (drag?.pan) {
    const by=K.edgeStep(drag.leftX,drag.rightX);
    if (by) {drag.pan(by);s=M.song;}
  }
  const ui = vid.ui(), px = c.x + 8, py = c.y + 2, pw = 320, ph = Math.round(320 * vid.H / vid.W);
  G.fill(px - 2, py - 2, pw + 4, ph + 4, 'black'); picture(px, py, pw, ph);
  K.region(px, py, pw, ph, { id: 'vid.pic', cmd: 'vid.sel', args: { ch: ui.sel }, tip: 'The picture, all four layers mixed' });
  const ex = px + pw + 12, ew = c.x + c.w - 6 - ex;
  const block = V.channel.st();
  if (block.on) {
    const boxes = V.channel.boxes(), top = py + ph + 12, width = c.w - 16;
    const cols = K.cols(px + 10, width - 20, [100, '2fr', '2fr', '2fr', 114], 8);
    G.fill(px, top, width, 24, 'g2');
    ['ITEM', 'SCENE', 'MUSIC', 'TRANSITION', 'LENGTH'].forEach((text, j) =>
      K.label('vid.tl.head' + j, cols[j][0], top + 12, cols[j][1], text, 'g12', 'small'));
    const rowH = Math.floor((c.y + c.h - top - 30) / 5);
    let item = /** @type {{i: number; loop: number} | null} */ ({ i: block.at, loop: block.loop });
    for (let n = 0; n < 5 && item && boxes[item.i]; ++n) {
      const i = item.i, b = boxes[i], y = top + 24 + n * rowH, id = 'vid.tl.block' + n;
      G.fill(px, y, width, rowH - 1, !n ? 'select' : K.isHover(id) ? 'white' : n % 2 ? 'g12' : 'g13');
      const title = b.kind === 'AD' ? V.channel.adOf(b).name : (b.scene?.name || b.bg) + (b.kind === 'NONE' ? '' : ' / ' + b.kind);
      const length = b.music === 'SILENCE' || !b.len || b.len === 'SECONDS' ? b.secs + ' SEC' : b.len === 'SONG' ? 'SONG' : b.bars + ' BARS';
      const cells = [(n ? '' : 'ON AIR  ') + (i + 1), title, b.music || 'YOUR SONG', b.wipe < 0 ? 'CUT' : vid.wipeName(b.wipe), length];
      cells.forEach((text, j) => K.elide(id + '.' + j, cols[j][0], y + rowH / 2, cols[j][1], text, n ? 'ink' : 'white', 'ui'));
      K.region(px, y, width, rowH - 1, { id, cmd: 'vid.boxPick', args: { n: i }, cursor: 'finger', tip: 'Edit item ' + (i + 1),
        click: () => { C.exec('vid.boxPick', { n: i }); C.exec('vid.view', { value: vid.VIEWS.indexOf('BLOCKS') }); } });
      item = window.S88App.blocksParts.nextOf(i, item.loop);
    }
    // (the panel after the list: a panel's controls are the ones drawn after it, K.boundsCheck)
    panel(ex, py - 2, ew, ph + 4, 'PLAYLIST ON AIR');
    const remaining = Math.max(0, Math.ceil((block.until - K.now()) / 1000));
    K.label('vid.tl.clock', ex + 12, py + 48, ew - 24, 'ITEM ' + (block.at + 1) + '   ' + remaining + ' SEC LEFT', 'ink', 'title');
    K.label('vid.tl.air', ex + 12, py + 76, ew - 24, 'Return to the song to see its sequence.', 'ink', 'ui');
    K.button('vid.tl.return', ex + 12, py + 100, 168, 24, { cmd: 'vid.blocksAir', label: 'RETURN TO SONG', primary: true });
    return;
  }
  // (the bars first, then the panel beside the picture: a panel's controls are the ones drawn after it, K.boundsCheck)
  const ty = py + ph + 10; timeline(c.x + 6, ty, c.w - 12, c.y + c.h - 4 - ty, s);
  const loop=vid.loopPreview();
  if (loop?.trial) clipTrial(ex,py-2,ew,ph+4,s,loop.trial);
  else if (loop?.scene) scenePreview(ex,py-2,ew,ph+4,s,loop.scene);
  else cueStrip(ex, py - 2, ew, ph + 4, s);
}
/** @param {number} x @param {number} y @param {number} w @param {number} h @param {Song} s @param {VidTrial} trial */
function clipTrial(x,y,w,h,s,trial) {
  const {k,value,before,next,page}=trial, {controls,pages,select,labels}=vid.trialPanel(trial);
  const item=vid.mangleItems(k)[value-1], args={k,value}, row=y+h-30;
  const settings=vid.clipSettings(s,before?vid.cues(s)[k]:next);
  panel(x,y,w,h,'MANGLE   ·   LAYER '+(next.ch+1)+'   BAR '+(next.bar+1),{own:CHCOL[next.ch]});
  const tabW=Math.min(142,Math.floor((w-214)/Math.max(1,pages)));
  const tabs=pages>1 ? pages*tabW : 0;
  if (tabs) for (let p=0;p<pages;p++) {
    K.button('vid.trial.page.'+p,x+w-10-tabs+p*tabW,y+34,tabW-3,18,{cmd:'menu.choose',
      label:G.fit(pages>3?labels[p].split(' / ')[0]:labels[p],tabW-15,'small'),font:'small',tip:'Adjust '+labels[p],on:page===p,click:()=>select(p)});
  }
  K.elide('vid.trial.name',x+10,y+44,w-20-tabs,before?'BEFORE   ·   '+item.label:item.label || '', 'ink','title');
  K.elide('vid.trial.tip',x+10,y+68,w-20,before?'The current clip, with its existing changes.':String(item.tip || ''),'ink','ui');
  const changes=settings?vid.mangleText({mangle:settings}):'AS SAVED';
  if (changes!==item.label) K.elide('vid.trial.settings',x+10,y+92,w-20,changes,'g5','small');
  const cw=Math.floor((w-26)/2);
  controls.forEach((control,i)=>{
    const id='vid.trial.'+control.key, left=x+10+i*(cw+6);
    if (control.opts) K.pick(id,left,row-28,cw,18,{...control,opts:control.opts,tip:control.label,cmd:'menu.choose'});
    else K.bar(id,left,row-28,cw,18,control);
  });
  K.menuButton('vid.trial.choose',x+10,row,158,18,{cmd:'vid.scenes',icon:item.icon,label:'TRY ANOTHER',menuW:176,cols:2,
    items:()=>K.groupRows(vid.mangleMenu(k))?.rows || []});
  K.button('vid.trial.compare',x+174,row,120,18,{cmd:'vid.previewLoop',args:{...args,before:before?0:1},label:before?'AFTER':'BEFORE',icon:null});
  K.button('vid.trial.cancel',x+w-232,row,104,18,{cmd:'vid.previewLoop',label:'CANCEL',icon:null});
  K.button('vid.trial.apply',x+w-122,row-3,112,24,{cmd:'vid.mangle',args:controls.length?{k,...trial.args}:args,label:'APPLY',primary:true,icon:item.icon});
}
V.chipPictures=()=>window.S88App.splPictureSources.map(({file,cost})=>{
  const name='pictures/'+file, info=window.S88App.splMetadata[name];
  const ch=vid.loopPreview()?.scene?.target?.ch??vid.ui().sel;
  return {label:(info.title||file).toUpperCase(),icon:info.icon||'pVid',hint:cost+' CYC/PX',tip:info.about,
    cmd:'spl.open',args:{name,preview:true,ch},act:()=>V.openPictureScript(name,ch)};
}).sort((a,b)=>a.label.localeCompare(b.label));
function openChipPictures() {
  const items=V.chipPictures();
  K.openMenu('vid.chipPictures',K.mouse.x,K.mouse.y,224,items,-1,i=>items[i]?.act(),2,'spl.open');
}
V.newTitle=()=>({label:'NEW TITLE',icon:'shText',cmd:'spl.open',args:{name:'pictures/title-card',preview:true},
  act:()=>V.openPictureScript('pictures/title-card')});
/** @returns {MenuItem[]} */
function newSceneMenu() {
  // Desktop menus execute cmd before act. Each editor needs the full action.
  return [...vid.newSceneMenu(),V.newTitle(),{label:'CHIP PICTURES',icon:'pVid',act:openChipPictures}].map(({label,icon,act})=>({label,icon,act}));
}
const sceneEditors=[['PAINT','PAINT','pencil'],['MOTION','MOTION','filmMotion'],['SOLID','3D','filmSolid']];
/** @returns {MenuItem[]} */
function sceneMenu() {
  const ma=window.S88App.motion, s=M.song, items=newSceneMenu();
  const preview=vid.ready() && !vid.playing() && !vid.override && !window.S88App.render?.job;
  if (preview) {
    items.push({...vid.backdrops[0],label:'NEW BACKDROP'});
  }
  items.push({sep:true,label:'RESUME EDITING'});
  for (const [key,label,icon] of sceneEditors)
    items.push({cmd:'vid.view',args:{value:vid.VIEWS.indexOf(key)},label,icon});
  const saved=items.length;
  items.push({sep:true,label:preview?'PREVIEW A SCENE':'OPEN A SCENE'});
  const finish=()=>items.length===saved+1 ? items.slice(0,saved) : items;
  if (preview) {
    items.push(...V.sceneItems(vid.previewScenes(s)));
    // Empty scenes have no image to preview. Keep their editors reachable.
    ma.scenes(s).forEach((/** @type {MotionScene|null} */ sc, /** @type {number} */ index)=>{
      if (sc && ma.slotScene(s,sc.slot)!==index)
        items.push({label:ma.sceneTitle(sc),hint:'EDIT',icon:'filmMotion',act:()=>vid.openScene(vid.ui().sel,index,0)});
    });
    return finish();
  }
  // During playback jump to an entrance without taking over the screen.
  const first=new Map();
  vid.cues(s).forEach((q,k)=>{
    if (q.generator!=null && q.generator>=0 && /IN$/.test(q.do) && !first.has(q.generator))
      first.set(q.generator,{ch:q.ch,k});
  });
  vid.of(s).generators?.forEach((sc,generator)=>{
    if (first.has(generator)) items.push({label:sc.name,...vid.sceneBadge(sc),cmd:'vid.findClip',args:first.get(generator)});
  });
  ma.scenes(s).forEach((/** @type {MotionScene|null} */ sc, /** @type {number} */ index)=>{
    if (!sc) return;
    const solid=sc.shapes.some(sh=>ma.core.isSolid(sh.kind));
    items.push({label:ma.sceneTitle(sc),hint:solid?'3D':'MOTION',icon:solid?'filmSolid':'filmMotion',
      act:()=>vid.openScene(vid.ui().sel,index,0)});
  });
  vid.clips(s).forEach((clip,k)=>{
    if (clip) items.push({label:clip.name || 'PICTURE '+(k+1),hint:'PAINT',icon:'pencil',
      act:()=>vid.openPainting(k)});
  });
  return finish();
}
/** @param {number} x @param {number} y @param {number} w @param {number} h @param {Song} s @param {VidPreviewScene} scene */
function scenePreview(x,y,w,h,s,scene) {
  const {target,...source}=scene, slot=scene.slot??-1, {generator}=scene;
  if (!target) return;
  const saved=vid.of(s).generators?.[generator??-1], choice=vid.sceneChoice(s,slot);
  const ma=window.S88App.motion, index=ma.slotScene(s,slot);
  const {ch,bar}=target, args={...source,ch,bar}, uses=vid.appearances(s,slot,generator);
  const name=scene.backdrop || saved?.name || choice?.label || 'SCENE';
  panel(x,y,w,h,'PREVIEW  ·  '+(scene.backdrop?'BACKDROP':saved?vid.sceneBadge(saved).hint:choice?.hint || ''),{own:CHCOL[target.ch],right:26});
  K.button('vid.try.close',x+w-23,y+1,22,18,{cmd:'vid.previewLoop',icon:'windowClose',label:'',tip:'Return to the sequence'});
  const edit=saved && generator!=null ? V.backdropButton(generator) : null;
  K.elide('vid.try.title',x+10,y+46,w-(edit?296:160),name,'ink','title');
  if (edit) K.button('vid.try.script',x+w-270,y+37,130,18,edit);
  const preset=scene.backdrop && window.S88App.splBackdrops.find(p=>p.name===scene.backdrop);
  if (preset) {
    const name='backdrops/'+preset.file;
    K.button('vid.try.script',x+w-132,y+37,120,18,{cmd:'spl.open',args:{name,preview:true},label:'EDIT IN SPL',
      icon:'studyCode',tip:'Adjust the picture in Script. Run saves a new scene.',click:()=>V.openPictureScript(name)});
  } else linkedClips(s,slot,x+w-132,y+37,-2,generator);
  K.label('vid.try.uses',x+10,y+72,w-20,scene.backdrop?'Try another backdrop. Placing one saves it in Scenes.':uses.length?'Choose the clip count to find this scene in the sequence.':'This scene is saved. It has no clips in the sequence.','ink','ui');
  const variation=saved?.variation || vid.variation(s,slot);
  if (variation) K.elide('vid.try.mix',x+10,y+94,w-20,vid.mangleText({mangle:variation}),'g5','small');
  const mix=!!vid.loopPreview()?.mix;
  K.button('vid.try.inMix',x+10,y+h-73,104,18,{cmd:'vid.previewMix',label:'IN MIX',on:mix});
  const hidden=vid.layerBlock(s,ch);
  const hint=mix ? hidden?'Layer '+(ch+1)+(hidden.cmd==='vid.mute'?' is muted.':' is hidden by Solo.'):'Showing the proposed cut with the other layers.' :
    'See the scene alone. Turn on In Mix to check it against the other layers.';
  K.elide('vid.try.tip',x+124,y+h-64,w-134,hint,'ink','ui');
  const row=y+h-34;
  K.pick('vid.try.layer',x+10,row,116,18,{label:'LAYER',lw:50,opts:['1','2','3','4'],get:()=>target.ch,set:v=>{target.ch=v;}});
  K.field('vid.try.bar',x+132,row,104,18,{label:'BAR',lw:32,min:1,max:1000,get:()=>target.bar+1,set:v=>{target.bar=v-1;}});
  K.button('vid.try.place',x+244,row-3,162,24,{cmd:'vid.place',args,primary:true,icon:'vidPlace',
    label:vid.placement(s,ch,bar).label});
  if (scene.backdrop) K.menuButton('vid.try.choose',x+416,row,178,18,{cmd:'vid.scenes',label:'TRY ANOTHER',menuW:196,cols:2,
    items:()=>vid.backdrops,tip:'Preview another backdrop at this layer and bar'});
  else if (saved) K.button('vid.try.copy',x+416,row,178,18,{cmd:'vid.layer',args:{...source,ch},label:(saved.variation?'COPY BASE TO ':'COPY TO LAYER ')+(ch+1),icon:'dup',
    tip:'Copy the base settings. Use Place Scene to include the saved variation.'});
  else K.button('vid.try.edit',x+416,row,154,18,{cmd:'vid.view',args:{value:vid.VIEWS.indexOf(index<0?'PAINT':'MOTION')},label:'EDIT SCENE',icon:'pencil',
    click:()=>vid.editPreview(scene)});
}
/** @param {number} x @param {number} y @param {number} w @param {number} h @param {Song} s */
function timeline(x, y, w, h, s) {
  const ui = vid.ui(), LW = 118, gx = x + LW, gw = w - LW, cuesL = vid.cues(s);
  const loop=vid.loopPreview(), meter=vid.meter(), destination=loop?.scene?.target;
  const selected=destination?.ch ?? cuesL[ui.cue]?.ch ?? ui.sel;

  const budget=meter?.budget || 1, cost=loop?.peak || meter?.cost || 0;
  const loads=destination?[]:(loop?.layers.length?loop.layers:meter?.layers || []).map(n=>Math.round(n*100/budget));
  const over=cost>budget;
  const detail=loads.map((v,i)=>'Layer '+(i+1)+' '+v+'%').join('   ');
  const starts = /** @type {number[]} */ ([]); let songEnd = 0; s.sections.forEach(q => { starts.push(songEnd); songEnd += q.bars * (q.repeat || 1); });
  // Hold the ruler still while an edit changes the last bar.
  const trim = /** @type {any} */ (K.drag)?.videoTrim;
  const end = trim?.end ?? Math.max(8, songEnd + (ui.scoreBars ? 8 : 0), ...cuesL.map(q => q.bar + (q.join?Math.max(2,q.beats/4):2)));
  const bars=ui.timeBars ?? ui.scoreBars;
  const bw = trim?.bw ?? (bars ? gw / bars : Math.max(6, gw / end)), vis = gw / bw;
  const b0 = ui.timelineStart = Host.clamp(ui.timelineStart || 0, 0, Math.max(0, end - vis)), bx = (/** @type {number} */ b) => gx + (b - b0) * bw;
  G.fill(x, y, w, h, 'g2'); G.frame(x - 1, y - 1, w + 2, h + 2, 'black');
  // the ruler and the sections
  const rh = 14, sh = 20, room = h - rh - sh - 34;
  const trackH = ui.showMusic ? Math.min(16, Math.max(0, Math.floor((room - 4 * 24) / s.tracks.length))) : 0;
  const scoreH = trackH * s.tracks.length, rowH = Math.min(48, Math.floor((room - scoreH) / 4));
  G.fill(x, y, w, rh, 'g3');
  const preview = destination ? destination.bar*16 : vid.previewStep();
  const cursor=preview ?? (vid.playing()?vid.pos():0);
  const focus=ui.cue>=0 ? ui.cue : vid.entranceAt(s,selected,cursor);
  const linked=loop || focus==null ? null : vid.linkedBars(s,selected,focus);
  if (preview == null) K.label('vid.tl.rulerLabel', x + 6, y + rh / 2, LW - 10, 'DRAG TO PREVIEW', 'g11', 'small');
  else {
    K.button('vid.tl.from', x, y, LW - 22, rh, { cmd: 'arrange.locate', args: { bar: Math.floor(preview / 16) },
      label: 'BAR ' + (1 + Math.floor(preview / 16)), icon:'play', font: 'small' });
    K.button('vid.tl.resume', gx - 20, y, 18, rh, { cmd:'vid.scrub', args:{step:-1}, label:'', icon:'windowClose',
      tip:'Leave the ruler and resume live video' });
  }
  const scrub = (/** @type {number} */ mx) => {
    if (destination) { destination.bar=Host.clamp(Math.floor((mx-gx)/bw+b0),0,Math.min(999,end-1)); return; }
    ui.cue=-1; C.exec('vid.scrub', { step: Host.clamp(Math.round(((mx - gx) / bw + b0) * 16), 0, Math.max(0, end * 16 - 1)) }); };
  K.region(gx, y, gw, rh + sh, { id: 'vid.tl.ruler', videoRuler:{first:b0,unit:bw}, tip:destination?'Choose a bar for this scene':'Drag to preview. Choose Scene at Bar to place a picture here.', cmd: 'vid.scrub', args: { step: 0 }, cursor: 'finger', down: scrub, move: scrub });
  G.clip(gx, y, gw, h);
  const target=window.S88App.help.guideBar();
  const numberWidth=G.tw(String(Math.ceil(b0+vis)+1),'small')+6;
  const interval=bw>=numberWidth ? 1 : 2*bw>=numberWidth ? 2 : 4;
  for (let b=Math.floor(b0); b<=b0+vis; ++b) {
    const xx=Math.round(bx(b)), highlight=b+1===target;
    if (highlight) G.fill(xx,y,Math.round(bx(b+1))-xx,rh,'amber');
    if (b%interval===0 || highlight) {
      G.fill(xx,y+2,1,rh-2,'g8');
      K.elide('vid.tl.bar'+b,xx+3,y+rh/2,numberWidth,String(b+1),highlight?'ink':'g11','small');
    } else G.fill(xx,y+rh-4,1,4,'g6');
  }
  s.sections.forEach((q, k) => { const sc = /** @type {Partial<Scene>} */ (window.S88Edits.sceneOf(s, k) || {}), col = sc.color && G.C[sc.color] ? sc.color : 'select', xx = bx(starts[k]) + 1, ww = q.bars * (q.repeat || 1) * bw - 2;
    G.fill(xx, y + rh + 2, ww, sh - 4, /** @type {Colour} */ (col)); G.frame(xx, y + rh + 2, ww, sh - 4, 'black');
    if (ww > 24) K.elide('vid.tl.sec' + k, xx + 4, y + rh + sh / 2, ww - 8, String(sc.name || ''), 'ink', 'small');
    if (q.transition) { const ex = bx(starts[k] + q.bars * (q.repeat || 1)) - 3; G.fill(ex - 6, y + rh + 4, 6, sh - 8, 'amber'); } });
  G.unclip();
  if (ui.scoreBars) K.button('vid.tl.score', x, y + rh + 1, LW - 2, sh - 2, { cmd: 'go.arrange', label: 'ARRANGE', font: 'small' });
  else K.label('vid.tl.sections', x + 6, y + rh + sh / 2, LW - 10, 'SECTIONS', 'g11', 'small');
  // The score is a read-only reference. Both grids use the same bar scale and clock.
  const top = y + rh + sh + 2, r0 = top + scoreH;
  if (trackH) {
    const E = window.S88Edits, scenes = s.sections.map((_, k) => E.sceneOf(s, k));
    s.tracks.forEach((t, i) => {
      const ty = top + i * trackH, col = G.TRACK[i % 8];
      G.fill(x + 3, ty, 3, trackH - 1, col);
      if (trackH >= 10) K.elide('vid.tl.track' + i, x + 10, ty + trackH / 2, LW - 14, t.name, 'white', 'small');
      G.clip(gx, ty, gw, trackH);
      G.fill(gx, ty, gw, trackH - 1, 'well');
      const span = (/** @type {number} */ bar, /** @type {number} */ len) => {
        G.fill(bx(bar), ty + 1, Math.max(1, bw * len - 1), trackH - 3, col);
      };
      if (t.mode === 4) {
        for (const q of t.clips || []) span((q.at || 0) / 16, V.clipSteps(q, s.bpm || 120) / 16);
      } else {
        s.sections.forEach((q, k) => {
          const p = t.patterns[scenes[k]?.pats[i] ?? -1];
          if (p && (p.notes.length || p.subs?.length || p.mangles?.length || p.lanes?.length)) span(starts[k], q.bars * (q.repeat || 1));
        });
      }
      G.unclip();
    });
  }
  CH.forEach(i => {
    const ry=r0+i*(rowH+2);
    const ma=window.S88App.motion, entrance=vid.entranceAt(s,i,cursor);
    const current=V.sequenceScene(i,entrance);
    const select = { ch: i };
    const layer=vid.chan(s,i), eye=V.layerEye(s,i), hidden=!eye.on;
    const buttonY=Math.round(ry+(rowH-18)/2);
    G.fill(x, ry, LW - 2, rowH, selected===i?'g5':'g3');
    G.fill(x + 3, ry + 3, 18, rowH - 6, CHCOL[i]);
    if (selected===i) G.frame(x+2,ry+2,20,rowH-4,'white');
    K.button('vid.tl.visible'+i,x+24,buttonY,20,18,eye);
    if (over && loads[i]) G.fill(x+3,ry+rowH-3,Math.min(LW-6,(LW-6)*loads[i]/100),2,'amber');
    K.label('vid.tl.n' + i, x + 3, ry + rowH / 2, 18, String(i + 1), 'white', 'ui', 'center');
    K.region(x, ry, 23, rowH, { id: 'vid.tl.ch' + i, cmd: 'vid.sel', args: select, tip: 'Mix layer ' + (i + 1)+(loads.length?'   '+loads[i]+'% of the chip budget':''), click: () => { if (destination) destination.ch=i; else { C.exec('vid.sel', select); ui.cue = -1; } } });
    if (current?.edit && !destination) {
      K.button('vid.tl.edit'+i,x+46,buttonY,LW-50,18,{...current.edit,
        label:G.fit(current.label,LW-58,'small'),icon:null,font:'small'});
    } else {
      const label=entrance==null?'GAP':current?.label || vid.pictureLabel(s,layer);
      K.elide('vid.tl.g'+i,x+48,ry+rowH/2,LW-52,label,selected===i?'white':'g11','small');
      K.region(x+46,ry,LW-50,rowH,{id:'vid.tl.gen'+i,cmd:'vid.sel',args:select,
        tip:'Select layer '+(i+1)+'   '+label,
        click:()=>{ if (destination) destination.ch=i; else { C.exec('vid.sel',select); ui.cue=-1; } }});
    }
    G.fill(gx, ry, gw, rowH, 'g1');
    G.clip(gx, ry, gw, rowH);
    const picture = cuesL.map((q,k)=>({q,k})).filter(({q})=>q.ch===i && q.do!=='WORDS');
    const spans = vid.spans(s,i,end);
    for (const [a, b] of spans) {
      if (b<=b0 || a>=b0+vis) continue;
      const c=vid.pictureAt(s,i,a*16), gen=c.gen, slot=c.clip;
      const index=gen==='CLIP'?ma.slotScene(s,slot):-1;
      const scene=index<0?null:ma.scene(s,index);
      const xa = bx(a), xb = bx(b);
      G.fill(xa, ry + 4, xb - xa, rowH - 8, hidden?'g3':/** @type {Colour} */ (CHCOL[i] + 'd'));
      G.fill(xa, ry + 4, xb - xa, 2, CHCOL[i]);
      const picked=cuesL[ui.cue];
      if (!loop && picked?.ch===i && picked.bar===a && /IN$/.test(picked.do))
        G.frame(xa,ry+3,xb-xa,rowH-6,'white');
      const shared=linked?.[i].has(a);
      if (shared) G.fill(xa+1,ry+rowH-4,Math.max(1,xb-xa-2),2,'white');
      // The chip times animation from the song start. A wipe reveals it mid-cycle.
      if (scene) {
        const bars = ma.core.len(scene) / 16;
        for (let bar = Math.max(1, Math.ceil(Math.max(a, b0) / bars)) * bars; bar < Math.min(b, b0 + vis); bar += bars) {
          if (!scene.loop && bar > bars) break;
          G.fill(bx(bar), ry + rowH - 10, 1, 6, 'white');
        }
      }
      if (gen === 'CLIP' || c.name || gen==='USER') {
        const clip = vid.clips(s)[slot];
        const text = c.name ? String(c.name) : gen==='USER' ? vid.pictureLabel(s,c) : scene ? ma.sceneTitle(scene) + '   ' + scene.bars + (scene.bars === 1 ? ' BAR' : ' BARS') + (scene.loop ? '   LOOP' : '   HOLD') : clip?.name || 'EMPTY SLOT ' + (slot + 1);
        const fadeIn = picture.find(({q})=>(q.join || q.do==='WIPE IN') && q.bar===a)?.q;
        const fadeOut = picture.find(({q})=>q.do==='WIPE OUT' && q.bar+(q.beats||4)/4===b)?.q;
        const left = Math.max(gx+4,xa+18,fadeIn ? bx(a+Math.min((fadeIn.beats||4)/4,b-a))+12 : xa);
        const right = Math.min(gx+gw-4,xb-18,fadeOut ? bx(fadeOut.bar)-6 : xb);
        const badge=shared && right-left>=46 ? 16 : 0;
        if (badge) G.icon('link',left,ry+rowH/2-6,'white');
        if (right-left>=24) K.elide('vid.tl.clip'+i+'.'+a,left+badge,ry+rowH/2,right-left-badge,(c.variation?'* ':'')+text,'white','ui');
      }
    }
    cuesL.forEach((q, k) => { if (q.ch !== i) return; const xx = Math.round(bx(q.bar)), sel = (ui.cue | 0) === k;
      if (q.do === 'WORDS') { const t = String(q.text || '…'), tw = Math.ceil(G.tw(t, 'small')) + 6; G.fill(xx, ry + rowH - 14, tw, 12, sel ? 'white' : 'ink'); K.elide('vid.tl.words' + k, xx + 3, ry + rowH - 8, tw, t, sel ? 'ink' : 'white', 'small'); return; }
      if (q.bar+16<b0 || q.bar>b0+vis) return;
      const joined=q.join && /IN$/.test(q.do) && vid.joinLimit(s,q);
      const wipe = joined || /^WIPE/.test(q.do), wd = wipe ? Math.max(3, Math.min(joined || 64,q.beats || 4) / 4 * bw) : 2, isIn = /IN$/.test(q.do);
      if (wipe) { G.alpha(0.85); G.fillPoly(isIn ? [[xx, ry + rowH - 4], [xx + wd, ry + 4], [xx + wd, ry + rowH - 4]] : [[xx, ry + 4], [xx + wd, ry + rowH - 4], [xx, ry + rowH - 4]], 'amber'); G.alpha(1);
        if (joined) G.fillPoly([[xx,ry+4],[xx+wd,ry+rowH-4],[xx,ry+rowH-4]],'g5');
        const ic = q.do==='CUT IN'?null:vid.icon(q.wipe | 0); if (ic && rowH >= 30 && wd>=26) G.image(ic, xx + 2, ry + 3, 24, 15); }
      else G.fill(xx - 1, ry + 2, 3, rowH - 4, isIn ? 'white' : 'black');
      if (sel) G.frame(xx - 3, ry + 1, wd + 6, rowH - 2, 'white');
    });
    if (destination?.ch===i) {
      const from=destination.bar, left=bx(from);
      const {blocked,until=end}=vid.placement(s,i,from);
      if (blocked) G.frame(left,ry+1,Math.max(3,bw),rowH-2,'rec');
      else {
        G.frame(left,ry+1,Math.max(3,bx(until)-left),rowH-2,'white');
        G.fill(left,ry+1,Math.min(4,bw),rowH-2,'white');
      }
    }
    G.unclip();
    if (destination) {
      const aim=(/** @type {number} */ mx)=>{ destination.ch=i; scrub(mx); };
      K.region(gx,ry,gw,rowH,{id:'vid.tl.row'+i,cursor:'finger',cmds:['vid.sel','vid.scrub'],
        tip:'Try the scene on this layer and bar. Place it to keep the change.',
        down:aim,move:aim,wheel:d=>{ui.timelineStart=b0+d*2;}});
      return;
    }
    // Seek inside the clip without making an edit. Empty space leaves the
    // layer selected so Scene at Bar can place a picture in the gap.
    const selectAt=(/** @type {number} */ mx)=>{
      const step=Host.clamp(Math.floor(((mx-gx)/bw+b0)*16),0,Math.min(15999,end*16-1));
      const k=vid.cueNow(s,step)[i], q=cuesL[k];
      ui.cue=q && (/IN$/.test(q.do) || (q.do==='WIPE OUT' && step<q.bar*16+q.beats*4)) ? k : -1;
      if (!vid.playing()) C.exec('vid.scrub',{step});
    };
    // Keep a clip's entrance selected when its right edge is also the
    // next clip's entrance. The moving cue can change index past captions.
    /** @param {number} k @param {number} bar @param {boolean} [left] @param {number} [start] */
    function beginTrim(k,bar,left,start) {
      const d=/** @type {any} */ (K.drag);
      const owner=start==null ? undefined : picture.find(({q})=>q.bar===start && /IN$/.test(q.do))?.k;
      ui.cue=owner ?? k;
      if (!d) return;
      const words=cuesL[k]?.do==='WORDS';
      const before=words ? -1 : picture.filter(({q})=>q.bar<bar).at(-1)?.q.bar ?? -1;
      const after=words ? 1000 : picture.find(({q})=>q.bar>bar)?.q.bar ?? 1000;
      const grab=d.videoTrim={end,k,bar,lo:before+1,hi:after-1,left,owner,start,
        bw,shift:0,leftX:gx,rightX:gx+gw,pan:(/** @type {number} */ by)=>{
          if (by<0 && (ui.timelineStart??0)<1) return;
          const current=vid.cues(M.song)[grab.k]?.bar ?? bar;
          if (by>0 ? current>=grab.hi : current<=grab.lo) return;
          grab.shift+=by;
          ui.timelineStart=(ui.timelineStart??0)+by;
          grab.end=Math.max(grab.end,Math.ceil(ui.timelineStart+vis));
          moveEdge(d.lx);
        }};
    }
    const cueNear = (/** @type {number} */ mx) => {
      let closest = -1, distance = Math.min(9,bw/3);
      cuesL.forEach((q,k) => {
        const dx = Math.abs(bx(q.bar)-mx);
        if (q.ch === i && (dx < distance || (dx===distance && cuesL[closest]?.do==='WORDS' && q.do!=='WORDS'))) {
          closest = k; distance = dx;
        }
      });
      return closest;
    };
    K.region(gx, ry, gw, rowH, { id: 'vid.tl.row' + i, cursor: 'finger', cmds: ['vid.scrub', 'vid.cueBar', 'vid.sel'], tip: 'Layer ' + (i + 1) + ': click a clip to select, drag inside to preview or an end to trim',
      wheel: d => { ui.timelineStart = b0 + d * 2; },
      down: mx => {
        const k = cueNear(mx);
        C.exec('vid.sel',{ch:i});
        if (k >= 0) {
          beginTrim(k,cuesL[k].bar);
          return;
        }
        selectAt(mx);
      },
      move:mx=>{
        if (/** @type {any} */ (K.drag)?.videoTrim) moveEdge(mx);
        else selectAt(mx);
      } });
    // Give the visible ends their own targets. A wipe-out ends after its
    // cue, so measure the drag relative to the grab, never the cue start.
    spans.forEach(([a,b],j) => {
      if (b<=a) return;
      for (const left of [true,false]) {
        const edge = left ? a : b, xx = Math.round(bx(edge));
        if (xx<gx || xx>gx+gw) continue;
        const hit = picture.find(({q})=>left ? /IN$/.test(q.do) && q.bar===a
          : /OUT$/.test(q.do) && q.bar+(q.do==='WIPE OUT' ? (q.beats||4)/4 : 0)===b)
          ?? (!left ? picture.find(({q})=>/IN$/.test(q.do) && q.bar===b) : undefined);
        const bar = hit?.q.bar ?? edge;
        // Reserve the centre for selection and scrubbing even at Fit.
        // Never let one clip's target cover its neighbour's handle.
        const room=Math.floor((Math.round(bx(b))-Math.round(bx(a))-2)/2);
        const grip=Math.min(12,room);
        if (grip<2) continue;
        const x0=left ? xx : xx-grip, cy=Math.round(ry+rowH/2);
        const picked=cuesL[ui.cue];
        const active=picked?.ch===i && (/IN$/.test(picked.do) ? picked.bar===a : hit?.k===ui.cue);
        const colour=active ? 'amber' : 'g12';
        if (grip>=7) {
          G.fill(x0,cy-8,grip,16,'ink');
          G.fill(x0+1,cy-7,grip-2,14,colour);
          for (const dy of [-4,0,4]) G.fill(x0+Math.floor(grip/2)-1,cy+dy-1,2,2,'ink');
        } else G.fill(x0,cy-6,grip,12,colour);
        const shared=left ? spans[j-1]?.[1]===a : spans[j+1]?.[0]===b;
        const pad=shared ? 0 : Math.min(5,Math.floor(bw/3)), inset=Math.min(3,room-grip);
        const hx=Math.max(gx,x0-(left?pad:inset)), right=Math.min(gx+gw,x0+grip+(left?inset:pad));
        if (right<=hx) continue;
        K.region(hx,ry+2,right-hx,rowH-4,{id:'vid.tl.trim'+i+'.'+j+(left?'.in':'.out'),float:true,cursor:'ew',
          trimEdge:left?undefined:{ch:i,start:a,unit:bw},
          cmds:['vid.cueBar','vid.cueAdd','vid.sel'],tip:'Drag to change the '+(left?'start':'end')+' by bars. Hold at the edge to scroll.',
          down: () => {
            C.exec('vid.sel',{ch:i});
            beginTrim(hit?.k ?? -1,bar,left,left ? undefined : a);
          },move:moveEdge,click:(mx,my,d)=>{
            if (!d?.moved) selectAt(Host.clamp(mx,bx(a),bx(b)-1));
          }});
      }
    });
    // Keep the dotted trim grips. The amber tab above a shared edge
    // extends the earlier clip into its neighbour in whole beats.
    picture.forEach(({q,k},n)=>{
      if (!n || !/IN$/.test(q.do) || !/IN$/.test(picture[n-1].q.do) ||
          q.bar>b0+vis || q.bar+16<b0 || bw<12) return;
      const limit=vid.joinLimit(s,q);
      if (!limit) return;
      const beats=q.join?Math.min(limit,q.beats):0;
      const at=Math.round(bx(q.bar+beats/4));
      if (at<gx || at>gx+gw) return;
      const width=Math.min(16,Math.floor(bw));
      const left=Math.max(gx,Math.min(gx+gw-width,at-Math.floor(width/2))), mid=left+Math.floor(width/2);
      G.fill(left,ry,width,10,'ink'); G.fill(left+1,ry+1,width-2,8,'amber');
      G.fillPoly([[mid-3,ry+2],[mid+3,ry+5],[mid-3,ry+8]],'ink');
      K.region(left,ry,width,Math.min(13,rowH/2),{id:'vid.tl.join'+k,float:true,cursor:'ew',
        cmds:['vid.join','vid.sel'],tip:'Drag right to dissolve. Choose Wipe in the clip controls. Drag back to cut.',
        down:()=>{
          C.exec('vid.sel',{ch:i}); ui.cue=k;
          const d=/** @type {any} */ (K.drag);
          if (d) d.videoTrim={end,k,join:true,beats,limit,mode:q.do==='WIPE IN'?2:1};
        },move:mx=>{
          const d=/** @type {any} */ (K.drag), g=d?.videoTrim;
          if (!g?.join || !d.moved) return;
          const length=Host.clamp(g.beats+Math.round(4*(mx-d.x0)/bw),0,g.limit);
          const current=vid.cues(M.song)[g.k];
          if (length===(current.join?current.beats:0)) return;
          C.exec('vid.join',{k:g.k,value:length?g.mode:0,beats:length || 4},{merge:'tl.join:'+d.t0});
        }});
    });
    /** @param {number} mx */
    function moveEdge(mx) {
      const d=/** @type {any} */ (K.drag), grab=d?.videoTrim;
      if (!grab || !d.moved) return;
      const value=Host.clamp(grab.bar+grab.shift+Math.round((mx-d.x0)/bw),grab.lo,grab.hi);
      const merge='tl.move:'+d.t0;
      if (grab.k<0) {
        if (value===grab.bar || !C.when('vid.cueAdd',{})) return;
        C.exec('vid.cueAdd',{bar:value,ch:i,do:grab.left?'CUT IN':'CUT OUT'},{merge});
        grab.k=ui.cue;
      } else {
        const q=vid.cues(M.song)[grab.k];
        if (!q || q.bar===value) return;
        C.exec('vid.cueBar',{k:grab.k,value},{merge});
        grab.k=vid.cues(M.song).findIndex(x=>x.ch===i && x.bar===value && x.do===q.do && x.wipe===q.wipe);
      }
      ui.cue=grab.owner ?? grab.k;
    }
  });
  // under the rows: how to use it, and the bars' scroll
  const fy = r0 + 4 * (rowH + 2) + 4;
  if (preview != null || vid.playing()) {
    const ph = Math.round(bx((preview ?? vid.pos()) / 16));
    if (ph >= gx && ph < gx + gw) G.fill(ph, y, 1, fy - y - 6, preview == null ? 'rec' : 'white');
  }
  K.button('vid.tl.music', x + 2, fy, LW - 6, 18, { cmd: 'vid.showMusic', label: 'MUSIC' });
  const args={ch:selected}, opacity=bind('vid.fader',args);
  K.label('vid.tl.selected',gx,fy+9,66,'LAYER '+(selected+1),CHCOL[selected],'ui','center');
  K.button('vid.tl.solo',gx+68,fy,56,18,{cmd:'vid.solo',args,label:'SOLO',icon:null,col:'amber',ink:'ink'});
  K.bar('vid.tl.opacity',gx+128,fy,162,18,{...opacity,label:'OPACITY',set:K.onChange(opacity),col:CHCOL[selected]}); // (the layer's colour: there is no panel here to give it)
  const zoomX=x+w-84, loopX=zoomX-122, infoX=gx+298, infoW=loopX-infoX-6;
  const progress=loop && loop.count<loop.total;
  K.button('vid.tl.cache',loopX,fy,118,18,{cmd:'vid.previewLoop',icon:loop?'stop':'loop',
    label:progress?'CANCEL '+Math.floor(100*loop.count/loop.total)+'%':loop?'STOP LOOP':'CACHE PREVIEW',
    font:'small',on:!!loop,col:'amber',ink:'ink',
    tip:loop?'Stop the silent loop and return to the ruler':'Render four seconds from here, then loop the picture at full speed'});
  K.menuButton('vid.tl.zoom',zoomX,fy,84,18,{cmd:'vid.timeMenu',label:ui.timeBars ? ui.timeBars+' BARS' : 'ZOOM',font:'small',menuW:136,
    items:()=>[8,16,32,64,0].map(bars=>({cmd:'vid.timeZoom',args:{bars},label:bars?bars+' BARS':'FIT'}))});
  if (trim && trim.k>=0) {
    const q=vid.cues(s)[trim.k];
    if (q) {
      const span=vid.spans(s,q.ch,end).find(([a,b])=>trim.start!=null ? a===trim.start : /IN$/.test(q.do) ? a===q.bar : b===q.bar+(q.do==='WIPE OUT'?(q.beats||4)/4:0));
      const length=span?Math.round((span[1]-span[0])*4):0;
      const bars=Math.floor(length/4), beats=length%4;
      const duration=[bars?bars+(bars===1?' BAR':' BARS'):'',beats?beats+(beats===1?' BEAT':' BEATS'):''].filter(Boolean).join(' ');
      const join=q.join?(q.do==='WIPE IN'?'WIPE':'DISSOLVE')+'    '+q.beats+(q.beats===1?' BEAT':' BEATS'):'CUT';
      K.elide('vid.tl.length',infoX,fy+8,infoW,trim.join?join:'BAR '+(q.bar+1)+(duration?'    LENGTH '+duration:''),'amber','ui');
    }
  } else if (over || loop) {
    const compact=end>vis;
    const busy=destination?(loop?.mix?'MIX ':'SOLO ')+Math.round(cost*100/budget)+'%':loads.map((v,i)=>v?'L'+(i+1)+' '+v+'%':'').filter(Boolean).join('  ');
    const rate=loop?loop.fps:Math.round(meter?.rate || 0);
    const width=compact?90:infoW;
    const label=compact?rate+' FPS  '+Math.round(cost*100/budget)+'%':rate+' FPS   '+busy;
    K.elide('vid.tl.cost',infoX,fy+9,width,label,over?'amber':'g12','small');
    K.region(infoX,fy,width,18,{id:'vid.tl.load',tip:destination?(loop?.mix?'Peak cost with all layers':'Peak cost of this scene alone'):(loop?'Peak':'Frame')+' cost '+Math.round(cost*100/budget)+'%. '+detail+'. Shared scenes count on their first layer.'});
  } else if (end <= vis) K.elide('vid.tl.how',infoX,fy+9,infoW,vid.layerBlock(s,selected)?.label ||
    (preview!=null?'Preview pauses Smear and Stutter.':'Dots trim. Amber tabs dissolve.'),'g12','small');
  const inset=over || loop ? 94 : 0;
  if (!trim && end>vis) K.scrollbar('vid.tl.sb', infoX+inset, fy + 2, infoW-inset, K.SB(), { axis: 'x', pos: b0, view: vis, total: end, notch: 4, set: v => { ui.timelineStart = v; }, tip: 'Scroll the bars' });
}
/** @param {Song} s @param {number} i @param {number} [bar] */
function pictureMenu(s,i,bar) {
  const items=/** @type {MenuItem[]} */(V.sceneItems(vid.sceneChoices(s,i,bar)));
  if (bar!=null) {
    if (items.length>1) return items;
    const create=newSceneMenu();
    if (C.can('vid.previewLoop',vid.backdrops[0].args)) create.push({...vid.backdrops[0],label:'NEW BACKDROP'});
    return create.concat(items);
  }
  if (vid.chan(s,i).gen!=='CLIP') items.push({cmd:'vid.capture',args:{ch:i},label:'SAVE '+vid.chan(s,i).gen+' AS SCENE',icon:'vidCapture'});
  return items.concat(newSceneMenu());
}
/**
 * @param {Song} s @param {number} slot @param {number} x @param {number} y @param {number} current @param {number} [generator]
 */
function linkedClips(s,slot,x,y,current,generator) {
  const list=vid.appearances(s,slot,generator);
  if (!list.length) return;
  K.menuButton('vid.tl.uses',x,y,120,18,{cmd:'vid.scenes',icon:list.length>1?'link':'filmMotion',label:list.length+(list.length===1?' CLIP':' LINKED'),
    menuW:208,tip:'Find every appearance of this scene by layer and bar',
    items:()=>vid.linkItems(s,list,current,vid.ui().sel)});
}
// Give the empty inspector the same preview and editing actions as Scenes.
/** @param {number} x @param {number} y @param {number} w @param {Song} s @param {number} bar */
function tryScenes(x,y,w,s,bar) {
  if (!vid.ready() || vid.playing() || vid.override || window.S88App.render?.job) {
    K.elide('vid.tl.hint',x,y+12,w,'Stop playback to try a scene here.','ink','ui');
    return;
  }
  const count=Math.max(1,Math.min(6,Math.floor(w/94)));
  const choices=vid.previewScenes(s,count+1);
  if (!choices.length) {
    K.elide('vid.tl.none',x,y+10,w,'Make a picture, then choose Try in Sequence to see it at bar '+(bar+1)+'.','ink','ui');
    const editors=vid.newSceneMenu(), width=Math.floor((w-12)/editors.length);
    editors.forEach((item,i)=>K.button('vid.tl.new'+i,x+i*(width+6),y+30,width,18,
      {cmd:item.cmd,label:item.label,icon:item.icon,click:item.act,tip:'Create a scene to try at bar '+(bar+1)}));
    K.elide('vid.tl.hint',x,y+75,w,'Place the scene again later. Mangle changes just that clip.','g5','ui');
    return;
  }
  const width=Math.floor(w/count);
  K.elide('vid.tl.hint',x,y+8,w-135,'Try a scene at bar '+(bar+1)+'. Choose Place Scene to keep it.','ink','ui');
  if (choices.length>count) K.menuButton('vid.tl.all',x+w-132,y-2,132,18,{cmd:'vid.scenes',
    label:'ALL SCENES',icon:'caret',menuW:264,items:()=>V.sceneItems(vid.previewScenes(s))});
  V.sceneItems(choices.slice(0,count)).forEach((item,i)=>{
    const left=x+i*width, top=y+24, id='vid.tl.try'+i, still=item.thumbnail?.();
    if (K.over(left,top,width-4,70)) G.fill(left-2,top-2,86,56,'amber');
    G.fill(left,top,82,52,'ink');
    if (still) G.image(still.canvas,left+1,top+1,80,50);
    else G.icon(item.icon,left+35,top+20,'white');
    K.elide(id+'.name',left,top+61,width-6,item.label,'ink','small');
    K.region(left,top,width-4,70,{id,cmd:item.cmd,args:item.args,cursor:'finger',
      tip:'Try '+item.label+' at bar '+(bar+1),click:()=>C.exec(item.cmd,item.args)});
  });
}
// the picked cue's settings, beside the picture
/** @param {number} x @param {number} y @param {number} w @param {number} h @param {Song} s */
function cueStrip(x, y, w, h, s) {
  const ui = vid.ui(), l = vid.cues(s), k = Math.max(-1, Math.min(l.length - 1, ui.cue | 0)), q = l[k];
  const cursor=vid.previewStep() ?? (vid.playing()?vid.pos():0);
  const bar=q?.bar ?? Math.floor(cursor/16), layer=q?.ch ?? ui.sel;
  const entrance=vid.entranceAt(s,layer,cursor);
  const ch = vid.pictureAt(s,layer,bar*16), ma = window.S88App.motion;
  const index = (q || entrance!=null) && ch.gen === 'CLIP' ? ma.slotScene(s, ch.clip | 0) : -1;
  const scene = /** @type {MotionScene | null} */ (index < 0 ? null : ma.scene(s, index));
  const placing=!q || /IN$/.test(q.do);
  panel(x, y, w, h, q ? 'LAYER '+(layer+1)+'   BAR '+(bar+1) : scene ? 'LAYER ' + (layer + 1) + '   ' + G.fit(ma.sceneTitle(scene),w-536,'ui') : 'LAYER ' + (layer + 1), {own:CHCOL[layer],right:placing?414:236});
  if (placing) K.menuButton('vid.tl.place',x+w-407,y+1,174,18,{
    cmd:'vid.scenes',label:q?'CHANGE SCENE':'SCENE AT BAR '+(bar+1),icon:'vidPlace',menuW:264,
    tip:'Choose a scene for layer '+(layer+1)+' from bar '+(bar+1)+' until the next cut or wipe.',
    items:()=>pictureMenu(s,layer,bar)
  });
  K.button('vid.tl.words', x + w - 229, y + 1, 90, 18, { cmd: 'vid.cueWords', label: 'WORDS', icon: 'plus' });
  const at=Host.clamp(Math.floor((vid.previewStep()??bar*16)/16),0,999);
  const occupied=l.some(e=>e.ch===layer && e.bar===at && e.do!=='WORDS');
  const action=vid.spans(s,layer,at+1).some(([a,b])=>at>=a && at<b)?'WIPE OUT':'WIPE IN';
  K.button('vid.tl.add',x+w-135,y+1,134,18,{cmd:'vid.cueAdd',label:action+' AT '+(at+1),icon:'plus',font:'small',
    args:{bar:at,ch:layer,do:action,wipe:ui.tryW||0},disabled:occupied || !C.can('vid.cueAdd',{}),
    tip:occupied?'A cut or wipe starts here. Pick another bar.':action+' on layer '+(layer+1)+' at bar '+(at+1)});
  if (!q && entrance==null) {
    tryScenes(x+10,y+36,w-20,s,bar);
    return;
  }
  if (!q && ch.gen==='CLIP') linkedClips(s,ch.clip,x+w-130,y+h-26,-1);
  if (!q && scene) {
    const width = Math.min(Math.floor((w - 34) / 4), Math.floor((h - 78) * 1.6)), height = Math.floor(width / 1.6);
    const gap = Math.floor((w - 4 * width) / 5);
    for (let n = 0; n < 4; ++n) {
      const at = n * ma.core.len(scene) / 4, left = x + gap + n * (width + gap), top = y + 31;
      const still = V.sceneStill(s, index, at);
      G.fill(left - 1, top - 1, width + 2, height + 2, 'black');
      if (still) G.image(still.canvas, left, top, width, height);
      const label = 'BAR ' + (1 + Math.floor(at / 16)) + '   BEAT ' + (1 + at % 16 / 4);
      K.label('vid.tl.time' + n, left, top + height + 11, width, label, 'ink', 'small', 'center');
      K.region(left, top, width, height + 18, { id: 'vid.tl.frame' + n, cmd: 'motion.at', args: { value: at },
        cursor: 'finger', tip: 'Edit this pose at ' + label, click: () => {
          if (vid.playing()) C.exec('transport.stop', {});
          vid.openScene(ui.sel, index, at);
        } });
    }
    K.label('vid.tl.open', x + 10, y + h - 14, w - 148, 'Click a frame to edit or the ruler to place a scene.', 'ink', 'ui');
    return;
  }
  if (!q) {
    tryScenes(x+10,y+36,w-20,s,bar);
    if (ch.gen==='CLIP' && vid.clips(s)[ch.clip]) {
      K.button('vid.tl.paint',x+10,y+142,154,18,{cmd:'vid.view',args:{value:vid.VIEWS.indexOf('PAINT')},
        label:'EDIT PAINTING',icon:'pencil',click:()=>vid.openPainting(ch.clip)});
      return;
    }
    if (ch.name) {
      const edit=V.sequenceScene(layer,entrance)?.edit;
      if (edit) K.button('vid.tl.edit',x+10,y+142,154,18,edit);
      K.elide('vid.tl.saved',x+174,y+152,w-184,'NOW   '+ch.name,'ink','ui');
      return;
    }
    if (ch.gen!=='CLIP') K.button('vid.tl.capture',x+172,y+142,164,18,{cmd:'vid.capture',args:{ch:layer},label:'SAVE AS SCENE'});
    const label=vid.pictureLabel(s,ch);
    K.button('vid.tl.source', x + 10, y + 142, 154, 18, { cmd: 'vid.view', args: { value: vid.VIEWS.indexOf('SOURCE') }, label: 'EDIT ' + (label.length<=10 ? label : 'PICTURE'), icon: 'pencil' });
    return;
  }
  const length=vid.clipLength(s,k);
  const cs = K.cols(x + 10, w - 20, [length?'1.2fr':'1fr', '1fr', '1fr'], 6); let yy = y + 30;
  const barWidth=length?Math.floor((cs[0][1]-26)*0.47):cs[0][1];
  K.field('vid.tl.bar',cs[0][0],yy,barWidth,18,bind('vid.cueBar',{k},{label:'BAR',lw:30,...barField(k)}));
  if (length) {
    K.field('vid.tl.length',cs[0][0]+barWidth+6,yy,cs[0][1]-barWidth-32,18,
      bind('vid.clipLength',{k},{label:'LEN',lw:30,pixelsPerStep:8,min:1,max:length.max,
        disabled:!C.can('vid.clipLength',{k}),fmt:(/** @type {number} */ v)=>v?String(v):'OPEN'}));
    const bars=[8,16,32,64].find(n=>n>=length.bars+2) ?? 64;
    K.button('vid.tl.focus',cs[0][0]+cs[0][1]-22,yy,22,18,{cmd:'vid.timeZoom',args:{bars,k},
      icon:'magnifier',label:'',tip:'Center the ruler on this clip for trimming. Fit under Zoom shows it all again.'});
  }
  K.pick('vid.tl.ch', cs[1][0], yy, cs[1][1], 18, bind('vid.cueCh', { k }, { label: 'LAYER', lw: 40, opts: ['1', '2', '3', '4'] }));
  const limit=vid.joinLimit(s,q);
  if (limit && (q.join || q.do==='CUT IN')) K.pick('vid.tl.splice',cs[2][0],yy,cs[2][1],18,
    bind('vid.join',{k},{label:null,opts:['CUT','DISSOLVE','WIPE']}));
  else K.pick('vid.tl.do', cs[2][0], yy, cs[2][1], 18, bind('vid.cueDo', { k }, { label: null, opts: vid.CUE_DO })); yy += 24;
  if (q.do === 'WORDS') K.textField('vid.tl.text', x + 10, yy, w - 20, 18, Object.assign(bind('vid.cueText', { k }), { elide: true, set: (/** @type {string} */ v) => C.exec('vid.cueText', { k, value: v }), allowEmpty: true, max: 49 }));
  else if (limit && q.do==='CUT IN') {
    if (q.join) K.field('vid.tl.beats',cs[2][0],yy,cs[2][1],18,bind('vid.cueBeats',{k},{label:'BEATS',lw:40,max:limit}));
    K.elide('vid.tl.spliceHint',x+10,yy+9,cs[2][0]-x-16,q.join?'Mix the two scenes over these beats.':'Pull the amber tab right to dissolve.','ink','small');
  }
  else if (/^WIPE/.test(q.do)) {
    K.button('vid.tl.wipe', cs[0][0], yy, cs[0][1] + cs[1][1] + 6, 18, { cmd: 'vid.wipeSheet', args: { k }, label: 'CHOOSE WIPE   '+vid.wipeName(q.wipe | 0) });
    K.field('vid.tl.beats', cs[2][0], yy, cs[2][1], 18, bind('vid.cueBeats', { k }, { label: 'BEATS', lw: 40 })); yy += 24;
    K.field('vid.tl.soft', cs[0][0], yy, cs[0][1], 18, bind('vid.cueSoft', { k }, { label: 'SOFT', lw: 34 }));
    K.field('vid.tl.edge', cs[1][0], yy, cs[1][1], 18, bind('vid.cueBorder', { k }, { label: 'EDGE', lw: 34 }));
    K.button('vid.tl.rev', cs[2][0], yy, cs[2][1], 18, { cmd: 'vid.cueRev', args: { k }, icon: 'flip', label: 'REVERSE' });
  }
  yy += 28;
  K.button('vid.tl.play', x + 10, yy, 110, 18, { cmd: 'vid.cuePlay', args: { k }, label: 'PLAY FROM', icon: 'play' });
  K.button('vid.tl.del', x + 126, yy, 90, 18, { cmd: 'vid.cueDel', args: { k }, label: 'DELETE', icon: 'del' });
  if (/IN$/.test(q.do) && ch.gen!=='CLIP') {
    if (ch.name && q.generator!=null) {
      const generator=q.generator;
      K.textField('vid.tl.saved',x+224,yy,w-362,18,Object.assign(bind('vid.generatorName',{generator}),
        {elide:true,max:24,set:(/** @type {string} */ value)=>C.exec('vid.generatorName',{generator,value})}));
      linkedClips(s,-1,x+w-130,yy,k,generator);
    }
    else K.button('vid.tl.capture',x+222,yy,164,18,{cmd:'vid.capture',args:{ch:layer},label:'SAVE AS SCENE'});
  }
  if (/IN$/.test(q.do) && ch.gen==='CLIP' && (scene || vid.clips(s)[ch.clip])) {
    const name=scene?ma.sceneTitle(scene):vid.clips(s)[ch.clip]?.name;
    const title=scene?(scene.shapes.some(sh=>ma.core.isSolid(sh.kind))?'SOLID':'MOTION'):'PAINT';
    K.button('vid.tl.editScene',x+10,yy+26,122,18,{cmd:'vid.view',args:{value:vid.VIEWS.indexOf(title)},
      label:'EDIT SCENE',icon:'pencil',tip:'Edit every appearance of '+name,
      click:()=>scene?vid.openScene(layer,index,0):vid.openPainting(ch.clip)});
    K.elide('vid.tl.name',x+336,yy+36,w-472,name || 'SCENE','ink','ui');
    linkedClips(s,ch.clip,x+w-130,yy+26,k);
  }
  if (C.can('vid.independent',{k})) {
    const settings=vid.clipSettings(s,q), saved=ch.gen!=='CLIP';
    const edit=saved && q.generator!=null ? V.backdropButton(q.generator,q) : null;
    if (edit) K.button('vid.tl.edit',x+10,yy+26,122,18,edit);
    else if (saved) K.elide('vid.tl.type',x+10,yy+36,120,vid.pictureLabel(s,ch),'g5','ui');
    K.button('vid.tl.independent',x+138,yy+26,188,18,{cmd:'vid.independent',args:{k},label:'MAKE INDEPENDENT'});
    if (q.mangle && !q.mangle.bypass)
      K.button('vid.tl.saveVariation',x+(saved?332:222),yy+(saved?26:0),164,18,{cmd:'vid.saveVariation',args:{k},label:'SAVE VARIATION'});
    K.menuButton('vid.tl.mangle',x+10,yy+52,122,18,{cmd:'vid.scenes',icon:'vidMangle',label:'MANGLE',
      menuW:176,cols:2,tip:'Change only this appearance. Combine choices or reset the clip.',
      items:()=>K.groupRows(vid.mangleMenu(k))?.rows || []});
    if (settings) {
      K.button('vid.tl.bypass',x+138,yy+52,106,18,{cmd:'vid.mangle',args:{k,bypass:settings.bypass?0:1},
        label:settings.bypass?'RESTORE':'BYPASS',icon:null,tip:'Compare this appearance with its original scene'});
      const adjust=vid.adjustClip(k), changes=vid.mangleText({...q,mangle:settings});
      if (adjust) K.button('vid.tl.adjust',x+250,yy+52,92,18,{cmd:'vid.previewLoop',args:adjust,
        label:'ADJUST',icon:vid.adjustIcon,tip:'Adjust this clip. '+changes});
      const left=adjust?350:254;
      const below=G.tw(changes,'small')>w-left-10 && yy+90<=y+h;
      K.elide('vid.tl.changes',x+(below?10:left),yy+(below?82:62),w-(below?20:left+10),changes,'ink','small');
    } else K.elide('vid.tl.local',x+142,yy+62,w-152,'Try a repeat, a change of speed or a mirror on this clip.','g5','small');
  }
}
// the chip's picture into a rectangle, as SETUP's SCREEN says: SHARP, SOFT, or TV (soft, with its lines)
/** @param {number} x @param {number} y @param {number} w @param {number} h */
function picture(x, y, w, h) {
  const cv = vid.canvas();
  if (!cv) {
    if (vid.ready()) G.fill(x, y, w, h, 'black');
    else { G.fill(x, y, w, h, 'g2'); K.label('vid.none', x + 12, y + h / 2, w - 24, vid.state === 'NONE' ? 'THE VSE-88 IS NOT HERE: ' + vid.why.toUpperCase() : 'THE VSE-88 IS STARTING', 'white', 'ui', 'center'); }
    return;
  }
  const look = vid.master(M.song).screen;
  if (look === 'SHARP') { G.image(cv, x, y, w, h); vid.drawSing(x, y, w, h); }
  else {
    G.imageSoft(cv, x, y, w, h); vid.drawSing(x, y, w, h); // (SING ALONG's live line, 43.21)
    if (look === 'TV') { const step = h / vid.H, lh = Math.max(1, Math.floor(step / 2)); G.alpha(0.28); for (let k = 0; k < vid.H; ++k) G.fill(x, Math.round(y + k * step + step - lh), w, lh, 'black'); G.alpha(1); }
  }
  // Social framing crop guides (16:9 YouTube, 9:16 Reels/Shorts, 1:1 Square) & live Title Card overlay
  const ui = /** @type {any} */ (vid.ui()), soc = ui.social || 'OFF';
  let fx = x, fy = y, fw = w, fh = h;
  if (soc !== 'OFF') {
    const ratio = soc === '9:16' ? 9 / 16 : soc === '1:1' ? 1 : 16 / 9;
    if (w / h > ratio) { fw = Math.max(40, Math.round(h * ratio)); fx = x + Math.round((w - fw) / 2); }
    else { fh = Math.max(40, Math.round(w / ratio)); fy = y + Math.round((h - fh) / 2); }
    G.alpha(0.62);
    if (fx > x) { G.fill(x, y, fx - x, h, 'black'); G.fill(fx + fw, y, x + w - (fx + fw), h, 'black'); }
    if (fy > y) { G.fill(x, y, w, fy - y, 'black'); G.fill(x, fy + fh, w, y + h - (fy + fh), 'black'); }
    G.alpha(1);
    G.frame(fx, fy, fw, fh, 'amber', 2);
    const tag = soc === '9:16' ? '9:16 REELS' : soc === '1:1' ? '1:1 SQUARE' : '16:9 YOUTUBE';
    const tw = Math.min(fw - 8, Math.ceil(G.tw(tag, 'small')) + 10);
    G.fill(fx + 4, fy + 4, tw, 13, 'black');
    K.elide('vid.socTag', fx + 8, fy + 10.5, tw - 6, tag, 'amber', 'small');
  }
  if (ui.titleCard) {
    const cardH = 38, cardY = fy + fh - cardH - 8, cardX = fx + 8, cardW = Math.max(40, fw - 16);
    G.alpha(0.76); G.fill(cardX, cardY, cardW, cardH, 'black'); G.alpha(1);
    G.frame(cardX, cardY, cardW, cardH, 'amber', 1);
    const title = String(M.song.name || 'UNTITLED').toUpperCase();
    const meta = M.NOTE_NAMES[(M.song.key || 0) | 0] + ' ' + String(M.song.scale || 'MAJOR') + ' · ' + (M.song.bpm || 120) + ' BPM';
    K.elide('vid.tcTitle', cardX + 8, cardY + 13, cardW - 16, title, 'white', 'title', 'center');
    K.elide('vid.tcMeta', cardX + 8, cardY + 28, cardW - 16, meta, 'amber', 'small', 'center');
  }
}
// FULL SCREEN: the picture alone, as big as it goes in whole pixels (SOFT and TV: as big as it goes), on black; a click
// or Escape leaves. Drawn instead of the screen while it is on (main.js asks first)
vid.drawFull = () => {
  const ui = /** @type {VidUi & { fullAt?: number }} */ (vid.ui()); if (ui.full && (U.page !== 'vid' || (U.lo && U.lo.on && (U.lo.tab !== 'more' || U.lo.card !== 'vid')))) ui.full = 0; // (leaving VID, or LO-RES's VID card, leaves it)
  if (!ui.full) return false;
  G.begin(); const W = G.W || 1024, H = G.H || 640;
  G.fill(0, 0, W, H, 'black');
  if (!vid.ready() && vid.state !== 'NONE') vid.load();
  vid.syncPreview();
  vid.pump(K.now());
  const sharp = vid.master(M.song).screen === 'SHARP', k = Math.min(W / vid.W, H / vid.H), sc = sharp ? Math.max(1, Math.floor(k)) : k;
  const w = vid.W * sc, h = vid.H * sc;
  picture(Math.round((W - w) / 2), Math.round((H - h) / 2), w, h);
  K.region(0, 0, W, H, { id: 'vid.fullPic', cmd: 'vid.full', cursor: 'finger', tip: 'Click or press Escape to leave', click: () => C.exec('vid.full') });
  if (K.now() - (ui.fullAt || 0) < 2500) K.label('vid.fullSay', 8, H - 10, Math.min(300, W - 16), U.lo && U.lo.on ? 'A TAP LEAVES' : 'F OR ESCAPE LEAVES', 'g8', 'small');
  return true;
};

/** @param {number} i @param {number} x @param {number} y @param {number} w @param {number} h @param {Song} s @param {boolean} on */
function strip(i, x, y, w, h, s, on) {
  G.fill(x, y, w, h, on ? 'g13' : 'g12'); G.frame(x, y, w, h, on ? 'amber' : 'g8', on ? 2 : 1);
  K.region(x, y, w, h, { id: 'vid.strip' + i, cmd: 'vid.sel', args: { ch: i }, tip: C.tipOf('vid.sel', { ch: i }) });
  G.fill(x + 4, y + 4, 22, 18, CHCOL[i]); K.label('vid.n' + i, x + 4, y + 13, 22, String(i + 1), 'white', 'ui', 'center');
  K.owner(CHCOL[i]); // (HIG 4: the strip's bar is its layer's colour)
  const cs = K.cols(x + 30, w - 34, ['1fr', 22, 22], 4);
  K.pick('vid.gen' + i, cs[0][0], y + 4, cs[0][1], 18, bind('vid.gen', { ch: i }, { label: null, opts: vid.GENS }));
  K.button('vid.mute' + i, cs[1][0], y + 4, cs[1][1], 18, { cmd: 'vid.mute', args: { ch: i }, col: 'g6' });
  K.button('vid.solo' + i, cs[2][0], y + 4, cs[2][1], 18, { cmd: 'vid.solo', args: { ch: i }, col: 'amber', ink: 'black' });
  K.bar('vid.fader' + i, x + 4, y + 26, w - 8, 18, Object.assign(bind('vid.fader', { ch: i }), { label: 'FADER', set: K.onChange(bind('vid.fader', { ch: i })) }));
  const names = ['NONE'].concat(s.tracks.map(t => t.name));
  K.pick('vid.from' + i, x + 4, y + 48, Math.min(200, w - 150), 18, bind('vid.from', { ch: i }, { label: 'NOTES', opts: names }));
  // what it is doing now: the note its pitch comes from, and its opacity
  const block = vid.layerBlock(s,i), n = vid.note(i), op = vid.opacity(i), mx = x + w - 100;
  K.label('vid.nowL' + i, mx - 40, y + 57, 40, block ? '' : 'SHOWS', 'g6', 'small');
  // (words, not a bar: a bar beside the FADER read as a second fader)
  K.label('vid.now' + i, mx, y + 57, 96, block?.label || (n >= 0 ? M.noteName(n) : '—') + ' · ' + Math.round(100 * op / 255) + '%', !block && op > 0 ? 'ink' : 'g5', 'small');
  K.region(mx - 40, y + 50, 140, 14, { id: 'vid.shows' + i, cmd: 'vid.sel', args: { ch: i }, tip: block?.tip || 'The current note and opacity of this layer' });
}

// A clip's clock belongs to its slot, even when another picture is open in Paint.
/** @param {Song} s @param {number} i @param {string} suffix @param {number[][]} cs @param {number} y */
function timing(s, i, suffix, cs, y) {
  const c = vid.chan(s, i), clip = c.gen === 'CLIP' && vid.clips(s)[c.clip];
  if (clip) {
    const notes = !!vid.knobs(s, i)[7];
    K.pick('vid.beats' + suffix, cs[0][0], y, cs[0][1], 18, Object.assign(C.bind('paint.beats', { slot: c.clip }), {
      label: 'LOOP', lw: 35, font: 'small', opts: window.S88App.paint.beatLabels, disabled: notes }));
    if (notes || clip.beats) {
      K.label('vid.clock' + suffix, cs[1][0], y + 9, cs[1][1], notes ? 'NOTE CONTROL' : 'SONG TEMPO', 'ink', 'small');
      return;
    }
  } else K.field('vid.seed' + suffix, cs[0][0], y, cs[0][1], 18, bind('vid.seed', { ch: i }, { label: 'SEED', lw: 46 }));
  K.field('vid.speed' + suffix, cs[1][0], y, cs[1][1], 18, bind('vid.speed', { ch: i }, { label: 'SPEED', lw: 46 }));
}

/** @param {number} i @param {number} x @param {number} y @param {number} w @param {number} h @param {Song} s */
function card(i, x, y, w, h, s) {
  if (h < 60) return;
  const gen = vid.get(s, i, 'gen');
  panel(x, y, w, h, 'LAYER ' + (i + 1) + ' · ' + gen, { own: CHCOL[i], right: 104 });
  K.button('vid.source' + i, x + w - 99, y + 1, 98, 18, { cmd: 'vid.source', args: { ch: i }, label: 'EDIT' });
  const cs = K.cols(x + 8, w - 16, ['1fr', '1fr'], 10), row = (/** @type {number} */ k) => y + 26 + k * 22;
  timing(s, i, String(i), cs, row(0));
  // MOVE: its place, size and turn are MOTION's (a channel moved whole: MOTION's CHANNEL), with everything else that moves
  K.button('vid.move' + i, cs[0][0], row(1), cs[0][1], 18, { cmd: 'motion.layer', args: { ch: i }, label: 'MOVE' + (moved(s, i) ? ' (MOVED)' : '') });
  K.button('vid.env' + i, cs[1][0], row(1), cs[1][1], 18, { cmd: 'vid.env', args: { ch: i }, label: 'ENVELOPE', icon: 'smooth' });
  // (the envelope's four times and the blend: the generator's page, EDIT, where the envelope is drawn)
  K.seg('vid.trig' + i, cs[0][0], row(2), cs[0][1], 18, Object.assign(bind('vid.trig', { ch: i }), { opts: ['NOTES', 'SYLLABLES'] }));
  K.button('vid.level' + i, cs[1][0], row(2), cs[1][1], 18, { cmd: 'vid.level', args: { ch: i }, label: 'LEVEL', icon: 'speaker' });
  extras(i, x + 8, row(3), w - 16, s, gen);
}
// what the source needs on its card and its page: WORDS its text, CLIP its slot and loop
/** @param {number} i @param {number} x @param {number} y @param {number} w @param {Song} s @param {string} gen */
function extras(i, x, y, w, s, gen) {
  if (gen === 'WORDS') {
    const q = K.cols(x, w, ['1fr', 62, 84], 4);
    K.textField('vid.text' + i, q[0][0], y, q[0][1], 18, Object.assign(bind('vid.text', { ch: i }), { set: (/** @type {string} */ v) => C.exec('vid.text', { ch: i, value: v }), allowEmpty: true, max: 49, placeholder: vid.wordsHint(s, i) }));
    K.pick('vid.font' + i, q[1][0], y, q[1][1], 18, bind('vid.font', { ch: i }, { label: null, opts: vid.FONTS }));
    K.pick('vid.look' + i, q[2][0], y, q[2][1], 18, bind('vid.look', { ch: i }, { label: null, opts: vid.LOOKS }));
  } else if (gen === 'CLIP') {
    const slot=vid.chan(s,i).clip;
    if (slot>=vid.CLIP_SLOTS) {
      const ma=window.S88App.motion, index=ma.slotScene(s,slot);
      K.menuButton('vid.picture'+i,x,y,w,18,{cmd:'vid.scenes',icon:'filmMotion',menuW:264,
        label:index<0?'CHOOSE SCENE':ma.sceneTitle(ma.scene(s,index)),items:()=>pictureMenu(s,i)});
      return;
    }
    if (!vid.clips(s)[slot]) { // (an empty slot plays nothing: the way to fill it stands where its loop would)
      const e = K.cols(x, w, ['1fr', 150], 4);
      K.pick('vid.clip' + i, e[0][0], y, e[0][1], 18, bind('vid.clip', { ch: i }, { label: null, opts: SLOTS.map(k => slotName(s, k)) }));
      K.button('vid.clipFill' + i, e[1][0], y, e[1][1], 18, { cmd: 'vid.clipFill', args: { slot }, label: 'FILL FROM LIBRARY', icon: 'open' });
      return;
    }
    const q = K.cols(x, w, ['1fr', 64, 64, 22], 4);
    K.pick('vid.clip' + i, q[0][0], y, q[0][1], 18, bind('vid.clip', { ch: i }, { label: null, opts: SLOTS.map(k => slotName(s, k)) }));
    K.field('vid.loopA' + i, q[1][0], y, q[1][1], 18, bind('vid.loopA', { ch: i }, { label: null }));
    K.field('vid.loopB' + i, q[2][0], y, q[2][1], 18, bind('vid.loopB', { ch: i }, { label: null }));
    K.button('vid.ping' + i, q[3][0], y, q[3][1], 18, { cmd: 'vid.ping', args: { ch: i }, icon: 'loop' });
  } else K.elide('vid.hint' + i, x, y + 9, w, vid.knobList(M.song, i).length ? 'EDIT  ·  ' + vid.knobList(M.song, i).filter(d => !d.unused).map(d => d.label).join(', ') : 'CHANGE SEED FOR A DIFFERENT PICTURE', 'g5', 'small');
}

// A panel is the kit's (HIG 1). o.own: the layer's colour, on a panel about one layer; o.right: room kept for its title bar's buttons.
/** @param {number} x @param {number} y @param {number} w @param {number} h @param {string} title @param {{own?: Colour, right?: number}} [o] */
function panel(x, y, w, h, title, o) { return K.panel(x, y, w, h, title, o); }

// SOURCE: the picked channel's source as a small app: which channel, what source; its presets and RANDOM; its own
// settings; the generator's common ones; its envelope drawn; what it follows, in words
/** @param {number} x @param {number} y @param {number} w @param {number} h @param {Song} s */
function source(x, y, w, h, s) {
  const i = vid.ui().sel | 0, gen = vid.get(s, i, 'gen'), list = vid.knobList(s, i), pre = vid.PRESETS[gen] || [];
  const block=vid.layerBlock(s,i), more=K.isMore('vid.source');
  const pr = block ? 264 : 166, pt = 'CREATE · ' + gen; // (a narrow page: the source's name alone, the tab says CREATE)
  panel(x, y, w, h, G.tw(pt, 'head') > w - pr - 16 ? G.fit(gen, w - pr - 16, 'head') : pt, { own: CHCOL[i], right: pr });
  if (block) K.button('vid.restore',x+w-260,y+1,96,18,{cmd:block.cmd,args:{ch:i},
    label:block.action,icon:'vidSolo',tip:block.tip,on:false});
  K.seg('vid.srcCh', x + w - 160, y + 1, 100, 18, { items: CH.map(k => ({ cmd: 'vid.sel', args: { ch: k }, label: String(k + 1) })), col: 'amber', ink: 'black', idOf: k => 'vid.srcCh' + k });
  K.more('vid.source', x + w - 58, y + 2, 54, { tip: 'The blend and the envelope\'s four times, as numbers' });
  // Unified CREATE switcher: jump directly between procedural Generator, Pixel Paint, 2D Motion, and 3D Solid
  K.Segment('vid.createMode', x + 8, y + 26, w - 16, 18, {
    items: [
      { cmd: 'vid.view', args: { value: vid.VIEWS.indexOf('SOURCE') }, label: 'GEN', icon: null, on: true, tip: 'Procedural & text generators on this layer' },
      { cmd: 'vid.view', args: { value: vid.VIEWS.indexOf('PAINT') }, label: 'PAINT', icon: null, tip: 'Open Pixel Paint canvas' },
      { cmd: 'vid.view', args: { value: vid.VIEWS.indexOf('MOTION') }, label: 'MOTION', icon: null, tip: 'Open 2D Motion vector stage' },
      { cmd: 'vid.view', args: { value: vid.VIEWS.indexOf('SOLID') }, label: '3D', icon: null, tip: 'Open 3D Solid geometry stage' },
    ],
    col: CHCOL[i], ink: 'ink', font: 'small', idOf: k => 'vid.cm' + k,
  });
  K.pick('vid.srcGen', x + 8, y + 50, w - 118, 18, bind('vid.gen', { ch: i }, { label: 'TYPE', lw: 40, opts: vid.GENS }));
  K.menuButton('vid.srcScenes',x+w-106,y+50,98,18,{cmd:'vid.scenes',label:'SET SCENE',icon:'caret',menuW:264,
    tip:'Choose a layer default or save these settings as a scene.',items:()=>pictureMenu(s,i)});
  let ry = y + 74;
  if (pre.length) {
    for (let start=0; start<pre.length; start+=4) {
      const row=pre.slice(start,start+4);
      const pc=K.cols(x+8,w-16,/** @type {(number | string)[]} */ (row.map(()=>'1fr')).concat([22]),3);
      row.forEach((p,j)=>K.button('vid.preset'+(start+j),pc[j][0],ry,pc[j][1],18,
        {cmd:'vid.preset',args:{ch:i,k:start+j},label:p[0],font:'small'}));
      if (!start) K.button('vid.random',pc[row.length][0],ry,22,18,{cmd:'vid.random',args:{ch:i},icon:'dice'});
      else if (gen==='WORDS') K.button('vid.typeCart',pc[row.length][0],ry,22,18,{cmd:'vid.cart',label:''});
      ry+=24;
    }
  } else { K.button('vid.random', x + 8, ry, 110, 18, { cmd: 'vid.random', args: { ch: i }, label: 'NEW SEED', icon: 'dice' }); ry += 24; }
  if (gen === 'WORDS' || gen === 'CLIP') { extras(i, x + 8, ry, w - 16, s, gen); ry += 22; }
  // (43.20) the picture designs it plays: a USER source's, an effect over any source, its own wipe; a pencil to each
  const des = (/** @type {string} */ id, /** @type {string} */ key, /** @type {string} */ label) => {
    const k = /** @type {number} */ (vid.get(s, i, key)), on = k != null && k >= 0;
    const script=V.pixelScriptButton(i,key);
    const gap=script ? 26 : 0;
    K.pick('vid.' + key + 'P', x + 8, ry, w - 40 - gap, 18, bind(id, { ch: i }, { label, lw: 96 }));
    K.button('vid.' + key + 'E', x + w - 30 - gap, ry, 22, 18, { cmd: 'design.edit', args: { value: on ? k : -1 }, label: '', icon: 'pencil' });
    if (script) K.button('vid.'+key+'Script',x+w-30,ry,22,18,script);
    ry += 22;
  };
  if (gen === 'USER') des('vid.prog', 'prog', 'DESIGN');
  if (vid.pixDesigns(s, 'FX').length) des('vid.fx', 'fx', 'EFFECT');
  if (vid.pixDesigns(s, 'WIPE').length) des('vid.wprog', 'wprog', 'OWN WIPE');
  if (gen === 'USER' && !vid.pixDesigns(s, 'GEN').length) { K.elide('vid.userNone', x + 8, ry + 9, w - 16, 'NO PICTURE DESIGNS YET: DESIGN\'S VIDEO EFFECT DESIGN MAKES THEM', 'g5', 'small'); ry += 22; }
  const controls = Object.fromEntries(list.flatMap((d, j) => d.control ? [[j, d.control]] : []));
  V.faceRows(controls, list.map((_, j) => j)).forEach(({ k: j }) => {
    const d = list[j]; if (d.unused) return;
    const o = { min: 0, max: d.opts ? d.opts.length - 1 : d.max, label: d.label };
    if (d.opts) K.pick('vid.knobP' + j, x + 8, ry, w - 16, 18, bind('vid.knob', { ch: i, j }, { label: d.label, lw: 96, opts: d.opts }));
    else if (gen === 'USER' || (!vid.KNOBS[gen]?.[j] && d.max === 255))
      V.pixelControl('vid.knob' + j, { x: x + 8, y: ry, w: w - 16, h: 18 }, i, j, d.label);
    else K.bar('vid.knob' + j, x + 8, ry, w - 16, 18, Object.assign(bind('vid.knob', { ch: i, j }, o), { fmt: d.fmt || (v => String(v)), set: K.onChange(bind('vid.knob', { ch: i, j }, o)) }));
    ry += 22;
  });

  ry += 4;
  const cs = K.cols(x + 8, w - 16, ['1fr', '1fr'], 10);
  timing(s, i, 's', cs, ry); ry += 22;
  // its place, size and turn: MOTION's (MOVE opens it on this channel)
  K.button('vid.moves', cs[0][0], ry, cs[0][1], 18, { cmd: 'motion.layer', args: { ch: i }, label: 'MOVE' + (moved(s, i) ? ' (MOVED)' : '') });
  K.button('vid.envs', cs[1][0], ry, cs[1][1], 18, { cmd: 'vid.env', args: { ch: i }, label: 'ENVELOPE', icon: 'smooth' }); ry += 24;
  // the envelope as a curve: attack up, decay to the sustain, held, released (a drag on it: its four fields)
  const env = Object.assign({ on: 0, a: 2, d: 6, s: 200, r: 12 }, vid.chan(s, i).env), eh = Math.max(20, Math.min(44, y + h - ry - (more ? 76 : 30)));
  G.fill(x + 8, ry, w - 16, eh, 'well'); G.frame(x + 8, ry, w - 16, eh, 'wellLine2');
  { const tot = env.a + env.d + 30 + env.r || 1, sx = (w - 20) / tot, bx = x + 10, by = ry + eh - 3, top = ry + 3, lv = (/** @type {number} */ v) => by - (by - top) * v / 255;
    const pts = [[bx, by], [bx + env.a * sx, lv(255)], [bx + (env.a + env.d) * sx, lv(env.s)], [bx + (env.a + env.d + 30) * sx, lv(env.s)], [bx + tot * sx, by]];
    for (let k = 1; k < pts.length; ++k) G.line(pts[k - 1][0], pts[k - 1][1], pts[k][0], pts[k][1], env.on ? CHCOL[i] : 'g6');
    K.region(x + 8, ry, w - 16, eh, { id: 'vid.envCurve', cmd: 'vid.env', args: { ch: i }, tip: env.on ? 'Its envelope. Drag its three handles' : 'The envelope is off: the layer stays visible' });
    // (43.16) its handles, dragged: the peak (ATTACK), the knee (DECAY across, SUSTAIN up), the end (RELEASE). The
    // frames a pixel is set when the drag starts, so the curve does not run away under the pointer as it rescales
    // (a knee on the peak, a short DECAY to a high SUSTAIN: its handle on the held line instead, so each can be taken;
    // where that is crowded too, none: the fields below set them)
    const near = (/** @type {number[]} */ p, /** @type {number[]} */ q) => Math.abs(p[0] - q[0]) < 13 && Math.abs(p[1] - q[1]) < 13;
    const held = [(pts[2][0] + pts[3][0]) / 2, pts[2][1]], knee = !near(pts[2], pts[1]) ? pts[2] : !near(held, pts[1]) && !near(held, pts[4]) ? held : null;
    if (env.on) /** @type {[string, number[], string][]} */ ([['vid.envA', pts[1], 'Drag sideways: the frames from a note to its peak']].concat(knee ? [['vid.envK', knee, 'DECAY sideways, SUSTAIN up and down']] : [], [['vid.envR', pts[4], 'Drag sideways: the frames from the note\'s end to nothing']])).forEach(([id, p, tip]) => {
      const hot = K.isDrag(id) || K.isHover(id);
      G.fill(p[0] - 3, p[1] - 3, 7, 7, hot ? 'amber' : CHCOL[i]); G.frame(p[0] - 3, p[1] - 3, 7, 7, 'black');
      K.region(p[0] - 6, p[1] - 6, 13, 13, { id, cmd: id === 'vid.envK' ? 'vid.d' : id === 'vid.envA' ? 'vid.a' : 'vid.r', args: { ch: i }, tip, cursor: 'hand', cursorDrag: 'grabbing',
        down: () => { const d = /** @type {KitDrag} */ (K.drag); d.v0 = Object.assign({}, env); d.sx = sx; },
        move: (mx, my) => {
          const d = K.drag; if (!d || !d.v0) return; const fr = Math.round((mx - d.x0) / d.sx);
          if (id === 'vid.envA') C.exec('vid.a', { ch: i, value: Host.clamp(d.v0.a + fr, 0, 120) });
          else if (id === 'vid.envR') C.exec('vid.r', { ch: i, value: Host.clamp(d.v0.r + fr, 0, 120) });
          else { C.exec('vid.d', { ch: i, value: Host.clamp(d.v0.d + fr, 0, 120) }); C.exec('vid.s', { ch: i, value: Host.clamp(Math.round(d.v0.s - (my - d.y0) * 255 / Math.max(8, by - top)), 0, 255) }); }
        } });
    }); }
  ry += eh + 4;
  if (more) { // (HIG 6: set once a song. The curve above is the envelope's control; these are its numbers)
    const g = env.on ? {} : { disabled: true }, q = K.cols(x + 8, w - 16, ['1fr', '1fr', '1fr', '1fr'], 4);
    [['vid.a', 'A'], ['vid.d', 'D'], ['vid.s', 'S'], ['vid.r', 'R']].forEach(([id, l], k) => K.field(id + 's', q[k][0], ry, q[k][1], 18, bind(id, { ch: i }, Object.assign({ label: l, lw: 14 }, g)))); ry += 22;
    K.pick('vid.blends', x + 8, ry, w - 16, 18, bind('vid.blend', { ch: i }, { label: 'BLEND', lw: 96, opts: vid.BLENDS })); ry += 22;
  }
  // FOLLOW, in plain words: the track whose notes play it, what starts it, its loudness
  const t = vid.fromOf(s, i), fl = t < 0 ? 'FOLLOWS NOTHING: IT RUNS ON ITS OWN' : 'FOLLOWS ' + s.tracks[t].name.toUpperCase() + ': ITS ' + (vid.get(s, i, 'trig') === 'SYLLABLES' ? 'NOTES AND SYLLABLES' : 'NOTES') + (vid.get(s, i, 'level') ? ', AND ITS LOUDNESS' : '');
  K.elide('vid.follow', x + 8, ry + 9, w - 16, fl, 'g5', 'small');
}

// OUTPUT (SETUP): display format, social framing (YouTube/Reels/Square), master video FX, cartridge/disk, and export
/** @param {number} x @param {number} y @param {number} w @param {number} h @param {Song} s */
function setup(x, y, w, h, s) {
  const ph = 206;
  panel(x, y, w, ph, 'OUTPUT & SOCIAL FORMAT');
  const cs = K.cols(x + 8, w - 16, ['1fr', '1fr'], 8), m = vid.master(s), ui = /** @type {any} */ (vid.ui()), soc = ui.social || 'OFF';
  K.Segment('vid.social', x + 8, y + 26, w - 16, 18, {
    items: [['OFF', 'FULL'], ['16:9', '16:9 YT'], ['9:16', '9:16 REEL'], ['1:1', '1:1 SQ']].map(([f, lab]) => ({
      id: 'vid.soc.' + f, cmd: 'vid.social', args: { format: f }, label: lab, icon: null, on: soc === f, col: 'amber', ink: 'ink',
    })),
  });
  K.button('vid.tcBtn', cs[0][0], y + 48, cs[0][1], 18, { cmd: 'vid.titleCard', label: 'TITLE CARD', icon: 'vidType', on: !!ui.titleCard, col: 'amber', ink: 'ink', font: 'small' });
  K.button('vid.snapBtn', cs[1][0], y + 48, cs[1][1], 18, { cmd: 'vid.snapshot', label: 'SNAPSHOT PNG', icon: 'save', col: 'play', ink: 'ink', font: 'small' });
  K.Segment('vid.fps', cs[0][0], y + 70, cs[0][1], 18, Object.assign(bind('vid.fps', {}), { opts: ['30 FPS', '25 FPS'] }));
  K.Segment('vid.wide', cs[1][0], y + 70, cs[1][1], 18, Object.assign(bind('vid.wide', {}), { opts: ['320x200', 'WIDE'] }));
  K.pick('vid.screen', cs[0][0], y + 92, cs[0][1], 18, bind('vid.screen', {}, { label: 'SCREEN', lw: 50, opts: vid.SCREENS }));
  K.pick('vid.aa', cs[1][0], y + 92, cs[1][1], 18, bind('vid.aa', {}, { label: 'ANTIALIAS', lw: 64, opts: vid.AAS }));
  K.pick('vid.pulse', cs[0][0], y + 114, cs[0][1], 18, bind('vid.pulse', {}, { label: 'PULSE', lw: 46, opts: vid.PULSES }));
  K.bar('vid.depth', cs[1][0], y + 114, cs[1][1], 18, Object.assign(bind('vid.depth', {}), { label: 'DEPTH', set: K.onChange(bind('vid.depth', {})), disabled: !m.pulse }));
  K.bar('vid.trails', x + 8, y + 136, w - 16, 18, Object.assign(bind('vid.trails', {}), { label: 'SMEAR', set: K.onChange(bind('vid.trails', {})) }));
  const wide = !!vid.of(s).wide; // (WIDE: STUTTER's buffer is the picture's)
  K.field('vid.echo', cs[0][0], y + 158, cs[0][1], 18, bind('vid.echo', {}, Object.assign({ label: 'STUTTER', lw: 62 }, wide ? { disabled: true } : {})));
  K.bar('vid.echoMix', cs[1][0], y + 158, cs[1][1], 18, Object.assign(bind('vid.echoMix', {}), { label: 'MIX', set: K.onChange(bind('vid.echoMix', {})), disabled: !m.echo || wide }));
  K.bar('vid.scan', x + 8, y + 180, w - 16, 18, Object.assign(bind('vid.scan', {}), { label: 'SCANLINES', set: K.onChange(bind('vid.scan', {})) }));
  // the cartridge slot: the slot drawn, the cart in it or out beside it; its faces, when in
  const cy = y + ph + 8, ch = 104, inn = vid.cartIn(), miss = vid.cartMissing(s);
  panel(x, cy, w, ch, 'CARTRIDGE AND DISK');
  const slx = x + 12, sly = cy + 26, slw = 120, slh = 70;
  G.fill(slx, sly + 30, slw, 34, 'g4'); G.frame(slx, sly + 30, slw, 34, 'g2'); G.fill(slx + 10, sly + 38, slw - 20, 8, 'black'); // the slot
  const cx0 = slx + 14, cyc = inn ? sly + 4 : sly - 6, cw = slw - 28; // the cart: down in the slot, or up out of it
  G.fill(cx0, cyc, cw, inn ? 40 : 30, miss.length ? 'rec' : 't2'); G.frame(cx0, cyc, cw, inn ? 40 : 30, 'g2');
  G.fill(cx0 + 6, cyc + 4, cw - 12, 14, 'g13'); K.label('vid.cartName', cx0 + 8, cyc + 11, cw - 16, 'TYPE 1', 'ink', 'small', 'center');
  K.region(slx, sly, slw, slh, { id: 'vid.cartSlot', cmd: 'vid.cart', cursor: 'finger', click: () => C.exec('vid.cart', {}), tip: inn ? 'TYPE CARTRIDGE 1 is in. Click to take it out' : 'TYPE CARTRIDGE 1 is out. Click to put it in' });
  const tx = slx + slw + 12, tw = x + w - 8 - tx, bw = (tw - 6) >> 1;
  K.button('vid.cart', tx, sly, bw, 18, { cmd: 'vid.cart', label: inn ? 'EJECT CART' : 'LOAD CART', icon: null, col: miss.length ? 'rec' : undefined });
  // FACES DISK 1 (43.32) beside it: the same slot's drive, its own eight faces
  const din = vid.diskIn(), dmiss = vid.diskMissing(s);
  K.button('vid.disk', tx + bw + 6, sly, tw - bw - 6, 18, { cmd: 'vid.disk', label: din ? 'EJECT DISK' : 'LOAD DISK', icon: null, col: dmiss.length ? 'rec' : undefined });
  const faces = vid.FONTS.slice(vid.CART.first, vid.DISK.first), dfaces = vid.FONTS.slice(vid.DISK.first);
  if (inn) { K.elide('vid.cartF1', tx, sly + 30, tw, 'CART: ' + faces.slice(0, 4).join(' '), 'ink', 'small'); K.elide('vid.cartF2', tx, sly + 42, tw, faces.slice(4).join(' '), 'ink', 'small'); }
  else K.elide('vid.cartFaces', tx, sly + 30, tw, miss.length ? 'CART OUT. THIS SONG WANTS IT: ' + miss.join(', ') : 'CART OUT: ITS EIGHT FACES ARE SANS', miss.length ? 'rec' : 'g5', 'small');
  if (din) { K.elide('vid.diskF1', tx, sly + 54, tw, 'DISK: ' + dfaces.slice(0, 4).join(' '), 'ink', 'small'); K.elide('vid.diskF2', tx, sly + 66, tw, dfaces.slice(4).join(' '), 'ink', 'small'); }
  else K.elide('vid.diskFaces', tx, sly + 54, tw, dmiss.length ? 'DISK OUT. THIS SONG WANTS IT: ' + dmiss.join(', ') : 'DISK OUT: ITS EIGHT FACES ARE SANS', dmiss.length ? 'rec' : 'g5', 'small');
  // the karaoke lines
  const ky = cy + ch + 8;
  if (y + h - ky < 80) return;
  const film = y + h - ky >= 122 ? window.S88App.render : null; // (RENDER KARAOKE's row, where there is room for it)
  panel(x, ky, w, film ? 122 : Math.min(96, y + h - ky), 'KARAOKE');
  const k = vid.kara(s);
  K.button('vid.kara', x + 8, ky + 26, 110, 18, { cmd: 'vid.kara', label: 'KARAOKE', icon: 'rename' });
  K.button('vid.karaBars', x + 8, ky + 48, 110, 18, { cmd: 'vid.karaBars', label: 'PITCH BARS' });
  K.pick('vid.karaFrom', x + 124, ky + 26, w - 132, 18, bind('vid.karaFrom', {}, { label: 'SINGER', opts: ['NONE'].concat(s.tracks.map(t => t.name)) }));
  // SING ALONG (43.21): the microphone against the singer's notes; its score beside it while it is on
  K.button('vid.karaSing', x + 124, ky + 48, 110, 18, { cmd: 'vid.karaSing', label: 'SING ALONG', icon: 'singer' });
  const tt = vid.titleNow, sc = V.kara.st;
  if (vid.singing() && sc) K.elide('vid.kscore', x + 240, ky + 57, w - 248, 'SCORE ' + V.kara.pct() + ' · ' + (sc.last ? (sc.last.hit ? 'ON IT' : sc.last.target == null ? 'A REST' : V.kara.off(sc.last.m, sc.last.target) > 0 ? 'SHARP' : 'FLAT') : 'SING'), sc.last && sc.last.hit ? 'playDk' : 'ink', 'small');
  else K.elide('vid.kline', x + 240, ky + 57, w - 248, k.on ? (tt && tt.l1 ? tt.l1 : 'THE LINES SHOW IN PLAY') : 'OFF', 'g5', 'small');
  // RENDER KARAOKE (43.30): the song and its picture as a film file; while it runs how far it is, and the button stops it
  if (film) { K.button('vid.render', x + 8, ky + 74, 150, 18, { cmd: 'vid.render', label: film.job ? 'STOP THE RENDER' : 'RENDER KARAOKE', icon: film.job ? 'stop' : 'export', col: film.job ? 'rec' : undefined });
    const rx = x + 164, rw = x + w - 8 - rx; G.well(rx, ky + 74, rw, 18); if (film.job) G.fill(rx + 2, ky + 76, Math.round((rw - 4) * film.progress()), 14, 'amber');
    K.elide('vid.rline', rx + 6, ky + 83, rw - 12, film.line() || 'A FILM FILE OF THE WHOLE SONG', film.job ? 'ink' : 'wellText', 'small'); }
}

/** @param {number} x @param {number} y @param {number} w @param {number} h @param {Song} s */
function clips(x, y, w, h, s) {
  // (HIG 8: only the slots that hold a clip are listed; one ADD fills the first empty one)
  const all = vid.clips(s), free = SLOTS.find(k => !all[k]), filled = SLOTS.filter(k => all[k]);
  panel(x, y, w, h, 'CLIPS', { right: free == null ? 64 : 150 });
  K.more('vid.clips', x + w - 58, y + 2, 54, { tip: 'Where the clip came from: its title, year, catalogue number and licence' });
  if (free != null) K.menuButton('vid.clipAdd', x + w - 142, y + 1, 80, 18, { cmd: 'menu.more', label: 'ADD', icon: 'plus', menuW: 180, tip: 'Fill ' + slotName(s, free) + ' from a file, the test card or the library',
    items: () => [{ cmd: 'vid.clipFill', args: { slot: free }, label: 'FROM THE LIBRARY', icon: 'open' }, { cmd: 'vid.clipImport', args: { slot: free }, label: 'FROM A FILE', icon: 'import' }, { cmd: 'vid.clipTest', args: { slot: free }, label: 'THE TEST CARD' }] });
  const used = vid.clipBytes(s), sel = vid.ui().clip | 0;
  K.elide('vid.cmem', x + 8, y + 32, w - 16, 'CLIP MEMORY ' + Math.round(used / 1024) + ' OF ' + Math.round(vid.CLIP_RAM / 1024) + ' KB', 'g5', 'small');
  filled.forEach((k, n) => {
    const ry = y + 42 + n * 24, c = /** @type {VidClip} */ (all[k]);
    G.fill(x + 8, ry, w - 16, 22, k === sel ? 'g10' : n % 2 ? 'g13' : 'g11');
    if (k === sel) G.fill(x + 8, ry, 3, 22, 'amber');
    K.region(x + 8, ry, w - 46, 22, { id: 'vid.clipPick' + k, cmd: 'vid.clipPick', args: { slot: k }, cursor: 'finger', tip: C.tipOf('vid.clipPick', { slot: k }), click: () => C.exec('vid.clipPick', { slot: k }) });
    K.elide('vid.cl' + k, x + 14, ry + 11, w - 56, slotName(s, k) + ' · ' + c.n + (c.n === 1 ? ' FRAME' : ' FRAMES'), 'ink', 'ui');
    K.button('vid.clipDel' + k, x + w - 36, ry + 2, 22, 18, { cmd: 'vid.clipDel', args: { slot: k }, icon: 'del' });
  });
  // the picked slot: its name, its note; under the fold where it came from
  let ry = y + 42 + filled.length * 24 + 8; const c = /** @type {(VidClip & { info?: string }) | null} */ (all[sel]); // (info: a clip's note from before the card had fields)
  if (!c) return;
  K.section(x + 8, ry, w - 16, 'SLOT ' + (sel + 1)); ry += 14;
  const max = (/** @type {string} */ key) => (vid.CLIP_FIELDS.find(q => q[0] === key) || [0, 0, 24])[2];
  ry = card4(x + 8, w - 16, ry, { slot: sel }, { name: 'vid.clipName', note: 'vid.clipNote', title: 'vid.clipTitle', year: 'vid.clipYear', cat: 'vid.clipCat', catKey: 'cat', licence: 'vid.clipLicence' }, max, K.isMore('vid.clips'));
  if (c.info && !c.title) K.elide('vid.clipInfo', x + 8, ry + 6, w - 16, c.info.toUpperCase(), 'g5', 'small'); // (a clip from before the card had fields)
}

// LIBRARY: films from archive.org's Prelinger Archives, a tile each (its loop playing when picked); the picked one's
// note (yours), where it came from, and PUT IN SLOT, as many frames as the clip memory has room for
// a clip's card as fields: NAME, NOTE, TITLE, YEAR and CAT. NO. side by side, LICENCE (43.16), every one editable
// (HIG 6: NAME and NOTE always; where it came from, set once, under the panel's fold)
/** @param {number} x @param {number} w @param {number} ry @param {CommandArgs} args @param {HiClipCardIds} ids @param {(key: string) => number} maxOf @param {boolean} more */
const card4 = (x, w, ry, args, ids, maxOf, more) => {
  const row = (/** @type {[string, string, string][]} */ list) => { const q = K.cols(x, w, list.map(() => '1fr'), 6);
    list.forEach(([id, label, key], j) => { const lw = label.length > 5 ? 52 : 38; K.label(id + '.l', q[j][0], ry + 9, lw - 2, label, 'g5', 'small');
      K.textField(id, q[j][0] + lw, ry, q[j][1] - lw, 18, Object.assign(bind(id, args), { elide: true, set: (/** @type {string} */ v) => C.exec(id, Object.assign({}, args, { value: v })), allowEmpty: key !== 'name', max: maxOf(key), placeholder: key === 'note' ? 'what it is…' : '' })); });
    ry += 22; };
  row([[ids.name, 'NAME', 'name']]); row([[ids.note, 'NOTE', 'note']]);
  if (more) { row([[ids.title, 'TITLE', 'title']]); row([[ids.year, 'YEAR', 'year'], [ids.cat, 'CAT. NO.', ids.catKey]]); row([[ids.licence, 'LICENCE', 'licence']]); }
  return ry;
};
/** @param {number} x @param {number} y @param {number} w @param {number} h @param {Song} s */
function library(x, y, w, h, s) {
  const films = !((vid.ui().libKind | 0) && V.artLibrary);
  panel(x, y, w, h, 'LIBRARY', { right: w - 92 });
  // (FILMS, CLIP ART, PHOTOS: the two disks are os/hires/pages/v-art.js's, 43.37)
  if (films) K.more('vid.library', x + w - 58, y + 2, 54, { tip: 'Where the film came from: its title, year, catalogue number and licence' });
  K.seg('vid.libKind', x + 100, y + 1, w - 101 - (films ? 62 : 0), 18, Object.assign(bind('vid.libKind', {}), { opts: ['FILMS', 'CLIP ART', 'PHOTOS'], col: 'amber', ink: 'black', font: 'small' }));
  if (!films) { if (V.artLibrary) V.artLibrary(x, y, w, h, s); return; }
  const L0 = vid.library(), sel = Math.min(vid.ui().lib | 0, Math.max(0, L0.length - 1)), t = K.now(), into = vid.libTarget(s);
  K.elide('vid.libFrom', x + 8, y + 30, w - 16, L0.length + ' FILMS: THE STELLATE 88\'S OWN, AND THE PRELINGER ARCHIVES\'', 'g5', 'small');
  if (!L0.length) { K.elide('vid.libNone', x + 8, y + 50, w - 16, 'THE LIBRARY COMES IN FROM CLIPS/INDEX.JSON', 'g6', 'small'); return; }
  // (as many to a row as fit the films above the card: 26 films go 5 or 6 to a row)
  let cols = Math.max(2, Math.floor((w - 12) / 76)), tw, th;
  for (;;) { tw = Math.floor((w - 16 - (cols - 1) * 4) / cols); th = Math.round(tw * 0.625); if (Math.ceil(L0.length / cols) * (th + 4) <= h - 230 || tw < 40) break; ++cols; }
  L0.forEach((f, k) => {
    const tx = x + 8 + (k % cols) * (tw + 4), ty = y + 40 + Math.floor(k / cols) * (th + 4), img = vid.libLoad(f), on = k === sel;
    G.fill(tx, ty, tw, th, 'black');
    if (img && img.complete && img.naturalWidth) { const fr = on ? Math.floor(t * 12 / 1000) % 64 : 0, fw = img.naturalWidth / 8, fh = img.naturalHeight / 8; G.imagePart(img, (fr % 8) * fw, Math.floor(fr / 8) * fh, fw, fh, tx, ty, tw, th); }
    else K.elide('vid.libT' + k, tx + 2, ty + th / 2, tw - 4, f.name, 'g8', 'small', 'center');
    if (on) G.frame(tx - 1, ty - 1, tw + 2, th + 2, 'amber');
    K.region(tx, ty, tw, th, { id: 'vid.libPick' + k, cmd: 'vid.libPick', cmds: ['vid.libPick', 'vid.libPut'], args: { k }, cursor: 'finger', tip: f.name + ', ' + f.year + '. Double-click to put it in ' + slotName(s, into),
      click: () => C.exec('vid.libPick', { k }), dbl: () => { C.exec('vid.libPick', { k }); C.exec('vid.libPut', {}); } });
  });
  let ry = y + 40 + Math.ceil(L0.length / cols) * (th + 4) + 6; const f = L0[sel];

  const max = (/** @type {string} */ key) => key === 'item' ? 24 : (vid.CLIP_FIELDS.find(q => q[0] === key) || [0, 0, 200])[2];
  ry = card4(x + 8, w - 16, ry, { k: sel }, { name: 'vid.libName', note: 'vid.libNote', title: 'vid.libTitle', year: 'vid.libYear', cat: 'vid.libCat', catKey: 'item', licence: 'vid.libLicence' }, max, K.isMore('vid.library')) + 2;
  const n = vid.libCount(s, into);
  K.pick('vid.libSlot', x + 8, ry, 104, 18, bind('vid.libSlot', {}, { label: null, opts: SLOTS.map(k => slotName(s, k)), short: (/** @type {number} */ k) => G.fit(slotName(s, SLOTS[k] ?? k), 82, 'small') }));
  K.pick('vid.libLen', x + 116, ry, 74, 18, bind('vid.libLen', {}, { label: null, opts: ['MOST'].concat(vid.LIB_FRAMES.map(k => k + ' FR')) }));
  // (no room: the button leads to CLIPS, where one can be emptied, not to a dead end)
  if (n) K.button('vid.libPut', x + 194, ry, w - 202, 18, { cmd: 'vid.libPut', label: (vid.clips(s)[into] ? 'REPLACE · ' : 'PUT IN · ') + n + ' FR', icon: 'import' });
  else K.button('vid.libFull', x + 194, ry, w - 202, 18, { cmd: 'vid.view', args: { value: vid.VIEWS.indexOf('CLIPS') }, label: 'FULL · CLIPS', icon: 'open', tip: 'The clip memory is full. Empty a slot in Clips, or bring fewer frames' });
  K.elide('vid.libMem', x + 8, ry + 30, w - 16, 'THE CLIP MEMORY HOLDS 65 FRAMES. FEWER: A CHOPPIER LOOP', 'g5', 'small');
}

/** @param {number} x @param {number} y @param {number} w @param {number} h @param {Song} s */
function cues(x, y, w, h, s) {
  panel(x, y, w, h, 'CUES', { right: 190 });
  K.button('vid.cueAdd', x + w - 91, y + 1, 90, 18, { cmd: 'vid.cueAdd', label: 'ADD', icon: 'plus' });
  K.button('vid.cueWords', x + w - 185, y + 1, 90, 18, { cmd: 'vid.cueWords', label: 'WORDS', icon: 'plus' });
  const cs = K.cols(x + 12, w - 20, [40, 32, 76, '1fr', 34, 18, 18], 3), hy = y + 32;
  const l = vid.cues(s);
  if (!l.length) return; // (HIG 8: no captions over nothing; ADD is in the title bar)
  ['BAR', 'LAYER', 'DOES', 'WIPE / WORDS', 'BEATS'].forEach((t, j) => K.label('vid.ch.' + j, cs[j][0], hy, cs[j][1], t, 'g5', 'small'));
  const play = vid.playing(), now = play ? vid.cueNow(s, vid.pos()) : [-1, -1, -1, -1], said = play ? vid.cueWordsNow(s, vid.pos()) : [-1, -1, -1, -1];
  K.elide('vid.cnow', x + 8, y + h - 15, w - 16, play ? 'NOW BAR ' + (Math.floor(vid.pos() / 16) + 1) + '. THE CUES IN FORCE ARE MARKED' : 'PLAY TO FOLLOW THE CUES', 'g5', 'small');
  l.forEach((cue, k) => {
    const ry = hy + 10 + k * 22, cut = /^CUT/.test(cue.do), words = cue.do === 'WORDS';
    if (now[cue.ch & 3] === k || said[cue.ch & 3] === k) G.fill(x + 6, ry, 3, 18, CHCOL[cue.ch & 3]);
    K.field('vid.cueBar' + k, cs[0][0], ry, cs[0][1], 18, bind('vid.cueBar', { k }, { label: null, ...barField(k) }));
    K.pick('vid.cueCh' + k, cs[1][0], ry, cs[1][1], 18, bind('vid.cueCh', { k }, { label: null, opts: ['1', '2', '3', '4'] }));
    K.pick('vid.cueDo' + k, cs[2][0], ry, cs[2][1], 18, bind('vid.cueDo', { k }, { label: null, opts: vid.CUE_DO }));
    // (a WORDS cue: its text where a wipe's name and beats are)
    if (words) K.textField('vid.cueText' + k, cs[3][0], ry, cs[4][0] + cs[4][1] - cs[3][0], 18, Object.assign(bind('vid.cueText', { k }), { elide: true, set: (/** @type {string} */ v) => C.exec('vid.cueText', { k, value: v }), allowEmpty: true, max: 49,
      placeholder: vid.get(s, cue.ch & 3, 'gen') === 'WORDS' ? 'its own words again' : 'layer ' + ((cue.ch & 3) + 1) + ' is not WORDS' }));
    else {
      K.button('vid.cueWipe' + k, cs[3][0], ry, cs[3][1], 18, Object.assign({ cmd: 'vid.wipeSheet', args: { k }, label: cut && cue.join?'DISSOLVE':vid.wipeName(cue.wipe | 0) }, cut ? { disabled: true } : {}));
      K.field('vid.cueBeats' + k, cs[4][0], ry, cs[4][1], 18, bind('vid.cueBeats', { k }, Object.assign({ label: null }, cut && !cue.join ? { disabled: true } : {})));
    }
    K.button('vid.cuePlay' + k, cs[5][0], ry, cs[5][1], 18, { cmd: 'vid.cuePlay', args: { k }, icon: 'play' });
    K.button('vid.cueDel' + k, cs[6][0], ry, cs[6][1], 18, { cmd: 'vid.cueDel', args: { k }, icon: 'del' });
  });
}

// The wipe sheet: the family's wipes as icons of their geometry (where the new picture has come at half way, amber;
// the old, blue), a page at a time; the cue's own running. A click gives the cue that wipe; with no cue, the wipe is
// picked to TRY. TRY runs the wipe once on the picture (the picked channel wiped in), no cue made.
/** @param {number} x @param {number} y @param {number} w @param {number} h @param {Song} s */
function wipes(x, y, w, h, s) {
  panel(x, y, w, h, 'WIPES', { right: 160 });
  const ui = /** @type {VidUi & { tryW?: number }} */ (vid.ui()), l = vid.cues(s), k = Host.clamp(ui.cue | 0, 0, Math.max(0, l.length - 1)), cue = l[k]?.do.startsWith('WIPE') ? l[k] : null;
  if (!vid.ready()) { K.elide('vid.wnone', x + 8, y + 40, w - 16, 'THE VSE-88 IS STARTING', 'g5', 'small'); return; }
  const nf = vid.wipeFamilies(), fams = Array.from({ length: nf }, (_, f) => vid.familyName(f)), picked = cue ? cue.wipe | 0 : (ui.tryW || 0) | 0;
  const script = V.wipeScriptButton(picked,cue?.ch ?? ui.sel);
  if (script) K.button('vid.wipeScript',x+w-79,y+1,78,18,{...script,label:'SCRIPT',font:'small'});
  const own = cue && (vid.chan(s,cue.ch).wprog ?? -1) >= 0;
  if (own) K.button('vid.cueOwn',x+w-(script?155:73),y+1,72,18,{...V.wipeChoice(k,-2),label:'ITS OWN',on:picked===-2});
  K.pick('vid.wipeFam', x + 8, y + 24, Math.min(150, w - 16), 18, bind('vid.wipeFam', {}, { label: null, opts: fams }));
  K.elide('vid.wfor', x + 166, y + 33, w - 240, cue ? (cue.join?'BAR '+(cue.bar+1):'CUE '+(k+1)) + ' · ' + vid.wipeName(cue.wipe | 0) : vid.wipeName(picked), 'ink', 'small');
  K.button('vid.wipeTry', x + w - 70, y + 24, 62, 18, { cmd: 'vid.wipeTry', args: cue ? { k, value:picked } : { value:picked }, label: 'TRY', icon: 'play' });
  // the cue's edge: SOFT, BORDER and its colour, REVERSE
  const ey = y + 48, ec = K.cols(x + 8, w - 16, ['1fr', '1fr', '1fr', 22], 4);
  if (cue) {
    K.field('vid.cueSoft', ec[0][0], ey, ec[0][1], 18, bind('vid.cueSoft', { k }, { label: 'SOFT', lw: 34 }));
    K.field('vid.cueBorder', ec[1][0], ey, ec[1][1], 18, bind('vid.cueBorder', { k }, { label: 'EDGE', lw: 34 }));
    K.pick('vid.cueBcol', ec[2][0], ey, ec[2][1], 18, bind('vid.cueBcol', { k }, { label: null, opts: vid.BCOLS }));
    K.button('vid.cueRev', ec[3][0], ey, ec[3][1], 18, { cmd: 'vid.cueRev', args: { k }, icon: 'flip' });
  }
  const list = vid.familyOf(Host.clamp(ui.fam | 0, 0, nf - 1)), cols = Math.max(2, Math.floor((w - 12) / 76)), tw = Math.floor((w - 16) / cols), th = Math.round(tw * 40 / 64) + 14;
  const rows = Math.max(1, Math.floor((h - 100) / th)), per = cols * rows, pages = Math.max(1, Math.ceil(list.length / per));
  const now = K.now();
  vid.wipeSlice(list,picked,per).forEach((id, j) => {
    const tx = x + 8 + (j % cols) * tw, ty = y + 72 + Math.floor(j / cols) * th, iw = tw - 6, ih = th - 16, on = picked === id, over = K.over(tx, ty, tw - 2, th - 2);
    G.fill(tx, ty, tw - 2, th - 2, on ? 'g14' : over ? 'g13' : 'g11');
    const ic = on || over ? vid.iconRunning(id, now, on ? cue : undefined) : vid.icon(id); // (under the pointer it runs too: Paul, 2026-12-12, "Why don't the wipes preview")
    if (ic) G.image(ic, tx + 2, ty + 2, iw, ih); else G.fill(tx + 2, ty + 2, iw, ih, 'black');
    if (on) G.frame(tx, ty, tw - 2, th - 2, 'amber', 2);
    K.elide('vid.wn' + j, tx + 2, ty + ih + 9, iw, vid.wipeName(id), on ? 'ink' : 'g6', 'small');
    K.region(tx,ty,tw-2,th-2,{id:'vid.wipe'+j,...V.wipeChoice(cue?k:null,id)});
  });
  if (pages > 1) K.seg('vid.wipePage', x + 8, y + h - 24, Math.min(w - 16, pages * 34), 18, Object.assign(bind('vid.wipePage', {}), { opts: Array.from({ length: pages }, (_, p) => String(p + 1)) }));
  else K.elide('vid.wcount', x + 8, y + h - 15, w - 16, list.length + ' WIPES · ' + vid.WIPE_COUNT + ' IN ALL', 'g5', 'small');
}

// BLOCKS (43.12): the boxes in a row (a tile each: its picture, its number, its seconds), + to add; the box picked
// opened below: its BACKGROUND, its TEXT, its MUSIC, its LENGTH, its WIPE in, how often it plays. ON AIR runs them in
// order, in a loop. ui/os/hires/channel.js keeps them and plays them.
/** @param {number} x @param {number} y @param {number} w @param {number} h */
function blocks(x, y, w, h) {
  const B = V.channel, list = B.boxes(), ui = vid.ui(), st = B.st();
  panel(x, y, w, h, 'PLAYLIST', { right: 110 });
  K.button('vid.blocksAir', x + w - 105, y + 1, 104, 18, { cmd: 'vid.blocksAir', label: st.on ? 'OFF AIR' : 'ON AIR', icon: 'power', col: 'rec' });
  const cols = 3, tw = Math.floor((w - 16) / cols), th = Math.round((tw - 6) * 0.625) + 16, rows = 2, per = cols * rows;
  const sel = Host.clamp(ui.box | 0, 0, Math.max(0, list.length - 1)), pg = B.page(), items = list.length < B.MAX ? list.length + 1 : list.length;
  for (let j = 0; j < per; ++j) {
    const n = pg * per + j; if (n >= items) break;
    const tx = x + 8 + (j % cols) * tw, ty = y + 26 + Math.floor(j / cols) * th, iw = tw - 6, ih = th - 16;
    if (n === list.length) { K.button('vid.boxAdd', tx + 2, ty + 2, iw, ih, { cmd: 'vid.boxAdd', icon: 'plus' }); continue; }
    const b = list[n], on = n === sel, air = st.on && st.at === n;
    G.fill(tx, ty, tw - 2, th - 2, on ? 'g14' : 'g11');
    const th0 = B.thumb(n); if (th0) G.image(th0, tx + 2, ty + 2, iw, ih); else { G.fill(tx + 2, ty + 2, iw, ih, 'black'); K.elide('vid.boxG' + j, tx + 4, ty + 2 + ih / 2, iw - 4, b.kind === 'AD' ? 'AD' : b.scene?.name || b.bg, 'g8', 'small', 'center'); }
    if (on || air) G.frame(tx, ty, tw - 2, th - 2, air ? 'rec' : 'amber', 2);
    K.elide('vid.boxN' + j, tx + 2, ty + ih + 9, iw, (n + 1) + ' · ' + (b.kind === 'AD' ? 'AD · ' : '') + b.secs + 'S' + (b.skip ? ' · SKIP' : b.every > 1 ? ' · 1/' + b.every : ''), b.skip ? 'g6' : 'ink', 'small');
    K.region(tx, ty, tw - 2, th - 2, { id: 'vid.box' + j, cmd: 'vid.boxPick', args: { n }, cursor: 'finger', click: () => C.exec('vid.boxPick', { n }), tip: 'Open item ' + (n + 1) + ', ' + (b.kind === 'AD' ? 'an ad for ' + B.adOf(b).name : b.scene?.name || b.bg) + (b.kind === 'AD' ? '' : b.kind === 'CARD' && b.text ? ' with its words' : b.kind === 'NONE' ? '' : ' with the ' + (b.kind === 'CLOCK' ? 'time' : 'weather')) });
  }
  const pages = B.pages();
  // (each page a button of vid.boxPage: a click with a command, as every control is. The page is the screen's own, not
  // the page of the box picked: with 6, 12 or 18 boxes the last page holds only the tile that adds one)
  if (pages > 1) K.seg('vid.boxPage', x + w - 8 - pages * 26, y + 26 + rows * th, pages * 26, 14, { items: Array.from({ length: pages }, (_, p) => ({ cmd: 'vid.boxPage', args: { value: p }, label: String(p + 1), icon: null, on: p === pg, tip: 'Page ' + (p + 1) + ' of the items' })), font: 'small', idOf: p => 'vid.boxPage' + p });
  // the box picked
  const b = list[sel]; if (!b) return;
  let ry = y + 26 + rows * th + 18;
  K.label('vid.boxT', x + 8, ry + 9, 80, 'ITEM ' + (sel + 1), 'ink', 'ui');
  const tc = K.cols(x + 90, w - 98, ['1fr', '1fr', '1fr', '1fr', '1fr'], 3);
  K.button('vid.boxLeft', tc[0][0], ry, tc[0][1], 18, { cmd: 'vid.boxMove', args: { n: sel, d: -1 }, icon: 'left' });
  K.button('vid.boxRight', tc[1][0], ry, tc[1][1], 18, { cmd: 'vid.boxMove', args: { n: sel, d: 1 }, icon: 'right' });
  K.button('vid.boxDup', tc[2][0], ry, tc[2][1], 18, { cmd: 'vid.boxDup', args: { n: sel }, icon: 'dup' });
  K.button('vid.boxSkip', tc[3][0], ry, tc[3][1], 18, { cmd: 'vid.boxSkip', args: { n: sel }, col: 'g6' });
  K.button('vid.boxDel', tc[4][0], ry, tc[4][1], 18, { cmd: 'vid.boxDel', args: { n: sel }, icon: 'del' });
  ry += 24;
  const cs = K.cols(x + 8, w - 16, ['1fr', '1fr'], 8);
  /** @template {object} X @param {string} id @param {X} [o] */
  const bb = (id, o) => Object.assign(C.bind(id, { n: sel }), B.RANGES[id] || {}, /** @type {X} */ (o || {}));
  const fc = K.cols(cs[1][0], cs[1][1], ['1fr', '1fr'], 3);
  if (b.kind === 'AD') { // (an ad: its pictures, its words and how they move are its own)
    const ad = B.adOf(b);
    K.pick('vid.boxKind', cs[0][0], ry, cs[0][1], 18, bb('vid.boxKind', { label: 'WORDS', lw: 54, opts: B.KINDS }));
    K.pick('vid.boxAd', cs[1][0], ry, cs[1][1], 18, bb('vid.boxAd', { label: null, opts: B.adNames() })); ry += 22;
    K.elide('vid.boxAdIs', x + 8, ry + 9, w - 16, 'AN AD, ' + Math.round(B.adMs(ad) / 1000) + 'S: TWO PICTURES, A WIPE, ITS WORDS ON CUES, MOVED', 'g5', 'small'); ry += 22;
    K.elide('vid.boxSays', x + 8, ry + 9, w - 16, 'IT SAYS ' + B.says(b), 'g5', 'small'); ry += 22;
  } else {
    const sceneName=b.scene?.name || b.bg;
    const width=b.scene?w-42:cs[0][1];
    K.label('vid.boxSceneLabel',cs[0][0],ry+9,42,'SCENE','ink','ui');
    K.menuButton('vid.boxBg',cs[0][0]+44,ry,width-44,18,{
      cmd:'vid.scenes',icon:'caret',label:G.fit(sceneName,width-72,'ui'),menuW:185,cols:2,
      tip:sceneName+'. Choose a scene to copy into the playlist.',
      items:()=>{
        const names=B.backgrounds(sel).slice(0,b.scene?-1:undefined);
        const item=(/** @type {string} */ label,/** @type {number} */ value)=>({cmd:'vid.boxBg',args:{n:sel,value},label});
        return [
          ...(names.length>B.BACKS.length?[{sep:true,label:'FROM THIS SONG'},...names.slice(B.BACKS.length).map((label,i)=>item(label,i+B.BACKS.length))]:[]),
          {sep:true,label:'GENERATORS'},...B.BACKS.map(item)
        ];
      }});
    if (!b.scene) K.pick('vid.boxPre', cs[1][0], ry, cs[1][1] - 26, 18, bb('vid.boxPre', { label: null, opts: B.presetsOf(b).map(p => p[0]), none: 'PRESET' }));
    K.button('vid.boxRandom', cs[1][0] + cs[1][1] - 22, ry, 22, 18, { cmd: 'vid.boxRandom', args: { n: sel }, icon: 'dice' }); ry += 22;
    K.pick('vid.boxKind', cs[0][0], ry, cs[0][1], 18, bb('vid.boxKind', { label: 'WORDS', lw: 54, opts: B.KINDS }));
    K.pick('vid.boxFont', fc[0][0], ry, fc[0][1], 18, bb('vid.boxFont', { label: null, opts: vid.FONTS.slice(0, vid.cartIn() ? 12 : 4) }));
    K.pick('vid.boxLook', fc[1][0], ry, fc[1][1], 18, bb('vid.boxLook', { label: null, opts: vid.LOOKS })); ry += 22;
    if (b.kind === 'CARD') K.textField('vid.boxText', x + 8, ry, w - 16, 18, Object.assign(bb('vid.boxText'), { set: (/** @type {string} */ v) => C.exec('vid.boxText', { n: sel, value: v }), allowEmpty: true, max: 49, placeholder: 'its words; / starts line 2' }));
    else K.elide('vid.boxSays', x + 8, ry + 9, w - 16, 'IT SAYS ' + B.says(b), 'g5', 'small');
    ry += 22;
  }
  K.textField('vid.boxCrawl', x + 8, ry, w - 16, 18, Object.assign(bb('vid.boxCrawl'), { label: 'CRAWL', lw: 54, set: (/** @type {string} */ v) => C.exec('vid.boxCrawl', { n: sel, value: v }), allowEmpty: true, max: 120, placeholder: 'a line along the bottom…' })); ry += 22;
  K.pick('vid.boxMusic', x + 8, ry, w - 16, 18, bb('vid.boxMusic', { label: 'MUSIC', lw: 54, opts: B.musics() })); ry += 22;
  const lc = K.cols(x + 8, w - 16, [104, '1fr', '1fr'], 4), lenOf = b.len || 'SECONDS';
  K.pick('vid.boxLen', lc[0][0], ry, lc[0][1], 18, bb('vid.boxLen', { label: null, opts: B.LENS }));
  if (lenOf === 'BARS') K.field('vid.boxBars', lc[1][0], ry, lc[1][1], 18, bb('vid.boxBars', { label: null, fmt: (/** @type {number} */ v) => v + (v === 1 ? ' BAR' : ' BARS') }));
  else if (lenOf === 'SONG') K.elide('vid.boxLenIs', lc[1][0] + 4, ry + 9, lc[1][1] - 4, b.music === 'SILENCE' ? (b.secs | 0) + 'S (SILENCE)' : 'ITS MUSIC\'S OWN', 'g5', 'small');
  else K.field('vid.boxSecs', lc[1][0], ry, lc[1][1], 18, bb('vid.boxSecs', { label: null, fmt: (/** @type {number} */ v) => v + 'S' }));
  K.field('vid.boxEvery', lc[2][0], ry, lc[2][1], 18, bb('vid.boxEvery', { label: null, fmt: (/** @type {number} */ v) => v > 1 ? 'EVERY ' + v : 'EVERY LOOP' })); ry += 22;
  { const o = bb('vid.boxWipe', { label: 'IN BY', lw: 54, opts: ['CUT'].concat(vid.WIPES) }), set0 = o.set; // (a wipe picked is seen on the picture at once)
    o.set = (/** @type {number} */ v) => { set0(v); if ((v | 0) > 0) vid.tryWipe((v | 0) - 1, vid.ui().sel | 0, Host.now()); };
    K.pick('vid.boxWipe', x + 8, ry, w - 16, 18, o); } ry += 24;
  if (ry + 10 < y + h) K.elide('vid.boxNow', x + 8, Math.min(y + h - 10, ry + 9), w - 16, !B.persisted ? 'UNSAVED PLAYLIST. REMOVE AN ITEM TO FREE SPACE.' : st.on ? 'ON THE AIR: ITEM ' + (st.at + 1) + ', LOOP ' + (st.loop + 1) + ' · ' + Math.max(0, Math.ceil((st.until - K.now()) / 1000)) + 'S LEFT' : 'OFF THE AIR. PREVIEW THE SELECTED ITEM', st.on ? 'rec' : 'g5', 'small');
}

// under the picture: the chip's load (FULL SCREEN is in the header) (read only: what the next frame costs, and the frame rate that
// leaves; Paul took the old meter for a slider that did nothing)
/** @param {number} x @param {number} y @param {number} w @param {number} h */
function under(x, y, w, h) {
  if (h < 24) return;
  G.fill(x, y, w, h, 'g12'); G.frame(x, y, w, h, 'g8');
  const by = y + Math.max(4, Math.floor((h - 20) / 2));
  const m = vid.meter(), lx = x + 8, lw = w - 14;
  K.label('vid.loadL', lx, by + 10, 70, 'CHIP LOAD', 'g6', 'small');
  const sx = lx + 72, sw = lw - 72 - 96, n = 16;
  for (let k = 0; k < n; ++k) {
    const f = m ? m.next / m.budget : 0, lit = f * n / 2 > k, col = k < n / 2 ? 'play' : k < n * 3 / 4 ? 'amber' : 'rec';
    G.fill(sx + Math.round(k * sw / n), by + 3, Math.max(2, Math.round(sw / n) - 2), 14, lit ? col : 'well');
  }
  K.label('vid.load', sx + sw + 6, by + 10, 90, m ? Math.round(m.next / m.budget * 100) + '% · ' + (Math.round(m.rate * 10) / 10) + ' FPS' : '—', 'ink', 'small');
  K.region(lx, by, lw, 20, { id: 'vid.meter', tip: 'Read only: what a frame costs the chip. Past the green, the frame rate falls' });
}

})();
