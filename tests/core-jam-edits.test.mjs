import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {A,C,M,Doc,O,Hosts,init} from './hosts-kit.mjs';

const dir=new URL('../ui/songs/',import.meta.url);
/** @param {string} name */
const song=name=>JSON.parse(readFileSync(new URL(name,dir),'utf8'));
let seq=0;

// Keep immutable sender states through one performance. Reload a different
// song, then give the receiver only the JSON that went over the channel.
/** @param {string} label @param {()=>Promise<void>} play @param {object} [start] */
async function replay(label,play,start=song('init.json')) {
  const channel=global.BroadcastChannel;
  /** @type {{message:{t:string,ops?:object[]},expected:object,id:string}[]} */
  const sent=[];
  Reflect.set(globalThis,'BroadcastChannel',class {
    postMessage(/** @type {{t:string,ops?:object[]}} */ message) {
      if (message.t==='snapshot'||message.t==='ops')
        sent.push({message:O.clone(message),expected:M.song,id:step});
    }
    close(){}
  });
  try {
    A.jam.join();
    step='sync';
    assert(A.jam.syncSong(),label);
    await play();
  } finally { A.jam.leave(); global.BroadcastChannel=channel; }
  assert(sent.length>1,label);
  assert(Doc.load(start));
  for(const {message,expected,id} of sent) {
    const n=A.jam.state.opsRecv;
    A.jam.receive({...message,from:'other',seq:++seq});
    const why=label+' '+id+' '+Doc.errors.at(-1);
    assert.equal(A.jam.state.opsRecv-n,message.ops?.length??1,why);
    assert(O.equal(M.song,expected),why+' '+O.diff(M.song,expected)[0]?.path);
  }
}

let step='';
/** @param {string} id @param {object} [args] */
async function run(id,args={}) {
  step=id;
  const n=A.jam.state.opsSent;
  assert.notEqual(await C.exec(id,args,{confirmed:true}),false,id+' '+Doc.errors.at(-1));
  assert(A.jam.state.opsSent>n,id+' did not send');
}

/** @param {string} id @param {object} args */
async function exchange(id,args) {
  await run(id,args);
  await run('edit.undo');
  await run('edit.redo');
}

test('jam: sync, bank and track edits with undo and redo before and after a knob turn',async()=>{
  const files=readdirSync(dir).filter(f=>f.endsWith('.json')&&f!=='index.json');
  assert(files.length>=33);
  for(const file of files) for(const turn of [false,true]) {
    const label=file+(turn?' edited':'');
    assert(Doc.load(song(file)),label);
    const t=file==='first-light.json'?3:1;
    C.front({track:t,pad:0});
    const tr=M.song.tracks[t], p=tr.patch;
    if(turn) {
      const before=M.song;
      assert.notEqual(await C.exec('patch.value',{key:'cut',value:p.cut===55?56:55}),false,label);
      assert(!O.equal(M.song,before),label);
    }
    await replay(label,async()=>{
      await exchange('sound.add',{});
      const p=M.song.tracks[t].sounds.length;
      await exchange('sound.edit',{p});
      await exchange('sound.remove',{p});
      await exchange('track.duplicate',{t});
      await exchange('track.move',{from:t,to:0});
      await exchange('track.remove',{t:0});
    });
  }
});

test('jam: second drum machine changes a pad through rack.inside',async()=>{
  await init(3);
  const L=Reflect.get(window,'S88L'), W=Reflect.get(window,'S88Wholes');
  await L.presetsReady('kits');
  await C.exec('track.select',{t:1});
  const kit=L.presetNamed('kits',W.get('boom').kit).kit;
  assert(await C.exec('sound.put',{sound:{kit}}));
  await replay('rack',async()=>{
    await run('rack.module',{def:{whole:'club',title:'Club Machine'}});
    const g=Reflect.get(window,'S88RackTracks').rackOf(M.song,1).g;
    const name=W.list(g)[1].name;
    const pads=O.clone(M.song.tracks[1].units.club.kit);
    pads[0]=M.patch({ops:[M.op({type:'SAMPLE',sample:0})]});
    await exchange('rack.inside',{name,run:'sound.put',args:{sound:{kit:pads}}});
    assert.equal(M.song.tracks[1].units.club.kit[0].ops[0].type,'SAMPLE');
  });
});

test('jam: drum host without a patch',async()=>{
  await init(3);
  await replay('drum host',async()=>{
    const registry=Reflect.get(window,'S88InstrumentKit').instrumentRegistry;
    const controls=Object.fromEntries(registry.drums.bindings.map(
      (/** @type {{key:string,def:number}} */ b)=>[b.key,b.def]));
    const instrument={id:'drums',family:'drums',controls};
    const ops=Hosts.soundOps(M.song,1,{patch:{instrument}});
    assert(ops.length && Doc.dispatch(ops),Doc.errors.at(-1));
    assert.equal(M.song.tracks[1].patch,null);
    await run('edit.undo');
    await run('edit.redo');
  });
});

