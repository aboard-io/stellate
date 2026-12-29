// WHAT A DRAWN SHAPE IS, AND THE WINDOW IT IS CHOSEN IN. A filter and an envelope are one line on a card (strip, ui/kit/plain.js); the
// line says which kind it is, and a press on that opens a window with every kind there is, drawn. Defines window.S88ShapeBox:
//   headed(strip, { word, label, id, open })   the kind, on a strip: word is which, label says it in full, open(button) lets it be chosen
//   button({ word, label, id, open })          the kind alone, as a button
//   line({ name, word, label, id, open })      the same as a line of its own, where nothing is drawn yet
//   tiles(o)                                   kinds to choose from: o.groups [{ name, items: [{ id, name, about, points }] }], o.now(), o.pick(id)
//   window({ id, title, note, color, draw })   a window over the page, one at a time. draw(body) fills it, again when the song changes
//   close()
(function (root) {
'use strict';
const { h, icon } = root.S88Plain, P = root.S88Plain, msg = root.S88L10n ? root.S88L10n.t : id => id, NS = 'http://www.w3.org/2000/svg';
const doc = root.document;

const kindButton = o => h('button', { type: 'button', class: 'sb-kind', 'data-k': o.id, 'aria-haspopup': 'dialog', 'aria-label': o.label, title: o.label, onclick: e => o.open(e.currentTarget) },
  o.art, h('span', null, o.word), icon('down', 11));
function headed(strip, o) {
  const name = strip.querySelector('.rg-name'), head = h('span', { class: 'sb-head' });
  name.replaceWith(head);
  head.append(name, kindButton(o));
  strip.classList.add('sb-strip');
  return strip;
}
const line = o => h('div', { class: 'fld sb-line' }, h('b', null, o.name), kindButton(o));

/** a curve through POINTS, [[x, y], ...] from 0 to 1, as a small picture */
function curve(points) {
  const svg = doc.createElementNS(NS, 'svg'), put = v => (v * 100).toFixed(1), d = points.map(([x, y], i) => (i ? 'L' : 'M') + put(x) + ' ' + put(1 - y)).join('');
  svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true');
  for (const [k, more] of [['a', 'L' + put(points.at(-1)[0]) + ' 100L' + put(points[0][0]) + ' 100Z'], ['l', '']]) {
    const p = doc.createElementNS(NS, 'path'); p.setAttribute('class', k); p.setAttribute('d', d + more); svg.append(p);
  }
  return h('span', { class: 'sb-art' }, svg);
}

/** the kinds, in their groups. One is chosen; the arrows go to the next one in that direction, and choose it */
function tiles(o) {
  const all = [], box = h('div', { class: 'sb-tiles', role: 'radiogroup', 'aria-label': o.label });
  for (const g of o.groups) {
    const row = h('div', { class: 'sb-row' }, g.items.map(q => {
      const e = h('button', { type: 'button', class: 'sb-tile', role: 'radio', 'data-k': o.id + ':' + q.id, onclick: () => choose(e) }, curve(q.points), h('span', null, h('b', null, q.name), h('small', null, q.about)));
      e.kind = q.id; all.push(e); return e;
    }));
    box.append(h('section', { 'data-group': g.id || null }, g.name && h('h4', null, g.name), row));
  }
  // (on a phone the kinds are a long way down, one under another: a press on a family's name goes to it)
  const named = o.groups.filter(g => g.short);
  if (named.length) box.prepend(h('nav', { class: 'sb-jump', 'aria-label': o.label }, named.map(g => h('button', { type: 'button', class: 'pl-b', onclick: () => box.querySelector(`[data-group="${g.id}"]`).scrollIntoView({ block: 'start', behavior: 'smooth' }) }, g.short))));
  const choose = e => { o.pick(e.kind); show(); e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest' }); };
  /** the chosen one as the song has it now */
  const show = () => { const now = o.now(); let any = false; for (const e of all) { const on = e.kind === now; any ||= on; e.setAttribute('aria-checked', String(on)); e.tabIndex = on ? 0 : -1; } if (!any) all[0].tabIndex = 0; };
  box.addEventListener('keydown', ev => {
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key], from = ev.target.closest('.sb-tile');
    if (!way || !from) return;
    ev.preventDefault(); ev.stopPropagation();
    const mid = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, a = mid(from);
    let best = null, least = Infinity;
    for (const e of all) { const b = mid(e), along = (b[0] - a[0]) * way[0] + (b[1] - a[1]) * way[1], off = Math.abs((b[0] - a[0]) * way[1]) + Math.abs((b[1] - a[1]) * way[0]); if (along > 4 && along + off * 3 < least) { least = along + off * 3; best = e; } }
    // (the last of a row: the first of the next)
    best ||= way[0] ? all[all.indexOf(from) + way[0]] : null;
    if (best) choose(best);
  });
  show(); box.show = show; box.chosen = () => all.find(e => e.kind === o.now());
  return box;
}

// ================================================================== the window
let now = null;
function open(o) {
  close();
  const from = doc.activeElement?.dataset?.k, body = h('div', { class: 'sb-body' });
  const el = h('section', { class: 'sb' + (o.wide ? ' sb-wide' : ''), role: 'dialog', 'aria-label': o.title, 'data-box': o.id, style: { '--c': o.color || '#555a60' } },
    h('header', null, h('h2', null, o.title), o.note && h('span', { class: 'sb-note' }, o.note), h('span', { class: 'sb-gap' }), ...(o.acts || []),
      h('button', { type: 'button', class: 'pl-b sb-x', 'data-k': 'shapebox.close', onclick: () => close(true) }, msg('shape-box-done'))), body);
  let due = 0;
  /** what it shows, made again when no hand is on it. What had the keyboard has it again */
  const draw = () => {
    due = 0;
    if (P.dragging || !el.isConnected) return;
    if (P.typing && el.contains(P.typing)) { P.typing.addEventListener('typed', later, { once: true }); return; }
    if (o.gone?.()) return close();
    const at = el.contains(doc.activeElement) ? doc.activeElement.dataset.k || doc.activeElement.dataset.song : null;
    o.draw(body, box);
    if (at && !el.contains(doc.activeElement)) (body.querySelector(`[data-k="${CSS.escape(at)}"]`) || body.querySelector(`[data-song="${CSS.escape(at)}"]`))?.focus({ preventScroll: true });
  };
  const later = () => { if (!due) due = root.requestAnimationFrame(draw); };
  const heard = (why, ops, recorded, more) => { if (!more?.played) later(); };
  const box = { el, body, id: o.id, show: later, back: o.back || from, end() { root.cancelAnimationFrame(due); const l = root.S88Doc.listeners, i = l.indexOf(heard); if (i >= 0) l.splice(i, 1); root.removeEventListener('pointerup', let_go, true); root.removeEventListener('resize', later); o.end?.(); } };
  const let_go = () => root.setTimeout(later);
  now = box;
  root.S88Doc.listeners.push(heard); root.addEventListener('pointerup', let_go, true); root.addEventListener('resize', later);
  el.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented) { e.stopPropagation(); close(true); } });
  (doc.querySelector('.pl') || doc.body).append(el);
  el.tabIndex = -1;
  draw(); el.focus({ preventScroll: true }); o.ready?.(box);
  return box;
}
/** byHand: the keyboard goes back to what opened it */
function close(byHand) {
  if (!now) return;
  const { el, back, end } = now;
  now = null; end(); el.remove();
  if (byHand && back) doc.querySelector(`[data-k="${CSS.escape(back)}"]`)?.focus({ preventScroll: true });
}
root.S88ShapeBox = { button: kindButton, headed, line, curve, tiles, window: open, close, get now() { return now; } };
})(typeof window !== 'undefined' ? window : globalThis);
