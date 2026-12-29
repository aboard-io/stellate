import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import '../synth-look-data.mjs';
import {M,C,A,H,Doc,init,clone} from '../hosts-kit.mjs';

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
  const hand = window.S88RoomHand.make({table,run,choose:noop,paint:noop,says:noop,linger:noop,
    stand:{line:(slot,x,z)=>ray(x/px,z/px),goNear:noop},
    room:{state:{unit:100*px},pick:noop,held:noop}});
  const draw = phone=>{
    LOOKS.looper.draw({in:(p,f)=>f(),part:noop,room:{state:{w:phone?390:1200,h:810}}},
      {...o,keep:{},px});
    return D.laid.get(o.slot).panel;
  };
  for (const b of [0,1]) {
    S.banks.set(o.slot,b);
    for (const q of draw(true).controls) {
      assert(q.label && !q.label.includes('deck-'),q.label);
      for (const x of [-22,22]) for (const z of [-22,22])
        assert.equal(D.under(o,ray(q.x+x/px,q.z+z/px),true,px*100)?.p,q,q.label);
    }
  }
  assert(D.under(o,{from:[0,104,42],dir:[0,-1,0]},true,1000).p.pedal);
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
