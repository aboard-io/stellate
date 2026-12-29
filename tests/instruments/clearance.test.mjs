import test from 'node:test';
import assert from 'node:assert/strict';
import { instruments, readParts, assembleRoom } from '../../tools/instrument.mjs';
import { geometry, crosses, gap } from './clearance.mjs';
import { parse } from '../../tools/table-things.mjs';

// Convex hull of the drawn floor contacts. Use neither the nominal
// footprint nor the radius used to construct the holder.
function balanced(s,meshes) {
  const feet=meshes.flatMap(m=>m.lo[1]<.02 ? m.points.filter(p=>p[1]<.02).map(([x,,z])=>[x,z]) : []);
  feet.sort((a,b)=>a[0]-b[0] || a[1]-b[1]);
  const turn=([x,y],[u,v],[a,b])=>(u-x)*(b-y)-(v-y)*(a-x);
  function chain(points) {
    const out=[];
    for (const p of points) {
      while (out.length>1 && turn(out.at(-2),out.at(-1),p)<=0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  }
  const hull=chain(feet).concat(chain(feet.reverse()));
  const {thing}=parse('thing study v1\n'+s.spl,'study');
  const center=[1,2].map(j=>thing.solids.reduce((sum,q,i)=>sum+s.masses[i]*q[j],0)/s.grams);
  return hull.length>=3 && hull.every((p,i)=>turn(p,hull[(i+1)%hull.length],center)>=0);
}

// Count the bearing members in the integral designs, including the two
// pedal boards. An isolated foot above the floor can leave a stable hull.
const contacts = new Map();
for (const [count,ids] of [
  [1,'cowbell jazz-kick room-kick open-piano saron tabla tambourine tapper'],
  [2,'bowed-cello double-bass upright-bass gong-ageng'],
  [3,'bongo conga mridangam steel-pan surdo timbales'],
  [4,'celesta clav concert-vibraphone crotales dhol electric-grand harpsichord kendang koto marimba pedal-harp steel-marimba taiko tonewheel-organ tubular-bells upright-piano xylophone'],
  [5,'reed-piano tine-piano']
]) for (const id of ids.split(' ')) contacts.set(id,count);

test('instrument loads stand inside the polygon of actual ground contacts',()=>{
  const failures=[];
  for (const [id] of instruments) {
    const {s,pose}=geometry(id), m=pose();
    if (!s.stand) assert.equal(m.filter(a=>a.lo[1]<.015).length,contacts.get(id),id+' ground contacts');
    if (Math.abs(Math.min(...m.map(a=>a.lo[1])))>.01 || !balanced(s,m)) failures.push(id);
  }
  assert.deepEqual(failures,[]);
});

// Per-instrument targets from the review. Intervals refer to different
// builds and sizes, so measure deviation from the nearest end of a range.
const mass = {
  trumpet:[1050,1225],flugelhorn:[1150,1350],horn:[2400,2700],tuba:[8500,10500],
  'tenor-trombone':[1700,1950],cornett:[150,250],'alto-sax':[2400,2600],
  'tenor-sax':[3100,3400],'baritone-sax':[5000,6100],'soprano-sax':[1200,1400],
  'bass-clarinet':[3300,3800],clarinet:[750,850],bassoon:[3000,3500],contrabassoon:[9500,11500],
  'english-horn':[950,1050],oboe:[600,700],flute:[410,460],piccolo:[130,160],
  recorder:[85,110],shakuhachi:[350,450],violin:[400,450],viola:[580],fiddle:[460],
  'bowed-cello':[2500,3500],'double-bass':[10000],celesta:[74000,80000],
  'upright-piano':[228000],sarangi:[2000], erhu:[850], 'reed-piano':[25400], 'tonewheel-organ':[141000],
  'steel-pan':[9000,11000], saron:[7000,12000], 'gong-ageng':[38000,55000],clav:[33000],harpsichord:[40000],'tine-piano':[59000],
  accordion:[11700],harmonium:[10000],'pipe-organ':[19000],'concert-vibraphone':[58000],
  xylophone:[30000,36000],crotales:[14000,16000],'tubular-bells':[85000],
  kalimba:[366],glockenspiel:[12870],timbales:[10000,15000],
  bongo:[3200,4500], conga:[11000,12700], mridangam:[6000,10000], kendang:[6000,9000],
  taiko:[16000,21000], tabla:[5000,7000], surdo:[4500,7000], dhol:[7000,14000],
  cowbell:[300,700], tambourine:[350,700], woodblock:[450,850], agogo:[500,800]
};
// Half-open member ranges for bare instruments with an integral studio
// stand or striker. The timbales reference includes the complete stand.
const bare = {
  bongo:[1,8], conga:[1,5], mridangam:[1,5], kendang:[1,5], taiko:[1,6],
  tabla:[1,7], surdo:[1,5], dhol:[1,5], cowbell:[2,3], tambourine:[1,5],
  agogo:[1,4], woodblock:[1,3]
};
test('stock weights are within 15 percent of the cited builds',()=>{
  for (const [id,[low,high=low]] of Object.entries(mass)) {
    const s=assembleRoom(readParts(id));
    const count=new Set(s.draw.filter(q=>q.holder).map(q=>q.piece)).size;
    const body=s.masses.slice(0,s.masses.length-count);
    if (s.family==='string') body.pop(); // bow
    const g=body.slice(...(bare[id]||[])).reduce((a,b)=>a+b,0);
    assert(g>=low*.85 && g<=high*1.15,id+' '+g);
  }
});

function clearance(id, a, b, failures) {
  for (const x of a) for (const y of b) {
    if (x.i===y.i || x.q.piece===y.q.piece && !!x.q.holder===!!y.q.holder) continue;
    if (crosses(x,y)) failures.add(id+' '+x.i+' / '+y.i);
  }
}

test('support surfaces meet the load and clear moving parts throughout the stroke',()=>{
  const failures=new Set();
  for (const [id] of instruments) {
    const {s,pose}=geometry(id);
    if (!s.stand) continue;
    const m=pose(), holder=m.filter(a=>a.q.holder), body=m.filter(a=>!a.q.holder);
    clearance(id,holder,body,failures);
    // Every leg must make contact with both the ground and the rim.
    const contact=(a,b)=>gap(a,b,.12)<=.10001;
    const feet=new Set(holder.filter(a=>a.lo[1]<.01).map(a=>a.q.piece));
    if (s.stand.type==='legs' && feet.size!==3) failures.add(id+' floating leg');
    for (const piece of feet) {
      const bearing=s.stand.type==='legs' ? holder.filter(a=>a.q.piece===piece) : holder;
      if (!bearing.some(a=>body.some(b=>contact(a,b)))) failures.add(id+' gap at '+piece);
    }
    if (s.stand.type==='stand') {
      const bottom=Math.min(...body.map(a=>a.lo[1]));
      const soles=body.filter(a=>a.lo[1]<bottom+.01);
      if (['music-box','kalimba','glockenspiel'].includes(id)) assert.equal(soles.length,4,id);
      for (const foot of soles) {
        if (!holder.some(a=>contact(a,foot))) failures.add(id+' unsupported '+foot.i);
      }
    }
    const moving=body.filter(a=>a.q.motion!=null);
    const include=name=>s.draw[+name.slice(4)]?.motion!=null;
    for (const force of [.25,.5,.75,1]) {
      // Without a note the look reads individual channels directly.
      const more=Array(256).fill(force);
      clearance(id,holder,pose({include,more,secs:force}),failures);
      const vectors=moving.filter(a=>a.q.motion.vector!=null);
      if (vectors.length && s.frame) {
        const ids=new Set(vectors.map(a=>a.name));
        for (const v of s.voices)
          clearance(id,holder,pose({include:n=>ids.has(n),told:[v.note,force,0]}),failures);
      } else if (moving.some(a=>typeof a.q.motion!=='object' || a.q.motion.told!=null))
        clearance(id,holder,pose({include,told:Array(16).fill(force)}),failures);
    }
  }
  assert.deepEqual([...failures],[]);
});

test('bars, resonators, comb, bridges and both striking wrists clear the frame',()=>{
  const failures=new Set();
  for (const id of ['marimba','steel-marimba','concert-vibraphone','xylophone','glockenspiel','music-box','upright-piano','tubular-bells']) {
    const {s,pose}=geometry(id);
    const rest=pose();
    if (id==='tubular-bells') {
      for (const v of s.voices) for (const force of [0,.25,.5,.75,1]) {
        const m=pose({told:[v.note,force,0]});
        clearance(id,m.filter(a=>a.q.motion?.vector!=null),m.filter(a=>a.q.motion?.vector==null),failures);
      }
    } else if (id==='upright-piano') {
      const bridges=rest.filter(a=>a.q.of==='maple' && a.q.size?.[0]===1.4);
      assert.equal(bridges.length,s.voices.length);
      clearance(id,bridges,rest.filter(a=>a.q.of==='castIron'),failures);
    } else if (id==='music-box') {
      for (const u of [0,.5,1]) {
        const m=pose({more:Array(128).fill(u)});
        clearance(id,m.filter(a=>!a.q.holder && a.q.of==='springSteel'),m.filter(a=>!a.q.holder && a.q.piece===0),failures);
      }
    } else {
      for (const u of [0,.25,.5,.75,1]) {
        const m=pose({more:Array(128).fill(u),secs:u});
        const bars=m.filter(a=>a.q.size && a.q.motion?.channel<s.voices.length);
        assert.equal(bars.length,s.voices.length,id);
        // Felt compresses at the two suspension nodes. A fan shaft is
        // journaled in the resonator walls and passes through its disc.
        const frame=m.filter(a=>!a.q.motion && a.q.of!=='redFelt' && a.q.size);
        clearance(id,bars,frame.concat(m.filter(a=>a.q.line || a.q.rings)),failures);
        clearance(id,m.filter(a=>a.q.rings && !a.q.motion),frame,failures);
      }
    }
  }
  assert.deepEqual([...failures],[]);
});

test('neighboring mallets pass clear and the pedal stops above its base',()=>{
  const failures=new Set();
  for (const id of ['marimba','steel-marimba','concert-vibraphone','xylophone','glockenspiel']) {
    const {s,pose}=geometry(id);
    const include=name=>s.draw[+name.slice(4)]?.motion?.vector!=null;
    for (const v of s.voices) for (const u of [.25,.5,.75,1]) {
      const sticks=pose({include,told:[v.note,u,0]});
      assert(sticks.length>=4,id);
      clearance(id,sticks,sticks,failures);
    }
    if (id==='concert-vibraphone') {
      for (const u of [.25,.5,.75,1]) {
        const m=pose({told:[s.voices[0].note,u,0]});
        const pedals=m.filter(a=>a.q.motion?.pivot && a.lo[1]<10);
        assert(pedals.length);
        clearance(id,pedals,m.filter(a=>!a.q.motion && a.lo[1]<10),failures);
      }
    }
  }
  assert.deepEqual([...failures],[]);
});

test('strings fall from bass to treble, with the chinrest beside the bass course',()=>{
  for (const id of ['violin','viola','fiddle','bowed-cello','double-bass','bass-viol','upright-bass','steel-guitar','nylon-guitar','electric-guitar','finger-bass']) {
    const p=readParts(id), s=assembleRoom(p);
    const offsets=s.voices.map(v=>s.draw.find(q=>q.line && q.motion?.channel===v.channel).line[1][2]);
    assert(offsets.every((z,i)=>!i || z<offsets[i-1]),id);
    if (p.rest) assert(p.rest.z*100>offsets[0],id);
  }
});

test('both erhu strings meet the saddle without cutting through the foot',()=>{
  const {pose}=geometry('erhu');
  const m=pose(), bridge=m.filter(a=>a.q.of==='maple');
  const strings=m.filter(a=>a.q.line && a.q.motion && a.q.of==='springSteel');
  assert.equal(strings.length,2);
  assert.equal(bridge.length,3);
  for (const a of strings) {
    assert(bridge.every(b=>!crosses(a,b)));
    assert(bridge.some(b=>gap(a,b,.1)<.025));
  }
});
