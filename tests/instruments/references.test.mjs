import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assemble, header, parseParts, performance, readParts, reference } from '../../tools/instrument.mjs';

function source(id, name) {
  const root = new URL('../../instruments/' + id + '/', import.meta.url);
  return readFileSync(new URL(name,root),'utf8');
}

test('the five clean references reproduce the checked-in fits', () => {
  for (const id of ['steel-guitar','violin','marimba','celesta','melodic-tom']) {
    const expected = JSON.parse(source(id,'fit.json'));
    assert.deepEqual(JSON.parse(JSON.stringify(reference(readParts(id)))), expected);
  }
});

test('a second set of plates, strings and players starts at unity', () => {
  for (const [id,name] of [['violin','viola'],['steel-guitar','nylon-guitar']]) {
    const p = parseParts(source(id,id+'.spl').replace(id,name)
      .replace('of=maple wall=0.004','of=rosewood wall=.006')
      .replace('x=-0.31 ','x=-.39 ').replace('x=-0.55 ','x=-.58 ')
      .replace('bow player','bow player of=leather')
      .replace('pick player','pick player at=.27 of=leather'));
    const spec = assemble(p);
    for (const voice of spec.voices) {
      assert.equal(voice.ratio,1);
      assert(Object.values(voice.controls).every(n => n === 1));
    }
    p.back.wall *= 4;
    const v = assemble(p).voices[0];
    assert.equal(v.controls[id === 'violin' ? 'dens' : 'snap'],2);
  }
});

test('new bars, boxes and hammers can drive the original piano operator', () => {
  const p = parseParts(`fit keys grand-piano low=60
frame base
bank key keys after base count=3
bank hammer heads after keys count=3 of=rubber
bank bar notes after heads count=3 of=bronze length=.14 endLength=.09 height=.005
bank resonator boxes after notes count=3 of=brass length=.11 radius=.007 wall=.002`);
  const s = assemble(p);
  assert.match(header('Trial',s),/OP_PIANO/);
  for (const v of s.voices) {
    assert.equal(v.ratio,1);
    assert.deepEqual(v.controls,{ pos: 1, posZ: 1, damp: 1 });
  }
  p.notes1.length *= 2;
  assert.equal(performance(assemble(p),61).patch.ops[0].fine,-2400);
});
