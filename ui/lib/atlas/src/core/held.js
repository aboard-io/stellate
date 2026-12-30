// @ts-check
// HEADINGS AND FRAMES HELD AT THE EDGE: how high the heading of an open thing is, where it stands when the top of its thing
// has gone out of the window, and when it folds into the one under it. Numbers in, numbers out. No page in it. MIT
import * as A from '../../math.js';
import { padOf, stepUnder } from './label.js';

/** @typedef {import('../../index.js').Rect} Rect */

/** How much of the top of a thing is its heading's. roof: what the layout keeps free. bar: what the heading takes.
 * step: the size of its words. tiny: it is too small to be opened
 * @param {Rect} s its ground @param {{ depth: number, has: boolean, band: number, gap: number }} n @param {number} U */
function headOf(s, n, U) {
  const roof = n.has && n.band ? n.band : A.head(s);
  const inGap = A.clamp(0.009 * A.extent(s), 2 * U, 10 * U);
  const bar = n.has ? Math.min(31.5 * U, roof - n.gap / 2 + inGap / 2)
    : Math.min(31.5 * U, Math.max(roof, Math.min(26 * U, 0.12 * s.h)));
  const step = Math.min(stepUnder(n.has ? roof / 1.5 : bar * 0.8, U), 21);
  return { roof, bar, step, tiny: n.depth > 0 && roof < (n.has && n.band ? 17.9 : 11) * U };
}

/** Where a heading stands. y, h: its row. x, end: where its words may be. size: of its words. stuck: it is held at the edge.
 * pin: held, and shown. folds: how far it has gone into the heading under it. gone: only the heading is left of its box
 * @typedef {{ show: boolean, stuck: boolean, pin: boolean, gone: boolean, folds: number, big: number, size: number,
 *   x: number, end: number, y: number, h: number }} Held */
/** The heading keeps to the top of the window while any of it is in sight, under those of what it is in, and leaves with it.
 * What the eye is wholly inside is named by the bar over the map
 * @param {{ s: Rect, d: Rect, head: { bar: number, step: number }, depth: number, plain: boolean }} n
 *   d: its box as it is drawn. plain: it never has a heading
 * @param {{ w: number, h: number }} win @param {number} top how far down headings already reach
 * @param {{ deep: number, room: number }} rows how many are held in the middle, and how many may be @param {number} U
 * @returns {Held} */
function heldAt({ s, d, head, depth, plain }, win, top, rows, U) {
  const { bar } = head, full = head.step * U;
  // A held row must fit in full, including while its ancestor folds.
  const big = Math.max(1, s.w / win.w, s.h / win.h);
  const y = Math.max(d.y, top), stuck = y > d.y;
  const held = A.clamp((y - d.y) / bar, 0, 1);
  const size = Math.max(11 * U, full + (full / big - full) * held);
  const pad = padOf(d.w, U), x = Math.max(d.x, 0) + pad;
  const end = Math.min(win.w, d.x + d.w) - pad;
  const show = depth > 0 && end - x > 18 * U && !plain;
  const pin = show && stuck, mid = s.x < win.w / 2 && s.x + s.w > win.w / 2;
  const folds = pin && mid ? A.clamp(rows.deep - rows.room - (depth - 1), 0, 1) : 0;
  const high = Math.max(size * 1.32, bar + (Math.max(20 * U, bar / big) - bar) * held);
  const h = Math.min(high * (1 - folds), Math.max(0, d.y + d.h - y));
  // (when all but the last of a box has gone up under its heading, its heading is what is left of it: a heading in that
  // would lie over the next line)
  const gone = pin && d.y + d.h - y - h < 24 * U;
  return { show, stuck, pin, gone, folds, big, size, x, end, y, h };
}

/** how many headings may be held one under another @param {number} high @param {number} U */
const roomFor = (high, U) => A.clamp(Math.floor(high * 0.2 / (20 * U)), 2, 5);

/** How many are held over the middle of the window. Count from the layout at the middle, before placing any held rows. Using
 * the previous frame here made the same view give two answers.
 * @param {import('../../math.js').Trees} space @param {import('../../math.js').Tree | null} h the first chunk @param {Rect} s where it is @param {{ w: number, h: number }} win
 * @param {number} top @param {number} U */
function heldDepth(space, h, s, win, top, U) {
  let i = 0, depth = 0, n = 0;
  while (h) {
    /** @type {import('../../math.js').NodeRef} */ const owner = { h, i };
    if (i && /** @type {number} */ (h.c.more[i]) & 1) {
      h = space.peek(/** @type {string} */ (h.c.ids[i]));
      i = 0;
    }
    /** @type {import('../../math.js').Tree | null} */ const at = h, kids = at?.kids[i], first = kids?.[0];
    if (!at || !kids || first === undefined) break;
    const f = A.inner(at, i, s, depth, U, owner);
    if (f.join) { i = first; continue; }
    const x = win.w / 2, y = top + depth * 20 * U;
    const k = kids.find(q => {
      const b = A.child(f, at, q);
      return b.x <= x && x < b.x + b.w && b.y <= y && y < b.y + b.h;
    });
    if (k == null) break;
    s = A.child(f, at, k);
    if (A.head(s) < 12.5 * U) break;
    n += A.clamp((y - s.y) / (20 * U), 0, 1);
    ++depth;
    i = k;
  }
  return n;
}

export { headOf, heldAt, roomFor, heldDepth };
