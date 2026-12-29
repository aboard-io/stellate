// Save a single stereo SFZ zone in both portable formats. Legacy maps
// using separate sample indices for the two sides are in sfz.test.mjs.
import assert from 'node:assert/strict';
import headless from './headless.js';
const H=headless.boot();await H.ready;
const {M,L}=H;
H.replyOverride=(cmd,args)=>['sampleZone','sampleFit','sampleGc','importWav'].includes(cmd)?H.eng(cmd,args):undefined;
const frames=65539;
const id=await M.putStereo(frames,44100,'Pair',true,(at,n)=>
  Int16Array.from({length:2*n},(_,i)=>Math.round(28000*Math.sin((2*at+i)*.101))));
assert(await M.sampleZone(id,{group:'PAIR',sfz:1,root:67,lo:33,hi:88,rr:2,loop:[100,frames-10]}));
H.write(s=>{s.tracks[0].patch.sampler={regions:[{sample:id}]};});
const before=await M.call('getSample',id);
assert.equal(Buffer.from(before.right,'base64').length,frames*2);
async function verify(song) {
  const index=song.tracks[0].patch.sampler.regions[0].sample;
  assert(index>id);
  const after=await M.call('getSample',index);
  assert.equal(before.pcm,after.pcm);
  assert.equal(before.right,after.right);
  return after;
}
const restored=await verify(await L.songFromPNG(await L.songPNG('Pair')));
for(const key of ['group','cat','root','lo','hi','rr','loop','loopEnd']) assert.equal(restored[key],before[key],key);
await verify(await L.songFromLink(L.linkSong(M.song)));
console.log('Stereo SFZ through PNG and song link:',frames,'frames per channel');
