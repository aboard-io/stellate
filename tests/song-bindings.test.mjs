// Reopen through the public JSON and SPL doors. Read the exported files back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { A, C, H, M, Doc, O } from './hosts-kit.mjs';
const require = createRequire(import.meta.url);
/** @typedef {{n:number,w?:string}} ReadNote
 * @typedef {{parts:{t:number,notes:ReadNote[]}[]}} Score
 * @typedef {{times:number[]}} Job
 * @typedef {{
 *   S88Transforms:{empty(name:string,r:number,c:number):object,addTile(...args:unknown[]):object,preset(id:string):object},
 *   S88TransformTiles:{LIST:{id:string}[]}, S88SongSpl:{write(song:object):string},
 *   S88Spl:{run(src:string,host:unknown):Promise<{ok:boolean,error?:unknown}>},
 *   S88Edits:{duplicateTrack(s:object,t:number):unknown[], duplicatePattern(s:object,t:number,p:number):unknown[]},
 *   S88Score:{fromSong(s:object):Score}, S88MidiFile:{read(data:Uint8Array):Score}, S88MusicXml:{read(data:string):Score},
 *   S88ExportPage:{plan(s:object,opts:object):Promise<Job>},
 *   S88Export:{noteFiles(job:Job,events:object[]):{files:{bytes:Uint8Array}[]}},
 *   S88Schema:{op:{fields:Record<string,unknown>}}, S88D:{filterIconPoints(i:number,n:number):[number,number][]},
 *   S88Plain:object, S88DawLyrics:object, S88DawSinger:{listen(g:object,t:number):Promise<void>}
 * }} Readers */
