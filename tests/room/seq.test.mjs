// Trace the same rays, gestures, edits and engine messages as a mounted Room.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import '../synth-look-data.mjs';
import { M, C, Doc, A, O, Hosts, init, mountRack } from '../hosts-kit.mjs';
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
const event = {button:0,pointerId:3,pointerType:'touch',type:'pointerup',preventDefault(){}};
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
  for (const n of [7,16,24,32,64,96,127,256,511,512]) {
    const out = await play(n,Math.ceil(ref.L.length/n)*n/48000);
    for (const channel of ['L','R']) {
      const bytes = Buffer.from(ref[channel].buffer);
      assert(Buffer.from(out[channel].buffer,0,bytes.length).equals(bytes),channel+' at '+n);
    }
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

test('removing a playing source releases every destination',async()=>{
  await band();
  run('seq.add',{kind:'stepseq',to:0});
  run('seq.plug',{from:5,to:1});
  const t = thing(5).seq.track;
  note(t,67);
  const e = await engine();
  const load = () => assert(e.call('setSong',JSON.stringify(Hosts.expand(M.song,false))));
  load();
  e.call('play');
  e.render(.05);
  assert.deepEqual(e.status().heldNotes.slice(1,3),[[67],[67]]);
  run('track.remove',{t});
  load();
  e.render(.4);
  assert.deepEqual(e.status().heldNotes.slice(1,3),[[],[]]);
});

test('leaving the instrument restores its own score, and taking it removes the track',async()=>{
  await band();
  note(1,57);
  run('stand.leave',{t:1});
  assert.deepEqual((await play()).heldNotes[1],[57]);
  assert(!T.seq.unplugged(M.song,1));
  Doc.undo();
  const count = M.song.tracks.length;
  run('room.take',{slot:0});
  assert.equal(M.song.tracks.length, count - 1);
  Doc.undo();
  assert.equal(M.song.tracks.length, count);
});

test('spring delays odd steps by half the divided period',async()=>{
  await band();
  run('room.add',{kind:'mainspring',x:350,y:0});
  run('room.set',{slot:5,key:'TICK',value:0});
  run('seq.plug',{from:5,to:4,kind:'clock'});
  run('drum.hit',{s:1,pad:0,on:true},null,{track:0});
  for (const value of [2,3]) {
    run('seq.set',{slot:4,key:'divDen',value});
    const onset = async beat => {
      run('room.set',{slot:5,key:'BEAT',value:beat});
      const out = await play(128,.85);
      assert(out.first>0);
      return Math.round(out.first*48000);
    };
    const delay = await onset(100) - await onset(0);
    assert.equal(delay,Math.round(48000*value*.5*15/M.song.bpm));
  }
});

test('a five-step pad lights step one at tick sixteen',async()=>{
  await band();
  run('drum.length',{pad:0,value:5},null,{track:0});
  run('drum.hit',{s:1,pad:0,on:true},null,{track:0});
  const status = await play(128,16.3*15/M.song.bpm);
  assert.equal(status.playPass[0],1);
  assert.equal(status.playStep[0],0);
  assert.equal(status.stepHits[0],1);
  const old = [M.status,M.playSteps,A.playing];
  try {
    M.status=status; M.playSteps=status.playStep; A.playing=()=>true;
    const lit = S.panel(thing(4)).controls.filter(q=>q.cell && q.hot());
    assert.deepEqual(lit.map(q=>[q.pad,q.s]),[[0,1]]);
  } finally { [M.status,M.playSteps,A.playing]=old; }
});

test('a cable yields to pan, pinch and orbit, and unplugs on release',async()=>{
  await band();
  const xy = [300,300], world = (t,p)=>[p[0],p[2],1];
  const hand = leads.make({table,run,say:noop,paint:noop,
    stand:{world,patch:noop,leadAt:()=>0},room:{at:p=>p}});
  const mouse = {...event,pointerType:'mouse',detail:0};
  const right = {...mouse,button:2};
  const down = (ev,at=xy,other=false) => hand.begin({...ev,type:'pointerdown'},at,other);
  const jack = world(thing(3),leads.sockets(thing(3))[2].pos);
  assert(!down(right,jack));
  for (const ev of [right,event]) {
    assert(!down(ev));
    assert(!hand.move(ev,[322,300]));
    hand.end(ev);
    assert.equal(table().cables.length,2);
  }
  down(event);
  down({...event,pointerId:4},xy,true);
  hand.end(event);
  assert.equal(table().cables.length,2);
  down(event);
  assert.equal(table().cables.length,2);
  hand.end(event);
  assert.equal(table().cables.length,1);
  down(mouse); hand.end(mouse);
  assert.equal(table().cables.length,1);
  down(mouse); hand.end(mouse);
  assert(!table().cables);
  Doc.undo();
  down(right); hand.end(right);
  assert(!table().cables);
});

test('take retires only the automatic pattern track, undo restores it',async()=>{
  await band();
  const n = M.song.tracks.length;
  run('seq.add',{kind:'stepseq',to:0});
  note(n,65);
  const before = JSON.stringify(M.song);
  run('room.take',{slot:5});
  assert.equal(M.song.tracks.length,n);
  Doc.undo();
  assert.equal(JSON.stringify(M.song),before);
  run('room.take',{slot:3});
  assert.equal(M.song.tracks.length,n+1);
});

test('every phone control has a full square on its bank',async()=>{
  await band();
  const px = (390-32)/31.6;
  const room = {state:{w:390,h:844}};
  const ray = (x,z)=>({from:S.point(x,z,100.5),dir:[0,-Math.cos(S.roll),-Math.sin(S.roll)]});
  for (const slot of [3,4]) {
    const o = thing(slot), keep = {};
    const full = S.panel(o).controls;
    assert(!full.some(q=>q.bank!=null));
    for (const key of ['page',slot===3?'rowMode':'pad'])
      assert.equal(full.filter(q=>q.args.key===key).length,1);
    for (const bank of [0,1]) {
      S.banks.set(slot,bank);
      S.look(o.kind).draw({room,in:(o,f)=>f(),part:noop},{...o,keep,px});
      const keys = keep.body.lies.controls;
      assert.equal(keys.filter(q=>q.cell).length,slot===3?8:64);
      assert.equal(keys.filter(q=>q.bank===1-bank).length,1);
      for (const q of keys) {
        const x = 195+(q.x-(bank?16:-16))*px;
        assert(x>=22 && x<=368,q.key);
        for (const dx of [-22,22]) for (const dz of [-22,22]) {
          const hit = D.under(o,ray(q.x+dx/px,q.z+dz/px),true,px*100);
          assert.equal(hit?.p?.key,q.key);
        }
      }
    }
    S.banks.delete(slot);
  }
});

test('the cord leaves each sloped jack squarely and hangs between them',async()=>{
  await band();
  run('seq.plug',{from:3,to:4,kind:'clock'});
  const out = (o,[x,y,z])=>[o.slot*100+x,y,z];
  let pts;
  leads.lines(table(),out,null,(i,p,c,light,kind)=>{ if (kind==='clock') pts=p; });
  const check = ([a,b])=>{
    assert.equal(a[0],b[0]);
    assert(Math.abs(Math.atan2(b[2]-a[2],b[1]-a[1])-S.roll)<1e-6);
  };
  check(pts);
  check(pts.slice().reverse());
  assert(pts[pts.length>>1][1]<Math.min(pts[0][1],pts.at(-1)[1]));
});

test('a removed destination cannot hold a note on a new last track',async()=>{
  await band();
  note(1,67);
  // A blank OFF patch would kill the voice as soon as it renders.
  const t = M.song.tracks.length;
  const add = () => {
    run('track.add',{});
    assert(Doc.dispatch([O.set(['tracks',t,'patch'],M.song.tracks[2].patch)]));
  };
  add();
  const destSlot = A.standOf(t)?.slot;
  assert(destSlot >= 0, 'new track is seated automatically in the Room');
  run('seq.plug',{from:3,to:destSlot});
  const e = await engine();
  function hear(start=false) {
    assert(e.call('setSong',JSON.stringify(Hosts.expand(M.song,false))));
    if (start) e.call('play');
    e.render(.02);
    return e.status().heldNotes;
  }
  assert.deepEqual(hear(true)[t],[67]);
  run('track.remove',{t});
  hear();
  add();
  const held = hear();
  assert.deepEqual(held[t],[]);
  assert.deepEqual(held[1],[67]);
});

for (const [id,args] of [['stand.leave',{t:1}],['stand.by',{slot:0}],
  ['stand.put',{t:1,kind:'speaker'}]]) {
  test(id+' vacates the last target and one undo restores the patch',async()=>{
    await band();
    note(1,57);
    const before = JSON.stringify(M.song);
    run(id,args);
    assert.equal(thing(3).seq.track,-1);
    assert(!thing(0).patched);
    assert(!table().cables.some(c=>c[0]===3));
    assert(!T.seq.unplugged(M.song,1));
    assert.deepEqual((await play()).heldNotes[1],[57]);
    Doc.undo();
    assert.equal(JSON.stringify(M.song),before);
  });
}

for (const [id,args] of [['room.take',{slot:1}],['stand.leave',{t:2}],
  ['track.remove',{t:2}],['seq.unplug',{from:3,to:1}]]) {
  test(id+' removes the last fan-out target after the first instrument is gone',async()=>{
    await band();
    note(1,57);
    run('seq.plug',{from:3,to:1});
    run('seq.plug',{from:3,to:4,kind:'clock'});
    run('stand.leave',{t:1});
    assert.equal(thing(3).seq.track,1);
    assert.deepEqual((await play()).heldNotes[2],[57]);
    const before = JSON.stringify(M.song);
    run(id,args);
    assert.equal(thing(3).seq.track,-1);
    assert.deepEqual(table().cables.filter(c=>c[0]===3),[[3,0,4,0,'clock']]);
    assert.deepEqual((await play()).heldNotes[1],[57]);
    Doc.undo();
    assert.equal(JSON.stringify(M.song),before);
  });
}

test('overlapping phone targets choose the nearest step on either axis',async()=>{
  await band();
  const px = 7.5, room = {state:{w:360,h:800}};
  for (const slot of [3,4]) {
    const o = thing(slot);
    S.look(o.kind).draw({room,in:(o,f)=>f(),part:noop},{...o,keep:{},px});
    const z = slot===3 ? 12.6 : -8.5;
    const ray = {from:S.point(-27.5,z,100.5),dir:[0,-Math.cos(S.roll),-Math.sin(S.roll)]};
    const q = D.under(o,ray,true,100*px).p;
    assert.equal(q.s,1);
    if (slot===4) assert.equal(q.pad,1);
  }
});

for (const pointerType of ['mouse','touch']) {
  test(pointerType+' presses the step over a clock cable and unplugs the exposed span',async()=>{
    await init(2);
    for (const name of ['throw-hand','things/stepseq/look','things/mainspring/look'])
      need('../../ui/table/'+name+'.js');
    run('seq.add',{kind:'stepseq',track:1,x:0,y:0});
    run('room.add',{kind:'mainspring',x:-68,y:60});
    run('seq.plug',{from:1,to:0,kind:'clock'});
    // Look straight down. The midpoint hangs below the second step.
    let scene, points;
    const room = {
      state:{w:1440,h:900,unit:1200,view:{d:100,yaw:0}},
      at:([x,h,z])=>[x*12,z*12,200-h],
      ray:(x,y)=>({from:[x/12,200,y/12],dir:[0,-1,0]}),
      eye:()=>[0,200,0],mesh:m=>({...m,drop:noop}),film:()=>({put:noop}),
      guests:g=>{scene=g;},pick:noop,held:noop
    };
    const stand = window.S88TableStand.make(room,T);
    stand.table(table());
    scene.solids(0,0,()=>false);
    leads.lines(table(),stand.world,null,(i,pts)=>{points=pts;});
    const mid = points[points.length>>1];
    assert(mid[1]<78);
    const o = {room,stand,table,run,say:noop,choose:noop,paint:noop,says:noop,linger:noop};
    const panel = window.S88RoomHand.make(o), cables = leads.make(o);
    function press(p) {
      const xy = room.at(p), ev = {...event,pointerType};
      const down = {...ev,type:'pointerdown'};
      if (!cables.begin(down,xy) && !cables.watching(ev.pointerId)) panel.begin(down,xy);
      if (!cables.end(ev,xy)) panel.end(ev);
    }
    press(mid);
    assert.equal(table().cables?.length,1);
    assert.deepEqual(notes(1).map(n=>n.s),[1]);
    const exposed = points.find(([x])=>x>-53);
    press(exposed);
    if (pointerType==='mouse') press(exposed);
    assert(!table().cables);
  });
}
