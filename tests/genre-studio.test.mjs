// Studio picker and kit binding, separate from the page-free composition jobs.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fromCommands} from '../ui/lib/atlas/src/core.js';

import headless from './headless.js';
import {Node} from './lab-dom.mjs';
const require=createRequire(import.meta.url);
await headless.boot().ready;
/** @template T @param {T | null | undefined} x @param {string} what @returns {T} */
function sure(x,what){
  assert(x!=null,'Missing '+what);
  return x;
}
const document={
  createElement:(/** @type {string} */ tag)=>new Node(tag),
  createElementNS:(/** @type {string} */ _,/** @type {string} */ tag)=>new Node(tag)
};
/** @type {(() => void) | null} */
let frame=null;
const paint=()=>frame?.();
Object.assign(globalThis,{document,cancelAnimationFrame:()=>{frame=null;},
  requestAnimationFrame:(/** @type {() => void} */ f)=>{frame=f;return 1;}});
for(const file of ['kit/plain','genre-studio-music','genre-studio-map','genre-studio-compiler','genre-studio-recipe','genre-studio'])
  require('../ui/'+file+'.js');
/** @param {unknown} w @returns {w is StudioTestPage} */
const isPage=w=>typeof w==='object' && w!==null && 'S88GenreStudioLab' in w && 'S88' in w;
/** @type {unknown} */
const page=globalThis;
assert(isPage(page));
const {S88GenreStudioLab:lab,S88:M,S88App:A}=page;
const container=new Node('div'), before=JSON.stringify(M.song);
/** @type {StageRecipe | null} */
let opened=null;
/** @type {StudioTestHand | null} */
let held=null;
let arranged=false;
const studio=()=>sure(opened,'studio'), hand=()=>sure(held,'gesture');
page.confirm=()=>true;
page.S88Hold={start(_,gesture){held=gesture;return true;}};
/** @type {StudioTestAtlas} */
function open(canvas,map,{renderers,open}){
  opened=map;
  const source=fromCommands(map,{renderers}), view=source.commandViews?.[0];
  // (the room's own renderer asks for a box and its map alone)
  /** @type {unknown} */
  const mount=view?.mount;
  assert(isMount(mount));
  const body=mount(canvas,sure(source.commandView(sure(open[0],'view')),'map'));
  return {destroy(){body.close();source.close();}};
}
/** @param {unknown} f @returns {f is (box: Node, map: StageMap) => { close(): void }} */
function isMount(f){ return typeof f==='function'; }
/** What a control does with an event, which the test's Node keeps as onclick and the like
 * @param {Node} node @param {'click' | 'change' | 'submit' | 'keydown' | 'pointerdown'} kind @param {object} [event] */
