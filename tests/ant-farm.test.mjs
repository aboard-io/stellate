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
  assert.match(minutes(r,5),/home/);
  const notes = Array.from({ length:256 },(_,s) => ({ s,n:60 }));
  const summary = describe({ ...r,notes,buried:notes.map(q => q.s) },'Keys','A');
  assert(summary.length < 150);
  assert.match(summary,/256 notes.*1 return/);
});

test('a plank takes one tunnel, arrives once, and leaves the signs in front', () => {
  const triad = [60,64,67].map(n => ({ n,s:0,l:3,v:100 }));
  const next = { n:62,s:4,l:1,v:80 };
  const loads = [{ ...triad[0],voices:triad },{ ...next,voices:[next] }];
  const route = { ...r,loads,notes:[...triad,next] };
  const a = drawing(800,500,route,pitch);
  assert.equal(a.walk.length,2);
  assert.equal(position(route,0).index,0);
  assert.equal(position(route,4).index,1);
  assert.equal(a.svg.match(/href="#af-crumb" transform/g).length,4);
  assert.match(a.svg,/id="af-plank"/);
  assert(a.svg.indexOf('id="af-pitch0"') > a.svg.indexOf('id="af-carrier"'));
  const { edge } = a.walk[0];
  assert.deepEqual(S88AntArt.pointAt(edge,0),edge.a);
  assert.deepEqual(S88AntArt.pointAt(edge,1),edge.b);
});

test('only the shared part of a varied return is worn', () => {
  const notes = [60,64,67,60,64,62].map((n,s) => ({ s,n,l:1 }));
  const a = drawing(800,500,{ ...r,notes,span:3,len:6 },pitch);
  assert(a.walk[3].edge.worn);
  assert(!a.walk[4].edge.worn);
  assert.equal(a.walk[4].pass,1);
});
