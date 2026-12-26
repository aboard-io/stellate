// The rooms' shared components, and the keyboard and screen-reader rules they all keep (docs/HIG.md 18).
// S88Kit.mount(element, spec) makes one: spec is { name: "picker", ... }. A component is
//   S88Kit.define('name', {mount(el, spec, api), update(el, spec, api)?, drop(el)?})
// and api.act({do: ...}) runs an action of the page. A component keeps its own state; `update` is told what changed outside.
(function (root) {
'use strict';
const doc = root.document;
/** @type {Map<string, { mount: Function, update?: Function, drop?: Function }>} */ const kinds = new Map();
let run = act => { root.S88Faults.warn('nothing here can do ' + (act?.do || act)); };
const api = { act: (act, ev, el) => run(act, ev || null, el || null), h, reduced };

/** make an element: h('button.k-btn', {onclick, 'aria-label'}, child, 'text') */
function h(what, attrs, ...kids) {
  const [tag, ...cls] = what.split('.'), el = doc.createElement(tag || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (tag === 'button') el.type = 'button';
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const kid of kids.flat(3)) if (kid != null && kid !== false) el.append(kid);
  return el;
}
function reduced() { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); }

function define(name, kind) { kinds.set(name, kind); if (doc) for (const el of doc.querySelectorAll('[data-kit="' + name + '"]')) if (!el._kit) mount(el, el._kitSpec); }
function mount(el, spec) {
  if (!spec) return;
  el._kitSpec = spec; el._kitWas = JSON.stringify(spec);
  el.setAttribute('data-kit', spec.name);
  const kind = kinds.get(spec.name);
  if (!kind) return; // (its script has not come yet: define mounts it)
  el._kit = kind;
  try { kind.mount(el, spec, api); } catch (e) { root.S88Faults.error('the control ' + spec.name, e); }
}
function update(el, spec) {
  const was = el._kitSpec;
  if (!spec) return;
  if (!el._kit || (was && was.name !== spec.name)) { if (el._kit && el._kit.drop) el._kit.drop(el); el.replaceChildren(); el._kit = null; mount(el, spec); return; }
  el._kitSpec = spec;
  if (!el._kit.update) return;
  const says = JSON.stringify(spec), same = says === el._kitWas; el._kitWas = says; // (as text: the lists in a spec may be the same ones, changed in place)
  if (!same) try { el._kit.update(el, spec, api); } catch (e) { root.S88Faults.error('the control ' + spec.name, e); }
}

// ---- one Tab stop a group, the arrows inside it (role radiogroup, tablist, toolbar, listbox: WAI-ARIA's patterns)
const ITEMS = { radiogroup: '[role=radio]', tablist: '[role=tab]', toolbar: 'button:not([disabled]),[role=button],select,input:not([type=hidden]),[role=slider]', listbox: '[role=option]' };
const itemsOf = g => [...g.querySelectorAll(ITEMS[g.getAttribute('role')] || 'x-none')].filter(e => e.offsetParent !== null || e === doc.activeElement);
/** the one item Tab lands on: the chosen one, else the first */
function rove(group, to) {
  const list = itemsOf(group), on = to || list.find(e => e.getAttribute('aria-checked') === 'true' || e.getAttribute('aria-selected') === 'true') || list[0];
  for (const e of list) { const t = e === on ? '0' : '-1'; if (e.getAttribute('tabindex') !== t) e.setAttribute('tabindex', t); }
  return on;
}
function columns(list) { // how many items share the first one's line: the step for up and down in a grid
  const y = list[0].getBoundingClientRect().top; let n = 0;
  while (n < list.length && Math.abs(list[n].getBoundingClientRect().top - y) < 4) n++;
  return Math.max(1, n);
}
function onArrows(ev) {
  if (ev.defaultPrevented || ev.metaKey || ev.ctrlKey || ev.altKey) return;
  const group = ev.target.closest && ev.target.closest('.k-rove,[data-rove]');
  if (!group || !ITEMS[group.getAttribute('role')]) return;
  const list = itemsOf(group), at = list.indexOf(ev.target);
  if (at < 0 || (ev.target.matches('input:not([type=button]),select,[role=slider]') && !/^(Home|End)$/.test(ev.key) && !/Left|Right/.test(ev.key))) return;
  if (ev.target.matches('input,select,[role=slider]')) return; // (these use the arrows themselves)
  const cols = columns(list);
  const to = { ArrowRight: at + 1, ArrowLeft: at - 1, ArrowDown: at + (cols > 1 && cols < list.length ? cols : 1), ArrowUp: at - (cols > 1 && cols < list.length ? cols : 1), Home: 0, End: list.length - 1 }[ev.key];
  if (to == null) return;
  ev.preventDefault(); ev.stopPropagation();
  const el = list[Math.max(0, Math.min(list.length - 1, to))];
  rove(group, el); el.focus();
  if (group.getAttribute('role') === 'radiogroup' || (group.getAttribute('role') === 'tablist' && group.dataset.manual == null)) el.click();
}

// ---- Space: PLAY, as in any studio, unless the keyboard is on a control: then it presses the control
function onSpace(ev) {
  if (ev.code !== 'Space' || ev.metaKey || ev.ctrlKey || ev.altKey) return;
  const el = ev.target.closest && ev.target.closest('button,[role=button],[role=radio],[role=tab],[role=option],[role=switch],[role=checkbox],[role=menuitem],[role=menuitemradio],summary');
  if (!el || !el.matches(':focus-visible')) return;
  ev.preventDefault(); ev.stopPropagation();
  if (!ev.repeat) { if (el.click) el.click(); else el.dispatchEvent(new MouseEvent('click', { bubbles: true })); } // (a part of a drawing has no click of its own)
}

// ---- dialogs: focus goes in when one opens, stays in while it is open, and goes back to what opened it
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])';
/** @type {{ el: Element, from: Element | null }[]} */ let dialogs = [];
let lastFocus = null;
const seen = e => !!(e.offsetParent || (e.getClientRects && e.getClientRects().length));
function watchDialogs() {
  const open = [...doc.querySelectorAll('.raw-modal[role=dialog]')];
  for (const d of dialogs.filter(x => !open.includes(x.el))) {
    dialogs = dialogs.filter(x => x !== d);
    if (!dialogs.length && d.from && d.from.isConnected && (!doc.activeElement || doc.activeElement === doc.body)) d.from.focus({ preventScroll: true });
  }
  for (const el of open) if (!dialogs.some(x => x.el === el)) {
    dialogs.push({ el, from: lastFocus });
    el.setAttribute('aria-modal', 'true');
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    if (!el.contains(doc.activeElement)) el.focus({ preventScroll: true });
  }
}
function onTab(ev) {
  if (ev.key !== 'Tab' || !dialogs.length) return;
  const top = dialogs[dialogs.length - 1].el;
  if (doc.querySelector('.raw-deep-menu')) return; // (a menu over the dialog has its own keys)
  const list = [...top.querySelectorAll(FOCUSABLE)].filter(seen);
  if (!list.length) return;
  const first = list[0], last = list[list.length - 1], at = doc.activeElement;
  if (!top.contains(at)) { ev.preventDefault(); first.focus(); }
  else if (ev.shiftKey && (at === first || at === top)) { ev.preventDefault(); last.focus(); }
  else if (!ev.shiftKey && at === last) { ev.preventDefault(); first.focus(); }
}

