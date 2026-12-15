// STELLATE 88: COURSES on the screen (docs/STELLATE88.md 54.1; the runner is os/app/course.js). The phase's CARD,
// drawn over whatever page is up, on both screens: open, a card in the middle over the page dimmed (its one idea, the
// example's HEAR and SHOW, the task with WRITE, HEAR MINE and CHECK, what the check found, and BACK, SKIP, NEXT, STOP);
// with NEW CANTUS where the task offers more than one, TRY THE MEND once a check has found one, RESUME AT where the
// learner left off when a course is opened again; tucked, a strip at the foot of the page while the learner writes,
// with CHECK and CARD, and the check's count. A click off the open card tucks it. And on NOTES, over the roll (HI-RES's and LO-RES's call V.rollOverlay): the other
// voice in its own colour, outlined, the interval each place makes figured over the line's note (white an imperfect
// consonance, amber a perfect one, red a dissonance), and the check's marks, numbered as the card numbers them.
(function () {
'use strict';
const G = window.S88G, K = window.S88K, V = window.S88V, A = window.S88App, C = window.S88C, U = window.S88State.U;
const KIND = /** @type {Record<string, string>} */ ({ imperfect: 'white', perfect: 'amber', dissonant: 'rec' });

/** the card: open over the page, or tucked into a strip at its foot */
const awaitingLine = () => U.course.marks.length === 1 && U.course.marks[0].rule === 'empty' && U.course.marks[0].voice === 'cp';
const resultInk = () => U.course.ok ? 'plusDk' : awaitingLine() ? 'ink' : 'recDk';
// Keep the reason, location and optional repair together even on a small card.
const feedback = () => U.course.mark < 0 ? U.course.lines : [U.course.lines[U.course.mark+1]];
/** @param {number} x @param {number} y @param {number} w @param {number} h */
function markRow(x,y,w,h) {
  const k = U.course.mark, count = U.course.marks.length, side = 38;
  const pad = count > 1 ? side+3 : 0;
  if (count > 1) {
    K.button('course.prevMark',x,y,side,h,{cmd:'course.mark',args:{number:k || count},icon:'left',label:'',tip:'Previous mark'});
    K.button('course.nextMark',x+w-side,y,side,h,{cmd:'course.mark',args:{number:(k+1)%count+1},icon:'right',label:'',tip:'Next mark'});
  }
  K.button('course.find',x+pad,y,w-2*pad,h,{cmd:'course.find',icon:'pPattern',label:'FIND MARK '+(k+1)+' OF '+count,font:G.mode === 'lores' ? 'small' : 'ui',primary:true});
}
V.courseCard = () => {
  const c = A.course(); if (!c) return;
  const lo = G.mode === 'lores', f = lo ? 'small' : 'ui', lh = lo ? 10 : 15, bh = lo ? 22 : K.ROW, gap = lo ? 2 : 6;
  K.overlayBegin(1);
  try {
    if (!U.course.open) {
      if (guidedRoll(c,lo)) return;
      return tucked(c, lo, f, bh);
    }
    if (c.map) return exerciseMap(c,lo);
    if (lo) return loCard(c);
    const top = V.consoleTop ? Math.min(G.H, V.consoleTop()) : G.H; // (the console open under it: its log not dimmed, still typed to)
    G.dither(0, 0, G.W, top, 'black', null);
    K.region(0, 0, G.W, top, { id: 'course.bg', cmd: 'course.card', tip: 'Tuck the card away: it waits in a strip at the foot while you work', click: () => C.exec('course.card', { open: false }) });
    const w = Math.min(lo ? G.W - 8 : 560, G.W - 8), iw = w - 12 - (lo ? 0 : 8), x = Math.round((G.W - w) / 2);
    const wrap = (/** @type {string} */ s) => G.wrap(s, iw, f);
    const card = c.card.flatMap(wrap), task = c.task ? wrap(c.task) : [], res = feedback().flatMap(wrap);
    const maxRes = lo ? 4 : 8, shownRes = res.length > maxRes ? res.slice(0, maxRes - 1).concat(['AND ' + (res.length - maxRes + 1) + ' MORE LINES: THE MARKS ARE ON THE NOTES']) : res;
    const exH = c.example ? bh + gap : 0, taskH = c.task ? lh + task.length * lh + gap + bh + gap : 0, resH = shownRes.length ? shownRes.length * lh + gap : 0;
    const mendH = c.mend || c.restore || U.course.mark >= 0 ? bh + gap : 0, backH = c.resume >= 0 ? bh + gap : 0;
    const h = (lo ? 22 : 30) + lh + gap + backH + card.length * lh + gap + exH + taskH + resH + mendH + bh + (lo ? 8 : 14);
    const y = Math.max(lo ? 2 : 40, Math.min(Math.round((G.H - h) / 2) - (lo ? 0 : 30), top - h - 4));
    const r = K.panel(x, y, w, h, c.title + '   ' + (c.at + 1) + ' OF ' + c.phases, { col: 'select', icon: lo ? undefined : 'mCOURSE' });
    const ix = r.x + (lo ? 0 : 4); let cy = r.y + (lo ? 0 : 2);
    const mapped=c.name==='counterpoint';
    if (mapped) K.button('course.map',ix+iw-80,cy-2,80,19,{cmd:'course.map',label:'MAP',icon:'studyMap',font:f});
    K.label('course.ph', ix, cy + lh / 2, mapped?iw-84:iw, c.phase + (c.done ? '   (' + c.done.toUpperCase() + ')' : ''), 'ink', lo ? 'small' : 'head'); cy += lh + gap;
    if (c.resume >= 0) { // (opened again: where it was left, a press away)
      K.button('course.resume', ix, cy, 150, bh, { cmd: 'course.resume', args: { name: c.name }, label: 'RESUME AT ' + (c.resume + 1), icon: C.iconOf('course.resume', { name: c.name }), primary: true, font: f });
      K.label('course.resl', ix + 158, cy + bh / 2, iw - 158, 'LAST TIME YOU GOT TO PHASE ' + (c.resume + 1) + ' OF ' + c.phases, 'g5', f); cy += bh + gap; }
    card.forEach((l, i) => K.label('course.c' + i, ix, cy + lh / 2 + i * lh, iw, l, 'ink', f)); cy += card.length * lh + gap;
    const row = (/** @type {[string, Record<string, any>, string, boolean?][]} */ bs, /** @type {number} */ by, /** @type {number} */ bw) => { let bx = ix;
      for (const [cmd, args, id, primary] of bs) { K.button(id, bx, by, bw, bh, { cmd, args, label: id === 'course.next' && c.at >= c.phases - 1 ? 'FINISH' : C.labelOf(cmd, args), icon: lo ? null : C.iconOf(cmd, args), primary: !!primary, font: f }); bx += bw + gap; } };
    const bw = lo ? Math.floor((iw - 4 * gap) / 5) : 104;
    if (c.example) { row([['course.hear', { which: 'example' }, 'course.hearEx'], ['course.show', { which: 'example' }, 'course.showEx']], cy, bw);
      if (!lo) K.label('course.exl', ix + 2 * (bw + gap) + 4, cy + bh / 2, iw - 2 * (bw + gap) - 4, 'THE EXAMPLE: HEAR IT, SEE IT ON NOTES', 'g5', f); cy += bh + gap; }
    if (c.task) {
      K.label('course.yt', ix, cy + lh / 2, iw, 'YOUR TURN', 'select', f); cy += lh;
      task.forEach((l, i) => K.label('course.t' + i, ix, cy + lh / 2 + i * lh, iw, l, 'ink', f)); cy += task.length * lh + gap;
      row([['course.show', { which: 'task' }, 'course.write', true], ['course.hear', { which: 'task' }, 'course.hearMine'], ['course.check', {}, 'course.check']], cy, bw);
      if (c.cantusOf > 1) { const nx = ix + 3 * (bw + gap); K.button('course.cantus', nx, cy, 124, bh, { cmd: 'course.cantus', args: {}, label: C.labelOf('course.cantus', {}), icon: C.iconOf('course.cantus', {}), font: f });
        K.label('course.cantusN', nx + 130, cy + bh / 2, ix + iw - nx - 130, (c.cantus + 1) + ' OF ' + c.cantusOf, 'g5', f); }
      cy += bh + gap;
    }
    shownRes.forEach((l, i) => K.label('course.r' + i, ix, cy + lh / 2 + i * lh, iw, l, resultInk(), f)); cy += resH;
    if (U.course.mark >= 0) {
      markRow(ix,cy,iw-156,bh);
      if (c.mend) K.button('course.mend',ix+iw-150,cy,150,bh,{cmd:'course.mend',args:{},icon:'pencil',label:'MOVE NOTE',font:f});
    } else if (c.restore) {
      K.button('course.restore', ix, cy, 150, bh, { cmd: 'course.restore', args: {}, label: 'RESTORE CELLO', icon: 'undo', primary: true, font: f });
      K.label('course.restoreTip', ix + 158, cy + bh / 2, iw - 158, 'KEEP YOUR OBOE LINE', 'g5', f);
    } else if (c.mend) { K.button('course.mend', ix, cy, 150, bh, { cmd: 'course.mend', args: {}, label: C.labelOf('course.mend', {}), icon: C.iconOf('course.mend', {}), primary: true, font: f });
      K.label('course.mendl', ix + 158, cy + bh / 2, iw - 158, 'ONE NOTE MOVED; UNDO TAKES IT BACK', 'g5', f); cy += bh + gap; }
    // One way forward. Skip becomes Next when the exercise passes.
    const fy = r.y + r.h - bh, fw = lo ? Math.floor((iw - 4 * gap) / 5) : 84;
    const foot = /** @type {[string, Record<string, any>, string, boolean?][]} */ ([['course.back', {}, 'course.back'], ['course.stop', {}, 'course.stop'], ['course.card', { open: false }, 'course.tuck'], c.next ? ['course.next', {}, 'course.next', true] : ['course.skip', {}, 'course.skip']]);
    if (lo) row(foot, fy, fw);
    else { row(foot.slice(0, 2), fy, fw); let bx = ix + iw - 2 * fw - gap; for (const [cmd, args, id, primary] of foot.slice(2)) { K.button(id, bx, fy, fw, bh, { cmd, args, label: id === 'course.next' && c.at >= c.phases - 1 ? 'FINISH' : C.labelOf(cmd, args), icon: C.iconOf(cmd, args), primary: !!primary, font: f }); bx += fw + gap; } }
  } finally { K.overlayBegin(0); }
};
/** @param {NonNullable<ReturnType<typeof A.course>>} c @param {boolean} lo */
function exerciseMap(c,lo) {
  const rows=A.courseMap(), LO=/** @type {S88LoRes} */ (V.lo);
  const width=lo?LO.W:G.W, height=lo?LO.H:Math.min(G.H,V.consoleTop?.() ?? G.H);
  const w=lo?width-6:Math.min(560,width-12), step=lo?33:34;
  const h=lo?height-6:Math.min(height-10,rows.length*step+84);
  const x=Math.floor((width-w)/2), y=Math.floor((height-h)/2);
  const all=rows.flatMap(row=>row.passed), count=all.filter(Boolean).length;
  G.dither(0,0,width,height,'black',null);
  K.region(0,0,width,height,{id:'course.map.bg',cmd:'course.map',tip:'Return to the current card',click:()=>C.exec('course.map',{})});
  const r=K.panel(x,y,w,h,'COUNTERPOINT   '+count+' / '+all.length+' PASSED',{col:'select',icon:lo?undefined:'studyMap'});
  const pad=lo?1:6, left=r.x+pad, inner=r.w-2*pad, top=r.y+(lo?29:36);
  const drawButton=lo?LO.btn:K.button;
  drawButton('course.map.close',left+inner-(lo?30:90),r.y+1,lo?30:90,lo?26:24,
    {cmd:'course.map',label:lo?'':'CARD',icon:'windowClose',tip:'Return to the current exercise'});
  K.label('course.map.hint',left,r.y+(lo?14:13),inner-(lo?34:96),lo?'Choose a phase and cantus':'Choose a cantus. Ticks show completed exercises.','ink',lo?'small':'ui');
  const box={x:left,y:top,w:inner,h:r.y+r.h-top-1};
  const draw=(/** @type {number} */ y0,/** @type {number} */ iw)=>{
    const gap=lo?2:4, bw=lo?32:55, columns=Math.max(...rows.map(row=>row.passed.length)), labels=iw-columns*(bw+gap);
    rows.forEach((row,i)=>{
      const by=y0+i*step;
      if (by+step<=top || by>=top+box.h) return;
      const active=c.at===i;
      G.fill(left,by,iw,step-1,active?'select':i%2?'g11':'face');
      const text=active?'white':'ink', code='course.map.'+i;
      K.elide(code+'.name',left+4,by+(lo?8:9),labels-6,(i+1)+'  '+row.title,text,lo?'small':'head');
      K.elide(code+'.focus',left+4,by+(lo?21:23),labels-6,row.focus,active?'white':'g3',lo?'small':'ui');
      row.passed.forEach((passed,k)=>{
        const args={phase:i+1,cantus:k+1}, here=active && c.cantus===k;
        drawButton(code+'.'+k,left+labels+k*(bw+gap),by+2,bw,step-5,{
          cmd:'course.visit',args,label:String(k+1),font:lo?'small':'ui',icon:passed?'check':null,
          on:here,col:here?'select':undefined,tip:C.tipOf('course.visit',args)+(passed?' Passed.':'')});
      });
    });
  };
  if (lo) {
    box.h=Math.min(box.h,4*step);
    U.lo.scr['course.map.rows'] ||= {y:Math.max(0,c.at-1)*step,v:0,t:0};
    LO.scroller('course.map.rows',box,rows.length*step,draw,{snap:step,tip:'Scroll through the nine phases'});
  }
  else draw(box.y,box.w);
}
// Each Check and each new task supplies fresh lines. Keep the reader's
// place while scrolling, then show the new feedback or heading immediately.
/** @type {string[] | null} */ let lastLines = null;
/** the card on LO-RES: the whole screen, its words in a scroller (a finger drags them), and two rows of buttons at the
 * foot, a finger wide: the example's and the task's, then the way on @param {any} c */
function loCard(c) {
  const LO = /** @type {S88LoRes} */ (V.lo), W = LO.W, H = LO.H, gap = 2, bh = 26, lh = 11;
  G.dither(0, 0, W, H, 'black', null);
  K.region(0, 0, W, H, { id: 'course.bg', cmd: 'course.card', tip: 'Tuck the card away: it waits in a strip at the foot while you work', click: () => C.exec('course.card', { open: false }) });
  const r = K.panel(3, 3, W - 6, H - 6, c.title + ' ' + (c.at + 1) + ' OF ' + c.phases, { col: 'select' });
  const ix = r.x, iw = r.w, acts = /** @type {[string, Record<string, any>, string, string, boolean?][]} */ ([]);
  if (c.example) acts.push(['course.hear', { which: 'example' }, 'course.hearEx', 'HEAR'], ['course.show', { which: 'example' }, 'course.showEx', 'SHOW']);
  if (c.task) acts.push(['course.show', { which: 'task' }, 'course.write', 'WRITE', true], ['course.hear', { which: 'task' }, 'course.hearMine', 'MINE']);
  if (c.check) acts.push(['course.check', {}, 'course.check', 'CHECK']);
  const foot = /** @type {[string, Record<string, any>, string, string, boolean?][]} */ ([['course.back', {}, 'course.back', 'BACK'], ['course.stop', {}, 'course.stop', 'STOP'], ['course.card', { open: false }, 'course.tuck', 'TUCK'], c.next ? ['course.next', {}, 'course.next', c.at >= c.phases - 1 ? 'DONE' : 'NEXT', true] : ['course.skip', {}, 'course.skip', 'SKIP']]); // (FINISH: too wide for a fifth of a phone)
  const row = (/** @type {[string, Record<string, any>, string, string, boolean?][]} */ bs, /** @type {number} */ by) => { const bw = Math.floor((iw - (bs.length - 1) * gap) / bs.length); let bx = ix;
    for (const [cmd, args, id, label, primary] of bs) { LO.btn(id, bx, by, bw, bh, { cmd, args, label, primary: !!primary }); bx += bw + gap; } };
  const more = /** @type {[string, Record<string, any>, string, string, boolean?][]} */ ([]);
  if (c.name==='counterpoint') more.push(['course.map', {}, 'course.map', 'MAP']);
  // Up to four actions share the phone row. Keep the cantus number visible.
  const compact = Number(c.name==='counterpoint') + Number(c.resume >= 0) + Number(c.cantusOf > 1) + Number(c.restore || c.mend) >= 3;
  if (c.resume >= 0) more.push(['course.resume', { name: c.name }, 'course.resume', compact ? 'RESUME' : 'RESUME AT ' + (c.resume + 1), true]);
  if (c.cantusOf > 1) more.push(['course.cantus', {}, 'course.cantus', (compact ? 'NEW ' : 'NEW CANTUS ') + (c.cantus + 1) + '/' + c.cantusOf]);
  if (c.restore) more.push(['course.restore', {}, 'course.restore', 'RESTORE', true]);
  else if (c.mend) more.push(['course.mend', {}, 'course.mend', compact ? 'MOVE' : 'MOVE NOTE', true]);
  const fy = r.y + r.h - bh, ay = acts.length ? fy - bh - gap : fy, my = more.length ? ay - bh - gap : ay;
  row(foot, fy); if (acts.length) row(acts, ay); if (more.length) row(more, my);
  if (lastLines !== U.course.lines) {
    lastLines = U.course.lines;
    delete U.lo.scr['course.words'];
  }
  const reviewing = U.course.mark >= 0, ty = r.y + (reviewing ? bh + gap : 0);
  if (reviewing) markRow(ix,r.y,iw,bh);
  const th = my - gap - ty, tw = LO.innerW({ x: ix, y: ty, w: iw, h: th }, 1e9) - 4, wrap = (/** @type {string} */ s) => G.wrap(s, tw, 'small');
  const lines = /** @type {[string, string][]} */ (reviewing ? [] : [[c.phase, 'select'], ['', '']]);
  for (const s of feedback()) for (const l of wrap(s)) lines.push([l, resultInk()]);
  if (U.course.lines.length) lines.push(['', '']);
  for (const s of c.card) for (const l of wrap(s)) lines.push([l, 'ink']);
  if (c.task) { lines.push(['', ''], ['YOUR TURN', 'select']); for (const l of wrap(c.task)) lines.push([l, 'ink']); }
  const cH = lines.length * lh + 2, sr = { x: ix, y: ty, w: iw, h: th };
  G.clip(sr.x, sr.y, sr.w, sr.h);
  try { LO.scroller('course.words', sr, cH, (/** @type {number} */ y0) => { lines.forEach(([l, col], i) => { const ly = y0 + 1 + i * lh; if (l && ly + lh > sr.y && ly < sr.y + sr.h) G.text(ix + 2, ly + lh / 2, l, col, 'small'); }); }, { tip: 'Drag to read the rest of the card' }); }
  finally { G.unclip(); }
}
// The grid stays live. Dim the rest of the workstation and reserve the
// bottom edge for one instruction and the progress of the current line.
/** @param {NonNullable<ReturnType<typeof A.course>>} c @param {boolean} lo */
function guidedRoll(c,lo) {
  const score=A.courseScore();
  const drums=c.name==='drums', example=U.course.shown==='example';
  const [lower,upper]=c.voices.slice(example?2:0);
  if (!U.course.shown || U.page!=='notes' || (U.track!==upper && (U.track!==lower || drums)) || (lo && (U.lo.sheet || U.lo.tab!=='notes' || V.lo.viewOf('notes')!=='grid'))) return false;
  const grid=K.hits.find(h=>h.id===(drums?lo?'lo.n.st0':'dg.grid':lo?'lo.n.grid':'roll.grid'));
  const staff=K.hits.find(h=>h.id==='course.score');
  const focus=grid || staff;
  if (!focus) return false;
  const w=G.W, y=G.H-(lo?drums?56:58:72), x=lo?0:Math.max(0,focus.x-(drums?100:39));
  const top=lo?29:focus.y, bottom=lo?y:Math.min(y,(staff || focus).y+(staff || focus).h+2);
  G.alpha(0.72);
  G.fill(0,0,w,top,'black'); G.fill(0,top,x,bottom-top,'black');
  G.fill(0,bottom,w,y-bottom,'black'); G.alpha(1);
  G.frame(x,top,w-x,bottom-top,'amber');
  G.fill(0,y,w,G.H-y,'g2');
  const live=A.courseGuide();
  const cue=A.courseCue();
  const total=cue>=0?c.cues.length:live?.total || c.phases, done=cue>=0?cue+1:live?.done ?? c.at;
  K.region(0,y,w,G.H-y,{id:'course.footer',cmd:'course.card',tip:'Open the lesson',click:()=>C.exec('course.card',{open:true})});
  const fg=live?.ok?'plus':live?.issue?'amber':'select';
  const barY=lo?y:y+6, barH=lo?6:11;
  G.fill(0,barY,w,barH,'g5');
  if (live?.complete) live.complete.forEach((ok,i)=>{
    if (ok) G.fill(Math.floor(i*w/total),barY,Math.ceil(w/total),barH,'plus');
  });
  else G.fill(0,barY,Math.floor(w*done/total),barH,fg);
  for (let i=1;i<total;i++) G.fill(Math.floor(i*w/total),barY,2,barH,'g2');
  const v=score?.interval, read=lo && U.course.staffTouch && score && score.at>=0;
  const step=U.course.target;
  const message=read ? 'STEP '+(score.at+1)+'   '+(score.keys.map(n=>window.S88.noteName(n)).join(' + ') || 'REST')
    : example ? (c.cues[cue] || c.card[0])
    : step && U.course.mark>=0 ? 'Step '+(step.at+1)+'. '+U.course.marks[U.course.mark].text
    : live?.text || c.task;
  const controls=/** @type {[string,string,string,CommandArgs][]} */ ([
    ['course.sCard','course.card','CARD',{open:true}],
    ['course.staff','course.staff',lo?U.course.staffTouch?'GRID':'STAFF':U.course.lanes?'STAFF':'LANES',{}],
    ['course.listen','course.hear','HEAR',{which:example?'example':'task'}],
    [example?'course.write':'course.showEx','course.show',example?'WRITE':'SHOW',{which:example?'task':'example'}],
    ['course.sCheck','course.check','CHECK',{}],
    c.next?['course.sNext','course.next',c.at+1===c.phases?'DONE':'NEXT',{}]:['course.sSkip','course.skip','SKIP',{}]
  ]);
  if (example) controls.splice(4,1);
  else if (!c.example) controls.splice(3,1);
  if (c.name==='harmony') controls[1]=['course.voice','track.select',U.track===upper?'LOWER':'UPPER',{t:U.track===upper?lower:upper}];
  else if (!score) controls.splice(1,1);
  const bw=lo?Math.floor(w/controls.length):70, left=w-controls.length*bw;
  const textW=(lo?w:left)-14, f=lo?'small':'ui', lines=G.wrap(message,textW,f);
  K.elide('course.guide',7,y+(lo?12:32),textW,lines[0] || '',live?.issue?'amber':'white',f);
  const second=read && v ? (v.held?'HELD ':'')+v.name.replace(/^(AN? |THE )/,'') : lines.slice(1).join(' ');
  if (second) K.elide('course.guide2',7,y+(lo?24:50),textW,second,'white',f);
  controls.forEach(([id,cmd,label,args],i)=>K.button(id,left+i*bw,y+(lo?drums?30:31:26),bw-2,lo?26:30,
    {cmd,args,label,icon:null,font:f,primary:cmd==='course.next' || id==='course.write'}));
  return true;
}

/** the strip: where the course is, what the last check found, CHECK (or HEAR) and CARD @param {any} c @param {boolean} lo @param {string} f @param {number} bh */
function tucked(c, lo, f, bh) {
  if (U.room && U.room.id && (!lo && U.page === 'studios' || A.room()?.surface === 'counterpoint')) return; // (a studio's lesson says this: FUX checks as you write, os/hires/pages/v-studios.js)
  const PR = lo ? /** @type {any} */ (V.lo).R : V.pageRect ? V.pageRect() : { x: 0, y: 0, w: G.W, h: G.H };
  const h = lo ? 30 : 28, w = lo ? PR.w : Math.min(560, PR.w - 16), x = lo ? PR.x : PR.x + PR.w - w - 8, y = lo ? PR.y + PR.h - h : PR.y + PR.h - h - 6;
  G.fill(x + 2, y + 2, w, h, 'black'); G.fill(x, y, w, h, 'select'); G.frame(x - 1, y - 1, w + 2, h + 2, 'ink');
  const sb = lo ? 26 : bh - 4, by = y + (h - sb) / 2, cw = lo ? 52 : 84, gap = 3;
  const bs = /** @type {[string, Record<string, any>, string][]} */ (c.check ? [['course.check', {}, 'course.sCheck'], ['course.card', { open: true }, 'course.sCard']] : [['course.next', {}, 'course.sNext'], ['course.card', { open: true }, 'course.sCard']]);
  const score = (!lo || (U.lo.tab==='notes' && !U.lo.sheet && V.lo.viewOf('notes')==='grid')) && A.courseScore();
  const reading = lo && U.course.staffTouch && score;
  if (score) bs.unshift(['course.staff',{},'course.staff']);
  let bx = x + w - bs.length * (cw + gap) - 2;
  const said = U.course.checked ? (U.course.ok ? 'IT HOLDS: NEXT GOES ON' : awaitingLine() ? U.course.lines[1] : U.course.marks.length + ' TO REVIEW') : c.task ? c.task : c.phase;
  let caption = c.title + ' ' + (c.at + 1) + '/' + c.phases + ': ' + said;
  if (lo && score && !U.course.checked) caption=(c.at+1)+'  '+c.phase;
  const mark=U.course.marks[U.course.mark], target=U.course.target;
  if (target && mark) caption='MARK '+(U.course.mark+1)+'  STEP '+(target.at+1)+'  '+mark.rule.toUpperCase();
  if (score && score.at>=0) {
    const pitches=score.keys.map(n=>window.S88.noteName(n)).join(' + ') || 'REST';
    caption='STEP '+(score.at+1)+'   '+pitches+(mark?.at===score.at?'   MARK '+(U.course.mark+1):'');
  }
  if (reading) {
    const pitches=reading.keys.map(n=>window.S88.noteName(n)).join(' + ') || 'REST';
    const v=reading.interval;
    const line=reading.at<0?'DRAG ON THE STAFF':'STEP '+(reading.at+1)+'  '+pitches;
    K.elide('course.sTxt',x+5,y+9,bx-x-8,line,'white',f);
    K.elide('course.interval',x+5,y+21,bx-x-8,v ? (v.held?'HELD ':'')+v.name.replace(/^(AN? |THE )/,'') : 'OBOE ABOVE CELLO','amber',f);
  } else K.elide('course.sTxt', x + 6, y + h / 2, bx - x - 10, caption, 'white', f);
  const toggle=lo ? reading?'GRID':'STAFF' : U.course.lanes?'STAFF':'LANES';
  for (const [cmd, args, id] of bs) { K.button(id, bx, by, cw, sb, { cmd, args, label: id === 'course.staff' ? toggle : id === 'course.sCard' ? 'CARD' : C.labelOf(cmd, args), icon: null, font: f, primary: id !== 'course.sCard' }); bx += cw + gap; }
}

// Counterpoint is four bars of 4/4. Divide a syncopation at the cello's
// half-bar pulse so the preparation, suspension and release can be read.
V.courseStaff = (score,x,y,w) => {
  const lo=G.mode==='lores', count=lo?16:64, height=lo?114:120;
  const startBar=lo?Math.max(0,Math.floor(score.at/16)):0, first=startBar*16;
  const left=x+86, sw=(w-100)/count, paper='well', ink='white';
  const X=(/** @type {number} */ s)=>Math.round(left+(s-first+.47)*sw);
  G.fill(x,y,w,height,paper);
  if (lo) {
    for (const d of [-1,1]) {
      const step=first+d*16;
      K.button('course.bar'+d,x+2,y+(d<0?2:height-28),42,26,{cmd:'course.read',args:{step},
        icon:d<0?'left':'right',label:'',tip:d<0?'Previous bar':'Next bar',disabled:step<0 || step>=64});
    }
    K.label('course.bar',x+6,y+55,40,'BAR '+(startBar+1),'white','small');
  }
  const cursor=score.at;
  if (cursor>=0) G.fill(X(cursor)-6,y+1,13,height-2,'select');
  for (let s=first;s<=first+count;s+=16) G.fill(X(s)-8,y+16,1,84,'g6');
  for (const upper of [true,false]) {
    const mid=y+(upper?29:83), notes=upper?score.cp:score.cf;
    const stroke=(/** @type {number[][]} */ pts)=>G.poly(pts.map(([a,b])=>[x+63+a,mid+b]),ink,1,false);
    G.text(x+7,lo?y+(upper?37:76):mid,upper?'OBOE':'CELLO','wellText','small');
    for (let j=-2;j<=2;j++) G.fill(x+48,mid+6*j,w-54,1,'g5');
    // G clef, curling around the second line from the bottom.
    stroke([[1,12],[-4,10],[-6,6],[-5,2],[0,0],[5,2],[7,6],[6,10],[2,14],[-4,14],[-9,10],[-9,5],[-6,-1],[4,-11],[5,-16],[3,-20],[0,-17],[-1,-11],[4,18],[2,22],[-3,22],[-5,19]]);
    G.disc(x+59,mid+19,2,ink);
    G.clip(left-9,mid-26,w-78,lo?55:59);
    const state=new Map();
    let until=0;
    /** @param {number} start @param {number} end @param {number} [pitch] */
    function write(start,end,pitch) {
      for (let s=start;s<end;) {
        const room=Math.min(end-s,8-s%8);
        const len=room>=8?8:room>=4?4:room>=2?2:1;
        if (s<first || s>=first+count) { s+=len; continue; }
        const a=X(s), b=X(s+len), active=s<=cursor && cursor<s+len, col=active?'amber':ink;
        if (s%16===0) state.clear();
        if (pitch==null) {
          if (len===8) G.fill(a-4,mid-3,9,3,col);
          else if (len===4) G.poly([[a-2,mid-8],[a+2,mid-3],[a-2,mid+1],[a+2,mid+5],[a-2,mid+4],[a,mid+8]],col,2,false);
          else {
            G.line(a+3,mid-4,a-1,mid+6,col);
            G.disc(a-1,mid-3,2,col); G.line(a-1,mid-2,a+3,mid-4,col);
            if (len===1) G.disc(a-3,mid+1,2,col);
          }
        } else {
          const pc=pitch%12, sharp=[1,3,6,8,10].includes(pc);
          const degree=window.S88Counterpoint.staffStep(pitch)-6;
          const ny=mid-degree*3, dir=degree>=0?1:-1;
          for (let j=6;j<=Math.min(12,Math.abs(degree));j+=2) G.fill(a-7,mid-dir*j*3,15,1,col);
          if (s===start && sharp!==(state.get(degree)??false)) {
            const l=a-12;
            G.fill(l,ny-5,1,sharp?11:9,col); G.fill(l+4,ny-(sharp?6:4),1,10,col);
            for (const d of [-2,2]) G.line(l-(sharp?1:0),ny+d+1,l+(sharp?5:4),ny+d-1,col);
          }
          if (s===start) state.set(degree,sharp);
          G.fill(a-4,ny-1,9,3,col); G.fill(a-3,ny-2,7,5,col);
          if (len===8) G.fill(a-2,ny-1,5,3,active?'select':paper);
          const stem=a-dir*4, tip=ny+dir*16;
          G.line(stem,ny,stem,tip,col);
          for (let i=len;i<4;i*=2) {
            const h=tip-(i===len?0:4*dir);
            G.poly([[stem,h],[stem+5,h-dir*5],[stem+5,h-dir*8]],col,2,false);
          }
          if (lo && s===first && start<s) {
            const h=ny-dir*4;
            G.poly([[left-8,h-dir*3],[a-6,h-dir*2],[a-2,h]],col,1,false);
          }
          if (s+len<end) {
            const h=ny-dir*4;
            G.poly([[a+2,h],[(2*a+b)/3,h-dir*4],[(a+2*b)/3,h-dir*4],[b-2,h]],col,1,false);
          }
        }
        s+=len;
      }
    }
    for (const n of notes.slice().sort((a,b)=>a.s-b.s)) {
      write(until,Math.min(n.s,64)); write(n.s,Math.min(64,n.s+n.l),n.n);
      until=Math.max(until,n.s+n.l);
    }
    write(until,64);
    G.unclip();
  }
  const read=(/** @type {number} */ px)=>C.exec('course.read',{step:first+Math.min(count-1,Math.max(0,Math.floor((px-left)/sw)))});
  K.region(left,y,w-86,height,{id:'course.score',cmd:'course.read',cursor:'finger',tip:lo?'Drag to read both voices. GRID returns to the note.':'Drag to follow both voices on the roll and keyboard',down:read,move:read});
  if (lo) return;
  const v=score.interval;
  const hint=v ? (v.held?'OBOE HELD   ':'')+v.name : 'DRAG TO READ BOTH PARTS';
  K.elide('course.interval',x+6,y+137,w-578,hint,'ink','ui');
};

/** the roll's overlay while a course shows its voices: the other voice, the intervals, the marks
 * @param {{ X: (s: number) => number, Y: (n: number) => number | null, rh: number, sw: number }} g */
V.rollOverlay = g => {
  const o = A.courseOverlay ? A.courseOverlay() : null; if (!o) return;
  const lo = G.mode === 'lores', col = G.TRACK[o.other % 8], f = 'small', th = lo ? 7 : 9;
  for (const x of o.notes) { const y = g.Y(x.n); if (y == null) continue; const nx = Math.round(g.X(x.s)) + 1, nw = Math.max(3, Math.round(x.l * g.sw) - 2);
    G.alpha(0.3); G.fill(nx, y + 1, nw, g.rh - 2, col); G.alpha(1); G.frame(nx, y + 1, nw, g.rh - 2, col); }
  // (a mark that names its note, n: that one, where two sound at once on a track)
  const tr = window.S88.song.tracks, at = (/** @type {number} */ t, /** @type {number} */ s, /** @type {number | undefined} */ n = undefined) => { const p = tr[t] && tr[t].patterns[tr[t].cur || 0];
    return p ? p.notes.filter(x => s >= x.s && s < x.s + x.l).sort((a, b) => (n != null ? (b.n === n ? 1 : 0) - (a.n === n ? 1 : 0) : 0) || b.s - a.s)[0] : null; };
  // Keep chord figures legible when a phone fits a whole exercise.
  // Zooming in reveals the labels that could not fit side by side.
  /** @type {Rect[]} */
  const labels=[];
  /** @param {number} x @param {number} y @param {number} w */
  function reserve(x,y,w) {
    if (!lo) return true;
    if (labels.some(r=>x<r.x+r.w && x+w>r.x && y<r.y+r.h && y+th+2>r.y)) return false;
    labels.push({x,y,w,h:th+2});
    return true;
  }
  // the figures: over the line's note where each sound begins
  for (const v of o.verts) { const x = at(o.cp, v.at); if (!x) continue; const y = g.Y(x.n); if (y == null) continue;
    const s = String(v.num), tw = G.tw(s, f) + 3, fx = Math.round(g.X(v.at)) + 1, fy = Math.round(y) - th;
    if (!reserve(fx,fy,tw)) continue;
    G.fill(fx, fy, tw, th, 'black'); G.text(fx + 2, fy + th / 2 + 1, s, KIND[v.kind] || 'white', f); }
  const cue=A.courseCue();
  const v=o.verts[cue], live=A.courseGuide();
  if (v && !U.course.open && !U.course.staffTouch) {
    const note=at(o.cp,v.at), y=note && g.Y(note.n);
    if (y!=null) {
      const x=Math.round(g.X(v.at)), width=G.tw(String(v.num),f)+5;
      G.frame(x,y-th-1,width,th+2,'amber');
      V.tutorialPointer(x+width+1,y-th,lo?1:3);
    }
  } else if (live && !live.ok && !U.course.target) {
    const voice=live.issue?.voice==='cf'?o.cf:o.cp;
    const note=at(voice,live.at) || (A.courseScore()?at(o.cf,live.at):null), y=note && g.Y(note.n);
    if (note && y!=null) {
      const x=Math.round(g.X(live.at)), width=Math.max(4,Math.round((note.s+note.l-live.at)*g.sw));
      G.frame(x,y-1,width,g.rh+2,live.issue?'rec':'amber');
      // A silent rehearsal of the gesture. Stop as soon as the learner starts.
      if (U.course.demoAt!=null && !K.drag && !U.course.open && !o.verts.length &&
          !live.issue && !live.at && A.course()?.name==='counterpoint' && A.course()?.at===0 && !at(o.cp,0)) {
        const elapsed=K.now()-U.course.demoAt, py=g.Y(note.n+4);
        if (py!=null && elapsed>=0 && elapsed<3600) {
          const length=lo?width:Math.max(2,Math.round(width*Math.min(1,Math.max(0,(elapsed-700)/1400))));
          if (elapsed>700) G.frame(x,py,length,g.rh,'white');
          V.tutorialPointer(x+(lo?2:length),py+Math.floor(g.rh/2),lo?1:3);
        }
      }
    }
  }
  // the marks: each note it is about framed, its number beside it
  const target = U.course.target;
  if (target) {
    const y = g.Y(target.pitch);
    if (y != null) {
      const x = Math.round(g.X(target.at));
      G.fill(x-1,y-th,2,g.rh+th*2,'amber');
    }
  }
  const badges=new Set();
  o.marks.forEach((m, i) => {
    if (U.course.shown === 'task' && U.course.mark >= 0 && i !== U.course.mark) return;
    for (const t of m.voice === 'cf' ? [o.cf] : m.voice === 'cp' ? [o.cp] : [o.cp, o.cf]) { const x = at(t, m.at, m.n); if (!x) continue; const y = g.Y(x.n); if (y == null) continue;
    const nx = Math.round(g.X(Math.max(x.s, m.at))), nw = Math.max(4, Math.round(Math.min(x.l, x.s + x.l - m.at) * g.sw));
    G.frame(nx - 1, y - 1, nw + 2, g.rh + 2, 'rec'); G.frame(nx, y, nw, g.rh, 'rec');
    if (t === o.cp || m.voice === 'cf') {
      const position=nx+','+y;
      if (badges.has(position)) continue;
      badges.add(position);
      const s = String(i + 1), tw = G.tw(s, f) + 4;
      if (!reserve(nx-1,Math.round(y)+g.rh+1,tw)) continue;
      G.fill(nx - 1, Math.round(y) + g.rh + 1, tw, th + 1, 'rec'); G.text(nx + 1, Math.round(y) + g.rh + 2 + th / 2, s, 'white', f); } } });
};
})();
