// @ts-check
// YOUR OWN ROWS AS A SOURCE: a list, put in groups by what each row says, or a tree. All of it is here, and is still given a
// page at a time. It is indexed when it is first asked for, in short pieces, so that a hundred thousand rows hold up no
// frame. What changes is said to who watches: facts as facts, and an order as an order. No page in it. MIT
import { FaultError as AtlasError, fault } from '../../../command-graph/faults.js';
import { natural, placeIn, sorted } from '../core/order.js';
import { atOnce, slowly } from '../core/slowly.js';

/** @typedef {import('../../../../../types/data.js').Item} Item */
/** @typedef {import('../../../../../types/data.js').SourceChange} SourceChange */
/** @typedef {import('../../../../../types/data.js').PageAsked} PageAsked */
/** @typedef {import('../../../../../types/data.js').Hit} Hit */
/** One thing here. row: what it was made from; null for a group. facts: what a patch said of it that no field of a row says.
 * at: its number in the list it came in. sum: the sizes of what is in it
 * @typedef {{ id: string, name: string, row: any, facts: Partial<Item> | null, up: Node | null, kids: Node[] | null,
 *   at: number, size: number, sorted: boolean, rev: number }} Node */
/** How rows are read. trail: the names of the groups a row is in. inside: what is in a node of a tree
 * @typedef {{ of: string, id: (row: any) => unknown, name: (row: any) => unknown, kind: (row: any) => unknown,
 *   size: (row: any) => unknown, note: (row: any) => unknown, order: (row: any) => unknown, when: (row: any) => unknown,
 *   data: (row: any) => unknown, group: ((row: any) => readonly string[]) | null,
 *   inside: ((row: any) => readonly any[] | undefined) | null, sort: ((a: any, b: any) => number) | 'name' | null,
 *   fields: Record<string, unknown> }} How */

const FACTS = ['name', 'kind', 'size', 'note', 'order', 'when', 'data'];
/** the id of everything, when it has none */ const ALL = '/';
/** a name as a part of an id @param {string} name */
const part = name => name.replace(/[%/]/g, c => c === '%' ? '%25' : '%2F');
const shape = (/** @type {any} */ row) => row && typeof row === 'object' ? Object.keys(row).slice(0, 8).join(', ') : typeof row;
const throws = (/** @type {Parameters<typeof fault>} */ ...a) => { throw new AtlasError([fault(...a)]); };

/** A field by its name, or a function, or nothing @param {any} by @param {string} [otherwise] @returns {(row: any) => any} */
function reader(by, otherwise) {
  if (typeof by === 'function') return by;
  const key = by ?? otherwise;
  return key === undefined ? () => undefined : row => row?.[key];
}
/** @param {string} of @param {any} how @param {{ group?: any, inside?: any, all?: boolean }} o all: the rows are items already,
 *  with an order and a time @returns {How} */
const howOf = (of, how, { group = null, inside = null, all = false }) => ({
  of, group, inside, sort: how.sort && how.sort !== 'given' ? how.sort : null, fields: how,
  id: reader(how.id, 'id'), name: reader(how.name, 'name'), kind: reader(how.kind, 'kind'),
  size: reader(how.size, 'size'), note: reader(how.note, 'note'), order: reader(how.order, all ? 'order' : undefined),
  when: reader(how.when, all ? 'when' : undefined), data: how.data || (all ? row => row.data : row => row),
});

/** @template T @param {readonly T[]} rows @param {any} [how] types/data.d.ts: RowMap
 * @returns {import('../../../../../types/data.js').EditableSource<readonly T[]>} */
function fromRows(rows, how = {}) {
  const read = howOf('fromRows', how, { group: how.group });
  return source(rows, read, function* (/** @type {readonly any[]} */ all, index) {
    if (!Array.isArray(all)) throws('rows.list', 'fromRows(rows)', `rows is ${all === null ? 'null' : typeof all}.`,
      'a list of rows', 'fromRows(Object.values(rows))');
    const top = index.root('', null);
    if (all.length && read.name(all[0]) == null && read.id(all[0]) == null) throws('rows.name', 'fromRows how.name',
      `the first row has no name. It has: ${shape(all[0])}.`, 'the field that a row is called by, or a function',
      `fromRows(rows, { name: '${shape(all[0]).split(', ')[0]}' })`);
    for (let i = 0; i < all.length; ++i) {
      index.add(index.groups(top, read.group ? read.group(all[i]) : []), all[i], i);
      if (i % 256 === 0) yield;
    }
  });
}
/** @param {any} root @param {any} [how] types/data.d.ts: TreeMap. Without it the root is an Item
 * @returns {import('../../../../../types/data.js').EditableSource<any>} */
