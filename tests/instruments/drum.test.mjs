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
