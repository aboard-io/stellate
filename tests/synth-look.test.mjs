// node tests/synth-look.test.mjs    Optional --pictures writes the preview's input under build.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { patches, racks } from './synth-look-data.mjs';

const { S88TableStand:{ K }, S88SynthLook: Look, S88Wholes: W } = window;
const errors = [], pictures = process.argv.includes('--pictures'), panels = {}, layouts = new Set();
let count = 0, built = 0;
const transform = o => K.mul(K.at(o.x,o.y,o.z),K.mul(K.turn(o.turn||0),K.mul(K.roll(o.roll||0),
  Array.isArray(o.size) ? K.size(...o.size) : K.size(o.size))));

// Inspect actual vertices once per layout. Exercise the stand's lazy resolver, including
// a column shared by many knobs, and the same transforms as the drawing context.
function measure(look) {
  const [w,d,h] = look.size, low = [-w/2,0,-d/2], high = [w/2,h,d/2];
  let frame = K.at();
  const checked = new Set(), P = {
    list:[], own:{kind:'synth',one:1,id:1}, light(){},
    in(o,draw) { const was=frame; frame=K.mul(frame,transform(o)); draw(); frame=was; },
    part(name,mat,col,o) {
      const M = K.mul(frame,transform(o)), mesh = Look.more(K,name);
      assert.equal(mesh,look.parts[name]);
      P.list.push([mesh,M,mat,col,o.glow,null,P.own]);
      const {v,i} = mesh;
      if (!checked.has(name)) {
        checked.add(name);
        assert(v.length && v.length%8===0 && v.every(Number.isFinite),name+' vertices');
        assert(i.length && i.length%3===0 && i.every(n=>n>=0 && n<v.length/8),name+' triangles');
      }
      for (let j=0; j<v.length; j+=8) for (let k=0; k<3; ++k) {
        const a=M[k]*v[j]+M[k+4]*v[j+1]+M[k+8]*v[j+2]+M[k+12];
        if (!(a>=low[k]-.001 && a<=high[k]+.001)) assert.fail(name+' outside case on axis '+k+' at '+a);
      }
    }
  };
  look.far(P,{px:1});
  assert(P.list.every(part=>part[6].kind==='synth.far'));
  P.list.length=0;
  look.draw(P,{px:42,keys:{60:1},lamps:{level:.7}});
  const knobs = new Set(P.list.filter(part=>part[6].kind!=='synth.near').map(part=>part[6].one));
  assert.equal(knobs.size,look.spots.filter(q=>q.kind==='knob').length,'knob instances');
  assert.equal(Look.more(K,'s.box'),undefined);
}

function check(id,patch,save) {
  const p = window.S88SynthPanel.panel(id,patch);
  const look = Look.make(id,p), [w,d,h] = look.size;
  if (save && pictures) panels[id]=p;
  assert(look.size.every(x => x > 0 && Number.isFinite(x)), 'invalid dimensions ' + look.size);
  assert(look.spots.some(q => ['switch','knob','slider'].includes(q.kind)), 'no controls');
  assert.equal(new Set(look.spots.map(q => q.id)).size,look.spots.length);
  for (const q of look.spots) {
    const [x,y,z] = q.at;
    assert(q.r > 0 && Math.abs(x) <= w/2 && y >= 0 && y <= h && Math.abs(z) <= d/2, q.id + ' outside case ' + q.at);
  }
  const used = new Set();
  const P = { in(o,f) { f(); }, light() {}, part(name,mat,col,o) {
    assert(name in look.parts, 'missing ' + name);
    for (const number of Object.values(o).flat()) assert(Number.isFinite(number), name + ' non-finite transform');
    used.add(name);
  }};
  look.far(P, {px:1});
  assert(![...used].some(k=>k.includes('body') || k.includes('type')), 'near parts drawn at a distance');
  look.draw(P, {px:24,keys:{60:1},lamps:{level:.7}});
  assert(used.size > 6);
  const layout=[p.w,p.h,p.controls.length,p.plates.length,p.controls[0].param,p.cables.length].join();
  if (!layouts.has(layout)) {
    measure(look);
    layouts.add(layout);
  }
  count += look.spots.length;
}
for (const {id} of racks) {
  try {
    const tracks=await patches(id);
    assert(tracks.length,'no instruments');
    tracks.forEach((track,i)=>check(id,track,!i));
    built++;
  } catch (e) {
    errors.push(id+' '+e.message+' '+e.stack.split('\n')[1]);
  }
}
console.log(built,'of',racks.length,'racks,',count,'spots');
assert(!errors.length,errors.join('\n'));
const machines = W.ALL.filter(w=>w.machine);
for (const machine of machines) {
  const g = { nodes:[], wires:[] };
  W.put(g,machine);
  check(machine.id,g,false);
}
console.log(machines.length,'additional drum machines,',layouts.size,'mesh checks');
if (pictures) {
  mkdirSync('build/shots',{recursive:true});
  writeFileSync('build/synth-panels.js','window.panels='+JSON.stringify(panels)+';');
}

// Turn an actual dial through its limits. The rest of its group keeps the same mesh.
const testId = 'quintet';
const example = Look.make(testId,(await patches(testId))[0]);
const control = example.spots.find(s=>s.kind==='knob' && s.dial);
function take(value) {
  const out = [], lights=[];
  const up = { in(o,f){ f(); }, light(...args){ lights.push(args); },
    part(name,m,c,o){ if (name.endsWith('body')) out.push([name,Look.more(K,name),o.turn]); } };
  example.draw(up,{near:true,lamps:{level:1},params:{[control.param]:value/control.dial.scale}});
  assert(lights.length);
  return out;
}
const a=take(control.dial.min), b=take(control.dial.max);
assert.equal(a[0][1],b[0][1]);
assert(Math.abs(b[0][2]-a[0][2]-Math.PI*1.5)<1e-7);
