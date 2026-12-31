import test from 'node:test';
import assert from 'node:assert/strict';
import { room } from './machine.mjs';
import { readFileSync } from 'node:fs';
import { engine, playing } from './sound.mjs';
import { measure, seat } from './steady.mjs';

/** @typedef {import('./steady.mjs').SongData} SongData */
/** @typedef {Awaited<ReturnType<typeof playing>>} PlayingEngine */
/** @typedef {{ L: Float32Array<ArrayBuffer>, R: Float32Array<ArrayBuffer> }} StereoAudio */
/** @typedef {{ slot?: number; things?: Array<{ slot?: number; seq?: { follow?: unknown } }>; room?: { mix: number }; direct?: boolean }} TabletopHostState */
/** @typedef {{ notes?: Array<{ s: number; n: number; l: number; v: number; w?: string }> }} PatternWithNotes */

/** @param {unknown} v @returns {v is TabletopHostState} */
function isTabletopState(v) { return typeof v === 'object' && v !== null; }
/** @param {unknown} v @returns {v is PatternWithNotes} */
function hasPattern(v) { return typeof v === 'object' && v !== null; }

const EARS = /** @type {const} */ (['L','R']);
const m = await room();
/** @param {StereoAudio} a @param {StereoAudio} b */
const same = (a,b) => EARS.every(ear => Buffer.from(a[ear].buffer).equals(Buffer.from(b[ear].buffer)));
/** @param {PlayingEngine} e @param {SongData} s */
const set = (e,s,opening=0) => assert.equal(e.call('setSong',JSON.stringify(m.w.S88Hosts.expand(s,false)),opening),true);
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

test('legacy seats open at unity and legacy drum panels follow even without acoustic players',async()=>{
  for (const id of [60,58,80,14,11]) {
    const q = await seat(m,id), song = q.seated, tr = song.tracks[1];
    assert(tr);
    const table = song.tracks.find(t=>t.host?.id==='tabletop')?.host?.state;
    assert(table?.things);
    const slot = tr.stands;
    assert(slot !== undefined);
    const thing = m.T.at(table,slot);
    if (id !== 80 && id !== 14) {
      tr.host = {id:'stand',v:1,notes:'KEYS',state:{slot}};
      delete tr.stands;
    }
    thing.set = {};
    const panel = table.things.find(o=>o.seq);
    assert(panel?.seq);
    delete panel.seq.follow;
    m.load(JSON.stringify(song));
    const dial = m.T.kind(thing.kind).dials.find((/** @type {{ id: string }} */ d)=>['LEVEL','LOUD'].includes(d.id));
    if (dial) assert.equal(m.T.value(m.T.at(m.table(),thing.slot),dial.id),50,thing.kind);
    assert.equal(m.T.at(m.table(),panel.slot).seq.follow,true);
    const once = m.song();
    const a = await measure(m,q.arrange,q), b = await measure(m,JSON.parse(once),q);
    assert(Math.abs(a.lufs-b.lufs)<1.5,thing.kind+' '+(b.lufs-a.lufs));
    m.load(once);
    assert.equal(m.song(),once);
  }
});

test('the pair adds audible room and the mix stays within 1.5 LU through full travel',async()=>{
  for (const id of [0,11,40,56,80,115,'six-in-a-room.json']) {
    const q = await seat(m,id);
    q.seconds = 1.6;
    if (id===11 || id===115) {
      assert(q.arrange.tracks[1] && q.seated.tracks[1]);
      q.arrange.tracks[1].level=q.seated.tracks[1].level=40;
    }
    const a = await measure(m,q.arrange,q);
    const state = q.seated.tracks.find(t=>t.host?.id==='tabletop')?.host?.state;
    assert(isTabletopState(state) && state.room);
    for (const mix of [0,25,50,75,100]) {
      state.room.mix = mix;
      const b = await measure(m,q.seated,q);
      assert(Math.abs(b.lufs-a.lufs)<1.5,id+' at '+mix+' delta '+(b.lufs-a.lufs));
      if (mix===50) {
        let energy=0,wet=0;
        for (const k of EARS) for (let i=0;i<a[k].length;i++) {
          const av = a[k][i] ?? 0, bv = b[k][i] ?? 0;
          energy+=av**2;
          wet+=(bv-av)**2;
        }
        assert(wet>energy*.003,id+' wet '+10*Math.log10(wet/energy)+' dB');
      }
    }
  }
});

