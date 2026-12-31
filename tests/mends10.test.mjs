import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {room,dice} from './room/machine.mjs';

const m = await room();
const {M,A,T,H,w,Doc,did,table} = m;
const {S88Chalk:K,S88Schema:S,S88Ops:O} = w;
const tr = (t=1) => M.song.tracks[t];
const slot = (t=1) => T.stands.slotAt(M.song,t);
const ink = (t=1) => K.of(tr(t));
function fresh() { m.fresh(); A.selectTrack(1); }
/** @param {string} id @param {object} [args] */
async function go(id,args) {
  const r = await did(id,args);
  assert.equal(r.threw,'',id);
  assert(r.ok,id+' '+r.why);
}
/** @param {string} kind */
const add = kind => go('room.add',{kind});
const draw = () => go('chalk.draw',{t:1,strokes:[{k:0,m:[0,6000,90,256,6000,90]}]});
/** @param {number} grid */
const slice = grid => go('chalk.slice',{t:1,list:[0],grid,triplets:grid<1});
/** @param {(number|string)[]} path @param {unknown} x */
const set = (path,x) => assert(Doc.dispatch([O.set(path,x)],{label:'Test'}));
const notes = () => tr().patterns[0].notes;
test('1 copy has no inherited cable',async()=>{
  fresh(); await go('stand.all');
  assert(T.at(table(),slot(0)).patched?.length);
  await go('track.duplicate',{t:0});
  assert(!T.at(table(),slot()).patched?.length);
  assert.notEqual(T.seq.expand(M.song,M.song).tracks[1].roomSeq?.outputs,0);
});
for (const change of [{wide:64},{back:true}]) test('5 exact triplets '+JSON.stringify(change),async()=>{
  fresh(); await draw(); await slice(2/3); await go('chalk.change',{t:1,...change});
  const pos = ink().strokes.map(q=>q.m[0]/32+(q.fine||0)).sort((a,b)=>a-b);
  assert.equal(pos.length,12);
  pos.slice(1).forEach((x,i)=>assert(Math.abs(x-pos[i]-(change.wide||1)*2/3)<1e-6));
});
test('6 print carries offset into destination clock',async()=>{
  fresh(); await go('stand.all'); A.selectTrack(1);
  await go('note.add',{notes:[{s:0,o:40,n:60,l:100,v:90}]});
  await go('seq.add',{kind:'stepseq',track:1});
  for(const key of ['divDen','end']) await go('seq.set',{slot:4,key,value:4});
  await go('track.add',{mode:0}); set(['tracks',3,'div'],2);
  await go('seq.print',{slot:4,t:3});
  const {s,o,l}=tr(3).patterns.at(-1).notes[0];
  assert.deepEqual([s,o,l],[3,20,256]);
});
async function shifted(){
  fresh(); await go('track.lock',{t:1,grid:1,time:0});
  await go('chalk.draw',{t:1,strokes:[K.stroke(0,[[1.6,6000,90]])]});
  await go('session.switch',{t:1,k:0,p:1});
  await go('track.lock',{t:1,grid:4,time:100});
  // Today's strokes keep the rhythm they were written with.
  assert(K.saved(M.song,1));
  assert.equal(tr().patterns[1].notes[0].o,-41);
  // A legacy drawing has no pinned rhythm. Exercise that fallback too.
  const old=structuredClone(M.song);
  const track=old.tracks[1];
  delete track.lock.rhythm;
  for(const sheet of [track.chalk, track.patterns[1].chalk])
    for(const q of sheet.strokes) delete q.lock;
  m.load(JSON.stringify(old));
  A.selectTrack(1);
  assert(!K.saved(M.song,1));
}
test('7 clear after lock',async()=>{
  await shifted(); await go('pattern.clear'); assert.equal(ink().strokes.length,0);
});
test('13 kick and hat',async()=>{
  fresh(); await go('chalk.draw',{t:0,strokes:[50,350].map(y=>K.stroke(1,[[0,y,90]]))});
  const path=['tracks',0,'patterns',1,'notes'];
  const hat=tr(0).patterns[1].notes[1]; assert(hat);
  set(path,[hat]); assert.equal(ink(0).strokes.length,1);
  assert(K.saved(M.song,0));
});
test('13 switch away and back keeps the line',async()=>{
  fresh(); await draw(); await slice(2);
  const was=ink();
  for(const p of [0,1]) await go('session.switch',{t:1,k:0,p});
  assert.deepEqual(ink(),was); assert(K.saved(M.song,1));
});
test('13 two scenes keep independent drawings',async()=>{
  fresh(); await draw(); await slice(2);
  const first=ink();
  await go('session.switch',{t:1,k:0,p:0});
  await go('chalk.draw',{t:1,strokes:[K.stroke(0,[[3,7100,90]])]});
  const second=ink(),other=w.S88Edits.sceneOf(M.song,0).pats[1];
  assert.equal(second.strokes.length,1);
  await go('session.switch',{t:1,k:0,p:1});
  assert.deepEqual(ink().strokes,first.strokes); assert(K.saved(M.song,1));
  await go('session.switch',{t:1,k:0,p:other});
  assert.deepEqual(ink().strokes,second.strokes);
});
test('13 clearing a parked pattern leaves no hidden marks',async()=>{
  fresh(); await draw();
  await go('session.switch',{t:1,k:0,p:0});
  set(['tracks',1,'patterns',1,'notes'],[]);
  await go('session.switch',{t:1,k:0,p:1});
  assert.equal(ink().strokes.length,0);
});
test('14 sliced ends stay put',async()=>{
  fresh(); await draw(); await slice(4);
  await go('chalk.rub',{t:1,path:[[.5,6000]],wide:.65,high:100});
  const z=K.notes(M.song,1)[0]; assert(z.at+z.len<=4);
  assert(!w.S88C.when('chalk.unslice',{t:1}),'Return to line would restore the erased head');
});
test('14 rub visible ink after lock',async()=>{
  await shifted();
  const rub={t:1,path:[[1.6,6000]],wide:.1,high:100};
  await go('chalk.rub',rub);
  assert.deepEqual(tr().patterns[1].notes.map((/** @type {{s:number,o:number,l:number}} */ {s,o,l})=>[s,o,l]),[[2,-30,.89]]);
  Doc.undo();
  await go('chalk.rub',{...rub,whole:true});
  assert.equal(tr().patterns[1].notes.length,0);
});
test('14 rub only one offset',async()=>{
  fresh(); set(['tracks',1,'patterns',0,'notes'],[-33,33].map(o=>M.note({s:1,o,n:60,l:.1,v:90})));
  await go('chalk.rub',{t:1,path:[[.67,6000]],wide:.1,high:100});
  assert.deepEqual(notes().filter((/** @type {{s:number}} */ n)=>n.s===1).map((/** @type {{o:number}} */ n)=>n.o),[33]);
  // Only the first occurrence is rubbed. Check every other pass.
  const pattern=tr().patterns[0];
  const repeats=Array.from({length:pattern.len/16-1},(_,i)=>1+16*(i+1));
  assert.deepEqual(notes().map((/** @type {{s:number,o:number}} */ n)=>[n.s,n.o]),[[1,33],...repeats.flatMap(s=>[[s,-33],[s,33]])]);
});
test('V14 drag to a distant cell',async()=>{
  fresh(); await go('note.add',{notes:[{s:0,n:60,l:1,v:80}]});
  await go('section.add'); await go('section.add');
  await go('cell.newNotes',{t:1,k:2,len:16,open:false});
  const by=M.song.sections.slice(0,2).reduce((n,q)=>n+q.bars*(q.repeat||1)*16,0);
  await go('chalk.noteMove',{t:1,at:0,n:60,by:by+15.7});
  const {s,o}=tr().patterns.at(-1).notes[0];
  assert.deepEqual([s,o],[15,50]);
});
test('23 copied slice has its own life',async()=>{
  fresh(); await draw(); await slice(2); await go('chalk.change',{t:1,list:[0],copy:true,by:10});
  assert(!ink().strokes.at(-1).sid);
});
test('23 reject invalid length and offset',()=>{
  for(const q of [{len:-1},{fine:2}]) assert(K.wrong([{...q,k:0,m:[1,2,3]}]));
});
test('16 full Room permits a fader move',async()=>{
  fresh(); await go('track.level',{t:1,value:0}); await go('stand.all');
  while(table().things.length<T.MOST) await add('baffle');
  await go('track.level',{t:1,value:80}); assert.equal(slot(),-1);
  await go('track.add',{mode:4}); A.selectTrack(3);
  await go('track.mode',{v:0}); assert.equal(tr(3).mode,0); assert.equal(slot(3),-1);
});
test('16 changing Room presets preserves reused slots',async()=>{
  fresh();
  for (const preset of ['trio-room','piano-prepared']) await go('room.use',{t:0,preset});
  assert.equal(table().things[0]?.kind,'piano');
});
test('16 second hand frees the old body',async()=>{
  fresh(); await go('stand.all'); await go('track.add',{mode:0});
  const sl=slot(); await go('track.playsInto',{t:1,value:4});
  assert(!T.at(table(),sl)); assert.equal(slot(),-1);
});
async function freeze(t=1){
  const print=A.printTake; A.printTake=async()=>99;
  try {await go('track.freeze',{t});} finally {A.printTake=print;}
}
test('16 thaw seats a player',async()=>{
  fresh(); await freeze(); await go('stand.all'); await go('track.unfreeze',{t:1}); assert(slot()>=0);
});
test('16 kept Builder updates from the bench',async()=>{
  fresh(); await go('stand.all'); await go('builder.open',{id:'lullaby'}); await go('builder.toRoom');
  const part=M.song.labs.builder.parts.find(p=>p.kind==='box').id;
  await go('builder.notes',{part,len:16,value:[{s:3,n:77,l:1,v:95}]});
  await go('stand.leave',{t:3}); await go('builder.toRoom',{t:3});
  assert.equal(tr(3).patterns[0].notes[0].n,77); assert(!tr(3).detached);
  await go('track.duplicate',{t:3}); assert.equal(tr(4).host.state.roomSlot,slot(4));
});
test('17 undo and redo replace a live request',async()=>{
  fresh(); await go('pattern.new'); await go('transport.play'); H.frames(3);
  const calls=[],queue=M.queuePattern;
  M.queuePattern=(...args)=>{calls.push(args);return queue(...args);};
  try{
    await go('session.switch',{t:1,k:0,p:1}); Doc.undo(); Doc.redo();
    assert.deepEqual(calls,[[1,1],[1,0],[1,1]]);
  }finally{M.queuePattern=queue;await did('transport.stop');}
});
test('V2 reject orphaned fourth lab',()=>{
  fresh(); assert.throws(()=>S.readSong({...M.song,labs:{fourth:{}}}),/fourth/i);
});
test('V11 changing the microphones thaws the player',async()=>{
  fresh(); await go('stand.all'); await freeze();
  set(['tracks',2,'host','state','mics',0,0],19);
  assert(!tr().freeze);
});
test('V12 empty Geneva wheel brings no tune',async()=>{
  fresh(); const q=w.S88MachineBuilder.fromRoom({kind:'geneva',slot:3,pins:[],set:{}},M.song);
  assert.equal(q.parts.find(p=>p.kind==='box').notes.length,0);
});
test('23 duplicating a silent player leaves its copy outside',async()=>{
  fresh(); await go('stand.all'); await go('track.level',{t:1,value:0});
  await go('track.duplicate',{t:1});
  assert.equal(slot(2),-1);
});
test('16 a rotated copy leaves the other bodies clear',async()=>{
  fresh(); await go('stand.all');
  await go('stand.put',{t:1,kind:'marimba',x:0,y:0,turn:90});
  await go('room.add',{kind:'baffle',x:65,y:0});
  await go('track.duplicate',{t:1});
  const raw=M.song.tracks.find(t=>t.host?.id==='tabletop').host.state;
  assert.equal(T.at(raw,slot(2)).turn,90);
  const bodies=T.bodies(raw,T.loop(M.song));
  for(const [i,b] of bodies.entries()) for (const a of bodies.slice(0,i))
    assert(w.S88TableSolid.gap(a,b)>=-.05);
});
test('13 a cell rest leaves the ink with its pattern on disk',async()=>{
  fresh(); await draw(); await slice(2);
  const was=ink();
  await go('cell.set',{t:1,k:0,p:-1});
  const song=S.readSong(JSON.parse(JSON.stringify(M.song)));
  assert.deepEqual(song.tracks[1].patterns[1].chalk?.strokes,was.strokes);
  await go('cell.set',{t:1,k:0,p:1});
  assert.deepEqual(ink().lines,was.lines);
});
test('V12 a resting opening does not hide the first sounding cycle',async()=>{
  fresh(); await go('stand.all'); A.selectTrack(1);
  await go('note.add',{notes:[{s:0,n:60,l:1,v:80}]});
  await go('seq.add',{kind:'stepseq',track:1});
  await go('section.add'); await go('cell.set',{k:1,t:1,p:0});
  await go('cell.set',{k:0,t:1,p:-1});
  const fig=A.roomSequencers().find(q=>q.slot===4);
  assert.equal(fig.sections[0].hits.length,0);
  assert(fig.sections[1].hits.length);
  assert.deepEqual(fig.hits,fig.sections[1].hits);
});
test('V12 an empty wheel still reports its pegs',async()=>{
  fresh(); await go('stand.all'); await add('pegwheel');
  for(const step of [0,4,8,12]) await go('seq.togglePin',{slot:4,step});
  assert.match(A.roomSequencers().find(q=>q.slot===4).summary,/0 pegs/);
});
test('V2 rejected input cannot schedule a commit',()=>{
  fresh();
  const was=M.song,commit=M.commit;
  let calls=0;
  M.commit=()=>calls++;
  try {
    const bad=structuredClone(was);bad.tracks[1].host={id:'fourth',state:{}};
    assert.equal(M.loadSong(bad),false);
    assert.equal(calls,0);
    assert.equal(M.song,was);
  } finally { M.commit=commit; }
});

