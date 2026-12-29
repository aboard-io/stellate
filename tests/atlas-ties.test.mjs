// Connections as light and words (ui/lib/atlas/ties.js): each tied thing once, counts that agree, and no chip on a name.
import assert from 'node:assert/strict';
import * as T from '../ui/lib/atlas/ties.js';
/** @type {import('../ui/lib/atlas/index.js').Links} */
const links = { v: 1, rev: '1', ids: ['f:a/x.js', 'f:a/y.js', 'f:b/z.js', 's:a/x.js#go'], from: [0, 2, 3, 1], to: [1, 0, 2, 3], n: [2, 1, 4, 1], kind: [0, 0, 1, 0], kinds: ['import', 'test'] };
/** @typedef {import('../ui/lib/atlas/ties.js').Shown} Shown */
/** @param {Pick<Shown, 'id' | 'x' | 'y' | 'w' | 'h'>} s @returns {Shown} */
const shown = s => ({ name: s.id, kind: '', chunk: '', i: 0, depth: 1, near: false, more: 0, up: null, size: 0, note: '', ...s });
const inside = (/** @type {string} */ id) => id === 'f:a/x.js' || id === 's:a/x.js#go';
const l = T.all(links, inside);
assert.deepEqual(l.uses.map(q => [q.id, q.n]), [['f:b/z.js', 4], ['f:a/y.js', 2]]);
assert.deepEqual(l.used.map(q => q.id), ['f:a/y.js', 'f:b/z.js']);
const drawn = [{ id: 'f:a/x.js', x: 0, y: 0, w: 200, h: 200 }, { id: 'f:a/y.js', x: 210, y: 0, w: 200, h: 200 }, { id: 'f:b/z.js', x: 420, y: 0, w: 30, h: 30 }].map(shown);
const near = T.near(links, new Map(drawn.map(s => [s.id, s])), 'f:a/x.js');
assert.deepEqual(new Set(near.map(t => t.id)), new Set(['f:a/y.js', 'f:b/z.js']));
const measure = (/** @type {string} */ t) => t.length * 0.56;
let n = 0, seed = 3;
const R = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
for (let i = 0; i < 4000; ++i) {
  const unit = /** @type {number} */ ([1, 1.5, 2.5, 4][i % 4]), win = i % 2 ? { w: 390, h: 740 } : { w: 1440, h: 800 };
  const boxes = near.map(t => shown({ id: t.id, x: R() * win.w * 1.2 - 80, y: R() * win.h * 1.2 - 80, w: 4 + R() * 400, h: 4 + R() * 300 }));
  for (const q of T.draw(boxes, win, near, { unit, measure, ground: ['paper', 'white', 'black'][i % 3] })) {
    const { id } = /** @type {{ id?: string }} */ (q);
    assert(id);
    const b = boxes.find(s => id.startsWith(s.id));
    assert(b);
    ++n;
    if (q.op === 'text') {
      assert(q.size >= 11, 'small type');
      assert(q.y - q.size > b.y + 28 * unit - 10 * unit, 'a chip on the name');
    }
    else {
      assert(q.op === 'rect');
      assert(q.x >= b.x - 0.01 && q.x + q.w <= b.x + b.w + 0.01, 'outside its box');
    }
    if (id.endsWith('chip')) assert(q.op === 'rect' && q.x + q.w <= win.w && q.y + q.h <= win.h, 'a chip out of sight');
  }
}
console.log(`atlas ties: ${n} marks`);
