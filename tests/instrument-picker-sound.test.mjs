import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { A, C, Doc, M, O, Hosts, engine, init, peak } from './hosts-kit.mjs';

/** @type {TestS88InstrumentsApi} */
const catalog = Reflect.get(globalThis,'S88Instruments');
await catalog.ready();
/** @param {string} id */
const choose = (id, sound = 0) => C.exec('track.instrument', {t:0,id,sound});

// The comp editor reads parts[0].lane even for a single take.
const comp = (id = 'comp') => ({id,lanes:[{media:1}],parts:[{lane:0,q:0}]});

test('recordings survive every mode including Audio to Poly', async () => {
  await init(1);
  const base = O.clone(M.song);
  const take = {media:1,at:0,frames:48000};
  for (const recording of [{clips:[take]},{comps:[{...comp(),lanes:[take]}]},{takes:[take]},{bounce:{media:1}}]) {
    const field=Object.keys(recording)[0];
    const song = O.clone(base);
    Object.assign(song.tracks[0], {mode:4, ...recording});
    assert.equal(Doc.load(song),true);
    for (const v of [0,1,2,3]) {
      await C.exec('track.mode',{v});
      assert.equal(M.song.tracks[0].mode,[0,1,3,4][v]);
      const before = JSON.stringify(M.song);
      assert.equal(await choose('cello'), false, field + ' mode ' + v);
      const reason = C.whyNot('track.instrument',{t:0,id:'cello'});
      assert.match(reason, /clip|comp|take/i);
      assert.match(reason, /empty track/i);
      assert.equal(JSON.stringify(M.song),before);
    }
    // Only the direct command can see legacy Legato. Doc.load rejects mode 2.
    const tr = {...song.tracks[0],mode:2};
    const ctx = {...C.ctx(),s:{...song,tracks:[tr]},tr,t:0};
    assert.equal(await C.get('track.instrument').run(ctx,{t:0,id:'cello'}),false);
  }
});

test('other sound loaders cannot clear or overwrite hidden recordings',async () => {
  await init(1);
  const s=O.clone(M.song), clips=[{media:1,at:0,passes:[0,48000]}];
  Object.assign(s.tracks[0],{mode:0,clips});
  Doc.load(s);
  for (const sound of [{patch:M.patch({name:'Voice'})},{clips:[{media:2,at:0}]}]) {
    await C.exec('sound.put',{sound});
    assert.deepEqual(M.song.tracks[0].clips,clips);
  }
});

test('saved Acid Box still plays after East and reopen', async () => {
  await init(1);
  assert.notEqual(await choose('rack-acid-box'),false);
  const acid = O.clone(M.song);
  const e = await engine(Hosts.expand(acid),false,128,false,48000,true);
  e.call('noteOn',0,60,100);
  const original = e.play(.3);
  assert.ok(peak(original)>0);
  assert.notEqual(await C.exec('sound.add',{}),false);
  assert.notEqual(await choose('rack-east-bass'),false);
  assert.equal(M.song.tables.length,acid.tables.length+1);
  assert.deepEqual(M.song.tables[0],acid.tables[0]);
  assert.deepEqual(M.song.micro[0],acid.micro[0]);
  Doc.load(O.clone(M.song));
  assert.notEqual(await C.exec('sound.edit',{p:1}),false);
  e.restart(Hosts.expand(M.song));
  e.call('noteOn',0,60,100);
  assert.deepEqual(e.play(.3),original);
});

test('rack reuse and collection respect nested and shared voices', async () => {
  await init(2);
  await choose('rack-acid-box');
  const acid = O.clone(M.song);
  for (const field of ['layers','kit','sounds','other','Room','net']) {
    const s = O.clone(acid), tr = s.tracks[0], other = s.tracks[1];
    const patch = O.clone(tr.patch);
    if (field==='other') other.patch=patch;
    else if (field==='Room') other.host={id:'tabletop',v:1,state:{things:[{kind:'synth',slot:0,patch}]}};
    else if (field==='net') other.patch=M.patch({ops:[{type:'NET',net:JSON.stringify({
      slots:[{unit:'rack',config:{design:s.micro[0].name}}]})}]});
    else tr[field]=field==='kit'?[patch]:[{patch}];
    for (const id of ['rack-east-bass','cello']) {
      const ops=await C.get('track.instrument').run({...C.ctx(),s,tr,t:0},{id,t:0});
      const result=O.applyAll(s,ops);
      if (field==='kit' && !result.tracks[0].kit) {
        // The picker clears inactive pads. Test direct rack mounting as well.
        const direct=Hosts.soundOps(s,0,{built:await A.builtRack('east')});
        assert.deepEqual(O.applyAll(s,direct).micro[0],acid.micro[0]);
      } else assert.equal(result.micro[0]?.name,acid.micro[0].name,field+' '+id);
    }
  }
});

