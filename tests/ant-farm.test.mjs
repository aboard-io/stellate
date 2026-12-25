import test from 'node:test';
import assert from 'node:assert/strict';
import words from '../ui/lib/l10n/index.js';
globalThis.window = globalThis;
globalThis.S88L10n = words;
await import('../ui/ant-farm-art.js');
await import('../ui/ant-farm.js');

const { drawing } = S88AntArt;
const { describe, minutes, position } = S88AntFarm;
const pitch = n => String(n);
const r = {
  notes:[1,3,5,7].map((s,i) => ({ s,n:i%2,l:1 })),
  span:4, len:8, seed:7, cuts:[3], buried:[2],
  phrases:[{ id:0,pass:1 },{ id:0,pass:2 }],
};

test('one piece per note, one chamber per pitch and one shared trail', () => {
  for (const w of [378,1264]) {
    const h = 630;
    const a = drawing(w,h,r,pitch);
    assert.equal(a.svg,drawing(w,h,r,pitch).svg);
    assert.equal(a.place.nodes.length,2);
    assert(a.place.nodes[0].y > a.place.nodes[1].y);
    assert.equal(a.walk[0].edge,a.walk[2].edge);
    assert(a.walk[0].edge.worn);
    assert.equal(a.walk[2].pass,2);
    const once = { ...r,phrases:[{ id:0,pass:1 },{ id:1,pass:1 }] };
    assert(!drawing(w,h,once,pitch).walk[0].edge.worn);
    assert(a.svg.includes('stroke-dasharray'));
    assert.equal(a.svg.match(/href="#af-crumb" transform/g).length,4);
    assert.match(a.svg,/id="af-carrier"/);
    const { x,y,w:width,h:height } = a.place.button;
    assert(width >= 44 && height >= 44);
    assert(x > width/2 && x+width/2 < w && y > height/2 && y+height/2 < h);
    for (let i=0;i<=5;i++) {
      const notes = Array.from({length:i},(_,n) => ({s:n,n,l:1}));
      const b = drawing(w,h,i ? {...r,notes,buried:[]} : null,pitch);
      assert.doesNotMatch(b.svg,/NaN|Infinity|undefined/);
    }
  }
});

test('a pickup, a release, the return trip and a written account', () => {
  const a = position(r,0);
  assert.equal(a.progress,.5);
  assert.equal(a.next,r.notes[0]);
  assert(!a.lit);
  assert(position(r,1).lit);
  assert.equal(position(r,1).progress,0);
  assert(!position(r,2).lit);
  assert.equal(position(r,2).progress,position(r,6).progress);
  assert.match(minutes(r,1),/asked everyone/);
  assert.match(minutes(r,5),/second opinion/);
  assert.match(describe(r,'Keys','A',pitch),/step 1 returns at step 5.*Buried.*3.*Short cuts.*4/);
});
