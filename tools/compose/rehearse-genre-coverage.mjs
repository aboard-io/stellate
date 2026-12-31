// Exercise the source editor exclusively through its command map. Only
// inspect the song to measure the result of a preview or a compile.
import assert from 'node:assert/strict';
import {openEditor,sure} from './genre-stage.mjs';
const {win,draft,open:openGenre}=await openEditor();
const {S88:M,S88App:A,S88GenreStudio:G,S88GenreSpl:S}=win;
/** @type {StageRecipe | null} */
let opened=null;
const source=()=>sure(opened,'open genre'), input=JSON.stringify(M.song);
/** @param {string} name */
async function open(name){ opened=await openGenre(name); }
/** @param {string} key @param {StageJson} [values] */
async function run(key,values){
  const r=await source().run(key,values);
  assert(r.ok,key+(r.ok?'':' '+r.why));
}
// The unit is a resolved source path, never the number of buttons or
// notes. A structured section property counts once across the form.
const targets=['ACID HOUSE','MINUET','SHAABI','DRONE'];
// Original 64 silent probes, frozen so removing a control cannot pass this audit.
/** @type {Record<string, string[]>} */
const silent={
  'ACID HOUSE':'bass.walks drums.steady drums.with_bass drums.dark lead.hers lead.his lead.mute chords.plays chords.mute harmony.held harmony.settle harmony.lean harmony.split form.bars form.even style.air'.split(' '),
  'MINUET':'form.sections.scale lead.hers lead.his bass.walks chords.plays harmony.settle harmony.major_home form.bars form.even form.key_change'.split(' '),
  'SHAABI':'melody.by melody.notes lead.hers lead.his lead.sings drums.steady drums.with_bass drums.dark bass.walks chords.plays harmony.held harmony.settle harmony.lean harmony.split form.bars form.even'.split(' '),
  'DRONE':'lead.hers lead.his lead.chorus bass.walks bass.chorus chords.plays chords.octave chords.level chords.mute chords.chorus chords.reverb scale harmony.held harmony.settle harmony.lean harmony.split harmony.major_home form.bars form.even played.repeats played.room style.air'.split(' '),
};
/** @type {Record<string, string[]>} */
const repaired={
  'ACID HOUSE':['drums.dark','lead.mute','chords.plays','chords.mute','style.air'],
  MINUET:['chords.plays','harmony.settle'],
  SHAABI:['drums.dark'],
  DRONE:['lead.chorus','bass.chorus','style.air']
};
async function catalog(){
  let count=0;
  const paths=new Set();
  for(const {name} of M.band.genres()){
    await open(name);
    const items=source().read(), rows=source().coverage();
    assert.equal(new Set(items.map(i=>i.key)).size,items.length,name);
    assert.equal(new Set(rows.map(r=>r.path)).size,rows.length,name);
    const missing=rows.filter(r=>r.status==='missing').map(r=>r.path);
    assert.deepEqual(missing,[],name);
    for(const row of rows){
      paths.add(row.path);
      if(row.status!=='editable') assert(row.reason,row.path);
      if(row.key) assert(items.some(i=>i.enabled&&i.key===row.key&&i.meta.source===row.path),row.path);
    }
    for(const item of items.filter(i=>i.command==='design.genre.parameter')){
      assert(item.enabled&&S.FIELD(String(item.bind.path)),name+' '+item.key);
      if(!item.fields.length){assert.equal(item.meta.kind,'pads');continue;}
      const f=sure(item.fields[0],item.key), {value,min=NaN,max=NaN}=f;
      assert(item.label&&f.name==='value',item.key);
      if(f.kind==='choice') assert(f.choices?.some(c=>c.value===value),name+' '+item.key);
      if(f.kind==='number') assert(typeof value==='number'&&min<=value&&value<=max,name+' '+item.key+' '+value);
    }
    for(const player of draft().extras||[]){
      const path=player.name.toLowerCase()+'.sound';
      assert(rows.some(r=>r.path===path&&r.key),name+' '+path);
    }
    count++;
  }
  assert.equal(JSON.stringify(M.song)===input,true);
  console.log(count+' maps, '+paths.size+' distinct resolved paths, no unclassified fields');
  // A new field without a command must fail even if the catalog still opens.
  const model=G.sourceRules(draft());
  Reflect.set(sure(model.values.harmony,'harmony'),'unmapped',true);
  assert(model.coverage(source().read()).some(r=>r.path==='harmony.unmapped'&&r.status==='missing'));
  assert(model.coverage([]).some(r=>r.path==='scale'&&r.status==='missing'));
  // Reopen unchanged source under an unfamiliar name. No display-name
  // lookup should be needed to recover the same rule vocabulary.
  for(const name of targets){
    await open(name);
    /** @param {StageGenre} g */
    const shape=g=>{
      const rules=G.sourceRules(g);
      /** @type {(string | undefined | StageJson)[][]} */
      const descriptors=[];
      for(const seat of [...rules.players,undefined]){
        rules.controls((key,id,bind,_label,_meta,fields)=>{descriptors.push([seat,key,id,bind,fields?.[0]?.kind]);},seat,M.band.presets());
      }
      return descriptors;
    };
    assert.deepEqual(shape({...draft(),name:'UNTITLED'}),shape(draft()));
  }
}
// Exclude names and source snapshots. Differences here are in the actual
// arrangement, timing, patches or mix. They need not be audible in every bar.
function music(){
  const {bpm,tempo,swing,swingDiv,meter,tuning,sections,scenes,tracks,fx,buses,mix,master,stage}=M.song;
  return JSON.stringify([bpm,tempo,swing,swingDiv,meter,tuning,sections,scenes,tracks.map(t=>({...t,name:''})),fx,buses,mix,master,stage]);
}
/** @param {string} key @param {StageJson} [values] */
async function live(key,values){
  await run(key,values);
  await A.designGenreSettled();
  assert(A.designGenreHearing(),key+' stopped playback');
}
/** @param {string} name */
async function rehearse(name){
  await open(name);
  const rows=source().coverage(), quiet=silent[name]||[];
  /** @type {Record<string, number>} */
  const counts={};
  for(const {status} of rows) counts[status]=(counts[status]||0)+1;
  assert(!counts.missing,name);
  console.log(name,rows.length,counts);
  await live('studio-hear');
  const before=JSON.stringify(draft()),base=music();
  const changed=new Set(),tested=new Set();
  for(const item of source().read()){
    if(!item.enabled||!['design.genre.parameter','design.genre.tuning'].includes(item.command)) continue;
    const f=item.fields[0],path=item.meta.source;
    if(!f||!path||f.kind==='text'||tested.has(path)) continue;
    const value=f.kind==='number'?(f.value===f.min?f.max:f.min):f.choices?.find(c=>c.value!==f.value)?.value;
    if(value===undefined||value===f.value) continue;
    await live(item.key,{value});
    assert(JSON.stringify(draft())!==before,name+' ignored '+item.key);
    const after=source().read().find(i=>i.key===item.key)?.fields[0];
    assert.equal(after?.value,value,name+' readback '+item.key);
    const impact=sure(source().impact(),'playback evidence for '+path);
    assert(impact.key===item.key,name+' missing playback evidence for '+path);
    if(quiet.includes(path)){
      const first=impact.changes[0];
      if(repaired[name]?.includes(path)) assert(first,name+' silent again '+path);
      if(!first) assert(impact.condition,name+' no explanation for '+path);
      console.log(name,path,first?[first.absolute,first.section,first.players.map(p=>p.name).join('/')].join(' '):'conditional');
    }
    tested.add(path);
    if(music()!==base) changed.add(path);
    await live('studio-undo');
    assert(JSON.stringify(draft())===before&&music()===base,name+' undo '+item.key);
  }
  console.log(name,changed.size+'/'+tested.size,'distinct rule edits changed this take. Unchanged:',[...tested].filter(k=>!changed.has(k)).join(', '));
  assert(tested.size>50);
  for(const path of quiet) assert(tested.has(path),name+' omitted '+path);
  for(const player of draft().extras||[]) assert(changed.has(player.name.toLowerCase()+'.sound'),player.name);
  if(name==='ACID HOUSE'){
    assert(changed.has('bass.reverb')&&changed.has('style.glue'));
    assert(changed.has('bass.slides'));
    assert(source().read().some(i=>i.bind.mark==='slide'));
    await live('bass-rule-bass.slides',{value:false});
    assert(!source().read().some(i=>i.bind.mark==='slide'));
    await live('studio-undo');
    await live('form-part2');
    await live('form-sweep-bass',{bars:2});
    await live('bass-copy');
    const sections=JSON.stringify(draft().sections),tunes=JSON.stringify(draft().tunes);
    await live('bass-rule-bass.level',{value:-8});
    assert.equal(JSON.stringify(draft().sections),sections);
    assert.equal(JSON.stringify(draft().tunes),tunes);
  }
  if(name==='MINUET'||name==='SHAABI'){
    const i=draft().sections.findIndex(q=>Array.isArray(q.tempo));
    await live('form-part'+i);
    const curve=()=>[draft().sections[i]?.tempo??[]].flat(), [first=0]=curve();
    await live('form-tempo1',{value:80});
    assert.deepEqual(curve(),[first,80]);
    assert(music()!==base,'tempo curve');
    await live('studio-undo');
    if(name==='SHAABI'){
      const pad=source().read().find(item=>item.meta.source==='percussion.steps'&&item.meta.column===0);
      await live(sure(pad,'pad').key);
      assert(music()!==base,'extra percussion hit');
      const hits=S.read(draft()).percussion?.steps.clap;
      assert(hits?.some(hit=>typeof hit==='object'&&hit.at===6&&hit.chance===60));
      await live('studio-undo');
      assert.equal(S.read(draft()).tune_scale,'bayati');
      await live('form-scale',{value:'hijaz'});
      assert.equal(S.read(draft()).form.sections[i]?.scale,'hijaz');
      assert(music()!==base,'section scale');
    }else assert(changed.has('returns.chords')||changed.has('returns.lead'));
  }
  if(name==='DRONE'){
    assert(changed.has('tuning'));
    assert(!source().read().some(i=>i.group==='drums'));
    await live('drone-rule-drone.level',{value:-32});
    assert(music()!==base,'hum level');
  }
  await run('studio-stop');
  assert(JSON.stringify(M.song)===input,name+' preview leaked');
}
if(process.argv.includes('--catalog')) await catalog();
const one=targets.find(name=>process.argv.includes(name));
for(const name of one?[one]:targets) await rehearse(name);
