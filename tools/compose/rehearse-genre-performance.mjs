// Rehearse an audition through the map, then exercise each indexed setter
// on a fresh copy of that audition, independently of other parameter changes.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {openEditor,sure} from './genre-stage.mjs';
const {open,win,draft}=await openEditor();
const {S88:M,S88App:A}=win;
const map=await open('AFROBEATS');
/** @param {string} key @param {number|string} [value] */
async function change(key,value){
  const result=await map.run(key,value==null?{}:{value},{confirmed:true});
  assert(result.ok,key+' '+(result.ok?'':result.why));
  await A.designGenreSettled();
}
await change('labs-hear');
await change('labs-seat-voice');
const original=M.song, before=JSON.stringify(original);
const t=A.genreTrack(original,'voice');
assert(t>=0);
/** @param {StageItem} item */
function alternative(item){
  const f=sure(item.fields[0],item.key);
  const v=f.choices?.find(q=>q.value!==f.value)?.value??(f.value===f.min?f.max:f.min);
  assert(typeof v==='number'&&v!==f.value,item.key);
  return v;
}
let voices=0,fields=0;
for(const item of map.read().filter(i=>i.key.startsWith('labs-voice.'))){
  const command=String(item.bind.command);
  const trial=A.genreRun(original,{actions:[{seat:'voice',command,value:alternative(item)}]},[]);
  assert.equal(trial.band?.performed?.at(-1)?.command,command);
  voices++;
}
assert(voices>0);
for(const type of M.INSERT_TYPES.filter(q=>q.name.endsWith('LAB'))){
  const lab=type.name;
  await change('labs-open-'+lab);
  const controls=map.read().filter(i=>i.key.startsWith('labs-param-'));
  assert.equal(controls.length,type.params.length,lab);
  for(const item of controls){
    const k=Number(item.bind.k),value=alternative(item);
    const trial=A.genreRun(original,{actions:[{seat:'voice',lab,command:'insert.param',k,value}]},[]);
    assert.equal(trial.tracks[t]?.inserts?.find(x=>x.type===lab)?.p[k],value,lab+' '+k);
    fields++;
  }
}
assert.equal(JSON.stringify(original),before,'reducer mutated the audition');
console.log(voices+' voice controls and '+fields+' insert parameters exercised in isolation');
await change('labs-open-VOICE');
await change('labs-voice.effort',75);
await change('labs-open-DELAYLAB');
await change('labs-preset','One answer');
await change('labs-param-5',33);
await change('labs-mix',19);
await change('labs-follow',3);
await change('labs-mix',37);
await change('transform-tile-0','transpose');
await change('form-transition','DROPIFY');
await change('form-transition-mix',55);
const rows=map.outline().flatMap(b=>b.entries);
assert.deepEqual(rows.flatMap(e=>e.key?[e.key]:[]).sort(),map.read().map(i=>i.key).sort());
for(const id of ['voice.effort','insert.type','insert.lab','insert.param','insert.mix','auto.points','section.transition','transform.steps'])
  assert(rows.some(e=>!e.key&&e.id===id),id);
assert.deepEqual(win.S88GenreSpl.read(draft()).actions,draft().actions);
function checkSong(){
  const s=M.song,voice=s.tracks[A.genreTrack(s,'voice')];
  assert.equal(voice?.patch.ops?.find(op=>op.type==='VOICE')?.effort,75);
  assert.equal(voice?.inserts?.find(x=>x.type==='DELAYLAB')?.p[5],33);
  assert(s.automation?.some(l=>l.points.some(p=>p.val===.37)));
  const slot=voice?.inserts.findIndex(x=>x.type==='DELAYLAB');
  assert(win.S88Automation.forEngine(s).some(l=>l.at==='tracks.'+A.genreTrack(s,'voice')+'.inserts.'+slot+'.mix'));
  assert(s.sections.some(u=>u.transition?.mode==='DROPIFY'&&u.transition.mix===55));
  assert(s.band?.transformApplied);
}
checkSong();
if(process.argv.includes('--outline')){
  const out=['# Afrobeats · seed 88','','The performance changes applied to this take, grouped by player and section.',''];
  for(const branch of map.outline()){
    const performed=branch.entries.filter(e=>!e.key);
    if(!performed.length)continue;
    out.push('- **'+branch.title+'**');
    for(const e of performed)out.push('  - `'+e.id+'`'+(e.label===e.id?'':' · '+e.label)+' · `'+e.detail+'`');
  }
  mkdirSync('build',{recursive:true});
  writeFileSync('build/Afrobeats-map.md',out.join('\n')+'\n');
}
await change('studio-make');
checkSong();
console.log('Afrobeats · outline covers every placement, voice, delay automation, transform and transition survive compilation');