const E=w.S88Edits, Cells=w.S88Cells;
const switchTo=(p,k=0)=>go('session.switch',{t:1,k,p});
test('new notes and removed sections park the entire drawing',async()=>{
  fresh(); await draw(); await slice(4);
  const line=ink();
  await go('cell.newNotes',{k:0,t:1,open:false});
  assert.deepEqual(tr().patterns[1].chalk,line);
  await go('chalk.draw',{t:1,strokes:[K.stroke(0,[[0,7200,80]])]});
  await go('section.add',{blank:true});
  await switchTo(1,1);
  assert.deepEqual(ink().strokes.map(q=>q.m[0]/32),[0,128,132]);
  assert.equal(ink().lines[0].orig.m[0],128*32);
  await go('chalk.draw',{t:1,strokes:[K.stroke(0,[[128,6700,80]])]});
  const other=E.sceneOf(M.song,0).pats[1];
  assert.deepEqual(tr().patterns[other].notes.map(n=>n.n),[72]);
  await go('section.remove',{k:0});
  assert.equal(tr().patterns[other].chalk.strokes[0].m[1],7200);
  assert(K.saved(M.song,1));
  await switchTo(other);
  assert.deepEqual(K.notes(M.song,1).map(z=>z.c),[7200]);
});
test('a grid cut uses the lock that wrote the surviving note',async()=>{
  fresh(); await go('track.lock',{t:1,grid:1,time:0});
  const strokes=[1.6,6.6].map((x,i)=>K.stroke(0,[[x,6000+200*i,90]]));
  await go('chalk.draw',{t:1,strokes});
  await switchTo(1);
  await go('track.lock',{t:1,grid:4,time:100});
  set(['tracks',1,'patterns',1,'notes'],tr().patterns[1].notes.slice(1));
  const kept=tr().patterns[1].notes[0];
  assert.equal(kept.ink,ink().strokes[0].id);
  await go('chalk.draw',{t:1,strokes:[K.stroke(0,[[12,6400,90]])]});
  const [first,last]=tr().patterns[1].notes;
  assert.equal(tr().patterns[1].notes.length,2);
  assert.deepEqual(first,kept);
  assert.deepEqual([last.s,last.n],[12,63]);
});

