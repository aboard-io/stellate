// @ts-check
// CONNECTIONS FOR THE ZOOMABLE INTERFACE (docs/ZUI.md, 10, 13-15; docs/ZUI-LINKS.md).
// Pure math, graph algorithms, and scene Op emitter; no DOM, no page, deterministic for identical inputs:
//   roll(links, idsNowDrawn, chosen, opts?)  -> Joined[] (<= 12 each way, rest counted)
//   between(links, modules, opts?)           -> above-expected & anti-layer links, Tarjan cycles, layers
//   matrix(links, modules, opts?)            -> cycle-blocked order maximizing below-diagonal weight
//   route(joined, rects, win, opts?)         -> border-following, bundled, name-avoiding, stable curves (hysteresis + morph)
//   summary(links, chosen, opts?)            -> phone-first words summary ("Uses 4, used by 9")
//   over(shown, win, links, opts?)           -> pure Op[] list for S88Atlas.create({ over })
// MIT

import { lookNamed } from './src/look/compile.js';
/** @typedef {import('./index.js').Links} Links */
/** @typedef {import('./index.js').Joined} Joined */
/** @typedef {import('./index.js').Op} Op */
/** @typedef {import('./index.js').Rect} Rect */
/** @typedef {import('./index.js').View} View */
/** @typedef {[x: number, y: number]} Point */
/** what is drawn, in any way that says the ids @typedef {Set<string> | string[] | ReadonlyMap<string, unknown> | Record<string, unknown>} Drawn */
/** what holds each thing @typedef {((id: string) => string | null | undefined) | Map<string, string | null> | Record<string, string | null>} Parents */
/** the parts that a matrix is of. size: how much is in one @typedef {Array<string | { id: string, size?: number | undefined }>} Modules */
/** @typedef {{ sizes?: Map<string, number> | Record<string, number> | undefined, moduleOf?: ((id: string) => string | null | undefined) | Map<string, string> | Record<string, string> | undefined, parentOf?: Parents | undefined }} Grouping */
/** all the links from one part to another @typedef {{ n: number, kinds: Set<string> }} Sum */
/** what a chosen thing is joined to. more: how many are left out of the list @typedef {Joined[] & { chosen: string, more: { in: number, out: number }, total: { in: number, out: number, inWeight: number, outWeight: number } }} Rolled */
/** a link between two parts. expected: what their sizes give, and lift: n by that @typedef {{ from: string, to: string, n: number, kinds: string[], expected: number, lift: number, against: boolean, inCycle: boolean }} Edge */
/** a cycle's place in the order @typedef {{ start: number, end: number, ids: string[] }} Block */
/** @typedef {{ row: number, col: number, from: string, to: string, n: number, kinds: string[], above: boolean }} Cell */
/** the links by their ends: those out of i are outEdges[outOff[i]] up to outOff[i + 1]
 * @typedef {{ rev: string, edgeCount: number, nodeCount: number, idToIdx: Map<string, number>, outOff: Int32Array, outEdges: Int32Array, inOff: Int32Array, inEdges: Int32Array, hasSymbols: boolean }} Adjacent */
/** a link to be drawn: from and to, or an id joined to what is chosen
 * @typedef {{ id?: string | undefined, from?: string | undefined, to?: string | undefined, dir?: 'in' | 'out' | undefined, n?: number | undefined, kinds?: string[] | undefined, against?: boolean | undefined, under?: number | undefined }} Want */
/** a box, and where its name is @typedef {Rect & { nameRect?: Rect | undefined }} Named */
/** @typedef {{ from: string, to: string, id: string, dir: 'in' | 'out', n: number, kinds: string[], against: boolean, under: number }} Req */
/** a link with its curve on the screen. trunk: how much of it is shared with others @typedef {Req & { morphing: boolean, width: number, trunk: number, points: Point[] }} Routed */
/** a curve that is kept, on its way from one to another @typedef {{ from: Point[], target: Point[], cur: Point[], elapsed: number }} Held */
/** all the curves of a frame, for the next one if nothing has changed @typedef {{ sig: string, anyMorphing: boolean, items: Array<{ meta: Omit<Routed, 'morphing' | 'points'>, canon: Point[] }> }} Cached */
/** what route keeps from frame to frame. The caller only holds it @typedef {Map<string, Held | Cached>} State */
/** a box of the scene, as far as over() goes by it
 * @typedef {{ id: string, name?: string | undefined, kind?: string | undefined, x: number, y: number, w: number, h: number, depth?: number | undefined, near?: boolean | undefined, head?: number | null | undefined, size?: number | undefined }} Box */

const DEFAULT_LIMIT = 12;
const DEFAULT_PER_MODULE = 2;
const PHONE_WIDTH = 600;
const PHONE_LINES = 5;
/** Route hysteresis factor (same spirit as math.js BACK = 0.86): keep current route unless a new one beats it by > 14%. */
const ROUTE_BACK = 0.86;
/** Duration (ms) for smooth curve morphing when a route legitimately switches. */
const MORPH_MS = 180;
/** Fixed vertex count per routed curve so any two routes morph smoothly point-by-point with zero jumps. */
const CURVE_POINTS = 25;

const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => (v < lo ? lo : v > hi ? hi : v);
const smooth = (/** @type {number} */ t) => { const q = clamp(t, 0, 1); return q * q * (3 - 2 * q); };

// Cache per-Links CSR adjacency lists so repeated per-frame roll() calls stay O(degree) on 100k-link graphs.
/** @type {WeakMap<Links, Adjacent>} */ const adjCache = new WeakMap();
// Cache reverse children lists per parentOf Map so subtree lookups in roll() stay O(|subtree|) instead of O(V).
/** @type {WeakMap<Map<string, string | null>, { size: number, kids: Map<string, string[]> }>} */ const childrenCache = new WeakMap();

/** Build or reuse parent -> children[] reverse index for a parentOf Map. @param {Map<string, string | null>} parentMap */
function getChildrenMap(parentMap) {
  const cached = childrenCache.get(parentMap);
  if (cached && cached.size === parentMap.size) return cached.kids;
  /** @type {Map<string, string[]>} */ const kids = new Map();
  for (const [child, parent] of parentMap) {
    if (!parent) continue;
    let arr = kids.get(parent);
    if (!arr) { arr = []; kids.set(parent, arr); }
    arr.push(child);
  }
  childrenCache.set(parentMap, { size: parentMap.size, kids });
  return kids;
}

/** Build or reuse CSR adjacency index for a Links object. @param {Links} links @returns {Adjacent} */
function getAdj(links) {
  const cached = adjCache.get(links);
  if (cached && cached.rev === links.rev && cached.edgeCount === links.from.length && cached.nodeCount === links.ids.length) {
    return cached;
  }
  const V = links.ids.length;
  const E = links.from.length;
  /** @type {Map<string, number>} */ const idToIdx = new Map();
  let hasSymbols = false;
  for (const [i, id] of links.ids.entries()) {
    idToIdx.set(id, i);
    if (id.charCodeAt(0) === 115 && id.charCodeAt(1) === 58) hasSymbols = true; // 's:'
  }
  const outDeg = new Int32Array(V);
  const inDeg = new Int32Array(V);
  for (let e = 0; e < E; ++e) {
    const u = /** @type {number} */ (links.from[e]), v = /** @type {number} */ (links.to[e]);
    if (u >= 0 && u < V && v >= 0 && v < V && u !== v) {
      ++/** @type {number} */ (outDeg[u]);
      ++/** @type {number} */ (inDeg[v]);
    }
  }
  const outOff = new Int32Array(V + 1);
  const inOff = new Int32Array(V + 1);
  for (let i = 0; i < V; ++i) {
    outOff[i + 1] = /** @type {number} */ (outOff[i]) + /** @type {number} */ (outDeg[i]);
    inOff[i + 1] = /** @type {number} */ (inOff[i]) + /** @type {number} */ (inDeg[i]);
  }
  const outEdges = new Int32Array(/** @type {number} */ (outOff[V]));
  const inEdges = new Int32Array(/** @type {number} */ (inOff[V]));
  const outCur = new Int32Array(outOff.subarray(0, V));
  const inCur = new Int32Array(inOff.subarray(0, V));
  for (let e = 0; e < E; ++e) {
    const u = /** @type {number} */ (links.from[e]), v = /** @type {number} */ (links.to[e]);
    if (u >= 0 && u < V && v >= 0 && v < V && u !== v) {
      outEdges[/** @type {number} */ (outCur[u])++] = e;
      inEdges[/** @type {number} */ (inCur[v])++] = e;
    }
  }
  const entry = { rev: links.rev, edgeCount: E, nodeCount: V, idToIdx, outOff, outEdges, inOff, inEdges, hasSymbols };
  adjCache.set(links, entry);
  return entry;
}

/** @type {(v: Drawn) => v is ReadonlyMap<string, unknown>} */
const isMap = v => v instanceof Map;

/** Normalize drawn-id collection into a Set<string>. @param {Drawn} idsNowDrawn @returns {Set<string>} */
function toIdSet(idsNowDrawn) {
  if (idsNowDrawn instanceof Set) return idsNowDrawn;
  if (isMap(idsNowDrawn)) return new Set(idsNowDrawn.keys());
  if (Array.isArray(idsNowDrawn)) return new Set(idsNowDrawn);
  if (idsNowDrawn && typeof idsNowDrawn === 'object') return new Set(Object.keys(idsNowDrawn));
  return new Set();
}

/** Build a parent lookup function from optional explicit parentOf + atlas ID structure fallback. @param {Parents | undefined} parentOf @param {Set<string>} drawnSet */
function makeParentFn(parentOf, drawnSet) {
  /** @type {((id: string) => string | null | undefined) | null} */
  let explicit = null;
  if (typeof parentOf === 'function') explicit = parentOf;
  else if (parentOf instanceof Map) explicit = id => parentOf.get(id) ?? null;
  else if (parentOf && typeof parentOf === 'object') explicit = id => (Object.hasOwn(parentOf, id) ? parentOf[id] : null);

  /** @type {Map<string, string> | null} */
  let dirToDrawnFolder = null;
  const ensureDirMap = () => {
    if (dirToDrawnFolder) return dirToDrawnFolder;
    dirToDrawnFolder = new Map();
    if (!drawnSet) return dirToDrawnFolder;
    for (const id of drawnSet) {
      if (id.startsWith('d:')) {
        const rest = id.slice(2);
        const slash = rest.indexOf('/');
        if (slash > 0) {
          const dir = rest.slice(slash + 1);
          if (!dirToDrawnFolder.has(dir)) dirToDrawnFolder.set(dir, id);
          else dirToDrawnFolder.set(dir, ''); // ambiguous across products: do not guess
        }
      }
    }
    return dirToDrawnFolder;
  };

  return (/** @type {string} */ id) => {
    if (explicit) {
      const p = explicit(id);
      if (p) return p;
    }
    if (!id) return null;
    if (id.startsWith('s:')) {
      const h = id.indexOf('#');
      if (h > 2) return 'f:' + id.slice(2, h);
    }
    if (id.startsWith('f:')) {
      const rel = id.slice(2);
      const dm = ensureDirMap();
      let cur = rel;
      while (true) {
        const sl = cur.lastIndexOf('/');
        if (sl <= 0) break;
        cur = cur.slice(0, sl);
        const f = dm.get(cur);
        if (f) return f;
      }
    }
    if (id.startsWith('d:')) {
      const rest = id.slice(2);
      const sl = rest.lastIndexOf('/');
      if (sl > 0) {
        const up = rest.slice(0, sl);
        return up.includes('/') ? 'd:' + up : 'p:' + up;
      }
    }
    const sl = id.lastIndexOf('/');
    if (sl > 0 && !id.startsWith('f:') && !id.startsWith('s:') && !id.startsWith('d:')) {
      return id.slice(0, sl);
    }
    return null;
  };
}

/**
 * Roll up links for `chosen` to what is currently drawn on screen (`idsNowDrawn`),
 * keeping at most `limit` (default 12) heaviest each way ('in' and 'out') and counting the rest in `.more`.
 * @param {Links} links
 * @param {Drawn} idsNowDrawn
 * @param {string} chosen
 * @param {{ limit?: number | undefined, parentOf?: Parents | undefined }} [opts]
 * @returns {Rolled}
 */
