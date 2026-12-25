import test from 'node:test';
import assert from 'node:assert/strict';
import words from '../ui/lib/l10n/index.js';
globalThis.window = globalThis;
globalThis.S88L10n = words;
globalThis.Path2D = class { constructor(d) { this.d = d; } };
await import('../ui/aquarium-art.js');
await import('../ui/aquarium.js');
const { quiet, admissions, describe } = S88Aquarium;
const fish = {
  depth: .35, x: -.28, side: 1, size: .7, pulse: .5, belly: 0, rise: .4,
  airX: -.34, airY: .4,
};
const one = { ...quiet, fish: [fish] };
const change = fields => ({ ...quiet, fish: [{ ...fish, ...fields }] });

test('admissions counts, gives the reader time and takes a tap at once', () => {
  const read = admissions();
  assert.match(read(quiet, 0).line, /one/);
  assert.match(read(one, 120).line, /one/);
  const meal = { ...change({ belly: .5 }), meals: 1 };
  assert.match(read(meal, 250).say, /swallows/);
  assert.match(read(meal, 2000).line, /Both/);
  assert.equal(read({ ...meal, meals: 2 }, 2600).say, '');
  const tap = { ...meal, meals: 2, taps: 1, shut: .8 };
  const first = read(tap, 2650);
  assert.match(first.say, /glass rings/);
  assert.match(first.line, /closed/);
  assert.match(read({ ...tap, taps: 2 }, 2800).line, /read it/);
  assert.equal(read({ ...meal, meals: 3 }, 6500).say, '');
  assert.match(read({ ...meal, meals: 4 }, 7600).say, /muffled/);
  assert.match(describe(quiet), /Pearl/);
  assert.match(describe(meal), /fish sinking.*muffled.*rises/);
  assert.match(describe(change({ rise: 1.1 })), /pops/);
});

function mock() {
  let depth = 0;
  const calls = [];
  const g = new Proxy({}, { get: (obj, key) => obj[key] ?? ((...args) => {
    if (key === 'save') ++depth;
    if (key === 'restore') assert.ok(--depth >= 0);
    for (const arg of args) if (typeof arg === 'number') assert.ok(Number.isFinite(arg));
    calls.push([key, ...args]);
    if (key === 'createLinearGradient') return { addColorStop() {} };
  }) });
  return { calls, g, check: () => assert.equal(depth, 0) };
}

test('the fish, air, meal and shell all have a pose, with a still alternative', () => {
  for (const width of [390, 1280]) {
    function pose(s, still = false) {
      const ctx = mock();
      S88AquariumArt.draw(ctx.g, width, 730, s, still);
      ctx.check();
      return JSON.stringify(ctx.calls);
    }
    const moved = change({ x: .4, depth: .6, rise: .78, pulse: .2 });
    assert.notEqual(pose(one), pose(moved));
    assert.equal(pose(one, true), pose(moved, true));
    for (const s of [quiet, change({ belly: .7 }), change({ rise: 0 }),
      change({ rise: 1.1 }), { ...one, shut: .9 }]) {
      for (const still of [false, true]) assert.notEqual(pose(one, still), pose(s, still));
    }
  }
});

test('one print at double resolution until a resize', () => {
  const back = mock(), front = mock();
  const canvas = { getContext: () => front.g };
  globalThis.document = { createElement: () => ({ getContext: () => back.g }) };
  try {
    const draw = S88AquariumArt.resize(canvas, 390, 780, 3);
    const size = back.calls.length;
    assert.ok(size > 100);
    assert.equal(canvas.width, 780);
    draw(quiet, true);
    draw(one, false);
    assert.equal(back.calls.length, size);
    assert.equal(front.calls.filter(([op]) => op === 'drawImage').length, 2);
    S88AquariumArt.resize(canvas, 1280, 780, 1)(one, false);
    assert.ok(back.calls.length > size);
    back.check();
    front.check();
  } finally { delete globalThis.document; }
});
