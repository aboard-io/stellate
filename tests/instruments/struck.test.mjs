import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';

test('a graduated bar and its own tube are changed together', () => {
  const p = readParts('marimba'), a = assemble(p);
  assert.equal(p.pipes36.after, 'notes36');
  assert.equal(a.tables.resonators.length, 37);
  assert(a.tables.resonators[36] < a.tables.resonators[0]);
  p.notes36.length *= 1.01;
  const b = assemble(p);
  assert.notEqual(a.spl, b.spl);
  assert(performance(b, 84).patch.ops[0].fine < 0);
  assert.equal(performance(b, 83).patch.ops[0].fine, 0);
});

test('each resonator feeds its own TUBE control', () => {
  const p = readParts('marimba');
  p.pipes16.radius *= .75;
  const a = assemble(p);
  assert(performance(a, 64).patch.ops[0].posZ < 64);
  assert.equal(performance(a, 65).patch.ops[0].posZ, 64);
});
