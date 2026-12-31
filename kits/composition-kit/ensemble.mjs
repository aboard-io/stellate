import { assertDenseArray, assertSafeInteger as int, assertNumberInRange as range, assertObject } from '../shared/validate.mjs';
import { KitTypeError } from '../shared/errors.mjs';

/** @type {typeof import('./ensemble.d.ts').ensemble} */
export function ensemble(line, steps, roles) {
  range(steps, .01, 65536, 'steps', 'Section length');
  assertDenseArray(line,'line','Melody');
  assertDenseArray(roles,'roles','Ensemble');
  let previous = 0;
  for(const [i,x] of line.entries()){
    const at = 'line['+i+']';
    assertObject(x,at,'Note');
    range(x.s,previous,steps,at+'.s','Ordered onset');
    range(x.l,.01,steps-x.s+1e-8,at+'.l','Note length');
    int(x.n,0,127,at+'.n','Pitch');
    int(x.v,1,127,at+'.v','Velocity');
    previous=x.s;
  }
  return roles.map((part,i)=>{
    const at='roles['+i+']';
    assertObject(part,at,'Role');
    const delay=range(part.delay??0,0,steps,at+'.delay','Delay');
    const shift=int(part.octaves??0,-8,8,at+'.octaves','Octaves')*12;
    const gain=int(part.gain??0,-126,126,at+'.gain','Velocity change');
    /** @type {import('./ensemble.d.ts').LineNote[]} */
    const notes=[];
    /** @param {import('./ensemble.d.ts').LineNote} x @param {number} s @param {number} l */
    function add(x,s,l){
      if(l<.01) return;
      const n=int(x.n+shift,0,127,at+'.octaves','Transposed key');
      notes.push({s,n,l,v:Math.max(1,Math.min(127,x.v+gain))});
    }
    if(part.role==='answer'){
      const count=int(part.count??2,1,8,at+'.count','Answer length');
      let end=0, from=0;
      for(const [j,x] of line.entries()){
        end=Math.max(end,x.s+x.l);
        const gap=(line[j+1]?.s??steps)-end;
        if(gap<=delay) continue;
        const tail=line.slice(Math.max(from,j-count+1),j+1);
        const first=tail[0];
        if(first && tail.length===count && end-first.s<=gap-delay){
          for(const note of tail) add(note,end+delay+note.s-first.s,note.l);
          from=j+1;
        }
      }
    } else if(part.role==='anchor'){
      assertDenseArray(part.keys,at+'.keys','Resting keys');
      if(!part.keys.length) throw new KitTypeError('MISSING_FIELD',at+'.keys','Choose a resting key.');
      const pcs=new Set(part.keys.map(n=>int(n,0,127,at+'.keys','Resting key')%12));
      const rests=line.filter(x=>pcs.has(x.n%12));
      for(const [j,x] of rests.entries()){
        const space=(rests[j+1]?.s??steps)-x.s;
        add(x,x.s+delay,Math.min(space,Math.max(4,x.l))-delay);
      }
    } else if(part.role==='shadow'){
      const min=range(part.minLength??0,0,steps,at+'.minLength','Minimum length');
      for(const x of line) if(x.l>=min) add(x,x.s+delay,x.l-delay);
    } else throw new KitTypeError('UNKNOWN_VALUE',at+'.role','Unknown ensemble role.');
    return notes;
  });
}
