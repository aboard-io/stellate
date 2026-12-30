// @ts-check
// A SOURCE THAT GIVES ITS CHILDREN A PAGE AT A TIME, from a function of yours. What it gives is looked at before it is used, and
// what is not right is said with what to write. No page of a browser in it. MIT
import { FaultError as AtlasError, fault, told } from '../../../command-graph/faults.js';
import { list } from '../../../command-graph/json.js';
/** @typedef {import('../../../../../types/data.js').Source} Source */
/** @typedef {import('../../../../../types/data.js').Page} Page */
/** @typedef {import('../../../../../types/data.js').PageAsked} PageAsked */

const REPAIR = 'return { items: [{ id, name }], total, rev: 0 }';
/** What is wrong with a page, or null @param {unknown} p @param {string} id @param {PageAsked} q */
function wrongIn(p, id, q) {
  const at = `children("${id}", { from: ${q.from}, limit: ${q.limit} })`, wanted = 'a page: { items, total, rev }';
  if (!p || typeof p !== 'object') return fault('source.page', at, `it gave ${p === null ? 'null' : typeof p}.`, wanted, REPAIR);
  if (list(p)) return fault('source.page', at, 'it gave a list.', wanted,
    'return { items: list, total: list.length, rev: 0 }');
  const { items, rev, total, cursor } = /** @type {{ [K in keyof Page]?: unknown }} */ (p);
  if (!list(items)) return fault('source.items', at, `items is ${typeof items}. The page has: ${Object.keys(p).join(', ')}.`,
    'a list of things', REPAIR);
  if (!Number.isFinite(rev)) return fault('source.rev', at, `rev is ${JSON.stringify(rev) ?? 'missing'}.`,
    'a number that goes up when other children come, or another order', 'rev: 0, when they never change');
  if (total !== undefined && !(typeof total === 'number' && Number.isInteger(total) && total >= 0)) return fault('source.total', at,
    `total is ${JSON.stringify(total)}.`, 'how many there are in all, or nothing when that is not known', 'total: Number(count)');
  if (items.length > q.limit) return fault('source.many', at, `${items.length} things came for a page of ${q.limit}.`,
    'no more than were asked for', 'items: list.slice(from, from + limit)');
  if (cursor !== undefined && typeof cursor !== 'string') return fault('source.cursor', at, `cursor is ${typeof cursor}.`,
    'words that are given back for the next page', 'cursor: String(next)');
  const bad = items.findIndex(t => {
    if (!t || typeof t !== 'object') return true;
    const { id, name } = /** @type {{ id?: unknown, name?: unknown }} */ (t);
    return id == null && !name;
  });
  if (bad >= 0) return fault('source.item', `${at} items[${bad}]`, `it has no id and no name: ${JSON.stringify(items[bad])?.slice(0, 80)}.`,
    'an id, a name, or both', '{ id: row.key, name: row.title }');
  return null;
}
/** What was thrown for a page, as a fault that says what to look at @param {unknown} e @param {string} at */
const failed = (e, at) => e instanceof AtlasError ? e : new AtlasError([fault('source.failed', at, told(e),
  'a page', 'throw only when it cannot be had now. The map shows what it has, and asks again when a person says so', e)]);

/** @param {Source['children']} children @param {Partial<Source>} [more] @returns {Source} */
function fromPages(children, more = {}) {
  if (typeof children !== 'function') throw new AtlasError([fault('source.children', 'fromPages(children)',
    `it is ${typeof children}.`, 'a function that gives a page', 'fromPages(async (id, { from, limit, signal }) => ...)')]);
  return {
    ...more, root: more.root ?? '/',
    async children(id, q) {
      /** @type {Page} */ let page;
      try {
        page = await children(id, q);
      } catch (e) {
        // (one that was given up is no fault)
        q.signal?.throwIfAborted();
        throw failed(e, `children("${id}", { from: ${q.from}, limit: ${q.limit} })`);
      }
      const wrong = wrongIn(page, id, q);
      if (wrong) throw new AtlasError([wrong]);
      return page;
    },
  };
}
export { fromPages, wrongIn };
