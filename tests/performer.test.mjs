// Isolated notes through the shipping engine, using repeated key presses and no sample banks.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const read=f=>readFileSync(new URL('../ui/'+f,import.meta.url));
const window={};
const fetch=async f=>({ok:true,text:async()=>read(f).toString()});
for(const f of ['os/core/spl.js','spl-bridge.js','model.js','model-tuning.js','model-kit.js'])
  runInNewContext(read(f).toString(),{window,fetch,performance,structuredClone,TextEncoder,TextDecoder,console});
const spl=window.S88SplBridge;
await spl.ensureReady();
const kit=window.S88ModelKit.build(spl.meta,spl.physicalInstrument);
const engine=require('../ui/s88engine.js'), wasmBinary=read('s88engine.wasm');
let e=await engine({wasmBinary});
e._s88_init(48000,128);
function call(cmd,...args){
  const str=s=>{const b=Buffer.from(s+'\0'),p=e._malloc(b.length);e.HEAPU8.set(b,p);return p};
  const a=str(cmd),b=str(JSON.stringify(args));
  const result=JSON.parse(e.UTF8ToString(e._s88_call(a,b)));
  e._free(a);e._free(b);return result;
}
function blocks(n){
  const a=new Float32Array(n*128);
  for(let i=0;i<n;++i){
    e._s88_process(128);
    const p=e._s88_out_left()>>2;
    a.set(e.HEAPF32.subarray(p,p+128),128*i);
  }
  assert.ok(a.every(Number.isFinite));
  return a;
}
const rms=a=>Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length);
const codec=require('../ui/song-pack.js');
const performanceState=()=>JSON.parse(e.UTF8ToString(e._s88_status(0))).performance[0];
async function probe(patch,change=null,key=60){
  e=await engine({wasmBinary});
  e._s88_init(48000,128);
  const mix={monoBass:0,comp:0,tape:0,limiter:0,dither:0};
  assert.ok(call('setSong',JSON.stringify({v:5,mix,tracks:[{mode:0,patch}],machine:{dac:'CLEAN'}})));
  blocks(32);
  call('noteOn',0,key,82);
  const a=blocks(70);
  const status=performanceState();
  if(patch.player){
    assert.equal(status.contacts[0][0],key);
    assert.ok(status.bow>0 && status.bow<1 && status.air<1 && status.pressure<1);
  }else assert.equal(status,null);
  if(change!==null)assert.ok(call('setValues',[[['tracks',0,'patch','player'],change]]));
  const b=blocks(96);
  call('noteOff',0,key);
  const lift=blocks(25);
  assert.equal(performanceState(),null);
  call('noteOn',0,key,82);
  const c=blocks(94);
  assert.ok(rms(c)>1e-6,patch.name+' silent repetition');
  return [a,b,c,lift];
}
const delta=(a,b)=>rms(a.map((x,i)=>x-b[i]));
for(const id of ['piano_grand3','gtr_nylon','cello','wnd_alto','brs_horn','flute','clarinet','great','accordion','stringMaterial']){
  const {patch}=await kit.preset(id);
  assert.ok(patch.player>0,id);
  patch.handling=37;
  const saved=codec.decodePreset(codec.encodePreset({patch}))?.patch;
  assert.ok(saved);
  assert.equal(saved.handling,37);
  assert.equal(saved.player,patch.player);
  if(id==='piano_grand3')assert.equal(saved.sympathy,patch.sympathy);
  const manual={...patch,player:0};
  const a=await probe(patch),b=await probe(manual);
  assert.ok(delta(a[2],b[2])>1e-7,id+' gesture has no effect');
  if(id==='piano_grand3'){
    for(const wave of [2,3]){
      const alias={...patch,ops:patch.ops.map(o=>o.type==='PIANO'?{...o,wave}:o)};
      const difference=delta(a[0],(await probe(alias))[0]);
      if(wave===2) assert.ok(difference>1e-6,'upright has its own voice');
      else assert.equal(difference,0,'unassigned piano wave retains the grand');
    }
    const pedal={...patch,ops:patch.ops.map(o=>o.type==='PIANO'?{...o,wave:1}:o)};
    assert.ok(delta(a[0],(await probe(pedal))[0])>1e-6,'fixed soft pedal on Grand 3');
    const smooth={...patch,handling:0};
    assert.equal(delta(a[0],(await probe(smooth))[0]),0,'middle C stays unchanged');
    const quiet=(await probe(smooth,null,84))[0];
    const grain=(await probe(patch,null,84))[0];
    assert.ok(delta(grain,quiet)>.01*rms(quiet),'treble contact');
    assert.ok(Math.abs(20*Math.log10(rms(grain)/rms(quiet)))<2,'treble attack level');
  }
  if(id==='gtr_nylon'){
    const quiet=await probe({...patch,handling:0});
    assert.ok(delta(a[3],quiet[3])>1e-7,'finger lift control');
  }
  if(id==='great'||id==='cello'){
    const back=await probe(manual,patch.player);
    assert.equal(delta(b[0],back[0]),0);
    assert.ok(delta(b[1],back[1])>1e-7,id+' enable while held');
    const c=await probe(patch,0);
    assert.equal(delta(a[0],c[0]),0);
    assert.ok(delta(a[1],c[1])>1e-7,id+' live player edit');
  }
  console.log(id,'Player and sharing passed');
}

