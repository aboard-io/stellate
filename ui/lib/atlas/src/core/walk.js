// @ts-check
// WHAT IS SEEN OF A SPACE: down from the root as far as can be seen, where each thing is, how open it is, and what is wanted
// next. It gives a list of steps, back to front, and what the next frame has to know of this one. It says nothing of marks:
// that is picture.js. No page in it. MIT
import * as A from '../../math.js';
import { brood } from './gather.js';
import { headsAt, unheld } from './heads.js';
import { headOf, heldAt, heldDepth, roomFor } from './held.js';
import { label, padOf, stepBelow, suffix, wrap } from './label.js';
import { PARTS, STATE, kindIn, lookOf, signOf, sortOf } from './look.js';

/** @typedef {import('./gather.js').Label} Label */
/** @typedef {import('./gather.js').Bundle} Bundle */
/** @typedef {import('./label.js').Sized} Sized */
/** @typedef {import('../../index.js').Rect} Rect */
/** @typedef {import('../../index.js').Chunk} Chunk */
/** @typedef {import('../../../../../types/data.js').Thing} Thing */
/** a chunk that is held, with the children of each of its nodes @typedef {import('../../space.js').Held} Tree */
/** What a source draws in place of what is in a thing. on: the color that it lies on. closed: only as long as the thing is closed.
 * bare: it is all there is of it, from edge to edge
 * @typedef {((at: Rect & { unit: number, ink: string, a: number, on: string, measure: (text: string, weight: number) => number,
 *   wrap?: (text: string, width: number, height: number) => string[] }) => import('../../index.js').Op[]) & { closed?: boolean, bare?: boolean }} Face */
/** what was drawn of a node, for a press, the arrows and the lock
 * @typedef {{ id: string, name: string, kind: string, chunk: string, i: number, x: number, y: number, w: number, h: number,
 *   depth: number, near: boolean, more: number, up: string | null, size: number, note: string, head?: number,
 *   parts?: boolean, like?: string, holds?: string[] }} Shown */
/** What a frame leaves for the next: how open each thing is, the size its names had, what was gathered, and what has just
 * come out of that and how far
 * @typedef {{ open: Map<string, number>, sizes: Map<string, Sized>, packed: Set<string>, fresh: Map<string, number> }} Kept */
/** thing: a thing that is here, when the source is one of things (page/map.js)
 * @typedef {import('../../space.js').Space['source'] & { thing?: (id: string) => Thing | null }} Source */
/** What is looked at, and how. See `build` in scene.js for `q`. far: how large a thing is when it opens
 * @typedef {{ space: import('../../space.js').Space, type: import('./label.js').Type, far: number, win: { w: number, h: number }, top: number,
 *   dt: number, look: import('./look.js').Look, heat: Map<string, number> | undefined, was: Kept, q: import('../../scene.js').Asks,
 *   icon: ((like: string) => string) | undefined }} Asked */
/** Everything that is seen of one thing. s: its ground, that things lie in. d: its box, half a gap smaller all round.
 * a, inside: how much of it and of what is in it is seen. label: its name when closed, or false when there is no room for
 * anything. face: what the source draws in place of what is in it. title: its name, after those that are one box with it
 * @typedef {{ id: string, name: string, title: string, kind: string, c: Chunk, i: number, s: Rect, d: Rect, depth: number,
 *   open: number, a: number, inside: number, top: number, over: string, label: Label | null | false,
 *   look: import('./look.js').Row, sign: string, head: ReturnType<typeof headOf>, held: import('./held.js').Held, face: Face | null,
 *   row: boolean, named: boolean, heads: import('./heads.js').HeadAt[], text: boolean, has: boolean, laid: boolean, lost: number, names: string[], chosen: boolean, chain: boolean }} Seen */
/** @typedef {{ id: string, d: Rect, look: import('./look.js').Row, a: number, top: number, label: Label, chosen: boolean }} SeenBundle */
/** One thing to draw. A `box` comes before what is in it and its `head` after, for a held heading lies over that
 * @typedef {{ do: 'box', n: Seen } | { do: 'head', n: Seen } | { do: 'bundle', n: SeenBundle }} Step */
