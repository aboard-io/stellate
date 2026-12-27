import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const H=require('./headless.js').boot();
await H.ready;
require('../ui/video-synth/signal.js');
const { S88C:C,S88:M,S88Doc:Doc,S88PNG:PNG,S88VideoPatch:P,S88Signal:S,
  S88VideoScore:score,S88Tabletop:T,S88App:A }=window;
const desk=()=>P.find(M.song,2);
const act=(name,args)=>assert.ok(C.exec('videosynth.'+name,{slot:2,...args}),name);
const starts=T.START.filter(p=>p.things.some(t=>t.kind==='videosynth'));
assert.ok(starts.length>=6);
for (const table of starts) {
  assert.ok(C.exec('tabletop.use',{t:0,preset:table.id}));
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

assert.equal(S.clock(2.03999),50);
assert.equal(S.clock(2.04),51);
const signal=n=>S.draw(48,27,n,f=>({set:{TURN:56,GAIN:90,HUE:f%100}})).Out;
const played=Array.from({length:16},(_,n)=>signal(n));
signal(802);
assert.deepEqual(played[15],signal(15));
assert.notDeepEqual(played[14],played[15]);
require('../ui/video-synth/listen.js');
require('../ui/video-synth/play.js');
const play=window.S88VideoPlay;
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
assert.ok(C.exec('tabletop.add',{kind:'monitor'}));
act('source',{slot:4,key:'clip',value:'synth:2'});
assert.deepEqual(play.frame(4,17).stages.Out,monitor.stages.Out);
assert.notDeepEqual(play.frame(4,17).stages.Out,play.frame(3,17).stages.Out);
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
assert.ok(measured.line.every(v=>v===.75));
listen.drop();
console.log('ok   sound line, complete blocks and meter reuse');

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
const identities=new Set();
for (const [,name,set] of score.pictures) {
  for (const stress of [false,true]) {
    const cache=new Map();
    function anchor(f) {
      if (!cache.has(f)) cache.set(f,S.draw(48,27,f,n=>({set:stress?
        {...set,NEG:(Math.floor(n/6)%2)*100,HUE:n*47%100,DROP:85,GAIN:78}:set}),false));
      return cache.get(f);
    }
    const frames=sequence(n=>S.safe(n,anchor).Out);
    assert.ok(flashes(frames)<=3,name);
    if (!stress) identities.add(Buffer.from(frames[10]).toString('base64'));
  }
}
assert.equal(identities.size,score.pictures.length);
assert.ok(identities.size>=24);
console.log('ok   distinct starts and rolling flash counts, including rapid reversal');
