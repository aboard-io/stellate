import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import '../synth-look-data.mjs';
import {M,C,A,H,Doc,init,clone,engine,peak,Hosts} from '../hosts-kit.mjs';
import {take} from '../banks.mjs';

const need = createRequire(import.meta.url);
window.S88Plain ||= {};
for (const name of ['synth-panel','synth-look-console','desk','seq','synth-hand'])
  need('../../ui/room/'+name+'.js');
need('../../ui/table/things/looper/look.js');
need('../../ui/handwriting-sheet.js');
const {S88RoomDesk:D,S88RoomSeq:S,S88TableStand:{LOOKS}} = window;
const noop = ()=>{};
const px = 9, table = ()=>A.tabletop();
const ray = (x,z)=>({from:S.point(x,z,100.5),dir:[0,-Math.cos(.32),-Math.sin(.32)]});
const ev = {button:0,pointerId:1,pointerType:'touch',type:'pointerup',preventDefault:noop};
const run = (id,args,merge,at)=>C.exec(id,args,{merge,at});

test('four strips, pedal, source and Keep use the Room hand and the song',async()=>{
  await init(2);
  assert(run('room.add',{kind:'looper'}));
  const o = table().things.find(q=>q.kind==='looper');
  assert(!C.when('room.add',{kind:'looper'}));
  const room = {state:{unit:100*px},pick:noop,held:noop};
  const hand = window.S88RoomHand.make({table,run,choose:noop,paint:noop,says:noop,linger:noop,
    stand:{line:(slot,x,z)=>ray(x/px,z/px),goNear:noop},
    room});
  const draw = phone=>{
    Object.assign(room.state,{w:phone?390:1200,h:810});
    return face(o,room);
  };
  for (const b of [0,1]) {
    D.deck(room).banks.set(o.slot,b);
    for (const q of draw(true).controls) {
      assert(q.label && !q.label.includes('deck-'),q.label);
      for (const x of [-22,22]) for (const z of [-22,22])
        assert.equal(D.under(o,ray(q.x+x/px,q.z+z/px),true,px*100,false,room)?.p,q,q.label);
    }
  }
  assert(D.under(o,{from:[0,104,42],dir:[0,-1,0]},true,1000,false,room).p.pedal);
  assert(!hand.begin(ev,[0,0]),'case still moves');
  const hit = async (id,k=0,dy=0)=>{
    const q = draw(false).controls.find(q=>q.command===id &&
      (k===-1 ? q.pedal : !q.pedal && Math.round((q.x+24)/16)===k));
    assert(q,id);
    assert(hand.begin(ev,[q.x*px,q.z*px]),id);
    if (dy) hand.move(ev,[q.x*px,q.z*px+dy]);
    else assert(q.read(),id);
    hand.end(ev);
    await H.tick(4);
  };
  H.replyOverride = cmd=>cmd==='getSong'?H.eng(cmd):undefined;
  let mic = false;
  M.audioInput = async()=>mic;
  H.eng('stop');
  H.engAudio(.04,0);
  await hit('loop.cycle');
  assert(M.looper.inputMissing);
  assert.equal(draw(false).words.filter(w=>w[0]==='No microphone input.').length,1);
  assert.equal(A.loopOf(0).state,'EMPTY');
  await hit('loss.send');
  assert.equal(M.song.tracks[0].lossSends[0],100);
  const length = Doc.history.length;
  await hit('loss.send');
  assert.equal(M.song.tracks[1].lossSends[0],100);
  assert.equal(Doc.history.length,length+1);
  Doc.undo();
  assert.equal(M.song.tracks[0].lossSends[0],100);
  Doc.undo();
  assert(!M.song.loss?.[0]?.on);
  for (let k=0;k<4;k++) {
    await hit('loop.pick',k);
    assert.equal(M.looper.sel,k);
  }
  await hit('loop.pick');
  mic = true;
  await hit('loop.cycle',-1);
  H.engAudio(1.9,.3);
  assert.equal(A.loopOf(0).state,'REC');
  await hit('loop.cycle');
  H.engAudio(.2,0);
  H.engAudio(.2,0);
  assert.equal(A.loopOf(0).state,'PLAY');
  assert(draw(false).lamps.some(q=>q.hot()));
  assert(!M.looper.inputMissing);
  const balance = x=>{
    assert(run('room.move',{slot:o.slot,x,y:0}));
    heard();
    let left = 0, right = 0;
    H.engAudio(.5,0,220,(l,r)=>{
      for (let i=0;i<l.length;i++) {
        left += l[i]*l[i];
        right += r[i]*r[i];
      }
    });
    return (left-right)/(left+right);
  };
  const heard = ()=>{
    // The host expands the Room insert. The default test bridge sends raw tracks.
    H.eng('setSong',[JSON.stringify(window.S88Hosts.expand(M.song,false))]);
    let peak = 0;
    H.engAudio(.45,0,220,l=>{for (const v of l) peak=Math.max(peak,Math.abs(v));});
    return peak;
  };
  assert(heard()>.001);
  assert(Math.abs(balance(-150)-balance(150))>.01,'moving the case changes stereo balance');
  run('track.mute',{t:A.tabletopTrack()});
  heard();
  assert(heard()<.001,'no second copy on master');
  await hit('loop.track');
  assert(heard()>.001,'assigned track bypasses Room');
  run('track.mute',{t:A.tabletopTrack()});
  const edits = Doc.history.length;
  await hit('loop.level',0,12);
  await hit('loop.fade',0,18);
  H.engAudio(.05,0);
  assert.equal(Doc.history.length,edits+2);
  assert(A.loopOf(0).level<100 && A.loopOf(0).fade<100);
  await hit('loop.cycle');
  H.engAudio(.2,.1);
  assert.equal(A.loopOf(0).state,'DUB');
  await hit('loop.cycle');
  H.engAudio(.2,0);
  await hit('loop.undo');
  H.engAudio(.4,0);
  assert(A.loopOf(0).redo);
  await hit('loop.stop');
  H.engAudio(2.1,0);
  assert.equal(A.loopOf(0).state,'STOP');
  const before = Doc.history.length;
  await hit('loop.keep');
  const song = clone(M.song), track = song.tracks.at(-1);
  assert.equal(track.mode,4);
  assert.equal(track.clips.length,1);
  assert.equal(Doc.history.length,before+1);
  await M.refreshTakes();
  const audio = async id=>(await M.audioOut([id]))[0].pcm;
  const pcm = await audio(track.clips[0].media);
  assert(pcm[0].length>1000);
  const back = await H.L.songFromPNG(await H.L.songPNG('FOUR'));
  Doc.undo();
  assert.equal(M.song.tracks.length,song.tracks.length-1);
  Doc.load(back);
  const restored = M.song.tracks.at(-1).clips[0].media;
  assert.deepEqual(await audio(restored),pcm);
  track.clips[0].media = restored;
  const take = M.takes.find(m=>m.id===restored);
  const data = {rate:()=>take.rate,len:()=>take.frames};
  const K = window.S88Clips;
  const span = K.geo(M.song.tracks.at(-1).clips[0],data,K.clock(M.song));
  assert(Math.abs(span.steps-16)<.01,'one bar in Arrange');
  const marks = [], t = M.song.tracks.length-1;
  const host = {openCard:(...args)=>assert.deepEqual(args,[t,'clip'+t+'.0',track.clips[0].at])};
  M.song.tracks.forEach((tr,i)=>window.S88HandSheet.audioLinks(tr,i,
    (key,label,go)=>marks.push({key,label,go}),host));
  assert.equal(marks.length,1);
  assert.equal(marks[0].key,'clip-'+t+'-0');
  marks[0].go();
  assert.deepEqual(M.song.tracks.at(-1).clips,track.clips);
  H.engAudio(.1,0);
  const clearing = Doc.history.length;
  await hit('loop.clear');
  H.engAudio(.1,0);
  assert.equal(A.loopOf(0).state,'EMPTY');
  assert.deepEqual(M.song.tracks.at(-1).clips,track.clips);
  // This harness does not send a document revision acknowledgment.
  A.loopsHeard();
  assert.equal(Doc.history.length,clearing+1);
  Doc.undo();
  assert.equal(M.song.loops[0].k,0);
  Doc.redo();
  H.eng('stop');
  H.engAudio(.05,0);
  M.audioInput = ()=>false;
  // Capture the bass track without asking for input, then mute the source.
  assert(run('note.add',{notes:[{s:0,n:60,l:16}]},null,{track:1}));
  await hit('loss.send',1);
  await hit('loss.send',1);
  await hit('loop.cycle',1);
  H.engAudio(4.4,0);
  assert.equal(A.loopOf(1).state,'PLAY');
  assert.equal(A.loopOf(1).steps,16);
  run('track.mute',{t:1});
  run('track.mute',{t});
  heard();
  assert(heard()>.001,'track recording sounds through the Room');
  run('track.mute',{t:A.tabletopTrack()});
  heard();
  assert(heard()<.001,'no parallel master return');
  run('loss.listen',{k:1,key:'solo'});
  assert(heard()>.001,'the separate solo monitor in Loss Studio is still audible');
  assert.deepEqual(H.errors,[]);
});

