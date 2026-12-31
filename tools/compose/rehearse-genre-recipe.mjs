// Exercise the source editor exclusively through its command map. Only
// inspect the song to measure the result of a preview or a compile.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {bootKernel} from './rehearse-common.mjs';
const {win}=await bootKernel(),require=createRequire(import.meta.url);
require('../../ui/genre-studio-map.js');
require('../../ui/genre-studio-recipe.js');
const {S88C:C,S88:M,S88App:A,S88GenreStudio:G}=win;
C.get('band.newSong');C.get('design.genre.open');
await M.band.ready;
await win.S88Drawers.ready('genres');
const D=A.designGenreParts, draft=()=>D.current().genre;
let source; const input=JSON.stringify(M.song);
async function open(name){
  await C.exec('design.genre.open',{name});
  await C.exec('design.genre.seed',{value:88});
  if(draft().code) await A.designGenreRules();
  source=G.recipe();
}
async function run(key,values,how){
  const r=await source.run(key,values,how);
  assert(r.ok,key+' '+r.why);
}
const score=()=>JSON.stringify([M.song.tracks,M.song.scenes,M.song.sections,M.song.bpm,M.song.meter,M.song.key]);
async function preview(){
  const before=JSON.stringify(M.song);
  await run('studio-hear');
  assert(A.designGenreHearing());
  const {band,tracks,sections}=M.song, bass=tracks[band.members[1]];
  const take={score:score(),bass:JSON.stringify(bass.patterns),patterns:bass.patterns.length,sections:sections.length};
  await run('studio-stop');
  assert(JSON.stringify(M.song)===before,'preview leaked into the open song');
  return take;
}
if(process.argv.includes('--catalog')){
  const genres=M.band.genres();
  let count=0;
  for(const {name} of genres){
    await open(name);
    const items=source.read();
    assert.equal(new Set(items.map(i=>i.key)).size,items.length,name);
    assert(items.some(i=>i.command==='design.genre.hear'&&i.enabled),name);
    assert(items.some(i=>i.command==='design.genre.tune.note'),name);
    assert(items.every(i=>i.fields.length<=1||i.meta.kind==='move'),name);
    count+=items.length;
  }
  console.log(genres.length+' genre maps, '+count+' placements. Browsing left the song intact.');
  assert(JSON.stringify(M.song)===input);
}
for(const name of ['ACID HOUSE','MINUET','SHAABI']){
  await open(name);
  const before=JSON.stringify(M.song),items=source.read();
  const step=items.find(i=>i.group==='bass'&&i.meta.kind==='pitch');
  const old=step.fields[0].value;
  const next=old===0?2:0;
  const a=await preview();
  if(name==='MINUET') assert.equal(JSON.parse(a.score)[4]?.num,3);
  await run(step.key,{n:next});
  assert(!draft().bassline&&draft().melody);
  assert.equal(source.read().find(i=>i.key===step.key).fields[0].value,next);
  const edited=await preview();
  assert(a.bass!==edited.bass,name+' ignored the edited theme');
  await run('bass-REV');
  const b=await preview();
  await run('bass-original');
  const c=await preview();
  assert(b.bass!==c.bass,name+' ignored the variation');
  await run('studio-undo');
  const theme=draft().themes[0];
  await run('studio-hear');
  const doc=win.S88Doc, entry=doc.history.at(-1), depth=doc.history.length;
  const events=[], saved={};
  for(const key of ['stop','locate','play','replaceSoon']){
    saved[key]=M[key];
    M[key]=(...args)=>{events.push(key);return saved[key]?.(...args);};
  }
  const sounding=score();
  await run('bass-original');
  await A.designGenreSettled();
  assert(score()!==sounding,'live edit did not reach the arrangement');
  await run('studio-undo');
  await A.designGenreSettled();
  assert(score()===sounding,'live undo did not restore the take');
  await run('studio-another');
  assert(A.designGenreHearing(),'new take should play even during a preview');
  assert.equal(D.current().seed,89);
  assert.equal(draft().themes[0],theme);
  await run('rules-seed',{value:88});
  await A.designGenreSettled();
  assert(score()===sounding,'returning to the same seed changed the take');
  assert.equal(events.length,4);
  assert(events.every(e=>e==='replaceSoon'),events.join(','));
  assert.equal(doc.history.length,depth);
  assert.equal(doc.history.at(-1),entry);
  Object.assign(M,saved);
  const copy='REHEARSAL '+name;
  await run('studio-save',{value:copy});
  assert(A.designGenreHearing(),'save stopped the preview');
  await run('studio-stop');
  assert(JSON.stringify(M.song)===before);
  await open(copy);
  assert.equal(draft().name,copy);
  assert.equal(draft().themes[0],theme);
  const kept=await preview();
  assert.equal(kept.bass===b.bass,true,'reload changed the bass');
  assert(!(await source.run('studio-make')).ok);
  assert(JSON.stringify(M.song)===before);
  await run('studio-make',{},{confirmed:true});
  assert(score()===kept.score,'compiled song differs from preview');
  assert(kept.patterns>1);
  console.log(name+' · '+items.length+' placements over '+new Set(items.map(i=>i.command)).size+
    ' commands · 1 bass source → '+kept.patterns+' patterns across '+kept.sections+' song sections. Saved, reopened, compiled.');
}
assert.deepEqual(C.argErrors,[]);
