// WHAT A THING IS, SAID WHEN THE POINTER RESTS ON IT: the page's own words in place of the browser's yellow box. Nothing asks for
// it: a thing says what it is as ever, by `title`, by its accessible name, or by the <title> of a drawing, and this shows it.
//
// While the pointer is over a thing its title is taken away, and the browser has nothing to show. It is put back when the
// pointer leaves, so the page, a script and a screen reader find it where it was. A thing whose only name was its title has that
// name meanwhile, and one that has another name is described by it.
//
//   The first waits for the pointer to rest. Along a row of signs the next comes at once
//   It is gone at a press, a drag, a scroll and a key, and a thing that was pressed is quiet until the pointer has left it
//   It shows for the keyboard too, where that goes by Tab or the arrows. A finger has a long press, and no hover
//   It never says what can be read in full on the thing itself
//
// It listens in dialogs, menus and the page's own frames too. Defines window.S88Hint:
//   more(f)   f(element) => { key, line, menu }: what the page knows besides: the key that does the same, a line on what it
//             does, and whether the right button has more for it
//   hide()    there is nothing to say now
(function (/** @type {any} */ root) {
'use strict';
const doc = root.document;
if (!doc) return;
const FIRST = 500, WARM = 400; // (ms: how long it rests before the first, and how long after one the next needs no rest)
const STILL = 4, FROM = 12;    // (px: a hand that rests, and one that has gone on)
const GAP = 8, EDGE = 6, TALL = 108;
const TOLD = 's88_hint_menu', TIMES = 3; // (how often it is said that the right button has more)
const CONTROL = 'button, a[href], summary, select, input, textarea, [role=button], [role=slider], [role=tab], [role=switch], [role=checkbox],'
  + ' [role=radio], [role=option], [role=treeitem], [role^=menuitem]';
const FIELD = 'input, textarea, select, [contenteditable]';
const LISTED = '[role=option], [role=treeitem], [role^=menuitem]'; // (what lies under each other: its words go beside it)

const plain = (/** @type {any} */ s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}%+−-]+/gu, ' ').trim();
/** whether words are among others, as whole words */
const among = (/** @type {string} */ all, /** @type {string} */ few) => !!few && (' ' + all + ' ').includes(' ' + few + ' ');

// ======================================================================= the titles that are taken for now
/** @type {Map<any, { title: string, label?: string, said?: string }>} */ const taken = new Map();
const drawnTitle = (/** @type {any} */ el) => el.ownerSVGElement !== undefined ? el.querySelector(':scope > title') : null;
const named = (/** @type {any} */ el) => el.hasAttribute('aria-label') || el.hasAttribute('aria-labelledby') || el.hasAttribute('alt')
  || !!el.labels?.length || !!el.textContent.trim();
function take(/** @type {any} */ el) {
  const own = drawnTitle(el), title = own ? own.textContent : el.getAttribute('title');
  if (title == null || own && !title) return;
  if (own) own.textContent = ''; else el.removeAttribute('title');
  /** @type {any} */ const was = { title };
  taken.set(el, was);
  if (!title.trim()) return;
  if (!named(el)) el.setAttribute('aria-label', was.label = title);
  else if (title !== el.getAttribute('aria-label') && !el.hasAttribute('aria-describedby') && !el.hasAttribute('aria-description')) el.setAttribute('aria-description', was.said = title);
}
/** put back, unless the page has given it another since */
function give(/** @type {any} */ el) {
  const was = taken.get(el), own = drawnTitle(el);
  if (!was) return;
  taken.delete(el);
  if (was.label != null && el.getAttribute('aria-label') === was.label) el.removeAttribute('aria-label');
  if (was.said != null && el.getAttribute('aria-description') === was.said) el.removeAttribute('aria-description');
  if (own) { if (!own.textContent) own.textContent = was.title; } else if (!el.hasAttribute('title')) el.setAttribute('title', was.title);
}
// (the page may say something new of a thing that the pointer is on: Play has become Stop)
const watch = new MutationObserver(list => {
  for (const { target: el } of list) {
    if (!taken.has(el) || !(/** @type {any} */ (el)).hasAttribute('title')) continue;
    give(el); take(el);
    if (el === at && shown) show(at);
  }
});
/** the things under the pointer, from the innermost outwards, are the ones without a title */
function over(/** @type {any} */ target) {
  const chain = new Set();
  for (let el = target; el?.nodeType === 1; el = el.parentElement) if (el.tagName !== 'IFRAME') chain.add(el);
  watch.disconnect();
  for (const el of [...taken.keys()]) if (!chain.has(el)) give(el);
  for (const el of chain) {
    if (!taken.has(el)) take(el);
    if (taken.has(el)) watch.observe(el, { attributes: true, attributeFilter: ['title'] });
  }
}
const titleOf = (/** @type {any} */ el) => (taken.get(el)?.title ?? drawnTitle(el)?.textContent ?? el.getAttribute('title') ?? '').trim();
const labelOf = (/** @type {any} */ el) => taken.get(el)?.label != null ? '' : (el.getAttribute('aria-label') || '').trim();

