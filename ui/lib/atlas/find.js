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
export { create, typical };
