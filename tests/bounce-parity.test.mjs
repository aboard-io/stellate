import {setTimeout,clearTimeout} from 'node:timers';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import headless from './headless.js';
/**
 * @typedef {{ media: number; at: number; lock?: number; pitch?: number; hits?: number[]; marks?: number[][]; passes?: number[]; bpm?: number; mode?: string; sung?: object }} ParityClip
 * @typedef {{ id: string; lanes: { media: number }[] }} ParityComp
 * @typedef {{ media: number; comps?: ParityComp[] }} ParityBounce
 * @typedef {{ mode?: number; level?: number; mute?: number; sends?: number[]; out?: number; inserts?: object[]; clips?: ParityClip[]; comps?: ParityComp[]; freeze?: { media: number }; bounce?: ParityBounce; kit?: { ops: { slice: number }[] }[] }} ParityTrack
 * @typedef {{ bpm: number; tracks: ParityTrack[]; scenes: { pats: number[] }[]; sections: { scene: string; bars: number; repeat?: number }[]; buses?: object[]; automation?: object[]; tempo?: { bar: number; bpm: number }[] }} ParitySong
 * @typedef {{ user?: boolean; data: Float32Array; right: Float32Array; loop?: number; loopEnd?: number; slices?: number[] }} ParitySample
 * @typedef {{
 *   S88C: { exec(id: string, args?: object): Promise<unknown> | unknown; when(id: string, args?: object): boolean; whyNot(id: string, args?: object): string };
 *   S88: {
 *     song: ParitySong;
 *     takes: { id: number; frames: number }[];
 *     samples: ParitySample[];
 *     plugin?: boolean | undefined;
 *     call(cmd: string, ...args: unknown[]): Promise<number>;
 *     refreshTakes(): Promise<void>;
 *     newTrack(i: number, opts: object): ParityTrack;
 *     patch(o: object): object;
 *     insert(o: object): object;
 *     note(o: object): object;
 *     op(o: object): object;
 *     songForEngine(s: ParitySong): string;
 *     audioOut(ids: number[]): Promise<{ pcm: string[] }[]>;
 *   };
 *   S88Doc: { load(s: ParitySong): boolean; undo(): boolean; dispatch(ops: unknown[], opts?: object): boolean; errors: string[]; history: unknown[] };
 *   S88Ops: { clone<T>(x: T): T; set(path: (string | number)[], value: unknown): unknown };
 *   S88App: {
 *     splRun(code: string): Promise<{ ok: boolean; error?: unknown }>;
 *     printSource(s: ParitySong, t: number): ParitySong;
 *     printTake(s: ParitySong, t: number, from: number, to: number, opts?: object): Promise<{ sample: number } | boolean>;
 *     printRules: { watch?: () => { signal: AbortSignal; progress(p: number): void } };
 *     renderOffline(job: object, io?: { progress(p: number): void }, signal?: AbortSignal): Promise<unknown>;
 *   };
 *   S88Export: {
 *     load(e: OfflineEngine, job: object): void;
 *     render(e: OfflineEngine, job: object, io?: { rest?(): Promise<void>; stopped?(): boolean }): Promise<unknown>;
 *   };
 *   S88ExportPage: { plan(s: ParitySong, opts: object): { media?: unknown[] } };
 *   S88Host: { said: string[] };
 *   S88L: { exportFile(name: string, bytes: Uint8Array, mime: string): Promise<{ ok: boolean }> };
 *   S88Engine: unknown;
 * }} ParityGlobals
 */
