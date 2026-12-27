// A PAGE OF NOTHING BUT WHAT A HAND TOUCHES: elements, boxes, a clock that is turned by hand, and a pointer that is heard as a browser
// would have it (window first, then down to the thing, then up again). The page's own code for a control runs in it in node.
//   const g = glass(['ui/kit/hold.js', 'ui/kit/plain.js']); g.root.append(el); g.hand('touch').down(el, 10, 10).move(40, 10).up()
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '../..');
class Ears {
  #all = [];
  addEventListener(kind, f, o) { this.#all.push({ kind, f, capture: o === true || !!o?.capture, once: !!o?.once }); }
  removeEventListener(kind, f, o) { const capture = o === true || !!o?.capture; this.#all = this.#all.filter(q => !(q.kind === kind && q.f === f && q.capture === capture)); }
  hear(e, capture) { for (const q of [...this.#all]) if (q.kind === e.type && (capture == null || q.capture === capture) && !e.stoppedNow) { if (q.once) this.#all = this.#all.filter(x => x !== q); q.f.call(this, e); } }
}
class Thing extends Ears {
  constructor(tag, doc) { super(); Object.assign(this, { tagName: tag.toUpperCase(), doc, childNodes: [], parentElement: null, attrs: {}, dataset: {}, box: null, value: '' });
    const props = {}; this.style = { props, setProperty: (k, v) => { props[k] = v; }, getPropertyValue: k => props[k] ?? '' };
    const names = new Set(); this.classList = { add: (...n) => n.forEach(x => names.add(x)), remove: (...n) => n.forEach(x => names.delete(x)), contains: n => names.has(n), toggle: (n, on = !names.has(n)) => { if (on) names.add(n); else names.delete(n); return on; } }; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'class') for (const n of String(v).split(/\s+/)) if (n) this.classList.add(n); if (k === 'value') this.value = String(v); if (k.startsWith('data-')) this.dataset[k.slice(5)] = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  append(...kids) { for (const k of kids) { this.childNodes.push(k); if (k instanceof Thing) { k.remove(); this.childNodes.includes(k) || this.childNodes.push(k); k.parentElement = this; } } }
  remove() { const up = this.parentElement; if (!up) return; if (this.doc.activeElement === this) this.blur(); up.childNodes = up.childNodes.filter(k => k !== this); this.parentElement = null; }
  get lastChild() { return this.childNodes.at(-1); }
  get textContent() { return this.childNodes.map(k => (k instanceof Thing ? k.textContent : String(k))).join(''); }
  set textContent(v) { this.childNodes = [String(v)]; }
  get isConnected() { let e = this; while (e.parentElement) e = e.parentElement; return e === this.doc.body; }
  contains(x) { for (let e = x; e; e = e.parentElement) if (e === this) return true; return false; }
  querySelector(tag) { for (const k of this.childNodes) if (k instanceof Thing) { if (k.tagName === tag.toUpperCase()) return k; const d = k.querySelector(tag); if (d) return d; } return null; }
  getBoundingClientRect() { const b = this.box || this.parentElement?.getBoundingClientRect() || { left: 0, top: 0, width: 0, height: 0 }; return { ...b, right: b.left + b.width, bottom: b.top + b.height, x: b.left, y: b.top }; }
  focus() { const was = this.doc.activeElement; if (was === this) return; this.doc.activeElement = this; was?.hear(new Said('blur')); this.hear(new Said('focus')); }
  blur() { if (this.doc.activeElement === this) { this.doc.activeElement = this.doc.body; this.hear(new Said('blur')); } }
  select() {} setSelectionRange() {} setPointerCapture() {} releasePointerCapture() {}
  dispatchEvent(e) { this.doc.send(this, e); return !e.defaultPrevented; }
}
class Said { constructor(type, more) { Object.assign(this, { type, defaultPrevented: false, cancelable: true, stopped: false, stoppedNow: false }, more); }
  preventDefault() { this.defaultPrevented = true; } stopPropagation() { this.stopped = true; } stopImmediatePropagation() { this.stopped = this.stoppedNow = true; } }

export function glass(files, more = {}) {
  const win = new Ears(), doc = new Ears(); let now = 1000, count = 0, timers = [];
  doc.createElement = t => new Thing(t, doc); doc.createElementNS = (_, t) => new Thing(t, doc); doc.body = doc.documentElement = doc.activeElement = new Thing('body', doc);
  doc.send = (to, e) => { e.target = to; const up = []; for (let x = to; x; x = x.parentElement) up.push(x); const hear = (x, capture) => { if (!e.stopped) { e.currentTarget = x; x.hear(e, capture); } };
    hear(win, true); hear(doc, true); for (const x of [...up].reverse()) if (x !== to) hear(x, true); hear(to); for (const x of up) if (x !== to) hear(x, false); hear(doc, false); hear(win, false); return e; };
  const later = (f, ms = 0) => { timers.push({ n: ++count, at: now + ms, f }); return count; }, forget = n => { timers = timers.filter(t => t.n !== n); };
  /** time goes by, and what was to happen in it does */
  const wait = ms => { const end = now + ms; for (;;) { const t = timers.filter(x => x.at <= end).sort((a, b) => a.at - b.at || a.n - b.n)[0]; if (!t) break; now = Math.max(now, t.at); forget(t.n); t.f(); } now = end; };
  for (const k of ['addEventListener', 'removeEventListener']) win[k] = win[k].bind(win); // (called with no window before them, and by what the window looks like from inside)
  Object.assign(win, { document: doc, setTimeout: later, clearTimeout: forget, requestAnimationFrame: f => later(f, 16), cancelAnimationFrame: forget, performance: { now: () => now }, Event: Said, HTMLElement: Thing, Element: Thing, console,
    getComputedStyle: e => ({ overflowX: 'visible', overflowY: 'visible', ...e.scrolls }) }, more);
  win.window = win.globalThis = win; vm.createContext(win); for (const f of files) vm.runInContext(readFileSync(join(root, f), 'utf8'), win, { filename: f });
  /** one pointer: a mouse, a pen or a finger. A finger's moves are heard as touches too, as a browser has them */
  let ids = 0; const fingers = new Set();
  const hand = (kind = 'mouse') => {
    const id = kind === 'mouse' ? 1 : ++ids + 10; let on = null, x = 0, y = 0, down = false, first = true;
    const say = (type, o = {}) => doc.send(on, new Said(type, { pointerId: id, pointerType: kind, isPrimary: first, button: 0, clientX: x, clientY: y, shiftKey: false, ...o }));
    const me = { get x() { return x; }, get y() { return y; }, get isDown() { return down; },
      down(e, a, b, o) { on = e; x = a; y = b; down = true; if (kind === 'touch') { first = !fingers.size; fingers.add(me); } say('pointerdown', o); return me; },
      /** it goes there, by several small steps as a hand does */
      move(a, b, o, steps = 4) { const [x0, y0] = [x, y]; for (let i = 1; i <= steps && down; ++i) { x = x0 + (a - x0) * i / steps; y = y0 + (b - y0) * i / steps; say('pointermove', o); if (kind === 'touch') doc.send(on, new Said('touchmove', { touches: [...fingers].map(f => ({ clientX: f.x, clientY: f.y })) })); } return me; },
      up(o) { if (down) { down = false; fingers.delete(me); say('pointerup', o); } return me; },
      cancel() { if (down) { down = false; fingers.delete(me); say('pointercancel'); } return me; },
      twice(e, a, b) { for (let i = 0; i < 2; ++i) me.down(e, a, b).up(); say('dblclick'); return me; } };
    return me;
  };
  const key = (k, o) => doc.send(doc.activeElement, new Said('keydown', { key: k, shiftKey: false, altKey: false, metaKey: false, ctrlKey: false, ...o }));
  return { win, doc, root: doc.body, el: t => doc.createElement(t), hand, key, wait };
}
