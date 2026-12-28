// WHERE A FINGER FINDS A HANDLE, in one place, for every picture that is a control: one drawn in SVG (ui/kit/scene.js, classic-hands.js)
// and one on a canvas (ui/kit/drum-bench.js). Lengths are in the units of the picture; K is how many px of the screen one of them is.
//   R.TOUCH, R.MOUSE           the least a place may be across, in px: under a finger, and under a mouse
//   R.half(hit, least)         half of the place of a handle, across and down: HIT (a number, or [across, down]), and no less than LEAST
//   R.stay([x, y], [w, h], edge)     the middle of a handle, kept EDGE from the border of a picture W by H
//   R.clear(a, b, by, lo, hi)  how far across B goes to be BY from A: to the side it is on, or to the other where there is no room between LO and HI
//   R.near(list, x, y, far)    the handle ({ x, y }) under a finger at X, Y: the nearest that is no farther than FAR
//   R.faults(list, o)          what is wrong with LIST, handles { name, x, y, key }, in a picture { w, h, k, touch }: a place that is not all on the
//                              glass, and two that share one. A list of words, for a test. KEY: something that is pressed, which may stand closer
(function (/** @type {any} */ root) {
'use strict';
const TOUCH = 44, MOUSE = 36, FAR = 24, clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));
const half = (/** @type {any} */ hit, least = 0) => (Array.isArray(hit) ? hit : [hit, hit]).map(q => Math.max(least, q));
const stay = (/** @type {number[]} */ [x, y], /** @type {number[]} */ [w, h], /** @type {number} */ edge) => [clamp(x, edge, w - edge), clamp(y, edge, h - edge)];
const clear = (/** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {number} */ by, /** @type {number} */ lo, /** @type {number} */ hi) => { const dy = b[1] - a[1]; if (Math.hypot(b[0] - a[0], dy) >= by) return 0; const need = Math.sqrt(Math.max(0, by * by - dy * dy)), way = b[0] < a[0] ? -1 : 1, x = [a[0] + way * need, a[0] - way * need].find(q => q >= lo && q <= hi); return x == null ? 0 : x - b[0]; };
const near = (/** @type {any[]} */ list, /** @type {number} */ x, /** @type {number} */ y, far = FAR) => { let best = null, d = far; for (const q of list) { const e = Math.hypot(q.x - x, q.y - y); if (e < d) { d = e; best = q; } } return best; };
function faults(/** @type {any[]} */ list, /** @type {{ w: number, h: number, k?: number, touch?: boolean }} */ { w, h, k = 1, touch = false }) {
  const out = /** @type {string[]} */ ([]), least = (touch ? TOUCH : MOUSE) / k, off = 0.8 / k;
  list.forEach((a, i) => {
    // (under a mouse the ring itself must be on the glass; under a finger all of its place)
    const room = a.key ? 0 : touch ? least / 2 : 12 / k; if (a.x < room - off || a.y < room - off || a.x > w - room + off || a.y > h - room + off) out.push(`${a.name} at ${a.x.toFixed(0)},${a.y.toFixed(0)} is not all on the glass`);
    for (const b of list.slice(i + 1)) { const want = a.key && b.key ? least - 4 / k : a.key || b.key ? MOUSE / k : least, d = Math.hypot(a.x - b.x, a.y - b.y); if (d < want - off) out.push(`${a.name} and ${b.name}: ${(d * k).toFixed(1)} px`); }
  });
  return out;
}
root.S88Reach = { TOUCH, MOUSE, FAR, half, stay, clear, near, faults };
})(typeof window !== 'undefined' ? window : globalThis);
