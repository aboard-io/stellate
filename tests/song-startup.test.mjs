// Start the real bridge with an unsupported session. Timers use the host's virtual clock.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot } from './headless.js';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const H = boot();
let text = '{ "v": 6, "name": "MINE", "tracks": [{}], "autos": [42] }', page = 'null';
H.replyOverride = (/** @type {string} */ cmd) => cmd === 'getSong' ? text : cmd === 'getPageSong' ? page : undefined;
await H.ready;
const M = Reflect.get(window,'S88'), C = Reflect.get(window,'S88C'), Doc = Reflect.get(window,'S88Doc');
const Host = Reflect.get(window,'S88Host'), L = Reflect.get(window,'S88L');
const settle = async () => { M.flush(); await H.tick(3); H.wait(4000); await H.tick(2); };
const writes = () => H.calls.filter(([cmd]) => ['setSong','replaceSong','ownSong','pageSong','setValues','editSong'].includes(String(cmd)));

test('startup, edits, preview, failed open and autosave cannot replace a refused song', async () => {
  assert.match(Host.said.join(' '), /save.*original/i);
  assert.equal(M.songJSON(), text);
  assert.notEqual(M.song.name, 'RIVER');
  const A = Reflect.get(window,'S88App');
  const preview = M.initSong(1);
  A.audition.hold('test', { t:0, p:0, pat:preview.tracks[0].patterns[0], play:()=>preview });
  M.resendSong(); await settle();
  A.audition.hold('test', null);
  assert.ok(A.setSong(preview));
  C.exec('song.name', {value:'EDIT'});
  M.resendSong();
  assert.equal(await M.call('setSong',JSON.stringify(preview),1),false);
  assert.equal(C.exec('song.load', {song:JSON.parse(text),fresh:true}), false);
  assert.equal(M.loadSong(text), false);
  await settle();
  assert.deepEqual(writes(), []);
  assert.equal(M.songJSON(), text);
  const store = new Map([['s88_daw_song',text]]);
  Reflect.set(globalThis,'localStorage',{ getItem:store.get.bind(store), setItem:store.set.bind(store) });
  require('../ui/kept-song.js');
  const kept = Reflect.get(window,'S88KeptSong');
  kept.soon(Doc.own); kept.flush();
  assert.equal(kept.putSnapshot(M.song),false);
  assert.equal(store.get('s88_daw_song'),text);
  await assert.rejects(L.songPNG(),/original/i);
  let saved = '';
  L.downloadsCapability = () => null;
  L.exportFile = async (/** @type {string} */ _name, /** @type {Uint8Array} */ bytes) => { saved = new TextDecoder().decode(bytes); return { ok:true }; };
  require('../ui/daw-files.js');
  await Reflect.get(window,'S88DawFiles').keepIt({say(){}});
  assert.equal(saved,text);
  assert.deepEqual(writes(), []);
  assert.ok(C.exec('song.init',{}, {confirmed:true}));
  await settle();
  for (const id of ['setSong','pageSong']) assert.equal(JSON.parse(String(writes().find(([k])=>k===id)?.[1])).name,M.song.name);
  for (const raw of [text, '{broken', '{"tracks":[]}', '{"v":1,"tracks":[{}]}']) {
    store.set('s88_daw_song',raw);
    assert.equal(await kept.get(),null);
    kept.put(M.song);
    assert.equal(store.get('s88_daw_song'),raw);
    assert.equal(M.songJSON(),raw);
    assert.ok(Reflect.get(window,'S88App').setSong(M.initSong(1),'OPENED',{label:'OPEN'}));
    await settle();
    assert.equal(M.refusedSong,undefined);
    assert.equal(JSON.parse(String(writes().reverse().find(([k])=>k==='pageSong')?.[1])).name,'OPENED');
  }
  store.delete('s88_daw_song');
});

test('an unsupported page beside a playable session is preserved during host restore', async () => {
  H.statusPatch = {restored:0}; H.frames(1);
  await settle();
  const before = writes().length;
  text = JSON.stringify(M.initSong(1));
  const original = {v:0,name:'PAGE',tracks:[{}]};
  page = JSON.stringify({song:original});
  H.statusPatch = {restored:1}; H.frames(1); await H.tick(4);
  M.resendSong(); await settle();
  assert.deepEqual(JSON.parse(M.songJSON()),original);
  assert.equal(writes().length,before);
  for (const [i,raw] of ['{missing', '{"refused":true}', 'null'].entries()) {
    page = raw;
    if (i===2) text = JSON.stringify({v:1,tracks:[{}]});
    H.statusPatch = {restored:i+2}; H.frames(1); await H.tick(4);
    M.resendSong(); await settle();
    assert.equal(M.songJSON(),i===0 ? raw : text);
    assert.equal(writes().length,before);
  }
});

