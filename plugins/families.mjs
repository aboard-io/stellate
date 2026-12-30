// Compile the same eight destinations the device strip reads, including
// controls whose physical value has a nonlinear scale.
import {MAIN_CONTROL_SLOTS, instrumentPanel, instrumentId, instrumentRegistry, controlEdits} from '../kits/instrument-kit/spec.mjs';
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
 * @param {string[]} labels @param {BakeWindow['S88']} engine @param {BakePanel[]} rack */
export function specialize(family,track,map,labels,engine,rack) {
  const op=track.patch.ops?.[0];
  const base=['tracks',0,'patch'];
  /** @param {number} i @param {string} label @param {PlugPath} path @param {number[]} t */
  function set(i,label,path,t) {
    const slot=MAIN_CONTROL_SLOTS[i];
    if(!slot) throw Error(label);
    labels[i]=label;
    map['main.'+slot.role]=[{path:[...base,...path],t}];
  }
  /** @param {number} i @param {string} label @param {string} field */
  const knob=(i,label,field,top=100,low=0)=>set(i,label,['ops',0,field],[low,top]);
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
      knob(1,'Pick attack','snap');
    }
  }
  if(family==='cubic') {
    knob(0,'Cube X','pos',127);
    knob(1,'Cube Y','posY',127);
    knob(2,'Cube Z','posZ',127);
    set(3,'Cutoff',['cut'],[0,127]);
  }
  if(family==='fm' && op.type==='FM') {
    knob(0,'Operator A level','level');
    knob(1,'Feedback','fb',127);
    const other=track.patch.ops.findIndex((o,i)=>i>0 && o.type==='FM');
    if(other>0) set(2,'Operator '+'ABCD'[other]+' level',['ops',other,'level'],[0,100]);
    knob(3,'FM shape','pos',127);
  }
  if(family==='voice') {
    if(op.type==='FORMANT') {
      knob(0,'Vowel','pos',127);
      knob(1,'Formant size','posY',127);
      knob(2,'Formant width','posZ',127);
      knob(3,'Breath','breath');
    } else {
      knob(0,'Vowel','vowel',64,-64);
      knob(1,'Consonants','cons');
      if(Reflect.get(op,'engine')!==6) knob(2,'Breath','breath');
    }
  }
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
  }
}
