import assert from 'node:assert/strict';
import test from 'node:test';
import { M, Doc, C, clone } from './hosts-kit.mjs';
import { song, note, I, IV, V, played } from './heard-kit.mjs';

const fill=(list,n=64)=>{
  while (list.length<n) list.push({...list[0],id:'extra'+list.length});
};
const line=[I,IV,V,{deg:'vi',q:'MIN',beats:4}];
const scene=x=>M.song.scenes.find(q=>q.id===x.scene);
test('cutting back to an implicit home reuses the original at capacity',async()=>{
  const s=song({bars:4});
  delete s.progs[0].home;
  fill(s.progs,63);
  Doc.load(s);
  const was=played(M.song);
  for (const k of [0,1]) assert(await C.exec('section.split',{k,at:1}));
  assert.equal(scene(M.song.sections[2]).prog,'p');
  assert.deepEqual(played(M.song),was);
});
for (const f of [1/3,5/6,2/7]) test('three phases through eleven splits at '+f,async()=>{
  const chords=[{...I,beats:4-f},{...IV,beats:4+f},V];
  const s=song({bars:12,chords,notes:[0,4,8,12].map(i=>note(60,i))});
  delete s.progs[0].home;
  Doc.load(s);
  const was=played(M.song);
  for (let k=0;k<11;k++) assert(await C.exec('section.split',{k,at:1}));
  assert.deepEqual([M.song.progs.length,M.song.scenes.length],[3,3]);
  assert.deepEqual(played(M.song),was);
});
test('song.line follows the progression on each side of a cut',async()=>{
  const s=song({bars:2,repeat:2,chords:line});
  s.progs[0].name='0 3 4 5';
  Doc.load(s);
  assert(await C.exec('song.line',{text:'bass: 0'}));
  assert.deepEqual(played(M.song).filter(x=>x[1]===1).map(x=>x[2]),[36,41,43,45]);
});
const ending={fromBar:1,toBar:1,passes:[1]};
test('clear a volta with no scenes left',async()=>{
  Doc.load(song({bars:4,chords:[I]}));
  assert(await C.exec('notation.repeat.set',{fromBar:0,toBar:1,times:2}));
  assert(await C.exec('notation.ending.set',ending));
  const s=clone(M.song);
  fill(s.scenes);
  Doc.load(s);
  assert(await C.exec('notation.ending.set',{...ending,clear:true}));
  assert.equal(M.song.score.repeats[0].endings,undefined);
});
test('a volta that needs a new progression explains the limit',()=>{
  const s=song({bars:4,chords:line});
  fill(s.progs);
  Doc.load(s);
  assert.match(C.whyNot('notation.ending.set',ending),/64 progressions/);
  assert.equal(C.when('notation.ending.set',ending),false);
});
test('a rejoined clip gives back its temporary progression',async()=>{
  const s=song({bars:12,track:{div:2},chords:[{...I,beats:20},{...V,beats:16}]});
  s.progs.push({...s.progs[0],id:'mine'});
  Doc.load(s);
  const was=played(M.song);
  assert(await C.exec('cell.trim',{t:0,at:0,to:6}));
  assert.equal(M.song.progs.length,3);
  assert(await C.exec('cell.trim',{t:0,at:0,to:12}));
  assert.equal(M.song.sections.length,1);
  assert.deepEqual(M.song.progs.map(p=>p.id),['p','mine']);
  assert.deepEqual(played(M.song),was);
});
test('an accidental belongs to its sounding pitch class',async()=>{
  Doc.load(song({bars:1,repeat:2,notes:[note(61,0,{sp:1})]}));
  assert(await C.exec('notation.note.edit',{t:0,p:0,i:0,bar:1,heard:true,dn:2}));
  const page=window.S88Score.fromSong(M.song,{preserveRepeats:true});
  assert.deepEqual(page.parts[0].notes.map(x=>x.n),played(M.song).map(x=>x[2]));
  assert.deepEqual(page.parts[0].notes.map(x=>x.sp),[1,undefined]);
});
test('a scene using the default progression also comes back at capacity',async()=>{
  const s=song({bars:3});
  delete s.scenes[0].prog;
  fill(s.scenes,63);
  Doc.load(s);
  const before=played(M.song);
  for (const k of [0,1]) assert(await C.exec('section.split',{k,at:1}));
  assert.equal(M.song.sections[2].scene,'a');
  assert.deepEqual(played(M.song),before);
});