function roll(links, idsNowDrawn, chosen, opts = {}) {
  const limit = opts.limit == null ? DEFAULT_LIMIT : Math.max(0, opts.limit | 0);
  if (!links || !links.ids || !links.from || !chosen) return Object.assign(/** @type {Joined[]} */ ([]), { chosen: chosen || '', more: { in: 0, out: 0 }, total: { in: 0, out: 0, inWeight: 0, outWeight: 0 } });

  const drawnSet = toIdSet(idsNowDrawn);
  const getParent = makeParentFn(opts.parentOf, drawnSet);
  const adj = getAdj(links);

  const chosenAnc = new Set([chosen]);
  {
    let cur = chosen;
    for (let g = 0; g < 64; ++g) {
      const p = getParent(cur);
      if (!p || chosenAnc.has(p)) break;
      chosenAnc.add(p);
      cur = p;
    }
  }

  /** @typedef {{ id: string, rolled: boolean }} Target */
  /** @type {Map<string, Target | null>} */ const resolveCache = new Map();
  function resolveDrawn(/** @type {string} */ id) {
    const hit = resolveCache.get(id);
    if (hit !== undefined) return hit;
    if (drawnSet.has(id)) {
      const res = chosenAnc.has(id) ? null : { id, rolled: false };
      resolveCache.set(id, res);
      return res;
    }
    let cur = id;
    /** @type {Target | null} */ let res = null;
    for (let g = 0; g < 64; ++g) {
      const p = getParent(cur);
      if (!p || p === cur) break;
      if (chosenAnc.has(p)) { res = null; break; }
      if (drawnSet.has(p)) { res = { id: p, rolled: true }; break; }
      cur = p;
    }
    resolveCache.set(id, res);
    return res;
  }

  /** @typedef {Map<string, { id: string, n: number, kinds: Set<string>, ends: Set<string> }>} Side */
  /** @type {Side} */ const inMap = new Map();
  /** @type {Side} */ const outMap = new Map();

  const addSide = (/** @type {Side} */ map, /** @type {string} */ otherId, /** @type {number} */ weight, /** @type {string} */ kindStr) => {
    const target = resolveDrawn(otherId);
    if (!target) return;
    let rec = map.get(target.id);
    if (!rec) {
      rec = { id: target.id, n: 0, kinds: new Set(), ends: new Set() };
      map.set(target.id, rec);
    }
    rec.n += weight;
    if (kindStr) rec.kinds.add(kindStr);
    if (target.rolled) rec.ends.add(otherId);
  };

  const chosenIdx = adj.idToIdx.get(chosen);
  const chosenIsFileWithSymbols = chosen.startsWith('f:') && adj.hasSymbols;
  const chosenIsExplicitContainer = chosenIdx === undefined || chosen.startsWith('p:') || chosen.startsWith('d:') || chosen.startsWith('g:') || chosen === 'system' || chosenIsFileWithSymbols;

  if (!chosenIsExplicitContainer && chosenIdx !== undefined && !opts.parentOf) {
    for (let p = /** @type {number} */ (adj.outOff[chosenIdx]); p < /** @type {number} */ (adj.outOff[chosenIdx + 1]); ++p) {
      const e = /** @type {number} */ (adj.outEdges[p]);
      addSide(outMap, /** @type {string} */ (links.ids[/** @type {number} */ (links.to[e])]), links.n[e] || 1, links.kinds[/** @type {number} */ (links.kind[e])] || '');
    }
    for (let p = /** @type {number} */ (adj.inOff[chosenIdx]); p < /** @type {number} */ (adj.inOff[chosenIdx + 1]); ++p) {
      const e = /** @type {number} */ (adj.inEdges[p]);
      addSide(inMap, /** @type {string} */ (links.ids[/** @type {number} */ (links.from[e])]), links.n[e] || 1, links.kinds[/** @type {number} */ (links.kind[e])] || '');
    }
  } else {
    const V = links.ids.length;
    /** @type {number[]} */ const chosenSubIdx = [];
    const inChosen = new Uint8Array(V);
    const symPrefix = chosen.startsWith('f:') ? 's:' + chosen.slice(2) + '#' : '';

    if (chosenIdx !== undefined) { inChosen[chosenIdx] = 1; chosenSubIdx.push(chosenIdx); }

    if (opts.parentOf instanceof Map) {
      // O(|subtree(chosen)|) BFS using cached reverse children map: avoids scanning all 40k nodes!
      const kidsMap = getChildrenMap(opts.parentOf);
      const stack = [chosen];
      const visited = new Set([chosen]);
      for (let cur = stack.pop(); cur !== undefined; cur = stack.pop()) {
        const ci = adj.idToIdx.get(cur);
        if (ci !== undefined && !inChosen[ci]) { inChosen[ci] = 1; chosenSubIdx.push(ci); }
        const ks = kidsMap.get(cur);
        if (ks) {
          for (const k of ks) {
            if (!visited.has(k)) { visited.add(k); stack.push(k); }
          }
        }
      }
    } else {
      const needFullSubtree = chosenIdx === undefined || opts.parentOf || chosen.startsWith('p:') || chosen.startsWith('d:') || chosen.startsWith('g:') || chosen === 'system';
      if (needFullSubtree) {
        /** @type {Map<string, number>} */ const memo = new Map();
        memo.set(chosen, 1);
        const belongs = (/** @type {string} */ id) => {
          const hit = memo.get(id);
          if (hit !== undefined) return hit;
          const trail = [id];
          let cur = id, ans = 0;
          for (let g = 0; g < 64; ++g) {
            const p = getParent(cur);
            if (!p || p === cur) break;
            const m = memo.get(p);
            if (m !== undefined) { ans = m; break; }
            if (p === chosen) { ans = 1; break; }
            trail.push(p);
            cur = p;
          }
          for (const q of trail) memo.set(q, ans);
          return ans;
        };
        for (let i = 0; i < V; ++i) {
          if (!inChosen[i] && belongs(/** @type {string} */ (links.ids[i]))) {
            inChosen[i] = 1;
            chosenSubIdx.push(i);
          }
        }
      } else if (symPrefix) {
        for (let i = 0; i < V; ++i) {
          if (/** @type {string} */ (links.ids[i]).startsWith(symPrefix) && !inChosen[i]) {
            inChosen[i] = 1;
            chosenSubIdx.push(i);
          }
        }
      }
    }

    // Iterate CSR incident edges directly for chosen's subtree (O(sum of degrees), never O(E) scan!).
    for (const u of chosenSubIdx) {
      for (let p = /** @type {number} */ (adj.outOff[u]); p < /** @type {number} */ (adj.outOff[u + 1]); ++p) {
        const e = /** @type {number} */ (adj.outEdges[p]);
        const v = /** @type {number} */ (links.to[e]);
        if (!inChosen[v]) addSide(outMap, /** @type {string} */ (links.ids[v]), links.n[e] || 1, links.kinds[/** @type {number} */ (links.kind[e])] || '');
      }
      for (let p = /** @type {number} */ (adj.inOff[u]); p < /** @type {number} */ (adj.inOff[u + 1]); ++p) {
        const e = /** @type {number} */ (adj.inEdges[p]);
        const u2 = /** @type {number} */ (links.from[e]);
        if (!inChosen[u2]) addSide(inMap, /** @type {string} */ (links.ids[u2]), links.n[e] || 1, links.kinds[/** @type {number} */ (links.kind[e])] || '');
      }
    }
  }

  const finalize = (/** @type {Side} */ map, /** @type {'in' | 'out'} */ dir) => {
    /** @type {Joined[]} */ const arr = [];
    let totalWeight = 0;
    for (const r of map.values()) {
      totalWeight += r.n;
      arr.push({
        id: r.id,
        dir,
        n: r.n,
        kinds: [...r.kinds].sort(),
        under: r.ends.size,
      });
    }
    arr.sort((a, b) => b.n - a.n || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    return { arr, totalWeight };
  };

  const outSide = finalize(outMap, 'out');
  const inSide = finalize(inMap, 'in');
  const topOut = outSide.arr.slice(0, limit);
  const topIn = inSide.arr.slice(0, limit);

  return Object.assign([...topOut, ...topIn], {
    chosen,
    more: {
      in: Math.max(0, inSide.arr.length - topIn.length),
      out: Math.max(0, outSide.arr.length - topOut.length),
    },
    total: {
      in: inSide.arr.length,
      out: outSide.arr.length,
      inWeight: inSide.totalWeight,
      outWeight: outSide.totalWeight,
    },
  });
}

// =========================================================================
// TARJAN SCC, LAYERING, AND SPARSE FEEDBACK-ARC ORDERING
// =========================================================================

/** Dynamic max-heap for O((V + E) log V) greedy FAS ordering on large SCCs without dense O(k^2) memory. */
function makeMaxHeap() {
  /** @type {number[]} */ const keys = [];
  /** @type {number[]} */ const vals = [];
  return {
    get size() { return keys.length; },
    push(/** @type {number} */ k, /** @type {number} */ v) {
      let i = keys.length;
      keys.push(k); vals.push(v);
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (/** @type {number} */ (vals[p]) > v || (vals[p] === v && /** @type {number} */ (keys[p]) < k)) break;
        keys[i] = /** @type {number} */ (keys[p]); vals[i] = /** @type {number} */ (vals[p]);
        i = p;
      }
      keys[i] = k; vals[i] = v;
    },
    /** the first. Not to be asked of an empty heap @returns {[key: number, value: number]} */
    pop() {
      const topK = /** @type {number} */ (keys[0]), topV = /** @type {number} */ (vals[0]);
      const lastK = /** @type {number} */ (keys.pop()), lastV = /** @type {number} */ (vals.pop());
      const n = keys.length;
      if (n > 0) {
        let i = 0;
        const half = n >> 1;
        while (i < half) {
          let c = (i << 1) + 1;
          const r = c + 1;
          if (r < n && (/** @type {number} */ (vals[r]) > /** @type {number} */ (vals[c]) || (vals[r] === vals[c] && /** @type {number} */ (keys[r]) < /** @type {number} */ (keys[c])))) c = r;
          if (lastV > /** @type {number} */ (vals[c]) || (lastV === vals[c] && lastK < /** @type {number} */ (keys[c]))) break;
          keys[i] = /** @type {number} */ (keys[c]); vals[i] = /** @type {number} */ (vals[c]);
          i = c;
        }
        keys[i] = lastK; vals[i] = lastV;
      }
      return [topK, topV];
    },
  };
}

/**
 * Aggregate a Links graph onto a set of modules, then run iterative Tarjan SCC,
 * longest-path layering from foundation sinks, and cycle-block ordering maximizing
 * below-diagonal weight (`row > col`). Memory is strictly O(M + E) even on 40k-node cycles.
 * @param {Links} links @param {Modules | undefined} modules @param {Grouping} [opts]
 */
