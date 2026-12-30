// @ts-check
// WHAT IS KNOWN OF A SOURCE, AND WHAT IS ASKED (types/data.d.ts: Data; docs/LIBRARY.md, decision 16). Children by range, what
// is in a thing, things by id and links. Who asks is told at once what there is, and again at each change, until it stops.
// What several ask for is loaded once, and what nobody asks for any more is given up. A page of an old order is dropped, and a
// newer order moves all the pages on. No page of a browser in it. MIT
import { FaultError as AtlasError, fault, faultOf } from '../../../command-graph/faults.js';
import { frozen, list } from '../../../command-graph/json.js';
import { wrongIn } from '../sources/pages.js';

/** @typedef {import('../../../../../types/data.js').Source} Source */
/** @typedef {import('../../../../../types/data.js').Item} Item */
/** @typedef {import('../../../../../types/data.js').Thing} Thing */
/** @typedef {import('../../../../../types/data.js').Range} Range */
/** @typedef {import('../../../../../types/data.js').Page} Page */
/** @typedef {import('../../../../../types/fault.js').Fault} Fault */
/** @typedef {import('../../../../../types/data.js').SourceChange} SourceChange */
/** what is heard of. loaded: something has come that was asked for, or has not @typedef {SourceChange | { type: 'loaded' }} Heard */
/** @template T @typedef {(r: import('../../../../../types/data.js').Reading<T>) => void} Tell */
/** One who looks at a part of a list. was: what it was told last that was all there
 * @typedef {{ from: number, limit: number, tell: Tell<Range>, was: Range | null }} Looks */
/** One who looks at some things @typedef {{ ids: readonly string[], tell: Tell<readonly Thing[]>, state: string, fault: Fault | null }} Watches */
/** The children of one thing, as far as they are here. rev: the order they are in; null before the first page has come.
 * started: whether the first page of this rev has arrived. cursor: what the next page is asked with, when it cannot go by number.
 * going: what is on its way, by its first number. old: how many pages of an old order came one after another. used: when it was last looked at
 * @typedef {{ id: string, rev: number | null, started: boolean, total: number | null, byIndex: Map<number, string>,
 *   byId: Map<string, number>, top: number, cursor: string | null, going: Map<number, AbortController>, bad: Map<number, Fault>,
 *   looks: Set<Looks>, old: number, wait: ReturnType<typeof setTimeout> | undefined, used: number }} List */

/** the most that is given at a time, and asked for at a time */ const MOST = 200;
const part = (/** @type {string} */ name) => name.replace(/[%/]/g, c => c === '%' ? '%25' : '%2F');

const NONE = /** @type {readonly string[]} */ (Object.freeze([]));
/** @param {Source} source @param {{ keep?: number, changed?: (change: SourceChange) => void, name?: string | undefined }} [o] keep: about how many
 *  things are held that nobody looks at. changed: told what the source says has changed, after it is known here. name: what
 *  everything is called until the source has said it */
