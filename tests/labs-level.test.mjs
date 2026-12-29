// The same -20 LUFS, four-second clips as the start check. Use the dry
// calibration for true peak too, removing the test song's master attenuation.
import assert from 'node:assert/strict';
import {source,preset} from '../tools/labs-audio.mjs';
const {S88:M,S88FxFace:F,S88App:A}=window;
// An optional list of Lab IDs scopes the same audio checks to changed banks.
const types=['FUZZLAB','FILTERLAB','FREQLAB','DELAYLAB','VERBLAB','MODLAB'];
const only=process.argv.slice(2);
for (const id of only) assert(types.includes(id), 'Unknown bank ' + id);
const clips=await Promise.all([0,1,2].map(i=>source(i)));
for(const type of only.length ? only : types) {
  const sheet=F.sheetOf(M.insert({type}),M.song), bank=[];
  let worst=0, top=-Infinity;
  for(const {name} of sheet.presets) {
    const unit=preset(type,name), filter=type!=='FUZZLAB';
    if (filter) assert.equal(unit.p[sheet.lab.matrix-2],0,name);
    const results=clips.map(render=>{
      const {level,y}=render(unit,true);
      const meter=A.referenceMath.meter(48000);
      meter.push(...y);
      const {truePeak,lufsI}=meter.finish();
      const peak=truePeak+level-lufsI;
      assert.ok(truePeak!=null && peak<0,name+' '+peak+' dBTP');
      if (!filter) worst=Math.max(worst,Math.abs(level+20));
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
    let energy=0,diff=0;
    for(const [j,r] of a.results.entries()) for(const [c,x] of r.audio.entries()) {
      const y=b.results[j].audio[c];
      for(let k=0;k<x.length;k+=8) {
        energy+=(x[k]*x[k]+y[k]*y[k])/2;
        diff+=(x[k]-y[k])**2;
      }
    }
    const residual=10*Math.log10(diff/energy);
    if (residual<=-22) console.warn(type, a.name, b.name, residual, "dB residual");
    if (residual<closest) { closest=residual; pair=[a.name,b.name]; }
  }
  console.log(type,{worst,top,closest,pair});
  assert.ok(bank.length>=12 && worst<=1 && closest>-22);
}
