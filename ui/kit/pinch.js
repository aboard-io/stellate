// CLOSER AND FURTHER BY HAND, the same way everywhere: two fingers on glass, a pinch on a trackpad, or Ctrl or Cmd with the
// wheel. Safari tells of a trackpad's pinch in events of its own: here they become the wheel with Ctrl that other browsers send,
// so the map and every editor hear one thing. window.S88Pinch.
(function (W) {
'use strict';
const REST = 220;    // ms without a turn of the wheel: that gesture is over
const BIG = 0.3;     // so much further in one go is no longer about the size of things: the hand wants to leave
const STEADY = 0.12; // two fingers that only move the page also drift apart a little: under this they change no size

/** what a hand does over the edge of an editor: the rest of that gesture is what is around it's (the map leaves by it) */
let over = false;
/** whether there is anything around to leave for. A page in a frame has the page that it is in, and the map says so of itself */
let around = () => W.parent !== W;
// (nobody around may want it: then the browser would make the whole page smaller)
// A browser waits for whoever may refuse a scroll, so there is one on the whole page only while the hand is over an edge
const refuse = (/** @type {WheelEvent} */ e) => { if (over && (e.ctrlKey || e.metaKey) && !e.defaultPrevented) e.preventDefault(); };
const beyond = (/** @type {boolean} */ yes) => { if (yes === over) return; over = yes; if (yes) W.addEventListener('wheel', refuse, { passive: false }); else W.removeEventListener('wheel', refuse); };

/** how many times nearer a turn of the wheel goes. A pinch goes with the fingers. A wheel's notch, 100 or so, is a quarter */
const turned = (/** @type {WheelEvent} */ e) => {
  const turn = e.deltaY * (e.deltaMode ? 33 : 1), far = Math.abs(turn);
  return Math.exp(-Math.sign(turn) * Math.min(60, far < 100 ? far : far / 4) * 0.01);
};

/**
 * @param {HTMLElement} el what is zoomed. What is in it may be drawn again meanwhile
 * @param {{ by: (times: number, x: number, y: number, x0: number, y0: number) => void, can: (times: number) => boolean }} o
 * by: so many times larger, what was at x0, y0 of the window now at x, y: once a picture, however often the hand is heard. It is
 * 1 where two fingers only move the page. can: whether it goes any further that way. A gesture that begins where it does not is
 * left to what is around it, so pinching on when all is seen leaves for the map. So is the rest of one that comes to the end, or
 * that has gone further by a great deal
 */
function on(el, o) {
  /** @type {{ times: number, x: number, y: number, x0: number, y0: number } | null} what the hand has done since the last picture */
  let due = null;
  let frame = 0;
  const draw = () => {
    W.cancelAnimationFrame(frame);
    frame = 0;
    const d = due;
    due = null;
    if (!d) return;
    const times = d.times !== 1 && o.can(d.times) ? d.times : 1;
    if (times !== 1 || d.x !== d.x0 || d.y !== d.y0) o.by(times, d.x, d.y, d.x0, d.y0);
  };
  const add = (/** @type {number} */ times, /** @type {number} */ x, /** @type {number} */ y, x0 = x, y0 = y) => {
    due = due ? { ...due, times: due.times * times, x, y } : { times, x, y, x0, y0 };
    frame ||= W.requestAnimationFrame(draw);
  };

  let ours = false, rest = 0, gone = 1;
  const wheel = (/** @type {WheelEvent} */ e) => {
    if (e.defaultPrevented || !e.ctrlKey && !e.metaKey || !e.deltaY) return;
    const times = turned(e);
    const can = o.can(times);
    if (!ours && !can) return;
    clearTimeout(rest);
    rest = W.setTimeout(() => { ours = false; beyond(false); gone = 1; }, REST);
    ours = true;
    gone *= times;
    beyond(times < 1 && (over || !can || gone < BIG) && around());
    if (over) return;
    e.preventDefault();
    e.stopPropagation();
    // (the pointer moved between two turns is no hand that moves the page)
    if (due) Object.assign(due, { x0: e.clientX, y0: e.clientY });
    add(times, e.clientX, e.clientY);
  };

  /** @type {{ far: number, x: number, y: number, live: boolean, gone: number, on: EventTarget[] } | null} */
  let two = null;
  /** the fingers that came down in here, each with what it came down on: one in here and one in another editor zoom neither */
  let own = new Map();
  const apart = (/** @type {TouchList} */ t) => Math.max(20, Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY));
  const middle = (/** @type {TouchList} */ t) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });
  const move = (/** @type {TouchEvent} */ e) => {
    if (!two || e.touches.length !== 2) return;
    // (from the first move: once the browser has begun to scroll with it, it cannot be had back)
    if (e.cancelable) e.preventDefault();
    const { x, y } = middle(e.touches), far = apart(e.touches), was = two;
    let times = far / was.far;
    if (was.live && times < 1) {
      was.gone *= times;
      if ((!o.can(times) || was.gone < BIG * 2) && around()) { was.live = false; beyond(true); }
    }
    if (over) {
      // (what the fingers came down on was drawn again, so the page no longer hears them: it is told, and the way out is as long)
      if (!el.contains(/** @type {Node} */ (e.target)) && times !== 1) el.dispatchEvent(new WheelEvent('wheel',
        { deltaY: -Math.log(times) * 156, ctrlKey: true, clientX: x, clientY: y, bubbles: true, cancelable: true }));
      was.far = far;
      return;
    }
    if (!was.live && (Math.abs(times - 1) < STEADY || !o.can(times))) times = 1;
    else { was.live = true; was.far = far; }
    add(times, x, y, was.x, was.y);
    Object.assign(was, { x, y });
  };
  const end = () => {
    for (const t of two?.on || []) {
      t.removeEventListener('touchmove', /** @type {any} */ (move));
      for (const k of ['touchend', 'touchcancel']) t.removeEventListener(k, end);
    }
    two = null;
    beyond(false);
    draw();
  };
  // (a finger is told of only to what it went down on, and that may be drawn again: so that is what is listened to)
  const start = (/** @type {TouchEvent} */ e) => {
    end();
    const all = [...e.touches], here = [...e.changedTouches].map(t => t.identifier);
    // (a number is used again for a later finger, which may be on something else)
    const mine = all.filter(t => here.includes(t.identifier) || own.get(t.identifier) === t.target);
    own = new Map(mine.map(t => [t.identifier, t.target]));
    if (all.length !== 2 || own.size !== 2) return;
    two = { far: apart(e.touches), ...middle(e.touches), live: false, gone: 1, on: [...new Set(all.map(t => t.target))] };
    for (const t of two.on) {
      t.addEventListener('touchmove', /** @type {any} */ (move), { passive: false });
      for (const k of ['touchend', 'touchcancel']) t.addEventListener(k, end);
    }
  };
  // (once it is ours, what is around does nothing with it)
  const kept = (/** @type {Event} */ e) => { if (two?.live) e.stopPropagation(); };
  el.addEventListener('touchmove', kept, { passive: true });
  el.addEventListener('wheel', wheel, { passive: false });
  el.addEventListener('touchstart', start, { passive: true });
  return () => {
    due = null;
    end();
    clearTimeout(rest);
    el.removeEventListener('wheel', wheel);
    el.removeEventListener('touchmove', kept);
    el.removeEventListener('touchstart', start);
  };
}

