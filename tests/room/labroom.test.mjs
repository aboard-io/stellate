// Real graph, document and WASM engine. No browser or audio device.
import test from 'node:test';
import assert from 'node:assert/strict';
import { A,C,Doc,Hosts,M,O,clone,engine,init,peak } from '../hosts-kit.mjs';

const { S88Schema: schema, S88Tabletop:T, S88Edits:E } = window;
const labs = Object.keys(M.LABS);
const valid = () => assert.deepEqual(schema.validate(M.song),[]);
const sockets = () => A.tabletop().things.filter(x=>x.insert).map(x=>x.insert);
const add = (lab,x=140,y=100) => {
  const a = { kind:'machine',lab,x,y };
  assert(C.when('room.add',a),C.whyNot('room.add',a));
  C.exec('room.add',a);
  valid();
};
const fresh = async () => {
  await init(2);
  C.exec('stand.put',{ t:0,kind:'piano',x:-130,y:-90 });
  return clone(M.song);
};

test('Each lab in an empty song and in the last available bus of a full band',async () => {
  await init(1);
  const empty = clone(M.song);
  let full = await fresh();
  while (full.tracks.length<A.maxTracks())
    full = O.applyAll(full,E.addTrack(full));
  full.buses = Array.from({length:M.MAX_BUSES},(_,g)=>M.newBus(g));
  Object.assign(full.buses.at(-1),{name:'Room',room:1,out:1});
  full.tracks[2].out = 1;
  full.tracks[0].sends = Array(M.MAX_BUSES).fill(0);
  full.tracks[0].sends[M.MAX_BUSES-1] = 36;
  for (const s of [empty,full]) for (const lab of labs) {
    Doc.load(s);
    const before = JSON.stringify(M.song);
    add(lab);
    const g = M.song.buses.length-1;
    assert.equal(Doc.history.length,1);
    assert.deepEqual(sockets(),['g'+g+'.0.'+lab]);
    assert.equal(M.song.buses[g].name,'Room');
    assert.deepEqual(M.song.buses[g].inserts,[M.insert({type:lab,cell:0})]);
    assert.equal(M.song.tracks[A.tabletopTrack()].out,g+1);
    if (s===full) {
      assert.equal(M.song.tracks[0].out,g+1);
      assert.equal(M.song.tracks[0].sends[g],0);
      assert.equal(M.song.tracks[1].out,s.tracks[1].out);
      assert.equal(M.song.buses[g].out,1);
    }
    Doc.undo();
    assert(JSON.stringify(M.song)===before);
  }
});

test('Series order, later players, save and reopen, middle removal and foreign sockets',async () => {
  const s = await fresh();
  s.buses = [M.newBus(0)];
  s.tracks[2].out = 1;
  s.tracks[1].inserts = [M.insert({type:'DELAYLAB'})];
  Doc.load(s);
  const chain = ['DELAYLAB',...labs.slice().reverse()];
  for (const [i,lab] of chain.entries()) add(lab,80*(i%5)-160,100+80*(i>>2));
  C.exec('stand.add',{kind:'snare'});
  Doc.load(schema.migrate(JSON.parse(JSON.stringify(M.song))));
  valid();
  assert.equal(M.song.tracks.at(-1).out,2);
  assert.equal(M.song.buses.length,2);
  const types = () => M.song.buses[1].inserts.map(x=>x.type);
  const ids = list => list.map((type,i)=>'g1.'+i+'.'+type);
  assert.deepEqual(types(),chain);
  assert.deepEqual(sockets(),ids(chain));
  const before = JSON.stringify(M.song);
  const slot = A.tabletop().things.find(q=>q.insert===sockets()[2]).slot;
  C.exec('room.take',{ slot });
  const remaining = chain.filter((_,i)=>i!==2);
  valid();
  assert.deepEqual(types(),remaining);
  assert.deepEqual(sockets(),ids(remaining));
  assert(!T.at(A.tabletop(),slot));
  Doc.undo();
  assert(JSON.stringify(M.song)===before);
  const insert = 't1.0.DELAYLAB';
  const shelf = () => window.S88HudTray.addShelves(T).flatMap(q=>q.items)
    .filter(q=>q.args.kind==='machine');
  await import('../../ui/room/hud/tray.js');
  assert.equal(shelf()[labs.length].args.insert,insert);
  C.exec('room.add',{kind:'machine',insert});
  assert.equal(shelf().length,labs.length);
  C.exec('room.take',{slot:A.tabletop().things.at(-1).slot});
  assert.equal(M.song.tracks[1].inserts[0].type,'DELAYLAB');
  assert.deepEqual(types(),chain);
});

test('Taking the last machine leaves the empty Room bus connected',async () => {
  await init(1);
  add('DELAYLAB');
  const before = JSON.stringify(M.song);
  const t = A.tabletopTrack();
  C.exec('room.take',{slot:A.tabletop().things.find(q=>q.insert).slot});
  valid();
  assert.deepEqual(sockets(),[]);
  assert.equal(M.song.buses[0].name,'Room');
  assert.deepEqual(M.song.buses[0].inserts,[]);
  assert.equal(M.song.tracks[t].out,1);
  Doc.undo();
  assert(JSON.stringify(M.song)===before);
});

