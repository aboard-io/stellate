// @ts-check
// WHAT FEEDS WHAT, as a plug-in: a thing says `data: { to: ['id', …] }`, and stands before what it feeds. Sound, builds, agents,
// states. It goes across a wide box and down a tall one, so that a phone has it too. Lines go between neighbours always, and
// from what is chosen to anywhere on the map: that is what a reference is. MIT
import { list } from '../../../command-graph/json.js';
/** @typedef {import('../../../../../types/data.js').Thing} Thing */
/** @typedef {import('../../../../../types/data.js').Size} Size */

/** @param {Thing} t @returns {readonly string[]} */
const toOf = t => {
  const { to } = /** @type {{ to?: unknown }} */ (t.data ?? {});
  return list(to) ? to.filter(id => typeof id === 'string') : [];
};
/** what a loop inside a list reads of it, which is there @param {readonly number[]} l @param {number} i */
const num = (l, i) => /** @type {number} */ (l[i]);

/** How many steps each is from the start, by the longest way. A step that closes a circle does not count
 * @param {readonly Thing[]} things @returns {number[]} */
function ranks(things) {
  const at = new Map(things.map((t, i) => [t.id, i])), next = things.map(t => toOf(t).flatMap(id => at.get(id) ?? []));
  /** 1: on the way now, 2: done @type {number[]} */ const seen = [], /** @type {number[]} */ order = [], /** @type {number[][]} */ on = things.map(() => []);
  const go = (/** @type {number} */ i) => { seen[i] = 1; for (const j of next[i] ?? []) if (seen[j] !== 1) { on[i]?.push(j); if (!seen[j]) go(j); } seen[i] = 2; order.unshift(i); };
  const fed = new Set(next.flat());
  for (const first of [true, false]) things.forEach((_, i) => { if (!seen[i] && fed.has(i) !== first) go(i); });
  const rank = things.map(() => 0);
  for (const i of order) for (const j of on[i] ?? []) rank[j] = Math.max(num(rank, j), num(rank, i) + 1);
  return rank;
}

/** @param {readonly Thing[]} things @param {Size} box @returns {(readonly [number, number, number, number])[]} */
function flow(things, box) {
  const rank = ranks(things), at = new Map(things.map((t, i) => [t.id, i])), down = box.h > box.w, GAP = 0.45, LANE = 0.3;
  // (a line that passes a row has a narrow lane kept free in it: a number of its own, after those of the things)
  const row = [...rank], from = things.map(() => /** @type {number[]} */ ([]));
  things.forEach((t, i) => {
    for (const id of toOf(t)) {
      const j = at.get(id);
      if (j === undefined || num(rank, j) <= num(rank, i)) continue;
      let was = i;
      for (let r = num(rank, i) + 1; r < num(rank, j); ++r) { from[row.length] = [was]; was = row.length; row.push(r); }
      from[j]?.push(was);
    }
  });
  /** @type {number[][]} */ const rows = Array.from({ length: Math.max(0, ...rank) + 1 }, () => []);
  row.forEach((r, i) => rows[r]?.push(i));
  // (each stands by the middle of what feeds it, so that few lines cross. 0 is the middle of the row, 1 the width of a thing)
  const place = row.map(() => 0), wide = (/** @type {number} */ i) => i < things.length ? 1 : LANE;
  const widths = rows.map(l => l.reduce((a, i) => a + wide(i), 0));
  rows.forEach((l, r) => {
    const mid = new Map(l.map(i => { const by = from[i] ?? []; return /** @type {const} */ ([i, by.reduce((a, j) => a + num(place, j), 0) / (by.length || 1)]); }));
    let x = -num(widths, r) / 2;
    for (const i of l.sort((a, b) => /** @type {number} */ (mid.get(a)) - /** @type {number} */ (mid.get(b)) || a - b)) { place[i] = x + wide(i) / 2; x += wide(i); }
  });
  const [long, broad] = down ? [box.h, box.w] : [box.w, box.h], step = long / (rows.length + (rows.length - 1) * GAP);
  const cell = broad / Math.max(...widths), each = Math.min(cell * 0.86, step * (down ? 4 : 1));
  return things.map((_, i) => {
    const a = num(rank, i) * step * (1 + GAP), b = broad / 2 + num(place, i) * cell - each / 2;
    return down ? [b, a, each, step] : [a, b, step, each];
  });
}

/** @satisfies {import('../../../../../types/plugin.js').Plugin} */
const plugin = { name: /** @type {const} */ ('zoom-atlas/flow'), version: '1.0.0', api: /** @type {const} */ (1), about: 'What feeds what, as lines, and in that order.',
  layouts: { flow: { name: 'By what feeds what', small: /** @type {const} */ ('keep'),
    fits: (/** @type {readonly Thing[]} */ l) => l.some(t => toOf(t).some(id => l.some(q => q.id === id))), place: flow } },
  overlays: { flow: { marks: () => [],
    joins: (/** @type {import('../../../../../types/command.js').Context} */ ctx) => [...ctx.things()].flatMap(t => toOf(t).flatMap(id => ctx.chosen === t.id || ctx.chosen === id ? { from: t.id, to: id, color: 'accent', any: true, much: 0.6 }
      : ctx.thing(id)?.up === t.up ? { from: t.id, to: id, color: 'edge', any: true, much: 0, faint: ctx.chosen !== null && ctx.thing(ctx.chosen)?.up === t.up } : [])) } } };
export { flow, plugin as default };
