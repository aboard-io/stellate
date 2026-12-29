// Exercise the same length change on a slide, open pipe or stopped pipe.
import assert from 'node:assert/strict';
import { assemble,readParts,performance,parseParts } from '../../tools/instrument.mjs';
import { engine,SR } from '../../tests/table/harness.mjs';

async function sound(spec) {
  const e=await engine(17);
  const { patch }=performance(spec,64);
  e.call('setSong',JSON.stringify({ tracks:[{ patch,midiCh:1,sends:[0,0,0],mode:1 }] }));
  e.midi(0x90,64,96);
  return e.render(.32).L;
}

// Find the sustained period around E4. One sample of lag is about 12 cents.
function period(samples) {
  let lag=0, best=0;
  for (let n=Math.round(SR/380);n<SR/280;n++) {
    let energy=0, dot=0;
    for (let i=Math.round(.15*SR);i<samples.length;i++) {
      const x=samples[i], y=samples[i-n];
      energy+=x*x+y*y;
      dot+=2*x*y;
    }
    if (dot/energy>best) { best=dot/energy; lag=n; }
  }
  assert(best>.9);
  return lag;
}

export async function longerPipe(id,extend=(p,factor)=>{p.bore.length*=factor;}) {
  const p=readParts(id), stock=assemble(p);
  extend(p,2**(1/12));
  const longer=assemble(p);
  assert(longer.grams>stock.grams);
  assert(Math.abs(performance(longer,64).patch.ops[0].fine+100)<1e-7);
  const a=await sound(stock), b=await sound(longer);
  assert(b.every(Number.isFinite));
  const cents=1200*Math.log2(period(a)/period(b));
  assert(Math.abs(cents+100)<15,id+' moved '+cents+' cents');
  assert(stock.draw.filter(q=>q.motion).every(q=>q.colour==='blue'));
  const metal=assemble(parseParts('use '+id+'\nset bore of=copper'));
  assert(metal.grams>stock.grams);
  const control=stock.type==='BRASS'?'damp':'pos';
  assert.notEqual(performance(metal,64).patch.ops[0][control],performance(stock,64).patch.ops[0][control]);
  return { stock,longer };
}
