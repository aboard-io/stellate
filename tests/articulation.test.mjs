// Isolated notes through the shipping engine, using one pattern and no sample banks.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const read=f=>readFileSync(new URL('../ui/'+f,import.meta.url));
const window={};
const fetch=async f=>({ok:true,text:async()=>read(f).toString()});
for(const f of ['os/core/spl.js','studio/lib/spl-bridge.js','model.js','studio/lib/model-tuning.js','studio/lib/model-kit.js'])
  runInNewContext(read(f).toString(),{window,fetch,performance,structuredClone,TextEncoder,TextDecoder,console});
const spl=window.S88SplBridge;
await spl.ensureReady();
const kit=window.S88ModelKit.build(spl.meta,spl.neural9Instrument);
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
async function render(id,dst='',from=0,to=8,value=127,velocity=100){
  const {patch,kit:pads}=await kit.preset(id);
  const vals=Array.isArray(value)?value:Array(16).fill(0).fill(value,from,to);
  const pattern={name:'A',len:16,notes:[{n:pads?0:60,s:0,l:id==='piano_grand'?3:8,v:velocity}],lanes:dst?[{dst,vals}]:[]};
  call('stop');call('allOff');
  assert.ok(call('setSong',JSON.stringify({v:4,bpm:120,tracks:[{mode:pads?3:0,kit:pads,patch,patterns:[pattern]}],machine:{dac:'CLEAN'}})));
  blocks(32);call('transport',{mode:'PATTERN'});call('play');
  return blocks(700);
}
for(const [id,controls] of [['wnd_alto',['WIND BREATH','EMBOUCHURE','WIND TONGUE','VIBRATO','WIND GROWL']],['brs_trombone',['SLIDE','FLUTTER','BRASS MUTE']],['piano_grand',['SUSTAIN PEDAL','SOSTENUTO','SOFT PEDAL']]]){
 const plain=await render(id);
 assert.ok(rms(plain)>.0001,id);
 for(const dst of controls){
  const x=await render(id,dst,dst==='SOSTENUTO'?1:0,8,dst==='EMBOUCHURE'?80:127);
  assert.ok(rms(x.map((v,i)=>v-plain[i]))>.0001,dst);
  if(dst==='SUSTAIN PEDAL'||dst==='SOSTENUTO'){
    const tail=a=>rms(a.slice(30000,41000));
    assert.ok(tail(x)>10*tail(plain),dst+' keeps the released key ringing');
    assert.ok(rms(x.slice(76000))<tail(x)/20,dst+' damps on lift');
    if(dst==='SOSTENUTO'){
      const early=await render(id,dst,0);
      assert.ok(tail(early)<tail(x)/10,'a key struck after capture is free');
    }
  }
  if(dst==='SOFT PEDAL')assert.ok(rms(x.slice(0,11000))<.9*rms(plain.slice(0,11000)));
 }
}
for(const id of ['flute','wnd_alto','great']){
 const levels=[];
 for(const vel of [36,80,115])levels.push(rms((await render(id,'',0,8,0,vel)).slice(0,33000)));
 const [quiet,mid,loud]=levels;
 assert.ok(quiet>.0001);
 if(id==='great')assert.ok(Math.abs(loud/quiet-1)<.01,'fixed wind supply');
 else assert.ok(loud>mid && mid>quiet && loud>quiet*1.5,id+' dynamics');
}
console.log('Articulation lanes and wind dynamics passed');

