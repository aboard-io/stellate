// Commands, script, saved model and sound share the same take.
import assert from 'node:assert/strict';
import headless from './headless.js';
/**
 * @typedef {{ media: number; at: number; from?: number; len?: number; lock?: number; rev?: number; mute?: number; gain?: number; marks?: number[][]; gainEnv?: number[][]; slices?: number[] }} SliceClip
 * @typedef {{ s: number; n: number; o?: number }} SliceNote
 * @typedef {{ ops: { slice: number; sample: number }[] }} SlicePatch
 * @typedef {{ mode?: number; mute?: number; clips?: SliceClip[]; patterns: { notes: SliceNote[] }[]; kit?: SlicePatch[]; patch?: SlicePatch }} SliceTrack
 * @typedef {{ bpm: number; swing?: number; tracks: SliceTrack[]; scenes: { id: string; pats: number[] }[]; sections: { scene: string; bars: number }[] }} SliceSong
 * @typedef {{ name: string; data: Float32Array; right: Float32Array }} StereoSample
 * @typedef {{
 *   S88: {
 *     song: SliceSong;
 *     samples: StereoSample[];
 *     call(cmd: string, ...args: unknown[]): Promise<number | string>;
 *     refreshTakes(): Promise<void>;
 *     newTrack(i: number, opts: object): SliceTrack;
 *     songForEngine(s: SliceSong): string;
 *     audioOut(ids: number[]): Promise<unknown[]>;
 *   };
 *   S88Doc: { load(s: SliceSong): boolean; undo(): boolean; history: unknown[]; errors: string[] };
 *   S88App: { splRun(text: string): Promise<{ ok: boolean; error?: unknown; line?: number }> };
 *   S88C: { whyNot(id: string, args: object): string };
 *   S88Ops: { clone<T>(x: T): T };
 *   S88Export: { load(eng: OfflineEngine, job: object): void };
 *   S88SongSpl: { write(s: SliceSong): string };
 * }} SliceGlobals
 * @typedef {{ new (source: { frames: number; read(): Promise<Float32Array> }): { peaks: Map<number, Int8Array[]>; load(k: number, detail: boolean): Promise<void>; sample(f: number, ch?: number): number; crossing(f: number, r: number): Promise<number> } }} SliceWaveCtor
 */
