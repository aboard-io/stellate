// Shared CSS and SVG color parser: converts hex, rgb, hsl, and named colors to #rrggbb. MIT
import { before } from './util.mjs';

/** @type {Record<string, string>} */
const NAMED = {
  aliceblue: '#f0f8ff', antiquewhite: '#faebd7', aqua: '#00ffff', aquamarine: '#7fffd4',
  azure: '#f0ffff', beige: '#f5f5dc', bisque: '#ffe4c4', black: '#000000',
  blanchedalmond: '#ffebcd', blue: '#0000ff', blueviolet: '#8a2be2', brown: '#a52a2a',
  burlywood: '#deb887', cadetblue: '#5f9ea0', chartreuse: '#7fff00', chocolate: '#d2691e',
  coral: '#ff7f50', cornflowerblue: '#6495ed', cornsilk: '#fff8dc', crimson: '#dc143c',
  cyan: '#00ffff', darkblue: '#00008b', darkcyan: '#008b8b', darkgoldenrod: '#b8860b',
  darkgray: '#a9a9a9', darkgreen: '#006400', darkgrey: '#a9a9a9', darkkhaki: '#bdb76b',
  darkmagenta: '#8b008b', darkolivegreen: '#556b2f', darkorange: '#ff8c00', darkorchid: '#9932cc',
  darkred: '#8b0000', darksalmon: '#e9967a', darkseagreen: '#8fbc8f', darkslateblue: '#483d8b',
  darkslategray: '#2f4f4f', darkslategrey: '#2f4f4f', darkturquoise: '#00ced1',
  darkviolet: '#9400d3', deeppink: '#ff1493', deepskyblue: '#00bfff', dimgray: '#696969',
  dimgrey: '#696969', dodgerblue: '#1e90ff', firebrick: '#b22222', floralwhite: '#fffaf0',
  forestgreen: '#228b22', fuchsia: '#ff00ff', gainsboro: '#dcdcdc', ghostwhite: '#f8f8ff',
  gold: '#ffd700', goldenrod: '#daa520', gray: '#808080', green: '#008000',
  greenyellow: '#adff2f', grey: '#808080', honeydew: '#f0fff0', hotpink: '#ff69b4',
  indianred: '#cd5c5c', indigo: '#4b0082', ivory: '#fffff0', khaki: '#f0e68c',
  lavender: '#e6e6fa', lavenderblush: '#fff0f5', lawngreen: '#7cfc00', lemonchiffon: '#fffacd',
  lightblue: '#add8e6', lightcoral: '#f08080', lightcyan: '#e0ffff',
  lightgoldenrodyellow: '#fafad2', lightgray: '#d3d3d3', lightgreen: '#90ee90',
  lightgrey: '#d3d3d3', lightpink: '#ffb6c1', lightsalmon: '#ffa07a', lightseagreen: '#20b2aa',
  lightskyblue: '#87cefa', lightslategray: '#778899', lightslategrey: '#778899',
  lightsteelblue: '#b0c4de', lightyellow: '#ffffe0', lime: '#00ff00', limegreen: '#32cd32',
  linen: '#faf0e6', magenta: '#ff00ff', maroon: '#800000', mediumaquamarine: '#66cdaa',
  mediumblue: '#0000cd', mediumorchid: '#ba55d3', mediumpurple: '#9370db',
  mediumseagreen: '#3cb371', mediumslateblue: '#7b68ee', mediumspringgreen: '#00fa9a',
  mediumturquoise: '#48d1cc', mediumvioletred: '#c71585', midnightblue: '#191970',
  mintcream: '#f5fffa', mistyrose: '#ffe4e1', moccasin: '#ffe4b5', navajowhite: '#ffdead',
  navy: '#000080', oldlace: '#fdf5e6', olive: '#808000', olivedrab: '#6b8e23',
  orange: '#ffa500', orangered: '#ff4500', orchid: '#da70d6', palegoldenrod: '#eee8aa',
  palegreen: '#98fb98', paleturquoise: '#afeeee', palevioletred: '#db7093', papayawhip: '#ffefd5',
  peachpuff: '#ffdab9', peru: '#cd853f', pink: '#ffc0cb', plum: '#dda0dd',
  powderblue: '#b0e0e6', purple: '#800080', rebeccapurple: '#663399', red: '#ff0000',
  rosybrown: '#bc8f8f', royalblue: '#4169e1', saddlebrown: '#8b4513', salmon: '#fa8072',
  sandybrown: '#f4a460', seagreen: '#2e8b57', seashell: '#fff5ee', sienna: '#a0522d',
  silver: '#c0c0c0', skyblue: '#87ceeb', slateblue: '#6a5acd', slategray: '#708090',
  slategrey: '#708090', snow: '#fffafa', springgreen: '#00ff7f', steelblue: '#4682b4',
  tan: '#d2b48c', teal: '#008080', thistle: '#d8bfd8', tomato: '#ff6347',
  turquoise: '#40e0d0', violet: '#ee82ee', wheat: '#f5deb3', white: '#ffffff',
  whitesmoke: '#f5f5f5', yellow: '#ffff00', yellowgreen: '#9acd32'
};

