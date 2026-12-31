import required from '../compose/required.cjs';
// Render both takes through the shipping Stellate engine. Run from the repository root.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { interpret } from 'stellate88/performer-kit';
import marks from '../../ui/os/doc/score-marks.js';
import headless from '../../tests/headless.js';
import { engine, level } from '../../tests/fourth-kit.mjs';
import { bpm, notes } from './piece.mjs';

const dir = 'build/perf/';
mkdirSync(dir,{recursive:true});
const score = {bpm, notes, fifths:-1};
const input = JSON.stringify(score);
const data = process.argv[2] ? readFileSync(process.argv[2],'utf8') :
  execFileSync(process.env.PYTHON || 'python3', ['tools/performer/concert.py', dir+'checkpoints/piano-concert'], {input, encoding:'utf8'});
const plan = JSON.parse(data);
const played = interpret(notes, plan);
assert.ok(played.some((n,i)=> n.v !== required(notes[i]).v && n.s !== required(notes[i]).s));
writeFileSync(dir+'concert.json',data);
writeFileSync(dir+'score.json',input);
const play = marks.play([{notes:notes.map(({s,l,n,v})=>({t:s/4,d:l/4,n,v}))}],
  {bars:Array.from({length:12},(_,i)=>({t:i*4,len:4}))}, (/** @type {number} */ q)=>q*4);
console.log(play);
assert.ok(play.amount && play.phrases.length>=4);
const H = headless.boot();
await H.ready;
const app = required.host();
async function act(/** @type {string} */ id,args={}) {
  const r=await app.S88C.run(id,args);
  assert.ok(r.ok,id+' '+r.why);
}
await act('song.init');
await act('song.name',{value:'After Rain'});
await act('song.bpm',{value:bpm});
await act('track.addPreset',{name:'Grand piano, model',kind:'patch',as:'Grand'});
while(app.S88.song.tracks.length>1) await act('track.remove',{t:0});
await act('section.add',{name:'Window',at:0,bars:13,blank:true});
await act('section.remove',{k:1,own:true});
for (const [name,take] of Object.entries({'Score-Player':notes,Timestral:played})) {
  await act('cell.newNotes',{k:0,t:0,len:208,notes:take.map(({s,n,l,v})=>({s,n,l,v})),open:false});
  /** @type {StudySong} */
const song=JSON.parse(JSON.stringify(app.S88.song));
  if(take===notes) song.play=play;
  else delete song.play;
  const track=required(song.tracks[0]), pat=required(track.patterns[required(app.S88Edits.sceneOf(song,0).pats[0])]);
  assert.equal(track.patch.name,'Grand piano, model');
  assert.deepEqual(pat.notes.map(n=>n.n).sort(),notes.map(n=>n.n).sort());
  assert.deepEqual(app.S88Schema.validate(song),[]);
  writeFileSync(dir+name+'.json',JSON.stringify(song));
  const e=await engine(song);
  e.call('transport',{mode:'SONG'});
  e.call('play');
  const audio=e.render(40);
  console.log(name,level(audio));
  assert.ok(level(audio)>-65);
  const raw=new Float32Array(audio.L.length*2);
  audio.L.forEach((v,i)=>{raw[i*2]=v;raw[i*2+1]=required(audio.R[i]);});
  writeFileSync(dir+name+'.raw',new Uint8Array(raw.buffer));
}
