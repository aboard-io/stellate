// @ts-check
// SCOPES FOR THE ZOOMABLE INTERFACE (docs/ZUI.md, 11). Pure, no DOM, no page:
//   matchStatic(staticIdx, scope, ctx?) -> Found { total, ids, under } over exported static search.json
//   only(source, found, opts?)          -> Source of the results alone, laid out anew with math.js strips,
//                                          chunked within contract limits (<= 600 nodes, <= 64 KB JSON),
//                                          each item carrying its path as its note.
// MIT

import * as A from './math.js';
/** @typedef {import('./index.js').Chunk} Chunk */
/** @typedef {import('./index.js').Content} Content */
/** @typedef {import('./index.js').Found} Found */
/** @typedef {import('./index.js').Hit} Hit */
/** @typedef {import('./index.js').Scope} Scope */
/** @typedef {import('./index.js').Source} Source */
/** @typedef {import('./index.js').Rect} Rect */
/** one thing of an exported search.json. parent: its place in the list, or -1 @typedef {{ id: string, name: string, lower: string, relLower: string, kind: string, parent: number, age?: number | undefined, churn?: number | undefined, tests?: number | undefined, ts?: number | undefined, note?: string | undefined }} StaticItem */
/** what may be known of a thing before it is asked for
 * @typedef {{ name?: string | undefined, kind?: string | undefined, color?: string | undefined, size?: number | undefined, weight?: number | undefined, more?: number | undefined, note?: string | undefined, path?: string | undefined }} Meta */
/** a result, or a group of them, to be laid out @typedef {{ id: string, name: string, kind: string, color: string, size: number, weight: number, more: number, note: string, isGroup: boolean, rect?: Rect }} Node */
/** @typedef {{ chunks: Map<string, Chunk>, chunkParent: Map<string, string | null>, idToChunk: Map<string, string>, items: Node[] }} Built */
/** what a loop inside a list reads of it, which is there @template T @param {readonly T[]} l @param {number} i */
const nth = (l, i) => /** @type {T} */ (l[i]);

const MAX_CHUNK_NODES = 600;
const MAX_CHUNK_BYTES = 65536;
const GROUP_TARGET = 150;
const ROOT_ASPECT = 1.6;

const round6 = (/** @type {number} */ v) => Math.round(v * 1e6) / 1e6;
const clamp01 = (/** @type {number} */ v) => (v <= 0 ? 0 : v >= 1 ? 1 : v);

/** Fast deterministic UTF-8 byte length (works in both Node and browsers without Buffer). @param {string} str */
function utf8Bytes(str) {
  let bytes = 0;
  for (let i = 0; i < str.length; ++i) {
    const c = str.charCodeAt(i);
    if (c < 0x80) bytes += 1;
    else if (c < 0x800) bytes += 2;
    else if (c >= 0xd800 && c <= 0xdbff) { bytes += 4; ++i; }
    else bytes += 3;
  }
  return bytes;
}

/** Deterministic 12-char FNV-1a-based rev string (no Node crypto dependency so it runs in browsers). @param {string} str */
function shortHash(str) {
  let h1 = 0x811c9dc5, h2 = 0x9e3779b9;
  for (let i = 0; i < str.length; ++i) {
    const c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + (i & 255)), 0x85ebca6b) >>> 0;
  }
  return h1.toString(36).padStart(6, '0') + h2.toString(36).padStart(6, '0');
}

/** Derive a fallback display name from an atlas id. @param {string} id */
function nameFromId(id) {
  if (id.startsWith('f:') || id.startsWith('d:')) {
    const p = id.slice(2), i = p.lastIndexOf('/');
    return i < 0 ? p : p.slice(i + 1);
  }
  if (id.startsWith('s:')) {
    const h = id.indexOf('#');
    if (h >= 0) {
      const sym = id.slice(h + 1), t = sym.lastIndexOf('~');
      return t > 0 && /^\d+$/.test(sym.slice(t + 1)) ? sym.slice(0, t) : sym;
    }
  }
  if (id.startsWith('p:')) return id.slice(2);
  return id;
}

