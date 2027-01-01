// Isolated notes through the shipping engine, using modeled kit pads without a sample bank.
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
const e=await engine({wasmBinary});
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
const {kit:pads}=await kit.preset('Acoustic · Jazz');
function hit(pad,velocity=100,choke=false){
  call('allOff');
  assert.ok(call('setSong',JSON.stringify({v:5,tracks:[{mode:3,kit:pads}],machine:{dac:'CLEAN'}})));
  blocks(48);
  call('noteOn',0,pad,velocity);
  const attack=blocks(60);
  if(choke)call('noteOn',0,2,velocity);
  const a=blocks(710);
  return Float32Array.from([...attack,...a]);
}
// Fraction of Hann-windowed energy in the strongest narrow spectral peak.
function peakShare(a,start,n=2048){
  const x=Float64Array.from(a.subarray(start,start+n),(v,i)=>v*(.5-.5*Math.cos(2*Math.PI*i/n)));
  let sum=0,peak=0,at=0;
  for(let k=1;k<n/2;k++){
    const coef=2*Math.cos(2*Math.PI*k/n);
    let p=0,q=0;
    for(let i=0;i<n;i++){const v=x[i]+coef*p-q;q=p;p=v;}
    const power=p*p+q*q-coef*p*q;
    sum+=power;
    if(power>peak){peak=power;at=k;}
  }
  return {hz:48000*at/n,share:peak/sum};
}
const at=(a,i)=>rms(a.subarray(i,i+2048));
// What the recordings say (eight closed strokes, two open, twelve crashes at mf and ff): an open hat has no ring over .062
// of a window, a crash has one of .05 to .27 in most, and a closed hat is 20 to 22 dB down after an eighth of a second.
const RING={3:.055,2:.055,7:.12};
for(const velocity of [55,100,125]){
  const closed=hit(2,velocity), open=hit(3,velocity), crash=hit(7,velocity);
  for(const [pad,a,windows] of [
    [2,closed,[0,720]],
    [3,open,[0,6000,12000,24000]],
    [7,crash,[0,6000,12000,24000,48000]]
  ]){
    for(const start of windows){
      const {hz,share}=peakShare(a,start);
      assert.ok(at(a,start)>.0002,pads[pad].name+' cut short');
      assert.ok(share<RING[pad],pads[pad].name+' rang at '+hz+' Hz ('+share+')');
    }
    assert.ok(a.every(x=>Math.abs(x)<1),pads[pad].name+' peak');
  }
  assert.ok(at(closed,6000)<.1*at(open,6000)&&at(closed,6000)<.12*at(closed,0),'closed hat should damp quickly');
  assert.ok(at(crash,72000)>2*at(open,72000),'crash should ring on longer');
  assert.ok(at(hit(3,velocity,true),18000)<.02*at(open,18000)+1.5*at(closed,18000-60*128),'closed hat must choke open hat');
}
assert.ok(peakShare(hit(6),6000).share>.055,'ride lost its tip ping');
console.log('Cymbal spectra, tails and hi-hat choke passed');
