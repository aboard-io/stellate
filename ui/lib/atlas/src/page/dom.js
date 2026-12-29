// @ts-check
// SMALL THINGS FOR THE PAGE: elements, signs, and what can have the focus. MIT

/** what an attribute can be. false and null leave it out, but for `aria-`, where false is said @typedef {string | number | boolean | null | undefined} Value */
/** what can be in an element. null and false are left out @typedef {Node | string | number | false | null | undefined} Kid */
/** what is said of an element: `text`, its attributes by their own names, and `on` with the name of an event
 * @typedef {{ readonly [K in 'text' | 'autocomplete' | 'checked' | 'class' | 'controls' | 'height' | 'hidden' | 'href' | 'id' | 'loop' | 'max' | 'min' | 'name' | 'placeholder' | 'rel' | 'required' | 'role' | 'src' | 'step'
 *   | 'style' | 'tabindex' | 'title' | 'type' | 'value' | 'width' | `aria-${string}` | `data-${string}`]?: Value }
 *   & { readonly [K in keyof HTMLElementEventMap as `on${K}`]?: (e: HTMLElementEventMap[K]) => unknown }} Attributes */
/** An element. What is a function is a listener, `text` is its words, and the rest are attributes. null leaves one out
 * @template {keyof HTMLElementTagNameMap} K @param {K} tag @param {Attributes | null} [q] @param {...(Kid | readonly Kid[])} kids @returns {HTMLElementTagNameMap[K]} */
function h(tag, q, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of /** @type {[string, Value | ((e: Event) => unknown)][]} */ (Object.entries(q || {}))) {
    if (k.startsWith('aria-') && typeof v === 'boolean') { e.setAttribute(k, String(v)); continue; }
    if (v == null || v === false) continue;
    if (typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (k === 'text') e.textContent = String(v);
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  e.append(.../** @type {(Node | string)[]} */ (kids.flat().filter(k => k != null && k !== false)));
  return e;
}
/** lines in a square of 24 @param {string} path */
function sign(path) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('class', 'za-sign');
  s.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', path);
  s.append(p);
  return s;
}
const SIGNS = {
  close: 'M6 6l12 12M18 6L6 18', back: 'M15 5l-7 7 7 7', up: 'M12 19V6M6 12l6-6 6 6', more: 'M5 11.5v1M12 11.5v1M19 11.5v1M4.5 12h1M11.5 12h1M18.5 12h1', fold: 'M9 5l7 7-7 7',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3', redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3',
  list: 'M4 5h16v14H4zM10 5v14', view: 'M4 5h16v6H4zM4 14h7v5H4zM14 14h6v5h-6z', thing: 'M6 4h9l4 4v12H6z', things: 'M4 7h6l2 2h8v10H4z', on: 'M5 12l5 5 9-10',
};

/** Makes the children these. One with the same data-key stays the same element, with the listeners that it had: a button that is
 * just being pressed, or has the focus, is still there when the press ends @param {HTMLElement} box @param {HTMLElement[]} l */
function renew(box, l) {
  /** @type {Map<string, HTMLElement>} */ const old = new Map();
  for (const e of box.children) if (e instanceof HTMLElement && e.dataset['key']) old.set(e.dataset['key'], e);
  let before = box.firstChild;
  for (const e of l) {
    const was = e.dataset['key'] ? old.get(e.dataset['key']) : undefined, same = was && was.tagName === e.tagName ? was : null;
    if (same) {
      for (const a of [...same.attributes]) if (!e.hasAttribute(a.name)) same.removeAttribute(a.name);
      for (const a of e.attributes) if (same.getAttribute(a.name) !== a.value) same.setAttribute(a.name, a.value);
      if ([...e.children].some(k => k instanceof HTMLElement && k.dataset['key'])) renew(same, /** @type {HTMLElement[]} */ ([...e.children]));
      else if (same.innerHTML !== e.innerHTML) same.replaceChildren(...e.childNodes);
    }
    const put = same || e;
    if (put === before) before = before.nextSibling; else box.insertBefore(put, before);
  }
  while (before) { const n = before.nextSibling; before.remove(); before = n; }
}
const STOPS = 'a[href],button,input,select,textarea,summary,iframe,audio[controls],video[controls],[tabindex],[contenteditable=""],[contenteditable=true]';
/** what Tab goes to in an element, in its order. Of a group of radio buttons only the one that is on @param {Element} root @returns {HTMLElement[]} */
function stops(root) {
  const l = /** @type {HTMLElement[]} */ ([...root.querySelectorAll(STOPS)]).filter(e => e.tabIndex >= 0 && !(/** @type {{ disabled?: boolean }} */ (e).disabled) && !e.closest('[inert],[hidden]') &&
    e.getClientRects().length && getComputedStyle(e).visibility === 'visible' && !(e.closest('details:not([open])') && !e.closest('summary')));
  return l.filter(e => {
    if (!(e instanceof HTMLInputElement) || e.type !== 'radio' || !e.name) return true;
    const group = l.filter(q => q instanceof HTMLInputElement && q.type === 'radio' && q.name === e.name && q.form === e.form);
    return e === (group.find(q => /** @type {HTMLInputElement} */ (q).checked) || group[0]);
  });
}
/** a key that is pressed in it is a letter, or moves the caret @param {unknown} e */
const writes = e => !!/** @type {HTMLElement | null} */ (e)?.isContentEditable || !!/** @type {Partial<Element> | null} */ (e)?.matches?.(
  'textarea,select,[contenteditable=""],[contenteditable=true],' +
  'input:not([type=button],[type=checkbox],[type=radio],[type=range],[type=color],[type=submit],[type=reset])');

let serial = 0;
function uniqueId() {
  /** @type {string} */ let id;
  do { id = 'za-' + ++serial; } while (document.getElementById?.(id));
  return id;
}

export { uniqueId, SIGNS, h, renew, sign, stops, writes };
