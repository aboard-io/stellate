// @ts-check
// A SOURCE OF THINGS, LAID OUT: what the scene draws from. It reads the children of a thing, chooses the layout for them, and
// gives them as a chunk (ui/lib/atlas/index.d.ts), one level at a time. Over 200 things in one place are put in ranges by
// number, such as "1 – 200". A range is only for the eye: it has an id here, and `thingOf` says whose it is, so that no
// address and no command ever holds one. No page in it. MIT
import * as A from '../../math.js';
import { isColor } from '../look/color.js';
import { choose, layouts as OWN } from '../plugins/layouts.js';
import { MOST, read } from './data.js';

/** @typedef {import('../../../../../types/data.js').Source} Source */
/** @typedef {import('../../../../../types/data.js').Thing} Thing */
/** @typedef {import('../../../../../types/plugin.js').Layout} Layout */
/** @typedef {import('../../index.js').Chunk} Chunk */
/** Some of the children of a thing. to: null when nobody knows how many there are
 * @typedef {{ id: string, from: number, to: number | null }} Part */

/** what no id of a thing has in it */ const CUT = '\n';
const COLOR = '#8a8f98';
/** the color that a thing has in its data @param {Thing} t */
const colorIn = t => { const { color } = /** @type {{ color?: unknown }} */ (t.data ?? {}); return isColor(color) ? color : COLOR; };
const idOf = (/** @type {Part} */ p) => `${p.id}${CUT}${p.from}${CUT}${p.to ?? ''}`;
/** what a range is of, or null for what is a thing @param {string} id @returns {Part | null} */
function rangeOf(id) {
  const at = id.indexOf(CUT);
  if (at < 0) return null;
  const [from, to] = id.slice(at + 1).split(CUT);
  return { id: id.slice(0, at), from: Number(from), to: to ? Number(to) : null };
}
/** the thing itself, or the one that a range is of @param {string} id */
const thingOf = id => rangeOf(id)?.id ?? id;
/** The ranges that a part of a list is shown as, or null when it can be shown itself: 200 in each, or ten times that until
 * there are no more than 200 of them @param {Part} p @returns {Part[] | null} */
function rangesOf(p) {
  if (p.to === null) return [{ id: p.id, from: p.from, to: p.from + MOST }, { id: p.id, from: p.from + MOST, to: null }];
  const n = p.to - p.from;
  if (n <= MOST) return null;
  let each = MOST;
  while (n / each > MOST) each *= 10;
  return Array.from({ length: Math.ceil(n / each) }, (/** @type {undefined} */ _, i) => ({ id: p.id, from: p.from + i * each,
    to: Math.min(p.from + (i + 1) * each, /** @type {number} */ (p.to)) }));
}

/** The room for what is in a thing, under its heading. As wide at the edge as between two of them, so that no box lies on the
 * frame that it is in @param {A.Rect} r @returns {A.Rect} */
const within = r => {
  const b = A.ground(r), g = 0.01 * Math.min(r.w, r.h);
  return { x: b.x + g, y: b.y, w: b.w - 2 * g, h: b.h - g };
};

/** @param {Source} source @param {{ layouts?: Readonly<Record<string, Layout>>, layout?: (up: Thing | null) => string | undefined,
 *  aspect?: number, color?: (t: Thing) => string, kind?: (t: Thing) => string, size?: (t: Thing) => unknown,
 *  reads?: (t: Thing) => boolean, name?: string, number?: (n: number) => string }} [o] number: how one is written. layout: the name of the one for what
 *  is in a thing, when it is not to be the last that fits. kind: the kind that a thing is of, when it does not say it itself.
 *  size: the weight of a thing, from its kind. reads: whether its kind makes a page of it. aspect: the width of everything over its height. name: what everything
 *  is called until the source has said it */
