// Exercise the room's event handlers without a browser or an audio device.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const calls=[], timers=new Map();
globalThis.window=globalThis;
window.addEventListener=window.removeEventListener=()=>{};
window.ResizeObserver=class {observe(){} disconnect(){}};
window.devicePixelRatio=3;
const node=(tag,props,...children)=>{
  const element={tag,children:[],style:{},...props,clientWidth:366,
    append(...items){this.children.push(...items.flat().filter(Boolean));},
    replaceChildren(...items){this.children=[];this.append(...items);},
    setAttribute(k,v){this[k]=v;},setPointerCapture(){},addEventListener(){},
    querySelectorAll(t){return all(this).filter(c=>c.tag===t);},
    getContext(){return new Proxy({canvas:this},{get:(o,k)=>o[k]??(()=>{})});}
  };
  if (tag==='button') element.textContent=children[0];
  element.append(...children);
  return element;
};
const all=e=>[e,...(e.children||[]).flatMap(all)];
const root=node('main');
const find=name=>all(root).find(e=>e.textContent===name || e['aria-label']===name);
window.S88Rooms={made:{}};
window.S88Plain={h:node,choice:()=>node('div'),range:()=>node('div')};
window.S88Keybed={black:()=>false};
window.S88MusicLabels={noteName:String};
window.S88SFZ={};
const row={sample:0,lokey:36,hikey:72,loop_mode:'loop_sustain',loop_start:64,loop_end:1000};
window.S88={song:{tracks:[{mode:0,patch:{sampler:{regions:[row]}}}]},
  samples:[{rate:48000,data:new Float32Array(4000)}],
  call:name=>calls.push(name),start(){},noteOn:()=>calls.push('on'),noteOff:()=>calls.push('off')};
require('../ui/room-sampler.js');
const room=S88Rooms.made.sampler(root,{U:{t:0},undo:()=>calls.push('undo')});
const canvas=find('Key and velocity ranges');
assert.equal(canvas.width,366*3);
assert.equal(canvas.height,180*3);
const fade=find('Loop fade');
assert(parseInt(fade.style.top)+parseInt(fade.style.height)<=160);
const set=globalThis.setTimeout;
globalThis.setTimeout=(fn,ms)=>timers.set(ms,fn);
try {
  find('Hear').onclick();
  assert.equal(timers.size,0);
  find('Stop region').onclick();
  const key=find('Keyboard').children[0];
  key.onpointerdown({pointerId:1});
  assert.equal(timers.size,0);
  key.onpointercancel();
  key.onpointerdown({pointerId:2});
  key.onpointerup();
  find('Undo').onclick();
  assert.deepEqual(calls,['noteOn','noteOff','on','off','on','off','undo']);
} finally {globalThis.setTimeout=set;}
row.loop_start=0;
room.paint(true);
assert(!find('Loop fade'));
assert(all(root).some(e=>typeof e==='string' && e.includes('Move In past')));
for (const mode of ['no_loop','one_shot']) {
  row.loop_mode=mode;
  room.paint(true);
  for (const name of ['Loop start','Loop end','Loop fade']) assert(!find(name));
}
room.close();
console.log('Held audition, cancel, Undo, canvas and loop controls passed');
