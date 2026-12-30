// @ts-check
// HOW WIDE WORDS ARE, by pairs of letters: a letter stands where it does because of the one after it, as "AV" shows. What is
// measured here is what is drawn, in WebGL and on a canvas alike: gl.js gives this one function to all. MIT
import { cells, pieces, plain } from './words.js';
import { EM } from './field.js';

const FONTS = { text: '"Avenir Next", system-ui, sans-serif', code: 'ui-monospace, "SF Mono", Menlo, monospace' };
/** every letter of code is this wide, whatever the font says, for columns are counted in letters */ const CELL = 0.6;
/** One weight of a font. own: how wide what stands alone is. pair: how far the second of two letters is from the first, for those
 * under 256, and `far` for the others
 * @typedef {{ weight: number, own: Map<string, number>, pair: Float32Array, far: Map<number, number>, cell: number }} Face */

/** Letters as they are drawn. Of plain ones no two are made into one ("fi"), which would then not be the letters that were
 * measured: a browser does that where letters are apart, by however little. Where letters join they must not be
 * @param {CanvasRenderingContext2D} cx @param {string} font @param {boolean} single @param {number} [apart] */
function setFont(cx, font, single, apart = 0) {
  cx.font = font;
  cx.fontKerning = 'normal';
  cx.letterSpacing = (single ? apart || 0.001 : 0) + 'px';
}

/** @param {{ text?: string, code?: string }} [fonts] */
function measurer(fonts = {}) {
  let names = { ...FONTS, ...fonts };
  const cv = document.createElement('canvas');
  cv.width = cv.height = 1;
  const cx = /** @type {CanvasRenderingContext2D} */ (cv.getContext('2d'));
  /** @type {Map<number, Face>} */ const faces = new Map();
  let set = '';

  const fontOf = (/** @type {number} */ weight, /** @type {number} */ size) =>
    weight ? `${weight} ${size}px ${names.text}` : `500 ${size}px ${names.code}`;
  /** @param {Face} f @param {string} text */
  const raw = (f, text) => {
    const single = plain(text), key = f.weight + ' ' + single;
    if (set !== key) { setFont(cx, fontOf(f.weight, EM), single); set = key; }
    return cx.measureText(text).width / EM;
  };
  /** @param {number} weight @returns {Face} */
  function face(weight) {
    let f = faces.get(weight);
    if (!f) {
      f = { weight, own: new Map(), pair: new Float32Array(65536).fill(NaN), far: new Map(), cell: CELL };
      faces.set(weight, f);
      if (!weight) f.cell = raw(f, '0');
    }
    return f;
  }
  /** how wide one letter, or one word that is one picture, is @param {Face} f @param {string} text @param {boolean} joined */
  function alone(f, text, joined = false) {
    if (!f.weight && !joined) return CELL * (text.length === 1 && text < '\u0300' ? 1 : cells(text));
    let w = f.own.get(text);
    if (w === undefined) {
      if (f.own.size > 20000) f.own.clear();
      f.own.set(text, w = raw(f, text));
    }
    return w;
  }
  /** how far the second of two letters is from the first @param {Face} f @param {number} a @param {number} b */
  function step(f, a, b) {
    if (!f.weight) return CELL;
    if ((a | b) < 256) {
      const w = /** @type {number} */ (f.pair[a << 8 | b]);
      if (w === w) return w;
    }
    const near = a < 256 && b < 256, key = near ? a << 8 | b : a * 65536 + b;
    let w = near ? NaN : f.far.get(key) ?? NaN;
    if (w !== w) {
      const one = String.fromCharCode(a), two = String.fromCharCode(b);
      w = raw(f, one + two) - alone(f, two);
      if (near) f.pair[key] = w;
      else f.far.set(key, w);
    }
    return w;
  }
  /** The places of what is drawn, one after another. Calls `put` with each, and gives the width of all
   * @param {Face} f @param {string} text @param {(text: string, x: number, joined: boolean) => void} put */
  function places(f, text, put) {
    let x = 0;
    if (plain(text)) {
      for (let i = 0; i < text.length; ++i) {
        const t = /** @type {string} */ (text[i]);
        put(t, x, false);
        x += i + 1 < text.length ? step(f, text.charCodeAt(i), text.charCodeAt(i + 1)) : alone(f, t);
      }
      return x;
    }
    const l = pieces(text);
    l.forEach((p, i) => {
      const next = l[i + 1], pair = next && p.text.length === 1 && next.text.length === 1 && plain(p.text + next.text);
      put(p.text, x, p.joined);
      x += pair ? step(f, p.text.charCodeAt(0), next.text.charCodeAt(0)) : alone(f, p.text, p.joined);
    });
    return x;
  }
  const nothing = () => {};
  /** @param {string} text @param {number} weight */
  function measure(text, weight) {
    const f = face(weight), n = text.length;
    if (!plain(text)) return places(f, text, nothing);
    if (!weight) return n * CELL;
    if (!n) return 0;
    let x = 0, a = text.charCodeAt(0);
    for (let i = 1; i < n; ++i) {
      const b = text.charCodeAt(i), near = a < 256 && b < 256 ? /** @type {number} */ (f.pair[a << 8 | b]) : NaN;
      x += near === near ? near : step(f, a, b);
      a = b;
    }
    return x + alone(f, /** @type {string} */ (text[n - 1]));
  }
  function forget() { faces.clear(); set = ''; }
  return { measure, face, step, places, fontOf, forget,
    /** other fonts. false: they are the same @param {{ text?: string, code?: string }} next */
    fonts(next) {
      const to = { ...FONTS, ...next };
      if (to.text === names.text && to.code === names.code) return false;
      names = to;
      forget();
      return true;
    } };
}
/** @typedef {ReturnType<typeof measurer>} Measurer */
export { measurer, setFont, FONTS, CELL };
