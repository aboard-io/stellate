// @ts-check
// HTTP AND STATIC SOURCE FOR THE ATLAS (ui/lib/atlas/index.d.ts: Source). Talks to either the live server
// (tools/atlas/server.mjs) or static exported files (tools/atlas/export.mjs), with retries, escaped ids,
// and no DOM dependency: only fetch, and EventSource when available. MIT
(function (root) {
'use strict';
/** @typedef {import('./index').Chunk} Chunk */
/** @typedef {import('./index').Content} Content */
/** @typedef {import('./index').Hit} Hit */
/** @typedef {import('./index').LiveEvent} LiveEvent */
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

  /** Fetch JSON with bounded retries on network / 5xx / 429 errors, failing fast on 4xx or abort.
   * @param {string} url @param {AbortSignal | undefined} signal */
  async function getJson(url, signal) {
    let lastErr;
    for (let attempt = 0; attempt < tries; ++attempt) {
      if (signal && signal.aborted) throw abortErr();
      try {
        const res = await doFetch(url, signal ? { signal } : undefined);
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
        const flatRanges = /** @type {number[]} */ (raw.ranges || []);
        chunks.forEach((cid, i) => chunkIdxById.set(cid, i));
        /** @type {any[]} */ const items = new Array(ids.length);
        for (let i = 0; i < ids.length; ++i) {
          const id = ids[i];
          const nm = names[i] || derivedName(id);
          const k = kinds[kind[i]] || '';
          const ci = chunk[i];
          idToChunk.set(id, ci);
          items[i] = { id, name: nm, lower: nm.toLowerCase(), relLower: id.startsWith('f:') || id.startsWith('s:') ? id.slice(2).toLowerCase() : '', kind: k, ci };
        }
        const ranges = new Map();
        for (let i = 0; i < flatRanges.length; i += 3) {
          const id = ids[flatRanges[i]];
          if (id) ranges.set(id, [flatRanges[i + 1], flatRanges[i + 2]]);
        }
        return { chunks, up, items, idToChunk, chunkIdxById, ranges };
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
   * Connect to `/atlas/ws` when WebSocket is available, falling back cleanly to SSE + POST
   * when WebSocket is unavailable or refused. Returns `{ send, close }`.
   * @param {Record<string, (data: any) => void>} handlers
   * @param {{ after?: number, retryMs?: number, WebSocket?: any }} [connOpts]
   */
  function connectLive(handlers, connOpts) {
    const cOpts = connOpts || {};
    const h = handlers || {};
    const WS = cOpts.WebSocket !== undefined
      ? cOpts.WebSocket
      : (typeof WebSocket !== 'undefined' ? WebSocket : null);
    let lastSeq = Number.isFinite(cOpts.after) ? Math.max(0, Math.floor(/** @type {number} */ (cOpts.after))) : 0;
    let stopped = false;
    let fellBack = false;
    /** @type {any} */ let sock = null;
    /** @type {(() => void) | null} */ let stopSse = null;

    const fallback = () => {
      if (stopped || fellBack) return;
      fellBack = true;
      stopSse = watchLive(h, { after: lastSeq, retryMs: cOpts.retryMs });
    };

    const wsUrl = () => {
      const httpBase = base.replace(/^http/i, 'ws');
      const qs = [];
      if (lastSeq > 0) qs.push('after=' + lastSeq);
      if (authToken) qs.push('token=' + encodeURIComponent(authToken));
      return qs.length ? `${httpBase}/ws?${qs.join('&')}` : `${httpBase}/ws`;
    };

    if (WS && mode !== 'static' && /^https?:\/\//i.test(base)) {
      let opened = false;
      try {
        sock = new WS(wsUrl());
        sock.addEventListener('open', () => { opened = true; });
        sock.addEventListener('message', (/** @type {any} */ e) => {
          if (stopped) return;
          try {
            const msg = JSON.parse(String(e.data || ''));
            if (Number.isFinite(msg.seq) && msg.seq > lastSeq) lastSeq = msg.seq;
            const fn = h[msg.type];
            if (typeof fn === 'function') fn(msg.data !== undefined ? msg.data : msg);
          } catch { /* ignore malformed frame */ }
        });
        sock.addEventListener('error', () => { if (!opened) fallback(); });
        sock.addEventListener('close', () => { if (!opened && !stopped) fallback(); });
      } catch {
        fallback();
      }
    } else {
      fallback();
    }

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
      close() {
        stopped = true;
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
    const events = ['hello', 'missed', 'doing', 'presence', 'note', 'people', 'proposal', 'review', 'changed', 'live'];

    const dispatch = (/** @type {string} */ evType, /** @type {string} */ rawData, /** @type {string} */ evId) => {
      if (stopped || !rawData) return;
      if (evId) {
        const n = parseInt(evId, 10);
        if (Number.isFinite(n) && n > lastSeq) lastSeq = n;
      }
      try {
        const data = JSON.parse(rawData);
        if ((evType === 'hello' || evType === 'missed') && data && Number.isFinite(data.seq) && data.seq > lastSeq) {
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
    root: rootId, chunk, content, search, path: pathOf, watch, picture,
    people, notes, news, missed, rooms, ensureRoom, messages, sendMessage,
    editMessage, deleteMessage, unread, markSeen, sendDoing, sendPresence,
    sendNote, resolveNote, reopenNote, deleteNote, propose, review, sendPerson,
    watchLive, connectLive,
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