test('jam: the production lesson resets all tracks and the mix',async()=>{
  await init(3);
  // A lesson is private while open. Capture the actual reset and play it
  // from the main page, where Jam broadcasts edits.
  /** @type {object[]} */
  let reset=[];
  /** @param {string} _why @param {{path:unknown[]}[]} [ops] */
  function listen(_why,ops) {
    if (ops?.some(op=>O.equal(op.path,['tracks']))) reset=ops;
  }
  Doc.listeners.push(listen);
  // (a mix that is as it should be is not reset: one thing is turned first)
  try {
    await C.exec('studio.open',{name:'prod-gain'});
    A.roomExec('track.level',{t:0,value:M.song.tracks[0].level===11?12:11});
    await C.exec('lesson.step',{k:0});
  }
  finally {
    Doc.listeners.splice(Doc.listeners.indexOf(listen),1);
    await C.exec('studio.leave',{},{confirmed:true});
  }
  assert.equal(reset.length,2);
  await replay('production room',async()=>{
    step='production room';
    assert(Doc.dispatch(reset),Doc.errors.at(-1));
    assert.equal(M.song.tracks[3].name,'LEAD');
    await run('edit.undo');
    await run('edit.redo');
  });
});

test('jam: a removed legacy sound can return unchanged',async()=>{
  await init(3);
  const start=O.clone(M.song);
  const patch=M.patch({ops:[M.op({type:'FM4'})]});
  start.tracks[1].sounds=[{name:'Saved',patch}];
  assert(Doc.load(start));
  C.front({track:1});
  await replay('FM4',()=>exchange('sound.remove',{p:1}),start);
});

test('jam: the tape separates heads even when a peer supplies the whole list',async()=>{
  await init(3);
  assert(await C.exec('room.tape.use',{}));
  const t=M.song.tapeTable, heads=O.clone(t.heads);
  for(const h of heads) h.at=.5;
  const ops=[O.set(['tapeTable','things',0,'x'],t.things[0].x+.5),
    O.set(['tapeTable','heads'],heads)];
  const start=M.song;
  assert(Doc.dispatch(ops));
  const expected=M.song;
  assert(Doc.load(start));
  assert(Doc.receive(ops));
  assert.deepEqual(Reflect.get(window,'S88TapePath').clashes(M.song.tapeTable),[]);
  assert(O.equal(M.song,expected));
});

test('jam: field edits cannot disguise a family change or introduce fragments',async()=>{
  await init(3);
  const song=O.clone(M.song);
  song.tracks[1].sounds=[{name:'Saved',patch:O.clone(song.tracks[1].patch)}];
  assert(Doc.load(song));
  const before=M.song;
  /** @param {object} next @param {object} op */
  function refused(next,op) {
    for(const message of [
      {t:'snapshot',song:next},
      {t:'ops',ops:[O.set([],next)]},
      {t:'ops',ops:[O.set(['bpm'],91),op]}
    ]) {
      const n=A.jam.state.opsRecv;
      A.jam.receive({...message,from:'fragment',seq:++seq});
      assert.equal(A.jam.state.opsRecv,n);
      assert.equal(M.song===before,true);
    }
  }
  const path=['tracks',1];
  for(const suffix of [['patch'],['sounds',0,'patch']]) {
    const at=[...path,...suffix];
    for(const field of ['cut','name']) {
      const patch=O.clone(O.get(before,at));
      patch.ops[0].type='SAMPLE';
      patch[field]=field==='cut'?patch.cut+1:'Different';
      const op=O.set(at,patch);
      refused(O.apply(before,op),op);
      assert.equal(Doc.dispatch([O.replaceSound(at,patch)]),false);
      assert.equal(M.song===before,true);
    }
  }
  const patch={ops:[{type:'SAMPLE'}]};
  for(const op of [
    O.insert(['tracks'],2,{...before.tracks[1],patch}),
    O.set([...path,'patch'],null),
    O.set([...path,'sounds'],[{name:'Fragment',patch}]),
    O.set([...path,'units'],{club:{mode:3,kit:[patch]}}),
    O.set([...path,'units'],{keys:{mode:0,patch:null}}),
    O.set([...path,'sounds'],[{name:'Empty',patch:null}]),
    O.set(['tracks',0,'kit',0],patch)
  ]) refused(O.apply(before,op),op);
  for(const ops of [
    [{op:'set',path:[]}], [null], [{op:'set',path:[{}]}],
    [{op:'splice',path:['tracks'],at:0,n:1,items:{}}],
    [{op:'set',path:[],value:{tracks:[null]}}]
  ]) {
    assert.equal(Doc.receive(ops),false);
    assert.equal(M.song===before,true);
  }
});
