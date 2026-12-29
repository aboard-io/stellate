// The keys sent by the shipping engine, compared with both readings of the page.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { M, clone, Doc, C } from './hosts-kit.mjs';
const require = createRequire(import.meta.url);
require('../ui/export-core.js');
const { S88Score: S, S88Heard: H, S88Export: X } = window;
const e = await X.openEngine(require('../ui/s88engine.js'), {
  program: readFileSync(new URL('../ui/s88engine.wasm', import.meta.url))
}, 48000);
const I = { deg:'I', q:'MAJ', beats:4 }, V = {...I,deg:'V'}, IV = {...I,deg:'IV'};
const equal = n => ({name:n+' EQUAL',scale:Array.from({length:n},(_,i)=>1200*(i+1)/n),root:60});
const note = (n,s=0,extra={}) => ({s,n,v:90,l:2,...extra});
function song({chords=[I,V],home=I,notes=[note(60)],bars=2,repeat=1,len=16,track={},...rest}={}) {
  return {...clone(M.initSong(1)),bpm:300,key:0,scale:'MAJOR',swing:50,
    progs:[{id:'p',name:'P',chords,home}],scenes:[{id:'a',name:'A',pats:[0],prog:'p'}],
    sections:[{scene:'a',bars,repeat}],
    tracks:[{...M.newTrack(0),name:'KEYS',follow:'DEGREE',div:1,patterns:[{name:'A',len,notes}],...track}],...rest};
}
function played(s) {
  e.call('stop');
  X.load(e,{song:s,midi:'played',pdc:false});
  e.call('transport',{mode:'SONG',rec:false,metro:false});
  e.call('locate',{bar:0});
  e.call('play');
  const hits=[], frames=s.sections.reduce((n,r)=>n+r.bars*r.repeat*38400,0);
  for(let i=0;i<frames;i+=128) {
    e.process(128);
    for(const {b,frame} of e.midi()) if((b[0]&240)===144 && b[2])
      hits.push([Math.round((i+frame)/24),b[0]&15,b[1]]);
  }
  assert.ok(hits.length);
  return hits.sort(order);
}
const order = (a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2];
function unfolded(page) {
  let at=0;
  return page.playOrder.flatMap(i=>{
    const bar=page.bars[i], start=at;
    at+=bar.lenBeats;
    return page.parts.flatMap(p=>p.notes.filter(n=>n.barIndex===i)
      .map(n=>[Math.round((start+n.t-bar.beatOffset)*400),p.trackIdx,n.n]));
  }).sort(order);
}
const failures=[];
async function check(name,fn) {
  try { await fn(); } catch(err) { failures.push(name); process.stderr.write(name+" "+err.message+"\n"); }
}
async function parity(name,opts) {
  const s=song(opts), actual=played(s);
  for(const preserveRepeats of [false,true]) await check(name+' compact='+preserveRepeats,()=>{
    const page=S.fromSong(s,{preserveRepeats});
    assert.deepEqual(unfolded(page),actual);
    if(preserveRepeats && s.sections[0].repeat===1) {
      const roll=H.view(s,s.tracks[0],0).pattern(s.tracks[0].patterns[0]);
      assert.deepEqual(roll.notes.map(x=>x.n),roll.notes.map((_,i)=>page.parts[0].notes.find(n=>n.noteIdx===i).n));
    }
  });
}
for(const follow of ['OFF','DEGREE','SEMITONE','CHORD TONES']) {
  for(const [name,tuning] of [['plain',undefined],['track',equal(19)],['just',{...equal(12),scale:[112,204,316,386,498,590,702,814,884,1018,1088,1200]}],['song',equal(19)]])
    await parity(follow+' '+name,{track:{follow,tuning:name==='song'?undefined:tuning},tuning:name==='song'?tuning:undefined,notes:[note(60),note(64,8)]});
}
for(const c of [{...I,bass:'E'},{...I,inv:1},{...V,pedal:{note:'C',span:1}},{...I,voicing:[4,7,12]}]) {
  await parity('bass '+JSON.stringify(c),{chords:[I,c],track:{role:'BASS'},notes:[note(36),note(43,8)]});
  await parity('keys '+JSON.stringify(c),{chords:[I,c],notes:[60,64,67].map(n=>note(n))});
}
await parity('strum',{chords:[{...I,inv:1}],notes:[60,64,67].map((n,i)=>note(n,0,{o:i*10}))});
await parity('inside beat',{chords:[{...I,beats:1.5},{...V,beats:2.5}],notes:[note(60),note(60,6),note(60,8)]});
await parity('offsets',{chords:[{...I,beats:2},{...IV,beats:2}],notes:[note(60,3,{o:60}),note(60,8,{o:-10})]});
await parity('ratchet',{chords:[{...I,beats:2},{...IV,beats:2}],notes:[note(60,7,{o:55,r:2})]});
await parity('different passes',{repeat:2,chords:[I,V,{deg:'vi',q:'MIN',beats:4},IV]});
await parity('free',{bars:1,repeat:2,len:12,track:{clock:'FREE'}});
await parity('home',{chords:[],home:V});
for(const scale of ['PENTA MINOR','PENTA MAJOR','BLUES']) await parity(scale,{scale,chords:[],track:{follow:'CHORD TONES'},notes:[note(64),note(67,4)]});
await check('same passes',()=>{
  const s=song({repeat:2});
  assert.equal(S.fromSong(s,{preserveRepeats:true}).bars.length,2);
  assert.ok(H.table(s)===H.table(s));
});
await check('one changed pass',async()=>{
  Doc.load(song({bars:1,repeat:2}));
  await C.exec('notation.note.edit',{bar:1,t:0,p:0,i:0,dn:2,heard:true});
  assert.deepEqual(S.fromSong(M.song).parts[0].notes.map(n=>n.n),[60,57]);
});
await check('group steps',async()=>{
  Doc.load(song({bars:1,chords:[{deg:'ii',q:'MIN',beats:4}],notes:[note(64),note(65,4)]}));
  await C.exec('notation.select',{tracks:[0],fromBar:0,toBar:0});
  await C.exec('notation.note.edit',{dn:1,heard:true,unit:'degree'});
  assert.deepEqual(S.fromSong(M.song).parts[0].notes.map(n=>n.n),[67,69]);
});
await check('reachable keys',async()=>{
  Doc.load(song({bars:1,track:{follow:'CHORD TONES'},notes:[note(60),note(64,4)]}));
  await C.exec('notation.select',{tracks:[0],fromBar:0,toBar:0});
  await C.exec('notation.note.edit',{dn:1,heard:true});
  assert.deepEqual(S.fromSong(M.song).parts[0].notes.map(n=>n.n),[64,67]);
});
await check('retrograde',async()=>{
  Doc.load(song({chords:[I,IV],len:32,notes:[note(60),note(62,16)]}));
  await C.exec('notation.vary',{kind:'retro',mode:'inplace',tracks:[0],fromBar:0,toBar:1,heard:true});
  assert.deepEqual(S.fromSong(M.song).parts[0].notes.map(n=>n.n),[67,60]);
});
const penned = notes=>S.fromSong(song({notes,bars:1,track:{chalk:{how:'keys',strokes:[]}}}),{preserveRepeats:true}).parts[0].notes;
await check('fast run',()=>{
  const l=penned([0,1,2,3].map(i=>note(60+i,14+Math.floor(i*.6),{ink:1,o:(i*60)%100,l:.3})));
  assert.equal(new Set(l.map(n=>n.t)).size,4);
  assert.ok(l.at(-1).t<4);
});
await check('shade',()=>{
  const l=penned([note(60,0,{ink:1,l:4}),note(64,0,{ink:1,l:8}),note(71,4,{ink:1,l:4})]);
  assert.equal(l[1].d,2);
});
await check('crossing',()=>{
  const l=penned([note(48,0,{ink:1,l:16}),note(71,15,{ink:2,l:1})]);
  assert.equal(l[0].d,4);
});
const keys=()=>S.fromSong(M.song).parts[0].notes.map(n=>n.n);
await check('heard put and move across chords',async()=>{
  Doc.load(song({notes:[],len:32}));
  await C.exec('notation.note.put',{t:0,bar:1,n:65,heard:true});
  assert.deepEqual(keys(),[65]);
  await C.exec('notation.note.edit',{ds:-4,heard:true});
  assert.deepEqual(keys(),[65]);
});
await check('down through a chromatic gap',async()=>{
  Doc.load(song({bars:1,chords:[{deg:'ii',q:'MIN',beats:4}]}));
  await C.exec('notation.note.edit',{t:0,p:0,i:0,dn:-1,heard:true});
  assert.deepEqual(keys(),[60]);
});
await check('octaves',async()=>{
  for(const [tuning,n,want] of [[equal(19),60,79],[undefined,115,119]]) {
    Doc.load(song({bars:1,chords:[{...I,tr:4}],notes:[note(n)],track:{tuning,follow:'SEMITONE'},...(tuning?{chords:[I]}:{})}));
    await C.exec('notation.note.edit',{t:0,p:0,i:0,dn:1,unit:'octave',heard:true});
    assert.deepEqual(keys(),[want]);
  }
});
await check('transpose snaps forward',async()=>{
  Doc.load(song({bars:1,track:{follow:'CHORD TONES'},notes:[note(60),note(64,4)]}));
  await C.exec('notation.vary',{kind:'transpose',semitones:2,mode:'inplace',tracks:[0],fromBar:0,toBar:0,heard:true});
  assert.deepEqual(keys(),[64,67]);
});
await check('harmonize the sounding line',async()=>{
  Doc.load(song({bars:1,key:2,scale:'DORIAN',home:{root:'D',q:'MIN7'},chords:[{root:'Bb',q:'MAJ7',beats:4}],notes:[note(62),note(67,4)]}));
  await C.exec('notation.vary',{kind:'harmonize',by:2,mode:'inplace',tracks:[0],fromBar:0,toBar:0,heard:true});
  assert.deepEqual(keys(),[58,62,63,67]);
});
await check('the other stroke crosses an edited line',()=>{
  const a=[0,4,8,12].map((s,i)=>note(60+i,s,{ink:1,l:4}));
  const b=[note(72,2,{ink:2,l:4}),note(71,6,{l:3.9}),note(69,10,{ink:2,l:4})];
  const l=penned([...a,...b]);
  assert.equal(l.find(n=>n.n===71).d,1);
  assert.equal(l.find(n=>n.n===61).d,1);
});
await check('same stroke through two sections',()=>{
  const s=song({track:{follow:'OFF',chalk:{strokes:[]}},notes:[note(60,14,{ink:1,l:4})]});
  s.tracks[0].patterns.push({len:16,notes:[note(62,0,{ink:1,l:4})]});
  s.scenes.push({...s.scenes[0],id:'b',pats:[1]});
  s.sections=s.scenes.map(sc=>({scene:sc.id,bars:1,repeat:1}));
  assert.equal(S.fromSong(s,{preserveRepeats:true}).parts[0].notes[0].d,.5);
});
await check('repeated stroke keeps its rest',()=>{
  const s=song({track:{follow:'OFF',chalk:{strokes:[]}},notes:[note(60,0,{ink:1}),note(62,12,{ink:1,l:3})]});
  assert.deepEqual(S.fromSong(s,{preserveRepeats:true}).parts[0].notes.filter(n=>n.n===62).map(n=>n.d),[.75,.75]);
});
await parity('sustained pedal',{chords:[{...I,pedal:{note:'C',span:2}},V],track:{role:'BASS'},notes:[note(36)]});
await parity('separate bass and chords',{chords:[I,{...I,inv:1}],
  scenes:[{id:'a',pats:[0,0],prog:'p'}],tracks:[
    song({track:{role:'BASS'},notes:[note(36)]}).tracks[0],
    song({notes:[60,64,67].map(n=>note(n))}).tracks[0]
  ]});
