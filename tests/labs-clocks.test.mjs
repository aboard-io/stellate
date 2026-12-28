// One held note, including a linked wave unused by the instrument's own matrix.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {song,held} from '../tools/turns.mjs';
const require=createRequire(import.meta.url);
global.window=global;
require('../ui/model.js');
const M=window.S88;
const rms=(a,b)=>Math.sqrt(a.reduce((s,x,i)=>s+(x-b[i])**2,0)/a.length);
for(const type of ['FILTERLAB','FREQLAB','DELAYLAB','VERBLAB','MODLAB','PITCHLAB','BEATLAB']) {
async function take(clock,rate=70,block=128,render=false) {
  const e=await require('../tools/spl-engine.js')(48000);
  const slot=M.insert({type});
  if(type==='DELAYLAB'){slot.p[11]=3; slot.p[12]=50; slot.mix=45;}
  if(type==='BEATLAB') {slot.p[4]=25;slot.p[9]=83;slot.p[10]=50;}
  slot.p.splice(M.LABS[type].matrix,3,1,type==='BEATLAB'?10:type==='DELAYLAB'?12:0,75);
  slot.labClock=[clock,0,0,0];
  const patch=held('tone',{lfo:[{},{},{},{rate,retrig:1}]});
  assert.ok(e.call('setSong',JSON.stringify(song({patch,inserts:[slot]}))));
  e.call('transport',{mode:'SONG'});e.call('locate',0);
  if(render) e.call('play',128,true);else e.call('play');
  const y=new Float32Array(24576);
  for(let i=0;i<y.length;i+=block) y.set(e.process(block)[0],i);
  assert.ok(y.every(Number.isFinite));
  return y;
}
const slow=await take(34,45), fast=await take(34,85);
const divided=await take(1025), beat=await take(1);
const multiply=await take(35+128+1024,45), restart=await take(36,85);
for(const [name,a,b] of [['link',slow,fast],['division',divided,beat],['3/2',multiply,slow],['restart',restart,fast]]) {
  const d=rms(a,b);
  console.log(name,d);
  assert.ok(d>1e-4);
}
for(const [name,a,b] of [['render length',slow,await take(34,45,128,true)],['chunk',beat,await take(1,70,16)]]) {
  const d=rms(a,b);console.log(name,d);
  assert.ok(d<1e-6);
}

}
const e=await require('../tools/spl-engine.js')(48000);
const x=M.insert({type:'FUZZLAB'}), doc=song({inserts:[x]});
assert.ok(e.call('setSong',JSON.stringify(doc)));
const edits=[9,16,23,30].map(k=>[['tracks',0,'inserts',0,'p',k],46]);
assert.equal(e.call('editSong',edits),false);
assert.deepEqual(JSON.parse(e.call('getSong')).tracks[0].inserts[0].p,x.p);
for(const [path,v] of edits) x.p[path.at(-1)]=v;
assert.equal(e.call('setSong',JSON.stringify(doc)),false);
// Admission covers every kit sharing the pad processor.
const kit=[{...held(),strip:{inserts:[x]}}];
assert.equal(e.call('setSong',JSON.stringify(song({mode:3,kit:[held()],sounds:[{kit}]}))),false);

// A route must open a Return which was at zero when the song was loaded.
async function echo(amount) {
  const e=await require('../tools/spl-engine.js')(48000);
  const x=M.insert({type:'FUZZLAB'});
  x.p[157]=0; x.p[158]=50;
  const patch=held('tone',{mod:[{src:9,dst:'INSERT 1 P158',amt:amount}]});
  assert.ok(e.call('setSong',JSON.stringify(song({patch,inserts:[x]}))));
  e.call('play');
  const y=new Float32Array(24576);
  for(let i=0;i<y.length;i+=128) y.set(e.process(128)[0],i);
  e.free();
  return y;
}
const opened=rms(await echo(0),await echo(75));
console.log('slot 1 Return',opened);
assert.ok(opened>1e-4);
