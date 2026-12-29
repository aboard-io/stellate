// S88_ENGINE_DIR=build/mine node tests/table/robot.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { standard, engine, start, table, change, rms, same, T } from './harness.mjs';
import { drawn, Stand } from './drawn.mjs';
import { room } from '../room/machine.mjs';
import { playing } from '../room/sound.mjs';

standard('robot');
const bench = (set={}) => table([['robot',-184,0,set],['piano']],[],
  {from:'KEYS',chosen:0,mics:[[-148,-28,97],[-148,28,97]]});
const wear = (s,what,which) => T.acts.wear(s,{slot:0,what,which,how:1});
const pose = e => {
  const s=e.status().tabletop, t=s.things[0].slice(3), m=Array.from(T.more(s,0)), p=Array.from(T.more(s,1));
  return {t,m,p,fingers:m.slice(0,10),down:p.slice(0,88).flatMap((x,i)=>x&64?[21+i]:[])};
};
const keys = [36,48,60,64,67], chord=keys.map(k=>[0,k,1,90]);
const notes=[...chord,...[55,59,62,65].map(k=>[2,k,1,84]),[4,75,2,92],[5,55,1,60]];

test('a page, a blow and a replan without allocating in the audio calls',()=>{
  mkdirSync('build/mine',{recursive:true});
  execFileSync('sh',['tests/table/bodies.sh','build/mine/robot'],{
    env:{...process.env,MAIN:'tests/table/robot.cpp',OUT:'build/mine/robot-native'}
  });
  const notes=T.START.find(p=>p.id==='two-hands').players[0].notes;
  const input=notes.map(n=>n.join(' ')).join('\n');
  console.log(String(execFileSync('build/mine/robot-native',[],{input})).trim());
});

test('each reachable strike reaches the grand in five milliseconds with one finger per key',async()=>{
  const e=await start(bench(),{notes});
  const expected=notes.map(([s,k])=>[s*125,k]);
  let previous=[], worst=0, lastKeys=[], lastDown=[];
  for(let ms=1;ms<=760;++ms) {
    e.render(.001);
    const {down,fingers,t,p}=pose(e);
    // The damper control tick follows the hammer. Allow that tick for
    // the grand's held bits to catch up on either edge of each key.
    const keys=fingers.filter(Boolean);
    assert.equal(new Set(keys).size,keys.length);
    for (const k of new Set([...keys,...down,...lastKeys,...lastDown])) {
      if (keys.includes(k)===lastKeys.includes(k)) assert.equal(keys.includes(k),down.includes(k));
    }
    lastKeys=keys; lastDown=down;
    for(let j=0;j<10;++j) if(fingers[j])
      assert(Math.abs(Stand.LOOKS.piano.keyAt(fingers[j])-t[j<5?0:1])<=11.02);
    // The grand toggles a bit only on the blow of a hammer.
    for(let i=0;i<88;++i) if((previous[103+(i>>3)]^p[103+(i>>3)])&(1<<(i&7))) {
      const ix=expected.findIndex(([,k])=>k===i+21);
      assert(ix>=0,'unwritten hammer '+(i+21));
      const [[at]]=expected.splice(ix,1);
      worst=Math.max(worst,ms-at);
      assert(ms>=at && ms-at<=5, [ms,at,i+21].join(' '));
    }
    previous=p;
  }
  assert.deepEqual(expected,[]);
  console.log('latest hammer, ms',worst);
});

test('written dynamics reach the strings, and a second performance is identical',async()=>{
  const score={notes:[[0,60,1,45],[2,60,1,80],[4,60,1,114]]};
  const e=await start(bench(),score), b=await start(bench(),score);
  const levels=[];
  for(let i=0;i<3;i++) {
    const take=e.render(.25);
    same(take,b.render(.25));
    levels.push(rms(take));
  }
  console.log('RMS at 45, 80 and 114',levels);
  assert(levels[1]>levels[0]*1.4 && levels[2]>levels[1]*1.2);
  const absent=bench(); absent.things[1].x+=80;
  assert.equal(rms((await start(absent,score)).render(.5)),0);
});

