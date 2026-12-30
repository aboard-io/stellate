// @ts-check
// THE ORDER OF THINGS BESIDE EACH OTHER: that of the list, or by name as a person counts. No page in it. MIT

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
/** Names as a person looks for them: 2 comes before 10, and large and small letters are one. What is the same but for those
 * has an order too, so that it is always the same one @param {string} a @param {string} b */
const natural = (a, b) => collator.compare(a, b) || (a < b ? -1 : a > b ? 1 : 0);

/** A list sorted in pieces: what compares as the same stays as it was. It gives a new list
 * @template T @param {readonly T[]} list @param {(a: T, b: T) => number} compare @returns {Generator<void, T[], unknown>} */
function* sorted(list, compare) {
  const RUN = 256, n = list.length;
  let from = list.slice(), to = /** @type {T[]} */ (new Array(n));
  for (let i = 0; i < n; i += RUN) {
    const run = from.slice(i, i + RUN).sort(compare);
    for (let k = 0; k < run.length; ++k) from[i + k] = /** @type {T} */ (run[k]);
    yield;
  }
  for (let wide = RUN; wide < n; wide *= 2) {
    for (let at = 0; at < n; at += 2 * wide) {
      const mid = Math.min(at + wide, n), end = Math.min(at + 2 * wide, n);
      for (let k = at, a = at, b = mid; k < end; ++k) {
        const p = /** @type {T} */ (from[a]), q = /** @type {T} */ (from[b]);
        if (a < mid && (b >= end || compare(p, q) <= 0)) { to[k] = p; ++a; } else { to[k] = q; ++b; }
        if (k % 1024 === 0) yield;
      }
    }
    [from, to] = [to, from];
  }
  return from;
}
/** where a thing goes in a sorted list, after those that are the same
 * @template T @param {readonly T[]} list @param {T} one @param {(a: T, b: T) => number} compare */
function placeIn(list, one, compare) {
  let lo = 0, hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (compare(/** @type {T} */ (list[mid]), one) <= 0) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export { natural, sorted, placeIn };
