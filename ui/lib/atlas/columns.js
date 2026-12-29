// @ts-check
// A browser over the chunks already held by the map. MIT
/** @typedef {import('./space.js').Held} Held */
/** the parts of a space that are read here @typedef {Pick<import('./space.js').Space, 'peek' | 'holder'> & { source: { root: string } }} Space */
/** A thing. own: the chunk that its parts are in, or null while that is not here. kids: where they are in it
 * @typedef {{ id: string, name: string, note: string, kind: string, like: string | undefined, size: number, more: number, rev: string,
 *   color: string, own: Held | null, kids: readonly number[] }} Node */
/** What one row shows: a thing, joined with those in it that are alone where they are. node: the last of them
 * @typedef {{ node: Node, names: string[], name: string }} Row */
/** The things in one. index: the row on the path, or -1. selected: how far into that row the path goes
 * @typedef {{ parent: Node, index: number, selected: Node | undefined, length: number, at: (index: number) => Row | null }} Column */
/** end: the end of the row that the current thing is in. pending: that, while its parts are not here
 * @typedef {{ path: Node[], current: Node, columns: Column[], active: number, end: Node, pending: Node | null }} State */

/** what is at a place in a list that has one there @template T @param {readonly T[]} l @param {number} i */
const get = (l, i) => /** @type {T} */ (l[i]);

// The outer chunk owns a name, even if the parts come from another chunk.
/** @param {Space} space @param {Held} held @param {number} i @returns {Node} */
function node(space, held, i) {
  const { c } = held, id = get(c.ids, i), more = get(c.more, i);
  const cut = i > 0 && (more & 1);
  const own = cut ? space.peek(id) : held, k = cut ? 0 : i;
  return {
    id, name: c.names[i] || id, note: get(c.notes, i), kind: get(c.kinds, get(c.kind, i)),
    like: c.likes?.[c.like?.[i] ?? -1], size: get(c.size, i), more, rev: c.rev,
    color: c.colors?.[c.color?.[i] ?? -1] || '',
    own, kids: own ? get(own.kids, k) : []
  };
}

// Follow parent indexes instead of visiting all the other open branches.
/** @param {Space} space @param {string | undefined} id @returns {Node[]} */
function pathTo(space, id) {
  const first = space.source.root, top = space.peek(first);
  if (!top) return [];
  /** @type {Node[]} */ const path = [];
  while (id && id !== first) {
    const at = space.holder(id), held = at === null ? null : space.peek(at);
    let i = held?.at.get(id);
    if (!held || !i) return [node(space, top, 0)];
    for (; i > 0; i = get(held.c.up, i)) path.push(node(space, held, i));
    id = held.c.id;
  }
  path.push(node(space, top, 0));
  return path.reverse();
}

/** one of the parts of a thing whose parts are here @param {Space} space @param {Node} parent @param {number} index */
function child(space, parent, index) {
  return node(space, /** @type {Held} */ (parent.own), get(parent.kids, index));
}

// A row is made only when displayed or searched. Joining stops at an unloaded
// boundary. Nothing asks for thousands of chunks to complete the first column.
/** @param {Space} space @param {Node} parent @param {Node} [childOnPath] @param {Node} [selected] @returns {Column} */
function column(space, parent, childOnPath, selected) {
  const { kids, own } = parent;
  /** @type {Column['at']} */ const at = index => {
    if (!Number.isInteger(index) || index < 0 || index >= kids.length) return null;
    let last = child(space, parent, index);
    const names = [last.name];
    while (last.kids.length === 1) {
      last = child(space, last, 0);
      names.push(last.name);
    }
    return { node: last, names, name: names.join(' / ') };
  };
  // Children are in increasing chunk index order.
  let index = -1;
  if (childOnPath) {
    const target = /** @type {number} */ (own?.at.get(childOnPath.id));
    let low = 0, high = kids.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (get(kids, mid) < target) low = mid + 1;
      else high = mid;
    }
    index = low;
  }
  return { parent, index, selected, length: kids.length, at };
}

/** @param {Space} space @param {string | undefined} id @param {boolean} [inside] @returns {State | null} */
function read(space, id, inside = false) {
  const path = pathTo(space, id), /** @type {Column[]} */ columns = [];
  const current = path.at(-1);
  if (!current) return null;
  for (let i = 0; i < path.length - 1;) {
    let j = i + 1;
    while (j < path.length - 1 && get(path, j).kids.length === 1) ++j;
    columns.push(column(space, get(path, i), path[i + 1], path[j]));
    i = j;
  }
  // A bookmark can name a point in the middle of a joined row. Keep its
  // preview and address exact. Right still reaches the end of that row.
  let end = current;
  if (columns.length) {
    while (end.kids.length === 1) end = child(space, end, 0);
  }
  const last = columns.length - 1;
  if (end.kids.length) columns.push(column(space, end));
  const active = Math.max(0, inside ? columns.length - 1 : last);
  return { path, current, columns, active, end, pending: end.own ? null : end };
}

/** @param {Column} col @param {string} prefix */
function find(col, prefix) {
  const word = prefix.toLocaleLowerCase();
  const start = col.index < 0 ? 0 : col.index + (prefix.length === 1 ? 1 : 0);
  for (let i = 0; i < col.length; ++i) {
    const row = col.at((start + i) % col.length);
    if (row?.names.some(name => name.toLocaleLowerCase().startsWith(word))) return row.node;
  }
  return null;
}

// A phone can show the children while their parent is still selected.
// Left then reveals the selected row before it goes up another level.
/** @param {State} state @param {string} key @param {string} [prefix] @returns {Node | null} */
function move(state, key, prefix = '') {
  const { columns, active, current, end } = state, col = columns[active];
  if (!col) return null;
  const i = col.index;
  switch (key) {
    case 'ArrowLeft': case '[': return i < 0 ? current : col.parent;
    case 'ArrowRight': case ']':
      if (i < 0) return col.at(0)?.node || null;
      if (end !== current) return end;
      return columns[active + 1]?.at(0)?.node || null;
    case 'Home': return col.at(0)?.node || null;
    case 'End': return col.at(col.length - 1)?.node || null;
    case 'ArrowUp': return col.at(i < 0 ? col.length - 1 : i - 1)?.node || null;
    case 'ArrowDown': return col.at(i + 1)?.node || null;
    case 'find': return prefix ? find(col, prefix) : null;
    default: return null;
  }
}

/** @param {Node} n @param {string} [unit] */
function count(n, unit) {
  if (n.note === 'KB') return n.size.toLocaleString('en') + ' KB';
  if (unit && n.size) {
    const word = n.size === 1 ? unit.replace(/([^s])s$/, '$1') : unit;
    return n.size.toLocaleString('en') + ' ' + word;
  }
  const total = n.kids.length;
  return total ? total.toLocaleString('en') + (total === 1 ? ' part' : ' parts')
    : '1 ' + (n.kind || 'part');
}

// one: the widest place that has a single column. A panel beside something
// else says its own.
/** @param {number} width @param {number} type @param {number} [one] */
function room(width, type, one = 820) {
  return width <= one ? 1 : Math.max(1, Math.min(4, Math.floor(width / (240 * type))));
}

/** @param {State} state @param {number} width @param {number} type @param {number} [one] */
function visible(state, width, type, one) {
  const capacity = room(width, type, one);
  const start = capacity === 1 ? state.active : Math.max(0, state.columns.length - capacity);
  return state.columns.slice(start, start + capacity);
}

export { read, move, count, room, visible };
