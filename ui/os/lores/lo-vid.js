// VID on touch. Sequence keeps the picture beside the selected layer.
// Clip Details exposes individual cue events, exits, words and wipe timing.
(function () {
'use strict';
const M = window.S88, G = window.S88G, K = window.S88K, V = window.S88V, C = window.S88C, LO = /** @type {S88LoRes} */ (V.lo), vid = V.vid;
const A = window.S88App, VP = A.vidParts, CH = [0, 1, 2, 3], SLOTS = VP.SLOTS, CHCOL = VP.CHCOL;
const BL = () => V.channel; // (BLOCKS: os/hires/channel.js)
LO.EXCLUDE = LO.EXCLUDE || {};
LO.EXCLUDE['vid.title'] = 'Save a title from the Script preview opened by New Title.';
LO.EXCLUDE['vid.backdrop'] = 'Run a backdrop in Script to save the scene without placing a clip.';
LO.EXCLUDE['vid.scenes'] = 'The large scene menu opens Paint, Motion and 3D. The plus in Sequence opens the same editors on touch.';
LO.EXCLUDE['vid.more'] = 'The touch view menu already lists the additional video tools.';
LO.SHEETS.layerDefaults=s=>({title:'SET LAYER DEFAULT',per:1,items:V.layerDefaults(!!s.args?.paint)});
LO.SHEETS.videoPreview=()=>({title:'PREVIEW SCENE',per:1,items:V.sceneItems(vid.previewScenes(M.song))});
LO.EXCLUDE['vid.timeMenu'] = LO.EXCLUDE['vid.timeZoom'] = 'The wide Sequence ruler zooms. Touch shows eight bars at a time.';
LO.EXCLUDE['vid.view'] = "HI-RES's right-hand panel: LO-RES has its panels as views of its own (lo.view)";
LO.EXCLUDE['vid.source'] = "HI-RES's SOURCE panel: LO-RES's CHANNEL view is the card and the source's page in one";
LO.EXCLUDE['vid.boxPage'] = "HI-RES's pages of six tiles: LO-RES lists every box in one scrolling view";
LO.EXCLUDE['vid.fullOff'] = 'Escape: on LO-RES a tap on the picture leaves FULL SCREEN';
// Keep each command's original preset number when grouping clips for touch.
/** @type {any} */ (LO).sheetWhen.clipMangles = (/** @type {any} */ s) => s.k >= 0 && !!vid.cues(M.song)[s.k];
/** @type {any} */ (LO).sheetWhy.clipMangles = () => 'Choose a clip first';
LO.SHEETS.clipMangles = s => {
  const tools=vid.mangleMenu(s.k), step=A.help.step(), target=step && A.help.clipTarget(step);
  // Move the relevant family to the top without changing the SPL preset numbers.
  if (target && target.k===s.k) {
    const name=target.need==='mirror'?'11-mirror':step?.clipTool;
    const i=tools.findIndex(it=>A.clipTools[(it.args?.value??0)-1]?.name===name);
    if (i>0) tools.unshift(...tools.splice(i,1));
  }
  // Put the two ways to revisit a change together above the presets.
  const adjust=vid.adjustClip(s.k);
  const q=vid.cues(M.song)[s.k], settings=q && vid.clipSettings(M.song,q);
  const shortcut=settings && adjust && !target && tools[0]?.args?.value===adjust.value ? tools.shift() : null;
  const rows=K.groupRows(tools)?.rows || [];
  const items=/** @type {LoItem[]} */ (rows.map(it=>it.sep ? {head:it.label} :
    {cmd:it.cmd,args:it.args,label:it.label,icon:it.icon,tip:it.tip}));
  if (shortcut) items.unshift({cmd:shortcut.cmd,args:shortcut.args,label:shortcut.label,icon:shortcut.icon,tip:shortcut.tip});
  if (settings) items.unshift({cmd:'vid.mangle',args:{k:s.k,bypass:settings.bypass?0:1},
    label:settings.bypass?'RESTORE':'BYPASS',icon:'flip',hint:'BAR '+(q.bar+1)});
  return {title:'MANGLE THIS CLIP',per:2,items};
};
LO.SHEETS.clipChoice = s => {
  const trial=vid.loopPreview()?.trial;
  if (!trial || trial.k!==s.k || trial.value!==s.p) return {title:'PREVIEW ENDED',items:[]};
  const control=vid.trialControls(trial)[s.i];
  if (!control?.opts) return {title:'NO CHOICES',items:[]};
  return {title:control.label,per:1,items:control.opts.map((label,i)=>({
    label,on:i===control.get(),cmd:'list.choose',act:()=>control.set(i)
  }))};
};
LO.SHEETS.backdrops = () => ({title:'BACKDROPS',per:1,items:vid.backdrops});
const chipPictures={label:'CHIP PICTURES',cmd:'lo.sheet',args:{kind:'chipPictures'},icon:'pVid'};
LO.SHEETS.chipPictures=()=>({title:'CHIP PICTURES',per:1,items:V.chipPictures()});
LO.SHEETS.newPicture = () => {
  const items=/** @type {LoItem[]} */ (vid.newSceneMenu());
  const preview=C.can('vid.previewLoop',vid.backdrops[0].args);
  if (preview) items.push({...vid.backdrops[0],label:'NEW BACKDROP'});
  items.push(V.newTitle(),chipPictures);
  if (preview) {
    const saved=V.sceneItems(vid.previewScenes(M.song));
    if (saved.length) items.push({head:'TRY A SCENE'},...saved);
  }
  return {title:'SCENES',per:G.W>=300?2:1,items};
};
LO.SHEETS.sceneLinks = s => {
  const {ch=vid.ui().sel,k=vid.ui().cue}=s.args || {};
  return {title:'LINKED CLIPS',per:1,items:vid.linkItems(M.song,vid.clipLinks(M.song,ch,k)||[],k,ch)};
};
LO.SHEETS.placePicture = s => {
  const {ch=vid.ui().sel,bar=0}=s.args || {};
  const scenes=V.sceneItems(vid.sceneChoices(M.song,ch,bar));
  const items=scenes.length===1 ? [...LO.SHEETS.newPicture(s).items,...scenes] : scenes;
  return {title:'PLACE   LAYER '+(ch+1)+'   BAR '+(bar+1),per:G.W>=300?2:1,items};
};
LO.SHEETS.videoScenes = s => {
  const q=s.k==null ? null : vid.cues(M.song)[s.k];
  const ch=q?.ch ?? s.i ?? vid.ui().sel;
  const layer=vid.chan(M.song,ch);
  const slot=q ? q.slot??-1 : layer.gen==='CLIP'?layer.clip:null;
  const items=V.sceneItems(vid.sceneChoices(M.song,ch,q?.bar)).map(it=>({...it,
    on:q?.generator!=null ? it.args.generator===q.generator : it.args.slot===slot}));
  return {title:'LAYER '+(ch+1)+(q?'   BAR '+(q.bar+1):' DEFAULT'),per:1,items};
};
// ---- the choices, as LO.pick lists them
const tracks = () => ['NONE'].concat(M.song.tracks.map(t => t.name));
const O = /** @type {Record<string, (a: any) => any[]>} */ ({
  'vid.gen': () => vid.GENS, 'vid.blend': () => vid.BLENDS, 'vid.font': () => vid.FONTS, 'vid.look': () => vid.LOOKS, 'vid.trig': () => vid.TRIGS,
  'vid.clip': () => SLOTS.map(k => VP.slotName(M.song, k)), 'vid.from': tracks, 'vid.fps': () => ['30 FPS', '25 FPS'], 'vid.wide': () => ['320x200', 'WIDE 384x216'],
  'vid.pulse': () => vid.PULSES, 'vid.screen': () => vid.SCREENS, 'vid.aa': () => vid.AAS, 'vid.karaFrom': tracks, 'vid.libSlot': () => SLOTS.map(k => VP.slotName(M.song, k)),
  'vid.libLen': () => ['MOST'].concat(vid.LIB_FRAMES.map(k => k + ' FRAMES')), 'vid.cueCh': () => ['1', '2', '3', '4'], 'vid.cueBcol': () => vid.BCOLS, 'vid.cueDo': () => vid.CUE_DO, 'vid.join': () => ['CUT','DISSOLVE','WIPE'],
  'vid.wipeFam': () => Array.from({ length: vid.ready() ? vid.wipeFamilies() : 0 }, (_, f) => vid.familyName(f)),
  'vid.wipePage': () => Array.from({ length: wipePages() }, (_, p) => 'PAGE ' + (p + 1)),
  'vid.knob': a => (vid.knobList(M.song, a.ch | 0)[a.j | 0] || {}).opts || [],
  'vid.boxBg': a => BL().backgrounds(a.n), 'vid.boxKind': () => BL().KINDS, 'vid.boxFont': () => vid.facesIn(), 'vid.boxLook': () => vid.LOOKS,
  'vid.boxAd': () => BL().adNames(), 'vid.boxMusic': () => BL().musics(), 'vid.boxLen': () => BL().LENS, 'vid.boxWipe': () => ['CUT'].concat(vid.WIPES),
  'vid.boxPre': a => { const b = BL().boxes()[a.n | 0]; return b ? BL().presetsOf(b).map((/** @type {any[]} */ p) => p[0]) : []; },
});
Object.assign(LO.opts, O);
// ---- rows
const idOf = (/** @type {string} */ cmd, /** @type {any} */ args) => 'lo.vd.' + cmd.slice(4) + Object.values(args || {}).join('.');
// a value as a bar (its range the command's, VID's or BLOCKS')
/** @param {string} cmd @param {any} args @param {string} label @param {string} col @param {any} [o] */
const bar = (cmd, args, label, col, o) => ({ h: LO.ROW, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) =>
  LO.bar(idOf(cmd, args), x, y, w, h, Object.assign(VP.bind(cmd, args), BL().RANGES[cmd] || {}, o || {}), label, col || 'select') });
/** @param {string} cmd @param {any} args @param {string} label @param {any} [o] */
const num = (cmd, args, label, o) => ({ h: LO.ROW, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) =>
  LO.num(idOf(cmd, args), x, y, w, h, Object.assign(VP.bind(cmd, args), BL().RANGES[cmd] || {}, { label }, o || {})) });
