import test from 'node:test';
import assert from 'node:assert/strict';
import {A,C,M,Doc,O,init} from './hosts-kit.mjs';

const Auto=Reflect.get(globalThis,'S88Automation'), S=Reflect.get(globalThis,'S88Schema'), T=Reflect.get(globalThis,'S88Tabletop');
/** @type {TestS88InstrumentsApi} */
const cat=Reflect.get(globalThis,'S88Instruments');
await cat.ready();
/** @param {string} ref */
const choice=(ref,t=1)=>{
  const entry=cat.all().find(e=>e.sounds.some(x=>x.for===ref));
  assert(entry,ref);
  return {t,id:entry.id,sound:entry.sounds.findIndex(x=>x.for===ref)};
};
/** @param {string} ref */
const choose=async (ref,t=1)=>{
  assert.notEqual(await C.exec('track.instrument',choice(ref,t)),false,ref);
};

test('plugin: slot zero collision and picker swap',async()=>{
  await init(3);
  const s=O.clone(M.song), tr=s.tracks[1];
  tr.extPlugins=[{slot:0,isInstrument:1,pluginId:'mock://synth'}];
  tr.inserts=[M.insert({type:'EXT HW',ext:{pluginId:'mock://effect'}})];
  assert(Doc.load(s));
  const path=(/** @type {string} */ param)=>Auto.goes(M.song,{target:{track:1,param}})?.path;
  assert.deepEqual(path('plugin:inst:15'),['tracks',1,'extPlugins',0,'params','15']);
  assert.deepEqual(path('plugin:p0:macro:2'),['tracks',1,'inserts',0,'ext','macros',2]);
  for(const param of ['plugin:inst:15','plugin:p0:15']) assert.notEqual(C.exec('auto.add',{track:1,param,lo:0,hi:1}),false);
  await choose('room:cello');
  assert.deepEqual(M.song.automation.map((/** @type {{target:{param:string}}} */ x)=>x.target.param),['plugin:p0:15']);
});

test('studio: dub cartridge reopens with an echo',async()=>{
  await init(3);
  await choose('studio:dub-cartridge');
  const inner=M.song.tracks[1].host.state.song;
  assert(Doc.load(O.clone(inner),{undoable:true}),Doc.errors.at(-1));
  assert.equal(M.song.tracks[1].inserts[0].type,'DELAYLAB');
  const src=await Reflect.get(globalThis,'S88L').fetchText('spl/studios/dub-cartridge.spl');
  assert(src.includes('effect_insert(1, "DELAYLAB"'));
});

test('picker: room swaps release exclusive bodies',async()=>{
  await init(3);
  await choose('room:cello');
  const before=O.clone(M.song);
  await choose('room:trumpet');
  assert.equal(T.stands.read(M.song).things.length,T.stands.read(before).things.length);
  assert(Doc.undo());
  assert.deepEqual(M.song,before);
});

test('picker: room output and sends change together',async()=>{
  await init(3);
  await choose('room:cello');
  const s=O.clone(M.song);
  s.buses=[M.newBus(0,{name:'Room',room:1})];
  s.tracks[T.stands.room(s)].out=1;
  Object.assign(s.tracks[2],{out:0,sends:[30]});
  assert(Doc.load(s));
  await choose('room:trumpet',2);
  const tr=M.song.tracks[2];
  assert.deepEqual([tr.out,tr.sends[0],tr.roomOut],[1,0,0]);
});

test('sound: retired drum pad can change banks without a patch',async()=>{
  await init(3);
  const s=O.clone(M.song),tr=s.tracks[0];
  tr.mode=3; tr.patch=null; tr.kit[0]=M.patch({ops:[M.op({type:'FM4'})]});
  assert(Doc.load(s));
  assert(C.exec('sound.add',{},{at:{track:0}}),Doc.errors.at(-1));
  assert(C.exec('sound.edit',{p:1},{at:{track:0}}),Doc.errors.at(-1));
  assert.equal(M.song.tracks[0].kit[0].ops[0].type,'FM4');
});

