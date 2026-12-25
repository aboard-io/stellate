// A browser over the chunks already held by the map. MIT
(function (root) {
'use strict';

// The outer chunk owns a name, even if the parts come from another chunk.
function node(space, held, i) {
  const { c } = held, id = c.ids[i], more = c.more[i];
  const cut = i > 0 && (more & 1);
  const own = cut ? space.peek(id) : held;
  return {
    id, name: c.names[i] || id, note: c.notes[i], kind: c.kinds[c.kind[i]],
    like: c.likes?.[c.like?.[i]], size: c.size[i], more, rev: c.rev,
    color: c.colors?.[c.color?.[i]] || '',
    own, kids: own ? own.kids[cut ? 0 : i] : []
  };
}

// Follow parent indexes instead of visiting all the other open branches.
function pathTo(space, id) {
  const first = space.source.root, top = space.peek(first);
  if (!top) return [];
  const path = [];
  while (id && id !== first) {
    const held = space.peek(space.holder(id));
    let i = held?.at.get(id);
    if (!i) return [node(space, top, 0)];
    for (; i > 0; i = held.c.up[i]) path.push(node(space, held, i));
    id = held.c.id;
  }
  path.push(node(space, top, 0));
  return path.reverse();
}

function child(space, parent, index) {
  return node(space, parent.own, parent.kids[index]);
}

// A row is made only when displayed or searched. Joining stops at an unloaded
// boundary. Nothing asks for thousands of chunks to complete the first column.
function column(space, parent, childOnPath, selected) {
  const { kids, own } = parent;
  const at = index => {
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
    const target = own.at.get(childOnPath.id);
    let low = 0, high = kids.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (kids[mid] < target) low = mid + 1;
      else high = mid;
    }
    index = low;
  }
  return { parent, index, selected, length: kids.length, at };
}

function read(space, id, inside = false) {
  const path = pathTo(space, id), columns = [];
  const current = path.at(-1);
  if (!current) return null;
  for (let i = 0; i < path.length - 1;) {
    let j = i + 1;
    while (j < path.length - 1 && path[j].kids.length === 1) ++j;
    columns.push(column(space, path[i], path[i + 1], path[j]));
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

function find(col, prefix) {
  const word = prefix.toLocaleLowerCase();
  const start = col.index < 0 ? 0 : col.index + (prefix.length === 1 ? 1 : 0);
  for (let i = 0; i < col.length; ++i) {
    const row = col.at((start + i) % col.length);
    if (row.names.some(name => name.toLocaleLowerCase().startsWith(word))) return row.node;
  }
  return null;
}

// A phone can show the children while their parent is still selected.
// Left then reveals the selected row before it goes up another level.
function move(state, key, prefix = '') {
  const { columns, active, current, end } = state, col = columns[active];
  if (!col) return null;
  const i = col.index;
  switch (key) {
    case 'ArrowLeft': case '[': return i < 0 ? current : col.parent;
    case 'ArrowRight': case ']':
      if (i < 0) return col.at(0).node;
      if (end !== current) return end;
      return columns[active + 1]?.at(0).node || null;
    case 'Home': return col.at(0).node;
    case 'End': return col.at(col.length - 1).node;
    case 'ArrowUp': return col.at(i < 0 ? col.length - 1 : i - 1)?.node || null;
    case 'ArrowDown': return col.at(i + 1)?.node || null;
    case 'find': return prefix ? find(col, prefix) : null;
    default: return null;
  }
}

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
function room(width, type, one = 820) {
  return width <= one ? 1 : Math.max(1, Math.min(4, Math.floor(width / (240 * type))));
}

function visible(state, width, type, one) {
  const capacity = room(width, type, one);
  const start = capacity === 1 ? state.active : Math.max(0, state.columns.length - capacity);
  return state.columns.slice(start, start + capacity);
}

const api = { read, move, count, room, visible };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.S88AtlasColumns = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