// ======================================================================= the words
/** what can be read in full on a thing */
function readable(/** @type {any} */ el) {
  const out = [], w = doc.createTreeWalker(el, 4), range = el.ownerDocument.createRange();
  const cut = (/** @type {any} */ e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0
    && e.ownerDocument.defaultView.getComputedStyle(e).overflowX !== 'visible';
  for (let n = 0; n < 60 && w.nextNode(); ++n) {
    const node = /** @type {any} */ (w.currentNode);
    if (!node.data.trim()) continue;
    range.selectNodeContents(node);
    const r = range.getBoundingClientRect();
    if (r.width < 3 || r.height < 3) continue;
    let whole = true;
    for (let e = node.parentElement; whole && e; e = e === el ? null : e.parentElement) whole = !cut(e);
    if (whole) out.push(node.data);
  }
  return plain(out.join(' '));
}
/** @type {((el: any) => any)[]} */ const knows = [];
/** what is to be said of it: { head, value, key, line, menu }, or null */
function wordsOf(/** @type {any} */ el) {
  let title = titleOf(el), key = '';
  const label = labelOf(el), extra = Object.assign({}, ...knows.map(f => f(el) || {})), seen = readable(el);
  // (some titles end with their key)
  const own = /^(.*\S)\s\((⌘.|Ctrl .|[^\s\w]|[A-Z0-9])\)$/.exec(title);
  if (own) [, title, key] = own;
  key = extra.key || key || el.getAttribute('aria-keyshortcuts') || '';
  const t = plain(title), l = plain(label);
  let head = title || label, line = '';
  // (a row of a list is called by all that is in it, and its title is the last of that)
  if (title.length > 12 && label.length > title.length && label.endsWith(title)) { head = label.slice(0, -title.length).replace(/[\s,.:·]+$/, ''); line = title; }
  else if (t && l && !t.startsWith(l) && !l.startsWith(t)) { head = label; line = title; }
  else if (t && !l && seen && !among(t, seen)) { head = ''; line = title; }
  let value = el.matches('[role=slider], [role=spinbutton]') && el.getAttribute('aria-valuetext') || '';
  if (label && value.startsWith(label + ' ')) value = value.slice(label.length + 1);
  if (among(seen, plain(value))) value = '';
  line = line || extra.line || '';
  if (among(seen, plain(line)) || plain(line) === plain(head)) line = '';
  if (among(seen, plain(head)) && !value && !key) head = '';
  if (key && !head) head = el.textContent.trim();
  const menu = !!extra.menu && told() < TIMES;
  return head || line || menu ? { head, value, key, line, menu } : null;
}
function told() { try { return Number(root.localStorage.getItem(TOLD)) || 0; } catch { return TIMES; } }

/** the thing that the words are about: the innermost that says something of itself, or the control that is pointed at */
function about(/** @type {any} */ target) {
  for (let el = target; el?.nodeType === 1 && !/^(BODY|HTML|IFRAME)$/.test(el.tagName); el = el.parentElement) {
    if (titleOf(el)) return el;
    if (el.matches(CONTROL)) return el.matches(FIELD) ? null : el;
  }
  return null;
}

// ======================================================================= where it stands
/** where something is in the window, also when it is in a frame */
function boxOf(/** @type {any} */ el) {
  const r = el.getBoundingClientRect();
  return outward(el.ownerDocument, { x: r.left, y: r.top, w: r.width, h: r.height });
}
/** a place in a page, as a place in the window */
function outward(/** @type {any} */ page, /** @type {any} */ q) {
  const frame = page === doc ? null : page.defaultView?.frameElement;
  if (!frame) return q;
  const f = boxOf(frame), k = f.w / (frame.clientWidth || f.w || 1);
  return { x: f.x + q.x * k, y: f.y + q.y * k, w: q.w * k, h: q.h * k };
}
const meets = (/** @type {any} */ a, /** @type {any} */ b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
/** beside the thing, clear of the pointer, of what is being written in and of an open menu, and inside the window */
function place(/** @type {any} */ el, /** @type {number} */ w, /** @type {number} */ h) {
  const W = root.innerWidth, H = root.innerHeight, hand = byKey ? null : { x: pointer.x - 6, y: pointer.y - 6, w: 24, h: 30 };
  let b = boxOf(el);
  // (beside a tall fader, where the hand is on it; and beside the hand itself on what is large)
  const tall = b.h > TALL && b.w <= 160;
  if (hand && b.h > TALL) b = tall ? { ...hand, x: b.x, w: b.w } : hand;
  const x = clamp((hand && b.w > 160 ? pointer.x : b.x + b.w / 2) - w / 2, EDGE, W - w - EDGE), y = clamp(b.y + b.h / 2 - h / 2, EDGE, H - h - EDGE);
  const low = Math.max(b.y + b.h + GAP, hand ? hand.y + hand.h : 0);
  const below = { x, y: low, w, h }, above = { x, y: b.y - h - GAP, w, h }, right = { x: b.x + b.w + GAP, y, w, h }, left = { x: b.x - w - GAP, y, w, h };
  const ways = tall || el.matches(LISTED) ? [right, left, below, above] : [below, above, right, left];
  const fits = ways.filter(q => q.x >= EDGE && q.y >= EDGE && q.x + w <= W - EDGE && q.y + h <= H - EDGE);
  const field = doc.activeElement?.matches(FIELD) && doc.activeElement !== el ? [doc.activeElement] : [];
  const clear = [...field, ...menus().filter(m => !m.contains(el))].map(boxOf).concat(hand || []);
  return fits.find(q => !clear.some(c => meets(q, c))) || fits.find(q => !hand || !meets(q, hand)) || null;
}
const menus = () => [...doc.querySelectorAll('.pl-pop')];
/** whether it lies on something dark: the plate is light there, and dark anywhere else */
const onDark = (/** @type {any} */ q) => [[0, 0], [1, 0], [0.5, 0.5], [0, 1], [1, 1]].filter(([x, y]) => dark(q.x + q.w * x, q.y + q.h * y)).length > 3;
function dark(/** @type {number} */ x, /** @type {number} */ y) {
  for (let el = doc.elementFromPoint(x, y); el; el = el.parentElement) {
    const css = root.getComputedStyle(el).backgroundColor, n = css.match(/[\d.]+/g)?.map(Number);
    // (a mixed colour is said from 0 to 1)
    if (n && n.length >= 3 && (n[3] ?? 1) > 0.5) return (n[0] * 0.3 + n[1] * 0.59 + n[2] * 0.11) * (css.startsWith('color(') ? 255 : 1) < 90;
  }
  return false;
}

// ======================================================================= it comes and goes
/** @type {any} */ let box = null;
/** @type {any} */ let at = null; // the thing it is about
/** @type {any} */ let quiet = null; // the thing that was pressed
let shown = false, byKey = false, wait = 0, gone = -1e9, moved = -1e9;
let pointer = { x: 0, y: 0 }, rest = pointer;

function part(/** @type {string} */ tag, /** @type {string} */ text, name = '') {
  const e = doc.createElement(tag);
  e.textContent = text;
  if (name) e.className = name;
  return e;
}
function show(/** @type {any} */ el) {
  wait = 0;
  if (!el?.isConnected || root.S88Plain?.dragging || menus().some(m => !m.contains(el)) && menus().length) return hide();
  const words = wordsOf(el);
  if (!words) return hide();
  if (!box) {
    box = part('div', '', 'hint');
    box.setAttribute('aria-hidden', 'true'); // (a screen reader has the name and the description of the thing itself)
    if (box.showPopover) box.popover = 'manual';
  }
  const { head, value, key, line, menu } = words, top = part('div', '', 'hint-top');
  if (head) top.append(part(head.length > 48 ? 'span' : 'b', head));
  if (value) top.append(part('output', value));
  if (key) top.append(part('kbd', key));
  box.replaceChildren(...[top.firstChild && top, line && part('p', line), menu && part('small', root.S88L10n.t(root.matchMedia?.('(hover: none)').matches ? 'hint-hold' : 'hint-right-button'))].filter(Boolean));
  box.className = 'hint on';
  box.style.left = box.style.top = '0';
  if (!box.isConnected) doc.body.append(box);
  // (last of all that lies over the page, also over a dialog that has come since)
  if (box.popover) { if (box.matches(':popover-open')) box.hidePopover(); box.showPopover(); }
  const q = place(el, Math.ceil(box.offsetWidth), Math.ceil(box.offsetHeight));
  if (!q) return hide();
  box.classList.toggle('light', onDark(q));
  box.style.left = Math.round(q.x) + 'px';
  box.style.top = Math.round(q.y) + 'px';
  if (menu && !shown) try { root.localStorage.setItem(TOLD, String(told() + 1)); } catch { /* (it is said once more) */ }
  shown = true;
  rest = pointer;
}
function hide() {
  root.clearTimeout(wait);
  wait = 0;
  if (!shown && !box?.classList.contains('on')) return;
  if (shown) gone = root.performance.now();
  shown = false;
  box.classList.remove('on');
  if (box.popover && box.matches(':popover-open')) box.hidePopover();
}
/** a sign among others: the next one's words come at once */
const small = (/** @type {any} */ el) => { const b = el.getBoundingClientRect(); return b.width <= 180 && b.height <= 60; };
/** the same thing, though the page may have made it again meanwhile */
const same = (/** @type {any} */ a, /** @type {any} */ b) => a === b || !!a?.dataset?.k && a.dataset.k === b?.dataset?.k && a.tagName === b.tagName;
/** a menu that was pressed may stand open over the page: its name would lie on its own choices */
const inUse = (/** @type {Element} */ el) => !byKey && el.matches('select') && el.ownerDocument.activeElement === el;
function plan(/** @type {any} */ el) {
  root.clearTimeout(wait);
  wait = 0;
  if (!el || same(el, quiet) || inUse(el)) return;
  if (root.performance.now() - gone < WARM && small(el)) show(el); else wait = root.setTimeout(() => show(el), FIRST);
}
function go(/** @type {any} */ el) {
  if (same(el, at)) { at = el; return; }
  hide();
  at = el;
  if (!same(el, quiet)) quiet = null;
  plan(el);
}
/** something else is being done now. What was pressed says no more until the pointer has left it */
function stop(pressed = false) {
  hide();
  gone = -1e9;
  if (pressed) quiet = at; else at = null;
}

const touch = (/** @type {any} */ e) => e.pointerType === 'touch';
/** a page listens: this one, and every frame of ours */
function listen(/** @type {any} */ page) {
  if (!page || page.s88hint) return;
  page.s88hint = true;
  const on = (/** @type {string} */ kind, /** @type {(e: any) => void} */ f) => page.addEventListener(kind, f, { capture: true, passive: true });
  on('pointerover', e => {
    if (touch(e)) return;
    pointer = outward(page, { x: e.clientX, y: e.clientY, w: 0, h: 0 });
    over(e.target);
    if (byKey && shown) return; // (the page went by under a pointer that lies still)
    byKey = false;
    if (!e.buttons) go(about(e.target));
  });
  on('pointermove', e => {
    if (touch(e)) return;
    pointer = outward(page, { x: e.clientX, y: e.clientY, w: 0, h: 0 });
    const far = Math.hypot(pointer.x - rest.x, pointer.y - rest.y);
    if (far <= STILL || e.buttons) return;
    if (byKey) { hide(); byKey = false; at = null; }
    if (!at) { rest = pointer; go(about(e.target)); } else if (!shown) { rest = pointer; plan(at); } else if (far > FROM && boxOf(at).h > TALL) { hide(); gone = -1e9; }
  });
  on('pointerout', e => { if (!e.relatedTarget && !touch(e)) { over(null); if (!byKey) { hide(); at = quiet = null; } } });
  for (const kind of ['pointerdown', 'contextmenu', 'dragstart']) on(kind, () => { moved = -1e9; stop(true); });
  on('wheel', () => stop());
  on('scroll', e => { if (at && e.target.contains?.(at)) stop(); });
  on('keydown', e => { moved = /^(Tab|Arrow|Home$|End$|F6$)/.test(e.key) ? root.performance.now() : -1e9; stop(); });
  // (where the keyboard goes, and not where the page puts it)
  on('focusin', e => {
    if (root.performance.now() - moved > 300 || !e.target.matches?.(':focus-visible')) return;
    const el = about(e.target);
    if (el !== e.target) return;
    byKey = true;
    at = quiet = null;
    go(el);
  });
  on('focusout', () => { if (byKey) hide(); });
  on('load', e => { if (e.target.tagName === 'IFRAME') inside(e.target); });
  page.querySelectorAll('iframe').forEach(inside);
}
const inside = (/** @type {any} */ frame) => { try { listen(frame.contentDocument); } catch { /* (it is not ours) */ } };
listen(doc);
for (const kind of ['blur', 'resize']) root.addEventListener(kind, hide);

root.S88Hint = { show, more: (/** @type {(el: any) => any} */ f) => { knows.push(f); }, hide };
})(window);