async function cabinet() {
  await init(1);
  assert(run('room.add',{kind:'looper'}));
  return clone(Hosts.expand(M.song,false));
}

test('adding to Way out leaves the looper unwired',async()=>{
  await init(1);
  assert(run('room.use',{preset:'first'}));
  assert(table().things.some(o=>o.kind==='out'));
  assert(run('room.add',{kind:'looper'}));
  const {slot} = table().things.find(o=>o.kind==='looper');
  assert(!table().strings.some(q=>q[0]===slot));
});

test('freezing the Room prints neither the live loops nor their sends',async()=>{
  await cabinet();
  const s = {...M.song,loops:[{k:0,media:1,steps:16}],loss:[{on:1}]};
  const print = A.printSource(s,A.tabletopTrack());
  assert(!print.loops?.length && !print.loss?.length);
  assert.equal(s.loops.length,1);
  const frozen = clone(s);
  frozen.tracks[A.tabletopTrack()].freeze={media:42};
  const playback = A.frozenPlayback(frozen);
  assert.equal(playback.loops[0].media,1);
  assert.equal(playback.tracks[A.tabletopTrack()].clips[0].media,42);
  assert.deepEqual(A.freezeRule(frozen,{...frozen,loops:[],loss:[]}),[]);
});

// A short burst after the insert fade-in. Use the same PCM for a track or a loop.
async function render({block=128,live=false,seek=false,loss=false,anti=false,monitor=false,track=false,edit=()=>{}}={}) {
  const s = await cabinet(), room = s.tracks.at(-1);
  const e = await engine(s,false,block,live);
  const pcm = new Float32Array(12000);
  for (let i=2000;i<4000;i++) {
    pcm[2*i]=.25*Math.sin(i*.2);
    pcm[2*i+1]=(anti?-1:1)*pcm[2*i];
  }
  const media = take(e,pcm,{rate:48000,name:'Burst'});
  assert(media>0);
  s.bpm=120;
  s.sections[0].bars=8;
  if (monitor) {
    Object.assign(s.tracks[0],{mode:4,clips:[{media,at:0,lock:0}],lossSends:[100]});
  } else s.loops=[{k:0,media,steps:1,track:track?s.tracks.length-1:-1}];
  if (loss || monitor) s.loss=[{on:1,monitor:+monitor}];
  edit(room,room.inserts[0],s);
  assert(e.call('setSong',JSON.stringify(s)));
  e.call('transport',{mode:'SONG'});
  if (seek) e.call('locate',{bar:3});
  e.call('play');
  const audio = e.stereo(6144/48000);
  if (s.limits?.effects===1) assert(e.call('limits').bypassed>0);
  return audio;
}

