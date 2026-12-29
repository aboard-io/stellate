import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {preset} from '../tools/labs-audio.mjs';
import {song,held} from '../tools/turns.mjs';
import offline from '../tools/spl-engine.js';

const {S88:M,S88FxFace:F}=window;
const type='PITCHLAB';
const bank=F.sheetOf(M.insert({type}),M.song).presets.map(p=>preset(type,p.name));
assert.equal(bank.length, M.LABS[type].presets.length);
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
const patch=patches.find(x=>x.name==='Contralto, sung').patch;
patch.ops[0].fine=-23;
const notes=[57,60,62,64,67,64,62,60].map((n,i)=>({
  n,s:[0,6,10,12,18,22,24,28][i],l:[5,3,2,6,3,2,4,3][i],v:88+i%3*8
}));
const trio=await offline(48000);
// Exercise both sides of the chord, including the discarded stack.
const stack=preset(type,'Third above');
Object.assign(stack.p,{22:0,27:22,28:29.17,35:17});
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

// A single A, with room after it to hear the returns and the chord.
async function example(name,steps=8) {
  const x=preset(type,name);
  const patch=held('tone');
  patch.ops[0].hz=220;
  Object.assign(patch.ops[0],{pan:0,level:35,env:{a:3,d:0,s:100,r:12}});
  patch.ops[1]={type:'OFF'};
  const track={patch,inserts:[x],
    patterns:[{name:'A',len:32,notes:[{n:57,s:0,l:steps,v:100}]}]};
  const engine=await offline(48000);
  assert.ok(engine.call('setSong',JSON.stringify(song(track))));
  engine.call('transport',{mode:'SONG'});
  engine.call('play');
  const pair=[new Float32Array(57600),new Float32Array(57600)];
  for(let i=0;i<pair[0].length;i+=128)
    engine.process(128).forEach((v,c)=>pair[c].set(v,i));
  engine.free();
  return pair;
}
function amplitude(x,hz,start,duration=.09) {
  let a=0,b=0;
  for(let i=0;i<duration*48000;i++) {
    const t=i*2*Math.PI*hz/48000,y=x[Math.round(start*48000)+i];
    a+=y*Math.cos(t);
    b+=y*Math.sin(t);
  }
  return Math.hypot(a,b)*2/(duration*48000);
}
const [returns]=await example('Double return',1);
const [strings]=await example('Ringing strings',1);
const [left,right]=await example('Third above');
const [low]=await example('Giant');
const [l,r]=await example('Breathing choir');
const side=l.map((v,i)=>v-r[i]);
const attack=amplitude(returns,220,.025);
assert.ok(attack>.01);
assert.ok(amplitude(returns,294,.27)>attack*.4,'first fifth');
assert.ok(amplitude(returns,392,.52)>attack*.2,'second fifth');
assert.ok(amplitude(strings,220,.6)>amplitude(strings,220,.025)*.2,'string faded early');
const lead=amplitude(right,220,.6);
assert.ok(lead>.01 && amplitude(right,261.6,.6)>lead*.5,'quiet harmony');
assert.ok(amplitude(left,261.6,.6)<amplitude(right,261.6,.6)*.6,'narrow harmony');
assert.ok(amplitude(low,110,.6)>attack*.5,'missing lower octave');
assert.ok(amplitude(side,220,.6)>attack*.3,'choir collapsed');
