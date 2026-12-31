// Genre Studio beside the person's song: hearing, keeping, undo, saving, and a catalog genre opened. With the page's own S88Hold.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import headless from './headless.js';
import {Node} from './lab-dom.mjs';
const require=createRequire(import.meta.url);
const H=headless.boot();
await H.ready;
const document={createElement:(/** @type {string} */ t)=>new Node(t),createElementNS:(/** @type {string} */ _,/** @type {string} */ t)=>new Node(t)};
Object.assign(globalThis,{document,requestAnimationFrame:()=>1,cancelAnimationFrame(){}});
/** @template T @param {T | null | undefined} x @param {string} [what] @returns {T} */
function sure(x,what='thing'){
  assert(x!=null,'Missing '+what);
  return x;
}
/** @param {unknown} w @returns {w is KeepPage} */
const isPage=w=>typeof w==='object'&&w!==null&&'S88Doc' in w&&'S88C' in w;
/** @type {unknown} */
const page=Reflect.get(globalThis,'window');
assert(isPage(page));
const W=page;
const {S88C:C,S88:M,S88App:A,S88Doc:Doc}=W;
W.addEventListener??=()=>{};
for(const f of ['kit/plain','kit/hold','genre-studio-music','genre-studio-map','genre-studio-recipe','genre-studio','studio-labs']) require('../ui/'+f+'.js');
W.S88Plain._undo=Doc; // (as ui/surface-kit.js)
C.get('band.newSong');C.get('design.genre.open');C.get('shapes.play');
await M.band.ready;
await Promise.all(['genres','patches','kits'].map(k=>W.S88Drawers.ready(k)));
const J=JSON.stringify, 
  /** as JSON keeps it @type {<T>(x: T) => T} */ clone=x=>JSON.parse(J(x));
const settled=()=>A.designGenreSettled(), dirty=()=>A.designGenreParts.current().dirty, draft=()=>sure(A.designGenreParts.current().genre,'draft');
const run=async(/** @type {string} */ id,/** @type {StageJson} */ args={},how={})=>{const r=await C.exec('design.genre.'+id,args,how);await settled();return r;};
/** two steps of undo of the person's own, one of them undone, and a genre open */
async function mine(){
  if(C.when('design.genre.hearStop')) await run('hearStop');
  for(const value of [101,102,103]){await C.exec('song.bpm',{value});Doc.seal();}
  await C.exec('edit.undo');
  await run('open',{name:'ACID HOUSE'});
  return {song:J(M.song),past:Doc.history.slice(),future:Doc.future.slice()};
}
/** @param {{song: string, past: object[], future: object[]}} was */
function same(was){
  assert.equal(J(M.song),was.song);
  assert.deepEqual([Doc.history.length,Doc.future.length],[was.past.length,was.future.length]);
  assert(was.past.every((e,i)=>Doc.history[i]===e)&&was.future.every((e,i)=>Doc.future[i]===e));
}
const swing=(/** @type {number} */ value)=>run('num',{f:'swing',value});

test('1 Undo while hearing is a Stop, and later draft edits leave the song alone',async()=>{
  const was=await mine();
  await run('hear');assert(A.designGenreHearing());
  await C.exec('edit.undo');
  assert(!A.designGenreHearing());
  same(was);
  await swing(31);
  assert(!C.when('design.genre.hearStop'));
  same(was);
  // Another song opened over it: Stop does not bring the old one back.
  await run('hear');
  const next=clone(M.song);next.name='ANOTHER';
  Doc.load(next);
  assert(!A.designGenreHearing());
  await swing(32);
  assert.equal(M.song.name,'ANOTHER');
});

