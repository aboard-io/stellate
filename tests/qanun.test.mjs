import required from '../tools/compose/required.cjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { qanun } from '../kits/performer-kit/qanun.mjs';

test('Qanun phrases keep their written keys and leave the scale to the engine', () => {
  const source = Object.freeze([
    Object.freeze({s:4.5,n:65,l:2,v:79,gesture:'turn',neighbor:64}),
    Object.freeze({s:.5,n:62,l:4,v:98,gesture:'octave'}),
    Object.freeze({s:7,n:62,l:1}),
  ]);
  const notes = qanun(source, {bpm:90});
  assert.deepEqual(notes.map(x=>x.n), [50,62,65,64,65,62]);
  assert.ok(required(notes[0]).v < required(notes[1]).v && required(notes[0]).s < required(notes[1]).s);
  assert.equal(required(notes[4]).s+required(notes[4]).l,6.5);
  assert.equal(required(notes[5]).s,7);
  assert.deepEqual(qanun(notes,{bpm:90}),notes);
  Object.assign(required(notes[1]),{n:99});
  assert.equal(required(source[1]).n,62);
});

test('Two hands sustain a measured roll, with a quieter return and a ringing last stroke', () => {
  const make = (/** @type {number} */ bpm,/** @type {number} */ l) => qanun([{s:.125,n:64,l,v:86,gesture:'roll'}], {bpm});
  const a=make(90,6), b=make(120,8);
  assert.equal(a.length,b.length);
  assert.ok(a.length>=8 && a.length<=12);
  assert.ok(required(a[1]).v<required(a[2]).v && required(a.at(-1)).l>required(a[1]).l);
  for (const [i,n] of a.entries()) {
    assert.equal(n.n,64);
    assert.ok(n.v>=1 && n.v<=86);
    assert.ok(n.l>0);
    if(i) assert.ok(required(a[i-1]).s+required(a[i-1]).l<=n.s+1e-10);
  }
  assert.ok(Math.abs(required(a.at(-1)).s+required(a.at(-1)).l-6.125)<1e-9);
  assert.equal(make(160,.25).length,1);
});

test('Qanun rejects ambiguous pitch, offsets and missing neighbors',()=>{
  const n={n:62,s:0,l:4};
  for (const bad of [{n:63.5},{o:17},{l:0},{gesture:'turn'},{gesture:'turn',neighbor:62},
    {gesture:'octave',n:10},{gesture:'unknown'},{v:NaN}]) {
    assert.throws(()=>Reflect.apply(qanun,null,[[{...n,...bad}],{bpm:90}]),err=>err instanceof Error && 'code' in err);
  }
  assert.throws(()=>qanun([n],{bpm:0}),{code:'OUT_OF_RANGE'});
});
