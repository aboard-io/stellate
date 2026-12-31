// The reusable source of a genre, edited by its script's fields: what an edit writes is what stays, and nothing else moves.
import test from 'node:test';
import assert from 'node:assert/strict';
import {openEditor,sure} from '../tools/compose/genre-stage.mjs';
const {win,draft,open}=await openEditor();
const {S88C:C,S88App:A,S88GenreSpl:S}=win;
/** @param {string} id @param {StageJson} [args] */
async function run(id,args={}){
  const r=await C.exec('design.genre.'+id,args);
  await A.designGenreSettled();
  return r;
}
const chords=()=>S.read(draft()).harmony;

test('chords typed with their qualities keep them, and the other progressions keep theirs',async()=>{
  const verse=[2,{chord:5,as:'7'},1,1];
  for(const id of ['field','parameter']) for(const name of ['FM SOUL','JAZZ-FUNK','ACID HOUSE']){
    await open(name);
    const {chorus,bridge}=chords();
    await run(id,{path:'harmony.verse',value:verse});
    assert.deepEqual(chords().verse,verse,name+' by '+id);
    assert.deepEqual([chords().chorus,chords().bridge],[chorus,bridge],name+' by '+id);
  }
});
test('chords typed as numerals take the place of the catalog changes',async()=>{
  await open('FM SOUL');
  await run('chords',{c:0,value:'II V I I'});
  assert.deepEqual(chords().verse,[2,5,1,1]);
});
test('another take after a save starts from what was saved, under its name',async()=>{
  await open('ACID HOUSE');
  await run('num',{f:'bpm',value:111});
  await run('save',{value:'SOURCE EDITS A'});
  await run('num',{f:'bpm',value:140});
  await run('fresh');
  assert.deepEqual([draft().name,draft().bpm],['SOURCE EDITS A',111]);
  await run('undo');
  assert.equal(draft().bpm,140);
  await run('hearStop');
});
test('a meter typed refits what is written, as the choice of a meter does, in one step',async()=>{
  for(const [name,value,steps] of /** @type {const} */ ([['JAZZ-FUNK','3/4',12],['FM SOUL','7/8',14],['MINUET','4/4',16],
    ['RAGA','2/4',8],['GREGORIAN','2/4',8],['ACID HOUSE','none',16]])){
    await open(name);
    const before=JSON.stringify(draft());
    await run('pick',{f:'meter',value:value==='none'?'4/4':value});
    const chosen=JSON.stringify(draft());
    for(const id of ['parameter','field']){
      await open(name);
      await run(id,{path:'meter',value});
      assert.equal(S.read(draft()).meter,value,name+' by '+id);
      const line=S.read(draft()).counter?.line;
      if(line) assert(line.every(([s,,l])=>s+l<=4*steps),name+' counter by '+id);
      if(id==='parameter'&&value!=='none') assert.equal(JSON.stringify(draft()),chosen,name+' as chosen');
      await run('undo');
      assert.equal(JSON.stringify(draft()),before,name+' undone');
    }
  }
});
test('a meter that is none, or that the cycle of the genre does not come round with, is still refused',async()=>{
  await open('JAZZ-FUNK');
  const plain=JSON.stringify(draft());
  await assert.rejects(async()=>{await run('parameter',{path:'meter',value:'3/5'});},/meter needs/);
  assert.equal(JSON.stringify(draft()),plain);
  await open('TARAB');
  const cycle=JSON.stringify(draft());
  await assert.rejects(async()=>{await run('parameter',{path:'meter',value:'3/4'});},/is a cycle of/);
  assert.equal(JSON.stringify(draft()),cycle);
});
test('a number dragged is one step to undo, whichever number it is',async()=>{
  const seen=new Set();
  for(const name of ['ACID HOUSE','MINUET','SHAABI']){
    const map=await open(name);
    await run('sec.fill');
    for(const {key,command,meta} of map.read().filter(i=>i.fields[0]?.kind==='number'&&i.key!=='rules-seed')){
      // (one of each kind: a dozen numbers of a player are one command)
      const kind=command+' '+meta.source?.split('.')[0];
      if(seen.has(kind)) continue;
      seen.add(kind);
      const item=sure(map.read().find(i=>i.key===key),key), before=JSON.stringify(draft());
      const {name:field,min=0,max=0,step=1,value}=sure(item.fields[0],'number');
      // (short of the ends: a pair whose two numbers meet is one number from then on)
      const values=[min+step,min+2*step,max-step].filter(v=>v!==value&&v>min&&v<max);
      for(const v of values) assert((await map.run(key,{[field]:v},{group:'drag '+name+key})).ok,name+' '+key+' '+v);
      await run('undo');
      assert.equal(JSON.stringify(draft()),before,name+' '+key+' in one step');
    }
  }
  assert(seen.size>=15,[...seen].join(' '));
  const map=await open('ACID HOUSE'), key='rules-vary';
  const at=()=>draft().vary, was=at();
  await map.run(key,{value:10},{group:'one'});
  await map.run(key,{value:11},{group:'two'});
  await run('undo');
  assert.equal(at(),10,'two drags are two steps');
  await run('undo');
  assert.equal(at(),was);
});
test('accents and slides written into a theme are in its script, and come back from it',async()=>{
  await open('ACID HOUSE');
  await run('tune.set',{c:0,k:0,value:'1-3-5---1-3-5---'});
  await run('tune.mark',{c:0,k:0,step:0,mark:'accent'});
  await run('tune.mark',{c:0,k:0,step:4,mark:'slide'});
  await run('tune.add',{c:2,value:'5---3---'});
  // (a row with none marked is kept too: the player adds none of his own)
  await run('tune.mark',{c:2,k:1,step:4,mark:'slide'});
  await run('tune.mark',{c:2,k:1,step:4,mark:'slide'});
  const {tunes}=draft(), text=A.designGenreScript(draft());
  assert.match(text,/theme\("bass", 0, "A", "1-3-5---1-3-5---", "x\.{15}", "\.{4}x\.{11}"\)/);
  assert.match(text,/theme\("lead", 1, "B", "5---3---\.{8}", "", "\.{16}"\)/);
  await open('MINUET');
  const ran=await win.S88Spl.run(text,A.splHost);
  assert(ran.ok,ran.error);
  assert.deepEqual(draft().tunes,tunes);
});
test('a change of the stage alone counts as a change of what plays',async()=>{
  const map=await open('MINUET');
  const size=sure(map.read().find(i=>i.meta.source==='space.size'),'stage size');
  await run('hear');
  assert((await map.run(size.key,{value:size.fields[0]?.value===90?10:90})).ok);
  await A.designGenreSettled();
  const impact=sure(map.impact(),'impact');
  assert.equal(impact.key,size.key);
  assert.equal(impact.changes[0]?.absolute,1);
  await run('hearStop');
});
