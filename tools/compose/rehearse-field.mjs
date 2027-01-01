// node tools/compose/rehearse-field.mjs --song also saves the rehearsed
// performance in build/. Every musical decision goes through a placement.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import {openEditor,sure} from './genre-stage.mjs';
const {win}=await openEditor(),M=win.S88;
await Promise.all(['kits','patches'].map(k=>win.S88Drawers.ready(k)));
const loadUI=createRequire(import.meta.url);
loadUI('../../ui/playground.js');loadUI('../../ui/playground-field.js');
const original=JSON.stringify(M.song);
let step=0;
const s=win.S88Field.create(()=>step),map=s.map;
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
const baseline=music();
// A beginner looks up a tradition, links two parts, then changes their mind.
assert(!(await map.run('lasso',{value:'0,98'})).ok);
await run('lasso',{value:'0,1'});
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
assert(!(await map.run('place-3',{genre:'JUNGLE'})).ok);
await run('everyone',{genre:'JUNGLE'});
assert.equal(item('place-3').meta?.tone,'bayati');
await run('undo');assert.equal(music(),lines);
await run('pin-3');
console.log(choices.length+' genres · search by tradition and scale, link, pin, group move and undo');
// Move one player through three regions. Other players keep playing.
await run('route-1',{value:'JUNGLE|MINUET|DRUM+BASS'});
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
step=8*16;s.tick();assert.equal(item('place-3').meta?.source,'TAQSIM');
step=16*16;s.tick();assert.equal(item('place-3').meta?.source,'SHAABI');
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
const last=win.S88Field.create(()=>step);
for(const genre of ['MINUET','ACID HOUSE']){
  const ok=await last.map.run('everyone',{genre});assert(ok.ok,genre);
}
assert((await last.map.run('undo')).ok);
assert.equal(last.map.read().find(x=>x.key==='place-2')?.meta?.source,'MINUET');
last.close();
assert.equal(JSON.stringify(M.song),original);
assert.deepEqual(win.S88C.argErrors,[]);
console.log('Held back · Minuet to Acid House and back');