/** @param {unknown} v @returns {v is SliceGlobals} */
function isSliceGlobals(v) {
  return typeof v === 'object' && v !== null && 'S88' in v && 'S88Doc' in v && 'S88App' in v && 'S88C' in v && 'S88Ops' in v && 'S88Export' in v && 'S88SongSpl' in v;
}
/** @param {unknown} v @returns {v is SliceWaveCtor} */
function isSliceWaveCtor(v) { return typeof v === 'function'; }
const H=headless.boot();
await H.ready;
/** @type {unknown} */
const g=globalThis;
assert.ok(isSliceGlobals(g));
const {S88:M,S88Doc:D,S88App:A,S88C:C,S88Ops:O,S88Export:X}=g;
const rate=48000;
const input=Float32Array.from({length:2*rate},(_,i)=>{
  const n=(i>>1)%12000;
  return Math.exp(-n/900)*Math.cos(.037*n)*(i%2?-.25:.5);
});
await import('../ui/kit/wave-view.js');
const WaveView=Reflect.get(window,'S88WaveView');
assert.ok(isSliceWaveCtor(WaveView));
const view=new WaveView({frames:rate,read:async()=>input});
await view.load(0,true);
const peaks0=view.peaks.get(0);
assert.ok(peaks0);
assert.deepEqual(peaks0.map(b=>b.length),[3000,376,48]);
assert.deepEqual([view.sample(0),view.sample(0,1)],[.5,-.25]);
assert.equal(await view.crossing(40,15),43);
const mediaRaw=await M.call('audioPut',0,{rate,name:'Four'},Buffer.from(input.buffer).toString('base64'));
if(typeof mediaRaw!=='number') throw Error('expected media id');
const media=mediaRaw;
await M.refreshTakes();
const fixture=O.clone(M.song);
fixture.bpm=120;
fixture.swing=50;
const scene0=fixture.scenes[0];
assert.ok(scene0);
fixture.sections=[{scene:scene0.id,bars:1}];
fixture.tracks=[M.newTrack(0,{mode:4,clips:[{media,at:0,lock:0}]})];
fixture.scenes.forEach(s=>s.pats=[0]);
assert.ok(D.load(fixture),JSON.stringify(D.errors));
const first=()=>M.song.tracks[0]?.clips?.[0];
/** @param {string} text */
async function script(text) {
  const r=await A.splRun(text);
  assert.ok(r.ok,JSON.stringify([text.slice(-120),r.error,r.line,D.errors,H.errors]));
}
/** @param {string} text @param {(c: SliceClip | undefined, t: SliceTrack) => void | Promise<void>} verify */
async function trial(text,verify) {
  const before=M.song, n=D.history.length;
  await script('clip.'+text+' track=0 clip=0');
  const last=M.song.tracks.at(-1);
  assert.ok(last);
  await verify(first(),last);
  assert.equal(D.history.length,n+1,text);
  assert.ok(D.undo());
  assert.deepEqual(M.song,before);
  console.log('ok',text);
}
assert.ok(D.load({...fixture,bpm:90}));
await trial('mark frame=24000 anchor=true',c=>assert.deepEqual(c?.marks,[[0,0],[24000,3],[48000,6]]));
assert.ok(D.load(fixture));
assert.match(C.whyNot('clip.range',{t:0,k:0,action:'paste',from:0}),/Copy/);
assert.match(C.whyNot('clip.slice',{t:0,k:0,points:[15,13]}),/ordered/);
assert.match(C.whyNot('clip.gainEnv',{t:0,k:0,points:[[0,30]]}),/gain/);
await script('clip.range track=0 clip=0 action="copy" from=12000 end=24000');
await trial('range action="paste" from=12000',(_,t)=>assert.deepEqual((t.clips||[]).map(c=>c.len),[12000,12000,36000]));
for(const action of ['trim','cut','silence','reverse','ripple']) {
  await trial('range action="'+action+'" from=12000 end=24000',(c,t)=>{
    const middle=t.clips?.[1];
    if(action==='trim') assert.deepEqual([c?.from,c?.len,c?.at],[12000,12000,2]);
    if(action==='cut'||action==='ripple') { assert.ok(middle); assert.equal(middle.at,action==='cut'?4:2); }
    if(action==='silence'||action==='reverse') { assert.ok(middle); assert.equal(middle[action==='reverse'?'rev':'mute'],1); }
  });
}
await trial('gainEnv points=[[0,0],[24000,-9]]',c=>assert.equal(c?.gainEnv?.[1]?.[1],-9));
await trial('normalize mode="peak" target=-1',c=>assert.ok(Math.abs((c?.gain??0)-5.0206)<.01,String(c?.gain)));
await trial('normalize mode="LUFS" target=-14',c=>assert.ok(Number.isFinite(c?.gain)));
await trial('slice by="transients" sensitivity=70',c=>assert.ok((c?.slices?.length??0)>=3));
await trial('slice by="grid" grid=2',c=>assert.deepEqual(c?.slices,[12000,24000,36000]));
await trial('slice by="grid" grid=2 to="clips"',(_,t)=>assert.deepEqual((t.clips||[]).map(c=>c.at),[0,2,4,6]));
await trial('slice points=[11760,24120] to="groove"',(_,t)=>{
  assert.ok(t.mute);
  assert.ok(Math.abs((t.patterns[0]?.notes[1]?.o??0)+4)<.001);
});
/** @param {number} t */
async function playKit(t) {
  const eng=await H.offlineEngine(rate);
  const song=JSON.parse(M.songForEngine(M.song));
  const sample=M.samples.at(-1);
  assert.ok(sample);
  const pair=Float32Array.from({length:2*sample.data.length},(_,i)=>((i%2?sample.right:sample.data)[i>>1]??0));
  X.load(eng,{song,media:await M.audioOut([media]),samples:[{rate,name:sample.name,channels:2,pcm:Buffer.from(pair.buffer).toString('base64')}]});
  eng.openStems(true);
  eng.call('transport',{mode:'SONG',rec:false,metro:false});
  eng.call('play',16,false);
  let xx=0,xy=0,yy=0;
  for(let i=0;i<rate;i+=128) {
    eng.process(128);
    const [l,r]=eng.stem(t,128);
    for(let j=0;j<128;j++) for(let ch=0;ch<2;ch++) {
      const x=input[(i+j)*2+ch]??0,y=(ch?r:l)[j]??0;
      xx+=x*x;xy+=x*y;yy+=y*y;
    }
  }
  const correlation=xy/Math.sqrt(xx*yy);
  console.log('Stereo break correlation',correlation);
  assert.ok(correlation>.98);
}
await trial('slice by="grid" grid=2 to="kit"',async(_,t)=>{
  assert.equal(t.kit?.[3]?.ops[0]?.slice,3);
  assert.ok((M.samples.at(-1)?.right[0]??0)<0);
  await playKit(1);
});
await trial('slice by="grid" grid=2 to="sampler"',(_,t)=>{
  assert.equal(t.patch?.ops[0]?.slice,-2);
  assert.deepEqual((t.patterns[0]?.notes||[]).map(n=>n.n),[60,61,62,63]);
});
await script(`clip.set track=0 clip=0 set={fadeIn:600,curveIn:0.5,pitch:3,formant:-2}
clip.mark track=0 clip=0 frame=12000 anchor=true
clip.markMove track=0 clip=0 marker=1 at=2.5
clip.gainEnv track=0 clip=0 points=[[0,0],[3000,-4]]
clip.slice track=0 clip=0 points=[1000,23000]`);
const edited=O.clone(first());
assert.ok(edited);
assert.equal(edited.marks?.[1]?.[1],2.5);
const written=g.S88SongSpl.write(M.song);
await script(written);
assert.deepEqual(first(),edited);
const pcmText=await M.call('audioPcm',media);
if(typeof pcmText!=='string') throw Error('expected base64 pcm');
const actual=Buffer.from(pcmText,'base64');
assert.deepEqual(actual,Buffer.from(input.buffer));
console.log('Clip SPL round trip and original take match');
await script('track.add mode=4');
await trial('transfer dest=1 at=12',(_,t)=>{
  assert.equal(M.song.tracks[0]?.clips?.length,0);
  assert.equal(t.clips?.[0]?.at,12);
  assert.equal(t.clips?.[0]?.media,media);
});
assert.ok(D.undo());
assert.ok(D.load(fixture));
await script('clip.slice track=0 clip=0 by="grid" grid=2 to="kit"');
const track=M.song.tracks[1];
assert.ok(track?.kit);
await script(g.S88SongSpl.write(M.song));
assert.deepEqual((M.song.tracks[1]?.kit||[]).map(p=>p.ops[0]?.slice),track.kit.map(p=>p.ops[0]?.slice));
const file=await H.L.songPNG('Beat');
const reopened=await H.L.songFromPNG(file);
/** @type {unknown} */
const tr1=reopened.tracks[1];
assert.ok(tr1 && typeof tr1==='object' && 'kit' in tr1 && Array.isArray(tr1.kit));
const sampleIdx=tr1.kit[0]?.ops?.[0]?.sample;
assert.equal(typeof sampleIdx,'number');
const sample=M.samples[sampleIdx];
assert.ok(sample && (sample.data[0]??0)>.5 && (sample.right[0]??0)<-.2);
console.log('Kit script and embedded stereo song file match');
