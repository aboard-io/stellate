import test from 'node:test';
import assert from 'node:assert/strict';
import { start, table, same } from '../../tests/table/harness.mjs';
import { drawn, T, outside } from '../../tests/table/drawn.mjs';

test('the cap travels past the rim and comes home', () => {
  const kind='muted-trumpet';
  const cap = PULL => drawn(kind,{set:{PULL}}).find(q=>q.colour==='blue').points;
  const a=cap(0), b=cap(100);
  assert(Math.abs(b[0][0]-a[0][0]-10.5)<.001);
  const solids=T.solidsOf({kind,set:{PULL:100}});
  assert(b.every(p=>solids.some(q=>outside(q,p)<.001)));
  assert.deepEqual(cap(0),a);
});

test('only drawing the mute clear selects the open bell', async () => {
  async function play(PULL) {
    const e=await start(table([['muted-trumpet',0,0,{PULL}]]),{note:64});
    return e.render(.28);
  }
  const seated=await play(0), partly=await play(30), clear=await play(100);
  same(seated,partly);
  assert(clear.L.some((v,i)=>Math.abs(v-seated.L[i])>.00001));
});

test('throwing the horn releases pieces from the stand', async () => {
  const song=table([['muted-trumpet',400]],[],{bars:8,flings:[[0,100,0,0,300,0,0,0]]});
  const e=await start(song);
  e.render(2);
  assert(e.status().tabletop.bodies.some(b=>b[1]===0 && b[14]>0));
  assert.equal(e.call('tabletopWorn',0,0,0)[0],T.WORN.indexOf('joint'));
});
