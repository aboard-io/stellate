// Studio picker and kit binding, separate from the page-free composition jobs.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fromCommands} from '../ui/lib/atlas/src/core.js';

import {Node} from './lab-dom.mjs';
const require=createRequire(import.meta.url);
const H=require('./headless.js').boot();
await H.ready;
const document={createElement:tag=>new Node(tag),createElementNS:(_,tag)=>new Node(tag)};
let frame;
Object.assign(globalThis,{document,requestAnimationFrame:f=>{frame=f;return 1;},cancelAnimationFrame:()=>{frame=null;}});
require('../ui/kit/plain.js');
require('../ui/genre-studio-music.js');
require('../ui/genre-studio-map.js');
require('../ui/genre-studio-compiler.js');
require('../ui/genre-studio-recipe.js');
require('../ui/genre-studio.js');
const {S88GenreStudioLab:lab,S88:M}=window;
const container=new Node('div'), before=JSON.stringify(M.song);
let studio,hand,arranged=false;
window.confirm=()=>true;
window.S88Hold={start(e,gesture){hand=gesture;return true;}};
function open(canvas,map,{renderers,open}){
  studio=map;
  const source=fromCommands(map,{renderers});
  const body=source.commandViews[0].mount(canvas,source.commandView(open[0]));
  return {destroy(){body.close();source.close();}};
}
const A=window.S88App;
const draft=()=>A.designGenreParts.current().genre;
const panel=part=>container.querySelectorAll('article').find(e=>e.dataset.part===part);
const button=key=>container.querySelectorAll('button').find(e=>e.dataset.key===key);
async function click(key){
  const b=button(key);assert(b,key);
  await b.onclick(); frame?.();
}
await lab.mount(container,{openArrange(){arranged=true;}},open);
async function choose(name){
  const picker=container.querySelector('select');
  if(name){
    picker.value=name;
    await picker.onchange();
  }
  await container.querySelector('.gs-actions').children[name?0:1].onclick();
  assert.equal(JSON.stringify(M.song),before);
}
await choose();
assert(draft().sections.length>0);
await click('lead-new');
assert.equal(draft().tunes[2].length,2);
assert((await studio.run('rules-bpm',{value:110})).ok);
assert.equal(draft().bpm,110);
await container.querySelector('header').querySelector('button').onclick();
// Previously the last bar of counter.line still ran to step 52 (or later)
// after changing to a twelve-step measure. The next unrelated edit threw.
for(const name of ['JAZZ-FUNK','FM SOUL','FUGUE','GIRL GROUP']){
  await choose(name);
  const line=()=>window.S88GenreSpl.read(draft()).counter.line;
  const was=JSON.stringify(line());
  assert(line().some(([s])=>s===52));
  const oldParts=structuredClone(draft().extras);
  await pick('rules-meter','3/4');
  assert(line().every(([s,,l])=>s+l<=48));
  assert((await studio.run('form-tempo0',{value:89})).ok);
  await click('studio-undo');
  await click('studio-undo');
  assert.equal(JSON.stringify(line()),was);
  if(name==='JAZZ-FUNK'){
    await pick('rules-meter','3/4');
    draft().extras=oldParts; // Simulate a saved draft from before secondary parts were resized.
    assert((await studio.run('form-tempo0',{value:90})).ok);
    assert(line().every(([s,,l])=>s+l<=48));
  }
  await container.querySelector('header').querySelector('button').onclick();
}
await choose('AFROBEATS');
await click('studio-hear');
assert.equal(studio.read().filter(i=>i.meta.kind==='jump').length,7);
const sung=()=>studio.voices()[4].playing.voice.notes.map(n=>n.w).filter(Boolean);
const originalWords=sung();
const write=async(key,value)=>{
  const form=panel('lyrics').querySelectorAll('form').find(f=>f.querySelector('textarea').dataset.key===key);
  form.querySelector('textarea').value=value;
  assert(await form.onsubmit({preventDefault(){}}));
  await A.designGenreSettled();
  frame();
};
await write('lyrics-chorus','see the stars\ncount the days');
assert.deepEqual(draft().words.text.chorus,['see the stars','count the days']);
assert.equal(studio.impact().changes[0].absolute,5);
assert.equal(sung()[0],'see');
assert.match(container.querySelector('.gs-impact').textContent,/HOOK.*5.*SECOND VOICE/);
await click('studio-go-voice');
assert.equal(A.designGenreParts.selSec(),1);
assert(studio.read().find(i=>i.key==='studio-go-voice').meta.motif.notes.some(n=>n.w==='see'));
await write('lyrics-section','one more time');
assert.equal(sung()[0],'one');
assert.deepEqual(studio.impact().changes.map(b=>b.absolute),[5,6,7,8,9,10,11,12]);
await write('lyrics-voice','sing aloud');
assert.equal(sung()[0],'sing');
await write('lyrics-voice','');
assert.equal(sung()[0],'one');
for(let k=0;k<4;k++){await click('studio-undo');await A.designGenreSettled();frame();}
assert.deepEqual(sung(),originalWords);
await click('studio-stop');
await container.querySelector('header').querySelector('button').onclick();
for(const name of ['MINUET','SHAABI','GAMELAN','DRONE','BLUEGRASS','ACID HOUSE']){
  await choose(name);
  assert.equal(draft().parent,name);
  assert(panel('harmony').querySelector('.gs-chords'));
  const items=studio.read();
  assert(items.every(i=>i.command.startsWith('design.genre.')));
  assert(items.some(i=>i.meta.kind==='pitch'));
  assert(container.querySelectorAll('.gs-grid').every(g=>!g.querySelector('select')));
  const sliders=container.querySelectorAll('[role=slider]');
  assert.equal(sliders.length,items.filter(i=>i.fields[0]?.kind==='number').length);
  for(const slider of sliders){
    const label=items.find(i=>i.key===slider.dataset.k)?.label;
    assert(label);
    assert.equal(slider.querySelector('b').textContent,label);
    assert.equal(slider.getAttribute('aria-label'),label);
  }
  assert(panel('rules').querySelectorAll('.gs-family').length>=4);
  if(name==='SHAABI'){
    assert(panel('percussion').querySelector('.gs-grid'));
    await click('percussion-clap0');
    const claps=window.S88GenreSpl.read(draft()).percussion.steps.clap;
    assert.equal(claps[0],0);
    assert.equal(claps[1].chance,60);
    await click('studio-undo');
  }
  if(name==='DRONE'){
    assert(!panel('drums'));
    await pick('texture-rule-texture.sound','Violin, model');
    assert.equal(window.S88GenreSpl.read(draft()).texture.sound,'Violin, model');
    await click('studio-undo');
  }
  if(name!=='ACID HOUSE') await container.querySelector('header').querySelector('button').onclick();
}
assert.equal(container.querySelectorAll('.gs-grid').length,4);
assert(panel('bass').querySelector('.gs-note'));
const otherPlayers=()=>['lead','chords'].map(role=>panel(role).querySelectorAll('.gs-note').length);
const original=otherPlayers();
assert(original.every(n=>n>0));
await click('bass-new');
assert.deepEqual(otherPlayers(),original,'adding a bass pattern must keep other generators playing');
const grid=()=>panel('bass').querySelector('.gs-grid');
const notes=()=>M.band.parseTheme(draft().tunes[0][1].text,16).notes;
assert.equal(notes().length,0);
grid().querySelector('.gs-plane').getBoundingClientRect=()=>({top:0});
await grid().querySelector('.gs-column').onclick({clientY:77});frame();
assert.equal(notes().length,1);
const grab=edge=>{
  const plane=grid().querySelector('.gs-plane');
  plane.getBoundingClientRect=()=>({width:grid().querySelectorAll('.gs-column').length*50,top:0});
  const chip=grid().querySelector('.gs-note');
  chip.onpointerdown({button:0,clientX:0,clientY:0,target:edge?chip.lastChild:chip});
};
grid().scrollLeft=460;
grab(false);hand.move({clientX:100,clientY:-22});await hand.end();frame();
assert.deepEqual(notes(),[{s:2,d:1,l:1}]);
assert.equal(grid().scrollLeft,460);
grab(true);hand.move({clientX:100,clientY:0});await hand.end();frame();
assert.equal(notes()[0].l,3);
await click('studio-undo');assert.equal(notes()[0].l,1);
await grid().querySelector('.gs-note').onkeydown({key:'Delete',preventDefault(){},stopPropagation(){}});frame();
assert.equal(notes().length,0);
await click('bass-theme0');
const reverse=button('bass-REV').querySelector('path').attrs.d;
await click('bass-REV');
assert.equal(button('bass-variant0').querySelector('path').attrs.d,reverse);