function read(source, o = {}) {
  const keep = o.keep ?? 20000;
  /** @type {Map<string, Thing>} */ const things = new Map();
  /** @type {Map<string, List>} */ const lists = new Map();
  /** who looks at things by id @type {Set<Watches>} */
  const looks = new Set();
  /** what is currently being fetched by get()/locate(), shared across callers @type {Map<string, AbortController>} */
  const getting = new Map();
  /** @type {Map<AbortController, Set<string>>} */ const batches = new Map();
  let epoch = 0;
  /** what is not there, so that it is not asked for again @type {Set<string>} */ const gone = new Set();
  const contents = shared((/** @type {string} */ key, signal) => {
    const at = key.indexOf(' '), id = key.slice(at + 1);
    if (!source.content) throw lacks('content', id);
    return source.content(id, { from: Number(key.slice(0, at)), signal });
  }, 'content');
  const joins = shared((id, signal) => source.links ? source.links(id, { signal }) : Promise.resolve([]), 'links');
  let tick = 0, shut = false;
  /** @type {Set<(change: Heard) => void>} */ const hears = new Set();
  /** @param {Heard} c */
  const heard = c => { for (const f of [...hears]) f(c); };
  const top = Object.freeze({ id: source.root, name: o.name ?? source.root, kind: '', size: 1, up: null, count: 1 });
  /** @param {string} id @returns {Thing | null} */
  const thing = id => things.get(id) ?? (id === source.root ? top : null);

  // ---- things
  /** @param {Item} q @param {string | null} up @returns {Thing} */
  function thingOf(q, up) {
    const { children, ...facts } = q, id = idOf(q, up), was = things.get(id);
    const count = list(children) ? children.length : children ? lists.get(id)?.total ?? q.count ?? 1 : 0;
    const size = Number.isFinite(q.size) && /** @type {number} */ (q.size) >= 0 ? /** @type {number} */ (q.size) : 1;
    const t = frozen({ ...facts, id, name: String(q.name ?? id), kind: q.kind ?? '', size, up, count });
    if (list(children)) given(id, children, was);
    return t;
  }
  /** (the same thing has the same id, always: from the names on the way to it when it says none)
   * @param {Item} q @param {string | null} up */
  const idOf = (q, up) => q.id != null ? String(q.id)
    : up === null || up === source.root ? part(q.name) : up + '/' + part(q.name);
  /** children that came with the thing itself are not asked for @param {string} id @param {readonly Item[]} items
   * @param {Thing | undefined} was */
  function given(id, items, was) {
    const l = listOf(id);
    if (was && l.rev !== null && l.rev >= 0) return;
    l.byIndex.clear();
    l.byId.clear();
    items.forEach((k, i) => { const cid = put(k, id); l.byIndex.set(i, cid); l.byId.set(cid, i); });
    l.top = items.length;
    l.total = items.length;
    l.rev = -1;
    l.started = true;
  }
  const put = (/** @type {Item} */ q, /** @type {string | null} */ up) => {
    const t = thingOf(q, up);
    things.set(t.id, t);
    gone.delete(t.id);
    return t.id;
  };

  // ---- lists
  /** @param {string} id @returns {List} */
  function listOf(id) {
    let l = lists.get(id);
    if (!l) lists.set(id, l = { id, rev: null, started: false, total: null, byIndex: new Map(), byId: new Map(), top: 0,
      cursor: null, going: new Map(), bad: new Map(), looks: new Set(), old: 0, wait: undefined, used: ++tick });
    return l;
  }
  /** what is missing first in a part of a list, or -1 @param {List} l @param {number} from @param {number} limit */
  function missing(l, from, limit) {
    const end = Math.min(from + limit, l.total ?? Infinity);
    if (!l.started) return from;
    for (let i = from; i < end; ++i) if (!l.byIndex.has(i)) return i;
    return -1;
  }
  /** Where the page begins that brings this one. Pages lie beside each other, whoever looks where; of one that came short the
   * rest is asked for @param {List} l @param {number} i */
  function pageOf(l, i) {
    if (!l.started) return 0;
    return l.cursor !== null ? l.top : missing(l, i - i % MOST, MOST);
  }
  /** The pages that are wanted now, by their first number. The first page is always the first that is asked for: it says how
   * many there are, and whether the others go by number @param {List} l */
  function wanted(l) {
    /** @type {Set<number>} */ const out = new Set();
    for (const q of l.looks) {
      if (!l.started) { out.add(0); continue; }
      const at = missing(l, q.from, q.limit);
      if (at < 0) continue;
      if (l.cursor !== null) { out.add(l.top); continue; }
      const end = Math.min(q.from + q.limit, l.total ?? Infinity);
      for (let i = at; i < end; i = (Math.floor(i / MOST) + 1) * MOST) {
        if (missing(l, i, Math.min(MOST - i % MOST, end - i)) >= 0) out.add(pageOf(l, i));
      }
    }
    return out;
  }
  /** asks for what is wanted, and gives up what is not @param {List} l */
  function ask(l) {
    if (shut || l.wait) return;
    const want = wanted(l);
    for (const [at, stop] of l.going) if (!want.has(at)) { l.going.delete(at); stop.abort(); }
    for (const at of want) if (!l.going.has(at) && !l.bad.has(at)) load(l, at);
    if (!l.looks.size) trim();
  }
  /** @param {List} l @param {number} from */
  async function load(l, from) {
    const stop = new AbortController(), limit = MOST - (l.cursor === null ? from % MOST : 0);
    const q = { from, limit, ...(l.cursor === null || !from ? {} : { cursor: l.cursor }), signal: stop.signal };
    l.going.set(from, stop);
    let more = true;
    try {
      const page = await source.children(l.id, q);
      if (stop.signal.aborted || shut) return;
      const wrong = wrongIn(page, l.id, q);
      if (wrong) throw new AtlasError([wrong]);
      l.going.delete(from);
      more = take(l, from, limit, page);
    } catch (e) {
      if (stop.signal.aborted || shut) return;
      l.going.delete(from);
      l.bad.set(from, /** @type {Fault} */ (faultOf(e, found => fault('source.failed', `children("${l.id}", { from: ${from}, limit: ${limit} })`,
        found, 'a page: { items, total, rev }', 'Look at what the source does with this id, and ask again', e))));
    }
    // (what is loaded is told of, and then what is still missing is asked for)
    if (more) ask(l);
    for (const k of [...l.looks]) tell(l, k);
    heard({ type: 'loaded' });
  }
  /** a page has come @param {List} l @param {number} from @param {number} limit @param {Page} p @returns {boolean} */
  function take(l, from, limit, p) {
    if (l.rev !== null && p.rev < l.rev) {
      if (++l.old < 4) {
        clearTimeout(l.wait);
        l.wait = setTimeout(() => { l.wait = undefined; if (!shut) ask(l); }, 15 * l.old);
        return false;
      }
      l.old = 0;
      throw new AtlasError([fault('source.old', `children("${l.id}")`, `its pages say rev ${p.rev}, and ${l.rev} was there before.`,
        'a rev that never goes down', 'Keep one number for each list, and add 1 when its children or their order change')]);
    }
    l.old = 0;
    const hadCursor = l.cursor !== null;
    if (l.rev === null || p.rev > l.rev) {
      start(l, p.rev);
      if (from > 0 && (hadCursor || p.cursor !== undefined)) return true;
    }
    if (!p.items.length && from < (p.total ?? 0)) throw new AtlasError([fault('source.short', `children("${l.id}", { from: ${from} })`,
      `nothing came, and there are ${p.total}.`, 'the things from that number on', 'items: list.slice(from, from + limit)')]);
    const ids = p.items.map(q => idOf(q, l.id)), pageSeen = /** @type {Set<string>} */ (new Set());
    ids.forEach((id, i) => {
      const at = l.byId.get(id);
      if (at !== undefined && at !== from + i || pageSeen.has(id)) throw new AtlasError([
        fault('source.twice', `children("${l.id}")`, `more than one thing in it has the id "${id}".`,
          'an id of its own for each thing', "id: row.key, the field that is different in every row. Or: does it look at `from`?")]);
      pageSeen.add(id);
    });
    p.items.forEach((q, i) => {
      const idx = from + i, old = l.byIndex.get(idx);
      if (old !== undefined) l.byId.delete(old);
      const id = put(q, l.id);
      l.byIndex.set(idx, id);
      l.byId.set(id, idx);
    });
    if (from === 0) l.started = true;
    const end = from + p.items.length, more = p.cursor !== undefined;
    if (end > l.top) l.top = end;
    l.cursor = p.cursor ?? null;
    if (p.total !== undefined) l.total = p.total;
    else if (!more && (p.items.length < limit || hadCursor)) l.total = end;
    if (more && p.total === undefined) l.total = null;
    counted(l);
    return true;
  }
  /** a list begins again, in another order @param {List} l @param {number | null} rev */
  function start(l, rev) {
    clearTimeout(l.wait);
    l.wait = undefined;
    for (const stop of l.going.values()) stop.abort();
    l.going.clear();
    l.bad.clear();
    l.byIndex.clear();
    l.byId.clear();
    Object.assign(l, { rev, started: false, top: 0, cursor: null, total: null });
  }
  /** how many are in a thing is known when they have been asked for @param {List} l */
  function counted(l) {
    const t = things.get(l.id);
    if (!t || l.total === null || t.count === l.total) return;
    things.set(l.id, Object.freeze({ ...t, count: l.total }));
    touched([l.id]);
  }
  /** what one who looks is told now @param {List} l @param {Looks} q */
  function tell(l, q) {
    if (!l.looks.has(q)) return;
    const at = missing(l, q.from, q.limit);
    if (at < 0) {
      const end = Math.min(q.from + q.limit, l.total ?? Infinity);
      /** @type {Thing[]} */ const items = [];
      for (let i = q.from; i < end; ++i) items.push(/** @type {Thing} */ (things.get(/** @type {string} */ (l.byIndex.get(i)))));
      q.was = Object.freeze({ from: q.from, total: l.total, things: Object.freeze(items) });
      q.tell({ state: 'ready', value: q.was });
      return;
    }
    const bad = l.bad.get(pageOf(l, at));
    if (!bad) q.tell({ state: 'loading', value: q.was });
    else q.tell({ state: 'failed', value: q.was, fault: bad, retry() {
      l.bad.clear();
      ask(l);
      for (const k of [...l.looks]) tell(l, k);
    } });
  }
  /** those who look at some things hear of them @param {readonly string[]} ids */
  function touched(ids) {
    const set = new Set(ids), ups = new Set(ids.map(id => things.get(id)?.up));
    for (const up of ups) {
      const l = up != null && lists.get(up);
      if (!l) continue;
      /** @type {number[]} */ const hit = [];
      for (const id of set) { const idx = l.byId.get(id); if (idx !== undefined) hit.push(idx); }
      if (hit.length) for (const q of [...l.looks]) if (hit.some(idx => idx >= q.from && idx < q.from + q.limit)) tell(l, q);
    }
    for (const q of [...looks]) if (q.ids.some(id => set.has(id))) show(q);
  }
  /** what nobody has looked at for longest goes, when there is much of it */
  function trim() {
    if (things.size <= keep) return;
    const l = [...lists.values()].filter(q => !q.looks.size && !q.going.size && q.rev !== -1).sort((a, b) => a.used - b.used);
    for (const q of l) {
      if (things.size <= keep * 0.8) return;
      forget(q);
    }
  }
  /** @param {List} l @param {Set<string>} [heldIds] */
  function forget(l, heldIds) {
    if (!heldIds) { heldIds = new Set(); for (const q of looks) for (const id of q.ids) heldIds.add(id); }
    lists.delete(l.id);
    for (const id of l.byId.keys()) {
      const under = lists.get(id);
      if (under?.looks.size || heldIds.has(id)) continue;
      if (under) forget(under, heldIds);
      things.delete(id);
    }
  }

  // ---- things by id
  /** @param {Watches} q */
  function show(q) {
    if (!looks.has(q)) return;
    const here = q.ids.flatMap(id => thing(id) || []);
    const all = q.ids.every(id => thing(id) !== null || gone.has(id));
    if (q.fault && !all) q.tell({ state: 'failed', value: here, fault: q.fault, retry() { q.fault = null; fetch(q); show(q); } });
    else q.tell({ state: all ? 'ready' : 'loading', value: here });
  }
  /** drops in-flight get()/locate() requests that nobody wants any more */
  function abortUnused() {
    /** @type {Set<string>} */ const wantedIds = new Set();
    for (const q of looks) for (const id of q.ids) wantedIds.add(id);
    for (const [stop, batch] of [...batches]) {
      for (const id of [...batch]) if (!wantedIds.has(id)) { batch.delete(id); if (getting.get(id) === stop) getting.delete(id); }
      if (!batch.size) { batches.delete(stop); stop.abort(); }
    }
  }
  /** loads one thing via locate() + children() when a source has no get()
   * @param {string} id @param {AbortSignal} signal */
  async function byLocate(id, signal) {
    const loc = await source.locate?.(id, { signal });
    if (!loc || signal.aborted) return;
    const parent = loc.path.at(-1);
    if (parent === undefined) return;
    const at = loc.at;
    if (at !== undefined) {
      await once(f => children(parent, { from: Math.floor(at / MOST) * MOST, limit: MOST }, f), signal);
      return;
    }
    for (let from = 0; !signal.aborted && !things.has(id); from += MOST) {
      /** @type {Range} */ const r = await once(f => children(parent, { from, limit: MOST }, f), signal);
      if (!r.things.length || r.total !== null && from + r.things.length >= r.total) break;
    }
  }
  /** @param {Watches} q */
  async function fetch(q) {
    const ids = q.ids.filter(id => !thing(id) && !gone.has(id) && !getting.has(id));
    if (ids[0] === undefined || shut) return;
    const stop = new AbortController(), myEpoch = epoch, batch = new Set(ids);
    for (const id of ids) getting.set(id, stop);
    batches.set(stop, batch);
    /** @type {Fault | null} */ let failed = null;
    try {
      if (source.get) {
        const items = await source.get(ids, { signal: stop.signal });
        if (stop.signal.aborted || shut || myEpoch !== epoch) return;
        const ups = await Promise.all(items.map(k => source.locate?.(String(k.id), { signal: stop.signal })));
        if (stop.signal.aborted || shut || myEpoch !== epoch) return;
        items.forEach((k, i) => {
          const id = String(k.id);
          if (getting.get(id) === stop && !things.has(id)) put(k, ups[i]?.path.at(-1) ?? null);
        });
        for (const id of ids) if (getting.get(id) === stop && !things.has(id)) gone.add(id);
      } else if (source.locate) {
        await Promise.all(ids.map(id => byLocate(id, stop.signal)));
        if (stop.signal.aborted || shut || myEpoch !== epoch) return;
        for (const id of ids) if (getting.get(id) === stop && !thing(id)) gone.add(id);
      } else throw lacks('get', ids[0]);
    } catch (e) {
      if (stop.signal.aborted || shut || myEpoch !== epoch) return;
      failed = /** @type {Fault} */ (faultOf(e, found => fault('source.failed', `get(["${ids[0]}"…])`, found, 'a list of the things that are there',
        'Leave out what is gone, and throw only when they cannot be had now', e)));
    } finally {
      batches.delete(stop);
      for (const id of ids) if (getting.get(id) === stop) getting.delete(id);
    }
    if (stop.signal.aborted || shut || myEpoch !== epoch) return;
    const set = new Set(ids);
    for (const k of [...looks]) if (k.ids.some(id => set.has(id))) {
      if (failed) k.fault = failed;
      show(k);
    }
    heard({ type: 'loaded' });
  }

  // ---- what changes at the source
  const deaf = source.watch?.(c => {
    if (shut) return;
    if (c.type === 'patch') patch(c.items);
    else if (c.type === 'children') {
      gone.clear();
      const l = lists.get(c.id);
      if (l && (l.rev === null || c.rev > l.rev)) again(l, c.rev);
    } else if (c.type === 'remove') remove(c.ids);
    else reset();
    o.changed?.(c);
    heard(c);
  });
  /** the list is asked for again, and until it comes what was there is still shown @param {List} l @param {number | null} rev */
  function again(l, rev) {
    start(l, rev);
    if (rev !== null) Object.assign(l, { rev });
    ask(l);
    for (const q of [...l.looks]) tell(l, q);
  }
  /** @param {readonly (Partial<Item> & { id: string })[]} items */
  function patch(items) {
    const known = items.filter(q => things.has(q.id));
    for (const { children, ...facts } of known) {
      const was = /** @type {Thing} */ (things.get(facts.id)), next = /** @type {{ -readonly [K in keyof Thing]: Thing[K] }} */ ({ ...was, ...facts });
      next.name = String(next.name ?? next.id);
      next.kind ??= '';
      if (!Number.isFinite(next.size) || next.size < 0) next.size = 1;
      if (children && !was.count) next.count = lists.get(was.id)?.total ?? 1;
      things.set(was.id, frozen(next));
    }
    const ids = known.map(q => q.id);
    contents.changed(key => ids.includes(key.slice(key.indexOf(' ') + 1)));
    joins.changed(id => ids.includes(id));
    touched(ids);
  }
  /** @param {readonly string[]} ids */
  function remove(ids) {
    const set = new Set(ids);
    /** @type {Set<List>} */ const from = new Set();
    for (const id of ids) {
      const stop = getting.get(id);
      if (stop) {
        getting.delete(id);
        const batch = batches.get(stop);
        if (batch) { batch.delete(id); if (!batch.size) { batches.delete(stop); stop.abort(); } }
      }
      const l = lists.get(things.get(id)?.up ?? '');
      if (l) from.add(l);
      const own = lists.get(id);
      things.delete(id);
      gone.add(id);
      if (!own) continue;
      start(own, null);
      own.total = 0;
      own.rev = -1;
      own.started = true;
      for (const q of [...own.looks]) tell(own, q);
    }
    for (const l of from) {
      // (what is not here yet has a number too, and keeps its place in the count)
      /** @type {number[]} */ const dropped = [];
      for (const id of set) { const idx = l.byId.get(id); if (idx !== undefined) dropped.push(idx); }
      if (dropped.length) {
        dropped.sort((a, b) => a - b);
        /** @type {Map<number, string>} */ const nextByIndex = new Map();
        /** @type {Map<string, number>} */ const nextById = new Map();
        const shift = (/** @type {number} */ idx) => {
          let lo = 0, hi = dropped.length;
          while (lo < hi) { const mid = (lo + hi) >> 1; if (/** @type {number} */ (dropped[mid]) < idx) lo = mid + 1; else hi = mid; }
          return lo;
        };
        for (const [idx, id] of l.byIndex) {
          if (set.has(id)) continue;
          const n = idx - shift(idx);
          nextByIndex.set(n, id);
          nextById.set(id, n);
        }
        l.byIndex = nextByIndex;
        l.byId = nextById;
        l.top = Math.max(0, l.top - dropped.length);
        if (l.total !== null) l.total = Math.max(0, l.total - dropped.length);
      }
      counted(l);
      ask(l);
      for (const q of [...l.looks]) tell(l, q);
    }
    for (const q of [...looks]) if (q.ids.some(id => set.has(id))) show(q);
  }
  function reset() {
    ++epoch;
    for (const stop of batches.keys()) stop.abort();
    batches.clear();
    getting.clear();
    things.clear();
    gone.clear();
    for (const l of [...lists.values()]) if (l.looks.size) again(l, null); else { start(l, null); lists.delete(l.id); }
    contents.changed(() => true);
    joins.changed(() => true);
    for (const q of [...looks]) { q.fault = null; fetch(q); show(q); }
  }

  /** @param {string} id @param {{ from: number, limit: number }} q @param {Tell<Range>} tellIt */
  function children(id, q, tellIt) {
    const from = Math.max(0, Math.floor(q.from) || 0), limit = Math.max(1, Math.min(MOST, Math.floor(q.limit) || MOST));
    const l = listOf(id);
    /** @type {Looks} */ const look = { from, limit, tell: tellIt, was: null };
    l.looks.add(look);
    l.used = ++tick;
    const stop = () => { if (l.looks.delete(look)) ask(l); };
    try { ask(l); tell(l, look); } catch (e) { stop(); throw e; }
    return stop;
  }
  return {
    source, children,
    /** @param {string} id @param {{ from: number }} q @param {Tell<import('../../../../../types/data.js').Content>} f */
    content: (id, q, f) => contents.look(`${Math.max(0, q?.from || 0)} ${id}`, f),
    /** @param {readonly string[]} ids @param {Tell<readonly Thing[]>} f */
    things(ids, f) {
      /** @type {Watches} */ const q = { ids: [...ids], tell: f, state: '', fault: null };
      looks.add(q);
      const end = () => { if (looks.delete(q)) abortUnused(); };
      try { fetch(q); show(q); } catch (e) { end(); throw e; }
      return end;
    },
    /** @param {string} id @param {Tell<readonly import('../../../../../types/data.js').Link[]>} f */
    links: (id, f) => joins.look(id, f),
    /** a thing that is here. Everything always is, though it may have no more than its name @param {string} id */
    thing,
    /** all that is here */ all: () => things.values(),
    /** the ids of what is in it, as far as they are here, in their order @param {string} id @returns {readonly string[]} */
    kids(id) {
      const l = lists.get(id);
      return l ? [...l.byIndex.entries()].sort((a, b) => a[0] - b[0]).map(e => e[1]) : NONE;
    },
    /** how many are in it, or null while that is not known @param {string} id */
    total: id => lists.get(id)?.total ?? null,
    /** which of them has this number, or null when it is not here @param {string} id @param {number} i */
    nth: (id, i) => lists.get(id)?.byIndex.get(i) ?? null,
    /** its number among the others, or -1 when it is not here @param {string} id */
    at: id => lists.get(things.get(id)?.up ?? '')?.byId.get(id) ?? -1,
    /** what it is in, or null: for everything, and for what is not here @param {string} id */
    up: id => things.get(id)?.up ?? null,
    /** from everything down to it, and it, as far up as it is known @param {string} id */
    way(id) {
      /** @type {Thing[]} */ const l = [];
      for (let t = thing(id); t && !l.includes(t); t = t.up === null ? null : thing(t.up)) l.unshift(t);
      return l;
    },
    /** 'here', 'gone' when the source has said that there is no such thing, or 'asked' when it has to be asked for
     * @param {string} id @returns {'here' | 'gone' | 'asked'} */
    is: id => thing(id) ? 'here' : gone.has(id) || (!source.get && !source.locate) ? 'gone' : 'asked',
    /** where a thing is that is not here: what it is in, from everything down, each with its number in the one before
     * @param {string} id @param {AbortSignal} signal @returns {Promise<{ id: string, at: number }[] | null>} */
    async find(id, signal) {
      const l = await source.locate?.(id, { signal });
      if (!l) return null;
      const ids = [...l.path.slice(1), id], out = /** @type {{ id: string, at: number }[]} */ ([]);
      for (const k of ids) out.push({ id: k, at: (k === id ? l : await source.locate?.(k, { signal }))?.at ?? 0 });
      return out;
    },
    /** told of everything that comes and changes, after it is known here @param {(change: Heard) => void} f */
    watch(f) { hears.add(f); return () => { hears.delete(f); }; },
    /** The same as `children`, once and as a promise @param {string} id @param {{ from: number, limit: number }} q
     * @param {AbortSignal} [signal] @returns {Promise<Range>} */
    range: (id, q, signal) => once(f => children(id, q, f), signal),
    get size() { return { things: things.size, lists: lists.size, going: [...lists.values()].reduce((n, l) => n + l.going.size, 0) }; },
    close() {
      shut = true;
      deaf?.();
      for (const l of lists.values()) { clearTimeout(l.wait); l.wait = undefined; for (const stop of l.going.values()) stop.abort(); }
      for (const stop of batches.keys()) stop.abort();
      batches.clear();
      getting.clear();
      looks.clear();
      hears.clear();
      contents.close();
      joins.close();
      lists.clear();
      things.clear();
    },
  };
}

