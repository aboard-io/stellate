// Exercise the source editor exclusively through its command map. Only
// inspect the song to measure the result of a preview or a compile.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {openEditor,sure} from './genre-stage.mjs';
const {win,draft,open:openGenre}=await openEditor(),require=createRequire(import.meta.url);
const {S88C:C,S88:M,S88App:A}=win, D=A.designGenreParts;
/** @type {StageRecipe | null} */
let opened=null;
const source=()=>sure(opened,'open genre');
const input=JSON.stringify(M.song);
/** @param {string} name */
async function open(name){
  opened=await openGenre(name);
}
/** @param {string} key @param {StageJson} [values] @param {{ confirmed?: boolean }} [how] */
async function run(key,values,how){
  const r=await source().run(key,values,how);
  assert(r.ok,key+(r.ok?'':' '+r.why));
}
const score=()=>JSON.stringify([M.song.tracks,M.song.scenes,M.song.sections,M.song.bpm,M.song.meter,M.song.key]);
/** the track of one of the band: 0 the drums, 1 the bass, 2 the chords, 3 the lead @param {number} m */
const player=m=>sure(M.song.tracks[M.song.band.members[m]??-1],'player '+m);
/** what plays at an engine step @param {number} step */
const at=step=>sure(source().now(step),'position');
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
  let count=0,instruments=0;
  for(const {name} of genres){
    await open(name);
    const items=source().read();
    assert.equal(new Set(items.map(i=>i.key)).size,items.length,name);
    assert(items.some(i=>i.command==='design.genre.hear'&&i.enabled),name);
    assert(items.some(i=>i.command==='design.genre.tune.note'),name);
    assert(items.every(i=>i.fields.length<=1||i.meta.kind==='move'),name);
    const dials=items.filter(i=>i.command==='design.genre.dial');
    const contour=items.find(i=>i.meta.kind==='contour');
    if(dials.length){
      assert(contour?.enabled,name+' cannot draw');
      assert.deepEqual(sure(contour,'contour').fields[0]?.value,Object.fromEntries(dials.map(i=>[String(i.meta.dial),i.fields[0]?.value])),name);
      const groups=dials.map(i=>i.meta.dialGroup);
      assert(groups.every(Boolean)&&new Set(groups).size===groups.filter((g,j)=>g!==groups[j-1]).length,name+' split family');
      instruments++;
    }else assert(!contour,name);
    count+=items.length;
  }
  console.log(genres.length+' genre maps, '+count+' placements, '+instruments+' contours. Browsing left the song intact.');
  assert(JSON.stringify(M.song)===input);
}
// Follow a choice all the way from the map to the sounding lane or note.
await open('ACID HOUSE');
const originalDraft=JSON.stringify(draft());
const groove=()=>source().read().filter(i=>i.group==='drums'&&i.meta.kind==='pads').map(i=>i.meta.mark).join('');
const initialBeat=groove();
await run('studio-hear');
/** a choice while it plays @param {string} key @param {StageJson} [values] */
const live=async(key,values)=>{
  await run(key,values);
  await A.designGenreSettled();
  assert(A.designGenreHearing(),key+' ended playback');
};
const drums=JSON.stringify(player(0).patterns);
assert.deepEqual(Object.keys(at(0).playing),['drums']);
assert.equal(at(24*16+4).index,2);
assert.equal(at(24*16+4).beat,2);
assert(at(24*16).playing.bass?.sweeping);
const cutoffs=()=>player(1).patterns.flatMap(p=>p.lanes.filter(l=>l.dst==='CUTOFF').map(l=>l.vals));
assert(cutoffs().length>=2,'the dropouts swallowed the opening bars');
await live('form-part2');
await live('form-sweep-bass',{bars:-1});
assert.equal(cutoffs().length,0,'automatic build overrode Off');
await live('form-sweep-bass',{bars:2});
assert(cutoffs().length>=2);
for(const lane of cutoffs()){
  const [first=0]=lane;
  assert((lane[31]??0)>first);
  assert.equal(lane[32],first);
}
await live('studio-mute-bass');
assert.equal(player(1).mute,1);
assert(!at(24*16).playing.bass);
await live('studio-mute-bass');
assert.equal(player(1).mute,0);
const route=()=>player(1).patch.mod?.find(x=>x.src===3&&x.dst==='CUTOFF');
assert.equal(route()?.amt,55);
await live('bass-period',{sync:'2BAR'});
assert.equal(player(1).patch.lfo?.[1]?.div,15);
await live('bass-depth',{depth:21});
assert.equal(route()?.amt,21);
await live('bass-motion',{lfo:'NONE'});
assert(!route());
assert(cutoffs().length,'turning off the wobble erased the section sweep');
await live('drums-style',{style:'machine'});
assert.equal(draft().beat?.style,'machine');
await live('drums-player-hats',{value:100});
assert.equal(draft().beat?.hats,100);
await live('form-part0');
await live('bass-copy');
assert(draft().sections[0]?.with?.includes('bass'));
assert.equal(draft().sections[0]?.tunes?.[0],1);
await live('bass-accent1');
await live('bass-slide1');
const bassNotes=()=>player(1).patterns.flatMap(p=>p.notes);
assert(bassNotes().some(x=>x.s===1&&x.a&&x.g),'articulation missing in the actual notes');
await live('bass-bars',{bars:4});
assert.equal(draft().tunes[0]?.[1]?.slide?.length,64);
await live('bass-REV');
assert.equal(at(0).playing.bass?.name,'B');
assert.equal(at(0).playing.bass?.change,'Reverse');
await live('studio-another');
assert.equal(JSON.stringify(draft()),originalDraft);
assert.notEqual(groove(),initialBeat,'the drum grid still shows the unrolled source');
assert(JSON.stringify(player(0).patterns)!==drums);
await live('studio-undo');
assert.equal(draft().tunes[0]?.[1]?.slide?.length,64);
await run('studio-stop');
assert.equal(JSON.stringify(M.song),input);
console.log('Acid · sweep, mute, beat rules, assignment, articulation, variation, fresh take and undo reached playback.');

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
  if(name==='MINUET'){
    assert.equal(at(12).bar,2);
    assert.equal(at(20).beat,3);
  }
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
  assert(draft().bassline, 'fresh take should restore the original generator');
  await run('studio-undo');
  assert.equal(D.current().seed,88);
  assert.equal(draft().themes[0],theme);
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
  const second=sure(source().outline().find(b=>b.children)?.children?.[0]?.children.find(n=>n.title.endsWith(' · bass'))?.children[1],'second bar');
  const erase=sure(source().expand(second.key).find(p=>p.bind.op==='clear'),'clear bass');
  await run(erase.key,{}, {confirmed:true});
  await A.designGenreSettled();
  const written=JSON.stringify(M.song);
  await run('studio-undo');
  await A.designGenreSettled();
  await run('lead-sound',{sound:'PATCH:Accordion, model'});
  await A.designGenreSettled();
  assert.equal(player(3).patch.name,'Accordion, model');
  const changed=JSON.stringify(M.song);
  await run('studio-stop');
  /** @param {string} next @param {string} [start] what plays before it */
  async function render(next,start=original){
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
    assert.equal(call('setSong',start,1),true);
    call('transport',{mode:'SONG'});
    call('play');
    const blocks=start===original?1400:3500;
    const samples=new Float32Array(128*blocks);
    let pos=0;
    for(let k=0;k<blocks;k++){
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
    assert(pos>(start===original?32:64));
    return samples;
  }
  await open('ACID HOUSE');
  await run('form-part1');
  await run('form-listen');
  const acid=JSON.stringify(M.song);
  await run('bass-bars',{bars:4});
  await A.designGenreSettled();
  assert.equal(draft().themes[0]?.length,64);
  const longer=JSON.stringify(M.song);
  await run('studio-stop');
  const playing=await render(longer,acid);
  assert(playing.slice(-24000).some(v=>Math.abs(v)>.01),'silent after switching to four bars');
  console.log('WASM · four-bar bass · playback advanced throughout, output audible');
  const control=await render(original), edit=await render(changed);
  const changedBar=await render(written);
  const diff=changedBar.findIndex((v,i)=>Math.abs(v-(control[i]??NaN))>1e-5);
  assert(diff>128*400 && diff<changedBar.length,'expected an audible bass change, got frame '+diff);
  console.log('WASM · second bar cleared · playback advanced throughout · first audio difference at '+(diff/48000).toFixed(3)+' s');
  const first=edit.findIndex((v,i)=>Math.abs(v-(control[i]??NaN))>1e-5);
  assert(first>128*400 && first<edit.length,'expected a delayed audible change, got frame '+first);
  console.log('WASM · violin → accordion · playback advanced throughout · first audio difference at '+(first/48000).toFixed(3)+' s');
}