test('opposite stereo channels survive the Room pair',async()=>{
  const {l,r} = await render({anti:true});
  assert(peak(l.map((v,i)=>v-r[i]))>.001);
});

test('Loss return timing is independent of host block size',async()=>{
  const offline = await render({loss:true});
  assert(peak(offline.l)>.001);
  for (const block of [64,96,128,512,2048]) {
    const live = await render({block,live:true,loss:true});
    for (const side of ['l','r']) {
      const delta = peak(live[side].map((v,i)=>v-offline[side][i]));
      assert(delta<1e-6,block+' frames, '+side+' differs by '+delta);
    }
  }
});

test('empty monitor follows the Room mute',async()=>{
  const muted = await render({monitor:true,edit:r=>r.mute=1});
  const dry = await render({monitor:true,edit:(r,q,s)=>s.loss=[]});
  assert(peak(dry.l)>.01);
  assert(peak(muted.l.map((v,i)=>v-dry.l[i]))<1e-6);
});

test('a second looper is not a Way in',async()=>{
  const {l} = await render({track:true,edit:(r,q)=>{
    const t = JSON.parse(q.tabletop);
    t.things.push({...t.things[0],slot:1,x:100});
    q.tabletop=JSON.stringify(t);
  }});
  assert(peak(l.subarray(2500))<1e-6);
});

