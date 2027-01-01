// @ts-check
// Zero-dependency STR-packed R-tree spatial index for fast viewport culling, point hit-testing,
// and k-nearest-neighbor queries over large zoom-atlas surfaces (10,000+ boxes). MIT

/** @typedef {{ minX: number, minY: number, maxX: number, maxY: number }} BBox */
/** @template T @typedef {BBox & { item: T }} SpatialEntry */
/** @template T @typedef {{ minX: number, minY: number, maxX: number, maxY: number, leaf: boolean, entries?: SpatialEntry<T>[], children?: RNode<T>[] }} RNode */

/**
 * Compute bounding box of nodes or entries.
 * @param {readonly BBox[]} list
 * @returns {BBox}
 */
function unionBox(list) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const b of list) {
    if (b.minX < minX) minX = b.minX;
    if (b.minY < minY) minY = b.minY;
    if (b.maxX > maxX) maxX = b.maxX;
    if (b.maxY > maxY) maxY = b.maxY;
  }
  return { minX, minY, maxX, maxY };
}

/** @param {BBox} a @param {BBox} b */
function intersects(a, b) {
  return b.minX <= a.maxX && b.maxX >= a.minX && b.minY <= a.maxY && b.maxY >= a.minY;
}

/** @param {BBox} b @param {number} x @param {number} y */
function boxDistSq(b, x, y) {
  const dx = x < b.minX ? b.minX - x : x > b.maxX ? x - b.maxX : 0;
  const dy = y < b.minY ? b.minY - y : y > b.maxY ? y - b.maxY : 0;
  return dx * dx + dy * dy;
}

/**
 * Pack items into an immutable STR (Sort-Tile-Recursive) R-tree.
 * @template T
 * @param {readonly SpatialEntry<T>[]} items
 * @param {{ nodeSize?: number }} [opts]
 */
function createSpatialIndex(items, opts = {}) {
  const maxEntries = Math.max(2, opts.nodeSize ?? 16);
  const allItems = items.slice();

  /** @param {RNode<T>[] | SpatialEntry<T>[]} list @param {boolean} leaf @returns {RNode<T> | null} */
  function build(list, leaf) {
    if (list.length === 0) return null;
    if (list.length <= maxEntries) {
      const box = unionBox(list);
      return leaf
        ? { ...box, leaf: true, entries: /** @type {SpatialEntry<T>[]} */ (list) }
        : { ...box, leaf: false, children: /** @type {RNode<T>[]} */ (list) };
    }
    const sorted = list.slice().sort((a, b) => (a.minX + a.maxX) - (b.minX + b.maxX));
    const sliceCount = Math.ceil(Math.sqrt(Math.ceil(sorted.length / maxEntries)));
    const sliceSize = sliceCount * maxEntries;
    /** @type {RNode<T>[]} */ const nodes = [];
    for (let i = 0; i < sorted.length; i += sliceSize) {
      const slice = sorted.slice(i, i + sliceSize).sort((a, b) => (a.minY + a.maxY) - (b.minY + b.maxY));
      for (let j = 0; j < slice.length; j += maxEntries) {
        const chunk = slice.slice(j, j + maxEntries);
        const box = unionBox(chunk);
        nodes.push(
          leaf
            ? { ...box, leaf: true, entries: /** @type {SpatialEntry<T>[]} */ (chunk) }
            : { ...box, leaf: false, children: /** @type {RNode<T>[]} */ (chunk) },
        );
      }
    }
    return build(nodes, false);
  }

  const root = build(allItems, true);

  return {
    size: allItems.length,

    /** @returns {BBox | null} */
    bounds() {
      return root ? { minX: root.minX, minY: root.minY, maxX: root.maxX, maxY: root.maxY } : null;
    },

    /** @param {BBox} query @returns {SpatialEntry<T>[]} */
    search(query) {
      if (!root) return [];
      /** @type {SpatialEntry<T>[]} */ const out = [];
      /** @type {RNode<T>[]} */ const stack = [root];
      while (stack.length > 0) {
        const node = /** @type {RNode<T>} */ (stack.pop());
        if (!intersects(node, query)) continue;
        if (node.leaf && node.entries) {
          for (const e of node.entries) if (intersects(e, query)) out.push(e);
        } else if (node.children) {
          for (const c of node.children) if (intersects(c, query)) stack.push(c);
        }
      }
      return out;
    },

    /** @param {number} x @param {number} y @returns {SpatialEntry<T>[]} */
    hit(x, y) {
      return this.search({ minX: x, minY: y, maxX: x, maxY: y });
    },

    /** @param {number} x @param {number} y @param {number} [k] @returns {(SpatialEntry<T> & { distSq: number })[]} */
    nearest(x, y, k = 1) {
      if (!root || k <= 0) return [];
      /** @type {{ node?: RNode<T>, entry?: SpatialEntry<T>, distSq: number }[]} */ const queue = [
        { node: root, distSq: boxDistSq(root, x, y) },
      ];
      /** @type {(SpatialEntry<T> & { distSq: number })[]} */ const out = [];
      while (queue.length > 0 && out.length < k) {
        // Pick smallest distSq entry (simple scan avoids extra heap deps; fast for small k).
        let bestIdx = 0;
        for (let i = 1; i < queue.length; i++) {
          if (/** @type {{ distSq: number }} */ (queue[i]).distSq < /** @type {{ distSq: number }} */ (queue[bestIdx]).distSq) {
            bestIdx = i;
          }
        }
        const cur = /** @type {{ node?: RNode<T>, entry?: SpatialEntry<T>, distSq: number }} */ (queue.splice(bestIdx, 1)[0]);
        if (cur.entry) {
          out.push({ ...cur.entry, distSq: cur.distSq });
        } else if (cur.node) {
          if (cur.node.leaf && cur.node.entries) {
            for (const e of cur.node.entries) queue.push({ entry: e, distSq: boxDistSq(e, x, y) });
          } else if (cur.node.children) {
            for (const c of cur.node.children) queue.push({ node: c, distSq: boxDistSq(c, x, y) });
          }
        }
      }
      return out;
    },
  };
}

export { createSpatialIndex };