test('jam: a peer can replay a family change',async()=>{
  await init(3);
  const channel=global.BroadcastChannel;
  /** @type {object[]} */
  const sent=[];
  Reflect.set(globalThis,'BroadcastChannel',class { postMessage(/** @type {object} */ msg){sent.push(JSON.parse(JSON.stringify(msg)));} close(){} });
  const before=O.clone(M.song);
  try {
    A.jam.join();
    assert(Doc.dispatch([O.replaceSound(['tracks',1,'patch'],M.patch({ops:[M.op({type:'SAMPLE'})]}))]));
    const msg=sent.at(-1);
    assert(Doc.undo());
    const undo=sent.at(-1);
    assert(Doc.redo());
    const redo=sent.at(-1);
    A.jam.leave();
    assert(Doc.load(before));
    A.jam.receive({...msg,from:'peer'});
    assert.equal(M.song.tracks[1].patch.ops[0].type,'SAMPLE');
    A.jam.receive({...undo,from:'peer'});
    assert.deepEqual(M.song.tracks[1].patch,before.tracks[1].patch);
    A.jam.receive({...redo,from:'peer'});
    assert.equal(M.song.tracks[1].patch.ops[0].type,'SAMPLE');
  } finally {A.jam.leave();global.BroadcastChannel=channel;}
});

test('looplab: only the four playback gains reach 150 percent',()=>{
  const x=M.insert({type:'LOOPLAB'});
  for(const k of [5,17,29,41]) x.p[k]=150;
  assert.deepEqual(S.check(S.insert,x),[]);
  x.p[5]=151;assert(S.check(S.insert,x).length);
  x.p[5]=149;x.p[4]=101;assert(S.check(S.insert,x).length);
  x.p[4]=100;x.type='DELAYLAB';assert(S.check(S.insert,x).length);
});

test('looplab: a deck gain cannot move onto feedback or a different insert',async()=>{
  await init(3);
  const s=O.clone(M.song), at=['tracks',1,'inserts',0];
  s.tracks[1].inserts=[M.insert({type:'LOOPLAB'})];
  assert(Doc.load(s));
  assert(Doc.dispatch([O.set([...at,'p',5],149)]));
  assert.equal(Doc.dispatch([O.move([...at,'p'],5,1,4)]),false);
  assert.equal(Doc.dispatch([O.set([...at,'type'],'DELAYLAB')]),false);
});

test('picker: a full Room can exchange an exclusive body, but not a shared one',async()=>{
  await init(3);
  await choose('room:cello');
  const song=O.clone(M.song), room=song.tracks[T.stands.room(song)].host.state;
  while(room.things.length<T.MOST){
    const slot=room.things.length;
    room.things.push({...room.things[0],slot});
  }
  assert(Doc.load(song));
  assert.equal(T.stands.read(M.song).things.length,T.MOST);
  await choose('room:trumpet');
  assert.equal(T.stands.read(M.song).things.length,T.MOST);
  const shared=O.clone(M.song);
  shared.tracks[2].host=O.clone(shared.tracks[1].host);
  assert(Doc.load(shared));
  const before=O.clone(M.song);
  assert.equal(await C.exec('track.instrument',choice('room:cello')),false);
  assert.deepEqual(M.song,before);
});

test('plugin: legacy slot zero without a role follows the engine instrument',()=>{
  const song={tracks:[{extPlugins:[{slot:0}],inserts:[{ext:{}}]}]};
  for(const param of ['plugin:0:15','plugin:inst:15']){
    assert.deepEqual(Auto.goes(song,{target:{track:0,param}})?.path,['tracks',0,'extPlugins',0,'params','15']);
  }
});

