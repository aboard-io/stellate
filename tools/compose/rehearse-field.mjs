// node tools/compose/rehearse-field.mjs --song also saves the rehearsed
// performance in build/. Every musical decision goes through a placement.
import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {openEditor,sure} from './genre-stage.mjs';
const {win}=await openEditor(),M=win.S88;
const original=JSON.stringify(M.song);
await win.S88C.exec('playground.open',{});
// Every client can draw the band using only the open command and the map.
function bandRow(){
  const row=sure(win.S88App.field,'open field').map.read().filter(x=>x.key.startsWith('place-'));
  for(const {key,meta} of row){
    assert(meta?.instrument,key+' instrument');
    const picture=meta?.picture;
    assert(picture&&existsSync(new URL('../../ui/'+picture,import.meta.url)),key+' picture for '+meta?.instrument);
  }
  return row;
}
assert.deepEqual(bandRow().map(x=>x.meta?.role),['drums','bass','harmony','melody','voice','production']);
// Use a controlled transport clock for the rest of the rehearsal.
let step=0;
const s=win.S88App.playgroundField(()=>step),map=s.map;
/** @param {string} key */
const item=key=>sure(map.read().find(x=>x.key===key),key);
/** @param {string} key @param {StageJson} [args] */
async function run(key,args){
  const result=await map.run(key,args,{confirmed:key==='keep'});
  assert(result.ok,key+(result.ok?'':' '+result.why));
}
/** @param {string} role */
const roleKey=role=>sure(map.read().find(x=>x.meta?.role===role),'move '+role).key;
/** @param {string} role @param {string} search */
async function choose(role,search){
  const key=roleKey(role);
  const options=item(key).fields[0]?.choices||[];
  const choice=sure(options.find(o=>o.value===search)||options.find(o=>o.label.includes(search)),search);
  await run(key,{genre:String(choice.value)});
  assert.equal(item(key).meta?.source,choice.value);
}
const choices=item('everyone').fields[0]?.choices||[];
assert(choices.length>=540);
assert(s.find('Arabic pop').some(p=>p.name==='SHAABI'));
assert.equal(s.find('drum and bass')[0]?.name,'DRUM+BASS');
for(const lens of ['all','world','tone','drums','bass','melody','harmony','voice','production']){
  const dots=s.find('',lens);
  assert.equal(new Set(dots.map(p=>p.name)).size,choices.length);
  assert(new Set(dots.map(p=>p.cluster)).size>1);
}
assert(!(await map.run('place-0',{genre:'not a genre'})).ok);
await run('play');
const music=()=>JSON.stringify(M.song.tracks.map(t=>t.patterns[0]?.notes));
const baseline=music(),firstKit=item('place-0').meta?.picture;
// Scrub a real pair, compare the resulting attacks, then undo the whole drag.
const net=sure(win.S88GenreNetwork.network(),'genre field');
const a=sure(net.points[0],'first point');
const b=sure(net.points.filter(p=>p!==a).sort((p,q)=>Math.hypot(p.x-a.x,p.y-a.y)-Math.hypot(q.x-a.x,q.y-a.y))[0],'neighbour');
assert.equal(net.between('all',a.x,a.y,1).from,a.name);
const halfway=net.between('all',(a.x+b.x)/2,(a.y+b.y)/2,1);
assert.equal(halfway.amount,50);
assert.deepEqual(new Set([halfway.from,halfway.to]),new Set([a.name,b.name]));
const ends={from:'ACID HOUSE',to:'DRUM+BASS'};
const hits=()=>sure(M.song.tracks[0]?.patterns[0],'drum pattern').notes;
const sweep=async(/** @type {number} */ amount)=>{
  const r=await map.run('blend-0',{...ends,amount},{group:'drag'});
  assert(r.ok);assert(s.status().playing);
  assert.equal(item('place-0').meta?.blend?.amount,amount);
  return hits();
};
assert(!(await map.run('blend-0',{...ends,amount:101})).ok);
const left=await sweep(0),quarter=await sweep(25),mid=await sweep(50);
assert.equal(M.song.bpm,149);
assert.notEqual(JSON.stringify(quarter),JSON.stringify(mid));
const right=await sweep(100);
const addr=(/** @type {StageNote} */ n)=>n.s*128+n.n;
for(const source of [left,right]){
  const other=source===left?right:left;
  const unique=sure(source.find(n=>!other.some(m=>addr(n)===addr(m))),'distinct hit');
  assert.equal(mid.find(n=>addr(n)===addr(unique))?.v,Math.round((unique.v??100)/2));
}
await run('undo');assert.equal(music(),baseline);
assert.equal(item('place-0').meta?.picture,firstKit);
await run('blend-0',{from:ends.to,to:ends.from,amount:50});
assert.equal(JSON.stringify(hits()),JSON.stringify(mid));
await run('undo');assert.equal(music(),baseline);
console.log('Halfway · attacks from both beats, 149 BPM, symmetric, one undo per drag');
// The age of a record and the age of the tune are independent.
const desk=()=>item('place-5').meta;
assert(s.find('vinyl','production').some(p=>p.name==='LO-FI'));
const recordPair={from:'MINUET',to:'LO-FI',amount:50};
await run('blend',recordPair);
assert.equal(item('place-3').meta?.blend?.amount,50);
assert.equal(desk()?.source,'LO-FI');
assert.equal(desk()?.production?.year,2016);
assert((desk()?.blend?.amount||0)>50);
assert(desk()?.production?.labs.includes('VINYL'));
assert.equal(desk()?.production?.tape,M.song.mix?.tape);
const mix=JSON.stringify(M.song.mix);
const groove=()=>M.song.mix?.inserts?.find(x=>x.type==='USER')?.prog??-1;
assert.equal(M.song.micro?.[groove()]?.name,'VINYL');
await run('blend',{from:'LO-FI',to:'MINUET',amount:50});
assert.equal(JSON.stringify(M.song.mix),mix);
await run('place-5',{genre:'MINUET'});
assert.equal(groove(),-1);
await run('pin-5');await run('blend',recordPair);
assert.equal(desk()?.source,'MINUET');
assert.equal(groove(),-1);
await run('undo');await run('undo');await run('undo');
assert.equal(JSON.stringify(M.song.mix),mix);
step=0;await run('record');step=32;await run('finish');step=0;await run('listen');
assert.equal(M.song.micro?.[groove()]?.name,'VINYL');
assert.deepEqual(win.S88Schema.validate(M.song),[]);
await run('stop');await run('undo');await run('undo');
assert.equal(music(),baseline);
await run('blend',{from:'MINUET',to:'TECHNO',amount:50});
assert.equal(desk()?.source,'TECHNO');
await run('undo');
console.log('Production · later era wins both ways, pin overrides it, replay keeps the groove');
// A beginner looks up a tradition, links two parts, then changes their mind.
assert(!(await map.run('lasso',{who:'0,98'})).ok);
await run('lasso',{who:'0,1'});
await choose('drums','DRUM+BASS');
assert.equal(item(roleKey('bass')).meta?.source,'DRUM+BASS');
assert.equal(M.song.bpm,174);assert.notEqual(music(),baseline);
await run('undo');assert.equal(music(),baseline);
await run('join-0');await run('join-1');
await choose('melody','ARAB POP · bayati');
assert.equal(item('place-3').meta?.tone,'bayati');
const lines=music();
await run('pin-3');
assert(!item('place-3').enabled);
assert(!(await map.run('blend-3',{...ends,amount:50})).ok);
assert(!(await map.run('place-3',{genre:'JUNGLE'})).ok);
await run('everyone',{genre:'JUNGLE'});
assert.equal(item('place-3').meta?.tone,'bayati');
await run('undo');assert.equal(music(),lines);
await run('pin-3');
console.log(choices.length+' genres · search by tradition and scale, link, pin, group move and undo');
// Move one player through three regions. Other players keep playing.
await run('route-1',{path:'JUNGLE|MINUET|DRUM+BASS'});
for(const [i,genre] of ['JUNGLE','MINUET','DRUM+BASS'].entries()){
  step=i*16;s.tick();assert.equal(item('place-1').meta?.source,genre);assert(s.status().playing);
}
await run('undo');assert.equal(music(),lines);
await run('stop');assert.equal(JSON.stringify(M.song),original);
console.log('Three stops in three bars · one undo restores the start');
// Record the actual request, with an instrumental opening and a break.
step=0;
for(const [role,genre] of [['drums','DRUM+BASS'],['bass','DRUM+BASS'],['harmony','DANCE-POP'],['melody','SHAABI'],['voice','BEIRUT TARAB'],['production','DRUM+BASS']]){
  await choose(String(role),String(genre));
}
assert.match(String(item('place-4').meta?.instrument),/Soprano/);
const drum=JSON.stringify(M.song.tracks[0]?.patterns);
await run('clone-0');
assert.equal(bandRow().length,7);
assert.notEqual(JSON.stringify(M.song.tracks[5]?.patterns),drum);
for(const key of ['mute-6','mute-0','mute-1','mute-4','mute-2'])await run(key);
await run('record');
/** @type {[number,string,string?][]} */
const planned=[
 [2,'mute-1'],[4,'mute-2'],[4,'mute-0'],[4,'mute-4'],[4,'mute-3'],[8,'mute-6'],[8,'mute-4'],[8,'place-3','TAQSIM'],
 [12,'mute-6'],[12,'mute-1'],[12,'mute-3'],[12,'mute-4'],[14,'mute-0'],[15,'mute-2'],
 [16,'mute-2'],[16,'mute-0'],[16,'mute-1'],[16,'mute-6'],[16,'place-3','SHAABI'],[16,'mute-4'],
 [20,'mute-4'],[24,'place-3','TAQSIM'],[24,'mute-4'],[24,'mute-2'],[26,'mute-4'],
 [28,'mute-6'],[28,'mute-3'],[28,'mute-2'],[30,'mute-0'],[30,'mute-1'],[31,'mute-2'],[31,'mute-4']
];
for(const [bar,key,genre] of planned){
  step=bar*16-6;s.tick();await run(key,genre?{genre}:undefined);
  assert(s.status().recording&&s.status().playing);
}
step=512;await run('finish');
assert.equal(s.status().length,32);
assert.equal(JSON.stringify(M.song),original);
assert(!(await map.run('keep')).ok);
step=0;await run('listen');
const take=()=>JSON.stringify([M.song.tracks,M.song.sections,M.song.buses,M.song.tempo]);
const preview=take();
assert.equal(item('place-3').meta?.source,'SHAABI');
const ney=item('place-3').meta;
assert.equal(ney?.instrument,'Ney, model');
bandRow();
step=8*16;s.tick();assert.equal(item('place-3').meta?.source,'TAQSIM');
const oud=item('place-3').meta;
assert.equal(oud?.instrument,'Oud, model');
bandRow();
assert.notEqual(oud?.picture,ney?.picture);
step=16*16;s.tick();assert.equal(item('place-3').meta?.source,'SHAABI');
assert.equal(item('place-3').meta?.picture,ney?.picture);
console.log('Band row · six pictures, a double, ney to oud and back on replay');
await run('stop');await run('keep');
assert.equal(take(),preview);
assert.deepEqual(win.S88Schema.validate(M.song),[]);
assert.equal(M.song.bpm,174);
for(const name of ['Reese bass','Oud, model','Ney, model','Soprano, sung']){
  const track=sure(M.song.tracks.find(t=>t.patch?.name===name),name);
  const notes=track.patterns.flatMap(p=>p.notes);
  assert(notes.length>0,name);
  if(name==='Soprano, sung')assert(notes.every(n=>n.w==='ah'));
}
if(process.argv.includes('--song')){
  mkdirSync('build',{recursive:true});
  writeFileSync('build/Across-the-Field.s88',JSON.stringify(M.song));
}
s.close();win.S88Doc.undo();
assert.equal(JSON.stringify(M.song),original);
console.log('32 bars · 174 BPM · two breaks, Reese bass, pop chords, ney, oud and one vowel · replay, Arrange and undo agree');
// Held back: the opposite direction and a different metre.
step=0;
const last=win.S88App.playgroundField(()=>step);
for(const genre of ['MINUET','ACID HOUSE']){
  const ok=await last.map.run('everyone',{genre});assert(ok.ok,genre);
}
assert((await last.map.run('undo')).ok);
assert.equal(last.map.read().find(x=>x.key==='place-2')?.meta?.source,'MINUET');
await last.map.run('blend',{from:'MINUET',to:'DASTGAH',amount:35});
const hybrid=JSON.stringify(M.song.tracks[3]?.patterns[0]?.notes);
assert((await last.map.run('record')).ok);
step=32;assert((await last.map.run('finish')).ok);
step=0;assert((await last.map.run('listen')).ok);
assert.deepEqual(win.S88Schema.validate(M.song),[]);
assert.equal(JSON.stringify(M.song.tracks[3]?.patterns[0]?.notes),JSON.stringify(JSON.parse(hybrid).filter((/** @type {StageNote} */ n)=>n.s<32)));
assert((await last.map.run('stop')).ok);
assert((await last.map.run('undo')).ok);
last.close();
assert.equal(JSON.stringify(M.song),original);
assert.deepEqual(win.S88C.argErrors,[]);
console.log('Held back · Minuet to Acid House and back');

