import test from 'node:test';
import assert from 'node:assert/strict';
import { carved } from '../../parts/plucked/carve.mjs';
import { geometry, crosses, gap } from './clearance.mjs';

// A closed, consistently oriented shell has two opposite uses of every
// edge. This also catches missing caps or a seam at either cutaway.
function closed({ v, i }) {
  const edges = new Map();
  for (let f = 0; f < i.length; f += 3) {
    for (let k = 0; k < 3; k++) {
      const a = i[f+k], b = i[f+(k+1)%3];
      assert.notEqual(a, b);
      const key = a < b ? [a,b].join() : [b,a].join();
      const uses = edges.get(key) || [];
      uses.push(a < b ? 1 : -1);
      edges.set(key, uses);
    }
  }
  assert(v.every(Number.isFinite));
  for (const [edge,uses] of edges) assert(uses.length === 2 && uses[0] === -uses[1], edge);
}

for (const id of ['electric-guitar','overdriven-guitar','finger-bass','fretless-bass','shamisen']) {
  test(id + ' has a closed shell seated on its support', () => {
    const { s, pose } = geometry(id);
    const shell = s.draw.find(q => !q.holder && q.piece === -1 && q.outline);
    for (const fine of [false,true]) closed(carved(shell, fine));
    const meshes = pose();
    const body = meshes.find(m => m.q === shell);
    const support = meshes.filter(m => m.q.holder);
    assert(support.some(m => gap(m, body, .15) < .1));
    assert(!support.some(m => crosses(m, body)));
    if (id === 'shamisen') return;
    const bass = id.endsWith('bass');
    const strings = s.draw.filter(q => q.line && q.motion);
    const [nut,bridge] = strings[0].line;
    assert(Math.abs(bridge[0] - nut[0] - (bass ? 86 : 65)) < .5);
    assert(Math.abs(shell.thickness - 4.5) < .15);
    const reach = side => shell.at[0] + Math.min(...shell.outline.filter(([,z]) => side*z > 5).map(([x]) => x));
    assert(reach(1) < reach(-1));
    if (bass) assert(Math.abs(reach(1) - (nut[0]+bridge[0])/2) < 2);
    const posts = s.draw.filter(q => q.axis === 'z' && q.of === 'chrome' && !q.holder);
    assert.equal(posts.length, bass ? 4 : 6);
    assert(posts.every(p => p.at[2] > 0));
    assert(s.draw.some(q => q.axis === 'y' && q.of === 'chrome' && q.at[2] < -5 && q.at[0] > bridge[0]));
  });
}
