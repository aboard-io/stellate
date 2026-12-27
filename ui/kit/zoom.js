// A PLACE LOOKED AT CLOSER OR FROM FURTHER OFF: a scrolling view with one thing in it, at any scale. Ctrl or Cmd with the
// wheel, a trackpad's pinch and two fingers zoom about where they are; + and - about the middle; the bare ground dragged
// moves it. What is in it keeps working, since only its scale changes. The page draws at the scale (SIZE). window.S88Zoom.
(function (root) {
'use strict';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** a gesture outward that begins where all of the thing is seen, or goes further by this in one go, wants to leave the place:
 * nothing is done with it here, and what is around hears it (the map, ui/kit/pinch.js) */
const BIG = 0.3, REST = 250;
/** whether there is anything around to be left for: the map. In the Song view a room is closed by its Close, and the wheel only zooms */
const around = () => { try { return /map/.test(root.parent.S88Surface?.app?.shell?.effective || ''); } catch { return false; } };
/** what a press on is the thing's own, and not the ground */
const OWN = 'button, input, select, textarea, a, label, canvas, .hw-ctl, .mx-slot, [role=slider], [data-rk-jack], [data-cl-map], [data-sb-knob], [data-sb-slider], [data-sb-xy], [data-sb-pin], [data-sb-bar], [data-sb-step], [data-sb-ribbon], [data-sb-midi], [data-sb-rocker]';

/**
 * @param {HTMLElement} host the page, which may draw its view again: listened to once
 * @param {{ view: () => HTMLElement | null, box: () => HTMLElement | null, scale: () => number, size: (k: number) => void, step: (way: number) => void, all: () => void, busy: () => boolean, min: number, max: number,
 *   about?: (k: number, x: number, y: number) => void, pan?: (x: number, y: number) => void }} o
 * about and pan: of a page that goes to a scale and moves its view by itself. What is given back stops it
 */
function bind(host, o) {
  let held = /** @type {any} */ (null);
  const { signal, abort } = (c => ({ signal: c.signal, abort: () => c.abort() }))(new AbortController());
  /** the scale K, with what is under X, Y left under it */
  const about = o.about || ((k, x, y) => {
    const view = o.view(), box = o.box(), was = o.scale(); if (!view || !box) return; k = clamp(k, o.min, o.max); if (Math.abs(k - was) < 1e-4) return;
    const a = box.getBoundingClientRect(), now = Date.now();
    // (one run of the wheel is about one point: a scroll is whole pixels, and what each step rounds would add up)
    if (!held || held.box !== box || held.x !== x || held.y !== y || now - held.at > 400) held = { box, x, y, u: (x - a.left) / was, v: (y - a.top) / was, at: now }; else held.at = now;
    const { u, v } = held; o.size(k);
    const b = box.getBoundingClientRect(); view.scrollLeft += b.left + u * k - x; view.scrollTop += b.top + v * k - y;
  });
  const pan = o.pan || ((x, y) => { const view = o.view(); if (view) { view.scrollLeft += x; view.scrollTop += y; } });
  host.addEventListener('scroll', () => { if (held && Date.now() - held.at > 100) held = null; }, { capture: true, signal });
  /** all of it is in view, or it is as small as it goes */
  const least = () => {
    const view = o.view();
    return o.scale() <= o.min + 1e-4 || !!view && view.scrollWidth <= view.clientWidth + 1 && view.scrollHeight <= view.clientHeight + 1;
  };
  /** this run: how far it has gone, and whether the rest is for what is around */
  let run = { gone: 1, out: false }, rest = 0;
  const leaves = (/** @type {number} */ times) => {
    if (!around()) return false;
    run.gone *= times;
    run.out = times < 1 ? run.out || least() || run.gone < BIG : times === 1 && run.out;
    return run.out;
  };
  const inside = t => { const view = o.view(); return !!(view && t && t.nodeType && view.contains(t)); };

  host.addEventListener('wheel', ev => { // (a trackpad's pinch is a wheel with Ctrl)
    if (!(ev.ctrlKey || ev.metaKey) || !inside(ev.target) || !ev.deltaY) return;
    const d = ev.deltaY * (ev.deltaMode ? 33 : 1), far = Math.abs(d); // (a pinch goes with the fingers; a wheel's notch, 100 or so, is a quarter)
    const times = Math.exp(-Math.sign(d) * Math.min(far, Math.max(25, far / 4)) * 0.01);
    clearTimeout(rest); rest = root.setTimeout(() => { run = { gone: 1, out: false }; }, REST);
    if (leaves(times)) return;
    ev.preventDefault(); ev.stopPropagation();
    about(o.scale() * times, ev.clientX, ev.clientY);
  }, { passive: false, capture: true, signal });

  // two fingers: where each began stays under it
  let two = null; const down = new Map();
  const mid = t => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2, far: Math.max(20, Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)) });
  // (a press may draw the page again, and a finger is told of only to what it went down on: once that is gone, it is listened to itself)
  const ours = new WeakSet(), held2 = t => inside(t) || ours.has(t), lost = ev => { if (!host.contains(ev.currentTarget)) FINGERS[ev.type](ev); };
  host.addEventListener('pointerdown', ev => {
    if (ev.pointerType !== 'touch') return; down.set(ev.pointerId, ev.target); if (!inside(ev.target) || ours.has(ev.target)) return;
    ours.add(ev.target); for (const k in FINGERS) ev.target.addEventListener(k, lost, { passive: false, signal });
  }, { capture: true, signal });
  for (const k of ['pointerup', 'pointercancel']) root.document.addEventListener(k, ev => down.delete(ev.pointerId), { capture: true, signal });
  const end2 = () => { two = null; }, FINGERS = /** @type {Record<string, (ev: any) => void>} */ ({ touchstart: ev => {
    if (ev.touches.length !== 2 || !held2(ev.touches[0].target) || !held2(ev.touches[1].target) || [...ev.touches].some(t => root.S88Hold?.plays(t.target))) { two = null; return; } // (a finger on a key plays: the other is no pinch with it)
    two = { ...mid(ev.touches), k: o.scale() }; two.last = two.far; run = { gone: 1, out: false }; ev.preventDefault();
    for (const [id, t] of [...down]) (t.isConnected ? t : host).dispatchEvent(new root.PointerEvent('pointercancel', { pointerId: id, pointerType: 'touch', bubbles: true })); // (what one of them had begun to turn or carry is let go)
    down.clear();
  }, touchmove: ev => {
    if (!two || ev.touches.length !== 2) return; ev.preventDefault(); const m = mid(ev.touches), times = m.far / two.last; two.last = m.far;
    if (leaves(times)) return;
    ev.stopPropagation();
    pan(two.x - m.x, two.y - m.y); about(two.k * m.far / two.far, m.x, m.y); two.x = m.x; two.y = m.y;
  }, touchend: end2, touchcancel: end2 });
  for (const k in FINGERS) host.addEventListener(k, FINGERS[k], { passive: false, capture: true, signal });
  // (Safari's trackpad pinch is an event of its own)
  let from = 1;
  host.addEventListener('gesturestart', ev => { if (inside(ev.target)) { ev.preventDefault(); from = o.scale(); } }, { signal });
  host.addEventListener('gesturechange', (/** @type {any} */ ev) => { if (inside(ev.target)) { ev.preventDefault(); if (!two) about(from * ev.scale, ev.clientX, ev.clientY); } }, { signal });

  // the ground dragged; the middle button drags it from anywhere
  host.addEventListener('pointerdown', ev => {
    held = null; const view = o.view(); if (ev.pointerType === 'touch' || ev.button > 1 || !view || !inside(ev.target) || ev.target === view && (ev.offsetX > view.clientWidth || ev.offsetY > view.clientHeight)) return;
    if (ev.button === 0 && (o.busy() || ev.target.closest(OWN))) return;
    ev.preventDefault(); if (ev.button === 1) ev.stopPropagation();
    const at = { x: ev.clientX, y: ev.clientY, l: view.scrollLeft, t: view.scrollTop }; view.classList.add('is-moving');
    const go = e => { if (e.pointerId !== ev.pointerId) return; view.scrollLeft = at.l - (e.clientX - at.x); view.scrollTop = at.t - (e.clientY - at.y); };
    const end = e => { if (e.pointerId !== ev.pointerId) return; view.classList.remove('is-moving'); for (const [k, f] of ENDS) root.document.removeEventListener(k, f); };
    const ENDS = /** @type {[string, any][]} */ ([['pointermove', go], ['pointerup', end], ['pointercancel', end]]);
    for (const [k, f] of ENDS) root.document.addEventListener(k, f, { signal });
  }, { capture: true, signal });

  root.document.addEventListener('keydown', ev => {
    const t = /** @type {any} */ (ev.target), box = o.box();
    if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.defaultPrevented || !box || !box.getClientRects().length || !host.contains(box) || t !== root.document.body && !host.contains(t) || t.closest('input, select, textarea, [contenteditable]')) return;
    if (ev.key === '+' || ev.key === '=') o.step(1); else if (ev.key === '-' || ev.key === '_') o.step(-1); else if (ev.key === '0') o.all(); else return;
    ev.preventDefault();
  }, { signal });
  return { about, stop: abort };
}
/** something carried near the edge of a view: the view moves on, so that it can be carried on to what is outside */
function edge(view, x, y) {
  const r = view.getBoundingClientRect(), by = (v, lo, hi) => (v < lo + 28 ? v - lo - 28 : v > hi - 28 ? v - hi + 28 : 0);
  if (x < r.left - 60 || x > r.right + 60 || y < r.top - 60 || y > r.bottom + 60) return; view.scrollLeft += clamp(by(x, r.left, r.left + view.clientWidth), -24, 24); view.scrollTop += clamp(by(y, r.top, r.top + view.clientHeight), -24, 24);
}
root.S88Zoom = { bind, edge };
})(typeof window !== 'undefined' ? window : globalThis);
