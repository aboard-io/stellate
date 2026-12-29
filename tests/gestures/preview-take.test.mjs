// Listen has a separate engine. Drive its page player and binary take path
// with the same real WASM bank as the offline renderer, without a browser.
import assert from 'node:assert/strict';
import { glass } from './glass.mjs';
import headless from '../headless.js';
const H=headless.boot();await H.ready;
const M=globalThis.S88,song=structuredClone(M.song), id=900001,rate=44100;
for(let k=0;k<8;k++) song.tracks[k].mute=1;
const data=Float32Array.from({length:rate*12*2},(_,i)=>.32*Math.sin((i>>1)*440*Math.PI/rate));
const e=await H.offlineEngine(48000);e.live();
let parts=0,fail=true;
const connect=()=>{},guest={call:e.call,settled:async()=>{},node:{connect},samples:async()=>{},card:async()=>{},dispose(){},
  context:{state:'running',currentTime:0,createChannelSplitter:()=>({connect}),
    createGain:()=>({connect,gain:{setTargetAtTime(){}}}),createAnalyser:()=>({})},
  takePut:(take,meta,data)=>{
    assert.equal(take,id);
    if(fail) return -1;
    e.takePart({id,data,meta});parts++;return id;
  }};
const {win}=glass(['ui/audition.js'],{
  S88:M,S88Web:{engine:async()=>guest},S88Takes:{
    idsOf:()=>[id],info:()=>({id,name:'Voice',rate,frames:data.length/2}),
    read:async(_,put)=>{for(let at=0;at<data.length;at+=131072) await put(data.subarray(at,at+131072),at/2);}
  }
});
const a=win.S88Audition.player();
await assert.rejects(a.play('river',song),/Could not load Voice/);
assert.ok(!a.sent.has(id));
fail=false;
assert.ok(await a.play('river',song));
assert.equal(parts,9);
let peak=0;
for(let i=0;i<48000*4;i+=128) {
  const [l,r]=e.process(128);
  for(let j=0;j<128;j++) peak=Math.max(peak,.45*Math.abs(l[j]+r[j]));
}
assert.ok(peak>.02,'Listen with the other eight rows muted: '+peak);
a.end();
console.log('Preview stereo parts',parts,'mono peak',peak);
