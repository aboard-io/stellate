// @ts-check
// THE MAP ON A PAGE: a canvas, a clock and hands. Everything that is decided is in model.js, and everything a hand does is one of commands.js; this turns a page's
// events into those, draws what the model gives, and puts a locked thing's elements over the canvas, at a scale of 1 and on whole pixels. MIT
//   const map = create(el, { source, traits: s => ({ width, height, scroll, zoom }), mount: (node, box) => ({ close() }) })
import { createWheelClassifier } from '../surface/camera.js';
import { guided } from './commands.js';
import * as GL from './gl.js';
import * as A from './math.js';
import * as Model from './model.js';
const REST = 180;
/** so long nobody has seen the map, in ms, and the graphics processor lets go of its pictures */ const LONG = 20000;
/** what is drawn over the map, under the held names of its rows and columns, but for what is to be on top @param {readonly Over[]} list @param {readonly Over[]} over @param {number} names */
const under = (list, over, names) => over.length ? [...list.slice(0, names), ...over.filter(q => !q.top), ...list.slice(names), ...over.filter(q => q.top)] : list;
/** @typedef {import('./index.js').View} View */
/** @typedef {import('./index.js').Op} Op */
/** @typedef {import('../../../types/data.js').Json} Json */
/** @typedef {import('./src/draw/ops.js').DrawerOptions} DrawerOptions */
/** @typedef {import('./src/draw/ops.js').Drawer & { rest?: () => void }} Drawer */
/** @typedef {import('./model.js').Model} Model */
/** @typedef {import('./model.js').Opened} Opened */
/** @typedef {{ x: number, y: number }} Point */
/** a mark over the map. top: over the held names too @typedef {Op & { top?: boolean }} Over */
/** what a page has put in an open thing. scale: whether that is zoomed all the way out @typedef {{ close?: () => void, scale?: () => boolean }} Mounted */
/** an address, read. eye: a place over the thing, and how wide @typedef {{ id: string, lock: boolean, eye: [x: number, y: number, wide: number] | null, how: URLSearchParams }} Address */
/** how the map is worked by a page
 * @typedef {{ readonly drawn: readonly Over[], readonly model: Model, setBrowser: (on: boolean) => void, wake: () => void, lively: () => void, watch: (f: (now: number) => void) => () => void,
 *   run: (id: string, a?: Json) => string | boolean, readonly stats: { frames: number, work: number[], holes: number, ops: number }, readonly draw: Drawer, restore: (hash: string) => boolean,
 *   readonly lock: Model['lock'], readonly commands: Model['commands'], can: Model['can'], readonly el: HTMLElement, go: (id: string, q?: { now?: boolean, lock?: boolean, share?: number, ms?: number }) => Promise<boolean>,
 *   fly: (v: View) => void, home: () => string | boolean, out: () => string | boolean, look: (v: View) => string | boolean, settle: () => Promise<void>, rest: (on: boolean) => void, stay: () => void,
 *   readonly space: Model['space'], readonly scene: Model['scene'], readonly view: View, readonly size: { w: number, h: number }, readonly ready: boolean, readonly moving: boolean, readonly chosen: string | null,
 *   readonly heat: Model['heat'], find: Model['find'], color: (name: string) => string | boolean, facing: Model['facing'], close: () => void }} Atlas */
/** @typedef {Omit<import('./model.js').Options, 'measure' | 'unit' | 'woke' | 'say' | 'moved' | 'still' | 'live' | 'wait' | 'lock'> & { mount?: ((n: Opened['n'], box: HTMLElement, map: Atlas) => Mounted | null | void) | undefined,
 *   words?: Record<string, string> | undefined, address?: boolean | ((hash: string) => void) | undefined, plain?: boolean | undefined, draw?: ((canvas: HTMLCanvasElement, o: DrawerOptions) => Drawer) | undefined, layer?: string | undefined,
 *   moved?: ((m: Atlas) => void) | undefined, told?: ((words: string) => void) | undefined,
 *   over?: ((shown: Model['scene']['shown'], size: { w: number, h: number }, map: Atlas, list: readonly Op[]) => readonly Over[]) | undefined }} Options */
