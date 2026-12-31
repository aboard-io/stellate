import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {M,A,Doc,C,H,init} from './hosts-kit.mjs';
import bank from '../ui/presets/patches.json' with {type:'json'};
const read = file => readFileSync(new URL('../ui/'+file,import.meta.url),'utf8');
const patch = name => M.patch(structuredClone(bank.find(p=>p.name===name).patch));
await init();
const w=window,O=w.S88Ops;
const use=p=>{
  Doc.dispatch([O.replaceSound(['tracks',0],{...M.song.tracks[0],mode:0,patch:p})],{label:'Test'});
  A.selectTrack(0);
  return M.song.tracks[0];
};
const solo=()=>use(patch('Soprano, sung'));
const grand=()=>patch('Grand piano, model');
test('2 shipped singing operators name a card',()=>{
  const missing=[];
  for(const f of ['presets/patches.json',...readdirSync(new URL('../ui/songs/',import.meta.url))
    .filter(n=>n.endsWith('.json')).map(n=>'songs/'+n)]) JSON.parse(read(f),(k,o)=>{
    if(o?.type==='VOICE'&&o.engine===6&&!M.SINGERS[o.singer]) missing.push(f);
    return o;
  });
  assert.deepEqual(missing,[]);
});
test('2 normalization and type changes',()=>{
  assert.equal(M.op({type:'VOICE',engine:6}).singer,0);
  solo(); C.exec('voice.type',{k:0,value:0});
  const o=M.singerOf(M.song.tracks[0].patch);
  assert.deepEqual([o.singer,o.breath,o.singRing],[5,41,52]);
});
test('2 Singer consonants stop at 100 without limiting FORMANT',()=>{
  const tr=solo(),p=['tracks',0,'patch','ops',0,'cons'];
  const bad=O.apply(M.song,O.set(p,101));
  assert(w.S88Schema.holds(bad).some(e=>e.includes('cons')));
  const node=w.S88Schema.at(p);
  assert.equal(w.S88Settings.how(node,'cons',{owner:tr.patch.ops[0]}).max,100);
  assert.equal(w.S88Settings.how(node,'cons',{owner:{type:'FORMANT'}}).max,127);
});
test('2 Room shelf plays each singer at rest',async()=>{
  await C.exec('stand.all',{});
  Function('window',read('room/hud/tray.js'))(w);
  const items=w.S88HudTray.addShelves(w.S88Tabletop).find(s=>s.id==='singers').items;
  const choices=items.filter(q=>q.args.singer!=null);
  assert.equal(choices.length,6);
  for(const {args,command} of choices){
    assert.notEqual(await C.exec(command,args),false);
    const o=M.singerOf(M.song.tracks.at(-1).patch);
    for(const [k,v] of Object.entries(M.singerRest(args.singer))) assert.equal(o[k],v,k);
  }
});
test('3 routes for every Singer destination',()=>{
  solo();
  for(const [key,id] of Object.entries({effort:'EFFORT',singRing:'RING',vibDelay:'VIB ONSET',
    vibRate:'VIB RATE',scatter:'SCATTER',blend:'BLEND',stage:'STAGE',vib:'SPEECH VIB'})){
    const path='tracks.0.patch.'+(key==='vib'?'speech.':'ops.0.')+key;
    assert.equal(A.destAt(path)?.id,id,path);
  }
});
test('18 all cards including alternate choir',()=>{
  const tr=solo(),p=patch('Bass, sung'); Object.assign(p.ops[0],{choir:2,members:[{sings:1,voice:2},{sings:1,voice:5}]});
  assert.deepEqual(M.trackSingers({...tr,sounds:[{patch:p}]}),[0,2,5]);
});
test('18 Neuron selection and MIDI agree',()=>{
  const o=solo().patch.ops[0];
  assert.equal(w.S88Settings.layer(o).says.singer.list.length,6);
  const knob=A.knobAt('tracks.0.patch.ops.0.singer');
  Doc.dispatch(knob.ops(1),{label:'MIDI'});
  assert.equal(M.song.tracks[0].patch.ops[0].breath,41);
});
test('18 picking a voice from the Neuron settings applies the resting air',()=>{
  const op=solo().patch.ops[0],path=['tracks',0,'patch','ops',0,'singer'];
  const h=(tag,attrs,...kids)=>({tag,...attrs,kids});
  const frame={S88:w.S88,S88Ops:O,S88App:A,S88C:C,S88L10n:w.S88L10n,
    S88Settings:w.S88Settings,S88Schema:w.S88Schema,S88Plain:{h},
    S88EnvelopeBox:{at:()=>null},S88Controls:{tag:x=>x}};
  Function('window',read('daw-settings.js'))(frame);
  const G=frame.S88DawSettings({nice:x=>x,paint(){},edit:ops=>Doc.dispatch(ops,{label:'Pick'})});
  const picker=G.one(path,G.OPF.fields.singer,'red',w.S88Settings.layer(op).says.singer);
  picker.kids[0].onchange({target:{selectedIndex:4}});
  assert.equal(M.song.tracks[0].patch.ops[0].breath,42);
});
test('18 Bass belongs with voices',async()=>{
  await init();use(patch('Bass, sung'));
  assert.equal(w.S88Tabletop.stands.seats(M.song).find(q=>q.t===0).family,'voices');
});
test('18 pan and cutoff controls',()=>{
  Function('window',read('music-labels.js'))(w);
  const p=patch('Soprano, sung');p.filter=1;
  use(p);
  Function('window',read('daw-singer.js'))(Object.assign(w,{S88Plain:{}}));
  const settings=()=>w.S88DawSinger.settings(M.song.tracks[0],0);
  const rows=settings();
  const pan=rows.find(q=>q.label==='Pan');
  assert.deepEqual([pan.min,pan.max],[-100,100]);
  const wires=rows.filter(q=>q.id==='mod.wire');
  for(const q of wires.slice(0,2)) {
    C.exec(q.id,{...q.args,amt:30});
    const track=M.song.tracks[0];
    const wired=settings().find((/** @type {{id:string, args:{src:number}}} */ r)=>
      r.id===q.id&&r.args.src===q.args.src);
    assert.match(wired.song,/patch\.mod\.\d+\.amt$/);
    assert.equal(wired.value,30);
    const index=track.patch.mod.findIndex((/** @type {{src:number, dst:number}} */ r)=>
      r.src===q.args.src&&M.destId(r.dst)==='CUTOFF');
    assert.equal(wired.song,'tracks.0.patch.mod.'+index+'.amt');
  }
  C.exec('mod.wire',{...wires[1].args,amt:0});
  const active=M.song.tracks[0].patch.mod.filter(r=>M.destId(r.dst)==='CUTOFF');
  assert.deepEqual(active.map(r=>r.src),[wires[0].args.src]);
});
test('15 Words opens the pattern in the chosen section',async()=>{
  await init();solo();
  await C.exec('pattern.new',{});
  await C.exec('note.add',{notes:[{s:0,n:60,l:4,v:80}]});
  await C.exec('session.switch',{t:0,p:1,k:0});
  Doc.dispatch([O.set(['tracks',0,'cur'],0)],{label:'Other pattern'});
  assert(!C.when('words.open',{}));
  let host;
  const page={leave(){},g:{browse:new Map(),U:{},TR:{openAt(){A.selectTrack(0);}}}};
  const frame={S88L10n:w.S88L10n,addEventListener(){},S88Icons:{},
    S88StudioLabs:{mountStudioStage(el,name,h){host=h;}}};
  Function('window','document',read('room-host.js'))(frame,{hasFocus:()=>true});
  const up={S88:M,S88App:A,S88C:C,S88Ops:O,S88Edits:w.S88Edits,S88Surface:{page},structuredClone};
  await frame.S88RoomHost.open('lab:test',{replaceChildren(){}},up);
  host.openCard(0,'words',0,0);
  assert(C.when('words.open',{}));
  assert.equal(M.song.tracks[0].cur,1);
});
test('10 bells use their own limits',async()=>{
  await C.exec('studio.open',{name:'acoustics-struck'});await H.tick(3);
  const k=A.room().lesson.findIndex(q=>q.move?.includes('damp')&&q.model==='Tubular bells, model');
  assert(k>=0);await C.exec('lesson.step',{k});await H.tick(3);
  assert(C.when('acoustics.set',{k:'damp',value:100}));
  assert.equal(M.song.tracks[0].patch.instrument.id,'tubular-bells');
  await C.exec('acoustics.set',{k:'damp',value:100});
  assert.equal(M.song.tracks[0].patch.instrument.controls.ring,95);
});
test('11 stale MIDI path',async()=>{
  await init(); Doc.dispatch([O.set(['tracks',0,'patch'],null)],{label:'Drums'});
  assert.equal(A.knobAt('tracks.0.patch.instrument.controls.hardness'),null);
});
test('11 fine tune a fitted patch',()=>{
  const ops=A.colourRoom.setOps(0,{fine:10},grand());
  assert.equal(O.applyAll(M.song,ops).tracks[0].patch.tuningCents,10);
});
test('12 alternate sounds normalize both fields',()=>{
  const p=patch('Upright piano, model');p.instrument.controls.ring=100;
  const s=structuredClone(M.song);s.tracks[0].sounds=[{patch:p,kit:[p]}];
  const before=M.song;
  const migrate=()=>w.S88Schema.readSong(s);
  assert.throws(migrate,/ring.*5.*95/);
  assert.equal(M.loadSong(s),false);
  assert.equal(M.song,before);
  s.tracks[0]=M.normalizeTrack(s.tracks[0]);
  const normalized=s.tracks[0].sounds[0];
  for(const x of [normalized.patch,normalized.kit[0]]) assert.equal(x.instrument.controls.ring,95);
  const q=migrate().tracks[0].sounds[0];
  for(const x of [q.patch,q.kit[0]]) assert(x.instrument.controls.ring<100);
  const was=M.song;
  try {
    assert.equal(M.loadSong(structuredClone(s)),true);
    const alt=M.song.tracks[0].sounds[0];
    for(const x of [alt.patch,alt.kit[0]]) assert(x.instrument.controls.ring<100);
  } finally { M.song=was; }
});
test('22 fitted patches decline graph commands',()=>{
  use(grand());
  for(const id of ['sound.voice','sound.algo','neuron.route'])
    assert.equal(C.when(id,{k:0,value:0,src:0,dst:1,amt:50,mode:1}),false,id);
});
test('8 second play moves the same slider',()=>{
  const src=read('daw-tracks.js');
  let on=true,value=64;
  const e={isConnected:true,sees:v=>value=v};
  const frame=Function('g','W','document',`let ran=false,carried=0;
    const M={lanesPlayed:[]}, meters=[], turn=()=>{}, isLevel=()=>false;
    ${src.slice(src.indexOf('function frame()'),src.indexOf('Object.assign(g, { record'))}
    return frame;`)({playing:()=>on,X:{played:()=>[['model',120]]}},{S88Plain:{}},{querySelectorAll:()=>[e]});
  frame();assert.equal(value,120);on=false;frame();value=64;on=true;frame();assert.equal(value,120);
});
for(const mode of ['reset','toggle','delete']) test('9 automation '+mode,async()=>{
  await init();use(grand());
  if(mode==='delete')await C.exec('track.duplicate',{t:0});
  const track=mode==='delete'?1:0;
  const path=['tracks',track,'patch','instrument','controls','hardness'];
  if(track)Doc.dispatch([O.set(path,73)],{label:'Rest'});
  await C.exec('auto.add',{track,param:'model:hardness',points:[{bar:0,val:.8},{bar:1,val:.8}]});
  M.flush();await M.play();H.frames(2);M.flush();
  try{
    assert.equal(M.lanesPlayed.length,1);
    if(track)await C.exec('track.remove',{t:0},{confirmed:true});
    else if(mode==='reset')Doc.dispatch([O.set(path,O.get(M.song,path))],{label:'Reset'});
    else{
      Doc.dispatch([O.set(path,75)],{label:'Hand'});M.flush();assert.equal(M.lanesPlayed.length,0);
      for(let i=0;i<2;i++){await C.exec('auto.toggle',{id:M.song.automation[0].id});M.flush();}
    }
    M.flush();assert.equal(M.lanesPlayed.length,mode==='reset'?0:1);
  }finally{await M.stop();H.frames(3);}
});
