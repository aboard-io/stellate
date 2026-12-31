// Cold heaps, real WAV payloads and failures after earlier files have been zoned.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

/**
 * @typedef {{
 *   lengthBytesUTF8(s: string): number;
 *   stringToUTF8(s: string, p: number, n: number): void;
 *   UTF8ToString(p: number): string;
 *   _malloc(n: number): number;
 *   _free(p: number): void;
 *   _s88_init(rate: number, block: number): void;
 *   _s88_heap_top(bytes: number): void;
 *   _s88_heap(mode: number): number;
 *   _s88_call(a: number, b: number): number;
 *   _s88_process(n: number): void;
 * }} ImportEngineModule
 * @typedef {(opts: { wasmBinary: Buffer }) => Promise<ImportEngineModule>} ImportEngineFactory
 * @typedef {{ name: string; path: string; size: number; bytes?: Uint8Array; read(): Promise<Uint8Array> }} ImportSfzFile
 * @typedef {{
 *   patch(o?: object): object;
 *   call: (cmd: string, ...args: unknown[]) => unknown;
 *   importSample: (bytes: ArrayBuffer | Uint8Array, name: string) => unknown;
 *   sampleZone: (id: number, z: object) => unknown;
 *   refreshSamples: () => void;
 *   samples: { len: number }[];
 * }} ImportModel
 * @typedef {{ prepare(files: ImportSfzFile[], entry: ImportSfzFile): Promise<object> }} ImportSfzApi
 * @typedef {{ load(plan: object, managed?: boolean): Promise<{ got: number; warnings: string[]; sampler: { regions: { sample: number }[] } }> }} ImportInstApi
 * @typedef {{ wav(pcm: Int16Array, rate: number): Uint8Array }} ImportPngApi
 */

/** @param {unknown} v @returns {v is ImportEngineFactory} */
const isFactory = v => typeof v === 'function';
/** @param {unknown} v @returns {v is ImportModel} */
const isModel = v => typeof v === 'object' && v !== null && 'patch' in v;
/** @param {unknown} v @returns {v is ImportSfzApi} */
const isSfz = v => typeof v === 'object' && v !== null && 'prepare' in v;
/** @param {unknown} v @returns {v is ImportInstApi} */
const isInst = v => typeof v === 'object' && v !== null && 'load' in v;
/** @param {unknown} v @returns {v is ImportPngApi} */
const isPng = v => typeof v === 'object' && v !== null && 'wav' in v;

const require=createRequire(import.meta.url);
Reflect.set(globalThis,'window',globalThis);
for (const file of ['model','os/core/png','os/core/sfz','os/core/instrument']) require('../ui/'+file+'.js');
const base=resolve(process.env.S88_ENGINE_DIR||'ui','s88engine');
const rawFactory=require(base+'.js'), wasmBinary=readFileSync(base+'.wasm');
assert.ok(isFactory(rawFactory));
const factory = rawFactory;
const rawM = Reflect.get(globalThis,'S88'); assert.ok(isModel(rawM)); const M = rawM;
const rawF = Reflect.get(globalThis,'S88SFZ'); assert.ok(isSfz(rawF)); const F = rawF;
const rawI = Reflect.get(globalThis,'S88Inst'); assert.ok(isInst(rawI)); const I = rawI;
const rawPng = Reflect.get(globalThis,'S88PNG'); assert.ok(isPng(rawPng)); const Png = rawPng;
const MiB=1<<20;

