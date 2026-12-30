// Save a single stereo SFZ zone in both portable formats. Legacy maps
// using separate sample indices for the two sides are in sfz.test.mjs.
import assert from 'node:assert/strict';
import headless from './headless.js';
/** @param {unknown} v @returns {v is HeadlessModel} */
function isModel(v) { return typeof v === 'object' && v !== null && 'putStereo' in v && 'sampleZone' in v; }
/** @param {unknown} v @returns {v is HeadlessSampleRecord} */
function isSampleRecord(v) { return typeof v === 'object' && v !== null && 'pcm' in v; }
const H=headless.boot();await H.ready;
const rawM=Reflect.get(H,'M');
assert.ok(isModel(rawM));
const M=rawM, L=H.L;
H.replyOverride=(cmd,args)=>['sampleZone','sampleFit','sampleGc','importWav'].includes(cmd)?H.eng(cmd,args):undefined;
const frames=65539;
const id=await M.putStereo(frames,44100,'Pair',true,(at,n)=>
  Int16Array.from({length:2*n},(_,i)=>Math.round(28000*Math.sin((2*at+i)*.101))));
assert(await M.sampleZone(id,{group:'PAIR',sfz:1,root:67,lo:33,hi:88,rr:2,loop:[100,frames-10]}));
H.write(s=>{const tr0=s.tracks[0]; if(tr0?.patch) tr0.patch.sampler={regions:[{sample:id}]};});
const beforeRaw=await M.call('getSample',id);
assert.ok(isSampleRecord(beforeRaw) && typeof beforeRaw.right==='string');
const before=beforeRaw, beforeRight=beforeRaw.right;
assert.equal(Buffer.from(beforeRight,'base64').length,frames*2);
/** @param {HeadlessSong} song */
async function verify(song) {
  const region=song.tracks[0]?.patch?.sampler?.regions[0];
  assert.ok(region);
  const index=region.sample;
  assert(index>id);
  const after=await M.call('getSample',index);
  assert.ok(isSampleRecord(after));
  assert.equal(before.pcm,after.pcm);
  assert.equal(before.right,after.right);
  return after;
}
const restored=await verify(await L.songFromPNG(await L.songPNG('Pair')));
for(const key of /** @type {const} */ (['group','cat','root','lo','hi','rr','loop','loopEnd'])) assert.equal(restored[key],before[key],key);
await verify(await L.songFromLink(L.linkSong(M.song)));
console.log('Stereo SFZ through PNG and song link:',frames,'frames per channel');
