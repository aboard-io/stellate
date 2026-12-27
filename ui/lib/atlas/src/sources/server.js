// @ts-check
// A SERVER OF A SPACE, OR ITS FILES ON A STATIC SITE, AS A SOURCE (tools/atlas/server.mjs, tools/atlas/export.mjs). The server
// gives chunks: a thing and what is in it to some depth, with its places. Here they become things and pages. A chunk that
// changed is fetched again, and what is not as it was in it is told. No page of a browser in it. MIT
import { create } from '../../source-http.js';
import { FaultError as AtlasError, fault, told } from '../../../command-graph/faults.js';

/** @typedef {import('../../../../../types/data.js').Source} Source */
/** @typedef {import('../../../../../types/data.js').Item} Item */
/** @typedef {import('../../../../../types/data.js').SourceChange} SourceChange */
/** @typedef {import('../../index').Chunk} Chunk */
/** kids: the numbers of what is in each @typedef {{ c: Chunk, kids: number[][], at: Map<string, number> }} Held */
/** One that is on its way, for all who wait for it @typedef {{ stop: AbortController, n: number, done: Promise<Held> }} Going */

/** chunks that are kept */ const KEPT = 200;

/** what a server's answer comes to @param {any} e @param {string} url @param {string} what @param {string} [id] */
function faultOf(e, url, what, id) {
  if (e instanceof AtlasError || e?.name === 'AbortError') return e;
  const at = `fromServer("${url}") ${what}`, s = e?.status;
  if (s === 401 || s === 403) return new AtlasError([fault('server.access', at, `the server answered ${s}: it does not let you in.`,
    'a token that this server knows', `fromServer('${url}', { token })`, e)]);
  if (s === 404) return new AtlasError([fault('server.unknown', at, 'the server has nothing there (404).',
    id ? 'the id of a thing that is there' : 'the address of a space',
    id ? 'Look for it with search(words), or ask for the root again' : "fromServer('http://localhost:8123/atlas')", e)]);
  if (e instanceof SyntaxError) return new AtlasError([fault('server.words', at, `what came is not JSON: ${told(e)}.`,
    'the address of a space, which ends in the name it is served under', `fromServer('${url}/atlas')`, e)]);
  return new AtlasError([fault('server.failed', at, s ? `the server answered ${s}.` : `the server does not answer: ${told(e)}.`,
    'a server that is running, and lets this page ask it', 'node tools/atlas/server.mjs, then ask again', e)]);
}

/** @param {string} url @param {{ token?: string, fetch?: typeof fetch, root?: string, EventSource?: any, tries?: number }} [o]
 * @returns {Source} */
