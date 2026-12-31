// A close melodic step should clear the released course. The same
// gesture with both keys held must still sound as a dyad.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {engine,SR,ui} from './fourth-kit.mjs';

const bank=JSON.parse(readFileSync(ui('presets/patches.json')));
const tuning={name:'Bayati',keyed:1,scale:[100,150,300,400,500,600,700,800,900,1000,1100,1200]};
function amplitude(x,k) {
  const hz=440*2**((k-69-(k%12===4?.5:0))/12);
  let re=0,im=0;
  const n=Math.round(.12*SR);
  for(let i=0;i<n;i++){
    const v=x[i+.04*SR]*(1-Math.cos(2*Math.PI*i/(n-1)));
    const angle=2*Math.PI*hz*i/SR;
    re+=v*Math.cos(angle);
    im+=v*Math.sin(angle);
  }
  return Math.hypot(re,im)/n;
}
for(const name of ['Qanun','Oud','Santur','Dulcimer','Harp','Koto','Gayageum','Violin']){
  const patch=bank.find(p=>p.name===name+', model').patch;
  const start=()=>engine({v:5,bpm:88,seed:7,key:2,tuning,tracks:[{name,mode:0,level:79,patch}]});
  const root=name==='Oud'?50:62;
  const steps=[root,root+2,root+3,root+2,root,root+5,root+7,root+5,root+3,root];
  const e=await start(),levels=[];
  let last;
  for(const k of steps){
    e.call('noteOn',0,k,86);
    const {L,R}=e.render(.32);
    const x=L.map((v,i)=>(v+R[i])/2);
    if(last)levels.push(20*Math.log10(amplitude(x,last)/amplitude(x,k)));
    e.call('noteOff',0,k);
    last=k;
  }
  const median=levels.sort((a,b)=>a-b)[4];
  console.log(name,median.toFixed(1));
  assert(median<({Oud:-26,Qanun:-38,Violin:-25}[name]??-15),name+' previous pitch too loud');
  if(name==='Violin')continue; // a solo bow can change strings under one stroke
  const chord=await start();
  chord.call('noteOn',0,root,86);
  chord.render(.32);
  chord.call('noteOn',0,root+2,86);
  const {L}=chord.render(.32);
  assert(amplitude(L,root)>.001 && amplitude(L,root+2)>.001,name+' lost a held pitch');
}
