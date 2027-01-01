// Exercise the installed mix after the console. A changed source, mixWas
// or an effect that the console discarded cannot satisfy these checks.
import assert from 'node:assert/strict';
import {openEditor,sure} from '../tools/compose/genre-stage.mjs';
const {win,open}=await openEditor();
const {S88:M,S88App:A,S88C:C}=win;
/** @type {StageRecipe | null} */
let opened=null;
const map=()=>sure(opened,'open genre');
/** @param {string} key @param {StageJson} [params] */
async function run(key,params){
  const result=await map().run(key,params);
  assert(result.ok,key+(result.ok?'':' '+result.why));
  await A.designGenreSettled();
}
/** @param {string} name */
async function hear(name){
  opened=await open(name);
  await run('studio-hear');
}
/** @param {string} path @param {number | boolean} value */
async function edit(path,value){
  const item=sure(map().read().find(i=>i.meta.source===path),path);
  await run(item.key,{value});
  assert(A.designGenreHearing(),path);
}
/** the track of one of the band: 0 the drums, 1 the bass, 2 the chords, 3 the lead @param {number} m */
const member=m=>sure(M.song.tracks[M.song.band.members[m]??-1],'player '+m);
/** @param {number} m @param {string} type */
const active=(m,type)=>member(m).inserts.some(i=>i.type===type&&i.on&&i.mix>0);
/** @param {string} type */
const bus=type=>M.song.buses.findIndex(b=>b.inserts[0]?.type===type&&b.level>0);
/** @param {number} m @param {string} type */
const send=(m,type)=>member(m).sends[bus(type)];

await hear('ACID HOUSE');
const kit=()=>sure(member(0).kit,'kit'), pads=kit().map(p=>p?.cut??0);
await edit('drums.dark',3);
assert(kit().every((p,i)=>!p||(p.filter&&p.cut<(pads[i]??0))));
for(const [m,key] of /** @type {const} */ ([[2,'chords.mute'],[3,'lead.mute']])){
  const was=member(m).patch.cut;
  await edit(key,true);
  assert(member(m).patch.cut<was,key);
}
// (the lead keeps its own drive, which the song automates: only the exciter, in the air band, comes and goes)
const airy=()=>member(3).inserts.some(i=>i.type==='FUZZLAB'&&i.band==='air'&&i.on&&i.mix>0);
assert(airy());
await edit('bass.chorus',70);
assert(active(1,'MODLAB'));
await edit('style.air',false);
assert(!airy());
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
for(const [m,key] of /** @type {const} */ ([[1,'bass.chorus'],[3,'lead.chorus']])){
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
