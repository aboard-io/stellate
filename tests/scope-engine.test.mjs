// S88_ENGINE_DIR=build/mine node tests/scope-engine.test.mjs
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import fs from 'node:fs';
const require=createRequire(import.meta.url);
const H=require('./headless.js').boot();
await H.ready;
require('../ui/export-core.js');
const X=window.S88Export=globalThis.S88Export;
require('../ui/export-page.js');
const dir=process.env.S88_ENGINE_DIR||'build/mine';
const factory=require('../'+dir+'/s88engine.js'), program=fs.readFileSync(dir+'/s88engine.wasm');
const {S88:M,S88C:C,S88ExportPage:page}=window;
async function render(probe) {
  const eng=await X.openEngine(factory,{program},48000);
  const job=page.plan(M.song,{range:'bars',from:1,to:1,rate:48000,tail:0,format:'32f'});
  const samples=[[],[]];
  await X.render(eng,{...job,probe,mix:false},{samples(l,r){samples[0].push(...l);samples[1].push(...r);}});
  assert.equal(samples[0].length,96000);
  assert.ok(samples[0].some(x=>Math.abs(x)>.001),JSON.stringify(probe));
  return samples;
}
for(const preset of ['snare-attack','bowed-wave','bars-in-stereo']) {
  C.get('song.init').run();
  assert.ok(C.exec('tabletop.use',{t:0,preset}));
  const instrument=await render([2,0,0,0,1]);
  const mix=await render();
  if(preset==='snare-attack') {
    assert.notDeepEqual(instrument,await render([0,0,-1,0,1]));
    const [input,output]=await render([0,0,0,0,2]);
    assert.notDeepEqual(input,output);
  }
  assert.ok(C.exec('scope.source',{scope:2,key:'A',bus:-1}));
  assert.deepEqual(mix,await render(),'the probe must be passive');
  console.log('ok  ',preset,'audible instrument, unchanged stereo mix');
}
// Run the actual listener with the worker's render in-process. Exercise a
// fresh engine for each measurement, including the film's measurement pass.
for(const name of ['scope-engine','video-synth/signal','video-synth/beam','video-synth/listen','video-synth/play'])
  require('../ui/'+name+'.js');
const {S88VideoPlay:play,S88VideoListen:line}=window;
window.S88Web={exportRoms:()=>[]};
page.listenWorker=async({job,measure})=>{
  const eng=await X.openEngine(factory,{program},48000);
  await X.render(eng,{...job,mix:false},{samples:measure});
};
async function frame(n) {
  const missing=[];
  play.frame(2,n,missing,M.song);
  await Promise.all(missing);
  const result=play.frame(2,n,[],M.song).stages;
  assert.ok(!result.failed && result.sweep.a.some(x=>Math.abs(x)>.001));
  return result.Out;
}
assert.ok(C.exec('scope.source',{scope:2,key:'A',thing:0}));
await frame(0);
let picture;
for(let n=1;n<=12;n++) picture=await frame(n);
play.release();
assert.deepEqual(await frame(12),picture);
const [l,r]=await render();
const end=line.print(M.song,Float32Array.from(l),Float32Array.from(r),0,0);
assert.deepEqual(await frame(12),picture);
end();play.release();
assert.ok(C.exec('scope.source',{scope:2,key:'A',bus:-1}));
const master=await frame(12);
play.release();
const finish=line.print(M.song,Float32Array.from(l),Float32Array.from(r),0,0);
assert.deepEqual(await frame(12),master);
finish();play.release();
console.log('ok   real Table and master frame 12 identical across playback and print, cold seek matches');
