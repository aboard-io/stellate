import assert from 'node:assert/strict';
import test from 'node:test';
import { geometry, crosses, gap } from '../../tests/instruments/clearance.mjs';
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
    const wires=spec.draw.filter(q=>q.of==='springSteel' && q.line && q.motion?.channel===v.channel);
    assert.equal(wires.length,i<15?1:2);
  }
});

test('the action clears the bridge, neighboring stickers and casework', () => {
  const {pose}=geometry('electric-grand');
  for (const force of [0,.5,1]) {
    const ms=pose({more:Array(73).fill(force)});
    const bridge=ms.find(m=>m.q.of==='maple' && m.q.size?.[0]>100);
    const shanks=ms.filter(m=>m.q.of==='beech' && m.q.rod);
    const links=ms.filter(m=>m.q.of==='maple' && m.q.motion);
    assert.equal(shanks.length,73);
    assert.equal(links.length,146);
    for (const m of shanks) assert(gap(m,bridge,.2)>.1);
    for (const m of links) for (const n of links)
      if (m.q.motion.channel!==n.q.motion.channel) assert(!crosses(m,n));
    for (const m of ms.filter(m=>m.q.of==='beech' && m.q.size))
      for (const n of ms) if (n.i!==m.i) assert(!crosses(m,n),m.i+' / '+n.i);
  }
});
