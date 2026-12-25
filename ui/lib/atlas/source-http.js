// @ts-check
// HTTP AND STATIC SOURCE FOR THE ATLAS (ui/lib/atlas/index.d.ts: Source). Talks to either the live server
// (tools/atlas/server.mjs) or static exported files (tools/atlas/export.mjs), with retries, escaped ids,
// and no DOM dependency: only fetch, and EventSource when available. MIT
(function (root) {
'use strict';
/** @typedef {import('./index').Chunk} Chunk */
/** @typedef {import('./index').Content} Content */
/** @typedef {import('./index').Found} Found */
/** @typedef {import('./index').Hit} Hit */
/** @typedef {import('./index').Links} Links */
/** @typedef {import('./index').LiveEvent} LiveEvent */
/** @typedef {import('./index').Scope} Scope */
/** @typedef {import('./index').Source} Source */
/** @typedef {import('./index').MoreSource} MoreSource */
/** @typedef {import('./index').Doing} Doing */
/** @typedef {import('./index').Person} Person */
/** @typedef {import('./index').Presence} Presence */
/** @typedef {import('./index').Note} Note */

const PAGE_LINES = 2000;
/** the files that have a picture of themselves (tools/atlas/media.mjs) */
const PICTURED = /^f:.*\.(svg|png|webp|jpe?g|gif|ico|wav|mp3|midi?|ttf|otf|woff2?)$/i;
const KIND_RANK = { system: 5, product: 4, folder: 3, code: 2, doc: 2, image: 2, data: 2, class: 1, command: 1, function: 1, def: 1, heading: 1 };

/** Deterministic static filename key, identical to tools/atlas/index.mjs safeId. @param {string} id */
function safeId(id) {
  let out = '';
  for (let i = 0; i < id.length; ++i) {
    const c = id.charCodeAt(i);
    if ((c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 45 || c === 46) out += id[i];
    else if (c < 256) out += '~' + c.toString(16).padStart(2, '0');
    else out += '~u' + c.toString(16).padStart(4, '0');
  }
  if (out.length <= 140) return out;
  let h1 = 0x811c9dc5, h2 = 0x9e3779b9;
  for (let i = 0; i < id.length; ++i) {
    const c = id.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  return out.slice(0, 120) + '~h' + h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

/** @param {string} id */
function derivedName(id) {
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
  return id;
}

/** @param {number} ms @param {AbortSignal | undefined} signal */
function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal && signal.aborted) return reject(abortErr());
    const onAbort = () => { clearTimeout(timer); reject(abortErr()); };
    const timer = setTimeout(() => { if (signal) signal.removeEventListener('abort', onAbort); resolve(); }, ms);
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
  });
}

function abortErr() {
  const e = new Error('The operation was aborted');
  e.name = 'AbortError';
  return e;
}

/**
 * Create a Source over a live atlas server or static export directory.
 * @param {string | { base?: string, mode?: 'auto' | 'server' | 'static', root?: string, tries?: number, retryDelay?: number, token?: string, fetch?: typeof fetch, EventSource?: any }} urlOrOpts
 * @param {{ mode?: 'auto' | 'server' | 'static', root?: string, tries?: number, retryDelay?: number, token?: string, fetch?: typeof fetch, EventSource?: any }} [more]
 * @returns {Source & MoreSource & Record<string, any>}
 */
function create(urlOrOpts, more) {
  const opts = typeof urlOrOpts === 'string' ? Object.assign({ base: urlOrOpts }, more || {}) : (urlOrOpts || {});
  const base = String(opts.base || '/atlas').replace(/\/+$/, '');
  const rootId = opts.root || 'system';
  const tries = Math.max(1, opts.tries == null ? 3 : opts.tries);
  const retryDelay = opts.retryDelay == null ? 150 : opts.retryDelay;
  const authToken = typeof opts.token === 'string' ? opts.token : '';
  const doFetch = opts.fetch || (typeof fetch !== 'undefined' ? fetch : null);
  const ES = opts.EventSource !== undefined ? opts.EventSource : (typeof EventSource !== 'undefined' ? EventSource : null);
  if (!doFetch) throw new Error('source-http requires fetch');

  /** @type {'server' | 'static' | null} */
  let mode = opts.mode === 'server' || opts.mode === 'static' ? opts.mode : null;
  /** @type {Promise<'server' | 'static'> | null} */
  let modePromise = null;
  /** @type {Promise<any> | null} */
  let staticIdxPromise = null;
  /** @type {Promise<Links> | null} */
  let staticLinksAllPromise = null;
  /** @type {Promise<Links> | null} */
  let staticLinksBetweenPromise = null;

  /** Fetch JSON (GET or POST) with bounded retries on network / 5xx / 429 errors, failing fast on 4xx or abort.
   * @param {string} url @param {AbortSignal | undefined} signal @param {any} [fetchInit] */
  async function fetchJson(url, signal, fetchInit) {
    let lastErr;
    for (let attempt = 0; attempt < tries; ++attempt) {
      if (signal && signal.aborted) throw abortErr();
      try {
        const init = fetchInit ? Object.assign({}, fetchInit, signal ? { signal } : {}) : (signal ? { signal } : undefined);
        const res = await doFetch(url, init);
        if (res.ok) return await res.json();
        const status = res.status;
        const err = /** @type {any} */ (new Error(`HTTP ${status} for ${url}`));
        err.status = status;
        // Never retry client errors except 429 Too Many Requests.
        if (status >= 400 && status < 500 && status !== 429) throw err;
        lastErr = err;
      } catch (err) {
        if (signal && signal.aborted) throw abortErr();
        if (err && (/** @type {any} */ (err).name === 'AbortError' || (/** @type {any} */ (err).status >= 400 && /** @type {any} */ (err).status < 500 && /** @type {any} */ (err).status !== 429))) {
          throw err;
        }
        lastErr = err;
      }
      if (attempt + 1 < tries) await sleep(retryDelay * Math.pow(2, attempt), signal);
    }
    throw lastErr;
  }

  /** @param {string} url @param {AbortSignal | undefined} signal */
  function getJson(url, signal) { return fetchJson(url, signal, undefined); }

  /** Detect server vs static mode once via manifest.json when mode is 'auto'. @param {AbortSignal | undefined} signal */
  /** @type {Record<string, string>} */ let pics = {};
  function resolveMode(signal) {
    if (mode) return Promise.resolve(mode);
    if (!modePromise) {
      modePromise = doFetch(base + '/manifest.json')
        .then(r => r.ok ? r.json() : null)
        .then(m => { mode = m && m.mode === 'static' ? 'static' : 'server'; pics = m && m.pics || {}; return mode; })
        .catch(() => { mode = 'server'; return mode; });
    }
    const p = modePromise;
    if (!signal) return p;
    return new Promise((resolve, reject) => {
      if (signal.aborted) return reject(abortErr());
      const onAbort = () => reject(abortErr());
      signal.addEventListener('abort', onAbort, { once: true });
      p.then(m => { signal.removeEventListener('abort', onAbort); resolve(m); }, e => { signal.removeEventListener('abort', onAbort); reject(e); });
    });
  }

  /** where the picture of a thing is, when it is a media file: a waveform, notes, letters, or the picture it is. rev: of what it was seen in, so that an edit is seen @param {string} id @param {string} [rev] @returns {string} */
  function picture(id, rev = '') { if (!PICTURED.test(id)) return ''; if (mode === 'static') return pics[id] ? base + '/' + pics[id] : ''; return `${base}/preview/${encodeURIComponent(id)}${rev ? '?r=' + encodeURIComponent(rev) : ''}`; }

  /** Load and index static search.json once on demand. @param {AbortSignal | undefined} signal */
  function loadStaticIndex(signal) {
    if (!staticIdxPromise) {
      staticIdxPromise = getJson(base + '/search.json', undefined).then(raw => {
        const idToChunk = new Map();
        const chunkIdxById = new Map();
        /** @type {string[]} */ const chunks = raw.chunks || [];
        /** @type {number[]} */ const up = raw.up || [];
        /** @type {string[]} */ const kinds = raw.kinds || [];
        const ids = /** @type {string[]} */ (raw.ids || []);
        const names = /** @type {string[]} */ (raw.names || []);
        const kind = /** @type {number[]} */ (raw.kind || []);
        const chunk = /** @type {number[]} */ (raw.chunk || []);
        const parent = /** @type {number[]} */ (raw.parent || []);
        const layers = raw.layers || {};
        const ageArr = /** @type {number[]} */ (layers.age || []);
        const churnArr = /** @type {number[]} */ (layers.churn || []);
        const testsArr = /** @type {number[]} */ (layers.tests || []);
        const tsArr = /** @type {number[]} */ (raw.ts || []);
        const flatRanges = /** @type {number[]} */ (raw.ranges || []);
        chunks.forEach((cid, i) => chunkIdxById.set(cid, i));
        const idToItemIdx = new Map();
        /** @type {any[]} */ const items = new Array(ids.length);
        for (let i = 0; i < ids.length; ++i) {
          const id = ids[i];
          const nm = names[i] || derivedName(id);
          const k = kinds[kind[i]] || '';
          const ci = chunk[i];
          idToChunk.set(id, ci);
          idToItemIdx.set(id, i);
          items[i] = {
            id,
            name: nm,
            lower: nm.toLowerCase(),
            relLower: id.startsWith('f:') || id.startsWith('s:') ? id.slice(2).toLowerCase() : '',
            kind: k,
            ci,
            parent: parent.length ? parent[i] : -1,
            age: ageArr.length ? ageArr[i] / 100 : 0,
            churn: churnArr.length ? churnArr[i] / 100 : 0,
            tests: testsArr.length ? testsArr[i] / 100 : 0,
            ts: tsArr.length ? tsArr[i] : 0,
          };
        }
        const ranges = new Map();
        for (let i = 0; i < flatRanges.length; i += 3) {
          const id = ids[flatRanges[i]];
          if (id) ranges.set(id, [flatRanges[i + 1], flatRanges[i + 2]]);
        }
        return { rootId: raw.root || rootId, chunks, up, items, idToChunk, idToItemIdx, chunkIdxById, ranges };
      }).catch(err => { staticIdxPromise = null; throw err; });
    }
    const p = staticIdxPromise;
    if (!signal) return p;
    return new Promise((resolve, reject) => {
      if (signal.aborted) return reject(abortErr());
      const onAbort = () => reject(abortErr());
      signal.addEventListener('abort', onAbort, { once: true });
      p.then(d => { signal.removeEventListener('abort', onAbort); resolve(d); }, e => { signal.removeEventListener('abort', onAbort); reject(e); });
    });
  }

  /** Load and cache static links JSON (either full `links.json` or `links-between.json`). */
  function loadStaticLinks(betweenOnly, signal) {
    let p = betweenOnly ? staticLinksBetweenPromise : staticLinksAllPromise;
    if (!p) {
      const url = base + (betweenOnly ? '/links-between.json' : '/links.json');
      p = getJson(url, undefined).catch(err => {
        if (betweenOnly) staticLinksBetweenPromise = null;
        else staticLinksAllPromise = null;
        throw err;
      });
      if (betweenOnly) staticLinksBetweenPromise = p;
      else staticLinksAllPromise = p;
    }
    if (!signal) return p;
    return new Promise((resolve, reject) => {
      if (signal.aborted) return reject(abortErr());
      const onAbort = () => reject(abortErr());
      signal.addEventListener('abort', onAbort, { once: true });
      p.then(d => { signal.removeEventListener('abort', onAbort); resolve(d); }, e => { signal.removeEventListener('abort', onAbort); reject(e); });
    });
  }

  /** Encode `{ from, to, n, kind }` edge records into `Links` wire format. */
  function encodeLinksList(rev, list, extraIds) {
    list.sort((a, b) =>
      (a.from < b.from ? -1 : a.from > b.from ? 1 : 0) ||
      (a.to < b.to ? -1 : a.to > b.to ? 1 : 0) ||
      (a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : 0)
    );
    /** @type {string[]} */ const ids = [];
    const idMap = new Map();
    /** @type {string[]} */ const kinds = [];
    const kindMap = new Map();
    const len = list.length;
    const from = new Array(len), to = new Array(len), n = new Array(len), kind = new Array(len);
    const idxOf = (/** @type {string} */ id) => { let i = idMap.get(id); if (i === undefined) { i = ids.length; ids.push(id); idMap.set(id, i); } return i; };
    const kindOf = (/** @type {string} */ k) => { let i = kindMap.get(k); if (i === undefined) { i = kinds.length; kinds.push(k); kindMap.set(k, i); } return i; };
    for (let i = 0; i < len; ++i) {
      const e = list[i];
      from[i] = idxOf(e.from); to[i] = idxOf(e.to); n[i] = e.n; kind[i] = kindOf(e.kind);
    }
    if (extraIds) for (const mid of extraIds) if (!idMap.has(mid)) ids.push(mid);
    return { v: 1, rev, ids, from, to, n, kind, kinds };
  }

  /** @param {any} idx @param {number} ci */
  function chainFrom(idx, ci) {
    const out = [];
    let cur = ci, guard = 0;
    while (cur >= 0 && cur < idx.chunks.length && ++guard <= 256) {
      out.push(idx.chunks[cur]);
      cur = idx.up[cur];
    }
    out.reverse();
    return out;
  }

  /** @param {string} id @param {AbortSignal} [signal] @returns {Promise<Chunk>} */
  async function chunk(id, signal) {
    const m = await resolveMode(signal);
    const url = m === 'static'
      ? `${base}/chunks/${safeId(id)}.json`
      : `${base}/chunk/${encodeURIComponent(id)}`;
    return getJson(url, signal);
  }

  /** @param {string} id @param {number} [from] @param {AbortSignal} [signal] @returns {Promise<Content>} */
  async function content(id, from = 0, signal) {
    const m = await resolveMode(signal);
    const f = Math.max(0, from | 0);
    if (m === 'server') {
      const url = `${base}/content/${encodeURIComponent(id)}${f ? '?from=' + f : ''}`;
      const c = await getJson(url, signal);
      if (c && c.url && c.url.startsWith('/atlas/')) {
        const originBase = base.endsWith('/atlas') ? base.slice(0, -6) : '';
        if (originBase) { c.url = originBase + c.url; if (c.file) c.file = originBase + c.file; }
      }
      return c;
    }

    id = id.replace(/~written$/, ''); // (files that were written out are as they are in the repository)
    // Static mode: symbols slice their parent file's tokenized content page(s) using ranges from search.json.
    if (id.startsWith('s:')) {
      const idx = await loadStaticIndex(signal);
      const rng = idx.ranges.get(id);
      const hash = id.indexOf('#');
      if (rng && hash > 2) {
        const fileId = 'f:' + id.slice(2, hash);
        const startLine = rng[0], endLine = rng[1], total = Math.max(1, endLine - startLine);
        const sliceStart = Math.min(total, f);
        const sliceEnd = Math.min(total, sliceStart + PAGE_LINES);
        const absStart = startLine + sliceStart, absEnd = startLine + sliceEnd;
        const p0 = Math.floor(absStart / PAGE_LINES), p1 = Math.floor(Math.max(absStart, absEnd - 1) / PAGE_LINES);
        const pages = [];
        for (let p = p0; p <= p1; ++p) pages.push(await getJson(`${base}/content/${safeId(fileId)}.${p}.json`, signal));
        /** @type {string[]} */ const lines = [];
        /** @type {Array<[number, number, number, number]>} */ const spans = [];
        let classes = pages[0] && pages[0].classes || [];
        for (const pg of pages) {
          const pf = pg.from || 0;
          const pl = pg.lines || [];
          for (let i = 0; i < pl.length; ++i) {
            const absL = pf + i;
            if (absL >= absStart && absL < absEnd) lines[absL - absStart] = pl[i];
          }
          for (const sp of pg.spans || []) {
            if (sp[0] >= absStart && sp[0] < absEnd) spans.push([sp[0] - startLine, sp[1], sp[2], sp[3]]);
          }
        }
        return { id, rev: (pages[0] && pages[0].rev) || '', type: 'text', lines, from: sliceStart, total, spans, classes, of: fileId, at: startLine, to: endLine };
      }
    }

    const page = Math.floor(f / PAGE_LINES);
    const c = await getJson(`${base}/content/${safeId(id)}.${page}.json`, signal);
    if (c && c.url && !/^https?:\/\/|^\//.test(c.url)) {
      c.url = base + '/' + c.url; if (c.file) c.file = base + '/' + c.file;
    }
    return c;
  }

  /** @param {string} q @param {number} [limit] @param {AbortSignal} [signal] @returns {Promise<Hit[]>} */
  async function search(q, limit = 30, signal) {
    const m = await resolveMode(signal);
    const cap = Math.max(1, Math.min(200, limit | 0 || 30));
    if (m === 'server') {
      const url = `${base}/search?q=${encodeURIComponent(q)}&limit=${cap}`;
      return getJson(url, signal);
    }
    const clean = String(q || '').trim().toLowerCase();
    if (!clean) return [];
    const idx = await loadStaticIndex(signal);
    const terms = clean.split(/\s+/).filter(Boolean);
    /** @type {Array<{ id: string, name: string, kind: string, ci: number, score: number }>} */ const hits = [];
    for (let i = 0; i < idx.items.length; ++i) {
      const e = idx.items[i];
      let score = 0;
      if (e.lower === clean) score = 100;
      else if (e.lower.startsWith(clean)) score = 82 - Math.min(15, (e.lower.length - clean.length) * 0.3);
      else if (e.lower.includes(clean)) {
        const at = e.lower.indexOf(clean);
        const boundary = at === 0 || /[^a-z0-9]/.test(e.lower[at - 1]);
        score = (boundary ? 68 : 56) - Math.min(12, at * 0.2);
      } else if (e.relLower && e.relLower.includes(clean)) {
        score = 44;
      } else if (terms.length > 1) {
        const hay = e.lower + ' ' + e.relLower;
        let ok = true;
        for (const t of terms) if (!hay.includes(t)) { ok = false; break; }
        if (ok) score = 48;
      }
      if (score <= 0) continue;
      score += (/** @type {any} */ (KIND_RANK)[e.kind] || 0) * 1.5;
      hits.push({ id: e.id, name: e.name, kind: e.kind, ci: e.ci, score });
    }
    hits.sort((a, b) => b.score - a.score || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    return hits.slice(0, cap).map(h => ({
      id: h.id, name: h.name, kind: h.kind, path: chainFrom(idx, h.ci), score: Math.round(h.score * 100) / 100,
    }));
  }

  /** @param {string} id @param {AbortSignal} [signal] @returns {Promise<string[]>} */
  async function pathOf(id, signal) {
    const m = await resolveMode(signal);
    if (m === 'server') {
      return getJson(`${base}/path/${encodeURIComponent(id)}`, signal);
    }
    const idx = await loadStaticIndex(signal);
    const ci = idx.chunkIdxById.has(id) ? idx.chunkIdxById.get(id) : idx.idToChunk.get(id);
    if (ci === undefined) {
      const err = /** @type {any} */ (new Error(`Node not found: ${id}`));
      err.status = 404;
      throw err;
    }
    return chainFrom(idx, ci);
  }

  /**
   * Fetch links for one node id, or between modules (`links()` / `links({ between: [...] })`).
   * @param {string | { between?: string[] } | null} [idOrOpts]
   * @param {AbortSignal} [signal]
   * @returns {Promise<Links>}
   */
  async function links(idOrOpts, signal) {
    const m = await resolveMode(signal);
    const isBetween = idOrOpts == null || idOrOpts === '' || (typeof idOrOpts === 'object' && !Array.isArray(idOrOpts));
    const betweenList = isBetween && idOrOpts && typeof idOrOpts === 'object' && Array.isArray(idOrOpts.between) ? idOrOpts.between : null;

    if (m === 'server') {
      if (isBetween) {
        const q = betweenList && betweenList.length ? encodeURIComponent(betweenList.join(',')) : '';
        return getJson(`${base}/links?between=${q}`, signal);
      }
      return getJson(`${base}/links/${encodeURIComponent(String(idOrOpts))}`, signal);
    }

    // Static mode: product-level between uses precomputed links-between.json directly.
    if (isBetween && (!betweenList || !betweenList.length)) {
      return loadStaticLinks(true, signal);
    }

    const [allLinks, idx] = await Promise.all([loadStaticLinks(false, signal), loadStaticIndex(signal)]);

    // Helper: walk static `parent` indices to find which id in `targetSet` contains `nodeId`.
    const ownerOf = (/** @type {string} */ nodeId, /** @type {Set<string>} */ targetSet, /** @type {Map<string, string>} */ cache) => {
      const hit = cache.get(nodeId);
      if (hit !== undefined) return hit;
      let i = idx.idToItemIdx.get(nodeId);
      let ans = '';
      let guard = 0;
      while (i !== undefined && i >= 0 && i < idx.items.length && ++guard <= 64) {
        const curId = idx.items[i].id;
        if (targetSet.has(curId)) { ans = curId; break; }
        i = idx.items[i].parent;
      }
      cache.set(nodeId, ans);
      return ans;
    };

    if (isBetween && betweenList) {
      const mods = betweenList.filter(id => idx.idToItemIdx.has(id));
      const modSet = new Set(mods);
      const cache = new Map();
      const agg = new Map();
      for (let e = 0; e < allLinks.from.length; ++e) {
        const mFrom = ownerOf(allLinks.ids[allLinks.from[e]], modSet, cache);
        if (!mFrom) continue;
        const mTo = ownerOf(allLinks.ids[allLinks.to[e]], modSet, cache);
        if (!mTo || mTo === mFrom) continue;
        const k = allLinks.kinds[allLinks.kind[e]] || '';
        const key = mFrom + '|' + mTo + '|' + k;
        const prev = agg.get(key);
        if (prev) prev.n += allLinks.n[e] || 1;
        else agg.set(key, { from: mFrom, to: mTo, kind: k, n: allLinks.n[e] || 1 });
      }
      return encodeLinksList(allLinks.rev, [...agg.values()], mods);
    }

    const targetId = String(idOrOpts);
    if (!idx.idToItemIdx.has(targetId)) {
      const err = /** @type {any} */ (new Error(`Node not found: ${targetId}`));
      err.status = 404;
      throw err;
    }
    const targetSet = new Set([targetId]);
    const cache = new Map();
    const list = [];
    for (let e = 0; e < allLinks.from.length; ++e) {
      const u = allLinks.ids[allLinks.from[e]];
      const v = allLinks.ids[allLinks.to[e]];
      const uIn = ownerOf(u, targetSet, cache) === targetId;
      const vIn = ownerOf(v, targetSet, cache) === targetId;
      if (uIn === vIn) continue;
      list.push({ from: u, to: v, n: allLinks.n[e] || 1, kind: allLinks.kinds[allLinks.kind[e]] || '' });
    }
    return encodeLinksList(allLinks.rev, list, null);
  }

  /**
   * Evaluate a `Scope` against the server (`POST /atlas/scope`) or static `search.json`.
   * @param {Scope} s
   * @param {AbortSignal} [signal]
   * @returns {Promise<Found>}
   */
  async function scope(s, signal) {
    const m = await resolveMode(signal);
    if (m === 'server') {
      return fetchJson(`${base}/scope`, signal, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(s || {}),
      });
    }
    const idx = await loadStaticIndex(signal);
    const scopeLib = /** @type {any} */ (root).S88AtlasScope;
    if (scopeLib && typeof scopeLib.matchStatic === 'function') {
      return scopeLib.matchStatic(idx, s || {});
    }
    // Inline fallback when scope.js is not loaded alongside source-http.js.
    const q = s && typeof s === 'object' ? s : {};
    const withinSet = Array.isArray(q.within) && q.within.length ? new Set(q.within) : null;
    const kindsSet = Array.isArray(q.kinds) && q.kinds.length ? new Set(q.kinds) : null;
    const terms = typeof q.words === 'string' && q.words.trim() ? q.words.trim().toLowerCase().split(/\s+/).filter(Boolean) : null;
    const layerSpec = q.layer && typeof q.layer.name === 'string' && Number.isFinite(q.layer.min) ? q.layer : null;
    const sinceSec = Number.isFinite(q.since) && /** @type {number} */ (q.since) > 0 ? (/** @type {number} */ (q.since) >= 1e11 ? /** @type {number} */ (q.since) / 1000 : /** @type {number} */ (q.since)) : 0;
    const items = idx.items;
    const memo = withinSet ? new Int8Array(items.length).fill(-1) : null;
    const inWithin = (/** @type {number} */ i) => {
      if (!withinSet) return true;
      if (memo[i] >= 0) return memo[i] === 1;
      let ans = withinSet.has(items[i].id) ? 1 : 0;
      if (!ans && items[i].parent >= 0) ans = inWithin(items[i].parent) ? 1 : 0;
      memo[i] = ans;
      return ans === 1;
    };
    /** @type {string[]} */ const ids = [];
    /** @type {Record<string, number>} */ const under = Object.create(null);
    for (let i = 0; i < items.length; ++i) {
      const e = items[i];
      if (e.id === idx.rootId && !(withinSet && withinSet.has(e.id)) && !(kindsSet && kindsSet.has('system'))) continue;
      if (withinSet && !inWithin(i)) continue;
      if (kindsSet && !kindsSet.has(e.kind)) continue;
      if (terms) {
        const hay = e.lower + ' ' + e.relLower + ' ' + e.id.toLowerCase();
        let ok = true;
        for (let t = 0; t < terms.length; ++t) if (!hay.includes(terms[t])) { ok = false; break; }
        if (!ok) continue;
      }
      if (layerSpec) {
        const val = layerSpec.name === 'age' ? e.age : layerSpec.name === 'churn' ? e.churn : layerSpec.name === 'tests' ? e.tests : NaN;
        if (!Number.isFinite(val) || val < layerSpec.min) continue;
      }
      if (q.doing === true || q.running === true || q.notes === true) continue;
      if (sinceSec > 0 && (!e.ts || e.ts < sinceSec)) continue;
      ids.push(e.id);
      let p = e.parent, guard = 0;
      while (p >= 0 && p < items.length && ++guard <= 64) {
        const pid = items[p].id;
        under[pid] = (under[pid] || 0) + 1;
        p = items[p].parent;
      }
    }
    ids.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    return { total: ids.length, ids, under };
  }

  /**
   * Subscribe to server-sent change and live events when connected to a live server.
   * Uses EventSource when present, falling back to a streaming fetch reader in environments without EventSource.
   * @param {(ids: string[]) => void} changed
   * @param {(event: LiveEvent) => void} [live]
   */
  function watch(changed, live) {
    if (mode === 'static') return () => {};
    let stopped = false;
    /** @type {any} */ let es = null;
    /** @type {AbortController | null} */ let ac = null;
    /** @type {any} */ let retryTimer = null;

    const dispatch = (/** @type {string} */ evType, /** @type {string} */ rawData) => {
      if (stopped || !rawData) return;
      try {
        const data = JSON.parse(rawData);
        if (evType === 'changed' && Array.isArray(data.ids)) changed(data.ids);
        else if (evType === 'live' && live && typeof data.id === 'string') live(data);
      } catch { /* ignore malformed event */ }
    };

    const startFetchStream = () => {
      if (stopped) return;
      ac = new AbortController();
      doFetch(base + '/events', { signal: ac.signal, headers: { Accept: 'text/event-stream' } }).then(async res => {
        if (stopped || !res.ok || !res.body) return;
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = '';
        while (!stopped) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let sep;
          while ((sep = buf.indexOf('\n\n')) >= 0) {
            const block = buf.slice(0, sep);
            buf = buf.slice(sep + 2);
            let evType = 'message', dataLines = [];
            for (const line of block.split('\n')) {
              if (line.startsWith('event:')) evType = line.slice(6).trim();
              else if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart());
            }
            if (dataLines.length) dispatch(evType, dataLines.join('\n'));
          }
        }
      }).catch(() => {}).finally(() => {
        if (!stopped) retryTimer = setTimeout(startFetchStream, 500);
      });
    };

    const connect = () => {
      if (stopped) return;
      if (ES) {
        es = new ES(base + '/events');
        es.addEventListener('changed', (/** @type {any} */ e) => dispatch('changed', e.data));
        es.addEventListener('live', (/** @type {any} */ e) => dispatch('live', e.data));
      } else {
        startFetchStream();
      }
    };

    if (mode === 'server') {
      connect();
    } else {
      resolveMode(undefined).then(m => { if (!stopped && m === 'server') connect(); }).catch(() => {});
    }

    return () => {
      stopped = true;
      if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
      if (es) { try { es.close(); } catch { /* ignore */ } es = null; }
      if (ac) { try { ac.abort(); } catch { /* ignore */ } ac = null; }
    };
  }

  // --- live collaboration: people, notes, news, presence, doing, proposals, reviews ---

  /** @param {Record<string, string>} [extra] */
  function authHeaders(extra) {
    const h = /** @type {Record<string, string>} */ (Object.assign({}, extra || {}));
    if (authToken) h.Authorization = 'Bearer ' + authToken;
    return h;
  }

  /** @param {string} url @param {string} method @param {any} [payload] @param {AbortSignal} [signal] */
  async function sendJson(url, method, payload, signal) {
    /** @type {RequestInit} */
    const init = {
      method,
      headers: authHeaders(payload !== undefined ? { 'Content-Type': 'application/json' } : undefined),
    };
    if (payload !== undefined) init.body = JSON.stringify(payload);
    if (signal) init.signal = signal;
    const res = await doFetch(url, init);
    if (res.ok) return await res.json();
    const err = /** @type {any} */ (new Error(`HTTP ${res.status} for ${url}`));
    err.status = res.status;
    try { err.body = await res.json(); } catch { /* ignore */ }
    throw err;
  }

  /** @param {string} url @param {AbortSignal} [signal] */
  async function getLiveJson(url, signal) {
    if (!authToken) return getJson(url, signal);
    const init = /** @type {RequestInit} */ ({ headers: authHeaders() });
    if (signal) init.signal = signal;
    const res = await doFetch(url, init);
    if (res.ok) return await res.json();
    const err = /** @type {any} */ (new Error(`HTTP ${res.status} for ${url}`));
    err.status = res.status;
    throw err;
  }

  /** @param {AbortSignal} [signal] @returns {Promise<Person[]>} */
  async function people(signal) {
    if ((await resolveMode(signal)) === 'static') return [];
    return getLiveJson(base + '/people', signal);
  }

  /** @param {string} [id] @param {AbortSignal} [signal] @returns {Promise<Note[]>} */
  async function notes(id, signal) {
    if ((await resolveMode(signal)) === 'static') return [];
    const url = id ? `${base}/notes?on=${encodeURIComponent(id)}` : `${base}/notes`;
    return getLiveJson(url, signal);
  }

  /** @param {number} [since] @param {AbortSignal} [signal] @returns {Promise<Doing[]>} */
  async function news(since, signal) {
    if ((await resolveMode(signal)) === 'static') return [];
    const url = since != null && Number.isFinite(since) ? `${base}/news?since=${Math.floor(since)}` : `${base}/news`;
    return getLiveJson(url, signal);
  }

  /** what someone has changed in a file and not yet given in: its first lines, and what they are in. null: it cannot be known, or not by this person
   * @param {string} who @param {string} id @returns {Promise<any>} */
  async function changed(who, id) {
    try {
      if ((await resolveMode()) === 'static') return null;
      return await getLiveJson(`${base}/changed?who=${encodeURIComponent(who)}&id=${encodeURIComponent(id)}`);
    } catch { return null; }
  }

  /**
   * Phone-first catch-up after sleeping/disconnecting: returns at most 50 missed items after `afterSeq`
   * plus the count of remaining skipped items (`more`) and the latest `seq`.
   * @param {number} afterSeq @param {number} [limit] @param {AbortSignal} [signal]
   * @returns {Promise<{ seq: number, items: Array<{ seq: number, type: string, data: any, at: number }>, more: number, total: number }>}
   */
  async function missed(afterSeq, limit = 50, signal) {
    if ((await resolveMode(signal)) === 'static') return { seq: 0, items: [], more: 0, total: 0 };
    const a = Math.max(0, Math.floor(Number(afterSeq) || 0));
    const cap = Math.max(1, Math.min(50, Math.floor(Number(limit) || 50)));
    return getLiveJson(`${base}/missed?after=${a}&limit=${cap}`, signal);
  }

  /** @param {Partial<Doing> & { file?: string, command?: string }} doing @param {AbortSignal} [signal] */
  function sendDoing(doing, signal) {
    return sendJson(base + '/doing', 'POST', doing, signal);
  }

  /** @param {Partial<Presence> & { leave?: boolean, conn?: string }} p @param {AbortSignal} [signal] */
  function sendPresence(p, signal) {
    return sendJson(base + '/presence', 'POST', p, signal);
  }

  /** @param {Record<string, any>} note @param {AbortSignal} [signal] */
  function sendNote(note, signal) {
    return sendJson(base + '/notes', 'POST', note, signal);
  }

  /**
   * What a model wrote back, as JSON Lines: all of it is kept or none. A refusal says which line it was.
   * @param {string} answers @param {AbortSignal} [signal] @returns {Promise<{ ok: true, count: number }>}
   */
  async function answer(answers, signal) {
    try {
      return await sendJson(base + '/notes/answer', 'POST', { answers }, signal);
    } catch (err) {
      const e = /** @type {any} */ (err);
      if (typeof e?.body?.error === 'string') e.message = e.body.error;
      throw e;
    }
  }

  /** @param {string} id @param {AbortSignal} [signal] */
  function resolveNote(id, signal) {
    return sendJson(`${base}/notes/${encodeURIComponent(id)}/resolve`, 'POST', {}, signal);
  }

  /** @param {string} id @param {AbortSignal} [signal] */
  function reopenNote(id, signal) {
    return sendJson(`${base}/notes/${encodeURIComponent(id)}/reopen`, 'POST', {}, signal);
  }

  /** @param {string} id @param {AbortSignal} [signal] */
  function deleteNote(id, signal) {
    return sendJson(`${base}/notes/${encodeURIComponent(id)}`, 'DELETE', undefined, signal);
  }

  /** @param {string} id @param {string} text @param {AbortSignal} [signal] */
  function propose(id, text, signal) {
    return sendJson(base + '/proposals', 'POST', { id, text }, signal);
  }

  /** @param {string} changeId @param {'accept' | 'reject' | 'comment'} verdict @param {string} [text] @param {AbortSignal} [signal] */
  function review(changeId, verdict, text, signal) {
    return sendJson(base + '/reviews', 'POST', { change_id: changeId, verdict, text }, signal);
  }

  /** @param {Record<string, any>} payload @param {AbortSignal} [signal] */
  function sendPerson(payload, signal) {
    return sendJson(base + '/people', 'POST', payload, signal);
  }

  /** @param {AbortSignal} [signal] */
  async function rooms(signal) {
    if ((await resolveMode(signal)) === 'static') return [];
    return getLiveJson(base + '/rooms', signal);
  }

  /** @param {string} placeId @param {string} [name] @param {AbortSignal} [signal] */
  function ensureRoom(placeId, name, signal) {
    return sendJson(base + '/rooms', 'POST', { place_id: placeId, name }, signal);
  }

  /**
   * List or search chat messages (room, thread, place, or full-text query `q`).
   * @param {{ room?: string, thread?: string, place?: string, q?: string, limit?: number }} [filter]
   * @param {AbortSignal} [signal]
   */
  async function messages(filter, signal) {
    if ((await resolveMode(signal)) === 'static') return [];
    const f = filter || {};
    const qs = [];
    if (f.room) qs.push('room=' + encodeURIComponent(f.room));
    if (f.thread) qs.push('thread=' + encodeURIComponent(f.thread));
    if (f.place) qs.push('place=' + encodeURIComponent(f.place));
    if (f.q) qs.push('q=' + encodeURIComponent(f.q));
    if (f.limit) qs.push('limit=' + Math.floor(f.limit));
    const url = qs.length ? `${base}/messages?${qs.join('&')}` : `${base}/messages`;
    return getLiveJson(url, signal);
  }

  /** @param {Record<string, any>} msg @param {AbortSignal} [signal] */
  function sendMessage(msg, signal) {
    return sendJson(base + '/messages', 'POST', msg, signal);
  }

  /** @param {string} id @param {string} text @param {AbortSignal} [signal] */
  function editMessage(id, text, signal) {
    return sendJson(`${base}/messages/${encodeURIComponent(id)}`, 'PATCH', { text }, signal);
  }

  /** @param {string} id @param {AbortSignal} [signal] */
  function deleteMessage(id, signal) {
    return sendJson(`${base}/messages/${encodeURIComponent(id)}`, 'DELETE', undefined, signal);
  }

  /** @param {AbortSignal} [signal] */
  async function unread(signal) {
    if ((await resolveMode(signal)) === 'static') return { last_seen_seq: 0, seq: 0, unread: 0 };
    return getLiveJson(base + '/unread', signal);
  }

  /** @param {number} [seq] @param {AbortSignal} [signal] */
  function markSeen(seq, signal) {
    return sendJson(base + '/unread', 'POST', seq != null ? { seq } : {}, signal);
  }

  /**
   * Connect to `/atlas/ws` when WebSocket is available, falling back cleanly to SSE + POST when it is unavailable
   * or the first try is refused. A line that was open and is lost is opened again by itself, waiting longer each
   * time, and asks for what it missed by sequence. `handlers.state({ state: 'open' | 'down' | 'refused' })` says so.
   * A page is never told of a server that went away without a word (a laptop that slept, a changed network), so it
   * asks: a small message every `beatMs`, and a line that says nothing for a whole beat is given up.
   * @param {Record<string, (data: any) => void>} handlers
   * @param {{ after?: number, retryMs?: number, beatMs?: number, WebSocket?: any }} [connOpts]
   */
  function connectLive(handlers, connOpts) {
    const cOpts = connOpts || {};
    const h = handlers || {};
    const WS = cOpts.WebSocket !== undefined
      ? cOpts.WebSocket
      : (typeof WebSocket !== 'undefined' ? WebSocket : null);
    const retryMs = cOpts.retryMs != null ? cOpts.retryMs : 500;
    const beatMs = cOpts.beatMs != null ? cOpts.beatMs : 20000;
    const longestRetryMs = Math.max(retryMs, 15000);
    let lastSeq = Number.isFinite(cOpts.after) ? Math.max(0, Math.floor(/** @type {number} */ (cOpts.after))) : 0;
    let stopped = false;
    let fellBack = false;
    let everOpened = false;
    let tries = 0;
    let heard = true;
    /** @type {any} */ let sock = null;
    /** @type {any} */ let retryTimer = null;
    /** @type {any} */ let beatTimer = null;
    /** @type {any} */ let wakeTimer = null;
    /** @type {(() => void) | null} */ let stopSse = null;

    const say = (/** @type {string} */ state) => {
      if (stopped) return;
      if (typeof h['*'] === 'function') h['*']({ type: 'state', state });
      if (typeof h.state === 'function') h.state({ state });
    };

    const fallback = () => {
      if (stopped || fellBack) return;
      fellBack = true;
      stopSse = watchLive(h, { after: lastSeq, retryMs: cOpts.retryMs });
    };

    // (the address as a page writes it, `atlas/` or `/atlas`, is of the page's own server)
    const httpBase = () => {
      if (/^https?:\/\//i.test(base)) return base;
      if (typeof location === 'undefined' || !/^https?:$/.test(location.protocol)) return '';
      return new URL(base, location.href).href.replace(/\/$/, '');
    };

    const wsUrl = () => {
      const qs = [];
      if (lastSeq > 0) qs.push('after=' + lastSeq);
      if (authToken) qs.push('token=' + encodeURIComponent(authToken));
      const at = httpBase().replace(/^http/i, 'ws') + '/ws';
      return qs.length ? `${at}?${qs.join('&')}` : at;
    };

    const lost = (/** @type {any} */ s, reason = '') => {
      // (a socket given up still closes later, and by then there may be another)
      if (stopped || s !== sock) return;
      sock = null;
      clearInterval(beatTimer);
      clearTimeout(wakeTimer);
      if (!everOpened) { fallback(); return; }
      if (reason === 'invitation taken back') { say('refused'); return; }
      say('down');
      const wait = Math.min(longestRetryMs, retryMs * 2 ** Math.min(tries, 10));
      ++tries;
      // (not all at the same moment, when it was the server that went)
      retryTimer = setTimeout(dial, wait * (0.5 + Math.random() / 2));
    };

    const giveUp = (/** @type {any} */ s) => {
      try { s.close(); } catch { /* it is gone already */ }
      lost(s);
    };

    const ask = (/** @type {any} */ s) => {
      heard = false;
      try { s.send('{"type":"ping"}'); } catch { /* its close says so */ }
    };

    const dial = () => {
      if (stopped) return;
      /** @type {any} */ let s;
      try {
        s = new WS(wsUrl());
      } catch {
        // (an address it will not take: no later try is any different)
        if (!everOpened) fallback(); else say('refused');
        return;
      }
      sock = s;
      heard = true;
      // (opening takes time too, and one that never opens is lost as well)
      beatTimer = setInterval(() => {
        if (!heard) { giveUp(s); return; }
        if (s.readyState === 1) ask(s); else heard = false;
      }, beatMs);
      s.addEventListener('open', () => {
        if (s !== sock || stopped) return;
        everOpened = true;
        heard = true;
        say('open');
      });
      s.addEventListener('message', (/** @type {any} */ e) => {
        if (stopped || s !== sock) return;
        heard = true;
        tries = 0;
        /** @type {any} */ let msg;
        try { msg = JSON.parse(String(e.data || '')); } catch { return; }
        // (hello says where the server is, not what has come: what was missed is on its way behind it)
        const waits = msg.type === 'hello' && lastSeq > 0 && msg.seq > lastSeq;
        if (Number.isFinite(msg.seq) && msg.seq > lastSeq && !waits) lastSeq = msg.seq;
        // (one who wants all of it, whatever it is called: the direct lines between pages, peer-link.js)
        if (typeof h['*'] === 'function') {
          try { h['*'](msg); } catch (err) { console.error(err); }
        }
        const fn = h[msg.type];
        if (typeof fn !== 'function') return;
        try { fn(msg.data !== undefined ? msg.data : msg); } catch (err) { console.error(err); }
      });
      s.addEventListener('error', () => { if (!everOpened) lost(s); });
      s.addEventListener('close', (/** @type {any} */ e) => lost(s, e && e.reason));
    };

    // Waking up, or a network come back: do not wait for the beat to find out.
    const wake = () => {
      if (stopped || fellBack || (typeof document !== 'undefined' && document.visibilityState === 'hidden')) return;
      if (!sock) {
        if (everOpened && retryTimer) { clearTimeout(retryTimer); retryTimer = null; dial(); }
        return;
      }
      const s = sock;
      if (s.readyState !== 1) return;
      ask(s);
      clearTimeout(wakeTimer);
      wakeTimer = setTimeout(() => { if (!heard && s === sock) giveUp(s); }, Math.min(beatMs, 4000));
    };
    const page = typeof window !== 'undefined' && typeof document !== 'undefined';
    if (page) {
      window.addEventListener('online', wake);
      document.addEventListener('visibilitychange', wake);
    }

    if (WS && mode !== 'static' && httpBase()) dial(); else fallback();

    return {
      send(/** @type {Record<string, any>} */ obj) {
        if (sock && sock.readyState === 1) {
          sock.send(JSON.stringify(obj));
          return Promise.resolve({ ok: true, via: 'ws' });
        }
        if (obj.type === 'presence') return sendPresence(obj);
        if (obj.type === 'typing') return sendJson(base + '/typing', 'POST', obj);
        if (obj.type === 'chat') return sendMessage(obj);
        if (obj.type === 'note') return sendNote(obj);
        if (obj.type === 'edit') return editMessage(obj.id, obj.text);
        if (obj.type === 'delete') return deleteMessage(obj.id);
        if (obj.type === 'doing') return sendDoing(obj);
        if (obj.type === 'seen') return markSeen(obj.seq);
        return Promise.resolve({ ok: false });
      },
      /** Whether the WebSocket is open now: what cannot go by a plain request (signalling) needs it. */
      get open() {
        return !!sock && sock.readyState === 1;
      },
      close() {
        stopped = true;
        clearTimeout(retryTimer);
        clearInterval(beatTimer);
        clearTimeout(wakeTimer);
        if (page) {
          window.removeEventListener('online', wake);
          document.removeEventListener('visibilitychange', wake);
        }
        if (sock) { try { sock.close(1000); } catch { /* ignore */ } sock = null; }
        if (stopSse) { stopSse(); stopSse = null; }
      },
    };
  }

  /**
   * Subscribe to the unified /atlas/live SSE stream (hello, missed, doing, presence, note, people, proposal, review, changed, live).
   * Tracks the last sequence number so a phone waking from sleep reconnects with ?after=<seq> / Last-Event-ID
   * and receives at most 50 missed items plus the remaining count.
   * @param {Record<string, (data: any) => void>} handlers
   * @param {{ after?: number, retryMs?: number }} [watchOpts]
   */
  function watchLive(handlers, watchOpts) {
    if (mode === 'static') return () => {};
    const h = handlers || {};
    const retryMs = watchOpts && watchOpts.retryMs != null ? watchOpts.retryMs : 500;
    let lastSeq = watchOpts && Number.isFinite(watchOpts.after) ? Math.max(0, Math.floor(/** @type {number} */ (watchOpts.after))) : 0;
    let stopped = false;
    /** @type {any} */ let es = null;
    /** @type {AbortController | null} */ let ac = null;
    /** @type {any} */ let retryTimer = null;
    const events = ['hello', 'missed', 'doing', 'presence', 'typing', 'message', 'message.edit', 'message.delete',
      'note', 'people', 'proposal', 'review', 'changed', 'live'];

    const dispatch = (/** @type {string} */ evType, /** @type {string} */ rawData, /** @type {string} */ evId) => {
      if (stopped || !rawData) return;
      // (hello says where the server is, not what has come: what was missed is on its way behind it)
      if (evId && (evType !== 'hello' || !lastSeq)) {
        const n = parseInt(evId, 10);
        if (Number.isFinite(n) && n > lastSeq) lastSeq = n;
      }
      try {
        const data = JSON.parse(rawData);
        if (evType === 'missed' && data && Number.isFinite(data.seq) && data.seq > lastSeq) {
          lastSeq = data.seq;
        }
        const fn = h[evType];
        if (typeof fn === 'function') fn(evType === 'changed' && Array.isArray(data.ids) ? data.ids : data);
      } catch { /* ignore malformed event */ }
    };

    const liveUrl = () => {
      const qs = [];
      if (lastSeq > 0) qs.push('after=' + lastSeq);
      if (authToken && ES) qs.push('token=' + encodeURIComponent(authToken));
      return qs.length ? `${base}/live?${qs.join('&')}` : `${base}/live`;
    };

    const startFetchStream = () => {
      if (stopped) return;
      ac = new AbortController();
      const hdrs = authHeaders({ Accept: 'text/event-stream' });
      if (lastSeq > 0) hdrs['Last-Event-ID'] = String(lastSeq);
      doFetch(liveUrl(), {
        signal: ac.signal,
        headers: hdrs,
      }).then(async res => {
        if (stopped || !res.ok || !res.body) return;
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = '';
        while (!stopped) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let sep;
          while ((sep = buf.indexOf('\n\n')) >= 0) {
            const block = buf.slice(0, sep);
            buf = buf.slice(sep + 2);
            let evType = 'message', evId = '', dataLines = [];
            for (const line of block.split('\n')) {
              if (line.startsWith('event:')) evType = line.slice(6).trim();
              else if (line.startsWith('id:')) evId = line.slice(3).trim();
              else if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart());
            }
            if (dataLines.length) dispatch(evType, dataLines.join('\n'), evId);
          }
        }
      }).catch(() => {}).finally(() => {
        if (!stopped) retryTimer = setTimeout(startFetchStream, retryMs);
      });
    };

    const connect = () => {
      if (stopped) return;
      if (ES) {
        es = new ES(liveUrl());
        for (const ev of events) {
          es.addEventListener(ev, (/** @type {any} */ e) => dispatch(ev, e.data, e.lastEventId || ''));
        }
      } else {
        startFetchStream();
      }
    };

    if (mode === 'server') connect();
    else resolveMode(undefined).then(m => { if (!stopped && m === 'server') connect(); }).catch(() => {});

    return () => {
      stopped = true;
      if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
      if (es) { try { es.close(); } catch { /* ignore */ } es = null; }
      if (ac) { try { ac.abort(); } catch { /* ignore */ } ac = null; }
    };
  }
  // --- end live collaboration ---

  const source = {
    root: rootId, chunk, content, search, path: pathOf, watch, picture, links, scope,
    people, notes, news, changed, missed, rooms, ensureRoom, messages, sendMessage,
    editMessage, deleteMessage, unread, markSeen, sendDoing, sendPresence,
    sendNote, answer, resolveNote, reopenNote, deleteNote, propose, review, sendPerson,
    watchLive, connectLive, liveMode: () => resolveMode(),
  };
  /** The first level laid another way (tools/atlas/index.mjs VIEWS): the same source with another first chunk. */
  const turned = (/** @type {{ turn: string, tall: boolean }} */ how) => {
    const top = rootId + (how.turn ? '~' + how.turn : '') + (how.tall ? '~tall' : '');
    return top === rootId ? { ...source, turned } : { ...source, turned, root: top, path: async (/** @type {string} */ id) => { const p = await pathOf(id); return p.map(k => k === rootId ? top : k); } };
  };
  return { ...source, turned };
}

const api = { create, safeId };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
/** @type {any} */ (root).S88AtlasSourceHttp = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