test('only one insert receives the loops',async()=>{
  const tied = (r,q)=>{
    const t = JSON.parse(q.tabletop);
    t.things.push({kind:'in',slot:1,x:-100},{kind:'out',slot:2,x:100});
    t.strings=[[0,0,2,0,100,0],[1,0,2,0,100,0]];
    q.tabletop=JSON.stringify(t);
  };
  const once = await render({edit:tied});
  const twice = await render({edit:(r,q)=>{tied(r,q); r.inserts.push({...q});}});
  assert(peak(once.l)>.01);
  assert(Math.abs(peak(once.l)-peak(twice.l))<1e-5,[peak(once.l),peak(twice.l)].join());
});

test('loops stay audible while the live Room catches up after a seek',async()=>{
  for (const loss of [false,true]) {
    const {l} = await render({live:true,seek:true,loss});
    assert(peak(l.subarray(2000,2600))>.01);
  }
});

test('a skipped Room falls back to master',async()=>{
  for (const edit of [
    (r,q)=>{r.mute=1;q.on=0;},
    (r,q,s)=>{r.mute=1;s.limits={effects:1};s.mix={inserts:[{type:'VERBLAB',on:1,mix:0}]};}
  ]) for (const loss of [false,true]) assert(peak((await render({edit,loss})).l)>.01,edit.toString());
});

const face = (o,room,keep={},scale=px)=>{
  LOOKS.looper.draw({in:(p,f)=>f(),part:noop,room},{...o,keep,px:scale});
  return keep.panel;
};
const view = (w=1200,h=810,scale=px)=>({state:{w,h,unit:100*scale}});
const at = (o,room,x,z)=>window.S88RoomHand.panelAt({things:[o]},
  {line:()=>ray(x,z)},room,[],true)?.q;
const addDeck = async()=>{
  await cabinet();
  return table().things.find(q=>q.kind==='looper');
};

test('top of each slider wins over the padded Out button',async()=>{
  const o = await addDeck(), room = view(390);
  face(o,room);
  assert.equal(at(o,room,-28,-4)?.p?.command,'loop.level');
  assert.equal(at(o,room,-20,-4)?.p?.command,'loop.fade');
});

test('landscape phone can press controls at its fitted scale',async()=>{
  const o = await addDeck(), room = view(844,390,5);
  const panel = face(o,room,{},5);
  for (const q of panel.controls) assert.equal(at(o,room,q.x,q.z)?.p,q,q.label);
});

test('wide view zooms before operating the floor pedal',async()=>{
  const o = await addDeck(), room = view();
  face(o,room);
  assert(D.under(o,{from:[0,104,42],dir:[0,-1,0]},true,100,false,room)?.zoom);
});

test('drawing a second view preserves the first view’s hit map',async()=>{
  const o = await addDeck(), wide = view(), phone = view(390);
  face(o,wide);
  face(o,phone);
  assert.equal(at(o,wide,8,-19)?.p?.loop,2);
  assert.equal(at(o,phone,-4.4,25.95)?.p?.bank,1);
});

test('concurrent Keep taps make one request',async()=>{
  const o = await addDeck(), q = face(o,view()).controls.find(q=>q.command==='loop.keep');
  A.U.track=0;
  let keeps=0;
  const tap = ()=>q.perform((id,...args)=>{
    if (id==='loop.keep') { keeps++; return false; }
    return run(id,...args);
  });
  await Promise.all([tap(),tap()]);
  assert.equal(keeps,1);
});

