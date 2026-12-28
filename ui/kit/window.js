// A window over the timeline, for an instrument a track plays: a rack, a studio, NEURON (docs/HIG.md 18). It is not a
// dialog: the song goes on under it, and the timeline can be seen and worked. One frame holds every instrument that is
// open, a tab each.
//   S88Window.open({id, title, icon, track, colour, mount(body) -> {resize?(w, h), show?(), hide?(), close?()}})
//     bar(el)      fills a row under the title with the instrument's own controls (presets, what the keys play)
//     alone        true: one window at a time, the others close
//   S88Window.close(id)  S88Window.current()  S88Window.list()  S88Window.on(fn)   (fn is told of every change)
// It docks at the bottom, floats, or fills the page; on a narrow screen it always fills it. Escape closes the one on top,
// F6 goes between it and the timeline, and the arrows on its grip and its edge move and size it.
(function (root) {
'use strict';
const doc = root.document, K = root.S88Kit, h = K.h, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const KEEP = 'stellate88.window', HEAD = 36, NARROW = 700;
/** @type {{ id: string, spec: any, body: HTMLElement, it: any }[]} */ const tabs = [];
/** @type {Set<Function>} */ const heard = new Set();
let at = '', el = null, from = null, watch = null, S = { mode: 'dock', h: 420, w: 820, fh: 520, x: 60, y: 90 };
try { S = Object.assign(S, JSON.parse(root.localStorage.getItem(KEEP) || '{}')); } catch (e) { /* as it ships */ }
const keep = () => { try { root.localStorage.setItem(KEEP, JSON.stringify(S)); } catch (e) { /* not kept */ } };
const narrow = () => root.innerWidth < NARROW, mode = () => (narrow() ? 'fill' : S.mode), now = () => tabs.find(t => t.id === at);
const tell = () => { for (const f of heard) f(current()); };
const art = (name, size) => { const s = h('span.k-ico', { 'aria-hidden': 'true' }); if (root.S88Icons) root.S88Icons.draw(s, name, size || 16); return s; };

/** where the frame stands; the page under a docked one ends where it begins, so nothing is hidden */
function place() {
  if (!el) return;
  const W = root.innerWidth, H = root.innerHeight, m = mode();
  S.h = clamp(S.h, 180, Math.max(180, H - 170)); S.w = clamp(S.w, 360, W - 16); S.fh = clamp(S.fh, 220, H - 16); S.x = clamp(S.x, 8 - S.w + 120, W - 120); S.y = clamp(S.y, 0, H - HEAD);
  el.dataset.mode = m;
  Object.assign(el.style, m === 'dock' ? { left: '0px', top: 'auto', bottom: '0px', width: '100%', height: S.h + 'px' } : m === 'float' ? { left: S.x + 'px', top: S.y + 'px', bottom: 'auto', width: S.w + 'px', height: S.fh + 'px' } : { left: '0px', top: '0px', bottom: '0px', width: '100%', height: 'auto' });
  doc.documentElement.style.setProperty('--win-h', m === 'dock' ? S.h + 'px' : '0px'); doc.body.classList.toggle('has-win', m === 'dock');
  const edge = el.querySelector('.kw-edge'), v = m === 'dock' ? S.h : S.fh;
  edge.hidden = m === 'fill'; edge.setAttribute('aria-valuenow', String(Math.round(v))); edge.setAttribute('aria-valuemin', '180'); edge.setAttribute('aria-valuemax', String(H)); edge.setAttribute('aria-valuetext', S88L10n.t('ui-window-value-pixels-tall-spoken', { value: String(Math.round(v)) }));
  el.querySelector('.kw-corner').hidden = m !== 'float';
}
function sized() { const t = now(); if (t && t.it && t.it.resize) t.it.resize(t.body.clientWidth, t.body.clientHeight); }
const set = m => { S.mode = m; keep(); place(); head(); K.announce({ dock: S88L10n.t('ui-window-at-the-bottom-notice'), float: 'Floating', fill: S88L10n.t('ui-window-fills-the-page-notice') }[m]); };

/** drag: tell `move` how far, until it is let go */
function drag(ev, move) {
  if (ev.button) return; ev.preventDefault();
  const x = ev.clientX, y = ev.clientY, was = Object.assign({}, S), go = e => { move(e.clientX - x, e.clientY - y, was); place(); };
  const end = () => { root.removeEventListener('pointermove', go); root.removeEventListener('pointerup', end); root.removeEventListener('pointercancel', end); el && el.classList.remove('is-held'); keep(); };
  el.classList.add('is-held'); root.addEventListener('pointermove', go); root.addEventListener('pointerup', end); root.addEventListener('pointercancel', end);
}
const arrows = move => ev => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key]; if (!d) return; ev.preventDefault(); ev.stopPropagation(); const k = ev.shiftKey ? 4 : 24; move(d[0] * k, d[1] * k, Object.assign({}, S)); place(); keep(); };
const moved = (dx, dy, w) => { S.x = w.x + dx; S.y = w.y + dy; };
const taller = (dx, dy, w) => { if (mode() === 'dock') S.h = w.h - dy; else { const d = Math.min(dy, w.fh - 220); S.y = Math.max(0, w.y + d); S.fh = w.fh + (w.y - S.y); } };
const wider = (dx, dy, w) => { S.w = w.w + dx; S.fh = w.fh + dy; };