test('2 any number of takes under a real hold are one step, and one Undo after Make gives the song back',async()=>{
  const was=await mine(), studio=W.S88GenreStudio.recipe();
  assert((await studio.run('studio-hear')).ok);await settled();
  for(let n=0;n<3;++n){
    const i=sure(studio.read().find(x=>x.group==='bass'&&x.meta.kind==='pitch'),'note');
    const f=sure(i.fields[0],'pitch'), value=sure(f.choices?.find(c=>c.value!==f.value),'another pitch').value;
    /** @type {Promise<StageRan> | undefined} */ let held;
    assert(W.S88Hold.start({pointerId:1,button:0,clientX:0,clientY:0},{end(){held=studio.run(i.key,{[f.name]:value});}}));
    W.S88Hold.finish({clientX:0,clientY:0});
    assert(sure(await held).ok);await settled();
    assert.equal(Doc.history.length,was.past.length+1);
  }
  await C.exec('song.bpm',{value:141}); // (the song itself, edited between two takes)
  await swing(20);
  assert.equal(Doc.history.length,was.past.length+1);
  Doc.seal();
  await run('make',{},{confirmed:true});
  assert.equal(Doc.history.length,was.past.length+1);
  await C.exec('edit.undo');
  assert.equal(J(M.song),was.song);
  assert(was.past.every((e,i)=>Doc.history[i]===e));
  // Sealed takes, and Stop.
  const again=await mine();
  await run('hear');Doc.seal();await swing(40);Doc.seal();await swing(41);
  await run('hearStop');
  same(again);
});

test('3 the keys undo the genre in its studio, and the song in a lab with no undo of its own',async()=>{
  const was=await mine();
  /** @param {string} id */
  async function room(id){
    /** @type {((e: object) => void)[]} */ const keys=[];
    const container=Object.assign(new Node('div'),{closest:()=>null});
    /** @type {KeepFrame & object} */
    const frameWin=Object.assign({},{S88L10n:W.S88L10n,S88C:C,S88Icons:{},focus(){},S88GenreStudioLab:W.S88GenreStudioLab,
      addEventListener(/** @type {string} */ n,/** @type {(e: object) => void} */ f){if(n==='keydown') keys.push(f);},
      S88StudioLabs:{...W.S88StudioLabs,mountStudioStage(/** @type {object} */ _,/** @type {string} */ name){W.S88StudioLabs.runtime.activeApp=name;}}});
    const doc={hasFocus:()=>true,body:container,querySelector:()=>null};
    Function('window','document',readFileSync(new URL('../ui/room-host.js',import.meta.url),'utf8'))(frameWin,doc);
    const page={leave(){},g:{browse:new Map(),U:{},paint(){}}};
    await sure(frameWin.S88RoomHost).open(id,container,{S88:M,S88App:A,S88C:C,S88Ops:W.S88Ops,S88Edits:W.S88Edits,S88Surface:{page},structuredClone,document:doc});
    return async(shiftKey=false)=>{
      const e={key:'z',metaKey:true,shiftKey,target:container,defaultPrevented:false,preventDefault(){e.defaultPrevented=true;}};
      for(const f of keys) f(e);
      assert(e.defaultPrevented);
      await H.tick(3);await settled();
    };
  }
  const container=new Node('div');
  let opened=false;
  await W.S88GenreStudioLab.mount(container,{},()=>{opened=true;return {destroy(){}};});
  const key=await room('lab:genre-studio');
  assert.equal(W.S88GenreStudioLab.history(),null);
  // (go on with the genre that is open)
  /** @type {unknown} */
  const again=Reflect.get(sure(container.querySelector('.gs-actions')?.querySelectorAll('button')[2],'the open genre'),'onclick');
  assert(typeof again==='function');await again();
  assert(opened&&W.S88GenreStudioLab.history());
  const before=draft().swing;
  await swing(before+7);
  await key();
  assert.equal(draft().swing,before);same(was);
  await key(true);
  assert.equal(draft().swing,before+7);same(was);
  while(C.when('design.genre.undo')) await key();
  await key();
  same(was); // (nothing left to undo there: not the song instead)
  W.S88GenreStudioLab.stop();
  assert.equal(W.S88GenreStudioLab.history(),null);
  const other=await room('lab:shapes');
  await other();
  assert.equal(Doc.history.length,was.past.length-1);
  await other(true);
  assert.equal(J(M.song),was.song);
});

test('4 every genre of the catalog keeps its chords when it is opened',async()=>{
  const chords=(/** @type {KeepSong} */ s)=>J(s.progs.map(p=>p.chords));
  /** @type {string[]} */ const other=[];
  const names=M.band.genres().map(g=>g.name);
  assert(names.length>=540);
  for(const name of names){
    const want=chords(await A.bandMake(name,88,true));
    await run('open',{name});
    M.band.setOwnGenres([{...clone(draft()),name:'KEPT MINE'}]);
    if(chords(await A.bandMake('KEPT MINE',88,true))!==want) other.push(name);
  }
  M.band.setOwnGenres([]);
  assert.deepEqual(other,[]);
});

