import assert from 'node:assert/strict';
import test from 'node:test';
import { agree, planted, ratchet, residue, smells, verdict } from '../index.js';
import * as sub from 'command-graph/testing';
/** @import { Json } from '../index.js' */

test('the testing entry point has the same checks', () => {
  assert.equal(sub.agree, agree);
  assert.equal(sub.verdict, verdict);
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

test('try both claims and denials once, and keep every pair nobody asked about', () => {
  /** @type {[name: string, args: Json | undefined][]} */ const calls = [];
  const report = agree(['a', 'b', 'c'], {
    choose: { says: id => id !== 'b', ask: id => ['pick', { id }] },
    open: { says: () => true, ask: id => id === 'c' ? null : ['open'] },
    move: { says: id => id === 'a' },
  }, (name, args) => {
    calls.push([name, args]);
    return /** @type {{ id: string } | undefined} */ (args)?.id !== 'a' || 'Out of stock';
  });
  assert.deepEqual(calls, [['pick', { id: 'a' }], ['pick', { id: 'b' }], ['pick', { id: 'c' }], ['open', undefined], ['open', undefined]]);
  assert.deepEqual(report.differ, [
    { thing: 'a', relation: 'choose', says: true, call: ['pick', { id: 'a' }], can: 'Out of stock' },
    { thing: 'b', relation: 'choose', says: false, call: ['pick', { id: 'b' }], can: true },
  ]);
  assert.deepEqual(report.unasked, [
    { thing: 'c', relation: 'open', says: true },
    { thing: 'a', relation: 'move', says: true },
    { thing: 'b', relation: 'move', says: false },
    { thing: 'c', relation: 'move', says: false },
  ]);
  const skipped = agree(['a'], { buy: { says: () => false, ask: () => ['buy'] } }, () => null);
  assert.deepEqual(skipped.unasked, [{ thing: 'a', relation: 'buy', says: false }]);
  assert.deepEqual(agree([1], { open: { says: () => false, ask: () => ['open'] } }, () => 'Closed'), { differ: [], unasked: [] });
});

test('only a choice that follows the version counts', () => {
  assert.equal(verdict(1, 2), 'A');
  assert.equal(verdict(2, 1), 'B');
  for (const p of /** @type {const} */ ([1, 2, null])) {
    assert.equal(verdict(p, p), 'no difference');
    assert.equal(verdict(p, null), 'no difference');
    assert.equal(verdict(null, p), 'no difference');
  }
});

test('there and back leaves nothing, or says where', () => {
  assert.deepEqual(residue({ a: [1, { b: null }] }, { a: [1, { b: null }] }), []);
  assert.deepEqual(residue({ a: [1] }, { a: [1, 2] }), ['/a/1']);
  assert.deepEqual(residue({ a: {} }, { a: [] }), ['/a']);
  assert.deepEqual(residue({ 'x/y~z': 1 }, {}), ['/x~1y~0z']);
  assert.deepEqual(residue(1, 2), ['/']);
  assert.deepEqual(residue({ a: null }, { a: {} }), ['/a']);
});