function frame() {
  el = h('section.kw', { role: 'region', 'aria-label': S88L10n.t('ui-window-instrument-spoken'), tabindex: '-1' },
    h('div.kw-edge', { role: 'separator', 'aria-orientation': 'horizontal', 'aria-label': S88L10n.t('ui-window-height-spoken'), tabindex: '0', title: S88L10n.t('ui-window-drag-or-the-arrows-taller-shorter-title'), onpointerdown: ev => drag(ev, taller), onkeydown: arrows(taller), ondblclick: () => set('fill') }),
    h('header.kw-head', { onpointerdown: ev => { if (mode() === 'float' && !ev.target.closest('button')) drag(ev, moved); } }), h('div.kw-body'),
    h('div.kw-corner', { role: 'separator', 'aria-label': S88L10n.t('ui-window-size-spoken'), tabindex: '0', title: S88L10n.t('ui-window-drag-or-the-arrows-the-size-title'), onpointerdown: ev => drag(ev, wider), onkeydown: arrows(wider) }));
  doc.body.append(el);
  if (root.ResizeObserver) { watch = new ResizeObserver(sized); watch.observe(el.querySelector('.kw-body')); }
}
function head() {
  const box = el.querySelector('.kw-head'), held = box.contains(doc.activeElement) && doc.activeElement.dataset.k, m = mode();
  const sq = (k, icon, name, on, go) => h('button.p-btn.ico-only' + (on ? '.active.t-blue' : ''), { 'data-k': k, title: name, 'aria-label': name, 'aria-pressed': on == null ? null : String(on), onclick: go }, art(icon, 14));
  box.replaceChildren(
    h('button.kw-grip', { 'data-k': 'grip', title: S88L10n.t('ui-window-drag-or-the-arrows-the-window-title'), 'aria-label': S88L10n.t('ui-window-move-the-window-spoken'), disabled: m !== 'float', onpointerdown: ev => { if (mode() === 'float') drag(ev, moved); }, onkeydown: arrows(moved) }, h('i')),
    h('div.kw-tabs' + '.k-rove', { role: 'tablist', 'aria-label': S88L10n.t('ui-window-open-instruments-spoken') }, tabs.map(t => h('button.kw-tab', { role: 'tab', 'data-k': 't' + t.id, 'aria-selected': String(t.id === at), tabindex: t.id === at ? '0' : '-1', style: { '--col': t.spec.colour || 'var(--ink)' }, onclick: () => pick(t.id) }, art(t.spec.icon || 'studioRack', 16), h('span', {}, t.spec.title), t.spec.track != null ? h('small', {}, S88L10n.t('ui-window-t-value-label', { value: String((t.spec.track + 1)) })) : null))),
    h('div.kw-tools', {}, narrow() ? null : h('div.kw-modes.k-rove', { role: 'toolbar', 'aria-label': S88L10n.t('ui-window-place-spoken') }, sq('dock', 'laneFall', S88L10n.t('ui-window-at-the-bottom-notice'), m === 'dock', () => set('dock')), sq('float', 'dup', 'Floating', m === 'float', () => set('float')), sq('fill', 'full', S88L10n.t('ui-window-fills-the-page-notice'), m === 'fill', () => set('fill'))), sq('close', 'del', 'Close (Esc)', null, () => close(at))));
  if (held) { const b = box.querySelector('[data-k="' + CSS.escape(held) + '"]'); if (b) b.focus(); }
  const t = now(); if (t) el.setAttribute('aria-label', t.spec.title + (t.spec.track != null ? ', the instrument of track ' + (t.spec.track + 1) : ''));
}
function pick(id) {
  const was = now(), t = tabs.find(x => x.id === id); if (!t) return;
  if (was && was !== t) { was.body.hidden = true; if (was.it && was.it.hide) was.it.hide(); }
  if (was && was !== t && was.bar) was.bar.hidden = true;
  at = id; t.body.hidden = false; if (t.bar) t.bar.hidden = false; head(); if (was !== t && t.it && t.it.show) t.it.show(); sized(); tell();
}
function open(spec) {
  if (!el) { from = doc.activeElement; frame(); place(); }
  if (spec.alone) for (const x of tabs.filter(q => q.id !== String(spec.id))) close(x.id, true);
  let t = tabs.find(x => x.id === String(spec.id));
  if (!t) { t = { id: String(spec.id), spec, body: h('div.kw-pane', { role: 'tabpanel', 'aria-label': spec.title }), it: null, bar: spec.bar ? h('div.kw-bar', { role: 'group', 'aria-label': S88L10n.t('ui-window-title-controls-spoken', { title: String(spec.title) }) }) : null }; tabs.push(t); if (t.bar) el.querySelector('.kw-body').before(t.bar); el.querySelector('.kw-body').append(t.body); pick(t.id); try { if (t.bar) spec.bar(t.bar); t.it = spec.mount(t.body) || null; } catch (e) { root.S88Faults.error('', e); t.body.append(h('p.sr-warn', { role: 'alert' }, spec.title + ' did not open: ' + e.message)); } sized(); }
  else { t.spec = Object.assign(t.spec, spec); pick(t.id); }
  if (spec.focus !== false) el.focus({ preventScroll: true });
  return t.body;
}
function close(id, more) { // (more: another is about to take its place, so the frame stays)
  const i = tabs.findIndex(t => t.id === String(id)); if (i < 0) return;
  const [t] = tabs.splice(i, 1); if (t.it && t.it.close) t.it.close(); t.body.remove(); if (t.bar) t.bar.remove();
  if (more && !tabs.length) { at = ''; return; }
  if (tabs.length) { if (at === t.id) { at = ''; pick(tabs[Math.max(0, i - 1)].id); } else head(); return; }
  const inside = el.contains(doc.activeElement) || doc.activeElement === doc.body;
  at = ''; if (watch) watch.disconnect(); el.remove(); el = null; doc.documentElement.style.setProperty('--win-h', '0px'); doc.body.classList.remove('has-win');
  if (inside && from && from.isConnected) from.focus({ preventScroll: true }); tell();
}
const current = () => { const t = now(); return t ? { id: t.id, track: t.spec.track, title: t.spec.title } : null; };
root.addEventListener('resize', () => { if (el) { place(); head(); } });
root.addEventListener('keydown', ev => {
  if (!el || doc.querySelector('.raw-modal, .raw-deep-menu')) return; // (what lies over it has the keys)
  if (ev.key === 'F6') { ev.preventDefault(); if (el.contains(doc.activeElement)) { const t = doc.querySelector('.arrange-wrap'); if (t) { if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1'); t.focus(); } } else el.focus(); }
  else if (ev.key === 'Escape' && el.contains(doc.activeElement) && !ev.defaultPrevented) { if (doc.activeElement.matches('input,textarea') && doc.activeElement.type !== 'range') { ev.stopImmediatePropagation(); el.focus(); return; } ev.stopImmediatePropagation(); ev.preventDefault(); close(at); }
});
root.S88Window = { open, close: id => close(id), pick, current, list: () => tabs.map(t => ({ id: t.id, track: t.spec.track, title: t.spec.title })), on: f => { heard.add(f); return () => heard.delete(f); }, place: m => set(m) };
})(window);