// Compare every sounding attack, including any orphan no longer marked as ink.
// Copies are plain notes. Check all attacks for doubles, and each owner separately.
function agree(where) {
  const s=M.song;
  const key=n=>[n.s,n.o,n.n,n.v,n.l].join('/');
  const written=K.written(s,1).flatMap(r=>r.notes).map(z=>key(K.kept(s,tr(),z,0))).sort();
  const grid=Cells.clips(s,1).flatMap(c=>Cells.notes(s,1,c));
  const at=h=>key({...h.note,s:h.at});
  const heard=grid.map(at).sort();
  assert.deepEqual(grid.filter(h=>h.note.ink).map(at).sort(),written,where);
  assert.equal(new Set(heard).size,heard.length,where);
  const playing=new Set(s.sections.map((_,k)=>E.sceneOf(s,k).pats[1]));
  for (const [p,pat] of tr().patterns.entries()) {
    if(!playing.has(p) && pat.notes.some(n=>n.ink)) assert(pat.chalk,where+' missing parked drawing '+p);
    if(!pat.chalk) continue;
    const local=O.apply(s,O.set(['tracks',1,'chalk'],pat.chalk));
    const marks=K.written(local,1).flatMap(r=>r.notes).map(z=>key(K.kept(local,tr(),z,0)));
    assert.deepEqual(pat.notes.filter(n=>n.ink).map(key).sort(),marks.sort(),where+' parked');
  }
  assert.equal(new Set(ink().lines.map(l=>l.id)).size,ink().lines.length,where);
  for (const q of ink().strokes) if(q.sid) assert(ink().lines.some(l=>l.id===q.sid),where);
}
test('300 repeatable walks between grid, sheet and sections',()=>{
  for(let seed=1;seed<=300;seed++){
    fresh();
    const random=dice(seed), pick=n=>Math.floor(random()*n);
    for(let i=0;i<20;i++){
      const s=M.song, n=s.sections.length, k=pick(n), p=pick(tr().patterns.length);
      const x=16*E.sectionStart(s,k)+pick(24)+.6, y=4000+i*200;
      const list=ink().strokes, lines=list.flatMap((q,j)=>q.sid?[]:[j]);
      const choices=[
        ['chalk.draw',{t:1,strokes:[K.stroke(0,[[x,y,80],[x+6,y,80]])]}],
        ['cell.newNotes',{t:1,k,open:false}],
        ['session.switch',{t:1,k,p}],
        ['cell.set',{t:1,k,p:pick(2)?p:-1}],
        ['track.lock',{t:1,time:pick(2)*100,grid:[1,2,3,4,8][pick(5)]}],
      ];
      if(n<4) choices.push(['section.add',{at:pick(n+1),bars:[4,8][pick(2)],blank:!!pick(2)}]);
      if(n>1) choices.push(['section.remove',{k}]);
      if(E.sceneOf(s,k).pats[1]>=0) choices.push(['cell.copyNotes',{t:1,k}]);
      if(lines.length) choices.push(['chalk.slice',{t:1,list:[lines[pick(lines.length)]],grid:2}]);
      if(list.length) choices.push(['chalk.remove',{t:1,list:[pick(list.length)]}]);
      const grid=tr().patterns[p].notes;
      if(grid.length) choices.push(['song.edit',{ops:[O.remove(['tracks',1,'patterns',p,'notes'],pick(grid.length))]}]);
      const [id,args]=choices[i===0?0:pick(choices.length)];
      const where=[seed,i,id,JSON.stringify(args)].join(' ');
      Doc.seal();
      const count=Doc.history.length;
      assert.notEqual(w.S88C.exec(id,args),false,where);
      if (id==='cell.copyNotes') {
        const source=s.tracks[1].patterns[E.sceneOf(s,k).pats[1]];
        const dest=tr().patterns[E.sceneOf(M.song,k).pats[1]];
        assert.deepEqual(dest.notes,source.notes.map(({ink,...n})=>n),where);
      }
      agree(where);
      if(Doc.history.length===count){assert.deepEqual(M.song,s,where);continue;}
      const after=M.song;
      Doc.undo(); assert.deepEqual(M.song,s,where);
      if(pick(6)) {Doc.redo();assert.deepEqual(M.song,after,where);}
      agree(where);
    }
  }
});