/** @param {HTMLElement} el @param {Options} o
 * hosted: the page shows what is opened, in elements of its own, over the map. The map only goes there and back, and takes no focus. mount says that it has arrived.
 * use, engine: plug-ins of the page's own, or the engine that has the map in it (model.js)
 * icon: the sign of a kind of thing, a path in a square of 24. look: a theme made ready (src/look/compile.js); without one, ground says which. told: hears what is said. over: more to draw, over the map (marks.js) @returns {Atlas} */
function create(el, o) {
  const words = Object.assign({ close: 'Close', letGo: 'Let go to leave', map: 'Map' }, o.words), top = o.top || 0, still = matchMedia('(prefers-reduced-motion: reduce)');
  const cv = document.createElement('canvas'), box = document.createElement('div'), say = document.createElement('div'), hint = document.createElement('div');
  el.classList.add('atlas'); cv.className = 'atlas-cv'; cv.setAttribute('aria-hidden', 'true'); box.className = 'atlas-lock'; box.hidden = true; say.className = 'atlas-say'; say.setAttribute('role', 'status'); hint.className = 'atlas-hint'; hint.hidden = true; el.tabIndex = 0; el.setAttribute('role', 'application'); el.setAttribute('aria-label', words.map); el.append(cv, box, hint, say);
  const draw = (o.draw || GL.create)(cv, { woke: () => wake(), measured: () => m.forget(), ...(o.plain ? { plain: true } : {}), ...(o.look ? { look: { paints: o.look.names, type: o.look.type } } : {}) }), stats = { frames: 0, work: /** @type {number[]} */ ([]), holes: 0, ops: 0 };
  let asked = false, next = 0, shut = false, begun = false, due = false, drawn = /** @type {readonly Over[]} */ ([]), start = /** @type {Address | null} */ (null);
  /** what is mounted in the lock @type {Mounted | null} */ let mounted = null;
  /** nobody sees the map: it arrives where it is going, for somebody may wait for that, and then nothing is drawn. Seen again, it is drawn afresh */ let resting = false, letGo = 0;
  /** more than what moves over the map is to be drawn */ let all = true;
  /** what the map was the last time, and how large @type {{ list: Op[], w: number, h: number } | null} */ let last = null;
  const wake = () => { all = true; ask(); };
  const ask = () => { if (!(resting && !m.moving) && !asked && !shut) { asked = true; next = requestAnimationFrame(frame); } }, size = () => ({ w: Math.max(1, el.clientWidth), h: Math.max(1, el.clientHeight) });
  /** another frame, in which only what is drawn over the map (`over`) is another than in the last one: the map itself is not
   * laid out or drawn again */
  const lively = () => ask();
  const m = Model.create({ source: o.source, measure: draw.measure, traits: o.traits, top, foot: o.foot, ground: o.ground, icon: o.icon, look: o.look, likes: o.likes, use: o.use, engine: o.engine, hosted: o.hosted, t: o.t, only: o.only, still: () => still.matches, woke: () => wake(), moved: () => { due = true; wake(); if (o.moved) o.moved(api); }, say: t => { say.textContent = t; if (o.told) o.told(t); },
    lock: { begin(L) { unmount(); box.replaceChildren(); el.classList.remove('locked'); el.classList.add('locking'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', L.n.name); put(L.a); }, move: put, arrive, swap(L) { unmount(); box.setAttribute('aria-label', L.n.name); arrive(L); }, leave() { unmount(); box.replaceChildren(); box.style.transition = ''; hint.hidden = true; el.classList.remove('locked'); el.classList.add('locking'); if (!o.hosted) el.focus({ preventScroll: true }); }, land() { unmount(); box.hidden = true; box.replaceChildren(); hint.hidden = true; el.classList.remove('locking', 'locked'); }, pull, edge: () => !(mounted && mounted.scale) || mounted.scale() } });
  /** what the canvas has now @type {import('./scene.js').Look | undefined} */ let worn = o.look;
  /** The look of the frame that is to be drawn. Its fonts change the widths of words, so that frame is made again
   * @param {import('./scene.js').Look} look */
  function wear(look) {
    if (look === worn) return;
    worn = look;
    draw.look?.({ paints: look.names, type: look.type });
  }
  const run = (/** @type {string} */ id, /** @type {Json} */ a = {}) => {
    if (id === 'eye.zoom' && typeof o.address === 'function') due = true;
    return m.run(id, a, performance.now());
  };

  // ---- the box of a locked thing. While it goes in or out only its edge is moved, over the map's own drawing, and what is in it is not seen until it is still
  /** @param {import('./index.js').Rect} r */ function put(r) { if (o.hosted) return; box.hidden = false; box.style.clipPath = ''; box.style.transition = ''; box.style.transform = `translate(${r.x}px, ${r.y}px)`; box.style.width = r.w + 'px'; box.style.height = r.h + 'px'; }
  function unmount() { const q = mounted; mounted = null; if (q && q.close) q.close(); }
  function arrive(/** @type {Opened} */ L) { if (o.hosted) { mounted = o.mount?.(L.n, box, api) || {}; el.classList.remove('locking'); el.classList.add('locked'); return; } const b = m.box(); put({ x: 0, y: b.y, w: Math.round(b.w), h: Math.round(b.h) }); const x = document.createElement('button'), inn = document.createElement('div'), body = document.createElement('div'); x.type = 'button'; x.className = 'atlas-x'; x.textContent = words.close; x.onclick = () => run('lock.close'); inn.className = 'atlas-in'; body.className = 'atlas-body'; inn.append(x, body); box.replaceChildren(inn); mounted = (o.mount && o.mount(L.n, body, api)) || {}; el.classList.remove('locking'); el.classList.add('locked'); if (!inn.contains(document.activeElement)) x.focus({ preventScroll: true }); }
  function pull(/** @type {number} */ k, /** @type {boolean} */ goes) { if (o.hosted) return; const b = m.box(); hint.hidden = !goes; hint.textContent = words.letGo; box.style.transition = k === 1 && !still.matches ? 'transform 160ms ease-out' : ''; box.style.transformOrigin = '50% 50%'; box.style.transform = `translate(${b.x}px, ${b.y}px)` + (k === 1 ? '' : ` scale(${k})`); }

  // ---- a frame
  function frame(/** @type {number} */ now) {
    asked = false;
    if (shut) return;
    const t0 = performance.now(), s = size();
    /** the map is as it was, and only what is over it is another */
    const same = !all && !!last && last.w === s.w && last.h === s.h && !m.moving;
    all = false;
    const f = same && last ? { list: last.list, more: false } : m.tick(Math.max(now, m.now), s);
    if (f.list) {
      const { names, look } = m.scene, l = o.over ? under(f.list, o.over(m.scene.shown, s, api, f.list), names) : f.list;
      wear(look);
      draw.draw(l, s.w, s.h, look.colors.ground, same ? l === f.list ? l.length : names : 0);
      stats.ops = l.length;
      drawn = l;
    }
    last = f.list && { list: f.list, w: s.w, h: s.h };
    stats.holes += m.holes; m.holes = 0; ++stats.frames; stats.work.push(performance.now() - t0); if (stats.work.length > 4000) stats.work.shift();
    if (m.ready && !begun) { begun = true; if (o.layer) run('see.layer', { name: o.layer }); if (start) goTo(start, true); el.dispatchEvent(new CustomEvent('atlas-ready')); wake(); }
    if (f.more) wake(); else if (due && !pointer.busy) { due = false; address(); } // (written when it rests, and no hand is at it: before that, what is under the eye has not been drawn)
    for (const f of [...watchers]) f(now);
  }
  /** Told after each frame. There are frames while anything moves, comes or changes, and none after, so nobody has to look now and then
   * @type {Set<(now: number) => void>} */ const watchers = new Set();
  const watch = (/** @type {(now: number) => void} */ f) => { watchers.add(f); return () => { watchers.delete(f); }; };

  const pointer = pointers(el, m, run, address);
  const { inUse, down, move, up, cancel, wheel } = pointer;
  /** a key does the command that says it is its key. In a locked thing only Escape is the map's */
  const key = (/** @type {KeyboardEvent} */ e) => { if (e.defaultPrevented || /** @type {HTMLElement} */ (e.target).closest('input, textarea, select') && e.key !== 'Escape') return; if ((m.isLocked() || m.going()) && e.key !== 'Escape') return; if (e.target instanceof HTMLButtonElement && (e.key === 'Enter' || e.key === ' ')) return; const c = m.byKey(e); if (!c || m.L && e.key !== 'Escape') return; e.preventDefault(); if (run(c) === false && m.why) say.textContent = m.why; };

  // ---- the address: where, and whether it is locked. A lock is a step of its own, so that Back undoes it
  let wrote = '', browser = false;
  function setBrowser(/** @type {boolean} */ on) {
    if (browser === on) return;
    browser = on;
    due = true;
    wake();
  }
  function restoreView(/** @type {boolean} */ on) {
    if (browser !== on) el.dispatchEvent(new CustomEvent('atlas-view', { detail: on }));
  }
  /** `#at/THING@x,y,wide` is a place over a thing, `#in/THING` is a thing that is open. After it, how the map is shown: `&by=kind&like=…&layer=…&scope=…&calm=…` */
  /** @type {(hash?: string) => Address | null} */ const read = (hash = location.hash) => {
    /** @type {(string | undefined)[] | null} */ const q = /^#(at|in)\/([^@&]*)(?:@(-?[\d.e-]+),(-?[\d.e-]+),([\d.e-]+))?((?:&[a-z]+=[^&]*)*)$/.exec(hash);
    if (!q) return null;
    const [, on, id = '', x, y, w, rest = ''] = q;
    try {
      /** @type {Address['eye']} */ const eye = x ? [+x, Number(y), Number(w)] : null;
      return { id: decodeURIComponent(id), lock: on === 'in', eye: eye && eye.every(Number.isFinite) && eye[2] > 0 ? eye : null, how: new URLSearchParams(rest.slice(1)) };
    } catch { return null; }
  };
  const shownAs = () => {
    const t = m.set, l = [t.turn && 'by=' + t.turn, t.like && 'like=' + encodeURIComponent(t.like), t.layer && 'layer=' + encodeURIComponent(t.layer), t.scope && 'scope=' + encodeURIComponent(JSON.stringify(t.scope)), t.scope && t.calm !== 'lit' && 'calm=' + t.calm].filter(Boolean);
    if (browser) l.push('view=browser');
    return l.length ? '&' + l.join('&') : '';
  };
  /** goes where an address says, and shows the map as it says @param {Address} a @param {boolean} now */
  function goTo(a, now) {
    const get = (/** @type {string} */ k) => a.how.get(k) || '';
    if (get('by') !== m.set.turn && m.canTurn) run('see.turn', { turn: get('by') === 'kind' ? 'kind' : '' });
    if (get('layer') !== m.set.layer) run('see.layer', { name: get('layer').slice(0, 40) });
    if (get('like') !== m.set.like) run('see.like', { like: get('like').slice(0, 40) || m.set.like });
    /** @type {Json} */ let scope = null;
    try { scope = get('scope') ? JSON.parse(get('scope')) : null; } catch { /* it is not one */ }
    if (scope && JSON.stringify(scope) !== JSON.stringify(m.set.scope)) { run('see.scope', { scope }); if (get('calm')) run('see.calm', { calm: get('calm') }); } else if (!scope && m.set.scope) run('see.all');
    restoreView(get('view') === 'browser');
    const id = a.id || m.space.source.root;
    if (browser && !a.lock) run('eye.go', { id, now: true });
    else if (a.eye && !a.lock)
      run('eye.over', { id, x: a.eye[0], y: a.eye[1], wide: a.eye[2], now });
    else if (id !== m.space.source.root) run('eye.go', { id, open: a.lock, now });
    else if (!now) run('eye.home');
  }
  /** the open thing has a step of its own in the browser's history */ let pushed = false; /** that step is being taken back, by us */ let backing = false;
  function address() {
    if (!o.address || shut || !begun || backing || m.way || m.goal || m.going() || m.lock.state === 'pulling') return;
    // The middle of a frame can belong to a small descendant of the chosen row.
    const inn = m.lock.state === 'locked', at = inn || browser ? null : m.spot();
    const how = shownAs();
    const id = inn ? m.L?.n.id || '' : browser ? m.chosen || ''
      : at && at.id !== m.space.source.root ? at.id : '';
    const a = inn || at || how ? `#${inn ? 'in' : 'at'}/${encodeURIComponent(id)}${at ? '@' + at.eye.join() : ''}${how}` : ' ';
    // Embedded maps share the page's history with other views.
    if (typeof o.address === 'function') return o.address(a.trim());
    if (a === wrote) return;
    // (closing takes back the step that opening made, so that Back never goes to the same place twice)
    if (!inn && pushed) { pushed = false; backing = true; history.back(); return; }
    const push = inn && !wrote.startsWith('#in');
    wrote = a;
    if (push) pushed = true;
    history[push ? 'pushState' : 'replaceState'](null, '', a === ' ' ? location.pathname + location.search : a);
  }
  const popped = () => {
    const a = read();
    wrote = location.hash || ' ';
    // A lock opened from Browser has its own history step. Escape and
    // the Back button both return to the columns, even after a swap.
    if (backing || m.lock.state === 'locked' && !a?.lock) {
      restoreView(a?.how.get('view') === 'browser');
      if (backing) { backing = false; address(); }
      else { pushed = false; run('lock.close'); }
      return;
    }
    pushed = !!a?.lock;
    if (a) goTo(a, false);
    else { restoreView(false); run('eye.home'); }
  };
  const sized = new ResizeObserver(() => { pointer.moved(); if (m.L && !m.L.going) { const b = m.box(), s = size(); box.style.width = Math.round(s.w) + 'px'; box.style.height = Math.round(s.h - b.y) + 'px'; } wake(); });
  const noTouch = (/** @type {TouchEvent} */ e) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, hears = hearing(el), HANDS = [hears('pointerdown', e => { if (!inUse(e)) down(e); }), hears('pointerdown', e => { if (inUse(e)) down(e); }, true), hears('pointermove', move), hears('pointerup', up), hears('pointercancel', cancel), hears('wheel', wheel, { passive: false }), hears('keydown', key), hears('touchmove', noTouch, { passive: false })]; sized.observe(el); if (o.address === true) { start = read(); addEventListener('popstate', popped); }

  const settle = async () => { for (let i = 0; i < 900 && (asked || m.moving) && !shut; ++i) await new Promise(r => requestAnimationFrame(r)); };
  /** @type {Atlas} */ const api = { /** the marks of the last picture */ get drawn() { return drawn; }, model: m, setBrowser, wake, lively, watch, run, stats, draw,
    restore(/** @type {string} */ hash) {
      const a = read(hash);
      if (a) goTo(a, true);
      return !!a;
    },
    lock: m.lock, get commands() { return m.commands; }, can: m.can, el,
    /** goes to a thing, and is there when this is @param {string} id @param {{ now?: boolean, lock?: boolean, share?: number, ms?: number }} [q] */ async go(id, q = {}) { if (run('eye.go', { id, now: q.now || q.ms === 0, open: q.lock, share: q.share }) === false) return false; for (let i = 0; i < 900 && m.moving && !shut; ++i) await new Promise(r => requestAnimationFrame(r)); return !shut && !!m.scene.of(id) || m.lock.id === id; },
    fly: (/** @type {View} */ v) => m.tell('map:eye.fly', { x: v.x, y: v.y, z: v.z }), home: () => run('eye.home'), out: () => run('back'), /** who asks for a view has a frame of it, also when it is the one there is */ look: (/** @type {View} */ v) => { const r = run('eye.look', { x: v.x, y: v.y, z: v.z }); wake(); return r; }, settle,
    /** Rest while something else is in front. After a while the graphics processor lets go of the pictures too @param {boolean} on */
    rest(on) {
      if (resting === on) return;
      resting = on;
      clearTimeout(letGo);
      if (on) {
        if (asked && !m.moving) { cancelAnimationFrame(next); asked = false; }
        letGo = +setTimeout(() => draw.rest?.(), LONG);
      } else wake();
    },
    stay: pointer.stay, get space() { return m.space; }, get scene() { return m.scene; }, get view() { return m.view; }, get size() { return m.size; }, get ready() { return m.ready && begun; }, get moving() { return m.moving || asked; }, get chosen() { return m.chosen; }, heat: m.heat,
    find: (/** @type {string[] | null} */ ids, /** @type {Record<string, number> | null} */ under = null) => m.find(ids, under), color: (/** @type {string} */ n) => run('see.layer', { name: n }), facing: () => m.facing(),
    close() { shut = true; cancelAnimationFrame(next); pointer.close(); clearTimeout(letGo); watchers.clear(); unmount(); sized.disconnect(); m.close(); draw.close(); removeEventListener('popstate', popped); for (const stop of HANDS) stop(); el.replaceChildren(); } };
  wake(); return api;
}

/** listens to an element, and gives how to stop @param {HTMLElement} el */
const hearing = el => /** @template {keyof HTMLElementEventMap} K @param {K} type @param {(e: HTMLElementEventMap[K]) => void} f @param {boolean | AddEventListenerOptions} [q] */ (type, f, q) => {
  el.addEventListener(type, f, q);
  return () => el.removeEventListener(type, f, q);
};

/** The same handlers take events from the page or a hand in Node.
 * @param {HTMLElement} el
 * @param {Model} m
 * @param {(id: string, args?: Json) => unknown} run
 * @param {() => void} address */
function pointers(el, m, run, address) {
  // ---- the hands
  /** @type {Map<number, { x: number, y: number }>} */ const fingers = new Map();
  /** two fingers: where they began, where they were last, how large the map was then, and how far apart they are now by then @type {{ a: Point, b: Point, prevA: Point, prevB: Point, z: number, f: number } | null} */ let two = null;
  /** one, and where the eye was. far: it has moved, and is no tap @type {{ p: Point, v: View, far: boolean, going?: boolean } | null} */ let one = null;
  let wheelT = 0, wheelF = 1, zooming = false, edge = /** @type {boolean | null} */ (null);
  /** when one was where, for a moment back @type {Array<[t: number, x: number, y: number]>} */ let trail = [];
  /** the wheel turns, or did a moment ago */ let wheeling = false;
  /** Where the map is on the page. To ask has the browser lay the page out, so it is asked once for a gesture
   * @type {DOMRect | null} */ let place = null;
  let placed = 0;
  const at = (/** @type {MouseEvent} */ e) => {
    const t = performance.now();
    if (!place || t - placed > REST) place = el.getBoundingClientRect();
    placed = t;
    return { x: e.clientX - place.left, y: e.clientY - place.top };
  };
  /** the gesture so far, for the lock to judge. Whether the thing's own zoom is at its edge is asked once, as it begins */
  const zoomed = (/** @type {number} */ factor, /** @type {boolean} */ ended) => { if (m.isLocked() && edge == null) edge = m.edge; const e = edge == null ? true : edge; if (ended) edge = null; run('lock.gesture', { factor: A.clamp(factor, 1e-6, 1e6), ended, edge: e }); };
  /** on a control that a plug-in has in a thing. That keeps the press for itself, so the map hears of it first */
  const inUse = (/** @type {PointerEvent} */ e) => !!(/** @type {HTMLElement} */ (e.target).closest('.atlas-uses'));
  const down = (/** @type {PointerEvent} */ e) => {
    stay = false;
    if (!fingers.size) place = null;
    const inn = m.isLocked(), on = /** @type {HTMLElement} */ (e.target), used = inUse(e);
    if (inn && e.pointerType !== 'touch' || on.closest('.atlas-x') || used && e.pointerType !== 'touch') return;
    const p = at(e);
    fingers.set(e.pointerId, p);
    // (one finger on a control is the control's. With a second one it is a pinch, wherever they are)
    if (used && fingers.size === 1) { m.stop(); return; }
    if (fingers.size === 2) {
      const [a, b] = /** @type {[Point, Point]} */ ([...fingers.values()]);
      if (!inn) m.stop();
      two = { a, b, prevA: a, prevB: b, z: m.view.z, f: 1 };
      one = null;
    } else if (fingers.size === 1 && !inn) {
      const going = !!m.way || m.sliding;
      if (!m.going()) m.stop();
      one = { p, v: m.view, far: false, going };
      trail = [[performance.now(), p.x, p.y]];
    }
  };
  const move = (/** @type {PointerEvent} */ e) => { if (!fingers.has(e.pointerId)) return; const p = at(e); fingers.set(e.pointerId, p);
    if (two && fingers.size >= 2) {
      const [a, b] = /** @type {[Point, Point]} */ ([...fingers.values()]);
      /** @type {(p: Point) => [x: number, y: number]} */ const point = p => [p.x, p.y];
      const distance = (/** @type {Point} */ a, /** @type {Point} */ b) =>
        Math.max(24, Math.hypot(b.x - a.x, b.y - a.y));
      two.f = distance(a, b) / distance(two.a, two.b);
      if (!m.isLocked() && !m.going()) {
        // A chunk can arrive between samples. Keep the scale relative to
        // the start, but carry the point from the most recent midpoint.
        const z = A.clamp(two.z * two.f, m.floor, 1e13);
        const to = A.pinch(m.view, point(two.prevA), point(two.prevB), point(a), point(b), z, z);
        const q = guided(m.see, to, (a.x + b.x) / 2, (a.y + b.y) / 2);
        run('eye.look', { x: q.x, y: q.y, z: q.z, free: !!q.mapPoint });
      }
      two.prevA = a;
      two.prevB = b;
      zoomed(two.f, false);
      e.preventDefault();
      return;
    }
    if (one && !m.going()) { const dx = p.x - one.p.x, dy = p.y - one.p.y; if (!one.far && Math.hypot(dx, dy) < 6) return; if (!one.far) { one.far = true; try { el.setPointerCapture(e.pointerId); } catch { /* it has gone */ } el.classList.add('moving'); } run('eye.look', { z: one.v.z, x: one.v.x - dx / one.v.z, y: one.v.y - dy / one.v.z }); trail.push([performance.now(), p.x, p.y]); if (trail.length > 12) trail.shift(); } };
  const up = (/** @type {PointerEvent} */ e) => { if (!fingers.delete(e.pointerId)) return; if (two) { if (fingers.size < 2) { const f = two.f; two = null; zoomed(f, true); const l = [...fingers.values()][0]; if (l && !m.isLocked()) { one = { p: l, v: m.view, far: true }; trail = []; } else address(); } return; } if (!one) return; const o1 = one; one = null; el.classList.remove('moving');
    if (o1.far) { const now = performance.now(), t = trail.filter(q => now - q[0] < 90), a = t[0], b = t.at(-1); if (a && b && t.length > 1 && now - b[0] < 50) { const s = Math.max(1, b[0] - a[0]) / 1000; run('eye.throw', { vx: A.clamp((b[1] - a[1]) / s, -5e4, 5e4), vy: A.clamp((b[2] - a[2]) / s, -5e4, 5e4) }); } else address(); return; } if (o1.going) address(); /* (the tap that stops it does no more than that) */ else if (stay) stay = false; else run('choose.at', o1.p); };
  /** this press was for something over the map, and not for the map */ let stay = false;
  /** the browser has taken the gesture: nothing is done with it, and what was pulled goes back */
  const cancel = (/** @type {PointerEvent} */ e) => {
    if (!fingers.has(e.pointerId)) return;
    const pulled = !!two;
    fingers.clear(); two = null; one = null; trail = [];
    el.classList.remove('moving');
    if (pulled) zoomed(1, true);
    address();
  };
  // A trackpad may finish a pinch with unmodified pan samples. Reset
  // the cumulative factor and release the lock before replacing its timer.
  function endZoom(cancel = false) {
    if (!zooming) return;
    zooming = false;
    const g = wheelF;
    wheelF = 1;
    zoomed(cancel ? 1 : g, true);
  }
  /** Command and scroll, outwards, leaves what is open. The rest of that same scroll does nothing on the map */ let out = 0, spent = 0;
  const wheel = (/** @type {WheelEvent} */ e) => { const inn = m.isLocked(); if (e.defaultPrevented || inn && !e.ctrlKey && !e.metaKey) return; /* (what is open may take any scroll for itself: preventDefault) */ e.preventDefault(); if (spent) { clearTimeout(spent); spent = +setTimeout(() => { spent = 0; }, REST); return; } if (m.going()) return;
    if (inn && e.metaKey && !e.ctrlKey) { endZoom(true); if (m.L && !m.edge) return; out = e.deltaY > 0 ? out + e.deltaY * (e.deltaMode === 1 ? 16 : 1) : 0; clearTimeout(wheelT); wheeling = false; wheelT = +setTimeout(() => { out = 0; }, REST); if (out > 24) { out = 0; spent = +setTimeout(() => { spent = 0; }, REST); run('lock.close'); } return; }
     const p = at(e), k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1, mouse = !e.ctrlKey && classify.isMouseWheel(e);
    if (!e.ctrlKey && !mouse && !e.metaKey) { endZoom(true); run('eye.pan', { dx: e.deltaX * k, dy: e.deltaY * k }); clearTimeout(wheelT); wheeling = true; wheelT = +setTimeout(() => { wheeling = false; address(); }, REST); return; }
    const f = mouse && !e.ctrlKey ? A.notch(-Math.sign(e.deltaY)) : A.wheelFactor(e.deltaY * k); wheelF *= f; clearTimeout(wheelT); zooming = wheeling = true; wheelT = +setTimeout(() => { wheeling = false; endZoom(); address(); }, REST);
    if (!inn) { if (mouse) run('eye.notch', { n: -Math.sign(e.deltaY), ...p }); else run('eye.zoom', { factor: f, ...p }); } zoomed(wheelF, false); };
  const classify = createWheelClassifier();
  return {
    inUse, down, move, up, cancel, wheel,
    stay() { stay = true; },
    /** a hand is at the map */ get busy() { return fingers.size > 0 || wheeling; },
    /** the map may stand elsewhere on the page now */ moved() { place = null; },
    close() { clearTimeout(wheelT); clearTimeout(spent); },
  };
}
export { create, pointers };