const pick = (/** @type {string} */ cmd, /** @type {any} */ args, /** @type {string} */ label) => ({ pick: cmd, args, label });
/** @param {string} cmd @param {any} args @param {string} label @param {string | null} icon @param {any} [o] */
const btn = (cmd, args, label, icon, o) => ({ btn: Object.assign({ cmd, args, label, icon }, o || {}) });
// Let the command supply the same artwork as the large display.
const action = (/** @type {string} */ cmd, /** @type {any} */ args, label='', o={}) =>
  btn(cmd,args,label,C.iconOf(cmd,args),o);
const field = (/** @type {string} */ cmd, /** @type {any} */ args, /** @type {number} */ max) => ({ field: cmd, args, max, upper: true });
// the picture, as big as it goes in the width it is given (at most its rows' height)
function picture(/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) {
  if (!vid.ready() && vid.state !== 'NONE') vid.load();
  vid.pump(K.now());
  const pw = Math.min(w, h * vid.W / vid.H), ph = pw * vid.H / vid.W, px = x + (w - pw) / 2;
  G.fill(px, y, pw, ph, 'black'); const cv = vid.canvas(); if (cv) { G.image(cv, px, y, pw, ph); vid.drawSing(px, y, pw, ph); }
  const ui = /** @type {any} */ (vid.ui()), soc = ui.social || 'OFF';
  let fx = px, fy = y, fw = pw, fh = ph;
  if (soc !== 'OFF') {
    const ratio = soc === '9:16' ? 9 / 16 : soc === '1:1' ? 1 : 16 / 9;
    if (pw / ph > ratio) { fw = Math.max(24, Math.round(ph * ratio)); fx = px + Math.round((pw - fw) / 2); }
    else { fh = Math.max(24, Math.round(pw / ratio)); fy = y + Math.round((ph - fh) / 2); }
    G.alpha(0.6);
    if (fx > px) { G.fill(px, y, fx - px, ph, 'black'); G.fill(fx + fw, y, px + pw - (fx + fw), ph, 'black'); }
    if (fy > y) { G.fill(px, y, pw, fy - y, 'black'); G.fill(px, fy + fh, pw, y + ph - (fy + fh), 'black'); }
    G.alpha(1);
    G.frame(fx, fy, fw, fh, 'amber', 1);
  }
  if (ui.titleCard && fh >= 44) {
    const ch = 22, cy = fy + fh - ch - 4, cx = fx + 4, cw = Math.max(24, fw - 8);
    G.alpha(0.78); G.fill(cx, cy, cw, ch, 'black'); G.alpha(1);
    G.frame(cx, cy, cw, ch, 'amber', 1);
    K.elide('lo.vd.tc1', cx + 3, cy + 7, cw - 6, String(M.song.name || 'UNTITLED').toUpperCase(), 'white', 'small', 'center');
    K.elide('lo.vd.tc2', cx + 3, cy + 16, cw - 6, (M.song.bpm || 120) + ' BPM · ' + String(M.song.scale || 'MAJOR'), 'amber', 'small', 'center');
  }
}
const picRow = (/** @type {number} */ h) => ({ h, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ hh) => picture(x, y, w, hh) });
// the channel buttons: which one CHANNEL shows
/** @param {number} [step] */
const chans = step => ({ row: CH.map(i => {
  const layer=step==null ? vid.chan(M.song,i) : vid.pictureAt(M.song,i,step);
  const label=layer.gen==='CLIP' ? vid.sceneChoice(M.song,layer.clip)?.hint || 'CLIP' : vid.pictureLabel(M.song,layer).slice(0,8);
  return btn('vid.sel',{ch:i},(i+1)+' '+label,null,{on:vid.ui().sel===i,col:CHCOL[i]});
}) });

