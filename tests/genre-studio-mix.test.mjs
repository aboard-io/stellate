// Exercise the installed mix after the console. A changed source, mixWas
// or an effect that the console discarded cannot satisfy these checks.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {bootKernel} from '../tools/compose/rehearse-common.mjs';

const {win}=await bootKernel(), require=createRequire(import.meta.url);
require('../ui/genre-studio-map.js');
require('../ui/genre-studio-compiler.js');
require('../ui/genre-studio-recipe.js');
const {S88C:C,S88:M,S88App:A,S88GenreStudio:G}=win;
C.get('band.newSong');
C.get('design.genre.open');
await M.band.ready;
await win.S88Drawers.ready('genres');

let map;
async function run(key,params){
  const result=await map.run(key,params);
  assert(result.ok,key+' '+result.why);
  await A.designGenreSettled();
}
async function hear(name){
  await C.exec('design.genre.open',{name});
  await C.exec('design.genre.seed',{value:88});
  if(A.designGenreParts.current().genre.code) await A.designGenreRules();
  map=G.recipe();
  await run('studio-hear');
}
async function edit(path,value){
  const item=map.read().find(i=>i.meta.source===path);
  assert(item,path);
  await run(item.key,{value});
  assert(A.designGenreHearing(),path);
}
const member=m=>M.song.tracks[M.song.band.members[m]];
const active=(m,type)=>member(m).inserts.some(i=>i.type===type&&i.on&&i.mix>0);
const bus=type=>M.song.buses.findIndex(b=>b.inserts[0]?.type===type&&b.level>0);
const send=(m,type)=>member(m).sends[bus(type)];

await hear('ACID HOUSE');
const pads=member(0).kit.map(p=>p?.cut);
await edit('drums.dark',3);
assert(member(0).kit.every((p,i)=>!p||(p.filter&&p.cut<pads[i])));
for(const [m,key] of [[2,'chords.mute'],[3,'lead.mute']]){
  const was=member(m).patch.cut;
  await edit(key,true);
  assert(member(m).patch.cut<was,key);
}
assert(active(3,'FUZZLAB'));
await edit('bass.chorus',70);
assert(active(1,'MODLAB'));
await edit('style.air',false);
assert(!active(3,'FUZZLAB'));
const level=member(3).level;
await edit('lead.level',-42);
assert(member(3).level<level/2);
await edit('lead.pan',-57);
await edit('lead.reverb',0);
await edit('lead.echo',127);
function checkMix(){
  assert.equal(member(3).pan,-57);
  assert.equal(send(3,'VERBLAB'),0);
  assert.equal(send(3,'DELAYLAB'),100);
}
checkMix();
await run('studio-stop');
const genre='STUDIO MIX TEST';
await run('studio-save',{value:genre});
await C.exec('band.newSong',{genre});
assert.equal(M.song.band.genre,genre);
checkMix();

await hear('DRONE');
for(const [m,key] of [[1,'bass.chorus'],[3,'lead.chorus']]){
  await edit(key,90);
  assert(active(m,'MODLAB'));
}
await edit('style.air',true);
assert(active(3,'FUZZLAB'));
const returns=M.song.buses.length;
await edit('lead.echo',127);
assert.equal(M.song.buses.length,returns);
assert.equal(send(3,'DELAYLAB'),100);
await run('studio-stop');
console.log('Genre Studio controls survive the console in preview and a new song.');
