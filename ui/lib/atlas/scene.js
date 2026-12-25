// @ts-check
// A VIEW OF A SPACE AS A LIST OF THINGS TO DRAW (docs/ZUI-MATH.md, 8 and 12). It walks down from the root as far as can be seen, says what
// it wants loaded, and gives rectangles, words and pictures in the window's units, back to front. It never asks what draws them.
// Words are measured with one function the host gives. No page in it. MIT
(function (root) {
'use strict';
const A = /** @type {any} */ (root).S88AtlasMath || (typeof require !== 'undefined' ? require('./math.js') : null);
const Reading = /** @type {any} */ (root).S88AtlasReading || (typeof require !== 'undefined' ? require('./reading.js') : null);
const Sheet = /** @type {any} */ (root).S88AtlasSheet || (typeof require !== 'undefined' ? require('./sheet.js') : null);
/** @typedef {import('./index').Op} Op */
/** @typedef {import('./index').View} View */
/** what was drawn of a node, for a press, the arrows and the lock
 * @typedef {{ id: string, name: string, kind: string, chunk: string, i: number, x: number, y: number, w: number, h: number, depth: number, near: boolean, more: number, up: string | null, size: number, note: string }} Shown */
/** the sizes data is read at */ const READ = [14, 12, 11];
/** a text is set as if it had this many lines at least */ const FEW = 10;
const INK = '#1c1e21', PAPER = '#ffffff', LINE_LOW = 7, LINE_FULL = 9;
/** WHAT A FILE IS MADE OF: for each kind of part its sign, its color and its word. They are letters and not pictures, so that anything can draw them */
const PARTS = /** @type {Record<string, [string, string, string]>} */ ({
  function: ['\u0192', '#1846c7', 'Function'], class: ['C', '#7b2cbf', 'Class'], const: ['=', '#0b6b3a', 'Constant'], command: ['\u203a', '#a33d00', 'Command'], def: ['\u0192', '#1846c7', 'Definition'], rule: ['.', '#7b2cbf', 'Rule'],
  section: ['\u00a7', '#1846c7', 'Section'], method: ['m', '#0f5f7a', 'Method'], call: ['()', '#5b5a54', 'Call'], type: ['T', '#7b2cbf', 'Type'], test: ['\u2713', '#0b6b3a', 'Test'],
  heading: ['#', '#1846c7', 'Heading'], text: ['\u00b6', '#5b5a54', 'Text'], list: ['\u2261', '#0b6b3a', 'List'], table: ['\u229e', '#a33d00', 'Table'], quote: ['\u201c', '#5b5a54', 'Quote'], 'code-block': ['<>', '#7b2cbf', 'Code'],
  object: ['{}', '#7b2cbf', 'Object'], value: ['\u2022', '#5b5a54', 'Value'], record: ['\u2022', '#5b5a54', 'Values'], range: ['\u2026', '#5b5a54', 'Range'], block: ['\u2013', '#5b5a54', 'Lines'],
});
const FILES = new Set(['code', 'doc', 'data']);
/** how light a color is, for the ink on it @param {string} c */
const lum = c => { const v = [1, 3, 5].map(i => { const q = parseInt(c.slice(i, i + 2), 16) / 255; return q <= 0.03928 ? q / 12.92 : ((q + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
const inks = new Map(), inkOn = (/** @type {string} */ c) => { let i = inks.get(c); if (!i) { i = lum(c) > 0.3 ? INK : PAPER; inks.set(c, i); } return i; };
/** two colors mixed, k of the second @param {string} a @param {string} b @param {number} k */
const mixes = new Map(), mix = (/** @type {string} */ a, /** @type {string} */ b, /** @type {number} */ k) => { const q = Math.round(k * 64), key = a + b + q; let v = mixes.get(key); if (!v) { v = '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - q / 64) + parseInt(b.slice(i, i + 2), 16) * q / 64).toString(16).padStart(2, '0')).join(''); if (mixes.size > 5000) mixes.clear(); mixes.set(key, v); } return v; };
const count = (/** @type {number} */ n) => n >= 1e6 ? (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + 'M' : n >= 1e4 ? Math.round(n / 1000) + 'k' : String(n).replace(/\B(?=(\d{3})+$)/g, ',');

/** what is under everything: paper, white or black (docs/ZUI.md, 12) @type {Record<string, string>} */ const GROUND = { paper: '#e9ebea', white: '#ffffff', black: '#000000' };
/** what one frame gathers for the next @typedef {{ sizes: Map<string, { step: number, at: number }>, packed: Set<string>, fresh: Map<string, number>, dt: number, still: boolean, busy: boolean }} Frame */
/** @param {{ space: any, measure: (text: string, weight: number) => number, unit?: number, top?: number, code?: Record<string, string>, ground?: string, lineSize?: number, heat?: Map<string, number>, icon?: (like: string, ink: string) => string }} o
 * icon: the picture of a kind of thing in an ink, '' for none
 * unit: how large a "pixel" of the rules is in this window's units (a terminal's half cell is about 8 px, so 1/8); top: what the bar over the map takes */
function create(o) {
  let U = o.unit || 1, FAR = A.FAR * U, ground = o.ground || '#e9ebea'; const space = o.space, code = o.code || {};
  /** how open each thing is @type {Map<string, number>} */ let open = new Map();
  /** @type {Shown[]} */ let shown = []; /** @type {Map<string, Shown>} */ let byId = new Map();
  const widths = new Map(), wide = (/** @type {string} */ t, /** @type {number} */ w) => { const k = w + t; let v = widths.get(k); if (v == null) { v = o.measure(t, w); if (widths.size > 50000) widths.clear(); widths.set(k, v); } return v; };
  /** a name cut to a width, whole or with an ellipsis; '' when three letters do not go in @param {string} t @param {number} size @param {number} most @param {number} weight */
  function cut(t, size, most, weight) { if (wide(t, weight) * size <= most) return t; let lo = 0, hi = t.length; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (wide(t.slice(0, m) + '\u2026', weight) * size <= most) lo = m; else hi = m - 1; } return lo >= 3 ? t.slice(0, lo) + '\u2026' : ''; }

  // Keep the destination at the right end, including in a narrow held row.
  function suffix(t, size, room, weight, last) {
    if (wide(t, weight) * size <= room) return t;
    const letters = Array.from(t);
    let lo = 0, hi = letters.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (wide('…' + letters.slice(mid).join(''), weight) * size <= room) hi = mid;
      else lo = mid + 1;
    }
    const tail = '…' + letters.slice(lo).join('');
    if (!tail.endsWith(last) && wide(last, weight) * size <= room) return last;
    return lo < letters.length ? tail : '';
  }

  // ---- TYPE (docs/ZUI-DESIGN.md, Type and spacing). Six sizes and no others. All that is in one thing has one size and one gap; what holds it has a larger or a heavier one.
  // Everything starts at the same distance from its box's left edge, closed or open. A size goes to the next in a moment, and is not dragged along by the zoom
  const STEPS = [11, 12, 14, 17, 21, 26], under = (/** @type {number} */ x) => { let b = STEPS[0]; for (const q of STEPS) if (q * U <= x) b = q; return b; }, below = (/** @type {number} */ z) => STEPS[Math.max(0, STEPS.indexOf(z) - 1)];
  /** @type {Map<string, { step: number, at: number }>} */ let sizes = new Map();
  /** Animate the transition only. The final size depends on this view.
   * @param {string} key @param {number} want @param {number} most @param {Frame} f */
  function sized(key, want, most, f) {
    const was = sizes.get(key), step = Math.min(under(want), most);
    const at = !was || f.still ? step : step + (was.at - step) * Math.exp(-f.dt / 60);
    const now = Math.abs(at - step) < 0.05 ? step : at;
    if (now !== step) f.busy = true;
    f.sizes.set(key, { step, at: now });
    return { step, at: now * U };
  }
  /** the sign of a kind of thing is by its name where the kind begins, and is not said again inside it */
  const signOf = (/** @type {any} */ c, /** @type {number} */ k) => { if (PARTS[c.kinds[c.kind[k]]]) return 'part:' + c.kinds[c.kind[k]]; const l = c.like && c.like[k] ? c.likes[c.like[k]] : ''; return l && o.icon && o.icon(l, INK) && (c.up[k] < 0 || c.like[c.up[k]] !== c.like[k]) ? l : ''; };
  const padOf = (/** @type {number} */ w) => (w < 72 * U ? 5 : 8) * U;
  const fits = new Map();
  // Prefer word breaks. Split a long word only if it cannot fit on
  // its own line. Only the final line may need an ellipsis.
  /** @param {string} name @param {number} size @param {number} room
   * @param {number} rows @param {number} weight */
  function wrap(name, size, room, rows, weight) {
    const lines = [];
    let rest = name;
    while (rows-- > 0 && rest) {
      if (wide(rest, weight) * size <= room) { lines.push(rest); break; }
      if (!rows) {
        const last = cut(rest, size, room, weight);
        if (last) lines.push(last);
        else return [];
        break;
      }
      let end = 0, joint = 0;
      for (const char of rest) {
        const next = end + char.length;
        if (wide(rest.slice(0, next).trimEnd(), weight) * size > room) break;
        end = next;
        if (/[\s/_.-]/.test(char) || /[a-z][A-Z]/.test(rest.slice(end - 1, end + 1)))
          joint = end;
      }
      if (!end) return [];
      // A plain word is never broken without a hyphen, nor into scraps.
      const word = !joint && /^\p{L}+(?=\s|$)/u.exec(rest)?.[0];
      if (word && word.length > end) {
        let at = Math.min(end, word.length - 3);
        while (at > 3 && wide(word.slice(0, at) + '-', weight) * size > room) at--;
        if (at < 4) { const last = cut(rest, size, room, weight); if (last) lines.push(last); break; }
        lines.push(word.slice(0, at) + '-');
        rest = rest.slice(at);
        continue;
      }
      // Avoid leaving the last letter of a single word on a line alone.
      if (!joint && end > 2 && rest.length === end + 1) {
        const half = Math.ceil(rest.length / 2);
        if (wide(rest.slice(half), weight) * size <= room) end = half;
      }
      lines.push(rest.slice(0, joint || end).trimEnd());
      rest = rest.slice(joint || end).trimStart();
    }
    return lines;
  }
  const moreText = (/** @type {number} */ n) => space.source.more?.(n) ?? n + ' more';
  /** a name in a box from its top left: whole, on up to `rows` lines broken at its own joints, or cut when six letters or more are left. null: it cannot be named
   * @param {string} name @param {number} step @param {number} w @param {number} h @param {number} rows @param {number} weight @returns {string[] | null} */
  function label(name, step, w, h, rows, weight) {
    const z = step * U, room = Math.floor((w - 2 * padOf(w)) / U) * U;
    const most = Math.min(rows, Math.floor((h - 4 * U) / (z * 1.2)));
    if (most < 1 || room < 18 * U) return null;
    // Round before measuring as well as caching. Otherwise a slightly
    // wider previous view can decide whether this label fits.
    const k = [name, step, room, most, weight, U].join('|');
    let q = fits.get(k);
    if (q !== undefined) return q;
    const lines = wrap(name, z, room, most, weight);
    q = lines.length && !(lines.at(-1).endsWith('…') && lines.join('').length < 7)
      ? lines : null;
    if (fits.size > 20000) fits.clear(); fits.set(k, q); return q;
  }

  // ---- NOTHING WITHOUT ITS NAME (docs/ZUI.md, 14). What is too small to be named is gathered in one box at the end that has a name. The strips are laid with the large first, so what
  // is left after any of them is a rectangle, and there is never a hole. It is reckoned from sizes alone, not from what is in the window, so a pan changes nothing
  /** Only held headings have a separate hit area. @type {any[]} */
  let bars = [];
  /** what was gathered in the last frame, and what has just come out @type {Set<string>} */ let packed = new Set(); /** @type {Map<string, number>} */ let fresh = new Map();
  const peeled = new Map();
  /** the strips things were laid in, found again from where they are. null: they are not in strips (a song's clips) @param {any} own @param {number} at @param {number[]} kids @returns {number[][] | null} */
  function strips(own, at, kids) {
    const key = own.c.id + '|' + own.c.rev + '|' + at; let q = peeled.get(key); if (q !== undefined) return q; const r = own.c.rects; /** @type {(left: number[], tries: { n: number }) => number[][] | null} */ const peel = (left, tries) => {
      if (!left.length) return []; if (--tries.n < 0) return null; let x0 = Infinity, y0 = Infinity, x1 = 0, y1 = 0; for (const k of left) { x0 = Math.min(x0, r[4 * k]); y0 = Math.min(y0, r[4 * k + 1]); x1 = Math.max(x1, r[4 * k] + r[4 * k + 2]); y1 = Math.max(y1, r[4 * k + 1] + r[4 * k + 3]); }
      // (a strip lies along the left or along the top. Where both could be, the one that leaves strips behind it is right)
      for (const d of [0, 1]) { const o0 = d ? y0 : x0, len = d ? x1 - x0 : y1 - y0, l = left.filter(k => r[4 * k + d] - o0 < 0.02 * Math.min(r[4 * k + 2], r[4 * k + 3])); let sum = 0, lo = Infinity, hi = 0; for (const k of l) { sum += r[4 * k + 3 - d]; lo = Math.min(lo, r[4 * k + 2 + d]); hi = Math.max(hi, r[4 * k + 2 + d]); } if (!(sum > 0.93 * len && hi - lo < 0.12 * hi)) continue; const s1 = new Set(l), rest = peel(left.filter(k => !s1.has(k)), tries); if (rest) return [l, ...rest]; }
      return null;
    };
    q = peel(kids, { n: 400 });
    if (peeled.size > 2000) peeled.clear(); peeled.set(key, q); return q;
  }
  const round = (/** @type {any} */ own, /** @type {number[]} */ ks) => { const r = own.c.rects; let x = Infinity, y = Infinity, x1 = 0, y1 = 0; for (const k of ks) { x = Math.min(x, r[4 * k]); y = Math.min(y, r[4 * k + 1]); x1 = Math.max(x1, r[4 * k] + r[4 * k + 2]); y1 = Math.max(y1, r[4 * k + 1] + r[4 * k + 3]); } return { x, y, w: x1 - x, h: y1 - y, ks }; };
  /** neighbours in a row that are too small, of things that are not in strips: each run of them is a box, as long as it meets no other */
  function runs(/** @type {any} */ own, /** @type {number[]} */ kids, /** @type {Set<number>} */ out) { const r = own.c.rects, l = kids.slice().sort((a, b) => r[4 * a + 1] - r[4 * b + 1] || r[4 * a] - r[4 * b]), q = []; let run = /** @type {number[]} */ ([]); const end = () => { if (run.length > 1) q.push(run); run = []; }; for (const k of l) { if (!out.has(k) || run.length && Math.abs(r[4 * k + 1] - r[4 * run[0] + 1]) > 1e-6) end(); if (out.has(k)) run.push(k); } end(); return q; }
  /** what is drawn of a thing's inside at this size. W, H: the whole chunk's size on the screen. most: the step of the heading over it
   * @param {any} own @param {string} pid @param {number} at @param {number[]} kids @param {number} W @param {number} H @param {number} most @param {Frame} f */
  function brood(own, pid, at, kids, W, H, most, f) {
    const c = own.c, r = c.rects, area = r[4 * at + 2] * W * r[4 * at + 3] * H, gap = A.clamp(0.009 * Math.sqrt(area), 2 * U, 10 * U), box = kids.map(k => ({ k, w: r[4 * k + 2] * W - gap, h: r[4 * k + 3] * H - gap })), sum = box.reduce((a, b) => a + Math.max(0, b.w) * Math.max(0, b.h), 0);
    // one size for all: from the box that has the middle of the ground, small ones apart
    let half = sum / 2, mid = 0; for (const b of box.slice().sort((a, b1) => b1.w * b1.h - a.w * a.h)) { mid = Math.sqrt(Math.max(0, b.w) * Math.max(0, b.h)); half -= b.w * b.h; if (half <= 0) break; }
    const heads = Math.min(under(0.8 * A.head({ w: mid, h: mid * 1.3 })), 21, most);
    const type = sized(pid, mid / 8, Math.min(most, STEPS[STEPS.indexOf(heads) + 1]), f);
    const names = new Map(), out = new Set();
    for (const { k, w, h } of box) {
      const more = !!(c.more[k] & 1) || own.kids[k].length > 0;
      const weight = more ? 600 : 500, mark = !!(c.more[k] & 4);
      let sign = signOf(c, k), sw = sign ? 1.5 * type.step * U : 0, step = type.step;
      let lines = label(c.names[k], step, w - sw, h, more ? 2 : 3, weight);
      if (!lines && step > 11) {
        step = 11;
        lines = label(c.names[k], step, w - sw, h, more ? 2 : 3, weight);
      }
      if (sign && (!lines || lines[0] !== c.names[k])) {
        const plain = label(c.names[k], step, w, h, 2, weight);
        if (plain) { lines = plain; sign = ''; sw = 0; }
      }
      if (lines) {
        const widest = Math.max(...lines.map(t => wide(t, weight)));
        const limit = Math.max(step * U, (w - sw - 2 * padOf(w)) / widest);
        const size = step === type.step ? Math.min(type.at, limit) : step * U;
        names.set(k, { lines, size, weight, sign, mark });
      } else if (mark) names.set(k, { lines: [], size: 11 * U, weight, mark });
      else out.add(k);
    }
    // (a sign is on all of a group or on none: one that comes and goes with the length of a name seems to say something)
    const named1 = [...names.values()].filter(n => n.lines.length), signed = named1.filter(n => n.sign).length;
    if (signed && signed < named1.length) {
      const able = box.filter(b => names.has(b.k) && signOf(c, b.k)), wt = (/** @type {any} */ n) => n.weight;
      const keep = signed >= able.length * 0.7;
      for (const b of able) {
        const n = names.get(b.k);
        if (!n.lines.length) continue;
        if (!keep) { n.sign = ''; continue; }
        if (n.sign) continue;
        const l = label(c.names[b.k], 11, b.w - 1.5 * 11 * U, b.h, 2, wt(n));
        if (l) { n.lines = l; n.size = 11 * U; n.sign = signOf(c, b.k); }
      }
    }
    /** @type {any[]} */ const bundles = []; let lost = 0;
    /** Things too small for a box of their own, where there is room for some lines: they are a list, in their order, and its last line says how many it leaves out
     * @param {number[]} ks @param {number} w @param {number} h */
    const listOf = (ks, w, h) => {
      const z = 12 * U, lh = 1.5 * z, p = padOf(w), room = w - 2 * p, per = Math.floor((h - 2 * p) / lh), cols = Math.max(1, Math.min(4, Math.floor(room / (170 * U))));
      if (per < 3 || room < 70 * U) return null;
      const l = ks.slice().sort((x, y) => x - y), n = Math.min(l.length, per * cols), fits1 = n === l.length ? n : n - 1, used = Math.ceil((fits1 + (n < l.length ? 1 : 0)) / per), wide1 = room / used;
      const lines = l.slice(0, fits1).map(k => cut(c.names[k], z, wide1 - 10 * U, 500));
      if (lines.some(t => t.length < 2)) return null;
      if (n < l.length) lines.push(cut(moreText(l.length - fits1), z, wide1 - 10 * U, 500));
      return { lines, size: z, weight: 500, sub: null, per, wide: wide1, lh };
    };
    const bundle = (/** @type {number[]} */ ks) => {
      const b = round(own, ks), w = b.w * W - gap, h = b.h * H - gap;
      const step = Math.min(type.step, 14), n = ks.length;
      if (n < 2) return false;
      const few = n < 5 ? ks.map(k => c.names[k]).join(', ') : '';
      const all = few && label(few, 11, w, h, 1, 500), more = moreText(n);
      const lines = all && all[0] === few ? all : label(more, step, w, h, 1, 500);
      if (!lines || lines !== all && lines[0] !== more) return false;
      const told = listOf(ks, w, h);
      if (told) bundles.push({ ...b, name: more, label: told });
      else if (lines === all) bundles.push({
        ...b, name: few, label: { lines, size: 11 * U, weight: 500, sub: null }
      });
      else {
        const by = ks.slice().sort((x, y) => x - y).map(k => c.names[k]);
        const span = `${by[0]} – ${by[n - 1]}`;
        const two = label(span, 11, w, h - step * 1.35 * U - 8 * U, 1, 400);
        bundles.push({ ...b, name: `${more}: ${span}`,
          label: { lines, size: step * U, weight: 500, sub: two && two[0] } });
      }
      for (const k of ks) { names.delete(k); f.packed.add(c.ids[k]); }
      return true;
    };
    if (out.size) { const st = strips(own, at, kids); if (st) {
      // (what is large enough to be looked at on its own is never gathered: the box at the end begins after the last of those, and what is small before it is gathered in its own strip)
      const own2 = (/** @type {number} */ k) => names.has(k) && r[4 * k + 2] * W * r[4 * k + 3] * H > (120 * U) ** 2 && Math.min(r[4 * k + 2] * W, r[4 * k + 3] * H) > 72 * U, first = st.findIndex(l => l.some(k => out.has(k))); let last = -1; st.forEach((l, n) => { if (l.some(own2)) last = n; }); let j = Math.max(first, last + 1);
      /** strips of one thing each, one after another on the same side, are a row @type {number[][]} */ const rows = [], side = (/** @type {number} */ k, /** @type {number} */ n) => [0, 1].some(d => Math.abs(r[4 * k + d] - r[4 * n + d]) < 1e-6 && Math.abs(r[4 * k + 2 + d] - r[4 * n + 2 + d]) < 1e-6); for (const l of st.slice(first, j)) { const w = rows[rows.length - 1]; if (l.length === 1 && w && w.length && /** @type {any} */ (w).one && side(w[w.length - 1], l[0]) && (w.length < 2 || side(w[0], l[0]))) w.push(l[0]); else { const n = /** @type {any} */ (l.slice()); n.one = l.length === 1; rows.push(n); } }
      for (const l of rows) for (let i = 0; i < l.length; ++i) if (out.has(l[i]) && !f.packed.has(c.ids[l[i]])) { let a = i, b = i; while (b + 1 < l.length && out.has(l[b + 1])) ++b;
        // (one alone, or a few with no room for their name, take in the smaller of their neighbours until the box can say how many it holds)
        const free = (/** @type {number} */ n) => n >= 0 && n < l.length && !own2(l[n]) && !f.packed.has(c.ids[l[n]]), big = (/** @type {number} */ n) => r[4 * l[n] + 2] * r[4 * l[n] + 3]; while (!bundle(l.slice(a, b + 1))) { const p = free(a - 1), n = free(b + 1); if (!p && !n) break; if (p && (!n || big(a - 1) <= big(b + 1))) --a; else ++b; } i = b; }
      const tail = st.slice(j).flat();
      if (tail.some(k => out.has(k))) {
        for (; j > last; --j) if (bundle(st.slice(j).flat())) break;
        if (j < 0) return { names, bundles, lost: out.size, share: 0, gap };
      }
    } else for (const l of runs(own, kids, out)) bundle(l); }
    for (const k of out) if (!f.packed.has(c.ids[k])) { ++lost; f.packed.add(c.ids[k]); }
    let good = 0;
    for (const b of box) if (names.has(b.k)) good += b.w * b.h;
    return { names, bundles, lost, share: sum > 0 ? good / sum : 0, gap };
  }

  /** how many letters across a text needs: 19 lines in 20 fit, and what is longer runs on to its column's edge. Reckoned once a page of it has come, and kept, so that nothing jumps */
  function wideOf(/** @type {any} */ t) { if (t.wide && t.of === t.pages.size) return t.wide; const l = []; for (let i = 0; i < t.lines.length; i += Math.ceil(t.lines.length / 4000)) if (t.lines[i]) l.push(t.lines[i].length); l.sort((a, b) => a - b); t.of = t.pages.size; t.wide = A.clamp(Math.ceil((l[Math.floor(l.length * 0.95)] || 60) / 8) * 8, 24, 120); return t.wide; }

  /** @param {View} v @param {{ w: number, h: number }} win @param {number} dt ms since the last one @param {{ layer?: string, chosen?: string | null, found?: Set<string> | null, still?: boolean, end?: View | null, hide?: string | null, under?: Record<string, number> | null, calm?: string, unit?: number, ground?: string, soon?: Set<string>, like?: string, from?: Map<string, { x: number, y: number, w: number, h: number }> | null, turn?: number }} [q]
   * like: a kind of thing to light everywhere. from, turn: where things were on the screen before the map was turned about, and how far they have come, 0..1
   * under: how many of what is found each container holds. calm: 'lit' pales the rest, 'sparse' leaves it an outline. unit: type times larger. soon: chunks a flight will need
   * end: where a flight ends, whose chunks are asked for first. hide: a thing the host draws itself (locked) */
  function build(v, win, dt, q = {}) {
    if (q.unit && q.unit !== U) { U = q.unit; FAR = A.FAR * Math.sqrt(U / (o.unit || 1)) * (o.unit || 1); fits.clear(); } if (q.ground && GROUND[q.ground]) ground = q.ground === 'paper' ? o.ground || GROUND.paper : GROUND[q.ground]; const frameInk = lum(ground) < 0.3 ? '#ffffff' : INK;
    space.begin();
    if (q.soon) for (const id of q.soon) space.soon(id, 0);
    shown = [];
    byId = new Map();
    bars = [];
    const room1 = A.clamp(Math.floor(win.h * 0.2 / (20 * U)), 2, 5);
    /** @type {Op[]} */ const out = [];
    const next = new Map();
    /** @type {Frame} */
    const fr = { sizes: new Map(), packed: new Set(), fresh: new Map(), dt, still: !!q.still, busy: false };
    let busy = false, holes = 0, deep = 0;
    if (q.end) walk(q.end, true);
    walk(v, false);
    space.end();
    open = next;
    packed = fr.packed;
    fresh = fr.fresh;
    sizes = fr.sizes;
    busy = busy || fr.busy;
    return { list: out, busy, holes };
    /** @param {View} view @param {boolean} ask only say what is wanted */
    function walk(view, ask) {
      const root0 = space.get(space.source.root, 0); if (!root0) { if (!ask) ++holes; return; }
      const s = A.place(view, { x: 0, y: 0, w: 1, h: 1 / root0.c.aspect });
      if (!ask) deep = heldDepth(root0, s);
      node(root0, 0, s, 0, 1, null, o.top || 0, ask);
    }
    // Count from the layout at the middle, before placing any held rows.
    // Using the previous frame here made the same view give two answers.
    function heldDepth(h, s) {
      let i = 0, depth = 0, n = 0;
      for (;;) {
        const owner = { h, i };
        if (i && h.c.more[i] & 1) {
          h = space.peek(h.c.ids[i]);
          i = 0;
        }
        if (!h || !h.kids[i].length) break;
        const f = A.inner(h, i, s, depth, U, owner);
        if (f.join) { i = h.kids[i][0]; continue; }
        const x = win.w / 2, y = (o.top || 0) + depth * 20 * U;
        const k = h.kids[i].find(k => {
          const b = A.child(f, h, k);
          return b.x <= x && x < b.x + b.w && b.y <= y && y < b.y + b.h;
        });
        if (k == null) break;
        s = A.child(f, h, k);
        if (A.head(s) < 12.5 * U) break;
        n += A.clamp((y - s.y) / (20 * U), 0, 1);
        ++depth;
        i = k;
      }
      return n;
    }
    /** one thing. s: its ground on the screen, that things lie in; it is drawn half a gap smaller all round. a: how much of it is seen. head: how far down headings already reach.
     * inn: it is in something found. set: how its group is set: its name when closed, the gap, the size of headings @returns {void} */
    function node(h, i, s, depth, a, up, head, ask, rows = 0, inn = false, set = null, over = '', chain = []) {
      const c = h.c, id = c.ids[i], kind = c.kinds[c.kind[i]], name = c.names[i];
      const old = q.from && q.turn != null && q.turn < 1 && q.from.get(id);
      if (old && !chain.length) s = A.between(old, s, A.smooth(q.turn || 0));
      if (!A.inSight(s, win) || s.w < 1) return;
      const split = !!(c.more[i] & 1) && i > 0;
      const isNear = A.isNear(s, win, false, split || h.kids[i].length ? FAR * 0.75 : FAR)
        && (!depth || A.head(s) >= 12.5 * U)
        && (depth < 2 || PARTS[kind] || !signOf(c, i)
          || A.extent(s) >= 2.6 * FAR || A.cover(s, win) > 0.6);
      const like = c.like && c.likes ? c.likes[c.like[i]] : '';
      const alike = !q.like || like === q.like;
      const mine = q.found ? inn || q.found.has(id) : alike || !like;
      const holds = !mine && !!q.under && q.under[id] > 0 && (alike || !like);
      if (q.calm === 'sparse' && q.under && !mine && !holds && depth > 0) return;
      // Keep fading children on their original projection during closing.
      const closing = !ask && !q.still && open.get(id) > 0.5;
      const got = split && (isNear || closing) && space.get(id, (ask ? 0 : 10) + A.cost(s, win));
      const own = got || h, at = got ? 0 : i, kids = own.kids[at], has = kids.length > 0;
      const f = has ? A.inner(own, at, s, depth, U, { h, i }) : null;
      const me = { id, name, kind, chunk: c.id, i, ...s, depth, near: false,
        head: 0, parts: has || split, like, more: c.more[i], up,
        size: c.size[i], note: c.notes[i] };
      // One hit rectangle and one painted edge. Keep the logical ancestors
      // in source order for the keyboard, breadcrumbs, links and notes.
      if (f?.join) {
        if (!ask) {
          me.near = true;
          shown.push(me);
          byId.set(id, me);
          next.set(id, isNear ? 1 : 0);
        }
        node(own, kids[0], s, depth, a, id, head, ask, rows, mine && !!q.found,
          set, over, [...chain, me]);
        return;
      }
      if (ask) {
        if (isNear) for (const k of kids)
          node(own, k, A.child(f, own, k), depth + 1, 1, id, 0, true, 0, mine && !!q.found);
        return;
      }
      const g = set && !set.label?.mark ? set.gap : 0;
      const d = { x: s.x + g / 2, y: s.y + g / 2, w: s.w - g, h: s.h - g };
      const text = !!(c.more[i] & 2);
      const roof = has && f.band ? f.band : A.head(s);
      const tiny = depth > 0 && roof < 11 * U;
      const inGap = A.clamp(0.009 * A.extent(s), 2 * U, 10 * U);
      const bar = has ? Math.min(31.5 * U, roof - g / 2 + inGap / 2)
        : Math.min(31.5 * U, Math.max(roof, Math.min(26 * U, 0.12 * s.h)));
      const hstep = Math.min(under(has ? roof / 1.5 : bar * 0.8), 21);
      const hz = hstep * U;
      const face = depth && space.source.face?.(id, d, win, q.chosen);
      const br = !face && has && (isNear || closing) && !tiny
        ? brood(own, id, at, kids, f.w, f.h, depth ? below(hstep) : 26, fr) : null;
      const can = isNear && !tiny && (!!face || (has
        ? !!br && (!depth || br.share > 0.5 || A.cover(s, win) > 0.6) : text));
      const was = open.get(id), first = was == null && (!up || !open.has(up));
      const op = tiny ? 0 : q.still || first ? (can ? 1 : 0) : A.opening(was || 0, can, dt);
      next.set(id, op);
      if (op !== (can ? 1 : 0)) busy = true;
      const base = c.colors[c.color[i]] || '#c9cfd0', heat = o.heat && o.heat.get(id) || 0, layer = q.layer && c.layers && c.layers[q.layer], lay = layer ? layer[i] : -1, faded = mine || holds || !q.under && has && !q.like ? 1 : 0.25;
      /* (inside a file the ground is a sheet, edged in the file's color, and its parts are tinted by what they are: one sees that this is code, and what of it) */ const part = PARTS[kind], file = !part && FILES.has(kind) && (has || split), sheet = lum(ground) < 0.3 ? '#15171a' : '#ffffff', col = lay >= 0 ? mix('#eef0ef', '#c2410c', lay) : part ? mix(sheet, part[1], lum(ground) < 0.3 ? 0.34 : 0.13) : base, paper = part ? mix(sheet, part[1], lum(ground) < 0.3 ? 0.12 : 0.035) : file ? sheet : has || op > 0 ? mix(ground, col, depth === 0 ? 0 : 0.16) : col, fill = part ? mix(col, paper, A.smooth(op)) : op > 0 ? mix(has || split ? mix(ground, col, 0.42) : col, paper, A.smooth(op)) : has || split ? mix(ground, col, 0.42) : col, al = /* (paled once, however deep it is, and what was asked for by name never is) */ q.found && q.found.has(id) && q.like ? Math.min(1, a * 4) : Math.max(a * faded, Math.min(a, 0.25)), un = A.underOf(op) * al;
      me.near = op > 0.5;
      me.head = has ? roof : bar;
      for (const ancestor of chain) ancestor.head = me.head;
      shown.push(me);
      byId.set(id, me);
      if (id === q.hide || chain.some(n => n.id === q.hide)) return;
      const selected = id === q.chosen || chain.some(n => n.id === q.chosen);
      const title = chain.length ? [...chain.map(n => n.name), name].join(' / ') : name;
      const r = Math.min((op > 0 ? 6 : 4) * U, 0.1 * Math.min(d.w, d.h)); out.push({ op: 'rect', ...d, r, color: heat > 0.01 ? mix(fill, '#ff7a1a', heat) : fill, a: al, id });
      // (what is open has its edge, whether its heading is held or not: its ground is nearly that of what it is in, and without a line one could not see where it ends)
      const rim = file ? mix(sheet, base, 0.85) : mix(paper, part ? part[1] : base, part ? 0.4 : 0.6);
      if (depth > 0 && op > 0 && kind !== 'record') out.push({ op: 'rect', ...d, r: -(file ? 2 : 1) * U, color: rim, a: al * A.smooth(op), id: id + ' edge' });
      if (selected) chosenAt(d, id);
      let lab = set?.label;
      if (!lab && depth > 0 && op <= 0) {
        const lines = label(name, 11, d.w, d.h, 3, 500);
        if (lines) lab = { lines, size: 11 * U, weight: 500 };
      }
      if (chain.length && lab) {
        const room = Math.min(win.w, d.x + d.w) - Math.max(0, d.x) - 2 * padOf(d.w);
        if (room < 18 * U && op <= 0) return;
        const size = wide(title, lab.weight) * lab.size <= room ? lab.size : 11 * U;
        const rows = Math.min(2, Math.floor((d.h - 4 * U) / (size * 1.2)));
        const lines = rows > 1 && wide(name, lab.weight) * size > room
          ? wrap(name, size, room, rows, lab.weight) : [];
        if (!lines.length) lines.push(suffix(title, size, room, lab.weight, name));
        lab = { ...lab, sign: '', size, lines };
      }
      // a media file shows what it is on its face, under its name, and that same picture grows with it as it opens
      const src = c.more[i] & 8 && depth > 0 && space.source.picture ? space.source.picture(id, c.rev) : '';
      if (src && un < al) { const p = Math.max(2 * U, Math.min(padOf(d.w), 8 * U)), hh = lab ? lab.lines.length * lab.size * 1.2 + (lab.sub ? 15 * U : 0) + p * 2 : p, w = d.w - 2 * p, hp = d.h - hh - p; if (w >= 28 * U && hp >= 14 * U) out.push({ op: 'image', x: d.x + p, y: d.y + hh, w, h: hp, a: al * (1 - A.underOf(op)), src, id: id + ' picture' }); }
      if (face) {
        const p = padOf(d.w);
        const top = lab ? top1(lab, d, head) + (lab.lines.length - .7) * lab.size * 1.2 : d.y;
        const y = Math.max(top, d.y + bar * A.smooth(op)) + 3 * U;
        out.push(...face({
          x: d.x + p, y, w: d.w - 2 * p, h: d.y + d.h - p - y,
          unit: U, ink: inkOn(fill), measure: wide, a: al,
          wrap: (/** @type {string} */ text, /** @type {number} */ w, /** @type {number} */ h) =>
            wrap(text, 11 * U, w, Math.min(2, Math.floor(h / (13.2 * U))), 500)
        }));
      }
      if (op <= 0) {
        if (depth > 0 && lab?.lines.length) {
          named(lab, d, head, inkOn(fill), al, id);
          if (!face && !src && kind !== 'record')
            rest(lab, d, head, inkOn(fill), al, id, c, i, kids, own, part ? '' : sized(c, i));
        }
        return;
      }
      // the heading keeps to the top of the window while any of it is in sight, under those of what it is in, and leaves with it. What the eye is wholly inside is named by the bar over the map
      // A held row must fit in full, including while its ancestor folds.
      const big = Math.max(1, s.w / win.w, s.h / win.h);
      const hy = Math.max(d.y, head), stuck = hy > d.y;
      const held = A.clamp((hy - d.y) / bar, 0, 1);
      const hs = Math.max(11 * U, hz + (hz / big - hz) * held);
      const P = padOf(d.w), hx0 = Math.max(d.x, 0) + P;
      const end = Math.min(win.w, d.x + d.w) - P;
      const show = depth > 0 && end - hx0 > 18 * U && kind !== 'record';
      const pin = show && stuck, mid = s.x < win.w / 2 && s.x + s.w > win.w / 2;
      const folds = pin && mid ? A.clamp(deep - room1 - (depth - 1), 0, 1) : 0;
      const high = Math.max(hs * 1.32, bar + (Math.max(20 * U, bar / big) - bar) * held);
      const hb = Math.min(high * (1 - folds), Math.max(0, d.y + d.h - hy));
      const trail = folds > 0.5 ? over + title + ' / ' : '';
      // (when all but the last of a box has gone up under its heading, its heading is what is left of it: a heading in that would lie over the next line)
      const gone = pin && d.y + d.h - hy - hb < 24 * U;
      if (gone) { /* its name is enough */ }
      else if (un > 0.01 && br) {
        const low = pin ? Math.max(head, hy + hb) : head, r1 = rows + (pin ? 1 : 0);
        for (const b of br.bundles) bundleAt(b, { x: f.x + b.x * f.w, y: f.y + b.y * f.h,
          w: b.w * f.w, h: b.h * f.h }, own, id, depth + 1, un, low, paper, base, br.gap, mine && !!q.found);
        for (const [k, label] of br.names) {
          const kid = own.c.ids[k];
          let seen = 1;
          if (!q.still && (packed.has(kid) || fresh.has(kid))) {
            seen = A.opening(fresh.get(kid) || 0, true, dt);
            if (seen < 1) { fr.fresh.set(kid, seen); busy = true; }
          }
          node(own, k, A.child(f, own, k), depth + 1, un * seen, id, low,
            false, r1, mine && !!q.found, { label, gap: br.gap }, trail);
        }
      } else if (un > 0.01 && src) out.push({ op: 'image', x: d.x + 8 * U, y: d.y + bar + 4 * U, w: d.w - 16 * U, h: d.h - bar - 12 * U, a: un, src, id: id + ' picture' });
      else if (un > 0.01 && text && !face) { if (kind === 'record') lines(id, d, head, un, 0); else lines(id, d, hy + hb, un, bar); }
      if (!show || folds > 0.5) return;
      const way = A.smooth(2 * op), z0 = lab ? lab.size : hs;
      const said = stuck && over ? over + title : title;
      const path = chain.length || said !== name;
      const weight = op < 0.5 && lab ? lab.weight : 700;
      const low = Math.min(win.h, d.y + d.h, stuck ? hy + hb : Infinity);
      let z = Math.min(z0 + (hs - z0) * way, (low - hy) / 1.25);
      if (z < 11 * U) return;
      // Spend space on the final name before a sign or an ancestor.
      const last = wide(name, weight);
      if (path && last * z > end - hx0) z = 11 * U;
      const need = path ? Math.max(18 * U, last * z) : 18 * U;
      const sign = end - hx0 >= need + 1.45 * z ? signOf(c, i) : '';
      const hx = hx0 + (sign ? 1.45 * z : 0), room = end - hx;
      const two = wide(said, weight) * z > room && Math.min(hb, low - hy) >= 26.4 * U;
      if (two) z = Math.min(z, hb / 2.4, (low - hy) / 2.4);
      const y1 = hy + hb / 2 + z * 0.35, y0 = top1(lab, d, head);

      const baseline = A.clamp(y0 + (y1 - y0) * way, hy + 0.92 * z, low - 0.28 * z);
      const heading = two && (!path || last * z > room) ? wrap(name, z, room, 2, weight) : [];
      if (!heading.length)
        heading.push(path ? suffix(said, z, room, weight, name) : cut(said, z, room, weight));
      const t = heading[0];
      const ink = inkOn(paper);
      if (!t) return;
      if (stuck) { out.push({ op: 'rect', x: d.x, y: hy, w: d.w, h: hb, r: 0, color: paper, a: al, id: id + ' head' }); bars.push({ id, x: d.x, y: hy, w: d.w, h: hb }); if (big > 1) out.push({ op: 'rect', x: d.x, y: hy + hb - 1, w: d.w, h: 1, r: 0, color: mix(paper, base, 0.5), a: al, id: id + ' head line' });
        // (its frame begins at the heading that is held, or the box would be open at the top)
        const rest1 = d.y + d.h - hy, mine1 = selected, t1 = (mine1 ? 3 : file ? 2 : 1) * U;
        if (rest1 > hb) out.push({ op: 'rect', x: d.x - (mine1 ? t1 : 0), y: hy, w: d.w + (mine1 ? 2 * t1 : 0), h: rest1 + (mine1 ? t1 : 0), r: -t1, color: mine1 ? frameInk : rim, a: al, id: id + ' held line' });
      }
      if (sign) signAt(sign, hx0, baseline, z, ink, al, id);
      heading.forEach((text, i) => out.push({
        op: 'text', x: hx, y: heading.length === 1 ? baseline : hy + (.92 + 1.2 * i) * z,
        size: z, weight, color: ink, a: al, text, most: room, id, role: 'heading'
      }));
      if (un <= 0.01 || t !== said) return;
      const nz = Math.min(z, Math.max(11 * U, Math.min(below(hstep) * U, hs * 0.92)));
      const many = part ? '' : sized(c, i), mw = many ? wide(many, 500) * nz : 0;
      const x1 = hx + wide(t, weight) * z + 10 * U;
      let to = end;
      if (many && end - mw > x1 && d.x + d.w <= win.w) {
        out.push({ op: 'text', x: end - mw, y: baseline, size: nz, weight: 500,
          color: ink, a: un * 0.7, text: many, most: mw, id, role: 'note' });
        to = end - mw - 12 * U;
      }
      if (text && !face && !src && !has && c.notes[i]
          && space.text(id, 0).sheet?.about === c.notes[i]) return;
      const note = [br?.lost ? space.source.more?.(br.lost) ?? br.lost + ' too small to show' : '',
        c.notes[i] === 'KB' ? '' : c.notes[i]].filter(Boolean).join('  ');
      const m = note && to - x1 > 60 * U ? cut(note, nz, to - x1, 400) : '';
      if (m.length > 9 || m && m === note) {
        out.push({ op: 'text', x: x1, y: baseline, size: nz, weight: 400,
          color: ink, a: un * 0.7, text: m, most: to - x1, id, role: 'note' });
      }
    }
    /** @param {any} d @param {string} id */ function chosenAt(d, id) { out.push({ op: 'rect', x: d.x - U, y: d.y - U, w: d.w + 2 * U, h: d.h + 2 * U, r: -3 * U, color: frameInk, a: 1, id: id + ' chosen' }); } // (a corner under 0: a frame that thick)
    /** the first line of a name in its box: at the top left, or in the middle of a low one; it keeps to what is in sight of the box */
    function top1(/** @type {any} */ l, /** @type {any} */ d, /** @type {number} */ head) { if (!l) return d.y; const hh = l.lines.length * l.size * 1.2 + (l.sub ? 11 * 1.35 * U : 0), p = Math.min(padOf(d.w), Math.max(1 * U, (d.h - hh) / 2)); return Math.min(Math.max(d.y, head) + p, d.y + d.h - p - hh) + l.size * 0.92; }
    function named(/** @type {any} */ l, /** @type {any} */ d, /** @type {number} */ head, /** @type {string} */ color, /** @type {number} */ a, /** @type {string} */ id) {
      const P = padOf(d.w), sw = l.sign ? 1.45 * l.size : 0, wd = sw + Math.max(l.sub ? wide(l.sub, 400) * 11 * U : 0, ...l.lines.map((/** @type {string} */ t) => wide(t, l.weight) * l.size)), x = sw + Math.min(Math.max(d.x, 0) + P, Math.max(d.x + P, d.x + d.w - P - wd)), y = top1(l, d, head);
      if (l.per) {
        // (a short list stays in sight as long as its box has room for it)
        const long = Math.min(l.per, l.lines.length) * l.lh, top0 = Math.max(d.y + P, Math.min(Math.max(d.y, head) + P, d.y + d.h - P - long)) + 0.92 * l.size;
        l.lines.forEach((/** @type {string} */ t, /** @type {number} */ k) => {
          const y1 = top0 + (k % l.per) * l.lh;
          if (y1 - l.size > head - 0.5 && y1 < win.h + l.size) out.push({ op: 'text', x: d.x + P + Math.floor(k / l.per) * l.wide, y: y1, size: l.size, weight: l.weight, color, a, text: t, most: l.wide, id, role: 'face' });
        });
        return;
      }
      // (no half a line under a heading that is held)
      if (head > (o.top || 0) + 0.5 && y - l.size * 0.92 < head - 0.5) {
        const one = l.lines.length > 1 || l.sub ? cut(l.lines.join(''), l.size, d.w - 2 * P, l.weight) : '';
        if (one.length > 2) named({ lines: [one], size: l.size, weight: l.weight }, d, head, color, a, id);
        return;
      }
      if (sw) signAt(l.sign, x - sw, y, l.size, color, a, id);
      l.lines.forEach((/** @type {string} */ t, /** @type {number} */ k) => out.push({ op: 'text', x, y: y + k * l.size * 1.2, size: l.size, weight: l.weight, color, a, text: t, most: d.w, id, role: 'face' }));
      if (l.sub) out.push({ op: 'text', x, y: y + l.lines.length * l.size * 1.2 + 1 * U, size: 11 * U, weight: 400, color, a: a * 0.75, text: l.sub, most: d.w, id, role: 'note' });
    }
    /** how much is in a thing, as its heading says it */
    function sized(/** @type {any} */ c, /** @type {number} */ i) {
      const n = c.size[i];
      if (!n) return '';
      if (c.notes[i] !== 'KB') return count(n);
      return n >= 1000 ? (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' MB' : n + ' KB';
    }
    /** A closed box with room to spare says more than its name: how much it is, where the heading will say it, and below what it is or what is in it */
    function rest(/** @type {any} */ l, /** @type {any} */ d, /** @type {number} */ head, /** @type {string} */ color, /** @type {number} */ a, /** @type {string} */ id, /** @type {any} */ c, /** @type {number} */ i, /** @type {number[]} */ kids, /** @type {any} */ own, /** @type {string} */ many) {
      if (l.per || l.sub) return;
      const clipped = d.y < head || d.x < 0 || d.x + d.w > win.w;
      if (clipped && !space.source.inside) return;
      const P = padOf(d.w), z = 11 * U, lh = 1.35 * z, y = top1(l, d, head), sign = l.sign ? 1.45 * l.size : 0;
      const put = (/** @type {string} */ text, /** @type {number} */ x, /** @type {number} */ at, /** @type {number} */ most) => out.push({ op: 'text', x, y: at, size: z, weight: 400, color, a: a * 0.75, text, most, id, role: 'note' });
      const mw = many ? wide(many, 400) * z : 0, first = sign + wide(l.lines[0], l.weight) * l.size;
      if (!clipped && many && P + first + 10 * U + mw + P <= d.w) put(many, d.x + d.w - P - mw, y, mw + 1);
      const y0 = y + (l.lines.length - 1) * l.size * 1.2 + .3 * l.size + lh;
      const room = Math.floor((d.y + d.h - 5 * U - y0) / lh) + 1;
      const leftEdge = Math.max(0, d.x) + P;
      const W = Math.min(d.x + d.w, win.w) - P - leftEdge, down = Math.min(3, room);
      if (room < 1 || W < 32 * U) return;
      const names = space.source.inside?.(id);
      if (names?.length) {
        const rows = Math.min(6, room);
        if (rows === 1 && names.length > 1) {
          const more = moreText(names.length - 1), width = wide(more, 400) * z;
          if (wide(names[0], 400) * z + width + P <= W) {
            put(names[0], leftEdge, y0, W - width - P);
            put(more, leftEdge + W - width, y0, width + 1);
            return;
          }
        }
        let used = 0, k = 0;
        while (k < names.length && used < rows) {
          const spare = rows - used;
          if (used && spare === 1 && names.length - k > 1) break;
          const lines = wrap(names[k], z, W, spare > 2 || k === names.length - 1
            ? Math.min(2, spare) : 1, 400);
          if (!lines.length) break;
          for (const line of lines) put(line, leftEdge, y0 + used++ * lh, W);
          ++k;
        }
        if (k < names.length && used < rows) {
          const line = cut(moreText(names.length - k), z, W, 400);
          if (line) put(line, leftEdge, y0 + used * lh, W);
        }
        return;
      }
      if (clipped || W < 60 * U) return;
      const note = c.notes[i] === 'KB' ? '' : c.notes[i], said = note || kids.slice(0, 24).map(k => own.c.names[k]).filter(Boolean).join(', ');
      if (!said || said === l.lines.join(' ')) return;
      let left = said;
      for (let n = 0; n < down && left; ++n) {
        // (as many whole words as go in the line, and the last line says that there is more)
        let line = left;
        if (n < down - 1 && wide(line, 400) * z > W) {
          const words1 = left.split(' ');
          line = words1.shift() || '';
          while (words1.length && wide(line + ' ' + words1[0], 400) * z <= W) line += ' ' + words1.shift();
        }
        const t = cut(line, z, W, 400);
        if (!t || t.length < 3) return;
        put(t, d.x + P, y0 + n * lh, W);
        left = t === line ? left.slice(line.length).trim() : '';
      }
    }
    /** a kind's sign, on the same line as its name: 1.1 of the letters' size */
    function signAt(/** @type {string} */ l, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z, /** @type {string} */ ink, /** @type {number} */ a, /** @type {string} */ id) { if (l.startsWith('part:')) { const p = PARTS[l.slice(5)]; out.push({ op: 'text', x, y, size: z * (p[0].length > 1 ? 0.8 : 1), weight: 700, color: lum(ground) < 0.3 ? mix(p[1], '#ffffff', 0.6) : p[1], a, text: p[0], most: z * 1.4, id, role: 'sign' }); return; } const src = o.icon && o.icon(l, ink); if (src) out.push({ op: 'image', x, y: y - z * 0.91, w: z * 1.1, h: z * 1.1, a, src, id: id + ' sign' }); }
    function bundleAt(/** @type {any} */ b, /** @type {any} */ s, /** @type {any} */ own, /** @type {string} */ up, /** @type {number} */ depth, /** @type {number} */ a, /** @type {number} */ head, /** @type {string} */ paper, /** @type {string} */ base, /** @type {number} */ g, /** @type {boolean} */ inn) {
      if (!A.inSight(s, win)) return; const ids = b.ks.map((/** @type {number} */ k) => own.c.ids[k]), hits = q.found ? ids.filter((/** @type {string} */ z) => q.found && q.found.has(z) || q.under && q.under[z] > 0).length : 0; if (q.calm === 'sparse' && q.under && !hits && !inn) return;
      let hot = 0; if (o.heat && o.heat.size) for (const z of ids) hot = Math.max(hot, o.heat.get(z) || 0); const id = up + ' more ' + b.ks[0], d = { x: s.x + g / 2, y: s.y + g / 2, w: s.w - g, h: s.h - g }, f0 = mix(paper, base, 0.12), fill = hot > 0.01 ? mix(f0, '#ff7a1a', hot) : f0, me = { id, name: hits ? `${hits} found in ${b.name}` : b.name, kind: 'bundle', chunk: own.c.id, i: -1, x: s.x, y: s.y, w: s.w, h: s.h, depth, near: false, more: 0, up, size: 0, note: '', holds: ids }; shown.push(me); byId.set(id, me);
      const al = a * (q.found && !hits && !inn ? 0.25 : 1); out.push({ op: 'rect', ...d, r: Math.min(4 * U, 0.1 * Math.min(d.w, d.h)), color: fill, a: al, id }); if (id === q.chosen) chosenAt(d, id); named(b.label, d, head, inkOn(fill), al, id);
    }
    /** Data in its place. Its letters have one of the sizes that are read: the largest at which all of it is there, or the smallest, and then it says how much more there is */
    function read(/** @type {string} */ id, /** @type {any} */ t, /** @type {any} */ s, /** @type {number} */ top, /** @type {number} */ a, /** @type {number} */ bar) {
      const p = padOf(s.w), W = s.w - 2 * p, H = s.h - bar - 1.5 * p, kept = t.laid || (t.laid = new Map());
      let laid = null, z = 0;
      for (const step of READ) {
        const across = Math.floor(W / (0.6 * step * U)), down = Math.floor(H / (1.45 * step * U)), key = across + ' ' + down;
        if (across < 8 || down < 1) continue;
        if (kept.size > 40) kept.clear();
        z = step * U;
        laid = kept.get(key) || Reading.lay(t.form, across, down);
        kept.set(key, laid);
        if (!laid.more) break;
      }
      if (!laid) return;
      const lh = z * 1.45, x0 = s.x + p, y0 = s.y + bar + p * 0.5, spans = laid.by || (laid.by = Map.groupBy(laid.spans, (/** @type {any} */ q) => q[0]));
      for (let r = Math.max(0, Math.floor((top - y0) / lh)); r < laid.lines.length && y0 + r * lh < win.h; ++r) {
        const line = laid.lines[r];
        let at = 0;
        const put = (/** @type {number} */ to, /** @type {string} */ color) => {
          const w = line.slice(at, to), skip = w.length - w.trimStart().length;
          if (w.trim()) out.push({ op: 'text', x: x0 + (at + skip) * 0.6 * z, y: y0 + r * lh + lh * 0.72, size: z, weight: 0, color, a, text: w.trim(), most: W, id, role: 'line' });
          at = Math.max(at, to);
        };
        for (const q of spans.get(r) || []) { put(q[1], INK); put(q[2], code[q[3]] || INK); }
        put(line.length, INK);
      }
    }
    /** What a file says, set in its box (sheet.js, docs/ZUI-KINDS.md). It is set again only when the box has another size in whole steps, so that nothing moves by itself */
    function sheet(/** @type {string} */ id, /** @type {any} */ t, /** @type {any} */ s, /** @type {number} */ top, /** @type {number} */ a, /** @type {number} */ bar) {
      const p = Math.max(padOf(s.w), 0.012 * s.w), W = Math.floor((s.w - 2 * p) / U / 8) * 8, H = Math.floor((s.h - bar - 1.5 * p) / U / 8) * 8;
      if (W < 48 || H < 16) return;
      const kept = t.laid || (t.laid = new Map()), key = W + ' ' + H;
      let l = kept.get(key);
      if (!l) {
        if (kept.size > 40) kept.clear();
        const page = t.sheet.name === byId.get(id)?.name ? { ...t.sheet, name: '' } : t.sheet;
        kept.set(key, l = Sheet.lay(page, W, H, wide));
      }
      const inks = /** @type {Record<string, string>} */ ({ ink: INK, soft: '#55585c', track: '#d3dadd', accent: '#2456b8' }), x0 = s.x + p, y0 = s.y + bar + p * 0.5;
      for (const m of l.marks) {
        const x = x0 + m.x * U, y = y0 + m.y * U, color = inks[m.ink] || m.ink;
        if (x > win.w || x + m.w * U < 0 || y - m.size * U > win.h || y + m.h * U < top) continue;
        if (m.op === 'text') out.push({ op: 'text', x, y, size: m.size * U, weight: m.weight, color, a, text: m.text, most: W * U, id, role: 'line' });
        else out.push({ op: 'rect', x, y, w: m.w * U, h: m.h * U, r: 0, color, a, id: id + ' line' });
      }
    }
    /** a text in its place, in as many columns as make its letters largest */
    function lines(id, s, top, a, bar) {
      const t = space.text(id, 0), n = t.total; if (t.type === 'image' && t.url) { out.push({ op: 'image', x: s.x + 8 * U, y: s.y + bar + 4 * U, w: s.w - 16 * U, h: s.h - bar - 12 * U, a, src: t.url, id }); return; } if (n <= 0) return; if (t.sheet) { sheet(id, t, s, top, a, bar); return; } if (t.form) { read(id, t, s, top, a, bar); return; }
      const pad = 0.012 * s.w, W = s.w - 2 * pad, H = s.h - bar - 2 * pad, CH = wideOf(t) + 2; let cols = 1, best = 0; for (let k = 1; k <= 80; ++k) { const z = Math.min(W / k / (CH * 0.6), H / Math.ceil(n / k) / 1.4); if (z > best) { best = z; cols = k; } } /* (a few words do not grow to fill a large box: the size of letters says nothing about what they say) */ best = Math.min(best, H / 1.4 / FEW, W / 0.6 / 32); const per = Math.ceil(n / cols), size = best, lh = size * 1.4, cw = Math.min(W / cols, size * 0.6 * CH), words = A.clamp((size / U - LINE_LOW) / (LINE_FULL - LINE_LOW), 0, 1), x0 = s.x + pad, y0 = s.y + bar + pad;
      if (size < 0.7 * U) return;
      const f = Math.max(0, Math.floor((top - y0) / lh)), l = Math.min(per - 1, Math.ceil((win.h - y0) / lh)), c0 = Math.max(0, Math.floor(-x0 / cw)), c1 = Math.min(cols - 1, Math.floor((win.w - x0) / cw)); if (c1 < c0 || l < f) return; space.text(id, c0 * per + f, c1 * per + l);
      const skip = size < 2.4 * U ? Math.ceil(2.4 * U / size) : 1;
      for (let c = c0; c <= c1; ++c) for (let r = f - f % skip; r <= l; r += skip) { const k = c * per + r, str = t.lines[k]; if (!str) continue; const ind = str.length - str.trimStart().length, x = x0 + c * cw, y = y0 + r * lh, len = Math.min(CH, str.length); if (len <= ind) continue;
        if (words < 1) out.push({ op: 'rect', x: x + ind * 0.6 * size, y: y + lh * 0.25, w: (len - ind) * 0.6 * size, h: Math.max(1 * U, size * 0.55 * skip), r: 0, color: mix(ground, frameInk, 0.5), a: a * (1 - words) * 0.55, id: id + ' line' });
        if (words > 0) { let p = 0; const put = (/** @type {number} */ e, /** @type {string} */ color) => { const e1 = Math.min(e, CH); if (e1 > p) { const w = str.slice(p, e1); if (w.trim()) out.push({ op: 'text', x: x + p * 0.6 * size, y: y + lh * 0.72, size, weight: 0, color, a: a * words, text: w, most: cw, id, role: 'line' }); p = e1; } }; for (const sp of t.spans.get(k) || []) { put(sp[1], INK); put(sp[2], code[t.classes[sp[3]]] || INK); } put(str.length, INK); } }
    }
  }
  /** Held headings are drawn last, so hit them first.
   * @param {number} x @param {number} y */
  function bar(x, y) {
    for (let i = bars.length - 1; i >= 0; --i) {
      const b = bars[i];
      if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h)
        return byId.get(b.id) || null;
    }
    return null;
  }
  return { build, bar, get bars() { return bars; },
    /** @param {number} x @param {number} y @returns {Shown | null} */
    at(x, y) {
      const held = bar(x, y);
      if (held) return held;
      for (let i = shown.length - 1; i >= 0; --i) {
        const s = shown[i];
        if (x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h) return s;
      }
      return null;
    },
    /** what the eye faces: the deepest thing over the middle that is at least half the window either way @param {{ w: number, h: number }} win */
    facing(win) { let best = null; for (const s of shown) if (s.kind !== 'bundle' && s.x <= win.w / 2 && s.x + s.w >= win.w / 2 && s.y <= win.h / 2 && s.y + s.h >= win.h / 2 && A.cover(s, win) >= 0.4) best = s; return best; },
    get shown() { return shown; }, /** @param {string} id */ of: id => byId.get(id) || null, open: (/** @type {string} */ id) => open.get(id) || 0 };
}
const api = { create, mix, inkOn, count, lum, PARTS };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
/** @type {any} */ (root).S88AtlasScene = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
