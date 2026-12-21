// Isolated notes through the shipping engine, using one pattern and no sample banks.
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
const engine=require('../ui/s88engine.js'), wasmBinary=read('s88engine.wasm');
let e=await engine({wasmBinary});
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
const rms=a=>Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length);

const cube=window.S88ModelKit;
const codec=require('../ui/studio/lib/n9-pack.js');
const {patch}=await kit.preset('material');
const guitar=(await kit.preset('gtr_nylon')).patch.ops[0];
const ops=[patch.ops[0],guitar,patch.ops[2],guitar];
const hybrid={...patch,ops,...cube.makeCube(ops,[50,50,60],null,5)};
assert.equal(hybrid.materialMix[13],.5);
assert.equal(hybrid.materialMix[0],.25);
assert.equal(hybrid.materialMix[1],.25);
hybrid.materialMix=cube.stringMix(hybrid.materialMix);
const saved=codec.decodePreset(codec.encodePreset({patch:hybrid})).patch;
assert.deepEqual(saved.materialMix,[...hybrid.materialMix]);
assert.deepEqual([...cube.replaceCorner(hybrid,2,guitar).materialMix],saved.materialMix);

const curve=(dst,start,end,step=2)=>({dst,vals:Array(16).fill(start).fill(end,step)});
async function hit(p,lanes=[],edit){
  e=await engine({wasmBinary});
  e._s88_init(48000,128);
  const pattern={name:'A',len:16,notes:[{n:60,s:0,l:10,v:95}],lanes};
  const mix={monoBass:0,comp:0,tape:0,limiter:0,dither:0};
  assert.ok(call('setSong',JSON.stringify({v:4,bpm:120,mix,tracks:[{mode:0,patch:p,patterns:[pattern]}],machine:{dac:'CLEAN'}})));
  blocks(32);call('transport',{mode:'PATTERN'});call('play');
  const a=blocks(94);
  if(edit)assert.ok(call('setValues',edit));
  const b=blocks(180);
  if(!lanes.some(l=>l.dst==='BOW PRESSURE'&&l.vals[0]===0))assert.ok(rms(a)>.00001,'silent attack');
  return Float32Array.from([...a,...b]);
}
const distance=(a,b)=>rms(a.map((x,i)=>x-b[i]));
const late=a=>a.slice(13600);
const normal=a=>a.map(x=>x/rms(a));
for(const id of ['piano_grand','gtr_nylon','cello','fuse']){
  const p=id==='fuse'?hybrid:(await kit.preset(id)).patch;
  for(const dst of ['STRING PLUCK','HAMMER STRIKE','CONTACT DAMPING','BOW PRESSURE']){
    const a=await hit(p,[curve(dst,0,0)]);
    const b=await hit(p,[curve(dst,0,120)]);
    assert.equal(distance(a.slice(0,11700),b),0,id+' '+dst+' changed early');
    const delta=distance(late(a),late(b));
    console.log(id,dst,delta.toFixed(6));
    assert.ok(delta>1e-5,id+' '+dst);
    if(dst==='CONTACT DAMPING') assert.ok(rms(b.slice(-4096))<.8*rms(a.slice(-4096)),id+' damping');
  }
  const touch=async point=>late(await hit(p,[curve('CONTACT POINT',point,point),curve('STRING PLUCK',0,120)]));
  assert.ok(distance(normal(await touch(15)),normal(await touch(96)))>.01,id+' contact position');
}
const alone=await hit({...hybrid,ops:[]});
assert.equal(distance(alone,await hit(saved)),0,'saved patch or corner audio changed Fuse');
const live=await hit(saved,[],[[['tracks',0,'patch','materialMix',9],0],[['tracks',0,'patch','materialMix',12],1]]);
assert.equal(distance(live.slice(0,12032),alone),0);
assert.ok(distance(normal(late(live)),normal(late(alone)))>.1,'pickup only changed gain');
const pickup={...saved,materialMix:[...saved.materialMix]};
pickup.materialMix[9]=0;pickup.materialMix[12]=1;
assert.ok(distance(await hit(pickup),await hit(pickup,[curve('PICKUP POSITION',32,110)]))>1e-5);
console.log('String contacts, damping, pickup, independent Fuse and sharing passed');
