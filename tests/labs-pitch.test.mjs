import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {preset} from '../tools/labs-audio.mjs';
import {song,held} from '../tools/turns.mjs';
import offline from '../tools/spl-engine.js';

const {S88:M,S88FxFace:F}=window;
const type='PITCHLAB';
const bank=F.sheetOf(M.insert({type}),M.song).presets.map(p=>preset(type,p.name));
assert.equal(bank.length,6);
await import('../ui/audition.js');
const preview=window.S88Audition.sung(bank[0]).tracks[0];
assert.equal(preview.inserts[0].type,type);
assert.equal(preview.patch.ops[0].type,'VOICE');
const phrase=preview.patterns[0].notes;
assert.deepEqual(phrase.map(n=>n.n),[57,60,64,62,60]);
assert.ok(phrase.every((n,i)=>n.w && (!i || phrase[i-1].s+phrase[i-1].l<n.s)));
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

// A rising line over A minor. Overlapping vowels at the jump from E
// to G used to suggest a note more than two octaves below the lead.
const patches=JSON.parse(readFileSync(new URL('../ui/presets/patches.json',import.meta.url)));
const patch=patches.find(x=>x.name==='Alto, sung').patch;
patch.ops[0].fine=-23;
const notes=[57,60,62,64,67,64,62,60].map((n,i)=>({
  n,s:[0,6,10,12,18,22,24,28][i],l:[5,3,2,6,3,2,4,3][i],v:88+i%3*8
}));
const trio=await offline(48000);
// Exercise both sides of the chord, including the discarded stack.
const stack=preset(type,'Third above');
Object.assign(stack.p,{27:22,28:29.17,35:17});
const take=song({patch,patterns:[{name:'Air',len:64,notes}],
                 inserts:[stack]});
assert.ok(trio.call('setSong',JSON.stringify(take)));
trio.call('transport',{mode:'SONG'});
trio.call('play');
const close=trio.watch({t:0,slot:0},'pitch',()=>{});
let heard=0,returned=false;
for(let i=0;i<1400;i++){
  trio.process(128);
  if(i%4) continue;
  const row=trio.status().mix.insertNow?.find(r=>!r[0] && !r[1]);
  if(!row || !row.at(-11)) continue;
  assert.ok(row.at(-11)>50,'false low note');
  // The overlap has a reliable short period again by 2.40 s,
  // allowing for the 55 ms lookahead at the meter.
  if(i>=912 && i<=920 && row.at(-11)>66) returned=true;
  if(i<960 || i>1250) continue;
  const chord=row.at(-12);
  assert.equal(chord,529);
  for(const note of row.slice(-9,-7)){
    const key=Math.round(note);
    assert.ok(note && (chord & 1<<(key%12)) && Math.abs(note-key)<.16,
              'harmony lost the chord at '+note);
  }
  heard++;
}
assert.ok(returned,'missed the G after two vowels overlapped');
assert.ok(heard>45);
close();
trio.free();
