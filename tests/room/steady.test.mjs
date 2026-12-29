import test from 'node:test';
import assert from 'node:assert/strict';
import { room } from './machine.mjs';
import { playing } from './sound.mjs';
import { measure, seat } from './steady.mjs';

/** @typedef {import('./steady.mjs').SongData} SongData */
/** @typedef {Awaited<ReturnType<typeof playing>>} PlayingEngine */
/** @typedef {{ L: Float32Array<ArrayBuffer>, R: Float32Array<ArrayBuffer> }} StereoAudio */

const EARS = /** @type {const} */ (['L','R']);
const m = await room();
/** @param {StereoAudio} a @param {StereoAudio} b */
const same = (a,b) => EARS.every(ear => Buffer.from(a[ear].buffer).equals(Buffer.from(b[ear].buffer)));
/** @param {PlayingEngine} e @param {SongData} s */
const set = (e,s) => assert.equal(e.call('setSong',JSON.stringify(m.w.S88Hosts.expand(s,false))),true);
/** @param {string} id @param {object} [args] @returns {Promise<SongData>} */
const edit = async (id,args) => {
  const r = await m.did(id,args);
  assert(r.ok, id + ' ' + (r.why || r.threw));
  /** @type {SongData} */
  const parsed = JSON.parse(r.now);
  return parsed;
};

test('Piano, bandoneon, pizzicato, fiddle and a band keep their mix in the Room',async()=>{
  for (const id of [0,23,45,110,'six-in-a-room.json']) {
    const q = await seat(m,id);
    q.seconds = 1.6;
    const a = await measure(m,q.arrange,q);
    for (const song of [q.seated,await edit('room.size',{ w:2400,d:3000,h:1200,walls:'STONE' })]) {
      const b = await measure(m,song,q);
      assert(Math.abs(b.lufs-a.lufs)<=1 && b.peak<=a.peak+1,id+' '+(b.lufs-a.lufs)+' LU');
      assert(!same(a,b),id+' has air');
    }
    const direct = await edit('room.listen',{direct:true});
    assert(same(a,await measure(m,direct,q)),id+' Direct');
  }
});

test('Direct is one saved, reversible switch in SPL',async()=>{
  const r = await m.script('stand.all\nroom.listen direct=true');
  assert(r.ok,r.error);
  assert(m.table().direct);
  m.load(r.now);
  assert(m.table().direct);
  await edit('room.listen');
  assert(!m.table().direct);
  m.Doc.undo();
  assert(m.table().direct);
});

test('Old seats recover the original patch, new Room players keep their model',async()=>{
  const q = await seat(m,45), tr = q.seated.tracks[1], slot = tr?.stands;
  assert(tr && slot != null);
  tr.host = { id:'stand',v:1,name:'Violin',notes:'KEYS',state:{slot} };
  delete tr.stands;
  const table = q.seated.tracks.find(t=>t.host?.id==='tabletop')?.host?.state;
  assert(table?.things);
  for (const o of table.things) if (o.seq) delete o.seq.follow;
  m.load(JSON.stringify(q.seated));
  assert.equal(m.M.song.tracks[1].stands,slot);
  assert(!m.M.song.tracks[1].host);
  const direct = await edit('room.listen',{direct:true});
  assert(same(await measure(m,q.arrange,q),await measure(m,direct,q)));
  m.fresh();
  const fresh = await edit('stand.add',{kind:'piano'});
  m.load(JSON.stringify(fresh));
  assert.equal(m.M.song.tracks.at(-1).host.id,'stand');
});

test('The keys move, and a bolt lets the prepared strings play',async()=>{
  const q = await seat(m,0), slot = q.seated.tracks[1]?.stands;
  assert(slot != null);
  const e = await playing(m);
  e.render(.1);
  assert(m.T.more(e.status().tabletop,slot)[60-21]&64);
  const prepared = await edit('room.lay',{slot,what:'bolt',key:60,along:40});
  q.seconds=1.6;
  const a = await measure(m,q.seated,q), b = await measure(m,prepared,q);
  assert(!same(a,b));
  assert(Math.abs(b.lufs-a.lufs)<3,'prepared change '+(b.lufs-a.lufs)+' LU');
  set(e,prepared);
  assert(e.render(.2).rms>1e-4);
  set(e,q.seated);
  assert(e.render(.1).rms>1e-4);
});

test('Entering, switching and leaving keep the held waveform continuous',async()=>{
  const q = await seat(m,0), direct = await edit('room.listen',{direct:true});
  const ref = await playing(m,{song:q.arrange}), e = await playing(m,{song:q.arrange});
  for (const song of [null,q.seated,direct,q.seated,q.arrange]) {
    if (song) set(e,song);
    const a = ref.render(.08,true), b = e.render(.08,true);
    for (const ear of EARS) {
      const aEar = a[ear], bEar = b[ear];
      assert(aEar && bEar);
      const error = bEar.reduce((high,x,i)=>Math.max(high,Math.abs(x-(aEar[i] ?? 0))),0);
      assert(error<a.peak*.1,'peak error '+error+' against '+a.peak);
      if (song===direct || song===q.arrange) assert(bEar.slice(-128).every((x,i)=>x===aEar.at(i-128)));
    }
  }
});

test('A single seat starts at unity and follows the same pan, insert, lane, mute and solo',async()=>{
  const q = await seat(m,0);
  const tr = q.arrange.tracks[1];
  assert(tr && tr.patterns?.[0]);
  tr.pan = 57;
  tr.inserts = [m.M.insert({type:'DELAYLAB',mix:24})];
  tr.patterns[0].lanes = [{dst:'LEVEL',on:1,play:'LOOP',vals:Array.from({length:16},(_,i)=>i<4?110:60)}];
  m.load(JSON.stringify(q.arrange));
  /** @type {SongData} */
  const plain = JSON.parse(m.song());
  const song = await edit('stand.put',{t:1,kind:'piano'});
  assert.equal(m.T.value(m.T.at(m.table(),song.tracks[1]?.stands),'LOUD'),50);
  const direct = await edit('room.listen',{direct:true});
  for (const state of [{level:70},{solo:1},{mute:1}]) {
    for (const s of [plain,song,direct]) {
      assert(s.tracks[1]);
      Object.assign(s.tracks[1],state);
    }
    const options = {from:0,seconds:1};
    const a = await measure(m,plain,options), b = await measure(m,song,options);
    assert(same(a,await measure(m,direct,options)));
    assert(Math.abs(a.lufs-b.lufs)<1 && b.peak<=a.peak+1);
    if (state.mute) assert(b.peak < -80);
  }
});
