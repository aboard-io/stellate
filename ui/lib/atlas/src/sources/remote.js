// @ts-check
// ANY SOURCE FROM ANYWHERE: `answers` is on the server and takes a Request and gives a Response, as Node, Deno, Bun and workers all
// have them, and `fromRemote` is the same source in the page. Only what a source may be asked goes over it: no query, no code. MIT
import { told } from '../../../command-graph/faults.js';
/** @typedef {import('../../../../../types/data.js').Source} Source */
const MAY = ['children', 'get', 'locate', 'content', 'search', 'links'];

/** A page of another site cannot ask it: what is asked is JSON, which a browser sends to nobody that has not allowed it
 * @param {Source} source @returns {(request: Request) => Promise<Response>} */
function answers(source) {
  const /** @type {any} */ s = source, no = (/** @type {number} */ status, /** @type {string} */ why) => Response.json({ why }, { status });
  return async request => {
    if (request.method === 'GET') return s.watch && request.headers.get('accept')?.includes('event-stream') ? news(s) : Response.json({ root: s.root, may: MAY.filter(k => s[k]), watch: !!s.watch });
    if (request.method !== 'POST' || !request.headers.get('content-type')?.startsWith('application/json')) return no(415, 'Ask with JSON');
    let what, a, q;
    try { [what, a, q] = await request.json(); } catch { return no(400, 'That is not [what, of, how]'); }
    if (!MAY.includes(what) || !s[what] || !(typeof a === 'string' || Array.isArray(a) && a.length <= 200 && a.every(i => typeof i === 'string'))) return no(400, 'A source is not asked that');
    const n = (/** @type {any} */ v, /** @type {number} */ least, /** @type {number} */ most) => Math.min(most, Math.max(least, Math.trunc(Number(v)) || 0));
    try { return Response.json(await s[what](a, { from: n(q?.from, 0, Number.MAX_SAFE_INTEGER), limit: n(q?.limit, 1, 200), ...(typeof q?.cursor === 'string' && { cursor: q.cursor }), signal: request.signal }) ?? null); }
    catch (e) { return no(500, told(e)); }
  };
}
/** what changes, as events @param {any} s */
function news(s) {
  let stop = () => {};
  return new Response(new ReadableStream({
    start(c) { const say = (/** @type {string} */ t) => c.enqueue(new TextEncoder().encode(t)); say(': here\n\n'); stop = s.watch((/** @type {any} */ e) => say(`data: ${JSON.stringify(e)}\n\n`)); },
    cancel() { stop(); },
  }), { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store' } });
}

/** @param {string} url @param {{ fetch?: typeof fetch }} [o] @returns {Promise<Source>} */
async function fromRemote(url, o = {}) {
  const get = async (/** @type {any} */ init) => {
    const r = await (o.fetch || fetch)(url, init), a = await r.json().catch(() => null);
    if (!r.ok) throw Error(a?.why || `${url} answered ${r.status}`);
    return a;
  };
  const { root, may, watch } = await get({});
  return { root, ...Object.fromEntries(may.filter((/** @type {string} */ k) => MAY.includes(k)).map((/** @type {string} */ k) => [k, (/** @type {any} */ a, /** @type {any} */ { signal, ...q } = {}) => get({ method: 'POST', signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify([k, a, q]) })])),
    ...(watch && { watch(/** @type {(c: any) => void} */ changed) { const e = new EventSource(url); let cut = false; e.onmessage = m => changed(JSON.parse(m.data)); e.onerror = () => { cut = true; }; e.onopen = () => { if (cut) changed({ type: 'reset' }); cut = false; }; return () => e.close(); } }) };
}
export { answers, fromRemote };
