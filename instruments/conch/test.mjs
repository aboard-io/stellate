import test from 'node:test';
import assert from 'node:assert/strict';
import { readParts } from '../../tools/instrument.mjs';
import { spiralMesh } from '../../parts/spiral/part.mjs';
import { geometry, gap, crosses } from '../../tests/instruments/clearance.mjs';

test('the lip, throat and back share a closed shell at both resolutions', () => {
  for (const fine of [true,false]) {
    const {v,groups} = spiralMesh(readParts('conch').shell,fine);
    const edges = new Set(), n = v.length/8;
    assert(v.every(Number.isFinite));
    for (let i=3;i<v.length;i+=8)
      assert(Math.abs(Math.hypot(v[i],v[i+1],v[i+2])-1)<1e-6);
    for (const g of groups) for (let i=0;i<g.length;i++) {
      const a=g[i], b=g[i%3===2 ? i-2 : i+1];
      assert(a!==b && a<n && b<n && !edges.has(a*n+b));
      edges.add(a*n+b);
    }
    assert(edges.size/3 <= (fine ? 6000 : 2000));
    assert.equal(n-edges.size/2+edges.size/3,2);
    for (const e of edges) assert(edges.has(e%n*n+Math.floor(e/n)));
  }
});

test('the conch bears on both saddles and clears the fixed microphone', () => {
  const { pose } = geometry('conch');
  for (const TURN of [0, 25, 50, 75, 100]) {
    const parts = pose({ set: { TURN } });
    const shell = parts.find(m => m.q.spiral && !m.q.group);
    const seats = parts.filter(m => m.q.of === 'cork');
    assert.equal(seats.length, 2);
    for (const seat of seats) {
      assert(gap(shell, seat, .1) < .001);
      assert(!crosses(shell, seat));
    }
    for (const face of parts.filter(m => m.q.spiral))
      for (const mic of parts.filter(m => !m.q.holder && m.q.piece === 2))
        assert(!crosses(face, mic));
  }
});
