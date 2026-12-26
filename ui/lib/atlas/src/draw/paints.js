// @ts-check
// THE COLORS, BY NUMBER. A mark holds the number of its paint, and the numbers are looked up where the marks are drawn. So other
// colors for the same names are one small table, and no mark is made again. No page in it. MIT

const ACROSS = 256, DOWN = 16, MOST = ACROSS * DOWN;
/** red, green, blue and how much, each 0 to 255. What cannot be read is grey @param {string} c @returns {number[]} */
function bytes(c) {
  if (c[0] === '#') {
    const long = c.length > 5, n = [];
    for (let i = 1; i < c.length; i += long ? 2 : 1) n.push(parseInt(long ? c.slice(i, i + 2) : c[i] + c[i], 16));
    if (n.length < 3 || n.some(Number.isNaN)) return [128, 128, 128, 255];
    return [n[0], n[1], n[2], n[3] ?? 255];
  }
  const m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+)(%?))?\s*\)$/.exec(c);
  if (!m) return [128, 128, 128, 255];
  const a = m[4] === undefined ? 1 : Number(m[4]) / (m[5] ? 100 : 1);
  return [m[1], m[2], m[3]].map(v => Math.min(255, Math.round(Number(v)))).concat(Math.round(Math.min(1, a) * 255));
}
const isColor = (/** @type {string} */ c) => c[0] === '#' || c.startsWith('rgb');

/** @param {Readonly<Record<string, string>>} [named] */
function paints(named = {}) {
  const table = new Uint8Array(MOST * 4);
  /** @type {Map<string, number>} */ const by = new Map();
  /** the rows that have not been sent */ let first = DOWN, last = -1;
  const write = (/** @type {number} */ n, /** @type {string} */ c) => {
    const at = table.subarray(4 * n, 4 * n + 4), to = bytes(c);
    if (to.every((v, i) => at[i] === v)) return;
    at.set(to);
    const row = Math.floor(n / ACROSS);
    first = Math.min(first, row);
    last = Math.max(last, row);
  };
  /** the color of a name, or the color itself @param {string} c */
  const colorOf = c => isColor(c) ? c : named[c] || '#808080';
  return {
    table, colorOf,
    /** the number of a color or of a name; -1 when there is no room for another @param {string} c */
    number(c) {
      let n = by.get(c);
      if (n === undefined) {
        n = by.size;
        if (n >= MOST) return -1;
        by.set(c, n);
        write(n, colorOf(c));
      }
      return n;
    },
    /** other colors for the names @param {Readonly<Record<string, string>>} next */
    name(next) {
      named = next;
      for (const [c, n] of by) if (!isColor(c)) write(n, colorOf(c));
    },
    /** begins again: no number that was given holds any more */
    clear() { by.clear(); },
    /** all of it must be sent, for the other side has lost it */
    all() { first = 0; last = DOWN - 1; },
    /** which rows are to be sent, once @returns {[first: number, count: number] | null} */
    take() {
      if (last < first) return null;
      const out = /** @type {[number, number]} */ ([first, last - first + 1]);
      first = DOWN;
      last = -1;
      return out;
    },
  };
}
export { paints, bytes, isColor, ACROSS, DOWN, MOST };
