// @ts-check
// WHAT IS LOADED OF A SPACE, AND WHAT TO LOAD NEXT (docs/ZUI.md, 1). It asks a Source for chunks, six at a time, the nearest the middle first,
// drops what was seen longest ago, and never holds up a frame: what is not here yet is simply not here yet. No page in it. MIT
/** @typedef {import('./index.js').Chunk} Chunk */
/** @typedef {import('./index.js').Source} Source */
/** a chunk with what drawing it needs: its nodes' children, and each node's place in the chunk
 * @typedef {{ c: Chunk, kids: number[][], at: Map<string, number>, seen: number, up: string | null, n: number }} Held */
/** @typedef {import('./index.js').Content} Content */
/** what is here of what is in a thing. lines, nums: with holes, where a page of them is not here yet. spans: by their line. pages, bad: those that came, and that did not.
 * whole, at, to: the file that it is a part of, and which lines of it
 * @typedef {{ lines: string[], total: number, spans: Map<number, NonNullable<Content['spans']>>, classes: string[], pages: Set<number>, bad: Set<number>, seen: number, failed?: boolean,
 *   url: string, type: Content['type'] | '', file: string, note: string, whole: string, at: number | undefined, to: number | undefined, nums: number[],
 *   data: NonNullable<Content['data']> | null, form: NonNullable<Content['form']> | null, sheet: NonNullable<Content['sheet']> | null }} Text */
