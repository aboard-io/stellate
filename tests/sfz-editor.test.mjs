// Exercise the room's event handlers without a browser or an audio device.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

/**
 * @typedef {{
 *   tag: string;
 *   children: (FakeEl | string)[];
 *   style: Record<string, string>;
 *   clientWidth: number;
 *   width?: number;
 *   height?: number;
 *   textContent?: string;
 *   'aria-label'?: string;
 *   onclick?: () => void;
 *   onpointerdown?: (e: { pointerId: number }) => void;
 *   onpointercancel?: () => void;
 *   onpointerup?: () => void;
 *   append(...items: unknown[]): void;
 *   replaceChildren(...items: unknown[]): void;
 *   setAttribute(k: string, v: string): void;
 *   setPointerCapture(): void;
 *   addEventListener(): void;
 *   querySelectorAll(t: string): FakeEl[];
 *   getContext(): object;
 * }} FakeEl
 */

const require=createRequire(import.meta.url);
/** @type {string[]} */
const calls=[];
/** @type {Map<number, unknown>} */
const timers=new Map();
Reflect.set(globalThis,'window',globalThis);
Reflect.set(window,'addEventListener',()=>{});
Reflect.set(window,'removeEventListener',()=>{});
Reflect.set(window,'ResizeObserver',class {observe(){} disconnect(){}});
Reflect.set(window,'devicePixelRatio',3);
/** @param {unknown} v @returns {v is FakeEl} */
function isFakeEl(v) {
  return typeof v === 'object' && v !== null && 'tag' in v && typeof v.tag === 'string';
}
/** @param {string} tag @param {object} [props] @param {...unknown} children @returns {FakeEl} */
const node=(tag,props,...children)=>{
  /** @type {FakeEl} */
  const element={tag,children:[],style:{},...props,clientWidth:366,
    append(...items){
      for (const item of items.flat()) {
        if (typeof item === 'string' || isFakeEl(item)) {
          this.children.push(item);
        }
      }
    },
    replaceChildren(...items){this.children=[];this.append(...items);},
    setAttribute(k,v){Reflect.set(this,k,v);},setPointerCapture(){},addEventListener(){},
    querySelectorAll(t){return all(this).filter(isFakeEl).filter(c=>c.tag===t);},
    getContext(){return new Proxy({canvas:this},{get:(o,k)=>Reflect.get(o,k)??(()=>{})});}
  };
  if (tag==='button' && typeof children[0] === 'string') element.textContent=children[0];
  element.append(...children);
  return element;
};
/** @param {FakeEl | string} e @returns {(FakeEl | string)[]} */
const all=e=>typeof e === 'string' ? [e] : [e,...(e.children||[]).flatMap(all)];
const root=node('main');
/** @param {string} name @returns {FakeEl | undefined} */
const find=name=>{
  const hit = all(root).find(e=>typeof e !== 'string' && (e.textContent===name || e['aria-label']===name));
  return typeof hit === 'string' ? undefined : hit;
};
/** @type {{ made: Record<string, (el: FakeEl, g: object) => { paint(force?: boolean): void; close(): void }> }} */
const rooms = { made: {} };
Reflect.set(window,'S88Rooms',rooms);
Reflect.set(window,'S88Plain',{h:node,choice:()=>node('div'),range:()=>node('div')});
Reflect.set(window,'S88Keybed',{black:()=>false});
Reflect.set(window,'S88MusicLabels',{noteName:String});
Reflect.set(window,'S88SFZ',{});
// (a key of the keyboard is heard by command: keys.hear)
Reflect.set(window,'S88C',{exec:(/** @type {string} */ id,/** @type {{on?:boolean,region?:number}} */ a)=>calls.push(id+(a?.on?' on':' off')+(a?.region==null?'':' '+a.region))});
const row={sample:0,lokey:36,hikey:72,loop_mode:'loop_sustain',loop_start:64,loop_end:1000};
Reflect.set(window,'S88',{song:{tracks:[{mode:0,patch:{sampler:{regions:[row]}}}]},
  samples:[{rate:48000,data:new Float32Array(4000)}],
  call:(/** @type {string} */ name)=>calls.push(name),start(){},noteOn:()=>calls.push('on'),noteOff:()=>calls.push('off')});
Reflect.set(window,'S88L10n',require('../ui/lib/l10n/index.js'));
require('../ui/room-sampler.js');
const makeSampler = rooms.made.sampler;
assert.ok(makeSampler);
const room=makeSampler(root,{U:{t:0},undo:()=>calls.push('undo')});
const canvas=find('Key and velocity ranges');
assert.ok(canvas);
assert.equal(canvas.width,366*3);
assert.equal(canvas.height,180*3);
const fade=find('Loop fade');
assert.ok(fade);
assert(parseInt(fade.style.top ?? '0')+parseInt(fade.style.height ?? '0')<=160);
const set=globalThis.setTimeout;
Reflect.set(globalThis,'setTimeout',(/** @type {unknown} */ fn,/** @type {number} */ ms)=>timers.set(ms,fn));
try {
  find('Hear')?.onclick?.();
  assert.equal(timers.size,0);
  find('Stop region')?.onclick?.();
  const key=find('Keyboard')?.children[0];
  assert.ok(key && typeof key !== 'string');
  key.onpointerdown?.({pointerId:1});
  assert.equal(timers.size,0);
  key.onpointercancel?.();
  key.onpointerdown?.({pointerId:2});
  key.onpointerup?.();
  find('Undo')?.onclick?.();
  assert.deepEqual(calls,['keys.hear on 0','keys.hear off','keys.hear on','keys.hear off','keys.hear on','keys.hear off','undo']);
} finally {Reflect.set(globalThis,'setTimeout',set);}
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
