import test from 'node:test';
import assert from 'node:assert/strict';
import words from '../ui/lib/l10n/index.js';
globalThis.window = globalThis;
globalThis.S88L10n = words;
let pathCreates = 0;
globalThis.Path2D = class { constructor(d) { ++pathCreates; this.d = d; } };
await import('../ui/moth-art.js');
await import('../ui/moth.js');

const { quiet, fitting, describe } = S88Moth;
const { layout, draw, resize } = S88MothArt;
const working = { ...quiet, awake: 1, wing: .8, fray: .7, lamp: 4100,
  flight: 3900, light: 4100, wool: Array(48).fill(.03), holes: [[2900, .6]], bites: 1 };

test('a fitting takes time, a hand interrupts and the reader hears big events sparingly', () => {
  const read = fitting();
  assert.match(read(quiet, 0).line, /Dad/);
  assert.match(read(working, 500).say, /hole/);
  assert.match(read(working, 2300).line, /finger/);
  const attack = { ...working, starts: 1, wild: 1 };
  assert.equal(read(attack, 2500).say, '');
  const hand = read({ ...attack, held: true }, 2650);
  assert.match(hand.say, /holding/);
  assert.match(hand.line, /thumb/);
  assert.match(read(working, 2700).say, /follows/);
  assert.equal(read(attack, 5100).say, '');
  assert.match(read({ ...attack, bites: 2 }, 6800).say, /hole/);
  assert.match(describe(working).replaceAll(',', ''), /4100 Hz.*3900 Hz.*2900 Hz.*60%/);
});

function mock() {
  let depth = 0;
  const calls = [];
  const g = new Proxy({}, { get: (obj, key) => obj[key] ?? ((...args) => {
    if (key === 'save') ++depth;
    if (key === 'restore') assert.ok(--depth >= 0);
    for (const arg of args) if (typeof arg === 'number') assert.ok(Number.isFinite(arg));
    calls.push([key, ...args]);
    if (key === 'createRadialGradient') return { addColorStop() {} };
  }) });
  return { calls, g, check: () => assert.equal(depth, 0) };
}

test('the hand, the weave, the lamp and the holes use one scale', () => {
  for (const w of [390, 1280]) {
    const map = layout(w, 730);
    for (const hz of [63, 125, 1789, 8012, 16000]) assert.equal(map.hz(map.x(hz)), hz);
    function pose(s, still = false) {
      const ctx = mock();
      draw(ctx.g, w, 730, s, still, 'wool', 1);
      ctx.check();
      return ctx.calls;
    }
    const calls = pose(working);
    for (const hz of [2900, 4100, 3900])
      assert(calls.some(([op, x]) => op === 'translate' && x === map.x(hz)));
    const mend = { ...working, holes: [[2900, .2]] };
    const flap = { ...working, wing: -.7, chew: .9 };
    assert.notDeepEqual(calls, pose(flap));
    assert.notDeepEqual(calls, pose(mend));
    assert.deepEqual(pose(working, true), pose(flap, true));
    assert.notDeepEqual(pose(mend, true), pose(working, true));
  }
});

test('a single print of the knitting per size, even on a triple density screen', () => {
  const back = mock(), front = mock(), old = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => back.g }) };
  try {
    const canvas = { getContext: () => front.g };
    const paint = resize(canvas, 390, 730, 3);
    const n = back.calls.length;
    assert(n > 1000);
    assert.equal(canvas.width, 780);
    paint(quiet, true);
    paint(working, false);
    const pathsAfter = pathCreates;
    assert.equal(back.calls.length, n);
    const prints = front.calls.filter(([op]) => op === 'drawImage');
    assert.equal(prints.filter(args => args.length === 6).length, 2);
    assert.equal(prints.filter(args => args.length === 10).length, working.wool.length);
    assert(prints.every(args => args[1] === prints[0][1]));
    paint(working, false);
    assert.equal(pathCreates, pathsAfter, 'no Path2D allocations on repeated frames');
    back.check();
    front.check();
  } finally {
    if (old) globalThis.document = old;
    else delete globalThis.document;
  }
});
