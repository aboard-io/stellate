// Only the transport clock is supplied here. Use the same commands, compiler,
// temporary song and Undo as a player in the room.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {openEditor,sure} from './genre-stage.mjs';
const {win}=await openEditor(),M=win.S88;
await Promise.all(['kits','patches'].map(k=>win.S88Drawers.ready(k)));
createRequire(import.meta.url)('../../ui/playground.js');
let step=0;
const original=JSON.stringify(M.song),session=win.S88Playground.create(()=>step),map=session.map;
/** @param {string} key @param {StageJson} [values] */
async function run(key,values){
  const r=await map.run(key,values,{confirmed:key==='keep'});
  assert(r.ok,key+(r.ok?'':' '+r.why));
}
const sounds=()=>map.read().filter(x=>x.command==='playground.tug');
const first=sounds();
assert.equal(first.length,6);
assert.equal(new Set(first.map(x=>x.meta?.group)).size,6);
assert(first.every(x=>x.enabled&&x.meta?.source&&x.label));
assert(!map.read().find(x=>x.key==='keep')?.enabled);
assert(!(await map.run('tug-0',{x:2,y:0})).ok);
console.log('Six communities · '+first.map(x=>x.label+' ('+x.meta?.source+')').join(', '));
await run('tug-0',{x:0,y:0,begin:true});
assert(session.playing());
const before=M.song.tracks.map(t=>t.level);
for(let i=0;i<first.length;i++){
  await run('tug-'+i,{x:-.21,y:.18,begin:true});
  assert.notEqual(M.song.tracks[i]?.level,before[i]);
  await run('undo');
  assert.deepEqual(M.song.tracks.map(t=>t.level),before);
}
await run('stop');
assert.equal(JSON.stringify(M.song),original);
await run('play');
step=7;
const backing=M.song.tracks.map(t=>t.patterns[0]?.notes);
await run('record');
assert(!map.read().find(x=>x.key==='again')?.enabled);
step=10;
await run('tug-1',{x:.02,y:.1,begin:true});
step=12;
await run('tug-2',{x:.04,y:.1,begin:true});
step=28;
assert(session.recording()); // second sound's answer, a bar from step 12
step=74;
await run('tug-0',{x:0,y:-.1,begin:true});
step=87;
await run('finish');
assert.equal(session.length(),80);
assert.equal(JSON.stringify(M.song),original);
assert(!(await map.run('keep')).ok);
assert.equal(JSON.stringify(M.song),original);
await run('again');
assert.notDeepEqual(sounds().map(v=>v.label),first.map(v=>v.label));
await run('again');
assert(session.playing());
await run('listen');
assert.deepEqual(win.S88Schema.validate(M.song),[]);
assert.equal(M.song.tracks.length,6);
assert.equal(M.song.sections.length,2);
const bass=sure(M.song.tracks[1]?.patterns[0],'bass');
assert(bass.notes.some(n=>n.s===21&&n.v===94),'the bass answers a bar later');
assert(M.song.tracks[0]?.patterns[1]?.notes.some(n=>n.s===3&&n.n===2),'tapped drum pad');
for(const [i,t] of M.song.tracks.entries()){
  for(const n of backing[i]||[]){
    assert(t.patterns[0]?.notes.some(a=>a.s===(n.s+64-7)%64&&a.n===n.n),'keep the phase at Record');
  }
  assert.deepEqual(t.patterns.map(p=>p.len),[64,16]);
  for(const p of t.patterns){
    assert.deepEqual(p.lanes.map(l=>l.dst),['LEVEL','PAN']);
    assert(p.lanes.every(l=>l.vals.length===p.len));
  }
}
for(const lane of bass.lanes)assert.notEqual(lane.vals[2],lane.vals[3]);
const played=JSON.stringify(M.song.tracks);
await run('stop');
assert.equal(JSON.stringify(M.song),original);
await run('keep');
assert.equal(JSON.stringify(M.song.tracks),played);
session.dispose();
win.S88Doc.undo();
assert.equal(JSON.stringify(M.song),original);
assert.deepEqual(win.S88C.argErrors,[]);
console.log('Five bars · six tracks · paired reply, drum pad, level and pan · replay, Arrange and Undo agree');
