import { test } from 'node:test';
import assert from 'node:assert/strict';
import { qanun } from '../kits/performer-kit/qanun.mjs';

test('Qanun phrases keep their written keys and leave the scale to the engine', () => {
  /** @type {readonly import('stellate88/performer-kit').QanunNote[]} */
  const source = Object.freeze([
    Object.freeze({s:4.5,n:65,l:2,v:79,gesture:'turn',neighbor:64}),
    Object.freeze({s:.5,n:62,l:4,v:98,gesture:'octave'}),
    Object.freeze({s:7,n:62,l:1}),
  ]);
  const notes = qanun(source, {bpm:90});
  assert.deepEqual(notes.map(x=>x.n), [50,62,65,64,65,62]);
  assert.ok((notes[0]?.v ?? 0) < (notes[1]?.v ?? 0) && (notes[0]?.s ?? 0) < (notes[1]?.s ?? 0));
  assert.equal((notes[4]?.s ?? 0)+(notes[4]?.l ?? 0),6.5);
  assert.equal(notes[5]?.s,7);
  assert.deepEqual(qanun(notes,{bpm:90}),notes);
  if (notes[1]) Reflect.set(notes[1],'n',99);
  assert.equal(source[1]?.n,62);
});

test('Two hands sustain a measured roll, with a quieter return and a ringing last stroke', () => {
  /** @param {number} bpm @param {number} l */
  const make = (bpm,l) => qanun([{s:.125,n:64,l,v:86,gesture:'roll'}], {bpm});
  const a=make(90,6), b=make(120,8);
  assert.equal(a.length,b.length);
  assert.ok(a.length>=8 && a.length<=12);
  assert.ok((a[1]?.v ?? 0)<(a[2]?.v ?? 0) && (a.at(-1)?.l ?? 0)>(a[1]?.l ?? 0));
  for (const [i,n] of a.entries()) {
    assert.equal(n.n,64);
    assert.ok(n.v>=1 && n.v<=86);
    assert.ok(n.l>0);
    if(i) assert.ok((a[i-1]?.s ?? 0)+(a[i-1]?.l ?? 0)<=n.s+1e-10);
  }
  const lastA = a.at(-1);
  assert.ok(lastA && Math.abs(lastA.s+lastA.l-6.125)<1e-9);
  assert.equal(make(160,.25).length,1);
});

test('Qanun rejects ambiguous pitch, offsets and missing neighbors',()=>{
  const n={n:62,s:0,l:4};
  for (const bad of [{n:63.5},{o:17},{l:0},{gesture:'turn'},{gesture:'turn',neighbor:62},
    {gesture:'octave',n:10},{gesture:'unknown'},{v:NaN}]) {
    assert.throws(()=>Reflect.apply(qanun,null,[[{...n,...bad}],{bpm:90}]),err=>err instanceof Error && 'code' in err && !!err.code);
  }
  assert.throws(()=>qanun([n],{bpm:0}),{code:'OUT_OF_RANGE'});
});
