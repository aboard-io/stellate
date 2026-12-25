// A RHYTHM DRAWN AS A RING, one turn a cycle, and as a line of its strokes: the theory room and the rhythm lessons use the same
// pictures. The parts of the cycle are the arcs outside, with what the hands do there: a filled mark a clap, an open one a wave.
// Each drum has a ring of its own, the lowest inside, and a hit is a dot, larger where it is louder. What falls between two pulses
// stands between them. Defines S88TheoryRing:
//   ring(r, o)     an SVG. o: { size, press(pulse, row), edit, label, hits }: with press each place is a button, of the drums named in edit (all of them without). .tick(step)
//   strokes(r, o)  the words, a cell a pulse, in the cycle's parts. .tick(step). null when a rhythm has none
//   legend(kind, text)  a sign, and what it means
(function (root) {
'use strict';
const NS = 'http://www.w3.org/2000/svg', W = root.S88World;
const s = (tag, o, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(o || {})) if (v != null && v !== false) e.setAttribute(k, v === true ? '' : v); e.append(...kids.flat().filter(x => x != null)); return e; };
const C = 200, TAU = 2 * Math.PI, xy = (r, f) => { const a = (f - 0.25) * TAU; return [C + r * Math.cos(a), C + r * Math.sin(a)]; }, F = q => q.map(n => n.toFixed(1)).join(' ');
const arc = (r, a, b) => `M${F(xy(r, a))}A${r} ${r} 0 ${b - a > 0.5 ? 1 : 0} 1 ${F(xy(r, b))}`;
const COLOURS = ['#a93a38', '#3566bf', '#b8740a', '#27855a', '#7350bd', '#1b7d90', '#b83e80', '#555a60'];
/** clap, wave, start: a sign at a place @param {string} kind */
const sign = (kind, x, y, k = 9) => kind === 'wave' ? s('circle', { cx: x, cy: y, r: k - 1.5, class: 'tr-wave' }) : kind === 'part' ? s('circle', { cx: x, cy: y, r: k * 0.45, class: 'tr-clap' }) : kind === 'start' || kind === 'sam' ? s('g', { class: 'tr-clap' }, s('circle', { cx: x, cy: y, r: k }), s('circle', { cx: x, cy: y, r: k + 3.5, class: 'tr-halo' })) : s('circle', { cx: x, cy: y, r: k, class: 'tr-clap' });
function ring(r, o = {}) {
  const st = r.step || 1, N = r.pulses, rows = W.rows(r), hits = o.hits ? o.hits() : W.hits(r), lens = W.lengths(r), marks = W.marks(r), total = N * st, shown = rows.map((_, i) => i).filter(i => (o.press && (!o.edit || o.edit.includes(rows[i]))) || hits.some(q => q.n === i)), many = shown.length, outer = 146, gap = many > 1 ? Math.min(26, 92 / (many - 1)) : 0, R = i => outer - Math.max(0, shown.indexOf(i)) * gap;
  const e = s('svg', { viewBox: '0 0 400 400', class: 'tr-ring', role: o.press ? 'group' : 'img', 'aria-label': o.label || r.name });
  // the parts, as arcs, and the hands
  let p = 0; for (const [i, len] of (r.groups || []).entries()) { const a = p / N, b = (p + len) / N, g = 0.011; e.append(s('path', { d: arc(172, a + g, b - g), class: 'tr-part' + (i % 2 ? ' odd' : '') })); p += len; }
  for (let i = 0; i < N; ++i) { const [x0, y0] = xy(outer + 9, i / N), [x1, y1] = xy(outer - (many - 1) * gap - 10, i / N), first = marks.some(m => m.pulse === i); e.append(s('path', { d: `M${x0} ${y0}L${x1} ${y1}`, class: 'tr-pulse' + (first ? ' first' : '') })); }
  for (const m of marks) { const [x, y] = xy(172, m.pulse / N); e.append(sign(m.sign, x, y)); }
  if (N <= 20 && !o.bare) for (let i = 0; i < N; ++i) { const [x, y] = xy(191, i / N); e.append(s('text', { x, y, class: 'tr-n' }, (r.counts || [])[i] || String(i + 1))); }
  shown.forEach(i => e.append(s('circle', { cx: C, cy: C, r: R(i), class: 'tr-row' })));
  const hand = s('path', { d: `M${C} ${C}L${C} ${C - outer - 8}`, class: 'tr-hand', visibility: 'hidden' }), dots = s('g', null);
  const dot = h => { const len = lens ? lens[h.n] : total, out = [], every = Math.max(1, Math.round(total / len)); for (let q = 0; q < every; ++q) { const [x, y] = xy(R(h.n), (h.s + (h.o || 0) / 100 + q * len) / total); out.push(s('circle', { cx: x, cy: y, r: 3.6 + h.v / 127 * 5.4, fill: COLOURS[h.n % 8], class: 'tr-hit', 'data-s': h.s + q * len })); } return out; };
  const mayPress = shown.filter(i => !o.edit || o.edit.includes(rows[i])), first = mayPress[0]; if (o.press) for (let i = 0; i < N; ++i) rows.forEach((name, n) => { if (o.edit && !o.edit.includes(name)) return; const [x, y] = xy(R(n), i / N), on = hits.some(h => h.n === n && Math.floor(h.s / st) === i), b = s('g', { role: 'button', class: 'tr-spot', tabindex: i || n !== first ? -1 : 0, 'data-k': 'spot' + n + '.' + i, 'aria-pressed': String(on), 'aria-label': (o.spot || ((a, c) => a + ' ' + c))(name, (r.counts || [])[i] || i + 1) }, s('circle', { cx: x, cy: y, r: Math.min(13, Math.max(9, TAU * R(n) / N / 2)), class: 'tr-near' }), s('circle', { cx: x, cy: y, r: 2, class: 'tr-seed' }));
    const go = ev => { ev.preventDefault(); o.press(i, n, name); }; b.addEventListener('click', go); b.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.stopPropagation(); go(ev); } const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key]; if (d) { ev.preventDefault(); ev.stopPropagation(); const to = e.querySelector(`[data-k="spot${mayPress[(mayPress.indexOf(n) + d[1] + mayPress.length) % mayPress.length]}.${(i + d[0] + N) % N}"]`); if (to) { b.setAttribute('tabindex', -1); to.setAttribute('tabindex', 0); to.focus(); } } }); e.append(b); });
  dots.append(...hits.flatMap(dot)); e.append(dots, hand, s('circle', { cx: C, cy: C, r: 5, class: 'tr-pin' }));
  let was = -1; e.tick = at => { if (at == null || at < 0) { if (was >= 0) { was = -1; hand.setAttribute('visibility', 'hidden'); dots.querySelectorAll('.on').forEach(x => x.classList.remove('on')); } return; }
    const q = at % total; hand.setAttribute('visibility', 'visible'); hand.setAttribute('transform', `rotate(${(q / total * 360).toFixed(2)} ${C} ${C})`); const k = Math.floor(q); if (k === was) return; was = k; for (const d of dots.children) d.classList.toggle('on', q - +d.dataset.s >= 0 && q - +d.dataset.s < 1.2); };
  return e;
}
/** the words of a rhythm in its parts */
function strokes(r) {
  if (!r.strokes) return null; const P = W.pulsesOf(r.strokes), h = root.S88Plain.h, cells = []; let p = 0;
  const el = h('div', { class: 'tr-words', dir: 'ltr' }, (r.groups || [P.length]).map(len => { const g = h('div', { class: 'tr-group', style: { '--n': len } }, P.slice(p, p + len).map((w, k) => { const c = h('span', { class: w[0] === '-' && w.length < 2 ? 'none' : '' }, h('small', null, (r.counts || [])[p + k] || String(p + k + 1)), h('b', null, w.map(x => x === '-' ? '\u00b7' : x).join(''))); cells.push(c); return c; })); p += len; return g; }));
  let was = -1; el.tick = at => { const k = at == null || at < 0 ? -1 : Math.floor(at / (r.step || 1)) % P.length; if (k === was) return; was = k; cells.forEach((c, i) => c.classList.toggle('on', i === k)); }; return el;
}
/** a sign with what it means beside it */
const legend = (kind, text) => { const e = s('svg', { width: 26, height: 26, viewBox: '0 0 26 26', 'aria-hidden': 'true' }); e.append(sign(kind, 13, 13, 7)); return root.S88Plain.h('span', null, e, text); };
root.S88TheoryRing = { ring, strokes, colours: COLOURS, sign, legend };
})(window);
