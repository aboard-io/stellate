// Compile the same eight destinations the device strip reads, including
// controls whose physical value has a nonlinear scale.
import {readFileSync} from 'node:fs';
import {MAIN_CONTROL_SLOTS, instrumentPanel, instrumentId, instrumentRegistry, controlEdit, formatControlValue} from '../kits/instrument-kit/spec.mjs';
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
  for (const {binding:b,name,label,reason,graphKey,value} of instrumentPanel(native)) {
    labels.push(name || label);
    if (reason || graphKey) continue;
    if(patch.instrument && (b.target==='model.scanner' || (b.target==='model.speed' && b.key==='players'))) {
      // A saved value anywhere inside a stop must round-trip verbatim.
      const stops=Array.from({length:b.max-b.min+1},(_,i)=>b.min+i);
      const raw=patch.instrument.controls[b.target.slice(6)];
      const words=stops.map(x=>x===value && raw!==undefined?raw:controlEdit(b,x).value);
      map['main.'+b.role]=[{path:[...base,...controlEdit(b,value).path],t:[0,1],
        words,choices:stops.map(x=>formatControlValue(b,x))}];
      continue;
    }
    const n=b.unit==='ms'?b.max-b.min:1;
    const steps=Array.from({length:n+1},(_,i)=>controlEdit(b,b.min+(b.max-b.min)*i/n));
    if(steps[0]) map['main.'+b.role]=[{path:[...base,...steps[0].path],t:steps.map(edit=>Number(edit.value)),
      ...(b.target==='patch.modelVelocity'?{or:b.def}:{})}];
  }
  return {map,labels};
}