test('an almost identical progression can wrap on a different chord',async()=>{
  const s=song({bars:6});
  s.progs.push({...s.progs[0],id:'near',chords:[V,{...I,beats:4+5e-10}]});
  Doc.load(s);
  const was=played(M.song);
  assert(await C.exec('section.split',{k:0,at:1}));
  assert.deepEqual(played(M.song),was);
});
for (const kind of ['transpose','sequence','harmonize','invert']) test(kind+' respells the changed pitch class',async()=>{
  Doc.load(song({bars:1,notes:[note(61,0,{sp:1}),note(63,4,{sp:1})]}));
  assert(await C.exec('notation.vary',{kind,semitones:-1,by:2,mode:'inplace',tracks:[0],fromBar:0,toBar:0,heard:true}));
  const notes=window.S88Score.fromSong(M.song).parts[0].notes;
  assert.deepEqual(notes.map(x=>x.n),played(M.song).map(x=>x[2]));
  const changed=notes.filter(x=>x.n%12!==(x.t?3:1));
  assert.ok(changed.length);
  for (const x of changed) assert.equal(x.sp,undefined);
});
test('a varied strum is spelt after all its voices are present',async()=>{
  Doc.load(song({bars:2,chords:[I,{...I,inv:1}],notes:[note(60),note(64,0,{sp:-1}),note(67)]}));
  assert(await C.exec('notation.vary',{kind:'repeat',mode:'after',tracks:[0],fromBar:0,toBar:0}));
  const notes=window.S88Score.fromSong(M.song).parts[0].notes;
  assert.deepEqual(notes.map(x=>x.n),played(M.song).map(x=>x[2]));
  assert.equal(notes[1].sp,-1);
  assert.equal(notes[4].n,67);
  assert.equal(notes[4].sp,undefined);
});
// Each bar takes its old notes away before it writes: places move under the notes of the bar before.
const longer=()=>Doc.load(song({bars:4,len:64,chords:[I],notes:[note(61,0,{sp:1}),note(61,16,{sp:1}),
  note(60,32),note(64,36),note(60,48),note(64,52)]}));
test('a phrase varied over bars of one pattern keeps track of its notes',async()=>{
  longer();
  assert(await C.exec('notation.vary',{kind:'repeat',mode:'after',tracks:[0],fromBar:0,toBar:1}));
  assert.deepEqual(played(M.song).map(x=>x[2]),[61,61,61,61]);
  Doc.load(song({bars:2,len:32,chords:[I],notes:[note(61,0,{sp:1}),note(64,16),note(67,20)]}));
  assert(await C.exec('notation.vary',{kind:'transpose',semitones:-1,mode:'inplace',tracks:[0],fromBar:0,toBar:1,heard:true}));
  const first=window.S88Score.fromSong(M.song).parts[0].notes[0];
  assert.deepEqual([first.n,first.sp],[60,undefined]);
  longer();
  assert(await C.exec('notation.vary',{kind:'augmentation',mode:'inplace',tracks:[0],fromBar:0,toBar:0}));
});
test('LIFE cut inside a pass goes on as it was',async()=>{
  const s=song({bars:4,len:24,chords:[I],notes:[]});
  s.tracks[0].patterns[0].subs=[{type:'LIFE',s:0,len:24,lo:60,hi:72,sel:0,vars:[{rep:1,notes:[]}],
    life:{rule:'B3/S23',keys:'ALL',cells:[257,513,769]}}];
  Doc.load(s);
  const was=played(M.song);
  assert(was.length>0);
  assert(await C.exec('section.split',{k:0,at:2}));
  assert.deepEqual(played(M.song),was);
});
