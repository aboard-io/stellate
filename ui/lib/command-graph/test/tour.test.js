// A control as states: every step is walked, few gestures do it, and every two conditions meet
import assert from 'node:assert/strict';
import test from 'node:test';
import { follow, pairs, tour } from '../index.js';
/** @import { Machine, TourStep } from '../index.js' */

/** @type {Machine} */
const SLIDER = { start: 'rest', states: {
  rest: { down: 'held' }, held: { move: 'turning', up: 'rest', cancel: 'rest' },
  turning: { move: 'turning', shift: 'fine', up: 'rest', cancel: 'rest' }, fine: { move: 'fine', shift: 'turning', up: 'rest', cancel: 'rest' },
} };

test('every step is walked, each way from the start and home again', () => {
  const { ways, never } = tour(SLIDER), walked = new Set(ways.flat().map(q => q.from + ' ' + q.by));
  assert.equal(walked.size, Object.values(SLIDER.states).flatMap(q => Object.keys(q)).length);
  assert.deepEqual(never, []);
  assert.ok(ways.length <= 6, ways.length + ' ways');
  for (const way of ways) {
    assert.equal(way[0]?.from, 'rest'); assert.equal(way.at(-1)?.to, 'rest');
    way.forEach((q, i) => { assert.equal(SLIDER.states[q.from]?.[q.by], q.to); if (i) assert.equal(way[i - 1]?.to, q.from); });
  }
});
test('a state that nothing leads to is told, and one that is not there is refused', () => {
  assert.deepEqual(tour({ start: 'a', states: { a: { go: 'b' }, b: {}, c: { go: 'a' } } }).never, ['c']);
  assert.throws(() => tour({ start: 'a', states: { a: { go: 'z' } } }), /no state/);
});
test('every two conditions meet, in few rows, and only those that can be', () => {
  const of = { by: ['mouse', 'finger', 'pen'], lies: [true, false], scrolls: ['no', 'x', 'y'], on: ['name', 'number'], fine: [true, false] };
  const can = (/** @type {{ by: string, scrolls: string }} */ c) => !(c.by === 'mouse' && c.scrolls !== 'no'), rows = pairs(of, can), names = /** @type {(keyof typeof of)[]} */ (Object.keys(of));
  assert.ok(rows.every(can)); assert.ok(rows.length <= 14, rows.length + ' rows of 72');
  for (const a of names) for (const b of names) if (a < b) for (const x of of[a]) for (const y of of[b]) {
    if ((a === 'by' ? x : b === 'by' ? y : '') === 'mouse' && (a === 'scrolls' ? x : b === 'scrolls' ? y : 'no') !== 'no') continue;
    assert.ok(rows.some(r => r[a] === x && r[b] === y), `${a} ${x} with ${b} ${y}`);
  }
});
test('the real thing is walked, and a fault is told with the steps to it', async () => {
  const make = (/** @type {boolean} */ bad) => ({ v: 0, was: 0, held: false, bad });
  /** @typedef {ReturnType<typeof make>} Real */
  /** @type {Record<string, (r: Real) => void>} */ const does = {
    down(r) { r.held = true; r.was = r.v; }, move(r) { r.v += 10; }, shift() {}, up(r) { r.held = false; },
    cancel(r) { r.held = false; if (!r.bad) r.v = r.was; },
  };
  const look = (/** @type {Real} */ r, /** @type {TourStep} */ { by, to }) => r.held === (to === 'rest') ? 'held is wrong' : by === 'cancel' && r.v !== r.was ? 'it is not put back' : '';
  const well = await follow({ machine: SLIDER, start: () => make(false), does, look }); assert.deepEqual(well.broken, []);
  const ill = await follow({ machine: SLIDER, start: () => make(true), does, look });
  assert.equal(ill.broken[0]?.why, 'it is not put back'); assert.equal(ill.broken[0]?.way.at(-1), 'cancel');
});
test('one condition alone has each of its values, and many conditions are soon paired', () => {
  assert.deepEqual(pairs({ by: ['mouse', 'finger', 'pen'] }).map(r => r.by).sort(), ['finger', 'mouse', 'pen']);
  assert.deepEqual([pairs({}), pairs({ by: [], at: ['top'] }), pairs({ by: ['mouse'] }, () => false)], [[], [], []]);
  const of = Object.fromEntries('abcdefgh'.split('').map(k => [k, [0, 1, 2]])), rows = pairs(of), met = /** @type {Set<string>} */ (new Set());
  for (const r of rows) for (const a in r) for (const b in r) if (a < b) met.add([a, r[a], b, r[b]].join());
  assert.equal(met.size, 28 * 9); assert.ok(rows.length < 25, rows.length + ' rows');
});
