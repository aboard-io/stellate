// Live edits on the review’s held 440/660 Hz pair. Compare both channels to the identical performance
// without the edit. Keep the last two pre-edit samples and follow the first
// repeat of a dotted eighth at 120 bpm, even through two Pitchlab delays.
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {held,song} from '../tools/turns.mjs';
import offline from '../tools/spl-engine.js';
/**
 * @typedef {{ type: string; cell?: number; mix?: number; on?: number; p: number[] }} GridInsert
 * @typedef {{ from: number; to: number; kind: string; level: number; split: number }} GridJoin
 * @typedef {{ inserts?: GridInsert[]; joins?: GridJoin[] }} GridEdit
 * @typedef {[Float32Array, Float32Array]} StereoAudio
 * @typedef {{ d1: number; d2: number; i1: number; i2: number; crest: number }} PeakStats
 * @typedef {{ id: string; r1: number; r2: number; change: PeakStats; live: PeakStats; pre: PeakStats; post: PeakStats }} ClickResult
 * @typedef {{
 *   mode: number;
 *   out?: number;
 *   kit?: object[];
 *   inserts?: GridInsert[];
 *   joins?: GridJoin[];
 *   patterns: { len: number; notes: { s: number; n: number; l: number; v: number }[] }[];
 * }} ClickTrack
 * @typedef {{
 *   tracks: ClickTrack[];
 *   buses?: object[];
 *   mix: object;
 *   sections: { bars: number }[];
 * }} ClickSong
 * @typedef {{
 *   LABS: Record<string, object>;
 *   insert(o: { type: string; cell?: number; mix?: number }): GridInsert;
 *   newBus(i: number): object;
 *   PAD_STRIP_DEFAULTS(): object;
 *   pitchDelay(p: number[]): number;
 * }} S88ClicksApi
 */

/** @param {unknown} w @returns {asserts w is { S88: S88ClicksApi }} */
function assertClicksWindow(w) {
  assert.ok(typeof w==='object' && w!==null && 'S88' in w,'S88 missing');
}

Object.assign(global,{window:global});
createRequire(import.meta.url)('../ui/model.js');
const program=await WebAssembly.compile(readFileSync((process.env.S88_ENGINE_DIR||'ui')+'/s88engine.wasm'));
/** @type {unknown} */
const win=window;
assertClicksWindow(win);
const M=win.S88;
const types=[...Object.keys(M.LABS),'LOOPLAB'];
const kinds=['all','lows','highs','loud','quiet','removed','listens'];
/** @param {string | null | undefined} kind @returns {GridJoin[]} */
const joins=kind=>kind && kind!=='none'?[{from:0,to:1,kind,level:100,split:50}]:[];
/** @param {string} type @param {number} cell @returns {GridInsert} */
const lab=(type,cell)=>{
  const x=M.insert({type,cell,mix:100});
  if(type==='FILTERLAB') { x.p[0]=35; x.p[1]=30; }
  if(type==='PITCHLAB') { x.p[9]=100/9; x.p[10]=70; }
  return x;
};
const patch=held('tone');
patch.filter=0;
assert.ok(patch.ops[0]);
Object.assign(patch.ops[0],{wave:0,env:{a:0,d:0,s:100,r:10}});
const at=160, blocks=200;
/**
 * @param {number} sr
 * @param {GridInsert[]} inserts
 * @param {string | GridJoin[] | null} [kind]
 * @param {GridEdit | null} [edit]
 * @param {string} [owner]
 * @returns {Promise<StereoAudio>}
 */
async function render(sr,inserts,kind=null,edit=null,owner='track') {
  /** @type {ClickSong} */
  const s=song({patch});
  const strip={inserts,joins:Array.isArray(kind)?kind:joins(kind)};
  const track=s.tracks[0];
  assert.ok(track,'track missing');
  /** @type {(string | number)[]} */
  let path=['tracks',0];
  if(owner==='bus') {
    track.out=1;
    s.buses=[{...M.newBus(0),...strip}];
    path=['buses',0];
  } else if(owner==='pad') {
    track.mode=3;
    track.kit=[{...patch,strip:{...M.PAD_STRIP_DEFAULTS(),...strip}}];
    path.push('kit',0,'strip');
  } else if(owner==='master') {
    Object.assign(s.mix,strip);
    path=['mix'];
  } else Object.assign(track,strip);
  const p=track.patterns[0];
  assert.ok(p && p.notes[0],'pattern/note missing');
  p.len=64;
  Object.assign(p.notes[0],{l:64,n:owner==='pad'?0:69});
  assert.ok(s.sections[0],'section missing');
  s.sections[0].bars=4;
  /** @type {StereoAudio} */
  const out=[new Float32Array((blocks+1)*128),new Float32Array((blocks+1)*128)];
  const e=await offline(sr,{program,banks:false});
  try {
    assert.ok(e.call('setSong',JSON.stringify(s)));
    e.call('transport',{mode:'SONG'}); e.call('locate',0); e.call('play');
    for(let b=0;b<at+blocks;b++) {
      if(b===at && edit) assert.ok(e.call('editSong',Object.entries(edit).map(
        ([key,value])=>[[...path,key],value])));
      const stereo=e.process(128);
      if(b>=at-1) stereo.forEach((x,k)=>out[k]?.set(x,(b-at+1)*128));
    }
    assert.deepEqual(e.status().left||[],[]);
    return out;
  } finally { e.free(); }
}
/** @param {StereoAudio} audio @param {StereoAudio} [control] @returns {PeakStats} */
function peaks(audio,control) {
  let d1=0,d2=0,i1=0,i2=0,crest=0;
  for(const [k,x] of audio.entries()) {
    const y=control?.[k];
    if(y) assert.deepEqual(x.subarray(0,128),y.subarray(0,128));
    let prev=(x[127]??0)-(y?.[127]||0), step=prev-(x[126]??0)+(y?.[126]||0);
    assert.ok(x.every(Number.isFinite));
    let energy=0, peak=0;
    for(let i=128;i<x.length;i++) {
      const a=(x[i]??0)-(y?.[i]||0), b=a-prev, c=b-step;
      if(Math.abs(b)>d1) { d1=Math.abs(b); i1=i-128; }
      if(Math.abs(c)>d2) { d2=Math.abs(c); i2=i-128; }
      // Limitlab's attack can raise the level of an entire wave. Check
      // for a spike within each 128-sample window as well as overall.
      energy+=b*b;
      peak=Math.max(peak,Math.abs(b));
      if(i%128===127) {
        crest=Math.max(crest,peak/Math.max(.006,Math.sqrt(energy/128)));
        energy=peak=0;
      }
      prev=a; step=b;
    }
  }
  return {d1,d2,i1,i2,crest};
}
/** @type {ClickResult[]} */
const results=[];
/** @param {ClickResult} r */
const spike=({r1,r2,live,change})=>r1>2 || r2>2.5 ||
  (r1>1.3 && Math.max(live.crest,change.crest)>4);