function analyzeModules(links, modules, opts = {}) {
  /** @type {string[]} */
  const modIds = [];
  /** @type {Map<string, number>} */
  const modSizes = new Map();
  /** @type {Set<string>} */ const seenMod = new Set();

  if (Array.isArray(modules) && modules.length) {
    for (const m of modules) {
      const id = typeof m === 'string' ? m : (m && typeof m.id === 'string' ? m.id : '');
      if (!id || seenMod.has(id)) continue;
      seenMod.add(id);
      modIds.push(id);
      if (typeof m === 'object' && m && m.size !== undefined && Number.isFinite(m.size) && m.size > 0) {
        modSizes.set(id, m.size);
      }
    }
  } else if (links && Array.isArray(links.ids)) {
    for (const id of links.ids) {
      if (!seenMod.has(id)) { seenMod.add(id); modIds.push(id); }
    }
  }

  if (opts.sizes) {
    if (opts.sizes instanceof Map) {
      for (const [k, v] of opts.sizes) if (Number.isFinite(v) && v > 0) modSizes.set(k, v);
    } else if (typeof opts.sizes === 'object') {
      for (const k in opts.sizes) { const v = opts.sizes[k]; if (v !== undefined && Number.isFinite(v) && v > 0) modSizes.set(k, v); }
    }
  }

  modIds.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const M = modIds.length;
  /** @type {Map<string, number>} */ const modIdx = new Map();
  for (let i = 0; i < M; ++i) modIdx.set(/** @type {string} */ (modIds[i]), i);

  const { moduleOf } = opts;
  /** @type {((id: string) => string | null | undefined) | null} */
  const modOfFn = typeof moduleOf === 'function' ? moduleOf
    : moduleOf instanceof Map ? id => moduleOf.get(id)
    : moduleOf && typeof moduleOf === 'object' ? id => moduleOf[id]
    : null;
  const getParent = opts.parentOf ? makeParentFn(opts.parentOf, seenMod) : null;
  /** @type {Map<string, number>} */ const nodeModCache = new Map();
  const resolveMod = (/** @type {string} */ id) => {
    const direct = modIdx.get(id);
    if (direct !== undefined) return direct;
    const hit = nodeModCache.get(id);
    if (hit !== undefined) return hit;
    let ans = -1;
    if (modOfFn) {
      const m = modOfFn(id), at = m == null ? undefined : modIdx.get(m);
      if (at !== undefined) ans = at;
    } else if (getParent) {
      let cur = id;
      for (let g = 0; g < 64; ++g) {
        const p = getParent(cur);
        if (!p || p === cur) break;
        const mi = modIdx.get(p);
        if (mi !== undefined) { ans = mi; break; }
        cur = p;
      }
    }
    nodeModCache.set(id, ans);
    return ans;
  };

  /** @type {Array<Map<number, Sum>>} */
  const outMaps = Array.from({ length: M }, () => new Map());
  const outWeight = new Float64Array(M);
  const inWeight = new Float64Array(M);
  let totalWeight = 0;

  if (links && links.from && links.to && links.ids) {
    const V = links.ids.length;
    const E = links.from.length;
    const nodeToMod = new Int32Array(V);
    for (let i = 0; i < V; ++i) nodeToMod[i] = resolveMod(/** @type {string} */ (links.ids[i]));
    for (let e = 0; e < E; ++e) {
      const fu = /** @type {number} */ (links.from[e]), fv = /** @type {number} */ (links.to[e]);
      if (fu < 0 || fu >= V || fv < 0 || fv >= V) continue;
      const u = /** @type {number} */ (nodeToMod[fu]), v = /** @type {number} */ (nodeToMod[fv]);
      if (u < 0 || v < 0 || u === v) continue;
      const w = links.n[e] || 1;
      const k = links.kinds[/** @type {number} */ (links.kind[e])] || '';
      const out = /** @type {Map<number, Sum>} */ (outMaps[u]);
      let rec = out.get(v);
      if (!rec) { rec = { n: 0, kinds: new Set() }; out.set(v, rec); }
      rec.n += w;
      if (k) rec.kinds.add(k);
      /** @type {number} */ (outWeight[u]) += w;
      /** @type {number} */ (inWeight[v]) += w;
      totalWeight += w;
    }
  }

  /** @type {number[][]} */
  const adj = new Array(M);
  for (let u = 0; u < M; ++u) {
    adj[u] = [.../** @type {Map<number, Sum>} */ (outMaps[u]).keys()].sort((a, b) => a - b);
  }

  // Iterative Tarjan SCC (O(M + E), stack-safe at any size).
  const disc = new Int32Array(M).fill(-1);
  const low = new Int32Array(M);
  const onStack = new Uint8Array(M);
  /** @type {number[]} */ const tarjanStack = [];
  const compOf = new Int32Array(M).fill(-1);
  /** @type {number[][]} */
  const sccs = [];
  let timer = 0;

  const callU = new Int32Array(M);
  const callI = new Int32Array(M);

  for (let start = 0; start < M; ++start) {
    if (disc[start] !== -1) continue;
    let sp = 0;
    callU[0] = start;
    callI[0] = 0;
    disc[start] = low[start] = timer++;
    tarjanStack.push(start);
    onStack[start] = 1;

    while (sp >= 0) {
      const u = /** @type {number} */ (callU[sp]);
      const idx = /** @type {number} */ (callI[sp]);
      const nbrs = /** @type {number[]} */ (adj[u]);
      if (idx < nbrs.length) {
        callI[sp] = idx + 1;
        const v = /** @type {number} */ (nbrs[idx]);
        if (disc[v] === -1) {
          disc[v] = low[v] = timer++;
          tarjanStack.push(v);
          onStack[v] = 1;
          ++sp;
          callU[sp] = v;
          callI[sp] = 0;
        } else if (onStack[v]) {
          if (/** @type {number} */ (disc[v]) < /** @type {number} */ (low[u])) low[u] = /** @type {number} */ (disc[v]);
        }
      } else {
        if (low[u] === disc[u]) {
          /** @type {number[]} */ const comp = [];
          const cid = sccs.length;
          while (true) {
            const w = /** @type {number} */ (tarjanStack.pop());
            onStack[w] = 0;
            compOf[w] = cid;
            comp.push(w);
            if (w === u) break;
          }
          comp.sort((a, b) => a - b);
          sccs.push(comp);
        }
        --sp;
        if (sp >= 0) {
          const parent = /** @type {number} */ (callU[sp]);
          if (/** @type {number} */ (low[u]) < /** @type {number} */ (low[parent])) low[parent] = /** @type {number} */ (low[u]);
        }
      }
    }
  }

  // Condensation DAG: C -> D means C uses D (D is a foundation of C).
  const C = sccs.length;
  /** @type {Set<number>[]} */ const dagOut = Array.from({ length: C }, () => new Set());
  /** @type {Set<number>[]} */ const dagIn = Array.from({ length: C }, () => new Set());
  const compInW = new Float64Array(C);
  const compOutW = new Float64Array(C);

  for (let u = 0; u < M; ++u) {
    const cu = /** @type {number} */ (compOf[u]);
    for (const [v, rec] of /** @type {Map<number, Sum>} */ (outMaps[u])) {
      const cv = /** @type {number} */ (compOf[v]);
      if (cu !== cv) {
        dagOut[cu]?.add(cv);
        dagIn[cv]?.add(cu);
        /** @type {number} */ (compOutW[cu]) += rec.n;
        /** @type {number} */ (compInW[cv]) += rec.n;
      }
    }
  }

  // Tarjan emits SCCs in reverse topological order (sinks first).
  const compLayer = new Int32Array(C);
  for (let c = 0; c < C; ++c) {
    let best = 0;
    for (const dep of /** @type {Set<number>} */ (dagOut[c])) {
      const l = /** @type {number} */ (compLayer[dep]) + 1;
      if (l > best) best = l;
    }
    compLayer[c] = best;
  }

  // Kahn's topological sort of SCCs from sinks (foundations, layer 0) to top consumers.
  const remDeps = new Int32Array(C);
  for (let c = 0; c < C; ++c) remDeps[c] = /** @type {Set<number>} */ (dagOut[c]).size;
  /** the first name in a part of the order */ const first = (/** @type {number} */ c) => /** @type {string} */ (modIds[/** @type {number} */ (sccs[c]?.[0])]);
  const cmpComp = (/** @type {number} */ a, /** @type {number} */ b) =>
    /** @type {number} */ (compLayer[a]) - /** @type {number} */ (compLayer[b]) ||
    /** @type {number} */ (compInW[b]) - /** @type {number} */ (compInW[a]) ||
    /** @type {number} */ (compOutW[a]) - /** @type {number} */ (compOutW[b]) ||
    (first(a) < first(b) ? -1 : 1);

  /** @type {number[]} */ const ready = [];
  for (let c = 0; c < C; ++c) if (remDeps[c] === 0) ready.push(c);
  // Use a binary min-heap for O(C log C) when C is large (up to 40k).
  /** @type {number[]} */ const readyHeap = [];
  const pushReady = (/** @type {number} */ c) => {
    let i = readyHeap.length;
    readyHeap.push(c);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (cmpComp(/** @type {number} */ (readyHeap[p]), c) <= 0) break;
      readyHeap[i] = /** @type {number} */ (readyHeap[p]);
      i = p;
    }
    readyHeap[i] = c;
  };
  const popReady = () => {
    const top = /** @type {number} */ (readyHeap[0]);
    const last = /** @type {number} */ (readyHeap.pop());
    const n = readyHeap.length;
    if (n > 0) {
      let i = 0;
      const half = n >> 1;
      while (i < half) {
        let ch = (i << 1) + 1;
        const r = ch + 1;
        if (r < n && cmpComp(/** @type {number} */ (readyHeap[r]), /** @type {number} */ (readyHeap[ch])) < 0) ch = r;
        if (cmpComp(last, /** @type {number} */ (readyHeap[ch])) <= 0) break;
        readyHeap[i] = /** @type {number} */ (readyHeap[ch]);
        i = ch;
      }
      readyHeap[i] = last;
    }
    return top;
  };
  for (const c of ready) pushReady(c);

  /** @type {number[]} */
  const compOrder = [];
  while (readyHeap.length) {
    const c = popReady();
    compOrder.push(c);
    for (const consumer of /** @type {Set<number>} */ (dagIn[c])) {
      if (--/** @type {number} */ (remDeps[consumer]) === 0) pushReady(consumer);
    }
  }

  /**
   * Order vertices inside a single cycle SCC to maximize below-diagonal weight (`pos[u] > pos[v]`).
   * - k <= 10: exact Held-Karp bitmask DP (O(k^2 2^k))
   * - k > 10: sparse O((k + E_scc) log k) Eades-Lin-Smyth greedy FAS + O(k) adjacent swaps (zero O(k^2) memory!)
   * @param {number[]} comp @returns {number[]}
   */
  function orderCycle(comp) {
    const k = comp.length;
    if (k <= 1) return comp;
    /** @type {Map<number, number>} */ const localIdx = new Map();
    for (let i = 0; i < k; ++i) localIdx.set(/** @type {number} */ (comp[i]), i);
    /** what the i-th uses */ const uses = (/** @type {number} */ i) => /** @type {Map<number, Sum>} */ (outMaps[/** @type {number} */ (comp[i])]);

    if (k <= 10) {
      const W = new Float64Array(k * k);
      for (let i = 0; i < k; ++i) {
        for (const [v, rec] of uses(i)) {
          const j = localIdx.get(v);
          if (j !== undefined && j !== i) W[i * k + j] = rec.n;
        }
      }
      const N = 1 << k;
      const dp = new Float64Array(N).fill(-1);
      const prev = new Int32Array(N).fill(-1);
      dp[0] = 0;
      for (let mask = 0; mask < N; ++mask) {
        const base = /** @type {number} */ (dp[mask]);
        if (base < 0) continue;
        for (let x = 0; x < k; ++x) {
          if (mask & (1 << x)) continue;
          let gain = 0;
          const row = x * k;
          for (let y = 0; y < k; ++y) {
            if (mask & (1 << y)) gain += /** @type {number} */ (W[row + y]);
          }
          const nmask = mask | (1 << x);
          const cand = base + gain;
          if (cand > /** @type {number} */ (dp[nmask])) { dp[nmask] = cand; prev[nmask] = x; }
        }
      }
      /** @type {number[]} */ const seq = new Array(k);
      let mask = N - 1;
      for (let p = k - 1; p >= 0; --p) {
        const x = /** @type {number} */ (prev[mask]);
        seq[p] = /** @type {number} */ (comp[x]);
        mask ^= 1 << x;
      }
      return seq;
    }

    // Sparse intra-SCC adjacency for O((k + E) log k) memory & time.
    /** @type {Array<Array<[number, number]>>} */ const locOut = Array.from({ length: k }, () => []);
    /** @type {Array<Array<[number, number]>>} */ const locIn = Array.from({ length: k }, () => []);
    const inW = new Float64Array(k);
    const outW = new Float64Array(k);
    for (let i = 0; i < k; ++i) {
      for (const [v, rec] of uses(i)) {
        const j = localIdx.get(v);
        if (j === undefined || j === i) continue;
        locOut[i]?.push([j, rec.n]);
        locIn[j]?.push([i, rec.n]);
        /** @type {number} */ (outW[i]) += rec.n;
        /** @type {number} */ (inW[j]) += rec.n;
      }
    }

    const active = new Uint8Array(k).fill(1);
    /** @type {number[]} */ const sinkQ = [];
    /** @type {number[]} */ const srcQ = [];
    const heap = makeMaxHeap();
    for (let i = 0; i < k; ++i) {
      if (/** @type {number} */ (outW[i]) <= 0) sinkQ.push(i);
      else if (/** @type {number} */ (inW[i]) <= 0) srcQ.push(i);
      else heap.push(i, /** @type {number} */ (inW[i]) - /** @type {number} */ (outW[i]));
    }

    /** @type {number[]} */ const left = [];
    /** @type {number[]} */ const right = [];
    let rem = k;
    const removeNode = (/** @type {number} */ x) => {
      active[x] = 0;
      --rem;
      for (const [u, w] of /** @type {Array<[number, number]>} */ (locIn[x])) {
        if (!active[u]) continue;
        /** @type {number} */ (outW[u]) -= w;
        if (/** @type {number} */ (outW[u]) <= 0) sinkQ.push(u);
        else heap.push(u, /** @type {number} */ (inW[u]) - /** @type {number} */ (outW[u]));
      }
      for (const [v, w] of /** @type {Array<[number, number]>} */ (locOut[x])) {
        if (!active[v]) continue;
        /** @type {number} */ (inW[v]) -= w;
        if (/** @type {number} */ (inW[v]) <= 0) srcQ.push(v);
        else heap.push(v, /** @type {number} */ (inW[v]) - /** @type {number} */ (outW[v]));
      }
    };

    while (rem > 0) {
      for (let x = sinkQ.pop(); x !== undefined; x = sinkQ.pop()) {
        if (active[x]) { left.push(x); removeNode(x); }
      }
      for (let x = srcQ.pop(); x !== undefined; x = srcQ.pop()) {
        if (active[x]) { right.push(x); removeNode(x); }
      }
      if (rem === 0) break;
      let picked = -1;
      while (heap.size > 0) {
        const [cand, val] = heap.pop();
        if (!active[cand]) continue;
        if (Math.abs((/** @type {number} */ (inW[cand]) - /** @type {number} */ (outW[cand])) - val) > 1e-9) continue; // stale lazy entry
        picked = cand;
        break;
      }
      if (picked < 0) {
        for (let i = 0; i < k; ++i) if (active[i]) { picked = i; break; }
      }
      left.push(picked);
      removeNode(picked);
    }

    right.reverse();
    const perm = [...left, ...right];

    // O(k) adjacent-swap local improvement pass via O(1) outMaps lookups.
    for (let pass = 0; pass < 4; ++pass) {
      let improved = false;
      for (let i = 0; i + 1 < k; ++i) {
        const a = /** @type {number} */ (perm[i]), b = /** @type {number} */ (perm[i + 1]);
        const wab = uses(a).get(/** @type {number} */ (comp[b]))?.n || 0;
        const wba = uses(b).get(/** @type {number} */ (comp[a]))?.n || 0;
        if (wab > wba) {
          perm[i] = b; perm[i + 1] = a;
          improved = true;
        }
      }
      if (!improved) break;
    }
    return perm.map(i => /** @type {number} */ (comp[i]));
  }

  /** @type {string[]} */
  const order = [];
  /** @type {Record<string, number>} */
  const layers = {};
  /** @type {Block[]} */
  const blocks = [];
  /** @type {string[][]} */
  const cycles = [];

  for (const cid of compOrder) {
    const comp = /** @type {number[]} */ (sccs[cid]);
    const ordered = orderCycle(comp);
    const start = order.length;
    const ids = ordered.map(u => /** @type {string} */ (modIds[u]));
    for (const id of ids) {
      order.push(id);
      layers[id] = /** @type {number} */ (compLayer[cid]);
    }
    if (ids.length >= 2) {
      blocks.push({ start, end: order.length, ids });
      cycles.push(ids);
    }
  }

  /** @type {Map<string, number>} */ const posOf = new Map();
  for (let i = 0; i < order.length; ++i) posOf.set(/** @type {string} */ (order[i]), i);

  return { modIds, modSizes, outMaps, outWeight, inWeight, totalWeight, order, posOf, layers, blocks, cycles, compOf };
}

/**
 * Select the few module-level links worth drawing when zoomed out (docs/ZUI.md, 10.3):
 * - Above expected from module sizes (lift > 1)
 * - At most `maxPerModule` (default 2) normal outgoing links per module
 * - Always every link that goes against the layers (cycle back-edges)
 * @param {Links} links
 * @param {Modules} [modules]
 * @param {Grouping & { maxPerModule?: number | undefined }} [opts]
 * @returns {{ edges: Edge[], layers: Record<string, number>, cycles: string[][], order: string[] }}
 */
function between(links, modules, opts = {}) {
  const maxPer = opts.maxPerModule == null ? DEFAULT_PER_MODULE : Math.max(0, opts.maxPerModule | 0);
  const info = analyzeModules(links, modules, opts);
  const { modIds, modSizes, outMaps, outWeight, inWeight, totalWeight, order, posOf, layers, cycles, compOf } = info;
  const M = modIds.length;

  const size = new Float64Array(M);
  let sumS = 0, sumS2 = 0;
  for (const [i, id] of modIds.entries()) {
    const explicit = modSizes.get(id);
    const s = explicit != null && explicit > 0 ? explicit : Math.max(1, /** @type {number} */ (outWeight[i]) + /** @type {number} */ (inWeight[i]));
    size[i] = s;
    sumS += s;
    sumS2 += s * s;
  }
  const denom = sumS * sumS - sumS2;

  /** @type {Edge[]} */ const againstEdges = [];
  /** @type {Array<{ edge: Edge, score: number }>} */ const normalCandidates = [];

  for (let u = 0; u < modIds.length; ++u) {
    const fromId = /** @type {string} */ (modIds[u]);
    const row = /** @type {number} */ (posOf.get(fromId));
    for (const [v, rec] of /** @type {Map<number, Sum>} */ (outMaps[u])) {
      const toId = /** @type {string} */ (modIds[v]);
      const col = /** @type {number} */ (posOf.get(toId));
      const expected = denom > 0 && totalWeight > 0 ? totalWeight * (/** @type {number} */ (size[u]) * /** @type {number} */ (size[v])) / denom : 0;
      const lift = expected > 0 ? rec.n / expected : (rec.n > 0 ? Infinity : 0);
      const against = row < col;
      const inCycle = compOf[u] === compOf[v];
      /** @type {Edge} */ const edge = {
        from: fromId,
        to: toId,
        n: rec.n,
        kinds: [...rec.kinds].sort(),
        expected: Math.round(expected * 1000) / 1000,
        lift: Number.isFinite(lift) ? Math.round(lift * 1000) / 1000 : 0,
        against,
        inCycle,
      };
      if (against) {
        againstEdges.push(edge);
      } else if (rec.n > expected * (1 + 1e-9)) {
        const score = expected > 0 ? rec.n * Math.log(rec.n / expected) : rec.n;
        normalCandidates.push({ edge, score });
      }
    }
  }

  normalCandidates.sort((a, b) =>
    b.score - a.score ||
    b.edge.n - a.edge.n ||
    (a.edge.from < b.edge.from ? -1 : a.edge.from > b.edge.from ? 1 : 0) ||
    (a.edge.to < b.edge.to ? -1 : a.edge.to > b.edge.to ? 1 : 0)
  );

  /** @type {Map<string, number>} */ const outCount = new Map();
  /** @type {Edge[]} */ const keptNormal = [];
  for (const { edge: e } of normalCandidates) {
    const c = outCount.get(e.from) || 0;
    if (c >= maxPer) continue;
    outCount.set(e.from, c + 1);
    keptNormal.push(e);
  }

  againstEdges.sort((a, b) =>
    b.n - a.n ||
    (a.from < b.from ? -1 : a.from > b.from ? 1 : 0) ||
    (a.to < b.to ? -1 : a.to > b.to ? 1 : 0)
  );

  return {
    edges: [...againstEdges, ...keptNormal],
    layers,
    cycles,
    order,
  };
}