/** @param {unknown} value @returns {value is Readers} */
function hasReaders(value) {
  return typeof value === 'object' && value !== null && 'S88Transforms' in value && 'S88SongSpl' in value;
}
const w = globalThis.window;
assert.ok(hasReaders(w));
const {S88Transforms:T, S88SongSpl:X} = w;
for (const name of ['os/doc/note-score','os/doc/midi-file','os/doc/musicxml','os/doc/zip','export-core','export-page','audition']) require('../ui/'+name+'.js');
const at = {t:1,p:0};
await C.exec('song.init',{}, {confirmed:true});
while(M.song.tracks.length>2) assert.ok(await C.exec('track.remove',{t:M.song.tracks.length-1},{confirmed:true}));
const initial = M.songJSON();
const notes = [60,64,67,65,62,64,62,60].map((n,i)=>({n,s:i*4,l:4,v:96,w:'sky'}));
function fresh(len=32) {
  const s = JSON.parse(initial), tr = s.tracks[1];
  tr.mode = 0; tr.follow = 'OFF';
  tr.patterns = [{...M.newPattern('A',len),notes:notes.filter(n=>n.s<len)}];
  s.scenes[0].pats = [-1,0]; s.sections = [{scene:s.scenes[0].id,bars:len/16}];
  assert.ok(Doc.load(s));
  return s;
}
const pat = (t=1,p=0)=>M.song.tracks[t].patterns[p];
const tile = (id='octave')=>T.addTile(T.empty('Test',1,1),0,0,id,{});
const apply = (program=tile())=>assert.ok(C.exec('transform.apply',{...at,program}));
const fugue = ()=>apply(T.preset('fugue-4'));
const remove = (t=1,p=0)=>assert.equal(C.exec('transform.remove',{t,p}),true,Doc.errors.at(-1));
const original = ()=>assert.ok(C.exec('transform.audition',{...at,original:true}));
const engine = ()=>JSON.parse(M.songForEngine());
for(const format of ['json','spl']) test(format+' Open, Remove and undo for every tile and Fugue',async()=>{
  for(const id of [...w.S88TransformTiles.LIST.map((/** @type {{id:string}} */ x)=>x.id),'fugue-4']) {
    fresh();
    id==='fugue-4'?fugue():apply(tile(id));
    const text = format==='json'?M.songJSON():X.write(M.song);
    Doc.load(JSON.parse(initial));
    if(format==='json') assert.ok(A.setSong(text),id+' '+A.songNo);
    else {
      const r = await w.S88Spl.run(text,A.splHost);
      assert.ok(r.ok,id+' '+JSON.stringify(r.error));
    }
    const before = M.songJSON();
    assert.equal(C.exec("transform.remove",at), true, id+" "+A.transforms.buildRemoveOps(M.song,at).error);
    assert.deepEqual(pat().notes,notes,id);
    assert.equal(M.song.sections[0].bars,2,id);
    assert.equal(M.song.tracks.length,2,id);
    Doc.undo(); assert.equal(M.songJSON(),before,id);
  }
});
test('split keeps a removable result through save and reopen',()=>{
  fresh(); apply(); assert.ok(C.exec('cell.split',{t:1,at:1}));
  Doc.load(JSON.parse(M.songJSON()));
  const p=M.song.scenes[0].pats[1];
  remove(1,p);
  assert.deepEqual(pat(1,p).notes.map((/** @type {ReadNote} */ n)=>n.n),notes.map(n=>n.n));
});
test('copied and duplicated Fugue parts own their input independently',()=>{
  fresh(); fugue();
  assert.ok(C.exec('cell.copy',{t:1,at:0}));
  assert.ok(C.exec('track.add',{mode:0}));
  const t=M.song.tracks.length-1;
  assert.ok(C.exec('cell.paste',{t,at:0}));
  const p=M.song.scenes[0].pats[t];
  remove(t,p); assert.deepEqual(pat(t,p).notes,notes);
  assert.ok(Doc.dispatch(w.S88Edits.duplicateTrack(M.song,1)));
  remove(2); assert.deepEqual(pat(2).notes,notes);
  assert.ok(Doc.dispatch(w.S88Edits.duplicatePattern(M.song,1,0)));
  remove(1,1); assert.deepEqual(pat(1,1).notes,notes);
  remove(); assert.equal(M.song.tracks.length,4);
});
test('Fugue returns its borrowed bars and respects a later section edit',()=>{
  for(const len of [16,32]) {
    fresh(len); fugue(); remove(); assert.equal(M.song.sections[0].bars,len/16);
    Doc.undo(); assert.ok(C.exec('section.bars',{k:0,bars:3}));
    remove(); assert.equal(M.song.sections[0].bars,3);
  }
});
test('a generated fader or note edit needs confirmation',()=>{
  for(const field of ['level','note']) {
    fresh(); fugue();
    const t=M.song.transformLinks[0].targetTracks[1];
    if(field==='level') C.exec('track.level',{t,value:17});
    else Doc.dispatch([O.set(['tracks',t,'patterns',0,'notes',0,'v'],17)]);
    const before=M.songJSON();
    assert.equal(C.exec('transform.remove',at),'asked');
    assert.equal(M.songJSON(),before);
  }
});
async function files(mode='written') {
  assert.ok(hasReaders(w));
  const job=await w.S88ExportPage.plan(M.song,{mix:false,midi:mode,musicxml:mode});
  const events=notes.flatMap(({s,n})=>[0,1].map(off=>({t:1,frame:(job.times[s+4*off]??0)*48000,b:[off?128:144,n,96]})));
  const [m,x]=w.S88Export.noteFiles(job,events).files;
  assert.ok(m && x);
  return [w.S88MidiFile.read(m.bytes), w.S88MusicXml.read(Buffer.from(x.bytes).toString())].map(score=>score.parts.flatMap(part=>part.notes).at(0));
}
test('Original precedes Sing and agrees with score and files, even when reopening the same song',async()=>{
  fresh(); apply(); C.exec('section.vowel',{k:0,t:1,value:'EE'});
  const saved=M.songJSON(); original();
  assert.equal(engine().tracks[1].patterns[0].notes[0].n,60);
  assert.equal(w.S88Score.fromSong(M.song).parts.find(part=>part.t===1)?.notes[0]?.n,60);
  for(const n of await files()) assert.equal(n?.n,60);
  assert.equal(M.songJSON(),saved);
  Doc.load(JSON.parse(saved));
  assert.equal(engine().tracks[1].patterns[0].notes[0].n,72);
  assert.equal(A.transforms.isOriginal(1,0),false);
});
test('written and played MIDI and XML carry each vowel and Words',async()=>{
  fresh();
  for(const v of M.VOWELS) {
    C.exec('section.vowel',{k:0,t:1,value:v});
    for(const mode of ['written','played']) for(const n of await files(mode)) assert.equal(n?.w,M.VOWEL_TEXT[v]||'sky',mode+' '+v);
    assert.equal(pat().notes[0].w,'sky');
  }
});
for(const key of ['patterns','scenes']) test('no silent fallback at 64 '+key,()=>{
  const s=structuredClone(fresh()), list=key==='patterns'?s.tracks[1].patterns:s.scenes;
  while(list.length<64) list.push({...structuredClone(list[0]),id:key==='patterns'?list.length:'s'+(list.length+1)});
  s.sections.push({...s.sections[0],vowel:['','WORDS']});
  Doc.load(s);
  const before=M.songJSON();
  let message='';
  const prior=Doc.onRefused;
  Doc.onRefused=(/** @type {string} */ reason)=>{message=reason;};
  try { assert.equal(C.exec('section.vowel',{k:0,t:1,value:'EE'}),false); }
  finally { Doc.onRefused=prior; }
  assert.match(message,/64/);
  assert.equal(M.songJSON(),before);
  s.sections[0].vowel=['','EE'];
  assert.throws(()=>M.vowelPlayed(s),/64/);
});
test('only Sing selects the vowel',()=>{
  assert.ok(!C.get('voice.vowel'));
  assert.equal('vowel' in M.newTrack(1).patch.ops[0],false);
  assert.ok(!w.S88Schema.op.fields.vowel);
  assert.equal('vowel' in M.op({type:'VOICE',vowel:100}),false);
  assert.equal(C.when('op.value',{k:0,key:'vowel',value:50}),false);
});
test('OTA 24 and Clip 12 have distinct silhouettes at 22 by 16',()=>{
  const points=(name='')=>w.S88D.filterIconPoints(M.FILTERS.indexOf(name),28);
  const b=points('CLIP 12');
  assert.ok(points('OTA 24').reduce((d,p,i)=>d+Math.abs(p[1]-(b[i]?.[1]??0)),0)*12.4/29>1.5);
});
test('plug-in Hear sends the section phrase to the host before pressing keys and releases it', async()=>{
  w.S88Plain ||= {};
  w.S88DawLyrics = {section:()=>0,flush:async()=>{}};
  require('../ui/daw-singer.js');
  for (const v of M.VOWELS) {
    fresh();
    C.exec('section.vowel',{t:1,k:0,value:v});
    const before=M.songJSON();
    H.calls.length=0;
    /** @type {string[]} */ const found=[];
    const g={U:{k:0},patAt:()=>0,playing:()=>false,say:assert.fail,heard:()=>{
      assert.ok(M.previewing());
      const host=JSON.parse(M.songForEngine(M.previewPattern(M.song))).tracks[1];
      const n=host.patterns[host.cur].notes[0];
      found.push(n.ph||n.w);
    }};
    await w.S88DawSinger.listen(g,1);
    const sent=H.calls.findLast((/** @type {unknown[]} */ call)=>call[0]==='setSong');
    assert.ok(sent,v);
    const track=JSON.parse(sent[1]).tracks[1], first=track.patterns[track.cur].notes[0];
    assert.equal(first.ph||first.w,M.VOWEL_PH[v]||'sky');
    H.wait(6000);
    assert.equal(found[0],M.VOWEL_PH[v]||'sky');
    assert.equal(M.songJSON(),before);
    assert.equal(M.previewing(),false);
  }
});
test('a split and a track move retain the whole Fugue binding',()=>{
  fresh(); fugue();
  assert.ok(C.exec('cell.split',{t:1,at:1}));
  C.exec('track.move',{from:1,to:0});
  assert.ok(A.setSong(M.songJSON()));
  const p=M.song.scenes[0].pats[0];
  remove(0,p);
  assert.deepEqual(pat(0,p).notes,notes);
  assert.equal(M.song.tracks.length,2);
  assert.equal(M.song.sections[0].bars,2);
});
test('a moved half stays reversible and a second cut respects Remove or Write notes',()=>{
  for(const write of [false,true]) {
    fresh(); apply();
    assert.ok(C.exec('cell.split',{t:1,at:1}));
    assert.ok(C.exec('track.add',{mode:0}));
    assert.ok(C.exec('cell.move',{t:1,at:1,to:0,toT:2}));
    const p=M.song.scenes[0].pats[2];
    assert.ok(C.exec(write?'transform.writeOut':'transform.remove',{t:2,p}));
    assert.ok(C.exec('cell.split',{t:2,at:0.5}));
    const active=pat(2,M.song.scenes[0].pats[2]);
    assert.equal(!!active.transform,false);
    assert.deepEqual(active.notes.map((/** @type {ReadNote} */ n)=>n.n),notes.slice(4).map(n=>n.n+(write?12:0)));
  }
});
test('Apply cannot bake a result even if the program asks for it',()=>{
  fresh();
  assert.ok(C.exec('transform.apply',{...at,program:{...tile(),live:false},live:false}));
  remove(); assert.deepEqual(pat().notes,notes);
});
test('splitting keeps the original for all 46 tiles, including changes of duration',()=>{
  for(const {id} of w.S88TransformTiles.LIST) {
    fresh(); apply(tile(id));
    assert.ok(C.exec('cell.split',{t:1,at:1}),id);
    assert.ok(A.setSong(M.songJSON()),id+' '+A.songNo);
    const p=M.song.scenes[0].pats[1];
    remove(1,p);
    assert.deepEqual(pat(1,p).notes,notes,id);
    assert.equal(pat(1,p).len,32,id);
  }
});
test('moving the whole subject to a different track keeps its generated voices attached',()=>{
  fresh(); fugue();
  assert.ok(C.exec('track.add',{mode:0}));
  const t=M.song.tracks.length-1;
  assert.ok(C.exec('cell.move',{t:1,at:0,to:0,toT:t}));
  const p=M.song.scenes[0].pats[t];
  const moved=M.songJSON();
  assert.ok(A.setSong(moved));
  remove(t,p);
  assert.equal(M.song.tracks.length,3);
  assert.deepEqual(pat(2,p).notes,notes);
  assert.equal(M.song.sections[0].bars,2);
});
test('Original plays and exports the original length, without repeating the subject over borrowed bars',async()=>{
  fresh(); fugue();
  const saved=M.songJSON();
  original();
  assert.equal(engine().sections[0].bars,2);
  assert.equal((await w.S88ExportPage.plan(M.song,{mix:false,midi:'written'})).times.length,33);
  assert.equal(M.songJSON(),saved);
});
test('Remove restores a sparse subject in its original order',()=>{
  const s=structuredClone(fresh());
  const source=[{s:8,n:67,v:71},{s:0,n:60,v:98}];
  s.tracks[1].patterns[0].notes=source;
  assert.ok(Doc.load(s));
  apply(); remove();
  assert.deepEqual(pat().notes,source);
});
test('removing a derived voice track keeps the source original and remaining voices removable',async()=>{
  fresh(); fugue();
  const bass=M.song.transformLinks[0].targetTracks[3];
  assert.ok(await C.exec('track.remove',{t:bass},{confirmed:true}));
  assert.equal(M.song.transformLinks.length,1);
  remove();
  assert.deepEqual(pat().notes,notes);
  assert.equal(M.song.tracks.length,2);
});
test('cut and paste of a Fugue clip restores its binding without stranding voices',()=>{
  fresh(); fugue();
  assert.ok(C.exec('cell.copy',{t:1,at:0}));
  assert.ok(C.exec('cell.clear',{t:1,at:0}));
  assert.ok(C.exec('cell.paste',{t:1,at:0}));
  const p=M.song.scenes[0].pats[1];
  remove(1,p);
  assert.deepEqual(pat(1,p).notes,notes);
  assert.equal(M.song.tracks.length,2);
  fresh(); fugue();
  assert.ok(C.exec('cell.copy',{t:1,at:0}));
  assert.ok(C.exec('cell.clear',{t:1,at:0}));
  assert.ok(C.exec('track.add',{mode:0}));
  const t=M.song.tracks.length-1;
  assert.ok(C.exec('cell.paste',{t,at:0}));
  const pt=M.song.scenes[0].pats[t];
  remove(t,pt);
  assert.equal(M.song.tracks.length,3);
  assert.deepEqual(pat(2,pt).notes,notes);
});
test('splitting an augmented clip and moving its second half keeps original notes',()=>{
  fresh(16); apply(tile('augment'));
  assert.ok(C.exec('section.bars',{k:0,bars:2}));
  assert.ok(C.exec('cell.split',{t:1,at:1}));
  assert.ok(C.exec('track.add',{mode:0}));
  assert.ok(C.exec('cell.move',{t:1,at:1,to:0,toT:2}));
  const p=M.song.scenes[0].pats[2];
  remove(2,p);
  assert.deepEqual(pat(2,p).notes.map((/** @type {ReadNote} */ n)=>n.n),notes.slice(0,4).map(n=>n.n));
});
test('section.own and section.split keep reversible originals on single and multi-voice transforms',()=>{
  fresh(); fugue();
  assert.ok(C.exec('section.own',{k:0,tracks:[1]}));
  const pOwn=M.song.scenes.find((/** @type {{id:string}} */ x)=>x.id===M.song.sections[1].scene).pats[1];
  remove(1,pOwn);
  assert.deepEqual(pat(1,pOwn).notes,notes);
  for(const multi of [false,true]) {
    fresh(32); multi?fugue():apply();
    assert.ok(C.exec('section.split',{k:0,at:1}));
    const p1=M.song.scenes.find((/** @type {{id:string}} */ x)=>x.id===M.song.sections[1].scene).pats[1];
    remove(1,p1);
    assert.ok(pat(1,p1).notes.length>0);
    if(!multi) assert.deepEqual(pat(1,p1).notes.map((/** @type {ReadNote} */ n)=>n.n),notes.slice(4).map(n=>n.n));
  }
});
