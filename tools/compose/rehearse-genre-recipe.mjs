// Exercise the source editor exclusively through its command map. Only
// inspect the song to measure the result of a preview or a compile.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {openStage,sure} from './genre-stage.mjs';
const {win}=await openStage(['map','recipe']),require=createRequire(import.meta.url);
const {S88C:C,S88:M,S88App:A,S88GenreStudio:G}=win;
C.get('band.newSong');C.get('design.genre.open');
await M.band.ready;
await win.S88Drawers.ready('genres');
const D=A.designGenreParts, draft=()=>sure(D.current().genre,'draft');
/** @type {StageRecipe | null} */
let opened=null;
const source=()=>sure(opened,'open genre');
const input=JSON.stringify(M.song);
/** @param {string} name */
async function open(name){
  await C.exec('design.genre.open',{name});
  await C.exec('design.genre.seed',{value:88});
  if(draft().code) await A.designGenreRules();
  opened=G.recipe();
}
/** @param {string} key @param {StageJson} [values] @param {{ confirmed?: boolean }} [how] */
async function run(key,values,how){
  const r=await source().run(key,values,how);
  assert(r.ok,key+(r.ok?'':' '+r.why));
}
const score=()=>JSON.stringify([M.song.tracks,M.song.scenes,M.song.sections,M.song.bpm,M.song.meter,M.song.key]);
/** the track of one of the band: 0 the drums, 1 the bass, 2 the chords, 3 the lead @param {number} m */
const player=m=>sure(M.song.tracks[M.song.band.members[m]??-1],'player '+m);
/** the first value of a control @param {string} key */
const valueOf=key=>source().read().find(i=>i.key===key)?.fields[0]?.value;
async function preview(){
  const before=JSON.stringify(M.song);
  await run('studio-hear');
  assert(A.designGenreHearing());
  const {sections}=M.song, bass=player(1);
  const take={score:score(),bass:JSON.stringify(bass.patterns),patterns:bass.patterns.length,sections:sections.length};
  await run('studio-stop');
  assert(JSON.stringify(M.song)===before,'preview leaked into the open song');
  return take;
}
if(process.argv.includes('--catalog')){
  const genres=M.band.genres();
  let count=0;
  for(const {name} of genres){
    await open(name);
    const items=source().read();
    assert.equal(new Set(items.map(i=>i.key)).size,items.length,name);
    assert(items.some(i=>i.command==='design.genre.hear'&&i.enabled),name);
    assert(items.some(i=>i.command==='design.genre.tune.note'),name);
    assert(items.every(i=>i.fields.length<=1||i.meta.kind==='move'),name);
    count+=items.length;
  }
  console.log(genres.length+' genre maps, '+count+' placements. Browsing left the song intact.');
  assert(JSON.stringify(M.song)===input);
}
for(const name of ['ACID HOUSE','MINUET','SHAABI']){
  await open(name);
  const before=JSON.stringify(M.song),items=source().read();
  const step=sure(items.find(i=>i.group==='bass'&&i.meta.kind==='pitch'),'note');
  const old=valueOf(step.key);
  const next=old===0?2:0;
  const a=await preview();
  if(name==='MINUET') assert.equal(JSON.parse(a.score)[4]?.num,3);
  await run(step.key,{n:next});
  assert(!draft().bassline&&draft().melody);
  assert.equal(valueOf(step.key),next);
  const edited=await preview();
  assert(a.bass!==edited.bass,name+' ignored the edited theme');
  await run('bass-REV');
  const b=await preview();
  await run('bass-original');
  const c=await preview();
  assert(b.bass!==c.bass,name+' ignored the variation');
  await run('studio-undo');
  const theme=draft().themes[0];
  await run('studio-hear');
  const doc=win.S88Doc, entry=doc.history.at(-1), depth=doc.history.length;
  /** @type {string[]} */
  const events=[];
  const {stop,locate,play,replaceSoon}=M, saved={stop,locate,play,replaceSoon};
  for(const key of /** @type {const} */ (['stop','locate','play','replaceSoon'])){
    M[key]=(...args)=>{events.push(key);return saved[key]?.(...args);};
  }
  const sounding=score();
  await run('bass-original');
  await A.designGenreSettled();
  assert(score()!==sounding,'live edit did not reach the arrangement');
  await run('studio-undo');
  await A.designGenreSettled();
  assert(score()===sounding,'live undo did not restore the take');
  await run('studio-another');
  assert(A.designGenreHearing(),'new take should play even during a preview');
  assert.equal(D.current().seed,89);
  assert.equal(draft().themes[0],theme);
  await run('rules-seed',{value:88});
  await A.designGenreSettled();
  assert(score()===sounding,'returning to the same seed changed the take');
  assert.equal(events.length,4);
  assert(events.every(e=>e==='replaceSoon'),events.join(','));
  assert.equal(doc.history.length,depth);
  assert.equal(doc.history.at(-1),entry);
  Object.assign(M,saved);
  const copy='REHEARSAL '+name;
  await run('studio-save',{value:copy});
  assert(A.designGenreHearing(),'save stopped the preview');
  await run('studio-stop');
  assert(JSON.stringify(M.song)===before);
  await open(copy);
  assert.equal(draft().name,copy);
  assert.equal(draft().themes[0],theme);
  const kept=await preview();
  assert.equal(kept.bass===b.bass,true,'reload changed the bass');
  assert(!(await source().run('studio-make')).ok);
  assert(JSON.stringify(M.song)===before);
  await run('studio-make',{},{confirmed:true});
  assert(score()===kept.score,'compiled song differs from preview');
  assert(kept.patterns>1);
  console.log(name+' · '+items.length+' placements over '+new Set(items.map(i=>i.command)).size+
    ' commands · 1 bass source → '+kept.patterns+' patterns across '+kept.sections+' song sections. Saved, reopened, compiled.');
}
assert.deepEqual(C.argErrors,[]);

