import required from '../tools/compose/required.cjs';
// Measure the fundamental during the body of the note, after contact.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resonator} from '../tools/instruments/resonator.mjs';
import {engine, SR, ui} from './fourth-kit.mjs';

const bank = JSON.parse(readFileSync(ui('presets/patches.json'),'utf8'));
const tuning = {name:'Bayati',keyed:1,scale:[100,150,300,400,500,600,700,800,900,1000,1100,1200]};
function energy(/** @type {Float32Array} */ x,/** @type {number} */ hz) {
  let re=0,im=0;
  const size=Math.floor(.34*SR);
  for(let j=0;j<size;j++){
    const y=required(x[j+Math.floor(.09*SR)])*(1-Math.cos(2*Math.PI*j/size));
    const a=j*2*Math.PI*hz/SR;
    re+=y*Math.cos(a);im+=y*Math.sin(a);
  }
  return Math.hypot(re,im)/size;
}
for(const name of ['Santur','Gayageum','Haegeum','Gyil']){
  const patch=bank.find((/** @type {{name:string}} */ p)=>p.name===name+', model').patch;
  assert.equal(patch.instrument.id,name.toLowerCase());
  const start=(/** @type {object} */ sound)=>engine({v:5,bpm:60,seed:7,key:2,tuning,tracks:[{name,mode:0,level:80,patch:sound}]});
  // A change to defaults alone would also pass the pitch checks. Test
  // the construction against its parent with identical driver controls.
  const raw=resonator(patch);
  assert.equal(raw.ops[0].construction,patch.instrument.id);
  const strike=async (/** @type {object} */ sound)=>{
    const v=await start(sound);
    v.call('noteOn',0,64,94);
    return v.render(.45).L;
  };
  const built=await strike(raw);
  delete raw.ops[0].construction;
  const parent=await strike(raw);
  const difference=built.reduce((sum,x,i)=>sum+(x-required(parent[i]))**2,0);
  assert(difference>.001*parent.reduce((sum,x)=>sum+x*x,0),name+' construction has no effect');
  const e=await start(patch);
  for(const k of [62,64,76]){
    e.call('noteOn',0,k,94);
    const {L}=e.render(.7);
    assert(L.every(Number.isFinite));
    const hz=440*2**((k-69-(k%12===4?.5:0))/12);
    const peaks=Array.from({length:81},(_,i)=>({c:i-40,a:energy(L,hz*2**((i-40)/1200))}));
    const {c,a}=required(peaks.sort((x,y)=>y.a-x.a)[0]);
    console.log(name,k,c,'cents',a.toFixed(5));
    assert(a>1e-5 && Math.abs(c)<5,name+' note '+k);
    e.call('noteOff',0,k);
    e.render(.7);
  }
}

// Check the resonating body independently of pitch tracking.
async function key(/** @type {string} */ name,/** @type {number} */ k,v=82) {
  const patch=bank.find((/** @type {{name:string}} */ p)=>p.name===name+', model').patch;
  const e=await engine({v:5,bpm:60,seed:7,key:2,tuning,tracks:[{name,mode:0,level:80,patch}]});
  e.call('noteOn',0,k,v);
  return e.render(.8).L;
}
for(const centre of [67,79]){
  const db=[];
  for(const k of [centre-1,centre,centre+1]){
    const held=(await key('Haegeum',k)).subarray(.3*SR);
    db.push(10*Math.log10(held.reduce((s,x)=>s+x*x,0)/held.length));
  }
  assert(Math.abs(required(db[1])-(required(db[0])+required(db[2]))/2)<4,'Haegeum body at '+centre+' '+db);
}
const ratios=[];
for(const k of [50,55,60,62,65,67,69,72,74]){
  const held=(await key('Qanun',k,88)).subarray(.11*SR);
  const f=440*2**((k-69)/12);
  ratios.push(energy(held,2*f)/energy(held,f));
}
assert(required(ratios.sort((a,b)=>a-b)[4])>.22,'Qanun courses cancel the second harmonic '+ratios);

const rms=(/** @type {Float32Array} */ x)=>Math.sqrt(x.reduce((s,y)=>s+y*y,0)/x.length);
const silk=await key('Gayageum',74);
assert(rms(silk.subarray(.65*SR))<.06*rms(silk.subarray(0,.1*SR)),'short treble course rings too long');
const wire=await key('Santur',51,88);
assert(energy(wire,440*2**(-18/12))>.035*rms(wire.subarray(.09*SR,.43*SR)),'santur bass fundamental lost');
const gyil=resonator(bank.find((/** @type {{name:string}} */ p)=>p.name==='Gyil, model').patch);
async function highBar(/** @type {number} */ snap){
  gyil.ops[0].snap=snap;
  const e=await engine({v:5,bpm:60,seed:7,tracks:[{mode:0,level:80,patch:gyil}]});
  e.call('noteOn',0,84,115);
  return e.render(.1).L.subarray(.015*SR);
}
const bare=await highBar(0), buzzing=await highBar(50);
assert(rms(buzzing.map((x,i)=>x-required(bare[i])))>.01*rms(bare),'upper gyil lost its gourd');
// Low courses sit between the peaks of the borrowed soundboard.
for(const centre of [51,57,60]){
  const db=[];
  for(const k of [centre-1,centre,centre+1]){
    const held=(await key('Santur',k,88)).subarray(.11*SR);
    const f=440*2**((k-69-(k%12===4?.5:0))/12);
    db.push(20*Math.log10(energy(held,f)));
  }
  assert(required(db[1])>(required(db[0])+required(db[2]))/2-5,'santur soundboard trough at '+centre+' '+db);
}
