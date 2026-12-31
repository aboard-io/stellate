import assert from 'node:assert/strict';
import test from 'node:test';
import { M, Doc, C } from './hosts-kit.mjs';
import { song, note, I, V, played, unfolded, e, X } from './heard-kit.mjs';
await import('../ui/export-page.js');
const { S88Score:S, S88ExportPage:P, S88MidiFile:MF, S88MusicXml:MX }=window;

async function files(s,opts={}) {
  const job=structuredClone(await P.plan(s,{mix:false,musicxml:'written',mxl:true,...opts}));
  assert.ifError(job.error);
  if (job.musicxml==='played') e.call('stop');
  const out=job.musicxml==='played' ? (await X.render(e,job)).notes : X.noteFiles(job).files;
  return {job,pages:await Promise.all(out.map(f=>f.name.endsWith('.mid') ? MF.read(f.bytes) : MX.open(f.bytes,f.name)))};
}
const inv={...I,inv:1};
async function pitches(s) {
  const actual=played(s), {job,pages}=await files(s,{midi:'written'});
  // (what a strum strikes on one place of the page is in the file by voice, the upper first)
  const up=(/** @type {number[]} */ l)=>l.sort((a,b)=>a-b);
  for (const page of pages) assert.deepEqual(up(page.parts[0].notes.map(x=>x.n)),up(actual.map(x=>x[2])));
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

test('a FILL key voices the chord even when it stays silent',()=>pitches(song({
  bars:1,chords:[inv],notes:[note(60),note(64),note(67,0,{c:4})]
})));
for (const musicxml of ['written','played']) test(musicxml+' clarinet unisons in XML and MXL',async()=>{
  const s=song({bars:1,chords:[I],track:{follow:'CHORD TONES'},notes:[note(60),note(62)],
    score:{transpose:{t0:{diatonic:-1,chromatic:-2}}}});
  const want=played(s).map(x=>x[2]), {pages}=await files(s,{musicxml});
  assert.deepEqual(want,[60,60]);
  assert.equal(pages.length,2);
  for (const p of pages) assert.deepEqual(p.parts[0].notes.map(x=>x.n),want);
});
test('voices accepts unisons without grid metadata',()=>{
  const n={a:0,b:6,n:60};
  assert.equal(MX.voices([n,{...n}],{})[0][0].notes.length,2);
});
for(const type of ['LIFE','NOTES']) test(type+' across pass 64 in a repeat',async()=>{
  const s=life({bars:16,repeat:2,len:4},undefined,{seed:3,fill:40});
  const pat=s.tracks[0].patterns[0], u=pat.subs[0];
  u.len=4;
  if (type==='NOTES') {
    pat.notes=[note(60)];
    u.type=type;
    u.vars.push({rep:2,notes:[note(7)]});
  }
  const want=played(s);
  const job=structuredClone(await P.plan(s,{mix:false,midi:'written'}));
  const got=unfolded(S.fromSong(s,{grown:job.grown,preserveRepeats:true}));
  assert.deepEqual(got,want);
  const read=MF.read(X.noteFiles(job).files[0].bytes);
  assert.deepEqual(read.parts[0].notes.map(n=>n.n),want.map(x=>x[2]));
});
test('turned notes share their bar and section lookups',()=>{
  const s=song({bars:1,chords:[inv],notes:Array.from({length:64},(_,i)=>note(48+i%4*4,i>>2,{l:1}))});
  const want=played(s), pat=s.tracks[0].patterns[0];
  let scans=0;
  pat.notes=new Proxy(pat.notes,{get(a,k){if(k==='0') scans++;return a[k];}});
  assert.deepEqual(unfolded(S.fromSong(s)),want);
  assert.ok(scans<10,scans+' passes over one pattern');
});
test('the last chord still sounds just short of a wrap',()=>pitches(song({
  bars:6,chords:[V,{...I,beats:4+1e-12}]
})));
test('the strum boundary is measured in float steps within the engine bar',()=>pitches(song({
  bars:1,chords:[inv],notes:[note(60,4),note(64,4,{o:20}),note(67,4,{o:45})]
})));
test('a played triplet strum at the short end of a 7/8 measure is rounded once',async()=>{
  const s=song({chords:[I],bars:5,meter:{num:7,den:8},track:{div:3},len:60,
    notes:[note(48,51),note(55,51),note(60,52),note(64,52,{o:22}),note(67,52,{o:44})]});
  const actual=played(s), {pages}=await files(s,{musicxml:'played',rate:48000,tail:0});
  for (const page of pages) for (const [t,,n] of actual) {
    const x=page.parts[0].notes.find(q=>q.n===n);
    assert.ok(Math.abs(x.t*400-t)<=50,[n,t,x.t*400].join('/'));
  }
});
test('clarinet unisons survive a crowded staff with numbered voices',async()=>{
  const s=song({bars:1,chords:[I],track:{follow:'CHORD TONES'},
    notes:[note(60),note(62,0,{vc:2}),note(64,0,{l:4}),note(67,0,{l:6}),note(72,0,{l:8})],
    score:{transpose:{t0:{diatonic:-1,chromatic:-2}}}});
  const want=played(s).map(x=>x[2]), {pages}=await files(s);
  for (const p of pages) assert.deepEqual(p.parts[0].notes.map(x=>x.n).sort(),want);
});
test('two attacks on the same stored clarinet key remain two notes',()=>pitches(song({
  bars:1,chords:[I],notes:[note(60),note(60)],score:{transpose:{t0:{diatonic:-1,chromatic:-2}}}
})));
test('a late range follows LIFE through the end of its own run',()=>{
  const s=life({bars:130,len:4,track:{div:2}},undefined,{end:'NEW',seed:3,fill:40,most:1});
  s.tracks[0].patterns[0].subs[0].len=4;
  const want=played(s), from=127*16;
  const late=unfolded(S.fromSong(s,{from}));
  assert.deepEqual(late,want.filter(([at])=>at>=from*100).map(([at,t,n])=>[at-from*100,t,n]));
});
test('a pad with a length of its own is where it sounds beside a SUB',()=>{
  const s=song({bars:3,len:16,chords:[I],track:{mode:3,follow:'OFF',div:1},notes:[note(0,18),note(2,4)]});
  const p=s.tracks[0].patterns[0];
  p.padSteps=[24,0,16];
  p.subs=[{type:'NOTES',s:0,len:16,lo:2,hi:2,sel:0,vars:[{rep:1,notes:[]}]}];
  const grown=window.S88SubTypes.grown(s,0,p,0), at=[];
  for (let n=0;n<3;n++) for (const x of grown.at(n)) if (x.n===0) at.push(n*16+x.s);
  assert.deepEqual(at,[18,42]);
});
test('crowded voices of the upper staff keep off the numbers of the lower',async()=>{
  const {pages}=await files(song({bars:1,chords:[I],notes:[note(72,0,{l:16}),note(76,1,{l:15,vc:2}),note(79,2,{l:14,vc:2}),
    note(81,3,{l:13,vc:2}),note(83,4,{l:12,vc:2}),note(84,5,{l:11,vc:2}),note(40,0,{l:16}),note(43,4,{l:4})]}),{midi:false});
  for (const page of pages) assert.equal(page.parts[0].notes.length,8);
});
