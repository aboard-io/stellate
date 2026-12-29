// The same -20 LUFS, four-second clips as the start check. Use the dry
// calibration for true peak too, removing the test song's master attenuation.
import assert from 'node:assert/strict';
import {source,preset} from '../tools/labs-audio.mjs';
await import('../ui/kit/fx-labs.js');
const {S88:M,S88FxFace:F,S88App:A}=window;
// An optional list of Lab IDs scopes the same audio checks to changed banks.
const types=['FUZZLAB','FILTERLAB','LIMITLAB','FREQLAB','DELAYLAB','VERBLAB','MODLAB','PITCHLAB','BEATLAB','LOOPLAB'];
const only=process.argv.slice(2);
for (const id of only) assert(types.includes(id), 'Unknown bank ' + id);
const clips=await Promise.all([0,1,2].map(i=>source(i)));
for(const type of only.length ? only : types) {
  const x=M.insert({type}), sheet=F.sheetOf(x,M.song), bank=[];
  const loop=type==='LOOPLAB', fuzz=type==='FUZZLAB';
  // Looplab palettes leave the transport alone. Record a different phrase
  // length on each deck so all four play back before the excerpt ends.
  // Coprime odd lengths keep copies of the same attack from lining up.
  if (loop) for(const [i,steps] of [4,7,11,16].entries()) x.p.splice(i*12,2,1,steps);
  const sounds=loop ? window.S88Labs.library({x:()=>x,full:()=>x.p.slice()})
    .filter(q=>q.p && !q.owner).map(q=>({name:q.label,unit:{...x,p:q.p}}))
    : sheet.presets.map(({name})=>({name,unit:preset(type,name)}));
  let worst=0, top=-Infinity;
  for(const {name,unit} of sounds) {
    if (!loop && !fuzz) assert.equal(unit.p[sheet.lab.matrix-2],0,name);
    const results=clips.map(render=>{
      const {level,y}=render(unit,true);
      const meter=A.referenceMath.meter(48000);
      meter.push(...y);
      const {truePeak,lufsI}=meter.finish();
      const peak=truePeak+level-lufsI;
      assert.ok(truePeak!=null && peak<0,name+' '+peak+' dBTP');
      if (fuzz) worst=Math.max(worst,Math.abs(level+20));
      top=Math.max(top,peak);
      // A common gain cannot distinguish presets. Compare level-matched
      // output on all three excerpts, including both stereo channels.
      const amp=10**(-lufsI/20);
      return {level,peak,audio:y.map(ch=>ch.map(v=>v*amp))};
    });
    console.log(name,...results.map(q=>(q.level+20).toFixed(2)), Math.max(...results.map(q=>q.peak)).toFixed(2),'dBTP');
    bank.push({name,results});
  }
  let closest=Infinity,pair;
  for(const [i,a] of bank.entries()) for(const b of bank.slice(0,i)) {
    // A compressor can differ only on attacks, a step effect only on one
    // subdivision. Compare active 50 ms windows for those banks, keeping
    // the same gain for the entire clip and ignoring quiet tails.
    const transient=type==='LIMITLAB' || type==='BEATLAB';
    let energy=0,diff=0,local=0;
    for(const [j,r] of a.results.entries()) for(const [c,x] of r.audio.entries()) {
      const y=b.results[j].audio[c];
      const span=transient ? 2400 : x.length;
      for(let start=0;start<x.length;start+=span) {
        let e=0,d=0;
        for(let k=start;k<start+span;k+=8) {
          e+=(x[k]*x[k]+y[k]*y[k])/2;
          d+=(x[k]-y[k])**2;
        }
        energy+=e;
        diff+=d;
        if (transient && e>span/8*.1) local=Math.max(local,d/e);
      }
    }
    const residual=10*Math.log10(Math.max(diff/energy,local));
    if (residual<=-22) console.warn(type, a.name, b.name, residual, "dB residual");
    if (residual<closest) { closest=residual; pair=[a.name,b.name]; }
  }
  console.log(type,{worst,top,closest,pair});
  assert.ok(bank.length>=12 && worst<=1 && closest>-22);
}