test('one arm has to travel the full compass, and arrives late',async()=>{
  const e=await start(wear(bench(),'arm',1),{notes:[[0,21,.1],[1,108,4]]});
  e.render(.01); assert.deepEqual(pose(e).down,[21]);
  const origin=pose(e).t[0];
  e.render(.12);
  assert(pose(e).t[0]>origin+5);
  assert.deepEqual(pose(e).down,[]);
  let at=130;
  while(at<650 && !pose(e).down.length) { e.render(.002); at+=2; }
  assert.deepEqual(pose(e).down,[108]);
  console.log('full compass, ms late',at-125);
  assert(at>300 && at<600);
});

test('a missing finger changes the plan, never the grand, and mending restores it',async()=>{
  const s=bench(), play=async state=>{
    const e=await start(state,{notes:[[0,66,3],[4,66,3]]});
    e.render(.04); return e;
  };
  const good=await play(s), j=pose(good).fingers.indexOf(66);
  assert(j>=0);
  const broken=wear(s,'finger',j), bad=await play(broken);
  assert.equal(pose(bad).fingers[j],0);
  assert.deepEqual(pose(bad).down,[66]);
  assert.deepEqual(pose(good).p,pose(bad).p);
  const {t,m}=pose(bad);
  assert.equal(drawn('robot',{told:t,more:m}).filter(p=>p.name==='pad').length,9);
  change(bad,T.acts.mend(broken,{slot:0})); bad.render(.51);
  good.render(.51);
  assert.notEqual(pose(good).fingers.indexOf(66),j); // alternate on the repeat
  assert.deepEqual(pose(bad).fingers,pose(good).fingers);
  assert.equal(pose(bad).t[6],0);
});

test('wrist drag, wear and wine affect each hand independently',async()=>{
  const score={notes:[[0,72,2],[3,72,2],[6,72,2],[9,72,2]]};
  const s=bench(), e=await start(s,score);
  e.render(.05); change(e,bench({RIGHT:70})); e.render(.36);
  assert(pose(e).down[0]>72);
  change(e,s); e.render(.38); assert.deepEqual(pose(e).down,[72]);
  assert(e.call('tabletopThrow',0,0,0,[-184,-12,115],[0,0,-300]));
  e.render(.06); const hit=pose(e);
  assert(hit.t[6]); assert.deepEqual(hit.down,[72]);
  e.render(.32); assert.deepEqual(pose(e).down,[72]);
  e.render(.16); assert.deepEqual(pose(e).down,[72]);
  change(e,T.acts.mend(s,{slot:0})); e.render(.04); assert.equal(pose(e).t[6],0);
  for(const set of [{OIL:0},{WINE:100}]) {
    const late=await start(bench(set),score); late.render(.006);
    assert.deepEqual(pose(late).down,[]);
    late.render(.13); assert.deepEqual(pose(late).down,[72]);
  }
});

test('each hand edit is one command and a missing arm no longer catches bricks',async()=>{
  const m=await room();
  m.fresh();
  assert((await m.did('room.use',{preset:'duck'})).ok);
  const edit=async (id,args)=>{
    const r=await m.did('room.'+id,{slot:0,...args});
    assert(r.ok,r.why);
    assert.equal(r.steps,1);
  };
  await edit('set',{key:'LEFT',value:65});
  await edit('wear',{what:'finger',which:2,how:1});
  await edit('wear',{what:'arm',which:1,how:1});
  const boxes=async()=>{
    const e=await playing(m);
    e.render(.6);
    const {t,m:more}=pose(e);
    return Stand.LOOKS.robot.catches(t,more);
  };
  const left=await boxes();
  assert.equal(left.length,3);
  await edit('mend');
  assert.equal((await boxes()).length,6);
});

