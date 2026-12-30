// @ts-check
// THE DISTANCE TO THE EDGE of a letter, from its picture: Felzenszwalb and Huttenlocher's exact transform, both ways. From it
// a letter is sharp at every size. What it works in is kept, since a page of Japanese is a thousand of them. MIT

/** a letter is pictured with an em of this many px, and with this much room round it */ const EM = 48, PAD = 8;
/** how far from the edge the distance is told */ const SPREAD = 8;
const FAR = 1e20;
let out = new Float64Array(0), inn = out, line = out, cross = out, from = new Uint16Array(0);

/** @param {Uint8ClampedArray} data red, green, blue and how much @param {number} w @param {number} h @returns {Uint8Array} */
function field(data, w, h) {
  const n = w * h, m = Math.max(w, h);
  if (out.length < n) { out = new Float64Array(n); inn = new Float64Array(n); }
  if (line.length < m) { line = new Float64Array(m); cross = new Float64Array(m + 1); from = new Uint16Array(m); }
  for (let i = 0; i < n; ++i) {
    const a = /** @type {number} */ (data[4 * i + 3]) / 255;
    out[i] = a === 1 ? 0 : a === 0 ? FAR : Math.max(0, 0.5 - a) ** 2;
    inn[i] = a === 1 ? FAR : a === 0 ? 0 : Math.max(0, a - 0.5) ** 2;
  }
  for (const g of [out, inn]) {
    for (let x = 0; x < w; ++x) along(g, x, w, h);
    for (let y = 0; y < h; ++y) along(g, y * w, 1, w);
  }
  const r = new Uint8Array(n);
  for (let i = 0; i < n; ++i) {
    const d = Math.sqrt(/** @type {number} */ (out[i])) - Math.sqrt(/** @type {number} */ (inn[i]));
    r[i] = Math.max(0, Math.min(255, Math.round(255 * (0.5 - d / (2 * SPREAD)))));
  }
  return r;
}
/** one row or one column: the least of the parabolas over it
 * @param {Float64Array} g @param {number} at @param {number} step @param {number} n */
function along(g, at, step, n) {
  from[0] = 0;
  cross[0] = -FAR;
  cross[1] = FAR;
  line[0] = /** @type {number} */ (g[at]);
  for (let q = 1, k = 0; q < n; ++q) {
    const v = line[q] = /** @type {number} */ (g[at + q * step]);
    let x = 0;
    do {
      const r = /** @type {number} */ (from[k]);
      x = (v - /** @type {number} */ (line[r]) + q * q - r * r) / (q - r) / 2;
    } while (x <= /** @type {number} */ (cross[k]) && --k > -1);
    ++k;
    from[k] = q;
    cross[k] = x;
    cross[k + 1] = FAR;
  }
  for (let q = 0, k = 0; q < n; ++q) {
    while (/** @type {number} */ (cross[k + 1]) < q) ++k;
    const r = /** @type {number} */ (from[k]);
    g[at + q * step] = /** @type {number} */ (line[r]) + (q - r) * (q - r);
  }
}
export { field, EM, PAD, SPREAD };
