// A PAGE OF NOTHING BUT WHAT A HAND TOUCHES: elements, boxes, a clock that is turned by hand, and a pointer that is heard as a browser
// would have it (window first, then down to the thing, then up again). The page's own code for a control runs in it in node.
//   const g = glass(['ui/kit/hold.js', 'ui/kit/plain.js']); g.root.append(el); g.hand('touch').down(el, 10, 10).move(40, 10).up()
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { follow } from '../../ui/lib/command-graph/index.js';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '../..');
class Ears {
  #all = [];
  addEventListener(kind, f, o) { this.#all.push({ kind, f, capture: o === true || !!o?.capture, once: !!o?.once }); }
  removeEventListener(kind, f, o) { const capture = o === true || !!o?.capture; this.#all = this.#all.filter(q => !(q.kind === kind && q.f === f && q.capture === capture)); }
  hear(e, capture) {
    for (const q of [...this.#all]) if (q.kind === e.type && (capture == null || q.capture === capture) && !e.stoppedNow) { if (q.once) this.#all = this.#all.filter(x => x !== q); q.f.call(this, e); }
    // (what a script has set as e.onclick hears it too, as in a browser)
    if (capture !== true && !e.stoppedNow) this['on' + e.type]?.(e);
  }
}
// The selectors that the page's own code asks with: a tag, classes, an id, attributes, :not() and :is(), and what is in what.
const outside = (s, mark) => { const parts = ['']; let deep = 0; for (const c of s) { if ('([' .includes(c)) ++deep; if (')]'.includes(c)) --deep; if (c === mark && !deep) parts.push(''); else parts[parts.length - 1] += c; } return parts.map(x => x.trim()).filter(Boolean); };
const PART = /^(?:([\w*-]+)|\.((?:[\w-]|\\.)+)|#([\w-]+)|\[([\w-]+)(?:([$^*~]?=)"?((?:[^"\]\\]|\\.)*)"?)?\]|:([\w-]+)(?:\(((?:[^()]|\([^()]*\))*)\))?)/;
const STATE = { scope: (e, _, from) => e === from, not: (e, s, from) => !some(e, s, from), is: (e, s, from) => some(e, s, from), disabled: e => !!e.disabled || e.getAttribute('disabled') != null,
  'popover-open': e => !!e.popped, 'first-child': e => !e.previousElementSibling, 'last-child': e => !e.nextElementSibling, empty: e => !e.childNodes.length };
const HOW = { '=': (a, v) => a === v, '$=': (a, v) => a.endsWith(v), '^=': (a, v) => a.startsWith(v), '*=': (a, v) => a.includes(v), '~=': (a, v) => a.split(/\s+/).includes(v) };
const camel = k => k.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase());
const plain = s => s.replace(/\\(.)/g, '$1');
function one(e, s, from) {
  for (let left = s; left;) {
    const m = PART.exec(left); if (!m) return false;
    left = left.slice(m[0].length); const [, tag, cls, id, k, op, v, state, inner] = m;
    if (tag && tag !== '*' && e.tagName !== tag.toUpperCase() || cls && !e.classList.contains(plain(cls)) || id && e.id !== id && e.getAttribute('id') !== id) return false;
    if (state && !STATE[state]?.(e, inner, from)) return false;
    if (k) { const a = k.startsWith('data-') ? e.dataset[camel(k)] : e.getAttribute(k); if (a == null || op && !HOW[op](String(a), plain(v))) return false; }
  }
  return true;
}
const some = (e, list, from) => outside(list, ',').some(s => {
  const way = outside(s.replace(/\s*([>+])\s*/g, ' $1 '), ' '), up = (x, i) => {
    if (i < 0) return true;
    const near = way[i] === '>' || way[i] === '+' ? way[i] : '', want = way[near ? i - 1 : i], rest = near ? i - 2 : i - 1;
    if (near) { const y = near === '>' ? x.parentElement : x.previousElementSibling; return !!y && one(y, want, from) && up(y, rest); }
    for (let y = x.parentElement; y; y = y.parentElement) if (one(y, want, from) && up(y, rest)) return true;
    return false;
  };
  return one(e, way.at(-1), from) && up(e, way.length - 2);
});
class Thing extends Ears {
  constructor(tag, doc) { super(); Object.assign(this, { tagName: tag.toUpperCase(), doc, childNodes: [], parentElement: null, attrs: {}, dataset: {}, box: null, value: '' });
    const props = {}; this.style = { props, setProperty: (k, v) => { props[k] = v; }, getPropertyValue: k => props[k] ?? '' };
    const names = new Set(); this.classList = { add: (...n) => n.forEach(x => names.add(x)), remove: (...n) => n.forEach(x => names.delete(x)), contains: n => names.has(n), toggle: (n, on = !names.has(n)) => { if (on) names.add(n); else names.delete(n); return on; } }; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'class') for (const n of String(v).split(/\s+/)) if (n) this.classList.add(n); if (k === 'value') this.value = String(v); if (k.startsWith('data-')) this.dataset[camel(k)] = String(v); }
  removeAttribute(k) { delete this.attrs[k]; if (k.startsWith('data-')) delete this.dataset[camel(k)]; }
  hasAttribute(k) { return k in this.attrs; }
  toggleAttribute(k, on = !(k in this.attrs)) { if (on) this.setAttribute(k, ''); else this.removeAttribute(k); return on; }
  click() { if (!this.disabled) this.doc.send(this, new Said('click', { button: 0, detail: 0 })); }
  showPopover() { this.popped = true; }
  hidePopover() { this.popped = false; }
  scrollIntoView() {}
  get options() { return this.querySelectorAll('option'); }
  get selectedIndex() { return this.chosen ?? Math.max(0, this.options.findIndex(q => q.hasAttribute('selected') || q.selected)); }
  set selectedIndex(i) { this.chosen = i; }
  get selectedOptions() { return this.options.slice(this.selectedIndex, this.selectedIndex + 1); }
  get text() { return this.textContent; }
  cloneNode(deep) { const e = new Thing(this.tagName, this.doc); for (const [k, v] of Object.entries(this.attrs)) e.setAttribute(k, v); if (deep) e.append(...this.childNodes.map(k => k instanceof Thing ? k.cloneNode(true) : k)); return e; }
  getAttribute(k) { return this.attrs[k] ?? null; }
  append(...kids) { for (const k of kids) { this.childNodes.push(k); if (k instanceof Thing) { k.remove(); this.childNodes.includes(k) || this.childNodes.push(k); k.parentElement = this; } } }
  prepend(k) { k.remove(); this.childNodes.unshift(k); k.parentElement = this; }
  remove() { const up = this.parentElement; if (!up) return; if (this.doc.activeElement === this) this.blur(); up.childNodes = up.childNodes.filter(k => k !== this); this.parentElement = null; }
  replaceWith(e) { const up = this.parentElement, i = up.childNodes.indexOf(this); this.remove(); e.remove(); up.childNodes.splice(i, 0, e); e.parentElement = up; }
  prepend(...kids) { const was = this.childNodes; this.childNodes = []; this.append(...kids); this.childNodes.push(...was.filter(k => !kids.includes(k))); }
  get firstChild() { return this.childNodes[0]; }
  get parentNode() { return this.parentElement; }
  get children() { return this.childNodes.filter(e => e instanceof Thing); }
  /** what is put beside E, and E itself in the place of another @param {any} e @param {number} by */
  beside(by, kids) { const up = this.parentElement; if (!up) return; for (const k of kids) if (k instanceof Thing) k.remove(); up.childNodes.splice(up.childNodes.indexOf(this) + by, 0, ...kids); for (const k of kids) if (k instanceof Thing) k.parentElement = up; }
  before(...kids) { this.beside(0, kids); }
  after(...kids) { this.beside(1, kids); }
  replaceWith(...kids) { this.beside(0, kids); if (!kids.includes(this)) this.remove(); }
  insertBefore(k, at) { if (at) at.before(k); else this.append(k); return k; }
  get nextElementSibling() { const l = this.parentElement?.children || []; return l[l.indexOf(this) + 1] || null; }
  get previousElementSibling() { const l = this.parentElement?.children || []; return l[l.indexOf(this) - 1] || null; }
  replaceChildren(...kids) { this.children.forEach(k => k.remove()); this.childNodes = []; this.append(...kids); }
  get lastChild() { return this.childNodes.at(-1); }
  get textContent() { return this.childNodes.map(k => (k instanceof Thing ? k.textContent : String(k))).join(''); }
  set textContent(v) { this.childNodes = [String(v)]; }
  get isConnected() { let e = this; while (e.parentElement) e = e.parentElement; return e === this.doc.body; }
  contains(x) { for (let e = x; e; e = e.parentElement) if (e === this) return true; return false; }
  matches(list) { return some(this, list, this); }
  closest(s) { for (let e = this; e; e = e.parentElement) if (e.matches(s)) return e; return null; }
  querySelectorAll(s, from = this) { return this.children.flatMap(k => [...(some(k, s, from) ? [k] : []), ...k.querySelectorAll(s, from)]); }
  querySelector(s, from = this) { for (const k of this.children) { if (some(k, s, from)) return k; const found = k.querySelector(s, from); if (found) return found; } return null; }
  getClientRects() { return this.isConnected ? [this.getBoundingClientRect()] : []; }
  getBoundingClientRect() { const b = this.box || this.parentElement?.getBoundingClientRect() || { left: 0, top: 0, width: 0, height: 0 }; return { ...b, right: b.left + b.width, bottom: b.top + b.height, x: b.left, y: b.top }; }
  focus() { const was = this.doc.activeElement; if (was === this) return; this.doc.activeElement = this; was?.hear(new Said('blur')); this.hear(new Said('focus')); }
  blur() { if (this.doc.activeElement === this) { this.doc.activeElement = this.doc.body; this.hear(new Said('blur')); } }
  getContext() { return null; }
  select() {} setSelectionRange() {} setPointerCapture() {} releasePointerCapture() {}
  dispatchEvent(e) { this.doc.send(this, e); return !e.defaultPrevented; }
}
class Said { constructor(type, more) { Object.assign(this, { type, defaultPrevented: false, cancelable: true, stopped: false, stoppedNow: false }, more); }
  composedPath() { return [this.target]; } preventDefault() { this.defaultPrevented = true; } stopPropagation() { this.stopped = true; } stopImmediatePropagation() { this.stopped = this.stoppedNow = true; } }

export function glass(files, more = {}) {
  const win = new Ears(), doc = new Ears(); let now = 1000, count = 0, timers = [];
  doc.createElement = t => new Thing(t, doc); doc.createElementNS = (_, t) => new Thing(t, doc); doc.head = new Thing('head', doc); doc.body = doc.documentElement = doc.activeElement = new Thing('body', doc);
  doc.querySelector = s => doc.body.querySelector(s); doc.querySelectorAll = s => doc.body.querySelectorAll(s);
  doc.getElementsByClassName = c => doc.body.querySelectorAll('.' + c); doc.getElementById = id => doc.body.querySelector('#' + id); doc.createTextNode = t => String(t); doc.createDocumentFragment = () => new Thing('fragment', doc); doc.contains = e => doc.body.contains(e);
  doc.send = (to, e) => { e.target = to; const up = []; for (let x = to; x; x = x.parentElement) up.push(x); const hear = (x, capture) => { if (!e.stopped) { e.currentTarget = x; x.hear(e, capture); } };
    hear(win, true); hear(doc, true); for (const x of [...up].reverse()) if (x !== to) hear(x, true); hear(to); for (const x of up) if (x !== to) hear(x, false); hear(doc, false); hear(win, false); return e; };
  const later = (f, ms = 0) => { timers.push({ n: ++count, at: now + ms, f }); return count; }, forget = n => { timers = timers.filter(t => t.n !== n); };
  /** time goes by, and what was to happen in it does */
  const wait = ms => { const end = now + ms; for (;;) { const t = timers.filter(x => x.at <= end).sort((a, b) => a.at - b.at || a.n - b.n)[0]; if (!t) break; now = Math.max(now, t.at); forget(t.n); t.f(); } now = end; };
  for (const k of ['addEventListener', 'removeEventListener']) win[k] = win[k].bind(win); // (called with no window before them, and by what the window looks like from inside)
  Object.assign(win, { document: doc, setTimeout: later, clearTimeout: forget, requestAnimationFrame: f => later(() => f(now), 16), cancelAnimationFrame: forget, performance: { now: () => now }, Event: Said, Node: Thing, HTMLElement: Thing, Element: Thing, console,
    getComputedStyle: e => ({ overflowX: 'visible', overflowY: 'visible', ...e.scrolls }) }, more);
  // (what the browser does by itself with what is moved alone or seen, ui/kit/frames.js: here, nothing)
  const Watch = class { observe() {} unobserve() {} disconnect() {} };
  for (const [k, v] of Object.entries({ IntersectionObserver: Watch, ResizeObserver: Watch, KeyframeEffect: class {}, Animation: class { pause() {} cancel() {} } })) win[k] ??= v;
  win.window = win.globalThis = win;
  vm.createContext(win);
  for (const file of files) {
    const scripts = file === 'ui/kit/plain.js' ? [file, 'ui/surface-kit.js', 'ui/surface-filter-plot.js', 'ui/surface-meters.js'] : [file];
    for (const filename of scripts) vm.runInContext(readFileSync(join(root, filename), 'utf8'), win, { filename });
  }
  /** one pointer: a mouse, a pen or a finger. A finger's moves are heard as touches too, as a browser has them */
  let ids = 0; const fingers = new Set();
  const hand = (kind = 'mouse') => {
    const id = kind === 'mouse' ? 1 : ++ids + 10; let on = null, x = 0, y = 0, down = false, first = true;
    const say = (type, o = {}) => doc.send(on, new Said(type, { pointerId: id, pointerType: kind, isPrimary: first, button: 0, clientX: x, clientY: y, shiftKey: false, ...o }));
    const touch = type => { if (kind === 'touch') doc.send(on, new Said(type, { touches: [...fingers].map(f => f.point()), targetTouches: [...fingers].filter(f => f.point().target === on).map(f => f.point()), changedTouches: [me.point()] })); };
    const me = { point: () => ({ identifier: id, target: on, clientX: x, clientY: y }), get x() { return x; }, get y() { return y; }, get isDown() { return down; },
      down(e, a, b, o) { on = e; x = a; y = b; down = true; if (kind === 'touch') { first = !fingers.size; fingers.add(me); } say('pointerdown', o); touch('touchstart'); return me; },
      /** it goes there, by several small steps as a hand does */
      move(a, b, o, steps = 4) { const [x0, y0] = [x, y]; for (let i = 1; i <= steps && down; ++i) { x = x0 + (a - x0) * i / steps; y = y0 + (b - y0) * i / steps; say('pointermove', o); touch('touchmove'); } return me; },
      up(o) { if (down) { down = false; fingers.delete(me); say('pointerup', o); touch('touchend'); } return me; },
      cancel() { if (down) { down = false; fingers.delete(me); say('pointercancel'); touch('touchcancel'); } return me; },
      twice(e, a, b) { for (let i = 0; i < 2; ++i) me.down(e, a, b).up(); say('dblclick'); return me; } };
    return me;
  };
  const key = (k, o) => doc.send(doc.activeElement, new Said('keydown', { key: k, shiftKey: false, altKey: false, metaKey: false, ctrlKey: false, ...o }));
  return { win, doc, root: doc.body, el: t => doc.createElement(t), hand, key, wait };
}

// A real song and its commands behind the glass. Leave an edit on Redo before each gesture.
export function history(M, D, edit) {
  const song = () => JSON.stringify(M.song);
  const before = song(), depth = D.history.length;
  edit();
  const later = song();
  D.undo();
  if (later === before || song() !== before) throw Error('no edit waiting on Redo');
  return {
    unchanged() { if (song() !== before) throw Error('the song changed'); },
    finish(wrote) {
      const after = song();
      if ((before !== after) !== wrote || D.history.length !== depth + Number(wrote)) throw Error(wrote ? 'expected one edit' : 'unexpected edit');
      if (wrote) { D.undo(); this.unchanged(); }
      D.redo();
      if (song() !== (wrote ? after : later)) throw Error('Redo lost or changed');
    },
  };
}

/** Count the steps actually walked (including the shortest ways back to a state). */
export async function walk(name, rows, machine, start, does, look) {
  let ways = 0, steps = 0;
  const states = new Set();
  for (const c of rows) {
    const m = machine(c);
    Object.keys(m.states).forEach(q => states.add(q));
    const w = await follow({ machine: m, start: () => start(c), does, look });
    if (w.never.length) throw Error('unreachable ' + w.never);
    ways += w.ways; steps += w.steps;
    // Once a gesture has failed it may have left a pointer down. Report the first way to reproduce it.
    if (w.broken.length) {
      const b = w.broken[0];
      console.log('FAIL', JSON.stringify(c), b.way.join(' '), b.why.replace(/\s+/g, ' ').slice(0, 240));
      process.exit(1);
    }
  }
  console.log(`ok   ${name}: ${states.size} states, ${rows.length} settings, ${ways} gestures, ${steps} steps`);
  process.exit(0);
}
