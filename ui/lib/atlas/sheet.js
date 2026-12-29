// @ts-check
// A SHEET: what a file says, set for a person to take in (docs/ZUI-KINDS.md). A kind reads a file and gives a sheet; this sets the sheet in the
// room there is, for any renderer, and says it in words for the outline and for search. It is only data: a kind cannot draw, and need not know
// how large the box is or whether there is a page. MIT
/** [name, value, the path of a file it names] @typedef {import('../../../types/sheet.js').Fact} Fact */
/** One thing in a sheet. It has a name, and one of the others
 * facts: single values with their names. table: like things. list: words. text: prose. tree: [how deep, name, note]
 * bars: [name, 0 to 1, what is said of it]; steps: a pattern in time, each row's cells 0 to 1, `group` of them to a beat
 * grid: rows of short words in equal cells. curve: a line through [x, y], each 0 to 1, with what its ends are called
 * notes: [start, pitch, length], in any units. colors: [name, '#rrggbb']
 * @typedef {import('../../../types/sheet.js').Part} Part */
/** @typedef {import('../../../types/sheet.js').Form} Form */
/** @template F @typedef {F extends unknown ? keyof F : never} NamesOf */
/** a part when it is not known yet which form it has @typedef {{ name: string } & { [K in NamesOf<Form>]?: Extract<Form, { [Q in K]: unknown }>[K] }} AnyPart */
/** kind: the name of the kind that read it @typedef {import('../../../types/sheet.js').Sheet & { kind?: string }} Sheet */
/** ink: 'ink' | 'soft' | 'track' | 'accent', or a color
 * @typedef {{ op: 'text' | 'rect', x: number, y: number, w: number, h: number, text: string, size: number, weight: number, ink: string, mono: boolean }} Mark */
/** @typedef {{ marks: Mark[], h: number, left: string[] }} Laid */

import * as Words from './src/draw/words.js';

const HAN = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
const FORMS = ['facts', 'table', 'list', 'text', 'tree', 'bars', 'steps', 'grid', 'curve', 'notes', 'colors'];
const MOST = 400, LONG = 4000;

