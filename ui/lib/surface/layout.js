// @ts-check
// Stellate 88 — Surface Hierarchical Strip & Treemap Layout (GPL-3.0-or-later)
// Pure geometry packer extracted from ui/surface-folders.js:
//   - packStrips(nodes, x, y, w, h, aspectRatio, weightOf?)
//   - grid(count, w, h, aspectRatio)
//   - packFolder(node, x, y, w, h, opts?)
//   - buildTree(groups, opts?)
//   - divide(list, ways, opts?)
// Zero DOM, zero audio-engine dependency. Works as classic <script>, CommonJS, or ESM side-effect import.
(function (root) {
'use strict';

/** @param {string} s */
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x';

/**
 * Group items using the first rule in `ways` that partitions them into 2..maxGroups non-trivial buckets.
 * @template T
 * @param {T[]} list
 * @param {Array<(items: T[]) => Array<[string, T[]]> | null>} ways
 * @param {{ most?: number, othersLabel?: string }} [opts]
 */
function divide(list, ways, opts) {
  const o = opts || {};
  const most = o.most == null ? 9 : o.most;
  const othersLabel = o.othersLabel || 'Others';
  if (list.length < 14) return null;
  for (const way of ways) {
    const groups = way(list);
    if (!groups || groups.length < 2) continue;
    groups.sort((a, b) => b[1].length - a[1].length);
    const keep = groups.slice(0, most);
    const rest = groups.slice(most).flatMap(g => g[1]);
    if (rest.length) keep.push([othersLabel, rest]);
    return keep.map(([name, items]) => ({ name, items, kids: null }));
  }
  return null;
}

/**
 * Pack weighted nodes in order into horizontal strip rows optimizing cell aspect ratio against `aim`.
 * Returns tuples: `[node, x, y, w, h]`.
 * @template T
 * @param {T[]} list
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {number} [aim]
 * @param {(node: T) => number} [weightOf]
 * @returns {Array<[T, number, number, number, number]>}
 */
function packStrips(list, x, y, w, h, aim, weightOf) {
  if (!list.length) return [];
  const targetRatio = aim == null ? 1.5 : aim;
  const getW = weightOf || (n => /** @type {any} */ (n).weight ?? /** @type {any} */ (n).n ?? 1);
  const all = list.reduce((a, q) => a + getW(q), 0);
  if (all <= 0 || w <= 0 || h <= 0) return [];
  const k = (w * h) / all;
  const n = list.length;
  /** @type {Array<[number, number]>} */
  const best = [[0, 0]];

  for (let to = 1; to <= n; ++to) {
    best[to] = [Infinity, 0];
    let sum = 0;
    for (let from = to - 1; from >= 0; --from) {
      sum += getW(list[from]) * k;
      const rh = sum / w;
      let bad = best[from][0];
      for (let i = from; i < to; ++i) {
        const r = (getW(list[i]) * k) / rh / rh / targetRatio;
        bad += Math.max(r, 1 / r) ** 2;
      }
      if (bad < best[to][0]) best[to] = [bad, from];
    }
  }

  /** @type {T[][]} */
  const rows = [];
  for (let to = n; to > 0; to = best[to][1]) rows.unshift(list.slice(best[to][1], to));

  /** @type {Array<[T, number, number, number, number]>} */
  const out = [];
  let top = y;
  for (const row of rows) {
    const rh = row.reduce((a, q) => a + getW(q) * k, 0) / w;
    let at = x;
    for (const q of row) {
      const qw = (getW(q) * k) / rh;
      out.push([q, at, top, qw, rh]);
      at += qw;
    }
    top += rh;
  }
  return out;
}

/**
 * Choose `[columns, rows]` maximizing tile size for `n` tiles of target aspect ratio `aim` inside `(w, h)`.
 * @param {number} n
 * @param {number} w
 * @param {number} h
 * @param {number} aim
 * @returns {[number, number]}
 */
function grid(n, w, h, aim) {
  let best = /** @type {[number, number]} */ ([1, Math.max(1, n)]);
  let most = 0;
  for (let c = 1; c <= n; ++c) {
    const r = Math.ceil(n / c);
    const size = Math.min(w / c, (h / r) * aim);
    if (size > most * 1.0001) {
      most = size;
      best = [c, r];
    }
  }
  return best;
}

/**
 * Recursively lay out a tree node containing nested `kids` folders and leaf `items` tiles.
 * @param {any} node
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {{ shape?: (key: any, node: any) => number, folders?: any[], tiles?: any[], maxHeader?: number, padRatio?: number, stripRatio?: number, weightOf?: (node: any) => number }} [opts]
 */
function packFolder(node, x, y, w, h, opts) {
  const o = opts || {};
  const shape = o.shape || (() => 2.3);
  const folders = o.folders || [];
  const tiles = o.tiles || [];
  const maxHeader = o.maxHeader == null ? 330 : o.maxHeader;
  const padRatio = o.padRatio == null ? 0.03 : o.padRatio;
  const stripRatio = o.stripRatio == null ? 1.5 : o.stripRatio;

  const put = (n, up, fx, fy, fw, fh) => {
    const head = Math.min(fh * 0.17, fw * 0.16, maxHeader);
    const pad = Math.min(fw, fh) * padRatio;
    const me = { node: n, up, x: fx, y: fy, w: fw, h: fh, head };
    folders.push(me);
    const ix = fx + pad;
    const iy = fy + head;
    const iw = fw - 2 * pad;
    const ih = fh - head - pad;

    if (n.kids && n.kids.length) {
      const gap = Math.min(iw, ih) * 0.02;
      for (const [k, a, b, c, d] of packStrips(n.kids, ix - gap / 2, iy - gap / 2, iw + gap, ih + gap, stripRatio, o.weightOf)) {
        put(k, me, a + gap / 2, b + gap / 2, c - gap, d - gap);
      }
      return;
    }

    const items = n.items || [];
    if (!items.length) return;
    const aim = shape(n.shelf != null ? n.shelf : n.group, n);
    const [cols, rows] = grid(items.length, iw, ih, aim);
    const cw = iw / cols;
    const ch = ih / rows;
    const gap = Math.min(cw, ch) * 0.07;
    const tw = Math.min(cw - gap, (ch - gap) * aim * 1.25);
    const th = Math.min(ch - gap, (tw / aim) * 1.25);
    items.forEach((e, j) => {
      tiles.push({
        e,
        up: me,
        x: ix + (j % cols) * cw + gap / 2,
        y: iy + Math.floor(j / cols) * ch + gap / 2,
        w: tw,
        h: th,
      });
    });
  };

  put(node, null, x, y, w, h);
  return { folders, tiles };
}

/**
 * Build a generic weighted folder tree from `{ id, name, color?, icon?, items?, kids? }` groups.
 * @param {Array<{ id: string, name: string, color?: string, icon?: string, weight?: number, items?: any[], kids?: any[] }>} groups
 * @param {{ roomFactor?: (id: string) => number }} [opts]
 */
function buildTree(groups, opts) {
  const roomFactor = (opts && opts.roomFactor) || (() => 1);
  const finish = (n, up, rootId) => {
    const node = Object.assign({}, n);
    node.id = up ? n.id || up.id + '.' + slug(n.name) : n.id || slug(n.name);
    node.group = rootId;
    node.up = up;
    if (n.color) node.c = n.color;
    const kids = Array.isArray(n.kids) && n.kids.length ? n.kids : null;
    if (kids) {
      const seen = new Set();
      node.kids = kids.map(raw => {
        const child = finish(raw, node, rootId);
        while (seen.has(child.id)) child.id += '-';
        seen.add(child.id);
        return child;
      });
      node.n = node.kids.reduce((a, k) => a + (k.n || 0), 0);
      node.weight = node.kids.reduce((a, k) => a + k.weight, 0) * 1.06;
      delete node.items;
    } else {
      const items = Array.isArray(n.items) ? n.items : [];
      node.items = items;
      node.n = items.length;
      node.weight = n.weight != null ? n.weight : Math.max(node.n, 2.6) ** 0.94 * roomFactor(rootId);
      delete node.kids;
    }
    return node;
  };
  return groups.map(g => finish(g, null, g.id || slug(g.name))).filter(g => g.n > 0);
}

const api = {
  packStrips,
  strips: packStrips,
  grid,
  packFolder,
  lay: packFolder,
  buildTree,
  divide,
};

root.S88SurfaceLayout = api;
if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
