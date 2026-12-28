// Two independent local inserts in the shipped engine, using River's Pad and Texture.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {engine,level,M,ui} from './fourth-kit.mjs';
const source = JSON.parse(readFileSync(ui('songs/river.json')));
async function run(mix, on = 1, tracks = [3,4]) {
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
  const loops = e.status().mix.insertNow.filter(r=>r.length===67);
  assert.deepEqual(loops.map(r=>r[0]), mix == null || !on ? [] : tracks);
  for (const row of loops) {
    assert.equal(row[51],2);
    assert(row[53]>0 && row[54]>0, 'the insert has a non-silent copy');
  }
  if (loops.length === 2) assert(loops[0][53] > loops[1][53]);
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
  assert(status.mix.insertNow.some(r=>r[0]===t && r.length===67));
  console.log('Live insert',source.tracks[t].name,'engine heap (MB)',status.grown);
}
