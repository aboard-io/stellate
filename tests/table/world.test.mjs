// What is between the things on the Table (src/stellate88/Tabletop.cpp): belts, strings that go round, the two microphones,
// knocks, cloth, water, and what rolls.
//   node tests/table/world.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync } from 'node:fs';
import { start, change, table, rms, db, peak, SR, T } from './harness.mjs';
const told = (e, slot) => e.status().tabletop.things[slot].slice(3);

test('a belt: what is switched off is turned by what is on, and stops when the belt is off', async () => {
  const two = belt => table([['fan', -30, 0, { SPEED: 40, WEIGHT: 0 }, 180], ['fan', 30, 0, { SPEED: 0, WEIGHT: 0 }, 90]], belt ? [[0, 0, 1, 0, 100, 1]] : []);
  const e = await start(two(true)); e.render(3); const a = told(e, 0)[1], b = told(e, 1)[1]; assert(a > 5 && Math.abs(a - b) < 0.2, `${a} and ${b}`);
  change(e, two(false)); e.render(4); assert(told(e, 1)[1] < 0.3, 'let go, it runs down');
});
test('the microphones: farther is later and softer, and each side hears its own', async () => {
  const at = async (x, y, mics) => { const e = await start(table([['in', x, y]], [], { mics }), { notes: [[4, 48, 30]] }); return e.render(1.5); }, first = b => b.findIndex(v => Math.abs(v) > 1e-3);
  const both = [[0, 30, 20], [0, 30, 20]], near = await at(0, 0, both), far = await at(0, -300, both);
  const fall = db(rms(near)) - db(rms(far)); assert(fall > 12 && fall < 26, `${fall} dB softer`); const late = (first(far.L) - first(near.L)) / SR * 1000; assert(late > 6 && late < 11, `${late} ms later`);
  const s = await at(-60, 0, [[-60, 30, 20], [60, 30, 20]]); assert(db(rms({ L: s.L, R: s.L })) - db(rms({ L: s.R, R: s.R })) > 6, 'the left one is nearer');
});
test('strings that go round are bounded, however many there are', async () => {
  const e = await start(table([['in', -60, 0], ['fan', 0, 0], ['fan', 40, 0], ['out', 80, 0]], [[0, 0, 1, 0], [1, 0, 2, 0], [2, 0, 1, 0], [1, 0, 1, 0], [2, 0, 3, 0]]), { note: 40 }); assert(peak(e.render(4)) < 4);
});
test('a knock comes through the wood, and not through a cloth', async () => {
  const set = { BAT: 100, PUSH: 100 }, shake = async cloth => { const e = await start(table([['ball', 0, 0, set], ['fan', 28, 0, { SPEED: 0 }]], [], { cloth })); let most = 0; for (let i = 0; i < 60; ++i) { e.render(0.05); most = Math.max(most, told(e, 1)[3]); } return most; };
  const bare = await shake(false), covered = await shake(true); assert(bare > 0.004, `felt ${bare}`); assert.equal(covered, 0);
});
test('what rolls is stopped by what stands in its way, and is the same twice', async () => {
  const go = async () => { const e = await start(table([['ball', 0, 0, { BAT: 100, PUSH: 70 }], ['fan', -45, 0, { SPEED: 100, WEIGHT: 0 }], ['fan', 70, 0, { SPEED: 0 }]], [[0, 0, 0, 0]], { bars: 16 })); e.render(9); return e.status().tabletop.loose; };
  const a = await go(), b = await go(); assert.deepEqual(a, b); assert.equal(a.length, 1); const [, x, y] = a[0]; assert(Math.hypot(x - 70, y) > 11, 'not inside it: ' + [x, y]); assert(Math.abs(x) < 1000);
});
test('every instrument tells its picture the many small things it has, however many stand there', async () => {
  const e = await start(table([['marimba', 0, 0], ['clavinet', 200, 0], ['snare', -200, 0], ['out', 0, 200]], [[0, 0, 3, 0]], { chosen: 1 }), { note: 64 }); e.render(0.3);
  const s = e.status().tabletop, down = Array.from(T.more(s, 1) || []).flatMap((v, i) => (v & 64 ? [29 + i] : []));
  assert.deepEqual(down, [64]); assert.equal(T.more(s, 0).length >= 37, true); assert.equal(T.more(s, 2)?.length >= 20, true); assert.equal(T.more(s, 3), null);
});
test('water, a delayed impulse and contact with the four shapes', () => {
  mkdirSync('build', { recursive: true });
  // (the engine's own maths, built as CMakeLists.txt builds it)
  const at = 'third_party/musl-math', out = 'build/table-maths', files = readdirSync(at).filter(f => f.endsWith('.c'));
  mkdirSync(out, { recursive: true });
  execFileSync('cc', ['-c', '-std=gnu99', '-O2', '-ffp-contract=off', '-fno-builtin', '-I../../' + at, '-include', `../../${at}/s88m_prefix.h`, '-w', ...files.map(f => `../../${at}/${f}`)], { cwd: out });
  execFileSync('c++', ['-std=c++20', 'tests/table/world.cpp', ...files.map(f => `${out}/${f.slice(0, -2)}.o`), '-o', 'build/table-world']);
  assert.equal(String(execFileSync('build/table-world')).trim(), 'ok');
});

test('a rolling ball hits the end of a harp, but clears the space beside it', async () => {
  const roll = async (y, turn) => {
    const e = await start(table([['harp', 210, y, {}, turn]]), { note: null });
    e.render(0.1); e.call('tabletopThrow', 0, 0, 1, [100, 30, 3.4], [300, 0, 0], [0, 0, 0], [0, 0, 0, 1], -1); // (a tennis ball, along the table)
    let far = 0; for (let i = 0; i < 20; ++i) { e.render(0.1); far = Math.max(far, e.status().tabletop.bodies.find(b => b[1] === -1)?.[3] ?? 0); }
    return far;
  };
  { const far = await roll(56, 0); assert(far < 200, String(far)); }
  { const far = await roll(56, 90); assert(far > 225, String(far)); }
  { const far = await roll(7, 180); assert(far < 200, String(far)); }
});