for(const id of ['chalk.noteRemove','chalk.noteMove']) test(id+' retires the sliced line',async()=>{
  fresh(); await draw(); await slice(4);
  await go(id,{t:1,at:0,n:60,...(id==='chalk.noteMove'?{by:1}:{})});
  assert(!w.S88C.when('chalk.unslice',{t:1}));
  assert(!ink().strokes.some(q=>q.sid));
  assert(!K.notes(M.song,1).some(z=>z.at===0));
  Doc.undo(); assert(w.S88C.when('chalk.unslice',{t:1}));
});
for(const mode of ['SONG','PATTERN']) test('live undo restores '+mode,async()=>{
  fresh(); await go('pattern.new');
  await go('cell.set',{t:1,k:0,p:mode==='SONG'?-1:1});
  set(['tracks',1,'cur'],0);
  await go('transport.play'); H.frames(3);
  const {queuePattern,locate}=M, calls=[];
  M.transport.mode=mode;
  M.queuePattern=(...a)=>calls.push(a);
  M.locate=a=>calls.push(a);
  try {
    await switchTo(1); Doc.undo();
    assert.deepEqual(calls,[[1,1],mode==='SONG'?{bar:1}:[1,0]]);
  } finally {Object.assign(M,{queuePattern,locate}); await did('transport.stop');}
});
test('freezing keeps the sequencer plugged in',async()=>{
  fresh(); await go('stand.all');
  const before=table().cables;
  await freeze(0);
  assert.deepEqual(table().cables,before);
  await go('track.unfreeze',{t:0});
  assert.deepEqual(table().cables,before);
  assert.equal(table().things.find(x=>x.kind==='drumgrid').seq.track,0);
});
test('a tied bow and another hand change the print',async()=>{
  fresh(); await go('stand.all');
  await go('stand.put',{t:1,kind:'cello',x:0,y:0}); await add('bow');
  const bow=table().things.find(x=>x.kind==='bow').slot;
  await go('room.tie',{from:bow,to:slot()}); await freeze();
  await go('room.set',{slot:bow,key:'SPEED',value:90});
  assert(!tr().freeze);
  await go('track.duplicate',{t:1});
  const s=structuredClone(M.song);
  s.tracks[2].stands=slot(); m.load(JSON.stringify(s));
  assert.equal(slot(2),slot());
  await freeze(); await go('cell.set',{k:0,t:2,p:-1});
  assert(!tr().freeze);
});

