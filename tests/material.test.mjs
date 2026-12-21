// Isolated notes through the shipping engine, with no sequencer or sample banks.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const read=f=>readFileSync(new URL('../ui/'+f,import.meta.url));
const window={};
const fetch=async f=>({ok:true,text:async()=>read(f).toString()});
for(const f of ['os/core/spl.js','studio/lib/spl-bridge.js','model.js','studio/lib/model-tuning.js','studio/lib/model-kit.js'])
  runInNewContext(read(f).toString(),{window,fetch,performance,structuredClone,TextEncoder,TextDecoder,console});
const spl=window.S88SplBridge;
await spl.ensureReady();
const kit=window.S88ModelKit.build(spl.meta,spl.neural9Instrument);
const {patch}=await kit.preset('material');
const physical=structuredClone(patch);
patch.materialMix=[]; // Separate checks for the source feedback path.
const codec=require('../ui/studio/lib/n9-pack.js');
const restored=codec.decodePreset(codec.encodePreset({patch})).patch;
assert.deepEqual(restored.material,[...patch.material]);
assert.deepEqual(restored.materialCorners,structuredClone(patch.materialCorners));
const {replaceCorner,blend,setAt,makeCube}=window.S88ModelKit;
const horn=(await kit.preset('brs_flugel')).patch.ops[0];
const rows=replaceCorner(patch,1,horn).materialCorners;
const piano=blend(rows,0,0),flugel=blend(rows,100,0),middle=blend(rows,50,0);
for(let j=0;j<16;j++){
  assert.notEqual(piano[j],flugel[j]);
  assert.equal(middle[j],Math.round((piano[j]+flugel[j])/2));
}
assert.deepEqual([...piano.slice(16)],[1,0,0]);
assert.deepEqual([...flugel.slice(16)],[2,4,2]);
setAt(rows,100,0,0,96);
assert.equal(blend(rows,100,0)[0],96);
assert.deepEqual(blend(rows,0,0),piano);
setAt(rows,40,70,6,90);
assert.equal(blend(rows,40,70)[6],90);
assert.deepEqual([...makeCube(patch.ops,window.S88ModelKit.material).material],[...window.S88ModelKit.material]);
let e=await require('../ui/s88engine.js')({wasmBinary:read('s88engine.wasm')});
e._s88_init(48000,128);
function call(cmd,...args){
  const str=s=>{const b=Buffer.from(s+'\0'),p=e._malloc(b.length);e.HEAPU8.set(b,p);return p};
  const a=str(cmd),b=str(JSON.stringify(args));
  const result=JSON.parse(e.UTF8ToString(e._s88_call(a,b)));
  e._free(a);e._free(b);return result;
}
function blocks(n){
  const a=new Float32Array(n*128);
  for(let i=0;i<n;++i){
    e._s88_process(128);
    const p=e._s88_out_left()>>2;
    a.set(e.HEAPF32.subarray(p,p+128),128*i);
  }
  assert.ok(a.every(Number.isFinite));
  return a;
}
function play(p){
  call('allOff');
  assert.ok(call('setSong',JSON.stringify({v:4,tracks:[{mode:0,patch:p}],machine:{dac:'CLEAN'}})));
  blocks(32);
  call('noteOn',0,60,100);
}
const rms=a=>Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length);
const outputs=[];
for(const [i,name] of ['piano','bell','cello','voice','center','body'].entries()){
  const material=[...patch.material];
  if(i<4)material.splice(0,3,i%2*100,(i>>1)*100,0);
  if(i===5)material[2]=100;
  play({...restored,material});
  const audio=blocks(375);
  const level=rms(audio);
  console.log(name,level);
  assert.ok(level>1e-5 && level<1);
  for(const other of outputs)assert.ok(rms(audio.map((x,j)=>x-other[j]))>1e-4);
  outputs.push(audio);
  call('noteOff',0,60);
  blocks(64);
}
// A sustained C4 should keep audible bow harmonics after the attack.
const cello=outputs[2].slice(-24000);
function harmonic(h){
  let x=0,y=0;
  for(let i=0;i<cello.length;i++){
    const phase=2*Math.PI*261.625565*h*i/48000;
    x+=cello[i]*Math.sin(phase);y+=cello[i]*Math.cos(phase);
  }
  return Math.hypot(x,y)/cello.length;
}
assert.ok(harmonic(2)+harmonic(3)>.25*rms(cello),'cello lost its bowed harmonics');
const levels=outputs.slice(0,4).map(rms);
assert.ok(Math.max(...levels)<2*Math.min(...levels),'balanced starting contacts');
// Put only the piano at A. Moving from B to A on a held key must
// unmute it, without restarting the other contact or the amplitude envelope.
const probe=structuredClone(patch);
probe.ops[1].level=0;
probe.material.splice(0,3,100,0,0);
play(probe);
blocks(60); // Let the previous mix tail settle.
assert.ok(rms(blocks(60))<1e-6);
assert.ok(call('setValues',[[['tracks',0,'patch','material',0],0]]));
assert.ok(rms(blocks(60))>1e-4);
play({...patch,material:patch.material.map((v,i)=>i<3?0:v)});
blocks(60);
const set=values=>assert.ok(call('setValues',values.map((v,k)=>[['tracks',0,'patch','material',k],v])));
set([100,100,0]);
const held=blocks(80);
assert.ok(rms(held)>1e-5);
set([100,100,100,...flugel]);
const wet=blocks(80);
assert.ok(rms(wet)>1e-5);
for(let i=0;i<4;i++){
  set([...Array(19).fill(100),i,i,i]);
  assert.ok(blocks(64).every(x=>Math.abs(x)<2));
}
call('noteOff',0,60);
assert.ok(rms(blocks(800).slice(-2048))<1e-4);
console.log('Material corners, blends, sharing, held-note edits and release passed');