test('failed Keep restores the redo branch',async()=>{
  const o = await addDeck(), q = face(o,view()).controls.find(q=>q.command==='loop.keep');
  A.U.track=0;
  run('track.mute',{t:0});
  Doc.undo();
  const redo = Doc.future.at(-1), before = M.song.tracks.length;
  assert(redo);
  await q.perform((id,...args)=>id==='loop.keep'?false:run(id,...args));
  assert.equal(M.song.tracks.length,before);
  assert(Doc.future.at(-1)===redo);
});

test('short lengths use steps and armed labels follow the bar flag',async()=>{
  const o = await addDeck(), room=view(390), keep={};
  run('loss.send',{t:0,k:0,value:100});
  run('loss.grid',{k:0});
  const l = A.loopOf(0), was={...l};
  try {
    Object.assign(l,{state:'ARMED',steps:3,armBar:false});
    const words = ()=>face(o,room,keep).words.map(w=>w[0]);
    const first = words();
    l.armBar=true;
    assert.deepEqual([first[1],words()[1]],['3 steps / Next beat','3 steps / Next bar']);
  } finally { Object.assign(l,was); }
});

test('the strip formats track names and translates bank labels',async()=>{
  const o = await addDeck();
  run('loss.send',{t:0,k:0,value:100});
  const {S88Settings:settings,S88L10n:catalog} = window;
  const {nice} = settings, {t} = catalog;
  try {
    settings.nice = ()=>'Formatted';
    catalog.t = (key,args)=>key==='deck-last-pair'?'Last pair':t(key,args);
    const labels = face(o,view(390)).controls.map(q=>q.label);
    assert(labels.includes('Last pair') && labels.some(s=>s.includes('Formatted')));
  } finally { settings.nice=nice; catalog.t=t; }
});

test('the fitted landscape floor pedal steps without zooming',async()=>{
  const o = await addDeck(), room = view(844,390,5);
  face(o,room,{},5);
  const hit = D.under(o,{from:[0,104,42],dir:[0,-1,0]},true,500,false,room);
  assert(hit?.p?.pedal);
});

function tone(e,side=1) {
  const pcm = new Float32Array(12000);
  for (let i=0;i<6000;i++) {
    pcm[2*i] = .05*Math.sin(i*Math.PI/1000);
    pcm[2*i+1] = pcm[2*i]*side;
  }
  return take(e,pcm,{rate:48000,name:'One step'});
}

test('a minute in DUB at full gain never records the return',async()=>{
  await init(2);
  assert(run('stand.all',{}));
  assert(run('room.add',{kind:'looper'}));
  const room = A.tabletopTrack();
  const raw = clone(M.song);
  raw.bpm = 120;
  raw.loss = Array.from({length:3},()=>({on:1}));
  raw.loops = Array.from({length:4},(_,k)=>({
    k,media:1,steps:1,level:200,fade:100,track:k===3?0:-1
  }));
  for (const tr of raw.tracks) {
    tr.level = 200;
    tr.lossSends = [100,100,100,100];
  }
  // Print a standing player in silence. Even the source for its take
  // must have no live deck, regardless of which tracks are soloed.
  for (const t of [0,1,room]) {
    const print = A.printSource(raw,t);
    assert(!print.loops && !print.loss);
  }
  const print = A.printSource(raw,1);
  const writer = await engine(Hosts.expand(print,false));
  writer.call('play');
  const {l,r} = writer.stereo(1);
  assert.equal(peak(l)+peak(r),0);
  raw.tracks[1].freeze = {media:2};
  const s = clone(Hosts.expand(A.frozenPlayback(raw),false));
  assert(s.tracks[0].stands>=0);
  assert(s.tracks[room].inserts[0].tabletop);
  const e = await engine({...s,loops:[]});
  const media = tone(e);
  for (const q of s.loops) q.media = media;
  const pcm = new Float32Array(l.length*2);
  for (let i=0;i<l.length;i++) { pcm[i*2]=l[i]; pcm[i*2+1]=r[i]; }
  s.tracks[1].clips[0].media = take(e,pcm,{rate:48000,name:'Frozen'});
  assert(e.call('setSong',JSON.stringify(s)));
  e.call('play');
  e.play(.25);
  for (let k=0;k<4;k++) assert(e.call('loop',k,'DUB'));
  let low = Infinity, high = 0;
  for (let second=0;second<60;second++) {
    const {l,r} = e.stereo(1);
    const level = Math.max(peak(l),peak(r));
    low = Math.min(low,level);
    high = Math.max(high,level);
    for (const q of e.status().looper.loops) {
      assert.equal(q.state,'DUB');
      assert.equal(q.inputPeak,0);
      assert.equal(q.fade,100);
      assert.equal(q.level,200);
    }
  }
  console.log('60 s DUB, peak range',low,high);
  assert(low>.01 && high-low<.001);
});