/** @param {string} id @param {StereoAudio} a @param {StereoAudio} x @param {StereoAudio} b */
function check(id,a,x,b) {
  const pre=peaks(a), post=peaks(b), change=peaks(x, a), live=peaks(x);
  // An unjoin can bring in a second full-volume signal, and the
  // difference can include both performances in opposite phase.
  // Bound the live signal by the louder endpoint and the residual by
  // the sum. Use the dry tone as a floor for near-null routes.
  /** @param {'d1' | 'd2'} key @param {number} floor */
  const ratio=(key,floor)=>Math.max(live[key]/Math.max(floor,pre[key],post[key]),
    change[key]/Math.max(floor,pre[key]+post[key]));
  const r1=ratio('d1',.013), r2=ratio('d2',.00085);
  const result={id,r1,r2,change,live,pre,post};
  results.push(result);
  if(process.env.DETAIL || spike(result)) console.log(JSON.stringify(result));
}
for(const sr of [44100,48000]) {
  const pitch0=lab('PITCHLAB',0);
  const pitch=[pitch0];
  const dry=await render(sr,[]), added=await render(sr,[],null,{inserts:pitch});
  check(sr+' cold',dry,added,await render(sr,pitch));
  const lead=Math.floor(M.pitchDelay(pitch0.p)*sr/1000);
  assert.ok(lead>2000);
  for(const [k,x] of added.entries()) {
    const dk=dry[k];
    assert.ok(dk);
    assert.deepEqual(x.subarray(0,128+lead),dk.subarray(0,128+lead));
    assert.ok(x.some((v,i)=>Math.abs(v-(dk[i]??0))>.01),'Pitchlab never arrived');
  }
  const pair0=lab('FILTERLAB',0), pair1=lab('VERBLAB',1);
  const pair=[pair0,pair1];
  /** @type {readonly [string, string][]} */
  const ownerCases=[['pad','removed'],['bus','lows'],['master','none']];
  for(const [owner,to] of ownerCases) {
    /** @param {string} k @param {GridEdit | null} [edit] */
    const play=(k,edit=null)=>render(sr,pair,k,edit,owner);
    check(sr+' '+owner,await play('all'),await play('all',{joins:joins(to)}),await play(to));
  }
  // Dropping a new tile after Filterlab makes a serial join in the
  // same edit. Its first wet sample must not be a delayed step.
  for(const type of ['VERBLAB','DELAYLAB']) {
    const inserts=[pair0,lab(type,1)];
    check(sr+' append '+type,await render(sr,[pair0]),
      await render(sr,[pair0],null,{inserts,joins:joins('all')}),await render(sr,inserts,'all'));
  }
  const delayTile=lab('DELAYLAB',6);
  const trio=[...pair,delayTile];
  const allJoin=joins('all')[0];
  assert.ok(allJoin);
  const both=[allJoin,{...allJoin,from:6}];
  check(sr+' second source',await render(sr,trio,'all'),await render(sr,trio,'all',{joins:both}),
    await render(sr,trio,both));
  const moved=[...pair,{...delayTile,cell:7}];
  check(sr+' move',await render(sr,trio,both),
    await render(sr,trio,both,{inserts:moved,joins:joins('all')}),await render(sr,moved,'all'));
  for(const from of types) for(const to of types) {
    const id=sr+' '+from+' '+to;
    if(process.argv[2] && !id.match(process.argv[2])) continue;
    const inserts=[lab(from,0),lab(to,1)];
    /** @type {Map<string, StereoAudio>} */
    const controls=new Map();
    for(const k of ['none',...kinds]) controls.set(k,await render(sr,inserts,k));
    /** @param {string} a @param {string} b */
    const edit=async(a,b)=>{
      const ca=controls.get(a), cb=controls.get(b);
      assert.ok(ca && cb);
      check(id+' '+a+' '+b,ca,await render(sr,inserts,a,{joins:joins(b)}),cb);
    };
    for(const [i,k] of kinds.entries()) {
      await edit(k,'none');
      await edit('none',k);
      const nextKind=kinds[(i+1)%kinds.length];
      assert.ok(nextKind);
      await edit(k,nextKind);
    }
  }
}
if(!process.argv[2]) assert.equal(results.length,2*(8+types.length**2*kinds.length*3));
for(const key of /** @type {const} */ (['r1','r2'])) {
  const worst=results.reduce((a,b)=>a[key]>b[key]?a:b);
  console.log(results.length,key,worst[key].toFixed(3),worst.id);
}
assert.equal(results.filter(spike).length,0);