// (on glass Safari sends these beside the touches, which are heard already)
if ('GestureEvent' in W && !navigator.maxTouchPoints) {
  let was = 1;
  const doc = W.document;
  doc.addEventListener('gesturestart', e => { if (e.defaultPrevented) return; e.preventDefault(); was = 1; });
  doc.addEventListener('gesturechange', (/** @type {any} */ e) => {
    if (e.defaultPrevented) return;
    e.preventDefault();
    const deltaY = -Math.log(e.scale / was) * 100;
    was = e.scale;
    if (deltaY) e.target.dispatchEvent(new WheelEvent('wheel', { deltaY, ctrlKey: true, clientX: e.clientX, clientY: e.clientY, bubbles: true, cancelable: true }));
  });
}
/**
 * + and - for nearer and further, 0 for all of it, while the keyboard is in EL or nowhere
 * @param {HTMLElement} el @param {{ step: (way: number) => void, all: () => void }} o
 */
function keys(el, o) {
  const WAYS = /** @type {Record<string, () => void>} */ ({
    '+': () => o.step(1), '=': () => o.step(1), '-': () => o.step(-1), _: () => o.step(-1), 0: () => o.all(),
  });
  const down = (/** @type {KeyboardEvent} */ e) => {
    const at = /** @type {HTMLElement} */ (e.target), way = WAYS[e.key];
    if (!way || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || !el.getClientRects().length) return;
    if (at !== W.document.body && !el.contains(at) || at.closest('input, select, textarea, [contenteditable]')) return;
    way();
    e.preventDefault();
  };
  W.document.addEventListener('keydown', down);
  return () => W.document.removeEventListener('keydown', down);
}
/**
 * What a hand does in a page of its own (a studio in a frame) and that page has no use for is heard here, on the frame, as the
 * wheel with Ctrl, so that one leaves a studio as one leaves an editor
 * @param {HTMLIFrameElement} frame
 */
function through(frame) {
  const tell = (/** @type {number} */ deltaY, /** @type {number} */ x, /** @type {number} */ y) => {
    const r = frame.getBoundingClientRect(), k = r.width / frame.clientWidth || 1;
    frame.dispatchEvent(new WheelEvent('wheel', { deltaY, ctrlKey: true, clientX: r.left + x * k, clientY: r.top + y * k, bubbles: true, cancelable: true }));
  };
  frame.addEventListener('load', () => {
    const page = /** @type {any} */ (frame.contentWindow),
      apart = (/** @type {TouchList} */ t) => Math.max(20, Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY));
    let far = 0;
    page.addEventListener('wheel', (/** @type {WheelEvent} */ e) => {
      if (!e.ctrlKey && !e.metaKey || e.defaultPrevented && !page.S88Pinch?.over) return;
      e.preventDefault();
      tell(e.deltaY * (e.deltaMode ? 33 : 1), e.clientX, e.clientY);
    }, { passive: false });
    page.addEventListener('touchstart', (/** @type {TouchEvent} */ e) => { far = e.touches.length === 2 ? apart(e.touches) : 0; });
    page.addEventListener('touchmove', (/** @type {TouchEvent} */ e) => {
      if (!far || e.touches.length !== 2) return;
      // Update even while the editor owns the gesture. Only movement past its edge belongs outside.
      const previous = far;
      far = apart(e.touches);
      if (e.defaultPrevented && !page.S88Pinch?.over) return;
      if (e.cancelable) e.preventDefault();
      if (far !== previous) tell(-Math.log(far / previous) * 100, e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: false });
  });
}
W.S88Pinch = { on, keys, through, turned, /** @param {() => boolean} f */ leaves(f) { around = f; }, /** a hand is past the edge of what it is in, and goes on */ get over() { return over; } };
})(/** @type {any} */ (window));
