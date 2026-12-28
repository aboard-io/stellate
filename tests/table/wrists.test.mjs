import test from 'node:test';
import assert from 'node:assert/strict';
import {start,table,T} from './harness.mjs';
import {drawn} from './drawn.mjs';

const bench=table([['robot',-184,0],['piano']],[],{from:'KEYS',chosen:0});
const alone=arm=>T.acts.wear(bench,{slot:0,what:'arm',which:arm,how:1});
const chords=groups=>groups.flatMap((keys,i)=>keys.map(k=>[2*i,k,1.8,95]));
const wide=chords([
  [36,40,43,45,48,60,64,67,69,72],[37,41,44,46,49,61,65,68,70,73],
  [31,36,40,45,64,69,74,79],[36,53,64,81],
  [55,59,62,64,67,79,83,86,88,91],[24,28,31,33,36,48,52,55,57,60]
]);
const leaps=chords(Array.from({length:6},(_,i)=>i%2?[72,96]:[28,52]));
const scale=[60,62,64,65,67,69,71,72].map((k,i)=>[i,k,.9,90]);
const frame=e=>{
  const s=e.status().tabletop;
  return {told:s.things[0].slice(3),more:T.more(s,0),p:T.more(s,1)};
};
async function play(notes,bpm) {
  const e=await start(bench,{notes,bpm});
  const pending=notes.map(([i,k])=>[i*15000/bpm,k]);
  let prev=[],last,late=0,speed=0;
  for(let ms=2;ms<=notes.at(-1)[0]*15000/bpm+350;ms+=2) {
    e.render(.002);
    const {told,p}=frame(e);
    if(last) for(let h=0;h<2;h++) speed=Math.max(speed,500*Math.abs(told[h]-last[h]));
    for(let i=0;i<88;i++) if((p[103+(i>>3)]^prev[103+(i>>3)])&(1<<(i&7))) {
      const j=pending.findIndex(([at,k])=>at<=ms && k===21+i);
      assert(j>=0,'extra hammer '+(21+i));
      late=Math.max(late,ms-pending.splice(j,1)[0][0]);
    }
    last=told; prev=p;
  }
  return {pending,late,speed};
}
test('all 52 wide chord hammers at 200 bpm',async()=>{
  const {pending,late}=await play(wide,200);
  assert.deepEqual(pending,[]);
  assert(late<=6,late+' ms');
});
test('two hands leap together on the beat',async()=>{
  const {pending,late}=await play(leaps,60);
  assert.deepEqual(pending,[]);
  assert(late<=6,late+' ms');
});
test('fast leaps respect the carriage stop',async()=>{
  const {speed}=await play(leaps,200);
  assert(speed<481,speed+' cm/s');
});
test('the leap follows a live tempo change',async()=>{
  const notes=Array.from({length:16},(_,i)=>[2*i,i%2?96:48,1.5,90]);
  const e=await start(alone(0),{notes,bpm:60});
  e.render(1);
  e.call('setValues',[[['bpm'],200]]);
  // Process glides linearly for two seconds. Integrate its BPM
  // to find each beat, including the first steady ones at 200.
  let prev=frame(e).p,beat=0;
  for(let ms=1;ms<=2700;ms++) {
    e.render(.001);
    const {p}=frame(e);
    for(const k of [48,96]) {
      const i=k-21,j=103+(i>>3);
      if(!((prev[j]^p[j])&(1<<(i&7)))) continue;
      const at=beat*30<260?(Math.sqrt(3600+4200*beat)-60)/70:2+(30*beat-260)/200;
      assert.equal(k,notes[beat+2][1]);
      assert(Math.abs(ms-1000*at)<=6,[ms,at].join(' '));
      beat++;
    }
    prev=p;
  }
  assert.equal(beat,14);
});
test('a scale leaves the opening chord in place',async()=>{
  const e=await start(bench,{notes:[[0,96,.9,90],...scale.map(([i,...n])=>[i+1,...n])]});
  e.render(.005);
  assert(frame(e).more.slice(0,10).includes(96));
});
test('a scale leaves the bass held',async()=>{
  const notes=[[0,48,12,90],...[50,52,53,55,57,59,60].map((k,i)=>[1+i,k,.9,90])];
  const e=await start(bench,{notes});
  e.render(1.495);
  assert(frame(e).more.slice(0,10).includes(48));
});