test('the three starts, the shoes and a forearm clearing actual keys',async()=>{
  const m=await room();
  for(const preset of ['two-hands','four-hands','duck']) {
    m.fresh(); assert((await m.did('room.use',{preset})).ok);
    const e=await playing(m);
    e.render(.16);
    if(preset==='duck') {
      assert(pose(e).down.length>4);
      e.render(.38); assert(pose(e).m[33]&1); assert.deepEqual(pose(e).down,[65]);
      const stuck=await start(wear(wear(m.table(),'arm',0),'arm',1));
      stuck.render(.8); assert(pose(stuck).down.length>4);
    } else if(preset==='four-hands') {
      assert(pose(e).m[32]>60 && pose(e).p[102]>60);
      e.render(.55); assert(e.status().tabletop.things[2][0]>0);
    } else {
      assert.equal(m.M.song.tracks.at(-1).patterns[0].notes.length,596);
      e.render(.2); assert.deepEqual(pose(e).down,[65]);
    }
    assert(e.render(.5).rms>.0001);
  }
});

test('the complete invention at 104 beats a minute, including both unisons',async()=>{
  const m=await room(); m.fresh();
  assert((await m.did('room.use',{preset:'two-hands'})).ok);
  const e=await engine(), track=m.M.song.tracks.at(-1);
  assert(e.call('setSong',JSON.stringify(m.w.S88Hosts.expand(m.M.song,false))));
  e.call('transport',{mode:'SONG'}); e.call('play');
  assert.equal(track.div,0);
  const score=track.patterns[0].notes;
  const ticks=3000; // one 16-sample step at 48 kHz
  let block=0, previous=[], latest=0;
  const advance=to=>{
    if(to>block) e.render((to-block)/ticks);
    block=to;
    const {p,t,fingers}=pose(e);
    const keys=[];
    for(let i=0;i<88;++i) if((previous[103+(i>>3)]^p[103+(i>>3)])&(1<<(i&7))) keys.push(i+21);
    previous=p;
    for(let j=0;j<10;++j) if(fingers[j])
      assert(Math.abs(Stand.LOOKS.piano.keyAt(fingers[j])-t[j<5?0:1])<=11.02);
    return keys;
  };
  for(let i=0;i<score.length;) {
    const time=q=>(q.s+q.o*.01)*30/104;
    const sec=time(score[i]), wanted=[];
    while(i<score.length && time(score[i])===sec) wanted.push(score[i++].n);
    const before=Math.floor(sec*ticks+1e-7);
    assert.deepEqual(advance(before),[]);
    const got=[];
    for (let d=1;d<=15 && got.length<wanted.length;++d) got.push(...advance(before+d));
    assert.deepEqual(got.sort((a,b)=>a-b),wanted.sort((a,b)=>a-b),'at '+sec);
    latest=Math.max(latest,1000*(block/ticks-sec));
  }
  console.log(score.length,'strikes, latest observed at',latest.toFixed(2),'ms');
  assert(latest<=5);
});

test('stop cancels a journey, a late cam, held keys and the feet',async()=>{
  for (const ms of [25,148,330]) {
    const e=await start(wear(bench({WINE:60}),'arm',1),{notes:[[0,21,1],[1,108,8]]});
    e.render(ms/1000);
    const blows=pose(e).p.slice(103,114);
    e.call('stop');
    for (const t of [.05,.3,.6]) {
      e.render(t);
      const {down,p,m}=pose(e);
      assert.deepEqual(down,[]);
      assert.deepEqual(p.slice(103,114),blows);
      assert.deepEqual(m.slice(30,33),[0,0,0]);
    }
  }
});

test('seated at the grand, releases and strikes are independent of block boundaries',async()=>{
  const a=await start(bench(),{notes}), b=await start(bench(),{notes});
  same(a.render(1.2),b.render(1.2,[1,47,231,512,99]));
  assert.deepEqual(pose(a),pose(b));
});

