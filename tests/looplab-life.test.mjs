import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {engine,M,ui} from './fourth-kit.mjs';
const mb=1024**2;
function session(bpm=120) {
  const s=JSON.parse(readFileSync(ui('songs/river.json'),'utf8'));
  assert.ok(M && typeof M==='object' && 'insert' in M && typeof M.insert==='function');
  const x=M.insert({type:'LOOPLAB',mix:100});
  x.p.splice(0,2,1,2);
  s.bpm=bpm;
  s.tracks[3].inserts=[x];
  return s;
}
test('refused growth keeps the recorded take and explains the limit',async()=>{
  const e=await engine(session(),48000,112*mb);
  e.call('play');
  e.render(.6);
  const ring=e.status().mix.loopPictures[0][4];
  assert.ok(ring.some(Boolean));
  assert.equal(e.call('editSong',[[['bpm'],60]]),true);
  e.render(.3);
  const st=e.status();
  assert.equal(st.mix.insertNow[0]?.[55],2);
  assert.deepEqual(st.mix.loopPictures[0][4],ring);
  assert.match(st.left.find((/** @type {{what:string}} */ x)=>x.what==='LOOPLAB').say,/memory.*longer.*takes.*safe/i);
});
test('opening the same slot starts empty and releases spare pages',async()=>{
  const e=await engine(session(60));
  e.call('play');
  e.render(.7);
  assert.equal(e.status().mix.insertNow[0][55],2);
  const used=e.used();
  assert.equal(e.call('setSong',JSON.stringify(session()),true),true);
  e.call('play');
  e.render(.04);
  const state=e.status().mix.insertNow[0][55];
  assert.ok(state===1 || state===5,'old take playing in new song: '+state);
  assert.ok(e.used()<used-40*mb);
});
test('pan lane leaves all four levels above unity intact',async()=>{
  const s=session(),t=s.tracks[3];
  const levels=[150,141,132,123];
  levels.forEach((v,i)=>t.inserts[0].p[12*i+5]=v);
  for(const p of t.patterns) if(p) p.lanes=[{dst:'INSERT 1 P49',vals:Array(128).fill(0)}];
  const e=await engine(s);
  e.call('play');
  e.render(.1);
  const row=e.status().mix.insertNow[0];
  assert.equal(row[51],-100);
  assert.deepEqual(levels.map((_,i)=>row[8+12*i]),levels);
});
