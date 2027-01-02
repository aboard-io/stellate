// One bar in a repeated phrase, a section move, then a drum and a vocal.
import assert from 'node:assert/strict';
import {openEditor,sure} from './genre-stage.mjs';
const {open,win,draft}=await openEditor();
const {S88:M,S88App:A}=win;
let map=await open('MINUET');
/** @param {string} key @param {StageJson} [values] */
async function run(key,values={}){
  const r=await map.run(key,values,{confirmed:true});
  assert(r.ok,key+(r.ok?'':' '+r.why));
  await A.designGenreSettled();
}
function sections(){return sure(map.outline().find(q=>q.children)?.children,'live arrangement');}
/** @param {number} section @param {string} seat @param {number} bar */
function part(section,seat,bar){
  const track=sure(sections()[section]?.children.find(q=>q.title.endsWith(' · '+seat)),seat);
  return sure(track.children[bar],seat+' bar '+bar);
}
/** @param {StageScoreNode} node @param {string} op */
function action(node,op){
  const p=sure(map.expand(node.key).find(p=>p.bind.op===op||p.key===node.key+'/'+op),op);
  assert(p.enabled,p.key+' '+p.why);return p.key;
}
/** @param {number} b @param {string} seat */
const notes=(b,seat)=>map.voices()[b]?.playing[seat]?.notes||[];
const music=()=>JSON.stringify(map.voices().map(b=>Object.fromEntries(Object.entries(b.playing).map(([k,p])=>[k,p?.notes]))));
await run('studio-hear');
const before=music(),prior=JSON.stringify(notes(8,'bass'));
assert.equal(sections().length,M.song.band.form?.length);
assert.equal(part(0,'bass',0).first,1);
assert.equal(part(1,'bass',0).first,9);
const calls=/** @type {string[]} */ ([]);
const {stop,locate,play,replaceSoon}=M,original={stop,locate,play,replaceSoon};
for(const k of /** @type {const} */ (['stop','play','locate','replaceSoon'])){
  M[k]=(...args)=>{calls.push(k);return original[k]?.(...args);};
}
const bass=part(0,'bass',0);
const key=action(bass,'edit');
assert(!(await map.run(key,{s:12})).ok,'3/4 should reject a thirteenth step');
await run(key,{v:26,n:45,l:2});
assert.equal(notes(0,'bass')[0]?.v,26);
assert.equal(notes(0,'bass')[0]?.n,45);
assert.equal(notes(0,'bass')[0]?.l,2);
assert.equal(JSON.stringify(notes(8,'bass')),prior);
assert(part(0,'bass',0).written);
assert.deepEqual(win.S88Schema.validate(M.song),[]);
await run('studio-undo');
assert.equal(music(),before);
await run('studio-redo');
assert.equal(notes(0,'bass')[0]?.v,26);
await run(action(bass,'clear'));
assert.equal(notes(0,'bass').length,0);
await run(action(bass,'add'));
assert.equal(notes(0,'bass').length,1);
await run(action(bass,'remove'));
assert.equal(notes(0,'bass').length,0);
await run(action(bass,'reset'));
assert.equal(music(),before);
await run(key,{v:26});
await run(action(sure(sections()[0],'section'),'later'));
assert(part(2,'bass',0).written);
assert.equal(notes(16,'bass')[0]?.v,26);
await run('studio-undo');
assert.equal(notes(0,'bass')[0]?.v,26);
const copy='MY SCORE';
await run('studio-save',{value:copy});
assert.equal(draft().name,copy);
assert(calls.length>=9&&calls.every(s=>s==='replaceSoon'),calls.join(','));
Object.assign(M,original);
await run('studio-stop');
map=await open(copy);
await run('studio-hear');
assert.equal(notes(0,'bass')[0]?.v,26);
assert.deepEqual(win.S88Schema.validate(M.song),[]);
console.log('Minuet · changed one pass, inserted, removed, reset, moved the section, undid, saved and reopened. '+calls.length+' live swaps, no restart.');
await run('studio-stop');
map=await open('ACID HOUSE');
await run('studio-hear');
const kick=part(0,'drums',0);
await run(action(kick,'edit'),{v:116});
assert(notes(0,'drums').some(n=>n.v===116));
const first=sure(sections()[0],'intro');
assert(map.expand(first.key).some(p=>p.command==='design.genre.sec.prog'));
assert(map.expand(sure(first.children[0],'kit').key).some(p=>p.command==='design.genre.sec.beat'));
await run(action(first,'transition'),{value:'BUILD'});
await run(action(first,'transition-mix'),{value:52});
assert.equal(map.expand(first.key).find(p=>p.bind.field==='mix')?.fields[0]?.value,52);
await run(action(first,'size'),{bars:4});
assert.equal(sections()[0]?.last,4);
await run('studio-undo');
assert.equal(sections()[0]?.last,8);
await run('studio-stop');
map=await open('AFROBEATS');
await run('studio-hear');
const voice=sure(sections().flatMap(q=>q.children.filter(c=>c.title.endsWith(' · voice')).flatMap(p=>p.children))
  .find(b=>map.expand(b.key).some(i=>i.bind.op==='edit')),'singer');
await run(action(voice,'edit'),{w:'ya',v:103});
assert(notes(sure(voice.first,'bar')-1,'voice').some(n=>n.w==='ya'&&n.v===103));
const audition=JSON.stringify([M.song.tracks,M.song.scenes,M.song.sections]);
await run('studio-make');
assert.equal(JSON.stringify([M.song.tracks,M.song.scenes,M.song.sections]),audition);
assert.deepEqual(win.S88Schema.validate(M.song),[]);
assert.deepEqual(win.S88C.argErrors,[]);
console.log('Acid House and Afrobeats · edited drum velocity, resized the intro and changed a syllable. Arrange matches the audition.');
