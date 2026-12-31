// Follow a held fundamental against a sine at its written frequency.
// Run with --all to print the wider preset survey. A section, doubled
// strings or an intentionally detuned patch needn't hold a single phase.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {engine, SR, ui} from './fourth-kit.mjs';

/** @typedef {{ ops?: { type?: string, wave?: number }[], instrument?: { id?: string } }} PhasePatch */
/** @type {{ patches?: { name: string, patch?: PhasePatch }[] } | { name: string, patch?: PhasePatch }[]} */
const bank=JSON.parse(readFileSync(ui('presets/patches.json'),'utf8'));
const list = Array.isArray(bank) ? bank : (bank.patches ?? []);
const all=process.argv.includes('--all');
const solo=['Oud, model','Violin, model','Qanun, model','Grand piano, model'];
/** @param {PhasePatch | undefined} p @param {string} name */
function stringPatch(p,name){
  const o=p?.ops?.[0], id=p?.instrument?.id;
  if(id) return /grand|honky-tonk|upright|clav|harpsi|guitar|banjo|sitar|shamisen|koto|dulcimer|bass$|violin|cello/.test(id);
  if(o?.type==='BUILT') return /string|clav|violin|cello|pickup bass|piano, built|harp/i.test(name);
  if(o?.type==='PHYS') return [8,9,10,11,12,35,36,37,38,39,46,47,48,49].includes(o.wave ?? -1);
  return o?.type==='GUITAR'||(o?.type==='STRUCK'&&[3,17].includes(o.wave ?? -1));
}
/** @param {Float32Array} x @param {number} hz */
function drift(x,hz){
  const size=SR/10, w=2*Math.PI*hz/SR;
  const signals=[];
  for(let start=0;start+size<=x.length;start+=size){
    let re=0, im=0;
    for(let j=0;j<size;j++){
      const n=start+j;
      const y=(x[n] ?? 0)*(1-Math.cos(2*Math.PI*j/(size-1)));
      re+=y*Math.cos(n*w);
      im-=y*Math.sin(n*w);
    }
    signals.push({phase:Math.atan2(im,re),amp:2*Math.hypot(re,im)/size});
  }
  const floor=Math.max(.00045,.025*Math.max(...signals.map(s=>s.amp)));
  const phases=[];
  let previous=0, angle=0;
  for(const {amp,phase} of signals.slice(4)){
    if(amp<=floor)continue;
    angle+=Math.atan2(Math.sin(phase-previous),Math.cos(phase-previous));
    phases.push(angle);
    previous=phase;
  }
  return phases.length<4 ? null : (Math.max(...phases)-Math.min(...phases))*180/Math.PI;
}
let count=0;
for(const {name,patch} of list){
  if(!(all?stringPatch(patch,name):solo.includes(name)))continue;
  const root=/bass|cello|theorbo/i.test(name)?38:/oud|sarangi|guqin|saz|guitar|banjo|lute|shamisen|clav|viol,|harp|koto|pipa|biwa|resonator|steel/i.test(name)?50:62;
  const tuning={name:'Bayati',keyed:1,scale:[100,150,300,400,500,600,700,800,900,1000,1100,1200]};
  const e=await engine({v:5,bpm:60,seed:7,key:2,tuning,tracks:[{name,mode:0,level:80,patch}]});
  const readings=[];
  for(const interval of [0,2,7,14]){
    const k=root+interval;
    e.call('noteOn',0,k,88);
    const {L}=e.render(4);
    assert(L.every(Number.isFinite),name);
    const hz=440*2**((k-69-(interval%12===2?.5:0))/12);
    readings.push(drift(L,hz));
    e.call('noteOff',0,k);
    e.render(.55);
  }
  console.log(name,readings.map(v=>v===null?'short':Math.round(v)+'°').join(' '));
  // A 4 s held violin note includes a mid-note bow reversal (~180° polarity step) on top of ~150° steady excursion;
  // an untuned 5-cent error drifts ~1,800°.
  /** @type {{ [k: string]: number }} */
  const limits = {'Oud, model':15,'Violin, model':360,'Grand piano, model':150,'Qanun, model':15};
  const limit=limits[name];
  if(limit)assert(readings.every(v=>v!==null&&v<limit),name+' phase excursion');
  count++;
}
assert(count>=(all?78:solo.length));
