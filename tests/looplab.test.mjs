// Two independent local inserts in the shipped engine, using River's Pad and Texture.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {engine,level,M,ui} from './fourth-kit.mjs';
import {song,held} from '../tools/turns.mjs';
assert.ok(M && typeof M==='object' && 'insert' in M && typeof M.insert==='function');
const source = JSON.parse(readFileSync(ui('songs/river.json'),'utf8'));
async function run(/** @type {number|null} */ mix, on = 1, tracks = [3,4]) {
  const s = structuredClone(source);
  if (mix != null) for (const t of tracks) {
    const x = M.insert({type:'LOOPLAB',mix,on});
    x.p.splice(0,3,1,t === 3 ? 4 : 8,t === 3 ? 2 : 4);
    s.tracks[t].inserts.push(x);
  }
  const e = await engine(s);
  e.call('play');
  const audio = e.render(4);
  assert(Number.isFinite(level(audio)));
  const loops = e.status().mix.insertNow.filter((/** @type {number[]} */ r)=>r.length===71);
  assert.deepEqual(loops.map((/** @type {number[]} */ r)=>r[0]), mix == null || !on ? [] : tracks);
  for (const picture of e.status().mix.loopPictures) {
    assert.equal(picture[4].length,192);
    assert.ok(picture[4].some(Boolean));
  }
  for (const row of loops) {
    assert.equal(row[55],2);
    assert(row[57]>0 && row[58]>0, 'the insert has a non-silent copy');
  }
  if (loops.length === 2) assert(loops[0][57] > loops[1][57]);
  return audio;
}
const clean = await run(null);
const delta = (a,b) => level(Object.fromEntries(['L','R'].map(ch=>[ch,a[ch].map((x,i)=>x-b[ch][i])])));
for (const [mix,on,tracks] of [[0,1],[100,0],[100,1,[3]],[100,1,[4]],[100,1]]) {
  const out = await run(mix,on,tracks);
  const diff = delta(out,clean);
  console.log('Tracks',tracks || [3,4], 'wet',mix,'on',on,'difference from clean (dB)',diff.toFixed(2));
  assert(Number.isFinite(diff));
  if (!mix || !on) assert.deepEqual(out,clean);
  else assert(diff > -90);
}

// An edit during playback must make room without a status poll or a second publish.
const live = await engine(source);
live.call('play');
live.render(.2);
for (const t of [3,4]) {
  const slot = M.insert({type:'LOOPLAB'});
  assert.equal(live.call('editSong',[[['tracks',t,'inserts'],[slot]]]),true);
  live.render(.1);
  const status = live.status();
  assert(!status.left?.some(l=>l.what==='LOOPLAB'));
  assert(status.mix.insertNow.some(r=>r[0]===t && r.length===71));
  console.log('Live insert',source.tracks[t].name,'engine heap (MB)',status.grown);
}

// A live tempo edit must reserve the longer pages before arming.
{
  const s=structuredClone(source),x=M.insert({type:'LOOPLAB'});
  x.p[1]=64;
  s.bpm=120;
  s.tracks[3].inserts=[x];
  const e=await engine(s);
  assert.equal(e.call('setValues',[[['bpm'],60]]),true);
  const set=(/** @type {number} */ k,/** @type {number} */ v)=>
    assert.equal(e.call('setValues',[[['tracks',3,'inserts',0,'p',k],v]]),true);
  set(0,1);
  set(48,-68);
  e.call('play');
  e.render(8);
  const mid=e.status().mix;
  assert.equal(mid.insertNow[0][51],-68);
  assert.deepEqual(mid.insertNow[0].slice(55,57),[1,500]);
  const ring=mid.loopPictures[0][4];
  assert.ok(ring.slice(0,96).some(Boolean) && !ring.slice(96).some(Boolean));
  e.render(8.1);
  const end=e.status().mix;
  assert.equal(end.insertNow[0][55],2);
  assert.ok(end.loopPictures[0][3]>mid.loopPictures[0][3]);
  e.render(.2);
  assert.deepEqual(e.status().mix.loopPictures,end.loopPictures);
  console.log('64 steps at 60 BPM, stable clean copy and signed live pan');
}
{
  const s=song({patch:held('tone',{lfo:[{rate:64,shape:0,depth:100}],mod:[{src:2,dst:'INSERT 1 P50',amt:45}]})}),t=s.tracks[0],x=M.insert({type:'LOOPLAB'});
  assert.ok(t?.patterns[0]);
  Object.assign(t,{inserts:[x]});
  Object.assign(t.patterns[0],{lanes:[{dst:'INSERT 1 P49',vals:Array(128).fill(0)}]});
  const e=await engine(s);
  e.call('play');
  const values=new Set();
  for(let i=0;i<10;i++) {
    e.render(.04);
    const row=e.status().mix.insertNow[0];
    assert.equal(row[51],-100);
    values.add(row[52]);
  }
  assert.ok(values.size>1);
  console.log('Pan responds to a pattern lane and LFO');
}