test('a second track playing the rack in the Room keeps its design and stand', async () => {
  await init(2);
  await choose('rack-acid-box');
  const s=O.clone(M.song);
  s.tracks[1].patch=O.clone(s.tracks[0].patch);
  Doc.load(s);
  assert.notEqual(await C.exec('stand.put',{t:1,kind:'synth'}),false);
  const slot=A.standOf(1)?.slot;
  assert.ok(slot>=0);
  for (const id of ['rack-east-bass','cello']) {
    assert.notEqual(await choose(id),false);
    assert.equal(A.standOf(1)?.slot,slot);
    assert.deepEqual(M.song.micro[0],s.micro[0]);
    assert.deepEqual(M.song.tables[0],s.tables[0]);
    Doc.undo();
  }
});

test('Unicode saved names are distinct and searchable', async () => {
  const bank = Reflect.get(globalThis,'S88L').user.patches;
  for (const name of ['Пианино','钢琴','صوت','鍵盤１２']) bank.push({name,json:{patch:M.patch({name})}});
  try {
    for (const {name} of bank.slice(-4)) {
      const entry = catalog.find(name)[0]?.entry;
      assert.equal(entry?.name,name);
      assert.ok(entry?.id.includes(name.toLowerCase()));
    }
  } finally { bank.splice(-4); }
});

test('Room choices mount the named body and link the selected track',async () => {
  await init(1);
  const base = O.clone(M.song);
  const e = await engine(Hosts.expand(base),false,128,false,48000,true);
  let mounted = 0;
  for (const entry of catalog.all()) for (const [i,s] of entry.sounds.entries()) {
    if (!s.for.startsWith('room:')) continue;
    Doc.load(O.clone(base));
    assert.notEqual(await choose(entry.id,i),false,s.for);
    const slot = A.standOf(0)?.slot;
    assert.ok(slot>=0,s.for);
    assert.equal(A.tabletop().things.find((/** @type {{slot:number}} */ x)=>x.slot===slot)?.kind,s.for.slice(5));
    assert.equal(M.song.tracks.length,2);
    assert.deepEqual(M.song.tracks[0].patterns,base.tracks[0].patterns);
    assert.equal(catalog.of(M.song.tracks[0])?.sound,i,s.for);
    e.restart(Hosts.expand(M.song));
    e.call('noteOn',0,60,100);
    assert.ok(peak(e.play(.5))>0,s.for+' has no audio');
    Doc.undo();
    assert.deepEqual(M.song,base);
    mounted++;
  }
  assert.equal(mounted,145);
});

test('render every catalog entry with a clean engine and compare stereo samples',async () => {
  await init(1);
  const base = O.clone(M.song);
  const e = await engine(Hosts.expand(base),false,128,false,48000,true);
  const hashes = new Map(), failures = [];
  assert.equal(catalog.all().length,282);
  for (const entry of catalog.all()) {
    Doc.load(O.clone(base));
    if (await choose(entry.id)===false) { failures.push('refused '+entry.id); continue; }
    e.restart(Hosts.expand(M.song));
    const tr = M.song.tracks[0];
    const note = tr.mode===3 ? tr.kit[0].note : 60;
    if (tr.host?.notes==='OWN') e.call('play');
    else e.call('noteOn',0,note,100);
    const {l,r} = e.stereo(.4);
    const key = createHash('sha256').update(new Uint8Array(l.buffer)).update(new Uint8Array(r.buffer)).digest('hex');
    if (!(peak(l)>0 || peak(r)>0)) failures.push('silent '+entry.id);
    else if (hashes.has(key)) failures.push(entry.id+' = '+hashes.get(key));
    hashes.set(key,entry.id);
  }
  assert.deepEqual(failures,[]);
  for (const entry of catalog.all()) for (const [i,s] of entry.sounds.entries()) {
    if (i===0 || !s.for.startsWith('studio:')) continue;
    Doc.load(O.clone(base));
    assert.notEqual(await choose(entry.id,i),false,s.for);
    e.restart(Hosts.expand(M.song));
    e.call('play');
    assert.ok(peak(e.play(.4))>0,s.for);
  }
});

test('legacy tracks move, survive removals and duplicate without authoring retired settings', async () => {
  for (const fields of [{ops:[M.op({type:'FM4'})]}, {opLinks:[[0,1,1,50]]}]) {
    await init(3);
    const song=O.clone(M.song);
    song.tracks[1].patch=M.patch(fields);
    assert.ok(Doc.load(song));
    const before=O.clone(M.song), old=before.tracks[1];
    for (const [id,args,at] of /** @type {const} */ ([
      ['track.move',{from:1,to:0},0], ['track.remove',{t:0},0],
      ['track.duplicate',{t:1},2], ['track.duplicate',{t:0},2]
    ])) {
      assert.notEqual(await C.exec(id,args),false);
      assert.deepEqual(M.song.tracks[at].patch,old.patch,id);
      assert.ok(Doc.undo());
      assert.deepEqual(M.song,before);
    }
    const changed=O.clone(old);
    if (fields.ops) changed.patch.ops[0].fm[0]=11;
    else changed.patch.opLinks[0][3]=11;
    assert.equal(Doc.dispatch([O.insert(['tracks'],1,changed)]),false);
    assert.equal(Doc.dispatch([O.set(['tracks',1],changed)]),false);
  }
});

