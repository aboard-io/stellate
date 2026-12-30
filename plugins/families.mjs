// Compile the same eight destinations the device strip reads, including
// controls whose physical value has a nonlinear scale.
import {readFileSync} from 'node:fs';
import {MAIN_CONTROL_SLOTS, instrumentPanel, instrumentId, instrumentRegistry, controlEdits} from '../kits/instrument-kit/spec.mjs';
/** @type {{name:string,dims?:number[]}[]} */
const tables=JSON.parse(readFileSync(new URL('../ui/tables.json',import.meta.url),'utf8'));
/** @type {Record<string,number[]>} */
const rackStrips=JSON.parse(readFileSync(new URL('rack-strips.json',import.meta.url),'utf8'));
/** @typedef {import('../kits/instrument-kit/spec.mjs').PatchControlValues} Sound */
/** @param {Sound} patch */
export function family(patch) {
  if(['PIANO','PHYS','GUITAR','PLUCK','HAND','STRUCK','WIND','BRASS','BUILT','NET'].includes(patch.ops?.[0]?.type||'') ||
     ['taiko','melodic-tom','kettle-drum','gm-kit'].includes(patch.instrument?.id||'')) return 'model';
  const id = instrumentId(patch);
  return id && instrumentRegistry[id]?.family;
}
/** @returns {PlugParam[]} */
export function mainControls() {
  return MAIN_CONTROL_SLOTS.map(({role,name})=>({name,key:'main.'+role,min:0,max:100,unit:'%',
    sets:[{path:['main',role],t:[0,100]}]}));
}
/** @param {Sound} patch @param {boolean} kit */
export function destinations(patch,kit) {
  const base=['tracks',0,...(kit?['kit',0]:['patch'])];
  const native=kit?{kit:[patch]}:patch;
  /** @type {PlugMapping} */
  const map={};
  const labels=[];
  for (const {binding:b,name,label,reason,graphKey} of instrumentPanel(native)) {
    labels.push(name || label);
    if (reason || graphKey) continue;
    const n=b.unit==='ms'?b.max-b.min:1;
    const steps=Array.from({length:n+1},(_,i)=>controlEdits(patch,b,b.min+(b.max-b.min)*i/n).reverse());
    map['main.'+b.role]=(steps[0]||[]).map(({path},i)=>({
      path:[...base,...path],t:steps.map(row=>Number(row[i]?.value))
    }));
  }
  return {map,labels};
}

// Select a real destination for each panel position. The engine's field
// dictionary already filters model controls by the selected mechanism.
/** @param {string} family @param {BakeTrack} track @param {PlugMapping} map
 * @param {string[]} labels @param {BakeWindow['S88']} engine @param {BakePanel[]} rack @param {string} ref */
