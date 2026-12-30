import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import fs from 'node:fs';
const require=createRequire(import.meta.url);
const H=require('./headless.js').boot();
await H.ready;
for(const name of ['scope-engine','video-synth/signal','video-synth/beam','video-synth/listen','video-synth/play'])
  require('../ui/'+name+'.js');
const {S88:M,S88C:C,S88App:A,S88VideoPatch:P,S88Tabletop:T,S88Bench:B,S88Doc:D,
  S88Beam:E,S88VideoPlay:play,S88VideoListen:L,S88Signal:S}=window;
const act=(name,args={})=>assert.ok(C.exec(name,args),name);
const at=()=>P.find(M.song,2);
const v=B.settings({});
const rate=12000, tau=2*Math.PI;
const signal=(f,n=2048,offset=0)=>Float32Array.from({length:n},(_,i)=>f((i+offset)/rate));
const value=(q,i)=>{const j=Math.floor(i);return q[j]+(q[j+1]-q[j])*(i-j);};
for(const [name,f] of Object.entries({
  bass:t=>.6*Math.sin(tau*41.203*t),
  voice:t=>.32*Math.sin(tau*146*t)+.18*Math.sin(tau*292*t+.3)+.13*Math.sin(tau*730*t)+.09*Math.cos(tau*1022*t),
  chord:t=>.25*(Math.sin(tau*220*t)+Math.sin(tau*275*t)+Math.sin(tau*330*t))
})) {
  let first,worst=0;
  for(let i=0;i<100;i++) {
    const a=signal(f,2048,479*i), q=E.sweep(a,a,rate,v);
    assert.ok(q.locked);
    const current=Array.from({length:240},(_,j)=>value(a,q.start+j));
    first||=current;
    const error=Math.sqrt(current.reduce((s,x,k)=>s+(x-first[k])**2,0)/240);
    worst=Math.max(error,worst);
  }
  console.log(name,'worst aligned RMS difference',worst);
  assert.ok(worst<.006);
}
// Equal temperament beats. The crossing and its first crest should stay
// put even when the far end of the trace legitimately changes shape.
const crests=[];
for(let i=0;i<100;i++) {
  const x=signal(t=>.24*(Math.sin(tau*261.626*t)+Math.sin(tau*329.628*t)+Math.sin(tau*391.995*t)),2048,i*479);
  const {start,locked}=E.sweep(x,x,rate,v);
  assert.ok(locked && Math.abs(value(x,start))<1e-5);
  let j=0;
  while(j<40 && value(x,start+j+1)>value(x,start+j)) j++;
  crests.push(j);
}
console.log('tempered triad, first crest in samples',Math.min(...crests),Math.max(...crests));
assert.ok(Math.max(...crests)-Math.min(...crests)<=3);
const a=signal(t=>.25*Math.sin(tau*200*t)), b=signal(t=>.35*Math.cos(tau*200*t));
const q=E.sweep(a,b,rate,{...v,FROM:100,SLOPE:100,LEVEL:55});
assert.ok(Math.abs(value(b,q.start)-.1)<1e-6 && value(b,q.start+1)<.1);
assert.equal(E.cursor(q,{...v,FIRST:0,LAST:50}).note,'G2');
assert.equal(E.cursor(q,v).ms,5);
assert.ok(Math.abs(E.cursor(q,{...v,FIRST:0}).b[0]-.1)<1e-6);
assert.equal(E.sweep(a,b,rate,{...v,LEVEL:100,SINGLE:100}),null);
assert.equal(E.sweep(a,b,rate,{...v,LEVEL:100}).locked,false);
const modes=[0,25,50,75,100].map(MODE=>E.draw(256,144,{...v,MODE},[q]).Out);
for(let i=0;i<modes.length;i++)for(let j=0;j<i;j++)assert.notDeepEqual(modes[i],modes[j]);
const levels=modes.map(out=>S.measure(256,144,out));
assert.equal(S.safe(25,i=>levels[i%5]),25);
assert.deepEqual([0,50,100].map(DECAY=>E.ages({DECAY})),[1,4,12]);
// Same sample time through the middle. A steep ramp spreads the charge
// over more pixels than a flat segment. Subtract the scale underneath.
const blank=E.draw(256,144,v,[]).Out;
const brightness=slope=>{
  const line=Float32Array.from({length:257},(_,i)=>(i-128)*slope);
  const image=E.draw(256,144,v,[{a:line,b:line,start:0,length:256}]).Out;
  const i=3*(128+256*72)+1;
  return image[i]-blank[i];
};
assert.ok(brightness(0)>brightness(.04));
const fade=[0,1,3,8].map(n=>{
  const picture=E.draw(256,144,{...v,DECAY:100},[...Array(n).fill(null),q]).Out;
  return picture.reduce((sum,x)=>sum+x,0);
});
assert.ok(fade.every((x,i)=>!i||x<fade[i-1]));
const random=signal((t)=>.25*Math.sin(tau*(130*t+50000*t*t)),40000);
const slow=E.sweep(random,random,rate,{...v,TIME:100});
for(const MODE of [0,25,50,75,100]) {
  const image=E.draw(256,144,{...v,MODE,CURSORS:100,DECAY:100},Array(12).fill(slow)).Out;
  assert.ok(S.measure(256,144,image).slice(0,48).filter(l=>l>=.1).length<=6);
}
console.log('ok   both slopes, time, level, note, sweep fallback, five paths, flash bounds');
for(const preset of ['snare-attack','bars-in-stereo','bowed-wave']) {
  act('room.use',{t:0,preset});
  assert.equal(at().kind,'scope');
  assert.equal(P.find(M.song,3).video.clip,'scope:2');
  assert.equal(B.inputs(M.song,at())[0].at.thing,0);
}
assert.equal(B.kind().presets.length,8);
for(const [name] of B.kind().presets) act('scope.preset',{scope:2,name});
act('scope.preset',{scope:2,name:'Left against right'});
act('scope.source',{scope:2,key:'A',thing:0});
act('scope.source',{scope:2,key:'B',bus:0});
assert.equal(B.inputs(M.song,at())[1].at.bus,0);
D.undo();assert.equal(B.inputs(M.song,at())[1].row,1);
act('scope.open',{t:0,slot:0});
assert.deepEqual(B.inputs(M.song,B.current()).map(x=>x.row),[2,0]);
act('scope.preset',{name:'Before and after an effect'});
assert.deepEqual(B.inputs(M.song,B.current()).map(x=>x.row),[2,0]);
act('scope.preset',{name:'Two instruments against each other'});
assert.notDeepEqual(...B.inputs(M.song,B.current()).map(x=>x.at));
act('scope.open',{bus:0});act('scope.open',{bus:-1});
act('scope.close');
assert.ok(!C.when('scope.open',{bus:99}));
assert.ok(!C.when('scope.set',{scope:2,key:'TIME',value:NaN}));
act('scope.preset',{scope:2,name:'Steady wave'});
act('room.add',{kind:'videosynth'});
const added=A.tabletop().things.at(-1).slot;
act('videosynth.source',{slot:added,key:'clip',value:'scope:2'});
act('visualLab.source',{kind:'CLIP',of:'scope:2'});
act('film.put',{i:0,thing:{kind:'CLIP',clip:'scope:2'}});
assert.equal(T.at(T.acts.take(A.tabletop(),{slot:2}),3).video.clip,undefined);
const lesson=await A.readRoom(fs.readFileSync('ui/spl/studios/theory-sound/sound-scope.spl','utf8'));
assert.equal(lesson.lesson.length,7);
assert.deepEqual(lesson.lesson.slice(0,4).map((/** @type {{goal:string}} */ q)=>q.goal),['Pitch','Loudness','Bright and dull','Phase']);
assert.ok(lesson.lesson[5].check.yours && lesson.lesson[6].check.carried);
assert.ok(lesson.lesson.every(q=>q.see==='scope'));
console.log('ok   three Tables, eight settings, lesson, commands, leads, undo and film');
const samples=signal(t=>.19*Math.sin(tau*50*t)*(1+t*.45),48000);
let jobs=0;
window.S88Web={exportRoms:()=>[]};
window.S88ExportPage={plan:s=>({song:s}),async listenWorker({job,measure}) {
  jobs++;
  assert.deepEqual(job.probe,[2,0,0,0,1]);
  measure(samples,Float32Array.from(samples,x=>-x));
}};
const shot=(n,slot=2,s=M.song)=>play.frame(slot,n,[],s).stages.Out;
async function ready(n,slot=2,s=M.song) {
  const missing=[];
  play.frame(slot,n,missing,s);
  await Promise.all(missing);
  return shot(n,slot,s);
}
assert.equal(jobs,0);
await ready(0);
let played;
for(let i=0;i<=19;i++) played=shot(i);
assert.notDeepEqual(played,shot(10));
assert.equal(jobs,1);
play.release();
const copy=structuredClone(M.song);
assert.deepEqual(played,await ready(19,2,copy));
const end=L.print(copy,samples,samples,0,0);
await ready(19,2,copy);
assert.deepEqual(played,play.shot(2,.76,[],copy).stages.Out);
end();play.release();
await ready(19);
assert.notDeepEqual(played,shot(19,3));
assert.ok(shot(2,added).length);
act('scope.hold',{scope:2,on:true,frame:19});
assert.deepEqual(played,await ready(3));
act('scope.arm',{scope:2,frame:5});
assert.deepEqual(await ready(6),shot(20));
assert.notDeepEqual(shot(4),shot(20));
play.release();
act('scope.source',{scope:2,key:'A',bus:-1});
act('scope.preset',{scope:2,name:'Left against right'});
const finish=L.print(M.song,samples,samples.map(x=>-x),0,0);
const printed=shot(12);finish();play.release();
const finish2=L.print(M.song,samples,samples,0,0);
assert.notDeepEqual(printed,shot(12));finish2();play.release();
let cancelled=false;
window.S88ExportPage.listenWorker=(_,signal)=>new Promise(resolve=>{
  signal.addEventListener('abort',()=>{cancelled=true;resolve();},{once:true});
});
play.frame(2,4);
await Promise.resolve();
play.release();
assert.ok(cancelled);
console.log('ok   cold seek, monitor, In, single, hold and stereo export');
// Live sound is an explicit tube choice. Clip requests must never open a
// listener, even when the bench is switched to live sound.
const watch=M.watch;
const listeners=new Set();
M.watch=(at,kind,fn)=>{
  assert.equal(kind,'trace');
  listeners.add(fn);
  return ()=>listeners.delete(fn);
};
act('scope.live',{scope:2,on:true});
act('scope.preset',{scope:2,name:'Steady wave'});
assert.equal(listeners.size,0);
play.monitor(2);
assert.equal(listeners.size,1,'one shared stereo probe');
const feed=()=>{
  for(const receive of listeners) receive({count:480,live:true,rows:[a,b,b,a]});
};
feed();
const live=play.monitor(2);
assert.ok(live.stages.sweep.locked);
act('scope.hold',{scope:2,on:true});
assert.deepEqual(play.monitor(2).stages.Out,live.stages.Out);
assert.equal(listeners.size,0);
play.unseen(2);
assert.deepEqual(play.monitor(2).stages.Out,live.stages.Out);
assert.equal(listeners.size,0);
act('scope.arm',{scope:2});
play.monitor(2);feed();play.monitor(2);feed();
assert.ok(play.monitor(2).stages.sweep.locked);
assert.equal(listeners.size,0);
act('scope.set',{scope:2,key:'SINGLE',value:0});
play.monitor(2);
assert.equal(listeners.size,1);
play.unseen(2);
assert.equal(listeners.size,0);
const printLive=L.print(M.song,samples,samples,0,0);
shot(4);
assert.equal(listeners.size,0);
printLive();play.release();
M.watch=watch;
console.log('ok   direct live tube, hold, rearm, invisible release, film isolation');