test('downbeat after a seam and a seek, including a restored checkpoint',async()=>{
  const s=T.state({...bench(),bars:1});
  const music=[[0,22,2],[4,72,1],[6,88,2],[10,62,2],[14,75,1]];
  const e=await start(s,{notes:music,bars:1});
  e.render(.02); const opening=pose(e);
  assert.deepEqual(opening.down,[22]);
  e.render(2);
  assert.deepEqual(pose(e).down,[22]);
  assert.deepEqual(pose(e).fingers,opening.fingers);
  const page=[...music,...music.map(([at,k,l])=>[at+16,k,l])];
  const a=await start(bench(),{notes:page}), b=await start(bench(),{notes:page,from:1});
  a.render(2.14); b.render(.14);
  const check=()=>{
    assert.deepEqual(pose(b).fingers,pose(a).fingers);
    assert.deepEqual(pose(b).t.slice(0,2),pose(a).t.slice(0,2));
  };
  check();
  a.call('locate',{bar:1}); a.render(2); check();
});

test('sober phrasing leads with the melody, Strength at zero evens the chord',async()=>{
  const chord={notes:[[0,48,2,90],[0,76,2,90]]};
  const take=async strength=>{
    const e=await start(bench({STRENGTH:strength,WINE:0}),chord);
    const hits={};
    for(let i=1;i<=18;++i) {
      e.render(16/48000);
      const {m,fingers}=pose(e);
      fingers.forEach((k,j)=>{ if(k) hits[k]??=[i,m[38+j]]; });
    }
    return hits;
  };
  const plain=await take(0), shaped=await take(50);
  assert(plain[48] && shaped[76]);
  assert.deepEqual(plain[48],plain[76]);
  assert(shaped[48][0]>shaped[76][0] && shaped[48][1]<shaped[76][1]);
});

test('paper and a resting brick already own their keys',async()=>{
  const s=bench(), roll={name:'Held',length:64,notes:[0,60,8,90]};
  const paper=T.state({...s,things:s.things.map(t=>t.kind==='piano'?{...t,roll}:t)});
  const brick=T.state({...s,thrown:[['brick',1,-127,Stand.LOOKS.piano.keyAt(60),78.65,0,0,0,1]]});
  for(const state of [paper,brick]) {
    const e=await start(state,{notes:[[1,60,1,90]]});
    e.render(.1);
    const before=pose(e);
    assert(before.down.includes(60));
    e.render(.08);
    assert.deepEqual(pose(e).p.slice(103,114),before.p.slice(103,114));
  }
});

test('picking and drawing follow a swept brick to the floor',async()=>{
  const m=await room(); m.fresh();
  assert((await m.did('room.use',{preset:'duck'})).ok);
  const s=m.table(), e=await playing(m);
  const height=t=>{
    e.render(t);
    m.M.status=e.status();
    return m.w.S88TableThrow.placed(m.T,s,s.thrown[0]).y;
  };
  assert(height(.1)>75);
  assert(height(.9)<30);
  const z=height(1);
  const {placed,corners,spun}=m.w.S88TableThrow;
  const {q}=placed(m.T,s,s.thrown[0]);
  const bottom=z+Math.min(...corners('brick').map(v=>spun(q,v)[1]));
  assert(Math.abs(bottom)<.05, 'a face on the floor');
  assert.equal(height(.25),z);
});

test('the hands and head follow the same phrase through a ball and a brick',async()=>{
  const score={notes:[[0,48,6],[0,72,4],[5,74,3],[8,60,3],[11,67,5]]};
  const plain=await start(bench(),score), played=await start(bench(),score);
  let last;
  for(let i=0;i<500;i++) {
    if(i===25 || i===225)
      assert(played.call('tabletopThrow',0,0,i===25?1:0,[0,25,175],[0,0,-420]));
    for(const e of [plain,played]) e.render(.004);
    const a=pose(played), b=pose(plain);
    assert.deepEqual(a.t.slice(0,9),b.t.slice(0,9));
    assert.deepEqual(a.fingers,b.fingers);
    assert.deepEqual(a.m.slice(177),b.m.slice(177));
    if(i) assert(Math.hypot(.78*(a.t[4]-last[4]),.26*(a.t[2]-last[2]))<=.25*.004);
    last=a.t;
  }
});

