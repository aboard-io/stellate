// Run the hands on the same live map as the Shapes studio. Never draw the page.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fromCommands} from '../../ui/lib/atlas/src/core.js';
import {rehearse} from '../../ui/lib/command-graph/index.js';
import {bootKernel,makeStageFactory} from './rehearse-common.mjs';
/** @typedef {import('../../ui/lib/command-graph/index.js').MapItem} MapItem */
/** @typedef {import('../../ui/lib/command-graph/index.js').Json} Json */
const {H}=await bootKernel();
/** @type {StudioWindow} */
const win=Reflect.get(Object(globalThis),'window');
const require=createRequire(import.meta.url);
require('../../ui/daw-blank.js');
require('../../ui/shapes-map.js');
const C=win.S88C, M=win.S88;
const base=makeStageFactory({sheetFilter:/^(shapes\.|edit\.undo$)/});
/** Where a corner is, from 0 to 1; null for any other control @param {MapItem} item */
function pointOf({meta}){
  const point=typeof meta==='object' && meta!==null && 'point' in meta ? meta.point : null;
  if(typeof point!=='object' || point===null || !('x' in point && 'y' in point)) return null;
  const {x,y}=point;
  return typeof x==='number' && typeof y==='number' ? {x,y} : null;
}
/** @param {StudioMap} map @param {string} key @param {StudioArgs} [values] @param {{group:string}} [how] */
function ran(map,key,values,how){
  const r=map.run(key,values,how);
  assert(!(r instanceof Promise),key+' answers at once');
  return r;
}
const stage=async()=>{
  const host=await base();
  const song=win.S88DawBlank();
  song.bpm=108;
  const [section]=song.sections;
  assert(section);
  section.bars=6; // 48 eighths, exactly one take
  assert(win.S88Doc.load(song));
  C.front({track:2,section:0});
  const view=win.S88ShapesMap(()=>2);
  const read=()=>({items:view.read(),score:view.score()}), start=read().score;
  // A hand chooses an offered value or a named point. Use the same dispatch as a press.
  let heard=false;
  const world=()=>{
    const track=M.song.tracks[2];
    assert(track);
    return {...read(),heard,start,song:M.song,track};
  };
  /** @param {MapItem|undefined} item @param {Json} [value] @param {StudioMap} [scope] */
  function press(item,value,scope=view){
    assert(item);
    assert(item.enabled,item.why||item.key);
    // Bind the current item, including controls that only appear after Play.
    const point=pointOf(item);
    const x=point?Number(item.bind.shape)*280+point.x*200:read().items.findIndex(i=>i.key===item.key)*48;
    /** @type {ReturnType<typeof ran>[]} */
    const results=[];
    const off=host.mount(item.key,{
      box:()=>({x,y:point?point.y*200:260,w:44,h:44}),
      down:()=>{results.push(ran(scope,item.key,value===undefined?{}:{value}));}
    });
    try { assert(host.hand.press(item.key).ok); }
    finally { off(); }
    const result=results.at(-1);
    assert(result,item.key);
    assert(result.ok,result.ok?'':result.why);
  }
  function listen(){
    H.wait(350);
    heard=read().score.pulse>0;
  }
  return {...host,view,read,world,press,listen,close:async()=>{win.S88Shapes.stop();await host.close();}};
};
/** @typedef {Awaited<ReturnType<typeof stage>>} ShapesStage */
/** @type {import('../../ui/lib/command-graph/index.js').Task<ReturnType<ShapesStage['world']>>[]} */
const tasks=[
  {name:'listen',ask:'Start the two shapes and stop them after they move.',
   done:({score:s,heard})=>(heard && !s.playing && s.pulse===-1) || 'not heard, or still playing'},
  {name:'phase',ask:'Make the two shapes travel in opposite directions. Leave out the second corner of the triangle.',
   done:({score:s})=>(s.motion==='Mirror' && !s.shapes[0]?.vertices[1]?.on && s.notes.length===80) || 'no mirror, or no rest'},
  {name:'repeat',ask:'Take out all variation. Try a rest, then change your mind.',
   done:({score:s})=>(s.variation===0 && s.mask===127 &&
     s.notes.slice(0,24).every((n,i)=>n.n===s.notes[i+24]?.n)) || 'the phrase does not repeat'},
  {name:'improvise',ask:'Try a new take. Keep the beginning, then let it wander.',
   done:({score:s,start})=>(s.seed!==start.seed && s.variation===80 &&
      s.notes.slice(0,24).every((n,i)=>n.n===start.notes[i]?.n) && s.notes.some((n,i)=>n.n!==start.notes[i]?.n)) ||
     'no new take, or its beginning is lost'},
  {name:'save',held:true,ask:'Put a rest in the square and keep the music. Change the shape again without altering the recording.',
   done:({score:s,track:t,song})=>(t.patterns.length===2 && song.scenes[0]?.pats[2]===1 &&
     t.patterns[1]?.len===96 && t.patterns[1].notes.length===84 && s.mask===127) ||
     'not kept, or changed since'}
];
// A third hand only sees what the generated Atlas lists. Traverse the
// views again after an edit so stale controls cannot stand in for new ones.
/** @typedef {MapItem & {scope?:StudioMap}} Found */
/** @param {unknown} v @returns {v is {items:MapItem[]}} */
const isRoom=v=>typeof v==='object' && v!==null && 'items' in v && Array.isArray(v.items);
/** @param {ReturnType<typeof fromCommands>} data @returns {Promise<Found[]>} */
async function listed(data){
  const q={from:0,limit:64,signal:new AbortController().signal};
  assert(data.root && data.children);
  const views=(await data.children(data.root,q)).items;
  // Skip the hand-drawn instrument. The generated editors must stand alone.
  return views.filter(v=>v.id!=='score').flatMap(v=>{
    const scope=data.commandView(String(v.id));
    assert(scope && isRoom(v.data),v.id);
    return v.data.items.map(i=>({...i,scope}));
  });
}
/** @type {import('../../ui/lib/command-graph/index.js').Player<ShapesStage>[]} */
const players=['named','discover','atlas'].map(name=>({name,async play({name:job},{read,view,press:click,listen}){
  const atlas=name==='atlas'?fromCommands(view,{views:view.views()}):null;
  const press=(/** @type {Found|undefined} */ item,/** @type {Json|undefined} */ value=undefined)=>click(item,value,item?.scope);
  const choose=async(/** @type {string} */ id,/** @type {(x:MapItem)=>unknown} */ predicate)=>{
    /** @type {Found[]} */
    const items=atlas?await listed(atlas):read().items;
    return items.find(x=>name==='named'?x.key===id:predicate(x));
  };
  const point=async(/** @type {number} */ a,/** @type {number} */ b)=>press(await choose('point-'+a+'-'+b,
    x=>pointOf(x) && x.bind.shape===a && x.bind.index===b));
  const amount=async(/** @type {number} */ n)=>press(await choose('variation',x=>x.fields[0]?.kind==='number'),n);
  const action=async(/** @type {string} */ key,/** @type {RegExp} */ pattern)=>press(await choose(key,x=>pattern.test(x.label)));
  try {
    if(job==='listen'){
      await action('transport',/^Play$/); listen(); await action('transport',/^Stop$/);
    }else if(job==='phase'){
      const direction=await choose('motion',x=>x.fields[0]?.kind==='choice');
      const mirror=direction?.fields[0]?.choices?.find(c=>c.label==='Mirror');
      assert(mirror);
      press(direction,mirror.value);
      await point(0,1);
    }else if(job==='repeat'){
      await amount(0);await point(1,0);await action('undo',/Undo/);
      assert((await choose('vary',x=>/Improvise/.test(x.label)))?.why);
    }else if(job==='improvise'){
      await amount(80);await action('vary',/Improvise/);
    }else{
      await point(1,2);await action('keep',/Keep/);await point(1,2);
    }
  } finally { atlas?.close(); }
}}));
for(const held of [false,true]){
  const round=await rehearse({stage,players,tasks:tasks.filter(t=>!!t.held===held)});
  for(const t of round.takes){
    assert(t.friction,t.task);
    console.log(t.task,t.player,t.done?'done':'NOT DONE',t.steps.length,'commands',t.friction.motions,'motions',t.refused.length,'refusals',t.error||'');
    assert(t.done && !t.refused.length && t.steps.length,t.error||t.missing||t.task);
  }
}
const s=await stage();
try{
  const {score,items}=s.read();
  assert.equal(items.length,13);
  const points=items.filter(i=>pointOf(i)), [corner]=points;
  assert(corner);
  assert.equal(points.length,7);
  assert.equal(new Set(points.map(p=>p.label)).size,7);
  assert.equal(ran(s.view,corner.key,{index:1}).ok,false);
  assert.equal(ran(s.view,'variation',{value:101}).ok,false);
  const drag={group:'drag1'};
  for(const value of [35,61,77]) assert(ran(s.view,'variation',{value},drag).ok);
  assert.equal(s.read().score.variation,77);
  s.press(s.read().items.find(i=>i.key==='undo'));
  assert.deepEqual(s.read().score,score);
  s.press(items.find(i=>i.key==='transport'));
  H.wait(300);
  assert(s.read().score.playing);
  assert(ran(s.view,'transport').ok);
  assert(!ran(s.view,'absent').ok);
  assert(ran(s.view,'vary').ok);
  const take=s.view.score();
  assert.notDeepEqual(take.notes,score.notes);
  assert(ran(s.view,'undo').ok);
  assert.deepEqual(s.view.score().notes,score.notes);
  assert(ran(s.view,'vary').ok);
  assert.deepEqual(s.view.score().notes,take.notes);
  assert(ran(s.view,'undo').ok);
  for(const item of points) s.press(item);
  for(const i of s.read().items.filter(i=>['transport','keep'].includes(i.key)))assert(!i.enabled && i.why);
  assert(C.exec('shapes.clear'));
  assert(C.exec('shapes.keep',{t:2}));
  const {track}=s.world();
  const kept=track.patterns[1];
  assert(kept);
  assert.deepEqual(kept.notes.map(n=>[n.s,n.n]),score.notes.map(n=>[n.s,n.n]));
  assert(C.exec('edit.undo'));
  assert.equal(s.world().track.patterns.length,1);
  assert(C.exec('edit.redo'));
  assert.equal(s.world().track.patterns.length,2);
  const job=win.S88ExportPage.plan(M.song,{mix:true,tail:1,format:'16',rate:44100});
  const audio=await win.S88App.renderOffline(job);
  assert(audio.peak>0.001 && audio.seconds>0);
  mkdirSync('build/shapes',{recursive:true});
  writeFileSync('build/shapes/round.wav',Buffer.from(await audio.blob.arrayBuffer()));
  writeFileSync('build/shapes/round.json',JSON.stringify(M.song));
  console.log('Editable pattern, Undo, Redo and audio passed');
} finally {await s.close();}