// Two identical starts, including collision seeds. The curves must diverge
// only after the gesture and while the original voice is still sounding.
async function gesture(id,dst,rest,change,step=2){
  const run=async value=>{
    e=await engine({wasmBinary});
    e._s88_init(48000,128);
    return render(id,dst,0,8,Array(16).fill(rest).fill(value,step));
  };
  const a=await run(rest),b=await run(change);
  const error=b.map((v,i)=>v-a[i]);
  const tag=id+' '+dst;
  if(step)assert.equal(rms(error.slice(0,step*6000-128)),0,tag+' changed early');
  assert.ok(rms(error.slice(step*6000,47500))>1e-6,tag+' had no effect');
  assert.ok(a.every(v=>Math.abs(v)<1.2)&&b.every(v=>Math.abs(v)<1.2),tag+' peak');
}
for(const [id,controls] of Object.entries({
  ...Object.fromEntries(['violin','viola','cello','arcoBass'].map(id=>{
    const op=kit.models.find(m=>m.id===id).create();
    return [id,[['BOW PRESSURE',op.pos,33],['BOW SPEED',op.posZ,24],['CONTACT POINT',op.posY,100],
      ['CONTACT DAMPING',23,120],['VIBRATO',0,96]]];
  })),
  ...Object.fromEntries(['oboe','englishHorn','bassoon','contra'].map(id=>[id,[
    ['WIND BREATH',kit.models.find(m=>m.id===id).create().pos,71],['EMBOUCHURE',43,70],
    ['WIND TONGUE',10,110],['WIND GROWL',0,80],['VIBRATO',0,85]
  ]])),
  ...Object.fromEntries(['brs_trumpet','brs_horn','brs_tuba'].map(id=>[id,[
    ['WIND BREATH',kit.models.find(m=>m.id===id).create().pos,105],['EMBOUCHURE',64,86],
    ['WIND TONGUE',10,110],['FLUTTER',0,95],['BRASS MUTE',0,100],['VIBRATO',0,85]
  ]])),
  brs_trombone:[['WIND TONGUE',10,110]],
  accordion:[['WIND BREATH',105,45],['REED GAP',64,33],['REED BANK',110,8],['CONTACT DAMPING',0,120]],
  bayan:[['HEAD PRESSURE',0,99],['CONTACT DAMPING',10,127],['HAND STRIKE',30,120,0],['CONTACT POINT',26,110,0],['HAND ROLL',0,80]],
  shaker:[['SHAKE ENERGY',0,120]],
  'Acoustic · Hands':[['HAND STRIKE',20,120,0],['HEAD PRESSURE',0,110,1],['HAND ROLL',0,100,1]]
})){
  for(const args of controls)await gesture(id,...args);
  console.log(id+' gesture timing passed');
}

// A stationary bow cannot start a string. Lifting a moving bow leaves stored
// energy in the string and plate modes, followed by a natural decay.
async function celloStroke(dst,start,end){
  e=await engine({wasmBinary});
  e._s88_init(48000,128);
  return render('cello',dst,0,8,Array(16).fill(start).fill(end,2));
}
const moving=await celloStroke('BOW SPEED',88,88);
const still=await celloStroke('BOW SPEED',64,64);
const lifted=await celloStroke('BOW PRESSURE',114,0);
const shifted=await celloStroke('CONTACT POINT',18,88);
const sustain=a=>a.slice(32000,47000);
assert.ok(rms(sustain(moving))>.001);
assert.ok(rms(sustain(still))<.01*rms(sustain(moving)),'stationary bow excited the string');
assert.ok(rms(lifted.slice(12400,13200))>.001,'lifting the bow muted the resonator');
assert.ok(rms(sustain(lifted))<.3*rms(sustain(moving)),'bow pressure did not release');
const a=sustain(moving),b=sustain(shifted);
const correlation=a.reduce((s,x,i)=>s+x*b[i],0)/(a.length*rms(a)*rms(b));
assert.ok(Math.abs(correlation)<.98,'moving the contact only changed gain');
console.log('Cello bow rest, release and contact checks passed');

// The long double reed used to split into two registers under steady breath.
// The waveform must repeat at the key period and not at half that period.
const contra=(await kit.preset('contra')).patch;
for(const key of [38,41,46,49]){
  e=await engine({wasmBinary});
  e._s88_init(48000,128);
  assert.ok(call('setSong',JSON.stringify({v:4,tracks:[{mode:0,patch:contra}],machine:{dac:'CLEAN'}})));
  blocks(32);
  call('noteOn',0,key,80);
  blocks(112);
  const x=blocks(128);
  const period=48000/(440*2**((key-69)/12));
  function match(samples){
    const lag=Math.round(samples);
    let xy=0,xx=0,yy=0;
    for(let i=lag;i<x.length;i++){
      xy+=x[i]*x[i-lag];xx+=x[i]**2;yy+=x[i-lag]**2;
    }
    return xy/Math.sqrt(xx*yy);
  }
  assert.ok(match(period)>.8 && match(period)>match(period/2)+.05,
    'contrabassoon register '+key+' '+match(period)+' '+match(period/2));
}
console.log('Contrabassoon register checks passed');
