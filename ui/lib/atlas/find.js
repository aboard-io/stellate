// @ts-check
// What comes first in a folder, and what to show while looking. MIT

/** Compare two rows for fromRows. Higher scores come first.
 * @template T @param {(row: T) => number} fit @param {(row: T) => number} liking */
function typical(fit, liking) {
  return (/** @type {T} */ a, /** @type {T} */ b) => fit(b) - fit(a) || liking(b) - liking(a);
}

/** Only the latest question may change the view. A short filter leaves the folder open.
 * @template T
 * @param {(words: string) => Promise<readonly T[]>} search
 * @param {(state: 'idle' | 'short' | 'looking' | 'failed' | 'empty' | 'found', hits: readonly T[], missing: number) => void} show
 * @param {number} [delay] */
function create(search, show, delay = 90) {
  let asked = 0;
  /** @type {ReturnType<typeof setTimeout> | undefined} */ let timer;
  function stop() {
    ++asked;
    clearTimeout(timer);
    timer = undefined;
  }
  /** @param {string} words @param {number} [missing] */
  function look(words, missing = 0) {
    stop();
    const mine = asked, text = words.trim();
    if (!text) return show('idle', [], 0);
    if (missing > 0) return show('short', [], missing);
    timer = setTimeout(async () => {
      timer = undefined;
      /** @type {readonly T[] | null} */ let hits;
      try { hits = await search(text); }
      catch { hits = null; }
      if (mine !== asked) return;
      if (!hits) show('failed', [], 0);
      else show(hits.length ? 'found' : 'empty', hits, 0);
    }, delay);
    show('looking', [], 0);
  }
  return { look, stop };
}

/** Something in a tree to choose from. also: what else it is called. in: what is in it
 * @typedef {{ readonly id: string, readonly name: string, readonly also?: readonly string[], readonly in?: readonly Branch[] }} Branch */
/** One row of it. deep: 0 at the top. kids: how many are in it. fit: how well it is called what is looked for, 0 when it is only here
 * for what is in it. why: the other name that it was found by
 * @template {Branch} B @typedef {{ thing: B, deep: number, kids: number, open: boolean, fit: number, why?: string }} Row */

const plain = (/** @type {string} */ s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** How well something is called this: 4 by its whole name, 3 by how its name begins, 2 by how a word in it begins, 1 by another name of
 * its own, 0 not at all. Accents and capitals make no difference
 * @param {string} words @param {string} name @param {readonly string[]} [also] */
function fit(words, name, also = []) {
  const w = plain(words), n = plain(name);
  if (!w) return 0;
  const begins = (/** @type {string} */ s) => s.startsWith(w) || s.split(/[^\p{L}\p{N}]+/u).some((_, i, l) => i > 0 && l.slice(i).join(' ').startsWith(w));
  return n === w ? 4 : n.startsWith(w) ? 3 : begins(n) ? 2 : also.some(a => begins(plain(a))) ? 1 : 0;
}

/** A tree as the rows that are to be seen. With words, only what is called so, and what that is in, which is then open.
 * @template {Branch} B @param {readonly B[]} top
 * @param {{ words?: string, folds?: ReadonlyMap<string, boolean>, now?: Iterable<string> }} [o] folds: what a person opened (true) or shut.
 * now: the ids that are chosen, so that one can see where they are @returns {Row<B>[]} */
function tree(top, o = {}) {
  const words = (o.words ?? '').trim(), now = new Set(o.now ?? []);
  /** @type {Row<B>[]} */ const out = [];
  /** @param {readonly B[]} l @returns {boolean} */
  const holds = l => l.some(b => now.has(b.id) || holds(/** @type {readonly B[]} */ (b.in ?? [])));
  /** @param {B} b @returns {boolean} */
  const some = b => fit(words, b.name, b.also) > 0 || (b.in ?? []).some(k => some(/** @type {B} */ (k)));
  /** @param {readonly B[]} l @param {number} deep */
  const add = (l, deep) => {
    for (const thing of l) {
      const all = /** @type {readonly B[]} */ (thing.in ?? []), mine = words ? fit(words, thing.name, thing.also) : 0, found = words ? all.filter(some) : all;
      if (words && !mine && !found.length) continue;
      // (one that is found itself, with nothing in it that is, can be opened, and then shows all that is in it)
      const said = o.folds?.get(thing.id), open = all.length > 0 && (said ?? (words ? found.length > 0 : holds(all)));
      const why = mine === 1 ? thing.also?.find(a => fit(words, a) > 0) : undefined;
      out.push({ thing, deep, kids: all.length, open, fit: mine, ...why === undefined ? {} : { why } });
      if (open) { if (words && !found.length) whole(all, deep + 1); else add(found, deep + 1); }
    }
  };
  /** @param {readonly B[]} l @param {number} deep */
  const whole = (l, deep) => { for (const thing of l) { const all = /** @type {readonly B[]} */ (thing.in ?? []), open = all.length > 0 && !!o.folds?.get(thing.id); out.push({ thing, deep, kids: all.length, open, fit: 0 }); if (open) whole(all, deep + 1); } };
  add(top, 0);
  return out;
}

/** Where the keys begin: at what is called so best, or at what is chosen. -1: at none
 * @param {readonly Row<Branch>[]} rows @param {Iterable<string>} [now] */
function best(rows, now = []) {
  const most = Math.max(0, ...rows.map(r => r.fit)), is = new Set(now);
  return most ? rows.findIndex(r => r.fit === most) : rows.findLastIndex(r => is.has(r.thing.id));
}

/** What a key does in the rows, as in any tree: up, down and by pages; right opens, left shuts or goes to what it is in. typing: the
 * caret is within words, so that left and right are the text's. null: the key is not for the tree
 * @param {readonly { deep: number, kids: number, open: boolean }[]} rows @param {number} at @param {string} key @param {boolean} [typing]
 * @returns {{ at: number, open?: boolean } | null} open: the row is to be opened, or shut */
function step(rows, at, key, typing = false) {
  const n = rows.length, r = rows[at], by = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8 }[key];
  if (!n) return null;
  if (by) return { at: Math.abs(by) > 1 ? Math.max(0, Math.min(n - 1, at + by)) : at < 0 ? (by > 0 ? 0 : n - 1) : (at + by + n) % n };
  if (typing || !r) return null;
  if (key === 'ArrowRight') return !r.kids ? null : r.open ? { at: at + 1 } : { at, open: true };
  if (key !== 'ArrowLeft') return null;
  if (r.open) return { at, open: false };
  const up = rows.findLastIndex((q, i) => i < at && q.deep < r.deep);
  return up < 0 ? null : { at: up };
}
export { best, create, fit, step, tree, typical };
