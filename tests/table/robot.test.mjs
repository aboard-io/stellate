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
  execFileSync('c++',['-std=c++20','-O2','tests/table/robot.cpp','-o','build/mine/robot-native']);
  console.log(String(execFileSync('build/mine/robot-native')).trim());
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
  const absent=bench(); absent.things[1].x+=45;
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

test('dragging a wrist, dry hinges, wine and a brick all disturb the player',async()=>{
  const score={notes:[[0,72,2],[3,72,2],[6,72,2],[9,72,2]]};
  const s=bench(), e=await start(s,score);
  e.render(.05); change(e,bench({RIGHT:70})); e.render(.36);
  assert(pose(e).down[0]>72);
  change(e,s); e.render(.38); assert.deepEqual(pose(e).down,[72]);
  assert(e.call('tabletopThrown',0,0,[0,0,-184,-12,110,0,0,-1,2300,300,10,.3,0,3],.25));
  e.render(.06); const hit=pose(e);
  assert(hit.t[5]>.5 && hit.t[6]); assert.deepEqual(hit.down,[]);
  e.render(.32); assert.deepEqual(pose(e).down,[]);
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

test('sober phrasing leads with the melody, Nerve at zero evens the chord',async()=>{
  const chord={notes:[[0,48,2,90],[0,76,2,90]]};
  const take=async nerve=>{
    const e=await start(bench({NERVE:nerve,WINE:0}),chord);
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
  assert.equal(height(.9),3.25);
});

test('a blow to the bench cannot take a finger',async()=>{
  const e=await start(bench(),{notes:[[0,67,4]]});
  e.render(.05);
  assert(e.call('tabletopThrown',0,0,[0,0,-184,-12,42,0,0,-1,2300,300,10,.3,0,3],.25));
  e.render(.05);
  assert(pose(e).t[5]>.5);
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
