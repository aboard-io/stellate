// @ts-check
// CONNECTIONS FOR THE ZOOMABLE INTERFACE (docs/ZUI.md, 10; docs/ZUI-LINKS.md).
// Pure math and graph algorithms, no DOM, no page, deterministic for identical inputs:
//   roll(links, idsNowDrawn, chosen, opts?) -> Joined[] (<= 12 each way, rest counted)
//   between(links, modules, opts?)          -> above-expected & anti-layer links, Tarjan cycles, layers
//   matrix(links, modules, opts?)           -> cycle-blocked order maximizing below-diagonal weight
//   route(joined, rects, win, opts?)        -> border-following, bundled, name-avoiding, scale-covariant paths
// MIT
(function (root) {
'use strict';

/** @typedef {import('./index').Links} Links */
/** @typedef {import('./index').Joined} Joined */
/** @typedef {import('./index').Rect} Rect */

const DEFAULT_LIMIT = 12;
const DEFAULT_PER_MODULE = 2;

// Cache per-Links adjacency lists so repeated per-frame roll() calls stay O(degree) on 100k-link graphs.
const adjCache = new WeakMap();

/** Build or reuse CSR-like adjacency index for a Links object. @param {Links} links */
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

  // Lazy lookup from relative directory suffix to drawn `d:<prod>/<dir>` folder ids when no explicit parentOf is passed.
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
    // Symbol -> enclosing file (`s:path#sym` -> `f:path`)
    if (id.startsWith('s:')) {
      const h = id.indexOf('#');
      if (h > 2) return 'f:' + id.slice(2, h);
    }
    // File -> matching drawn `d:<prod>/<dir>` folder when unambiguous, else strip path segments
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
    // Folder `d:<prod>/a/b` -> `d:<prod>/a` -> `p:<prod>`
    if (id.startsWith('d:')) {
      const rest = id.slice(2);
      const sl = rest.lastIndexOf('/');
      if (sl > 0) {
        const up = rest.slice(0, sl);
        return up.includes('/') ? 'd:' + up : 'p:' + up;
      }
    }
    // Generic slash-delimited hierarchy (`a/b/c` -> `a/b` -> `a`)
    const sl = id.lastIndexOf('/');
    if (sl > 0 && !id.startsWith('f:') && !id.startsWith('s:') && !id.startsWith('d:')) {
      return id.slice(0, sl);
    }
    return null;
  };
}