function fromTree(root, how) {
  const inside = how ? how.children || ((/** @type {any} */ n) => n.children) : (/** @type {any} */ n) => n.children;
  const read = howOf('fromTree', how || {}, { inside, all: !how });
  return source(root, read, function* (top, index) {
    if (!top || typeof top !== 'object') throws('tree.root', 'fromTree(root)', `the root is ${top === null ? 'null' : typeof top}.`,
      'one thing with children', "fromTree({ name: 'Everything', children: things })");
    const queue = [index.root(String(read.name(top) ?? ''), top)];
    for (let n = 0; n < queue.length; ++n) {
      const node = queue[n], kids = inside(node.row);
      if (n % 256 === 0) yield;
      if (kids === true) throws('tree.children', `fromTree "${node.id}"`, 'its children are to be asked for, and a tree has nobody to ask.',
        'a list of children, or none', 'fromPages(async (id, { from, limit, signal }) => ...) for children that come later');
      if (!kids) continue;
      for (let up = /** @type {Node | null} */ (node.up); up; up = up.up) if (up.row === node.row && Object(node.row) === node.row) throws('tree.circle',
        `fromTree "${node.id}"`, 'it is in itself.', 'a tree: what is in a thing does not hold it',
        'children: node => node.children.filter(k => k !== node)');
      node.kids = [];
      for (let i = 0; i < kids.length; ++i) {
        queue.push(index.add(node, kids[i], i));
        if (i % 256 === 255) yield;
      }
    }
  });
}

/** All of the rows by id, and what is in what @param {How} how */
function indexOf(how) {
  /** @type {Map<string, Node>} */ const nodes = new Map();
  /** a group by what it is in and its name @type {Map<Node, Map<string, Node>>} */ const groups = new Map();
  /** next suffix to try for auto-generated duplicate ids, O(1) amortized @type {Map<string, number>} */
  const nextSuffix = new Map();
  /** the first few of each @type {string[]} */ const twice = [];
  let top = /** @type {any} */ (null);
  /** @param {string | null} given @param {string} name @param {any} row @param {Node | null} up @param {number} at */
  function make(given, name, row, up, at) {
    let id = given;
    if (id === null) {
      const way = up && up !== top ? up.id + '/' + part(name) : part(name) || ALL;
      id = way;
      if (nodes.has(id)) {
        let n = nextSuffix.get(way) || 2;
        while (nodes.has(`${way}~${n}`)) ++n;
        id = `${way}~${n}`;
        nextSuffix.set(way, n + 1);
      }
    } else if (nodes.has(id) && twice.push(id) > 4) refuse();
    /** @type {Node} */ const node = { id, name, row, facts: null, up, kids: null, at, size: 0, sorted: false, rev: 1 };
    nodes.set(id, node);
    return node;
  }
  function refuse() {
    if (twice.length) throws('source.twice', how.of + ' how.id', `more than one thing has the id ${twice.map(s => `"${s}"`).join(', ')}.`,
      'an id of its own for each thing', `${how.of}(…, { id: 'the field that is different in every row' })`);
  }
  const index = {
    nodes, refuse,
    /** what has got a new group in it @type {Set<Node>} */ made: new Set(),
    get top() { return /** @type {Node} */ (top); },
    /** @param {string} name @param {any} row */
    root(name, row) {
      const id = row && how.id(row);
      top = make(id == null ? ALL : String(id), name, row, null, 0);
      top.kids = [];
      return top;
    },
    /** the group that a row is in, made when there is none yet @param {Node} from @param {readonly string[]} trail */
    groups(from, trail) {
      if (!Array.isArray(trail)) throws('rows.group', 'fromRows how.group', `it gave ${trail === null ? 'null' : typeof trail}.`,
        'the names of what a row is in, from the outside in', 'group: row => [row.country, row.city]');
      let at = from;
      for (const g of trail) {
        const name = String(g ?? '');
        let here = groups.get(at);
        if (!here) groups.set(at, here = new Map());
        let node = here.get(name);
        if (!node) {
          here.set(name, node = make(null, name, null, at, at.kids?.length || 0));
          node.kids = [];
          (at.kids ||= []).push(node);
          index.made.add(at);
        }
        at = node;
      }
      return at;
    },
    /** @param {Node} up @param {any} row @param {number} at */
    add(up, row, at) {
      const id = how.id(row), name = how.name(row);
      const node = make(id == null ? null : String(id), String(name ?? id ?? ''), row, up, at);
      (up.kids ||= []).push(node);
      return node;
    },
    /** a group with nothing in it goes @param {Node} node */
    leave(node) {
      nodes.delete(node.id);
      if (node.up && node.row === null) groups.get(node.up)?.delete(node.name);
      groups.delete(node);
    },
  };
  return index;
}