test('a blow to the bench cannot take a finger',async()=>{
  const e=await start(bench(),{notes:[[0,67,4]]});
  e.render(.05);
  assert(e.call('tabletopThrow',0,0,0,[-184,-37,42],[0,300,0]));
  e.render(.05);
  assert.deepEqual(pose(e).down,[67]);
  assert.equal(pose(e).t[6],0);
});

test('a seek into the invention keeps the held voice under the same finger',async()=>{
  const m=await room(); m.fresh();
  assert((await m.did('room.use',{preset:'two-hands'})).ok);
  const through=await playing(m);
  let elapsed=0;
  for (const from of [1,2,3,5]) {
    const jump=await playing(m,{from});
    const at=from*240/104+.08;
    through.render(at-elapsed); elapsed=at;
    jump.render(.08);
    const a=pose(through), b=pose(jump);
    assert.deepEqual(b.fingers,a.fingers);
    assert.deepEqual(b.down,a.down);
    // Each render rounds to the nearest block of 128 samples.
    for (let h=0;h<2;++h) assert(Math.abs(a.t[h]-b.t[h])<.1);
  }
});

test('stop leaves a pending sweep alone and a dry, tipsy rail comes to rest',async()=>{
  const m=await room(); m.fresh();
  assert((await m.did('room.use',{preset:'duck'})).ok);
  const e=await playing(m);
  e.render(.17);
  assert(pose(e).m[35]);
  e.call('stop'); e.render(.95);
  assert.equal(pose(e).m[35],0);
  assert.equal(pose(e).m[33],0);
  const dry=await start(bench({OIL:0,WINE:100}),{notes});
  dry.render(.55); dry.call('stop'); dry.render(.7);
  const resting=pose(dry).t.slice(0,2);
  dry.render(.6);
  assert.deepEqual(pose(dry).t.slice(0,2),resting);
});

const offset=(x,y,turn,set={})=>table([['robot',-184,0],['piano',x,y,set,turn]],[],
  {from:'KEYS',chosen:0,mics:[[90,-220,127],[90,220,127]]});

test('dropping the bench at a turned grand, then leaving it deliberately off centre',async()=>{
  const m=await room();
  m.fresh(); m.w.S88State.U.track=1;
  assert((await m.did('room.add',{kind:'piano',turn:25,x:10,y:10})).ok);
  assert((await m.did('room.add',{kind:'robot'})).ok);
  const find=id=>m.table().things.find(t=>t.kind===id);
  const p=find('piano'),r=find('robot'),a=p.turn*Math.PI/180;
  assert.equal(r.turn,p.turn);
  assert(Math.hypot(r.x-p.x+184*Math.cos(a),r.y-p.y+184*Math.sin(a))<.1);
  const {slot}=r,x=r.x-7,y=r.y+13;
  assert((await m.did('room.move',{slot,x,y})).ok);
  assert(Math.hypot(find('robot').x-x,find('robot').y-y)<.1);
  assert((await m.did('room.move',{slot,x:p.x,y:p.y})).ok);
  const away=find('robot');
  assert(Math.hypot(away.x-p.x,away.y-p.y)>50);
});

test('which notes of the same line reach a hammer as the case moves',async()=>{
  const written=[36,43,48,53,57,60,63,67,72,76,84,89];
  const notes=written.map((k,i)=>[i*2,k,1,90]);
  for(const [x,y,turn,lost=[]] of [
    [0,0,0],[-12,0,0],[10,-16,12],[8,18,-12],[0,0,25],[0,0,-25],
    [30,0,25,[36,43,63]],[0,-100,0,[36]],[80,0,0,written]
  ]) {
    const state=offset(x,y,turn);
    const e=await start(state,{notes});
    let old=[],got=[],air=0;
    for (const k of written) {
      for (const dt of [.10,.15]) {
        e.render(dt);
        const {m,p,fingers}=pose(e);
        if (m.slice(10,20).some(v=>v>200) && !fingers.includes(k)) ++air;
        for(let j=0;j<88;++j)
          if((old[103+(j>>3)]^p[103+(j>>3)])&(1<<(j&7))) got.push(j+21);
        old=p;
      }
    }
    console.log('grand',x,y,turn,'lost',written.filter(k=>!got.includes(k)));
    assert.deepEqual(got,written.filter(k=>!lost.includes(k)));
    if(lost.length) assert.equal(air>0,lost.length<written.length);
  }
});

