import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble, performance, readParts, parseParts } from '../../tools/instrument.mjs';

test('skin tension raises pitch, shell and stick change the strike', () => {
  const p = readParts('melodic-tom');
  p.head.tension *= 1.1;
  p.beater.of = 'rubber';
  p.rim.of = 'maple';
  const op = performance(assemble(p), 64).patch.ops[0];
  assert(op.fine > 0 && op.pos < 72 && op.damp < 50);
});

test('a disc fits a stand without a skin or shell', () => {
  const p = parseParts(`fit drum steel-disc
frame post width=0.03 height=0.65 depth=0.03
cymbal disc after post
stick beater`);
  const a = assemble(p);
  assert.equal(a.model, 6);
  assert.equal(a.voices[0].ratio, 1);
  p.disc.of = 'aluminium';
  assert.notEqual(performance(assemble(p), 64).patch.ops[0].fine, 0);
});

test('a new drum freezes its own measurements, a variation keeps the old fit', () => {
  for (const [name,type,wave] of [['bongo','PHYS',17], ['timbales','HAND',7],
    ['taiko','PHYS',44], ['darbuka','PHYS',26], ['conga','PHYS',16]]) {
    const p = parseParts(`fit drum ${name}
frame post
shell rim after post of=brass radius=.1 height=.15 wall=.002
skin head after rim wall=.0003 tension=1.4
stick beater of=rubber`);
    const spec = assemble(p);
    const op = performance(spec,64).patch.ops[0];
    assert.deepEqual([op.type,op.wave], [type,wave]);
    assert.equal(spec.voices[0].ratio, 1);
    assert.deepEqual(spec.voices[0].controls, { pos: 1, damp: 1 });
    p.rim.radius *= 1.5;
    assert(Math.abs(assemble(p).voices[0].ratio-2/3) < 1e-12);
  }
});