// Compare a live instrument change with a control run through the same engine.
// Both runs enqueue a replacement, so a difference cannot be the handoff alone.
if(process.argv.includes('--engine')){
  const {readFileSync}=await import('node:fs');
  /** @param {unknown} v @returns {v is StageEngineMaker} */
  const isMaker=v=>typeof v==='function';
  // (by a name in a variable: the checker does not read the built engine)
  const built='../../ui/s88engine.js', loaded=require(built);
  assert(isMaker(loaded));
  const Engine=loaded;
  const wasmBinary=readFileSync(new URL('../../ui/s88engine.wasm',import.meta.url));
  await open('MINUET');
  await run('studio-hear');
  const original=JSON.stringify(M.song);
  await run('lead-sound',{sound:'PATCH:Accordion, model'});
  await A.designGenreSettled();
  assert.equal(player(3).patch.name,'Accordion, model');
  const changed=JSON.stringify(M.song);
  await run('studio-stop');
  /** @param {string} next */
  async function render(next){
    const m=await Engine({wasmBinary,print(){},printErr(){}});
    m._s88_init(48000,512);
    /** @param {string} x */
    function str(x){
      const n=m.lengthBytesUTF8(x)+1,p=m._malloc(n);
      m.stringToUTF8(x,p,n);
      return p;
    }
    /** @param {string} cmd @param {...(string | number | object)} args */
    function call(cmd,...args){
      const a=str(cmd),b=str(JSON.stringify(args));
      try {return JSON.parse(m.UTF8ToString(m._s88_call(a,b)));}
      finally {m._free(a);m._free(b);}
    }
    assert.equal(call('setSong',original,1),true);
    call('transport',{mode:'SONG'});
    call('play');
    const samples=new Float32Array(128*1400);
    let pos=0;
    for(let k=0;k<1400;k++){
      if(k===220) assert.equal(call('replaceSong',next,1),true);
      m._s88_process(128);
      const at=m._s88_out_left()>>>2;
      samples.set(m.HEAPF32.subarray(at,at+128),128*k);
      if(k%20===19){
        const {transport}=JSON.parse(m.UTF8ToString(m._s88_status(0)));
        assert(transport.playing && transport.posSteps>pos,'playhead stopped or jumped back');
        pos=transport.posSteps;
      }
    }
    assert(pos>32);
    return samples;
  }
  const control=await render(original), edit=await render(changed);
  const first=edit.findIndex((v,i)=>Math.abs(v-(control[i]??NaN))>1e-5);
  assert(first>128*400 && first<edit.length,'expected a delayed audible change, got frame '+first);
  console.log('WASM · violin → accordion · playback advanced throughout · first audio difference at '+(first/48000).toFixed(3)+' s');
}