test('singer guards, real modulation paths and body presets',async()=>{
  fresh();
  const bad={kind:'singer',singer:99};
  assert(!w.S88C.when('room.add',bad));
  assert(w.S88C.whyNot('room.add',bad));
  await go('room.add',{kind:'singer',singer:2});
  await go('room.preset',{slot:0,name:'Folk'});
  assert.equal(M.singerOf(tr(3).patch).singer,2);
  A.selectTrack(3); set(['tracks',3,'patch','filter'],1);
  w.S88Plain||={}; w.S88Units||={};
  await import('../ui/daw-singer.js');
  const rows=()=>w.S88DawSinger.settings(tr(3),0).filter(q=>q.id==='mod.wire');
  assert.equal(rows().length,4);
  assert(rows().every(q=>!q.song));
  await go('mod.wire',{src:rows()[0].args.src,dst:'CUTOFF',amt:10});
  assert.deepEqual(rows().filter(q=>q.song).map(q=>q.song),['tracks.3.patch.mod.0.amt']);
});
test('automatic thaw seats a player and master lanes bypass the second hand',async()=>{
  fresh(); await freeze(); await go('stand.all'); A.selectTrack(1);
  await go('note.add',{notes:[{s:0,n:60,l:1,v:80}]});
  assert(!tr().freeze); assert(slot()>=0);
  fresh(); await go('track.add',{mode:3}); await go('track.playsInto',{t:0,value:3});
  assert.equal(E.playsInto(M.song,0),2);
  assert(!w.S88C.when('auto.add',{track:0,param:'cutoff'}));
  await go('auto.add',{track:0,param:'vid.glitch.bend'});
  const {module,lo,hi}=M.song.automation.at(-1).target;
  assert.deepEqual([module,lo,hi],['master',0,100]);
});

