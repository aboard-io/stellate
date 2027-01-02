// node tools/rehearse.mjs duets
// node tools/compose/rehearse-duets.mjs --songs   # editable takes under build/duets
// The bar numbers below are elapsed bars. A cue changes the music on the
// next downbeat. Each experiment keeps the same kit, bass, tempo and key
// when comparing the two interpretations of the melody.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {openEditor,sure} from './genre-stage.mjs';

const {win}=await openEditor(),M=win.S88;
await Promise.all(['kits','patches'].map(k=>win.S88Drawers.ready(k)));
const original=JSON.stringify(M.song),save=process.argv.includes('--songs');
if(save)mkdirSync('build/duets',{recursive:true});

// A number in a cue sets the share of the rhythm genre in the lead.
// A role name toggles that part. The last four values are faders in Arrange.
/** @type {[string,string,string,number,[number,...(string|number)[]][],number[]][]} */
const plans=[
  ['Palm Current','HIGHLIFE','ACID HOUSE',20,[
    [0,'drums','bass'],[1,'bass'],[2,'drums'],[6,49],[8,0,'melody'],[10,'melody'],
    [12,'drums','bass'],[13,'harmony'],[14,'bass',35],[16,0,'drums','harmony'],[19,'drums','bass']
  ],[83,49,37,66]],
  ['Folded River','SIZHU','DUB',12,[
    [0,'drums','harmony','bass'],[1,'bass'],[2,'drums'],[4,'harmony','melody'],[5,'melody'],
    [7,'drums'],[8,'drums','harmony'],[10,'melody','harmony'],[11,'bass','drums','melody','harmony']
  ],[54,78,36,72]],
  ['Red Steps','TANGO','TRAP',20,[
    [0,'drums','bass'],[2,'drums','harmony'],[4,'bass','harmony'],[7,'melody'],
    [8,'melody','drums'],[10,'bass'],[11,'harmony'],[12,'drums','bass','harmony'],
    [15,42],[16,0,'harmony'],[18,'drums','bass','harmony']
  ],[91,39,49,94]],
  ['Brass Orchard','BALKAN BRASS','FOOTWORK',24,[
    [0,'drums','harmony'],[2,'harmony'],[4,'drums'],[8,'melody'],[10,'melody','harmony',44],
    [12,0,'bass','drums','harmony'],[14,'bass'],[16,'drums'],[20,'harmony'],[23,'drums','bass']
  ],[95,67,28,59]],
  // Held back until the other four paths work. Check a non-12TET lead too.
  ['Blue Kiln','GAMELAN','POST-ROCK',12,[
    [0,'bass','drums','harmony'],[1,'harmony'],[2,'bass'],[4,'drums'],
    [6,'harmony'],[8,'harmony'],[10,'drums','bass'],[11,'harmony']
  ],[70,58,48,84]]
];

