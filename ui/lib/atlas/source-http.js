// @ts-check
// HTTP AND STATIC SOURCE FOR THE ATLAS (ui/lib/atlas/index.d.ts: Source). Talks to either the live server
// (tools/atlas/server.mjs) or static exported files (tools/atlas/export.mjs), with retries, escaped ids,
// and no DOM dependency: only fetch, and EventSource when available. MIT
import * as Scope from './scope.js';
/** @typedef {import('./index.js').Chunk} Chunk */
/** @typedef {import('./index.js').Content} Content */
/** @typedef {import('./index.js').Found} Found */
/** @typedef {import('./index.js').Hit} Hit */
/** @typedef {import('./index.js').Links} Links */
/** @typedef {import('./index.js').LiveEvent} LiveEvent */
/** @typedef {import('./index.js').Scope} Scope */
/** @typedef {import('./index.js').Source} Source */
/** @typedef {import('./index.js').MoreSource} MoreSource */
/** @typedef {import('./index.js').Doing} Doing */
/** @typedef {import('./index.js').Person} Person */
/** @typedef {import('./index.js').Presence} Presence */
/** @typedef {import('./index.js').Note} Note */
/** how a source is reached. EventSource: null for none, and the events are read by fetch
 * @typedef {{ mode?: 'auto' | 'server' | 'static' | undefined, root?: string | undefined, tries?: number | undefined, retryDelay?: number | undefined, token?: string | undefined, fetch?: typeof fetch | undefined, EventSource?: typeof EventSource | null | undefined }} HttpOptions */
/** what a server, or the files of an export, are asked by here @typedef {ReturnType<typeof create>} HttpSource */
/** search.json, as tools/atlas/export.mjs writes it: by column. ranges: threes of a thing, its first line and its end
 * @typedef {{ root?: string, chunks?: string[], up?: number[], kinds?: string[], ids?: string[], names?: string[], kind?: number[], chunk?: number[], parent?: number[], layers?: { age?: number[], churn?: number[], tests?: number[] }, ts?: number[], ranges?: number[] }} Exported */
/** the same, to be looked things up in. ci: the number of its chunk
 * @typedef {{ rootId: string, chunks: string[], up: number[], items: (import('./scope.js').StaticItem & { ci: number })[], idToChunk: Map<string, number>, idToItemIdx: Map<string, number>, chunkIdxById: Map<string, number>, ranges: Map<string, [from: number, to: number]> }} Index */
/** one connection, before it is written by column @typedef {{ from: string, to: string, n: number, kind: string }} Edge */

// What tools/atlas/live.mjs answers and tells
/** @typedef {{ id: string, by: string, text: string, created_at: string, room_id?: string, thread_id?: string, parent_id?: string, refs?: string[], mentions?: string[], change_ids?: string[], edited_at?: string, deleted_at?: string }} Message */
/** @typedef {{ id: string, name: string, place_id: string | null, topic: string, created_at: string }} Room */
/** @typedef {{ id: string, on: string, change_id: string, by: string, verdict: Verdict, text: string, created_at: string }} Review */
/** @typedef {'accept' | 'reject' | 'comment'} Verdict */
/** @typedef {{ id: string, on: string, author: string, text: string, hash: string, seq: number, status: 'pending' | 'accepted' | 'rejected', reviews: Review[], created_at: string }} Proposal */
/** what a review came to @typedef {{ review: Review, proposal: Proposal, note: Note | null }} Reviewed */
/** a message that was sent or changed @typedef {{ message: Message, refs: string[], mentions: string[], seq?: number }} Sent */
/** @typedef {{ last_seen_seq: number, seq: number, unread: number }} Unread */
/** what is kept of what was told, for who was away @typedef {'doing' | 'message' | 'message.edit' | 'message.delete' | 'note' | 'people' | 'proposal' | 'review' | 'changed'} Kept */
/** one thing that came while one was away. data: as it was told then @typedef {{ [K in Kept]: { seq: number, type: K, data: K extends 'changed' ? { ids: string[] } : Telling[K], at: number } }[Kept]} News */
/** @typedef {{ seq: number, items: News[], more: number, total: number }} Missed */
/** the first lines of a change that is not given in: sign, number and words, and what they are in
 * @typedef {{ id: string, who: string, branch: string, added: number, deleted: number, lines: Array<['+' | '-', number, string]>, more: number, where: string[] }} Change */
/** @typedef {{ who: string, active: boolean, at: number, room_id?: string, thread_id?: string }} Typing */
/** a message to send @typedef {{ text: string, room_id?: string | undefined, thread_id?: string | undefined, parent_id?: string | undefined }} NewMessage */
/** a note to write, on a thing or as an answer to another
 * @typedef {{ text: string, on?: string | undefined, parent_id?: string | undefined, quote?: string | undefined, block?: number | undefined, offset?: number | undefined, change_ids?: string[] | undefined }} NewNote */
/** who is asked in, sent away, or what one is called
 * @typedef {{ action: 'invite', name: string, role: 'editor' | 'guest' } | { action: 'revoke', id: string } | { action?: undefined, id?: string | undefined, name?: string | undefined, color?: string | undefined, kind?: Person['kind'] | undefined }} NewPerson */