/**
 * Dependency structure matrix (docs/ZUI.md, 10.4): puts cycles in contiguous blocks on the diagonal
 * and maximizes edge weight below the diagonal (`row > col`).
 * @param {Links} links
 * @param {Modules} [modules]
 * @param {Grouping} [opts]
 * @returns {{ order: string[], layers: Record<string, number>, blocks: Block[], cells: Cell[], belowWeight: number, aboveWeight: number, totalWeight: number }}
 */
function matrix(links, modules, opts = {}) {
  const info = analyzeModules(links, modules, opts);
  const { modIds, outMaps, order, posOf, layers, blocks, totalWeight } = info;
  /** @type {Cell[]} */ const cells = [];
  let belowWeight = 0;
  let aboveWeight = 0;

  for (let u = 0; u < modIds.length; ++u) {
    const fromId = /** @type {string} */ (modIds[u]);
    const row = /** @type {number} */ (posOf.get(fromId));
    for (const [v, rec] of /** @type {Map<number, Sum>} */ (outMaps[u])) {
      const toId = /** @type {string} */ (modIds[v]);
      const col = /** @type {number} */ (posOf.get(toId));
      const above = row < col;
      if (above) aboveWeight += rec.n;
      else belowWeight += rec.n;
      cells.push({
        row,
        col,
        from: fromId,
        to: toId,
        n: rec.n,
        kinds: [...rec.kinds].sort(),
        above,
      });
    }
  }

  cells.sort((a, b) => a.row - b.row || a.col - b.col);
  return { order, layers, blocks, cells, belowWeight, aboveWeight, totalWeight };
}

// =========================================================================
// ROUTE: SPACE-COORDINATE BORDER ROUTING, HYSTERESIS (BACK), FIXED-POINT MORPH
// Full mathematical specification in docs/ZUI-LINKS.md.
// =========================================================================

/** Exact segment-vs-AABB intersection test (closed box expanded by eps). @param {number} ax @param {number} ay @param {number} bx @param {number} by @param {Rect} r @param {number} eps */
function segHitsRect(ax, ay, bx, by, r, eps) {
  const rx0 = r.x - eps, ry0 = r.y - eps, rx1 = r.x + r.w + eps, ry1 = r.y + r.h + eps;
  if (Math.max(ax, bx) < rx0 || Math.min(ax, bx) > rx1 || Math.max(ay, by) < ry0 || Math.min(ay, by) > ry1) return false;
  const dx = bx - ax, dy = by - ay;
  let t0 = 0, t1 = 1;
  const clip = (/** @type {number} */ p, /** @type {number} */ q) => {
    if (Math.abs(p) < 1e-15) return q >= 0;
    const t = q / p;
    if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
    else { if (t < t0) return false; if (t < t1) t1 = t; }
    return true;
  };
  return clip(-dx, ax - rx0) && clip(dx, rx1 - ax) && clip(-dy, ay - ry0) && clip(dy, ry1 - ay) && t0 <= t1;
}

/** Test if a triangle (A, Q, B) intersects any name rect in `names`.
 * @param {number} ax @param {number} ay @param {number} qx @param {number} qy @param {number} bx @param {number} by @param {Rect[]} names @param {number} eps */
function triHitsAny(ax, ay, qx, qy, bx, by, names, eps) {
  const tx0 = Math.min(ax, qx, bx), tx1 = Math.max(ax, qx, bx);
  const ty0 = Math.min(ay, qy, by), ty1 = Math.max(ay, qy, by);
  for (let i = 0; i < names.length; ++i) {
    const r = /** @type {Rect} */ (names[i]);
    if (tx1 < r.x - eps || tx0 > r.x + r.w + eps || ty1 < r.y - eps || ty0 > r.y + r.h + eps) continue;
    if (segHitsRect(ax, ay, qx, qy, r, eps) || segHitsRect(qx, qy, bx, by, r, eps) || segHitsRect(bx, by, ax, ay, r, eps)) {
      return true;
    }
    const cx = r.x + r.w * 0.5, cy = r.y + r.h * 0.5;
    const s1 = (qx - ax) * (cy - ay) - (qy - ay) * (cx - ax);
    const s2 = (bx - qx) * (cy - qy) - (by - qy) * (cx - qx);
    const s3 = (ax - bx) * (cy - by) - (ay - by) * (cx - bx);
    if ((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0)) return true;
  }
  return false;
}

/** @param {number} x @param {number} y @param {Rect} r @param {number} eps */
function ptInRect(x, y, r, eps) {
  return x >= r.x - eps && x <= r.x + r.w + eps && y >= r.y - eps && y <= r.y + r.h + eps;
}

/** Quantize a canonical value to 1e-6 so double-precision pan/zoom round-trip jitter never flips ties. */
const q6 = (/** @type {number} */ v) => Math.round(v * 1e6) * 1e-6;

/** Smoothly morph between two curves of identical length at progress t in [0, 1]. @param {Point[]} ptsA @param {Point[]} ptsB @param {number} t @returns {Point[]} */
function morph(ptsA, ptsB, t) {
  const k = smooth(t);
  const n = Math.min(ptsA.length, ptsB.length);
  /** @type {Point[]} */ const out = new Array(n);
  for (let i = 0; i < n; ++i) {
    const a = /** @type {Point} */ (ptsA[i]), b = /** @type {Point} */ (ptsB[i]);
    out[i] = [
      a[0] + (b[0] - a[0]) * k,
      a[1] + (b[1] - a[1]) * k,
    ];
  }
  return out;
}

/**
 * Resample a verified safe polyline to an exact fixed vertex count `count` while preserving
 * every original vertex (when `pts.length <= count`) so every sub-segment stays collinear with
 * the verified safe corridor and never cuts a corner into a name rectangle.
 * @param {Point[]} pts @param {number} count @returns {Point[]}
 */
function fixedSample(pts, count) {
  const k = pts.length;
  const first = pts[0], end = pts[k - 1];
  if (!first || !end) return [];
  if (k === 1) return Array.from({ length: count }, () => [first[0], first[1]]);
  if (k === count) return pts.map(p => [p[0], p[1]]);

  // If fewer vertices than `count`, subdivide existing segments proportionally to length (exact same locus!).
  if (k < count) {
    const segs = k - 1;
    const lens = new Float64Array(segs);
    let total = 0;
    for (let i = 0; i < segs; ++i) {
      const a = /** @type {Point} */ (pts[i]), b = /** @type {Point} */ (pts[i + 1]), len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      lens[i] = len;
      total += len;
    }
    const extra = count - k;
    const subs = new Int32Array(segs); // number of extra interior points per segment
    let assigned = 0;
    if (total > 1e-12) {
      for (let i = 0; i < segs; ++i) {
        const s = Math.floor((/** @type {number} */ (lens[i]) / total) * extra);
        subs[i] = s;
        assigned += s;
      }
      // Distribute remainder to longest segments deterministically.
      while (assigned < extra) {
        let bestI = 0, bestRem = -1;
        for (let i = 0; i < segs; ++i) {
          const rem = (/** @type {number} */ (lens[i]) / total) * extra - /** @type {number} */ (subs[i]);
          if (rem > bestRem) { bestRem = rem; bestI = i; }
        }
        ++/** @type {number} */ (subs[bestI]);
        ++assigned;
      }
    } else {
      subs[0] = extra;
    }
    /** @type {Point[]} */ const out = [[first[0], first[1]]];
    for (let i = 0; i < segs; ++i) {
      const a = /** @type {Point} */ (pts[i]), b = /** @type {Point} */ (pts[i + 1]);
      const parts = /** @type {number} */ (subs[i]) + 1;
      for (let s = 1; s <= parts; ++s) {
        const f = s / parts;
        out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
      }
    }
    return out;
  }

  // If more vertices than `count` (rare maze), resample uniformly by arc length.
  const cum = new Float64Array(k);
  for (let i = 1; i < k; ++i) {
    const a = /** @type {Point} */ (pts[i - 1]), b = /** @type {Point} */ (pts[i]);
    cum[i] = /** @type {number} */ (cum[i - 1]) + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const total = /** @type {number} */ (cum[k - 1]);
  /** @type {Point[]} */ const out = new Array(count);
  out[0] = [first[0], first[1]];
  out[count - 1] = [end[0], end[1]];
  let j = 0;
  for (let i = 1; i < count - 1; ++i) {
    const target = (total * i) / (count - 1);
    while (j + 1 < k - 1 && /** @type {number} */ (cum[j + 1]) < target) ++j;
    const c = /** @type {number} */ (cum[j]), seg = /** @type {number} */ (cum[j + 1]) - c;
    const f = seg > 1e-12 ? (target - c) / seg : 0, a = /** @type {Point} */ (pts[j]), b = /** @type {Point} */ (pts[j + 1]);
    out[i] = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }
  return out;
}

/** Measure geometric length + turns cost of a canonical polyline for hysteresis comparison. @param {Point[]} pts @param {number} turnPenalty */
function pathCost(pts, turnPenalty) {
  let len = 0, turns = 0;
  for (let i = 1; i < pts.length; ++i) {
    const p = /** @type {Point} */ (pts[i - 1]), q = /** @type {Point} */ (pts[i]), bx = q[0] - p[0], by = q[1] - p[1];
    len += Math.hypot(bx, by);
    if (i >= 2) {
      const o = /** @type {Point} */ (pts[i - 2]), ax = p[0] - o[0], ay = p[1] - o[1];
      const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
      if (la > 1e-6 && lb > 1e-6 && (ax * bx + ay * by) / (la * lb) < 0.7) ++turns;
    }
  }
  return len + turns * turnPenalty;
}

/** Parse rects collection into Map<id, Rect & { nameRect?: Rect }>. @param {Map<string, Named> | Record<string, Named> | Array<Named & { id: string }>} rects */
function normalizeRectsInput(rects) {
  /** @type {Map<string, Named>} */ const map = new Map();
  if (!rects) return map;
  if (rects instanceof Map) {
    for (const [id, r] of rects) if (r && r.w > 0 && r.h > 0) map.set(id, r);
  } else if (Array.isArray(rects)) {
    for (const r of rects) {
      if (r && r.id && r.w > 0 && r.h > 0) map.set(r.id, r);
    }
  } else if (typeof rects === 'object') {
    for (const id in rects) {
      const r = rects[id];
      if (r && r.w > 0 && r.h > 0) map.set(id, r);
    }
  }
  return map;
}

/** Extract explicit name rectangles from opts.names and rect.nameRect fields. @param {Map<string, Named>} rectMap @param {Rect[] | Map<string, Rect> | Record<string, Rect> | undefined} optNames */
function extractExplicitNames(rectMap, optNames) {
  /** @type {Rect[]} */ const out = [];
  if (Array.isArray(optNames)) {
    for (const r of optNames) {
      if (r && r.w > 0 && r.h > 0) out.push(r);
    }
  } else if (optNames instanceof Map) {
    for (const r of optNames.values()) if (r && r.w > 0 && r.h > 0) out.push(r);
  } else if (optNames && typeof optNames === 'object') {
    for (const k in optNames) {
      const r = optNames[k];
      if (r && r.w > 0 && r.h > 0) out.push(r);
    }
  }
  for (const r of rectMap.values()) {
    if (r.nameRect && r.nameRect.w > 0 && r.nameRect.h > 0) out.push(r.nameRect);
  }
  return out;
}

function makeMinHeap(/** @type {number} */ cap) {
  const key = new Int32Array(cap);
  const val = new Float64Array(cap);
  let size = 0;
  return {
    get size() { return size; },
    push(/** @type {number} */ k, /** @type {number} */ v) {
      let i = size++;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (/** @type {number} */ (val[p]) < v || (val[p] === v && /** @type {number} */ (key[p]) <= k)) break;
        key[i] = /** @type {number} */ (key[p]); val[i] = /** @type {number} */ (val[p]);
        i = p;
      }
      key[i] = k; val[i] = v;
    },
    /** the first. Not to be asked of an empty heap @returns {[key: number, value: number]} */
    pop() {
      const topK = /** @type {number} */ (key[0]), topV = /** @type {number} */ (val[0]);
      const lastK = /** @type {number} */ (key[--size]), lastV = /** @type {number} */ (val[size]);
      let i = 0;
      const half = size >> 1;
      while (i < half) {
        let c = (i << 1) + 1;
        const r = c + 1;
        if (r < size && (/** @type {number} */ (val[r]) < /** @type {number} */ (val[c]) || (val[r] === val[c] && /** @type {number} */ (key[r]) < /** @type {number} */ (key[c])))) c = r;
        if (lastV < /** @type {number} */ (val[c]) || (lastV === val[c] && lastK <= /** @type {number} */ (key[c]))) break;
        key[i] = /** @type {number} */ (key[c]); val[i] = /** @type {number} */ (val[c]);
        i = c;
      }
      if (size > 0) { key[i] = lastK; val[i] = lastV; }
      return [topK, topV];
    },
  };
}