test('jam: send just the whole patch for load, undo and redo beside a local sampler',async()=>{
  await init(3);
  const s=O.clone(M.song);
  s.tracks[2].patch.sampler={regions:[{sample:12345}]};
  assert(Doc.load(s));
  const channel=global.BroadcastChannel;
  /** @type {object[]} */
  const sent=[];
  Reflect.set(globalThis,'BroadcastChannel',class { postMessage(/** @type {object} */ msg){sent.push(JSON.parse(JSON.stringify(msg)));} close(){} });
  try {
    A.jam.join();
    sent.length=0;
    const path=['tracks',1,'patch'],patch=M.patch({ops:[M.op({type:'SAMPLE'})]});
    assert(Doc.dispatch([O.replaceSound(path,patch)]));
    assert(Doc.undo());
    assert(Doc.redo());
    assert.deepEqual(sent.map(m=>Reflect.get(m,'ops')), [patch,s.tracks[1].patch,patch].map(p=>[O.set(path,p)]));
    A.jam.leave();
    s.tracks[1].clips=[{media:7}];
    assert(Doc.load(s));
    assert(Doc.dispatch([O.set(['bpm'],105)]));
    for(const [i,msg] of sent.slice(0,3).entries()){
      A.jam.receive({...msg,from:'peer'});
      assert.deepEqual(M.song.tracks[1].patch,i===1?s.tracks[1].patch:patch);
      assert.deepEqual(M.song.tracks[1].clips,[{media:7}]);
      assert.equal(Doc.history.length,1);
    }
    assert(Doc.undo());
  } finally { A.jam.leave();global.BroadcastChannel=channel; }
});

let peerSeq=0;
test('jam: sync and edits preserve recordings and both undo branches',async()=>{
  await init(3);
  const song=O.clone(M.song);
  song.tracks[1].clips=[{media:4}];
  assert(Doc.load(song));
  assert(Doc.dispatch([O.set(['bpm'],100)]));
  assert(Doc.dispatch([O.set(['bpm'],101)]));
  assert(Doc.undo());
  const before=M.song;
  const empty=O.clone(before);
  empty.tracks[1].clips=[];
  for(const msg of [
    {t:'snapshot',song:empty},
    ...[O.set([],empty),O.set(['tracks',1,'clips'],[]),O.remove(['tracks',1,'clips'],0),
      O.splice(['tracks'],1,1,[empty.tracks[1]])].map(op=>({t:'ops',ops:[op]}))
  ]){
    A.jam.receive({...msg,from:'guest',seq:++peerSeq});
    assert.equal(M.song===before,true);
  }
  A.jam.receive({from:'guest',seq:++peerSeq,t:'snapshot',song:{...before,name:'SYNC'}});
  assert.equal(M.song.name,'SYNC');
  assert.equal(Doc.history.length,1);
  assert.equal(Doc.future.length,1);
  assert(Doc.redo());
});

test('jam: no load authority for retired, partial or invalid changes',async()=>{
  await init(3);
  const before=M.song;
  const path=['tracks',1,'patch'];
  for(const op of [
    O.set(path,M.patch({ops:[M.op({type:'FM4'})]})),
    O.set([...path,'ops',0,'type'],'SAMPLE'),
    O.set(path,{ops:[{type:'SAMPLE'}]}),
    O.set(['tracks',1,'inserts'],[{type:'FUZZLAB',p:[-50]}])
  ]){
    A.jam.receive({from:'guest',seq:++peerSeq,t:'ops',ops:[O.set(['bpm'],99),{...op,load:true,replaceSound:true}]});
    assert.equal(M.song===before,true);
    A.jam.receive({from:'guest',seq:++peerSeq,t:'snapshot',song:O.apply(before,op)});
    assert.equal(M.song===before,true);
  }
});

test('jam: a sampler recording stays local while a pad changes family',async()=>{
  await init(3);
  const song=O.clone(M.song);
  song.tracks[2].patch.sampler={regions:[{sample:12345}]};
  assert(Doc.load(song));
  const before=M.song;
  const pad=M.patch({ops:[M.op({type:'SAMPLE'})]});
  A.jam.receive({from:'guest',seq:++peerSeq,t:'ops',ops:[O.set(['tracks',2,'patch'],pad)]});
  assert.equal(M.song===before,true);
  const path=['tracks',0,'kit',0];
  A.jam.receive({from:'guest',seq:++peerSeq,t:'ops',ops:[O.set(path,pad)]});
  assert.deepEqual(O.get(M.song,path),pad);
  assert.deepEqual(M.song.tracks[2].patch.sampler,before.tracks[2].patch.sampler);
});

