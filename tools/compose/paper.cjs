// A PAGE WITH NO BROWSER: just enough of a document for the page's own files to draw in, and a hand to work what they drew. The
// buttons, the fields and what comes of them are the page's own code. Only where a thing stands is about right: one line after
// another, as wide as its words, in a window as high as the drawer is on a desk of 1440 by 900 (PHONE=1: 390 by 844).
//   const p = paper(b, () => [elements]); p.press('vocal.apply'); p.type('vocal.words.0', 'one two'); p.pick('vocal.beats', 2)
// b: what session.cjs begin() gives. A thing is named by its data-k, as the page's own tests name it.
'use strict';
const PHONE = !!process.env.PHONE, VIEW = PHONE ? { x: 0, y: 420, w: 390, h: 380 } : { x: 20, y: 500, w: 1400, h: 380 };
const LINE = 36, INLINE = new Set(['button', 'select', 'input', 'span', 'b', 'i', 'small', 'label', 'output', 'u', 'q', 'svg', 'kbd', 'strong', 'em', 'path', 'option']);
const camel = s => s.replace(/-(\w)/g, (_, c) => c.toUpperCase()), nothing = () => {};

class Node {
  constructor(tag) {
    Object.assign(this, { tag, attrs: {}, kids: [], parentElement: null, heard: {}, dataset: new Proxy({}, { set: (o, k, v) => { o[k] = String(v); this.attrs['data-' + k.replace(/[A-Z]/g, c => '-' + c.toLowerCase())] = o[k]; return true; } }), disabled: false, value: '', scrollTop: 0, scrollLeft: 0, rect: { x: 0, y: 0, w: 0, h: 0 } });
    const set = new Set(), sync = f => (...a) => { const r = f(...a); this.attrs.class = [...set].join(' '); return r; };
    this.classList = { add: sync((...a) => a.forEach(c => set.add(c))), remove: sync((...a) => a.forEach(c => set.delete(c))), contains: c => set.has(c), set: sync(v => { set.clear(); v.split(/\s+/).filter(Boolean).forEach(c => set.add(c)); }),
      toggle: sync((c, on = !set.has(c)) => { if (on) set.add(c); else set.delete(c); return on; }) };
    this.style = new Proxy({ setProperty(k, v) { this[k] = v; }, removeProperty(k) { delete this[k]; } }, {});
  }
  get tagName() { return this.tag.toUpperCase(); } get className() { return this.attrs.class || ''; } set className(v) { this.classList.set(v); }
  get children() { return this.kids.filter(k => k instanceof Node); } get firstChild() { return this.kids[0] ?? null; } get lastChild() { return this.kids.at(-1) ?? null; } get parentNode() { return this.parentElement; }
  get options() { return this.all().filter(e => e.tag === 'option'); }
  get selectedIndex() { return this.chosen ?? Math.max(0, this.options.findIndex(o => 'selected' in o.attrs)); } set selectedIndex(i) { this.chosen = i; }
  get isConnected() { let e = this; while (e.parentElement) e = e.parentElement; return e === document.body; }
  get textContent() { return this.kids.map(k => k instanceof Node ? k.textContent : k).join(''); } set textContent(t) { this.replaceChildren(String(t ?? '')); }
  set innerHTML(t) { this.html = t; } get innerHTML() { return this.html || ''; }
  get offsetTop() { return this.rect.y - (this.parentElement?.rect.y || 0); } get offsetWidth() { return this.rect.w; } get offsetHeight() { return this.rect.h; } get clientWidth() { return this.rect.w; } get clientHeight() { return this.rect.h; }
  setAttribute(k, v) { v = String(v); this.attrs[k] = v; if (k === 'class') this.classList.set(v); else if (k.startsWith('data-')) this.dataset[camel(k.slice(5))] = v; else if (k === 'disabled') this.disabled = true; else if (k === 'value') this.value = v; }
  getAttribute(k) { return this.attrs[k] ?? null; } hasAttribute(k) { return k in this.attrs; } removeAttribute(k) { delete this.attrs[k]; }
  append(...l) { for (const c of l.flat()) { if (c instanceof Node) { c.remove(); c.parentElement = this; } this.kids.push(c instanceof Node ? c : String(c)); } }
  replaceChildren(...l) { for (const k of this.children) k.parentElement = null; this.kids = []; this.append(...l); }
  replaceWith(e) { const p = this.parentElement, i = p.kids.indexOf(this); e.parentElement = p; p.kids[i] = e; this.parentElement = null; }
  remove() { const p = this.parentElement; if (p) p.kids.splice(p.kids.indexOf(this), 1); this.parentElement = null; }
  contains(e) { for (; e; e = e.parentElement) if (e === this) return true; return false; }
  addEventListener(k, f) { (this.heard[k] ||= new Set()).add(f); } removeEventListener(k, f) { this.heard[k]?.delete(f); }
  /** told to this and to all it is in, until somebody stops it */
  dispatchEvent(ev) {
    let stop = false; const own = !['blur', 'focus', 'typed'].includes(ev.type);
    const e = Object.assign(ev instanceof Event ? { type: ev.type } : ev, { target: this, preventDefault() { e.defaultPrevented = true; }, stopPropagation() { stop = true; }, stopImmediatePropagation() { stop = true; } });
    for (let at = this; at && !stop; at = own ? at.parentElement : null) { e.currentTarget = at; for (const f of [...at.heard[e.type] || []]) f(e); }
    return !e.defaultPrevented;
  }
  click() { if (!this.disabled) this.dispatchEvent({ type: 'click', detail: 0 }); }
  focus() { const was = document.activeElement; if (was === this) return; document.activeElement = this; was?.dispatchEvent?.({ type: 'blur' }); this.dispatchEvent({ type: 'focus' }); }
  blur() { if (document.activeElement !== this) return; document.activeElement = document.body; this.dispatchEvent({ type: 'blur' }); }
  select() { this.selectionStart = 0; this.selectionEnd = this.value.length; } setSelectionRange(a, b) { this.selectionStart = a; this.selectionEnd = b; }
  setPointerCapture() {} releasePointerCapture() {} hasPointerCapture() { return false; } getClientRects() { return [this.rect]; } scrollIntoView() {}
  getBoundingClientRect() { const { x, y, w, h } = this.rect; return { x, y, left: x, top: y, right: x + w, bottom: y + h, width: w, height: h }; }
  getContext() { return new Proxy({ measureText: t => ({ width: String(t).length * 7 }) }, { get: (o, k) => o[k] ?? nothing, set: () => true }); }
  all() { return this.children.flatMap(k => [k, ...k.all()]); }
  matches(q) { return q.split(',').some(one => { const parts = one.trim().split(/\s+/), fits = (e, s) => [...s.matchAll(/^[\w-]+|\.[\w-]+|\[([\w-]+)(?:=["']?([^\]"']*)["']?)?\]/g)].every(m => m[0][0] === '.' ? e.classList.contains(m[0].slice(1)) : m[0][0] === '[' ? m[2] === undefined ? m[1] in e.attrs : e.attrs[m[1]] === m[2] : e.tag === m[0]);
    if (!fits(this, parts.at(-1))) return false; let e = this.parentElement; for (const s of parts.slice(0, -1).reverse()) { while (e && !fits(e, s)) e = e.parentElement; if (!e) return false; e = e.parentElement; } return true; }); }
  closest(q) { for (let e = this; e; e = e.parentElement) if (e.matches(q)) return e; return null; }
  querySelectorAll(q) { return this.all().filter(e => e.matches(q)); } querySelector(q) { return this.querySelectorAll(q)[0] ?? null; }
}

