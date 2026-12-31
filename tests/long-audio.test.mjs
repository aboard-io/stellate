// Drive the worker renderer for five minutes. No complete PCM array in either heap.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import '../ui/export-core.js';
/**
 * @typedef {{ HEAPU8: Uint8Array }} WasmInstance
 * @typedef {{ pieces: unknown; of(...args: unknown[]): Promise<WasmInstance> }} EngineFactory
 * @typedef {{
 *   openEngine(factory: EngineFactory, roms: { program: WebAssembly.Module }, rate: number): Promise<OfflineEngine>;
 *   render(eng: OfflineEngine, job: object, io: { readPart(media: number, k: number): Promise<Float32Array | Int16Array> }): Promise<unknown>;
 *   result(res: unknown, opts: { pcm: boolean }): Blob;
 *   load(eng: OfflineEngine, job: { song: object }): void;
 * }} ExportApi
 * @typedef {{
 *   fromFile(file: { size: number; name: string; slice(start: number, end: number): Blob }): Promise<number>;
 *   picture(id: number): Int8Array;
 *   info(id: number): { away?: boolean | number; pack?: number } | undefined;
 *   stored(id: number, k: number): Promise<Float32Array | Int16Array>;
 *   put(id: number, meta: object, frames: number, read: (k: number) => Promise<Float32Array>): Promise<number>;
 *   part(id: number, k: number): Promise<Float32Array>;
 * }} TakesApi
 */
/** @param {unknown} v @returns {v is EngineFactory} */
function isFactory(v) { return typeof v === 'function' && 'pieces' in v && 'of' in v; }
/** @param {unknown} v @returns {v is ExportApi} */
function isExportApi(v) { return typeof v === 'object' && v !== null && 'openEngine' in v && 'render' in v && 'result' in v && 'load' in v; }
/** @param {unknown} v @returns {v is TakesApi} */
function isTakesApi(v) { return typeof v === 'object' && v !== null && 'fromFile' in v && 'put' in v && 'part' in v; }
const base=resolve(process.env.S88_ENGINE_DIR || process.env.ENGINE||'ui','s88engine');
const factory=createRequire(import.meta.url)(base+'.js');
assert.ok(isFactory(factory));
const program=await WebAssembly.compile(readFileSync(base+'.wasm'));
const X=Reflect.get(globalThis,'S88Export');
assert.ok(isExportApi(X));
/** @type {WasmInstance | undefined} */
let wasm;
const rate=48000, frames=300*rate;
const eng=await X.openEngine({pieces:factory.pieces,of:async(...args)=>wasm=await factory.of(...args)},{program},rate);
// Supply just the asynchronous key/value transactions used by takes.js.
// Both registration and playback go through real, independent WASM engines.
/** @type {{ takes: Map<unknown, unknown>; parts: Map<string, Float32Array | Int16Array> }} */
const stores={takes:new Map(),parts:new Map()};
Object.assign(globalThis,{indexedDB:{open(){
  /** @type {{ onsuccess?: () => void; result: object }} */
  const request={result:{transaction(){
    /** @type {{ oncomplete?: () => void; objectStore(name: 'takes' | 'parts'): object }} */
    const tx={objectStore(name){
      if(name==='takes') {
        const rows=stores.takes;
        return {
          getAll:()=>({result:[...rows.values()]}),
          add:(/** @type {{ id: unknown }} */ v)=>{ assert.ok(!rows.has(v.id)); rows.set(v.id,v); },
          put:(/** @type {unknown} */ v,/** @type {unknown} */ k)=>{ rows.set(k,structuredClone(v)); },
          get:(/** @type {unknown} */ k)=>({result:rows.get(k)})
        };
      }
      const rows=stores.parts;
      return {
        getAll:()=>({result:[...rows.values()]}),
        add:(/** @type {{ id: unknown }} */ v)=>{ assert.ok(!rows.has(String(v.id))); },
        put:(/** @type {Float32Array | Int16Array} */ v,/** @type {unknown} */ k)=>{ assert.ok(v.byteLength<=524288); rows.set(String(k),structuredClone(v)); },
        get:(/** @type {unknown} */ k)=>({result:rows.get(String(k))})
      };
    }};
    queueMicrotask(()=>tx.oncomplete?.());
    return tx;
  }}};
  queueMicrotask(()=>request.onsuccess?.());
  return request;
}}});
/** @type {WasmInstance | undefined} */
let live;
const player=await X.openEngine({pieces:factory.pieces,of:async(...args)=>live=await factory.of(...args)},{program},rate);
/** @type {{ S88L10n: { t(k: string): string }; S88: { takes?: unknown; call: OfflineEngine['call']; refreshTakes(): void }; S88Web: { takePart(): never; takePut(id: number, meta: { away?: number }, data: Float32Array): number }; S88Takes?: unknown }} */
const page={
  S88L10n:{t:k=>k},S88:{call:player.call,refreshTakes(){this.takes=player.call('audioList');}},
  S88Web:{takePart:()=>assert.fail('resident PCM'),takePut:(id,meta,data)=>{
    assert.equal(meta.away,1);assert.equal(data.length,0);
    player.takePart({id,meta,data});
    return id;
  }}
};
Object.assign(globalThis,{window:page});
await import('../ui/os/doc/clips.js');
await import('../ui/takes.js');
const tk=page.S88Takes;
assert.ok(isTakesApi(tk));
const file={size:44+frames*4,name:'five.wav',slice(/** @type {number} */ start,/** @type {number} */ end){
  assert.ok(end-start<=262144);
  const bytes=Buffer.alloc(end-start);
  if(!start){
    bytes.write('RIFF');bytes.writeUInt32LE(file.size-8,4);bytes.write('WAVEfmt ',8);
    bytes.writeUInt32LE(16,16);bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(2,22);
    bytes.writeUInt32LE(rate,24);bytes.writeUInt32LE(rate*4,28);
    bytes.writeUInt16LE(4,32);bytes.writeUInt16LE(16,34);bytes.write('data',36);
    bytes.writeUInt32LE(frames*4,40);
  }else{
    const k=(start-44)/262144;
    for(let i=0;i<bytes.length;i+=4){
      bytes.writeInt16LE(4096*(1+k%3),i);bytes.writeInt16LE(-8192*(1+k%3),i+2);
    }
  }
  return new Blob([Uint8Array.from(bytes)]);
}};
const id=await tk.fromFile(file);
assert.ok(id>0 && tk.info(id)?.away);
assert.equal(stores.parts.size,220);
const overview=tk.picture(id);
assert.ok(overview instanceof Int8Array);
assert.equal(overview.length,4*Math.ceil(frames/4096));
assert.deepEqual([...overview.slice(0,4)],[0,16,-32,0]);
assert.deepEqual([...overview.slice(-4)],[0,16,-32,0]);
const clip0={media:id,at:0,lock:0};
const song={v:5,bpm:120,tracks:[{mode:4,level:100,clips:[clip0]}],
  scenes:[{id:'a',pats:[0]}],sections:[{scene:'a',bars:150}]};
