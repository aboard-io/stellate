import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {held,song} from '../tools/turns.mjs';
import offline from '../tools/spl-engine.js';
/**
 * @typedef {{
 *   type: string; cell?: number; mix?: number; on?: number; prog?: number;
 *   send?: number; threshold?: number; pattern?: number; length?: number;
 *   sendSteps?: number[]; hears?: number; key?: number; keyPad?: number;
 * }} GridInsert
 * @typedef {{
 *   from: number; to: number; kind: string; level: number; split: number;
 *   levels?: number[]; levelDepth?: number; rate?: number;
 * }} GridJoin
 * @typedef {[(string | number)[], unknown]} EditOp
 * @typedef {{
 *   mode: number; out?: number; kit?: object[]; inserts?: GridInsert[]; joins?: GridJoin[];
 *   patterns: { len: number; notes: { s: number; n: number; l: number; v: number }[] }[];
 * }} SoundTrack
 * @typedef {{
 *   tracks: SoundTrack[];
 *   scenes: { id: string; name: string; pats: number[] }[];
 *   buses?: object[];
 *   mix: object;
 *   autos?: object[];
 *   micro?: unknown[];
 * }} SoundSong
 * @typedef {{
 *   insert(o: GridInsert): GridInsert;
 *   newBus(i: number): object;
 *   PAD_STRIP_DEFAULTS(): object;
 * }} S88SoundApi
 */

/** @param {unknown} w @returns {asserts w is { S88: S88SoundApi }} */
function assertSoundWindow(w) {
  assert.ok(typeof w==='object' && w!==null && 'S88' in w,'S88 missing');
}
/** @param {unknown} w @returns {asserts w is { S88Effect: { from(code: string): { prog: unknown } } }} */
function assertEffectWindow(w) {
  assert.ok(typeof w==='object' && w!==null && 'S88Effect' in w,'S88Effect missing');
}

Object.assign(global,{window:global});
createRequire(import.meta.url)('../ui/model.js');
/** @type {unknown} */
const win=window;
assertSoundWindow(win);
const M=win.S88;
/** @param {number} cell */
const dry=cell=>M.insert({type:'FILTERLAB',cell,mix:0});
/** @param {number} cell */
const late=cell=>M.insert({type:'FUZZLAB',cell,mix:0});
/** @param {number} from @param {number} to @param {string} kind @param {Partial<GridJoin>} [opts] @returns {GridJoin} */
const edge=(from,to,kind,opts={})=>({from,to,kind,level:100,split:56,...opts});
/**
 * @param {GridInsert[]} inserts
 * @param {GridJoin[]} joins
 * @param {EditOp[] | null} [edit]
 * @param {number} [blocks]
 * @param {(s: SoundSong) => void} [setup]
 */
