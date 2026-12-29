// First build the unchanged engine and keep s88engine.* in build/before.
// Compare the same window in each engine, including the first echo.
import {createRequire} from 'node:module';
import {readdirSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {song} from '../tools/turns.mjs';
import {preset} from '../tools/labs-audio.mjs';
import offline from '../tools/spl-engine.js';
const require=createRequire(import.meta.url);
const B=require('../ui/stellate.js'), M=window.S88;
await B.ready;
const current=process.env.S88_ENGINE_DIR;
async function pair() {
  process.env.S88_ENGINE_DIR=process.env.GRID_BASELINE||'build/before';
  const before=await offline(48000);
  process.env.S88_ENGINE_DIR=current;
  return [before,await offline(48000)];
}
let before,after;
let total=0, frames=0, silent=0;
function render(e,s,blocks) {
  e.call('stop'); e.call('allOff');
  assert.equal(e.call('setSong',JSON.stringify(s)),true,s.name);
  e.call('transport',{mode:'SONG'}); e.call('locate',0); e.call('play');
  const out=new Float32Array(256*blocks);
  for(let i=0;i<blocks;i++)
    e.process(128).forEach((x,k)=>out.set(x.subarray(0,128),256*i+k*128));
  return Buffer.from(out.buffer);
}
function check(name,s,blocks=160,source=s) {
  const a=render(before,source,blocks);
  window.S88Schema.forEachInsertChain(s,(path,list)=>{
    if(path[0]==='loss'||!list.length) return;
    const owner=path.slice(0,-1).reduce((o,k)=>o[k],s);
    Object.assign(owner,M.gridOf(owner));
    assert.equal(M.gridError(owner),'',name);
  });
  const b=render(after,s,blocks);
  assert.ok(a.equals(b),name);
  const audible=new Float32Array(a.buffer,a.byteOffset,a.length/4).some(v=>Math.abs(v)>1e-5);
  if (!audible) { ++silent; console.log('quiet excerpt',name); }
  // These two stored songs contain only zero samples in their own tables.
  if (name==='glass-house.json' || name==='canon-at-the-well.json') {
    assert.ok(s.tables.length && s.tables.every(t=>t.frames.every(f=>
      !Buffer.from(f,'base64').some(Boolean))));
    assert.equal(audible,false,name);
  } else if (name.endsWith('.json') && !['init.json','general-midi.json'].includes(name))
    assert.ok(audible,name);
  ++total; frames+=128*blocks;
}
for (const f of readdirSync('ui/songs').filter(f=>f.endsWith('.json'))) {
  const s=require('../ui/songs/'+f);
  if (!s.tracks) continue;
  const original=process.env.GRID_ORIGINAL_SONGS
    ? JSON.parse(readFileSync(process.env.GRID_ORIGINAL_SONGS+'/'+f,'utf8'))
    : structuredClone(s);
  const row=structuredClone(s);
  window.S88Schema.forEachInsertChain(row,(path,list)=>{
    if(path[0]==='loss'||!list.length) return;
    const owner=path.slice(0,-1).reduce((o,k)=>o[k],row);
    assert.equal(M.gridError(owner),'',f);
    delete owner.joins;
    for(const x of list) delete x.cell;
    assert.deepEqual(M.gridOf(owner),M.gridOf(path.slice(0,-1).reduce((o,k)=>o[k],s)),f);
  });
  if (process.env.GRID_ORIGINAL_SONGS) assert.deepEqual(row,original,f);
  [before,after]=await pair();
  const bars=s.sections.reduce((n,q)=>n+q.bars*(q.repeat||1),0);
  check(f,s,process.argv.includes('--whole')?Math.ceil(48000*bars*240/s.bpm/128):360,row);
  before.free(); after.free();
}
console.log('songs',total);
if (process.argv.includes('--songs')) { console.log({total,frames,silent}); process.exit(0); }
[before,after]=await pair();
for (const {name} of B.genres()) check(name,B.build(null,{genre:name,seed:7}));
console.log('genres',B.genres().length);
for (const [type,lab] of Object.entries(M.LABS))
  for (const {name} of lab.presets) check(name,song({inserts:[preset(type,name)]}),260);
console.log('through lab banks',total);
const inserts=require('../ui/presets/inserts.json');
for(const {name,insert} of inserts) check(name,song({inserts:[insert]}));
for(const {name,fx} of require('../ui/presets/fx.json')) check(name,song({inserts:[fx]}));
for(const {name,inserts:names} of require('../ui/presets/chains.json'))
  check(name,song({inserts:names.map(n=>inserts.find(x=>x.name===n).insert)}));
for(const {name,kit} of require('../ui/presets/kits.json')) {
  const s=song({mode:3,kit});
  s.tracks[0].patterns[0].notes[0].n=0;
  check(name,s);
}
console.log({total,frames,silent});