/** @type {Set<number>} */
const read=new Set();
const result=await X.render(eng,{song,rate,from:0,to:2400,times:Array.from({length:2401},(_,i)=>i/8),
  parts:[{id,data:new Float32Array(),meta:{rate,away:1,frames}}],format:'32f',tail:0,pcm:true,printTrack:0},{
  readPart:async(media,k)=>{
    assert.equal(media,id);
    read.add(k);
    return tk.stored(media,k);
  }
});
assert.equal(read.size,220);
assert.ok(wasm);
assert.equal(wasm.HEAPU8.byteLength,64*1048576);
const data=X.result(result,{pcm:true});
assert.equal(data.size,frames*8);
const print=await tk.put(0,{name:'Print',rate},frames,async k=>
  new Float32Array(await data.slice(k*524288,(k+1)*524288).arrayBuffer()));
assert.ok(print!==id && tk.info(print)?.away);
assert.equal(stores.parts.size,440);
assert.ok(live);
assert.equal(live.HEAPU8.byteLength,64*1048576);
for(let k=0;k<220;k++){
  const pair=(await tk.part(print,k)).subarray(1000,1002);
  assert.ok((pair[0]??0)>.05 && (pair[1]??0)<-.1,'missing stereo at part '+k);
}
console.log('300 s stereo, 220 streamed parts, 64 MiB');
// Play the print from its new id. Service requests at live block cadence.
player.live();
clip0.media=print;
X.load(player,{song});
player.openStems();
player.call('transport',{mode:'SONG',metro:false,rec:false});
player.call('play');
/** @type {Set<number>} */
const heard=new Set();
for(let f=0;f<frames;f+=128) {
  if(!(f%1536)){
    player.idle();
    await player.stream((media,k)=>{assert.equal(media,print);heard.add(k);return tk.stored(media,k);});
  }
  player.process(128);
  if(f%65536===512){
    const [l,r]=player.stem(0,128);
    assert.ok((l[0]??0)>.04 && (r[0]??0)<-.08,'playing part '+(f>>16));
  }
}
assert.equal(heard.size,220);
assert.equal(live.HEAPU8.byteLength,64*1048576);
console.log('Played the print through the second 64 MiB engine');
// The compact import path must also avoid the old packed-take ceiling.
const packed=await tk.put(0,{name:'Packed',rate,pack:1},frames,k=>tk.part(id,k));
assert.deepEqual(tk.picture(packed),overview);
assert.ok(tk.info(packed)?.pack && tk.info(packed)?.away);
assert.equal(stores.parts.size,660);
assert.ok(await tk.stored(packed,219) instanceof Int16Array);
assert.deepEqual(await tk.part(packed,219),await tk.part(id,219));
assert.equal(live.HEAPU8.byteLength,64*1048576);
console.log('300 s packed stereo including the last partial page');