assert.equal(draft().vars[0][0].kind,'REV');
await click('harmony-plus');
await click('drums-K0');
assert.equal(JSON.stringify(M.song),before);
await click('studio-hear');
assert(A.designGenreHearing());
assert.match(container.querySelector('.gs-position').textContent,/DRUMS/);
assert.equal(panel('drums').querySelector('.gs-cursor').hidden,false);
assert.equal(panel('bass').querySelector('.gs-cursor').hidden,true);
const sizes=panel('bass').querySelectorAll('.pl-seg').find(e=>e.getAttribute('aria-label')==='Bars');
assert(sizes);
await sizes.querySelectorAll('button')[3].onclick();
await A.designGenreSettled();frame();
assert.equal(draft().tunes[0][0].text.length,64);
assert(A.designGenreHearing());
await click('studio-undo');
await A.designGenreSettled();frame();
const doc=window.S88Doc, depth=doc.history.length;
const track=m=>M.song.tracks[M.song.band.members[m]];
const sent=[];
for(const k of ['replaceSoon','stop','play','locate']) {
  const orig=M[k];
  M[k]=(...args)=>{sent.push(k);return orig?.(...args);};
}
async function pick(key,label) {
  const field=studio.read().find(i=>i.key===key).fields[0];
  const n=field.choices.findIndex(c=>c.label===label);
  assert(n>=0,label);
  const select=container.querySelectorAll('select').find(s=>s.dataset.key===key);
  await select.onchange({target:{value:String(n)}});
  frame?.();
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
assert(M.song.sections.length>1 && A.designGenreHearing().i!=null);
await click('drums-K0');
await A.designGenreSettled();
assert(A.designGenreHearing().i!=null);
await click('studio-hear');
assert.equal(A.designGenreHearing().i,null);
assert.equal(doc.history.length,depth);
assert.deepEqual(sent,Array(5).fill('replaceSoon'));
// Finish an old build after a newer choice. The stale result must never be sent.
const build=A.bandMake;
let release;
A.bandMake=async (...args)=>{await new Promise(resolve=>{release=resolve;});return build(...args);};
await pick('lead-sound','Violin, model');
assert(release);
A.bandMake=build;
await pick('lead-sound','Cello, model');
release();
await A.designGenreSettled();
assert.equal(track(3).patch.name,'Cello, model');
assert.deepEqual(sent,Array(6).fill('replaceSoon'));
const heard=JSON.stringify(M.song.tracks);
A.bandMake=async (...args)=>{await new Promise(resolve=>{release=resolve;});return build(...args);};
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
