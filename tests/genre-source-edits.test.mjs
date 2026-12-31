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
test('a meter that the script does not fit is refused, and the draft stays as it is; the choice of a meter refits it',async()=>{
  await open('JAZZ-FUNK');
  const before=JSON.stringify(draft());
  await assert.rejects(async()=>{await run('parameter',{path:'meter',value:'3/4'});},/ends at 11/);
  assert.equal(JSON.stringify(draft()),before);
  await run('pick',{f:'meter',value:'3/4'});
  const line=()=>sure(S.read(draft()).counter?.line,'counter line');
  assert(line().every(([s,,l])=>s+l<=48));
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
