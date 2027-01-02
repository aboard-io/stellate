// SWITCHBACK'S PAINTED SHAPES (docs/RACK-MACHINES.md): what is on its enamel before a word is printed. A panel is known across a room by
// one large flat shape, and the shape is a picture of what the panel does: a slope is a hill, the gates are arches, the divider squares
// in squares. Its color says which sort of thing it moves: pitch, tone, time, level, or nothing but other voltages; the five come from the look
// the rack wears (racks.spl, colourways: pitch, timbre, time, level, cv). THE RIDE's is its own track, at the heights its posts stand.
//
//   A.html(module, L, look)   the shapes as SVG, in the panel's units; '' for a module that is not of this cabinet
(function (root) {
'use strict';
/** a shape's path and which of the look's five colors it has @typedef {[string, string]} Shape */
/** a place on a panel @typedef {[number, number]} Place */
/** what is under a shape: the stages of a table, the middle of each slider, the top of each post's cap and the floor of its row
 * @typedef {{ tables: { x: number, gutter: number, cw: number }[], sliders: number[], posts: [number, number, number][] }} Under */
/** a control or a jack of a panel, as ui/os/core/rack-case.js lays them out @typedef {{ name?: string, jack?: unknown, knob?: { value: number } }} Part */
/** @typedef {{ x: number, gutter: number, cw: number, rows: { y: number, h: number, cells: (Part | null | undefined)[] }[] }} Table */
/** @typedef {{ w: number, h: number, tables: Table[], cells: { x: number, y: number, w: number, h: number, part: Part }[] }} Laid */
const TOP = 30;
/** @param {number} v */
const f = v => String(Math.round(v * 10) / 10);
/** @param {Place[]} l */
const poly = l => 'M' + l.map(([x, y]) => f(x) + ',' + f(y)).join('L') + 'Z';
/** @param {number} x @param {number} y @param {number} r */
const disc = (x, y, r) => `M${f(x - r)},${f(y)}a${f(r)},${f(r)} 0 1 0 ${f(2 * r)},0a${f(r)},${f(r)} 0 1 0 ${f(-2 * r)},0Z`;
/** @param {number} x @param {number} y @param {number} w @param {number} h */
const box = (x, y, w, h) => `M${f(x)},${f(y)}h${f(w)}v${f(h)}h${f(-w)}Z`;
/** @param {number} n @param {(i: number) => string} draw */
const many = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
/** a line through places, round at each, down to the floor @param {Place[]} l @param {number} floor */
const hills = (l, floor) => {
  let d = '', x0 = 0, y0 = 0;
  l.forEach(([x, y], i) => { const m = (x0 + x) / 2; d += i ? `C${f(m)},${f(y0)} ${f(m)},${f(y)} ${f(x)},${f(y)}` : `M${f(x)},${f(floor)}L${f(x)},${f(y)}`; x0 = x; y0 = y; });
  return d + `L${f(x0)},${f(floor)}Z`;
};
/** each in a room W by H under the name. A second color is the panel's second job @type {Record<string, (w: number, h: number, p: Under) => Shape[]>} */
const SHAPES = {
  KEYS: (w, h) => [[many(5, i => poly([[w * .5, h * .46], ...[0, .5, 1].map(/** @returns {Place} */ k => { const a = (i + k * .5 - .25) * Math.PI * 2 / 5 - Math.PI / 2, r = k === .5 ? w * .62 : w * .3; return [w * .5 + r * Math.cos(a), h * .46 + r * Math.sin(a)]; })])), 'pitch']],
  TOUCH: (w, h, p) => { const t = p.tables[0], x0 = t ? t.x + t.gutter : 0, n = 16, c = t ? t.cw : w / n; return [[many(n / 2, i => box(x0 + c * 2 * i, 0, c, h)), 'time'], [many(n, i => poly([[x0 + c * i, 0], [x0 + c * (i + 1), 0], [x0 + c * (i + .5), 15]])), 'timbre']]; },
  'THE RIDE': (_w, _h, p) => [0, 4].flatMap(/** @returns {Shape[]} */ k => { const l = p.posts.slice(k, k + 4), [a, b, , z] = l; if (!a || !b || !z) return []; const wide = b[0] - a[0], floor = a[2];
    /** @type {Place[]} */ const on = [[0, (a[1] + floor) / 2], ...l.map(/** @returns {Place} */ ([x, y]) => [x, y]), [z[0] + wide * 1.2, floor]]; // (the track as it stands, a stretch a row, and its trestle)
    return [[hills(on, floor), 'timbre'], [l.map(([x, y], i) => box(x - 1.4, y, 2.8, floor - y) + many(3, n => { const to = l[i + 1], q = floor - 26 * n; return to && q - 26 > Math.max(y, to[1]) ? poly([[x, q], [to[0], q - 26], [to[0], q - 23.6], [x, q + 2.4]]) : ''; })).join(''), 'pitch']]; }),
  'TWO SLOPES': (w, h) => [[poly([[0, h], [w * .13, h * .04], [w * .5, h]]), 'time'], [poly([[w * .5, h], [w * .87, h * .04], [w, h]]), 'level']],
  'SMOOTH STEPPED': (w, h) => [[hills([[0, h * .7], [w * .17, h * .1], [w * .34, h * .62], [w * .5, h * .16]], h), 'time'], [`M${f(w * .5)},${f(h)}` + many(5, i => `V${f(h * (.84 - .19 * i))}H${f(w * (.6 + .1 * i))}`) + `V${f(h)}Z`, 'cv']],
  NOISE: (w, h) => [[many(26, i => disc(w * ((i * .618034) % 1), h * ((i * .381 + .07) % 1), 3 + 15 * ((i * .7548) % 1) ** 2)), 'cv']],
  'LONG ENVELOPE': (w, h) => [[poly([[0, h], [w * .18, h], [w * .36, h * .05], [w * .58, h * .5], [w * .78, h * .5], [w, h]]), 'time']],
  COMPARE: (w, h) => [[poly([[0, h * .78], [w, h * .18], [w, h], [0, h]]), 'cv']],
  DIVIDE: (w, h) => [[many(4, i => { const s = [1, .76, .5, .26][i] || 1, x = w * (1 - s) / 2, y = h * .5 - w * s * .9, k = w * s, q = w * s * 1.8; return i % 2 ? `M${f(x)},${f(y)}v${f(q)}h${f(k)}v${f(-q)}Z` : box(x, y, k, q); }), 'cv']],
  LOGIC: (w, h) => [[disc(w * .36, h * .36, w * .36), 'cv'], [disc(w * .64, h * .6, w * .36), 'level']],
  'PEAK TROUGH': (w, h) => [[poly([[0, h * .5], [w * .25, h * .08], [w * .5, h * .5], [w * .75, h * .08], [w, h * .5]]), 'cv'], [poly([[0, h * .5], [w * .25, h * .92], [w * .5, h * .5], [w * .75, h * .92], [w, h * .5]]), 'time']],
  'HAND DOWN': (w, h) => [[many(3, i => disc(w * (.3 + .2 * i), h * (.2 + .3 * i), w * .36)), 'cv']],
  SWITCHES: (w, h) => [[poly([[w * .36, h], [w * .36, h * .58], [0, h * .2], [0, 0], [w * .3, 0], [w * .5, h * .34], [w * .7, 0], [w, 0], [w, h * .2], [w * .64, h * .58], [w * .64, h]]), 'cv']],
  'NEAREST NOTE': (w, h) => [[many(36, i => disc(w * (.14 + .36 * (i % 3)), h * (.05 + .083 * Math.floor(i / 3)), Math.floor(i / 3) % 4 === 1 ? 9 : 4)), 'pitch']],
  PROCESSOR: (w, h) => [[poly([[0, 0], [w, h], [w, 0], [0, h]]), 'cv']],
  'TIMBRE OSC': (w, h) => [[many(12, i => { const a = i * Math.PI / 6, r = h * .9; return poly([[w * .5, h * .42], [w * .5 + r * Math.cos(a), h * .42 + r * Math.sin(a)], [w * .5 + r * Math.cos(a + .26), h * .42 + r * Math.sin(a + .26)]]); }), 'pitch'], [disc(w * .5, h * .42, w * .3), 'timbre']],
  'PITCH OSC': (w, h) => [[disc(w * .5, h * .42, w * .46), 'pitch'], [hills([[0, h * .62], [w * .25, h * .5], [w * .5, h * .62], [w * .75, h * .74], [w, h * .62]], h), 'level']],
  'THREE SHAPERS': (w, h) => [[many(3, i => `M0,${f(h * (i + .96) / 3)}V${f(h * (i + .5) / 3)}C0,${f(h * (i - .1) / 3)} ${f(w)},${f(h * (i - .1) / 3)} ${f(w)},${f(h * (i + .5) / 3)}V${f(h * (i + .96) / 3)}Z`), 'timbre']],
  MULTIPLIERS: (w, h) => [[many(5, i => { const a = h * (.98 - .19 * i), b = a - h * .095; return `M${f(w)},${f(h - a)}A${f(a)},${f(a)} 0 0 0 ${f(w - a)},${f(h)}H${f(w - b)}A${f(b)},${f(b)} 0 0 1 ${f(w)},${f(h - b)}Z`; }), 'timbre']],
  BALANCE: (w, h) => [[disc(w * .5, h * .4, w * .48) + `M${f(w * .76)},${f(h * .4)}a${f(w * .26)},${f(w * .26)} 0 1 0 ${f(-w * .52)},0a${f(w * .26)},${f(w * .26)} 0 1 0 ${f(w * .52)},0Z`, 'timbre'], [disc(w * .5, h * .4, w * .17), 'pitch']],
  'Q FILTER': (w, h) => [[`M0,${f(h)}V${f(h * .74)}C${f(w * .4)},${f(h * .72)} ${f(w * .46)},${f(h * .5)} ${f(w * .5)},${f(h * .03)}C${f(w * .54)},${f(h * .5)} ${f(w * .62)},${f(h * .86)} ${f(w)},${f(h * .92)}V${f(h)}Z`, 'timbre']],
  'SLOPE FILTER': (w, h) => [[poly([[0, h], [w * .3, h * .12], [w * .7, h * .12], [w, h]]), 'timbre']],
  'TEN BANDS': (_w, h, p) => { const bar = (/** @type {number[]} */ l) => l.map(x => box(x - 9, 0, 18, h)).join(''); return [[bar(p.sliders.filter((_, i) => i % 2)), 'timbre'], [bar(p.sliders.filter((_, i) => !(i % 2))), 'level']]; },
  PHASE: (w, h) => [[`M0,${f(h * .1)}A${f(w * .5)},${f(w * .5)} 0 0 1 0,${f(h * .1 + w)}Z` + `M${f(w)},${f(h * .9 - w)}A${f(w * .5)},${f(w * .5)} 0 0 0 ${f(w)},${f(h * .9)}Z`, 'timbre'], [`M0,${f(h * .9 - w)}A${f(w * .5)},${f(w * .5)} 0 0 1 0,${f(h * .9)}Z` + `M${f(w)},${f(h * .1)}A${f(w * .5)},${f(w * .5)} 0 0 0 ${f(w)},${f(h * .1 + w)}Z`, 'time']],
  BUCKETS: (w, h) => [[many(3, i => { const y = h * (.06 + .31 * i); return poly([[w * .06, y], [w * .94, y], [w * .78, y + h * .26], [w * .22, y + h * .26]]); }), 'time']],
  'FOUR GATES': (w, h) => [[many(4, i => { const c = w / 4, x = c * i + c * .09, k = c * .82; return `M${f(x)},${f(h)}V${f(h * .06 + k / 2)}a${f(k / 2)},${f(k / 2)} 0 0 1 ${f(k)},0V${f(h)}Z`; }), 'level']],
  PAN: (w, h) => { const r = w * .46; return [[`M0,0h${f(r)}a${f(r)},${f(r)} 0 0 1 ${f(-r)},${f(r)}ZM${f(w)},0v${f(r)}a${f(r)},${f(r)} 0 0 1 ${f(-r)},${f(-r)}ZM0,${f(h)}v${f(-r)}a${f(r)},${f(r)} 0 0 1 ${f(r)},${f(r)}ZM${f(w)},${f(h)}h${f(-r)}a${f(r)},${f(r)} 0 0 1 ${f(r)},${f(-r)}Z`, 'level']]; },
  MIXER: (w, h) => [[poly([[0, 0], [w, 0], [w * .68, h * .72], [w * .68, h], [w * .32, h], [w * .32, h * .72]]), 'level']],
};
/** @param {{ name?: string }} m @param {Laid} L @param {Record<string, string>} look */
function html(m, L, look) {
  const name = (m.name || '').replace(/ \d+$/, ''), own = SHAPES[name]; if (!own) return '';
  const h = L.h - TOP;
  /** @type {{ x: number, y: number, h: number, part: Part }[]} */ const all = [];
  for (const t of L.tables) for (const r of t.rows) r.cells.forEach((part, i) => { if (part) all.push({ x: t.x + t.gutter + t.cw * (i + .5), y: r.y, h: r.h, part }); });
  for (const c of L.cells) all.push({ x: c.x + c.w / 2, y: c.y, h: c.h, part: c.part });
  const at = (/** @type {RegExp} */ re) => all.filter(c => !c.part.jack && re.test(c.part.name || ''));
  /** @type {Under} */ const under = { tables: L.tables, sliders: at(/^[0-9.]+K?$/).map(c => c.x),
    posts: name === 'THE RIDE' ? at(/^H\d$/).map(c => [c.x, 11 + c.y + (c.h - 21) * (1 - Math.max(0, Math.min(1, c.part.knob ? c.part.knob.value : 0))), c.y + c.h]) : [] };
  return `<svg class="rkp-art" x="0" y="${TOP}" width="${f(L.w)}" height="${f(h)}">${own(L.w, h, under).map(([d, job]) => `<path d="${d}" style="fill:${look[job] || 'none'}"/>`).join('')}</svg>`;
}
root.S88SwitchbackArt = { html };
})(typeof window !== 'undefined' ? window : globalThis);
