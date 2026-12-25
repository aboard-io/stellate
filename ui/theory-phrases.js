// THE PHRASES OF A SCALE, IN THE NOTE EDITOR (docs/THEORY-PLAN.md): when the song keeps to a raga, a maqam or another scale of the
// theory shelf that has phrases, they can stand behind the notes as faint shapes, one a bar, to write over. Nothing is played and
// nothing is written. They are off until they are asked for, and are gone when the scale is. The shapes are S88Line.shapes
// (ui/os/music/line.js); the editor is ui/daw-notes.js, which calls these two. Defines window.S88TheoryPhrases.
//   under(c, { scale, key, x, sw, rowOf, rowH, steps, bar, notes, seen })    draw them on the editor's canvas, before its notes (seen: the key in the middle of the view)
//   pick(h, scale, draw)                                               the control for them, or null when the scale has none
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const P = { scale: '', which: '' };
const shapes = (/** @type {any} */ x) => (x && root.S88Line ? root.S88Line.shapes(x) : []);
/** the octave they stand in: the one the pattern's notes are in, or the one in view @param {any[]} notes @param {number} key @param {number} [seen] */
P.root = (notes, key, seen) => { const l = (notes || []).map(n => n.n).sort((a, b) => a - b), mid = l.length ? l[l.length >> 1] : seen == null ? 65 + key : seen; return key + Math.round((mid - 5 - key) / 12) * 12; };
/** where each note of them goes: { p, s, l, n, rest, end } @param {any} scale @param {{ which?: string, key: number, steps: number, bar: number, notes: any[], seen?: number }} o */
P.places = (scale, o) => { const all = shapes(scale), list = o.which === 'all' ? all : all[+(o.which || 1) - 1] ? [all[+(o.which || 1) - 1]] : [], from = P.root(o.notes, o.key, o.seen), out = /** @type {any[]} */ ([]); if (!list.length) return out;
  let s = 0, p = 0; while (s < o.steps && p < 64) { const l = list[p % list.length], room = Math.max(o.bar, Math.ceil(l.length * 2 / o.bar) * o.bar), each = Math.max(1, Math.floor(room / (l.length + 1))); l.forEach((/** @type {any} */ q, /** @type {number} */ i) => { const end = i === l.length - 1; if (s + i * each < o.steps) out.push({ p, s: s + i * each, l: Math.min(end ? room - i * each : each, o.steps - s - i * each), n: from + q.n, rest: q.rest, end }); }); s += room; ++p; } return out; };
P.under = (c, o) => { if (!P.which || !o.scale || o.scale.id !== P.scale) return; const l = P.places(o.scale, { ...o, which: P.which }).map(q => ({ ...q, r: o.rowOf(q.n) })), mid = (/** @type {any} */ q) => q.r * o.rowH + o.rowH / 2;
  c.save(); c.lineJoin = c.lineCap = 'round'; c.strokeStyle = c.fillStyle = '#3a63cc';
  c.globalAlpha = 0.3; c.lineWidth = Math.max(2, o.rowH * 0.18); l.forEach((q, i) => { const m = l[i + 1]; if (!m || m.p !== q.p || q.r < 0 || m.r < 0) return; const X = o.x(m.s); c.beginPath(); c.moveTo(X - Math.min(4, o.sw), mid(q)); c.lineTo(X + Math.min(4, o.sw), mid(m)); c.stroke(); });
  for (const q of l) { if (q.r < 0) continue; const X = o.x(q.s) + 1, W = Math.max(4, q.l * o.sw - 2), H = o.rowH - 4; c.globalAlpha = 0.16; c.beginPath(); c.roundRect(X, q.r * o.rowH + 2, W, H, H / 2); c.fill(); if (q.rest) { c.globalAlpha = 0.5; c.lineWidth = 1.5; c.stroke(); } } // (a place to rest has an outline)
  c.restore(); };
P.pick = (h, scale, draw) => { const l = shapes(scale); if (!l.length) return null; if (P.scale !== scale.id) { P.scale = scale.id; P.which = ''; }
  return h('div', null, h('label', { for: 'n-phrases' }, msg('notes-phrases')), h('select', { id: 'n-phrases', class: 'pl-pick', 'data-k': 'phrases', title: msg('notes-phrases-about', { name: scale.name }), onchange: (/** @type {any} */ e) => { P.which = e.target.value; draw(); } }, h('option', { value: '' }, msg('notes-phrases-none')), h('option', { value: 'all', selected: P.which === 'all' }, msg('notes-phrases-all')), ...l.map((/** @type {any[]} */ q, /** @type {number} */ i) => h('option', { value: String(i + 1), selected: P.which === String(i + 1) }, scale.phrases[i].map((/** @type {number} */ d) => { const n = scale.steps.length; return (scale.names || [])[((d - 1) % n + n) % n] || String(d); }).join(' '))))); };
root.S88TheoryPhrases = P;
})(window);
