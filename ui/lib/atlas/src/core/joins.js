// @ts-check
// WHAT FEEDS WHAT: lines between things on the map, for a plug-in that says so (`joins` of an overlay). A line goes from the right
// side of one thing to the left side of another, so it is of use where a layout puts the second to the right of the first. An
// end that is not seen is taken from what it is in; where both ends are in the same thing there is nothing to say. MIT
/** @typedef {import('../../../../../types/plugin.js').Join} Join */
/** @typedef {import('./walk.js').Shown} Shown */
const STEPS = 14, FAINT = 0.13;

/** @param {readonly Join[]} joins @param {{ shown: readonly Shown[], win: { w: number, h: number }, unit: number,
 *   way: (id: string) => readonly string[], colorOf: (color: string) => string }} o
 * @returns {{ ops: import('../../index').Op[], live: boolean }} live: something goes through one of them now */
function joined(joins, { shown, win, unit: u, way, colorOf }) {
  const by = new Map(shown.map(s => [s.id, s])), /** @type {any[]} */ ops = [];
  let live = false;
  const at = (/** @type {string} */ id) => by.get(id) || by.get(way(id).findLast(q => by.has(q)) || '');
  for (const j of joins) {
    const a = at(j.from), b = at(j.to);
    if (!a || !b || a === b || b.x < a.x + a.w - 1) continue;
    const level = Math.max(0, Math.min(1, j.level?.() || 0)), gap = b.x - a.x - a.w;
    if (level > 0.01) live = true;
    const x0 = a.x + a.w, y0 = a.y + a.h / 2, x1 = b.x, y1 = b.y + b.h / 2;
    if (x1 < 0 || x0 > win.w || Math.max(y0, b.y + b.h) < 0 || Math.min(y0, b.y) > win.h) continue;
    const width = (1 + 2 * (j.much ?? 0.3) + 3 * level) * u, alpha = Math.min(1, (j.faint ? FAINT : 0.75) + level * 0.3);
    /** @type {number[]} */ let points = [];
    if (j.under) {
      // (the gap is that beside what it comes from, before the next thing)
      const next = shown.filter(s => s.x >= x0 - 1 && s.x < x1 && s.up === b.up).reduce((x, s) => Math.min(x, s.x), x1);
      const x = x0 + (next - x0) * 0.4, y = b.y + b.h - Math.min(6 * u, b.h / 12);
      points = [x0, y0, x, y0, x, y, x1, y];
    } else for (let i = 0; i <= STEPS; ++i) {
      const t = i / STEPS, s = t * t * (3 - 2 * t);
      points.push(x0 + gap * t, y0 + (y1 - y0) * s);
    }
    ops.push({ op: 'line', points, width, color: colorOf(j.color), a: alpha, id: `${j.from} to ${j.to}` });
  }
  return { ops, live };
}
export { joined };