// Record dry → worn → another pressing → a new desk → bypass. Compare
// what reached the live mixer to the engine addresses after a file round trip.
step=0;
const journey=win.S88App.playgroundField(()=>step);
/** @param {string} key @param {StageJson} [args] */
async function move(key,args){
  const result=await journey.map.run(key,args,{confirmed:key==='keep'});
  assert(result.ok,key);
}
await move('place-5',{genre:'MINUET'});
await move('record');
const live=[structuredClone(M.song)];
for(const genre of ['LO-FI','TRAP','TECHNO','']){
  step=(live.length-1)*16+4;
  if(genre==='LO-FI')await move('place-0',{genre});
  if(genre)await move('place-5',{genre});
  else await move('mute-5');
  live.push(structuredClone(M.song));
}
step=live.length*16;await move('finish');step=0;await move('listen');
const lanes=win.S88Automation.forEngine(M.song);
assert(lanes.some(l=>/\.sends\.[3-9]/.test(l.at)),'routes beyond the three pattern sends');
const vinyl=sure(live[1],'vinyl');
const stylus=sure(vinyl.mix?.inserts?.find(i=>i.type==='USER'),'vinyl insert');
assert(Number(stylus.p[1])<=16&&Number(stylus.p[2])<=4,'light surface and warp on an automatic mix');
const echo=vinyl.buses.findIndex(b=>b.inserts.some(x=>x.type==='DELAYLAB'));
assert(echo>=0&&Number(vinyl.buses[echo]?.level)>=70,'audible echo return');
assert(Number(vinyl.tracks[3]?.sends[echo])>=30,'melody feeds echo');
await move('stop');await move('keep');
const saved=win.S88Schema.readSong(JSON.stringify(M.song));
assert.deepEqual(win.S88Schema.validate(saved),[]);
assert.deepEqual(win.S88Automation.forEngine(saved),lanes);
assert.equal(saved.micro?.length,1);
assert.equal(saved.mix?.inserts?.length,2);
assert(lanes.some(l=>l.at==='mix.inserts.1.p.1'),'wear follows the stylus');
for(const [bar,snapshot] of live.entries()){
  /** @param {string} path @param {number|undefined} base */
  function at(path,base){
    const l=lanes.find(r=>r.at===path);
    if(!l)return base??0;
    let v=0;
    for(let i=0;i<l.pts.length;i+=3){
      assert.equal(l.pts[i+2],4,'hold until next bar');
      if(Number(l.pts[i])<=bar)v=Number(l.pts[i+1]);
    }
    return Math.round((l.lo+v*(l.hi-l.lo))*100)/100;
  }
  assert.equal(saved.swingDiv,snapshot.swingDiv);
  assert.equal(at('swing',saved.swing),snapshot.swing);
  for(const k of /** @type {const} */ (['glue','tape','monoHz']))
    assert.equal(at('mix.'+k,saved.mix?.[k]),snapshot.mix?.[k],k+' at bar '+bar);
  /** @type {StageInsert[]} */
  const inserts=saved.mix?.inserts||[];
  for(const [i,fx] of inserts.entries()){
    const expected=snapshot.mix?.inserts?.[i],path='mix.inserts.'+i;
    assert.equal(at(path+'.mix',fx.mix),expected?.mix??0);
    if(expected)for(const [j,v] of expected.p.entries())
      assert.equal(at(path+'.p.'+j,fx.p[j]),v,path+' knob '+j);
  }
  const scene=sure(saved.scenes.find(s=>s.id===saved.sections[bar]?.scene),'recorded bar');
  const active=scene.pats.flatMap((p,t)=>p>=0?[t]:[]);
  assert.equal(active.length,snapshot.tracks.length);
  for(const t of active){
    const got=sure(saved.tracks[t],'saved part');
    const want=sure(snapshot.tracks.find(x=>x.name===got.name),'live part');
    assert.equal(at('tracks.'+t+'.level',got.level),want.level);
    for(const [j,bus] of saved.buses.entries()){
      const dest=snapshot.buses.findIndex(b=>JSON.stringify(b)===JSON.stringify(bus));
      assert.equal(at('tracks.'+t+'.sends.'+j,got.sends[j]),want.sends[dest]??0,'bus '+j+' at bar '+bar);
    }
  }
}
journey.close();win.S88Doc.undo();
assert.equal(JSON.stringify(M.song),original);
console.log('Production · five live desks match replay and reopened Arrange, including levels, sends and master inserts');

