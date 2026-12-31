// Run isolated listening jobs in fresh instances. Never save a modified engine.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {banks} from '../../../tests/banks.mjs';

/**
 * @typedef {{HEAPU8:Uint8Array, HEAPF32:Float32Array,
 * _s88_init(rate:number, block:number):void, _malloc(n:number):number,
 * _free(p:number):void, UTF8ToString(p:number):string,
 * _s88_call(a:number,b:number):number, _s88_process(n:number):void,
 * _s88_out_left():number, _s88_out_right():number}} Engine
 * @typedef {{name:string, patch:{player?:number, instrument?:{controls:Record<string,number>}}}} Preset
 * @typedef {{name:string, player?:number, curve?:number[], notes:[number,number,number,number][]}} Job
 */
const loadModule = createRequire(import.meta.url);
/**
 * @param {unknown} value
 * @returns {value is (options:{wasmBinary:Buffer,print():void})=>Promise<Engine>}
 */
function engineFactory(value){ return typeof value==='function'; }
const dir = '../../../'+(process.argv[2] ?? 'ui')+'/';
const create = loadModule(dir+'s88engine.js');
assert.ok(engineFactory(create));
/** @type {Preset[]} */
const bank = JSON.parse(readFileSync(new URL('../../../ui/presets/patches.json', import.meta.url),'utf8'));
/** @type {{name:string,kit:(Preset['patch'] & {name:string})[]}[]} */
const kits = JSON.parse(readFileSync(new URL('../../../ui/presets/kits.json', import.meta.url),'utf8'));
const conga = kits.find(k=>k.name==='Hand drum kit, model')?.kit.find(p=>p.name==='CONGA');
assert.ok(conga);
const wasm = readFileSync(new URL(dir+'s88engine.wasm', import.meta.url));
/** @type {{original:number[], jobs:Job[]}} */
const {original,jobs} = JSON.parse(readFileSync(0,'utf8'));
assert.equal(original.length,160);
const table = Buffer.from(Float32Array.from(original).buffer);
const offset = wasm.indexOf(table);
assert.ok(offset >= 0 && wasm.indexOf(table,offset+1) === -1);

for (const job of jobs) {
  const wasmBinary = Buffer.from(wasm);
  if (job.curve) {
    assert.equal(job.curve.length,original.length);
    Buffer.from(Float32Array.from(job.curve).buffer).copy(wasmBinary,offset);
  }
  const e = await create({wasmBinary,print(){}});
  e._s88_init(44100,128);
  banks(e,create);
  /** @param {string} text */
  function ptr(text) {
    const b=Buffer.from(text+'\0'), p=e._malloc(b.length);
    e.HEAPU8.set(b,p);
    return p;
  }
  /** @param {string} name @param {...unknown} args */
  function call(name,...args) {
    const a=ptr(name), b=ptr(JSON.stringify(args));
    const result=e.UTF8ToString(e._s88_call(a,b));
    e._free(a);
    e._free(b);
    return JSON.parse(result);
  }
  /** @param {number} n */
  function render(n) {
    const out = new Float32Array(n*2);
    for(let i=0;i<n;i+=128){
      const size=Math.min(128,n-i);
      e._s88_process(size);
      const l=e._s88_out_left()>>2, r=e._s88_out_right()>>2;
      for(let j=0;j<size;j++){
        out[(i+j)*2]=e.HEAPF32[l+j] ?? NaN;
        out[(i+j)*2+1]=e.HEAPF32[r+j] ?? NaN;
      }
    }
    assert.ok(out.every(Number.isFinite));
    return Buffer.from(out.buffer);
  }
  const item=job.name==='CONGA'?{patch:conga}:bank.find(p=>p.name===job.name);
  assert.ok(item,job.name);
  const patch=structuredClone(item.patch);
  if(job.player!==undefined){
    patch.player=job.player;
    const controls=patch.instrument?.controls;
    if(controls && 'expression' in controls) controls.expression=job.player;
  }
  const mix={monoBass:0,comp:0,tape:0,limiter:0,dither:0};
  assert.ok(call('setSong',JSON.stringify({v:5,seed:1,tracks:[{patch,mode:0,sends:[0,0,0]}],mix,machine:{dac:'CLEAN'}}), 1));
  render(4096);
  for(const [key,velocity,on,off] of job.notes){
    call('noteOn',0,key,velocity);
    process.stdout.write(render(on));
    call('noteOff',0,key);
    process.stdout.write(render(off));
  }
}
