import test from 'node:test';
import assert from 'node:assert/strict';
import {room} from './room/machine.mjs';
import {playing} from './room/sound.mjs';

const m = await room();
const {M,A,T,H,w,Doc,did,song,table,load} = m;
const {S88Cells:Cells,S88Chalk:K,S88Schema:S} = w;
const tr = (t=1) => M.song.tracks[t];
const slot = (t=1) => T.stands.slotAt(M.song,t);
const player = (t=1) => A.sessionState(M.song).players.find(p => p.t === t);
const body = (t=1) => T.at(table(),slot(t));
const read = () => JSON.parse(song());
const events = (s=M.song,t=1) => Cells.clips(s,t).flatMap(c => Cells.notes(s,t,c))
  .filter(h => !h.quiet).map(({at,note:n}) => [at*100+(n.o || 0),n.n,n.l,n.v]);
function fresh() { m.fresh(); A.selectTrack(1); }
async function go(id,args) {
  const r = await did(id,args);
  assert.equal(r.threw,'',id+' '+r.threw);
  assert(r.ok,id+' '+r.why);
  return r;
}
function one(r) {
  assert.equal(r.steps,1,r.id);
  Doc.undo();
  assert.deepEqual(read(),JSON.parse(r.was),r.id+' undo');
  Doc.redo();
  assert.deepEqual(read(),JSON.parse(r.now),r.id+' redo');
}
async function refused(id,args,why) {
  const r = await did(id,args);
  assert(!r.threw,r.threw);
  assert(!r.ok,id);
  assert.match(r.why || '',why);
  assert.equal(r.steps,0);
  assert(r.was === r.now,id+' changed the song');
}
const add = kind => go('room.add',{kind});
const note = () => go('note.add',{notes:[{s:0,n:60,l:1,v:80}]});
const draw = (a=0,z=8) => go('chalk.draw',{t:1,strokes:[{k:0,m:[a*32,6000,90,z*32,7200,90]}]});
const slice = (grid=2,triplets=false) => go('chalk.slice',{t:1,list:[0],grid,triplets,to:'key'});
const reload = () => load(JSON.stringify(S.readSong(read())));

test('Arrange takes the edited ink, the remaining notes agree in all views and survive another stroke',async()=>{
  fresh(); await go('stand.all'); A.selectTrack(1);
  await draw(); await slice();
  await go('session.switch',{t:1,k:0,p:1});
  assert.equal(player().patterns[player().playingPat].notes,4);
  const before = events();
  one(await go('note.edit',{i:1,n:81}));
  const edited = events();
  assert.equal(edited[1][1],81);
  assert.deepEqual(edited.filter((_,i)=>i!==1),before.filter((_,i)=>i!==1));
  assert.equal(K.of(tr()).strokes.length,3);
  assert.equal(K.of(tr()).lines.length,0);
  assert.equal(K.played(M.song),M.song);
  assert.deepEqual(events(A.audition.exportSong()),edited);
  reload(); await draw(10,12);
  assert.deepEqual(events().slice(0,4),edited);
  A.selectTrack(1);
  one(await go('pattern.clear'));
  assert.deepEqual(events(),[]);
  assert.equal(K.of(tr()).strokes.length,0);
  assert.equal((await playing(m,{song:K.played(M.song)})).render(.7).rms,0);
  reload(); await draw(12,14);
  assert.deepEqual(events().map(n=>n[0]),[1200]);
});

test('cutting a row never re-quantizes its surviving attacks',async()=>{
  fresh();
  await go('chalk.draw',{t:1,strokes:[{k:1,m:[0,6000,90,256,7200,90]}]});
  await go('session.switch',{t:1,k:0,p:1});
  const expected = events();
  expected[1][1] = 81;
  one(await go('note.edit',{i:1,n:81}));
  assert(K.saved(M.song,1));
  assert.equal(K.notes(M.song,1).length,expected.length-1);
  reload(); await draw(10,12);
  assert.deepEqual(events().slice(0,-1),expected);
});

test('Builder updates both the box and the pattern. Unknown hosts cannot replace the song',async()=>{
  fresh(); await go('stand.all');
  await go('builder.open',{id:'lullaby'}); await go('builder.toRoom');
  const box = s => s.parts.find(p => p.kind === 'box');
  const value = [{s:3,n:77,l:1,v:95}];
  await go('builder.notes',{part:box(M.song.labs.builder).id,len:16,value});
  one(await go('builder.toRoom'));
  assert.equal(tr(3).host.id,'builder');
  assert.deepEqual(events(M.song,3)[0],[300,77,1,95]);
  reload(); await go('builder.open',{t:3});
  assert.equal(box(M.song.labs.builder).notes[0].n,77);
  for (const id of ['fourth','unknown']) {
    const bad = read(), was = song();
    bad.tracks[3].host.id = id;
    assert.match(S.validate(bad).join(' '),/unknown.*host/i);
    assert.throws(()=>S.readSong(bad),/unknown.*host/i);
    M.loadSong(JSON.stringify(bad));
    assert(song() === was);
  }
});