/** @typedef {{ steps: Step[], shown: Shown[], byId: Map<string, Shown>, next: Kept, busy: boolean, holes: number }} Walked */
/** One thing on the way down. s: its ground. a: how much of it is seen. top: how far down headings already reach.
 * found: it is in something found. set: how its group is set. over: the names that have folded into its own.
 * chain: those that are one box with it
 * @typedef {{ h: Tree, i: number, s: Rect, depth: number, a: number, up: string | null, top: number, found: boolean,
 *   set: { label: Label, gap: number } | null, over: string, chain: { id: string, name: string, head?: number }[] }} At */

/** @param {import('../../math.js').View} view @param {Asked} o @returns {Walked} */
function walk(view, o) {
  /** @type {Walked} */
  const out = { steps: [], shown: [], byId: new Map(), busy: false, holes: 0,
    next: { open: new Map(), sizes: new Map(), packed: new Set(), fresh: new Map() } };
  const first = start(view, o);
  if (!first) return { ...out, holes: 1 };
  const rows = { room: roomFor(o.win.h, o.type.unit),
    deep: heldDepth(o.space, first.h, first.s, o.win, o.top, o.type.unit) };
  enter(first, o, rows, out);
  return out;
}
/** says what is wanted for a view, such as the end of a flight, and nothing else
 * @param {import('../../math.js').View} view @param {Asked} o */
function want(view, o) {
  const first = start(view, o);
  if (first) wantIn(first, o);
}
/** @param {import('../../math.js').View} view @param {Asked} o @returns {At | null} */
function start(view, o) {
  const h = o.space.get(o.space.source.root, 0);
  return h && { h, i: 0, s: A.place(view, { x: 0, y: 0, w: 1, h: 1 / h.c.aspect }), depth: 0, a: 1, up: null, top: o.top,
    found: false, set: null, over: '', chain: [] };
}

/** What a thing is, where it is now, and whether it is near enough for what is in it. null: nothing of it is seen
 * @param {At} p @param {Asked} o @param {boolean} asking its chunk is wanted before all that is in sight */
function meet(p, o, asking) {
  const { h, i, depth } = p, { q, win, space } = o, U = o.type.unit, c = h.c;
  const id = /** @type {string} */ (c.ids[i]), kind = kindIn(c, i), more = /** @type {number} */ (c.more[i]), under = /** @type {number[]} */ (h.kids[i]);
  const far = o.far * o.look.moves(kind, sortOf(kind, !!(under.length || more & 1)), depth).opens;
  const old = q.from && q.turn != null && q.turn < 1 && q.from.get(id);
  const s = old && !p.chain.length ? A.between(old, p.s, A.smooth(q.turn || 0)) : p.s;
  if (!A.inSight(s, win) || s.w < 1) return null;
  const split = !!(more & 1) && i > 0;
  /** what is in it has places that are kept: it needs no height for a heading, so a long row opens too */
  const keeps = !!(more & 16);
  const near = A.isNear(s, win, false, split || under.length ? far * 0.75 : far)
    && (!depth || keeps || A.head(s) >= 12.5 * U)
    && (depth < 2 || keeps || !!PARTS[kind] || !signOf(o, h, i, depth) || A.extent(s) >= 2.6 * far || A.cover(s, win) > 0.6);
  const like = c.like && c.likes ? /** @type {string} */ (c.likes[/** @type {number} */ (c.like[i])]) : '', alike = !q.like || like === q.like;
  const mine = q.found ? p.found || q.found.has(id) : alike || !like;
  const holds = !mine && !!q.under && /** @type {number} */ (q.under[id]) > 0 && (alike || !like);
  if (q.calm === 'sparse' && q.under && !mine && !holds && depth > 0) return null;
  // Keep fading children on their original projection during closing.
  const closing = !asking && !q.still && (o.was.open.get(id) || 0) > 0.5;
  const got = split && (near || closing) && space.get(id, (asking ? 0 : 10) + A.cost(s, win));
  const own = got || h, at = got ? 0 : i, kids = /** @type {number[]} */ (own.kids[at]), has = kids.length > 0;
  return { id, name: /** @type {string} */ (c.names[i]), kind, like, s, split, near, keeps: !!own.c.keeps && at === 0 && has, closing, mine, holds, own, at, kids, has,
    inner: has ? A.inner(own, at, s, depth, U, { h, i }) : null, found: mine && !!q.found };
}