/** Derive a readable path string from an atlas id when chunk ancestors are unavailable. @param {string} id */
function pathNoteFromId(id) {
  if (id.startsWith('s:')) {
    const h = id.indexOf('#');
    return h > 2 ? id.slice(2, h) : id.slice(2);
  }
  if (id.startsWith('f:')) {
    const rel = id.slice(2);
    const sl = rel.lastIndexOf('/');
    return sl > 0 ? rel.slice(0, sl) : rel;
  }
  if (id.startsWith('d:')) {
    const rest = id.slice(2);
    const sl = rest.lastIndexOf('/');
    return sl > 0 ? rest.slice(0, sl) : rest;
  }
  if (id.startsWith('p:')) return 'system';
  const sl = id.lastIndexOf('/');
  return sl > 0 ? id.slice(0, sl) : id;
}

/** Label an alphabetical bucket from its first and last item names. @param {string} first @param {string} last */
function bucketLabel(first, last) {
  const head = (/** @type {string} */ s) => {
    const clean = s.replace(/^[^a-zA-Z0-9]+/, '');
    return (clean.slice(0, 3) || s.slice(0, 3)).toLowerCase();
  };
  const a = head(first), b = head(last);
  return a === b ? a + '\u2026' : a + ' \u2013 ' + b;
}

/** Run async work with bounded concurrency. @template T @param {readonly T[]} items @param {number} concurrency @param {(item: T, i: number) => Promise<void>} fn */
async function runPool(items, concurrency, fn) {
  let next = 0;
  const n = Math.min(concurrency, items.length);
  /** @type {Promise<void>[]} */
  const workers = [];
  for (let w = 0; w < n; ++w) {
    workers.push((async () => {
      while (true) {
        const i = next++;
        if (i >= items.length) return;
        await fn(nth(items, i), i);
      }
    })());
  }
  await Promise.all(workers);
}

/**
 * Pure client-side scope matcher over the parsed static export index (`search.json` columns).
 * Mirrors tools/atlas/scope.mjs so server and static modes return identical `Found` results.
 * @param {{ items: StaticItem[], rootId?: string | undefined }} staticIdx
 * @param {Scope} scope
 * @param {{ doing?: Set<string> | (string | { id: string })[], running?: Set<string> | (string | { id: string })[], notes?: Set<string> | (string | { on: string })[] }} [ctx]
 * @returns {Found}
 */