/** @typedef {ReturnType<typeof create>} Space */
const LINES = 2000;
/** @param {Source & import('./index.js').MoreSource} source @param {{ most?: number, once?: number, changed?: () => void, live?: (e: import('./index.js').LiveEvent) => void, tries?: number, wait?: ((ms: number) => Promise<void>) | undefined }} [o] */
function create(source, o = {}) {
  const most = o.most || 400, once = o.once || 6, tries = o.tries || 3, told = o.changed || (() => {}), wait = o.wait || (ms => new Promise(r => setTimeout(r, ms)));
  /** @type {Map<string, Held>} */ const held = new Map();
  /** which chunk a node that has a chunk of its own is drawn in @type {Map<string, string>} */ const inside = new Map();
  /** @type {Map<string, { stop: AbortController, cost: number }>} */ const going = new Map();
  /** what has failed, and until when it is left alone @type {Map<string, { n: number, until: number }>} */ const failed = new Map();
  /** @type {Map<string, Text>} */ const texts = new Map();
  /** @type {Map<string, AbortController>} */ const reading = new Map();
  /** @type {Map<string, number>} */ let want = new Map();
  /** what changed at the source while it was held: drawn as it was until the new one is here @type {Set<string>} */ const stale = new Set();
  let tick = 0, nodes = 0, shut = false;

  /** @param {Chunk} c @param {string | null} up */
  function hold(c, up) {
    const kids = /** @type {number[][]} */ (c.ids.map(() => [])), at = /** @type {Map<string, number>} */ (new Map()); c.ids.forEach((id, i) => { at.set(id, i); const u = /** @type {number} */ (c.up[i]); if (u >= 0) /** @type {number[]} */ (kids[u]).push(i); });
    const old = held.get(c.id); if (old) nodes -= old.n; held.set(c.id, { c, kids, at, seen: tick, up: old ? old.up : up, n: c.ids.length }); nodes += c.ids.length;
    c.ids.forEach((id, i) => { if (i && /** @type {number} */ (c.more[i]) & 1) inside.set(id, c.id); });
  }
  /** @param {string} id */
  function drop(id) { const h = held.get(id); if (!h) return; held.delete(id); nodes -= h.n; h.c.ids.forEach((q, i) => { if (i && /** @type {number} */ (h.c.more[i]) & 1 && inside.get(q) === id) inside.delete(q); }); }
  /** the least recently seen go first. What the eye is in, and the way up from it, was seen this frame and stays */
  function trim() { if (held.size <= most) return; const l = [...held].filter(([id, h]) => h.seen < tick && id !== source.root).sort((a, b) => a[1].seen - b[1].seen); for (const [id] of l.slice(0, held.size - most)) drop(id); }
  /** @param {string} id @param {number} cost */
  async function load(id, cost) {
    const stop = new AbortController(), job = { stop, cost }; going.set(id, job);
    try { const c = await source.chunk(id, stop.signal); if (stop.signal.aborted || shut) return; if (c.id !== id) throw new Error(`asked for ${id}, got ${c.id}`); hold(c, inside.get(id) || null); want.delete(id); stale.delete(id); failed.delete(id); trim(); told(); }
    catch (e) { if (!stop.signal.aborted && !shut) { const n = (failed.get(id) || { n: 0 }).n + 1; failed.set(id, { n, until: tick + (n >= tries ? Infinity : 0) }); if (n < tries) wait(200 * 2 ** n).then(() => { if (!shut) told(); }); else told(); } }
    finally { if (going.get(id) === job) going.delete(id); if (!shut) next(); }
  }
  /** start what is wanted most. What is no longer wanted is given up */
  function next() {
    for (const [id, j] of going) if (!want.has(id)) { j.stop.abort(); going.delete(id); }
    if (going.size >= once) return;
    const l = [...want].filter(([id]) => !going.has(id) && (failed.get(id)?.until !== Infinity)).sort((a, b) => a[1] - b[1]);
    for (const [id, cost] of l) { if (going.size >= once) break; load(id, cost); }
  }
  /** what is being read of a text that has changed is of no use now @param {string} id */
  function unread(id) { for (const [k, s] of reading) if (k.slice(0, k.lastIndexOf('|')) === id) { reading.delete(k); s.abort(); } }
  const stop = source.watch ? source.watch(ids => { let any = false; for (const id of ids) { failed.delete(id); if (held.has(id)) { stale.add(id); any = true; } texts.delete(id); unread(id); } if (any || ids.length) told(); }, e => { if (o.live) o.live(e); }) : () => {};
  return {
    /** a chunk that nobody had to ask for @param {Chunk} c */ put(c) { hold(c, inside.get(c.id) || null); },
    /** a frame begins */ begin() { ++tick; want = new Map(); },
    /** a chunk, if it is here; seen now, and asked for if it is not or has changed @param {string} id @param {number} cost @returns {Held | null} */
    get(id, cost) { const h = held.get(id); if (h) { h.seen = tick; if (stale.has(id)) want.set(id, cost); return h; } want.set(id, Math.min(cost, want.get(id) ?? Infinity)); return null; },
    /** it will be wanted soon: the end of a flight @param {string} id @param {number} cost */
    soon(id, cost) { if (!held.has(id)) want.set(id, Math.min(cost, want.get(id) ?? Infinity)); },
    /** the frame is over: ask */ end() { next(); },
    /** without marking it seen @param {string} id */ peek: id => held.get(id) || null,
    /** the chunk a thing is drawn in, among those that are held @param {string} id */ holder(id) { const at = inside.get(id); if (at && held.has(at)) return at; for (const [k, h] of held) if ((h.at.get(id) || 0) > 0) return k; return null; },
    /** the chunk a node's own chunk is drawn in @param {string} id */ outer: id => inside.get(id) || null,
    /** it was asked for and will not come @param {string} id */ gone: id => failed.get(id)?.until === Infinity,
    /** whether some of a text did not come @param {string} id */ failed: id => !!texts.get(id)?.failed,
    /** ask again for what failed: all of it, or the text of one thing @param {string} [id] */
    retry(id) { for (const [k, t] of texts) if (!id || k === id) { t.bad.clear(); t.failed = false; } if (!id) failed.clear(); told(); },
    /** the lines of a text near line `at`, as far as they are here; asks for the rest @param {string} id @param {number} at @param {number} [to] */
    text(id, at, to = at) {
      let t = texts.get(id); if (!t) { t = { lines: [], total: -1, spans: new Map(), classes: [], pages: new Set(), bad: new Set(), seen: 0, url: '', type: '', file: '', note: '', whole: '', at: 0, to: 0, nums: [], data: null, form: null, sheet: null }; texts.set(id, t); if (texts.size > 60) { const q = [...texts].filter(e => e[0] !== id).sort((a, b) => a[1].seen - b[1].seen)[0]; if (q) texts.delete(q[0]); } }
      t.seen = tick;
      for (let p = Math.max(0, Math.floor(at / LINES)); p <= Math.max(0, Math.floor(to / LINES)); ++p) { const k = id + '|' + p; if (t.pages.has(p) || t.bad.has(p) || reading.has(k) || t.total >= 0 && p * LINES >= t.total && p) continue; const stop1 = new AbortController(); reading.set(k, stop1);
        source.content(id, p * LINES, stop1.signal).then(c => { t.type = c.type; t.url = c.url || ''; t.file = c.file || ''; t.note = c.note || ''; if (c.of) { t.whole = c.of; t.at = c.at; t.to = c.to; } t.total = c.total ?? (c.lines ? c.lines.length : 0); t.classes = c.classes || t.classes; if (c.data) t.data = c.data; if (c.form) t.form = c.form; if (c.sheet) t.sheet = c.sheet; (c.nums || []).forEach((l, i) => { t.nums[(c.from || 0) + i] = l; }); (c.lines || []).forEach((l, i) => { t.lines[(c.from || 0) + i] = l; }); for (const s of c.spans || []) { const l = t.spans.get(s[0]); if (l) l.push(s); else t.spans.set(s[0], [s]); } t.pages.add(p); }).catch(() => { t.bad.add(p); t.failed = true; }).finally(() => { if (reading.get(k) === stop1) reading.delete(k); if (!shut) told(); }); }
      return t;
    },
    get size() { return { chunks: held.size, nodes, going: going.size, texts: texts.size, wanted: want.size }; },
    close() { shut = true; stop(); for (const j of going.values()) j.stop.abort(); for (const s of reading.values()) s.abort(); held.clear(); texts.clear(); },
    source,
  };
}
export { create, LINES };
