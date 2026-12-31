// Same bindings, two presentations. Exercise both against the real song, without a page.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fromCommands,laid} from '../ui/lib/atlas/src/core.js';
import {Node} from './lab-dom.mjs';
const require=createRequire(import.meta.url);
const H=require('./headless.js').boot();
await H.ready;
require('../ui/daw-blank.js');
require('../ui/shapes-map.js');
const C=window.S88C, M=window.S88;
const reset=()=>{assert(window.S88Doc.load(window.S88DawBlank())); C.front({track:2,section:0});};
reset();
const view=window.S88ShapesMap(()=>2);
const blank=JSON.stringify(M.song);
const data=fromCommands(view);
const options={signal:new AbortController().signal};
const get=async key=>(await data.get([key],options))[0];
try {
  const items=view.read();
  for(const aspect of [390/844,16/9]){
    const layout=laid(data,{aspect});
    try {
      for(const i of items){
        const {path}=await data.locate(i.key,options);
        const chunk=await layout.chunk(path.at(-1));
        const n=chunk.ids.indexOf(i.key);
        assert(n>0 && chunk.rects[4*n+2]>0 && chunk.rects[4*n+3]>0,i.key);
        assert.deepEqual((await get(i.key)).data,i);
      }
    } finally { layout.close(); }
  }
  assert.equal(JSON.stringify(M.song),blank);
  assert((await data.commandMap.run('point-0-1')).ok);
  assert.equal(view.score().mask,125);
  assert.equal((await get('point-0-1')).data.pressed,false);
  data.commandMap.history.undo();
  assert.equal((await get('point-0-1')).data.pressed,true);
  assert(view.run('variation',{value:0}).ok);
  const vary=(await get('vary')).data;
  assert(!vary.enabled && vary.why);
  assert.equal((await data.commandMap.run(vary.key)).why,vary.why);
  assert(view.run('transport').ok);
  assert.equal((await get('transport')).data.command,'shapes.stop');
  assert(view.run('transport').ok);
} finally { data.close(); window.S88Shapes.stop(); }

// Snap targets and the generated views are a second way to play the same piece.
reset();
const views=view.views(), rooms=fromCommands(view,{views});
try {
  const read=async key=>(await rooms.get([key],options))[0].data;
  assert.equal((await read('score')).state.mask,127);
  const generated=new Set();
  for(const v of views.slice(1)) for(const a of (await read(v.key)).items) generated.add(a.key);
  assert.deepEqual(generated,new Set(view.read().map(i=>i.key)));
  const triangle=rooms.commandView('triangle'), square=rooms.commandView('square');
  assert(!square.run('point-0-1').ok);
  assert(triangle.run('point-0-1').ok);
  assert.equal((await read('score')).state.mask,125);
  square.history.undo();
  assert.equal((await read('score')).state.mask,127);
  assert(rooms.commandView('rules').run('transport').ok);
  assert.equal((await read('take')).items[0].command,'shapes.stop');
  assert(square.run('transport').ok);
} finally { rooms.close(); window.S88Shapes.stop(); }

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
  const facts={answer:s.motion==='Mirror',rest:!s.shapes[0].vertices[1].on,take:M.song.tracks[2].patterns.length===2};
  return C.goals.recommend(goal,f=>facts[f]).path;
};
try {
  assert.deepEqual(path(),['answer','space','save']);
  assert(view.run('point-0-1').ok);
  assert.deepEqual(path(),['answer','save']);
  plan.history.undo();
  assert.deepEqual(path(),['answer','space','save']);
  for(const key of path()){
    const [row]=await atlas.get([key],options);
    assert.equal(path()[0],row.data.key);
    assert((await atlas.commandMap.run(key)).ok);
  }
  assert.deepEqual(path(),[]);
  assert.equal(M.song.tracks[2].patterns[1].notes.length,80);
} finally { atlas.close(); }

// One ordinary command with different bindings. No custom shape renderer or field definitions.
const rules=C.surface({placements:[
  {key:'direction',command:'shapes.choose',bind:{control:'motion'}},
  {key:'amount',command:'shapes.set',bind:{control:'variation'}}
]});
const [direction,amount]=rules.read();
assert.equal(direction.fields[0].value,'Mirror');
assert.equal(direction.fields[0].choices.length,3);
assert.equal(amount.fields[0].max,100);

// Separate wiring check with the kit's element stand-in. No screenshots.
reset();
const document={createElement:tag=>new Node(tag),createElementNS:(_,tag)=>new Node(tag)};
let next;
Object.assign(globalThis,{document,requestAnimationFrame:f=>{next=f;return 1;},cancelAnimationFrame:()=>{next=null;}});
require('../ui/kit/plain.js');
require('../ui/shapes-lab.js');
function open(canvas,map,{views,open}){
  assert.deepEqual(open,['score']);
  const data=fromCommands(map,{views});
  const score=views.find(v=>v.key===open[0]);
  const marks=[];
  score.draw.glance({w:320,h:160,text(){},line(){},rect(...args){marks.push(args[4]);}},
    {name:score.label,data:{items:map.read()}});
  assert.equal(marks.length,7);
  assert.equal(marks.filter(m=>m.fill==='surface').length,map.read().filter(i=>i.meta.point && !i.pressed).length);
  const body=score.mount(canvas,data.commandView(open[0]));
  body.rest();
  assert.equal(next,null);
  body.wake();
  return {destroy(){ body.close(); data.close(); }};
}
const box=new Node('div'), host={getSong:()=>M.song,selectedTrack:()=>0};
await window.S88ShapesLab.mount(box,host,open);
const click=key=>{
  box.querySelectorAll('button').find(x=>x.dataset.key===key).onclick();
  next();
};
try {
  assert.equal(box.querySelectorAll('.sh-corner').length,7);
  click('point-1-2');
  assert.equal(view.score().mask,95);
  click('transport');
  assert(view.score().playing);
  H.wait(350); next();
  assert.equal(box.querySelectorAll('.sh-corner').filter(e=>e.classList.contains('on')).length,2);
  click('transport');
  assert(!view.score().playing);
  assert.equal(box.querySelectorAll('.on').length,0);
  const slider=box.querySelector('[role=slider]');
  slider.put(44,'one-drag'); slider.put(66,'one-drag'); next();
  assert.equal(view.score().variation,66);
  click('undo');
  assert.equal(view.score().variation,34);
  click('keep');
  assert.equal(M.song.tracks[2].patterns[1].notes.length,84);
  click('transport');
} finally { window.S88ShapesLab.stop(); }
assert(!view.score().playing && !next);
const drums=window.S88DawBlank();
drums.tracks=drums.tracks.slice(0,1);
assert(window.S88Doc.load(drums));
await window.S88ShapesLab.mount(box,host,open);
try {
  for(const el of box.querySelectorAll('.sh-corner')) assert.doesNotMatch(el.getAttribute('aria-label'),/NaN|undefined/);
  click('transport');
  assert(!view.score().playing && box.querySelector('.sh-status').textContent);
} finally { window.S88ShapesLab.stop(); }
console.log('Shapes, goal paths, kit controls and both Atlas layouts passed');
