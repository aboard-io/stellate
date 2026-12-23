// Writes tests/fixtures/life.json: runs of every automaton in ui/os/music/automata.js, each picture and its notes as one
// number. tests/automata.test.mjs and tests/s88life.cpp hold both machines (the screen's, the engine's) to it.
//   node tools/life_fixture.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const A = createRequire(import.meta.url)('../ui/os/music/automata.js');

export const GENERATIONS = 40;
export function hashOf(numbers) { let h = 2166136261; for (const v of numbers) h = Math.imul(h ^ v, 16777619); return h >>> 0; }
/** picture g of a run and its notes, as one number each */
export function pictures(c, count = GENERATIONS) {
  const run = A.begin(c.life), out = [];
  for (let g = 0; g < count; ++g) { const f = run.frame(g); out.push(hashOf([...f.cells, ...f.loud]), hashOf(A.notes(f, c.life.rows, c.life.cols, c.voice).flatMap(n => [n.c, n.r, n.len, n.v]))); }
  return out;
}
export function cases() {
  const out = [], ends = ['AGAIN', 'NEW', 'HOLD'];
  A.RULES.forEach((r, i) => {
    for (const [k, [rows, cols]] of [[8, 16], [13, 32], [5, 7]].entries())
      out.push({ life: { rule: r.rule, rows, cols, wrap: (i + k) % 3 ? 1 : 0, seed: 11 + 1000003 * i, fill: r.fill, end: ends[(i + k) % 3], cells: A.shape(r.from, rows, cols, r.rule) },
        voice: { most: [4, 1, 16][k], join: k !== 1 ? 1 : 0, v: 100 - 7 * k, flat: k === 1 ? 1 : 0, fresh: i % 4 === 3 ? 1 : 0 } });
  });
  out.push({ life: { rule: 'B2/S', rows: 1, cols: 1, wrap: 1, seed: 4294967295, fill: 100, end: 'NEW', cells: null }, voice: { most: 4, join: 1, v: 100, flat: 0, fresh: 0 } });
  out.push({ life: { rule: 'B3/S23', rows: 8, cols: 16, wrap: 1, seed: 1, fill: 30, end: 'HOLD', cells: [] }, voice: { most: 4, join: 1, v: 100, flat: 0, fresh: 0 } });
  return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const list = cases().map(c => ({ ...c, length: A.begin(c.life).length(), pictures: pictures(c) }));
  writeFileSync(new URL('../tests/fixtures/life.json', import.meta.url), '{"generations":' + GENERATIONS + ',"cases":[\n' + list.map(c => JSON.stringify(c)).join(',\n') + '\n]}\n');
  console.log(list.length + ' runs of ' + GENERATIONS + ' pictures');
}
