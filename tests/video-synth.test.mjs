import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const H=require('./headless.js').boot();
await H.ready;
require('../ui/video-synth/signal.js');
const { S88C:C,S88:M,S88Doc:Doc,S88PNG:PNG,S88VideoPatch:P,S88Signal:S,
  S88VideoScore:score,S88Tabletop:T,S88App:A,S88L:L }=window;
const desk=()=>P.find(M.song,2);
const act=(name,args)=>assert.ok(C.exec('videosynth.'+name,{slot:2,...args}),name);
const starts=T.START.filter(p=>p.things.some(t=>t.kind==='videosynth'));
assert.ok(starts.length>=6);
for (const table of starts) {
  assert.ok(C.exec('room.use',{t:0,preset:table.id}));
  assert.ok(table.riff.notes.length);
  assert.ok(desk().video.moves);
  assert.equal(P.find(M.song,3).video.clip,'synth:2');
}
const snap=()=>JSON.stringify(desk());
const before=snap();
act('set',{key:'TEAR',value:79});
const after=snap();
assert.notEqual(after,before);
Doc.undo(); assert.equal(snap(),before);
Doc.redo(); assert.equal(snap(),after);
assert.equal(C.when('videosynth.patch',{slot:2,socket:'Mix',from:'Scan'}),false);
assert.equal(C.when('videosynth.set',{slot:2,key:'TURN',value:NaN}),false);
act('patch',{socket:'Scan',from:'In'});
act('move',{key:'OFFSET',by:'SLOW',deep:40});
act('source',{key:'text',value:'Night'});
act('source',{slot:3,key:'clip',value:'film'});
act('keep',{name:'Thread'});
{
  const was=snap();
  assert.ok(await C.exec('videosynth.save',{slot:2,name:'Thread'}));
  assert.equal(snap(),was);
  assert.equal(JSON.parse(L.user.videosynth.find(q=>q.name==='Thread').json).set.TEAR,79);
  assert.equal(C.exec('videosynth.save',{slot:2,name:'Iris'}),false);
}
act('preset',{name:'Iris'});
act('preset',{name:'Thread'});
assert.equal(P.patch(desk()).set.TEAR,79);
assert.equal(P.patch(desk()).wire.Scan,'In');
assert.equal(P.patch(desk()).text,'Night');
assert.equal(A.filmStock.unknown({kind:'CLIP',clip:'synth:2'}),'');
assert.ok(C.exec('film.put',{i:0,thing:{kind:'CLIP',clip:'synth:2'}}));
const saved=snap();
const png=await PNG.exportSong(Doc.own(),M);
assert.ok(Doc.load(JSON.parse((await PNG.importSong(png)).json)));
assert.equal(snap(),saved);
assert.equal(P.find(M.song,3).video.clip,'film');
console.log('ok   six Tables, controls, patch, undo, memories and song disk');

for (const invalid of [NaN,Infinity,-Infinity,Number.MAX_VALUE]) assert.equal(S.clock(invalid),0);
assert.equal(S.clock(2.03999),50);
const dirty=P.patch({kind:'videosynth',video:{wire:{Mix:'Bogus',Feedback:'Out'},
  moves:{BAD:{by:'SLOW',deep:55},TURN:{by:'METER',track:-3,deep:50}},
  clip:'synth:9',set:{TEAR:400,BEND:NaN}}});
