// Compare the wet path alone. A parallel dry blend or a second soft clip
// would change the envelope even with a perfectly constant gain.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {preset} from '../tools/labs-audio.mjs';
import offline from '../tools/spl-engine.js';
const X=createRequire(import.meta.url)('../ui/kit/fx-measure.js');
const sr=44100, e=await offline(sr);
const sine=t=>Math.sin(2*Math.PI*t);
const signals={
  bass:t=>.55*Math.exp(-1.5*t)*sine(65*t),
  kick:t=>.04*(sine(220*t)+sine(330*t))+.62*Math.exp(-16*(t%.75))*sine(60*t),
  rise:t=>.055*10**(t/3)*sine(330*t)
};
const energy=x=>x.reduce((s,v)=>s+v*v,0);
let worst=0;
for(const [type,name] of [['FUZZLAB','Warm the take'],['FILTERLAB','Open sweep']]) {
  const x=preset(type,name), even=window.S88.LABS[type].matrix-2;
  x.mix=100;
  x.p[even-1]=0;
  X.measure(e,x);
  for(const [label,signal] of Object.entries(signals)) {
    const [off,on]=[0,100].map(v=>{
      x.p[even]=v;
      return e.bench.play(x,120,{},label,i=>signal(i/sr),3).L.subarray(sr*.05,3*sr);
    });
    const match=energy(on)/energy(off);
    if (type==='FUZZLAB') assert.ok(match<.5,'Even should tame this drive');
    else assert.ok(Math.abs(1-match)<.0001,'no makeup at zero drive');
    let error=0;
    for(let i=0;i<off.length;i+=sr/20) {
      const band=x=>energy(x.subarray(i,i+sr/20));
      error=Math.max(error,Math.abs(10*Math.log10(band(on)/band(off)/match)));
    }
    console.log(type,label,'gain', (10*Math.log10(match)).toFixed(3),'worst dB',error.toFixed(4));
    worst=Math.max(worst,error);
  }
}
assert.ok(worst<=.5);