test('Duplicate has its own instrument. Taking a shared body leaves both players',async()=>{
  fresh(); await go('stand.all'); await add('marimba');
  one(await go('track.duplicate',{t:3}));
  assert.notEqual(slot(3),slot(4));
  assert.equal(body(3).kind,body(4).kind);
  const s = read(), shared = slot(3);
  s.tracks[4].host.state.slot = shared;
  load(JSON.stringify(s));
  one(await go('room.take',{slot:shared}));
  assert.equal(M.song.tracks.length,5);
  assert.deepEqual([slot(3),slot(4)],[-1,-1]);
  assert(!T.at(table(),shared));
});

test('removal cleans up the speaker, remaps cables and restores pre-Room outputs',async()=>{
  fresh(); await go('stand.all'); await go('track.add',{mode:0});
  await go('seq.add',{kind:'stepseq',track:3});
  await go('seq.plug',{from:5,to:4,kind:'note'});
  one(await go('track.remove',{t:3})); reload();
  assert(!T.at(table(),4));
  assert(!table().cables.some(c=>c[2]===4));
  assert.deepEqual(S.validate(M.song),[]);
  const outputs = () => M.song.tracks.slice(0,2).map(t=>t.out || 0);
  const was = outputs();
  await go('room.add',{kind:'machine',lab:'DELAYLAB'});
  assert.notDeepEqual(outputs(),was);
  one(await go('track.remove',{t:T.stands.room(M.song)}));
  assert.deepEqual(outputs(),was);
  assert.equal(tr().roomOut,undefined);
});

test('first prop gets a dedicated Room, preserving the selected performance',async()=>{
  fresh(); await note(); const was = events();
  one(await add('pegwheel'));
  assert.equal(T.stands.room(M.song),2);
  assert.deepEqual(events(),was);
  assert(player());
  assert(!tr().host);
});

test('Session submits a queue request, shows acknowledged now/next and only prepares a take',async()=>{
  fresh(); await go('stand.all'); A.selectTrack(1);
  await go('pattern.new'); await go('transport.play'); H.frames(3);
  const calls = [], queue = M.queuePattern;
  M.queuePattern = (...a) => { calls.push(a); return queue(...a); };
  try {
    H.statusCur = [0,0,0]; H.frames(2);
    const r = await go('session.switch',{t:1,p:1,k:0});
    assert.deepEqual(calls,[[1,1]]);
    H.statusPatch = {queued:[-1,1,-1]}; H.frames(2);
    assert.deepEqual([player().playingPat,player().queuedPat],[0,1]);
    Doc.undo(); assert.equal(player().queuedPat,-1);
    assert.deepEqual(read(),JSON.parse(r.was));
    H.statusPatch = undefined; H.frames(2);
    const k = H.U.arrange.at;
    one(await go('session.record',{t:1,bars:2}));
    H.wait(10); H.frames(2);
    assert(!M.transport.rec);
    assert.equal(H.U.arrange.at,k);
    fresh(); assert.equal(player().queuedPat,-1);
  } finally {
    M.queuePattern = queue;
    H.statusCur = H.statusPatch = undefined;
    await did('transport.stop');
  }
});

test('triplet attacks and lengths survive the time lock, oversized slices are atomic',async()=>{
  for (const grid of [2/3,4/3]) {
    fresh();
    await go('track.lock',{t:1,to:'key',pull:100,grid:2,time:0});
    await draw(0,16); one(await slice(grid,true)); reload();
    const expected = Array.from({length:16/grid},(_,i)=>Math.round(i*grid*100));
    assert.deepEqual(events().map(n=>n[0]),expected);
    for (const n of events()) assert(Math.abs(n[2]-.88*grid)<.001);
    assert.equal(K.songGrid(M.song,tr(),{grid:2,triplets:true}),4/3);
  }
  fresh(); await draw(0,192);
  await refused('chalk.slice',{t:1,list:[0],grid:2/3,triplets:true},/256/);
});

function many(n) {
  const s = M.initSong(1);
  s.tracks = Array.from({length:n},(_,t)=>M.newTrack(t,{name:'T'+t,mode:0,level:80}));
  s.scenes[0].pats = s.tracks.map(()=>0);
  return s;
}
test('capacity and singleton checks run before either half of an edit',async()=>{
  load(JSON.stringify(many(31))); await go('stand.all');
  await refused('room.add',{kind:'marimba'},/track|full/i);
  const twin = read();
  twin.tracks[0] = structuredClone(twin.tracks[31]);
  assert.throws(()=>S.readSong(twin),/one Room/);
  load(JSON.stringify(many(32)));
  await refused('stand.all',{},/track|full/i);
  assert.throws(()=>S.readSong(many(33)),/32/);
  fresh(); await go('stand.all');
  while (table().things.length < T.MOST) await add('baffle');
  one(await go('track.add',{mode:0})); assert.equal(slot(3),-1);
  await refused('chalk.new',{kind:'flute'},/64|full/i);
  one(await go('track.duplicate',{t:1})); assert.equal(slot(2),-1);
  await refused('room.add',{kind:'marimba'},/64|full/i);
});

