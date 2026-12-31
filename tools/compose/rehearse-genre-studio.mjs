// No page. Take the same scoped actions the Atlas instruments offer.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {fromCommands,laid} from '../../ui/lib/atlas/src/core.js';
import {checkLayout,done,openStage,scopeOf,sure} from './genre-stage.mjs';
const {H,win}=await openStage(['music','map']);
const {S88C:C,S88:M,S88GenreStudio:G}=win;
const name='ACID HOUSE', before=JSON.stringify(M.song);
const first=await G.prepare(name), again=await G.prepare(name);
assert.equal(JSON.stringify(M.song),before);
const {plan,song}=first, genre=M.band.genre(name);
assert.deepEqual(first.plan,again.plan);
assert.deepEqual(song.tracks,again.song.tracks);
assert.deepEqual(plan.panels.map(p=>p.key),['bass','drums','lead','chords']);
assert.deepEqual(plan.omitted,[]);
assert.deepEqual(G.compile({...genre,name:'Unlabelled'},song).panels,plan.panels);
const without=G.compile({...genre,dials:{},flags:[],bassline:{},sections:[]},song,id=>id!=='track.send');
assert.equal(without.panels[0]?.key,'drums');
assert(!sure(without.panels.find(p=>p.key==='bass'),'bass').controls.some(c=>['rise','slide','send'].includes(c.kind)));
const limited=G.compile(genre,song,id=>id!=='step.slide');
assert(limited.omitted.some(x=>x.command==='step.slide'));
assert(!limited.panels.some(p=>p.controls.some(c=>c.command==='step.slide')));
console.log('Same band and layout at seed 88. Priorities respond to musical evidence and available commands.');

G.start(first,true);
C.exec('edit.undo');
assert.equal(JSON.stringify(M.song),before);
C.exec('edit.redo');
const studio=G.surface(plan), views=studio.views(), source=fromCommands(studio,{views});
/** @typedef {ReturnType<typeof scopeOf>} Scope */
const bass=scopeOf(source,'bass'), drums=scopeOf(source,'drums'), all=scopeOf(source,'studio');
/** @param {Scope} scope @param {string} kind @param {(i: StageItem) => boolean} [pred] */
const seek=(scope,kind,pred=()=>true)=>scope.read().find(i=>i.meta.kind===kind&&pred(i));
/** @type {(...of: Parameters<typeof seek>) => StageItem} */
const find=(scope,kind,pred)=>sure(seek(scope,kind,pred),kind);
/** @param {Scope} scope @param {StageItem} i @param {StageJson} [values] */
const press=(scope,i,values)=>{
  assert(i.enabled,i.why||i.key);
  const result=scope.run(i.key,values);
  assert(result.ok,result.why);
};
const position=()=>sure(studio.position(),'position');
/** the notes of a part: 0 the bass, 1 the drums @param {number} part */
const pattern=part=>sure(position().parts[part]?.pat,'pattern');
const pat=()=>pattern(0);
/** @param {number} i */
const note=i=>sure(pat().notes[i],'note '+i);
const lane=()=>sure(pat().lanes[0],'lane');
/** @param {number} t */
const track=t=>sure(M.song.tracks[t],'track '+t);
/** the engine's calls from one on, by name @param {number} from @param {string} name */
const calls=(from,name)=>H.calls.slice(from).filter(([cmd])=>cmd===name);
try{
  assert.equal(position().clip.bar,8);
  await checkLayout(source,views,laid);
  C.front({track:2,pattern:0});
  const routed=H.calls.length;
  const focus=C.front(), strings=JSON.stringify(track(2));
  assert.equal(pat().notes.length,0);
  const empty=find(bass,'slide');
  assert(!empty.enabled && !bass.run(empty.key).ok);
  /** @type {string[]} */
  const path=[];
  for(let j=0;j<8;j++){
    const a=studio.guide(all.read());
    if(!a) break;
    path.push(a.item.meta.kind);
    assert(!drums.run(a.item.key,a.values).ok);
    press(bass,a.item,a.values);
  }
  assert.deepEqual(path,['gate','gate','pitch','accent','slide','rise']);
  assert(note(0).a && note(1).g);
  assert.equal(Math.abs(note(1).n-note(0).n),12);
  const {dst,vals}=lane(), [start=NaN]=vals;
  assert.equal(dst,'CUTOFF');
  assert((vals.at(-1)??NaN)>start);
  all.history.undo();
  assert.equal(studio.guide(all.read())?.item.meta.kind,'rise');
  all.history.redo();
  assert.equal(studio.guide(all.read()),null);
  console.log('Write over the drum machine, change pitch, accent, slide and open the filter. Undo replans.');
  const hit=find(drums,'pads',i=>i.bind.pad===0 && i.bind.s===0);
  const count=pattern(1).notes.length;
  press(drums,hit);
  assert.equal(pattern(1).notes.length,count-1);
  drums.history.undo();
  assert.equal(pattern(1).notes.length,count);
  const cut=find(bass,'tone',i=>i.meta.param==='cut');
  assert.equal(cut.fields[0]?.value,track(1).patch.cut);
  press(bass,cut,{value:67});
  assert.equal(track(1).patch.cut,67);
  assert(find(bass,'mute').tip.includes(track(1).name));
  assert.equal(JSON.stringify(track(2)),strings);
  assert.deepEqual(C.front(),focus);
  assert(!calls(routed,'select').length);
  const stale=C.surface({at:{track:1,pattern:999},placements:[{key:'note',command:'step.gate',bind:{s:0}}]});
  assert(stale.read()[0]?.enabled===false && !done(stale.run('note')).ok);
  const old=find(bass,'gate');
  studio.turn(1);
  assert.equal(find(bass,'gate').bind.s,16);
  assert(!bass.run(old.key).ok);
  press(all,find(all,'clip',i=>i.bind.k===6));
  assert(!seek(bass,'gate') && !bass.run(cut.key,{value:25}).ok);
  press(all,find(all,'clip',i=>i.bind.k===7));
  assert(!bass.run(old.key).ok);
  assert.equal(position().page,0);
  assert.equal(find(bass,'rise').pressed,true);
  press(all,find(all,'clip',i=>i.bind.k===10));
  assert(find(scopeOf(source,'lead'),'gate'));
  assert(find(scopeOf(source,'chords'),'level'));
  const at=H.calls.length;
  press(all,find(all,'play'));
  H.frames(3);
  assert(calls(at,'locate').some(([,to])=>typeof to==='object' && to!==null && 'bar' in to && to.bar===40));
  assert(M.transport.playing);
  press(all,find(all,'stop'));
  H.frames(3);
  console.log('Phone and desktop views, track focus, drum edits, silent clips, stale keys and transport passed.');
}finally{source.close();}

// Export the original band, including a clip with the second synth and strings.
G.start(again);
const dir='build/acid-house/';
mkdirSync(dir,{recursive:true});
writeFileSync(dir+'studio.json',JSON.stringify(plan,null,2)+'\n');
writeFileSync(dir+'song.json',JSON.stringify(M.song));
const job=win.S88ExportPage.plan(M.song,{range:'bars',from:29,to:44,mix:true,tail:1,format:'16',rate:44100});
assert(!job.error,job.error);
const audio=await win.S88App.renderOffline(job);
assert(audio.peak>0.001 && audio.seconds>30 && audio.seconds<34);
writeFileSync(dir+'band.wav',Buffer.from(await audio.blob.arrayBuffer()));
console.log('Rendered bars 29–44 from the editable song.');