function send(node,kind,event={}){
  /** @type {unknown} */
  const on=Reflect.get(node,'on'+kind);
  assert(typeof on==='function','Nothing hears '+kind);
  return on(event);
}
/** @param {Node | undefined} from @param {string} q */
const one=(from,q)=>sure(sure(from,'box of '+q).querySelector(q),q);
/** @param {Node} node @param {object} box */
const measure=(node,box)=>Reflect.set(node,'getBoundingClientRect',()=>box);
const draft=()=>sure(A.designGenreParts.current().genre,'draft');
/** @param {string} part */
const panel=part=>sure(container.querySelectorAll('article').find(e=>e.dataset.part===part),part);
/** @param {string} key */
const button=key=>sure(container.querySelectorAll('button').find(e=>e.dataset.key===key),key);
/** @param {string} key */
async function click(key){
  await send(button(key),'click');paint();
}
const back=()=>send(one(one(container,'header'),'button'),'click');
await lab.mount(container,{openArrange(){arranged=true;}},open);
/** @param {string} [name] */
async function choose(name){
  const picker=one(container,'select');
  if(name){
    Reflect.set(picker,'value',name);
    await send(picker,'change');
  }
  const [edit,blank]=one(container,'.gs-actions').querySelectorAll('button');
  await send(sure(name?edit:blank,'action'),'click');
  assert.equal(JSON.stringify(M.song),before);
}
await choose();
assert(draft().sections.length>0);
await click('lead-new');
assert.equal(draft().tunes[2]?.length,2);
assert((await studio().run('rules-bpm',{value:110})).ok);
assert.equal(draft().bpm,110);
await back();
/** what the draft says in a script */
const source=()=>page.S88GenreSpl.read(draft());
// Previously the last bar of counter.line still ran to step 52 (or later)
// after changing to a twelve-step measure. The next unrelated edit threw.
for(const name of ['JAZZ-FUNK','FM SOUL','FUGUE','GIRL GROUP']){
  await choose(name);
  const line=()=>sure(source().counter?.line,'counter line');
  const was=JSON.stringify(line());
  assert(line().some(([s])=>s===52));
  const oldParts=structuredClone(sure(draft().extras,'extras'));
  await pick('rules-meter','3/4');
  assert(line().every(([s,,l])=>s+l<=48));
  assert((await studio().run('form-tempo0',{value:89})).ok);
  await click('studio-undo');
  await click('studio-undo');
  assert.equal(JSON.stringify(line()),was);
  if(name==='JAZZ-FUNK'){
    await pick('rules-meter','3/4');
    draft().extras=oldParts; // Simulate a saved draft from before secondary parts were resized.
    assert((await studio().run('form-tempo0',{value:90})).ok);
    assert(line().every(([s,,l])=>s+l<=48));
  }
  await back();
}
await choose('ACID HOUSE');
{
  const net=sure(studio().network(),'network');
  const p=sure(net.points.find(p=>p.name==='SHAABI'),'target');
  const plot=one(container,'.gs-net-plot'),original=JSON.stringify(source());
  measure(plot,{left:0,top:0,width:1000,height:400});
  send(plot,'pointerdown',{clientX:50,clientY:100});
  hand().move({clientX:p.x*1000,clientY:p.y*400});
  hand().cancel();paint();
  assert.equal(JSON.stringify(source()),original);
  send(plot,'pointerdown',{clientX:p.x*1000,clientY:p.y*400});
  await hand().end();await A.designGenreSettled();paint();
  assert.deepEqual(studio().read().find(i=>i.meta.kind==='graph')?.fields[0]?.value,{SHAABI:100});
  assert(one(container,'.gs-net-steps').querySelectorAll('button').length>1);
  assert(A.designGenreHearing());
  await click('studio-undo');await A.designGenreSettled();paint();
  assert(JSON.stringify(source())===original);
  await click('studio-stop');
}
{
  const values=()=>studio().read().filter(i=>i.meta.dial).map(i=>Number(i.fields[0]?.value));
  const original=values();
  const surface=()=>{
    const el=one(container,'.gs-surface');
    measure(el,{left:0,bottom:100,height:100,width:700});
    return el;
  };
  /** @param {number} n */
  const action=async n=>{await send(sure(one(container,'.gs-shape-actions').querySelectorAll('button')[n],'shape action'),'click');paint();};
  await action(0); // pin
  send(surface(),'pointerdown',{clientX:5,clientY:80});
  hand().move({clientX:650,clientY:20});
  assert.deepEqual(values(),original,'moving only previews');
  hand().cancel();paint();
  assert.deepEqual(values(),original);
  send(surface(),'pointerdown',{clientX:5,clientY:80});
  hand().move({clientX:650,clientY:20});
  await hand().end();paint();
  assert.deepEqual(values(),[20,30,40,50,60,70,80],'interpolate across skipped columns');
  await action(1); // swap with pin
  assert.deepEqual(values(),original);
  await action(2);
  assert.deepEqual(values(),original.map((v,i)=>Math.round((v+20+10*i)/2)));
  for(let j=0;j<3;j++)await click('studio-undo');
  assert.deepEqual(values(),original);
  surface();
  send(one(one(container,'.gs-families'),'b'),'pointerdown',{clientY:60});
  hand().move({clientX:50,clientY:45});
  await hand().end();paint();
  assert.deepEqual(values(),original.map((v,i)=>i<2?v+15:v));
  await click('studio-undo');
  const event={key:'ArrowUp',preventDefault(){},stopPropagation(){}};
  await send(one(container,'.gs-point'),'keydown',event);paint();
  assert.deepEqual(values(),original.map((v,i)=>i===0?v+1:v));
  await click('studio-undo');
  const pages=()=>one(container,'.gs-pages').querySelectorAll('button');
  await send(sure(pages().find(p=>p.dataset.page==='bass'),'bass page'),'click');paint();
  assert.equal(Reflect.get(panel('bass'),'hidden'),false);
  assert.equal(Reflect.get(one(container,'.gs-explore'),'hidden'),true);
  await send(sure(pages()[0],'explore'),'click');paint();
  await click('studio-hear');
  assert.equal(container.querySelectorAll('.gs-staff').length,4);
  await send(one(one(container,'.gs-score'),'button'),'click');paint();
  assert.equal(Reflect.get(panel('form'),'hidden'),false);
  await click('studio-stop');
}
await back();
await choose('AFROBEATS');
await click('studio-hear');
assert.equal(studio().read().filter(i=>i.meta.kind==='jump').length,7);
const sung=()=>sure(studio().voices()[4]?.playing.voice,'second voice').notes.map(n=>n.w).filter(Boolean);
const impact=()=>sure(studio().impact(),'impact');
const originalWords=sung();
/** @param {string} key @param {string} value */
const write=async(key,value)=>{
  const form=sure(panel('lyrics').querySelectorAll('form').find(f=>one(f,'textarea').dataset.key===key),key);
  Reflect.set(one(form,'textarea'),'value',value);
  assert(await send(form,'submit',{preventDefault(){}}));
  await A.designGenreSettled();
  paint();
};
await write('lyrics-chorus','see the stars\ncount the days');
assert.deepEqual(draft().words?.text?.chorus,['see the stars','count the days']);
assert.equal(impact().changes[0]?.absolute,5);
assert.equal(sung()[0],'see');
assert.match(one(container,'.gs-impact').textContent,/HOOK.*5.*SECOND VOICE/);
await click('studio-go-voice');
assert.equal(A.designGenreParts.selSec(),1);
assert(studio().read().find(i=>i.key==='studio-go-voice')?.meta.motif?.notes.some(n=>n.w==='see'));
await write('lyrics-section','one more time');
assert.equal(sung()[0],'one');
assert.deepEqual(impact().changes.map(b=>b.absolute),[5,6,7,8,9,10,11,12]);
await write('lyrics-voice','sing aloud');
assert.equal(sung()[0],'sing');
await write('lyrics-voice','');
assert.equal(sung()[0],'one');
for(let k=0;k<4;k++){await click('studio-undo');await A.designGenreSettled();paint();}
assert.deepEqual(sung(),originalWords);
await click('studio-stop');
await back();
for(const name of ['MINUET','SHAABI','GAMELAN','DRONE','BLUEGRASS','ACID HOUSE']){
  await choose(name);
  assert.equal(draft().parent,name);
  assert(panel('harmony').querySelector('.gs-chords'));
  const items=studio().read();
  assert(items.every(i=>i.command.startsWith('design.genre.')));
  assert(items.some(i=>i.meta.kind==='pitch'));
  assert(container.querySelectorAll('.gs-grid').every(g=>!g.querySelector('select')));
  const sliders=container.querySelectorAll('[role=slider]');
  assert.equal(sliders.length,items.filter(i=>i.fields[0]?.kind==='number').length);
  for(const slider of sliders){
    const label=items.find(i=>i.key===slider.dataset.k)?.label;
    assert(label);
    assert.equal(one(slider,'b').textContent,label);
    assert.equal(slider.getAttribute('aria-label'),label);
  }
  assert(panel('rules').querySelectorAll('.gs-family').length>=4);
  if(name==='SHAABI'){
    assert(panel('percussion').querySelector('.gs-grid'));
    await click('percussion-clap0');
    const claps=sure(source().percussion?.steps.clap,'claps');
    assert.equal(claps[0],0);
    assert(typeof claps[1]==='object'&&claps[1].chance===60);
    await click('studio-undo');
  }
  if(name==='DRONE'){
    assert(!container.querySelectorAll('article').some(e=>e.dataset.part==='drums'));
    await pick('texture-rule-texture.sound','Violin, model');
    assert.equal(source().texture?.sound,'Violin, model');
    await click('studio-undo');
  }
  if(name!=='ACID HOUSE') await back();
}
assert.equal(container.querySelectorAll('.gs-grid').length,4);
assert(panel('bass').querySelector('.gs-note'));
const otherPlayers=()=>['lead','chords'].map(role=>panel(role).querySelectorAll('.gs-note').length);
const original=otherPlayers();
assert(original.every(n=>n>0));
await click('bass-new');
assert.deepEqual(otherPlayers(),original,'adding a bass pattern must keep other generators playing');
const grid=()=>one(panel('bass'),'.gs-grid');
const notes=()=>M.band.parseTheme(sure(draft().tunes[0]?.[1],'tune').text,16).notes;
assert.equal(notes().length,0);
measure(one(grid(),'.gs-plane'),{top:0});
await send(one(grid(),'.gs-column'),'click',{clientY:77});paint();
assert.equal(notes().length,1);
/** @param {boolean} edge */
const grab=edge=>{
  measure(one(grid(),'.gs-plane'),{width:grid().querySelectorAll('.gs-column').length*50,top:0});
  const chip=one(grid(),'.gs-note');
  send(chip,'pointerdown',{button:0,clientX:0,clientY:0,target:edge?chip.lastChild:chip});
};
Reflect.set(grid(),'scrollLeft',460);
grab(false);hand().move({clientX:100,clientY:-22});await hand().end();paint();
assert.deepEqual(notes(),[{s:2,d:1,l:1}]);
assert.equal(Reflect.get(grid(),'scrollLeft'),460);
grab(true);hand().move({clientX:100,clientY:0});await hand().end();paint();
assert.equal(notes()[0]?.l,3);
await click('studio-undo');assert.equal(notes()[0]?.l,1);
await send(one(grid(),'.gs-note'),'keydown',{key:'Delete',preventDefault(){},stopPropagation(){}});paint();
assert.equal(notes().length,0);
await click('bass-theme0');
const reverse=one(button('bass-REV'),'path').attrs.d;
await click('bass-REV');
assert.equal(one(button('bass-variant0'),'path').attrs.d,reverse);