await parity('inversion with 19 keys',{track:{tuning:equal(19)},chords:[I,{...I,inv:1}],notes:[60,66,71].map(n=>note(n))});
await parity('different song and track tunings',{tuning:equal(31),track:{tuning:equal(19)},notes:[note(60),note(64,8)]});
await parity('early on barline',{notes:[note(60),note(60,16,{o:-20})],len:32});
await parity('unison',{track:{follow:'CHORD TONES'},notes:[note(60),note(61)]});
const repeats=[{fromBar:0,toBar:1,times:2}];
await parity('explicit repeat',{bars:4,chords:[I,V,IV,V],score:{repeats,playMap:S.resolveRepeats(2,repeats,[])}});
await check('keep an adjacent real repeat',()=>{
  const s=song({sections:[{scene:'a',bars:1,repeat:2},{scene:'a',bars:2,repeat:2}]});
  const page=S.fromSong(s,{preserveRepeats:true});
  assert.deepEqual(page.playOrder,[0,1,2,3,2,3]);
  assert.deepEqual(page.repeats,[{fromBar:2,toBar:3,times:2}]);
  assert.deepEqual(window.S88MusicXml.read(window.S88MusicXml.write(page).text).parts[0].notes.map(n=>n.n),[60,55,60,55,60,55]);
});
await check('different chords, same notes',()=>{
  const s=song({bars:1,repeat:2,track:{follow:'OFF'}});
  assert.equal(S.fromSong(s,{preserveRepeats:true}).bars.length,1);
});
await check('pass edit with marks and undo',async()=>{
  Doc.load(song({bars:4,chords:[I,V,IV,V],score:{repeats,playMap:S.resolveRepeats(2,repeats,[])}}));
  await C.exec('notation.note.edit',{bar:2,t:0,p:0,i:0,n:67,heard:true,art:'accent'});
  assert.deepEqual(keys(),[60,55,67,55]);
  assert.deepEqual(S.fromSong(M.song,{preserveRepeats:true}).parts[0].notes.filter(n=>n.articulations).map(n=>n.barIndex),[2]);
  Doc.undo();
  assert.deepEqual(keys(),[60,55,65,55]);
});
await check('multi-bar steps on own chords',async()=>{
  Doc.load(song({chords:[I,{deg:'ii',q:'MIN',beats:4}],notes:[note(64),note(65,8)]}));
  await C.exec('notation.select',{tracks:[0],fromBar:0,toBar:1});
  await C.exec('notation.note.edit',{dn:1,unit:'degree',heard:true});
  assert.deepEqual(keys(),[65,67,67,69]);
});
await check('an actual edit keeps its stroke after save and reload',async()=>{
  const s=song({bars:1,track:{follow:'OFF'},notes:[
    note(48,0,{ink:1,l:16}),note(72,2,{ink:2,l:6}),note(71,6,{ink:2,l:6}),note(69,10,{ink:2,l:4})
  ]});
  const chalk={how:'keys',lines:[],put:[0,1],strokes:[
    {k:0,id:1,m:[0,4800,90,512,4800,90]},
    {k:0,id:2,m:[64,7200,90,320,6900,90]}
  ]};
  s.tracks[0].chalk=s.tracks[0].patterns[0].chalk=chalk;
  Doc.load(s);
  const times=()=>S.fromSong(M.song,{preserveRepeats:true}).parts[0].notes.map(n=>[n.t,n.d]);
  const before=times();
  assert.notEqual(await C.exec('notation.note.edit',{t:0,p:0,i:2,bar:0,n:65,heard:true}),false);
  Doc.load(clone(M.song));
  assert.deepEqual(times(),before);
});
await check('repeats without a saved map respect the arrangement',()=>{
  for (const [chords,written] of [[[I,V],2],[[I,V,IV,V],4]]) {
    const s=song({bars:4,chords,score:{repeats}});
    const page=S.fromSong(s,{preserveRepeats:true});
    assert.equal(page.bars.length,written);
    assert.deepEqual(window.S88MusicXml.read(window.S88MusicXml.write(page).text).parts[0].notes.map(n=>n.n),keysOf(s));
  }
  function keysOf(s) { return S.fromSong(s).parts[0].notes.map(n=>n.n); }
});
await check('one table per song across repeated readings',()=>{
  const s=song({bars:1,repeat:2}), table=H.table;
  let calls=0;
  try {
    H.table=song=>{ ++calls; return table(song); };
    S.fromSong(s);
    S.fromSong(s,{preserveRepeats:true});
    assert.equal(calls,1);
  } finally { H.table=table; }
});
await check('matching pen fragments with different local ids',()=>{
  const s=song({track:{follow:'OFF',chalk:{strokes:[]}},notes:[note(60,14,{ink:2,l:4})]});
  const patterns=s.tracks[0].patterns;
  patterns[0].chalk={strokes:[{k:0,id:2,fragment:1,m:[448,6000,90,512,6200,90]}]};
  patterns.push({len:16,notes:[note(62,0,{ink:1,l:4})],chalk:{strokes:[{k:0,id:1,fragment:1,m:[0,6200,90,128,6400,90]}]}});
  s.scenes.push({...s.scenes[0],id:'b',pats:[1]});
  s.sections=s.scenes.map(sc=>({scene:sc.id,bars:1,repeat:1}));
  assert.equal(S.fromSong(s,{preserveRepeats:true}).parts[0].notes[0].d,.5);
});
await check('an inverted chord moves by an octave as a whole',async()=>{
  Doc.load(song({bars:1,chords:[{...I,inv:1}],notes:[60,64,67].map(n=>note(n))}));
  await C.exec('notation.select',{tracks:[0],fromBar:0,toBar:0});
  await C.exec('notation.note.edit',{dn:1,unit:'octave',heard:true});
  assert.deepEqual(keys(),[76,79,84]);
});
await parity('an added bass overrides the inversion',{chords:[I,{...I,inv:1,addBass:1}],notes:[60,64,67].map(n=>note(n))});
await parity('inversion and chord tones',{track:{follow:'CHORD TONES'},chords:[I,{...I,inv:1}],notes:[61,65,67].map(n=>note(n))});
await parity('mixed beat lengths',{chords:[{...I,beats:.5},{...IV,beats:1.25},{...V,beats:2.25}],notes:[0,4,8,12].map(s=>note(60,s))});
// Derive expected attacks from the old performance, independently of the
// editor and its play map. A null bar is a newly inserted rest.
async function splice(s,command,args,order) {
  Doc.load(s);
  const before=played(M.song);
  const want=order.flatMap((src,dst)=>src==null?[]:before
    .filter(([at])=>Math.floor(at/1600)===src)
    .map(([at,t,n])=>[at+(dst-src)*1600,t,n]));
  await C.exec(command,args);
  assert.deepEqual(played(M.song),want,command+' engine');
  for(const preserveRepeats of [false,true]) {
    const page=S.fromSong(M.song,{preserveRepeats});
    assert.deepEqual(unfolded(page),want,command+' page '+preserveRepeats);
    if(preserveRepeats && command==='notation.repeat.set')
      assert.equal(page.repeats.length,1);
  }
}
let seed=1977;
const random=n=>Math.floor((seed=seed*16807%2147483647)*n/2147483647);
for(const follow of ['OFF','DEGREE','SEMITONE','CHORD TONES']) {
  for(let i=0;i<3;++i) await check('cut '+follow+' '+i,async()=>{
    const bars=4+random(3), len=[12,16,24][i], at=1+random(bars-2);
    const chords=[I,IV,V,{deg:'vi',q:'MIN'}].map(c=>({...c,beats:1+random(12)/2}));
    const s=song({bars,len,chords,home:i===1?V:null,track:{follow,
      clock:i===0?'RESET':'FREE',...i===2?{tuning:equal(19)}:{}},
      notes:Array.from({length:len/4},(_,j)=>note(54+random(15),j*4))});
    if (i===2) {
      s.sections=[{scene:'a',bars:at+1,repeat:1},{scene:'b',bars:bars-at-1,repeat:1}];
      s.scenes.push({...s.scenes[0],id:'b',prog:'q'});
      s.progs.push({id:'q',name:'Q',chords:chords.slice().reverse(),home:I});
    }
    const order=Array.from({length:bars},(_,j)=>j);
    const a=order.slice(0,at), b=order.slice(at);
    await splice(s,'notation.bar.remove',{at,count:1},[...a,...b.slice(1)]);
    await splice(s,'notation.bar.insert',{at,count:1},[...a,null,...b]);
    const count=i===2?2:1;
    await splice(s,'notation.repeat.set',{fromBar:at,toBar:at+count-1,times:2},[...a,...b.slice(0,count),...b]);
  });
}
await check('repeat sign over the second chord',async()=>{
  const s=song({bars:4,chords:[I,IV,V,{deg:'vi',q:'MIN',beats:4}]});
  await splice(s,'notation.repeat.set',{fromBar:1,toBar:1,times:2},[0,1,1,2,3]);
  assert.deepEqual(keys(),[60,65,65,55,57]);
  const svg=window.S88ScoreEngrave.svgFile(S.fromSong(M.song,{preserveRepeats:true}));
  assert.match(svg,/class="score-repeat" data-bar="1" data-times="2"/);
  await splice(s,'notation.bar.remove',{at:1,count:1},[0,2,3]);
  assert.deepEqual(keys(),[60,55,57]);
});
await check('a metre change after setting a repeat preserves the closing bar',async()=>{
  Doc.load(song({bars:4,chords:[I,IV,V,{deg:'vi',q:'MIN',beats:4}]}));
  await C.exec('notation.repeat.set',{fromBar:1,toBar:1,times:2});
  for (const num of [3,4]) {
    await C.exec('notation.attr.set',{bar:1,num});
    const page=S.fromSong(M.song,{preserveRepeats:true});
    assert.equal(page.bars[1].lenBeats,num);
    assert.deepEqual(page.playOrder,[0,1,1,2,3]);
    assert.deepEqual(keys(),[60,65,65,55,57]);
    assert.deepEqual(unfolded(page),played(M.song));
  }
});
await check('mixed metre across a chord and a physical bar',async()=>{
  Doc.load(song({bars:4,chords:[I,IV,V],notes:[0,4,8,12].map(i=>note(60,i))}));
  await C.exec('notation.attr.set',{bar:1,num:3,den:4});
  const before=keys();
  await C.exec('notation.repeat.set',{fromBar:1,toBar:1,times:2});
  const want=[...before.slice(0,7),...before.slice(4)];
  assert.deepEqual(played(M.song).map(x=>x[2]),want);
  assert.deepEqual(keys(),want);
  assert.deepEqual(unfolded(S.fromSong(M.song,{preserveRepeats:true})),played(M.song));
});
await check('loop conditions and a FREE clock move with the played bars',async()=>{
  for (const clock of ['FREE','RESET']) {
    const s=song({bars:6,track:{clock},notes:[note(60),note(67,8,{c:2})]});
    s.tracks[0].patterns[0].lanes=[{dst:'VELOCITY',on:1,steps:3,play:'PINGPONG',vals:[61,87,98]}];
    await splice(s,'notation.bar.remove',{at:1,count:1},[0,2,3,4,5]);
    const values=so=>S.timeline(so).sections.flatMap(({a,b,sc})=>{
      const p=so.tracks[0].patterns[sc.pats[0]], at=clock==='FREE'?a:0;
      return window.S88CellMusic.lanesOf(p,at,at+b-a)[0].vals;
    });
    const v=values(s);
    assert.deepEqual(values(M.song),[...v.slice(0,16),...v.slice(32)]);
  }
});
await check('the roll edits the displayed key in a track tuning',async()=>{
  Doc.load(song({track:{tuning:equal(19)},chords:[I,IV],notes:[]}));
  C.front({track:0,pattern:0});
  const view=H.view(M.song,M.song.tracks[0],16);
  assert(view.on);
  const n=view.heard(4,60);
  assert.notEqual(n,60);
  await C.exec('note.add',{heardAt:view.from,notes:[note(n,4)]});
  const raw=M.song.tracks[0].patterns[0].notes[0];
  assert.notEqual(raw.n,n);
  assert.equal(view.read(raw).n,n);
  assert.equal(played(M.song).at(-1)[2],n);
  assert.equal(keys().at(-1),n);
});
assert.deepEqual(failures,[]);
console.log('ok   sounding score, commands and pen lines');
