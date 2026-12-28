import assert from 'node:assert/strict';
import {preset} from '../tools/labs-audio.mjs';
import {song,held} from '../tools/turns.mjs';
import offline from '../tools/spl-engine.js';

const {S88:M,S88FxFace:F}=window;
const type='PITCHLAB';
const bank=F.sheetOf(M.insert({type}),M.song).presets.map(p=>preset(type,p.name));
assert.equal(bank.length,14);
const defaults=bank[0].p;
assert.equal(defaults[1],55);
assert.ok(Math.abs(5*200**(defaults[2]/100)-160)<.1);
assert.equal(defaults[0],50);
assert.equal(defaults[3],50);

for(const sr of [44100,48000,96000]) {
  const e=await offline(sr);
  const load=x=>{
    assert.ok(e.call('setSong',JSON.stringify(song({patch:held('tone'),inserts:[x]}))));
    assert.deepEqual(e.status().left||[],[]);
  };
  try {
    // A carrier must never be audible on its own.
    for(const x of bank) {
      load(x);
      for(let i=0;i<65;i++) for(const a of e.process(128))
        assert.ok(a.every(v=>v===0),'sound on an idle input');
    }
    e.call('transport',{mode:'SONG'});
    e.call('locate',0);
    e.call('play');
    let prev=0,step=0;
    for(const [i,x] of bank.entries()) {
      load({...x,labRecall:i+1});
      let peak=0;
      for(let j=0,block=0;j<sr/4;block++) {
        const n=[1,37,96,128][block%4];
        const [a,b]=e.process(n);
        for(let k=0;k<n;k++) {
          peak=Math.max(peak,Math.abs(a[k]),Math.abs(b[k]));
          step=Math.max(step,Math.abs(a[k]-prev));
          prev=a[k];
        }
        j+=n;
      }
      assert.ok(peak>.0001 && peak<1, i+' peak '+peak);
      const delay=e.status().mix.pdc.tracks[0];
      assert.ok(Math.abs(delay-M.pitchDelay(x.p)*sr/1000)<=1, i+' delay '+delay);
    }
    console.log(sr,'largest step',step);
    assert.ok(step<.3);
  } finally { e.free(); }
}

// A held fifth has a 220 Hz fundamental. Raise only its A by 40 cents.
// Moving the exception to B must put A back without reloading the take.
const e=await offline(48000);
const tune=structuredClone(bank[0]);
Object.assign(tune.p,{2:0,213:45,214:100,215:70,216:100});
const play=()=>e.call('setSong',JSON.stringify(song({patch:held('tone'),inserts:[tune]})));
assert.ok(play());
e.call('transport',{mode:'SONG'});
e.call('play');
let last;
const stop=e.watch({t:0,slot:0},'pitch',d=>{
  for(let i=0;i<d.heard.length;i++) if(d.heard[i]) last=[d.heard[i],d.given[i]];
});
for(const key of [45,47]) {
  tune.p[213]=key;
  assert.ok(play());
  last=null;
  for(let i=0;i<150;i++) e.process(128);
  assert.ok(last);
  assert.ok(Math.abs(last[0]-57)<.05,last);
  assert.ok(Math.abs(last[1]-(key===45?57.4:57))<.05,last);
}
stop();
e.free();
