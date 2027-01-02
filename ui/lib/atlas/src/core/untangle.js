// @ts-check
// FEWER LINES THAT CROSS: for a layout that puts things in rows, with lines from a row to a later one. Two things in a row change
// places when fewer lines cross then, until no two are left that do. It goes by the lines as they are seen, from thing to thing.
// Numbers in, numbers out, and the same answer each time. MIT
/** what a loop inside a list reads of it, which is there @param {ArrayLike<number>} l @param {number} i */
const num = (l, i) => /** @type {number} */ (l[i]);
/** how many pairs of lines are looked at in all, at the most, so that a tangle that nobody could read takes no longer than others */ const MOST = 3e6;
/** with more lines than this nothing is moved for them */ const MANY = 1000;

/** @param {readonly number[]} rank the row of each @param {readonly (readonly [from: number, to: number])[]} all the lines, each to a later row */
function tangle(rank, all) {
  const lines = all.length > MANY ? [] : all, across = Math.max(0, ...rank) + 1;
  const ends = lines.map(([a, b]) => /** @type {const} */ ([a, b, num(rank, a), num(rank, b)])), of = rank.map(() => /** @type {number[]} */ ([]));
  ends.forEach(([a, b], k) => { of[a]?.push(k); of[b]?.push(k); });
  /** Those that each could cross, by three numbers: which one, and where both are in the first and in the last row that they share. Two with
   * an end in common do not cross @type {number[][]} */ const foes = ends.map(() => []);
  ends.forEach(([a, b, top, foot], k) => ends.forEach(([p, q, high, low], m) => {
    const from = Math.max(top, high), to = Math.min(foot, low);
    if (m > k && from < to && p !== a && q !== b && p !== b && q !== a) { foes[k]?.push(m, from, to); foes[m]?.push(k, from, to); }
  }));
  const near = foes.map(l => Int32Array.from(l)), marked = new Uint8Array(lines.length);
  /** where each line is in each row */ const where = new Float64Array(lines.length * across);
  let looked = 0;
  const lay = (/** @type {ArrayLike<number>} */ at, /** @type {readonly number[]} */ some) => {
    for (const k of some) {
      const [a, b, top, foot] = /** @type {typeof ends[number]} */ (ends[k]), x = num(at, a), by = (num(at, b) - x) / (foot - top);
      for (let r = top; r <= foot; ++r) where[k * across + r] = x + by * (r - top);
    }
  };
  /** how many lines cross one of these, each pair once @param {readonly number[]} some */
  const among = some => {
    let n = 0;
    for (const k of some) marked[k] = 1;
    for (const k of some) {
      const l = /** @type {Int32Array} */ (near[k]), mine = k * across;
      looked += l.length / 3;
      for (let i = 0; i < l.length; i += 3) {
        const m = num(l, i), from = num(l, i + 1), to = num(l, i + 2);
        if ((num(where, mine + from) - num(where, m * across + from)) * (num(where, mine + to) - num(where, m * across + to)) < 0 && (m > k || !marked[m])) ++n;
      }
    }
    for (const k of some) marked[k] = 0;
    return n;
  };
  const every = lines.map((_, k) => k);
  return {
    /** @param {ArrayLike<number>} at where each is in its row */
    count(at) { lay(at, every); return among(every); },
    /** it has looked at as much as it may */
    get spent() { return looked >= MOST; },
    /** @param {readonly (readonly number[])[]} rows what may change places, which all take as much room @param {number[]} at where each is. It is changed
     * @param {(i: number, j: number) => number} [worth] how many fewer have to cross, for these two to change places */
    untie(rows, at, worth = () => 1) {
      lay(at, every);
      for (let some = true; some && looked < MOST;) {
        some = false;
        for (const l of rows) for (let p = 0; p < l.length; ++p) for (let q = p + 1; q < l.length && looked < MOST; ++q) {
          const i = num(l, p), j = num(l, q), on = [...of[i] ?? [], ...of[j] ?? []], was = among(on), least = worth(i, j);
          if (was < least) continue;
          const x = num(at, i), y = num(at, j);
          at[i] = y; at[j] = x;
          lay(at, on);
          if (was - among(on) >= least) some = true;
          else { at[i] = x; at[j] = y; lay(at, on); }
        }
      }
    },
  };
}
export { tangle };