test('the case moves first, then the hands. A glancing brick turns it',async()=>{
  const e=await start(offset(0,0,0),{notes:[[0,60,3],[4,67,3],[8,69,2],[12,72,2]]});
  e.render(.1);
  assert.deepEqual(pose(e).down,[60]);
  change(e,offset(0,-20,12));
  e.render(.03); assert.deepEqual(pose(e).down,[]);
  e.render(.42); assert.deepEqual(pose(e).down,[67]);
  assert(e.call('tabletopThrow',0,0,0,[-140,-94,75],[590,125,0]));
  e.render(.08);
  assert.deepEqual(pose(e).down,[67]);
  assert(e.status().tabletop.things[1][14]>0);
  e.render(.92); assert.deepEqual(pose(e).down,[72]);
});

// Drop a vertical ray from the middle of a pad on the triangles of
// the particular key it is playing. No copy of the tilt calculation.
function surface({points,faces},x,z) {
  let top=-Infinity;
  for(let i=0;i<faces.length;i+=3) {
    const [a,b,c]=[0,1,2].map(j=>points[faces[i+j]]);
    const u=b[0]-a[0],v=b[2]-a[2],s=c[0]-a[0],t=c[2]-a[2],det=u*t-s*v;
    if(Math.abs(det)<1e-7) continue;
    const h=((x-a[0])*t-(z-a[2])*s)/det,k=((z-a[2])*u-(x-a[0])*v)/det;
    if(h>=0 && k>=0 && h+k<=1) top=Math.max(top,a[1]+h*(b[1]-a[1])+k*(c[1]-a[1]));
  }
  return top;
}

test('the felt meets a white and a black key, even on two legs',async()=>{
  const upright=offset(0,0,25),a=25*Math.PI/180,c=Math.cos(a),d=Math.sin(a);
  let worst=0;
  for(const leg of [-1,0,1,2]) {
    const s=leg<0?upright:T.acts.wear(upright,{slot:1,what:'leg',which:leg,how:100});
    const e=await start(s,{notes:[[0,61,16],[0,65,16]]});
    e.render(.7);
    const {m,t,p,down}=pose(e);
    assert.deepEqual(down,[61,65]);
    const pads=drawn('robot',{told:t,more:m}).filter(q=>q.name==='pad');
    const keys=drawn('piano',{told:e.status().tabletop.things[1].slice(3),more:p,px:3})
      .filter(q=>/^w(\d+|Low|Top)$|^black$/.test(q.name));
    for(const key of down) {
      const points=pads[m.indexOf(key)].points;
      const centre=i=>points.reduce((sum,q)=>sum+q[i],0)/points.length;
      const x=centre(0)-184,z=centre(2),y=Math.min(...points.map(q=>q[1]));
      const top=surface(keys[key-21],x*c+z*d,z*c-x*d);
      worst=Math.max(worst,Math.abs(y-top));
    }
  }
  console.log('felt to key, worst cm',worst);
  assert(worst<1);
});

test('on castors at 16, 128 and 256 samples, over the seam and from a jump',async()=>{
  const s=T.state({...offset(0,0,25,{CASTORS:59}),bars:1});
  const score={notes:[[0,53,2],[4,74,2],[8,72,2],[12,67,1]],bars:1};
  const e=await start(s,score);
  const audio=e.render(2.12,[16]);
  for(const size of [128,256]) {
    const other=await start(s,score);
    same(audio,other.render(2.12,[size]));
    assert.deepEqual(pose(e),pose(other));
  }
  const opening=await start(s,score); opening.render(.12);
  assert.deepEqual(pose(e).m,pose(opening).m);
  const m=await room(); m.fresh();
  assert((await m.did('room.use',{preset:'castors'})).ok);
  const through=await playing(m),jump=await playing(m,{from:8});
  through.render(16.08); jump.render(.08);
  for(const q of [through,jump]) assert(q.status().tabletop.things[1][13]>33);
  assert.deepEqual(pose(through).t,pose(jump).t);
  assert.deepEqual(pose(through).m,pose(jump).m);
});

