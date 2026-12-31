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
require('../ui/genre-studio.js');
const {S88GenreStudioLab:lab,S88:M}=window;
const container=new Node('div'), before=JSON.stringify(M.song);
let studio;
function open(canvas,map,{views,open}){
  studio=map;
  const source=fromCommands(map,{views});
  const body=views[0].mount(canvas,source.commandView(open[0]));
  return {destroy(){body.close();source.close();}};
}
await lab.mount(container,{},open);
const picker=container.querySelector('select');
assert(picker && picker.children.length>=6,container.textContent);
const catalog=picker.lastChild.children;
assert.equal(picker.children.length-1+catalog.length,540);
for(const option of [...picker.children].slice(0,-1)){
  picker.value=option.attrs.value;
  await picker.onchange();
  if(!studio) assert.equal(JSON.stringify(M.song),before);
  const write=container.querySelector('.gs-actions').lastChild;
  write.onclick();
  assert.equal(studio.plan.genre,picker.value);
  assert.equal(M.song.band.genre,picker.value);
  assert(container.querySelector('.gs-grid'));
  const sliders=container.querySelectorAll('[role=slider]');
  const expected=studio.read().filter(i=>i.fields[0]?.kind==='number');
  assert(expected.length>0);
  assert.equal(sliders.length,expected.length);
  for(const slider of sliders){
    const item=expected.find(i=>i.key===slider.dataset.k);
    assert(item?.label,slider.dataset.k);
    assert(!slider.classList.contains('bare'),item.label+' hides its name and value');
    assert.equal(slider.querySelector('b').textContent,item.label);
    assert.equal(slider.getAttribute('aria-label'),item.label);
    assert.equal(slider.querySelector('output').textContent,slider.getAttribute('aria-valuetext'));
  }
  const change=container.querySelector('aside').querySelector('button');
  await change.onclick();
  frame();
  assert(studio.position().parts[0].pat.notes.length);
  const back=container.querySelector('header').querySelector('button');
  await back.onclick();
  assert.equal(frame,null);
}
for(const name of ['MINUET','SHAABI','WALTZ']){
  picker.value=name;
  await picker.onchange();
  const actions=container.querySelector('.gs-actions');
  const example=actions.children[actions.children.length-2];
  example.onclick();
  const hint=()=>container.querySelector('aside');
  const idea=()=>studio.ideas(studio.read());
  assert(hint().textContent.includes(idea().why));
  await hint().lastChild.onclick();
  frame();
  assert.equal(studio.position().clip.k,idea().evidence.clip);
  const kind=idea().evidence.kind;
  await hint().lastChild.onclick();
  frame();
  assert.equal(studio.ideas(studio.read(),kind).evidence.known.length,1);
  await container.querySelector('header').querySelector('button').onclick();
}
lab.stop();
assert.equal(container.childNodes.length,0);
console.log('All six choices open, write a first note and return to the picker.');
