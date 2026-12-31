// Replay one walk with SEED=37 node tests/safe-walk.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { dice } from './room/machine.mjs';
const H=createRequire(import.meta.url)('./headless').boot();
await H.ready;
const {S88:M,S88App:A,S88C:C,S88Doc:D,S88Ops:O,S88Schema:S,
  S88Edits:E,S88Chalk:K,S88Notation:N,S88State:{U}}=window;
await A.chalk.ready();
await A.worldReady();
const exec=(id,a)=>C.exec(id,a);
const run=(id,a)=>assert.notEqual(exec(id,a),false,id);
const clone=O.clone, json=JSON.stringify;
const section=(s,k,t)=>s.tracks[t].patterns[E.sceneOf(s,k)?.pats[t]];
const div=tr=>M._internal.DIV_STEPS[tr.div??1];
const clean=({ink,...n})=>n;
const chosen=()=>json([N.getSelection(),U.roll.sel,U.roll.selKey,U.track,U.arrange.at,U.roll.editCell]);
const stroke=x=>K.stroke(0,[[x,6900,90],[x+2,6900,90]]);
const fixtures=[];
for (const [num,den] of [[3,4],[6,8],[4,4]]) {
  await C.exec('song.init',{},{confirmed:true});
  run('song.meter',{num,den});
  run('auto.add',{track:1,param:'level',lo:0,hi:100,
    points:[{bar:0,val:.2},{bar:2,val:.6},{bar:7,val:.8}]});
  run('sticky.put',{t:1,id:'pump',bar:1,beats:4,amount:80});
  const s=clone(M.song);
  s.tracks.length=4;
  s.tracks[2].playsInto=1;
  s.tracks[3].clock='FREE';
  s.tempo=[{bar:0,bpm:120,to:'HOLD'},{bar:2,bpm:98,to:'HOLD'}];
  s.play={amount:50,phrases:[0,20,48,72,144,144],tune:[[0,1]]};
  s.sections=[0,1,0].map(i=>({scene:'s'+i,bars:3,repeat:1}));
  s.scenes=[0,1,2].map(i=>({...s.scenes[0],id:'s'+i,pats:[i,i,i,i]}));
  for (const [t,tr] of s.tracks.entries()) {
    tr.patterns=[0,1,2].map(i=>{
      const len=t===3?32:48;
      const pat=E.newPattern('P'+i,len);
      const n=t?48+t*5+i:i;
      pat.notes=[M.note({s:0,n,l:1,v:95,o:-30}),
        M.note({s:3,n:n+1,l:.66,v:88,o:33,tup:[3,2],
          ...(t===1?{w:'sun',ph:'sun',rv:60,x:{b:[0,.2]}}:{})}),
        M.note({s:18,n:n+2,l:2,v:80})];
      if (t) pat.lanes=[{dst:'CUTOFF',on:1,play:'LOOP',
        vals:Array.from({length:len},(_,i)=>i+10)}];
      if (t===2) pat.lanes.push({dst:'PAN',steps:3,vals:[30,40,50],play:'LOOP',on:1});
      return pat;
    });
  }
  D.load(s);
  run('chalk.draw',{t:1,strokes:[stroke(7),stroke(25)]});
  const last=num===4?2:3;
  run('notation.repeat.set',{fromBar:0,toBar:last,times:2});
  run('notation.ending.set',{fromBar:last,toBar:last,passes:[1,2]});
  run('notation.jump.set',{kind:'segno',bar:0});
  assert.deepEqual(S.validate(M.song),[]);
  assert(M.song.score.repeats[0].endings.length);
  fixtures.push(M.song);
}

