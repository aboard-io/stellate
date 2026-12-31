import required from '../tools/compose/required.cjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { cycle, form } from 'stellate88/composition-kit';

test('Maqsum follows the same drum rows and timing as the theory shelf', () => {
  const m = cycle('Maqsoum');
  assert.equal(m.id,'rhythm/arab/maqsum');
  assert.equal(m.steps,16);
  assert.deepEqual(m.rows,['DUM','TAK','KA']);
  assert.deepEqual(m.hits.map(h=>[h.s,h.word]),[[0,'dum'],[2,'tak'],[6,'tak'],[8,'dum'],[12,'tak']]);
  m.groups.pop();
  assert.deepEqual(cycle('maqsum').groups,[4,4]);
  assert.equal(required(cycle('ayyub').hits.find(h=>h.word==='ka')).s,3);
  assert.equal(cycle('rhythm/everywhere/three-with-four').hits.length,24);
});

test('Free opening, two measured sections, independent reprise', () => {
  const plan = [{name:'Opening',bars:2},{name:'Refrain',bars:2,cycle:'maqsum'},
    {name:'Answer',bars:1,cycle:'malfuf'},{name:'Return',repeat:1}];
  const piece = form(plan);
  assert.equal(piece.steps,112);
  const [first,refrain,answer,last] = piece.sections;
  assert(first && refrain && answer && last);
  assert.equal(first.cycle,null);
  assert.deepEqual(first.hits,[]);
  assert.equal(answer.hits.length,6);
  assert.equal(last.source,1);
  assert.equal(last.start,80);
  assert.equal(last.hits.length,10);
  assert.deepEqual(last.hits,refrain.hits);
  required(last.hits[0]).v=1;
  assert.equal(required(refrain.hits[0]).v,112);
  assert.deepEqual(form(JSON.parse(JSON.stringify(plan))).sections[1],refrain);
});

test('A 10/8 round stays intact, invalid returns and incomplete cycles fail', () => {
  const plan = [{name:'Samai',bars:2,cycle:'samai-thaqil'}];
  assert.equal(form(plan,20).steps,40);
  assert.throws(()=>form(plan),{code:'INVALID_FORMAT'});
  assert.throws(()=>cycle('scale/arab/bayati'),{code:'UNKNOWN_VALUE'});
  assert.throws(()=>form([{name:'Bad',repeat:0}]),{code:'OUT_OF_RANGE'});
  assert.throws(()=>Reflect.apply(form,null,[[{name:'Bad',bars:1,repeat:0}]]),{code:'INVALID_FORMAT'});
});

test('All Arabic cycles use their own meter and expose valid pad indices', () => {
  for (const id of ['ayyub','baladi','chiftitelli','malfuf','maqsum','masmudi','saidi','samai-thaqil']) {
    const r = cycle(id);
    assert.ok(r.hits.length);
    assert.ok(r.hits.every(h=>h.n>=0 && h.n<r.rows.length && h.s>=0 && h.s<r.steps));
    assert.deepEqual(required(form([{name:r.name,bars:1,cycle:r.id}],r.steps).sections[0]).hits,r.hits);
  }
});
