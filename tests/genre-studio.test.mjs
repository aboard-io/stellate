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
for(const option of picker.children){
  picker.value=option.attrs.value;
  await picker.onchange();
  if(!studio) assert.equal(JSON.stringify(M.song),before);
  const write=container.querySelector('.gs-actions').lastChild;
  write.onclick();
  assert.equal(studio.plan.genre,picker.value);
  assert.equal(M.song.band.genre,picker.value);
  assert(container.querySelector('.gs-grid'));
  const change=container.querySelector('aside').querySelector('button');
  await change.onclick();
  frame();
  assert(studio.position().parts[0].pat.notes.length);
  const back=container.querySelector('header').querySelector('button');
  await back.onclick();
  assert.equal(frame,null);
}
lab.stop();
assert.equal(container.childNodes.length,0);
console.log('All six choices open, write a first note and return to the picker.');
