// A TASK IS DONE: the sign of it, at the thing that did it and at the moment it did. The lessons beside a song (ui/tutorials/card.js)
// and the learning rooms (ui/lesson-room.js) use it. Nothing here makes a sound: what the person has made is what is heard.
//   S88Done.watch(root)     knows from here on where the hand was last, and whether it holds something. Gives a function that ends it
//   S88Done.held()          a finger, a button of the mouse or a key is down
//   S88Done.mark(o)         o: { bpm, at (an element, for when no hand did it), color }
//   S88Done.whole(o)        the last task of all: o: { bpm, bar (in beats), over (a rectangle), things (what was made: elements, or { el, color }) }
// Each is only a picture over the page: it takes no press, says nothing to a screen reader (whoever calls it does), and is gone by
// itself. With reduced motion it stands still for a moment. Defines window.S88Done.
(function (root) {
'use strict';
const doc = root.document, NS = 'http://www.w3.org/2000/svg', GREEN = '#22875a';
const down = new Set(); let last = /** @type {any} */ (null), watchers = 0;
const still = () => !!root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** what the hand is on, and where in it: what is round it may move, or be drawn again, before the mark is made */
const keep = (/** @type {any} */ el, /** @type {number} */ x, /** @type {number} */ y) => {
  if (el?.closest?.('.tcard, .lr-bar, .lr-card')) { last = null; return; } // (the lesson's own buttons: what they did is elsewhere)
  const on = el?.closest?.('button, [role=slider], [role=button], input, [data-k]') || el, r = on?.getBoundingClientRect?.();
  last = { el: on, k: on?.dataset?.k, dx: r && x != null ? x - r.left : null, dy: r && x != null ? y - r.top : null, x, y, t: root.performance.now() };
};
const seen = (/** @type {Event} */ e) => {
  if (!e.isTrusted) return;
  const p = /** @type {PointerEvent} */ (e), k = /** @type {KeyboardEvent} */ (e);
  if (e.type === 'pointerdown') { down.add(p.pointerId); keep(e.target, p.clientX, p.clientY); }
  else if (e.type === 'pointermove') { if (down.has(p.pointerId) && last) Object.assign(last, { x: p.clientX, y: p.clientY, t: root.performance.now() }); }
  else if (e.type === 'pointerup' || e.type === 'pointercancel') { if (down.delete(p.pointerId) && last?.el?.isConnected) keep(last.el, p.clientX, p.clientY); }
  else if (e.type === 'keydown') { if (/^(Shift|Control|Alt|Meta)/.test(k.key) || k.metaKey || k.ctrlKey) return; down.add(k.code); keep(doc.activeElement, /** @type {any} */ (null), 0); }
  else if (e.type === 'keyup') { down.delete(k.code); if (k.key === 'Meta') down.clear(); }
  else down.clear(); // (the window is left: whatever was held is let go of there)
};
const EVENTS = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'keydown', 'keyup'];
function watch(on = root) {
  if (!watchers++) last = null;
  for (const t of EVENTS) on.addEventListener(t, seen, true);
  on.addEventListener('blur', seen);
  return () => { for (const t of EVENTS) on.removeEventListener(t, seen, true); on.removeEventListener('blur', seen); if (!--watchers) { down.clear(); last = null; } };
}

/** a real colour, not a grey */
const real = (/** @type {string} */ v) => { const m = /rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?/.exec(v || ''); if (!m || m[4] != null && +m[4] < 0.5) return ''; const l = [+m[1], +m[2], +m[3]]; return Math.max(...l) - Math.min(...l) > 60 ? v : ''; };
const own = (/** @type {CSSStyleDeclaration} */ c, /** @type {any} */ e) => real(c.backgroundColor) || (e instanceof SVGElement && real(c.fill)) || '';
/** the colour of a thing: the one its page gives it, or the first real colour of it or of what it is in */
function colour(/** @type {any} */ el) {
  for (let e = el, i = 0; e && e !== doc.documentElement && i < 6; e = e.parentElement, ++i) {
    const c = root.getComputedStyle(e), v = own(c, e) || real(c.borderBottomColor); if (v) return v;
    for (const k of ['--c', '--lv', '--k-col']) { const q = c.getPropertyValue(k).trim(), m = /^#(..)(..)(..)$/.exec(q); if (q && (!m || real(`rgb(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)})`))) return q; }
  }
  return GREEN;
}
/** the coloured things in a place, such as its notes and its blocks: not what holds others, and not its background */
function made(/** @type {Element} */ el) {
  const all = el.getBoundingClientRect(), out = /** @type {Element[]} */ ([]);
  for (const e of el.querySelectorAll('*')) {
    if (out.length > 200) break;
    const r = e.getBoundingClientRect(); if (r.width < 5 || r.height < 5 || r.height > 110 || r.width > all.width * .7 || !own(root.getComputedStyle(e), e)) continue;
    const i = out.findIndex(x => x.contains(e)); if (i < 0) out.push(e);
  }
  return out;
}
/** what is drawn at a place, where that is not the thing that is pressed (a hit on a ring, a note on a sheet) */
function under(/** @type {any} */ r) {
  const pic = r.el?.closest?.('svg'), x = r.l + r.w / 2, y = r.t + r.h / 2; if (!pic || pic.getBoundingClientRect().width < 60) return '';
  const e = made(pic).filter(q => { const b = q.getBoundingClientRect(); return b.left <= x && b.right >= x && b.top <= y && b.bottom >= y; }).pop();
  return e ? colour(e) : '';
}
/** where it was done: a small thing is itself; on a large one, such as a sheet of notes, it is the place that was pressed */
function place(/** @type {any} */ at) {
  const fresh = last && root.performance.now() - last.t < 2500 ? last : null;
  let el = fresh?.el || null;
  if (el && !el.isConnected) el = fresh.k && doc.querySelector('[data-k="' + root.CSS.escape(fresh.k) + '"]') || (fresh.x != null ? doc.elementFromPoint(fresh.x, fresh.y) : null);
  if (el === doc.body || el === doc.documentElement) el = null;
  const r = el?.getBoundingClientRect?.();
  if (r && r.width && (r.width <= 130 && r.height <= 130 || r.width <= 420 && r.height <= 60)) return { el, l: r.left, t: r.top, w: r.width, h: r.height };
  if (r && fresh?.dx != null) return { el, l: r.left + fresh.dx - 11, t: r.top + fresh.dy - 11, w: 22, h: 22 };
  const e = at || el, q = e?.getBoundingClientRect?.();
  return q && q.width ? { el: e, l: q.left, t: q.top, w: q.width, h: q.height } : null;
}
const layer = (z = 60) => { const e = doc.createElement('div'); e.className = 's88-done'; e.setAttribute('aria-hidden', 'true'); e.style.cssText = 'position:fixed;inset:0;z-index:' + z + ';pointer-events:none;overflow:hidden;contain:strict'; doc.body.append(e); return e; };
/** a box over a place, GROW pixels larger on each side */
const box = (/** @type {any} */ r, /** @type {string} */ css, grow = 0) => { const e = doc.createElement('div'), round = Math.min(r.w, r.h) / 2 + grow; e.style.cssText = `position:absolute;box-sizing:border-box;left:${r.l - grow}px;top:${r.t - grow}px;width:${r.w + 2 * grow}px;height:${r.h + 2 * grow}px;border-radius:${Math.min(round, r.w < 60 && r.h < 60 ? 99 : 12 + grow)}px;` + css; return e; };
const tick = (size = 22, color = GREEN) => { const s = doc.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', String(size)); s.setAttribute('height', String(size)); s.innerHTML = `<circle cx="12" cy="12" r="11" fill="${color}" stroke="#fff" stroke-width="2"/><path d="M7 12.4l3.4 3.4L17 9" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1"/>`; return s; };
const gone = (/** @type {Element} */ e, /** @type {number} */ ms) => { setTimeout(() => e.remove(), ms); };

/**
 * The task is done, here: the thing rings as a note does, in its own colour, now and on the next beats of the music, each time
 * weaker; and a tick stands beside it meanwhile. (A ring drawn once round it was still, and lay over it. A light that flew from it to
 * the card took the eye off what was just made.)
 * @param {{ bpm?: number, at?: any, color?: string, next?: number | null }} o next: ms to the next beat, where something plays
 */
function mark(o) {
  const r = place(o.at); if (!r) return;
  const beat = 60000 / Math.max(60, Math.min(200, o.bpm || 120)), col = o.color || under(r) || colour(r.el), on = layer();
  const t = tick(24), x = Math.min(root.innerWidth - 26, r.l + r.w - 6), y = Math.max(2, r.t - 20); t.style.cssText = `position:absolute;left:${x}px;top:${y}px`;
  if (still()) { on.append(box(r, `border:3px solid ${col};box-shadow:0 0 0 2px #fff`, 5), t); gone(on, 2400); return; }
  const first = o.next == null ? beat : o.next < beat * 0.4 ? o.next + beat : o.next;
  [0, first, first + beat].forEach((delay, i) => ring(on, r, col, { delay, beat, far: [30, 24, 18][i], from: [1, .8, .55][i] }));
  if (r.w < 200) { const glow = box(r, `background:${col};opacity:0`, 2); on.append(glow); glow.animate([{ opacity: .6 }, { opacity: 0 }], { duration: beat, easing: 'ease-out' }); }
  on.append(t); t.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.2)', offset: .6 }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out', fill: 'both' });
  const all = first + beat * 2.6; t.animate([{ opacity: 1 }, { opacity: 0 }], { delay: all - 300, duration: 300, fill: 'forwards' }); gone(on, all);
}
/** one ring that goes out from a place and grows weaker, as sound does */
function ring(/** @type {Element} */ on, /** @type {any} */ r, /** @type {string} */ col, /** @type {{ delay: number, beat: number, far: number, from: number }} */ o) {
  const e = box(r, `border:4px solid ${col};box-shadow:0 0 0 1.5px #ffffffd0,inset 0 0 0 1.5px #ffffffa0;opacity:0`, 4), sx = (r.w + 2 * o.far + 8) / (r.w + 8), sy = (r.h + 2 * o.far + 8) / (r.h + 8); on.append(e);
  e.animate([{ opacity: o.from, transform: 'scale(1)' }, { opacity: o.from * .75, offset: .45 }, { opacity: 0, transform: `scale(${sx},${sy})` }], { delay: o.delay, duration: o.beat * 1.5, easing: 'cubic-bezier(.2,.65,.4,1)' });
}
/**
 * The last task of all: a light goes once over everything that was made, from left to right in the time of one bar, and each thing
 * rings in its own colour as the light comes to it.
 * @param {{ bpm?: number, bar?: number, over: { left: number, top: number, right: number, bottom: number }, things: (Element | { el: Element, color: string })[] }} o bar: in beats
 */
