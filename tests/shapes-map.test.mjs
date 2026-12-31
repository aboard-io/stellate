// Same bindings, two presentations. Exercise both against the real song, without a page.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fromCommands,laid} from '../ui/lib/atlas/src/core.js';
import {Node} from './lab-dom.mjs';
import headless from './headless.js';
/** @typedef {import('../ui/lib/command-graph/index.js').MapItem} MapItem */
const require=createRequire(import.meta.url);
const H=headless.boot();
await H.ready;
require('../ui/daw-blank.js');
require('../ui/shapes-map.js');
/** @type {StudioWindow} */
const W=Reflect.get(Object(globalThis),'window');
const C=W.S88C, M=W.S88;
const reset=()=>{assert(W.S88Doc.load(W.S88DawBlank())); C.front({track:2,section:0});};
reset();
const view=W.S88ShapesMap(()=>2);
const blank=JSON.stringify(M.song);
const data=fromCommands(view);
/** @param {StudioMap} map @param {string} key @param {StudioArgs} [values] */
function ran(map,key,values){
  const r=map.run(key,values);
  assert(!(r instanceof Promise),key+' answers at once');
  return r;
}
/** @param {StudioMap} map */
function undo(map){ assert(map.history); map.history.undo(); }
/** @param {unknown} v @returns {v is {ids:string[],rects:number[]}} */
const isChunk=v=>typeof v==='object' && v!==null && 'ids' in v && 'rects' in v;
/** @param {unknown} v @returns {v is {items:MapItem[],state?:{mask:number}}} */
const isRoom=v=>typeof v==='object' && v!==null && 'items' in v && Array.isArray(v.items);
/** @param {MapItem} i */
const isCorner=i=>typeof i.meta==='object' && i.meta!==null && 'point' in i.meta;
/** What the kit put on an element: a listener, or a slider's own put
 * @param {Node} el @param {string} name @param {unknown[]} args */
function call(el,name,...args){
  const f=Reflect.get(el,name);
  assert(typeof f==='function',name);
  Reflect.apply(f,el,args);
}
const options={signal:new AbortController().signal};
/** @param {unknown} v @returns {v is MapItem} */
const isControl=v=>typeof v==='object' && v!==null && 'command' in v && 'enabled' in v;
/** One control as Atlas has it @param {Pick<typeof data,'get'>} source @param {string} key */
async function control(source,key){
  const [row]=await source.get([key],options);
  assert(isControl(row?.data),key);
  return row.data;
}
const get=(/** @type {string} */ key)=>control(data,key);
/** the one pattern the lab has kept */
function saved(){
  const [,pattern]=M.song.tracks[2]?.patterns||[];
  assert(pattern);
  return pattern;
}
try {
  const items=view.read();
  for(const aspect of [390/844,16/9]){
    const layout=laid(data,{aspect});
    try {
      for(const i of items){
        const at=await data.locate(i.key,options), last=at?.path.at(-1);
        assert(last,i.key);
        /** @type {unknown} */
        const chunk=await layout.chunk(last);
        assert(isChunk(chunk));
        const n=chunk.ids.indexOf(i.key);
        const [,,w=0,h=0]=chunk.rects.slice(4*n,4*n+4);
        assert(n>0 && w>0 && h>0,i.key);
        assert.deepEqual(await get(i.key),i);
      }
    } finally { layout.close(); }
  }
  assert.equal(JSON.stringify(M.song),blank);
  assert((await data.commandMap.run('point-0-1')).ok);
  assert.equal(view.score().mask,125);
  assert.equal((await get('point-0-1')).pressed,false);
  undo(data.commandMap);
  assert.equal((await get('point-0-1')).pressed,true);
  assert(ran(view,'variation',{value:0}).ok);
  const vary=await get('vary');
  assert(!vary.enabled && vary.why);
  const refused=await data.commandMap.run(vary.key);
  assert.equal(refused.ok?'':refused.why,vary.why);
  assert(ran(view,'transport').ok);
  assert.equal((await get('transport')).command,'shapes.stop');
  assert(ran(view,'transport').ok);
} finally { data.close(); W.S88Shapes.stop(); }

// Snap targets and the generated views are a second way to play the same piece.
reset();
const views=view.views(), rooms=fromCommands(view,{views});
try {
  /** @param {string} key */
  const read=async key=>{
    const [row]=await rooms.get([key],options);
    assert(isRoom(row?.data),key);
    return row.data;
  };
  const mask=async()=>(await read('score')).state?.mask;
  const room=(/** @type {string} */ key)=>{
    const part=rooms.commandView(key);
    assert(part,key);
    return part;
  };
  assert.equal(await mask(),127);
  const generated=new Set();
  for(const v of views.slice(1)) for(const a of (await read(v.key)).items) generated.add(a.key);
  assert.deepEqual(generated,new Set(view.read().map(i=>i.key)));
  const triangle=room('triangle'), square=room('square');
  assert(!ran(square,'point-0-1').ok);
  assert(ran(triangle,'point-0-1').ok);
  assert.equal(await mask(),125);
  undo(square);
  assert.equal(await mask(),127);
  assert(ran(room('rules'),'transport').ok);
  assert.equal((await read('take')).items[0]?.command,'shapes.stop');
  assert(ran(square,'transport').ok);
} finally { rooms.close(); W.S88Shapes.stop(); }