async function render(inserts,joins,edit=null,blocks=365,setup=undefined) {
  const e=await offline(48000);
  /** @type {SoundSong} */
  const s=song({patch:held('tone'),inserts,joins});
  setup?.(s);
  assert.ok(e.call('setSong',JSON.stringify(s)));
  e.call('transport',{mode:'SONG'});e.call('locate',0);e.call('play');
  const out=new Float32Array(blocks*128);
  for(let i=0;i<blocks;i++) {
    if (edit && i===180) assert.notEqual(e.call('editSong',edit),false);
    const [ch0]=e.process(128);
    assert.ok(ch0);
    out.set(ch0.subarray(0,128),128*i);
  }
  assert.ok(out.every(Number.isFinite));
  return out;
}
/** @param {Float32Array} a */
const peak=a=>a.reduce((p,v)=>Math.max(p,Math.abs(v)),0);
const reference=await render([],[]);
assert.ok(peak(reference)>.01);
/** @param {Float32Array} a @param {Float32Array} b */
const error=(a,b)=>peak(a.map((v,i)=>v-(b[i]??0)));
/** @type {readonly [string, string][]} */
const splitPairs=[['lows','highs'],['loud','quiet']];
for(const [lo,hi] of splitPairs) {
  const out=await render([dry(0),dry(1),dry(6)],[edge(0,1,lo),edge(0,6,hi)]);
  console.log(lo,hi,error(out,reference));
  assert.ok(error(out,reference)<1e-6);
  const mixed=await render([dry(0),dry(1)],[
    edge(-1,0,lo,{level:50}),edge(-1,1,hi,{level:50}),edge(-1,-1,'all',{level:50})]);
  assert.ok(error(mixed,reference)<1e-6,'Direct plus split, sample for sample');
}
const expected=await render([late(0)],[]);
const parallel=await render([late(0),dry(5),dry(1)],[edge(0,1,'all',{level:50}),edge(5,1,'all',{level:50})]);
console.log('parallel',error(expected,parallel));
assert.equal(error(expected,parallel),0);
const removed=await render([late(0),dry(1)],[edge(0,1,'removed')]);
assert.equal(peak(removed),0);
const reverse=await render([dry(1),dry(0)],[edge(0,1,'all',{level:0})]);
assert.equal(peak(reverse),0);
const motion=await render([dry(0),dry(1)],[edge(0,1,'all',{levels:[0,100],levelDepth:20,rate:1})]);
assert.notDeepEqual(motion,reference);
const joined=[edge(0,1,'all')];
const changed=await render([dry(0),dry(1)],joined,[[['tracks',0,'joins'],[]]]);
/** @param {Float32Array} a */
const steps=a=>peak(a.map((v,i)=>i?v-(a[i-1]??0):0));
console.log('join change',steps(changed),steps(reference));
assert.ok(steps(changed)<2.1*steps(reference));
assert.ok(peak(changed)>1.8*peak(reference));
for (const type of ['DELAYLAB','VERBLAB']) {
  /** @param {Partial<GridInsert>} opts */
  const run=opts=>render([M.insert({type,cell:0,mix:100,...opts})],[]);
  const normal=await run({});
  assert.deepEqual(await run({send:0}),normal);
  assert.ok(peak(normal)>.001);
  assert.equal(peak((await run({send:2,pattern:0})).subarray(8000)),0);
  assert.equal(peak((await run({send:1,threshold:0})).subarray(8000)),0);
  const pattern=await run({send:2,length:4,pattern:1});
  assert.ok(peak(pattern)>0);
  assert.notDeepEqual(pattern,normal);
  const hold=await run({sendSteps:[0,0,0,3,3,3,3,3]});
  assert.notDeepEqual(hold,normal);
  assert.ok(peak(hold.subarray(32000))>0);
  /** @param {number} keyPad @param {number | null} note */
  const gate=(keyPad,note)=>render([M.insert({
    type,cell:0,mix:100,send:2,pattern:0,hears:1,key:1,keyPad
  })],[],null,365,s=>{
    const trigger=song({level:0,mode:3,kit:[held(),held()]}).tracks[0];
    assert.ok(trigger && trigger.patterns[0] && trigger.patterns[0].notes[0] && s.scenes[0]);
    if (note==null) trigger.patterns[0].notes=[];
    else trigger.patterns[0].notes[0].n=note;
    s.tracks.push(trigger);
    s.scenes[0].pats.push(0);
  });
  /** @param {Float32Array} x */
  const tail=x=>peak(x.subarray(8000));
  assert.equal(tail(await gate(-1,null)),0);
  assert.ok(tail(await gate(-1,0))>0);
  assert.equal(tail(await gate(1,0)),0);
  assert.ok(tail(await gate(1,1))>0);
  /** @param {number} level */
  const listens=level=>render([dry(0),M.insert({
    type,cell:1,mix:100,send:1,threshold:-50,hears:1
  })],[edge(0,1,'listens',{level})]);
  const shut=await listens(0);
  assert.ok(error(shut.subarray(8000),reference.subarray(8000))<1e-6);
  assert.ok(error(await listens(100),shut)>.001);
  console.log(type,'always, threshold, pattern, hold, track, pad and Listens');
}
// Closing a feed changes future repeats only. The note already in flight
// must reach the first tap at exactly its old level.
const delay=M.insert({type:'DELAYLAB',cell:0,mix:100});
const old=await render([delay],[]);
const close=await render([delay],[],[[['tracks',0,'inserts',0,'send'],2],
  [['tracks',0,'inserts',0,'pattern'],0]]);
