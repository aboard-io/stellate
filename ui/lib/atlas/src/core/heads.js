// @ts-check
// THE NAMES OF ROWS AND COLUMNS, where a layout keeps things in their places (`small: 'keep'`). A row has its name at its left
// and a column at its top. Each stays at the edge of the window as long as something of its row or column is in sight, as the
// first column and the first row of a table do. Numbers in, numbers out. No page in it. MIT
/** @typedef {import('../../index.js').Rect} Rect */
/** @typedef {import('../../../../../types/plugin.js').Head} Head */
/** A name where it stands now. stuck: it is held at the edge. column: what a press on it makes fill the window
 * @typedef {Rect & { name: string, side: 'top' | 'left', id: string | null, color: string, stuck: boolean, opens: boolean, end: boolean, on: boolean,
 *   column: { x: number, y: number, w: number, left: number } | null }} HeadAt */

/** how wide a name is at the left edge, and how high one at the top, when they are held */ const WIDE = 132, HIGH = 26;

/** @param {readonly Head[]} heads as shares of the box @param {Rect} f where the whole chunk is @param {Rect} d the box they are in
 * @param {{ w: number, h: number }} win @param {number} top how far down headings already reach @param {number} U
 * @returns {HeadAt[]} */
function headsAt(heads, f, d, win, top, U) {
  /** @type {HeadAt[]} */ const out = [], held = heldWide(win.w, U);
  const left0 = Math.max(0, ...heads.filter(q => q.side === 'left').map(q => q.at[2] * f.w));
  for (const q of heads) {
    const r = { x: f.x + q.at[0] * f.w, y: f.y + q.at[1] * f.h, w: q.at[2] * f.w, h: q.at[3] * f.h };
    const left = q.side === 'left';
    const c = q.fills && { x: f.x + q.fills[0] * f.w, w: q.fills[1] * f.w, y: r.y, left: left0 ? held : 0 };
    let stuck = false;
    if (left && r.x < 0) {
      // (it is narrower here than where it stands, so that what it is of has the room)
      stuck = true;
      r.w = Math.min(r.w, Math.max(held, r.x + r.w), d.x + d.w);
      r.x = 0;
    } else if (!left && r.y < top) {
      // (names that stand one over the other by turns, for want of room, are held side by side)
      stuck = true;
      if (c) { r.x = c.x; r.w = c.w; }
      r.h = Math.min(r.h, HIGH * U, d.y + d.h - top);
      r.y = top;
    }
    // (what is held at the left covers what is under it, so a name at the top stands beside that)
    const edge = left || f.x >= 0 ? 0 : Math.min(left0, Math.max(held, f.x + left0)), from = c ? c.x : r.x;
    if (!left && from + 1 >= f.x + left0 && r.x < edge) { r.w -= edge - r.x; r.x = edge; }
    // (what stands over the names at the left stays over them)
    else if (!left && r.x < 0 && from + 1 < f.x + left0) { r.w = Math.max(held, r.x + r.w); r.x = 0; }
    if (r.w <= 0 || r.h <= 0 || r.x > win.w || r.y > win.h || r.x + r.w < 0 || r.y + r.h < top) continue;
    out.push({ ...r, name: q.name, side: q.side, id: q.id ?? null, color: q.color || '', stuck, opens: !!q.opens, on: !!q.on?.(), end: q.align === 'end', column: c || null });
  }
  return out;
}
/** what has its names from its layout has no heading of the usual sort @param {Rect} d @param {number} top @param {number} U
 * @returns {import('./held.js').Held} */
const unheld = (d, top, U) => ({ show: false, stuck: false, pin: false, gone: false, folds: 0, big: 1, size: 11 * U,
  x: d.x, end: d.x + d.w, y: Math.max(d.y, top), h: 0 });

/** how wide the names at the left are when they are held @param {number} w the window's width @param {number} U */
const heldWide = (w, U) => Math.min(WIDE * U, w * .3);
/** where the names of its rows end, or -Infinity @param {readonly Head[] | undefined} heads @param {Rect} f where the chunk is */
const namesEnd = (heads, f) => Math.max(...(heads || []).filter(q => q.side === 'left').map(q => f.x + (q.at[0] + q.at[2]) * f.w));

export { headsAt, unheld, heldWide, namesEnd };