/** @param {unknown} v @returns {v is string} */
const word = v => typeof v === 'string';
/** @param {unknown} v @returns {v is readonly unknown[]} */
const list = v => Array.isArray(v);
/** @param {unknown} v @returns {v is { readonly [key: string]: unknown }} */
const named = v => typeof v === 'object' && v !== null;
const share = (/** @type {unknown} */ v) => typeof v === 'number' && v >= 0 && v <= 1;
/** lists with something in them, each of which is right @param {unknown} v @param {(q: readonly unknown[]) => boolean} right */
const each = (v, right) => list(v) && v.length > 0 && v.every(q => list(q) && right(q));
const isFact = (/** @type {readonly unknown[]} */ f) => word(f[0]) && !!f[0] && word(f[1]) && (f[2] === undefined || word(f[2]));
/** whether what is in a part is of the form that it says @param {string | undefined} form @param {unknown} v @returns {boolean} */
function fitsForm(form, v) {
  switch (form) {
    case 'text': return word(v) && !!v;
    case 'table': { const { names, rows } = named(v) ? v : {}; return list(names) && names.length > 0 && names.every(word) && each(rows, r => r.length === names.length && r.every(word)); }
    case 'steps': {
      const { group, rows } = named(v) ? v : {}, first = list(rows) && list(rows[0]) ? rows[0][1] : null;
      return typeof group === 'number' && group > 0 && list(first) && each(rows, r => word(r[0]) && list(r[1]) && r[1].length > 0 && r[1].length === first.length && r[1].every(share));
    }
    case 'curve': { const { from, to, points } = named(v) ? v : {}; return word(from) && word(to) && list(points) && points.length > 1 && each(points, q => share(q[0]) && share(q[1])); }
    case 'facts': return each(v, isFact);
    case 'list': return list(v) && v.length > 0 && v.every(word);
    case 'tree': return each(v, q => typeof q[0] === 'number' && q[0] >= 0 && word(q[1]) && (q[2] === undefined || word(q[2])));
    case 'bars': return each(v, q => word(q[0]) && share(q[1]) && word(q[2]));
    case 'grid': return each(v, q => word(q[0]) && list(q[1]) && q[1].length > 0 && q[1].every(word));
    case 'notes': return each(v, q => q.length >= 3 && q.every(Number.isFinite) && Number(q[2]) >= 0);
    default: return each(v, q => word(q[0]) && word(q[1]) && /^#[0-9a-f]{6}$/i.test(q[1]));
  }
}
/** What is wrong with a sheet, or '' when it can be set. Kinds are written by many hands @param {unknown} s @returns {string} */
function wrong(s) {
  const { name, about, facts, parts } = named(s) ? s : {};
  if (!word(name) || !name) return 'it has no name';
  if (about !== undefined && !word(about)) return 'about is not words';
  if (facts !== undefined && !(list(facts) && facts.every(f => list(f) && isFact(f)))) return 'facts are not names and values';
  if (!list(parts)) return 'it has no parts';
  if (!parts.length && !(facts && facts.length) && !about) return 'nothing is in it';
  for (const q of parts) {
    const p = named(q) ? q : {}, called = p['name'];
    if (!word(called) || !called) return 'a part has no name';
    const has = FORMS.filter(f => p[f] !== undefined), f = has[0];
    if (has.length !== 1) return called + ' has ' + (has.length ? 'more than one form' : 'nothing in it');
    if (!fitsForm(f, f && p[f])) return called + ': its ' + f + ' cannot be read';
  }
  return '';
}

/** No file is so long that a sheet of it is: the first of each, and how many more there are @param {Sheet} s @returns {Sheet} */
function short(s) {
  // ("Rules 6 rules" says it twice)
  const once = (/** @type {Fact} */ f) => {
    const [name, value, ...go] = f, [, n, unit] = /^([\d.,]+) (\w+)$/.exec(value) || [], stem = (/** @type {string} */ w) => w.toLowerCase().replace(/s$/, '').replace(/(ie|y|e)$/, '');
    return n && unit && name.split(' ').some(w => stem(w) === stem(unit)) ? /** @type {Fact} */ ([name, n, ...go]) : f;
  };
  if (s.facts) s = { ...s, facts: s.facts.map(once) };
  const cut = (/** @type {string} */ t) => t.length > LONG ? t.slice(0, LONG) + '\u2026' : t;
  return { ...s, ...(s.about ? { about: cut(s.about) } : {}), parts: s.parts.map(part => {
    /** @type {AnyPart} */ const p = part;
    const more = (/** @type {number} */ n) => n > MOST ? `${p.name} (first ${MOST} of ${n})` : p.name;
    if (p.table) return { name: more(p.table.rows.length), table: { ...p.table, rows: p.table.rows.slice(0, MOST).map(r => r.map(cut)) } };
    if (p.text) return { name: p.name, text: cut(p.text) };
    for (const f of /** @type {const} */ (['facts', 'list', 'tree', 'bars', 'grid', 'colors'])) { const l = p[f]; if (l && l.length > MOST) return /** @type {Part} */ ({ name: more(l.length), [f]: l.slice(0, MOST) }); }
    return p.notes && p.notes.length > 4000 ? { name: p.name, notes: p.notes.slice(0, 4000) } : part;
  }) };
}

/** All that is in a sheet, in words @param {Sheet} s @returns {string[]} */
function words(s) {
  const out = [s.name];
  if (s.about) out.push(s.about);
  for (const f of s.facts || []) out.push(f[0] + ': ' + f[1]);
  for (const p of /** @type {readonly AnyPart[]} */ (s.parts)) {
    out.push(p.name);
    if (p.facts) for (const f of p.facts) out.push('  ' + f[0] + ': ' + f[1]);
    if (p.text) out.push('  ' + p.text);
    if (p.list) for (const l of p.list) out.push('  ' + l);
    if (p.tree) for (const [d, n, w] of p.tree) out.push('  '.repeat(d + 1) + n + (w ? ', ' + w : ''));
    if (p.table) { out.push('  ' + p.table.names.join(' | ')); for (const r of p.table.rows) out.push('  ' + r.join(' | ')); }
    if (p.bars) for (const b of p.bars) out.push('  ' + b[0] + ': ' + b[2]);
    if (p.grid) for (const g of p.grid) out.push('  ' + g[0] + ': ' + g[1].join(' '));
    if (p.colors) for (const c of p.colors) out.push('  ' + c[0] + ': ' + c[1]);
    if (p.steps) for (const [n, l] of p.steps.rows) out.push('  ' + n + ': ' + (l.flatMap((v, i) => v ? [i + 1] : []).join(', ') || 'none'));
    if (p.curve) out.push('  from ' + p.curve.from + ' to ' + p.curve.to);
    if (p.notes) out.push('  ' + p.notes.length + (p.notes.length === 1 ? ' note' : ' notes'));
  }
  return out;
}

const GAP = 18, WIDE = 205, NAME = 700, WORD = 500;
/** Sets a sheet in w by h, at the largest size where all of it is there, or at the smallest, and then `left` names the parts that did not go in.
 * wide: how long a text is at size 1. sizes: those it may be read at, the largest first
 * @param {Sheet} s @param {number} w @param {number} h @param {(text: string, weight: number) => number} wide @param {number[]} [sizes] @returns {Laid} */
function lay(s, w, h, wide, sizes = [15, 13, 12]) {
  /** @type {Laid} */ let q = { marks: [], h: 0, left: [] };
  for (const z of sizes) { q = set(s, w, h, wide, z); if (!q.left.length) break; }
  return q;
}
/** @param {Sheet} s @param {number} w @param {number} h @param {(text: string, weight: number) => number} wide @param {number} z @returns {Laid} */
function set(s, w, h, wide, z) {
  /** @type {Laid} */ const out = { marks: [], h: 0, left: [] }, LH = z * 1.4;
  const fit = (/** @type {string} */ t, /** @type {number} */ most, weight = WORD, size = z) =>
    Words.cut(t, q => wide(q, weight) * size, most);
  const wrap = (/** @type {string} */ t, /** @type {number} */ most, /** @type {number} */ rows, weight = WORD) => {
    // (Chinese and Japanese have no spaces to break at)
    if (!Words.plain(t) && HAN.test(t)) return Words.lines(t, q => wide(q, weight) * z, most, rows);
    /** @type {string[]} */ const l = [];
    let line = '';
    for (const x of t.split(/\s+/)) {
      const next = line ? line + ' ' + x : x;
      if (line && wide(next, weight) * z > most) { l.push(line); line = x; if (l.length === rows) { l[rows - 1] = fit(l.at(-1) + ' ' + x + '\u2026\u2026\u2026', most, weight).replace(/\u2026+$/, '\u2026'); return l; } } else line = next;
    }
    if (line) l.push(fit(line, most, weight));
    return l;
  };
  /** @typedef {{ h: number, marks: Mark[] }} Block */
  const make = () => {
    /** @type {Block} */ const b = { h: 0, marks: [] };
    const text = (/** @type {string} */ t, /** @type {number} */ x, /** @type {number} */ y, ink = 'ink', weight = WORD, size = z) => { if (t) b.marks.push({ op: 'text', x, y: y + (size === z ? LH : size * 1.4) * 0.72, w: wide(t, weight) * size, h: size, text: t, size, weight, ink, mono: false }); };
    const rect = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ rw, /** @type {number} */ rh, /** @type {string} */ ink) => { if (rw > 0 && rh > 0) b.marks.push({ op: 'rect', x, y, w: rw, h: rh, text: '', size: 0, weight: 0, ink, mono: false }); };
    return { b, text, rect };
  };
  const keysOf = (/** @type {string[]} */ l, /** @type {number} */ most) => Math.min(most * 0.42, Math.max(...l.map(k => wide(k, WORD) * z)));
  /** @param {AnyPart} p @param {number} cw @returns {Block} */
  function block(p, cw) {
    const { b, text, rect } = make();
    text(fit(p.name, cw, NAME), 0, 0, 'ink', NAME);
    let y = LH * 1.15;
    if (p.facts) {
      const k = keysOf(p.facts.map(f => f[0]), cw), at = k + z * 0.8;
      for (const [n, v] of p.facts) { text(fit(n, k + 1), 0, y, 'soft'); for (const l of wrap(v, cw - at, 3)) { text(l, at, y); y += LH; } if (!v) y += LH; }
    } else if (p.text) for (const l of p.text.split('\n').flatMap(t => t.trim() ? wrap(t, cw, 12) : [])) { text(l, 0, y); y += LH; }
    else if (p.list) {
      const most = Math.max(...p.list.map(t => wide(t, WORD) * z)) + z, n = Math.max(1, Math.min(p.list.length, Math.floor((cw + z) / most))), rows = Math.ceil(p.list.length / n);
      p.list.forEach((t, i) => text(fit(t, n > 1 ? most : cw), Math.floor(i / rows) * (cw + z) / n, y + (i % rows) * LH));
      y += rows * LH;
    } else if (p.tree) for (const [d, n, note] of p.tree) {
      const x = Math.min(d, 8) * z, t = fit(n, cw - x, d ? WORD : 600);
      text(t, x, y, 'ink', d ? WORD : 600);
      if (note) { const a = x + (wide(t, d ? WORD : 600) + 0.6) * z; if (cw - a > z * 3) text(fit(note, cw - a), a, y, 'soft'); }
      y += LH;
    } else if (p.bars) {
      const k = keysOf(p.bars.map(q => q[0]), cw), v = Math.min(cw * 0.3, Math.max(...p.bars.map(q => wide(q[2], WORD) * z))), at = k + z * 0.8, long = cw - at - v - z * 0.8;
      for (const [n, a, said] of p.bars) {
        text(fit(n, k + 1), 0, y, 'soft');
        if (long > z * 2) { rect(at, y + LH * 0.5 - 2, long, 4, 'track'); rect(at, y + LH * 0.5 - 2, Math.max(a ? 2 : 0, long * a), 4, 'accent'); }
        text(fit(said, v + 1), cw - Math.min(v, wide(said, WORD) * z), y);
        y += LH;
      }
    } else if (p.steps) {
      const { rows, group } = p.steps, k = keysOf(rows.map(r => r[0]), cw), at = k + z * 0.8, n = /** @type {(typeof rows)[number]} */ (rows[0])[1].length, beats = Math.ceil(n / group), sw = (cw - at - (beats - 1) * 4) / n;
      for (const [name, l] of rows) {
        text(fit(name, k + 1), 0, y, 'soft');
        l.forEach((v, i) => { const x = at + i * sw + Math.floor(i / group) * 4, cell = Math.max(1, sw - 2), full = LH * 0.62; rect(x, y + LH * 0.2, cell, full, 'track'); if (v) rect(x, y + LH * 0.2 + full * (1 - Math.max(0.3, v)), cell, full * Math.max(0.3, v), 'accent'); });
        y += LH;
      }
    } else if (p.grid) {
      const names = p.grid.map(g => g[0]), k = names.some(Boolean) ? keysOf(names, cw) + z * 0.8 : 0, room = cw - k, need = Math.max(...p.grid.flatMap(g => g[1].map(t => wide(t, 600) * z))) + z * 0.9;
      const across = Math.max(1, Math.floor(room / need)), n = across >= 8 ? 8 : across >= 4 ? 4 : Math.min(across, 2), cell = Math.min(room / n, need * 1.8);
      for (const [name, l] of p.grid) {
        text(fit(name, k), 0, y + 1, 'soft');
        l.forEach((t, i) => { const x = k + (i % n) * cell, at = y + Math.floor(i / n) * LH * 1.15; rect(x, at, cell - 2, LH * 1.05, 'track'); const q = fit(t, cell - 6, 600); text(q, x + (cell - 2 - wide(q, 600) * z) / 2, at + LH * 0.02, 'ink', 600); });
        y += Math.ceil(l.length / n) * LH * 1.15 + 4;
      }
    } else if (p.table) {
      const { names, rows, right = [] } = p.table, cell = (/** @type {readonly string[]} */ r, /** @type {number} */ i) => /** @type {string} */ (r[i]), num = (/** @type {readonly number[]} */ l, /** @type {number} */ i) => /** @type {number} */ (l[i]);
      const need = names.map((n, i) => Math.max(wide(n, WORD), ...rows.map(r => wide(cell(r, i), WORD))) * z), gap = z;
      let n = names.length;
      while (n > 1 && (n - 1) * (z * 4 + gap) + z * 4 > cw) --n;
      let room = cw - gap * (n - 1), over = need.slice(0, n), sum = over.reduce((a, c) => a + c, 0);
      // (the widest give way first)
      while (sum > room + 0.5) { const m = Math.max(...over), wideOnes = over.filter(c => c > m - 0.5).length, next = Math.max(z * 3, ...over.filter(c => c <= m - 0.5)), to = Math.max(next, m - (sum - room) / wideOnes); if (to >= m) break; over = over.map(c => c > m - 0.5 ? to : c); sum = over.reduce((a, c) => a + c, 0); }
      const xs = over.map((_, i) => over.slice(0, i).reduce((a, c) => a + c + gap, 0));
      const row = (/** @type {readonly string[]} */ r, /** @type {string} */ ink) => { for (let i = 0; i < n; ++i) { const t = fit(cell(r, i), num(over, i) + 1); text(t, right[i] ? num(xs, i) + num(over, i) - wide(t, WORD) * z : num(xs, i), y, ink); } y += LH; };
      row(names, 'soft');
      rect(0, y - 1, Math.min(cw, num(xs, n - 1) + num(over, n - 1)), 1, 'soft');
      y += 2;
      for (const r of rows) row(r, 'ink');
    } else if (p.curve) {
      const { points, from, to } = p.curve, high = z * 5, n = Math.min(120, Math.floor(cw / 3));
      rect(0, y, cw, high, 'track');
      for (let i = 0; i < n; ++i) {
        const x = i / (n - 1), k = Math.max(1, points.findIndex(q => q[0] >= x)), [x0, y0] = /** @type {(typeof points)[number]} */ (points[k - 1]), [x1, y1] = /** @type {(typeof points)[number]} */ (points[k]);
        const v = x1 > x0 ? y0 + (y1 - y0) * Math.min(1, Math.max(0, (x - x0) / (x1 - x0))) : y1;
        rect(i * cw / n, y + high * (1 - v), cw / n, Math.max(1, high * v), 'accent');
      }
      y += high;
      text(fit(from, cw / 2), 0, y, 'soft');
      const t = fit(to, cw / 2);
      text(t, cw - wide(t, WORD) * z, y, 'soft');
      y += LH;
    } else if (p.notes) {
      const l = p.notes, a = Math.min(...l.map(n => n[0])), e = Math.max(...l.map(n => n[0] + n[2])), lo = Math.min(...l.map(n => n[1])), up = Math.max(...l.map(n => n[1])), high = Math.min(z * 9, Math.max(z * 3, (up - lo + 1) * 4)), one = high / (up - lo + 1);
      rect(0, y, cw, high, 'track');
      for (const [t, m, d] of l.slice(0, 1200)) rect((t - a) / (e - a || 1) * cw, y + (up - m) * one, Math.max(1.5, d / (e - a || 1) * cw - 0.5), Math.max(1.5, one), 'accent');
      y += high + 4;
    } else if (p.colors) {
      const most = Math.max(...p.colors.map(c => (wide(c[0], WORD) + wide(c[1], WORD) + 3.4) * z)), n = Math.max(1, Math.floor((cw + z) / most));
      p.colors.forEach(([name, c], i) => { const x = (i % n) * (cw + z) / n, at = y + Math.floor(i / n) * LH * 1.1, room = (cw + z) / n - z; rect(x, at + 1, z * 1.4, LH * 0.9, 'soft'); rect(x + 1, at + 2, z * 1.4 - 2, LH * 0.9 - 2, c); const a = fit(name, Math.max(0, room - z * 6)); text(a, x + z * 1.9, at); text(fit(c, room - z * 2.4 - wide(a, WORD) * z), x + (2.4 + wide(a, WORD)) * z, at, 'soft'); });
      y += Math.ceil(p.colors.length / n) * LH * 1.1;
    }
    b.h = y;
    return b;
  }
  const put = (/** @type {Block} */ b, /** @type {number} */ x, /** @type {number} */ y, until = Infinity) => { for (const m of b.marks) if (m.op === 'text' ? m.y + y + LH * 0.28 <= until + 0.5 : m.y + y + m.h <= until + 0.5) out.marks.push({ ...m, x: m.x + x, y: m.y + y }); };

  // ---- what it is, and its few facts, over all the columns
  const top = make();
  let y = 0;
  const big = z + 5;
  if (s.name && big * 1.4 <= h) { top.text(fit(s.name, w, NAME, big), 0, 0, 'ink', NAME, big); y = big * 1.5; }
  if (s.about) for (const l of wrap(s.about, Math.min(w, z * 44), Math.max(1, Math.min(4, Math.floor((h - y) / LH * 0.4))))) { if (y + LH > h) break; top.text(l, 0, y, 'soft'); y += LH; }
  const facts = s.facts || [];
  let x = 0;
  if (facts.length && y + LH <= h) {
    y += s.about ? 4 : 0;
    for (const [n, v] of facts) {
      const a = wide(n, WORD) * z, t = fit(v, Math.max(z * 2, w - a - z * 0.5), 600), all = a + z * 0.4 + wide(t, 600) * z;
      if (x && x + all > w) { x = 0; if (y + 2 * LH > h) { out.left.push('Facts'); break; } y += LH; }
      top.text(fit(n, w), x, y, 'soft');
      top.text(t, x + a + z * 0.4, y, 'ink', 600);
      x += all + z * 1.6;
    }
    y += LH;
  }
  put(top.b, 0, 0);
  if (!s.parts.length) { out.h = y; return out; }
  y += z * 0.6;
  // ---- the parts, in columns that are read down and then across, in their order
  const n = Math.max(1, Math.min(s.parts.length, Math.floor((w + GAP) / (WIDE * z / 13 + GAP)))), cw = (w - GAP * (n - 1)) / n, blocks = s.parts.map(p => block(p, cw)), apart = z;
  const room = h - y;
  /** @param {number} most how many columns it takes when none is longer than this */
  const takes = most => { let c = 1, at = 0; for (const b of blocks) { if (at && at + b.h > most) { ++c; at = 0; } at += b.h + apart; } return c; };
  let lo = Math.max(...blocks.map(b => b.h)), up = blocks.reduce((a, b) => a + b.h + apart, 0);
  for (let i = 0; i < 12; ++i) { const m = (lo + up) / 2; if (takes(m) <= n) up = m; else lo = m; }
  const long = Math.min(up + 0.5, room), full = up > room + 1;
  let c = 0, at = 0, deepest = 0;
  for (const [i, b] of blocks.entries()) {
    if (at && at + b.h > long) {
      if (c < n - 1) { ++c; at = 0; }
    }
    if (at + b.h > room + 0.5) {
      // (the start of what is longer than a column, when there is room for some of it)
      if (room - at >= LH * 3.5) { put(b, c * (cw + GAP), y + at, y + room - LH); const t = make(); t.text('more', 0, 0, 'soft'); put(t.b, c * (cw + GAP), y + room - LH); deepest = room; }
      out.left.push(/** @type {Part} */ (s.parts[i]).name);
      if (c < n - 1) { ++c; at = 0; continue; }
      out.left.push(...s.parts.slice(i + 1).map(p => p.name));
      break;
    }
    put(b, c * (cw + GAP), y + at);
    at += b.h + apart;
    deepest = Math.max(deepest, at - apart);
  }
  out.h = full ? h : y + deepest;
  return out;
}

export { lay, words, wrong, short, FORMS };