test('jam: a peer orders edits and sync together, starting anew on rejoin',async()=>{
  await init(3);
  const from='ordered', ops=[O.set(['bpm'],90)];
  A.jam.receive({from,t:'ops',seq:2,ops:[O.set(['bpm'],140)]});
  for(const seq of [1,2,2.5,Number.MAX_SAFE_INTEGER+1,undefined]) {
    A.jam.receive({from,t:'ops',seq,ops});
    assert.equal(M.song.bpm,140,String(seq));
  }
  A.jam.receive({from,t:'snapshot',seq:1,song:{...M.song,bpm:91}});
  assert.equal(M.song.bpm,140);
  A.jam.receive({from:'other',t:'snapshot',seq:1,song:{...M.song,bpm:92}});
  assert.equal(M.song.bpm,92);
  A.jam.receive({from,t:'bye'});
  A.jam.receive({from,t:'hello'});
  A.jam.receive({from,t:'ops',seq:1,ops});
  assert.equal(M.song.bpm,90);
});

test('jam: UTF-8 byte and op limits apply before dispatch',async()=>{
  await init(3);
  const from='large', op=O.set(['bpm'],90), before=M.song;
  A.jam.receive({from,t:'ops',seq:1,ops:[op],padding:'€'.repeat(350000)});
  assert.equal(M.song===before,true);
  A.jam.receive({from,t:'ops',seq:2,ops:Array(1025).fill(op)});
  assert.equal(M.song===before,true);
});

test('jam: judge the resulting song, including nested unit sounds and Lab wiring',async()=>{
  await init(3);
  const before=M.song, from='rack';
  let seq=0;
  const cycle=[...Array(60).fill(0),1,65,0,1,64,0];
  const row=(/** @type {number[]} */ p)=>O.set(['tracks',1,'inserts'],[{type:'FUZZLAB',p}]);
  const sample=M.patch({ops:[M.op({type:'SAMPLE',sample:99999})]});
  const units=(/** @type {object} */ patch)=>O.set(['tracks',1,'units'],{a:{patch}});
  for(const op of [row(cycle),row(Array(37).fill(100)),O.set(['tracks',1,'patch'],sample),
    units(sample),units(M.patch({ops:[M.op({type:'FM4'})]})),units(M.patch({opLinks:[[0,1,1,50]]})),
    units(M.patch({ops:[M.op({type:'OSC',wave:8})]})),units(M.patch({sampler:{regions:[{sample:99999}]}}))]){
    A.jam.receive({from,t:'ops',seq:++seq,ops:[O.set(['bpm'],99),op]});
    assert.equal(M.song===before,true,JSON.stringify(op).slice(0,100));
    A.jam.receive({from,t:'snapshot',seq:++seq,song:O.apply(before,op)});
    assert.equal(M.song===before,true);
  }
  A.jam.receive({from,t:'ops',seq:++seq,ops:[row(cycle),O.set(['tracks',1,'inserts',0,'p',63],0)]});
  assert.equal(M.song.tracks[1].inserts[0]?.p[60],1);
});

for(const key of ['freeClips','extPlugins']) test('jam: preserve '+key+' media on edit and sync',async()=>{
  await init(3);
  const song=O.clone(M.song);
  song.tracks[1][key]=key==='freeClips'?[{start:0,dur:1,media:7}]:[{slot:0,isInstrument:1,frozenMediaId:7}];
  assert.ok(Doc.load(song));
  const before=M.song, op=O.set(['tracks',1,key],[]);
  A.jam.receive({from:key,t:'ops',seq:1,ops:[op]});
  assert.equal(M.song===before,true);
  A.jam.receive({from:key,t:'snapshot',seq:2,song:O.apply(before,op)});
  assert.equal(M.song===before,true);
});