/** @import { Match } from './util.mjs' */

/** Format one byte as two lowercase hex digits.
 * @param {number} n
 * @returns {string} */
function hex2(n) {
  const clamped = Math.max(0, Math.min(255, Math.round(n)));
  return clamped.toString(16).padStart(2, '0');
}

/** Convert RGB channels (0..255) to #rrggbb.
 * @param {number} r
 * @param {number} g
 * @param {number} b
 * @returns {string} */
function rgbToHex(r, g, b) {
  return '#' + hex2(r) + hex2(g) + hex2(b);
}

/** Convert HSL (h in deg, s and l in 0..100) to #rrggbb.
 * @param {number} h
 * @param {number} s
 * @param {number} l
 * @returns {string} */
function hslToHex(h, s, l) {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const lit = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * lit - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lit - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) {
    r = c;
    g = x;
  } else if (hue < 120) {
    r = x;
    g = c;
  } else if (hue < 180) {
    g = c;
    b = x;
  } else if (hue < 240) {
    g = x;
    b = c;
  } else if (hue < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

/** Parse one RGB channel token (0..255 or percentage).
 * @param {string} tok
 * @returns {number | null} */
function parseRgbChan(tok) {
  if (tok.endsWith('%')) {
    const v = Number(tok.slice(0, -1));
    return Number.isFinite(v) ? (v * 255) / 100 : null;
  }
  const v = Number(tok);
  return Number.isFinite(v) ? v : null;
}

/** Parse a CSS color string into lowercase #rrggbb, or null if not a plain color.
 * @param {string} raw
 * @returns {string | null} */
export function toHexColor(raw) {
  const s = raw.trim().toLowerCase();
  if (!s) return null;
  if (s[0] === '#') {
    const hex = s.slice(1);
    if (/^[0-9a-f]{6}$/.test(hex)) return '#' + hex;
    if (/^[0-9a-f]{8}$/.test(hex)) return '#' + hex.slice(0, 6);
    if (/^[0-9a-f]{3}$/.test(hex) || /^[0-9a-f]{4}$/.test(hex)) {
      return '#' + hex.slice(0, 3).replace(/./g, '$&$&');
    }
    return null;
  }
  const known = Object.hasOwn(NAMED, s) && NAMED[s];
  if (known) return known;
  const rgb = /** @type {Match<1> | null} */ (/^rgba?\(\s*([^)]+)\s*\)$/.exec(s));
  if (rgb) {
    const body = before(rgb[1], '/').trim();
    const [rRaw, gRaw, bRaw] = body.includes(',') ? body.split(',') : body.split(/\s+/);
    if (rRaw === undefined || gRaw === undefined || bRaw === undefined) return null;
    const r = parseRgbChan(rRaw.trim());
    const g = parseRgbChan(gRaw.trim());
    const b = parseRgbChan(bRaw.trim());
    if (r === null || g === null || b === null) return null;
    return rgbToHex(r, g, b);
  }
  const hsl = /** @type {Match<1> | null} */ (/^hsla?\(\s*([^)]+)\s*\)$/.exec(s));
  if (hsl) {
    const body = before(hsl[1], '/').trim();
    const [hPart, sPart, lPart] = body.includes(',') ? body.split(',') : body.split(/\s+/);
    if (hPart === undefined || sPart === undefined || lPart === undefined) return null;
    const hRaw = hPart.trim().replace(/deg$/, '');
    const sRaw = sPart.trim();
    const lRaw = lPart.trim();
    if (!sRaw.endsWith('%') || !lRaw.endsWith('%')) return null;
    const h = Number(hRaw);
    const sat = Number(sRaw.slice(0, -1));
    const lit = Number(lRaw.slice(0, -1));
    if (!Number.isFinite(h) || !Number.isFinite(sat) || !Number.isFinite(lit)) return null;
    return hslToHex(h, sat, lit);
  }
  return null;
}

/** Find hex, rgb(), and hsl() color literals inside a CSS value string.
 * @param {string} val
 * @returns {string[]} */
export function findColorsInValue(val) {
  /** @type {string[]} */
  const out = [];
  const rx = /#[0-9a-fA-F]{3,8}\b|rgba?\([^()]{1,60}\)|hsla?\([^()]{1,60}\)/g;
  /** @type {RegExpExecArray | null} */
  let m;
  while ((m = rx.exec(val)) !== null) {
    const hex = toHexColor(m[0]);
    if (hex) out.push(hex);
  }
  return out;
}
