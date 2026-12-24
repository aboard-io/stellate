import assert from 'node:assert/strict';
import '../ui/new-school.js';
const { clock, patch, notes } = globalThis.S88NewSchool;
const song = {
  sections:[{scene:'rest',bars:1},{scene:'verse',bars:1,repeat:2}],
  scenes:[{id:'rest',pats:[-1]},{id:'verse',pats:[0]}],
  tracks:[{patterns:[{len:8,notes:[{s:2,n:64,l:3,v:127},{s:2,n:59,l:3,v:64}]}]}]
};
function draw(bar) {
  const p = {opacity:1,scale:100,rot:0,ry:0,glowBoost:0};
  patch(p,[{track:0,signal:'GATE',port:'GATE',amount:100},
    {track:0,signal:'PITCH',port:'TURN',amount:50},
    {track:0,signal:'VELOCITY',port:'SCALE',amount:80},
    {track:0,signal:'FALL',port:'SCAN',amount:100}],clock(song,bar));
  return p;
}
const hit = draw(1.125);
assert.equal(draw(.125).opacity,0);
assert.equal(hit.opacity,1);
assert.equal(hit.scale,180);
assert.equal(hit.rot,180*64/127);
assert.equal(hit.scan,1);
assert.equal(notes(song,0,1.125).length,2);
assert(draw(1.25).scan < hit.scan);
assert.equal(draw(1.3125).opacity,0);
for (const bar of [2.625,1.625,2.125,4.125]) assert.deepEqual(draw(bar),hit);
console.log('New School · rests, pitch, velocity, envelopes, repeats and seeking OK');
