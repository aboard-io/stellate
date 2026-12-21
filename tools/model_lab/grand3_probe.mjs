// Isolated notes through the shipping engine, measuring Grand 3 and no sample banks.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const read=f=>readFileSync(new URL('../../ui/'+f,import.meta.url));
const window={};
const fetch=async f=>({ok:true,text:async()=>read(f).toString()});
for(const f of ['os/core/spl.js','studio/lib/spl-bridge.js','model.js','studio/lib/model-tuning.js','studio/lib/model-kit.js'])
  runInNewContext(read(f).toString(),{window,fetch,performance,structuredClone,TextEncoder,TextDecoder,console});
const spl=window.S88SplBridge;
await spl.ensureReady();
const kit=window.S88ModelKit.build(spl.meta,spl.neural9Instrument);
const engine=require('../../ui/s88engine.js'), wasmBinary=read('s88engine.wasm');
let e;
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
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
const dir=process.argv[2];
const {patch}=await kit.preset('piano_grand3');
patch.slop=0;
const base=patch.ops[0];
assert.equal(base.type,"PIANO");
const mix={monoBass:0,comp:0,tape:0,limiter:0,dither:0};
const variants=process.argv[3]==='sweep'?
  [[0,0,0,0],[12,0,0,0],[-12,0,0,0],[0,12,0,0],[0,-12,0,0],
   [0,0,20,0],[0,0,-20,0],[0,0,0,10],[0,0,0,-10]]:[[0,0,0,0]];
for(const [index,[hammer,strike,body,decay]] of variants.entries()){
  const op={...base,pos:base.pos+hammer,posY:base.posY+strike,snap:base.snap+body,damp:base.damp+decay};
  const sound={...patch,ops:[op,...patch.ops.slice(1)]};
  const song=JSON.stringify({v:4,tracks:[{mode:0,patch:sound}],mix,machine:{dac:'CLEAN'}});
  const rows=[];
  for(let key=72;key<=108;key+=3)for(const velocity of [48,72,96]){
    e=await engine({wasmBinary});
    e._s88_init(48000,128);
    assert.ok(call('setSong',song));
    blocks(32);
    call('noteOn',0,key,velocity);
    const x=blocks(180);
    assert.ok(x.some(v=>v!==0));
    rows.push(Buffer.from(x.buffer));
    call('noteOff',0,key);
  }
  writeFileSync(join(dir,'probe'+index+'.raw'),Buffer.concat(rows));
  console.log(index,'done');
}
