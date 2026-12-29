// Live edits on the review’s held 440/660 Hz pair. Compare both channels to the identical performance
// without the edit. Keep the last two pre-edit samples and follow the first
// repeat of a dotted eighth at 120 bpm, even through two Pitchlab delays.
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {held,song} from '../tools/turns.mjs';
import offline from '../tools/spl-engine.js';
global.window=global;
createRequire(import.meta.url)('../ui/model.js');
const program=await WebAssembly.compile(readFileSync((process.env.S88_ENGINE_DIR||'ui')+'/s88engine.wasm'));
const M=window.S88;
const types=[...Object.keys(M.LABS),'LOOPLAB'];
const kinds=['all','lows','highs','loud','quiet','removed','listens'];
const joins=kind=>kind && kind!=='none'?[{from:0,to:1,kind,level:100,split:50}]:[];
const lab=(type,cell)=>{
  const x=M.insert({type,cell,mix:100});
  if(type==='FILTERLAB') { x.p[0]=35; x.p[1]=30; }
  if(type==='PITCHLAB') { x.p[9]=100/9; x.p[10]=70; }
  return x;
};
const patch=held('tone');
patch.filter=0;
Object.assign(patch.ops[0],{wave:0,env:{a:0,d:0,s:100,r:10}});
const at=160, blocks=200;
async function render(sr,inserts,kind,edit,owner='track') {
  const s=song({patch});
  const strip={inserts,joins:Array.isArray(kind)?kind:joins(kind)};
  const track=s.tracks[0];
  let path=['tracks',0];
  if(owner==='bus') {
    track.out=1;
    s.buses=[{...M.newBus(0),...strip}];
    path=['buses',0];
  } else if(owner==='pad') {
    track.mode=3;
    track.kit=[{...patch,strip:{...M.PAD_STRIP_DEFAULTS(),...strip}}];
    path.push('kit',0,'strip');
  } else if(owner==='master') {
    Object.assign(s.mix,strip);
    path=['mix'];
  } else Object.assign(track,strip);
  const p=s.tracks[0].patterns[0];
  p.len=64;
  Object.assign(p.notes[0],{l:64,n:owner==='pad'?0:69});
  s.sections[0].bars=4;
  const out=[new Float32Array((blocks+1)*128),new Float32Array((blocks+1)*128)];
  const e=await offline(sr,{program,banks:false});
  try {
    assert.ok(e.call('setSong',JSON.stringify(s)));
    e.call('transport',{mode:'SONG'}); e.call('locate',0); e.call('play');
    for(let b=0;b<at+blocks;b++) {
      if(b===at && edit) assert.ok(e.call('editSong',Object.entries(edit).map(
        ([key,value])=>[[...path,key],value])));
      const stereo=e.process(128);
      if(b>=at-1) stereo.forEach((x,k)=>out[k].set(x,(b-at+1)*128));
    }
    assert.deepEqual(e.status().left||[],[]);
    return out;
  } finally { e.free(); }
}
function peaks(audio,control) {
  let d1=0,d2=0,i1=0,i2=0,crest=0;
  for(const [k,x] of audio.entries()) {
    const y=control?.[k];
    if(y) assert.deepEqual(x.subarray(0,128),y.subarray(0,128));
    let prev=x[127]-(y?.[127]||0), step=prev-x[126]+(y?.[126]||0);
    assert.ok(x.every(Number.isFinite));
    let energy=0, peak=0;
    for(let i=128;i<x.length;i++) {
      const a=x[i]-(y?.[i]||0), b=a-prev, c=b-step;
      if(Math.abs(b)>d1) { d1=Math.abs(b); i1=i-128; }
      if(Math.abs(c)>d2) { d2=Math.abs(c); i2=i-128; }
      // Limitlab's attack can raise the level of an entire wave. Check
      // for a spike within each 128-sample window as well as overall.
      energy+=b*b;
      peak=Math.max(peak,Math.abs(b));
      if(i%128===127) {
        crest=Math.max(crest,peak/Math.max(.006,Math.sqrt(energy/128)));
        energy=peak=0;
      }
      prev=a; step=b;
    }
  }
  return {d1,d2,i1,i2,crest};
}
const results=[];
const spike=({r1,r2,live,change})=>r1>2 || r2>2.5 ||
  (r1>1.3 && Math.max(live.crest,change.crest)>4);