test('WASM and headless refuse the same inputs without changing the last playable song', async () => {
  assert.ok(Reflect.get(window,'S88App').setSong(M.initSong(1),'GOOD',{label:'OPEN'}));
  await settle();
  const song = {v:5,name:'GOOD',tracks:[{patch:{ops:[{type:'OSC',wave:7}]}}]};
  {
    const v = 5;
    const raw = {...song,v}, source = JSON.stringify(raw);
    assert.ok(Doc.load(raw));
    assert.equal(M.loadSong(raw),true);
    assert.equal(await M.call('setSong',source),true);
    assert.equal(H.eng('setSong',[raw]),true);
    assert.equal(JSON.stringify(raw),source);
  }
  const before = H.eng('getSong');
  const png = Reflect.get(window, 'S88PNG'), app = Reflect.get(window, 'S88App');
  const early = { ...song, v: 4 }, current = M.songJSON();
  const refusal = { message: 'This song was made by an early version of Stellate 88.' };
  await assert.rejects(L.songFromLink({ ...early, recordings: [{}] }), refusal);
  await assert.rejects(L.songFromPNG(await png.exportSong(early, M)), refusal);
  for (const raw of ['{broken','null']) {
    assert.equal(app.setSong(raw), false);
    assert.equal(app.replaceSong(raw), false);
  }
  const messages = Host.said.length;
  assert.equal(app.setSong(early), false);
  assert.equal(Host.said.length,messages+1);
  assert.equal(Host.said.at(-1), refusal.message);
  assert.equal(M.songJSON(), current);
  assert.equal(H.eng('getSong'), before);
  for (const bad of [
    ...[undefined,0,1,2,3,4,6,null,'5',2.5].map(v=>({...song,v})),
    {v:5,tracks:[{mode:2}]}, {v:5,tracks:[{patterns:[{notes:{n:60}}]}]},
    {v:5,tracks:[{patterns:[{subs:[{vars:[{notes:null}]}]}]}]},
    ...[8,9,10].flatMap(wave=>{
      const patch={ops:[{type:'OSC',wave}]};
      return [{patch},{kit:[patch]},{sounds:[{patch}]},{sounds:[{kit:[patch]}]}].map(tr=>({v:5,tracks:[tr]}));
    }),
  ]) {
    const snapshot=JSON.stringify(bad);
    assert.equal(await M.call('setSong',snapshot),false);
    assert.equal(Doc.load(bad),false);
    assert.equal(M.loadSong(bad),false);
    assert.throws(()=>M.fillInsertGrids(bad));
    assert.equal(JSON.stringify(bad),snapshot);
    for (const cmd of ['setSong','replaceSong','ownSong']) assert.equal(H.eng(cmd,[bad]),false);
    assert.equal(H.eng('getSong'),before);
  }
  // These are whole-document schema limits, beyond the raw sound check.
  for (const change of [{note:'x'.repeat(2001)}, {name:'🎹'.repeat(13)}, {id:'x'.repeat(65)}, {key:12}, {swingDiv:12}, {swell:51}]) {
    const bad = {...song,...change};
    assert.equal(M.loadSong(bad), false);
    assert.equal(Doc.load(bad), false);
    assert.equal(M.songJSON(),current);
    for (const cmd of ['setSong','replaceSong','ownSong']) assert.equal(H.eng(cmd,[bad]),false);
    for (const cmd of ['setValues','editSong'])
      assert.equal(H.eng(cmd,[Object.entries(change).map(([k,v])=>[[k],v])]),false);
    assert.equal(H.eng('getSong'),before);
  }
  for (const cmd of ['setValues','editSong']) {
    assert.equal(H.eng(cmd,[[[['tracks',0,'patch','ops',0,'wave'],8]]]),false);
    assert.equal(H.eng('getSong'),before);
  }
});

test('a refused audition, replacement or keep never touches the checkpoint', () => {
  const base = {...M.initSong(1),name:'BASE'};
  assert.ok(Doc.load(base));
  assert.ok(C.exec('song.name',{value:'EDITED'}));
  const errors = [{...base,v:4},{...base,swing:500},{...base,tracks:[{mode:2}]}];
  for (const song of errors) {
    assert.equal(C.exec('song.audition',{song}),false);
    assert.equal(C.when('song.auditionEnd',{keep:false}),false);
  }
  assert.ok(C.exec('song.audition',{song:{...base,name:'TRYING'}}));
  const trying = M.song;
  for (const song of errors) {
    assert.equal(C.exec('song.audition',{song}),false);
    for (const fresh of [false,true]) assert.equal(C.exec('song.load',{song,fresh}),false);
    assert.equal(C.exec('song.auditionEnd',{keep:true,song}),false);
    assert.equal(M.song,trying);
    assert.ok(C.when('song.auditionEnd',{keep:false}));
  }
  assert.ok(C.exec('song.auditionEnd',{keep:false}));
  assert.equal(M.song.name,'EDITED');
  assert.ok(Doc.undo());
  assert.equal(M.song.name,'BASE');
});