// Independent of the score reader. Expand pattern clocks, then compare
// the attacks and lane values of every unaffected written measure.
function bars(s,t,linear=false) {
  const tr=s.tracks[t], d=div(tr), len=s.meter.num*16/s.meter.den;
  let start=0;
  const grid=[];
  for (const [k,sec] of s.sections.entries()) {
    const pat=section(s,k,t), steps=sec.bars*(sec.repeat||1)*16/d;
    for (let j=0;j<steps;++j) {
      const x=(tr.clock==='FREE'?start+j:j)%pat?.len;
      const notes=pat?.notes.filter(n=>n.s===x).map(n=>json({...clean(n),s:0})).sort()||[];
      const vals=pat?.lanes?.map(l=>[l.dst,l.vals[(tr.clock==='FREE'?start+j:j)%l.vals.length]])
        .filter(([,v])=>v!==-1)||[];
      grid.push([notes,vals]);
    }
    start+=steps;
  }
  if (linear) return grid;
  const pm=N.timeline(s).expanded?.playMap??s.score?.playMap;
  const count=pm?.writtenBars??Math.ceil(start*d/len);
  return Array.from({length:count},(_,w)=>{
    const a=(pm?.barToPlayed[w]?.[0]??w)*len/d;
    // A partial final measure ends in silence, even if the next
    // splice has to allocate the remaining steps explicitly.
    return json(Array.from({length:len/d},(_,i)=>grid[a+i]||[[],[]]));
  });
}
function unique(s) {
  for (const tr of s.tracks) for (const p of tr.patterns) {
    const keys=p.notes.map(n=>[n.s,n.o||0,n.n,n.vc||1].join('/'));
    assert.equal(new Set(keys).size,keys.length,'doubled attack');
    const ids=p.chalk?.strokes.map(q=>q.id)||[];
    assert.equal(ids.length,new Set(ids).size);
    assert.deepEqual(new Set(ids),new Set(p.notes.map(n=>n.ink).filter(Boolean)));
  }
}
// Named boundary cases that a short random walk need not visit.
function boundaries() {
  H.reset();
  const s=clone(fixtures[2]), t=1;
  delete s.score;
  s.sections=[{scene:'s0',bars:2,repeat:2},{scene:'s1',bars:2,repeat:1}];
  D.load(s);
  // The 48-step pattern has not come round after two bars.
  // Both passes are written, then the next section starts at bar 4.
  assert.equal(N.writtenBarCount(M.song),6);
  assert.notDeepEqual(N.timeline(M.song).hits(t,0).map(h=>h.n.n),
    N.timeline(M.song).hits(t,2).map(h=>h.n.n));
  run('notation.note.put',{t,bar:4,notes:[60,64,67].map(n=>({n,s:6,l:1}))});
  assert(!section(M.song,0,t).notes.some(n=>n.s===6));
  assert.equal(U.roll.selKey,t+':'+E.sceneOf(M.song,1).pats[t]);
  const selection=chosen();
  D.refuseEdit=()=>true;
  try { assert.equal(exec('notation.note.edit',{dn:2}),false); }
  finally { delete D.refuseEdit; }
  assert.equal(chosen(),selection);
  run('notation.note.edit',{dn:2});
  assert.deepEqual(N.getSelection().notes.map(x=>x.n),[62,66,69]);
  D.undo(); assert.equal(chosen(),selection);
  D.redo();
  run('notation.bar.remove',{at:5});
  assert.equal(N.writtenBarCount(M.song),5);
  assert.equal(E.songBars(M.song),5);
  assert.deepEqual(N.timeline(M.song).hits(t,4).filter(h=>h.n.s===6)
    .map(h=>h.n.n),[62,66,69]);

  D.load(clone(fixtures[2]));
  const hit=N.timeline(M.song).hits(t,0).find(h=>h.n.ph);
  run('notation.note.edit',{t,p:hit.p,i:hit.i,bar:0,w:'sky'});
  for (const k of [0,1]) {
    const note=section(M.song,k,t).notes.find(n=>n.s===3);
    assert.equal(note.w,'sky');
    assert(!note.ph);
    assert.equal(note.o,33);
  }
  run('notation.select',{tracks:[1,2],fromBar:0,toBar:3});
  const before=chosen();
  run('notation.erase',{});
  for (const u of [1,2]) for (let w=0;w<=3;w++)
    assert.equal(N.timeline(M.song).hits(u,w).length,0);
  D.undo(); assert.equal(chosen(),before);
  const old=M.song;
  run('notation.bar.insert',{at:0});
  for (const q of old.tempo) assert(M.song.tempo.some(n=>
    n.bpm===q.bpm && (n.bar===q.bar+1 || q.bar===0 && n.bar===0)));
  for (const q of old.tracks[t].stickies) assert(M.song.tracks[t].stickies.some(n=>
    n.bar===q.bar+1 && n.id===q.id));
  for (const q of old.automation[0].points.filter(x=>!x.cut))
    assert(M.song.automation[0].points.some(n=>n.bar===q.bar+1 && n.val===q.val));
  assert(M.song.play.phrases.includes(16+old.play.phrases[2]));
  const pat=section(M.song,1,t);
  assert(pat.chalk.strokes.length);
  const p=E.sceneOf(M.song,1).pats[t];
  const index=pat.notes.findIndex(n=>n.ink);
  assert(D.dispatch([...E.removeNotes(M.song,t,p,[index]),...E.deletePattern(M.song,t,2)]));
  unique(M.song);
  assert.equal(section(M.song,1,t).chalk.strokes.length,pat.chalk.strokes.length-1);

  const free=clone(s);
  free.sections[0]={scene:'s0',bars:3,repeat:1};
  free.tracks[t].patterns[1]=E.newPattern('B',32);
  delete free.tracks[t].chalk;
  D.load(free);
  run('track.select',{t});
  run('chalk.draw',{t,strokes:[stroke(53),stroke(61)]});
  run('track.clock',{value:'FREE'});
  const track=()=>M.song.tracks[t];
  assert.deepEqual(track().chalk.strokes.map(q=>q.m[0]/32),[69,77]);
  run('song.scale',{value:M.SCALE_NAMES[1]});
  const slot=E.sceneOf(M.song,1).pats[t];
  assert(D.dispatch(E.removeNotes(M.song,t,slot,[1])));
  const kept=track().patterns[slot].notes[0];
  run('chalk.draw',{t,strokes:[stroke(57)]});
  assert.deepEqual(track().patterns[slot].notes[0],kept);
  assert.equal(track().patterns[slot].notes.length,2);
  unique(M.song);
  run('chalk.new',{kind:'voice'});
  const v=M.song.tracks.length-1;
  run('track.select',{t:v});
  run('chalk.draw',{t:v,strokes:[stroke(4)]});
  run('words.voices',{how:'THIRD'});
  const follower=M.song.tracks[v+1];
  assert.equal(follower.voiceOf,v);
  assert(!follower.chalk && follower.patterns.every(p=>!p.chalk));
  assert(follower.patterns.some(p=>p.notes.length));
  unique(M.song);
}
boundaries();
// The same scene plays again after the long section. A pen mark is
// local to one pass, a written attack belongs to every pass of its bar.
function sheet(length,repeat=1,division=1) {
  H.reset();
  const s=clone(fixtures[2]);
  delete s.score;
  s.scenes.length=3;
  s.sections=[{scene:'s0',bars:length,repeat},{scene:'s0',bars:2,repeat:1}];
  // The backing must itself repeat for this to exercise editing
  // every pass of one written bar.
  if (repeat>1) for (const tr of s.tracks) {
    tr.patterns[0].len=32;
    tr.follow='OFF';
  }
  const tr=s.tracks[1];
  tr.div=division;
  tr.patterns[0]=E.newPattern('A',32);
  delete tr.chalk;
  tr.lock={to:'free',time:0,grid:1,pull:0};
  return s;
}
function longEdit(length,repeat,division,pen) {
  D.load(sheet(length,repeat,division));
  const old=M.song, t=1, bar=length-1, step=5;
  const at=(length*repeat-1)*16+step;
  if (pen) run('chalk.draw',{t,strokes:[stroke(at)]});
  else run('notation.note.put',{t,bar,step,n:69,l:1});
  const edited=M.song;
  assert.deepEqual(S.validate(edited),[]);
  assert.equal(N.writtenBarCount(edited),(pen?length*repeat:length)+2);
  const attacks=s=>bars(s,t,true).flatMap(([notes],j)=>notes.map(()=>j*div(s.tracks[t])));
  const passes=Array.from({length:repeat},(_,i)=>(i*length+bar)*16+step);
  assert.deepEqual(attacks(edited),pen?[at]:passes);
  for (const u of [0,2,3]) assert.deepEqual(bars(edited,u,true),bars(old,u,true));
  for (const key of ['automation','tempo','play']) assert.deepEqual(edited[key],old[key]);
  unique(edited);
  D.undo(); assert.deepEqual(M.song,old);
  D.redo(); assert.deepEqual(M.song,edited);
  if (pen) {
    run('chalk.remove',{t,list:[0]});
    assert.deepEqual(attacks(M.song),[]);
  } else {
    run('notation.note.edit',{dn:2});
    assert.equal(N.timeline(M.song).hits(t,bar)[0].n.n,71);
    run('notation.erase',{});
    assert.deepEqual(attacks(M.song),[]);
  }
}
function sharedLoop() {
  const s=sheet(20), t=1;
  const pat=s.tracks[t].patterns[0]=E.newPattern('Loop',8);
  pat.notes=[M.note({s:2,n:65,l:1,v:90})];
  s.score={marks:[{t,bar:19,step:2,n:65,kind:'art',value:'accent'}]};
  D.load(s);
  run('notation.select',{tracks:[t],fromBar:17,toBar:17,fromStep:17*16+8});
  assert.equal(N.getSelection().notes.length,1);
  run('notation.note.edit',{dn:1});
  const moved=bars(M.song,t,true).flatMap(([ns],i)=>ns.filter(n=>JSON.parse(n).n===66).map(()=>i));
  assert.deepEqual(moved,[17*16+10]);
  const hits=N.timeline(M.song).hits(t,19);
  assert.equal(M.song.score.marks[0].step,hits[0].n.s);
  assert.deepEqual(section(M.song,M.song.sections.length-1,t),pat);
}
function dragGroup() {
  const s=sheet(3);
  s.sections[1].scene='s1';
  for (const t of [1,2]) for (const p of [0,1]) {
    const pat=s.tracks[t].patterns[p]=E.newPattern('B',48);
    pat.notes=[60,64,67].map((n,i)=>M.note({s:2+i,n,l:1,v:80}));
  }
  D.load(s);
  const notes=[{t:1,p:0,i:2,bar:0},{t:1,p:1,i:0,bar:3},{t:2,p:1,i:1,bar:3}];
  run('notation.select',{tracks:[1,2],toBar:3,notes});
  const sel=chosen();
  run('notation.note.edit',{dn:1,ds:1});
  for (const t of [1,2]) for (const p of [0,1]) {
    const expected=s.tracks[t].patterns[p].notes.map((n,i)=>
      notes.some(x=>x.t===t&&x.p===p&&x.i===i)?{...n,s:n.s+1,n:n.n+1}:n);
    assert.deepEqual(M.song.tracks[t].patterns[p].notes,expected);
  }
  assert.deepEqual(N.getSelection().notes.map(({t,p,i,bar})=>({t,p,i,bar})),notes);
  D.undo(); assert.equal(chosen(),sel);
  D.redo(); assert.equal(N.getSelection().notes.length,3);
}
function seam(free) {
  const s=sheet(3), t=1;
  s.sections[1].scene='s1';
  s.tracks[t].patterns[1]=E.newPattern('B',32);
  if (free) s.tracks[t].clock='FREE';
  D.load(s);
  const edge=free?64:48;
  const q=K.stroke(1,[[edge-2,6000,80],[edge+2,6400,100]]);
  run('chalk.draw',{t,strokes:[q]});
  const marks=K.of(M.song.tracks[t]).strokes;
  assert.deepEqual(marks.map(m=>m.m),[
    [(edge-2)*32,6000,80,edge*32,6200,90],
    [edge*32,6200,90,(edge+2)*32,6400,100]]);
  assert.deepEqual(bars(M.song,t,true).flatMap(([l],j)=>l.map(()=>j)),
    [edge-2,edge-1,edge,edge+1,edge+2]);
  unique(M.song);
  assert.deepEqual(K.notes(M.song,t).map(n=>n.at),[edge-2,edge-1,edge,edge+1,edge+2]);
  run('chalk.remove',{t,list:[1]});
  assert.deepEqual(bars(M.song,t,true).flatMap(([l],j)=>l.map(()=>j)),[edge-2,edge-1]);
}
function sustained() {
  D.load(sheet(3));
  const q=K.stroke(0,[[46,6000,80],[50,6400,100]]);
  run('chalk.draw',{t:1,strokes:[q]});
  assert.deepEqual(K.of(M.song.tracks[1]).strokes.map(q=>q.m),[q.m]);
  assert.deepEqual(K.notes(M.song,1).map(n=>[n.at,n.len]),[[46,4]]);
}
function freehandTurns() {
  for (const k of [0,1]) {
    const s=sheet(3), t=1;
    s.sections[1].scene='s1';
    s.tracks[t].patterns[1]=E.newPattern('B',32);
    s.tracks[t].clock='FREE';
    D.load(s);
    run('chalk.set',{t,how:'keys'});
    run('chalk.draw',{t,strokes:[K.stroke(k,[[61.8,6000,80],[66.3,6700,100]])]});
    D.load(JSON.parse(M.songJSON()));
    assert(K.saved(M.song,t),'a split line stays visible');
    const attacks=bars(M.song,t,true).flatMap(([ns],x)=>ns.map(n=>x+JSON.parse(n).o/100));
    assert.deepEqual(K.notes(M.song,t).map(n=>n.at),attacks);
  }
}
function maximum() {
  const s=sheet(256,64,2), t=1;
  D.load(s);
  const x=256*64*16-4;
  run('chalk.draw',{t,strokes:[stroke(x)]});
  assert.deepEqual(K.of(M.song.tracks[t]).strokes.map(q=>q.m[0]/32),[x]);
  assert.deepEqual(S.validate(M.song),[]);
  D.load(clone(s));
  for (const bar of [255,0]) {
    run('notation.note.put',{t,bar,n:88,step:4});
    const map=N.timeline(M.song);
    assert.equal(map.bar(bar).passes.length,64);
    for (const at of map.bar(bar).passes) {
      const {pat,localStep}=map.locate(t,at+4);
      assert.equal(pat.notes.filter(n=>n.s===localStep && n.n===88).length,1);
    }
  }
  assert.deepEqual(S.validate(M.song),[]);
}
function penPaper() {
  D.load(sheet(2));
  const t=1, q=K.stroke(0,[[2.31,6600,90],[4.09,6600,90]]);
  run('chalk.draw',{t,strokes:[q]});
  const old=json(M.song), score=window.S88Score;
  const paper=score.fromSong(M.song,{preserveRepeats:true}).parts.find(p=>p.trackIdx===t);
  const [x]=paper.notes;
  assert.deepEqual([x.t*4,x.d*4],[2,2]);
  const p=x.patternIdx,i=x.noteIdx, raw=M.song.tracks[t].patterns[p].notes[i];
  assert(raw.ink && raw.o && raw.l!==2);
  const played=score.fromSong(M.song).parts.find(p=>p.trackIdx===t).notes[0];
  assert.equal(played.t*4,raw.s+raw.o/100);
  assert(Math.abs(played.d*4-raw.l)<1e-8);
  // One line of the pen is one voice on the paper: no note runs into the next.
  D.load(sheet(2));
  run('chalk.set',{t,how:'keys'}); run('track.lock',{t,to:'key',pull:100,time:0});
  run('chalk.draw',{t,strokes:[K.stroke(0,Array.from({length:60},(_,i)=>[1.2+i*.45,Math.round(6600+500*Math.sin(i/6)),90]))]});
  const line=score.fromSong(M.song,{preserveRepeats:true}).parts.find(p=>p.trackIdx===t).notes.slice().sort((a,b)=>a.t-b.t);
  assert(line.length>1,json(line.map(n=>[n.t*4,n.d*4,n.n])));
  line.forEach((n,i)=>{ assert(Number.isInteger(n.t*4)&&Number.isInteger(n.d*4)&&n.d>0); if (i) assert(line[i-1].t+line[i-1].d<=n.t); });
  // A drawn note changed by hand keeps its place in the line on the paper.
  const mid=line[1];
  run('notation.note.edit',{t,p:mid.patternIdx,i:mid.noteIdx,bar:mid.barIndex,dn:2});
  const again=score.fromSong(M.song,{preserveRepeats:true}).parts.find(p=>p.trackIdx===t).notes.slice().sort((a,b)=>a.t-b.t);
  assert.deepEqual(again.map(n=>[n.t,n.d]),line.map(n=>[n.t,n.d]));
  D.load(JSON.parse(old));
  assert.equal(json(M.song),old);
  run('notation.note.edit',{t,p,i,bar:x.barIndex,dn:2});
  assert.deepEqual(M.song.tracks[t].patterns[p].notes[i],{...clean(raw),n:raw.n+2});
}
for (const args of [[20,1,1],[16,2,1],[8,3,1],[9,1,2],[2,64,1]])
  for (const pen of [true,false]) longEdit(...args,pen);