let say = null;
/** tell a screen reader something that changed without the focus moving */
function announce(text) {
  if (!say) { say = h('div.k-sr', { role: 'status', 'aria-live': 'polite' }); doc.body.append(say); }
  say.textContent = ''; setTimeout(() => { say.textContent = text; }, 30);
}

let sweeping = false;
function sweep() { // after a render: each group has its one Tab stop, dialogs are noticed
  sweeping = false;
  for (const g of doc.querySelectorAll('.k-rove,[data-rove]')) if (!g.contains(doc.activeElement)) rove(g);
  watchDialogs();
}
if (doc) {
  doc.addEventListener('keydown', onArrows);
  root.addEventListener('keydown', onSpace, true);
  doc.addEventListener('keydown', onTab, true);
  doc.addEventListener('focusin', ev => { if (!ev.target.closest('.raw-modal')) lastFocus = ev.target; });
  const start = () => {
    new MutationObserver(() => { if (!sweeping) { sweeping = true; requestAnimationFrame(sweep); } }).observe(doc.body, { childList: true, subtree: true });
    sweep();
  };
  if (doc.body) start(); else doc.addEventListener('DOMContentLoaded', start);
}

// ---- the plain ones
define('icon', { mount(el, s) { root.S88Icons.draw(el, s.icon, s.size || 16, s.label || ''); }, update(el, s) { root.S88Icons.draw(el, s.icon, s.size || 16, s.label || ''); } });
// an effect's badge: its icon on its family's colour, its name, and (word: true) what kind of thing it is
define('effect', { mount: drawEffect, update: drawEffect });
function drawEffect(el, s) {
  const draw = () => {
    const e = root.S88Icons.effect(s.effect, s.icon);
    el.classList.add('k-fx'); el.style.setProperty('--k-col', e.colour);
    el.innerHTML = '<span class="k-fx-tile">' + root.S88Icons.svg(e.icon, s.size || 16) + '</span>';
    if (s.label !== false) el.append(h('span.k-fx-name', null, root.S88MusicLabels.sentence(s.label || s.effect)));
    if (s.word) el.append(h('span.k-fx-word', null, e.word));
  };
  draw(); root.S88Icons.ready().then(draw);
}

root.S88Kit = { define, mount, update, h, rove, announce, reduced, arrows: onArrows, host: fn => { run = fn; }, act: a => run(a, null, null), kinds: () => [...kinds.keys()] };
})(typeof window !== 'undefined' ? window : globalThis);