assert.deepEqual(dirty.wire,{});
assert.deepEqual(dirty.moves,{});
assert.equal(dirty.clip,undefined);
assert.equal(dirty.set.TEAR,100);
assert.equal(dirty.set.BEND,18);
assert.ok(!C.when('videosynth.move',{slot:2,key:'TURN',by:'METER',track:99,deep:10}));
const copy=()=>window.S88Ops.applyAll(M.song,window.S88Edits.duplicateTrack(M.song,0));
assert.equal(copy().tracks.filter(t=>t.host?.id==='tabletop').length,1);
assert.equal(copy().tracks[1].playsInto,0);
const state=structuredClone(A.tabletop());
T.at(state,3).video.clip='synth:2';
assert.equal(T.at(T.acts.take(state,{slot:2}),3).video.clip,undefined);
const more=window.S88Ops.applyAll(M.song,window.S88Edits.duplicateTrack(M.song,0));
const three=window.S88Ops.applyAll(more,window.S88Edits.duplicateTrack(more,1));
const withMove=structuredClone(three);
P.find(withMove,2).video.moves.TURN={by:'TRACK',track:2,deep:35};
const moved=window.S88Ops.applyAll(withMove,window.S88Edits.moveTrack(withMove,2,1));
assert.equal(P.find(moved,2).video.moves.TURN.track,1);
const removed=window.S88Ops.applyAll(moved,window.S88Edits.removeTrack(moved,1));
assert.equal(P.find(removed,2).video.moves.TURN,undefined);
console.log('ok   malformed settings, Table copies, track and desk removal');
assert.equal(S.clock(2.04),51);
assert.equal(S.history(100,()=>({set:{GAIN:100}})).length,26);
assert.equal(S.history(100,()=>({set:{GAIN:0}})).length,1);
assert.equal(S.history(100,n=>({set:{GAIN:n===98?0:100}})).length,3);
// Hash the actual output pixels from trunk 1d7d4716e.
const frame = S.draw(96, 54, 73, (/** @type {number} */ f) => ({
  set: { TURN: 56, GAIN: 90, HUE: f % 100 },
})).Out;
assert.equal(createHash('sha256').update(frame).digest('hex'),
  'c434b75424087f7c384e830965b54470cea3afaa20fa6a45cd19219ead139e9d');

const signal=n=>S.draw(48,27,n,f=>({set:{TURN:56,GAIN:90,HUE:f%100}})).Out;
const played=Array.from({length:16},(_,n)=>signal(n));
signal(802);
assert.deepEqual(played[15],signal(15));
assert.notDeepEqual(played[14],played[15]);
require('../ui/video-synth/listen.js');
require('../ui/video-synth/play.js');
const play=window.S88VideoPlay;
{
  const was=snap();
  assert.ok(await C.exec('videosynth.save',{slot:2,name:'Thread'}));
  assert.equal(snap(),was);
  assert.equal(JSON.parse(L.user.videosynth.find(q=>q.name==='Thread').json).set.TEAR,79);
  assert.equal(C.exec('videosynth.save',{slot:2,name:'Iris'}),false);
}
act('preset',{name:'Iris'});
act('move',{key:'TURN',by:'SLOW',deep:8});
act('source',{slot:3,key:'clip',value:'synth:2'});
assert.ok(C.exec('visualLab.source',{kind:'CLIP',of:'synth:2'}));
const snapshot=structuredClone(M.song);
const film=play.frame(2,17).stages.Out;
const monitor=play.frame(3,17);
assert.ok(monitor.light.every(Number.isFinite));
assert.notDeepEqual(monitor.stages.Out,film);
act('set',{slot:3,key:'HOLD',value:85});
assert.notDeepEqual(play.frame(3,17).stages.Out,monitor.stages.Out);
assert.ok(C.exec('room.add',{kind:'monitor'}));
const second=window.S88App.tabletop().things.at(-1).slot;
act('source',{slot:second,key:'clip',value:'synth:2'});
assert.deepEqual(play.frame(second,17).stages.Out,monitor.stages.Out);
assert.notDeepEqual(play.frame(second,17).stages.Out,play.frame(3,17).stages.Out);
play.release();
assert.deepEqual(play.shot(2,.68,[],snapshot).stages.Out,film);
assert.deepEqual(play.frame(3,17,[],snapshot).stages.Out,monitor.stages.Out);
play.release();
console.log('ok   hold, Visual Lab, cold seek and export snapshot');

