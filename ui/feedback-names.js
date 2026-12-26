// WHICH THING OF THE PAGE A COMMENT IS ABOUT (docs/FEEDBACK.md): what is under a point, what it is called and where it is, and how
// it is found again. It reads what the page says of itself to a screen reader, so a thing that has a name there has the same
// name here. A drawing that knows what is where in it says so: canvas.feedbackAt = (x, y) => name, x and y from its corner.
// It looks into the page's own frames too. Defines window.S88FeedbackNames.
(function (root) {
'use strict';
const msg = root.S88L10n.t;
const CONTROL = 'button, a[href], input, select, textarea, summary, canvas, video, img, [data-k], [role=slider], [role=button], [role=tab],'
  + ' [role=treeitem], [role=option], [role=switch], [role=checkbox], [role=menuitem], [role=menuitemradio], [role=separator]';
const HEADS = ':scope > :is(h1, h2, h3, h4, legend, header), :scope > header :is(h1, h2, h3, h4, b), :scope > section > header :is(h3, h4, b)';
const short = s => {
  // (the signs of the music fonts are no words)
  const text = String(s || '').replace(/[\ue000-\uf8ff]/g, '').replace(/\s+/g, ' ').trim();
  return text.length > 70 ? text.slice(0, 68).replace(/\s+\S*$/, '') + '…' : text;
};
/** what is written in something, without what is written on the controls in it */
function textIn(el) {
  const out = [], own = el.matches('button, a'), w = el.ownerDocument.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, node =>
    node.nodeType === 3 ? NodeFilter.FILTER_ACCEPT
      : node.matches('select, textarea, script, style, svg, [hidden], [aria-hidden=true]' + (own ? '' : ', button')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP);
  while (w.nextNode()) out.push(w.currentNode.data);
  return short(out.join(' '));
}
/** the parent, and from the top of a frame the frame itself */
const above = el => el.parentElement || el.getRootNode().host || el.ownerDocument.defaultView?.frameElement || null;
/** the page's own body. That of a frame is only one more thing on the way out */
const outermost = el => el.ownerDocument === document && el.matches('html, body');
/** where something is in the window of the page, also when it is in a frame */
function boxOf(el) {
  const r = el.getBoundingClientRect(), frame = el.ownerDocument.defaultView?.frameElement;
  if (!frame) return { x: r.left, y: r.top, w: r.width, h: r.height };
  const f = boxOf(frame), k = f.w / (frame.clientWidth || f.w || 1);
  return { x: f.x + r.left * k, y: f.y + r.top * k, w: r.width * k, h: r.height * k };
}
/** the part of it that is seen: what scrolls round it hides the rest */
function seenOf(el) {
  let { x, y, w, h } = boxOf(el);
  for (let e = above(el); e; e = above(e)) {
    if (e.matches('html, body')) continue;
    if (e.tagName !== 'IFRAME' && e.ownerDocument.defaultView.getComputedStyle(e).overflow === 'visible') continue;
    const b = boxOf(e), right = Math.min(x + w, b.x + b.w), low = Math.min(y + h, b.y + b.h);
    x = Math.max(x, b.x);
    y = Math.max(y, b.y);
    w = Math.max(0, right - x);
    h = Math.max(0, low - y);
  }
  return [x, y, w, h].map(Math.round);
}
/** the page inside a frame, if it is one of ours */
const inside = frame => { try { return frame.contentDocument?.body ? frame.contentDocument : null; } catch { return null; } };

/** the deepest element at a point, under whatever NOT says is not of the page */
function under(x, y, not = () => false, doc = document) {
  const el = doc.elementsFromPoint(x, y).find(e => !not(e));
  const within = el?.tagName === 'IFRAME' && inside(el);
  if (!within) return el || null;
  const r = el.getBoundingClientRect(), k = r.width / (el.clientWidth || r.width || 1);
  return under((x - r.left) / k, (y - r.top) / k, not, within) || el;
}

// ======================================================================= names
/** the name that an element has, as a screen reader would say it */
function nameOf(el) {
  const said = el.getAttribute('aria-label');
  // (a long one has its help after its name)
  if (said) return short(said.length > 50 ? said.split(/[.:]\s/)[0] : said);
  const by = el.getAttribute('aria-labelledby')?.split(/\s+/).map(id => el.ownerDocument.getElementById(id)?.textContent).join(' ');
  if (by?.trim()) return short(by);
  if (el.labels?.length) return textIn(el.labels[0]);
  if (el.matches('select, canvas, video')) return short(el.title);
  if (el.matches('button, a, summary, [role]:not([role=group], [role=region], [role=tabpanel], [role=dialog])')) {
    // (a card is called by its title, and not by all that is on it)
    const title = el.querySelector('strong, b, h3, h4'), text = textIn(el), called = title && text.length > 40 && textIn(title);
    if (called || text) return called || text;
  }
  return short(el.getAttribute('alt') || el.title || el.getAttribute('placeholder') || el.querySelector?.(':scope > svg > title')?.textContent);
}
/** the name of something that holds others: its own, or its heading */
function holder(el) {
  if (el.matches('[role=tree], [role=tablist], .pl-seg')) return '';
  if (el.hasAttribute('aria-label')) return nameOf(el);
  if (el.dataset.t != null && el.matches('.head, .track')) return trackOf(el.dataset.t);
  if (el.matches('section, article, fieldset, dialog, details, [data-card], [role=group], [role=region], [role=dialog]')) {
    const head = el.querySelector(HEADS);
    if (head) return textIn(head);
  }
  return '';
}
const trackOf = t => {
  const track = root.S88?.song?.tracks?.[t];
  return track ? root.S88Surface?.page?.g?.nice(track.name) || track.name : '';
};
const isText = el => el.matches('p, li, h1, h2, h3, h4, h5, h6, td, th, dt, dd, label, output, figcaption, b, strong, small, em, code, span, text')
  && !!textIn(el);
/** what sort of control it is, where its name alone does not say */
function sorted(el, name) {
  if (el.matches('[role=slider]')) {
    const knob = /knob|dial/i.test(el.className + ' ' + (el.firstElementChild?.className || ''));
    return knob ? msg('feedback-knob', { name }) : msg('feedback-slider', { name });
  }
  return name;
}

/** the thing that an element belongs to: a control, or the text that was pressed, or what holds it. null: only the screen */
function thingOf(el) {
  let words = null, drawing = null;
  for (let e = el; e && !outermost(e); e = above(e)) {
    if (e.tagName === 'IFRAME') return drawing || words;
    if (typeof e.feedbackAt === 'function') return e;
    if (e.matches(CONTROL) && nameOf(e)) return words && e.matches('[data-k]') && !e.matches('button, [role]') ? words : e;
    if (e.matches('canvas')) { drawing = e; continue; }
    if (!words && isText(e) && !e.querySelector('div, p, section, button')) words = e;
    if (holder(e)) return words || drawing || (e.matches('.za-f, .s88-start') ? null : e);
  }
  return words || drawing;
}
const drawn = el => typeof el.feedbackAt === 'function' || el.matches('canvas, :not(button):has(> canvas)');

// ======================================================================= finding it again
/** the marks by which an element is known among those around it, best first */
function mark(el) {
  if (el.tagName === 'IFRAME') return 'frame';
  const d = el.dataset, label = el.getAttribute('aria-label');
  if (d.k) return 'k ' + d.k;
  if (d.card) return 'card ' + d.card;
  if (d.id) return 'id ' + d.id;
  if (d.t != null && el.matches('.head, .track')) return (el.matches('.head') ? 'head ' : 'track ') + d.t;
  if (d.in) return 'in ' + d.in;
  return label ? 'name ' + label : '';
}
const quoted = s => '"' + s.replace(/["\\]/g, '\\$&') + '"';
const SELECT = {
  k: v => `[data-k=${quoted(v)}]`, card: v => `[data-card=${quoted(v)}]`, id: v => `[data-id=${quoted(v)}]`, in: v => `[data-in=${quoted(v)}]`,
  head: v => `.head[data-t=${quoted(v)}]`, track: v => `.track[data-t=${quoted(v)}]`, name: v => `[aria-label=${quoted(v)}]`,
};
const seen = el => el.getClientRects().length > 0;
/** the way to it from the outside in, by those marks. What has none is counted: the third button of what is around it */
function pathTo(el) {
  const path = [];
  for (let e = el; e && !outermost(e); e = above(e)) { const m = mark(e); if (m) path.unshift(m); }
  if (!mark(el)) {
    let around = above(el);
    while (around && !mark(around) && !outermost(around)) around = above(around);
    const tag = el.tagName.toLowerCase(), scope = around?.tagName === 'IFRAME' ? el.ownerDocument : around || document;
    path.push('nth ' + tag + ' ' + [...scope.querySelectorAll(tag)].indexOf(el));
  }
  return path.slice(-24);
}
/** what a step can mean inside SCOPE, what is seen first */
function step(scope, words) {
  const [sort, ...rest] = words.split(' '), value = rest.join(' ');
  try {
    if (sort === 'nth') return [scope.querySelectorAll(rest[0])[Number(rest[1])]].filter(Boolean);
    const all = [...scope.querySelectorAll(sort === 'frame' ? 'iframe' : SELECT[sort](value))];
    return [...all.filter(seen), ...all.filter(e => !seen(e))].slice(0, 12);
  } catch { return []; /* (a step that nobody here has written) */ }
}
/** what is at the end of that way now. Two things can have one name, so each is tried until the rest of the way fits. When it
 * leads nowhere, a step that is not there any more is passed over, but the last one has to be @param {string[]} path */
const find = path => along(path, document, false) || along(path, document, true);
function along(path, scope, loosely) {
  const [first, ...rest] = path;
  if (!first) return null;
  for (const el of step(scope, first)) {
    if (!rest.length) return seen(el) ? el : null;
    const end = along(rest, el.tagName === 'IFRAME' ? inside(el) || el : el, loosely);
    if (end) return end;
  }
  return loosely && rest.length ? along(rest, scope, true) : null;
}

// ======================================================================= all of it
/** what a comment about EL keeps. at: where in the window it was pressed. there: what the page knows to be at that point of EL
 * @param {Element} el @param {{ x: number, y: number } | null} [at] @param {(el: Element, x: number, y: number) => string} [there] */
function describe(el, at = null, there = () => '') {
  const box = boxOf(el), share = at && drawn(el) && box.w && box.h ? [(at.x - box.x) / box.w, (at.y - box.y) / box.h] : null;
  let name = nameOf(el) || holder(el) || textIn(el) || msg('feedback-picture');
  if (share) {
    const r = el.getBoundingClientRect(), x = share[0] * r.width, y = share[1] * r.height;
    try { name = short(el.feedbackAt?.(x, y) || there(el, x, y)) || name; } catch { /* (it does not know) */ }
  }
  name = sorted(el, name);
  // (what it is in, the nearest two that say something new)
  const around = [];
  for (let e = above(el); e && !outermost(e) && around.length < 2; e = above(e)) {
    if (e.matches('.za-f, .s88-start')) break;
    const n = holder(e), had = [name, ...around].map(q => q.toLowerCase());
    if (n && n.length < 40 && !had.some(q => q === n.toLowerCase() || q.startsWith(n.toLowerCase() + ' '))) around.unshift(n);
  }
  return {
    name: [...around, name].filter(Boolean).join(', '), k: el.dataset.k || undefined, path: pathTo(el),
    box: seenOf(el), ...(share ? { at: share.map(v => Math.round(v * 1000) / 1000) } : {}),
  };
}

root.S88FeedbackNames = { under, thingOf, nameOf, holder, describe, find, boxOf, seenOf, above, inside };
})(window);