test('room.add leaves a hand of space, including under overhangs',async()=>{
  fresh();
  await go('room.add',{kind:'piano',x:0,y:0,turn:90});
  for (const kind of ['bow','baffle','piano','singer']) {
    const before=table().things;
    await add(kind);
    const all=T.bodies(table(),T.loop(M.song)), solid=w.S88TableSolid;
    const last=all.find(b=>b.id==='g'+table().things.at(-1).slot);
    for (const b of all) if (b!==last) {
      for (const p of solid.flats(last)) for (const q of solid.flats(b))
        assert(solid.apart({...p,lo:-Infinity,hi:Infinity},q)>=12,kind+' near '+b.id);
    }
    for (const x of before) {
      const y=T.at(table(),x.slot);
      assert.deepEqual([y.x,y.y],[x.x,x.y]);
    }
    assert(Math.hypot(last.x,last.y)<300);
  }
});

test('track names follow instruments unless a name was supplied',async()=>{
  fresh();
  for (const [args,name] of [[{mode:0},'Synth'],[{mode:1},'Bass'],[{kind:'KEYS'},'Grand piano'],
    [{kind:'VOICE'},'Singer'],[{mode:4},'Audio'],[{mode:0,name:'Answer'},'Answer']]) {
    await go('track.add',args);
    assert.equal(M.song.tracks.at(-1).name,name);
  }
  await A.chalk.ready();
  await go('track.addPreset',{kind:'patch',name:'Grand piano, sampled'});
  assert.equal(M.song.tracks.at(-1).name,'Grand piano');
  await go('track.addPreset',{kind:'patch',name:'Grand piano, sampled',as:'Lead'});
  assert.equal(M.song.tracks.at(-1).name,'Lead');
});