const listen=window.S88VideoListen;
const waiting=[];
let jobs=0;
window.S88Web={exportRoms:()=>[]};
window.S88ExportPage={
  plan:s=>({song:s}),
  async listenWorker({measure}) {
    jobs++;
    const half=new Float32Array(960).fill(.75);
    measure(half,half);
    assert.equal(listen.read(M.song,0,-1,()=>{}),undefined);
    measure(half,half);
  }
};
listen.read(M.song,0,-1,p=>waiting.push(p));
await Promise.all(waiting);
act('set',{key:'GAIN',value:86});
const measured=listen.read(M.song,0,-1,()=>assert.fail('desk restarted the meter'));
assert.equal(jobs,1);
assert.equal(measured.level,.75);
assert.equal(measured.line.length,240);
assert.equal(measured.left[0],.75);
assert.equal(measured.right[0],.75);
assert.ok(measured.line.every(v=>v===.75));
listen.drop();
const end=listen.print(snapshot,new Float32Array(1920).fill(.5),new Float32Array(1920).fill(-.75),4,10);
const tail=listen.read(snapshot,100,-1,()=>assert.fail('export mixed twice'));
assert.equal(tail.left[8],.5);
assert.equal(tail.right[8],-.75);
assert.equal(tail.line[8],-.125);
end();
const take=structuredClone(snapshot);
take.automation=[{on:1,mode:'override',target:{param:'vid.synth.2.hue'},points:[{bar:0,val:.13},{bar:1,val:.62}]}];
play.frame(2,0,[],take);
assert.equal(play.settings(P.find(take,2),0,()=>{}).set.HUE,13);
play.release();
console.log('ok   stereo, complete blocks, export tail, automation and meter reuse');

const keys=score.modules.flatMap(q=>q[1].map(d=>d[0]));
// Check before clamping can silently turn NaN into a zero byte.
const Bytes=globalThis.Uint8ClampedArray;
globalThis.Uint8ClampedArray=class extends Bytes {
  constructor(...args) {
    super(...args);
    return new Proxy(this,{
      get(a,k) {
        if (k==='slice') return ()=>new globalThis.Uint8ClampedArray(a);
        return typeof a[k]==='function'?a[k].bind(a):a[k];
      },
      set(a,k,v) {
        assert.ok(Number.isFinite(v));
        a[k]=v;
        return true;
      }
    });
  }
};
for (const extreme of [0,100]) {
  const set=Object.fromEntries(keys.map(k=>[k,extreme]));
  const result=S.draw(64,36,45,()=>({set}));
  for (const data of Object.values(result)) assert.ok(data.every(Number.isFinite));
}
globalThis.Uint8ClampedArray=Bytes;
console.log('ok   bounded feedback, time, extremes');

function flashes(frames) {
  // Count opposite swings of at least a tenth in linear light, covering a quarter of the image.
  const linear=Array.from({length:256},(_,i)=>(i/255)**2.2);
  const luma=a=>Array.from({length:a.length/3},(_,i)=>
    .2126*linear[a[3*i]]+.7152*linear[a[3*i+1]]+.0722*linear[a[3*i+2]]);
  const level=luma(frames[0]), sign=new Int8Array(level.length), changes=[];
  for (const image of frames.slice(1)) {
    let rising=0,falling=0;
    luma(image).forEach((y,i)=>{
      const diff=y-level[i];
      if (sign[i]*diff>0) level[i]=y;
      else if (Math.abs(diff)>=.1) {
        sign[i]=Math.sign(diff);level[i]=y;
        if (diff>0) rising++; else falling++;
      }
    });
    changes.push(Math.max(rising,falling)>=level.length/4?1:0);
  }
  return Math.max(...changes.map((_,i)=>Math.floor(changes.slice(i,i+25).reduce((a,b)=>a+b,0)/2)));
}
const sequence=fn=>Array.from({length:51},(_,i)=>fn(i));
assert.ok(flashes(sequence(n=>[n%2*255,n%2*255,n%2*255]))>3);
const limited=(frames,w,h)=>{
  const levels=frames.map(a=>S.measure(w,h,a));
  return frames.map((_,n)=>frames[S.safe(n,f=>levels[f])]);
};
const solid=(v,red=false)=>Uint8ClampedArray.from({length:48*24*3},(_,i)=>red&&i%3?0:v);
for(const red of [false,true]) {
  const input=sequence(n=>solid(n%2*255,red)), guarded=limited(input,48,24);
  for(let i=0;i<=6;i++) assert.equal(guarded[i],input[i]);
  assert.equal(guarded[7],input[6]);
  assert.ok(flashes(guarded)<=3);
}
const small=sequence(n=>solid(n%2*64));
assert.deepEqual(limited(small,48,24),small);
// Dark saturated red crosses the red threshold alone (luminance about .047).
const crimson=sequence(n=>solid(n%2*128,true));
assert.equal(limited(crimson,48,24)[7],crimson[6]);
for(const cells of [11,12]) {
  const input=sequence(n=>solid(n%2*255).map((v,i)=>Math.floor(i/(48*3*4))*8+Math.floor(i%(48*3)/18)<cells?v:0));
  assert.equal(limited(input,48,24)[7],input[cells===12?6:7]);
}
console.log('ok   first three flashes, red, sub-threshold swings and area boundary');

