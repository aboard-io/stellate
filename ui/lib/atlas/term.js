// @ts-check
// THE SAME MAP IN A TERMINAL: a renderer for a display list with half blocks and true color, and a "pad" one for hardware with a few lit pads.
// It is also the proof that the core knows nothing of a page. A unit is half a cell: 1 across, 2 down to a cell... so a cell is 1 x 2 units. GPL-3.0-or-later
(function (root) {
'use strict';
/** @typedef {import('./index').Op} Op */
const rgb = (/** @type {string} */ c) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
/** @param {number} cols @param {number} rows */
function create(cols, rows) {
  const W = cols, H = rows * 2, px = new Float32Array(W * H * 3), chars = new Array(cols * rows).fill(''), inks = new Array(cols * rows).fill(null);
  /** @param {string} t */ const measure = t => [...t].length;
  /** @param {Op[]} list */
  function draw(list) {
    px.fill(233); chars.fill(''); inks.fill(null); let clip = [0, 0, W, H]; const clips = [];
    for (const o of list) {
      if (o.op === 'clip') { clips.push(clip); clip = [Math.max(clip[0], o.x), Math.max(clip[1], o.y), Math.min(clip[2], o.x + o.w), Math.min(clip[3], o.y + o.h)]; }
      else if (o.op === 'unclip') clip = clips.pop() || clip;
      else if (o.op === 'rect') { if (o.r < 0) continue; const x0 = Math.max(clip[0], Math.round(o.x)), x1 = Math.min(clip[2], Math.round(o.x + o.w)), y0 = Math.max(clip[1], Math.round(o.y)), y1 = Math.min(clip[3], Math.round(o.y + o.h)), c = rgb(o.color);
        for (let y = y0; y < y1; ++y) for (let x = x0; x < x1; ++x) { const i = 3 * (y * W + x); for (let k = 0; k < 3; ++k) px[i + k] += (c[k] - px[i + k]) * o.a; const q = (y >> 1) * cols + x; if (o.a > 0.5) chars[q] = ''; } }
      else if (o.op === 'text' && o.a > 0.5) { const row = Math.floor((o.y - 0.35 * o.size) / 2), x0 = Math.round(o.x); if (row < 0 || row >= rows) continue; [...o.text].forEach((ch, i) => { const x = x0 + i; if (x >= Math.max(0, clip[0]) && x < Math.min(cols, clip[2])) { chars[row * cols + x] = ch; inks[row * cols + x] = rgb(o.color); } }); }
    }
  }
  const at = (/** @type {number} */ x, /** @type {number} */ y) => { const i = 3 * (y * W + x); return [px[i], px[i + 1], px[i + 2]].map(Math.round); };
  return { measure, draw, width: W, height: H,
    /** plain letters, for a test or a log */ plain() { let s = ''; for (let r = 0; r < rows; ++r) { let l = ''; for (let c = 0; c < cols; ++c) l += chars[r * cols + c] || ' '; s += l.trimEnd() + '\n'; } return s; },
    /** with its colors, as a terminal shows it */ ansi() { let s = ''; for (let r = 0; r < rows; ++r) { let last = ''; for (let c = 0; c < cols; ++c) { const a = at(c, 2 * r), b = at(c, 2 * r + 1), ch = chars[r * cols + c], ink = ch ? inks[r * cols + c] : b, code = `\x1b[38;2;${ink.join(';')};48;2;${a.join(';')}m`; if (code !== last) { s += code; last = code; } s += ch || '\u2584'; } s += '\x1b[0m\n'; } return s; },
    /** the color of each of m x n pads: what is under its middle @param {number} m @param {number} n */ pads(m, n) { const out = []; for (let j = 0; j < n; ++j) for (let i = 0; i < m; ++i) out.push(at(Math.floor((i + 0.5) * W / m), Math.floor((j + 0.5) * H / n))); return out; } };
}
const api = { create };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
/** @type {any} */ (root).S88AtlasTerm = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
