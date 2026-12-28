// Trace the same rays, gestures, edits and engine messages as a mounted Room.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import '../synth-look-data.mjs';
import { M, C, Doc, A, Hosts, init, mountRack } from '../hosts-kit.mjs';
import { engine } from './sound.mjs';

window.S88Plain ||= {};
const need = createRequire(import.meta.url);
for (const name of ['synth-panel','synth-look-console','desk','seq','synth-hand','cables'])
  need('../../ui/room/'+name+'.js');
const { S88Tabletop:T, S88RoomDesk:D, S88RoomSeq:S, S88RoomCables:leads } = window;
const table = () => A.tabletop(), thing = slot => T.at(table(),slot);
const run = (id,args,merge,at) => {
  assert(C.exec(id,args,{merge,at}),id+' '+JSON.stringify(args)+' '+C.whyNot(id,args));
  return true;
};
const note = (track,n,s=0) => run('note.add',{notes:[{s,n}]},null,{track});
const notes = t => M.song.tracks[t].patterns[0].notes;
const event = {pointerId:3,pointerType:'touch',type:'pointerup',preventDefault(){}};
const noop = () => {};
async function band() {
  await init(3);
  for (const t of [1,2,0]) run('stand.put',{t,kind:'speaker'});
  run('seq.add',{kind:'stepseq',to:0});
  run('seq.add',{kind:'drumgrid',to:2});
}
async function play(size=128,secs=.08) {
  const e = await engine(size);
  assert(e.call('setSong',JSON.stringify(Hosts.expand(M.song,false))));
  e.call('play');
  return {...e.render(secs,true),...e.status()};
}
test('both panels edit the actual pattern, including a paint gesture in one undo',async()=>{
  await band();
  const px = (390-32)/32, ray = (x,z) => ({from:S.point(x,z,100.5),dir:[0,-Math.cos(.32),-Math.sin(.32)]});
  let slot;
  const hand = window.S88RoomHand.make({table,run,choose:noop,paint:noop,says:noop,linger:noop,
    stand:{line:(k,x,y)=>k===slot ? ray(x/px,y/px) : null},
    room:{state:{unit:100*px},pick:noop,held:noop}});
  const draw = () => S.look(thing(slot).kind).draw({in:(o,f)=>f(),part:noop},{...thing(slot),keep:{},px});
  const drag = (x,z,...moves) => {
    draw();
    assert(hand.begin(event,[x*px,z*px]));
    for (const [a,b] of moves) hand.move(event,[a*px,b*px]);
    hand.end(event);
  };
  for (slot of [3,4]) {
    draw();
    const cells = D.laid.get(slot).body.lies.controls.filter(q=>q.cell);
    assert.equal(cells.length,slot===3 ? 16 : 128);
    for (const q of cells) for (const dx of [-22,22]) for (const dz of [-22,22])
      assert.equal(D.under(thing(slot),ray(q.x+dx/px,q.z+dz/px),true,100*px)?.p?.key,q.key);
  }
  slot=3;
  drag(-30,12.6);
  assert.equal(notes(1)[0].n,60);
  drag(-30,-7.3,[-30,-9]);
  assert(notes(1)[0].n>60);
  run('note.edit',{i:0,n:45},null,{track:1});
  assert.equal(S.panel(thing(3)).controls.find(q=>q.x===-30 && q.kind==='knob').value,45);
  drag(-30,12.6);
  assert(!notes(1).length);
  for (const rowMode of [1,2]) {
    run('seq.set',{slot:3,key:'rowMode',value:rowMode});
    drag(-30,1.4,[-30,0],[-30,-1]);
  }
  assert(notes(1)[0].l>1);
  assert.equal(M.song.tracks[1].patterns[0].lanes[0].dst,'RACK 1');
  slot=4;
  drag(-30,-6,[-22,-6],[-10,-6]);
  assert.deepEqual(notes(0).map(n=>n.s),[0,1,2,3,4,5]);
  Doc.undo(); assert(!notes(0).length);
  run('drum.hit',{s:3,pad:2,on:true},null,{track:0});
  assert(S.panel(thing(4)).controls.find(q=>q.cell && q.s===3 && q.pad===2).read());
  drag(-33.45,-2);
  assert(A.padBit(M.song.tracks[0],'padMute',2));
});
test('drag, two taps, keyboard patch and unplug use the same jacks',async()=>{
  await band();
  const world = (t,[x,y,z]) => [t.slot*1000+x*10,z*10,1];
  const socket = (slot,kind='note') => world(thing(slot),leads.sockets(thing(slot)).find(j=>j.kind===kind).pos);
  let framed;
  const hand = leads.make({table,run,say:noop,paint:noop,reveal:()=>true,stand:{world,patch:noop,leadAt:()=>-1},
    room:{at:p=>p,hover:noop,floor:noop,pick:noop,near:pts=>{framed=pts;}}});
  const mouse = {...event,pointerType:'mouse'};
  assert(hand.begin(mouse,socket(3))); hand.move(mouse,socket(1)); hand.end(mouse);
  assert.equal(table().cables.length,3);
  const tap = slot => {assert(hand.begin(event,socket(slot))); hand.end(event);};
  tap(1); assert.equal(table().cables.length,2);
  framed=null; tap(3);
  assert.equal(framed.length,8); // four corners around each eligible instrument
  tap(1); assert.equal(table().cables.length,3);
  const key = key => assert(hand.key({key},thing(3)));
  key('c'); key('Tab'); key('Delete'); assert.equal(table().cables.length,2);
  key('c'); key('Tab'); key('Enter'); assert.equal(table().cables.length,3);
});
test('one scored note plays two instruments, unplug keeps both patterns and silences both',async()=>{
  await band();
  note(1,55); note(2,67);
  run('seq.plug',{from:3,to:1});
  const hit = await play();
  assert.deepEqual(hit.heldNotes.slice(1,3),[[55],[55]]);
  assert(hit.stepHits[1]);
  run('seq.unplug',{from:3,to:0});
  assert.deepEqual((await play()).heldNotes.slice(1,3),[[],[55]]);
  run('seq.unplug',{from:3,to:1});
  const quiet = await play();
  assert.equal(quiet.peak,0);
  assert(!quiet.stepHits?.[1]);
  for (const t of [1,2]) assert(T.seq.unplugged(M.song,t));
  assert.deepEqual([notes(1)[0].n,notes(2)[0].n],[55,67]);
});
test('block boundaries do not change either channel or the lamp report',async()=>{
  await band();
  run('seq.plug',{from:3,to:1});
  run('seq.plug',{from:3,to:4,kind:'clock'});
  for (let i=0;i<16;i+=2) note(1,56+i,i);
  run('drum.hit',{s:2,pad:2,on:true},null,{track:0});
  const ref = await play(128,.96);
  assert(ref.peak>0);
  for (const n of [64,256,512]) {
    const out = await play(n,.96);
    for (const channel of ['L','R']) assert(Buffer.from(out[channel].buffer).equals(Buffer.from(ref[channel].buffer)));
    assert.deepEqual(out.stepHits,ref.stepHits);
    assert.deepEqual(out.playStep,ref.playStep);
  }
});
test('a second machine uses a second hand on the same instrument',async()=>{
  await band();
  run('seq.add',{kind:'stepseq',to:1});
  run('seq.add',{kind:'stepseq',to:1});
  const other = thing(6).seq.track;
  assert(other>3);
  note(2,50); note(other,55);
  assert.equal(Hosts.expand(M.song).tracks[other].playsInto,2);
  assert.deepEqual((await play()).heldNotes[2].sort(),[50,55]);
});
test('a spring drives two clocks, a divider, and the six step gears',async()=>{
  await band();
  run('room.add',{kind:'mainspring',x:350,y:0});
  run('seq.plug',{from:5,to:3,kind:'clock'});
  run('seq.plug',{from:3,to:4,kind:'clock'});
  run('seq.set',{slot:4,key:'divDen',value:2});
  note(1,57,4);
  run('drum.hit',{s:2,pad:2,on:true},null,{track:0});
  for (const n of [64,128,256,512]) {
    const report = await play(n,4.4*15/M.song.bpm);
    assert.deepEqual(report.playStep.slice(0,2),[2,4]);
    assert.equal(report.stepHits[0],4);
    assert(report.stepHits[1]);
  }
  run('room.add',{kind:'stepgears',x:350-9-T.rim(thing(5))-T.rim({kind:'stepgears',set:{}}),y:0});
  for (const [fromPort,period] of [1,2,3,4,5,8].entries()) {
    run('seq.plug',{from:6,fromPort,to:3,kind:'clock'});
    assert(Math.abs(Hosts.expand(M.song).tracks[1].roomSeq.period-period)<1e-5);
  }
});
test('stand.all seats both with cables in one undo and control inputs are independent',async()=>{
  await init(2); await mountRack('walnut',1);
  note(1,55); run('drum.hit',{s:0,pad:0,on:true},null,{track:0});
  const before = JSON.stringify(M.song);
  run('stand.all',{});
  assert.equal(table().cables.length,2);
  const step = table().things.find(t=>t.kind==='stepseq');
  assert.equal(step.seq.track,1);
  assert.equal(table().things.find(t=>t.kind==='drumgrid').seq.track,0);
  Doc.undo(); assert.equal(JSON.stringify(M.song),before);
  Doc.redo();
  for (const toPort of [1,2]) run('seq.plug',{from:step.slot,to:A.standOf(1).slot,kind:'mod',toPort});
  assert.deepEqual(Hosts.expand(M.song).tracks[1].roomCV,[[1,1],[1,2]]);
});
