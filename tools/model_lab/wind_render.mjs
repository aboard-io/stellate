// JSON jobs on stdin. Float32 mono on stdout, except the stereo factory audit.
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {banks} from '../../tests/banks.mjs';
import assert from 'node:assert/strict';

/**
 * @typedef {{
 *   HEAPU8: Uint8Array;
 *   HEAPF32: Float32Array;
 *   _malloc(n: number): number;
 *   _free(p: number): void;
 *   UTF8ToString(p: number): string;
 *   _s88_init(rate: number, block: number): void;
 *   _s88_call(cmd: number, args: number): number;
 *   _s88_process(n: number): void;
 *   _s88_out_left(): number;
 *   _s88_out_right(): number;
 *   _labReed?(i: number, j: number, value: number): void;
 *   _labBrass?(i: number, j: number, value: number): void;
 * }} WindEngine
 * @typedef {(opts: { wasmBinary: Buffer; print(): void }) => Promise<WindEngine>} WindEngineFactory
 * @typedef {{ name: string; patch: { instrument?: { id?: string; controls?: Record<string, number> }; lfo?: { depth?: number }[] } }} BankPreset
 */

const require = createRequire(import.meta.url);
/** @param {unknown} v @returns {v is BankPreset[]} */
function isBank(v) { return Array.isArray(v); }
/** @param {unknown} v @returns {v is WindEngineFactory} */
function isEngineFactory(v) { return typeof v === 'function'; }

const rawBank = require('../../ui/presets/patches.json');
assert.ok(isBank(rawBank), 'presets bank');
const bank = rawBank;
const engineDir = process.env.S88_ENGINE_DIR;
assert.ok(engineDir, 'S88_ENGINE_DIR');
const dir = resolve(engineDir);
const rawEngine = require(dir+'/s88engine.js');
assert.ok(isEngineFactory(rawEngine), 's88engine factory');
const Engine = rawEngine;
const wasmBinary = readFileSync(dir+'/s88engine.wasm');
/** @type {WindEngine | undefined} */
let e;
async function fresh() {
  e = await Engine({wasmBinary,print(){}});
  e._s88_init(48000,128);
  banks(e,Engine);
}
/** @param {string} name @param {...unknown} args */
function call(name,...args) {
  assert.ok(e, 'engine');
  const eng = e;
  /** @param {string} s */
  function ptr(s) {
    const b = Buffer.from(s+'\0'), p = eng._malloc(b.length);
    eng.HEAPU8.set(b,p);
    return p;
  }
  const a = ptr(name), b = ptr(JSON.stringify(args));
  const r = JSON.parse(eng.UTF8ToString(eng._s88_call(a,b)));
  eng._free(a);
  eng._free(b);
  return r;
}
/** @param {number} n @param {import('node:crypto').Hash} [hash] */
function blocks(n, hash) {
  assert.ok(e, 'engine');
  const eng = e;
  const x = new Float32Array(128*n);
  for (let i=0;i<n;++i) {
    eng._s88_process(128);
    const l=eng._s88_out_left()>>2, r=eng._s88_out_right()>>2;
    if (hash) {
      for (const at of [l,r]) {
        const bytes = new Uint8Array(eng.HEAPF32.buffer, at * 4, 128 * 4);
        hash.update(bytes);
        if (process.argv[3]==='pcm') process.stdout.write(Buffer.from(bytes));
      }
    } else for(let j=0;j<128;++j) x[i*128+j]=((eng.HEAPF32[l+j] ?? 0)+(eng.HEAPF32[r+j] ?? 0))*.5;
  }
  assert.ok(x.every(Number.isFinite));
  return Buffer.from(x.buffer);
}
/** @param {object} patch */
function load(patch) {
  assert.ok(call('setSong',JSON.stringify({v:5,tracks:[{patch,mode:0,sends:[0,0,0]}],
    machine:{dac:'CLEAN'},mix:{monoBass:0,comp:0,tape:0,limiter:0,dither:0}}), 1));
  blocks(16);
}
if(process.argv[2]==='audit') {
  for (const {name,patch} of bank) {
    await fresh();
    load(patch);
    const hash=createHash('sha256');
    for(const [k,v] of /** @type {const} */ ([[49,62],[67,106]])) {
      call('noteOn',0,k,v);
      blocks(111,hash);
      call('noteOff',0,k);
      blocks(49,hash);
    }
    if (process.argv[3]!=='pcm') console.log(hash.digest('hex'),name);
    else await new Promise(done=>setImmediate(done)); // let the pipe flush between patches
  }
} else {
  await fresh();
  /** @type {[string, [number, number, number, number][], [number, number | string, number][] | undefined][]} */
  const jobs = JSON.parse(readFileSync(0,'utf8'));
  for (const [id,events,settings] of jobs) {
    const item=bank.find(p=>p.patch.instrument?.id===id || (id==='contrabassoon' && p.name==='Contrabassoon, model'));
    assert.ok(item,id);
    const patch = structuredClone(item.patch);
    // Only the isolated measurement build exports these setters.
    for (const [i,j,value] of settings || []) {
      if ((j==='reed' || j==='throat') && patch.instrument?.controls) patch.instrument.controls[j]=value;
      else if (typeof j === 'number' && e) (i<8 ? e._labReed : e._labBrass)?.(i,j,value);
    }
    if (process.argv[2]==='measure' && patch.lfo?.[0]) Reflect.set(patch.lfo[0], 'depth', 0);
    load(patch);
    for (const [k,v,on,off] of events) {
      call('noteOn',0,k,v);
      process.stdout.write(blocks(on));
      call('noteOff',0,k);
      process.stdout.write(blocks(off));
    }
  }
}
