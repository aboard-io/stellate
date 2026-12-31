import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const H = createRequire(import.meta.url)('./headless').boot();
await H.ready;
const { S88: M, S88C: C, S88App: A, S88Doc: D, S88Ops: O, S88Chalk: K, S88Lock: L, S88Cells: Cells } = window;
await A.chalk.ready(); await A.worldReady();
const run = (id, args) => assert.notEqual(C.exec(id,args),false,id);
const put = (id, bar = 1, beats = 4) => run('sticky.put',{ t:0,id,bar,beats,amount:100 });
const draw = (t,...strokes) => run('chalk.draw',{t,strokes});
const init = () => C.exec('song.init',{}, {confirmed:true});
const bass = async () => {
  await init();
  run('chalk.new',{kind:'bass'});
  run('track.move',{from:M.song.tracks.length-1,to:0});
};
test('a pen window through a long progression keeps the chord under every track',async()=>{
  await bass();
  const s=O.clone(M.song);
  s.progs[0].chords=['I','IV','V'].map(deg=>({deg,q:'MAJ',beats:7}));
  s.sections=[{scene:s.scenes[0].id,bars:36}];
  s.scenes[0].prog=s.progs[0].id;
  D.load(s);
  const chords=()=>Array.from({length:144},(_,i)=>L.chordAt(M.song,i*4).id);
  const before=chords();
  draw(0,K.stroke(1,[[18*16,4800,90]]));
  assert(M.song.sections.length>1);
  assert.deepEqual(chords(),before);
  D.undo(); assert.equal(M.song.sections.length,1);
});
test('saved DEGREE part under an edited chord', () => {
  H.reset();
  const s = M.song, t = s.tracks.findIndex(tr => tr.mode === 0 && tr.follow === 'DEGREE');
  const prog = {...s.progs[0], chords:[{root:'C',q:'MAJ',beats:4},{root:'F',q:'MAJ',beats:4}]};
  delete prog.home;
  D.dispatch([O.set(['key'],0),O.set(['scale'],'MAJOR'),O.set(['progs'],[prog]),O.set(['scenes'],s.scenes.map(sc=>({...sc,prog:prog.id})))]);
  run('track.lock',{t,to:'key',pull:100,time:0});
  draw(t,K.stroke(0,[[20,6000,90]]));
  assert(K.saved(M.song,t),'pen writes immediately');
  run('chord.root',{p:0,i:1,value:7});
  assert(!K.saved(M.song,t));assert.equal(K.of(M.song.tracks[t]).strokes.length,1);
  D.undo();assert(K.saved(M.song,t));
  D.load(JSON.parse(JSON.stringify(M.song)));
  assert(K.saved(M.song,t),'saved pattern and drawing still agree');
  run('chord.root',{p:0,i:1,value:7});
  const w = K.played(M.song);
  const hit = Cells.clips(w,t).flatMap(c=>Cells.notes(w,t,c)).find(h=>h.note.ink);
  assert.equal(w,M.song,'the chord change plays the pattern until an explicit rewrite');
  assert(hit);
  assert(!K.saved(M.song,t)); run('chalk.set',{t,how:K.of(M.song.tracks[t]).how}); assert(K.saved(M.song,t));
});
for (const [id,param,mode,lo,hi,want] of [['swell','level','offset',0,100,0],['warm-drive','drive','offset',0,100,100],['swell','level','override',50,90,0]]) {
  test(id+' on '+mode,async()=>{
    await init();
    run('auto.add',{track:0,param,lo,hi,points:[{bar:0,val:.5},{bar:5,val:.5}]});
    if(mode==='offset') run('auto.mode',{id:M.song.automation[0].id,mode});
    const dry = M.songJSON();
    put(id);
    const [l] = JSON.parse(M.songForEngine()).autos;
    const actual = (l.add ? O.get(M.song,l.to[0].p) : l.lo) + (l.pts[l.pts.indexOf(1.0125)+1] - (l.add?.5:0))*(l.hi-l.lo);
    assert(Math.abs(actual-want)<.1, String(actual));
    run('sticky.remove',{t:0,i:0}); assert.equal(M.songJSON(),dry);
  });
}
test('audio conversion stops the hidden lane',async()=>{
  await init(); put('pump'); run('track.select',{t:0}); run('track.mode',{v:3});
  assert.equal(M.song.tracks[0].mode,4);
  assert.equal(A.sticky.plan(M.song).lanes.length,0);
});
test('duplicate cannot add lane 65',async()=>{
  await init(); put('pump');
  const s=H.clone(M.song);
  s.automation=Array.from({length:63},(_,i)=>({id:'a'+i,on:1,target:{track:0,param:'pan'},points:[{bar:0,val:.5}]}));
  D.load(s); assert.equal(A.sticky.plan(M.song).lanes.length,64);
  const n=M.song.tracks.length;
  assert.equal(C.exec('track.duplicate',{t:0}),false);
  assert.equal(M.song.tracks.length,n);
});
test('cut, copy and move carry sticky spans, saved ranges and strokes',async()=>{
  await bass(); run('section.bars',{k:0,bars:8});
  put('pump',3,8); put('filter-sweep',6);
  draw(0,K.stroke(0,[[56,6000,90],[72,6400,80]]),K.stroke(0,[[96,6200,80]]));
  assert(K.saved(M.song,0),'pen writes immediately');
  const tr=()=>M.song.tracks[0], bars=()=>tr().stickies.map(n=>[n.bar,n.beats]);
  run('section.bars',{k:0,bars:4});
  assert.deepEqual(bars(),[[3,4]]);
  assert.deepEqual(K.points(tr().chalk.strokes[0]).at(-1),[64,6200,85]);
  assert.equal(tr().chalk.strokes.length,1);
  const grid=()=>Cells.clips(M.song,0).flatMap(c=>Cells.notes(M.song,0,c)).filter(h=>h.note.ink).map(h=>[h.at,h.note.l]);
  assert.deepEqual(grid(),[[56,16]]);
  assert(K.saved(M.song,0));
  const [l]=A.sticky.plan(M.song).lanes;
  assert.equal(window.S88Automation.eval(l,3.96),tr().level/100);
  run('sticky.amount',{t:0,i:0,amount:50});
  run('sticky.size',{t:0,i:0,beats:3});run('sticky.size',{t:0,i:0,beats:4});
  run('section.move',{k:0,to:1,copy:true});
  assert.deepEqual(bars(),[[3,4],[7,4]]);
  assert.deepEqual(tr().chalk.put,[3,1,7,1]);
  assert.deepEqual(grid(),[[56,16],[120,16]]);
  assert(K.saved(M.song,0));
  run('sticky.remove',{t:0,i:0});
  run('section.move',{k:1,to:0});
  assert.deepEqual(bars(),[[3,4]]);
  D.undo(); assert.deepEqual(bars(),[[7,4]]);
});
test('tempo leaves line and roll saved',async()=>{
  await bass(); run('song.bpm',{value:120});
  const line=(/** @type {number} */ k)=>K.stroke(k,Array.from({length:40},(_,i)=>[i*.35,6400+(i%2?45:-35),90]));
  draw(0,line(0));
  run('chalk.layer',{t:0,add:true});
  draw(0,line(3));
  assert(K.saved(M.song,0),'pen writes immediately'); const before=K.notes(M.song,0);
  assert(before.some(n=>n.bend?.length>2) && before.length>4);
  run('song.bpm',{value:140}); assert(K.saved(M.song,0)); assert.deepEqual(K.notes(M.song,0),before);
  D.load(JSON.parse(M.songJSON()));assert(K.saved(M.song,0));assert.deepEqual(K.notes(M.song,0),before);
});
test('export uses the active Canvas performance without saving',async()=>{
  await bass(); draw(0,K.stroke(0,[[2,6200,90]]));
  const before=M.songJSON(), tr=M.song.tracks[0];
  A.audition.hold('chalk',{t:0,p:0,pat:tr.patterns[0],stays:true,always:true,play:K.played});
  await import('../ui/export-core.js');
  window.S88Export=globalThis.S88Export;
  await import('../ui/export-page.js');
  const web=window.S88Web, worker=globalThis.Worker, offline=A.renderOffline;
  delete A.renderOffline; // exercise the browser worker instead of the headless renderer
  window.S88Web={exportRoms:async()=>({}),engineTag:'?worker-test'};
  globalThis.Worker=class {
    constructor(/** @type {string} */ url) {
      assert.equal(url,'export-worker.js?worker-test');
    }
    postMessage({job}) { this.onmessage({data:{done:{job}}}); }
    terminate() {}
  };
  try {
    const {job}=await window.S88ExportPage.run({mix:true,stems:true,midi:'played',musicxml:'played'},{keep:true});
    const expected=JSON.parse(M.songForEngine(K.played(M.song))).tracks[0].patterns;
    assert.deepEqual(expected,JSON.parse(M.songForEngine(M.song)).tracks[0].patterns);
    assert.deepEqual(job.song.tracks[0].patterns,expected);
    assert.equal(M.songJSON(),before);
  } finally { A.audition.hold('chalk');window.S88Web=web;globalThis.Worker=worker;A.renderOffline=offline; }
});
test('re-routing skips the lane and undo restores it',async()=>{
  await init(); put('pump');
  const to=M.song.tracks.findIndex((_,i)=>!window.S88Edits.whyNotInto(M.song,0,i)); run('track.playsInto',{t:0,value:to+1});
  assert.equal(A.sticky.plan(M.song).lanes.length,0);
  D.undo();assert.equal(A.sticky.plan(M.song).lanes.length,1);
  const s=H.clone(M.song);s.tracks[0].host={id:'rack'};
  assert.equal(A.sticky.plan(s).lanes.length,0);
});
test('duplicate cannot bypass a temporary insert',async()=>{
  await init();put('filter-sweep');
  const s=H.clone(M.song), n=s.tracks.length;
  s.limits={...s.limits,effects:M.dspLoad({...s,tracks:A.sticky.plan(s).tracks}).load};
  D.load(s);
  assert.equal(C.exec('track.duplicate',{t:0}),false);assert.equal(M.song.tracks.length,n);
});

