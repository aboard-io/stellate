// @ts-check
// COLORS AS NUMBERS: how light one is, how far two are apart, for whom, and the nearest one that can be read. No page in it.
// MIT

/** red, green and blue, or what is made of them @typedef {[number, number, number]} Three */
/** @param {string} c @returns {Three} */
const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const text = (/** @type {number[]} */ a) =>
  '#' + a.map(n => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0')).join('');
const bright = (/** @type {number} */ n) => n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
const coded = (/** @type {number} */ n) => n <= 0.0031308 ? n * 12.92 : 1.055 * n ** (1 / 2.4) - 0.055;
/** @param {string} c @returns {Three} */
const brights = c => { const [r, g, b] = hex(c); return [bright(r / 255), bright(g / 255), bright(b / 255)]; };
/** @param {unknown} c @returns {c is `#${string}`} */
const isColor = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);

/** An answer that is always the same is worked out once. The oldest are let go @template T
 * @param {Map<string, T>} kept @param {string} key @param {() => T} make @returns {T} */
function once(kept, key, make) {
  let q = kept.get(key);
  if (q === undefined) {
    if (kept.size > 9000) kept.clear();
    kept.set(key, q = make());
  }
  return q;
}
/** @type {Map<string, number>} */ const lights = new Map();
/** how much light a color gives, 0 to 1 @param {string} c */
const lum = c => once(lights, c, () => {
  const [r, g, b] = brights(c);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
});
/** how well one is seen on the other, 1 to 21 @param {string} a @param {string} b */
function ratio(a, b) {
  const x = lum(a), y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** @type {Map<string, string>} */ const mixes = new Map();
/** two colors mixed, k of the second, in 64 steps @param {string} a @param {string} b @param {number} k */
function mix(a, b, k) {
  const q = Math.round(k * 64);
  return once(mixes, a + b + q, () => {
    const [r, g, u] = hex(a), y = hex(b), of = (/** @type {number} */ n, /** @type {number} */ m) => n * (1 - q / 64) + m * q / 64;
    return text([of(r, y[0]), of(g, y[1]), of(u, y[2])]);
  });
}

// ---- OKLab: equal steps in it look equal
/** @param {string} c @returns {Three} lightness, and two of color */
function lab(c) {
  const [r, g, b] = brights(c);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
}
/** its light parts, which may be out of what a screen can show @param {Three} c */
function screen([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}
/** The same hue at another lightness, with as much of its color as a screen has there @param {string} c @param {number} L */
function atLight(c, L) {
  const [, a, b] = lab(c);
  for (let k = 1; k > 0; k -= 0.05) {
    const rgb = screen([L, a * k, b * k]);
    if (rgb.every(n => n > -0.001 && n < 1.001)) return text(rgb.map(n => 255 * coded(Math.max(0, Math.min(1, n)))));
  }
  return text([1, 1, 1].map(() => 255 * coded(L ** 3)));
}
/** @type {Map<string, string>} */ const moved = new Map();
/** The nearest color of the same hue that is `least` to 1 on all of these. '' when there is none
 * @param {string} c @param {readonly string[]} on @param {number} least */
function readable(c, on, least) {
  const good = (/** @type {string} */ q) => on.every(f => ratio(q, f) >= least);
  return good(c) ? c : once(moved, c + on.join('') + least, () => {
    const from = lab(c)[0];
    for (let step = 0.005; step <= 1; step += 0.005) for (const way of [-1, 1]) {
      const L = from + way * step;
      if (L < 0 || L > 1) continue;
      const q = atLight(c, L);
      if (good(q)) return q;
    }
    return ['#000000', '#ffffff'].find(good) || '';
  });
}
/** how different two look: 0.02 can just be seen, 0.1 is another color @param {string} a @param {string} b */
function apart(a, b) {
  const x = lab(a), y = lab(b);
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}

/** What is seen without one of the three sorts of cones (Machado, Oliveira and Fernandes, 2009)
 * @typedef {readonly [number, number, number, number, number, number, number, number, number]} Cones
 * @typedef {'no red cones' | 'no green cones' | 'no blue cones'} Blind */
/** @type {Readonly<Record<Blind, Cones>>} */
const BLIND = {
  'no red cones': [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  'no green cones': [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  'no blue cones': [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
};
/** @param {string} c @param {Blind} how */
function seenBy(c, how) {
  const m = BLIND[how], [r, g, b] = brights(c);
  const of = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => 255 * coded(Math.max(0, x * r + y * g + z * b));
  return text([of(m[0], m[1], m[2]), of(m[3], m[4], m[5]), of(m[6], m[7], m[8])]);
}

export { BLIND, apart, atLight, hex, isColor, lab, lum, mix, ratio, readable, seenBy, text };
