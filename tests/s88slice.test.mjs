// Commands, script, saved model and sound share the same take.
import assert from 'node:assert/strict';
import headless from './headless.js';
const H=headless.boot();
await H.ready;
const {S88:M,S88Doc:D,S88App:A,S88C:C,S88Ops:O,S88Export:X}=globalThis;
const rate=48000;
const input=Float32Array.from({length:2*rate},(_,i)=>{
  const n=(i>>1)%12000;
  return Math.exp(-n/900)*Math.cos(.037*n)*(i%2?-.25:.5);
});
await import('../ui/kit/wave-view.js');
const view=new window.S88WaveView({frames:rate,read:async()=>input});
await view.load(0,true);
assert.deepEqual(view.peaks.get(0).map(b=>b.length),[3000,376,48]);
assert.deepEqual([view.sample(0),view.sample(0,1)],[.5,-.25]);
assert.equal(await view.crossing(40,15),43);
const media=await M.call('audioPut',0,{rate,name:'Four'},Buffer.from(input.buffer).toString('base64'));
await M.refreshTakes();
const fixture=O.clone(M.song);
fixture.bpm=120;
fixture.swing=50;
fixture.sections=[{scene:fixture.scenes[0].id,bars:1}];
fixture.tracks=[M.newTrack(0,{mode:4,clips:[{media,at:0,lock:0}]})];
fixture.scenes.forEach(s=>s.pats=[0]);
assert.ok(D.load(fixture),JSON.stringify(D.errors));
const first=()=>M.song.tracks[0].clips[0];
async function script(text) {
  const r=await A.splRun(text);
  assert.ok(r.ok,JSON.stringify([text.slice(-120),r.error,r.line,D.errors,H.errors]));
}
async function trial(text,verify) {
  const before=M.song, n=D.history.length;
  await script('clip.'+text+' track=0 clip=0');
  await verify(first(),M.song.tracks.at(-1));
  assert.equal(D.history.length,n+1,text);
  assert.ok(D.undo());
  assert.deepEqual(M.song,before);
  console.log('ok',text);
}
assert.ok(D.load({...fixture,bpm:90}));
await trial('mark frame=24000 anchor=true',c=>assert.deepEqual(c.marks,[[0,0],[24000,3],[48000,6]]));
assert.ok(D.load(fixture));
assert.match(C.whyNot('clip.range',{t:0,k:0,action:'paste',from:0}),/Copy/);
assert.match(C.whyNot('clip.slice',{t:0,k:0,points:[15,13]}),/ordered/);
assert.match(C.whyNot('clip.gainEnv',{t:0,k:0,points:[[0,30]]}),/gain/);
await script('clip.range track=0 clip=0 action="copy" from=12000 end=24000');
await trial('range action="paste" from=12000',(_,t)=>assert.deepEqual(t.clips.map(c=>c.len),[12000,12000,36000]));
for(const action of ['trim','cut','silence','reverse','ripple']) {
  await trial('range action="'+action+'" from=12000 end=24000',(c,t)=>{
    const middle=t.clips[1];
    if(action==='trim') assert.deepEqual([c.from,c.len,c.at],[12000,12000,2]);
    if(action==='cut'||action==='ripple') assert.equal(middle.at,action==='cut'?4:2);
    if(action==='silence'||action==='reverse') assert.equal(middle[action==='reverse'?'rev':'mute'],1);
  });
}
await trial('gainEnv points=[[0,0],[24000,-9]]',c=>assert.equal(c.gainEnv[1][1],-9));
await trial('normalize mode="peak" target=-1',c=>assert.ok(Math.abs(c.gain-5.0206)<.01,c.gain));
await trial('normalize mode="LUFS" target=-14',c=>assert.ok(Number.isFinite(c.gain)));
await trial('slice by="transients" sensitivity=70',c=>assert.ok(c.slices.length>=3));
await trial('slice by="grid" grid=2',c=>assert.deepEqual(c.slices,[12000,24000,36000]));
await trial('slice by="grid" grid=2 to="clips"',(_,t)=>assert.deepEqual(t.clips.map(c=>c.at),[0,2,4,6]));
await trial('slice points=[11760,24120] to="groove"',(_,t)=>{
  assert.ok(t.mute);
  assert.ok(Math.abs(t.patterns[0].notes[1].o+4)<.001);
});
async function playKit(t) {
  const eng=await H.offlineEngine(rate);
  const song=JSON.parse(M.songForEngine(M.song));
  const sample=M.samples.at(-1);
  const pair=Float32Array.from({length:2*sample.data.length},(_,i)=>(i%2?sample.right:sample.data)[i>>1]);
  X.load(eng,{song,media:await M.audioOut([media]),samples:[{rate,name:sample.name,channels:2,pcm:Buffer.from(pair.buffer).toString('base64')}]});
  eng.openStems(true);
  eng.call('transport',{mode:'SONG',rec:false,metro:false});
  eng.call('play',16,false);
  let xx=0,xy=0,yy=0;
  for(let i=0;i<rate;i+=128) {
    eng.process(128);
    const [l,r]=eng.stem(t,128);
    for(let j=0;j<128;j++) for(let ch=0;ch<2;ch++) {
      const x=input[(i+j)*2+ch],y=(ch?r:l)[j];
      xx+=x*x;xy+=x*y;yy+=y*y;
    }
  }
  const correlation=xy/Math.sqrt(xx*yy);
  console.log('Stereo break correlation',correlation);
  assert.ok(correlation>.98);
}
await trial('slice by="grid" grid=2 to="kit"',async(_,t)=>{
  assert.equal(t.kit[3].ops[0].slice,3);
  assert.ok(M.samples.at(-1).right[0]<0);
  await playKit(1);
});
await trial('slice by="grid" grid=2 to="sampler"',(_,t)=>{
  assert.equal(t.patch.ops[0].slice,-2);
  assert.deepEqual(t.patterns[0].notes.map(n=>n.n),[60,61,62,63]);
});
await script(`clip.set track=0 clip=0 set={fadeIn:600,curveIn:0.5,pitch:3,formant:-2}
clip.mark track=0 clip=0 frame=12000 anchor=true
clip.markMove track=0 clip=0 marker=1 at=2.5
clip.gainEnv track=0 clip=0 points=[[0,0],[3000,-4]]
clip.slice track=0 clip=0 points=[1000,23000]`);
const edited=O.clone(first());
assert.equal(edited.marks[1][1],2.5);
const written=globalThis.S88SongSpl.write(M.song);
await script(written);
assert.deepEqual(first(),edited);
const actual=Buffer.from(await M.call('audioPcm',media),'base64');
assert.deepEqual(actual,Buffer.from(input.buffer));
console.log('Clip SPL round trip and original take match');
await script('track.add mode=4');
await trial('transfer dest=1 at=12',(_,t)=>{
  assert.equal(M.song.tracks[0].clips.length,0);
  assert.equal(t.clips[0].at,12);
  assert.equal(t.clips[0].media,media);
});
assert.ok(D.undo());
assert.ok(D.load(fixture));
await script('clip.slice track=0 clip=0 by="grid" grid=2 to="kit"');
const track=M.song.tracks[1];
await script(globalThis.S88SongSpl.write(M.song));
assert.deepEqual(M.song.tracks[1].kit.map(p=>p.ops[0].slice),track.kit.map(p=>p.ops[0].slice));
const file=await H.L.songPNG('Beat');
const reopened=await H.L.songFromPNG(file);
const sample=M.samples[reopened.tracks[1].kit[0].ops[0].sample];
assert.ok(sample.data[0]>.5&&sample.right[0]<-.2);
console.log('Kit script and embedded stereo song file match');