/** What is told as it happens, by its name. changed: the ids alone by events, and in an object by a socket
 * @typedef {{
 *   state: { state: 'open' | 'down' | 'refused' },
 *   hello: { seq: number, who: string, role: string, people: Person[], rooms: Room[], presence: Presence[], unread: number, last_seen_seq: number },
 *   missed: Missed, doing: Doing, presence: { items: Presence[], left?: string[] }, typing: Typing,
 *   message: { action: 'add' } & Sent, 'message.edit': Sent, 'message.delete': { id: string, deleted_at: string },
 *   note: { action: string, note?: Note, id?: string, deleted_at?: string, thread?: { id: string, place_id: string, moved_from?: string, quote?: string, block?: number, offset?: number, resolved_at?: string, created_at: string } }, people: { action: string, person?: Person, id?: string },
 *   proposal: Proposal, review: Reviewed, changed: string[] | { ids: string[] }, live: LiveEvent }} Telling */
/** who listens to what. '*': to all of it, as it came @typedef {{ [K in keyof Telling]?: ((data: Telling[K]) => void) | undefined } & { '*'?: ((message: { readonly type: string, readonly [name: string]: unknown }) => void) | undefined }} Handlers */
/** what a page says on an open line. What a line between pages needs has its own words: peer-link.js
 * @typedef {{ type: 'presence', view?: unknown, locked?: string | undefined, point?: unknown } | { type: 'typing', active: boolean, room_id?: string | undefined, thread_id?: string | undefined }
 *   | { type: 'chat' } & NewMessage | { type: 'note' } & NewNote | { type: 'edit', id: string, text: string } | { type: 'delete', id: string } | { type: 'doing' } & NewDoing
 *   | { type: 'seen', seq?: number } | import('./peer-link.js').LinkWord} Word */
/** @typedef {Partial<Doing> & { file?: string, command?: string }} NewDoing */

/** what a loop inside a list reads of it, which is there @template T @param {readonly T[]} l @param {number} i */
const nth = (l, i) => /** @type {T} */ (l[i]);
/** what was thrown says of itself, when it does @param {unknown} e @returns {{ name?: unknown, status?: unknown, body?: unknown }} */
const marked = e => e ?? {};
/** what a server said instead of what was asked for @param {number} status @param {string} words @returns {Error & { status: number, body?: unknown }} */
const failed = (status, words) => Object.assign(new Error(words), { status });

const PAGE_LINES = 2000;
/** the files that have a picture of themselves (tools/atlas/media.mjs) */
const PICTURED = /^f:.*\.(svg|png|webp|jpe?g|gif|ico|wav|mp3|midi?|ttf|otf|woff2?)$/i;
/** @type {Readonly<Record<string, number>>} */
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

/** @param {number} ms @param {AbortSignal | undefined} signal @returns {Promise<void>} */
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
 * @param {string | { base?: string | undefined } & HttpOptions} urlOrOpts
 * @param {HttpOptions} [more]
 */
