// Panel trims for patches where the mechanism changes register, engages
// a second source or has a very narrow useful part of its travel.
import {readFileSync} from 'node:fs';
import {MAIN_CONTROL_SLOTS} from '../kits/instrument-kit/spec.mjs';
/** @type {Record<string,Record<string,string|[number,number]>>} */
const trims=JSON.parse(readFileSync(new URL('responses.json',import.meta.url),'utf8'));

/** @param {string} family @param {string} ref @param {BakeTrack} track @param {PlugMapping} map @param {string[]} labels */
export function response(family,ref,track,map,labels) {
  const op=track.patch.ops?.[0];
  for(const [i,slot] of MAIN_CONTROL_SLOTS.entries()) {
    const key='main.'+slot.role, move=map[key]?.[0], label=labels[i];
    if(!move || !label) throw Error(ref);
    if(ref==='racks:wave-cube-steps' && i>=3 && i<=5) {
      labels[i]=['Attack','Release','Volume'][i-3] || label;
      move.path[4]=i+6;
      continue;
    }
    if(ref==='racks:turnstile-whistle' && label==='Emphasis') {
      labels[i]='Glide';
      move.path[4]=7;
      continue;
    }
    const field=move.path.at(-1);
    /** @type {unknown} */
    let written=track;
    for(const k of move.path.slice(2))
      written=written && typeof written==='object' && typeof k!=='object'?Reflect.get(written,k):undefined;
    const current=Number(written??move.or);
    /** @param {string[]} names @param {number[]} values */
    function steps(names,values) {
      if(!move) return;
      const index=values.filter(v=>current>=v).length-1;
      if(index<0) throw Error(ref);
      values[index]=current;
      move.words=values;
      move.choices=names;
    }
    if(family==='voice' && field==='vowel' && Reflect.get(op,'engine')===6)
      steps(['Ee','Eh','Original','Aw','Oo'],[-64,-32,0,32,64]);
    if(ref==='racks:wave-cube-steps' && i<3) {
      // Wander starts X at zero, Y and Z almost half a cube up.
      // A center setting already reaches the last wave on those axes.
      if(i===0) steps(['1','2','3','4'],[0,100/3,50,100]);
      else steps(['2','3','4'],[0,20,50]);
    }
    if(family==='model') {
      // The first low tabla stroke reaches the rim near 42. Leave
      // the last quarter for strokes that use the rest of the range.
      if(ref==='patches:tabla-model' && field==='posY')
        move.t=[0,6,12,18,24,31,40,54,64];
      if(label==='Mute' || label==='Bell mute')
        steps(['Open','Straight','Cup','Wah','Plunger'],[0,25,50,75,92]);
      if(label==='Pickup pair' || label==='Pickups') steps(['Under','Over','Both','Opposed'],[0,25,50,75]);
      if(label==='Score') steps(['Own part','Section'],[0,100]);
      if(label==='Players' && !move.words) {
        const counts=Array.from({length:op.wave>=39?4:8},(_,i)=>i+1);
        steps(counts.map(String),counts.map(n=>(n-1)*16));
      }
    }
    // Fitted models and raw variations can share a library reference.
    // Bind a fitted trim to its destination, independent of the display name.
    const target=family==='model' && Reflect.get(track.patch,'instrument')
      ? (move.path[3]==='instrument'?'model.':'patch.')+field : label;
    const mode=field==='drive'?'base':field==='res'?'top':trims[ref]?.[target];
    if(Array.isArray(mode)) {
      if(!(mode[0]>=Number(move.t[0]) && mode[0]<=current && current<=mode[1] && mode[1]<=Number(move.t.at(-1))))
        throw Error(ref+' '+label+' outside trim');
      move.t=mode;
      continue;
    }
    if(!mode) continue;
    if(mode==='rate') {
      // The top of the clock range advances the sequencer on the attack.
      move.t=[0,84];
      continue;
    }
    if(mode==='inset') {
      move.t=[1,127];
      continue;
    }
    if(mode==='tone') {
      const used=new Set(MAIN_CONTROL_SLOTS.map(s=>map['main.'+s.role]?.[0]?.path.at(-1)));
      for(const [band,name] of Object.entries({mid:'Midrange',mid2:'Presence',low:'Warmth',pan:'Pan',high:'Treble'})) {
        if(used.has(band) || labels.includes(name)) continue;
        labels[i]=name;
        if(band==='pan') map[key]=[{path:['tracks',0,band],t:[-100,100]}];
        else {
          const eq=Reflect.get(track,'eq') || {};
          if(!Reflect.has(eq,band)) Reflect.set(eq,band,64);
          Reflect.set(track,'eq',eq);
          map[key]=[{path:['tracks',0,'eq',band],t:[0,127]}];
        }
        break;
      }
      if(labels[i]===label) throw Error(ref+' has no alternate for '+label);
      continue;
    }
    const a=Number(move.t[0]),b=Number(move.t.at(-1)),home=(current-a)/(b-a);
    // Exponential drive, the opposite taper for resonant peaks. Where
    // sensitivity follows the patch, keep fine travel around its setting.
    move.t=Array.from({length:65},(_,j)=>{
      const x=j/64;
      const edge=x<home?home:1-home;
      const y=mode==='fine'?home+(x-home)*(.15+.85*Math.abs(x-home)/(edge||1)):
        mode==='top'?1-(1-x)**2:(33**x-1)/32;
      return a+(b-a)*y;
    });
  }

  // Keep intervals between layers and FM ratios intact, including on
  // patches where the panel starts on a later operator.
  const patch=track.mode===3?track.kit?.[0]:track.patch;
  const tune=map['main.tune'], first=tune?.[0];
  if(patch && tune && first && first.path.at(-1)==='fine') {
    const primary=Number(first.path.at(-2));
    const source=patch.ops[primary];
    if(!source || source.type==='OFF') throw Error(ref+' missing tuning source');
    const cents=Number(Reflect.get(source,'fine')??0);
    for(const [i,layer] of patch.ops.entries()) {
      if(i===primary || layer.type==='OFF') continue;
      const delta=Number(Reflect.get(layer,'fine')??0)-cents;
      const path=[...first.path.slice(0,-2),i,'fine'];
      tune.push({path,t:first.t.map(v=>v+delta),or:0});
    }
  }
}