test('No partial edit for exhausted buses, effects, a loop or a full Room',async () => {
  const s = await fresh();
  const refused = (song,re) => {
    Doc.load(song);
    const a = { kind:'machine',lab:'PITCHLAB' };
    assert(!C.when('room.add',a));
    assert.match(C.whyNot('room.add',a),re);
    C.exec('room.add',a);
    assert.equal(Doc.history.length,0);
  };
  refused({...s,buses:Array.from({length:M.MAX_BUSES},(_,i)=>M.newBus(i))},/bus/i);
  refused({...s,limits:{effects:1}},/inserts/i);
  const loop = clone(s);
  loop.buses = [M.newBus(0,{out:2}),M.newBus(1,{name:'Room',room:1})];
  loop.tracks[2].out = 1;
  refused(loop,/already feeds/i);
  s.tracks[2].host.state.things = Array.from({length:T.MOST},(_,slot)=>({
    kind:'ball',slot,x:30*(slot%10),y:30*(slot/10|0),turn:0,set:{}
  }));
  refused(s,/room holds/i);
});

test('Stereo engine render through each lab, bypass and a single series chain',async () => {
  const base = await fresh();
  base.tracks[0].patterns[0].notes = [0,2,4,6,8,10,12].map((s,i)=>
    M.note({s,n:60+i,l:2,v:100}));
  async function play(s,seconds) {
    const e = await engine(Hosts.expand(s,false));
    e.call('play','SONG');
    const {l,r} = e.stereo(seconds);
    assert(peak(l)>.001 && peak(r)>.001);
    return [Buffer.from(l.buffer),Buffer.from(r.buffer)];
  }
  const same = (a,b) => a.every((ch,i)=>ch.equals(b[i]));
  const dry = await play(base,1.3);
  for (const lab of labs) {
    // The stock Beatlab program fires at the two-bar boundary.
    const seconds = lab==='BEATLAB' ? 5 : 1.3;
    const reference = seconds===5 ? await play(base,seconds) : dry;
    Doc.load(base);
    add(lab);
    assert(!same(await play(M.song,seconds),reference),lab+' is audible');
    C.exec('insert.bypass',{g:0,slot:0});
    assert(same(await play(M.song,seconds),reference),lab+' bypass');
  }
  Doc.load(base);
  const chain = ['DELAYLAB','FUZZLAB','FILTERLAB'];
  chain.forEach((lab,i)=>add(lab,90*i,100));
  const expected = clone(base);
  expected.tracks[0].out = expected.tracks[2].out = 1;
  expected.buses = [M.newBus(0,{inserts:chain.map(type=>M.insert({type}))})];
  const actual = await play(M.song,1.3);
  assert(same(actual,await play(expected,1.3)));
  expected.buses[0].inserts.reverse();
  assert(!same(actual,await play(expected,1.3)));
});

test('Pad sends that reach the machine bus cannot double a seated kit',async () => {
  await init(1);
  add('DELAYLAB');
  const s = clone(M.song);
  s.buses.push(M.newBus(1,{out:1}),M.newBus(2));
  Object.assign(s.tracks[0],{mode:3,kit:[M.patch({strip:{sends:[100,65,31]}})]});
  Doc.load(s);
  C.exec('stand.put',{t:0,kind:'speaker'});
  assert.deepEqual(M.song.tracks[0].kit[0].strip.sends,[0,0,31]);
  Doc.undo();
  assert.deepEqual(M.song.tracks[0].kit[0].strip.sends,[100,65,31]);
});

test('Adding a second machine preserves the bus routing',async () => {
  await fresh();
  add('DELAYLAB');
  const s = clone(M.song);
  s.buses.push(M.newBus(1));
  s.buses[0].sends = [0,100];
  s.tracks[2].out = 2;
  Doc.load(s);
  add('FILTERLAB',-140);
  assert.equal(M.song.buses[0].out,0);
  assert.equal(M.song.buses[0].sends[1],100);
});

test('Song reverb stays separate even when both buses have the same name',async () => {
  const {readFileSync} = await import('node:fs');
  const s = JSON.parse(readFileSync(new URL('../../ui/songs/band-bossa.json',import.meta.url)));
  Doc.load(schema.migrate(s));
  C.exec('stand.all',{});
  const prior = clone(M.song), g = prior.buses.length;
  const cabinet = A.tabletop().things.find(q=>q.insert==='g1.0.VERBLAB');
  assert(cabinet);
  C.exec('room.take',{slot:cabinet.slot});
  assert.deepEqual(M.song.buses,prior.buses);
  Doc.undo();
  add('DELAYLAB');
  assert.equal(M.song.buses.length,g+1);
  assert.deepEqual(M.song.buses.slice(0,g),prior.buses);
  assert.deepEqual(M.song.tracks.map(q=>q.sends),prior.tracks.map(q=>q.sends));
  C.exec('bus.rename',{g,value:'Band'});
  Doc.load(schema.migrate(clone(M.song)));
  add('FILTERLAB',-140);
  assert.equal(M.song.buses[g].inserts.length,2);
  assert.deepEqual(M.song.buses.slice(0,g),prior.buses);
});

for (const id of ['stand.leave','room.off']) test(id+' restores each output',async () => {
  const s = await fresh();
  s.buses = [M.newBus(0)];
  s.tracks[0].out = 1;
  Doc.load(s);
  add('FUZZLAB');
  C.exec(id,id==='room.off'?{}:{t:0});
  assert.equal(M.song.tracks[0].out,1);
  if (id==='room.off') assert.equal(M.song.tracks[2].out,0);
  Doc.undo();
  assert.equal(M.song.tracks[0].out,2);
});