for(const [name,from,to,bars,cues,levels] of plans){
  let step=0,calls=0;
  const session=win.S88App.playgroundField(()=>step),map=session.map;
  /** @param {string} key */
  const item=key=>sure(map.read().find(x=>x.key===key),key);
  /** @param {string} role */
  const player=role=>sure(map.read().find(x=>x.command==='playground.place'&&x.meta?.role===role),role);
  /** @param {string} key @param {StageJson} [args] */
  async function run(key,args){
    assert(item(key).enabled,key);
    const r=await map.run(key,args,{confirmed:key==='keep'});
    assert(r.ok,r.ok?'':key+' '+r.why);
    calls++;
  }
  const turns=()=>sure(item('dialogue').meta?.turns,name);
  const fields=()=>Object.fromEntries(item('blend').fields.map(f=>[f.name,f.value]));
  // A map reader should be able to adjust only the percentage and undo it,
  // without remembering either name or guessing the production weighting.
  await run('blend',{from,to,amount:34});
  await run('blend',{...fields(),amount:65});
  assert.deepEqual(player('melody').meta?.blend,{from,to,amount:65});
  await run('undo');
  assert.deepEqual(fields(),{from,to,amount:34});
  await run('pin-0');
  await run('everyone',{genre:to});
  await run('blend',{from,to,amount:39});
  assert.equal(player('drums').meta?.blend?.amount,34);
  assert.deepEqual(fields(),{from,to,amount:39});
  await run('pin-0');

  /** @param {number} i */
  const notes=i=>sure(M.song.tracks[i]?.patterns[0],name).notes;
  const backing=()=>JSON.stringify([M.song.bpm,M.song.key,M.song.tuning,
    ...M.song.tracks.slice(0,3),M.song.tracks[3]?.patch]);
  const stem='build/duets/'+name.replaceAll(' ','-');
  function check(){
    const data=JSON.stringify({...M.song,name});
    const restored=win.S88Schema.readSong(data);
    assert.deepEqual(win.S88Schema.validate(restored),[]);
    assert.deepEqual(restored.tracks.map(t=>t.patterns),M.song.tracks.map(t=>t.patterns));
    if(save)writeFileSync(stem+'.s88',data);
  }
  await run('everyone',{genre:to});
  assert(turns().every(t=>t.answer===-1),'single genre keeps its written parts');
  await run(player('harmony').key,{genre:from});
  await run(player('melody').key,{genre:from});
  // Footwork opens with six single claps. The borrowed groove should
  // reach a full beat without waiting for another eight-bar cycle.
  if(to==='FOOTWORK'){
    const kicks=new Set(notes(0).filter(n=>n.n===0).map(n=>Math.floor(n.s/16)));
    assert(kicks.size>=7,'borrow an established groove');
  }
  if(from==='GAMELAN')assert(M.song.tuning,'keep the lead tuning');
  const ensemble=JSON.stringify(M.song.tracks);
  const chart=turns();
  const time=sure(player('melody').meta?.timing,name);
  assert.equal(chart.length*16,M.song.tracks[3]?.patterns[0]?.len);
  if(from==='HIGHLIFE'){
    assert.deepEqual(time.turns,[4,2]);
    assert.equal(chart.length,12);
    assert.deepEqual(chart.map(t=>t.answer),[-1,-1,-1,-1,2,2,-1,-1,-1,-1,2,2]);
    for(const b of [4,5,10,11])assert(!notes(3).some(n=>Math.floor(n.s/16)===b));
  }
  if(from==='GAMELAN'){
    assert.equal(time.rhythm,'rhythm/java/lancaran');
    assert.equal(time.rhythmBars,2);
    assert.deepEqual(time.groups,[4,4,4,4]);
  }
  assert(chart.some(t=>t.answer===2||t.lead===2&&t.answer===3),name+' trades melody and harmony');
  for(const [b,t] of chart.entries()){
    assert.equal(t.pulse,0);
    assert([2,3].includes(t.lead));
    if(t.answer<0)continue;
    const at=b*16+t.step;
    assert(notes(t.answer).some(n=>n.s===at));
    for(const offset of t.echo)assert(notes(t.answer).some(n=>n.s===b*16+offset));
    assert(notes(t.lead).filter(n=>n.s>=b*16&&n.s<b*16+16).every(n=>n.s+(n.l??1)<=at));
  }
  const trading=M.song.tracks.map((_,i)=>notes(i));
  const kit=notes(0);
  await run('dialogue',{on:false});
  await run('dialogue',{on:false}); // explicit state is idempotent
  assert.equal(item('dialogue').meta?.on,false);
  assert(turns().every(t=>t.answer===-1));
  assert.notEqual(JSON.stringify(M.song.tracks),ensemble);
  assert.deepEqual(notes(0),kit);
  const straight=M.song.tracks.map((_,i)=>notes(i));
  const reference=backing(),lead=notes(3);
  const melody=sure(map.read().find(x=>x.command==='playground.blend'&&x.meta?.role==='melody'),name);
  await run(melody.key,{from,to,amount:49});
  assert.equal(backing(),reference);
  const busy=notes(3);
  assert.notDeepEqual(busy,lead);
  await run('undo');
  assert.deepEqual(notes(3),lead);
  assert.equal(backing(),reference);

  await run('undo');
  assert.equal(item('dialogue').meta?.on,true);
  assert.equal(JSON.stringify(M.song.tracks),ensemble);
  assert.deepEqual(turns(),chart);
  // Start partway through the loop, switch the relationship off and
  // back on, then verify both the readout and the notes at each boundary.
  step=16;await run('record');
  step=24;await run('dialogue');
  step=40;await run('dialogue');
  step=64;await run('finish');
  step=0;await run('listen');
  assert(!item('dialogue').enabled);
  for(const [i,on] of [true,false,true].entries()){
    step=i*16;session.tick();
    assert.equal(item('dialogue').meta?.on,on);
    assert.equal(item('dialogue').meta?.current,i+1);
    if(on)assert.deepEqual(turns(),chart);
    else assert(turns().every(t=>t.answer===-1));
    const start=(i+1)*16;
    for(const [t,line] of (on?trading:straight).entries()){
      const expected=line.filter(n=>n.s>=start&&n.s<start+16).map(n=>({...n,s:n.s-start}));
      assert.deepEqual(M.song.tracks[t]?.patterns[i]?.notes,expected,name+' offset replay');
    }
  }
  await run('stop');
  step=0;await run('play');
  const muted=new Set([4]); // The singer starts silent.
  /** @type {Set<number>[]} */
  const expected=[];
  /** @type {StageNote[][][]} */
  const live=[];
  let exchanges=0;
  for(const [index,[bar,...moves]] of cues.entries()){
    step=Math.max(0,bar*16-4);session.tick();
    for(const move of moves){
      if(typeof move==='number')await run(melody.key,{from,to,amount:move});
      else{
        const t=Number(player(move).bind.i);
        await run('mute-'+t);
        if(muted.has(t))muted.delete(t);else muted.add(t);
      }
      assert(session.status().playing);
    }
    const silent=new Set(muted);
    expected.push(silent);
    const end=cues[index+1]?.[0]??bars;
    const parts=M.song.tracks.map((_,i)=>notes(i));
    const plan=turns();
    const section=Array.from({length:end-bar},(_,j)=>sure(plan[(bar+j)%plan.length],name));
    // A whole section can now belong to the group (Highlife bars 11–12).
    for(const t of [2,3])if(section.every(x=>x.basis==='turns'&&x.lead===t&&x.answer>=0))silent.add(t);
    for(let b=bar;b<end;b++){
      const turn=sure(plan[b%plan.length],name);
      if(turn.answer>=0){
        exchanges++;
        for(const role of [turn.lead,turn.answer])assert(!muted.has(role));
      }
    }
    live.push(parts.map(line=>Array.from({length:end-bar},(_,j)=>{
      const start=(bar+j)%plan.length*16;
      return line.filter(n=>n.s>=start&&n.s<start+16).map(n=>({...n,s:n.s-start+j*16}));
    }).flat()));
    if(!bar)await run('record');
    assert(session.status().recording);
  }
  step=bars*16;await run('finish');
  assert.equal(session.status().length,bars);
  assert(exchanges>0);
  step=0;await run('listen');
  // Each cue starts a new section. A muted part must print rests and
  // returning parts must play outside the group’s written responses.
  assert.equal(M.song.sections.length,cues.length);
  for(const [i,section] of M.song.sections.entries()){
    const scene=sure(M.song.scenes.find(s=>s.id===section.scene),name);
    const silent=sure(expected[i],name);
    for(const [t,slot] of scene.pats.entries()){
      const p=sure(M.song.tracks[t]?.patterns[slot],name);
      assert.deepEqual(p.notes,live[i]?.[t],name+' section '+i+' player '+t+' differs from live');
      assert.equal(p.notes.some(n=>(n.v??90)>0),!silent.has(t),name+' section '+i+' player '+t);
    }
  }
  const score=()=>JSON.stringify([M.song.tracks,M.song.sections,M.song.tuning,M.song.mix,M.song.buses]);
  const heard=score();
  await run('stop');await run('keep');
  assert.equal(score(),heard);
  session.close();
  const history=win.S88Doc.history.length;
  for(const [t,value] of levels.entries())assert.notEqual(win.S88C.exec('track.level',{t,value}),false);
  assert.deepEqual(M.song.tracks.slice(0,4).map(t=>t.level),levels);
  check();
  console.log(name,from,'×',to,'·',bars,'bars ·',time.basis,time.bars,'· lead attacks in',chart.length,'bars',busy.length,'→',lead.length,'·',exchanges,'replies ·',calls,'map calls');
  const edits=win.S88Doc.history.length-history;
  for(let i=0;i<=edits;i++)win.S88Doc.undo();
  assert.equal(JSON.stringify(M.song),original);
}
// Read the source meter and cycle through the public map, independently
// of the five recordings. Keep a six-bar exchange in phase even when
// recording begins beyond the first live loop.
{
  let step=0;
  const session=win.S88App.playgroundField(()=>step),map=session.map;
  /** @param {string} key @param {StageJson} [args] */
  async function press(key,args){
    const result=await map.run(key,args);
    assert(result.ok,result.ok?'':result.why);
  }
  /** @param {string} key */
  const read=key=>sure(map.read().find(p=>p.key===key)?.meta,key);
  /** @param {string} genre */
  async function inspect(genre){
    await press('place-3',{genre});
    return sure(read('place-3').timing,genre);
  }
  await press('everyone',{genre:'DUB'});
  const odd=await inspect('BULGARIAN');
  assert.deepEqual(odd.groups,[2,2,3]);
  assert.deepEqual(odd.starts,[0,4,8]);
  assert.equal(odd.meter,'7/8');
  const tintal=await inspect('KHYAL');
  assert.equal(tintal.rhythmSteps,32);
  assert.equal(tintal.rhythmBars,2);
  const free=await inspect('TAQSIM');
  assert.equal(free.basis,'free');
  assert.equal(free.bars,0);
  assert.deepEqual(free.starts,[]);
  assert.equal((await inspect('MINUET')).meter,'3/4');
  await press('place-0',{genre:'MENTO'});
  assert.equal(read('place-0').timing?.drumBars,3);
  await inspect('FUJI');
  assert.deepEqual(read('place-3').timing?.turns,[2,1]);
  assert.equal(sure(read('dialogue').turns,'turns').length%3,0);
  await press('everyone',{genre:'DUB'});
  await inspect('GRIME');
  assert.equal(sure(read('dialogue').turns,'turns').length,16);
  assert.deepEqual(win.S88Schema.validate(M.song),[]);
  await inspect('HIGHLIFE');
  step=16*16;
  assert.equal(read('dialogue').current,4);
  await press('record');
  step+=8;
  await inspect('TARAB');
  assert.deepEqual(read('place-3').timing?.turns,[6,2]);
  step=20*16;
  await press('finish');
  step=0;await press('listen');
  assert.equal(read('dialogue').current,4);
  assert.equal(read('dialogue').turns?.[4]?.position,4);
  step=16;
  assert.equal(read('dialogue').current,1);
  assert.equal(read('dialogue').turns?.[1]?.position,1);
  await press('stop');
  await press('undo');
  assert.deepEqual(read('place-3').timing?.turns,[4,2]);
  session.close();
  assert.equal(JSON.stringify(M.song),original);
  console.log('Uneven groups, two-bar rhythm, free time, three to sixteen bars, changing clocks mid-take and undo');
}
// Compare the actual attacks in playback order, including scene repeats.
// A minuet bar lasts 12 steps and the 2+2+3 groove lasts 14. Their
// eight-bar excerpts should meet again at 672 steps, across three pages.
{
  let step=0;
  const session=win.S88App.playgroundField(()=>step),map=session.map;
  /** @param {string} key @param {StageJson} [args] */
  async function press(key,args){
    const r=await map.run(key,args);
    assert(r.ok,r.ok?'':r.why);
  }
  /** @param {string} key */
  const read=key=>sure(map.read().find(p=>p.key===key)?.meta,key);
  /** @param {number} i */
  function performed(i){
    const track=sure(M.song.tracks[i],'track');
    let start=0;
    return M.song.sections.flatMap(section=>{
      const scene=sure(M.song.scenes.find(s=>s.id===section.scene),'scene');
      const pattern=sure(track.patterns[sure(scene.pats[i],'pattern index')],'pattern');
      assert(pattern.len<=256);
      const size=section.bars*16;
      const notes=Array.from({length:Math.ceil(size/pattern.len)},(_,j)=>pattern.notes
        .filter(n=>j*pattern.len+n.s<size).map(n=>({...n,s:n.s+j*pattern.len+start}))).flat();
      start+=size;
      return notes;
    });
  }
  /** @param {StageNote[]} line @param {number} start @param {number} size */
  const slice=(line,start,size)=>line.filter(n=>n.s>=start&&n.s<start+size).map(n=>({...n,s:n.s-start}));
  /** @param {number} player @param {number} size */
  function repeats(player,size){
    const line=performed(player),first=slice(line,0,size);
    assert(first.length);
    for(let i=1;i<=8;i++)assert.deepEqual(slice(line,i*size,size),first,'return '+i+' of '+size);
  }
  await press('everyone',{genre:'BULGARIAN'});
  await press('place-3',{genre:'MINUET'});
  await press('dialogue',{on:false});
  assert.deepEqual(win.S88Schema.validate(M.song),[]);
  assert.equal(read('place-0').timing?.barSteps,14);
  assert.equal(read('place-3').timing?.barSteps,12);
  assert.equal(read('dialogue').width,12);
  assert.equal(read('dialogue').bars,42);
  assert.equal(read('dialogue').turns?.length,56);
  assert.deepEqual(M.song.tracks[3]?.patterns.map(p=>p.len),[256,256,160]);
  repeats(0,112);
  repeats(3,96);
  // Pick up inside both native bars. Cross a pattern boundary, then
  // the common return, and verify the entire recorded performance.
  const live=M.song.tracks.map((_,i)=>performed(i));
  const start=16*16,length=30*16;
  step=start;
  assert.equal(read('place-0').timing?.barStep,4);
  assert.equal(read('place-0').timing?.cycleStep,32);
  assert.equal(read('place-3').timing?.cycleStep,64);
  assert.equal(read('dialogue').current,21);
  assert.equal(read('dialogue').step,4);
  await press('record');
  step+=length;await press('finish');
  step=0;await press('listen');
  assert.deepEqual(win.S88Schema.validate(M.song),[]);
  for(const [i,line] of live.entries())assert.deepEqual(performed(i),slice(line,start,length));
  step=42*16-start;
  assert.equal(read('place-0').timing?.cycleStep,0);
  assert.equal(read('place-3').timing?.cycleStep,0);
  assert.equal(read('dialogue').current,0);
  assert.equal(read('dialogue').step,0);
  await press('stop');
  step=0;
  await press('everyone',{genre:'ZODIAK'});
  assert.equal(read('place-1').timing?.cycleSteps,52);
  repeats(1,52);
  await press('everyone',{genre:'AMBIENT'});
  assert.equal(read('place-3').timing?.cycleSteps,148);
  repeats(3,148);
  await press('everyone',{genre:'SPY THEME'});
  assert.equal(read('place-0').timing?.barSteps,20);
  repeats(0,sure(read('place-0').timing,'5/4').cycleSteps);
  session.close();
  assert.equal(JSON.stringify(M.song),original);
  console.log('3/4 over 7/8 · 42-bar return, mid-cycle replay, independent 13- and 37-beat loops and 5/4');
}
assert.deepEqual(win.S88C.argErrors,[]);