// Goal actions become ready-to-run Atlas rows. A manual edit and Undo each
// change the suggestion. A path is always recomputed from the actual score.
reset();
const goal={target:['take'],actions:[
  {id:'answer',command:'shapes.choose',args:{control:'motion',value:'Mirror'},gives:['answer']},
  {id:'space',command:'shapes.vertex',args:{shape:0,index:1,on:false},gives:['rest']},
  {id:'save',command:'shapes.keep',args:{t:2},requires:['answer','rest'],gives:['take']}
]};
const plan=C.surface({goal}), atlas=fromCommands(plan);
const path=()=>{
  const s=view.score();
  const triangle=s.shapes[0];
  assert(triangle);
  const done=new Map([['answer',s.motion==='Mirror'],['rest',!triangle.vertices[1]?.on],
    ['take',M.song.tracks[2]?.patterns.length===2]]);
  return C.goals.recommend(goal,f=>!!done.get(f)).path;
};
try {
  assert.deepEqual(path(),['answer','space','save']);
  assert(ran(view,'point-0-1').ok);
  assert.deepEqual(path(),['answer','save']);
  undo(plan);
  assert.deepEqual(path(),['answer','space','save']);
  for(const key of path()||[]){
    assert.equal(path()?.[0],(await control(atlas,key)).key);
    assert((await atlas.commandMap.run(key)).ok);
  }
  assert.deepEqual(path(),[]);
  assert.equal(saved().notes.length,80);
} finally { atlas.close(); }

// One ordinary command with different bindings. No custom shape renderer or field definitions.
const rules=C.surface({placements:[
  {key:'direction',command:'shapes.choose',bind:{control:'motion'}},
  {key:'amount',command:'shapes.set',bind:{control:'variation'}}
]});
const [direction,amount]=rules.read();
assert.equal(direction?.fields[0]?.value,'Mirror');
assert.equal(direction.fields[0].choices?.length,3);
assert.equal(amount?.fields[0]?.max,100);

// Separate wiring check with the kit's element stand-in. No screenshots.
reset();
const document={createElement:(/** @type {string} */ tag)=>new Node(tag),
  createElementNS:(/** @type {string} */ _,/** @type {string} */ tag)=>new Node(tag)};
/** @type {(()=>void)|null} */
let next=null;
const frame=()=>{ assert(next); next(); };
Object.assign(globalThis,{document,requestAnimationFrame:(/** @type {()=>void} */ f)=>{next=f;return 1;},cancelAnimationFrame:()=>{next=null;}});
require('../ui/kit/plain.js');
require('../ui/shapes-lab.js');
/** @type {StudioAtlas} */
function open(canvas,map,{views,open}){
  assert.deepEqual(open,['score']);
  const data=fromCommands(map,{views});
  const score=views.find(v=>v.key==='score'), part=data.commandView('score');
  assert(score?.draw?.glance && score.mount && part);
  /** @type {({fill?:unknown}|undefined)[]} */
  const marks=[];
  score.draw.glance({w:320,h:160,text(){},line(){},
    rect(/** @type {[number,number,number,number,{fill?:unknown}]} */ ...args){marks.push(args[4]);}},
    {name:score.label,data:{items:map.read()}});
  assert.equal(marks.length,7);
  assert.equal(marks.filter(m=>m?.fill==='surface').length,map.read().filter(i=>isCorner(i) && !i.pressed).length);
  const body=score.mount(canvas,part);
  assert(body?.rest && body.wake);
  body.rest();
  assert.equal(next,null);
  body.wake();
  return {destroy(){ body.close?.(); data.close(); }};
}
const box=new Node('div'), host={getSong:()=>M.song,selectedTrack:()=>0};
await W.S88ShapesLab.mount(box,host,open);
const click=(/** @type {string} */ key)=>{
  const button=box.querySelectorAll('button').find(x=>x.dataset.key===key);
  assert(button,key);
  call(button,'onclick');
  frame();
};
try {
  assert.equal(box.querySelectorAll('.sh-corner').length,7);
  click('point-1-2');
  assert.equal(view.score().mask,95);
  click('transport');
  assert(view.score().playing);
  H.wait(350); frame();
  assert.equal(box.querySelectorAll('.sh-corner').filter(e=>e.classList.contains('on')).length,2);
  click('transport');
  assert(!view.score().playing);
  assert.equal(box.querySelectorAll('.on').length,0);
  const slider=box.querySelector('[role=slider]');
  assert(slider);
  call(slider,'put',44,'one-drag'); call(slider,'put',66,'one-drag'); frame();
  assert.equal(view.score().variation,66);
  click('undo');
  assert.equal(view.score().variation,34);
  click('keep');
  assert.equal(saved().notes.length,84);
  click('transport');
} finally { W.S88ShapesLab.stop(); }
assert(!view.score().playing && !next);
const drums=W.S88DawBlank();
drums.tracks=drums.tracks.slice(0,1);
assert(W.S88Doc.load(drums));
await W.S88ShapesLab.mount(box,host,open);
try {
  for(const el of box.querySelectorAll('.sh-corner')){
    const name=el.getAttribute('aria-label');
    assert(name);
    assert.doesNotMatch(name,/NaN|undefined/);
  }
  click('transport');
  assert(!view.score().playing && box.querySelector('.sh-status')?.textContent);
} finally { W.S88ShapesLab.stop(); }
console.log('Shapes, goal paths, kit controls and both Atlas layouts passed');
