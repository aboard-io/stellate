// A deterministic catalogue sweep, separate from the short Playground rehearsal.
// node tools/compose/rehearse-mixes.mjs [--all]
import assert from 'node:assert/strict';
import {openEditor,sure} from './genre-stage.mjs';
const {win}=await openEditor(),M=win.S88;
await Promise.all(['kits','patches'].map(k=>win.S88Drawers.ready(k)));
const original=JSON.stringify(M.song);
let step=0;
const session=win.S88App.playgroundField(()=>step),map=session.map;
/** @param {string} key @param {StageJson} [args] */
async function run(key,args){
  const r=await map.run(key,args,{confirmed:key==='keep'});
  assert(r.ok,JSON.stringify([key,args,r]));
}
const names=session.find('').map(p=>p.name);
const all=process.argv.includes('--all');
/** @param {number} i */
const name=i=>sure(names[i%names.length],'genre');
/** @param {string} where */
function check(where){
  assert(session.status().playing,where);
  assert.deepEqual(win.S88Schema.validate(M.song),[],where);
  for(const [i,t] of M.song.tracks.entries()){
    const p=sure(t.patterns[0],where);
    assert(p.notes.length,where+' silent '+t.name);
    for(const n of p.notes){
      assert(n.s>=0&&n.s<p.len&&Number.isFinite(n.n),where+' '+t.name);
      if(i===0)assert(t.kit?.[n.n],where+' missing pad '+n.n);
      if(i===1)assert(n.n>=29&&n.n<=50,where+' bass '+n.n);
      if(i===4)assert(n.n>=60&&n.n<=81&&n.w==='ah',where+' voice '+n.n);
    }
  }
}
const music=()=>M.song.tracks.map(t=>t.patterns[0]?.notes);
await run('mute-4');
await run('everyone',{genre:'ACID HOUSE'});
const acid=sure(music()[1],'acid');
assert(acid.some(n=>n.g)&&acid.some(n=>n.a),'slides and accents survive');
await run('everyone',{genre:'DRUM+BASS'});
assert.notEqual(M.song.tracks[1]?.patch.name,M.song.tracks[3]?.patch.name,'a vocal lead is not another bass');
const pairs=all?names.map((from,i)=>[from,name(i+169)]):[
  ['MINUET','LO-FI'],['AFROBEATS','ACID HOUSE'],['SHAABI','DRUM+BASS'],
  ['ANADOLUROCK','AFROBEATS'],['TECHNO','MTN CTRY'],['LUNDU','FOOTWORK'],['DRONE','DASTGAH']
];
for(const [i,pair] of pairs.entries()){
  const from=sure(pair[0],'from'),to=sure(pair[1],'to');
  await run('everyone',{genre:from});check(from);
  for(const amount of [25,50,75]){
    const where=from+' / '+to+' '+amount;
    await run('blend',{from,to,amount});check(where);
    if(amount!==50)continue;
    const live=music();
    await run('blend',{from:to,to:from,amount});assert.deepEqual(music(),live,where+' reversed');
    step=0;await run('record');step=32;await run('finish');step=0;await run('listen');
    assert.deepEqual(win.S88Schema.validate(M.song),[],where+' replay');
    assert.deepEqual(music(),live.map(line=>line?.filter(n=>n.s<32)),where+' replay');
    await run('stop');
  }
  if(all&&(i+1)%100===0)console.log(i+1,'pairs checked');
}
console.log(pairs.length,'pairs · all five musicians · quarter, halfway, reverse, three quarters and two bars of replay');
session.close();assert.equal(JSON.stringify(M.song),original);

// Cycle the whole band, individual musicians, then the melody alone. A
// recorded drum hit must exist in the kit selected in that section, which
// can differ from the track's initial kit.
for(let i=0;i<(all?36:3);i++){
  step=0;
  const take=win.S88App.playgroundField(()=>step);
  /** @param {string} key @param {StageJson} [args] */
  async function move(key,args){
    const r=await take.map.run(key,args,{confirmed:key==='keep'});
    assert(r.ok,JSON.stringify([i,key,args,r]));
  }
  await move('mute-4');await move('record');
  const stops=all&&i===0?63:i%3===2?18:12;
  for(let j=0;j<stops;j++){
    step=j*16+4;take.tick();
    const key=i%3===0?'blend':i%3===1?'blend-'+(j%6):'blend-3';
    await move(key,{from:name(i*17+j*31),to:name(i*13+j*23+17),amount:35+(j*3)%60});
    assert(take.status().playing&&take.status().recording);
  }
  if(stops===63){
    step=64*16;take.tick();
    assert.equal(take.status().length,64);assert(!take.status().recording);
    await move('stop');
  }else{step+=13;await move('finish');}
  step=0;await move('listen');
  const song=M.song;
  assert.deepEqual(win.S88Schema.validate(song),[]);
  assert.equal(song.sections.length,stops+1);
  const lanes=win.S88Automation.forEngine(song);
  assert.equal(new Set(lanes.map(l=>l.at)).size,lanes.length,'one lane per mixer control');
  assert(lanes.length<=64,'within the engine lane budget');
  for(const section of song.sections){
    const scene=sure(song.scenes.find(s=>s.id===section.scene),'scene');
    for(const [t,p] of scene.pats.entries()){
      if(p<0)continue;
      const track=sure(song.tracks[t],'track'),pattern=sure(track.patterns[p],'pattern');
      const slot=section.pc?.[t]??0;
      const sound=slot>0?sure(track.sounds?.[slot-1],'sound'):track;
      if(sound.kit)assert(pattern.notes.every(n=>sound.kit?.[n.n]),'pad in selected kit');
      if(section.vowel?.[t]==='AH')assert(pattern.notes.every(n=>n.n>=60&&n.n<=81),'transposed soprano');
    }
  }
  await move('stop');await move('keep');
  assert.deepEqual(win.S88Automation.forEngine(M.song),lanes,'same automation in Arrange');
  for(const k of /** @type {const} */ (['tracks','sections','buses','tempo','mix','micro']))assert.deepEqual(M.song[k],song[k],k);
  take.close();win.S88Doc.undo();assert.equal(JSON.stringify(M.song),original);
}
assert.deepEqual(win.S88C.argErrors,[]);
console.log('Journeys · selected kits, vocal range, shared sends, replay, Arrange and Undo');