/** @param {string} what @param {string} id */
const lacks = (what, id) => new AtlasError([fault('source.' + what, `${what}("${id}")`, `this source has no ${what}.`,
  `a function ${what} in the source`, `fromPages(children, { ${what}: async (${what === 'get' ? 'ids' : 'id'}, { signal }) => ... })`)]);
/** @template T @param {(tell: Tell<T>) => () => void} look @param {AbortSignal} [signal] @returns {Promise<T>} */
function once(look, signal) {
  return new Promise((done, fail) => {
    let over = false, stop = () => {};
    const end = (/** @type {() => void} */ f) => {
      if (over) return;
      over = true;
      signal?.removeEventListener('abort', off);
      // (it may be told before there is a way to stop it)
      queueMicrotask(() => stop());
      f();
    };
    const off = () => end(() => fail(/** @type {{ readonly reason: unknown } | undefined} */ (signal)?.reason));
    if (signal?.aborted) return off();
    signal?.addEventListener('abort', off);
    stop = look(r => {
      if (r.state === 'ready') end(() => done(r.value));
      else if (r.state === 'failed') end(() => fail(new AtlasError([r.fault])));
    });
  });
}

/** An answer that is kept @template T @typedef {{ value: T | null, has: boolean, fault: Fault | null, stop: AbortController | null, tells: Set<Tell<T>> }} Answer */
/** One answer for all who ask the same. It is asked for when the first comes, and given up when the last goes; the last few
 * answers are kept @template T @param {(key: string, signal: AbortSignal) => Promise<T>} load @param {string} what */