/**
 * Roll up links for `chosen` to what is currently drawn on screen (`idsNowDrawn`),
 * keeping at most 12 heaviest each way ('in' and 'out') and counting the rest in `.more`.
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

  // Ancestors of `chosen` (including `chosen` itself) so external ends never roll up onto `chosen`'s own container.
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

  /** Map an arbitrary node id to its nearest drawn ancestor outside `chosenAnc` (or null if off-map). */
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

  const inMap = new Map();  // targetId -> { n, kinds: Set, ends: Set }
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

  // Determine whether `chosen` is a leaf node in `links` or a container holding descendant nodes in `links`.
  const chosenIdx = adj.idToIdx.get(chosen);
  const chosenIsFileWithSymbols = chosen.startsWith('f:') && adj.hasSymbols;
  const chosenIsExplicitContainer = chosenIdx === undefined || chosen.startsWith('p:') || chosen.startsWith('d:') || chosen.startsWith('g:') || chosen === 'system' || chosenIsFileWithSymbols;

  if (!chosenIsExplicitContainer && chosenIdx !== undefined && !opts.parentOf) {
    // O(degree(chosen)) fast path: only inspect incident edges of `chosenIdx`.
    for (let p = adj.outOff[chosenIdx]; p < adj.outOff[chosenIdx + 1]; ++p) {
      const e = adj.outEdges[p];
      addSide(outMap, links.ids[links.to[e]], links.n[e] || 1, links.kinds[links.kind[e]] || '');
    }
    for (let p = adj.inOff[chosenIdx]; p < adj.inOff[chosenIdx + 1]; ++p) {
      const e = adj.inEdges[p];
      addSide(inMap, links.ids[links.from[e]], links.n[e] || 1, links.kinds[links.kind[e]] || '');
    }
  } else {
    // Check which nodes in `links.ids` belong to `chosen`'s subtree.
    const V = links.ids.length;
    const inChosen = new Uint8Array(V);
    let anyInChosen = 0;
    const symPrefix = chosen.startsWith('f:') ? 's:' + chosen.slice(2) + '#' : '';

    if (chosenIdx !== undefined) { inChosen[chosenIdx] = 1; ++anyInChosen; }

    // If `chosen` is a container or parentOf is supplied, check ancestors of nodes in `links.ids`.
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
          ++anyInChosen;
        }
      }
    } else if (symPrefix) {
      for (let i = 0; i < V; ++i) {
        if (links.ids[i].startsWith(symPrefix)) {
          inChosen[i] = 1;
          ++anyInChosen;
        }
      }
    }

    if (anyInChosen === 1 && chosenIdx !== undefined) {
      // Only `chosen` itself matched: use O(degree) CSR fast path!
      for (let p = adj.outOff[chosenIdx]; p < adj.outOff[chosenIdx + 1]; ++p) {
        const e = adj.outEdges[p];
        addSide(outMap, links.ids[links.to[e]], links.n[e] || 1, links.kinds[links.kind[e]] || '');
      }
      for (let p = adj.inOff[chosenIdx]; p < adj.inOff[chosenIdx + 1]; ++p) {
        const e = adj.inEdges[p];
        addSide(inMap, links.ids[links.from[e]], links.n[e] || 1, links.kinds[links.kind[e]] || '');
      }
    } else if (anyInChosen > 0) {
      const E = links.from.length;
      for (let e = 0; e < E; ++e) {
        const u = links.from[e], v = links.to[e];
        if (u < 0 || u >= V || v < 0 || v >= V || u === v) continue;
        const uIn = inChosen[u], vIn = inChosen[v];
        if (uIn === vIn) continue; // both outside or both internal to `chosen`
        const w = links.n[e] || 1;
        const k = links.kinds[links.kind[e]] || '';
        if (uIn) addSide(outMap, links.ids[v], w, k);
        else addSide(inMap, links.ids[u], w, k);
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
// TARJAN SCC, LAYERING, AND FEEDBACK-ARC ORDERING (shared by between & matrix)
// =========================================================================

/**
 * Aggregate a Links graph onto a set of modules, then run iterative Tarjan SCC,
 * longest-path layering from foundation sinks, and cycle-block ordering maximizing
 * below-diagonal weight (`row > col`).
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

  // Deterministic initial index by id.
  modIds.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const M = modIds.length;
  const modIdx = new Map();
  for (let i = 0; i < M; ++i) modIdx.set(modIds[i], i);

  // Map arbitrary node id -> module index (supports both pre-aggregated module Links and fine-grained Links).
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

  // Aggregate directed module-to-module edges: pairKey = u * M + v (using Map for arbitrary M up to 40k).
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

  // Build deterministic sorted neighbor lists for Tarjan.
  /** @type {number[][]} */
  const adj = new Array(M);
  for (let u = 0; u < M; ++u) {
    adj[u] = [...outMaps[u].keys()].sort((a, b) => a - b);
  }

  // Iterative Tarjan's Strongly Connected Components (O(M + E), stack-safe at any size).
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

  // Condensation DAG: edge C -> D means C uses D (D is a dependency/foundation of C).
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

  // Compute longest-path layer from sinks (layer 0 = depends on nothing; layer k = 1 + max layer of dependencies).
  // Note: Tarjan emits SCCs in reverse topological order (sinks FIRST!), so iterating c = 0..C-1 visits dependencies before dependents.
  const compLayer = new Int32Array(C);
  for (let c = 0; c < C; ++c) {
    let best = 0;
    for (const dep of dagOut[c]) {
      const l = compLayer[dep] + 1;
      if (l > best) best = l;
    }
    compLayer[c] = best;
  }

  // Kahn's topological sort of SCCs from sinks (foundations, out-degree 0) to top consumers,
  // with deterministic priority: lowest layer first, highest incoming weight (core foundations) first, then smallest id.
  const remDeps = new Int32Array(C);
  for (let c = 0; c < C; ++c) remDeps[c] = dagOut[c].size;
  const ready = [];
  for (let c = 0; c < C; ++c) if (remDeps[c] === 0) ready.push(c);

  const cmpComp = (a, b) =>
    compLayer[a] - compLayer[b] ||
    compInW[b] - compInW[a] ||
    compOutW[a] - compOutW[b] ||
    (modIds[sccs[a][0]] < modIds[sccs[b][0]] ? -1 : 1);

  /** @type {number[]} */
  const compOrder = [];
  while (ready.length) {
    ready.sort(cmpComp);
    const c = ready.shift();
    compOrder.push(c);
    for (const consumer of dagIn[c]) {
      if (--remDeps[consumer] === 0) ready.push(consumer);
    }
  }

  /**
   * Order vertices inside a single cycle SCC so as much weight as possible sits below the diagonal
   * (i.e. for edge u -> v, pos[u] > pos[v]).
   * Exact Held-Karp DP for k <= 10; Eades-Lin-Smyth greedy + local insertion search for k > 10.
   */
  function orderCycle(comp) {
    const k = comp.length;
    if (k <= 1) return comp;
    // Build k x k local weight matrix W[a][b] = weight(comp[a] -> comp[b])
    const localIdx = new Map();
    for (let i = 0; i < k; ++i) localIdx.set(comp[i], i);
    const W = new Float64Array(k * k);
    for (let i = 0; i < k; ++i) {
      for (const [v, rec] of outMaps[comp[i]]) {
        const j = localIdx.get(v);
        if (j !== undefined && j !== i) W[i * k + j] = rec.n;
      }
    }

    if (k <= 10) {
      // Bitmask DP: dp[mask] = maximum below-diagonal weight achievable by placing `mask` first.
      // When placing vertex `x` next after `mask`, every edge `x -> y` with `y in mask` lands below the diagonal (pos[x] > pos[y])!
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
          // Strict `>` preserves lexicographic tie-breaking since x is iterated 0..k-1.
          if (cand > dp[nmask]) {
            dp[nmask] = cand;
            prev[nmask] = x;
          }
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

    // Greedy FAS (Eades-Lin-Smyth): place net-sinks (high in - out) early (foundations), net-sources late (consumers).
    const active = new Uint8Array(k).fill(1);
    const inW = new Float64Array(k);
    const outW = new Float64Array(k);
    for (let i = 0; i < k; ++i) {
      for (let j = 0; j < k; ++j) {
        const w = W[i * k + j];
        if (w) { outW[i] += w; inW[j] += w; }
      }
    }
    const left = [];
    const right = [];
    let rem = k;
    const removeNode = x => {
      active[x] = 0;
      --rem;
      for (let y = 0; y < k; ++y) {
        if (!active[y]) continue;
        outW[y] -= W[y * k + x];
        inW[y] -= W[x * k + y];
      }
    };
    while (rem > 0) {
      let progressed = false;
      for (let i = 0; i < k; ++i) {
        if (active[i] && outW[i] <= 0) { left.push(i); removeNode(i); progressed = true; }
      }
      for (let i = 0; i < k; ++i) {
        if (active[i] && inW[i] <= 0) { right.push(i); removeNode(i); progressed = true; }
      }
      if (progressed || rem === 0) continue;
      let best = -1, bestDiff = -Infinity;
      for (let i = 0; i < k; ++i) {
        if (!active[i]) continue;
        const diff = inW[i] - outW[i];
        if (diff > bestDiff) { bestDiff = diff; best = i; }
      }
      left.push(best);
      removeNode(best);
    }
    right.reverse();
    const perm = [...left, ...right];

    // Adjacent-swap local improvement pass (bounded iterations for speed).
    for (let pass = 0; pass < 8; ++pass) {
      let improved = false;
      for (let i = 0; i + 1 < k; ++i) {
        const a = perm[i], b = perm[i + 1];
        // Currently b is after a, so edge b -> a is below diagonal, a -> b is above.
        // Swapping helps iff W[a -> b] > W[b -> a].
        if (W[a * k + b] > W[b * k + a]) {
          perm[i] = b; perm[i + 1] = a;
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

  // Module size for independence null model: explicit size if given, else total link degree, fallback 1.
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
      const against = row < col; // goes against the layering (above diagonal in matrix)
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
        // Excess information (Poisson G-statistic): favors links that are both surprising and substantial.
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
// ROUTE: BORDER-FOLLOWING, BUNDLED, NAME-AVOIDING, SIMILARITY-INVARIANT PATHS
// Full mathematical specification in docs/ZUI-LINKS.md.
// =========================================================================

/** Exact segment-vs-AABB intersection test (closed box expanded by eps). */
function segHitsRect(ax, ay, bx, by, r, eps) {
  const rx0 = r.x - eps, ry0 = r.y - eps, rx1 = r.x + r.w + eps, ry1 = r.y + r.h + eps;
  if (Math.max(ax, bx) < rx0 || Math.min(ax, bx) > rx1 || Math.max(ay, by) < ry0 || Math.min(ay, by) > ry1) return false;
  // Liang-Barsky slab intersection in [0, 1]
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
    // Check if any triangle edge hits rect, or any rect corner is inside triangle (for tiny rects).
    if (segHitsRect(ax, ay, qx, qy, r, eps) || segHitsRect(qx, qy, bx, by, r, eps) || segHitsRect(bx, by, ax, ay, r, eps)) {
      return true;
    }
    // Barycentric test for rect center inside triangle
    const cx = r.x + r.w * 0.5, cy = r.y + r.h * 0.5;
    const s1 = (qx - ax) * (cy - ay) - (qy - ay) * (cx - ax);
    const s2 = (bx - qx) * (cy - qy) - (by - qy) * (cx - qx);
    const s3 = (ax - bx) * (cy - by) - (ay - by) * (cx - bx);
    if ((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0)) return true;
  }
  return false;
}

/** Check if point (x, y) is inside rect r expanded by eps. */
function ptInRect(x, y, r, eps) {
  return x >= r.x - eps && x <= r.x + r.w + eps && y >= r.y - eps && y <= r.y + r.h + eps;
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

/** Min-heap keyed by Float64 distance for fast Dijkstra on the border grid. */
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
        if (val[p] <= v) break;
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
        if (r < size && val[r] < val[c]) c = r;
        if (lastV <= val[c]) break;
        key[i] = key[c]; val[i] = val[c];
        i = c;
      }
      if (size > 0) { key[i] = lastK; val[i] = lastV; }
      return [topK, topV];
    },
  };
}

/**
 * Route connections along borders between boxes, bundled where they share a corridor,
 * crossing zero name rectangles, deterministic and similarity-invariant under view pan & zoom.
 *
 * Supports both:
 * - Star mode (`roll()` output `Joined[]`, with `opts.chosen` or `joined.chosen`)
 * - Pair mode (`between()` output `{ from, to, n, against?, kinds? }[]`)
 *
 * @param {any[]} joined
 * @param {Map<string, Rect> | Record<string, Rect> | Array<Rect & { id: string, nameRect?: Rect }>} rects
 * @param {{ w: number, h: number }} win
 * @param {{ chosen?: string, names?: any, bundle?: number, turnPenalty?: number }} [opts]
 */
function route(joined, rects, win, opts = {}) {
  if (!Array.isArray(joined) || joined.length === 0) return [];
  const rectMap = normalizeRectsInput(rects);
  if (rectMap.size === 0) return [];

  const chosen = opts.chosen || /** @type {any} */ (joined).chosen || '';
  const bundleFactor = opts.bundle == null ? 0.45 : Math.max(0.1, Math.min(1, opts.bundle));
  const turnPenalty = opts.turnPenalty == null ? 0.025 : Math.max(0, opts.turnPenalty);

  // 1. Normalize requests to directed endpoint pairs (from -> to) with valid screen rects.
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
      origIdx: i,
      from,
      to,
      id,
      dir,
      n: Number.isFinite(it.n) ? it.n : 1,
      kinds: Array.isArray(it.kinds) ? it.kinds : [],
      against: !!it.against,
      under: it.under || 0,
    });
  }
  if (!reqs.length) return [];

  // Deterministic processing order: heaviest first establishes trunks; tie-break by dir, from, to.
  reqs.sort((a, b) =>
    (a.dir < b.dir ? -1 : a.dir > b.dir ? 1 : 0) ||
    b.n - a.n ||
    (a.from < b.from ? -1 : a.from > b.from ? 1 : 0) ||
    (a.to < b.to ? -1 : a.to > b.to ? 1 : 0)
  );

  // 2. Canonical similarity-invariant coordinate frame anchored strictly to endpoint bounding box B.
  //    Under any view pan + zoom (rects' = alpha * rects + t), every canonical coordinate is identical,
  //    guaranteeing identical topology and exact 1.0x displacement ratio (strictly <= 3x).
  let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
  const endpointIds = new Set();
  for (let i = 0; i < reqs.length; ++i) {
    endpointIds.add(reqs[i].from);
    endpointIds.add(reqs[i].to);
  }
  for (const id of endpointIds) {
    const r = rectMap.get(id);
    if (r.x < bx0) bx0 = r.x;
    if (r.y < by0) by0 = r.y;
    if (r.x + r.w > bx1) bx1 = r.x + r.w;
    if (r.y + r.h > by1) by1 = r.y + r.h;
  }
  const S = Math.max(bx1 - bx0, by1 - by0, 1e-9);
  const invS = 1 / S;
  const toNormRect = r => ({ x: (r.x - bx0) * invS, y: (r.y - by0) * invS, w: r.w * invS, h: r.h * invS });
  const toScreenX = ux => bx0 + ux * S;
  const toScreenY = uy => by0 + uy * S;

  // Canonical boxes within [-0.4, 1.4]^2, excluding giant ancestor containers that strictly wrap [0, 1]^2.
  const normBoxes = new Map();
  const boxList = [];
  for (const [id, r] of rectMap) {
    const nr = toNormRect(r);
    const isEndpoint = endpointIds.has(id);
    if (!isEndpoint) {
      if (nr.x + nr.w < -0.4 || nr.x > 1.4 || nr.y + nr.h < -0.4 || nr.y > 1.4) continue;
      // Skip enclosing ancestor frames that strictly contain the entire endpoint span.
      if (nr.x < -0.02 && nr.y < -0.02 && nr.x + nr.w > 1.02 && nr.y + nr.h > 1.02) continue;
    }
    normBoxes.set(id, nr);
    boxList.push({ id, r: nr, isEndpoint });
  }

  // Forbidden name rectangles in canonical coordinates.
  const explicitRaw = extractExplicitNames(rectMap, opts.names);
  /** @type {Rect[]} */
  const names = [];
  if (explicitRaw.length > 0) {
    for (let i = 0; i < explicitRaw.length; ++i) {
      const nr = toNormRect(explicitRaw[i]);
      if (nr.x + nr.w < -0.6 || nr.x > 1.6 || nr.y + nr.h < -0.6 || nr.y > 1.6) continue;
      names.push(nr);
    }
  } else {
    // Default protected name regions matching scene.js:
    // - Open container holding children in boxList: protect its top heading band `min(0.12 h, 0.08 w)`.
    // - Leaf / far box: protect its interior face `[x + 0.06 w, y + 0.06 h, 0.88 w, 0.88 h]`.
    for (let i = 0; i < boxList.length; ++i) {
      const a = boxList[i].r;
      let hasChild = false;
      for (let j = 0; j < boxList.length; ++j) {
        if (i === j) continue;
        const b = boxList[j].r;
        if (b.x >= a.x - 1e-6 && b.y >= a.y - 1e-6 && b.x + b.w <= a.x + a.w + 1e-6 && b.y + b.h <= a.y + a.h + 1e-6 && b.w * b.h < a.w * a.h * 0.99) {
          hasChild = true;
          break;
        }
      }
      if (hasChild) {
        const hh = Math.min(0.12 * a.h, 0.08 * a.w);
        if (hh > 1e-6) names.push({ x: a.x, y: a.y, w: a.w, h: hh });
      } else {
        const mx = 0.06 * a.w, my = 0.06 * a.h;
        if (a.w > 2 * mx && a.h > 2 * my) {
          names.push({ x: a.x + mx, y: a.y + my, w: a.w - 2 * mx, h: a.h - 2 * my });
        }
      }
    }
  }

  // 3. Build similarity-invariant orthogonal border corridor grid (X, Y).
  //    Clearance `eta` keeps every name-guard line strictly outside its name rectangle.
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

  /** Build sorted, safely gutter-merged coordinate axis from boxes + name guards + outer frame. */
  function buildAxis(isX) {
    const raw = [isX ? ux0 - 4 * ETA : uy0 - 4 * ETA, isX ? ux1 + 4 * ETA : uy1 + 4 * ETA];
    // Name guard lines (always kept so every obstacle can be routed around tightly without crossing)
    const nameEdges = [];
    for (let i = 0; i < names.length; ++i) {
      const r = names[i];
      const a = isX ? r.x : r.y;
      const b = isX ? r.x + r.w : r.y + r.h;
      nameEdges.push(a, b);
      raw.push(a - ETA, b + ETA);
    }
    // Box borders (all endpoints, plus non-endpoint boxes capped so very dense screens stay < 4 ms)
    const maxExtraBoxes = 48;
    let extra = 0;
    for (let i = 0; i < boxList.length; ++i) {
      if (!boxList[i].isEndpoint && extra >= maxExtraBoxes) continue;
      if (!boxList[i].isEndpoint) ++extra;
      const r = boxList[i].r;
      raw.push(isX ? r.x : r.y, isX ? r.x + r.w : r.y + r.h);
    }
    raw.sort((a, b) => a - b);

    // Deduplicate near-identical coordinates, then merge adjacent sibling borders into their gutter centerline
    // ONLY when no name boundary lies between them (so a merged line never enters any name rect).
    const dedup = [];
    for (let i = 0; i < raw.length; ++i) {
      if (!dedup.length || raw[i] - dedup[dedup.length - 1] > 1e-5) dedup.push(raw[i]);
    }
    nameEdges.sort((a, b) => a - b);

    const hasNameEdgeBetween = (lo, hi) => {
      // Binary search for any name edge in [lo - 0.5*ETA, hi + 0.5*ETA]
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
        out[out.length - 1] = 0.5 * (prev + cur);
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

  // 4. Precompute blocked grid edges (strictly zero intersection with any name rect) and border-preference weights.
  //    Horizontal edge (a, b) connects (a, b) <-> (a + 1, b); index = b * (NX - 1) + a.
  //    Vertical edge (a, b) connects (a, b) <-> (a, b + 1); index = b * NX + a.
  const hBlocked = new Uint8Array(NY * Math.max(0, NX - 1));
  const vBlocked = new Uint8Array(Math.max(0, NY - 1) * NX);
  const hBaseCost = new Float64Array(hBlocked.length);
  const vBaseCost = new Float64Array(vBlocked.length);

  // Mark blocked segments by iterating over name rects (O(|N| * local span), very fast).
  for (let i = 0; i < names.length; ++i) {
    const r = names[i];
    const rx0 = r.x - EPS, rx1 = r.x + r.w + EPS, ry0 = r.y - EPS, ry1 = r.y + r.h + EPS;
    // Horizontal segments whose Y[b] lies in [ry0, ry1] and X span overlaps [rx0, rx1]
    for (let b = 0; b < NY; ++b) {
      if (Y[b] < ry0 || Y[b] > ry1) continue;
      const row = b * (NX - 1);
      for (let a = 0; a < NX - 1; ++a) {
        if (X[a + 1] >= rx0 && X[a] <= rx1) hBlocked[row + a] = 1;
      }
    }
    // Vertical segments whose X[a] lies in [rx0, rx1] and Y span overlaps [ry0, ry1]
    for (let a = 0; a < NX; ++a) {
      if (X[a] < rx0 || X[a] > rx1) continue;
      for (let b = 0; b < NY - 1; ++b) {
        if (Y[b + 1] >= ry0 && Y[b] <= ry1) vBlocked[b * NX + a] = 1;
      }
    }
  }

  // Interior-of-box penalty: corridors along borders cost 1.0 * length; cutting across an unblocked box interior costs 3.5 * length.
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

  // Mark free grid vertices (not inside any name rect and incident to at least one unblocked edge).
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

  /** Collect free perimeter ports of canonical rect `r`, with directional preference toward `partner`. */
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
        // Must sit near one of the 4 sides (not deep in the middle)
        const dL = Math.abs(px - r.x), dR = Math.abs(px - (r.x + r.w));
        const dT = Math.abs(py - r.y), dB = Math.abs(py - (r.y + r.h));
        const dEdge = Math.min(dL, dR, dT, dB);
        if (dEdge > tol) continue;
        // Outward normal from box center for smooth facing preference (dimensionless, similarity-invariant)
        const nx = px - cx, ny = py - cy;
        const nlen = Math.hypot(nx, ny) || 1;
        const align = (nx * ux + ny * uy) / nlen;
        // Distance to box boundary (prefer tight attachment) + facing bonus
        const cost = dEdge + 0.012 * (1 - align);
        ports.push({ vi, cost });
      }
    }
    if (ports.length) return ports;

    // Fallback (only if box perimeter is completely covered by overlapping names in a degenerate layout):
    // pick the 4 nearest free grid vertices to the box boundary.
    let best = [];
    for (let b = 0; b < NY; ++b) {
      const py = Y[b];
      const dy = py < r.y ? r.y - py : py > r.y + r.h ? py - (r.y + r.h) : 0;
      for (let a = 0; a < NX; ++a) {
        const vi = b * NX + a;
        if (!vFree[vi]) continue;
        const px = X[a];
        const dx = px < r.x ? r.x - px : px > r.x + r.w ? px - (r.x + r.w) : 0;
        const d = Math.hypot(dx, dy);
        if (best.length < 4 || d < best[best.length - 1].cost) {
          best.push({ vi, cost: d });
          best.sort((p, q) => p.cost - q.cost);
          if (best.length > 4) best.length = 4;
        }
      }
    }
    return best;
  }

  // 5. Sequential bundled Dijkstra on the 2-orientation state space (state = vi * 2 + orient).
  //    Shared corridor edges used by prior routes of the same direction receive `bundleFactor` discount,
  //    gathering routes onto common border trunks before fanning out to their targets.
  const NS = NV * 2;
  const dist = new Float64Array(NS);
  const parentState = new Int32Array(NS);
  const targetMask = new Uint8Array(NV);
  const targetBias = new Float64Array(NV);

  // Track edge usage per direction ('out' = 0, 'in' = 1) for bundling and later parallel lane offsets.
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
    for (let i = 0; i < dstPorts.length; ++i) {
      const p = dstPorts[i];
      targetMask[p.vi] = 1;
      targetBias[p.vi] = p.cost;
    }

    const heap = makeMinHeap(NS * 2 + 16);
    for (let i = 0; i < srcPorts.length; ++i) {
      const p = srcPorts[i];
      const s0 = p.vi * 2, s1 = s0 + 1;
      if (p.cost < dist[s0]) { dist[s0] = p.cost; heap.push(s0, p.cost); }
      if (p.cost < dist[s1]) { dist[s1] = p.cost; heap.push(s1, p.cost); }
    }

    let bestGoalState = -1;
    let bestGoalTotal = Infinity;

    while (heap.size > 0) {
      const [st, d] = heap.pop();
      if (d > dist[st]) continue;
      if (d >= bestGoalTotal) break;
      const vi = st >> 1;
      const orient = st & 1; // 0 = horizontal, 1 = vertical
      if (targetMask[vi]) {
        const tot = d + targetBias[vi];
        if (tot < bestGoalTotal) { bestGoalTotal = tot; bestGoalState = st; }
      }
      const a = vi % NX;
      const b = (vi - a) / NX;

      // Horizontal neighbors (orient 0)
      const hRow = b * (NX - 1);
      if (a > 0) {
        const ei = hRow + (a - 1);
        if (!hBlocked[ei]) {
          const nst = (vi - 1) * 2;
          const step = hBaseCost[ei] * (hUsed[ei] ? bundleFactor : 1.0) + (orient === 1 ? turnPenalty : 0);
          const nd = d + step;
          if (nd < dist[nst]) { dist[nst] = nd; parentState[nst] = st; heap.push(nst, nd); }
        }
      }
      if (a + 1 < NX) {
        const ei = hRow + a;
        if (!hBlocked[ei]) {
          const nst = (vi + 1) * 2;
          const step = hBaseCost[ei] * (hUsed[ei] ? bundleFactor : 1.0) + (orient === 1 ? turnPenalty : 0);
          const nd = d + step;
          if (nd < dist[nst]) { dist[nst] = nd; parentState[nst] = st; heap.push(nst, nd); }
        }
      }
      // Vertical neighbors (orient 1)
      if (b > 0) {
        const ei = (b - 1) * NX + a;
        if (!vBlocked[ei]) {
          const nst = (vi - NX) * 2 + 1;
          const step = vBaseCost[ei] * (vUsed[ei] ? bundleFactor : 1.0) + (orient === 0 ? turnPenalty : 0);
          const nd = d + step;
          if (nd < dist[nst]) { dist[nst] = nd; parentState[nst] = st; heap.push(nst, nd); }
        }
      }
      if (b + 1 < NY) {
        const ei = b * NX + a;
        if (!vBlocked[ei]) {
          const nst = (vi + NX) * 2 + 1;
          const step = vBaseCost[ei] * (vUsed[ei] ? bundleFactor : 1.0) + (orient === 0 ? turnPenalty : 0);
          const nd = d + step;
          if (nd < dist[nst]) { dist[nst] = nd; parentState[nst] = st; heap.push(nst, nd); }
        }
      }
    }

    if (bestGoalState < 0) continue;

    // Reconstruct vertex chain from source port to destination port.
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

  // 6. Compute safe perpendicular lane offsets for shared trunks + safe filleted corners.
  const hEdgeRoutes = new Map(); // ei -> route indices using it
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

  /** Compute safe perpendicular offset range [-cNeg, +cPos] for horizontal grid edge `ei`. */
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

  /** Compute safe perpendicular offset range [-cNeg, +cPos] for vertical grid edge `ei`. */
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

  const hLaneOff = new Map(); // `${ei}|${pi}` -> dy
  for (const [ei, list] of hEdgeRoutes) {
    if (list.length <= 1) continue;
    const [cNeg, cPos] = hClearance(ei);
    const lim = Math.min(cNeg, cPos) * 0.4;
    if (lim <= 1e-6) continue;
    const step = Math.min(0.0022, (2 * lim) / Math.max(1, list.length - 1));
    const mid = (list.length - 1) * 0.5;
    for (let k = 0; k < list.length; ++k) hLaneOff.set(ei + '|' + list[k], (k - mid) * step);
  }
  const vLaneOff = new Map(); // `${ei}|${pi}` -> dx
  for (const [ei, list] of vEdgeRoutes) {
    if (list.length <= 1) continue;
    const [cNeg, cPos] = vClearance(ei);
    const lim = Math.min(cNeg, cPos) * 0.4;
    if (lim <= 1e-6) continue;
    const step = Math.min(0.0022, (2 * lim) / Math.max(1, list.length - 1));
    const mid = (list.length - 1) * 0.5;
    for (let k = 0; k < list.length; ++k) vLaneOff.set(ei + '|' + list[k], (k - mid) * step);
  }

  /** Check whether an entire canonical polyline hits any name rect. */
  function polylineHitsAny(pts) {
    for (let i = 0; i + 1 < pts.length; ++i) {
      const a = pts[i], b = pts[i + 1];
      for (let j = 0; j < names.length; ++j) {
        if (segHitsRect(a[0], a[1], b[0], b[1], names[j], EPS * 0.5)) return true;
      }
    }
    return false;
  }

  /** Remove collinear interior points from a canonical polyline. */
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

  /** Round sharp corners with safe quadratic Bezier fillets (never crossing any name rect). */
  function filletPolyline(pts) {
    if (pts.length <= 2) return pts;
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
          // Sample quadratic Bezier (A, P1, B) at t = 0, 0.25, 0.5, 0.75, 1.0 (convex hull guaranteed safe).
          for (let s = 0; s <= 4; ++s) {
            const t = s * 0.25, mt = 1 - t;
            const qx = mt * mt * ax + 2 * mt * t * p1[0] + t * t * bx;
            const qy = mt * mt * ay + 2 * mt * t * p1[1] + t * t * by;
            out.push([qx, qy]);
          }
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

  const results = [];
  for (let pi = 0; pi < rawPaths.length; ++pi) {
    const { req, verts } = rawPaths[pi];

    // Compute bundling metric (fraction of grid-path length shared with at least one other route).
    let sharedLen = 0, totalLen = 0;
    const basePts = [];
    const offsetPts = [];
    for (let i = 0; i < verts.length; ++i) {
      const vi = verts[i];
      const a = vi % NX, b = (vi - a) / NX;
      const x = X[a], y = Y[b];
      basePts.push([x, y]);

      // Average perpendicular lane offset from incident segments of this route.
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

    // Use lane-separated polyline only when verified 100% disjoint from all name rects; otherwise keep base corridor.
    const chosenPts = !polylineHitsAny(offsetPts) ? offsetPts : basePts;
    const clean = filletPolyline(simplifyCollinear(chosenPts));
    const screenPts = clean.map(p => [toScreenX(p[0]), toScreenY(p[1])]);

    results.push({
      from: req.from,
      to: req.to,
      id: req.id,
      dir: req.dir,
      n: req.n,
      kinds: req.kinds,
      against: req.against,
      under: req.under,
      width: Math.round(Math.min(6, 1 + 1.35 * Math.log2(1 + Math.max(0, req.n))) * 100) / 100,
      trunk: totalLen > 0 ? Math.round((sharedLen / totalLen) * 1000) / 1000 : 0,
      points: screenPts,
    });
  }

  void win;
  return results;
}

const api = {
  LIMIT: DEFAULT_LIMIT,
  PER_MODULE: DEFAULT_PER_MODULE,
  roll,
  between,
  matrix,
  route,
  // Helper exposed for tests & C++ vector verification
  segHitsRect,
};
if (typeof module !== 'undefined' && module.exports) module.exports = api;
/** @type {any} */ (root).S88AtlasLinks = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
