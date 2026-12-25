// Where the keys of a keyboard lie (ui/kit/keybed.js): the white ones side by side, the black ones between them as a piano's are.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../ui/kit/keybed.js';

const KB = globalThis.S88Keybed;

test('the white keys fill the width and each black key stands on its own gap', () => {
  const { whites, keys } = KB.lay(41, 72), white = keys.filter(k => !k.black), one = 1 / whites;
  assert.equal(whites, 19); assert.equal(keys.length, 32); assert.equal(white[0].x, 0);
  white.forEach((k, i) => assert(Math.abs(k.x - i * one) < 1e-9 && Math.abs(k.w - one) < 1e-9));
  for (const k of keys.filter(q => q.black)) {
    const below = keys.find(q => q.n === k.n - 1), above = keys.find(q => q.n === k.n + 1);
    assert(k.x > below.x && k.x + k.w < above.x + above.w, 'between its two neighbours');
    assert(Math.abs(k.w / one - KB.WIDE) < 1e-9);
  }
});

test('C sharp leans left, D sharp right, F sharp left, G sharp not at all, A sharp right', () => {
  assert.deepEqual([1, 3, 6, 8, 10].map(n => Math.sign(Math.round(KB.lean(n) * 1000))), [-1, 1, -1, 0, 1]);
  assert(KB.LONG >= .62 && KB.LONG <= .66 && Math.abs(KB.WIDE - .58) < .01);
});
