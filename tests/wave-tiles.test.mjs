// Worker input and cache eviction without a browser or an audio device.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import '../ui/os/app/reference-math.js';
/** @typedef {{ part: number; levels: Uint8Array }} TileResult */
/** @typedef {{ new (source: { frames: number; read(k: number): Promise<Float32Array> }): { source: { frames: number }; bands: Map<number, unknown>; remember(k: number, levels: Uint8Array): void; draw(ctx: object, range: { first: number; last: number; reverse?: boolean; ink?: string; spectrum?: boolean }, w: number, h: number): void } }} WaveViewCtor */
/** @param {unknown} v @returns {v is TileResult} */
function isTileResult(v) { return typeof v === 'object' && v !== null && 'levels' in v && ArrayBuffer.isView(v.levels); }
/** @param {unknown} v @returns {v is WaveViewCtor} */
function isWaveViewCtor(v) { return typeof v === 'function'; }
/** @type {unknown} */
let result;
/** @type {{ referenceMath: unknown; importScripts(): void; postMessage(data: unknown): void; onmessage?: (e: { data: { x: Float32Array; rate: number; part: number } }) => void }} */
const worker={referenceMath:Reflect.get(globalThis,'referenceMath'),importScripts(){},postMessage(data){result=data;}};
runInNewContext(readFileSync(new URL('../ui/clip-analysis.js',import.meta.url),'utf8'),worker);
const x=Float32Array.from({length:65536*2},(_,i)=>i%2?0:Math.sin(i*.08));
assert.ok(worker.onmessage);
worker.onmessage({data:{x,rate:48000,part:0}});
assert.ok(isTileResult(result));
const levels=result.levels;
assert.equal(levels.length,64*192);
for(let j=0;j<64;j++){
  const left=levels.subarray(j*192,j*192+96);
  const right=levels.subarray(j*192+96,(j+1)*192);
  assert.ok(Math.max(...left)>120);
  assert.equal(Math.max(...right),0);
}
/** @type {{ S88WaveView?: unknown }} */
const win={};
Object.assign(globalThis,{window:win,document:{createElement:()=>({getContext:()=>({
  createImageData:(/** @type {number} */ w,/** @type {number} */ h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){},drawImage(){}
})})}});
await import('../ui/kit/wave-view.js');
assert.ok(isWaveViewCtor(win.S88WaveView));
const view=new win.S88WaveView({frames:65536*220,read:async()=>x});
for(let k=0;k<220;k++) view.remember(k,result.levels);
assert.equal(view.bands.size,32);
let drawn=0;
view.draw({drawImage(){drawn++;},fillRect(){},save(){},restore(){},beginPath(){},stroke(){}},
  {first:0,last:view.source.frames,spectrum:true},1089,192);
assert.equal(drawn,220,'coarse overview survives detail tile eviction');
console.log('Independent stereo spectra and 220-part overview with 32 detail tiles');
