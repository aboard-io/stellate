// Rehearse generator overrides through the map. Measure notes in installed
// patterns so neither a changed draft nor a renamed pattern can pass.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {bootKernel} from '../tools/compose/rehearse-common.mjs';

const {win}=await bootKernel(),require=createRequire(import.meta.url);
require('../ui/genre-studio-map.js');
require('../ui/genre-studio-compiler.js');
require('../ui/genre-studio-recipe.js');
const {S88C:C,S88:M,S88App:A,S88GenreStudio:G}=win;
C.get('band.newSong');
C.get('design.genre.open');
await M.band.ready;
await win.S88Drawers.ready('genres');

let map;
async function run(key,values){
  const result=await map.run(key,values);
  assert(result.ok,key+' '+result.why);
  await A.designGenreSettled();
  if(key!=='studio-stop') assert(A.designGenreHearing(),key);
}
async function hear(name){
  await C.exec('design.genre.open',{name});
  await C.exec('design.genre.seed',{value:88});
  if(A.designGenreParts.current().genre.code) await A.designGenreRules();
  map=G.recipe();
  await run('studio-hear');
}
function notes(role){
  const {tracks,sections,scenes}=M.song;
  const i=tracks.findIndex(t=>t.role===role.toUpperCase());
  assert(i>=0,role);
  return sections.map(q=>{
    const scene=scenes.find(s=>s.id===q.scene);
    return tracks[i].patterns[scene.pats[i]]?.notes||[];
  });
}
async function check(key,value,role,changes=true){
  const before=JSON.stringify(notes(role));
  await run(key,{value});
  assert.equal(JSON.stringify(notes(role))!==before,changes,key);
  await run('studio-undo');
  assert.equal(JSON.stringify(notes(role)),before,key+' undo');
}

await hear('ACID HOUSE');
await check('chords-rule-chords.plays','line','pad');
await check('bass-rule-bass.walks',true,'bass',false);
await run('form-part1');
await run('form-role',{value:3}); // bridge
await check('bass-rule-bass.walks',true,'bass');
await run('studio-undo');
await check('drums-rule-drums.with_bass',true,'drums',false);
await run('bass-style',{style:'drone'});
await check('drums-rule-drums.with_bass',true,'drums');
await run('studio-stop');

await hear('MINUET');
await check('rules-rule-harmony.settle',false,'lead');
await check('form-scale','dorian','lead');
await run('studio-stop');

await hear('SHAABI');
await check('lead-rule-melody.by-song',16,'lead');
await check('lead-rule-melody.notes-0',9,'lead',false);
await run('rules-seed',{value:90});
await check('lead-rule-melody.notes-0',9,'lead');
await run('studio-stop');