function matchStatic(staticIdx, scope = {}, ctx = {}) {
  const s = scope && typeof scope === 'object' ? scope : {};
  const items = staticIdx && Array.isArray(staticIdx.items) ? staticIdx.items : [];
  const rootId = (staticIdx && staticIdx.rootId) || 'system';

  const withinSet = Array.isArray(s.within) && s.within.length ? new Set(s.within) : null;
  const kindsSet = Array.isArray(s.kinds) && s.kinds.length ? new Set(s.kinds) : null;
  const terms = typeof s.words === 'string' && s.words.trim()
    ? s.words.trim().toLowerCase().split(/\s+/).filter(Boolean)
    : null;
  const layerSpec = s.layer && typeof s.layer.name === 'string' && Number.isFinite(s.layer.min)
    ? { name: s.layer.name, min: s.layer.min }
    : null;
  const wantDoing = s.doing === true;
  const wantNotes = s.notes === true;
  /** @param {Set<string> | (string | { id?: string, on?: string })[] | undefined} inp @param {'id' | 'on'} field */
  const toSet = (inp, field) => {
    /** @type {Set<string>} */
    const out = new Set();
    if (!inp) return out;
    if (inp instanceof Set) { for (const v of inp) if (typeof v === 'string') out.add(v); return out; }
    if (Array.isArray(inp)) {
      for (const it of inp) {
        if (typeof it === 'string') out.add(it);
        else if (it && typeof it === 'object') { const v = it[field]; if (typeof v === 'string') out.add(v); }
      }
    }
    return out;
  };
  const doingSet = wantDoing ? toSet(ctx.doing, 'id') : null;
  const runningSet = wantDoing || s.running ? toSet(ctx.running, 'id') : null;
  if (doingSet && runningSet) for (const id of runningSet) doingSet.add(id);
  const notesSet = wantNotes ? toSet(ctx.notes, 'on') : null;
  const sinceSec = typeof s.since === 'number' && Number.isFinite(s.since) && s.since > 0 ? (s.since >= 1e11 ? s.since / 1000 : s.since) : 0;

  // Memoize within check by item index.
  const withinMemo = withinSet ? new Int8Array(items.length).fill(-1) : null;
  /** @param {number} i @returns {boolean} */
  function inWithin(i) {
    if (!withinSet || !withinMemo) return true;
    const hit = /** @type {number} */ (withinMemo[i]);
    if (hit >= 0) return hit === 1;
    let ans = withinSet.has(nth(items, i).id) ? 1 : 0;
    if (!ans) {
      const p = nth(items, i).parent;
      if (p >= 0 && p < items.length) ans = inWithin(p) ? 1 : 0;
    }
    withinMemo[i] = ans;
    return ans === 1;
  }

  /** @type {string[]} */
  const ids = [];
  /** @type {Record<string, number>} */
  const under = Object.create(null);

  for (let i = 0; i < items.length; ++i) {
    const e = nth(items, i);
    if (e.id === rootId && !(withinSet && withinSet.has(e.id)) && !(kindsSet && kindsSet.has('system'))) continue;
    if (withinSet && !inWithin(i)) continue;
    if (kindsSet && !kindsSet.has(e.kind)) continue;
    if (terms) {
      const hay = e.lower + ' ' + e.relLower + ' ' + (e.note ? e.note.toLowerCase() : '') + ' ' + e.id.toLowerCase();
      let ok = true;
      for (const t of terms) if (!hay.includes(t)) { ok = false; break; }
      if (!ok) continue;
    }
    if (layerSpec) {
      const val = layerSpec.name === 'age' ? e.age : layerSpec.name === 'churn' ? e.churn : layerSpec.name === 'tests' ? e.tests : NaN;
      if (typeof val !== 'number' || !Number.isFinite(val) || val < layerSpec.min) continue;
    }
    if (s.running === true && !runningSet?.has(e.id)) continue;
    if (wantDoing && (!doingSet || !doingSet.has(e.id))) continue;
    if (wantNotes && (!notesSet || !notesSet.has(e.id))) continue;
    if (sinceSec > 0) {
      if (!e.ts || e.ts < sinceSec) continue;
    }

    ids.push(e.id);
    let p = e.parent;
    let guard = 0;
    while (p >= 0 && p < items.length && ++guard <= 64) {
      const { id: pid, parent } = nth(items, p);
      under[pid] = (under[pid] || 0) + 1;
      p = parent;
    }
  }

  ids.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return { total: ids.length, ids, under };
}

/**
 * Create a new `Source` containing ONLY the results in `found`, laid out anew with `math.js` strips,
 * cut into chunks within the contract limits (<= 600 nodes, <= 64 KB JSON), with each item's path as its note.
 * @param {Source} source
 * @param {Found} found
 * @param {{ root?: string, name?: string, aspect?: number, maxNodes?: number, maxBytes?: number, meta?: Map<string, Meta> | Record<string, Meta> | ((id: string) => Meta | null | undefined) }} [opts]
 * @returns {Source}
 */