/**
 * Route connections in the space's own canonical coordinates derived from the things' rects alone,
 * so a pan moves every curve strictly with its ends and a zoom scales it without flipping topology.
 *
 * Supports:
 * - Star mode (`roll()` output `Joined[]`, with `opts.chosen` or `joined.chosen`)
 * - Pair mode (`between()` output `{ from, to, n, against?, kinds? }[]`)
 * - Optional `opts.state` (a `Map`) for hysteresis (`BACK = 0.86`) and smooth fixed-point curve morphing (`opts.dt`).
 * - Optional `opts.view` (`{ x, y, z }`) to route directly in world space coordinates.
 *
 * @param {Want[] & { chosen?: string | undefined }} joined
 * @param {Map<string, Named> | Record<string, Named> | Array<Named & { id: string }>} rects
 * @param {{ w: number, h: number }} win
 * @param {{ chosen?: string | undefined, names?: Rect[] | Map<string, Rect> | Record<string, Rect> | undefined, view?: View | null | undefined, state?: State | undefined, dt?: number | undefined, still?: boolean | undefined,
 *   bundle?: number | undefined, turnPenalty?: number | undefined, back?: number | undefined }} [opts]
 * @returns {Routed[]}
 */
function route(joined, rects, win, opts = {}) {
  if (!Array.isArray(joined) || joined.length === 0) return [];
  const rectMap = normalizeRectsInput(rects);
  if (rectMap.size === 0) return [];

  const chosen = opts.chosen || joined.chosen || '';
  const bundleFactor = opts.bundle == null ? 0.45 : clamp(opts.bundle, 0.1, 1);
  const turnPenalty = opts.turnPenalty == null ? 0.025 : Math.max(0, opts.turnPenalty);
  const back = opts.back == null ? ROUTE_BACK : clamp(opts.back, 0.5, 1);
  const state = opts.state instanceof Map ? opts.state : null;
  const view = opts.view && Number.isFinite(opts.view.z) && opts.view.z > 0 ? opts.view : null;

  // 1. Normalize requests to directed endpoint pairs (from -> to) with valid rects.
  /** @type {Req[]} */ const reqs = [];
  for (const it of joined) {
    if (!it) continue;
    let from = '', to = '', dir = /** @type {'in' | 'out'} */ ('out'), id = '';
    if (typeof it.from === 'string' && typeof it.to === 'string') {
      from = it.from; to = it.to; dir = it.dir === 'in' ? 'in' : 'out'; id = it.id || to;
    } else if (typeof it.id === 'string' && chosen) {
      dir = it.dir === 'in' ? 'in' : 'out';
      id = it.id;
      from = dir === 'out' ? chosen : it.id;
      to = dir === 'out' ? it.id : chosen;
    } else {
      continue;
    }
    if (!from || !to || from === to) continue;
    if (!rectMap.has(from) || !rectMap.has(to)) continue;
    reqs.push({
      from, to, id, dir,
      n: it.n !== undefined && Number.isFinite(it.n) ? it.n : 1,
      kinds: Array.isArray(it.kinds) ? it.kinds : [],
      against: !!it.against,
      under: it.under || 0,
    });
  }
  if (!reqs.length) return [];

  reqs.sort((a, b) =>
    (a.dir < b.dir ? -1 : a.dir > b.dir ? 1 : 0) ||
    b.n - a.n ||
    (a.from < b.from ? -1 : a.from > b.from ? 1 : 0) ||
    (a.to < b.to ? -1 : a.to > b.to ? 1 : 0)
  );

  // 2. Transform into the space's own canonical coordinate frame derived from the endpoint rects alone.
  //    If `view` is given, first map screen rects back to world space so pan & zoom never alter the inputs.
  //    Then normalize by endpoint bbox (bx0, by0, S) and quantize to 1e-6 so double round-trip noise never flips ties.
  /** @type {(r: Rect) => Rect} */
  const toSpaceRect = view
    ? r => ({ x: view.x + r.x / view.z, y: view.y + r.y / view.z, w: r.w / view.z, h: r.h / view.z })
    : r => r;

  let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
  /** @type {Set<string>} */ const endpointIds = new Set();
  for (const q of reqs) {
    endpointIds.add(q.from);
    endpointIds.add(q.to);
  }
  /** @type {Map<string, Rect>} */ const spaceRects = new Map();
  for (const [id, r] of rectMap) spaceRects.set(id, toSpaceRect(r));

  for (const id of endpointIds) {
    const r = /** @type {Rect} */ (spaceRects.get(id));
    if (r.x < bx0) bx0 = r.x;
    if (r.y < by0) by0 = r.y;
    if (r.x + r.w > bx1) bx1 = r.x + r.w;
    if (r.y + r.h > by1) by1 = r.y + r.h;
  }
  const S = Math.max(bx1 - bx0, by1 - by0, 1e-9);
  const invS = 1 / S;
  const toCanonRect = (/** @type {Rect} */ r) => {
    const sr = toSpaceRect(r);
    return {
      x: q6((sr.x - bx0) * invS),
      y: q6((sr.y - by0) * invS),
      w: Math.max(1e-6, q6(sr.w * invS)),
      h: Math.max(1e-6, q6(sr.h * invS)),
    };
  };
  /** @type {(u: number) => number} */ const canonToScreenX = view ? ux => (bx0 + ux * S - view.x) * view.z : ux => bx0 + ux * S;
  /** @type {(u: number) => number} */ const canonToScreenY = view ? uy => (by0 + uy * S - view.y) * view.z : uy => by0 + uy * S;

  // Canonical boxes within [-0.4, 1.4]^2, excluding giant enclosing ancestor frames.
  /** @type {Map<string, Rect>} */ const normBoxes = new Map();
  /** the box of an end */ const ended = (/** @type {string} */ id) => /** @type {Rect} */ (normBoxes.get(id));
  /** @type {Array<{ id: string, r: Rect, isEndpoint: boolean }>} */ const boxList = [];
  for (const [id, r] of rectMap) {
    const nr = toCanonRect(r);
    const isEndpoint = endpointIds.has(id);
    if (!isEndpoint) {
      if (nr.x + nr.w < -0.4 || nr.x > 1.4 || nr.y + nr.h < -0.4 || nr.y > 1.4) continue;
      if (nr.x < -0.02 && nr.y < -0.02 && nr.x + nr.w > 1.02 && nr.y + nr.h > 1.02) continue;
    }
    normBoxes.set(id, nr);
    boxList.push({ id, r: nr, isEndpoint });
  }
  boxList.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  // Forbidden name rectangles: derived from the boxes' own canonical proportions by default so a pan/zoom
  // moves names identically with their boxes, or taken from explicit `opts.names` when supplied.
  const explicitRaw = extractExplicitNames(rectMap, opts.names);
  /** @type {Rect[]} */
  const names = [];
  if (explicitRaw.length > 0) {
    for (const raw of explicitRaw) {
      const nr = toCanonRect(raw);
      if (nr.x + nr.w < -0.6 || nr.x > 1.6 || nr.y + nr.h < -0.6 || nr.y > 1.6) continue;
      names.push(nr);
    }
  } else {
    for (let i = 0; i < boxList.length; ++i) {
      const a = /** @type {{ r: Rect }} */ (boxList[i]).r;
      let hasChild = false;
      for (let j = 0; j < boxList.length; ++j) {
        if (i === j) continue;
        const b = /** @type {{ r: Rect }} */ (boxList[j]).r;
        if (b.x >= a.x - 1e-5 && b.y >= a.y - 1e-5 && b.x + b.w <= a.x + a.w + 1e-5 && b.y + b.h <= a.y + a.h + 1e-5 && b.w * b.h < a.w * a.h * 0.99) {
          hasChild = true;
          break;
        }
      }
      if (hasChild) {
        const hh = Math.min(0.12 * a.h, 0.08 * a.w);
        if (hh > 1e-5) names.push({ x: a.x, y: a.y, w: a.w, h: q6(hh) });
      } else {
        const mx = q6(0.06 * a.w), my = q6(0.06 * a.h);
        if (a.w > 2 * mx && a.h > 2 * my) {
          names.push({ x: q6(a.x + mx), y: q6(a.y + my), w: q6(a.w - 2 * mx), h: q6(a.h - 2 * my) });
        }
      }
    }
  }

  // Fast warm-frame reuse: when `opts.state` is provided and the canonical world/normalized geometry of all
  // endpoints, names, and requests is identical (e.g. during pan or zoom) and no route is mid-morph,
  // re-project the committed canonical curves directly in O(routes * CURVE_POINTS) (< 0.1 ms/frame!).
  let cacheSig = '';
  if (state) {
    const parts = [String(reqs.length), String(names.length), String(bundleFactor), String(turnPenalty)];
    for (const q of reqs) {
      const rf = ended(q.from), rt = ended(q.to);
      parts.push(`${q.dir}|${q.from}|${q.to}|${q.n}|${rf.x},${rf.y},${rf.w},${rf.h}|${rt.x},${rt.y},${rt.w},${rt.h}`);
    }
    for (const nr of names) {
      parts.push(`${nr.x},${nr.y},${nr.w},${nr.h}`);
    }
    cacheSig = parts.join(';');
    const hit = /** @type {Cached | undefined} */ (state.get('__cache__'));
    if (hit && hit.sig === cacheSig && !hit.anyMorphing) {
      return hit.items.map(it => ({
        ...it.meta,
        morphing: false,
        points: it.canon.map(p => [canonToScreenX(p[0]), canonToScreenY(p[1])]),
      }));
    }
  }

  // 3. Build quantized orthogonal border corridor grid (X, Y).
  const ETA = 0.004;
  const EPS = 1e-6;
  const MERGE_TOL = 0.008;

  let ux0 = 0, uy0 = 0, ux1 = 1, uy1 = 1;
  for (let i = 0; i < boxList.length; ++i) {
    const r = /** @type {{ r: Rect }} */ (boxList[i]).r;
    if (r.x < ux0) ux0 = r.x;
    if (r.y < uy0) uy0 = r.y;
    if (r.x + r.w > ux1) ux1 = r.x + r.w;
    if (r.y + r.h > uy1) uy1 = r.y + r.h;
  }
  for (let i = 0; i < names.length; ++i) {
    const r = /** @type {Rect} */ (names[i]);
    if (r.x < ux0) ux0 = r.x;
    if (r.y < uy0) uy0 = r.y;
    if (r.x + r.w > ux1) ux1 = r.x + r.w;
    if (r.y + r.h > uy1) uy1 = r.y + r.h;
  }

  function buildAxis(/** @type {boolean} */ isX) {
    const raw = [q6(isX ? ux0 - 4 * ETA : uy0 - 4 * ETA), q6(isX ? ux1 + 4 * ETA : uy1 + 4 * ETA)];
    /** @type {number[]} */ const nameEdges = [];
    for (const r of names) {
      const a = isX ? r.x : r.y;
      const b = isX ? r.x + r.w : r.y + r.h;
      nameEdges.push(a, b);
      raw.push(q6(a - ETA), q6(b + ETA));
    }
    const maxExtraBoxes = 20;
    let extra = 0;
    for (const { r, isEndpoint } of boxList) {
      if (!isEndpoint && extra >= maxExtraBoxes) continue;
      if (!isEndpoint) ++extra;
      raw.push(q6(isX ? r.x : r.y), q6(isX ? r.x + r.w : r.y + r.h));
    }
    raw.sort((a, b) => a - b);

    /** @type {number[]} */ const dedup = [];
    for (const v of raw) {
      const last = dedup.at(-1);
      if (last === undefined || v - last > 2e-5) dedup.push(v);
    }
    nameEdges.sort((a, b) => a - b);

    const hasNameEdgeBetween = (/** @type {number} */ lo, /** @type {number} */ hi) => {
      const a = lo - 0.5 * ETA, b = hi + 0.5 * ETA;
      let l = 0, r = nameEdges.length;
      while (l < r) {
        const mid = (l + r) >> 1;
        if (/** @type {number} */ (nameEdges[mid]) < a) l = mid + 1; else r = mid;
      }
      return l < nameEdges.length && /** @type {number} */ (nameEdges[l]) <= b;
    };

    const out = dedup.slice(0, 1);
    for (const cur of dedup.slice(1)) {
      const prev = /** @type {number} */ (out.at(-1));
      if (cur - prev <= MERGE_TOL && !hasNameEdgeBetween(prev, cur)) {
        out[out.length - 1] = q6(0.5 * (prev + cur));
      } else {
        out.push(cur);
      }
    }
    return out;
  }

  const X = buildAxis(true);
  const Y = buildAxis(false);
  const NX = X.length;
  const NY = Y.length;
  const NV = NX * NY;

  // 4. Mark blocked edges (strictly zero intersection with any name rect) and border-preference costs.
  const hBlocked = new Uint8Array(NY * Math.max(0, NX - 1));
  const vBlocked = new Uint8Array(Math.max(0, NY - 1) * NX);
  const hBaseCost = new Float64Array(hBlocked.length);
  const vBaseCost = new Float64Array(vBlocked.length);

  for (let i = 0; i < names.length; ++i) {
    const r = /** @type {Rect} */ (names[i]);
    const rx0 = r.x - EPS, rx1 = r.x + r.w + EPS, ry0 = r.y - EPS, ry1 = r.y + r.h + EPS;
    for (let b = 0; b < NY; ++b) {
      if (/** @type {number} */ (Y[b]) < ry0 || /** @type {number} */ (Y[b]) > ry1) continue;
      const row = b * (NX - 1);
      for (let a = 0; a < NX - 1; ++a) {
        if (/** @type {number} */ (X[a + 1]) >= rx0 && /** @type {number} */ (X[a]) <= rx1) hBlocked[row + a] = 1;
      }
    }
    for (let a = 0; a < NX; ++a) {
      if (/** @type {number} */ (X[a]) < rx0 || /** @type {number} */ (X[a]) > rx1) continue;
      for (let b = 0; b < NY - 1; ++b) {
        if (/** @type {number} */ (Y[b + 1]) >= ry0 && /** @type {number} */ (Y[b]) <= ry1) vBlocked[b * NX + a] = 1;
      }
    }
  }

  const hInterior = new Uint8Array(hBlocked.length);
  const vInterior = new Uint8Array(vBlocked.length);
  for (let i = 0; i < boxList.length; ++i) {
    const r = /** @type {{ r: Rect }} */ (boxList[i]).r;
    const inset = 0.002;
    if (r.w <= 2 * inset || r.h <= 2 * inset) continue;
    const ix0 = r.x + inset, ix1 = r.x + r.w - inset, iy0 = r.y + inset, iy1 = r.y + r.h - inset;
    for (let b = 0; b < NY; ++b) {
      if (/** @type {number} */ (Y[b]) <= iy0 || /** @type {number} */ (Y[b]) >= iy1) continue;
      const row = b * (NX - 1);
      for (let a = 0; a < NX - 1; ++a) {
        if (/** @type {number} */ (X[a + 1]) > ix0 && /** @type {number} */ (X[a]) < ix1) hInterior[row + a] = 1;
      }
    }
    for (let a = 0; a < NX; ++a) {
      if (/** @type {number} */ (X[a]) <= ix0 || /** @type {number} */ (X[a]) >= ix1) continue;
      for (let b = 0; b < NY - 1; ++b) {
        if (/** @type {number} */ (Y[b + 1]) > iy0 && /** @type {number} */ (Y[b]) < iy1) vInterior[b * NX + a] = 1;
      }
    }
  }

  for (let b = 0; b < NY; ++b) {
    const row = b * (NX - 1);
    for (let a = 0; a < NX - 1; ++a) {
      hBaseCost[row + a] = (/** @type {number} */ (X[a + 1]) - /** @type {number} */ (X[a])) * (hInterior[row + a] ? 3.5 : 1.0);
    }
  }
  for (let b = 0; b < NY - 1; ++b) {
    const len = /** @type {number} */ (Y[b + 1]) - /** @type {number} */ (Y[b]);
    const row = b * NX;
    for (let a = 0; a < NX; ++a) {
      vBaseCost[row + a] = len * (vInterior[row + a] ? 3.5 : 1.0);
    }
  }

  const vFree = new Uint8Array(NV);
  for (let b = 0; b < NY; ++b) {
    for (let a = 0; a < NX; ++a) {
      const hasEdge =
        (a > 0 && !hBlocked[b * (NX - 1) + (a - 1)]) ||
        (a + 1 < NX && !hBlocked[b * (NX - 1) + a]) ||
        (b > 0 && !vBlocked[(b - 1) * NX + a]) ||
        (b + 1 < NY && !vBlocked[b * NX + a]);
      if (!hasEdge) continue;
      let inside = false;
      const px = /** @type {number} */ (X[a]), py = /** @type {number} */ (Y[b]);
      for (let i = 0; i < names.length; ++i) {
        if (ptInRect(px, py, /** @type {Rect} */ (names[i]), EPS)) { inside = true; break; }
      }
      if (!inside) vFree[b * NX + a] = 1;
    }
  }

  /** where a line may leave a box, and what that costs @param {Rect} r @param {Rect} partner */
  function portsOf(r, partner) {
    const cx = r.x + r.w * 0.5, cy = r.y + r.h * 0.5;
    const pcx = partner.x + partner.w * 0.5, pcy = partner.y + partner.h * 0.5;
    const dlen = Math.hypot(pcx - cx, pcy - cy) || 1;
    const ux = (pcx - cx) / dlen, uy = (pcy - cy) / dlen;

    const tol = 2.5 * ETA + MERGE_TOL * 0.6;
    /** @type {Array<{ vi: number, cost: number }>} */ const ports = [];
    for (let b = 0; b < NY; ++b) {
      const py = /** @type {number} */ (Y[b]);
      if (py < r.y - tol || py > r.y + r.h + tol) continue;
      for (let a = 0; a < NX; ++a) {
        const vi = b * NX + a;
        if (!vFree[vi]) continue;
        const px = /** @type {number} */ (X[a]);
        if (px < r.x - tol || px > r.x + r.w + tol) continue;
        const dEdge = Math.min(Math.abs(px - r.x), Math.abs(px - (r.x + r.w)), Math.abs(py - r.y), Math.abs(py - (r.y + r.h)));
        if (dEdge > tol) continue;
        const nx = px - cx, ny = py - cy;
        const nlen = Math.hypot(nx, ny) || 1;
        const align = (nx * ux + ny * uy) / nlen;
        ports.push({ vi, cost: q6(dEdge + 0.012 * (1 - align)) });
      }
    }
    if (ports.length) return ports;

    /** @type {typeof ports} */ const best = [];
    for (let b = 0; b < NY; ++b) {
      const py = /** @type {number} */ (Y[b]);
      const dy = py < r.y ? r.y - py : py > r.y + r.h ? py - (r.y + r.h) : 0;
      for (let a = 0; a < NX; ++a) {
        const vi = b * NX + a;
        if (!vFree[vi]) continue;
        const px = /** @type {number} */ (X[a]);
        const dx = px < r.x ? r.x - px : px > r.x + r.w ? px - (r.x + r.w) : 0;
        const d = q6(Math.hypot(dx, dy));
        if (best.length < 4 || d < /** @type {{ cost: number }} */ (best.at(-1)).cost) {
          best.push({ vi, cost: d });
          best.sort((p, q) => p.cost - q.cost || p.vi - q.vi);
          if (best.length > 4) best.length = 4;
        }
      }
    }
    return best;
  }

  // 5. Sequential bundled Dijkstra with deterministic tie-breaking (TIE_EPS = 1e-7).
  const TIE_EPS = 1e-7;
  const NS = NV * 2;
  const dist = new Float64Array(NS);
  const parentState = new Int32Array(NS);
  const targetMask = new Uint8Array(NV);
  const targetBias = new Float64Array(NV);

  const hUsedDir = { in: new Uint16Array(hBlocked.length), out: new Uint16Array(hBlocked.length) };
  const vUsedDir = { in: new Uint16Array(vBlocked.length), out: new Uint16Array(vBlocked.length) };
  /** @type {Array<{ req: Req, verts: number[], hEdges: number[], vEdges: number[] }>} */
  const rawPaths = [];

  for (const req of reqs) {
    const hUsed = hUsedDir[req.dir];
    const vUsed = vUsedDir[req.dir];
    const rFrom = ended(req.from);
    const rTo = ended(req.to);
    const srcPorts = portsOf(rFrom, rTo);
    const dstPorts = portsOf(rTo, rFrom);
    if (!srcPorts.length || !dstPorts.length) continue;

    dist.fill(Infinity);
    parentState.fill(-1);
    targetMask.fill(0);
    let gx0 = Infinity, gy0 = Infinity, gx1 = -Infinity, gy1 = -Infinity;
    for (const p of dstPorts) {
      targetMask[p.vi] = 1;
      targetBias[p.vi] = p.cost;
      const ga = p.vi % NX, gb = (p.vi - ga) / NX;
      const x = /** @type {number} */ (X[ga]), y = /** @type {number} */ (Y[gb]);
      if (x < gx0) gx0 = x;
      if (x > gx1) gx1 = x;
      if (y < gy0) gy0 = y;
      if (y > gy1) gy1 = y;
    }
    // Admissible A* lower bound (every edge costs >= bundleFactor * length): exact same shortest path, 4-8x fewer pops.
    const heur = (/** @type {number} */ a, /** @type {number} */ b) => {
      const x = /** @type {number} */ (X[a]), y = /** @type {number} */ (Y[b]);
      const dx = x < gx0 ? gx0 - x : x > gx1 ? x - gx1 : 0;
      const dy = y < gy0 ? gy0 - y : y > gy1 ? y - gy1 : 0;
      return bundleFactor * (dx + dy);
    };

    const heap = makeMinHeap(NS * 2 + 16);
    for (const p of srcPorts) {
      const pa = p.vi % NX, pb = (p.vi - pa) / NX;
      const h0 = heur(pa, pb);
      const s0 = p.vi * 2, s1 = s0 + 1;
      if (p.cost < /** @type {number} */ (dist[s0]) - TIE_EPS) { dist[s0] = p.cost; heap.push(s0, p.cost + h0); }
      if (p.cost < /** @type {number} */ (dist[s1]) - TIE_EPS) { dist[s1] = p.cost; heap.push(s1, p.cost + h0); }
    }

    let bestGoalState = -1;
    let bestGoalTotal = Infinity;

    while (heap.size > 0) {
      const [st, f] = heap.pop();
      if (f >= bestGoalTotal - TIE_EPS) break;
      const d = /** @type {number} */ (dist[st]);
      const vi = st >> 1;
      const a = vi % NX;
      const b = (vi - a) / NX;
      if (f > d + heur(a, b) + TIE_EPS) continue;
      const orient = st & 1;
      if (targetMask[vi]) {
        const tot = d + /** @type {number} */ (targetBias[vi]);
        if (tot < bestGoalTotal - TIE_EPS) { bestGoalTotal = tot; bestGoalState = st; }
      }

      const hRow = b * (NX - 1);
      if (a > 0) {
        const ei = hRow + (a - 1);
        if (!hBlocked[ei]) {
          const nst = (vi - 1) * 2;
          const nd = d + /** @type {number} */ (hBaseCost[ei]) * (hUsed[ei] ? bundleFactor : 1.0) + (orient === 1 ? turnPenalty : 0);
          if (nd < /** @type {number} */ (dist[nst]) - TIE_EPS) { dist[nst] = nd; parentState[nst] = st; heap.push(nst, nd + heur(a - 1, b)); }
        }
      }
      if (a + 1 < NX) {
        const ei = hRow + a;
        if (!hBlocked[ei]) {
          const nst = (vi + 1) * 2;
          const nd = d + /** @type {number} */ (hBaseCost[ei]) * (hUsed[ei] ? bundleFactor : 1.0) + (orient === 1 ? turnPenalty : 0);
          if (nd < /** @type {number} */ (dist[nst]) - TIE_EPS) { dist[nst] = nd; parentState[nst] = st; heap.push(nst, nd + heur(a + 1, b)); }
        }
      }
      if (b > 0) {
        const ei = (b - 1) * NX + a;
        if (!vBlocked[ei]) {
          const nst = (vi - NX) * 2 + 1;
          const nd = d + /** @type {number} */ (vBaseCost[ei]) * (vUsed[ei] ? bundleFactor : 1.0) + (orient === 0 ? turnPenalty : 0);
          if (nd < /** @type {number} */ (dist[nst]) - TIE_EPS) { dist[nst] = nd; parentState[nst] = st; heap.push(nst, nd + heur(a, b - 1)); }
        }
      }
      if (b + 1 < NY) {
        const ei = b * NX + a;
        if (!vBlocked[ei]) {
          const nst = (vi + NX) * 2 + 1;
          const nd = d + /** @type {number} */ (vBaseCost[ei]) * (vUsed[ei] ? bundleFactor : 1.0) + (orient === 0 ? turnPenalty : 0);
          if (nd < /** @type {number} */ (dist[nst]) - TIE_EPS) { dist[nst] = nd; parentState[nst] = st; heap.push(nst, nd + heur(a, b + 1)); }
        }
      }
    }

    if (bestGoalState < 0) continue;

    /** @type {number[]} */ const verts = [];
    let cur = bestGoalState;
    while (cur >= 0) {
      verts.push(cur >> 1);
      cur = /** @type {number} */ (parentState[cur]);
    }
    verts.reverse();
    /** @type {number[]} */ const hEdges = [];
    /** @type {number[]} */ const vEdges = [];
    for (let i = 0; i + 1 < verts.length; ++i) {
      const u = /** @type {number} */ (verts[i]), v = /** @type {number} */ (verts[i + 1]);
      const ua = u % NX, ub = (u - ua) / NX;
      const va = v % NX, vb = (v - va) / NX;
      if (ub === vb) {
        const ei = ub * (NX - 1) + Math.min(ua, va);
        ++/** @type {number} */ (hUsed[ei]);
        hEdges.push(ei);
      } else {
        const ei = Math.min(ub, vb) * NX + ua;
        ++/** @type {number} */ (vUsed[ei]);
        vEdges.push(ei);
      }
    }
    rawPaths.push({ req, verts, hEdges, vEdges });
  }

  // 6. Parallel lane separation + safe corner fillets + fixed-point resampling + hysteresis & morphing.
  /** @type {Map<number, number[]>} */ const hEdgeRoutes = new Map();
  /** @type {Map<number, number[]>} */ const vEdgeRoutes = new Map();
  for (const [pi, path] of rawPaths.entries()) {
    for (const ei of path.hEdges) {
      let arr = hEdgeRoutes.get(ei);
      if (!arr) { arr = []; hEdgeRoutes.set(ei, arr); }
      arr.push(pi);
    }
    for (const ei of path.vEdges) {
      let arr = vEdgeRoutes.get(ei);
      if (!arr) { arr = []; vEdgeRoutes.set(ei, arr); }
      arr.push(pi);
    }
  }

  /** how much room there is on each side of a run @param {number} ei @returns {[before: number, after: number]} */
  function hClearance(ei) {
    const b = Math.floor(ei / (NX - 1));
    const a = ei - b * (NX - 1);
    const x0 = /** @type {number} */ (X[a]), x1 = /** @type {number} */ (X[a + 1]), y = /** @type {number} */ (Y[b]);
    let cNeg = 0.005, cPos = 0.005;
    for (let i = 0; i < names.length; ++i) {
      const r = /** @type {Rect} */ (names[i]);
      if (r.x + r.w < x0 - 0.005 || r.x > x1 + 0.005) continue;
      if (r.y + r.h <= y) { const d = y - (r.y + r.h); if (d < cNeg) cNeg = d; }
      if (r.y >= y) { const d = r.y - y; if (d < cPos) cPos = d; }
    }
    return [Math.max(0, cNeg - 2 * EPS), Math.max(0, cPos - 2 * EPS)];
  }

  /** @param {number} ei @returns {[before: number, after: number]} */
  function vClearance(ei) {
    const b = Math.floor(ei / NX);
    const a = ei - b * NX;
    const x = /** @type {number} */ (X[a]), y0 = /** @type {number} */ (Y[b]), y1 = /** @type {number} */ (Y[b + 1]);
    let cNeg = 0.005, cPos = 0.005;
    for (let i = 0; i < names.length; ++i) {
      const r = /** @type {Rect} */ (names[i]);
      if (r.y + r.h < y0 - 0.005 || r.y > y1 + 0.005) continue;
      if (r.x + r.w <= x) { const d = x - (r.x + r.w); if (d < cNeg) cNeg = d; }
      if (r.x >= x) { const d = r.x - x; if (d < cPos) cPos = d; }
    }
    return [Math.max(0, cNeg - 2 * EPS), Math.max(0, cPos - 2 * EPS)];
  }

  /** @type {Map<string, number>} */ const hLaneOff = new Map();
  for (const [ei, list] of hEdgeRoutes) {
    if (list.length <= 1) continue;
    const [cNeg, cPos] = hClearance(ei);
    const lim = Math.min(cNeg, cPos) * 0.4;
    if (lim <= 1e-6) continue;
    const step = Math.min(0.0022, (2 * lim) / Math.max(1, list.length - 1));
    const mid = (list.length - 1) * 0.5;
    for (const [k, pi] of list.entries()) hLaneOff.set(ei + '|' + pi, (k - mid) * step);
  }
  /** @type {Map<string, number>} */ const vLaneOff = new Map();
  for (const [ei, list] of vEdgeRoutes) {
    if (list.length <= 1) continue;
    const [cNeg, cPos] = vClearance(ei);
    const lim = Math.min(cNeg, cPos) * 0.4;
    if (lim <= 1e-6) continue;
    const step = Math.min(0.0022, (2 * lim) / Math.max(1, list.length - 1));
    const mid = (list.length - 1) * 0.5;
    for (const [k, pi] of list.entries()) vLaneOff.set(ei + '|' + pi, (k - mid) * step);
  }

  function polylineHitsAny(/** @type {Point[]} */ pts) {
    for (let i = 0; i + 1 < pts.length; ++i) {
      const a = /** @type {Point} */ (pts[i]), b = /** @type {Point} */ (pts[i + 1]);
      for (let j = 0; j < names.length; ++j) {
        if (segHitsRect(a[0], a[1], b[0], b[1], /** @type {Rect} */ (names[j]), EPS * 0.5)) return true;
      }
    }
    return false;
  }

  function simplifyCollinear(/** @type {Point[]} */ pts) {
    if (pts.length <= 2) return pts;
    const out = pts.slice(0, 1);
    for (let i = 1; i + 1 < pts.length; ++i) {
      const a = /** @type {Point} */ (out.at(-1)), b = /** @type {Point} */ (pts[i]), c = /** @type {Point} */ (pts[i + 1]);
      const cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
      if (Math.abs(cross) > 1e-10) out.push(b);
    }
    out.push(/** @type {Point} */ (pts.at(-1)));
    return out;
  }

  function filletPolyline(/** @type {Point[]} */ pts) {
    if (pts.length <= 2) return pts;
    // Keep fillet count compact (3 samples per corner) so typical routes stay <= CURVE_POINTS without lossy resampling.
    const out = pts.slice(0, 1);
    for (let i = 1; i + 1 < pts.length; ++i) {
      const p0 = /** @type {Point} */ (pts[i - 1]), p1 = /** @type {Point} */ (pts[i]), p2 = /** @type {Point} */ (pts[i + 1]);
      const ux = p0[0] - p1[0], uy = p0[1] - p1[1], lu = Math.hypot(ux, uy);
      const vx = p2[0] - p1[0], vy = p2[1] - p1[1], lv = Math.hypot(vx, vy);
      if (lu < 1e-6 || lv < 1e-6) { out.push(p1); continue; }
      let rad = Math.min(0.32 * lu, 0.32 * lv, 0.016);
      let placed = false;
      for (let tries = 0; tries < 4 && rad > 1e-5; ++tries) {
        const ax = p1[0] + ux / lu * rad, ay = p1[1] + uy / lu * rad;
        const bx = p1[0] + vx / lv * rad, by = p1[1] + vy / lv * rad;
        if (!triHitsAny(ax, ay, p1[0], p1[1], bx, by, names, EPS)) {
          out.push([ax, ay], [0.25 * ax + 0.5 * p1[0] + 0.25 * bx, 0.25 * ay + 0.5 * p1[1] + 0.25 * by], [bx, by]);
          placed = true;
          break;
        }
        rad *= 0.45;
      }
      if (!placed) out.push(p1);
    }
    out.push(/** @type {Point} */ (pts.at(-1)));
    return out;
  }

  /** Nearest point on the perimeter of canonical rect `r` to point `p`. @param {Point} p @param {Rect} r @returns {Point} */
  function snapToRectBorder(p, r) {
    const cx = clamp(p[0], r.x, r.x + r.w);
    const cy = clamp(p[1], r.y, r.y + r.h);
    // If p is already outside r, clamping puts it strictly on r's perimeter.
    if (p[0] <= r.x || p[0] >= r.x + r.w || p[1] <= r.y || p[1] >= r.y + r.h) return [cx, cy];
    const dL = p[0] - r.x, dR = r.x + r.w - p[0], dT = p[1] - r.y, dB = r.y + r.h - p[1];
    const m = Math.min(dL, dR, dT, dB);
    if (m === dL) return [r.x, p[1]];
    if (m === dR) return [r.x + r.w, p[1]];
    if (m === dT) return [p[0], r.y];
    return [p[0], r.y + r.h];
  }

  /** Test if point (x, y) lies near the boundary of canonical rect r (for hysteresis validity). @param {Point | undefined} p @param {Rect} r */
  function ptNearRect(p, r) {
    const tol = 0.03;
    return !!p && p[0] >= r.x - tol && p[0] <= r.x + r.w + tol && p[1] >= r.y - tol && p[1] <= r.y + r.h + tol;
  }

  const dt = opts.dt == null ? MORPH_MS : Math.max(0, opts.dt);
  /** @type {Routed[]} */ const results = [];
  /** @type {Set<string> | null} */ const nextKeys = state ? new Set() : null;

  for (const [pi, { req, verts }] of rawPaths.entries()) {
    let sharedLen = 0, totalLen = 0;
    /** @type {Point[]} */ const basePts = [];
    /** @type {Point[]} */ const offsetPts = [];
    for (let i = 0; i < verts.length; ++i) {
      const vi = /** @type {number} */ (verts[i]);
      const a = vi % NX, b = (vi - a) / NX;
      const x = /** @type {number} */ (X[a]), y = /** @type {number} */ (Y[b]);
      basePts.push([x, y]);

      let dx = 0, dy = 0, cntX = 0, cntY = 0;
      if (i > 0) {
        const pv = /** @type {number} */ (verts[i - 1]), pa = pv % NX, pb = (pv - pa) / NX;
        if (pb === b) {
          const ei = b * (NX - 1) + Math.min(pa, a);
          const len = Math.abs(x - /** @type {number} */ (X[pa]));
          totalLen += len;
          if ((hEdgeRoutes.get(ei)?.length || 0) > 1) sharedLen += len;
          const off = hLaneOff.get(ei + '|' + pi);
          if (off) { dy += off; ++cntY; }
        } else {
          const ei = Math.min(pb, b) * NX + a;
          const len = Math.abs(y - /** @type {number} */ (Y[pb]));
          totalLen += len;
          if ((vEdgeRoutes.get(ei)?.length || 0) > 1) sharedLen += len;
          const off = vLaneOff.get(ei + '|' + pi);
          if (off) { dx += off; ++cntX; }
        }
      }
      if (i + 1 < verts.length) {
        const nv = /** @type {number} */ (verts[i + 1]), na = nv % NX, nb = (nv - na) / NX;
        if (nb === b) {
          const ei = b * (NX - 1) + Math.min(na, a);
          const off = hLaneOff.get(ei + '|' + pi);
          if (off) { dy += off; ++cntY; }
        } else {
          const ei = Math.min(nb, b) * NX + a;
          const off = vLaneOff.get(ei + '|' + pi);
          if (off) { dx += off; ++cntX; }
        }
      }
      offsetPts.push([x + (cntX ? dx / cntX : 0), y + (cntY ? dy / cntY : 0)]);
    }

    const chosenPts = !polylineHitsAny(offsetPts) ? offsetPts : basePts;
    // Attach short safe boundary stubs onto rFrom and rTo so adjacent sibling boxes sharing a merged
    // gutter vertex still get a clear visible bridge from box edge to box edge without crossing any name.
    const rFromBox = normBoxes.get(req.from);
    const rToBox = normBoxes.get(req.to);
    const bridged = chosenPts.slice();
    const [lead] = bridged;
    if (lead && rFromBox) {
      const sPt = snapToRectBorder(lead, rFromBox);
      if (Math.hypot(sPt[0] - lead[0], sPt[1] - lead[1]) > 1e-5 && !polylineHitsAny([sPt, lead])) {
        bridged.unshift(sPt);
      }
    }
    const last = bridged.at(-1);
    if (last && rToBox) {
      const ePt = snapToRectBorder(last, rToBox);
      if (Math.hypot(ePt[0] - last[0], ePt[1] - last[1]) > 1e-5 && !polylineHitsAny([last, ePt])) {
        bridged.push(ePt);
      }
    }
    const simp = simplifyCollinear(bridged);
    const filleted = filletPolyline(simp);
    // Use filleted curve when fixedSample stays verified safe; fall back to un-filleted orthogonal fixedSample if maze > CURVE_POINTS.
    let bestCanon = fixedSample(filleted, CURVE_POINTS);
    if (polylineHitsAny(bestCanon)) {
      bestCanon = fixedSample(simp, CURVE_POINTS);
      if (polylineHitsAny(bestCanon)) bestCanon = simp;
    }

    // Hysteresis + smooth morphing when caller passes a persistent `opts.state` Map.
    let finalCanon = bestCanon;
    let morphing = false;
    if (state && nextKeys) {
      const key = req.dir + '|' + req.from + '|' + req.to;
      nextKeys.add(key);
      const prev = /** @type {Held | undefined} */ (state.get(key));
      const rFrom = ended(req.from), rTo = ended(req.to);

      if (prev && prev.target.length === bestCanon.length) {
        const prevValid =
          ptNearRect(prev.target[0], rFrom) &&
          ptNearRect(prev.target.at(-1), rTo) &&
          !polylineHitsAny(prev.target);
        const bestCost = pathCost(bestCanon, turnPenalty);
        const prevCost = pathCost(prev.target, turnPenalty);

        // Keep previous committed route unless invalid OR strictly worse than the new best by factor 1/BACK.
        let target = prev.target;
        let fromPts = prev.from;
        let elapsed = prev.elapsed;
        if (!prevValid || bestCost < prevCost * back) {
          target = bestCanon;
          fromPts = prev.cur;
          elapsed = opts.still ? MORPH_MS : 0;
        }
        elapsed = opts.still ? MORPH_MS : Math.min(MORPH_MS, elapsed + dt);
        const t = MORPH_MS > 0 ? elapsed / MORPH_MS : 1;
        let curPts = t >= 1 ? target : morph(fromPts, target, t);
        // Never allow a mid-morph chord to cross a name rect; snap only if unsafe.
        if (t < 1 && polylineHitsAny(curPts)) curPts = target;
        else if (t < 1) morphing = true;

        state.set(key, { from: fromPts, target, cur: curPts, elapsed });
        finalCanon = curPts;
      } else {
        state.set(key, { from: bestCanon, target: bestCanon, cur: bestCanon, elapsed: MORPH_MS });
      }
    }

    /** @type {Point[]} */ const screenPts = finalCanon.map(p => [canonToScreenX(p[0]), canonToScreenY(p[1])]);

    results.push({
      from: req.from,
      to: req.to,
      id: req.id,
      dir: req.dir,
      n: req.n,
      kinds: req.kinds,
      against: req.against,
      under: req.under,
      morphing,
      width: Math.round(clamp(1 + 1.35 * Math.log2(1 + Math.max(0, req.n)), 1, 6) * 100) / 100,
      trunk: totalLen > 0 ? Math.round((sharedLen / totalLen) * 1000) / 1000 : 0,
      points: screenPts,
    });
  }

  if (state && nextKeys) {
    for (const k of state.keys()) if (k !== '__cache__' && !nextKeys.has(k)) state.delete(k);
    let anyMorphing = false;
    const cachedItems = results.map(r => {
      if (r.morphing) anyMorphing = true;
      const key = r.dir + '|' + r.from + '|' + r.to;
      const st = /** @type {Held | undefined} */ (state.get(key));
      return {
        meta: { from: r.from, to: r.to, id: r.id, dir: r.dir, n: r.n, kinds: r.kinds, against: r.against, under: r.under, width: r.width, trunk: r.trunk },
        canon: st ? st.cur : r.points.map(p => /** @type {Point} */ ([(p[0] - bx0) * invS, (p[1] - by0) * invS])),
      };
    });
    state.set('__cache__', { sig: cacheSig, anyMorphing, items: cachedItems });
  }

  void win;
  return results;
}