/** @param {At} p @param {Asked} o */
function wantIn(p, o) {
  const m = meet(p, o, true);
  if (!m?.inner) return;
  const next = { ...p, h: m.own, up: m.id, found: m.found };
  // (one that is the same box as what is in it only stands in its way)
  if (m.inner.join) wantIn({ ...next, i: /** @type {number} */ (m.kids[0]), s: m.s, chain: [...p.chain, m] }, o);
  else if (m.near) for (const k of m.kids)
    wantIn({ ...next, i: k, s: A.child(m.inner, m.own, k), depth: p.depth + 1, chain: [] }, o);
}

/** One thing and all that is seen in it @param {At} p @param {Asked} o @param {{ deep: number, room: number }} rows
 * @param {Walked} out */
function enter(p, o, rows, out) {
  const m = meet(p, o, false);
  if (!m) return;
  const { c } = p.h, { i, depth, chain } = p, { id, s, kids, has, inner } = m, { q, was, type } = o, U = type.unit;
  const { name } = m, more = /** @type {number} */ (c.more[i]);
  /** @type {Shown} */
  const me = { id, name, kind: m.kind, chunk: c.id, i, ...s, depth, near: false, head: 0, parts: has || m.split,
    like: m.like, more, up: p.up, size: /** @type {number} */ (c.size[i]), note: /** @type {string} */ (c.notes[i]) };
  // One hit rectangle and one painted edge. Keep the logical ancestors in source order for the keyboard, breadcrumbs,
  // links and notes.
  if (inner?.join) {
    me.near = true;
    out.shown.push(me);
    out.byId.set(id, me);
    out.next.open.set(id, m.near ? 1 : 0);
    enter({ ...p, h: m.own, i: /** @type {number} */ (kids[0]), s, up: id, found: m.found, chain: [...chain, me] }, o, rows, out);
    return;
  }

  // ---- how open it is
  const gap = p.set && !p.set.label.mark ? p.set.gap : 0;
  const d = { x: s.x + gap / 2, y: s.y + gap / 2, w: s.w - gap, h: s.h - gap };
  const head = m.keeps || more & 16 ? { roof: 0, bar: 0, step: 21, tiny: false }
    : headOf(s, { depth, has, band: inner?.band || 0, gap }, U), text = !!(more & 2);
  const face = depth ? /** @type {Face | null | undefined} */ (o.space.source.face?.(id, d, o.win, q.chosen)) ?? null : null;
  // (what is drawn on a closed thing only gives way to what is in it)
  const stands = face && !(has && face.closed);
  const inside = inner && !stands && (m.near || m.closing) && !head.tiny ? brood(type, m.own, m.at, inner, {
    most: depth ? stepBelow(head.step) : 26, was: was.sizes.get(id), dt: o.dt, still: !!q.still,
    source: o.space.source, sign: k => signOf(o, m.own, k, depth + 1) }) : null;
  if (inside) {
    out.next.sizes.set(id, inside.type);
    for (const k of inside.packed) out.next.packed.add(k);
    if (inside.type.at !== inside.type.step) out.busy = true;
  }
  const can = m.near && !head.tiny && (!!stands
    || (has ? !!inside && (!depth || inside.share > 0.5 || A.cover(s, o.win) > 0.6) : text));
  const open = openness(id, p.up, head.tiny, can, o);
  out.next.open.set(id, open);
  if (open !== (can ? 1 : 0)) out.busy = true;
  me.near = open > 0.5;
  me.head = has ? head.roof : head.bar;
  for (const over of chain) over.head = me.head;
  out.shown.push(me);
  out.byId.set(id, me);
  if (id === q.hide || chain.some(n => n.id === q.hide)) return;

  // ---- what there is to draw of it
  const title = [...chain.map(n => n.name), name].join(' / '), layer = q.layer && c.layers && c.layers[q.layer];
  const a = shareSeen(p.a, id, m, o);
  /** @type {Seen} */ const n = { id, name, title, kind: m.kind, c, i, s, d, depth, open, a,
    inside: A.underOf(open) * a, top: p.top, over: p.over, head, face, text, has, laid: !!inside, lost: inside?.lost || 0,
    chosen: id === q.chosen || chain.some(k => k.id === q.chosen), chain: chain.length > 0,
    names: open > 0 ? [] : kids.slice(0, 24).map(k => /** @type {string} */ (m.own.c.names[k])), label: null,
    sign: signOf(o, p.h, i, depth), look: lookOf(o.look, { color: /** @type {string} */ (c.colors[/** @type {number} */ (c.color[i])]), kind: m.kind, holds: has || m.split, open, depth,
      layer: layer ? /** @type {number} */ (layer[i]) : -1, heat: o.heat && o.heat.get(id) || 0, state: stateOf(id, m, o),
      of: field => fieldOf(c, i, field, /** @type {Source} */ (o.space.source).thing) }),
    row: !!(more & 16), named: !!c.heads?.some(q => q.id === id && q.side === 'left' && q.at[0] >= /** @type {number} */ (c.rects[4 * i]) - 1e-6), held: m.keeps || more & 16 || face?.bare ? unheld(d, p.top, U)
      : heldAt({ s, d, head, depth, plain: m.kind === 'record' }, o.win, p.top, rows, U),
    heads: m.keeps && inner ? headsAt(m.own.c.heads || [], inner, d, o.win, p.top, U) : [] };
  n.label = labelOf(n, p.set ? p.set.label : null, o);
  if (n.face?.bare && n.label) n.label = { lines: [], size: 11 * U, weight: 500, mark: true };
  out.steps.push({ do: 'box', n });
  if (n.label === false || open <= 0) return;
  if (inside && inner && n.inside > 0.01 && !n.held.gone) {
    const { held } = n, over1 = Math.max(p.top, ...n.heads.filter(q => q.side === 'top' && q.stuck).map(q => q.y + q.h));
    const top = held.pin ? Math.max(p.top, held.y + held.h) : over1;
    for (const b of inside.bundles) {
      const on = { x: inner.x + b.x * inner.w, y: inner.y + b.y * inner.h, w: b.w * inner.w, h: b.h * inner.h };
      bundleIn(b, { s: on, top, gap: inside.gap, found: m.found, chunk: m.own.c }, n, o, out);
    }
    const over = held.folds > 0.5 ? p.over + title + ' / ' : '';
    for (const [k, label] of inside.names) enter({ h: m.own, i: k, s: A.child(inner, m.own, k), depth: depth + 1,
      a: n.inside * comeOut(/** @type {string} */ (m.own.c.ids[k]), o, out), up: id, top, found: m.found,
      set: { label, gap: inside.gap }, over, chain: [] }, o, rows, out);
  }
  out.steps.push({ do: 'head', n });
}