function whole(o) {
  const q = o.over; if (!q || !o.things.length) return;
  const beat = 60000 / Math.max(60, Math.min(200, o.bpm || 120)), long = beat * (o.bar || 4), on = layer(38); // (under the card)
  let l = Math.max(0, q.left), t = Math.max(0, q.top), R = Math.min(root.innerWidth, q.right), B = Math.min(root.innerHeight, q.bottom);
  const things = o.things.map((/** @type {any} */ y) => { const e = y.el || y, x = e.getBoundingClientRect(), a = Math.max(l, x.left), b = Math.max(t, x.top); return { l: a, t: b, w: Math.min(R, x.right) - a, h: Math.min(B, x.bottom) - b, color: y.color || colour(e) }; }).filter(x => x.w > 3 && x.h > 3).slice(0, 60);
  if (!things.length) { on.remove(); return; }
  t = Math.min(...things.map(x => x.t)) - 3; B = Math.max(...things.map(x => x.t + x.h)) + 3; l = Math.min(...things.map(x => x.l)) - 3; R = Math.max(...things.map(x => x.l + x.w)) + 3;
  const w = R - l, h = B - t;
  if (still()) { for (const x of things) on.append(box(x, `border:3px solid ${x.color};box-shadow:0 0 0 2px #fff`, 3)); gone(on, 2400); return; }
  const wide = Math.min(260, w * .3), light = doc.createElement('div'), pane = doc.createElement('div'); pane.style.cssText = `position:absolute;left:${l}px;top:${t}px;width:${w}px;height:${h}px;overflow:hidden`;
  light.style.cssText = `position:absolute;top:0;bottom:0;left:0;width:${wide}px;background:linear-gradient(90deg,#fff0,#ffffff70 90%,#ffffffd8 98%,#fff0)`; pane.append(light); on.append(pane);
  light.animate([{ transform: `translateX(${-wide}px)` }, { transform: `translateX(${w}px)` }], { duration: long * (w + wide) / w, fill: 'both' });
  for (const x of things) { const delay = Math.max(0, (Math.max(l, x.l) + Math.min(x.w, 40) / 2 - l) / w * long); ring(on, x, x.color, { delay, beat, far: Math.min(14, 5 + x.h / 4), from: 1 }); }
  gone(on, long + beat * 2);
}
root.S88Done = { watch, held: () => down.size > 0, mark, whole, made, tick };
})(window);
