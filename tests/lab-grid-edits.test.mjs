// Match the review's 440 Hz source, edit time and 4,000-sample window.
// Scan through the delayed transition, including the first returning sample.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {held,song} from '../tools/turns.mjs';
import offline from '../tools/spl-engine.js';
/**
 * @typedef {{ type: string; cell?: number; mix?: number; on?: number; p: number[] }} GridInsert
 * @typedef {{ from: number; to: number; kind: string; level: number; split: number }} GridJoin
 * @typedef {[(string | number)[], unknown]} EditOp
 * @typedef {{ insert(o: { type: string; cell?: number; mix?: number }): GridInsert }} S88EditsApi
 */

/** @param {unknown} w @returns {asserts w is { S88: S88EditsApi }} */
function assertEditsWindow(w) {
  assert.ok(typeof w==='object' && w!==null && 'S88' in w,'S88 missing');
}

Object.assign(global,{window:global});
createRequire(import.meta.url)('../ui/model.js');
/** @type {unknown} */
const win=window;
assertEditsWindow(win);
const M=win.S88;
/** @param {string} type @param {number} cell @param {number} [mix] */
const lab=(type,cell,mix=100)=>M.insert({type,cell,mix});
/** @param {number} cell */
const dry=cell=>lab('FILTERLAB',cell,0);
const filter=lab('FILTERLAB',0), pitch=lab('PITCHLAB',0), fuzz=lab('FUZZLAB',0);
filter.p[0]=28; filter.p[1]=40;
pitch.p[9]=100/9; pitch.p[10]=70;
fuzz.p[0]=65;
/** @returns {GridJoin} */
const join=(from=0,kind='all',level=100,split=50)=>({from,to:1,kind,level,split});
const both=[join(0,'all',50),join(6,'all',50)];

/** @param {(string | number)[]} path @param {unknown} value @returns {EditOp} */
const op=(path,value)=>[['tracks',0,...path],value];
/**
 * @param {string} name
 * @param {GridInsert[]} inserts
 * @param {GridJoin[]} joins
 * @param {GridJoin[]} next
 * @param {EditOp[]} [edits]
 */