// ======================================================================= the views
function pictureRows(/** @type {number} */ w, /** @type {number} */ room) {
  const s = M.song, rows = /** @type {any[]} */ ([picRow(Math.min(Math.round(w * vid.H / vid.W), Math.max(60, room - 4 * (LO.ROW + LO.GAP) - 30)))]);
  rows.push({ row: [btn('vid.full', {}, 'FULL SCREEN', 'full'), { label: vid.meter() ? 'CHIP ' + Math.round(/** @type {VidMeter} */ (vid.meter()).next / /** @type {VidMeter} */ (vid.meter()).budget * 100) + '% · ' + Math.round(/** @type {VidMeter} */ (vid.meter()).rate) + ' FPS' : '', col: 'g5' }] });
  for (const i of CH) {
    const block=vid.layerBlock(s,i), args={ch:i};
    rows.push({row:[
      {...btn('vid.sel',args,String(i+1),null,{on:(vid.ui().sel|0)===i,col:CHCOL[i]}),w:26},
      bar('vid.fader',args,block?.short || vid.pictureLabel(s,vid.chan(s,i)),block?'g6':CHCOL[i]),
      {...action('vid.mute',args,'',{col:'g6'}),w:28},
      {...action('vid.solo',args,'',{col:'amber',ink:'black'}),w:28}
    ]});
  }
  return rows;
}
function channelRows() {
  const s = M.song, i = vid.ui().sel | 0, a = { ch: i }, gen = vid.get(s, i, 'gen'), list = vid.knobList(s, i), pre = vid.PRESETS[gen] || [], env = !!vid.get(s, i, 'env.on');
  const rows = /** @type {any[]} */ ([chans(), { row: [pick('vid.gen', a, 'TYPE'), btn('vid.random', a, pre.length ? 'RANDOM' : 'NEW SEED', 'dice')] }]);
  const scenes=[];
  if (vid.of(s).generators?.length || A.motion.pictureSlots(s).length) {
    scenes.push(btn('lo.sheet',{kind:'videoScenes',i},'SET SCENE','caret',{leads:['vid.layer']}));
    scenes.push({...btn('lo.sheet',{kind:'videoPreview'},'','vidSolo',{tip:'Preview a scene on its own',leads:['vid.previewLoop']}),w:28});
  }
  if (gen!=='CLIP') scenes.push(btn('vid.capture',a,'SAVE AS SCENE','vidCapture'));
  if (scenes.length) rows.push({row:scenes});
  const block=vid.layerBlock(s,i);
  if (block) rows.splice(1,0,{row:[{label:block.label},btn(block.cmd,a,block.action,'vidSolo',{tip:block.tip,on:false})]});
  for (let k = 0; k < pre.length; k += 4) rows.push({ row: pre.slice(k, k + 4).map((p, j) => btn('vid.preset', { ch: i, k: k + j }, p[0], null)) });
  if (gen === 'WORDS') rows.push(Object.assign(field('vid.text', a, 49), { o: { allowEmpty: true, placeholder: vid.wordsHint(s, i) } }), { row: [pick('vid.font', a, 'FONT'), pick('vid.look', a, 'LOOK')] });
  if (gen === 'CLIP' && vid.chan(s,i).clip<vid.CLIP_SLOTS && !vid.clips(s)[vid.chan(s,i).clip]) rows.push(pick('vid.clip', a, 'CLIP'), btn('vid.clipFill', { slot: vid.chan(s,i).clip }, 'FILL FROM THE LIBRARY', 'open'));
  else if (gen === 'CLIP' && vid.chan(s,i).clip<vid.CLIP_SLOTS) rows.push(pick('vid.clip', a, 'CLIP'), { row: [num('vid.loopA', a, 'FROM'), num('vid.loopB', a, 'TO'), btn('vid.ping', a, 'PING-PONG', null)] });
  const design=(/** @type {string} */ key, /** @type {string} */ label)=>{
    const choice=pick('vid.'+key,a,label), script=V.pixelScriptButton(i,key);
    rows.push(script ? {row:[choice,{w:32,btn:script}]} : choice);
  };
  if (gen==='USER' && vid.pixDesigns(s,'GEN').length) design('prog','DESIGN');
  if (vid.pixDesigns(s,'FX').length) design('fx','EFFECT');
  if (vid.pixDesigns(s,'WIPE').length) design('wprog','OWN WIPE');
  const controls = Object.fromEntries(list.flatMap((d, j) => d.control ? [[j, d.control]] : []));
  for (const { k: j, heading } of V.faceRows(controls, list.map((_, j) => j))) {
    const d = list[j]; if (d.unused) continue;
    if (heading) rows.push({ head: heading });
    if (d.control) rows.push(LO.faceRow({ ...d.control, tip: d.tip }, 'vid.knob', { ch: i, j }, 255, d.control.start ?? 0, CHCOL[i]));
    else rows.push(d.opts ? pick('vid.knob', { ch: i, j }, d.label) : bar('vid.knob', { ch: i, j }, d.label, CHCOL[i], { min: 0, max: d.max, fmt: d.fmt || (v => String(v)) }));
  }
  rows.push({ head: 'IN THE PICTURE' }, pick('vid.blend', a, 'BLEND'));
  const slot = vid.chan(s, i).clip, clip = gen === 'CLIP' && vid.clips(s)[slot];
  if (!clip) rows.push(bar('vid.seed', a, 'SEED', CHCOL[i]), bar('vid.speed', a, 'SPEED', CHCOL[i]));
  else if (!vid.knobs(s, i)[7]) {
    rows.push(pick('paint.beats', { slot }, 'LOOP'));
    if (!clip.beats) rows.push(bar('vid.speed', a, 'SPEED', CHCOL[i]));
  }
  rows.push(btn('motion.layer', a, 'MOVE', null));
  rows.push({ head: 'WHAT PLAYS IT' }, pick('vid.from', a, 'NOTES FROM'), { row: [btn('vid.env', a, 'ENVELOPE', 'smooth'), btn('vid.level', a, 'LEVEL', 'meter')] }, pick('vid.trig', a, 'STARTS ON'));
  if (env) ['vid.a', 'vid.d', 'vid.s', 'vid.r'].forEach(id => rows.push(bar(id, a, C.labelOf(id, a), CHCOL[i])));
  return rows;
}
function setupRows() {
  const m = vid.master(M.song), k = vid.kara(M.song), miss = vid.cartMissing(M.song), ui = /** @type {any} */ (vid.ui()), soc = ui.social || 'OFF';
  return [{ head: 'SOCIAL FORMAT' },
    { row: [['OFF', 'FULL'], ['16:9', '16:9 YT'], ['9:16', '9:16'], ['1:1', '1:1']].map(([f, lab]) => btn('vid.social', { format: f }, lab, null, { on: soc === f, col: 'amber', ink: 'ink' })) },
    { row: [btn('vid.titleCard', {}, 'TITLE CARD', 'vidType', { on: !!ui.titleCard, col: 'amber', ink: 'ink' }), btn('vid.snapshot', {}, 'SNAPSHOT PNG', 'save', { col: 'play', ink: 'ink' })] },
    { row: [pick('vid.fps', {}, 'RATE'), pick('vid.wide', {}, 'SIZE')] }, pick('vid.screen', {}, 'SCREEN'), pick('vid.aa', {}, 'ANTIALIAS'), pick('vid.pulse', {}, 'PULSE'),
    m.pulse ? bar('vid.depth', {}, 'PULSE DEPTH', 'amber') : null, bar('vid.trails', {}, 'SMEAR', 'amber'), vid.of(M.song).wide ? null : bar('vid.echo', {}, 'STUTTER', 'amber'),
    m.echo && !vid.of(M.song).wide ? bar('vid.echoMix', {}, 'STUTTER MIX', 'amber') : null, bar('vid.scan', {}, 'SCANLINES', 'amber'),
    { head: 'TYPE CARTRIDGE 1' }, action('vid.cart', {}, vid.cartIn() ? 'EJECT CARTRIDGE' : 'LOAD CARTRIDGE', { col: miss.length ? 'rec' : undefined }),
    { text: vid.cartIn() ? 'ITS FACES: ' + vid.FONTS.slice(vid.CART.first, vid.DISK.first).join(' ') : miss.length ? 'THIS SONG WANTS IT: ' + miss.join(', ') : 'OUT: WORDS HAS FOUR FACES', col: miss.length ? 'rec' : 'g5' },
    { head: 'FACES DISK 1' }, btn('vid.disk', {}, vid.diskIn() ? 'IN: TAKE IT OUT' : 'OUT: PUT IT IN', 'save', { col: vid.diskMissing(M.song).length ? 'rec' : undefined }), // (43.32)
    { text: vid.diskIn() ? 'ITS FACES: ' + vid.FONTS.slice(vid.DISK.first).join(' ') : vid.diskMissing(M.song).length ? 'THIS SONG WANTS IT: ' + vid.diskMissing(M.song).join(', ') : 'OUT: ITS EIGHT FACES ARE SANS', col: vid.diskMissing(M.song).length ? 'rec' : 'g5' },
    { head: 'KARAOKE' }, { row: [btn('vid.kara', {}, 'KARAOKE', 'rename'), btn('vid.karaBars', {}, 'PITCH BARS', null)] }, pick('vid.karaFrom', {}, 'SINGER'),
    btn('vid.karaSing', {}, vid.singing() && V.kara.st ? 'SING ALONG · SCORE ' + V.kara.pct() : 'SING ALONG', 'singer', null),
    { text: k.on ? (vid.titleNow && vid.titleNow.l1 ? vid.titleNow.l1 : 'THE LINES SHOW WHILE IT PLAYS') : 'OFF', col: 'g5' },
    btn('vid.render', {}, A.render.job ? 'STOP THE RENDER' : 'RENDER KARAOKE', A.render.job ? 'stop' : 'export', { col: A.render.job ? 'rec' : undefined }), { text: A.render.line() || 'A FILM FILE OF THE WHOLE SONG', col: 'g5' }]; // (43.30)
}
const clipFields = (/** @type {any} */ a, /** @type {string[]} */ ids) => ids.map(id => ({ row: [{ label: C.labelOf(id, a), col: 'g5', w: 64 }, Object.assign(field(id, a, 200), { w: '1fr' })] }));
function clipsRows() {
  const s = M.song, sel = vid.ui().clip | 0, c = vid.clips(s)[sel];
  const rows = /** @type {any[]} */ ([{ text: 'CLIP MEMORY ' + Math.round(vid.clipBytes(s) / 1024) + ' OF ' + Math.round(vid.CLIP_RAM / 1024) + ' KB', col: 'g5' }]);
  SLOTS.forEach(k => { const q = vid.clips(s)[k]; rows.push({ row: [Object.assign(btn('vid.clipPick', { slot: k }, VP.slotName(s, k) + (q ? ' · ' + q.n + 'F' : ''), null, { on: k === sel }), { w: '4fr' }),
    btn('vid.clipImport', { slot: k }, '', 'import'), action('vid.clipTest', { slot:k }), q ? btn('vid.clipDel', { slot: k }, '', 'del') : { label: '' }] }); });
  rows.push({ head: 'SLOT ' + (sel + 1) });
  if (!c) rows.push({ text: 'EMPTY: A FILE, THE TEST CARD, OR A FILM', col: 'g5' }, btn('vid.clipFill', { slot: sel }, 'THE LIBRARY', 'open'));
  else rows.push(...clipFields({ slot: sel }, ['vid.clipName', 'vid.clipNote', 'vid.clipTitle', 'vid.clipYear', 'vid.clipCat', 'vid.clipLicence']));
  return rows;
}
// the library's kinds: the films, CLIP ART DISK 1, PHOTO DISK 1 (43.37, os/app/art.js)
const ART = A.art;
const kinds = () => ({ row: ART.KINDS.map((t, j) => btn('vid.libKind', { value: j }, t, null, { on: ART.kind() === j })) });
// a drawer's buttons, three to a row
const drawerRows = (/** @type {string} */ cmd, /** @type {string[]} */ cats, /** @type {number} */ cur) => { const out = []; for (let k = 0; k < cats.length; k += 3) out.push({ row: cats.slice(k, k + 3).map((c, j) => btn(cmd, { value: k + j }, c, null, { on: k + j === cur })) }); return out; };
/** @type {string[] | null} */ let loHex = null;
const loPal = () => loHex || (loHex = A.paint.defPal().map((/** @type {number} */ c) => '#' + ((c >> 8) & 15).toString(16) + ((c >> 4) & 15).toString(16) + (c & 15).toString(16)));
function artRows() {
  const list = ART.icons(), cats = ART.iconCats(), cat = ART.artCat(), sel = vid.ui().art | 0;
  if (!list.length) return [kinds(), { text: 'THE CLIP ART DISK COMES IN FROM CLIPART/ICONS.JSON', col: 'g5' }];
  const rows = /** @type {any[]} */ ([kinds(), { text: 'CLIP ART DISK 1: ' + list.length + ' ICONS DRAWN FOR THE MACHINE', col: 'g5' }, ...drawerRows('vid.artCat', cats, cat)]);
  const inn = ART.inCat(cat), cols = LO.R.w >= 400 ? 8 : 6;
  for (let k = 0; k < inn.length; k += cols) rows.push({ h: 40, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w) => {
    const cs = K.cols(x, w, Array(cols).fill('1fr'), 2), P = loPal();
    inn.slice(k, k + cols).forEach(({ q, k: kk }, j) => { const [tx, tw] = cs[j], on = kk === sel, sc = 2, ox = tx + (tw - q.w * sc) / 2;
      G.fill(tx, y, tw, 40, on ? 'g13' : 'g11'); G.pixmap('art.' + q.id + '.' + sc, q.w, q.h, sc, (i, jj) => { const v = q.px[jj * q.w + i]; return v ? P[v] : null; }, ox, y + 4);
      if (on) G.frame(tx, y, tw, 40, 'amber', 2);
      K.region(tx, y, tw, 40, { id: 'lo.vd.art' + kk, cmd: 'vid.artPick', args: { k: kk }, cursor: 'finger', tip: q.name, click: () => C.exec('vid.artPick', { k: kk }) }); });
  } });
  const q = ART.icon(), room = ART.room(M.song, vid.ui().clip | 0);
  rows.push({ head: q ? q.name : 'AN ICON' }, pick('vid.artSize', {}, 'SIZE'), { row: [pick('vid.libSlot', {}, 'INTO'), btn('vid.artPut', {}, room ? 'PUT IN SLOT' : 'NO ROOM', 'import')] }, btn('vid.artBrush', {}, 'STAMP IN PAINT', 'pencil'));
  return rows;
}
function photoRows() {
  const list = ART.photos(), cats = ART.photoCats(), cat = ART.photoCat(), sel = vid.ui().photo | 0;
  if (!list.length) return [kinds(), { text: 'THE PHOTO DISK COMES IN FROM PHOTOS/INDEX.JSON', col: 'g5' }];
  const rows = /** @type {any[]} */ ([kinds(), { text: 'PHOTO DISK 1: ' + list.length + ' STOCK PHOTOS, FREE OF RIGHTS', col: 'g5' }, ...drawerRows('vid.photoCat', cats, cat)]);
  const inn = ART.photosIn(cat), cols = LO.R.w >= 400 ? 4 : 3;
  for (let k = 0; k < inn.length; k += cols) rows.push({ h: 44, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w) => {
    const cs = K.cols(x, w, Array(cols).fill('1fr'), 2);
    inn.slice(k, k + cols).forEach(({ p, k: kk }, j) => { const [tx, tw] = cs[j], img = ART.thumb ? ART.thumb(p) : null, on = kk === sel;
      G.fill(tx, y, tw, 44, 'black');
      if (img && img.complete && img.naturalWidth) G.image(img, tx, y, tw, 44); else K.elide('lo.vd.photoT' + kk, tx + 2, y + 22, tw - 4, p.name, 'g8', 'small', 'center');
      if (on) G.frame(tx, y, tw, 44, 'amber', 2);
      K.region(tx, y, tw, 44, { id: 'lo.vd.photo' + kk, cmd: 'vid.photoPick', args: { k: kk }, cursor: 'finger', tip: p.name, click: () => C.exec('vid.photoPick', { k: kk }) }); });
  } });
  const p = ART.photo(), room = ART.room(M.song, vid.ui().clip | 0);
  if (p) rows.push({ head: p.name }, { text: String(p.title || '').toUpperCase(), col: 'g5' }, { text: (p.author ? 'BY ' + p.author + ' · ' : '') + (p.licence || ''), col: 'g5' });
  rows.push({ row: [pick('vid.libSlot', {}, 'INTO'), btn('vid.photoPut', {}, room ? 'PUT IN SLOT' : 'NO ROOM', 'import')] }, btn('vid.photoPaint', {}, 'RETOUCH IN PAINT', 'pencil'));
  return rows;
}
function libraryRows() {
  if (ART.kind() === 1) return artRows();
  if (ART.kind() === 2) return photoRows();
  const L0 = vid.library(), sel = Math.min(vid.ui().lib | 0, Math.max(0, L0.length - 1)), n = vid.libCount(M.song, vid.libTarget(M.song));
  if (!L0.length) return [kinds(), { text: 'THE LIBRARY COMES IN FROM CLIPS/INDEX.JSON', col: 'g5' }];
  const rows = /** @type {any[]} */ ([kinds(), { text: L0.length + ' FILMS, THE MACHINE\'S AND THE PRELINGER ARCHIVES\'', col: 'g5' }]);
  // the films, a tile each: its loop running when picked
  const cols = LO.R.w >= 400 ? 4 : 3;
  for (let k = 0; k < L0.length; k += cols) rows.push({ h: 44, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w) => {
    const cs = K.cols(x, w, Array(cols).fill('1fr'), 2);
    L0.slice(k, k + cols).forEach((f, j) => { const kk = k + j, [tx, tw] = cs[j], img = vid.libLoad(f), on = kk === sel;
      G.fill(tx, y, tw, 44, 'black');
      if (img && img.complete && img.naturalWidth) { const fr = on ? Math.floor(K.now() * 12 / 1000) % 64 : 0, fw = img.naturalWidth / 8, fh = img.naturalHeight / 8; G.imagePart(img, (fr % 8) * fw, Math.floor(fr / 8) * fh, fw, fh, tx, y, tw, 44); }
      else K.elide('lo.vd.libT' + kk, tx + 2, y + 22, tw - 4, f.name, 'g8', 'small', 'center');
      if (on) G.frame(tx, y, tw, 44, 'amber', 2);
      K.region(tx, y, tw, 44, { id: 'lo.vd.lib' + kk, cmd: 'vid.libPick', args: { k: kk }, cursor: 'finger', tip: f.name + ', ' + f.year, click: () => C.exec('vid.libPick', { k: kk }) }); });
  } });
  rows.push({ head: (L0[sel] || {}).name || 'A FILM' }, ...clipFields({ k: sel }, ['vid.libName', 'vid.libNote', 'vid.libTitle', 'vid.libYear', 'vid.libCat', 'vid.libLicence']),
    { row: [pick('vid.libSlot', {}, 'INTO'), pick('vid.libLen', {}, '')] }, n ? btn('vid.libPut', {}, 'PUT IN SLOT ' + (vid.libTarget(M.song) + 1) + ' · ' + n + ' FRAMES', 'import') : btn('lo.view', { page: 'vid', v: 'clips' }, 'NO ROOM · SEE CLIPS', 'open'));
  return rows;
}
// (a cue's wipe: picked on WIPES, which shows it)
const toWipes = (/** @type {number} */ k) => { C.exec('vid.wipeSheet', { k }); C.exec('lo.view', { page: 'vid', v: 'wipes' }); };
let jumpCue=-1, jumpRow=-1;
function cuesRows() {
  const l = vid.cues(M.song), play = vid.playing(), now = play ? vid.cueNow(M.song, vid.pos()) : [-1, -1, -1, -1], said = play ? vid.cueWordsNow(M.song, vid.pos()) : [-1, -1, -1, -1];
  const rows = /** @type {any[]} */ ([{ row: [btn('vid.cueAdd', {}, 'ADD A CUE', 'plus', null), btn('vid.cueWords', {}, 'ADD WORDS', 'plus', null)] },
    { text: !l.length ? 'All layers play through the song.' : play ? 'BAR ' + (Math.floor(vid.pos() / 16) + 1) + '   ·   PLAYING CUES ARE LIT' : 'Press Play to follow the cues.', col: 'g5' }]);
  const ch=vid.ui().sel, args={ch};
  rows.push(chans(play?vid.pos():vid.ui().scrub??0),{row:[
    {btn:V.layerEye(M.song,ch),w:30},
    bar('vid.fader',args,'OPACITY',CHCOL[ch]),pick('vid.blend',args,'')
  ]});
  l.forEach((q, k) => { const a = { k }, cut = /^CUT/.test(q.do), words = q.do === 'WORDS';
    if (jumpCue===k) jumpRow=rows.length;
    rows.push({ head: 'CUE ' + (k + 1) + (now[q.ch & 3] === k || said[q.ch & 3] === k ? ' · PLAYING' : '') });
    rows.push({ row: [num('vid.cueBar', a, 'BAR', VP.barField(k)), pick('vid.cueCh', a, 'LAYER'), Object.assign(pick('vid.cueDo', a, ''), { w: '2fr' })] });
    if (/IN$/.test(q.do)) {
      const chosen=q.generator!=null ? vid.of(M.song).generators?.[q.generator] : null;
      const scene=(q.slot??-1)>=0 ? vid.sceneChoice(M.song,Number(q.slot)) : null;
      const change=btn('lo.sheet',{kind:'videoScenes',k},chosen?'CHANGE SCENE':'SCENE   '+(scene?.label || 'LAYER DEFAULT'),
        scene?.icon || 'pVid',{leads:['vid.place']});
      if (chosen) {
        const edit=V.backdropButton(q.generator??-1,q);
        rows.push({row:[change,{label:chosen.gen,col:'g5',w:80}]},
          {row:[{label:'RENAME',col:'g5',w:56},field('vid.generatorName',{generator:q.generator},24)]});
        if (edit) rows.push({btn:edit});
      } else rows.push(change);
      if (vid.joinLimit(M.song,q)) rows.push(pick('vid.join',a,'SPLICE'));
      if (C.can('vid.independent',a)) {
        rows.push(btn('vid.independent',a,'MAKE INDEPENDENT','vidIndependent'),btn('lo.sheet',{kind:'clipMangles',k},'MANGLE   LAYER '+(q.ch+1)+'   BAR '+(q.bar+1),'vidMangle',{leads:['vid.mangle']}));
        const settings=vid.clipSettings(M.song,q);
        if (settings) rows.push({text:vid.mangleText({...q,mangle:settings}),col:'ink'},
          btn('vid.mangle',{k,bypass:settings.bypass?0:1},settings.bypass?'RESTORE':'BYPASS',null));
        if (q.mangle && !q.mangle.bypass) rows.push(btn('vid.saveVariation',a,'SAVE VARIATION','vidVariation'));
        const uses=vid.appearances(M.song,vid.cueSlot(M.song,q),q.generator);
        if (uses.length>1) {
          const at=uses.findIndex(u=>u.k===k), next=uses[(at+1)%uses.length];
          const args={k:next.k,ch:next.ch};
          rows.push(btn('vid.findClip',args,'NEXT   LAYER '+(next.ch+1)+'   BAR '+(next.bar+1),'vidFindClip',{
            click:()=>{ C.exec('vid.findClip',args); jumpCue=next.k;
              if (next.k<0) C.exec('lo.view',{page:'vid',v:'chan'});
            }}));
        }
      }
    }
    // (a WORDS cue: its text where a wipe's name and beats are)
    const tail = [btn('vid.cuePlay', a, '', 'play', null), btn('vid.cueDel', a, '', 'del', null)];
    if (words) rows.push({ row: [Object.assign(field('vid.cueText', a, 49), { w: '3fr' }), ...tail] });
    else if (cut && q.join) rows.push({row:[{label:'DISSOLVE'},num('vid.cueBeats',a,'BEATS'),...tail]});
    else rows.push({ row: [Object.assign(btn('vid.wipeSheet', a, cut ? 'A CUT' : vid.wipeName(q.wipe | 0), null, { click: () => toWipes(k) }), { w: '2fr' }), cut ? { label: '' } : num('vid.cueBeats', a, 'BEATS'), ...tail] }); });
  return rows;
}
const wipePages = () => { if (!vid.ready()) return 1; const ui = vid.ui(), nf = vid.wipeFamilies(); return Math.max(1, Math.ceil(vid.familyOf(Math.max(0, Math.min(nf - 1, ui.fam | 0))).length / 12)); };
function wipesRows() {
  const ui = vid.ui(), l = vid.cues(M.song), k = Math.max(0, Math.min(l.length - 1, ui.cue | 0)), cue = l[k]?.do.startsWith('WIPE') ? l[k] : null;
  if (!vid.ready()) return [{ text: 'THE VSE-88 IS STARTING', col: 'g5' }];
  const nf = vid.wipeFamilies(), list = vid.familyOf(Math.max(0, Math.min(nf - 1, ui.fam | 0))), picked = cue ? cue.wipe | 0 : (ui.tryW || 0) | 0, pages = wipePages();
  const shown = vid.wipeSlice(list,picked,12), cols = 4, now = K.now();
  const script = V.wipeScriptButton(picked,cue?.ch ?? ui.sel);
  const title = (cue ? 'CUE '+(k+1) : 'TRY')+' · '+vid.wipeName(picked);
  const rows = /** @type {any[]} */ ([script ? {row:[{label:title,col:'ink'},{w:86,btn:{...script,label:'SCRIPT'}}]} : {text:title,col:'ink'},
    { row: [Object.assign(pick('vid.wipeFam', {}, ''), { w: '2fr' }), pages > 1 ? pick('vid.wipePage', {}, '') : { label: list.length + ' WIPES', col: 'g5' }, btn('vid.wipeTry', cue ? { k, value:picked } : { value:picked }, 'TRY', 'play')] }]);
  for (let j = 0; j < shown.length; j += cols) rows.push({ h: 40, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w) => {
    const cs = K.cols(x, w, Array(cols).fill('1fr'), 2);
    shown.slice(j, j + cols).forEach((id, c) => { const [tx, tw] = cs[c], on = picked === id, ic = on ? vid.iconRunning(id, now, cue) : vid.icon(id);
      G.fill(tx, y, tw, 40, on ? 'g14' : 'g11'); if (ic) G.image(ic, tx + 2, y + 2, tw - 4, 26); else G.fill(tx + 2, y + 2, tw - 4, 26, 'black');
      if (on) G.frame(tx, y, tw, 40, 'amber', 2);
      K.elide('lo.vd.wn' + (j + c), tx + 2, y + 34, tw - 4, vid.wipeName(id), on ? 'ink' : 'g5', 'small', 'center');
      K.region(tx,y,tw,40,{id:'lo.vd.wipe'+(j+c),cursor:'finger',...V.wipeChoice(cue?k:null,id)});
    });
  } });
  if (cue && (vid.chan(M.song,cue.ch).wprog ?? -1) >= 0)
    rows.push({btn:{...V.wipeChoice(k,-2),label:'ITS OWN WIPE',on:picked===-2}});
  if (cue) rows.push({ row: [num('vid.cueSoft', { k }, 'SOFT'), num('vid.cueBorder', { k }, 'EDGE'), pick('vid.cueBcol', { k }, ''), btn('vid.cueRev', { k }, '', 'flip')] });
  return rows;
}
function blocksRows() {
  const B = BL(), list = B.boxes(), ui = vid.ui(), st = B.st(), sel = Math.max(0, Math.min(list.length - 1, ui.box | 0)), b = list[sel], a = { n: sel };
  const rows = /** @type {any[]} */ ([btn('vid.blocksAir', {}, st.on ? 'OFF THE AIR' : 'ON THE AIR', 'power', { col: 'rec' }),
    { text: !B.persisted ? 'UNSAVED PLAYLIST' : st.on ? 'ON THE AIR: ITEM ' + (st.at + 1) + ', LOOP ' + (st.loop + 1) : 'OFF THE AIR: THE PLAYLIST REPEATS', col: st.on ? 'rec' : 'g5' }]);
  const items = list.map((q, n) => btn('vid.boxPick', { n }, (n + 1) + ' ' + (q.kind === 'AD' ? 'AD' : q.scene?.name || q.bg) + (q.skip ? ' · SKIP' : ''), null, { on: n === sel, col: st.on && st.at === n ? 'rec' : undefined }));
  if (list.length < B.MAX) items.push(btn('vid.boxAdd', {}, 'ADD', 'plus'));
  for (let k = 0; k < items.length; k += 3) rows.push({ row: items.slice(k, k + 3).concat(Array(3 - Math.min(3, items.length - k)).fill({ label: '' })) });
  if (!b) return rows;
  rows.push({ head: 'ITEM ' + (sel + 1) }, { row: [btn('vid.boxMove', { n: sel, d: -1 }, '', 'left'), btn('vid.boxMove', { n: sel, d: 1 }, '', 'right'), btn('vid.boxDup', a, '', 'dup'), action('vid.boxSkip', a), btn('vid.boxDel', a, '', 'del')] },
    // (an ad: its pictures and its words are its own)
    ...(b.kind === 'AD' ? [pick('vid.boxKind', a, 'WORDS'), pick('vid.boxAd', a, 'THE AD'), { text: 'IT SAYS ' + B.says(b), col: 'g5' }]
      : [{ row: [Object.assign(pick('vid.boxBg', a, 'SCENE'), { w: '2fr' }), btn('vid.boxRandom', a, '', 'dice', null)] }, b.scene ? {text:b.scene.name,col:'g5'} : pick('vid.boxPre', a, 'PRESET'),
        pick('vid.boxKind', a, 'WORDS'), { row: [pick('vid.boxFont', a, ''), pick('vid.boxLook', a, '')] },
        b.kind === 'CARD' ? field('vid.boxText', a, 49) : { text: 'IT SAYS ' + B.says(b), col: 'g5' }]), { row: [{ label: 'CRAWL', col: 'g5', w: 52 }, Object.assign(field('vid.boxCrawl', a, 120), { w: '1fr' })] },
    pick('vid.boxMusic', a, 'MUSIC'), { row: [pick('vid.boxLen', a, ''), (b.len || 'SECONDS') === 'BARS' ? num('vid.boxBars', a, 'BARS') : (b.len || 'SECONDS') === 'SONG' ? { label: 'ITS MUSIC\'S', col: 'g5' } : num('vid.boxSecs', a, 'SECONDS'), num('vid.boxEvery', a, 'EVERY')] },
    pick('vid.boxWipe', a, 'COMES IN BY'));
  return rows;
}
const VIEWS = /** @type {[string, string, () => any[], string[]][]} */ ([
  ['sequence','STAGE',()=>[],['vid.scrub','vid.place','vid.sel','vid.join','vid.clipLength','vid.mangle']],
  ['chan', 'CREATE', channelRows, ['vid.previewLoop','vid.previewMix','vid.capture','vid.layer','vid.sel', 'vid.gen', 'vid.random', 'vid.preset', 'vid.text', 'vid.font', 'vid.look', 'vid.clip', 'vid.loopA', 'vid.loopB', 'vid.ping', 'vid.knob', 'vid.blend', 'vid.seed', 'vid.speed',
    'motion.layer', 'vid.from', 'vid.env', 'vid.level', 'vid.trig', 'vid.a', 'vid.d', 'vid.s', 'vid.r']],
  ['setup', 'OUTPUT', setupRows, ['vid.social', 'vid.titleCard', 'vid.snapshot', 'vid.fps', 'vid.wide', 'vid.screen', 'vid.aa', 'vid.pulse', 'vid.depth', 'vid.trails', 'vid.echo', 'vid.echoMix', 'vid.scan', 'vid.cart', 'vid.disk', 'vid.kara', 'vid.karaBars', 'vid.karaFrom', 'vid.karaSing', 'vid.render']],
  ['pic', 'MIXER', () => [], ['vid.full', 'vid.fader', 'vid.mute', 'vid.solo', 'vid.sel']],
  ['paint', 'PAINT', () => [], LO.PAINT_COVERS || []], // (its own layout: lo-paint.js)
  ['motion', 'MOTION', () => [], LO.MOTION_COVERS || []], ['solid', '3D', () => [], LO.SOLID_COVERS || []], // (their own layout: lo-motion.js, 43.33)
  ['cues', 'CLIP DETAILS', cuesRows, ['vid.visible','vid.generatorName','vid.join','vid.mangle','vid.saveVariation','vid.findClip','vid.independent','vid.place','vid.cueAdd', 'vid.cueWords', 'vid.cueText', 'vid.cueBar', 'vid.cueCh', 'vid.cueDo', 'vid.wipeSheet', 'vid.cueBeats', 'vid.cuePlay', 'vid.cueDel']],
  ['wipes', 'WIPES', wipesRows, ['vid.wipeFam', 'vid.wipePage', 'vid.wipeTry', 'vid.cueWipe', 'vid.cueSoft', 'vid.cueBorder', 'vid.cueBcol', 'vid.cueRev']],
  ['clips', 'CLIPS', clipsRows, ['vid.clipPick', 'vid.clipFill', 'vid.clipImport', 'vid.clipTest', 'vid.clipDel', 'vid.clipName', 'vid.clipNote', 'vid.clipTitle', 'vid.clipYear', 'vid.clipCat', 'vid.clipLicence']],
  ['library', 'LIBRARY', libraryRows, ['vid.libPick', 'vid.libName', 'vid.libNote', 'vid.libTitle', 'vid.libYear', 'vid.libCat', 'vid.libLicence', 'vid.libSlot', 'vid.libLen', 'vid.libPut',
    'vid.libKind', 'vid.artCat', 'vid.artPick', 'vid.artSize', 'vid.artPut', 'vid.artBrush', 'vid.photoCat', 'vid.photoPick', 'vid.photoPut', 'vid.photoPaint']],
  ['blocks', 'PLAYLIST', blocksRows, ['vid.blocksAir', 'vid.boxPick', 'vid.boxAdd', 'vid.boxMove', 'vid.boxDup', 'vid.boxSkip', 'vid.boxDel', 'vid.boxBg', 'vid.boxRandom', 'vid.boxPre', 'vid.boxKind', 'vid.boxAd',
    'vid.boxFont', 'vid.boxLook', 'vid.boxText', 'vid.boxCrawl', 'vid.boxMusic', 'vid.boxLen', 'vid.boxBars', 'vid.boxSecs', 'vid.boxEvery', 'vid.boxWipe']],
]);
// (a cue's values want a cue; a box's, BLOCKS' own; the WIPES a cue's edge wants)
LO.PATHS = LO.PATHS || {};
LO.PATHS['vid.clipLength']=[['vid.cueAdd',{ch:0,bar:0,do:'CUT IN'}],['vid.scrub',{step:0}]];
['vid.cueBar', 'vid.cueCh', 'vid.cueDo', 'vid.wipeSheet', 'vid.cueBeats', 'vid.cuePlay', 'vid.cueDel', 'vid.cueWipe', 'vid.cueSoft', 'vid.cueBorder', 'vid.cueBcol', 'vid.cueRev'].forEach(id => { LO.PATHS[id] = [['vid.cueAdd', {}]]; });
['vid.clipDel', 'vid.clipName', 'vid.clipNote', 'vid.clipTitle', 'vid.clipYear', 'vid.clipCat', 'vid.clipLicence'].forEach(id => { LO.PATHS[id] = [['vid.clipTest', { slot: 0 }], ['vid.clipPick', { slot: 0 }]]; });
// (a channel's WORDS or CLIP values want it drawing that; the pulse's depth a pulse; a box's bars a box timed in bars)
const gen = (/** @type {string} */ g) => [['vid.sel', { ch: 0 }], ['vid.gen', { ch: 0, value: vid.GENS.indexOf(g) }]];
['vid.text', 'vid.font', 'vid.look'].forEach(id => { LO.PATHS[id] = gen('WORDS'); });
['vid.clip', 'vid.loopA', 'vid.loopB', 'vid.ping'].forEach(id => { LO.PATHS[id] = gen('CLIP'); });
LO.PATHS['vid.cueText'] = [['vid.cueWords', {}]];
// (the clip art's and the photos' controls show with their kind picked at LIBRARY's top, 43.37)
['vid.artCat', 'vid.artPick', 'vid.artSize', 'vid.artPut', 'vid.artBrush'].forEach(id => { LO.PATHS[id] = [['vid.libKind', { value: 1 }]]; });
['vid.photoCat', 'vid.photoPick', 'vid.photoPut', 'vid.photoPaint'].forEach(id => { LO.PATHS[id] = [['vid.libKind', { value: 2 }]]; });
LO.PATHS['vid.depth'] = [['vid.pulse', { value: 1 }]];
LO.PATHS['vid.boxAd'] = [['vid.boxAdd', {}], ['vid.boxPick', { n: 0 }], ['vid.boxKind', { n: 0, value: 4 }]];
LO.PATHS['vid.boxBars'] = [['vid.boxAdd', {}], ['vid.boxPick', { n: 0 }], ['vid.boxLen', { n: 0, value: 1 }]];
LO.PATHS['vid.boxSecs'] = [['vid.boxAdd', {}], ['vid.boxPick', { n: 0 }], ['vid.boxLen', { n: 0, value: 0 }]];
// (a box's picture, its preset and dice, its words' face and finish: a box of your words, not an AD, whose own are its)
['vid.boxBg', 'vid.boxRandom', 'vid.boxPre', 'vid.boxFont', 'vid.boxLook', 'vid.boxText'].forEach(id => { LO.PATHS[id] = [['vid.boxAdd', {}], ['vid.boxPick', { n: 0 }], ['vid.boxKind', { n: 0, value: 0 }]]; });
// One ruler for all layers. The picker starts a clip at the cursor, while
// Mangle and the splice work on the clip that is already playing there.
/** @param {Rect} b */
function sequence(b) {
  const trim=K.drag?.sequenceTrim;
  if (trim && !vid.playing()) {
    const by=K.edgeStep(b.x+30,b.x+b.w-30,16);
    if (by) trim.pan(by);
  }
  const s=M.song, ui=vid.ui(), ch=ui.sel, cues=vid.cues(s);
  const step=Math.max(0,Math.min(15999,Math.floor(vid.playing()?vid.pos():ui.scrub??0)));
  const bar=Math.floor(step/16), first=trim?.first ?? (bar-bar%8), k=vid.cueNow(s,step)[ch], q=cues[k];
  const entrance=vid.entranceAt(s,ch,step);
  const linked=entrance==null?null:vid.linkedBars(s,ch,entrance);
  const active=q && /IN$/.test(q.do), here=active && q.bar===bar;
  const length=vid.clipLength(s,k), end=cues[length?.next??-1];
  /** @param {number} value */
  function setLength(value) {
    if (!q || !C.can('vid.clipLength',{k,value})) return;
    C.exec('vid.clipLength',{k,value},{merge:K.drag?'seq.trim:'+K.drag.t0:null});
    if (q.bar+value<=Math.floor((ui.scrub??step)/16)) C.exec('vid.scrub',{step:(q.bar+value)*16-1});
  }
  if (!length) K.label('lo.seq.which',b.x+b.w-74,b.y-15,72,'LAYER '+(ch+1),'ink','small','center');
  else LO.num('lo.seq.length',b.x+b.w-74,b.y-28,72,26,{
    cmd:'vid.clipLength',args:{k},label:'LEN',pixelsPerStep:8,min:1,max:length.max,
    disabled:!C.can('vid.clipLength',{k}),tip:'Length in bars. Drag the shared cut or tap to type.',
    get:()=>length.bars,fmt:v=>v?String(v):'OPEN',
    set:setLength});
  // Leave the eight-bar ruler free for seeking. Taller screens can show
  // aligned clips below it, with a separate drag target for the next cut.
  const layers=b.h>=390 ? CH : b.h>=310 ? [ch] : [];
  const tall=b.h>=210, pw=tall?b.w:Math.min(b.w-182,Math.floor((b.h-30)*1.6));
  const ph=tall?Math.min(b.h-114-layers.length*28,Math.floor(pw*vid.H/vid.W)):b.h-30;
  picture(b.x,b.y,pw,ph);
  K.region(b.x,b.y,pw,ph,{id:'lo.seq.full',cmd:'vid.full',cursor:'finger',tip:'See the full picture',click:()=>C.exec('vid.full')});
  const x=tall?b.x+2:b.x+pw+3, y=tall?b.y+ph+2:b.y, w=b.x+b.w-x-2;
  const scene=V.sequenceScene(ch,entrance);
  const label=scene?.label || (entrance==null?'GAP':vid.pictureLabel(s,vid.pictureAt(s,ch,step)));
  const stacked=layers.length===4;
  const barX=stacked?w-86:112;
  if (stacked) {
    K.elide('lo.seq.current',x+3,y+13,barX-8,'LAYER '+(ch+1)+'   '+label,'ink','small');
  } else {
    CH.forEach(i=>LO.btn('lo.seq.layer'+i,x+i*28,y,26,26,{cmd:'vid.sel',args:{ch:i},label:String(i+1),icon:null,col:CHCOL[i]}));
    if (linked) CH.forEach(i=>{ if (linked[i].size) G.fill(x+i*28+5,y+21,16,2,'white'); });
  }
  LO.num('lo.seq.bar',x+barX,y,w-barX,26,{cmd:'vid.scrub',label:'BAR',pixelsPerStep:8,min:1,max:1000,
    get:()=>bar+1,set:v=>C.exec('vid.scrub',{step:(v-1)*16})});
  const exit=q?.bar===bar && q.do==='WIPE OUT';
  const details=()=>{jumpCue=k; C.exec('lo.view',{page:'vid',v:'cues'});};
  const join=active && vid.joinLimit(s,q);
  const sceneW=w-(linked?56:28)-(join && scene?.edit?28:0);
  if (join && scene?.edit) LO.btn('lo.seq.edit',x+sceneW+2,y+28,26,26,{...scene.edit,label:'',icon:'pencil'});
  if (linked) LO.btn('lo.seq.links',x+w-54,y+28,26,26,{cmd:'lo.sheet',args:{kind:'sceneLinks',args:{ch,k:entrance}},
    label:'',icon:'link',tip:'Find every clip that uses this scene',leads:['vid.findClip']});
  const named=!stacked && (here || (active && scene));
  LO.btn('lo.seq.new',x,y+28,sceneW,26,{cmd:'lo.sheet',args:{kind:'newPicture'},primary:true,
    label:named?G.fit('SCENES   '+label,sceneW-24,'small'):'SCENES',icon:scene?.icon || 'filmMotion',
    tip:'Create a scene or try a saved picture at bar '+(bar+1)});
  LO.btn('lo.seq.scene',x+w-26,y+28,26,26,exit?
    {cmd:'lo.view',args:{page:'vid',v:'cues'},label:'',icon:'vidSplice',click:details,tip:'Edit the exit at bar '+(bar+1)}:
    {cmd:'lo.sheet',args:{kind:'placePicture',args:{ch,bar}},icon:'vidPlace',label:'',
      tip:'Place a scene at bar '+(bar+1)+' without previewing it',leads:['vid.place']});
  const half=Math.floor((w-30)/2);
  // (no clip here to change: k -1, and the sheet cannot open, LO.sheetWhen: the button is a ghost by itself)
  LO.btn('lo.seq.mangle',x,y+56,half,26,{cmd:'lo.sheet',args:{kind:'clipMangles',k:active && C.can('vid.independent',{k})?k:-1},label:'MANGLE',icon:'vidMangle',
    tip:'Change only this clip'});
  if (join) LO.pick('lo.seq.join',x+half+2,y+56,w-half-30,26,{cmd:'vid.join',args:{k}});
  else if (scene?.edit) LO.btn('lo.seq.edit',x+half+2,y+56,w-half-30,26,{...scene.edit,label:'EDIT',icon:'pencil'});
  else LO.btn('lo.seq.layerEdit',x+half+2,y+56,w-half-30,26,{cmd:'lo.view',args:{page:'vid',v:'chan'},label:'LAYER',icon:null,tip:'Edit layer '+(ch+1)+' and save its picture as a scene'});
  LO.btn('lo.seq.details',x+w-26,y+56,26,26,{cmd:'lo.view',args:{page:'vid',v:'cues'},icon:'more16',label:'',click:details,tip:'Clip details and timing'});
  const ry=y+84, left=b.x+30, width=b.w-60;
  for (const d of [-1,1]) {
    const step=(first+d*8)*16;
    LO.btn('lo.seq.page'+d,d<0?b.x+2:b.x+b.w-28,ry,26,26,{cmd:'vid.scrub',args:{step},label:'',
      icon:d<0?'left':'right',disabled:step<0 || step>=16000,tip:d<0?'Previous eight bars':'Next eight bars'});
  }
  const guide=A.help.step(), target=guide?.cmd==='vid.scrub'?A.help.guideBar():undefined;
  for(let i=0;i<8;i++) {
    const a=left+Math.round(i*width/8), ww=Math.round((i+1)*width/8)-Math.round(i*width/8), n=first+i;
    const edge=cues.find(c=>c.ch===ch && c.bar===n && c.do!=='WORDS');
    G.fill(a,ry,ww-1,26,n===bar?'select':'well');
    if (edge) G.fill(a,ry+20,ww-1,6,/IN$/.test(edge.do)?CHCOL[ch]:'rec');
    else if (active && n>q.bar && (!end || n<end.bar)) G.fill(a-1,ry+24,ww,2,CHCOL[ch]);
    if (linked?.[ch].has(n)) G.fill(a+3,ry+22,ww-7,2,'white');
    if (target===n+1) G.frame(a,ry,ww-1,26,'amber');
    K.label('lo.seq.tick'+i,a,ry+11,ww-1,String(n+1),'white','small','center');
  }
  G.fill(left+Math.floor((step-first*16)*width/128),ry,2,26,'amber');
  const read=(/** @type {number} */ px)=>C.exec('vid.scrub',{step:first*16+Math.max(0,Math.min(127,Math.floor((px-left)*128/width)))});
  K.region(left,ry,width,26,{id:'lo.seq.ruler',videoRuler:{first,unit:width/8},cmd:'vid.scrub',cursor:'finger',tip:'Drag to preview a bar, then place a scene',down:read,move:read});
  if (!layers.length) return;
  const unit=width/8, right=left+width;
  const at=(/** @type {number} */ n)=>left+Math.round((n-first)*unit);
  const cut=end?.bar ?? Math.min(first+8,999);
  const canTrim=length && !vid.playing() && C.can('vid.clipLength',{k});
  layers.forEach((layer,index)=>{
    const top=ry+28*(index+1), chosen=layer===ch, col=CHCOL[layer];
    if (stacked) {
      LO.btn('lo.seq.layer'+layer,b.x+2,top,26,26,{cmd:'vid.sel',args:{ch:layer},label:String(layer+1),icon:null,col});
      if (linked?.[layer].size) G.fill(b.x+7,top+21,16,2,'white');
    } else K.label('lo.seq.number',b.x+2,top+13,26,String(layer+1),'ink','small','center');
    const eye=V.layerEye(s,layer);
    LO.btn('lo.seq.eye'+layer,right+2,top,26,26,eye);
    G.fill(left,top,width,26,'well');
    const muted=!eye.on;
    for (const [a,z] of vid.spans(s,layer,first+8)) {
      if (a>=first+8 || z<=first || z<=a) continue;
      const x0=at(Math.max(first,a)), x1=at(Math.min(first+8,z));
      const picked=chosen && active && a===q.bar;
      const source=vid.pictureAt(s,layer,a*16);
      const name=source.name || (source.gen==='CLIP' ? vid.sceneChoice(s,source.clip)?.label : '') || vid.pictureLabel(s,source);
      G.fill(x0,top+1,x1-x0-1,24,muted?'g3':/** @type {Colour} */ (col+'d'));
      G.fill(x0,top+1,x1-x0-1,3,col);
      if (picked) G.frame(x0,top,x1-x0-1,26,'white');
      const space=(picked && canTrim ? Math.min(x1,Math.min(right,at(cut))-26) : x1)-x0-8;
      if (space>=20) K.elide('lo.seq.name'+layer+'.'+a,x0+4,top+14,space,String(name),'white','small');
    }
    G.fill(left+Math.floor((step-first*16)*width/128),top,2,26,'amber');
    K.region(left,top,width-(chosen && canTrim && cut>first+8?26:0),26,{id:'lo.seq.lane'+layer,cmds:['vid.sel','vid.scrub'],cursor:'finger',
      tip:'Choose layer '+(layer+1)+' and preview this bar',
      down:px=>{C.exec('vid.sel',{ch:layer});read(px);},move:read});
    if (!chosen || !canTrim) return;
    if (cut>first+8) {
      LO.btn('lo.seq.end',right-26,top,26,26,{cmd:'vid.scrub',args:{step:cut*16-1},
        label:'',icon:'clipEnd',face:'amber',ink:'ink',tip:'Show the end of this clip at bar '+cut});
      return;
    }
    const edge=at(cut), id='lo.seq.trim';
    K.bevel3(edge-26,top,26,26,K.isDrag(id),end?'amber':'g12');
    for (const dy of [8,13,18]) G.fill(edge-14,top+dy-1,3,3,'ink');
    K.region(edge-26,top,26,26,{id,float:true,cmd:'vid.clipLength',args:{k},cursor:'ew',trimEdge:{ch,start:q.bar,unit},
      tip:'Drag to set the end. Hold at the ruler edge to scroll.',
      down:()=>{
        const d=K.drag;
        if (!d) return;
        const g=d.sequenceTrim={first,pan:(/** @type {number} */ by)=>{
          const current=vid.clipLength(M.song,k);
          if (!current || vid.playing()) return;
          const next=q.bar+(current.bars || cut-q.bar)+by;
          if (next<=q.bar || next>q.bar+current.max || g.first+by<0 || g.first+by>992) return;
          g.first+=by;
          setLength(next-q.bar);
          C.exec('vid.scrub',{step:next*16-1});
        }};
      },
      move:px=>{
        const d=K.drag;
        if (!d?.moved || !d.sequenceTrim || vid.playing()) return;
        const origin=d.sequenceTrim.first;
        const delta=Math.round((px-d.x0)/unit);
        const current=vid.clipLength(M.song,k);
        if (!current || (!end && !delta && !current.bars)) return;
        const next=Math.max(origin+1,q.bar+1,Math.min(origin+8,q.bar+length.max,cut+delta+origin-first));
        if (next!==q.bar+current.bars) setLength(next-q.bar);
      }});
  });
}
/** @param {Rect} b */
function previewBox(b) {
  const tall=b.h>=260, pw=tall?b.w:Math.min(b.w-148,Math.floor(b.h*1.6));
  const ph=tall?Math.min(b.h-114,Math.round(pw*vid.H/vid.W)):b.h;
  picture(b.x,b.y,pw,ph);
  const x=tall?b.x:b.x+pw+4, y=tall?b.y+ph+3:b.y, w=b.x+b.w-x;
  return {x,y,w};
}
/** @param {Rect} b @param {VidTrial} trial */
function clipTrial(b,trial) {
  const {k,value,before,page}=trial, {controls,first,pages,select,labels}=vid.trialPanel(trial);
  const {x,y,w}=previewBox(b), half=Math.floor((w-2)/2);
  const item=vid.mangleItems(k)[value-1];
  const name=before?'BEFORE':pages>3?labels[page]:item.label || '';
  if (pages>1) LO.btn('lo.trial.page',x,y,w,26,{cmd:'menu.choose',icon:null,
    label:G.fit(name,w-54,'small')+'  '+(page+1)+'/'+pages+' >',tip:'Next page · '+labels[(page+1)%pages],click:()=>select(page+1)});
  else K.elide('lo.trial.name',x,y+12,w,name,'ink','ui','center');
  const pair=controls.length>0;
  controls.forEach((control,i)=>{
    const id='lo.trial.'+control.key, left=x+i*(half+2), width=controls.length===1?w:half;
    if (control.opts) LO.btn(id,left,y+27,width,26,{cmd:'lo.sheet',args:{kind:'clipChoice',k,p:value,i:first+i},
      icon:'caret',label:G.fit(control.opts[control.get()],width-22,'small'),tip:control.label});
    else LO.num(id,left,y+27,width,26,control);
  });
  LO.btn('lo.trial.choose',x,y+(pair?53:25),pair?half:w,26,{cmd:'lo.sheet',args:{kind:'clipMangles',k},label:pair?'CHANGE':'TRY ANOTHER',icon:pair?null:item.icon});
  LO.btn('lo.trial.compare',pair?x+half+2:x,y+53,pair?half:w,26,{cmd:'vid.previewLoop',args:{k,value,before:before?0:1},label:before?'AFTER':'BEFORE',icon:null});
  LO.btn('lo.trial.cancel',x,y+81,half,26,{cmd:'vid.previewLoop',label:'CANCEL',icon:null});
  LO.btn('lo.trial.apply',x+half+2,y+81,half,26,{cmd:'vid.mangle',args:pair?{k,...trial.args}:{k,value},label:'APPLY',primary:true,icon:null});
}
/** @param {Rect} r @param {{ch:number;bar:number}} target */
function previewRuler(r,target) {
  const {ch,bar}=target, first=bar-bar%8, {blocked,until=1000}=vid.placement(M.song,ch,bar);
  const x=r.x+102, y=r.y+1, w=r.w-104;
  // Leave room for all four digits of bar 1000 on the last page.
  const unit=(w-(first===992?6:0))/8;
  const bx=(/** @type {number} */ n)=>x+(n===first+8?w:Math.round((n-first)*unit));
  for (let n=first;n<first+8;n++) {
    const a=bx(n), width=bx(n+1)-a-1;
    G.fill(a,y,width,26,n===bar?(blocked?'rec':'select'):'well');
    K.label('lo.try.tick'+n,a,y+11,width,String(n+1),'white','small','center');
  }
  for (const q of vid.cues(M.song)) {
    if (q.bar>=first+8) break;
    if (q.ch!==ch || q.do==='WORDS' || q.bar<first) continue;
    G.fill(bx(q.bar),y+20,bx(q.bar+1)-bx(q.bar)-1,6,/IN$/.test(q.do)?CHCOL[ch]:'rec');
  }
  const span=bx(blocked?bar+1:Math.min(until,first+8))-bx(bar)-1;
  G.frame(bx(bar),y,span,26,blocked?'rec':'white');
  if (bar<999) G.fill(bx(bar),y,bar>=99?2:3,26,blocked?'rec':'white');
  const aim=(/** @type {number} */ px)=>{
    let n=first;
    while (n<first+7 && px>=bx(n+1)) n++;
    target.bar=n;
  };
  K.region(x,y,w,26,{id:'lo.try.ruler',cmd:'vid.scrub',cursor:'finger',
    tip:'Try a starting bar. Drag Bar to reach another page.',down:aim,move:aim});
}
/** @param {Rect} b @param {VidPreviewScene} scene */
function previewScene(b,scene) {
  const {target,...source}=scene;
  if (!target) return;
  const {ch,bar}=target, saved=vid.of(M.song).generators?.[scene.generator??-1];
  const title=scene.backdrop || saved?.name || vid.sceneChoice(M.song,scene.slot??-1)?.label || 'SCENE';
  const {x,y,w}=previewBox(b);
  LO.btn('lo.try.name',x,y,w,26,{cmd:'lo.sheet',args:{kind:scene.backdrop?'backdrops':'videoPreview'},icon:'caret',
    label:G.fit(title,w-24,'small'),tip:'Compare another scene at this layer and bar'});
  const half=Math.floor((w-2)/2);
  LO.num('lo.try.layer',x,y+27,half,26,{label:'LAYER',min:1,max:4,get:()=>target.ch+1,set:v=>{target.ch=v-1;}});
  LO.num('lo.try.bar',x+half+2,y+27,half,26,{label:'BAR',pixelsPerStep:8,min:1,max:1000,get:()=>target.bar+1,set:v=>{target.bar=v-1;}});
  LO.btn('lo.try.place',x,y+54,w,26,{cmd:'vid.place',args:{...source,ch,bar},primary:true,icon:'vidPlace',
    label:vid.placement(M.song,ch,bar).label});
  if (scene.backdrop) {
    const i=vid.backdrops.findIndex(it=>it.label===scene.backdrop), n=vid.backdrops.length;
    const width=Math.floor((w-62)/2), name='backdrops/'+A.splBackdrops[i].file;
    LO.btn('lo.try.script',x+w-58,y+81,28,26,{cmd:'spl.open',args:{name,preview:true},icon:'studyCode',label:'',
      tip:'Edit in SPL. Run saves a new scene.',click:()=>V.openPictureScript(name)});
    for (const d of [-1,1]) {
      const item=vid.backdrops[(i+d+n)%n];
      LO.btn('lo.try.step'+d,d<0?x:x+width+2,y+81,width,26,{cmd:item.cmd,args:item.args,
        icon:d<0?'left':'right',label:'',tip:'Preview '+item.label});
    }
  }
  else if (saved) {
    const edit=V.backdropButton(scene.generator??-1);
    if (edit) LO.btn('lo.try.script',x,y+81,w-60,26,{...edit,label:'EDIT'});
    LO.btn('lo.try.copy',edit?x+w-58:x,y+81,edit?28:w-30,26,{cmd:'vid.layer',args:{...source,ch},icon:edit?'dup':null,
      label:edit?'':(saved.variation?'COPY BASE ':'SET LAYER ')+(ch+1)});
  }
  else {
    const slot=scene.slot??-1, index=A.motion.slotScene(M.song,slot);
    LO.btn('lo.try.edit',x,y+81,w-30,26,{cmd:'lo.view',args:{page:'vid',v:index<0?'paint':'motion'},
      icon:'pencil',label:'EDIT SCENE',tip:'Change every linked clip',click:()=>vid.editPreview(scene)});
  }
  LO.btn('lo.try.close',x+w-28,y+81,28,26,{cmd:'vid.previewLoop',icon:'windowClose',label:'',tip:'Close the preview'});
}
LO.add({ key: 'vid', name: 'VID', icon: 'pVid', tab: 'more', hi: 'vid', tip: 'Make a scene, place it on a layer and mix it with the next picture',
  views: VIEWS.map(([key, name, , covers]) => ({ key, name, covers })),
  draw(r, p) {
    vid.syncPreview();
    const v = LO.viewOf('vid'), V0 = VIEWS.find(q => q[0] === v) || VIEWS[0];
    LO.btn('lo.back', r.x + 2, r.y + 1, 28, 26, { cmd: 'lo.card', args: { card: '' }, label: '' });
    const preview=vid.loopPreview();
    if (preview?.scene) LO.btn('lo.try.inMix',r.x+32,r.y+1,68,26,{cmd:'vid.previewMix',label:'IN MIX',icon:null,on:!!preview.mix});
    else if (v && ['paint','motion','solid'].includes(v)) {
      if (vid.state==='OFF') vid.load();
      LO.btn('lo.tryEditor',r.x+32,r.y+1,68,26,V.editorPreview(v.toUpperCase(),true));
    }
    else if (v==='sequence') LO.btn('lo.seq.solo',r.x+32,r.y+1,68,26,{cmd:'vid.solo',args:{ch:vid.ui().sel},label:'SOLO',icon:'vidSolo'});
    else { G.icon('pVid', r.x + 34, r.y + 6, 'ink', 'amber', 16); LO.title(r.x + 54, r.y + 14, 44, 'VID'); }
    const tool = v === 'paint' ? A.paint.toolOf(A.paint.ui().tool) : null;
    const toolW = v==='sequence' && !preview ? 74 : tool ? Math.floor((r.w - 104) / 2) : 0;
    if (preview?.scene?.target && (v==='sequence' || v==='chan')) previewRuler(r,preview.scene.target);
    else LO.viewBtn('lo.vd.views', r.x + 102, r.y + 1, r.w - 104 - toolW, 'vid');
    if (tool) LO.btn('lo.pt.tools', r.x + r.w - toolW, r.y + 1, toolW - 2, 26, {
      cmd: 'lo.sheet', args: { kind: 'paintTools' }, label: tool.name, icon: tool.icon,
      leads: ['paint.tool', 'paint.pickup'], tip: 'Choose another drawing tool',
    });
    const b = { x: r.x, y: r.y + 29, w: r.w, h: r.h - 29 };
    if (v==='chan' || v==='cues' || v==='sequence') {
      if (vid.state==='OFF') vid.load();
      const trial=vid.loopPreview()?.trial;
      if (trial && v!=='chan') { clipTrial(b,trial); return; }
      const scene=vid.loopPreview()?.scene;
      if (scene && v!=='cues') { previewScene(b,scene); return; }
    }
    if (v==='sequence') return sequence(b);
    if (V0[0] === 'pic' && b.h < 260) { // (on its side: the picture on the left, a tap on it FULL SCREEN; the channels on the right)
      const pw = Math.min(Math.round(b.h * vid.W / vid.H), b.w - 150), ph = Math.round(pw * vid.H / vid.W);
      picture(b.x + 2, b.y, pw, ph);
      K.region(b.x + 2, b.y, pw, ph, { id: 'lo.vd.full', cmd: 'vid.full', cursor: 'finger', tip: 'The picture alone, filling the screen. A tap leaves', click: () => C.exec('vid.full') });
      LO.form('lo.vd.pic', { x: b.x + pw + 4, y: b.y, w: b.w - pw - 4, h: b.h }, pictureRows(0, 0).slice(2), { pair: false }); return; }
    if (V0[0] === 'paint') { LO.paintView(b); return; }
    if ((V0[0] === 'motion' || V0[0] === 'solid') && LO.motionView) { LO.motionView(b, V0[0] === 'solid'); return; }
    if (V0[0] === 'pic') { LO.form('lo.vd.pic', b, pictureRows(b.w - 14, b.h), { pair: false }); return; }
    // (upright: the picture over every view)
    const tall = b.h >= 260, ph = tall ? Math.round(b.w * vid.H / vid.W) : 0;
    if (tall) picture(b.x, b.y, b.w, ph);
    const rows=V0[2]();
    const startRow=v==='cues' && jumpRow>=0 ? jumpRow : undefined;
    jumpRow=jumpCue=-1;
    LO.form('lo.vd.' + v, { x: b.x, y: b.y + ph + (tall ? 2 : 0), w: b.w, h: b.h - ph - (tall ? 2 : 0) }, rows,{startRow});
  } });
})();
