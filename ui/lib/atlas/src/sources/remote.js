// @ts-check
// ANY SOURCE FROM ANYWHERE: `answers` is on the server and takes a Request and gives a Response, as Node, Deno, Bun and workers all
// have them, and `fromRemote` is the same source in the page. Only what a source may be asked goes over it: no query, no code. MIT
import { told } from '../../../command-graph/faults.js';
import { list, named } from '../../../command-graph/json.js';
/** @typedef {import('../../../../../types/data.js').Source} Source */
/** @typedef {import('../../../../../types/data.js').SourceChange} SourceChange */
/** @typedef {typeof MAY[number]} May */
/** how something is asked for @typedef {{ from: number, limit: number, cursor?: string, signal: AbortSignal }} Asked */
const MAY = /** @type {const} */ (['children', 'get', 'locate', 'content', 'search', 'links']);
const may = (/** @type {unknown} */ k) => MAY.find(m => m === k);
/** an id, or not too many @param {unknown} a @returns {a is string | readonly string[]} */
const isOf = a => typeof a === 'string' || list(a) && a.length <= 200 && a.every(i => typeof i === 'string');
/** @param {unknown} c @returns {c is SourceChange} */
const isChange = c => named(c) && ['patch', 'children', 'remove', 'reset'].some(t => t === c['type']);

/** A page of another site cannot ask it: what is asked is JSON, which a browser sends to nobody that has not allowed it
 * @param {Source} source @returns {(request: Request) => Promise<Response>} */
function answers(source) {
  const s = /** @type {{ [K in May]?: (of: string | readonly string[], how: Asked) => Promise<unknown> }} */ (source), no = (/** @type {number} */ status, /** @type {string} */ why) => Response.json({ why }, { status });
  return async request => {
    if (request.method === 'GET') return source.watch && request.headers.get('accept')?.includes('event-stream') ? news(source) : Response.json({ root: source.root, may: MAY.filter(k => s[k]), watch: !!source.watch });
    if (request.method !== 'POST' || !request.headers.get('content-type')?.startsWith('application/json')) return no(415, 'Ask with JSON');
    /** @type {unknown} */ let said;
    try { said = await request.json(); } catch { /* it is no list either */ }
    if (!list(said)) return no(400, 'That is not [what, of, how]');
    const [k, a, how] = said, what = may(k), { from, limit, cursor } = named(how) ? how : {};
    if (!what || !s[what] || !isOf(a)) return no(400, 'A source is not asked that');
    const n = (/** @type {unknown} */ v, /** @type {number} */ least, /** @type {number} */ most) => Math.min(most, Math.max(least, Math.trunc(Number(v)) || 0));
    try { return Response.json(await s[what](a, { from: n(from, 0, Number.MAX_SAFE_INTEGER), limit: n(limit, 1, 200), ...(typeof cursor === 'string' && { cursor }), signal: request.signal }) ?? null); }
    catch (e) { return no(500, told(e)); }
  };
}
/** what changes, as events @param {Source} source */
function news(source) {
  let stop = () => {};
  return new Response(new ReadableStream({
    start(/** @type {ReadableStreamDefaultController<Uint8Array>} */ c) { const say = (/** @type {string} */ t) => c.enqueue(new TextEncoder().encode(t)); say(': here\n\n'); stop = source.watch?.(e => say(`data: ${JSON.stringify(e)}\n\n`)) || stop; },
    cancel() { stop(); },
  }), { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store' } });
}

/** @param {string} url @param {{ fetch?: typeof fetch }} [o] @returns {Promise<Source>} */
async function fromRemote(url, o = {}) {
  const get = async (/** @type {RequestInit} */ init) => {
    const r = await (o.fetch || fetch)(url, init), a = /** @type {unknown} */ (await r.json().catch(() => null));
    if (!r.ok) throw Error(String(named(a) && a['why'] || `${url} answered ${r.status}`));
    return a;
  };
  const here = await get({}), { root, may: can, watch } = named(here) ? here : {};
  if (typeof root !== 'string' || !list(can)) throw Error(`${url} did not answer as a source does`);
  return { root, .../** @type {Pick<Source, 'children'> & Partial<Pick<Source, May>>} */ (Object.fromEntries(can.flatMap(q => may(q) || []).map(k => [k, (/** @type {string | readonly string[]} */ a, /** @type {Partial<Asked>} */ { signal, ...q } = {}) => get({ method: 'POST', ...(signal && { signal }), headers: { 'content-type': 'application/json' }, body: JSON.stringify([k, a, q]) })]))),
    ...(watch ? { watch(/** @type {(c: SourceChange) => void} */ changed) { const e = new EventSource(url); let cut = false; e.onmessage = (/** @type {MessageEvent<string>} */ m) => { const c = /** @type {unknown} */ (JSON.parse(m.data)); if (isChange(c)) changed(c); }; e.onerror = () => { cut = true; }; e.onopen = () => { if (cut) changed({ type: 'reset' }); cut = false; }; return () => e.close(); } } : {}) };
}
export { answers, fromRemote };
