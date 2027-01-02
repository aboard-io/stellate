// THE RIGHT BUTTON IS THE PROGRAM'S OWN, everywhere: on a control it asks for everything that can move it (ui/midi-knobs.js), on a
// thing for that thing's own menu, in a field for cut and paste, and on the bare page for Undo, Play and a comment. The browser's
// own menu, with Inspect in it, stays in one place: over the comment icon, which is on every screen (ui/feedback.js).
// A finger that rests asks for the same, unless what it rests on is played or drawn with, or is text to be chosen.
// Defines window.S88RightClick. Its menus open where the pointer is (S88Plain.menu asks `at`).
(function (W) {
'use strict';
const P = W.S88Plain, C = W.S88C, msg = W.S88L10n.t;
const FREE = '.fb', FIELD = 'input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=button]), textarea, [contenteditable=true]';
/** where the button went down, for the menu that comes of it: { x, y }, until something else is pressed */
let at = null, hand = 'mouse';

// ======================================================================= what there is to do
const run = id => () => { C.exec(id, {}); };
/** the bare page */
const page = () => [
  { label: msg('app-undo'), off: !C.when('edit.undo', {}), go: run('edit.undo') },
  { label: msg('app-redo'), off: !C.when('edit.redo', {}), go: run('edit.redo') },
  { label: msg(W.S88.status?.transport?.playing ? 'app-stop' : 'app-play'), go: run('transport.toggle') },
  '-',
  { label: msg('right-comment'), go: () => W.S88Feedback.choose() },
];
/** a field: what the browser's menu had that is used in one */
function field(el) {
  const input = 'selectionStart' in el, text = input ? el.value.slice(el.selectionStart ?? 0, el.selectionEnd ?? 0) : String(W.getSelection());
  const fixed = el.readOnly || el.disabled;
  /** WORDS in place of what is chosen, as if they were typed: the field's own Undo knows of it */
  const put = words => { el.focus(); el.ownerDocument.execCommand(words ? 'insertText' : 'delete', false, words); };
  const copy = async () => { if (!await W.S88C.exec('text.copy', { text })) throw Error('not copied'); };
  return [
    { label: msg('right-cut'), off: !text || fixed, go: () => copy().then(() => put(''), () => {}) },
    { label: msg('right-copy'), off: !text, go: () => copy().catch(() => {}) },
    { label: msg('right-paste'), off: fixed, go: () => navigator.clipboard.readText().then(put, () => {}) },
    { label: msg('right-all'), go: () => { el.focus(); if (input) el.select(); else W.getSelection().selectAllChildren(el); } },
  ];
}
const link = a => [
  { label: msg('right-open'), go: () => W.open(a.href, '_blank', 'noopener') },
  { label: msg('right-link'), go: () => C.exec('text.copy', { text: a.href }) },
];
/** the button that opens the menu of the thing EL is in: the nearest thing that has just one, and is not most of the page */
function more(el) {
  for (let e = el; e && e !== document.body; e = e.parentElement) {
    const r = e.getBoundingClientRect();
    if (r.width * r.height > innerWidth * innerHeight * 0.6) return null;
    const has = [...e.querySelectorAll('[aria-haspopup=menu]')].filter(b => b.offsetWidth && !b.disabled);
    if (e.matches('[aria-haspopup=menu]')) return e;
    if (has.length) return has.length === 1 ? has[0] : null;
  }
  return null;
}

// ======================================================================= the button
function open(e) {
  if (e.defaultPrevented) return; // (somebody has answered)
  // (a finger in a field moves its cursor and pastes as in every other program)
  if (hand === 'touch' && e.target.closest?.(FIELD)) return;
  e.preventDefault();
  const el = e.target;
  if (!el?.closest || el.closest('.pl-pop, .fb-layer')) return;
  const f = el.closest(FIELD), a = el.closest('a[href]'), own = !f && !a && more(el);
  if (f) P.menu(f, field(f));
  else if (a) P.menu(a, link(a));
  else if (own) own.click();
  else P.menu(el.closest('button, [tabindex]') || el, page());
}
/** before anybody: the comment icon is the browser's, whatever listens under it */
function first(e) {
  if (e.target.closest?.(FREE)) { e.stopImmediatePropagation(); return; }
  if (e.isTrusted && hand !== 'mouse') {
    if (performance.now() - asked < 900) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (rest && !taken(rest.e)) { e.preventDefault(); e.stopImmediatePropagation(); rested(); return; }
  }
  at = hand === 'mouse' && (e.clientX || e.clientY) ? { x: e.clientX, y: e.clientY } : null;
  if (P) P.menuAt = at;
}

// ======================================================================= a finger that rests
const LONG = 500, STILL = 8; // ms, px
/** @type {{ e: PointerEvent, timer: number } | null} */ let rest = null;
const forget = () => { if (rest) W.clearTimeout(rest.timer); rest = null; };
/** what a long press on EL means already: to play it, to hold on to it, or to choose words */
function taken(e) {
  const el = e.target, control = el.closest('[role=slider]');
  if (control) return false;
  if (e.defaultPrevented || el.closest('[data-held], .fb, .fb-layer, .pl-pop') || el.closest(FIELD)) return true;
  return !el.closest('button, a, [role], [tabindex]') && getComputedStyle(el).userSelect !== 'none' && !!el.textContent.trim();
}
function rested() {
  const e = rest?.e;
  forget();
  if (!e?.target.isConnected || taken(e)) return;
  // (what it holds may be dragged yet: then the menu waits until the finger goes up)
  asked = performance.now();
  if (!W.S88Hold.ripen(e, () => menu(e))) menu(e);
}
/** what the finger had begun to change is as it was, and what it would press as it goes up is not pressed */
function menu(e) {
  W.S88Hold.cancel();
  if (!e.target.isConnected) return;
  e.target.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: e.pointerId, pointerType: e.pointerType, isPrimary: true }));
  const eat = ev => { ev.preventDefault(); ev.stopPropagation(); }, up = () => W.setTimeout(() => W.removeEventListener('click', eat, true), 60);
  for (const k of ['touchend', 'touchcancel']) W.addEventListener(k, up, { once: true, capture: true });
  asked = performance.now();
  e.target.dispatchEvent(new PointerEvent('contextmenu', { bubbles: true, cancelable: true, composed: true, button: 2,
    clientX: e.clientX, clientY: e.clientY, pointerType: e.pointerType, view: W }));
  // (not before: the menu of the thing may be opened by a click on its button, and that one counts)
  W.addEventListener('click', eat, true);
}
/** when a rest was last answered: a browser that says it too, a little later, is not heard again */
let asked = -1e9;
function press(e) {
  hand = e.pointerType;
  at = null;
  if (P) P.menuAt = null;
  forget();
  if (e.pointerType !== 'mouse' && e.isPrimary && !e.button) rest = { e, timer: W.setTimeout(rested, LONG) };
}
W.addEventListener('pointermove', e => { if (rest && Math.hypot(e.clientX - rest.e.clientX, e.clientY - rest.e.clientY) > STILL) forget(); }, true);
W.addEventListener('scroll', forget, true);
for (const k of ['pointerup', 'pointercancel']) W.addEventListener(k, forget, true);
W.addEventListener('touchstart', e => { if (e.touches.length > 1) forget(); }, { capture: true, passive: true });

/** a page in a frame has no menus of ours, and it does not show the browser's either */
function frame(f) {
  try { f.contentDocument?.addEventListener('contextmenu', e => e.preventDefault()); } catch { /* (another site's page is its own) */ }
}
W.addEventListener('contextmenu', first, true);
W.addEventListener('contextmenu', open);
W.addEventListener('pointerdown', press, true);
W.addEventListener('keydown', () => { hand = 'keys'; at = null; if (P) P.menuAt = null; }, true);
document.addEventListener('load', e => { if (e.target.tagName === 'IFRAME') frame(e.target); }, true);
for (const f of document.querySelectorAll('iframe')) frame(f);

W.S88RightClick = { get at() { return at; } };
})(/** @type {any} */ (window));