for(const redo of [false,true]) test('jam: refused '+(redo?'redo':'undo')+' stays available',async()=>{
  await init(3);
  assert(Doc.dispatch([O.set(['bpm'],100)]));
  if(redo) assert(Doc.undo());
  const stack=redo?Doc.future:Doc.history, top=stack.at(-1);
  A.jam.receive({from:'overlap'+redo,t:'ops',seq:1,ops:[O.set(['bpm'],101)]});
  assert.equal(M.song.bpm,101);
  assert.equal(redo?Doc.redo():Doc.undo(),null);
  assert.equal(stack.at(-1)===top,true);
});

test('jam: a later session can restart, and the old one stays closed',async()=>{
  await init(3);
  const from='returning';
  const send=(/** @type {number} */ session,/** @type {number} */ seq,/** @type {number} */ bpm)=>
    A.jam.receive({from,session,t:'ops',seq,ops:[O.set(['bpm'],bpm)]});
  send(10,5,101);
  A.jam.receive({from,t:'hello',session:10});
  send(10,1,99);
  assert.equal(M.song.bpm,101);
  send(11,1,102);
  assert.equal(M.song.bpm,102);
  send(10,6,90);
  assert.equal(M.song.bpm,102);
});

test('jam: numeric samples are local only when missing or recorded here',async()=>{
  await init(3);
  const before=M.song, path=['tracks',1,'patch'];
  const sound=(/** @type {number} */ sample)=>M.patch({ops:[M.op({type:'SAMPLE',sample})]});
  const local=M.samples.length;
  M.samples.push({...M.samples[0],user:true});
  try {
    const L=Reflect.get(globalThis,'S88L');
    assert.equal(L.hasMappedSamples({units:{p:{patch:sound(local)}}}),true);
    assert.equal(L.hasMappedSamples({units:{p:{patch:sound(0)}}}),false);
    A.jam.receive({from:'bank',seq:1,t:'ops',ops:[O.set(path,sound(local))]});
    assert.equal(M.song===before,true);
    A.jam.receive({from:'bank',seq:2,t:'ops',ops:[O.set(path,sound(0))]});
    assert.deepEqual(O.get(M.song,path),sound(0));
  } finally { M.samples.pop(); }
});

test('jam: a refused undo or redo, asked again, gives way to the step before it',async()=>{
  await init(3);
  assert(Doc.dispatch([O.set(['tracks',0,'pan'],10)]));
  assert(Doc.dispatch([O.set(['tracks',1,'pan'],20)]));
  A.jam.receive({from:'aside',t:'ops',seq:1,ops:[O.set(['tracks',1,'pan'],30)]});
  assert.equal(Doc.undo(),null);
  assert.equal(Doc.history.length,2);
  assert(Doc.undo());
  assert.notEqual(M.song.tracks[0].pan,10);
  assert.equal(M.song.tracks[1].pan,30);
});
test('jam: a step that moves the places of others is not put aside',async()=>{
  await init(3);
  assert(Doc.dispatch([O.set(['tracks',2,'pan'],10)]));
  assert(Doc.dispatch([O.insert(['tracks'],0,O.clone(M.song.tracks[1]))]));
  A.jam.receive({from:'places',t:'ops',seq:1,ops:[O.set(['tracks',0,'pan'],30)]});
  for(let n=0;n<3;++n) assert.equal(Doc.undo(),null);
  assert.equal(Doc.history.length,2);
  assert.equal(M.song.tracks[3].pan,10);
});
test('a song with a private retired voice opens with an undo step, and its copies are kept',async()=>{
  await init(3);
  const first=O.clone(M.song), song=O.clone(first), {patch}=song.tracks[1];
  patch.name='My own four';
  patch.ops[0]=M.op({type:'FM4',fm:M.op({type:'FM4'}).fm.map((/** @type {number} */ v,/** @type {number} */ i)=>v+i%3)});
  assert(Doc.load(song,{undoable:true}),Doc.errors.at(-1));
  assert(await C.exec('track.duplicate',{t:1})!==false);
  assert(Doc.load(first,{undoable:true}));
  assert(Doc.undo());
  assert.equal(M.song.tracks[1].patch.name,'My own four');
});
test('jam: a track, a unit or a kept sound without its patch is refused',async()=>{
  await init(3);
  const before=M.song, bare=O.clone(before.tracks[1]);
  delete bare.patch;
  for(const op of [O.insert(['tracks'],2,bare),O.set(['tracks',1,'units'],{u1:{mode:0}}),O.set(['tracks',1,'sounds'],[{name:'Empty'}])]) {
    A.jam.receive({from:'bare',t:'ops',seq:1,ops:[op]});
    A.jam.receive({from:'bare',t:'snapshot',seq:2,song:O.apply(before,op)});
    assert.equal(M.song===before,true);
  }
});

