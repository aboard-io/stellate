// Listen for a slow beat across the six measured course anchors and
// all interpolated keys. Keep the same stroke, tuning and pickup settings.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {engine, SR, ui} from './fourth-kit.mjs';
const bank=JSON.parse(readFileSync(ui('presets/patches.json'),'utf8'));
const patch=structuredClone((bank.patches||bank).find(p=>p.name==='Qanun, model').patch);
Object.assign(patch.ops[0],{pos:46,posY:73,damp:62,snap:56});
const tuning={name:'Bayati',keyed:1,scale:[100,150,300,400,500,600,700,800,900,1000,1100,1200]};
const e=await engine({v:5,bpm:72,seed:7,key:2,tuning,mix:{comp:0,consoleOn:0,dither:0,limiter:0},
  tracks:[{name:'Qanun',mode:0,level:79,patch}]});
const size=SR/10;
for(let k=45;k<=88;k++){
  const f=440*2**((k-69-(k%12===4 ? .5 : 0))/12);
  e.call('noteOn',0,k,88);
  const {L,R}=e.render(3.5);
  e.call('noteOff',0,k);
  e.render(.6);
  const phases=[];
  for(let start=SR/2;start+size<=L.length;start+=size){
    let re=0,im=0;
    for(let i=0;i<size;i++){
      const j=start+i;
      const y=(L[j]+R[j])*(1-Math.cos(2*Math.PI*i/(size-1)))/size;
      re+=y*Math.cos(2*Math.PI*f*j/SR);
      im-=y*Math.sin(2*Math.PI*f*j/SR);
    }
    if(Math.hypot(re,im)<.001)break;
    const phase=Math.atan2(im,re);
    const offset=phase-(phases[0]??phase);
    phases.push(phase-2*Math.PI*Math.round(offset/(2*Math.PI)));
  }
  const span=(Math.max(...phases)-Math.min(...phases))*180/Math.PI;
  console.log(k,f.toFixed(3),span.toFixed(1),phases.length);
  assert(phases.length>=10 && span<30,'Qanun phase or sustain at key '+k);
}