test('moving sections carries the synchronized line and pattern',async()=>{
  await bass();
  run('section.move',{k:0,to:1,copy:true});
  draw(0,K.stroke(0,[[2,6000,90]]));
  run('section.move',{k:0,to:1});
  assert.equal(K.points(M.song.tracks[0].chalk.strokes[0])[0][0],window.S88Edits.songBars(M.song)*8+2);
  assert(K.saved(M.song,0));
});
test('only active lanes count toward the engine limit',async()=>{
  await init();put('pump');
  const s=H.clone(M.song);
  s.automation=Array.from({length:63},(_,i)=>({id:'a'+i,on:i?1:0,target:{track:0,param:'pan'},points:[{bar:0,val:.5}]}));
  D.load(s);
  run('track.duplicate',{t:0});
  assert.equal(JSON.parse(M.songForEngine()).autos.length,64);
});
test('video sends the synchronized performance to the offline engine',async()=>{
  await bass();draw(0,K.stroke(0,[[2,6200,90]]));
  const tr=M.song.tracks[0], host=window.S88Host, vid=A.vid, {ready,playing}=vid;
  const {encoder}=host, {offline}=M;
  let input;
  A.audition.hold('chalk',{t:0,p:0,pat:tr.patterns[0],stays:true,play:K.played});
  try {
    vid.ready=()=>true;vid.playing=()=>false;
    host.encoder=async()=>({});
    // Stop after the song handoff, before the first frame or download.
    M.offline=()=>({call(cmd,s){if(cmd==='setSong')input=JSON.parse(s);return false;}});
    await A.render.start();
    assert(input,A.render.last);
    assert.deepEqual(input.tracks[0].patterns,JSON.parse(M.songForEngine(K.played(M.song))).tracks[0].patterns);
  } finally {
    A.audition.hold('chalk');Object.assign(vid,{ready,playing});host.encoder=encoder;M.offline=offline;
  }
});

