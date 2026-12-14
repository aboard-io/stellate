// STELLATE 88: LO-RES HELP (roadmap 11; HI-RES's v-help.js). The manual, a chapter at a time: CHAPTERS lists them,
// SHOW ME goes to the page a chapter is about. A long press on any control offers HELP, which opens the manual at that
// control's command (as F1 does over one in HI-RES).
(function () {
'use strict';
const G = window.S88G, K = window.S88K, V = window.S88V, U = V.U, C = window.S88C, LO = /** @type {S88LoRes} */ (V.lo);
const H = /** @type {HelpApi} */ (window.S88App.help);
const touchLesson = (/** @type {HelpTutorial} */ t) => t.steps.length > 0 && t.steps.every(s => s.touch);

// Use the same pickers as the sequence. Locate the clip by layer and bar
// each time, since edits on other layers can reorder the cue list.
/** @param {HelpStep} s @param {[string,CommandArgs][]} actions */
function videoStep(s,actions) {
  const vid=V.vid;
  actions.push(['lo.view',{page:'vid',v:s.cmd==='paint.stroke'?'paint':'sequence'}]);
  if (s.cmd==='paint.new') actions.push(['lo.sheet',{kind:'newPicture'}]);
  if (s.cmd==='paint.stroke') actions.push(['paint.tool',{key:'DRAW'}]);
  if (s.cmd==='vid.solo' && vid.ui().sel!==0) actions.push(['vid.sel',{ch:0}]);
  if (s.painting) actions.push(['lo.sheet',{kind:'placePicture',args:{ch:0,bar:s.args?.bar}}]);
  const target=H.clipTarget(s);
  if (!target || (s.cmd==='vid.scrub' && !target.need)) return;
  const {k,need}=target;
  if (need==='place') {
    actions.push(['lo.sheet',{kind:'placePicture',args:{ch:0,bar:Number(s.clipBar)-1}}]);
    return ['PLACE PAINT 1','Put it back at bar '+s.clipBar+'.'];
  }
  const trial=vid.loopPreview()?.trial;
  if (trial?.k===k && (need==='mirror' || s.clipTool)) {
    return window.S88App.clipTools[trial.value-1]?.name===(s.clipTool || '11-mirror')
      ? ['CHECK PREVIEW','On the right? Tap APPLY.']
      : ['TRY ANOTHER','Pick MIRROR.'];
  }
  actions.push(['vid.findClip',{k,ch:0}]);
  const trim=H.trimGoal();
  if (trim) {
    const grip=K.byId('lo.seq.trim')?.trimEdge;
    if (K.byId('lo.seq.length')?.args?.k!==trim.k) return ['FIND CLIP','Tap here for bar '+(trim.start+1)+'.'];
    if (!grip || grip.ch!==0 || grip.start!==trim.start) return ['CLIP LENGTH','Tap LEN and enter '+trim.wanted+'.'];
    return ['CLIP LENGTH','Drag dots to bar '+(trim.start+trim.wanted+1)+'.'];
  }
  if (need==='dissolve' || (!need && s.cmd==='vid.join'))
    actions.push(['lo.sheet',{kind:'pick',cmd:'vid.join',args:{k},title:'SPLICE'}]);
  else actions.push(['lo.sheet',{kind:'clipMangles',k}]);
  if (need==='mirror') return ['APPLY MIRROR','Get the reflection back.'];
  if (need==='bypass') return ['BYPASS','See the original first.'];
  if (need==='restore') return ['RESTORE','Show the reflection.'];
  if (need==='dissolve') return ['PICK DISSOLVE','Bring back the fade.'];
}

// Keep playback, undo and the page tabs available. A tap opens the actual
// picker or editor so the player still chooses the track, pattern or scene.
LO.tutorial = (x,y,w,h) => {
  const t=H.tut();
  if (!t || !touchLesson(t)) return false;
  const s=H.step(), id='lo.t.step', args=s?.args || {};
  const setup=s?.cmd==='song.bpm' || s?.cmd==='song.key' || s?.cmd==='song.scale';
  const repair=s?.part && H.partAction(s.part);
  /** @type {[string,CommandArgs][]} */
  const actions=[];
  const video=s?.page==='vid' && videoStep(s,actions);
  const key=s?.cmd==='song.key' && typeof args.value==='number' && window.S88.NOTE_NAMES[args.value];
  const [title,hint]=video || s?.touch || ['SAVE AS',t.chapters?.includes('vid')?'One bar or two?':'Keep this ending.'];
  const notes=H.noteGoal(), goal=H.drumGoal();
  const steps=H.stepGoal(), prompt=steps && LO.stepPrompt(steps);
  const correction=goal && (U.lo.page?'Go back to step 1.':U.lo.dtool?'Choose Hit.':
    U.pad!==goal.pad?'Tap pad '+(goal.pad+1)+'.':goal.hint);
  const beat=notes && !H.stepReady() ? notes.edge!=null?'Tap note. Draw again.':
    notes.repair && notes.pitch!=null?'Move to '+V.noteName(notes.pitch)+'.':
    notes.repair?notes.hint:(notes.pitch!=null?V.noteName(notes.pitch)+' ':'')+
      (notes.last===notes.first?'Tap '+notes.first:'Drag '+notes.first+' to '+notes.last) : '';
  const listen=H.listening(), sweep=H.sweepGoal();
  const action=listen?'SECTION '+(listen.section+1):steps && steps.total>1 ? title+' '+steps.count+'/'+steps.total : key ? title+' / '+key : notes ? title+' '+notes.count+'/'+notes.total : goal ? goal.label+' '+goal.count+'/'+goal.total : repair==='cell.copyNotes'?'COPY NOTES':repair?'OPEN PATTERN':title;
  K.bevel3(x,y,w,h,K.isDrag(id),'amber');
  K.elide(id+'.title',x+5,y+8,w-10,(s?(U.help.step+1)+'/'+t.steps.length:'DONE')+' > '+action,'ink','small');
  const arrangement=H.arrangeGoal();
  const done=arrangement?.count || (s?.done && G.tw(s.done,'small')<=w-10?s.done:'Done. Choose Next.');
  K.elide(id+'.hint',x+5,y+19,w-10,H.stepReady()?done:H.markGoal()?.hint || listen?.hint || arrangement?.hint || (!video && H.fadeHint()) || U.help.mistake || sweep?.hint || beat || correction || prompt?.hint || hint,'ink','small');
  if (!s) actions.push(['file.saveAs',{checkName:true}]);
  else if (setup) {
    actions.push(['lo.card',{card:'setup'}]);
    if (s.cmd && s.cmd!=='song.bpm') actions.push(['lo.sheet',{kind:'pick',cmd:s.cmd,title:hint}]);
  } else if (s.cmd==='transport.play') actions.push(['transport.play',{}]);
  else if (s.page && s.page!=='vid') {
    const v=s.page==='notes' ? (steps || (s.cmd==='notes.view' && args.v===1)?'steps':'grid') :
      s.page==='sound' ? (s.cmd==='patch.value'?'voice':'main') :
      s.page==='mix'?'master':s.page==='files' && s.cmd==='song.init'?'disks':'song';
    if (steps && repair && s.part) actions.push([repair,{k:s.part.k,t:s.part.t}]);
    actions.push(['lo.view',{page:s.page,v}]);
    const flag=s.steps?.compare!=null?LO.stepFlag(s.cmd||''):prompt?.tool;
    if (flag!=null && flag>=0) actions.push(['lo.tool',{value:flag}]);
    if (s.hits) actions.push(['lo.tool',{value:0}]);
    if (s.cmd==='preset.load') actions.push(['lo.sheet',{kind:'soundPresets'}]);
    if (sweep?.wrongTrack || s.cmd==='track.select' || steps?.focus.startsWith('trk.')) actions.push(['lo.sheet',{kind:'tracks'}]);
    if (s.cmd==='pattern.len') {
      if (repair && s.part) actions.push([repair,{k:s.part.k,t:s.part.t}]);
      actions.push(['lo.view',{page:'notes',v:'pattern'}]);
    }
    if (s.cmd==='note.add') {
      if (repair && s.part) actions.push([repair,{k:s.part.k,t:s.part.t}]);
      actions.push(['roll.draw',{}]);
    }
    if (s.cmd==='section.append') actions.push(['lo.sheet',{kind:'append'}]);
    if (s.cmd==='section.launch') actions.push(['section.launch',{k:Number(args.k)}]);
    else if (args.k!=null) {
      const k=Number(args.k);
      actions.push(['section.select',{k}]);
      if (s.cmd==='section.unlink' || s.loopTrack!=null) actions.push(['lo.view',{page:'arrange',v:'section'}]);
      if (args.t!=null) actions.push(['lo.sheet',{kind:'cell',k,t:Number(args.t)}]);
    }
  }
  K.region(x,y,w,h,{ id, cmds:actions.map(([cmd])=>cmd), cursor:'finger', tip:action, click:()=>{
    if (setup) U.lo.scr['lo.s']={y:0,v:0};
    else if (s?.page) LO.go(s.page);
    if (s?.hits) U.lo.page=0;
    if (s?.cmd==='patch.value' && args.key==='cut') U.lo.scr['lo.vc']={y:0,v:0}; // (THE FILTER's cube leads VOICE: CUT across it)
    if (s?.page==='files') U.lo.scr['lo.fl.s']={y:0,v:0};
    if (s?.page==='mix') U.lo.scr['lo.mx.ms']={y:0,v:0};
    if (s?.loopTrack!=null || s?.cmd==='section.unlink') U.lo.scr['lo.ar.sec']={y:0,v:0};
    for (const [cmd,a] of actions) C.exec(cmd,a);
    if (s?.cmd==='note.add' || steps || s?.pointer) U.help.started=K.now();
  }});
  return true;
};
const KEYS = () => H.CHAPTERS.concat(H.EXTRA);
const titleOf = (/** @type {string} */ k) => H.titleOf(k);
const labelOf = (/** @type {string} */ id) => { try { return C.labelOf(id, {}) || id; } catch (e) { return id; } };
const tipOf = (/** @type {string} */ id) => { try { return C.tipOf(id, {}) || ''; } catch (e) { return ''; } };
// an icon at a size LO-RES draws it (its two-dot drawing there), else none
const sizeOf = (/** @type {string} */ n) => { const s = G.iconSizes(n); return s.includes(12) && s.includes(24) ? 12 : s.includes(16) && s.includes(32) ? 16 : 0; };
LO.SHEETS.helpChapters = () => ({ title: 'CHAPTERS', items: KEYS().map(k => ({ label: titleOf(k), cmd: 'help.chapter', args: { ch: k }, on: U.help.ch === k })) });
/** @param {string} ch @param {number} w @returns {{ rows: any[], at: number }} the rows, and the one of the command lit */
function rows(ch, w) {
  /** @type {any[]} */
  const R = []; let at = -1;
  const para = (/** @type {string} */ s, /** @type {string | undefined} */ col = undefined) => G.wrap(s, w, 'small').forEach(l => R.push({ text: l, col }));
  if (ch === 'icons') {
    para('Tap an icon to draw your own. Scroll beside the drawing for more tools.');
    for (const f of H.icons) { R.push({ head: f.title.toUpperCase() }); for (const i of f.icons) { const s = sizeOf(i.name), ls = G.wrap(i.is, w - 22, 'small');
      R.push({ h: Math.max(26, ls.length * 12 + 2), draw: (/** @type {number} */ x, /** @type {number} */ y) => {
        K.region(x, y, w, Math.max(26, ls.length * 12 + 2), { id: 'lo.hp.icon.' + i.name, cmd: 'icon.edit', args: { name: i.name }, tip: 'Edit ' + i.name, click: () => C.exec('icon.edit', { name: i.name, size: s ? s*2 : G.iconSizes(i.name)[0] }) });
        if (s) G.icon(i.name, x + 2, y + 1, 'ink', 'amber', s); ls.forEach((l, j) => K.elide('lo.hp.i.' + i.name + '.' + j, x + 22, y + 7 + j * 12, w - 22, l, 'ink', 'small')); } }); } }
  } else if (ch === 'blocks') {
    para('Every kind of block a design is made of: what it does, its sockets and its settings (lowest to highest, where it starts).');
    for (const f of H.blocks()) { R.push({ head: f.title }); para(f.about, 'g5');
      for (const b of f.nodes) { R.push({ head: b.type + ' (' + b.group + ')' }); para(b.about);
        if (b.ins) para('IN: ' + b.ins, 'g5'); if (b.outs) para('OUT: ' + b.outs, 'g5'); if (b.params) para('SETTINGS: ' + b.params, 'g5');
        if (f.key === 'sound' && C.when('help.hear', { type: b.type })) R.push({ btn: { cmd: 'help.hear', args: { type: b.type }, label: 'HEAR ' + b.type } }); } }
  } else if (ch === 'tutorials') {
    const lessons=H.tuts.filter(touchLesson);
    for (let i=0;i<lessons.length;i+=2)
      R.push({row:lessons.slice(i,i+2).map(t=>({btn:{cmd:'tutorial.start',args:{key:t.key},label:t.title,primary:true}}))});
    para('Tap the amber prompt to find the control. Skip changes to Next when you finish each step. Close with X to work on your own.');
    for (const t of lessons) { R.push({head:t.title}); para(t.about); }
    if (H.step()) R.push({btn:{cmd:'tutorial.skip'}});
    R.push({head:'LISTENING STUDIES'});
    for (const [key,title] of window.S88App.studies)
      R.push({btn:{cmd:'console.line',args:{value:'lesson '+key+' guided'},label:title,icon:'studyNotes',click:()=>V.startStudy(key)}});
    const desktop=H.tuts.filter(t=>!touchLesson(t));
    if (desktop.length) {
      R.push({head:'MORE TUTORIALS IN HI-RES'});
      R.push({ btn: { cmd: 'view.lores', args: { on: 0 }, label: 'HI-RES' } });
      for (const t of desktop) { R.push({ head: t.title + ' (' + t.steps.length + ' STEPS)' }); para(t.about, 'g5'); }
    }
  } else {
    const c = H.ch[ch];
    if (!c) { para('(This chapter is still loading.)', 'g5'); return { rows: R, at }; }
    for (const t of H.tuts.filter(touchLesson)) if (t.chapters?.includes(ch))
      R.push({btn:{cmd:'tutorial.start',args:{key:t.key},label:'TRY '+t.title,primary:true}});
    para(c.lead); for (const p of c.about || []) para(p);
    for (const a of c.areas || []) {
      R.push({ head: a.name + (a.where ? ' (' + a.where.toUpperCase() + ')' : '') }); para(a.text);
      for (const id of a.cmds || []) { if (id === U.help.cmd) at = R.length; const lit = id === U.help.cmd;
        R.push({ text: labelOf(id), col: lit ? 'select' : 'ink' }); const tp = tipOf(id); if (tp) G.wrap(tp, w - 16, 'small').forEach(l => R.push({ text: '  ' + l, col: lit ? 'select' : 'g5' })); }
    }
    for (const h of c.howto || []) {
      if (h.key && h.key === U.help.topic) at = R.length;
      R.push({ head: h.title.toUpperCase() });
      h.steps.forEach((s, i) => {
        const prefix = (i + 1) + '. ', indent = Math.ceil(G.tw(prefix, 'small'));
        G.wrap(s, w - indent, 'small').forEach((line, j) =>
          R.push(j ? { text: line, indent } : { text: prefix + line }));
      });
    }
  }
  return { rows: R, at };
}
let litFor = '';
LO.add({ key: 'help', name: 'HELP', icon: 'mHELP', tab: 'more', hi: 'help', tip: 'The manual: what every page, control and icon is for',
  views: [{ key: 'read', name: 'HELP', covers: ['icon.edit', 'icon.tool', 'icon.ink', 'icon.stroke', 'icon.action', 'help.chapter', 'help.show', 'help.back', 'help.open', 'help.hear', 'tutorial.start', 'tutorial.stop', 'tutorial.skip'] }],
  draw(r, p) {
    if (U.help.ch === 'icons' && window.S88App.iconEditor.current) return V.iconEditor(r, true);
    H.load();
    const b = LO.header(r, p, { title: 'HELP' }), ch = U.help.ch || 'machine', f = K.flow(b.x, b.y, 2), show = C.when('help.show', { ch });
    LO.btn('lo.hp.ch', f.take(b.w - (show ? 118 : 34)), b.y, b.w - (show ? 118 : 34), 26, { cmd: 'lo.sheet', args: { kind: 'helpChapters' }, label: titleOf(ch), icon: 'caret', col: 'select', tip: 'The chapters' });
    if (show) LO.btn('lo.hp.show', f.take(82), b.y, 82, 26, { cmd: 'help.show', args: { ch }, label: 'SHOW ME', icon: null });
    LO.btn('lo.hp.back', f.take(30), b.y, 30, 26, { cmd: 'help.back', label: '', icon: 'left' });
    const box = { x: b.x, y: b.y + 28, w: b.w, h: b.h - 28 }, { rows: R, at } = rows(ch, LO.textW(box)), id = 'lo.hp.' + ch;
    // Jump once, after the chapter has loaded. Leave subsequent swipes alone.
    const key = ch + ':' + U.help.visit;
    const jump = at >= 0 && litFor !== key;
    if (jump) litFor = key;
    LO.form(id, box, R, { pair: false, snap: 0, startRow: jump ? at : undefined });
  } });
})();
