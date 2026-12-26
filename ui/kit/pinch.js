// CLOSER AND FURTHER BY HAND, the same way everywhere: two fingers on glass, a pinch on a trackpad, or Ctrl or Cmd with the
// wheel. Safari tells of a trackpad's pinch in events of its own: here they become the wheel with Ctrl that other browsers send,
// so the map and every editor hear one thing. window.S88Pinch.
(function (W) {
'use strict';
const REST = 220;    // ms without a turn of the wheel: that gesture is over
const STEADY = 0.12; // two fingers that only move the page also drift apart a little: under this they change no size

/** how many times nearer a turn of the wheel goes. A pinch goes with the fingers. A wheel's notch, 100 or so, is a quarter */
const turned = (/** @type {WheelEvent} */ e) => {
  const turn = e.deltaY * (e.deltaMode ? 33 : 1), far = Math.abs(turn);
  return Math.exp(-Math.sign(turn) * Math.min(60, far < 100 ? far : far / 4) * 0.01);
};

/**
 * @param {HTMLElement} el what is zoomed. What is in it may be drawn again meanwhile
 * @param {{ by: (times: number, x: number, y: number) => void, can: (times: number) => boolean, pan?: (dx: number, dy: number) => void, two?: () => void }} o
 * by: so many times larger, about a point of the window. can: whether it goes any further that way. A gesture that begins where
 * it does not is left to what is around it, so pinching on when all is seen leaves for the map. pan: two fingers moved together.
 * two: a second finger is down, so what the first had begun to carry is let go
 */
function on(el, o) {
  let ours = false, rest = 0;
  const wheel = (/** @type {WheelEvent} */ e) => {
    if (e.defaultPrevented || !e.ctrlKey && !e.metaKey || !e.deltaY) return;
    const times = turned(e);
    if (!ours && !o.can(times)) return;
    ours = true;
    clearTimeout(rest);
    rest = W.setTimeout(() => { ours = false; }, REST);
    e.preventDefault();
    e.stopPropagation();
    if (o.can(times)) o.by(times, e.clientX, e.clientY);
  };

  /** @type {{ far: number, x: number, y: number, live: boolean, on: EventTarget[] } | null} */
  let two = null;
  const apart = (/** @type {TouchList} */ t) => Math.max(20, Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY));
  const middle = (/** @type {TouchList} */ t) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });
  const move = (/** @type {TouchEvent} */ e) => {
    if (!two || e.touches.length !== 2) return;
    const { x, y } = middle(e.touches), far = apart(e.touches), times = far / two.far;
    if (o.pan) {
      if (e.cancelable) e.preventDefault();
      o.pan(x - two.x, y - two.y);
      Object.assign(two, { x, y });
    }
    if (!two.live) {
      if (Math.abs(times - 1) < STEADY || !o.can(times)) return;
      two.live = true;
      two.far = far;
    }
    if (e.cancelable) e.preventDefault();
    if (far === two.far) return;
    two.far = far;
    if (o.can(times)) o.by(times, x, y);
  };
  const end = () => {
    for (const t of two?.on || []) for (const k of ['touchend', 'touchcancel']) t.removeEventListener(k, end);
    for (const t of two?.on || []) t.removeEventListener('touchmove', /** @type {any} */ (move));
    two = null;
  };
  // (a finger is told of only to what it went down on, and that may be drawn again: so that is what is listened to)
  const start = (/** @type {TouchEvent} */ e) => {
    end();
    if (e.touches.length !== 2) return;
    o.two?.();
    two = { far: apart(e.touches), ...middle(e.touches), live: false, on: [...new Set([e.touches[0].target, e.touches[1].target])] };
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
W.S88Pinch = { on, keys, turned };
})(/** @type {any} */ (window));
