// Load the same ES modules, in the same order, with no DOM or CommonJS scope.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {banks} from './banks.mjs';
const engine=process.env.S88_ENGINE_DIR || 'ui';
const read = file => readFileSync(file, 'utf8');
const files = JSON.parse(read('ui/web-backend.js').match(/const ENGINE = (\[.*?\]);/)[1].replaceAll("'", '"'));
const boot=Promise.withResolvers();
globalThis.sampleRate=48000;
globalThis.currentTime=globalThis.currentFrame=0;
const results=[];
globalThis.AudioWorkletProcessor = class {
  port={postMessage(m){
    if (m.type==='ready') boot.resolve();
    if (m.type==='error') boot.reject(Error(m.message));
    if (m.type==='result') results.push(JSON.parse(m.json));
  }};
};
let processor;
globalThis.registerProcessor = (name,ctor) => processor = ctor;
for (const url of ['faults.js', ...files]) {
  const file = url.split('?')[0];
  const path = (file==='s88engine.js'?engine:'ui')+'/' + file;
  console.log('module',path);
  await import('data:text/javascript;base64,' + Buffer.from(read(path)).toString('base64'));
}
assert.ok(processor);
const program=await WebAssembly.compile(readFileSync(engine+'/s88engine.wasm'));
// No process in AudioWorkletGlobalScope. Otherwise the generated loader
// branches into its CommonJS file reader even with a precompiled program.
const saved=globalThis.process;
let node;
try {
  globalThis.process=undefined;
  node=new processor({processorOptions:{program}});
  await boot.promise;
} finally { globalThis.process=saved; }
const m=node.m;
const heap=label=>{
  const [high,used,,size]=[0,1,2,3].map(i=>m._s88_heap(i));
  console.log(label,{used,high,size});
  assert.ok(high<=size && size===64*1048576 && used>0);
};
heap('ready');
banks(m,globalThis.S88Engine);
heap('banks');
const call=(cmd,...args)=>{
  node.port.onmessage({data:{type:'call',cmd,args,id:1}});
  assert.equal(results.length,1,cmd);
  return results.shift();
};
const river=read('ui/songs/river.json');
assert.equal(call('setSong',river),true);
heap('River');
call('play');
let peak=0;
for(let i=0;i<375;i++){
  m._s88_process(128);
  const at=m._s88_out_left()>>2;
  for (const x of m.HEAPF32.subarray(at,at+128)) peak=Math.max(peak,Math.abs(x));
}
assert.ok(peak>.01);
heap('playing');
const s=JSON.parse(river);
const labs=['FUZZLAB','FILTERLAB','LIMITLAB','FREQLAB','DELAYLAB','VERBLAB','MODLAB','PITCHLAB','BEATLAB'];
s.tracks[2].inserts=labs.map(type=>({type,on:1,mix:65}));
assert.equal(call('setSong',JSON.stringify(s)),true);
for(let i=0;i<32;++i) m._s88_process(128);
heap('River with nine labs');
assert.deepEqual(JSON.parse(call('getSong')).tracks[2].inserts.map(x=>x.type),labs);
assert.deepEqual(JSON.parse(m.UTF8ToString(m._s88_status(0))).left||[],[]);
heap('after song readback');
