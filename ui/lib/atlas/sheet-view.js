// @ts-check
// A sheet as a page: headings, lists and tables that can be read out, copied and made larger. What it says is sheet.js's to tell. MIT
(function (root) {
'use strict';
const SVG = 'http://www.w3.org/2000/svg';
/** @param {string} tag @param {Record<string, string>} [set] @param {...any} kids @returns {any} */
function h(tag, set = {}, ...kids) {
  const e = document.createElement(tag);
  for (const k in set) e.setAttribute(k, set[k]);
  e.append(...kids.filter(k => k !== null && k !== undefined));
  return e;
}
/** rectangles across a width of 1000, `high` tall. They are looked at: what they say is said in words beside them
 * @param {number} high @param {Array<[number, number, number, number, string]>} l @param {string} says */
function drawing(high, l, says) {
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('viewBox', `0 0 1000 ${high}`);
  s.setAttribute('preserveAspectRatio', 'none');
  s.setAttribute('role', 'img');
  s.setAttribute('aria-label', says);
  for (const [x, y, w, t, ink] of l) {
    const r = document.createElementNS(SVG, 'rect');
    for (const [k, v] of Object.entries({ x, y, width: w, height: t, fill: `var(--${ink})` })) r.setAttribute(k, String(v));
    s.append(r);
  }
  return s;
}
/** @param {HTMLElement} box @param {{ sheet: any, u?: number, ground?: string, focus?: boolean, go?: (path: string) => void }} o */
const DATE = /^\d{4}-\d\d(-\d\d)?$/;
function mount(box, o) {
  const s = o.sheet;
  const value = (/** @type {any[]} */ f) => {
    if (!f[2] || !o.go) return f[1];
    const b = h('button', { class: 'sv-to', type: 'button' }, f[1]);
    b.onclick = () => o.go && o.go(f[2]);
    return b;
  };
  const facts = (/** @type {any[][]} */ l) => l.map(f => h('div', {}, h('dt', {}, f[0]), h('dd', {}, value(f))));
  /** @param {any} p @returns {any} */
  function part(p) {
    if (p.facts) return h('dl', { class: 'sv-list' }, ...p.facts.flatMap((/** @type {any[]} */ f) => [h('dt', {}, f[0]), h('dd', {}, value(f))]));
    if (p.text) return h('p', {}, p.text);
    if (p.list) return h('ul', {}, ...p.list.map((/** @type {string} */ t) => h('li', {}, t)));
    if (p.tree) return h('ul', {}, ...p.tree.map((/** @type {any[]} */ [d, n, note]) => h('li', { style: `padding-left:${Math.min(d, 8) * 1.1}em` + (d ? '' : ';font-weight:600'), 'aria-level': String(d + 1) }, n, note ? h('span', { class: 'sv-soft' }, '  ' + note) : null)));
    if (p.table) {
      const num = (/** @type {number} */ i) => /** @type {Record<string, string>} */ (p.table.right && p.table.right[i] ? { class: 'num' } : {});
      return h('table', {}, h('thead', {}, h('tr', {}, ...p.table.names.map((/** @type {string} */ n, /** @type {number} */ i) => h('th', { scope: 'col', ...num(i) }, n)))),
        h('tbody', {}, ...p.table.rows.map((/** @type {string[]} */ r) => h('tr', {}, ...r.map((t, i) => h('td', DATE.test(t) ? { class: 'sv-date' } : /[^\s-]{12}/.test(t) ? { class: 'sv-long' } : num(i), t))))));
    }
    if (p.bars) return h('div', { class: 'sv-bars' }, ...p.bars.flatMap((/** @type {any[]} */ [n, a, said]) => [h('span', { class: 'sv-soft' }, n), h('div', { class: 'sv-bar', 'aria-hidden': 'true' }, h('i', { style: `width:${a * 100}%` })), h('span', { class: 'num' }, said)]));
    if (p.grid) return h('div', { class: 'sv-grid' }, ...p.grid.flatMap((/** @type {any[]} */ [n, l]) => [h('span', { class: 'sv-soft' }, n), h('div', { class: 'sv-cells' }, ...l.map((/** @type {string} */ t) => h('b', {}, t)))]));
    if (p.steps) return h('div', { class: 'sv-steps' }, ...p.steps.rows.flatMap((/** @type {any[]} */ [n, l]) => {
      const group = p.steps.group, beats = Math.ceil(l.length / group), w = (1000 - (beats - 1) * 8) / l.length, on = l.flatMap((/** @type {number} */ v, /** @type {number} */ i) => v ? [i + 1] : []);
      const svg = drawing(100, l.flatMap((/** @type {number} */ v, /** @type {number} */ i) => { const x = i * w + Math.floor(i / group) * 8, t = 100 * Math.max(0.3, v); return [[x, 0, w - 4, 100, 'track'], ...v ? [[x, 100 - t, w - 4, t, 'accent']] : []]; }), `${n}: ${on.length ? 'steps ' + on.join(', ') : 'none'}, of ${l.length}`);
      svg.style.height = '1.1em';
      return [h('span', { class: 'sv-soft' }, n), svg];
    }));
    if (p.curve) {
      const l = p.curve.points, n = 200, svg = drawing(100, Array.from({ length: n }, (_, i) => {
        const x = i / (n - 1), k = Math.max(1, l.findIndex((/** @type {number[]} */ q) => q[0] >= x)), [a, b] = [l[k - 1], l[k]], v = b[0] > a[0] ? a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))) : b[1];
        return [i * 1000 / n, 100 * (1 - v), 1000 / n + 0.5, Math.max(1, 100 * v), 'accent'];
      }), `${p.name}, from ${p.curve.from} to ${p.curve.to}`);
      svg.style.height = '6em';
      return h('div', {}, svg, h('div', { class: 'sv-ends sv-soft' }, h('span', {}, p.curve.from), h('span', {}, p.curve.to)));
    }
    if (p.notes) {
      const l = p.notes, min = (/** @type {number[]} */ q) => q.reduce((a, b) => Math.min(a, b)), max = (/** @type {number[]} */ q) => q.reduce((a, b) => Math.max(a, b));
      const a = min(l.map((/** @type {number[]} */ q) => q[0])), e = max(l.map((/** @type {number[]} */ q) => q[0] + q[2])), up = max(l.map((/** @type {number[]} */ q) => q[1])), lo = min(l.map((/** @type {number[]} */ q) => q[1]));
      const svg = drawing(up - lo + 1, l.map((/** @type {number[]} */ q) => [(q[0] - a) / (e - a || 1) * 1000, up - q[1], Math.max(2, q[2] / (e - a || 1) * 1000 - 0.5), 1, 'accent']), l.length + ' notes');
      svg.style.height = '9em';
      return svg;
    }
    return h('ul', { class: 'sv-colors' }, ...p.colors.map((/** @type {string[]} */ [n, c]) => h('li', {}, h('i', { style: 'background:' + c, 'aria-hidden': 'true' }), n, h('span', { class: 'sv-soft' }, c))));
  }
  const el = h('article', { class: 'sv', tabindex: '0', 'data-ground': o.ground || 'paper', 'aria-label': s.name, style: `--sv-u:${o.u || 1}` },
    h('h2', {}, s.name), s.about ? h('p', { class: 'sv-about' }, s.about) : null,
    s.facts && s.facts.length ? h('dl', { class: 'sv-facts' }, ...facts(s.facts)) : null,
    s.parts.length ? h('div', { class: 'sv-parts' }, ...s.parts.map((/** @type {any} */ p) => {
      const rows = p.table ? p.table.rows.length : (p.list || p.tree || p.facts || p.bars || []).length;
      return h('section', rows > 24 || p.text && p.text.length > 900 ? { class: 'long' } : {}, h('h3', {}, p.name), part(p));
    })) : null);
  box.append(el);
  if (o.focus !== false) el.focus({ preventScroll: true });
  const fit = () => {
    for (const t of el.querySelectorAll('table')) {
      const over = () => t.offsetWidth > /** @type {HTMLElement} */ (t.parentElement).clientWidth + 1;
      t.classList.remove('sv-tight', 'sv-tighter');
      if (over()) t.classList.add('sv-tight');
      if (over()) t.classList.add('sv-tighter');
    }
  };
  // (its width is known when it is laid out, and changes with the window)
  let wide = -1;
  const watch = new ResizeObserver(() => { if (wide !== el.clientWidth) { wide = el.clientWidth; fit(); } });
  watch.observe(el);
  return { close() { watch.disconnect(); el.remove(); }, get top() { return el.scrollTop; } };
}
/** @type {any} */ (root).S88AtlasSheetView = { mount };
})(typeof globalThis !== 'undefined' ? globalThis : this);
