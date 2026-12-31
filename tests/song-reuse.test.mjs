// Opening a document starts a fresh performance. Even reloading the same
// title should be independent of the previous desk, clocks and voices.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import headless from './headless.js';
const H=headless.boot();await H.ready;
const rate=48000, frames=6*rate;
async function engine() {
  const e=await H.offlineEngine(rate);
  e.live();
  return e;
}
/** @param {OfflineEngine} e @param {string} name @param {number} [n] @param {number} [settle] @param {number | null} [rawTrack] */
function play(e,name,n=frames,settle=rate,rawTrack=null) {
  e.call('stop');
  const text=readFileSync('ui/songs/'+name+'.json','utf8');
  assert.equal(e.call('setSong',text,1),true,name);
  for(let k=0;k<settle;k+=128) e.process(128);
  if(rawTrack!=null) e.openStems(true);
  e.call('transport',{mode:'SONG',rec:false,metro:false});
  e.call('locate',{bar:0});
  e.call('play',0,false);
  const audio=new Float32Array(n*2);
  for(let k=0;k<n;k+=128) {
    const size=Math.min(n-k,128), master=e.process(size);
    const [l,r]=rawTrack==null?master:e.stem(rawTrack,size);
    audio.set(l,k);audio.set(r,n+k);
    if(!(k%4096)) e.idle();
  }
  assert.equal(e.status().left,undefined,name);
  return Buffer.from(audio.buffer);
}
const reuse=await engine(), length=44100*12;
for(let i=0;i<length;i+=65536) {
  const n=Math.min(length-i,65536);
  reuse.takePart({id:900001,data:new Float32Array(n*2),meta:{
    rate:44100,name:'Resident',more:+!!i,open:+(i+n<length)}});
}
for(const name of ['acid-jam','acid-line','band-acid-house','band-afrobeat','band-bossa','band-jazz','band-river-road','canon-at-the-well'])
  play(reuse,name,rate);
const reference=play(await engine(),'channel-88');
for(let i=0;i<2;i++) assert.ok(play(reuse,'channel-88').equals(reference),'announcer, effects and desk on open '+(i+1));
assert.ok(reuse.status().grown>64);
const silent=play(reuse,'init',rate);
assert.ok(silent.equals(play(await engine(),'init',rate)),'tail into an empty song');
console.log('CHANNEL 88 twice,',frames,'frames each, resident bytes',length*8,'heap MiB',reuse.status().grown);

// Start in the very next block. A second of silence masks a width glide
// or a delay tap left at its previous position.
play(reuse,'six-in-a-room',96037,0);
play(reuse,'canon-at-the-well',96037,0);
for(const name of ['band-river-road','acid-line']) {
  const n=rate+37;
  assert.ok(play(reuse,name,n,0).equals(play(await engine(),name,n,0)),name+' on immediate play');
}
// Request the guitar before the first block has adopted the new delay plan.
const guitar=(/** @type {OfflineEngine} */ e)=>play(e,'band-river-road',96037,0,2);
assert.ok(guitar(reuse).equals(guitar(await engine())),'raw stem opened immediately');