test('a distant chord lands late and hard, then the gap shrinks within a beat',async()=>{
  const line=[[0,52,1,90],[2,55,1,90],[4,64,1,90],[6,59,1,90]];
  const touches=async s=>{
    const e=await start(s,{notes:line});
    const got=[];
    let was=[];
    for(let ms=5;ms<=800;ms+=5) {
      e.render(.005);
      const {m,fingers}=pose(e);
      fingers.forEach((k,j)=>{
        if(k && k!==was[j]) got.push({ms,k,j,speed:m[38+j]});
      });
      was=fingers;
    }
    return got;
  };
  const home=await touches(bench()), turned=await touches(offset(0,0,25));
  const far=await touches(offset(30,0,25));
  assert.deepEqual(turned.map(t=>t.k),home.map(t=>t.k));
  assert.deepEqual(far.map(t=>t.k),home.map(t=>t.k));
  const late=far.map((hit,i)=>hit.ms-home[i].ms);
  assert(late[0]>130 && late[0]>late[1] && late[1]>late[2] && late[2]<30);
  assert(far[0].speed>turned[0].speed*1.25);
});

test('the same hand learns an octave, correcting the near edge with the same finger',async()=>{
  const line=[0,16].flatMap(at=>[[at,60,3],[at,72,3],[at+4,48,2],[at+4,70,2],[at+6,72,2]]);
  const e=await start(offset(18,0,25),{notes:line});
  const pass=()=>{
    e.render(.42);
    const {m}=pose(e);
    const lean=((m[173]|m[174]<<8)<<16>>16)/16;
    let was=[],hits=[];
    for(let ms=-76;ms<=420;ms+=4) {
      e.render(.004);
      const {fingers}=pose(e);
      fingers.forEach((k,j)=>{
        if(k && k!==was[j]) hits.push({ms,k,j});
      });
      was=fingers;
    }
    e.render(1.08);
    const grace=hits.find(h=>h.k===49),right=hits.find(h=>h.k===48);
    assert(grace && right && grace.j===right.j);
    assert(right.ms-grace.ms>=20 && right.ms-grace.ms<=50);
    return {lean,late:right.ms};
  };
  const first=pass(),again=pass();
  console.log('same octave, cm forward and ms late',first,again);
  assert(again.lean>first.lean && again.late<first.late-35);
});

test('the moving grand ends with one late F after a slide of the bench',async()=>{
  const m=await room(); m.fresh();
  assert((await m.did('room.use',{preset:'castors'})).ok);
  const e=await playing(m);
  e.render(18);
  const before=pose(e);
  assert.equal(before.m[171],0);
  e.render(.25);
  const moving=pose(e);
  assert(moving.m[171]>80);
  assert.deepEqual(moving.down,[]);
  e.render(.25);
  const end=pose(e);
  assert.deepEqual(end.down,[41]);
  assert(end.m[38+end.fingers.indexOf(41)]>170);
  const heard=[];
  for(let i=0;i<88;++i)
    if((before.p[103+(i>>3)]^end.p[103+(i>>3)])&(1<<(i&7))) heard.push(i+21);
  assert.deepEqual(heard,[41]);
});