/** @param {unknown} v @returns {v is ParityGlobals} */
function isParityGlobals(v) {
  return typeof v === 'object' && v !== null && 'S88C' in v && 'S88' in v && 'S88Doc' in v && 'S88Ops' in v && 'S88App' in v && 'S88Export' in v && 'S88ExportPage' in v && 'S88Host' in v && 'S88L' in v;
}
/** @param {unknown} v @returns {v is { mix: { latency: number; pdc: { total: number } } }} */
function hasMixStatus(v) { return typeof v === 'object' && v !== null && 'mix' in v; }
const H=headless.boot(); await H.ready;
/** @type {unknown} */
const g=globalThis;
assert.ok(isParityGlobals(g));
const {S88C:C,S88:M,S88Doc:D,S88Ops:O,S88App:A,S88Export:X,S88Host:Host}=g;
const rate=48000;
const data=Float32Array.from({length:rate*2},(_,i)=>.25*Math.sin((i>>1)*2*Math.PI*220/rate));
const media=await M.call('audioPut',0,{rate,name:'Voice'},Buffer.from(data.buffer).toString('base64'));
await M.refreshTakes();
const track=M.newTrack(0,{mode:4,level:83,pan:15,patch:M.patch({filter:0}),inserts:[M.insert({type:'FUZZLAB',mix:70})],eq:{on:1,high:82,low:51},clips:[{media,at:0,lock:1,bpm:100,mode:'FULL',sung:{v:1,notes:[{a:500,b:46500,was:57,to:59}]}}]});
H.write(s=>{s.bpm=120;s.tracks=[track];const s0=s.sections[0]; if(s0) s.sections=[{...s0,bars:1,repeat:1}];s.scenes.forEach(x=>x.pats=[0]);});
// Load the fixture with the same Labs cells and joins it will have on reopen.
assert.ok(D.load(O.clone(M.song)),D.errors.join());
const before=O.clone(M.song);
assert.ok(await C.exec('track.freeze',{t:0}),H.errors.join());
assert.ok((M.song.tracks[0]?.freeze?.media??0)>media);
assert.ok(D.undo());assert.deepEqual(M.song,before);
const go=async(/** @type {string} */ id,/** @type {object} */ a={})=>{
  const r=await C.exec(id,a);
  assert.ok(r,JSON.stringify([id,a,C.whyNot(id,a),Host.said.slice(-2),H.errors,D.errors]));
  return r;
};
const pcm=async(/** @type {number} */ id)=>{
  const [take]=await M.audioOut([id]);
  assert.ok(take);
  const b=Buffer.concat(take.pcm.map(part=>Buffer.from(part,'base64')));
  return new Float32Array(b.buffer,b.byteOffset,b.length/4);
};
const spl=async(/** @type {string} */ code)=>{
  const r=await A.splRun(code);
  assert.ok(r.ok,JSON.stringify([code,r.error,Host.said.slice(-2),H.errors]));
};
/** @param {Float32Array} a @param {Float32Array} b @param {string} label */
function nulls(a,b,label){
  assert.equal(a.length,b.length);
  let peak=0,delta=0;
  for(let i=0;i<a.length;i++) {const av=a[i]??0, bv=b[i]??0; peak=Math.max(peak,Math.abs(av));delta=Math.max(delta,Math.abs(av-bv));}
  console.log(label,'peak',peak,'residual',delta);
  assert.ok(peak>.01&&delta<1e-6);
}
/** @param {ParitySong} song @param {string} tap @param {boolean} [stop] */
async function live(song,tap,stop=false){
  const e=await H.offlineEngine(rate);
  e.live();
  X.load(e,{song:JSON.parse(M.songForEngine(song)),media:await M.audioOut(H.L.mediaOf(song))});
  e.openStems(tap==='raw');
  const rawSt=e.status();
  assert.ok(hasMixStatus(rawSt));
  const st=rawSt.mix, late=tap==='master'?st.latency:st.pdc.total;
  e.call('transport',{mode:'SONG',rec:false,metro:false});
  e.call('play',16,false);
  const out=new Float32Array(2*rate*2);
  for(let i=0;i<rate*2+late;i+=128){
    if(stop&&i===2*rate)e.call('stop');
    const pair=e.process(128), [l,r]=tap==='master'?pair:e.stem(0,128);
    for(let k=0;k<128;k++){out[(i+k-late)*2]=l[k]??0;out[(i+k-late)*2+1]=r[k]??0;}
    if(!(i%2048))e.idle();
  }
  return out;
}
{
  H.write(s=>{const tr0=s.tracks[0]; if(tr0) tr0.clips=[{media,at:0,lock:0}];});
  await C.exec('audio.select',{from:12055,to:18000});
  await go('audio.edit',{op:'CUT'});
  const x=await live(M.song,'raw');
  console.log('Cut step',Math.abs((x[12055*2]??0)-(x[12054*2]??0)));
  assert.ok(Math.abs((x[12055*2]??0)-(x[12054*2]??0))<.01);
  assert.deepEqual(await pcm(media),data);
  // The available narration edits silence and peak-normalize a copy.
  await spl('audio.select from=900 to=2000');
  await spl('audio.edit what="SILENCE"');
  await spl('audio.selectAll');
  await spl('audio.edit what="NORMALISE"');
  const clipMedia=M.song.tracks[0]?.clips?.[0]?.media;
  assert.ok(clipMedia!==undefined);
  const edited=await pcm(clipMedia);
  assert.ok(edited.slice(1800,4000).every(v=>v===0));
  assert.ok(Math.max(...edited)>.97);
  assert.deepEqual(await pcm(media),data);
  assert.ok(D.load(O.clone(before)));
}
// Removing the muted insert must not advance automation on the print.
{
  H.write(s=>{
    const tr0=s.tracks[0]; if(tr0) tr0.clips=[{media,at:0,lock:0}];
    Object.assign(s,{automation:[
      {id:'gain',target:{track:0,param:'level'},on:1,points:[{bar:0,val:.4},{bar:1,val:.9}]},
      {id:'mix',target:{track:0,module:'insert',slot:0,param:'mix'},on:1,points:[{bar:0,val:.1},{bar:1,val:.9}]}
    ]});
  });
  const expected=await live(M.song,'master');
  await go('bounce.run',{what:'track',t:0,tap:'postFx',tail:'none',to:'inPlace'});
  await go('track.remove',{t:0});
  nulls(expected,await live(M.song,'master'),'automated post-FX print after source removal');
  assert.ok(D.load(O.clone(before)));
}
for(const tap of ['raw','postFx','postFader','master']){
  const expected=await live(tap==='postFx'?A.printSource(M.song,0):M.song,tap);
  await go('bounce.run',{what:'track',t:0,tap,to:'newTrack',tail:'none'});
  const id=M.song.tracks[1]?.clips?.[0]?.media;
  assert.ok(id!==undefined);
  nulls(expected,await pcm(id),tap);
  D.undo();assert.deepEqual(M.song,before);
}
{
  const expected=await live(M.song,'master',true);
  await go('track.bounceInPlace',{t:0});
  nulls(expected,await live(M.song,'master',true),'in place');
  const saved=JSON.parse(JSON.stringify(M.song));
  assert.ok(D.load(saved),D.errors.join());
  await spl('bounce.unbounce track=1');
  assert.deepEqual(M.song,before);
}
await spl('bounce.run what="selection" track=0 from=1 end=5 tap="postFx" sends=false tail="auto" maxTail=1 to="inPlace"');
assert.equal(M.song.tracks[1]?.clips?.[0]?.at,1);
await go('bounce.unbounce',{t:1});
assert.deepEqual(M.song,before);
await spl('clip.set clip=0 set={lock:1,mode:"FULL",pitch:5,formantKeep:1,formant:-0.5,loops:2,loopXfade:480}');
assert.equal(M.song.tracks[0]?.clips?.[0]?.pitch,5);D.undo();
await spl('bounce.run what="clip" track=0 clip=0 tap="raw" tail="none" to="inPlace"');
assert.ok(H.L.mediaOf(M.song).includes(media));
await go('bounce.unbounce',{t:0});
assert.deepEqual(M.song,before);
// A copy of a bounced track is a track of its own: it is heard, it can be bounced, and to unbounce the other leaves it alone.
{
  await go('track.bounceInPlace',{t:0});
  await go('track.duplicate',{t:0});
  assert.deepEqual([M.song.tracks[1]?.bounce,M.song.tracks[1]?.mute||0],[undefined,before.tracks[0]?.mute||0]);
  await go('track.bounceInPlace',{t:1});
  await go('bounce.unbounce',{t:0});
  assert.ok(M.song.tracks[1]?.bounce,'the copy keeps its own bounce');
  while(JSON.stringify(M.song)!==JSON.stringify(before) && D.undo()!==false);
  assert.deepEqual(M.song,before);
}
// Exercise the worker's real message handler and private engine without a sound device.
{
  const context=vm.createContext({console,performance,TextEncoder,TextDecoder,URL,Blob,atob,btoa,
    setTimeout,clearTimeout,WebAssembly,crypto,addEventListener(){},S88Engine:g.S88Engine});
  context['self']=context['globalThis']=context;
  const importScripts=(/** @type {string[]} */ ...names)=>{
    for(const name of names)if(!name.startsWith('s88engine'))
      vm.runInContext(readFileSync(new URL('../ui/'+name,import.meta.url),'utf8'),context,{filename:name});
  };
  context['importScripts']=importScripts;
  importScripts('export-worker.js');
  const program=await WebAssembly.compile(readFileSync(resolve(process.env.S88_ENGINE_DIR || process.env.ENGINE||'ui','s88engine.wasm')));
  const offline=A.renderOffline;
  A.renderOffline=async job=>{
    /** @type {{ done?: unknown; error?: string } | undefined} */
    let result;
    context['postMessage']=(/** @type {{ progress?: number; done?: unknown; error?: string }} */ d)=>{if(!('progress' in d))result=d;};
    const onmessage=context['onmessage'];
    /** @param {unknown} v @returns {v is (e: object) => Promise<void>} */
    const isHandler = v => typeof v === 'function';
    assert.ok(isHandler(onmessage));
    await onmessage({data:{roms:{program},job}});
    assert.ok(result?.done,result?.error);
    return result.done;
  };
  try {
    const expected=await live(M.song,'postFader');
    await spl('bounce.run what="selection" track=0 from=1 end=5 tap="postFader" to="newTrack" tail="none"');
    const id=M.song.tracks[1]?.clips?.[0]?.media;
    assert.ok(id!==undefined);
    nulls(expected.slice(12000,60000),await pcm(id),'worker selection');
    assert.ok(D.undo());
  } finally {A.renderOffline=offline;}
}
{
  const hits=Float32Array.from({length:rate*8*2},(_,k)=>{
    const frame=(k>>1)%12000;
    return frame<600?.6*Math.cos(.05*frame)*Math.exp(-frame/160):0;
  });
  const id=await M.call('audioPut',0,{rate,name:'Break'},Buffer.from(hits.buffer).toString('base64'));
  await M.refreshTakes();
  H.write(s=>{const tr0=s.tracks[0], s0=s.sections[0]; if(tr0) tr0.clips=[{media:id,at:0,lock:0}]; if(s0) s0.bars=4;});
  await spl('clip.detect track=0 clip=0 what="all"');
  assert.ok((M.song.tracks[0]?.clips?.[0]?.hits?.length??0)>=30);
  await spl('clip.fit track=0 clip=0 bpm=here.detected.bpm down=here.detected.down');
  assert.ok(M.song.tracks[0]?.clips?.[0]?.lock);
  assert.ok(D.load(O.clone(before)));
}
// Four passes, comp, flatten, reopen with new media ids and restore the lanes.
{
  H.write(s=>{const tr0=s.tracks[0]; if(tr0) tr0.clips=[{media,at:0,lock:0,passes:[12000,24000,36000]}];});
  await spl('comp.make track=0 clip=0 length=2 name="Lead"');
  const id='here.comps[0][0]';
  await spl('comp.set track=0 id='+id+' fade=15');
  for(const [i,lane] of [1,3,2,1].entries())
    await spl('comp.choose track=0 id='+id+' lane='+lane+' from='+i/2+' to='+(i+1)/2);
  const source=O.clone(M.song), expected=await live(M.song,'raw');
  await spl('comp.flatten track=0 id='+id);
  const flat=M.song.tracks[0]?.clips?.[0]?.media;
  assert.ok(flat!==undefined);
  nulls(expected.slice(0,24000),await pcm(flat),'comp');
  assert.equal(M.song.tracks[0]?.comps?.length,0);
  const moved=H.L.remapMedia(O.clone(M.song),{[media]:477,[flat]:488});
  assert.equal(moved.tracks[0]?.bounce?.media,488);
  assert.equal(moved.tracks[0]?.bounce?.comps?.[0]?.lanes[0]?.media,477);
  const saved=JSON.stringify(M.song);
  assert.ok(D.load(JSON.parse(saved)),D.errors.join());
  await spl('bounce.unbounce track=0');
  assert.deepEqual(M.song,source);
  H.write(s=>Object.assign(s,O.clone(before)));
}
// The design's fit, grid, vocal tuning and print jobs, in public SPL names.
await spl('clip.fit track=0 clip=0 bpm=110 down=0 hits=[0,6560,12980,19340]');
await spl('clip.set track=0 clip=0 set={lock:1,mode:"BEATS"}');
await spl('clip.straighten track=0 clip=0 grid=1 amount=75');
assert.ok(M.song.tracks[0]?.clips?.[0]?.marks?.length);
H.write(s=>Object.assign(s,O.clone(before)));
await spl('sung.snap track=0 clip=0 notes="all" to="scale" amount=85 drift=40');
await spl('sung.set track=0 clip=0 notes="all" vibrato=75 throat=0');
await spl('sung.harmony track=0 clip=0 by=2 name="High"');
assert.equal(M.song.tracks.length,2);
assert.ok(D.load(O.clone(before)));
await spl('clip.consolidate track=0 from=0 end=16 name="Voice print"');
await spl('bounce.unbounce track=0');
assert.deepEqual(M.song,before);
assert.match(C.whyNot('clip.split',{t:0,k:0,at:120}),/inside/);
assert.match(C.whyNot('clip.crossfade',{t:0,k:0}),/two clips/);
assert.match(C.whyNot('bounce.run',{t:0,tail:'fixed'}),/seconds/);
await spl('track.capture track=0 bar=0');
assert.equal(M.song.tracks.length,2);
assert.ok(D.undo());assert.deepEqual(M.song,before);
{
  const other=M.newTrack(1,{mode:4,patch:M.patch({filter:0}),level:60,clips:[{media,at:2,lock:0}]});
  H.write(s=>{
    s.tracks.push(other);
    s.scenes.forEach(x=>x.pats.push(0));
    s.buses=[{name:'Vocals',level:88,inserts:[M.insert({type:'LIMITLAB',mix:100})]},
      {name:'Echo',level:52,inserts:[M.insert({type:'DELAYLAB',mix:70}),M.insert({type:'VERBLAB',mix:65})]}];
    if(s.tracks[0]) Object.assign(s.tracks[0],{out:1,sends:[0,60]});
    Object.assign(s,{automation:[{id:'a1',target:{track:0,param:'level'},on:1,points:[{bar:0,val:.5},{bar:.5,val:.75}]}]});
  });
  assert.ok(D.load(O.clone(M.song)),D.errors.join());
  const mix=O.clone(M.song);
  const expected=await live(M.song,'master');
  await spl('bounce.run what="song" tap="master" to="newTrack" tail="none"');
  const lastMedia=M.song.tracks.at(-1)?.clips?.[0]?.media;
  assert.ok(lastMedia!==undefined);
  nulls(expected,await pcm(lastMedia),'two tracks, automation, bus and returns');
  assert.ok(D.undo());
  await spl('bounce.run what="track" track=0 to="inPlace" tail="none"');
  nulls(expected,await live(M.song,'master'),'mixer replay');
  await spl('bounce.unbounce track=1');
  assert.deepEqual(M.song,mix);
  assert.ok(D.load(O.clone(before)));
}
for(const format of ['16','24','32f']){
  await spl('bounce.run what="song" tap="master" tail="fixed" seconds=0.25 to="file" format="'+format+'"');
  assert.ok(H.saved.exported);
  const bytes=Buffer.from(H.saved.exported.base64,'base64');
  assert.equal(bytes.readUInt16LE(34),parseInt(format));
  assert.equal(bytes.readUInt32LE(bytes.indexOf('data')+4),2.25*rate*2*parseInt(format)/8);
}
await spl('bounce.run what="song" to="file" tail="none" stems=true format="24"');
assert.ok(H.saved.exported);
assert.equal(Buffer.from(H.saved.exported.base64,'base64').toString('ascii',0,2),'PK');
const exported=await go('song.export',{mix:true,tail:0,format:'16'});
assert.equal(exported && typeof exported==='object' && 'error' in exported ? exported.error : undefined,undefined);
assert.equal(Buffer.from(H.saved.exported.base64,'base64').toString('ascii',0,4),'RIFF');
await spl('sample.resample from=0 end=4');
assert.equal(M.samples.at(-1)?.data.length,24000);
await go('bus.add');
await go('track.out',{t:0,value:1});
await spl('bounce.run what="group" bus=0 from=0 end=4 tap="postFx" sends=true tail="wrap" maxTail=1 to="sampler" name="Drum bus"');
const sample=M.samples.at(-1);
assert.ok(sample && sample.user && sample.data.length===24000 && Math.max(...sample.data)>.01);
assert.equal(sample.data[0],sample.data.at(-1));
await spl('sample.chop how="8 PARTS"');
assert.equal(sample.slices?.length,8);
// Regression cases with a steady, asymmetric stereo signal. A zero seam
// or a fold to mono cannot pass just because the source crosses zero.
{
  const hold=Float32Array.from({length:2*rate},(_,i)=>i%2?-.17:.43);
  const id=await M.call('audioPut',0,{rate,name:'Stereo'},Buffer.from(hold.buffer).toString('base64'));
  await M.refreshTakes();
  const clip={media:id,at:0,lock:0};
  H.write(s=>{
    s.tracks=[M.newTrack(0,{mode:4,patch:M.patch({filter:0}),level:80,clips:[clip]})];
    Object.assign(s,{tempo:[{bar:1,bpm:150}]});
    const s0=s.sections[0]; if(s0) s0.bars=2;
  });
  await spl('bounce.run what="clip" track=0 clip=0 tap="raw" tail="wrap" maxTail=1 to="sampler"');
  const sWrap=M.samples.at(-1);
  assert.ok(sWrap);
  assert.equal(sWrap.loop,0);
  assert.equal(sWrap.loopEnd,rate);
  assert.ok((sWrap.data[0]??0)>.3&&(sWrap.data.at(-1)??0)>.3&&(sWrap.right[0]??0)<-.1&&(sWrap.right.at(-1)??0)<-.1);
  await spl('sample.chop how="8 PARTS"');
  assert.ok(D.load(O.clone(M.song)));
  const source=M.song;
  await spl('sample.toKit');
  assert.equal(M.song.tracks[0]?.kit?.[7]?.ops[0]?.slice,7);
  assert.ok(D.undo());assert.deepEqual(M.song,source);
  const expect=await live(M.song,'master');
  await spl('bounce.run what="selection" track=0 from=1 end=4 tap="postFx" to="inPlace"');
  assert.equal(!!M.song.tracks[0]?.mute,false);
  assert.equal(M.takes.find(x=>x.id===M.song.tracks[1]?.clips?.[0]?.media)?.frames,18000);
  nulls(expect,await live(M.song,'master'),'only selected frames replaced');
  await go('track.remove',{t:0});
  assert.equal(C.when('bounce.unbounce',{t:0}),false);
  assert.equal(M.song.tracks.length,1);
  assert.ok(D.load(O.clone(source)));
  assert.match(C.whyNot('bounce.run',{t:0,tap:'postFx',sends:true}),/After fader/);
  H.write(s=>{
    if(s.tracks[0]) Object.assign(s.tracks[0],{out:1});
    s.buses=[{name:'Voices',level:65,pan:30,out:0,inserts:[M.insert({type:'FUZZLAB',mix:70})]}];
  });
  const group=await live(M.song,'master');
  await spl('bounce.run what="group" bus=0 tap="postFx" sends=false tail="none" to="inPlace"');
  nulls(group,await live(M.song,'master'),'group level and pan');
  assert.ok(D.undo());
  H.write(s=>{
    s.tracks.push(M.newTrack(1,{mode:4,clips:[clip]}));
    s.scenes.forEach(x=>x.pats.push(0));
    if(s.tracks[0]) Object.assign(s.tracks[0],{inserts:[M.insert({type:'FREQLAB',key:1})]});
  });
  const print=A.printTake;
  /** @type {ParityTrack | undefined} */
  let key;
  A.printTake=async s=>{key=s.tracks[1];return true;};
  try {
    await go('bounce.run',{t:0,tap:'master',sends:true,to:'file'});
    assert.ok(key);
    assert.equal(key.level,0);assert.deepEqual(key.sends,[]);assert.ok(!key.mute);
  } finally {A.printTake=print;}
  assert.ok(D.load(O.clone(before)));
}
// Stop an export during transfer, before a worker can start.
{
  const carry=M.audioOut, render=A.renderOffline, abort=new AbortController(), was=M.song;
  let started=false;
  M.audioOut=async ids=>{abort.abort();return carry(ids);};
  A.renderOffline=async()=>{started=true;};
  A.printRules.watch=()=>({signal:abort.signal,progress(){}});
  try {
    assert.equal(await C.exec('bounce.run',{t:0}),false);
    assert.equal(M.song,was);assert.ok(abort.signal.aborted&&!started);
  } finally {M.audioOut=carry;A.renderOffline=render;delete A.printRules.watch;}
}
// The native surface uses the host file picker for a WAV, including its
// requested extension. The test host records the actual file arguments.
{
  const native=g.S88L.exportFile, plugin=M.plugin;
  let name='';
  g.S88L.exportFile=async(file,bytes)=>{
    name=file;
    assert.equal(Buffer.from(bytes).toString('ascii',0,4),'RIFF');
    return {ok:true};
  };
  try {
    M.plugin=true;
    await go('bounce.run',{t:0,to:'file',tail:'none'});
    assert.match(name,/\.wav$/i);
    const source=readFileSync(new URL('../src/stellate88/Plugin.cpp',import.meta.url),'utf8');
    const picker=source.slice(source.indexOf('if (cmd == "exportFile")'),source.indexOf('if (cmd == "importFile")'));
    assert.match(picker,/withFileExtension\(ext\)/);
    assert.doesNotMatch(picker,/withFileExtension\("png"\)/);
  } finally {M.plugin=plugin;g.S88L.exportFile=native;}
}
// Interrupt specifically during the per-track through-master render.
{
  const eng=await H.offlineEngine(rate), send=eng.call.bind(eng);
  let plays=0,stopped=false;
  eng.call=(cmd,...args)=>{if(cmd==='play') plays++;return send(cmd,...args);};
  const job=g.S88ExportPage.plan(M.song,{rate,tail:0,stems:true,stemsThroughMaster:true});
  job.media=await M.audioOut(H.L.mediaOf(M.song));
  const result=await X.render(eng,job,{rest:async()=>{if(plays===2) stopped=true;},stopped:()=>stopped});
  assert.equal(result,null);assert.equal(plays,2);
}
// Editing the level during printing is an independent undo step and
// the post-effect print inherits the new fader when it lands.
{
  /** @type {() => void} */
  let release=()=>{};
  /** @type {Promise<void>} */
  const ready=new Promise(resolve=>{release=resolve;});
  const render=A.renderOffline;
  A.renderOffline=async job=>{await ready;return render(job);};
  try {
    const running=C.exec('bounce.run',{t:0,to:'inPlace',tail:'none'});
    assert.ok(D.dispatch([O.set(['tracks',0,'level'],67)],{label:'Fader'}));
    const edited=M.song;
    release();
    assert.ok(await running);
    assert.equal(M.song.tracks[1]?.level,67);
    assert.ok(D.undo());assert.deepEqual(M.song,edited);
    assert.ok(D.undo());
  } finally {A.renderOffline=render;}
}
// The instrument keeps sounding through the cut, including its release.
// Another active instrument shares the voice allocator during the print.
{
  H.write(s=>{
    const patterns=[{name:'Held',len:16,notes:[M.note({s:0,n:55,l:13,v:108})]}];
    const patch=M.patch({filter:0,ops:[M.op({type:'OSC',level:65,env:{a:5,d:100,s:100,r:110}})]});
    s.tracks=[M.newTrack(0,{patterns,patch,inserts:[M.insert({type:'FUZZLAB',mix:40})]}),
      M.newTrack(1,{patterns,patch,level:0})];
    s.scenes.forEach(x=>x.pats=[0,0]);
  });
  const expect=await live(M.song,'master');
  await go('bounce.run',{t:0,what:'selection',from:2,end:9,to:'inPlace',tap:'postFx'});
  nulls(expect,await live(M.song,'master'),'sustained instrument across both boundaries');
  assert.ok(D.undo());
  assert.ok(D.load(O.clone(before)));
}
// Cancel after progress, with an independent edit already in the document.
{
  const render=A.renderOffline, abort=new AbortController();
  /** @type {number[]} */
  const ticks=[];
  const original=M.song, count=D.history.length;
  A.printRules.watch=()=>({signal:abort.signal,progress:p=>ticks.push(p)});
  A.renderOffline=async(_job,io,signal)=>{
    io?.progress(.5);
    D.dispatch([O.set(['tracks',0,'level'],56)],{label:'Fader'});
    abort.abort();
    assert.ok(signal?.aborted);
    return new Blob([data]);
  };
  try {
    assert.equal(await C.exec('bounce.run',{t:0,to:'inPlace'}),false);
    assert.ok(ticks.some(p=>p>0&&p<1));
    assert.equal(D.history.length,count+1);
    assert.equal(M.song.tracks[0]?.level,56);
    assert.ok(D.undo());
    assert.deepEqual(M.song,original);
  } finally {A.renderOffline=render;delete A.printRules.watch;}
}
// Exercise the real page / bank transport past the size of a WASM JSON
// reply. A partial last block, stereo polarity and the common peak matter.
{
  const frames=rate*61+17, pcmBuf=new Float32Array(frames*2), render=A.renderOffline;
  for(let i=0;i<frames;i++) {pcmBuf[2*i]=.2;pcmBuf[2*i+1]=-.1;}
  pcmBuf[pcmBuf.length-1]=-.8;
  A.renderOffline=async()=>new Blob([pcmBuf]);
  try {
    const out=await A.printTake(M.song,0,1,2,{sampler:true,wrap:true,rate,name:'Long stereo'});
    assert.ok(typeof out==='object' && out!==null && 'sample' in out);
    const s=M.samples[out.sample];
    assert.ok(s);
    assert.equal(s.loopEnd,frames);
    assert.equal(s.data.length,frames);
    assert.equal(s.right.length,frames);
    for(const i of [0,32767,32768,frames-2,frames-1]) {
      assert.ok(Math.abs((s.data[i]??0)-.2375)<.0001);
      assert.ok(Math.abs((s.right[i]??0)+(i===frames-1?.95:.11875))<.0001);
    }
    console.log('Sampler stereo frames',frames,'last right',s.right.at(-1));
  } finally {A.renderOffline=render;}
}
console.log('Bounce tests passed');
