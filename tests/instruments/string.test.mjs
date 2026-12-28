import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';

test('a misplaced end and a cycle fail at build time', () => {
  const violin = readParts('violin');
  violin.low.over = 'air';
  assert.throws(() => assemble(violin), /Missing joint/);
  violin.low.over = 'bridge';
  violin.peg.after = 'low';
  assert.throws(() => assemble(violin), /Cycle/);
});

test('the strings change separately and both plates feed BODY', () => {
  const strings = readParts('violin');
  const body = () => performance(assemble(strings), 64).patch.ops[0].dens;
  assert.equal(body(), 62);
  strings.back.of = 'walnut';
  assert.notEqual(body(), 62);
  strings.belly.wall *= 1.2;
  assert(body() > 62);
  strings.high.diameter *= 1.02;
  const b = assemble(strings);
  assert(performance(b, 69).patch.ops[0].fine < 0);
  assert.equal(performance(b, 76).patch.ops[0].fine, 0);
});
