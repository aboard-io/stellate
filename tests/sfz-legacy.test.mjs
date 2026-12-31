// The checked-in engine is a read-only reference. Use the same library pieces
// and compare both channels through attack, loop wrap, and release.
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {existsSync,readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

/**
 * @typedef {{
 *   HEAPF32: Float32Array;
 *   lengthBytesUTF8(s: string): number;
 *   stringToUTF8(s: string, p: number, n: number): void;
 *   UTF8ToString(p: number): string;
 *   _malloc(n: number): number;
 *   _free(p: number): void;
 *   _s88_init(rate: number, block: number): void;
 *   _s88_call(a: number, b: number): number;
 *   _s88_process(n: number): void;
 *   _s88_out_left(): number;
 *   _s88_out_right(): number;
 * }} LegacyEngineModule
 * @typedef {{
 *   (opts: { wasmBinary: Buffer }): Promise<LegacyEngineModule>;
 *   pieces(m: LegacyEngineModule): {
 *     list(kind: string, meta: string, bytes: number): boolean;
 *     run<T>(read: (file: string, start: number, n: number) => Uint8Array, fn: () => T): T;
 *   };
 *   wavData(wave: Buffer): { at: number; bytes: number };
 * }} LegacyEngineFactory
 */

/** @param {unknown} v @returns {v is LegacyEngineFactory} */
function isEngineFactory(v) {
  return typeof v === 'function' && 'pieces' in v && typeof v.pieces === 'function'
    && 'wavData' in v && typeof v.wavData === 'function';
}

const require=createRequire(import.meta.url);
const wave=readFileSync('ui/samples.wav'),meta=readFileSync('ui/samples.json','utf8');
/** @param {string} dir @param {string} name */
async function render(dir,name) {
  const base=resolve(dir,'s88engine'), rawE=require(base+'.js');
  assert.ok(isEngineFactory(rawE));
  const E = rawE;
  const m=await E({wasmBinary:readFileSync(base+'.wasm')});
  m._s88_init(48000,128);
  const P=E.pieces(m),{at,bytes}=E.wavData(wave);
  P.list('library',meta,bytes);
  /** @param {string} s */
  const str=s=>{const n=m.lengthBytesUTF8(s)+1,p=m._malloc(n);m.stringToUTF8(s,p,n);return p;};
  /** @param {string} c @param {...unknown} args */
  const call=(c,...args)=>P.run((_file,start,n)=>wave.subarray(at+start,at+start+n),()=>{
    const a=str(c),b=str(JSON.stringify(args)),r=m.UTF8ToString(m._s88_call(a,b));
    m._free(a);m._free(b);return JSON.parse(r);
  });
  /** @type {number[]} */
  const out=[];
  const patch={ops:[{type:'SAMPLE',sample:name,rrMode:1,level:100,env:{a:1,d:10,s:90,r:60}}]};
  assert.equal(call('setSong',{v:5,tracks:[{mode:0,patch}]}),true);
  for(let i=0;i<670;i++){
    if(i===30) call('noteOn',0,60,87);
    if(i===65) call('noteOn',0,74,121);
    if(i===550) {call('noteOff',0,60,64);call('noteOff',0,74,64);}
    m._s88_process(128);
    for(const addr of [m._s88_out_left(),m._s88_out_right()]) out.push(...m.HEAPF32.subarray(addr>>2,(addr>>2)+128));
  }
  assert(out.some(x=>Math.abs(x)>.001));
  return Buffer.from(Float32Array.from(out).buffer);
}
const reference = process.env.S88_ENGINE_WAS || 'ui';
const candidate = process.env.S88_ENGINE_DIR || 'build/engine';
// A partial build or a missing explicitly selected candidate is an error.
/** @param {string} dir */
const absent = dir => ['js','wasm'].every(ext => !existsSync(resolve(dir,'s88engine.'+ext)));
const skip = absent(reference)
  ? 'No legacy s88engine.js and .wasm in ' + reference + '. Set S88_ENGINE_WAS to the reference directory.'
  : !process.env.S88_ENGINE_DIR && absent(candidate)
    ? 'No comparison engine. Run JOBS=2 S88_ENGINE_DIR=build/engine sh wasm/build.sh or set S88_ENGINE_DIR.'
    : false;
for (const name of ['GRAND PIANO','CELLO','KALIMBA']) {
  test(name + ' matches 85,760 stereo frames from the legacy engine', {skip}, async () => {
    const ref = await render(reference,name), actual = await render(candidate,name);
    assert.equal(actual.length,85760*8);
    assert(ref.equals(actual),name);
  });
}