test('sound.edit exchanges families and section programs in a single step, including an old voice', async () => {
  for (const type of ['TABLE','FM4']) {
    await init(1);
    const song=O.clone(M.song), tr=song.tracks[0];
    tr.mode=0;
    tr.patch=M.patch({name:'Front',ops:[M.op({type:'OSC'})]});
    tr.sounds=[{name:'Other',patch:M.patch({name:'Other',ops:[M.op({type})]})}];
    song.sections=[0,1].map((p,i)=>({...song.sections[0],id:'s'+i,pc:[p]}));
    assert.ok(Doc.load(song));
    const before=O.clone(M.song);
    assert.notEqual(await C.exec('sound.edit',{p:1},{at:{track:0}}),false,type);
    assert.equal(M.song.tracks[0].patch.ops[0].type,type);
    assert.equal(M.song.tracks[0].sounds[0].patch.name,'Front');
    assert.deepEqual(M.song.sections.map((/** @type {{pc:number[]}} */ s)=>s.pc),[[1],[0]]);
    assert.equal(Doc.history.length,1);
    assert.ok(Doc.undo());
    assert.deepEqual(M.song,before);
    assert.ok(Doc.redo());
    assert.notEqual(await C.exec('sound.edit',{p:1},{at:{track:0}}),false);
    assert.deepEqual(M.song,before);
    const swap=Reflect.get(window,'S88Edits').editSound(M.song,0,1);
    assert.equal(Doc.dispatch([...swap,O.set(['sections',0,'pc',0],-99)]),false);
    assert.deepEqual(M.song,before);
  }
});

test('refusing a recording refuses all sound.put metadata, even outside Audio', async () => {
  await init(1);
  const s=O.clone(M.song);
  Object.assign(s.tracks[0],{mode:0,clips:[{media:1,at:0}],takes:[{media:1}],comps:[comp('a')]});
  assert.ok(Doc.load(s));
  const before=O.clone(M.song);
  for (const sound of [{clips:[{media:2,at:0}]},{clips:s.tracks[0].clips,comps:[comp('b')]}]) {
    assert.equal(await C.exec('sound.put',{sound,name:'Other',kept:{},lyric:'Other',card:true},{at:{track:0}}),false);
    assert.deepEqual(M.song,before);
    assert.equal(Doc.history.length,0);
  }
  const replacement=M.newTrack(0,{});
  assert.equal(Doc.dispatch([O.replaceSound(['tracks',0],replacement)]),false);
  assert.deepEqual(M.song,before);
});

test('a stale copy of a sound cannot take a newer recording away', async () => {
  await init(1);
  const base=O.clone(M.song), take={media:1,at:0,frames:48000};
  for (const recording of [{clips:[take]}, {comps:[{...comp(),lanes:[take]}]}, {takes:[take]}]) {
    const song=O.clone(base);
    Object.assign(song.tracks[0],recording);
    assert.ok(Doc.load(song));
    const before=O.clone(M.song);
    for (const op of [O.replaceSound(['tracks',0],base.tracks[0]), O.replaceSound(['tracks'],base.tracks)]) {
      assert.equal(Doc.dispatch([op]),false);
      assert.equal(Doc.dispatch([O.clone(op)],{source:'remote',history:false}),false);
      assert.deepEqual(M.song,before);
    }
  }
});

test('load authority is confined to a local whole sound, never an edit or a remote replay', async () => {
  await init(1);
  const path=['tracks',0,'patch'], patch=M.patch({ops:[M.op({type:'SAMPLE',sample:0})]});
  assert.ok(Doc.dispatch([O.replaceSound(path,M.patch({ops:[M.op({type:'OSC'})]}))]));
  const load=O.replaceSound(path,patch);
  assert.equal(O.isSoundLoad(O.replaceSound([...path,'ops',0],patch.ops[0])),false);
  assert.equal(O.isSoundLoad({...load}),false);
  assert.equal(O.isSoundLoad(O.clone(load)),false);
  assert.equal(Doc.dispatch([load],{source:'remote',history:false}),false);
  assert.equal(Doc.dispatch([{...O.clone(load),isSoundLoad:true}]),false);
  assert.ok(Doc.dispatch([load],{merge:'a'}));
  assert.ok(Doc.dispatch([O.set(path,{...patch,cut:47})],{merge:'a'}));
  assert.equal(Doc.dispatch([O.set(path,M.patch({ops:[M.op({type:'OSC'})]}))],{merge:'a'}),false);
  assert.ok(Doc.undo());
  assert.ok(Doc.redo());
  assert.equal(M.song.tracks[0].patch.cut,47);
  assert.equal(Doc.history.at(-1).ops.some(O.isSoundLoad),false);
});