function only(source, found, opts = {}) {
  const rootId = opts.root || 'only';
  const rootName = opts.name || 'Scope';
  const aspect = opts.aspect || ROOT_ASPECT;
  const maxNodes = Math.min(MAX_CHUNK_NODES, opts.maxNodes || MAX_CHUNK_NODES);
  const maxBytes = Math.min(MAX_CHUNK_BYTES, opts.maxBytes || MAX_CHUNK_BYTES);
  const rawIds = Array.isArray(found && found.ids) ? [...new Set(found.ids)] : [];

  /** @type {Promise<Built> | null} */
  let builtPromise = null;

  /** Encode a flat container node + its direct children into a Chunk and verify byte/node limits. @param {Node} container @param {readonly Node[]} children @param {Rect} box */
  function encodeFlatChunk(container, children, box) {
    const w0 = box.w || 1, h0 = box.h || 1;
    const list = [container, ...children];
    const len = list.length;
    /** @type {string[]} */ const ids = new Array(len);
    /** @type {number[]} */ const up = new Array(len);
    /** @type {number[]} */ const rects = new Array(len * 4);
    /** @type {string[]} */ const names = new Array(len);
    /** @type {number[]} */ const kind = new Array(len);
    /** @type {string[]} */ const kinds = [];
    /** @type {Map<string, number>} */ const kindMap = new Map();
    /** @type {number[]} */ const color = new Array(len);
    /** @type {string[]} */ const colors = [];
    /** @type {Map<string, number>} */ const colorMap = new Map();
    /** @type {number[]} */ const more = new Array(len);
    /** @type {number[]} */ const size = new Array(len);
    /** @type {string[]} */ const notes = new Array(len);

    // Lay out children with math.js strips inside `ground(box)`.
    if (children.length) {
      const inner = A.ground(box);
      const weights = children.map(c => Math.max(1, c.weight || c.size || 1));
      const laid = A.strips(weights, inner);
      const gap = 0.003 * Math.min(inner.w, inner.h);
      for (let i = 0; i < children.length; ++i) {
        nth(children, i).rect = A.inset(nth(laid, i), gap);
      }
    }

    for (let i = 0; i < len; ++i) {
      const n = nth(list, i), r = /** @type {Rect} */ (n.rect);
      ids[i] = n.id;
      up[i] = i === 0 ? -1 : 0;
      if (i === 0) {
        rects[0] = 0; rects[1] = 0; rects[2] = 1; rects[3] = 1;
      } else {
        const rx = clamp01(round6((r.x - box.x) / w0));
        const ry = clamp01(round6((r.y - box.y) / h0));
        const rw = Math.max(1e-6, Math.min(1 - rx, round6(r.w / w0)));
        const rh = Math.max(1e-6, Math.min(1 - ry, round6(r.h / h0)));
        rects[4 * i] = rx; rects[4 * i + 1] = ry; rects[4 * i + 2] = rw; rects[4 * i + 3] = rh;
      }
      names[i] = n.name;
      let ki = kindMap.get(n.kind);
      if (ki === undefined) { ki = kinds.length; kinds.push(n.kind); kindMap.set(n.kind, ki); }
      kind[i] = ki;
      let ci = colorMap.get(n.color);
      if (ci === undefined) { ci = colors.length; colors.push(n.color); colorMap.set(n.color, ci); }
      color[i] = ci;
      // Node 0 never sets bit 1 (its children are inside this chunk); group children set bit 1; leaf results preserve bit 2 (hasContent).
      more[i] = i === 0 ? 0 : (n.isGroup ? 1 : (n.more & 2));
      size[i] = n.size || 0;
      notes[i] = n.note || '';
    }

    /** @type {Chunk} */
    const chunk = {
      v: 1,
      id: container.id,
      rev: '',
      aspect: round6(w0 / h0),
      ids,
      up,
      rects,
      names,
      kind,
      kinds,
      color,
      colors,
      more,
      size,
      notes,
    };
    const body = JSON.stringify(chunk);
    chunk.rev = shortHash(body);
    const bytes = utf8Bytes(JSON.stringify(chunk));
    return { chunk, bytes };
  }

  /** Build the tree of chunks for `items`, splitting automatically whenever node or byte caps are exceeded. @param {Node[]} items @returns {Built} */
  function buildChunks(items) {
    /** @type {Built['chunks']} */ const chunks = new Map();
    /** @type {Built['chunkParent']} */ const chunkParent = new Map();
    /** @type {Built['idToChunk']} */ const idToChunk = new Map();

    // Sort items deterministically by name (strips puts largest size classes first while keeping name order in each class).
    items.sort((a, b) => {
      const ka = a.name.toLowerCase(), kb = b.name.toLowerCase();
      return (ka < kb ? -1 : ka > kb ? 1 : 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    });

    const totalSize = items.reduce((s, it) => s + (it.size || 1), 0);
    const whole = { x: 0, y: 0, w: 1, h: 1 / aspect };
    /** @type {Node} */
    const rootNode = {
      id: rootId,
      name: rootName,
      kind: 'scope',
      color: '#d8ddd9',
      more: 0,
      size: totalSize,
      weight: Math.max(1, totalSize),
      note: items.length + (items.length === 1 ? ' match' : ' matches'),
      isGroup: false,
      rect: whole,
    };

    let groupSeq = 0;

    /** @param {Node} container @param {readonly Node[]} children @param {string | null} parentChunkId @param {Rect} box */
    function packContainer(container, children, parentChunkId, box) {
      // Try packing directly when under node limit; if too many nodes or bytes exceed 64 KB, split into alphabetical groups.
      let curKids = children;
      if (curKids.length + 1 <= maxNodes) {
        const enc = encodeFlatChunk(container, curKids, box);
        if (enc.bytes <= maxBytes) {
          chunks.set(container.id, enc.chunk);
          chunkParent.set(container.id, parentChunkId);
          idToChunk.set(container.id, container.id);
          for (const k of curKids) {
            if (!k.isGroup) idToChunk.set(k.id, container.id);
          }
          return;
        }
      }

      // Partition children into groups sized to stay comfortably within both node and byte limits.
      let perGroup = Math.min(GROUP_TARGET, Math.max(2, Math.floor((maxNodes - 1) / 2)));
      if (curKids.length <= perGroup) perGroup = Math.max(1, Math.ceil(curKids.length / 2));

      /** @type {Array<{ node: Node, members: Node[] }>} */
      const groups = [];
      for (let i = 0; i < curKids.length; i += perGroup) {
        const slice = curKids.slice(i, i + perGroup);
        const gid = `${rootId}:g/${groupSeq++}`;
        const sumSize = slice.reduce((s, x) => s + (x.size || 1), 0);
        const sumWeight = slice.reduce((s, x) => s + Math.max(1, x.weight || x.size || 1), 0);
        const first = nth(slice, 0);
        const gNode = {
          id: gid,
          name: bucketLabel(first.name, nth(slice, slice.length - 1).name),
          kind: 'folder',
          color: first.color || '#5b7688',
          more: 1,
          size: sumSize,
          weight: Math.max(1, sumWeight),
          note: slice.length + ' matches',
          isGroup: true,
          rect: { x: 0, y: 0, w: 1, h: 1 },
        };
        groups.push({ node: gNode, members: slice });
      }

      // Pack the group nodes into `container` (which recursively splits again if there are > 600 groups!).
      packContainer(container, groups.map(g => g.node), parentChunkId, box);

      // Now pack each group as its own child chunk using its laid-out rectangle proportions.
      for (const g of groups) {
        const gRect = g.node.rect && g.node.rect.w > 0 && g.node.rect.h > 0 ? g.node.rect : { x: 0, y: 0, w: 1, h: 1 / aspect };
        const parentOfGroup = idToChunk.get(g.node.id) || container.id;
        packContainer(g.node, g.members, parentOfGroup, gRect);
      }
    }

    packContainer(rootNode, items, null, whole);
    return { chunks, chunkParent, idToChunk, items };
  }

  /** Fetch item metadata once from `opts.meta` or by loading only the needed chunks from `source`. @param {AbortSignal} [signal] @returns {Promise<Built>} */
  function ensureBuilt(signal) {
    if (!builtPromise) {
      builtPromise = (async () => {
        const metaOpt = opts.meta;
        /** @type {((id: string) => Meta | null | undefined) | null} */
        const readMeta = typeof metaOpt === 'function' ? metaOpt
          : metaOpt instanceof Map ? id => metaOpt.get(id)
          : metaOpt && typeof metaOpt === 'object' ? id => metaOpt[id]
          : null;

        /** @type {Map<string, Node>} */
        const itemMeta = new Map();
        /** @type {string[]} */
        const needFetch = [];
        for (const id of rawIds) {
          const m = readMeta ? readMeta(id) : null;
          if (m) {
            itemMeta.set(id, {
              id,
              name: m.name || nameFromId(id),
              kind: m.kind || 'code',
              color: m.color || '#4f738a',
              size: m.size || 1,
              weight: Math.max(1, m.weight || m.size || 1),
              more: m.more != null ? m.more : 2,
              note: m.note || m.path || pathNoteFromId(id),
              isGroup: false,
            });
          } else {
            needFetch.push(id);
          }
        }

        if (needFetch.length && source) {
          // Resolve paths in bounded concurrency, then fetch each distinct chunk once.
          /** @type {Map<string, string[]>} */
          const pathsById = new Map();
          /** @type {Set<string>} */
          const neededChunks = new Set();
          await runPool(needFetch, 12, async id => {
            try {
              const chain = await source.path(id);
              if (Array.isArray(chain) && chain.length) {
                pathsById.set(id, chain);
                for (const k of chain) neededChunks.add(k);
              }
            } catch { /* fall back to derived metadata */ }
          });

          /** @type {Map<string, Chunk>} */
          const loadedChunks = new Map();
          await runPool([...neededChunks], 6, async cid => {
            try {
              const c = await source.chunk(cid);
              if (c) loadedChunks.set(cid, c);
            } catch { /* ignore */ }
          });

          // Build per-chunk id -> index maps for O(1) metadata & human-readable ancestor path extraction.
          /** @type {Map<string, Map<string, number>>} */
          const chunkIdPos = new Map();
          for (const [cid, c] of loadedChunks) {
            /** @type {Map<string, number>} */
            const pos = new Map();
            for (let i = 0; i < c.ids.length; ++i) pos.set(nth(c.ids, i), i);
            chunkIdPos.set(cid, pos);
          }

          for (const id of needFetch) {
            const chain = pathsById.get(id) || [];
            /** @type {Chunk | null} */
            let foundChunk = null;
            let foundIdx = -1;
            for (let k = chain.length - 1; k >= 0; --k) {
              const c = loadedChunks.get(nth(chain, k));
              const at = chunkIdPos.get(nth(chain, k))?.get(id);
              if (c && at !== undefined) {
                foundChunk = c;
                foundIdx = at;
                break;
              }
            }

            if (foundChunk && foundIdx >= 0) {
              // Build ancestor path string from the chunk chain and parent indices inside chunks.
              /** @type {string[]} */
              const segs = [];
              /** @type {Chunk} */
              let curChunk = foundChunk;
              let curIdx = foundIdx;
              let chainPtr = chain.indexOf(foundChunk.id);
              let guard = 0;
              while (curChunk && ++guard <= 64) {
                let p = nth(curChunk.up, curIdx);
                while (p >= 0) {
                  const pid = nth(curChunk.ids, p);
                  const pnm = curChunk.names[p];
                  if (pid !== source.root && !pid.startsWith('g:') && pnm) segs.push(pnm);
                  p = nth(curChunk.up, p);
                }
                if (chainPtr <= 0) break;
                const upCid = nth(chain, --chainPtr);
                const upC = loadedChunks.get(upCid);
                const upPos = chunkIdPos.get(upCid);
                if (!upC || !upPos) break;
                const at = upPos.get(curChunk.id);
                if (at === undefined) break;
                curChunk = upC;
                curIdx = at;
              }
              segs.reverse();
              const pathNote = segs.length ? segs.join(' / ') : pathNoteFromId(id);

              itemMeta.set(id, {
                id,
                name: foundChunk.names[foundIdx] || nameFromId(id),
                kind: foundChunk.kinds[nth(foundChunk.kind, foundIdx)] || 'code',
                color: foundChunk.colors[nth(foundChunk.color, foundIdx)] || '#4f738a',
                size: foundChunk.size[foundIdx] || 1,
                weight: Math.max(1, foundChunk.size[foundIdx] || 1),
                more: nth(foundChunk.more, foundIdx) & 2,
                note: pathNote,
                isGroup: false,
              });
            } else {
              itemMeta.set(id, {
                id,
                name: nameFromId(id),
                kind: 'code',
                color: '#4f738a',
                size: 1,
                weight: 1,
                more: 2,
                note: pathNoteFromId(id),
                isGroup: false,
              });
            }
          }
        }

        return buildChunks([...itemMeta.values()]);
      })().catch((/** @type {unknown} */ err) => { builtPromise = null; throw err; });
    }

    const p = builtPromise;
    if (!signal) return p;
    return new Promise((resolve, reject) => {
      if (signal.aborted) { const e = new Error('The operation was aborted'); e.name = 'AbortError'; return reject(e); }
      const onAbort = () => { const e = new Error('The operation was aborted'); e.name = 'AbortError'; reject(e); };
      signal.addEventListener('abort', onAbort, { once: true });
      p.then(v => { signal.removeEventListener('abort', onAbort); resolve(v); }, (/** @type {unknown} */ e) => { signal.removeEventListener('abort', onAbort); reject(e); });
    });
  }

  /** @param {string} id @param {AbortSignal} [signal] @returns {Promise<Chunk>} */
  async function chunk(id, signal) {
    const b = await ensureBuilt(signal);
    const c = b.chunks.get(id);
    if (!c) throw Object.assign(new Error(`Chunk not found in scope: ${id}`), { status: 404 });
    return c;
  }

  /** @param {string} id @param {number} [from] @param {AbortSignal} [signal] @returns {Promise<Content>} */
  function content(id, from, signal) {
    return source.content(id, from, signal);
  }

  /** @param {string} id @param {AbortSignal} [signal] @returns {Promise<string[]>} */
  async function pathOf(id, signal) {
    const b = await ensureBuilt(signal);
    /** @type {string | null | undefined} */
    let cur = b.chunks.has(id) ? id : b.idToChunk.get(id);
    if (!cur) throw Object.assign(new Error(`Node not found in scope: ${id}`), { status: 404 });
    /** @type {string[]} */
    const chain = [];
    /** @type {Set<string>} */
    const seen = new Set();
    while (cur && !seen.has(cur)) {
      seen.add(cur);
      chain.push(cur);
      cur = b.chunkParent.get(cur) || null;
    }
    chain.reverse();
    return chain;
  }

  /** @param {string} q @param {number} [limit] @param {AbortSignal} [signal] @returns {Promise<Hit[]>} */
  async function search(q, limit = 30, signal) {
    const clean = String(q || '').trim().toLowerCase();
    if (!clean) return [];
    const cap = Math.max(1, Math.min(200, limit | 0 || 30));
    const b = await ensureBuilt(signal);
    /** @type {Hit[]} */
    const hits = [];
    for (const it of b.items) {
      const low = it.name.toLowerCase();
      const noteLow = (it.note || '').toLowerCase();
      let score = 0;
      if (low === clean) score = 100;
      else if (low.startsWith(clean)) score = 82;
      else if (low.includes(clean)) score = 62;
      else if (noteLow.includes(clean)) score = 44;
      if (score <= 0) continue;
      const cid = b.idToChunk.get(it.id) || rootId;
      /** @type {string[]} */
      const chain = [];
      /** @type {string | null} */
      let cur = cid;
      while (cur) { chain.push(cur); cur = b.chunkParent.get(cur) || null; }
      chain.reverse();
      hits.push({ id: it.id, name: it.name, kind: it.kind, path: chain, score });
    }
    hits.sort((a, b2) => b2.score - a.score || (a.name < b2.name ? -1 : a.name > b2.name ? 1 : 0));
    return hits.slice(0, cap);
  }

  return { root: rootId, chunk, content, search, path: pathOf };
}

export { MAX_CHUNK_NODES, MAX_CHUNK_BYTES, matchStatic, only };
