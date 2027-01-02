// node tools/compose/rehearse-ensemble.mjs --songs
// The same five journeys as duets, now given room to develop.
import {plans} from './duet-plans.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {openEditor,sure} from './genre-stage.mjs';

const {win}=await openEditor(),M=win.S88;
await Promise.all(['kits','patches'].map(k=>win.S88Drawers.ready(k)));
const original=JSON.stringify(M.song),save=process.argv.includes('--songs');
if(save)mkdirSync('build/ensemble',{recursive:true});
let step=0;
for(const [name,from,to,bars,cues,levels] of plans){
  step=0;
  const session=win.S88App.playgroundField(()=>step),map=session.map;
  /** @param {string} key @param {StageJson} [args] */
  async function press(key,args){
    const r=await map.run(key,args,{confirmed:key==='keep'});
    assert(r.ok,r.ok?'':key+' '+r.why);
  }
  /** @param {string} key */
  const read=key=>sure(map.read().find(p=>p.key===key)?.meta,key);
  await press('everyone',{genre:to});
  await press('place-2',{genre:from});
  await press('place-3',{genre:from});
  const before=JSON.stringify(M.song.tracks);
  await press('ensemble',{form:true,mode:'auto',amount:64});
  const target=sure(read('ensemble').bars,name);
  assert(Math.abs(target*240/M.song.bpm-180)<15);
  const turns=sure(read('dialogue').turns,name);
  const events=turns.filter(t=>t.link?.changed);
  const memories=turns.filter(t=>t.memory&&t.memory.recall>=0);
  assert(events.length&&memories.length,name+' has exchanges and callbacks');
  const staged=JSON.stringify(M.song.tracks);
  await press('undo');
  assert.equal(JSON.stringify(M.song.tracks),before);
  await press('ensemble',{mode:'auto',amount:64,form:true});
  assert.equal(JSON.stringify(M.song.tracks),staged);
  const metrics=sure(read('ensemble').quality,name);
  for(const id of ['coherence','variety','identity','balance','tension','clarity','breathing','development']){
    assert(Number.isFinite(metrics[id])&&Number(metrics[id])>=0&&Number(metrics[id])<=100,id);
  }
  for(const [bar,...moves] of cues){
    const when=Math.round(bar*target/bars);
    step=Math.max(0,when*16-4);session.tick();
    for(const move of moves){
      if(typeof move==='number')await press('blend-3',{from,to,amount:move});
      else await press('mute-'+sure(map.read().find(x=>x.command==='playground.place'&&x.meta?.role===move),move).bind.i);
    }
    if(!bar)await press('record');
    assert(session.status().playing&&session.status().recording);
  }
  step=target*16;session.tick();
  if(session.status().recording)await press('finish');
  assert.equal(session.status().length,target);
  step=0;await press('listen');
  assert.deepEqual(win.S88Schema.validate(M.song),[]);
  assert.equal(M.song.sections.reduce((v,s)=>v+s.bars,0),target);
  const heard=JSON.stringify(M.song.tracks);
  await press('stop');await press('keep');
  assert.equal(JSON.stringify(M.song.tracks),heard);
  session.close();
  const history=win.S88Doc.history.length;
  for(const [t,value] of levels.entries())assert.notEqual(win.S88C.exec('track.level',{t,value}),false);
  const data=JSON.stringify({...M.song,name});
  assert.deepEqual(win.S88Schema.validate(win.S88Schema.readSong(data)),[]);
  if(save)writeFileSync('build/ensemble/'+name.replaceAll(' ','-')+'.s88',data);
  console.log(name,target,'bars',Math.round(target*240/M.song.bpm),'s · full band',events.length,'exchanges',memories.length,'recalls',metrics.variety,'% new patterns',metrics.identity,'% retained');
  const edits=win.S88Doc.history.length-history;
  for(let i=0;i<=edits;i++)win.S88Doc.undo();
  assert.equal(JSON.stringify(M.song),original);
}
// Hold the five scores fixed. Probe the new controls through their own
// public placements, including a rejected pair and a queued rendezvous.
{
  const s=win.S88App.playgroundField(()=>step),map=s.map;
  /** @param {string} key @param {StageJson} [values] */
  async function press(key,values){
    const result=await map.run(key,values);
    assert(result.ok,result.ok?'':key+' '+result.why);
  }
  /** @param {string} key */
  const read=key=>sure(map.read().find(p=>p.key===key)?.meta,key);
  step=0;
  await press('everyone',{genre:'ACID HOUSE'});
  // A quiet hi-hat on every step used to leave the guitar nowhere to go.
  await press('place-2',{genre:'HIGHLIFE'});
  const written=JSON.stringify(M.song.tracks);
  await press('ensemble',{mode:'auto',leader:0,partner:2,amount:68});
  const auto=JSON.stringify(M.song.tracks);
  assert.notEqual(auto,written);
  const ranked=sure(read('ensemble').suggestions,'pair recommendations');
  assert.equal(ranked.length,9);
  assert(ranked.every((v,i)=>v.score<=(ranked[i-1]?.score??Infinity)));
  assert.equal(ranked.find(r=>r.mode==='counterpoint')?.reason,'drums');
  assert(ranked.some(r=>r.mode==='interlock'&&r.changed>0));
  const best=sure(ranked[0],'best response');
  assert(best.start>=0&&best.why&&best.mode===read('ensemble').best);
  await press('ensemble',{mode:best.mode});
  assert.equal(JSON.stringify(M.song.tracks),auto);
  await press('ensemble',{amount:0});
  assert(!read('ensemble').best&&read('ensemble').advice);
  assert.equal(JSON.stringify(M.song.tracks),written);
  await press('undo');
  await press('mute-2');
  assert(read('ensemble').suggestions?.every(r=>r.reason==='muted'));
  await press('undo');
  await press('undo');
  assert.deepEqual(read('ensemble').suggestions,ranked);
  await press('undo');
  assert.equal(JSON.stringify(M.song.tracks),written);
  await press('undo');
  await press('place-3',{genre:'SHAABI'});
  assert(!(await map.run('ensemble',{mode:'auto',leader:3,partner:3})).ok);
  await press('ensemble',{shared:true});
  const allowed=sure(read('place-2').timing?.anchors,'shared degrees');
  assert(allowed.includes(0)&&!allowed.includes(2),'Bayati neutral second stays with the melody');
  const tonic=sure(M.song.key,'tonic');
  for(const n of sure(M.song.tracks[2]?.patterns[0],'chords').notes)
    assert(allowed.includes((n.n-tonic+120)%12));
  assert(M.song.tuning);
  await press('undo');
  await press('dialogue',{on:false});
  const base=JSON.stringify(M.song.tracks);
  const choice=sure(map.read().find(p=>p.key==='ensemble')?.fields.find(f=>f.name==='mode'),'relationship modes');
  const modes=sure(choice.choices,'modes');
  assert(modes.length>=11);
  for(const {value} of modes){
    if(value==='off')continue;
    await press('ensemble',{mode:value,leader:3,partner:2,amount:92});
    assert.equal(read('ensemble').mode,value);
    assert.deepEqual(win.S88Schema.validate(M.song),[]);
    if(read('dialogue').turns?.some(t=>t.link?.changed))assert.notEqual(JSON.stringify(M.song.tracks),base);
    await press('undo');
    assert.equal(JSON.stringify(M.song.tracks),base);
  }
  await press('everyone',{genre:'BULGARIAN'});
  await press('place-3',{genre:'MINUET'});
  await press('ensemble',{meet:true});
  assert.equal(read('ensemble').every,21);
  await press('route-3',{path:'MINUET|DUB'});
  step=19*16;s.tick();
  assert.equal(read('place-3').source,'MINUET');
  step=20*16;s.tick(); // commit on 21
  assert.equal(read('place-3').source,'DUB');
  await press('undo');
  assert.equal(read('place-3').source,'MINUET');
  await press('stop');step=0;
  await press('ensemble',{form:true,mode:'auto'});
  const full=JSON.stringify(M.song.tracks);
  await press('capture');
  assert.equal(s.status().length,read('ensemble').bars);
  assert.equal(JSON.stringify(M.song.tracks),full);
  assert.deepEqual(win.S88Schema.validate(M.song),[]);
  assert(!(await map.run('ensemble',{mode:'off'})).ok);
  await press('stop');
  // Recall the ensemble settings on both sides of a recorded edit.
  await press('record');
  step=20;
  await press('ensemble',{mode:'shadow'});
  step=64;await press('finish');
  step=0;await press('listen');
  assert.equal(read('ensemble').mode,'auto');
  step=32;s.tick();assert.equal(read('ensemble').mode,'shadow');
  s.close();
  assert.equal(JSON.stringify(M.song),original);
  console.log('Bayati anchors, all relationship modes, 3/4 × 7/8 rendezvous, instant take and edit replay');
}
// Long audio takes cross the per-track clip limit. Multiple pages
// must survive both playback and reopening as an editable score.
{
  step=0;
  const session=win.S88App.playgroundField(()=>step),map=session.map;
  assert((await map.run('sample',{from:'MINUET',to:'DRUM+BASS',amount:100})).ok);
  assert((await map.run('ensemble',{form:true})).ok);
  assert((await map.run('capture')).ok);
  const audio=M.song.tracks.filter(t=>t.mode===4);
  assert(audio.length>1);
  assert(audio.every(t=>(t.clips?.length||0)<=256));
  assert.deepEqual(win.S88Schema.validate(M.song),[]);
  const reels=JSON.stringify(audio);
  assert((await map.run('stop')).ok);
  assert((await map.run('keep',{},{confirmed:true})).ok);
  assert.equal(JSON.stringify(M.song.tracks.filter(t=>t.mode===4)),reels);
  session.close();win.S88Doc.undo();
  assert.equal(JSON.stringify(M.song),original);
  console.log('Long sample take · clip pages survive replay and Keep');
}
assert.deepEqual(win.S88C.argErrors,[]);