// =========================================================================
// PHONE-FIRST SUMMARY AND PURE SCENE OP EMITTER FOR S88Atlas.create({ over })
// =========================================================================

// Out and in are apart for every sort of sight, and each has its own dashes.
const paletteOn = (/** @type {string | undefined} */ ground) => {
  const { ground: bg, ink, code, bad } = lookNamed(ground).colors;
  return { bg, ink, in: code.name, out: code.number, against: bad };
};

/** the heaviest of both ways, by turns @param {Joined[]} outs @param {Joined[]} ins @param {number} most */
function heaviest(outs, ins, most) {
  /** @type {Joined[]} */ const picked = [];
  let oi = 0, ii = 0;
  while (picked.length < most) {
    const o = outs[oi], i = ins[ii];
    if (o && (!i || o.n >= i.n)) { picked.push(o); ++oi; }
    else if (i) { picked.push(i); ++ii; }
    else break;
  }
  return picked;
}

const defaultMeasure = (/** @type {string} */ t) => t.length * 0.58;

/**
 * Words-first summary for phones (390x844) and accessible/compact views (docs/ZUI.md, 10 & 13).
 * Replaces a side-by-side matrix when screen width has no room: "Uses 4, used by 9", at most 5 lines, rest counted.
 * @param {Links} links
 * @param {string | null} chosen
 * @param {{ drawn?: Drawn | undefined, parentOf?: Parents | undefined, maxLines?: number | undefined, modules?: Modules | undefined }} [opts]
 * @returns {{ headline: string, lines: Joined[] | Edge[], more: number, inCount: number, outCount: number, cycles: number }}
 */
