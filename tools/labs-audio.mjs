// One signal path for the level checks and the migration measurements.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {song} from './turns.mjs';
import offline from './spl-engine.js';
const require=createRequire(import.meta.url);
process.env.S88_ENGINE_DIR ||= 'ui';
const H=require('../tests/headless.js').boot();
await H.ready;
require('../ui/os/app/reference-math.js');
require('../ui/kit/fx-face.js');
const {S88:M,S88FxFace:F,S88App:A}=window;
const sr=48000, river=require('../ui/songs/river.json');
export const loud=([l,r])=>{
  const meter=A.referenceMath.meter(sr,false);
  meter.push(l,r);
  const v=meter.finish().lufsI;
  assert.ok(Number.isFinite(v),'silent render');
  return v;
};
export function preset(type,name) {
  const x=M.insert({type}), sheet=F.sheetOf(x,M.song);
  const entry=sheet.presets.find(p=>p.name===name);
  assert.ok(entry,name);
  return {...x,...(entry.labClock && {labClock:entry.labClock}),p:sheet.params.map(q=>entry.values[q.k]??q.def),mix:entry.mix};
}
export async function source(index, seconds=4) {
  const e=await offline(sr), n=seconds*sr;
  const run=(s,frames)=>{
    e.call('stop'); e.call('allOff');
    assert.equal(e.call('setSong',JSON.stringify(s), 1),true);
    for(let i=0;i<30;i++) e.process(128);
    e.call('transport',{mode:'SONG'}); e.call('locate',0); e.call('play');
    const y=[new Float32Array(frames),new Float32Array(frames)];
    for(let i=0;i<frames;i+=128) e.process(128).forEach((x,c)=>y[c].set(x,i));
    assert.deepEqual(e.status().left||[],[], 'engine refused a path');
    return y;
  };
  const track={...river.tracks[index],sends:[],inserts:[],level:80,pan:0,follow:'OFF'};
  const raw=run(song(track),n);
  const gain=10**((-20-loud(raw))/20);
  const x=new Float32Array(n*2);
  for(let i=0;i<n;i++) for(let c=0;c<2;c++) x[2*i+c]=gain*raw[c][i];
  const input=raw.map(ch=>ch.map(v=>v*gain));
  assert.ok(Math.abs(loud(input)+20)<.01);
  const id=e.call('audioPut',0,{name:'Loop',rate:sr},Buffer.from(x.buffer).toString('base64'));
  assert.ok(id>0);
  function render(unit) {
    const {micro,...slot}=unit||{};
    const s=song({mode:4,level:100,clips:[{media:id,at:0,len:n,lock:0}],
      inserts:unit?[{...slot,prog:micro?0:-1}]:[]},{master:20,micro:micro?[micro]:[]});
    // Clear old tails before reusing a processor.
    e.call('stop'); e.call('setSong',JSON.stringify(song({level:0})), 1);
    for(let i=0;i<8;i++) e.process(128);
    return run(s,n);
  }
  const offset=loud(render())+20;
  return (unit, audio=false)=>{
    const y=render(unit);
    return audio ? {y,level:loud(y)-offset} : loud(y)-offset;
  };
}