for(const id of ['pump','tremolo'])test(id+' reaches full depth on an offset lane',async()=>{
  await init();
  run('auto.add',{track:0,param:'level',points:[{bar:0,val:.5},{bar:2,val:.5},{bar:4,val:1}]});
  run('auto.mode',{id:M.song.automation[0].id,mode:'offset'});
  run('sticky.put',{t:0,id,bar:1,beats:4,amount:80});
  const [line]=A.sticky.plan(M.song).lanes;
  const at=bar=>window.S88Automation.place(line,bar,.8);
  assert(Math.abs(Math.min(...line.points.map(q=>at(q.bar)))-.16)<.001);
  assert.equal(at(2),.8);
  assert.equal(at(2.5),.925);
  assert.equal(at(3),1);
});
test('an audio track retains the dormant drawing without writing a MIDI clip',async()=>{
  await bass();draw(0,K.stroke(0,[[3,6200,93]]));
  run('track.select',{t:0});run('track.mode',{v:3});
  const s=M.song;
  assert.equal(s.tracks[0].mode,4);
  assert(s.tracks[0].chalk?.strokes.length);
  assert.equal(K.drawn(s).includes(0),false);
  assert.equal(K.played(s),s);
  D.undo();assert(K.drawn(M.song).includes(0));
});
test('frozen stickies stay dormant',async()=>{
  await init();put('pump');
  const s=H.clone(M.song);s.tracks[0].freeze={};
  assert.equal(A.sticky.plan(s).lanes.length,0);
});
test('ending on the cut leaves no mark or note in the next section',async()=>{
  await bass();run('section.bars',{k:0,bars:4});
  draw(0,K.stroke(0,[[0,6000,90],[64,6000,90]]));
  assert(K.saved(M.song,0),'pen writes immediately');
  run('section.move',{k:0,to:1,copy:true});
  run('section.bars',{k:0,bars:2});
  const marks=M.song.tracks[0].chalk.strokes.map(q=>K.points(q).map(p=>p[0]));
  const grid=Cells.clips(M.song,0).flatMap(c=>Cells.notes(M.song,0,c)).filter(h=>h.note.ink).map(h=>[h.at,h.note.l]);
  assert.deepEqual({marks,grid},{marks:[[0,32],[32,96]],grid:[[0,64],[32,64]]});
});
test('grid edits retire the corresponding mark',async()=>{
  await bass();draw(0,K.stroke(0,[[4,6000,90]]));assert(K.saved(M.song,0),'pen writes immediately');
  const p=M.song.tracks[0].patterns.findIndex(p=>p.notes.some(n=>n.ink));
  for(const [field,value] of Object.entries({n:67,l:2,v:50,o:20,ink:0})){
    D.dispatch([O.set(['tracks',0,'patterns',p,'notes',0,field],value)]);
    assert.equal(K.of(M.song.tracks[0]).strokes.length,0,field);D.undo();assert(K.saved(M.song,0));
  }
});
test('marks beyond the arrangement do not count',async()=>{
  await bass();
  const past=K.stroke(0,[[window.S88Edits.songBars(M.song)*16+4,6000,90]]);
  draw(0,K.stroke(0,[[4,6000,90]]));assert(K.saved(M.song,0),'pen writes immediately');
  draw(0,past);assert(K.saved(M.song,0));assert.equal(K.notes(M.song,0).length,1);
});

