// Measure the fundamental during the body of the note, after contact.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resonator} from '../tools/instruments/resonator.mjs';
import {engine, SR, ui} from './fourth-kit.mjs';

const bank = JSON.parse(readFileSync(ui('presets/patches.json'),'utf8'));
const tuning = {name:'Bayati',keyed:1,scale:[100,150,300,400,500,600,700,800,900,1000,1100,1200]};
function energy(x,hz) {
  let re=0,im=0;
  const size=Math.floor(.34*SR);
  for(let j=0;j<size;j++){
    const y=x[j+Math.floor(.09*SR)]*(1-Math.cos(2*Math.PI*j/size));
    const a=j*2*Math.PI*hz/SR;
    re+=y*Math.cos(a);im+=y*Math.sin(a);
  }
  return Math.hypot(re,im)/size;
}
for(const name of ['Santur','Gayageum','Haegeum','Gyil']){
  const patch=bank.find(p=>p.name===name+', model').patch;
  assert.equal(patch.instrument.id,name.toLowerCase());
  const start=sound=>engine({v:5,bpm:60,seed:7,key:2,tuning,tracks:[{name,mode:0,level:80,patch:sound}]});
  // A change to defaults alone would also pass the pitch checks. Test
  // the construction against its parent with identical driver controls.
  const raw=resonator(patch);
  assert.equal(raw.ops[0].construction,patch.instrument.id);
  const strike=async sound=>{
    const v=await start(sound);
    v.call('noteOn',0,64,94);
    return v.render(.45).L;
  };
  const built=await strike(raw);
  delete raw.ops[0].construction;
  const parent=await strike(raw);
  const difference=built.reduce((sum,x,i)=>sum+(x-parent[i])**2,0);
  assert(difference>.001*parent.reduce((sum,x)=>sum+x*x,0),name+' construction has no effect');
  const e=await start(patch);
  for(const k of [62,64,76]){
    e.call('noteOn',0,k,94);
    const {L}=e.render(.7);
    assert(L.every(Number.isFinite));
    const hz=440*2**((k-69-(k%12===4?.5:0))/12);
    const peaks=Array.from({length:81},(_,i)=>({c:i-40,a:energy(L,hz*2**((i-40)/1200))}));
    const {c,a}=peaks.sort((x,y)=>y.a-x.a)[0];
    console.log(name,k,c,'cents',a.toFixed(5));
    assert(a>1e-5 && Math.abs(c)<5,name+' note '+k);
    e.call('noteOff',0,k);
    e.render(.7);
  }
}