function shared(load, what) {
  const KEPT = 30;
  /** @type {Map<string, Answer<T>>} */
  const all = new Map();
  const say = (/** @type {string} */ key, /** @type {Answer<T>} */ e, /** @type {Tell<T>} */ f) => {
    if (e.fault) f({ state: 'failed', value: e.value, fault: e.fault, retry() { e.fault = null; ask(key, e); tellAll(key, e); } });
    else f(e.has && !e.stop ? { state: 'ready', value: /** @type {T} */ (e.value) } : { state: 'loading', value: e.value });
  };
  const tellAll = (/** @type {string} */ key, /** @type {Answer<T>} */ e) => { for (const f of [...e.tells]) if (e.tells.has(f)) say(key, e, f); };
  /** @param {string} key @param {Answer<T>} e */
  async function ask(key, e) {
    e.stop?.abort();
    const stop = e.stop = new AbortController();
    try {
      const value = await load(key, stop.signal);
      if (stop.signal.aborted) return;
      Object.assign(e, { value, has: true, stop: null });
    } catch (err) {
      if (stop.signal.aborted) return;
      e.stop = null;
      e.fault = /** @type {Fault} */ (faultOf(err, found => fault('source.failed', `${what}("${key}")`, found, 'an answer',
        'throw only when it cannot be had now', err)));
    }
    tellAll(key, e);
  }
  return {
    /** @param {string} key @param {Tell<T>} f */
    look(key, f) {
      let e = all.get(key);
      if (!e) all.set(key, e = { value: null, has: false, fault: null, stop: null, tells: new Set() });
      const own = e, one = /** @type {Tell<T>} */ (r => f(r));
      own.tells.add(one);
      const stop = () => {
        if (!own.tells.delete(one) || own.tells.size) return;
        if (own.stop || own.fault) { own.stop?.abort(); all.delete(key); }
        const idle = [...all].filter(([, q]) => !q.tells.size);
        for (const [k] of idle.slice(0, Math.max(0, idle.length - KEPT))) all.delete(k);
      };
      if (!own.has && !own.stop && !own.fault) ask(key, own);
      try { say(key, own, one); } catch (err) { stop(); throw err; }
      return stop;
    },
    /** what is not so any more is asked for again, if somebody looks @param {(key: string) => boolean} which */
    changed(which) {
      for (const [key, e] of [...all]) if (which(key)) {
        if (!e.tells.size) { all.delete(key); continue; }
        e.fault = null;
        ask(key, e);
        tellAll(key, e);
      }
    },
    close() { for (const e of all.values()) e.stop?.abort(); all.clear(); },
  };
}

export { read, once, MOST };