function check(id,a,x,b) {
  const pre=peaks(a), post=peaks(b), change=peaks(x, a), live=peaks(x);
  // An unjoin can bring in a second full-volume signal, and the
  // difference can include both performances in opposite phase.
  // Bound the live signal by the louder endpoint and the residual by
  // the sum. Use the dry tone as a floor for near-null routes.
  const ratio=(key,floor)=>Math.max(live[key]/Math.max(floor,pre[key],post[key]),
    change[key]/Math.max(floor,pre[key]+post[key]));
  const r1=ratio('d1',.013), r2=ratio('d2',.00085);
  const result={id,r1,r2,change,live,pre,post};
  results.push(result);
  if(process.env.DETAIL || spike(result)) console.log(JSON.stringify(result));
}
for(const sr of [44100,48000]) {
  const pitch=[lab('PITCHLAB',0)];
  const dry=await render(sr,[]), added=await render(sr,[],null,{inserts:pitch});
  check(sr+' cold',dry,added,await render(sr,pitch));
  const lead=Math.floor(M.pitchDelay(pitch[0].p)*sr/1000);
  assert.ok(lead>2000);
  for(const [k,x] of added.entries()) {
    assert.deepEqual(x.subarray(0,128+lead),dry[k].subarray(0,128+lead));
    assert.ok(x.some((v,i)=>Math.abs(v-dry[k][i])>.01),'Pitchlab never arrived');
  }
  const pair=[lab('FILTERLAB',0),lab('VERBLAB',1)];
  for(const [owner,to] of [['pad','removed'],['bus','lows'],['master','none']]) {
    const play=(k,edit)=>render(sr,pair,k,edit,owner);
    check(sr+' '+owner,await play('all'),await play('all',{joins:joins(to)}),await play(to));
  }
  // Dropping a new tile after Filterlab makes a serial join in the
  // same edit. Its first wet sample must not be a delayed step.
  for(const type of ['VERBLAB','DELAYLAB']) {
    const inserts=[pair[0],lab(type,1)];
    check(sr+' append '+type,await render(sr,[pair[0]]),
      await render(sr,[pair[0]],null,{inserts,joins:joins('all')}),await render(sr,inserts,'all'));
  }
  const trio=[...pair,lab('DELAYLAB',6)];
  const both=[...joins('all'),{...joins('all')[0],from:6}];
  check(sr+' second source',await render(sr,trio,'all'),await render(sr,trio,'all',{joins:both}),
    await render(sr,trio,both));
  const moved=[...pair,{...trio[2],cell:7}];
  check(sr+' move',await render(sr,trio,both),
    await render(sr,trio,both,{inserts:moved,joins:joins('all')}),await render(sr,moved,'all'));
  for(const from of types) for(const to of types) {
    const id=sr+' '+from+' '+to;
    if(process.argv[2] && !id.match(process.argv[2])) continue;
    const inserts=[lab(from,0),lab(to,1)];
    const controls=new Map();
    for(const k of ['none',...kinds]) controls.set(k,await render(sr,inserts,k));
    const edit=async(a,b)=>check(id+' '+a+' '+b,controls.get(a),
      await render(sr,inserts,a,{joins:joins(b)}),controls.get(b));
    for(const [i,k] of kinds.entries()) {
      await edit(k,'none');
      await edit('none',k);
      await edit(k,kinds[(i+1)%kinds.length]);
    }
  }
}
if(!process.argv[2]) assert.equal(results.length,2*(8+types.length**2*kinds.length*3));
for(const key of ['r1','r2']) {
  const worst=results.reduce((a,b)=>a[key]>b[key]?a:b);
  console.log(results.length,key,worst[key].toFixed(3),worst.id);
}
assert.equal(results.filter(spike).length,0);
