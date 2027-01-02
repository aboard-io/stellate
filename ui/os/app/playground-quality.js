// The same questions can have very different answers in different traditions.
// Expose the evidence and the reference, leaving judgement to the listener.
(function(/** @type {Window} */ root){
'use strict';
/** @param {number} part @param {number} total */
const percent=(part,total)=>total?Math.round(100*part/total):0;

/** Count common attacks once, regardless of ordering or duplicate notes.
 * @param {Set<number>} a @param {Set<number>} b */
function overlap(a,b){
  let count=0;
  for(const key of a)if(b.has(key))count++;
  return {common:count,union:a.size+b.size-count};
}

/** @param {Note[][][]} lines @param {FieldRole[]} roles @param {number} length */
function score(lines,roles,length){
  const attacks=new Uint16Array(length);
  /** @type {{i:number,n:number}[][]} */
  const sounding=Array.from({length},()=>[]);
  let rests=0,active=0,offset=0,notes=0;
  const parts=roles.map((role,i)=>{
    /** @type {Set<number>} */
    const keys=new Set();
    const occupied=new Uint8Array(length);
    let weight=0;
    if(role!=='production')lines[i]?.forEach((bar,b)=>{
      for(const note of bar){
        const at=b*16+note.s,v=note.v??90;
        if(at>=length||v<=0)continue;
        keys.add(at*128+note.n);
        attacks[at]=(attacks[at]||0)|(1<<i);
        notes++;
        if(note.o)offset++;
        const end=Math.min(length,at+(note.l??1));
        weight+=v*v*(end-at);
        for(let t=at;t<end;t++){
          occupied[t]=1;
          if(role!=='drums')sounding[t]?.push({i,n:note.n});
        }
      }
    });
    if(keys.size){
      active++;
      for(const on of occupied)if(!on)rests++;
    }
    return {i,role,keys,weight};
  });
  // Simultaneous attacks count once per player, even for block chords.
  // Continue to count a held note across bar and pattern boundaries.
  let attackSteps=0,joint=0,pitchedSteps=0,clear=0,adjacent=0,doubled=0;
  let previous=0,changes=0,solo=0;
  const upper=parts.reduce((mask,p)=>p.role==='drums'||p.role==='bass'?mask:mask|(1<<p.i),0);
  for(const mask of attacks){
    if(!mask)continue;
    attackSteps++;
    if(mask&(mask-1))joint++;
    const one=mask&upper;
    if(!one||(one&(one-1)))continue;
    if(previous&&one!==previous)changes++;
    previous=one;solo++;
  }
  const pedal=new Uint16Array(12);
  for(const pitches of sounding){
    let shared=false,near=false,friction=false,unison=false;
    let classes=0;
    for(const [j,a] of pitches.entries()){
      const pc=a.n%12;
      if(!(classes&(1<<pc)))pedal[pc]=(pedal[pc]||0)+1;
      classes|=1<<pc;
      for(let k=0;k<j;k++){
        const b=pitches[k];
        if(!b||a.i===b.i)continue;
        shared=true;
        const gap=Math.abs(a.n-b.n);
        if(gap<=2)near=true;
        if(gap%12===1||gap%12===11)friction=true;
        if(gap%12===0)unison=true;
      }
    }
    if(!shared)continue;
    pitchedSteps++;
    if(!near)clear++;
    if(friction)adjacent++;
    if(unison)doubled++;
  }
  return {parts,active,attackSteps,pitchedSteps,coherence:percent(joint,attackSteps),
    clarity:percent(clear,pitchedSteps),tension:percent(adjacent,pitchedSteps),
    breathing:percent(rests,length*active),
    cues:{
      HETEROPHONY:{measure:'sharedPitchClass',value:percent(doubled,pitchedSteps)},
      INTERLOCK:{measure:'separateAttacks',value:percent(attackSteps-joint,attackSteps)},
      RESPONSE:{measure:'upperPlayerChanges',value:percent(changes,Math.max(0,solo-1))},
      DRONE:{measure:'mostFrequentPitchClassCoverage',value:percent(Math.max(...pedal),length)},
      FLEXIBLE:{measure:'offsetNotes',value:percent(offset,notes)}
    }};
}

/** @param {FieldQualityInput} input @returns {FieldQuality} */
function assess({lines,original,roles,width,phrase,practices}){
  const steps=16*Math.max(0,...lines.map(l=>l.length),...original.map(l=>l.length));
  const played=score(lines,roles,steps),source=original===lines?played:score(original,roles,steps);
  const {attackSteps,pitchedSteps,coherence,clarity,tension,breathing,active,parts}=played;
  // Reassemble native bars before looking for repetitions. Exclude a final
  // fragment so ending a preview mid-phrase never looks like a development.
  const bars=width>0?Math.floor(steps/width):0,phrases=phrase>0?Math.floor(bars/phrase):0;
  /** @type {Set<number>[]} */
  const statements=Array.from({length:phrases},()=>new Set());
  /** @type {number[][]} */
  const signatures=Array.from({length:bars},()=>[]);
  let common=0,union=0;
  const sum=parts.reduce((a,b)=>a+b.weight,0);
  const squares=parts.reduce((a,b)=>a+b.weight*b.weight,0);
  const players=parts.flatMap(({i,role,keys,weight})=>{
    // Pack role index, local step and key into a sortable integer.
    for(const key of keys){
      const at=Math.floor(key/128),pitch=key%128;
      signatures[Math.floor(at/width)]?.push((i*width+at%width)*128+pitch);
      if(phrases){
        const span=phrase*width;
        statements[Math.floor(at/span)]?.add((i*span+at%span)*128+pitch);
      }
    }
    const same=overlap(keys,source.parts[i]?.keys||new Set());
    common+=same.common;union+=same.union;
    return same.union?[{i,role,identity:percent(same.common,same.union),share:percent(weight,sum),
      practice:practices[i]||''}]:[];
  });
  const unique=new Set(signatures.map(keys=>keys.sort((a,b)=>a-b).join(',')));
  let changed=0,compared=0;
  for(const [i,current] of statements.entries()){
    const previous=statements[i-1];
    if(!previous)continue;
    const both=overlap(previous,current);
    changed+=both.union-both.common;compared+=both.union;
  }
  const baseline=new Map(Object.entries(source.cues));
  const cues=Object.entries(played.cues).flatMap(([practice,{measure,value}])=>{
    if(!players.some(p=>p.practice===practice))return [];
    const prior=baseline.get(practice);
    return prior?[{practice,measure,source:prior.value,played:value}]:[];
  });
  // Effective number of active contributors, scaled from one to the full band.
  const balance=active>1?percent(sum*sum-squares,(active-1)*squares):0;
  return {steps,bars,phrases,attackSteps,pitchedSteps,players,cues,coherence,clarity,tension,
    breathing,balance,identity:percent(common,union),variety:bars>1?percent(unique.size-1,bars-1):0,
    development:percent(changed,compared)};
}
root.S88FieldQuality={assess};
})(window);
