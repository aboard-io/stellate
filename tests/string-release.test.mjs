// A close melodic step should clear the released course. The same
// gesture with both keys held must still sound as a dyad.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {engine,SR,ui} from './fourth-kit.mjs';

/** @typedef {{ ops?: { type?: string }[] }} RelPatch */
/** @type {{ patches?: { name: string, patch?: RelPatch }[] } | { name: string, patch?: RelPatch }[]} */
const bank=JSON.parse(readFileSync(ui('presets/patches.json'),'utf8'));
const list = Array.isArray(bank) ? bank : (bank.patches ?? []);
const tuning={name:'Bayati',keyed:1,scale:[100,150,300,400,500,600,700,800,900,1000,1100,1200]};
/** @param {Float32Array} x @param {number} k */
function amplitude(x,k) {
  const hz=440*2**((k-69-(k%12===4?.5:0))/12);
  let re=0,im=0;
  // Below D3, use a longer window to separate neighbouring fundamentals.
  const n=Math.round((k < 50 ? .24 : .12)*SR);
  for(let i=0;i<n;i++){
    const v=(x[i+.04*SR] ?? 0)*(1-Math.cos(2*Math.PI*i/(n-1)));
    const angle=2*Math.PI*hz*i/SR;
    re+=v*Math.cos(angle);
    im+=v*Math.sin(angle);
  }
  return Math.hypot(re,im)/n;
}
// The cello's low plates are shared by the solo instrument and section.
// Exercise both sides of the 145 Hz resonance and the octave above it.
/** @type {[string, number][]} */
const targets = [
  ['Qanun',62],['Oud',50],['Santur',62],['Dulcimer',62],['Harp',62],['Koto',62],
  ['Gayageum',62],['Violin',62],['Cello',38],['Cello',50],['Cello',62],
  ['Cello section',50],['Cello section',62]
];
for(const [name,root] of targets){
  const patch=list.find(p=>p.name===name+', model')?.patch;
  assert.ok(patch);
  const start=()=>engine({v:5,bpm:88,seed:7,key:2,tuning,tracks:[{name,mode:0,level:79,patch}]});
  const steps=[root,root+2,root+3,root+2,root,root+5,root+7,root+5,root+3,root];
  const e=await start();
  /** @type {number[]} */
  const levels=[];
  /** @type {number | undefined} */
  let last;
  for(const k of steps){
    e.call('noteOn',0,k,86);
    const {L,R}=e.render(.32);
    const x=L.map((v,i)=>(v+(R[i]??0))/2);
    if(last)levels.push(20*Math.log10(amplitude(x,last)/amplitude(x,k)));
    e.call('noteOff',0,k);
    last=k;
  }
  const median=levels.sort((a,b)=>a-b)[4] ?? 0;
  console.log(name,root,median.toFixed(1));
  /** @type {{ [k: string]: number }} */
  const limits = {Oud:-26,Qanun:-38,Violin:-25,Cello:-18,'Cello section':-12};
  assert(median<(limits[name]??-15),name+' previous pitch too loud');
  if(name==='Violin'||name.startsWith('Cello'))continue; // a solo bow can change strings under one stroke
  const chord=await start();
  chord.call('noteOn',0,root,86);
  chord.render(.32);
  chord.call('noteOn',0,root+2,86);
  const {L}=chord.render(.32);
  assert(amplitude(L,root)>.001 && amplitude(L,root+2)>.001,name+' lost a held pitch');
}
