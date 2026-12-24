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
(function (root) {
'use strict';

/** @typedef {import('./index').Links} Links */
/** @typedef {import('./index').Joined} Joined */
/** @typedef {import('./index').Op} Op */
/** @typedef {import('./index').Rect} Rect */
/** @typedef {import('./index').View} View */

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
const adjCache = new WeakMap();
// Cache reverse children lists per parentOf Map so subtree lookups in roll() stay O(|subtree|) instead of O(V).
const childrenCache = new WeakMap();

/** Build or reuse parent -> children[] reverse index for a parentOf Map. */
function getChildrenMap(parentMap) {
  const cached = childrenCache.get(parentMap);
  if (cached && cached.size === parentMap.size) return cached.kids;
  const kids = new Map();
  for (const [child, parent] of parentMap) {
    if (!parent) continue;
    let arr = kids.get(parent);
    if (!arr) { arr = []; kids.set(parent, arr); }
    arr.push(child);
  }
  childrenCache.set(parentMap, { size: parentMap.size, kids });
  return kids;
}

/** Build or reuse CSR adjacency index for a Links object. @param {Links} links */
function getAdj(links) {
  const cached = adjCache.get(links);
  if (cached && cached.rev === links.rev && cached.edgeCount === links.from.length && cached.nodeCount === links.ids.length) {
    return cached;
  }
  const V = links.ids.length;
  const E = links.from.length;
  const idToIdx = new Map();
  let hasSymbols = false;
  for (let i = 0; i < V; ++i) {
    const id = links.ids[i];
    idToIdx.set(id, i);
    if (id.charCodeAt(0) === 115 && id.charCodeAt(1) === 58) hasSymbols = true; // 's:'
  }
  const outDeg = new Int32Array(V);
  const inDeg = new Int32Array(V);
  for (let e = 0; e < E; ++e) {
    const u = links.from[e], v = links.to[e];
    if (u >= 0 && u < V && v >= 0 && v < V && u !== v) {
      ++outDeg[u];
      ++inDeg[v];
    }
  }
  const outOff = new Int32Array(V + 1);
  const inOff = new Int32Array(V + 1);
  for (let i = 0; i < V; ++i) {
    outOff[i + 1] = outOff[i] + outDeg[i];
    inOff[i + 1] = inOff[i] + inDeg[i];
  }
  const outEdges = new Int32Array(outOff[V]);
  const inEdges = new Int32Array(inOff[V]);
  const outCur = new Int32Array(outOff.subarray(0, V));
  const inCur = new Int32Array(inOff.subarray(0, V));
  for (let e = 0; e < E; ++e) {
    const u = links.from[e], v = links.to[e];
    if (u >= 0 && u < V && v >= 0 && v < V && u !== v) {
      outEdges[outCur[u]++] = e;
      inEdges[inCur[v]++] = e;
    }
  }
  const entry = { rev: links.rev, edgeCount: E, nodeCount: V, idToIdx, outOff, outEdges, inOff, inEdges, hasSymbols };
  adjCache.set(links, entry);
  return entry;
}

/** Normalize drawn-id collection into a Set<string>. @param {any} idsNowDrawn @returns {Set<string>} */
function toIdSet(idsNowDrawn) {
  if (idsNowDrawn instanceof Set) return idsNowDrawn;
  if (idsNowDrawn instanceof Map) return new Set(idsNowDrawn.keys());
  if (Array.isArray(idsNowDrawn)) return new Set(idsNowDrawn);
  if (idsNowDrawn && typeof idsNowDrawn === 'object') return new Set(Object.keys(idsNowDrawn));
  return new Set();
}

/** Build a parent lookup function from optional explicit parentOf + atlas ID structure fallback. */
function makeParentFn(parentOf, drawnSet) {
  /** @type {((id: string) => string | null) | null} */
  let explicit = null;
  if (typeof parentOf === 'function') explicit = parentOf;
  else if (parentOf instanceof Map) explicit = id => parentOf.get(id) ?? null;
  else if (parentOf && typeof parentOf === 'object') explicit = id => (Object.prototype.hasOwnProperty.call(parentOf, id) ? parentOf[id] : null);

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
 * @param {Set<string> | string[] | Map<string, any> | Record<string, any>} idsNowDrawn
 * @param {string} chosen
 * @param {{ limit?: number, parentOf?: ((id: string) => string | null) | Map<string, string> | Record<string, string> }} [opts]
 * @returns {Joined[] & { chosen: string, more: { in: number, out: number }, total: { in: number, out: number, inWeight: number, outWeight: number } }}
 */
function roll(links, idsNowDrawn, chosen, opts = {}) {
  const limit = opts.limit == null ? DEFAULT_LIMIT : Math.max(0, opts.limit | 0);
  const empty = /** @type {any} */ ([]);
  empty.chosen = chosen || '';
  empty.more = { in: 0, out: 0 };
  empty.total = { in: 0, out: 0, inWeight: 0, outWeight: 0 };
  if (!links || !links.ids || !links.from || !chosen) return empty;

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

  const resolveCache = new Map();
  function resolveDrawn(id) {
    const hit = resolveCache.get(id);
    if (hit !== undefined) return hit;
    if (drawnSet.has(id)) {
      const res = chosenAnc.has(id) ? null : { id, rolled: false };
      resolveCache.set(id, res);
      return res;
    }
    let cur = id;
    let res = null;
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

  const inMap = new Map();
  const outMap = new Map();

  const addSide = (map, otherId, weight, kindStr) => {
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
    for (let p = adj.outOff[chosenIdx]; p < adj.outOff[chosenIdx + 1]; ++p) {
      const e = adj.outEdges[p];
      addSide(outMap, links.ids[links.to[e]], links.n[e] || 1, links.kinds[links.kind[e]] || '');
    }
    for (let p = adj.inOff[chosenIdx]; p < adj.inOff[chosenIdx + 1]; ++p) {
      const e = adj.inEdges[p];
      addSide(inMap, links.ids[links.from[e]], links.n[e] || 1, links.kinds[links.kind[e]] || '');
    }
  } else {
    const V = links.ids.length;
    const chosenSubIdx = [];
    const inChosen = new Uint8Array(V);
    const symPrefix = chosen.startsWith('f:') ? 's:' + chosen.slice(2) + '#' : '';

    if (chosenIdx !== undefined) { inChosen[chosenIdx] = 1; chosenSubIdx.push(chosenIdx); }

    if (opts.parentOf instanceof Map) {
      // O(|subtree(chosen)|) BFS using cached reverse children map: avoids scanning all 40k nodes!
      const kidsMap = getChildrenMap(opts.parentOf);
      const stack = [chosen];
      const visited = new Set([chosen]);
      while (stack.length) {
        const cur = stack.pop();
        const ci = adj.idToIdx.get(cur);
        if (ci !== undefined && !inChosen[ci]) { inChosen[ci] = 1; chosenSubIdx.push(ci); }
        const ks = kidsMap.get(cur);
        if (ks) {
          for (let i = 0; i < ks.length; ++i) {
            if (!visited.has(ks[i])) { visited.add(ks[i]); stack.push(ks[i]); }
          }
        }
      }
    } else {
      const needFullSubtree = chosenIdx === undefined || opts.parentOf || chosen.startsWith('p:') || chosen.startsWith('d:') || chosen.startsWith('g:') || chosen === 'system';
      if (needFullSubtree) {
        const memo = new Map();
        memo.set(chosen, 1);
        const belongs = id => {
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
          for (let i = 0; i < trail.length; ++i) memo.set(trail[i], ans);
          return ans;
        };
        for (let i = 0; i < V; ++i) {
          if (!inChosen[i] && belongs(links.ids[i])) {
            inChosen[i] = 1;
            chosenSubIdx.push(i);
          }
        }
      } else if (symPrefix) {
        for (let i = 0; i < V; ++i) {
          if (links.ids[i].startsWith(symPrefix) && !inChosen[i]) {
            inChosen[i] = 1;
            chosenSubIdx.push(i);
          }
        }
      }
    }

    // Iterate CSR incident edges directly for chosen's subtree (O(sum of degrees), never O(E) scan!).
    for (let s = 0; s < chosenSubIdx.length; ++s) {
      const u = chosenSubIdx[s];
      for (let p = adj.outOff[u]; p < adj.outOff[u + 1]; ++p) {
        const e = adj.outEdges[p];
        const v = links.to[e];
        if (!inChosen[v]) addSide(outMap, links.ids[v], links.n[e] || 1, links.kinds[links.kind[e]] || '');
      }
      for (let p = adj.inOff[u]; p < adj.inOff[u + 1]; ++p) {
        const e = adj.inEdges[p];
        const u2 = links.from[e];
        if (!inChosen[u2]) addSide(inMap, links.ids[u2], links.n[e] || 1, links.kinds[links.kind[e]] || '');
      }
    }
  }

  const finalize = (map, dir) => {
    const arr = [];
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

  const result = /** @type {any} */ ([...topOut, ...topIn]);
  result.chosen = chosen;
  result.more = {
    in: Math.max(0, inSide.arr.length - topIn.length),
    out: Math.max(0, outSide.arr.length - topOut.length),
  };
  result.total = {
    in: inSide.arr.length,
    out: outSide.arr.length,
    inWeight: inSide.totalWeight,
    outWeight: outSide.totalWeight,
  };
  return result;
}

// =========================================================================
// TARJAN SCC, LAYERING, AND SPARSE FEEDBACK-ARC ORDERING
// =========================================================================

/** Dynamic max-heap for O((V + E) log V) greedy FAS ordering on large SCCs without dense O(k^2) memory. */
function makeMaxHeap() {
  const keys = [];
  const vals = [];
  return {
    get size() { return keys.length; },
    push(k, v) {
      let i = keys.length;
      keys.push(k); vals.push(v);
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (vals[p] > v || (vals[p] === v && keys[p] < k)) break;
        keys[i] = keys[p]; vals[i] = vals[p];
        i = p;
      }
      keys[i] = k; vals[i] = v;
    },
    pop() {
      const topK = keys[0], topV = vals[0];
      const lastK = keys.pop(), lastV = vals.pop();
      const n = keys.length;
      if (n > 0) {
        let i = 0;
        const half = n >> 1;
        while (i < half) {
          let c = (i << 1) + 1;
          const r = c + 1;
          if (r < n && (vals[r] > vals[c] || (vals[r] === vals[c] && keys[r] < keys[c]))) c = r;
          if (lastV > vals[c] || (lastV === vals[c] && lastK < keys[c])) break;
          keys[i] = keys[c]; vals[i] = vals[c];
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
 */
function analyzeModules(links, modules, opts = {}) {
  /** @type {string[]} */
  const modIds = [];
  /** @type {Map<string, number>} */
  const modSizes = new Map();
  const seenMod = new Set();

  if (Array.isArray(modules) && modules.length) {
    for (let i = 0; i < modules.length; ++i) {
      const m = modules[i];
      const id = typeof m === 'string' ? m : (m && typeof m.id === 'string' ? m.id : '');
      if (!id || seenMod.has(id)) continue;
      seenMod.add(id);
      modIds.push(id);
      if (typeof m === 'object' && m && Number.isFinite(m.size) && m.size > 0) {
        modSizes.set(id, m.size);
      }
    }
  } else if (links && Array.isArray(links.ids)) {
    for (let i = 0; i < links.ids.length; ++i) {
      const id = links.ids[i];
      if (!seenMod.has(id)) { seenMod.add(id); modIds.push(id); }
    }
  }

  if (opts.sizes) {
    if (opts.sizes instanceof Map) {
      for (const [k, v] of opts.sizes) if (Number.isFinite(v) && v > 0) modSizes.set(k, v);
    } else if (typeof opts.sizes === 'object') {
      for (const k in opts.sizes) if (Number.isFinite(opts.sizes[k]) && opts.sizes[k] > 0) modSizes.set(k, opts.sizes[k]);
    }
  }

  modIds.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const M = modIds.length;
  const modIdx = new Map();
  for (let i = 0; i < M; ++i) modIdx.set(modIds[i], i);

  const modOfFn = typeof opts.moduleOf === 'function' ? opts.moduleOf
    : opts.moduleOf instanceof Map ? id => opts.moduleOf.get(id)
    : opts.moduleOf && typeof opts.moduleOf === 'object' ? id => opts.moduleOf[id]
    : null;
  const getParent = opts.parentOf ? makeParentFn(opts.parentOf, seenMod) : null;
  const nodeModCache = new Map();
  const resolveMod = id => {
    const direct = modIdx.get(id);
    if (direct !== undefined) return direct;
    const hit = nodeModCache.get(id);
    if (hit !== undefined) return hit;
    let ans = -1;
    if (modOfFn) {
      const m = modOfFn(id);
      if (m != null && modIdx.has(m)) ans = modIdx.get(m);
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

  /** @type {Array<Map<number, { n: number, kinds: Set<string> }>>} */
  const outMaps = Array.from({ length: M }, () => new Map());
  const outWeight = new Float64Array(M);
  const inWeight = new Float64Array(M);
  let totalWeight = 0;

  if (links && links.from && links.to && links.ids) {
    const V = links.ids.length;
    const E = links.from.length;
    const nodeToMod = new Int32Array(V);
    for (let i = 0; i < V; ++i) nodeToMod[i] = resolveMod(links.ids[i]);
    for (let e = 0; e < E; ++e) {
      const fu = links.from[e], fv = links.to[e];
      if (fu < 0 || fu >= V || fv < 0 || fv >= V) continue;
      const u = nodeToMod[fu], v = nodeToMod[fv];
      if (u < 0 || v < 0 || u === v) continue;
      const w = links.n[e] || 1;
      const k = links.kinds[links.kind[e]] || '';
      let rec = outMaps[u].get(v);
      if (!rec) { rec = { n: 0, kinds: new Set() }; outMaps[u].set(v, rec); }
      rec.n += w;
      if (k) rec.kinds.add(k);
      outWeight[u] += w;
      inWeight[v] += w;
      totalWeight += w;
    }
  }

  /** @type {number[][]} */
  const adj = new Array(M);
  for (let u = 0; u < M; ++u) {
    adj[u] = [...outMaps[u].keys()].sort((a, b) => a - b);
  }

  // Iterative Tarjan SCC (O(M + E), stack-safe at any size).
  const disc = new Int32Array(M).fill(-1);
  const low = new Int32Array(M);
  const onStack = new Uint8Array(M);
  const tarjanStack = [];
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
      const u = callU[sp];
      const idx = callI[sp];
      const nbrs = adj[u];
      if (idx < nbrs.length) {
        callI[sp] = idx + 1;
        const v = nbrs[idx];
        if (disc[v] === -1) {
          disc[v] = low[v] = timer++;
          tarjanStack.push(v);
          onStack[v] = 1;
          ++sp;
          callU[sp] = v;
          callI[sp] = 0;
        } else if (onStack[v]) {
          if (disc[v] < low[u]) low[u] = disc[v];
        }
      } else {
        if (low[u] === disc[u]) {
          const comp = [];
          const cid = sccs.length;
          while (true) {
            const w = tarjanStack.pop();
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
          const parent = callU[sp];
          if (low[u] < low[parent]) low[parent] = low[u];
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
    const cu = compOf[u];
    for (const [v, rec] of outMaps[u]) {
      const cv = compOf[v];
      if (cu !== cv) {
        dagOut[cu].add(cv);
        dagIn[cv].add(cu);
        compOutW[cu] += rec.n;
        compInW[cv] += rec.n;
      }
    }
  }

  // Tarjan emits SCCs in reverse topological order (sinks first).
  const compLayer = new Int32Array(C);
  for (let c = 0; c < C; ++c) {
    let best = 0;
    for (const dep of dagOut[c]) {
      const l = compLayer[dep] + 1;
      if (l > best) best = l;
    }
    compLayer[c] = best;
  }

  // Kahn's topological sort of SCCs from sinks (foundations, layer 0) to top consumers.
  const remDeps = new Int32Array(C);
  for (let c = 0; c < C; ++c) remDeps[c] = dagOut[c].size;
  const cmpComp = (a, b) =>
    compLayer[a] - compLayer[b] ||
    compInW[b] - compInW[a] ||
    compOutW[a] - compOutW[b] ||
    (modIds[sccs[a][0]] < modIds[sccs[b][0]] ? -1 : 1);

  const ready = [];
  for (let c = 0; c < C; ++c) if (remDeps[c] === 0) ready.push(c);
  // Use a binary min-heap for O(C log C) when C is large (up to 40k).
  const readyHeap = [];
  const pushReady = c => {
    let i = readyHeap.length;
    readyHeap.push(c);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (cmpComp(readyHeap[p], c) <= 0) break;
      readyHeap[i] = readyHeap[p];
      i = p;
    }
    readyHeap[i] = c;
  };
  const popReady = () => {
    const top = readyHeap[0];
    const last = readyHeap.pop();
    const n = readyHeap.length;
    if (n > 0) {
      let i = 0;
      const half = n >> 1;
      while (i < half) {
        let ch = (i << 1) + 1;
        const r = ch + 1;
        if (r < n && cmpComp(readyHeap[r], readyHeap[ch]) < 0) ch = r;
        if (cmpComp(last, readyHeap[ch]) <= 0) break;
        readyHeap[i] = readyHeap[ch];
        i = ch;
      }
      readyHeap[i] = last;
    }
    return top;
  };
  for (let i = 0; i < ready.length; ++i) pushReady(ready[i]);

  /** @type {number[]} */
  const compOrder = [];
  while (readyHeap.length) {
    const c = popReady();
    compOrder.push(c);
    for (const consumer of dagIn[c]) {
      if (--remDeps[consumer] === 0) pushReady(consumer);
    }
  }

  /**
   * Order vertices inside a single cycle SCC to maximize below-diagonal weight (`pos[u] > pos[v]`).
   * - k <= 10: exact Held-Karp bitmask DP (O(k^2 2^k))
   * - k > 10: sparse O((k + E_scc) log k) Eades-Lin-Smyth greedy FAS + O(k) adjacent swaps (zero O(k^2) memory!)
   */
  function orderCycle(comp) {
    const k = comp.length;
    if (k <= 1) return comp;
    const localIdx = new Map();
    for (let i = 0; i < k; ++i) localIdx.set(comp[i], i);

    if (k <= 10) {
      const W = new Float64Array(k * k);
      for (let i = 0; i < k; ++i) {
        for (const [v, rec] of outMaps[comp[i]]) {
          const j = localIdx.get(v);
          if (j !== undefined && j !== i) W[i * k + j] = rec.n;
        }
      }
      const N = 1 << k;
      const dp = new Float64Array(N).fill(-1);
      const prev = new Int32Array(N).fill(-1);
      dp[0] = 0;
      for (let mask = 0; mask < N; ++mask) {
        const base = dp[mask];
        if (base < 0) continue;
        for (let x = 0; x < k; ++x) {
          if (mask & (1 << x)) continue;
          let gain = 0;
          const row = x * k;
          for (let y = 0; y < k; ++y) {
            if (mask & (1 << y)) gain += W[row + y];
          }
          const nmask = mask | (1 << x);
          const cand = base + gain;
          if (cand > dp[nmask]) { dp[nmask] = cand; prev[nmask] = x; }
        }
      }
      const seq = new Array(k);
      let mask = N - 1;
      for (let p = k - 1; p >= 0; --p) {
        const x = prev[mask];
        seq[p] = comp[x];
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
      for (const [v, rec] of outMaps[comp[i]]) {
        const j = localIdx.get(v);
        if (j === undefined || j === i) continue;
        locOut[i].push([j, rec.n]);
        locIn[j].push([i, rec.n]);
        outW[i] += rec.n;
        inW[j] += rec.n;
      }
    }

    const active = new Uint8Array(k).fill(1);
    const sinkQ = [];
    const srcQ = [];
    const heap = makeMaxHeap();
    for (let i = 0; i < k; ++i) {
      if (outW[i] <= 0) sinkQ.push(i);
      else if (inW[i] <= 0) srcQ.push(i);
      else heap.push(i, inW[i] - outW[i]);
    }

    const left = [];
    const right = [];
    let rem = k;
    const removeNode = x => {
      active[x] = 0;
      --rem;
      const ins = locIn[x];
      for (let t = 0; t < ins.length; ++t) {
        const u = ins[t][0], w = ins[t][1];
        if (!active[u]) continue;
        outW[u] -= w;
        if (outW[u] <= 0) sinkQ.push(u);
        else heap.push(u, inW[u] - outW[u]);
      }
      const outs = locOut[x];
      for (let t = 0; t < outs.length; ++t) {
        const v = outs[t][0], w = outs[t][1];
        if (!active[v]) continue;
        inW[v] -= w;
        if (inW[v] <= 0) srcQ.push(v);
        else heap.push(v, inW[v] - outW[v]);
      }
    };

    while (rem > 0) {
      while (sinkQ.length) {
        const x = sinkQ.pop();
        if (active[x]) { left.push(x); removeNode(x); }
      }
      while (srcQ.length) {
        const x = srcQ.pop();
        if (active[x]) { right.push(x); removeNode(x); }
      }
      if (rem === 0) break;
      let picked = -1;
      while (heap.size > 0) {
        const [cand, val] = heap.pop();
        if (!active[cand]) continue;
        if (Math.abs((inW[cand] - outW[cand]) - val) > 1e-9) continue; // stale lazy entry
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
        const ua = comp[perm[i]], ub = comp[perm[i + 1]];
        const wab = outMaps[ua].get(ub)?.n || 0;
        const wba = outMaps[ub].get(ua)?.n || 0;
        if (wab > wba) {
          const tmp = perm[i]; perm[i] = perm[i + 1]; perm[i + 1] = tmp;
          improved = true;
        }
      }
      if (!improved) break;
    }
    return perm.map(i => comp[i]);
  }

  /** @type {string[]} */
  const order = [];
  /** @type {Record<string, number>} */
  const layers = {};
  /** @type {Array<{ start: number, end: number, ids: string[] }>} */
  const blocks = [];
  /** @type {string[][]} */
  const cycles = [];

  for (let i = 0; i < compOrder.length; ++i) {
    const cid = compOrder[i];
    const comp = sccs[cid];
    const ordered = orderCycle(comp);
    const start = order.length;
    const ids = ordered.map(u => modIds[u]);
    for (let j = 0; j < ids.length; ++j) {
      order.push(ids[j]);
      layers[ids[j]] = compLayer[cid];
    }
    if (ids.length >= 2) {
      blocks.push({ start, end: order.length, ids });
      cycles.push(ids);
    }
  }

  const posOf = new Map();
  for (let i = 0; i < order.length; ++i) posOf.set(order[i], i);

  return { modIds, modSizes, outMaps, outWeight, inWeight, totalWeight, order, posOf, layers, blocks, cycles, compOf };
}

/**
 * Select the few module-level links worth drawing when zoomed out (docs/ZUI.md, 10.3):
 * - Above expected from module sizes (lift > 1)
 * - At most `maxPerModule` (default 2) normal outgoing links per module
 * - Always every link that goes against the layers (cycle back-edges)
 * @param {Links} links
 * @param {Array<string | { id: string, size?: number }>} [modules]
 * @param {{ maxPerModule?: number, sizes?: Map<string, number> | Record<string, number>, moduleOf?: any, parentOf?: any }} [opts]
 */
function between(links, modules, opts = {}) {
  const maxPer = opts.maxPerModule == null ? DEFAULT_PER_MODULE : Math.max(0, opts.maxPerModule | 0);
  const info = analyzeModules(links, modules, opts);
  const { modIds, modSizes, outMaps, outWeight, inWeight, totalWeight, order, posOf, layers, cycles, compOf } = info;
  const M = modIds.length;

  const size = new Float64Array(M);
  let sumS = 0, sumS2 = 0;
  for (let i = 0; i < M; ++i) {
    const explicit = modSizes.get(modIds[i]);
    const s = explicit != null && explicit > 0 ? explicit : Math.max(1, outWeight[i] + inWeight[i]);
    size[i] = s;
    sumS += s;
    sumS2 += s * s;
  }
  const denom = sumS * sumS - sumS2;

  const againstEdges = [];
  const normalCandidates = [];

  for (let u = 0; u < M; ++u) {
    const fromId = modIds[u];
    const row = posOf.get(fromId);
    for (const [v, rec] of outMaps[u]) {
      const toId = modIds[v];
      const col = posOf.get(toId);
      const expected = denom > 0 && totalWeight > 0 ? totalWeight * (size[u] * size[v]) / denom : 0;
      const lift = expected > 0 ? rec.n / expected : (rec.n > 0 ? Infinity : 0);
      const against = row < col;
      const inCycle = compOf[u] === compOf[v];
      const edge = {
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

  const outCount = new Map();
  const keptNormal = [];
  for (let i = 0; i < normalCandidates.length; ++i) {
    const e = normalCandidates[i].edge;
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
 * @param {Array<string | { id: string, size?: number }>} [modules]
 * @param {{ moduleOf?: any, parentOf?: any }} [opts]
 */
function matrix(links, modules, opts = {}) {
  const info = analyzeModules(links, modules, opts);
  const { modIds, outMaps, order, posOf, layers, blocks, totalWeight } = info;
  const cells = [];
  let belowWeight = 0;
  let aboveWeight = 0;

  for (let u = 0; u < modIds.length; ++u) {
    const fromId = modIds[u];
    const row = posOf.get(fromId);
    for (const [v, rec] of outMaps[u]) {
      const toId = modIds[v];
      const col = posOf.get(toId);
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

/** Exact segment-vs-AABB intersection test (closed box expanded by eps). */
function segHitsRect(ax, ay, bx, by, r, eps) {
  const rx0 = r.x - eps, ry0 = r.y - eps, rx1 = r.x + r.w + eps, ry1 = r.y + r.h + eps;
  if (Math.max(ax, bx) < rx0 || Math.min(ax, bx) > rx1 || Math.max(ay, by) < ry0 || Math.min(ay, by) > ry1) return false;
  const dx = bx - ax, dy = by - ay;
  let t0 = 0, t1 = 1;
  const clip = (p, q) => {
    if (Math.abs(p) < 1e-15) return q >= 0;
    const t = q / p;
    if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
    else { if (t < t0) return false; if (t < t1) t1 = t; }
    return true;
  };
  return clip(-dx, ax - rx0) && clip(dx, rx1 - ax) && clip(-dy, ay - ry0) && clip(dy, ry1 - ay) && t0 <= t1;
}

/** Test if a triangle (A, Q, B) intersects any name rect in `names`. */
function triHitsAny(ax, ay, qx, qy, bx, by, names, eps) {
  const tx0 = Math.min(ax, qx, bx), tx1 = Math.max(ax, qx, bx);
  const ty0 = Math.min(ay, qy, by), ty1 = Math.max(ay, qy, by);
  for (let i = 0; i < names.length; ++i) {
    const r = names[i];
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

function ptInRect(x, y, r, eps) {
  return x >= r.x - eps && x <= r.x + r.w + eps && y >= r.y - eps && y <= r.y + r.h + eps;
}

/** Quantize a canonical value to 1e-6 so double-precision pan/zoom round-trip jitter never flips ties. */
const q6 = (/** @type {number} */ v) => Math.round(v * 1e6) * 1e-6;

/** Smoothly morph between two curves of identical length at progress t in [0, 1]. */
function morph(ptsA, ptsB, t) {
  const k = smooth(t);
  const n = Math.min(ptsA.length, ptsB.length);
  const out = new Array(n);
  for (let i = 0; i < n; ++i) {
    out[i] = [
      ptsA[i][0] + (ptsB[i][0] - ptsA[i][0]) * k,
      ptsA[i][1] + (ptsB[i][1] - ptsA[i][1]) * k,
    ];
  }
  return out;
}

/**
 * Resample a verified safe polyline to an exact fixed vertex count `count` while preserving
 * every original vertex (when `pts.length <= count`) so every sub-segment stays collinear with
 * the verified safe corridor and never cuts a corner into a name rectangle.
 */
function fixedSample(pts, count) {
  const k = pts.length;
  if (k === 0) return [];
  if (k === 1) return Array.from({ length: count }, () => [pts[0][0], pts[0][1]]);
  if (k === count) return pts.map(p => [p[0], p[1]]);

  // If fewer vertices than `count`, subdivide existing segments proportionally to length (exact same locus!).
  if (k < count) {
    const segs = k - 1;
    const lens = new Float64Array(segs);
    let total = 0;
    for (let i = 0; i < segs; ++i) {
      lens[i] = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      total += lens[i];
    }
    const extra = count - k;
    const subs = new Int32Array(segs); // number of extra interior points per segment
    let assigned = 0;
    if (total > 1e-12) {
      for (let i = 0; i < segs; ++i) {
        const s = Math.floor((lens[i] / total) * extra);
        subs[i] = s;
        assigned += s;
      }
      // Distribute remainder to longest segments deterministically.
      while (assigned < extra) {
        let bestI = 0, bestRem = -1;
        for (let i = 0; i < segs; ++i) {
          const rem = (lens[i] / total) * extra - subs[i];
          if (rem > bestRem) { bestRem = rem; bestI = i; }
        }
        ++subs[bestI];
        ++assigned;
      }
    } else {
      subs[0] = extra;
    }
    const out = [[pts[0][0], pts[0][1]]];
    for (let i = 0; i < segs; ++i) {
      const a = pts[i], b = pts[i + 1];
      const parts = subs[i] + 1;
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
    cum[i] = cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  }
  const total = cum[k - 1];
  const out = new Array(count);
  out[0] = [pts[0][0], pts[0][1]];
  out[count - 1] = [pts[k - 1][0], pts[k - 1][1]];
  let j = 0;
  for (let i = 1; i < count - 1; ++i) {
    const target = (total * i) / (count - 1);
    while (j + 1 < k - 1 && cum[j + 1] < target) ++j;
    const seg = cum[j + 1] - cum[j];
    const f = seg > 1e-12 ? (target - cum[j]) / seg : 0;
    out[i] = [pts[j][0] + (pts[j + 1][0] - pts[j][0]) * f, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * f];
  }
  return out;
}

/** Measure geometric length + turns cost of a canonical polyline for hysteresis comparison. */
function pathCost(pts, turnPenalty) {
  let len = 0, turns = 0;
  for (let i = 1; i < pts.length; ++i) {
    len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (i >= 2) {
      const ax = pts[i - 1][0] - pts[i - 2][0], ay = pts[i - 1][1] - pts[i - 2][1];
      const bx = pts[i][0] - pts[i - 1][0], by = pts[i][1] - pts[i - 1][1];
      const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
      if (la > 1e-6 && lb > 1e-6 && (ax * bx + ay * by) / (la * lb) < 0.7) ++turns;
    }
  }
  return len + turns * turnPenalty;
}

/** Parse rects collection into Map<id, Rect & { nameRect?: Rect }>. */
function normalizeRectsInput(rects) {
  const map = new Map();
  if (!rects) return map;
  if (rects instanceof Map) {
    for (const [id, r] of rects) if (r && r.w > 0 && r.h > 0) map.set(id, r);
  } else if (Array.isArray(rects)) {
    for (let i = 0; i < rects.length; ++i) {
      const r = rects[i];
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

/** Extract explicit name rectangles from opts.names and rect.nameRect fields. */
function extractExplicitNames(rectMap, optNames) {
  const out = [];
  if (Array.isArray(optNames)) {
    for (let i = 0; i < optNames.length; ++i) {
      const r = optNames[i];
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

function makeMinHeap(cap) {
  const key = new Int32Array(cap);
  const val = new Float64Array(cap);
  let size = 0;
  return {
    get size() { return size; },
    push(k, v) {
      let i = size++;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (val[p] < v || (val[p] === v && key[p] <= k)) break;
        key[i] = key[p]; val[i] = val[p];
        i = p;
      }
      key[i] = k; val[i] = v;
    },
    pop() {
      const topK = key[0], topV = val[0];
      const lastK = key[--size], lastV = val[size];
      let i = 0;
      const half = size >> 1;
      while (i < half) {
        let c = (i << 1) + 1;
        const r = c + 1;
        if (r < size && (val[r] < val[c] || (val[r] === val[c] && key[r] < key[c]))) c = r;
        if (lastV < val[c] || (lastV === val[c] && lastK <= key[c])) break;
        key[i] = key[c]; val[i] = val[c];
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
 * @param {any[]} joined
 * @param {Map<string, Rect> | Record<string, Rect> | Array<Rect & { id: string, nameRect?: Rect }>} rects
 * @param {{ w: number, h: number }} win
 * @param {{ chosen?: string, names?: any, view?: View | null, state?: Map<string, any>, dt?: number, still?: boolean, bundle?: number, turnPenalty?: number, back?: number }} [opts]
 */
function route(joined, rects, win, opts = {}) {
  if (!Array.isArray(joined) || joined.length === 0) return [];
  const rectMap = normalizeRectsInput(rects);
  if (rectMap.size === 0) return [];

  const chosen = opts.chosen || /** @type {any} */ (joined).chosen || '';
  const bundleFactor = opts.bundle == null ? 0.45 : clamp(opts.bundle, 0.1, 1);
  const turnPenalty = opts.turnPenalty == null ? 0.025 : Math.max(0, opts.turnPenalty);
  const back = opts.back == null ? ROUTE_BACK : clamp(opts.back, 0.5, 1);
  const state = opts.state instanceof Map ? opts.state : null;
  const view = opts.view && Number.isFinite(opts.view.z) && opts.view.z > 0 ? opts.view : null;

  // 1. Normalize requests to directed endpoint pairs (from -> to) with valid rects.
  const reqs = [];
  for (let i = 0; i < joined.length; ++i) {
    const it = joined[i];
    if (!it) continue;
    let from = '', to = '', dir = 'out', id = '';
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
      n: Number.isFinite(it.n) ? it.n : 1,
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
  const toSpaceRect = view
    ? r => ({ x: view.x + r.x / view.z, y: view.y + r.y / view.z, w: r.w / view.z, h: r.h / view.z })
    : r => r;

  let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
  const endpointIds = new Set();
  for (let i = 0; i < reqs.length; ++i) {
    endpointIds.add(reqs[i].from);
    endpointIds.add(reqs[i].to);
  }
  const spaceRects = new Map();
  for (const [id, r] of rectMap) spaceRects.set(id, toSpaceRect(r));

  for (const id of endpointIds) {
    const r = spaceRects.get(id);
    if (r.x < bx0) bx0 = r.x;
    if (r.y < by0) by0 = r.y;
    if (r.x + r.w > bx1) bx1 = r.x + r.w;
    if (r.y + r.h > by1) by1 = r.y + r.h;
  }
  const S = Math.max(bx1 - bx0, by1 - by0, 1e-9);
  const invS = 1 / S;
  const toCanonRect = r => {
    const sr = toSpaceRect(r);
    return {
      x: q6((sr.x - bx0) * invS),
      y: q6((sr.y - by0) * invS),
      w: Math.max(1e-6, q6(sr.w * invS)),
      h: Math.max(1e-6, q6(sr.h * invS)),
    };
  };
  const canonToScreenX = view ? ux => (bx0 + ux * S - view.x) * view.z : ux => bx0 + ux * S;
  const canonToScreenY = view ? uy => (by0 + uy * S - view.y) * view.z : uy => by0 + uy * S;

  // Canonical boxes within [-0.4, 1.4]^2, excluding giant enclosing ancestor frames.
  const normBoxes = new Map();
  const boxList = [];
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
    for (let i = 0; i < explicitRaw.length; ++i) {
      const nr = toCanonRect(explicitRaw[i]);
      if (nr.x + nr.w < -0.6 || nr.x > 1.6 || nr.y + nr.h < -0.6 || nr.y > 1.6) continue;
      names.push(nr);
    }
  } else {
    for (let i = 0; i < boxList.length; ++i) {
      const a = boxList[i].r;
      let hasChild = false;
      for (let j = 0; j < boxList.length; ++j) {
        if (i === j) continue;
        const b = boxList[j].r;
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
    for (let i = 0; i < reqs.length; ++i) {
      const q = reqs[i], rf = normBoxes.get(q.from), rt = normBoxes.get(q.to);
      parts.push(`${q.dir}|${q.from}|${q.to}|${q.n}|${rf.x},${rf.y},${rf.w},${rf.h}|${rt.x},${rt.y},${rt.w},${rt.h}`);
    }
    for (let i = 0; i < names.length; ++i) {
      const nr = names[i];
      parts.push(`${nr.x},${nr.y},${nr.w},${nr.h}`);
    }
    cacheSig = parts.join(';');
    const hit = state.get('__cache__');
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
    const r = boxList[i].r;
    if (r.x < ux0) ux0 = r.x;
    if (r.y < uy0) uy0 = r.y;
    if (r.x + r.w > ux1) ux1 = r.x + r.w;
    if (r.y + r.h > uy1) uy1 = r.y + r.h;
  }
  for (let i = 0; i < names.length; ++i) {
    const r = names[i];
    if (r.x < ux0) ux0 = r.x;
    if (r.y < uy0) uy0 = r.y;
    if (r.x + r.w > ux1) ux1 = r.x + r.w;
    if (r.y + r.h > uy1) uy1 = r.y + r.h;
  }

  function buildAxis(isX) {
    const raw = [q6(isX ? ux0 - 4 * ETA : uy0 - 4 * ETA), q6(isX ? ux1 + 4 * ETA : uy1 + 4 * ETA)];
    const nameEdges = [];
    for (let i = 0; i < names.length; ++i) {
      const r = names[i];
      const a = isX ? r.x : r.y;
      const b = isX ? r.x + r.w : r.y + r.h;
      nameEdges.push(a, b);
      raw.push(q6(a - ETA), q6(b + ETA));
    }
    const maxExtraBoxes = 20;
    let extra = 0;
    for (let i = 0; i < boxList.length; ++i) {
      if (!boxList[i].isEndpoint && extra >= maxExtraBoxes) continue;
      if (!boxList[i].isEndpoint) ++extra;
      const r = boxList[i].r;
      raw.push(q6(isX ? r.x : r.y), q6(isX ? r.x + r.w : r.y + r.h));
    }
    raw.sort((a, b) => a - b);

    const dedup = [];
    for (let i = 0; i < raw.length; ++i) {
      if (!dedup.length || raw[i] - dedup[dedup.length - 1] > 2e-5) dedup.push(raw[i]);
    }
    nameEdges.sort((a, b) => a - b);

    const hasNameEdgeBetween = (lo, hi) => {
      const a = lo - 0.5 * ETA, b = hi + 0.5 * ETA;
      let l = 0, r = nameEdges.length;
      while (l < r) {
        const mid = (l + r) >> 1;
        if (nameEdges[mid] < a) l = mid + 1; else r = mid;
      }
      return l < nameEdges.length && nameEdges[l] <= b;
    };

    const out = [dedup[0]];
    for (let i = 1; i < dedup.length; ++i) {
      const prev = out[out.length - 1];
      const cur = dedup[i];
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
    const r = names[i];
    const rx0 = r.x - EPS, rx1 = r.x + r.w + EPS, ry0 = r.y - EPS, ry1 = r.y + r.h + EPS;
    for (let b = 0; b < NY; ++b) {
      if (Y[b] < ry0 || Y[b] > ry1) continue;
      const row = b * (NX - 1);
      for (let a = 0; a < NX - 1; ++a) {
        if (X[a + 1] >= rx0 && X[a] <= rx1) hBlocked[row + a] = 1;
      }
    }
    for (let a = 0; a < NX; ++a) {
      if (X[a] < rx0 || X[a] > rx1) continue;
      for (let b = 0; b < NY - 1; ++b) {
        if (Y[b + 1] >= ry0 && Y[b] <= ry1) vBlocked[b * NX + a] = 1;
      }
    }
  }

  const hInterior = new Uint8Array(hBlocked.length);
  const vInterior = new Uint8Array(vBlocked.length);
  for (let i = 0; i < boxList.length; ++i) {
    const r = boxList[i].r;
    const inset = 0.002;
    if (r.w <= 2 * inset || r.h <= 2 * inset) continue;
    const ix0 = r.x + inset, ix1 = r.x + r.w - inset, iy0 = r.y + inset, iy1 = r.y + r.h - inset;
    for (let b = 0; b < NY; ++b) {
      if (Y[b] <= iy0 || Y[b] >= iy1) continue;
      const row = b * (NX - 1);
      for (let a = 0; a < NX - 1; ++a) {
        if (X[a + 1] > ix0 && X[a] < ix1) hInterior[row + a] = 1;
      }
    }
    for (let a = 0; a < NX; ++a) {
      if (X[a] <= ix0 || X[a] >= ix1) continue;
      for (let b = 0; b < NY - 1; ++b) {
        if (Y[b + 1] > iy0 && Y[b] < iy1) vInterior[b * NX + a] = 1;
      }
    }
  }

  for (let b = 0; b < NY; ++b) {
    const row = b * (NX - 1);
    for (let a = 0; a < NX - 1; ++a) {
      hBaseCost[row + a] = (X[a + 1] - X[a]) * (hInterior[row + a] ? 3.5 : 1.0);
    }
  }
  for (let b = 0; b < NY - 1; ++b) {
    const len = Y[b + 1] - Y[b];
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
      const px = X[a], py = Y[b];
      for (let i = 0; i < names.length; ++i) {
        if (ptInRect(px, py, names[i], EPS)) { inside = true; break; }
      }
      if (!inside) vFree[b * NX + a] = 1;
    }
  }

  function portsOf(r, partner) {
    const cx = r.x + r.w * 0.5, cy = r.y + r.h * 0.5;
    const pcx = partner.x + partner.w * 0.5, pcy = partner.y + partner.h * 0.5;
    const dlen = Math.hypot(pcx - cx, pcy - cy) || 1;
    const ux = (pcx - cx) / dlen, uy = (pcy - cy) / dlen;

    const tol = 2.5 * ETA + MERGE_TOL * 0.6;
    const ports = [];
    for (let b = 0; b < NY; ++b) {
      const py = Y[b];
      if (py < r.y - tol || py > r.y + r.h + tol) continue;
      for (let a = 0; a < NX; ++a) {
        const vi = b * NX + a;
        if (!vFree[vi]) continue;
        const px = X[a];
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

    let best = [];
    for (let b = 0; b < NY; ++b) {
      const py = Y[b];
      const dy = py < r.y ? r.y - py : py > r.y + r.h ? py - (r.y + r.h) : 0;
      for (let a = 0; a < NX; ++a) {
        const vi = b * NX + a;
        if (!vFree[vi]) continue;
        const px = X[a];
        const dx = px < r.x ? r.x - px : px > r.x + r.w ? px - (r.x + r.w) : 0;
        const d = q6(Math.hypot(dx, dy));
        if (best.length < 4 || d < best[best.length - 1].cost) {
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

  const hUsedDir = [new Uint16Array(hBlocked.length), new Uint16Array(hBlocked.length)];
  const vUsedDir = [new Uint16Array(vBlocked.length), new Uint16Array(vBlocked.length)];
  /** @type {Array<{ req: any, verts: number[], hEdges: number[], vEdges: number[] }>} */
  const rawPaths = [];

  for (let ri = 0; ri < reqs.length; ++ri) {
    const req = reqs[ri];
    const dirBit = req.dir === 'in' ? 1 : 0;
    const hUsed = hUsedDir[dirBit];
    const vUsed = vUsedDir[dirBit];
    const rFrom = normBoxes.get(req.from);
    const rTo = normBoxes.get(req.to);
    const srcPorts = portsOf(rFrom, rTo);
    const dstPorts = portsOf(rTo, rFrom);
    if (!srcPorts.length || !dstPorts.length) continue;

    dist.fill(Infinity);
    parentState.fill(-1);
    targetMask.fill(0);
    let gx0 = Infinity, gy0 = Infinity, gx1 = -Infinity, gy1 = -Infinity;
    for (let i = 0; i < dstPorts.length; ++i) {
      const p = dstPorts[i];
      targetMask[p.vi] = 1;
      targetBias[p.vi] = p.cost;
      const ga = p.vi % NX, gb = (p.vi - ga) / NX;
      if (X[ga] < gx0) gx0 = X[ga];
      if (X[ga] > gx1) gx1 = X[ga];
      if (Y[gb] < gy0) gy0 = Y[gb];
      if (Y[gb] > gy1) gy1 = Y[gb];
    }
    // Admissible A* lower bound (every edge costs >= bundleFactor * length): exact same shortest path, 4-8x fewer pops.
    const heur = (a, b) => {
      const dx = X[a] < gx0 ? gx0 - X[a] : X[a] > gx1 ? X[a] - gx1 : 0;
      const dy = Y[b] < gy0 ? gy0 - Y[b] : Y[b] > gy1 ? Y[b] - gy1 : 0;
      return bundleFactor * (dx + dy);
    };

    const heap = makeMinHeap(NS * 2 + 16);
    for (let i = 0; i < srcPorts.length; ++i) {
      const p = srcPorts[i];
      const pa = p.vi % NX, pb = (p.vi - pa) / NX;
      const h0 = heur(pa, pb);
      const s0 = p.vi * 2, s1 = s0 + 1;
      if (p.cost < dist[s0] - TIE_EPS) { dist[s0] = p.cost; heap.push(s0, p.cost + h0); }
      if (p.cost < dist[s1] - TIE_EPS) { dist[s1] = p.cost; heap.push(s1, p.cost + h0); }
    }

    let bestGoalState = -1;
    let bestGoalTotal = Infinity;

    while (heap.size > 0) {
      const [st, f] = heap.pop();
      if (f >= bestGoalTotal - TIE_EPS) break;
      const d = dist[st];
      const vi = st >> 1;
      const a = vi % NX;
      const b = (vi - a) / NX;
      if (f > d + heur(a, b) + TIE_EPS) continue;
      const orient = st & 1;
      if (targetMask[vi]) {
        const tot = d + targetBias[vi];
        if (tot < bestGoalTotal - TIE_EPS) { bestGoalTotal = tot; bestGoalState = st; }
      }

      const hRow = b * (NX - 1);
      if (a > 0) {
        const ei = hRow + (a - 1);
        if (!hBlocked[ei]) {
          const nst = (vi - 1) * 2;
          const nd = d + hBaseCost[ei] * (hUsed[ei] ? bundleFactor : 1.0) + (orient === 1 ? turnPenalty : 0);
          if (nd < dist[nst] - TIE_EPS) { dist[nst] = nd; parentState[nst] = st; heap.push(nst, nd + heur(a - 1, b)); }
        }
      }
      if (a + 1 < NX) {
        const ei = hRow + a;
        if (!hBlocked[ei]) {
          const nst = (vi + 1) * 2;
          const nd = d + hBaseCost[ei] * (hUsed[ei] ? bundleFactor : 1.0) + (orient === 1 ? turnPenalty : 0);
          if (nd < dist[nst] - TIE_EPS) { dist[nst] = nd; parentState[nst] = st; heap.push(nst, nd + heur(a + 1, b)); }
        }
      }
      if (b > 0) {
        const ei = (b - 1) * NX + a;
        if (!vBlocked[ei]) {
          const nst = (vi - NX) * 2 + 1;
          const nd = d + vBaseCost[ei] * (vUsed[ei] ? bundleFactor : 1.0) + (orient === 0 ? turnPenalty : 0);
          if (nd < dist[nst] - TIE_EPS) { dist[nst] = nd; parentState[nst] = st; heap.push(nst, nd + heur(a, b - 1)); }
        }
      }
      if (b + 1 < NY) {
        const ei = b * NX + a;
        if (!vBlocked[ei]) {
          const nst = (vi + NX) * 2 + 1;
          const nd = d + vBaseCost[ei] * (vUsed[ei] ? bundleFactor : 1.0) + (orient === 0 ? turnPenalty : 0);
          if (nd < dist[nst] - TIE_EPS) { dist[nst] = nd; parentState[nst] = st; heap.push(nst, nd + heur(a, b + 1)); }
        }
      }
    }

    if (bestGoalState < 0) continue;

    const verts = [];
    let cur = bestGoalState;
    while (cur >= 0) {
      verts.push(cur >> 1);
      cur = parentState[cur];
    }
    verts.reverse();
    const hEdges = [];
    const vEdges = [];
    for (let i = 0; i + 1 < verts.length; ++i) {
      const u = verts[i], v = verts[i + 1];
      const ua = u % NX, ub = (u - ua) / NX;
      const va = v % NX, vb = (v - va) / NX;
      if (ub === vb) {
        const ei = ub * (NX - 1) + Math.min(ua, va);
        ++hUsed[ei];
        hEdges.push(ei);
      } else {
        const ei = Math.min(ub, vb) * NX + ua;
        ++vUsed[ei];
        vEdges.push(ei);
      }
    }
    rawPaths.push({ req, verts, hEdges, vEdges });
  }

  // 6. Parallel lane separation + safe corner fillets + fixed-point resampling + hysteresis & morphing.
  const hEdgeRoutes = new Map();
  const vEdgeRoutes = new Map();
  for (let pi = 0; pi < rawPaths.length; ++pi) {
    for (const ei of rawPaths[pi].hEdges) {
      let arr = hEdgeRoutes.get(ei);
      if (!arr) { arr = []; hEdgeRoutes.set(ei, arr); }
      arr.push(pi);
    }
    for (const ei of rawPaths[pi].vEdges) {
      let arr = vEdgeRoutes.get(ei);
      if (!arr) { arr = []; vEdgeRoutes.set(ei, arr); }
      arr.push(pi);
    }
  }

  function hClearance(ei) {
    const b = Math.floor(ei / (NX - 1));
    const a = ei - b * (NX - 1);
    const x0 = X[a], x1 = X[a + 1], y = Y[b];
    let cNeg = 0.005, cPos = 0.005;
    for (let i = 0; i < names.length; ++i) {
      const r = names[i];
      if (r.x + r.w < x0 - 0.005 || r.x > x1 + 0.005) continue;
      if (r.y + r.h <= y) { const d = y - (r.y + r.h); if (d < cNeg) cNeg = d; }
      if (r.y >= y) { const d = r.y - y; if (d < cPos) cPos = d; }
    }
    return [Math.max(0, cNeg - 2 * EPS), Math.max(0, cPos - 2 * EPS)];
  }

  function vClearance(ei) {
    const b = Math.floor(ei / NX);
    const a = ei - b * NX;
    const x = X[a], y0 = Y[b], y1 = Y[b + 1];
    let cNeg = 0.005, cPos = 0.005;
    for (let i = 0; i < names.length; ++i) {
      const r = names[i];
      if (r.y + r.h < y0 - 0.005 || r.y > y1 + 0.005) continue;
      if (r.x + r.w <= x) { const d = x - (r.x + r.w); if (d < cNeg) cNeg = d; }
      if (r.x >= x) { const d = r.x - x; if (d < cPos) cPos = d; }
    }
    return [Math.max(0, cNeg - 2 * EPS), Math.max(0, cPos - 2 * EPS)];
  }

  const hLaneOff = new Map();
  for (const [ei, list] of hEdgeRoutes) {
    if (list.length <= 1) continue;
    const [cNeg, cPos] = hClearance(ei);
    const lim = Math.min(cNeg, cPos) * 0.4;
    if (lim <= 1e-6) continue;
    const step = Math.min(0.0022, (2 * lim) / Math.max(1, list.length - 1));
    const mid = (list.length - 1) * 0.5;
    for (let k = 0; k < list.length; ++k) hLaneOff.set(ei + '|' + list[k], (k - mid) * step);
  }
  const vLaneOff = new Map();
  for (const [ei, list] of vEdgeRoutes) {
    if (list.length <= 1) continue;
    const [cNeg, cPos] = vClearance(ei);
    const lim = Math.min(cNeg, cPos) * 0.4;
    if (lim <= 1e-6) continue;
    const step = Math.min(0.0022, (2 * lim) / Math.max(1, list.length - 1));
    const mid = (list.length - 1) * 0.5;
    for (let k = 0; k < list.length; ++k) vLaneOff.set(ei + '|' + list[k], (k - mid) * step);
  }

  function polylineHitsAny(pts) {
    for (let i = 0; i + 1 < pts.length; ++i) {
      const a = pts[i], b = pts[i + 1];
      for (let j = 0; j < names.length; ++j) {
        if (segHitsRect(a[0], a[1], b[0], b[1], names[j], EPS * 0.5)) return true;
      }
    }
    return false;
  }

  function simplifyCollinear(pts) {
    if (pts.length <= 2) return pts;
    const out = [pts[0]];
    for (let i = 1; i + 1 < pts.length; ++i) {
      const a = out[out.length - 1], b = pts[i], c = pts[i + 1];
      const cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
      if (Math.abs(cross) > 1e-10) out.push(b);
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  function filletPolyline(pts) {
    if (pts.length <= 2) return pts;
    // Keep fillet count compact (3 samples per corner) so typical routes stay <= CURVE_POINTS without lossy resampling.
    const out = [pts[0]];
    for (let i = 1; i + 1 < pts.length; ++i) {
      const p0 = pts[i - 1], p1 = pts[i], p2 = pts[i + 1];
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
    out.push(pts[pts.length - 1]);
    return out;
  }

  /** Nearest point on the perimeter of canonical rect `r` to point `p`. */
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

  /** Test if point (x, y) lies near the boundary of canonical rect r (for hysteresis validity). */
  function ptNearRect(p, r) {
    const tol = 0.03;
    return p[0] >= r.x - tol && p[0] <= r.x + r.w + tol && p[1] >= r.y - tol && p[1] <= r.y + r.h + tol;
  }

  const dt = opts.dt == null ? MORPH_MS : Math.max(0, opts.dt);
  const results = [];
  const nextKeys = state ? new Set() : null;

  for (let pi = 0; pi < rawPaths.length; ++pi) {
    const { req, verts } = rawPaths[pi];

    let sharedLen = 0, totalLen = 0;
    const basePts = [];
    const offsetPts = [];
    for (let i = 0; i < verts.length; ++i) {
      const vi = verts[i];
      const a = vi % NX, b = (vi - a) / NX;
      const x = X[a], y = Y[b];
      basePts.push([x, y]);

      let dx = 0, dy = 0, cntX = 0, cntY = 0;
      if (i > 0) {
        const pv = verts[i - 1], pa = pv % NX, pb = (pv - pa) / NX;
        if (pb === b) {
          const ei = b * (NX - 1) + Math.min(pa, a);
          const len = Math.abs(X[a] - X[pa]);
          totalLen += len;
          if ((hEdgeRoutes.get(ei)?.length || 0) > 1) sharedLen += len;
          const off = hLaneOff.get(ei + '|' + pi);
          if (off) { dy += off; ++cntY; }
        } else {
          const ei = Math.min(pb, b) * NX + a;
          const len = Math.abs(Y[b] - Y[pb]);
          totalLen += len;
          if ((vEdgeRoutes.get(ei)?.length || 0) > 1) sharedLen += len;
          const off = vLaneOff.get(ei + '|' + pi);
          if (off) { dx += off; ++cntX; }
        }
      }
      if (i + 1 < verts.length) {
        const nv = verts[i + 1], na = nv % NX, nb = (nv - na) / NX;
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
    if (bridged.length >= 1 && rFromBox) {
      const sPt = snapToRectBorder(bridged[0], rFromBox);
      if (Math.hypot(sPt[0] - bridged[0][0], sPt[1] - bridged[0][1]) > 1e-5 && !polylineHitsAny([sPt, bridged[0]])) {
        bridged.unshift(sPt);
      }
    }
    if (bridged.length >= 1 && rToBox) {
      const last = bridged[bridged.length - 1];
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
    if (state) {
      const key = req.dir + '|' + req.from + '|' + req.to;
      nextKeys.add(key);
      const prev = state.get(key);
      const rFrom = normBoxes.get(req.from), rTo = normBoxes.get(req.to);

      if (prev && prev.target.length === bestCanon.length) {
        const prevValid =
          ptNearRect(prev.target[0], rFrom) &&
          ptNearRect(prev.target[prev.target.length - 1], rTo) &&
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

    const screenPts = finalCanon.map(p => [canonToScreenX(p[0]), canonToScreenY(p[1])]);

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
      const st = state.get(key);
      return {
        meta: { from: r.from, to: r.to, id: r.id, dir: r.dir, n: r.n, kinds: r.kinds, against: r.against, under: r.under, width: r.width, trunk: r.trunk },
        canon: st ? st.cur : r.points.map(p => [(p[0] - bx0) * invS, (p[1] - by0) * invS]),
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

// Colorblind-safe, high-contrast palettes across all three grounds (paper, white, black).
const PALETTE = {
  paper: { bg: '#f4f3ee', ink: '#111111', in: '#005a9c', out: '#b54708', against: '#b42318' },
  white: { bg: '#ffffff', ink: '#111111', in: '#005a9c', out: '#b54708', against: '#b42318' },
  black: { bg: '#000000', ink: '#ffffff', in: '#6ec1ff', out: '#ffb067', against: '#ff6b6b' },
};

const defaultMeasure = (/** @type {string} */ t) => t.length * 0.58;

/**
 * Words-first summary for phones (390x844) and accessible/compact views (docs/ZUI.md, 10 & 13).
 * Replaces a side-by-side matrix when screen width has no room: "Uses 4, used by 9", at most 5 lines, rest counted.
 * @param {Links} links
 * @param {string | null} chosen
 * @param {{ drawn?: any, parentOf?: any, maxLines?: number, modules?: any[] }} [opts]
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
    const picked = [];
    let oi = 0, ii = 0;
    while (picked.length < maxLines && (oi < outArr.length || ii < inArr.length)) {
      if (oi < outArr.length && (ii >= inArr.length || outArr[oi].n >= inArr[ii].n)) picked.push(outArr[oi++]);
      else if (ii < inArr.length) picked.push(inArr[ii++]);
    }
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

/** Check if two axis-aligned rectangles overlap. */
function rectsHit(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/** Emit dashed or solid polyline segments using ONLY `op: 'rect'` (compatible with WebGL2 gl.js, Canvas, term.js, Metal). */
function emitPolylineOps(ops, pts, width, color, dashLen, gapLen, id) {
  let carry = 0;
  let drawing = true;
  const period = dashLen + gapLen;
  const r = width * 0.5;

  const pushDotOrBar = (x0, y0, x1, y1) => {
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
    const ax = pts[i][0], ay = pts[i][1], bx = pts[i + 1][0], by = pts[i + 1][1];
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
  if (pts.length >= 2) {
    const end = pts[pts.length - 1];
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
 * @param {Array<{ id: string, name?: string, kind?: string, x: number, y: number, w: number, h: number, depth?: number, near?: boolean, head?: number, size?: number }>} shown
 * @param {{ w: number, h: number }} win
 * @param {Links | null} links
 * @param {{ chosen?: string | null, mode?: 'auto' | 'chosen' | 'between', view?: View | null, measure?: (text: string, weight: number) => number, ground?: 'paper' | 'white' | 'black', unit?: number, top?: number, bottom?: number, list?: Op[], parentOf?: any, state?: Map<string, any>, dt?: number, still?: boolean }} [options]
 * @returns {Op[]}
 */
function over(shown, win, links, options = {}) {
  if (!links || !Array.isArray(shown) || !shown.length || !win || win.w <= 0 || win.h <= 0) return [];
  const u = clamp(options.unit || 1, 1, 4);
  const pal = PALETTE[options.ground || 'paper'] || PALETTE.paper;
  const measure = options.measure || defaultMeasure;
  const top = options.top || 0;
  const bottom = options.bottom || 0;
  const phone = win.w < PHONE_WIDTH;
  const textSize = Math.max(11, Math.round(12 * u)); // never under 11 px

  /** @type {Map<string, any>} */
  const byId = new Map();
  /** @type {Rect[]} */
  const nameRects = [];
  const pad = 4 * u;

  // Collect drawn box rectangles and every name/heading rectangle to protect.
  for (let i = 0; i < shown.length; ++i) {
    const s = shown[i];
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
    for (let i = 0; i < options.list.length; ++i) {
      const q = options.list[i];
      if (!q || q.op !== 'text') continue;
      const w = measure(q.text, q.weight) * q.size;
      nameRects.push({ x: q.x - pad, y: q.y - q.size - pad, w: w + 2 * pad, h: 1.35 * q.size + 2 * pad });
    }
  }

  const chosen = options.chosen && byId.has(options.chosen) ? options.chosen : null;
  const useChosen = options.mode === 'chosen' ? !!chosen : (options.mode === 'between' ? false : !!chosen);

  /** @type {any[]} */
  let toRoute = [];
  let headline = '';

  if (useChosen && chosen) {
    const rolled = roll(links, byId, chosen, { parentOf: options.parentOf, limit: DEFAULT_LIMIT });
    const outArr = rolled.filter(x => x.dir === 'out');
    const inArr = rolled.filter(x => x.dir === 'in');
    if (phone) {
      let oi = 0, ii = 0;
      while (toRoute.length < PHONE_LINES && (oi < outArr.length || ii < inArr.length)) {
        if (oi < outArr.length && (ii >= inArr.length || outArr[oi].n >= inArr[ii].n)) toRoute.push(outArr[oi++]);
        else if (ii < inArr.length) toRoute.push(inArr[ii++]);
      }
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
    chosen: useChosen ? chosen : undefined,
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
  for (let i = 0; i < routed.length; ++i) {
    const rt = routed[i];
    const color = rt.against ? pal.against : rt.dir === 'in' ? pal.in : pal.out;
    const stroke = (rt.against ? Math.max(3, rt.width) : rt.width) * Math.min(u, 2);
    const dashLen = rt.against ? 0 : rt.dir === 'in' ? 6 * u : 14 * u;
    const gapLen = rt.against ? 0 : rt.dir === 'in' ? 4 * u : 3 * u;
    emitPolylineOps(ops, rt.points, stroke, color, dashLen, gapLen, `link:${rt.from}->${rt.to}`);
  }

  // Helper: place a pill (`rect` border + `rect` backing + `text` >= 11 px) ONLY where it overlaps ZERO name rects.
  function placePill(text, candidates, accentColor, id) {
    const tw = Math.ceil(measure(text, 600) * textSize);
    const pw = tw + 16 * u;
    const ph = Math.ceil(textSize * 1.65);
    const minY = top + 2 * u;
    const maxY = win.h - bottom - ph - 2 * u;
    const maxX = win.w - pw - 2 * u;
    for (let i = 0; i < candidates.length; ++i) {
      const cx = clamp(candidates[i][0], 2 * u, Math.max(2 * u, maxX));
      const cy = clamp(candidates[i][1], minY, Math.max(minY, maxY));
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
    const cands = [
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
  for (let i = 0; i < routed.length; ++i) {
    const rt = routed[i];
    if (!(rt.under > 0 || rt.n > 1)) continue;
    const label = rt.under > 0 ? String(rt.under) : String(rt.n);
    const end = rt.points[rt.points.length - 1];
    const mid = rt.points[rt.points.length >> 1];
    const accent = rt.against ? pal.against : rt.dir === 'in' ? pal.in : pal.out;
    const ph = Math.ceil(textSize * 1.65);
    const tw = Math.ceil(measure(label, 600) * textSize) + 16 * u;
    const cands = [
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

const api = {
  LIMIT: DEFAULT_LIMIT,
  PER_MODULE: DEFAULT_PER_MODULE,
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
if (typeof module !== 'undefined' && module.exports) module.exports = api;
/** @type {any} */ (root).S88AtlasLinks = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