// Simultaneous key probes. Validate the same information that Material reads.
for(const id of ['piano_grand3','gtr_nylon','great']){
  const {patch}=await kit.preset(id);
  e=await engine({wasmBinary});e._s88_init(48000,128);
  assert.ok(call('setSong',JSON.stringify({v:5,tracks:[{mode:0,patch}]})));
  blocks(32);
  const keys=id==='piano_grand3'?[48,55,64,67,72]:[48,52,55,60,64];
  for(const k of keys)call('noteOn',0,k,85);
  blocks(100);
  const {contacts,pressure}=performanceState();
  assert.equal(contacts.length,keys.length,id);
  if(id==='piano_grand3'){
    assert.deepEqual(contacts.map(c=>c[1]),[0,0,1,1,1]);
    assert.equal(new Set(contacts.map(c=>c[1]*5+c[2])).size,5);
    assert.ok(contacts.every(c=>c[2]>=0 && c[2]<5));
  }else if(id==='gtr_nylon'){
    assert.equal(new Set(contacts.map(c=>c[3])).size,5);
    assert.ok(contacts.every(([key,,,course,fret])=>[40,45,50,55,59,64][course]+fret===key));
  }
  for(const k of keys.slice(1))call('noteOff',0,k);
  blocks(160);
  assert.equal(performanceState().contacts.length,1);
  assert.ok(performanceState().pressure>pressure);
  call('noteOff',0,keys[0]);
  blocks(50);
  assert.equal(performanceState(),null);
  console.log(id,'held contacts and recovery passed');
}

// Overfill the main voice pool, then release even the displaced keys.
const grand=await kit.preset('piano_grand3');
assert.ok(call('setSong',JSON.stringify({v:5,tracks:[{mode:0,patch:grand.patch}]})));
blocks(40);
for(let k=40;k<76;++k)call('noteOn',0,k,60);
blocks(45);
const crowded=JSON.parse(e.UTF8ToString(e._s88_status(0)));
const active=crowded.heldNotes[0].sort();
assert.ok(active.length>0 && active.length<=32);
assert.deepEqual(crowded.performance[0].contacts.map(c=>c[0]).sort(),active);
for(let k=40;k<76;++k)call('noteOff',0,k);
blocks(190);
assert.equal(performanceState(),null);
call('noteOn',0,60,60);
blocks(15);
assert.ok(performanceState().pressure>.97,'stale held slots after stealing');
console.log('Voice replacement and pressure recovery passed');
