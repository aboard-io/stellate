// Rehearse generator overrides through the map. Measure notes in installed
// patterns so neither a changed draft nor a renamed pattern can pass.
import assert from 'node:assert/strict';
import {openEditor,sure} from '../tools/compose/genre-stage.mjs';
const {win,open}=await openEditor();
const {S88:M,S88App:A}=win;
/** @type {StageRecipe | null} */
let opened=null;
const map=()=>sure(opened,'open genre');
/** @param {string} key @param {StageJson} [values] */
async function run(key,values){
  const result=await map().run(key,values);
  assert(result.ok,key+(result.ok?'':' '+result.why));
  await A.designGenreSettled();
  if(key!=='studio-stop') assert(A.designGenreHearing(),key);
}
/** @param {string} name */
async function hear(name){
  opened=await open(name);
  await run('studio-hear');
}
/** what a player has in each section @param {string} role */
function notes(role){
  const {tracks,sections,scenes}=M.song;
  const i=tracks.findIndex(t=>t.role===role.toUpperCase());
  assert(i>=0,role);
  return sections.map(q=>{
    const scene=scenes.find(s=>s.id===q.scene);
    return tracks[i]?.patterns[scene?.pats[i]??-1]?.notes||[];
  });
}
/** @param {string} key @param {string | number | boolean} value @param {string} role @param {boolean} [changes] whether it should */
async function check(key,value,role,changes=true){
  const before=JSON.stringify(notes(role));
  await run(key,{value});
  assert.equal(JSON.stringify(notes(role))!==before,changes,key);
  await run('studio-undo');
  assert.equal(JSON.stringify(notes(role)),before,key+' undo');
}

await hear('ACID HOUSE');
await check('chords-rule-chords.plays','line','pad',false); // (its chords are made by a style, which says how many notes there are)
await check('bass-rule-bass.walks',true,'bass',false);
await run('form-part1');
await run('form-role',{value:3}); // bridge
await check('bass-rule-bass.walks',true,'bass');
await run('studio-undo');
await check('drums-rule-drums.with_bass',true,'drums',false);
await run('bass-style',{style:'drone'});
await check('drums-rule-drums.with_bass',true,'drums');
await run('studio-stop');

await hear('CLUB R&B'); // (writes its own line)
await check('chords-rule-chords.plays','chords','keys');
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
