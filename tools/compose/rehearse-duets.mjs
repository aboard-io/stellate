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
  await run(player('harmony').key,{genre:from});
  await run(player('melody').key,{genre:from});
  // Footwork opens with six single claps. The borrowed groove should
  // reach a full beat without waiting for another eight-bar cycle.
  if(to==='FOOTWORK'){
    const kicks=new Set(notes(0).filter(n=>n.n===0).map(n=>Math.floor(n.s/16)));
    assert(kicks.size>=7,'borrow an established groove');
  }
  if(from==='GAMELAN')assert(M.song.tuning,'keep the lead tuning');
  const reference=backing(),lead=notes(3);
  const melody=sure(map.read().find(x=>x.command==='playground.blend'&&x.meta?.role==='melody'),name);
  await run(melody.key,{from,to,amount:49});
  assert.equal(backing(),reference);
  const busy=notes(3);
  assert.notDeepEqual(busy,lead);
  await run('undo');
  assert.deepEqual(notes(3),lead);
  assert.equal(backing(),reference);

  const muted=new Set([4]); // The singer starts silent.
  /** @type {Set<number>[]} */
  const expected=[];
  for(const [bar,...moves] of cues){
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
    expected.push(new Set(muted));
    if(!bar)await run('record');
    assert(session.status().recording);
  }
  step=bars*16;await run('finish');
  assert.equal(session.status().length,bars);
  step=0;await run('listen');
  // Each cue starts a new section. A muted part must print rests and
  // each returning part must actually play, including after a one-bar gap.
  assert.equal(M.song.sections.length,cues.length);
  for(const [i,section] of M.song.sections.entries()){
    const scene=sure(M.song.scenes.find(s=>s.id===section.scene),name);
    const silent=sure(expected[i],name);
    for(const [t,slot] of scene.pats.entries()){
      const p=sure(M.song.tracks[t]?.patterns[slot],name);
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
  console.log(name,from,'×',to,'·',bars,'bars · lead attacks in eight bars',busy.length,'→',lead.length,'·',calls,'map calls');
  const edits=win.S88Doc.history.length-history;
  for(let i=0;i<=edits;i++)win.S88Doc.undo();
  assert.equal(JSON.stringify(M.song),original);
}
assert.deepEqual(win.S88C.argErrors,[]);