test('4 the first chord edit starts from the chords of the take, and a rhythm edit leaves them free',async()=>{
  let checked=0;
  for(const {name} of M.band.genres()){
    const g=M.band.stellateGenre(name);
    if(!g.changes||!g.choose?.cycles||checked>=12) continue;
    ++checked;
    await run('open',{name});await run('seed',{value:88});
    const D=A.designGenreParts, take=()=>D.partsOf(M.band.rollGenre(draft(),88)).progs;
    const was=clone(take());
    await run('beat.hit',{k:0,lane:'K',step:1,value:'x'});
    assert.deepEqual(draft().changes,g.changes,name);
    assert(!draft().progs&&draft().choose?.cycles);
    assert.deepEqual(clone(take()),was);
    await run('prog.chord',{p:0,i:0,q:'SUS4'});
    assert(!draft().changes);
    sure(was[0]?.chords[0]).q='SUS4';
    assert.deepEqual(clone(take()),was,name);
    await run('undo');
    assert.deepEqual(draft().changes,g.changes);
    // A cycle written over is heard, and the script says the chords' kinds.
    assert.match(D.partsOf(draft()).progs.some(p=>p.chords.some(c=>c.q))?A.designGenreScript(draft()):'prog(0',/prog\(0/);
    await run('cycle',{c:0,bar:0,value:4});
    assert.equal(take()[0]?.chords[0]?.deg,4);
  }
  assert.equal(checked,12);
  // A progression added and taken away leaves the choices of the seed; one taken from their midst leaves the chords that are seen.
  await run('open',{name:'HOUSE'});await run('seed',{value:88});
  const D=A.designGenreParts, was=clone(draft());
  await run('prog.add',{value:'II V I'});await run('prog.remove',{p:3});
  assert.deepEqual([draft().cycles,draft().choose],[was.cycles,was.choose]);
  await run('prog.add',{value:'II V I'});
  const seen=clone(D.partsOf(draft()).progs.slice(1).map(p=>p.chords));
  await run('prog.remove',{p:0});
  assert.deepEqual(clone(D.partsOf(M.band.rollGenre(draft(),88)).progs.map(p=>p.chords)),seen);
});

test('5 a song being kept is kept, whatever is edited before it is ready',async()=>{
  const was=await mine();
  await run('hear');
  const build=A.bandMake;
  /** @type {(() => void) | undefined} */ let release;
  A.bandMake=async(...args)=>{await new Promise(r=>{release=()=>r(null);});return build(...args);};
  const made=C.exec('design.genre.make',{},{confirmed:true});
  await H.tick(3);
  A.bandMake=build;
  C.exec('design.genre.num',{f:'swing',value:22});
  release?.();
  await made;
  assert(!A.designGenreHearing());
  assert.match(sure(Doc.history.at(-1)).label,/^NEW /);
  assert.equal(Doc.history.length,was.past.length+1);
  await C.exec('edit.undo');
  assert.equal(J(M.song),was.song);
});

test('6 the section heard is heard on where it stands now',async()=>{
  await mine();
  const names=()=>draft().sections.map(s=>s.name);
  // (each has its own name, to know it by)
  draft().sections.forEach((s,i)=>{s.name='PART '+i;});
  const n=names().length;assert(n>=5);
  await run('hear',{i:3});
  const heard=()=>{const i=A.designGenreHearing()?.i;return i==null?null:names()[i];};
  await run('sec.remove',{i:0});assert.equal(heard(),'PART 3');
  await run('undo');assert.equal(heard(),'PART 3');
  await run('sec.move',{i:3,by:-1});assert.equal(heard(),'PART 3');
  await run('sec.move',{i:1,by:1});assert.equal(heard(),'PART 3');
  await run('sec.copy',{i:0});assert.equal(heard(),'PART 3');
  await run('sec.to',{i:0,to:4});assert.equal(heard(),'PART 3');
  await run('sec.to',{i:4,to:0});assert.equal(heard(),'PART 3');
  await run('sec.remove',{i:sure(A.designGenreHearing()?.i)});
  assert.equal(sure(A.designGenreHearing()).i,null);
  await run('hearStop');
});

test('7 a take after the engine stopped by itself plays',async()=>{
  await mine();await run('hear');H.frames(3);
  assert(A.playing());
  M.stop();H.frames(20);A.followEngine();
  assert(!A.playing());
  await swing(30);H.frames(5);
  assert(A.playing());
  await run('hearStop');
});

test('8 a save that fails leaves the draft unsaved, with its name',async()=>{
  await mine();await swing(9);
  const L=W.S88L, save=L.saveUser, name=draft().name;
  L.saveUser=()=>Promise.reject(Error('disk full'));
  try{await run('save',{value:'NOPE'});}catch{/* (said by the page) */}
  assert.deepEqual([draft().name,dirty()],[name,true]);
  // What is changed while it is being saved is not saved.
  /** @type {KeepGenre | undefined} */ let kept;
  L.saveUser=async(_,__,g)=>{kept=clone(g);await C.exec('design.genre.num',{f:'swing',value:12});};
  await run('save',{value:'YEP'});
  assert.deepEqual([sure(kept).name,sure(kept).swing,draft().name,dirty()],['YEP',9,'YEP',true]);
  L.saveUser=async()=>{};
  await run('save',{value:'YEP'});
  assert.equal(dirty(),false);
  L.saveUser=save;
});

test('9 saving over another genre of yours asks first',async()=>{
  const L=W.S88L, save=L.saveUser, list=L.user.genres, ask=W.S88Host.confirm;
  /** @type {string[]} */ const saved=[];
  /** @type {string[]} */ const asked=[];
  L.user.genres=['FIRST','SECOND'].map(name=>({name,json:J({...clone(M.band.stellateGenre('MINUET')),name})}));
  L.saveUser=async(_,name)=>{saved.push(name);};
  /** @type {(() => void) | undefined} */ let yes;
  W.S88Host.confirm=(q,ok)=>{asked.push(q.text);yes=ok;};
  try{
    await run('open',{name:'FIRST'});
    await run('save',{value:'FIRST'});
    assert.deepEqual([saved,asked.length],[['FIRST'],0]);
    await run('save',{value:'second'});
    assert.equal(saved.length,1);assert.match(sure(asked[0]),/SECOND/);
    yes?.();await settled();
    assert.deepEqual(saved,['FIRST','SECOND']);
    // The studio asks by itself.
    await run('open',{name:'FIRST'});
    const studio=W.S88GenreStudio.recipe();
    const no=await studio.run('studio-save',{value:'SECOND'});
    assert.equal(no.ok,false);assert.match(no.why,/SECOND/);
    assert.equal(saved.length,2);
    assert((await studio.run('studio-save',{value:'SECOND'},{confirmed:true})).ok);
    assert.deepEqual([saved.length,asked.length,draft().name],[3,1,'SECOND']);
  }finally{L.saveUser=save;L.user.genres=list;W.S88Host.confirm=ask;}
});

test('10 Shapes stops when the track it plays on moves',async()=>{
  const at=()=>M.song.tracks.findIndex((t,i)=>i>0&&t.mode===0);
  assert(at()>0);
  await C.exec('shapes.play',{t:at()});
  const P=W.S88Shapes;assert(P.pulse()>=0);
  await C.exec('shapes.vertex',{shape:0,index:0});
  H.wait(300);
  assert(P.pulse()>=0,'an edit of the shapes does not stop them');
  await C.exec('track.remove',{t:0},{confirmed:true});
  H.wait(300);
  assert.equal(P.pulse(),-1);
});

test('the studio names modes in words, and Earlier and Later point apart',async()=>{
  await mine();
  await run('sec.pick',{i:1});
  const items=W.S88GenreStudio.recipe().read(), icon=(/** @type {string} */ k)=>sure(items.find(i=>i.key===k),k).meta.icon;
  assert.deepEqual([icon('form-move-1'),icon('form-move1')],['left','right']);
  for(const {name} of M.band.genres()){
    const mode=M.band.stellateGenre(name).mode;
    assert.doesNotMatch(W.S88GenreStudio.modeName(mode),/^[A-Z]{3,4}$|^=/,mode);
  }
  assert.match(sure(items[0]).meta.about??'',/Minor/);
});