test('a new document drops free tempo, monitor, controls and pending takes',async()=>{
  const s = await cabinet(), e = await engine(s);
  e.call('loop',0,'REC');
  e.play(1.7);
  e.call('loop',0,'PLAY');
  e.call('loopSet',0,'level',155);
  e.call('loopSet',0,'fade',33);
  e.call('loopSet',0,'track',0);
  e.call('loopIo',{monitor:1});
  e.call('loopSelect',1);
  e.play(.1);
  e.call('loop',1,'REC');
  e.play(.05);
  const old = e.status();
  assert(old.transport.bpm>140 && old.looper.monitor);
  assert.equal(old.looper.loops[0].state,'PLAY');
  assert.equal(old.looper.loops[1].state,'ARMED');
  // Whole-document edits also use setSong. They must keep the deck.
  assert(e.call('setSong',JSON.stringify(s)));
  e.play(.03);
  assert.equal(e.status().looper.loops[0].state,'PLAY');
  M.looper.inputMissing = true;
  Doc.load({...M.song,bpm:89});
  H.frames(5);
  await H.tick(4);
  const sent = H.calls.findLast(c=>c[0]==='setSong');
  assert.equal(sent[2],1);
  assert(!M.looper.inputMissing);
  assert(e.call('setSong',sent[1],sent[2]));
  e.play(.3);
  const {transport,looper} = e.status();
  assert.equal(transport.bpm,89);
  assert.equal(looper.sel,0);
  assert(!looper.monitor);
  for (const q of looper.loops) {
    assert.equal(q.state,'EMPTY');
    assert.equal(q.pend,null);
    assert.deepEqual([q.frames,q.pos,q.peak,q.media],[0,0,0,0]);
    assert.deepEqual([q.level,q.fade,q.track],[100,100,-1]);
  }
});

test('route changes and level jumps glide on both channels',async()=>{
  const s = await cabinet(), e = await engine(s,false);
  const insert = s.tracks.at(-1).inserts[0], t = JSON.parse(insert.tabletop);
  t.things.push({...t.things[0],slot:1,x:100});
  insert.tabletop = JSON.stringify(t);
  s.bpm = 120;
  s.loops = [{k:0,media:tone(e,-.35),steps:1}];
  const route = {on:1};
  s.loss = [route];
  const send = ()=>assert(e.call('setSong',JSON.stringify(s)));
  send();
  e.call('play');
  let audio = e.stereo(.21);
  assert(peak(audio.l)>.001);
  const steps = {};
  function change(label,fn) {
    fn();
    const next = e.stereo(.053);
    let max = 0;
    for (const ch of ['l','r']) {
      let was = audio[ch].at(-1);
      for (const x of next[ch]) {
        max = Math.max(max,Math.abs(x-was));
        was = x;
      }
    }
    steps[label] = max;
    audio = next;
  }
  change('remove',()=>{
    t.things.pop();
    insert.tabletop = JSON.stringify(t);
    send();
  });
  change('solo',()=>{ route.solo=1; send(); });
  change('down',()=>e.call('loopSet',0,'level',0));
  change('up',()=>e.call('loopSet',0,'level',200));
  change('back',()=>{ route.solo=0; send(); });
  change('dry99',()=>{ s.lossDry=99; send(); });
  change('dry100',()=>{ s.lossDry=100; send(); });
  change('off',()=>{ insert.on=0; send(); });
  change('on',()=>{ insert.on=1; send(); });
  change('bypass',()=>{ route.bypass=1; send(); });
  change('resume',()=>{ route.bypass=0; send(); });
  change('disconnect',()=>{ route.on=0; send(); });
  change('connect',()=>{ route.on=1; send(); });
  console.log('largest adjacent sample steps',steps);
  for (const [key,x] of Object.entries(steps)) assert(x<.002,key+' '+x);
});
