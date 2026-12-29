import test from 'node:test';
import assert from 'node:assert/strict';
import { longerPipe } from '../../parts/windkeys/remix.mjs';
import { performance } from '../../tools/instrument.mjs';

test('pan-pipes drops a semitone with a longer path', async () => {
  const { stock,longer } = await longerPipe('pan-pipes');
  assert.equal(performance(longer,66).patch.ops[0].fine,0);
  const pipes=stock.draw.filter(q=>q.of==='cane' && q.rings);
  assert.equal(pipes.length,15);
  const length=p=>Math.max(...p.rings.map(([,h])=>h));
  for (const [i,p] of pipes.entries()) {
    assert.equal(stock.frame(65+i,1)[1],p.at[0]);
    assert(Math.abs(1200*Math.log2(length(pipes[0])/length(p))-100*i)<.1);
  }
});
