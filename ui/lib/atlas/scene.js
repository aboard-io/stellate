// @ts-check
// A VIEW OF A SPACE AS A LIST OF THINGS TO DRAW (docs/ZUI-MATH.md, 8 and 12). It walks down from the root as far as can be seen, says what
// it wants loaded, and gives rectangles, words and pictures in the window's units, back to front. It never asks what draws them.
// Words are measured with one function the host gives. No page in it. MIT
(function (root) {
'use strict';
const A = /** @type {any} */ (root).S88AtlasMath || (typeof require !== 'undefined' ? require('./math.js') : null);
/** @typedef {import('./index').Op} Op */
/** @typedef {import('./index').View} View */
/** what was drawn of a node, for a press, the arrows and the lock
 * @typedef {{ id: string, name: string, kind: string, chunk: string, i: number, x: number, y: number, w: number, h: number, depth: number, near: boolean, more: number, up: string | null, size: number, note: string }} Shown */
const INK = '#1c1e21', PAPER = '#ffffff', LINE_LOW = 7, LINE_FULL = 9;
/** how light a color is, for the ink on it @param {string} c */
const lum = c => { const v = [1, 3, 5].map(i => { const q = parseInt(c.slice(i, i + 2), 16) / 255; return q <= 0.03928 ? q / 12.92 : ((q + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
const inks = new Map(), inkOn = (/** @type {string} */ c) => { let i = inks.get(c); if (!i) { i = lum(c) > 0.3 ? INK : PAPER; inks.set(c, i); } return i; };
/** two colors mixed, k of the second @param {string} a @param {string} b @param {number} k */
const mixes = new Map(), mix = (/** @type {string} */ a, /** @type {string} */ b, /** @type {number} */ k) => { const q = Math.round(k * 64), key = a + b + q; let v = mixes.get(key); if (!v) { v = '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - q / 64) + parseInt(b.slice(i, i + 2), 16) * q / 64).toString(16).padStart(2, '0')).join(''); if (mixes.size > 5000) mixes.clear(); mixes.set(key, v); } return v; };
const count = (/** @type {number} */ n) => n >= 1e6 ? (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + 'M' : n >= 1e4 ? Math.round(n / 1000) + 'k' : String(n).replace(/\B(?=(\d{3})+$)/g, ',');

/** @param {{ space: any, measure: (text: string, weight: number) => number, unit?: number, top?: number, code?: Record<string, string>, ground?: string, lineSize?: number, heat?: Map<string, number> }} o
 * unit: how large a "pixel" of the rules is in this window's units (a terminal's half cell is about 8 px, so 1/8); top: what the bar over the map takes */
function create(o) {
  const space = o.space, U = o.unit || 1, FAR = A.FAR * U, ground = o.ground || '#e9ebea', code = o.code || {};
  /** how open each thing is @type {Map<string, number>} */ let open = new Map();
  /** @type {Shown[]} */ let shown = []; /** @type {Map<string, Shown>} */ let byId = new Map();
  const widths = new Map(), wide = (/** @type {string} */ t, /** @type {number} */ w) => { const k = w + t; let v = widths.get(k); if (v == null) { v = o.measure(t, w); if (widths.size > 50000) widths.clear(); widths.set(k, v); } return v; };
  /** a name in as few lines as let it be large: [size, lines]; null if it cannot be read @param {string} name @param {number} w @param {number} h @param {number} top */
  const fits = new Map();
  function face(name, w, h, top) {
    const k = name + '|' + Math.round(w / (4 * U)) + '|' + Math.round(h / (4 * U)) + '|' + top; let q = fits.get(k); if (q !== undefined) return q;
    // (a file's name may be broken at its own joints, never inside a word)
    const words = name.split(/(?<=[\s/_.-])|(?<=[a-z])(?=[A-Z])/), best = { size: 0, lines: [name] };
    for (let n = 1; n <= Math.min(3, words.length); ++n) { const total = wide(name, 600), l = ['']; for (const x of words) { const c = l[l.length - 1]; if (c && l.length < n && wide(c + x, 600) > total / n * 1.12) l.push(x); else l[l.length - 1] = c + x; } const t = l.map(s => s.trim()), size = Math.min(top, h / t.length / 1.15, w / Math.max(...t.map(s => wide(s, 600)))); if (size > best.size * 1.08) { best.size = size; best.lines = t; } }
    q = best.size >= 11 * U ? best : null; if (fits.size > 20000) fits.clear(); fits.set(k, q); return q;
  }
  /** a name cut to a width, whole or with an ellipsis; '' when three letters do not go in @param {string} t @param {number} size @param {number} most @param {number} weight */
  function cut(t, size, most, weight) { if (wide(t, weight) * size <= most) return t; let lo = 0, hi = t.length; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (wide(t.slice(0, m) + '\u2026', weight) * size <= most) lo = m; else hi = m - 1; } return lo >= 3 ? t.slice(0, lo) + '\u2026' : ''; }

  /** how many letters across a text needs: 19 lines in 20 fit, and what is longer runs on to its column's edge. Reckoned once a page of it has come, and kept, so that nothing jumps */
  function wideOf(/** @type {any} */ t) { if (t.wide && t.of === t.pages.size) return t.wide; const l = []; for (let i = 0; i < t.lines.length; i += Math.ceil(t.lines.length / 4000)) if (t.lines[i]) l.push(t.lines[i].length); l.sort((a, b) => a - b); t.of = t.pages.size; t.wide = A.clamp(Math.ceil((l[Math.floor(l.length * 0.95)] || 60) / 8) * 8, 24, 120); return t.wide; }

  /** @param {View} v @param {{ w: number, h: number }} win @param {number} dt ms since the last one @param {{ layer?: string, chosen?: string | null, found?: Set<string> | null, still?: boolean, end?: View | null, hide?: string | null }} [q]
   * end: where a flight ends, whose chunks are asked for first. hide: a thing the host draws itself (locked) */
  function build(v, win, dt, q = {}) {
    space.begin(); shown = []; byId = new Map(); /** @type {Op[]} */ const out = [], next = new Map(); let busy = false, holes = 0;
    if (q.end) walk(q.end, true); walk(v, false); space.end(); open = next;
    return { list: out, busy, holes };
    /** @param {View} view @param {boolean} ask only say what is wanted */
    function walk(view, ask) {
      const root0 = space.get(space.source.root, 0); if (!root0) { if (!ask) ++holes; return; }
      const c = root0.c; node(root0, 0, A.place(view, { x: 0, y: 0, w: 1, h: 1 / c.aspect }), 0, 1, null, o.top || 0, ask);
    }
    /** one thing. s: where it is on the screen. a: how much of it is seen. head: how far down headings already reach @returns {void} */
    function node(h, i, s, depth, a, up, head, ask, rows = 0) {
      if (!A.inSight(s, win) || s.w < 1) return;
      const c = h.c, id = c.ids[i], kind = c.kinds[c.kind[i]], name = c.names[i], was = open.get(id), isNear = A.isNear(s, win, (was || 0) > 0.5, FAR) && (!depth || A.past(A.head(s), 13 * U, (was || 0) > 0.5)), split = !!(c.more[i] & 1) && i > 0;
      let own = h, at = i, kids = h.kids[i];
      if (split && isNear) { const got = space.get(id, (ask ? 0 : 10) + A.cost(s, win)); if (got) { own = got; at = 0; kids = got.kids[0]; } }
      if (ask) { if (isNear) for (const k of kids) node(own, k, inChunk(own, k, own === h ? null : s, h, i, s), depth + 1, 1, id, 0, true); return; }
      const has = kids.length > 0, text = !!(c.more[i] & 2), can = isNear && (has || text), op = q.still ? (can ? 1 : 0) : was == null && (!up || byId.has(up) && open.get(up) === undefined) ? (can ? 1 : 0) : A.opening(was || 0, can, dt); next.set(id, op); if (op !== (can ? 1 : 0)) busy = true;
      const base = c.colors[c.color[i]] || '#c9cfd0', heat = o.heat && o.heat.get(id) || 0, layer = q.layer && c.layers && c.layers[q.layer], lay = layer ? layer[i] : -1, faded = q.found && !q.found.has(id) && !has ? 0.25 : 1;
      const col = lay >= 0 ? mix('#eef0ef', '#c2410c', lay) : base, paper = has || op > 0 ? mix(ground, col, depth === 0 ? 0 : 0.16) : col, fill = op > 0 ? mix(col, paper, A.smooth(op)) : has || split ? mix(ground, col, 0.42) : col, ink = inkOn(fill), al = a * faded;
      const me = { id, name, kind, chunk: c.id, i, x: s.x, y: s.y, w: s.w, h: s.h, depth, near: op > 0.5, more: c.more[i], up, size: c.size[i], note: c.notes[i] }; shown.push(me); byId.set(id, me); if (id === q.hide) return;
      out.push({ op: 'rect', x: s.x, y: s.y, w: s.w, h: s.h, r: Math.min(10 * U, 0.03 * Math.min(s.w, s.h)), color: heat > 0.01 ? mix(fill, '#ff7a1a', heat) : fill, a: al, id });
      if (id === q.chosen) out.push({ op: 'rect', x: s.x - 3 * U, y: s.y - 3 * U, w: s.w + 6 * U, h: s.h + 6 * U, r: -3 * U, color: INK, a: 1, id: id + ' chosen' }); // (a corner under 0: a frame that thick)
      const fa = A.faceOf(op) * al, un = A.underOf(op) * al;
      if (fa > 0.01 && depth > 0) { const f = s.w > 28 * U && s.h > 12 * U && face(name, s.w * 0.86, s.h * 0.72, 24 * U); if (f) { const n = f.lines.length, lh = f.size * 1.15, y0 = s.y + s.h / 2 - (n - 1) * lh / 2 + f.size * 0.35; f.lines.forEach((t, k) => out.push({ op: 'text', x: s.x + (s.w - wide(t, 600) * f.size) / 2, y: y0 + k * lh, size: f.size, weight: 600, color: ink, a: fa, text: t, most: s.w, id, role: 'face' })); } }
      if (un > 0.01) {
        // its heading keeps to the top of the window while any of it is in sight, under those of what it is in, and leaves with it
        const bar = Math.min(30 * U, has ? A.head(s) : Math.max(A.head(s), Math.min(24 * U, 0.12 * s.h))), size = A.clamp(bar * 0.64, 0, 15 * U), hy = rows < 2 ? Math.min(Math.max(s.y, head), s.y + s.h - bar) : s.y, stuck = hy > s.y + 0.5, hx = Math.max(s.x, 0), room = Math.min(win.w, s.x + s.w) - hx - 16 * U; let reach = head;
        const show = size >= 9 * U && depth > 0 && room > 30 * U;
        if (has) for (const k of kids) node(own, k, inChunk(own, k, own === h ? null : s, h, i, s), depth + 1, un, id, show && stuck ? Math.max(head, hy + bar) : head, false, rows + (show && stuck ? 1 : 0));
        else if (text) lines(id, s, show ? hy + bar : s.y, un, bar);
        if (show) { const t = cut(name, size, room, 700); reach = hy + bar; if (t) { if (stuck) out.push({ op: 'rect', x: s.x, y: hy, w: s.w, h: bar, r: 0, color: paper, a: un, id: id + ' head' }); out.push({ op: 'text', x: hx + 8 * U, y: hy + bar * 0.72, size, weight: 700, color: inkOn(paper), a: un, text: t, most: room, id, role: 'heading' }); const nx = hx + 8 * U + wide(t, 700) * size + 10 * U, nt = c.size[i] ? count(c.size[i]) + (c.notes[i] ? '  ' + c.notes[i] : '') : c.notes[i], left = hx + room - nx, ns = size * 0.82; if (nt && left > 40 * U && ns >= 9 * U) { const m = cut(nt, ns, left, 400); if (m) out.push({ op: 'text', x: nx, y: hy + bar * 0.72, size: ns, weight: 400, color: inkOn(paper), a: un * 0.68, text: m, most: left, id, role: 'note' }); } } } void reach;
      }
      if (split && isNear && own === h && !space.gone(id)) busy = busy || false;
    }
    /** a child's place on the screen: in the same chunk it is placed from the chunk's own rectangle, in a chunk of its own from the node it opens in */
    function inChunk(own, k, whole, h, i, s) { const r = own.c.rects, b = whole || frame(h, i, s); return { x: b.x + r[4 * k] * b.w, y: b.y + r[4 * k + 1] * b.h, w: r[4 * k + 2] * b.w, h: r[4 * k + 3] * b.h }; }
    /** where the whole chunk is, from where one of its nodes is */
    function frame(h, i, s) { const r = h.c.rects, w = s.w / r[4 * i + 2], ht = s.h / r[4 * i + 3]; return { x: s.x - r[4 * i] * w, y: s.y - r[4 * i + 1] * ht, w, h: ht }; }
    /** a text in its place, in as many columns as make its letters largest */
    function lines(id, s, top, a, bar) {
      const t = space.text(id, 0), n = t.total; if (t.type === 'image' && t.url) { out.push({ op: 'image', x: s.x + 8 * U, y: s.y + bar + 4 * U, w: s.w - 16 * U, h: s.h - bar - 12 * U, a, src: t.url, id }); return; } if (n <= 0) return;
      const pad = 0.012 * s.w, W = s.w - 2 * pad, H = s.h - bar - 2 * pad, CH = wideOf(t) + 2; let cols = 1, best = 0; for (let k = 1; k <= 80; ++k) { const z = Math.min(W / k / (CH * 0.6), H / Math.ceil(n / k) / 1.4); if (z > best) { best = z; cols = k; } } const per = Math.ceil(n / cols), size = best, lh = size * 1.4, cw = W / cols, words = A.clamp((size / U - LINE_LOW) / (LINE_FULL - LINE_LOW), 0, 1), x0 = s.x + pad, y0 = s.y + bar + pad;
      if (size < 0.7 * U) return;
      const f = Math.max(0, Math.floor((top - y0) / lh)), l = Math.min(per - 1, Math.ceil((win.h - y0) / lh)), c0 = Math.max(0, Math.floor(-x0 / cw)), c1 = Math.min(cols - 1, Math.floor((win.w - x0) / cw)); if (c1 < c0 || l < f) return; space.text(id, c0 * per + f, c1 * per + l);
      const skip = size < 2.4 * U ? Math.ceil(2.4 * U / size) : 1;
      for (let c = c0; c <= c1; ++c) for (let r = f - f % skip; r <= l; r += skip) { const k = c * per + r, str = t.lines[k]; if (!str) continue; const ind = str.length - str.trimStart().length, x = x0 + c * cw, y = y0 + r * lh, len = Math.min(CH, str.length); if (len <= ind) continue;
        if (words < 1) out.push({ op: 'rect', x: x + ind * 0.6 * size, y: y + lh * 0.25, w: (len - ind) * 0.6 * size, h: Math.max(1 * U, size * 0.55 * skip), r: 0, color: '#8b9497', a: a * (1 - words) * 0.55, id: id + ' line' });
        if (words > 0) { let p = 0; const put = (/** @type {number} */ e, /** @type {string} */ color) => { const e1 = Math.min(e, CH); if (e1 > p) { const w = str.slice(p, e1); if (w.trim()) out.push({ op: 'text', x: x + p * 0.6 * size, y: y + lh * 0.72, size, weight: 0, color, a: a * words, text: w, most: cw, id, role: 'line' }); p = e1; } }; for (const sp of t.spans.get(k) || []) { put(sp[1], INK); put(sp[2], code[t.classes[sp[3]]] || INK); } put(str.length, INK); } }
    }
  }
  return { build,
    /** the nearest thing at a point @param {number} x @param {number} y @returns {Shown | null} */
    at(x, y) { for (let i = shown.length - 1; i >= 0; --i) { const s = shown[i]; if (x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h) return s; } return null; },
    /** what the eye faces: the deepest thing over the middle that is at least half the window either way @param {{ w: number, h: number }} win */
    facing(win) { let best = null; for (const s of shown) if (s.x <= win.w / 2 && s.x + s.w >= win.w / 2 && s.y <= win.h / 2 && s.y + s.h >= win.h / 2 && A.cover(s, win) >= 0.4) best = s; return best; },
    get shown() { return shown; }, /** @param {string} id */ of: id => byId.get(id) || null, open: (/** @type {string} */ id) => open.get(id) || 0 };
}
const api = { create, mix, inkOn, count, lum };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
/** @type {any} */ (root).S88AtlasScene = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
