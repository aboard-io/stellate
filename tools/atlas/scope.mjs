// Scope matcher over the system atlas index (docs/ZUI.md, 11).
// Evaluates Scope predicates (within, kinds, words, layer, doing, running, notes, since) and returns
// Found { total, ids, under } with exact descendant match counts under every container.
// MIT
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { list, named } from '../../ui/lib/command-graph/json.js';

/** @template T @typedef {import('../../ui/lib/atlas/peers.js').Raw<T>} Raw */
/** @typedef {import('./links.mjs').Index} Index */
/** @typedef {import('./links.mjs').MapNode} MapNode */
/** @typedef {import('../../ui/lib/atlas/index.js').Scope} Scope */
/** Things of the map: their ids, or what has an id of one of them in it. @typedef {Iterable<string | object, unknown, unknown>} Things */
/** What a scope can ask of that is not in the index.
 * @typedef {{ doing?: Things | undefined, running?: Things | undefined, notes?: Things | undefined, timestamps?: Map<string, number>,
 *   layers?: Record<string, Map<string, number>> }} ScopeContext */

/** Per-file timestamps (ms since 1970) for `scope.since`, by path. @type {WeakMap<Index, Map<string, number>>} */
const tsCache = new WeakMap();

/**
 * Lazily compute per-file timestamps (ms since 1970) for `index` without modifying index.mjs.
 * Combines git commit timestamps with working-tree mtimes so recent local edits are reflected.
 * @param {Index} index
 * @returns {Map<string, number>}
 */