/** the states that rules may ask for, as bits @param {string} id @param {{ mine: boolean, found: boolean, split: boolean, has: boolean, near: boolean }} m
 * @param {Asked} o */
const stateOf = (id, { mine, found, split, has, near }, { q, heat, space }) => (id === q.chosen ? STATE.chosen : 0)
  | (id === q.pointed ? STATE.pointed : 0) | (q.changed?.has(id) ? STATE.changed : 0) | (heat?.get(id) ? STATE.live : 0)
  | (found ? STATE.lit : 0) | (mine ? 0 : STATE.pale)
  | (space.gone(id) || space.failed(id) ? STATE.failed : split && near && !has ? STATE.loading : 0);
/** @param {unknown} v @param {string} k */
const into = (v, k) => v == null ? undefined : /** @type {{ readonly [name: string]: unknown }} */ (v)[k];
/** a field of a thing by its name, for a rule: 'size', 'data.load' @param {Chunk} c its chunk @param {number} i
 * @param {string} field @param {Source['thing']} thing the thing of an id, when the source has it here @returns {unknown} */
function fieldOf(c, i, field, thing) {
  const t = thing?.(/** @type {string} */ (c.ids[i])), parts = field.split('.');
  if (t) return parts.reduce(into, /** @type {unknown} */ (t));
  const [first, ...rest] = parts;
  const up = /** @type {number} */ (c.up[i]);
  /** @type {unknown} */ let from;
  if (first === 'id') from = c.ids[i];
  else if (first === 'name') from = c.names[i];
  else if (first === 'kind') from = kindIn(c, i);
  else if (first === 'note') from = c.notes[i];
  else if (first === 'size') from = c.size[i];
  else if (first === 'up') from = up >= 0 ? c.ids[up] : null;
  else if (first === 'when') from = c.when && c.when[2 * i] != null ? [c.when[2 * i], c.when[2 * i + 1]] : undefined;
  return rest.reduce(into, from);
}

