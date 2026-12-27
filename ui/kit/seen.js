// EVERY POINTER IN THE PAGE, WRITTEN AS COMMANDS. One pair of ears at the window writes each press, drag, scroll and pinch into C.hand,
// with the commands that came of it, whatever listens for it. So nothing that is pressed has to say so itself. A view that has places
// of its own says what they are: S88Seen.on(canvas, 'notes', e => ({ s, n })). Else a place is how far across and down the thing it is.
// The log stays in the page and holds no text that anybody typed. window.S88Seen.
(function (W) {
'use strict';
const FAR = 5, STILL = 180, LONG = 480, ON = { capture: true, passive: true }; // (px; ms until a scroll has ended; ms until a press is a rest)
/** @type {WeakMap<any, { name: string, place?: (e: any) => any }>} */ const known = new WeakMap();
const hand = () => W.S88C?.hand;
const TYPED = 'input:not([type=range]):not([type=checkbox]):not([type=radio]), textarea, [contenteditable=true]';
const NAMED = '[data-k], [aria-label], button, a, select, summary, [role=button], [role=slider], [role=tab], [role=menuitem], input, textarea, canvas';
/** @param {any} e where it is on a thing, as parts of it, when the thing has more than one place */
const across = (el, e) => { const r = el.getBoundingClientRect(), of = (v, n) => Math.round(v / (n || 1) * 1000) / 1000; return { x: of(e.clientX - r.left, r.width), y: of(e.clientY - r.top, r.height) }; };
const MANY = 'canvas, svg, [role=slider], input[type=range]';
/** what a press is on: { name, place }. Its name is the view's own, else the one that a person would call it by @param {any} e */
function thing(e) {
  for (let el = e.target; el; el = el.parentElement) if (known.has(el)) { const k = known.get(el); return { name: k.name, place: k.place }; }
  const el = e.target?.closest?.(NAMED);
  if (!el) return { name: 'page' };
  const text = el.matches(TYPED) ? '' : String(el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  const name = el.dataset?.k || el.getAttribute('aria-label') || text || el.id || el.tagName.toLowerCase();
  return { name, ...el.matches(MANY) ? { place: q => across(el, q) } : {} };
}
const keysOf = e => { const k = { ...e.shiftKey && { shift: true }, ...e.altKey && { alt: true }, ...(e.metaKey || e.ctrlKey) && { own: true }, ...e.pointerType === 'touch' && { touch: true } }; return Object.keys(k).length ? { keys: k } : {}; };
const where = (t, e) => { try { return t.place?.(e); } catch { return undefined; } };
/** where the pointer was let go last @type {{ x: number, y: number } | null} */ let last = null;
/** @type {any} */ let now = null;
/** @type {any} */ let rolls = null;
let ended = 0;

/** a scroll or a pinch is over: it is one motion, however many turns of the wheel it took */
function still() {
  if (!rolls) return;
  const { on, x, y, by, at, timer } = rolls;
  W.clearTimeout(timer);
  rolls = null;
  hand()?.saw(by ? { hand: 'pinch', on, by: Math.round(by * 100) / 100, ...at !== undefined && { at } } : { hand: 'scroll', on, by: { x: Math.round(x), y: Math.round(y) }, travel: Math.hypot(x, y) }, () => {});
}
function shut(e, lost) {
  if (!now || e.pointerId !== now.id) return;
  const { m, t, x, y, travel, from, menu } = now, moved = Math.hypot(e.clientX - x, e.clientY - y);
  now = null;
  last = { x: e.clientX, y: e.clientY };
  // (what a click does, and what a view does as it is let go, still belongs to it)
  const to = moved > FAR ? where(t, e) ?? { x: Math.round(e.clientX - x), y: Math.round(e.clientY - y) } : undefined;
  ended = W.setTimeout(() => { ended = 0; if (lost && !menu) m.drop(); else m.end({ hand: menu ? 'rest' : moved > FAR ? 'drag' : e.timeStamp - from > LONG && e.pointerType === 'touch' ? 'rest' : 'press', ...to !== undefined && { to }, travel: travel + moved }); }, 0);
}
W.addEventListener('pointerdown', e => {
  still();
  if (now) { if (e.pointerType === 'touch' && !e.isPrimary) { now.m.drop(); now = null; } return; }
  if (e.isPrimary === false) return;
  const t = thing(e), at = where(t, e), m = hand()?.begin({ hand: 'press', on: t.name, ...at !== undefined && { at }, ...keysOf(e) });
  if (!m) return;
  now = { id: e.pointerId, m, t, x: e.clientX, y: e.clientY, from: e.timeStamp, menu: e.button === 2, travel: last ? Math.hypot(e.clientX - last.x, e.clientY - last.y) : 0 };
}, ON);
W.addEventListener('contextmenu', () => { if (now) now.menu = true; }, ON);
W.addEventListener('pointerup', e => shut(e, false), ON);
W.addEventListener('pointercancel', e => shut(e, true), ON);
W.addEventListener('wheel', e => {
  if (now) return;
  const t = thing(e), pinch = !!e.ctrlKey;
  if (rolls && (rolls.on !== t.name || !!rolls.by !== pinch)) still();
  rolls ||= { on: t.name, x: 0, y: 0, by: pinch ? 1 : 0, at: pinch ? where(t, e) : undefined, timer: 0 };
  if (pinch) rolls.by *= Math.exp(-e.deltaY / 100); else { rolls.x += e.deltaX; rolls.y += e.deltaY; }
  W.clearTimeout(rolls.timer);
  rolls.timer = W.setTimeout(still, STILL);
}, ON);
// (a key that is a command is a motion of the hand too. What is typed into a field is not written)
W.addEventListener('keydown', e => {
  if (e.repeat || now || e.target?.closest?.(TYPED) || /^(Shift|Alt|Meta|Control|CapsLock)$/.test(e.key)) return;
  still();
  const m = hand()?.begin({ hand: 'key', on: 'keyboard', by: e.key, ...keysOf(e) });
  if (m) W.setTimeout(() => m.end(), 0);
}, ON);

W.S88Seen = {
  /** a view with places of its own @param {any} el @param {string} name @param {(e: any) => any} [place] */
  on(el, name, place) { known.set(el, { name, place }); return el; },
  /** a motion has been let go of and is not written yet */
  get ending() { return !!ended; },
};
})(/** @type {any} */ (window));