function summary(links, chosen, opts = {}) {
  const maxLines = opts.maxLines == null ? PHONE_LINES : Math.max(1, opts.maxLines | 0);
  if (!links || !links.ids || !links.ids.length) {
    return { headline: 'No links', lines: [], more: 0, inCount: 0, outCount: 0, cycles: 0 };
  }
  if (chosen) {
    const drawn = opts.drawn || links.ids;
    const rolled = roll(links, drawn, chosen, { parentOf: opts.parentOf, limit: 12 });
    const outArr = rolled.filter(x => x.dir === 'out');
    const inArr = rolled.filter(x => x.dir === 'in');
    // Interleave heaviest out and in so both directions are visible within the 5-line phone cap.
    const picked = heaviest(outArr, inArr, maxLines);
    const totalAll = rolled.total.out + rolled.total.in;
    const more = Math.max(0, totalAll - picked.length);
    const base = `Uses ${rolled.total.out}, used by ${rolled.total.in}`;
    const headline = more > 0 ? `${base} (${more} more)` : base;
    return { headline, lines: picked, more, inCount: rolled.total.in, outCount: rolled.total.out, cycles: 0 };
  }
  const bet = between(links, opts.modules);
  const picked = bet.edges.slice(0, maxLines);
  const more = Math.max(0, bet.edges.length - picked.length);
  const cyc = bet.cycles.length;
  const base = `${bet.edges.length} ${bet.edges.length === 1 ? 'link' : 'links'}` + (cyc ? `, ${cyc} ${cyc === 1 ? 'cycle' : 'cycles'}` : '');
  const headline = more > 0 ? `${base} (${more} more)` : base;
  return { headline, lines: picked, more, inCount: 0, outCount: bet.edges.length, cycles: cyc };
}