sharedLoop();
dragGroup();
seam(false);
seam(true);
sustained();
freehandTurns();
maximum();
penPaper();

const genSel=C.all().filter(c=>c.id.startsWith('sel.') && c.gen &&
  !/\.(all|none|set|toggle|copy)$/.test(c.id));
// A previously unassigned note can acquire a layer and its voice on
// first edit. All existing fields, including offsets, must survive.
/** @param {{layer?:number,vc?:number}} x @param {{layer?:number,vc?:number}} note */
function preserved(x,note) {
  const expected={...note};
  if (note.layer==null && x.layer!=null) expected.layer=x.layer;
  if (note.vc==null && x.vc!=null) expected.vc=(x.layer??0)+1;
  return O.equal(x,expected);
}
const covered=new Set();
async function walk(seed) {
  const r=dice(seed), pick=n=>Math.floor(r()*n);
  H.reset();
  D.load(clone(fixtures[seed%fixtures.length]));
  // This walk checks additive drawing. Mono deliberately replaces a line
  // under the pen, even at a different pitch (docs/HANDWRITING.md).
  run('chalk.layer',{t:1,layer:0,mono:false});
  for (let i=0;i<10;i++) {
    const s=M.song, t=1, k=pick(s.sections.length), pat=section(s,k,t);
    const p=E.sceneOf(s,k)?.pats[t]??-1, count=N.writtenBarCount(s);
    const bar=pick(count), at=E.sectionStart(s,k);
    const x=16*at+5, hit=N.timeline(s).hits(t,bar)[0];
    const range={t,fromBar:bar,toBar:bar};
    run('track.select',{t});
    if (p>=0) run('pattern.key',{i:p});
    if (pat?.notes.length) {
      run('sel.set',{idxs:[pick(pat.notes.length)]});
      run('sel.copy',{});
    }
    const sels=genSel[pick(genSel.length)];
    const board=K.board(s,t);
    const q=board.strokes.filter((/** @type {{source?:unknown}} */ mark)=>!mark.source), j=pick(q.length);
    const list=[board.strokes.indexOf(q[j])], step=q[j]?.m[0]/32||0;
    const target=C.ctx().p;
    const choices=[
      ['notation.note.put',{t,bar,n:80+i,step:2,l:.5}],
      ['notation.note.put',{t,bar,n:140}],
      ['notation.erase',range],['notation.note.put',{t,bar,rest:true,staff:2}],
      ['notation.vary',{...range,kind:'repeat',mode:'inplace'}],
      ['notation.vary',{...range,kind:'invert',mode:'inplace',invertMode:'chromatic'}],
      ['notation.attr.set',{t,bar,clef:'bass'}],
      ['notation.bar.insert',{at:bar}],['notation.bar.remove',{at:bar}],
      ['notation.repeat.set',{fromBar:0,toBar:Math.min(2,count-1),times:2}],
      ['notation.jump.set',{bar,kind:'segno'}],
      ['notation.ending.set',{fromBar:1,toBar:1,passes:[1]}],
      ['chalk.draw',{t,strokes:[stroke(x)]}],
      ['chalk.paste',{t,strokes:[stroke(0)],at:x}],
      ['chalk.rub',{t,path:[[x,6900]],wide:.25,high:60}],
      ['chalk.set',{t,how:'keys'}],
      ['sel.duplicate',{}],['sel.copyTo',{ds:2,dn:4}],['sel.paste',{at:10}],
      ['pattern.double',{}],['pattern.length',{value:16+pick(32)}],
      ['pattern.clear',{}],['pattern.duplicate',{}],['pattern.remove',{}],
      ['pattern.key',{i:0,copy:1}],['cell.copyNotes',{t,k,open:false}],
      ['cell.set',{t,k,p:0,alone:true}],['cell.newNotes',{t,k,open:false}],
      ['cell.repeat',{t,at}],['cell.move',{t,at,to:at+1}],['cell.clear',{t,at}],
      ['cell.split',{t,at:at+1}],['cell.trim',{t,at,to:at+1}],
      ['section.bars',{k,bars:1+pick(5)}],['section.add',{blank:true,bars:3}],
      ['section.move',{k,to:pick(s.sections.length)}],['section.remove',{k}],
      ['section.copy',{k,vary:t}],['section.ghost',{k}],['section.fitMeter',{k}],
      ['scene.remove',{i:2}],['song.key',{value:pick(12)}],
      ['song.scale',{value:M.SCALE_NAMES[(i+1)%M.SCALE_NAMES.length]}],['track.div',{value:pick(5)}],
      ['track.lock',{t,grid:4,time:100}],['track.mode',{v:pick(2)}],
      ['track.follow',{t,value:pick(3)}],['track.clock',{value:'FREE'}],
      ['track.duplicate',{t}],['track.move',{from:t,to:2}]
    ];
    if (hit) choices.push(['notation.note.edit',{t,p:hit.p,i:hit.i,bar,w:'sky',dn:1}]);
    if (q.length) choices.push(['chalk.remove',{t,list}],['chalk.slice',{t,list,grid:1}],
      ['chalk.unslice',{t}],['chalk.straighten',{t,list,value:80}],
      ['chalk.change',{t,list,up:100}],['chalk.noteMove',{t,at:step,n:69,up:1}],
      ['chalk.noteRemove',{t,at:step,n:69}]);
    if (pat?.notes.length) {
      const a=sels.gen(C.ctx(),dice(seed*10+i));
      if (a) choices.push([sels.id,a],[sels.id,a],[sels.id,a]);
    }
    const [id,a]=s.sections.length?choices[pick(choices.length)]:
      ['section.add',{blank:true,bars:3}];
    const where=json({seed,i,id,a});
    if (process.env.TRACE || process.env.SEED) console.log(where,pat?.len);
    try {
      D.seal();
      const before=M.song, old=json(before), sel=chosen(), n=D.history.length;
      const result=await exec(id,a), after=M.song;
      if (result===false) {
        assert.equal(chosen(),sel,'refusal changed selection');
        assert.equal(json(after),old);
        assert.equal(D.history.length,n);
        continue;
      }
      if (n===D.history.length) { assert.equal(json(after),old); continue; }
      covered.add(id);
      assert.deepEqual(S.validate(after),[]);
      unique(after);
      if (/^(sel|pattern|chalk|song)\.|^notation\.(note|erase|vary|attr)/.test(id)) {
        for (const key of ['automation','tempo','play']) assert.deepEqual(after[key],before[key]);
        before.tracks.forEach((tr,u)=>assert.deepEqual(after.tracks[u].stickies,tr.stickies));
      }
      if (id.startsWith('notation.')) {
        for (let u=0;u<before.tracks.length;u++) {
          const left=bars(before,u), right=bars(after,u);
          if (id==='notation.bar.insert') right.splice(bar,1);
          if (id==='notation.bar.remove') left.splice(bar,1);
          if (u===t && /^notation\.(note|erase|vary)/.test(id))
            left[bar]=right[bar];
          assert.equal(right.length,left.length,'bar count');
          for(let w=0;w<right.length;w++)
            assert.equal(right[w],left[w],'track '+u+' bar '+w);
        }
      } else if (id==='section.fitMeter') {
        for (let u=0;u<before.tracks.length;u++) for (let b=0;b<s.sections.length;b++)
          if (b!==k) assert.deepEqual(section(after,b,u),section(before,b,u));
      } else if (/^(section|scene|song)\./.test(id)) {
        for (const [u,tr] of before.tracks.entries())
          for (const [b,p] of tr.patterns.entries())
            assert.deepEqual(after.tracks[u].patterns[b],p);
      } else if (/track\.(move|duplicate)/.test(id)) {
        const restored=after.tracks.map(tr=>tr.patterns);
        if (id==='track.move') restored.splice(t,0,...restored.splice(2,1));
        else assert(restored.splice(t+1,1)[0].every(p=>!p.chalk));
        assert.deepEqual(restored,before.tracks.map(tr=>tr.patterns));
      } else {
        for (const [u,tr] of before.tracks.entries()) if (u!==t)
          assert.deepEqual(after.tracks[u].patterns,tr.patterns);
        if (/^(sel|pattern|cell)\./.test(id)) {
          const next=after.tracks[t].patterns.slice();
          if (id==='pattern.remove') next.splice(target,0,null);
          if (id==='pattern.duplicate') next.splice(target+1,1);
          for (const [b,pat] of before.tracks[t].patterns.entries()) {
            if (id.startsWith('cell.')) {
              // Clip IDs are allocated and collected by the clip editor.
              if (!pat.made && !pat.spans)
                assert(next.some(q=>O.equal({...q,id:0},{...pat,id:0})));
            }
            else if (b!==(id==='pattern.key'?0:target)) assert.deepEqual(next[b],pat);
          }
        }
        if (/^chalk\.(draw|paste)$/.test(id)) {
          const right=bars(after,t,true);
          for (const [j,[notes,lanes]] of bars(before,t,true).entries()) {
            assert.deepEqual(right[j][1],lanes);
            for (const note of notes) {
              const expected=JSON.parse(note);
              assert(right[j][0].some((/** @type {string} */ value)=>preserved(JSON.parse(value),expected)),note);
            }
          }
        }
        if (id.startsWith('track.'))
          assert.deepEqual(after.tracks[t].patterns,before.tracks[t].patterns);
        if (id.startsWith('chalk.'))
          for (const [b,p] of before.tracks[t].patterns.entries())
            for (const note of p.notes.filter(n=>!n.ink))
              assert(after.tracks[t].patterns[b].notes.some(x=>preserved(x,note)) ||
                /^chalk\.(rub|note)/.test(id),json([b,note,after.tracks[t].patterns[b].notes.slice(0,5)]));
      }
      const edited=json(after);
      D.undo(); if (json(M.song)!==old) assert.deepEqual(M.song,JSON.parse(old),'undo');
      D.redo(); if (json(M.song)!==edited) assert.deepEqual(M.song,JSON.parse(edited),'redo');
    } catch (e) { console.log(where); throw e; }
  }
}
if (process.env.SEED) await walk(+process.env.SEED);
else for (let seed=+(process.env.START||1);seed<=250;++seed) await walk(seed);
console.log('Passed',covered.size,'commands', [...covered].sort().join(' '));
