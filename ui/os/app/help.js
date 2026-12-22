// STELLATE 88 core: HELP, the machine's manual, and its tutorials (roadmap 11): the logic and commands, no drawing
// (os/hires/pages/v-help.js draws it). The manual is data: ui/manual/<chapter>.json, one a page of the machine and
// THE MACHINE for what is everywhere (each its lead, its paragraphs, its areas with the commands that live there, its
// how-tos), ui/manual/icons.json (every icon, what it is a picture of: tools/make_icons.mjs writes it) and
// ui/tutorials/*.json (first songs, step by step: a step is done when its command runs). Every command a person
// can run is in one chapter's area (tests/ui/help.js), so the manual cannot fall behind the machine. F1 (or ?) over a
// control opens the manual at that control's command.
(function () {
'use strict';
const Host = window.S88Host;
const C = window.S88C, L = window.S88L;
const A = window.S88App;
const U = window.S88State.U;
/** the chapters in order: THE MACHINE, then the pages as their tabs run */
const CHAPTERS = ['machine', 'arrange', 'chords', 'notes', 'sound', 'table', 'cubes', 'driver', 'chip', 'mod', 'sample', 'audio', 'memory', 'mix', 'doomed', 'library', 'vid', 'paint', 'band', 'files', 'design', 'genre', 'studios'];
// a chapter about a part of a page (the others are a page's each): its page, the command that shows the part, its icon
/** @type {Record<string, { page: string, cmd?: string, args?: CommandArgs, icon: string, at: () => boolean }>} */
const PARTS = { genre: { page: 'design', cmd: 'design.tool', args: { value: 0 }, icon: 'pBand', at: () => U.design.tool === 0 },
  studios: { page: 'design', cmd: 'design.tool', args: { value: 2 }, icon: 'folder', at: () => false },
  cubes: { page: 'table', icon: 'cube16', at: () => false }, // (THE CUBES: the ideas every page's cube shares, CUBE's)
  doomed: { page: 'mix', icon: 'star', at: () => false }, // (the karaoke inserts of 37.1: MIX's, with no part of the page to show)
  paint: { page: 'vid', cmd: 'vid.view', args: { value: 8 }, icon: 'pVid', at: () => !!U.vid && U.vid.view === 8 } }; // (PAINT: VID's view 8, 43.18)
// the chapters after the pages': the glossaries (THE ICONS, THE BLOCKS) and the tutorials
/** @type {Record<string, string>} */
const EXTRA = { icons: 'THE ICONS', blocks: 'THE BLOCKS', tutorials: 'LEARN' }; // (LEARN: the tutorials, the courses and the lessons, second in the list)
// THE BLOCKS (roadmap 4): every node kind of the three microcodes, a page each, read from their tables (so the manual
// cannot fall behind them): the sound's (S88Micro: MUSIC EFFECT and VOICE DESIGN), the notes' (S88Note: MANGLER
// DESIGN), the pictures' (S88Pix: VIDEO EFFECT and WIPE DESIGN)
const FAMILIES = [
  { key: 'sound', title: 'SOUND', api: 'S88Micro', about: 'The blocks of MUSIC EFFECT DESIGN and VOICE DESIGN. A signal (S) runs at the sample rate; a control (C) once every 64 samples. A setting not cabled is the number you set; cabled, the cable sets it.' },
  { key: 'notes', title: 'NOTES', api: 'S88Note', about: 'The blocks of MANGLER DESIGN, run once for every note going past: each reads or makes a number, and OUT says what the note becomes.' },
  { key: 'pictures', title: 'PICTURES', api: 'S88Pix', about: 'The blocks of VIDEO EFFECT and WIPE DESIGN, run once for every pixel: each reads or makes a number, and OUT says the pixel\'s colour, or when a wipe reaches it.' },
];
/** @param {number} v */
const num = v => String(Math.round(v * 1000) / 1000);
/** @returns {HelpBlockFamily[]} */
const blocks = () => FAMILIES.map(f => {
  const api = /** @type {{ NODES?: Record<string, MicroNodeType> } | undefined} */ (/** @type {any} */ (window)[f.api]), nodes = api && api.NODES ? api.NODES : {};
  /** @param {[string, string][]} l */
  const ports = l => l.map(([n, k]) => n.toUpperCase() + (f.key === 'sound' ? ' (' + (k === 'c' ? 'C' : k === 's' ? 'F' : k === 'v' ? 'V' : 'S') + ')' : '')).join(', ');
  return { key: f.key, title: f.title, about: f.about, nodes: Object.keys(nodes).map(type => { const d = nodes[type];
    return { type, group: d.group, about: d.about, ins: ports(d.ins), outs: ports(d.outs),
      params: d.params.map(([n, def, lo, hi]) => n.toUpperCase() + ' ' + num(lo) + ' TO ' + num(hi) + ' (' + num(def) + ')').join(', ') }; }) };
});
// A draft stays out of the installed menu and never replaces a bundled lesson.
/** @type {HelpTutorial|null} */
let draft=null;
/** @param {HelpTutorial} t */
function start(t) {
  framed='';
  resetStepChecks();
  if (A.course()) C.exec('course.stop',{});
  if (A.lessonStop) A.lessonStop();
  Object.assign(U.help,{tut:t.key,step:0,started:Host.now(),ready:false,mistake:''});
  if (U.console.open) C.exec('console.open',{});
  if (t.page) Host.go(t.page);
}
/** @type {HelpApi} */
const H = A.help = { CHAPTERS, EXTRA: Object.keys(EXTRA), titleOf: key => EXTRA[key] || (H.ch[key] || { title: key.toUpperCase() }).title, blocks, ch: {}, icons: [], get tuts(){return A.tutorials || [];}, preview:t=>{draft=t; start(t);}, watchWrite:(cmd,write)=>write, ready: null, load: () => Promise.resolve(), find: () => null, tut: () => null, step: () => null, arrangeGoal:()=>null, partAction: () => null, trimGoal:()=>null, clipTarget: () => null, fadeHint:()=>'', guideBar: () => undefined, drumGoal:()=>null, stepGoal:()=>null, noteGoal:()=>null, noteTool:()=>null, noteScroll:start=>start, markGoal:()=>null, sweepGoal:()=>null, listening:()=>null, stepReady:()=>false,
  partIcon: key => PARTS[key] ? PARTS[key].icon : '',
  hovered: () => '' }; // (hovered: the command of the control under the pointer, the surface's to say: F1 looks it up)
H.load = () => H.ready || (H.ready = Promise.all([
  ...CHAPTERS.map(k => L.fetchJSON('manual/' + k + '.json').then(v => { if (v && typeof v === 'object') H.ch[k] = /** @type {HelpChapter} */ (v); })),
  L.fetchJSON('manual/icons.json').then(v => { H.icons = Array.isArray(v) ? v : []; }),
]).then(() => undefined));
/** where a command is explained: its chapter and the area it lives in */
H.find = id => {
  for (const k of CHAPTERS) { const c = H.ch[k]; if (!c) continue; for (const a of c.areas || []) if ((a.cmds || []).includes(id)) return { ch: k, area: a.name }; }
  return null;
};
/** @param {string} key */
const chapterOfPage = key => Object.keys(PARTS).find(k => PARTS[k].page === key && PARTS[k].at()) || (CHAPTERS.includes(key) ? key : 'machine');
// ---- the tutorials: a step is done when its command runs (with the arguments it names, if it names any)
H.tut = () => draft || H.tuts.find(t => t.key === U.help.tut) || null;
H.step = () => { const t = H.tut(); return t && U.help.step < t.steps.length ? t.steps[U.help.step] : null; };
// A hit toggles a cell. Measure the resulting row, including after a drag,
// Undo, Redo or an edit made before this step. Hits use the printed numbers.
H.drumGoal=()=>{
  const s=H.step();
  if (!s?.hits) return null;
  const {drum,tr,pat}=C.ctx(), pad=Number(s.args?.pad);
  const label=drum && tr.kit?.[pad]?.name || 'PAD '+(pad+1);
  const row=new Set(drum ? pat.notes.filter(n=>n.n===pad && n.s<16).map(n=>n.s+1) : []);
  const hits=s.hits, missing=hits.filter(step=>!row.has(step));
  const extra=[...row].filter(step=>!hits.includes(step));
  const total=hits.length, count=total-missing.length;
  const hint=!drum?'Choose a drum track.':pat.len<Math.max(...hits)?'Lengthen the pattern to 16 steps.'
    :extra.length?'Remove step '+extra[0]+'.':missing.length?'Add step '+missing[0]+'.':'';
  return {pad,label,missing,extra,total,count,hint};
};
// The player chooses the rhythm. Read the same neighboring notes that
// Steps joins with a glide, even after Undo or a change of track.
H.stepGoal=()=>{
  const s=H.step();
  if (!s?.steps) return null;
  const {track,count:total=1}=s.steps, {t,mono,pat}=C.ctx();
  const goal={count:0,total,focus:'',marks:/** @type {number[]} */ ([]),hint:''};
  if (s.part && H.partAction(s.part)) return {...goal,focus:'st.accent',hint:'Open the copied pattern.'};
  if (t!==track) return {...goal,focus:'trk.'+track,hint:'Choose track '+(track+1)+' to continue.'};
  if (!mono) return {...goal,hint:'Choose MONO on Sound to edit this track in Steps.'};
  if (U.lo.on ? U.lo.view.notes!=='steps' : U.roll.view!==1) return {...goal,focus:'pat.view.1',hint:'Choose STEPS above the notes.'};
  const notes=pat.notes.filter(n=>n.s>=0 && n.s<Math.min(16,pat.len));
  const byStep=new Map(notes.map(n=>[n.s,n]));
  if (s.cmd==='step.gate') return {...goal,focus:'st.gate',count:Math.min(total,byStep.size)};
  if (s.steps.compare!=null) {
    const song=window.S88.song, source=window.S88Edits.sceneOf(song,s.steps.compare)?.pats[track];
    const original=song.tracks[track].patterns[source??-1];
    if (!original) return {...goal,hint:'The opening pattern is missing.'};
    const accents=new Map(original.notes.map(n=>[n.s,!!n.a]));
    const marks=notes.filter(n=>accents.has(n.s)).map(n=>n.s);
    const changed=marks.some(i=>accentEdits.has(i) && !!byStep.get(i)?.a!==accents.get(i));
    return {...goal,focus:'st.accent',marks,count:Number(changed)};
  }
  if (s.cmd==='step.accent') return {...goal,focus:'st.accent',marks:[...byStep.keys()],count:Number(notes.some(n=>n.a))};
  const pairs=notes.filter(n=>byStep.has(n.s-1));
  if (!pairs.length) {
    const marks=[];
    for (let i=0;i<Math.min(16,pat.len);i++) {
      if (!byStep.has(i) && (byStep.has(i-1) || byStep.has(i+1))) marks.push(i);
    }
    return {...goal,focus:'st.gate',marks,hint:notes.length?'Add a gate beside a lit gate. The two notes need to touch.':'Turn on two neighboring gates.'};
  }
  const moves=pairs.filter(n=>byStep.get(n.s-1)?.n!==n.n);
  if (!moves.length && !U.lo.on && U.roll.tool) return {...goal,focus:'roll.draw',hint:'Choose DRAW so you can drag a note up or down.'};
  if (s.cmd==='step.pitch' || !moves.length) return {...goal,focus:'st.notes',
    marks:pairs.map(n=>n.s),count:Number(!!moves.length),
    hint:s.cmd==='step.slide'?'Drag a marked note up or down. A slide needs two different pitches.':''};
  return {...goal,focus:'st.slide',marks:moves.map(n=>n.s),count:Number(moves.some(n=>n.g))};
};
// Check the example against the live roll. A beats exercise reads only
// the example's duration, leaving the choice of pitch to the player.
/** @type {{step:HelpStep,pat:Pattern,value:ReturnType<HelpApi['noteGoal']>}|undefined} */
let lastNotes;
H.noteGoal=()=>{
  const step=H.step(), part=step?.part;
  if (!step || !part?.check || H.partAction(part)) return null;
  const samples=/** @type {{s:number;n:number;l:number}[]} */ (step.try?.notes);
  const {pat}=C.ctx(), beats=part.check==='beats', width=samples[0].l;
  if (lastNotes?.step===step && lastNotes.pat===pat) return lastNotes.value;
  const total=beats ? Math.ceil(pat.len/width) : samples.length;
  const goal={count:0,total,first:1,last:pat.len,edge:/** @type {number|undefined} */ (undefined),pitch:/** @type {number|undefined} */ (undefined),hint:'',repair:false};
  if (beats && pat.len%width) return {...goal,repair:true,hint:'Set STEPS to a multiple of '+width+'.'};
  // Index once, even for long patterns. A chord may have several notes at one onset.
  /** @type {Map<number,Note[]>} */
  const starts=new Map();
  for (const note of pat.notes) {
    const list=starts.get(note.s);
    if (list) list.push(note); else starts.set(note.s,[note]);
  }
  for (let i=0;i<total;i++) {
    const start=beats?i*width:samples[i].s, length=beats?width:samples[i].l;
    const pitch=beats?undefined:samples[i].n;
    const same=(starts.get(start)||[]).filter(n=>pitch===undefined || n.n===pitch);
    if (same.some(n=>(n.l??1)===length)) { goal.count++; continue; }
    if (goal.hint) continue;
    goal.first=start+1; goal.last=start+length; goal.pitch=pitch;
    const name=pitch===undefined?'a note':A.noteName(pitch);
    if (goal.last>pat.len) {
      goal.repair=true; goal.hint='Increase STEPS to at least '+goal.last+'.';
    } else if (same.length) {
      goal.repair=true; goal.edge=start+(same[0].l??1); goal.pitch=same[0].n;
      goal.hint='Drag the right edge of '+(pitch===undefined?'the note':name)+' to step '+goal.last+'.';
    } else {
      const other=pitch===undefined ? undefined : starts.get(start)?.find(n=>!samples.some(a=>a.s===start && a.n===n.n));
      if (other) {
        goal.repair=true;
        goal.hint='At step '+goal.first+', drag '+A.noteName(other.n)+' to '+name+'.';
      } else goal.hint='Draw '+name+' at step '+goal.first+(length===1?'.':' and drag through '+goal.last+'.');
    }
  }
  lastNotes={step,pat,value:goal};
  return goal;
};
// Scale snap can move an exact pitch even when the player draws on the
// right row. Explain the control before the gesture and leave it to them.
H.noteTool=()=>{
  const goal=H.noteGoal();
  if (!goal || goal.count===goal.total || U.lo.on) return null;
  const {mono,tr,s}=C.ctx();
  if (mono && U.roll.view===1) return {focus:'pat.view.0',hint:'Choose ROLL to draw the length of each note.'};
  if (U.roll.tool) return {focus:'roll.draw',hint:'Choose DRAW to enter notes.'};
  if (goal.pitch!=null && goal.edge==null && tr.snap && !window.S88.inScale(goal.pitch,/** @type {HiSong} */ (s)))
    return {focus:'pat.snap',hint:A.noteName(goal.pitch)+' is outside this scale. Turn off Snap to Scale to draw it here.'};
  return null;
};
// Reveal the target once on entry or zoom. Subsequent pans are the player's.
let framed='';
H.noteScroll=(start,visible)=>{
  const part=H.step()?.part;
  const goal=H.noteGoal();
  const range=goal && goal.count<goal.total ? [goal.first,goal.last] : part?.range;
  if (!part || !range || H.partAction(part)) { framed=''; return start; }
  const key=[U.help.tut,U.help.step,U.lo.on,visible,range[0]].join('/');
  if (key===framed) return start;
  framed=key;
  const [first,last]=range;
  if (first-1>=start && last<=start+visible) return start;
  return Math.floor((first-1+last-visible)/2);
};
// The same buttons can add a repeat, a new scene or a copy. Capture the
// starting order before the first attempt. Watchers run before dispatch, so
// the actual scene links decide whether the step survived Undo or Redo.
const inserts=['section.ghost','section.copy','section.add','section.append'];
/** @type {{step:HelpStep, order:string[], action:string, matches:boolean, at:number, scene?:string}|null} */
let arrangement=null;
/** @type {{step:HelpStep, index:number}|null} */
let copied=null;
// Each unlink creates a new scene. Remember its identity so a different
// section, or a scene that was already independent, cannot pass this step.
let unlinked='', unlinkAt=-1;
// Cell commands can open Notes before their edit reaches the document.
// Associate corrections with the recorded operation, so navigation keeps
// the hint and an unrelated edit never lights the Undo button.
const cellActions=['cell.set','cell.copyNotes','cell.newNotes','cell.editNotes'];
/** @type {WeakMap<Op,string>} */
let corrections=new WeakMap();
/** @type {{step:HelpStep,k:number,t:number,hint:string}|null} */
let pendingCell=null;
window.S88Doc.listeners.push((why,ops,recorded)=>{
  if (!U.help.tut || !recorded.length) return;
  const attempt=pendingCell, step=H.step();
  pendingCell=null;
  if (why!=='user' || !step) return;
  if (step.cmd==='section.bars' && typeof step.args?.k==='number') {
    const op=recorded.find(({path})=>path[0]==='sections' && path[2]==='bars');
    const k=op?.path[1];
    if (typeof k==='number' && k!==step.args.k) corrections.set(recorded[0],'Resized section '+(k+1)+'. Undo.');
  }
  if (step.cmd==='section.unlink') {
    const change=recorded.find(({path})=>path[0]==='sections' && path[2]==='scene');
    const k=change?.path[1];
    if (typeof k==='number') {
      if (k!==unlinkAt) corrections.set(recorded[0],'That changed the scene. Undo.');
      else if (k!==step.args?.k) corrections.set(recorded[0],'Unlinked section '+(k+1)+'. Undo.');
      else unlinked=window.S88.song.sections[k].scene;
    }
    unlinkAt=-1;
  }
  if (step.cmd==='pattern.len' && step.part) {
    const {k,t}=step.part, song=window.S88.song;
    const target=window.S88Edits.sceneOf(song,k)?.pats[t];
    for (const {path:[root,track,patterns,p,key]} of recorded) {
      if (root!=='tracks' || patterns!=='patterns' || key!=='len') continue;
      if (track!==t || p!==target) corrections.set(recorded[0],'Wrong pattern. Undo.');
      else if (step.part.separate && A.patternPlaces(song,t,target).length>1)
        corrections.set(recorded[0],'Shared pattern. Undo.');
    }
  }
  const target=step.cmd==='cell.copyNotes'?step.args:step.part?.separate?step.part:null;
  if (target && typeof target.k==='number' && typeof target.t==='number') {
    const p=window.S88Edits.sceneOf(window.S88.song,target.k)?.pats[target.t];
    if (p!=null && p>=0 && recorded.some(({path:[root,t,patterns,index,key]})=>
        root==='tracks' && t===target.t && patterns==='patterns' && index===p && key==='notes')) {
      const count=A.patternPlaces(window.S88.song,target.t,p).length;
      if (count>1) corrections.set(recorded[0],'Changed '+count+' sections. Undo.');
    }
  }
  if (!attempt || step!==attempt.step) return;
  const {k,t,hint}=attempt;
  const scene=window.S88Edits.sceneOf(window.S88.song,k);
  const i=scene && window.S88Edits.sceneIndex(window.S88.song,scene.id);
  if (recorded.some(({path:[root,n,key,track]})=>
    root==='scenes' && n===i && key==='pats' && track===t ||
    root==='sections' && n===k && key==='scene')) corrections.set(recorded[0],hint);
});
/** @param {HelpStep} step @param {string} id @param {CommandArgs} args */
function watchCell(step,id,args) {
  if (step.cmd!=='cell.copyNotes' && step.cmd!=='cell.set') return false;
  if (!cellActions.includes(id)) return false;
  const {k,t}=args, goal=step.args;
  if (typeof goal?.k!=='number' || typeof goal.t!=='number') return false;
  pendingCell=null;
  U.help.mistake='';
  if (meets(step,id,args)) return false;
  U.help.started=Host.now();
  const scope=A.cellScope(window.S88.song,k,t,!!args.alone);
  const wrong=k!==goal.k?'Section '+(k+1)+', aim for '+(goal.k+1)+'.':
    t!==goal.t?'Use '+window.S88.song.tracks[goal.t]?.name+' in '+(goal.k+1)+'.':'';
  if (id==='cell.editNotes') {
    U.help.mistake=wrong || (scope.notes.length>1?'Edits reach '+scope.notes.length+' sections.':'Edit opens the original.');
  } else if (id==='cell.set' && !args.alone && args.p===scope.pattern) {
    U.help.mistake=wrong || step.miss || 'That part is unchanged.';
  } else {
    const reason=wrong || (id==='cell.newNotes'?'New starts empty.':
      id==='cell.copyNotes'?'Copy keeps the notes.':
      args.p===-1?'Rest silences this part.':'That switches patterns.');
    pendingCell={step,k,t,hint:reason+' Undo.'};
  }
  return true;
}
// Status reports the section that is sounding, even while a new launch
// waits for a bar line. Repeated scenes have separate section numbers.
let listening=false, heard=-1;
const accentEdits=new Set();
/** @type {{low:number;high:number;direction:number;progress:number}|null} */
let sweep=null;
function resetStepChecks() {
  scrubbed=false; lastMark=null; listening=false; heard=-1; sweep=null; accentEdits.clear();
  pendingWrite=null; arrangement=null; copied=null; unlinked=''; unlinkAt=-1; pendingCell=null; corrections=new WeakMap();
}
/** @param {HelpStep} s @param {string} id @param {CommandArgs} args */
function watchInsert(s,id,args) {
  if (!s.cmd || (!inserts.includes(s.cmd) && s.cmd!=='section.unlink') || !inserts.includes(id)) return false;
  const song=window.S88.song;
  if (!arrangement || arrangement.step!==s || song.sections.length===arrangement.order.length) {
    const at=id==='section.append'?song.sections.length:1+(id==='section.add'?U.arrange.at:args.k);
    const scene=id==='section.append'?song.scenes[args.i]?.id:song.sections[at-1]?.scene;
    arrangement={step:s,order:song.sections.map(sec=>sec.scene),action:id,matches:meets(s,id,args),at,scene};
  }
  U.help.started=Host.now();
  U.help.mistake='';
  return true;
}
H.arrangeGoal=()=>{
  const s=H.step(), song=window.S88.song;
  if (!s) return null;
  const latest=window.S88Doc.history.at(-1);
  const correction=latest && corrections.get(latest.ops[0]);
  if (correction) return {ready:false,hint:correction,undo:true};
  if (s.cmd==='pattern.len' && s.part && typeof s.args?.value==='number') {
    if (H.partAction(s.part)) return {ready:false,hint:''};
    const len=C.ctx().pat.len, delta=s.args.value-len;
    const hint=Math.abs(delta)+(Math.abs(delta)===1?' step':' steps')+(delta>0?' longer.':' shorter.');
    return {ready:!delta,hint:delta?hint:''};
  }
  const {k,t,p,bars}=s.args || {};
  if (typeof k==='number') {
    if (s.cmd==='cell.copyNotes' && typeof t==='number' && copied?.step===s) {
      const index=window.S88Edits.sceneOf(song,k)?.pats[t];
      return {ready:index===copied.index && A.patternPlaces(song,t,index).length===1,hint:''};
    }
    if (s.cmd==='section.bars' && typeof bars==='number') {
      const section=song.sections[k];
      if (!section) return {ready:false,hint:'Section '+(k+1)+' is missing.'};
      const ready=section.bars===bars;
      if (!ready && U.arrange.at!==k) return {ready,hint:'Select section '+(k+1)+'.'};
      const t=s.loopTrack, tr=t==null?null:song.tracks[t];
      const pat=t==null?null:tr?.patterns[window.S88Edits.sceneOf(song,k)?.pats[t]??-1];
      if (!tr || !pat || tr.mode===4) return {ready,hint:''};
      const {summary:count,steps,len}=A.loopSpan(section,tr.div,pat.len);
      const ruler={steps,len,bars:section.bars*(section.repeat||1),track:tr.name};
      return {ready,count,ruler,hint:ready?'':count+'.'};
    }
    if (s.cmd==='cell.set' && typeof t==='number' && typeof p==='number' && s.args?.alone==null)
      return {ready:window.S88Edits.sceneOf(song,k)?.pats[t]===p,hint:''};
  }
  if (s.cmd==='section.unlink' && typeof k==='number' &&
      (!arrangement || song.sections.length===arrangement.order.length)) {
    const ready=!!unlinked && song.sections[k]?.scene===unlinked && window.S88Edits.sceneSections(song,k).length===1;
    const hint=ready?'':!song.sections[k]?'Repeat the opening first.':
      window.S88Edits.sceneSections(song,k).length<2?'This scene already plays alone.':
      U.arrange.at!==k?'Select section '+(k+1)+'.':'';
    return {ready,hint};
  }
  if (!arrangement || arrangement.step!==s) return null;
  const {order,action,matches,at,scene}=arrangement;
  const count=song.sections.length-order.length;
  if (!count) return {ready:false,hint:''};
  const history=window.S88Doc.history;
  const undo=history[history.length-1]?.ops.some(op=>op.op==='splice' && op.path[0]==='sections' &&
    op.path.length===1 && op.items.length===1 && !op.n && (count>1 || op.at===at));
  if (count<0) return {ready:false,hint:'A section is missing.'};
  if (count>1) return {ready:false,undo,hint:undo?'Extra sections. Undo the last addition.':'Remove the extra sections.'};
  const inserted=song.sections[at]?.scene;
  const linked=action==='section.ghost' || action==='section.append';
  const inPlace=order.every((id,k)=>song.sections[k+(k>=at?1:0)]?.scene===id);
  if (matches && inPlace && inserted && (linked?inserted===scene:!order.includes(inserted)))
    return {ready:true,hint:''};
  const hint=action===s.cmd ? 'Check which scene you chose.' :
    action==='section.ghost' ? 'Repeat shares the scene.' :
    action==='section.copy' ? 'Copy made a new scene.' :
    action==='section.add' ? 'Add Section used the current parts.' :
    'Add reused an existing scene.';
  if (!undo) return {ready:false,hint:inPlace ? 'Check the extra section at '+(at+1)+'.' : 'Check the order of the scenes.'};
  if (action===s.cmd && s.miss) return {ready:false,undo,hint:/undo/i.test(s.miss)?s.miss:'Undo. '+s.miss};
  return {ready:false,undo,hint:hint+' Undo.'};
};
// A button press starts a write. Only its acknowledgement completes this
// step. A late reply cannot finish a different step or a restarted lesson.
/** @type {Promise<Uint8Array|null>|null} */
let pendingWrite=null;
H.watchWrite=async (cmd,write)=>{
  const step=H.step(), exporting=cmd==='file.export';
  if (step?.cmd!==cmd) return write;
  pendingWrite=write;
  U.help.ready=false;
  U.help.mistake=exporting?'Exporting...':'Saving...';
  const result=await write;
  if (pendingWrite===write && step===H.step()) {
    pendingWrite=null;
    U.help.ready=!!result;
    U.help.mistake=result?'':exporting?'No export. Try again.':'Save failed. Try again.';
  }
  return result;
};
// Compare the player's own sound at two settings, then let them settle
// anywhere. Measure travel as a share of the control's declared range.
H.sweepGoal=()=>{
  const spec=H.step()?.sweep;
  if (!spec) return null;
  const {track,left,right}=spec, wrongTrack=U.track!==track;
  const direction=sweep?.direction || 0;
  const hint=wrongTrack?'Choose track '+(track+1)+'.':!A.playing()?'Press Play to hear the sweep.':
    direction>0?left:direction<0?right:sweep?'Move a little farther.':'';
  return {track,wrongTrack,hint,direction,progress:sweep?.progress||0};
};
let sweepMerge=''; // (the gesture that last moved the swept setting)
/** @param {HelpStep} s @param {CommandArgs} args @param {string | null | undefined} merge */
function moveSweep(s,args,merge) {
  if (U.help.ready || !A.playing() || U.track!==s.sweep?.track) return;
  // (a cube's point dragged moves its other axes with it, RES with CUT, in one gesture: no mistake)
  if (args.key!==s.args?.key) { if (!merge || merge!==sweepMerge) U.help.mistake=s.miss||'Use the marked control.'; return; }
  sweepMerge=merge || '';
  U.help.mistake='';
  const {min,max}=C.range('patch.value',args);
  const before=C.getValue('patch.value',args);
  if (!(max>min) || !Number.isFinite(args.value) || before===args.value) return;
  const v=Math.max(min,Math.min(max,args.value)), span=(max-min)*.2;
  if (!sweep) sweep={low:before,high:before,direction:0,progress:0};
  sweep.low=Math.min(sweep.low,v); sweep.high=Math.max(sweep.high,v);
  if (!sweep.direction) {
    sweep.progress=Math.min(.5,(sweep.high-sweep.low)/(2*span));
    if (sweep.progress===.5) {
      sweep.direction=v===sweep.high?1:-1;
      U.help.started=Host.now();
    }
  } else {
    const back=sweep.direction>0?sweep.high-v:v-sweep.low;
    sweep.progress=.5+Math.min(.5,back/span);
    U.help.ready=sweep.progress===1;
  }
}
H.listening=()=>{
  const s=H.step();
  if (!s?.listen || !listening) return null;
  const M=window.S88, first=Number(s.args?.k), count=s.listen.length;
  const clock=M.transport, at=M.status?.section;
  const wait=(/** @type {string} */ hint)=>({section:first,hint,progress:0});
  if (!M.song.sections[first+count-1]) return wait('Add the missing section.');
  if (!clock.playing) return wait(heard<0?'Waiting for playback.':'Restart at section '+(first+1)+'.');
  if (clock.mode!=='SONG') return wait('Stop the loop. Try again.');
  const i=at-first;
  if (i===0 || (i===heard+1 && i<count)) heard=i;
  if (heard<0) return wait('Waiting for section '+(first+1)+'.');
  if (i!==heard) return wait('Restart at section '+(first+1)+'.');
  const section=M.song.sections[at];
  const start=M.song.sections.slice(0,at).reduce((n,q)=>n+q.bars*(q.repeat||1),0);
  const span=i===count-1?16:16*section.bars*(section.repeat||1);
  const local=Math.max(0,clock.posSteps-start*16);
  // Let the final entrance play through its first bar, including a note
  // drawn at the very end of the pattern.
  if (i===count-1 && local>=15) {
    U.help.ready=true; listening=false;
    return null;
  }
  return {section:at,hint:s.listen[i],progress:(i+Math.min(1,local/span))/count};
};
// Committed frames are replaced on stroke, erase and Undo. Scan once per frame.
/** @type {{px:Uint8Array,mark:HelpStep['mark'],progress:number,hint:string}|null} */
let lastMark=null;
H.markGoal=()=>{
  const mark=H.step()?.mark;
  if (!mark) return null;
  const p=A.paint, {slot,frame}=p.ui(), px=p.frameOf(window.S88.song,slot,frame);
  if (!px) return {progress:0,hint:'Open your painting.'};
  const left=mark.side==='left', {zoom,zx}=p.ui();
  if (zoom>1 && (left ? zx>=p.W/2 : zx+p.W/zoom<=p.W/2))
    return {progress:0,hint:'Zoom out to see both sides.'};
  if (lastMark?.px===px && lastMark.mark===mark) return lastMark;
  let count=0, minX=p.W, maxX=-1, minY=p.H, maxY=-1, stray=false;
  for (let i=0;i<px.length;i++) {
    if (!px[i]) continue;
    const x=i%p.W, y=Math.floor(i/p.W);
    if ((x<p.W/2)!==left) {stray=true; break;}
    count++;
    minX=Math.min(minX,x); maxX=Math.max(maxX,x);
    minY=Math.min(minY,y); maxY=Math.max(maxY,y);
  }
  const extent=Math.max(maxX-minX,maxY-minY)+1;
  const progress=stray || !count ? 0 : Math.min(1,count/mark.span,extent/mark.span);
  const hint=stray ? (left?'Clear the right half.':'Clear the left half.') :
    count && progress<1 ? 'Draw a longer stroke.' : '';
  return lastMark={px,mark,progress,hint};
};
// The timeline moves a shared cue. LEN edits the preceding clip. Both
// gestures must leave the same distance between the two entrances.
H.trimGoal=()=>{
  const s=H.step();
  if (!s?.clipBar || (s.cmd!=='vid.clipLength' && !s.trimFrom)) return null;
  const clip=H.clipTarget(s);
  if (!clip || (clip.need && clip.need!=='trim')) return null;
  const repair=clip.need==='trim';
  if (!repair && s.cmd!=='vid.clipLength') return null;
  const start=(s.trimFrom ?? s.clipBar)-1;
  const wanted=repair ? s.clipBar-1-start : Number(s.args?.value);
  const length=A.vid.clipLength(window.S88.song,clip.k);
  if (!length || !Number.isInteger(wanted) || wanted<1) return null;
  return {start,bars:length.bars,wanted,k:clip.k};
};
/** two names of one preset: the library's and one it had @param {unknown} what @param {unknown} a @param {unknown} b */
const sameSound=(what,a,b)=>{
  const kind=what==='kit'?'kits':'patches', p=L.presetNamed(kind,String(a));
  return !!p && p===L.presetNamed(kind,String(b));
};
H.stepReady=()=>{
  if (H.step()?.midFade) return scrubbed && !fadeHint();
  const trim=H.trimGoal();
  if (trim) return H.step()?.cmd==='vid.clipLength' && trim.bars===trim.wanted;
  if (H.step()?.mark) return H.markGoal()?.progress===1;
  if (H.step()?.listen) {H.listening(); return !!U.help.ready;}
  // Watchers see commands before dispatch. Read the resulting pattern so
  // moving a note, changing parts and Undo all update the lesson.
  const arrange=H.arrangeGoal();
  if (arrange) return arrange.ready;
  const part=H.step()?.part;
  if (part?.check) {
    const goal=H.noteGoal();
    return !!goal && goal.count===goal.total;
  }
  if (part?.range) {
    const [first,last]=part.range;
    return !H.partAction(part) && C.ctx().pat.notes.some(n=>n.s>=first-1 && n.s<last);
  }
  const steps=H.stepGoal();
  if (steps) return steps.count===steps.total;
  const goal=H.drumGoal();
  return goal ? !goal.hint : !!U.help.ready;
};
// A note belongs to a pattern, even if the transport is in another section.
H.partAction=({k,t,separate})=>{
  const song=window.S88.song, target=window.S88Edits.sceneOf(song,k)?.pats[t];
  if (separate && target!=null && target>=0 && A.patternPlaces(song,t,target).length>1) return 'cell.copyNotes';
  if (U.page!=='notes' || U.track!==t || target==null || target<0 || A.patternIndex(t)!==target) return 'cell.editNotes';
  return null;
};
// Cue indexes move when the player inserts or removes another clip. Check
// the current entrance and the state needed for the comparison after Undo.
H.clipTarget=s=>{
  if (s.clipBar==null) return null;
  const cues=A.vid.cues(window.S88.song);
  const k=cues.findIndex(q=>q.ch===0 && q.bar+1===s.clipBar && /IN$/.test(q.do));
  const q=cues[k];
  if (!q && s.trimFrom!=null) {
    const start=cues.findIndex(e=>e.ch===0 && e.bar+1===s.trimFrom && /IN$/.test(e.do));
    const next=A.vid.clipLength(window.S88.song,start)?.next;
    if (next!=null && next>=0 && cues[start].slot===A.paint.ui().slot &&
        cues[next].slot===cues[start].slot && /IN$/.test(cues[next].do)) return {k:start,need:'trim'};
  }
  if (!q || q.slot!==A.paint.ui().slot) return {k,need:'place'};
  if (s.clipState) {
    if (!q.mangle?.mirror) return {k,need:'mirror'};
    if (s.clipState==='bypassed' && !q.mangle.bypass) return {k,need:'bypass'};
    if (s.clipState!=='bypassed' && q.mangle.bypass) return {k,need:'restore'};
    if (s.clipState==='dissolve' && (!q.join || q.do!=='CUT IN')) return {k,need:'dissolve'};
  }
  return {k,need:null};
};
// Joining the clips parks the preview in the middle. Wait for the player
// to explore it, then follow the live position if the splice changes.
let scrubbed=false;
function fadeWindow() {
  const s=H.step(), target=s && H.clipTarget(s);
  if (!target || target.need) return null;
  const song=window.S88.song, q=A.vid.cues(song)[target.k];
  const beats=Math.min(q.beats,A.vid.joinLimit(song,q));
  return beats ? {middle:q.bar*16+2*beats,tolerance:beats} : null;
}
function fadeHint() {
  const fade=fadeWindow(), step=A.vid.ui().scrub;
  if (!fade || step==null) return 'Try the gold bar.';
  const offset=step-fade.middle;
  return offset < -fade.tolerance?'Too early. Drag right.':offset>fade.tolerance?'Too late. Drag left.':'';
}
// Keep both rulers on the midpoint when the player changes the fade length.
H.fadeHint=()=>scrubbed && H.step()?.midFade ? fadeHint() : '';
H.guideBar=()=>{
  const s=H.step();
  if (!s?.midFade) return s?.bar;
  const fade=fadeWindow();
  return fade ? 1+Math.floor(fade.middle/16) : s.bar;
};
/** @param {HelpStep} s @param {string} id @param {CommandArgs} args */
const meets = (s, id, args) => {
  if (id==='lo.view' && args.page==='notes' && args.v==='steps' && s.cmd==='notes.view')
    return s.args?.v===1;
  if (id==='lo.view' && args.page==='mix' && s.cmd==='go.mix') return true;
  if (id==='lo.view' && args.page==='vid' && args.v==='sequence' && s.cmd==='vid.view')
    return s.args?.value===A.vid.VIEWS.indexOf('TIMELINE');
  if (!(s.cmds || [s.cmd]).includes(id)) return false;
  if (s.part && H.partAction(s.part)) return false;
  // A player can stretch the dissolve beyond its entrance bar. Follow its actual duration.
  if (!s.midFade && s.bar!=null && Math.floor(args.step/16)+1!==s.bar) return false;
  const target=H.clipTarget(s);
  if (target && (target.need || (id!=='vid.scrub' && (args.k ?? A.vid.ui().cue)!==target.k))) return false;
  if (s.painting && args.slot!==A.paint.ui().slot) return false;
  if (s.clipTool && A.clipTools[args.value-1]?.name!==s.clipTool) return false;
  return Object.entries(s.args || {}).every(([k,v])=>args[k]===v || (k==='name' && s.cmd==='preset.load' && sameSound(s.args?.for,args[k],v)));
};
C.watchers.push((id, args, o) => {
  const s=H.step();
  if (!s || id.startsWith('tutorial.')) return;
  if (s.midFade) {
    if (id==='vid.scrub') scrubbed=args.step>=0 && H.clipTarget(s)?.need===null;
    if (id==='vid.join' || id==='vid.clipLength' || id==='vid.cueBar') scrubbed=false;
    return;
  }
  if (s.cmd==='vid.clipLength' && s.clipBar) {
    if (id==='edit.undo' || id==='edit.redo' || id==='vid.cueBar' || id==='vid.clipLength') {
      U.help.started=Host.now();
      U.help.mistake=id==='vid.clipLength' && args.k!==H.clipTarget(s)?.k ? 'Use the clip at bar '+s.clipBar+'.' : '';
    }
    return;
  }
  if (s.mark) return;
  if (s.sweep) {
    if (id==='patch.value') moveSweep(s,args,o?.merge);
    if (id==='edit.undo' || id==='edit.redo' || id==='preset.load' || id==='song.init') {
      U.help.ready=false; sweep=null; U.help.mistake='';
    }
    if (id==='track.select' || id==='transport.stop') {
      if (!U.help.ready) sweep=null;
      U.help.mistake='';
    }
    return;
  }
  if (s.listen && id==='section.launch') {
    listening=meets(s,id,args); heard=-1;
    U.help.ready=false; U.help.started=Host.now();
    U.help.mistake=listening?'':'Start at section '+(Number(s.args?.k)+1)+'.';
    return;
  }
  if (s.listen && listening && id==='transport.stop') {
    listening=false; heard=-1; U.help.mistake='Restart at section '+(Number(s.args?.k)+1)+'.';
    return;
  }
  if (watchInsert(s,id,args) || watchCell(s,id,args)) return;
  if (s.cmd==='section.unlink' && id==='section.unlink') {
    unlinkAt=args.k;
    U.help.started=Host.now();
    return;
  }
  if (s.page==='arrange' && (id==='go.arrange' || id==='edit.undo')) U.help.mistake='';
  if (s.cmd==='section.bars' && s.loopTrack!=null) {
    if (id==='section.bars') U.help.started=Host.now();
    U.help.mistake='';
    return;
  }
  if (s.cmd==='pattern.len' && s.part) {
    if (id==='pattern.len') U.help.started=Host.now();
    return;
  }
  if (s.part?.check) {
    if (id==='note.add' || id==='note.edit') {
      U.help.started=Host.now();
      U.help.mistake=H.partAction(s.part)?'Wrong pattern. Undo.':'';
    } else if (['edit.undo','edit.redo','track.select','track.snap','roll.draw','notes.view'].includes(id)) {
      U.help.mistake=''; U.help.started=Host.now();
    }
    return;
  }
  if (s.part?.range) {
    if (id==='note.add') {
      const [first,last]=s.part.range, step=args.notes[0].s;
      U.help.started=Host.now();
      U.help.mistake=H.partAction(s.part)?'Wrong pattern. Undo.':step>=first-1 && step<last?'':
        (step<first-1?'Early.':'Late.')+' Try '+(first===last?'step '+first:first+'–'+last)+'.';
    } else if (id==='edit.undo' || id==='edit.redo' || id==='track.select' || id.startsWith('note.')) U.help.mistake='';
    return;
  }
  if (s.steps) {
    if (s.steps.compare!=null && id==='step.accent' && s.part) {
      if (H.partAction(s.part)) {U.help.mistake='Wrong pattern. Undo.';return;}
      accentEdits.add(args.s);
    }
    const goal=H.stepGoal();
    U.help.mistake=id===s.cmd && goal && !goal.count && !goal.hint && s.miss ? s.miss : '';
    return;
  }
  if (s.hits) {
    if (id==='drum.hit') {
      U.help.mistake=args.pad===s.args?.pad?'':'Wrong row. Undo that hit.';
      U.help.started=Host.now();
    } else if (id==='edit.undo' || id==='edit.redo' || id==='track.select') U.help.mistake='';
    return;
  }
  if (id==='edit.undo' && U.help.ready) {
    U.help.ready=false;
    U.help.mistake='Undone. Try again.';
    return;
  }
  if (!meets(s,id,args)) {
    // Ignore navigation and playback. Explain attempts at the requested action.
    if (!(s.cmds || [s.cmd]).includes(id)) return;
    U.help.ready=false;
    U.help.started=Host.now();
    U.help.mistake=s.part && H.partAction(s.part)?'Wrong pattern.'
      : s.bar!=null?'Aim for bar '+H.guideBar()+'.'
      : s.clipBar && args.k!==H.clipTarget(s)?.k?'Use the clip at bar '+s.clipBar+'.'
      : s.miss || 'Check your selection.';
    return;
  }
  if (id==='file.save' || id==='file.export') return;
  if (id==='cell.copyNotes') copied={step:s,index:window.S88.song.tracks[args.t].patterns.length};
  if (id === 'song.init') {
    // The first eight bars and the names of two-bar sections should both be visible.
    U.arrange.view = 0; U.arrange.at = 0; U.arrange.scroll = 0; U.arrange.zoom = A.arrangeParts.BW.length - 1;
    if (H.tut()?.chapters?.includes('vid')) {
      const ui=A.vid.ui();
      ui.timeBars=8; ui.timelineStart=0; ui.cue=-1; ui.sel=0; delete ui.scrub;
    }
    U.roll.tool = 0; U.roll.chord=0; U.lo.fold=1; U.roll.zx = 0; U.roll.xs = 0;
  }
  U.help.ready=true;
  U.help.mistake='';
});
C.defs('global', [
  { id: 'help.open', args: { cmd: 'str?', ch: 'str?', topic: 'str?' }, label: 'HELP', icon: 'mHELP', keys: ['f1', '?'],
    tip: 'The manual: what every page, control and icon is for',
    gen: (c, r) => r() < 0.5 ? {} : { ch: CHAPTERS[Math.floor(r() * CHAPTERS.length)] },
    run: (c, a) => {
      A.iconEditor.current = null;
      const id = a.cmd !== undefined ? String(a.cmd) : a.ch || a.topic ? '' : H.hovered(), at = id ? H.find(id) : null;
      if (U.page !== 'help') {
        U.help.from = U.page;
        U.help.card = U.lo?.on && U.lo.tab === 'more' ? U.lo.card : '';
      }
      U.help.topic = String(a.topic || '');
      U.help.visit = (U.help.visit || 0) + 1;
      U.help.ch = a.ch && (CHAPTERS.includes(String(a.ch)) || !!EXTRA[String(a.ch)]) ? String(a.ch) : at ? at.ch : chapterOfPage(U.page);
      U.help.cmd = at ? id : '';
      H.load(); Host.go('help');
    } },
  { id: 'tutorial.stop', args: {}, label: 'STOP THE TUTORIAL', icon: 'del', tip: 'Put the tutorial away (your song stays as it is)',
    when: () => !!U.help.tut, gen: () => ({}), run: () => { draft=null; resetStepChecks(); U.help.tut = ''; U.help.step = 0; U.help.ready=false; U.help.mistake=''; } },
  { id: 'tutorial.skip', needs: () => (H.step() || !H.tuts.length ? null : ['tutorial.start', { key: H.tuts[0].key }]), args: {}, label: () => H.stepReady()?'NEXT':'SKIP', icon: 'right', tip: () => H.stepReady()?'Continue to the next step':'Skip this step',
    when: () => !!H.step(), gen: () => ({}), run: () => { resetStepChecks(); U.help.step++; U.help.started=Host.now(); U.help.ready=false; U.help.mistake=''; } },
]);
C.defs('help', [
  { id: 'help.chapter', args: { ch: 'str' }, label: (c, a) => a.ch ? H.titleOf(String(a.ch)) : 'A CHAPTER',
    noIcon: 'a chapter: its title', tip: 'Read this chapter',
    gen: (c, r) => { const ks = CHAPTERS.concat(Object.keys(EXTRA)); return { ch: ks[Math.floor(r() * ks.length)] }; },
    run: (c, a) => { A.iconEditor.current = null; U.help.ch = String(a.ch); U.help.cmd = ''; U.help.topic = ''; U.help.visit = (U.help.visit || 0) + 1; } },
  { id: 'help.back', args: {}, shadows: ['aud.stop'], label: 'BACK', icon: 'left', keys: ['esc'], tip: 'Back to the page you were on',
    gen: () => ({}), run: () => {
      if (A.iconEditor.current) return C.exec('icon.action', { action: 'DONE' });
      Host.go(U.help.from && U.help.from !== 'help' ? U.help.from : 'notes');
      // Some touch cards, including Genres, have no corresponding desktop page.
      if (U.lo?.on && U.help.card && U.help.card !== 'help') C.exec('lo.card', { card: U.help.card });
    } },
  { id: 'help.show', args: { ch: 'str' }, label: 'SHOW ME', icon: 'right', tip: 'Go to the page this chapter is about',
    when: (c, a) => CHAPTERS.includes(String(a.ch)) && a.ch !== 'machine',
    gen: (c, r) => ({ ch: CHAPTERS[1 + Math.floor(r() * (CHAPTERS.length - 1))] }), run: (c, a) => { const p = PARTS[String(a.ch)]; Host.go(p ? p.page : String(a.ch)); if (p && p.cmd) C.exec(p.cmd, Object.assign({}, p.args)); } },
  // THE BLOCKS: a sound block heard, its own small patch round the test sound (S88Micro.demo), made on the screen
  { id: 'help.hear', args: { type: 'str' }, label: (c, a) => a.type ? 'HEAR ' + String(a.type) : 'HEAR A BLOCK', icon: 'speaker', tip: 'Hear this block: four plucked notes through a small patch round it',
    when: (c, a) => !!(window.S88Micro && window.S88Micro.demo(String(a.type))),
    gen: (c, r) => { const ks = window.S88Micro ? Object.keys(window.S88Micro.NODES).filter(k => k !== 'NATIVE') : []; return ks.length ? { type: ks[Math.floor(r() * ks.length)] } : null; },
    run: (c, a) => { const MC = window.S88Micro, sr = 32000, s = MC.demoSound(String(a.type), sr); if (!s) { Host.say('Nothing to hear for ' + a.type); return; } L.playBuffer([s.L, s.R], sr); Host.say('Hearing ' + a.type); } },
  { id: 'tutorial.start', args: { key: 'str' }, label: (c, a) => ((H.tuts.find(t => t.key === a.key) || { title: '' }).title || 'A TUTORIAL'),
    icon: 'play', tip: 'Start this tutorial: follow the steps on screen',
    when: (c, a) => H.tuts.some(t => t.key === a.key),
    gen: (c, r) => H.tuts.length ? { key: H.tuts[Math.floor(r() * H.tuts.length)].key } : null,
    run: (c, a) => { const t=H.tuts.find(t=>t.key===a.key); if (t) { draft=null; start(t); } } },
]);
H.load();
})();