/** Check if two axis-aligned rectangles overlap. @param {Rect} a @param {Rect} b */
function rectsHit(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/** Emit dashed or solid polyline segments using ONLY `op: 'rect'` (compatible with WebGL2 gl.js, Canvas, term.js, Metal).
 * @param {Op[]} ops @param {Point[]} pts @param {number} width @param {string} color @param {number} dashLen @param {number} gapLen @param {string} id */
function emitPolylineOps(ops, pts, width, color, dashLen, gapLen, id) {
  let carry = 0;
  let drawing = true;
  const period = dashLen + gapLen;
  const r = width * 0.5;

  const pushDotOrBar = (/** @type {number} */ x0, /** @type {number} */ y0, /** @type {number} */ x1, /** @type {number} */ y1) => {
    const dx = x1 - x0, dy = y1 - y0;
    if (Math.abs(dy) < 0.75) {
      const lx = Math.min(x0, x1), w = Math.max(width, Math.abs(dx));
      ops.push({ op: 'rect', x: lx - r * 0.25, y: (y0 + y1) * 0.5 - r, w: w + r * 0.5, h: width, r, color, a: 0.92, id });
    } else if (Math.abs(dx) < 0.75) {
      const ly = Math.min(y0, y1), h = Math.max(width, Math.abs(dy));
      ops.push({ op: 'rect', x: (x0 + x1) * 0.5 - r, y: ly - r * 0.25, w: width, h: h + r * 0.5, r, color, a: 0.92, id });
    } else {
      // Short fillet diagonal: step along segment with rounded micro-rects so gl.js renders smooth curves.
      const len = Math.hypot(dx, dy);
      const steps = Math.max(2, Math.ceil(len / Math.max(1.5, width * 0.6)));
      for (let s = 0; s <= steps; ++s) {
        const f = s / steps;
        ops.push({ op: 'rect', x: x0 + dx * f - r, y: y0 + dy * f - r, w: width, h: width, r, color, a: 0.92, id });
      }
    }
  };

  for (let i = 0; i + 1 < pts.length; ++i) {
    const p = /** @type {Point} */ (pts[i]), q = /** @type {Point} */ (pts[i + 1]), ax = p[0], ay = p[1], bx = q[0], by = q[1];
    const segLen = Math.hypot(bx - ax, by - ay);
    if (segLen < 0.25) continue;
    if (gapLen <= 0 || period <= 0) {
      pushDotOrBar(ax, ay, bx, by);
      continue;
    }
    let pos = 0;
    while (pos < segLen - 1e-6) {
      const rem = (drawing ? dashLen : gapLen) - carry;
      const take = Math.min(rem, segLen - pos);
      if (drawing && take > 0.25) {
        const f0 = pos / segLen, f1 = (pos + take) / segLen;
        pushDotOrBar(ax + (bx - ax) * f0, ay + (by - ay) * f0, ax + (bx - ax) * f1, ay + (by - ay) * f1);
      }
      pos += take;
      carry += take;
      if (carry >= (drawing ? dashLen : gapLen) - 1e-6) {
        carry = 0;
        drawing = !drawing;
      }
    }
  }

  // Endpoint cap marker at destination so direction is visible without relying on color alone.
  const end = pts.at(-1);
  if (end && pts.length >= 2) {
    const cap = Math.max(5, width * 2.2);
    ops.push({ op: 'rect', x: end[0] - cap * 0.5, y: end[1] - cap * 0.5, w: cap, h: cap, r: cap * 0.5, color, a: 1, id: id + ' end' });
  }
}

/**
 * Pure one-call overlay builder for `S88Atlas.create({ over })` (docs/ZUI.md, 10 & 13).
 * Produces a list of the scene's own `Op`s (`'rect'` and `'text'` only; zero DOM, testable in Node):
 * - Phone-first (`win.w < 600`, e.g. 390x844): words-first summary ("Uses X, used by Y"), at most 5 lines, rest counted.
 * - Desktop (`win.w >= 600`): up to 12 in + 12 out lines (chosen) or module `between()` links (far).
 * - Count and summary text is NEVER under 11 px and NEVER overlaps any drawn name.
 *
 * @param {Box[]} shown
 * @param {{ w: number, h: number }} win
 * @param {Links | null} links
 * @param {{ chosen?: string | null | undefined, mode?: 'auto' | 'chosen' | 'between' | undefined, view?: View | null | undefined, measure?: ((text: string, weight: number) => number) | undefined, ground?: 'paper' | 'white' | 'black' | undefined,
 *   unit?: number | undefined, top?: number | undefined, bottom?: number | undefined, list?: Op[] | undefined, parentOf?: Parents | undefined, state?: State | undefined, dt?: number | undefined, still?: boolean | undefined }} [options]
 * @returns {Op[]}
 */
function over(shown, win, links, options = {}) {
  if (!links || !Array.isArray(shown) || !shown.length || !win || win.w <= 0 || win.h <= 0) return [];
  const u = clamp(options.unit || 1, 1, 4);
  const pal = paletteOn(options.ground);
  const measure = options.measure || defaultMeasure;
  const top = options.top || 0;
  const bottom = options.bottom || 0;
  const phone = win.w < PHONE_WIDTH;
  const textSize = Math.max(11, Math.round(12 * u)); // never under 11 px

  /** @type {Map<string, Box>} */
  const byId = new Map();
  /** @type {Rect[]} */
  const nameRects = [];
  const pad = 4 * u;

  // Collect drawn box rectangles and every name/heading rectangle to protect.
  for (const s of shown) {
    if (!s || !s.id || s.w <= 0 || s.h <= 0) continue;
    byId.set(s.id, s);
    if ((s.depth || 0) <= 0) continue;
    if (s.near) {
      const hh = Math.min(34 * u, s.head || Math.min(0.12 * s.h, 0.08 * s.w) || 26 * u);
      const x0 = Math.max(0, s.x), x1 = Math.min(win.w, s.x + s.w);
      if (x1 > x0 && hh > 0) nameRects.push({ x: x0, y: Math.max(top, s.y), w: x1 - x0, h: hh });
    } else {
      const mx = Math.min(0.06 * s.w, 6 * u), my = Math.min(0.06 * s.h, 6 * u);
      if (s.w > 2 * mx && s.h > 2 * my) {
        nameRects.push({ x: s.x + mx, y: s.y + my, w: s.w - 2 * mx, h: s.h - 2 * my });
      }
    }
  }

  // If the caller also passed the scene's own Op list, protect every exact emitted text op box too.
  if (Array.isArray(options.list)) {
    for (const q of options.list) {
      if (!q || q.op !== 'text') continue;
      const w = measure(q.text, q.weight) * q.size;
      nameRects.push({ x: q.x - pad, y: q.y - q.size - pad, w: w + 2 * pad, h: 1.35 * q.size + 2 * pad });
    }
  }

  const chosen = options.chosen && byId.has(options.chosen) ? options.chosen : null;
  const useChosen = options.mode === 'chosen' ? !!chosen : (options.mode === 'between' ? false : !!chosen);

  /** @type {Want[]} */
  let toRoute = [];
  let headline = '';

  if (useChosen && chosen) {
    const rolled = roll(links, byId, chosen, { parentOf: options.parentOf, limit: DEFAULT_LIMIT });
    const outArr = rolled.filter(x => x.dir === 'out');
    const inArr = rolled.filter(x => x.dir === 'in');
    if (phone) {
      toRoute = heaviest(outArr, inArr, PHONE_LINES);
    } else {
      toRoute = [...outArr, ...inArr];
    }
    const rest = Math.max(0, (rolled.total.out + rolled.total.in) - toRoute.length);
    const base = `Uses ${rolled.total.out}, used by ${rolled.total.in}`;
    headline = rest > 0 ? `${base} · ${rest} more` : base;
  } else {
    const mods = shown.filter(s => s.kind === 'product' || s.depth === 1).map(s => ({ id: s.id, size: s.size || 1 }));
    if (!mods.length) return [];
    const bet = between(links, mods, { parentOf: options.parentOf });
    toRoute = phone ? bet.edges.slice(0, PHONE_LINES) : bet.edges;
    const rest = Math.max(0, bet.edges.length - toRoute.length);
    const cyc = bet.cycles.length;
    const base = `${bet.edges.length} ${bet.edges.length === 1 ? 'link' : 'links'}` + (cyc ? `, ${cyc} ${cyc === 1 ? 'cycle' : 'cycles'}` : '');
    headline = rest > 0 ? `${base} · ${rest} more` : base;
  }

  const routed = route(toRoute, byId, win, {
    chosen: useChosen && chosen ? chosen : undefined,
    names: nameRects,
    view: options.view || null,
    state: options.state,
    dt: options.dt,
    still: options.still,
  });

  /** @type {Op[]} */
  const ops = [];
  // Track blocked boxes for all placed text labels (names + already-placed badges/summary) so nothing overlaps a name.
  /** @type {Rect[]} */
  const blocked = nameRects.slice();

  // 1. Emit routed link lines (distinct color + distinct dash per direction/cycle).
  for (const rt of routed) {
    const color = rt.against ? pal.against : rt.dir === 'in' ? pal.in : pal.out;
    const stroke = (rt.against ? Math.max(3, rt.width) : rt.width) * Math.min(u, 2);
    const dashLen = rt.against ? 0 : rt.dir === 'in' ? 6 * u : 14 * u;
    const gapLen = rt.against ? 0 : rt.dir === 'in' ? 4 * u : 3 * u;
    emitPolylineOps(ops, rt.points, stroke, color, dashLen, gapLen, `link:${rt.from}->${rt.to}`);
  }

  // Helper: place a pill (`rect` border + `rect` backing + `text` >= 11 px) ONLY where it overlaps ZERO name rects.
  /** @param {string} text @param {Point[]} candidates @param {string} accentColor @param {string} id */
  function placePill(text, candidates, accentColor, id) {
    const tw = Math.ceil(measure(text, 600) * textSize);
    const pw = tw + 16 * u;
    const ph = Math.ceil(textSize * 1.65);
    const minY = top + 2 * u;
    const maxY = win.h - bottom - ph - 2 * u;
    const maxX = win.w - pw - 2 * u;
    for (const [x, y] of candidates) {
      const cx = clamp(x, 2 * u, Math.max(2 * u, maxX));
      const cy = clamp(y, minY, Math.max(minY, maxY));
      const box = { x: cx, y: cy, w: pw, h: ph };
      if (box.x + box.w > win.w || box.y + box.h > win.h - bottom || box.y < top) continue;
      if (blocked.some(b => rectsHit(box, b))) continue;
      blocked.push(box);
      ops.push(
        { op: 'rect', x: box.x, y: box.y, w: box.w, h: box.h, r: 4 * u, color: accentColor, a: 1, id: id + ' edge' },
        { op: 'rect', x: box.x + u, y: box.y + u, w: box.w - 2 * u, h: box.h - 2 * u, r: 3 * u, color: pal.bg, a: 1, id: id + ' bg' },
        { op: 'text', x: box.x + 8 * u, y: box.y + ph * 0.5 + textSize * 0.35, size: textSize, weight: 600, color: pal.ink, a: 1, text, most: tw, id, role: 'note' }
      );
      return true;
    }
    return false;
  }

  // 2. Words-first summary pill ("Uses 4, used by 9"), placed clear of all names.
  if (headline) {
    const tw = Math.ceil(measure(headline, 600) * textSize) + 16 * u;
    const ph = Math.ceil(textSize * 1.65);
    /** @type {Point[]} */ const cands = [
      [8 * u, win.h - bottom - ph - 8 * u],
      [win.w - tw - 8 * u, win.h - bottom - ph - 8 * u],
      [8 * u, top + 6 * u],
      [win.w - tw - 8 * u, top + 6 * u],
      [(win.w - tw) * 0.5, win.h - bottom - ph - 8 * u],
      [(win.w - tw) * 0.5, top + 6 * u],
    ];
    placePill(headline, cands, pal.ink, 'links:summary');
  }

  // 3. Per-route count badges for closed rolled-up containers (`under > 0`) or heavy weights, never overlapping names.
  for (const rt of routed) {
    if (!(rt.under > 0 || rt.n > 1)) continue;
    const label = rt.under > 0 ? String(rt.under) : String(rt.n);
    const end = /** @type {Point} */ (rt.points.at(-1));
    const mid = /** @type {Point} */ (rt.points[rt.points.length >> 1]);
    const accent = rt.against ? pal.against : rt.dir === 'in' ? pal.in : pal.out;
    const ph = Math.ceil(textSize * 1.65);
    const tw = Math.ceil(measure(label, 600) * textSize) + 16 * u;
    /** @type {Point[]} */ const cands = [
      [end[0] + 4 * u, end[1] - ph - 4 * u],
      [end[0] - tw - 4 * u, end[1] - ph - 4 * u],
      [end[0] + 4 * u, end[1] + 4 * u],
      [end[0] - tw - 4 * u, end[1] + 4 * u],
      [mid[0] - tw * 0.5, mid[1] - ph - 3 * u],
      [mid[0] - tw * 0.5, mid[1] + 3 * u],
    ];
    placePill(label, cands, accent, `link:count:${rt.id}`);
  }

  return ops;
}

export {
  DEFAULT_LIMIT as LIMIT,
  DEFAULT_PER_MODULE as PER_MODULE,
  PHONE_WIDTH,
  PHONE_LINES,
  ROUTE_BACK,
  MORPH_MS,
  CURVE_POINTS,
  roll,
  between,
  matrix,
  route,
  morph,
  summary,
  over,
  segHitsRect,
};
