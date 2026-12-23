// The cellular automata (ui/os/music/automata.js): the pictures the fixture holds (tests/s88life.cpp holds the engine's
// machine to the same), known behaviour of known rules, and what a person may type.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pictures, cases } from '../tools/life_fixture.mjs';
const A = createRequire(import.meta.url)('../ui/os/music/automata.js');
const cells = (rule, rows, cols, list, g, more = {}) => { const f = A.begin({ rule, rows, cols, wrap: 1, cells: list.map(([c, r]) => c + 256 * r), end: 'HOLD', ...more }).frame(g).cells, out = []; f.forEach((v, i) => { if (v) out.push([i % cols, Math.floor(i / cols), v]); }); return out; };

test('the pictures and notes are the fixture\'s', () => {
  const fix = JSON.parse(readFileSync(new URL('./fixtures/life.json', import.meta.url), 'utf8'));
  assert.equal(fix.cases.length, cases().length, 'the fixture is old: node tools/life_fixture.mjs');
  for (const c of fix.cases) { assert.deepEqual(pictures(c, fix.generations), c.pictures, JSON.stringify(c.life).slice(0, 90)); assert.equal(A.begin(c.life).length(), c.length); }
});
test('known shapes do what they are known for', () => {
  const blink = [[4, 3], [5, 3], [6, 3]]; // a blinker turns, and is back after two
  assert.deepEqual(cells('B3/S23', 8, 16, blink, 1).map(x => x.slice(0, 2)), [[5, 2], [5, 3], [5, 4]]); assert.deepEqual(cells('B3/S23', 8, 16, blink, 2).map(x => x.slice(0, 2)), blink);
  const glider = [[1, 2], [2, 1], [0, 0], [1, 0], [2, 0]], went = cells('B3/S23', 12, 16, glider, 4).map(x => x[0] + ',' + x[1]).sort(); // four generations: one across, one down
  assert.deepEqual(went, glider.map(([c, r]) => (c + 1) + ',' + ((r + 11) % 12)).sort());
  assert.deepEqual(cells('W90', 31, 5, [[0, 15]], 0).filter(x => x[0] === 3).map(x => x[1]), [12, 14, 16, 18], 'rule 90: Pascal\'s triangle, odd and even');
  assert.equal(cells('WIRE', 1, 8, [], 0, { cells: [0, 1, 2, 3, 4, 5, 6, 7].map(c => c + 65536 * (c === 1 ? 1 : c ? 3 : 2)) }).length, 8);
});
test('a run repeats from its seed; another seed is another run; an end is what it says', () => {
  const o = { rule: 'B3/S23', rows: 8, cols: 16, wrap: 1, fill: 35, seed: 4, end: 'NEW' }, look = x => { const r = A.begin(x); return Array.from({ length: 60 }, (_, g) => r.frame(g).cells.join('')).join('/'); };
  assert.equal(look(o), look(o)); assert.notEqual(look(o), look({ ...o, seed: 5 }));
  const block = [0, 1, 256, 257], run = end => A.begin({ rule: 'B3/S23', rows: 8, cols: 8, wrap: 1, cells: block, seed: 1, fill: 30, end });
  assert.deepEqual(run('HOLD').frame(50).cells.reduce((a, b) => a + b), 4); assert.notDeepEqual(run('NEW').frame(3).cells, run('NEW').frame(0).cells);
});
test('notes: no more than asked at once, joined or not, quieter when they stay', () => {
  const f = { loud: Uint8Array.from([100, 100, 70, 0, 100, 0, 0, 0, 100, 0, 0, 0]) }; // three rows of four
  assert.deepEqual(A.notes(f, 3, 4, { most: 4, join: 1, v: 100 }).map(n => [n.c, n.r, n.len, n.v]), [[0, 0, 3, 100], [0, 1, 1, 100], [0, 2, 1, 100]]);
  assert.deepEqual(A.notes(f, 3, 4, { most: 1, join: 0, v: 100 }).map(n => [n.c, n.r]), [[0, 2], [1, 0], [2, 0]]);
  assert.deepEqual(A.notes(f, 3, 4, { most: 4, join: 0, v: 100, fresh: 1 }).filter(n => n.c === 2), []);
});
test('typed rules, and every rule in the list', () => {
  assert.deepEqual(['b63s32', '23/3', 'B2/S/C3', '110', 'rule 30', '90R', 'cyc 5 1'].map(A.typed), ['B36/S23', 'B3/S23', 'B2/S/C3', 'W110', 'W30', 'W90R', 'CYC 5 1']);
  assert.deepEqual(['', 'B9/S', '300', 'hello', 'CYC 99 1'].map(A.typed), [null, null, null, null, null]);
  assert.equal(new Set(A.RULES.map(r => r.name)).size, A.RULES.length); assert.equal(new Set(A.RULES.map(r => r.rule)).size, A.RULES.length);
  for (const r of A.RULES) { assert(A.parse(r.rule), r.name); assert(A.shapesFor(r.rule).some(s => s.id === r.from), r.name + ' from ' + r.from); assert(r.rule.length <= 40); assert(A.FAMILIES.some(f => f[0] === r.family)); }
});