test('drawing in a shorter section keeps the original pattern tail',async()=>{
  fresh(); await draw();
  await go('chalk.draw',{t:1,strokes:[K.stroke(0,[[96,7200,80]])]});
  const original=tr().patterns[1].notes;
  await switchTo(0); await go('section.add',{blank:true,bars:4});
  await switchTo(1,1);
  await go('chalk.draw',{t:1,strokes:[K.stroke(0,[[136,6700,80]])]});
  assert.deepEqual(tr().patterns[1].notes,original);
  await switchTo(1);
  assert.deepEqual(K.notes(M.song,1).map(z=>z.at),[0,96,128,136]);
  agree('short section');
});

test('print clamps an early attack at the start of the destination',async()=>{
  fresh(); await go('stand.all'); A.selectTrack(1);
  await go('note.add',{notes:[{s:0,o:-40,n:60,l:1,v:80}]});
  await go('seq.add',{kind:'stepseq',track:1});
  for(const key of ['divDen','end']) await go('seq.set',{slot:4,key,value:4});
  await go('track.add',{mode:0}); set(['tracks',3,'div'],2);
  await go('seq.print',{slot:4,t:3});
  const {s,o}=tr(3).patterns.at(-1).notes[0];
  assert.deepEqual([s,o],[0,-50]);
});

