// Exercise the compiled mix path with simultaneous white-noise probes.
// No transport, score, sample library or audio device is needed.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const Engine=createRequire(import.meta.url)('../ui/s88engine.js');
const wasmBinary=readFileSync(new URL('../ui/s88engine.wasm',import.meta.url));
const track={level:100,mode:0,pan:0,patch:{algo:11,filter:0,level:100,ops:[
  {type:'OSC',wave:6,level:100,env:{a:0,d:0,s:100,r:1}}
]}};
async function probe(drive,on,live=false,group=0){
  const e=await Engine({wasmBinary,print(){},printErr(){}});
  e._s88_init(48000,128);
  const str=s=>{
    const n=e.lengthBytesUTF8(s)+1,p=e._malloc(n);
    e.stringToUTF8(s,p,n);return p;
  };
  const call=(cmd,...args)=>{
    const a=str(cmd),b=str(JSON.stringify(args));
    const out=JSON.parse(e.UTF8ToString(e._s88_call(a,b)));
    e._free(a);e._free(b);return out;
  };
  const mix={glue:0,tape:0,limiter:0,monoBass:0,dither:0,consoleDrive:drive,consoleOn:on};
  const song={v:4,master:85,bpm:120,mix,tracks:[group?{...track,out:1}:track,track],groups:Array.from({length:group},(_,i)=>({level:100,pan:0,out:i+1<group?i+2:0}))};
  assert.equal(call('setSong',JSON.stringify(song)),true);
  call('noteOn',0,60,120);call('noteOn',1,60,120);
  const out=[];
  for(let b=0;b<48;b++){
    if(live && b===8)assert.equal(call('setValues',[[['mix','consoleDrive'],90]]),true);
    if(live && b===28)assert.equal(call('setValues',[[['mix','consoleOn'],0]]),true);
    e._s88_process(128);
    const p=e._s88_out_left()>>2;
    out.push(...e.HEAPF32.subarray(p,p+128));
  }
  assert.ok(out.every(Number.isFinite));
  return out;
}
const clean=await probe(0,1), bypass=await probe(90,0), wet=await probe(90,1), live=await probe(0,1,true);
const delta=(a,b)=>a.reduce((m,x,i)=>Math.max(m,Math.abs(x-b[i])),0);
assert.ok(clean.some(x=>Math.abs(x)>.005),'probe produced no output');
assert.equal(delta(clean,bypass),0);
assert.ok(delta(clean,wet)>.00001,'color had no effect');
assert.equal(delta(clean.slice(0,1024),live),0);
assert.ok(delta(clean.slice(2000,3500),live.slice(2000,3500))>.00001);
assert.ok(delta(clean.slice(-512),live.slice(-512))<1e-6,'bypass did not settle');
const bus=await probe(90,1,false,1);
const cascade=await probe(90,1,false,2);
console.log({peakDelta:delta(clean,wet),unityBusDelta:delta(wet,bus)});
assert.ok(delta(wet,cascade)<1e-5,'nested unity subgroups added coloration');
assert.ok(delta(wet,bus)<1e-5,'unity subgroup added coloration');
