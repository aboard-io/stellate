// Isolated notes through the shipping engine, using repeated key presses and no sample banks.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const read=f=>readFileSync(new URL('../ui/'+f,import.meta.url));
const window={};
const fetch=async f=>({ok:true,text:async()=>read(f).toString()});
for(const f of ['os/core/spl.js','spl-bridge.js','model.js','model-tuning.js','model-kit.js'])
  runInNewContext(read(f).toString(),{window,fetch,performance,structuredClone,TextEncoder,TextDecoder,console});
const spl=window.S88SplBridge;
await spl.ensureReady();
const kit=window.S88ModelKit.build(spl.meta,spl.physicalInstrument);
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
  const out=[new Float32Array(n*128),new Float32Array(n*128)];
  for(let i=0;i<n;i++){
    e._s88_process(128);
    [e._s88_out_left(),e._s88_out_right()].forEach((ptr,c)=>{
      const a=ptr>>2;
      out[c].set(e.HEAPF32.subarray(a,a+128),128*i);
    });
  }
  for(const x of out)assert.ok(x.every(Number.isFinite));
  return out;
}
const codec=require('../ui/song-pack.js');
const pair={micPair:1,micLX:23,micLY:84,micRX:76,micRY:34,micPattern:2,micHeight:21};
const rms=a=>Math.sqrt(a.reduce((s,v)=>s+v*v,0)/a.length);
const delta=(a,b)=>rms(a.map((x,i)=>x-b[i]));
async function probe(patch,move=false){
  e=await engine({wasmBinary});e._s88_init(48000,128);
  const mix={monoBass:0,comp:0,tape:0,limiter:0,dither:0};
  assert.ok(call('setSong',JSON.stringify({v:5,mix,tracks:[{mode:0,patch}],machine:{dac:'CLEAN'}})));
  blocks(32);
  call('noteOn',0,52,82);
  blocks(48);
  if(move)assert.ok(call('setValues',[[['tracks',0,'patch','micLX'],90]]));
  return blocks(110);
}
for(const id of ['piano_grand3','cello','gtr_nylon']){
  const {patch}=await kit.preset(id);
  Object.assign(patch,pair,{slop:0,sympathy:0});
  const saved=new Map(Object.entries(codec.decodePreset(codec.encodePreset({patch}))?.patch??{}));
  for(const [key,value] of Object.entries(pair))assert.equal(saved.get(key),value);
  const [l,r]=await probe(patch);
  assert.ok(delta(l,r)>1e-5,id+' separate pickup');
  const [x,y]=await probe(patch,true);
  assert.ok(delta(l,x)>1e-5,id+' held note');
  // (a bowed string's one wooden body hears both and answers to two ears, Wood.h: its sides are never the same)
  if(id==='cello')continue;
  assert.ok(delta(r,y)<1e-7,id+' untouched right mic');
  const [a,b]=await probe({...patch,micRX:pair.micLX,micRY:pair.micLY});
  assert.ok(delta(a,b)<1e-7,id+' coincident mics');
  console.log(id,'stereo, live placement, coincident pair and preset passed');
}
