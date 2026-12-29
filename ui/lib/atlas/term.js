// @ts-check
// THE SAME MAP IN A TERMINAL: a list of marks with half blocks and true color, and as a few lit pads for hardware that has those.
// It is also the proof that the core knows nothing of a page. A unit is half a cell: a cell is 1 across and 2 down. MIT
import { flat } from './src/draw/pen.js';
import { bytes, colorIn } from './src/draw/paints.js';
import { cells, letters } from './src/draw/words.js';

/** @typedef {import('./src/draw/ops.js').Mark} Mark */
/** red, green and blue, each 0 to 255 @typedef {[r: number, g: number, b: number]} Rgb */
const PAPER = 233;
/** the second cell of a wide letter, which has nothing of its own */ const REST = null;
/** what is thinner than this is not drawn as a line round a box: it would be as thick as a word */ const THIN = 0.5;

/** how many cells words take @param {string} text */
const measure = text => {
  let n = 0;
  for (const c of letters(text)) n += cells(c);
  return n;
};

/** @param {number} cols @param {number} rows @param {import('./src/draw/ops.js').DrawLook} [look] */
function create(cols, rows, look = {}) {
  const W = cols, H = rows * 2, px = new Float32Array(W * H * 3);
  /** @type {(string | null)[]} */ const chars = new Array(cols * rows).fill('');
  /** @type {(Rgb | null)[]} */ const inks = new Array(cols * rows).fill(null);
  const rgb = (/** @type {string} */ c) => /** @type {Rgb} */ (bytes(colorIn(look.paints || {}, c)).slice(0, 3));
  /** what is not cut off @type {[x: number, y: number, x1: number, y1: number]} */ let clip = [0, 0, W, H];

  /** a letter is gone when something lies over a part of it @param {number} at */
  function wipe(at) {
    if (chars[at] === REST) chars[at - 1] = '';
    if (chars[at + 1] === REST && (at + 1) % cols) chars[at + 1] = '';
    chars[at] = '';
  }
  /** @param {number} x @param {number} y @param {Rgb} c @param {number} a */
  function dot(x, y, c, a) {
    if (x < Math.max(0, clip[0]) || x >= Math.min(W, clip[2]) || y < Math.max(0, clip[1]) || y >= Math.min(H, clip[3])) return;
    const i = 3 * (y * W + x);
    for (let k = 0; k < 3; ++k) { const was = /** @type {number} */ (px[i + k]); px[i + k] = was + (/** @type {number} */ (c[k]) - was) * a; }
    if (a > 0.5) wipe((y >> 1) * cols + x);
  }
  /** a box. What is thin and long is half a cell thick, and not gone
   * @param {number} x @param {number} y @param {number} w @param {number} h @param {string} color @param {number} a */
  function box(x, y, w, h, color, a) {
    const c = rgb(color);
    /** @type {(from: number, long: number, other: number) => [number, number]} */ const side = (from, long, other) => {
      const p = Math.round(from), q = Math.round(from + long);
      return p === q && long >= 0.2 && other >= 1 ? [Math.floor(from), Math.floor(from) + 1] : [p, q];
    };
    const [x0, x1] = side(x, w, h), [y0, y1] = side(y, h, w);
    for (let v = Math.max(0, y0); v < Math.min(H, y1); ++v) for (let u = Math.max(0, x0); u < Math.min(W, x1); ++u) dot(u, v, c, a);
  }
  /** @param {string} words @param {number} x @param {number} row @param {string} color @param {number} [end] */
  function write(words, x, row, color, end = Infinity) {
    const from = Math.max(0, clip[0]), to = Math.min(cols, clip[2], end), ink = rgb(color);
    if (row < 0 || row >= rows || 2 * row + 1 < clip[1] || 2 * row >= clip[3]) return;
    let at = Math.round(x);
    for (const c of letters(words)) {
      const n = cells(c), cell = row * cols + at;
      if (n && at >= from && at + n <= to) {
        for (let k = 0; k < n; ++k) { wipe(cell + k); inks[cell + k] = ink; }
        chars[cell] = c;
        if (n === 2) chars[cell + 1] = REST;
      }
      at += n;
    }
  }
  /** @param {readonly number[]} p @param {string} color @param {number} a */
  function line(p, color, a) {
    const c = rgb(color), /** @type {Set<number>} */ seen = new Set();
    for (let i = 0; i + 3 < p.length; i += 2) {
      const x0 = /** @type {number} */ (p[i]), y0 = /** @type {number} */ (p[i + 1]), dx = /** @type {number} */ (p[i + 2]) - x0, dy = /** @type {number} */ (p[i + 3]) - y0;
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) * 2));
      if (n > 1e5) continue;
      for (let k = 0; k <= n; ++k) {
        const x = Math.floor(x0 + dx * k / n), y = Math.floor(y0 + dy * k / n);
        if (!seen.has(y * W + x)) { seen.add(y * W + x); dot(x, y, c, a); }
      }
    }
  }
  /** @param {readonly Mark[]} list */
  function draw(list) {
    px.fill(PAPER);
    chars.fill('');
    inks.fill(null);
    clip = [0, 0, W, H];
    /** @type {(typeof clip)[]} */ const clips = [];
    for (const o of flat(list)) {
      if (o.op === 'clip') {
        clips.push(clip);
        clip = [Math.max(clip[0], Math.round(o.x)), Math.max(clip[1], Math.round(o.y)),
          Math.min(clip[2], Math.round(o.x + o.w)), Math.min(clip[3], Math.round(o.y + o.h))];
      } else if (o.op === 'unclip') clip = clips.pop() || clip;
      else if (o.op === 'rect') {
        if (o.r < 0 && o.line === undefined || o.line !== undefined && o.line < THIN) continue;
        const l = o.line;
        if (!l || l >= Math.min(o.w, o.h) / 2) { box(o.x, o.y, o.w, o.h, o.color, o.a); continue; }
        for (const y of [o.y, o.y + o.h - l]) box(o.x, y, o.w, l, o.color, o.a);
        for (const x of [o.x, o.x + o.w - l]) box(x, o.y + l, l, o.h - 2 * l, o.color, o.a);
      } else if (o.a <= 0.5 && o.op !== 'line') continue;
      else if (o.op === 'text') write(o.text, o.x, Math.floor((o.y - 0.35 * o.size) / 2), o.color);
      else if (o.op === 'line') line(o.points, o.color, o.a);
      else if (o.op === 'sign') write(letters(o.say || '')[0] || '\u2022', o.x, Math.floor((o.y + o.size / 2) / 2), o.color);
      else if (o.op === 'image' && o.say) write(o.say, o.x, Math.floor((o.y + o.h / 2) / 2), look.paints?.['ink'] ? 'ink' : '#1c1e21', o.x + o.w);
    }
  }
  /** @type {(x: number, y: number) => Rgb} */ const at = (x, y) => {
    const i = 3 * (y * W + x), part = (/** @type {number} */ k) => Math.round(/** @type {number} */ (px[i + k]));
    return [part(0), part(1), part(2)];
  };
  return {
    measure, draw, width: W, height: H,
    /** plain letters, for a test or a log */
    plain() {
      let s = '';
      for (let r = 0; r < rows; ++r) s += chars.slice(r * cols, (r + 1) * cols).map(c => c === REST ? '' : c || ' ').join('').trimEnd() + '\n';
      return s;
    },
    /** with its colors, as a terminal shows it */
    ansi() {
      let s = '';
      for (let r = 0; r < rows; ++r) {
        let last = '';
        for (let c = 0; c < cols; ++c) {
          const ch = chars[r * cols + c];
          if (ch === REST) continue;
          const a = at(c, 2 * r), b = at(c, 2 * r + 1), ink = ch && inks[r * cols + c] || b;
          const code = `\x1b[38;2;${ink.join(';')};48;2;${a.join(';')}m`;
          if (code !== last) { s += code; last = code; }
          s += ch || '\u2584';
        }
        s += '\x1b[0m\n';
      }
      return s;
    },
    /** the color of each of m x n pads: what is under its middle @param {number} m @param {number} n */
    pads(m, n) {
      /** @type {Rgb[]} */ const out = [];
      for (let j = 0; j < n; ++j) for (let i = 0; i < m; ++i) out.push(at(Math.floor((i + 0.5) * W / m), Math.floor((j + 0.5) * H / n)));
      return out;
    },
  };
}
export { create };
