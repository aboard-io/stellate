import test from 'node:test';
import assert from 'node:assert/strict';
import { assembleRoom, assemble, readParts, parseParts } from '../../tools/instrument.mjs';
import { load } from '../../tools/table-things.mjs';
import { drawn, T, Throw } from '../table/drawn.mjs';
import { start, table } from '../table/harness.mjs';

test('Room chooses by construction and permits an inherited fit to opt out or change posture', () => {
  for (const name of ['marimba','celesta','open-piano','jazz-kick','room-kick'])
    assert.equal(assembleRoom(readParts(name)).stand,undefined,name);
  for (const id of ['cello','guitar','clarinet','saxophone','trombone'])
    assert.equal(load(id).instrument,undefined,id);
  assert.equal(assembleRoom(readParts('clarinet')).stand.type,'reed');
  const build = choice => assembleRoom(parseParts('use violin\nholder '+choice));
  assert.equal(build('none').stand,undefined);
  assert.equal(build('lap').stand.pose.roll,Math.PI/2);
  assert.throws(() => build('unknown'));
  const p = readParts('flute'), before = assembleRoom(p);
  p.bore.length += .1;
  const after = assembleRoom(p);
  assert(after.stand.span[0] > before.stand.span[0]+9);
  assert(after.grams > before.grams);
});

test('mounted members balance over a grounded foot and keep every voice and moving part', () => {
  for (const k of T.THINGS.filter(k => k.holder)) {
    const { instrument:s } = load(k.id), raw = assemble(readParts(k.id));
    assert.deepEqual(s.voices,raw.voices,k.id);
    assert.deepEqual(s.tables,raw.tables,k.id);
    assert.deepEqual(s.ratios,raw.ratios,k.id);
    assert.equal(Math.round(s.masses.reduce((a,b) => a+b)),k.grams,k.id);
    const points = drawn(k.id).flatMap(q => q.points);
    assert(Math.abs(Math.min(...points.map(p => p[1]))) < .001,k.id);
    const feet = k.bodies.at(-1).slice(1).filter(q => q[3] === 0);
    const [x,z] = [1,2].map(i => k.solids.reduce((a,q,j) => a+q[i]*s.masses[j],0)/s.grams);
    const [,u,v,,r] = feet[0];
    if (k.holder.type === 'legs') {
      assert.equal(feet.length,3);
      assert(Math.hypot(x-u,z-v) > 0);
      for (const [i,a] of feet.entries()) {
        const b = feet[(i+1)%3];
        assert((b[1]-a[1])*(z-a[2]) > (b[2]-a[2])*(x-a[1]),k.id);
      }
    } else assert(Math.hypot(x-u,z-v) < r,k.id);
    const free = drawn(k.id,{ detached:i => i===1 });
    assert.equal(free.filter(p => /^near/.test(p.name)).length,s.draw.filter(q => !q.holder).length,k.id);
    assert(free.every(p => p.points.every(v => v[1]>0)),k.id);
  }
});

test('play leaves the mount upright, a brick frees it and a hard landing breaks the instrument', async () => {
  for (const id of ['flute','bassoon','violin','steel-guitar','trumpet','melodic-tom','closed-hat']) {
    const s = table([[id]]), e = await start(s,{ note:64 });
    e.render(.3);
    assert.equal(e.status().tabletop.damage[0][0],0,id);
    const { from,way } = Throw.aim(T,s,{ slot:0,what:'brick' });
    e.call('tabletopThrow',0,0,0,from,way,[1,-.3,0],[0,0,0,1],-1);
    e.render(2);
    const now = e.status().tabletop, rows = now.bodies.filter(b => b[1]===0);
    const parent = rows.find(b => b[2]<0), holder = rows.find(b => b[2]===1);
    assert(parent && holder,id);
    assert(Math.hypot(...parent.slice(3,6).map((v,i) => v-holder[3+i]))>1,id);
    if (id === 'flute') assert(Math.hypot(holder[6],holder[7])>.5);
    if (id === 'melodic-tom') {
      assert(now.damage[0][0]>=3);
      assert(rows.some(b => b[2]===0 && b[14]>0));
    }
  }
});