test('a dot at the boundary belongs to the next section',async()=>{
  await bass();run('section.bars',{k:0,bars:4});
  run('section.move',{k:0,to:1,copy:true});
  draw(0,K.stroke(0,[[10,6000,90],[64,6200,90],[64,6300,90]]),K.stroke(0,[[64,7000,90]]));
  run('section.bars',{k:0,bars:2});
  const q=M.song.tracks[0].chalk.strokes;
  assert.equal(q.length,2);
  assert.deepEqual(K.points(q[1]),[[32,7000,90]]);
});

test('a copy in other bars is a part of its own, and a silenced note is missing from the drawing', async () => {
  await bass(); draw(0, K.stroke(0, [[4, 6000, 90]])); assert.equal(K.of(M.song.tracks[0]).strokes.length,1); assert(K.saved(M.song, 0));
  const p = M.song.tracks[0].patterns.findIndex(q => q.notes.some(n => n.ink));
  D.dispatch([O.set(['tracks', 0, 'patterns', p, 'notes', 0, 'p'], 0)]); assert.equal(K.of(M.song.tracks[0]).strokes.length,0,'silenced');
  D.undo(); assert(K.saved(M.song, 0));
  const kept = Cells.kept(M.song, 0, 0), r = Cells.paste(M.song, 0, 2, kept);
  D.dispatch(r.ops);
  const at = s => Cells.clips(s, 0).flatMap(c => Cells.notes(s, 0, c)).filter(h => h.note.ink).map(h => h.at);
  assert.deepEqual(at(M.song), [4]); assert(K.saved(M.song, 0), 'copied');
  assert.deepEqual(at(K.played(M.song)), [4]);
  const copies=()=>Cells.clips(M.song,0).flatMap(c=>Cells.notes(M.song,0,c))
    .filter(h=>!h.note.ink).map(h=>h.at);
  assert.deepEqual(copies(),[36]);
  draw(0, K.stroke(0, [[40, 6700, 90]]));
  const every = s => Cells.clips(s, 0).flatMap(c => Cells.notes(s, 0, c)).map(h => h.at);
  assert.deepEqual(every(K.played(M.song)), [4, 36, 40]);
  assert.equal(K.of(M.song.tracks[0]).strokes.length,2); assert.deepEqual(every(M.song), [4, 36, 40]); assert(K.saved(M.song, 0));
});
test('a file of notes uses the pattern already written by Canvas', async () => {
  await bass(); draw(0, K.stroke(0, [[4, 6000, 90]])); assert(K.saved(M.song, 0));
  const tr = M.song.tracks[0];
  A.audition.hold('chalk', { t: 0, p: 0, pat: tr.patterns[0], stays: true, always: true, play: K.played, exportSong: K.played });
  assert.equal(JSON.stringify(A.audition.exportSong()), M.songJSON());
  A.audition.hold('chalk', null);
});