test('changing the remote body thaws the printed track in the same edit',async()=>{
  fresh(); await go('stand.all'); await go('stand.put',{t:1,kind:'piano'});
  const print = A.printTake; A.printTake = async()=>99;
  try { one(await go('track.freeze',{t:1})); }
  finally { A.printTake = print; }
  assert(tr().freeze);
  one(await go('room.set',{slot:slot(),key:'LID',value:11}));
  assert(!tr().freeze);
});

test('figure, print and Session follow direction, rests and the empty wheel',async()=>{
  fresh(); await go('stand.all'); A.selectTrack(1); await note();
  await go('seq.add',{kind:'stepseq',track:1});
  await go('seq.set',{slot:4,key:'dir',value:1});
  const fig = () => A.roomSequencers().find(x=>x.slot===4);
  one(await go('seq.print',{slot:4}));
  assert.deepEqual(fig().hits.map(h=>h.at),[15]);
  assert.deepEqual(tr().patterns.at(-1).notes.map(n=>n.s),[15]);
  await go('cell.set',{k:0,t:1,p:-1});
  assert.equal(player().playingPat,-1);
  assert.deepEqual(fig().hits,[]);
  fresh(); await go('stand.all'); await add('pegwheel');
  for (const step of [0,4,8,12]) await go('seq.togglePin',{slot:4,step});
  assert.deepEqual(fig().hits,[]);
  const wheel = T.at(table(),4);
  await go('builder.open',{slot:4});
  assert.deepEqual(M.song.labs.builder.parts.find(p=>p.kind==='hammer').notes,[]);
  one(await go('builder.toRoom'));
  assert.deepEqual(T.at(table(),4),wheel);
  fresh(); await go('stand.all'); await go('stand.put',{t:1,kind:'piano'});
  await go('room.roll',{slot:slot(),notes:[2,60,1,80],length:16});
  const roll = A.roomSequencers().find(x=>x.kind==='roll');
  assert.deepEqual(roll.hits.map(h=>h.at),[2]);
  assert.equal([...A.figureCycles(roll,0,64)].length,1);
});

test('reopening a fader or returning to keys restores a seat. Rows share a single projection',async()=>{
  fresh(); await go('track.level',{t:1,value:0}); await go('stand.all');
  assert.equal(slot(),-1);
  one(await go('track.level',{t:1,value:80})); assert(body());
  A.selectTrack(1);
  await go('track.mode',{v:3}); one(await go('track.mode',{v:0}));
  assert(body());
  load(JSON.stringify(many(24))); await go('stand.all');
  const state = T.state; let calls = 0;
  T.state = (...a) => { calls++; return state(...a); };
  try {
    for (let i=0;i<2;i++) M.song.tracks.forEach((_,t)=>A.roomSequencerForTrack(M.song,t));
    assert(calls<=1);
    calls = 0; await go('track.mute',{t:1}); assert.equal(calls,0);
  } finally { T.state = state; }
});

test('Canvas isolates a repeated pass and moves across distinct cells in one step',async()=>{
  fresh(); await note();
  const a = {t:1,at:16,n:60};
  await refused('chalk.noteMove',{...a,by:18},/pattern/i);
  const was = events();
  one(await go('chalk.noteLocal',a));
  assert.deepEqual(events(),was);
  one(await go('chalk.noteMove',{...a,by:2,up:1}));
  was[1] = [1800,61,1,80];
  assert.deepEqual(events(),was);
  fresh(); await note(); await go('section.add');
  await go('cell.newNotes',{t:1,k:1,len:16,open:false});
  const previous = events();
  one(await go('chalk.noteMove',{...a,at:112,by:18,up:2}));
  assert.deepEqual(previous.pop(),[11200,60,1,80]);
  assert.deepEqual(events(),[...previous,[13000,62,1,80]]);
});

test('Notation, Canvas, Arrange and Room share the same attacks before leaving', async () => {
  fresh();
  await go('stand.all');
  A.selectTrack(1);
  await draw();
  await slice();
  await go('session.switch', { t: 1, k: 0, p: 1 });
  const written = () => w.S88Score.fromSong(M.song, { includeMuted: true })
    .parts.find(p => p.trackIdx === 1).notes;
  const agree = () => {
    const notes = events();
    assert.deepEqual(written().map(x => [Math.round(x.t * 400), x.n]),
      notes.map(x => x.slice(0, 2)));
    assert.deepEqual(events(A.audition.exportSong()), notes);
    assert.equal(player().patterns[player().playingPat].notes, notes.length);
    assert.equal(K.played(M.song), M.song);
  };
  agree();
  const x = written()[1];
  one(await go('notation.note.edit', {
    t: 1, p: x.patternIdx, i: x.noteIdx, bar: 0, n: 81,
  }));
  assert.equal(events()[1][1], 81);
  assert.equal(K.of(tr()).strokes.length, 3);
  agree();
  one(await go('note.edit', { i: 0, n: 75 }));
  assert.equal(written()[0].n, 75);
  agree();
  await draw(10, 12);
  agree();
});
