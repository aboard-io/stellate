import assert from 'node:assert/strict';
import test from 'node:test';
import { planted, ratchet, smells } from '../index.js';
import * as sub from 'command-graph/testing';

test('the testing entry point has the same checks', () => {
  assert.equal(sub.smells, smells);
  assert.equal(sub.ratchet, ratchet);
  assert.equal(sub.planted, planted);
});

test('keep each suspect line once, as written, in order', () => {
  const text = '  undefined (NaN)\r\nannulled\nTitle: null.\r[object Object]\nNaN\nNaN';
  assert.deepEqual(smells(text), ['  undefined (NaN)', 'Title: null.', '[object Object]', 'NaN', 'NaN']);
  assert.deepEqual(smells('nullable null2 isNaN object Object'), []);
});

test('a lower count becomes the limit, a rise never raises it', () => {
  const lower = ratchet('paints', 2, 3);
  assert.deepEqual(lower, { ok: true, say: 'paints: 2, was 3', kept: 2 });
  assert.ok(ratchet('paints', 2, lower.kept).ok);
  assert.deepEqual(ratchet('paints', 3, lower.kept), { ok: false, say: 'paints: 3, was 2', kept: 2 });
  assert.equal(ratchet('paints', 0, 2).kept, 0);
  assert.throws(() => ratchet('paints', NaN, 2), /paints/);
});

test('plant a single literal change, even with overlapping matches or replacement symbols', () => {
  assert.equal(planted('pick(row)', 'row', 'row + 1'), 'pick(row + 1)');
  assert.equal(planted('a.b', '.', '$&'), 'a$&b');
  assert.equal(planted('release()', 'release()', ''), '');
  for (const from of ['', 'missing', 'a', 'aa']) assert.throws(() => planted('aaa', from, 'b'), /exactly once/);
  assert.throws(() => planted('abc', 'b', 'b'), /change/);
});