// Same direction, two distinct operations. A translation stays editable
// as notes. A sample must survive a change of chop density and Keep.
step=0;
const transfer=win.S88App.playgroundField(()=>step);
const pair={from:'MINUET',to:'LO-FI',amount:30};
assert((await transfer.map.run('translate',pair)).ok);
assert(!M.song.tracks.some(t=>t.mode===4));
assert((await transfer.map.run('sample',pair)).ok);
assert(M.song.tracks.some(t=>t.mode===4&&t.clips?.length));
assert((await transfer.map.run('record')).ok);
step=60;
assert((await transfer.map.run('sample',{...pair,amount:74})).ok);
step=128;
assert((await transfer.map.run('finish')).ok);
assert((await transfer.map.run('keep',{},{confirmed:true})).ok);
assert.deepEqual(win.S88Schema.validate(M.song),[]);
const reel=sure(M.song.tracks.find(t=>t.mode===4),'recorded reel');
assert((reel.clips?.length||0)>8);
transfer.close();win.S88Doc.undo();
assert.equal(JSON.stringify(M.song),original);
console.log('Minuet into Lo-fi · translated notes, sampled audio, two densities, Keep and Undo');

// A sample uses a sliding window of absolute clips. An independent
// 13-beat bass lasts longer than that window before the band realigns.
step=0;
const long=win.S88App.playgroundField(()=>step);
assert((await long.map.run('everyone',{genre:'ZODIAK'})).ok);
assert((await long.map.run('pin-1')).ok);
assert((await long.map.run('sample',pair)).ok);
const firstWindow=M.song;
step=58*16;long.tick();
assert.notEqual(M.song,firstWindow);
const refreshed=M.song;
step++;long.tick();
assert.equal(M.song,refreshed,'refresh the reel once, not on every tick');
assert.deepEqual(win.S88Schema.validate(M.song),[]);
long.close();
assert.equal(JSON.stringify(M.song),original);
console.log('Sample clips refresh once while an independent bass loop keeps playing');

