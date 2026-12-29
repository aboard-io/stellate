// JSON jobs on stdin. Float32 mono on stdout, except the stereo factory audit.
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {banks} from '../../tests/banks.mjs';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const bank = require('../../ui/presets/patches.json');
const dir = resolve(process.env.S88_ENGINE_DIR);
const Engine = require(dir+'/s88engine.js');
const wasmBinary = readFileSync(dir+'/s88engine.wasm');
let e;
async function fresh() {
  e = await Engine({wasmBinary,print(){}});
  e._s88_init(48000,128);
  banks(e,Engine);
}
function call(name,...args) {
  function ptr(s) {
    const b = Buffer.from(s+'\0'), p = e._malloc(b.length);
    e.HEAPU8.set(b,p);
    return p;
  }
  const a = ptr(name), b = ptr(JSON.stringify(args));
  const r = JSON.parse(e.UTF8ToString(e._s88_call(a,b)));
  e._free(a);
  e._free(b);
  return r;
}
function blocks(n, hash) {
  const x = new Float32Array(128*n);
  for (let i=0;i<n;++i) {
    e._s88_process(128);
    const l=e._s88_out_left()>>2, r=e._s88_out_right()>>2;
    if (hash) {
      for (const at of [l,r]) hash.update(e.HEAPF32.subarray(at,at+128));
    } else for(let j=0;j<128;++j) x[i*128+j]=(e.HEAPF32[l+j]+e.HEAPF32[r+j])*.5;
  }
  assert.ok(x.every(Number.isFinite));
  return Buffer.from(x.buffer);
}
function load(patch) {
  assert.ok(call('setSong',JSON.stringify({v:4,tracks:[{patch,mode:0,sends:[0,0,0]}],
    machine:{dac:'CLEAN'},mix:{monoBass:0,comp:0,tape:0,limiter:0,dither:0}})));
  blocks(16);
}
if(process.argv[2]==='audit') {
  for (const {name,patch} of bank) {
    await fresh();
    load(patch);
    const hash=createHash('sha256');
    for(const [k,v] of [[49,62],[67,106]]) {
      call('noteOn',0,k,v);
      blocks(111,hash);
      call('noteOff',0,k);
      blocks(49,hash);
    }
    console.log(hash.digest('hex'),name);
  }
} else {
  await fresh();
  for (const [id,events,settings] of JSON.parse(readFileSync(0,'utf8'))) {
    const item=bank.find(p=>p.patch.instrument?.id===id || (id==='contrabassoon' && p.name==='Contrabassoon, model'));
    assert.ok(item,id);
    const patch = structuredClone(item.patch);
    // Only the isolated measurement build exports these setters.
    for (const [i,j,value] of settings || []) {
      if (j==='reed' || j==='throat') patch.instrument.controls[j]=value;
      else (i<8 ? e._labReed : e._labBrass)(i,j,value);
    }
    if (process.argv[2]==='measure' && patch.lfo?.[0]) patch.lfo[0].depth = 0;
    load(patch);
    for (const [k,v,on,off] of events) {
      call('noteOn',0,k,v);
      process.stdout.write(blocks(on));
      call('noteOff',0,k);
      process.stdout.write(blocks(off));
    }
  }
}
