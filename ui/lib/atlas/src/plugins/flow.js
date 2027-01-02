// @ts-check
// WHAT FEEDS WHAT, as a plug-in: a thing says `data: { to: ['id', …] }`, and stands before what it feeds. Sound, builds, agents,
// states. It goes across a wide box and down a tall one, so that a phone has it too. Lines go between neighbours always, and
// from what is chosen to anywhere on the map: that is what a reference is. MIT
import { list } from '../../../command-graph/json.js';
import { tangle } from '../core/untangle.js';
/** @typedef {import('../../../../../types/data.js').Thing} Thing */
/** @typedef {import('../../../../../types/data.js').Size} Size */
/** @typedef {import('../../../../../types/plugin.js').Laid} Laid */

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

/** the same things, which feed the same @param {readonly Thing[]} a @param {readonly Thing[]} b */
const alike = (a, b) => a.length === b.length && a.every((t, i) => {
  const q = /** @type {Thing} */ (b[i]), to = toOf(t), old = toOf(q);
  return t.id === q.id && to.length === old.length && to.every((id, k) => id === old[k]);
});
const isDown = (/** @type {Size} */ box) => box.h > box.w;
/** two that were there before change places only when so many fewer lines cross */ const WORTH = 4;
/** how often all of it is tried from another beginning */ const ROUNDS = 8;

/** @param {readonly Thing[]} things @param {Size} box @param {Laid | null} [was] what this gave before: what was there keeps its order
 * @returns {(readonly [number, number, number, number])[]} */