test('jam: a step put aside does not lose what it used, and a new edit starts anew',async()=>{
  await init(3);
  const design=O.set(['micro'],[{name:'MINE'}]);
  assert(Doc.dispatch([design]),Doc.errors.at(-1));
  assert(Doc.dispatch([O.set(['tracks',1,'pan'],20)]));
  A.jam.receive({from:'used',t:'ops',seq:1,ops:[O.set(['tracks',1,'pan'],30)]});
  assert.equal(Doc.undo(),null);
  assert.equal(Doc.undo(),null);
  assert.equal(M.song.micro?.length,1);
  assert(Doc.dispatch([O.set(['tracks',1,'pan'],40)]));
  A.jam.receive({from:'used',t:'ops',seq:2,ops:[O.set(['tracks',1,'pan'],50)]});
  const n=Doc.history.length;
  assert.equal(Doc.undo(),null);
  assert.equal(Doc.history.length,n);
});
test('jam: drums without a patch do not become a track without a sound',async()=>{
  await init(3);
  const drums=O.clone(M.song.tracks[0]);
  drums.mode=3;
  delete drums.patch;
  const n=M.song.tracks.length;
  A.jam.receive({from:'drums',t:'ops',seq:1,ops:[O.insert(['tracks'],n,drums)]});
  if(M.song.tracks.length===n) return;
  const before=M.song;
  A.jam.receive({from:'drums',t:'ops',seq:2,ops:[O.set(['tracks',n,'mode'],0)]});
  assert.equal(M.song===before,true);
});

test('jam: a step put aside keeps only what was there before it',async()=>{
  await init(3);
  assert(Doc.dispatch([O.set(['tracks',0,'pan'],10)]));
  assert(Doc.dispatch([O.set(['tracks',1,'pan'],20)]));
  A.jam.receive({from:'later',t:'ops',seq:1,ops:[O.set(['tracks',1,'pan'],30)]});
  assert.equal(Doc.undo(),null);
  // what no undo step remembers does not start the question again
  assert(Doc.dispatch([O.set(['tracks',2,'pan'],5)],{history:false}));
  assert(Doc.undo());
  assert.equal(M.song.tracks[0].pan,0);
  assert(Doc.dispatch([O.set(['micro'],[{name:'MINE'}])]),Doc.errors.at(-1));
  assert(Doc.undo());
  assert.equal(M.song.micro?.length||0,0);
  assert(Doc.redo());
  assert.equal(M.song.micro?.length,1);
});
test('jam: the only step, refused twice, is still there',async()=>{
  await init(3);
  assert(Doc.dispatch([O.set(['tracks',1,'pan'],20)]));
  A.jam.receive({from:'only',t:'ops',seq:1,ops:[O.set(['tracks',1,'pan'],30)]});
  assert.equal(Doc.undo(),null);
  assert.equal(Doc.undo(),null);
  assert.equal(Doc.history.length,1);
});
test('the modules of a rack can be changed without a sound of their own',async()=>{
  await init(3);
  const song=O.clone(M.song), check=(/** @type {string} */ id)=>{
    song.tracks[1].units={[id]:{mode:0,shuffle:0}};
    return S.checkOp(song,O.set(['tracks',1,'units',id,'shuffle'],12));
  };
  assert.deepEqual([...check('rack')],[]);
  assert.notEqual(check('n1').length,0);
});
