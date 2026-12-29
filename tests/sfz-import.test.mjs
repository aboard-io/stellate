// Cold heaps, real WAV payloads and failures after earlier files have been zoned.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
const require=createRequire(import.meta.url);
globalThis.window=globalThis;
for (const file of ['model','os/core/png','os/core/sfz','os/core/instrument']) require('../ui/'+file+'.js');
const base=resolve(process.env.S88_ENGINE_DIR||'build/engine','s88engine');
const factory=require(base+'.js'), wasmBinary=readFileSync(base+'.wasm');
const M=S88, F=S88SFZ, I=S88Inst, MiB=1<<20;
async function cold(limit) {
  const m=await factory({wasmBinary});
  m._s88_init(48000,128);
  m._s88_heap_top(limit*MiB);
  window.S88Web={memoryMiB:limit};
  function str(s) {
    const n=m.lengthBytesUTF8(s)+1,p=m._malloc(n);
    assert(p);
    m.stringToUTF8(s,p,n);
    return p;
  }
  M.call=(cmd,...args)=>{
    const a=str(cmd),b=str(JSON.stringify(args));
    try { return JSON.parse(m.UTF8ToString(m._s88_call(a,b))); }
    finally { m._free(a); m._free(b); }
  };
  M.importSample=(bytes,name)=>M.call('importWav',Buffer.from(bytes).toString('base64'),name);
  M.sampleZone=(id,z)=>M.call('sampleZone',id,z);
  M.refreshSamples=()=>{ M.samples=M.call('getSamples'); };
  M.samples=[];
  return m;
}
function folder(n,wav) {
  const files=Array.from({length:n},(_,i)=>({
    name:'take-'+i+'.wav',size:wav.length,async read(){return this.bytes=wav;}
  }));
  const text=files.map((f,i)=>'<region> key='+(48+i)+' sample='+f.name).join('\n');
  const map={name:'map.sfz',size:text.length,async read(){return this.bytes=Buffer.from(text);}};
  for (const f of [map,...files]) f.path='bank/'+f.name;
  return [map,...files];
}
const song={v:5,tracks:[{mode:0,patch:M.patch({cut:85})}]};
for (const [limit,n,size] of [[128,8,4],[256,4,8],[256,6,6],[256,8,4]]) {
  const m=await cold(limit);
  const wav=S88PNG.wav(new Int16Array(size*MiB/2-22).fill(9000),48000);
  // Fresh high-water mark, before sampleFit can rehearse allocations.
  const start=m._s88_heap(0);
  const id=M.importSample(wav,'peak');
  const peak=m._s88_heap(0)-start;
  assert.equal(id,0);
  assert(peak<=wav.length+4*Math.ceil(wav.length/3)+132*1024,peak);
  assert.equal(Buffer.from(M.call('getSample',id,65535,2).pcm,'base64').length,4);
  await cold(limit);
  assert(M.call('setSong',song));
  const files=folder(n,wav);
  const bank=await I.load(await F.prepare(files,files[0]),true);
  assert.equal(bank.got,n);
  assert.deepEqual(bank.warnings,[]);
  assert.deepEqual(bank.sampler.regions.map(r=>r.sample),Array.from({length:n},(_,i)=>i));
  assert(M.samples.every(s=>s.len===(wav.length-44)/2));
  assert(files.slice(1).every(f=>!f.bytes));
  assert(M.call('editSong',[[['tracks',0,'patch','sampler'],bank.sampler]]));
  console.log(limit+' MiB, '+n+' × '+size+' MiB, peak '+(peak/MiB).toFixed(3)+' MiB');
}

const m=await cold(128);
assert(M.call('setSong',song));
const before=M.call('getSong');
const wav=S88PNG.wav(Int16Array.from({length:20000},(_,i)=>Math.sin(i/10)*15000),48000);
const original=M.importSample;
for (const fault of [new Error('bad_alloc'),new Error('memory exhausted'),new Error('codec failed'),
    new WebAssembly.Exception(new WebAssembly.Tag({parameters:[]}),[]),-1,{error:'unavailable'},'invalid WAV']) {
  const files=folder(2,wav);
  if (fault==='invalid WAV') files[2].read=async()=>files[2].bytes=wav.subarray(0,12);
  M.importSample=(bytes,name)=>{
    if (name==='TAKE-0') return original(bytes,name);
    if (fault instanceof Error || fault instanceof WebAssembly.Exception) throw fault;
    return fault;
  };
  await assert.rejects(I.load(await F.prepare(files,files[0]),true),/take-1\.wav/);
  assert.equal(M.call('getSong'),before);
  assert.equal(M.call('getSamples').length,0);
}
M.importSample=original;
const missing=folder(2,wav);
missing.pop();
await assert.rejects(F.prepare(missing,missing[0]),/take-1\.wav/);
assert.equal(M.call('getSong'),before);
assert(M.call('editSong',[[['tracks',0,'patch','cut'],70]]));
console.log('Failed files leave song and bank intact');

// Hold just enough memory for a local row edit. A change of recordings
// needs a full snapshot, so refusing it must restore every touched row.
const a=original(wav,'A'), b=original(wav,'B');
const regions=Array.from({length:4096},()=>({sample:a,lokey:60,hikey:60,volume:-12}));
assert.equal(M.call('setSong',{v:5,tracks:[{mode:0,patch:M.patch({sampler:{regions}})}]}),true);
m._s88_process(128);
m._s88_heap_top(m._s88_heap(3));
const held=[];
for (;;) {
  const p=m._malloc(65536);
  if (!p) break;
  held.push(p);
}
for (let i=0;i<26;i++) m._free(held.pop());
const path=['tracks',0,'patch','sampler','regions'];
assert.equal(M.call('editSong',[[path.concat(0,'volume'),-3]]),true);
assert.equal(M.call('editSong',[[path.concat(0,'volume'),-7],[path.concat(1,'right'),b]]),false);
for (const p of held) m._free(p);
const kept=JSON.parse(M.call('getSong')).tracks[0].patch.sampler.regions;
assert.equal(kept[0].volume,-3);
assert.deepEqual(kept[1],regions[1]);
assert.equal(M.call('editSong',[[path.concat(1,'sample'),b]]),true);
console.log('Refused recording edits roll back before retry');