// Check the actual triangles. Overlapping bounding boxes alone give
// false positives, particularly for the two concentric bearings.
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
function pierces(p,q,[a,b,c]) {
  const d=sub(q,p),u=sub(b,a),v=sub(c,a),n=cross(d,v),det=dot(u,n);
  if(Math.abs(det)<1e-8) return false;
  const r=sub(p,a),x=dot(r,n)/det;
  if(x<0 || x>1) return false;
  const m=cross(r,u),y=dot(d,m)/det,t=dot(v,m)/det;
  return y>=0 && x+y<=1 && t>0 && t<1;
}
function bounds(points) {
  const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x);
  for(const p of points) for(let i=0;i<3;i++) {
    lo[i]=Math.min(lo[i],p[i]); hi[i]=Math.max(hi[i],p[i]);
  }
  return {lo,hi,points};
}
const near=(a,b)=>a.lo.every((x,i)=>x<=b.hi[i] && b.lo[i]<=a.hi[i]);
function triangles(part) {
  const out=[];
  for(let i=0;i<part.faces.length;i+=3)
    out.push(bounds([0,1,2].map(j=>part.points[part.faces[i+j]])));
  return out;
}
function cuts(a,b) {
  if(!near(a,b)) return false;
  for(const x of a.tris??=triangles(a)) if(near(x,b))
    for(const y of b.tris??=triangles(b)) if(near(y,x))
      for(let i=0;i<3;i++) if(pierces(x.points[i],x.points[(i+1)%3],y.points) ||
        pierces(y.points[i],y.points[(i+1)%3],x.points)) return true;
  return false;
}
function parts(frame) {
  let hand=-1;
  return drawn('robot',frame).map((p,i)=>{
    if(p.name==='joint') ++hand;
    return {...p,...bounds(p.points),hand,id:p.name+i};
  }).filter(p=>p.hand>=0);
}
const solo=async()=>{
  const e=await start(alone(0),{notes:scale});
  e.render(.322);
  return parts(frame(e));
};
test('the wrist rings nest without cutting',async()=>{
  const rings=(await solo()).filter(p=>p.name==='rim');
  assert.equal(rings.length,2);
  assert(!cuts(...rings));
});
test('the steel lines clear the palm and wrist',async()=>{
  const all=await solo();
  for(const p of all.filter(p=>p.name==='rod' && p.material==='springSteel'))
    for(const q of all.filter(q=>['palm','ball','rim'].includes(q.name))) assert(!cuts(p,q),p.id+' '+q.id);
});
test('the rods clear the neighbouring fingers through a thumb pass',async()=>{
  const e=await start(alone(0),{notes:scale});
  for(let i=0;i<50;i++) {
    e.render(.02);
    const all=parts(frame(e));
    const digits=all.flatMap((q,j)=>q.name==='disc' && q.material==='enamel'?
      [[all[j-1],all[j+1]]]:[]);
    assert.equal(digits.length,5);
    for(const [j,d] of digits.entries()) for(const p of d)
      for(const q of digits.slice(j+1).flat()) assert(!cuts(p,q),[i,p.id,q.id].join(' '));
  }
});
test('the left arm passes clear above the right',()=>{
  // Replay the crossing from the old fingering even if the hands
  // now take a shorter route to the same chord.
  const f={told:[-11.35,-15.65,0,0,0,0,0,.9443,.9441],more:[
    0,0,0,0,48,60,0,0,0,0,0,0,0,0,255,255,...Array(52).fill(0),
    128,0,0,64,6,0,0,0,0,0,0,0,0,48,0,220,254,144,6,137,3,75,255,154,4,
    96,3,111,254,145,4,96,3,238,254,145,4,96,3,78,255,145,4,96,3,92,255,145,4,96,3,155,254,145,4,
    48,0,172,0,144,6,137,3,6,255,154,4,96,3,163,255,145,4,96,3,26,255,145,4,96,3,245,254,145,4,
    96,3,30,255,145,4,96,3,99,255,145,4,96,3,0,0,145,4,0,0,0,0,0,0,16,156,64,240,156,192
  ]};
  const all=parts(f);
  for(const p of all.filter(p=>!p.hand)) for(const q of all.filter(p=>p.hand))
    assert(!cuts(p,q),p.id+' '+q.id);
});

test('a full keyboard jump sheds the inside of the chord first',async()=>{
  const low=[21,24,28,31,33,45,48,52,55,57],high=[72,76,79,81,84,96,100,103,105,108];
  const notes=[...low.map(k=>[0,k,.9,95]),...high.map(k=>[1,k,.9,95])];
  const {pending,late}=await play(notes,200);
  assert.deepEqual(pending.map(([,k])=>k),high.slice(1,-1));
  assert(late>5);
});

test('the right hand can cross a held five-note chord',async()=>{
  const notes=[...[48,52,55,57,60].map(k=>[0,k,7.5,92]),
    ...[72,76,79,81,84].map(k=>[0,k,1,92]),[4,28,1.8,90],[4,31,1.8,90]];
  const e=await start(bench,{notes});
  let crossed=false;
  for(let i=0;i<34;i++) {
    e.render(.02);
    const f=frame(e);
    if(f.told[0]>f.told[1]) crossed=true;
    const all=parts(f);
    for(const a of all.filter(p=>!p.hand)) for(const b of all.filter(p=>p.hand))
      assert(!cuts(a,b),[i,a.id,b.id].join(' '));
  }
  assert(crossed);
});