/** @param {any} given what there is @param {How} how
 * @param {(given: any, index: ReturnType<typeof indexOf>) => Generator<void, void, any>} fill
 * @returns {any} types/data.d.ts: EditableSource */
function source(given, how, fill) {
  /** @type {Set<(c: SourceChange) => void>} */ const watching = new Set();
  /** @type {ReturnType<typeof indexOf> | null} */ let index = null;
  /** what is being made, and the promise of it @type {{ stop: AbortController, done: Promise<any> } | null} */
  let making = null;
  /** why the rows that are given now cannot be used @type {{ why: unknown } | null} */ let broken = null;
  let clock = 1;
  /** whose children have been given out: only of those is it told what changed @type {Set<string>} */ const seen = new Set();
  /** the lists that are being sorted @type {Map<Node, Promise<void>>} */ const sorting = new Map();
  const say = (/** @type {SourceChange} */ c) => { for (const f of [...watching]) f(c); };

  // ---- what a thing says
  const own = (/** @type {Node} */ n, /** @type {string} */ k) => n.facts && k in n.facts ? /** @type {any} */ (n.facts)[k]
    : n.row ? /** @type {any} */ (how)[k](n.row) : undefined;
  const nameOf = (/** @type {Node} */ n) => n.facts?.name ?? n.name;
  const ownSize = (/** @type {Node} */ n) => {
    const v = own(n, 'size');
    return v == null || !Number.isFinite(+v) ? null : Math.max(0, +v);
  };
  /** @param {Node} n @returns {Item} */
  function itemOf(n) {
    const kind = own(n, 'kind'), note = own(n, 'note'), when = own(n, 'when'), data = own(n, 'data'), order = own(n, 'order');
    return { id: n.id, name: nameOf(n), size: n.size, ...(kind == null ? {} : { kind: String(kind) }),
      ...(note == null ? {} : { note: String(note) }), ...(order == null ? {} : { order }), ...(when ? { when } : {}),
      ...(data === undefined ? {} : { data }), ...(n.kids?.length ? { children: /** @type {true} */ (true), count: n.kids.length } : {}) };
  }

  // ---- the order
  const orderOf = (/** @type {Node} */ n) => { const v = own(n, 'order'); return Number.isFinite(v) ? v : n.at; };
  const before = (/** @type {Node} */ a, /** @type {Node} */ b) => {
    if (typeof how.sort === 'function' && a.row && b.row) return how.sort(a.row, b.row) || a.at - b.at;
    return how.sort ? natural(nameOf(a), nameOf(b)) || a.at - b.at : orderOf(a) - orderOf(b) || a.at - b.at;
  };
  function* sort(/** @type {Node} */ n) {
    if (n.sorted || !n.kids) return;
    const l = n.kids;
    let good = true;
    for (let i = 1; i < l.length && good; ++i) {
      good = before(l[i - 1], l[i]) <= 0;
      if (i % 256 === 0) yield;
    }
    // (it may have changed while the page had its turn)
    const next = good ? l : yield* sorted(l, before);
    if (n.kids === l) { n.kids = next; n.sorted = true; }
  }
  /** a list in its order, once for all who ask @param {Node} n */
  async function inOrder(n) {
    while (n.kids && !n.sorted) {
      let work = sorting.get(n);
      if (!work) sorting.set(n, work = slowly(sort(n)).finally(() => sorting.delete(n)));
      await work;
    }
  }

  // ---- all of it, at first and anew
  function* build() {
    const next = indexOf(how), was = index;
    yield* fill(given, next);
    next.refuse();
    // (sizes from the inside out: what is made later is never over what was made before)
    let n = 0;
    for (const node of [...next.nodes.values()].reverse()) {
      node.size = sizeOf(node);
      if (++n % 256 === 0) yield;
    }
    if (was) for (const [id, q] of was.nodes) { const node = next.nodes.get(id); if (node) node.rev = q.rev; }
    const changes = was ? yield* differ(was, next) : [];
    index = next;
    index.made.clear();
    making = broken = null;
    for (const c of changes) say(c);
    return next;
  }
  const sizeOf = (/** @type {Node} */ n) => ownSize(n) ?? (n.kids?.length ? n.kids.reduce((a, k) => a + k.size, 0) : 1);
  /** What is not as it was, of what has been given out
   * @param {ReturnType<typeof indexOf>} was @param {ReturnType<typeof indexOf>} next */
  function* differ(was, next) {
    /** @type {SourceChange[]} */ const out = [];
    /** @type {string[]} */ const gone = [];
    /** @type {any[]} */ const facts = [];
    if (was.top.id !== next.top.id) return [/** @type {SourceChange} */ ({ type: 'reset' })];
    for (const id of seen) {
      const a = was.nodes.get(id), b = next.nodes.get(id);
      if (!b) continue;
      yield* sort(b);
      // (what had gone, and is here again, has something in it again)
      const x = a?.kids || [], y = b.kids || [];
      if (!a || x.length !== y.length || x.some((k, i) => k.id !== y[i].id)) {
        b.rev = ++clock;
        out.push({ type: 'children', id, rev: b.rev });
        for (const k of x) if (!next.nodes.has(k.id)) gone.push(k.id);
      }
      for (let i = 0; i < y.length; ++i) {
        const old = was.nodes.get(y[i].id);
        if (old && !alike(itemOf(old), itemOf(y[i]), 2)) facts.push(factsOf(y[i]));
        if (i % 256 === 0) yield;
      }
    }
    if (facts.length) out.unshift({ type: 'patch', items: facts });
    if (gone.length) out.unshift({ type: 'remove', ids: gone });
    return out;
  }
  /** (what is not said any more is said to be nothing) @param {Node} n @returns {any} */
  const factsOf = n => ({ kind: undefined, note: undefined, when: undefined, order: undefined, data: undefined,
    children: undefined, ...itemOf(n) });

  /** the index, made in short pieces @returns {Promise<ReturnType<typeof indexOf>>} */
  async function ready() {
    if (making) return making.done;
    if (broken) throw broken.why;
    return index || start();
  }
  /** Rows given anew in the middle of it: who waited for the old ones gets the new
   * @returns {Promise<ReturnType<typeof indexOf>>} */
  function start() {
    making?.stop.abort();
    const stop = new AbortController(), work = slowly(build(), stop.signal);
    const done = work.catch(why => {
      if (stop.signal.aborted) return ready();
      making = null;
      broken = { why };
      if (index) say({ type: 'reset' });
      throw why;
    });
    making = { stop, done };
    done.catch(() => { /* who asks is told */ });
    return done;
  }
  /** the index now, for a change of it */
  function now() {
    if (making || !index) {
      making?.stop.abort();
      making = null;
      try { return /** @type {ReturnType<typeof indexOf>} */ (atOnce(build())); } catch (why) {
        broken = { why };
        if (index) say({ type: 'reset' });
        throw why;
      }
    }
    return index;
  }
  /** @param {ReturnType<typeof indexOf>} all @param {string} id @param {string} doing */
  const known = (all, id, doing) => all.nodes.get(id) || throws('source.unknown', `${doing}("${id}")`,
    'there is no such thing.', 'the id of a thing that is there', all.nodes.size > 1
      ? `${doing}("${[...all.nodes.keys()][1]}")` : 'set(rows) first');

  /** sizes of what it is in, up to the outermost @param {Node | null} from @param {Set<Node>} changed */
  function resize(from, changed) {
    for (let n = from; n; n = n.up) {
      const size = sizeOf(n);
      if (size === n.size) break;
      n.size = size;
      changed.add(n);
    }
  }
  /** the ones with nothing in them that were only there to hold something @param {Node | null} from
   * @param {ReturnType<typeof indexOf>} all @param {string[]} gone @returns {Node} what is left */
  function tidy(from, all, gone) {
    let n = /** @type {Node} */ (from);
    while (n.up && n.row === null && !n.kids?.length) {
      gone.push(n.id);
      all.leave(n);
      const up = n.up, q = n;
      up.kids = (up.kids || []).filter(k => k !== q);
      n = up;
    }
    return n;
  }
  const moved = (/** @type {Iterable<Node>} */ nodes) => {
    for (const n of new Set(nodes)) {
      n.rev = ++clock;
      say({ type: 'children', id: n.id, rev: n.rev });
    }
  };

  return {
    get root() {
      const id = how.inside && given && typeof given === 'object' ? how.id(given) : null;
      return id == null ? ALL : String(id);
    },
    async children(/** @type {string} */ id, /** @type {PageAsked} */ { from, limit, signal }) {
      let node = known(await ready(), id, 'children');
      signal?.throwIfAborted();
      while (!node.sorted && node.kids) {
        await inOrder(node);
        signal?.throwIfAborted();
        node = known(await ready(), id, 'children');
      }
      seen.add(id);
      const l = node.kids || [];
      return { items: l.slice(from, from + limit).map(itemOf), total: l.length, rev: node.rev };
    },
    async get(/** @type {readonly string[]} */ ids, /** @type {any} */ q) {
      const all = await ready();
      q?.signal?.throwIfAborted();
      return ids.flatMap(id => { const n = all.nodes.get(id); return n ? [itemOf(n)] : []; });
    },
    async locate(/** @type {string} */ id, /** @type {any} */ q) {
      const node = (await ready()).nodes.get(id);
      if (!node) return null;
      if (node.up) await inOrder(node.up);
      q?.signal?.throwIfAborted();
      const path = [];
      for (let n = node.up; n; n = n.up) path.unshift(n.id);
      return { path, ...(node.up ? { at: (node.up.kids || []).indexOf(node) } : {}) };
    },
    async search(/** @type {string} */ words, /** @type {{ limit: number, signal: AbortSignal }} */ { limit, signal }) {
      return slowly(find(await ready(), words, limit), signal);
    },
    watch(/** @type {(c: SourceChange) => void} */ f) { watching.add(f); return () => { watching.delete(f); }; },

    set(/** @type {any} */ rows) {
      given = rows;
      if (index || making || broken) start();
    },
    patch(/** @type {string} */ id, /** @type {Record<string, any>} */ facts) {
      const all = now(), node = known(all, id, 'patch');
      if (facts.id !== undefined && String(facts.id) !== id) throws('source.id', `patch("${id}")`, `it is to have the id "${facts.id}".`,
        'the same id for the same thing, always', 'set(rows) with the new row in place of the old');
      if (facts.children !== undefined) throws('source.children', `patch("${id}")`, 'it is to have other children.',
        'facts of one thing', 'set(…) with all of it, which tells only what is different');
      const was = itemOf(node), old = { order: orderOf(node), up: node.up };
      if (node.row) node.row = Object.assign(Object.create(Object.getPrototypeOf(node.row)), node.row, facts);
      // (what a row has no field for is kept beside it)
      const beside = FACTS.filter(k => k in facts && !(node.row && (how.fields[k] ?? k) === k && k !== 'data'
        && /** @type {any} */ (how)[k](node.row) === facts[k]));
      if (node.facts) node.facts = Object.fromEntries(Object.entries(node.facts).filter(([k]) =>
        !(typeof how.fields[k] === 'string' && /** @type {string} */ (how.fields[k]) in facts)));
      if (beside.length) node.facts = { ...node.facts, ...Object.fromEntries(beside.map(k => [k, facts[k]])) };
      if (node.row) node.name = String(how.name(node.row) ?? how.id(node.row) ?? '');

      /** @type {Set<Node>} */ const changed = new Set([node]);
      /** @type {Set<Node>} */ const lists = new Set();
      /** @type {string[]} */ const gone = [];
      node.size = sizeOf(node);
      const up = how.group && node.row ? all.groups(all.top, how.group(node.row)) : node.up;
      const place = up && (up !== old.up || how.sort || orderOf(node) !== old.order);
      if (place && old.up) {
        // (skip copying huge lists when the node stays in the same parent and keeps its order)
        const oldKids = old.up.kids || [];
        let skip = false;
        if (up === old.up) {
          if (!up.sorted) skip = true;
          else {
            const at0 = oldKids.indexOf(node);
            if (at0 >= 0 && (at0 === 0 || before(oldKids[at0 - 1], node) <= 0)
              && (at0 === oldKids.length - 1 || before(node, oldKids[at0 + 1]) <= 0)) skip = true;
          }
        }
        if (!skip) {
          // (new lists, for one of the old may be being sorted)
          const at = oldKids.indexOf(node);
          old.up.kids = oldKids.toSpliced(at, 1);
          const to = up.kids || [], next = up.sorted ? placeIn(to, node, before) : up === old.up ? at : to.length;
          up.kids = to.toSpliced(next, 0, node);
          node.up = up;
          for (const n of all.made) {
            n.kids = (n.kids || []).slice();
            n.sorted = false;
            lists.add(n);
          }
          all.made.clear();
          if (up !== old.up) {
            const tidied = tidy(old.up, all, gone);
            lists.add(up).add(tidied);
            resize(all.nodes.has(old.up.id) ? old.up : tidied, changed);
          } else if (next !== at) lists.add(up);
        }
      }
      resize(node.up, changed);
      for (const n of changed) if (gone.includes(n.id)) changed.delete(n);
      if (changed.size > 1 || !alike(was, itemOf(node), 2)) say({ type: 'patch', items: [...changed].map(factsOf) });
      if (gone.length) say({ type: 'remove', ids: gone });
      moved(lists);
    },
    remove(/** @type {string[]} */ ...ids) {
      const all = now(), nodes = ids.map(id => known(all, id, 'remove'));
      if (nodes.includes(all.top)) throws('source.root', `remove("${all.top.id}")`, 'this is everything.', 'something in it', 'set([])');
      /** @type {Map<Node, Set<Node>>} */ const from = new Map();
      for (const n of nodes) if (n.up) from.set(n.up, (from.get(n.up) || new Set()).add(n));
      /** @type {string[]} */ const gone = [];
      const drop = (/** @type {Node} */ n) => { gone.push(n.id); all.leave(n); for (const k of n.kids || []) drop(k); };
      for (const n of nodes) if (all.nodes.has(n.id)) drop(n);
      /** @type {Set<Node>} */ const lists = new Set(), changed = new Set();
      for (const [up, l] of from) {
        up.kids = (up.kids || []).filter(k => !l.has(k));
        if (!all.nodes.has(up.id)) continue;
        const left = tidy(up, all, gone);
        lists.add(left);
        resize(left, changed);
      }
      say({ type: 'remove', ids: gone });
      const facts = [...changed].filter(n => all.nodes.has(n.id));
      if (facts.length) say({ type: 'patch', items: facts.map(factsOf) });
      moved([...lists].filter(n => all.nodes.has(n.id)));
    },
  };

  /** Things whose name or note has all of the words. A whole name is before a beginning, and that before a middle
   * @param {ReturnType<typeof indexOf>} all @param {string} words @param {number} limit */
  function* find(all, words, limit) {
    const said = words.trim().toLowerCase(), l = said.split(/\s+/).filter(Boolean);
    /** @type {{ n: Node, rank: number }[]} */ const hits = [];
    const begins = new RegExp('[\\s/_.-]' + said.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (!l.length) return /** @type {Hit[]} */ ([]);
    let i = 0;
    for (const n of all.nodes.values()) {
      if (++i % 256 === 0) yield;
      if (n === all.top) continue;
      const name = nameOf(n).toLowerCase(), note = l.every(w => name.includes(w)) ? '' : String(own(n, 'note') ?? '').toLowerCase();
      if (note && !l.every(w => name.includes(w) || note.includes(w)) || !note && !l.every(w => name.includes(w))) continue;
      hits.push({ n, rank: name === said ? 0 : name.startsWith(said) ? 1 : begins.test(name) ? 2
        : note ? 4 : 3 });
    }
    const best = yield* sorted(hits, (a, b) => a.rank - b.rank || natural(nameOf(a.n), nameOf(b.n)));
    return best.slice(0, limit).map(({ n }) => {
      const path = [], kind = own(n, 'kind');
      for (let up = n.up; up; up = up.up) path.unshift(up.id);
      return { id: n.id, name: nameOf(n), ...(kind == null ? {} : { kind: String(kind) }), path };
    });
  }
}
/** whether two say the same, as deep as is asked @param {any} a @param {any} b @param {number} deep @returns {boolean} */
function alike(a, b, deep) {
  if (Object.is(a, b)) return true;
  if (!deep || !a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const k = Object.keys(a);
  return k.length === Object.keys(b).length && k.every(q => alike(a[q], b[q], deep - 1));
}

export { fromRows, fromTree };