const w=48,h=27, pictures=[];
const dist=(a,b)=>a.reduce((d,v,i)=>d+Math.abs(v-b[i]),0)/a.length;
const sine=(n,f)=>Float32Array.from({length:240},(_,i)=>.8*Math.sin(i*Math.PI*n/120+f*.23));
const scope=sequence(f=>({left:sine(3,f),right:sine(4,f),line:sine(6,f),level:.8}));
const folders=new Map(), responses=[];
for(const [folder,name,set,moves] of score.pictures) {
  folders.set(folder,(folders.get(folder)||0)+1);
  act('preset',{name});
  const patch=P.patch(desk());
  if(moves) assert.deepEqual(patch.moves,moves);
  const raw=(n,hit=0,cache=new Map())=>S.draw(w,h,n,f=>{
    const values={...patch.set};
    for(const [key,m] of Object.entries(moves||{})) {
      const v=m.by==='SLOW'?Math.sin(2*Math.PI*.016*2**(values.SLOW/16)*f/25):hit===null?.9*Math.exp(-(f%11)*.45):f===n?hit:0;
      values[key]=Math.max(0,Math.min(100,values[key]+v*m.deep));
    }
    return {set:values,sound:scope[f]};
  },false,cache).Out;
  const feeds=new Map();
  const frames=sequence(n=>raw(n,null,feeds));
  assert.deepEqual(frames[50],raw(50,null),name+' warm replay');
  const light=limited(frames,w,h).map(a=>S.measure(w,h,a).slice(0,24));
  const levels=light.map(a=>Array.from(a,v=>Math.round(255*v**(1/2.2))).flatMap(v=>[v,v,v]));
  assert.ok(flashes(levels)<=3,name+' block flashes');
  const still=[],motion=[];
  for (const n of [0,5,12,24,37,50]) {
    const a=frames[n],b=frames[Math.max(0,n-4)];
    for(let i=0;i<a.length;i+=3) {
      const grey=(x)=>(x[i]+2*x[i+1]+x[i+2])/4;
      still.push(grey(a));
      motion.push(grey(a)-grey(b));
    }
  }
  pictures.push({name,still,motion});
  if(moves && Object.values(moves).some(m=>m.by==='LEVEL'||m.by==='TRACK'))
    responses.push([name,dist(raw(12),raw(12,.9))]);
}
assert.equal(folders.size,4);
assert.deepEqual([...folders.values()],[10,10,10,10]);
const pairs=pictures.flatMap((a,i)=>pictures.slice(i+1).map(b=>({
  pair:a.name+' / '+b.name,shape:dist(a.still,b.still),motion:dist(a.motion,b.motion)
})));
for(const key of ['shape','motion']){
  const nearest=pairs.sort((a,b)=>a[key]-b[key])[0];
  console.log(key,nearest);
  assert.ok(nearest[key]>(key==='motion'?4:15));
}
console.log('hit mean absolute byte changes',responses.map(([name,d])=>name+' '+d.toFixed(1)).join(', '));
assert.ok(responses.filter(([,d])=>d>=20).length>=10);
console.log('ok   40 pictures, 780 pairs, movement and note response');