/** each thing in E is put in its place, W wide from X, Y @returns {number} how high it is */
function lay(e, x, y, w) {
  const block = k => k instanceof Node && !INLINE.has(k.tag), kids = e.kids, slider = e.attrs.role === 'slider' && e.classList.contains('rg');
  if (slider || !kids.some(k => k instanceof Node) || ['button', 'select'].includes(e.tag)) {
    const wide = slider ? Math.min(360, w) : ['textarea', 'canvas', 'p'].includes(e.tag) ? w : e.tag === 'input' ? 120 : Math.min(w, (e.tag === 'select' ? 14 : e.textContent.length) * 7.5 + 20);
    e.rect = { x, y, w: wide, h: e.tag === 'textarea' ? 24 * (+e.attrs.rows || 2) : LINE };
    for (const k of e.children) k.rect = { ...e.rect };
    return e.rect.h;
  }
  let at = x, line = y, tall = 0;
  for (const k of kids) {
    if (!(k instanceof Node)) { at += k.length * 7; continue; }
    if (block(k)) { if (at > x) line += tall + 6; line += lay(k, x, line, w) + 6; at = x; tall = 0; continue; }
    let h = lay(k, at, line, w);
    if (at + k.rect.w > x + w && at > x) { line += tall + 6; at = x; tall = 0; h = lay(k, at, line, w); }
    at += k.rect.w + 8; tall = Math.max(tall, h);
  }
  const h = line + tall - y;
  e.rect = { x, y, w: INLINE.has(e.tag) ? Math.max(0, at - x) : w, h };
  return h;
}

