// STELLATE 88 core: THE CONSOLE as a place to learn (docs/STELLATE88.md 54; the roadmap's architecture: "a tutorial is
// an SPL program run a step at a time, each step said, heard and undoable"). A lesson is an SPL script,
// ui/spl/lessons/NAME.spl, cut into steps by its step("WHAT THIS STEP IS") lines (the `lesson` library's words: run
// whole, by tools/spl.js, it makes the same song). `lesson` lists them, `lesson fugue` starts one. The runner runs a
// step in the console's session, says what the step said, plays what it made (play("loop"): the scene looping;
// play("song"): the song from its start; play("once"): the pattern once) and offers the way on as numbered links: NEXT,
// AGAIN, BACK (the step undone), SHOW (the notes as text), LEAVE. A step is one undo step. Between steps the
// machine is the learner's: what they change stays, and the next step builds on what is there. No drawing here: the
// links are the console's.
// Here too the words that choose a sound by ear: `sound` (what the track could play: the presets by kind) and `osc`
// (what its operator could be: its kind, its wave), each a list of numbered links; one chosen is put on and heard at
// once (the selection, or a note), another number tries another, undo steps back. How a sound is chosen unseen.
(function () {
'use strict';
const C = window.S88C, Doc = window.S88Doc, M = window.S88;
const A = window.S88App;
const U = window.S88State.U;
const K = A.consoleParts; // (os/app/console.js: its words, its log, its session)
/** the lessons shipped with the screen: ui/spl/lessons/NAME.spl */
const LESSONS = A.studies.map(s => s[0]);
/** @typedef {{ name: string, label: string }} FollowUp */
/** @typedef {{ title: string, src: string, play: string, actions: StudyAction[], goal?:StudyGoal, view?:string, beats:number, track?:number, original?:Note[], pattern?:number, cue?:string, words?: string[] }} Step */
/** the lesson under way: its steps, the one last run (-1: none yet), and the undo entry created by each step
 * @type {{ name: string, title: string, follow?: FollowUp, pre: string, steps: Step[], context: string[], contextAt?: number, at: number, marks: (HistoryEntry | null)[], promptAt: number, original: string, guided?:boolean, heard?:number, previous?:number, track?:number, mistake?:string, tried?:Set<StudyAction>, busy?:boolean } | null} */
let L = null;
const links = (/** @type {[string, string][]} */ ls) => { if (K.links) K.links(ls); };

/** a lesson's text cut into what runs before the first step and its steps @param {string} name @param {string} text */
const parse = (name, text) => {
  let title = name.toUpperCase(); /** @type {string[]} */ const pre = []; /** @type {{ title: string, lines: string[], play: string, actions: StudyAction[], goal?:StudyGoal, view?:string, beats:number }[]} */ const steps = [];
  /** @type {string[]} */ const context = [];
  /** @type {string|undefined} */ let defaultView;
  for (const raw of String(text).replace(/\r/g, '').split('\n')) {
    const note = /^# @listen (.+)$/.exec(raw);
    if (note) { context.push(note[1]); continue; }
    let m = /^lesson\("(.*)"\)\s*$/.exec(raw); if (m) { title = m[1]; continue; }
    m = /^step\("(.*)"\)\s*$/.exec(raw); if (m) { steps.push({ title: m[1], lines: [], play: 'loop', actions:[], view:defaultView, beats:4 }); continue; }
    const st = steps[steps.length - 1];
    const view=/^# @view (steps|picture|chords)$/.exec(raw);
    if (view) { if (st) st.view=view[1]; else defaultView=view[1]; continue; }
    const hint=/^# @beats (\d+)$/.exec(raw);
    if (st && hint) { st.beats=Math.max(1,Number(hint[1])); continue; }
    const explore=/^# @explore (.+)$/.exec(raw);
    if (st && explore) {
      st.goal=window.S88Spl.studyGoal(explore[1]) || undefined;
      continue;
    }
    const action=/^# @try (.+)$/.exec(raw);
    if (st && action) {
      const item=window.S88Spl.studyAction(action[1]);
      if (item) st.actions.push(item);
      continue;
    }
    m = /^play\("(loop|song|once|none)"\)\s*$/.exec(raw); if (m && st) { st.play = m[1]; continue; }
    (st ? st.lines : pre).push(raw);
  }
  const tag = /^# @course ([a-z][a-z0-9-]*) ([A-Z]{2,8})$/m.exec(text);
  const follow = tag && A.courses().includes(tag[1]) ? { name: tag[1], label: tag[2] } : undefined;
  return { name, title, follow, context, pre: pre.join('\n'), steps: steps.map(s => ({ title: s.title, actions:s.actions, goal:s.goal, view:s.view, beats:s.beats, src: s.lines.join('\n'), play: s.play })) };
};
const fetchLesson = async (/** @type {string} */ name) => { const t = await window.S88L.fetchText('spl/lessons/' + name + '.spl'); return typeof t === 'string' ? parse(name, t) : null; };
const looping = () => !!C.describe('transport.loop').on;
/** hear what a step made, from the top @param {string} how */
const play = how => {
  if (how === 'none') return;
  if (how === 'once') { const tr = M.song.tracks[U.track], pat = tr && tr.patterns ? tr.patterns[A.patternIndex(U.track)] : null; if (pat && A.hearPattern) A.hearPattern(U.track, { len: pat.len, notes: pat.notes }); return; }
  C.exec('transport.stop', {});
  if (how === 'song') C.exec('section.launch', { k: 0 }); else { C.exec('section.select', { k: 0 }); if (!looping()) C.exec('transport.loop', {}); }
};
const WAYS = /** @type {[string, string][]} */ ([['NEXT', 'lesson next'], ['AGAIN', 'lesson again'], ['BACK', 'lesson back'], ['SHOW', 'lesson show'], ['LEAVE', 'lesson leave']]);
const offer = () => { const l = L; if (!l) return; const last = l.at >= l.steps.length - 1;
  links(WAYS.map((w, i) => i || !last ? w : /** @type {[string, string]} */ (['FINISH', w[1]]))); };
/** run step i: its text said, what it made heard and shown, one undo step @param {number} i */
const runStep = async i => {
  const l = L; if (!l) return; const st = l.steps[i];
  Doc.sync();
  const before = Doc.history[Doc.history.length - 1];
  K.out(l.title + ', ' + (i + 1) + ' OF ' + l.steps.length + ': ' + st.title);
  const r = await K.runSpl((i === 0 && l.pre.trim() ? l.pre + '\n' : '') + st.src, ('LESSON ' + (i + 1) + ': ' + st.title).slice(0, 32));
  for (const s of r.out) K.out(s);
  const top = Doc.history[Doc.history.length - 1];
  const entry = top && top !== before ? top : null;
  if (!r.ok) { // (what it did before it stopped is taken back: a step is whole or not at all)
    if (entry) A.undo();
    if (l.guided) openDetails();
    K.err(S88L10n.t('ui-console-teach-the-step-could-not-run-value-error', { value: String(r.line ? ' (LINE ' + r.line + ')' : ''), error: String(r.error) }));
    links(/** @type {[string, string][]} */ ([['TRY AGAIN', 'lesson next'], ['BACK', 'lesson back'], ['LEAVE', 'lesson leave']])); return;
  }
  l.marks[i] = entry; l.at = i; st.cue=r.out[0]; st.words = r.out.slice();
  for (const action of st.actions) {
    const hint=S88L10n.t('ui-console-teach-try-source-tip', { source: String(action.source) });
    K.out(hint); st.words.push(hint);
  }
  if (st.goal) {
    st.pattern=A.patternIndex(U.track);
    st.original=A.pattern().notes.map(n=>({...n}));
    const hint=exercisePrompt(st.goal);
    K.out(hint); st.words.push(hint);
  }
  st.track=U.track; l.track=U.track; l.heard=0; l.previous=undefined; l.mistake=''; l.tried=new Set();
  if (U.console.cur) { U.console.cur.at = 0; U.console.cur.sel = null; } // (the little roll: from the top)
  play(st.play); offer(); l.promptAt = U.console.n;
  if (l.guided) focusStudy();
};
const noLesson = () => { K.err(S88L10n.t('ui-console-teach-no-lesson-under-way-lesson-lists-error')); };
// History is bounded. An index can point at another edit after the oldest entry rolls off.
const rewind = (/** @type {HistoryEntry | null} */ entry) => {
  if (!entry) return true;
  Doc.sync();
  const pos = Doc.history.indexOf(entry);
  if (pos < 0) { K.err(S88L10n.t('ui-console-teach-this-step-is-no-longer-in-error')); return false; }
  while (Doc.history.length > pos && Doc.canUndo()) A.undo();
  return true;
};
// Follow the actual insert so edits to the study's copy stay visible.
const studyChip = () => {
  const track = M.song.tracks[U.track];
  if (!track) return null;
  for (const insert of A.inserts(track)) {
    if (insert.type !== 'USER' || insert.prog == null) continue;
    const program = M.song.micro?.[insert.prog];
    if (program?.spl && program.tool === 'MUSIC EFFECT') return { index: insert.prog, program };
  }
  return null;
};
// Keep the typed form, the button and the highlighted control tied to one
// action in the study. The guide never runs a suggestion on its own.
function openDetails() {
  if (L) L.guided=false;
  if (!U.console.open) C.exec('console.open',{});
}
function focusStudy() {
  const l=L, st=l?.steps[l.at];
  if (!l || !st) return;
  l.guided=true; l.track=st.track;
  const video=st.view==='picture' || st.actions.some(a=>a.cmd.startsWith('paint.')), steps=st.view==='steps' || st.actions.some(a=>a.cmd.startsWith('step.'));
  if (st.track!=null && M.song.tracks[st.track] && U.track!==st.track) C.exec('track.select',{t:st.track});
  if (U.console.open) C.exec('console.open',{});
  if (st.goal?.kind==='pad') U.pad=st.goal.pad;
  if (st.goal) U.roll.fold=0;
  U.roll.tool=0; U.roll.xs=0; U.roll.zoom={notes:{x:0,y:0},drum:{x:0,y:0}};
  U.roll.view=steps?1:0;
  const lane=st.actions.find(a=>a.cmd==='lane.set');
  if (lane) U.roll.lane=lane.args.j;
  if (C.get(video?'go.vid':'go.notes')) C.exec(video?'go.vid':'go.notes',{});
}
// Only count steps reported by the audio transport. A paused transport
// cannot complete a listening prompt just because the window is open.
const beforeStatus=M.onStatus;
M.onStatus=st=>{
  beforeStatus?.(st);
  const l=L, step=l?.steps[l.at];
  if (!l || !step || !l.guided || l.busy) return;
  const t=M.transport;
  if (!t.playing) { l.previous=undefined; return; }
  const now=t.posSteps;
  if (l.previous!=null) l.heard=Math.min(step.beats*4,(l.heard || 0)+Math.max(0,now-l.previous));
  l.previous=now;
};
// The console preserves the typed form. Other views name the visible
// control and count steps from one, just as the grid does.
function present(/** @type {StudyAction} */ action) {
  const {cmd,args:a}=action, step=Number(a.s)+1;
  const verb='Click ';
  const button=(/** @type {string} */ label,/** @type {string} */ purpose)=>
    ({...action,label,hint:verb+label+' '+purpose+'.'});
  switch (cmd) {
    case 'note.edit': {
      const pitch=M.noteName(a.n);
      return button(pitch,'to move note '+(a.i+1)+' without changing its rhythm');
    }
    case 'paint.beats': return button(A.paint.beatLabels[a.value],'to change how often the picture repeats');
    case 'insert.param': {
      const insert=M.song.tracks[a.t] && A.inserts(M.song.tracks[a.t])[a.slot];
      const name=window.S88D.insertParams(insert,M.song)[a.k]?.label || 'KNOB '+(a.k+1);
      return button(name+' '+a.value,'to change the effect. Undo to compare');
    }
    case 'op.value': case 'env.value': {
      const env=cmd==='env.value', field=(env?A.soundLo.ENVF:A.soundLo.OPF)[a.key];
      const label=env?S88L10n.t('ui-console-teach-decay-label'):field[0];
      return button(label+' '+a.value,'to change oscillator '+'ABCD'[a.k]+'. Undo to compare');
    }
    case 'step.pitch': {
      const pitch=M.noteName(a.n);
      return {...action,label:S88L10n.t('ui-console-teach-pitch-at-step-label', { pitch: String(pitch), step: String(step) }),hint:S88L10n.t('ui-console-teach-drag-the-note-on-step-step-tip', { step: String(step), pitch: String(pitch) })};
    }
    case 'step.slide': case 'step.accent': case 'step.gate': {
      const name=cmd.slice(5), label=name.toUpperCase()+' '+step;
      return {...action,label,hint:S88L10n.t('ui-console-teach-value-on-step-step-tip', { value: String(verb+name), step: String(step) })};
    }
    case 'lane.set': {
      const lane=M.song.tracks[U.track]?.patterns[A.patternIndex(U.track)]?.lanes?.[a.j];
      return button(S88L10n.t('ui-console-teach-set-v-label', { v: String(a.v) }),'to change '+(lane?.dst || 'lane '+(a.j+1))+' on step '+step);
    }
    case 'section.bars': return button(S88L10n.t('ui-console-teach-bars-bars-label', { bars: String(a.bars) }),'to resize scene '+(a.k+1));
    case 'track.select': return button(M.song.tracks[a.t]?.name || S88L10n.t('ui-console-teach-track-value-label', { value: String((a.t+1)) }),'to see that track');
    case 'mangle.param': return button(a.k.toUpperCase()+' '+a.value,'and listen for the change');
    default: return button(C.labelOf(cmd,a),'to try it');
  }
}
/** @param {StudyGoal} goal */
function exercisePrompt(goal,visual=false) {
  if (goal.kind==='time') return visual?'Drag the last note left or right. Keep its pitch.':'Move the last note earlier or later. Keep its pitch.';
  if (goal.kind==='pad') {
    const pad=M.song.tracks[U.track].kit?.[goal.pad]?.name || 'pad '+(goal.pad+1);
    return visual?'Click a lit '+pad+' step, then an empty step in the same row.':'Move one '+pad+' hit. Keep the other drums in place.';
  }
  const end=goal.count===1?'note':(goal.count===2?'two':goal.count)+' notes';
  return visual?'Drag the last '+end+' up or down. Keep the rhythm.':'Change the pitch of the last '+end+'. Keep the rhythm.';
}

// Re-read the actual notes after every edit, including Undo, a console edit
// and a return from another display. Array order is not musical order.
/** @param {StudyGoal} goal @param {Note[]} original @param {Note[]} notes */
function exercise(goal,original,notes) {
  const start=window.S88Edits.noteStart;
  const prompt=exercisePrompt(goal,true);
  const state=(/** @type {number} */ progress,/** @type {string} */ text,/** @type {number[]} */ targets=[],wrong=false)=>({progress,text,targets,wrong});
  const retry=(/** @type {string} */ text)=>state(0,text,[],true);
  const shape=(/** @type {Note} */ n)=>[n.s,n.o||0,n.l??1,n.n].join('/');
  const same=(/** @type {Note[]} */ a,/** @type {Note[]} */ b)=>a.map(shape).sort().join(',')===b.map(shape).sort().join(',');
  if (goal.kind==='pad') {
    const other=(/** @type {Note} */ n)=>n.n!==goal.pad;
    if (!same(original.filter(other),notes.filter(other))) return retry('Another drum changed. Undo that edit and keep its rhythm.');
    const before=original.filter(n=>!other(n)), hits=notes.filter(n=>!other(n));
    const removed=before.filter(n=>!hits.some(h=>start(h)===start(n)));
    const added=hits.filter(n=>!before.some(h=>start(h)===start(n)));
    if (hits.length!==before.length-removed.length+added.length || new Set(hits.map(start)).size!==hits.length)
      return retry('Two hits share a step. Undo and choose an empty step.');
    if (removed.length>1 || added.length>1) return retry('More than one hit changed. Undo the extra change.');
    const targets=notes.flatMap((n,i)=>!other(n) && !added.includes(n)?[i]:[]);
    if (!added.length && !removed.length) return state(0,prompt,targets);
    if (!added.length) return state(.5,'Now choose a different empty step in the same row.');
    if (!removed.length) return state(.5,'Now remove one of the original hits in this row.',targets);
    return state(1,'One hit moved. How does the pulse feel against the other drums?');
  }
  const sorted=(/** @type {Note[]} */ ns)=>ns.slice().sort((a,b)=>start(a)-start(b) || a.n-b.n);
  const a=sorted(original), b=sorted(notes), count=goal.kind==='pitch'?goal.count:1;
  if (a.length<count) return retry('There are too few notes for this exercise. Go back and try again.');
  if (b.length!==a.length) return retry(b.length<a.length?'A note disappeared. Undo, then drag from its middle.':'That added a note. Undo, then drag an existing note.');
  if (goal.kind==='time') {
    const end=a[a.length-1];
    const i=notes.findIndex((n,i)=>n.n===end.n && n.l===end.l && same(a.slice(0,-1),notes.filter((_,j)=>i!==j)));
    if (i<0) return retry('Keep the pitches and lengths. Undo and drag the last note sideways.');
    return start(notes[i])===start(end)?state(0,prompt,[i]):state(1,'The timing changed. Where do you hear the echo answer now?');
  }
  if (a.some((n,i)=>n.s!==b[i].s || (n.o||0)!==(b[i].o||0) || n.l!==b[i].l))
    return retry('The rhythm changed. Undo and drag straight up or down.');
  if (!same(a.slice(0,-count),b.slice(0,-count))) return retry('An earlier note changed. Undo and try the ending.');
  const remaining=b.flatMap((n,i)=>i>=a.length-count && n.n===a[i].n?[notes.indexOf(n)]:[]);
  if (remaining.length===count) return state(0,prompt,remaining);
  if (remaining.length) return state(1-remaining.length/count,remaining.length===1?'One left. Drag the highlighted note up or down.':remaining.length+' left. Change the highlighted pitches.',remaining);
  return state(1,'The rhythm stayed the same. How does the new ending feel?');
}
A.studyVisible=()=>!!L?.guided && L.at>=0 && (!U.console.open && (U.page==='notes' || U.page==='vid'));
A.studyGuide=()=>{
  const l=L, st=l?.steps[l.at];
  if (!l || !st || !A.studyVisible()) return null;
  let progress=Math.min(1,(l.heard || 0)/(4*st.beats));
  const cue=st.cue || st.title, actions=st.actions.map(present);
  const keys=/** @type {Set<number>} */ (new Set());
  const pending=actions.filter((_,i)=>!l.tried?.has(st.actions[i]));
  let text=progress===1 && pending.length ? pending.map(a=>a.hint).join(' ') : cue;
  const at=A.playStep(U.track);
  if (at!=null && U.track===st.track && st.view!=='picture') {
    const pat=A.pattern(), now=at%pat.len;
    const sounding=pat.notes.filter(n=>{
      const start=window.S88Edits.noteStart(n);
      return start<=now && now<start+(n.l??1);
    });
    for (const n of sounding) keys.add(n.n);
    if (st.view==='chords' && progress===1) {
      const chord=A.readNotes(sounding,M.song)[0];
      text=keys.size?[chord,Array.from(keys).sort((a,b)=>a-b).map(n=>M.noteName(n)).join('  ')].filter(Boolean).join('   '):'Rest';
    }
  }
  const pattern=st.pattern, pad=st.goal?.kind==='pad'?st.goal.pad:undefined;
  const task=st.goal && st.original && U.track===st.track && A.patternIndex(U.track)===pattern
    ? exercise(st.goal,st.original,A.pattern().notes) : null;
  if (task) {
    if (progress===1 || task.progress || task.wrong) text=task.text;
    progress=task.progress;
  } else if (st.goal) progress=0;
  text=l.mistake || text;
  return {text,keys,actions,progress,pattern,pad,targets:task?.targets || [],at:l.at,total:l.steps.length,title:st.title,busy:!!l.busy,wrong:!!l.mistake || !!task?.wrong,track:l.track};
};
C.watchers.push((id,args)=>{
  const l=L, st=l?.steps[l.at];
  if (!l?.guided || l.busy || !st || !st.actions.length) return;
  if (id==='edit.undo' || id==='edit.redo') { l.mistake=''; l.tried?.clear(); return; }
  const candidates=st.actions.filter(a=>a.cmd===id);
  const a=candidates.find(a=>a.args.s===args.s) || candidates[0];
  if (!a || (id!=='track.select' && U.track!==st.track)) return;
  const match=Object.entries(a.args).every(([k,v])=>args[k]===v);
  if (match) l.tried?.add(a);
  else l.tried?.delete(a);
  l.mistake=match?'':id.startsWith('step.') && a.args.s!==args.s
    ? 'That was step '+(args.s+1)+'. Try step '+(a.args.s+1)+'. Undo takes it back.'
    : id==='track.select'?'':present(a).hint;
});
/** @type {FollowUp | undefined} */ let follow;
const finishLinks = () => {
  /** @type {[string,string][]} */ const items = [['SAVE AS', 'lesson save'], ['PLAY', 'play'], ['STOP', 'stop'], ['STUDIES', 'lesson']];
  if (follow) {
    K.out(follow.label + ' saves a copy in Files and opens the ' + follow.name + ' course.');
    items.push([follow.label, 'course ' + follow.name + ' save']);
  }
  links(items);
};
/** @type {Record<string, () => any>} */
const DO = {
  focus: () => { if (!L || L.at<0) return noLesson(); focusStudy(); offer(); L.promptAt=U.console.n; },
  details: () => { if (!L) return noLesson(); openDetails(); DO.prompt(); },
  next: () => { const l = L; if (!l) return noLesson();
    if (l.at >= l.steps.length - 1) { if (l.guided) openDetails(); follow = l.follow; L = null; K.out(l.title + ': DONE. Save your piece or keep playing.'); finishLinks(); return; }
    if (l.busy) return;
    l.busy=true;
    return runStep(l.at + 1).finally(()=>{l.busy=false;}); },
  again: () => { const l = L; if (!l || l.at < 0) return noLesson(); const st = l.steps[l.at]; l.heard=0; l.previous=undefined; K.out('AGAIN: ' + st.title); play(st.play === 'none' ? 'loop' : st.play); offer(); l.promptAt = U.console.n; },
  back: () => { const l = L; if (!l) return noLesson(); if (l.at < 0) { K.out('AT THE START OF ' + l.title); return offer(); }
    if (l.busy) return;
    if (!rewind(l.marks[l.at])) { if (l.guided) openDetails(); return offer(); }
    l.heard=0; l.previous=undefined; l.mistake=''; l.tried=new Set();
    l.at--; K.out(l.at < 0 ? 'BACK AT THE START: NOTHING OF THE LESSON IS LEFT' : 'BACK TO ' + (l.at + 1) + ' OF ' + l.steps.length + ': ' + l.steps[l.at].title);
    if (l.guided) { if (l.at>=0) focusStudy(); else openDetails(); }
    if (l.at >= 0) play(l.steps[l.at].play); else C.exec('transport.stop', {}); offer(); l.promptAt = U.console.n; },
  save: () => {
    if (!C.get('file.saveAs')) return K.err(S88L10n.t('ui-console-teach-save-this-song-from-files-error'));
    if (L) offer(); else finishLinks();
    C.exec('file.saveAs', { checkName: true });
  },
  resume: () => {
    if (!L) return noLesson();
    if (C.get('go.notes')) C.exec('go.notes', {});
    if (!U.console.open) C.exec('console.open', {});
    offer(); L.promptAt = U.console.n;
  },
  chip: () => {
    if (!L) return noLesson();
    const chip = studyChip();
    if (!chip) return K.err(S88L10n.t('ui-console-teach-choose-a-track-with-an-spl-error'));
    if (!C.get('go.design')) return K.out(A.designText(chip.program));
    if (U.design.text != null && U.design.text !== A.designText(A.designProg(M.song)))
      return K.err(S88L10n.t('ui-console-teach-apply-or-revert-your-draft-in-error'));
    C.exec('design.prog', { value: chip.index });
    U.design.view = 2;
    C.exec('go.design', {});
    if (U.console.open) C.exec('console.open', {});
  },
  context: () => {
    const l = L; if (!l || l.at < 0) return noLesson();
    if (!l.context.length) { K.out('This study has no listening note.'); return offer(); }
    l.context.forEach(line => K.out(line));
    offer(); l.contextAt = U.console.n;
  },
  prompt: () => {
    const l = L; if (!l || l.at < 0) return noLesson();
    l.steps[l.at].words?.forEach(line => K.out(line));
    offer(); l.promptAt = U.console.n;
  },
  source: () => {
    const l = L; if (!l || l.at < 0) return noLesson();
    const st = l.steps[l.at];
    K.out(st.title + ' · SPL');
    for (const line of st.src.split('\n')) if (line.trim()) K.out(line);
    offer();
  },
  leave: () => {
    if (!L) return noLesson();
    if (L.guided) openDetails();
    K.out('KEEP leaves this piece open. RETURN brings back your previous song.');
    links([['KEEP', 'lesson stop'], ['RETURN', 'lesson return'], ['CONTINUE', 'lesson prompt']]);
  },
  return: () => {
    const l = L; if (!l) return noLesson();
    if (l.at >= 0 && !rewind(l.marks[0])) {
      K.out('A copy of the song you started with is still here. Restore it or keep working.');
      links([['RESTORE', 'lesson restore'], ['KEEP', 'lesson stop']]);
      return;
    }
    L = null; C.exec('transport.stop', {}); K.out('Returned to ' + M.song.name + '. Type redo to replay a change.');
  },
  restore: () => {
    const l = L; if (!l) return noLesson();
    C.exec('transport.stop', {});
    A.setSong(l.original, null, { label: S88L10n.t('ui-console-teach-restore-before-study-label') });
    L = null;
    K.out('Restored ' + M.song.name + '. Type undo to bring back the study.');
  },
  show: () => { const l = L; if (!l) return noLesson(); K.WORDS.show(['all'], 'show all'); K.out('Type = followed by your version of the notes and press Return to hear it.'); offer(); },
  stop: () => { const l = L; if (!l) return noLesson(); L = null; C.exec('transport.stop', {}); K.out('LEFT ' + l.title + ' AT STEP ' + (l.at + 1) + '. Your music stays here.'); },
};
K.WORDS.lesson = async (/** @type {string[]} */ ws) => {
  const w = (ws[0] || '').toLowerCase();
  if (!w || /^\/\d+$/.test(w)) {
    const page = Math.max(1, Math.min(Math.ceil(A.studies.length / perPage()), Number(w.slice(1)) || 1));
    const first = (page - 1) * perPage();
    const visible = A.studies.slice(first, first + perPage());
    K.out('Each study starts a new piece. Type lesson one save to keep a copy of your current song in Files first.');
    for (const [key, title] of visible) K.out('lesson ' + key + '   ' + title);
    if (L) K.out('Continue ' + L.title + ' with lesson next.');
    return offerList(A.studies.map(([key]) => [key.toUpperCase(), 'lesson ' + key]), page, 'lesson');
  }
  if (!LESSONS.includes(w) && !Object.prototype.hasOwnProperty.call(DO, w)) return K.err(S88L10n.t('ui-console-teach-no-lesson-called-value-type-lesson-error', { value: String(w.toUpperCase()) }));
  if (DO[w]) return DO[w]();
  const song = M.song;
  const guided=ws[1]==='guided';
  if (guided) ws=[w,...ws.slice(2)];
  const fail=(/** @type {string} */ message)=>{ if (guided) openDetails(); K.err(message); };
  const l = await fetchLesson(w); if (!l || !l.steps.length) return fail(S88L10n.t('ui-console-teach-no-lesson-called-value-lesson-lists-error', { value: String(w.toUpperCase()) }));
  let copy;
  if (ws.length > 1) {
    if (ws.length !== 2 || ws[1].toLowerCase() !== 'save') return fail(S88L10n.t('ui-console-teach-try-lesson-w-save-to-save-error', { w: String(w) }));
    if (song !== M.song) return fail(S88L10n.t('ui-console-teach-your-song-changed-choose-the-study-error'));
    try { copy = await window.S88L.saveSongCopy(); }
    catch { return fail(S88L10n.t('ui-console-teach-could-not-confirm-the-copy-your-error')); }
    if (song !== M.song) return fail(S88L10n.t('ui-console-teach-saved-copy-your-music-changed-so-error', { copy: String(copy) }));
  }
  if (A.course && A.course()) await C.exec('course.stop', {}); // (one at a time: a course under way is left, as its STOP leaves it)
  Doc.sync();
  follow = undefined;
  L = Object.assign(l, { guided, original: JSON.stringify(M.song), at: -1, marks: /** @type {(HistoryEntry | null)[]} */ ([]), promptAt: -1 }); U.console.at.length = 0; // (the lesson chooses its tracks: out of any part)
  K.out(l.title + ': ' + l.steps.length + ' STEPS. Choose NEXT to continue or SHOW to see the notes.');
  await runStep(0);
  if (copy) window.S88Host.say(S88L10n.t('ui-console-teach-saved-copy-in-files-notice', { copy: String(copy) }));
};
/** the lesson under way left, as its STOP leaves it (a course opened: one at a time) */
A.lessonStop = () => { follow = undefined; if (L) DO.stop(); };
// a lesson under way: next and back alone step it, as lesson next and lesson back (the cursor's own: > and <, next N, prev)
K.before.push(async line => { const w = line.trim().toLowerCase(); if (!L || (w !== 'next' && w !== 'back')) return false;
  K.out('= lesson ' + w); await DO[w](); return true; });
// a lesson under way and another line run: the way on stays in reach. A line with links of its own gains one more,
// said; after any other the lesson's links stand as they were last said (their numbers still answer)
K.after.push(line => { if (!L || /^\s*lesson\b/.test(line)) return; const co = U.console;
  if (!co.links) { co.links = WAYS.map(l => ({ label: l[0], line: l[1] })); return; }
  if (!co.links.some(x => x.line === 'lesson next')) { co.links.push({ label: S88L10n.t('ui-console-teach-lesson-next-label'), line: 'lesson next' }); K.out('[' + co.links.length + '] LESSON: NEXT'); } });
K.reset.push(() => { follow = undefined; L = null; last = null; });

// ============================================================ a sound chosen by ear: sound, osc
const D = window.S88D;
/** the list last offered, kept while its sounds are tried: a number after one tries another @type {{ label: string, line: string }[] | null} */
let last = null;
const perPage = () => 9;
/** a list offered as links, a page of it @param {[string, string][]} all @param {number} page @param {string} more (the line that lists the next page) */
const offerList = (all, page, more) => {
  const PAGE = all.length === perPage() + 1 ? all.length : perPage(), pages = Math.max(1, Math.ceil(all.length / PAGE)), p = Math.max(1, Math.min(pages, page)), ls = all.slice((p - 1) * PAGE, p * PAGE);
  if (p < pages) ls.push(['MORE', more + ' /' + (p + 1)]);
  else if (more === 'lesson' && p > 1) ls.push(['FIRST', 'lesson /1']);
  links(ls); last = U.console.links ? U.console.links.slice() : null;
};
const again = () => { if (last) U.console.links = last.slice(); };
/** hear the track as it now sounds: the console's selection if it has notes, else one note (the pattern's first, or
 * a C; a drum track's chosen pad) @param {number} t @returns {string} what was played */
const audition = t => {
  const tr = M.song.tracks[t]; if (!tr || !A.hearPattern) return '';
  const cu = U.console.cur, pat = tr.patterns ? tr.patterns[A.patternIndex(t)] : null, sel = cu && K.trackHere() === t ? cu.sel : null;
  if (sel && pat) { const ns = pat.notes.filter(x => x.s >= sel[0] && x.s < sel[1]).map(x => Object.assign({}, x, { s: x.s - sel[0] })); if (ns.length) { A.hearPattern(t, { len: sel[1] - sel[0], notes: ns }); return 'THE SELECTION'; } }
  const n = tr.mode === 3 ? U.pad | 0 : pat && pat.notes.length ? pat.notes.reduce((m, x) => x.s < m.s ? x : m).n : tr.mode === 1 ? 36 : 60;
  A.hearPattern(t, { len: 4, notes: [{ s: 0, n, l: 3 }] }); return tr.mode === 3 ? 'PAD ' + (n + 1) : 'A NOTE';
};
const front = () => { const t = K.trackHere(), tr = M.song.tracks[t]; if (!tr) { K.err(S88L10n.t('ui-console-teach-no-track-here-error')); return null; } if (tr.mode === 4) { K.err(S88L10n.t('ui-console-teach-an-audio-track-plays-its-clips-error')); return null; }
  if (U.track !== t) C.exec('track.select', { t }); return { t, tr, drum: tr.mode === 3 }; };
/** sound: the kinds of sound; sound BASS (a kind, or part of a name): its sounds; sound use NAME: put on and heard */
K.WORDS.sound = (/** @type {string[]} */ ws) => {
  const f = front(); if (!f) return; const kind = f.drum ? 'kit' : 'patch', what = f.drum ? 'KIT' : 'SOUND';
  const items = /** @type {{ name: string, cat?: string }[]} */ (A.presetPicker({ for: kind, t: f.t }).items), up = (/** @type {any} */ x) => String(x || '').toUpperCase();
  let q = ws.join(' ').trim(), page = 1; const pm = /\s*\/(\d+)$/.exec(q); if (pm) { page = +pm[1]; q = q.slice(0, pm.index).trim(); }
  if (/^use\b/i.test(q)) {
    const name = up(q.slice(3).trim()), it = items.find(i => up(i.name) === name); if (!it) return K.err(S88L10n.t('ui-console-teach-no-what-called-name-sound-lists-error', { what: String(what), name: String(name) }));
    if (!C.exec('preset.load', { for: kind, name: it.name, t: f.t })) return K.err(S88L10n.t('ui-console-teach-name-will-not-load-here-error', { name: String(it.name) }));
    K.out(f.tr.name + ' NOW PLAYS ' + up(it.name) + (it.cat ? ' (' + up(it.cat) + ')' : '') + ': HEAR ' + (audition(f.t) || 'IT') + '. ANOTHER NUMBER TRIES ANOTHER; undo STEPS BACK.'); return again();
  }
  const cats = [...new Set(items.map(i => up(i.cat)).filter(Boolean))], Q = up(q);
  if (!Q && cats.length > 1) { K.out(f.tr.name + (!f.drum && f.tr.patch && f.tr.patch.name ? ' PLAYS ' + up(f.tr.patch.name) : '') + '. ' + items.length + ' ' + what + 'S, BY KIND (sound PART OF A NAME FINDS ONE):'); return offerList(cats.map(c => /** @type {[string, string]} */ ([c, 'sound ' + c.toLowerCase()])), page, 'sound'); }
  const hits = !Q ? items : items.filter(i => up(i.cat) === Q).concat(items.filter(i => up(i.cat) !== Q && up(i.name).includes(Q))); // (a kind's, then the names it is part of)
  if (!hits.length) return K.err(S88L10n.t('ui-console-teach-no-what-like-q-sound-lists-error', { what: String(what), Q: String(Q) }));
  K.out((Q ? Q + ': ' : '') + hits.length + ' ' + what + (hits.length > 1 ? 'S' : '') + ' FOR ' + f.tr.name + (hits.length > perPage() + 1 ? ', PAGE ' + Math.min(page, Math.ceil(hits.length / perPage())) + ' OF ' + Math.ceil(hits.length / perPage()) : '') + '. A NUMBER PUTS ONE ON AND PLAYS IT:');
  offerList(hits.map(i => /** @type {[string, string]} */ ([up(i.name), 'sound use ' + i.name])), page, 'sound ' + q);
};
const OPN = ['A', 'B', 'C', 'D'];
// an operator's waves, each with the number op.value takes for it: an OSC's as its picker has them, another kind's by
// place. The one oscillator (docs/CUBE.md: a TABLE on a set the engine works out) has the waves its corners are
const CUBE_WAVES = [0, 1, 2, 3, 4, 5, 11, 12]; // (BASICS' four, then COMBINED's)
/** @param {any} op */
const onCube = op => op.type === 'TABLE' && !!M.GEN[op.table] && op.table !== 'NOISE';
/** @param {any} op @returns {{ n: string, v: number }[]} */
const wavesOf = op => {
  const vals = op.type === 'OSC' ? D.WAVE_VALS : onCube(op) && op.table !== 'PD' ? CUBE_WAVES : null;
  const names = /** @type {string[]} */ (op.type === 'OSC' ? D.WAVES : vals ? vals.map(v => M.WAVES[v]) : (M.WAVE_NAMES || {})[onCube(op) ? 'PD' : op.type] || []);
  return names.map((n, i) => ({ n: String(n || '').toUpperCase(), v: vals ? vals[i] : i })).filter(x => x.n);
};
/** the number of the wave it plays (on the cube, the corner it stands nearest) @param {any} op */
const waveOn = op => { if (!onCube(op)) return op.wave; const x = M.genFrame(op.table, op.pos); return op.table === 'PD' ? x : CUBE_WAVES[x + (op.table === 'COMBINED' ? 4 : 0)]; };
/** osc: what the operator in front is, and the kinds it could be; osc b: operator B; osc wave: its waves;
 * osc KIND, osc wave NAME: put on and heard */
K.WORDS.osc = (/** @type {string[]} */ ws) => {
  const f = front(); if (!f) return;
  let w = ws.map(x => x.toUpperCase()); let page = 1; if (/^\/\d+$/.test(w[w.length - 1] || '')) page = +/** @type {string} */ (w.pop()).slice(1);
  if (w[0] && OPN.includes(w[0])) { C.exec('op.select', { k: OPN.indexOf(w[0]) }); w = w.slice(1); }
  const k = Math.max(0, Math.min(3, U.op | 0)), patch = /** @type {any} */ (f.drum ? ((f.tr.kit || [])[U.pad | 0] || {}).patch || (f.tr.kit || [])[U.pad | 0] : f.tr.patch), op = patch && patch.ops ? patch.ops[k] : null;
  if (!op) return K.err(S88L10n.t('ui-console-teach-no-operator-here-error'));
  const whose = f.tr.name + (f.drum ? ' PAD ' + ((U.pad | 0) + 1) : '') + ', OPERATOR ' + OPN[k];
  // an operator's waves: an OSC's as its picker has them (the number each is in the song), another kind's by place
  const waves = wavesOf(op), waveNow = (waves.find(x => x.v === waveOn(op)) || { n: '' }).n;
  const put = (/** @type {string} */ label, /** @type {() => any} */ run, /** @type {string} */ now) => { const h0 = Doc.history.length; Doc.seal(); if (run() === false) return K.err(S88L10n.t('ui-console-teach-it-will-not-go-on-here-error')); Doc.seal(); Doc.collapse(h0, label.slice(0, 32));
    K.out(whose + ' IS NOW ' + now + ': HEAR ' + (audition(f.t) || 'IT') + '. ANOTHER NUMBER TRIES ANOTHER; undo STEPS BACK.'); again(); };
  if (w[0] === 'WAVE') {
    if (!waves.length) return K.err(S88L10n.t('ui-console-teach-type-has-no-waves-to-choose-error', { type: String(op.type) }));
    const want = w.slice(1).join(' ');
    if (want) { const x = waves.find(y => y.n === want) || waves.find(y => y.n.replace(/[^A-Z0-9]/g, '') === want.replace(/[^A-Z0-9]/g, '')); if (!x) return K.err(S88L10n.t('ui-console-teach-no-wave-called-want-osc-wave-error', { want: String(want) }));
      return put(S88L10n.t('ui-console-teach-wave-n-label', { n: String(x.n) }), () => C.exec('op.value', { k, key: 'wave', value: x.v }), op.type + ', ' + x.n); }
    K.out(whose + ': ' + op.type + (waveNow ? ', ' + waveNow : '') + '. ITS ' + waves.length + ' WAVES. A NUMBER PUTS ONE ON AND PLAYS IT:');
    return offerList(waves.map(x => /** @type {[string, string]} */ ([x.n, 'osc wave ' + x.n.toLowerCase()])), page, 'osc wave');
  }
  if (w[0]) { const type = w.join(' '); if (!D.OPTYPES.includes(type)) return K.err(S88L10n.t('ui-console-teach-no-kind-of-operator-called-type-error', { type: String(type) }));
    return put(S88L10n.t('ui-console-teach-operator-k-type-label', { k: String(OPN[k]), type: String(type) }), () => C.exec('op.kind', { k, type }), type + ' (' + String(D.OPTYPE_TIP[type] || '').toUpperCase() + ')'); }
  K.out(whose + ': ' + op.type + (waveNow ? ', ' + waveNow : '') + ' (' + String(D.OPTYPE_TIP[op.type] || '').toUpperCase() + '). IT COULD BE (osc wave: ITS WAVES; osc b: OPERATOR B):');
  offerList(D.OPTYPES.map((/** @type {string} */ ty) => /** @type {[string, string]} */ ([ty, 'osc ' + ty.toLowerCase()])), page, 'osc');
};
// ============================================================ the machine's own scripts: open
// `open`: the kinds (songs, studies, racks ...) as links; `open songs`: that kind's scripts; `open NAME` (songs/fugue,
// tape-study, house): into SCRIPT (spl.open), its opening lines said, and the way on: RUN (one undo step), SHOW (every
// line into the log), the list again. `open run`, `open show`: the script open, run or read out.
const isLow = (/** @type {string} */ x) => x.toLowerCase();
K.WORDS.open = async (/** @type {string[]} */ ws) => {
  const S = A.SPL_SHIPPED; let q = ws.join(' ').trim().toLowerCase(), page = 1; const pm = /\s*\/(\d+)$/.exec(q); if (pm) { page = +pm[1]; q = q.slice(0, pm.index).trim(); }
  if (q==='studies') q='studios';
  const kindOf = (/** @type {string} */ w) => S.find(k => k.kind === w || isLow(k.name) === w);
  if (!q) {
    K.out('Open a starting point or browse a folder. Opening a script leaves your music alone.');
    return offerList([['START HERE', 'open picks'], ...S.map(k => /** @type {[string, string]} */ ([k.name, 'open ' + isLow(k.name)])), ['GENRES', 'open genres']], page, 'open');
  }
  if (q === 'picks') {
    K.out('Choose a script to read. Type open run when you want to try it.');
    return offerList(A.splPicks.map(p => [p.title, 'open ' + p.path]), page, 'open picks');
  }
  if (q === 'genres') { const ix = await window.S88L.fetchText('spl/genres/index.json'); let gs = /** @type {string[]} */ ([]); try { gs = JSON.parse(String(ix)).genres || []; } catch (e) { gs = []; }
    if (!gs.length) return K.err(S88L10n.t('ui-console-teach-no-genres-here-error')); K.out(gs.length + ' GENRES, A SCRIPT EACH (open house OPENS ONE):');
    return offerList(gs.map(g => /** @type {[string, string]} */ ([g.toUpperCase().replace(/-/g, ' '), 'open genres/' + g])), page, 'open genres'); }
  const k = kindOf(q); if (k) { K.out(k.name + ': ' + k.about.toUpperCase() + '. A NUMBER OPENS ONE:'); return offerList(k.files.map(f => /** @type {[string, string]} */ ([f.toUpperCase().replace(/-/g, ' '), 'open ' + (k.kind ? k.kind + '/' : 'libraries/') + f])), page, 'open ' + isLow(k.name)); }
  if (q === 'chip') {
    if (!/^\s*effect\s+/m.test(U.spl.src)) return K.err(S88L10n.t('ui-console-teach-open-an-spl-effect-first-try-error'));
    try {
      const { prog, knobs, states } = window.S88Effect.from(U.spl.src);
      const result = window.S88Micro.verify(prog);
      if (!result.ok) return K.err(result.error);
      K.out(prog.name + ' on DSP-88 · ' + result.cost + ' cycles · ' + prog.code.length + ' instructions');
      if (knobs.length) K.out('Controls   ' + knobs.join('   '));
      if (states.length) K.out('Memory   ' + states.map(s => s[0]).join('   '));
      if (prog.lines.length) K.out('Delay memory   ' + prog.lines.join(' s, ') + ' s');
      const counts = new Map();
      for (const [op] of prog.code) counts.set(op, (counts.get(op) || 0) + 1);
      K.out('Instructions   ' + Array.from(counts, ([op, n]) => op + ' x' + n).join('   '));
      return links([['SOURCE', 'open show'], ['BUILD', 'open run']]);
    } catch (e) { return K.err(e instanceof Error ? e.message : String(e)); }
  }
  if (q === 'show') { if (!U.spl.src.trim()) return K.err(S88L10n.t('ui-console-teach-nothing-open-open-lists-the-scripts-error')); U.spl.src.replace(/\n$/, '').split('\n').forEach((l, i) => K.out(String(i + 1).padStart(3, ' ') + ' ' + l)); return; }
  if (q === 'run') { if (!U.spl.src.trim()) return K.err(S88L10n.t('ui-console-teach-nothing-open-open-lists-the-scripts-error'));
    const r = await A.splRun(U.spl.src); r.out.forEach((/** @type {string} */ x) => K.out(x)); if (!r.ok) return K.err(S88L10n.t('ui-console-teach-line-line-error-error', { line: String(r.line), error: String(r.error) }));
    if (A.scriptPanel()) {
      if (!C.get('go.design')) return K.out('Panel ready in Notes.');
      C.exec('go.design', {}); if (U.console.open) C.exec('console.open', {}); return;
    }
    K.out('RAN ' + (U.spl.name || 'THE SCRIPT').toUpperCase() + ': ' + r.cmds + ' COMMANDS, ONE UNDO STEP'); return links([['PLAY', 'play'], ['UNDO', 'undo'], ['SHOW', 'open show']]); }
  const o = await A.splOpen(q); if (!o.ok) return K.err(S88L10n.t('ui-console-teach-no-script-called-value-open-lists-error', { value: String(q.toUpperCase()) }));
  const lines = o.src.split('\n'), head = lines.filter((l, i) => i < 12).filter(l => /^#/.test(l)).slice(0, 4).map(l => l.replace(/^#\s?/, ''));
  K.out(o.path + ' · ' + lines.length + ' lines in Design');
  K.out(A.splOpenHint(o.path, o.src));
  const pick = A.splPicks.find(p => p.path === o.path);
  const info = A.splMetadata[o.path];
  if (info?.author) K.out((info.title || o.path) + ' by ' + info.author);
  if (pick) K.out(pick.cue);
  else if (info?.about) K.out(info.about);
  else head.filter(line => !line.startsWith('@')).forEach(l => K.out(l));
  const kd = o.path.includes('/') ? o.path.split('/')[0] : '', back = kd === 'genres' ? 'open genres' : 'open ' + isLow((S.find(x => x.kind === kd) || { name: 'libraries' }).name);
  /** @type {[string, string][]} */
  const choices = [['RUN', 'open run'], ['SHOW', 'open show'], ['THE LIST', back]];
  if (kd === 'lessons') choices.push(['SAVE & START', 'lesson ' + o.path.split('/')[1] + ' save']);
  if (kd === 'effects') choices.push(['CHIP', 'open chip']);
  links(choices);
};
// ---- Tab, after these words: what each could take next (nothing run, nothing chosen: a list to complete from)
const lc = (/** @type {any} */ x) => String(x || '').toLowerCase();
K.COMPLETE.lesson = w => w.length ? [] : LESSONS.concat(['focus','details','stop', 'return', 'restore', 'source', 'context', 'prompt', 'chip', 'resume', 'save'], WAYS.map(x => x[1].split(' ')[1]));
K.COMPLETE.open = w => { const S = A.SPL_SHIPPED; if (w.length) return [];
  return ['run', 'show', 'chip', 'genres', 'picks'].concat(A.macroNames().map(name=>'macros/'+name), S.map(k => isLow(k.name)), S.flatMap(k => k.files.map(f => (k.kind ? k.kind + '/' : '') + f)), S.flatMap(k => k.files)); };
K.COMPLETE.sound = w => {
  const tr = M.song.tracks[K.trackHere()]; if (!tr || tr.mode === 4) return [];
  let items = /** @type {{ name: string, cat?: string }[]} */ ([]); try { items = A.presetPicker({ for: tr.mode === 3 ? 'kit' : 'patch', t: K.trackHere() }).items; } catch (e) { items = []; }
  if (w[0] === 'use') { const typed = w.slice(1).join(' '), pre = typed ? typed + ' ' : ''; // (a name of words: what follows those typed)
    return items.map(i => lc(i.name)).filter(x => x.startsWith(pre)).map(x => x.slice(pre.length)); }
  return w.length ? [] : ['use'].concat([...new Set(items.map(i => lc(i.cat)).filter(Boolean))]);
};
K.COMPLETE.osc = w => {
  const ws = w.filter(x => !OPN.includes(x.toUpperCase())); if (ws.length > 1 || (ws.length === 1 && ws[0] !== 'wave')) return [];
  if (ws[0] === 'wave') {
    const tr = M.song.tracks[K.trackHere()]; if (!tr) return [];
    const k = w.length && OPN.includes(w[0].toUpperCase()) ? OPN.indexOf(w[0].toUpperCase()) : Math.max(0, Math.min(3, U.op | 0));
    const patch = /** @type {any} */ (tr.mode === 3 ? ((tr.kit || [])[U.pad | 0] || {}).patch || (tr.kit || [])[U.pad | 0] : tr.patch), op = patch && patch.ops ? patch.ops[k] : null;
    if (!op) return [];
    return wavesOf(op).map(x => lc(x.n));
  }
  return D.OPTYPES.map(lc).concat(w.length ? [] : OPN.map(lc), 'wave');
};
A.lesson = () => L ? { name: L.name, chip: studyChip()?.program.name, title: L.title, at: L.at, steps: L.steps.length, step: L.at >= 0 ? L.steps[L.at].title : '', hasContext: !!L.context.length, inContext: L.contextAt === U.console.n,
  words: L.contextAt === U.console.n ? L.context : L.at >= 0 && L.promptAt === U.console.n ? L.steps[L.at].words : undefined } : null;
})();