// The mixer is another view of the same performance. Pick, overdub and
// reopen entirely through the map, using a transport that we can seek.
step=0;
const stage=win.S88App.playgroundField(()=>step);
/** @param {string} key @param {StageJson} [args] */
async function play(key,args){
  const result=await stage.map.run(key,args,{confirmed:key==='keep'});
  assert(result.ok,key+(result.ok?'':' '+result.why));
}
await play('pick',{genre:'HOUSE'});
assert(bandRow().every(p=>p.meta?.source==='HOUSE'));
assert(!(await stage.map.run('selection',{who:'1,9'})).ok);
await play('selection',{who:'1,3'});
await play('pick',{genre:'JUNGLE'});
assert.deepEqual(bandRow().map(p=>p.meta?.source),['HOUSE','JUNGLE','HOUSE','JUNGLE','HOUSE','HOUSE']);
const instruments=()=>bandRow().map(p=>p.meta?.instrument);
const before=instruments(),notes=JSON.stringify(M.song.tracks.map(t=>t.patterns));
await play('again');
const after=instruments();
assert.deepEqual(after.map((x,i)=>x!==before[i]),[false,true,false,true,false,false]);
assert.equal(JSON.stringify(M.song.tracks.map(t=>t.patterns)),notes);
await play('undo');assert.deepEqual(instruments(),before);
await play('blend-picked',{from:'HOUSE',to:'JUNGLE',amount:60});
assert.deepEqual(bandRow().map(p=>!!p.meta?.blend),[false,true,false,true,false,false]);
await play('selection',{who:'5'});
assert(!(await stage.map.run('again')).ok,'the desk has no playable patch');
await play('pick',{genre:'LO-FI'});
assert.equal(bandRow()[5]?.meta?.source,'LO-FI');
assert(bandRow()[3]?.meta?.blend,'changing the desk leaves the melody alone');
await play('selection',{who:''});
await play('pick',{genre:'MINUET'});
assert(bandRow().every(p=>p.meta?.source==='MINUET'));
const points=[{x:0,y:0},{x:-.5,y:.5},{x:1,y:-1}];
assert(!(await stage.map.run('motion-1',{points:[{x:3,y:0},{x:0,y:0}]})).ok);
assert(stage.map.read().find(p=>p.key==='motion-1')?.enabled);
await play('motion-1',{points});
await play('motion-1',{points:[]});
assert(!M.song.automation?.some(a=>a.target.track===1&&a.target.param==='pan'));
await play('undo');
assert.deepEqual(win.S88Schema.validate(M.song),[]);
const mixLanes=()=>M.song.automation?.filter(a=>a.target.track===1&&['level','pan'].includes(a.target.param));
const pan=()=>mixLanes()?.find(a=>a.target.param==='pan')?.points;
assert.deepEqual(pan()?.slice(1,5).map(p=>p.val),[.5,.25,1,.5]);
assert(pan()?.every(p=>p.curve==='linear'));
step=32;
await play('record');
step=40;
await play('selection',{who:'1'});
await play('again');
const overdub=instruments()[1];
step=96;
await play('finish');
step=0;
await play('listen');
assert.deepEqual(pan()?.map(p=>p.val),[.25,1,.5,.25,1]);
const replay=JSON.stringify(mixLanes());
step=16;stage.tick();
assert.equal(instruments()[1],overdub,'changed instruments follow the recording');
await play('stop');await play('keep');
assert.equal(JSON.stringify(mixLanes()),replay);
assert.deepEqual(win.S88Schema.validate(M.song),[]);
win.S88Doc.undo();
stage.close();
assert.equal(JSON.stringify(M.song),original);
console.log('One band · whole and selected picks, new sounds with unchanged notes, three-bar mix loop from mid-cycle to Arrange');
