// @ts-check
// WHAT HAPPENS NOW, AS A MAP: rows that come one by one, each with an `id` and what it is in, as `up`. A row that comes again is
// the same thing with other facts; `{ id, gone: true }` takes it away. It takes the body of any `fetch`, as lines of JSON or as
// events, or anything that `for await` reads. The map is told as often as it can follow, and no oftener. MIT
import { fromTree } from './rows.js';
/** @typedef {import('../../../../../types/data.js').Json} Json */

/** each line that holds an object. (a reader and not `for await`, which Safari learned late)
 * @param {ReadableStream<Uint8Array>} body @returns {AsyncGenerator<Json, void, undefined>} */
async function* rowsIn(body) {
  const r = body.pipeThrough(/** @type {ReadableWritablePair<string, Uint8Array>} */ (new TextDecoderStream())).getReader();
  try {
    for (let rest = '', done = false; !done;) {
      const c = await r.read(), l = (rest + (c.value ?? '')).split('\n');
      done = c.done;
      rest = done ? '' : /** @type {string} */ (l.pop());
      for (const s of l) { const m = /^(?:data:)?\s*(\{.*)$/.exec(s); if (m) yield /** @type {Json} */ (JSON.parse(/** @type {string} */ (m[1]))); }
    }
  } finally { r.cancel().catch(() => {}); }
}

/** @template T @param {ReadableStream<Uint8Array> | AsyncIterable<T, unknown, unknown>} stream
 * @param {Omit<import('../../../../../types/data.js').TreeMap<T>, 'children'> & { up?: keyof T | ((row: T) => string | null | undefined),
 *   top?: string }} [how] as for `fromTree`, and `up`: what a row is in
 * @returns {import('../../../../../types/data.js').Source & { ended: Promise<void> }} */
function fromStream(stream, how = {}) {
  const key = (/** @type {string} */ k) => /** @type {keyof T} */ (k), { up = key('up'), id = key('id'), top = 'Now', ...more } = how;
  const of = (/** @type {T} */ r, /** @type {keyof T | ((row: T) => unknown)} */ k) => typeof k === 'function' ? k(r) : r[k];
  /** @type {Map<string, T>} */ const rows = new Map();
  /** what is in each, by its id, and at the top by the root itself @type {Map<string | T, T[]>} */ let by = new Map();
  const root = /** @type {T} */ ({ [typeof id === 'string' ? id : 'id']: '/', name: top }), children = (/** @type {T} */ r) => by.get(r === root ? root : String(of(r, id)));
  // (one with no name has none here either, and is called by its id: rows.js)
  const source = fromTree(root, { ...more, id: r => r === root ? '/' : String(of(r, id)), name: r => r === root ? top : /** @type {string} */ (of(r, more.name ?? key('name'))), children });
  /** what came before that which it is in stands at the top until then. A new list each time: the old one may be in use */
  const tree = () => { by = new Map(); for (const r of rows.values()) { const q = of(r, up), k = q != null && rows.has(String(q)) ? String(q) : root, l = by.get(k); if (l) l.push(r); else by.set(k, [r]); } };
  let due = false, busy = false;
  async function tell() {
    if (busy) return;
    busy = true;
    try { while (due) { due = false; tree(); source.set(root); await source.get?.([], { signal: new AbortController().signal }); } } finally { busy = false; }
  }
  const ended = (async () => {
    for await (const r of 'getReader' in stream ? /** @type {AsyncIterable<T, unknown, unknown>} */ (rowsIn(/** @type {ReadableStream<Uint8Array>} */ (stream))) : stream) {
      const k = String(of(r, id));
      if (/** @type {{ gone?: unknown }} */ (r).gone) rows.delete(k); else rows.set(k, { ...rows.get(k), ...r });
      due = true;
      tell();
    }
  })();
  ended.catch(() => { /* who asks is told */ });
  return Object.assign(source, { ended });
}
export { fromStream, rowsIn };
