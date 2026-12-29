import assert from 'node:assert/strict';
import test from 'node:test';
import { assemble, readParts, reference } from '../../tools/instrument.mjs';

test('air volumes give a chromatic row, and the jet travels from rim to rim', () => {
  const parts=readParts('blown-bottle');
  const air=reference(parts), spec=assemble(parts);
  for(const [i,v] of air.entries()){
    assert(Math.abs(6*Math.log2(air[0]/v)-i)<.0001);
    assert(Math.abs(spec.frame(55+i,1).at(-1)-(2*i/11-1))<.00001);
  }
  parts.bottles0.fill+=10;
  const topped=assemble(parts);
  assert(Math.abs(topped.grams-spec.grams-10)<.001);
  assert(topped.voices[0].ratio>1);
  assert(topped.voices.slice(1).every(v=>v.ratio===1));
});