/** @param {readonly string[]} names @returns {SongData} */
function castSong(names) {
  const patches = JSON.parse(readFileSync(new URL('../../ui/presets/patches.json',import.meta.url),'utf8'));
  const song = JSON.parse(m.blank);
  song.tracks = names.map((name,i)=>{
    const tr = structuredClone(song.tracks[1]);
    tr.patch = patches.find((/** @type {{ name: string }} */ p)=>p.name===name).patch;
    tr.name = name.split(',')[0];
    tr.mode = 1;
    tr.patterns[0].notes = [{s:0,n:72-i*3,l:12,v:90,w:'la'}];
    return tr;
  });
  m.load(JSON.stringify(song));
  return JSON.parse(m.song());
}

test('a lower choir has long pipes and the sampled choir and vocoder have their own mouths',async()=>{
  castSong(['Chorus of men, sung','Bass choir, sung','Choir, sampled','Vocoder voice']);
  const song = await edit('stand.all');
  const [men,bass,sampled,robot] = song.tracks.map(t=>t.stands);
  for (const slot of [men,bass,sampled]) assert.equal(m.T.at(m.table(),slot).kind,'choristers');
  for (const slot of [men,bass]) assert.deepEqual([...m.T.stands.chorus(slot)].sort(),[3,4,5]);
  assert.deepEqual([...m.T.stands.chorus(sampled)],[7,7,7]);
  assert.equal(m.T.stands.figure(robot),6);
});

test('after River all six voices, choir and grand sound in the initial heap and at the Room cap',async()=>{
  const river = await seat(m,'river.json');
  const plain = castSong(['Soprano','Mezzo-soprano','Contralto','Tenor','Baritone','Bass','Chorus'].map(n=>n+', sung').concat('Grand piano, model'));
  const song = await edit('stand.all');
  const slots = song.tracks.slice(0,8).map(t=>{ assert(t.stands !== undefined); return t.stands; });
  const singers = slots.slice(0,7).map(i=>m.T.at(m.table(),i));
  for (let i=0;i<6;i++) {
    assert.equal(m.T.stands.figure(slots[i]),i);
    assert(singers[i].x < singers[i+1].x);
  }
  for (const cap of [64,80]) {
    const e = await engine(128,['samples','tables','gm']);
    e.wasm._s88_heap_top(cap*1048576);
    for (const s of [river.arrange,plain,song]) {
      set(e,s,1);
      e.call('play');
      assert(e.render(.22).rms>.001);
      assert(!e.status().left?.length,JSON.stringify(e.status().left));
      if (s!==song) e.call('stop');
    }
    const things = e.status().tabletop.things;
    assert(slots.every(i=>things[i][0]>.001));
    assert(slots.slice(0,7).every(i=>things[i][3]>.1 && things[i][11]>0));
    assert(e.wasm.HEAPU8.byteLength<=64*1048576);
    if (cap===80) {
      const roomTrack = song.tracks.findIndex(t=>t.host?.id==='tabletop');
      assert(e.call('tabletopThrow',roomTrack,0,0,[0,0,234],[0,0,0],[0,0,0],[0,0,0,1],-1)>0);
      e.render(.2);
      assert(e.status().tabletop.bodies.length);
    }
  }
});

test('the microphone control and Direct can move to either stop during a sustained note',async()=>{
  const q = await seat(m,40);
  const song = q.seated, s = song.tracks.find(t=>t.host?.id==='tabletop')?.host?.state;
  assert(isTabletopState(s) && s.room);
  const aPat = q.arrange.tracks[1]?.patterns?.[0], sPat = song.tracks[1]?.patterns?.[0];
  assert(hasPattern(aPat) && hasPattern(sPat));
  aPat.notes = sPat.notes = [{s:0,n:64,l:16,v:100}];
  s.room.mix = 0;
  const e = await playing(m,{song}), ref = await playing(m,{song:q.arrange});
  ref.render(.32);
  let before = e.render(.32,true);
  for (const [mix,direct] of /** @type {const} */ ([[100,false],[0,false],[100,false],[100,true],[100,false]])) {
    s.room.mix = mix;
    s.direct = direct;
    set(e,song);
    const after = e.render(.12,true);
    // Compare the same part of the attack and sustain.
    assert(Math.abs(20*Math.log10(after.rms/ref.render(.12).rms))<1.5);
    for (const ear of EARS) {
      const beforeEar = before[ear], afterEar = after[ear];
      assert(beforeEar && afterEar);
      const a=beforeEar.slice(-2048), b=afterEar;
      const step = a.reduce((m,x,i)=>i ? Math.max(m,Math.abs(x-(a[i-1]??0))) : 0,0);
      assert(Math.abs((b[0]??0)-(a.at(-1)??0))<=step*1.1,'jump at switch');
      for(let i=0;i<4096;i+=128) assert(b.subarray(i,i+128).some(x=>Math.abs(x)>.0001),'gap');
    }
    before=after;
  }
});
