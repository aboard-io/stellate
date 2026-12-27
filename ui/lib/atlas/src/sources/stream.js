// @ts-check
// WHAT HAPPENS NOW, AS A MAP: rows that come one by one, each with an `id` and what it is in, as `up`. A row that comes again is
// the same thing with other facts; `{ id, gone: true }` takes it away. It takes the body of any `fetch`, as lines of JSON or as
// events, or anything that `for await` reads. The map is told as often as it can follow, and no oftener. MIT
import { fromTree } from './rows.js';

/** each line that holds an object. (a reader and not `for await`, which Safari learned late)
 * @param {ReadableStream<Uint8Array>} body @returns {AsyncGenerator<any>} */
async function* rowsIn(body) {
  const r = body.pipeThrough(/** @type {any} */ (new TextDecoderStream())).getReader();
  try {
    for (let rest = '', done = false; !done;) {
      const c = await r.read(), l = (rest + (c.value ?? '')).split('\n');
      done = c.done;
      rest = done ? '' : /** @type {string} */ (l.pop());
      for (const s of l) { const m = /^(?:data:)?\s*(\{.*)$/.exec(s); if (m) yield JSON.parse(m[1]); }
    }
  } finally { r.cancel().catch(() => {}); }
}

/** @param {ReadableStream<Uint8Array> | AsyncIterable<any>} stream @param {any} [how] as for `fromTree`, and `up`: what a row is in
 * @returns {import('../../../../../types/data.js').Source & { ended: Promise<void> }} */
function fromStream(stream, how = {}) {
  const { up = 'up', id = 'id', top = 'Now', ...more } = how, of = (/** @type {any} */ r, /** @type {any} */ k) => typeof k === 'function' ? k(r) : r[k];
  /** @type {Map<string, any>} */ const rows = new Map();
  /** @type {Map<any, any[]>} */ let by = new Map();
  const root = { [typeof id === 'string' ? id : 'id']: '/', name: top }, children = (/** @type {any} */ r) => by.get(r === root ? root : String(of(r, id)));
  const source = fromTree(root, { ...more, id: (/** @type {any} */ r) => r === root ? '/' : String(of(r, id)), name: (/** @type {any} */ r) => r === root ? top : of(r, more.name ?? 'name'), children });
  /** what came before that which it is in stands at the top until then. A new list each time: the old one may be in use */
  const tree = () => { by = new Map(); for (const r of rows.values()) { const q = of(r, up), k = q != null && rows.has(String(q)) ? String(q) : root, l = by.get(k); if (l) l.push(r); else by.set(k, [r]); } };
  let due = false, busy = false;
  async function tell() {
    if (busy) return;
    busy = true;
    try { while (due) { due = false; tree(); source.set(root); await source.get?.([], { signal: new AbortController().signal }); } } finally { busy = false; }
  }
  const ended = (async () => {
    for await (const r of 'getReader' in stream ? rowsIn(/** @type {any} */ (stream)) : stream) {
      const k = String(of(r, id));
      if (r.gone) rows.delete(k); else rows.set(k, { ...rows.get(k), ...r });
      due = true;
      tell();
    }
  })();
  ended.catch(() => { /* who asks is told */ });
  return Object.assign(source, { ended });
}
export { fromStream, rowsIn };