assert.deepEqual(old.subarray(23040,26000),close.subarray(23040,26000));
assert.notDeepEqual(old,close);
/** @type {EditOp[][]} */
const boundaryEdits=[
  [[['tracks',0,'joins'],[edge(0,1,'highs')]]],
  [[['tracks',0,'inserts',0,'cell'],9],[['tracks',0,'joins'],[]]],
  [[['tracks',0,'inserts',0,'on'],0]]
];
for(const edit of boundaryEdits) {
  const input=[M.insert({type:'FILTERLAB',cell:0}),dry(1)];
  const out=await render(input,joined,edit);
  const jump=Math.abs((out[23040]??0)-(out[23039]??0));
  console.log('edit boundary',jump);
  assert.ok(jump<.03);
}
// The same two cells must replace the signal on each strip. Two dry
// effects in series would miss the silence test if a strip ignored joins.
for (const owner of ['pad','bus','master']) {
  /** @param {number} level */
  const route=level=>render([],[],null,150,s=>{
    const track=s.tracks[0];
    assert.ok(track && track.patterns[0] && track.patterns[0].notes[0]);
    const grid={inserts:[dry(0),dry(1)],joins:[edge(0,1,'all',{level})]};
    if (owner==='master') Object.assign(s.mix,grid);
    if (owner==='bus') {
      track.out=1;
      s.buses=[{...M.newBus(0),...grid}];
    }
    if (owner==='pad') {
      track.mode=3;
      track.kit=[held('tone',{strip:{...M.PAD_STRIP_DEFAULTS(),...grid}})];
      track.patterns[0].notes[0].n=0;
    }
  });
  const full=peak(await route(100)), muted=peak(await route(0));
  console.log(owner,full,muted);
  assert.ok(full>.01);
  assert.equal(muted,0);
}

// Direct and cell inputs use exactly the same level convention as seams.
/** @param {number} level */
const input=level=>edge(-1,0,'all',{level});
assert.deepEqual(await render([dry(0)],[input(0),edge(-1,-1,'all')]),reference);
assert.deepEqual(await render([dry(0)],[input(50),edge(-1,-1,'all',{level:50})]),reference);
assert.equal(peak(await render([dry(0)],[input(0)])),0);
/** @param {(string | number)[]} path @param {number} value @param {number} [hi] @returns {(s: SoundSong) => void} */
const lane=(path,value,hi=100)=>s=>{
  s.autos=[{id:'test',lo:0,hi,pts:[0,value,0],to:[{p:['tracks',0,...path]}]}];
};
const mute=await render([dry(0),dry(1)],joined,null,365,lane(['joins',0,'level'],0));
assert.equal(peak(mute.subarray(4000)),0);
const floor=await render([dry(0)],[edge(-1,0,'lows')],null,365,lane(['joins',0,'split'],0));
// At 440 and 660 Hz a 20 Hz one-pole passes about 4.5% and 3%.
// Automation must give the same result as setting that corner by hand.
const low=await render([dry(0)],[edge(-1,0,'lows',{split:0})]);
const ratio=peak(floor.subarray(16000))/peak(reference.subarray(16000));
console.log('20 Hz cutoff, 440 + 660 Hz',ratio);
assert.ok(ratio>.029 && ratio<.047);
assert.ok(error(low.subarray(16000),floor.subarray(16000))<1e-6);
const gated=await render([{...delay,pattern:0}],[],null,365,lane(['inserts',0,'send'],2/3,3));
assert.equal(peak(gated.subarray(8000)),0);
// A USER program copies the mono key to both channels.
const require=createRequire(import.meta.url);
for (const f of ['micro','micro-frame','spl','spl-bands','spl-effect','spl-path'])
  require('../ui/os/core/'+f+'.js');
assertEffectWindow(win);
const program=win.S88Effect.from('effect "Key"\n left = inputB\n right = inputB\nend').prog;
/** @param {number} level */
const user=level=>render([dry(0),M.insert({type:'USER',cell:1,prog:0,mix:100})],
  [edge(0,1,'listens',{level})],null,365,s=>{s.micro=[program];});
assert.ok(error(await user(100),await user(0))>.01);
