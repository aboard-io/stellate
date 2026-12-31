// Exercise the same length change on a slide, open pipe or stopped pipe.
import assert from 'node:assert/strict';
import { drawing, part, playNote } from '../../tests/instruments/fixture.mjs';
import { assemble,readParts,performance,parseParts } from '../../tools/instrument.mjs';
import { SR } from '../../tests/table/harness.mjs';

const sound = async (/** @type {object} */ spec) => (await playNote(spec, 64, .32)).L;

// Find the sustained period around E4. One sample of lag is about 12 cents.
function period(/** @type {Float32Array} */ samples) {
  let lag=0, best=0;
  for (let n=Math.round(SR/380);n<SR/280;n++) {
    let energy=0, dot=0;
    for (let i=Math.round(.15*SR);i<samples.length;i++) {
      const x=samples[i], y=samples[i-n];
      assert(x !== undefined && y !== undefined);
      energy+=x*x+y*y;
      dot+=2*x*y;
    }
    if (dot/energy>best) { best=dot/energy; lag=n; }
  }
  assert(best>.9);
  return lag;
}

/** @param {string} id @param {(p:Parameters<typeof part>[0], factor:number)=>void} extend */
export async function longerPipe(id,extend=(p,factor)=>{part(p, 'bore').length*=factor;}) {
  const p=readParts(id), stock=assemble(p);
  extend(p,2**(1/12));
  const longer=assemble(p);
  assert(longer.grams>stock.grams);
  assert(Math.abs(performance(longer,64).patch.ops[0].fine+100)<1e-7);
  const a=await sound(stock), b=await sound(longer);
  assert(b.every(Number.isFinite));
  const cents=1200*Math.log2(period(a)/period(b));
  assert(Math.abs(cents+100)<15,id+' moved '+cents+' cents');
  assert(drawing(stock).filter(q=>q.motion).every(q=>q.colour==='blue'));
  const metal=assemble(parseParts('use '+id+'\nset bore of=copper'));
  assert(metal.grams>stock.grams);
  const control=stock.type==='BRASS'?'damp':'pos';
  assert.notEqual(performance(metal,64).patch.ops[0][control],performance(stock,64).patch.ops[0][control]);
  return { stock,longer };
}