test('startup preserves the one early-version sentence, and refused Open keeps playing', async () => {
  const {readFileSync} = await import('node:fs');
  const {runInNewContext} = await import('node:vm');
  const daw = readFileSync(new URL('../ui/daw.js',import.meta.url),'utf8');
  const notice = daw.match(/  const news = [^]*?\n\}/)?.[0];
  const open = daw.match(/^const open = .*$/m)?.[0];
  assert.ok(notice && open);
  const early = {...M.initSong(1),v:4};
  M.refuseSong(early);
  const ctx = {M,C,window,early,A:Reflect.get(window,'S88App'),store:{separate:true},
    msg:String,say:Host.say.bind(Host),paint(){},playing:()=>true};
  runInNewContext('(()=>{'+notice+')()',ctx);
  await H.tick(2);
  assert.equal(Host.said.at(-1),M.earlySong);
  M.acceptSong();
  await M.play(); H.frames(1);
  assert.ok(M.transport.playing);
  try {
    assert.equal(runInNewContext(open+';open(early)',ctx),false);
    assert.ok(M.transport.playing);
  } finally { await M.stop(); H.frames(1); }
});

test('disk, link and file refusal precedes samples, takes, history and success messages', async () => {
  const P = Reflect.get(window,'S88PNG'), app = Reflect.get(window,'S88App');
  const files = Reflect.get(window,'S88DawFiles'), rooms = Reflect.get(window,'S88Rooms');
  const project = require('../ui/os/export/dawproject.js');
  const saved = {api:L.api, sample:M.importSample, audio:M.audioIn, takes:Reflect.get(window,'S88Takes')};
  const before = Doc.own(), undo = Doc.history.length;
  /** @type {string[]} */
  const calls = [];
  const g = {nice:String,say: (line='')=>calls.push(line), U:{t:0},songCame(){},leave(){}};
  const wav = {name:'x.wav', bytes:new Uint8Array(64), track:0, rate:48000,frames:48000,time:0,duration:4};
  const base = M.initSong(1);
  base.tracks[0].mode=4;
  const sample = {name:'x',rate:44100,root:60,pcm:new Int16Array(4)};
  const recording = {index:33,name:'x',rate:44100,pcm:P.toB64(new Uint8Array(8))};
  let effects = 0;
  try {
    M.importSample = async () => { effects++; return 0; };
    M.audioIn = async () => { effects++; return {}; };
    Reflect.set(window,'S88Rooms',{need:async()=>{}});
    Reflect.set(window,'S88Takes',{open(){ effects++; },fromFile(){ effects++; return 1; },info(){return null;}});
    for (const change of [{v:4},{v:6},{v:'5'},{swing:500},{bpm:5000},{tracks:[{mode:4,pan:500}]},{tracks:[{mode:2}]}]) {
      const song = {...base,...change,media:[{}],userSamples:[{index:33}]};
      const png = await P.exportSong(song,M,[sample]);
      await assert.rejects(L.songFromPNG(png));
      await assert.rejects(L.songFromLink({...song,recordings:[recording]}));
      L.api = async () => P.toB64(png);
      assert.equal(await C.exec('disk.open',{kind:'user',name:'X'},{confirmed:true}),false);
      if (change.v===4) assert.equal(Host.said.at(-1),M.earlySong);
      await files.open(g,{name:'test.json',text:async()=>JSON.stringify(song)});
      await assert.rejects(app.openRecorded({song,media:[{}]},()=>true,()=>true));
      assert.equal(effects,0,JSON.stringify(change));
    }
    for (const change of [{v:4},{swing:500},{tracks:[{...base.tracks[0],pan:500}]},{}]) {
      const archive = await project.exportProject({...base,...change},{audio:[wav]});
      assert.ok(archive.entries.includes('stellate/source.json'));
      calls.length=0;
      if (Object.keys(change).length) await assert.rejects(project.importProject(archive.bytes));
      await files.open(g,{name:'test.dawproject',arrayBuffer:async()=>archive.bytes});
      if (Object.keys(change).length) assert.equal(effects,0);
      else { assert.equal(effects,1); assert.equal(Doc.history.length,undo+1); Doc.undo(); }
    }
    assert.equal(Doc.own(),before);
    assert.equal(Doc.history.length,undo);
  } finally {
    L.api=saved.api; M.importSample=saved.sample; M.audioIn=saved.audio;
    Reflect.set(window,'S88Rooms',rooms); Reflect.set(window,'S88Takes',saved.takes);
  }
});
