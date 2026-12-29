import test from 'node:test';
import assert from 'node:assert/strict';
import {room} from './room/machine.mjs';

const m = await room();
const {M,A,T,H,w,Doc,did,table} = m;
const {S88Chalk:K,S88Schema:S,S88Ops:O} = w;
const tr = (t=1) => M.song.tracks[t];
const slot = (t=1) => T.stands.slotAt(M.song,t);
const ink = (t=1) => K.of(tr(t));
function fresh() { m.fresh(); A.selectTrack(1); }
async function go(id,args) {
  const r = await did(id,args);
  assert.equal(r.threw,'',id);
  assert(r.ok,id+' '+r.why);
}
const add = kind => go('room.add',{kind});
const draw = () => go('chalk.draw',{t:1,strokes:[{k:0,m:[0,6000,90,256,6000,90]}]});
const slice = grid => go('chalk.slice',{t:1,list:[0],grid,triplets:grid<1});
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
  await shifted(); await go('chalk.rub',{t:1,path:[[1.6,6000]],wide:.1,high:100});
  assert.equal(tr().patterns[1].notes.length,0);
});
test('14 rub only one offset',async()=>{
  fresh(); set(['tracks',1,'patterns',0,'notes'],[-33,33].map(o=>M.note({s:1,o,n:60,l:.1,v:90})));
  await go('chalk.rub',{t:1,path:[[.67,6000]],wide:.1,high:100});
  assert.deepEqual(notes().map(n=>n.o),[33]);
});
test('V14 drag to a distant cell',async()=>{
  fresh(); await go('note.add',{notes:[{s:0,n:60,l:1,v:80}]});
  await go('section.add'); await go('section.add');
  await go('cell.newNotes',{t:1,k:2,len:16,open:false});
  const by=M.song.sections.slice(0,2).reduce((n,q)=>n+q.bars*(q.repeat||1)*16,0);
  await go('chalk.noteMove',{t:1,at:0,n:60,by:by+15.7});
  assert.equal(tr().patterns.at(-1).notes[0].o,70);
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
async function freeze(){
  const print=A.printTake; A.printTake=async()=>99;
  try {await go('track.freeze',{t:1});} finally {A.printTake=print;}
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
  fresh(); assert.throws(()=>S.migrate({...M.song,labs:{fourth:{}}}),/fourth/i);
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
  const song=S.migrate(JSON.parse(JSON.stringify(M.song)));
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