assert.equal(draft().vars[0]?.[0]?.kind,'REV');
await click('harmony-plus');
await click('drums-K0');
assert.equal(JSON.stringify(M.song),before);
await click('studio-hear');
assert(A.designGenreHearing());
assert.match(one(container,'.gs-position').textContent,/DRUMS/);
/** @param {string} part */
const cursorHidden=part=>Reflect.get(one(panel(part),'.gs-cursor'),'hidden');
assert.equal(cursorHidden('drums'),false);
assert.equal(cursorHidden('bass'),true);
const sizes=panel('bass').querySelectorAll('.pl-seg').find(e=>e.getAttribute('aria-label')==='Bars');
await send(sure(sure(sizes,'pattern lengths').querySelectorAll('button')[3],'four bars'),'click');
await A.designGenreSettled();paint();
assert.equal(draft().tunes[0]?.[0]?.text.length,64);
assert(A.designGenreHearing());
await click('studio-undo');
await A.designGenreSettled();paint();
const doc=page.S88Doc, depth=doc.history.length;
/** the track of one of the band: 0 the drums, 3 the lead @param {number} m */
const track=m=>sure(M.song.tracks[M.song.band.members[m]??-1],'player '+m);
/** @type {string[]} */
const sent=[];
for(const k of /** @type {const} */ (['replaceSoon','stop','play','locate'])) {
  const orig=M[k];
  M[k]=(...args)=>{sent.push(k);return orig?.(...args);};
}
/** @param {string} key @param {string} label */
async function pick(key,label) {
  const field=studio().read().find(i=>i.key===key)?.fields[0];
  const n=sure(field?.choices,'choices').findIndex(c=>c.label===label);
  assert(n>=0,label);
  const select=sure(container.querySelectorAll('select').find(s=>s.dataset.key===key),key);
  await send(select,'change',{target:{value:String(n)}});
  paint();
}
await pick('lead-sound','Accordion, model');
await A.designGenreSettled();
assert.equal(track(3).patch.name,'Accordion, model');
const kit=JSON.stringify(track(0).kit);
await pick('drums-sound','World kit, sampled');
await A.designGenreSettled();
assert.equal(track(0).sound,'World kit, sampled');
assert(JSON.stringify(track(0).kit)!==kit);
await click('form-listen');
assert(M.song.sections.length>1 && A.designGenreHearing()?.i!=null);
await click('drums-K0');
await A.designGenreSettled();
assert(A.designGenreHearing()?.i!=null);
await click('studio-hear');
assert.equal(A.designGenreHearing()?.i,null);
assert.equal(doc.history.length,depth);
assert.deepEqual(sent,Array(5).fill('replaceSoon'));
// Finish an old build after a newer choice. The stale result must never be sent.
const build=A.bandMake;
/** @type {(() => void) | null} */
let letGo=null;
const release=()=>sure(letGo,'waiting build')();
/** a build that waits to be let go @type {typeof build} */
const late=async (...args)=>{
  /** @type {Promise<void>} */
  const wait=new Promise(resolve=>{letGo=resolve;});
  await wait;
  return build(...args);
};
A.bandMake=late;
await pick('lead-sound','Violin, model');
assert(letGo);
A.bandMake=build;
await pick('lead-sound','Cello, model');
release();
await A.designGenreSettled();
assert.equal(track(3).patch.name,'Cello, model');
assert.deepEqual(sent,Array(6).fill('replaceSoon'));
const heard=JSON.stringify(M.song.tracks);
A.bandMake=late;
await click('drums-K0');
await click('studio-stop');
assert.equal(JSON.stringify(M.song),before);
release();
await A.designGenreSettled();
A.bandMake=build;
assert.equal(JSON.stringify(M.song),before,'late result after Stop');
await click('studio-undo');
await click('studio-hear');
sent.length=0;
await click('studio-make');
assert.deepEqual(sent,['replaceSoon']);
assert(!A.designGenreHearing());
assert.equal(doc.history.length,depth);
assert.equal(arranged,true);
assert.equal(JSON.stringify(M.song.tracks),heard);
lab.stop();
assert.equal(container.childNodes.length,0);
console.log('Genre drafts, meter, sung parts, lyrics, map controls, note gestures, variation, preview and Arrange passed.');
