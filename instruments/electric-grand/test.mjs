import assert from 'node:assert/strict';
import test from 'node:test';
import { drawn, T, outside } from '../../tests/table/drawn.mjs';
import { readParts, assemble } from '../../tools/instrument.mjs';

test('both catches slide together, clear of the joint', () => {
  const kind='electric-grand';
  const slides=LATCH=>drawn(kind,{set:{LATCH}}).filter(q=>q.colour==='blue');
  const closed=slides(0), open=slides(100);
  assert.equal(open.length,2);
  const solids=T.solidsOf({kind,set:{LATCH:100}});
  for(const [i,m] of open.entries()){
    assert(Math.abs(m.points[0][1]-closed[i].points[0][1]+4)<.001);
    assert(m.points.every(p=>solids.some(q=>outside(q,p)<.001)));
  }
});

test('73 keys strike fifteen single strings and 58 pairs', () => {
  const spec=assemble(readParts('electric-grand'));
  assert.equal(spec.voices.length,73);
  for(const [i,v] of spec.voices.entries()){
    const wires=spec.draw.filter(q=>q.line && q.motion?.channel===v.channel);
    assert.equal(wires.length,i<15?1:2);
  }
});