export function specialize(family,track,map,labels,engine,rack,ref) {
  const op=track.patch.ops?.[0];
  const base=['tracks',0,...(track.mode===3?['kit',0]:['patch'])];
  /** @param {number} i @param {string} label @param {PlugPath} path @param {number[]} t */
  function set(i,label,path,t) {
    const slot=MAIN_CONTROL_SLOTS[i];
    if(!slot) throw Error(label);
    labels[i]=label;
    map['main.'+slot.role]=[{path:[...base,...path],t}];
  }
  /** @param {number} i @param {string} label @param {string} field */
  const knob=(i,label,field,top=100,low=0)=>set(i,label,['ops',0,field],[low,top]);
  /** @param {number} i @param {PlugPath} path @param {number[]} t */
  function also(i,path,t) {
    map['main.'+MAIN_CONTROL_SLOTS[i]?.role]?.push({path:[...base,...path],t});
  }
  /** @param {number} i */
  function cutoff(i) {
    set(i,'Filter cutoff',['cut'],[0,127]);
    if(!track.patch.filter) also(i,['filter'],[1,1]);
  }
  /** @param {number} i */
  const crush=i=>set(i,'Rate reduction',['crush'],[0,127]);
  /** @param {number} i */
  const touch=i=>knob(i,'Velocity response','vel');
  /** @param {number} i */
  function pan(i) {
    labels[i]='Pan';
    map['main.'+MAIN_CONTROL_SLOTS[i]?.role]=[{path:['tracks',0,'pan'],t:[-100,100]}];
  }
  /** @param {number} i @param {string} label @param {string} field */
  function eq(i,label,field) {
    const bands=Reflect.get(track,'eq') || {};
    Reflect.set(bands,field,field==='cut' || field==='top'?0:64);
    Reflect.set(track,'eq',bands);
    labels[i]=label;
    map['main.'+MAIN_CONTROL_SLOTS[i]?.role]=[{path:['tracks',0,'eq',field],t:[0,127]}];
  }
  /** @param {number} i @param {boolean} front */
  function contour(i,front) {
    set(i,front?'Voice attack':'Voice decay',['ops',0,'env',front?'a':'d'],[front?0:1,5000]);
    also(i,['ops',0,'env','over'],[1,1]);
    if(!front) also(i,['ops',0,'env','s'],[30,30]);
  }
  /** @param {string} text */
  const title=text=>text.replaceAll('_',' ').toLowerCase().replace(/^./,c=>c.toUpperCase())
    .replace(/\b(fm|am|lfo|vcf|vca|env|xy|cv|osc|pwm)\b/g,k=>k.toUpperCase());
  if(family==='model' && !Reflect.get(track.patch,'instrument')) {
    const seen=new Set();
    let at=0;
    for(const [field,label,,mask] of engine.KINDS[op.type]?.fields||[]) {
      if(mask && !(Math.floor(mask/2**op.wave)%2)) continue;
      if(!['pos','posY','posZ','damp','snap','detune','cons','breath','dens','sub','vel','pw'].includes(field) || seen.has(field)) continue;
      knob(at++,title(label),field,field.startsWith('pos')?127:100);
      seen.add(field);
      if(at===6) break;
    }
    if(at<=5 && labels.slice(0,at).includes('Decay')) labels[5]='Envelope decay';
    set(6,'Level',['level'],[0,100]);
    knob(7,'Fine tune','fine',100,-100);
    if(op.type==='PLUCK') {
      knob(0,'Damping','damp');
      knob(1,'Brightness','pos',127);
    }
    if(op.type==='NET') {
      labels[0]='Network X';
      cutoff(1);
      crush(2);
    }
    if(op.type==='GUITAR') {
      if([3,7,28].includes(op.wave)) crush(2);
      const sympathy=labels.indexOf('Sympathy');
      if(sympathy>=0) cutoff(sympathy);
    }
    if(op.type==='BRASS' && op.wave===2) cutoff(2);
    if(op.type==='BUILT' && op.wave===0 && Reflect.get(op,'inst')) contour(4,true);
    if(op.type==='BUILT' && op.wave===6) cutoff(3);
    if(op.type==='HAND' && op.wave===15) cutoff(1);
    if(op.type==='PHYS' && op.wave===33) cutoff(5);
    if(op.type==='STRUCK' && op.wave===13) cutoff(3);
  }
  if(family==='model' && labels[3]==='Amp boost') set(3,'Converter wear',['age'],[0,127]);
  if(family==='cubic') {
    const table=String(Reflect.get(op,'table'));
    const dims=tables.find(t=>t.name===table)?.dims;
    if(op.type==='VECTOR' && op.wave!==0) {
      knob(0,'Step length','dens');
      knob(1,'Step blend','damp');
    } else {
      knob(0,'Cube X','pos',127);
      if(op.type==='VECTOR' || (Number(dims?.[1])>1 && table!=='ELEC GRAND CUBE'))
        knob(1,'Cube Y','posY',127);
      else {
        knob(1,'Unison detune','detune');
        if(Number(Reflect.get(op,'unison'))<2) also(1,['ops',0,'unison'],[2,2]);
      }
    }
    if(op.type==='TABLE' && Number(dims?.[2])>1) knob(2,'Cube Z','posZ',127);
    else if(op.type==='VECTOR' && op.wave===0) knob(2,'Source spread','detune');
    else touch(2);
    cutoff(3);
  }
  if(family==='fm' && op.type==='FM') {
    knob(0,'Operator A level','level');
    knob(1,'Feedback','fb',127);
    const other=track.patch.ops.findIndex((o,i)=>i>0 && o.type==='FM');
    if(other>0) set(2,'Operator '+'ABCD'[other]+' level',['ops',other,'level'],[0,100]);
    knob(3,'Operator A velocity','vel');
    if(other<0) set(5,'Operator A decay',['ops',0,'env','d'],[1,5000]);
  }
  if(family==='voice') {
    if(op.type==='FORMANT') {
      knob(0,op.wave===1?'Formant frequency':'Vowel','pos',127);
      knob(1,op.wave===1?'Pulse count':'Formant size','posY',127);
      knob(2,op.wave===4?'Choir spread':op.wave===2?'Breath':'Edge','posZ',127);
      if(op.wave===4) knob(3,'Breath','breath');
      else cutoff(3);
    } else {
      const mode=Reflect.get(op,'engine');
      knob(0,'Vowel','vowel',64,-64);
      if(mode===6) {
        set(1,'Vibrato',['speech','vib'],[0,100]);
        also(1,['ops',0,'vibDelay'],[0,0]);
        pan(4);
      } else {
        cutoff(1);
        if(mode===0 || mode===3) touch(2);
        else knob(2,'Breath','breath');
      }
    }
  }
  // An open low-pass has little for resonance to emphasize on a
  // low fundamental. Sweep its corner down as the peak rises.
  if(['drums','analog','sampler'].includes(family)) {
    const i=labels.indexOf('Resonance'), patch=track.kit?.[0] || track.patch;
    if(ref==='patches:chip-filter-bass') crush(1);
    else if(i>=0 && (!patch.filter || patch.cut>=105 || family==='drums')) {
      labels[i]='Resonant sweep';
      also(i,['cut'],[127,40]);
    }
  }
  if(['analog','fm'].includes(family) && Number(Reflect.get(op.env,'a'))>=2000)
    set(5,'Release',['ops',0,'env','r'],[1,5000]);
  if(ref==='recordings:boom-snare' || ref==='recordings:boom-hat')
    set(5,'Decay',['ops',0,'env','d'],[1,5000]);
  if(track.mode===3 && track.kit) {
    const slot=MAIN_CONTROL_SLOTS[3];
    if(!slot) throw Error('Missing drum strip');
    labels[3]='Accent';
    map['main.'+slot.role]=track.kit.map((_,i)=>({path:['tracks',0,'kit',i,'accent'],t:[0,100]}));
  }
  if(family==='rack') {
    const taken=new Set();
    const used=new Set();
    for(const p of rack) {
      if(p.slot<0 || taken.has(p.slot)) continue;
      const name=title(p.label);
      const label=used.has(name)?name+' '+(p.slot+1):name;
      if(track.inserts[0]?.type==='USER' && Reflect.get(track.inserts[0],'net') && op.type!=='NET') {
        const role=MAIN_CONTROL_SLOTS[taken.size]?.role;
        labels[taken.size]=label;
        map['main.'+role]=[{path:['tracks',0,'inserts',0,'p',p.slot+4],t:[0,100]}];
      } else set(taken.size,label,['rack',p.slot],[0,100]);
      used.add(label);
      taken.add(p.slot);
      if(taken.size===8) break;
    }
    if(!taken.size) {
      knob(0,'Patch X','pos',127);
      knob(1,'Patch Y','posY',127);
      knob(2,'Patch Z','posZ',127);
    }
    for(let i=taken.size;i<8;i++) {
      const name=labels[i]||'';
      if(used.has(name)) labels[i]='Track '+name;
      used.add(labels[i]);
    }
    // Keep the live panel assignments. Where a jack has no audible
    // path in this wiring, use the corresponding voice or strip control.
    if(ref==='racks:stellate-85' || ref==='racks:machine-builder') {
      // Autonomous arrangements have their own sound generators.
      eq(0,'Bass','low');
      eq(1,'Midrange','mid');
      eq(2,'Presence','mid2');
      eq(3,'Treble','high');
      return;
    }
    for(const i of rackStrips[ref]||[]) {
      switch(i) {
        case 0: cutoff(i); break;
        case 1: eq(i,'Low cut','cut'); break;
        case 2: crush(i); break;
        case 3: set(i,'Converter wear',['age'],[0,127]); break;
        case 4: case 5: contour(i,i===4); break;
        case 6: set(i,'Output level',['level'],[0,100]); break;
        case 7: pan(i); break;
      }
    }
  }
}