function fromServer(url, o = {}) {
  if (typeof url !== 'string' || !url) throw new AtlasError([fault('server.url', 'fromServer(url)', `the address is ${JSON.stringify(url)}.`,
    'the address of a space', "fromServer('/atlas')")]);
  const { token, ...rest } = o, get = o.fetch || ((/** @type {any} */ a, /** @type {any} */ b) => fetch(a, b));
  // (the events of a page cannot carry a token, so with one they are read by fetch)
  const http = create(url, token ? { ...rest, token, EventSource: null, fetch: /** @type {any} */ ((
    /** @type {string} */ a, /** @type {any} */ init) => {
    const headers = new Headers(init?.headers);
    headers.set('Authorization', 'Bearer ' + token);
    return get(a, { ...init, headers });
  }) } : rest);
  const root = http.root;
  /** the chunks that are here, that seen last at the end @type {Map<string, Held>} */ const held = new Map();
  /** @type {Map<string, Going>} */ const going = new Map();
  /** which chunk a thing is drawn in, and which things have one of their own
   * @type {Map<string, string>} */ const drawn = new Map();
  /** @type {Set<string>} */ const own = new Set([root]);
  /** the children that were given out: which, and their number @type {Map<string, { key: string, rev: number }>} */
  const given = new Map();
  let clock = 0;

  // ---- chunks
  /** @param {Chunk} c @returns {Held} */
  function hold(c) {
    const kids = /** @type {number[][]} */ (c.ids.map(() => [])), at = new Map();
    drop(c.id);
    c.ids.forEach((id, i) => {
      at.set(id, i);
      if (!i) return;
      kids[c.up[i]].push(i);
      drawn.set(id, c.id);
      if (c.more[i] & 1) own.add(id);
      else own.delete(id);
    });
    const h = { c, kids, at };
    held.set(c.id, h);
    if (held.size > KEPT) drop(/** @type {string} */ (held.keys().next().value));
    return h;
  }
  /** @param {string} id */
  function drop(id) {
    const h = held.get(id);
    held.delete(id);
    if (h) for (const q of h.c.ids) if (drawn.get(q) === id) drawn.delete(q);
  }
  /** a chunk, fetched once for all who want it, and given up when none does
   * @param {string} id @param {AbortSignal | undefined} signal @returns {Promise<Held>} */
  function chunk(id, signal) {
    const h = held.get(id);
    if (h) {
      held.delete(id);
      held.set(id, h);
      return Promise.resolve(h);
    }
    let job = going.get(id);
    if (!job) {
      const stop = new AbortController();
      const done = http.chunk(id, stop.signal).then(c => {
        if (!Array.isArray(c?.ids) || c.id !== id) throw new SyntaxError('it has no list of ids');
        return hold(c);
      }).finally(() => { if (going.get(id)?.stop === stop) going.delete(id); });
      going.set(id, job = { stop, n: 0, done });
    }
    return waits(id, job, signal);
  }
  /** @param {string} id @param {Going} job @param {AbortSignal | undefined} signal @returns {Promise<Held>} */
  function waits(id, job, signal) {
    ++job.n;
    return new Promise((done, fail) => {
      const off = () => {
        if (!--job.n) { going.delete(id); job.stop.abort(); }
        fail(signal?.reason);
      };
      if (signal?.aborted) return off();
      signal?.addEventListener('abort', off, { once: true });
      job.done.then(done, fail).finally(() => signal?.removeEventListener('abort', off));
    });
  }
  /** Where a thing is: the chunk it is drawn in, and its number there. What is not here yet is asked for by the way to it
   * @param {string} id @param {AbortSignal} signal @returns {Promise<{ h: Held, i: number }>} */
  async function find(id, signal) {
    if (id === root) return { h: await chunk(id, signal), i: 0 };
    const near = drawn.get(id);
    const way = near ? [near] : /** @type {string[]} */ (await http.path(id, signal));
    // (the way may end with the thing itself, when it has a chunk of its own)
    const at = way.filter(q => q !== id).at(-1);
    const h = await chunk(at ?? id, signal), i = h.at.get(id);
    if (i === undefined) throw Object.assign(Error(`${id} is not in ${at}`), { status: 404 });
    return { h, i };
  }

  // ---- things
  const has = (/** @type {Held} */ h, /** @type {number} */ i) => !!(h.c.more[i] & 1) && i > 0 || h.kids[i].length > 0;
  /** @param {Held} h @param {number} i @returns {Item} */
  function itemOf({ c, kids }, i) {
    /** @type {Record<string, any>} */ const data = {};
    const like = /** @type {any} */ (c).like, likes = /** @type {any} */ (c).likes;
    if (c.colors[c.color[i]]) data.color = c.colors[c.color[i]];
    if (like && likes?.[like[i]]) data.like = likes[like[i]];
    if (c.more[i] & 2) data.content = true;
    for (const [name, l] of Object.entries(c.layers || {})) data[name] = l[i];
    const from = c.when?.[2 * i], to = c.when?.[2 * i + 1];
    return { id: c.ids[i], name: c.names[i], kind: c.kinds[c.kind[i]] || '', size: c.size[i] ?? 1,
      ...(c.notes[i] ? { note: c.notes[i] } : {}), ...(from == null || to == null ? {} : { when: [from, to] }), data,
      ...(has({ c, kids, at: new Map() }, i) ? { children: /** @type {true} */ (true) } : {}) };
  }
  /** the number of a list goes up when it is not as it was @param {string} id @param {Held} h @param {number} i */
  function revOf(id, h, i) {
    const key = h.kids[i].map(k => h.c.ids[k]).join('\n'), was = given.get(id);
    if (was?.key === key) return was.rev;
    const rev = was ? ++clock : 0;
    given.set(id, { key, rev });
    return rev;
  }
  /** what is in a thing is in its own chunk, or in the one it is drawn in @param {string} id @param {AbortSignal} signal */
  async function inside(id, signal) {
    if (own.has(id) || held.has(id)) return { h: await chunk(id, signal), i: 0 };
    const q = await find(id, signal);
    return q.i && q.h.c.more[q.i] & 1 ? { h: await chunk(id, signal), i: 0 } : q;
  }
  /** @template T @param {string} what @param {string | undefined} id @param {AbortSignal | undefined} signal
   * @param {() => Promise<T>} f @returns {Promise<T>} */
  async function asked(what, id, signal, f) {
    try {
      return await f();
    } catch (e) {
      signal?.throwIfAborted();
      throw faultOf(e, url, what, id);
    }
  }
  const missing = (/** @type {any} */ e) => e?.status === 404;

  return {
    root,
    children: (id, { from, limit, signal }) => asked(`children("${id}")`, id === root ? undefined : id, signal, async () => {
      const { h, i } = await inside(id, signal), l = h.kids[i];
      return { items: l.slice(from, from + limit).map(k => itemOf(h, k)), total: l.length, rev: revOf(id, h, i) };
    }),
    get: (ids, { signal }) => asked(`get(["${ids[0]}"…])`, ids[0], signal, async () => {
      const all = await Promise.all(ids.map(id => find(id, signal).then(({ h, i }) => [itemOf(h, i)],
        e => { if (missing(e)) return []; throw e; })));
      return all.flat();
    }),
    locate: (id, { signal }) => asked(`locate("${id}")`, id, signal, async () => {
      if (id === root) return { path: [] };
      let way;
      try {
        way = /** @type {string[]} */ (await http.path(id, signal));
      } catch (e) {
        if (missing(e)) return null;
        throw e;
      }
      const chunks = way.filter(q => q !== id), path = [];
      let at = 0;
      for (let n = 0; n < chunks.length; ++n) {
        const h = await chunk(chunks[n], signal), to = h.at.get(chunks[n + 1] ?? id), up = [];
        if (to === undefined) return null;
        for (let i = h.c.up[to]; i >= 0; i = h.c.up[i]) up.unshift(h.c.ids[i]);
        path.push(...up);
        at = h.kids[h.c.up[to]].indexOf(to);
      }
      return { path, at };
    }),
    content: (id, { from, signal }) => asked(`content("${id}")`, id, signal, async () => {
      const c = /** @type {any} */ (await http.content(id, from, signal)), say = c.note || nameOf(id);
      if (c.type === 'image') return { ...c, url: c.url, width: c.width || 0, height: c.height || 0, say };
      if (c.type === 'audio') return { ...c, say };
      if (c.type === 'text') return { ...c, lines: c.lines || [], from: c.from || 0, total: c.total ?? (c.lines?.length || 0) };
      return { type: 'data', value: c };
    }),
    search: (words, { limit, signal }) => asked('search', undefined, signal, async () => (await http.search(words, limit, signal))
      .map(({ id, name, kind, path }) => ({ id, name, kind, path }))),
    links: (id, { signal }) => asked(`links("${id}")`, id, signal, async () => {
      const l = await http.links?.(id, signal);
      return l ? l.from.map((f, i) => ({ from: l.ids[f], to: l.ids[l.to[i]], kind: l.kinds[l.kind[i]], count: l.n[i] })) : [];
    }),
    watch(changed) {
      let over = false;
      /** @type {Map<string, AbortController>} */ const reloading = new Map();
      const stop = http.watch?.(ids => { for (const id of ids) if (held.has(id) || given.has(id)) again(id); });
      /** a chunk as it is now, and what is not as it was in it @param {string} id */
      async function again(id) {
        reloading.get(id)?.abort();
        const ac = new AbortController();
        reloading.set(id, ac);
        let next;
        try {
          next = await http.chunk(id, ac.signal);
        } catch (e) {
          if (over || ac.signal.aborted || reloading.get(id) !== ac) return;
          reloading.delete(id);
          drop(id);
          if (missing(e) && id !== root) return changed({ type: 'remove', ids: [id] });
          // (it is asked for again by who shows it, and that says what is wrong)
          const q = given.get(id);
          if (q) changed({ type: 'children', id, rev: q.rev = ++clock });
          return;
        }
        if (over || ac.signal.aborted || reloading.get(id) !== ac) return;
        reloading.delete(id);
        const was = held.get(id), h = hold(next);
        for (const c of was ? differ(was, h) : newer(id, h)) changed(c);
      }
      return () => {
        over = true;
        for (const ac of reloading.values()) ac.abort();
        reloading.clear();
        stop?.();
      };
    },
  };
  /** a list that was given out before its chunk went @param {string} id @param {Held} h @returns {SourceChange[]} */
  function newer(id, h) {
    const was = given.get(id)?.rev, rev = revOf(id, h, 0);
    return was === undefined || rev === was ? [] : [{ type: 'children', id, rev }];
  }
  /** @param {Held} a @param {Held} b @returns {SourceChange[]} */
  function differ(a, b) {
    const gone = a.c.ids.filter((id, i) => i && !b.at.has(id) && !drawn.has(id));
    /** @type {any[]} */ const items = [];
    /** @type {SourceChange[]} */ const lists = [];
    b.c.ids.forEach((id, i) => {
      const old = a.at.get(id);
      if (old === undefined) return;
      const x = itemOf(a, old), y = itemOf(b, i);
      if (JSON.stringify(x) !== JSON.stringify(y)) items.push({ note: undefined, when: undefined, children: undefined, ...y });
      if (i && b.c.more[i] & 1) return;
      const was = given.get(id)?.rev;
      if (was === undefined) return;
      const rev = revOf(id, b, i);
      if (rev !== was) lists.push({ type: 'children', id, rev });
    });
    return [...(gone.length ? [/** @type {SourceChange} */ ({ type: 'remove', ids: gone })] : []),
      ...(items.length ? [/** @type {SourceChange} */ ({ type: 'patch', items })] : []), ...lists];
  }
  /** @param {string} id */
  function nameOf(id) {
    const h = held.get(drawn.get(id) || id);
    return h ? h.c.names[h.at.get(id) ?? 0] : id;
  }
}

export { fromServer };