// One source at contact A. Its position is independent of Sympathy, so
// changing that control isolates the reaction reaching the source solver.
const sourceIds=['piano_grand','churchBell','str_cello','singer2','gtr_nylon','wnd_alto','brs_trumpet','violin','oboe','accordion','conga','shaker','clarinet','flute','timpani'];
async function compare(sympathy){
  e=await require('../ui/s88engine.js')({wasmBinary:read('s88engine.wasm')});
  e._s88_init(48000,128);
  const result=[];
  for(const id of sourceIds){
    const {patch:p}=await kit.preset(id);
    p.material=[...patch.material];
    p.material[2]=85;p.material[15]=100;p.material[17]=sympathy;
    play(p);
    result.push(blocks(170));
    call('allOff');
    blocks(480);
  }
  return result;
}
const off=await compare(0),on=await compare(100);
for(const [i,id] of sourceIds.entries()){
  const delta=rms(on[i].map((x,j)=>x-off[i][j]));
  assert.ok(delta>1e-8 && rms(on[i])>1e-5,id+' did not respond');
  assert.ok(on[i].every(x=>Math.abs(x)<2),id+' unstable');
}

console.log('Return path verified for '+sourceIds.join(', '));
window.S88Studio={};
runInNewContext(read('studio/lib/material-fit.js').toString(),{window,performance,setTimeout});
const {fitMaterial,referenceSettings}=window.S88Studio;
assert.equal(referenceSettings('reed_Bb3_v64.wav').note,58);
assert.equal(referenceSettings('F#4_vel90.wav').velocity,90);
assert.equal(referenceSettings('bell.wav').note,60);
const models=[];
for(const id of ['churchBell','piano_grand','gtr_nylon','singer2','str_cello','flute','timpani']){
  const p=await kit.preset(id);
  models.push({name:id,op:p.patch.ops[0]});
}
const engine={call,process:()=>[blocks(1)]};
const refs=[];
for(const [note,velocity,check] of [[55,70,false],[67,113,false],[60,90,true]]){
  const p=(await kit.preset('churchBell')).patch;
  p.slop=0;
  call('allOff');call('setSong',JSON.stringify({v:4,tracks:[{mode:0,patch:p}],machine:{dac:'CLEAN'}}));
  blocks(32);call('noteOn',0,note,velocity);
  refs.push({note,velocity,check,samples:blocks(188)});
}
const result=await fitMaterial(refs,models,engine);
assert.equal(result.names[0],'churchBell');
assert.equal(result.validation.length,1);
const check=result.validation[0];
console.log('Held-out C4 at velocity 90',check);
assert.ok(check.fit!==null&&check.fit<.05);
await assert.rejects(fitMaterial([refs[2]],models,engine),/at least one/);

// The role of a corner is verified at the sample level. Removing a donor
// must leave an anchored voice identical. Removing A must leave silence.
const cube=window.S88ModelKit;
const testPatch={...physical,...replaceCorner(physical,1,horn)};
testPatch.ops[1]=horn;
async function isolated(p){
  e=await require('../ui/s88engine.js')({wasmBinary:read('s88engine.wasm')});
  e._s88_init(48000,128);
  play(p);
  return blocks(155);
}
const modeAudio=[];
for(const [operation,name] of cube.operations.entries()){
  const p={...testPatch,...cube.point(testPatch.materialCorners,71,18,42,operation)};
  const saved=codec.decodePreset(codec.encodePreset({patch:p})).patch;
  assert.equal(saved.materialMode,operation);
  assert.deepEqual(saved.materialMix,[...p.materialMix]);
  assert.deepEqual(saved.materialOrigin,[...p.materialOrigin]);
  const signal=await isolated(p);
  assert.ok(rms(signal)>.0001,name);
  for(const other of modeAudio)assert.ok(rms(signal.map((x,i)=>x-other[i]))>1e-5,name+' duplicates another mode');
  modeAudio.push(signal);
  const onlyA=await isolated({...p,ops:[p.ops[0]]});
  const noA=await isolated({...p,ops:[{type:'OFF'},...p.ops.slice(1)]});
  if(operation===0){
    assert.ok(rms(noA)>.0001);
    assert.ok(rms(signal.map((x,i)=>x-onlyA[i]))>.0001);
  }else if(operation===5){
    assert.deepEqual(signal,await isolated({...p,ops:[]}));
  }else{
    assert.deepEqual(signal,onlyA,name+' leaked another operator');
    assert.ok(rms(noA)<1e-8,name+' played without A');
  }
  const savedAudio=await isolated(saved);
  assert.ok(rms(savedAudio.map((x,i)=>x-signal[i]))<1e-5,name+' preset changed');
}
console.log('Mix, A-only transformations, independent Fuse and preset round trips passed');
