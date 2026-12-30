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