function flow(things, box, was) {
  const rank = ranks(things), at = new Map(things.map((t, i) => [t.id, i])), down = isDown(box), GAP = 0.45, LANE = 0.3;
  // (a line that passes a row has a narrow lane kept free in it: a number of its own, after those of the things)
  const row = [...rank], from = things.map(() => /** @type {number[]} */ ([])), lines = /** @type {[number, number][]} */ ([]);
  /** the line that each lane is for @type {[number, number][]} */ const laneOf = [];
  things.forEach((t, i) => {
    for (const id of toOf(t)) {
      const j = at.get(id);
      if (j === undefined || num(rank, j) <= num(rank, i)) continue;
      lines.push([i, j]);
      let was = i;
      for (let r = num(rank, i) + 1; r < num(rank, j); ++r) { from[row.length] = [was]; laneOf[row.length] = [i, j]; was = row.length; row.push(r); }
      from[j]?.push(was);
    }
  });
  /** @type {number[][]} */ const rows = Array.from({ length: Math.max(0, ...rank) + 1 }, () => []);
  row.forEach((r, i) => rows[r]?.push(i));
  // (0 is the middle of the row, 1 the width of a thing)
  const place = row.map(() => 0), wide = (/** @type {number} */ i) => i < things.length ? 1 : LANE;
  const widths = rows.map(l => l.reduce((a, i) => a + wide(i), 0)), most = Math.max(...widths);
  const stand = (/** @type {readonly number[]} */ l, /** @type {number} */ r) => { let x = -num(widths, r) / 2; for (const i of l) { place[i] = x + wide(i) / 2; x += wide(i); } };
  const byPlace = (/** @type {number} */ a, /** @type {number} */ b) => num(place, a) - num(place, b) || a - b;
  const tied = tangle(rank, lines), only = rows.map(l => l.filter(i => i < things.length));
  /** a lane goes where its line passes @param {number} i */
  const pass = i => {
    const l = laneOf[i];
    if (l) place[i] = num(place, l[0]) + (num(place, l[1]) - num(place, l[0])) * (num(row, i) - num(row, l[0])) / (num(row, l[1]) - num(row, l[0]));
  };
  const mean = (/** @type {readonly number[]} */ l) => l.reduce((a, j) => a + num(place, j), 0) / (l.length || 1);
  const stood = new Map(was?.things.map((t, i) => [t.id, i])), old = things.map(t => stood.has(t.id)), before = was && old.some(Boolean) ? was : null;
  if (before) {
    // (each where it was. What is new goes to the middle of what it is joined to)
    const turned = isDown(before.box), broad = turned ? before.box.w : before.box.h;
    things.forEach((t, i) => { const q = before.quads[stood.get(t.id) ?? -1]; if (q) place[i] = ((turned ? q[0] + q[2] / 2 : q[1] + q[3] / 2) / broad - 0.5) * most; });
    things.forEach((_, i) => { if (!old[i]) place[i] = mean(lines.flatMap(([a, b]) => a === i && old[b] ? b : b === i && old[a] ? a : [])); });
  } else {
    // (each by the middle of what feeds it)
    rows.forEach((l, r) => {
      const mid = new Map(l.map(i => [i, mean(from[i] ?? [])]));
      stand(l.sort((a, b) => /** @type {number} */ (mid.get(a)) - /** @type {number} */ (mid.get(b)) || a - b), r);
    });
  }
  const settle = () => { row.forEach((_, i) => pass(i)); rows.forEach((l, r) => stand(l.sort(byPlace), r)); };
  // (a list of links can be changed where it is, and then it looks alike when it is not: so none may lie on another)
  const apart = () => only.every(l => l.map(i => num(place, i)).sort((a, b) => a - b).every((x, k, s) => !k || x - num(s, k - 1) > 1 - 1e-6));
  if (before) {
    if (!alike(things, before.things) || !apart()) {
      settle();
      tied.untie(only, place, (a, b) => old[a] && old[b] ? WORTH : 1);
      settle();
    }
  } else {
    // (each to the middle of all that it is joined to, and again from there. The one with the fewest is taken)
    /** @type {number[][]} */ const on = things.map(() => []);
    for (const [a, b] of lines) { on[a]?.push(b); on[b]?.push(a); }
    let least = tied.count(place), best = [...place];
    for (let n = 0; n < ROUNDS && least && !tied.spent; ++n) {
      if (n) { const to = on.map((l, i) => l.length ? mean(l) : num(place, i)); to.forEach((x, i) => { place[i] = x; }); settle(); }
      tied.untie(only, place);
      settle();
      const now = tied.count(place);
      if (now < least) { least = now; best = [...place]; }
    }
    best.forEach((x, i) => { place[i] = x; });
  }
  const [long, broad] = down ? [box.h, box.w] : [box.w, box.h], step = long / (rows.length + (rows.length - 1) * GAP);
  const cell = broad / most, each = Math.min(cell * 0.86, step * (down ? 4 : 1));
  return things.map((_, i) => {
    const a = num(rank, i) * step * (1 + GAP), b = broad / 2 + num(place, i) * cell - each / 2;
    return down ? [b, a, each, step] : [a, b, step, each];
  });
}

/** @satisfies {import('../../../../../types/plugin.js').Plugin} */
const plugin = { name: /** @type {const} */ ('zoom-atlas/flow'), version: '1.0.0', api: /** @type {const} */ (1), about: 'What feeds what, as lines, and in that order.',
  layouts: { flow: { name: 'By what feeds what', small: /** @type {const} */ ('keep'),
    fits: (/** @type {readonly Thing[]} */ l) => l.some(t => toOf(t).some(id => l.some(q => q.id === id))),
    place: (/** @type {readonly Thing[]} */ things, /** @type {Size} */ box, /** @type {Thing | null} */ _, /** @type {Laid | null | undefined} */ was) => flow(things, box, was) } },
  overlays: { flow: { marks: () => [],
    joins: (/** @type {import('../../../../../types/command.js').Context} */ ctx) => [...ctx.things()].flatMap(t => toOf(t).flatMap(id => ctx.chosen === t.id || ctx.chosen === id ? { from: t.id, to: id, color: 'accent', any: true, much: 0.6 }
      : ctx.thing(id)?.up === t.up ? { from: t.id, to: id, color: 'edge', any: true, much: 0, faint: ctx.chosen !== null && ctx.thing(ctx.chosen)?.up === t.up } : [])) } } };
export { flow, plugin as default };