test('repeated pitches queue behind a lunge, and stop cancels the queue',async()=>{
  const state=offset(30,0,25),notes=[0,1,2,3].map(at=>[at,52,.5,80]);
  const e=await start(state,{notes});
  const strikes=[];
  let before=0;
  for(let ms=2;ms<=500;ms+=2) {
    e.render(.002);
    const byte=pose(e).p[106];
    if((byte^before)&128) strikes.push(ms);
    before=byte;
  }
  assert.equal(strikes.length,4);
  assert(strikes[0]>140 && strikes[3]<430);
  const stopped=await start(state,{notes});
  stopped.render(.14);
  stopped.call('stop');
  stopped.render(.6);
  assert.deepEqual(pose(stopped).down,[]);
  assert(!pose(stopped).m.slice(10,30).some(Boolean));
  assert(!pose(stopped).p.slice(103,114).some(Boolean));
});

test('its track hears the piano it plays, whether or not the piano has a track too', async () => {
  const m = await room();
  m.fresh(); await m.did('room.use', { preset: 'cello-everything' });
  const whole = m.w.S88Hosts.expand(structuredClone(m.M.song), false);
  const heard = async change => {
    const s = structuredClone(whole), at = slot => s.tracks.find(t => t.stands === slot);
    for (const p of at(1).patterns) p.notes = []; // (the cello waits)
    change(at);
    const e = await engine();
    e.call('setSong', JSON.stringify(s)); e.call('transport', { mode: 'SONG' }); e.call('play');
    return 20 * Math.log10(rms(e.render(6)));
  };
  const both = await heard(() => {}), alone = await heard(at => { delete at(0).stands; });
  assert(alone > -34 && Math.abs(both - alone) < 6, `${alone.toFixed(1)} dB by its own track, ${both.toFixed(1)} with the piano's`);
});

test('a trill turns the wrist while the forearm stays over the same keys',async()=>{
  const notes=Array.from({length:16},(_,i)=>[i,72+2*(i%2),.9,90]);
  const e=await start(bench(),{notes});
  let last, speed=0;
  const yaw=[], roll=[];
  for(let i=0;i<195;++i) {
    e.render(.01);
    const {t,m}=pose(e);
    const angles=m.slice(177,183).map(v=>(v-128)/4);
    assert.equal(angles.length,6);
    for(let h=0;h<2;++h) {
      const [side,bend,twist]=angles.slice(3*h);
      const out=h?side:-side;
      assert(out>=-20 && out<=30 && Math.abs(bend)<=30 && Math.abs(twist)<=28);
    }
    if(last) {
      speed=Math.max(speed,100*Math.abs(t[1]-last.x));
      angles.forEach((a,j)=>assert(Math.abs(a-last.angles[j])<=[2.6,2.2,3.2][j%3]+.25));
    }
    last={x:t[1],angles};
    yaw.push(angles[3]); roll.push(angles[5]);
  }
  assert(speed<10);
  for(const a of [yaw,roll]) assert(Math.max(...a)-Math.min(...a)>3);
});

test('a scale passes the thumb under, then the hand back over it',async()=>{
  for(const keys of [[60,62,64,65,67,69,71,72],[72,71,69,67,65,64,62,60]]) {
    const e=await start(bench(),{notes:keys.map((k,i)=>[i,k,1,90])});
    const digits=keys.map((k,i)=>{
      e.render(i?.125:.005);
      return pose(e).fingers.indexOf(k);
    });
    const ascending=[5,6,7,5,6,7,8,9];
    assert.deepEqual(digits,keys[0]===60?ascending:ascending.reverse());
  }
});

test('the wide white keys and the fast changes of register all reach the hammers',async()=>{
  for(const keys of [[[40,64,81]],Array.from({length:12},(_,i)=>[[24,60,96][i%3]])]) {
    const notes=keys.flatMap((chord,i)=>chord.map(k=>[i,k,.8,92]));
    const e=await start(bench(),{notes,bpm:180});
    let previous=[];
    for(const [i,chord] of keys.entries()) {
      e.render(i?1/12:.005);
      const {p}=pose(e), heard=[];
      for(let k=0;k<88;++k) if((p[103+(k>>3)]^previous[103+(k>>3)])&(1<<(k&7))) heard.push(k+21);
      assert.deepEqual(heard,chord);
      previous=p;
    }
  }
});