async function check(name,inserts,joins,next,edits=[]) {
  // Delay's first tap arrives inside the original window, with or
  // without an edit. Test Send at 1.07 seconds, already sounding.
  const block=name.includes('Send')?400:120, boundary=block*128;
  const patch=held('tone');
  patch.filter=0;
  assert.ok(patch.ops[0]);
  Object.assign(patch.ops[0],{wave:0,env:{a:0,d:0,s:100,r:10}});
  const s=song({patch,inserts,joins,bpm:120});
  const pattern=s.tracks[0]?.patterns[0];
  assert.ok(pattern && pattern.notes[0] && s.sections[0]);
  pattern.len=64;
  Object.assign(pattern.notes[0],{l:64,n:69});
  s.sections[0].bars=4;
  const e=await offline(48000);
  assert.ok(e.call('setSong',JSON.stringify(s)));
  e.call('transport',{mode:'SONG'}); e.call('locate',0); e.call('play');
  /** @type {[Float32Array, Float32Array]} */
  const channels=[new Float32Array((block+100)*128),new Float32Array((block+100)*128)];
  for(let b=0;b<block+100;b++) {
    if(b===block) assert.ok(e.call('editSong',[...edits,op(['joins'],next)]));
    e.process(128).forEach((x,k)=>channels[k]?.set(x.subarray(0,128),128*b));
  }
  e.free();
  for(const x of channels) {
    /** @param {number} a @param {number} b */
    const peaks=(a,b)=>{
      let step=0,d2=0;
      for(let i=a;i<b;i++) {
        const xi=x[i]??0, x1=x[i-1]??0, x2=x[i-2]??0;
        step=Math.max(step,Math.abs(xi-x1));
        d2=Math.max(d2,Math.abs(xi-2*x1+x2));
      }
      return {step,d2};
    };
    // Opening a filter can raise the sustained output by many dB.
    // Compare the transition with the louder of the two steady signals.
    const before=peaks(boundary-2000,boundary-16);
    const after=peaks(boundary+4000,boundary+6000);
    const {step,d2}=peaks(boundary-16,boundary+4000);
    console.log(name,step.toFixed(5),d2.toFixed(5));
    assert.ok(step<1.25*Math.max(.013,before.step,after.step),name);
    assert.ok(d2<2.5*Math.max(.0008,before.d2,after.d2),name);
  }
}
for (const x of [filter,pitch]) {
  const pair=[x,dry(1)];
  await check('join '+x.type,pair,[],[join()]);
  await check('leave '+x.type,pair,[join()],[]);
  await check('split '+x.type,[x===pitch?pitch:dry(0),dry(1)],
    [join(0,'lows')],[join(0,'highs')]);
}
const b0=both[0];
assert.ok(b0);
await check('move',[pitch,dry(1),dry(6)],both,[b0],[op(['inserts',2,'cell'],7)]);
await check('remove',[filter,dry(1),dry(6)],both,[b0],[op(['inserts'],[filter,dry(1)])]);
await check('level',[dry(0),dry(1)],[join()],[join(0,'all',0)]);
await check('frequency',[dry(0),dry(1)],[join(0,'lows',100,10)],[join(0,'lows',100,90)]);
for(const x of [filter,pitch,fuzz]) {
  for (const on of [0,1])
    await check((on?'enable ':'bypass ')+x.type,[{...x,on:1-on},dry(1),dry(6)],both,both,
      [op(['inserts',0,'on'],on)]);
}
for(const type of ['DELAYLAB','VERBLAB']) for(const send of [1,2,3])
  await check(type+' Send '+send,[lab(type,0)],[],[],[op(['inserts',0,'send'],send),
    op(['inserts',0,'threshold'],0),op(['inserts',0,'pattern'],0)]);

// Early Hold must use the actual preceding sample. Zero as a fabricated
// predecessor reports a click even when no command is sent.
/** @param {string} type @param {number} at @param {number} blocks */
async function hold(type,at,blocks) {
  const e=await offline(48000);
  const s=song({patch:held('tone'),inserts:[lab(type,0)],bpm:120});
  const p=s.tracks[0]?.patterns[0];
  assert.ok(p && s.sections[0]);
  p.len=256;
  p.notes=[{s:0,n:60,l:8,v:100}];
  s.sections[0].bars=128;
  assert.ok(e.call('setSong',JSON.stringify(s)));
  e.call('transport',{mode:'SONG'}); e.call('locate',0); e.call('play');
  const out=new Float32Array(blocks*128);
  for(let i=0;i<blocks;i++) {
    if(i===at||i===at+22500) assert.ok(e.call('editSong',[
      op(['inserts',0,'send'],i===at?3:0)]));
    const [ch0]=e.process(128);
    assert.ok(ch0);
    out.set(ch0.subarray(0,128),i*128);
  }
  e.free();
  assert.ok(out.every(Number.isFinite));
  return out;
}
const early=await hold('DELAYLAB',2,42);
const control=await hold('DELAYLAB',Infinity,42);
assert.deepEqual(early,control);
for(const type of ['DELAYLAB','VERBLAB']) {
  const out=await hold(type,375,23625);
  /** @param {number} a @param {number} b */
  const rms=(a,b)=>Math.sqrt(out.subarray(a*128,b*128)
    .reduce((r,x)=>r+x*x,0)/((b-a)*128));
  const start=rms(475,875), end=rms(22475,22875);
  const release=rms(22913,22955), tail=rms(23063,23125);
  console.log(type,start,end,release,tail);
  assert.ok(start>.01 && Math.abs(end/start-1)<.02);
  assert.ok(release>.5*end && tail<.2*release && tail>.001);
}