// Select a real destination for each panel position. The engine's field
// dictionary already filters model controls by the selected mechanism.
/** what a knob is called after where the same word is on many panels, the big cabinet's and the three of one case @type {Record<string,string|undefined>} */
const PANELS={qfilter1:'Filter 1',qfilter2:'Filter 2',timbreosc1:'Osc 1',timbreosc2:'Osc 2',pitchosc:'Pitch osc',processor:'Mix',phase:'Phase',
  multipliers:'Fold',tenbands:'Bands',mixer:'Level',buckets:'Delay',compare:'Compare',smoothstepped:'Steps',slopefilter:'Slopes',threeshapers:'Shaper',
  balance:'Ring',touch:'Touch',longenvelope:'Envelope',
  telltale:'Telltale',taproot:'Taproot',triphammer:'Triphammer'};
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
  /** @param {number} i */
  function cutoff(i) {
    set(i,'Filter cutoff',['cut'],[0,127]);
  }
  /** @param {number} i */
  const presence=i=>eq(i,'Presence','mid2');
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
    if(!Reflect.has(bands,field)) Reflect.set(bands,field,64);
    Reflect.set(track,'eq',bands);
    labels[i]=label;
    map['main.'+MAIN_CONTROL_SLOTS[i]?.role]=[{path:['tracks',0,'eq',field],t:[0,127]}];
  }
  /** @param {string} text */
  const title=text=>text.replaceAll('_',' ').toLowerCase().replace(/^./,c=>c.toUpperCase())
    .replace(/wow\/flt/i,'Wow and flutter').replace(/\bcv\b/ig,'Modulation')
    .replace(/\bamt\b/ig,'depth').replace(/\benv\b/ig,'Envelope')
    .replace(/\b(fm|am|lfo|vcf|vca|vco|xy|dco|dcw|osc|pwm|lp|hp)\b/ig,k=>k.toUpperCase());
  if(family==='model' && !Reflect.get(track.patch,'instrument')) {
    const seen=new Set();
    let at=0;
    for(const [field,label,,mask] of engine.KINDS[op.type]?.fields||[]) {
      if(mask && !(Math.floor(mask/2**op.wave)%2)) continue;
      if(!['pos','posY','posZ','damp','snap','detune','cons','breath','dens','sub','vel','pw'].includes(field) || seen.has(field)) continue;
      let top=field.startsWith('pos')?127:100;
      if(op.type==='PHYS' && op.wave>=35 && op.wave<=38 && field==='detune') top=48;
      knob(at++,title(label),field,top);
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
      labels[0]='Timbre';
      cutoff(1);
      presence(2);
    }
    if(op.type==='GUITAR') {
      if([3,7,28].includes(op.wave)) presence(2);
      const sympathy=labels.indexOf('Sympathy');
      if(sympathy>=0) cutoff(sympathy);
    }
    if(op.type==='BRASS' && op.wave===2) cutoff(2);
    if(op.type==='BUILT' && op.wave===0 && Reflect.get(op,'inst')) {
      const design=Reflect.get(op,'inst');
      for(const [i,control] of design.controls.slice(0,4).entries())
        labels[i]=title(control.name).replace(/^Matter$/,'Tone').replace(/^Res$/,'Resonance');
      presence(4);
    }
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
        if(Number(Reflect.get(op,'unison'))>=2) knob(1,'Unison detune','detune');
        else pan(1);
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
        eq(1,'Vocal presence','mid');
        pan(4);
      } else {
        cutoff(1);
        if(mode===0 || mode===3) touch(2);
        else knob(2,'Breath','breath');
      }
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
    // The shared keyboard and choir have twelve assigned pots. Prefer
    // the sounding stops, envelope and master over unused speech inputs.
    const slots=ref.startsWith('racks:vespers')?[1,2,3,4,8,5,11,10]:
      ref.startsWith('racks:turnstile')?[0,1,2,3,4,5,11,6]:null;
    for(const p of slots?slots.flatMap(slot=>rack.filter(p=>p.slot===slot)):rack) {
      if(p.slot<0 || taken.has(p.slot)) continue;
      const voice=/^1045voice(\d+)/.exec(p.key);
      const name=title(p.label).replace('Strings8',"Strings 8′").replace('Through','Direct')
        .replace('Unwell','Drift').replace(/^T1$/,'Attack').replace(/^T3$/,'Release')
        .replace(/^E sus$/,'Sustain').replace(/^(Regen|Res)$/,'Resonance')
        .replace(/^Attack 1$/,voice?'Attack':'Attack 1')+(voice?' '+voice[1]:'');
      const osc=/^(?:921b)?osc(\d+)\.(range|freq|fine|tune|w)\./.exec(p.key);
      let label=name;
      if(osc) {
        const field=osc[2]==='w'?'width':osc[2]==='freq'?'frequency':osc[2]==='fine'?'fine tune':osc[2];
        label='Oscillator '+osc[1]+' '+field;
      }
      if(p.key==='903anoise.white.amt') label='White noise';
      if(p.key==='1016noise.bw.amt') label='Noise tone';
      if(p.key==='902vca.out.amt') label='Output level';
      if(p.key==='960sequencer2.rate.hz') label='Sequencer 2 rate';
      if(p.key.startsWith('spreadbeats.')) label='Rhythm '+name.toLowerCase();
      if(p.key.startsWith('spreadbeats2.')) label='Second rhythm '+name.toLowerCase();
      if(p.key.startsWith('handdown.')) label='Echo '+name.toLowerCase();
      if(p.key.startsWith('bloom.')) label='Second '+name.toLowerCase();
      // (a knob is called after its panel, where many have the same word)
      const panel=/^racks:(switchback|trivet)/.test(ref) && PANELS[p.key.split('.')[0]||''];
      if(panel) label=panel+' '+name.toLowerCase();
      if(used.has(label)) throw Error(ref+' duplicate '+label+' '+p.key);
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
      set(4,'Input trim',['gain'],[-24,24]);
      labels[5]='Track fader';
      map['main.decay']=[{path:['tracks',0,'level'],t:[0,100]}];
      return;
    }
    for(const i of rackStrips[ref]||[]) {
      switch(i) {
        case 0: cutoff(i); break;
        case 1: eq(i,'Midrange','mid'); break;
        case 2: presence(i); break;
        case 3: set(i,'Converter wear',['age'],[0,127]); break;
        case 4: eq(i,'Treble','high'); break;
        case 5: set(i,'Drive',['drive'],[0,127]); break;
        case 6: set(i,'Output level',['level'],[0,100]); break;
        case 7:
          if(ref==='racks:orrery-fireflies' || ref==='racks:quintet-sleet') presence(i);
          else pan(i);
          break;
      }
    }
  }

  // A main gesture must never run the kit's editing commands that
  // enable a filter, start another oscillator or lay on an envelope.
  const patch=track.mode===3?track.kit?.[0]:track.patch;
  if(!patch) throw Error(ref);
  for(const [i,slot] of MAIN_CONTROL_SLOTS.entries()) {
    const move=map['main.'+slot.role]?.[0];
    if(!move) throw Error(ref+' '+slot.role);
    const path=move.path, field=String(path.at(-1));
    if(path[2]==='eq' || path[3]==='instrument') continue;
    const operator=patch.ops?.[Number(path[base.length+1])] || patch.ops?.[0];
    if(['tuningCents','vowel','singFine','fine'].includes(field)) move.or=0;
    if(field==='fine') {
      const cents=Number(Reflect.get(operator,'fine')??0);
      if(Math.abs(cents)>50) move.t=[cents-50,cents+50];
    }
    if((field==='cut' && !patch.filter) || (field==='cut2' && !Reflect.get(patch,'filter2')))
      eq(i,'Warmth','low');
    if(field==='res' && (!patch.filter || patch.cut>=105 || family==='drums' || ref==='patches:chip-filter-bass'))
      eq(i,'Midrange','mid');
    if(field==='detune' && family==='analog' && Number(Reflect.get(operator,'unison'))<2) pan(i);
    if(field==='start') touch(i);
    if(path.at(-2)==='env') {
      const layered=Reflect.get(operator,'live') || ['DRUM','NET','HAND','BUILT','GUITAR','STRUCK','FM6','WIND','BRASS'].includes(operator.type);
      if(layered && !Reflect.get(operator.env,'over') && !(operator.type==='DRUM' && field==='d')) {
        if(field==='a') pan(i);
        else if(family==='drums') presence(i);
        else eq(i,'Midrange','mid');
      } else if(field==='d' && Number(Reflect.get(operator.env,'s'))>75 && operator.type!=='DRUM') {
        if(operator.type==='PLUCK') pan(i);
        else if(Number(Reflect.get(operator.env,'a'))>=300)
          set(i,'Release',path.slice(base.length,-1).concat('r'),[1,5000]);
        else set(i,'Sustain',path.slice(base.length,-1).concat('s'),[0,100]);
      } else {
        // Give short transients as much travel per octave as long tails.
        const lo=Number(move.t[0]), hi=Math.max(Number(move.t.at(-1)),Number(Reflect.get(operator.env,field)));
        move.t=Array.from({length:65},(_,j)=>j===64?hi:(lo+1)*((hi+1)/(lo+1))**(j/64)-1);
      }
    }
  }
  if(family==='model' && (op?.type==='BUILT' || (op?.type==='STRUCK' && op.wave===3))) {
    for(const [i,label] of labels.entries()) {
      if(label==='Hammer') labels[i]=op.type==='STRUCK'?'Tangent':'Hardness';
      if(label==='Strike') labels[i]='Contact point';
    }
  }
  const used=new Set();
  for(const [i,label] of labels.entries()) {
    if(used.has(label)) labels[i]='Track '+label;
    used.add(labels[i]);
  }
}
