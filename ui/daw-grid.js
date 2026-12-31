// THE EDITOR'S GRID (docs/DAW.md, "The editor's grid"): the one way anything is laid out under the song. A tab says which modules it
// has; this says where they go. Everything stands on one square grid (docs/GRID.md): a line is one cell high and six wide, and
// a module is as wide as the lines it holds. A module shows three columns of controls at most, and with More every setting it has, beside them. Room
// that is left goes to what is drawn: a curve, an instrument, the pads. On a phone modules take the width and go down the page.
// Defines window.S88DawGrid: a function of the page's helpers (g).
(function () {
'use strict';
const msg = window.S88L10n.t;
const { h, icon } = window.S88Plain, GAP = 12, HEAD = 42, PADX = 12, PADY = 12, BESIDE = 12, MOST = 4, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** how many cells a control takes, across and down, in R rows */
const size = (e, R) => e.matches('.rg-pile, .rg-ups, .g-wide') ? [e.across, Math.min(e.down, R)]  : e.matches('.pc-pad') ? [2, Math.min(2, R)] : e.matches('.g-cube') ? [3, R] : e.querySelector('.sw') ? [1, 1] : [2, 1];
/** each control's place in N columns, along the rows: [[column, row, across, down]], or null when they need more than R rows. deep: no limit */
function place(list, n, R, deep) {
  const full = new Set(), out = [], key = (c, r) => c + ',' + r; let rows = 0;
  for (const e of list) { let [w, d] = size(e, R), got = null; if (!deep && (w > n || d > R)) return null; w = Math.min(w, n);
    for (let r = 0; r < (deep ? 99 : R - d + 1) && !got; ++r) for (let c = 0; c + w <= n && !got; ++c) { let ok = true; for (let x = 0; x < w && ok; ++x) for (let y = 0; y < d && ok; ++y) if (full.has(key(c + x, r + y))) ok = false; if (ok) got = [c, r]; }
    if (!got) return null; for (let x = 0; x < w; ++x) for (let y = 0; y < d; ++y) full.add(key(got[0] + x, got[1] + y)); out.push([...got, w, d]); rows = Math.max(rows, got[1] + d); }
  return Object.assign(out, { rows });
}
/** on a phone two lines stand side by side, a shape has a row to itself, and so have a line
 *  that is left over before one and a name and number too long for half of it. How many rows */
const across = lines => {
  let rows = 0, left = null;
  for (const q of lines) {
    const whole = !!q.rise || q.matches('.lfo-to') || (q.matches('.rg') && q.says().length > 16);
    if (whole && left) left.classList.add('whole');
    q.classList.toggle('whole', whole);
    if (whole || !left) rows += q.units || 1;
    left = whole || left ? null : q;
  }
  if (left) left.classList.add('whole');
  return rows;
};
/** EVERYTHING IS A LINE (docs/GRID.md): a number, a switch, a choice, a word to type and a button are one height, and pile up in columns
 *  two cells wide, down and then across, in the order they came. What stands: three to six of one kind, to be compared side by side; a
 *  pair, or a crowd on a phone, lies down with the rest. tall: how many lines a column holds. first: what stands goes before the lines */
const isLine = e => e.matches('.rg, .rg-strip, .fld, label, .pl-b, .lfo-to') && !e.querySelector('.pc-cube');
const pile = (list, /** @type {number} */ tall, /** @type {boolean} */ phone, /** @type {number} */ line) => {
  if (list.some(e => e.matches('.rg-pile, .rg-ups'))) return list;
  let ups = list.filter(e => e.matches('.rg.up:not(.many)')); const many = list.filter(e => e.matches('.rg.many')), out = [];
  if (ups.length < 3 || ups.length > 6 || tall < 4) { ups.forEach(e => e.stand(false)); ups = []; }
  for (const set of [ups, many]) if (set.length) {
    const e = h('div', { class: 'rg-ups' }, set), each = set === many ? 5.5 : 7;
    e.across = phone ? 4 : Math.max(1, Math.ceil(set.length * each / 21)); e.down = phone ? 2 * Math.ceil(set.length * each * line / (7 * 320)) : 99; out.push(e);
  }
  // (a curve is a picture too: it has the height of the card)
  const wide = phone ? [] : list.filter(e => e.wide); for (const e of wide) { e.classList.add('g-wide'); e.rise(tall); e.across = 3; e.down = 99; out.push(e); }
  const lines = list.filter(e => isLine(e) && !ups.includes(e) && !many.includes(e) && !wide.includes(e));
  if (lines.length) {
    // (a shape with a height of its own, such as a filter, keeps it)
    const down = lines.map(q => q.units || 1);
    // Count the gaps at column breaks before giving spare rows to the flexible shapes.
    const needs = r => { let n = 1, at = 0; for (const d of down) { if (at + d > r) { n++; at = 0; } at += d; } return n; };
    const beside = phone ? 2 : needs(tall);
    // (an envelope grows from the two lines that it has at least)
    const shaped = lines.flatMap((q, i) => q.rise && (!q.units || q.grows) ? [i] : []);
    if (shaped.length) {
      let rise = phone ? 1 : Math.min(4, tall);
      while (true) {
        for (const i of shaped) down[i] = Math.max(lines[i].units || 1, rise);
        if (rise === 1 || needs(tall) <= beside) break;
        --rise;
      }
      for (const i of shaped) lines[i].rise(down[i]);
    }
    let rows = phone ? across(lines) : Math.max(...down, Math.ceil(down.reduce((a, b) => a + b, 0) / beside));
    while (!phone && rows < tall && needs(rows) > beside) rows++;
    const e = h('div', { class: 'rg-pile' + (phone ? ' slim' : ''), style: { '--rows': rows } }, lines);
    // (on a phone a name has the room that its choice leaves)
    if (phone) for (const q of lines) { const pick = q.querySelector?.(':scope > .pl-pick'); if (pick) q.style.setProperty('--word', String(pick.selectedOptions[0]?.text.length || 3)); }
    e.across = phone ? 4 : 2 * beside; e.down = phone ? 99 : 99; e.rows = rows; out.push(e);
  }
  return [...out, ...list.filter(q => !isLine(q))];
};
/** the fewest columns that hold them */
const columns = (list, R) => { let n = list.length ? 1 : 0; while (n && n < 60 && !place(list, n, R)) n++; return n; };

window.S88DawGrid = g => {
const { U, paint } = g, open = id => U.open.has(id);
const flip = id => { if (U.open.has(id)) U.open.delete(id); else U.open.add(id); paint(); }, shapes = (list, id) => window.S88Controls.gather(list, id, U.open, flip);
/** settings as window.S88Controls.modules makes them, as sections: [{name, list}]. have: what is shown already, and is not shown again */
const parts = (groups, have = []) => { const had = new Set(have.filter(Boolean).flatMap(e => [e, ...e.querySelectorAll('[data-k]')]).map(e => e.dataset.k).filter(Boolean)), out = [];
  for (const q of groups.flat().filter(Boolean)) for (const m of q.matches('.pc-mod') ? [q] : q.querySelectorAll('.pc-mod')) { let l = [...m.querySelector('.kn').children].filter(e => !had.has(e.dataset.k || (e.querySelector('[data-k]') || { dataset: {} }).dataset.k)); if (!l.length) continue;
    l.forEach(e => { if (e.querySelector && e.querySelector('.pc-cube')) { e.classList.add('g-cube'); e.removeAttribute('style'); } });
    const t = m.querySelector('h4'), n = t ? t.textContent : '', up = q !== m && q.querySelector('h3') ? q.querySelector('h3').textContent : ''; out.push({ name: n, of: up, list: l }); }
  return out; };
/** the button every module with more to show has, in the same place in each */
const moreButton = (id, of) => h('button', { type: 'button', class: 'pl-b pl-q g-more', 'data-k': 'open' + id, 'aria-expanded': String(open(id)), 'aria-label': open(id) ? msg('grid-less-of', { name: of }) : msg('grid-more-of', { name: of }), onclick: () => { if (open(id)) U.open.delete(id); else { U.open.add(id); requestAnimationFrame(() => requestAnimationFrame(() => { const e = document.querySelector(`[data-card="${CSS.escape(id)}"]`), b = e && e.parentElement; if (!b) return; const r = e.getBoundingClientRect(), q = b.getBoundingClientRect(); if (r.right > q.right - 20) b.scrollLeft += Math.min(r.left - q.left - 20, r.right - q.right + 20); })); } paint(); } }, open(id) ? msg('grid-less') : msg('app-more'), icon(open(id) ? 'back1' : 'fwd', 12));

/** px: a thing of its own, so wide whatever the columns are (a joint between two devices). */
/** lay modules out in BODY. A module: {id, name, title (in place of the name, an element), icon, acts, actsW, off, cls, attrs, sections, last}, or {el, w} for a
 *  thing with no card of its own. A section: {name, list, body: element or (width, height, tall) => element, w: [least, wanted, most], fits: on a phone, as tall as what is in it}. The first
 *  is always shown. more: a function that gives the rest, asked for when it is open. last: how many of the first's controls, from the end, are always shown. extra: controls for the
 *  first where it has cells to spare. most: columns of controls when closed. all: there is nothing to open, every section stands there */
/** what says that a body has more at its sides, as it was laid out last */
const edges = new WeakMap();
/** At a desk the modules stand in rows, each as wide as the window, and the page goes down: nothing in it scrolls by itself. On a phone
 *  they go under each other. stack: as on a phone, however wide it is */
function lay(body, mods, { stack = false } = {}) {
  mods = mods.filter(Boolean); const st = getComputedStyle(body), W = body.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight), all0 = body.clientHeight - parseFloat(st.paddingTop) - parseFloat(st.paddingBottom); if (!(W >= 40)) return; /* (nor is what is off the page, which has no width at all) */
  const { mod: IN, cell: LINE } = window.S88Plain.grid(st), CELL = 3 * LINE;
  const phone = stack || W < 640, rows = !phone, 
    // (one thing that is drawn has the whole screen; settings alone are as high as they are elsewhere)
    H = !rows ? all0 : mods.length === 1 && (mods[0].el || mods[0].sections[0].body) ? Math.max(all0, 330) : clamp((all0 - GAP) / 2, 330, 384), pitch = phone ? (W + GAP) / 4 : CELL, room = H - HEAD - 2 * PADY, R = phone ? 2 : clamp(Math.floor(room / (2 * LINE)), 2, 5), px = u => u * pitch - (phone ? GAP : IN);
  const tall = Math.max(3, Math.floor((room + IN) / LINE));
  const all = mods.map(m => { if (m.el) return { m, w: m.w, cur: 0, shown: [] };
    const is = m.all || open(m.id), first = m.sections[0], own = shapes((first.list || []).filter(Boolean).concat((first.list || []).some(e => e && e.matches('.rg')) ? (m.extra || []).filter(Boolean) : []), m.id), list = pile(own, tall, phone, LINE), whole = own, most = m.most || MOST; let show = list, cut = false;
    if (!is && whole.length && columns(list, R) > most) {
      const keep = m.last ? whole.slice(-m.last) : [], rest = m.last ? whole.slice(0, -m.last) : whole, some = n => pile(rest.slice(0, n).concat(keep), tall, phone, LINE);
      let n = rest.length; while (n > 1 && columns(some(n), R) > most) n--; show = some(n); cut = true; }
    const more = is && m.more ? m.more(list) : [], shown = [{ ...first, list: show }, ...(is ? m.sections.slice(1).concat(more) : [])].map((s, i) => { const l = i ? pile(shapes((s.list || []).filter(Boolean), m.id + i), tall, phone, LINE) : (s.list || []).filter(Boolean), cols = columns(l, R), b = s.body ? (typeof s.w === 'function' ? s.w(room, tall) : s.w) || [2, 2, 2] : [0, 0, 0]; const text = i ? (s.name || '').length * 7.6 + 14 : (m.name || '').length * 8.4 + (m.icon ? 28 : 0) + (m.actsW || 0) + 2 * PADX + (cut || is || m.more || m.sections.length > 1 ? 58 : 0), least = Math.max(1, Math.ceil((text - 2 * PADX + IN) / pitch)); return { s, l, b, cols: b[0] ? cols : Math.max(cols, Math.min(least, 4)), over: b[0] ? Math.max(0, least - cols - b[0]) : 0 }; });
    return { m, is, shown, can: !m.all && (cut || is || !!m.more || m.sections.length > 1) }; });
  // what is drawn starts at its least and is given the room there is, a column at a time, to the one that has least of what it wants
  const flex = all.flatMap(a => a.m.el ? [Object.assign(a, { b: a.w })] : a.shown.filter(s => s.b[0])); flex.forEach(f => { f.cur = f.b[0] + (f.over || 0); });
  const units = a => a.m.el ? a.cur : a.shown.reduce((n, s) => n + s.cols + (s.b[0] ? s.cur : 0), 0);
  // (how wide things are: whole cells, and the margins round them. add: what a picture was given of the width that is left over)
  const drawn = f => px(f.cur) + (f.add || 0), part = s => 2 * PADX + (s.b[0] ? drawn(s) + (s.cols ? BESIDE : 0) : 0) + (s.cols ? px(s.cols) : 0);
  const broad = a => a.m.px || (a.m.el ? drawn(a) : a.shown.reduce((n, s) => n + part(s), 0)), sum = l => l.reduce((n, a) => n + broad(a) + GAP, -GAP);
  const pictures = l => l.flatMap(a => a.m.el ? (a.m.px || a.m.fixed ? [] : [a]) : a.shown.filter(s => s.b[0]));
  const wanted = a => broad(a) + pictures([a]).reduce((n, f) => n + Math.max(0, f.b[1] - f.cur) * CELL, GAP);
  // (a card that may stand under another does so where that one is settings alone, beside something higher: it fills the column)
  const host = rows && all.length > 2 && !all[0].m.el && !all[0].shown.some((/** @type {{ b: number[] }} */ s) => s.b[0]) && all.some((/** @type {{ m: { under?: boolean } }} */ a) => a.m.under) ? all[0] : null, hung = (/** @type {{ m: { under?: boolean } }} */ a) => !!host && a !== host && !!a.m.under;
  const lines = rows ? all.filter(a => !hung(a)).reduce((l, a) => { const last = l.at(-1); if (last && !last.some(q => q.m.whole) && !a.m.whole && last.reduce((n, q) => n + wanted(q), -GAP) + wanted(a) <= W) last.push(a); else l.push([a]); return l; }, []) : [all];
  if (!phone) for (const row of lines) {
    const pics = pictures(row), least = to => pics.filter(f => f.cur < f.b[to]).sort((a, b) => a.cur / a.b[1] - b.cur / b.b[1])[0];
    if (sum(row) > W) pics.forEach(f => { f.cur = Math.max(f.cur, f.b[1]); });
    for (let f; sum(row) + CELL <= W && (f = least(1) || least(2));) f.cur++;
    const left = W - sum(row); if (left > 0) pics.forEach(f => { f.add = Math.min(CELL, left / pics.length); });
  }
  // cells that are left in a module's first section take its extras, while they add no row
  if (!phone) for (const a of all) if (!a.is) for (const e of (a.m.extra || []).filter(e => e && !e.matches('.rg'))) { const s = a.shown[0], l = s.l.concat(e); if (e && !s.b[0] && place(l, s.cols, R)) s.l = l; }
  body.classList.add('grid-lay'); body.classList.toggle('phone', phone); body.classList.toggle('rows', rows); if (rows) body.style.setProperty('--g-h', H + 'px'); body.style.setProperty('--g-r', R); body.style.gridTemplateColumns = phone ? 'repeat(4, minmax(0, 1fr))' : rows ? '' : all.map((/** @type {{ m: object }} */ a) => broad(a).toFixed(1) + 'px').join(' ');
  body.dataset.cols = String(phone ? 4 : Math.floor(W / CELL)); body.dataset.rows = String(R);
  const cells = (l, n) => {
    // (lines and what stands go under each other on a phone, each as high as it is)
    if (phone && l.every(e => e.matches('.rg-pile, .rg-ups'))) return h('div', { class: 'g-cells', style: { 'row-gap': 'var(--mod)' } }, l);
    const at = place(l, Math.max(1, n), R, phone) || place(l, Math.max(1, n), R, true);
    return h('div', { class: 'g-cells', style: { 'column-gap': phone ? '' : IN + 'px', 'grid-template-columns': `repeat(${Math.max(1, n)}, minmax(0, 1fr))`, 'grid-template-rows': phone ? `repeat(${at.rows}, ${2 * LINE - IN}px)` : `repeat(${Math.max(R, at.rows)}, minmax(0, 1fr))` } }, l.map((e, i) => {
      const [c, r, w, d] = at[i], alone = l.length === 1 && e.matches('.rg-pile, .rg-ups'); e.style.gridArea = alone ? '1 / 1 / -1 / -1' : `${r + 1} / ${c + 1} / span ${d} / span ${w}`; return e; }));
  };
  const draw = (b, w, ht) => typeof b === 'function' ? b(Math.max(40, w), Math.max(40, ht), tall) : b;
  /** @type {[HTMLElement, number][]} */
  const put = [];
  for (const a of all) { const { m } = a; let n = Math.max(1, units(a));
    if (phone) n = m.el ? (m.w[0] < 3 && !m.fixed ? 2 : 4) : (a.is || a.shown.some(s => s.b[0] > 2)) ? 4 : clamp(a.shown.reduce((k, s) => k + s.cols + s.b[0], 0), 2, 4);
    if (m.el) { const e = draw(m.el, phone ? px(n) : broad(a), phone ? 190 : H); e.classList.add('g-el'); if (m.tall) e.classList.add('g-tall'); if (rows) e.style.flex = `0 0 ${broad(a).toFixed(1)}px`; put.push([e, n]); continue; }
    const acts = [a.can && moreButton(m.id, m.name), ...(m.acts || [])].filter(Boolean), secs = a.shown.map((s, i) => { const w = phone ? n : s.cols + (s.b[0] ? s.cur : 0), bw = s.b[0] ? (phone ? Math.max(1, n - s.cols) : s.cur) : 0, wide = phone && bw && s.cols > 1, inner = px(n) - 2 * PADX, bodyW = !s.b[0] ? 0 : !phone ? drawn(s) : wide || !s.cols ? inner : inner * bw / (bw + s.cols) - 6;
      return h('section', { class: 'g-sec' + (s.s.off ? ' off' : ''), style: phone ? { flex: `${w} 1 0`, 'min-width': 0 } : { flex: `0 0 ${part(s).toFixed(1)}px`, 'box-sizing': 'border-box' }, 'aria-label': i ? (s.s.of ? s.s.of + ', ' : '') + (s.s.name || m.name) : null }, h('header', null, i ? h('h4', { title: s.s.of || null }, s.s.name || s.s.of || '') : [m.title || h('h3', null, m.icon && icon(m.icon, 19), h('span', null, m.name)), h('span', { class: 'g-acts' }, acts)]),
        h('div', { class: 'g-in' + (wide ? ' down' : '') }, s.b[0] > 0 && h('div', { class: 'g-body', style: phone ? { height: s.s.fits ? 'auto' : '234px', flex: '1 1 0' } : { flex: `0 0 ${bodyW.toFixed(1)}px` } }, draw(s.s.body, bodyW, phone ? 234 : room)), s.l.length > 0 && cells(s.l, phone ? (bw && !wide ? s.cols : n) : s.cols))); });
    put.push([h('div', Object.assign({ class: 'card g-mod' + (a.is ? ' open' : '') + (rows && broad(a) > W ? ' deep' : '') + (m.off ? ' off' : '') + (m.cls ? ' ' + m.cls : ''), role: 'group', 'aria-label': m.name, 'data-card': m.id }, rows ? { style: { flex: `0 0 ${broad(a).toFixed(1)}px` } } : {}, m.attrs || {}), secs), n]); }
  if (phone) { let at = 0, row = []; const end = () => { if (row.length && at < 4) row[row.length - 1][1] += 4 - at; at = 0; row = []; }; for (const q of put) { if (at + q[1] > 4) end(); row.push(q); at += q[1]; } end(); }
  // (the right button on a card's head opens the menu of its three dots; a finger that rests there takes the card with it)
  for (const [e] of put) e.querySelector('header, .fst-top')?.addEventListener('contextmenu', ev => {
    /** @type {HTMLElement | null} */
    const dots = e.querySelector('header [data-k$=".menu"], .fst-top [data-k$=".menu"]');
    if (!dots || ev.defaultPrevented || 'pointerType' in ev && ev.pointerType === 'touch') return;
    ev.preventDefault(); dots.click();
  });
  // (each module's element, in the order they were given)
  const each = put.map(([e]) => e);
  if (host) {
    const col = h('div', { class: 'g-col', style: { flex: each[0]?.style.flex } }), under = all.flatMap((/** @type {{ m: { under?: boolean } }} */ a, /** @type {number} */ i) => hung(a) ? [i] : []);
    col.append(...each.filter((_, i) => !i || under.includes(i)));
    put.splice(0, put.length, [col, 0], ...put.filter((_, i) => i && !under.includes(i)));
  }
  body.append(...put.map(([e, n]) => { if (phone) e.style.gridColumn = 'span ' + n; return e; })); put.forEach(([e]) => { if (e.tagName === 'CANVAS') e.style.width = '100%'; });
  // (on a phone a body has its usual height, or what is in it needs)
  if (phone) for (const b of body.querySelectorAll('.g-body')) if (b.scrollHeight > b.clientHeight + 2) b.style.height = 'auto';
  // (one listener for each body, however often it is laid out again)
  const edge = () => { body.classList.toggle('beyond', !phone && !rows && body.scrollLeft + body.clientWidth < body.scrollWidth - 4); body.classList.toggle('beyond-l', !phone && !rows && body.scrollLeft > 4); }; if (!edges.has(body)) body.addEventListener('scroll', () => edges.get(body)(), { passive: true });
  edges.set(body, edge); edge();
  return each;
}
return { lay, parts, open, moreButton };
};
window.S88DawGrid.place = place; window.S88DawGrid.columns = columns;
})();