function paper(b, make, name = 'page') {
  const { H } = b, body = new Node('body'), hand = b.C.hand;
  if (typeof document === 'undefined' || !document.paper) {
    global.document = { paper: true, body, head: new Node('head'), documentElement: Object.assign(new Node('html'), { lang: 'en' }), activeElement: body, createElement: t => new Node(t), createElementNS: (_, t) => new Node(t), addEventListener: nothing, removeEventListener: nothing, dispatchEvent: nothing,
      querySelector: q => body.querySelector(q), querySelectorAll: q => body.querySelectorAll(q), getElementById: () => null };
    global.Node = Node;
    global.matchMedia = q => ({ matches: PHONE && /coarse|max-width/.test(q), addEventListener: nothing });
    global.getComputedStyle = () => ({ fontFamily: 'x', getPropertyValue: () => '' }); global.innerWidth = PHONE ? 390 : 1440; global.innerHeight = PHONE ? 844 : 900;
    global.CSS ||= { escape: s => s }; global.DOMRect ||= class { constructor(x, y, w, h) { Object.assign(this, { x, y, left: x, top: y, width: w, height: h, right: x + w, bottom: y + h }); } };
  }
  const root = document.body, box = new Node('div'), seen = new Map(); let top = 0, dirty = true, keys = 0, held = null;
  root.append(box);
  /** made again as the page paints: what has the keyboard keeps it, unless words are being typed in it (ui/surface.js paint) */
  const paint = () => { if (window.S88Plain.typing?.isConnected) { dirty = true; return; } const k = document.activeElement?.dataset?.k; box.replaceChildren(...make().flat(4).filter(e => e instanceof Node)); dirty = false; if (k) { const e = find(k); if (e) document.activeElement = e; } };
  const find = k => root.querySelectorAll('[data-k]').find(e => e.dataset.k === k) || root.all().find(e => ['button', 'a'].includes(e.tag) && (e.textContent.trim() === k || e.attrs['aria-label'] === k)) || null;
  const tidy = () => { if (dirty) paint(); lay(root, VIEW.x, VIEW.y, VIEW.w); };
  let keeps = false; // (the press was told not to take the focus)
  hand.put(name, {
    box: () => VIEW,
    point: ({ k, to = 0.5 }) => { tidy(); const e = find(k); return e && { x: e.rect.x - VIEW.x + e.rect.w * to, y: e.rect.y - VIEW.y + e.rect.h / 2 - top }; },
    down(e) { held = seen.get('now'); if (held && !held.disabled) { const at = { ...e, clientY: e.clientY + top }; keeps = [held.dispatchEvent({ ...at, type: 'pointerdown' }), held.dispatchEvent({ ...at, type: 'mousedown' })].includes(false); held.moved = false; } },
    move(e) { if (held) { held.moved = true; H.winH.pointermove?.({ ...e, type: 'pointermove' }); } },
    up(e) { const t = held; held = null; if (!t) return; H.winH.pointerup?.({ ...e, type: 'pointerup' }); t.dispatchEvent({ ...e, type: 'pointerup' }); if (t.disabled) { hand.shut = t.dataset.k; return; } if (!t.moved) { if (!keeps && document.activeElement !== t) (/^(button|input|textarea|select)$/.test(t.tag) ? t : root).focus ? t.focus() : 0; t.dispatchEvent({ ...e, type: 'click', detail: 1 }); } },
    scroll: (x, y) => { top = Math.max(0, top + y); },
  });
  const settle = async () => { for (let i = 0; i < 6; ++i) { await H.tick(3); H.wait(60); } H.frames(2); await H.tick(2); if (dirty) paint(); p.after?.(); };
  const aim = k => { tidy(); const e = find(k); seen.set('now', e); if (e) hand.reach(name, { k }); return e; };
  const p = {
    root, find, paint, settle, after: null, get keys() { return keys; }, set keys(n) { keys = n; },
    /** a press on a thing, by its name or its words. False: it is not there, or it is shut */
    async press(k) { const e = aim(k), l = hand.press(name, { k }); if (e?.disabled) Object.assign(l, { ok: false, why: e.attrs.title || 'It is off' }); await settle(); return !!e && !e.disabled; },
    /** a slider is drawn to a value */
    async drag(k, value) { const e = aim(k); if (!e) { hand.press(name, { k }); return false; } const lo = +e.attrs['aria-valuemin'], hi = +e.attrs['aria-valuemax'], at = v => (v - lo) / (hi - lo); hand.drag(name, { k, to: at(+e.attrs['aria-valuenow']) }, { k, to: at(value) }); await settle(); return +find(k)?.attrs['aria-valuenow']; },
    /** one of a list: the list, and the choice */
    async pick(k, i) { const e = aim(k); hand.press(name, { k }); if (!e) return false; e.selectedIndex = typeof i === 'string' ? e.options.findIndex(o => o.textContent === i || o.attrs.value === i) : i; hand.saw({ hand: 'press', on: 'choice', at: { k }, travel: 60 }, () => e.dispatchEvent({ type: 'change' })); await settle(); return true; },
    /** words typed in a field: AS what it holds after, HOW MANY keys that took (none: all of it was typed; a paste is 1). The field is left by what is pressed next */
    async type(k, as, many = as.length) { let e = find(k); if (!e) { hand.press(name, { k }); return false; } if (document.activeElement !== e) { aim(k); hand.press(name, { k }); e = find(k); } keys += many; e.value = as; hand.saw({ hand: 'type', on: 'keyboard', by: many }, () => e.dispatchEvent({ type: 'input' })); await H.tick(2); H.wait(400); await settle(); return true; },
    /** a key of the keyboard, to what has it */
    async key(key, more = {}) { ++keys; const e = document.activeElement; hand.saw({ hand: 'key', on: 'keyboard', by: key }, () => e?.dispatchEvent?.({ type: 'keydown', key, ...more })); await settle(); },
    /** what can be read and pressed, for eyes */
    see() { tidy(); return root.all().filter(e => e.dataset.k || e.tag === 'p').map(e => `${e.dataset.k || '·'} ${e.disabled ? '(off) ' : ''}${(e.textContent || e.value).slice(0, 90)}`); },
  };
  return p;
}
module.exports = { paper, PHONE };