/** @param {number} limit */
async function cold(limit) {
  const m=await factory({wasmBinary});
  m._s88_init(48000,128);
  m._s88_heap_top(limit*MiB);
  Object.assign(M,{sampleHost:{memoryMiB:limit}});
  /** @param {string} s */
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
  M.importSample=(bytes,name)=>M.call('importWav',Buffer.from(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)).toString('base64'),name);
  M.sampleZone=(id,z)=>M.call('sampleZone',id,z);
  M.refreshSamples=()=>{
    const res = M.call('getSamples');
    M.samples=Array.isArray(res) ? res : [];
  };
  M.samples=[];
  return m;
}
/** @param {number} n @param {Uint8Array} wav @returns {ImportSfzFile[]} */
function folder(n,wav) {
  /** @type {ImportSfzFile[]} */
  const files=Array.from({length:n},(_,i)=>{
    /** @type {ImportSfzFile} */
    const f = { name:'take-'+i+'.wav', path:'bank/take-'+i+'.wav', size:wav.length, async read(){return f.bytes=wav;} };
    return f;
  });
  const text=files.map((f,i)=>'<region> key='+(48+i)+' sample='+f.name).join('\n');
  /** @type {ImportSfzFile} */
  const map={name:'map.sfz',path:'bank/map.sfz',size:text.length,async read(){return map.bytes=Buffer.from(text);}};
  return [map,...files];
}
const song={v:5,tracks:[{mode:0,patch:M.patch({cut:85})}]};
for (const [limit,n,size] of /** @type {const} */ ([[128,8,4],[256,4,8],[256,6,6],[256,8,4]])) {
  const m=await cold(limit);
  const wav=Png.wav(new Int16Array(size*MiB/2-22).fill(9000),48000);
  // Fresh high-water mark, before sampleFit can rehearse allocations.
  const start=m._s88_heap(0);
  const id=M.importSample(wav,'peak');
  const peak=m._s88_heap(0)-start;
  assert.equal(id,0);
  assert(peak<=wav.length+4*Math.ceil(wav.length/3)+132*1024,String(peak));
  const gotSample = M.call('getSample',id,65535,2);
  assert.ok(typeof gotSample === 'object' && gotSample !== null && 'pcm' in gotSample && typeof gotSample.pcm === 'string');
  assert.equal(Buffer.from(gotSample.pcm,'base64').length,4);
  await cold(limit);
  assert(M.call('setSong',song));
  const files=folder(n,wav);
  assert.ok(files[0]);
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
const wav=Png.wav(Int16Array.from({length:20000},(_,i)=>Math.sin(i/10)*15000),48000);
const original=M.importSample;
/** @type {unknown[]} */
const faults = [new Error('bad_alloc'),new Error('memory exhausted'),new Error('codec failed'),
    new WebAssembly.Exception(new WebAssembly.Tag({parameters:[]}),[]),-1,{error:'unavailable'},'invalid WAV'];
for (const fault of faults) {
  const files=folder(2,wav);
  assert.ok(files[0] && files[2]);
  const f2 = files[2];
  if (fault==='invalid WAV') f2.read=async()=>f2.bytes=wav.subarray(0,12);
  M.importSample=(bytes,name)=>{
    if (name==='TAKE-0') return original(bytes,name);
    if (fault instanceof Error || fault instanceof WebAssembly.Exception) throw fault;
    return fault;
  };
  await assert.rejects(I.load(await F.prepare(files,files[0]),true),/take-1\.wav/);
  assert.equal(M.call('getSong'),before);
  const samplesList = M.call('getSamples');
  assert.ok(Array.isArray(samplesList));
  assert.equal(samplesList.length,0);
}
M.importSample=original;
const missing=folder(2,wav);
missing.pop();
assert.ok(missing[0]);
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
/** @type {number[]} */
const held=[];
for (;;) {
  const p=m._malloc(65536);
  if (!p) break;
  held.push(p);
}
for (let i=0;i<26;i++) {
  const p = held.pop();
  if (p !== undefined) m._free(p);
}
const path=['tracks',0,'patch','sampler','regions'];
assert.equal(M.call('editSong',[[path.concat(0,'volume'),-3]]),true);
assert.equal(M.call('editSong',[[path.concat(0,'volume'),-7],[path.concat(1,'right'),b]]),false);
for (const p of held) m._free(p);
const rawSong = M.call('getSong');
assert.ok(typeof rawSong === 'string');
const kept=JSON.parse(rawSong).tracks[0].patch.sampler.regions;
assert.equal(kept[0].volume,-3);
assert.deepEqual(kept[1],regions[1]);
assert.equal(M.call('editSong',[[path.concat(1,'sample'),b]]),true);
console.log('Refused recording edits roll back before retry');