// Exercise page closures without a decoder, network, worklet or display.
function block(file,start,end) {
  const s=readFileSync(new URL('../ui/'+file+'.js',import.meta.url),'utf8');
  const a=s.indexOf(start), b=s.indexOf(end,a);
  assert(a>=0 && b>a,file);
  return s.slice(a,b);
}
test('filmed screens carry feedback forward and reset on rewind',()=>{
  const frame=Function('sec','a',`
    const W={S88RoomCamera:{taking:{still:true}}},documentId=1,stopped=false,reset=false;
    ${block('video-synth/vision','const prevSec=','a.pending=pending')}
    return first;
  `);
  assert(frame(0,{}));
  const last={documentId:1,n:2,sec:.08};
  assert(!frame(.12,last)); assert(frame(0,last));
});
test('preview and export cannot dismiss the live singer retry',async()=>{
  const engine={SINGERS:[{}],singerCards:[{state:'missing'}],singerFile:()=> 'cards/singer-0.bin',
    trackSingers:()=>[0],song:{tracks:[{}]}};
  const node={port:{postMessage(){}}};
  const api=Function('M','node','fetch',`
    const window={},phone=false,booted=true,banked=null,program={},roms={},ownCards=()=>[];
    ${block('web-backend','const nets =','// LISTEN ON')}
    ${block('web-backend','async function exportRoms','async function offline')}
    return {give,exportRoms,cardStatus};
  `)(engine,node,async()=>new Response('card'));
  const list=[[0,engine.singerFile(),0,4]];
  const retry=engine.singerCards[0];
  assert.equal((await api.exportRoms()).cards.length,1);
  assert.equal(engine.singerCards[0],retry);
  await api.give({postMessage(){}},list);
  assert.equal(engine.singerCards[0],retry);
  await api.give(node.port,list);
  assert.equal(engine.singerCards[0]?.state,'loading');
  api.cardStatus({file:engine.singerFile(),why:''});
  assert.equal(engine.singerCards[0]?.state,'in');
});
test('opening words is navigation and loop changes retire the selected note',async()=>{
  fresh(); await draw(); assert.equal(tr().cur,0);
  const count=Doc.history.length;
  const open=Function('up','O','song','page','g',`
    return ({${block('room-host','openCard(t,card,at,k)','openPattern:')}}).openCard;
  `)(w,O,()=>M.song,{leave(){}},{U:{},TR:{openAt(){}}});
  open(1,'words',0,0);
  assert.equal(tr().cur,1);
  assert.equal(Doc.history.length,count);
  Doc.undo(); assert.equal(ink().strokes.length,0);
  const selection=Function('ops',`
    let sel=[1],notePick=1,why='edit';
    ${block('handwriting-sheet',"if (why === 'undo' || why === 'redo' || ops?",'if (!mentioned')}
    return notePick;
  `);
  for (const path of [['scenes',0,'pats'],['sections',0,'scene'],['tracks',1,'patterns']])
    assert.equal(selection([{path}]),null);
  assert.equal(selection([{path:['tracks',1,'level']}]),1);
});
test('restarting a flat lane refreshes its slider during playback',()=>{
  const slider={isConnected:true,sees(v){this.value=v;}};
  const state={lanesPlayed:[['hardness',40]]};
  const frame=Function('M','document',`
    const g={playing:()=>true,X:{played:()=>M.lanesPlayed}},W={S88Plain:{}},turn=()=>{},isLevel=()=>false;
    let carried=0;
    ${block('daw-tracks','let ran = false;', 'Object.assign(g, { record')}
    return frame;
  `)(state,{getElementsByClassName:()=>[],querySelectorAll:()=>[slider]});
  frame(); assert.equal(slider.value,40);
  slider.value=75; state.lanesPlayed=[]; frame(); assert.equal(slider.value,75);
  state.lanesPlayed=[['hardness',40]]; frame(); assert.equal(slider.value,40);
});

test('a variation copies the music and leaves the sliced line on the original',async()=>{
  fresh(); await draw(); await slice(4);
  await go('section.copy',{k:0,vary:1});
  const copy=()=>tr().patterns[E.sceneOf(M.song,1).pats[1]];
  const notes=copy().notes;
  assert.equal(ink().lines.length,1);
  assert.deepEqual(notes,tr().patterns[1].notes.map(({ink,...n})=>n));
  agree('variation');
  await go('chalk.unslice',{t:1,id:ink().lines[0].id});
  assert.deepEqual(K.notes(M.song,1).map(z=>z.at),[0]);
  assert.deepEqual(copy().notes,notes);
  agree('one line restored');
});