export function readFileTimestamps(index) {
  let map = tsCache.get(index);
  if (map) return map;
  map = new Map();

  // Single git log pass for commit timestamps when the index came from git.
  if (index.fromGit) {
    try {
      const raw = execFileSync('git', ['log', '--no-renames', '--format=@%ct', '--name-only'], {
        cwd: index.root,
        encoding: 'utf8',
        maxBuffer: 1 << 27,
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      let tsMs = 0;
      let start = 0;
      const len = raw.length;
      while (start < len) {
        let end = raw.indexOf('\n', start);
        if (end < 0) end = len;
        if (end > start) {
          if (raw.charCodeAt(start) === 64) {
            tsMs = (parseInt(raw.slice(start + 1, end), 10) || 0) * 1000;
          } else {
            const rel = raw.slice(start, end);
            if (!map.has(rel)) map.set(rel, tsMs);
          }
        }
        start = end + 1;
      }
    } catch { /* fall back to stat mtimes */ }
  }

  // Ensure every tracked file has a timestamp; prefer the newer of git commit or working-tree mtime
  // only when git had no entry (so untouched checkouts keep historical commit timestamps).
  for (const rel of index.fileNodes.keys()) {
    if (map.has(rel)) continue;
    try {
      const st = fs.statSync(path.join(index.root, rel));
      map.set(rel, st.mtimeMs);
    } catch { /* ignore */ }
  }

  tsCache.set(index, map);
  return map;
}

/** Update a single file's cached timestamp after a live edit. @param {Index} index @param {string} relPath */
export function updateFileTimestamp(index, relPath) {
  const map = tsCache.get(index);
  if (!map) return;
  const norm = String(relPath || '').split(path.sep).join('/');
  try {
    const st = fs.statSync(path.join(index.root, norm));
    map.set(norm, st.mtimeMs);
  } catch {
    map.delete(norm);
  }
}

/** Normalize an optional set/array/Doing[]/Note[] into a Set<string> of node ids.
 * @param {Things | undefined} input @param {'id' | 'on'} field */
function toIdSet(input, field) {
  /** @type {Set<string>} */
  const out = new Set();
  if (!(input instanceof Set || list(input))) return out;
  for (const item of /** @type {Things} */ (input)) {
    const id = named(item) ? item[field] : item;
    if (typeof id === 'string') out.add(id);
  }
  return out;
}

/**
 * Parse GET /atlas/scope query parameters into a Scope object.
 * Supports either `?q=<json>` or individual params: name, within, kinds, words, layer, min, doing, running, notes, since.
 * @param {URLSearchParams} sp
 * @returns {Raw<Scope>}
 */
export function parseScopeQuery(sp) {
  const rawJson = sp.get('q');
  if (rawJson) {
    try {
      /** @type {unknown} */
      const parsed = JSON.parse(rawJson);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch { /* fall through to flat params */ }
  }
  /** @type {Scope} */
  const scope = {};
  const name = sp.get('name');
  if (name) scope.name = name;

  const withinList = sp.getAll('within').flatMap(v => v.split(',')).map(s => s.trim()).filter(Boolean);
  if (withinList.length) scope.within = withinList;

  const kindsList = sp.getAll('kinds').flatMap(v => v.split(',')).map(s => s.trim()).filter(Boolean);
  if (kindsList.length) scope.kinds = kindsList;

  const words = sp.get('words');
  if (words && words.trim()) scope.words = words.trim();

  const layerRaw = sp.get('layer');
  if (layerRaw) {
    const colon = layerRaw.indexOf(':');
    if (colon > 0) {
      const lName = layerRaw.slice(0, colon).trim();
      const lMin = Number(layerRaw.slice(colon + 1));
      if (lName && Number.isFinite(lMin)) scope.layer = { name: lName, min: lMin };
    } else {
      const lMin = Number(sp.get('min') ?? '0');
      if (Number.isFinite(lMin)) scope.layer = { name: layerRaw.trim(), min: lMin };
    }
  }

  const doing = sp.get('doing');
  if (doing === '1' || doing === 'true') scope.doing = true;

  const running = sp.get('running');
  if (running === '1' || running === 'true') scope.running = true;

  const notes = sp.get('notes');
  if (notes === '1' || notes === 'true') scope.notes = true;

  const sinceRaw = sp.get('since');
  if (sinceRaw !== null && sinceRaw !== '') {
    const num = Number(sinceRaw);
    if (Number.isFinite(num) && num > 0) scope.since = num;
  }

  return scope;
}

/**
 * Evaluate `scope` against an atlas `index` and return `Found { total, ids, under }`.
 * @param {Index} index
 * @param {Raw<Scope>} [scope]
 * @param {ScopeContext} [ctx]
 * @returns {import('../../ui/lib/atlas/index.js').Found}
 */
export function match(index, scope = {}, ctx = {}) {
  const s = scope && typeof scope === 'object' ? scope : {};
  const withinSet = list(s.within) && s.within.length ? new Set(s.within) : null;
  const kindsSet = list(s.kinds) && s.kinds.length ? new Set(s.kinds) : null;
  const terms = typeof s.words === 'string' && s.words.trim()
    ? s.words.trim().toLowerCase().split(/\s+/).filter(Boolean)
    : null;
  const layer = /** @type {Raw<{ name: string, min: number }>} */ (named(s.layer) ? s.layer : {});
  const layerSpec = typeof layer.name === 'string' && typeof layer.min === 'number' && Number.isFinite(layer.min)
    ? { name: layer.name, min: layer.min }
    : null;
  const wantDoing = s.doing === true;
  const wantNotes = s.notes === true;
  const doingSet = wantDoing ? toIdSet(ctx.doing, 'id') : null;
  const runningSet = wantDoing || s.running ? toIdSet(ctx.running, 'id') : null;
  if (doingSet && runningSet) for (const id of runningSet) doingSet.add(id);
  const notesSet = wantNotes ? toIdSet(ctx.notes, 'on') : null;

  let sinceMs = 0;
  /** @type {Map<string, number> | null} */
  let tsMap = null;
  if (typeof s.since === 'number' && Number.isFinite(s.since) && s.since > 0) {
    // Accept both Unix seconds (< 1e11) and JavaScript milliseconds (>= 1e11).
    sinceMs = s.since < 1e11 ? s.since * 1000 : s.since;
    tsMap = ctx.timestamps || readFileTimestamps(index);
  }

  // Memoize `within` ancestry checks so evaluating the whole tree stays O(N).
  /** @type {Map<string, boolean>} */
  const withinMemo = new Map();
  /** @param {MapNode} node @returns {boolean} */
  function inWithin(node) {
    if (!withinSet) return true;
    const hit = withinMemo.get(node.id);
    if (hit !== undefined) return hit;
    let ans = withinSet.has(node.id);
    if (!ans && node.parent) ans = inWithin(node.parent);
    withinMemo.set(node.id, ans);
    return ans;
  }

  /** @param {MapNode} node @param {string} name */
  function layerValueOf(node, name) {
    // (its name is from a request)
    const layer = ctx.layers?.[name];
    const v = layer instanceof Map ? layer.get(node.id) : undefined;
    if (v !== undefined) return v;
    if (name === 'age') return node.age;
    if (name === 'churn') return node.churn;
    if (name === 'tests') return node.tests;
    return NaN;
  }

  /** @type {string[]} */
  const ids = [];
  /** @type {Record<string, number>} */
  const under = /** @type {Record<string, never>} */ (Object.create(null));

  for (const n of index.nodes.values()) {
    // Synthetic overflow buckets are layout scaffolding, never user matches.
    if (n.isGroup) continue;
    // Skip root system node unless explicitly requested via `within` or `kinds`.
    if (n.id === index.rootId && !(withinSet && withinSet.has(n.id)) && !(kindsSet && kindsSet.has('system'))) {
      continue;
    }

    if (withinSet && !inWithin(n)) continue;
    if (kindsSet && !kindsSet.has(n.kind)) continue;

    if (terms) {
      const hay = (n.sortKey || n.name.toLowerCase()) + ' ' +
        (n.relPath ? n.relPath.toLowerCase() : '') + ' ' +
        (n.note ? n.note.toLowerCase() : '') + ' ' +
        n.id.toLowerCase();
      let ok = true;
      for (const t of terms) {
        if (!hay.includes(t)) { ok = false; break; }
      }
      if (!ok) continue;
    }

    if (layerSpec) {
      const val = layerValueOf(n, layerSpec.name);
      if (!Number.isFinite(val) || val < layerSpec.min) continue;
    }

    if (s.running === true && !runningSet?.has(n.id)) continue;
    if (wantDoing && (!doingSet || !doingSet.has(n.id))) continue;
    if (wantNotes && (!notesSet || !notesSet.has(n.id))) continue;

    if (tsMap) {
      if (!n.relPath) continue;
      const t = tsMap.get(n.relPath);
      if (t === undefined || t < sinceMs) continue;
    }

    ids.push(n.id);
    // Increment container counts for every ancestor up to root so closed folders/products show exact match counts.
    let p = n.parent;
    while (p) {
      under[p.id] = (under[p.id] || 0) + 1;
      p = p.parent;
    }
  }

  ids.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return { total: ids.length, ids, under };
}