function create(urlOrOpts, more) {
  /** @type {{ base?: string | undefined } & HttpOptions} */
  const opts = typeof urlOrOpts === 'string' ? Object.assign({ base: urlOrOpts }, more || {}) : (urlOrOpts || {});
  const base = String(opts.base || '/atlas').replace(/\/+$/, '');
  const rootId = opts.root || 'system';
  const tries = Math.max(1, opts.tries == null ? 3 : opts.tries);
  const retryDelay = opts.retryDelay == null ? 150 : opts.retryDelay;
  const authToken = typeof opts.token === 'string' ? opts.token : '';
  const fetcher = opts.fetch || (typeof fetch !== 'undefined' ? fetch : null);
  const ES = opts.EventSource !== undefined ? opts.EventSource : (typeof EventSource !== 'undefined' ? EventSource : null);
  if (!fetcher) throw new Error('source-http requires fetch');
  const doFetch = fetcher;

  /** @type {'server' | 'static' | null} */
  let mode = opts.mode === 'server' || opts.mode === 'static' ? opts.mode : null;
  /** @type {Promise<'server' | 'static'> | null} */
  let modePromise = null;
  /** @type {Promise<Index> | null} */
  let staticIdxPromise = null;
  /** @type {Promise<Links> | null} */
  let staticLinksAllPromise = null;
  /** @type {Promise<Links> | null} */
  let staticLinksBetweenPromise = null;

  /** Fetch JSON (GET or POST) with bounded retries on network / 5xx / 429 errors, failing fast on 4xx or abort.
   * @param {string} url @param {AbortSignal | undefined} signal @param {RequestInit} [fetchInit] @returns {Promise<unknown>} */
  async function fetchJson(url, signal, fetchInit) {
    /** @type {unknown} */
    let lastErr;
    for (let attempt = 0; attempt < tries; ++attempt) {
      if (signal && signal.aborted) throw abortErr();
      try {
        const init = fetchInit ? Object.assign({}, fetchInit, signal ? { signal } : {}) : (signal ? { signal } : undefined);
        const res = await doFetch(url, init);
        if (res.ok) return await res.json();
        const status = res.status;
        const err = failed(status, `HTTP ${status} for ${url}`);
        // Never retry client errors except 429 Too Many Requests.
        if (status >= 400 && status < 500 && status !== 429) throw err;
        lastErr = err;
      } catch (err) {
        if (signal && signal.aborted) throw abortErr();
        const { name, status } = marked(err);
        if (name === 'AbortError' || (typeof status === 'number' && status >= 400 && status < 500 && status !== 429)) throw err;
        lastErr = err;
      }
      if (attempt + 1 < tries) await sleep(retryDelay * Math.pow(2, attempt), signal);
    }
    throw lastErr;
  }

  /** what is there, as what is asked says it is @param {string} url @param {AbortSignal | undefined} signal */
  function getJson(url, signal) { return fetchJson(url, signal, undefined); }

  /** @type {Record<string, string>} */
  let pics = {};
  /** Detect server vs static mode once via manifest.json when mode is 'auto'. @param {AbortSignal | undefined} [signal] @returns {Promise<'server' | 'static'>} */
  function resolveMode(signal) {
    if (mode) return Promise.resolve(mode);
    if (!modePromise) {
      modePromise = doFetch(base + '/manifest.json')
        .then(r => /** @type {Promise<{ mode?: string, pics?: Record<string, string> } | null> | null} */ (r.ok ? r.json() : null))
        .then(m => { pics = m && m.pics || {}; return mode = m && m.mode === 'static' ? 'static' : 'server'; })
        .catch(() => mode = 'server');
    }
    const p = modePromise;
    if (!signal) return p;
    return new Promise((resolve, reject) => {
      if (signal.aborted) return reject(abortErr());
      const onAbort = () => reject(abortErr());
      signal.addEventListener('abort', onAbort, { once: true });
      p.then(m => { signal.removeEventListener('abort', onAbort); resolve(m); }, (/** @type {unknown} */ e) => { signal.removeEventListener('abort', onAbort); reject(e); });
    });
  }

  /** where the picture of a thing is, when it is a media file: a waveform, notes, letters, or the picture it is. rev: of what it was seen in, so that an edit is seen @param {string} id @param {string} [rev] @returns {string} */
  function picture(id, rev = '') { if (!PICTURED.test(id)) return ''; if (mode === 'static') return pics[id] ? base + '/' + pics[id] : ''; return `${base}/preview/${encodeURIComponent(id)}${rev ? '?r=' + encodeURIComponent(rev) : ''}`; }

  /** Load and index static search.json once on demand. @param {AbortSignal | undefined} signal @returns {Promise<Index>} */
  function loadStaticIndex(signal) {
    if (!staticIdxPromise) {
      staticIdxPromise = getJson(base + '/search.json', undefined).then(got => {
        const raw = /** @type {Exported} */ (got);
        /** @type {Index['idToChunk']} */ const idToChunk = new Map();
        /** @type {Index['chunkIdxById']} */ const chunkIdxById = new Map();
        const chunks = raw.chunks || [];
        const up = raw.up || [];
        const kinds = raw.kinds || [];
        const ids = raw.ids || [];
        const names = raw.names || [];
        const kind = raw.kind || [];
        const chunk = raw.chunk || [];
        const parent = raw.parent || [];
        const layers = raw.layers || {};
        const ageArr = layers.age || [];
        const churnArr = layers.churn || [];
        const testsArr = layers.tests || [];
        const tsArr = raw.ts || [];
        const flatRanges = raw.ranges || [];
        chunks.forEach((cid, i) => chunkIdxById.set(cid, i));
        /** @type {Index['idToItemIdx']} */ const idToItemIdx = new Map();
        /** @type {Index['items']} */ const items = new Array(ids.length);
        for (let i = 0; i < ids.length; ++i) {
          const id = nth(ids, i);
          const nm = names[i] || derivedName(id);
          const k = kinds[nth(kind, i)] || '';
          const ci = nth(chunk, i);
          idToChunk.set(id, ci);
          idToItemIdx.set(id, i);
          items[i] = {
            id,
            name: nm,
            lower: nm.toLowerCase(),
            relLower: id.startsWith('f:') || id.startsWith('s:') ? id.slice(2).toLowerCase() : '',
            kind: k,
            ci,
            parent: parent.length ? nth(parent, i) : -1,
            age: ageArr.length ? nth(ageArr, i) / 100 : 0,
            churn: churnArr.length ? nth(churnArr, i) / 100 : 0,
            tests: testsArr.length ? nth(testsArr, i) / 100 : 0,
            ts: tsArr.length ? nth(tsArr, i) : 0,
          };
        }
        /** @type {Index['ranges']} */ const ranges = new Map();
        for (let i = 0; i < flatRanges.length; i += 3) {
          const id = ids[nth(flatRanges, i)];
          if (id) ranges.set(id, [nth(flatRanges, i + 1), nth(flatRanges, i + 2)]);
        }
        return { rootId: raw.root || rootId, chunks, up, items, idToChunk, idToItemIdx, chunkIdxById, ranges };
      }).catch((/** @type {unknown} */ err) => { staticIdxPromise = null; throw err; });
    }
    const p = staticIdxPromise;
    if (!signal) return p;
    return new Promise((resolve, reject) => {
      if (signal.aborted) return reject(abortErr());
      const onAbort = () => reject(abortErr());
      signal.addEventListener('abort', onAbort, { once: true });
      p.then(d => { signal.removeEventListener('abort', onAbort); resolve(d); }, (/** @type {unknown} */ e) => { signal.removeEventListener('abort', onAbort); reject(e); });
    });
  }

  /** Load and cache static links JSON (either full `links.json` or `links-between.json`). @param {boolean} betweenOnly @param {AbortSignal | undefined} signal @returns {Promise<Links>} */
  function loadStaticLinks(betweenOnly, signal) {
    let p = betweenOnly ? staticLinksBetweenPromise : staticLinksAllPromise;
    if (!p) {
      const url = base + (betweenOnly ? '/links-between.json' : '/links.json');
      p = /** @type {Promise<Links>} */ (getJson(url, undefined).catch((/** @type {unknown} */ err) => {
        if (betweenOnly) staticLinksBetweenPromise = null;
        else staticLinksAllPromise = null;
        throw err;
      }));
      if (betweenOnly) staticLinksBetweenPromise = p;
      else staticLinksAllPromise = p;
    }
    const got = p;
    if (!signal) return got;
    return new Promise((resolve, reject) => {
      if (signal.aborted) return reject(abortErr());
      const onAbort = () => reject(abortErr());
      signal.addEventListener('abort', onAbort, { once: true });
      got.then(d => { signal.removeEventListener('abort', onAbort); resolve(d); }, (/** @type {unknown} */ e) => { signal.removeEventListener('abort', onAbort); reject(e); });
    });
  }

  /** Encode `{ from, to, n, kind }` edge records into `Links` wire format. @param {string} rev @param {Edge[]} list @param {readonly string[] | null} extraIds @returns {Links} */
  function encodeLinksList(rev, list, extraIds) {
    list.sort((a, b) =>
      (a.from < b.from ? -1 : a.from > b.from ? 1 : 0) ||
      (a.to < b.to ? -1 : a.to > b.to ? 1 : 0) ||
      (a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : 0)
    );
    /** @type {string[]} */ const ids = [];
    /** @type {Map<string, number>} */ const idMap = new Map();
    /** @type {string[]} */ const kinds = [];
    /** @type {Map<string, number>} */ const kindMap = new Map();
    const len = list.length, blank = () => /** @type {number[]} */ (new Array(len));
    const from = blank(), to = blank(), n = blank(), kind = blank();
    const idxOf = (/** @type {string} */ id) => { let i = idMap.get(id); if (i === undefined) { i = ids.length; ids.push(id); idMap.set(id, i); } return i; };
    const kindOf = (/** @type {string} */ k) => { let i = kindMap.get(k); if (i === undefined) { i = kinds.length; kinds.push(k); kindMap.set(k, i); } return i; };
    for (let i = 0; i < len; ++i) {
      const e = nth(list, i);
      from[i] = idxOf(e.from); to[i] = idxOf(e.to); n[i] = e.n; kind[i] = kindOf(e.kind);
    }
    if (extraIds) for (const mid of extraIds) if (!idMap.has(mid)) ids.push(mid);
    return { v: 1, rev, ids, from, to, n, kind, kinds };
  }

  /** @param {Index} idx @param {number} ci */
  function chainFrom(idx, ci) {
    /** @type {string[]} */ const out = [];
    let cur = ci, guard = 0;
    while (cur >= 0 && cur < idx.chunks.length && ++guard <= 256) {
      out.push(nth(idx.chunks, cur));
      cur = nth(idx.up, cur);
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
    const c = /** @type {Chunk} */ (await getJson(url, signal));
    /** @type {Set<string>} */ const seen = new Set();
    for (const key of c.ids || []) {
      if (seen.has(key)) throw new SyntaxError(`Chunk ${id} has the id "${key}" twice`);
      seen.add(key);
    }
    return c;
  }

  /** @param {string} id @param {number} [from] @param {AbortSignal} [signal] @returns {Promise<Content>} */
  async function content(id, from = 0, signal) {
    const m = await resolveMode(signal);
    const f = Math.max(0, from | 0);
    if (m === 'server') {
      const url = `${base}/content/${encodeURIComponent(id)}${f ? '?from=' + f : ''}`;
      const c = /** @type {Content} */ (await getJson(url, signal));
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
        /** @type {Content[]} */ const pages = [];
        for (let p = p0; p <= p1; ++p) pages.push(/** @type {Content} */ (await getJson(`${base}/content/${safeId(fileId)}.${p}.json`, signal)));
        /** @type {string[]} */ const lines = [];
        /** @type {Array<[number, number, number, number]>} */ const spans = [];
        const classes = pages[0] && pages[0].classes || [];
        for (const pg of pages) {
          const pf = pg.from || 0;
          const pl = pg.lines || [];
          for (const [i, l] of pl.entries()) {
            const absL = pf + i;
            if (absL >= absStart && absL < absEnd) lines[absL - absStart] = l;
          }
          for (const sp of pg.spans || []) {
            if (sp[0] >= absStart && sp[0] < absEnd) spans.push([sp[0] - startLine, sp[1], sp[2], sp[3]]);
          }
        }
        return { id, rev: (pages[0] && pages[0].rev) || '', type: 'text', lines, from: sliceStart, total, spans, classes, of: fileId, at: startLine, to: endLine };
      }
    }

    const page = Math.floor(f / PAGE_LINES);
    const c = /** @type {Content} */ (await getJson(`${base}/content/${safeId(id)}.${page}.json`, signal));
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
      return /** @type {Promise<Hit[]>} */ (getJson(url, signal));
    }
    const clean = String(q || '').trim().toLowerCase();
    if (!clean) return [];
    const idx = await loadStaticIndex(signal);
    const terms = clean.split(/\s+/).filter(Boolean);
    /** @type {Array<{ id: string, name: string, kind: string, ci: number, score: number }>} */ const hits = [];
    for (const e of idx.items) {
      let score = 0;
      if (e.lower === clean) score = 100;
      else if (e.lower.startsWith(clean)) score = 82 - Math.min(15, (e.lower.length - clean.length) * 0.3);
      else if (e.lower.includes(clean)) {
        const at = e.lower.indexOf(clean);
        const boundary = at === 0 || /[^a-z0-9]/.test(e.lower.charAt(at - 1));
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
      score += (KIND_RANK[e.kind] || 0) * 1.5;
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
      return /** @type {Promise<string[]>} */ (getJson(`${base}/path/${encodeURIComponent(id)}`, signal));
    }
    const idx = await loadStaticIndex(signal);
    const ci = idx.chunkIdxById.get(id) ?? idx.idToChunk.get(id);
    if (ci === undefined) throw failed(404, `Node not found: ${id}`);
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
        return /** @type {Promise<Links>} */ (getJson(`${base}/links?between=${q}`, signal));
      }
      return /** @type {Promise<Links>} */ (getJson(`${base}/links/${encodeURIComponent(String(idOrOpts))}`, signal));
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
        const cur = nth(idx.items, i);
        if (targetSet.has(cur.id)) { ans = cur.id; break; }
        i = cur.parent;
      }
      cache.set(nodeId, ans);
      return ans;
    };

    if (isBetween && betweenList) {
      const mods = betweenList.filter(id => idx.idToItemIdx.has(id));
      const modSet = new Set(mods);
      /** @type {Map<string, string>} */ const cache = new Map();
      /** @type {Map<string, Edge>} */ const agg = new Map();
      for (let e = 0; e < allLinks.from.length; ++e) {
        const mFrom = ownerOf(nth(allLinks.ids, nth(allLinks.from, e)), modSet, cache);
        if (!mFrom) continue;
        const mTo = ownerOf(nth(allLinks.ids, nth(allLinks.to, e)), modSet, cache);
        if (!mTo || mTo === mFrom) continue;
        const k = allLinks.kinds[nth(allLinks.kind, e)] || '';
        const key = mFrom + '|' + mTo + '|' + k;
        const prev = agg.get(key);
        if (prev) prev.n += allLinks.n[e] || 1;
        else agg.set(key, { from: mFrom, to: mTo, kind: k, n: allLinks.n[e] || 1 });
      }
      return encodeLinksList(allLinks.rev, [...agg.values()], mods);
    }

    const targetId = String(idOrOpts);
    if (!idx.idToItemIdx.has(targetId)) throw failed(404, `Node not found: ${targetId}`);
    const targetSet = new Set([targetId]);
    /** @type {Map<string, string>} */ const cache = new Map();
    /** @type {Edge[]} */ const list = [];
    for (let e = 0; e < allLinks.from.length; ++e) {
      const u = nth(allLinks.ids, nth(allLinks.from, e));
      const v = nth(allLinks.ids, nth(allLinks.to, e));
      const uIn = ownerOf(u, targetSet, cache) === targetId;
      const vIn = ownerOf(v, targetSet, cache) === targetId;
      if (uIn === vIn) continue;
      list.push({ from: u, to: v, n: allLinks.n[e] || 1, kind: allLinks.kinds[nth(allLinks.kind, e)] || '' });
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
      return /** @type {Promise<Found>} */ (fetchJson(`${base}/scope`, signal, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(s || {}),
      }));
    }
    const idx = await loadStaticIndex(signal);
    return Scope.matchStatic(idx, s || {});
  }

  /**
   * Subscribe to server-sent change and live events when connected to a live server.
   * Uses EventSource when present, falling back to a streaming fetch reader in environments without EventSource.
   * @param {(ids: string[]) => void} changed
   * @param {(event: LiveEvent) => void} [live]
   * @returns {() => void}
   */
  function watch(changed, live) {
    if (mode === 'static') return () => {};
    let stopped = false;
    /** @type {EventSource | null} */ let es = null;
    /** @type {AbortController | null} */ let ac = null;
    /** @type {ReturnType<typeof setTimeout> | undefined} */ let retryTimer;

    const dispatch = (/** @type {string} */ evType, /** @type {string} */ rawData) => {
      if (stopped || !rawData) return;
      try {
        const data = /** @type {{ ids?: string[] } & Partial<LiveEvent>} */ (JSON.parse(rawData));
        if (evType === 'changed' && Array.isArray(data.ids)) changed(data.ids);
        else if (evType === 'live' && live && typeof data.id === 'string') live(/** @type {LiveEvent} */ (data));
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
          let sep = -1;
          while ((sep = buf.indexOf('\n\n')) >= 0) {
            const block = buf.slice(0, sep);
            buf = buf.slice(sep + 2);
            let evType = 'message';
            /** @type {string[]} */ const dataLines = [];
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
        es.addEventListener('changed', (/** @type {{ readonly data: string }} */ e) => dispatch('changed', e.data));
        es.addEventListener('live', (/** @type {{ readonly data: string }} */ e) => dispatch('live', e.data));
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
      if (retryTimer) { clearTimeout(retryTimer); retryTimer = undefined; }
      if (es) { try { es.close(); } catch { /* ignore */ } es = null; }
      if (ac) { try { ac.abort(); } catch { /* ignore */ } ac = null; }
    };
  }

  // --- live collaboration: people, notes, news, presence, doing, proposals, reviews ---

  /** @param {Record<string, string>} [extra] */
  function authHeaders(extra) {
    const h = /** @type {Record<string, string>} */ (Object.assign({}, extra || {}));
    if (authToken) h['Authorization'] = 'Bearer ' + authToken;
    return h;
  }

  /** @param {string} url @param {string} method @param {object} [payload] @param {AbortSignal} [signal] @returns {Promise<unknown>} */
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
    const err = failed(res.status, `HTTP ${res.status} for ${url}`);
    try { err.body = await res.json(); } catch { /* ignore */ }
    throw err;
  }

  /** @param {string} url @param {AbortSignal} [signal] @returns {Promise<unknown>} */
  async function getLiveJson(url, signal) {
    if (!authToken) return getJson(url, signal);
    const init = /** @type {RequestInit} */ ({ headers: authHeaders() });
    if (signal) init.signal = signal;
    const res = await doFetch(url, init);
    if (res.ok) return await res.json();
    throw failed(res.status, `HTTP ${res.status} for ${url}`);
  }

  /** @param {AbortSignal} [signal] @returns {Promise<Person[]>} */
  async function people(signal) {
    if ((await resolveMode(signal)) === 'static') return [];
    return /** @type {Promise<Person[]>} */ (getLiveJson(base + '/people', signal));
  }

  /** @param {string} [id] @param {AbortSignal} [signal] @returns {Promise<Note[]>} */
  async function notes(id, signal) {
    if ((await resolveMode(signal)) === 'static') return [];
    const url = id ? `${base}/notes?on=${encodeURIComponent(id)}` : `${base}/notes`;
    return /** @type {Promise<Note[]>} */ (getLiveJson(url, signal));
  }

  /** @param {number} [since] @param {AbortSignal} [signal] @returns {Promise<Doing[]>} */
  async function news(since, signal) {
    if ((await resolveMode(signal)) === 'static') return [];
    const url = since != null && Number.isFinite(since) ? `${base}/news?since=${Math.floor(since)}` : `${base}/news`;
    return /** @type {Promise<Doing[]>} */ (getLiveJson(url, signal));
  }

  /** what someone has changed in a file and not yet given in: its first lines, and what they are in. null: it cannot be known, or not by this person
   * @param {string} who @param {string} id @returns {Promise<Change | null>} */
  async function changed(who, id) {
    try {
      if ((await resolveMode()) === 'static') return null;
      return /** @type {Change} */ (await getLiveJson(`${base}/changed?who=${encodeURIComponent(who)}&id=${encodeURIComponent(id)}`));
    } catch { return null; }
  }

  /**
   * Phone-first catch-up after sleeping/disconnecting: returns at most 50 missed items after `afterSeq`
   * plus the count of remaining skipped items (`more`) and the latest `seq`.
   * @param {number} afterSeq @param {number} [limit] @param {AbortSignal} [signal]
   * @returns {Promise<Missed>}
   */
  async function missed(afterSeq, limit = 50, signal) {
    if ((await resolveMode(signal)) === 'static') return { seq: 0, items: [], more: 0, total: 0 };
    const a = Math.max(0, Math.floor(Number(afterSeq) || 0));
    const cap = Math.max(1, Math.min(50, Math.floor(Number(limit) || 50)));
    return /** @type {Promise<Missed>} */ (getLiveJson(`${base}/missed?after=${a}&limit=${cap}`, signal));
  }

  /** @param {NewDoing} doing @param {AbortSignal} [signal] */
  function sendDoing(doing, signal) {
    return /** @type {Promise<{ ok: true, doing: Doing, joined: boolean, seq: number }>} */ (sendJson(base + '/doing', 'POST', doing, signal));
  }

  /** @param {Partial<Presence> & { leave?: boolean, conn?: string }} p @param {AbortSignal} [signal] */
  function sendPresence(p, signal) {
    return /** @type {Promise<{ ok: true, presence: Presence | null }>} */ (sendJson(base + '/presence', 'POST', p, signal));
  }

  /** @param {NewNote} note @param {AbortSignal} [signal] */
  function sendNote(note, signal) {
    return /** @type {Promise<{ note: Note, mentions: string[], refs: string[] }>} */ (sendJson(base + '/notes', 'POST', note, signal));
  }

  /**
   * What a model wrote back, as JSON Lines: all of it is kept or none. A refusal says which line it was.
   * @param {string} answers @param {AbortSignal} [signal] @returns {Promise<{ ok: true, count: number }>}
   */
  async function answer(answers, signal) {
    try {
      return /** @type {{ ok: true, count: number }} */ (await sendJson(base + '/notes/answer', 'POST', { answers }, signal));
    } catch (err) {
      const { error } = /** @type {{ error?: unknown }} */ (marked(err).body ?? {});
      if (err instanceof Error && typeof error === 'string') err.message = error;
      throw err;
    }
  }

  /** @param {string} id @param {AbortSignal} [signal] */
  function resolveNote(id, signal) {
    return /** @type {Promise<Note>} */ (sendJson(`${base}/notes/${encodeURIComponent(id)}/resolve`, 'POST', {}, signal));
  }

  /** @param {string} id @param {AbortSignal} [signal] */
  function reopenNote(id, signal) {
    return /** @type {Promise<Note>} */ (sendJson(`${base}/notes/${encodeURIComponent(id)}/reopen`, 'POST', {}, signal));
  }

  /** @param {string} id @param {AbortSignal} [signal] */
  function deleteNote(id, signal) {
    return /** @type {Promise<Note>} */ (sendJson(`${base}/notes/${encodeURIComponent(id)}`, 'DELETE', undefined, signal));
  }

  /** @param {string} id @param {string} text @param {AbortSignal} [signal] */
  function propose(id, text, signal) {
    return /** @type {Promise<Proposal>} */ (sendJson(base + '/proposals', 'POST', { id, text }, signal));
  }

  /** @param {string} changeId @param {Verdict} verdict @param {string} [text] @param {AbortSignal} [signal] */
  function review(changeId, verdict, text, signal) {
    return /** @type {Promise<Reviewed>} */ (sendJson(base + '/reviews', 'POST', { change_id: changeId, verdict, text }, signal));
  }

  /** token: what one who was asked in opens the map with @param {NewPerson} payload @param {AbortSignal} [signal] */
  function sendPerson(payload, signal) {
    return /** @type {Promise<{ person?: Person, role?: string, token?: string, ok?: true, id?: string }>} */ (sendJson(base + '/people', 'POST', payload, signal));
  }

  /** @param {AbortSignal} [signal] @returns {Promise<Room[]>} */
  async function rooms(signal) {
    if ((await resolveMode(signal)) === 'static') return [];
    return /** @type {Promise<Room[]>} */ (getLiveJson(base + '/rooms', signal));
  }

  /** @param {string} placeId @param {string} [name] @param {AbortSignal} [signal] */
  function ensureRoom(placeId, name, signal) {
    return /** @type {Promise<{ room: Room }>} */ (sendJson(base + '/rooms', 'POST', { place_id: placeId, name }, signal));
  }

  /**
   * List or search chat messages (room, thread, place, or full-text query `q`).
   * @param {{ room?: string, thread?: string, place?: string, q?: string, limit?: number }} [filter]
   * @param {AbortSignal} [signal]
   * @returns {Promise<Message[]>}
   */
  async function messages(filter, signal) {
    if ((await resolveMode(signal)) === 'static') return [];
    const f = filter || {};
    /** @type {string[]} */ const qs = [];
    if (f.room) qs.push('room=' + encodeURIComponent(f.room));
    if (f.thread) qs.push('thread=' + encodeURIComponent(f.thread));
    if (f.place) qs.push('place=' + encodeURIComponent(f.place));
    if (f.q) qs.push('q=' + encodeURIComponent(f.q));
    if (f.limit) qs.push('limit=' + Math.floor(f.limit));
    const url = qs.length ? `${base}/messages?${qs.join('&')}` : `${base}/messages`;
    return /** @type {Promise<Message[]>} */ (getLiveJson(url, signal));
  }

  /** @param {NewMessage} msg @param {AbortSignal} [signal] */
  function sendMessage(msg, signal) {
    return /** @type {Promise<Sent>} */ (sendJson(base + '/messages', 'POST', msg, signal));
  }

  /** @param {string} id @param {string} text @param {AbortSignal} [signal] */
  function editMessage(id, text, signal) {
    return /** @type {Promise<Sent>} */ (sendJson(`${base}/messages/${encodeURIComponent(id)}`, 'PATCH', { text }, signal));
  }

  /** @param {string} id @param {AbortSignal} [signal] */
  function deleteMessage(id, signal) {
    return /** @type {Promise<Message>} */ (sendJson(`${base}/messages/${encodeURIComponent(id)}`, 'DELETE', undefined, signal));
  }

  /** @param {AbortSignal} [signal] @returns {Promise<Unread>} */
  async function unread(signal) {
    if ((await resolveMode(signal)) === 'static') return { last_seen_seq: 0, seq: 0, unread: 0 };
    return /** @type {Promise<Unread>} */ (getLiveJson(base + '/unread', signal));
  }

  /** @param {number} [seq] @param {AbortSignal} [signal] */
  function markSeen(seq, signal) {
    return /** @type {Promise<Unread>} */ (sendJson(base + '/unread', 'POST', seq != null ? { seq } : {}, signal));
  }

  /**
   * Connect to `/atlas/ws` when WebSocket is available, falling back cleanly to SSE + POST when it is unavailable
   * or the first try is refused. A line that was open and is lost is opened again by itself, waiting longer each
   * time, and asks for what it missed by sequence. `handlers.state({ state: 'open' | 'down' | 'refused' })` says so.
   * A page is never told of a server that went away without a word (a laptop that slept, a changed network), so it
   * asks: a small message every `beatMs`, and a line that says nothing for a whole beat is given up.
   * @param {Handlers} handlers
   * @param {{ after?: number | undefined, retryMs?: number | undefined, beatMs?: number | undefined, WebSocket?: typeof WebSocket | null | undefined }} [connOpts]
   */
  function connectLive(handlers, connOpts) {
    const cOpts = connOpts || {};
    const h = handlers || {}, by = byName(h);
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
    /** @type {WebSocket | null} */ let sock = null;
    /** @type {ReturnType<typeof setTimeout> | undefined} */ let retryTimer;
    /** @type {ReturnType<typeof setInterval> | undefined} */ let beatTimer;
    /** @type {ReturnType<typeof setTimeout> | undefined} */ let wakeTimer;
    /** @type {(() => void) | null} */ let stopSse = null;

    const say = (/** @type {Telling['state']['state']} */ state) => {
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
      /** @type {string[]} */ const qs = [];
      if (lastSeq > 0) qs.push('after=' + lastSeq);
      if (authToken) qs.push('token=' + encodeURIComponent(authToken));
      const at = httpBase().replace(/^http/i, 'ws') + '/ws';
      return qs.length ? `${at}?${qs.join('&')}` : at;
    };

    const lost = (/** @type {WebSocket} */ s, reason = '') => {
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

    const giveUp = (/** @type {WebSocket} */ s) => {
      try { s.close(); } catch { /* it is gone already */ }
      lost(s);
    };

    const ask = (/** @type {WebSocket} */ s) => {
      heard = false;
      try { s.send('{"type":"ping"}'); } catch { /* its close says so */ }
    };

    const dial = () => {
      if (stopped || !WS) return;
      /** @type {WebSocket} */ let s;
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
      s.addEventListener('message', (/** @type {{ readonly data: unknown }} */ e) => {
        if (stopped || s !== sock) return;
        heard = true;
        tries = 0;
        /** @type {{ readonly type: string, readonly seq?: unknown, readonly data?: unknown, readonly [name: string]: unknown } | null} */ let msg;
        try { msg = JSON.parse(String(e.data || '')); } catch { return; }
        if (!msg) return;
        const { seq } = msg;
        // (hello says where the server is, not what has come: what was missed is on its way behind it)
        const waits = msg.type === 'hello' && lastSeq > 0;
        if (typeof seq === 'number' && Number.isFinite(seq) && seq > lastSeq && !waits) lastSeq = seq;
        // (one who wants all of it, whatever it is called: the direct lines between pages, peer-link.js)
        if (typeof h['*'] === 'function') {
          try { h['*'](msg); } catch (err) { console.error(err); }
        }
        const fn = by[msg.type];
        if (typeof fn !== 'function') return;
        try { fn(msg.data !== undefined ? msg.data : msg); } catch (err) { console.error(err); }
      });
      s.addEventListener('error', () => { if (!everOpened) lost(s); });
      s.addEventListener('close', e => lost(s, e && e.reason));
    };

    // Waking up, or a network come back: do not wait for the beat to find out.
    const wake = () => {
      if (stopped || fellBack || (typeof document !== 'undefined' && document.visibilityState === 'hidden')) return;
      if (!sock) {
        if (everOpened && retryTimer) { clearTimeout(retryTimer); retryTimer = undefined; dial(); }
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
      /** What comes of it: by a socket only that it went, and otherwise what the server answers @param {Word} obj @returns {Promise<unknown>} */
      send(obj) {
        if (sock && sock.readyState === 1) {
          sock.send(JSON.stringify(obj));
          return Promise.resolve({ ok: true, via: 'ws' });
        }
        if (obj.type === 'presence') return sendJson(base + '/presence', 'POST', obj);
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

  /** the same, to be asked by a name that came. What came with it is as the server says @param {Handlers} h
   * @returns {Readonly<Record<string, ((data: unknown) => void) | undefined>>} */
  const byName = h => /** @type {Readonly<Record<string, ((data: unknown) => void) | undefined>>} */ (h);

  /**
   * Subscribe to the unified /atlas/live SSE stream (hello, missed, doing, presence, note, people, proposal, review, changed, live).
   * Tracks the last sequence number so a phone waking from sleep reconnects with ?after=<seq> / Last-Event-ID
   * and receives at most 50 missed items plus the remaining count.
   * @param {Handlers} handlers
   * @param {{ after?: number | undefined, retryMs?: number | undefined }} [watchOpts]
   * @returns {() => void}
   */
  function watchLive(handlers, watchOpts) {
    if (mode === 'static') return () => {};
    const by = byName(handlers || {});
    const retryMs = watchOpts && watchOpts.retryMs != null ? watchOpts.retryMs : 500;
    let lastSeq = watchOpts && Number.isFinite(watchOpts.after) ? Math.max(0, Math.floor(/** @type {number} */ (watchOpts.after))) : 0;
    let stopped = false;
    /** @type {EventSource | null} */ let es = null;
    /** @type {AbortController | null} */ let ac = null;
    /** @type {ReturnType<typeof setTimeout> | undefined} */ let retryTimer;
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
        const data = /** @type {{ seq?: unknown, ids?: string[] }} */ (JSON.parse(rawData));
        if (evType === 'missed' && data && typeof data.seq === 'number' && Number.isFinite(data.seq) && data.seq > lastSeq) {
          lastSeq = data.seq;
        }
        const fn = by[evType];
        if (typeof fn === 'function') fn(evType === 'changed' && Array.isArray(data.ids) ? data.ids : data);
      } catch { /* ignore malformed event */ }
    };

    const liveUrl = () => {
      /** @type {string[]} */ const qs = [];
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
          let sep = -1;
          while ((sep = buf.indexOf('\n\n')) >= 0) {
            const block = buf.slice(0, sep);
            buf = buf.slice(sep + 2);
            let evType = 'message', evId = '';
            /** @type {string[]} */ const dataLines = [];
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
          es.addEventListener(ev, (/** @type {{ readonly data: string, readonly lastEventId: string }} */ e) => dispatch(ev, e.data, e.lastEventId || ''));
        }
      } else {
        startFetchStream();
      }
    };

    if (mode === 'server') connect();
    else resolveMode(undefined).then(m => { if (!stopped && m === 'server') connect(); }).catch(() => {});

    return () => {
      stopped = true;
      if (retryTimer) { clearTimeout(retryTimer); retryTimer = undefined; }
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
  /** @typedef {typeof source & { turned: (how: { turn: string, tall: boolean }) => Turned }} Turned */
  /** The first level laid another way (tools/atlas/index.mjs VIEWS): the same source with another first chunk. @type {Turned['turned']} */
  const turned = how => {
    const top = rootId + (how.turn ? '~' + how.turn : '') + (how.tall ? '~tall' : '');
    return top === rootId ? { ...source, turned } : { ...source, turned, root: top, path: async (/** @type {string} */ id) => { const p = await pathOf(id); return p.map(k => k === rootId ? top : k); } };
  };
  return /** @type {Turned} */ ({ ...source, turned });
}

export { create, safeId };