function laid(source, o = {}) {
  /** @type {Readonly<Record<string, Layout>>} */ const all = o.layouts || OWN;
  const number = o.number || (n => n.toLocaleString('en')), color = o.color || colorIn;
  const kindOf = o.kind || (t => t.kind);
  const weightOf = (/** @type {Thing} */ t) => { const v = o.size?.(t); return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : t.size; };
  /** the width of each over its height, which what is in it is laid for @type {Map<string, number>} */
  const shapes = new Map([[source.root, o.aspect || 1.6]]);
  /** what was given, and the things in each @type {Map<string, readonly string[]>} */ const made = new Map();
  /** where they were put, for the layout that wants them to stay. Only of what is in `made`
   * @type {Map<string, import('../../../../../types/plugin.js').Laid & { by: Layout }>} */ const put = new Map();
  const MAX_SHAPES = 10000, MAX_MADE = 2000;
  const keepShape = (/** @type {string} */ k, /** @type {number} */ v) => {
    shapes.delete(k);
    shapes.set(k, v);
    if (shapes.size > MAX_SHAPES) for (const old of shapes.keys()) if (old !== source.root) { shapes.delete(old); break; }
  };
  const keepMade = (/** @type {string} */ k, /** @type {readonly string[]} */ v) => {
    made.delete(k);
    made.set(k, v);
    if (made.size > MAX_MADE) {
      const old = /** @type {string} */ (made.keys().next().value);
      made.delete(old);
      put.delete(old);
    }
  };
  /** @type {Set<(ids: string[]) => void>} */ const watching = new Set();
  const data = read(source, { changed, name: o.name });

  /** @param {string[]} ids */
  const say = ids => { if (ids.length) for (const f of [...watching]) f(ids); };
  /** @param {import('../../../../../types/data.js').SourceChange} c */
  function changed(c) {
    if (c.type === 'reset') return say([...made.keys()]);
    if (c.type === 'children') return say([...made.keys()].filter(k => thingOf(k) === c.id));
    const ids = new Set(c.type === 'patch' ? c.items.map(q => q.id) : c.ids);
    say([...made].filter(([k, l]) => ids.has(thingOf(k)) || l.some(id => ids.has(id))).map(([k]) => k));
  }
  /** the shape of a thing is known when what it is in has been laid @param {string} id @param {AbortSignal} [signal] */
  async function shapeOf(id, signal) {
    if (!shapes.has(id)) for (const up of await path(id, signal)) if (!shapes.has(id)) await chunk(up, signal);
    return shapes.get(id) || 1;
  }
  /** @param {string} id @param {AbortSignal} [signal] @returns {Promise<Chunk>} */
  async function chunk(id, signal) {
    const shape = await shapeOf(id, signal), part = rangeOf(id) || { id, from: 0, to: /** @type {number | null} */ (null) };
    const knownTotal = data.total(part.id);
    const preEnd = part.to === null ? knownTotal : knownTotal === null ? part.to : Math.min(part.to, knownTotal);
    const preRanges = preEnd !== null && preEnd - part.from > MOST ? rangesOf({ ...part, to: preEnd }) : null;
    const first = preRanges ? null : await data.range(part.id, { from: part.from, limit: MOST }, signal);
    signal?.throwIfAborted();
    const total = first ? first.total : knownTotal;
    const end = part.to === null ? total : total === null ? part.to : Math.min(part.to, total);
    const ranges = preRanges || rangesOf({ ...part, to: end });
    const got = /** @type {import('../../../../../types/data.js').Range} */ (first);
    const things = ranges ? ranges.map(rangeThing)
      : o.size ? got.things.map(t => { const s = weightOf(t); return s === t.size ? t : { ...t, size: s }; }) : got.things;
    const layout = ranges ? all['rows'] || OWN.rows : choose(all, things, o.layout?.(data.thing(part.id)));
    // (where things keep their places, the layout has all of it)
    const keeps = layout.small === 'keep', high = keeps && id === source.root ? Math.max(1, layout.tall?.(things) || 1) : 1;
    const aspect = shape / high, whole = { x: 0, y: 0, w: 1, h: 1 / aspect };
    const box = keeps ? whole : within(whole);
    const own = data.thing(part.id), room = { w: box.w, h: box.h }, had = put.get(id), was = had?.by === layout ? had : null;
    const quads = things.length ? layout.place(things, room, own, was) : [];
    put.set(id, { things, box: room, quads, by: layout });
    const name = rangeOf(id) ? named(part) : own?.name ?? id;
    /** @type {string[]} */ const other = [];
    things.forEach((t, i) => {
      const [,, w, h] = /** @type {import('../../../../../types/plugin.js').Quad} */ (quads[i]), shape = w / h, was = shapes.get(t.id);
      keepShape(t.id, shape);
      if (was !== undefined && Math.abs(was / shape - 1) > 1e-9 && made.has(t.id)) other.push(t.id);
    });
    keepMade(id, things.map(t => t.id));
    const plain = asChunk(id, name, own, things, quads, box, aspect, total);
    const c = keeps ? kept(plain, layout.heads?.(things, { w: box.w, h: box.h }, own) || [], aspect, high > 1) : plain;
    // (what is in a box that has another shape now is laid again)
    if (other.length) queueMicrotask(() => say(other));
    return c;
  }
  /** the same chunk with places that are kept, and the names of its rows and columns @param {Chunk} c
   * @param {readonly import('../../../../../types/plugin.js').Head[]} heads @param {number} aspect @param {boolean} tall higher than the window @returns {Chunk} */
  function kept(c, heads, aspect, tall) {
    const { rev, ...rest } = c, more = c.more.map((m, i) => i ? m | 4 : m);
    const l = heads.map(q => ({ ...q, at: /** @type {const} */ ([q.at[0], q.at[1] * aspect, q.at[2], q.at[3] * aspect]) }));
    const next = { ...rest, more, keeps: true, heads: l, ...(tall ? { tall } : {}) };
    return { ...next, rev: hash(rev + JSON.stringify(l) + (tall ? 'tall' : '')) };
  }
  const named = (/** @type {Part} */ p) => p.to === null ? `${number(p.from + 1)} –` : `${number(p.from + 1)} – ${number(p.to)}`;
  /** @param {Part} p @returns {Thing} */
  const rangeThing = p => ({ id: idOf(p), name: named(p), kind: '', size: p.to === null ? MOST : p.to - p.from, up: p.id,
    count: p.to === null ? MOST : p.to - p.from });
  /** @param {string} id @param {string} name @param {Thing | null} own @param {readonly Thing[]} things
   * @param {readonly import('../../../../../types/plugin.js').Quad[]} quads @param {A.Rect} box @param {number} aspect @param {number | null} total
   * @returns {Chunk} */
  function asChunk(id, name, own, things, quads, box, aspect, total) {
    const kinds = [...new Set([own ? kindOf(own) : '', ...things.map(kindOf)])];
    const paints = things.map(color), colors = [...new Set([own ? color(own) : COLOR, ...paints])];
    const keeping = (/** @type {Thing} */ t) => { const n = o.layout?.(t); return !!n && all[n]?.small === 'keep'; };
    const has = (/** @type {Thing} */ t) => (t.count ? 1 : 0) | (t.count && keeping(t) ? 16 : 0) | ((source.content || o.reads?.(t)) && !t.count ? 2 : 0);
    const round = (/** @type {number} */ x) => Math.round(x * 1e9) / 1e9;
    /** @type {Omit<Chunk, 'rev'>} */ const c = { v: 1, id, aspect, ids: [id, ...things.map(t => t.id)],
      up: [-1, ...things.map(() => 0)], names: [name, ...things.map(t => t.name)],
      rects: [0, 0, 1, 1, ...quads.flatMap(([x, y, w, h]) =>
        [round(box.x + x), round((box.y + y) * aspect), round(w), round(h * aspect)])],
      kinds, kind: [0, ...things.map(t => kinds.indexOf(kindOf(t)))], colors, color: [0, ...paints.map(p => colors.indexOf(p))],
      more: [things.length ? 1 : 0, ...things.map(has)], size: [own?.size ?? total ?? things.length, ...things.map(t => t.size)],
      // (what is said beside a name is what it has in it. A size only asks for room)
      much: [total ?? things.length, ...things.map(t => t.count > 1 ? t.count : 0)],
      notes: [own?.note || '', ...things.map(t => t.note || '')],
      ...(things.some(t => t.when) ? { when: [null, null, ...things.flatMap(t => t.when ? [...t.when] : [null, null])] } : {}) };
    return { ...c, rev: hash(JSON.stringify(c)) };
  }
  /** the chunks down to the one that a thing is drawn in @param {string} id @param {AbortSignal} [signal] */
  async function path(id, signal) {
    const q = { signal: signal || new AbortController().signal }, part = rangeOf(id), out = /** @type {string[]} */ ([]);
    const at = source.locate ? await source.locate(thingOf(id), q) : null;
    const way = at ? [...at.path] : wayOf(thingOf(id));
    if (part) way.push(part.id);
    for (const [i, up] of way.entries()) {
      out.push(up);
      const next = way[i + 1] ?? (part ? null : id);
      const n = next === null ? part?.from : i === way.length - 1 && at ? at.at : (await source.locate?.(String(next), q))?.at;
      out.push(...await between(up, n ?? 0, next === null ? id : '', signal));
    }
    return out;
  }
  /** the way to a thing that is here, when the source cannot say it @param {string} id */
  function wayOf(id) {
    /** @type {string[]} */ const out = [];
    for (let t = data.thing(id); t && t.up !== null; t = data.thing(t.up)) out.unshift(t.up);
    return out.length || id === source.root ? out : [source.root];
  }
  /** the ranges over the child with this number, from the outside in, or down to one of them @param {string} id @param {number} at
   * @param {string} last @param {AbortSignal} [signal] */
  async function between(id, at, last, signal) {
    const { total } = await data.range(id, { from: 0, limit: MOST }, signal), out = /** @type {string[]} */ ([]);
    /** @type {Part | undefined} */ let p = { id, from: 0, to: total };
    for (let l = rangesOf(p); l; l = p && rangesOf(p)) {
      p = l.find(q => at >= q.from && (q.to === null || at < q.to));
      if (!p || idOf(p) === last) break;
      out.push(idOf(p));
    }
    return out;
  }

  return {
    root: source.root, data, chunk, path, thingOf, rangeOf, /** there is content to ask for */ has: !!source.content,
    /** @param {string} id @param {number} [from] @param {AbortSignal} [signal] @returns {Promise<import('../../../../../types/data.js').Content>} */
    async content(id, from = 0, signal) {
      if (!source.content) throw Error('This source has no content');
      return source.content(thingOf(id), { from, signal: signal || new AbortController().signal });
    },
    /** @param {string} words @param {number} [limit] @param {AbortSignal} [signal] */
    async search(words, limit = 30, signal) {
      const l = await source.search?.(words, { limit, signal: signal || new AbortController().signal }) || [];
      return l.map((h, i) => ({ id: h.id, name: h.name, kind: h.kind || '', path: [...h.path || []], score: l.length - i }));
    },
    /** @param {(ids: string[]) => void} f */
    watch(f) { watching.add(f); return () => { watching.delete(f); }; },
    /** everything is laid out again: another layout is wanted */
    again() { say([...made.keys()]); },
    close() { watching.clear(); data.close(); },
  };
}
/** @param {string} s */
function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; ++i) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16);
}

export { COLOR, laid, rangeOf, rangesOf, thingOf };