/** How open a thing is now. What was not seen before is there at once, when what it is in was not either
 * @param {string} id @param {string | null} up @param {boolean} tiny @param {boolean} can @param {Asked} o */
function openness(id, up, tiny, can, { was, q, dt }) {
  if (tiny) return 0;
  const before = was.open.get(id), first = before == null && (!up || !was.open.has(up));
  return q.still || first ? (can ? 1 : 0) : A.opening(before || 0, can, dt);
}
/** What was gathered a moment ago comes out by and by: how far it has @param {string} id @param {Asked} o
 * @param {Walked} out */
function comeOut(id, { was, q, dt }, out) {
  if (q.still || !was.packed.has(id) && !was.fresh.has(id)) return 1;
  const seen = A.opening(was.fresh.get(id) || 0, true, dt);
  if (seen < 1) {
    out.next.fresh.set(id, seen);
    out.busy = true;
  }
  return seen;
}
/** How much of a thing is seen when others are looked for. It is paled once, however deep it is, and what was asked for by
 * name never is @param {number} a @param {string} id @param {{ mine: boolean, holds: boolean, has: boolean }} m
 * @param {Asked} o */
function shareSeen(a, id, m, { q }) {
  if (q.found && q.found.has(id) && q.like) return Math.min(1, a * 4);
  const pale = m.mine || m.holds || !q.under && m.has && !q.like ? 1 : 0.25;
  return Math.max(a * pale, Math.min(a, 0.25));
}

/** The name of a closed thing: as its group is set, or as its own box allows, after the names that are one box with it.
 * false: there is no room for anything @param {Seen} n @param {Label | null} set @param {Asked} o
 * @returns {Label | null | false} */
function labelOf(n, set, { type, win }) {
  const { d, name, title } = n, U = type.unit;
  let l = set;
  if (!l && n.depth > 0 && n.open <= 0) {
    const lines = label(type, name, 11, d, 3, 500);
    if (lines) l = { lines, size: 11 * U, weight: 500 };
  }
  if (!l || !n.chain) return l;
  const room = Math.min(win.w, d.x + d.w) - Math.max(0, d.x) - 2 * padOf(d.w, U);
  if (room < 18 * U && n.open <= 0) return false;
  const size = type.wide(title, l.weight) * l.size <= room ? l.size : 11 * U;
  const rows = Math.min(2, Math.floor((d.h - 4 * U) / (size * 1.2)));
  const lines = rows > 1 && type.wide(name, l.weight) * size > room ? wrap(type, name, size, room, rows, l.weight) : [];
  if (!lines.length) lines.push(suffix(type, title, size, room, l.weight, name));
  return { ...l, sign: '', size, lines: lines.filter(Boolean) };
}

/** A box of several things that are too small @param {Bundle} b
 * @param {{ s: Rect, top: number, gap: number, found: boolean, chunk: Chunk }} at @param {Seen} up what they are in
 * @param {Asked} o @param {Walked} out */
function bundleIn(b, { s, top, gap, found, chunk }, up, { q, win, heat, look }, out) {
  if (!A.inSight(s, win)) return;
  const ids = b.ks.map(k => /** @type {string} */ (chunk.ids[k]));
  const hits = q.found ? ids.filter(z => q.found?.has(z) || q.under && /** @type {number} */ (q.under[z]) > 0).length : 0;
  if (q.calm === 'sparse' && q.under && !hits && !found) return;
  const id = up.id + ' more ' + b.ks[0];
  /** @type {Shown} */
  const me = { id, name: hits ? `${hits} found in ${b.name}` : b.name, kind: 'bundle', chunk: chunk.id, i: -1,
    x: s.x, y: s.y, w: s.w, h: s.h, depth: up.depth + 1, near: false, more: 0, up: up.id, size: 0, note: '', holds: ids };
  out.shown.push(me);
  out.byId.set(id, me);
  const hot = Math.max(0, ...ids.map(z => heat?.get(z) || 0));
  out.steps.push({ do: 'bundle', n: { id, d: { x: s.x + gap / 2, y: s.y + gap / 2, w: s.w - gap, h: s.h - gap },
    look: look.bundle(up.look, up.depth + 1, hot, id === q.chosen), a: up.inside * (q.found && !hits && !found ? 0.25 : 1), top,
    label: b.label, chosen: id === q.chosen } });
}

export { walk, want };
