// What is destroyed plays no more (docs/SMASHING.md): a piano falls on each instrument while its track plays on.
//   node tests/table/silence.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { T, table, start, rms, db } from './harness.mjs';

const KINDS = ['cello', 'guitar', 'clarinet', 'saxophone', 'trombone', 'trumpet', 'tuba', 'bagpipe-trumpet',
  'marimba', 'vibraphone', 'snare', 'clavinet', 'piano', 'gong', 'chimes', 'automaton', 'airbed', 'pipes'];
const NOTES = Array.from({ length: 64 }, (_, i) => [i * 2, i % 2 ? 50 : 53, 1.6]);

/** the level from 6 to 8 seconds, long after the fall at 0.8 */
// (a gong struck before the fall rings on under the piano, so it starts after)
async function level(kind, falls, plays) {
  const things = [[kind, 0, 0, kind === 'piano' ? { LID: 0 } : {}], ['piano', 500, 0, { LID: 0 }]];
  // The 38 cm mattress fits between the legs, below the case.
  // Centre the rear castor (99, -26) over it to actually land on it.
  const [x, y] = kind === 'airbed' ? [-99, 26] : [0, 0];
  const flings = falls ? [[0, 101, x, y, T.kind(kind).size[2] + 300, 0, 0, 0]] : [];
  const e = await start(table(things, [], { bars: 8, chosen: 0, flings }), { notes: plays ? NOTES.slice(kind === 'gong' ? 8 : 0) : [] });
  e.render(6);
  return [rms(e.render(2)), e.status().tabletop.damage[0][0]];
}

// (its strings are all gone, though it is not crushed: a note that is held, or begun, finds nothing to sound)
test('a cello with no strings plays no more', async () => {
  const flings = Array.from({ length: 24 }, (_, i) => [i / 4, 0, 0, -160, 95 - i % 4 * 6, 0, 1000, 0]);
  const run = async notes => { const e = await start(table([['cello', 0, 0]], [], { bars: 8, chosen: 0, flings }), { notes }); e.render(6); const t = e.status().tabletop; return [rms(e.render(2)), t.things[0][13] & 15, t.damage[0][0]]; };
  const [after, gone, grade] = await run(NOTES), [rubble] = await run([]);
  assert.equal(gone, 15, `every string is gone (grade ${grade})`);
  assert(after < rubble * 1.5 + 3e-4, `with its notes ${db(after)}, without ${db(rubble)}`);
});

for (const kind of KINDS) test(kind + ' is silent once it is crushed', async () => {
  const [whole] = await level(kind, false, true), [after, grade] = await level(kind, true, true), [rubble] = await level(kind, true, false);
  assert.equal(grade, 4, 'the piano crushes it');
  assert(whole > 1e-4, `it plays while it is whole: ${db(whole)}`);
  assert(after < rubble * 1.5 + 1e-4, `crushed, with its notes ${db(after)}, without ${db(rubble)}`);
});
