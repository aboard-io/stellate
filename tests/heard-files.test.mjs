import assert from 'node:assert/strict';
import test from 'node:test';
import { M, Doc, C } from './hosts-kit.mjs';
import { song, note, I, V, played, unfolded, e, X } from './heard-kit.mjs';
await import('../ui/export-page.js');
const { S88Score:S, S88ExportPage:P, S88MidiFile:MF, S88MusicXml:MX }=window;

async function files(s,opts={}) {
  const job=structuredClone(await P.plan(s,{mix:false,musicxml:'written',mxl:true,...opts}));
  assert.ifError(job.error);
  const out=job.musicxml==='played' ? (await X.render(e,job)).notes : X.noteFiles(job).files;
  return {job,pages:await Promise.all(out.map(f=>f.name.endsWith('.mid') ? MF.read(f.bytes) : MX.open(f.bytes,f.name)))};
}
const inv={...I,inv:1};
async function pitches(s) {
  const actual=played(s), {job,pages}=await files(s,{midi:'written'});
  for (const page of pages) assert.deepEqual(page.parts[0].notes.map(x=>x.n),actual.map(x=>x[2]));
  for (const preserveRepeats of [false,true])
    assert.deepEqual(unfolded(S.fromSong(s,{grown:job.grown,preserveRepeats})),actual);
}
for (const c of [1,2,3]) test('inversion with counting condition '+c,()=>pitches(song({
  chords:[inv],bars:1,repeat:c+2,notes:[note(60),note(64),note(67,0,{c})]
})));
test('leftover key after shortening a pattern',()=>pitches(song({
  chords:[inv],notes:[note(60),note(64),note(67,16)]
})));
function life(opts,cells,extra={}) {
  const s=song({chords:[inv],notes:[],...opts});
  s.tracks[0].patterns[0].subs=[{type:'LIFE',s:0,len:16,lo:60,hi:72,sel:0,vars:[{rep:1,notes:[]}],
    life:{rule:'B3/S23',keys:'ALL',cells,...extra}}];
  return s;
}
test('inversion of LIFE notes',()=>pitches(life({chords:[inv,{...V,bass:'B'}]},[1,1025,1793],{every:2})));
test('a changing LIFE generation opens an otherwise identical repeat',async()=>{
  const s=life({bars:1,repeat:2},[257,513,769]);
  assert.deepEqual(unfolded(S.fromSong(s,{preserveRepeats:true})),played(s));
  await pitches(s);
});
test('a generated bass can carry a single turned root',()=>pitches(life({bars:1,track:{role:'BASS'}},[1])));
test('pen durations survive the engine copy',async()=>{
  const notes=[0,1,2,3].map(i=>note(60+i,14+Math.floor(i*.6),{ink:1,o:i*60%100,l:1}));
  const s=song({bars:1,notes,track:{chalk:{how:'keys',strokes:[]}}});
  const {pages}=await files(s);
  const times=p=>p.parts[0].notes.map(n=>[n.t,n.d]);
  for (const page of pages) assert.deepEqual(times(page),times(S.fromSong(s,{preserveRepeats:true})));
});
for (const [musicxml,from] of [['written',1],['written',3],['played',1]]) test(musicxml+' meter and key from bar '+from,async()=>{
  Doc.load(song({bars:4}));
  assert(await C.exec('notation.repeat.set',{fromBar:0,toBar:1,times:2}));
  assert(await C.exec('notation.attr.set',{bar:2,num:3,den:4,fifths:2}));
  const range=musicxml==='written'?{range:'bars',from,to:5}:{};
  const {pages}=await files(M.song,{musicxml,...range});
  for (const page of pages) {
    const t=16-(from-1)*4;
    assert.deepEqual(page.meters.map(x=>[x.t,x.num]),[[0,4],[t,3]]);
    assert.deepEqual(page.keys.map(x=>[x.t,x.fifths]),[[0,0],[t,2]]);
  }
});
test('a cut inside a three-beat measure keeps the following downbeat',async()=>{
  const s=song({bars:4,notes:[0,4,8,12].map(i=>note(60,i)),
    score:{bars:[{barIndex:1,num:3,den:4},{barIndex:3,num:4,den:4,fifths:-1}]}});
  const {pages}=await files(s,{range:'bars',from:3,to:4});
  for (const page of pages) {
    assert.deepEqual(page.meters.map(m=>[m.t,m.num]),[[0,3],[2,4]]);
    assert.deepEqual(page.keys.map(m=>[m.t,m.fifths]),[[0,0],[2,-1]]);
  }
});
test('LIFE uses the track division when counting turns',()=>pitches(life({bars:1,track:{div:2}},[257,513,769])));
test('LIFE keeps a FREE clock through a scene change',()=>pitches(life({track:{clock:'FREE'},
  sections:[{scene:'a',bars:1},{scene:'a',bars:1}]},[257,513,769])));
test('a signature inside a varying repeat resets on return',async()=>{
  const repeats=[{fromBar:0,toBar:1,times:2}];
  const s=song({bars:4,chords:[I,V,inv,V],score:{repeats,playMap:S.resolveRepeats(2,repeats),
    bars:[{barIndex:1,num:3,den:4,fifths:2}]}});
  const {pages}=await files(s,{range:'bars',from:1,to:3});
  for (const page of pages) {
    assert.deepEqual(page.meters.map(x=>[x.t,x.num]),[[0,4],[4,3],[7,4],[11,3]]);
    assert.deepEqual(page.keys.map(x=>[x.t,x.fifths]),[[0,0],[4,2],[7,0],[11,2]]);
  }
});
